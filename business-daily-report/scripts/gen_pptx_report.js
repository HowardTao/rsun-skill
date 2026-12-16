#!/usr/bin/env node
/**
 * 经营日报 - PPTX报告生成脚本
 * 读取 /tmp/report_data.json，生成16:9 PPT经营日报
 * 
 * 用法:
 *   cd /Users/tony/.workbuddy/binaries/node/workspace && \
 *   NODE_PATH=/Users/tony/.workbuddy/binaries/node/workspace/node_modules \
 *   /Users/tony/.workbuddy/binaries/node/versions/22.22.2/bin/node \
 *   /path/to/gen_pptx_report.js
 * 
 * 输出: 工作目录下 经营日报_{广场名}_{日期}.pptx
 */

const pptxgen = require("pptxgenjs");
const fs = require('fs');

// 读取处理后的数据
const data = JSON.parse(fs.readFileSync('/tmp/report_data.json', 'utf-8'));
const { meta, kpi, lease, traffic, member, target } = data;

const pres = new pptxgen();
pres.layout = "LAYOUT_16x9";
pres.author = "弘阳集团BI";
pres.title = `${meta.storeName}经营日报 - ${meta.dateCN}`;

// Color palette
const C = {
  navy: "1A5276", blue: "2E86AB", lightBlue: "48A9C5", skyBlue: "5DADE2",
  paleBlue: "85C1E9", iceBlue: "E8F4F8", veryLightBlue: "D6EAF8",
  green: "27AE60", red: "E74C3C", orange: "F39C12",
  darkGray: "333333", gray: "666666", lightGray: "999999",
  white: "FFFFFF", offWhite: "F5F6FA", cardBg: "F8F9FA",
  tableAlt: "F8F9FA", purple: "9B59B6", teal: "1ABC9C",
};

const cardShadow = () => ({
  type: "outer", color: "000000", blur: 6, offset: 2, angle: 135, opacity: 0.1,
});

function addSectionTitle(slide, text, icon) {
  slide.addShape(pres.shapes.RECTANGLE, {
    x: 0.4, y: 0.25, w: 0.08, h: 0.45, fill: { color: C.blue },
  });
  slide.addText(icon + " " + text, {
    x: 0.6, y: 0.2, w: 8.5, h: 0.55,
    fontSize: 22, fontFace: "Arial", bold: true, color: C.navy, margin: 0,
  });
  slide.addShape(pres.shapes.LINE, {
    x: 0.4, y: 0.78, w: 9.2, h: 0, line: { color: C.iceBlue, width: 1.5 },
  });
}

function addKpiCard(slide, x, y, w, h, label, value, sub, options = {}) {
  const bgColor = options.bgColor || C.cardBg;
  const borderColor = options.borderColor || C.blue;
  slide.addShape(pres.shapes.RECTANGLE, { x, y, w, h, fill: { color: bgColor }, shadow: cardShadow() });
  slide.addShape(pres.shapes.RECTANGLE, { x, y, w: 0.06, h, fill: { color: borderColor } });
  slide.addText(label, {
    x: x + 0.15, y: y + 0.12, w: w - 0.25, h: 0.3,
    fontSize: 10, fontFace: "Arial", color: C.gray, align: "center", margin: 0,
  });
  slide.addText(value, {
    x: x + 0.15, y: y + 0.38, w: w - 0.25, h: 0.45,
    fontSize: 22, fontFace: "Arial", bold: true, color: C.navy, align: "center", margin: 0,
  });
  if (sub) {
    slide.addText(sub, {
      x: x + 0.15, y: y + 0.82, w: w - 0.25, h: 0.25,
      fontSize: 9, fontFace: "Arial", color: options.subColor || C.lightGray, align: "center", margin: 0,
    });
  }
}

