#!/usr/bin/env python3
"""收入与回款预测 HTML 报告生成器（最终交付物）。

把本技能 5 张中间临时表（xlsx）汇总成一个自包含、可双击打开的 HTML 报告目录：
复制 report-template/（页面骨架 + 样式 + 交互 + ECharts + write-excel-file），
并把数据按 window.PREVIEW_DATA 契约写成 data.js。模板与数据分离：每次只重写 data.js。

用法:
    python build_html_report.py \
        --merged <执行+未执行合同清单.xlsx> \
        --receivable <合同全周期应收明细.xlsx> --renewal <续签合同应收明细.xlsx> \
        --store <门店全称> --format <业态> --booth-type <铺位类型> \
        --base-date <基准日YYYY-MM-DD> --forecast-year <预测年度YYYY> \
        --output-dir <工作目录>/output [--snapshot-time "..."]

输出: <output-dir>/<门店简称>收入与回款预测_<基准日>/ 目录（index.html + data.js + 模板资源）。
打开 index.html 即见结果（无需本地服务、可离线），明细页签可全量导出 Excel。

口径与汇总规则与超级应用 src/services/incomeForecast 完全一致：
- 收入 = 不含税优惠后应收金额，按费用期间按天分摊到预测年度各月；
- 回款 = 含税优惠后应收金额，按应收日归预测年度各月；
- 续签明细标记 source=renewal，与存量（actual）分列统计；
- 已收/未收取自明细行；续签行视为全部未回款。
"""
import argparse
import json
import os
import shutil
import sys
from datetime import date, timedelta

from openpyxl import load_workbook

# ---- 列名 → data.js 英文字段（与 report-template/app.js 的列定义一致）----
MERGED_MAP = {
    "门店名称": "storeName", "区域": "region", "楼栋": "building", "合同号": "contractNo",
    "铺位号": "boothNo", "租户名称": "tenantName", "品牌": "brand", "业态": "businessFormat",
    "主品类": "mainCategory", "楼层": "floor", "计租方式": "chargingMethod", "计租面积": "area",
    "起租日": "startDate", "到期日": "endDate", "铺位类型": "boothType", "合同状态": "contractStatus",
    "租金总应收": "rentTotal", "优惠后租金总应收": "rentNetTotal",
    "物业费总应收": "propertyTotal", "优惠后物业费总应收": "propertyNetTotal",
    "营销推广费总应收": "marketingTotal", "优惠后营销推广费总应收": "marketingNetTotal",
    "租金日单价": "rentDaily", "租金日净单价": "rentNetDaily",
    "物业费日单价": "propertyDaily", "物业费日净单价": "propertyNetDaily",
    "营销推广费日单价": "marketingDaily", "营销推广费日净单价": "marketingNetDaily",
    "是否续签": "renewed", "续签描述": "renewalNote",
    "最后账期费用开始日": "lastPeriodStart", "最后账期费用截止日": "lastPeriodEnd",
    "支付周期": "paymentCycleDays", "提前收款天数": "advanceCollectionDays",
}
DETAIL_MAP = {
    "门店名称": "storeName", "合同号": "contractNo", "铺位号": "boothNo", "租户名称": "tenantName",
    "区域": "region", "楼栋": "building", "品牌": "brand", "业态": "businessFormat",
    "主品类": "mainCategory", "楼层": "floor", "计租面积": "area",
    "起租日": "startDate", "到期日": "endDate", "铺位类型": "boothType", "合同状态": "contractStatus",
    "是否续签": "renewed", "应收编号": "receivableNo", "账单主键": "billKey",
    "费用名": "feeName", "费用类型": "feeType", "税率": "taxRate",
    "费用开始日": "periodStart", "费用截止日": "periodEnd", "应收日": "dueDate",
    "应收金额": "amount", "优惠金额": "discount", "优惠后应收金额": "netAmount",
    "已收金额": "received", "未收金额": "outstanding",
    "不含税应收金额": "amountExTax", "不含税优惠后应收金额": "netAmountExTax",
}
BOOL_KEYS = {"renewed"}
FEE_ORDER = ["租金", "物业费", "营销推广费"]

TEMPLATE_FILES = ["index.html", "styles.css", "app.js"]
TEMPLATE_VENDOR = ["echarts.min.js", "write-excel-file.min.js"]


