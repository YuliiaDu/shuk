create table if not exists public.platform_sources (
  platform_id uuid primary key references public.platforms(id) on delete cascade,
  spreadsheet_id text not null unique check (spreadsheet_id ~ '^P-[0-9]{3}$'),
  source_sheet_url text not null,
  raw_type text not null,
  raw_actions text[] not null,
  raw_categories text[] not null,
  raw_languages text[] not null,
  raw_coverage text not null,
  location_detail text not null,
  raw_restrictions text not null,
  raw_link text not null,
  source_urls text[] not null,
  verification_source text not null,
  source_last_checked date not null,
  notes text not null,
  review_notes text[] not null default '{}',
  import_hash text,
  imported_version bigint not null,
  imported_at timestamptz not null default now()
);
alter table public.platform_sources enable row level security;
revoke all on public.platform_sources from anon, authenticated;
grant select on public.platform_sources to authenticated;
grant all on public.platform_sources to service_role;
drop policy if exists admin_read_sources on public.platform_sources;
create policy admin_read_sources on public.platform_sources for select to authenticated
using (public.is_shuk_admin());

insert into public.platform_sources (
  platform_id,spreadsheet_id,source_sheet_url,raw_type,raw_actions,raw_categories,raw_languages,
  raw_coverage,location_detail,raw_restrictions,raw_link,source_urls,verification_source,
  source_last_checked,notes,imported_version
)
select p.id,m->>'spreadsheetId',
  'https://docs.google.com/spreadsheets/d/1sBZSaIxGDDi8tkWMqK81MHBZCxprtNaHx-0ll_-jK9M/edit',
  m->>'rawType',array(select jsonb_array_elements_text(m->'rawActions')),
  array(select jsonb_array_elements_text(m->'rawCategories')),
  array(select jsonb_array_elements_text(m->'rawLanguages')),
  m->>'rawCoverage',m->>'where',m->>'rawRestrictions',m->>'rawLink',
  array(select jsonb_array_elements_text(m->'sources')),m->>'verificationSource',
  (m->>'lastChecked')::date,m->>'notes',p.version + 1
from public.platforms p cross join lateral (select p.descriptions->'importMetadata' as m) s
where p.descriptions ? 'importMetadata'
  and not exists (select 1 from public.platform_sources s where s.platform_id = p.id);

update public.platforms p set descriptions = p.descriptions - 'importMetadata',
  verification = case when p.verification = 'verified' then 'needs_check' else p.verification end,
  verified_by = null, version = p.version + 1
where exists (select 1 from public.platform_sources s where s.platform_id = p.id);

insert into public.taxonomy(kind,id,labels) select 'type',id,jsonb_build_object('en',en,'uk',uk,'de',de)
from (values
  ('municipal-store','Municipal store','Муніципальний магазин','Städtisches Kaufhaus'),
  ('charity-shop','Charity second-hand shop','Благодійний магазин вживаних речей','Sozialkaufhaus'),
  ('information','Information resource','Інформаційний ресурс','Informationsangebot'),
  ('collection-point','Collection point','Пункт збору','Sammelstelle'),
  ('community-initiative','Community initiative','Громадська ініціатива','Gemeinschaftsinitiative'),
  ('swap-cabinet','Swap cabinet','Шафа обміну','Tauschschrank'),
  ('event-series','Event series','Серія заходів','Veranstaltungsreihe'),
  ('event-directory','Event directory','Каталог заходів','Veranstaltungsverzeichnis'),
  ('flea-market','Flea market','Блошиний ринок','Flohmarkt'),
  ('online-marketplace','Online marketplace','Онлайн-майданчик','Online-Marktplatz'),
  ('buyback','Buyback portal','Сервіс викупу','Ankaufportal'),
  ('online-shop','Online shop','Інтернет-магазин','Online-Shop'),
  ('refurbished','Refurbished marketplace','Майданчик відновленої техніки','Marktplatz für generalüberholte Geräte')
) t(id,en,uk,de) on conflict (kind,id) do nothing;

