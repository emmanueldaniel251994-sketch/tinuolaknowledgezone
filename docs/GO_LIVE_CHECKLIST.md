# TKZ controlled launch and administrator activation runbook

Status: **NOT AUTHORISED FOR PUBLIC ACCOUNT ACTIVATION**. This runbook records verification steps; it is not management approval.

## Verified technical baseline (2026-12-02 UTC)

- Supabase project `Tinuola Knowledge Zone` (`nvaczxclpoyjzjjqsldw`) is ACTIVE_HEALTHY.
- Live public tables `tkz_profiles`, `tkz_enrollments`, `tkz_progress`, and `tkz_admin_reviews` have row-level security enabled.
- Row policies for ownership, approved learner activity, and administration are installed.
- Counts observed: **0** Auth users, **0** approved admin profiles, **0** learner profiles, **0** administrator review records.
- Security advisors reported no findings at the time checked. This does **not** certify the system secure or complete.
- `assets/js/account-config.js` intentionally sets `enabled: false`. Do not change it until all go-live checks pass.
- Vercel project `tinuolaknowledge` has a READY preview deployment; production-alias reachability and actual endpoint behaviour still require independent testing.

## 1. School governance sign-off (mandatory)

- [ ] School proprietor or designated authorised officer names an adult as the initial TKZ Super Administrator.
- [ ] Independently verify their identity and access to a school-approved email account. Do **not** post personal identity documents, passwords, temporary codes, service-role keys or access tokens in GitHub or chat.
- [ ] Record who approves invitations, who reviews guardian permission, and who can suspend accounts.
- [ ] Approve privacy notice, purpose limitation, retention, safeguarding and guardian-authorisation procedures for minors.
- [ ] Set an administrator offboarding and incident-response procedure.

## 2. Supabase Authentication settings (manual checks required)

In the project Authentication console:

- [ ] Turn off unrestricted public sign-ups; use invitations administered by authorised staff.
- [ ] Verify the site's URL and allow-list ONLY the intended HTTPS login/recovery redirects, including the confirmed production `/my-portal.html` path.
- [ ] Verify email delivery, confirmation and password-reset flows; use strong credentials and MFA for administrative service access.
- [ ] Confirm every invited learner remains `pending` and `guardian_approval_recorded = false` by default.
- [ ] Confirm an adult operator can recover or suspend an account without relying on an unprotected public interface.

## 3. First administrator: controlled activation

Only after school sign-off, the authorised operator should:

1. Invite the verified adult administrator through the project's Authentication > Users console and have them complete the private invitation/password setup.
2. Find their **exact Auth user UUID** in the private console. Check identity and email directly; never guess a UUID.
3. Using the privileged SQL Editor or a secured administrator service (not frontend JavaScript), confirm the matching `tkz_profiles` row belongs to that UUID, then assign `role='admin'` and `approval_status='approved'` only with documented authorisation.
4. Confirm audit and administrator-access queries, and make sure unauthorised learners cannot self-assign roles.
5. Avoid granting privileged login until the site and database security tests below pass.

This runbook intentionally contains no executable role-elevation SQL tied to a person. All privileged actions require an independently verified authorised operator.

## 4. Security acceptance tests (use fictional accounts / approved adult testers)

- [ ] Anonymous visitor cannot read any learner profiles, course enrolments, progress or reviews.
- [ ] Learner A cannot read or modify Learner B's records (including attempts with guessed UUIDs).
- [ ] Learners cannot change `role`, `approval_status` or `guardian_approval_recorded`.
- [ ] Pending, suspended and unverified-guardian learners cannot create enrolments or progress.
- [ ] Approved learner can enrol in a permitted course and update only their own enrolled weeks.
- [ ] Only an authorised approved admin can see the management dashboard; role checks are enforced by the database, not merely by hidden buttons.
- [ ] Admin status changes are constrained, attributable and audit logged.
- [ ] Check that suspended users lose access to protected operations after suspension, including when an existing browser session remains open.
- [ ] Password reset, invitation expiry, sign-out and session renewal work.
- [ ] Test school content and account views on mobile and desktop; ensure sensitive data is not left on shared devices.

## 5. Deployment acceptance

- [ ] Verify that Vercel production points at the intended `emmanueldaniel251994-sketch/tinuolaknowledgezone` repository, correct branch and root output. A READY preview deployment alone is insufficient.
- [ ] Verify `/`, `/learning-studio.html`, `/my-portal.html` and `/admin.html` resolve on the **production** domain.
- [ ] Check HTTPS, server errors, missing JS assets, browser console errors and Auth redirects in a private session.
- [ ] Verify `assets/js/account-config.js` contains **only** the public project URL and publishable key; never bundle service secrets.
- [ ] Keep `enabled: false` until management sign-off **and** all security tests are recorded as passed. Then test with limited adult pilot accounts before any minors are invited.
- [ ] Record rollback procedure and who has deployment authority.

## Current hold

**Do not create genuine learner accounts, grant Super Administrator privileges, or enable production sign-in solely because the database exists.** School authorisation, Auth configuration and independent access testing remain unverified.
