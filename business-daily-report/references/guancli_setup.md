# GuanCLI 安装与配置指南

## 概述

GuanCLI 是观远数据(GuanData)提供的命令行工具，用于从观远BI平台拉取数据集。本技能依赖 GuanCLI 获取经营日报所需数据。

## 前置条件

| 要求 | 说明 |
|------|------|
| **Node.js** | 版本 20+，推荐 22+ |
| **npm** | 随 Node.js 安装 |

### 检查 Node.js 版本

```bash
node --version   # 需要 v20+
npm --version    # 确认 npm 可用
```

如未安装 Node.js，参考：
- macOS: `brew install node` 或从 https://nodejs.org 下载
- WorkBuddy 内置 Node: `/Users/tony/.workbuddy/binaries/node/versions/22.22.2/bin/node`

## 安装 GuanCLI

### 方式一：npm 全局安装（推荐）

```bash
npm install -g @guandata/guancli
```

安装后二进制路径通常为：
- macOS/Linux: `/usr/local/bin/guancli` 或 `~/.npm-global/bin/guancli`
- 使用 nvm: `~/.nvm/versions/node/{version}/bin/guancli`

### 方式二：npx 直接使用（无需全局安装）

```bash
npx @guandata/guancli --version
```

### 方式三：WorkBuddy Node workspace 本地安装

如果全局安装权限受限，可使用 WorkBuddy 管理的 Node 环境：

```bash
cd /Users/tony/.workbuddy/binaries/node/workspace && \
/Users/tony/.workbuddy/binaries/node/versions/22.22.2/bin/npm install @guandata/guancli
```

安装后路径：`/Users/tony/.workbuddy/binaries/node/workspace/node_modules/.bin/guancli`

## 配置认证

### 统一使用 PAT 登录

认证方式统一为 PAT（Personal Access Token），不使用用户名密码。完整安装、更新与认证流程见同仓库 `guancli-setup` 技能（`../../guancli-setup/SKILL.md`，权威口径）。

1. 用户在浏览器打开 `https://rsunbi.rsun.com:9521/personal-access-token` 获取 PAT。
2. 用 PAT 登录：

```bash
guancli auth login \
  --url https://rsunbi.rsun.com:9521 \
  --domain guanbi \
  --pat <用户提供的PAT>
```

PAT 只通过 `auth login` 写入配置，不写入任何文档或脚本。

## 常见安装问题

| 问题 | 解决方案 |
|------|----------|
| `EACCES: permission denied` | 使用 `npm install -g` 前加 `sudo`，或配置 npm 全局目录 |
| `node: command not found` | 确认 Node.js 已安装且在 PATH 中 |
| `guancli: command not found` | 检查 npm 全局 bin 目录是否在 PATH 中，或重建软链（见 `guancli-setup` 技能） |
| 认证失败 | 确认 `--url`、`--domain` 参数正确；PAT 无效时请用户重新生成 |

## 安装验证脚本

```bash
# 检测 GuanCLI 是否可用
which guancli 2>/dev/null && echo "FOUND in PATH" || echo "NOT in PATH"
ls /usr/local/bin/guancli 2>/dev/null && echo "FOUND at /usr/local/bin" || true
ls ~/.npm-global/bin/guancli 2>/dev/null && echo "FOUND at npm-global" || true
ls /Users/tony/.local/bin/guancli 2>/dev/null && echo "FOUND at .local/bin" || true
ls /Users/tony/.workbuddy/binaries/node/workspace/node_modules/.bin/guancli 2>/dev/null && echo "FOUND at node workspace" || true
```

## 官方文档

- 安装指南: https://www.guandata.com/guandata-cli-installation-guide.md
