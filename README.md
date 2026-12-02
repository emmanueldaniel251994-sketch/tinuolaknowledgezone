# Tinuola Knowledge Zone (TKZ)

Official source for the responsive TKZ public landing page, an initiative associated with Tinuola International School.

**Live website:** https://tinuolaknowledge.vercel.app/

## Features

- Responsive landing page and navigation
- Eight individual proposed 12-week curriculum pages, linked from the Learning Paths section
- TKZ programme information and student registration link
- Enquiry form that opens WhatsApp with a prefilled message to the TKZ contact number
- Privacy policy, terms, sitemap, and robots.txt

## Run locally

Open `index.html` in a browser, or serve the repository root with a static HTTP server:

```bash
python3 -m http.server 8000
```

Visit http://localhost:8000.

## Hosting

This is a static site and needs no build step. On Vercel, set framework preset to **Other**, build command to blank, and output directory to `.` for the repository root. If connected to an existing project, check its root directory configuration before deploying.

## Website files

- `index.html` — landing page
- `courses/*.html` — eight individual 12-week curriculum pages
- `assets/css/courses.css` — responsive curriculum page styling
- `assets/css/styles.css` — styling
- `assets/js/main.js` — navigation and WhatsApp enquiry behaviour
- `privacy.html` and `terms.html` — informational pages
- `favicon.svg`, `robots.txt`, `sitemap.xml` — site assets and SEO

## Enquiries

The form opens WhatsApp with a draft message that the visitor must send manually. It does **not** save form data or automatically submit it to a backend. Avoid entering sensitive personal information.

## Content maintenance

Student registration is linked to the existing TKZ Google Form. The student programme notes that participating students must personally own a laptop. Public visitors can also send enquiries. Review school information and policies before updates.

## Curriculum pages

The eight course pages provide proposed 12-week syllabi, learning outcomes, practice tasks, capstone projects and suggested assessments. They do not announce active classes, enrolment periods, instructor assignments, pricing or certificates. Each Explore link on the homepage opens the corresponding course page.


## Learning Studio (self-guided preview)

- `learning-studio.html` — student-friendly self-guided course dashboard
- `assets/js/portal-data.js` — structured 12-week programme outlines (8 courses, 96 weeks)
- `assets/js/portal.js` — course selection, lesson guides, completion tracking and reset
- `assets/css/portal.css` — responsive dashboard styling

Progress is stored **only in the learner’s browser localStorage**. This prototype has **no authentication, official student enrolments, administrator access, coursework uploads, grading, certificate issuance or server database**. The practice checklist is self-reported, not a verified academic record. It must not be presented as a secure institutional LMS until backend authentication, safeguarding, privacy controls and administrative workflows are implemented.

## Self-learning lesson library (96 modules)

Every one of the eight programmes now contains twelve authored learning modules. Each includes topic-specific explanations, an illustrative worked example, a practical exercise, a take-home assignment, an objective multiple-choice self-check with feedback, and teaching notes for an instructor or facilitator.

The self-learning content is in `assets/js/materials/*.js`, loaded by `learning-studio.html` and displayed through `assets/js/portal.js`. The lessons are introductory foundation materials, **not** approved professional certifications or proof that a student has completed supervised training.

### Current limitations

- Weekly completion is learner-controlled and stored only on their device.
- Knowledge-check responses are not saved, graded by a teacher or transmitted to TKZ.
- Assignment text may be copied, but no assignment submission backend exists.
- Instructor notes are publicly viewable and are intended as teaching support rather than a private teacher dashboard.
- Further work is needed for deeper subject examples, instructor review, student safeguarding, authentication, server-side assessment and official certification.

## Expanded Python and software development course (JSS3–SS3)

The Coding & Software Development path has been expanded into a full beginner-oriented twelve-week course for secondary-school learners. The expanded material is kept in `assets/js/python-course-part1.js`, `python-course-part2.js`, and `python-course-part3.js`.

Each weekly lesson includes:
- Specific learning objectives and a glossary of explained technical terms.
- Multiple detailed teaching paragraphs using familiar school and community examples.
- Runnable Python code or clearly labelled pseudocode, with a line-by-line explanation and expected output.
- A numbered guided practical exercise with an expected result.
- A weekly assignment with explicit requirements and success criteria.
- Three age-appropriate multiple-choice knowledge checks, with correct answers and explanations revealed after submission.
- Instructor guidance and optional differentiation for JSS3 through SS3.

The Learning Studio automatically uses this expanded course for Coding & Software Development while preserving the existing materials for all other tracks. Tests and self-reported completion are **local practice**, not an official grade or verified course completion. The activities use fictional information; no genuine learner records should be entered into demonstrations.

To start, open `/learning-studio.html#coding-software-development`.


## Expanded self-learning curriculum: all eight tracks

All eight 12-week programmes are now accessible with detailed lesson notes and student-friendly explanations, including a glossary of four or more terms per week, worked demonstrations, numbered practical exercises, weekly assignment requirements, three self-check questions with feedback, and instructor guidance. The expanded lessons target JSS3–SS3 beginners and use safe fictional practice examples.

The original detailed Python course is in `assets/js/python-course-full.js`. The remaining 84 expanded weekly modules are in `assets/js/expanded-all-courses.js`, which contains seven authored subject packs and their module assembler. The course outlines and introductory materials remain in `assets/js/learning-catalog.js`. `assets/js/portal.js` renders the complete lessons for all eight tracks.

