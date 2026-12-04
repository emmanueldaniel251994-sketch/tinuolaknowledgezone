/* TKZ public Supabase project configuration. No server/secret keys.
 * Student and administrator login interfaces are enabled; approvals and guardian safeguards remain database-enforced. */
window.TKZ_ACCOUNT_CONFIG = Object.freeze({
  url: "https://nvaczxclpoyjzjjqsldw.supabase.co",
  publishableKey: "sb_publishable_jmncMxgdS1gvKc8MddTEUg_zXeain_s",
  enabled: true, // Invited learner sign-in only; approvals and guardian permission remain database-enforced.
  adminEnabled: true, // Approved administrator sign-in restored; role checked against protected database.
  staffEnabled: true // Instructor login requires approved instructor profile; no staff self-registration.
});
