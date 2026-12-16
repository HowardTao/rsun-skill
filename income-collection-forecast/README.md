# 商业收入及回款预测

## 项目简介

按用户指定的**基准日**与**门店**，从观远 BI 拉取门店租赁合同数据，生成收入/回款预测的中间临时表（Excel），并汇总为一份自包含 **HTML 报告**（最终交付物）：

| 中间临时表 | 说明 | 列数 |
|---|---|---|
| 在执行合同临时表 | 起租日 ≤ 基准日 ≤ 到期日 的存量合同（模式 A） | 28 |
| 未执行合同临时表 | 起租日 > 基准日 且 起租日 < 到期日 的已签约未起租合同（模式 B） | 28 |
| 执行+未执行合同清单 | 两表按（门店, 铺位号）匹配续签关系后合并，并附加收款周期信息 | 34 |
| 合同全周期应收明细 | 按合同号关联应收账单明细（含 12 个合同属性列与不含税金额计算） | 31 |
| 续签合同应收明细 | 预测年度内到期未续签合同假定续签，滚动生成应收预测 | 31 |

**最终交付物 = HTML 报告**：由 `build_html_report.py` 把中间表汇总成 `output/<门店简称>收入与回款预测_<基准日>/` 目录，双击其中的 `index.html` 即开（`file://` 直接可读、可离线，无需本地服务）。报告含预测总览（主判断 + 待处理风险 + 收入/回款并排矩阵）与合同清单/应收明细/续签应收三个明细页签；明细分页浏览、可按当前筛选全量导出 Excel。中间临时表 xlsx 仍生成在 `output/` 作为数据底稿。

**数据源**（观远 BI）：

- `ADS-租费分析-租赁合同台账明细`（dsId `k3a8a2772ee4143d694a2ecd`）——合同清单主表，一行一合同，每日约 02:00 更新快照；
- `ADS-租费分析-合同全周期应收明细`（dsId `ud1f309f6e04d4285b7364c4`）——收入/回款预测金额主表，一行一条应收账单明细；
- `DWD-D-门店信息-不含闭店`（dsId `tea7e5766c192436387a030d`）——门店与业态清单唯一来源（按用户行权限过滤，实测 13 家：家居 5 + 购物中心 8）。

中间临时表为流程的**基础表**；**最终输出为 HTML 报告**（口径与列结构权威文档见 `SKILL.md`，项目背景、已确认决策与变更日志见 `PROJECT_MEMORY.md`）。

## 目录结构

```
income-collection-forecast/
├── README.md                  # 本文件
├── SKILL.md                   # 技能完整执行流程与口径（权威文档）
├── PROJECT_MEMORY.md          # 项目记忆（开发者维护，非运行依赖，可溯源口径）
├── references/
│   ├── dataset-and-rules.md   # 数据集字段（含门店信息）、口径验证记录、门店清单规则、列清单
│   └── environment-setup.md   # 观远 BI MCP（GuanMCP）连接与数据集权限申请（低频参考）
├── scripts/
│   ├── make_report.py         # 在执行/未执行合同临时表生成器（--mode active/future）
│   ├── merge_contracts.py     # 执行+未执行合同清单合并器（续签标记，30 列基础表）
│   ├── receivable_detail.py   # 应收明细临时表生成 + 合并清单收款周期升级（34 列）
│   ├── renewal_receivable.py  # 续签合同应收明细生成器（假定续签滚动预测）
│   └── build_html_report.py   # HTML 报告生成器（读三张中间表 → 汇总 → 自包含报告目录）
└── report-template/           # HTML 报告模板唯一真身（index/styles/app.js + vendor 内联 echarts、write-excel-file）
```

> 运行产物（中间临时表 xlsx）输出到**用户当前工作目录**的 `output/` 文件夹，不在技能目录内（见「使用说明」）。

## 环境要求

- **观远 BI MCP（GuanMCP）**：取数通道。由客户端的「观远BI（企业直连）」连接器接入（端点 `https://rsunbi.rsun.com:9521/mcp`），成员填本人 PAT（`gdpat_` 开头，观远 BI「个人设置 → API 令牌」生成），按本人权限查数；需能访问下述三个数据集（需向观远管理员申请数据集权限）。详见 `references/environment-setup.md`。
- **Python 3** + **openpyxl**（脚本唯一第三方依赖）：命令 `python3`（Windows 上为 `python`）；用 `python3 --version` / `python --version` 探测可用解释器，不绑定特定客户端的安装路径。

> 不再依赖 guancli CLI 与 Node.js；取数全部由 MCP 的 `execute_sql_query` 完成。

## 安装步骤

### 1. 克隆仓库

```bash
git clone https://github.com/HowardTao/rsun-skill.git
```

