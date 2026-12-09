# 依赖审查

## 当前快照：2026-12-08

插件 v0.1.0，精确 SDK `@opencode/plugin` 2.4.6，传递 OpenCode SDK 全部 2.4.6，Effect 4.1.0。开发依赖版本未调整。

本轮分别运行 `npm audit --json` 与 `npm audit --omit=dev --json`，两份有效 JSON 的 `metadata.vulnerabilities` 均为 **13 moderate、1 high、3 critical**（17 个受影响包，不等于 17 个独立漏洞）。高风险条目自 2.4.4 起连续三轮完全一致：`cross-spawn`（critical）、`@opencode/util`（critical）、`@opencode/plugin`（critical）、`tar`（high），`fixAvailable` 状态亦未变。仓库内 [audit.json](audit.json) 为本次完整审计的原始 JSON，生产报告保存在忽略的本机证据目录。未进行自动修复。

### 2.4.5 → 2.4.6 的依赖树差异

锁文件比对共 8 个包变动，**无新增、无移除**：

| 分组 | 变动 |
| --- | --- |
| OpenCode SDK | `@opencode/plugin`、`ai`、`client`、`protocol`、`schema`、`util` 由 2.4.5 升至 2.4.6 |
| npm 工具链 | `@npmcli/promise-spawn` 9.0.2 → 9.0.3、`brace-expansion` 5.1.2 → 5.1.4 |

Effect 保持 4.1.0。审计告警集合未因此变化，说明本轮没有引入新的受影响包；也不能据此认为既有风险已修复。

### 2.4.4 → 2.4.5 的依赖树差异（历史）

锁文件比对共 28 个包变动，**无新增、无移除**：

| 分组 | 变动 |
| --- | --- |
| OpenCode SDK | `@opencode/plugin`、`ai`、`client`、`protocol`、`schema`、`util` 由 2.4.4 升至 2.4.5 |
| 云 SDK 传递链 | `@aws-sdk/*`、`@smithy/*` 若干小版本前进 |
| 其他 | `undici` 8.14.0 → 8.14.1、`p-map`、`node-gyp` 内嵌 `undici` |

相对最初提交的树（SDK 2.4.4），当前锁文件累计 30 个包变动，仍无新增或移除。

## 高风险链路与处置

| 审计包 | 严重度 | 链路与报告内容 | 修复边界 |
| --- | --- | --- | --- |
| `cross-spawn` | critical | SDK → `@opencode/util` → `cross-spawn`；Windows batch spawn 命令注入（[GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m)） | npm 对当前树返回 `fixAvailable: false` |
| `@opencode/util`、`@opencode/plugin` | critical | 上述依赖风险向 SDK 聚合传播，非两个新增独立漏洞 | npm 返回 `fixAvailable: false`；不能据此擅自切换 SDK 基线 |
| `tar` | high | SDK → `@opencode/util` → npm 包管理依赖 → `tar`；报告含解包路径/符号链接边界、资源耗尽等条目 | npm 返回可修复，但需独立评估依赖树与宿主匹配后验证，本轮不做无关修复 |

上述风险均在 SDK 传递依赖树中。已核对本地实现：插件 `src/server/plugin.ts` 只使用 SDK 的 `Plugin.define`、Model/Provider 构造器与宿主注册、刷新及钩子接口；目录流使用 `fetchCatalog`，不调用命令执行或 tar 解包。SDK 的 `dist/promise/plugin.js` 中 `define` 直接返回插件定义。

危险依赖存在实际实现入口：`@opencode/util/dist/process.js` 导入 `CrossSpawnSpawner`，其模块导入 `cross-spawn`；`util/dist/npm.js` 动态加载 Arborist/pacote，pacote 的 `lib/fetcher.js` 使用 `tar.x()` 解包。已安装链路为 `util → cross-spawn@7.0.6` 和 `util → pacote@21.5.1 → tar@7.5.24`。这些证据说明插件目录同步没有直接触发上述入口，但不能排除宿主命令执行、包安装及其他间接路径的可达性，也没有完成攻击复现或全宿主调用图审计。

`cross-spawn` 的上游修复为 7.1.0。tar 审计的总体受影响范围包含 `<=8.0.1`；不能只按部分公告的 `<8.0.0` 选择版本，升级还需验证 pacote 的流式解包调用兼容性。宿主烟雾检查通过不证明这些风险已消除，不能将本次兼容性验收写成安全放行。

## overrides 与分发边界

npm 仅采用消费者根项目的 `overrides`：本插件作为 tarball 依赖安装时，不会继承插件包内的 root overrides。因此即使仓库本身通过 overrides 消除告警，也不能证明安装包消费者或 OpenCode 自带依赖已修复。本轮没有加入这种只改变开发树的修复，也没有为了消除告警改变 SDK 的依赖分类。

可选修复需要单独评估消费者根 overrides、SDK/宿主升级或宿主维护方修复，并同时验证仓库树、实际安装树及目标宿主。SDK、overrides 或强制审计修复可能偏离当前宿主验证树，不使用 `npm audit fix --force`。本次保持精确 SDK 基线和现有依赖分类，保留并披露上述风险。

## 个人使用的风险边界

在仅安装可信来源插件与依赖、不解包不可信归档、不将不可信文本传入 Windows 批处理参数的个人使用场景下，上述触发机会较低。这个判断依赖使用条件，不能量化为安全概率，也不代表漏洞已消除。插件目录同步不直接执行这些操作；宿主的命令执行和包管理路径仍可能使用相关依赖。

2026-12-03，维护者在了解审计与触发条件后，接受个人使用范围内的残留风险，授权提交和推送 2.4.4 适配。2026-12-06 的 2.4.5 适配与 2026-12-08 的 2.4.6 适配均未改变任何高危条目，该决定在同等条件下继续适用。这些适用记录都不构成公共生产环境的安全认证。引入不可信插件、依赖、归档或批处理输入时，需要重新评估；后续仍应跟踪宿主/SDK 的修复版本。

## 与历史快照的区别

2026-11-30（SDK 2.4.3）的完整与生产审计均为 24 moderate、0 high、0 critical。2026-12-03（SDK 2.4.4）起变为 13 moderate、1 high、3 critical，该变化来自漏洞库更新与依赖树重构，不是本插件新增依赖所致。依赖树与漏洞库均可能随时变化，不能仅按数量变化认定某一版本引入了新漏洞。

2.4.4 安装删除 51 个传递包，主要来自移除 OpenTelemetry 依赖以及旧 gaxios/rimraf 子树；2.4.5 无包增减，仅 28 个小版本前进；2.4.6 亦无增减，仅 8 个小版本前进。各轮安装都只访问包注册表，没有模型调用、真实网关或凭据测试。

## 复验

```powershell
npm ci
npm run verify
npm run test:host
npm audit --json
npm audit --omit=dev --json
```

审计退出码非零表示报告存在告警，应结合 JSON 阅读，不能把命令执行成功与无漏洞混为一谈。目录注册及零推理宿主检查的范围见 [验证范围](VALIDATION.md)。
