begin;
lock table public.workers, public.contractors in share row exclusive mode;
create table public.profile_roles (
  id uuid primary key references auth.users on delete cascade,
  papel text not null check (papel in ('workers','contractors'))
);
alter table public.profile_roles enable row level security;
grant insert on public.profile_roles to service_role;
-- Uma conta com os dois perfis faz a transação inteira reverter para revisão.
insert into public.profile_roles
select id, 'workers' from public.workers union all select id, 'contractors' from public.contractors;

create function public.reservar_papel() returns trigger language plpgsql
set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.id <> old.id then raise exception 'Identidade imutável'; end if;
  else
    insert into public.profile_roles values (new.id, tg_table_name);
  end if;
  return new;
end;
$$;
create trigger reservar_papel before insert or update of id on public.workers for each row execute function public.reservar_papel();
create trigger reservar_papel before insert or update of id on public.contractors for each row execute function public.reservar_papel();

grant select on public.workers, public.contractors to authenticated;
create policy perfil_proprio on public.workers for select to authenticated using (id = (select auth.uid()));
create policy perfil_proprio on public.contractors for select to authenticated using (id = (select auth.uid()));

grant select on public.service_requests, public.messages to authenticated;
create policy pedidos_participantes on public.service_requests for select to authenticated
using ((select auth.uid()) in (contratante_id, trabalhador_id));
create policy mensagens_participantes on public.messages for select to authenticated
using (exists (
  select from public.service_requests p where p.id = solicitacao_id
    and p.status in ('aceito','em_andamento','concluido')
    and (select auth.uid()) in (p.contratante_id,p.trabalhador_id)
));

create index if not exists mural_ordem on public.workers(criado_em desc,id);
create index if not exists ofertas_profissional on public.worker_services(trabalhador_id);
create index if not exists notas_profissional on public.reviews(trabalhador_id);

create function public.texto_busca(text) returns text language sql immutable strict set search_path = '' as $$
  select translate(lower($1),'áàâãäéèêëíìîïóòôõöúùûüç','aaaaaeeeeiiiiooooouuuuc')
$$;
create function public.mural(categoria text, area text, busca text, inicio integer)
returns table(id uuid,nome text,cidade text,categorias text[],subcategorias text[],bio text,criado_em timestamptz,
  servicos jsonb,nota_media numeric,total_avaliacoes bigint)
language sql stable security definer set search_path = '' as $$
  with pagina as (
    select w.* from public.workers w
    where ($1 = '' or $1 = any(w.categorias))
      and ($2 = '' or $2 = any(w.subcategorias) or exists (
        select from public.worker_services s where s.trabalhador_id=w.id and s.subcategoria=$2))
      and ($3='' or strpos(public.texto_busca(w.nome), $3)>0 or exists (
        select from public.worker_services s where s.trabalhador_id=w.id and ($2='' or s.subcategoria=$2)
        and strpos(public.texto_busca(s.titulo),$3)>0) or exists (
        select from unnest(w.subcategorias) a where strpos(case a when 'eletrica' then 'eletricidade eletrica'
          when 'hidraulica' then 'encanamento hidraulica' when 'faxina' then 'faxina diarista'
          else replace(a,'_',' ') end,$3)>0))
    order by w.criado_em desc,w.id limit 30 offset greatest($4,0)
  )
  select w.id,w.nome,w.cidade,w.categorias,w.subcategorias,w.bio,w.criado_em,
    coalesce((select jsonb_agg(jsonb_build_object('titulo',s.titulo,'subcategoria',s.subcategoria) order by s.criado_em,s.id)
      from public.worker_services s where s.trabalhador_id=w.id),'[]'),r.media,r.total
  from pagina w cross join lateral (select round(avg(nota),1) media,count(*) total from public.reviews where trabalhador_id=w.id) r
  order by w.criado_em desc,w.id
$$;
revoke all on function public.mural(text,text,text,integer) from public;
grant execute on function public.mural(text,text,text,integer) to anon, authenticated;
commit;
