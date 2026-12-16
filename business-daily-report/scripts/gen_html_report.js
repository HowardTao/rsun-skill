#!/usr/bin/env node
/**
 * 经营日报 - HTML报告生成脚本
 * 读取 /tmp/report_data.json，生成完整的HTML经营日报
 * 
 * 用法:
 *   NODE_PATH=.../node_modules node gen_html_report.js
 * 
 * 输出: 工作目录下 经营日报_{广场名}_{日期}.html
 */

const fs = require('fs');

// 读取处理后的数据
const data = JSON.parse(fs.readFileSync('/tmp/report_data.json', 'utf-8'));
const { meta, kpi, lease, traffic, member, target } = data;

// 颜色方案
const colors = {
  navy: '#1a5276', blue: '#2e86ab', lightBlue: '#48a9c5',
  skyBlue: '#5dade2', paleBlue: '#85c1e9', iceBlue: '#e8f4f8',
  green: '#27ae60', red: '#e74c3c', orange: '#f39c12',
};

// 楼层出租率颜色
function leaseBarColor(rate) {
  const r = parseFloat(rate);
  if (r >= 97) return 'high';
  if (r >= 95) return 'mid';
  return 'low';
}

// 环比/同比颜色
function changeColor(val) {
  const v = parseFloat(val);
  if (v > 0) return 'positive';
  if (v < 0) return 'negative';
  return '';
}

// ---- 构建HTML ----
const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${meta.storeName}经营日报 - ${meta.dateCN}</title>
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: 'Microsoft YaHei', 'PingFang SC', sans-serif; background: #f5f6fa; color: #333; line-height: 1.6; }
.container { max-width: 1200px; margin: 0 auto; padding: 20px; }
.header { background: linear-gradient(135deg, ${colors.navy} 0%, ${colors.blue} 100%); color: white; padding: 30px; border-radius: 12px; margin-bottom: 24px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); }
.header h1 { font-size: 28px; margin-bottom: 8px; }
.header .subtitle { font-size: 18px; opacity: 0.95; }
.header .date-info { margin-top: 10px; font-size: 14px; opacity: 0.8; }

.section { background: white; border-radius: 12px; padding: 24px; margin-bottom: 20px; box-shadow: 0 2px 8px rgba(0,0,0,0.06); }
.section-title { font-size: 20px; font-weight: bold; color: ${colors.navy}; margin-bottom: 16px; padding-bottom: 10px; border-bottom: 2px solid ${colors.iceBlue}; display: flex; align-items: center; gap: 8px; }
.section-title .icon { font-size: 22px; }

.kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 20px; }
.kpi-card { background: linear-gradient(135deg, #f8f9fa 0%, #e9ecef 100%); border-radius: 10px; padding: 20px; text-align: center; border-left: 4px solid ${colors.blue}; transition: transform 0.2s; }
.kpi-card:hover { transform: translateY(-2px); }
.kpi-card .label { font-size: 13px; color: #666; margin-bottom: 8px; }
.kpi-card .value { font-size: 26px; font-weight: bold; color: ${colors.navy}; }
.kpi-card .sub { font-size: 12px; color: #888; margin-top: 4px; }
.kpi-card.up .sub { color: ${colors.green}; }
.kpi-card.down .sub { color: ${colors.red}; }
.kpi-card.highlight-card { border-left-color: ${colors.red}; background: linear-gradient(135deg, #fff5f5 0%, #ffe8e8 100%); }
.kpi-card.green-card { border-left-color: ${colors.green}; background: linear-gradient(135deg, #f0fff4 0%, #e0f8e8 100%); }

.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.three-col { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; }
@media (max-width: 900px) { .two-col, .three-col { grid-template-columns: 1fr; } }

table { width: 100%; border-collapse: collapse; margin-top: 12px; font-size: 14px; }
th { background: ${colors.navy}; color: white; padding: 10px 12px; text-align: center; font-weight: 500; font-size: 13px; }
td { padding: 9px 12px; text-align: center; border-bottom: 1px solid #eee; font-size: 13px; }
tr:nth-child(even) { background: #f8f9fa; }
tr:hover { background: ${colors.iceBlue}; }

.highlight { font-weight: bold; color: ${colors.navy}; }
.positive { color: ${colors.green}; font-weight: 500; }
.negative { color: ${colors.red}; font-weight: 500; }
.warning { color: ${colors.orange}; font-weight: 500; }

.chart-container { height: 320px; margin-top: 16px; position: relative; }

.lease-floor { display: flex; align-items: center; gap: 8px; margin: 6px 0; }
.lease-floor .floor-label { width: 35px; font-weight: bold; color: ${colors.navy}; font-size: 13px; text-align: right; }
.lease-floor .bar-bg { flex: 1; height: 22px; background: #e9ecef; border-radius: 4px; overflow: hidden; position: relative; }
.lease-floor .bar-fill { height: 100%; border-radius: 4px; transition: width 0.6s ease; display: flex; align-items: center; padding-left: 6px; }
.lease-floor .bar-fill.high { background: linear-gradient(90deg, ${colors.green}, #2ecc71); }
.lease-floor .bar-fill.mid { background: linear-gradient(90deg, ${colors.orange}, #f1c40f); }
.lease-floor .bar-fill.low { background: linear-gradient(90deg, ${colors.red}, #ec7063); }
.lease-floor .rate-text { font-size: 12px; color: white; font-weight: bold; }
.lease-floor .rate-val { width: 50px; font-size: 12px; color: #555; text-align: left; padding-left: 4px; }

.note { background: #fff3cd; border-left: 4px solid ${colors.orange}; padding: 12px 16px; border-radius: 6px; margin-top: 16px; font-size: 13px; color: #856404; }
.footer { text-align: center; padding: 20px; color: #888; font-size: 12px; }
</style>
<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>${meta.storeName} · 经营日报</h1>
    <div class="subtitle">${meta.dateCN}（${meta.weekday}）</div>
    <div class="date-info">数据时间：${meta.date} | 项目编号：${meta.projectNo} | 门店编码：${meta.storeCode} | 数据来源：BI数据平台（DWD/ADS层）</div>
  </div>

  <!-- 一、核心KPI概览 -->
  <div class="section">
    <div class="section-title"><span class="icon">📊</span> 一、核心经营指标</div>
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="label">当日销售额</div>
        <div class="value">¥${kpi.dailySales}万</div>
        <div class="sub ${changeColor(kpi.momChange)}">环比昨日 ${parseFloat(kpi.momChange) >= 0 ? '+' : ''}${kpi.momChange}%</div>
      </div>
      <div class="kpi-card ${parseFloat(kpi.monthlyRate) < 10 ? 'highlight-card' : ''}">
        <div class="label">月度累计销售</div>
        <div class="value">¥${kpi.monthlySales}万</div>
        <div class="sub warning">目标达成 ${target.monthlyRate}%</div>
      </div>
      <div class="kpi-card green-card">
        <div class="label">面积出租率</div>
        <div class="value">${kpi.areaRate}%</div>
        <div class="sub">铺位出租率 ${kpi.shopRate}%</div>
      </div>
      <div class="kpi-card">
        <div class="label">在营品牌数</div>
        <div class="value">${kpi.brandCount}家</div>
        <div class="sub">执行中合同 ${kpi.contractCount}份</div>
      </div>
      <div class="kpi-card">
        <div class="label">当日进场客流</div>
        <div class="value">${kpi.dailyTraffic}</div>
        <div class="sub">月累计 ${kpi.monthlyTraffic}</div>
      </div>
      <div class="kpi-card">
        <div class="label">当日会员注册</div>
        <div class="value">${kpi.dailyMember}人</div>
        <div class="sub">年累计 ${kpi.yearlyMember}</div>
      </div>
    </div>
  </div>

  <!-- 二、项目基本情况 -->
  <div class="section">
    <div class="section-title"><span class="icon">🏢</span> 二、项目基本情况</div>
    <div class="two-col">
      <div>
        <h4 style="margin-bottom:10px;color:#555;">经营概况</h4>
        <table>
          <tr><td style="text-align:left;width:45%">面积出租率</td><td class="highlight">${kpi.areaRate}%</td></tr>
          <tr><td style="text-align:left">铺位出租率</td><td class="highlight">${kpi.shopRate}%</td></tr>
          <tr><td style="text-align:left">开业率</td><td>/</td></tr>
          <tr><td style="text-align:left">在营品牌数</td><td>${kpi.brandCount}</td></tr>
          <tr><td style="text-align:left">总铺位数</td><td>${lease.total.shops}</td></tr>
          <tr><td style="text-align:left">已租铺位数</td><td class="positive">${lease.total.rented}</td></tr>
          <tr><td style="text-align:left">空铺数量</td><td class="negative">${lease.total.empty}</td></tr>
          <tr><td style="text-align:left">已租面积(㎡)</td><td>${lease.total.rentedArea}</td></tr>
          <tr><td style="text-align:left">总租赁面积(㎡)</td><td>${lease.total.leaseArea}</td></tr>
        </table>
      </div>
      <div>
        <h4 style="margin-bottom:10px;color:#555;">销售概况</h4>
        <table>
          <tr><td style="text-align:left;width:45%">当日销售（万元）</td><td class="highlight">${kpi.dailySales}</td></tr>
          <tr><td style="text-align:left">环比</td><td class="${changeColor(kpi.momChange)}">${parseFloat(kpi.momChange) >= 0 ? '+' : ''}${kpi.momChange}%</td></tr>
          <tr><td style="text-align:left">月度累计（万元）</td><td>${kpi.monthlySales}</td></tr>
          <tr><td style="text-align:left">月度目标（万元）</td><td>${target.monthlyTargetWan}</td></tr>
          <tr><td style="text-align:left">月度完成率</td><td class="warning">${target.monthlyRate}%</td></tr>
          <tr><td style="text-align:left">时间进度</td><td>${target.timeProgress}%（${target.dayOfMonth}/${target.daysInMonth}天）</td></tr>
        </table>
      </div>
    </div>
  </div>

  <!-- 三、出租率楼层明细 -->
  <div class="section">
    <div class="section-title"><span class="icon">🏗️</span> 三、出租率楼层明细</div>
    <table>
      <tr>
        <th>楼层</th><th>总铺位</th><th>已租铺位</th><th>空铺数量</th>
        <th>已租面积(㎡)</th><th>总租赁面积(㎡)</th><th>空铺面积(㎡)</th><th>面积出租率</th>
      </tr>
      ${lease.floors.map(f => `
      <tr>
        <td class="highlight">${f.floor}</td><td>${f.shops}</td><td>${f.rented}</td>
        <td class="${f.empty > 0 ? 'negative' : ''}">${f.empty}</td>
        <td>${f.rentedArea}</td><td>${f.leaseArea}</td><td>${f.emptyArea}</td>
        <td class="${parseFloat(f.areaRate) >= 97 ? 'positive' : (parseFloat(f.areaRate) >= 95 ? 'warning' : 'negative')}">${f.areaRate}%</td>
      </tr>`).join('')}
      <tr style="background:${colors.iceBlue};font-weight:bold;">
        <td>合计</td><td>${lease.total.shops}</td><td class="positive">${lease.total.rented}</td>
        <td class="negative">${lease.total.empty}</td>
        <td>${lease.total.rentedArea}</td><td>${lease.total.leaseArea}</td><td>${lease.total.emptyArea}</td>
        <td class="highlight">${lease.total.areaRate}%</td>
      </tr>
    </table>
    <div style="margin-top:16px;">
      <h4 style="margin-bottom:12px;color:#555;">楼层出租率可视化</h4>
      ${lease.floors.map(f => `
      <div class="lease-floor">
        <div class="floor-label">${f.floor}</div>
        <div class="bar-bg"><div class="bar-fill ${leaseBarColor(f.areaRate)}" style="width:${f.areaRate}%"><span class="rate-text">${f.areaRate}%</span></div></div>
        <div class="rate-val">${f.empty === 0 ? '满租' : f.empty + '空铺'}</div>
      </div>`).join('')}
    </div>
  </div>

  <!-- 四、客流与会员 -->
  <div class="section">
    <div class="section-title"><span class="icon">👥</span> 四、客流与会员</div>
    <div class="two-col">
      <div>
        <h4 style="margin-bottom:10px;color:#555;">客流情况</h4>
        <table>
          <tr><th>指标</th><th>当日</th><th>月累计</th><th>年累计</th></tr>
          <tr><td style="text-align:left">进场客流</td><td class="highlight">${kpi.dailyTraffic}</td><td>${kpi.monthlyTraffic}</td><td>${kpi.yearlyTraffic}</td></tr>
          <tr><td style="text-align:left">出场客流</td><td>${traffic.exit.toLocaleString()}</td><td>/</td><td>/</td></tr>
          <tr><td style="text-align:left">滞留客流</td><td class="${traffic.stay < 0 ? 'negative' : 'positive'}">${traffic.stay.toLocaleString()}</td><td>/</td><td>/</td></tr>
          <tr><td style="text-align:left">月度目标</td><td>/</td><td>${traffic.monthlyTarget.toLocaleString()}</td><td>${traffic.yearlyTarget.toLocaleString()}</td></tr>
          <tr><td style="text-align:left">达成率</td><td>/</td><td class="warning">${traffic.monthRate}%</td><td class="positive">${traffic.yearRate}%</td></tr>
        </table>
      </div>
      <div>
        <h4 style="margin-bottom:10px;color:#555;">会员情况</h4>
        <table>
          <tr><th>指标</th><th>当日</th><th>月累计</th><th>年累计</th></tr>
          <tr><td style="text-align:left">新增注册</td><td class="highlight">${member.daily}</td><td>${member.monthly}</td><td>${member.yearly.toLocaleString()}</td></tr>
        </table>
      </div>
    </div>
  </div>

  <!-- 五、楼层销售 -->
  <div class="section">
    <div class="section-title"><span class="icon">💰</span> 五、楼层销售情况</div>
    <div class="two-col">
      <div>
        <table>
          <tr><th>楼层</th><th>销售额(万元)</th><th>占比</th></tr>
          ${data.floorSales.map(f => `
          <tr>
            <td class="highlight">${f.floor}</td><td>${f.amountWan.toFixed(2)}</td>
            <td>${(f.amountWan / kpi.dailySales * 100).toFixed(1)}%</td>
          </tr>`).join('')}
          <tr style="background:${colors.iceBlue};font-weight:bold;">
            <td>合计</td><td>${kpi.dailySales}</td><td>100%</td>
          </tr>
        </table>
      </div>
      <div><div class="chart-container"><canvas id="chart-floor"></canvas></div></div>
    </div>
  </div>

  <!-- 六、TOP10品牌 -->
  <div class="section">
    <div class="section-title"><span class="icon">🏆</span> 六、TOP10品牌销售</div>
    <div class="two-col">
      <div>
        <table>
          <tr><th>排名</th><th>品牌</th><th>销售额(万元)</th></tr>
          ${data.top10.map((b, i) => `
          <tr>
            <td>${i + 1}</td><td class="highlight">${b.brand}</td><td>${b.amountWan.toFixed(2)}</td>
          </tr>`).join('')}
        </table>
      </div>
      <div><div class="chart-container"><canvas id="chart-top10"></canvas></div></div>
    </div>
  </div>

  <!-- 七、业态销售分布 -->
  <div class="section">
    <div class="section-title"><span class="icon">🥧</span> 七、业态销售分布</div>
    <div class="two-col">
      <div>
        <table>
          <tr><th>业态</th><th>销售额(万元)</th><th>占比</th></tr>
          ${data.formatSales.map(f => `
          <tr>
            <td class="${f.amountWan / kpi.dailySales * 100 > 20 ? 'highlight' : ''}">${f.format}</td>
            <td>${f.amountWan.toFixed(2)}</td>
            <td>${(f.amountWan / kpi.dailySales * 100).toFixed(1)}%</td>
          </tr>`).join('')}
        </table>
      </div>
      <div><div class="chart-container"><canvas id="chart-format"></canvas></div></div>
    </div>
  </div>

  <!-- 八、月度目标追踪 -->
  <div class="section">
    <div class="section-title"><span class="icon">🎯</span> 八、月度目标追踪</div>
    <div class="kpi-grid">
      <div class="kpi-card">
        <div class="label">${target.dayOfMonth}月销售目标</div>
        <div class="value">¥${target.monthlyTargetWan}万</div>
      </div>
      <div class="kpi-card">
        <div class="label">${target.dayOfMonth}月已完成</div>
        <div class="value">¥${target.monthlySalesWan}万</div>
        <div class="sub">完成率 ${target.monthlyRate}%</div>
      </div>
      <div class="kpi-card">
        <div class="label">剩余目标</div>
        <div class="value">¥${target.remainingWan}万</div>
        <div class="sub">日均需完成 ¥${target.dailyNeededWan}万</div>
      </div>
      <div class="kpi-card">
        <div class="label">客流月目标</div>
        <div class="value">${traffic.monthlyTarget.toLocaleString()}</div>
        <div class="sub">已完成 ${kpi.dailyTraffic} (${traffic.monthRate}%)</div>
      </div>
    </div>
    <div style="margin-top:16px;">
      <h4 style="margin-bottom:10px;color:#555;">销售目标达成进度</h4>
      <div style="background:#e9ecef;border-radius:8px;height:30px;overflow:hidden;">
        <div style="background:linear-gradient(90deg,${colors.blue},${colors.lightBlue});height:100%;width:${Math.min(parseFloat(target.monthlyRate), 100)}%;border-radius:8px;display:flex;align-items:center;justify-content:center;">
          <span style="color:white;font-size:11px;font-weight:bold;">${target.monthlyRate}%</span>
        </div>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:12px;color:#888;margin-top:4px;">
        <span>0%</span>
        <span style="color:${colors.orange};">⏱ 时间进度 ${target.timeProgress}%</span>
        <span>100%</span>
      </div>
    </div>
  </div>

  <div class="note">
    <strong>说明：</strong>
    ① 开业率数据当前数据集未提供，以"/"标注；② 出租率数据为${meta.date}日快照；③ 数据来源：观远BI数据平台（ADS/DWD层）
  </div>

  <div class="footer">
    ${meta.storeName} · 经营日报 | 报告生成时间：${meta.generatedAt.slice(0, 10)} | 数据来源：观远BI数据平台（ADS/DWD层）
  </div>
</div>

<script>
// Floor sales bar chart
new Chart(document.getElementById('chart-floor'), {
  type: 'bar',
  data: {
    labels: ${JSON.stringify(data.floorSales.map(f => f.floor))},
    datasets: [{
      label: '销售额(万元)',
      data: ${JSON.stringify(data.floorSales.map(f => parseFloat(f.amountWan.toFixed(2))))},
      backgroundColor: ['#1a5276','#2e86ab','#48a9c5','#5dade2','#85c1e9','#aed6f1','#d4e6f1'],
      borderRadius: 4
    }]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y',
    plugins: { legend: { display: false } },
    scales: { x: { title: { display: true, text: '万元' } } }
  }
});

// TOP10 brand chart
new Chart(document.getElementById('chart-top10'), {
  type: 'bar',
  data: {
    labels: ${JSON.stringify(data.top10.map(b => b.brand))},
    datasets: [{
      label: '销售额(万元)',
      data: ${JSON.stringify(data.top10.map(b => parseFloat(b.amountWan.toFixed(2))))},
      backgroundColor: 'rgba(46,134,171,0.8)',
      borderRadius: 4
    }]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    indexAxis: 'y',
    plugins: { legend: { display: false } },
    scales: { x: { title: { display: true, text: '万元' } } }
  }
});

// Format sales doughnut chart
new Chart(document.getElementById('chart-format'), {
  type: 'doughnut',
  data: {
    labels: ${JSON.stringify(data.formatSales.map(f => f.format))},
    datasets: [{
      data: ${JSON.stringify(data.formatSales.map(f => parseFloat(f.amount.toFixed(2))))},
      backgroundColor: ['#e74c3c','#3498db','#2ecc71','#f39c12','#9b59b6','#1abc9c','#e67e22','#95a5a6'],
      borderWidth: 2,
      borderColor: '#fff'
    }]
  },
  options: {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'right', labels: { font: { size: 12 } } },
      tooltip: {
        callbacks: {
          label: function(context) {
            const total = context.dataset.data.reduce((a,b) => a+b, 0);
            const pct = ((context.raw / total) * 100).toFixed(1);
            return context.label + ': ¥' + (context.raw/10000).toFixed(2) + '万 (' + pct + '%)';
          }
        }
      }
    }
  }
});
</script>
</body>
</html>`;

// 写入文件
const outputPath = `经营日报_${meta.storeName}_${meta.date.replace(/-/g, '')}.html`;
fs.writeFileSync(outputPath, html, 'utf-8');
console.log(`HTML report generated: ${outputPath}`);
