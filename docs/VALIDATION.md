# 验证范围

本文区分当前适配、历史证据与未执行项，是仓库中唯一权威的验证汇总。插件保持 v0.1.0，无配置迁移。

**证据分级**：`自动测试`（单元/类型）、`包入口`（编译产物加载）、`宿主模拟`（真实宿主 + localhost 模拟网关）、`真实联调`（真实 Magpie + 生成）、`未执行`。五个层级互不替代；本页不会把某一层的结果写成另一层的结论。

## 当前适配：2026-12-08

Windows / Node.js 24.22.1 / 本地 OpenCode 2.4.6 / 精确 SDK `@opencode/plugin` 2.4.6；传递 SDK 均为 2.4.6，Effect 保持 4.1.0。

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 严格类型 | `npm run check` | 通过 |
| 单元测试 | `npm test` | 通过：18/18 |
| 包入口 | `npm run check:package` | 通过：`Built package export loaded` |
| 文档一致性 | `npm run check:docs` | 通过：链接、命令、版本与宿主基线一致 |
| 宿主冒烟（源码目录） | `npm run test:host` | 通过：2.4.6 加载仓库包，目录鉴权、嵌套模型 ID、零推理断言通过 |
| 宿主冒烟（安装制品） | `node tools/host-smoke.mjs` | 通过：tarball 独立安装后同一断言通过 |
| 完整依赖审计 | `npm audit --json` | 13 moderate、1 high、3 critical；未自动修复 |
| 生产依赖审计 | `npm audit --omit=dev --json` | 同上：13 moderate、1 high、3 critical |

SDK 更新未修改 `core` 或 `server`，未放宽 strict，也未加入兼容 shim。2.4.6 的差异审计（artifact API 重构、`Message` 类型迁移、授权回调错误处理改写）与结论见 [兼容性策略](COMPATIBILITY.md) 第 3.2 节。

依赖安装有既存 esbuild 安装脚本策略提示（`npm install-scripts`），未改变允许列表。审计数量与 2.4.4、2.4.5 快照一致，受影响包集合无新增或移除；这不表示风险已消除，处置原则见 [依赖审查](DEPENDENCY-REVIEW.md)。

无模型验证使用 localhost 模拟目录、测试密钥（`mock-only-key`）与独立 config/data/cache/state 目录，未读取或修改日常配置与真实凭据。

## 制品安装检查

`npm pack --offline --pack-destination .host` 生成 v0.1.0 tarball（39 个文件，含新增的 `docs/GLOSSARY.md` 与 `tools/check-docs.mjs`）；以 `npm install --prefix .host/package-install-246 --ignore-scripts --no-audit --no-fund ./.host/opencode-magpie-sync-0.1.0.tgz` 实际安装（221 packages）通过。指定安装包路径并使用 `.host/installed-smoke-246` 运行同一工具，2.4.6 宿主加载、目录鉴权、嵌套 ID 和零推理断言通过。安装出现 `node-domexception` 传递依赖弃用提示，未自动修改依赖树。

通用工具 `tools/host-smoke.mjs` 支持 `OPENCODE_TEST_PACKAGE` 与 `OPENCODE_TEST_ROOT`，会清除继承的 `OPENCODE_*`、`MAGPIE_*`、`XDG_*` 覆盖项。默认只运行 `opencode models --standalone`，任何推理请求都会使检查失败。

## 未执行项

- 所有模型生成，包括 localhost 模拟 SSE；未运行 `npm run test:host:inference` 或 `node tools/verify-live.mjs`。
- 真实 Magpie 发现、真实凭据、真实网络恢复与目录对比。
- 人工 TUI `/models` 选择及运行中增删传播；CLI 列表验证不能替代终端交互。
- 工具、视觉、Responses、reasoning variants、分页与未知限额的生成行为。
- 远端 CI 与其他平台/Node 版本组合的实际运行结果。

## 历史证据（不代表当前版本）

- 2026-12-06，OpenCode/SDK 2.4.5：18 项测试、包入口、文档门禁、源码与 tarball 安装宿主无生成检查通过；完整与生产审计均为 13 moderate、1 high、3 critical。
- 2026-12-03，OpenCode/SDK 2.4.4：18 项测试、包入口、源码与 tarball 安装宿主无生成检查通过；完整与生产审计均为 13 moderate、1 high、3 critical。
- 2026-11-30，OpenCode/SDK 2.4.3：18 项测试、包入口、源码与 tarball 安装宿主无生成检查通过；完整与生产审计均为 24 moderate。
- 2026-11-26，OpenCode/SDK 2.4.2：18 项测试、构建入口、源码及 tarball 安装宿主检查通过，零推理；完整审计 24 moderate，生产审计当轮未重复。
- 2026-11-24/25，OpenCode/SDK 2.4.1：18 项单元、包入口、localhost 无生成宿主检查及 tarball 安装检查通过；当时审计为 24 moderate。
- 2026-11-22，OpenCode/SDK 2.3.2：曾对 Linux Magpie 做 96 模型目录与一次生成检查，见 [历史记录](live-validation.json)。未重复，不能推断当前版本的真实推理可用性。

## 复验

```powershell
npm run verify
# 默认检查仓库包；如宿主不在 PATH，指定 OPENCODE_BIN
$env:OPENCODE_BIN = 'C:/path/to/opencode.exe'
try {
  $env:OPENCODE_TEST_ROOT = '.host/source-smoke-246'
  npm run test:host
  npm pack --offline --pack-destination .host
  npm install --prefix .host/package-install-246 --ignore-scripts --no-audit --no-fund ./.host/opencode-magpie-sync-0.1.0.tgz
  $env:OPENCODE_TEST_PACKAGE = '.host/package-install-246/node_modules/opencode-magpie-sync'
  $env:OPENCODE_TEST_ROOT = '.host/installed-smoke-246'
  node tools/host-smoke.mjs
} finally {
  Remove-Item Env:OPENCODE_BIN, Env:OPENCODE_TEST_PACKAGE, Env:OPENCODE_TEST_ROOT -ErrorAction SilentlyContinue
}
```

使用前确认 `OPENCODE_BIN` 指向目标宿主、Node 满足 `package.json` 引擎。工具不读取日常配置或真实凭据；证据目录被 Git 忽略。生产配置下启动插件会自动访问配置网关，属于真实目录检查，需另行授权。

## 已知的环境噪声

| 现象 | 含义 | 是否需要处理 |
| --- | --- | --- |
| `npm install-scripts` 提示 esbuild 有未批准的安装脚本 | npm 的脚本审批策略，非本项目引入 | 记录即可；批准与否不影响构建 |
| `node-domexception` 弃用警告 | SDK 传递依赖 | 记录即可；不得用强制修复覆盖 SDK 树 |
| `npm audit` 退出码非零 | 报告中存在告警 | 结合 JSON 阅读，不等于构建失败 |
| 单元测试监听 `127.0.0.1` 失败 | 本机安全软件或沙箱拦截 | 放行回环监听；不得跳过测试并声称通过 |
