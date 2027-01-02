-- Menu days, dishes, orders and order items.
-- Mirrors the types in src/lib/mock-store.ts. Only the server (service role key)
-- reads or writes these tables, so RLS is on with no policies.

-- One row per date that has a menu.
create table if not exists public.menu_days (
  date        date primary key,
  delivered   boolean not null default false,
  -- Random string for the customer link (/order/<link_token>) instead of the raw date.
  link_token  text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at  timestamptz not null default now()
);

create table if not exists public.dishes (
  id          uuid primary key default gen_random_uuid(),
  date        date not null references public.menu_days(date) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  price       numeric(10,2) not null check (price >= 0),
  -- null = no limit
  max_qty     integer check (max_qty is null or max_qty > 0),
  created_at  timestamptz not null default now()
);
create index if not exists dishes_date_idx on public.dishes(date);

-- One order per customer per day.
create table if not exists public.orders (
  id           uuid primary key default gen_random_uuid(),
  date         date not null references public.menu_days(date) on delete cascade,
  customer_id  text not null references public.users(facebook_id),
  note         text not null default '',
  status       text not null default 'not_yet'
               check (status in ('not_yet', 'packed', 'needs_repack')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (date, customer_id)
);
create index if not exists orders_date_idx on public.orders(date);

create table if not exists public.order_items (
  order_id  uuid not null references public.orders(id) on delete cascade,
  -- restrict: a dish that has been ordered can't be deleted
  dish_id   uuid not null references public.dishes(id) on delete restrict,
  qty       integer not null check (qty > 0),
  primary key (order_id, dish_id)
);
create index if not exists order_items_dish_idx on public.order_items(dish_id);

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists orders_set_updated_at on public.orders;
create trigger orders_set_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

alter table public.menu_days   enable row level security;
alter table public.dishes      enable row level security;
alter table public.orders      enable row level security;
alter table public.order_items enable row level security;
