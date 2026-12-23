-- FORM 기기 간 동기화용 표. Supabase 대시보드의 SQL Editor에서 한 번 실행합니다.
-- 사용자마다 한 줄에 운동 기록·즐겨찾기·루틴을 JSON으로 저장하고, 본인 줄만 읽고 쓸 수 있습니다.
create table if not exists public.form_sync (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.form_sync enable row level security;

drop policy if exists "form_sync select own" on public.form_sync;
create policy "form_sync select own" on public.form_sync
  for select using (auth.uid() = user_id);

drop policy if exists "form_sync insert own" on public.form_sync;
create policy "form_sync insert own" on public.form_sync
  for insert with check (auth.uid() = user_id);

drop policy if exists "form_sync update own" on public.form_sync;
create policy "form_sync update own" on public.form_sync
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
