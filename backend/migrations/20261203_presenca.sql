begin;

create table public.user_presence (
  user_id uuid primary key references public.profile_roles(id) on delete cascade,
  ultimo_sinal_em timestamptz not null
);

alter table public.user_presence enable row level security;
revoke all on public.user_presence from public, anon, authenticated, service_role;
grant select on public.user_presence to service_role;

create function public.registrar_presenca() returns void
language sql security definer set search_path = '' as $$
  insert into public.user_presence (user_id, ultimo_sinal_em)
  select id, statement_timestamp()
  from public.profile_roles
  where id = (select auth.uid())
  on conflict (user_id) do update set ultimo_sinal_em = excluded.ultimo_sinal_em
  where public.user_presence.ultimo_sinal_em <= excluded.ultimo_sinal_em - interval '15 seconds';
$$;

revoke all on function public.registrar_presenca() from public, anon, authenticated, service_role;
grant execute on function public.registrar_presenca() to authenticated;

commit;