function addDataTable(slide, x, y, w, rows, colW, options = {}) {
  const headerBg = options.headerBg || C.navy;
  const fontSize = options.fontSize || 9;
  const tableData = rows.map((row, ri) => {
    return row.map((cell, ci) => {
      const isHeader = ri === 0;
      const cellText = typeof cell === "object" ? cell.text : String(cell);
      const cellOpts = typeof cell === "object" ? cell.options : {};
      return {
        text: cellText,
        options: {
          fill: { color: isHeader ? headerBg : (ri % 2 === 0 ? C.white : C.tableAlt) },
          color: isHeader ? C.white : (cellOpts.color || C.darkGray),
          bold: isHeader || cellOpts.bold,
          fontSize: cellOpts.fontSize || fontSize,
          fontFace: "Arial",
          align: cellOpts.align || "center",
          valign: "middle",
          border: { pt: 0.5, color: "DDDDDD" },
        },
      };
    });
  });
  slide.addTable(tableData, { x, y, w, colW, rowH: options.rowH || 0.3, margin: [2, 4, 2, 4] });
}

// ============================================================
// SLIDE 1: TITLE
// ============================================================
const s1 = pres.addSlide();
s1.background = { color: C.navy };
s1.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 0.15, fill: { color: C.blue } });
s1.addShape(pres.shapes.RECTANGLE, { x: 0, y: 5.475, w: 10, h: 0.15, fill: { color: C.blue } });
s1.addText(meta.storeName, {
  x: 0.5, y: 1.2, w: 9, h: 1.2,
  fontSize: 44, fontFace: "Arial", bold: true, color: C.white, align: "center",
});
s1.addText("经营日报", {
  x: 0.5, y: 2.3, w: 9, h: 0.8,
  fontSize: 36, fontFace: "Arial", bold: true, color: C.veryLightBlue, align: "center",
});
s1.addText(`${meta.dateCN}（${meta.weekday}）`, {
  x: 0.5, y: 3.3, w: 9, h: 0.5,
  fontSize: 20, fontFace: "Arial", color: C.paleBlue, align: "center",
});
s1.addShape(pres.shapes.LINE, { x: 3.5, y: 4.0, w: 3, h: 0, line: { color: C.blue, width: 2 } });
s1.addText(`项目编号：${meta.projectNo}  |  门店编码：${meta.storeCode}  |  数据来源：BI数据平台`, {
  x: 0.5, y: 4.3, w: 9, h: 0.35,
  fontSize: 11, fontFace: "Arial", color: C.paleBlue, align: "center",
});

// ============================================================
// SLIDE 2: CORE KPIs
// ============================================================
const s2 = pres.addSlide();
s2.background = { color: C.offWhite };
addSectionTitle(s2, "核心经营指标", "📊");

const kpiW = 2.8, kpiH = 1.15;
const kpiStartX = 0.5, kpiStartY = 1.05;
const momChangeNum = parseFloat(kpi.momChange);

const kpis = [
  { label: "当日销售额", value: `¥${kpi.dailySales}万`, sub: `环比昨日 ${momChangeNum >= 0 ? '+' : ''}${kpi.momChange}%`,
    bgColor: C.cardBg, borderColor: C.blue, subColor: momChangeNum >= 0 ? C.green : C.red },
  { label: "月度累计销售", value: `¥${kpi.monthlySales}万`, sub: `目标达成 ${target.monthlyRate}%`,
    bgColor: parseFloat(target.monthlyRate) < 10 ? "FFF5F5" : C.cardBg,
    borderColor: parseFloat(target.monthlyRate) < 10 ? C.red : C.blue,
    subColor: parseFloat(target.monthlyRate) < 10 ? C.orange : C.lightGray },
  { label: "面积出租率", value: `${kpi.areaRate}%`, sub: `铺位出租率 ${kpi.shopRate}%`,
    bgColor: "F0FFF4", borderColor: C.green, subColor: C.green },
  { label: "在营品牌数", value: `${kpi.brandCount}家`, sub: `执行中合同 ${kpi.contractCount}份`,
    bgColor: C.cardBg, borderColor: C.blue, subColor: C.lightGray },
  { label: "当日进场客流", value: kpi.dailyTraffic, sub: `月累计 ${kpi.monthlyTraffic}`,
    bgColor: C.cardBg, borderColor: C.blue, subColor: C.lightGray },
  { label: "当日会员注册", value: `${kpi.dailyMember}人`, sub: `年累计 ${kpi.yearlyMember}`,
    bgColor: C.cardBg, borderColor: C.blue, subColor: C.lightGray },
];

