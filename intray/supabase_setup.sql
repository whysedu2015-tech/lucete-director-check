-- 원장 In-Tray 결과 표 (Supabase › SQL Editor에 붙여 넣고 Run 한 번)
create table if not exists public.intray_results (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  campus text, director text, ctype text, years text,
  students int, teachers int, region text, version text,
  usual jsonb, chosen jsonb, reasons jsonb, predictions jsonb,
  curves jsonb, habit text, support jsonb, extra text, reflections jsonb
);
alter table public.intray_results enable row level security;

-- 원장(로그인 없음)은 제출만 할 수 있음
drop policy if exists "anyone can submit" on public.intray_results;
create policy "anyone can submit" on public.intray_results
  for insert to anon, authenticated with check (true);

-- 본사 계정으로 로그인한 경우에만 조회
drop policy if exists "hq can read" on public.intray_results;
create policy "hq can read" on public.intray_results
  for select to authenticated using (auth.jwt() ->> 'email' = 'whysedu2015@gmail.com');