def norm_date(value):
    """单元格值 → YYYY-MM-DD；空/无效返回 ''。"""
    if value is None or value == "":
        return ""
    if isinstance(value, date):
        return value.isoformat()
    text = str(value).strip()[:10]
    try:
        return date.fromisoformat(text).isoformat()
    except ValueError:
        return ""


def norm_num(value):
    if value is None or value == "":
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return round(number, 6)


def read_sheet(path, mapping, source=None):
    """读单 sheet 纯明细 xlsx → 英文字段行数组；source 标记 actual/renewal。"""
    wb = load_workbook(path, read_only=True, data_only=True)
    ws = wb.active
    rows_iter = ws.iter_rows(values_only=True)
    header = [str(c).strip() if c is not None else "" for c in next(rows_iter)]
    index = {name: i for i, name in enumerate(header)}
    missing = [c for c in mapping if c not in index]
    if missing:
        wb.close()
        sys.exit(f"{os.path.basename(path)} 缺少列: {'、'.join(missing)}")
    rows = []
    for record in rows_iter:
        if all(v is None or v == "" for v in record):
            continue
        row = {}
        for cn, en in mapping.items():
            value = record[index[cn]]
            if en in BOOL_KEYS:
                row[en] = str(value).strip() == "是"
            elif en in ("startDate", "endDate", "periodStart", "periodEnd", "dueDate",
                        "lastPeriodStart", "lastPeriodEnd"):
                row[en] = norm_date(value)
            elif en in ("area", "rentTotal", "rentNetTotal", "propertyTotal", "propertyNetTotal",
                        "marketingTotal", "marketingNetTotal", "rentDaily", "rentNetDaily",
                        "propertyDaily", "propertyNetDaily", "marketingDaily", "marketingNetDaily",
                        "paymentCycleDays", "advanceCollectionDays", "taxRate", "amount", "discount",
                        "netAmount", "received", "outstanding", "amountExTax", "netAmountExTax"):
                row[en] = norm_num(value)
            else:
                row[en] = "" if value is None else str(value)
        if source:
            row["source"] = source
        rows.append(row)
    wb.close()
    return rows


def add_days(iso, days):
    return (date.fromisoformat(iso) + timedelta(days=days)).isoformat()


def next_month_start(month):
    year, mon = int(month[:4]), int(month[5:7])
    return date(year + (1 if mon == 12 else 0), 1 if mon == 12 else mon + 1, 1).isoformat()


def allocate_by_month(start, end, amount, year):
    """按天分摊到各月（与 date.ts allocateByMonth 一致）；只保留预测年度内的月份。"""
    if not start or not end or amount is None:
        return []
    try:
        total_days = (date.fromisoformat(end) - date.fromisoformat(start)).days + 1
    except ValueError:
        return []
    if total_days <= 0:
        return []
    per_day = amount / total_days
    result = []
    cursor = start
    while cursor <= end:
        month = cursor[:7]
        nms = next_month_start(month)
        segment_end = add_days(nms, -1) if nms <= end else end
        days = (date.fromisoformat(segment_end) - date.fromisoformat(cursor)).days + 1
        if int(month[:4]) == year:
            result.append((month, per_day * days))
        cursor = add_days(segment_end, 1)
    return result