kpis.forEach((kpiItem, i) => {
  const row = Math.floor(i / 3);
  const col = i % 3;
  const x = kpiStartX + col * (kpiW + 0.2);
  const y = kpiStartY + row * (kpiH + 0.15);
  addKpiCard(s2, x, y, kpiW, kpiH, kpiItem.label, kpiItem.value, kpiItem.sub, kpiItem);
});

// Key highlights
s2.addShape(pres.shapes.RECTANGLE, { x: 0.5, y: 3.5, w: 9, h: 1.2, fill: { color: C.white }, shadow: cardShadow() });
s2.addText([
  { text: "核心关注", options: { bold: true, color: C.navy, fontSize: 12, breakLine: true } },
  { text: `• 日销售额 ¥${kpi.dailySales}万，环比${momChangeNum >= 0 ? '增长' : '下降'}${Math.abs(momChangeNum)}%`, options: { fontSize: 10, color: C.darkGray, breakLine: true } },
  { text: `• 出租率 ${kpi.areaRate}%（面积）/ ${kpi.shopRate}%（铺位），${lease.total.empty}个空铺待填补`, options: { fontSize: 10, color: C.darkGray, breakLine: true } },
  { text: `• 月度目标达成率 ${target.monthlyRate}%，时间进度 ${target.timeProgress}%（${target.dayOfMonth}/${target.daysInMonth}天）`, options: { fontSize: 10, color: C.darkGray } },
], { x: 0.7, y: 3.55, w: 8.6, h: 1.1, valign: "top", margin: [4, 0, 0, 0] });

// ============================================================
// SLIDE 3: PROJECT OVERVIEW
// ============================================================
const s3 = pres.addSlide();
s3.background = { color: C.offWhite };
addSectionTitle(s3, "项目基本情况", "🏢");

// Left: 经营概况
s3.addText("经营概况", { x: 0.5, y: 0.95, w: 4.3, h: 0.3, fontSize: 12, fontFace: "Arial", bold: true, color: C.blue, margin: 0 });

const bizRows = [
  ["指标", "数值"],
  ["面积出租率", { text: `${kpi.areaRate}%`, options: { bold: true, color: C.navy } }],
  ["铺位出租率", { text: `${kpi.shopRate}%`, options: { bold: true, color: C.navy } }],
  ["开业率", "/"],
  ["在营品牌数", String(kpi.brandCount)],
  ["总铺位数", String(lease.total.shops)],
  ["已租铺位数", { text: String(lease.total.rented), options: { color: C.green } }],
  ["空铺数量", { text: String(lease.total.empty), options: { color: C.red } }],
  ["已租面积(㎡)", lease.total.rentedArea],
  ["总租赁面积(㎡)", lease.total.leaseArea],
];
addDataTable(s3, 0.5, 1.3, 4.3, bizRows, [2.3, 2.0], { rowH: 0.26, fontSize: 9 });

// Right: 销售概况
s3.addText("销售概况", { x: 5.2, y: 0.95, w: 4.3, h: 0.3, fontSize: 12, fontFace: "Arial", bold: true, color: C.blue, margin: 0 });

