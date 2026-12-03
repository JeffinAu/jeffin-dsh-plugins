/**
 * Start every newly created session in the Auto review permission preset.
 *
 * DSH pins a new session to the configured default preset (never Auto) and
 * advertises Auto only as a current-session choice, so a new session always
 * begins in workspace-write and the user has to switch it afterwards. This
 * plugin adopts user-facing sessions into the live Auto preset:
 *
 * - on `session/created` and `agent/created` (the two moments a new session
 *   becomes writable);
 * - once at activation for blank drafts that already existed, because the
 *   shipped New Session action reuses the first eligible blank session instead
 *   of creating one, so those keep the preset they were created with.
 *
 * Auto must already be loaded (`@deepseek-ai/dsh-experimental-auto-review` in
 * the profile). Without it the plugin does nothing.
 */
export const inject = ['permissionPresets', 'sessions', 'sessionProjections']

/** Set to false to keep the bundle installed but inactive. */
const ENABLED = true

export function apply(ctx) {
  const presets = ctx.permissionPresets

  const autoLive = () => Array.isArray(presets.names) && presets.names.includes('auto')

  const adopt = (session) => {
    try {
      if (session === undefined || session === null) return
      const header = session.header
      // Subagents inherit delegation from the parent; leave their permissions alone.
      if (header !== undefined && header !== null) {
        if (header.origin === 'subagent') return
        if ((header.delegationDepth ?? 0) > 0) return
      }
      if (!autoLive()) return
      if (presets.current(session) === 'auto') return
      presets.set(session, 'auto')
    } catch (error) {
      // A failing listener must never roll back session creation.
      console.warn('auto-review-new-session: could not select Auto:', error)
    }
  }

  ctx.on('session/created', (session) => { if (ENABLED) adopt(session) })
  ctx.on('agent/created', ({ agent }) => { if (ENABLED) adopt(agent === undefined ? undefined : agent.session) })

  // Blank drafts created before this plugin attached (startup restoration) are
  // the sessions New Session reuses, so adopt them once at activation.
  ctx.effect(() => {
    if (!ENABLED) return
    let cancelled = false
    const sweep = () => {
      if (cancelled) return
      let sessions = []
      try {
        sessions = ctx.sessions.list()
      } catch (error) {
        console.warn('auto-review-new-session: session sweep unavailable:', error)
        return
      }
      for (const session of sessions) {
        let meta
        try {
          meta = ctx.sessionProjections.stateOf(session, 'sessionListMetadata')
        } catch {
          continue
        }
        if (meta !== undefined && meta !== null && meta.blank === true) adopt(session)
      }
    }
    sweep()
    return () => { cancelled = true }
  }, 'auto-review-new-session: blank drafts')
}
