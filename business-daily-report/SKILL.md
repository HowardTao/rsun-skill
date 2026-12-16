---
name: business-daily-report
description: 弘阳集团商业广场经营日报自动生成技能。当用户要求生成经营日报、日报数据、某广场某天的经营数据报告时触发。输入日期和广场名称，自动从观远BI平台拉取6大数据集（出租率、品牌、客流、会员、销售、销售目标），生成HTML/PPT/PNG格式的经营日报。典型触发语："生成6月1日济南弘阳广场的经营日报"、"帮我做今天的日报"、"获取某天某个广场的日报"。
agent_created: true
---

# 经营日报自动生成

## 概述

从观远BI平台（GuanData）自动拉取数据，生成弘阳集团商业广场的经营日报。报告涵盖8大板块：核心KPI、项目基本情况、出租率楼层明细、客流与会员、楼层销售、TOP10品牌、业态销售分布、月度目标追踪。

## 工作流

### Step 0: 环境检查与 GuanCLI 安装

> ⚠️ **关键步骤**：本技能依赖 GuanCLI 从观远BI拉取数据。如果用户环境未安装 GuanCLI，必须先安装才能继续。

#### 0a. 检测 GuanCLI 是否已安装

按优先级检测以下路径，找到可用的 guancli 二进制：

```bash
# 依次检查（找到第一个即停止）
which guancli 2>/dev/null && echo "FOUND: $(which guancli)" || \
ls /Users/tony/.local/bin/guancli 2>/dev/null && echo "FOUND: /Users/tony/.local/bin/guancli" || \
ls /usr/local/bin/guancli 2>/dev/null && echo "FOUND: /usr/local/bin/guancli" || \
ls ~/.npm-global/bin/guancli 2>/dev/null && echo "FOUND: ~/.npm-global/bin/guancli" || \
ls /Users/tony/.workbuddy/binaries/node/workspace/node_modules/.bin/guancli 2>/dev/null && echo "FOUND: node_workspace" || \
echo "NOT_FOUND"
```

如果检测到 GuanCLI，记下其路径为 `GUANCLI`，进入 **Step 0b** 验证认证。

如果未检测到，进入 **Step 0a-Install** 安装流程。

#### 0a-Install. 安装 GuanCLI

**前置检查**：确认 Node.js 20+ 已安装：
```bash
node --version  # 需要 v20+
```

**安装命令**：按官方文档安装 guanskill 集合包（含 guancli 全套组件），完整安装/更新/软链修复流程见同仓库 `guancli-setup` 技能（`../guancli-setup/SKILL.md`，权威口径）：

```bash
npm install -g --foreground-scripts @guandata/guanskill
```

安装完成后，重新执行 **Step 0a** 检测确认安装成功。

> 详细安装指南见 `references/guancli_setup.md`。

#### 0b. 验证 GuanCLI 认证状态

```bash
$GUANCLI auth status
```

- 如果返回已登录信息（PAT 有效）→ 进入 **Step 1**
- 如果提示未登录、token 过期或认证方式不是 `personal_token` → 执行 **Step 0c** 登录

#### 0c. GuanCLI 登录认证（统一使用 PAT）

认证方式统一为 PAT（Personal Access Token），不使用用户名密码或 uIdToken。安装、更新与 PAT 配置的完整流程见同仓库的 `guancli-setup` 技能（`../guancli-setup/SKILL.md`，权威口径）；此处只列本技能的最小操作：

1. 请用户在浏览器打开 `https://rsunbi.rsun.com:9521/personal-access-token` 获取 PAT。
2. 用 PAT 登录：

```bash
$GUANCLI auth login \
  --url https://rsunbi.rsun.com:9521 \
  --domain guanbi \
  --pat <用户提供的PAT>
```

> 注意：如需使用其他租户，替换 `--url`、`--domain` 参数。PAT 只通过 `auth login` 写入配置，不写入任何文档或脚本。

登录成功后，再次执行 `auth status` 确认（应显示 `personal_token` / PAT 有效）。

### Step 1: 解析输入参数

从用户请求中提取：
- **日期**：目标数据日期，格式 `YYYY-MM-DD`（如 `2026-06-01`）。如未指定，默认使用当天。
- **广场名称**：如"济南弘阳广场"。如未指定，须询问用户。

根据广场名称查找对应的门店编码和项目编号（见 `references/store_mapping.md`）。

**如果广场不在映射表中**，使用销售数据集搜索门店编码：
```bash
$GUANCLI ds preview m561fd4c7b61843d6b74cd72 \
  --filter "门店名称 EQ {广场全称}" \
  -f json --limit 1 > /tmp/ds_store_lookup.json
```
从返回结果中提取 `门店编码` 和 `项目编码`。

> ⚠️ **重要**: 不同广场的数据集字段名存在差异！首次查询新广场时，必须先用 `--limit 1` 获取各数据集的 schema（字段名列表），确认实际字段名后再构造过滤条件。详见 `references/datasets.md`。

### Step 2: 拉取6大数据集

