begin;

alter table public.service_requests
  add column request_kind text not null default 'direct' check (request_kind in ('direct', 'open')),
  add column client_draft_id uuid,
  add column titulo text,
  add column cidade text,
  add column bairro text,
  add column urgencia text check (urgencia in ('hoje', 'proximos_dias', 'pode_esperar')),
  add column prazo date,
  add column orcamento_min_centavos integer check (orcamento_min_centavos between 0 and 100000000),
  add column orcamento_max_centavos integer check (orcamento_max_centavos between 0 and 100000000),
  add column horarios text[] not null default '{}',
  add column publicado_em timestamptz,
  add column revision integer not null default 0,
  add unique (contratante_id, client_draft_id),
  drop constraint service_requests_status_check,
  add constraint service_requests_kind_status_check check (
    (request_kind = 'direct' and status in ('pendente','aceito','recusado','em_andamento','concluido','cancelado'))
    or (request_kind = 'open' and status in ('rascunho','aberto','aceito','em_andamento','concluido','cancelado'))
  ),
  add constraint service_requests_open_fields_check check (
    request_kind = 'direct' or (
      client_draft_id is not null and cidade is not null and
      horarios <@ array['manha','tarde','noite','combinar'] and
      (status in ('rascunho','cancelado') or (
        titulo is not null and length(titulo) between 3 and 80 and
        bairro is not null and urgencia is not null and length(descricao) between 10 and 1000 and
        cardinality(horarios) > 0 and publicado_em is not null and (
          (orcamento_min_centavos is null and orcamento_max_centavos is null)
          or (orcamento_min_centavos is not null and orcamento_max_centavos >= orcamento_min_centavos
            and orcamento_max_centavos is not null)
        )
      ))
    )
  );

create index service_requests_open_feed_idx on public.service_requests (cidade, categoria, publicado_em desc, id desc)
  where request_kind = 'open' and status = 'aberto';
create index service_requests_open_area_idx on public.service_requests (cidade, bairro, publicado_em desc, id desc)
  where request_kind = 'open' and status = 'aberto';
create index service_requests_open_author_idx on public.service_requests (contratante_id, criado_em desc, id desc)
  where request_kind = 'open';
create index service_requests_open_worker_idx on public.service_requests (trabalhador_id, atualizado_em desc, id desc)
  where request_kind = 'open' and trabalhador_id is not null;
create index service_requests_legacy_author_idx on public.service_requests (contratante_id, criado_em desc)
  where request_kind = 'direct';
create index service_requests_legacy_worker_idx on public.service_requests (trabalhador_id, criado_em desc)
  where request_kind = 'direct';

create table public.service_request_proposals (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  worker_id uuid not null references public.workers (id) on delete cascade,
  note text check (length(note) <= 500),
  request_revision integer not null,
  state text not null default 'pending' check (state in ('pending','accepted','declined')),
  submitted_at timestamptz not null default now(),
  unique (request_id, worker_id)
);
create index service_request_proposals_worker_idx on public.service_request_proposals (worker_id, submitted_at desc, id desc);
create unique index service_request_proposals_single_accept_idx on public.service_request_proposals (request_id)
  where state = 'accepted';

create table public.service_request_contact (
  request_id uuid primary key references public.service_requests (id) on delete cascade,
  exact_address text check (length(exact_address) between 8 and 240),
  shared_phone text check (length(shared_phone) <= 24),
  shared_at timestamptz not null default now(),
  check (exact_address is not null or shared_phone is not null)
);

create table public.service_request_media (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  uploader_id uuid not null references public.contractors (id) on delete cascade,
  description text check (length(description) <= 180),
  state text not null default 'pending' check (state in ('pending','ready','discarded')),
  size_bytes integer check (size_bytes between 1 and 2097152),
  staging_pruned_at timestamptz,
  created_at timestamptz not null default now()
);
create index service_request_media_owner_idx on public.service_request_media (request_id, state, created_at);

create table public.service_request_reports (
  request_id uuid not null references public.service_requests (id) on delete cascade,
  reporter_id uuid not null references public.workers (id) on delete cascade,
  reason text not null check (reason in ('dados_pessoais','conteudo_inadequado','spam','outro')),
  note text check (length(note) <= 300),
  state text not null default 'pending' check (state in ('pending','reviewed')),
  created_at timestamptz not null default now(),
  primary key (request_id, reporter_id)
);
create index service_request_reports_queue_idx on public.service_request_reports (created_at) where state = 'pending';

