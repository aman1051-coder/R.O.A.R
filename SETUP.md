# Going live: logins, the database and the member portal

The website works without a database. Until you connect one:
- the interest form saves to **Netlify Forms**;
- the Founders' console (`/council/`) and the member portal (`/portal/`) run in **demo mode**, and anything you do there stays in your own browser.

To give the nine founders real logins and shared data, connect a free **Supabase** project. It takes about 20 minutes, done once by one founder.

## 1. Create the project

1. Sign up at https://supabase.com and click **New project**.
2. Name it `roar`. Choose the **Mumbai (ap-south-1)** region, and save the database password somewhere safe.

## 2. Create the tables and security rules

1. Open [`supabase/schema.sql`](supabase/schema.sql) in a text editor.
2. Check the **FOUNDERS** block near the bottom. It lists the nine founders with their usernames and Founder IDs (FC-01 to FC-09). Change a username there if a founder prefers a different one.
3. In Supabase, go to **SQL Editor → New query**, paste the whole file, and click **Run**. You should see "Success".

This creates the launch tracker with the roadmap tasks, both founders' meetings, the member portal, private storage for members' documents, and the security rules. The rules mean:
- only the nine founders can read or change anything in the console;
- a member can see and edit only their own application, and can't change their own verification, payment or voting fields;
- members' ID cards and certificates are private: only the member and the founders can open them;
- ballots are secret: the database stores *who voted* and *how people voted* in separate tables with no link between them, so nobody can see an individual's vote, including the founders;
- the public can only *submit* the interest and contact forms, and read published content.

## 3. Sign-up settings

Go to **Authentication → Sign In / Providers**:
- Keep **Email** turned on.
- Keep **"Allow new users to sign up"** turned on, because members create their own accounts in the portal.
- Keep **"Confirm email"** turned on, so every account has a working email.

Anyone can create an account, but an account on its own can do nothing: only people on the founders list can use the console, and a member's access is limited to their own application.

## 4. Set the website address

Go to **Authentication → URL Configuration**:
- **Site URL:** `https://YOUR-SITE.netlify.app/portal/`
- **Redirect URLs:** add both `https://YOUR-SITE.netlify.app/portal/` and `https://YOUR-SITE.netlify.app/council/`, plus the same two on your own domain later.

## 5. The nine founder logins

Nothing to do here: running `schema.sql` in step 2 creates a login for each of the nine founders, with a random password nobody knows. Founders sign in to the console with a **username** (or their Founder ID) and claim their account by choosing their own password the first time. Only these nine accounts can open the console.

| Founder ID | Founder | Username |
|---|---|---|
| FC-01 | Dr. Akash Bellige | `akash.bellige` |
| FC-02 | Dr. Aman Gupta | `aman.gupta` |
| FC-03 | Dr. Kratika Bhatia | `kratika.bhatia` |
| FC-04 | Dr. Shriya Dhingra | `shriya.dhingra` |
| FC-05 | Dr. Deepika Sharma | `deepika.sharma` |
| FC-06 | Dr. Arshida P | `arshida.p` |
| FC-07 | Dr. Arsheya Gupta | `arsheya.gupta` |
| FC-08 | Dr. Honey Sharma | `honey.sharma` |
| FC-09 | Dr. Abhishek Bhadri | `abhishek.bhadri` |

**First sign-in:** each founder opens the normal sign-in page (`/portal/`), enters their username, chooses a password of at least 10 characters, and is signed in. From then on that username asks for their password. All nine founders have chosen theirs.

**Forgotten or compromised passwords:** only the **Chairman** can help. On the console's **Founders** page, open the founder and choose either:
- **Reset:** the old password stops working and the console shows an 8-character **setup code** (for example `K7QM-3XPA`). Send it to the founder privately (phone or WhatsApp). At their next sign-in they enter the code and choose a new password. The code works once, lasts 3 days and stops after 5 wrong tries (schema PART 25). Without the code nobody can choose the password, so knowing a username is no longer enough; or
- **Set a new password**, then pass it on by phone.

To give this power to someone else later, change `can_reset_passwords` for that founder in Supabase (**Table Editor → founders**).

**Everyone else** (residents, members, mentors) creates their own account in the member portal at `/portal/`. Those accounts can use the members' area (Education, Careers, Welfare and their membership) but can never open the console.

## 6. Connect the website

1. Go to **Project Settings → API** and copy the **Project URL** and the **anon public** key.
2. Paste both into [`website/js/config.js`](website/js/config.js).
3. Redeploy the `website` folder to Netlify (drag it onto **Deploys** again).

Never paste the `service_role` key anywhere in the website. Only the anon key belongs there.

## 7. Open membership applications (after registration)

The portal accepts sign-ups from day one, but applications stay **closed** until an admin founder opens them. Do this only once ROAR is registered and has a bank account:
1. In the console, go to **Members** and click **Open applications**.
2. Applicants fill in a four-step form and upload their PG college ID card and allotment letter or degree certificate.
3. Any founder opens **Members & approvals** in the console, checks the documents on the applicant's card and clicks **Approve** or **Refuse**, within 30 days. A refusal must give reasons, and the applicant can appeal.
4. On approval the member gets a member number (ROAR-0001, ROAR-0002…) and a digital membership card, and the whole members' area opens. A welcome email goes out automatically (see "Automatic emails"); the console also prepares a WhatsApp message.
5. **Payment is manual for now.** The Treasurer emails bank details, and records the payment reference (and "paid until" date for annual members) in **Members**. An online payment gateway such as Razorpay can be added once the bank account is open.

## One login for the whole site

Everyone has a single account for the whole website. A founder signs in on the same page as members (`/portal/`) with their **username or Founder ID** (for example `FC-02`). The Founders' console has no sign-in page of its own: visitors and members who open `/council/` are sent to the normal sign-in page or My ROAR, and the links to it appear only once a founder has signed in. The first time, they choose their own password there. After that they stay signed in everywhere:
- the console;
- the members' area (Education, Careers, Welfare and their membership);
- ROAR Community.

Once signed in, every page shows an account button (their photo or initials) in the header, with links to the members' area, Community, their profile, the Founders' console (founders only) and **Sign out**. Signing out anywhere signs out everywhere. Members sign in with their email address as before.

## Renaming a founder

Change a founder's username or name on the console's **Founders** page. Their login moves to the new username automatically, together with their votes and the records they created. If they hadn't chosen a password yet, they still can.
- Usernames are not case-sensitive, so `Arshida.P` and `arshida.p` both work.
- Founder IDs (`FC-06`) always work for signing in.
- The About page reads names and roles from the database, so a change shows on the website straight away.

Schema PART 14 does this.

