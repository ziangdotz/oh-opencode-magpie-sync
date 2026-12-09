# 术语表

本表统一 `opencode-magpie-sync` 文档、代码与工单中的用词。术语冲突时以本表为准；实现细节仍以 `src/` 为最终事实。

## 1. 参与者与组件

| 术语 | 含义 | 在本项目中的具体所指 |
| --- | --- | --- |
| 宿主 / Host | 运行插件并提供 Provider、Model、会话与请求管线的进程 | OpenCode 服务端（后台服务或 `--standalone` 进程） |
| 插件 / Plugin | 由宿主加载、可注册资源并挂载钩子的模块 | 本仓库，插件 ID `magpie.sync`，入口 `dist/index.js` |
| Provider | 宿主中的模型提供方，聚合一组模型与连接设置 | 唯一一个 `magpie`，显示名 **Magpie Gateway** |
| 模型 / Model | 宿主选择器中的一个可选项 | 由 Magpie 目录条目映射而来 |
| Magpie | 远端模型网关，目录与推理的权威源 | `<baseURL>/models` 与 `<baseURL>/chat/completions` |
| 网关 / Gateway | 承载 Magpie API 的 HTTP 端点 | 由 `options.baseURL` 指定，可含反向代理前缀 |
| 目录 / Catalog | Magpie 返回的模型清单 | `GET <baseURL>/models` 的 `data` 数组 |
| 快照 / Snapshot | 插件持有的一份已校验目录 | `source.models`，仅驻留内存 |
| 注册表 / Registry | 宿主内部的 Provider/Model 集合 | `provider.transform` 输出所进入的结构 |

## 2. 标识与命名

| 术语 | 含义 | 约束 |
| --- | --- | --- |
| 插件 ID | 插件的稳定标识 | 固定 `magpie.sync`，不得变更 |
| Provider ID | Provider 的稳定标识 | 固定 `magpie`，冲突时拒绝注册 |
| 模型 ID / wire ID | 请求体中 `model` 字段的真实取值 | 保留 Magpie 原始值，含多级斜杠，例如 `trae-cn/Doubao-Seed-2.1-Turbo` |
| 选择引用 | 用户在选择器中看到的标识 | `magpie/<模型 ID>`，由宿主拼接，不是 wire ID |
| 显示名 | 选择器中的人类可读标签 | 优先 `magpie_label`，依次回退 `name`、`display_name`、`id` |

> 选择引用与 wire ID 不同：改写显示名或分组不影响路由，改写 wire ID 会。

## 3. 运行时机制

| 术语 | 含义 | 本项目行为 |
| --- | --- | --- |
| 发现 / Discovery | 拉取并校验目录的过程 | 带 Bearer、5 秒默认超时、8 MiB 上限、拒绝重定向 |
| transform | 宿主构建注册表时调用的注册回调 | 冲突检测后 `editor.add`，`reload()` 时重新执行 |
| reload | 请求宿主用最新快照重建注册表 | 失败则回滚数组，保持上一版目录 |
| 签名 / Signature | 目录内容的稳定摘要 | 排序后序列化；仅顺序变化不触发 reload |
| 单飞 / Single-flight | 重叠触发合并为一次进行中请求 | `pending` Promise 复用，不产生并发发现 |
| 空目录防抖 | 避免一次空响应清空可用目录 | 连续两次**有效**空响应才提交空目录 |
| 有效响应 | HTTP 成功且通过结构校验的响应 | 错误不推进空目录计数 |
| 卸载 / Dispose | 释放插件占用资源的阶段 | 停表 → 等进行中请求 → 并行释放钩子与注册 |

## 4. 网络与安全

| 术语 | 含义 | 本项目约定 |
| --- | --- | --- |
| Gateway Key | 访问 Magpie 的 Bearer 凭据 | 仅存在于插件闭包或 `process.env`，不进元数据与日志 |
| 鉴权钩子 | 在最终 HTTP 请求发出前改写请求的宿主回调 | `session.hook("http.request")`，按 `{ providerID }` 作用域注册 |
| origin | 协议 + 主机 + 端口的组合 | 推理目标 origin 必须与 `baseURL` 完全一致 |
| 路径前缀 | `baseURL` 中的非根路径部分 | 推理目标 pathname 必须以 `baseURL + "/"` 开头 |
| 重定向 / Redirect | 3xx 跳转 | 发现与推理均以 `redirect: "error"` 拒绝 |
| SSRF | 服务端请求伪造 | 本项目**不提供**通用 SSRF 防护；端点由可信操作者配置 |

## 5. 工程与验证

| 术语 | 含义 |
| --- | --- |
| 严格类型检查 | `tsc --noEmit` 且 `strict` 未放宽；禁止 `any`、`@ts-ignore` 消除 SDK 差异 |
| 包入口检查 | 用 Node 加载 `dist/index.js`，确认导出形状 |
| 宿主冒烟 | 真实宿主 + localhost 模拟网关，断言目录鉴权、嵌套 ID 与零推理 |
| 零推理 | 整个验证过程未发送任何聊天或生成请求 |
| 证据分级 | 自动测试、包入口、宿主模拟、真实联调、未执行五层，互不替代 |
| 文档门禁 | `npm run check:docs`，校验链接、命令、版本与宿主基线 |
| 历史证据 | 旧版本或旧宿主的结果；只可追溯，不可当作当前结论 |
| 未执行项 | 明确列为未运行的检查；不得改写为通过 |

## 6. 常见混用

| 容易被混用 | 区别 |
| --- | --- |
| “目录已同步” / “模型可用” | 前者只表示注册表已提交；后者需要真实生成验证 |
| “`magpie/x` 出现了” / “TUI 已刷新” | CLI 列表与终端缓存传播是两个环节 |
| “审计数量少” / “没有风险” | 审计反映已知公告；数量变化也可能来自漏洞库更新 |
| “类型检查通过” / “宿主运行时兼容” | 宿主提供自己的 SDK 副本，必须实际加载验证 |
| “私网地址允许” / “SSRF 已防护” | 前者是信任假设，后者需要网络隔离措施 |
