/**
 * Start every newly created session in the Auto review permission preset.
 *
 * DSH pins a new session to the configured default preset (never Auto) and
 * advertises Auto only as a current-session choice, so a new session always
 * begins in workspace-write and the user has to switch it afterwards. This
 * plugin listens for session creation and selects the live Auto preset for
 * user-facing sessions before the first prompt.
 *
 * Auto must already be loaded (`@deepseek-ai/dsh-experimental-auto-review` in
 * the profile). Without it the plugin does nothing.
 */
export const inject = ['permissionPresets']

/** Set to false to keep the bundle installed but inactive. */
const ENABLED = true

export function apply(ctx) {
  const presets = ctx.permissionPresets

  ctx.on('session/created', (session) => {
    if (!ENABLED) return
    try {
      const header = session === undefined || session === null ? undefined : session.header
      // Subagents inherit delegation from the parent; leave their permissions alone.
      if (header !== undefined && header !== null) {
        if (header.origin === 'subagent') return
        if ((header.delegationDepth ?? 0) > 0) return
      }
      const names = Array.isArray(presets.names) ? presets.names : []
      if (!names.includes('auto')) return
      if (presets.current(session) === 'auto') return
      presets.set(session, 'auto')
    } catch (error) {
      // A failing listener must never roll back session creation.
      globalThis.console?.warn?.('auto-review-new-session: could not select Auto:', error)
    }
  })
}
