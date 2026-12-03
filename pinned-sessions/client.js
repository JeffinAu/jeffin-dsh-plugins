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
 * button with our list below it.
 *
 * Artwork comes from the shared primitives package, the same assets the native
 * session rows use: the pin glyph for the unpin action and `StateDot` for the
 * running status.
 */
window.__ModuleLoader__.load({
  id: '@local/pinned-sessions',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    // The module loader registers the primitives package as a baseline
    // external. Keep the dock usable if it is ever absent: no icons, no dot.
    let primitives = {}
    try {
      primitives = require('@deepseek-ai/dsh-client-ui-primitives') || {}
    } catch (error) {
      console.warn('pinned-sessions: primitives unavailable:', error)
    }
    const IconPinFillRegular = primitives.IconPinFillRegular
    const StateDot = primitives.StateDot
    const Tooltip = primitives.Tooltip

    const NS = 'pinnedSessions'

    const zh = {
      title: '置顶',
      unpin: '取消置顶',
      unpinNamed: '取消置顶 {title}',
      open: '打开 {title}',
      running: '运行中',
    }
    const en = {
      title: 'Pinned',
      unpin: 'Unpin',
      unpinNamed: 'Unpin {title}',
      open: 'Open {title}',
      running: 'Running',
    }

    const styles = `
.pinned-dock { display: flex; flex-direction: column; gap: 6px; width: 100%; min-width: 0; flex: 1 1 auto; }
.pinned-dock__head { display: flex; align-items: baseline; gap: 6px; padding: 2px 10px 0; font-size: 11px; font-weight: 600; letter-spacing: .02em; text-transform: uppercase; color: var(--dsw-alias-label-tertiary, rgba(127,127,127,.9)); }
.pinned-dock__count { font-weight: 500; }
.pinned-dock__list { display: flex; flex-direction: column; gap: 1px; max-height: 32vh; overflow: auto; }
.pinned-row { display: flex; align-items: center; gap: 6px; height: 32px; padding: 0 8px; border-radius: 6px; cursor: pointer; color: var(--dsw-alias-label-primary, inherit); font-size: 13px; }
.pinned-row:hover { background: var(--dsw-alias-bg-layer-2, rgba(127,127,127,.12)); }
.pinned-row:focus-visible { outline: 2px solid var(--dsw-alias-border-l2, rgba(80,140,255,.9)); outline-offset: -2px; }
.pinned-row__status { flex: none; width: 16px; height: 16px; display: flex; align-items: center; justify-content: center; }
.pinned-row__title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pinned-row__workspace { flex: none; max-width: 34%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; color: var(--dsw-alias-label-tertiary, rgba(127,127,127,.9)); }
.pinned-row__unpin { flex: none; display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; padding: 0; border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-tertiary, rgba(127,127,127,.9)); cursor: pointer; }
.pinned-row__unpin:hover { color: var(--dsw-alias-label-primary, inherit); background: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.18)); }
.pinned-row__unpin:focus-visible { outline: 2px solid var(--dsw-alias-border-l2, rgba(80,140,255,.9)); outline-offset: -2px; }
`

    /** Shared pin asset, or a text label when the primitives package is absent. */
    function UnpinIcon() {
      return IconPinFillRegular === undefined ? '×' : h(IconPinFillRegular, { size: 14 })
    }

    /** The native row's unpin control: the shared pin glyph with the shared tooltip. */
    function UnpinButton({ label, onUnpin }) {
      const button = h('button', {
        type: 'button',
        className: 'pinned-row__unpin',
        'aria-label': label,
        onClick: (event) => {
          event.stopPropagation()
          onUnpin()
        },
      }, h(UnpinIcon, null))
      if (Tooltip === undefined) return button
      return h(Tooltip, { label, side: 'bottom', align: 'end', delayMs: 500, portal: true }, button)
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
          running: summary !== undefined && summary.running === true,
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
            h('span', {
              className: 'pinned-row__status',
              role: row.running ? 'img' : undefined,
              'aria-label': row.running ? t('running') : undefined,
            }, row.running && StateDot !== undefined ? h(StateDot, { state: 'ongoing' }) : null),
            h('span', { className: 'pinned-row__title' }, row.title),
            row.workspace !== '' && h('span', { className: 'pinned-row__workspace' }, row.workspace),
            h(UnpinButton, {
              label: t('unpinNamed', { title: row.title }),
              onUnpin: () => { unpinSession(row.id) },
            }),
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
