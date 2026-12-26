create or replace function public.admin_save_platform(
  p_id uuid,
  p_name text,
  p_type text,
  p_destination text,
  p_descriptions jsonb,
  p_publication text,
  p_verification text,
  p_last_checked_at timestamptz,
  p_restrictions_documented boolean,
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
  if p_rank_adjustment is null or p_rank_adjustment < -1 or p_rank_adjustment > 1 then raise exception 'INVALID_RANK_ADJUSTMENT'; end if;
  if not exists (select 1 from public.taxonomy where kind='type' and id=p_type) then raise exception 'INVALID_TYPE'; end if;
  if p_coverage is null or jsonb_typeof(p_coverage) <> 'array' then raise exception 'INVALID_COVERAGE'; end if;
  if p_languages is null or jsonb_typeof(p_languages) <> 'array' then raise exception 'INVALID_LANGUAGES'; end if;
  if p_capabilities is null or jsonb_typeof(p_capabilities) <> 'array' then raise exception 'INVALID_CAPABILITIES'; end if;
  if p_restrictions is null or jsonb_typeof(p_restrictions) <> 'array' then raise exception 'INVALID_RESTRICTIONS'; end if;
  if p_publication = 'published' and (jsonb_array_length(p_capabilities) = 0 or jsonb_array_length(p_coverage) = 0 or p_last_checked_at is null or not coalesce(p_restrictions_documented,false)) then
    raise exception 'INCOMPLETE_PUBLICATION';
  end if;
  if p_verification = 'verified' and p_last_checked_at is null then raise exception 'VERIFICATION_DATE_REQUIRED'; end if;

  if p_id is null then
    insert into public.platforms (name,type_id,destination,descriptions,publication,verification,last_checked_at,verified_by,restrictions_documented,rank_adjustment)
    values (btrim(p_name),p_type,p_destination,p_descriptions,p_publication,v_verification,v_last_checked,case when v_verification='verified' then auth.uid() else null end,coalesce(p_restrictions_documented,false),p_rank_adjustment)
    returning id into v_id;
  else
    select * into v_old from public.platforms where id=p_id for update;
    if not found then raise exception 'NOT_FOUND'; end if;
    if p_version is null or v_old.version <> p_version then raise exception 'STALE_VERSION'; end if;
    v_changed := v_old.destination <> p_destination
      or coalesce(v_old.descriptions,'{}'::jsonb) <> p_descriptions
      or coalesce((select jsonb_agg(jsonb_build_object('action',action_id,'category',category_id,'destination',destination) order by action_id,category_id) from public.platform_capabilities where platform_id=p_id),'[]'::jsonb) <> p_capabilities
      or coalesce((select jsonb_agg(jsonb_build_object('action',action_id,'category',category_id,'impact',impact,'subtype',subtype_note,'explanations',explanations) order by action_id nulls first,category_id nulls first,impact,subtype_note) from public.platform_restrictions where platform_id=p_id),'[]'::jsonb) <> p_restrictions;
    if v_changed and v_verification = 'verified' and (p_last_checked_at is null or v_old.last_checked_at is null or p_last_checked_at <= v_old.last_checked_at) then
      v_verification := 'needs_check';
      v_last_checked := v_old.last_checked_at;
    end if;
    v_verified_by := case when v_verification='verified' then auth.uid() else null end;
    update public.platforms set name=btrim(p_name),type_id=p_type,destination=p_destination,descriptions=p_descriptions,publication=p_publication,verification=v_verification,last_checked_at=v_last_checked,verified_by=v_verified_by,restrictions_documented=coalesce(p_restrictions_documented,false),rank_adjustment=p_rank_adjustment,version=version+1
    where id=p_id;
    v_id := p_id;
  end if;

  delete from public.platform_coverage where platform_id=v_id;
  for v_cov in select * from jsonb_array_elements(p_coverage) loop
    insert into public.platform_coverage(platform_id,location_id,direct) values (v_id,v_cov->>'location',coalesce((v_cov->>'direct')::boolean,true));
  end loop;
  delete from public.platform_languages where platform_id=v_id;
  for v_lang in select * from jsonb_array_elements(p_languages) loop
    insert into public.platform_languages(platform_id,language_id) values (v_id,v_lang#>>'{}');
  end loop;
  delete from public.platform_capabilities where platform_id=v_id;
  for v_cap in select * from jsonb_array_elements(p_capabilities) loop
    insert into public.platform_capabilities(platform_id,action_id,category_id,destination) values (v_id,v_cap->>'action',v_cap->>'category',nullif(v_cap->>'destination',''));
  end loop;
  delete from public.platform_restrictions where platform_id=v_id;
  for v_rest in select * from jsonb_array_elements(p_restrictions) loop
    if v_rest->>'impact' not in ('exclude','disclose') then raise exception 'INVALID_RESTRICTION_IMPACT'; end if;
    if not public.localized_text(v_rest->'explanations') then raise exception 'INVALID_RESTRICTION_EXPLANATIONS'; end if;
    insert into public.platform_restrictions(platform_id,action_id,category_id,subtype_note,impact,explanations)
    values (v_id,nullif(v_rest->>'action',''),nullif(v_rest->>'category',''),nullif(v_rest->>'subtype',''),v_rest->>'impact',v_rest->'explanations');
  end loop;
  return jsonb_build_object('id',v_id,'version',(select version from public.platforms where id=v_id),'verification',(select verification from public.platforms where id=v_id));
end;
$$;
revoke execute on function public.admin_save_platform(uuid,text,text,text,jsonb,text,text,timestamptz,boolean,numeric,bigint,jsonb,jsonb,jsonb,jsonb) from public;
grant execute on function public.admin_save_platform(uuid,text,text,text,jsonb,text,text,timestamptz,boolean,numeric,bigint,jsonb,jsonb,jsonb,jsonb) to authenticated;

create or replace function public.admin_set_platform_status(p_id uuid, p_publication text, p_version bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_row public.platforms%rowtype;
begin
  if not public.is_shuk_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_publication not in ('draft','published','inactive','archived') then raise exception 'INVALID_PUBLICATION'; end if;
  select * into v_row from public.platforms where id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_version is null or v_row.version <> p_version then raise exception 'STALE_VERSION'; end if;
  if p_publication='published' and (v_row.last_checked_at is null or not v_row.restrictions_documented or not exists(select 1 from public.platform_capabilities where platform_id=p_id) or not exists(select 1 from public.platform_coverage where platform_id=p_id)) then raise exception 'INCOMPLETE_PUBLICATION'; end if;
  update public.platforms set publication=p_publication,version=version+1 where id=p_id;
  return jsonb_build_object('id',p_id,'version',v_row.version+1,'publication',p_publication);
end;
$$;
revoke execute on function public.admin_set_platform_status(uuid,text,bigint) from public;
grant execute on function public.admin_set_platform_status(uuid,text,bigint) to authenticated;

create or replace function public.admin_verify_platform(p_id uuid, p_version bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_row public.platforms%rowtype;
begin
  if not public.is_shuk_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  select * into v_row from public.platforms where id=p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if p_version is null or v_row.version <> p_version then raise exception 'STALE_VERSION'; end if;
  update public.platforms set verification='verified',last_checked_at=now(),verified_by=auth.uid(),version=version+1 where id=p_id;
  return jsonb_build_object('id',p_id,'version',v_row.version+1,'verification','verified','lastCheckedAt',now());
end;
$$;
revoke execute on function public.admin_verify_platform(uuid,bigint) from public;
grant execute on function public.admin_verify_platform(uuid,bigint) to authenticated;

create or replace function public.admin_update_taxonomy(p_kind text, p_id text, p_labels jsonb, p_enabled boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_shuk_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if not public.localized_text(p_labels) then raise exception 'INVALID_LABELS'; end if;
  update public.taxonomy set labels=p_labels,enabled=coalesce(p_enabled,enabled) where kind=p_kind and id=p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  return jsonb_build_object('kind',p_kind,'id',p_id);
end;
$$;
revoke execute on function public.admin_update_taxonomy(text,text,jsonb,boolean) from public;
grant execute on function public.admin_update_taxonomy(text,text,jsonb,boolean) to authenticated;

create or replace function public.admin_update_weights(p_category integer, p_locality integer, p_language integer, p_verification integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_shuk_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  if p_category not between 0 and 10 or p_locality not between 0 and 10 or p_language not between 1 and 10 or p_verification not between 0 and 10 then raise exception 'INVALID_WEIGHTS'; end if;
  update public.ranking_settings set category_weight=p_category,locality_weight=p_locality,language_weight=p_language,verification_weight=p_verification,updated_by=auth.uid(),updated_at=now() where singleton;
  return jsonb_build_object('category',p_category,'locality',p_locality,'language',p_language,'verification',p_verification);
end;
$$;
revoke execute on function public.admin_update_weights(integer,integer,integer,integer) from public;
grant execute on function public.admin_update_weights(integer,integer,integer,integer) to authenticated;
