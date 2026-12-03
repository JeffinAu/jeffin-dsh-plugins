/**
 * Client half of @local/pinned-sessions.
 *
 * The pinned set in DSH is already registry-global (one `pinnedSessionIds`
 * array on the workspace projection), but the shipped sidebar only hoists
 * pinned rows inside their own workspace group. This plugin docks a global
 * pinned list into the left sidebar itself, above the workspace/session list:
 * one click on a row opens that session, no page switch.
 *
 * It occupies `sidebar.session.action`, the HOC seat around the New Session
 * row: the shell hands us the button as `children` and we return the same
 * button with our list above the browser.
 */
window.__ModuleLoader__.load({
  id: '@local/pinned-sessions',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const NS = 'pinnedSessions'

    const zh = {
      title: '置顶',
      empty: '还没有置顶会话',
      unpin: '取消置顶 {title}',
      open: '打开 {title}',
    }
    const en = {
      title: 'Pinned',
      empty: 'No pinned sessions',
      unpin: 'Unpin {title}',
      open: 'Open {title}',
    }

    const styles = `
.pinned-dock { display: flex; flex-direction: column; gap: 6px; width: 100%; min-width: 0; flex: 1 1 auto; }
.pinned-dock__head { display: flex; align-items: baseline; gap: 6px; padding: 2px 10px 0; font-size: 11px; font-weight: 600; letter-spacing: .02em; text-transform: uppercase; color: var(--dsw-alias-label-tertiary, rgba(127,127,127,.9)); }
.pinned-dock__count { font-weight: 500; }
.pinned-dock__list { display: flex; flex-direction: column; gap: 1px; max-height: 32vh; overflow: auto; }
.pinned-row { display: flex; align-items: center; gap: 8px; height: 28px; padding: 0 8px; border-radius: 6px; cursor: pointer; color: var(--dsw-alias-label-primary, inherit); font-size: 13px; }
.pinned-row:hover { background: var(--dsw-alias-bg-layer-2, rgba(127,127,127,.12)); }
.pinned-row:focus-visible { outline: 2px solid var(--dsw-alias-border-l2, rgba(80,140,255,.9)); outline-offset: -2px; }
.pinned-row__title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pinned-row__workspace { flex: none; max-width: 34%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; color: var(--dsw-alias-label-tertiary, rgba(127,127,127,.9)); }
.pinned-row__unpin { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 5px; background: transparent; color: var(--dsw-alias-label-tertiary, rgba(127,127,127,.9)); cursor: pointer; opacity: 0; }
.pinned-row:hover .pinned-row__unpin, .pinned-row__unpin:focus-visible { opacity: 1; }
.pinned-row__unpin:hover { color: var(--dsw-alias-label-primary, inherit); background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.18)); }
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

    /** HOC occupant: the shell's New Session row comes back as `children`. */
    function PinnedDock(props) {
      const { wide, children, sessions, workspaces, openSession, unpinSession, t } = props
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

      // The rail shows icons only; the dock needs the wide column.
      if (wide !== true) return children

      const pinnedIds = Array.isArray(workspaceSnapshot.pinnedSessionIds) ? workspaceSnapshot.pinnedSessionIds : []
      if (pinnedIds.length === 0) return children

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
        h('div', { className: 'pinned-dock' },
          children,
          h('div', { className: 'pinned-dock__head' },
            h('span', null, t('title')),
            h('span', { className: 'pinned-dock__count' }, String(rows.length)),
          ),
          h('div', { className: 'pinned-dock__list' },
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
            h(PinGlyph, { size: 13 }),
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
            }, h(PinGlyph, { size: 12 })),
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

        ctx.slots.inject('sidebar.session.action', () => ctx.slots.register({
          name: 'sidebar.session.action',
          id: 'pinned-dock',
          locale: NS,
          inject: () => ({ sessions, workspaces, openSession, unpinSession }),
        }, PinnedDock))
      },
    }
  },
})
