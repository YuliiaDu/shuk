create table public.opt_in_visitors (
  id uuid primary key default gen_random_uuid(),
  token_hash text not null unique check (length(token_hash) = 64),
  consented_at timestamptz not null default now(),
  first_session_at timestamptz,
  withdrawn_at timestamptz
);

create table public.recommendation_sessions (
  id uuid primary key default gen_random_uuid(),
  journey text not null check (journey in ('pass-it-on','find-it')),
  started_at timestamptz not null default now(),
  first_results_at timestamptz,
  visitor_id uuid references public.opt_in_visitors(id) on delete set null
);

create table public.outbound_openings (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.recommendation_sessions(id) on delete cascade,
  platform_id uuid not null references public.platforms(id) on delete cascade,
  opened_at timestamptz not null default now(),
  event_key text not null unique check (length(event_key) between 1 and 100)
);

alter table public.feedback add constraint feedback_session_fk foreign key (session_id) references public.recommendation_sessions(id) on delete set null;

alter table public.opt_in_visitors enable row level security;
alter table public.recommendation_sessions enable row level security;
alter table public.outbound_openings enable row level security;
revoke all on public.opt_in_visitors, public.recommendation_sessions, public.outbound_openings from anon, authenticated;
grant select, delete on public.opt_in_visitors, public.recommendation_sessions, public.outbound_openings to authenticated;
create policy admin_visitors on public.opt_in_visitors for all to authenticated using ((select public.is_shuk_admin())) with check ((select public.is_shuk_admin()));
create policy admin_sessions on public.recommendation_sessions for all to authenticated using ((select public.is_shuk_admin())) with check ((select public.is_shuk_admin()));
create policy admin_openings on public.outbound_openings for all to authenticated using ((select public.is_shuk_admin())) with check ((select public.is_shuk_admin()));

create or replace function public.start_session(p_journey text, p_visitor_token_hash text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_visitor uuid;
begin
  if p_journey not in ('pass-it-on','find-it') then raise exception 'INVALID_JOURNEY'; end if;
  if p_visitor_token_hash is not null then
    select id into v_visitor from public.opt_in_visitors where token_hash=p_visitor_token_hash and withdrawn_at is null;
  end if;
  insert into public.recommendation_sessions(journey,visitor_id) values (p_journey,v_visitor) returning id into v_id;
  if v_visitor is not null then update public.opt_in_visitors set first_session_at=coalesce(first_session_at,now()) where id=v_visitor; end if;
  return v_id;
end;
$$;
revoke execute on function public.start_session(text,text) from public;
grant execute on function public.start_session(text,text) to anon, authenticated;

create or replace function public.mark_session_results(p_session_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.recommendation_sessions set first_results_at=coalesce(first_results_at,now()) where id=p_session_id;
end;
$$;
revoke execute on function public.mark_session_results(uuid) from public;
grant execute on function public.mark_session_results(uuid) to anon, authenticated;

create or replace function public.record_opening(p_session_id uuid, p_platform_id uuid, p_event_key text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_event_key is null or length(p_event_key) not between 1 and 100 then raise exception 'INVALID_EVENT_KEY'; end if;
  if not exists(select 1 from public.recommendation_sessions where id=p_session_id) then raise exception 'INVALID_SESSION'; end if;
  if not exists(select 1 from public.platforms where id=p_platform_id and publication='published') then raise exception 'INVALID_PLATFORM'; end if;
  insert into public.outbound_openings(session_id,platform_id,event_key) values (p_session_id,p_platform_id,p_event_key) on conflict (event_key) do nothing returning id into v_id;
  return v_id is not null;
end;
$$;
revoke execute on function public.record_opening(uuid,uuid,text) from public;
grant execute on function public.record_opening(uuid,uuid,text) to anon, authenticated;

create or replace function public.register_visitor(p_token_hash text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_token_hash is null or length(p_token_hash) <> 64 then raise exception 'INVALID_TOKEN'; end if;
  insert into public.opt_in_visitors(token_hash,consented_at) values (p_token_hash,now())
  on conflict (token_hash) do update set consented_at=now(),withdrawn_at=null
  returning id into v_id;
  return v_id;
end;
$$;
revoke execute on function public.register_visitor(text) from public;
grant execute on function public.register_visitor(text) to anon, authenticated;

create or replace function public.withdraw_visitor(p_token_hash text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.opt_in_visitors set withdrawn_at=now() where token_hash=p_token_hash;
end;
$$;
revoke execute on function public.withdraw_visitor(text) from public;
grant execute on function public.withdraw_visitor(text) to anon, authenticated;

create or replace function public.link_session_visitor(p_session_id uuid, p_token_hash text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_visitor uuid;
begin
  select id into v_visitor from public.opt_in_visitors where token_hash=p_token_hash and withdrawn_at is null;
  if v_visitor is not null then
    update public.recommendation_sessions set visitor_id=v_visitor where id=p_session_id and visitor_id is null;
    update public.opt_in_visitors set first_session_at=coalesce(first_session_at,now()) where id=v_visitor;
  end if;
end;
$$;
revoke execute on function public.link_session_visitor(uuid,text) from public;
grant execute on function public.link_session_visitor(uuid,text) to anon, authenticated;

create or replace function public.cleanup_measurement() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_openings integer; v_sessions integer; v_visitors integer;
begin
  if not public.is_shuk_admin() then raise exception 'FORBIDDEN' using errcode = '42501'; end if;
  delete from public.outbound_openings where opened_at < now() - interval '90 days'; get diagnostics v_openings = row_count;
  delete from public.recommendation_sessions where started_at < now() - interval '90 days'; get diagnostics v_sessions = row_count;
  delete from public.opt_in_visitors where consented_at < now() - interval '90 days'; get diagnostics v_visitors = row_count;
  return jsonb_build_object('openings',v_openings,'sessions',v_sessions,'visitors',v_visitors);
end;
$$;
revoke execute on function public.cleanup_measurement() from public;
grant execute on function public.cleanup_measurement() to authenticated;