### 2. 接入观远 BI MCP

本技能通过观远官方 GuanMCP 取数，不需安装命令行工具。按客户端接入：

- **千问办公**：在「连接器 → 我的」中添加「观远BI（企业直连）」，填入本人 PAT 即可。
- **支持 MCP 的 agent**：在 MCP 配置中登记 HTTP 类型 server（端点 `https://rsunbi.rsun.com:9521/mcp`，请求头 `X-Personal-Token: <pat>`）。

PAT 在观远 BI「个人设置 → API 令牌」页面生成（`gdpat_` 开头），仅填本人令牌。配置方式与数据集权限申请详见 `references/environment-setup.md`。

### 3. 安装技能到本地客户端

将技能目录复制到本地技能目录，使 AI 客户端可以加载本技能。各客户端的技能目录不同，按所用客户端的约定放置；例如：

```bash
# WorkBuddy
cp -r rsun-skill/income-collection-forecast ~/.workbuddy/skills/
# CodeBuddy
cp -r rsun-skill/income-collection-forecast ~/.codebuddy/skills/
# 其他客户端（千问办公 / pi / Claude 等）：按其技能目录约定放置，或直接在对话中引用本目录
```

### 4. 准备 Python 环境

```bash
pip install openpyxl
```

## 使用说明

### 通过 AI 客户端使用（推荐）

将技能目录安装到所用客户端的技能目录（如 `~/.workbuddy/skills/`、`~/.codebuddy/skills/`，千问办公 / pi / Claude 等按其技能加载约定）后，在对应客户端中直接对话触发，例如：

> 帮我生成弘阳家居南京江北店基准日 2026-08-31 的在执行合同临时表
> 生成江北店 2026 年收入回款预测

AI 会按 `SKILL.md` 的流程执行：确认基准日 → 确认预估年度（收入/回款预测必问）→ 确认业态、门店与铺位类型 → 通过观远 BI MCP 取数 → 校验 → 生成中间临时表 Excel 与 **HTML 报告**到你**当前工作目录**的 `output/` 文件夹（不写入技能安装目录）。打开报告：进入 `output/<门店简称>收入与回款预测_<基准日>/`，双击 `index.html`（可离线、无需本地服务）。

**交互约定（红线）**：

- **基准日**与**门店**必须由用户提供并确认，AI 不得自行假设默认值；门店与**业态（必选：家居/购物中心）**统一取自门店信息数据集 `DWD-D-门店信息-不含闭店`，门店全称必须在清单内（不含闭店门店）；当前测算逻辑仅适配家居口径，购物中心沿用家居口径并须提示用户；
- 执行收入/回款预测时必须先确认**预测年度**（默认当前自然年，可自定义）；
- 在执行/未执行口径为日期窗口判定（`合同状态` 字段只展示、绝不作为筛选条件）；
- **铺位类型三选一：全部 / 正铺 / 多经，默认正铺**（2026-12-08 同步超级应用调整，原默认全部）；默认/指定类型时在取数层加条件（active/future 两侧一致），选「全部」时不加条件。

### 手动执行脚本

先按 `SKILL.md` 用观远 BI MCP 取数（`execute_sql_query`，SQL 模板见 `SKILL.md`「数据集与取数」；单次上限 1000 行，超限按 `LIMIT 1000 OFFSET n` 续取），把各表落盘为**临时目录**下的 JSON（行记录数组；macOS/Linux 用 `/tmp`，Windows 用用户临时目录），再运行脚本。命令模板（`<...>` 为占位符）：