create table public.service_post_rate_limits (
  actor_id uuid not null references auth.users (id) on delete cascade,
  action text not null,
  window_start timestamptz not null,
  attempts integer not null default 1,
  primary key (actor_id, action, window_start)
);
create index service_post_rate_limits_expiry_idx on public.service_post_rate_limits (window_start);

alter table public.service_request_proposals enable row level security;
alter table public.service_request_contact enable row level security;
alter table public.service_request_media enable row level security;
alter table public.service_request_reports enable row level security;
alter table public.service_post_rate_limits enable row level security;

revoke all on table public.service_request_proposals, public.service_request_contact,
  public.service_request_media, public.service_request_reports, public.service_post_rate_limits
  from public, anon, authenticated;
grant select, insert, update, delete on table public.service_request_proposals, public.service_request_contact,
  public.service_request_media, public.service_request_reports, public.service_post_rate_limits
  to service_role;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('bicocerto-service-post-media', 'bicocerto-service-post-media', false, 2097152, array['image/jpeg','image/png']);

create function public.worker_matches_service_post(actor uuid, category text, area text, city text)
returns boolean language sql stable set search_path = pg_catalog, public as $$
  select exists (select 1 from public.workers w where w.id = actor and category = any(w.categorias)
    and city = 'Morro Agudo - SP' and regexp_replace(lower(w.cidade), '[^a-z]', '', 'g') in ('morroagudo','morroagudosp')
    and (cardinality(w.service_neighborhoods) = 0 or area = any(w.service_neighborhoods)));
$$;

create function public.consume_service_post_action(actor uuid, action_key text, period text, action_limit integer)
returns boolean language plpgsql set search_path = pg_catalog, public as $$
declare accepted integer;
begin
  insert into public.service_post_rate_limits (actor_id, action, window_start)
    values (actor, action_key, date_trunc(period, now()))
    on conflict (actor_id, action, window_start) do update
      set attempts = service_post_rate_limits.attempts + 1
      where service_post_rate_limits.attempts < action_limit
    returning attempts into accepted;
  return accepted is not null;
end;
$$;

create function public.create_service_post_draft(actor uuid, draft_key uuid, category text, subcategory text, title text)
returns jsonb language plpgsql set search_path = pg_catalog, public as $$
declare post public.service_requests%rowtype;
begin
  if not exists (select 1 from public.contractors where id = actor) then return jsonb_build_object('result','forbidden'); end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 0));
  select * into post from public.service_requests where contratante_id = actor and client_draft_id = draft_key;
  if post.id is not null then return jsonb_build_object('result','saved','post',to_jsonb(post)); end if;
  if not public.consume_service_post_action(actor, 'draft', 'hour', 30) then return jsonb_build_object('result','limited'); end if;
  insert into public.service_requests (contratante_id, request_kind, client_draft_id, status, categoria, subcategoria, titulo, cidade, descricao)
    values (actor, 'open', draft_key, 'rascunho', category, subcategory, title, 'Morro Agudo - SP', '')
    returning * into post;
  return jsonb_build_object('result','created','post',to_jsonb(post));
end;
$$;

