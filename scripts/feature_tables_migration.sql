-- Run once in Supabase SQL Editor for existing projects.
-- Safe to rerun: tables are created if missing and policies are replaced.

create table if not exists category_budgets (
  id uuid default gen_random_uuid() primary key,
  user_id text not null references users(clerk_id) on delete cascade,
  category text not null,
  amount numeric not null check (amount > 0),
  alerted_month text,
  alerted_threshold numeric,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  unique (user_id, category)
);

alter table category_budgets enable row level security;
drop policy if exists "Users can manage own category budgets" on category_budgets;
create policy "Users can manage own category budgets"
on category_budgets for all
using (user_id = auth.jwt()->>'sub')
with check (user_id = auth.jwt()->>'sub');

create table if not exists savings_goals (
  id uuid default gen_random_uuid() primary key,
  user_id text not null references users(clerk_id) on delete cascade,
  name text not null,
  target_amount numeric not null check (target_amount > 0),
  saved_amount numeric not null default 0 check (saved_amount >= 0),
  deadline date not null,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

alter table savings_goals enable row level security;
drop policy if exists "Users can manage own savings goals" on savings_goals;
create policy "Users can manage own savings goals"
on savings_goals for all
using (user_id = auth.jwt()->>'sub')
with check (user_id = auth.jwt()->>'sub');

notify pgrst, 'reload schema';
