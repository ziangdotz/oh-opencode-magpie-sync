# 兼容性策略

本插件依赖 OpenCode 的服务端插件 API。插件 API 仍在演进，因此版本策略以**目标宿主精确匹配**为原则，而不是声明宽泛的 semver 兼容范围。

## 1. 当前基线

| 项目 | 值 |
| --- | --- |
| 目标宿主 | OpenCode **2.4.6** |
| 构建/类型 SDK | `@opencode/plugin` **2.4.6**（精确版本） |
| 传递 SDK | `@opencode/ai`、`@opencode/schema`、`@opencode/client`、`@opencode/protocol`、`@opencode/util` 均为 2.4.6 |
| Effect | 4.1.0（自 2.4.4 起未变） |
| Node.js | `^22.12.0 || ^24.0.0 || >=26`；实测 24.22.1 |
| 插件版本 | v0.1.0 |
| 包形态 | 私有包，通过本地目录加载，未发布 npm |

SDK 在 `package.json` 中**不带** `^` 或 `~`；`package-lock.json` 固定完整安装树。不要用 `npm update` 或未审查的 `npm audit fix --force` 改写 SDK 契约。

## 2. 兼容范围声明

| 宿主版本 | 状态 | 说明 |
| --- | --- | --- |
| OpenCode 2.4.6 | **已验证适配** | 类型、18 项测试、包入口、文档门禁、源码与安装包宿主检查通过；零推理请求 |
| OpenCode 2.4.5 | 历史验证 | 2026-12-06：18 项单元、包入口、源码及 tarball 安装宿主无生成检查通过 |
| OpenCode 2.4.4 | 历史验证 | 2026-12-03：18 项单元、包入口、源码及 tarball 安装宿主无生成检查通过 |
| OpenCode 2.4.3 | 历史验证 | 2026-11-30：18 项单元、包入口、源码及安装包宿主无生成检查通过 |
| OpenCode 2.4.2 | 历史验证 | 2026-11-26：18 项单元、包入口、源码与 tarball 安装无生成宿主检查通过 |
| OpenCode 2.4.1 | 历史验证 | 2026-11-24/25 无生成检查通过；未重复运行 |
| OpenCode 2.4.0 | 曾验证 | 历史适配基线；2.4.1 增加 `automation` 域，未重复运行 |
| OpenCode 2.3.2 | 历史验证 | 曾有真实 Linux Magpie 96 模型与一次文本生成记录；不作为 2.4.x 依据 |
| 其他 2.x / 3.x | **未承诺** | 需按第 4 节重新适配与验收 |

“已验证适配”仅覆盖文档所列检查，不等于所有模型、协议与网络场景可用。

## 3. 使用的 API 面

插件只使用以下公开 API。升级宿主时应优先核对这些契约是否变化：

| API | 用途 | 位置 |
| --- | --- | --- |
| `Plugin.define({ id, setup })` | 定义服务端插件与卸载回调 | `src/server/plugin.ts` |
| `ctx.options` | 读取 `plugins[].options` | `src/server/plugin.ts` |
| `ctx.provider.transform(editor)` | 注册 provider 与模型快照 | `src/server/plugin.ts` |
| `editor.get / add` | 冲突检测与注册 | `src/server/plugin.ts` |
| `ctx.provider.reload()` | 提交目录变化 | `src/server/plugin.ts` |
| `ctx.session.hook("http.request", cb, { providerID })` | 推理请求鉴权与目标校验 | `src/server/plugin.ts` |
| `Registration.dispose()` | 卸载钩子与 transform | `src/server/plugin.ts` |
| `Provider.ID.make` / `Provider.Info.empty` | provider 标识与默认结构 | `src/server/plugin.ts` |
| `Model.ID.make` / `Model.Info.default` | 模型标识与默认结构 | `src/server/plugin.ts` |

关键行为假设：