> 以下命令中的 `$GUANCLI` 为 Step 0 中检测到的 GuanCLI 路径。
> 过滤条件中的字段名需根据实际广场的 schema 调整（济南/南京字段名不同，见 `references/datasets.md`）。

```bash
# 环境变量
STORE_CODE="RSUN003039004"   # 根据广场替换
PROJECT_NO="040"              # 根据广场替换
DATE="2026-06-01"             # 根据输入替换

# (1) 出租率 - ADS-租赁分析-出租率-楼层-日快照
$GUANCLI ds preview a8ce96ec75e5840d5bedfbbf \
  --filter "门店编码 EQ $STORE_CODE" \
  --filter "数据日期 EQ $DATE" \
  -f json --limit 10000 > /tmp/ds_lease.json

# (2) 在营品牌 - DWD-F-合同台账明细
$GUANCLI ds preview mfcc03d2269bd4b169efe2d6 \
  --filter "门店编码 EQ $STORE_CODE" \
  --filter "合同状态 EQ 执行中" \
  -f json --limit 10000 > /tmp/ds_brand.json

# (3) 客流 - ADS-客流分析-门店客流汇总-日
$GUANCLI ds preview je42ab564a0684432ba4d586 \
  --filter "门店编码 EQ $STORE_CODE" \
  --filter "数据日期 EQ $DATE" \
  -f json --limit 10000 > /tmp/ds_traffic.json

# (4) 会员 - 03-02-DWS-F-会员注册数量-日-门店
$GUANCLI ds preview k61014c6a59b24c4dab714f7 \
  --filter "门店编码 EQ $STORE_CODE" \
  --filter "数据日期 EQ $DATE" \
  -f json --limit 10000 > /tmp/ds_member.json

# (5) 销售 - ADS-销售分析-合同销售明细-日
$GUANCLI ds preview m561fd4c7b61843d6b74cd72 \
  --filter "门店编码 EQ $STORE_CODE" \
  --filter "数据日期 EQ $DATE" \
  -f json --limit 10000 > /tmp/ds_sales.json

# (6) 销售目标 - DWD-F-项目月度销售目标
$GUANCLI ds preview c50e7123ee0bc4623a9ef8b1 \
  --filter "项目编号 EQ $PROJECT_NO" \
  -f json --limit 10000 > /tmp/ds_target.json
```

**注意事项**：
- `-f json` 输出为 JSON 数组 `[{...}, ...]`，不是嵌套 dict
- 数值字段返回的是字符串类型，需 `int(float(val))` 或 `float(val)` 转换
- `--limit` 默认值较小（约100），必须设为 `10000` 以获取完整数据
- 过滤条件中日期格式必须精确匹配数据集中的格式
- **南京弘阳广场特殊处理**：出租率数据按"楼栋"拆分为22行，需按"楼层"聚合

### Step 3: 环比/同比数据

额外查询前一日和去年同期销售数据：

```bash
# 前一日
$GUANCLI ds preview m561fd4c7b61843d6b74cd72 \
  --filter "门店编码 EQ $STORE_CODE" \
  --filter "数据日期 EQ {前一天}" \
  -f json --limit 10000 > /tmp/ds_sales_prev.json
```

### Step 4: 数据处理与计算

用 Node.js 脚本 `scripts/process_data.js` 处理原始 JSON 数据，计算汇总指标。

**关键计算逻辑**：

| 指标 | 计算方式 | 数据源 |
|------|----------|--------|
| 面积出租率 | `已租面积 / 总租赁面积 * 100` | 出租率数据集 |
| 铺位出租率 | `已租铺位 / 总铺位 * 100` | 出租率数据集 |
| 在营品牌数 | `distinct(品牌名称)` 计数 | 品牌数据集 |
| 日销售额 | `sum(销售金额)` | 销售数据集 |
| 环比 | `(当日 - 昨日) / 昨日 * 100` | 销售数据集 |
| 楼层销售 | `group by 楼层, sum(销售金额)` | 销售数据集 |
| TOP10品牌 | `group by 品牌, sum(销售金额), order desc, limit 10` | 销售数据集 |
| 业态分布 | `group by 一级业态, sum(销售金额)` | 销售数据集 |
| 月度完成率 | `月累计 / 月目标 * 100` | 销售目标数据集 |

**数据处理脚本运行方式**：
```bash
NODE_PATH=/Users/tony/.workbuddy/binaries/node/workspace/node_modules \
/Users/tony/.workbuddy/binaries/node/versions/22.22.2/bin/node \
/Users/tony/.workbuddy/skills/business-daily-report/scripts/process_data.js
```

> 注意：`process_data.js` 中的字段名为济南版。如需处理其他广场，应在脚本中适配字段差异，或直接在 inline Node.js 代码中处理（参考南京弘阳广场的处理方式）。

数据集中不存在的指标用 `"/"` 标注。

### Step 5: 生成报告

#### 5a. 生成 HTML 报告

使用 `scripts/gen_html_report.js` 生成 HTML 文件。

报告配色方案：
- 主色：navy `#1A5276`，辅色：blue `#2E86AB`
- 正面：green `#27AE60`，负面：red `#E74C3C`，预警：orange `#F39C12`
- 背景：`#F5F6FA`，卡片：`#F8F9FA`

