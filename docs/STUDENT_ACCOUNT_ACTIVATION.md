# TKZ Student Account Activation Checklist

**Current status:** Supabase project `nvaczxclpoyjzjjqsldw` has a deployed database, row-level security, and restricted table grants. The public portal deliberately has `enabled: false`; do not enable real student sign-ins until the steps below pass.

## 1. Auth settings (requires a Supabase Dashboard administrator)

Open [TKZ Supabase Authentication](https://supabase.com/dashboard/project/nvaczxclpoyjzjjqsldw/auth/users) and review the current Authentication configuration.

- In Authentication → Providers → Email (location/label may change), **disable public user signup**; allow only administrator invitations for now.
- Review email confirmation requirements, invitation links, password policy, and email delivery provider. A usable SMTP sender is strongly recommended for production.
- In Authentication → URL Configuration, set the site URL to `https://tinuolaknowledge.vercel.app` and allow the redirect `https://tinuolaknowledge.vercel.app/my-portal.html`.
- Restrict other redirect destinations. Confirm invite and password-recovery flows with **adult-only fictional test accounts** before any minor is onboarded.
- Establish a written procedure for parent/guardian permission as applicable, identity verification, data retention/deletion and password recovery. A self-checked box on the website is not enough to evidence approval.
- Decide who may issue invitations and who may approve student profiles; keep privileged Supabase access to a small number of designated adults.

These authentication settings **are not configured or verified by the database SQL migration**. They must be reviewed independently in the Auth dashboard.

## 2. Database already deployed

- `public.tkz_profiles`: one row per Auth user; default role `learner`, state `pending`, guardian flag `false`; readable only by its owner.
- `public.tkz_enrollments`: owners can read their own enrollments; insert requires approved learner and recorded guardian approval.
- `public.tkz_progress`: owners can read and upsert only progress for enrolled courses; insert/update requires approved learner and recorded guardian approval.
- Security-definer profile creation trigger is isolated in private schema `tkz_private` and has no public EXECUTE permission.
- Migration `001_tkz_student_accounts.sql` plus `002_learner_least_privilege.sql` are the repository sources of truth. Both have been executed in the project.
- A Supabase security scan returned zero warning-or-higher issues after applying the grants. That does **not** replace independent user-isolation testing.

## 3. Restricted test procedure

1. Invite **two test accounts belonging to authorised adults**, each with distinct permitted email addresses.
2. Confirm that the invitation link returns to the TKZ portal and password setup can be completed.
3. Confirm each account starts as `pending` and cannot enrol in courses or update progress.
4. After test approvals have been explicitly recorded by the designated admin, approve each test profile through a privileged admin operation (never via public site):
   `update public.tkz_profiles set approval_status='approved', guardian_approval_recorded=true where id='<verified-test-user-uuid>';`
5. Enrol both test accounts in different courses, save progress and verify each can read **only their own** enrolments and progress.
6. Attempt cross-user reads and updates using authenticated API calls. Both should fail or return no rows. In particular, attempts to change `tkz_profiles.role`, `approval_status` or `guardian_approval_recorded` from a learner session must fail.
7. Suspend one test profile. It should lose enrolment/progress write access. Also test logout, session expiry, password reset and wrong-password behaviour.
8. Inspect browser developer tools to confirm **no service-role/secret key** is shipped to the frontend.

Do not replace these tests with a database superuser query: the superuser bypasses RLS and does not replicate a real student's session.

## 4. Go-live check

Only when the above is verified, change `enabled: false` to `enabled: true` in `assets/js/account-config.js`, deploy a preview, test a normal sign-in and then promote production. The URL and project publishable key may be public; **never** publish a service-role key, database password or other privileged credential.

**Current limitation:** The login dashboard has self-reported progress; the public lesson reader retains separate browser-local completion. These two progress views do not currently synchronise. There is no teacher assessment or certificate functionality.
