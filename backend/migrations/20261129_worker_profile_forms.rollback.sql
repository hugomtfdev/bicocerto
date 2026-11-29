begin;

do $$
begin
  if exists (select 1 from public.worker_form_drafts)
    or exists (select 1 from public.worker_media)
    or exists (select 1 from public.workers where cardinality(service_neighborhoods) > 0)
    or exists (select 1 from storage.objects where bucket_id = 'bicocerto-worker-media') then
    raise exception 'Export and clear feature-specific records and objects before running this rollback.';
  end if;
  if exists (select 1 from storage.buckets where id = 'bicocerto-worker-media') then
    raise exception 'Remove the empty worker media bucket through the Storage API before running this rollback.';
  end if;
end;
$$;

drop trigger contractors_single_profile on public.contractors;
drop trigger workers_single_profile on public.workers;
drop trigger workers_profile_revision on public.workers;
drop function public.enforce_single_profile();
drop function public.advance_worker_revision();
drop function public.save_worker_form_draft(uuid, integer, jsonb, integer);
drop function public.reserve_worker_media(uuid, text, text);
drop function public.commit_worker_form(uuid, text, boolean, integer, integer, jsonb, uuid[]);
drop function public.prepare_worker_form_cleanup(integer);
drop table public.worker_form_drafts;
drop table public.worker_media;
alter table public.workers drop column service_neighborhoods, drop column profile_revision;

commit;