-- Localized public descriptions must never include private source metadata.
create or replace function public.read_shuk_catalog() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'weights', (select jsonb_build_object('category',category_weight,'locality',locality_weight,'language',language_weight,'verification',verification_weight) from public.ranking_settings where singleton),
    'platforms', coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'name',p.name,'type',p.type_id,'destination',p.destination,
      'descriptions',jsonb_build_object('en',p.descriptions->>'en','uk',p.descriptions->>'uk','de',p.descriptions->>'de'),
      'verification',p.verification,'lastCheckedAt',p.last_checked_at,'rankAdjustment',p.rank_adjustment,
      'coverage',(select coalesce(jsonb_agg(jsonb_build_object('location',c.location_id,'direct',c.direct)), '[]') from public.platform_coverage c where c.platform_id=p.id),
      'languages',(select coalesce(jsonb_agg(l.language_id),'[]') from public.platform_languages l where l.platform_id=p.id),
      'capabilities',(select coalesce(jsonb_agg(jsonb_build_object('action',c.action_id,'category',c.category_id,'destination',c.destination)),'[]') from public.platform_capabilities c where c.platform_id=p.id),
      'restrictions',(select coalesce(jsonb_agg(jsonb_build_object('action',r.action_id,'category',r.category_id,'impact',r.impact,'subtypeNote',r.subtype_note,'explanations',r.explanations)),'[]') from public.platform_restrictions r where r.platform_id=p.id)
    )), '[]')
  ) from public.platforms p join public.taxonomy t on t.kind='type' and t.id=p.type_id and t.enabled where p.publication='published';
$$;
revoke execute on function public.read_shuk_catalog() from public;
grant execute on function public.read_shuk_catalog() to anon, authenticated;