def build_summary(detail, renewal, year):
    months = {f"{year}-{m:02d}": {"month": f"{year}-{m:02d}", "incomeStock": 0.0, "incomeRenewal": 0.0,
                                  "collectionStock": 0.0, "collectionRenewal": 0.0} for m in range(1, 13)}
    fee_income, fee_collection = {}, {}
    collection_stock_total = collection_renewal_total = outstanding_stock_total = 0.0
    missing_tax = 0
    for row in detail + renewal:
        is_renewal = row.get("source") == "renewal"
        net_ex = row.get("netAmountExTax")
        if net_ex is None:
            missing_tax += 1
        for month, amount in allocate_by_month(row.get("periodStart", ""), row.get("periodEnd", ""), net_ex or 0.0, year):
            point = months.get(month)
            if not point:
                continue
            if is_renewal:
                point["incomeRenewal"] += amount
            else:
                point["incomeStock"] += amount
            fee_income[row["feeType"]] = fee_income.get(row["feeType"], 0.0) + amount
        due = row.get("dueDate", "")
        if not due or int(due[:4]) != year:
            continue
        net = row.get("netAmount") or 0.0
        point = months.get(due[:7])
        if point:
            if is_renewal:
                point["collectionRenewal"] += net
            else:
                point["collectionStock"] += net
        fee_collection[row["feeType"]] = fee_collection.get(row["feeType"], 0.0) + net
        if is_renewal:
            collection_renewal_total += net
        else:
            collection_stock_total += net
            outstanding_stock_total += row.get("outstanding") or 0.0
    monthly = [{**p, **{k: round(v, 2) for k, v in p.items() if k != "month"}} for p in months.values()]
    fee_types = sorted(set(fee_income) | set(fee_collection),
                       key=lambda t: (FEE_ORDER.index(t) if t in FEE_ORDER else 99, t))
    fee_breakdown = [{"feeType": t, "income": round(fee_income.get(t, 0.0), 2),
                      "collection": round(fee_collection.get(t, 0.0), 2)} for t in fee_types]
    income_stock = round(sum(p["incomeStock"] for p in monthly), 2)
    income_renewal = round(sum(p["incomeRenewal"] for p in monthly), 2)
    return {
        "monthly": monthly,
        "feeBreakdown": fee_breakdown,
        "incomeTotal": round(income_stock + income_renewal, 2),
        "incomeStockTotal": income_stock,
        "incomeRenewalTotal": income_renewal,
        "collectionTotal": round(collection_stock_total + collection_renewal_total, 2),
        "collectionStockTotal": round(collection_stock_total, 2),
        "collectionRenewalTotal": round(collection_renewal_total, 2),
        "outstandingStockTotal": round(outstanding_stock_total, 2),
        "missingTaxRows": missing_tax,
    }


def build_contract_stats(merged, base_date):
    horizon = add_days(base_date, 90)
    active = [r for r in merged if r.get("startDate") and r.get("endDate") and r["startDate"] <= base_date <= r["endDate"]]
    future = [r for r in merged if r.get("startDate") and r["startDate"] > base_date]
    renewed = [r for r in merged if r.get("renewed")]
    renewal_new = [r for r in merged if str(r.get("renewalNote", "")).startswith("该合同为续签合同")]
    expiring = [r for r in active if base_date <= r["endDate"] <= horizon]
    return {
        "activeCount": len(active),
        "futureCount": len(future),
        "mergedCount": len(merged),
        "renewedCount": len(renewed),
        "renewalNewCount": len(renewal_new),
        "activeArea": round(sum(r.get("area") or 0 for r in active), 2),
        "futureArea": round(sum(r.get("area") or 0 for r in future), 2),
        "expiringIn90Days": len(expiring),
    }


def build_receivable_stats(detail):
    fee_counts = {}
    contracts = set()
    for r in detail:
        fee_counts[r["feeType"]] = fee_counts.get(r["feeType"], 0) + 1
        if r.get("contractNo"):
            contracts.add(r["contractNo"])
    return {
        "contractCount": len(contracts),
        "detailRowCount": len(detail),
        "feeTypeCounts": fee_counts,
        "amountTotal": round(sum(r.get("amount") or 0 for r in detail), 2),
        "netAmountTotal": round(sum(r.get("netAmount") or 0 for r in detail), 2),
        "receivedTotal": round(sum(r.get("received") or 0 for r in detail), 2),
        "outstandingTotal": round(sum(r.get("outstanding") or 0 for r in detail), 2),
    }


def build_renewal_stats(merged, renewal, year):
    year_str = str(year)
    candidates = [r for r in merged if str(r.get("endDate", "")).startswith(year_str) and not r.get("renewed")]
    excluded = len([r for r in merged if str(r.get("endDate", "")).startswith(year_str) and r.get("renewed")])
    covered = {r.get("contractNo") for r in renewal if r.get("contractNo")}
    generated_ids = covered
    skipped = []
    for r in candidates:
        if r.get("contractNo") in generated_ids:
            continue
        missing = []
        if not r.get("paymentCycleDays"):
            missing.append("支付周期")
        if r.get("advanceCollectionDays") is None:
            missing.append("提前收款天数")
        if not (r.get("rentDaily") or r.get("propertyDaily") or r.get("marketingDaily")):
            missing.append("日单价")
        if not r.get("area"):
            missing.append("计租面积")
        if missing:
            skipped.append({"contractNo": r.get("contractNo", ""), "tenantName": r.get("tenantName", ""),
                            "boothNo": r.get("boothNo", ""), "reason": "、".join(missing) + "缺失"})
    no_due = len(candidates) - len(generated_ids) - len(skipped)
    return {
        "candidateCount": len(candidates),
        "excludedRenewedCount": excluded,
        "generatedRowCount": len(renewal),
        "coveredContractCount": len(covered),
        "noDueDateCount": max(0, no_due),
        "amountTotal": round(sum(r.get("amount") or 0 for r in renewal), 2),
        "netAmountTotal": round(sum(r.get("netAmount") or 0 for r in renewal), 2),
        "skipped": skipped,
    }


