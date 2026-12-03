# Pinned sessions

置顶集合本身已经是全局的：Host 的 `workspace` 领域只保存一份 `pinnedSessionIds`（按置顶时间倒序）。问题出在侧边栏——分组视图只在**每个工作区内部**把置顶会话排到前面，所以置顶了别的文件夹里的会话时，看不到它。

这个插件补一个全局入口，不改内置列表：

- 侧边栏多一个「置顶」面板按钮（在插件、自动化之后）。
- 点开是一个主栏页面，按置顶顺序列出所有工作区里的置顶会话，每行显示会话标题和所属工作区。
- 点行直接打开该会话；行尾按钮取消置顶（悬停可见）。
- 没有置顶会话时给出引导文案。
- 数据直接订阅 `sessions.list` / `workspaces.list`，置顶、改名、新会话都会实时反映。

## 实现

- Client 半边注册两处：`main` 面板（`key: pinned-sessions`）和 `sidebar.panellist` 入口（`id` 相同，点按钮即选中该面板）。
- 面板组件只用 `useSyncExternalStore` 读两个 HostObservable 快照，不写任何自有状态。
- 取消置顶调用 `ctx.workspaces.unpinSession`，失败只记控制台。
- Host 半边是空的 `apply()`：没有服务端行为。

## 已知限制

- 只是一个独立页面，不是 Codex 那种嵌在会话列表顶部的区段；内置 `sidebar.workspaces` 槽位由 ui-workspace 独占，没有插入位置。
- 面板里不做归档过滤、搜索、拖动排序：置顶与归档本来互斥，顺序即置顶时间。
