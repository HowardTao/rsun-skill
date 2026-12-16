# 观远 BI MCP（GuanMCP）连接配置（环境搭建，低频参考）

> 本文件为**低频参考**：仅当客户端尚未接入观远 BI MCP、PAT 缺失或权限不足时需要阅读；日常执行流程见 `SKILL.md`。

## 这是什么

本技能通过**观远官方 GuanMCP**（远程 MCP server）取数，不再依赖 guancli CLI。GuanMCP 由客户端的「观远BI（企业直连）」连接器接入，成员填本人 PAT，按本人权限查数。所有工具均为**只读**，不会修改、保存或删除 BI 资产。

- **MCP 端点**：`https://rsunbi.rsun.com:9521/mcp`（HTTP + SSE 流式）
- **认证**：请求头 `X-Personal-Token: <pat>`，PAT 在观远 BI「个人设置 → API 令牌」页面生成（`gdpat_` 开头）

## 接入方式（按客户端）

- **千问办公**：在「连接器 → 我的」中添加「观远BI（企业直连）」，填入本人 PAT 即可，无需命令行。
- **支持 MCP 的 agent（pi / Claude 等）**：在 MCP 配置中登记一个 HTTP 类型 server，url 为上述端点，headers 带 `X-Personal-Token`。例如千问办公内部实际写入的 `mcp.json` 形式：

```json
{
  "mcpServers": {
    "guanbi-enterprise": {
      "type": "http",
      "url": "https://rsunbi.rsun.com:9521/mcp",
      "headers": { "X-Personal-Token": "gdpat_..." }
    }
  }
}
```

- 安装/配置涉及账号凭证，需用户明确确认后再执行；PAT 仅填本人令牌，不要共享。

## 关键工具（取数）

| 工具 | 用途 |
|---|---|
| `get_bi_capabilities` | 查询环境版本与各增购模块（指标/ChatBI）是否开通 |
| `get_dataset_detail` | 按 dsId 拿数据集名称（SQL FROM 表名）与字段结构；写 SQL 前先调 |
| `execute_sql_query` | 执行 SELECT/WITH 查询；`inputs` 传 dsId 列表，返回 `result.preview`（二维数组）+ `result.columns[].name` + `result.isTruncated` |
| `global_search` / `get_card_info` / `query_card_data` / `get_page_info` | 资产发现与已有卡片读数（本技能主要用 `execute_sql_query`） |

**取数硬约束**：单次返回上限 **1000 行**。`isTruncated` 只在未写 LIMIT 被服务端截断时才为 true；**显式写 `LIMIT 1000 OFFSET n` 时它恒为 false，不能用作判据**——正确判据是「某次返回行数 < 1000 即取完」。日期字面量比较用 `DATE 'YYYY-MM-DD'`。

## 数据集权限

需向观远管理员申请以下三个数据集的访问权限（dsId 用于 `execute_sql_query` 的 `inputs`，表名用数据集名称）：

- `ADS-租费分析-租赁合同台账明细`（dsId `k3a8a2772ee4143d694a2ecd`）
- `ADS-租费分析-合同全周期应收明细`（dsId `ud1f309f6e04d4285b7364c4`）
- `DWD-D-门店信息-不含闭店`（dsId `tea7e5766c192436387a030d`，门店与业态清单唯一来源；按用户行权限返回可见门店）

## 旧取数方式（已废弃）

本技能 2026-12-11 前用 `guancli ds preview --filter` 取数。改用 MCP 后 guancli 不再是依赖；`ds execute-sql` 在该环境原本就报 Spark `PARSE_SYNTAX_ERROR` 不可用。如本地仍需 guancli 做其他用途，另行安装，与本技能无关。
