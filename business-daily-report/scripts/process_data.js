#!/usr/bin/env node
/**
 * 经营日报 - 数据处理脚本
 * 读取6个GuanCLI导出的原始JSON文件，计算汇总指标，输出结构化数据
 * 
 * 用法:
 *   NODE_PATH=.../node_modules node process_data.js \
 *     --store "济南弘阳广场" \
 *     --date "2026-06-01" \
 *     --store-code "RSUN003039004" \
 *     --project-no "040"
 * 
 * 输出: /tmp/report_data.json (所有板块的结构化数据)
 */

const fs = require('fs');
const path = require('path');

// ---- 参数解析 ----
function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith('--')) {
      const key = args[i].slice(2);
      opts[key] = args[i + 1] || '';
      i++;
    }
  }
  return opts;
}

const opts = parseArgs();
const STORE_NAME = opts['store'] || '济南弘阳广场';
const DATE = opts['date'] || new Date().toISOString().slice(0, 10);
const STORE_CODE = opts['store-code'] || 'RSUN003039004';
const PROJECT_NO = opts['project-no'] || '040';

// ---- 工具函数 ----
function readJson(filePath) {
  try {
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (e) {
    console.warn(`Warning: Could not read ${filePath}: ${e.message}`);
    return [];
  }
}

function safeFloat(val, defaultVal = 0) {
  if (val === null || val === undefined || val === '' || val === '/') return defaultVal;
  const num = parseFloat(String(val).replace(/,/g, ''));
  return isNaN(num) ? defaultVal : num;
}

function safeInt(val, defaultVal = 0) {
  return Math.round(safeFloat(val, defaultVal));
}

function formatNum(num, decimals = 2) {
  if (num === null || num === undefined) return '/';
  return Number(num).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function formatInt(num) {
  if (num === null || num === undefined) return '/';
  return Number(num).toLocaleString('en-US');
}

function getWeekday(dateStr) {
  const days = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  return days[new Date(dateStr).getDay()];
}

function formatDateCN(dateStr) {
  const [y, m, d] = dateStr.split('-');
  return `${y}年${parseInt(m)}月${parseInt(d)}日`;
}

// ---- 读取数据 ----
const leaseData = readJson('/tmp/ds_lease.json');
const brandData = readJson('/tmp/ds_brand.json');
const trafficData = readJson('/tmp/ds_traffic.json');
const memberData = readJson('/tmp/ds_member.json');
const salesData = readJson('/tmp/ds_sales.json');
const targetData = readJson('/tmp/ds_target.json');

// 前一日销售数据（环比用）
const prevDate = new Date(DATE);
prevDate.setDate(prevDate.getDate() - 1);
const PREV_DATE = prevDate.toISOString().slice(0, 10);
const prevSalesData = readJson('/tmp/ds_sales_prev.json'); // 需提前查询保存

// ---- (1) 出租率 ----
const leaseByFloor = [];
let totalShops = 0, totalRented = 0, totalEmpty = 0;
let totalRentedArea = 0, totalLeaseArea = 0, totalEmptyArea = 0;

for (const r of leaseData) {
  const floor = r['楼层'] || r['楼层名称'] || '';
  const shops = safeInt(r['总铺位数'] || r['总铺位']);
  const rented = safeInt(r['已租铺位数'] || r['已租铺位']);
  const empty = safeInt(r['空铺位数'] || r['空铺']);
  const rentedArea = safeFloat(r['已租面积']);
  const leaseArea = safeFloat(r['总租赁面积']);
  const emptyArea = safeFloat(r['空铺面积']);

  const areaRate = leaseArea > 0 ? (rentedArea / leaseArea * 100) : 0;
  const shopRate = shops > 0 ? (rented / shops * 100) : 0;

  leaseByFloor.push({
    floor, shops, rented, empty,
    rentedArea: rentedArea.toFixed(2),
    leaseArea: leaseArea.toFixed(2),
    emptyArea: emptyArea.toFixed(2),
    areaRate: areaRate.toFixed(1),
    shopRate: shopRate.toFixed(1),
  });

  totalShops += shops;
  totalRented += rented;
  totalEmpty += empty;
  totalRentedArea += rentedArea;
  totalLeaseArea += leaseArea;
  totalEmptyArea += emptyArea;
}

const totalAreaRate = totalLeaseArea > 0 ? (totalRentedArea / totalLeaseArea * 100) : 0;
const totalShopRate = totalShops > 0 ? (totalRented / totalShops * 100) : 0;

// ---- (2) 在营品牌 ----
const brandSet = new Set();
for (const r of brandData) {
  const name = r['品牌名称'] || r['品牌'];
  if (name) brandSet.add(name);
}
const brandCount = brandSet.size;
const contractCount = brandData.length;

// ---- (3) 客流 ----
let dailyTraffic = 0, monthlyTraffic = 0, yearlyTraffic = 0;
let dailyExit = 0, monthlyTarget = 0, yearlyTarget = 0;

for (const r of trafficData) {
  dailyTraffic = safeInt(r['日进场客流'] || r['日进场']);
  monthlyTraffic = safeInt(r['月进场客流'] || r['月累计']);
  yearlyTraffic = safeInt(r['年进场客流'] || r['年累计']);
  dailyExit = safeInt(r['日出场客流'] || r['日出场']);
  monthlyTarget = safeInt(r['月度目标'] || r['月目标']);
  yearlyTarget = safeInt(r['年度目标'] || r['年目标']);
}

const stayTraffic = dailyTraffic - dailyExit;
const trafficMonthRate = monthlyTarget > 0 ? (monthlyTraffic / monthlyTarget * 100) : 0;
const trafficYearRate = yearlyTarget > 0 ? (yearlyTraffic / yearlyTarget * 100) : 0;

// ---- (4) 会员 ----
let dailyMember = 0, monthlyMember = 0, yearlyMember = 0;

for (const r of memberData) {
  dailyMember = safeInt(r['日注册数量'] || r['日注册']);
  monthlyMember = safeInt(r['月注册数量'] || r['月累计']);
  yearlyMember = safeInt(r['年注册数量'] || r['年累计']);
}

// ---- (5) 销售 ----
let dailySales = 0;
const salesByFloor = {};
const salesByBrand = {};
const salesByFormat = {};

for (const r of salesData) {
  const amount = safeFloat(r['销售金额']);
  dailySales += amount;

  const floor = r['楼层'] || '未知';
  salesByFloor[floor] = (salesByFloor[floor] || 0) + amount;

  const brand = r['品牌名称'] || r['品牌'] || '未知';
  salesByBrand[brand] = (salesByBrand[brand] || 0) + amount;

  const fmt = r['一级业态'] || '其他';
  salesByFormat[fmt] = (salesByFormat[fmt] || 0) + amount;
}

// 楼层销售排序
const floorSalesList = Object.entries(salesByFloor)
  .map(([floor, amount]) => ({ floor, amount, amountWan: amount / 10000 }))
  .sort((a, b) => b.amountWan - a.amountWan);

const floorSalesTotal = dailySales;

// TOP10品牌
const top10Brands = Object.entries(salesByBrand)
  .map(([brand, amount]) => ({ brand, amount, amountWan: amount / 10000 }))
  .sort((a, b) => b.amountWan - a.amountWan)
  .slice(0, 10);

// 业态分布
const formatSalesList = Object.entries(salesByFormat)
  .map(([fmt, amount]) => ({ format: fmt, amount, amountWan: amount / 10000 }))
  .sort((a, b) => b.amountWan - a.amountWan);

// 环比
let prevDaySales = 0;
for (const r of prevSalesData) {
  prevDaySales += safeFloat(r['销售金额']);
}
const dailySalesWan = dailySales / 10000;
const prevSalesWan = prevDaySales / 10000;
const momChange = prevDaySales > 0 ? ((dailySales - prevDaySales) / prevDaySales * 100) : 0;

// ---- (6) 销售目标 ----
let monthlyTargetSales = 0;
let targetMonth = '';

// 找当月目标
const [ty, tm] = DATE.split('-').map(Number);
for (const r of targetData) {
  const month = r['月份'] || r['月'] || '';
  const targetAmt = safeFloat(r['销售目标'] || r['月度目标']);
  if (month.includes(`${ty}-${String(tm).padStart(2, '0')}`)) {
    monthlyTargetSales = targetAmt;
    targetMonth = month;
  }
}

// 如果没找到精确月份，取最新一条
if (monthlyTargetSales === 0 && targetData.length > 0) {
  const last = targetData[targetData.length - 1];
  monthlyTargetSales = safeFloat(last['销售目标'] || last['月度目标']);
  targetMonth = last['月份'] || last['月'] || '';
}

const monthlyTargetWan = monthlyTargetSales / 10000;
const monthlySalesWan = dailySales / 10000; // 简化：月累计需要更复杂的逻辑
const monthlyRate = monthlyTargetSales > 0 ? (dailySales / monthlyTargetSales * 100) : 0;

// 时间进度
const daysInMonth = new Date(ty, tm, 0).getDate();
const dayOfMonth = parseInt(DATE.split('-')[2]);
const timeProgress = (dayOfMonth / daysInMonth * 100);

const remaining = monthlyTargetSales - dailySales;
const remainingDays = daysInMonth - dayOfMonth;
const dailyNeeded = remainingDays > 0 ? remaining / remainingDays / 10000 : 0;

// ---- 组装输出 ----
const reportData = {
  meta: {
    storeName: STORE_NAME,
    date: DATE,
    dateCN: formatDateCN(DATE),
    weekday: getWeekday(DATE),
    storeCode: STORE_CODE,
    projectNo: PROJECT_NO,
    generatedAt: new Date().toISOString(),
  },
  kpi: {
    dailySales: dailySalesWan.toFixed(2),
    monthlySales: monthlySalesWan.toFixed(2),
    momChange: momChange.toFixed(1),
    areaRate: totalAreaRate.toFixed(1),
    shopRate: totalShopRate.toFixed(1),
    brandCount,
    contractCount,
    dailyTraffic: formatInt(dailyTraffic),
    monthlyTraffic: formatInt(monthlyTraffic),
    yearlyTraffic: formatInt(yearlyTraffic),
    dailyMember,
    monthlyMember,
    yearlyMember,
  },
  lease: {
    floors: leaseByFloor,
    total: {
      shops: totalShops,
      rented: totalRented,
      empty: totalEmpty,
      rentedArea: totalRentedArea.toFixed(2),
      leaseArea: totalLeaseArea.toFixed(2),
      emptyArea: totalEmptyArea.toFixed(2),
      areaRate: totalAreaRate.toFixed(1),
      shopRate: totalShopRate.toFixed(1),
    },
  },
  traffic: {
    daily: dailyTraffic,
    exit: dailyExit,
    stay: stayTraffic,
    monthly: monthlyTraffic,
    yearly: yearlyTraffic,
    monthlyTarget,
    yearlyTarget,
    monthRate: trafficMonthRate.toFixed(1),
    yearRate: trafficYearRate.toFixed(1),
  },
  member: {
    daily: dailyMember,
    monthly: monthlyMember,
    yearly: yearlyMember,
  },
  floorSales: floorSalesList,
  top10: top10Brands,
  formatSales: formatSalesList,
  target: {
    month: targetMonth,
    monthlyTargetWan: monthlyTargetWan.toFixed(2),
    monthlySalesWan: monthlySalesWan.toFixed(2),
    monthlyRate: monthlyRate.toFixed(1),
    timeProgress: timeProgress.toFixed(1),
    remainingWan: (remaining / 10000).toFixed(2),
    dailyNeededWan: dailyNeeded.toFixed(2),
    daysInMonth,
    dayOfMonth,
  },
};

// 输出
const outputPath = '/tmp/report_data.json';
fs.writeFileSync(outputPath, JSON.stringify(reportData, null, 2), 'utf-8');
console.log(`Report data saved to ${outputPath}`);
console.log(`Store: ${STORE_NAME}, Date: ${DATE}`);
console.log(`Sales: ¥${dailySalesWan.toFixed(2)}万, Area Rate: ${totalAreaRate.toFixed(1)}%, Brands: ${brandCount}`);