-- A bounded import is one atomic write; business mapping and translation remain in Node.
create or replace function public.import_directory_batch(p_rows jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
#variable_conflict use_variable
declare
  item jsonb; p jsonb; s jsonb; current_row public.platforms%rowtype;
  existing_source public.platform_sources%rowtype; v_platform_id uuid; changed integer := 0;
begin
  if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows) not between 1 and 500 then
    raise exception 'INVALID_IMPORT';
  end if;
  for item in select value from jsonb_array_elements(p_rows) order by value->'platform'->>'id' loop
    p := item->'platform'; s := item->'source'; v_platform_id := (p->>'id')::uuid;
    select * into current_row from public.platforms where id=v_platform_id for update;
    select * into existing_source from public.platform_sources where platform_sources.platform_id=v_platform_id;
    if current_row.id is not null then
      if existing_source.platform_id is null or existing_source.spreadsheet_id <> s->>'spreadsheet_id' then
        raise exception 'UNMANAGED_PLATFORM';
      end if;
      if existing_source.import_hash = s->>'import_hash' then continue; end if;
      if current_row.version is distinct from (item->>'expectedVersion')::bigint
        or current_row.version <> existing_source.imported_version then
        raise exception 'IMPORT_CONFLICT';
      end if;
    elsif item->>'expectedVersion' is not null then raise exception 'IMPORT_CONFLICT';
    end if;
    if p->>'verification' not in ('unverified','needs_check') or p->>'publication' not in ('draft','published') then
      raise exception 'INVALID_IMPORT_STATE';
    end if;
    if p->>'publication' = 'published' and (
      jsonb_array_length(item->'capabilities')=0 or jsonb_array_length(item->'coverage')=0
      or p->>'restriction_review_status' not in ('none','listed') or p->>'last_checked_at' is null
    ) then raise exception 'INCOMPLETE_PUBLICATION'; end if;
    if (p->>'restriction_review_status'='listed' and jsonb_array_length(item->'restrictions')=0)
      or (p->>'restriction_review_status'='none' and jsonb_array_length(item->'restrictions')>0)
    then raise exception 'INVALID_RESTRICTIONS'; end if;

    insert into public.platforms(id,name,type_id,destination,descriptions,publication,verification,last_checked_at,verified_by,restriction_review_status)
    values (v_platform_id,p->>'name',p->>'type_id',p->>'destination',p->'descriptions',p->>'publication',p->>'verification',
      (p->>'last_checked_at')::timestamptz,null,p->>'restriction_review_status')
    on conflict (id) do update set name=excluded.name,type_id=excluded.type_id,destination=excluded.destination,
      descriptions=excluded.descriptions,publication=excluded.publication,verification=excluded.verification,
      last_checked_at=excluded.last_checked_at,verified_by=null,restriction_review_status=excluded.restriction_review_status,
      version=platforms.version+1;

    delete from public.platform_coverage c where c.platform_id=v_platform_id;
    insert into public.platform_coverage(platform_id,location_id,direct)
      select v_platform_id,v->>'location_id',(v->>'direct')::boolean from jsonb_array_elements(item->'coverage') v;
    delete from public.platform_languages l where l.platform_id=v_platform_id;
    insert into public.platform_languages(platform_id,language_id)
      select v_platform_id,jsonb_array_elements_text(item->'languages');
    delete from public.platform_capabilities c where c.platform_id=v_platform_id;
    insert into public.platform_capabilities(platform_id,action_id,category_id,destination)
      select v_platform_id,v->>'action_id',v->>'category_id',v->>'destination' from jsonb_array_elements(item->'capabilities') v;
    delete from public.platform_restrictions r where r.platform_id=v_platform_id;
    insert into public.platform_restrictions(platform_id,action_id,category_id,impact,subtype_note,explanations)
      select v_platform_id,v->>'action_id',v->>'category_id',v->>'impact',v->>'subtype_note',v->'explanations'
      from jsonb_array_elements(item->'restrictions') v;

    insert into public.platform_sources(platform_id,spreadsheet_id,source_sheet_url,raw_type,raw_actions,raw_categories,
      raw_languages,raw_coverage,location_detail,raw_restrictions,raw_link,source_urls,verification_source,source_last_checked,
      notes,review_notes,import_hash,imported_version)
    values (v_platform_id,s->>'spreadsheet_id',s->>'source_sheet_url',s->>'raw_type',
      array(select jsonb_array_elements_text(s->'raw_actions')),array(select jsonb_array_elements_text(s->'raw_categories')),
      array(select jsonb_array_elements_text(s->'raw_languages')),s->>'raw_coverage',s->>'location_detail',s->>'raw_restrictions',
      s->>'raw_link',array(select jsonb_array_elements_text(s->'source_urls')),s->>'verification_source',
      (s->>'source_last_checked')::date,s->>'notes',array(select jsonb_array_elements_text(s->'review_notes')),s->>'import_hash',
      (select version from public.platforms where id=v_platform_id))
    on conflict on constraint platform_sources_pkey do update set
      raw_type=excluded.raw_type,raw_actions=excluded.raw_actions,raw_categories=excluded.raw_categories,
      raw_languages=excluded.raw_languages,raw_coverage=excluded.raw_coverage,location_detail=excluded.location_detail,
      raw_restrictions=excluded.raw_restrictions,raw_link=excluded.raw_link,source_urls=excluded.source_urls,
      verification_source=excluded.verification_source,source_last_checked=excluded.source_last_checked,notes=excluded.notes,
      review_notes=excluded.review_notes,import_hash=excluded.import_hash,imported_version=excluded.imported_version,imported_at=now();
    changed := changed + 1;
  end loop;
  return changed;
end;
$$;
revoke execute on function public.import_directory_batch(jsonb) from public, anon, authenticated;
grant execute on function public.import_directory_batch(jsonb) to service_role;