1. `provider.transform` 在每次 `reload()` 时重新执行，并读取插件持有的最新数组。
2. `http.request` 钩子在驱动构造最终请求之后、发送之前执行，替换 `event.request` 会影响实际发出的请求。
3. 钩子的第三个参数 `{ providerID }` 能正确限定作用域。
4. `reload()` 失败时抛错，且不会部分提交新目录。

任一假设变化都可能需要代码调整，而不是只改版本号。

### 3.1 变更审计方法

升级判定不依赖版本号，而依赖对 SDK 声明文件的逐文件比对。方法：取得目标版本的 `dist` 目录（`npm pack @opencode/plugin@<target>` 后解包，或安装到隔离目录），对两份 `dist` 执行 `diff -rq`，再逐个 `diff` 阅读差异。比对必须针对制品本身，而不是仓库工作树——升级后 `node_modules` 只剩新版本，无法自我对照。

每次升级先完成本节、再改 `package.json`；顺序反过来会丢失对照基准。

### 3.2 2.4.6 变更审计

2.4.5 → 2.4.6 共 6 处差异，其中 1 处为新增模块：

| 差异位置 | 内容 | 对本插件的影响 |
| --- | --- | --- |
| `promise/artifact.d.ts`、`effect/artifact.d.ts` | `ArtifactProvider` 重构：`create/update` 改为 publish 语义，新增 `destination`、`audiences`、`defaultAudience`，`read`/`delete` 增加 `receipt` 参数 | 无：插件不注册 artifact 提供方 |
| `promise/adapter.js` | artifact `add` 同步重构；授权与凭据刷新回调改用 `Effect.tryPromise` 显式捕获错误 | 无：插件只使用 provider 注册与 `http.request` 钩子 |
| `promise/session.d.ts`、`effect/session.d.ts` | `Message` 改从 `../message.js` 导入；`SessionDomain` 成员未变（仍含 `form`） | 无：本插件不读 `SessionDomain`，也不构造 `Message` |
| `message.d.ts`、`message.js`（新增） | 新增 `Message` 类型：`providerMetadata` 为正式字段，`native` 作为其别名 | 无：插件不经手消息内容 |

`Provider`、`Model`、`provider.transform`、`provider.reload`、`session.hook("http.request")` 与 `Registration.dispose` 的签名在 2.4.6 中**未变化**，`provider.d.ts` 与 `model.d.ts` 逐字节一致，因此本次适配同样不需要修改 `src/`。依赖树相对 2.4.5 变动 8 个包（6 个 OpenCode 包 + `@npmcli/promise-spawn`、`brace-expansion`），无新增或移除。

### 3.3 历史差异索引

| 区间 | 差异 | 影响 |
| --- | --- | --- |
| 2.4.4 → 2.4.5 | 5 文件：`SessionDomain` 增 `form`、adapter 增 `session.form` 与工具 `execute` 包装、TUI 内联数学渲染器、GUI 图标名 | 无 |

更早的升级未留存逐文件比对记录，只能追溯到 [验证范围](VALIDATION.md) 的宿主矩阵。

后续升级应重复 3.1 的方法并补充本节，同时用 `npm run check:docs` 保证文档中的基线数字与实际安装一致。

## 4. 宿主升级流程

### 4.0 一页式检查单

按顺序执行，每步留下可复核的记录。任一步失败就停下，不要带着未解释的失败继续。

