create extension if not exists pgcrypto;

create table if not exists public.wishes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  msg text not null default '',
  attendance_status text not null default 'belum_konfirmasi',
  sticker text,
  created_at timestamptz not null default now()
);

alter table public.wishes
  add column if not exists attendance_status text not null default 'belum_konfirmasi';

alter table public.wishes
  add column if not exists sticker text;

update public.wishes
set attendance_status = 'belum_konfirmasi'
where attendance_status is null;

create index if not exists wishes_created_at_idx
  on public.wishes (created_at desc);

alter table public.wishes enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'wishes'
      and policyname = 'Allow public read wishes'
  ) then
    create policy "Allow public read wishes"
      on public.wishes
      for select
      to anon, authenticated
      using (true);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'wishes'
      and policyname = 'Allow public insert wishes'
  ) then
    create policy "Allow public insert wishes"
      on public.wishes
      for insert
      to anon, authenticated
      with check (
        attendance_status in ('hadir', 'masih_diusahakan', 'berhalangan', 'belum_konfirmasi')
        and char_length(trim(name)) > 0
        and char_length(trim(msg)) > 0
        and char_length(trim(coalesce(sticker, ''))) > 0
      );
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'wishes_attendance_status_check'
  ) then
    alter table public.wishes
      add constraint wishes_attendance_status_check
      check (attendance_status in ('hadir', 'masih_diusahakan', 'berhalangan', 'belum_konfirmasi'));
  end if;
end
$$;
