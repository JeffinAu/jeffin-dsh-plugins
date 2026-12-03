# AGENTS.md

给在本仓库里干活的人和 agent 的约定。仓库用途和目录约定见 `README.md`，这里只写怎么做、别做什么。

## 这是什么仓库

@JeffinO 自用的 dsh 插件集合。根目录下每个子目录是一个独立的 dsh 插件包，装在 DeepSeek Harness Desktop（profile `desktop`，dsh `0.2.2-rc.5`）里自用。
远端：`https://github.com/JeffinAu/jeffin-dsh-plugins.git`。

## 动手前先确认 API

插件的清单字段、patch 语法、Host/Client 导出形式、槽位名、`ctx.*` 服务都以**当前运行的 dsh 版本**为准，不凭记忆写。

- 先加载 `dsh-doc` skill，按它的索引读对应 reference（Host 插件看 `references/host-plugin.md`，UI 看 `references/ui-plugin.md`，工具/skill 看 `references/tool-design.md`）。
- 需要确认某个服务方法、事件、槽位是否真实存在时，优先用运行时 inspection 工具；查不到就在交付里说明「未核实」，不要编造。
- 模板从 `dsh-doc` 的 `templates/decoration`（UI）或 `templates/mcp` 复制到工作区再改。`app.asar` 内的模板不能就地安装或直接用 node 跑。

## 工作范围

- 一次只改一个插件目录，除非任务明确要跨插件联动。改完要顺手确认没把别的插件带崩。
- 根目录约定（目录即插件名、`@local/<目录名>` 包名）是全局约定，要改先说明理由。
- 不要写 profile 的东西：不在 `$DSH_HOME` 下建包、不手改 profile 的 `package.json` / `cordis.patch.yml`、不在 profile 目录跑 pnpm。安装统一走 `plugin_manager` 的 `install_bundle`，或由用户在插件面板 Add plugin。
- 不提交凭据、token、`.env`、本机绝对路径配置。

## 新建插件

1. 建目录 `<kebab-case-name>/`，从模板复制，然后逐个改：包名 `@local/<name>`、patch 里的 `id` 和 `name`、`locale` 标题描述、`icon`、`docs/DETAIL.md`、`client.js` 里的 loader id。
2. 对照检查清单补齐：`package.json` 的 `files` 包含所有运行时文件（含 `locale`、`docs`、`icon`）；`exports` 暴露 `./locale/*.json` 和 `./icon`（UI 插件加 `./client`，并写 `dsh.client`）；`locale/en.json` 和 `locale/zh.json` 都有 `meta.title`/`meta.description`，措辞描述**已实现且验证过**的能力。
3. 语法检查：`node --check index.js`（和 `client.js`），并确认 JSON 能解析。
4. 安装 → 按下面的「验证」实际确认。
5. 在 `README.md` 的插件清单里加一行。

## 迭代已有插件

- 先读现状再改：`package.json`、`cordis.patch.yml`、`index.js`、`client.js`、`locale/*.json`、`docs/DETAIL.md`。不要凭插件名猜实现。
- 行为变了就同步 `locale` 的描述和 `docs/DETAIL.md`，不要留下描述旧行为的面板文案。
- 有行为变化才升 `version`（bug 升 patch、加能力升 minor、破坏性改动升 major）。
- 同一个插件替换安装后**要重启 dsh** 才会加载新的 Host/Client 模块；只刷新页面不算生效。

## 验证（不能跳过）

- 判断是否装好，看 `plugin_manager` 返回的 `application`：`applied` 才算生效，`restart-required` 要重启后重验，`failed` 要先诊断。
- 新插件：在 Plugins 面板确认标题、描述、图标、详情页都对，没有 metadata 诊断或意外回退。
- UI 改动：刷新页面后在真实槽位里看到效果；用截图或明确写出「未能验证」及原因。
- 交付时分清三件事：**已验证**（做了什么、看到什么）、**未执行**、**失败**。构建通过、安装成功都不等于功能生效。

## 提交

- 一个插件一个提交，subject 带插件名和中文说明：`feat(hello-plugin): 注册 hello 工具`；type 用 `feat` / `fix` / `docs` / `refactor` / `chore`。
- 不把半成品提交到 `main`；需要试验时用 `feature/YYYYMMDD_ojf_<主题>` 分支。
- commit、push 按需授权执行：用户说了才推。推送前先 `git pull --rebase` 对齐远端。
