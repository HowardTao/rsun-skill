# PROJECT_MEMORY — business-daily-report

## 已确认的决策

- **2026-10-20** 认证方式统一为 PAT（Personal Access Token）：废除 SKILL.md 中硬编码用户名/密码的 uIdToken 登录方式；PAT 由用户从 BI 网页端 `/personal-access-token` 页面获取，仅通过 `guancli auth login --pat` 写入配置，任何文档/脚本不得落凭证。安装/更新/认证的权威流程移至同仓库 `guancli-setup` 技能。
- **2026-10-20** 废除 `GUANCLI_CONFIG_DIR=/tmp/guancli_config` 约定：该约定会使 CLI 读不到默认配置目录中的 PAT，且 /tmp 下的凭证有泄露风险。统一使用默认配置目录（`~/Library/Application Support/guancli/`）。

## 变更日志

- **2026-10-20** 移除 SKILL.md、references/ 中所有硬编码凭证（taohaihua/JK6YenFC）；Step 0c 登录改为 PAT 方式并指向 guancli-setup 技能；Step 0a-Install 安装命令从 `@guandata/guancli` 单包改为 `@guandata/guanskill` 集合包；清除全部 `GUANCLI_CONFIG_DIR=/tmp/guancli_config`；新建本 PROJECT_MEMORY.md 与 README.md。
