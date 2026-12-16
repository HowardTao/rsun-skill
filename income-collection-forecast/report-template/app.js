/*
 * 改造预览交互（静态页专用）。
 *
 * 结构与 src/ 一一对应，便于确认后平移：
 *   AppChrome（侧栏 / 顶栏）  → 导航与口径参数
 *   AppStates（idle/loading/error/ready）→ 四个状态视图
 *   Overview + overviewCharts → 总览与 ECharts 配置
 *   DataTable + Pager + tableColumns → 三张明细表
 * 预览里「生成预测」用定时器模拟取数过程，不发任何请求。
 */
(function () {
    'use strict';

    var DATA = window.PREVIEW_DATA;
    var TABLE_VIEWS = ['contracts', 'receivables', 'renewal'];
    var STORAGE_PREFIX = 'oil-ui-preview:';

    /* ---------- 小工具 ---------- */
    function $(selector, root) {
        return (root || document).querySelector(selector);
    }
    function $$(selector, root) {
        return Array.prototype.slice.call((root || document).querySelectorAll(selector));
    }
    function esc(value) {
        return String(value === null || value === undefined ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }
    function formatAmount(value, digits) {
        if (digits === undefined) digits = 2;
        if (value === null || value === undefined || !isFinite(value)) return '—';
        return value.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
    }
    function toWan(value) {
        return value === null || value === undefined || !isFinite(value) ? null : value / 10000;
    }
    function formatWan(value, digits) {
        return formatAmount(toWan(value), digits === undefined ? 2 : digits);
    }
    function formatPercent(value, digits) {
        if (value === null || value === undefined || !isFinite(value)) return '—';
        return (value * 100).toFixed(digits === undefined ? 1 : digits) + '%';
    }
    function ratio(part, total) {
        return total > 0 ? part / total : 0;
    }
    function pad2(n) {
        return (n < 10 ? '0' : '') + n;
    }
    function toISODate(date) {
        return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
    }
    function addDays(iso, days) {
        var date = new Date(iso + 'T00:00:00');
        date.setDate(date.getDate() + days);
        return toISODate(date);
    }

    /* ---------- 列定义（沿用 src/pages/tableColumns.ts） ---------- */
    var contractBase = [
        { key: 'storeName', label: '门店名称' },
        { key: 'region', label: '区域' },
        { key: 'building', label: '楼栋' },
        { key: 'contractNo', label: '合同号', defaultVisible: true },
        { key: 'boothNo', label: '铺位号', defaultVisible: true },
        { key: 'tenantName', label: '租户名称', defaultVisible: true },
        { key: 'brand', label: '品牌', defaultVisible: true },
        { key: 'businessFormat', label: '品牌业态', defaultVisible: true },
        { key: 'mainCategory', label: '主品类' },
        { key: 'floor', label: '楼层' },
        { key: 'chargingMethod', label: '计租方式' },
        { key: 'area', label: '计租面积（㎡）', align: 'right', digits: 2, defaultVisible: true },
        { key: 'startDate', label: '起租日', defaultVisible: true },
        { key: 'endDate', label: '到期日', defaultVisible: true },
        { key: 'boothType', label: '铺位类型' },
        { key: 'contractStatus', label: '合同状态', defaultVisible: true },
        { key: 'rentTotal', label: '租金总应收（元）', align: 'right', digits: 2 },
        { key: 'rentNetTotal', label: '优惠后租金总应收（元）', align: 'right', digits: 2, defaultVisible: true },
        { key: 'propertyTotal', label: '物业费总应收（元）', align: 'right', digits: 2 },
        { key: 'propertyNetTotal', label: '优惠后物业费总应收（元）', align: 'right', digits: 2 },
        { key: 'marketingTotal', label: '营销推广费总应收（元）', align: 'right', digits: 2 },
        { key: 'marketingNetTotal', label: '优惠后营销推广费总应收（元）', align: 'right', digits: 2 },
        { key: 'rentDaily', label: '租金日单价', align: 'right', digits: 6 },
        { key: 'rentNetDaily', label: '租金日净单价', align: 'right', digits: 6 },
        { key: 'propertyDaily', label: '物业费日单价', align: 'right', digits: 6 },
        { key: 'propertyNetDaily', label: '物业费日净单价', align: 'right', digits: 6 },
        { key: 'marketingDaily', label: '营销推广费日单价', align: 'right', digits: 6 },
        { key: 'marketingNetDaily', label: '营销推广费日净单价', align: 'right', digits: 6 },
    ];
    var ACTIVE_COLUMNS = contractBase.slice();
    var MERGED_COLUMNS = contractBase.concat([
        { key: 'renewed', label: '是否续签', defaultVisible: true },
        { key: 'renewalNote', label: '续签描述' },
        { key: 'lastPeriodStart', label: '最后账期费用开始日' },
        { key: 'lastPeriodEnd', label: '最后账期费用截止日' },
        { key: 'paymentCycleDays', label: '支付周期', align: 'right', suffix: '天' },
        { key: 'advanceCollectionDays', label: '提前收款天数', align: 'right', suffix: '天' },
    ]);
    var SKIPPED_CONTRACT_COLUMNS = [
        { key: 'contractNo', label: '合同号' },
        { key: 'tenantName', label: '租户名称' },
        { key: 'boothNo', label: '铺位号' },
        { key: 'reason', label: '原因' },
    ];
    var RECEIVABLE_COLUMNS = [
        { key: 'storeName', label: '门店名称' },
        { key: 'contractNo', label: '合同号', defaultVisible: true },
        { key: 'boothNo', label: '铺位号', defaultVisible: true },
        { key: 'tenantName', label: '租户名称', defaultVisible: true },
        { key: 'region', label: '区域' },
        { key: 'building', label: '楼栋' },
        { key: 'brand', label: '品牌' },
        { key: 'businessFormat', label: '品牌业态' },
        { key: 'mainCategory', label: '主品类' },
        { key: 'floor', label: '楼层' },
        { key: 'area', label: '计租面积（㎡）', align: 'right', digits: 2 },
        { key: 'startDate', label: '起租日' },
        { key: 'endDate', label: '到期日' },
        { key: 'boothType', label: '铺位类型' },
        { key: 'contractStatus', label: '合同状态' },
        { key: 'renewed', label: '是否续签' },
        { key: 'receivableNo', label: '应收编号' },
        { key: 'billKey', label: '账单主键' },
        { key: 'feeName', label: '费用名', defaultVisible: true },
        { key: 'feeType', label: '费用类型', defaultVisible: true },
        { key: 'taxRate', label: '税率', align: 'right', digits: 4 },
        { key: 'periodStart', label: '费用开始日', defaultVisible: true },
        { key: 'periodEnd', label: '费用截止日', defaultVisible: true },
        { key: 'dueDate', label: '应收日', defaultVisible: true },
        { key: 'amount', label: '应收金额（元）', align: 'right', digits: 2 },
        { key: 'discount', label: '优惠金额（元）', align: 'right', digits: 2 },
        { key: 'netAmount', label: '优惠后应收金额（元）', align: 'right', digits: 2, defaultVisible: true },
        { key: 'received', label: '已收金额（元）', align: 'right', digits: 2, defaultVisible: true },
        { key: 'outstanding', label: '未收金额（元）', align: 'right', digits: 2, defaultVisible: true },
        { key: 'amountExTax', label: '不含税应收金额（元）', align: 'right', digits: 2 },
        { key: 'netAmountExTax', label: '不含税优惠后应收金额（元）', align: 'right', digits: 2 },
    ];

    var CONTRACT_TABS = [
        { key: 'active', label: '在执行合同' },
        { key: 'future', label: '未执行合同' },
        { key: 'merged', label: '执行+未执行清单' },
    ];
    var QUICK_OPTIONS = [
        { key: 'all', label: '全部明细' },
        { key: 'outstanding', label: '仅看未收' },
        { key: 'missingTax', label: '税率缺失' },
    ];

    /* ---------- 状态（报告为已完成预测的结果快照，锁定 ready） ---------- */
    var state = { status: 'ready', view: 'overview', bundle: DATA, error: '' };
    var tableState = {
        contracts: { tab: 'merged', query: '', status: '全部', expiringOnly: false, page: 1, pageSize: 20, sort: null, expanded: null },
        receivables: { quick: 'all', feeType: '全部', query: '', page: 1, pageSize: 20, sort: null, expanded: null },
        renewal: { mode: 'detail', query: '', page: 1, pageSize: 20, sort: null, expanded: null },
    };
    var charts = {};
    var renderKey = '';
    var tableKey = null;
    var colsSignature = {};
    var resetScrollTop = false;
    /** 卡片模式：表格已转成摘要卡，详情必须内联在被点开的卡片下方 */
    var cardQuery = window.matchMedia('(max-width: 768px)');
    function isCardMode() {
        return cardQuery.matches;
    }
    /** 满屏布局是否真的生效：看计算样式而不是类名（窄屏类名还在，只是 CSS 不生效） */
    function isFillActive() {
        return getComputedStyle($('#main-shell')).overflowY === 'hidden';
    }

    /* ---------- 图表主题（沿用 src/components/chartTheme.ts） ---------- */
    function readChartTokens() {
        var style = getComputedStyle(document.documentElement);
        function token(name) {
            return style.getPropertyValue(name).trim();
        }
        return {
            data: [1, 2, 3, 4, 5, 6].map(function (index) {
                return token('--data-' + index);
            }),
            text1: token('--text-1'),
            text2: token('--text-2'),
            text3: token('--text-3'),
            border: token('--border'),
            surface1: token('--surface-1'),
        };
    }
    function axisLabel(tokens) {
        return { color: tokens.text3, fontFamily: 'JetBrains Mono, ui-monospace, monospace', fontSize: 11 };
    }
    function gridDefault() {
        return { top: 28, right: 12, bottom: 24, left: 8, containLabel: true };
    }
    function axisX(tokens, data) {
        return {
            type: 'category',
            data: data,
            axisTick: { show: false },
            axisLine: { lineStyle: { color: tokens.border } },
            axisLabel: axisLabel(tokens),
        };
    }
    function axisY(tokens, formatter) {
        return {
            type: 'value',
            axisLine: { show: false },
            axisTick: { show: false },
            splitLine: { lineStyle: { color: tokens.border, type: [4, 4] } },
            axisLabel: Object.assign(axisLabel(tokens), { formatter: formatter }),
        };
    }
    function tooltipStyle(tokens) {
        return {
            backgroundColor: tokens.surface1,
            borderColor: tokens.border,
            borderWidth: 1,
            textStyle: { color: tokens.text1, fontSize: 12 },
            extraCssText: 'border-radius:8px;box-shadow:0 2px 8px rgba(10,15,31,0.08);',
        };
    }
    function legendStyle(tokens) {
        return { top: 0, right: 0, itemWidth: 10, itemHeight: 10, textStyle: { color: tokens.text2, fontSize: 11 } };
    }

    /* ---------- 总览派生指标（沿用 src/pages/overviewCharts.ts） ---------- */
    function monthText(month) {
        return month ? Number(month.slice(5)) + ' 月' : '';
    }
    function peakOf(monthly, stockKey, renewalKey) {
        return monthly.reduce(
            function (best, point) {
                var value = point[stockKey] + point[renewalKey];
                return value > best.value ? { month: point.month, value: value } : best;
            },
            { month: '', value: -Infinity },
        );
    }
    /** 月度脚注：峰值月份 + 续签占比，两个指标同一句式 */
    function monthlyNote(monthly, stockKey, renewalKey, total, renewalTotal, label) {
        if (!monthly.length) return '';
        var peak = peakOf(monthly, stockKey, renewalKey);
        return (
            '全年峰值在 ' +
            monthText(peak.month) +
            '（' +
            formatWan(peak.value) +
            ' 万元）；续签贡献 ' +
            formatPercent(ratio(renewalTotal, total)) +
            ' 的年度' +
            label +
            '。'
        );
    }
    /** 费项脚注：最大费项 + 占比，两个指标同一句式 */
    function feeNote(feeBreakdown, key, total, label) {
        var top = feeBreakdown.reduce(
            function (best, point) {
                return point[key] > best[key] ? point : best;
            },
            { feeType: '', income: 0, collection: 0 },
        );
        if (!top.feeType) return '';
        return top.feeType + label + ' ' + formatWan(top[key]) + ' 万元，占年度' + label + ' ' + formatPercent(ratio(top[key], total)) + '。';
    }
    function buildChartNotes(summary) {
        return {
            incomeNote: monthlyNote(
                summary.monthly,
                'incomeStock',
                'incomeRenewal',
                summary.incomeTotal,
                summary.incomeRenewalTotal,
                '收入',
            ),
            collectionNote: monthlyNote(
                summary.monthly,
                'collectionStock',
                'collectionRenewal',
                summary.collectionTotal,
                summary.collectionRenewalTotal,
                '回款',
            ),
            feeIncomeNote: feeNote(summary.feeBreakdown, 'income', summary.incomeTotal, '收入'),
            feeCollectionNote: feeNote(summary.feeBreakdown, 'collection', summary.collectionTotal, '回款'),
        };
    }
    function buildRisks(bundle, outstandingRate) {
        var summary = bundle.summary;
        var contractStats = bundle.contractStats;
        function pick(count, warnText, okText) {
            return count > 0 ? warnText : okText;
        }
        function level(count) {
            return count > 0 ? 'warn' : 'ok';
        }
        return [
            {
                label: '存量未收',
                value: formatWan(summary.outstandingStockTotal) + ' 万元',
                state: pick(summary.outstandingStockTotal, '未收率 ' + formatPercent(outstandingRate), '无未收'),
                level: level(summary.outstandingStockTotal),
                view: 'receivables',
                focus: 'outstanding',
            },
            {
                label: '90 天内到期合同',
                value: contractStats.expiringIn90Days + ' 份',
                state: pick(contractStats.expiringIn90Days, '需评估续签', '无临期'),
                level: level(contractStats.expiringIn90Days),
                view: 'contracts',
                focus: 'expiring',
            },
        ];
    }
    /** 向上取整到易读刻度：两张并排图表共用同一量程，柱高与累计线可以直接左右比较 */
    function niceCeil(value) {
        if (!(value > 0)) return 1;
        var exp = Math.pow(10, Math.floor(Math.log10(value)));
        var frac = value / exp;
        var steps = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
        for (var i = 0; i < steps.length; i += 1) {
            if (frac <= steps[i]) return steps[i] * exp;
        }
        return 10 * exp;
    }
    function buildChartOptions(bundle) {
        var tokens = readChartTokens();
        var summary = bundle.summary;
        var monthly = summary.monthly;
        var months = monthly.map(function (point) {
            return point.month.slice(5);
        });
        function wan(value) {
            var converted = toWan(value);
            return converted === null ? 0 : Number(converted.toFixed(2));
        }
        function maxOf(values) {
            return values.reduce(function (best, value) {
                return Math.max(best, value);
            }, 0);
        }
        // 量程取两个指标的较大值，两列共用：同一维度左右对照时高度可比
        var monthlyMax = niceCeil(
            maxOf(
                monthly.map(function (point) {
                    return wan(Math.max(point.incomeStock + point.incomeRenewal, point.collectionStock + point.collectionRenewal));
                }),
            ),
        );
        var cumulativeMax = niceCeil(Math.max(wan(summary.incomeTotal), wan(summary.collectionTotal)));
        var feeMax = niceCeil(
            maxOf(
                summary.feeBreakdown.map(function (point) {
                    return wan(Math.max(point.income, point.collection));
                }),
            ),
        );

        /** 月度图：存量 + 续签堆叠柱 + 累计线；两个指标只换字段与系列名 */
        function monthlyOption(stockKey, renewalKey, label) {
            var cumulative = [];
            var running = 0;
            monthly.forEach(function (point) {
                running += point[stockKey] + point[renewalKey];
                cumulative.push(wan(running));
            });
            var stockName = '存量' + label;
            var renewalName = '续签' + label;
            var cumulativeName = '累计' + label;
            return {
                grid: gridDefault(),
                tooltip: Object.assign({ trigger: 'axis' }, tooltipStyle(tokens)),
                legend: Object.assign(legendStyle(tokens), { data: [stockName, renewalName, cumulativeName] }),
                xAxis: axisX(tokens, months),
                yAxis: [
                    Object.assign(axisY(tokens, '{value} 万'), { max: monthlyMax }),
                    Object.assign(axisY(tokens, '{value} 万'), {
                        position: 'right',
                        max: cumulativeMax,
                        splitLine: { show: false },
                    }),
                ],
                series: [
                    {
                        name: stockName,
                        type: 'bar',
                        stack: 'amount',
                        barWidth: 14,
                        itemStyle: { color: tokens.data[0] },
                        data: monthly.map(function (point) {
                            return wan(point[stockKey]);
                        }),
                    },
                    {
                        name: renewalName,
                        type: 'bar',
                        stack: 'amount',
                        barWidth: 14,
                        itemStyle: { color: tokens.data[1] },
                        data: monthly.map(function (point) {
                            return wan(point[renewalKey]);
                        }),
                    },
                    {
                        name: cumulativeName,
                        type: 'line',
                        yAxisIndex: 1,
                        symbol: 'none',
                        lineStyle: { width: 2, color: tokens.data[4] },
                        itemStyle: { color: tokens.data[4] },
                        data: cumulative,
                    },
                ],
            };
        }

        /** 费项图：单系列横向条形；两个指标共用同一分类顺序与同一量程 */
        var feeOrder = summary.feeBreakdown.slice().sort(function (a, b) {
            return a.income - b.income;
        });
        function feeOption(key, label) {
            return {
                grid: Object.assign(gridDefault(), { top: 8, right: 16 }),
                tooltip: Object.assign({ trigger: 'axis', axisPointer: { type: 'shadow' } }, tooltipStyle(tokens)),
                xAxis: Object.assign(axisY(tokens, '{value}'), { splitNumber: 4, max: feeMax }),
                yAxis: {
                    type: 'category',
                    data: feeOrder.map(function (point) {
                        return point.feeType;
                    }),
                    axisTick: { show: false },
                    axisLine: { lineStyle: { color: tokens.border } },
                    axisLabel: axisLabel(tokens),
                },
                series: [
                    {
                        name: label,
                        type: 'bar',
                        barWidth: 10,
                        itemStyle: { color: tokens.data[0], borderRadius: [0, 3, 3, 0] },
                        data: feeOrder.map(function (point) {
                            return wan(point[key]);
                        }),
                    },
                ],
            };
        }

        return {
            monthlyIncome: monthlyOption('incomeStock', 'incomeRenewal', '收入'),
            monthlyCollection: monthlyOption('collectionStock', 'collectionRenewal', '回款'),
            feeIncome: feeOption('income', '收入(不含税)'),
            feeCollection: feeOption('collection', '回款(含税)'),
        };
    }

    /* ---------- 总览 ---------- */
    function disposeCharts() {
        Object.keys(charts).forEach(function (key) {
            if (charts[key]) charts[key].dispose();
            charts[key] = null;
        });
    }
    function resizeCharts() {
        Object.keys(charts).forEach(function (key) {
            if (charts[key]) charts[key].resize();
        });
    }
    function renderOverview(body) {
        disposeCharts();
        var bundle = state.bundle;
        var summary = bundle.summary;
        var contractStats = bundle.contractStats;
        var notes = buildChartNotes(summary);
        var outstandingRate = ratio(summary.outstandingStockTotal, summary.collectionTotal);
        var renewalShare = ratio(summary.collectionRenewalTotal, summary.collectionTotal);
        var risks = buildRisks(bundle, outstandingRate);
        var snapshot = bundle.snapshotTime || '—';

        var risksHtml = risks
            .map(function (item) {
                return (
                    '<li><button type="button" class="risk-row ' +
                    item.level +
                    '" data-act="risk" data-view="' +
                    item.view +
                    '" data-focus="' +
                    item.focus +
                    '"><span class="risk-main"><span class="risk-name">' +
                    esc(item.label) +
                    '</span><span class="risk-state">' +
                    esc(item.state) +
                    '</span></span><span class="risk-value">' +
                    esc(item.value) +
                    '</span><span class="risk-go" aria-hidden="true">→</span><span class="sr-only">查看明细</span></button></li>'
                );
            })
            .join('');

        // 并排矩阵的单元格按「行」交错排列：桌面两列时网格自动逐行对齐，
        // 窄屏靠 order 把同一指标的单元格归到一起
        function cell(metric, row, html) {
            var side = metric === 'income' ? 'is-left' : 'is-right';
            return '<div class="par-cell ' + side + '" data-metric="' + metric + '" data-row="' + row + '">' + html + '</div>';
        }
        function headHtml(title, basis) {
            return '<h2>' + esc(title) + '</h2><p class="basis">' + esc(basis) + '</p>';
        }
        function totalHtml(label, ariaName, total, stock, renewal) {
            var share = ratio(renewal, total);
            return (
                '<div class="kpi-label"><span>' +
                esc(label) +
                '</span></div>' +
                '<div class="kpi-value"><span class="num">' +
                formatWan(total) +
                '</span><span class="unit">万元</span></div>' +
                '<div class="composition" role="img" aria-label="' +
                esc(ariaName) +
                '构成：存量 ' +
                formatWan(stock) +
                ' 万元，占 ' +
                formatPercent(1 - share) +
                '；续签 ' +
                formatWan(renewal) +
                ' 万元，占 ' +
                formatPercent(share) +
                '"><div class="composition-bar"><span class="seg-stock" style="width: ' +
                ((1 - share) * 100).toFixed(2) +
                '%"></span><span class="seg-renewal" style="width: ' +
                (share * 100).toFixed(2) +
                '%"></span></div>' +
                '<div class="composition-legend"><span><i class="swatch stock"></i>存量 ' +
                formatWan(stock) +
                ' · ' +
                formatPercent(1 - share) +
                '</span><span><i class="swatch renewal"></i>续签 ' +
                formatWan(renewal) +
                ' · ' +
                formatPercent(share) +
                '</span></div></div>'
            );
        }
        function chartHtml(title, desc, id, ariaLabel, height, note) {
            return (
                '<section class="sec"><div class="sec-head"><h3>' +
                esc(title) +
                '</h3><p class="desc">' +
                esc(desc) +
                '</p></div>' +
                '<div class="chart" id="' +
                id +
                '" role="img" aria-label="' +
                esc(ariaLabel) +
                '" style="height: ' +
                height +
                'px"></div>' +
                '<p class="chart-note">' +
                esc(note) +
                '</p></section>'
            );
        }

        body.innerHTML =
            '<div class="page-head"><h1>收入与回款预测 · ' +
            esc(bundle.forecastYear) +
            ' · ' +
            esc(bundle.storeName) +
            ' · ' +
            esc(bundle.projectFormat) +
            '</h1><p class="page-meta">基准日 ' +
            esc(bundle.baseDate) +
            ' · 数据快照 ' +
            esc(snapshot) +
            ' · 铺位类型 ' +
            esc(bundle.boothType || '全部') +
            '</p></div>' +
            '<div class="top-pair">' +
            '<section class="verdict" aria-label="主判断"><div class="verdict-label">主判断</div><p>存量未收 <b>' +
            formatWan(summary.outstandingStockTotal) +
            ' 万元</b>（存量未收率 ' +
            formatPercent(outstandingRate) +
            '），是当前最大的回款风险；续签假定仅贡献 <b>' +
            formatPercent(renewalShare) +
            '</b> 的年度回款，影响有限。基准日后 90 天内到期 <b>' +
            contractStats.expiringIn90Days +
            ' 份</b>合同，建议优先跟进。</p></section>' +
            '<section class="sec risk-sec" aria-label="待处理风险"><div class="sec-head"><h2>待处理风险</h2><p class="desc">点击跳转对应明细</p></div>' +
            '<ul class="risk-list">' +
            risksHtml +
            '</ul></section></div>' +
            '<section class="parallel" aria-label="收入与回款并排对照">' +
            cell('income', 'head', headHtml('收入（不含税）', '按费用期间分摊')) +
            cell('collection', 'head', headHtml('回款（含税）', '按应收日归月')) +
            cell(
                'income',
                'total',
                totalHtml('年度收入', '收入', summary.incomeTotal, summary.incomeStockTotal, summary.incomeRenewalTotal),
            ) +
            cell(
                'collection',
                'total',
                totalHtml(
                    '年度回款',
                    '回款',
                    summary.collectionTotal,
                    summary.collectionStockTotal,
                    summary.collectionRenewalTotal,
                ),
            ) +
            cell(
                'income',
                'monthly',
                chartHtml('月度构成与累计', '单位：万元', 'chart-income', '月度收入构成与累计图', 260, notes.incomeNote),
            ) +
            cell(
                'collection',
                'monthly',
                chartHtml('月度构成与累计', '单位：万元', 'chart-collection', '月度回款构成与累计图', 260, notes.collectionNote),
            ) +
            cell(
                'income',
                'fee',
                chartHtml('费项结构', '按费用类型 · 单位：万元', 'chart-fee-income', '费项收入结构图', 240, notes.feeIncomeNote),
            ) +
            cell(
                'collection',
                'fee',
                chartHtml(
                    '费项结构',
                    '按费用类型 · 单位：万元',
                    'chart-fee-collection',
                    '费项回款结构图',
                    240,
                    notes.feeCollectionNote,
                ),
            ) +
            '</section>' +
            '<footer class="foot-note"><span>数据源 · ADS-租费分析-租赁合同台账明细 / ADS-租费分析-合同全周期应收明细 / DWD-D-门店信息-不含闭店 · 快照 ' +
            esc(snapshot) +
            '</span><span>口径 · 在执行 = 起租日 ≤ 基准日 ≤ 到期日；收入 = 不含税优惠后金额按费用期间分摊；回款 = 含税优惠后金额按应收日归月；续签假定回款全部计入未收</span></footer>';

        var options = buildChartOptions(bundle);
        charts.income = window.echarts.init($('#chart-income', body));
        charts.income.setOption(options.monthlyIncome, true);
        charts.collection = window.echarts.init($('#chart-collection', body));
        charts.collection.setOption(options.monthlyCollection, true);
        charts.feeIncome = window.echarts.init($('#chart-fee-income', body));
        charts.feeIncome.setOption(options.feeIncome, true);
        charts.feeCollection = window.echarts.init($('#chart-fee-collection', body));
        charts.feeCollection.setOption(options.feeCollection, true);
    }

    /* ---------- 明细表：数据 ---------- */
    function columnsOf(view) {
        if (view === 'contracts') return tableState.contracts.tab === 'merged' ? MERGED_COLUMNS : ACTIVE_COLUMNS;
        if (view === 'renewal') return tableState.renewal.mode === 'skipped' ? SKIPPED_CONTRACT_COLUMNS : RECEIVABLE_COLUMNS;
        return RECEIVABLE_COLUMNS;
    }
    function storageKeyOf(view) {
        if (view === 'contracts') return 'contracts-' + tableState.contracts.tab;
        if (view === 'renewal') return 'renewal-' + tableState.renewal.mode;
        return 'receivables';
    }
    function defaultVisibleKeys(columns) {
        var marked = columns.filter(function (column) {
            return column.defaultVisible;
        });
        return (marked.length > 0 ? marked : columns).map(function (column) {
            return column.key;
        });
    }
    function visibleKeysOf(view, columns) {
        var defaults = defaultVisibleKeys(columns);
        try {
            var raw = window.localStorage.getItem(STORAGE_PREFIX + storageKeyOf(view));
            if (!raw) return defaults;
            var saved = JSON.parse(raw);
            if (!Array.isArray(saved)) return defaults;
            var valid = saved.filter(function (key) {
                return (
                    typeof key === 'string' &&
                    columns.some(function (column) {
                        return column.key === key;
                    })
                );
            });
            return valid.length > 0 ? valid : defaults;
        } catch (error) {
            return defaults;
        }
    }
    function saveVisibleKeys(view, keys) {
        try {
            window.localStorage.setItem(STORAGE_PREFIX + storageKeyOf(view), JSON.stringify(keys));
        } catch (error) {
            /* 本地偏好不可用时忽略 */
        }
    }
    function matchesQuery(row, query, fields) {
        if (!query) return true;
        var haystack = fields
            .map(function (field) {
                return String(row[field] === null || row[field] === undefined ? '' : row[field]).toLowerCase();
            })
            .join(' ');
        return haystack.indexOf(query.toLowerCase()) >= 0;
    }
    function rowsOf(view) {
        var bundle = state.bundle;
        var ts = tableState[view];
        if (view === 'contracts') {
            var source =
                ts.tab === 'active'
                    ? bundle.activeContracts
                    : ts.tab === 'future'
                      ? bundle.futureContracts
                      : bundle.mergedContracts;
            var cutoff = addDays(bundle.baseDate, 90);
            return source.filter(function (row) {
                if (!matchesQuery(row, ts.query, ['contractNo', 'tenantName', 'boothNo', 'brand'])) return false;
                if (ts.status !== '全部' && row.contractStatus !== ts.status) return false;
                if (ts.expiringOnly) {
                    var endDate = String(row.endDate || '');
                    if (!endDate || endDate < bundle.baseDate || endDate > cutoff) return false;
                }
                return true;
            });
        }
        if (view === 'receivables') {
            return bundle.receivableDetail.filter(function (row) {
                if (ts.quick === 'outstanding' && row.outstanding <= 0) return false;
                if (ts.quick === 'missingTax' && row.taxRate !== null) return false;
                if (ts.feeType !== '全部' && row.feeType !== ts.feeType) return false;
                return matchesQuery(row, ts.query, ['contractNo', 'tenantName', 'boothNo', 'feeName']);
            });
        }
        var rows = ts.mode === 'detail' ? bundle.renewalDetail : bundle.renewalStats.skipped;
        return rows.filter(function (row) {
            return matchesQuery(
                row,
                ts.query,
                ts.mode === 'detail' ? ['contractNo', 'tenantName', 'boothNo', 'feeName'] : ['contractNo', 'tenantName', 'boothNo', 'reason'],
            );
        });
    }
    function sortRows(rows, columns, sort) {
        if (!sort) return rows;
        var column = columns.filter(function (item) {
            return item.key === sort.key;
        })[0];
        var numeric = Boolean(column) && column.digits !== undefined;
        var factor = sort.direction === 'asc' ? 1 : -1;
        return rows.slice().sort(function (a, b) {
            var left = a[sort.key];
            var right = b[sort.key];
            if (numeric) {
                var leftNumber = isFinite(Number(left)) ? Number(left) : -Infinity;
                var rightNumber = isFinite(Number(right)) ? Number(right) : -Infinity;
                return (leftNumber - rightNumber) * factor;
            }
            return String(left === null || left === undefined ? '' : left).localeCompare(
                String(right === null || right === undefined ? '' : right),
                'zh-CN',
            ) * factor;
        });
    }
    function rowKeyOf(row, index) {
        return String(row.contractNo || '') + '-' + String(row.billKey || '') + '-' + index;
    }
    function renderCell(row, column) {
        var value = row[column.key];
        if (column.digits !== undefined) {
            var valid = value !== null && value !== undefined && value !== '' && isFinite(Number(value));
            return formatAmount(valid ? Number(value) : null, column.digits) + (column.suffix && valid ? column.suffix : '');
        }
        if (column.key === 'renewed') return value ? '是' : '否';
        var text = value === null || value === undefined ? '' : String(value);
        return text || '—';
    }

    /* ---------- 明细表：骨架 ---------- */
    function statsHtml(items) {
        return items
            .map(function (item) {
                return '<span class="stat">' + esc(item.label) + ' <b>' + esc(item.value) + '</b>' + (item.unit ? ' ' + esc(item.unit) : '') + '</span>';
            })
            .join('');
    }
    function pageMeta(bundle) {
        return '数据快照 ' + (bundle.snapshotTime || '—') + ' · 铺位类型 ' + (bundle.boothType || '全部');
    }
    function searchHtml(placeholder) {
        return (
            '<label class="search-field"><svg class="icon" aria-hidden="true"><use href="#i-search" /></svg>' +
            '<input class="text-input" data-role="search" placeholder="' +
            esc(placeholder) +
            '" aria-label="' +
            esc(placeholder) +
            '" /></label>'
        );
    }
    function exportHtml() {
        return (
            '<div class="toolbar-right"><button type="button" class="btn" data-act="export" data-role="export"><svg class="icon" aria-hidden="true"><use href="#i-export" /></svg><span data-role="export-label"></span></button></div>'
        );
    }
    function tableShellHtml() {
        return (
            '<div class="table-tools"><span class="table-tools-hint"><svg class="icon" aria-hidden="true"><use href="#i-info" /></svg>点击行展开全部字段</span>' +
            '<label class="mobile-sort"><span>排序</span><select data-role="mobile-sort"></select></label>' +
            '<details class="col-settings"><summary class="btn"><span data-role="cols-label"></span><svg class="icon summary-caret" aria-hidden="true"><use href="#i-chevron" /></svg></summary>' +
            '<div class="col-settings-panel" data-role="cols-panel"></div></details></div>' +
            '<div class="table-wrap" data-role="table"></div>' +
            '<div class="detail-host" data-role="detail"></div>' +
            '<div data-role="pager"></div>'
        );
    }
    function segHtml(act, label, options, current) {
        return (
            '<div class="seg" role="group" aria-label="' +
            esc(label) +
            '">' +
            options
                .map(function (option) {
                    var on = option.key === current;
                    return (
                        '<button type="button" data-act="' +
                        act +
                        '" data-value="' +
                        esc(option.key) +
                        '"' +
                        (on ? ' class="on"' : '') +
                        ' aria-pressed="' +
                        on +
                        '"' +
                        (option.disabled ? ' disabled' : '') +
                        '>' +
                        esc(option.label) +
                        '</button>'
                    );
                })
                .join('') +
            '</div>'
        );
    }
    function renderTablePage(view, body) {
        var bundle = state.bundle;
        var ts = tableState[view];
        var head = '';
        if (view === 'contracts') {
            var cs = bundle.contractStats;
            var source =
                ts.tab === 'active'
                    ? bundle.activeContracts
                    : ts.tab === 'future'
                      ? bundle.futureContracts
                      : bundle.mergedContracts;
            var statuses = ['全部'];
            source.forEach(function (row) {
                var value = String(row.contractStatus || '');
                if (value && statuses.indexOf(value) < 0) statuses.push(value);
            });
            head =
                '<div class="page-head"><h1>合同清单</h1>' +
                '<p class="lead">基准日 ' +
                esc(bundle.baseDate) +
                ' 的日期窗口口径：在执行 = 起租日 ≤ 基准日 ≤ 到期日；未执行 = 起租日 &gt; 基准日且起租日 &lt; 到期日。可按合同状态或 90 天内到期筛选。</p>' +
                '<p class="page-meta">' +
                esc(pageMeta(bundle)) +
                '</p></div>' +
                '<div class="stats">' +
                statsHtml([
                    { label: '在执行', value: cs.activeCount, unit: '份' },
                    { label: '未执行', value: cs.futureCount, unit: '份' },
                    { label: '合并清单', value: cs.mergedCount, unit: '份' },
                    { label: '已续签', value: cs.renewedCount, unit: '份' },
                    { label: '续签新合同', value: cs.renewalNewCount, unit: '份' },
                    { label: '计租面积', value: formatAmount(cs.activeArea + cs.futureArea), unit: '㎡' },
                    { label: '90 天内到期', value: cs.expiringIn90Days, unit: '份' },
                ]) +
                '</div>' +
                '<div class="toolbar">' +
                segHtml('tab', '合同清单页签', CONTRACT_TABS, ts.tab) +
                '<label class="field"><span class="field-label">合同状态</span><select data-role="status">' +
                statuses
                    .map(function (item) {
                        return '<option value="' + esc(item) + '">' + esc(item) + '</option>';
                    })
                    .join('') +
                '</select></label>' +
                '<button type="button" class="btn" data-act="expiring" aria-pressed="false">90 天内到期</button>' +
                searchHtml('搜索合同号 / 租户 / 铺位 / 品牌') +
                exportHtml() +
                '</div>';
        } else if (view === 'receivables') {
            var rs = bundle.receivableStats;
            var feeTypes = ['全部'].concat(
                Object.keys(rs.feeTypeCounts).sort(function (a, b) {
                    return a.localeCompare(b);
                }),
            );
            head =
                '<div class="page-head"><h1>合同全周期应收明细</h1>' +
                '<p class="lead">按合同号关联合并清单，四类费用全部纳入；不含税金额 = 含税金额 / (1 + 税率)，税率缺失时留空。</p>' +
                '<p class="page-meta">' +
                esc(pageMeta(bundle)) +
                '</p></div>' +
                '<div class="stats">' +
                statsHtml([
                    { label: '明细', value: rs.detailRowCount.toLocaleString('zh-CN'), unit: '行' },
                    { label: '覆盖合同', value: rs.contractCount, unit: '份' },
                    { label: '回款合计', value: formatWan(rs.amountTotal), unit: '万元' },
                    { label: '优惠后', value: formatWan(rs.netAmountTotal), unit: '万元' },
                    { label: '已收', value: formatWan(rs.receivedTotal), unit: '万元' },
                    { label: '未收', value: formatWan(rs.outstandingTotal), unit: '万元' },
                ]) +
                '</div>' +
                '<div class="toolbar">' +
                segHtml('quick', '明细范围', QUICK_OPTIONS, ts.quick) +
                segHtml(
                    'fee',
                    '费用类型',
                    feeTypes.map(function (item) {
                        return { key: item, label: item };
                    }),
                    ts.feeType,
                ) +
                searchHtml('搜索合同号 / 租户 / 铺位 / 费用名') +
                exportHtml() +
                '</div>';
        } else {
            var ns = bundle.renewalStats;
            head =
                '<div class="page-head"><h1>续签合同应收明细 · ' +
                esc(bundle.forecastYear) +
                '</h1>' +
                '<p class="lead">预测年度内到期未续签合同假定正常续签：从到期日 +1 起按支付周期滚动，应收日落在预测年度内的账期才生成；税率固定为租金 9%、物业费 / 营销推广费 6%。</p>' +
                '<p class="page-meta">' +
                esc(pageMeta(bundle)) +
                '</p></div>' +
                '<div class="stats">' +
                statsHtml([
                    { label: '候选', value: ns.candidateCount, unit: '份' },
                    { label: '已续签排除', value: ns.excludedRenewedCount, unit: '份' },
                    { label: '生成', value: ns.generatedRowCount.toLocaleString('zh-CN'), unit: '行' },
                    { label: '覆盖', value: ns.coveredContractCount, unit: '份' },
                    { label: '年度内无应收日', value: ns.noDueDateCount, unit: '份' },
                    { label: '回款合计', value: formatWan(ns.amountTotal), unit: '万元' },
                    { label: '优惠后', value: formatWan(ns.netAmountTotal), unit: '万元' },
                    { label: '跳过', value: ns.skipped.length, unit: '份' },
                ]) +
                '</div>' +
                '<div class="toolbar">' +
                segHtml(
                    'mode',
                    '续签应收视图',
                    [
                        { key: 'detail', label: '续签应收明细' },
                        { key: 'skipped', label: '跳过合同（' + ns.skipped.length + '）', disabled: ns.skipped.length === 0 },
                    ],
                    ts.mode,
                ) +
                searchHtml(ts.mode === 'detail' ? '搜索合同号 / 租户 / 铺位 / 费用名' : '搜索合同号 / 租户 / 铺位 / 原因') +
                exportHtml() +
                '</div>' +
                (ts.mode === 'skipped'
                    ? '<p class="table-note">以下合同未生成续签应收，原因是支付周期、提前收款天数、计租面积或三费项日单价缺失。</p>'
                    : '');
        }
        body.innerHTML = head + tableShellHtml();

        var columns = columnsOf(view);
        $('[data-role="cols-panel"]', body).innerHTML =
            columns
                .map(function (column) {
                    return (
                        '<label class="col-option"><input type="checkbox" data-col="' +
                        esc(column.key) +
                        '" /><span>' +
                        esc(column.label) +
                        '</span></label>'
                    );
                })
                .join('') +
            '<div class="col-settings-actions"><button type="button" class="btn" data-act="cols-reset">恢复默认</button></div>';
        var search = $('[data-role="search"]', body);
        if (search) search.value = ts.query;
        colsSignature[view] = null;
    }

    /* ---------- 明细表：局部刷新 ---------- */
    function tableHtml(visibleColumns, pageRows, start, ts, emptyText, canReset, inlineDetail) {
        var head =
            '<th class="col-toggle" aria-label="展开明细"></th>' +
            visibleColumns
                .map(function (column, index) {
                    var className = [column.align === 'right' ? 'num-col' : '', index === 0 ? 'col-primary' : '']
                        .filter(Boolean)
                        .join(' ');
                    var sorted = ts.sort && ts.sort.key === column.key ? ts.sort.direction : null;
                    return (
                        '<th' +
                        (className ? ' class="' + className + '"' : '') +
                        ' aria-sort="' +
                        (sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : 'none') +
                        '"><button type="button" class="th-sort" data-act="sort" data-key="' +
                        esc(column.key) +
                        '" data-focus-key="sort:' +
                        esc(column.key) +
                        '">' +
                        esc(column.label) +
                        (sorted ? '<span class="sort-mark">' + (sorted === 'asc' ? '↑' : '↓') + '</span>' : '') +
                        '</button></th>'
                    );
                })
                .join('');
        var body = '';
        if (pageRows.length === 0) {
            body =
                '<tr><td colspan="' +
                (visibleColumns.length + 1) +
                '" class="empty-cell"><span>' +
                esc(emptyText) +
                '</span>' +
                (canReset ? '<button type="button" class="btn" data-act="empty-reset">清空筛选</button>' : '') +
                '</td></tr>';
        } else {
            body = pageRows
                .map(function (row, rowIndex) {
                    var key = rowKeyOf(row, start + rowIndex);
                    var expanded = ts.expanded === key;
                    var cells = visibleColumns
                        .map(function (column, index) {
                            var className = [column.align === 'right' ? 'num' : '', index === 0 ? 'col-primary' : '']
                                .filter(Boolean)
                                .join(' ');
                            var value = row[column.key];
                            var title =
                                column.digits === undefined && column.key !== 'renewed'
                                    ? String(value === null || value === undefined ? '' : value)
                                    : '';
                            return (
                                '<td' +
                                (className ? ' class="' + className + '"' : '') +
                                ' data-label="' +
                                esc(column.label) +
                                '"' +
                                (title ? ' title="' + esc(title) + '"' : '') +
                                '>' +
                                esc(renderCell(row, column)) +
                                '</td>'
                            );
                        })
                        .join('');
                    var rowHtml =
                        '<tr class="data-row' +
                        (expanded ? ' expanded' : '') +
                        '" tabindex="0" aria-expanded="' +
                        expanded +
                        '" data-act="row" data-key="' +
                        esc(key) +
                        '" data-focus-key="row:' +
                        esc(key) +
                        '"><td class="col-toggle" aria-hidden="true"><svg class="icon row-caret' +
                        (expanded ? ' open' : '') +
                        '"><use href="#i-chevron" /></svg></td>' +
                        cells +
                        '</tr>';
                    // 卡片模式：详情紧跟被点开的那张卡片，不跳到整页卡片之后
                    if (expanded && inlineDetail) {
                        rowHtml +=
                            '<tr class="detail-row"><td colspan="' + (visibleColumns.length + 1) + '">' + inlineDetail + '</td></tr>';
                    }
                    return rowHtml;
                })
                .join('');
        }
        return '<table class="data-table"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table>';
    }
    function detailHtml(columns, row) {
        if (!row) return '';
        return (
            '<div class="detail-panel"><div class="detail-head"><span>行详情 · 全部字段</span>' +
            '<button type="button" class="btn" data-act="detail-close" data-focus-key="detail:close">收起</button></div>' +
            '<dl class="detail-grid">' +
            columns
                .map(function (column) {
                    return (
                        '<div class="detail-item"><dt>' + esc(column.label) + '</dt><dd>' + esc(renderCell(row, column)) + '</dd></div>'
                    );
                })
                .join('') +
            '</dl></div>'
        );
    }
    function pagerHtml(ts, total, pageCount) {
        var start = total === 0 ? 0 : (ts.page - 1) * ts.pageSize + 1;
        var end = Math.min(total, ts.page * ts.pageSize);
        function pageButton(action, label, disabled) {
            return (
                '<button type="button" class="btn" data-act="page" data-page="' +
                action +
                '" data-focus-key="page:' +
                action +
                '"' +
                (disabled ? ' disabled' : '') +
                '>' +
                label +
                '</button>'
            );
        }
        return (
            '<div class="pager"><span class="pager-info">第 ' +
            start +
            '-' +
            end +
            ' 条 / 共 ' +
            total.toLocaleString('zh-CN') +
            ' 条</span><div class="pager-actions">' +
            '<label class="pager-size">每页<select data-role="page-size" data-focus-key="page:size">' +
            [20, 50, 100]
                .map(function (size) {
                    return '<option value="' + size + '"' + (size === ts.pageSize ? ' selected' : '') + '>' + size + '</option>';
                })
                .join('') +
            '</select>条</label>' +
            pageButton('first', '首页', ts.page <= 1) +
            pageButton('prev', '上一页', ts.page <= 1) +
            '<span class="pager-page">' +
            ts.page +
            ' / ' +
            pageCount +
            '</span>' +
            pageButton('next', '下一页', ts.page >= pageCount) +
            pageButton('last', '尾页', ts.page >= pageCount) +
            '<label class="pager-jump">跳至<input type="number" min="1" max="' +
            pageCount +
            '" value="' +
            ts.page +
            '" aria-label="跳转页码" data-role="jump" data-focus-key="page:jump" />页</label>' +
            '</div></div>'
        );
    }
    function emptyTextOf(view) {
        if (view === 'contracts') return '当前筛选条件下没有合同';
        if (view === 'receivables') return '当前筛选条件下没有应收明细';
        return tableState.renewal.mode === 'detail'
            ? '预测年度内没有可生成的续签应收（或无到期未续签合同）'
            : '没有符合搜索条件的跳过合同';
    }
    function filtersActive(view) {
        var ts = tableState[view];
        if (view === 'contracts') return ts.query !== '' || ts.status !== '全部' || ts.expiringOnly;
        if (view === 'receivables') return ts.quick !== 'all' || ts.feeType !== '全部' || ts.query !== '';
        return ts.query !== '';
    }
    function resetFilters(view) {
        var ts = tableState[view];
        ts.query = '';
        if (view === 'contracts') {
            ts.status = '全部';
            ts.expiringOnly = false;
        }
        if (view === 'receivables') {
            ts.quick = 'all';
            ts.feeType = '全部';
        }
        ts.page = 1;
        ts.expanded = null;
    }
    function updateTable(view) {
        var body = $('.view-fade', $('#view-' + view));
        if (!body) return;
        var ts = tableState[view];
        var columns = columnsOf(view);
        var visibleKeys = visibleKeysOf(view, columns);
        var visibleColumns = columns.filter(function (column) {
            return visibleKeys.indexOf(column.key) >= 0;
        });
        if (visibleColumns.length === 0) visibleColumns = columns;
        var rows = rowsOf(view);
        var sorted = sortRows(rows, columns, ts.sort);
        var pageCount = Math.max(1, Math.ceil(sorted.length / ts.pageSize));
        if (ts.page > pageCount) ts.page = pageCount;
        if (ts.page < 1) ts.page = 1;
        var start = (ts.page - 1) * ts.pageSize;
        var pageRows = sorted.slice(start, start + ts.pageSize);
        var expandedRow = null;
        if (ts.expanded) {
            pageRows.forEach(function (row, index) {
                if (rowKeyOf(row, start + index) === ts.expanded) expandedRow = row;
            });
        }

        var wrap = $('[data-role="table"]', body);
        var scrollLeft = wrap.scrollLeft;
        var scrollTop = resetScrollTop ? 0 : wrap.scrollTop;
        resetScrollTop = false;
        var active = document.activeElement;
        var focusKey = active && active.getAttribute ? active.getAttribute('data-focus-key') : null;

        // 卡片模式（≤768px）详情内联在卡片下方；桌面与平板详情在表格下方的独立面板里
        var cardMode = isCardMode();
        var detail = expandedRow ? detailHtml(columns, expandedRow) : '';
        wrap.innerHTML = tableHtml(
            visibleColumns,
            pageRows,
            start,
            ts,
            emptyTextOf(view),
            filtersActive(view),
            cardMode ? detail : '',
        );
        $('[data-role="detail"]', body).innerHTML = cardMode ? '' : detail;
        $('[data-role="pager"]', body).innerHTML = pagerHtml(ts, sorted.length, pageCount);

        // 同步控件状态（不重建节点，避免打断输入与焦点）
        $$('.seg button', body).forEach(function (button) {
            var act = button.getAttribute('data-act');
            var value = button.getAttribute('data-value');
            var current = act === 'tab' ? ts.tab : act === 'quick' ? ts.quick : act === 'fee' ? ts.feeType : ts.mode;
            var on = value === current;
            button.classList.toggle('on', on);
            button.setAttribute('aria-pressed', String(on));
        });
        var expiring = $('[data-act="expiring"]', body);
        if (expiring) {
            expiring.classList.toggle('is-on', ts.expiringOnly);
            expiring.setAttribute('aria-pressed', String(ts.expiringOnly));
        }
        var statusSelect = $('[data-role="status"]', body);
        if (statusSelect && statusSelect.value !== ts.status) statusSelect.value = ts.status;
        var search = $('[data-role="search"]', body);
        if (search && search.value !== ts.query) search.value = ts.query;
        var exportButton = $('[data-role="export"]', body);
        if (exportButton) {
            exportButton.disabled = sorted.length === 0;
            $('[data-role="export-label"]', exportButton).textContent = '导出 Excel（' + sorted.length.toLocaleString('zh-CN') + ' 行）';
        }
        $('[data-role="cols-label"]', body).textContent = '列设置（' + visibleColumns.length + '/' + columns.length + '）';
        $$('[data-col]', body).forEach(function (input) {
            input.checked = visibleKeys.indexOf(input.getAttribute('data-col')) >= 0;
        });
        var signature = visibleColumns
            .map(function (column) {
                return column.key;
            })
            .join(',');
        var mobileSort = $('[data-role="mobile-sort"]', body);
        if (mobileSort) {
            if (colsSignature[view] !== signature) {
                colsSignature[view] = signature;
                mobileSort.innerHTML =
                    '<option value="">默认</option><optgroup label="升序">' +
                    visibleColumns
                        .map(function (column) {
                            return '<option value="' + esc(column.key) + ':asc">' + esc(column.label) + ' ↑</option>';
                        })
                        .join('') +
                    '</optgroup><optgroup label="降序">' +
                    visibleColumns
                        .map(function (column) {
                            return '<option value="' + esc(column.key) + ':desc">' + esc(column.label) + ' ↓</option>';
                        })
                        .join('') +
                    '</optgroup>';
            }
            mobileSort.value = ts.sort ? ts.sort.key + ':' + ts.sort.direction : '';
        }

        wrap.scrollLeft = scrollLeft;
        wrap.scrollTop = scrollTop;
        if (focusKey) {
            var next = body.querySelector('[data-focus-key="' + focusKey + '"]');
            if (next) next.focus({ preventScroll: true });
        }
    }

    /* ---------- 顶层渲染 ---------- */
    function render() {
        var ready = state.status === 'ready' && Boolean(state.bundle);
        // 报告永远是 ready 态：视图由当前 view 决定，不存在 idle/loading/error 分支
        var sectionId = 'view-' + state.view;
        $$('.view').forEach(function (section) {
            section.hidden = section.id !== sectionId;
        });
        $$('.nav-item').forEach(function (button) {
            var active = ready && button.getAttribute('data-view') === state.view;
            button.disabled = !ready;
            button.classList.toggle('active', active);
            if (active) button.setAttribute('aria-current', 'page');
            else button.removeAttribute('aria-current');
        });
        var fill = ready && TABLE_VIEWS.indexOf(state.view) >= 0;
        $('#main-shell').classList.toggle('main-fill', fill);
        $('#main').classList.toggle('content-fill', fill);
        if (!ready) {
            disposeCharts();
            renderKey = '';
            tableKey = null;
            return;
        }
        var section = $('#' + sectionId);
        var body;
        if (renderKey !== state.view) {
            // 视图切换：换一个新节点，让 160ms 淡入重新触发
            renderKey = state.view;
            tableKey = null;
            section.innerHTML = '<div class="view-fade"></div>';
            body = $('.view-fade', section);
            window.scrollTo(0, 0);
            if (state.view === 'overview') renderOverview(body);
        } else {
            body = $('.view-fade', section);
        }
        if (state.view !== 'overview') {
            // 表格页骨架随「视图 + 页签 / 模式」重建；null 表示本轮视图刚切换，必须重建
            var subKey =
                state.view === 'contracts' ? tableState.contracts.tab : state.view === 'renewal' ? tableState.renewal.mode : '';
            var nextTableKey = state.view + ':' + subKey;
            if (tableKey !== nextTableKey) {
                tableKey = nextTableKey;
                renderTablePage(state.view, body);
            }
            updateTable(state.view);
        }
    }

    /* ---------- 导航 ---------- */
    function resetTableState(view) {
        var ts = tableState[view];
        if (!ts) return;
        ts.query = '';
        ts.page = 1;
        ts.sort = null;
        ts.expanded = null;
        if (view === 'contracts') {
            ts.tab = 'merged';
            ts.status = '全部';
            ts.expiringOnly = false;
        }
        if (view === 'receivables') {
            ts.quick = 'all';
            ts.feeType = '全部';
        }
        if (view === 'renewal') ts.mode = 'detail';
    }
    function handleView(next) {
        if (next === state.view) return;
        resetTableState(next);
        state.view = next;
        render();
    }
    function handleNavigate(next, focus) {
        resetTableState(next);
        if (next === 'receivables' && (focus === 'outstanding' || focus === 'missingTax')) tableState.receivables.quick = focus;
        if (next === 'contracts' && focus === 'expiring') tableState.contracts.expiringOnly = true;
        if (next === 'renewal' && focus === 'skipped' && state.bundle.renewalStats.skipped.length > 0) {
            tableState.renewal.mode = 'skipped';
        }
        state.view = next;
        render();
    }

    /* ---------- 导出 Excel（浏览器端 write-excel-file，不上传数据） ---------- */
    /** 当前视图要导出的子表名：合同按页签、续签按模式、应收按费用类型 */
    function exportLabel(view) {
        if (view === 'contracts') {
            return (CONTRACT_TABS.filter(function (t) { return t.key === tableState.contracts.tab; })[0] || {}).label || '合同清单';
        }
        if (view === 'renewal') return tableState.renewal.mode === 'skipped' ? '跳过合同' : '续签合同应收明细';
        var feeType = tableState.receivables.feeType;
        return '应收明细' + (feeType === '全部' ? '' : '-' + feeType);
    }
    /** 文件名：门店_铺位口径_表名_基准日，与 Excel 底稿命名一致 */
    function exportFileName(view) {
        var bundle = state.bundle;
        var scope = bundle.boothType || '全部铺位';
        return [bundle.storeName, scope, exportLabel(view), '基准日' + bundle.baseDate].join('_') + '.xlsx';
    }
    function numberFormatOf(column) {
        if (column.key === 'taxRate') return '0.00%';
        if (column.digits === 6) return '#,##0.000000';
        if (column.digits === 2) return '#,##0.00';
        return undefined;
    }
    function toCell(value, column) {
        if (value === null || value === undefined || value === '') return null;
        if (column.key === 'renewed') return value ? '是' : '否';
        var format = numberFormatOf(column);
        if (!format) {
            if (typeof value === 'number' && isFinite(value)) return value;
            if (typeof value === 'boolean') return value ? '是' : '否';
            return String(value);
        }
        var numeric = typeof value === 'number' ? value : Number(value);
        return isFinite(numeric) ? { value: numeric, format: format } : String(value);
    }
    function widthOf(column) {
        return Math.max(10, Math.min(38, String(column.label).length * 2 + 4));
    }
    /** 导出当前筛选 + 排序后的全量行（不止当前页） */
    function exportView(view) {
        if (typeof window.writeXlsxFile !== 'function') {
            toast('导出组件未加载，请确认 vendor/write-excel-file.min.js 与报告同目录');
            return;
        }
        var columns = columnsOf(view);
        var rows = sortRows(rowsOf(view), columns, tableState[view].sort);
        if (rows.length === 0) {
            toast('当前筛选没有可导出的行');
            return;
        }
        var header = columns.map(function (column) {
            return {
                value: column.label,
                fontWeight: 'bold',
                color: '#FFFFFF',
                backgroundColor: '#1F4E79',
                align: 'center',
                alignVertical: 'center',
            };
        });
        var body = rows.map(function (row) {
            return columns.map(function (column) {
                return toCell(row[column.key], column);
            });
        });
        window
            .writeXlsxFile(
                [
                    {
                        data: [header].concat(body),
                        sheet: exportLabel(view).slice(0, 31),
                        columns: columns.map(function (column) {
                            return { width: widthOf(column) };
                        }),
                        stickyRowsCount: 1,
                    },
                ],
                { fontFamily: 'PingFang SC', fontSize: 11 },
            )
            .toBlob()
            .then(function (blob) {
                var url = URL.createObjectURL(blob);
                var link = document.createElement('a');
                link.href = url;
                link.download = exportFileName(view);
                document.body.appendChild(link);
                link.click();
                link.remove();
                window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
                toast('已导出 ' + rows.length.toLocaleString('zh-CN') + ' 行');
            })
            .catch(function (error) {
                toast('导出失败：' + (error && error.message ? error.message : '未知错误'));
            });
    }

    /* ---------- 提示条 ---------- */
    var toastTimer = null;
    function toast(message) {
        var element = $('#toast');
        element.textContent = message;
        element.hidden = false;
        if (toastTimer !== null) window.clearTimeout(toastTimer);
        toastTimer = window.setTimeout(function () {
            element.hidden = true;
        }, 2600);
    }

    /* ---------- 事件 ---------- */
    function toggleColumn(view, key) {
        var columns = columnsOf(view);
        var current = visibleKeysOf(view, columns);
        var next;
        if (current.indexOf(key) >= 0) {
            if (current.length <= 1) return;
            next = current.filter(function (item) {
                return item !== key;
            });
        } else {
            var selected = {};
            current.concat([key]).forEach(function (item) {
                selected[item] = true;
            });
            next = columns
                .filter(function (column) {
                    return selected[column.key];
                })
                .map(function (column) {
                    return column.key;
                });
        }
        saveVisibleKeys(view, next);
    }
    function toggleSort(view, key) {
        var ts = tableState[view];
        if (!ts.sort || ts.sort.key !== key) ts.sort = { key: key, direction: 'asc' };
        else ts.sort = { key: key, direction: ts.sort.direction === 'asc' ? 'desc' : 'asc' };
        ts.page = 1;
        ts.expanded = null;
        resetScrollTop = true;
    }
    function toggleRow(view, key) {
        var ts = tableState[view];
        var opening = ts.expanded !== key;
        ts.expanded = opening ? key : null;
        updateTable(view);
        // 满屏布局下详情紧贴表格下方、始终可见，滚动反而把表头带出视口；
        // 其余情况（卡片模式、平板宽度的普通文档流）要把详情滚进视口，否则点在屏幕底部的行展开后看不到任何变化
        if (opening && !isFillActive()) {
            var detail = $('.detail-panel', $('#view-' + view));
            if (detail) detail.scrollIntoView({ block: 'nearest' });
        }
    }
    function applyPage(view, action, value) {
        var ts = tableState[view];
        var rows = rowsOf(view);
        var pageCount = Math.max(1, Math.ceil(rows.length / ts.pageSize));
        var next = ts.page;
        if (action === 'first') next = 1;
        else if (action === 'prev') next = ts.page - 1;
        else if (action === 'next') next = ts.page + 1;
        else if (action === 'last') next = pageCount;
        else if (action === 'jump') {
            next = Number(value);
            if (!isFinite(next)) return;
            next = Math.trunc(next);
        }
        ts.page = Math.min(pageCount, Math.max(1, next));
        ts.expanded = null;
        resetScrollTop = true;
    }

    $('#main').addEventListener('click', function (event) {
        var target = event.target.closest('[data-act]');
        if (!target || state.status !== 'ready') return;
        var act = target.getAttribute('data-act');
        var view = state.view;
        var ts = tableState[view];
        if (act === 'risk') {
            handleNavigate(target.getAttribute('data-view'), target.getAttribute('data-focus'));
            return;
        }
        if (!ts) return;
        if (act === 'tab' || act === 'mode') {
            var value = target.getAttribute('data-value');
            if (act === 'tab') {
                ts.tab = value;
                ts.status = '全部';
            } else {
                ts.mode = value;
                ts.query = '';
            }
            ts.page = 1;
            ts.sort = null;
            ts.expanded = null;
            resetScrollTop = true;
            render();
        } else if (act === 'quick' || act === 'fee') {
            if (act === 'quick') ts.quick = target.getAttribute('data-value');
            else ts.feeType = target.getAttribute('data-value');
            ts.page = 1;
            ts.expanded = null;
            resetScrollTop = true;
            updateTable(view);
        } else if (act === 'expiring') {
            ts.expiringOnly = !ts.expiringOnly;
            ts.page = 1;
            ts.expanded = null;
            resetScrollTop = true;
            updateTable(view);
        } else if (act === 'export') {
            exportView(view);
        } else if (act === 'cols-reset') {
            saveVisibleKeys(view, defaultVisibleKeys(columnsOf(view)));
            updateTable(view);
        } else if (act === 'sort') {
            toggleSort(view, target.getAttribute('data-key'));
            updateTable(view);
        } else if (act === 'row') {
            if (window.getSelection && String(window.getSelection())) return;
            toggleRow(view, target.getAttribute('data-key'));
        } else if (act === 'detail-close') {
            var closedKey = ts.expanded;
            ts.expanded = null;
            updateTable(view);
            var row = closedKey ? $('[data-key="' + closedKey + '"]', $('#view-' + view)) : null;
            if (row) {
                // 满屏布局不能滚；普通文档流里把刚收起的那一行带回视口，避免用户丢失位置
                row.focus({ preventScroll: true });
                if (!isFillActive()) row.scrollIntoView({ block: 'nearest' });
            }
        } else if (act === 'page') {
            applyPage(view, target.getAttribute('data-page'));
            updateTable(view);
        } else if (act === 'empty-reset') {
            resetFilters(view);
            resetScrollTop = true;
            render();
        }
    });

    $('#main').addEventListener('keydown', function (event) {
        if (state.status !== 'ready') return;
        var row = event.target.closest('tr.data-row');
        if (!row || (event.key !== 'Enter' && event.key !== ' ')) return;
        event.preventDefault();
        toggleRow(state.view, row.getAttribute('data-key'));
    });

    $('#main').addEventListener('input', function (event) {
        var target = event.target;
        if (target.getAttribute('data-role') !== 'search' || state.status !== 'ready') return;
        var ts = tableState[state.view];
        if (!ts) return;
        ts.query = target.value;
        ts.page = 1;
        ts.expanded = null;
        resetScrollTop = true;
        updateTable(state.view);
    });

    $('#main').addEventListener('change', function (event) {
        var target = event.target;
        if (state.status !== 'ready') return;
        var view = state.view;
        var ts = tableState[view];
        if (!ts) return;
        // 列设置复选框只有 data-col、没有 data-role，必须先判它，否则会在 role 的空值判断处提前返回
        if (target.hasAttribute('data-col')) {
            toggleColumn(view, target.getAttribute('data-col'));
            updateTable(view);
            return;
        }
        var role = target.getAttribute('data-role');
        if (!role) return;
        if (role === 'status') {
            ts.status = target.value;
            ts.page = 1;
            ts.expanded = null;
            resetScrollTop = true;
            updateTable(view);
        } else if (role === 'mobile-sort') {
            var parts = target.value ? target.value.split(':') : [];
            ts.sort = parts.length === 2 ? { key: parts[0], direction: parts[1] === 'desc' ? 'desc' : 'asc' } : null;
            ts.page = 1;
            ts.expanded = null;
            resetScrollTop = true;
            updateTable(view);
        } else if (role === 'page-size') {
            ts.pageSize = Number(target.value);
            ts.page = 1;
            ts.expanded = null;
            resetScrollTop = true;
            updateTable(view);
        } else if (role === 'jump') {
            applyPage(view, 'jump', target.value);
            updateTable(view);
        }
    });

    $$('.nav-item').forEach(function (button) {
        button.addEventListener('click', function () {
            if (state.status !== 'ready') return;
            handleView(button.getAttribute('data-view'));
        });
    });
    window.addEventListener('resize', resizeCharts);
    function onCardModeChange() {
        if (state.status === 'ready' && state.view !== 'overview') updateTable(state.view);
    }
    if (cardQuery.addEventListener) cardQuery.addEventListener('change', onCardModeChange);
    else if (cardQuery.addListener) cardQuery.addListener(onCardModeChange);

    /* 只读口径说明：报告为已完成预测的结果快照，口径取 data.js，不提供重新生成 */
    (function fillScope() {
        var el = $('#scope-readonly');
        if (!el || !DATA) return;
        var parts = [
            DATA.storeName,
            DATA.projectFormat,
            '铺位类型 ' + (DATA.boothType || '全部'),
            '基准日 ' + DATA.baseDate,
            '预测年度 ' + DATA.forecastYear,
        ];
        if (DATA.snapshotTime) parts.push('数据快照 ' + DATA.snapshotTime);
        el.textContent = parts.filter(Boolean).join(' · ');
    })();

    render();
})();