def store_short(store):
    for token in ("弘阳家居", "弘阳广场"):
        if store.startswith(token):
            return store[len(token):]
    return store


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--merged", required=True, help="执行+未执行合同清单 xlsx（34 列，含续签标记）")
    ap.add_argument("--receivable", required=True, help="合同全周期应收明细 xlsx（31 列）")
    ap.add_argument("--renewal", required=True, help="续签合同应收明细 xlsx（31 列）")
    ap.add_argument("--store", required=True)
    ap.add_argument("--format", required=True, help="业态（家居/购物中心）")
    ap.add_argument("--booth-type", default="正铺", help="铺位类型口径（正铺/多经；全量传空串）")
    ap.add_argument("--base-date", required=True)
    ap.add_argument("--forecast-year", required=True, type=int)
    ap.add_argument("--output-dir", required=True)
    ap.add_argument("--snapshot-time", default="")
    ap.add_argument("--template", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "report-template"))
    args = ap.parse_args()
    try:
        date.fromisoformat(args.base_date)
    except ValueError:
        sys.exit(f"基准日无效: {args.base_date}")

    # 合并清单是续签配对后的最全数据（含续签标记与收款周期）；在执行/未执行由它按日期窗口拆出，
    # 避免同一数据两处来源。在执行 = 起租日 ≤ 基准日 ≤ 到期日；未执行 = 起租日 > 基准日。
    merged = read_sheet(args.merged, MERGED_MAP)
    detail = read_sheet(args.receivable, DETAIL_MAP, source="actual")
    renewal = read_sheet(args.renewal, DETAIL_MAP, source="renewal")
    base = args.base_date
    active = [r for r in merged if r.get("startDate") and r.get("endDate") and r["startDate"] <= base <= r["endDate"]]
    future = [r for r in merged if r.get("startDate") and r["startDate"] > base]

    bundle = {
        "storeName": args.store,
        "projectFormat": args.format,
        "boothType": args.booth_type,
        "baseDate": args.base_date,
        "forecastYear": args.forecast_year,
        "snapshotTime": args.snapshot_time,
        "activeContracts": active,
        "futureContracts": future,
        "mergedContracts": merged,
        "receivableDetail": detail,
        "renewalDetail": renewal,
        "contractStats": build_contract_stats(merged, args.base_date),
        "receivableStats": build_receivable_stats(detail),
        "renewalStats": build_renewal_stats(merged, renewal, args.forecast_year),
        "summary": build_summary(detail, renewal, args.forecast_year),
    }

    report_dir = os.path.join(args.output_dir, f"{store_short(args.store)}收入与回款预测_{args.base_date}")
    vendor_dir = os.path.join(report_dir, "vendor")
    os.makedirs(vendor_dir, exist_ok=True)
    for name in TEMPLATE_FILES:
        shutil.copy2(os.path.join(args.template, name), os.path.join(report_dir, name))
    for name in TEMPLATE_VENDOR:
        shutil.copy2(os.path.join(args.template, "vendor", name), os.path.join(vendor_dir, name))
    data_path = os.path.join(report_dir, "data.js")
    with open(data_path, "w", encoding="utf-8") as fh:
        fh.write("// 本文件由 build_html_report.py 生成，请勿手改；重新生成报告会覆盖。\n")
        fh.write("window.PREVIEW_DATA = ")
        json.dump(bundle, fh, ensure_ascii=False, separators=(",", ":"))
        fh.write(";\n")

    summary = bundle["summary"]
    print(f"已生成: {report_dir}")
    print(f"  打开方式: 双击 index.html（file:// 直接可读，无需本地服务）")
    print(f"  规模: 合并合同 {len(merged)}、应收明细 {len(detail)}、续签 {len(renewal)} 行")
    print(f"  年度收入 {summary['incomeTotal']/10000:,.2f} 万元 · 年度回款 {summary['collectionTotal']/10000:,.2f} 万元"
          f" · 存量未收 {summary['outstandingStockTotal']/10000:,.2f} 万元")
    print(f"  data.js 大小: {os.path.getsize(data_path)/1048576:.1f} MB")


if __name__ == "__main__":
    main()
