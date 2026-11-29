begin;

alter table public.workers
  add column service_neighborhoods text[] not null default '{}',
  add column profile_revision integer not null default 0;

create table public.worker_form_drafts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  step integer not null check (step between 2 and 5),
  form_values jsonb not null check (jsonb_typeof(form_values) = 'object'),
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days')
);
create index worker_form_drafts_expiry_idx on public.worker_form_drafts (expires_at);
alter table public.worker_form_drafts enable row level security;

create table public.worker_media (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('avatar', 'portfolio')),
  description text not null check (length(description) between 2 and 180),
  status text not null default 'pending' check (status in ('pending', 'ready', 'published', 'discarded')),
  size_bytes integer check (size_bytes between 1 and 2097152),
  staging_pruned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index worker_media_owner_idx on public.worker_media (user_id, created_at desc);
create index worker_media_cleanup_idx on public.worker_media (status, updated_at);
alter table public.worker_media enable row level security;

revoke all on table public.worker_form_drafts, public.worker_media from public, anon, authenticated;
grant select, insert, update, delete on table public.worker_form_drafts, public.worker_media to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bicocerto-worker-media', 'bicocerto-worker-media', false, 2097152, array['image/jpeg','image/png']);

-- Shared by both profile tables, including requests from older clients.
create function public.enforce_single_profile() returns trigger
language plpgsql set search_path = pg_catalog, public as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.id::text, 0));
  if (tg_table_name = 'workers' and exists (select 1 from public.contractors where id = new.id))
    or (tg_table_name = 'contractors' and exists (select 1 from public.workers where id = new.id)) then
    raise unique_violation using message = 'profile already exists';
  end if;
  return new;
end;
$$;

create trigger workers_single_profile before insert on public.workers
for each row execute function public.enforce_single_profile();
create trigger contractors_single_profile before insert on public.contractors
for each row execute function public.enforce_single_profile();

create function public.advance_worker_revision() returns trigger
language plpgsql set search_path = pg_catalog, public as $$
begin
  -- The public WhatsApp preference is saved independently of the form.
  if (new.nome, new.telefone, new.cidade, new.categorias, new.bio, new.service_neighborhoods)
    is distinct from (old.nome, old.telefone, old.cidade, old.categorias, old.bio, old.service_neighborhoods) then
    new.profile_revision := old.profile_revision + 1;
  end if;
  return new;
end;
$$;

create trigger workers_profile_revision before update on public.workers
for each row execute function public.advance_worker_revision();

create function public.save_worker_form_draft(
  owner_id uuid, draft_step integer, draft_values jsonb, expected_version integer
) returns jsonb language plpgsql set search_path = pg_catalog, public as $$
declare saved public.worker_form_drafts%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  if exists (select 1 from public.contractors where id = owner_id) then
    return jsonb_build_object('status', 'forbidden');
  end if;

  delete from public.worker_form_drafts where user_id = owner_id and expires_at <= now();
  select * into saved from public.worker_form_drafts where user_id = owner_id for update;
  if saved.version is distinct from expected_version then
    return jsonb_build_object('status', 'conflict');
  end if;

  if saved.version is null then
    insert into public.worker_form_drafts (user_id, step, form_values)
      values (owner_id, draft_step, draft_values) returning * into saved;
  else
    update public.worker_form_drafts
      set step = draft_step, form_values = draft_values, version = version + 1,
          updated_at = now(), expires_at = now() + interval '7 days'
      where user_id = owner_id returning * into saved;
  end if;
  return jsonb_build_object('status', 'saved', 'draft', to_jsonb(saved) - 'user_id');
end;
$$;

create function public.reserve_worker_media(owner_id uuid, asset_kind text, asset_description text)
returns jsonb language plpgsql set search_path = pg_catalog, public as $$
declare asset_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  if exists (select 1 from public.contractors where id = owner_id) then
    return jsonb_build_object('status', 'forbidden');
  end if;
  if (select count(*) from public.worker_media
      where user_id = owner_id and created_at > now() - interval '1 hour') >= 15
    or (select count(*) from public.worker_media
      where user_id = owner_id and status in ('pending', 'ready')) >= 10 then
    return jsonb_build_object('status', 'limited');
  end if;
  insert into public.worker_media (user_id, kind, description)
    values (owner_id, asset_kind, asset_description) returning id into asset_id;
  return jsonb_build_object('status', 'reserved', 'id', asset_id);
end;
$$;

