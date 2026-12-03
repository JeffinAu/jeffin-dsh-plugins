# Auto review for new sessions

内置 Auto 审查有两条写死的限制：新会话按 `defaultPreset` 落权限（`auto` 不在可选默认表里），Auto 只在**当前会话**权限菜单里出现。结果是每开一个新会话都要手动切一次。

这个插件在会话变成可写的时候把它切到 Auto：

- `session/created` 和 `agent/created` 两个时机都会尝试一次，覆盖不同的创建路径。
- 插件激活时扫一遍现有会话，把其中**空白草稿**（`sessionListMetadata.blank`）也切到 Auto——内置的 New Session 会复用第一个空白会话，不复用就不再触发创建事件，不扫这一遍就会漏。
- 子代理会话（`header.origin === 'subagent'` 或有 `delegationDepth`）不动，避免给子代理加上每调用一次审查的开销。
- `auto` 预设不存在（没装 `@deepseek-ai/dsh-experimental-auto-review`）时静默跳过。
- 任何失败都只写控制台，不会让会话创建失败。

## 行为说明

- 新建、fork 出来的会话，以及启动时留下的空白草稿，都会是 Auto；仍可在 `/permission` 菜单里随时切走。
- 不改内置的默认预设设置，也不改设置页里的默认选项表。
- Auto 是实验特性，会给每个工具调用多一次模型请求并产生费用；不想用时移除插件即可。

## 已知限制

- 只处理「还没有内容」的会话；已经有消息的会话不会被改写权限。
- 由 webhook / 定时任务创建的后台会话同样会被设成 Auto。
- 如果插件比会话创建晚加载，已开始的会话不会回溯修改，只有空白草稿会被扫到。
