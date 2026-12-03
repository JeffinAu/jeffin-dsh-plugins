# jeffin-dsh-plugins

自用的 DeepSeek Harness（dsh）插件工作区。**每个子目录是一个可以独立安装的 dsh 插件包（bundle）**，在这里开发、迭代，按需装进本机 profile，不发布到 npm。

当前环境：DeepSeek Harness Desktop，dsh `0.2.2-rc.5`，profile `desktop`，Windows。

## 目录结构

```
jeffin-dsh-plugins/
├── README.md
├── AGENTS.md
├── .gitignore
└── <plugin-name>/          # 一个目录 = 一个插件
    ├── package.json
    ├── cordis.patch.yml
    ├── index.js
    ├── client.js           # 仅 UI 插件需要
    ├── locale/
    │   ├── en.json
    │   └── zh.json
    ├── icon.svg
    └── docs/DETAIL.md
```

仓库根目录不放 `package.json`：每个插件由 dsh 自己安装（本地目录安装是链接引用，不走根工作区），根上装依赖没有意义。

## 插件清单

| 插件 | 版本 | 作用 |
| --- | --- | --- |
| [`pinned-sessions`](pinned-sessions/docs/DETAIL.md) | 0.4.1 | 左侧边栏顶部的全局置顶列表：点一行进会话、选中高亮、运行中圆点、拖动排序 |
| [`auto-review-new-session`](auto-review-new-session/docs/DETAIL.md) | 0.2.0 | 新会话与空白草稿直接切到 Auto 审查权限模式 |

新增插件时补一行，这行表是该目录的索引入口。

## 一个插件目录里有什么

| 文件 | 必需 | 作用 |
| --- | --- | --- |
| `package.json` | 是 | 插件清单。`dsh.bundle.patch` 指向 patch 文件；`exports` 暴露 `./icon`、`./locale/*.json`（UI 插件还要 `./client`）；`files` 列全运行时文件。 |
| `cordis.patch.yml` | 是 | 往 Loader 里插入插件行，`id` 是运行时的插件标识。 |
| `index.js` | 是 | Host 半边：`export function apply(ctx, config)` 或默认导出 service class。 |
| `client.js` | 否 | Client 半边，只在 Web UI 里渲染东西时需要；同时在 `package.json` 写 `dsh.client`。 |
| `locale/en.json`、`locale/zh.json` | 是 | 插件面板的 `meta.title` / `meta.description`，可选 `meta.detail`。不写会退化成包名，面板里很难认。 |
| `icon.svg` | 是 | 插件图标，SVG/PNG/JPEG/WebP，≤256 KiB，必须在包目录内。 |
| `docs/DETAIL.md` | 否 | 插件详情页内容，≤1 MiB；不写则显示 README。 |

`locale`、`icon` 不影响功能，但影响插件面板里的可辨识度，别省。

## 最小插件（Host 半边，无 UI）

`package.json`：

```json
{
  "name": "@local/hello-plugin",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "exports": {
    ".": "./index.js",
    "./locale/*.json": "./locale/*.json",
    "./icon": "./icon.svg"
  },
  "files": ["index.js", "cordis.patch.yml", "locale/*.json", "docs", "icon.svg"],
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } }
}
```

`cordis.patch.yml`：

```yaml
- insert:
    - id: hello-plugin
      name: '@local/hello-plugin'
```

`index.js`：

```js
export function apply(ctx) {
  // 在这里用 ctx.effect / ctx.on 注册能力，并返回清理函数。
}
```

## 安装与调试

1. **安装**：插件面板 **Plugins → Add plugin** 选插件目录；或者让 agent 用 `plugin_manager` 的 `install_bundle`，`target` 传插件目录的绝对路径。安装是**链接**（`link:D:/...`），不是拷贝，改了源文件不用重装。
2. **生效**：改了 `index.js` / `client.js`（包括面板文案、图标）之后，**完全退出 DeepSeek Desktop 再打开**。桌面端没有 dev watcher，也没有"刷新页面"这回事。
3. **看结果**：以 `plugin_manager` 返回的 `application` 为准（`applied` / `restart-required` / `failed`），日志和进程列表都不算。
4. **验证**：Host 侧能力开新会话试；UI 改动重启后看真实槽位。

## 排障与取证

- **本机 GUI 打不开**：`http://127.0.0.1:<port>` 对未经桌面端授权的浏览器返回 401（端口每次启动会变）。agent 不能替你截图验界面，界面结论由你确认。
- **没有界面时怎么查真实状态**：会话权限看 `~/.dsh/storages/session_projcache/sessions/<sessionId>.json` 的 `permissions.preset`；置顶/归档看 `~/.dsh/storages/workspace.json` 的 `pinnedSessionIds` / `archivedSessionIds`。这些是运行时写下的记录，比界面标签可信。
- **`dsh --profile desktop` 命令被拒绝**：桌面 profile 由应用独占，`--dump-config` 之类的 CLI 用不了。
- **想看 dsh 自己的实现**：包装在 `app.asar` 里，单文件可以直接 read；列目录/搜索需要 `ELECTRON_RUN_AS_NODE=1` 跑 `$env:DSH_NODE_EXECUTABLE`。详见 `AGENTS.md`。

## 命名与 scope

- 目录名就是插件名，`kebab-case`。
- 包名用 `@local/<目录名>`：明确表示是本地自用包，也避开 npm 上可能存在的同名包。真要发布再换成真实 scope，同时改 `package.json`、patch 里的 `name` 和 `client.js` 的 loader id。
- patch 的 `id` 与目录名保持一致，方便在 Loader 配置和插件面板里对上号。
- 插件之间不互相 import，各自独立，删掉一个不影响别的。

## 版本

每个插件自己管 `version`（semver）：修 bug 升 patch，新增能力升 minor，改坏兼容性升 major。只在行为变化时升，纯文案不动。

## 提交

一个插件一个提交，subject 带上插件名，例如：

```
feat(hello-plugin): 注册 hello 工具
fix(composer-badge): 修暗色模式下的描边
```

不提交 `node_modules`、构建产物、凭据。只在明确要求时 push。
