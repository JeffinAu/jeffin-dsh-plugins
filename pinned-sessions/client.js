/**
 * Client half of @local/pinned-sessions.
 *
 * The pinned set in DSH is already registry-global (one `pinnedSessionIds`
 * array on the workspace projection), but the shipped sidebar only hoists
 * pinned rows inside their own workspace group. This plugin adds a global
 * "Pinned sessions" page: a sidebar panel entry that opens a main-column list
 * of every pinned session across all workspaces.
 */
window.__ModuleLoader__.load({
  id: '@local/pinned-sessions',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'pinnedSessions'
    const PANEL_ID = 'pinned-sessions'

    const zh = {
      panel: '置顶',
      title: '置顶会话',
      count: '{count} 个',
      empty: '还没有置顶会话。在左侧会话行上点 ⋯ 或右键，选择「置顶」，它就会出现在这里，不受所属文件夹限制。',
      unpin: '取消置顶 {title}',
      open: '打开 {title}',
    }
    const en = {
      panel: 'Pinned',
      title: 'Pinned sessions',
      count: '{count}',
      empty: 'No pinned sessions yet. Use the ⋯ menu or right-click on a session row and choose Pin; it shows up here regardless of its workspace.',
      unpin: 'Unpin {title}',
      open: 'Open {title}',
    }

    const styles = `
.pinned-panel { display: flex; flex-direction: column; height: 100%; min-height: 0; }
.pinned-panel__head { display: flex; align-items: baseline; gap: 8px; padding: 24px 24px 12px; }
.pinned-panel__title { margin: 0; font-size: 16px; font-weight: 600; color: var(--dsw-alias-label-primary, inherit); }
.pinned-panel__count { font-size: 12px; color: var(--dsw-alias-label-tertiary, rgba(127,127,127,.9)); }
.pinned-panel__list { flex: 1; overflow: auto; padding: 0 12px 24px; display: flex; flex-direction: column; gap: 2px; }
.pinned-row { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 8px; cursor: pointer; color: var(--dsw-alias-label-primary, inherit); font-size: 13px; }
.pinned-row:hover { background: var(--dsw-alias-bg-layer-2, rgba(127,127,127,.12)); }
.pinned-row:focus-visible { outline: 2px solid var(--dsw-alias-border-l2, rgba(80,140,255,.9)); outline-offset: -2px; }
.pinned-row__title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pinned-row__workspace { flex: none; max-width: 32%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--dsw-alias-label-tertiary, rgba(127,127,127,.9)); }
.pinned-row__unpin { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-tertiary, rgba(127,127,127,.9)); cursor: pointer; opacity: 0; }
.pinned-row:hover .pinned-row__unpin, .pinned-row__unpin:focus-visible { opacity: 1; }
.pinned-row__unpin:hover { color: var(--dsw-alias-label-primary, inherit); background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.18)); }
.pinned-panel__empty { margin: 4px 12px 0; padding: 24px; border: 1px dashed var(--dsw-alias-border-l1, rgba(127,127,127,.35)); border-radius: 10px; color: var(--dsw-alias-label-tertiary, rgba(127,127,127,.9)); font-size: 13px; line-height: 1.65; }
`

    function PinGlyph({ size }) {
      const edge = size === undefined ? 14 : size
      return h('svg', {
        width: edge, height: edge, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true, focusable: false,
      },
      h('path', {
        d: 'M8 1.6c-2 0-3.6 1.6-3.6 3.6 0 2.6 3.6 7.2 3.6 7.2s3.6-4.6 3.6-7.2c0-2-1.6-3.6-3.6-3.6Z',
        fill: 'currentColor',
      }),
      h('circle', { cx: 8, cy: 5.2, r: 1.5, fill: 'var(--dsw-alias-bg-base, #fff)' }))
    }

    /** Sidebar entry icon seat: `size` from the shell, `active` when the page is selected. */
    function PinnedPanelIcon(props) {
      const size = props.size === undefined ? 16 : props.size
      return h('span', {
        style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: size, height: size },
      }, h(PinGlyph, { size }))
    }

    function PinnedPanel(props) {
      const { sessions, workspaces, openSession, unpinSession, t } = props
      const workspaceSnapshot = React.useSyncExternalStore(
        React.useCallback(listener => workspaces.list.subscribe(listener), [workspaces]),
        React.useCallback(() => workspaces.list.getSnapshot(), [workspaces]),
        React.useCallback(() => workspaces.list.getSnapshot(), [workspaces]),
      )
      const sessionSnapshot = React.useSyncExternalStore(
        React.useCallback(listener => sessions.list.subscribe(listener), [sessions]),
        React.useCallback(() => sessions.list.getSnapshot(), [sessions]),
        React.useCallback(() => sessions.list.getSnapshot(), [sessions]),
      )

      const pinnedIds = Array.isArray(workspaceSnapshot.pinnedSessionIds) ? workspaceSnapshot.pinnedSessionIds : []
      const workspaceItems = Array.isArray(workspaceSnapshot.items) ? workspaceSnapshot.items : []
      const byId = sessionSnapshot.byId === undefined ? {} : sessionSnapshot.byId

      const rows = pinnedIds.map((id) => {
        const summary = byId[id]
        const owner = workspaceItems.find(item => Array.isArray(item.sessionIds) && item.sessionIds.includes(id))
        return {
          id,
          title: (summary !== undefined && (summary.displayTitle !== undefined ? summary.displayTitle : summary.title)) || id,
          workspace: owner !== undefined && owner.title !== undefined ? owner.title : '',
        }
      })

      return h(React.Fragment, null,
        h('style', null, styles),
        h('div', { className: 'pinned-panel' },
          h('div', { className: 'pinned-panel__head' },
            h('h1', { className: 'pinned-panel__title' }, t('title')),
            rows.length > 0 && h('span', { className: 'pinned-panel__count' }, t('count', { count: rows.length })),
          ),
          rows.length === 0
            ? h('p', { className: 'pinned-panel__empty' }, t('empty'))
            : h('div', { className: 'pinned-panel__list' },
              rows.map(row => h('div', {
                key: row.id,
                className: 'pinned-row',
                role: 'button',
                tabIndex: 0,
                title: t('open', { title: row.title }),
                onClick: () => { openSession(row.id) },
                onKeyDown: (event) => {
                  if (event.key !== 'Enter' && event.key !== ' ') return
                  event.preventDefault()
                  openSession(row.id)
                },
              },
              h(PinGlyph, { size: 14 }),
              h('span', { className: 'pinned-row__title' }, row.title),
              row.workspace !== '' && h('span', { className: 'pinned-row__workspace' }, row.workspace),
              h('button', {
                type: 'button',
                className: 'pinned-row__unpin',
                title: t('unpin', { title: row.title }),
                'aria-label': t('unpin', { title: row.title }),
                onClick: (event) => {
                  event.stopPropagation()
                  unpinSession(row.id)
                },
              }, h(PinGlyph, { size: 13 })),
              )),
            ),
        ),
      )
    }

    return {
      inject: ['slots', 'locale', 'sessions', 'workspaces', 'uiWorkspace'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'pinned-sessions: dictionaries')
        const t = ctx.locale.bind(NS)
        const sessions = ctx.sessions
        const workspaces = ctx.workspaces
        const openSession = (id) => { ctx.uiWorkspace.openSession(id) }
        const unpinSession = (id) => {
          workspaces.unpinSession(id).catch((error) => {
            console.warn('pinned-sessions: unpin failed:', error)
          })
        }

        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({ sessions, workspaces, openSession, unpinSession }),
        }, PinnedPanel))

        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 20,
          locale: NS,
          label: () => t('panel'),
        }, PinnedPanelIcon))
      },
    }
  },
})
