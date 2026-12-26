create or replace function public.read_shuk_catalog() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'weights', (select jsonb_build_object('category',category_weight,'locality',locality_weight,'language',language_weight,'verification',verification_weight) from public.ranking_settings where singleton),
    'platforms', coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'name',p.name,'type',p.type_id,'destination',p.destination,'descriptions',p.descriptions,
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