报告8大板块：
1. **核心经营指标** - 6个KPI卡片（日销售/月累计/出租率/品牌数/客流/会员）
2. **项目基本情况** - 双表（经营概况+销售概况）
3. **出租率楼层明细** - 各层数据表 + 可视化进度条
4. **客流与会员** - 双表（客流+会员）
5. **楼层销售情况** - 表格 + Chart.js 柱状图
6. **TOP10品牌销售** - 表格 + Chart.js 横向柱状图
7. **业态销售分布** - 表格 + Chart.js 环形图
8. **月度目标追踪** - KPI卡片 + 进度条

输出文件名：`经营日报_{广场名称}_{日期}.html`

运行方式：
```bash
NODE_PATH=/Users/tony/.workbuddy/binaries/node/workspace/node_modules \
/Users/tony/.workbuddy/binaries/node/versions/22.22.2/bin/node \
/Users/tony/.workbuddy/skills/business-daily-report/scripts/gen_html_report.js
```

> 注意：gen_html_report.js 和 gen_pptx_report.js 需要读取 `/tmp/report_data.json`，需确保 process_data.js 已先执行。

#### 5b. 生成 PPT 报告（可选）

用户请求时，使用 `scripts/gen_pptx_report.js` 生成 PPTX。

使用 `pptxgenjs`（已安装在 `/Users/tony/.workbuddy/binaries/node/workspace/node_modules/pptxgenjs`），16:9 比例，10页幻灯片。

运行方式：
```bash
cd /Users/tony/.workbuddy/binaries/node/workspace && \
NODE_PATH=/Users/tony/.workbuddy/binaries/node/workspace/node_modules \
/Users/tony/.workbuddy/binaries/node/versions/22.22.2/bin/node \
/Users/tony/.workbuddy/skills/business-daily-report/scripts/gen_pptx_report.js
```

如 pptxgenjs 未安装：
```bash
cd /Users/tony/.workbuddy/binaries/node/workspace && \
/Users/tony/.workbuddy/binaries/node/versions/22.22.2/bin/npm install pptxgenjs
```

PPT结构（10页）：
- Slide 1: 封面（深蓝背景）
- Slide 2: 核心经营指标（6个KPI卡片 + 关注要点）
- Slide 3: 项目基本情况（双表）
- Slide 4: 出租率楼层明细（表 + 可视化进度条）
- Slide 5: 客流与会员（双表 + KPI卡片）
- Slide 6: 楼层销售（表 + 原生柱状图）
- Slide 7: TOP10品牌（表 + 横向柱状图）
- Slide 8: 业态销售分布（表 + 环形图）
- Slide 9: 月度目标追踪（KPI卡片 + 进度条）
- Slide 10: 结尾页

#### 5c. 生成 PNG 图片（可选）

由于本机无可用浏览器，使用 Python PIL（系统Python `/usr/bin/python3`）绘制。

**注意**：WorkBuddy managed Python 存在 code signing 问题，无法加载 Pillow 原生模块，必须使用系统 Python。

### Step 6: 交付

将生成的文件通过 `deliver_attachments` 交付给用户，并用 `preview_url`（HTML）或 `open_result_view`（PPT/PNG）展示。

## 常见问题

| 问题 | 解决方案 |
|------|----------|
| GuanCLI 未安装 | 执行 Step 0a-Install 安装流程 |
| `guancli: command not found` | 检查安装路径是否在 PATH 中，或使用绝对路径 |
| GuanCLI token 过期 | 重新执行 `auth login` 命令 |
| JSON 解析为嵌套 dict | `-f json` 输出为扁平 list，直接 `json.load(f)` |
| 数值字段是字符串 | 使用 `int(float(val))` 或 `float(val or 0)` 转换 |
| 出租率只返回部分楼层 | 检查 `--limit` 是否足够大，设为 `10000` |
| 不同广场字段名不同 | 首次查询新广场必须先用 `--limit 1` 确认 schema |
| Pillow import 失败 | 使用系统 Python `/usr/bin/python3` 而非 managed Python |
| pptxgenjs 未安装 | `cd /Users/tony/.workbuddy/binaries/node/workspace && npm install pptxgenjs` |
| 浏览器不可用 | 本机无 Chrome/Chromium，无法用 Puppeteer 截图，改用 PIL 方案 |
| 南京广场楼层数据重复 | 出租率数据按楼栋拆分，需按楼层名聚合 |

## Resources

### scripts/
- `process_data.js` - 读取6个原始JSON文件，处理计算汇总指标，输出结构化数据（济南字段名）
- `gen_html_report.js` - 生成 HTML 格式报告（读取 /tmp/report_data.json）
- `gen_pptx_report.js` - 生成 PPTX 格式报告（读取 /tmp/report_data.json）

### references/
- `datasets.md` - 6大数据集的完整字段映射、过滤条件、计算公式（含济南/南京字段差异）
- `store_mapping.md` - 广场名称 ↔ 门店编码/项目编号映射表
- `guancli_setup.md` - GuanCLI 安装与配置指南