create function public.change_service_post(actor uuid, post_id uuid, expected_revision integer, operation text, fields jsonb)
returns jsonb language plpgsql set search_path = pg_catalog, public as $$
declare post public.service_requests%rowtype;
declare next_status text;
begin
  select * into post from public.service_requests where id = post_id and request_kind = 'open' for update;
  if post.id is null then return jsonb_build_object('result','missing'); end if;
  if operation in ('save','publish','cancel') then
    if post.contratante_id <> actor then return jsonb_build_object('result','forbidden'); end if;
  elsif operation in ('start','finish') then
    if post.trabalhador_id is distinct from actor then return jsonb_build_object('result','forbidden'); end if;
  else return jsonb_build_object('result','conflict');
  end if;

  if operation = 'publish' and post.status = 'aberto' and post.revision = expected_revision + 1 then
    return jsonb_build_object('result','saved','post',to_jsonb(post));
  end if;
  if operation = 'save' and post.status in ('rascunho','aberto') and fields <@ to_jsonb(post) then
    return jsonb_build_object('result','saved','post',to_jsonb(post));
  end if;
  if post.revision <> expected_revision then return jsonb_build_object('result','conflict'); end if;

  if operation = 'save' and post.status in ('rascunho','aberto') then
    update public.service_requests set
      categoria = fields->>'categoria', subcategoria = fields->>'subcategoria',
      titulo = fields->>'titulo', bairro = fields->>'bairro', descricao = fields->>'descricao',
      urgencia = fields->>'urgencia', prazo = (fields->>'prazo')::date,
      orcamento_min_centavos = (fields->>'orcamento_min_centavos')::integer,
      orcamento_max_centavos = (fields->>'orcamento_max_centavos')::integer,
      horarios = array(select jsonb_array_elements_text(fields->'horarios')),
      revision = revision + 1, atualizado_em = now()
      where id = post.id returning * into post;
  else
    next_status := case
      when operation = 'publish' and post.status = 'rascunho' then 'aberto'
      when operation = 'cancel' and post.status in ('rascunho','aberto','aceito') then 'cancelado'
      when operation = 'start' and post.status = 'aceito' then 'em_andamento'
      when operation = 'finish' and post.status = 'em_andamento' then 'concluido'
      else null end;
    if next_status is null then return jsonb_build_object('result','conflict'); end if;
    if operation = 'publish' and not public.consume_service_post_action(actor, 'publish', 'hour', 10) then
      return jsonb_build_object('result','limited');
    end if;
    update public.service_requests set status = next_status, revision = revision + 1, atualizado_em = now(),
      publicado_em = case when operation = 'publish' then now() else publicado_em end
      where id = post.id returning * into post;
    if next_status = 'cancelado' then
      update public.service_request_proposals set state = 'declined' where request_id = post.id and state = 'pending';
      delete from public.service_request_contact where request_id = post.id;
    end if;
  end if;
  return jsonb_build_object('result','saved','post',to_jsonb(post));
end;
$$;

create function public.send_service_post_proposal(actor uuid, post_id uuid, expected_revision integer, message text)
returns jsonb language plpgsql set search_path = pg_catalog, public as $$
declare post public.service_requests%rowtype;
declare proposal public.service_request_proposals%rowtype;
begin
  select * into post from public.service_requests where id = post_id and request_kind = 'open' for update;
  if post.id is null then return jsonb_build_object('result','missing'); end if;
  if post.status <> 'aberto' or post.revision <> expected_revision then return jsonb_build_object('result','conflict'); end if;
  if not public.worker_matches_service_post(actor, post.categoria, post.bairro, post.cidade) then
    return jsonb_build_object('result','forbidden');
  end if;
  select * into proposal from public.service_request_proposals where request_id = post.id and worker_id = actor;
  if proposal.request_revision = post.revision and proposal.note is not distinct from message then
    return jsonb_build_object('result','saved','proposal',to_jsonb(proposal));
  end if;
  if not public.consume_service_post_action(actor, 'proposal', 'hour', 20) then return jsonb_build_object('result','limited'); end if;
  insert into public.service_request_proposals (request_id, worker_id, note, request_revision)
    values (post.id, actor, message, post.revision) on conflict (request_id, worker_id)
    do update set note = excluded.note, request_revision = excluded.request_revision, state = 'pending', submitted_at = now()
    returning * into proposal;
  return jsonb_build_object('result','saved','proposal',to_jsonb(proposal));
end;
$$;

create function public.accept_service_post_proposal(actor uuid, post_id uuid, proposal_id uuid, expected_revision integer)
returns jsonb language plpgsql set search_path = pg_catalog, public as $$
declare post public.service_requests%rowtype;
declare proposal public.service_request_proposals%rowtype;
begin
  select * into post from public.service_requests where id = post_id and request_kind = 'open' for update;
  if post.id is null then return jsonb_build_object('result','missing'); end if;
  if post.contratante_id <> actor then return jsonb_build_object('result','forbidden'); end if;
  select * into proposal from public.service_request_proposals where id = proposal_id and request_id = post.id;
  if proposal.id is null then return jsonb_build_object('result','missing'); end if;
  if post.status = 'aceito' and proposal.state = 'accepted' and post.trabalhador_id = proposal.worker_id then
    return jsonb_build_object('result','saved','post',to_jsonb(post));
  end if;
  if post.status <> 'aberto' or post.revision <> expected_revision or proposal.request_revision <> post.revision
    or proposal.state <> 'pending' or not public.worker_matches_service_post(proposal.worker_id, post.categoria, post.bairro, post.cidade)
    then return jsonb_build_object('result','conflict'); end if;

  update public.service_request_proposals set state = case when id = proposal.id then 'accepted' else 'declined' end
    where request_id = post.id;
  update public.service_requests set trabalhador_id = proposal.worker_id, status = 'aceito', revision = revision + 1,
    atualizado_em = now() where id = post.id returning * into post;
  return jsonb_build_object('result','saved','post',to_jsonb(post));