const salesRows = [
  ["指标", "数值"],
  ["当日销售（万元）", { text: kpi.dailySales, options: { bold: true, color: C.navy } }],
  ["环比", { text: `${momChangeNum >= 0 ? '+' : ''}${kpi.momChange}%`, options: { color: momChangeNum >= 0 ? C.green : C.red } }],
  ["月度累计（万元）", kpi.monthlySales],
  ["月度目标（万元）", target.monthlyTargetWan],
  ["月度完成率", { text: `${target.monthlyRate}%`, options: { color: C.orange } }],
  ["时间进度", `${target.timeProgress}%（${target.dayOfMonth}/${target.daysInMonth}天）`],
];
addDataTable(s3, 5.2, 1.3, 4.3, salesRows, [2.3, 2.0], { rowH: 0.26, fontSize: 9 });

// ============================================================
// SLIDE 4: LEASE BY FLOOR
// ============================================================
const s4 = pres.addSlide();
s4.background = { color: C.offWhite };
addSectionTitle(s4, "出租率楼层明细", "🏗️");

const leaseRows = [
  ["楼层", "总铺位", "已租铺位", "空铺", "已租面积(㎡)", "总租赁面积(㎡)", "空铺面积(㎡)", "面积出租率"],
  ...lease.floors.map(f => [
    { text: f.floor, options: { bold: true, color: C.navy } },
    String(f.shops), String(f.rented),
    { text: String(f.empty), options: { color: f.empty > 0 ? C.red : C.darkGray } },
    f.rentedArea, f.leaseArea, f.emptyArea,
    { text: `${f.areaRate}%`, options: { color: parseFloat(f.areaRate) >= 97 ? C.green : (parseFloat(f.areaRate) >= 95 ? C.orange : C.red) } },
  ]),
  [{ text: "合计", options: { bold: true, color: C.navy } },
   { text: String(lease.total.shops), options: { bold: true } },
   { text: String(lease.total.rented), options: { bold: true, color: C.green } },
   { text: String(lease.total.empty), options: { bold: true, color: C.red } },
   { text: lease.total.rentedArea, options: { bold: true } },
   { text: lease.total.leaseArea, options: { bold: true } },
   { text: lease.total.emptyArea, options: { bold: true } },
   { text: `${lease.total.areaRate}%`, options: { bold: true, color: C.navy } }],
];
addDataTable(s4, 0.4, 1.0, 9.2, leaseRows, [0.7, 0.9, 1.0, 0.8, 1.4, 1.5, 1.2, 1.2], { rowH: 0.3, fontSize: 9 });

// Visual bars
const barY = 3.65;
const barH = 0.22;
const barGap = 0.28;
const barStartX = 1.2;
const barMaxW = 6.5;

s4.addText("楼层出租率可视化", { x: 0.5, y: 3.35, w: 3, h: 0.3, fontSize: 11, fontFace: "Arial", bold: true, color: C.gray, margin: 0 });

lease.floors.forEach((f, i) => {
  const y = barY + i * barGap;
  const rate = parseFloat(f.areaRate);
  const barColor = rate >= 97 ? C.green : (rate >= 95 ? C.orange : C.red);

  s4.addText(f.floor, { x: 0.5, y, w: 0.65, h: barH, fontSize: 9, fontFace: "Arial", bold: true, color: C.navy, align: "right", valign: "middle", margin: 0 });
  s4.addShape(pres.shapes.RECTANGLE, { x: barStartX, y, w: barMaxW, h: barH, fill: { color: "E9ECEF" } });
  s4.addShape(pres.shapes.RECTANGLE, { x: barStartX, y, w: barMaxW * (rate / 100), h: barH, fill: { color: barColor } });
  s4.addText(`${f.areaRate}%`, { x: barStartX + 0.1, y, w: 1, h: barH, fontSize: 8, fontFace: "Arial", bold: true, color: C.white, valign: "middle", margin: 0 });
  s4.addText(f.empty === 0 ? "满租" : `${f.empty}空铺`, { x: barStartX + barMaxW + 0.1, y, w: 1, h: barH, fontSize: 8, fontFace: "Arial", color: C.gray, valign: "middle", margin: 0 });
});