create function public.commit_worker_form(
  owner_id uuid, owner_email text, editing boolean, draft_version integer,
  expected_revision integer, profile_values jsonb, selected_media uuid[]
) returns jsonb language plpgsql set search_path = pg_catalog, public as $$
declare
  worker public.workers%rowtype;
  matching_media integer;
  avatars integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  select * into worker from public.workers where id = owner_id for update;
  if editing and worker.id is null then return jsonb_build_object('status', 'forbidden'); end if;
  if not editing and (worker.id is not null or exists (select 1 from public.contractors where id = owner_id)) then
    return jsonb_build_object('status', 'profile_exists');
  end if;
  if (editing and worker.profile_revision is distinct from expected_revision)
    or not exists (select 1 from public.worker_form_drafts
      where user_id = owner_id and version = draft_version and expires_at > now() for update) then
    return jsonb_build_object('status', 'conflict');
  end if;

  select count(*), count(*) filter (where kind = 'avatar') into matching_media, avatars
    from (select kind from public.worker_media
      where user_id = owner_id and id = any(selected_media) and status in ('ready', 'published') for update) owned;
  if matching_media <> cardinality(selected_media) or avatars > 1 or matching_media - avatars > 4 then
    return jsonb_build_object('status', 'invalid_media');
  end if;

  if editing then
    update public.workers set
      nome = profile_values->>'nome', telefone = profile_values->>'telefone',
      cidade = profile_values->>'cidade', bio = profile_values->>'bio',
      categorias = array(select jsonb_array_elements_text(profile_values->'categorias')),
      service_neighborhoods = array(select jsonb_array_elements_text(profile_values->'service_neighborhoods')),
      profile_revision = profile_revision + 1
      where id = owner_id returning * into worker;
  else
    insert into public.workers (id, email, nome, telefone, cidade, bio, categorias, service_neighborhoods)
      values (owner_id, owner_email, profile_values->>'nome', profile_values->>'telefone',
        profile_values->>'cidade', profile_values->>'bio',
        array(select jsonb_array_elements_text(profile_values->'categorias')),
        array(select jsonb_array_elements_text(profile_values->'service_neighborhoods')))
      returning * into worker;
  end if;

  update public.worker_media set status = 'discarded', updated_at = now()
    where user_id = owner_id and status = 'published' and not (id = any(selected_media));
  update public.worker_media set status = 'published', updated_at = now()
    where user_id = owner_id and id = any(selected_media) and status = 'ready';
  delete from public.worker_form_drafts where user_id = owner_id;
  return jsonb_build_object('status', 'saved', 'profile', to_jsonb(worker));
end;
$$;

revoke all on function public.enforce_single_profile() from public, anon, authenticated;
revoke all on function public.advance_worker_revision() from public, anon, authenticated;
revoke all on function public.save_worker_form_draft(uuid, integer, jsonb, integer) from public, anon, authenticated;
revoke all on function public.reserve_worker_media(uuid, text, text) from public, anon, authenticated;
revoke all on function public.commit_worker_form(uuid, text, boolean, integer, integer, jsonb, uuid[]) from public, anon, authenticated;
grant execute on function public.save_worker_form_draft(uuid, integer, jsonb, integer) to service_role;
grant execute on function public.reserve_worker_media(uuid, text, text) to service_role;
grant execute on function public.commit_worker_form(uuid, text, boolean, integer, integer, jsonb, uuid[]) to service_role;

create function public.prepare_worker_form_cleanup(batch_size integer default 100)
returns table (asset_id uuid, remove_photo boolean)
language plpgsql set search_path = pg_catalog, public as $$
declare candidate record;
begin
  for candidate in
    select m.id, m.user_id from public.worker_media m
      where m.created_at < now() - interval '3 hours'
        and (m.staging_pruned_at is null or m.status in ('discarded', 'pending')
          or (m.status = 'ready' and m.updated_at < now() - interval '7 days'
            and not exists (select 1 from public.worker_form_drafts d
              where d.user_id = m.user_id and d.expires_at > now() and d.form_values->'media_ids' @> jsonb_build_array(m.id::text))))
      order by m.user_id, m.id limit least(greatest(batch_size, 1), 250)
  loop
    perform pg_advisory_xact_lock(hashtextextended(candidate.user_id::text, 0));
    update public.worker_media m set status = 'discarded', updated_at = now()
      where m.id = candidate.id and (
        m.status = 'pending'
        or (m.status = 'ready' and m.updated_at < now() - interval '7 days'
          and not exists (select 1 from public.worker_form_drafts d
            where d.user_id = m.user_id and d.expires_at > now() and d.form_values->'media_ids' @> jsonb_build_array(m.id::text)))
      );
    return query select m.id, m.status = 'discarded' from public.worker_media m
      where m.id = candidate.id and (m.staging_pruned_at is null or m.status = 'discarded');
  end loop;
  delete from public.worker_form_drafts where expires_at <= now();
end;
$$;

revoke all on function public.prepare_worker_form_cleanup(integer) from public, anon, authenticated;
grant execute on function public.prepare_worker_form_cleanup(integer) to service_role;

commit;
