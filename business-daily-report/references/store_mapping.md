# 广场门店映射表

## 已知门店

| 广场名称 | 门店编码 | 项目编号 | 别名字段 |
|----------|---------|---------|----------|
| 济南弘阳广场 | RSUN003039004 | 040 | Propertyname=济南弘阳广场 |
| 南京弘阳广场 | RSUN003046005 | 005 | Propertyname=南京弘阳广场 |

## 新增广场

当用户请求的广场不在上表中时：

1. 先确认 GuanCLI 已安装并已认证（参见 SKILL.md Step 0）
2. 用 `guancli ds preview` 查询销售数据集，通过门店名称搜索：
   ```bash
   $GUANCLI ds preview m561fd4c7b61843d6b74cd72 \
     --filter "门店名称 EQ {广场全称}" \
     -f json --limit 1 > /tmp/ds_store_lookup.json
   ```
3. 从返回结果中提取 `门店编码` 和 `项目编码`
4. **重要**: 首次查询新广场，必须对每个数据集先用 `--limit 1` 获取 schema，确认字段名是否与已知广场不同
5. 更新本文件，新增该广场的映射记录

## GuanCLI 认证

- URL: `https://rsunbi.rsun.com:9521`
- Domain: `guanbi`
- 认证方式: PAT（Personal Access Token），由用户从 BI 网页端 `/personal-access-token` 页面获取，通过 `guancli auth login --pat <PAT>` 配置

凭证不入库。配置流程与故障处理见同仓库 `guancli-setup` 技能（`../../guancli-setup/SKILL.md`）。