```bash
PY=python3                     # Windows 上用 python；确保已装 openpyxl
SKILL=<技能目录>
WORKDIR=<你的工作目录>         # 中间临时表统一输出到 $WORKDIR/output/（不写入技能目录）
TMP=<临时目录>                 # macOS/Linux 可用 /tmp；Windows 用用户临时目录

# 1. 在执行 / 未执行合同临时表（28 列）
$PY $SKILL/scripts/make_report.py \
  --mode active \
  --input $TMP/active_contracts_<基准日>.json \
  --base-date <基准日> --store <门店全称> \
  --output $WORKDIR/output/<门店简称>在执行合同_<基准日>.xlsx \
  --snapshot-time "<数据集更新时间>"

# 2. 合并清单（30 列，含续签标记）
$PY $SKILL/scripts/merge_contracts.py \
  --active $TMP/active_contracts_<基准日>.json \
  --future $TMP/future_contracts_<基准日>.json \
  --base-date <基准日> --store <门店全称> \
  --output $WORKDIR/output/执行+未执行合同清单_<基准日>.xlsx \
  --snapshot-time "<数据集更新时间>"

# 3. 应收明细临时表（31 列）+ 合并清单升级（34 列，含最后账期/支付周期/提前收款天数）
$PY $SKILL/scripts/receivable_detail.py \
  --active $TMP/active_contracts_<基准日>.json \
  --future $TMP/future_contracts_<基准日>.json \
  --receivable "$TMP/receivable_batches_<基准日>/b_*.json" \
  --base-date <基准日> --store <门店全称> \
  --output-detail $WORKDIR/output/<门店简称>合同全周期应收明细_<基准日>.xlsx \
  --output-merged $WORKDIR/output/执行+未执行合同清单_<基准日>.xlsx \
  --snapshot-time "<数据集更新时间>"

# 4. 续签合同应收明细（31 列，假定续签滚动预测）
$PY $SKILL/scripts/renewal_receivable.py \
  --merged $WORKDIR/output/执行+未执行合同清单_<基准日>.xlsx \
  --forecast-year <预测年度> --base-date <基准日> --store <门店全称> \
  --output $WORKDIR/output/<门店简称>续签合同应收明细_<预测年度>年_<基准日>.xlsx \
  --snapshot-time "<数据集更新时间>"

# 5. HTML 报告（最终交付物，自包含目录，双击 index.html 即开）
$PY $SKILL/scripts/build_html_report.py \
  --merged $WORKDIR/output/执行+未执行合同清单_<基准日>.xlsx \
  --receivable $WORKDIR/output/<门店简称>合同全周期应收明细_<基准日>.xlsx \
  --renewal $WORKDIR/output/<门店简称>续签合同应收明细_<预测年度>年_<基准日>.xlsx \
  --store <门店全称> --format <业态> --booth-type <铺位类型> \
  --base-date <基准日> --forecast-year <预测年度> \
  --output-dir $WORKDIR/output --snapshot-time "<数据集更新时间>"
```

**取数约定**：

- 一律用观远 BI MCP `execute_sql_query` 写 SELECT（`inputs` 传 dsId，表名用数据集名称，中文名用反引号）；日期字面量比较用 `DATE 'YYYY-MM-DD'`；
- **单次返回上限 1000 行**；显式写 `LIMIT` 时 `isTruncated` 恒为 false，以「某页返回行数 < 1000」为取完信号，禁止静默截断；合同清单/门店清单先 `COUNT(*)` 核对总数再决定是否需 OFFSET 续取；**应收明细分页取数**：应收明细表自带门店名称/铺位类型列，按 `门店名称 + 铺位类型` 直查、合同全周期全量取回，按 `LIMIT 1000 OFFSET n`（配稳定 `ORDER BY`）续取至某页 < 1000 行，落盘临时目录，全部取完并核对行数后方可生成临时表；
- 所有中间临时表 xlsx 统一输出到**用户当前工作目录**的 `output/`（不写入技能安装目录），命名 `<门店简称><表名>_<基准日>.xlsx`；**HTML 报告**输出到 `output/<门店简称>收入与回款预测_<基准日>/` 目录（模板从 `report-template/` 复制，数据写入 `data.js`）；
- `--store` 仅用于摘要打印、**不参与数据写入**（输出列的「门店名称」取自数据本身）；`make_report.py` / `merge_contracts.py` / `receivable_detail.py` / `renewal_receivable.py` 生成前均调用 `check_store()` 校验一致性，不一致时打印 ⚠️ 警告（不中断）；`build_html_report.py` 只读已有中间表，不重新取数。

各脚本的参数与口径详见脚本头部注释及 `SKILL.md`。

## 贡献指南

1. **口径红线不可绕过**：在执行 = 起租日 ≤ 基准日 ≤ 到期日；未执行 = 起租日 > 基准日；`合同状态` 只展示不筛选；铺位类型三选一（全部/正铺/多经，默认正铺）；门店与业态取自门店信息数据集。任何口径调整须先与项目负责人确认，并记入 `PROJECT_MEMORY.md` 的「已确认的决策」。
2. **文档同步**：修改脚本功能、参数、输出列或新增数据源时，必须同步更新 `SKILL.md`、相关脚本头部注释，以及本 README 中对应的功能描述、使用方式和配置说明，确保文档与实际代码一致。
3. **变更登记**：每次功能性变更须在 `PROJECT_MEMORY.md` 末尾的「变更日志」追加一行（日期 + 变更摘要）。
4. **代码规范**：脚本保持"参数必填、无硬编码业务值"（基准日/预测年度/门店等均通过命令行参数传入）；新增依赖需在 `SKILL.md` 运行环境一节与本 README「环境要求」同步声明。
5. **提交约定**：提交信息用中文简要描述变更内容；`output/` 下的临时产物与 `__pycache__/`、`*.pyc` 不入库。
