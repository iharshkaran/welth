-- Recurring subscription commitments are stored separately from actual transactions.
create table if not exists subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references users(clerk_id) on delete cascade,
  name text not null,
  amount numeric not null check (amount > 0),
  billing_cycle text not null check (billing_cycle in ('weekly', 'monthly', 'quarterly', 'yearly')),
  next_billing_date date not null,
  status text not null default 'active' check (status in ('active', 'trial', 'paused', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscriptions_user_due_date_idx
  on subscriptions (user_id, next_billing_date);

alter table subscriptions enable row level security;

drop policy if exists "Users can manage own subscriptions" on subscriptions;
create policy "Users can manage own subscriptions"
on subscriptions for all
using (user_id = auth.jwt()->>'sub')
with check (user_id = auth.jwt()->>'sub');
