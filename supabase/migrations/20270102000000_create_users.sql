-- Run this once in the Supabase SQL editor.
create table if not exists public.users (
  facebook_id text primary key,
  name        text,
  role        text not null default 'customer' check (role in ('staff', 'customer')),
  created_at  timestamptz not null default now(),
  last_login  timestamptz not null default now()
);

-- Only the server (service role key) touches this table; block all browser access.
alter table public.users enable row level security;

-- Make yourself the first staff member (replace with your Facebook ID):
-- update public.users set role = 'staff' where facebook_id = '1234567890';
