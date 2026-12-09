-- DIAMOND MODS PRIVATE PORTAL — Supabase setup
-- Run this in Supabase Dashboard > SQL Editor.
-- Then create a PRIVATE Storage bucket named: diamond-downloads

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('member','admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  storage_path text not null unique,
  size_bytes bigint not null default 0,
  uploaded_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.files enable row level security;

-- Create a profile row automatically for each new authenticated account.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, role)
  values (new.id, 'member')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

create or replace function public.is_portal_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, delete on public.files to authenticated;
grant execute on function public.is_portal_admin() to authenticated;

create policy "members can read own profile"
on public.profiles for select to authenticated
using (id = (select auth.uid()));

create policy "members can read file index"
on public.files for select to authenticated
using (true);

create policy "admins can add file records"
on public.files for insert to authenticated
with check (public.is_portal_admin() and uploaded_by = (select auth.uid()));

create policy "admins can delete file records"
on public.files for delete to authenticated
using (public.is_portal_admin());

-- Storage policies: members can download; only admins can upload/delete.
create policy "signed-in members can read private downloads"
on storage.objects for select to authenticated
using (bucket_id = 'diamond-downloads');

create policy "admins can upload private downloads"
on storage.objects for insert to authenticated
with check (bucket_id = 'diamond-downloads' and public.is_portal_admin());

create policy "admins can delete private downloads"
on storage.objects for delete to authenticated
using (bucket_id = 'diamond-downloads' and public.is_portal_admin());

-- IMPORTANT: after creating your first account, promote it to admin:
-- replace YOUR-LOGIN-EMAIL with the email you used to sign in.
-- Run this separately in SQL Editor:
-- update public.profiles
-- set role = 'admin'
-- where id = (select id from auth.users where email = 'beasel555@gmail.com');