There are 96 full course modules and 288 practice knowledge-check questions. These checks explain answers after submission but do not maintain verified academic scores. Completion tracking is self-reported and local to the browser; student accounts, upload submissions, instructor grading and official certificates are not part of the current static site. Lesson materials are beginner foundations and should be reviewed and adapted by qualified instructors before formal use.


## Two-level data learning pathway

The homepage still displays eight main learning areas, but **Data Analysis & Data Science** now includes two 12-week self-learning levels (24 weeks of content). **Level 1 — Data Analysis Fundamentals** is designed for JSS3–SS3 beginners using Excel/Google Sheets, cleaning, descriptive statistics, percentages, charts and dashboards. It includes 12 complete detailed lessons and 36 self-check questions. **Level 2 — Introduction to Data Science** builds toward Python, Pandas and data-science thinking, and currently includes foundational review material before more advanced topics. Learners should normally begin with Level 1. The Learning Studio now lists nine course choices to represent these two levels separately.

Data Level 1 content: `assets/js/data-analysis-level1.js`. Pathway setup: `assets/js/data-levels-setup.js`. Public syllabus: `courses/data-analysis-fundamentals.html`. Existing progress stored for the original `data-science` course remains under the same identifier. No formal grade or accredited certificate is issued by the self-learning site.

## Personal TKZ learner accounts — backend setup required

A new **My TKZ Account** page at `/my-portal.html` provides a real Supabase Auth login flow, secure password reset, learner-specific course enrolment and authenticated progress records. **The login is intentionally disabled until a TKZ Supabase project is connected.** The static site does not create fake accounts or store passwords.

### Activate the backend safely

1. Connect the Supabase plugin/project to the TKZ organisation. This is a real external service and requires the owner's explicit connection.
2. Create a Supabase project and run `supabase/migrations/001_tkz_student_accounts.sql` in its SQL editor. Review the migration with the school's technical/privacy administrator first.
3. In Supabase Authentication settings, **disable unrestricted public signups**, turn on email verification where appropriate, configure email delivery and add `https://tinuolaknowledge.vercel.app/my-portal.html` to Auth redirect URLs.
4. Set up a documented safeguarding and guardian-permission procedure for minor learners. **Invite accounts only after appropriate permission.** Administrators should review and approve learner profiles in a privileged console; never rely on a learner's self-declaration for approval.
5. Edit `assets/js/account-config.js` to enter the Supabase **project URL** and **publishable / anon key**. These two values are designed for browser use. **Never paste a service_role key, database password, access token or other secret into website files or chat.**
6. Use Supabase's Auth admin dashboard to **invite** an individual learner by a permitted contact email. New accounts default to `pending`, with guardian approval **false**. After verification, a privileged admin can set `approval_status='approved'` and `guardian_approval_recorded=true`.
7. Test with two approved test learners using separate browsers: ensure they cannot read or update each other's profile, enrolments or progress. Verify password recovery and account suspension before admitting real learners.

### Roles and data security

- `tkz_profiles`: each user can read only their profile. Public users cannot change roles, approval state or guardian permission.
- `tkz_enrollments`: an approved learner can create and view only their own course enrolments.
- `tkz_progress`: an approved learner can read and update only their own week-completion flags for enrolled courses.
- Teacher and administrator workflows are **not** yet public website features. Account approvals are controlled through the privileged Supabase administrator environment, not by learner metadata.
- The dashboard's progress is **self-reported**, not validated assignments or certified results. The existing public Learning Studio retains browser-local progress; these two progress systems are not automatically migrated or synchronised.
- The school should review its privacy statement, data-retention schedule and parental/guardian consent process before onboarding minors.

### New files

- `my-portal.html` — secure learner login and personal dashboard
- `assets/js/account.js` — authenticated app logic
- `assets/js/account-config.js` — public client configuration; disabled until connected
- `assets/css/account.css` — mobile-friendly portal styling
- `supabase/migrations/001_tkz_student_accounts.sql` — least-privilege database schema and row-level security

## Learning Studio ↔ Private dashboard progress synchronisation

The public Learning Studio includes `assets/js/studio-cloud.js`, loaded after the project's public Supabase configuration and before `data-learning-app.js`. This bridge is **inactive while `account-config.js` has `enabled: false`**.

Once the school finishes secure invitation-only Auth configuration and authorises account activation:
- Visitors can still read lessons, practise, and mark progress locally without signing in.
- When an approved learner is signed in, the studio reads the learner's own course enrolments and week-completion rows through Supabase's authenticated client with RLS.
- For **enrolled courses**, completion marks and course resets are saved remotely before the interface reports success. Failed saves do not falsely mark the lesson completed.
- For other courses, public local-only practice remains available until the learner enrols via `/my-portal.html`.
- Remotely saved course records are not written into shared browser localStorage. This protects against unintentionally leaving a signed-in learner's cloud progress on a shared device.
- The private dashboard and Learning Studio use the same `tkz_progress` table; refresh the other page to see the latest changes.

**No student account has been created or validated using live sign-in yet**. Test separate adult learner accounts, reset flows, email delivery, invitation-only restrictions and guardian-approved activation before switching on authentication. Progress is self-reported, not verified coursework or certification.
