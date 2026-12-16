-- Admin panel: tasks on leads ("Tapşırıq", founders 2026-12-16).
--
-- A task is something to do on a lead at a set time, given to one founder. When it is due the admin cron
-- sends that founder a push and an e-mail (notified_at). Ticking it off sets done_at. Changing the time or
-- the assignee clears notified_at, so the reminder goes out again.
--
-- Written and read only by the admin server with the service role: RLS on, no policies, no grants.

create table if not exists public.lead_tasks (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  due_at timestamptz not null,
  assignee_id uuid not null references public.profiles on delete cascade,
  created_by uuid references public.profiles on delete set null,
  done_at timestamptz,
  done_by uuid references public.profiles on delete set null,
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lead_tasks_lead_idx on public.lead_tasks (lead_id, due_at);
create index if not exists lead_tasks_due_idx on public.lead_tasks (due_at)
  where done_at is null and notified_at is null;

alter table public.lead_tasks enable row level security;
revoke all on public.lead_tasks from anon, authenticated;

drop trigger if exists lead_tasks_touch on public.lead_tasks;
create trigger lead_tasks_touch before update on public.lead_tasks
  for each row execute function public.touch_updated_at();
