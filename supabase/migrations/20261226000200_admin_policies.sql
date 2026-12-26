create table public.admin_memberships (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active boolean not null default true
);
alter table public.admin_memberships enable row level security;
revoke all on public.admin_memberships from anon, authenticated;
grant select on public.admin_memberships to authenticated;
create policy read_own_membership on public.admin_memberships for select to authenticated using (user_id = (select auth.uid()));

create function public.is_shuk_admin() returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.admin_memberships where user_id = (select auth.uid()) and active);
$$;
revoke execute on function public.is_shuk_admin() from public;
grant execute on function public.is_shuk_admin() to authenticated;

create policy read_enabled_taxonomy on public.taxonomy for select to anon, authenticated using (enabled);
grant select on public.taxonomy to anon, authenticated;

revoke all on public.platforms, public.platform_coverage, public.platform_languages, public.platform_capabilities, public.platform_restrictions, public.ranking_settings from anon, authenticated;

do $$
declare relation text;
begin
  foreach relation in array array['taxonomy','platforms','platform_coverage','platform_languages','platform_capabilities','platform_restrictions','ranking_settings'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', relation);
    execute format('create policy admin_access on public.%I for all to authenticated using ((select public.is_shuk_admin())) with check ((select public.is_shuk_admin()))', relation);
  end loop;
end;
$$;

create function public.read_shuk_catalog() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'weights', (select jsonb_build_object('category',category_weight,'locality',locality_weight,'language',language_weight,'verification',verification_weight) from public.ranking_settings where singleton),
    'platforms', coalesce(jsonb_agg(jsonb_build_object(
      'id',p.id,'name',p.name,'type',p.type_id,'destination',p.destination,'descriptions',p.descriptions,
      'verification',p.verification,'lastCheckedAt',p.last_checked_at,'rankAdjustment',p.rank_adjustment,
      'coverage',(select coalesce(jsonb_agg(jsonb_build_object('location',c.location_id,'direct',c.direct)), '[]') from public.platform_coverage c where c.platform_id=p.id),
      'languages',(select coalesce(jsonb_agg(l.language_id),'[]') from public.platform_languages l where l.platform_id=p.id),
      'capabilities',(select coalesce(jsonb_agg(jsonb_build_object('action',c.action_id,'category',c.category_id,'destination',c.destination)),'[]') from public.platform_capabilities c where c.platform_id=p.id),
      'restrictions',(select coalesce(jsonb_agg(jsonb_build_object('action',r.action_id,'category',r.category_id,'impact',r.impact,'explanations',r.explanations)),'[]') from public.platform_restrictions r where r.platform_id=p.id)
    )), '[]')
  ) from public.platforms p join public.taxonomy t on t.kind='type' and t.id=p.type_id and t.enabled where p.publication='published';
$$;
revoke execute on function public.read_shuk_catalog() from public;
grant execute on function public.read_shuk_catalog() to anon, authenticated;
