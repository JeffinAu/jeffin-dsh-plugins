# Auto review for new sessions

内置 Auto 审查有两条写死的限制：新会话按 `defaultPreset` 落权限（`auto` 不在可选默认表里），Auto 只在**当前会话**权限菜单里出现。结果是每开一个新会话都要手动切一次。

这个插件在会话创建时把 Auto 选上：

- 监听 Host 的 `session/created`，对用户可见的新会话调用 `permissionPresets.set(session, 'auto')`。
- 同一时刻就写入 `permission/preset: auto` 和对应的 sandbox / approval 事实，所以首个请求前就已经是 Auto。
- `auto` 预设不存在（没装 `@deepseek-ai/dsh-experimental-auto-review`）时静默跳过，不会报错。
- 子代理会话（`header.origin === 'subagent'` 或有 `delegationDepth`）不动，避免给子代理加上每调用一次审查的开销。

## 行为说明

- 新建、fork 出来的会话都会从 Auto 开始；仍可在会话的 `/permission` 菜单里随时切走。
- 只是让新会话「一开始就是 Auto」，不改内置的默认预设设置，也不改 General 设置里那个默认选项表。
- Auto 是实验特性，会给每个工具调用多一次模型请求并产生费用；不想用时移除插件即可，已有会话的权限不受影响。

## 已知限制

- 复用一个已存在的空白会话（内置 New Session 会复用）不会触发 `session/created`，该会话保留它原来的预设。
- 由 webhook / 定时任务创建的后台会话同样会被设成 Auto。