end;
$$;

create function public.service_post_contact(actor uuid, post_id uuid, operation text, address text, phone text)
returns jsonb language plpgsql set search_path = pg_catalog, public as $$
declare post public.service_requests%rowtype;
declare contact public.service_request_contact%rowtype;
begin
  select * into post from public.service_requests where id = post_id and request_kind = 'open' for update;
  if post.id is null then return jsonb_build_object('result','missing'); end if;
  if post.contratante_id <> actor and post.trabalhador_id is distinct from actor then return jsonb_build_object('result','forbidden'); end if;
  if operation <> 'read' and post.contratante_id <> actor then return jsonb_build_object('result','forbidden'); end if;
  if post.status not in ('aceito','em_andamento','concluido') or post.trabalhador_id is null then
    return jsonb_build_object('result','contact_locked');
  end if;

  if operation = 'share' then
    insert into public.service_request_contact (request_id, exact_address, shared_phone)
      values (post.id, address, phone) on conflict (request_id) do update
        set exact_address = excluded.exact_address, shared_phone = excluded.shared_phone, shared_at = now()
      returning * into contact;
  elsif operation = 'revoke' then
    delete from public.service_request_contact where request_id = post.id;
  elsif operation = 'read' then
    select * into contact from public.service_request_contact where request_id = post.id;
  end if;
  return jsonb_build_object('result','saved','contact',
    case when contact.request_id is null then null else jsonb_build_object('endereco',contact.exact_address,'telefone',contact.shared_phone) end);
end;
$$;

create function public.report_service_post(actor uuid, post_id uuid, report_reason text, report_note text)
returns jsonb language plpgsql set search_path = pg_catalog, public as $$
declare post public.service_requests%rowtype;
begin
  select * into post from public.service_requests where id = post_id and request_kind = 'open' for update;
  if post.id is null then return jsonb_build_object('result','missing'); end if;
  if post.trabalhador_id is distinct from actor and
    (post.status <> 'aberto' or not public.worker_matches_service_post(actor, post.categoria, post.bairro, post.cidade))
    then return jsonb_build_object('result','forbidden'); end if;
  if exists (select 1 from public.service_request_reports where request_id = post.id and reporter_id = actor)
    then return jsonb_build_object('result','saved'); end if;
  if not public.consume_service_post_action(actor, 'report', 'day', 5) then return jsonb_build_object('result','limited'); end if;
  insert into public.service_request_reports(request_id, reporter_id, reason, note)
    values (post.id, actor, report_reason, report_note);
  return jsonb_build_object('result','saved');
end;
$$;

create function public.reserve_service_post_media(actor uuid, post_id uuid, asset_description text)
returns jsonb language plpgsql set search_path = pg_catalog, public as $$
declare post public.service_requests%rowtype;
declare asset_id uuid;
begin
  select * into post from public.service_requests where id = post_id and request_kind = 'open' for update;
  if post.id is null then return jsonb_build_object('result','missing'); end if;
  if post.contratante_id <> actor then return jsonb_build_object('result','forbidden'); end if;
  if post.status not in ('rascunho','aberto') then return jsonb_build_object('result','conflict'); end if;
  if (select count(*) from public.service_request_media where request_id = post.id and state in ('pending','ready')) >= 3
    then return jsonb_build_object('result','media_limit'); end if;
  if not public.consume_service_post_action(actor, 'upload', 'hour', 15) then return jsonb_build_object('result','limited'); end if;
  insert into public.service_request_media(request_id, uploader_id, description) values (post.id, actor, asset_description)
    returning id into asset_id;
  return jsonb_build_object('result','saved','id',asset_id);
end;
$$;

