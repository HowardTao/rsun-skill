---
name: guancli-setup
description: 安装或更新观远 BI 命令行工具集（guancli/guanvis/guands/guanetl/guanmetric/guanwf），并把认证统一配置为 PAT（Personal Access Token）。当用户要求安装 guancli、更新 guancli、升级 guan* 套件、配置观远认证、把 uIdToken/token 认证改成 PAT、报告 guancli 未安装或认证失效时触发。安装来源为官方文档 guandata.com/guandata-cli-installation-guide.md。
agent_created: true
---

# guancli 安装 / 更新 / PAT 认证配置

把观远 CLI 套件装好（或更新到最新），并把认证统一收敛为 **PAT**。流程四步：环境检查 → 安装/更新 → 认证收敛 → 验证。每步末尾有完成标准，达标才进下一步。

## 约定

- 默认环境：弘阳 BI `https://rsunbi.rsun.com:9521`，Domain `guanbi`。用户明确要求其他租户时替换这两个值。
- 唯一认可的认证方式是 PAT。检测到任何 `[token]`（uIdToken）或密码方式的 profile，一律删除后重建为 PAT（见 Step 3）。
- PAT 是用户侧的敏感凭证：只通过 `guancli auth` 命令写入配置，不写入任何文档、脚本或输出。

## Step 1: 环境检查

```bash
node --version          # 需要 v20+，推荐 22+
which guancli && guancli version || echo "GUANCLI_NOT_FOUND"
```

- Node 低于 20 或未安装 → 自动安装最新版 Node.js（见 1a，跨平台方案），装完重跑本步检查。
- 记下 guancli 是否已存在及其版本号，供 Step 4 对比。

### 1a. 自动安装 Node.js（跨平台）

先检测操作系统与已有包管理器，按平台选择第一个可用的方案：

**通用方案（优先，三端皆可用）**：已装 nvm 则直接 `nvm install node`（装完重开 shell 或 source 对应的 nvm.sh）。

**Linux**：
```bash
# Debian/Ubuntu
sudo apt-get update && sudo apt-get install -y nodejs npm
# RHEL/CentOS/Fedora
sudo dnf install -y nodejs npm   # 老系统用 yum
# 兜底：官方 tar.xz 解压到 ~/.local/node，并把 ~/.local/node/bin 加入 PATH
```

**macOS**：
```bash
brew install node   # 无 brew 先执行 Homebrew 官方安装脚本，装完按提示把 brew 加入 PATH
# 兜底：官网 pkg 安装包
```

**Windows**：
```powershell
winget install OpenJS.NodeJS.LTS   # 兜底：choco install nodejs-lts 或官网 msi
```

官方下载页（各平台安装包）：https://nodejs.org/en/download

安装后验证 `node --version` ≥ v20，否则换下一个方案；安装方式产生的 PATH 变更若对当前 shell 不生效，提醒用户重开终端。

## Step 2: 安装或更新

未安装与已安装走同一条命令（官方更新方式即重跑安装）：

```bash
npm install -g --foreground-scripts @guandata/guanskill
```

安装完成后修复 bin 软链（npm 卸载/覆盖旧包时可能带走指向 guanskill 的软链，缺哪个补哪个）。

**macOS / Linux**：

```bash
cd "$(npm prefix -g)/bin"
for c in guancli guanvis guands guanetl guanmetric guanwf; do
  [ -e "$c" ] || ln -sf ../lib/node_modules/@guandata/guanskill/bin/$c.js $c
done
```

**Windows**：npm 全局安装时通常会自动在 `%APPDATA%\npm` 生成 `.cmd` shim，一般无需手工修复；若个别命令缺失，在对应目录用 `mklink`（或 `New-Item -ItemType SymbolicLink`）补建，指向 `%APPDATA%\npm\node_modules\@guandata\guanskill\bin\<命令>.js`。装完直接以下方「完成标准」验证为准，缺什么补什么。

**完成标准**：`guancli version`、`guanvis version`、`guands version`、`guanetl version`、`guanmetric version`、`guanwf version` 六条全部输出版本号。

## Step 3: 认证收敛为 PAT

### 3a. 检查现有认证

```bash
guancli auth list
```

输出中每个 profile 标注认证方式：`[personal_token]`（PAT）或 `[token]`（uIdToken）。

- 存在 PAT 且有效、且无其他方式的 profile → 跳到 Step 4。
- 存在 `[token]` 或无效 profile → 先清理：`guancli auth remove <profile名>`，再执行 3b。

### 3b. 让用户提供 PAT

请用户在浏览器打开 PAT 页面创建/复制访问令牌：

```
https://rsunbi.rsun.com:9521/personal-access-token
```

（其他租户把域名换成对应 BI 地址。）等待用户粘贴 PAT 后执行：

```bash
guancli auth login \
  --url https://rsunbi.rsun.com:9521 \
  --domain guanbi \
  --pat <用户提供的PAT>
```

需要多环境时加 `--profile <环境名>`；PAT 也支持 `--personal-token` 别名，效果相同。

**完成标准**：`guancli auth list` 只剩 PAT 方式的 profile，且标注 `PAT=有效`。

## Step 4: 验证

```bash
guancli auth status    # 应显示 personal_token / PAT 有效
guancli whoami 2>/dev/null || guancli auth whoami
guancli server-version
```

三条命令全部正常返回即完成。向用户汇报：安装/更新前后的版本对比、当前生效的 profile 与登录身份。

## 故障排查

- **`guancli: command not found`（刚装完）**：Step 2 的软链未建好或 PATH 缺 npm 全局 bin 目录，按 Step 2 重建软链并检查 `npm prefix -g`。
- **PAT=无效**：令牌可能已被撤销或复制不完整，请用户重新生成。
- **`auth login` 报 Domain 相关错误**：去掉 `--domain` 让 CLI 自动探测，或执行 `guancli auth detect-domain`。
- **npm 报 postinstall/allow-scripts 警告**：仅是白名单提示，脚本已实际执行，可忽略；如需消除按 npm 提示配置 `allow-scripts`。
