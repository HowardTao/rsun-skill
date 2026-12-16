# guancli-setup

安装或更新观远 BI 命令行工具集（guancli / guanvis / guands / guanetl / guanmetric / guanwf），并把认证统一配置为 PAT（Personal Access Token）。

## 功能

- **安装**：环境无 guancli 时，按官方文档（guandata.com/guandata-cli-installation-guide.md）通过 `@guandata/guanskill` 集合包安装全套 6 个 CLI。
- **更新**：已安装时重跑同一条安装命令升级到最新版（官方更新方式即重跑安装）。
- **认证收敛**：唯一的认证方式是 PAT。若检测到旧的 uIdToken（`[token]`）或密码方式 profile，删除后引导用户提供 PAT 并重新配置。
- **验证**：安装与认证完成后验证连接与登录身份。

## 使用

分发包为仓库根目录的 `guancli-setup.zip`（内含本目录的 `SKILL.md` / `README.md` / `guancli-setup-操作手册.html`），WorkBuddy 与千问办公均可直接在「技能」页导入该 zip，无需先解压。同事自助安装的完整图文步骤见 **[guancli-setup-操作手册.html](guancli-setup-操作手册.html)**（含 PAT 创建截图）。

对 AI 客户端（pi / WorkBuddy / CodeBuddy 等）说：

- 「帮我安装 guancli」
- 「更新一下 guan* 套件」
- 「把 guancli 认证改成 PAT」
- 「guancli 报认证失效了，处理一下」

技能的执行口径见 [SKILL.md](SKILL.md)（权威）。

## 前提

- Node.js 20+（推荐 22+）
- 用户能访问 BI 网页端获取 PAT（默认 `https://rsunbi.rsun.com:9521/personal-access-token`）

## 备注

- PAT 只通过 `guancli auth` 命令写入配置，不落入任何文档或脚本。
- 默认面向弘阳 BI（rsunbi.rsun.com:9521，Domain guanbi）；其他租户替换 URL 与 Domain。
