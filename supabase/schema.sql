-- =====================================================================
-- ROAR: database for the website and the Founders' Council console
-- Run this whole file once in Supabase: Dashboard -> SQL Editor -> New query -> paste -> Run.
-- Before running, put each founder's real email in the FOUNDERS block near the bottom.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Founders' Council (Article 15A). Only people listed here can use the console.
-- ---------------------------------------------------------------------
create table if not exists public.founders (
  email        text primary key check (email = lower(email)),   -- the login: <username>@founders.roar.invalid
  username     text unique check (username ~ '^[a-z0-9._-]{3,40}$'),
  founder_id   text unique,                                        -- FC-01 … FC-09
  name         text not null,
  cabinet_role text,                         -- e.g. President, General Secretary
  is_admin     boolean not null default false, -- can edit this list
  sort         int not null default 0,
  created_at   timestamptz not null default now()
);

create or replace function public.my_email() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

create or replace function public.is_founder() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.founders where email = public.my_email())
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.founders where email = public.my_email() and is_admin)
$$;

-- ---------------------------------------------------------------------
-- Launch tracker (Annexure C roadmap, Article 44 early tasks, Annexure B checklist)
-- ---------------------------------------------------------------------
create table if not exists public.tasks (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (char_length(title) <= 300),
  phase      text not null default 'first-3-months'
             check (phase in ('first-3-months','after-registration','year-2')),
  portfolio  text,
  owner      text,
  status     text not null default 'todo' check (status in ('todo','doing','done','blocked')),
  due        date,
  notes      text check (char_length(notes) <= 5000),
  sort       int not null default 0,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Interest / ambassador registrations from the public website form
-- ---------------------------------------------------------------------
create table if not exists public.registrations (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  name        text not null check (char_length(name) between 1 and 200),
  email       text not null check (char_length(email) between 3 and 320),
  phone       text check (char_length(phone) <= 40),
  stage       text check (char_length(stage) <= 100),
  institution text check (char_length(institution) <= 300),
  state       text check (char_length(state) <= 100),
  ambassador  boolean not null default false,
  message     text check (char_length(message) <= 3000),
  consent     boolean not null default false,
  status      text not null default 'new' check (status in ('new','contacted','ambassador','archived')),
  notes       text
);

-- ---------------------------------------------------------------------
-- Institutions and their Institutional Ambassadors (Article 22A)
-- ---------------------------------------------------------------------
create table if not exists public.institutions (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  city             text,
  state            text,
  region           text check (region in ('North','South','East','West','Central','North-East')),
  ambassador_name  text,
  ambassador_email text,
  ambassador_phone text,
  status           text not null default 'vacant' check (status in ('vacant','proposed','appointed')),
  show_public      boolean not null default false,  -- list on the public website?
  notes            text,
  created_at       timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Motions and votes (Article 32A: decisions by vote, quorum of 5 founders)
-- ---------------------------------------------------------------------
create table if not exists public.motions (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  created_by   text not null default public.my_email(),
  title        text not null check (char_length(title) <= 300),
  details      text check (char_length(details) <= 8000),
  options      text[] not null default array['Yes','No','Abstain'],
  secret       boolean not null default false,
  status       text not null default 'open' check (status in ('open','closed')),
  meeting_date date,
  outcome      text
);

create table if not exists public.votes (
  id          uuid primary key default gen_random_uuid(),
  motion_id   uuid not null references public.motions(id) on delete cascade,
  voter_email text not null default public.my_email(),
  choice      text not null,
  created_at  timestamptz not null default now(),
  unique (motion_id, voter_email)
);

-- ---------------------------------------------------------------------
-- Meetings and minutes
-- ---------------------------------------------------------------------
create table if not exists public.meetings (
  id         uuid primary key default gen_random_uuid(),
  starts_at  timestamptz not null,
  title      text not null,
  location   text,
  agenda     text,
  attendees  text,
  minutes    text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Announcements shown on the public website ("Latest from ROAR")
-- ---------------------------------------------------------------------
create table if not exists public.announcements (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  title      text not null check (char_length(title) <= 200),
  body       text not null check (char_length(body) <= 4000),
  published  boolean not null default false
);

-- ---------------------------------------------------------------------
-- Library: links to key documents (constitution drafts, legal papers, designs)
-- ---------------------------------------------------------------------
create table if not exists public.documents (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  url        text not null,
  category   text,
  created_at timestamptz not null default now()
);

-- =====================================================================
-- Row Level Security: founders can manage everything; the public can only
-- submit the interest form and read published announcements / ambassadors.
-- =====================================================================
alter table public.founders      enable row level security;
alter table public.tasks         enable row level security;
alter table public.registrations enable row level security;
alter table public.institutions  enable row level security;
alter table public.motions       enable row level security;
alter table public.votes         enable row level security;
alter table public.meetings      enable row level security;
alter table public.announcements enable row level security;
alter table public.documents     enable row level security;

-- Founders list: founders read, admins edit
drop policy if exists founders_read  on public.founders;
drop policy if exists founders_write on public.founders;
create policy founders_read  on public.founders for select using (public.is_founder());
create policy founders_write on public.founders for all    using (public.is_admin()) with check (public.is_admin());

-- Founder-only tables
do $$
declare t text;
begin
  foreach t in array array['tasks','institutions','meetings','documents'] loop
    execute format('drop policy if exists %1$s_founders on public.%1$s', t);
    execute format('create policy %1$s_founders on public.%1$s for all using (public.is_founder()) with check (public.is_founder())', t);
  end loop;
end $$;

-- Motions: any founder reads and raises; only the founder who raised it, or an admin, closes or deletes it
drop policy if exists motions_read   on public.motions;
drop policy if exists motions_insert on public.motions;
drop policy if exists motions_manage on public.motions;
drop policy if exists motions_delete on public.motions;
create policy motions_read   on public.motions for select using (public.is_founder());
create policy motions_insert on public.motions for insert with check (public.is_founder() and created_by = public.my_email());
create policy motions_manage on public.motions for update
  using (public.is_founder() and (created_by = public.my_email() or public.is_admin()))
  with check (public.is_founder());
create policy motions_delete on public.motions for delete
  using (public.is_founder() and (created_by = public.my_email() or public.is_admin()));

-- Registrations: anyone may submit (with consent); only founders read or change
drop policy if exists registrations_submit   on public.registrations;
drop policy if exists registrations_founders on public.registrations;
create policy registrations_submit on public.registrations for insert to anon, authenticated
  with check (consent = true and status = 'new' and notes is null);
create policy registrations_founders on public.registrations for all
  using (public.is_founder()) with check (public.is_founder());
-- The public can only fill in the form's own fields
revoke insert on public.registrations from anon;
grant  insert (name, email, phone, stage, institution, state, ambassador, message, consent) on public.registrations to anon;

-- Announcements: public reads published ones
drop policy if exists announcements_public   on public.announcements;
drop policy if exists announcements_founders on public.announcements;
create policy announcements_public on public.announcements for select to anon, authenticated using (published);
create policy announcements_founders on public.announcements for all
  using (public.is_founder()) with check (public.is_founder());

-- Votes: one per founder per motion, changeable while the motion is open.
-- For secret ballots, a founder sees only their own vote; totals come from motion_tallies.
drop policy if exists votes_read   on public.votes;
drop policy if exists votes_insert on public.votes;
drop policy if exists votes_update on public.votes;
drop policy if exists votes_delete on public.votes;
create policy votes_read on public.votes for select using (
  public.is_founder() and (
    voter_email = public.my_email()
    or not (select m.secret from public.motions m where m.id = motion_id)
  ));
create policy votes_insert on public.votes for insert with check (
  public.is_founder() and voter_email = public.my_email()
  and exists (select 1 from public.motions m where m.id = motion_id and m.status = 'open'));
create policy votes_update on public.votes for update using (
  voter_email = public.my_email()
  and exists (select 1 from public.motions m where m.id = motion_id and m.status = 'open'))
  with check (voter_email = public.my_email());
create policy votes_delete on public.votes for delete using (
  voter_email = public.my_email()
  and exists (select 1 from public.motions m where m.id = motion_id and m.status = 'open'));

-- Vote totals (works for secret ballots too), visible to founders only
create or replace view public.motion_tallies as
  select motion_id, choice, count(*)::int as n
  from public.votes
  where public.is_founder()
  group by motion_id, choice;
revoke all on public.motion_tallies from anon;
grant select on public.motion_tallies to authenticated;

-- Public list of appointed ambassadors (no contact details)
create or replace view public.public_ambassadors as
  select name as institution, city, state, region, ambassador_name
  from public.institutions
  where status = 'appointed' and show_public and ambassador_name is not null
  order by state, name;
grant select on public.public_ambassadors to anon, authenticated;

-- =====================================================================
-- SEED DATA
-- =====================================================================

-- FOUNDERS: each founder signs in to the console with a USERNAME (no real email needed).
-- Their Supabase login address is <username>@founders.roar.invalid (a reserved domain that can never
-- receive mail). See SETUP.md step 5. Usernames can be changed here before you run the file.
insert into public.founders (email, username, founder_id, name, cabinet_role, is_admin, sort) values
  ('aakash.bellige@founders.roar.invalid', 'aakash.bellige', 'FC-01', 'Dr. Aakash Bellige', 'President', true, 1),
  ('aman.gupta@founders.roar.invalid', 'aman.gupta', 'FC-02', 'Dr. Aman Gupta', 'Chairman', true, 2),
  ('kratika.bhatia@founders.roar.invalid', 'kratika.bhatia', 'FC-03', 'Dr. Kratika Bhatia', 'General Secretary', true, 3),
  ('shriya.dhingra@founders.roar.invalid', 'shriya.dhingra', 'FC-04', 'Dr. Shriya Dhingra', 'Additional Secretary – Spokesperson', false, 4),
  ('deepika.sharma@founders.roar.invalid', 'deepika.sharma', 'FC-05', 'Dr. Deepika Sharma', 'Additional Secretary – Social Media & Surveys', false, 5),
  ('arshida.p@founders.roar.invalid', 'arshida.p', 'FC-06', 'Dr. Arshida P', 'Additional Secretary – Academic Society & Graphics', false, 6),
  ('arsheya.gupta@founders.roar.invalid', 'arsheya.gupta', 'FC-07', 'Dr. Arsheya Gupta', 'Additional Secretary – Research Society', false, 7),
  ('honey.sharma@founders.roar.invalid', 'honey.sharma', 'FC-08', 'Dr. Honey Sharma', 'Additional Secretary – Grievances & Legalities', false, 8),
  ('abhishek.bhadri@founders.roar.invalid', 'abhishek.bhadri', 'FC-09', 'Dr. Abhishek Bhadri', 'Additional Secretary – Treasurer & Memberships', false, 9)
on conflict (email) do nothing;

-- Launch tracker, from the 5 Nov 2026 minutes, Article 44 and Annexures B and C
insert into public.tasks (title, phase, portfolio, sort) values
  ('Appoint a resident Institutional Ambassador in every RO training institution', 'first-3-months', 'Spokesperson', 10),
  ('Design the national survey of RO residents',                                  'first-3-months', 'Social Media & Surveys', 20),
  ('Consult a lawyer on the registration pathway',                                'first-3-months', 'Grievances & Legalities', 30),
  ('Consult a CA (registration, PAN, 12A/80G)',                                   'first-3-months', 'Treasurer & Memberships', 40),
  ('Final name check: Registrar and trademark records for "ROAR"',                'first-3-months', 'Grievances & Legalities', 50),
  ('File trademark for the name and logo',                                        'first-3-months', 'Grievances & Legalities', 60),
  ('Logo design and founders'' vote',                                             'first-3-months', 'Academic Society & Graphics', 70),
  ('Open social media accounts',                                                  'first-3-months', 'Social Media & Surveys', 80),
  ('Finalise the Member Welfare Charter',                                         'first-3-months', 'Grievances & Legalities', 90),
  ('Collect ID and address proof of every founder',                               'first-3-months', 'General Secretary', 100),
  ('Registered-office proof and owner NOC',                                       'first-3-months', 'General Secretary', 110),
  ('Memorandum signed by at least 7 founders, witnessed',                         'first-3-months', 'General Secretary', 120),
  ('Affidavit on stamp paper by President or Secretary',                          'first-3-months', 'General Secretary', 130),
  ('Submit registration to the Registrar of Societies with fee',                  'first-3-months', 'General Secretary', 140),
  ('Get PAN and open the bank account (joint operation)',                         'after-registration', 'Treasurer & Memberships', 200),
  ('Apply for 12A and 80G registration',                                          'after-registration', 'Treasurer & Memberships', 210),
  ('Register the domain name',                                                    'after-registration', 'Social Media & Surveys', 220),
  ('Open online membership with document verification',                           'after-registration', 'Treasurer & Memberships', 230),
  ('Enrol the first 20 Founding Members at Rs 1,000',                             'after-registration', 'Treasurer & Memberships', 240),
  ('Circulate the first national survey',                                         'after-registration', 'Social Media & Surveys', 250),
  ('Open the grievance cell and Education Standards Desk',                        'after-registration', 'Grievances & Legalities', 260),
  ('Run the first national election under Part VI',                               'year-2', 'General Secretary', 300),
  ('Publish the first State of Young Radiation Oncologists in India report',      'year-2', 'Social Media & Surveys', 310);

-- Meetings
insert into public.meetings (starts_at, title, agenda, attendees, minutes) values
  ('2026-11-05 14:40+05:30', 'Founders'' meeting 1',
   'Vision and agenda; constitution amendments (Article 5); legalities; who can join; voting rights; membership fees; member welfare charter; executive cabinet; first 3 months.',
   'Dr A Bellige, Dr A Gupta, Dr K Bhatia, Dr D Sharma, Dr H Sharma, Dr Arshida P, Dr S Dhingra',
   'Agreed the vision, membership rules (0–6 years post PG vote; honorary members non-voting), fees (Rs 500/yr, Rs 5,000 life, first 20 founding members Rs 1,000), the executive cabinet, and first-3-month activities. Pending for next meeting: Member Welfare Charter; who can join. Adjourned 4.05 PM.'),
  ('2026-11-11 16:30+05:30', 'Founders'' meeting 2',
   'Member Welfare Charter; who can join; Minus 2 contouring.', null, null);

-- =====================================================================
-- PART 2: public portal content managed from the console
-- If you already ran an earlier version of this file, run only from here to the end.
-- =====================================================================

-- Academic calendar: ROAR's own events and other bodies' events useful to residents
create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  title       text not null check (char_length(title) <= 300),
  kind        text not null default 'Conference'
              check (kind in ('Conference','Workshop','Webinar','Course','Contouring session','Deadline','Meeting')),
  starts_on   date not null,
  ends_on     date,
  city        text,
  format      text not null default 'In person' check (format in ('In person','Online','Hybrid')),
  organiser   text,
  url         text check (url is null or url ~* '^https?://'),
  description text check (char_length(description) <= 4000),
  roar_event  boolean not null default false,   -- organised by ROAR itself
  published   boolean not null default false
);

-- Opportunities board: jobs, fellowships, observerships, research (Article 8O)
create table if not exists public.opportunities (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  title        text not null check (char_length(title) <= 300),
  kind         text not null default 'Job'
               check (kind in ('Job','Fellowship','Observership','Research','Scholarship')),
  organisation text,
  location     text,
  deadline     date,
  url          text check (url is null or url ~* '^https?://'),
  description  text check (char_length(description) <= 4000),
  published    boolean not null default false
);

-- Learning resources
create table if not exists public.resources (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  title       text not null check (char_length(title) <= 300),
  kind        text not null default 'Reading'
              check (kind in ('Guideline','Contouring atlas','Course','Exam prep','Tool','Reading','Video')),
  level       text not null default 'All residents' check (level in ('All residents','Junior residents','Senior residents','Early-career')),
  url         text not null check (url ~* '^https?://'),
  description text check (char_length(description) <= 2000),
  published   boolean not null default false
);

-- Contact form inbox
create table if not exists public.messages (
  id         uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name       text not null check (char_length(name) between 1 and 200),
  email      text not null check (char_length(email) between 3 and 320),
  topic      text check (char_length(topic) <= 60),
  message    text not null check (char_length(message) between 1 and 5000),
  consent    boolean not null default false,
  status     text not null default 'new' check (status in ('new','replied','archived')),
  notes      text
);

alter table public.events        enable row level security;
alter table public.opportunities enable row level security;
alter table public.resources     enable row level security;
alter table public.messages      enable row level security;

do $$
declare t text;
begin
  foreach t in array array['events','opportunities','resources'] loop
    execute format('drop policy if exists %1$s_public on public.%1$s', t);
    execute format('drop policy if exists %1$s_founders on public.%1$s', t);
    execute format('create policy %1$s_public on public.%1$s for select to anon, authenticated using (published)', t);
    execute format('create policy %1$s_founders on public.%1$s for all using (public.is_founder()) with check (public.is_founder())', t);
  end loop;
end $$;

drop policy if exists messages_submit   on public.messages;
drop policy if exists messages_founders on public.messages;
create policy messages_submit on public.messages for insert to anon, authenticated
  with check (consent = true and status = 'new' and notes is null);
create policy messages_founders on public.messages for all
  using (public.is_founder()) with check (public.is_founder());
revoke insert on public.messages from anon;
grant  insert (name, email, topic, message, consent) on public.messages to anon;

-- Starter learning resources, saved as drafts for the Academic Society to review and publish
insert into public.resources (title, kind, level, url, description, published) values
  ('eContour', 'Contouring atlas', 'All residents', 'https://www.econtour.org', 'Free interactive contouring cases and atlases across disease sites.', false),
  ('ESTRO FALCON', 'Course', 'All residents', 'https://falcon.estro.org', 'ESTRO''s online contouring workshops with feedback.', false),
  ('NRG Oncology contouring atlases', 'Contouring atlas', 'Senior residents', 'https://www.nrgoncology.org', 'Consensus atlases from NRG/RTOG trials (see the CIRO section).', false);

-- =====================================================================
-- PART 3: member portal (applications, documents, membership, e-voting)
-- If you already ran an earlier version of this file, run only from here to the end.
-- =====================================================================

-- Site settings readable by everyone (e.g. whether membership applications are open)
create table if not exists public.settings (
  key   text primary key,
  value jsonb not null
);
alter table public.settings enable row level security;
drop policy if exists settings_public   on public.settings;
drop policy if exists settings_founders on public.settings;
create policy settings_public   on public.settings for select to anon, authenticated using (true);
create policy settings_founders on public.settings for all using (public.is_founder()) with check (public.is_founder());
insert into public.settings (key, value) values ('membership_open', 'false') on conflict (key) do nothing;

-- Members (Part III). One row per person, linked to their login.
create sequence if not exists public.member_no_seq;

create table if not exists public.members (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid unique references auth.users(id) on delete set null default auth.uid(),
  created_at         timestamptz not null default now(),
  email              text not null unique check (email = lower(email)),
  full_name          text not null check (char_length(full_name) between 2 and 200),
  phone              text check (char_length(phone) <= 40),
  applying_as        text not null default 'resident' check (applying_as in ('resident','post_pg','honorary')),
  specialty          text,                               -- honorary applicants
  course             text check (course in ('MD','DNB','Equivalent abroad','Other')),
  institution        text check (char_length(institution) <= 300),
  city               text,
  state              text,
  pg_start           date,
  pg_completion      date,                               -- null while still in PG
  id_card_path       text,                               -- files in the private 'member-docs' bucket
  proof_path         text,
  plan               text not null default 'annual' check (plan in ('annual','lifetime','founding')),
  fee_deferral_requested boolean not null default false, -- Article 8J
  declarations_at    timestamptz,                        -- accuracy, code of conduct, consent
  redeclared_at      timestamptz,                        -- Article 11(5) pre-election confirmation
  clock_pause_request text check (char_length(clock_pause_request) <= 2000),
  appeal             text check (char_length(appeal) <= 4000),

  -- Set only by founders (protected by the trigger below)
  status             text not null default 'submitted' check (status in ('submitted','under_review','approved','rejected','lapsed')),
  category           text check (category in ('resident','young_ro','senior','honorary')),
  member_no          text unique,
  approved_at        timestamptz,
  reviewed_by        text,
  rejection_reason   text,
  paid_until         date,
  payment_ref        text,
  fee_deferred       boolean not null default false,
  clock_pause_months int not null default 0 check (clock_pause_months between 0 and 24),
  notes              text,

  -- Voting window (Articles 5 and 11), worked out by the database
  vote_from date generated always as ((pg_start + interval '1 year')::date) stored,
  vote_until date generated always as (
    make_date(
      extract(year from (coalesce(pg_completion, (pg_start + interval '3 years')::date) + make_interval(years => 6, months => clock_pause_months)))::int
      + case when extract(month from (coalesce(pg_completion, (pg_start + interval '3 years')::date) + make_interval(years => 6, months => clock_pause_months))) >= 4 then 1 else 0 end,
      3, 31)
  ) stored
);

-- Members can't change verification, payment or voting fields; founders can.
create or replace function public.protect_member_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_founder() then
    if tg_op = 'UPDATE' and new.status = 'approved' and old.status is distinct from 'approved' then
      new.approved_at := coalesce(new.approved_at, now());
      new.reviewed_by := public.my_email();
      if new.member_no is null then new.member_no := 'ROAR-' || lpad(nextval('public.member_no_seq')::text, 4, '0'); end if;
    end if;
    if new.status = 'rejected' and coalesce(trim(new.rejection_reason), '') = '' then
      raise exception 'A refusal must give reasons (Article 10)';
    end if;
    if new.plan = 'founding' and (select count(*) from public.members where plan = 'founding' and id <> new.id) >= 20 then
      raise exception 'All 20 Founding Member places are taken';
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.email := public.my_email();
    new.status := 'submitted'; new.category := null; new.member_no := null; new.approved_at := null;
    new.reviewed_by := null; new.rejection_reason := null; new.paid_until := null; new.payment_ref := null;
    new.fee_deferred := false; new.clock_pause_months := 0; new.notes := null;
    if new.plan = 'founding' and (select count(*) from public.members where plan = 'founding') >= 20 then
      new.plan := 'lifetime';
    end if;
    return new;
  end if;

  -- UPDATE by the member themself
  new.user_id := old.user_id; new.email := old.email; new.category := old.category; new.member_no := old.member_no;
  new.approved_at := old.approved_at; new.reviewed_by := old.reviewed_by; new.paid_until := old.paid_until;
  new.payment_ref := old.payment_ref; new.fee_deferred := old.fee_deferred; new.clock_pause_months := old.clock_pause_months;
  new.notes := old.notes; new.rejection_reason := old.rejection_reason;
  if old.status = 'approved' then
    -- training dates and plan are locked once verified
    new.pg_start := old.pg_start; new.pg_completion := old.pg_completion; new.plan := old.plan;
    new.id_card_path := old.id_card_path; new.proof_path := old.proof_path; new.applying_as := old.applying_as;
    new.status := old.status;
  elsif old.status = 'rejected' and new.status = 'submitted' then
    null; -- resubmitting or appealing is allowed
  else
    new.status := old.status;
  end if;
  if new.plan = 'founding' and old.plan <> 'founding' then new.plan := old.plan; end if;
  return new;
end $$;

drop trigger if exists members_protect on public.members;
create trigger members_protect before insert or update on public.members
  for each row execute function public.protect_member_fields();

alter table public.members enable row level security;
drop policy if exists members_own_read   on public.members;
drop policy if exists members_own_insert on public.members;
drop policy if exists members_own_update on public.members;
drop policy if exists members_founders   on public.members;
create policy members_own_read   on public.members for select using (user_id = auth.uid() or public.is_founder());
create policy members_own_insert on public.members for insert to authenticated with check (user_id = auth.uid() or public.is_founder());
create policy members_own_update on public.members for update using (user_id = auth.uid() or public.is_founder())
  with check (user_id = auth.uid() or public.is_founder());
create policy members_founders   on public.members for delete using (public.is_founder());

-- Founding places left, for the application form
create or replace function public.founding_places_left() returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, 20 - (select count(*) from public.members where plan = 'founding' and status <> 'rejected'))::int
$$;
grant execute on function public.founding_places_left() to anon, authenticated;

-- Private storage for ID cards and allotment letters / degree certificates
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('member-docs', 'member-docs', false, 5242880, array['application/pdf','image/jpeg','image/png'])
on conflict (id) do nothing;

drop policy if exists member_docs_insert on storage.objects;
drop policy if exists member_docs_read   on storage.objects;
drop policy if exists member_docs_update on storage.objects;
create policy member_docs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'member-docs' and (storage.foldername(name))[1] = auth.uid()::text);
create policy member_docs_read on storage.objects for select to authenticated
  using (bucket_id = 'member-docs' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_founder()));
create policy member_docs_update on storage.objects for update to authenticated
  using (bucket_id = 'member-docs' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------------
-- E-voting (Part VI). Secret ballot: who voted and how they voted are stored
-- in separate tables with no link and no timestamps.
-- ---------------------------------------------------------------------
create table if not exists public.elections (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  created_by  text default public.my_email(),
  title       text not null check (char_length(title) <= 300),
  description text check (char_length(description) <= 6000),
  kind        text not null default 'poll' check (kind in ('election','referendum','poll')),
  options     text[] not null,
  opens_at    timestamptz not null,
  closes_at   timestamptz not null,
  status      text not null default 'draft' check (status in ('draft','open','closed')),
  check (closes_at > opens_at + interval '72 hours' or kind <> 'election')   -- Article 25: at least 72 hours
);

create table if not exists public.ballot_receipts (
  election_id uuid not null references public.elections(id) on delete cascade,
  member_id   uuid not null references public.members(id) on delete cascade,
  primary key (election_id, member_id)
);

create table if not exists public.ballot_votes (
  id          uuid primary key default gen_random_uuid(),
  election_id uuid not null references public.elections(id) on delete cascade,
  choice      text not null
);

alter table public.elections       enable row level security;
alter table public.ballot_receipts enable row level security;
alter table public.ballot_votes    enable row level security;

drop policy if exists elections_founders on public.elections;
drop policy if exists elections_members  on public.elections;
create policy elections_founders on public.elections for all using (public.is_founder()) with check (public.is_founder());
create policy elections_members on public.elections for select to authenticated using (
  status <> 'draft' and exists (select 1 from public.members m where m.user_id = auth.uid() and m.status = 'approved'));

drop policy if exists receipts_own on public.ballot_receipts;
create policy receipts_own on public.ballot_receipts for select using (
  member_id in (select id from public.members where user_id = auth.uid()) or public.is_founder());
-- ballot_votes has no policies at all: nobody can read or write it directly.

-- Mirrors ROAR_RULES.canVote() in js/rules.js
create or replace function public.member_can_vote(p_member uuid, p_election uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.members m, public.elections e
    where m.id = p_member and e.id = p_election and m.status = 'approved'
      and (
        exists (select 1 from public.founders f where f.email = m.email)
        or (
          m.category in ('resident','young_ro')
          and (m.fee_deferred or (m.plan in ('lifetime','founding') and m.payment_ref is not null) or m.paid_until >= current_date)
          and current_date between m.vote_from and m.vote_until
          and (e.kind <> 'election' or (
                m.approved_at::date <= (e.opens_at::date - 60)
                and m.redeclared_at >= e.created_at))
        )
      )
  )
$$;

create or replace function public.cast_ballot(p_election uuid, p_choice text) returns void
language plpgsql security definer set search_path = public as $$
declare e public.elections; mid uuid;
begin
  select * into e from public.elections where id = p_election;
  if e.id is null or e.status <> 'open' or now() < e.opens_at or now() > e.closes_at then
    raise exception 'This ballot is not open';
  end if;
  if not (p_choice = any (e.options)) then raise exception 'Not a valid choice'; end if;
  select id into mid from public.members where user_id = auth.uid();
  if mid is null then raise exception 'No membership found for this account'; end if;
  if not public.member_can_vote(mid, p_election) then raise exception 'You are not on the electoral roll for this ballot'; end if;
  begin
    insert into public.ballot_receipts (election_id, member_id) values (p_election, mid);
  exception when unique_violation then
    raise exception 'You have already voted in this ballot';
  end;
  insert into public.ballot_votes (election_id, choice) values (p_election, p_choice);
end $$;
grant execute on function public.cast_ballot(uuid, text) to authenticated;

-- Turnout for founders at any time; results for everyone only after closing
create or replace function public.election_stats(p_election uuid)
returns table (voted int, eligible int, results jsonb)
language plpgsql stable security definer set search_path = public as $$
declare e public.elections;
begin
  select * into e from public.elections where id = p_election;
  if e.id is null then return; end if;
  if not public.is_founder() and not (e.status = 'closed' and exists (select 1 from public.members where user_id = auth.uid() and status = 'approved')) then
    return;
  end if;
  return query select
    (select count(*)::int from public.ballot_receipts r where r.election_id = p_election),
    (select count(*)::int from public.members m where public.member_can_vote(m.id, p_election)),
    case when e.status = 'closed' then
      (select coalesce(jsonb_object_agg(choice, n), '{}'::jsonb) from (select choice, count(*) n from public.ballot_votes where election_id = p_election group by choice) t)
    else null end;
end $$;
grant execute on function public.election_stats(uuid) to authenticated;

-- Lets the portal know whether the signed-in member is a founder (lifetime vote)
create or replace function public.am_i_founder() returns boolean
language sql stable security definer set search_path = public as $$ select public.is_founder() $$;
grant execute on function public.am_i_founder() to authenticated;

-- =====================================================================
-- PART 4: national survey (anonymous responses)
-- If you already ran an earlier version of this file, run only from here to the end.
-- =====================================================================
-- No name, email, user id or IP address is stored. Only the date (not the time) is kept,
-- so responses can't be matched to when someone was seen online.
insert into public.settings (key, value) values ('survey_open', 'false') on conflict (key) do nothing;

create table if not exists public.survey_responses (
  id           uuid primary key default gen_random_uuid(),
  survey_id    text not null check (char_length(survey_id) <= 80),
  version      text not null check (char_length(version) <= 40),
  submitted_on date not null default current_date,
  answers      jsonb not null check (jsonb_typeof(answers) = 'object' and pg_column_size(answers) < 60000)
);

alter table public.survey_responses enable row level security;
drop policy if exists survey_submit   on public.survey_responses;
drop policy if exists survey_founders on public.survey_responses;
drop policy if exists survey_founders_delete on public.survey_responses;
-- Anyone may submit while the survey is open; only founders can read results
create policy survey_submit on public.survey_responses for insert to anon, authenticated
  with check (exists (select 1 from public.settings s where s.key = 'survey_open' and s.value = 'true'::jsonb));
create policy survey_founders on public.survey_responses for select using (public.is_founder());
create policy survey_founders_delete on public.survey_responses for delete using (public.is_admin());
revoke insert on public.survey_responses from anon;
grant  insert (survey_id, version, answers) on public.survey_responses to anon;

-- =====================================================================
-- PART 5: founder usernames (for databases created before usernames existed)
-- =====================================================================
alter table public.founders add column if not exists username text unique;
alter table public.founders add column if not exists founder_id text unique;

-- =====================================================================
-- PART 6: members' area (members-only content and career help requests)
-- If you already ran an earlier version of this file, run only from here to the end.
-- =====================================================================
-- Anyone signed in to the member portal sees members-only items; the public sees only the rest.
alter table public.resources     add column if not exists members_only boolean not null default false;
alter table public.opportunities add column if not exists members_only boolean not null default false;
alter table public.events        add column if not exists members_only boolean not null default false;

do $$
declare t text;
begin
  foreach t in array array['events','opportunities','resources'] loop
    execute format('drop policy if exists %1$s_public on public.%1$s', t);
    execute format('create policy %1$s_public on public.%1$s for select to anon, authenticated using (published and (not members_only or auth.uid() is not null))', t);
  end loop;
end $$;

-- Career help desk (Article 8O): CV reviews, fellowship and job guidance, mentoring
create table if not exists public.support_requests (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  email           text not null default public.my_email(),
  name            text check (char_length(name) <= 200),
  kind            text not null check (kind in ('CV review','Fellowship guidance','Job search','Exam preparation','Observership placement','Research mentorship','Other')),
  details         text not null check (char_length(details) between 10 and 4000),
  contact_pref    text check (char_length(contact_pref) <= 200),
  status          text not null default 'new' check (status in ('new','assigned','in_progress','closed')),
  assigned_to     text,
  notes           text
);

alter table public.support_requests enable row level security;
drop policy if exists support_own_insert on public.support_requests;
drop policy if exists support_own_read   on public.support_requests;
drop policy if exists support_founders   on public.support_requests;
-- A signed-in user can ask for help and see their own requests; only founders can change them
create policy support_own_insert on public.support_requests for insert to authenticated
  with check (user_id = auth.uid() and status = 'new' and assigned_to is null and notes is null);
create policy support_own_read on public.support_requests for select using (user_id = auth.uid() or public.is_founder());
create policy support_founders on public.support_requests for all using (public.is_founder()) with check (public.is_founder());

-- =====================================================================
-- PART 7: Education and Careers are for signed-in users only
-- If you already ran an earlier version of this file, run only from here to the end.
-- =====================================================================
-- The public site shows ROAR's vision; the learning library and career listings are
-- visible only after signing in to the member portal. Events stay public (except members-only ones).
drop policy if exists resources_public on public.resources;
create policy resources_public on public.resources for select to authenticated
  using (published and auth.uid() is not null);

drop policy if exists opportunities_public on public.opportunities;
create policy opportunities_public on public.opportunities for select to authenticated
  using (published and auth.uid() is not null);

-- =====================================================================
-- PART 8: founders choose their own password at first sign-in;
-- only the Chairman can reset or change a founder's password
-- If you already ran an earlier version of this file, run only from here to the end.
-- =====================================================================
alter table public.founders add column if not exists password_set boolean not null default false;
alter table public.founders add column if not exists can_reset_passwords boolean not null default false;
update public.founders set can_reset_passwords = true where cabinet_role = 'Chairman';

-- These two columns change only through the functions below, never by editing the founders list
revoke insert, update on public.founders from authenticated;
grant  insert (email, username, founder_id, name, cabinet_role, is_admin, sort) on public.founders to authenticated;
grant  update (email, username, founder_id, name, cabinet_role, is_admin, sort) on public.founders to authenticated;

-- Before sign-in: does this username exist, and has its founder chosen a password yet?
create or replace function public.founder_login_status(p_username text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select case when f.password_set then 'password' else 'choose_password' end
                   from public.founders f where f.username = lower(trim(p_username))), 'unknown')
$$;
grant execute on function public.founder_login_status(text) to anon, authenticated;

-- First sign-in: a founder who has not chosen a password yet sets one (no other check, by decision of the founders)
create or replace function public.founder_first_login(p_username text, p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare f public.founders;
begin
  if char_length(coalesce(p_password, '')) < 10 then raise exception 'Use at least 10 characters.'; end if;
  select * into f from public.founders where username = lower(trim(p_username)) for update;
  if f.email is null then raise exception 'That username is not on the Founders'' Council list.'; end if;
  if f.password_set then raise exception 'This account already has a password. Sign in with it, or ask the Chairman to reset it.'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where lower(email) = f.email;
  if not found then raise exception 'This founder''s login has not been created in Supabase yet (SETUP.md, step 5).'; end if;
  update public.founders set password_set = true where email = f.email;
end $$;
grant execute on function public.founder_first_login(text, text) to anon, authenticated;

create or replace function public.can_reset_passwords() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.founders where email = public.my_email() and can_reset_passwords)
$$;

-- Chairman: reset, so the founder chooses a new password at their next sign-in (the old one stops working)
drop function if exists public.founder_reset_password(text);
create or replace function public.founder_reset_password(p_username text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare f public.founders;
begin
  if not public.can_reset_passwords() then raise exception 'Only the Chairman can reset passwords.'; end if;
  select * into f from public.founders where username = lower(trim(p_username)) for update;
  if f.email is null then raise exception 'Unknown username.'; end if;
  update auth.users set encrypted_password = crypt(gen_random_uuid()::text || clock_timestamp()::text, gen_salt('bf')), updated_at = now() where lower(email) = f.email;
  update public.founders set password_set = false where email = f.email;
end $$;
grant execute on function public.founder_reset_password(text) to authenticated;

-- Chairman: set a specific password for a founder
create or replace function public.founder_set_password(p_username text, p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare f public.founders;
begin
  if not public.can_reset_passwords() then raise exception 'Only the Chairman can change other founders'' passwords.'; end if;
  if char_length(coalesce(p_password, '')) < 10 then raise exception 'Use at least 10 characters.'; end if;
  select * into f from public.founders where username = lower(trim(p_username)) for update;
  if f.email is null then raise exception 'Unknown username.'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where lower(email) = f.email;
  if not found then raise exception 'This founder''s login has not been created in Supabase yet.'; end if;
  update public.founders set password_set = true where email = f.email;
end $$;
grant execute on function public.founder_set_password(text, text) to authenticated;

-- =====================================================================
-- PART 9: national surveys and polls created by the Founders' Council
-- If you already ran an earlier version of this file, run only from here to the end.
-- =====================================================================
-- Only founders can create, edit, open, close or delete surveys and polls, and read responses.
-- Each survey is for "everyone" (anyone with the link) or "members" (signed-in portal accounts only).
create table if not exists public.surveys (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{2,79}$'),   -- used in the link: /survey/?s=<slug>
  kind         text not null default 'survey' check (kind in ('survey','poll')),
  title        text not null check (char_length(title) between 3 and 300),
  intro        text check (char_length(intro) <= 4000),
  version      text not null default '0.1',
  definition   jsonb not null default '{"sections":[]}'::jsonb check (jsonb_typeof(definition) = 'object' and pg_column_size(definition) < 500000),
  status       text not null default 'draft' check (status in ('draft','open','closed')),
  audience     text not null default 'everyone' check (audience in ('everyone','members')),
  show_results boolean not null default false,   -- polls: show totals to people after they answer
  created_by   text default public.my_email(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

alter table public.surveys enable row level security;
drop policy if exists surveys_read     on public.surveys;
drop policy if exists surveys_founders on public.surveys;
-- Anyone can read a survey that is open or closed (to answer it); drafts are visible to founders only
create policy surveys_read on public.surveys for select to anon, authenticated
  using (status <> 'draft' or public.is_founder());
create policy surveys_founders on public.surveys for all using (public.is_founder()) with check (public.is_founder());

-- Responses: only to an open survey; members-only surveys need a signed-in account
drop policy if exists survey_submit on public.survey_responses;
create policy survey_submit on public.survey_responses for insert to anon, authenticated
  with check (exists (
    select 1 from public.surveys s
    where s.slug = survey_id and s.status = 'open' and (s.audience = 'everyone' or auth.uid() is not null)));
-- Founders can delete responses (for example test answers), not only admins
drop policy if exists survey_founders_delete on public.survey_responses;
create policy survey_founders_delete on public.survey_responses for delete using (public.is_founder());

-- Poll totals for respondents, only when the founders chose to show them
create or replace function public.poll_results(p_slug text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s public.surveys; q text;
begin
  select * into s from public.surveys where slug = p_slug;
  if s.id is null or s.kind <> 'poll' or s.status = 'draft' or not s.show_results then return null; end if;
  q := s.definition -> 'sections' -> 0 -> 'questions' -> 0 ->> 'id';
  return jsonb_build_object(
    'total', (select count(*) from public.survey_responses where survey_id = p_slug),
    'counts', (select coalesce(jsonb_object_agg(choice, n), '{}'::jsonb) from (
      select choice, count(*) as n from (
        select r.answers ->> q as choice from public.survey_responses r
          where r.survey_id = p_slug and jsonb_typeof(r.answers -> q) = 'string'
        union all
        select e from public.survey_responses r, jsonb_array_elements_text(r.answers -> q) e
          where r.survey_id = p_slug and jsonb_typeof(r.answers -> q) = 'array') x
      group by choice) t));
end $$;
grant execute on function public.poll_results(text) to anon, authenticated;

-- =====================================================================
-- PART 10: create the founders' logins
-- Creates a Supabase login for every founder on the list who doesn't have one yet,
-- with a random password nobody knows. Each founder then claims their account by
-- choosing their own password at their first sign-in (PART 8).
-- Safe to run again: it only adds logins that are missing.
-- =====================================================================
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                        confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', f.email,
       crypt(gen_random_uuid()::text || clock_timestamp()::text, gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', f.name, 'founder_id', f.founder_id),
       now(), now(), '', '', '', ''
from public.founders f
where not exists (select 1 from auth.users u where lower(u.email) = f.email);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
join public.founders f on lower(u.email) = f.email
where not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email');

-- Founders who are added later (e.g. a past President filling a vacancy) get a login automatically
create or replace function public.create_founder_login() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid;
begin
  if exists (select 1 from auth.users where lower(email) = new.email) then return new; end if;
  uid := gen_random_uuid();
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, email_change, email_change_token_new, recovery_token)
  values ('00000000-0000-0000-0000-000000000000', uid, 'authenticated', 'authenticated', new.email,
          crypt(gen_random_uuid()::text || clock_timestamp()::text, gen_salt('bf')), now(),
          '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', new.name, 'founder_id', new.founder_id),
          now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), uid, uid::text, jsonb_build_object('sub', uid::text, 'email', new.email, 'email_verified', true), 'email', now(), now(), now());
  return new;
end $$;
drop trigger if exists founders_create_login on public.founders;
create trigger founders_create_login after insert on public.founders
  for each row execute function public.create_founder_login();

-- =====================================================================
-- PART 11: ROAR Community (members' social space)
-- Profiles with unique usernames and profile pictures, posts with photos,
-- comments, likes, and reports. Visible only to signed-in accounts.
-- Founders moderate (hide posts and comments, review reports).
-- If you already ran an earlier version of this file, run only from here to the end.
-- =====================================================================
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  username      text not null check (username ~ '^[a-z0-9._]{3,30}$'),
  display_name  text not null check (char_length(display_name) between 2 and 80),
  bio           text check (char_length(bio) <= 500),
  institution   text check (char_length(institution) <= 200),
  stage         text check (char_length(stage) <= 80),        -- e.g. "PG resident, year 2"
  avatar_path   text,                                         -- in the private 'community' bucket
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index if not exists profiles_username_key on public.profiles (lower(username));

create table if not exists public.posts (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind        text not null default 'general' check (kind in ('question','article','case','news','general')),
  title       text check (char_length(title) <= 200),
  body        text not null check (char_length(body) between 1 and 10000),
  image_paths text[] not null default '{}' check (cardinality(image_paths) <= 4),
  link_url    text check (link_url is null or link_url ~* '^https?://'),
  created_at  timestamptz not null default now(),
  edited_at   timestamptz,
  hidden      boolean not null default false,                 -- set by founders (moderation)
  hidden_reason text
);
create index if not exists posts_created_idx on public.posts (created_at desc);
create index if not exists posts_author_idx on public.posts (author_id, created_at desc);

create table if not exists public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts(id) on delete cascade,
  author_id  uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 3000),
  created_at timestamptz not null default now(),
  hidden     boolean not null default false
);
create index if not exists comments_post_idx on public.comments (post_id, created_at);

create table if not exists public.post_likes (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table if not exists public.post_reports (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid references public.posts(id) on delete cascade,
  comment_id  uuid references public.comments(id) on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reason      text not null check (reason in ('Patient privacy','Harassment or disrespect','Misinformation','Spam or advertising','Other')),
  details     text check (char_length(details) <= 1000),
  status      text not null default 'open' check (status in ('open','resolved')),
  created_at  timestamptz not null default now(),
  check (post_id is not null or comment_id is not null)
);

-- Badges shown next to names: Founder (Founders' Council) and Member (approved membership)
create or replace function public.community_badges(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'founder', exists (select 1 from auth.users u join public.founders f on f.email = lower(u.email) where u.id = p_user),
    'founder_id', (select f.founder_id from auth.users u join public.founders f on f.email = lower(u.email) where u.id = p_user),
    'member', exists (select 1 from public.members m where m.user_id = p_user and m.status = 'approved'))
$$;
grant execute on function public.community_badges(uuid) to authenticated;
-- The same for many people at once (one call per page of the feed): { "<user id>": {founder, founder_id, member} }
create or replace function public.community_badges_for(p_users uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(u.id, jsonb_build_object(
    'founder', f.founder_id is not null,
    'founder_id', f.founder_id,
    'member', exists (select 1 from public.members m where m.user_id = u.id and m.status = 'approved'))), '{}'::jsonb)
  from auth.users u left join public.founders f on f.email = lower(u.email)
  where u.id = any(p_users) and auth.uid() is not null
$$;
grant execute on function public.community_badges_for(uuid[]) to authenticated;

-- Members can't hide or un-hide their own content; only founders can
create or replace function public.protect_community_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_founder() then return new; end if;
  if tg_op = 'INSERT' then
    new.hidden := false;
    if tg_table_name = 'posts' then new.hidden_reason := null; new.edited_at := null; end if;
    return new;
  end if;
  new.hidden := old.hidden;
  new.author_id := old.author_id;
  new.created_at := old.created_at;
  if tg_table_name = 'posts' then new.hidden_reason := old.hidden_reason; new.edited_at := now(); end if;
  return new;
end $$;
drop trigger if exists posts_protect on public.posts;
create trigger posts_protect before insert or update on public.posts for each row execute function public.protect_community_fields();
drop trigger if exists comments_protect on public.comments;
create trigger comments_protect before insert or update on public.comments for each row execute function public.protect_community_fields();

alter table public.profiles     enable row level security;
alter table public.posts        enable row level security;
alter table public.comments     enable row level security;
alter table public.post_likes   enable row level security;
alter table public.post_reports enable row level security;

drop policy if exists profiles_read  on public.profiles;
drop policy if exists profiles_own   on public.profiles;
drop policy if exists profiles_edit  on public.profiles;
drop policy if exists profiles_del   on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (auth.uid() is not null);
create policy profiles_own  on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_edit on public.profiles for update to authenticated using (id = auth.uid() or public.is_founder()) with check (id = auth.uid() or public.is_founder());
create policy profiles_del  on public.profiles for delete to authenticated using (id = auth.uid() or public.is_founder());

drop policy if exists posts_read   on public.posts;
drop policy if exists posts_insert on public.posts;
drop policy if exists posts_update on public.posts;
drop policy if exists posts_delete on public.posts;
create policy posts_read   on public.posts for select to authenticated using (not hidden or author_id = auth.uid() or public.is_founder());
create policy posts_insert on public.posts for insert to authenticated with check (author_id = auth.uid());
create policy posts_update on public.posts for update to authenticated using (author_id = auth.uid() or public.is_founder()) with check (true);
create policy posts_delete on public.posts for delete to authenticated using (author_id = auth.uid() or public.is_founder());

drop policy if exists comments_read   on public.comments;
drop policy if exists comments_insert on public.comments;
drop policy if exists comments_update on public.comments;
drop policy if exists comments_delete on public.comments;
create policy comments_read   on public.comments for select to authenticated using (not hidden or author_id = auth.uid() or public.is_founder());
create policy comments_insert on public.comments for insert to authenticated with check (author_id = auth.uid()
  and exists (select 1 from public.posts p where p.id = post_id and not p.hidden));
create policy comments_update on public.comments for update to authenticated using (author_id = auth.uid() or public.is_founder()) with check (true);
create policy comments_delete on public.comments for delete to authenticated using (author_id = auth.uid() or public.is_founder());

drop policy if exists likes_read   on public.post_likes;
drop policy if exists likes_insert on public.post_likes;
drop policy if exists likes_delete on public.post_likes;
create policy likes_read   on public.post_likes for select to authenticated using (auth.uid() is not null);
create policy likes_insert on public.post_likes for insert to authenticated with check (user_id = auth.uid());
create policy likes_delete on public.post_likes for delete to authenticated using (user_id = auth.uid());

drop policy if exists reports_insert   on public.post_reports;
drop policy if exists reports_founders on public.post_reports;
create policy reports_insert on public.post_reports for insert to authenticated with check (reporter_id = auth.uid() and status = 'open');
create policy reports_founders on public.post_reports for all using (public.is_founder()) with check (public.is_founder());

-- Private photo storage: anyone signed in can view; you can add or remove only your own files
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('community', 'community', false, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
drop policy if exists community_read   on storage.objects;
drop policy if exists community_insert on storage.objects;
drop policy if exists community_delete on storage.objects;
create policy community_read on storage.objects for select to authenticated
  using (bucket_id = 'community' and auth.uid() is not null);
create policy community_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'community' and (storage.foldername(name))[1] = auth.uid()::text);
create policy community_delete on storage.objects for delete to authenticated
  using (bucket_id = 'community' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_founder()));

-- =====================================================================
-- PART 12: ROAR Community, second release
-- Topics, hashtags, quote posts, polls, pinned posts and accepted answers on posts;
-- threaded replies and up/down votes on comments; follows, saved posts, 24-hour stories
-- and notifications. Needs PART 11. Safe to run again. If the rest is already in place,
-- run only from here to the end.
-- =====================================================================
alter table public.posts add column if not exists topic text not null default 'general';
alter table public.posts drop constraint if exists posts_topic_check;
alter table public.posts add constraint posts_topic_check check (topic in ('general','headneck','breast','cns','thoracic','gi','gu','gynae','heme','paeds','palliative','sbrt','brachy','physics','contouring','exams','careers','research','wellbeing'));
alter table public.posts add column if not exists hashtags text[] not null default '{}';
alter table public.posts add column if not exists quote_of uuid references public.posts(id) on delete set null;
alter table public.posts add column if not exists poll jsonb;     -- {"options": ["A","B"], "ends_at": "..."}
alter table public.posts drop constraint if exists posts_poll_check;
alter table public.posts add constraint posts_poll_check check (poll is null or (jsonb_typeof(poll->'options') = 'array' and jsonb_array_length(poll->'options') between 2 and 4));
alter table public.posts add column if not exists pinned boolean not null default false;   -- founders only
alter table public.posts add column if not exists accepted_comment_id uuid references public.comments(id) on delete set null;
create index if not exists posts_hashtags_idx on public.posts using gin (hashtags);
create index if not exists posts_topic_idx on public.posts (topic, created_at desc);
create index if not exists posts_quote_idx on public.posts (quote_of);

alter table public.comments add column if not exists parent_id uuid references public.comments(id) on delete cascade;
create index if not exists comments_parent_idx on public.comments (parent_id);

-- Hashtags are read from the text; members can't pin, hide or change a poll; answers and replies must belong to the post
create or replace function public.protect_community_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'posts' then
    new.hashtags := coalesce((select array_agg(distinct t) from (
      select lower(m[2]) t from regexp_matches(coalesce(new.title, '') || ' ' || new.body, '(^|[^A-Za-z0-9_&/])#([A-Za-z][A-Za-z0-9_]{1,39})', 'g') m limit 20) s), '{}');
    if new.accepted_comment_id is not null and (tg_op = 'INSERT' or new.accepted_comment_id is distinct from old.accepted_comment_id)
       and not exists (select 1 from public.comments c where c.id = new.accepted_comment_id and c.post_id = new.id) then
      raise exception 'That answer belongs to another post';
    end if;
  elsif tg_op = 'INSERT' and new.parent_id is not null
       and not exists (select 1 from public.comments c where c.id = new.parent_id and c.post_id = new.post_id) then
    raise exception 'That reply belongs to another post';
  end if;
  if public.is_founder() then return new; end if;
  if tg_op = 'INSERT' then
    new.hidden := false;
    if tg_table_name = 'posts' then new.hidden_reason := null; new.edited_at := null; new.pinned := false; new.accepted_comment_id := null; end if;
    return new;
  end if;
  new.hidden := old.hidden;
  new.author_id := old.author_id;
  new.created_at := old.created_at;
  if tg_table_name = 'posts' then
    new.hidden_reason := old.hidden_reason; new.pinned := old.pinned; new.quote_of := old.quote_of; new.poll := old.poll;
    if new.body is distinct from old.body or new.title is distinct from old.title then new.edited_at := now(); else new.edited_at := old.edited_at; end if;
  else
    new.post_id := old.post_id; new.parent_id := old.parent_id;
  end if;
  return new;
end $$;

create table if not exists public.comment_votes (
  comment_id uuid not null references public.comments(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  value      smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);
create table if not exists public.follows (
  follower_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  followee_id uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index if not exists follows_followee_idx on public.follows (followee_id);
create table if not exists public.bookmarks (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  post_id    uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create table if not exists public.poll_votes (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  option     smallint not null check (option between 0 and 3),
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create table if not exists public.stories (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  image_path text not null,
  caption    text check (char_length(caption) <= 200),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours'
);
create index if not exists stories_live_idx on public.stories (expires_at desc);
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  actor_id   uuid references public.profiles(id) on delete cascade,
  kind       text not null check (kind in ('like','comment','reply','follow','mention','quote','accepted')),
  post_id    uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- Stories always last 24 hours from when they're shared
create or replace function public.stories_fix_times() returns trigger language plpgsql as $$
begin new.created_at := now(); new.expires_at := now() + interval '24 hours'; return new; end $$;
drop trigger if exists stories_times on public.stories;
create trigger stories_times before insert on public.stories for each row execute function public.stories_fix_times();

alter table public.comment_votes enable row level security;
alter table public.follows       enable row level security;
alter table public.bookmarks     enable row level security;
alter table public.poll_votes    enable row level security;
alter table public.stories       enable row level security;
alter table public.notifications enable row level security;

drop policy if exists cvotes_read on public.comment_votes;
drop policy if exists cvotes_own  on public.comment_votes;
create policy cvotes_read on public.comment_votes for select to authenticated using (auth.uid() is not null);
create policy cvotes_own  on public.comment_votes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists follows_read   on public.follows;
drop policy if exists follows_insert on public.follows;
drop policy if exists follows_delete on public.follows;
create policy follows_read   on public.follows for select to authenticated using (auth.uid() is not null);
create policy follows_insert on public.follows for insert to authenticated with check (follower_id = auth.uid());
create policy follows_delete on public.follows for delete to authenticated using (follower_id = auth.uid());

drop policy if exists bookmarks_own on public.bookmarks;
create policy bookmarks_own on public.bookmarks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Poll votes are secret: you see only your own; totals come from post_poll_results(). One vote per poll, no changes.
drop policy if exists pvotes_read   on public.poll_votes;
drop policy if exists pvotes_insert on public.poll_votes;
create policy pvotes_read   on public.poll_votes for select to authenticated using (user_id = auth.uid());
create policy pvotes_insert on public.poll_votes for insert to authenticated with check (user_id = auth.uid()
  and exists (select 1 from public.posts p where p.id = post_id and p.poll is not null and not p.hidden
    and option < jsonb_array_length(p.poll->'options')
    and (p.poll->>'ends_at' is null or (p.poll->>'ends_at')::timestamptz > now())));

drop policy if exists stories_read   on public.stories;
drop policy if exists stories_insert on public.stories;
drop policy if exists stories_delete on public.stories;
create policy stories_read   on public.stories for select to authenticated using (expires_at > now() or author_id = auth.uid() or public.is_founder());
create policy stories_insert on public.stories for insert to authenticated with check (author_id = auth.uid());
create policy stories_delete on public.stories for delete to authenticated using (author_id = auth.uid() or public.is_founder());

-- Notifications are written only by the triggers below; you read and clear your own
drop policy if exists notif_read   on public.notifications;
drop policy if exists notif_update on public.notifications;
drop policy if exists notif_delete on public.notifications;
create policy notif_read   on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notif_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

-- Poll totals for a page of posts: { "<post id>": {counts: [..], total, mine} }
create or replace function public.post_poll_results(p_posts uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(x.id, jsonb_build_object('counts', x.counts, 'total', x.total, 'mine', x.mine)), '{}'::jsonb)
  from (
    select p.id,
      (select coalesce(jsonb_agg((select count(*) from public.poll_votes v where v.post_id = p.id and v.option = i) order by i), '[]'::jsonb)
         from generate_series(0, jsonb_array_length(p.poll->'options') - 1) i) counts,
      (select count(*) from public.poll_votes v where v.post_id = p.id) total,
      (select v.option from public.poll_votes v where v.post_id = p.id and v.user_id = auth.uid()) mine
    from public.posts p
    where p.id = any(p_posts) and p.poll is not null and auth.uid() is not null
      and (not p.hidden or p.author_id = auth.uid() or public.is_founder())
  ) x
$$;
grant execute on function public.post_poll_results(uuid[]) to authenticated;

-- Trending hashtags (only posts the caller can see count)
create or replace function public.community_trending(p_days int default 7) returns table (tag text, n bigint)
language sql stable set search_path = public as $$
  select t, count(*) from public.posts, unnest(hashtags) t
  where created_at > now() - make_interval(days => p_days)
  group by t order by 2 desc, 1 limit 10
$$;
grant execute on function public.community_trending(int) to authenticated;

-- Notifications
create or replace function public.community_notify(p_user uuid, p_actor uuid, p_kind text, p_post uuid, p_comment uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_user = p_actor then return; end if;
  if p_kind in ('like', 'follow') then   -- like, unlike, like again: one notification
    delete from public.notifications where user_id = p_user and actor_id = p_actor and kind = p_kind and post_id is not distinct from p_post;
  end if;
  insert into public.notifications (user_id, actor_id, kind, post_id, comment_id) values (p_user, p_actor, p_kind, p_post, p_comment);
end $$;
create or replace function public.community_mentions(p_text text, p_actor uuid, p_post uuid, p_comment uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select distinct pr.id from (
      select rtrim(lower(m[2]), '.') u from regexp_matches(coalesce(p_text, ''), '(^|[^A-Za-z0-9_.])@([A-Za-z0-9._]{3,30})', 'g') m limit 10) s
    join public.profiles pr on pr.username = s.u loop
    perform public.community_notify(r.id, p_actor, 'mention', p_post, p_comment);
  end loop;
end $$;
revoke execute on function public.community_notify(uuid, uuid, text, uuid, uuid) from public, anon, authenticated;
revoke execute on function public.community_mentions(text, uuid, uuid, uuid) from public, anon, authenticated;

create or replace function public.community_on_like() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.community_notify((select author_id from public.posts where id = new.post_id), new.user_id, 'like', new.post_id, null);
  return null;
end $$;
create or replace function public.community_on_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare post_author uuid; parent_author uuid;
begin
  select author_id into post_author from public.posts where id = new.post_id;
  if new.parent_id is not null then
    select author_id into parent_author from public.comments where id = new.parent_id;
    perform public.community_notify(parent_author, new.author_id, 'reply', new.post_id, new.id);
  end if;
  if post_author is distinct from parent_author then
    perform public.community_notify(post_author, new.author_id, 'comment', new.post_id, new.id);
  end if;
  perform public.community_mentions(new.body, new.author_id, new.post_id, new.id);
  return null;
end $$;
create or replace function public.community_on_post() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.quote_of is not null then
      perform public.community_notify((select author_id from public.posts where id = new.quote_of), new.author_id, 'quote', new.id, null);
    end if;
    perform public.community_mentions(coalesce(new.title, '') || ' ' || new.body, new.author_id, new.id, null);
  elsif new.accepted_comment_id is not null and new.accepted_comment_id is distinct from old.accepted_comment_id then
    perform public.community_notify((select author_id from public.comments where id = new.accepted_comment_id), new.author_id, 'accepted', new.id, new.accepted_comment_id);
  end if;
  return null;
end $$;
create or replace function public.community_on_follow() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.community_notify(new.followee_id, new.follower_id, 'follow', null, null);
  return null;
end $$;
revoke execute on function public.community_on_like() from public, anon, authenticated;
revoke execute on function public.community_on_comment() from public, anon, authenticated;
revoke execute on function public.community_on_post() from public, anon, authenticated;
revoke execute on function public.community_on_follow() from public, anon, authenticated;

drop trigger if exists post_likes_notify on public.post_likes;
create trigger post_likes_notify after insert on public.post_likes for each row execute function public.community_on_like();
drop trigger if exists comments_notify on public.comments;
create trigger comments_notify after insert on public.comments for each row execute function public.community_on_comment();
drop trigger if exists posts_notify on public.posts;
create trigger posts_notify after insert or update of accepted_comment_id on public.posts for each row execute function public.community_on_post();
drop trigger if exists follows_notify on public.follows;
create trigger follows_notify after insert on public.follows for each row execute function public.community_on_follow();

-- =====================================================================
-- PART 13: Founders' photos on the public website
-- The profile picture a founder uploads to ROAR Community is shown wherever the founders are listed
-- (the About page and the Founders' console). Only founders' current profile pictures become readable
-- without signing in; every other Community photo stays private. Needs PART 11. Safe to run again.
-- =====================================================================
create or replace function public.is_founder_avatar(p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles p
    join auth.users u on u.id = p.id
    join public.founders f on f.email = lower(u.email)
    where p.avatar_path = p_path)
$$;
grant execute on function public.is_founder_avatar(text) to anon, authenticated;

create or replace function public.public_founder_photos() returns table (founder_id text, avatar_path text)
language sql stable security definer set search_path = public as $$
  select f.founder_id, p.avatar_path
  from public.founders f
  join auth.users u on lower(u.email) = f.email
  join public.profiles p on p.id = u.id
  where p.avatar_path is not null and f.founder_id is not null
  order by f.founder_id
$$;
grant execute on function public.public_founder_photos() to anon, authenticated;

drop policy if exists community_founder_photos on storage.objects;
create policy community_founder_photos on storage.objects for select to anon, authenticated
  using (bucket_id = 'community' and public.is_founder_avatar(name));

-- =====================================================================
-- PART 14: renaming founders safely, and the public list of founders
-- * Usernames are stored in lower case and matched without regard to case ("Arshida.P" = "arshida.p").
-- * When a founder's username (and so their login address) changes, their login moves with it,
--   along with their votes and the records they created, so they can still sign in and set a password.
-- * Repairs any founder whose username was changed before this part existed.
-- * public_founders(): names, roles and photos for the public website, so a change in the console
--   shows everywhere without editing the site.
-- Safe to run again.
-- =====================================================================
create or replace function public.founders_normalise() returns trigger
language plpgsql as $$
begin
  new.username := lower(trim(new.username));
  new.email := lower(trim(new.email));
  return new;
end $$;
drop trigger if exists founders_normalise on public.founders;
create trigger founders_normalise before insert or update on public.founders
  for each row execute function public.founders_normalise();

-- Move a founder's login and records from one address to another
create or replace function public.founder_move_login(p_old text, p_new text, p_founder_id text, p_name text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare uid uuid;
begin
  if p_old is null or p_new is null or lower(p_old) = lower(p_new) then return; end if;
  select id into uid from auth.users where lower(email) = lower(p_new);
  if uid is null then
    select id into uid from auth.users where lower(email) = lower(p_old);
    if uid is null and p_founder_id is not null then   -- found by the Founder ID stored when the login was created
      select id into uid from auth.users where raw_user_meta_data ->> 'founder_id' = p_founder_id
        and lower(email) like '%@founders.roar.invalid' order by created_at limit 1;
    end if;
    if uid is not null then
      update auth.users set email = lower(p_new), updated_at = now(),
        raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('name', p_name, 'founder_id', p_founder_id)
        where id = uid;
      update auth.identities set identity_data = identity_data || jsonb_build_object('email', lower(p_new)), updated_at = now()
        where user_id = uid and provider = 'email';
    end if;
  end if;
  -- Records that point at a founder by address
  update public.votes    set voter_email = lower(p_new) where voter_email = lower(p_old);
  update public.motions  set created_by  = lower(p_new) where created_by  = lower(p_old);
  update public.surveys  set created_by  = lower(p_new) where created_by  = lower(p_old);
  update public.members  set reviewed_by = lower(p_new) where reviewed_by = lower(p_old);
end $$;
revoke execute on function public.founder_move_login(text, text, text, text) from public, anon, authenticated;

create or replace function public.founders_follow_rename() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.email is distinct from old.email then
    perform public.founder_move_login(old.email, new.email, new.founder_id, new.name);
  end if;
  return new;
end $$;
revoke execute on function public.founders_follow_rename() from public, anon, authenticated;
drop trigger if exists founders_follow_rename on public.founders;
create trigger founders_follow_rename after update of email on public.founders
  for each row execute function public.founders_follow_rename();

-- Look up usernames without regard to case
create or replace function public.founder_login_status(p_username text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select case when f.password_set then 'password' else 'choose_password' end
                   from public.founders f where lower(f.username) = lower(trim(p_username))), 'unknown')
$$;
create or replace function public.founder_first_login(p_username text, p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare f public.founders;
begin
  if char_length(coalesce(p_password, '')) < 10 then raise exception 'Use at least 10 characters.'; end if;
  select * into f from public.founders where lower(username) = lower(trim(p_username)) for update;
  if f.email is null then raise exception 'That username is not on the Founders'' Council list.'; end if;
  if f.password_set then raise exception 'This account already has a password. Sign in with it, or ask the Chairman to reset it.'; end if;
  if not exists (select 1 from auth.users where lower(email) = f.email) then   -- login still under an older address: bring it back
    perform public.founder_move_login('missing@founders.roar.invalid', f.email, f.founder_id, f.name);
  end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where lower(email) = f.email;
  if not found then raise exception 'This founder''s login could not be found. Ask the Chairman to check the Founders page.'; end if;
  update public.founders set password_set = true where email = f.email;
end $$;
drop function if exists public.founder_reset_password(text);
create or replace function public.founder_reset_password(p_username text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare f public.founders;
begin
  if not public.can_reset_passwords() then raise exception 'Only the Chairman can reset passwords.'; end if;
  select * into f from public.founders where lower(username) = lower(trim(p_username)) for update;
  if f.email is null then raise exception 'Unknown username.'; end if;
  update auth.users set encrypted_password = crypt(gen_random_uuid()::text || clock_timestamp()::text, gen_salt('bf')), updated_at = now() where lower(email) = f.email;
  update public.founders set password_set = false where email = f.email;
end $$;
create or replace function public.founder_set_password(p_username text, p_password text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare f public.founders;
begin
  if not public.can_reset_passwords() then raise exception 'Only the Chairman can change other founders'' passwords.'; end if;
  if char_length(coalesce(p_password, '')) < 10 then raise exception 'Use at least 10 characters.'; end if;
  select * into f from public.founders where lower(username) = lower(trim(p_username)) for update;
  if f.email is null then raise exception 'Unknown username.'; end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where lower(email) = f.email;
  if not found then raise exception 'This founder''s login could not be found.'; end if;
  update public.founders set password_set = true where email = f.email;
end $$;

-- Repair: founders whose username was changed before this part existed get their login back
do $$
declare f record;
begin
  for f in select * from public.founders fo where not exists (select 1 from auth.users u where lower(u.email) = fo.email) loop
    perform public.founder_move_login('unknown@founders.roar.invalid', f.email, f.founder_id, f.name);
  end loop;
end $$;
-- Founders with still no login at all (never created): create one, as PART 10 does
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                        raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                        confirmation_token, email_change, email_change_token_new, recovery_token)
select '00000000-0000-0000-0000-000000000000', gen_random_uuid(), 'authenticated', 'authenticated', f.email,
       crypt(gen_random_uuid()::text || clock_timestamp()::text, gen_salt('bf')), now(),
       '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', f.name, 'founder_id', f.founder_id),
       now(), now(), '', '', '', ''
from public.founders f where not exists (select 1 from auth.users u where lower(u.email) = f.email);
insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text, jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true), 'email', now(), now(), now()
from auth.users u join public.founders f on lower(u.email) = f.email
where not exists (select 1 from auth.identities i where i.user_id = u.id and i.provider = 'email');

-- Founder ID sign-in (FC-06) is resolved by the database, so renaming a founder never breaks it
create or replace function public.founder_username(p_login text) returns text
language sql stable security definer set search_path = public as $$
  select f.username from public.founders f
  where lower(f.username) = lower(trim(p_login))
     or upper(replace(f.founder_id, ' ', '')) = upper(regexp_replace(trim(p_login), '^fc-?0?([1-9])$', 'FC-0\1', 'i'))
  order by (lower(f.username) = lower(trim(p_login))) desc
  limit 1
$$;
grant execute on function public.founder_username(text) to anon, authenticated;

-- The public list of founders (names, roles and Community photos) for the website
create or replace function public.public_founders() returns table (founder_id text, name text, cabinet_role text, avatar_path text, sort int)
language sql stable security definer set search_path = public as $$
  select f.founder_id, f.name, f.cabinet_role, p.avatar_path, f.sort::int
  from public.founders f
  left join auth.users u on lower(u.email) = f.email
  left join public.profiles p on p.id = u.id
  where f.founder_id is not null
  order by f.sort nulls last, f.founder_id
$$;
grant execute on function public.public_founders() to anon, authenticated;

-- =====================================================================
-- PART 15: My ROAR — mentorship, CME and certificates, research projects,
-- job alerts and email notifications, and online payments
-- Needs PARTs 1-14. Safe to run again.
-- =====================================================================

-- ---------------------------------------------------------------- Mentorship
-- Experienced members offer to mentor; the Founders' Council approves each mentor before they are listed.
create table if not exists public.mentors (
  user_id      uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 80),
  headline     text check (char_length(headline) <= 160),            -- e.g. "Consultant, thoracic and SBRT"
  areas        text[] not null default '{}' check (cardinality(areas) <= 10),
  offers       text[] not null default '{}' check (cardinality(offers) <= 8 and offers <@ array['CV review','Fellowship guidance','Exam preparation','Research','Career planning','Observership','Wellbeing']),
  institution  text check (char_length(institution) <= 200),
  city         text check (char_length(city) <= 80),
  capacity     int not null default 2 check (capacity between 0 and 10),
  bio          text check (char_length(bio) <= 1200),
  status       text not null default 'pending' check (status in ('pending','approved','paused')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create table if not exists public.mentorship_requests (
  id          uuid primary key default gen_random_uuid(),
  mentee_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  mentee_name text not null check (char_length(mentee_name) between 2 and 120),
  mentor_id   uuid not null references public.mentors(user_id) on delete cascade,
  topic       text not null check (topic in ('CV review','Fellowship guidance','Exam preparation','Research','Career planning','Observership','Wellbeing')),
  message     text not null check (char_length(message) between 10 and 2000),
  status      text not null default 'pending' check (status in ('pending','accepted','declined','closed','withdrawn')),
  mentor_note text check (char_length(mentor_note) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (mentee_id <> mentor_id)
);
create index if not exists mentorship_mentor_idx on public.mentorship_requests (mentor_id, status);
create index if not exists mentorship_mentee_idx on public.mentorship_requests (mentee_id, created_at desc);

create or replace function public.mentors_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if public.is_founder() then return new; end if;
  if tg_op = 'INSERT' then new.status := 'pending'; new.user_id := auth.uid(); return new; end if;
  -- A mentor can pause or resume themselves, but only founders approve
  if not (old.status in ('approved','paused') and new.status in ('approved','paused')) then new.status := old.status; end if;
  new.user_id := old.user_id; new.created_at := old.created_at;
  return new;
end $$;
drop trigger if exists mentors_guard on public.mentors;
create trigger mentors_guard before insert or update on public.mentors for each row execute function public.mentors_guard();

create or replace function public.mentorship_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare m public.mentors; open_count int;
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    select * into m from public.mentors where user_id = new.mentor_id;
    if m.user_id is null or m.status <> 'approved' then raise exception 'That mentor is not taking requests right now.'; end if;
    select count(*) into open_count from public.mentorship_requests where mentee_id = new.mentee_id and status = 'pending';
    if open_count >= 3 then raise exception 'You already have 3 requests waiting for an answer. Withdraw one, or wait for a reply.'; end if;
    new.status := 'pending'; new.mentor_note := null;
    return new;
  end if;
  if public.is_founder() then return new; end if;
  new.mentee_id := old.mentee_id; new.mentor_id := old.mentor_id; new.topic := old.topic; new.message := old.message;
  new.mentee_name := old.mentee_name; new.created_at := old.created_at;
  if auth.uid() = old.mentor_id then
    if new.status not in ('accepted','declined','closed') or (old.status not in ('pending','accepted') ) then new.status := old.status; end if;
  elsif auth.uid() = old.mentee_id then
    new.mentor_note := old.mentor_note;
    if new.status not in ('withdrawn','closed') or old.status not in ('pending','accepted') then new.status := old.status; end if;
  else
    raise exception 'Not your request.';
  end if;
  return new;
end $$;
drop trigger if exists mentorship_guard on public.mentorship_requests;
create trigger mentorship_guard before insert or update on public.mentorship_requests for each row execute function public.mentorship_guard();

alter table public.mentors enable row level security;
alter table public.mentorship_requests enable row level security;
drop policy if exists mentors_read on public.mentors;
drop policy if exists mentors_own on public.mentors;
drop policy if exists mentors_edit on public.mentors;
drop policy if exists mentors_founders on public.mentors;
create policy mentors_read on public.mentors for select to authenticated using (status = 'approved' or user_id = auth.uid() or public.is_founder());
create policy mentors_own on public.mentors for insert to authenticated with check (user_id = auth.uid());
create policy mentors_edit on public.mentors for update to authenticated using (user_id = auth.uid() or public.is_founder()) with check (user_id = auth.uid() or public.is_founder());
create policy mentors_founders on public.mentors for delete to authenticated using (user_id = auth.uid() or public.is_founder());
drop policy if exists mreq_read on public.mentorship_requests;
drop policy if exists mreq_insert on public.mentorship_requests;
drop policy if exists mreq_update on public.mentorship_requests;
create policy mreq_read on public.mentorship_requests for select to authenticated using (mentee_id = auth.uid() or mentor_id = auth.uid() or public.is_founder());
create policy mreq_insert on public.mentorship_requests for insert to authenticated with check (mentee_id = auth.uid());
create policy mreq_update on public.mentorship_requests for update to authenticated using (mentee_id = auth.uid() or mentor_id = auth.uid() or public.is_founder()) with check (true);

-- Once a request is accepted, mentor and mentee can see each other's email address
create or replace function public.mentorship_contacts(p_request uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('mentee_email', me.email, 'mentor_email', mo.email)
  from public.mentorship_requests r join auth.users me on me.id = r.mentee_id join auth.users mo on mo.id = r.mentor_id
  where r.id = p_request and r.status = 'accepted' and auth.uid() in (r.mentee_id, r.mentor_id)
$$;
grant execute on function public.mentorship_contacts(uuid) to authenticated;

-- ---------------------------------------------------------------- CME: check-in codes, attendance, certificates, personal log
alter table public.events add column if not exists cme_hours numeric(4,1) check (cme_hours is null or cme_hours between 0 and 100);

-- Check-in codes are secret, so they live in their own founders-only table
create table if not exists public.event_checkins (
  event_id   uuid primary key references public.events(id) on delete cascade,
  code       text not null check (code ~ '^[A-Za-z0-9-]{4,20}$'),
  opens_at   timestamptz,
  closes_at  timestamptz
);
alter table public.event_checkins enable row level security;
drop policy if exists checkins_founders on public.event_checkins;
create policy checkins_founders on public.event_checkins for all using (public.is_founder()) with check (public.is_founder());

create table if not exists public.attendance (
  id                 uuid primary key default gen_random_uuid(),
  event_id           uuid not null references public.events(id) on delete cascade,
  user_id            uuid not null references auth.users(id) on delete cascade,
  name_on_certificate text not null check (char_length(name_on_certificate) between 2 and 120),
  method             text not null default 'code' check (method in ('code','founder')),
  certificate_no     text not null unique default ('ROAR-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYY') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 8))),
  created_at         timestamptz not null default now(),
  unique (event_id, user_id)
);
alter table public.attendance enable row level security;
drop policy if exists attendance_read on public.attendance;
drop policy if exists attendance_founders on public.attendance;
create policy attendance_read on public.attendance for select to authenticated using (user_id = auth.uid() or public.is_founder());
create policy attendance_founders on public.attendance for all to authenticated using (public.is_founder()) with check (public.is_founder());

-- A member checks in with the code shown during a ROAR session and gets a numbered certificate
create or replace function public.event_checkin(p_event uuid, p_code text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare c public.event_checkins; e public.events; existing text;
begin
  if auth.uid() is null then raise exception 'Sign in to check in.'; end if;
  select * into e from public.events where id = p_event and published;
  if e.id is null then raise exception 'That session was not found.'; end if;
  select * into c from public.event_checkins where event_id = p_event;
  if c.event_id is null or upper(trim(p_code)) <> upper(c.code) then raise exception 'That code is not right. Check the code shown in the session.'; end if;
  if (c.opens_at is not null and now() < c.opens_at) or (c.closes_at is not null and now() > c.closes_at) then raise exception 'Check-in for this session is closed.'; end if;
  select certificate_no into existing from public.attendance where event_id = p_event and user_id = auth.uid();
  if existing is not null then return existing; end if;
  insert into public.attendance (event_id, user_id, name_on_certificate, method)
    values (p_event, auth.uid(), coalesce(nullif(trim(p_name), ''), 'ROAR member'), 'code') returning certificate_no into existing;
  return existing;
end $$;
grant execute on function public.event_checkin(uuid, text, text) to authenticated;

-- Founders can record attendance for someone who could not check in
create or replace function public.founder_mark_attendance(p_event uuid, p_email text, p_name text) returns text
language plpgsql security definer set search_path = public as $$
declare uid uuid; no text;
begin
  if not public.is_founder() then raise exception 'Only founders can record attendance.'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then raise exception 'No ROAR account uses that email address.'; end if;
  insert into public.attendance (event_id, user_id, name_on_certificate, method) values (p_event, uid, p_name, 'founder')
    on conflict (event_id, user_id) do update set name_on_certificate = excluded.name_on_certificate
    returning certificate_no into no;
  return no;
end $$;
grant execute on function public.founder_mark_attendance(uuid, text, text) to authenticated;

-- Anyone can check that a certificate is genuine (no email or account details are shown)
create or replace function public.verify_certificate(p_no text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('certificate_no', a.certificate_no, 'name', a.name_on_certificate, 'event', e.title, 'kind', e.kind,
    'starts_on', e.starts_on, 'ends_on', e.ends_on, 'format', e.format, 'cme_hours', e.cme_hours, 'issued', a.created_at)
  from public.attendance a join public.events e on e.id = a.event_id
  where a.certificate_no = upper(trim(p_no))
$$;
grant execute on function public.verify_certificate(text) to anon, authenticated;

-- A member's own record of learning, including activities outside ROAR
create table if not exists public.cme_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title         text not null check (char_length(title) between 2 and 300),
  provider      text check (char_length(provider) <= 200),
  category      text not null default 'Conference' check (category in ('Conference','Workshop','Course','Webinar','Journal club','Teaching','Research','Other')),
  activity_date date not null,
  hours         numeric(4,1) not null check (hours > 0 and hours <= 100),
  evidence_url  text check (evidence_url is null or evidence_url ~* '^https?://'),
  notes         text check (char_length(notes) <= 1000),
  created_at    timestamptz not null default now()
);
alter table public.cme_entries enable row level security;
drop policy if exists cme_own on public.cme_entries;
create policy cme_own on public.cme_entries for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------- Research projects (the Research Collective)
create table if not exists public.research_projects (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 3 and 300),
  summary     text not null check (char_length(summary) between 10 and 3000),
  area        text check (char_length(area) <= 80),
  lead        text check (char_length(lead) <= 200),
  status      text not null default 'recruiting' check (status in ('proposed','recruiting','ongoing','completed','published')),
  sites_wanted int check (sites_wanted between 0 and 500),
  link_url    text check (link_url is null or link_url ~* '^https?://'),
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);
create table if not exists public.research_interest (
  id          uuid primary key default gen_random_uuid(),
  project_id  uuid not null references public.research_projects(id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 2 and 120),
  institution text check (char_length(institution) <= 200),
  role        text check (char_length(role) <= 120),
  message     text check (char_length(message) <= 1500),
  created_at  timestamptz not null default now(),
  unique (project_id, user_id)
);
alter table public.research_projects enable row level security;
alter table public.research_interest enable row level security;
drop policy if exists research_read on public.research_projects;
drop policy if exists research_founders on public.research_projects;
create policy research_read on public.research_projects for select to anon, authenticated using (published or public.is_founder());
create policy research_founders on public.research_projects for all to authenticated using (public.is_founder()) with check (public.is_founder());
drop policy if exists rinterest_own on public.research_interest;
drop policy if exists rinterest_founders on public.research_interest;
create policy rinterest_own on public.research_interest for all to authenticated using (user_id = auth.uid() or public.is_founder()) with check (user_id = auth.uid());

-- ---------------------------------------------------------------- Notification settings, job alerts and the email outbox
create table if not exists public.alert_prefs (
  user_id          uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  email_jobs       boolean not null default false,
  job_kinds        text[] not null default '{}',
  job_keywords     text check (char_length(job_keywords) <= 200),
  email_mentorship boolean not null default true,
  email_events     boolean not null default false,
  updated_at       timestamptz not null default now()
);
alter table public.alert_prefs enable row level security;
drop policy if exists alerts_own on public.alert_prefs;
create policy alerts_own on public.alert_prefs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Emails waiting to be sent. Written only by the triggers below; sent by the send-email function
-- (supabase/functions/send-email) once an email service is connected. Nobody can read or change it except founders.
create table if not exists public.email_outbox (
  id         uuid primary key default gen_random_uuid(),
  to_user    uuid references auth.users(id) on delete cascade,
  to_email   text not null,
  kind       text not null,
  subject    text not null,
  body       text not null,
  link       text,
  created_at timestamptz not null default now(),
  sent_at    timestamptz,
  error      text
);
create index if not exists email_outbox_unsent on public.email_outbox (created_at) where sent_at is null;
alter table public.email_outbox enable row level security;
drop policy if exists outbox_founders on public.email_outbox;
create policy outbox_founders on public.email_outbox for select to authenticated using (public.is_founder());

create or replace function public.queue_email(p_user uuid, p_kind text, p_subject text, p_body text, p_link text) returns void
language plpgsql security definer set search_path = public as $$
declare addr text;
begin
  select email into addr from auth.users where id = p_user;
  if addr is null or addr like '%.invalid' then return; end if;     -- founders' sign-in addresses can't receive email
  insert into public.email_outbox (to_user, to_email, kind, subject, body, link) values (p_user, addr, p_kind, p_subject, p_body, p_link);
end $$;
revoke execute on function public.queue_email(uuid, text, text, text, text) from public, anon, authenticated;

create or replace function public.mentorship_emails() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if coalesce((select email_mentorship from public.alert_prefs where user_id = new.mentor_id), true) then
      perform public.queue_email(new.mentor_id, 'mentor_request', 'New mentorship request: ' || new.topic,
        new.mentee_name || ' would like your help with ' || lower(new.topic) || E'.\n\n' || new.message, 'portal/#mentorship');
    end if;
  elsif new.status is distinct from old.status and new.status in ('accepted','declined') then
    if coalesce((select email_mentorship from public.alert_prefs where user_id = new.mentee_id), true) then
      perform public.queue_email(new.mentee_id, 'mentor_reply', 'Your mentorship request was ' || new.status,
        'Your request for help with ' || lower(new.topic) || ' was ' || new.status || '.' || coalesce(E'\n\nNote from your mentor: ' || new.mentor_note, ''), 'portal/#mentorship');
    end if;
  end if;
  return null;
end $$;
drop trigger if exists mentorship_emails on public.mentorship_requests;
create trigger mentorship_emails after insert or update of status on public.mentorship_requests for each row execute function public.mentorship_emails();

-- Job alerts: when a listing is published, members whose alert matches get an email
create or replace function public.job_alert_emails() returns trigger
language plpgsql security definer set search_path = public as $$
declare p record;
begin
  if not new.published or (tg_op = 'UPDATE' and old.published) then return null; end if;
  for p in select * from public.alert_prefs a where a.email_jobs
      and (cardinality(a.job_kinds) = 0 or new.kind = any(a.job_kinds))
      and (coalesce(trim(a.job_keywords), '') = '' or exists (
        select 1 from unnest(string_to_array(lower(a.job_keywords), ',')) k
        where trim(k) <> '' and lower(coalesce(new.title, '') || ' ' || coalesce(new.organisation, '') || ' ' || coalesce(new.location, '') || ' ' || coalesce(new.description, '')) like '%' || trim(k) || '%')) loop
    perform public.queue_email(p.user_id, 'job_alert', 'New ' || lower(new.kind) || ': ' || new.title,
      new.title || coalesce(E'\n' || new.organisation, '') || coalesce(' · ' || new.location, '') || coalesce(E'\nApply by ' || to_char(new.deadline, 'DD Mon YYYY'), ''), 'opportunities.html');
  end loop;
  return null;
end $$;
drop trigger if exists job_alert_emails on public.opportunities;
create trigger job_alert_emails after insert or update of published on public.opportunities for each row execute function public.job_alert_emails();
revoke execute on function public.mentorship_emails() from public, anon, authenticated;
revoke execute on function public.job_alert_emails() from public, anon, authenticated;

-- ---------------------------------------------------------------- Online payments (Razorpay), switched on once ROAR has an account
-- Rows are created and updated only by the payment functions (supabase/functions/razorpay-*), never by the website.
create table if not exists public.payments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  member_id   uuid references public.members(id) on delete set null,
  purpose     text not null default 'membership',
  plan        text,
  amount_paise int not null check (amount_paise > 0),
  currency    text not null default 'INR',
  order_id    text unique,
  payment_id  text,
  status      text not null default 'created' check (status in ('created','paid','failed')),
  created_at  timestamptz not null default now(),
  paid_at     timestamptz
);
alter table public.payments enable row level security;
drop policy if exists payments_read on public.payments;
create policy payments_read on public.payments for select to authenticated using (user_id = auth.uid() or public.is_founder());

-- Members guard, with the exception for confirmed online payments (see record_online_payment below)
create or replace function public.protect_member_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('roar.trusted', true) = '1' then return new; end if;   -- set only by record_online_payment()
  if public.is_founder() then
    if tg_op = 'UPDATE' and new.status = 'approved' and old.status is distinct from 'approved' then
      new.approved_at := coalesce(new.approved_at, now());
      new.reviewed_by := public.my_email();
      if new.member_no is null then new.member_no := 'ROAR-' || lpad(nextval('public.member_no_seq')::text, 4, '0'); end if;
    end if;
    if new.status = 'rejected' and coalesce(trim(new.rejection_reason), '') = '' then
      raise exception 'A refusal must give reasons (Article 10)';
    end if;
    if new.plan = 'founding' and (select count(*) from public.members where plan = 'founding' and id <> new.id) >= 20 then
      raise exception 'All 20 Founding Member places are taken';
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.email := public.my_email();
    new.status := 'submitted'; new.category := null; new.member_no := null; new.approved_at := null;
    new.reviewed_by := null; new.rejection_reason := null; new.paid_until := null; new.payment_ref := null;
    new.fee_deferred := false; new.clock_pause_months := 0; new.notes := null;
    if new.plan = 'founding' and (select count(*) from public.members where plan = 'founding') >= 20 then
      new.plan := 'lifetime';
    end if;
    return new;
  end if;

  -- UPDATE by the member themself
  new.user_id := old.user_id; new.email := old.email; new.category := old.category; new.member_no := old.member_no;
  new.approved_at := old.approved_at; new.reviewed_by := old.reviewed_by; new.paid_until := old.paid_until;
  new.payment_ref := old.payment_ref; new.fee_deferred := old.fee_deferred; new.clock_pause_months := old.clock_pause_months;
  new.notes := old.notes; new.rejection_reason := old.rejection_reason;
  if old.status = 'approved' then
    -- training dates and plan are locked once verified
    new.pg_start := old.pg_start; new.pg_completion := old.pg_completion; new.plan := old.plan;
    new.id_card_path := old.id_card_path; new.proof_path := old.proof_path; new.applying_as := old.applying_as;
    new.status := old.status;
  elsif old.status = 'rejected' and new.status = 'submitted' then
    null; -- resubmitting or appealing is allowed
  else
    new.status := old.status;
  end if;
  if new.plan = 'founding' and old.plan <> 'founding' then new.plan := old.plan; end if;
  return new;
end $$;

-- Online payments are recorded by the payment function only (it runs with the service key, never from the website).
-- The members guard trusts a change only when record_online_payment() has set the flag for that one transaction.
create or replace function public.record_online_payment(p_order text, p_payment text) returns void
language plpgsql security definer set search_path = public as $$
declare pay public.payments; m public.members; fy date;
begin
  select * into pay from public.payments where order_id = p_order for update;
  if pay.id is null then raise exception 'Unknown order'; end if;
  if pay.status = 'paid' then return; end if;
  update public.payments set status = 'paid', payment_id = p_payment, paid_at = now() where id = pay.id;
  select * into m from public.members where id = pay.member_id;
  if m.id is null then return; end if;
  fy := make_date(extract(year from (now() at time zone 'Asia/Kolkata'))::int + case when extract(month from (now() at time zone 'Asia/Kolkata')) >= 4 then 1 else 0 end, 3, 31);
  perform set_config('roar.trusted', '1', true);
  update public.members set payment_ref = 'Razorpay ' || p_payment,
    paid_until = case when m.plan = 'annual' then greatest(coalesce(m.paid_until, fy), fy) else m.paid_until end
    where id = m.id;
  perform set_config('roar.trusted', '', true);
end $$;
revoke execute on function public.record_online_payment(text, text) from public, anon, authenticated;
grant execute on function public.record_online_payment(text, text) to service_role;

-- =====================================================================
-- PART 16: ROAR Academy (members only)
-- The study notes, quiz, dose constraints and guidelines from the Beacon Oncology project live in a
-- private storage bucket that only signed-in accounts can read (built by tools/build_academy.py).
-- Founders upload new versions. Members' reading and quiz progress is private to each member.
-- Safe to run again.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('academy', 'academy', false, 20971520, array['application/json'])
on conflict (id) do nothing;
drop policy if exists academy_read on storage.objects;
drop policy if exists academy_founders_insert on storage.objects;
drop policy if exists academy_founders_update on storage.objects;
drop policy if exists academy_founders_delete on storage.objects;
create policy academy_read on storage.objects for select to authenticated
  using (bucket_id = 'academy' and auth.uid() is not null);
create policy academy_founders_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'academy' and public.is_founder());
create policy academy_founders_update on storage.objects for update to authenticated
  using (bucket_id = 'academy' and public.is_founder()) with check (bucket_id = 'academy' and public.is_founder());
create policy academy_founders_delete on storage.objects for delete to authenticated
  using (bucket_id = 'academy' and public.is_founder());

-- Reading progress: each member marks a note read, to revise, or known
create table if not exists public.study_progress (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  note_key   text not null check (char_length(note_key) between 3 and 160),
  status     text not null check (status in ('read','revise','known')),
  updated_at timestamptz not null default now(),
  primary key (user_id, note_key)
);
-- Quiz progress: how often each question was answered right or missed, so members can revisit the ones they missed
create table if not exists public.quiz_progress (
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  question_id text not null check (char_length(question_id) between 3 and 200),
  right_count int not null default 0 check (right_count >= 0),
  wrong_count int not null default 0 check (wrong_count >= 0),
  last_result boolean,
  updated_at  timestamptz not null default now(),
  primary key (user_id, question_id)
);
alter table public.study_progress enable row level security;
alter table public.quiz_progress enable row level security;
drop policy if exists study_own on public.study_progress;
drop policy if exists quiz_own on public.quiz_progress;
create policy study_own on public.study_progress for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy quiz_own on public.quiz_progress for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- =====================================================================
-- PART 17: ROAR Academy for members (free preview for other accounts) and study tools
--   * Storage: index.json and preview/ can be read by any signed-in account; the full library,
--     quiz, constraints and guidelines only by approved members and founders.
--   * Study tools, each row private to its owner: daily activity (streaks), saved notes with a
--     private memo, the exam plan, and mock theory papers.
-- Safe to run again.
-- =====================================================================
create or replace function public.is_member() returns boolean
  language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and exists (select 1 from public.members m where m.user_id = auth.uid() and m.status = 'approved')
$$;
revoke all on function public.is_member() from public;
grant execute on function public.is_member() to authenticated;

drop policy if exists academy_read on storage.objects;
create policy academy_read on storage.objects for select to authenticated
  using (bucket_id = 'academy' and auth.uid() is not null
         and (name = 'index.json' or name like 'preview/%' or public.is_member() or public.is_founder()));

create table if not exists public.academy_activity (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day     date not null default ((now() at time zone 'Asia/Kolkata')::date),
  answers int  not null default 0 check (answers between 0 and 5000),
  notes   int  not null default 0 check (notes between 0 and 1000),
  primary key (user_id, day),
  check (day <= ((now() at time zone 'Asia/Kolkata')::date + 1))
);
create table if not exists public.academy_saved (
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  note_key   text not null check (char_length(note_key) between 3 and 160),
  memo       text check (memo is null or char_length(memo) <= 4000),
  updated_at timestamptz not null default now(),
  primary key (user_id, note_key)
);
create table if not exists public.academy_prefs (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  exam_name  text check (exam_name is null or char_length(exam_name) <= 80),
  exam_date  date,
  daily_goal int not null default 10 check (daily_goal between 1 and 200),
  updated_at timestamptz not null default now()
);
create table if not exists public.academy_mocks (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  taken_at  timestamptz not null default now(),
  minutes   int not null check (minutes between 1 and 600),
  score     numeric(6,1) not null check (score >= 0),
  max_score int not null check (max_score between 1 and 400),
  questions jsonb not null default '[]'::jsonb check (jsonb_typeof(questions) = 'array' and jsonb_array_length(questions) <= 40),
  check (score <= max_score)
);
create index if not exists academy_mocks_user on public.academy_mocks (user_id, taken_at desc);

alter table public.academy_activity enable row level security;
alter table public.academy_saved    enable row level security;
alter table public.academy_prefs    enable row level security;
alter table public.academy_mocks    enable row level security;
drop policy if exists academy_activity_own on public.academy_activity;
drop policy if exists academy_saved_own    on public.academy_saved;
drop policy if exists academy_prefs_own    on public.academy_prefs;
drop policy if exists academy_mocks_own    on public.academy_mocks;
create policy academy_activity_own on public.academy_activity for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy academy_saved_own    on public.academy_saved    for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy academy_prefs_own    on public.academy_prefs    for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy academy_mocks_own    on public.academy_mocks    for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.academy_activity, public.academy_saved, public.academy_prefs, public.academy_mocks from anon;


-- =====================================================================
-- PART 18: Membership certificate and the quarterly ROAR digest
-- * Every approved member can print a membership certificate. Its number
--   (e.g. ROAR-M0001-3F9A2C) includes a check code, so nobody can list
--   members by guessing member numbers.
-- * The Founders' Council writes a digest every three months; approved
--   members get it by email (they can opt out in Settings) and can read
--   past digests in My ROAR.
-- * Removes the training logbook table from an earlier draft.
-- Safe to run again.
-- =====================================================================
drop table if exists public.logbook_entries;

-- ---- Membership certificate
create or replace function public.membership_certificate_no(m public.members) returns text
language sql immutable as $$
  select 'ROAR-M' || substr(m.member_no, 6) || '-' || upper(substr(md5(m.id::text || ':' || m.member_no), 1, 6))
$$;
revoke execute on function public.membership_certificate_no(public.members) from public, anon, authenticated;

create or replace function public.my_membership_certificate() returns text
language sql stable security definer set search_path = public as $$
  select public.membership_certificate_no(m) from public.members m
  where m.user_id = auth.uid() and m.status = 'approved' and m.member_no is not null
  limit 1
$$;
revoke execute on function public.my_membership_certificate() from public, anon;
grant execute on function public.my_membership_certificate() to authenticated;

-- Public check: only an exact certificate number (with its check code) returns anything.
create or replace function public.verify_membership(p_no text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'certificate_no', public.membership_certificate_no(m),
    'name', m.full_name, 'member_no', m.member_no,
    'category', case m.category when 'resident' then 'Ordinary Member (Resident)' when 'young_ro' then 'Ordinary Member (Young Radiation Oncologist)'
                                when 'senior' then 'Senior Member' when 'honorary' then 'Honorary Member' else 'Member' end,
    'founding', m.plan = 'founding',
    'life', m.plan in ('lifetime', 'founding'),
    'since', coalesce(m.approved_at, m.created_at),
    'paid_until', m.paid_until,
    'status', m.status,
    'current', m.status = 'approved' and (m.fee_deferred
               or (m.plan in ('lifetime', 'founding') and m.payment_ref is not null)
               or (m.paid_until is not null and m.paid_until >= (now() at time zone 'Asia/Kolkata')::date)))
  from public.members m
  where m.member_no is not null and m.status in ('approved', 'lapsed')
    and public.membership_certificate_no(m) = upper(trim(p_no))
  limit 1
$$;
grant execute on function public.verify_membership(text) to anon, authenticated;

-- ---- Quarterly digest
alter table public.alert_prefs add column if not exists email_digest boolean not null default true;

create table if not exists public.digests (
  id         uuid primary key default gen_random_uuid(),
  send_on    date not null unique,
  title      text not null check (char_length(title) between 3 and 150),
  intro      text check (intro is null or char_length(intro) <= 4000),
  body       text check (body is null or char_length(body) <= 20000),
  status     text not null default 'draft' check (status in ('draft', 'ready', 'queued')),
  updated_by text,
  updated_at timestamptz not null default now(),
  queued_at  timestamptz,
  queued_by  text,
  recipients int,
  created_at timestamptz not null default now()
);
alter table public.digests enable row level security;
drop policy if exists digests_founders_read on public.digests;
drop policy if exists digests_founders_add  on public.digests;
drop policy if exists digests_founders_edit on public.digests;
drop policy if exists digests_founders_del  on public.digests;
drop policy if exists digests_members_read  on public.digests;
create policy digests_founders_read on public.digests for select to authenticated using (public.is_founder());
create policy digests_founders_add  on public.digests for insert to authenticated with check (public.is_founder() and status in ('draft', 'ready'));
create policy digests_founders_edit on public.digests for update to authenticated
  using (public.is_founder() and status <> 'queued') with check (public.is_founder() and status in ('draft', 'ready'));
create policy digests_founders_del  on public.digests for delete to authenticated using (public.is_founder() and status <> 'queued');
create policy digests_members_read  on public.digests for select to authenticated using (status = 'queued' and public.is_member());
revoke all on public.digests from anon;

-- Send a digest that is marked ready: one email per approved member who hasn't opted out.
create or replace function public.queue_digest(p_id uuid) returns int
language plpgsql security definer set search_path = public as $$
declare d public.digests; n int;
begin
  if not public.is_founder() then raise exception 'Only the Founders'' Council can send the digest.'; end if;
  select * into d from public.digests where id = p_id for update;
  if d.id is null then raise exception 'That digest was not found.'; end if;
  if d.status = 'queued' then raise exception 'This digest has already been sent.'; end if;
  if d.status <> 'ready' then raise exception 'Mark the digest as ready before sending it.'; end if;
  insert into public.email_outbox (to_user, to_email, kind, subject, body, link)
  select m.user_id, u.email, 'digest', d.title, concat_ws(E'\n\n', nullif(d.intro, ''), nullif(d.body, '')), 'portal/#home'
  from public.members m join auth.users u on u.id = m.user_id
  where m.status = 'approved' and u.email not like '%.invalid'
    and not exists (select 1 from public.alert_prefs p where p.user_id = m.user_id and not p.email_digest);
  get diagnostics n = row_count;
  update public.digests set status = 'queued', queued_at = now(), queued_by = public.my_email(), recipients = n where id = p_id;
  return n;
end $$;
revoke execute on function public.queue_digest(uuid) from public, anon;
grant execute on function public.queue_digest(uuid) to authenticated;


-- =====================================================================
-- PART 19: Renewal reminders, payment receipts and referrals
-- * Receipts: a numbered receipt is issued automatically whenever a
--   membership payment is recorded (by the Treasurer or online).
-- * Renewal reminders: annual members get an email 30 days and 7 days
--   before their membership ends, and on the day it ends. A daily job
--   (pg_cron, if available) queues them; founders can also run it.
-- * Referrals: each account has an invite code; applications made from
--   an invite link record who invited them.
-- Safe to run again.
-- =====================================================================
create or replace function public.fee_for(p_plan text) returns int
language sql immutable as $$ select case p_plan when 'annual' then 500 when 'lifetime' then 5000 when 'founding' then 1000 else null end $$;

create sequence if not exists public.receipt_no_seq;
create table if not exists public.receipts (
  id           uuid primary key default gen_random_uuid(),
  receipt_no   text not null unique,
  member_id    uuid references public.members(id) on delete set null,
  user_id      uuid references auth.users(id) on delete set null,
  name         text not null,
  member_no    text,
  plan         text not null,
  amount_inr   int not null check (amount_inr >= 0),
  period_until date,
  payment_ref  text,
  issued_at    timestamptz not null default now(),
  issued_by    text
);
alter table public.receipts enable row level security;
drop policy if exists receipts_read on public.receipts;
create policy receipts_read on public.receipts for select to authenticated using (user_id = auth.uid() or public.is_founder());
revoke all on public.receipts from anon;
revoke insert, update, delete on public.receipts from authenticated;

create or replace function public.issue_receipt() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.payment_ref is null or new.payment_ref is not distinct from old.payment_ref or new.fee_deferred then return new; end if;
  insert into public.receipts (receipt_no, member_id, user_id, name, member_no, plan, amount_inr, period_until, payment_ref, issued_by)
  values ('ROAR-R-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYY') || '-' || lpad(nextval('public.receipt_no_seq')::text, 4, '0'),
          new.id, new.user_id, new.full_name, new.member_no, new.plan, coalesce(public.fee_for(new.plan), 0),
          case when new.plan = 'annual' then new.paid_until else null end, new.payment_ref,
          coalesce(nullif(public.my_email(), ''), 'online payment'));
  return new;
end $$;
drop trigger if exists members_receipt on public.members;
create trigger members_receipt after update of payment_ref on public.members
  for each row execute function public.issue_receipt();

-- ---- Renewal reminders
create table if not exists public.renewal_reminders (
  member_id  uuid not null references public.members(id) on delete cascade,
  paid_until date not null,
  kind       text not null check (kind in ('30d', '7d', '0d')),
  sent_at    timestamptz not null default now(),
  primary key (member_id, paid_until, kind)
);
alter table public.renewal_reminders enable row level security;
drop policy if exists renewal_reminders_founders on public.renewal_reminders;
create policy renewal_reminders_founders on public.renewal_reminders for select to authenticated using (public.is_founder());
revoke all on public.renewal_reminders from anon;

create or replace function public.queue_renewal_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; today date := (now() at time zone 'Asia/Kolkata')::date; k text;
begin
  if auth.uid() is not null and not public.is_founder() then raise exception 'Only the Founders'' Council can run this.'; end if;
  for r in select m.* from public.members m
           where m.status = 'approved' and m.plan = 'annual' and not m.fee_deferred and m.user_id is not null
             and m.paid_until between today and today + 30 loop
    k := case when r.paid_until = today then '0d' when r.paid_until <= today + 7 then '7d' else '30d' end;
    if exists (select 1 from public.renewal_reminders x where x.member_id = r.id and x.paid_until = r.paid_until and x.kind = k) then continue; end if;
    insert into public.renewal_reminders (member_id, paid_until, kind) values (r.id, r.paid_until, k);
    perform public.queue_email(r.user_id, 'renewal',
      case k when '0d' then 'Your ROAR membership ends today' else 'Your ROAR membership ends on ' || to_char(r.paid_until, 'FMDD FMMonth YYYY') end,
      'Dear ' || r.full_name || E',\n\nYour annual ROAR membership (' || coalesce(r.member_no, '') || ') runs until ' || to_char(r.paid_until, 'FMDD FMMonth YYYY')
        || E'. Renew in My ROAR to keep your access to the full Academy, your certificate and your vote.\n\n'
        || E'The annual fee is ₹500. Membership lapses if it is not renewed within three months of the end date.',
      'portal/#membership');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.queue_renewal_reminders() from public, anon;
grant execute on function public.queue_renewal_reminders() to authenticated;

-- ---- Referrals
alter table public.members add column if not exists referred_by text check (referred_by is null or referred_by ~ '^[A-F0-9]{8}$');

create or replace function public.referral_code_for(p_user uuid) returns text
language sql immutable as $$ select upper(substr(md5(p_user::text || ':roar-invite'), 1, 8)) $$;
revoke execute on function public.referral_code_for(uuid) from public, anon, authenticated;

create or replace function public.members_referral_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if not public.is_founder() then new.referred_by := old.referred_by; end if;
    return new;
  end if;
  new.referred_by := upper(nullif(trim(new.referred_by), ''));
  if new.referred_by is not null and (
       new.referred_by = public.referral_code_for(auth.uid())
       or not exists (select 1 from auth.users u where public.referral_code_for(u.id) = new.referred_by)) then
    new.referred_by := null;
  end if;
  return new;
end $$;
drop trigger if exists members_referral on public.members;
create trigger members_referral before insert or update on public.members
  for each row execute function public.members_referral_guard();

create or replace function public.my_referrals() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('code', public.referral_code_for(auth.uid()),
    'applied', (select count(*) from public.members m where m.referred_by = public.referral_code_for(auth.uid())),
    'approved', (select count(*) from public.members m where m.referred_by = public.referral_code_for(auth.uid()) and m.status = 'approved'))
  where auth.uid() is not null
$$;
revoke execute on function public.my_referrals() from public, anon;
grant execute on function public.my_referrals() to authenticated;

-- ---- Daily jobs (renewal reminders), scheduled with pg_cron where the database has it
create or replace function public.daily_jobs() returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.queue_renewal_reminders();
end $$;
revoke execute on function public.daily_jobs() from public, anon, authenticated;

do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    raise notice 'pg_cron is not available here; run public.queue_renewal_reminders() from the console instead';
    return;
  end;
  perform cron.unschedule(jobid) from cron.job where jobname = 'roar-daily';
  perform cron.schedule('roar-daily', '30 2 * * *', 'select public.daily_jobs()');   -- 08:00 IST
exception when others then
  raise notice 'Could not schedule the daily job: %', sqlerrm;
end $$;


-- =====================================================================
-- PART 20: Education, careers, community and Council tools
-- Education:  recorded sessions (with a short quiz that adds CME to the member's log),
--             journal club, exam groups (shared plan, opt-in leaderboard), image questions.
-- Careers:    fellowship application tracker, anonymous pay survey, observership exchange
--             (ROAR Passport), anonymous training-department reviews.
-- Community:  special interest groups and state chapters, Ask an expert, member directory.
-- Council:    reports, bulk email, signed minutes, activity log.
-- Site:       privacy-friendly page counts and browser error reports.
-- Members-only features need an approved membership (is_member()); founders manage content.
-- Safe to run again.
-- =====================================================================
create or replace function public.can_learn() returns boolean
language sql stable security definer set search_path = public as $$ select public.is_member() or public.is_founder() $$;
revoke all on function public.can_learn() from public, anon;
grant execute on function public.can_learn() to authenticated;

-- ---------------------------------------------------------------- Recorded sessions
create table if not exists public.recordings (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 3 and 200),
  speaker     text check (char_length(speaker) <= 200),
  recorded_on date,
  topic       text check (char_length(topic) <= 80),
  video_url   text not null check (video_url ~* '^https://'),
  chapters    text check (char_length(chapters) <= 4000),     -- one per line: "12:30 Target volumes"
  summary     text check (char_length(summary) <= 4000),
  cme_hours   numeric(4,1) check (cme_hours is null or cme_hours between 0 and 20),
  quiz        jsonb not null default '[]'::jsonb,              -- [{"q": "...", "options": ["A","B",...], "answer": 0}]
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  check (jsonb_typeof(quiz) = 'array' and jsonb_array_length(quiz) <= 10)
);
alter table public.recordings enable row level security;
drop policy if exists recordings_read on public.recordings;
drop policy if exists recordings_founders on public.recordings;
create policy recordings_read on public.recordings for select to authenticated using (published and public.can_learn());
create policy recordings_founders on public.recordings for all to authenticated using (public.is_founder()) with check (public.is_founder());
revoke all on public.recordings from anon;

-- Members see the quiz without the answers
create or replace function public.recording_quiz(p_id uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('q', x->>'q', 'options', x->'options') order by n), '[]'::jsonb)
  from public.recordings r, jsonb_array_elements(r.quiz) with ordinality as t(x, n)
  where r.id = p_id and r.published and public.can_learn()
$$;
revoke execute on function public.recording_quiz(uuid) from public, anon;
grant execute on function public.recording_quiz(uuid) to authenticated;

create table if not exists public.recording_views (
  user_id      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  recording_id uuid not null references public.recordings(id) on delete cascade,
  completed_at timestamptz not null default now(),
  primary key (user_id, recording_id)
);
alter table public.recording_views enable row level security;
drop policy if exists recording_views_own on public.recording_views;
create policy recording_views_own on public.recording_views for select to authenticated using (user_id = auth.uid() or public.is_founder());
revoke all on public.recording_views from anon;
revoke insert, update, delete on public.recording_views from authenticated;

-- Finishing a recording: every quiz answer must be right; CME hours go into the member's own log
create or replace function public.complete_recording(p_id uuid, p_answers int[]) returns int
language plpgsql security definer set search_path = public as $$
declare r public.recordings; wrong int;
begin
  if not public.can_learn() then raise exception 'Recorded sessions are for ROAR members.'; end if;
  select * into r from public.recordings where id = p_id and published;
  if r.id is null then raise exception 'That recording was not found.'; end if;
  select count(*) into wrong from jsonb_array_elements(r.quiz) with ordinality as t(x, n)
    where coalesce(p_answers[n::int], -1) <> (x->>'answer')::int;
  if wrong > 0 then return wrong; end if;
  if exists (select 1 from public.recording_views where user_id = auth.uid() and recording_id = p_id) then return 0; end if;
  insert into public.recording_views (user_id, recording_id) values (auth.uid(), p_id);
  if coalesce(r.cme_hours, 0) > 0 then
    insert into public.cme_entries (user_id, title, provider, category, activity_date, hours, notes)
    values (auth.uid(), left('ROAR recording: ' || r.title, 300), 'ROAR', 'Webinar', (now() at time zone 'Asia/Kolkata')::date, r.cme_hours, 'Watched the recording and answered its questions.');
  end if;
  return 0;
end $$;
revoke execute on function public.complete_recording(uuid, int[]) from public, anon;
grant execute on function public.complete_recording(uuid, int[]) to authenticated;

-- ---------------------------------------------------------------- Journal club
create table if not exists public.journal_clubs (
  id          uuid primary key default gen_random_uuid(),
  month       date not null unique,
  title       text not null check (char_length(title) between 3 and 300),
  citation    text check (char_length(citation) <= 500),
  url         text check (url is null or url ~* '^https?://'),
  presenter   text check (char_length(presenter) <= 200),
  why         text check (char_length(why) <= 2000),
  questions   text check (char_length(questions) <= 3000),
  summary     text check (char_length(summary) <= 6000),
  meeting_at  timestamptz,
  meeting_url text check (meeting_url is null or meeting_url ~* '^https://'),
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);
alter table public.journal_clubs enable row level security;
drop policy if exists jc_read on public.journal_clubs;
drop policy if exists jc_founders on public.journal_clubs;
create policy jc_read on public.journal_clubs for select to authenticated using (published and public.can_learn());
create policy jc_founders on public.journal_clubs for all to authenticated using (public.is_founder()) with check (public.is_founder());
revoke all on public.journal_clubs from anon;

create table if not exists public.jc_comments (
  id         uuid primary key default gen_random_uuid(),
  club_id    uuid not null references public.journal_clubs(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 120),
  body       text not null check (char_length(body) between 2 and 4000),
  hidden     boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.jc_comments enable row level security;
drop policy if exists jcc_read on public.jc_comments;
drop policy if exists jcc_add on public.jc_comments;
drop policy if exists jcc_del on public.jc_comments;
drop policy if exists jcc_founders on public.jc_comments;
create policy jcc_read on public.jc_comments for select to authenticated using (public.can_learn() and (not hidden or user_id = auth.uid() or public.is_founder()));
create policy jcc_add on public.jc_comments for insert to authenticated with check (user_id = auth.uid() and public.can_learn() and not hidden);
create policy jcc_del on public.jc_comments for delete to authenticated using (user_id = auth.uid() or public.is_founder());
create policy jcc_founders on public.jc_comments for update to authenticated using (public.is_founder()) with check (public.is_founder());
revoke all on public.jc_comments from anon;

-- ---------------------------------------------------------------- Exam groups
create table if not exists public.exam_groups (
  id         uuid primary key default gen_random_uuid(),
  exam       text not null check (char_length(exam) between 2 and 80),      -- e.g. "DNB final"
  sitting    text not null check (char_length(sitting) between 2 and 80),   -- e.g. "June 2027"
  exam_date  date,
  plan       text check (char_length(plan) <= 8000),                        -- one line per week
  published  boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.exam_groups enable row level security;
drop policy if exists eg_read on public.exam_groups;
drop policy if exists eg_founders on public.exam_groups;
create policy eg_read on public.exam_groups for select to authenticated using (published and public.can_learn());
create policy eg_founders on public.exam_groups for all to authenticated using (public.is_founder()) with check (public.is_founder());
revoke all on public.exam_groups from anon;

create table if not exists public.exam_group_members (
  group_id  uuid not null references public.exam_groups(id) on delete cascade,
  user_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name      text not null check (char_length(name) between 2 and 80),
  on_board  boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
alter table public.exam_group_members enable row level security;
drop policy if exists egm_own on public.exam_group_members;
create policy egm_own on public.exam_group_members for all to authenticated
  using (user_id = auth.uid() or public.is_founder()) with check (user_id = auth.uid() and public.can_learn());
revoke all on public.exam_group_members from anon;

-- Group size and the opt-in leaderboard (questions answered in the Academy over the last 30 days)
create or replace function public.exam_group_board(p_group uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'members', (select count(*) from public.exam_group_members where group_id = p_group),
    'board', coalesce((select jsonb_agg(b order by (b->>'answers')::int desc, b->>'name') from (
       select jsonb_build_object('name', m.name, 'me', m.user_id = auth.uid(),
         'answers', coalesce(sum(a.answers), 0), 'days', count(a.day)) b
       from public.exam_group_members m
       left join public.academy_activity a on a.user_id = m.user_id and a.day > (now() at time zone 'Asia/Kolkata')::date - 30
       where m.group_id = p_group and m.on_board
       group by m.user_id, m.name) s), '[]'::jsonb))
  where public.can_learn()
    and (public.is_founder() or exists (select 1 from public.exam_group_members where group_id = p_group and user_id = auth.uid()))
$$;
revoke execute on function public.exam_group_board(uuid) from public, anon;
grant execute on function public.exam_group_board(uuid) to authenticated;

-- ---------------------------------------------------------------- Image questions
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('academy-images', 'academy-images', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
drop policy if exists academy_images_read on storage.objects;
drop policy if exists academy_images_write on storage.objects;
drop policy if exists academy_images_edit on storage.objects;
drop policy if exists academy_images_del on storage.objects;
create policy academy_images_read on storage.objects for select to authenticated using (bucket_id = 'academy-images' and public.can_learn());
create policy academy_images_write on storage.objects for insert to authenticated with check (bucket_id = 'academy-images' and public.is_founder());
create policy academy_images_edit on storage.objects for update to authenticated using (bucket_id = 'academy-images' and public.is_founder()) with check (bucket_id = 'academy-images' and public.is_founder());
create policy academy_images_del on storage.objects for delete to authenticated using (bucket_id = 'academy-images' and public.is_founder());

create table if not exists public.image_questions (
  id          uuid primary key default gen_random_uuid(),
  image_path  text not null check (char_length(image_path) <= 300),
  modality    text not null default 'CT' check (modality in ('CT','MRI','PET-CT','X-ray','DVH','Plan','Contour','Other')),
  topic       text check (char_length(topic) <= 80),
  stem        text not null check (char_length(stem) between 5 and 2000),
  options     jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6),
  answer      int not null check (answer between 0 and 5),
  explanation text check (char_length(explanation) <= 4000),
  credit      text not null check (char_length(credit) between 2 and 300),   -- where the image comes from
  rights_ok   boolean not null check (rights_ok),                             -- ROAR may use it and no patient can be identified
  published   boolean not null default false,
  created_at  timestamptz not null default now()
);
alter table public.image_questions enable row level security;
drop policy if exists iq_founders on public.image_questions;
create policy iq_founders on public.image_questions for all to authenticated using (public.is_founder()) with check (public.is_founder());
revoke all on public.image_questions from anon;

-- Members get the questions without the answer, and check an answer one at a time
create table if not exists public.image_answers (
  user_id     uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.image_questions(id) on delete cascade,
  correct     boolean not null,
  answered_at timestamptz not null default now(),
  primary key (user_id, question_id)
);
alter table public.image_answers enable row level security;
drop policy if exists ia_own on public.image_answers;
create policy ia_own on public.image_answers for select to authenticated using (user_id = auth.uid());
revoke all on public.image_answers from anon;
revoke insert, update, delete on public.image_answers from authenticated;

create or replace function public.image_question_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'image_path', q.image_path, 'modality', q.modality, 'topic', q.topic,
    'stem', q.stem, 'options', q.options, 'credit', q.credit, 'done', a.correct) order by q.created_at), '[]'::jsonb)
  from public.image_questions q left join public.image_answers a on a.question_id = q.id and a.user_id = auth.uid()
  where q.published and public.can_learn()
$$;
revoke execute on function public.image_question_list() from public, anon;
grant execute on function public.image_question_list() to authenticated;

create or replace function public.answer_image_question(p_id uuid, p_choice int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare q public.image_questions;
begin
  if not public.can_learn() then raise exception 'Image questions are for ROAR members.'; end if;
  select * into q from public.image_questions where id = p_id and published;
  if q.id is null then raise exception 'That question was not found.'; end if;
  insert into public.image_answers (user_id, question_id, correct) values (auth.uid(), p_id, p_choice = q.answer)
    on conflict (user_id, question_id) do update set correct = excluded.correct, answered_at = now();
  insert into public.academy_activity (user_id, answers) values (auth.uid(), 1)
    on conflict (user_id, day) do update set answers = least(public.academy_activity.answers + 1, 5000);
  return jsonb_build_object('correct', p_choice = q.answer, 'answer', q.answer, 'explanation', q.explanation);
end $$;
revoke execute on function public.answer_image_question(uuid, int) from public, anon;
grant execute on function public.answer_image_question(uuid, int) to authenticated;

-- ---------------------------------------------------------------- Fellowship application tracker (private to each member)
create table if not exists public.fellowship_apps (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fellowship_id text check (char_length(fellowship_id) <= 60),     -- from the directory, or null for one the member adds
  title         text not null check (char_length(title) between 2 and 200),
  status        text not null default 'planning' check (status in ('planning','preparing','submitted','interview','offer','accepted','not_selected','withdrawn')),
  deadline      date,
  referees      text check (char_length(referees) <= 1000),
  notes         text check (char_length(notes) <= 4000),
  checklist     jsonb not null default '{}'::jsonb,
  updated_at    timestamptz not null default now(),
  created_at    timestamptz not null default now()
);
alter table public.fellowship_apps enable row level security;
drop policy if exists fapps_own on public.fellowship_apps;
create policy fapps_own on public.fellowship_apps for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_learn());
revoke all on public.fellowship_apps from anon;

-- ---------------------------------------------------------------- Anonymous pay and working-conditions survey
create table if not exists public.pay_survey (
  id          uuid primary key default gen_random_uuid(),
  year        int not null,
  respondent  text not null,                   -- a one-way code, so each member answers once a year; never their identity
  stage       text not null check (stage in ('PG year 1','PG year 2','PG year 3','Senior resident','Fellow','Consultant (0-5 years)','Consultant (over 5 years)')),
  sector      text not null check (sector in ('Government','Private','Trust or charity','Armed forces','Other')),
  state       text check (char_length(state) <= 60),
  stipend_inr int check (stipend_inr between 0 and 2000000),   -- monthly, before tax
  hours_week  int check (hours_week between 0 and 140),
  nights_month int check (nights_month between 0 and 31),
  leave_days  int check (leave_days between 0 and 120),
  paid_on_time boolean,
  satisfaction int check (satisfaction between 1 and 5),
  created_at  timestamptz not null default now(),
  unique (year, respondent)
);
alter table public.pay_survey enable row level security;
revoke all on public.pay_survey from anon, authenticated;

create or replace function public.submit_pay_survey(p jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare y int := extract(year from (now() at time zone 'Asia/Kolkata'))::int;
begin
  if not public.can_learn() then raise exception 'The pay survey is for ROAR members.'; end if;
  insert into public.pay_survey (year, respondent, stage, sector, state, stipend_inr, hours_week, nights_month, leave_days, paid_on_time, satisfaction)
  values (y, md5(auth.uid()::text || ':pay:' || y), p->>'stage', p->>'sector', nullif(p->>'state', ''),
          nullif(p->>'stipend_inr', '')::int, nullif(p->>'hours_week', '')::int, nullif(p->>'nights_month', '')::int,
          nullif(p->>'leave_days', '')::int, (p->>'paid_on_time')::boolean, nullif(p->>'satisfaction', '')::int)
  on conflict (year, respondent) do update set stage = excluded.stage, sector = excluded.sector, state = excluded.state,
    stipend_inr = excluded.stipend_inr, hours_week = excluded.hours_week, nights_month = excluded.nights_month,
    leave_days = excluded.leave_days, paid_on_time = excluded.paid_on_time, satisfaction = excluded.satisfaction, created_at = now();
end $$;
revoke execute on function public.submit_pay_survey(jsonb) from public, anon;
grant execute on function public.submit_pay_survey(jsonb) to authenticated;

create or replace function public.pay_survey_mine() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pay_survey where respondent = md5(auth.uid()::text || ':pay:' || extract(year from (now() at time zone 'Asia/Kolkata'))::int))
$$;
revoke execute on function public.pay_survey_mine() from public, anon;
grant execute on function public.pay_survey_mine() to authenticated;

-- Results: medians by stage and by sector; groups with fewer than 5 answers are not shown
create or replace function public.pay_survey_results(p_year int) returns jsonb
language sql stable security definer set search_path = public as $$
  with s as (select * from public.pay_survey where year = p_year),
  g as (
    select 'stage' as by, stage as grp, count(*) n,
      percentile_cont(0.5) within group (order by stipend_inr) stipend, percentile_cont(0.5) within group (order by hours_week) hours,
      percentile_cont(0.5) within group (order by nights_month) nights, percentile_cont(0.5) within group (order by leave_days) leave,
      round(100.0 * avg(case when paid_on_time then 1 when paid_on_time is not null then 0 end)) on_time, round(avg(satisfaction), 1) sat
    from s group by stage
    union all
    select 'sector', sector, count(*),
      percentile_cont(0.5) within group (order by stipend_inr), percentile_cont(0.5) within group (order by hours_week),
      percentile_cont(0.5) within group (order by nights_month), percentile_cont(0.5) within group (order by leave_days),
      round(100.0 * avg(case when paid_on_time then 1 when paid_on_time is not null then 0 end)), round(avg(satisfaction), 1)
    from s group by sector)
  select jsonb_build_object('year', p_year, 'total', (select count(*) from s), 'min_group', 5,
    'groups', coalesce((select jsonb_agg(jsonb_build_object('by', by, 'group', grp, 'n', n, 'stipend', stipend, 'hours', hours,
       'nights', nights, 'leave', leave, 'on_time', on_time, 'satisfaction', sat) order by by, grp) from g where n >= 5), '[]'::jsonb))
  where public.can_learn()
$$;
revoke execute on function public.pay_survey_results(int) from public, anon;
grant execute on function public.pay_survey_results(int) to authenticated;

-- ---------------------------------------------------------------- Observership exchange (ROAR Passport)
create table if not exists public.observerships (
  id             uuid primary key default gen_random_uuid(),
  centre         text not null check (char_length(centre) between 2 and 200),
  department     text check (char_length(department) <= 200),
  city           text not null check (char_length(city) between 2 and 80),
  state          text check (char_length(state) <= 60),
  areas          text[] not null default '{}',
  weeks          int not null default 2 check (weeks between 1 and 26),
  places         int not null default 1 check (places between 1 and 50),
  months         text check (char_length(months) <= 200),      -- e.g. "January to March"
  requirements   text check (char_length(requirements) <= 2000),
  host           text check (char_length(host) <= 200),        -- shown to members; contact details stay with founders
  published      boolean not null default false,
  created_at     timestamptz not null default now()
);
alter table public.observerships enable row level security;
drop policy if exists obs_read on public.observerships;
drop policy if exists obs_founders on public.observerships;
create policy obs_read on public.observerships for select to authenticated using (published and public.can_learn());
create policy obs_founders on public.observerships for all to authenticated using (public.is_founder()) with check (public.is_founder());
revoke all on public.observerships from anon;

create table if not exists public.observership_apps (
  id              uuid primary key default gen_random_uuid(),
  observership_id uuid not null references public.observerships(id) on delete cascade,
  user_id         uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name            text not null check (char_length(name) between 2 and 120),
  from_date       date not null,
  weeks           int not null check (weeks between 1 and 26),
  statement       text not null check (char_length(statement) between 50 and 3000),
  status          text not null default 'submitted' check (status in ('submitted','forwarded','accepted','declined','withdrawn')),
  founder_note    text check (char_length(founder_note) <= 2000),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
alter table public.observership_apps enable row level security;
drop policy if exists oapps_read on public.observership_apps;
drop policy if exists oapps_add on public.observership_apps;
drop policy if exists oapps_edit on public.observership_apps;
create policy oapps_read on public.observership_apps for select to authenticated using (user_id = auth.uid() or public.is_founder());
create policy oapps_add on public.observership_apps for insert to authenticated with check (user_id = auth.uid() and public.can_learn() and status = 'submitted');
create policy oapps_edit on public.observership_apps for update to authenticated using (user_id = auth.uid() or public.is_founder()) with check (user_id = auth.uid() or public.is_founder());
revoke all on public.observership_apps from anon;

create or replace function public.observership_apps_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now();
  if public.is_founder() then
    if new.status is distinct from old.status then
      perform public.queue_email(new.user_id, 'observership', 'Your ROAR observership application: ' || new.status,
        'The status of your observership application is now "' || new.status || '".' || coalesce(E'\n\nNote from the Founders'' Council: ' || new.founder_note, ''),
        'portal/#careers/passport');
    end if;
    return new;
  end if;
  -- the applicant may only withdraw
  if new.status <> 'withdrawn' then new.status := old.status; end if;
  new.founder_note := old.founder_note; new.user_id := old.user_id; new.observership_id := old.observership_id;
  return new;
end $$;
drop trigger if exists observership_apps_guard on public.observership_apps;
create trigger observership_apps_guard before update on public.observership_apps for each row execute function public.observership_apps_guard();

-- ---------------------------------------------------------------- Training department reviews (anonymous)
create table if not exists public.dept_reviews (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,   -- never shown to anyone
  institution text not null check (char_length(institution) between 3 and 200),
  city        text check (char_length(city) <= 80),
  state       text check (char_length(state) <= 60),
  years       text check (years in ('Before 2020','2020-2022','2023-2025','2026 or later')),
  teaching    int not null check (teaching between 1 and 5),
  exposure    int not null check (exposure between 1 and 5),
  equipment   int not null check (equipment between 1 and 5),
  workload    int not null check (workload between 1 and 5),
  wellbeing   int not null check (wellbeing between 1 and 5),
  research    int not null check (research between 1 and 5),
  good        text check (char_length(good) <= 1500),
  improve     text check (char_length(improve) <= 1500),
  status      text not null default 'pending' check (status in ('pending','published','hidden')),
  created_at  timestamptz not null default now()
);
create unique index if not exists dept_reviews_once on public.dept_reviews (user_id, lower(institution));
alter table public.dept_reviews enable row level security;
drop policy if exists dr_own on public.dept_reviews;
drop policy if exists dr_add on public.dept_reviews;
drop policy if exists dr_del on public.dept_reviews;
drop policy if exists dr_founders on public.dept_reviews;
create policy dr_own on public.dept_reviews for select to authenticated using (user_id = auth.uid());
create policy dr_add on public.dept_reviews for insert to authenticated with check (user_id = auth.uid() and public.can_learn() and status = 'pending');
create policy dr_del on public.dept_reviews for delete to authenticated using (user_id = auth.uid());
create policy dr_founders on public.dept_reviews for update to authenticated using (public.is_founder()) with check (public.is_founder());
revoke all on public.dept_reviews from anon;

-- Founders moderate without seeing who wrote a review
create or replace function public.dept_reviews_for_moderation() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(r) - 'user_id' order by r.created_at desc), '[]'::jsonb) from public.dept_reviews r where public.is_founder()
$$;
revoke execute on function public.dept_reviews_for_moderation() from public, anon;
grant execute on function public.dept_reviews_for_moderation() to authenticated;

-- Members see averages per department; written comments only once a department has 3 published reviews
create or replace function public.dept_review_summary() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'institution'), '[]'::jsonb) from (
    select jsonb_build_object('institution', min(institution), 'city', min(city), 'state', min(state), 'n', count(*),
      'teaching', round(avg(teaching), 1), 'exposure', round(avg(exposure), 1), 'equipment', round(avg(equipment), 1),
      'workload', round(avg(workload), 1), 'wellbeing', round(avg(wellbeing), 1), 'research', round(avg(research), 1),
      'comments', case when count(*) >= 3 then coalesce(jsonb_agg(jsonb_build_object('years', years, 'good', good, 'improve', improve)
                       order by random()) filter (where coalesce(good, '') <> '' or coalesce(improve, '') <> ''), '[]'::jsonb) else '[]'::jsonb end) x
    from public.dept_reviews where status = 'published'
    group by lower(institution)) s
  where public.can_learn()
$$;
revoke execute on function public.dept_review_summary() from public, anon;
grant execute on function public.dept_review_summary() to authenticated;

-- ---------------------------------------------------------------- Special interest groups and state chapters
create table if not exists public.groups (
  slug        text primary key check (slug ~ '^[a-z0-9-]{2,40}$'),
  kind        text not null check (kind in ('sig','chapter')),
  name        text not null check (char_length(name) between 2 and 120),
  description text check (char_length(description) <= 2000),
  topic       text,                                -- special interest groups: the Community topic their feed uses
  state       text check (char_length(state) <= 60),   -- chapters: the state
  leads       text check (char_length(leads) <= 500),
  created_at  timestamptz not null default now()
);
alter table public.groups enable row level security;
drop policy if exists groups_read on public.groups;
drop policy if exists groups_founders on public.groups;
create policy groups_read on public.groups for select to authenticated using (auth.uid() is not null);
create policy groups_founders on public.groups for all to authenticated using (public.is_founder()) with check (public.is_founder());
revoke all on public.groups from anon;

create table if not exists public.group_members (
  group_slug text not null references public.groups(slug) on delete cascade on update cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (group_slug, user_id)
);
alter table public.group_members enable row level security;
drop policy if exists gm_read on public.group_members;
drop policy if exists gm_join on public.group_members;
drop policy if exists gm_leave on public.group_members;
create policy gm_read on public.group_members for select to authenticated using (user_id = auth.uid() or public.is_founder());
create policy gm_join on public.group_members for insert to authenticated with check (user_id = auth.uid());
create policy gm_leave on public.group_members for delete to authenticated using (user_id = auth.uid() or public.is_founder());
revoke all on public.group_members from anon;

create or replace function public.group_counts() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(group_slug, n), '{}'::jsonb) from (select group_slug, count(*) n from public.group_members group by group_slug) s
  where auth.uid() is not null
$$;
revoke execute on function public.group_counts() from public, anon;
grant execute on function public.group_counts() to authenticated;

-- Chapter posts: a post can belong to a state chapter
alter table public.posts add column if not exists chapter text check (chapter is null or char_length(chapter) <= 60);
create index if not exists posts_chapter_idx on public.posts (chapter, created_at desc) where chapter is not null;

insert into public.groups (slug, kind, name, topic, description) values
  ('head-neck', 'sig', 'Head and neck', 'headneck', 'Contouring, adaptive replanning, toxicity and survivorship in head and neck cancers.'),
  ('breast', 'sig', 'Breast', 'breast', 'Hypofractionation, nodal irradiation, partial breast and cardiac sparing.'),
  ('cns', 'sig', 'Neuro-oncology', 'cns', 'Gliomas, brain metastases, SRS and paediatric CNS tumours.'),
  ('gynae', 'sig', 'Gynaecological cancers and brachytherapy', 'gynae', 'Image-guided cervix brachytherapy, EMBRACE-style planning and access.'),
  ('sbrt', 'sig', 'SBRT and SRS', 'sbrt', 'Stereotactic treatment: selection, constraints, motion management and audit.'),
  ('brachy', 'sig', 'Brachytherapy', 'brachy', 'All brachytherapy sites, applicators, planning and training access.'),
  ('paeds', 'sig', 'Paediatric radiation oncology', 'paeds', 'Children''s cancers, anaesthesia workflows, late effects and protons.'),
  ('physics', 'sig', 'Physics and planning', 'physics', 'Planning techniques, QA and working with physicists.'),
  ('palliative', 'sig', 'Palliative radiotherapy', 'palliative', 'Short-course regimens, re-irradiation and supportive care.'),
  ('research-methods', 'sig', 'Research methods', 'research', 'Study design, statistics, writing and getting published.')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------- Ask an expert
create table if not exists public.ama_sessions (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (char_length(title) between 3 and 200),
  expert      text not null check (char_length(expert) between 2 and 200),
  expert_bio  text check (char_length(expert_bio) <= 2000),
  opens_at    timestamptz not null default now(),
  closes_at   timestamptz not null,
  published   boolean not null default false,
  created_at  timestamptz not null default now(),
  check (closes_at > opens_at)
);
alter table public.ama_sessions enable row level security;
drop policy if exists ama_read on public.ama_sessions;
drop policy if exists ama_founders on public.ama_sessions;
create policy ama_read on public.ama_sessions for select to authenticated using (published and public.can_learn());
create policy ama_founders on public.ama_sessions for all to authenticated using (public.is_founder()) with check (public.is_founder());
revoke all on public.ama_sessions from anon;

create table if not exists public.ama_questions (
  id          uuid primary key default gen_random_uuid(),
  ama_id      uuid not null references public.ama_sessions(id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name        text not null check (char_length(name) between 2 and 120),
  question    text not null check (char_length(question) between 10 and 1500),
  answer      text check (char_length(answer) <= 6000),
  answered_at timestamptz,
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
alter table public.ama_questions enable row level security;
drop policy if exists amaq_read on public.ama_questions;
drop policy if exists amaq_add on public.ama_questions;
drop policy if exists amaq_del on public.ama_questions;
drop policy if exists amaq_founders on public.ama_questions;
create policy amaq_read on public.ama_questions for select to authenticated using (public.can_learn() and (not hidden or user_id = auth.uid() or public.is_founder()));
create policy amaq_add on public.ama_questions for insert to authenticated with check (
  user_id = auth.uid() and public.can_learn() and answer is null and not hidden
  and exists (select 1 from public.ama_sessions s where s.id = ama_id and s.published and now() between s.opens_at and s.closes_at));
create policy amaq_del on public.ama_questions for delete to authenticated using ((user_id = auth.uid() and answer is null) or public.is_founder());
create policy amaq_founders on public.ama_questions for update to authenticated using (public.is_founder()) with check (public.is_founder());
revoke all on public.ama_questions from anon;

create table if not exists public.ama_votes (
  question_id uuid not null references public.ama_questions(id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  primary key (question_id, user_id)
);
alter table public.ama_votes enable row level security;
drop policy if exists amav_read on public.ama_votes;
drop policy if exists amav_add on public.ama_votes;
drop policy if exists amav_del on public.ama_votes;
create policy amav_read on public.ama_votes for select to authenticated using (public.can_learn());
create policy amav_add on public.ama_votes for insert to authenticated with check (user_id = auth.uid() and public.can_learn());
create policy amav_del on public.ama_votes for delete to authenticated using (user_id = auth.uid());
revoke all on public.ama_votes from anon;

create or replace function public.ama_answered() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.answer is not null and old.answer is null then
    new.answered_at := now();
    perform public.queue_email(new.user_id, 'ama', 'Your question has been answered', 'Your question in "Ask an expert" now has an answer.', 'portal/#community/ama');
  end if;
  return new;
end $$;
drop trigger if exists ama_answered on public.ama_questions;
create trigger ama_answered before update of answer on public.ama_questions for each row execute function public.ama_answered();

-- ---------------------------------------------------------------- Member directory (opt-in)
alter table public.profiles add column if not exists listed boolean not null default false;
alter table public.profiles add column if not exists city text check (city is null or char_length(city) <= 80);
alter table public.profiles add column if not exists state text check (state is null or char_length(state) <= 60);
alter table public.profiles add column if not exists interests text[] not null default '{}' check (cardinality(interests) <= 8);

-- ---------------------------------------------------------------- Activity log (founders read it; nobody can change it)
create table if not exists public.audit_log (
  id        bigserial primary key,
  at        timestamptz not null default now(),
  actor     text,
  action    text not null,
  tbl       text not null,
  row_id    text,
  detail    jsonb
);
alter table public.audit_log enable row level security;
drop policy if exists audit_founders on public.audit_log;
create policy audit_founders on public.audit_log for select to authenticated using (public.is_founder());
revoke all on public.audit_log from anon;
revoke insert, update, delete, truncate on public.audit_log from authenticated;

create or replace function public.audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
        n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
        watch text[] := string_to_array(tg_argv[0], ',');
        d jsonb := '{}'::jsonb; k text; label text;
begin
  if tg_op = 'UPDATE' then
    foreach k in array watch loop
      if (o->k) is distinct from (n->k) then
        d := d || jsonb_build_object(k, case when k in ('minutes','body','notes','statement','answer') then to_jsonb('changed'::text)
                                             else jsonb_build_object('from', o->k, 'to', n->k) end);
      end if;
    end loop;
    if d = '{}'::jsonb then return new; end if;
  end if;
  label := coalesce(n->>tg_argv[1], o->>tg_argv[1]);
  insert into public.audit_log (actor, action, tbl, row_id, detail)
  values (coalesce(nullif(public.my_email(), ''), 'system'), lower(tg_op), tg_table_name,
          coalesce(n->>'id', o->>'id', n->>'slug', o->>'slug'), jsonb_build_object('label', label) || d);
  return coalesce(new, old);
end $$;

do $$
declare t record;
begin
  for t in select * from (values
    ('members', 'status,category,plan,paid_until,payment_ref,fee_deferred,member_no', 'full_name'),
    ('founders', 'name,email,cabinet_role,founder_id', 'name'),
    ('digests', 'status,title', 'title'),
    ('posts', 'hidden,pinned', 'title'),
    ('comments', 'hidden', 'id'),
    ('meetings', 'minutes,minutes_status,title,starts_at', 'title'),
    ('receipts', 'receipt_no', 'receipt_no'),
    ('dept_reviews', 'status', 'institution'),
    ('observership_apps', 'status', 'name'),
    ('observerships', 'published,centre', 'centre'),
    ('motions', 'status,title', 'title'),
    ('elections', 'status', 'title'),
    ('recordings', 'published,title', 'title'),
    ('events', 'published,title', 'title'),
    ('opportunities', 'published,title', 'title'),
    ('announcements', 'published,title', 'title')) v(tbl, cols, lbl) loop
    if to_regclass('public.' || t.tbl) is null then continue; end if;
    execute format('drop trigger if exists audit_%1$s on public.%1$I', t.tbl);
    execute format('create trigger audit_%1$s after insert or update or delete on public.%1$I for each row execute function public.audit_row(%2$L, %3$L)', t.tbl, t.cols, t.lbl);
  end loop;
end $$;

-- ---------------------------------------------------------------- Signed minutes
alter table public.meetings add column if not exists minutes_status text not null default 'draft' check (minutes_status in ('draft','final'));
create table if not exists public.minute_signatures (
  meeting_id   uuid not null references public.meetings(id) on delete cascade,
  founder      text not null,
  name         text not null,
  content_hash text not null,
  signed_at    timestamptz not null default now(),
  primary key (meeting_id, founder)
);
alter table public.minute_signatures enable row level security;
drop policy if exists msig_read on public.minute_signatures;
create policy msig_read on public.minute_signatures for select to authenticated using (public.is_founder());
revoke all on public.minute_signatures from anon;
revoke insert, update, delete on public.minute_signatures from authenticated;

create or replace function public.sign_minutes(p_meeting uuid) returns text
language plpgsql security definer set search_path = public as $$
declare m public.meetings; f public.founders; h text;
begin
  if not public.is_founder() then raise exception 'Only founders can sign minutes.'; end if;
  select * into m from public.meetings where id = p_meeting;
  if m.id is null then raise exception 'That meeting was not found.'; end if;
  if coalesce(trim(m.minutes), '') = '' then raise exception 'There are no minutes to sign yet.'; end if;
  select * into f from public.founders where email = public.my_email();
  h := md5(m.minutes);
  insert into public.minute_signatures (meeting_id, founder, name, content_hash) values (p_meeting, f.email, f.name, h)
    on conflict (meeting_id, founder) do update set content_hash = excluded.content_hash, signed_at = now(), name = excluded.name;
  insert into public.audit_log (actor, action, tbl, row_id, detail) values (f.email, 'sign', 'meetings', p_meeting::text, jsonb_build_object('label', m.title, 'hash', h));
  return h;
end $$;
revoke execute on function public.sign_minutes(uuid) from public, anon;
grant execute on function public.sign_minutes(uuid) to authenticated;

-- Once anyone has signed, the minutes can't change unless they are reopened (which removes the signatures, and is logged)
create or replace function public.meetings_minutes_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.minutes is distinct from old.minutes and exists (select 1 from public.minute_signatures where meeting_id = old.id)
     and current_setting('roar.reopen', true) is distinct from '1' then
    raise exception 'These minutes have been signed. Reopen them first (this removes the signatures).';
  end if;
  return new;
end $$;
drop trigger if exists meetings_minutes_guard on public.meetings;
create trigger meetings_minutes_guard before update on public.meetings for each row execute function public.meetings_minutes_guard();

create or replace function public.reopen_minutes(p_meeting uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_founder() then raise exception 'Only founders can reopen minutes.'; end if;
  delete from public.minute_signatures where meeting_id = p_meeting;
  perform set_config('roar.reopen', '1', true);
  update public.meetings set minutes_status = 'draft' where id = p_meeting;
  insert into public.audit_log (actor, action, tbl, row_id, detail) values (public.my_email(), 'reopen', 'meetings', p_meeting::text, '{}'::jsonb);
end $$;
revoke execute on function public.reopen_minutes(uuid) from public, anon;
grant execute on function public.reopen_minutes(uuid) to authenticated;

-- ---------------------------------------------------------------- Bulk email
create table if not exists public.bulk_emails (
  id         uuid primary key default gen_random_uuid(),
  subject    text not null,
  body       text not null,
  filters    jsonb not null default '{}'::jsonb,
  recipients int not null,
  sent_by    text,
  sent_at    timestamptz not null default now()
);
alter table public.bulk_emails enable row level security;
drop policy if exists bulk_read on public.bulk_emails;
create policy bulk_read on public.bulk_emails for select to authenticated using (public.is_founder());
revoke all on public.bulk_emails from anon;
revoke insert, update, delete on public.bulk_emails from authenticated;

create or replace function public.bulk_recipients(p_filters jsonb) returns table (user_id uuid, email text)
language sql stable security definer set search_path = public as $$
  select m.user_id, u.email from public.members m join auth.users u on u.id = m.user_id
  where public.is_founder() and u.email not like '%.invalid'
    and m.status = coalesce(nullif(p_filters->>'status', ''), 'approved')
    and (coalesce(p_filters->>'category', '') = '' or m.category = p_filters->>'category')
    and (coalesce(p_filters->>'state', '') = '' or m.state = p_filters->>'state')
    and (coalesce(p_filters->>'plan', '') = '' or m.plan = p_filters->>'plan')
$$;
revoke execute on function public.bulk_recipients(jsonb) from public, anon, authenticated;

create or replace function public.bulk_email_count(p_filters jsonb) returns int
language sql stable security definer set search_path = public as $$ select count(*)::int from public.bulk_recipients(p_filters) where public.is_founder() $$;
revoke execute on function public.bulk_email_count(jsonb) from public, anon;
grant execute on function public.bulk_email_count(jsonb) to authenticated;

create or replace function public.queue_bulk_email(p_subject text, p_body text, p_filters jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_founder() then raise exception 'Only the Founders'' Council can email members.'; end if;
  if char_length(coalesce(trim(p_subject), '')) < 3 or char_length(coalesce(trim(p_body), '')) < 10 then raise exception 'Write a subject and a message.'; end if;
  insert into public.email_outbox (to_user, to_email, kind, subject, body, link)
    select r.user_id, r.email, 'bulk', left(p_subject, 200), left(p_body, 20000), 'portal/#home' from public.bulk_recipients(p_filters) r;
  get diagnostics n = row_count;
  insert into public.bulk_emails (subject, body, filters, recipients, sent_by) values (p_subject, p_body, coalesce(p_filters, '{}'::jsonb), n, public.my_email());
  insert into public.audit_log (actor, action, tbl, row_id, detail) values (public.my_email(), 'send', 'bulk_emails', null, jsonb_build_object('label', p_subject, 'recipients', n, 'filters', p_filters));
  return n;
end $$;
revoke execute on function public.queue_bulk_email(text, text, jsonb) from public, anon;
grant execute on function public.queue_bulk_email(text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------- Page counts and browser errors (no cookies, no personal data)
create table if not exists public.page_views (
  day   date not null default ((now() at time zone 'Asia/Kolkata')::date),
  path  text not null,
  views int not null default 0,
  primary key (day, path)
);
alter table public.page_views enable row level security;
drop policy if exists pv_founders on public.page_views;
create policy pv_founders on public.page_views for select to authenticated using (public.is_founder());
revoke all on public.page_views from anon;
revoke insert, update, delete on public.page_views from authenticated;

create or replace function public.count_view(p_path text) returns void
language plpgsql security definer set search_path = public as $$
declare p text := lower(left(coalesce(p_path, '/'), 120));
begin
  if p !~ '^/[a-z0-9/._-]*$' then return; end if;
  insert into public.page_views (path, views) values (p, 1)
    on conflict (day, path) do update set views = least(public.page_views.views + 1, 1000000);
end $$;
revoke execute on function public.count_view(text) from public;
grant execute on function public.count_view(text) to anon, authenticated;

create table if not exists public.client_errors (
  id      bigserial primary key,
  at      timestamptz not null default now(),
  path    text,
  message text,
  source  text,
  agent   text
);
alter table public.client_errors enable row level security;
drop policy if exists ce_founders on public.client_errors;
drop policy if exists ce_founders_del on public.client_errors;
create policy ce_founders on public.client_errors for select to authenticated using (public.is_founder());
create policy ce_founders_del on public.client_errors for delete to authenticated using (public.is_founder());
revoke all on public.client_errors from anon;
revoke insert, update on public.client_errors from authenticated;

create or replace function public.log_client_error(p_path text, p_message text, p_source text, p_agent text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.client_errors where at > now() - interval '1 day') >= 500 then return; end if;
  insert into public.client_errors (path, message, source, agent)
  values (left(p_path, 200), left(p_message, 500), left(p_source, 300), left(p_agent, 200));
end $$;
revoke execute on function public.log_client_error(text, text, text, text) from public;
grant execute on function public.log_client_error(text, text, text, text) to anon, authenticated;

-- ---------------------------------------------------------------- Council reports
create or replace function public.council_report(p_from date, p_to date) returns jsonb
language sql stable security definer set search_path = public as $$
  select case when not public.is_founder() then null else jsonb_build_object(
    'members', (select jsonb_build_object(
        'approved', count(*) filter (where status = 'approved'),
        'pending', count(*) filter (where status in ('submitted','under_review')),
        'lapsed', count(*) filter (where status = 'lapsed'),
        'joined_in_period', count(*) filter (where status = 'approved' and approved_at::date between p_from and p_to),
        'renewals_due_30d', count(*) filter (where status = 'approved' and plan = 'annual' and paid_until between (now() at time zone 'Asia/Kolkata')::date and (now() at time zone 'Asia/Kolkata')::date + 30)) from public.members),
    'by_state', (select coalesce(jsonb_object_agg(coalesce(state, 'Not given'), n), '{}'::jsonb) from (select state, count(*) n from public.members where status = 'approved' group by state) s),
    'by_category', (select coalesce(jsonb_object_agg(coalesce(category, 'none'), n), '{}'::jsonb) from (select category, count(*) n from public.members where status = 'approved' group by category) s),
    'by_month', (select coalesce(jsonb_object_agg(m, n), '{}'::jsonb) from (select to_char(approved_at, 'YYYY-MM') m, count(*) n from public.members where approved_at::date between p_from and p_to group by 1) s),
    'fees_inr', (select coalesce(sum(amount_inr), 0) from public.receipts where issued_at::date between p_from and p_to),
    'academy', (select jsonb_build_object('active_members', count(distinct user_id), 'answers', coalesce(sum(answers), 0), 'notes', coalesce(sum(notes), 0)) from public.academy_activity where day between p_from and p_to),
    'events', (select jsonb_build_object('roar_events', count(*) filter (where roar_event), 'listed', count(*)) from public.events where published and starts_on between p_from and p_to),
    'attendance', (select count(*) from public.attendance a join public.events e on e.id = a.event_id where e.starts_on between p_from and p_to),
    'recordings_completed', (select count(*) from public.recording_views where completed_at::date between p_from and p_to),
    'community', (select jsonb_build_object('posts', count(*), 'authors', count(distinct author_id)) from public.posts where created_at::date between p_from and p_to),
    'mentorship', (select jsonb_build_object('requests', count(*), 'accepted', count(*) filter (where status = 'accepted')) from public.mentorship_requests where created_at::date between p_from and p_to),
    'observerships', (select jsonb_build_object('applications', count(*), 'accepted', count(*) filter (where status = 'accepted')) from public.observership_apps where created_at::date between p_from and p_to),
    'digests_sent', (select count(*) from public.digests where status = 'queued' and queued_at::date between p_from and p_to),
    'emails_queued', (select count(*) from public.email_outbox where created_at::date between p_from and p_to),
    'page_views', (select coalesce(sum(views), 0) from public.page_views where day between p_from and p_to),
    'top_pages', (select coalesce(jsonb_agg(jsonb_build_object('path', path, 'views', v) order by v desc), '[]'::jsonb) from (select path, sum(views) v from public.page_views where day between p_from and p_to group by path order by 2 desc limit 10) s),
    'errors_7d', (select count(*) from public.client_errors where at > now() - interval '7 days')
  ) end
$$;
revoke execute on function public.council_report(date, date) from public, anon;
grant execute on function public.council_report(date, date) to authenticated;

-- (State chapters were seeded here; they were withdrawn in PART 23.)

-- =====================================================================
-- PART 21: Members only (no free accounts); founders are members
-- * Signing up is the first step of applying for membership. Until a founder
--   approves the application, an account can only see and edit its own
--   application: no Academy preview, Community, mentorship or members' listings.
-- * Every founder with a login gets an approved Founding Member record
--   (ROAR-0001 ... in Founder ID order), created when they first sign in.
-- Safe to run again.
-- =====================================================================

create or replace function public.sync_founder_members_all() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; f record; uid uuid; mid uuid;
begin
  perform set_config('roar.trusted', '1', true);
  for f in select * from public.founders order by founder_id nulls last, sort loop
    select id into uid from auth.users where lower(email) = f.email;
    if uid is null then continue; end if;
    select id into mid from public.members where user_id = uid or email = f.email limit 1;
    if mid is null then
      insert into public.members (user_id, email, full_name, applying_as, plan, status, approved_at, reviewed_by, member_no, declarations_at, notes)
      values (uid, f.email, f.name, 'post_pg', 'founding', 'approved', now(), 'system',
              'ROAR-' || lpad(nextval('public.member_no_seq')::text, 4, '0'), now(), 'Founders'' Council member (' || coalesce(f.founder_id, '') || ')');
      n := n + 1;
    else
      update public.members set user_id = uid, email = f.email, plan = 'founding', status = 'approved',
             approved_at = coalesce(approved_at, now()), reviewed_by = coalesce(reviewed_by, 'system'),
             member_no = coalesce(member_no, 'ROAR-' || lpad(nextval('public.member_no_seq')::text, 4, '0'))
       where id = mid and (status <> 'approved' or plan <> 'founding' or user_id is distinct from uid or email <> f.email);
      if found then n := n + 1; end if;
    end if;
  end loop;
  perform set_config('roar.trusted', '', true);
  return n;
end $$;
revoke all on function public.sync_founder_members_all() from public, anon, authenticated;

create or replace function public.sync_founder_members() returns int
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_founder() then raise exception 'Founders only'; end if;
  return public.sync_founder_members_all();
end $$;
revoke all on function public.sync_founder_members() from public, anon;
grant execute on function public.sync_founder_members() to authenticated;

-- When a founder's login is created (first sign-in) or renamed, keep their membership in step
create or replace function public.founder_member_on_auth() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.founders where email = lower(new.email)) then perform public.sync_founder_members_all(); end if;
  return new;
end $$;
drop trigger if exists roar_founder_member on auth.users;
create trigger roar_founder_member after insert or update of email on auth.users
  for each row execute function public.founder_member_on_auth();

select public.sync_founder_members_all();

-- Members' listings: members_only items for approved members and founders (not any signed-in account)
do $$
declare t text;
begin
  foreach t in array array['events','opportunities','resources'] loop
    execute format('drop policy if exists %1$s_public on public.%1$s', t);
    execute format('create policy %1$s_public on public.%1$s for select to anon, authenticated using (published and (not members_only or public.can_learn()))', t);
  end loop;
end $$;

-- ROAR Academy: no preview for non-members
drop policy if exists academy_read on storage.objects;
create policy academy_read on storage.objects for select to authenticated
  using (bucket_id = 'academy' and public.can_learn());

-- Community: approved members and founders only
drop policy if exists profiles_read on public.profiles;
drop policy if exists profiles_own  on public.profiles;
create policy profiles_read on public.profiles for select to authenticated using (public.can_learn() or id = auth.uid());
create policy profiles_own  on public.profiles for insert to authenticated with check (id = auth.uid() and public.can_learn());
drop policy if exists posts_read   on public.posts;
drop policy if exists posts_insert on public.posts;
create policy posts_read   on public.posts for select to authenticated using (public.can_learn() and (not hidden or author_id = auth.uid() or public.is_founder()));
create policy posts_insert on public.posts for insert to authenticated with check (author_id = auth.uid() and public.can_learn());
drop policy if exists comments_read   on public.comments;
drop policy if exists comments_insert on public.comments;
create policy comments_read   on public.comments for select to authenticated using (public.can_learn() and (not hidden or author_id = auth.uid() or public.is_founder()));
create policy comments_insert on public.comments for insert to authenticated with check (author_id = auth.uid() and public.can_learn()
  and exists (select 1 from public.posts p where p.id = post_id and not p.hidden));
drop policy if exists likes_read   on public.post_likes;
drop policy if exists likes_insert on public.post_likes;
create policy likes_read   on public.post_likes for select to authenticated using (public.can_learn());
create policy likes_insert on public.post_likes for insert to authenticated with check (user_id = auth.uid() and public.can_learn());
drop policy if exists cvotes_read on public.comment_votes;
drop policy if exists cvotes_own  on public.comment_votes;
create policy cvotes_read on public.comment_votes for select to authenticated using (public.can_learn());
create policy cvotes_own  on public.comment_votes for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_learn());
drop policy if exists follows_read   on public.follows;
drop policy if exists follows_insert on public.follows;
create policy follows_read   on public.follows for select to authenticated using (public.can_learn());
create policy follows_insert on public.follows for insert to authenticated with check (follower_id = auth.uid() and public.can_learn());
drop policy if exists stories_read   on public.stories;
drop policy if exists stories_insert on public.stories;
create policy stories_read   on public.stories for select to authenticated using (public.can_learn() and (expires_at > now() or author_id = auth.uid() or public.is_founder()));
create policy stories_insert on public.stories for insert to authenticated with check (author_id = auth.uid() and public.can_learn());
drop policy if exists pvotes_insert on public.poll_votes;
create policy pvotes_insert on public.poll_votes for insert to authenticated with check (user_id = auth.uid() and public.can_learn()
  and exists (select 1 from public.posts p where p.id = post_id and p.poll is not null and not p.hidden
    and option < jsonb_array_length(p.poll->'options')
    and (p.poll->>'ends_at' is null or (p.poll->>'ends_at')::timestamptz > now())));
drop policy if exists reports_insert on public.post_reports;
create policy reports_insert on public.post_reports for insert to authenticated with check (reporter_id = auth.uid() and status = 'open' and public.can_learn());
drop policy if exists bookmarks_own on public.bookmarks;
create policy bookmarks_own on public.bookmarks for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_learn());
drop policy if exists community_read on storage.objects;
drop policy if exists community_insert on storage.objects;
create policy community_read on storage.objects for select to authenticated
  using (bucket_id = 'community' and (public.can_learn() or (storage.foldername(name))[1] = auth.uid()::text));
create policy community_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'community' and (storage.foldername(name))[1] = auth.uid()::text and public.can_learn());

-- Mentorship and groups: members only
drop policy if exists mentors_read on public.mentors;
drop policy if exists mentors_own  on public.mentors;
create policy mentors_read on public.mentors for select to authenticated using (user_id = auth.uid() or public.is_founder() or (status = 'approved' and public.can_learn()));
create policy mentors_own  on public.mentors for insert to authenticated with check (user_id = auth.uid() and public.can_learn());
drop policy if exists mreq_insert on public.mentorship_requests;
create policy mreq_insert on public.mentorship_requests for insert to authenticated with check (mentee_id = auth.uid() and public.can_learn());
drop policy if exists groups_read on public.groups;
create policy groups_read on public.groups for select to authenticated using (public.can_learn());
drop policy if exists gm_join on public.group_members;
create policy gm_join on public.group_members for insert to authenticated with check (user_id = auth.uid() and public.can_learn());

-- ======================================================================================
-- PART 22: Founding Member registration first (2026-12-17)
-- 20 Founding Member places, on top of the nine Founders' Council members (who don't use a place).
-- While general membership is closed, new sign-ups can apply only as Founding Members; any founder approves them.
-- Safe to run again.
-- ======================================================================================
insert into public.settings (key, value) values ('founding_open', 'true') on conflict (key) do nothing;

create or replace function public.setting_on(p_key text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'true'::jsonb from public.settings where key = p_key), false)
$$;
revoke all on function public.setting_on(text) from public, anon, authenticated;

-- Founding places in use: applications not refused, not counting the Founders' Council
create or replace function public.founding_taken(p_except uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.members m
   where m.plan = 'founding' and m.status <> 'rejected'
     and (p_except is null or m.id <> p_except)
     and not exists (select 1 from public.founders f where f.email = m.email)
$$;
revoke all on function public.founding_taken(uuid) from public, anon, authenticated;

create or replace function public.founding_places_left() returns int
language sql stable security definer set search_path = public as $$ select greatest(0, 20 - public.founding_taken(null)) $$;
grant execute on function public.founding_places_left() to anon, authenticated;

-- 'open' (everyone), 'founding' (Founding Members only) or 'closed'
create or replace function public.registration_mode() returns text
language sql stable security definer set search_path = public as $$
  select case when public.setting_on('membership_open') then 'open'
              when public.setting_on('founding_open') and public.founding_taken(null) < 20 then 'founding'
              else 'closed' end
$$;
grant execute on function public.registration_mode() to anon, authenticated;

create or replace function public.protect_member_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('roar.trusted', true) = '1' then return new; end if;   -- set only by record_online_payment()
  if public.is_founder() then
    if tg_op = 'UPDATE' and new.status = 'approved' and old.status is distinct from 'approved' then
      new.approved_at := coalesce(new.approved_at, now());
      new.reviewed_by := public.my_email();
      if new.member_no is null then new.member_no := 'ROAR-' || lpad(nextval('public.member_no_seq')::text, 4, '0'); end if;
    end if;
    if new.status = 'rejected' and coalesce(trim(new.rejection_reason), '') = '' then
      raise exception 'A refusal must give reasons (Article 10)';
    end if;
    if new.plan = 'founding' and new.status <> 'rejected' and not exists (select 1 from public.founders f where f.email = new.email)
       and public.founding_taken(new.id) >= 20 then
      raise exception 'All 20 Founding Member places are taken';
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.email := public.my_email();
    new.status := 'submitted'; new.category := null; new.member_no := null; new.approved_at := null;
    new.reviewed_by := null; new.rejection_reason := null; new.paid_until := null; new.payment_ref := null;
    new.fee_deferred := false; new.clock_pause_months := 0; new.notes := null;
    -- Who may register: everyone once membership opens; before that, Founding Members only, while places last
    if public.setting_on('membership_open') then
      if new.plan = 'founding' and public.founding_taken(null) >= 20 then new.plan := 'lifetime'; end if;
    elsif public.setting_on('founding_open') and public.founding_taken(null) < 20 then
      new.plan := 'founding';
    else
      raise exception 'Membership registration is not open yet';
    end if;
    return new;
  end if;

  -- UPDATE by the member themself
  new.user_id := old.user_id; new.email := old.email; new.category := old.category; new.member_no := old.member_no;
  new.approved_at := old.approved_at; new.reviewed_by := old.reviewed_by; new.paid_until := old.paid_until;
  new.payment_ref := old.payment_ref; new.fee_deferred := old.fee_deferred; new.clock_pause_months := old.clock_pause_months;
  new.notes := old.notes; new.rejection_reason := old.rejection_reason;
  if old.status = 'approved' then
    -- training dates and plan are locked once verified
    new.pg_start := old.pg_start; new.pg_completion := old.pg_completion; new.plan := old.plan;
    new.id_card_path := old.id_card_path; new.proof_path := old.proof_path; new.applying_as := old.applying_as;
    new.status := old.status;
  elsif old.status = 'rejected' and new.status = 'submitted' then
    null; -- resubmitting or appealing is allowed
  else
    new.status := old.status;
  end if;
  if new.plan = 'founding' and old.plan <> 'founding' then new.plan := old.plan; end if;
  return new;
end $$;

-- ======================================================================================
-- PART 23: Community messages, blocking, muting and reposts (2026-12-17)
--   * Private messages: one-to-one chats and group chats, with photos, shared posts, replies,
--     reactions, read status and message requests. Only the people in a chat can read it;
--     the Founders' Council cannot. A member can report a message: the report keeps a copy of
--     that one message so the Council can act on it.
--   * Who can message you: everyone, only people you follow, or nobody (profiles.dm_policy).
--   * Blocking stops follows, comments on your posts, messages and notifications both ways.
--     Muting hides someone's posts and notifications from you; they aren't told.
--   * Reposts, with a notification to the author.
--   Safe to run again.
-- ======================================================================================

alter table public.profiles add column if not exists dm_policy text not null default 'everyone';
do $$ begin
  alter table public.profiles add constraint profiles_dm_policy_check check (dm_policy in ('everyone', 'following', 'nobody'));
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------- blocking and muting
create table if not exists public.user_blocks (
  blocker_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create table if not exists public.user_mutes (
  muter_id   uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  muted_id   uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (muter_id, muted_id),
  check (muter_id <> muted_id)
);
alter table public.user_blocks enable row level security;
alter table public.user_mutes  enable row level security;
drop policy if exists blocks_own on public.user_blocks;
drop policy if exists mutes_own  on public.user_mutes;
create policy blocks_own on public.user_blocks for all to authenticated using (blocker_id = auth.uid()) with check (blocker_id = auth.uid() and public.can_learn());
create policy mutes_own  on public.user_mutes  for all to authenticated using (muter_id = auth.uid())   with check (muter_id = auth.uid() and public.can_learn());

create or replace function public.blocks_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
$$;
revoke all on function public.blocks_between(uuid, uuid) from public, anon, authenticated;
-- For the signed-in user: is there a block either way between me and p_other?
create or replace function public.blocked_with(p_other uuid) returns boolean
language sql stable security definer set search_path = public as $$ select public.blocks_between(auth.uid(), p_other) $$;
revoke all on function public.blocked_with(uuid) from public, anon;
grant execute on function public.blocked_with(uuid) to authenticated;

-- Blocking someone ends follows in both directions
create or replace function public.community_on_block() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.follows where (follower_id = new.blocker_id and followee_id = new.blocked_id) or (follower_id = new.blocked_id and followee_id = new.blocker_id);
  return null;
end $$;
revoke execute on function public.community_on_block() from public, anon, authenticated;
drop trigger if exists user_blocks_after on public.user_blocks;
create trigger user_blocks_after after insert on public.user_blocks for each row execute function public.community_on_block();

drop policy if exists follows_insert on public.follows;
create policy follows_insert on public.follows for insert to authenticated with check (follower_id = auth.uid() and public.can_learn() and not public.blocked_with(followee_id));
drop policy if exists comments_insert on public.comments;
create policy comments_insert on public.comments for insert to authenticated with check (author_id = auth.uid() and public.can_learn()
  and exists (select 1 from public.posts p where p.id = post_id and not p.hidden and not public.blocked_with(p.author_id)));

-- No notifications between blocked people, or from people you have muted
create or replace function public.community_notify(p_user uuid, p_actor uuid, p_kind text, p_post uuid, p_comment uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_user = p_actor then return; end if;
  if p_actor is not null and (public.blocks_between(p_user, p_actor)
      or exists (select 1 from public.user_mutes where muter_id = p_user and muted_id = p_actor)) then return; end if;
  if p_kind in ('like', 'follow', 'repost') then   -- like, unlike, like again: one notification
    delete from public.notifications where user_id = p_user and actor_id = p_actor and kind = p_kind and post_id is not distinct from p_post;
  end if;
  insert into public.notifications (user_id, actor_id, kind, post_id, comment_id) values (p_user, p_actor, p_kind, p_post, p_comment);
end $$;
revoke execute on function public.community_notify(uuid, uuid, text, uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- reposts
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('like', 'comment', 'reply', 'follow', 'mention', 'quote', 'accepted', 'repost'));

create table if not exists public.reposts (
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  post_id    uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);
create index if not exists reposts_user_idx on public.reposts (user_id, created_at desc);
create index if not exists reposts_post_idx on public.reposts (post_id);
alter table public.reposts enable row level security;
drop policy if exists reposts_read   on public.reposts;
drop policy if exists reposts_insert on public.reposts;
drop policy if exists reposts_delete on public.reposts;
create policy reposts_read   on public.reposts for select to authenticated using (public.can_learn());
create policy reposts_insert on public.reposts for insert to authenticated with check (user_id = auth.uid() and public.can_learn()
  and exists (select 1 from public.posts p where p.id = post_id and not p.hidden and not public.blocked_with(p.author_id)));
create policy reposts_delete on public.reposts for delete to authenticated using (user_id = auth.uid());

create or replace function public.community_on_repost() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.created_at := now();
  perform public.community_notify((select author_id from public.posts where id = new.post_id), new.user_id, 'repost', new.post_id, null);
  return new;
end $$;
revoke execute on function public.community_on_repost() from public, anon, authenticated;
drop trigger if exists reposts_notify on public.reposts;
create trigger reposts_notify before insert on public.reposts for each row execute function public.community_on_repost();

-- ---------------------------------------------------------------- conversations and messages
create table if not exists public.conversations (
  id              uuid primary key default gen_random_uuid(),
  is_group        boolean not null default false,
  title           text check (char_length(title) between 1 and 80),
  dm_key          text unique,                       -- one-to-one chats: both user ids, sorted, so a pair has one chat
  created_by      uuid references public.profiles(id) on delete set null,
  created_at      timestamptz not null default now(),
  last_message_at timestamptz not null default now()
);
create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  role            text not null default 'member' check (role in ('admin', 'member')),
  status          text not null default 'active' check (status in ('active', 'request')),   -- request: not yet accepted
  muted           boolean not null default false,
  last_read_at    timestamptz not null default now(),
  cleared_at      timestamptz,                       -- "delete chat": hides messages up to this time, for you only
  joined_at       timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index if not exists conversation_members_user_idx on public.conversation_members (user_id);
create table if not exists public.dm_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id       uuid default auth.uid() references public.profiles(id) on delete set null,
  kind            text not null default 'text' check (kind in ('text', 'system')),
  body            text check (char_length(body) <= 4000),
  image_path      text,
  post_id         uuid references public.posts(id) on delete set null,
  reply_to        uuid references public.dm_messages(id) on delete set null,
  created_at      timestamptz not null default now(),
  edited_at       timestamptz,
  deleted         boolean not null default false,
  check (deleted or kind = 'system' or char_length(coalesce(body, '')) > 0 or image_path is not null or post_id is not null)
);
create index if not exists dm_messages_conv_idx on public.dm_messages (conversation_id, created_at desc);
create table if not exists public.dm_reactions (
  message_id uuid not null references public.dm_messages(id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  emoji      text not null check (emoji in ('👍', '❤️', '😂', '😮', '🙏', '✅')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
alter table public.conversations        enable row level security;
alter table public.conversation_members enable row level security;
alter table public.dm_messages             enable row level security;
alter table public.dm_reactions    enable row level security;

create or replace function public.in_conversation(p_conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_members where conversation_id = p_conv and user_id = auth.uid())
$$;
-- A message is visible to the people in its chat, except what they cleared with "delete chat"
create or replace function public.message_visible(p_conv uuid, p_at timestamptz) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.conversation_members where conversation_id = p_conv and user_id = auth.uid()
    and (cleared_at is null or p_at > cleared_at))
$$;
-- You can write in a chat you belong to, unless it is a one-to-one chat with someone you blocked or who blocked you
create or replace function public.can_message(p_conv uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_learn() and public.in_conversation(p_conv)
    and not exists (select 1 from public.conversations c join public.conversation_members m on m.conversation_id = c.id
      where c.id = p_conv and not c.is_group and m.user_id <> auth.uid() and public.blocks_between(auth.uid(), m.user_id))
$$;
revoke all on function public.in_conversation(uuid) from public, anon;
revoke all on function public.message_visible(uuid, timestamptz) from public, anon;
revoke all on function public.can_message(uuid) from public, anon;
grant execute on function public.in_conversation(uuid), public.message_visible(uuid, timestamptz), public.can_message(uuid) to authenticated;

-- A reply must quote a message from the same chat
create or replace function public.dm_reply_ok(p_conv uuid, p_reply uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_reply is null or exists (select 1 from public.dm_messages where id = p_reply and conversation_id = p_conv)
$$;
revoke all on function public.dm_reply_ok(uuid, uuid) from public, anon;
grant execute on function public.dm_reply_ok(uuid, uuid) to authenticated;

-- Chats and memberships change only through the functions below
drop policy if exists conv_read on public.conversations;
create policy conv_read on public.conversations for select to authenticated using (public.in_conversation(id));
drop policy if exists convm_read  on public.conversation_members;
drop policy if exists convm_leave on public.conversation_members;
create policy convm_read on public.conversation_members for select to authenticated using (public.in_conversation(conversation_id));

drop policy if exists dm_msg_read   on public.dm_messages;
drop policy if exists dm_msg_insert on public.dm_messages;
drop policy if exists dm_msg_update on public.dm_messages;
create policy dm_msg_read on public.dm_messages for select to authenticated using (public.message_visible(conversation_id, created_at));
create policy dm_msg_insert on public.dm_messages for insert to authenticated with check (
  sender_id = auth.uid() and kind = 'text' and not deleted and public.can_message(conversation_id)
  and (image_path is null or image_path like conversation_id::text || '/' || auth.uid()::text || '/%')
  and (post_id is null or exists (select 1 from public.posts p where p.id = post_id and not p.hidden))
  and public.dm_reply_ok(conversation_id, reply_to));
create policy dm_msg_update on public.dm_messages for update to authenticated using (sender_id = auth.uid() and kind = 'text') with check (sender_id = auth.uid());

drop policy if exists dm_react_read   on public.dm_reactions;
drop policy if exists dm_react_write  on public.dm_reactions;
drop policy if exists dm_react_change on public.dm_reactions;
drop policy if exists dm_react_delete on public.dm_reactions;
create policy dm_react_read on public.dm_reactions for select to authenticated
  using (exists (select 1 from public.dm_messages m where m.id = message_id and public.in_conversation(m.conversation_id)));
create policy dm_react_write on public.dm_reactions for insert to authenticated with check (user_id = auth.uid()
  and exists (select 1 from public.dm_messages m where m.id = message_id and not m.deleted and m.kind = 'text' and public.can_message(m.conversation_id)));
create policy dm_react_change on public.dm_reactions for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy dm_react_delete on public.dm_reactions for delete to authenticated using (user_id = auth.uid());

-- New messages: server time, a flood limit, and the chat moves to the top of everyone's list
create or replace function public.dm_messages_before() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.created_at := clock_timestamp(); new.edited_at := null;
    if new.kind = 'text' and (select count(*) from public.dm_messages where sender_id = new.sender_id and created_at > now() - interval '1 minute') >= 30 then
      raise exception 'You are sending messages too quickly. Wait a minute and try again.';
    end if;
    return new;
  end if;
  -- Updates: you can edit the text for 15 minutes, or delete the message (it shows as deleted)
  if old.deleted then raise exception 'This message was deleted'; end if;
  new.conversation_id := old.conversation_id; new.sender_id := old.sender_id; new.kind := old.kind;
  new.created_at := old.created_at; new.reply_to := old.reply_to;
  if new.deleted then
    new.body := null; new.image_path := null; new.post_id := null; new.edited_at := old.edited_at;
  else
    new.image_path := old.image_path; new.post_id := old.post_id;
    if new.body is distinct from old.body then
      if old.created_at < now() - interval '15 minutes' then raise exception 'Messages can be edited for 15 minutes after sending'; end if;
      new.edited_at := now();
    else new.edited_at := old.edited_at; end if;
  end if;
  return new;
end $$;
create or replace function public.dm_messages_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id;
  if new.kind = 'text' then   -- writing in a chat accepts it and marks it read for you
    update public.conversation_members set last_read_at = new.created_at, status = 'active'
      where conversation_id = new.conversation_id and user_id = new.sender_id;
  end if;
  return null;
end $$;
revoke execute on function public.dm_messages_before() from public, anon, authenticated;
revoke execute on function public.dm_messages_after() from public, anon, authenticated;
drop trigger if exists dm_messages_before on public.dm_messages;
create trigger dm_messages_before before insert or update on public.dm_messages for each row execute function public.dm_messages_before();
drop trigger if exists dm_messages_after on public.dm_messages;
create trigger dm_messages_after after insert on public.dm_messages for each row execute function public.dm_messages_after();

-- Whether p_from may start a chat with (or add to a group) p_to
create or replace function public.dm_allowed(p_from uuid, p_to uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when not exists (select 1 from public.profiles where id = p_to) then 'That person is not on ROAR Community.'
    when public.blocks_between(p_from, p_to) then 'You can''t message this person.'
    when (select dm_policy from public.profiles where id = p_to) = 'nobody' then 'This person has turned off new messages.'
    when (select dm_policy from public.profiles where id = p_to) = 'following'
      and not exists (select 1 from public.follows where follower_id = p_to and followee_id = p_from) then 'This person only accepts messages from people they follow.'
    else null end
$$;
revoke all on function public.dm_allowed(uuid, uuid) from public, anon, authenticated;

create or replace function public.dm_system(p_conv uuid, p_text text) returns void
language sql security definer set search_path = public as $$
  insert into public.dm_messages (conversation_id, sender_id, kind, body) values (p_conv, auth.uid(), 'system', left(p_text, 4000))
$$;
revoke all on function public.dm_system(uuid, text) from public, anon, authenticated;

create or replace function public.dm_me() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.can_learn() then raise exception 'Only ROAR members can use messages.'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Set up your Community profile first.'; end if;
  return auth.uid();
end $$;
revoke all on function public.dm_me() from public, anon, authenticated;

-- Open (or find) the one-to-one chat with p_user. A chat from someone they don't follow arrives as a request.
create or replace function public.dm_open(p_user uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.dm_me(); k text; cid uuid; why text;
begin
  if p_user = me then raise exception 'You can''t message yourself.'; end if;
  k := least(me::text, p_user::text) || ':' || greatest(me::text, p_user::text);
  select id into cid from public.conversations where dm_key = k;
  if cid is not null then
    if public.blocks_between(me, p_user) then raise exception 'You can''t message this person.'; end if;
    return cid;
  end if;
  why := public.dm_allowed(me, p_user);
  if why is not null then raise exception '%', why; end if;
  insert into public.conversations (is_group, dm_key, created_by) values (false, k, me) returning id into cid;
  insert into public.conversation_members (conversation_id, user_id, role) values (cid, me, 'admin');
  insert into public.conversation_members (conversation_id, user_id, status, last_read_at)
    values (cid, p_user, case when exists (select 1 from public.follows where follower_id = p_user and followee_id = me) then 'active' else 'request' end, '-infinity');
  return cid;
end $$;

create or replace function public.dm_add(p_conv uuid, p_users uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := public.dm_me(); u uuid; why text; n int := 0; names text := '';
begin
  if not exists (select 1 from public.conversations where id = p_conv and is_group) then raise exception 'That group was not found.'; end if;
  if not exists (select 1 from public.conversation_members where conversation_id = p_conv and user_id = me and role = 'admin') then
    raise exception 'Only group admins can add people.'; end if;
  if (select count(*) from public.conversation_members where conversation_id = p_conv) + coalesce(array_length(p_users, 1), 0) > 50 then
    raise exception 'A group can have up to 50 people.'; end if;
  foreach u in array coalesce(p_users, '{}') loop
    continue when u = me or exists (select 1 from public.conversation_members where conversation_id = p_conv and user_id = u);
    why := public.dm_allowed(me, u);
    if why is not null then raise exception '% (%)', why, (select display_name from public.profiles where id = u); end if;
    insert into public.conversation_members (conversation_id, user_id, status, last_read_at)
      values (p_conv, u, case when exists (select 1 from public.follows where follower_id = u and followee_id = me) then 'active' else 'request' end, '-infinity');
    names := names || case when n > 0 then ', ' else '' end || (select display_name from public.profiles where id = u);
    n := n + 1;
  end loop;
  if n > 0 then perform public.dm_system(p_conv, (select display_name from public.profiles where id = me) || ' added ' || names); end if;
  return n;
end $$;

create or replace function public.dm_group(p_title text, p_users uuid[]) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.dm_me(); cid uuid; t text := btrim(coalesce(p_title, ''));
begin
  if char_length(t) not between 1 and 80 then raise exception 'Give the group a name (up to 80 characters).'; end if;
  if coalesce(array_length(p_users, 1), 0) < 1 then raise exception 'Add at least one person.'; end if;
  insert into public.conversations (is_group, title, created_by) values (true, t, me) returning id into cid;
  insert into public.conversation_members (conversation_id, user_id, role) values (cid, me, 'admin');
  perform public.dm_system(cid, (select display_name from public.profiles where id = me) || ' created the group "' || t || '"');
  perform public.dm_add(cid, p_users);
  return cid;
end $$;

create or replace function public.dm_rename(p_conv uuid, p_title text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.dm_me(); t text := btrim(coalesce(p_title, ''));
begin
  if char_length(t) not between 1 and 80 then raise exception 'Give the group a name (up to 80 characters).'; end if;
  if not exists (select 1 from public.conversations c join public.conversation_members m on m.conversation_id = c.id
    where c.id = p_conv and c.is_group and m.user_id = me) then raise exception 'That group was not found.'; end if;
  update public.conversations set title = t where id = p_conv;
  perform public.dm_system(p_conv, (select display_name from public.profiles where id = me) || ' renamed the group "' || t || '"');
end $$;

-- Admins remove people or make them admins; anyone can leave. The longest-standing member takes over if the last admin leaves.
create or replace function public.dm_member(p_conv uuid, p_user uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.dm_me(); nm text := (select display_name from public.profiles where id = p_user);
begin
  if not exists (select 1 from public.conversations where id = p_conv and is_group) then raise exception 'That group was not found.'; end if;
  if p_action = 'leave' then
    if p_user <> me then raise exception 'You can only leave for yourself.'; end if;
    delete from public.conversation_members where conversation_id = p_conv and user_id = me;
    if not exists (select 1 from public.conversation_members where conversation_id = p_conv) then
      delete from public.conversations where id = p_conv; return;
    end if;
    if not exists (select 1 from public.conversation_members where conversation_id = p_conv and role = 'admin') then
      update public.conversation_members set role = 'admin' where conversation_id = p_conv
        and user_id = (select user_id from public.conversation_members where conversation_id = p_conv order by joined_at limit 1);
    end if;
    perform public.dm_system(p_conv, nm || ' left the group');
    return;
  end if;
  if not exists (select 1 from public.conversation_members where conversation_id = p_conv and user_id = me and role = 'admin') then
    raise exception 'Only group admins can do that.'; end if;
  if p_action = 'remove' and p_user <> me then
    delete from public.conversation_members where conversation_id = p_conv and user_id = p_user;
    if found then perform public.dm_system(p_conv, (select display_name from public.profiles where id = me) || ' removed ' || nm); end if;
  elsif p_action = 'admin' then
    update public.conversation_members set role = 'admin' where conversation_id = p_conv and user_id = p_user;
    if found then perform public.dm_system(p_conv, nm || ' is now an admin'); end if;
  else raise exception 'Unknown action'; end if;
end $$;

-- Your own settings for a chat: read, mute, accept a request, or clear it from your list
create or replace function public.dm_set(p_conv uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not public.in_conversation(p_conv) then raise exception 'That chat was not found.'; end if;
  update public.conversation_members set
    last_read_at = case when p_action = 'read' then now() else last_read_at end,
    muted        = case when p_action = 'mute' then true when p_action = 'unmute' then false else muted end,
    status       = case when p_action = 'accept' then 'active' else status end,
    cleared_at   = case when p_action = 'clear' then now() else cleared_at end
  where conversation_id = p_conv and user_id = me;
end $$;

-- Your chats, newest first, with the last message, unread count and the people in each (one call for the inbox)
create or replace function public.dm_inbox() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'last_message_at' desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', c.id, 'is_group', c.is_group, 'title', c.title, 'last_message_at', c.last_message_at,
      'status', me.status, 'muted', me.muted, 'role', me.role, 'last_read_at', me.last_read_at,
      'unread', (select count(*) from public.dm_messages m where m.conversation_id = c.id and m.created_at > me.last_read_at
                   and m.created_at > coalesce(me.cleared_at, '-infinity') and m.sender_id is distinct from auth.uid() and m.kind = 'text' and not m.deleted),
      'last', (select jsonb_build_object('id', m.id, 'kind', m.kind, 'body', left(m.body, 140), 'sender_id', m.sender_id, 'deleted', m.deleted,
                 'image', m.image_path is not null, 'post', m.post_id is not null, 'created_at', m.created_at)
               from public.dm_messages m where m.conversation_id = c.id and m.created_at > coalesce(me.cleared_at, '-infinity') order by m.created_at desc limit 1),
      'n', (select count(*) from public.conversation_members x where x.conversation_id = c.id),
      'members', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'display_name', p.display_name,
                    'avatar_path', p.avatar_path, 'role', x.role, 'last_read_at', x.last_read_at) order by x.joined_at), '[]')
                  from public.conversation_members x join public.profiles p on p.id = x.user_id where x.conversation_id = c.id)
    ) x
    from public.conversation_members me join public.conversations c on c.id = me.conversation_id
    where me.user_id = auth.uid() and public.can_learn()
      and exists (select 1 from public.dm_messages m where m.conversation_id = c.id and m.created_at > coalesce(me.cleared_at, '-infinity'))
  ) s
$$;
-- The red number on "Messages": chats with unread messages (not muted), and waiting requests
create or replace function public.dm_unread() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'chats', count(*) filter (where me.status = 'active' and not me.muted and exists (select 1 from public.dm_messages m where m.conversation_id = me.conversation_id
      and m.created_at > me.last_read_at and m.created_at > coalesce(me.cleared_at, '-infinity') and m.sender_id is distinct from auth.uid() and m.kind = 'text' and not m.deleted)),
    'requests', count(*) filter (where me.status = 'request' and exists (select 1 from public.dm_messages m where m.conversation_id = me.conversation_id
      and m.created_at > coalesce(me.cleared_at, '-infinity') and m.kind = 'text')))
  from public.conversation_members me where me.user_id = auth.uid() and public.can_learn()
$$;
revoke all on function public.dm_open(uuid), public.dm_add(uuid, uuid[]), public.dm_group(text, uuid[]), public.dm_rename(uuid, text),
  public.dm_member(uuid, uuid, text), public.dm_set(uuid, text), public.dm_inbox(), public.dm_unread() from public, anon;
grant execute on function public.dm_open(uuid), public.dm_add(uuid, uuid[]), public.dm_group(text, uuid[]), public.dm_rename(uuid, text),
  public.dm_member(uuid, uuid, text), public.dm_set(uuid, text), public.dm_inbox(), public.dm_unread() to authenticated;

-- Reporting a message: the report keeps a copy of that message for the Founders' Council (they can't open the chat)
alter table public.post_reports add column if not exists message_id uuid references public.dm_messages(id) on delete set null;
alter table public.post_reports add column if not exists excerpt text check (char_length(excerpt) <= 4000);
alter table public.post_reports drop constraint if exists post_reports_check;
alter table public.post_reports drop constraint if exists post_reports_target;
alter table public.post_reports add constraint post_reports_target check (post_id is not null or comment_id is not null or message_id is not null or excerpt is not null);
drop policy if exists reports_insert on public.post_reports;
create policy reports_insert on public.post_reports for insert to authenticated with check (reporter_id = auth.uid() and status = 'open' and public.can_learn() and message_id is null and excerpt is null);

create or replace function public.dm_report(p_message uuid, p_reason text, p_details text) returns void
language plpgsql security definer set search_path = public as $$
declare m public.dm_messages;
begin
  perform public.dm_me();
  select * into m from public.dm_messages where id = p_message;
  if m.id is null or not public.message_visible(m.conversation_id, m.created_at) then raise exception 'That message was not found.'; end if;
  if m.sender_id = auth.uid() or m.kind <> 'text' then raise exception 'You can only report messages from other people.'; end if;
  insert into public.post_reports (message_id, excerpt, reporter_id, reason, details)
    values (m.id, coalesce(nullif(m.body, ''), case when m.image_path is not null then '[photo]' when m.post_id is not null then '[shared post]' else '' end)
      || ' (from ' || coalesce((select display_name || ' @' || username from public.profiles where id = m.sender_id), 'a former member') || ')',
      auth.uid(), p_reason, left(p_details, 1000));
end $$;
revoke all on function public.dm_report(uuid, text, text) from public, anon;
grant execute on function public.dm_report(uuid, text, text) to authenticated;

-- Photos in chats live in their own private bucket, readable only by the people in that chat: <chat id>/<sender id>/<file>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dm', 'dm', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
create or replace function public.dm_file_ok(p_name text, p_write boolean) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare parts text[] := string_to_array(p_name, '/');
begin
  if coalesce(array_length(parts, 1), 0) <> 3 or parts[1] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  if p_write then return parts[2] = auth.uid()::text and public.can_message(parts[1]::uuid); end if;
  return public.in_conversation(parts[1]::uuid);
end $$;
revoke all on function public.dm_file_ok(text, boolean) from public, anon;
grant execute on function public.dm_file_ok(text, boolean) to authenticated;
drop policy if exists dm_files_read   on storage.objects;
drop policy if exists dm_files_insert on storage.objects;
drop policy if exists dm_files_delete on storage.objects;
create policy dm_files_read   on storage.objects for select to authenticated using (bucket_id = 'dm' and public.dm_file_ok(name, false));
create policy dm_files_insert on storage.objects for insert to authenticated with check (bucket_id = 'dm' and public.dm_file_ok(name, true));
create policy dm_files_delete on storage.objects for delete to authenticated using (bucket_id = 'dm' and split_part(name, '/', 2) = auth.uid()::text);

-- New messages reach open chats straight away (Supabase Realtime applies the read rules above)
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.dm_messages; exception when duplicate_object then null; end;
  end if;
end $$;

-- State chapters are withdrawn: Community keeps special interest groups only.
-- Their memberships go with them (on delete cascade); any chapter posts stay in the main feed.
delete from public.groups where kind = 'chapter';
update public.posts set chapter = null where chapter is not null;

-- ======================================================================================
-- PART 24: Founders' photos from the console, pinned profile posts, pinned chats (2026-12-18)
--   * Any founder can upload a photo for any founder in the Founders' console, so a founder
--     appears with a photo on the website even before they set up a Community profile.
--     A founder's own Community picture still wins; a new Community profile starts with it.
--   * Members can pin one of their own posts to the top of their profile.
--   * Members can pin chats to the top of their Messages list.
--   Safe to run again.
-- ======================================================================================

alter table public.founders add column if not exists photo_path text check (photo_path is null or photo_path like 'council/%');

-- Founders upload council photos into the community bucket under council/
drop policy if exists community_council_photo_insert on storage.objects;
create policy community_council_photo_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'community' and (storage.foldername(name))[1] = 'council' and public.is_founder());
drop policy if exists community_council_photo_delete on storage.objects;
create policy community_council_photo_delete on storage.objects for delete to authenticated
  using (bucket_id = 'community' and (storage.foldername(name))[1] = 'council' and public.is_founder());

create or replace function public.set_founder_photo(p_founder_id text, p_path text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid;
begin
  if not public.is_founder() then raise exception 'Only the Founders'' Council can change founders'' photos.'; end if;
  if p_path is not null and p_path !~ '^council/[0-9a-f-]{36}\.jpg$' then raise exception 'Upload the photo first.'; end if;
  update public.founders set photo_path = p_path where founder_id = p_founder_id;
  if not found then raise exception 'That founder was not found.'; end if;
  -- If they have a Community profile without a picture, it gets this one too
  select u.id into uid from public.founders f join auth.users u on lower(u.email) = f.email where f.founder_id = p_founder_id;
  if uid is not null and p_path is not null then
    update public.profiles set avatar_path = p_path where id = uid and avatar_path is null;
  end if;
end $$;
revoke all on function public.set_founder_photo(text, text) from public, anon;
grant execute on function public.set_founder_photo(text, text) to authenticated;

-- A founder's new Community profile starts with their council photo
create or replace function public.profiles_founder_photo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.avatar_path is null then
    select f.photo_path into new.avatar_path from public.founders f join auth.users u on lower(u.email) = f.email where u.id = new.id;
  end if;
  return new;
end $$;
revoke execute on function public.profiles_founder_photo() from public, anon, authenticated;
drop trigger if exists profiles_founder_photo on public.profiles;
create trigger profiles_founder_photo before insert on public.profiles for each row execute function public.profiles_founder_photo();

-- Public photos: a founder's Community picture, or else their council photo
create or replace function public.is_founder_avatar(p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p join auth.users u on u.id = p.id join public.founders f on f.email = lower(u.email) where p.avatar_path = p_path)
      or exists (select 1 from public.founders where photo_path = p_path)
$$;
grant execute on function public.is_founder_avatar(text) to anon, authenticated;

create or replace function public.public_founder_photos() returns table (founder_id text, avatar_path text)
language sql stable security definer set search_path = public as $$
  select f.founder_id, coalesce(p.avatar_path, f.photo_path)
  from public.founders f
  left join auth.users u on lower(u.email) = f.email
  left join public.profiles p on p.id = u.id
  where coalesce(p.avatar_path, f.photo_path) is not null and f.founder_id is not null
  order by f.founder_id
$$;
grant execute on function public.public_founder_photos() to anon, authenticated;

create or replace function public.public_founders() returns table (founder_id text, name text, cabinet_role text, avatar_path text, sort int)
language sql stable security definer set search_path = public as $$
  select f.founder_id, f.name, f.cabinet_role, coalesce(p.avatar_path, f.photo_path), f.sort::int
  from public.founders f
  left join auth.users u on lower(u.email) = f.email
  left join public.profiles p on p.id = u.id
  where f.founder_id is not null
  order by f.sort nulls last, f.founder_id
$$;
grant execute on function public.public_founders() to anon, authenticated;

-- ---------------------------------------------------------------- pin a post to your profile
alter table public.profiles add column if not exists pinned_post_id uuid references public.posts(id) on delete set null;
create or replace function public.profiles_pin_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.pinned_post_id is not null and new.pinned_post_id is distinct from old.pinned_post_id
     and not exists (select 1 from public.posts where id = new.pinned_post_id and author_id = new.id and not hidden) then
    raise exception 'You can only pin your own posts.';
  end if;
  return new;
end $$;
revoke execute on function public.profiles_pin_check() from public, anon, authenticated;
drop trigger if exists profiles_pin_check on public.profiles;
create trigger profiles_pin_check before update on public.profiles for each row execute function public.profiles_pin_check();

-- ---------------------------------------------------------------- pinned chats
alter table public.conversation_members add column if not exists pinned boolean not null default false;
create or replace function public.dm_set(p_conv uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if not public.in_conversation(p_conv) then raise exception 'That chat was not found.'; end if;
  if p_action = 'pin' and (select count(*) from public.conversation_members where user_id = me and pinned) >= 5 then
    raise exception 'You can pin up to 5 chats.'; end if;
  update public.conversation_members set
    last_read_at = case when p_action = 'read' then now() else last_read_at end,
    muted        = case when p_action = 'mute' then true when p_action = 'unmute' then false else muted end,
    status       = case when p_action = 'accept' then 'active' else status end,
    cleared_at   = case when p_action = 'clear' then now() else cleared_at end,
    pinned       = case when p_action = 'pin' then true when p_action in ('unpin', 'clear') then false else pinned end
  where conversation_id = p_conv and user_id = me;
end $$;

create or replace function public.dm_inbox() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x->>'pinned')::boolean desc, x->>'last_message_at' desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', c.id, 'is_group', c.is_group, 'title', c.title, 'last_message_at', c.last_message_at,
      'status', me.status, 'muted', me.muted, 'pinned', me.pinned, 'role', me.role, 'last_read_at', me.last_read_at,
      'unread', (select count(*) from public.dm_messages m where m.conversation_id = c.id and m.created_at > me.last_read_at
                   and m.created_at > coalesce(me.cleared_at, '-infinity') and m.sender_id is distinct from auth.uid() and m.kind = 'text' and not m.deleted),
      'last', (select jsonb_build_object('id', m.id, 'kind', m.kind, 'body', left(m.body, 140), 'sender_id', m.sender_id, 'deleted', m.deleted,
                 'image', m.image_path is not null, 'post', m.post_id is not null, 'created_at', m.created_at)
               from public.dm_messages m where m.conversation_id = c.id and m.created_at > coalesce(me.cleared_at, '-infinity') order by m.created_at desc limit 1),
      'n', (select count(*) from public.conversation_members x where x.conversation_id = c.id),
      'members', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'username', p.username, 'display_name', p.display_name,
                    'avatar_path', p.avatar_path, 'role', x.role, 'last_read_at', x.last_read_at) order by x.joined_at), '[]')
                  from public.conversation_members x join public.profiles p on p.id = x.user_id where x.conversation_id = c.id)
    ) x
    from public.conversation_members me join public.conversations c on c.id = me.conversation_id
    where me.user_id = auth.uid() and public.can_learn()
      and exists (select 1 from public.dm_messages m where m.conversation_id = c.id and m.created_at > coalesce(me.cleared_at, '-infinity'))
  ) s
$$;

-- =====================================================================
-- PART 25: Security audit fixes and Academy figures (2026-12-18)
-- * A founder's first sign-in needs a one-time setup code. Before this, anyone who knew the username of a
--   founder without a password (a new founder, or one whose password was just reset) could choose it.
--   The Chairman gets the code when resetting a password; it works once, lasts 3 days, and is cleared
--   after 5 wrong tries. Codes are kept hashed in a table nobody can read through the API.
-- * Visitors who are not signed in can no longer call helper and trigger functions they never need.
-- * Fixed search_path on six functions (Supabase linter 0011).
-- * The Academy store accepts the notes' figures (JPEG), which only approved members and founders can read.
-- Safe to run again.
-- =====================================================================
create table if not exists public.founder_setup_codes (
  founder_id text primary key references public.founders(founder_id) on update cascade on delete cascade,
  code_hash  text not null,
  expires_at timestamptz not null,
  tries      int not null default 0
);
alter table public.founder_setup_codes enable row level security;
revoke all on public.founder_setup_codes from anon, authenticated;

drop function if exists public.founder_reset_password(text);
create function public.founder_reset_password(p_username text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare f public.founders; code text := '';
  abc constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   -- no 0/O, 1/I/L
begin
  if not public.can_reset_passwords() then raise exception 'Only the Chairman can reset passwords.'; end if;
  select * into f from public.founders where lower(username) = lower(trim(p_username)) for update;
  if f.email is null then raise exception 'Unknown username.'; end if;
  for i in 1..8 loop
    code := code || substr(abc, 1 + (get_byte(gen_random_bytes(1), 0) % length(abc)), 1);
    if i = 4 then code := code || '-'; end if;
  end loop;
  update auth.users set encrypted_password = crypt(gen_random_uuid()::text || clock_timestamp()::text, gen_salt('bf')), updated_at = now() where lower(email) = f.email;
  update public.founders set password_set = false where email = f.email;
  insert into public.founder_setup_codes (founder_id, code_hash, expires_at, tries)
    values (f.founder_id, crypt(replace(code, '-', ''), gen_salt('bf')), now() + interval '3 days', 0)
    on conflict (founder_id) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, tries = 0;
  return code;
end $$;
revoke all on function public.founder_reset_password(text) from public, anon;
grant execute on function public.founder_reset_password(text) to authenticated;

drop function if exists public.founder_first_login(text, text);
drop function if exists public.founder_first_login(text, text, text);
-- Returns 'ok', or a message for the person signing in. A wrong code is returned rather than raised, so the
-- count of wrong tries is kept (raising would roll it back).
create function public.founder_first_login(p_username text, p_password text, p_code text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare f public.founders; c public.founder_setup_codes; given text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
begin
  if char_length(coalesce(p_password, '')) < 10 then raise exception 'Use at least 10 characters.'; end if;
  select * into f from public.founders where lower(username) = lower(trim(p_username)) for update;
  if f.email is null then raise exception 'That username is not on the Founders'' Council list.'; end if;
  if f.password_set then raise exception 'This account already has a password. Sign in with it, or ask the Chairman to reset it.'; end if;
  select * into c from public.founder_setup_codes where founder_id = f.founder_id for update;
  if c.founder_id is null or c.expires_at < now() then
    raise exception 'You need a new setup code. Ask the Chairman to reset your password: they get a code to send you.';
  end if;
  if c.code_hash <> crypt(given, c.code_hash) then
    if c.tries + 1 >= 5 then
      delete from public.founder_setup_codes where founder_id = f.founder_id;
      return 'That setup code is not right, and it has now been cancelled after 5 tries. Ask the Chairman for a new one.';
    end if;
    update public.founder_setup_codes set tries = tries + 1 where founder_id = f.founder_id;
    return 'That setup code is not right. Check it and try again.';
  end if;
  if not exists (select 1 from auth.users where lower(email) = f.email) then
    perform public.founder_move_login('missing@founders.roar.invalid', f.email, f.founder_id, f.name);
  end if;
  update auth.users set encrypted_password = crypt(p_password, gen_salt('bf')), updated_at = now() where lower(email) = f.email;
  if not found then raise exception 'This founder''s login could not be found. Ask the Chairman to check the Founders page.'; end if;
  update public.founders set password_set = true where email = f.email;
  delete from public.founder_setup_codes where founder_id = f.founder_id;
  return 'ok';
end $$;
revoke all on function public.founder_first_login(text, text, text) from public;
grant execute on function public.founder_first_login(text, text, text) to anon, authenticated;

-- Functions visitors never need (signed-in use is unchanged; triggers run whatever the caller's rights)
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as fn, p.prorettype = 'trigger'::regtype as trg
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.prosecdef
      and (p.prorettype = 'trigger'::regtype or p.proname in (
        'can_reset_passwords', 'cast_ballot', 'community_badges', 'community_badges_for', 'election_stats',
        'event_checkin', 'founder_mark_attendance', 'founder_set_password', 'member_can_vote',
        'mentorship_contacts', 'post_poll_results'))
  loop
    execute format('revoke execute on function %s from public, anon', r.fn);
    if r.trg then execute format('revoke execute on function %s from authenticated', r.fn);
    else execute format('grant execute on function %s to authenticated', r.fn); end if;
  end loop;
end $$;

-- Linter 0011: pin the search path
do $$
declare r record;
begin
  for r in select p.oid::regprocedure as fn from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in ('my_email', 'stories_fix_times', 'founders_normalise',
             'membership_certificate_no', 'fee_for', 'referral_code_for')
  loop execute format('alter function %s set search_path = public', r.fn); end loop;
end $$;

-- Academy figures (crops from textbooks; members only through the existing academy_read rule)
update storage.buckets set allowed_mime_types = array['application/json', 'image/jpeg'] where id = 'academy';

-- Visitors' reads of events, opportunities and resources check can_learn() in their row rules (PART 21).
-- Without this grant every visitor request to those tables failed with "permission denied".
grant execute on function public.can_learn() to anon;

-- =====================================================================
-- PART 26: Phone and desktop notifications (web push) (2026-12-18)
-- Members choose, per device, to get Community activity and/or messages as phone or desktop notifications.
-- How it works: a new row in notifications or dm_messages calls the "send-push" Edge Function through pg_net.
-- The function checks a shared secret, works out who should hear about it and sends the push.
-- The signing keys (VAPID) and the shared secret live in Supabase Vault, never in this file or the website:
--   push_hook_secret, push_function_url, vapid_public, vapid_private, vapid_subject  (see SETUP.md)
-- Without them nothing is sent and nothing breaks. Message pushes never include the message text.
-- Safe to run again.
-- =====================================================================
do $$ begin create extension if not exists pg_net; exception when others then raise notice 'pg_net is not available here'; end $$;

create table if not exists public.push_subscriptions (
  endpoint   text primary key check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  user_id    uuid not null references auth.users(id) on delete cascade,
  p256dh     text not null check (char_length(p256dh) <= 200),
  auth       text not null check (char_length(auth) <= 100),
  kinds      text[] not null default array['community', 'messages'],
  agent      text check (char_length(agent) <= 120),
  created_at timestamptz not null default now(),
  last_sent  timestamptz
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
drop policy if exists push_own_read on public.push_subscriptions;
create policy push_own_read on public.push_subscriptions for select to authenticated using (user_id = auth.uid());
grant select on public.push_subscriptions to authenticated;

-- Subscribing goes through this function, so a device that changes hands moves to the new account
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_kinds text[], p_agent text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.can_learn() then raise exception 'Notifications are for ROAR members.'; end if;
  if p_endpoint !~ '^https://' then raise exception 'Not a push address.'; end if;
  if (select count(*) from public.push_subscriptions where user_id = auth.uid()) >= 10
     and not exists (select 1 from public.push_subscriptions where endpoint = p_endpoint) then
    raise exception 'Notifications are on for 10 devices already. Turn them off on one first.';
  end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth, kinds, agent)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth,
          coalesce((select array_agg(k) from unnest(p_kinds) k where k in ('community', 'messages')), '{}'), left(p_agent, 120))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth,
    kinds = excluded.kinds, agent = excluded.agent;
end $$;
create or replace function public.push_unsubscribe(p_endpoint text) returns void
language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid()
$$;
revoke all on function public.push_subscribe(text, text, text, text[], text) from public, anon;
revoke all on function public.push_unsubscribe(text) from public, anon;
grant execute on function public.push_subscribe(text, text, text, text[], text) to authenticated;
grant execute on function public.push_unsubscribe(text) to authenticated;

-- For the Edge Function only (it signs in with the service role)
create or replace function public.push_config() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  if to_regnamespace('vault') is null then return '{}'::jsonb; end if;
  execute $q$select coalesce(jsonb_object_agg(name, decrypted_secret), '{}'::jsonb) from vault.decrypted_secrets
            where name in ('push_hook_secret', 'vapid_public', 'vapid_private', 'vapid_subject')$q$ into r;
  return r;
end $$;
revoke all on function public.push_config() from public, anon, authenticated;
grant execute on function public.push_config() to service_role;

-- Calls the Edge Function, but only when someone could actually receive the push
create or replace function public.push_hook() returns trigger
language plpgsql security definer set search_path = public as $$
declare secret text; url text; anyone boolean;
begin
  if to_regnamespace('net') is null or to_regnamespace('vault') is null then return null; end if;
  if tg_table_name = 'notifications' then
    anyone := exists (select 1 from public.push_subscriptions where user_id = new.user_id and 'community' = any (kinds));
  else
    if new.kind <> 'text' or new.deleted then return null; end if;
    anyone := exists (select 1 from public.conversation_members cm join public.push_subscriptions s on s.user_id = cm.user_id
                      where cm.conversation_id = new.conversation_id and cm.user_id <> new.sender_id
                        and cm.status = 'active' and not cm.muted and 'messages' = any (s.kinds));
  end if;
  if not anyone then return null; end if;
  execute $q$select max(decrypted_secret) filter (where name = 'push_hook_secret'), max(decrypted_secret) filter (where name = 'push_function_url')
            from vault.decrypted_secrets where name in ('push_hook_secret', 'push_function_url')$q$ into secret, url;
  if secret is null or url is null then return null; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 5000)'
    using url, jsonb_build_object('table', tg_table_name, 'id', new.id), jsonb_build_object('Content-Type', 'application/json', 'x-roar-hook', secret);
  return null;
exception when others then
  return null;   -- a push problem must never stop a post, like or message
end $$;
revoke all on function public.push_hook() from public, anon, authenticated;
drop trigger if exists notifications_push on public.notifications;
create trigger notifications_push after insert on public.notifications for each row execute function public.push_hook();
drop trigger if exists dm_messages_push on public.dm_messages;
create trigger dm_messages_push after insert on public.dm_messages for each row execute function public.push_hook();

-- Community notifications arrive live in the members' area (Realtime), like messages
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'notifications') then
    execute 'alter publication supabase_realtime add table public.notifications';
  end if;
end $$;

-- =====================================================================
-- PART 27: Terms, case of the week, flashcards, conferences, research matchmaking, publications,
-- stipend index, reputation and badges, event RSVPs with QR check-in, member spotlight,
-- wellbeing check-in, peer listeners, year in review (2026-12-18). Safe to run again.
-- =====================================================================

-- ---------------------------------------------------------------- Terms of use, community guidelines, code of conduct
create table if not exists public.terms_acceptances (
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  version     text not null check (char_length(version) between 1 and 40),
  accepted_at timestamptz not null default now(),
  primary key (user_id, version)
);
alter table public.terms_acceptances enable row level security;
revoke all on public.terms_acceptances from anon;
drop policy if exists terms_own on public.terms_acceptances;
drop policy if exists terms_add on public.terms_acceptances;
create policy terms_own on public.terms_acceptances for select to authenticated using (user_id = auth.uid() or public.is_founder());
create policy terms_add on public.terms_acceptances for insert to authenticated with check (user_id = auth.uid());

-- ---------------------------------------------------------------- Notifications: deadlines and research interest
alter table public.notifications add column if not exists note text check (char_length(note) <= 300);
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('like', 'comment', 'reply', 'follow', 'mention', 'quote', 'accepted', 'repost', 'deadline', 'interest'));

-- ---------------------------------------------------------------- Case of the week
create table if not exists public.cases (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 3 and 200),
  site         text check (char_length(site) <= 80),
  presentation text not null check (char_length(presentation) between 20 and 6000),
  question     text not null check (char_length(question) between 5 and 400),
  options      text[] not null check (cardinality(options) between 2 and 5),
  opens_at     timestamptz not null default now(),
  closes_at    timestamptz not null,
  expert_name  text check (char_length(expert_name) <= 120),
  expert_view  text check (char_length(expert_view) <= 8000),
  refs         text check (char_length(refs) <= 3000),
  published    boolean not null default false,
  created_at   timestamptz not null default now(),
  check (closes_at > opens_at)
);
alter table public.cases enable row level security;
revoke all on public.cases from anon;
drop policy if exists cases_founders on public.cases;
create policy cases_founders on public.cases for all to authenticated using (public.is_founder()) with check (public.is_founder());

create table if not exists public.case_votes (
  case_id    uuid not null references public.cases(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  choice     int not null check (choice between 0 and 4),
  reason     text check (char_length(reason) <= 1000),
  created_at timestamptz not null default now(),
  primary key (case_id, user_id)
);
alter table public.case_votes enable row level security;
revoke all on public.case_votes from anon, authenticated;
grant select on public.case_votes to authenticated;
drop policy if exists case_votes_own on public.case_votes;
create policy case_votes_own on public.case_votes for select to authenticated using (user_id = auth.uid());

-- Members see published cases; the vote count after voting (or once voting closes), the expert view once voting closes
create or replace function public.case_list() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by x->>'opens_at' desc), '[]'::jsonb) from (
    select jsonb_build_object('id', c.id, 'title', c.title, 'site', c.site, 'presentation', c.presentation, 'question', c.question,
      'options', c.options, 'opens_at', c.opens_at, 'closes_at', c.closes_at, 'open', now() < c.closes_at,
      'my_choice', v.choice,
      'expert_name', case when v.choice is not null or now() >= c.closes_at then c.expert_name end,
      'expert_view', case when now() >= c.closes_at then c.expert_view end,
      'refs', case when now() >= c.closes_at then c.refs end,
      'votes', case when v.choice is not null or now() >= c.closes_at then
        (select jsonb_agg((select count(*) from public.case_votes w where w.case_id = c.id and w.choice = i - 1) order by i)
           from generate_series(1, cardinality(c.options)) i) end) x
    from public.cases c left join public.case_votes v on v.case_id = c.id and v.user_id = auth.uid()
    where c.published and c.opens_at <= now() and public.can_learn()) s
$$;
create or replace function public.case_vote(p_case uuid, p_choice int, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare c public.cases;
begin
  if not public.can_learn() then raise exception 'Case of the week is for ROAR members.'; end if;
  select * into c from public.cases where id = p_case and published and opens_at <= now();
  if c.id is null then raise exception 'That case was not found.'; end if;
  if now() >= c.closes_at then raise exception 'Voting on this case has closed.'; end if;
  if p_choice < 0 or p_choice >= cardinality(c.options) then raise exception 'Choose one of the options.'; end if;
  insert into public.case_votes (case_id, user_id, choice, reason) values (p_case, auth.uid(), p_choice, nullif(left(trim(coalesce(p_reason, '')), 1000), ''))
    on conflict (case_id, user_id) do update set choice = excluded.choice, reason = excluded.reason, created_at = now();
end $$;
revoke all on function public.case_list() from public, anon;
revoke all on function public.case_vote(uuid, int, text) from public, anon;
grant execute on function public.case_list() to authenticated;
grant execute on function public.case_vote(uuid, int, text) to authenticated;

-- ---------------------------------------------------------------- Flashcards (spaced repetition on the notes' revision cards)
create table if not exists public.flashcard_reviews (
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  note_key    text not null check (char_length(note_key) between 3 and 160),
  box         int not null default 0 check (box between 0 and 6),
  due         date not null,
  reviewed_at timestamptz not null default now(),
  primary key (user_id, note_key)
);
alter table public.flashcard_reviews enable row level security;
revoke all on public.flashcard_reviews from anon;
drop policy if exists flash_read on public.flashcard_reviews;
drop policy if exists flash_write on public.flashcard_reviews;
create policy flash_read on public.flashcard_reviews for select to authenticated using (user_id = auth.uid());
create policy flash_write on public.flashcard_reviews for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_learn());

-- ---------------------------------------------------------------- Conference deadlines
create table if not exists public.conferences (
  id                uuid primary key default gen_random_uuid(),
  slug              text unique check (slug ~ '^[a-z0-9-]{3,60}$'),
  name              text not null check (char_length(name) between 3 and 200),
  organiser         text check (char_length(organiser) <= 200),
  area              text not null default 'Radiation oncology' check (area in ('Radiation oncology','Brachytherapy','Particle therapy','Medical physics','Oncology')),
  city              text check (char_length(city) <= 80),
  country           text check (char_length(country) <= 80),
  starts_on         date,
  ends_on           date,
  abstract_deadline date,
  late_deadline     date,
  grant_deadline    date,
  grant_note        text check (char_length(grant_note) <= 500),
  url               text check (url is null or url ~* '^https://'),
  notes             text check (char_length(notes) <= 1000),
  checked_on        date,
  published         boolean not null default false,
  created_at        timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
alter table public.conferences enable row level security;
revoke all on public.conferences from anon;
drop policy if exists conf_read on public.conferences;
drop policy if exists conf_founders on public.conferences;
create policy conf_read on public.conferences for select to authenticated using (published and public.can_learn());
create policy conf_founders on public.conferences for all to authenticated using (public.is_founder()) with check (public.is_founder());

create table if not exists public.conference_follows (
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  conference_id uuid not null references public.conferences(id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (user_id, conference_id)
);
alter table public.conference_follows enable row level security;
revoke all on public.conference_follows from anon;
drop policy if exists conf_follow_own on public.conference_follows;
create policy conf_follow_own on public.conference_follows for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_learn());

create table if not exists public.conference_reminders_sent (
  user_id uuid not null references auth.users(id) on delete cascade,
  conference_id uuid not null references public.conferences(id) on delete cascade,
  which text not null, deadline date not null, days int not null,
  primary key (user_id, conference_id, which, deadline, days)
);
alter table public.conference_reminders_sent enable row level security;
revoke all on public.conference_reminders_sent from anon, authenticated;

-- Daily: remind followers 30, 7 and 1 day before each deadline (email, plus a Community notification and push)
create or replace function public.conference_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; today date := (now() at time zone 'Asia/Kolkata')::date; label text; msg text;
begin
  if auth.uid() is not null and not public.is_founder() then raise exception 'Only founders can run this.'; end if;
  for r in
    select f.user_id, c.id cid, c.name, d.which, d.deadline, (d.deadline - today) days, u.email
    from public.conference_follows f
    join public.conferences c on c.id = f.conference_id and c.published
    join auth.users u on u.id = f.user_id
    cross join lateral (values ('abstract', c.abstract_deadline), ('late', c.late_deadline), ('grant', c.grant_deadline)) d(which, deadline)
    where d.deadline is not null and (d.deadline - today) in (30, 7, 1)
  loop
    insert into public.conference_reminders_sent values (r.user_id, r.cid, r.which, r.deadline, r.days) on conflict do nothing;
    if not found then continue; end if;
    label := case r.which when 'abstract' then 'abstract deadline' when 'late' then 'late-breaking abstract deadline' else 'travel grant deadline' end;
    msg := r.name || ': ' || label || case when r.days = 1 then ' is tomorrow' else ' is in ' || r.days || ' days' end || ' (' || to_char(r.deadline, 'DD Mon YYYY') || ').';
    if r.email !~ '\.invalid$' then
      insert into public.email_outbox (to_user, to_email, kind, subject, body, link)
      values (r.user_id, r.email, 'deadline', left(msg, 200), msg || E'\n\nYou follow this conference in My ROAR. Unfollow it there to stop these reminders.', 'portal/#careers/conferences');
    end if;
    if exists (select 1 from public.profiles where id = r.user_id) then
      insert into public.notifications (user_id, actor_id, kind, note) values (r.user_id, null, 'deadline', left(msg, 300));
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.conference_reminders() from public, anon;
grant execute on function public.conference_reminders() to authenticated;
do $$ begin
  if to_regnamespace('cron') is not null then
    perform cron.unschedule('roar-deadlines') where exists (select 1 from cron.job where jobname = 'roar-deadlines');
    perform cron.schedule('roar-deadlines', '45 2 * * *', 'select public.conference_reminders()');   -- 08:15 IST
  end if;
exception when others then raise notice 'Could not schedule conference reminders: %', sqlerrm;
end $$;

-- Conferences as checked on 18 December 2026; founders keep them current in the console
insert into public.conferences (slug, name, organiser, area, city, country, starts_on, ends_on, abstract_deadline, late_deadline, url, notes, checked_on, published) values
 ('estro-2027', 'ESTRO 2027', 'European SocieTy for Radiotherapy and Oncology', 'Radiation oncology', 'Milan', 'Italy', '2027-05-21', '2027-05-25', '2026-11-11', '2027-03-31',
  'https://www.estro.org/Congresses/ESTRO-2027-(1)', 'Late-breaking abstracts open on 17 March 2027 and must be new since the regular deadline.', '2026-12-18', true),
 ('astro-2027', 'ASTRO 69th Annual Meeting', 'American Society for Radiation Oncology', 'Radiation oncology', 'Chicago', 'USA', '2027-09-18', '2027-09-22', '2027-03-01', null,
  'https://www.astro.org/meetings-and-education/micro-sites/2027/annual-meeting/learn/abstracts/important-deadlines-e115f10eb52739592f5a7d3cabca54e6',
  'No separate late-breaking deadline: a placeholder must be submitted by the general deadline (11:59 pm Pacific time).', '2026-12-18', true),
 ('asco-2027', 'ASCO Annual Meeting 2027', 'American Society of Clinical Oncology', 'Oncology', 'Chicago', 'USA', '2027-06-04', '2027-06-08', null, null,
  'https://conferences.asco.org/am/dates-know', 'Abstract deadline not yet confirmed by ASCO; in 2026 it was in late January.', '2026-12-18', true),
 ('esmo-2027', 'ESMO Congress 2027', 'European Society for Medical Oncology', 'Oncology', 'Barcelona', 'Spain', '2027-09-17', '2027-09-21', null, null,
  'https://www.esmo.org/meeting-calendar', 'Dates from published calendars; abstract deadline not yet announced (in 2026 it was in May).', '2026-12-18', true),
 ('abs-2027', 'American Brachytherapy Society Annual Conference 2027', 'American Brachytherapy Society', 'Brachytherapy', 'Tampa', 'USA', '2027-06-23', '2027-06-26', null, null,
  'https://www.americanbrachytherapy.org/', 'Abstract deadline not yet announced.', '2026-12-18', true),
 ('ptcog-2027', 'PTCOG 65 and PTCOG-AO 2027', 'Particle Therapy Co-Operative Group', 'Particle therapy', 'Bangkok', 'Thailand', '2027-06-07', '2027-06-12', null, null,
  null, 'Dates from the organisers'' invitation letter; confirm on the PTCOG website before booking.', '2026-12-18', true),
 ('aroicon-2027', 'AROICON 2027', 'Association of Radiation Oncologists of India', 'Radiation oncology', null, 'India', null, null, null, null,
  null, 'Dates and venue not yet announced. The Founders'' Council will add them here when AROI announces them.', '2026-12-18', true)
on conflict (slug) do nothing;

-- ---------------------------------------------------------------- Research matchmaking
create table if not exists public.research_ideas (
  id          uuid primary key default gen_random_uuid(),
  author_id   uuid not null default auth.uid() references auth.users(id) on delete cascade,
  author_name text not null check (char_length(author_name) between 2 and 120),
  title       text not null check (char_length(title) between 5 and 200),
  summary     text not null check (char_length(summary) between 30 and 3000),
  area        text check (char_length(area) <= 80),
  design      text check (design in ('Retrospective study','Prospective study','Clinical trial','Survey','Systematic review or meta-analysis','Physics or dosimetry','Other')),
  looking_for text[] not null default '{}' check (looking_for <@ array['Co-authors','Partner centres','Statistician','Senior guide','Writing help','Data collection']),
  status      text not null default 'open' check (status in ('open','closed')),
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
alter table public.research_ideas enable row level security;
revoke all on public.research_ideas from anon;
drop policy if exists ideas_read on public.research_ideas;
drop policy if exists ideas_add on public.research_ideas;
drop policy if exists ideas_edit on public.research_ideas;
drop policy if exists ideas_del on public.research_ideas;
create policy ideas_read on public.research_ideas for select to authenticated using (public.can_learn() and (not hidden or author_id = auth.uid() or public.is_founder()));
create policy ideas_add on public.research_ideas for insert to authenticated with check (author_id = auth.uid() and public.can_learn() and not hidden);
create policy ideas_edit on public.research_ideas for update to authenticated using (author_id = auth.uid() or public.is_founder()) with check (public.is_founder() or (author_id = auth.uid() and not hidden));
create policy ideas_del on public.research_ideas for delete to authenticated using (author_id = auth.uid() or public.is_founder());

-- Only founders hide or un-hide an idea
create or replace function public.protect_idea() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_founder() then return new; end if;
  new.hidden := old.hidden; new.author_id := old.author_id;
  return new;
end $$;
revoke all on function public.protect_idea() from public, anon, authenticated;
drop trigger if exists research_ideas_protect on public.research_ideas;
create trigger research_ideas_protect before update on public.research_ideas for each row execute function public.protect_idea();

create table if not exists public.research_idea_interest (
  idea_id    uuid not null references public.research_ideas(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 120),
  message    text not null check (char_length(message) between 10 and 1000),
  created_at timestamptz not null default now(),
  primary key (idea_id, user_id)
);
alter table public.research_idea_interest enable row level security;
revoke all on public.research_idea_interest from anon;
drop policy if exists interest_read on public.research_idea_interest;
drop policy if exists interest_add on public.research_idea_interest;
drop policy if exists interest_del on public.research_idea_interest;
create policy interest_read on public.research_idea_interest for select to authenticated
  using (user_id = auth.uid() or public.is_founder() or exists (select 1 from public.research_ideas i where i.id = idea_id and i.author_id = auth.uid()));
create policy interest_add on public.research_idea_interest for insert to authenticated
  with check (user_id = auth.uid() and public.can_learn() and exists (select 1 from public.research_ideas i where i.id = idea_id and i.status = 'open' and not i.hidden and i.author_id <> auth.uid()));
create policy interest_del on public.research_idea_interest for delete to authenticated using (user_id = auth.uid());

create or replace function public.research_interest_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid; t text;
begin
  select author_id, title into a, t from public.research_ideas where id = new.idea_id;
  if exists (select 1 from public.profiles where id = a) then
    insert into public.notifications (user_id, actor_id, kind, note)
    values (a, (select id from public.profiles where id = new.user_id), 'interest', left(new.name || ' would like to join your research idea "' || t || '".', 300));
  end if;
  return null;
end $$;
revoke all on function public.research_interest_notify() from public, anon, authenticated;
drop trigger if exists research_interest_after on public.research_idea_interest;
create trigger research_interest_after after insert on public.research_idea_interest for each row execute function public.research_interest_notify();

-- ---------------------------------------------------------------- Publications on profiles
create table if not exists public.publications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind       text not null check (kind in ('Journal article','Abstract','Poster','Oral presentation','Book chapter','Thesis','Other')),
  title      text not null check (char_length(title) between 5 and 400),
  authors    text check (char_length(authors) <= 1000),
  venue      text check (char_length(venue) <= 300),
  year       int not null check (year between 1980 and 2100),
  link       text check (link is null or link ~* '^https?://'),
  created_at timestamptz not null default now()
);
create index if not exists publications_user_idx on public.publications (user_id, year desc);
alter table public.publications enable row level security;
revoke all on public.publications from anon;
drop policy if exists pubs_read on public.publications;
drop policy if exists pubs_own on public.publications;
create policy pubs_read on public.publications for select to authenticated using (public.can_learn() or user_id = auth.uid());
create policy pubs_own on public.publications for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_learn());

-- ---------------------------------------------------------------- Stipend index: by state too, and year-on-year
create or replace function public.pay_survey_results(p_year int) returns jsonb
language sql stable security definer set search_path = public as $$
  with s as (select * from public.pay_survey where year = p_year),
  g as (
    select x.by, x.grp, count(*) n,
      percentile_cont(0.5) within group (order by s.stipend_inr) stipend, percentile_cont(0.5) within group (order by s.hours_week) hours,
      percentile_cont(0.5) within group (order by s.nights_month) nights, percentile_cont(0.5) within group (order by s.leave_days) leave,
      round(100.0 * avg(case when s.paid_on_time then 1 when s.paid_on_time is not null then 0 end)) on_time, round(avg(s.satisfaction), 1) sat
    from s cross join lateral (values ('stage', s.stage), ('sector', s.sector), ('state', s.state)) x(by, grp)
    where x.grp is not null and x.grp <> ''
    group by x.by, x.grp)
  select jsonb_build_object('year', p_year, 'total', (select count(*) from s), 'min_group', 5,
    'groups', coalesce((select jsonb_agg(jsonb_build_object('by', by, 'group', grp, 'n', n, 'stipend', stipend, 'hours', hours,
       'nights', nights, 'leave', leave, 'on_time', on_time, 'satisfaction', sat) order by by, grp) from g where n >= 5), '[]'::jsonb))
  where public.can_learn()
$$;
create or replace function public.pay_trend() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('year', year, 'stage', stage, 'n', n, 'stipend', stipend) order by year, stage), '[]'::jsonb) from (
    select year, stage, count(*) n, percentile_cont(0.5) within group (order by stipend_inr) stipend
    from public.pay_survey where year >= extract(year from now())::int - 5 and stipend_inr is not null
    group by year, stage having count(*) >= 5) t
  where public.can_learn()
$$;
revoke all on function public.pay_trend() from public, anon;
grant execute on function public.pay_trend() to authenticated;

-- ---------------------------------------------------------------- Member spotlight
create table if not exists public.spotlights (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid references public.profiles(id) on delete set null,
  name       text not null check (char_length(name) between 2 and 120),
  role_line  text check (char_length(role_line) <= 200),
  title      text not null check (char_length(title) between 5 and 160),
  story      text not null check (char_length(story) between 50 and 3000),
  month      date not null,
  consent    boolean not null default false,
  published  boolean not null default false,
  created_at timestamptz not null default now(),
  check (not published or consent)
);
alter table public.spotlights enable row level security;
revoke all on public.spotlights from anon;
drop policy if exists spot_founders on public.spotlights;
drop policy if exists spot_read on public.spotlights;
create policy spot_founders on public.spotlights for all to authenticated using (public.is_founder()) with check (public.is_founder());
create policy spot_read on public.spotlights for select to authenticated using (published);
create or replace function public.public_spotlight() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', s.name, 'role_line', s.role_line, 'title', s.title, 'story', s.story, 'month', s.month,
    'avatar_path', p.avatar_path, 'username', p.username)
  from public.spotlights s left join public.profiles p on p.id = s.user_id
  where s.published and s.consent order by s.month desc, s.created_at desc limit 1
$$;
grant execute on function public.public_spotlight() to anon, authenticated;
-- The spotlighted member's photo becomes public too (like founders' photos)
create or replace function public.is_founder_avatar(p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles p join auth.users u on u.id = p.id join public.founders f on f.email = lower(u.email) where p.avatar_path = p_path)
      or exists (select 1 from public.founders where photo_path = p_path)
      or exists (select 1 from public.spotlights s join public.profiles p on p.id = s.user_id where s.published and s.consent and p.avatar_path = p_path)
$$;
grant execute on function public.is_founder_avatar(text) to anon, authenticated;

-- ---------------------------------------------------------------- Event RSVPs and QR check-in
create table if not exists public.event_rsvps (
  event_id      uuid not null references public.events(id) on delete cascade,
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name          text not null check (char_length(name) between 2 and 120),
  status        text not null default 'going' check (status in ('going','maybe','cancelled')),
  token         uuid not null unique default gen_random_uuid(),
  checked_in_at timestamptz,
  created_at    timestamptz not null default now(),
  primary key (event_id, user_id)
);
alter table public.event_rsvps enable row level security;
revoke all on public.event_rsvps from anon;
drop policy if exists rsvp_read on public.event_rsvps;
drop policy if exists rsvp_add on public.event_rsvps;
drop policy if exists rsvp_edit on public.event_rsvps;
create policy rsvp_read on public.event_rsvps for select to authenticated using (user_id = auth.uid() or public.is_founder());
create policy rsvp_add on public.event_rsvps for insert to authenticated
  with check (user_id = auth.uid() and public.can_learn() and exists (select 1 from public.events e where e.id = event_id and e.published and coalesce(e.ends_on, e.starts_on) >= (now() at time zone 'Asia/Kolkata')::date));
create policy rsvp_edit on public.event_rsvps for update to authenticated using (user_id = auth.uid() or public.is_founder()) with check (user_id = auth.uid() or public.is_founder());
create or replace function public.protect_rsvp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_founder() then return new; end if;
  if tg_op = 'INSERT' then new.checked_in_at := null; new.token := gen_random_uuid(); return new; end if;
  new.checked_in_at := old.checked_in_at; new.token := old.token; new.event_id := old.event_id; new.user_id := old.user_id;
  return new;
end $$;
revoke all on function public.protect_rsvp() from public, anon, authenticated;
drop trigger if exists event_rsvps_protect on public.event_rsvps;
create trigger event_rsvps_protect before insert or update on public.event_rsvps for each row execute function public.protect_rsvp();

-- A founder scans the member's QR (it opens the console at #checkin/<token>): look it up, then check in
create or replace function public.rsvp_lookup(p_token uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', r.name, 'status', r.status, 'checked_in_at', r.checked_in_at, 'event_id', e.id, 'event', e.title,
    'starts_on', e.starts_on, 'cme_hours', e.cme_hours, 'certificate_no', (select a.certificate_no from public.attendance a where a.event_id = r.event_id and a.user_id = r.user_id))
  from public.event_rsvps r join public.events e on e.id = r.event_id
  where r.token = p_token and public.is_founder()
$$;
create or replace function public.rsvp_checkin(p_token uuid) returns text
language plpgsql security definer set search_path = public as $$
declare r public.event_rsvps; no text;
begin
  if not public.is_founder() then raise exception 'Only founders can check people in.'; end if;
  select * into r from public.event_rsvps where token = p_token;
  if r.event_id is null then raise exception 'This ticket was not found.'; end if;
  update public.event_rsvps set checked_in_at = coalesce(checked_in_at, now()), status = 'going' where token = p_token;
  insert into public.attendance (event_id, user_id, name_on_certificate, method) values (r.event_id, r.user_id, r.name, 'founder')
    on conflict (event_id, user_id) do update set name_on_certificate = public.attendance.name_on_certificate
    returning certificate_no into no;
  return no;
end $$;
revoke all on function public.rsvp_lookup(uuid) from public, anon;
revoke all on function public.rsvp_checkin(uuid) from public, anon;
grant execute on function public.rsvp_lookup(uuid) to authenticated;
grant execute on function public.rsvp_checkin(uuid) to authenticated;
-- How many are going (for members, without names)
create or replace function public.rsvp_counts() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(event_id, n), '{}'::jsonb) from (select event_id, count(*) n from public.event_rsvps where status = 'going' group by event_id) t
  where public.can_learn()
$$;
revoke all on function public.rsvp_counts() from public, anon;
grant execute on function public.rsvp_counts() to authenticated;

-- ---------------------------------------------------------------- Wellbeing check-in (anonymous)
create table if not exists public.wellbeing_done (
  user_id uuid not null references auth.users(id) on delete cascade,
  month   text not null check (month ~ '^\d{4}-\d{2}$'),
  primary key (user_id, month)
);
alter table public.wellbeing_done enable row level security;
revoke all on public.wellbeing_done from anon, authenticated;
grant select on public.wellbeing_done to authenticated;
drop policy if exists wellbeing_done_own on public.wellbeing_done;
create policy wellbeing_done_own on public.wellbeing_done for select to authenticated using (user_id = auth.uid());
create table if not exists public.wellbeing_responses (     -- no user id: nobody, founders included, can link an answer to a person
  id       uuid primary key default gen_random_uuid(),
  month    text not null check (month ~ '^\d{4}-\d{2}$'),
  stage    text check (char_length(stage) <= 40),
  coping   int not null check (coping between 1 and 5),
  workload int not null check (workload between 1 and 5),
  support  boolean not null default false
);
alter table public.wellbeing_responses enable row level security;
revoke all on public.wellbeing_responses from anon, authenticated;
create or replace function public.submit_wellbeing(p_coping int, p_workload int, p_stage text, p_support boolean) returns void
language plpgsql security definer set search_path = public as $$
declare m text := to_char(now() at time zone 'Asia/Kolkata', 'YYYY-MM');
begin
  if not public.can_learn() then raise exception 'The check-in is for ROAR members.'; end if;
  insert into public.wellbeing_done values (auth.uid(), m) on conflict do nothing;
  if not found then raise exception 'You have already checked in this month. Thank you.'; end if;
  insert into public.wellbeing_responses (month, stage, coping, workload, support)
  values (m, case when p_stage in ('PG year 1','PG year 2','PG year 3','Senior resident','Fellow','Consultant') then p_stage end, p_coping, p_workload, coalesce(p_support, false));
end $$;
-- Founders see monthly totals only, and only for months with at least 5 answers
create or replace function public.wellbeing_summary() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('month', month, 'n', n, 'coping', coping, 'workload', workload, 'low', low, 'support', support, 'by_stage', by_stage) order by month desc), '[]'::jsonb)
  from (
    select month, count(*) n, round(avg(coping), 1) coping, round(avg(workload), 1) workload,
      round(100.0 * avg(case when coping <= 2 then 1 else 0 end)) low, round(100.0 * avg(case when support then 1 else 0 end)) support,
      (select jsonb_object_agg(stage, c) from (select stage, round(avg(coping), 1) c from public.wellbeing_responses w2 where w2.month = w.month and stage is not null group by stage having count(*) >= 5) z) by_stage
    from public.wellbeing_responses w group by month having count(*) >= 5) t
  where public.is_founder()
$$;
revoke all on function public.submit_wellbeing(int, int, text, boolean) from public, anon;
revoke all on function public.wellbeing_summary() from public, anon;
grant execute on function public.submit_wellbeing(int, int, text, boolean) to authenticated;
grant execute on function public.wellbeing_summary() to authenticated;

-- ---------------------------------------------------------------- Peer listeners
create table if not exists public.peer_listeners (
  user_id      uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  display_name text not null check (char_length(display_name) between 2 and 80),
  about        text not null check (char_length(about) between 30 and 800),
  languages    text[] not null default '{}' check (cardinality(languages) <= 8),
  availability text check (char_length(availability) <= 200),
  status       text not null default 'pending' check (status in ('pending','approved','paused')),
  agreed_at    timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
alter table public.peer_listeners enable row level security;
revoke all on public.peer_listeners from anon;
drop policy if exists listeners_read on public.peer_listeners;
drop policy if exists listeners_own on public.peer_listeners;
drop policy if exists listeners_edit on public.peer_listeners;
drop policy if exists listeners_del on public.peer_listeners;
create policy listeners_read on public.peer_listeners for select to authenticated using ((status = 'approved' and public.can_learn()) or user_id = auth.uid() or public.is_founder());
create policy listeners_own on public.peer_listeners for insert to authenticated with check (user_id = auth.uid() and public.can_learn());
create policy listeners_edit on public.peer_listeners for update to authenticated using (user_id = auth.uid() or public.is_founder()) with check (user_id = auth.uid() or public.is_founder());
create policy listeners_del on public.peer_listeners for delete to authenticated using (user_id = auth.uid() or public.is_founder());
create or replace function public.protect_listener() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.is_founder() then return new; end if;
  if tg_op = 'INSERT' then new.status := 'pending'; return new; end if;
  if new.status = 'approved' and old.status <> 'approved' then new.status := old.status; end if;   -- only founders approve
  new.user_id := old.user_id;
  return new;
end $$;
revoke all on function public.protect_listener() from public, anon, authenticated;
drop trigger if exists peer_listeners_protect on public.peer_listeners;
create trigger peer_listeners_protect before insert or update on public.peer_listeners for each row execute function public.protect_listener();

-- ---------------------------------------------------------------- Reputation and badges
-- Points: 1 for each like on your posts, 2 for each upvote on your answers or comments, 2 for each repost, 15 for each accepted answer
create or replace function public.community_reputation(p_users uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  with u as (select distinct unnest(p_users[1:200]) id),
  pts as (
    select u.id,
      (select count(*) from public.post_likes l join public.posts p on p.id = l.post_id where p.author_id = u.id and not p.hidden and l.user_id <> u.id) likes,
      (select count(*) from public.comment_votes v join public.comments c on c.id = v.comment_id where c.author_id = u.id and not c.hidden and v.value = 1 and v.user_id <> u.id) upvotes,
      (select count(*) from public.reposts r join public.posts p on p.id = r.post_id where p.author_id = u.id and not p.hidden and r.user_id <> u.id) reposts,
      (select count(*) from public.posts p join public.comments c on c.id = p.accepted_comment_id where c.author_id = u.id and p.author_id <> u.id and not c.hidden) accepted
    from u),
  t as (select *, likes + 2 * upvotes + 2 * reposts + 15 * accepted total from pts)
  select coalesce(jsonb_object_agg(t.id, jsonb_build_object('points', total, 'accepted', accepted,
    'badges', array_remove(array[
      case when accepted >= 10 then 'Trusted answerer' when accepted >= 1 then 'Helpful' end,
      case when total >= 500 then 'Top contributor' when total >= 100 then 'Contributor' end,
      case when exists (select 1 from public.mentors m where m.user_id = t.id and m.status = 'approved') then 'Mentor' end,
      case when exists (select 1 from public.peer_listeners l where l.user_id = t.id and l.status = 'approved') then 'Peer listener' end,
      case when exists (select 1 from public.spotlights s where s.user_id = t.id and s.published) then 'Spotlight' end], null))), '{}'::jsonb)
  from t where auth.uid() is not null
$$;
-- Top contributors over the last p_days days
create or replace function public.top_contributors(p_days int) returns jsonb
language sql stable security definer set search_path = public as $$
  with since as (select now() - make_interval(days => least(greatest(p_days, 1), 366)) t),
  ev as (
    select p.author_id uid, 1 pts from public.post_likes l join public.posts p on p.id = l.post_id, since where l.created_at >= since.t and not p.hidden and l.user_id <> p.author_id
    union all select c.author_id, 2 from public.comment_votes v join public.comments c on c.id = v.comment_id, since where v.created_at >= since.t and v.value = 1 and not c.hidden and v.user_id <> c.author_id
    union all select p.author_id, 2 from public.reposts r join public.posts p on p.id = r.post_id, since where r.created_at >= since.t and not p.hidden and r.user_id <> p.author_id),
  tot as (select uid, sum(pts)::int pts from ev group by uid order by 2 desc limit 10)
  select coalesce(jsonb_agg(jsonb_build_object('id', pr.id, 'username', pr.username, 'display_name', pr.display_name, 'avatar_path', pr.avatar_path, 'points', tot.pts) order by tot.pts desc), '[]'::jsonb)
  from tot join public.profiles pr on pr.id = tot.uid
  where auth.uid() is not null
$$;
revoke all on function public.community_reputation(uuid[]) from public, anon;
revoke all on function public.top_contributors(int) from public, anon;
grant execute on function public.community_reputation(uuid[]) to authenticated;
grant execute on function public.top_contributors(int) to authenticated;

-- ---------------------------------------------------------------- Year in review (each member, their own year)
create or replace function public.my_year(p_year int) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('year', p_year,
    'notes_read', (select count(*) from public.study_progress where user_id = auth.uid() and status in ('read','known') and extract(year from updated_at) = p_year),
    'answers', (select coalesce(sum(answers), 0) from public.academy_activity where user_id = auth.uid() and extract(year from day) = p_year),
    'study_days', (select count(*) from public.academy_activity where user_id = auth.uid() and extract(year from day) = p_year and (answers > 0 or notes > 0)),
    'flashcards', (select count(*) from public.flashcard_reviews where user_id = auth.uid() and extract(year from reviewed_at) = p_year),
    'cme_hours', (select coalesce(sum(hours), 0) from public.cme_entries where user_id = auth.uid() and extract(year from activity_date) = p_year),
    'sessions', (select count(*) from public.attendance where user_id = auth.uid() and extract(year from created_at) = p_year),
    'posts', (select count(*) from public.posts where author_id = auth.uid() and extract(year from created_at) = p_year),
    'answers_given', (select count(*) from public.comments where author_id = auth.uid() and extract(year from created_at) = p_year),
    'likes_received', (select count(*) from public.post_likes l join public.posts p on p.id = l.post_id where p.author_id = auth.uid() and extract(year from l.created_at) = p_year),
    'accepted', (select count(*) from public.posts p join public.comments c on c.id = p.accepted_comment_id where c.author_id = auth.uid() and extract(year from p.created_at) = p_year),
    'cases', (select count(*) from public.case_votes where user_id = auth.uid() and extract(year from created_at) = p_year),
    'publications', (select count(*) from public.publications where user_id = auth.uid() and year = p_year))
  where auth.uid() is not null
$$;
revoke all on function public.my_year(int) from public, anon;
grant execute on function public.my_year(int) to authenticated;

-- ======================================================================================
-- PART 28: Report a whole chat (2026-12-17)
--   * From a chat's Details, a member can report the chat (a one-to-one chat or a group).
--   * The reporter picks which of the other people's messages to include, up to 20. Only those
--     are copied into the report for the Founders' Council; the Council still can't open the chat.
--   * The report names the other person (or the group), so the Council knows who it is about.
--   Safe to run again.
-- ======================================================================================
create or replace function public.dm_report_chat(p_conv uuid, p_messages uuid[], p_reason text, p_details text) returns void
language plpgsql security definer set search_path = public as $$
declare
  c public.conversations;
  who text;
  body text := '';
  n int := 0;
  r record;
begin
  perform public.dm_me();
  select * into c from public.conversations where id = p_conv;
  if c.id is null or not public.in_conversation(p_conv) then raise exception 'That chat was not found.'; end if;
  if coalesce(array_length(p_messages, 1), 0) > 20 then raise exception 'Choose up to 20 messages.'; end if;
  if c.is_group then
    who := 'Group chat "' || coalesce(c.title, 'untitled') || '"';
  else
    who := 'Private chat with ' || coalesce((select p.display_name || ' @' || p.username from public.conversation_members m
      join public.profiles p on p.id = m.user_id where m.conversation_id = p_conv and m.user_id <> auth.uid() limit 1), 'a former member');
  end if;
  for r in
    select m.created_at, coalesce(nullif(m.body, ''), case when m.image_path is not null then '[photo]' when m.post_id is not null then '[shared post]' else '' end) as txt,
      coalesce((select p.display_name || ' @' || p.username from public.profiles p where p.id = m.sender_id), 'a former member') as sender
    from public.dm_messages m
    where m.id = any(coalesce(p_messages, '{}')) and m.conversation_id = p_conv and m.kind = 'text' and not m.deleted
      and m.sender_id is distinct from auth.uid() and public.message_visible(p_conv, m.created_at)
    order by m.created_at
  loop
    n := n + 1;
    body := body || E'\n' || to_char(r.created_at at time zone 'Asia/Kolkata', 'DD Mon HH24:MI') || ' · ' || r.sender || ': ' || left(r.txt, 400);
  end loop;
  if coalesce(array_length(p_messages, 1), 0) > 0 and n = 0 then raise exception 'Those messages could not be found in this chat.'; end if;
  insert into public.post_reports (excerpt, reporter_id, reason, details)
    values (left(who || case when n = 0 then E'\n(No messages were shared.)' else E'\n' || n || ' message' || case when n > 1 then 's' else '' end || ' shared:' || body end, 4000),
      auth.uid(), p_reason, left(p_details, 1000));
end $$;
revoke all on function public.dm_report_chat(uuid, uuid[], text, text) from public, anon;
grant execute on function public.dm_report_chat(uuid, uuid[], text, text) to authenticated;

-- ======================================================================================
-- PART 29: Founders' Council members are always current (2026-12-19)
--   * Founders don't pay, so their membership certificate shows as current without a payment record.
--   Safe to run again.
-- ======================================================================================
create or replace function public.verify_membership(p_no text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'certificate_no', public.membership_certificate_no(m),
    'name', m.full_name, 'member_no', m.member_no,
    'category', case m.category when 'resident' then 'Ordinary Member (Resident)' when 'young_ro' then 'Ordinary Member (Young Radiation Oncologist)'
                                when 'senior' then 'Senior Member' when 'honorary' then 'Honorary Member' else 'Member' end,
    'founding', m.plan = 'founding',
    'life', m.plan in ('lifetime', 'founding'),
    'since', coalesce(m.approved_at, m.created_at),
    'paid_until', m.paid_until,
    'status', m.status,
    'current', m.status = 'approved' and (m.fee_deferred
               or exists (select 1 from public.founders f where lower(f.email) = lower(m.email))
               or (m.plan in ('lifetime', 'founding') and m.payment_ref is not null)
               or (m.paid_until is not null and m.paid_until >= (now() at time zone 'Asia/Kolkata')::date)))
  from public.members m
  where m.member_no is not null and m.status in ('approved', 'lapsed')
    and public.membership_certificate_no(m) = upper(trim(p_no))
  limit 1
$$;
grant execute on function public.verify_membership(text) to anon, authenticated;

-- ======================================================================================
-- PART 30: Founding Member fee: Rs 1,500 a month, or Rs 18,000 for the year (2026-12-23)
--   * Founding Membership is still for life; the fee is for the first year only (12 months), then nothing.
--   * members.fee_period: how a Founding Member pays. Only founders can set it. Receipts use it.
--   Safe to run again.
-- ======================================================================================
alter table public.members add column if not exists fee_period text not null default 'monthly' check (fee_period in ('monthly', 'yearly'));

create or replace function public.fee_for(p_plan text) returns int
language sql immutable as $$ select case p_plan when 'annual' then 500 when 'lifetime' then 5000 when 'founding' then 1500 else null end $$;

create or replace function public.protect_fee_period() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_founder() then return new; end if;
  new.fee_period := case when tg_op = 'UPDATE' then old.fee_period else 'monthly' end;
  return new;
end $$;
revoke all on function public.protect_fee_period() from public, anon, authenticated;
drop trigger if exists members_protect_fee_period on public.members;
create trigger members_protect_fee_period before insert or update on public.members
  for each row execute function public.protect_fee_period();

create or replace function public.issue_receipt() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.payment_ref is null or new.payment_ref is not distinct from old.payment_ref or new.fee_deferred then return new; end if;
  insert into public.receipts (receipt_no, member_id, user_id, name, member_no, plan, amount_inr, period_until, payment_ref, issued_by)
  values ('ROAR-R-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYY') || '-' || lpad(nextval('public.receipt_no_seq')::text, 4, '0'),
          new.id, new.user_id, new.full_name, new.member_no, new.plan,
          case when new.plan = 'founding' and new.fee_period = 'yearly' then 18000 else coalesce(public.fee_for(new.plan), 0) end,
          case when new.plan = 'annual' then new.paid_until else null end, new.payment_ref,
          coalesce(nullif(public.my_email(), ''), 'online payment'));
  return new;
end $$;

-- ======================================================================================
-- PART 31: WhatsApp number is compulsory for applicants; members can add an alternate number (2026-12-23)
--   * The application form no longer offers the fee deferral; founders can still set it in the console.
--   * Founders are exempt from the rule: their own member records have no number yet.
--   Safe to run again.
-- ======================================================================================
alter table public.members add column if not exists alt_phone text check (char_length(alt_phone) <= 40);

create or replace function public.phone_ok(p text) returns boolean
language sql immutable as $$
  select coalesce(trim(p) ~ '^\+?[0-9 ().-]+$' and regexp_replace(p, '[^0-9]', '', 'g') ~ '^[0-9]{10,15}$', false) $$;

create or replace function public.require_member_phone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.phone := nullif(trim(new.phone), '');
  new.alt_phone := nullif(trim(new.alt_phone), '');
  if auth.uid() is null or public.is_founder() then return new; end if;
  if (tg_op = 'INSERT' or new.phone is distinct from old.phone) and not public.phone_ok(new.phone) then
    raise exception 'Please enter your WhatsApp number, with at least 10 digits';
  end if;
  if new.alt_phone is not null and (tg_op = 'INSERT' or new.alt_phone is distinct from old.alt_phone) and not public.phone_ok(new.alt_phone) then
    raise exception 'The alternate number needs at least 10 digits';
  end if;
  return new;
end $$;
revoke all on function public.require_member_phone() from public, anon, authenticated;
drop trigger if exists members_require_phone on public.members;
create trigger members_require_phone before insert or update on public.members
  for each row execute function public.require_member_phone();

-- ======================================================================================
-- PART 32: Founding Member fee: up to Rs 1,500 a month, for up to two years, depending on ROAR's funding (2026-12-23)
--   * members.fee_amount: the rupees received with the current payment reference. Only founders can set it.
--     Receipts show it. If it is empty, a Founding Member's receipt says Rs 1,500.
--   * members.fee_period (PART 30) is no longer used.
--   Safe to run again.
-- ======================================================================================
alter table public.members add column if not exists fee_amount int check (fee_amount between 1 and 36000);

create or replace function public.protect_fee_period() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_founder() then return new; end if;
  new.fee_period := case when tg_op = 'UPDATE' then old.fee_period else 'monthly' end;
  new.fee_amount := case when tg_op = 'UPDATE' then old.fee_amount else null end;
  return new;
end $$;
revoke all on function public.protect_fee_period() from public, anon, authenticated;

create or replace function public.issue_receipt() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.payment_ref is null or new.payment_ref is not distinct from old.payment_ref or new.fee_deferred then return new; end if;
  insert into public.receipts (receipt_no, member_id, user_id, name, member_no, plan, amount_inr, period_until, payment_ref, issued_by)
  values ('ROAR-R-' || to_char(now() at time zone 'Asia/Kolkata', 'YYYY') || '-' || lpad(nextval('public.receipt_no_seq')::text, 4, '0'),
          new.id, new.user_id, new.full_name, new.member_no, new.plan,
          case when new.plan = 'founding' then coalesce(new.fee_amount, public.fee_for('founding')) else coalesce(public.fee_for(new.plan), 0) end,
          case when new.plan = 'annual' then new.paid_until else null end, new.payment_ref,
          coalesce(nullif(public.my_email(), ''), 'online payment'));
  return new;
end $$;

-- ======================================================================================
-- PART 33: Mentor registration for senior radiation oncologists (2026-12-23)
--   * Radiation oncologists who completed PG at least 6 years ago register as Mentors, with the same login and
--     members' area as everyone else. Rs 4,500 once, for life. Mentors don't vote.
--   * members.mentor_form keeps their answers (mentoring, Community, observerships, classes, research).
--   * Open or closed separately from the other registrations: settings.mentor_open.
--   * When a founder approves a Mentor who agreed to mentor residents, they are listed under Mentorship.
--   Safe to run again.
-- ======================================================================================
insert into public.settings (key, value) values ('mentor_open', 'true') on conflict (key) do nothing;

alter table public.members drop constraint if exists members_applying_as_check;
alter table public.members add  constraint members_applying_as_check check (applying_as in ('resident','post_pg','honorary','mentor'));
alter table public.members drop constraint if exists members_plan_check;
alter table public.members add  constraint members_plan_check check (plan in ('annual','lifetime','founding','mentor'));
alter table public.members drop constraint if exists members_category_check;
alter table public.members add  constraint members_category_check check (category in ('resident','young_ro','senior','honorary','mentor'));
alter table public.members add column if not exists mentor_form jsonb
  check (mentor_form is null or (jsonb_typeof(mentor_form) = 'object' and char_length(mentor_form::text) <= 6000));

create or replace function public.fee_for(p_plan text) returns int
language sql immutable as $$ select case p_plan when 'annual' then 500 when 'lifetime' then 5000 when 'founding' then 1500 when 'mentor' then 4500 else null end $$;

create or replace function public.mentor_registration_open() returns boolean
language sql stable security definer set search_path = public as $$ select public.setting_on('mentor_open') $$;
revoke all on function public.mentor_registration_open() from public;
grant execute on function public.mentor_registration_open() to anon, authenticated;

create or replace function public.protect_member_fields() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if current_setting('roar.trusted', true) = '1' then return new; end if;   -- set only by record_online_payment()
  if public.is_founder() then
    if tg_op = 'UPDATE' and new.status = 'approved' and old.status is distinct from 'approved' then
      new.approved_at := coalesce(new.approved_at, now());
      new.reviewed_by := public.my_email();
      if new.member_no is null then new.member_no := 'ROAR-' || lpad(nextval('public.member_no_seq')::text, 4, '0'); end if;
    end if;
    if new.status = 'rejected' and coalesce(trim(new.rejection_reason), '') = '' then
      raise exception 'A refusal must give reasons (Article 10)';
    end if;
    if new.plan = 'founding' and new.status <> 'rejected' and not exists (select 1 from public.founders f where f.email = new.email)
       and public.founding_taken(new.id) >= 20 then
      raise exception 'All 20 Founding Member places are taken';
    end if;
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.email := public.my_email();
    new.status := 'submitted'; new.category := null; new.member_no := null; new.approved_at := null;
    new.reviewed_by := null; new.rejection_reason := null; new.paid_until := null; new.payment_ref := null;
    new.fee_deferred := false; new.clock_pause_months := 0; new.notes := null;
    if new.applying_as = 'mentor' or new.plan = 'mentor' then   -- Mentors: their own registration
      if not public.setting_on('mentor_open') then raise exception 'Mentor registration is not open right now'; end if;
      new.applying_as := 'mentor'; new.plan := 'mentor'; new.fee_deferral_requested := false;
      if new.pg_completion is null or new.pg_completion > (now() at time zone 'Asia/Kolkata')::date - interval '6 years' then
        raise exception 'Mentor registration is for radiation oncologists who completed PG at least 6 years ago';
      end if;
      if new.proof_path is null then raise exception 'Please upload your degree certificate or medical council registration'; end if;
      foreach k in array array['mentoring', 'community', 'observership', 'classes', 'research'] loop
        if new.mentor_form is null or jsonb_typeof(new.mentor_form -> k) is distinct from 'boolean' then
          raise exception 'Please answer every question about how you would like to help';
        end if;
      end loop;
      return new;
    end if;
    new.mentor_form := null;
    -- Everyone else: open to all once membership opens; before that, Founding Members only, while places last
    if public.setting_on('membership_open') then
      if new.plan = 'founding' and public.founding_taken(null) >= 20 then new.plan := 'lifetime'; end if;
    elsif public.setting_on('founding_open') and public.founding_taken(null) < 20 then
      new.plan := 'founding';
    else
      raise exception 'Membership registration is not open yet';
    end if;
    return new;
  end if;

  -- UPDATE by the member themself
  new.user_id := old.user_id; new.email := old.email; new.category := old.category; new.member_no := old.member_no;
  new.approved_at := old.approved_at; new.reviewed_by := old.reviewed_by; new.paid_until := old.paid_until;
  new.payment_ref := old.payment_ref; new.fee_deferred := old.fee_deferred; new.clock_pause_months := old.clock_pause_months;
  new.notes := old.notes; new.rejection_reason := old.rejection_reason;
  if old.status = 'approved' then
    -- training dates and plan are locked once verified
    new.pg_start := old.pg_start; new.pg_completion := old.pg_completion; new.plan := old.plan;
    new.id_card_path := old.id_card_path; new.proof_path := old.proof_path; new.applying_as := old.applying_as;
    new.status := old.status;
  elsif old.status = 'rejected' and new.status = 'submitted' then
    null; -- resubmitting or appealing is allowed
  else
    new.status := old.status;
  end if;
  if new.plan = 'founding' and old.plan <> 'founding' then new.plan := old.plan; end if;
  -- nobody can switch themselves between Mentor and the other kinds of membership
  if (new.plan = 'mentor') <> (old.plan = 'mentor') or (new.applying_as = 'mentor') <> (old.applying_as = 'mentor') then
    new.plan := old.plan; new.applying_as := old.applying_as;
  end if;
  if old.plan <> 'mentor' then new.mentor_form := old.mentor_form; end if;
  return new;
end $$;

-- Approved Mentors who agreed to mentor residents appear under Mentorship straight away; they can edit or pause it there
create or replace function public.list_registered_mentor() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.plan <> 'mentor' or new.status <> 'approved' or old.status = 'approved' or new.user_id is null
     or not public.is_founder() or coalesce(new.mentor_form ->> 'mentoring', 'false') <> 'true' then return new; end if;
  insert into public.mentors (user_id, display_name, headline, offers, institution, city, status)
  values (new.user_id, left(new.full_name, 80), left(coalesce(nullif(trim(new.mentor_form ->> 'designation'), ''), 'Senior radiation oncologist'), 160),
          array['Career planning'] || case when new.mentor_form ->> 'observership' = 'true' then array['Observership'] else '{}'::text[] end
                                   || case when new.mentor_form ->> 'research' = 'true' then array['Research'] else '{}'::text[] end,
          left(new.institution, 200), left(new.city, 80), 'approved')
  on conflict (user_id) do nothing;
  return new;
end $$;
revoke all on function public.list_registered_mentor() from public, anon, authenticated;
drop trigger if exists members_list_mentor on public.members;
create trigger members_list_mentor after update of status on public.members
  for each row execute function public.list_registered_mentor();

create or replace function public.verify_membership(p_no text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'certificate_no', public.membership_certificate_no(m),
    'name', m.full_name, 'member_no', m.member_no,
    'category', case m.category when 'resident' then 'Ordinary Member (Resident)' when 'young_ro' then 'Ordinary Member (Young Radiation Oncologist)'
                                when 'senior' then 'Senior Member' when 'honorary' then 'Honorary Member' when 'mentor' then 'Mentor' else 'Member' end,
    'founding', m.plan = 'founding',
    'life', m.plan in ('lifetime', 'founding', 'mentor'),
    'since', coalesce(m.approved_at, m.created_at),
    'paid_until', m.paid_until,
    'status', m.status,
    'current', m.status = 'approved' and (m.fee_deferred
               or exists (select 1 from public.founders f where lower(f.email) = lower(m.email))
               or (m.plan in ('lifetime', 'founding', 'mentor') and m.payment_ref is not null)
               or (m.paid_until is not null and m.paid_until >= (now() at time zone 'Asia/Kolkata')::date)))
  from public.members m
  where m.member_no is not null and m.status in ('approved', 'lapsed')
    and public.membership_certificate_no(m) = upper(trim(p_no))
  limit 1
$$;
grant execute on function public.verify_membership(text) to anon, authenticated;

-- =====================================================================
-- PART 34 · Ready for more members (30 December 2026)
-- Same rules, less work: "who is asking?" is worked out once per request instead of once per row,
-- and every link between tables has an index. Who can see or change what stays exactly the same.
-- Safe to run again; run it again after adding new policies or tables.
-- =====================================================================
do $part34$
declare p record; q text; c text; f constant text := '(auth\.uid|public\.(?:can_learn|is_admin|is_founder|is_member|my_email))\(\)'; old_path text := current_setting('search_path');
begin
  perform set_config('search_path', 'pg_catalog', true);   -- so every name below comes back with its schema
  for p in select * from pg_catalog.pg_policies where schemaname in ('public', 'storage') and (schemaname = 'public' or tablename = 'objects') loop
    q := regexp_replace(regexp_replace(p.qual, '\( SELECT ' || f || ' AS \w+\)', '\1()', 'g'), f, '(select \1())', 'g');
    c := regexp_replace(regexp_replace(p.with_check, '\( SELECT ' || f || ' AS \w+\)', '\1()', 'g'), f, '(select \1())', 'g');
    if coalesce(q, '') || coalesce(c, '') like '%(select %()%' then
      execute format('alter policy %I on %I.%I', p.policyname, p.schemaname, p.tablename)
        || case when q is not null then ' using (' || q || ')' else '' end
        || case when c is not null then ' with check (' || c || ')' else '' end;
    end if;
  end loop;
  perform set_config('search_path', old_path, true);
end $part34$;

do $part34b$
declare k record;
begin
  for k in
    select c.conrelid::regclass as tbl, r.relname, (select string_agg(quote_ident(a.attname), ', ' order by x.ord) from unnest(c.conkey) with ordinality x(num, ord)
             join pg_attribute a on a.attrelid = c.conrelid and a.attnum = x.num) as cols,
           (select string_agg(a.attname, '_' order by x.ord) from unnest(c.conkey) with ordinality x(num, ord)
             join pg_attribute a on a.attrelid = c.conrelid and a.attnum = x.num) as nm
    from pg_constraint c join pg_class r on r.oid = c.conrelid
    where c.contype = 'f' and c.connamespace = 'public'::regnamespace
      and not exists (select 1 from pg_index i where i.indrelid = c.conrelid and i.indpred is null
                      and (i.indkey::int2[])[0:cardinality(c.conkey) - 1] @> c.conkey)
  loop
    execute format('create index if not exists %I on %s (%s)', left(k.relname || '_' || k.nm, 58) || '_fk', k.tbl, k.cols);
  end loop;
end $part34b$;

-- =====================================================================
-- PART 35 · Automatic emails and live CME sessions (30 December 2026)
-- 1. Email leaves by itself: new rows in email_outbox wake the send-email function, and a job every ten
--    minutes picks up anything left. Nothing is sent until the mailbox password is saved in Supabase
--    (Edge Functions -> Secrets -> SMTP_PASS); until then messages wait.
-- 2. The moment a membership is approved, the member gets a welcome email. Founders can edit the wording
--    or switch it off in the console (Email outbox).
-- 3. Sessions held on Zoom, Google Meet or YouTube Live: the date and time are public, the joining link is
--    given only to approved members, from 15 minutes before the start.
-- Safe to run again.
-- =====================================================================
alter table public.email_outbox add column if not exists attempts int not null default 0;
alter table public.email_outbox add column if not exists claimed_at timestamptz;

-- What the sender last reported, for the console
create table if not exists public.email_state (
  id         boolean primary key default true check (id),
  state      text not null default 'unknown',   -- ready | no_password | refused | unreachable | unknown
  note       text,
  checked_at timestamptz
);
insert into public.email_state (id) values (true) on conflict do nothing;
alter table public.email_state enable row level security;
drop policy if exists email_state_founders on public.email_state;
create policy email_state_founders on public.email_state for select to authenticated using ((select public.is_founder()));
revoke all on public.email_state from anon;
revoke insert, update, delete on public.email_state from authenticated;

-- Wording of the automatic emails. {name}, {member_no} and [words](https://link) are filled in when sending.
create table if not exists public.email_templates (
  key        text primary key,
  enabled    boolean not null default true,
  subject    text not null check (char_length(trim(subject)) between 3 and 200),
  body       text not null check (char_length(trim(body)) between 10 and 8000),
  updated_at timestamptz not null default now(),
  updated_by text
);
alter table public.email_templates enable row level security;
drop policy if exists email_templates_founders on public.email_templates;
drop policy if exists email_templates_edit on public.email_templates;
create policy email_templates_founders on public.email_templates for select to authenticated using ((select public.is_founder()));
create policy email_templates_edit on public.email_templates for update to authenticated using ((select public.is_founder())) with check ((select public.is_founder()));
revoke all on public.email_templates from anon;
revoke insert, delete on public.email_templates from authenticated;
insert into public.email_templates (key, subject, body) values
 ('welcome', 'Your ROAR membership is approved',
  E'Dear {name},\n\nYour application has been approved. Welcome to ROAR, the Rising Oncologists'' Alliance in Radiation Oncology.\n\nYour member number is {member_no}.\n\n[Sign in to My ROAR](https://roarin.org/portal/) with the email address and password you registered with. Your membership card, the Academy and the Community are open to you now.\n\nPayment details will be sent to you separately.\n\nRegards,\nFounders'' Council, ROAR'),
 ('welcome_mentor', 'Your registration as a ROAR Mentor is approved',
  E'Dear {name},\n\nYour registration as a Mentor has been approved. Thank you for giving your time to residents and young radiation oncologists.\n\nYour member number is {member_no}.\n\n[Sign in to My ROAR](https://roarin.org/portal/) with the email address and password you registered with. The whole members'' area is open to you, and residents can now find you in the Mentor directory.\n\nPayment details will be sent to you separately.\n\nRegards,\nFounders'' Council, ROAR')
on conflict (key) do nothing;

create or replace function public.email_templates_stamp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.updated_at := now(); new.updated_by := public.my_email(); new.key := old.key; return new;
end $$;
revoke execute on function public.email_templates_stamp() from public, anon, authenticated;
drop trigger if exists email_templates_stamp on public.email_templates;
create trigger email_templates_stamp before update on public.email_templates for each row execute function public.email_templates_stamp();

-- Puts one welcome email in the outbox. Founders' sign-in addresses (…invalid) can't receive email and are skipped.
create or replace function public.queue_welcome(p_member uuid) returns text
language plpgsql security definer set search_path = public as $$
declare m public.members; t public.email_templates; addr text; nm text;
begin
  select * into m from public.members where id = p_member;
  if m.id is null or m.status <> 'approved' then return 'not approved'; end if;
  select * into t from public.email_templates where key = case when m.plan = 'mentor' then 'welcome_mentor' else 'welcome' end;
  if t.key is null then return 'no template'; end if;
  addr := lower(coalesce((select u.email from auth.users u where u.id = m.user_id), m.email));
  if addr is null or addr like '%.invalid' then return 'no address'; end if;
  nm := case when m.full_name ~* '^dr\M' then m.full_name else 'Dr. ' || m.full_name end;
  insert into public.email_outbox (to_user, to_email, kind, subject, body, link)
    values (m.user_id, addr, 'membership', replace(t.subject, '{name}', nm),
            replace(replace(t.body, '{name}', nm), '{member_no}', coalesce(m.member_no, '')), 'portal/');
  return 'queued';
end $$;
revoke execute on function public.queue_welcome(uuid) from public, anon, authenticated;

-- An email problem must never stop an approval, so errors here are swallowed; the console shows whether it was sent.
create or replace function public.welcome_on_approval() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'approved' and old.status is distinct from 'approved'
     and exists (select 1 from public.email_templates where enabled and key = case when new.plan = 'mentor' then 'welcome_mentor' else 'welcome' end)
     and not exists (select 1 from public.email_outbox where kind = 'membership' and to_user = new.user_id) then
    perform public.queue_welcome(new.id);
  end if;
  return null;
exception when others then
  raise warning 'Welcome email not queued: %', sqlerrm; return null;
end $$;
revoke execute on function public.welcome_on_approval() from public, anon, authenticated;
drop trigger if exists members_welcome on public.members;
create trigger members_welcome after update of status on public.members for each row execute function public.welcome_on_approval();

create or replace function public.send_welcome(p_member uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_founder() then raise exception 'Only the Founders'' Council can send this.'; end if;
  return public.queue_welcome(p_member);
end $$;
revoke execute on function public.send_welcome(uuid) from public, anon;
grant execute on function public.send_welcome(uuid) to authenticated;

create or replace function public.send_test_email(p_to text, p_key text default 'welcome') returns uuid
language plpgsql security definer set search_path = public as $$
declare t public.email_templates; rid uuid;
begin
  if not public.is_founder() then raise exception 'Only the Founders'' Council can send this.'; end if;
  if trim(coalesce(p_to, '')) !~ '^[^@\s<>,;"]+@[^@\s<>,;"]+\.[^@\s<>,;"]+$' or p_to ~* '\.invalid\s*$' then raise exception 'Enter an email address that can receive mail.'; end if;
  if (select count(*) from public.email_outbox where kind = 'test' and created_at > now() - interval '1 hour') >= 20 then raise exception 'That is enough tests for this hour.'; end if;
  select * into t from public.email_templates where key = p_key;
  if t.key is null then raise exception 'That email was not found.'; end if;
  insert into public.email_outbox (to_email, kind, subject, body, link)
    values (lower(trim(p_to)), 'test', replace(t.subject, '{name}', 'Dr. Test Member'),
            replace(replace(t.body, '{name}', 'Dr. Test Member'), '{member_no}', 'ROAR-TEST'), 'portal/') returning id into rid;
  return rid;
end $$;
revoke execute on function public.send_test_email(text, text) from public, anon;
grant execute on function public.send_test_email(text, text) to authenticated;

-- ---- The sender: a shared secret in Vault, made here and never shown anywhere
do $$ begin
  if to_regnamespace('vault') is not null and to_regnamespace('net') is not null then
    execute $q$select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'mail_hook_secret', 'send-email: proves the call comes from the database')
      where not exists (select 1 from vault.secrets where name = 'mail_hook_secret')$q$;
    execute $q$select vault.create_secret('https://yngnekccjfhgtpbaifdl.supabase.co/functions/v1/send-email', 'mail_function_url', 'send-email address')
      where not exists (select 1 from vault.secrets where name = 'mail_function_url')$q$;
  end if;
end $$;

create or replace function public.mail_secret() returns text
language plpgsql stable security definer set search_path = public as $$
declare s text;
begin
  if to_regnamespace('vault') is null then return null; end if;
  execute $q$select decrypted_secret from vault.decrypted_secrets where name = 'mail_hook_secret'$q$ into s;
  return s;
end $$;
revoke execute on function public.mail_secret() from public, anon, authenticated;
grant execute on function public.mail_secret() to service_role;

-- Wakes the sender. p_check also asks it to try the mailbox sign-in when nothing is waiting.
create or replace function public.wake_mailer(p_check boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare secret text; url text;
begin
  if to_regnamespace('net') is null or to_regnamespace('vault') is null then return; end if;
  if not p_check and not exists (select 1 from public.email_outbox where sent_at is null and error is null) then return; end if;
  execute $q$select max(decrypted_secret) filter (where name = 'mail_hook_secret'), max(decrypted_secret) filter (where name = 'mail_function_url')
            from vault.decrypted_secrets where name in ('mail_hook_secret', 'mail_function_url')$q$ into secret, url;
  if secret is null or url is null then return; end if;
  execute 'select net.http_post(url := $1, body := $2, headers := $3, timeout_milliseconds := 5000)'
    using url, jsonb_build_object('check', p_check), jsonb_build_object('Content-Type', 'application/json', 'x-roar-hook', secret);
end $$;
revoke execute on function public.wake_mailer(boolean) from public, anon, authenticated;

create or replace function public.email_check() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_founder() then raise exception 'Only the Founders'' Council can do this.'; end if;
  perform public.wake_mailer(true);
end $$;
revoke execute on function public.email_check() from public, anon;
grant execute on function public.email_check() to authenticated;

create or replace function public.email_outbox_wake() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.wake_mailer(); return null; exception when others then return null; end $$;
revoke execute on function public.email_outbox_wake() from public, anon, authenticated;
drop trigger if exists email_outbox_wake on public.email_outbox;
create trigger email_outbox_wake after insert on public.email_outbox for each statement execute function public.email_outbox_wake();

-- The mailbox may send 500 messages a day and also carries sign-up and password emails, so alerts and digests stop
-- at 300 a day and membership emails at 400. The rest go out the next day. Alerts older than a week are not sent.
create or replace function public.claim_emails(p_max int default 10) returns setof public.email_outbox
language plpgsql security definer set search_path = public as $$
declare used int;
begin
  select count(*) into used from public.email_outbox where sent_at > now() - interval '24 hours';
  return query
    update public.email_outbox o set claimed_at = now(), attempts = o.attempts + 1
    where o.id in (
      select e.id from public.email_outbox e
      where e.sent_at is null and e.error is null and e.attempts < 6
        and (e.claimed_at is null or e.claimed_at < now() - interval '5 minutes')
        and case when e.kind in ('membership', 'test') then used < 400 else used < 300 and e.created_at > now() - interval '7 days' end
      order by (e.kind not in ('membership', 'test')), e.created_at
      limit greatest(1, least(p_max, 25)) for update skip locked)
    returning o.*;
end $$;
revoke execute on function public.claim_emails(int) from public, anon, authenticated;
grant execute on function public.claim_emails(int) to service_role;

do $$ begin
  if to_regnamespace('cron') is not null then
    perform cron.unschedule('roar-email') where exists (select 1 from cron.job where jobname = 'roar-email');
    perform cron.schedule('roar-email', '*/10 * * * *', 'select public.wake_mailer()');
  end if;
exception when others then raise notice 'Could not schedule email sending: %', sqlerrm;
end $$;

-- ---- Live sessions
alter table public.events add column if not exists starts_at timestamptz;
alter table public.events add column if not exists ends_at timestamptz;
alter table public.events add column if not exists platform text;
alter table public.events drop constraint if exists events_platform_check;
alter table public.events add constraint events_platform_check check (platform is null or platform in ('Zoom', 'Google Meet', 'YouTube Live', 'Other'));
alter table public.events drop constraint if exists events_times_check;
alter table public.events add constraint events_times_check check (starts_at is null or (ends_at is not null and ends_at > starts_at and ends_at <= starts_at + interval '24 hours'));

create table if not exists public.event_meetings (
  event_id   uuid primary key references public.events(id) on delete cascade,
  join_url   text not null check (join_url ~* '^https://' and char_length(join_url) <= 1000),
  passcode   text check (passcode is null or char_length(passcode) <= 60),
  updated_at timestamptz not null default now()
);
alter table public.event_meetings enable row level security;
drop policy if exists event_meetings_founders on public.event_meetings;
create policy event_meetings_founders on public.event_meetings for all to authenticated using ((select public.is_founder())) with check ((select public.is_founder()));
revoke all on public.event_meetings from anon;

create table if not exists public.event_joins (
  event_id  uuid not null references public.events(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade,
  name      text,
  joined_at timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index if not exists event_joins_user_id_fk on public.event_joins (user_id);
alter table public.event_joins enable row level security;
drop policy if exists event_joins_read on public.event_joins;
create policy event_joins_read on public.event_joins for select to authenticated using (user_id = (select auth.uid()) or (select public.is_founder()));
revoke all on public.event_joins from anon;
revoke insert, update, delete on public.event_joins from authenticated;

create or replace function public.join_session(p_event uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare e public.events; m public.event_meetings; nm text;
begin
  if auth.uid() is null or not public.can_learn() then raise exception 'Sessions are open to approved members. Sign in first.'; end if;
  select * into e from public.events where id = p_event and published;
  select * into m from public.event_meetings where event_id = p_event;
  if e.id is null or m.event_id is null or e.starts_at is null then raise exception 'The joining link has not been added yet.'; end if;
  if not public.is_founder() then
    if now() < e.starts_at - interval '15 minutes' then raise exception 'The session opens 15 minutes before it starts.'; end if;
    if now() > e.ends_at + interval '30 minutes' then raise exception 'This session has ended.'; end if;
  end if;
  if now() >= e.starts_at - interval '15 minutes' and now() <= e.ends_at + interval '30 minutes' then
    nm := coalesce((select full_name from public.members where user_id = auth.uid() order by created_at desc limit 1),
                   (select name from public.founders where lower(email) = lower(public.my_email()) limit 1), 'ROAR member');
    insert into public.event_joins (event_id, user_id, name) values (p_event, auth.uid(), nm) on conflict do nothing;
  end if;
  return jsonb_build_object('url', m.join_url, 'passcode', m.passcode, 'platform', e.platform);
end $$;
revoke execute on function public.join_session(uuid) from public, anon;
grant execute on function public.join_session(uuid) to authenticated;

-- On the morning of a live session: an email to everyone who said they are going, and to approved members who
-- switched on "ROAR sessions" in their notification settings. Once per person and session.
create table if not exists public.event_reminders_sent (
  event_id uuid not null references public.events(id) on delete cascade,
  user_id  uuid not null references auth.users(id) on delete cascade,
  sent_at  timestamptz not null default now(),
  primary key (event_id, user_id)
);
create index if not exists event_reminders_sent_user_id_fk on public.event_reminders_sent (user_id);
alter table public.event_reminders_sent enable row level security;
revoke all on public.event_reminders_sent from anon, authenticated;

create or replace function public.session_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  if auth.uid() is not null and not public.is_founder() then raise exception 'Only founders can run this.'; end if;
  for r in
    select e.id, e.title, e.platform, e.starts_at, u.id as uid
    from public.events e
    join auth.users u on u.email not like '%.invalid' and (
      exists (select 1 from public.event_rsvps v where v.event_id = e.id and v.user_id = u.id and v.status = 'going')
      or (exists (select 1 from public.alert_prefs p where p.user_id = u.id and p.email_events)
          and exists (select 1 from public.members m where m.user_id = u.id and m.status = 'approved')
          and not exists (select 1 from public.event_rsvps v where v.event_id = e.id and v.user_id = u.id and v.status = 'cancelled')))
    where e.published and e.platform is not null and e.starts_at > now()
      and (e.starts_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date
  loop
    insert into public.event_reminders_sent (event_id, user_id) values (r.id, r.uid) on conflict do nothing;
    if not found then continue; end if;
    perform public.queue_email(r.uid, 'session', left('Today: ' || r.title, 200),
      r.title || E'\n\nToday at ' || to_char(r.starts_at at time zone 'Asia/Kolkata', 'FMHH12:MI am') || ' IST'
        || case when r.platform = 'Other' then ', online.' else ', on ' || r.platform || '.' end
        || E'\n\nJoin from My ROAR, under Learning, Events. The Join button opens 15 minutes before the start.', 'portal/#learning/events');
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.session_reminders() from public, anon, authenticated;
do $$ begin
  if to_regnamespace('cron') is not null then
    perform cron.unschedule('roar-sessions') where exists (select 1 from cron.job where jobname = 'roar-sessions');
    perform cron.schedule('roar-sessions', '30 2 * * *', 'select public.session_reminders()');   -- 08:00 IST
  end if;
exception when others then raise notice 'Could not schedule session reminders: %', sqlerrm;
end $$;

-- =====================================================================
-- PART 36: Member directory filled automatically (2026-12-30)
-- Every approved member is in the directory from the day of approval (applicants are not). It used to be opt-in from the
-- Community profile (profiles.listed, no longer used). A member can take themselves out, or change what it says.
-- Shown: name, photo, kind of member, stage, institution, city, state, interests. Never the email address or phone numbers.
-- Safe to run again.
-- =====================================================================
alter table public.members add column if not exists directory_hidden boolean not null default false;

create or replace function public.member_directory()
returns table (id uuid, name text, kind text, founder_id text, cabinet_role text, category text, stage text, institution text,
  city text, state text, interests text[], username text, avatar_path text, is_me boolean)
language sql stable security definer set search_path = public as $$
  select m.id, coalesce(f.name, m.full_name),
    case when f.email is not null then 'founder' when m.plan = 'mentor' then 'mentor' when m.plan = 'founding' then 'founding' else 'member' end,
    f.founder_id, f.cabinet_role, m.category, nullif(trim(p.stage), ''),
    coalesce(nullif(trim(p.institution), ''), nullif(trim(m.institution), '')),
    coalesce(nullif(trim(p.city), ''), nullif(trim(m.city), '')),
    coalesce(nullif(trim(p.state), ''), nullif(trim(m.state), '')),
    coalesce(p.interests, '{}'), p.username, coalesce(p.avatar_path, f.photo_path), m.user_id = auth.uid()
  from public.members m
  left join auth.users u on u.id = m.user_id
  left join public.founders f on f.email = lower(u.email)
  left join public.profiles p on p.id = m.user_id
  where public.can_learn() and m.status = 'approved' and not m.directory_hidden
  order by lower(regexp_replace(coalesce(f.name, m.full_name), '^dr\.?\s+', '', 'i'))
$$;
revoke execute on function public.member_directory() from public, anon;
grant execute on function public.member_directory() to authenticated;

-- A member changes their own entry (city and state are kept in both places, so the profile and the directory agree)
create or replace function public.save_directory_entry(p_show boolean, p_city text, p_state text, p_interests text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_learn() then raise exception 'Members only'; end if;
  if cardinality(coalesce(p_interests, '{}')) > 8 then raise exception 'Up to 8 interests, please'; end if;
  update public.members set directory_hidden = not coalesce(p_show, true), city = left(nullif(trim(p_city), ''), 80), state = left(nullif(trim(p_state), ''), 60)
    where user_id = auth.uid();
  if not found then raise exception 'No membership is linked to this account.'; end if;
  update public.profiles set city = left(nullif(trim(p_city), ''), 80), state = left(nullif(trim(p_state), ''), 60), interests = coalesce(p_interests, '{}'), updated_at = now()
    where id = auth.uid();
end $$;
revoke execute on function public.save_directory_entry(boolean, text, text, text[]) from public, anon;
grant execute on function public.save_directory_entry(boolean, text, text, text[]) to authenticated;


-- =====================================================================================================
-- PART 37: Community cases with contours that switch on and off (2026-12-30)
-- Photo 1 is the plain slice, photo 2 the same slice with the contours drawn.
-- =====================================================================================================
alter table public.posts add column if not exists contours boolean not null default false;
alter table public.posts drop constraint if exists posts_contours_check;
alter table public.posts add constraint posts_contours_check check (not contours or cardinality(image_paths) = 2);


-- =====================================================================================================
-- PART 38: "Notify me" on a Community post (2026-12-31)
-- A member can follow the answers on somebody else's post. Each new comment then tells them once.
-- Who follows a post is private: members see only their own rows.
-- =====================================================================================================
create table if not exists public.post_follows (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index if not exists post_follows_user_idx on public.post_follows (user_id);
alter table public.post_follows enable row level security;
revoke all on public.post_follows from anon, authenticated;
grant select, insert, delete on public.post_follows to authenticated;
drop policy if exists post_follows_own on public.post_follows;
drop policy if exists post_follows_add on public.post_follows;
drop policy if exists post_follows_drop on public.post_follows;
create policy post_follows_own on public.post_follows for select to authenticated using (user_id = (select auth.uid()));
create policy post_follows_add on public.post_follows for insert to authenticated with check (user_id = (select auth.uid()) and public.can_learn()
  and exists (select 1 from public.posts p where p.id = post_id and not p.hidden and not public.blocked_with(p.author_id)));
create policy post_follows_drop on public.post_follows for delete to authenticated using (user_id = (select auth.uid()));

alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('like', 'comment', 'reply', 'follow', 'mention', 'quote', 'accepted', 'repost', 'deadline', 'interest', 'watch'));

-- As before (post author, the person replied to, anyone mentioned), then the members who follow the post and were not told already
create or replace function public.community_on_comment() returns trigger
language plpgsql security definer set search_path = public as $$
declare post_author uuid; parent_author uuid; r record;
begin
  select author_id into post_author from public.posts where id = new.post_id;
  if new.parent_id is not null then
    select author_id into parent_author from public.comments where id = new.parent_id;
    perform public.community_notify(parent_author, new.author_id, 'reply', new.post_id, new.id);
  end if;
  if post_author is distinct from parent_author then
    perform public.community_notify(post_author, new.author_id, 'comment', new.post_id, new.id);
  end if;
  perform public.community_mentions(new.body, new.author_id, new.post_id, new.id);
  for r in select f.user_id from public.post_follows f where f.post_id = new.post_id and f.user_id is distinct from post_author
             and not exists (select 1 from public.notifications n where n.user_id = f.user_id and n.comment_id = new.id) loop
    perform public.community_notify(r.user_id, new.author_id, 'watch', new.post_id, new.id);
  end loop;
  return null;
end $$;
revoke execute on function public.community_on_comment() from public, anon, authenticated;


-- =====================================================================================================
-- PART 39: Study partners, study hall, meet-ups, tea breaks, cases in fractions, "How do you treat?" (2026-12-31)
--   * Study partners: a member puts up a card (exam, date, subjects, times). A partner is asked and accepts. Partners see
--     each other's questions answered, notes read and study-hall minutes by day, and nothing else.
--   * Study hall: timed sessions of 25 or 50 minutes, with who is there now and what they are reading.
--   * Meet-ups: who is going to a conference or event, what they are looking for, and small meetings members arrange.
--   * Tea break: two members who joined in are paired each Monday, or as soon as there is somebody to pair them with.
--   * Case in fractions: a member's case that opens one part a day. The answers of others show only after your own.
--   * How do you treat?: the dose and fractions members use for a described patient. Names show only if the member says so.
-- Everything is for approved members and founders who have a Community profile. Blocked people never see each other here.
-- Safe to run again.
-- =====================================================================================================

alter table public.notifications add column if not exists link text;
alter table public.notifications drop constraint if exists notifications_link_check;
alter table public.notifications add constraint notifications_link_check check (link is null or link ~ '^[a-z]+(/[A-Za-z0-9-]+){0,3}$');
alter table public.notifications drop constraint if exists notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('like', 'comment', 'reply', 'follow', 'mention', 'quote', 'accepted', 'repost', 'deadline', 'interest', 'watch', 'pair', 'hall', 'meet', 'tea', 'part'));

-- ---------------------------------------------------------------- helpers (not callable from the website)
create or replace function public.tg_me() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.can_learn() then raise exception 'Only ROAR members can use this.'; end if;
  if not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'Set up your Community profile first.'; end if;
  return auth.uid();
end $$;

create or replace function public.tg_learner(p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = p_user and status = 'approved')
      or exists (select 1 from auth.users u join public.founders f on f.email = lower(u.email) where u.id = p_user)
$$;

create or replace function public.tg_face(p_user uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', id, 'username', username, 'display_name', display_name, 'avatar_path', avatar_path, 'stage', stage, 'institution', institution)
  from public.profiles where id = p_user
$$;

create or replace function public.tg_name(p_user uuid) returns text
language sql stable security definer set search_path = public as $$ select coalesce((select display_name from public.profiles where id = p_user), 'A member') $$;

create or replace function public.tg_tell(p_user uuid, p_actor uuid, p_kind text, p_note text, p_link text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_user is null or p_user is not distinct from p_actor or not exists (select 1 from public.profiles where id = p_user) then return; end if;
  if p_actor is not null and (public.blocks_between(p_user, p_actor)
      or exists (select 1 from public.user_mutes where muter_id = p_user and muted_id = p_actor)) then return; end if;
  insert into public.notifications (user_id, actor_id, kind, note, link) values (p_user, p_actor, p_kind, left(p_note, 300), p_link);
end $$;

create or replace function public.tg_monday() returns date
language sql stable set search_path = public as $$ select date_trunc('week', now() at time zone 'Asia/Kolkata')::date $$;

revoke all on function public.tg_me(), public.tg_learner(uuid), public.tg_face(uuid), public.tg_name(uuid),
  public.tg_tell(uuid, uuid, text, text, text), public.tg_monday() from public, anon, authenticated;

-- ================================================================ Study partners
create table if not exists public.study_cards (
  user_id    uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  exam       text not null check (char_length(exam) between 2 and 80),
  exam_on    date,
  subjects   text[] not null default '{}' check (cardinality(subjects) <= 6 and char_length(array_to_string(subjects, ',')) <= 300),
  times      text[] not null default '{}' check (times <@ array['early', 'day', 'evening', 'night', 'weekend']),
  note       text check (char_length(note) <= 300),
  looking    boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table public.study_cards enable row level security;
revoke all on public.study_cards from anon, authenticated;
grant select, insert, update, delete on public.study_cards to authenticated;
drop policy if exists study_cards_read on public.study_cards;
drop policy if exists study_cards_add on public.study_cards;
drop policy if exists study_cards_edit on public.study_cards;
drop policy if exists study_cards_drop on public.study_cards;
create policy study_cards_read on public.study_cards for select to authenticated
  using (user_id = (select auth.uid()) or (looking and public.can_learn() and not public.blocked_with(user_id)));
create policy study_cards_add on public.study_cards for insert to authenticated with check (user_id = (select auth.uid()) and public.can_learn());
create policy study_cards_edit on public.study_cards for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.can_learn());
create policy study_cards_drop on public.study_cards for delete to authenticated using (user_id = (select auth.uid()) or public.is_founder());

create table if not exists public.study_pairs (
  id         uuid primary key default gen_random_uuid(),
  asker      uuid not null references public.profiles(id) on delete cascade,
  asked      uuid not null references public.profiles(id) on delete cascade,
  status     text not null default 'asked' check (status in ('asked', 'paired', 'declined', 'ended')),
  note       text check (char_length(note) <= 300),
  target     int not null default 100 check (target between 10 and 2000),   -- questions a week, both together
  created_at timestamptz not null default now(),
  paired_at  timestamptz,
  ended_at   timestamptz,
  check (asker <> asked)
);
create unique index if not exists study_pairs_one on public.study_pairs (least(asker, asked), greatest(asker, asked)) where status in ('asked', 'paired');
create index if not exists study_pairs_asker on public.study_pairs (asker);
create index if not exists study_pairs_asked on public.study_pairs (asked);
alter table public.study_pairs enable row level security;
revoke all on public.study_pairs from anon, authenticated;

-- ================================================================ Study hall
create table if not exists public.hall_sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  topic      text not null check (char_length(topic) between 2 and 80),
  minutes    int not null check (minutes in (25, 50)),
  started_at timestamptz not null default now(),
  ends_at    timestamptz not null
);
create index if not exists hall_sessions_ends on public.hall_sessions (ends_at desc);
create index if not exists hall_sessions_user on public.hall_sessions (user_id, started_at desc);
alter table public.hall_sessions enable row level security;
revoke all on public.hall_sessions from anon, authenticated;

create or replace function public.tg_minutes(p_user uuid, p_from timestamptz) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(round(sum(extract(epoch from least(ends_at, now()) - started_at) / 60)), 0)::int
  from public.hall_sessions where user_id = p_user and started_at >= p_from
$$;
revoke all on function public.tg_minutes(uuid, timestamptz) from public, anon, authenticated;

create or replace function public.pair_ask(p_user uuid, p_note text default null) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); r public.study_pairs;
begin
  if p_user = me then raise exception 'Choose somebody else.'; end if;
  if public.blocks_between(me, p_user) or not exists (select 1 from public.study_cards where user_id = p_user and looking) then
    raise exception 'This member isn''t looking for a study partner now.'; end if;
  select * into r from public.study_pairs where least(asker, asked) = least(me, p_user) and greatest(asker, asked) = greatest(me, p_user) and status in ('asked', 'paired');
  if r.id is not null then
    if r.status = 'asked' and r.asked = me then return public.pair_answer(r.id, true); end if;   -- they had asked you already
    return r.status;
  end if;
  if exists (select 1 from public.study_pairs where asker = me and asked = p_user and status = 'declined' and created_at > now() - interval '30 days') then
    raise exception 'You asked this member recently. You can ask again after 30 days.'; end if;
  if (select count(*) from public.study_pairs where asker = me and status = 'asked') >= 5 then raise exception 'You already have 5 requests waiting. Withdraw one first.'; end if;
  if (select count(*) from public.study_pairs where me in (asker, asked) and status = 'paired') >= 3 then raise exception 'You can have up to 3 study partners.'; end if;
  insert into public.study_pairs (asker, asked, note) values (me, p_user, nullif(trim(p_note), ''));
  perform public.tg_tell(p_user, me, 'pair', public.tg_name(me) || ' would like to be your study partner.', 'community/partners');
  return 'asked';
end $$;

create or replace function public.pair_answer(p_id uuid, p_yes boolean) returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); r public.study_pairs;
begin
  select * into r from public.study_pairs where id = p_id and asked = me and status = 'asked' for update;
  if r.id is null then raise exception 'This request is no longer open.'; end if;
  if not p_yes then update public.study_pairs set status = 'declined', ended_at = now() where id = p_id; return 'declined'; end if;
  if (select count(*) from public.study_pairs where me in (asker, asked) and status = 'paired') >= 3 then raise exception 'You can have up to 3 study partners.'; end if;
  if (select count(*) from public.study_pairs where r.asker in (asker, asked) and status = 'paired') >= 3 then raise exception 'This member already has 3 study partners.'; end if;
  update public.study_pairs set status = 'paired', paired_at = now() where id = p_id;
  perform public.tg_tell(r.asker, me, 'pair', public.tg_name(me) || ' said yes. You are study partners now.', 'community/partners');
  return 'paired';
end $$;

-- Withdraw a request, or stop being partners
create or replace function public.pair_end(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); r public.study_pairs;
begin
  select * into r from public.study_pairs where id = p_id and (asker = me or (asked = me and status = 'paired')) and status in ('asked', 'paired') for update;
  if r.id is null then return; end if;
  if r.status = 'asked' then
    delete from public.study_pairs where id = p_id;
    delete from public.notifications where user_id = r.asked and actor_id = me and kind = 'pair' and not read;
    return;
  end if;
  update public.study_pairs set status = 'ended', ended_at = now() where id = p_id;
  perform public.tg_tell(case when r.asker = me then r.asked else r.asker end, me, 'pair', public.tg_name(me) || ' has ended your study partnership.', 'community/partners');
end $$;

create or replace function public.pair_target(p_id uuid, p_target int) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me();
begin
  if p_target is null or p_target not between 10 and 2000 then raise exception 'Choose between 10 and 2,000 questions a week.'; end if;
  update public.study_pairs set target = p_target where id = p_id and status = 'paired' and me in (asker, asked);
end $$;

-- My partners and requests. The study figures come back only for people who are partners now.
create or replace function public.pair_home() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.tg_me(); mon date := public.tg_monday(); today date := (now() at time zone 'Asia/Kolkata')::date; res jsonb := '[]'; r record; o uuid; one jsonb; run int; w date; got int;
begin
  for r in select * from public.study_pairs where me in (asker, asked) and status in ('asked', 'paired') order by status desc, created_at loop
    o := case when r.asker = me then r.asked else r.asker end;
    if public.blocks_between(me, o) then continue; end if;
    one := jsonb_build_object('id', r.id, 'status', r.status, 'out', r.asker = me, 'note', r.note, 'since', r.paired_at, 'at', r.created_at, 'who', public.tg_face(o),
      'card', (select jsonb_build_object('exam', exam, 'exam_on', exam_on, 'subjects', subjects, 'times', times) from public.study_cards where user_id = o));
    if r.status = 'paired' then
      run := 0; w := mon - 7;
      while w >= date_trunc('week', r.paired_at at time zone 'Asia/Kolkata')::date and run < 52 loop
        select coalesce(sum(answers), 0) into got from public.academy_activity where user_id in (me, o) and day >= w and day < w + 7;
        exit when got < r.target;
        run := run + 1; w := w - 7;
      end loop;
      one := one || jsonb_build_object('target', r.target, 'weeks', run,
        'days', (select jsonb_agg(jsonb_build_object('d', d::date,
            'me', coalesce((select answers from public.academy_activity where user_id = me and day = d::date), 0),
            'them', coalesce((select answers from public.academy_activity where user_id = o and day = d::date), 0)) order by d)
          from generate_series(mon, mon + 6, interval '1 day') d),
        'mine', (select jsonb_build_object('answers', coalesce(sum(answers), 0), 'notes', coalesce(sum(notes), 0), 'minutes', public.tg_minutes(me, mon::timestamp at time zone 'Asia/Kolkata')) from public.academy_activity where user_id = me and day between mon and today),
        'theirs', (select jsonb_build_object('answers', coalesce(sum(answers), 0), 'notes', coalesce(sum(notes), 0), 'minutes', public.tg_minutes(o, mon::timestamp at time zone 'Asia/Kolkata')) from public.academy_activity where user_id = o and day between mon and today));
    end if;
    res := res || one;
  end loop;
  return res;
end $$;

-- Sit down in the study hall. A new session takes the place of one still running.
create or replace function public.hall_sit(p_topic text, p_minutes int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); r public.hall_sessions;
begin
  if coalesce(p_minutes, 0) not in (25, 50) then raise exception 'Choose 25 or 50 minutes.'; end if;
  if char_length(trim(coalesce(p_topic, ''))) < 2 then raise exception 'Say what you are studying.'; end if;
  update public.hall_sessions set ends_at = now() where user_id = me and ends_at > now();
  insert into public.hall_sessions (user_id, topic, minutes, ends_at) values (me, left(trim(p_topic), 80), p_minutes, now() + make_interval(mins => p_minutes)) returning * into r;
  return jsonb_build_object('id', r.id, 'topic', r.topic, 'minutes', r.minutes, 'started_at', r.started_at, 'ends_at', r.ends_at, 'now', now());
end $$;

create or replace function public.hall_leave() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me();
begin
  delete from public.hall_sessions where user_id = me and ends_at > now() and started_at > now() - interval '2 minutes';   -- sat down by mistake
  update public.hall_sessions set ends_at = now() where user_id = me and ends_at > now();
end $$;

create or replace function public.hall_view() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.tg_me(); day0 timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  return jsonb_build_object('now', now(),
    'here', coalesce((select jsonb_agg(public.tg_face(h.user_id) || jsonb_build_object('topic', h.topic, 'started_at', h.started_at, 'ends_at', h.ends_at, 'me', h.user_id = me) order by h.started_at)
       from public.hall_sessions h where h.ends_at > now() and not public.blocks_between(me, h.user_id)), '[]'),
    'today', (select jsonb_build_object('people', count(distinct user_id), 'minutes', coalesce(round(sum(extract(epoch from least(ends_at, now()) - started_at) / 60)), 0)) from public.hall_sessions where started_at >= day0),
    'mine', jsonb_build_object('today', public.tg_minutes(me, day0), 'week', public.tg_minutes(me, public.tg_monday()::timestamp at time zone 'Asia/Kolkata')));
end $$;

-- ================================================================ Meet-ups
create table if not exists public.meet_going (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  conference_id uuid references public.conferences(id) on delete cascade,
  event_id      uuid references public.events(id) on delete cascade,
  from_city     text check (char_length(from_city) <= 80),
  looking       text[] not null default '{}' check (looking <@ array['room', 'travel', 'dinner', 'practice']),
  room_with     text not null default 'anyone' check (room_with in ('anyone', 'women', 'men')),
  note          text check (char_length(note) <= 300),
  created_at    timestamptz not null default now(),
  check (num_nonnulls(conference_id, event_id) = 1)
);
create unique index if not exists meet_going_conf on public.meet_going (user_id, conference_id) where conference_id is not null;
create unique index if not exists meet_going_event on public.meet_going (user_id, event_id) where event_id is not null;
create index if not exists meet_going_c on public.meet_going (conference_id);
create index if not exists meet_going_e on public.meet_going (event_id);
alter table public.meet_going enable row level security;
revoke all on public.meet_going from anon, authenticated;
grant select, insert, update, delete on public.meet_going to authenticated;
drop policy if exists meet_going_read on public.meet_going;
drop policy if exists meet_going_add on public.meet_going;
drop policy if exists meet_going_edit on public.meet_going;
drop policy if exists meet_going_drop on public.meet_going;
create policy meet_going_read on public.meet_going for select to authenticated using (user_id = (select auth.uid()) or (public.can_learn() and not public.blocked_with(user_id)));
create policy meet_going_add on public.meet_going for insert to authenticated with check (user_id = (select auth.uid()) and public.can_learn());
create policy meet_going_edit on public.meet_going for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and public.can_learn());
create policy meet_going_drop on public.meet_going for delete to authenticated using (user_id = (select auth.uid()) or public.is_founder());

-- Two people who both want to share a room at the same meeting hear about each other once
create or replace function public.meet_going_after() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record; what text;
begin
  if not ('room' = any (new.looking)) or (tg_op = 'UPDATE' and 'room' = any (old.looking) and old.room_with = new.room_with) then return null; end if;
  what := coalesce((select name from public.conferences where id = new.conference_id), (select title from public.events where id = new.event_id));
  for r in select g.user_id from public.meet_going g where g.user_id <> new.user_id and 'room' = any (g.looking)
             and g.conference_id is not distinct from new.conference_id and g.event_id is not distinct from new.event_id
             and (g.room_with = new.room_with or 'anyone' in (g.room_with, new.room_with)) loop
    perform public.tg_tell(r.user_id, new.user_id, 'meet', public.tg_name(new.user_id) || ' would also like to share a room: ' || left(what, 120) || '.',
      'community/meet/' || coalesce('c-' || new.conference_id, 'e-' || new.event_id));
  end loop;
  return null;
end $$;
drop trigger if exists meet_going_tell on public.meet_going;
create trigger meet_going_tell after insert or update on public.meet_going for each row execute function public.meet_going_after();

-- A meeting members arrange among themselves ('meet'), or a planned sitting in the study hall ('study')
create table if not exists public.meetups (
  id            uuid primary key default gen_random_uuid(),
  kind          text not null default 'meet' check (kind in ('meet', 'study')),
  conference_id uuid references public.conferences(id) on delete cascade,
  event_id      uuid references public.events(id) on delete cascade,
  host_id       uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title         text not null check (char_length(title) between 3 and 120),
  starts_at     timestamptz not null,
  place         text check (char_length(place) <= 160),
  city          text check (char_length(city) <= 80),
  places        int check (places between 2 and 200),
  note          text check (char_length(note) <= 500),
  cancelled     boolean not null default false,
  reminded      boolean not null default false,
  created_at    timestamptz not null default now(),
  check (num_nonnulls(conference_id, event_id) <= 1)
);
create index if not exists meetups_when on public.meetups (starts_at);
create table if not exists public.meetup_people (
  meetup_id  uuid not null references public.meetups(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (meetup_id, user_id)
);
create index if not exists meetup_people_user on public.meetup_people (user_id);
alter table public.meetups enable row level security;
alter table public.meetup_people enable row level security;
revoke all on public.meetups, public.meetup_people from anon, authenticated;
grant select on public.meetups, public.meetup_people to authenticated;
drop policy if exists meetups_read on public.meetups;
drop policy if exists meetup_people_read on public.meetup_people;
create policy meetups_read on public.meetups for select to authenticated using (host_id = (select auth.uid()) or (public.can_learn() and not public.blocked_with(host_id)));
create policy meetup_people_read on public.meetup_people for select to authenticated using (user_id = (select auth.uid()) or (public.can_learn() and not public.blocked_with(user_id)));

create or replace function public.meetup_add(p_kind text, p_title text, p_starts timestamptz, p_place text, p_city text, p_places int, p_note text, p_conference uuid, p_event uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); mid uuid; r record; what text;
begin
  if p_starts is null or p_starts < now() + interval '5 minutes' then raise exception 'Choose a time in the future.'; end if;
  if p_starts > now() + interval '2 years' then raise exception 'Choose a date within two years.'; end if;
  if (select count(*) from public.meetups where host_id = me and not cancelled and starts_at > now()) >= 10 then raise exception 'You already have 10 meet-ups coming up.'; end if;
  insert into public.meetups (kind, title, starts_at, place, city, places, note, conference_id, event_id, host_id)
    values (coalesce(p_kind, 'meet'), trim(p_title), p_starts, nullif(trim(p_place), ''), nullif(trim(p_city), ''), p_places, nullif(trim(p_note), ''), p_conference, p_event, me) returning id into mid;
  insert into public.meetup_people (meetup_id, user_id) values (mid, me);
  if coalesce(p_conference, p_event) is not null then   -- tell the others who are going
    what := coalesce((select name from public.conferences where id = p_conference), (select title from public.events where id = p_event));
    for r in select user_id from public.meet_going where conference_id is not distinct from p_conference and event_id is not distinct from p_event and user_id <> me loop
      perform public.tg_tell(r.user_id, me, 'meet', public.tg_name(me) || ' is arranging "' || left(trim(p_title), 90) || '" at ' || left(what, 90) || '.', 'community/meet/' || coalesce('c-' || p_conference, 'e-' || p_event));
    end loop;
  end if;
  return mid;
end $$;

create or replace function public.meetup_join(p_id uuid, p_on boolean) returns int
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); m public.meetups; n int;
begin
  select * into m from public.meetups where id = p_id for update;
  if m.id is null or m.cancelled or public.blocks_between(me, m.host_id) then raise exception 'This meet-up is no longer on.'; end if;
  if m.host_id = me then raise exception 'You are hosting this one. Cancel it if you can''t make it.'; end if;
  if p_on then
    if m.starts_at < now() - interval '3 hours' then raise exception 'This meet-up is over.'; end if;
    select count(*) into n from public.meetup_people where meetup_id = p_id;
    if m.places is not null and n >= m.places and not exists (select 1 from public.meetup_people where meetup_id = p_id and user_id = me) then raise exception 'This meet-up is full.'; end if;
    insert into public.meetup_people (meetup_id, user_id) values (p_id, me) on conflict do nothing;
    if found then
      perform public.tg_tell(m.host_id, me, case when m.kind = 'study' then 'hall' else 'meet' end, public.tg_name(me) || case when m.kind = 'study' then ' will study with you: "' else ' is coming to "' end || left(m.title, 100) || '".',
        case when m.kind = 'study' then 'community/hall' when m.conference_id is not null then 'community/meet/c-' || m.conference_id when m.event_id is not null then 'community/meet/e-' || m.event_id else 'community/meet' end);
    end if;
  else
    delete from public.meetup_people where meetup_id = p_id and user_id = me;
  end if;
  select count(*) into n from public.meetup_people where meetup_id = p_id;
  return n;
end $$;

-- The host or a founder calls it off; everyone who joined is told
create or replace function public.meetup_cancel(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); m public.meetups; r record;
begin
  update public.meetups set cancelled = true where id = p_id and not cancelled and (host_id = me or public.is_founder()) returning * into m;
  if m.id is null then return; end if;
  if m.starts_at < now() then return; end if;
  for r in select user_id from public.meetup_people where meetup_id = p_id and user_id <> me loop
    perform public.tg_tell(r.user_id, m.host_id, case when m.kind = 'study' then 'hall' else 'meet' end, '"' || left(m.title, 100) || '" on ' || to_char(m.starts_at at time zone 'Asia/Kolkata', 'FMDD Mon') || ' is cancelled.',
      case when m.kind = 'study' then 'community/hall' else 'community/meet' end);
  end loop;
end $$;

-- Planned sittings: a note to everyone who joined, about ten minutes before
create or replace function public.hall_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare m record; r record; n int := 0;
begin
  for m in update public.meetups set reminded = true where kind = 'study' and not cancelled and not reminded and starts_at between now() - interval '5 minutes' and now() + interval '10 minutes' returning * loop
    for r in select user_id from public.meetup_people where meetup_id = m.id loop
      perform public.tg_tell(r.user_id, null, 'hall', 'Study hall at ' || to_char(m.starts_at at time zone 'Asia/Kolkata', 'FMHH12:MI am') || ': ' || left(m.title, 120) || '.', 'community/hall');
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;

-- ================================================================ Tea break
create table if not exists public.tea_people (
  user_id   uuid primary key references public.profiles(id) on delete cascade,
  active    boolean not null default true,
  joined_at timestamptz not null default now()
);
create table if not exists public.tea_pairs (
  id         uuid primary key default gen_random_uuid(),
  week       date not null,
  members    uuid[] not null check (cardinality(members) between 2 and 3),
  met        boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists tea_pairs_week on public.tea_pairs (week);
create index if not exists tea_pairs_who on public.tea_pairs using gin (members);
alter table public.tea_people enable row level security;
alter table public.tea_pairs enable row level security;
revoke all on public.tea_people, public.tea_pairs from anon, authenticated;

-- Pairs everyone who is waiting this week, with somebody they have met least often. On Mondays (p_final) an odd one out joins a pair.
create or replace function public.tea_match(p_final boolean default false) returns int
language plpgsql security definer set search_path = public as $$
declare wk date := public.tg_monday(); a uuid; b uuid; c uuid; left_over uuid[] := '{}'; n int := 0; pid uuid; ppl uuid[]; m uuid;
begin
  perform pg_advisory_xact_lock(39005);
  loop
    select t.user_id into a from public.tea_people t where t.active and not (t.user_id = any (left_over)) and public.tg_learner(t.user_id)
      and not exists (select 1 from public.tea_pairs p where p.week = wk and t.user_id = any (p.members)) order by random() limit 1;
    exit when a is null;
    select t.user_id into b from public.tea_people t where t.active and t.user_id <> a and public.tg_learner(t.user_id) and not public.blocks_between(a, t.user_id)
      and not exists (select 1 from public.tea_pairs p where p.week = wk and t.user_id = any (p.members))
      order by (select count(*) from public.tea_pairs p where a = any (p.members) and t.user_id = any (p.members)), random() limit 1;
    if b is null then left_over := left_over || a; continue; end if;
    insert into public.tea_pairs (week, members) values (wk, array[a, b]);
    perform public.tg_tell(a, b, 'tea', 'Your tea break this week is with ' || public.tg_name(b) || '.', 'community/tea');
    perform public.tg_tell(b, a, 'tea', 'Your tea break this week is with ' || public.tg_name(a) || '.', 'community/tea');
    n := n + 1;
  end loop;
  if p_final then
    foreach c in array left_over loop
      select p.id, p.members into pid, ppl from public.tea_pairs p where p.week = wk and cardinality(p.members) = 2
        and not public.blocks_between(c, p.members[1]) and not public.blocks_between(c, p.members[2]) order by random() limit 1;
      if pid is null then continue; end if;
      update public.tea_pairs set members = members || c where id = pid;
      foreach m in array ppl loop perform public.tg_tell(m, c, 'tea', public.tg_name(c) || ' is joining your tea break this week.', 'community/tea'); end loop;
      perform public.tg_tell(c, ppl[1], 'tea', 'Your tea break this week is with ' || public.tg_name(ppl[1]) || ' and ' || public.tg_name(ppl[2]) || '.', 'community/tea');
      n := n + 1; pid := null;
    end loop;
  end if;
  return n;
end $$;

create or replace function public.tea_home() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.tg_me(); wk date := public.tg_monday(); p public.tea_pairs;
begin
  select * into p from public.tea_pairs where week = wk and me = any (members);
  return jsonb_build_object('in', coalesce((select active from public.tea_people where user_id = me), false), 'week', wk,
    'people', (select count(*) from public.tea_people where active),
    'pair', case when p.id is not null then jsonb_build_object('id', p.id, 'met', p.met,
      'who', (select jsonb_agg(public.tg_face(x)) from unnest(p.members) x where x <> me and not public.blocks_between(me, x))) end,
    'met', coalesce((select jsonb_agg(public.tg_face(q.x) || jsonb_build_object('week', q.week) order by q.week desc)
       from (select distinct on (x) x, t.week from public.tea_pairs t, unnest(t.members) x where me = any (t.members) and t.met and x <> me and not public.blocks_between(me, x) order by x, t.week desc) q), '[]'));
end $$;

create or replace function public.tea_join(p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me();
begin
  insert into public.tea_people (user_id, active) values (me, coalesce(p_on, false)) on conflict (user_id) do update set active = excluded.active, joined_at = now();
  if p_on then perform public.tea_match(false); end if;
  return public.tea_home();
end $$;

create or replace function public.tea_met(p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me();
begin update public.tea_pairs set met = coalesce(p_on, false) where week = public.tg_monday() and me = any (members); end $$;

-- ================================================================ Case in fractions
create table if not exists public.frac_cases (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null references public.profiles(id) on delete cascade,
  post_id    uuid references public.posts(id) on delete set null,
  title      text not null check (char_length(title) between 5 and 160),
  topic      text not null default 'general',
  starts_on  date not null default ((now() at time zone 'Asia/Kolkata')::date),
  n          int not null check (n between 2 and 6),
  created_at timestamptz not null default now()
);
create table if not exists public.frac_parts (
  case_id     uuid not null references public.frac_cases(id) on delete cascade,
  n           int not null check (n between 1 and 6),
  body        text not null check (char_length(body) between 10 and 4000),
  image_paths text[] not null default '{}' check (cardinality(image_paths) <= 3),
  question    text check (char_length(question) between 5 and 300),
  options     text[] not null default '{}' check (cardinality(options) <= 5 and char_length(array_to_string(options, '')) <= 700),
  reveal      text check (char_length(reveal) <= 2000),
  primary key (case_id, n),
  check ((question is null) = (cardinality(options) = 0))
);
create table if not exists public.frac_answers (
  case_id    uuid not null references public.frac_cases(id) on delete cascade,
  n          int not null,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  choice     int not null check (choice between 0 and 4),
  created_at timestamptz not null default now(),
  primary key (case_id, n, user_id)
);
create index if not exists frac_answers_user on public.frac_answers (user_id);
alter table public.frac_cases enable row level security;
alter table public.frac_parts enable row level security;
alter table public.frac_answers enable row level security;
revoke all on public.frac_cases, public.frac_parts, public.frac_answers from anon, authenticated;

-- Part 1 opens at once; each later part at 8 in the morning, one day apart
create or replace function public.frac_opens(p_start date, p_n int) returns timestamptz
language sql stable set search_path = public as $$ select case when p_n <= 1 then '-infinity'::timestamptz else ((p_start + (p_n - 1)) + time '08:00') at time zone 'Asia/Kolkata' end $$;
create or replace function public.frac_open_count(p_start date, p_total int) returns int
language sql stable set search_path = public as $$ select count(*)::int from generate_series(1, p_total) k where public.frac_opens(p_start, k) <= now() $$;

create or replace function public.frac_add(p_title text, p_topic text, p_parts jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); cid uuid; k int := 0; p jsonb; opts text[]; pics text[];
begin
  if jsonb_typeof(p_parts) is distinct from 'array' or jsonb_array_length(p_parts) not between 2 and 6 then raise exception 'A case needs 2 to 6 parts.'; end if;
  if (select count(*) from public.frac_cases where author_id = me and created_at > now() - interval '1 day') >= 3 then raise exception 'You can start up to 3 cases a day.'; end if;
  insert into public.frac_cases (author_id, title, topic, n) values (me, trim(p_title), coalesce(p_topic, 'general'), jsonb_array_length(p_parts)) returning id into cid;
  for p in select * from jsonb_array_elements(p_parts) loop
    k := k + 1;
    opts := coalesce(array(select trim(x) from jsonb_array_elements_text(coalesce(p -> 'options', '[]')) x where trim(x) <> ''), '{}');
    pics := coalesce(array(select x from jsonb_array_elements_text(coalesce(p -> 'image_paths', '[]')) x), '{}');
    if nullif(trim(p ->> 'question'), '') is not null and cardinality(opts) < 2 then raise exception 'Part %: give at least two answers to choose from.', k; end if;
    if exists (select 1 from unnest(pics) x where x not like me::text || '/%') then raise exception 'Part %: add the picture again.', k; end if;
    insert into public.frac_parts (case_id, n, body, image_paths, question, options, reveal)
      values (cid, k, trim(p ->> 'body'), pics, nullif(trim(p ->> 'question'), ''), case when nullif(trim(p ->> 'question'), '') is null then '{}' else opts end, nullif(trim(p ->> 'reveal'), ''));
  end loop;
  if (select question from public.frac_parts where case_id = cid and n = 1) is null then raise exception 'The first part needs a question.'; end if;
  return cid;
end $$;

create or replace function public.frac_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.tg_me();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'topic', c.topic, 'n', c.n, 'created_at', c.created_at, 'mine', c.author_id = me, 'author', public.tg_face(c.author_id),
      'open', public.frac_open_count(c.starts_on, c.n), 'next_at', case when public.frac_open_count(c.starts_on, c.n) < c.n then public.frac_opens(c.starts_on, public.frac_open_count(c.starts_on, c.n) + 1) end,
      'asked', (select count(*) from public.frac_parts p where p.case_id = c.id and p.question is not null and p.n <= public.frac_open_count(c.starts_on, c.n)),
      'done', (select count(*) from public.frac_answers a where a.case_id = c.id and a.user_id = me),
      'people', (select count(distinct a.user_id) from public.frac_answers a where a.case_id = c.id)) order by c.created_at desc)
    from (select * from public.frac_cases where not public.blocks_between(me, author_id) order by created_at desc limit 60) c), '[]');
end $$;

-- The parts a member may see: every open part up to the first question they have not answered
create or replace function public.frac_get(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.tg_me(); c public.frac_cases; open int; p record; mine int; parts jsonb := '[]'; one jsonb; boss boolean; seen boolean;
begin
  select * into c from public.frac_cases where id = p_id;
  if c.id is null or public.blocks_between(me, c.author_id) then return null; end if;
  boss := c.author_id = me; open := public.frac_open_count(c.starts_on, c.n);
  for p in select * from public.frac_parts where case_id = p_id and n <= open order by n loop
    select choice into mine from public.frac_answers where case_id = p_id and n = p.n and user_id = me;
    seen := boss or mine is not null or p.question is null;
    one := jsonb_build_object('n', p.n, 'body', p.body, 'image_paths', p.image_paths, 'question', p.question, 'options', p.options, 'mine', mine, 'seen', seen);
    if seen then one := one || jsonb_build_object('reveal', p.reveal, 'votes', (select jsonb_agg((select count(*) from public.frac_answers a where a.case_id = p_id and a.n = p.n and a.choice = i - 1) order by i) from generate_series(1, cardinality(p.options)) i)); end if;
    parts := parts || one; mine := null;
    exit when not seen;
  end loop;
  return jsonb_build_object('id', c.id, 'title', c.title, 'topic', c.topic, 'n', c.n, 'open', open, 'created_at', c.created_at, 'post_id', c.post_id, 'mine', boss, 'author', public.tg_face(c.author_id),
    'opens', (select jsonb_agg(case when k = 1 then c.created_at else public.frac_opens(c.starts_on, k) end order by k) from generate_series(1, c.n) k),
    'people', (select count(distinct user_id) from public.frac_answers where case_id = p_id), 'parts', parts);
end $$;

create or replace function public.frac_answer(p_id uuid, p_n int, p_choice int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); c public.frac_cases; p public.frac_parts;
begin
  select * into c from public.frac_cases where id = p_id;
  select * into p from public.frac_parts where case_id = p_id and n = p_n;
  if c.id is null or p.n is null or public.blocks_between(me, c.author_id) then raise exception 'This case is no longer here.'; end if;
  if c.author_id = me then raise exception 'This is your own case.'; end if;
  if p_n > public.frac_open_count(c.starts_on, c.n) then raise exception 'This part is not open yet.'; end if;
  if p.question is null or p_choice is null or p_choice not between 0 and cardinality(p.options) - 1 then raise exception 'Choose one of the answers.'; end if;
  if exists (select 1 from public.frac_parts q where q.case_id = p_id and q.n < p_n and q.question is not null and not exists (select 1 from public.frac_answers a where a.case_id = p_id and a.n = q.n and a.user_id = me)) then
    raise exception 'Answer the earlier part first.'; end if;
  insert into public.frac_answers (case_id, n, user_id, choice) values (p_id, p_n, me, p_choice) on conflict do nothing;
  return public.frac_get(p_id);
end $$;

-- The post that announces the case in Community; comments on the case are the comments on that post
create or replace function public.frac_link(p_id uuid, p_post uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me();
begin update public.frac_cases set post_id = p_post where id = p_id and author_id = me and exists (select 1 from public.posts where id = p_post and author_id = me); end $$;

create or replace function public.frac_remove(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); pid uuid;
begin
  delete from public.frac_cases where id = p_id and (author_id = me or public.is_founder()) returning post_id into pid;
  if pid is not null then delete from public.posts where id = pid; end if;
end $$;

-- Each morning: everyone who answered an earlier part hears that the next one is open
create or replace function public.frac_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select c.id, c.title, k.k, a.user_id, c.author_id from public.frac_cases c, generate_series(2, c.n) k(k), lateral (select distinct user_id from public.frac_answers where case_id = c.id) a
           where public.frac_opens(c.starts_on, k.k) between now() - interval '2 hours' and now()
             and not exists (select 1 from public.notifications x where x.user_id = a.user_id and x.kind = 'part' and x.link = 'community/fractions/' || c.id and x.created_at > now() - interval '12 hours') loop
    if public.blocks_between(r.user_id, r.author_id) then continue; end if;
    perform public.tg_tell(r.user_id, null, 'part', 'Part ' || r.k || ' of "' || left(r.title, 160) || '" is open.', 'community/fractions/' || r.id);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ================================================================ How do you treat?
create table if not exists public.treat_questions (
  id         uuid primary key default gen_random_uuid(),
  slug       text unique,                                              -- only for ROAR's own starter questions
  author_id  uuid references public.profiles(id) on delete cascade,    -- empty: asked by ROAR
  post_id    uuid references public.posts(id) on delete set null,
  title      text not null check (char_length(title) between 5 and 160),
  detail     text check (char_length(detail) <= 1500),
  topic      text not null default 'general',
  ab         numeric(4,1) not null default 10 check (ab between 1 and 30),
  created_at timestamptz not null default now()
);
create table if not exists public.treat_answers (
  question_id uuid not null references public.treat_questions(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  approach    text not null check (approach in ('rt', 'none', 'skip')),   -- skip: "I don't treat this, show me the answers"
  dose        numeric(5,2) check (dose between 1 and 120),
  fractions   int check (fractions between 1 and 70),
  technique   text check (char_length(technique) <= 60),
  note        text check (char_length(note) <= 400),
  show_name   boolean not null default false,
  updated_at  timestamptz not null default now(),
  primary key (question_id, user_id),
  check ((approach = 'rt') = (dose is not null and fractions is not null))
);
create index if not exists treat_answers_user on public.treat_answers (user_id);
alter table public.treat_questions enable row level security;
alter table public.treat_answers enable row level security;
revoke all on public.treat_questions, public.treat_answers from anon, authenticated;

create or replace function public.treat_add(p_title text, p_detail text, p_topic text, p_ab numeric) returns uuid
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); qid uuid;
begin
  if (select count(*) from public.treat_questions where author_id = me and created_at > now() - interval '1 day') >= 5 then raise exception 'You can ask up to 5 of these a day.'; end if;
  insert into public.treat_questions (author_id, title, detail, topic, ab) values (me, trim(p_title), nullif(trim(p_detail), ''), coalesce(p_topic, 'general'), coalesce(p_ab, 10)) returning id into qid;
  return qid;
end $$;

create or replace function public.treat_list() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.tg_me();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'title', q.title, 'detail', q.detail, 'topic', q.topic, 'created_at', q.created_at, 'mine', q.author_id = me, 'author', case when q.author_id is not null then public.tg_face(q.author_id) end,
      'people', (select count(*) from public.treat_answers a where a.question_id = q.id and a.approach <> 'skip'),
      'answered', exists (select 1 from public.treat_answers a where a.question_id = q.id and a.user_id = me)) order by q.created_at desc)
    from (select * from public.treat_questions where author_id is null or not public.blocks_between(me, author_id) order by created_at desc limit 100) q), '[]');
end $$;

create or replace function public.treat_get(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.tg_me(); q public.treat_questions; a public.treat_answers;
begin
  select * into q from public.treat_questions where id = p_id;
  if q.id is null or (q.author_id is not null and public.blocks_between(me, q.author_id)) then return null; end if;
  select * into a from public.treat_answers where question_id = p_id and user_id = me;
  return jsonb_build_object('id', q.id, 'title', q.title, 'detail', q.detail, 'topic', q.topic, 'ab', q.ab, 'created_at', q.created_at, 'post_id', q.post_id, 'mine', q.author_id = me,
    'author', case when q.author_id is not null then public.tg_face(q.author_id) end,
    'people', (select count(*) from public.treat_answers x where x.question_id = p_id and x.approach <> 'skip'),
    'me', case when a.user_id is not null then to_jsonb(a) - 'user_id' - 'question_id' end,
    'answers', case when a.user_id is not null then coalesce((select jsonb_agg(jsonb_build_object('approach', x.approach, 'dose', x.dose, 'fractions', x.fractions, 'technique', x.technique, 'note', x.note, 'me', x.user_id = me,
        'who', case when x.show_name and not public.blocks_between(me, x.user_id) then public.tg_face(x.user_id) end) order by x.dose nulls last, x.fractions) from public.treat_answers x where x.question_id = p_id and x.approach <> 'skip'), '[]') end);
end $$;

create or replace function public.treat_answer(p_id uuid, p_approach text, p_dose numeric, p_fractions int, p_technique text, p_note text, p_show boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); rt boolean := p_approach = 'rt';
begin
  if not exists (select 1 from public.treat_questions q where q.id = p_id and (q.author_id is null or not public.blocks_between(me, q.author_id))) then raise exception 'This question is no longer here.'; end if;
  if p_approach is null or p_approach not in ('rt', 'none', 'skip') then raise exception 'Choose an answer.'; end if;
  if rt and (p_dose is null or p_fractions is null or p_dose not between 1 and 120 or p_fractions not between 1 and 70 or p_dose / p_fractions not between 0.5 and 35) then
    raise exception 'Check the total dose and the number of fractions.'; end if;
  insert into public.treat_answers (question_id, user_id, approach, dose, fractions, technique, note, show_name)
    values (p_id, me, p_approach, case when rt then p_dose end, case when rt then p_fractions end, case when rt then nullif(trim(p_technique), '') end, case when p_approach <> 'skip' then nullif(trim(p_note), '') end, coalesce(p_show, false) and p_approach <> 'skip')
    on conflict (question_id, user_id) do update set approach = excluded.approach, dose = excluded.dose, fractions = excluded.fractions, technique = excluded.technique, note = excluded.note, show_name = excluded.show_name, updated_at = now();
  return public.treat_get(p_id);
end $$;

create or replace function public.treat_link(p_id uuid, p_post uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me();
begin update public.treat_questions set post_id = p_post where id = p_id and author_id = me and exists (select 1 from public.posts where id = p_post and author_id = me); end $$;

create or replace function public.treat_remove(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); pid uuid;
begin
  delete from public.treat_questions where id = p_id and (author_id = me or public.is_founder()) returning post_id into pid;
  if pid is not null then delete from public.posts where id = pid; end if;
end $$;

-- Six questions to begin with, asked by ROAR. They describe a patient and give no advice. A founder can remove any of them.
do $$ begin
  if not exists (select 1 from public.treat_questions where slug is not null) and not exists (select 1 from public.settings where key = 'treat_seeded') then
    insert into public.treat_questions (slug, title, detail, topic, ab, created_at) values
     ('bone-met', 'Painful, uncomplicated bone metastasis', 'Lumbar spine, no fracture, no cord or nerve root compression, not treated before. Good performance status, systemic treatment planned.', 'palliative', 10, now() - interval '6 minutes'),
     ('breast-node-negative', 'Whole breast after breast-conserving surgery, node negative', 'Age 52, pT1c pN0, clear margins, ER positive, grade 2. Give the whole-breast dose here and mention any boost in the comment.', 'breast', 4, now() - interval '5 minutes'),
     ('gbm-elderly', 'Glioblastoma, age 74', 'Near-total resection, performance status 1 to 2, MGMT promoter methylated.', 'cns', 10, now() - interval '4 minutes'),
     ('glottis-t1a', 'Early glottic cancer, T1a N0', 'Squamous cell carcinoma, the patient prefers radiotherapy to laser surgery.', 'headneck', 10, now() - interval '3 minutes'),
     ('prostate-intermediate', 'Intermediate-risk prostate cancer, prostate only', 'Unfavourable intermediate risk, large-bowel and urinary function normal, no nodes on imaging. Give the external beam dose, and mention hormones or a brachytherapy boost in the comment.', 'gu', 1.5, now() - interval '2 minutes'),
     ('rectum-t3', 'Rectal cancer, cT3 N1, mid rectum', 'Mesorectal fascia clear on MRI. Give the radiotherapy before surgery that you would start with, and mention any chemotherapy in the comment.', 'gi', 10, now() - interval '1 minute');
    insert into public.settings (key, value) values ('treat_seeded', 'true') on conflict (key) do nothing;
  end if;
end $$;

-- ================================================================ What is happening now, for the feed and the members' home page
create or replace function public.community_now() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.tg_me(); mon date := public.tg_monday(); today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  return jsonb_build_object(
    'hall', (select jsonb_build_object('n', count(*), 'faces', coalesce(jsonb_agg(public.tg_face(user_id)), '[]')) from (select user_id from public.hall_sessions where ends_at > now() and user_id <> me and not public.blocks_between(me, user_id) order by started_at limit 12) h),
    'sitting', (select jsonb_build_object('id', m.id, 'title', m.title, 'starts_at', m.starts_at, 'who', public.tg_face(m.host_id), 'joined', exists (select 1 from public.meetup_people where meetup_id = m.id and user_id = me))
        from public.meetups m where m.kind = 'study' and not m.cancelled and m.starts_at between now() - interval '20 minutes' and now() + interval '20 hours' and not public.blocks_between(me, m.host_id) order by m.starts_at limit 1),
    'asks', (select count(*) from public.study_pairs where asked = me and status = 'asked' and not public.blocks_between(me, asker)),
    'pairs', coalesce((select jsonb_agg(jsonb_build_object('who', public.tg_face(o), 'target', target, 'done', (select coalesce(sum(answers), 0) from public.academy_activity where user_id in (me, o) and day between mon and today)))
        from (select case when asker = me then asked else asker end o, target from public.study_pairs where me in (asker, asked) and status = 'paired' order by paired_at) x where not public.blocks_between(me, o)), '[]'),
    'tea', (select jsonb_build_object('met', p.met, 'who', (select jsonb_agg(public.tg_face(x)) from unnest(p.members) x where x <> me and not public.blocks_between(me, x))) from public.tea_pairs p where p.week = mon and me = any (p.members)),
    'part', (select jsonb_build_object('id', c.id, 'title', c.title, 'topic', c.topic, 'part', k, 'n', c.n, 'who', public.tg_face(c.author_id)) from public.frac_cases c
        cross join lateral (select min(p.n) k from public.frac_parts p where p.case_id = c.id and p.question is not null and not exists (select 1 from public.frac_answers a where a.case_id = c.id and a.n = p.n and a.user_id = me)) q
        where c.author_id <> me and q.k is not null and q.k <= public.frac_open_count(c.starts_on, c.n) and c.created_at > now() - interval '30 days' and not public.blocks_between(me, c.author_id)
        order by exists (select 1 from public.frac_answers a where a.case_id = c.id and a.user_id = me) desc, c.created_at desc limit 1),
    'treat', (select jsonb_build_object('id', q.id, 'title', q.title, 'people', (select count(*) from public.treat_answers a where a.question_id = q.id and a.approach <> 'skip')) from public.treat_questions q
        where not exists (select 1 from public.treat_answers a where a.question_id = q.id and a.user_id = me) and (q.author_id is null or (q.author_id <> me and not public.blocks_between(me, q.author_id)))
        order by (q.author_id is not null and q.created_at > now() - interval '7 days') desc, (hashtext(q.id::text || today::text)) limit 1),
    'meet', (select jsonb_build_object('key', x.key, 'name', x.name, 'starts_on', x.starts_on, 'going', x.going, 'mine', x.mine) from (
        select 'c-' || c.id key, c.name, c.starts_on, count(g.id) going, coalesce(bool_or(g.user_id = me), false) mine from public.conferences c join public.meet_going g on g.conference_id = c.id where c.published and c.starts_on >= today group by c.id
        union all
        select 'e-' || e.id, e.title, e.starts_on, count(g.id), coalesce(bool_or(g.user_id = me), false) from public.events e left join public.meet_going g on g.event_id = e.id
          where e.published and e.format <> 'Online' and e.kind <> 'Deadline' and e.starts_on between today and today + 45 group by e.id) x order by x.starts_on limit 1));
end $$;

do $$
declare f text;
begin
  foreach f in array array['pair_ask(uuid, text)', 'pair_answer(uuid, boolean)', 'pair_end(uuid)', 'pair_target(uuid, int)', 'pair_home()', 'hall_sit(text, int)', 'hall_leave()', 'hall_view()',
    'meetup_add(text, text, timestamptz, text, text, int, text, uuid, uuid)', 'meetup_join(uuid, boolean)', 'meetup_cancel(uuid)', 'tea_home()', 'tea_join(boolean)', 'tea_met(boolean)',
    'frac_add(text, text, jsonb)', 'frac_list()', 'frac_get(uuid)', 'frac_answer(uuid, int, int)', 'frac_link(uuid, uuid)', 'frac_remove(uuid)',
    'treat_add(text, text, text, numeric)', 'treat_list()', 'treat_get(uuid)', 'treat_answer(uuid, text, numeric, int, text, text, boolean)', 'treat_link(uuid, uuid)', 'treat_remove(uuid)', 'community_now()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function public.meet_going_after(), public.hall_reminders(), public.tea_match(boolean), public.frac_reminders(),
  public.frac_opens(date, int), public.frac_open_count(date, int) from public, anon, authenticated;

do $$ begin
  if to_regnamespace('cron') is not null then
    perform cron.unschedule(jobid) from cron.job where jobname in ('roar-tea', 'roar-parts', 'roar-hall');
    perform cron.schedule('roar-tea', '30 2 * * 1', 'select public.tea_match(true)');         -- Mondays, 08:00 IST
    perform cron.schedule('roar-parts', '32 2 * * *', 'select public.frac_reminders()');      -- 08:02 IST
    perform cron.schedule('roar-hall', '*/5 * * * *', 'select public.hall_reminders()');
  end if;
exception when others then raise notice 'Could not schedule the Community jobs: %', sqlerrm;
end $$;

-- =====================================================================================================
-- PART 40: Teaching tools: Contour, Review, Case Locker, Evaluator and Scorer (2026-12-31)
--   * The tools live in a private store here. The locked cases stay in one folder of ROAR's Google Drive, and the Edge
--     Function teaching-case hands one over only after tool_case_open() below agrees. None of it is in the public website files.
--   * Founders and faculty with access open every tool and every stored case.
--   * Members open only the cases given to them, between the opening and closing times. "tool_shares" holds these: a
--     share with a title is an activity (a workshop, say), one without is a case given directly.
--   * A person's own scan opened from their computer never reaches the database or the stores.
--   Safe to run again.
-- =====================================================================================================
create table if not exists public.tool_cases (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (char_length(title) between 3 and 120),
  tool         text not null check (tool in ('contour', 'review')),
  drive_id     text not null unique check (drive_id ~ '^[A-Za-z0-9_-]{10,200}$'),   -- the file in ROAR's Google Drive
  md5          text not null check (md5 ~ '^[0-9a-f]{32}$'),                       -- so a file changed after the check is refused
  password     text not null check (char_length(password) between 6 and 80),
  size_bytes   bigint not null check (size_bytes > 0),
  checked_by   text not null check (char_length(checked_by) between 2 and 200),   -- who confirmed that no patient detail is left
  created_by   uuid default auth.uid() references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);
create table if not exists public.tool_faculty (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  name       text not null check (char_length(name) between 2 and 200),
  until      date,                                                                  -- last day of access; empty = no end date
  created_at timestamptz not null default now()
);
create table if not exists public.tool_shares (
  id         uuid primary key default gen_random_uuid(),
  title      text check (char_length(title) between 3 and 120),
  case_ids   uuid[] not null check (cardinality(case_ids) between 1 and 40),
  audience   text not null check (audience in ('members', 'group', 'people')),
  group_id   uuid references public.exam_groups(id) on delete cascade,
  user_ids   uuid[] not null default '{}' check (cardinality(user_ids) <= 400),
  opens_at   timestamptz not null default now(),
  closes_at  timestamptz not null,
  created_at timestamptz not null default now(),
  check (closes_at > opens_at),
  check ((audience = 'group') = (group_id is not null)),
  check ((audience = 'people') = (cardinality(user_ids) > 0))
);
alter table public.tool_cases   enable row level security;
alter table public.tool_faculty enable row level security;
alter table public.tool_shares  enable row level security;
revoke all on public.tool_cases, public.tool_faculty, public.tool_shares from anon;
grant select, insert, update, delete on public.tool_cases, public.tool_faculty, public.tool_shares to authenticated;
do $$
declare t text;
begin
  foreach t in array array['tool_cases', 'tool_faculty', 'tool_shares'] loop   -- members read these only through my_tools() and tool_case_open()
    execute format('drop policy if exists %1$s_founders on public.%1$s', t);
    execute format('create policy %1$s_founders on public.%1$s for all to authenticated using (public.is_founder()) with check (public.is_founder())', t);
  end loop;
end $$;

-- A removed case leaves every share; a share with no case left goes too
create or replace function public.tool_case_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.tool_shares where case_ids = array[old.id];
  update public.tool_shares set case_ids = array_remove(case_ids, old.id) where old.id = any (case_ids);
  return old;
end $$;
drop trigger if exists tool_case_gone on public.tool_cases;
create trigger tool_case_gone after delete on public.tool_cases for each row execute function public.tool_case_gone();

-- Every tool and every stored case: founders, and faculty until their last day
create or replace function public.tools_full() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_founder() or (public.is_member() and exists (select 1 from public.tool_faculty f where f.user_id = auth.uid()
    and (f.until is null or f.until >= (now() at time zone 'Asia/Kolkata')::date)))
$$;
-- The shares meant for the signed-in member, open or not
create or replace function public.my_tool_shares() returns setof public.tool_shares
language sql stable security definer set search_path = public as $$
  select s.* from public.tool_shares s where public.can_learn() and (s.audience = 'members'
    or (s.audience = 'people' and auth.uid() = any (s.user_ids))
    or (s.audience = 'group' and exists (select 1 from public.exam_group_members g where g.group_id = s.group_id and g.user_id = auth.uid())))
$$;
create or replace function public.tool_case_ok(p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tools_full() or exists (select 1 from public.my_tool_shares() s join public.tool_cases c on c.id = any (s.case_ids)
    where c.id = p_id and now() >= s.opens_at and now() < s.closes_at)
$$;
create or replace function public.tool_file_ok(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tools_full() or (p_name in ('Contour.html', 'Review.html') and exists (select 1 from public.my_tool_shares() s join public.tool_cases c on c.id = any (s.case_ids)
    where lower(c.tool) || '.html' = lower(p_name) and now() >= s.opens_at and now() < s.closes_at))
$$;

-- What the Teaching tools page shows this person
create or replace function public.my_tools() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'role', case when public.is_founder() then 'council' when public.tools_full() then 'faculty' else 'member' end,
    'mine', coalesce((select jsonb_agg(x order by x.closes_at) from (
        select c.id, c.title, c.tool, s.title activity, s.opens_at, s.closes_at
        from public.my_tool_shares() s join public.tool_cases c on c.id = any (s.case_ids) where s.closes_at > now()) x), '[]'),
    'library', case when public.tools_full() then coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'tool', c.tool) order by c.title) from public.tool_cases c), '[]') else '[]' end)
  where public.can_learn()
$$;
-- Where one stored case is, and its password, only for someone who may open it now (the Drive folder itself is shared with nobody)
create or replace function public.tool_case_open(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c public.tool_cases;
begin
  select * into c from public.tool_cases where id = p_id;
  if c.id is null or not public.tool_case_ok(c.id) then raise exception 'This case is not open for you at the moment.'; end if;
  return jsonb_build_object('drive_id', c.drive_id, 'md5', c.md5, 'size', c.size_bytes, 'password', c.password, 'title', c.title, 'tool', c.tool);
end $$;
revoke all on function public.tool_case_gone(), public.tools_full(), public.my_tool_shares(), public.tool_case_ok(uuid), public.tool_file_ok(text), public.my_tools(), public.tool_case_open(uuid) from public, anon;
grant execute on function public.tools_full(), public.tool_file_ok(text), public.my_tools(), public.tool_case_open(uuid) to authenticated;
revoke all on function public.my_tool_shares(), public.tool_case_gone(), public.tool_case_ok(uuid) from authenticated;

-- The private store for the five tool files
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('teaching-tools', 'teaching-tools', false, 10485760, array['text/html'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists tools_read      on storage.objects;
drop policy if exists tools_founders  on storage.objects;
create policy tools_read on storage.objects for select to authenticated using (bucket_id = 'teaching-tools' and public.tool_file_ok(name));
create policy tools_founders on storage.objects for all to authenticated
  using (bucket_id = 'teaching-tools' and public.is_founder()) with check (bucket_id = 'teaching-tools' and public.is_founder());

-- Who added, changed or removed cases and access, in the Council's activity log (never the password)
drop trigger if exists audit_tool_cases on public.tool_cases;
drop trigger if exists audit_tool_faculty on public.tool_faculty;
drop trigger if exists audit_tool_shares on public.tool_shares;
create trigger audit_tool_cases after insert or update or delete on public.tool_cases for each row execute function public.audit_row('title', 'title');
create trigger audit_tool_faculty after insert or update or delete on public.tool_faculty for each row execute function public.audit_row('until', 'name');
create trigger audit_tool_shares after insert or update or delete on public.tool_shares for each row execute function public.audit_row('title,opens_at,closes_at,audience', 'title');

-- PART 41: Sit together: a timer for study partners, and the study atlas (2026-12-31)
--   * A member sets how long to study (5 minutes to 3 hours) and the subject, alone or with a study partner, now or later.
--   * Each finished sitting adds its minutes to that subject in the member's atlas. Sittings that both partners finished also
--     count in the atlas the two of them share.
--   * Someone who leaves early can make up the missing minutes within 7 days. Nothing is taken away.
--   * A member may ask for their own time to stop counting while they are away from My ROAR (held, held_from).
--   * While they sit, members also show in the study hall, and the minutes count in the partners' week.
-- Safe to run again.
-- =====================================================================================================

create table if not exists public.study_sits (
  id         uuid primary key default gen_random_uuid(),
  pair_id    uuid references public.study_pairs(id) on delete set null,
  host_id    uuid references public.profiles(id) on delete set null,
  subject    text not null check (subject in ('Head and neck', 'Breast', 'Gynae', 'CNS', 'Thoracic', 'GI', 'GU', 'Lymphoma and haematology', 'Paediatrics',
               'Palliative', 'Brachytherapy', 'SBRT and SRS', 'Physics', 'Radiobiology', 'Statistics and trials')),
  topic      text check (char_length(topic) <= 60),
  minutes    int not null check (minutes between 5 and 180),
  starts_at  timestamptz not null default now(),
  ends_at    timestamptz not null,
  base       int not null default 0,      -- minutes already in this subject when it was set up, which decide how the plan is drawn
  makes_up   uuid references public.study_sits(id) on delete set null,
  reminded   boolean not null default false,
  cancelled  boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists study_sits_pair on public.study_sits (pair_id);
create index if not exists study_sits_host on public.study_sits (host_id);
create index if not exists study_sits_makes_up on public.study_sits (makes_up);
create index if not exists study_sits_remind on public.study_sits (starts_at) where not reminded and not cancelled;

create table if not exists public.study_sit_people (
  sit_id    uuid not null references public.study_sits(id) on delete cascade,
  user_id   uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz,                    -- empty until they sit down
  left_at   timestamptz,                    -- set only when they leave early
  hold      boolean not null default false, -- they asked for their time to stop while they are away
  held      int not null default 0 check (held >= 0),   -- seconds that did not count
  held_from timestamptz,                    -- away since
  declined  boolean not null default false,
  primary key (sit_id, user_id)
);
create index if not exists study_sit_people_user on public.study_sit_people (user_id);
alter table public.study_sits enable row level security;
alter table public.study_sit_people enable row level security;
revoke all on public.study_sits, public.study_sit_people from anon, authenticated;   -- only through the functions below

-- The study hall takes any length now, and knows when somebody there is in a sitting
alter table public.hall_sessions drop constraint if exists hall_sessions_minutes_check;
alter table public.hall_sessions add constraint hall_sessions_minutes_check check (minutes between 5 and 180);
alter table public.hall_sessions add column if not exists sit_id uuid references public.study_sits(id) on delete set null;
create index if not exists hall_sessions_sit on public.hall_sessions (sit_id);

-- ---------------------------------------------------------------- helpers (not callable from the website)
-- Seconds somebody has sat so far, without the time held
create or replace function public.sit_secs(p_joined timestamptz, p_left timestamptz, p_held int, p_from timestamptz, p_ends timestamptz) returns int
language sql stable set search_path = public as $$
  select case when p_joined is null then 0 else greatest(0, floor(extract(epoch from least(coalesce(p_left, p_ends), p_ends, now()) - p_joined) - p_held
    - case when p_from is null then 0 else greatest(0, extract(epoch from least(coalesce(p_left, p_ends), p_ends, now()) - p_from)) end))::int end
$$;

-- One member's sittings. counted: finished, or the missing minutes were made up. gap: minutes that can still be made up.
create or replace function public.sit_rows(p_user uuid)
returns table (id uuid, pair_id uuid, subject text, topic text, minutes int, starts_at timestamptz, ends_at timestamptz, makes_up uuid, sat int, done boolean, counted boolean, gap int)
language sql stable security definer set search_path = public as $$
  with r as (
    select s.*, p.left_at, public.sit_secs(p.joined_at, p.left_at, p.held, p.held_from, s.ends_at) sat, greatest(1, extract(epoch from s.ends_at - p.joined_at))::int need
    from public.study_sit_people p join public.study_sits s on s.id = p.sit_id where p.user_id = p_user and p.joined_at is not null and not s.cancelled),
  d as (select r.*, (now() >= r.ends_at and r.left_at is null and r.sat >= r.need * 0.9) done from r),
  c as (select d.*, exists (select 1 from d m where m.makes_up = d.id and m.done) made from d)
  select c.id, c.pair_id, c.subject, c.topic, c.minutes, c.starts_at, c.ends_at, c.makes_up, c.sat, c.done, c.done or c.made,
    case when not c.done and not c.made and c.makes_up is null and (c.left_at is not null or now() >= c.ends_at) and now() < c.ends_at + interval '7 days'
      then least(180, greatest(5, ceil((c.need - c.sat) / 60.0)))::int end
  from c
$$;

-- The sitting somebody is in at this moment
create or replace function public.sit_mine(p_user uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select s.id from public.study_sit_people p join public.study_sits s on s.id = p.sit_id
  where p.user_id = p_user and p.joined_at is not null and p.left_at is null and not s.cancelled and s.ends_at > now() order by s.starts_at limit 1
$$;

-- A sitting with a partner is open only while the two are still partners and neither has blocked the other
create or replace function public.sit_open(p_pair uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p_pair is null or exists (select 1 from public.study_pairs where id = p_pair and status = 'paired' and not public.blocks_between(asker, asked))
$$;

create or replace function public.sit_json(p_id uuid, p_me uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', s.id, 'pair_id', s.pair_id, 'subject', s.subject, 'topic', s.topic, 'minutes', s.minutes, 'starts_at', s.starts_at, 'ends_at', s.ends_at, 'base', s.base,
    'makes_up', s.makes_up, 'host', s.host_id is not distinct from p_me,
    'people', (select jsonb_agg(public.tg_face(p.user_id) || jsonb_build_object('me', p.user_id = p_me, 'joined_at', p.joined_at, 'left_at', p.left_at, 'hold', p.hold and p.user_id = p_me,
        'held', p.held, 'held_from', p.held_from, 'declined', p.declined) order by p.user_id = p_me desc)
      from public.study_sit_people p where p.sit_id = s.id and (p.user_id = p_me or not public.blocks_between(p_me, p.user_id))))
  from public.study_sits s where s.id = p_id
$$;

create or replace function public.sit_seat(p_user uuid, p_sit uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.hall_sessions set ends_at = now() where user_id = p_user and ends_at > now();
  insert into public.hall_sessions (user_id, topic, minutes, started_at, ends_at, sit_id)
    select p_user, left(subject || coalesce(', ' || topic, ''), 80), minutes, now(), ends_at, id from public.study_sits where id = p_sit;
end $$;

-- Minutes two partners have finished together, by subject
create or replace function public.sit_together(p_pair uuid, p_a uuid, p_b uuid) returns table (subject text, minutes int, n int)
language sql stable security definer set search_path = public as $$
  select a.subject, round(sum(least(a.sat, b.sat)) / 60.0)::int, count(*)::int
  from public.sit_rows(p_a) a join public.sit_rows(p_b) b on b.id = a.id where a.pair_id = p_pair and a.counted and b.counted group by a.subject
$$;
revoke all on function public.sit_secs(timestamptz, timestamptz, int, timestamptz, timestamptz), public.sit_rows(uuid), public.sit_mine(uuid), public.sit_open(uuid),
  public.sit_json(uuid, uuid), public.sit_seat(uuid, uuid), public.sit_together(uuid, uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- what the website calls
create or replace function public.sit_start(p_subject text, p_minutes int, p_pair uuid default null, p_topic text default null, p_starts timestamptz default null,
  p_hold boolean default false, p_makes_up uuid default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); o uuid; g record; t0 timestamptz; b int; s public.study_sits; what text;
begin
  if p_makes_up is not null then
    select * into g from public.sit_rows(me) x where x.id = p_makes_up and x.gap is not null;
    if g.id is null then raise exception 'These minutes can no longer be made up.'; end if;
    p_subject := g.subject; p_topic := g.topic; p_minutes := g.gap; p_starts := null;
  end if;
  if p_minutes is null or p_minutes not between 5 and 180 then raise exception 'Choose between 5 minutes and 3 hours.'; end if;
  if coalesce(p_subject, '') not in ('Head and neck', 'Breast', 'Gynae', 'CNS', 'Thoracic', 'GI', 'GU', 'Lymphoma and haematology', 'Paediatrics',
      'Palliative', 'Brachytherapy', 'SBRT and SRS', 'Physics', 'Radiobiology', 'Statistics and trials') then raise exception 'Choose a subject.'; end if;
  if p_pair is not null then
    select case when asker = me then asked else asker end into o from public.study_pairs where id = p_pair and status = 'paired' and me in (asker, asked);
    if o is null or not public.sit_open(p_pair) then raise exception 'You are no longer study partners.'; end if;
  end if;
  if p_starts is null then
    if public.sit_mine(me) is not null then raise exception 'You are already in a sitting. Leave it first.'; end if;
    if p_pair is not null and exists (select 1 from public.study_sits x join public.study_sit_people p on p.sit_id = x.id and p.user_id = o
        where x.pair_id = p_pair and not x.cancelled and x.starts_at <= now() and x.ends_at > now() + interval '5 minutes' and p.joined_at is not null and p.left_at is null) then
      raise exception '% has just sat down. Join that sitting instead.', public.tg_name(o); end if;
  else
    if p_starts not between now() + interval '3 minutes' and now() + interval '14 days' then raise exception 'Choose a time in the next 14 days.'; end if;
    if (select count(*) from public.study_sits where host_id = me and not cancelled and starts_at > now()) >= 10 then raise exception 'You already have 10 sittings planned.'; end if;
  end if;
  t0 := coalesce(p_starts, now());
  b := coalesce(case when p_pair is null then (select round(sum(sat) / 60.0)::int from public.sit_rows(me) x where x.counted and x.subject = p_subject)
    else (select t.minutes from public.sit_together(p_pair, me, o) t where t.subject = p_subject) end, 0);
  insert into public.study_sits (pair_id, host_id, subject, topic, minutes, starts_at, ends_at, base, makes_up, reminded)
    values (p_pair, me, p_subject, nullif(left(trim(p_topic), 60), ''), p_minutes, t0, t0 + make_interval(mins => p_minutes), b, p_makes_up, p_starts is null) returning * into s;
  insert into public.study_sit_people (sit_id, user_id, joined_at, hold) values (s.id, me, case when p_starts is null then now() end, coalesce(p_hold, false));
  if o is not null then insert into public.study_sit_people (sit_id, user_id) values (s.id, o); end if;
  if p_starts is null then perform public.sit_seat(me, s.id); end if;
  what := s.subject || ', ' || p_minutes || ' minutes';
  perform public.tg_tell(o, me, 'pair', case when p_starts is null then public.tg_name(me) || ' has sat down to study and kept you a place: ' || what || '.'
    else public.tg_name(me) || ' would like to study with you on ' || to_char(t0 at time zone 'Asia/Kolkata', 'FMDD Mon, FMHH12:MI am') || ': ' || what || '.' end, 'community/sit');
  return jsonb_build_object('now', now(), 'sit', public.sit_json(s.id, me));
end $$;

-- Sit down: in a partner's sitting that is running, in a planned one from 10 minutes before, or again after leaving
create or replace function public.sit_join(p_id uuid, p_hold boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); s public.study_sits;
begin
  select x.* into s from public.study_sits x join public.study_sit_people p on p.sit_id = x.id and p.user_id = me where x.id = p_id and not x.cancelled;
  if s.id is null or not public.sit_open(s.pair_id) or s.ends_at <= now() then raise exception 'This sitting is over.'; end if;
  if public.sit_mine(me) = p_id then return jsonb_build_object('now', now(), 'sit', public.sit_json(p_id, me)); end if;
  if s.starts_at > now() + interval '10 minutes' then raise exception 'You can sit down from 10 minutes before the start.'; end if;
  if s.ends_at < now() + interval '5 minutes' then raise exception 'This sitting ends in a few minutes. Start a new one together.'; end if;
  if public.sit_mine(me) is not null then raise exception 'You are already in a sitting. Leave it first.'; end if;
  update public.study_sit_people set held = held + case when joined_at is null or left_at is null then 0 else greatest(0, extract(epoch from now() - left_at))::int end,
    joined_at = coalesce(joined_at, greatest(now(), s.starts_at)), left_at = null, held_from = null, declined = false, hold = coalesce(p_hold, false) where sit_id = p_id and user_id = me;
  perform public.sit_seat(me, p_id);
  return jsonb_build_object('now', now(), 'sit', public.sit_json(p_id, me));
end $$;

-- Leave early, say no to an invitation, or call off a planned sitting
create or replace function public.sit_leave(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); s public.study_sits; p public.study_sit_people; r record;
begin
  select * into s from public.study_sits where id = p_id and not cancelled for update;
  select * into p from public.study_sit_people where sit_id = p_id and user_id = me for update;
  if s.id is null or p.sit_id is null or s.ends_at <= now() or p.left_at is not null then return; end if;
  if s.starts_at > now() and p.joined_at is null then
    update public.study_sits set cancelled = true where id = p_id;
    update public.hall_sessions set ends_at = now() where sit_id = p_id and ends_at > now();
    for r in select user_id from public.study_sit_people where sit_id = p_id and user_id <> me and not declined loop
      perform public.tg_tell(r.user_id, me, 'pair', public.tg_name(me) || ' has called off the sitting on ' || to_char(s.starts_at at time zone 'Asia/Kolkata', 'FMDD Mon, FMHH12:MI am') || '.', 'community/sit');
    end loop;
    return;
  end if;
  if p.joined_at is null then update public.study_sit_people set declined = true where sit_id = p_id and user_id = me; return; end if;
  update public.hall_sessions set ends_at = now() where user_id = me and sit_id = p_id and ends_at > now();
  if now() < p.joined_at + interval '2 minutes' then   -- sat down by mistake: nothing is kept
    delete from public.hall_sessions where user_id = me and sit_id = p_id;
    update public.study_sit_people set joined_at = null, declined = true, held = 0, held_from = null where sit_id = p_id and user_id = me;
    if not exists (select 1 from public.study_sit_people where sit_id = p_id and joined_at is not null)
       and (s.host_id = me and s.starts_at <= s.created_at or not exists (select 1 from public.study_sit_people where sit_id = p_id and not declined)) then
      update public.study_sits set cancelled = true where id = p_id;
      if s.host_id = me then delete from public.notifications where actor_id = me and kind = 'pair' and link = 'community/sit' and not read and created_at >= s.created_at; end if;
    end if;
    return;
  end if;
  update public.study_sit_people set left_at = now() where sit_id = p_id and user_id = me;
end $$;

-- Away from My ROAR (true) and back (false). Only for members who asked for it. Less than half a minute away is ignored.
create or replace function public.sit_hold(p_id uuid, p_on boolean) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); s public.study_sits; p public.study_sit_people; d int;
begin
  select * into s from public.study_sits where id = p_id;
  select * into p from public.study_sit_people where sit_id = p_id and user_id = me for update;
  if s.id is null or p.joined_at is null or p.left_at is not null or not p.hold or now() > s.ends_at + interval '1 day' then return; end if;
  if p_on then
    if p.held_from is null and now() < s.ends_at then update public.study_sit_people set held_from = greatest(now(), joined_at) where sit_id = p_id and user_id = me; end if;
  elsif p.held_from is not null then
    d := greatest(0, extract(epoch from least(now(), s.ends_at) - p.held_from))::int;
    update public.study_sit_people set held = held + case when d >= 30 then d else 0 end, held_from = null where sit_id = p_id and user_id = me;
  end if;
end $$;

create or replace function public.sit_view(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.tg_me();
begin
  if not exists (select 1 from public.study_sit_people where sit_id = p_id and user_id = me) then raise exception 'This sitting is over.'; end if;
  return jsonb_build_object('now', now(), 'sit', public.sit_json(p_id, me));
end $$;

-- Sittings that concern me now: the one I am in, those I can sit down in, and those planned
create or replace function public.sit_now() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.tg_me();
begin
  return jsonb_build_object('now', now(), 'current', (select public.sit_json(public.sit_mine(me), me)),
    'invites', coalesce((select jsonb_agg(public.sit_json(s.id, me) order by s.starts_at) from public.study_sit_people p join public.study_sits s on s.id = p.sit_id
       where p.user_id = me and p.joined_at is null and not p.declined and not s.cancelled and s.starts_at <= now() + interval '10 minutes' and s.ends_at > now() + interval '5 minutes' and public.sit_open(s.pair_id)
         and (s.host_id is distinct from me or s.starts_at > now() - interval '30 minutes')), '[]'),
    'planned', coalesce((select jsonb_agg(public.sit_json(s.id, me) order by s.starts_at) from public.study_sit_people p join public.study_sits s on s.id = p.sit_id
       where p.user_id = me and p.joined_at is null and not p.declined and not s.cancelled and s.starts_at > now() + interval '10 minutes' and public.sit_open(s.pair_id)), '[]'));
end $$;

create or replace function public.sit_home() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.tg_me(); prs jsonb := '[]'; r record;
begin
  for r in select id, case when asker = me then asked else asker end o from public.study_pairs where me in (asker, asked) and status = 'paired' order by paired_at loop
    if public.blocks_between(me, r.o) then continue; end if;
    prs := prs || (select jsonb_build_object('id', r.id, 'who', public.tg_face(r.o), 'n', coalesce(sum(n), 0), 'minutes', coalesce(sum(minutes), 0), 'by', coalesce(jsonb_object_agg(subject, minutes) filter (where subject is not null), '{}'))
      from public.sit_together(r.id, me, r.o));
  end loop;
  return public.sit_now() || jsonb_build_object('pairs', prs,
    'last', (select public.sit_json(x.id, me) || jsonb_build_object('sat', x.sat, 'done', x.done, 'gap', x.gap) from public.sit_rows(me) x where x.ends_at between now() - interval '30 minutes' and now() order by x.ends_at desc limit 1),
    'gaps', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'subject', x.subject, 'topic', x.topic, 'gap', x.gap, 'sat', x.sat / 60, 'until', x.ends_at + interval '7 days', 'back', x.ends_at > now() + interval '5 minutes' and public.sit_open(x.pair_id)) order by x.ends_at) from public.sit_rows(me) x
       where x.gap is not null and x.id is distinct from (select s.makes_up from public.study_sits s where s.id = public.sit_mine(me))), '[]'),
    'mine', (select jsonb_build_object('n', count(*), 'minutes', coalesce(round(sum(x.sat) / 60.0), 0), 'by', coalesce((select jsonb_object_agg(y.subject, y.m) from (select z.subject, round(sum(z.sat) / 60.0)::int m from public.sit_rows(me) z where z.counted group by z.subject) y), '{}'))
       from public.sit_rows(me) x where x.counted),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('id', y.id, 'subject', y.subject, 'topic', y.topic, 'at', y.starts_at, 'sat', round(y.sat / 60.0), 'minutes', y.minutes, 'counted', y.counted, 'makes_up', y.makes_up is not null,
         'with', (select public.tg_face(p.user_id) from public.study_sit_people p where p.sit_id = y.id and p.user_id <> me and p.joined_at is not null and not public.blocks_between(me, p.user_id) limit 1)) order by y.starts_at desc)
       from (select * from public.sit_rows(me) x where x.ends_at <= now() or x.gap is not null or x.counted order by x.starts_at desc limit 10) y), '[]'));
end $$;

-- ---------------------------------------------------------------- the study hall, aware of sittings
create or replace function public.hall_sit(p_topic text, p_minutes int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me(); r public.hall_sessions;
begin
  if coalesce(p_minutes, 0) not in (25, 50) then raise exception 'Choose 25 or 50 minutes.'; end if;
  if char_length(trim(coalesce(p_topic, ''))) < 2 then raise exception 'Say what you are studying.'; end if;
  if public.sit_mine(me) is not null then raise exception 'You are already in a sitting. Leave it first.'; end if;
  update public.hall_sessions set ends_at = now() where user_id = me and ends_at > now();
  insert into public.hall_sessions (user_id, topic, minutes, ends_at) values (me, left(trim(p_topic), 80), p_minutes, now() + make_interval(mins => p_minutes)) returning * into r;
  return jsonb_build_object('id', r.id, 'topic', r.topic, 'minutes', r.minutes, 'started_at', r.started_at, 'ends_at', r.ends_at, 'now', now());
end $$;

create or replace function public.hall_leave() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.tg_me();
begin
  delete from public.hall_sessions where user_id = me and sit_id is null and ends_at > now() and started_at > now() - interval '2 minutes';   -- sat down by mistake
  update public.hall_sessions set ends_at = now() where user_id = me and sit_id is null and ends_at > now();
end $$;

create or replace function public.hall_view() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := public.tg_me(); day0 timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
begin
  return jsonb_build_object('now', now(),
    'here', coalesce((select jsonb_agg(public.tg_face(h.user_id) || jsonb_build_object('topic', h.topic, 'started_at', h.started_at, 'ends_at', h.ends_at, 'me', h.user_id = me, 'sit', h.user_id = me and h.sit_id is not null) order by h.started_at)
       from public.hall_sessions h where h.ends_at > now() and not public.blocks_between(me, h.user_id)), '[]'),
    'today', (select jsonb_build_object('people', count(distinct user_id), 'minutes', coalesce(round(sum(extract(epoch from least(ends_at, now()) - started_at) / 60)), 0)) from public.hall_sessions where started_at >= day0),
    'mine', jsonb_build_object('today', public.tg_minutes(me, day0), 'week', public.tg_minutes(me, public.tg_monday()::timestamp at time zone 'Asia/Kolkata')));
end $$;

-- Every 5 minutes (job roar-hall): reminders for planned sittings, in the hall and between partners
create or replace function public.hall_reminders() returns int
language plpgsql security definer set search_path = public as $$
declare m record; r record; n int := 0;
begin
  for m in update public.meetups set reminded = true where kind = 'study' and not cancelled and not reminded and starts_at between now() - interval '5 minutes' and now() + interval '10 minutes' returning * loop
    for r in select user_id from public.meetup_people where meetup_id = m.id loop
      perform public.tg_tell(r.user_id, null, 'hall', 'Study hall at ' || to_char(m.starts_at at time zone 'Asia/Kolkata', 'FMHH12:MI am') || ': ' || left(m.title, 120) || '.', 'community/hall');
      n := n + 1;
    end loop;
  end loop;
  for m in update public.study_sits set reminded = true where not cancelled and not reminded and starts_at between now() - interval '5 minutes' and now() + interval '10 minutes' returning * loop
    if not public.sit_open(m.pair_id) then continue; end if;
    for r in select user_id from public.study_sit_people where sit_id = m.id and joined_at is null and not declined loop
      perform public.tg_tell(r.user_id, null, 'pair', 'Your sitting is at ' || to_char(m.starts_at at time zone 'Asia/Kolkata', 'FMHH12:MI am') || ': ' || m.subject || ', ' || m.minutes || ' minutes. You can sit down now.', 'community/sit');
      n := n + 1;
    end loop;
  end loop;
  return n;
end $$;

do $$
declare f text;
begin
  foreach f in array array['sit_start(text, int, uuid, text, timestamptz, boolean, uuid)', 'sit_join(uuid, boolean)', 'sit_leave(uuid)', 'sit_hold(uuid, boolean)', 'sit_view(uuid)', 'sit_now()', 'sit_home()',
    'hall_sit(text, int)', 'hall_leave()', 'hall_view()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on function public.hall_reminders() from public, anon, authenticated;

-- =====================================================================================================
-- PART 42: Teaching tools: case files ROAR sends itself (2026-12-31)
--   * An activity, or a member, can also be given Contour or Review for a locked case file (.roarcase) that ROAR sends them,
--     without a stored case ("files" on tool_shares). The same opening and closing times hold.
--   * Members with neither a case nor this still can't fetch a tool. Needs PART 40. Safe to run again.
-- =====================================================================================================
alter table public.tool_shares add column if not exists files text[] not null default '{}';
alter table public.tool_shares drop constraint if exists tool_shares_files_check;
alter table public.tool_shares add constraint tool_shares_files_check check (files <@ array['contour', 'review'] and cardinality(files) <= 2);
alter table public.tool_shares drop constraint if exists tool_shares_case_ids_check;
alter table public.tool_shares add constraint tool_shares_case_ids_check check (cardinality(case_ids) <= 40 and cardinality(case_ids) + cardinality(files) >= 1);

-- A removed case leaves every share; a share with nothing left goes too
create or replace function public.tool_case_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.tool_shares where case_ids = array[old.id] and cardinality(files) = 0;
  update public.tool_shares set case_ids = array_remove(case_ids, old.id) where old.id = any (case_ids);
  return old;
end $$;

create or replace function public.tool_file_ok(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.tools_full() or (p_name in ('Contour.html', 'Review.html') and exists (select 1 from public.my_tool_shares() s
    where now() >= s.opens_at and now() < s.closes_at and (replace(lower(p_name), '.html', '') = any (s.files)
      or exists (select 1 from public.tool_cases c where c.id = any (s.case_ids) and c.tool = replace(lower(p_name), '.html', '')))))
$$;

-- What the Teaching tools page shows this person: "files" is where they may open a case file they were sent
create or replace function public.my_tools() returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'role', case when public.is_founder() then 'council' when public.tools_full() then 'faculty' else 'member' end,
    'mine', coalesce((select jsonb_agg(x order by x.closes_at) from (
        select c.id, c.title, c.tool, s.title activity, s.opens_at, s.closes_at
        from public.my_tool_shares() s join public.tool_cases c on c.id = any (s.case_ids) where s.closes_at > now()) x), '[]'),
    'files', coalesce((select jsonb_agg(x order by x.closes_at) from (
        select s.files tools, s.title activity, s.opens_at, s.closes_at
        from public.my_tool_shares() s where cardinality(s.files) > 0 and s.closes_at > now()) x), '[]'),
    'library', case when public.tools_full() then coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'title', c.title, 'tool', c.tool) order by c.title) from public.tool_cases c), '[]') else '[]' end)
  where public.can_learn()
$$;
revoke all on function public.tool_case_gone(), public.tool_file_ok(text), public.my_tools() from public, anon;
revoke all on function public.tool_case_gone() from authenticated;
grant execute on function public.tool_file_ok(text), public.my_tools() to authenticated;

drop trigger if exists audit_tool_shares on public.tool_shares;
create trigger audit_tool_shares after insert or update or delete on public.tool_shares for each row execute function public.audit_row('title,opens_at,closes_at,audience,files', 'title');

-- =====================================================================================================
-- PART 43: A member's own list for the day (2027-01-01)
--   * Members plan today or a later day on their home page: a line of text, and a time if they like.
--   * Private: each person can read and change only their own lines. Nobody else, founders included, can read them on the site.
--   * At most 40 lines a day. Lines more than 90 days old are removed when the person adds a new one. Safe to run again.
-- =====================================================================================================
create table if not exists public.day_tasks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day        date not null,
  title      text not null check (char_length(btrim(title)) between 1 and 140),
  at         time,
  done_at    timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists day_tasks_user on public.day_tasks (user_id, day);
alter table public.day_tasks enable row level security;
revoke all on public.day_tasks from anon, authenticated;
grant select, delete on public.day_tasks to authenticated;
grant insert (day, title, at, done_at), update (day, title, at, done_at) on public.day_tasks to authenticated;
drop policy if exists day_tasks_own on public.day_tasks;
create policy day_tasks_own on public.day_tasks for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and (select public.can_learn()));

create or replace function public.day_tasks_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Asia/Kolkata')::date;
begin
  if tg_op = 'INSERT' or new.day is distinct from old.day then
    if new.day < today - 1 or new.day > today + 366 then raise exception 'Choose a day from today to a year from now.'; end if;
    if (select count(*) from public.day_tasks where user_id = new.user_id and day = new.day) >= 40 then raise exception 'That day already has 40 items.'; end if;
  end if;
  if tg_op = 'INSERT' then delete from public.day_tasks where user_id = new.user_id and day < today - 90; end if;
  return new;
end $$;
revoke all on function public.day_tasks_guard() from public, anon, authenticated;
drop trigger if exists day_tasks_guard on public.day_tasks;
create trigger day_tasks_guard before insert or update on public.day_tasks for each row execute function public.day_tasks_guard();

-- =====================================================================
-- PART 44: The cover at the top of a member's profile (2027-01-01)
--   * Empty: drawn from the username, as before. 'plan:<colour>:<shape>': a drawing the member chose.
--   * Otherwise a photo in the member's own folder of the private 'community' bucket, which only members can open.
--   * cover_y is how far down the photo the cover sits (0 top, 100 bottom).
--   * Nobody can point their cover at somebody else's file. Needs PART 12. Safe to run again.
-- =====================================================================
alter table public.profiles add column if not exists cover   text;
alter table public.profiles add column if not exists cover_y smallint not null default 50;
alter table public.profiles drop constraint if exists profiles_cover_ok;
alter table public.profiles add constraint profiles_cover_ok check (
  cover_y between 0 and 100
  and (cover is null or cover ~ '^plan:[0-6]:[0-5]$' or cover ~ ('^' || id::text || '/cover-[A-Za-z0-9-]{6,60}\.jpg$')));