// ============================================================
// SLIDE 5: TRAFFIC & MEMBERS
// ============================================================
const s5 = pres.addSlide();
s5.background = { color: C.offWhite };
addSectionTitle(s5, "客流与会员", "👥");

s5.addText("客流情况", { x: 0.5, y: 0.95, w: 4.3, h: 0.3, fontSize: 12, fontFace: "Arial", bold: true, color: C.blue, margin: 0 });

const trafficRows = [
  ["指标", "当日", "月累计", "年累计"],
  ["进场客流", { text: kpi.dailyTraffic, options: { bold: true, color: C.navy } }, kpi.monthlyTraffic, kpi.yearlyTraffic],
  ["出场客流", traffic.exit.toLocaleString(), "/", "/"],
  ["滞留客流", { text: traffic.stay.toLocaleString(), options: { color: traffic.stay < 0 ? C.red : C.green } }, "/", "/"],
  ["月度目标", "/", traffic.monthlyTarget.toLocaleString(), traffic.yearlyTarget.toLocaleString()],
  ["达成率", "/", { text: `${traffic.monthRate}%`, options: { color: C.orange } }, { text: `${traffic.yearRate}%`, options: { color: C.green } }],
];
addDataTable(s5, 0.5, 1.3, 4.3, trafficRows, [1.3, 1.0, 1.0, 1.0], { rowH: 0.3, fontSize: 9 });

s5.addText("会员情况", { x: 5.2, y: 0.95, w: 4.3, h: 0.3, fontSize: 12, fontFace: "Arial", bold: true, color: C.blue, margin: 0 });

const memberRows = [
  ["指标", "当日", "月累计", "年累计"],
  ["新增注册", { text: String(member.daily), options: { bold: true, color: C.navy } }, String(member.monthly), member.yearly.toLocaleString()],
];
addDataTable(s5, 5.2, 1.3, 4.3, memberRows, [1.3, 1.0, 1.0, 1.0], { rowH: 0.3, fontSize: 9 });

addKpiCard(s5, 0.5, 3.2, 2.8, 1.1, "日进场客流", kpi.dailyTraffic, `月累计 ${kpi.monthlyTraffic}`, { borderColor: C.blue });
addKpiCard(s5, 3.55, 3.2, 2.8, 1.1, "日会员注册", `${member.daily}人`, `年累计 ${member.yearly}`, { borderColor: C.blue });
addKpiCard(s5, 6.6, 3.2, 2.9, 1.1, "客流月目标达成", `${traffic.monthRate}%`, `目标 ${traffic.monthlyTarget.toLocaleString()}`, { borderColor: C.orange, bgColor: "FFF3CD" });

// ============================================================
// SLIDE 6: FLOOR SALES
// ============================================================
const s6 = pres.addSlide();
s6.background = { color: C.offWhite };
addSectionTitle(s6, "楼层销售情况", "💰");

const floorSalesRows = [
  ["楼层", "销售额(万元)", "占比"],
  ...data.floorSales.map(f => [
    { text: f.floor, options: { bold: true, color: C.navy } },
    f.amountWan.toFixed(2),
    `${(f.amountWan / parseFloat(kpi.dailySales) * 100).toFixed(1)}%`,
  ]),
  [{ text: "合计", options: { bold: true } }, { text: kpi.dailySales, options: { bold: true } }, { text: "100%", options: { bold: true } }],
];
addDataTable(s6, 0.5, 1.0, 4, floorSalesRows, [1.0, 1.6, 1.2], { rowH: 0.3, fontSize: 9 });

