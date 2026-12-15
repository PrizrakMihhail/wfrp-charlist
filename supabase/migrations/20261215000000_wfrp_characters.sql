begin;

create table public.wfrp_characters (
  owner_id uuid not null references auth.users(id) on delete cascade,
  id uuid not null,
  sheet jsonb not null,
  revision uuid not null default gen_random_uuid(),
  primary key (owner_id, id),
  constraint wfrp_character_shape check (
    jsonb_typeof(sheet) = 'object'
    and sheet ?& array['id', 'name', 'updatedAt']
    and jsonb_typeof(sheet->'id') = 'string'
    and lower(sheet->>'id') = id::text
    and jsonb_typeof(sheet->'name') = 'string'
    and jsonb_typeof(sheet->'updatedAt') = 'string'
    and octet_length(sheet::text) <= 2097152
  )
);

alter table public.wfrp_characters enable row level security;
revoke all on public.wfrp_characters from public, anon, authenticated;
grant select, delete, insert (owner_id, id, sheet), update (sheet)
  on public.wfrp_characters to authenticated;

create policy "Players manage their own WFRP characters"
on public.wfrp_characters for all to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

-- Each successful edit invalidates old copies, even if client clocks disagree.
create function public.wfrp_change_revision()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.revision := gen_random_uuid();
  return new;
end;
$$;
revoke all on function public.wfrp_change_revision() from public, anon, authenticated;
create trigger wfrp_change_revision before update on public.wfrp_characters
for each row execute function public.wfrp_change_revision();

commit;
