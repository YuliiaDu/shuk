create or replace function public.read_shuk_taxonomy() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'id',id,'labels',labels,'journey',journey) order by kind,id),'[]')
  from public.taxonomy where enabled;
$$;
revoke execute on function public.read_shuk_taxonomy() from public;
grant execute on function public.read_shuk_taxonomy() to anon, authenticated;

create view public.analytics_sessions with (security_invoker = true) as
select s.id, s.journey, s.started_at, s.first_results_at, s.visitor_id,
  (s.first_results_at is not null) as has_results,
  exists(select 1 from public.outbound_openings o where o.session_id=s.id) as has_opening
from public.recommendation_sessions s;

create view public.analytics_platform_openings with (security_invoker = true) as
select p.id as platform_id, p.name, count(o.id)::integer as openings
from public.platforms p left join public.outbound_openings o on o.platform_id=p.id
group by p.id,p.name;

create view public.analytics_feedback with (security_invoker = true) as
select id, answer, submitted_at from public.feedback;
