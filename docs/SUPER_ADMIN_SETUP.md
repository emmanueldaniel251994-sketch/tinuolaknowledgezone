# TKZ Super Administrator — Activation and School Handover

**Dashboard:** `https://tinuolaknowledge.vercel.app/admin.html`
**Supabase project:** `nvaczxclpoyjzjjqsldw`

## Implemented
- `tkz_private.is_admin()` checks the authenticated user's ID against an approved database role. It is in a non-exposed schema.
- Approved administrators can read the learner profile, enrolment and completion tables through owner/admin row-level policies.
- Administrators can update only the `approval_status` column of learner profiles, not names, account roles, guardian permissions or identities.
- A learner may be approved **only after** the school's separate verification process has recorded guardian permission in the protected database.
- Every approval/status change is logged by a private database trigger into `tkz_admin_reviews`.
- Browser-executable `SECURITY DEFINER` RPCs were removed after the security advisor flagged them. Supabase security check now returns no warning-or-higher findings.

## Initial authorised administrator (not yet assigned)

The Supabase project had **zero Auth users** when checked. A role cannot be assigned until an adult administrator's identity and school authorisation are verified.

1. School management designates the initial technical administrator in writing.
2. Supabase project owner configures invitation-only Auth, permitted site and redirect URLs, email delivery and recovery options using the Supabase dashboard. These authentication settings are **not** currently verified.
3. Owner invites the verified adult administrator through **Authentication → Users** using an approved email. Do not ask a learner to share passwords or invitation links.
4. After the invited person accepts and confirms control of their account, identify the correct UUID in Supabase Auth. Verify it against the approved school identity *outside this public website*.
5. The Supabase project owner, using the SQL editor as a privileged operator, can run the following statement only after those checks (replace the placeholder with the verified UUID):

```sql
update public.tkz_profiles
set role = 'admin', approval_status = 'approved'
where id = '<verified-authorised-adult-uuid>'
  and role = 'learner';
```

6. Confirm precisely one intended adult received the role, then use a normal authenticated session to test that `/admin.html` opens and learner sessions cannot access its data.
7. Review and document a backup administrator, emergency suspension and account-recovery process before inviting real students.
8. Following successful separate two-adult-account privacy testing and guardian consent arrangements, enable student access by changing `enabled: false` to `enabled: true` in `assets/js/account-config.js` and deploying a tested preview.

## Learner permission checks

The dashboard **cannot create guardian consent**. A designated school officer must verify consent and record it through a privileged, auditable school procedure. The learner must remain pending until this is completed. Approving in the admin page changes only approval status, and the database blocks approval if consent is not recorded.

Student emails, identities and grades must not be shared in GitHub issues, commits or public chat. The dashboard currently displays internal account IDs and generic profile display names; the school should use the restricted Supabase Auth dashboard to match verified identities.

## Important limitations

- Not yet a live admin account: zero users were present when checked.
- No live Auth invitation, password recovery or cross-user isolation tests have been performed.
- The student and admin UI are **deliberately disabled** until Auth settings and permissions are verified.
- No instructor grading or certificates are implemented.
- This is a restricted administrative interface, not a substitute for safeguarding policies, school consent records or a formal data protection review.