s6.addChart(pres.charts.BAR, [{
  name: "销售额(万元)",
  labels: data.floorSales.map(f => f.floor),
  values: data.floorSales.map(f => parseFloat(f.amountWan.toFixed(2))),
}], {
  x: 5.0, y: 1.0, w: 4.5, h: 3.8,
  barDir: "bar",
  chartColors: [C.navy, C.blue, C.lightBlue, C.skyBlue, C.paleBlue, "AED6F1", "D4E6F1"],
  showValue: true, dataLabelPosition: "outEnd", dataLabelColor: C.darkGray, dataLabelFontSize: 8,
  showLegend: false, catAxisLabelColor: C.darkGray, catAxisLabelFontSize: 9,
  valAxisLabelColor: C.gray, valGridLine: { color: "E2E8F0", size: 0.5 }, catGridLine: { style: "none" },
});

// ============================================================
// SLIDE 7: TOP 10 BRANDS
// ============================================================
const s7 = pres.addSlide();
s7.background = { color: C.offWhite };
addSectionTitle(s7, "TOP10品牌销售", "🏆");

const brandRows = [
  ["排名", "品牌", "销售额(万元)"],
  ...data.top10.map((b, i) => [
    String(i + 1),
    { text: b.brand, options: i < 3 ? { bold: true, color: C.navy } : {} },
    b.amountWan.toFixed(2),
  ]),
];
addDataTable(s7, 0.5, 1.0, 4.0, brandRows, [0.7, 1.8, 1.5], { rowH: 0.28, fontSize: 9 });

s7.addChart(pres.charts.BAR, [{
  name: "销售额(万元)",
  labels: data.top10.map(b => b.brand),
  values: data.top10.map(b => parseFloat(b.amountWan.toFixed(2))),
}], {
  x: 5.0, y: 1.0, w: 4.5, h: 3.8,
  barDir: "bar",
  chartColors: [C.blue],
  showValue: true, dataLabelPosition: "outEnd", dataLabelColor: C.darkGray, dataLabelFontSize: 7,
  showLegend: false, catAxisLabelColor: C.darkGray, catAxisLabelFontSize: 8,
  valAxisLabelColor: C.gray, valGridLine: { color: "E2E8F0", size: 0.5 }, catGridLine: { style: "none" },
});

// ============================================================
// SLIDE 8: FORMAT SALES
// ============================================================
const s8 = pres.addSlide();
s8.background = { color: C.offWhite };
addSectionTitle(s8, "业态销售分布", "🥧");

const formatRows = [
  ["业态", "销售额(万元)", "占比"],
  ...data.formatSales.map(f => [
    { text: f.format, options: f.amountWan / parseFloat(kpi.dailySales) * 100 > 20 ? { bold: true, color: C.navy } : {} },
    f.amountWan.toFixed(2),
    `${(f.amountWan / parseFloat(kpi.dailySales) * 100).toFixed(1)}%`,
  ]),
];
addDataTable(s8, 0.5, 1.0, 4.0, formatRows, [1.6, 1.3, 1.0], { rowH: 0.3, fontSize: 9 });

s8.addChart(pres.charts.DOUGHNUT, [{
  name: "业态销售",
  labels: data.formatSales.map(f => f.format),
  values: data.formatSales.map(f => parseFloat(f.amount.toFixed(2))),
}], {
  x: 5.0, y: 1.0, w: 4.5, h: 3.8,
  showPercent: true, showTitle: false,
  chartColors: [C.red, C.blue, C.green, C.orange, C.purple, C.teal, "E67E22", "95A5A6"],
  dataLabelColor: C.white, dataLabelFontSize: 8, legendPos: "b", legendFontSize: 9,
});

// ============================================================
// SLIDE 9: MONTHLY TARGET
// ============================================================
const s9 = pres.addSlide();
s9.background = { color: C.offWhite };
addSectionTitle(s9, "月度目标追踪", "🎯");

