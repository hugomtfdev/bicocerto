begin;

do $$
begin
  if exists (select 1 from public.service_requests where request_kind = 'open')
    or exists (select 1 from public.service_request_media)
    or exists (select 1 from storage.objects where bucket_id = 'bicocerto-service-post-media') then
    raise exception 'Export and clear open posts and their files before the schema rollback.';
  end if;
  if exists (select 1 from storage.buckets where id = 'bicocerto-service-post-media') then
    raise exception 'Remove the empty service post bucket using the Storage API.';
  end if;
end;
$$;

drop function public.prepare_service_post_cleanup(integer);
drop function public.change_service_post_media(uuid,uuid,uuid,text,integer);
drop function public.reserve_service_post_media(uuid,uuid,text);
drop function public.report_service_post(uuid,uuid,text,text);
drop function public.service_post_contact(uuid,uuid,text,text,text);
drop function public.accept_service_post_proposal(uuid,uuid,uuid,integer);
drop function public.send_service_post_proposal(uuid,uuid,integer,text);
drop function public.change_service_post(uuid,uuid,integer,text,jsonb);
drop function public.create_service_post_draft(uuid,uuid,text,text,text);
drop function public.consume_service_post_action(uuid,text,text,integer);
drop function public.worker_matches_service_post(uuid,text,text,text);
drop table public.service_post_rate_limits, public.service_request_reports, public.service_request_media,
  public.service_request_contact, public.service_request_proposals;

drop index public.service_requests_open_feed_idx, public.service_requests_open_area_idx,
  public.service_requests_open_author_idx, public.service_requests_open_worker_idx,
  public.service_requests_legacy_author_idx, public.service_requests_legacy_worker_idx;
alter table public.service_requests
  drop constraint service_requests_kind_status_check,
  drop constraint service_requests_open_fields_check,
  drop column request_kind, drop column client_draft_id, drop column titulo, drop column cidade,
  drop column bairro, drop column urgencia, drop column prazo, drop column orcamento_min_centavos,
  drop column orcamento_max_centavos, drop column horarios, drop column publicado_em, drop column revision,
  add constraint service_requests_status_check check (status in ('pendente','aceito','recusado','em_andamento','concluido','cancelado'));

commit;