| # | 动作 | 通过条件 | 记录什么 |
| --- | --- | --- | --- |
| 1 | 记录当前宿主、插件、SDK 版本与锁文件哈希 | 三项齐全 | 旧基线，用于回滚判断 |
| 2 | `npm pack @opencode/plugin@<target>` 并解包 | 得到目标版本 `dist` | 制品版本号 |
| 3 | 对两份 `dist` 做 `diff -rq` 与逐文件 `diff` | 每处差异都能归入“影响 / 无影响” | 差异清单（写进第 3.2 节） |
| 4 | 确认本插件使用的 6 个 API 是否变化 | `provider.d.ts`、`model.d.ts`、`session.d.ts` 的钩子签名无变化 | 契约结论 |
| 5 | `npm install --save-exact @opencode/plugin@<target>` | 锁文件只动预期包，无增删以外的意外 | 传递依赖变动数 |
| 6 | `npm run verify` | 四项全过；`check:docs` 若失败，按提示逐份更新 | 测试数、门禁结果 |
| 7 | `npm run test:host` | 零推理请求且嵌套 ID 出现 | 宿主版本与断言结果 |
| 8 | 打包 + 独立安装后再跑一次宿主检查 | 同一断言通过 | 制品文件数与安装包数 |
| 9 | 更新第 1、2、3.2/3.3、[验证范围](VALIDATION.md)、[依赖审查](DEPENDENCY-REVIEW.md)、[CHANGELOG](../CHANGELOG.md) | `check:docs` 通过 | 证据目录名 |
| 10 | 记录未执行项 | 明确写出“未做生成/未做真实网关” | 未覆盖范围 |

第 6 步的 `check:docs` 失败是**预期行为**，不是回归：它会列出所有仍写着旧基线的文件，逐份改完即通过。

### 4.1 准备

1. 记录当前宿主版本、插件版本、锁文件哈希与配置备份（配置可能含密钥，只存受控目录）。
2. 在候选目录安装目标 SDK 精确版本：

   ```powershell
   npm install --save-exact @opencode/plugin@<target>
   ```

3. 阅读宿主变更日志与 SDK 的 `dist/promise/*.d.ts`，核对第 3 节 API。

### 4.2 静态与自动检查

```powershell
npm run check
npm test
npm run check:package
npm run check:docs
```

`check:docs` 会校验文档中的宿主/SDK 基线是否等于 `package.json` 的锁定版本。升级宿主后若忘记同步某份文档，这一步会直接失败并指出文件名。

类型错误不得用 `any`、`@ts-ignore` 或放宽 `strict` 消除；应先确认 SDK 契约变化。

### 4.3 宿主冒烟（零推理）

```powershell
npm run test:host
```

该命令使用真实 `opencode` 与 localhost 模拟目录，验证：

- 本地包可被宿主加载；
- `plugins[].options` 与 `baseURL` 生效；
- 发现请求携带正确 Bearer；
- 嵌套模型 ID 出现在 `opencode models`；
- 明确报告零推理请求。

通过后仍不能声称推理可用。

### 4.4 人工验收

按 [部署与验收](DEPLOYMENT.md) 在目标环境重启服务并检查 `/models`。模型生成由部署方按自身网关单独验证，不属于仓库默认验收。

### 4.5 记录

在 [CHANGELOG](../CHANGELOG.md) 与 [验证范围](VALIDATION.md) 中记录：

- 原/新宿主与 SDK 版本；
- 执行的命令与结果；
- 未覆盖项；
- 是否需要配置迁移。

## 5. 回滚

1. 恢复旧版 `package.json`、`package-lock.json` 与已构建的 `dist/`（或旧包目录）。
2. 执行 `npm ci` 与 `npm run check:package`。
3. 将配置指回旧包路径，重启服务。
4. 用 `opencode models` 确认 `magpie/*` 条目恢复。

不要通过删除宿主数据库、其他 provider 凭据或用户配置来“修复”兼容问题。

## 6. Node.js 版本

- 构建与测试支持 `^22.12.0`、`^24.0.0`、`>=26`。
- 宿主运行时不要求系统 Node.js 与构建版本一致；OpenCode 发行版自带运行时。
- CI 矩阵覆盖 Node 22/24/26 与 Windows/Linux，但仓库目前没有远端 Actions 通过记录，不能把“已配置”当作“已通过”。

## 7. 版本与发布策略

- 插件版本严格固定为 **v0.1.0**，与宿主版本独立。
- 本次 OpenCode 2.4.6 适配**不改变插件版本**；相关改动记录在 [CHANGELOG](../CHANGELOG.md) 的“未发布”小节。
- 任何版本变更必须由维护者明确授权；未经授权不得提升 patch、minor 或 major。
- 不承诺跨 minor 的 API 兼容；升级宿主视为一次受控变更。