## Founders' photos
- **Uploading a photo for a founder** (console → Founders' Council → **Upload photo** on their row): any founder can do this for any founder. It appears on the About page straight away, and becomes their Community picture until they choose their own. Phone photos, including iPhone HEIC pictures where the browser can open them, are cropped square and shrunk first (schema PART 24).

When a founder uploads a profile picture to ROAR Community, it replaces their initials wherever the founders are listed: the About page's Founders' Council section, and the console's sidebar and Founders page. Schema PART 13 makes **only founders' current profile pictures** readable on the public site; every other Community photo stays private.

## The logo

The logo files are in `website/assets/logo/`:
- `roar-logo.svg`: the full logo with the name, for light backgrounds;
- `roar-logo-white.svg` and `roar-logo-on-navy.svg`: versions for dark backgrounds;
- `roar-wordmark.svg`: just the ROAR wordmark;
- `roar-mark.svg`: the gantry O on its own;
- `website/favicon.svg`: the app and browser icon.

The O is a linac gantry, with five weighted treatment beams converging on the isocentre. To change the shapes, edit and run `tools/make_logo.py`.

## How the site is organised

Like ESTRO, ASTRO and the Royal College of Radiologists, the public site has seven areas, each with a dropdown:
- **About:** who we are, governance, leadership, partnerships, news and contact.
- **Membership:** why join, who can join, fees, how to join, the FAQ and My ROAR.
- **Education:** programmes, the events calendar, the learning library, CME and certificates, and checking a certificate.
- **Careers:** jobs and fellowships, mentorship, career help and job alerts.
- **Welfare:** the Member Welfare Charter, support desks and the national survey.
- **Research:** the Research Collective and its open projects.
- **Community.**

The menu lives in `website/js/layout.js` (the `NAV` list).

## My ROAR (the members' hub)

Signing in opens My ROAR. The main menu then changes to five places (six for founders). On a computer it is a column on the left; on a phone it is the second row of the header.
- **Home:** Messages and Notifications, today's study session, a **Getting started** list for new accounts, new Community posts, the case of the week, new openings, deadlines and the member's own record.
- **Community:** the feed, Explore, groups, ask an expert, the directory and saved posts.
- **Learn:** notes, questions, sessions and CME, recordings, and tools (EQD2, dose constraints, guidelines).
- **Careers:** fellowships, openings, applications, mentorship and research.
- **Support:** raise a concern, peer listeners and the monthly check-in.
- **Founders' Council:** the console. Only signed-in founders see it.

Membership, profile and settings are under the photo at the top right. The menu is the `MEMBER_NAV` list in `website/js/layout.js`; add new member pages there.

**The console** has its pages under six headings, with a "Find a page" box above them. It opens on what is waiting: **For you** (votes, signatures) and **For any founder** (applications, messages, reports). The list is `GROUPS` in `website/council/council.js`.

## How the site looks (December 2026)

- **Font:** IBM Plex Sans everywhere; the home page hero and the certificate keep Fraunces. To try Inter, change `--font` in `website/styles.css` and the Google Fonts link in each page.
- **Buttons are pills; labels are square.** Navy is for buttons, blue for links, and coral for today, progress and the logo.
- The styles shared by every page are in `website/ui.css`.
- **The moving parts (31 December 2026)** are in `website/portal/flow.js` and `website/portal/flow.css`, loaded only in My ROAR:
  - Home: one panel with today's reading and the last seven days as a curve. A note counts as ten questions for the height of the curve; the words show the real numbers.
  - Send, Reply and Post buttons fold into a paper plane. If sending fails, the button says Retry and the text stays in the box.
  - New messages and notifications land at the bottom right as a card; a message can be answered on the card.
  - The member directory opens as a wall of faces, with a List view beside it. Each member's card and the membership card (turn it over for the details and the check code) are there too.
  - **Notify me** on a Community post tells the member about every new reply. It uses the `post_follows` table (schema PART 38).
- **Home page opening:** beams of particles meet and settle into the dose wash. It is in `website/js/hero-shader.js`.
- People whose device is set to reduce motion see all of this without movement.
- **Home page for members (1 January 2027):** the picture behind the greeting is drawn in `website/portal/sky.js`. The sun is a dose distribution and the ridge is a proton depth dose. It follows the time of day, or a member can keep one scene (Change background and list, under Today). The coral line on the ridge climbs as the day's list is done.
- **Today, the member's own list:** `website/portal/today.js`, kept in the `day_tasks` table (schema PART 43). Only the member can read their rows. Up to 40 tasks a day; finished ones drop off the next day and unfinished ones move on. Tasks more than 90 days old are removed.
- **Profiles:** the cover at the top of a member's profile is drawn from their username (`cover` in `sky.js`), so each member has their own shape and colours. Founders' covers are navy. Members can change the colour and the number of beams, or use a photo (Change cover, on their own profile). The choice is kept in `profiles.cover` and photos in the private `community` store (schema PART 44).
- **Getting started** on the members' home page stays hidden on every device once a member hides it. This is kept on their sign-in account as `start_hidden`.
- **Members' area on phones:** `website/portal/phone.js` and `phone.css`, for screens up to 720 px wide. One bar at the bottom of every members' page (Home, Community, plus, Learn, Careers, You), one Back button that leads to where the page was opened from, and a search that finds pages, notes and members. Applicants, signed-out visitors, the public pages and the Founders' console don't use it.
- **Going back to the old look:** the site as it was just before the 1 January changes is kept on GitHub as the tag `backup-ui-2027-01-01` and the branch `backup/ui-2027-01-01`. (Before that: `backup-ui-2026-12-31` and `backup-ui-2026-12-30`.) From the ROAR folder, on `main`:

  ```
  git rm -r -q website
  git checkout backup-ui-2027-01-01 -- website
  git commit -m "Go back to the previous design"
  git push
  ```

  Members' data is not touched. Anything changed on the website after that date is undone too.

When the site is published, `tools/preload.py` adds a list of each page's scripts to the top of that page, so they download together. The pages in this repository don't have the list, and nothing needs doing when a script is added.

## ROAR Academy (members only)

My ROAR → **Academy** brings together the education parts of the Beacon Oncology project (`IDEAS/constraint-compass`):
- **Study library:** 342 teaching notes in radiobiology, radiophysics, clinical radiation oncology, chemotherapy, cancer biology and biostatistics. Each note has a revision card, the full text, self-test questions, cautions and sources. Members mark notes read, to revise or known, save notes and keep a private memo on each.
- **Search:** across notes and questions.
- **Practice:** 2,219 questions: random, the ones you missed, new ones, or those **due for review**. A missed question comes back the next day; one answered correctly comes back after 2, 4, 8 days and so on (at most 60).
- **Mock theory paper:** 5 or 10 long-answer questions against the clock (30 minutes to 3 hours), like an MD/DNB theory paper. The member marks each answer out of 10 against the model answer. Only the marks are saved; the written answers stay in the browser.
- **Exam plan:** the member sets the exam and its date and a daily goal. The Academy works out how many notes a day are needed (keeping the last two weeks for revision) and lists what to read next.
- **Streaks and a 16-week activity calendar** on the Academy home page.
- **Tools:** the **EQD2/BED and treatment-gap calculator**, the **dose-constraint finder** (637 cited limits) and **site-wise treatment guidelines** (17 sites).

**Who sees it:** approved members and founders only. Schema PART 21 enforces this in the storage rules, not only on the page; signed-in accounts that are not approved can't read any Academy file.

Visitors who are not signed in get a **question of the day** on the Education page (`learn.html#academy`), from 40 preview questions in `website/assets/academy-taster.json`, and a list of what members get.

**Private:** the content is not on the public website. It lives in the private Supabase storage bucket `academy`. Each member's progress, streaks, saved notes, exam plan and mock marks are visible only to them (schema PARTs 16 and 17).

**Updating the content:**
1. On the computer with both projects, run:
   `..\IDEAS\constraint-compass\.venv\Scripts\python.exe tools\build_academy.py`
   This writes `academy-build/` (the full content plus a `preview/` folder) and a local copy for demo mode; neither is pushed to GitHub. It also refreshes `website/assets/academy-taster.json`, which is public: commit and push it.
2. In the Founders' console → **ROAR Academy**, choose the `academy-build` folder to upload it.

**Figures:** by the Founders' Council's decision (December 2026), the notes show Beacon's figures to approved members and founders only, each captioned with its source (book or handout). They are in the private bucket under `figures/` and load as short-lived links; tapping one enlarges it. Uploading the `academy-build` folder includes them (about 1,400 images, 145 MB); the uploader skips files already there, so later uploads are quick. **If a publisher asks for a figure to be removed:** delete it (or the whole `figures/` folder) in Supabase → Storage → academy. The note then says the figure isn't available, and nothing else breaks.

**Left out on purpose, because they are copyrighted:**
- the AJCC staging tables;
- every book, journal and contouring-atlas PDF.

Tools that need Beacon's server (DVH reading, DICOM, the CT/MRI viewers, NTCP) are not part of the Academy.

## Membership certificate

Every approved member can open a printable membership certificate from **My ROAR → Membership**. It shows their name, category, member number, the date they joined and how long the membership runs.
- **Certificate number:** for example `ROAR-M0001-3F9A2C`. The last part is a check code, so nobody can look up members by guessing member numbers.
- **Checking a certificate:** anyone can check one at `/certificate.html`, the same page that checks attendance certificates. It says whether the membership is current.
- **Setting it up:** schema PART 18.

## Quarterly ROAR digest

Approved members get a digest of ROAR's work by email every three months, on 1 January, 1 April, 1 July and 1 October.
- **Reminder:** from one month before each date, the console's Overview and the founders' My ROAR home remind the Founders' Council to prepare it. Founders' sign-in addresses can't receive email, so the reminder is on screen.
- **Writing it:** console → **Quarterly digest**. "Fill in suggested content" drafts it from the last three months' news, ROAR sessions, upcoming events, open positions, research projects and new members. Add a note from the Council, save, mark it ready, then **Send to members**.
- **Sending:** this puts one email per member in the email outbox. They go out once the email service is switched on (see Email notifications).
- **After sending:** a sent digest can't be changed. Members can read past digests on their My ROAR home, and can turn the email off in **Settings**.
- **Changing the dates:** edit `DIGEST_MONTHS` in `website/js/rules.js`.
- **Setting it up:** schema PART 18.

## Mentorship

1. Members offer to mentor in My ROAR → Careers → Mentorship. They choose the areas they cover, what they help with and how many mentees they take.
2. A founder approves each mentor on the console's **Mentors** page before they are listed. Mentors can pause themselves at any time.
3. Members browse mentors and send a request. Up to 3 requests can wait for an answer at a time.
4. When the mentor accepts, both see each other's email address.

## CME and certificates

1. On the console's **Sessions & CME** page, give a ROAR session its CME hours and a check-in code.
2. Show the code at the end of the session.
3. Members enter the code in My ROAR → Learn → Sessions and CME and get a numbered certificate (for example `ROAR-2026-1A2B3C4D`).
4. The member can print the certificate or save it as a PDF. Anyone can check it is genuine at `/certificate.html`; the check shows the name, session and date, but no account details.
5. Close check-in when you're done. If someone couldn't check in, record their attendance by their email address.

Members can also log other learning (conferences, courses, webinars) in their CME log and download it as a CSV.

## Research Collective

Add projects on the console's **Research projects** page. Published projects appear on `/research.html`, where signed-in members can express interest; the console lists who is interested in each project.

## Sign-up and password emails (needed before launch)

Supabase's built-in mailer is for testing only: it sends about two emails an hour for the whole project. After that, sign-ups and password resets fail with "email rate limit exceeded". ROAR therefore sends them from its own GoDaddy mailbox, `noreply@roarin.org` (Professional Email, about 500 emails a day):
1. In Supabase, go to **Authentication → Emails → SMTP Settings** and turn on custom SMTP: sender `noreply@roarin.org`, name `ROAR`, host `smtpout.secureserver.net`, port `465`, username `noreply@roarin.org`, password = the mailbox password. Never put the password in the site or in this repository.
2. In **Authentication → Rate Limits**, set the hourly email limit (Supabase starts custom SMTP at 30 an hour).
3. Test with one new sign-up and one password reset. Keep **"Confirm email"** on.

If the mailbox password is changed at GoDaddy, change it in Supabase too, or sign-ups and password resets stop working. The mail records at GoDaddy (MX, SPF, DMARC) must stay as they are.

## Automatic emails (schema PART 35)

ROAR sends its own emails from the same GoDaddy mailbox, `noreply@roarin.org`: the welcome email when a membership is approved, job alerts, mentorship messages, session and conference reminders, emails to members and the quarterly digest. The function `send-email` is deployed and is woken by the database the moment an email is queued; a job every ten minutes sends anything left.

**The one step to switch it on:** Supabase → **Edge Functions → Secrets** → add `SMTP_PASS` with the mailbox password. Then open the console → **Email outbox** → **Check now**, and send a test email to a Gmail address. Until then emails wait in the outbox. If the mailbox password changes, change it here and in the SMTP settings above.

- **Welcome email:** one for members, one for Mentors. Edit the wording or switch either off in **Email outbox**. Each person gets it once; "Send it again" is in the member's record. A refusal is not emailed automatically.
- **Links:** `[Watch the talk](https://youtu.be/…)` becomes a hyperlink in emails and on the site. "Add a link or YouTube video" under the text boxes in the console writes it for you.
- **Limits:** the mailbox allows 500 emails a day and also carries sign-up and password emails, so alerts and digests stop at 300 a day and welcome emails at 400; the rest go the next day.
- Founders' sign-in addresses (`@founders.roar.invalid`) can't receive email, so founders get on-site notifications only.

**Staying out of spam** (checked 30 December 2026, following the SPF, DKIM and DMARC checklist):
- SPF: one record, `v=spf1 include:secureserver.net -all`. It covers GoDaddy only. A second sending service must be added to this same record, never as a second one.
- DKIM: GoDaddy's two 2048-bit keys are published (`secureserver1` and `secureserver2`).
- DMARC: `p=quarantine`, so mail that fails is sent to spam. Keep it. Reports go to GoDaddy; to read them yourself, change `rua` to a mailbox someone checks.
- After any change, send a test to Gmail, open "Show original" and check that SPF, DKIM and DMARC all say PASS.
- Write to people who expect it, and remove addresses that bounce (they show as "failed" in Email outbox).

## Online CME sessions (schema PART 35)

Console → **Sessions & CME** → **Schedule online session**. Paste the joining link from Zoom, Google Meet or YouTube Live.
- The date, time and platform are public. The link and passcode are private: approved members get a Join button in My ROAR → Learn → Sessions and CME → Events from 15 minutes before the start until 30 minutes after the end.
- Members who said they are going, and members who switched on session reminders, get an email at 8 am on the day.
- "Joined online" lists who opened the link and when, not how long they stayed. Certificates come from the check-in code shown at the end.
- Zoom and Meet open in their own app or tab. YouTube Live plays inside My ROAR.
- Afterwards, upload the recording to YouTube as Unlisted and add it under **Recordings**.

## Online fee payment (switch on when ROAR has a bank account)

Members can pay their fee by UPI, card or net banking through Razorpay. This needs a Razorpay account, which needs ROAR's registration and bank account first. Until it is switched on, members see the Treasurer's manual payment instructions.
1. Create a Razorpay account and complete its KYC.
2. In Supabase, go to **Edge Functions → Secrets** and add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET`.
3. Deploy `supabase/functions/razorpay-order/` and `supabase/functions/razorpay-webhook/`. Turn off "verify JWT" for the webhook.
4. In Razorpay, go to **Settings → Webhooks** and add the webhook function's address, with the event `payment.captured` and the same secret.
5. Put the public Key ID in `website/js/config.js` as `payments: { razorpayKeyId: 'rzp_live_…' }`.

The fee is always worked out on the server from the member's plan: annual ₹500, lifetime ₹5,000, founding the member's `fee_amount` (set by the Treasurer; ₹1,500 if empty). Before switching online payment on, add a way for Founding Members to pay again each month: the button currently disappears after the first payment. Once a payment is confirmed, the member's payment reference is recorded, and annual members are marked paid until 31 March.

## Education, Careers, Welfare and Community pages

These four public pages show ROAR's vision to everyone. When a member is signed in, the same page also shows the live content in a members' panel near the top (`js/members-area.js`):
- **Education:** the learning library, with search, and upcoming sessions with **Add to calendar**.
- **Careers:** open positions, one-to-one help and the member's own requests.
- **Welfare:** a confidential way to raise a concern, plus the survey and helpline.
- **Community:** the latest posts and trending hashtags.

The menu no longer shows lock icons. The pages are generated by `tools/build_area_pages.py`, so edit the text there and run it.

## The app and link previews

The site can be installed as an app from the browser menu ("Add to Home screen" or "Install"). It opens full screen with the ROAR icon and still works without a connection for pages already visited. Links shared on WhatsApp, LinkedIn or X show the ROAR preview image.
- The icons and the preview image are drawn by `tools/make_png.py`.
- The app settings are in `website/manifest.webmanifest`, and offline support in `website/sw.js`.

## The members' area

Founders sign in with the same username and password for the members' area and the console.
- **Members-only content:** in the console, tick **Members only** on a learning resource, event or career listing. It then appears in the members' area and is hidden from the public website.
- **Career help requests:** requests for CV reviews, fellowship or job guidance, exam help, observership placements and research mentoring arrive in the console's **Career help** page. Assign each to a founder or mentor, reply by email, and close it when done.

## ROAR Community

A members-only social space in the portal (`/portal/#community`) that brings together the best of Instagram, Reddit and Twitter. Only signed-in accounts can see anything in it; the public website shows none of it.

- **Profiles:** everyone (founders included) creates a profile the first time they open Community, with:
  - a unique **@username**;
  - a display name, stage of training, institution and a short bio;
  - a **profile picture** they upload themselves.

  Founders get a **Founder** badge with their Founder ID; approved members get a **Member** badge. A profile shows posts, followers and following, an Instagram-style grid of posts, a list view, and (for you only) your **Saved** posts.
- **Home feed:** **For you** ranks recent posts by likes, comments and quotes, and favours people you follow. **Following** shows only people you follow. **Latest** is newest first, and **Top this week** shows the most discussed posts.
- **Posts** can be:
  - a question, article, case discussion, news or a general post;
  - filed under a **topic** (Head & Neck, Breast, SBRT & SRS, Physics & Planning, Exams & Training, Careers, Wellbeing and others);
  - given up to 4 **photos** (a swipeable carousel, double-tap to like), a **poll** of 2–4 choices lasting 1 day to 1 week, a link, or a **quote** of another post.
  - a case with exactly two photos of the same slice (plain, then with contours) can be posted with a **Contours** switch, so readers can turn the outlines on and off.

  Writing `#hashtags` and `@usernames` in a post makes them links. A mentioned person is notified.
- **Answers and replies:** comments are threaded, so you can reply to a reply. They can be voted up or down. On a question, the person who asked can mark one answer as **accepted**.
- **Stories:** a photo with a caption that disappears after 24 hours. They appear in a row at the top of Home, and on the person's profile picture.
- **Explore:** search people, posts and hashtags, browse the topics, and see trending hashtags and recent photos. Each topic has its own page with Hot, New and Top sorting.
- **Reposts and editing:** the quote button offers **Repost** (shares the post with your followers; it shows in their Following feed as "Name reposted") or **Quote post**. You can edit your own post's text, title, link and topic; it then shows "edited". Photos and polls can't be changed after posting.
- **Messages** (`#community/messages`): private chats, like Instagram or WhatsApp.
  - One-to-one chats and **group chats** of up to 50 people. The person who starts a group is its admin and can rename it, add or remove people and make others admins. Anyone can leave.
  - Send text, a **photo**, or a **post** from the feed (the paper-plane button on any post). Reply to a message, react with an emoji, edit it for 15 minutes, or delete it for everyone.
  - Chats show **Seen**, a typing indicator and unread counts, and new messages arrive live.
  - **Requests:** a chat from someone you don't follow arrives under Requests. They don't know you've seen it until you accept or reply.
  - **Who can message you** (in your Community profile settings): any member, only people you follow, or no one.
  - **Mute** a chat, or **delete chat for me** (the other person keeps their copy).
  - **Privacy:** only the people in a chat can read it. The Founders' Council can't. Photos go to a private storage bucket (`dm`) that only the chat's members can open. Reporting a message sends the Council a copy of that one message.
- **Pins and drafts:** pin one of your own posts to the top of your profile (⋯ → Pin to your profile), and pin up to 5 chats to the top of Messages (chat details → Pin to the top). An unsent post is kept as a draft on that device.
- **Block and mute** (a post's ⋯ menu or a profile's ⋯ button): blocking stops someone following you, messaging you, commenting on your posts or reposting them, removes any follows between you, and hides their posts from you. Muting quietly hides someone's posts and notifications; they aren't told.
- **Notifications:** likes, comments, replies, mentions, quotes, reposts, new followers and accepted answers. They're created by the database itself, so nobody can fake one.
- **Privacy:**
  - Photos are resized in the browser and their location data is removed before upload. They're kept in a private storage bucket (`community`) that only signed-in accounts can read.
  - Poll votes are secret: people see only the totals.
  - Saved posts are private.
  - Anyone posting photos or a case must confirm that nothing could identify a patient.
- **Moderation:** founders can:
  - **pin** a post to the top of Home;
  - hide or unhide any post or comment (the author still sees it, with the reason);
  - delete posts, comments and stories.

  Reports arrive in the console's **Community** page, and reporters' names are visible only to the Founders' Council.
- **Setting it up:** run schema PARTs 11 to 24 (PART 23 adds messages, reposts, blocking and muting; PART 24 adds pins and founders' photos from the console). If the rest of the schema is already in place, paste and run only the parts you haven't run yet.

## Renewals, receipts, invites and the card (schema PART 19)
- **Renewal reminders:** annual members get an email 30 days and 7 days before their membership ends, and on the day. A daily job sends them at 08:00 IST (Supabase's pg_cron; if it isn't on, open **Reports** in the console and click **Send due reminders now**).
- **Receipts:** a numbered receipt (ROAR-R-2027-0001 and so on) is created when a founder records a payment reference for a member. Members print it from My ROAR → Membership. Deferred fees get no receipt.
- **Invites:** each member has an invite link (`membership.html?ref=CODE`). Applications that came through it are counted on the member's page.
- **Card:** the membership card has a QR code that opens the certificate check, and a "Save card as image" button.

## Learning for members (schema PART 20)
- **Recordings** (console → Recordings): an unlisted YouTube link or a Google Drive link set to "Anyone with the link". Chapters are one per line (`12:30 Target volumes`). Questions: the question on one line, then options starting with `-`, the right one starting with `*`, and a blank line between questions. When a member gets every answer right, the CME hours go into their log.
- **Journal club** (console → Journal club): one paper a month, with questions and a meeting link; add the summary afterwards. Members discuss it in My ROAR → Learn → Sessions and CME.
- **Exam groups** (console → Exam groups): one per exam sitting, with a plan of one week per line. Members who join see where they should be; those who opt in appear on the leaderboard (questions answered in the last 30 days).
- **Image questions** (console → Image questions): upload only images ROAR may use, with every patient identifier removed. Images are resized and their metadata removed in the browser, then stored in the private `academy-images` store, readable only by members.
- **Calendar:** `events.ics` is rebuilt from published events on every deploy and every morning. Members subscribe from My ROAR → Learn → Sessions and CME → Calendar.

## Careers for members (schema PART 20)
- **Fellowship directory:** radiation oncology fellowships only (no grants, courses or observerships), in `website/data/fellowships.js`: 30 fellowships in 8 countries plus two Europe-wide schemes, checked 17 Dec 2026. Members see a country index (`#careers/fellowships`), a full page per country (`#careers/fellowships/canada`) and one combined list with filters (`#careers/fellowships/all`).
  - `COUNTRIES` holds each country's code, one-line summary and "Before you apply" notes (licensing, visas, where posts are advertised); `ORDER` sets the order countries appear in. A new country needs an entry in both.
  - Each fellowship has a country, type, areas, funding, key requirements (`needs`), documents and a `next` deadline: `{ date, sure: true }` when published for the coming round, `sure: false` when estimated from the last round, `{ rolling: true }` for applications all year, `null` when no date is published.
  - Each autumn, update `next`, the `cycle` text and `CHECKED` from the official pages, and the counts on the public Careers page (`opportunities.html`) and in `js/layout.js`.
  - The application tracker stores each member's checklist, step states, due dates and referees in the existing `fellowship_apps.checklist` column. Older entries are converted when opened.
- **Application tracker and CV builder:** private to each member. The CV is kept in the member's browser and can import their ROAR certificates and CME.
- **Pay survey:** anonymous. Answers are stored against a one-way code, never against an account, and results are shown only for groups of 5 or more.
- **ROAR Passport** (console → Observerships): add host centres; members apply in My ROAR. Changing an application's status emails the applicant.
- **Department reviews** (console → Department reviews): every review waits for a founder. Publish reviews about training; hide any that name a person or patient. Founders can't see who wrote a review. Comments show only once a department has 3 reviews.

## Community groups and experts (schema PART 20)
- **Interest groups** (console → Interest groups): 10 special interest groups are created by the schema. Each uses a Community topic for its feed. Add the leads' names. (State chapters were withdrawn in PART 23.)
- **Ask an expert** (console → Ask an expert): create a session with opening and closing times. Members ask and vote while it is open; click "Questions" to enter the expert's answers. The person who asked is emailed when it's answered.
- **Member directory** (schema PART 36): every approved member is listed automatically with name, photo, institution, city and State; never email or phone. Only approved members can open it. Members edit their entry or take themselves out on the directory page.

## Founders' Council tools (schema PART 20)
- **Reports:** members by state, category and month; fees; Academy use; attendance; recordings; Community; mentorship; page views. Pick any date range.
- **Annual report:** a printable report for a financial year (April to March), for the general body meeting. Use Print and "Save as PDF".
- **Email members:** pick a group (status, category, plan, state), see how many match, then send. Emails go through the outbox.
- **Signed minutes:** each founder signs the minutes; the signature records the exact text. Once anyone signs, the minutes are locked. Reopening removes all signatures and is recorded in the activity log.
- **Activity log:** changes to members, founders, payments, moderation, minutes, elections and bulk emails, with who and when. Nobody can edit or delete it.
- **Site health:** page views (counted without cookies or personal data) and errors reported by visitors' browsers.

## Status page, uptime checks and backups
- **Status page:** `status.html` (linked in the footer) checks the website, database, sign-in and file storage from the visitor's browser.
- **Uptime check:** `.github/workflows/uptime.yml` runs every 30 minutes. If a check fails, GitHub emails the repository owner (turn on GitHub → Settings → Notifications → Actions → "Failed workflows only"). GitHub pauses scheduled workflows after 60 days without a commit; any push restarts them.
- **Backups:** `.github/workflows/backup.yml` makes a weekly encrypted copy of the database, kept for 30 days under the repository's Actions tab. To switch it on, add two secrets in GitHub → Settings → Secrets and variables → Actions:
  - `SUPABASE_DB_URL`: Supabase → **Connect** → "Session pooler" connection string, with the database password filled in.
  - `BACKUP_PASSPHRASE`: a long passphrase. Store it in a password manager: without it the backup can't be opened.
  Then run the workflow once from the Actions tab to check it. To restore: download the artifact, run `gpg -d roar-DATE.dump.gpg > roar.dump`, then `pg_restore --no-owner -d "<connection string>" roar.dump` (into a new Supabase project if the old one is lost).

## ROAR's own web address: roarin.org
Bought at GoDaddy on 18 December 2026 (renews 18 December 2027: keep auto-renew on, or the site and email stop working).
- **DNS at GoDaddy** (Domain Portfolio → roarin.org → DNS): `A @ 185.199.108.153` and `CNAME www aman1051-coder.github.io`. GoDaddy texts a code for every change. For extra resilience you can add three more `A @` records: 185.199.109.153, 185.199.110.153 and 185.199.111.153.
- **GitHub** → Settings → Pages: custom domain `roarin.org`, **Enforce HTTPS** ticked. The old github.io address forwards to it automatically.
- **Supabase** → Authentication → URL configuration: Site URL `https://roarin.org/portal/`; redirect URLs `https://roarin.org/**` and `https://www.roarin.org/**` (the old github.io one is kept so old emailed links still work).
- Link previews (`og:image`) and the uptime check use roarin.org.
- The same domain sends ROAR's email from `noreply@roarin.org`: see "Automatic emails".

## Running a ballot

In **Elections & ballots**, create a ballot as a draft, add the choices, set when voting opens and closes, then set it to **Open**. It appears in every approved member's portal.
- **Poll / referendum:** every member within the voting window, with their fee paid, can vote.
- **Election:** Article 23 also applies. Members must have joined at least 60 days before polling and must confirm their PG dates (the portal asks them), and voting must stay open for at least 72 hours.
- Results appear only after you set the ballot to **Closed**. Turnout is visible to founders throughout.
- **Electoral roll CSV** in **Members** downloads everyone eligible to vote today.

## Surveys and polls (Founders' Council only)

National surveys and polls are created and run from the console's **Surveys & polls** page. Only the nine founders can create, edit, open, close or delete them, or read the responses. The database enforces this (schema PART 9).

- **New survey:** start from a blank survey, a copy of the national survey, or a copy of any earlier survey. Then build it section by section in the builder:
  - Each question can be one choice, several choices, a scale, a grid, a 0–10 rating, a dropdown or a written answer.
  - Each section or question can be shown to everyone, or only to residents, young radiation oncologists or seniors.
  - A question can be a follow-up that appears only after a particular earlier answer.
- **New poll:** one question with its choices. It can show the totals to people after they answer.
- **Who can answer:** each survey and poll is for **everyone** (anyone with the link) or **members only** (signed in to the member portal). Answers stay anonymous either way: no name, email or IP address is stored, only the date.
- **Status:** a survey starts as a **draft**, which only founders can see; use **Preview** to try it without saving answers. **Open** it to collect answers, and **Close** it when you're done.
- **Sharing:** **Copy link** gives the address to share, for example `/survey/?s=stipend-check-2027`.
- **Responses:** charts per question, filters by respondent group, and **Export CSV**. Never report results for groups of fewer than 5.
- **National survey:** the first national survey's draft is built in. Click **Add the national survey draft** on the Surveys & polls page to edit and open it. If you plan to publish the results in a journal, get approval from an Institutional Ethics Committee before opening it.

## Who can do what

| | Any founder | Admin founder (President, Chairman, General Secretary) |
|---|---|---|
| Launch tracker, meetings, registrations, ambassadors, announcements, library | ✓ | ✓ |
| Raise motions and vote (one vote each) | ✓ | ✓ |
| Close or delete a motion | only their own | any |
| Verify members, record payments, run ballots | ✓ | ✓ |
| Open or close membership applications | | ✓ |
| Add or remove founders | | ✓ |
| Moderate ROAR Community (hide, unhide or delete posts; read reports) | ✓ | ✓ |

To change who is an admin, edit the founder in the console's **Founders** page.

## Adding a founder later

This covers, for example, a past President filling a vacancy under Article 15A.
1. An admin adds them on the console's **Founders** page, with a Founder ID and username.
2. Their login is created automatically. They claim it by choosing their own password at their first sign-in.

## Member accounts only (schema PART 21)

ROAR has no free accounts. Every login is either an approved member's or a founder's.
- **Applicants:** anyone can still set a login and apply ("Apply for membership" in the member portal). Until a founder approves the application, My ROAR shows only the application and its status. Database rules (not just the page) keep them out of the Academy, Community, mentorship, groups, recordings and members-only listings.
- **Founders' Council:** every founder is an approved member with a member number and the founding plan. `sync_founder_members()` creates these rows; it also runs by itself when a founder's login is created, so a new founder needs no extra step. Their card reads "Founders' Council" in place of a category.
- **Public pages:** "Create a free account" buttons are now "Apply for membership". The members' boxes on Education, Careers, Welfare, Community and Mentorship fill in only for approved members and founders.
- **Cache:** every style and script link carries `?v=dev`, which the Pages workflow replaces with the commit id on each deploy, so browsers never mix a new page with an old style sheet.

## Capacity (schema PART 34, December 2026)

- Access rules work out who is asking once per request, and every link between tables has an index. After adding new tables or policies, run PART 34 again.
- Photos and Academy files are kept on each member's device (`website/sw.js`, store `roar-files-v2`): photos and figures for 30 days, notes for 7 days. The Academy index is checked every time the Academy is opened, and a new upload clears the old saved notes, so members see it straight away. Signing out deletes them. Chat pictures and membership documents are never kept.

## Founding Member registration (schema PART 22)

ROAR opens registration in two stages:
1. **Founding Members first.** 20 places, on top of the nine Founders' Council members (who don't use a place). While general membership is closed, anyone who signs up can apply only as a Founding Member (membership for life; the fee is up to ₹1,500 a month, for up to two years, depending on ROAR's funding; the Treasurer enters the amount received with each payment reference, and the receipt shows it). The database enforces this and refuses the 21st application; refusing an application frees its place.
2. **General membership later** (annual and lifetime), shown as "coming soon" on the site until then.

- **Approvals:** any member of the Founders' Council can approve or refuse in the console → Members. A refusal needs reasons.
- **Switches (console → Members, admins only):** "Open/Close Founding Member registration" (`founding_open`) and "Open/Close general membership" (`membership_open`). `registration_mode()` reports `founding`, `open` or `closed`, and `founding_places_left()` the places left; the Membership and home pages show both live (`js/founding.js`).

## Community: studying, meeting and comparing practice (schema PART 39)

Eight pages under Community, in `website/portal/together.js` and `together.css`. Nothing needs setting up; the scheduled jobs are created by the schema.

- **Study partners** (`#community/partners`): a member puts up a card (exam, date, up to 6 subjects, usual times). Others are sorted by how well they match. Up to 3 partners. Partners see each other's questions answered, notes read and study minutes for the week, against a target they share.
- **Study hall** (`#community/hall`): sit down for 25 or 50 minutes with a topic; everyone sees who is there. A sitting can be planned; those who join get a reminder about ten minutes before.
- **Study timer** (`#community/sit`, schema PART 41): any length from 10 minutes to 3 hours, alone or with a study partner, now or planned up to 14 days ahead. The partner gets a notification and can sit down until 5 minutes before the end. Each member is a beam: the minutes they sit are the dose in a drawing of the subject. A sitting counts when the member stays to the end with at least 90% of their own time. Leaving early loses nothing: the missing minutes can be made up within 7 days. A member can choose to have their time stop while they are away from My ROAR (off by default, as many study from books).
- **Study atlas** (`#community/atlas`): one drawing for each of the 15 subjects, alone and with each partner. It improves at 3, 8 and 20 hours: two fields, four fields, IMRT, arc therapy. SBRT and brachytherapy have their own steps. The drawings are in `website/portal/plans.js`; they are simplified and say so on the page.
- **Meet-ups** (`#community/meet`): the conferences on the Careers page and ROAR's in-person events appear by themselves. Members say they are going and whether they want to share a room, travel, have dinner or practise a talk. Two people looking for a room are told about each other only when their "anyone, women only, men only" choices fit. Meet-ups can also be arranged in any city.
- **Tea break** (`#community/tea`): members who join are paired every Monday at 8 am, with someone new where possible. An odd one out joins a pair.
- **How do you treat?** (`#community/treat`): a described patient; members give dose and fractions and then see everyone's answers. Names show only if the member ticks the box. ROAR's six starter questions are in the schema (`treat_questions`, with a `slug`); any founder can remove one on its page and it does not come back.
- **Case in fractions** (`#community/fractions`): a member's case in 2 to 6 parts. Part 1 opens at once, the next each morning at 8. What was done, and later parts, are not sent to the browser before the member has answered.

A new case or question also makes a post in the feed (the author can untick this). Removing it removes the post. Founders can remove any case, question, meet-up or study card. Blocked members never see each other on these pages.

Scheduled jobs: `roar-tea` (Mondays 08:00 IST), `roar-parts` (daily 08:02 IST), `roar-hall` (every 5 minutes, reminders for planned sittings in the hall and on the timer). After changing notification kinds, redeploy the `send-push` function with Verify JWT off.

## Teaching tools (schema PARTS 40 and 42)

Contour, Review, Case Locker, Evaluator and Scorer open inside the members' area (Learn → Teaching tools). For education only, not for clinical use.

**Who sees what.** The Founders' Council and faculty with access: all five tools and every case. Other members: only the cases given to them or in an activity, between its opening and closing times. You can also let members, or everyone in an activity, open a case file you send them yourself in Contour or Review, between the same times (schema PART 42). That works before the Google Drive set-up is done. Only the Founders' Council can open their own DICOM folder; it is read in the browser and never uploaded.

**Where things are kept.** The five tool files are in a private Supabase store. The locked cases stay in one folder of ROAR's Google Drive. When someone opens a case, the Edge Function `teaching-case` asks the database whether they may, then passes the locked file on. **Never put tool files, cases or the Google key in this repository: it is public.**

### Set-up, in this order

*A. Database (2 minutes)*
1. Supabase → **SQL Editor** → New query. Paste the whole of `supabase/schema.sql` and press **Run**. It is safe to run again.

*B. Google Drive (10 minutes, signed in with ROAR's Google account)*
1. In Google Drive make a folder called `ROAR teaching cases`. Keep its general access on **Restricted**. Don't make a sharing link.
2. Open https://console.cloud.google.com and create a project called `ROAR website`.
3. Search for **Google Drive API** at the top, open it and press **Enable**.
4. Go to **IAM & Admin → Service Accounts → Create service account**. Name it `roar-cases` and press **Done**. It needs no roles.
5. Copy its email address (it ends in `.iam.gserviceaccount.com`). In Drive, share the folder with that address as **Viewer**.
6. Back in Service Accounts, open `roar-cases` → **Keys → Add key → Create new key → JSON**. A file downloads. Treat it like a password: don't email it, post it in a chat or put it on GitHub. If Google says key creation is blocked by an organisation policy, stop there and ask for help.

*C. Link the two (5 minutes)*
1. Supabase → **Edge Functions → Secrets**. Add `GOOGLE_DRIVE_KEY`: open the downloaded file in Notepad and paste everything in it. Add `GOOGLE_DRIVE_FOLDER`: paste the folder's address from the browser.
2. Delete the downloaded key file and empty the Recycle Bin.
3. Supabase → **Edge Functions → Deploy a new function → Via editor**. Name it exactly `teaching-case`, replace the sample with the whole of `supabase/functions/teaching-case/index.ts`, and deploy. Turn **Verify JWT** off: the function checks the ROAR sign-in with the database itself.

*D. Tools and cases (in the Founders' Council, Programmes → Teaching tools)*
1. **Upload tool files**: choose the five website copies together. They are built in the private roar-tools repository with `python tools/website.py`.
2. Lock a case with the Case Locker on the website, put the `.roarcase` file in the Drive folder, then press **Add a case**. Cases locked before 31 December 2026 are refused, because the older Case Locker left dates and other details in.
3. **Give access** to a stored case, or choose **Plan an activity or give access**. To send the file yourself, tick Contour or Review under "Case files you send them yourself", then email the `.roarcase` file and, separately, its password.

When an activity closes, members can't open the tool again. Anyone already in it can finish and save their work, and they keep the files you sent, so give each file a closing date in the Case Locker too.

**If something is wrong.** "The link to Google Drive is not set up yet" means a secret is missing or wrong, the Drive API is off, or the folder is not shared with the service account; the function's log in Supabase says which. "This file was changed in Google Drive" means it was replaced after its check: add it again.

**Monthly data.** Every case opened for the first time in a browser passes through Supabase, and counts towards its monthly data limit (5 GB on the free plan in December 2026, about 110 openings of a 45 MB case). Opening it again in the same browser does not. Check the plan before a workshop.

**Not in this version.** Members still save their answer file and send it to ROAR; sending answers from the website comes next. Members are not emailed when a case is given to them.

## Community notifications (schema PART 26)

**On the site:** the Community tab in My ROAR shows a count of new notifications and unread chats, the browser tab title shows it too, e.g. "(3) My ROAR", and a short pop-up appears when something new arrives while the page is open.

**On phones and computers (web push):** members turn this on per device in **My ROAR → Settings → Notifications on this device**, or at the top of Community → Notifications. They choose **Community activity** (likes, comments, replies, mentions, quotes, reposts, new followers, accepted answers) and/or **Messages**. A message notification says who wrote, never what they wrote. Muted chats, message requests and blocked people don't notify.
- **Android, Windows, Mac, Linux:** works in Chrome, Edge, Firefox and Samsung Internet.
- **iPhone and iPad (iOS 16.4 or later):** only after adding ROAR to the Home Screen (Safari → Share → Add to Home Screen) and opening it from that icon. The settings panel explains this.

**How it works:** a new notification or message calls the `send-push` Edge Function through `pg_net`. The function checks a shared secret and sends the push. Keys live in **Supabase → Project Settings → Vault**: `push_hook_secret`, `push_function_url`, `vapid_public`, `vapid_private`, `vapid_subject`. The public key is also in `website/js/config.js` (`vapidPublicKey`); that is safe to publish. The private key is never in the repository.
- **To pause all pushes:** delete the `push_function_url` secret in Vault. Nothing else breaks.
- **If you ever replace the keys:** update `vapid_public`/`vapid_private` in Vault and `vapidPublicKey` in config.js together. Everyone then turns notifications on again once.
- Devices that stop accepting pushes are removed automatically.

## Security (audit, December 2026, schema PART 25)

Checked with Supabase's security advisors and the approach of current open-source Supabase audit tools (RLS policy checks, anon-key exposure scans, function permission checks):
- **Database functions:** visitors who aren't signed in can run only the functions public pages need (sign-in steps, places left, founders' photos, certificate checks, page counts). Every other function needs a signed-in account; trigger functions can't be called directly. Every function has a fixed search path.
- **Founder password resets** need the Chairman's one-time setup code (above).
- **Content Security Policy** on every page: scripts load only from ROAR's own site (and Razorpay's checkout), and data goes only to ROAR's Supabase project. The Supabase and QR-code libraries are served from `website/vendor/` instead of a public CDN. If you add an outside service (analytics, video, a new font), add its address to the policy in each page's `<meta http-equiv="Content-Security-Policy">`.
- **Kept on purpose:** the `motion_tallies` and `public_ambassadors` views, and the `ballot_votes` and `pay_survey` tables with no read rules (so nobody can read them).
- **Still to do in the dashboard:** Authentication → Settings → turn on **leaked password protection** (refuses passwords found in known data breaches), if your plan offers it.


## Mentor registration (schema PART 33)

Senior radiation oncologists (PG completed at least 6 years ago) register themselves as Mentors, separately from Founding Members:
- **Link to share:** `https://roarin.org/portal/?join=mentor`. The Membership and Mentorship pages link to it, and the sign-in page has a "Register as a Mentor" tab.
- **Form:** WhatsApp number, PG completion date, current post, then yes or no to: mentoring junior residents, taking part in Community, observerships at their institute, classes for residents, research advice and collaborations. One document is required (degree certificate or medical council registration); the institute ID is optional.
- **Approval:** console → Members → filter by plan "mentor". Any founder can approve. Their answers are in the review window and in the CSV export. If they agreed to mentor residents, they are listed under Mentorship as soon as they are approved.
- **Fee:** Rs 4,500 once, for life. Record the payment reference on the member and the receipt is issued. To change the amount, edit `website/js/rules.js` (`FEES.mentor`, `MENTOR_FEE_TEXT`), the database function `fee_for`, `razorpay-order`, and the Membership and Mentorship pages.
- **Access:** once approved, the same members' area as everyone else. No vote and no Founders' console.
- **Open or close it:** console → Members → "Close Mentor registration" (admins only). Mentors don't use the 20 Founding Member places.

## Member features added December 2026 (schema PART 27)

Already applied to the live database. Everything below is for approved members and founders only; applicants and visitors see nothing.

- **Terms, community guidelines and code of conduct** (`terms.html`, linked in the footer). Members accept them once, the first time they open My ROAR, and again whenever the version changes: change `TERMS_VERSION` in `website/portal/more.js` (for example to `'2027-06'`) after editing the page. Acceptances are kept in `terms_acceptances`. **Have a lawyer read the page before launch.**
- **Welcome tour.** Shown once on a member's first visit to My ROAR; "Take the tour again" is in the quick actions.
- **Case of the week** (My ROAR → Learn → Sessions and CME → Case of the week; console → Case of the week). Add an anonymised case with 2 to 5 options, opening and closing times, and the expert view. Members see others' votes after voting; the expert view appears when voting closes.
- **Flashcards** (Academy → Flashcards). Each note's revision card, with spaced repetition (boxes of 1, 1, 3, 7, 14, 30 and 60 days).
- **Conference deadlines** (Careers → Research → Conferences; console → Conferences). Seven meetings were entered on 18 December 2026. Members who follow one get an email (once email is switched on) and a notification 30, 7 and 1 day before each deadline, from the daily job `roar-deadlines` (08:15 IST). Update dates when organisers announce them, especially AROICON 2027, ASCO and ESMO abstract deadlines.
- **Research partners** (Careers → Research → Research partners; console → Research ideas). Members post study ideas; others offer to join; the author is notified and replies through Community messages. Founders can hide an idea.
- **Publications** (Careers → Publications). Shown on the member's Community profile and imported by the CV builder.
- **Stipend index** (Careers → Stipend index). The pay survey now also shows results by state and a year-by-year median, only for groups of 5 or more.
- **Reputation and badges** (Community profiles and Explore). Points: 1 per like, 2 per upvoted answer or comment, 2 per repost, 15 per accepted answer. Badges: Helpful, Trusted answerer, Contributor (100), Top contributor (500), Mentor, Peer listener, Spotlight.
- **Event RSVPs and QR check-in** (Learn → Sessions and CME → Events; console → RSVPs & check-in). Members going to an event get a ticket with a QR code. At the door, a founder signed in to the console scans it with the phone camera; the ticket opens in the console and one tap checks the member in and issues the attendance certificate and CME hours.
- **Member spotlight** (console → Member spotlight; home page). Ask the member first and tick "They agreed". When published, the story, name and Community photo are public on the home page.
- **Monthly wellbeing check-in** (Support → Monthly check-in; console → Wellbeing check-in). Two questions; answers are stored without any link to the person. Founders see monthly averages only for months with 5 or more answers.
- **Peer listeners** (Support → Peer listeners; console → Peer listeners). Members volunteer; a founder speaks to them, then approves. Members message listeners through Community; founders can't read those messages. Guidelines are on the terms page.
- **Year in review** (My ROAR → Your year with ROAR). Each member's own totals for the year, saved as an image to share.