addKpiCard(s9, 0.5, 1.0, 2.1, 1.15, "销售目标", `¥${target.monthlyTargetWan}万`, "", { borderColor: C.blue });
addKpiCard(s9, 2.8, 1.0, 2.1, 1.15, "已完成", `¥${target.monthlySalesWan}万`, `完成率 ${target.monthlyRate}%`, { borderColor: C.red, bgColor: "FFF5F5" });
addKpiCard(s9, 5.1, 1.0, 2.2, 1.15, "剩余目标", `¥${target.remainingWan}万`, `日均需完成 ¥${target.dailyNeededWan}万`, { borderColor: C.orange, bgColor: "FFF3CD" });
addKpiCard(s9, 7.5, 1.0, 2.1, 1.15, "客流月目标", traffic.monthlyTarget.toLocaleString(), `已完成 ${kpi.dailyTraffic} (${traffic.monthRate}%)`, { borderColor: C.blue });

// Progress bar
s9.addText("销售目标达成进度", { x: 0.5, y: 2.5, w: 4, h: 0.3, fontSize: 12, fontFace: "Arial", bold: true, color: C.gray, margin: 0 });
s9.addShape(pres.shapes.RECTANGLE, { x: 0.5, y: 2.9, w: 9, h: 0.35, fill: { color: "E9ECEF" } });
const progressW = 9 * Math.min(parseFloat(target.monthlyRate), 100) / 100;
s9.addShape(pres.shapes.RECTANGLE, { x: 0.5, y: 2.9, w: progressW, h: 0.35, fill: { color: C.blue } });
s9.addText(`${target.monthlyRate}%`, { x: 0.5 + progressW + 0.05, y: 2.9, w: 0.8, h: 0.35, fontSize: 10, fontFace: "Arial", bold: true, color: C.blue, valign: "middle", margin: 0 });
s9.addText("0%", { x: 0.5, y: 3.3, w: 0.5, h: 0.25, fontSize: 9, fontFace: "Arial", color: C.lightGray, margin: 0 });
s9.addText([{ text: `时间进度 ${target.timeProgress}%`, options: { color: C.orange, bold: true, fontSize: 9 } }], { x: 3.5, y: 3.3, w: 3, h: 0.25, align: "center", margin: 0 });
s9.addText("100%", { x: 9, y: 3.3, w: 0.5, h: 0.25, fontSize: 9, fontFace: "Arial", color: C.lightGray, align: "right", margin: 0 });

// ============================================================
// SLIDE 10: END
// ============================================================
const s10 = pres.addSlide();
s10.background = { color: C.navy };
s10.addShape(pres.shapes.RECTANGLE, { x: 0, y: 0, w: 10, h: 0.1, fill: { color: C.blue } });
s10.addShape(pres.shapes.RECTANGLE, { x: 0, y: 5.525, w: 10, h: 0.1, fill: { color: C.blue } });
s10.addText(`${meta.storeName} · 经营日报`, {
  x: 0.5, y: 1.5, w: 9, h: 0.8,
  fontSize: 30, fontFace: "Arial", bold: true, color: C.white, align: "center",
});
s10.addShape(pres.shapes.LINE, { x: 3.5, y: 2.5, w: 3, h: 0, line: { color: C.blue, width: 2 } });
s10.addText(meta.dateCN, {
  x: 0.5, y: 2.8, w: 9, h: 0.5,
  fontSize: 18, fontFace: "Arial", color: C.paleBlue, align: "center",
});
s10.addText("数据来源：观远BI数据平台（ADS/DWD层）", {
  x: 0.5, y: 3.5, w: 9, h: 0.35,
  fontSize: 11, fontFace: "Arial", color: C.paleBlue, align: "center",
});
s10.addText(`报告生成时间：${meta.generatedAt.slice(0, 10)}`, {
  x: 0.5, y: 3.9, w: 9, h: 0.35,
  fontSize: 11, fontFace: "Arial", color: C.paleBlue, align: "center",
});

// ============================================================
// WRITE
// ============================================================
const outputPath = `经营日报_${meta.storeName}_${meta.date.replace(/-/g, '')}.pptx`;
pres.writeFile({ fileName: outputPath }).then(() => {
  console.log(`PPTX created: ${outputPath}`);
}).catch(err => {
  console.error("Error creating PPTX:", err);
});
