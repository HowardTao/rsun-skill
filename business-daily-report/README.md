# business-daily-report

弘阳集团商业广场经营日报自动生成技能。输入日期和广场名称，从观远 BI 平台拉取出租率、品牌、客流、会员、销售、销售目标 6 大数据集，生成 HTML / PPT / PNG 格式的经营日报，覆盖核心 KPI、楼层出租明细、客流与会员、TOP10 品牌、业态销售分布、月度目标追踪等板块。

## 触发方式

对 AI 客户端（pi / WorkBuddy / CodeBuddy 等）说：

- 「生成6月1日济南弘阳广场的经营日报」
- 「帮我做今天的日报」
- 「获取某天某个广场的日报」

执行口径与完整工作流见 [SKILL.md](SKILL.md)（权威）。

## 依赖

- **guancli**：观远 BI 命令行工具，认证统一使用 PAT。安装、更新与认证配置见同仓库 `guancli-setup` 技能（`../guancli-setup/`）。
- **Node.js 20+**：数据处理与报告生成脚本依赖；pptxgenjs 用于 PPT 输出。

## 目录结构

- `SKILL.md` — 技能权威口径与执行流程
- `references/` — 数据集字段口径（datasets.md）、门店映射（store_mapping.md）、guancli 环境说明（guancli_setup.md）
- `scripts/` — 报告生成脚本
- `PROJECT_MEMORY.md` — 已确认决策与变更日志
