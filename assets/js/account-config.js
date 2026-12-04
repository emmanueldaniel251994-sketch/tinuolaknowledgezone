/* TKZ public Supabase project configuration. No server/secret keys.
 * Student login remains locked until Auth is configured and access tests pass. */
window.TKZ_ACCOUNT_CONFIG = Object.freeze({
  url: "https://nvaczxclpoyjzjjqsldw.supabase.co",
  publishableKey: "sb_publishable_jmncMxgdS1gvKc8MddTEUg_zXeain_s",
  enabled: true, // Invited learner sign-in only; approvals and guardian permission remain database-enforced.
  adminEnabled: false // Super Administrator portal paused; existing database role is preserved.
});
