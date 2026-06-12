-- LastMile / SchemeSakhi -- initial schema
-- migration: 0001
-- forward-only. Never edit; add 0002+ to change.

create extension if not exists "pgcrypto";

-- ---------- enums ----------

do $$ begin
  create type lang_code as enum (
    'en','hi','bn','mr','te','ta','gu','ur','kn','or',
    'pa','ml','as','mai','sat','ks','ne','sd','kok','doi',
    'mni','sa'
  );
exception when duplicate_object then null; end $$;

do $$ begin create type channel as enum ('whatsapp','ivr');
  exception when duplicate_object then null; end $$;
do $$ begin create type msg_direction as enum ('in','out');
  exception when duplicate_object then null; end $$;
do $$ begin create type msg_modality as enum ('text','voice','button','list','document');
  exception when duplicate_object then null; end $$;
do $$ begin create type scheme_scope as enum ('central','state');
  exception when duplicate_object then null; end $$;
do $$ begin create type benefit_kind as enum ('annual_dbt','one_time','in_kind','insurance');
  exception when duplicate_object then null; end $$;
do $$ begin create type application_status as enum ('drafted','submitted','in_progress','delivered','rejected');
  exception when duplicate_object then null; end $$;
do $$ begin create type grievance_type as enum ('rti','cpgrams');
  exception when duplicate_object then null; end $$;
do $$ begin create type operator_role as enum ('asha','vle','admin');
  exception when duplicate_object then null; end $$;
do $$ begin create type audit_actor as enum ('user','operator','system');
  exception when duplicate_object then null; end $$;

-- ---------- core tables ----------

create table if not exists "user" (
  id            uuid primary key default gen_random_uuid(),
  wa_phone_hash text unique,
  language      lang_code not null default 'en',
  state         text,
  district      text,
  consent_id    uuid,
  created_at    timestamptz not null default now(),
  deleted_at    timestamptz
);

create table if not exists conversation (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references "user"(id) on delete cascade,
  channel      channel not null,
  started_at   timestamptz not null default now(),
  ended_at     timestamptz,
  last_msg_at  timestamptz not null default now()
);
create index if not exists idx_conv_user on conversation(user_id);

create table if not exists message (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references conversation(id) on delete cascade,
  direction       msg_direction not null,
  modality        msg_modality not null,
  lang            lang_code not null,
  raw_text        text,
  raw_audio_url   text,
  translated_en   text,
  created_at      timestamptz not null default now()
);
create index if not exists idx_msg_conv on message(conversation_id, created_at);

create table if not exists eligibility_profile (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid unique not null references "user"(id) on delete cascade,
  age             int,
  age_band        text check (age_band in ('<18','18-29','30-44','45-59','60+')),
  gender          text check (gender in ('f','m','other','na')),
  state           text,
  district        text,
  income_band     text check (income_band in ('bpl','<3L','3-8L','>8L','na')),
  caste_cat       text check (caste_cat in ('gen','obc','sc','st','na')),
  occupation      text,
  marital         text,
  kids_count      int default 0,
  land_acre       numeric default 0,
  land_band       text,
  habitation      text,
  secc_2011_listed boolean,
  household_status text,
  updated_at      timestamptz not null default now()
);

create table if not exists scheme (
  id                 uuid primary key default gen_random_uuid(),
  slug               text unique not null,
  scope              scheme_scope not null,
  state_code         text,
  title_en           text not null,
  title_local        jsonb not null default '{}'::jsonb,
  ministry           text not null,
  benefit_amount_inr int not null,
  benefit_kind       benefit_kind not null,
  benefit_description_en text,
  criteria_json      jsonb not null,
  docs_required      text[] not null default '{}',
  application_url    text not null,
  form_template_url  text,
  source_url         text not null,
  next_action_en     text,
  last_verified_at   date not null,
  is_active          boolean not null default true,
  created_at         timestamptz not null default now()
);
create index if not exists idx_scheme_state_scope on scheme(state_code, scope);

create table if not exists match (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references "user"(id) on delete cascade,
  scheme_id     uuid not null references scheme(id) on delete cascade,
  score         numeric not null,
  projected_inr int not null,
  reasons       text[] not null default '{}',
  ranked_at     timestamptz not null default now()
);
create index if not exists idx_match_user on match(user_id, ranked_at desc);

create table if not exists application (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references "user"(id) on delete cascade,
  scheme_id      uuid not null references scheme(id) on delete cascade,
  status         application_status not null default 'drafted',
  filled_pdf_url text,
  csc_id         uuid,
  created_at     timestamptz not null default now()
);
create index if not exists idx_app_user on application(user_id);

create table if not exists delivery (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references application(id) on delete cascade,
  status         text not null,
  evidence_url   text,
  confirmed_at   timestamptz
);
create index if not exists idx_delivery_app on delivery(application_id);

create table if not exists grievance (
  id             uuid primary key default gen_random_uuid(),
  application_id uuid not null references application(id) on delete cascade,
  type           grievance_type not null,
  draft_text     text not null,
  filed_at       timestamptz,
  reference_no   text
);

create table if not exists csc (
  id        uuid primary key default gen_random_uuid(),
  csc_code  text unique not null,
  name      text not null,
  lat       double precision not null,
  lng       double precision not null,
  district  text not null,
  state     text not null,
  pincode   text not null,
  vle_phone text
);
create index if not exists idx_csc_state_district on csc(state, district);
-- PostGIS index added in 0002 (extension activation requires service-role).

create table if not exists operator (
  id       uuid primary key default gen_random_uuid(),
  name     text not null,
  role     operator_role not null,
  state    text,
  district text,
  email    text unique not null,
  auth_uid uuid not null,
  created_at timestamptz not null default now()
);

create table if not exists consent (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references "user"(id) on delete cascade,
  purpose      text not null,
  lang         lang_code not null,
  text_shown   text not null,
  accepted_at  timestamptz not null default now(),
  revoked_at   timestamptz
);
create index if not exists idx_consent_user on consent(user_id);

create table if not exists audit_event (
  id          bigserial primary key,
  actor       audit_actor not null,
  actor_id    uuid,
  action      text not null,
  entity      text not null,
  entity_id   uuid,
  before_json jsonb,
  after_json  jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists idx_audit_entity on audit_event(entity, entity_id, created_at);

-- ---------- outbox (NFR7 durability) ----------

create table if not exists outbox (
  id          bigserial primary key,
  topic       text not null,
  payload     jsonb not null,
  attempts    int not null default 0,
  next_run_at timestamptz not null default now(),
  status      text not null default 'pending' check (status in ('pending','in_progress','done','dead')),
  created_at  timestamptz not null default now()
);
create index if not exists idx_outbox_pending on outbox(status, next_run_at) where status = 'pending';
