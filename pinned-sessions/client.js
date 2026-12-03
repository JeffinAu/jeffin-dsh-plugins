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
.pinned-row { position: relative; display: flex; align-items: center; gap: 6px; height: 32px; padding: 0 8px; border-radius: 6px; cursor: pointer; color: var(--dsw-alias-label-primary, inherit); font-size: 13px; }
.pinned-row:hover { background: var(--dsw-alias-bg-layer-2, rgba(127,127,127,.12)); }
.pinned-row--active { background-color: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.16)); }
.pinned-row--dragging { opacity: .45; }
/* Same insert marker as the shipped session rows: a leading chevron and a 2px
   rule between rows, absolutely positioned so it changes no layout. */
.pinned-row--before::before, .pinned-row--after::after {
  content: '';
  position: absolute;
  z-index: 1;
  left: 0;
  right: 0;
  height: 12px;
  background:
    linear-gradient(55deg, transparent calc(50% - 1px), var(--dsw-alias-state-business-primary, #4a8cff) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px)) 0 0 / 5px 7px no-repeat,
    linear-gradient(125deg, transparent calc(50% - 1px), var(--dsw-alias-state-business-primary, #4a8cff) calc(50% - 1px) calc(50% + 1px), transparent calc(50% + 1px)) 0 5px / 5px 7px no-repeat,
    linear-gradient(var(--dsw-alias-state-business-primary, #4a8cff) 0 0) 4px 5px / calc(100% - 4px) 2px no-repeat;
  pointer-events: none;
}
.pinned-row--before::before { top: -7px; }
.pinned-row--after::after { bottom: -7px; }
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

    /** Dock order, kept in this browser the way the shipped list keeps its own. */
    const ORDER_KEY = 'pinned-sessions.order'

    function readSavedOrder() {
      try {
        const raw = window.localStorage.getItem(ORDER_KEY)
        const parsed = raw === null ? [] : JSON.parse(raw)
        return Array.isArray(parsed) ? parsed.filter(id => typeof id === 'string') : []
      } catch {
        return []
      }
    }

    function writeSavedOrder(ids) {
      try {
        window.localStorage.setItem(ORDER_KEY, JSON.stringify(ids))
      } catch (error) {
        console.warn('pinned-sessions: could not save the dock order:', error)
      }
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

      const pinnedIds = Array.isArray(workspaceSnapshot.pinnedSessionIds) ? workspaceSnapshot.pinnedSessionIds : []

      // Hooks must run before any early return: the rail and the empty case
      // still mount this component.
      const [savedOrder, setSavedOrder] = React.useState(readSavedOrder)
      const [dragId, setDragId] = React.useState(null)
      /** Row under the pointer and which half: the insert line sits there. */
      const [over, setOver] = React.useState(null)
      // Pins the user has already placed keep their saved order; a pin made
      // after that leads, the way the Host puts the newest pin first.
      const orderedIds = React.useMemo(() => {
        const placed = savedOrder.filter(id => pinnedIds.includes(id))
        const fresh = pinnedIds.filter(id => !savedOrder.includes(id))
        return [...fresh, ...placed]
      }, [pinnedIds, savedOrder])

      // The rail shows icons only; the dock needs the wide column.
      if (wide !== true) return children
      if (pinnedIds.length === 0) return children

      const move = (targetId, half) => {
        if (dragId === null || dragId === targetId) return
        const next = orderedIds.filter(id => id !== dragId)
        let index = next.indexOf(targetId)
        if (index < 0) return
        if (half === 'after') index += 1
        next.splice(index, 0, dragId)
        setSavedOrder(next)
        writeSavedOrder(next)
        setDragId(null)
        setOver(null)
      }

      const workspaceItems = Array.isArray(workspaceSnapshot.items) ? workspaceSnapshot.items : []
      const byId = sessionSnapshot.byId === undefined ? {} : sessionSnapshot.byId
      // The open Session is the one the main view retains, the same fact the
      // shipped rows use for their selected state.
      const activeId = Object.values(byId).find(summary =>
        summary !== undefined && summary !== null
        && summary.retainedBy !== undefined && (summary.retainedBy.mainView ?? 0) > 0)?.id
      const rows = orderedIds.map((id) => {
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
          h('div', {
            className: 'pinned-dock__list',
            onDragLeave: (event) => {
              // Leaving the list itself clears the marker; row-to-row movement
              // sets it again on the next dragover.
              if (event.currentTarget.contains(event.relatedTarget)) return
              setOver(null)
            },
          },
            rows.map(row => h('div', {
              key: row.id,
              className: [
                'pinned-row',
                row.id === activeId ? 'pinned-row--active' : '',
                row.id === dragId ? 'pinned-row--dragging' : '',
                over !== null && over.id === row.id && over.half === 'before' ? 'pinned-row--before' : '',
                over !== null && over.id === row.id && over.half === 'after' ? 'pinned-row--after' : '',
              ].filter(Boolean).join(' '),
              role: 'button',
              tabIndex: 0,
              draggable: true,
              'aria-current': row.id === activeId ? 'page' : undefined,
              title: t('open', { title: row.title }),
              onClick: () => {
                if (dragId !== null) return
                openSession(row.id)
              },
              onKeyDown: (event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                openSession(row.id)
              },
              onDragStart: (event) => {
                event.dataTransfer.effectAllowed = 'move'
                try { event.dataTransfer.setData('text/plain', row.id) } catch { /* some platforms reject the payload */ }
                setDragId(row.id)
              },
              onDragOver: (event) => {
                event.preventDefault()
                event.dataTransfer.dropEffect = 'move'
                const rect = event.currentTarget.getBoundingClientRect()
                const half = event.clientY - rect.top < rect.height / 2 ? 'before' : 'after'
                if (over === null || over.id !== row.id || over.half !== half) setOver({ id: row.id, half })
              },
              onDrop: (event) => {
                event.preventDefault()
                event.stopPropagation()
                move(row.id, over !== null && over.id === row.id ? over.half : 'before')
              },
              onDragEnd: () => {
                setDragId(null)
                setOver(null)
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