create function public.change_service_post_media(actor uuid, post_id uuid, asset_id uuid, operation text, length_bytes integer)
returns jsonb language plpgsql set search_path = pg_catalog, public as $$
declare post public.service_requests%rowtype;
declare asset public.service_request_media%rowtype;
declare changed boolean;
begin
  select * into post from public.service_requests where id = post_id and request_kind = 'open' for update;
  if post.id is null then return jsonb_build_object('result','missing'); end if;
  if post.contratante_id <> actor then return jsonb_build_object('result','forbidden'); end if;
  if post.status not in ('rascunho','aberto') then return jsonb_build_object('result','conflict'); end if;
  select * into asset from public.service_request_media where id = asset_id and request_id = post.id and uploader_id = actor for update;
  if asset.id is null then return jsonb_build_object('result','missing'); end if;

  if operation = 'discard' and asset.state <> 'discarded' then
    changed := asset.state = 'ready';
    update public.service_request_media set state = 'discarded' where id = asset.id returning * into asset;
  elsif operation = 'complete' and asset.state = 'pending' and asset.created_at > now() - interval '2 hours' then
    changed := true;
    update public.service_request_media set state = 'ready', size_bytes = length_bytes where id = asset.id returning * into asset;
  elsif operation = 'complete' and asset.state <> 'ready' then return jsonb_build_object('result','conflict');
  end if;
  if changed then
    update public.service_requests set revision = revision + 1, atualizado_em = now() where id = post.id returning * into post;
  end if;
  return jsonb_build_object('result','saved','asset',to_jsonb(asset),'revision',post.revision);
end;
$$;

create function public.prepare_service_post_cleanup(batch_size integer default 100)
returns table(asset_id uuid, remove_photo boolean) language plpgsql set search_path = pg_catalog, public as $$
declare candidate record;
begin
  delete from public.service_post_rate_limits where window_start < now() - interval '2 days';
  for candidate in select m.id, m.request_id from public.service_request_media m
    where m.created_at < now() - interval '3 hours' and (m.staging_pruned_at is null or m.state = 'discarded')
    order by m.request_id, m.id limit least(greatest(batch_size,1),250)
  loop
    perform 1 from public.service_requests where id = candidate.request_id for update;
    update public.service_request_media set state = 'discarded' where id = candidate.id and state = 'pending';
    return query select m.id, m.state = 'discarded' from public.service_request_media m where m.id = candidate.id;
  end loop;
end;
$$;

revoke all on function public.worker_matches_service_post(uuid,text,text,text) from public, anon, authenticated;
revoke all on function public.consume_service_post_action(uuid,text,text,integer) from public, anon, authenticated;
revoke all on function public.create_service_post_draft(uuid,uuid,text,text,text) from public, anon, authenticated;
revoke all on function public.change_service_post(uuid,uuid,integer,text,jsonb) from public, anon, authenticated;
revoke all on function public.send_service_post_proposal(uuid,uuid,integer,text) from public, anon, authenticated;
revoke all on function public.accept_service_post_proposal(uuid,uuid,uuid,integer) from public, anon, authenticated;
revoke all on function public.service_post_contact(uuid,uuid,text,text,text) from public, anon, authenticated;
revoke all on function public.report_service_post(uuid,uuid,text,text) from public, anon, authenticated;
revoke all on function public.reserve_service_post_media(uuid,uuid,text) from public, anon, authenticated;
revoke all on function public.change_service_post_media(uuid,uuid,uuid,text,integer) from public, anon, authenticated;
revoke all on function public.prepare_service_post_cleanup(integer) from public, anon, authenticated;

grant execute on function public.worker_matches_service_post(uuid,text,text,text) to service_role;
grant execute on function public.consume_service_post_action(uuid,text,text,integer) to service_role;
grant execute on function public.create_service_post_draft(uuid,uuid,text,text,text) to service_role;
grant execute on function public.change_service_post(uuid,uuid,integer,text,jsonb) to service_role;
grant execute on function public.send_service_post_proposal(uuid,uuid,integer,text) to service_role;
grant execute on function public.accept_service_post_proposal(uuid,uuid,uuid,integer) to service_role;
grant execute on function public.service_post_contact(uuid,uuid,text,text,text) to service_role;
grant execute on function public.report_service_post(uuid,uuid,text,text) to service_role;
grant execute on function public.reserve_service_post_media(uuid,uuid,text) to service_role;
grant execute on function public.change_service_post_media(uuid,uuid,uuid,text,integer) to service_role;
grant execute on function public.prepare_service_post_cleanup(integer) to service_role;

commit;
