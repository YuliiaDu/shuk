alter table public.platforms
  add column restriction_review_status text not null default 'unknown'
  check (restriction_review_status in ('unknown','none','listed'));

update public.platforms p
set restriction_review_status = case
  when not p.restrictions_documented then 'unknown'
  when exists (select 1 from public.platform_restrictions r where r.platform_id = p.id) then 'listed'
  else 'none'
end;

alter table public.platforms drop column restrictions_documented;

drop function public.admin_save_platform(
  uuid,text,text,text,jsonb,text,text,timestamptz,boolean,numeric,bigint,jsonb,jsonb,jsonb,jsonb
);

create or replace function public.admin_save_platform(
  p_id uuid,
  p_name text,
  p_type text,
  p_destination text,
  p_descriptions jsonb,
  p_publication text,
  p_verification text,
  p_last_checked_at timestamptz,
  p_restriction_status text,
  p_rank_adjustment numeric,
  p_version bigint,
  p_coverage jsonb,
  p_languages jsonb,
  p_capabilities jsonb,
  p_restrictions jsonb
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid;
  v_old public.platforms%rowtype;
  v_verification text := p_verification;
  v_last_checked timestamptz := p_last_checked_at;
  v_verified_by uuid;
  v_changed boolean := false;
  v_cap jsonb;
  v_rest jsonb;
  v_cov jsonb;
  v_lang jsonb;
begin
  if not public.is_shuk_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 150 then raise exception 'INVALID_NAME'; end if;
  if p_destination is null or p_destination !~* '^https?://[^/@[:space:]?#]+([/?#][^[:space:]]*)?$' then raise exception 'INVALID_DESTINATION'; end if;
  if not public.localized_text(p_descriptions) then raise exception 'INVALID_DESCRIPTIONS'; end if;
  if p_publication not in ('draft','published','inactive','archived') then raise exception 'INVALID_PUBLICATION'; end if;
  if p_verification not in ('unverified','verified','needs_check') then raise exception 'INVALID_VERIFICATION'; end if;
  if p_restriction_status not in ('unknown','none','listed') then raise exception 'INVALID_RESTRICTION_STATUS'; end if;
  if p_rank_adjustment is null or p_rank_adjustment < -1 or p_rank_adjustment > 1 then raise exception 'INVALID_RANK_ADJUSTMENT'; end if;
  if not exists (select 1 from public.taxonomy where kind='type' and id=p_type) then raise exception 'INVALID_TYPE'; end if;
  if p_coverage is null or jsonb_typeof(p_coverage) <> 'array' then raise exception 'INVALID_COVERAGE'; end if;
  if p_languages is null or jsonb_typeof(p_languages) <> 'array' then raise exception 'INVALID_LANGUAGES'; end if;
  if p_capabilities is null or jsonb_typeof(p_capabilities) <> 'array' then raise exception 'INVALID_CAPABILITIES'; end if;
  if p_restrictions is null or jsonb_typeof(p_restrictions) <> 'array' then raise exception 'INVALID_RESTRICTIONS'; end if;
  if p_restriction_status = 'none' and jsonb_array_length(p_restrictions) > 0 then raise exception 'INCOMPLETE_RESTRICTION_STATUS'; end if;
  if p_restriction_status = 'listed' and jsonb_array_length(p_restrictions) = 0 then raise exception 'INCOMPLETE_RESTRICTION_STATUS'; end if;
  if p_publication = 'published' and (
    jsonb_array_length(p_capabilities) = 0
    or jsonb_array_length(p_coverage) = 0
    or p_last_checked_at is null
    or p_restriction_status not in ('none','listed')
  ) then
    raise exception 'INCOMPLETE_PUBLICATION';
  end if;
  if p_verification = 'verified' and p_last_checked_at is null then raise exception 'VERIFICATION_DATE_REQUIRED'; end if;

  if p_id is null then
    insert into public.platforms (
      name,type_id,destination,descriptions,publication,verification,last_checked_at,
      verified_by,restriction_review_status,rank_adjustment
    )
    values (
      btrim(p_name),p_type,p_destination,p_descriptions,p_publication,v_verification,v_last_checked,
      case when v_verification='verified' then auth.uid() else null end,p_restriction_status,p_rank_adjustment
    )
    returning id into v_id;
  else
    select * into v_old from public.platforms where id=p_id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if p_version is null or v_old.version <> p_version then raise exception 'STALE_VERSION'; end if;
    v_changed :=
      v_old.destination <> p_destination
      or coalesce(v_old.descriptions,'{}'::jsonb) <> p_descriptions
      or v_old.restriction_review_status <> p_restriction_status
      or coalesce((select jsonb_agg(jsonb_build_object('action',action_id,'category',category_id,'destination',destination) order by action_id,category_id) from public.platform_capabilities where platform_id=p_id),'[]'::jsonb) <> p_capabilities
      or coalesce((select jsonb_agg(jsonb_build_object('action',action_id,'category',category_id,'impact',impact,'subtype',subtype_note,'explanations',explanations) order by action_id nulls first,category_id nulls first,impact,subtype_note) from public.platform_restrictions where platform_id=p_id),'[]'::jsonb) <> p_restrictions;
    if v_changed and v_verification = 'verified' and (p_last_checked_at is null or v_old.last_checked_at is null or p_last_checked_at <= v_old.last_checked_at) then
      v_verification := 'needs_check';
      v_last_checked := v_old.last_checked_at;
    end if;
    v_verified_by := case when v_verification='verified' then auth.uid() else null end;
    update public.platforms set
      name=btrim(p_name),type_id=p_type,destination=p_destination,descriptions=p_descriptions,
      publication=p_publication,verification=v_verification,last_checked_at=v_last_checked,
      verified_by=v_verified_by,restriction_review_status=p_restriction_status,
      rank_adjustment=p_rank_adjustment,version=version+1
    where id=p_id;
    v_id := p_id;
  end if;

  delete from public.platform_coverage where platform_id=v_id;
  for v_cov in select * from jsonb_array_elements(p_coverage) loop
    insert into public.platform_coverage(platform_id,location_id,direct)
    values (v_id,v_cov->>'location',coalesce((v_cov->>'direct')::boolean,true));
  end loop;
  delete from public.platform_languages where platform_id=v_id;
  for v_lang in select * from jsonb_array_elements(p_languages) loop
    insert into public.platform_languages(platform_id,language_id) values (v_id,v_lang#>>'{}');
  end loop;
  delete from public.platform_capabilities where platform_id=v_id;
  for v_cap in select * from jsonb_array_elements(p_capabilities) loop
    insert into public.platform_capabilities(platform_id,action_id,category_id,destination)
    values (v_id,v_cap->>'action',v_cap->>'category',nullif(v_cap->>'destination',''));
  end loop;
  delete from public.platform_restrictions where platform_id=v_id;
  for v_rest in select * from jsonb_array_elements(p_restrictions) loop
    if v_rest->>'impact' not in ('exclude','disclose') then raise exception 'INVALID_RESTRICTION_IMPACT'; end if;
    if not public.localized_text(v_rest->'explanations') then raise exception 'INVALID_RESTRICTION_EXPLANATIONS'; end if;
    insert into public.platform_restrictions(platform_id,action_id,category_id,subtype_note,impact,explanations)
    values (v_id,nullif(v_rest->>'action',''),nullif(v_rest->>'category',''),nullif(v_rest->>'subtype',''),v_rest->>'impact',v_rest->'explanations');
  end loop;
  return jsonb_build_object(
    'id',v_id,
    'version',(select version from public.platforms where id=v_id),
    'verification',(select verification from public.platforms where id=v_id),
    'restrictionStatus',(select restriction_review_status from public.platforms where id=v_id)
  );
end;
$$;

revoke execute on function public.admin_save_platform(
  uuid,text,text,text,jsonb,text,text,timestamptz,text,numeric,bigint,jsonb,jsonb,jsonb,jsonb
) from public;
grant execute on function public.admin_save_platform(
  uuid,text,text,text,jsonb,text,text,timestamptz,text,numeric,bigint,jsonb,jsonb,jsonb,jsonb
) to authenticated;

create or replace function public.admin_set_platform_status(p_id uuid, p_publication text, p_version bigint)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_row public.platforms%rowtype;
begin
  if not public.is_shuk_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_publication not in ('draft','published','inactive','archived') then raise exception 'INVALID_PUBLICATION'; end if;
  select * into v_row from public.platforms where id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_version is null or v_row.version <> p_version then raise exception 'STALE_VERSION'; end if;
  if p_publication='published' and (
    v_row.last_checked_at is null
    or v_row.restriction_review_status not in ('none','listed')
    or (v_row.restriction_review_status='listed' and not exists(select 1 from public.platform_restrictions where platform_id=p_id))
    or (v_row.restriction_review_status='none' and exists(select 1 from public.platform_restrictions where platform_id=p_id))
    or not exists(select 1 from public.platform_capabilities where platform_id=p_id)
    or not exists(select 1 from public.platform_coverage where platform_id=p_id)
  ) then
    raise exception 'INCOMPLETE_PUBLICATION';
  end if;
  update public.platforms set publication=p_publication,version=version+1 where id=p_id;
  return jsonb_build_object('id',p_id,'version',v_row.version+1,'publication',p_publication);
end;
$$;

create or replace function public.admin_moderate_suggestion(p_id uuid, p_decision text, p_platform_id uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_s public.suggestions%rowtype; v_platform uuid; v_desc jsonb;
begin
  if not public.is_shuk_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_decision not in ('approved','rejected') then raise exception 'INVALID_DECISION'; end if;
  select * into v_s from public.suggestions where id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_s.status <> 'pending' then raise exception 'ALREADY_DECIDED'; end if;
  if p_decision='approved' then
    v_platform := p_platform_id;
    if v_platform is null then
      v_desc := jsonb_build_object('en',coalesce(nullif(v_s.comment,''),v_s.name),'uk',coalesce(nullif(v_s.comment,''),v_s.name),'de',coalesce(nullif(v_s.comment,''),v_s.name));
      insert into public.platforms(name,type_id,destination,descriptions,publication,verification,restriction_review_status,rank_adjustment)
      values (v_s.name,v_s.type_id,v_s.url,v_desc,'draft','unverified','unknown',0)
      returning id into v_platform;
      insert into public.platform_languages(platform_id,language_id) select v_platform, unnest(v_s.languages);
    end if;
    update public.suggestions set status='approved',reviewer=auth.uid(),decision_at=now(),draft_platform_id=v_platform where id=p_id;
    return jsonb_build_object('id',p_id,'status','approved','draftPlatformId',v_platform);
  end if;
  update public.suggestions set status='rejected',reviewer=auth.uid(),decision_at=now() where id=p_id;
  return jsonb_build_object('id',p_id,'status','rejected');
end;
$$;
