# 验证范围

本文区分当前适配、历史证据和未执行项。插件保持 v0.1.0，无配置迁移。

## 当前适配：2026-12-03

Windows / Node.js 24.22.1 / 本地 OpenCode 2.4.4 / 精确 SDK `@opencode/plugin` 2.4.4；传递 SDK 均为 2.4.4，Effect 保持 4.1.0。

| 检查 | 结果 |
| --- | --- |
| `npm run verify` | 通过：严格类型、18/18 单元测试、构建与包入口加载 |
| `npm run test:host` | 通过：真实 2.4.4 宿主加载仓库包，localhost 目录鉴权、嵌套模型 ID 与零推理断言通过 |
| 完整/生产依赖审计 | 分别执行，均为 13 moderate、1 high、3 critical；未自动修复 |

SDK 更新无需修改 core 或 server，未放宽 strict 或加入兼容 shim。依赖安装有既存 esbuild 安装脚本策略提示，未改变允许列表。无模型验证使用 localhost 模拟目录、测试密钥与独立 config/data/cache/state 目录，未读取或修改日常配置、真实凭据。

## 制品安装检查

`npm pack --offline --pack-destination .host` 生成 v0.1.0 tarball；以 `npm install --prefix .host/package-install-244 --ignore-scripts --no-audit --no-fund ./.host/opencode-magpie-sync-0.1.0.tgz` 实际安装（221 packages）通过。指定安装包路径并使用 `.host/installed-smoke-244` 运行同一工具，2.4.4 宿主加载、目录鉴权、嵌套 ID 和零推理断言通过。安装出现 node-domexception 传递依赖弃用提示，未自动修改依赖树。通用工具 `tools/host-smoke.mjs` 支持 `OPENCODE_TEST_PACKAGE` 和 `OPENCODE_TEST_ROOT`，清除继承的 OpenCode/Magpie/XDG 配置项。默认只运行 `opencode models --standalone`，推理请求会使检查失败。

## 未执行项

- 所有模型生成，包括 localhost 模拟 SSE；未运行 `test:host:inference` 或 `verify-live.mjs`。
- 真实 Magpie 发现、真实凭据、真实网络恢复与目录对比。
- 人工 TUI `/models` 选择及运行中增删传播；CLI 列表验证不能替代终端交互。
- 工具、视觉、Responses、reasoning variants、分页与未知限额的生成行为。
- 远端 CI 与其他平台/Node 版本。

## 历史证据（不代表当前版本）

- 2026-11-30，OpenCode/SDK 2.4.3：18 项测试、包入口、源码与 tarball 安装宿主无生成检查通过；完整与生产审计均为 24 moderate。

- 2026-11-26，OpenCode/SDK 2.4.2：18 项测试、构建入口、源码及 tarball 安装宿主检查通过，零推理；完整审计 24 moderate，生产审计当轮未重复。

- 2026-11-24/25，OpenCode/SDK 2.4.1：18 项单元、包入口、localhost 无生成宿主检查及 tarball 安装检查通过；当时审计为 24 moderate。
- 2026-11-22，OpenCode/SDK 2.3.2：曾对 Linux Magpie 做 96 模型目录与一次生成检查，见 [历史记录](live-validation.json)。本轮未重复，不能推断 2.4.4 的真实推理可用性。

## 复验

```powershell
npm run verify
# 默认仓库包检查；如宿主不在 PATH，指定 OPENCODE_BIN
$env:OPENCODE_BIN = 'C:/path/to/opencode.exe'
try {
  $env:OPENCODE_TEST_ROOT = '.host/source-smoke-244'
  npm run test:host
  npm pack --offline --pack-destination .host
  npm install --prefix .host/package-install-244 --ignore-scripts --no-audit --no-fund ./.host/opencode-magpie-sync-0.1.0.tgz
  $env:OPENCODE_TEST_PACKAGE = '.host/package-install-244/node_modules/opencode-magpie-sync'
  $env:OPENCODE_TEST_ROOT = '.host/installed-smoke-244'
  node tools/host-smoke.mjs
} finally {
  Remove-Item Env:OPENCODE_BIN, Env:OPENCODE_TEST_PACKAGE, Env:OPENCODE_TEST_ROOT -ErrorAction SilentlyContinue
}
```

使用前确认 `OPENCODE_BIN` 指向目标宿主、Node 满足 package.json 引擎。工具不读取日常配置或真实凭据；证据目录被 Git 忽略。生产配置下启动插件会自动访问配置网关，属于真实目录检查，需另行授权。
