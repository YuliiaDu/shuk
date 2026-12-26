create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique check (length(idempotency_key) between 1 and 100),
  name text not null check (length(btrim(name)) between 1 and 150),
  url text not null check (url ~* '^https?://[^/@[:space:]?#]+([/?#][^[:space:]]*)?$'),
  type_id text not null,
  categories text[] not null check (cardinality(categories) between 1 and 7),
  languages text[] not null check (cardinality(languages) between 1 and 4),
  comment text check (comment is null or length(comment) <= 1000),
  submitted_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewer uuid references auth.users(id),
  decision_at timestamptz,
  draft_platform_id uuid references public.platforms(id) on delete set null,
  check ((status='pending' and decision_at is null) or (status<>'pending' and decision_at is not null))
);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  idempotency_key text not null unique check (length(idempotency_key) between 1 and 100),
  session_id uuid,
  answer text not null check (answer in ('yes','not_really')),
  comment text check (comment is null or length(comment) <= 1000),
  submitted_at timestamptz not null default now()
);

alter table public.suggestions enable row level security;
alter table public.feedback enable row level security;
revoke all on public.suggestions, public.feedback from anon, authenticated;
grant select, update on public.suggestions, public.feedback to authenticated;
create policy admin_suggestions on public.suggestions for all to authenticated using ((select public.is_shuk_admin())) with check ((select public.is_shuk_admin()));
create policy admin_feedback on public.feedback for all to authenticated using ((select public.is_shuk_admin())) with check ((select public.is_shuk_admin()));

create or replace function public.submit_suggestion(
  p_idempotency_key text,
  p_name text,
  p_url text,
  p_type text,
  p_categories text[],
  p_languages text[],
  p_comment text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_existing public.suggestions%rowtype; v_id uuid;
begin
  if p_idempotency_key is null or length(p_idempotency_key) not between 1 and 100 then raise exception 'INVALID_IDEMPOTENCY_KEY'; end if;
  if p_name is null or length(btrim(p_name)) not between 1 and 150 then raise exception 'INVALID_NAME'; end if;
  if p_url is null or length(p_url) > 2048 or p_url !~* '^https?://[^/@[:space:]?#]+([/?#][^[:space:]]*)?$' then raise exception 'INVALID_URL'; end if;
  if p_type is null or not exists(select 1 from public.taxonomy where kind='type' and id=p_type and enabled) then raise exception 'INVALID_TYPE'; end if;
  if p_categories is null or cardinality(p_categories) not between 1 and 7 or exists(select 1 from unnest(p_categories) c where not exists(select 1 from public.taxonomy where kind='category' and id=c and enabled)) then raise exception 'INVALID_CATEGORIES'; end if;
  if p_languages is null or cardinality(p_languages) not between 1 and 4 or exists(select 1 from unnest(p_languages) l where not exists(select 1 from public.taxonomy where kind='language' and id=l and enabled)) then raise exception 'INVALID_LANGUAGES'; end if;
  if p_comment is not null and length(p_comment) > 1000 then raise exception 'INVALID_COMMENT'; end if;
  select * into v_existing from public.suggestions where idempotency_key=p_idempotency_key;
  if found then
    if v_existing.name=btrim(p_name) and v_existing.url=p_url and v_existing.type_id=p_type and v_existing.categories=p_categories and v_existing.languages=p_languages and coalesce(v_existing.comment,'')=coalesce(p_comment,'') then
      return jsonb_build_object('id',v_existing.id,'status','accepted');
    end if;
    raise exception 'IDEMPOTENCY_CONFLICT';
  end if;
  insert into public.suggestions(idempotency_key,name,url,type_id,categories,languages,comment)
  values (p_idempotency_key,btrim(p_name),p_url,p_type,p_categories,p_languages,nullif(btrim(p_comment),'')) returning id into v_id;
  return jsonb_build_object('id',v_id,'status','accepted');
end;
$$;
revoke execute on function public.submit_suggestion(text,text,text,text,text[],text[],text) from public;
grant execute on function public.submit_suggestion(text,text,text,text,text[],text[],text) to anon, authenticated;

create or replace function public.submit_feedback(
  p_idempotency_key text,
  p_answer text,
  p_comment text,
  p_session_id uuid
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_existing public.feedback%rowtype; v_id uuid;
begin
  if p_idempotency_key is null or length(p_idempotency_key) not between 1 and 100 then raise exception 'INVALID_IDEMPOTENCY_KEY'; end if;
  if p_answer not in ('yes','not_really') then raise exception 'INVALID_ANSWER'; end if;
  if p_comment is not null and length(p_comment) > 1000 then raise exception 'INVALID_COMMENT'; end if;
  if p_session_id is not null and not exists(select 1 from public.recommendation_sessions where id=p_session_id) then raise exception 'INVALID_SESSION'; end if;
  select * into v_existing from public.feedback where idempotency_key=p_idempotency_key;
  if found then
    if v_existing.answer=p_answer and coalesce(v_existing.comment,'')=coalesce(p_comment,'') and v_existing.session_id is not distinct from p_session_id then
      return jsonb_build_object('id',v_existing.id,'status','accepted','answer',v_existing.answer);
    end if;
    raise exception 'IDEMPOTENCY_CONFLICT';
  end if;
  insert into public.feedback(idempotency_key,session_id,answer,comment)
  values (p_idempotency_key,p_session_id,p_answer,nullif(btrim(p_comment),'')) returning id into v_id;
  return jsonb_build_object('id',v_id,'status','accepted','answer',p_answer);
end;
$$;
revoke execute on function public.submit_feedback(text,text,text,uuid) from public;
grant execute on function public.submit_feedback(text,text,text,uuid) to anon, authenticated;

create or replace function public.admin_moderate_suggestion(p_id uuid, p_decision text, p_platform_id uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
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
      insert into public.platforms(name,type_id,destination,descriptions,publication,verification,restrictions_documented,rank_adjustment)
      values (v_s.name,v_s.type_id,v_s.url,v_desc,'draft','unverified',false,0) returning id into v_platform;
      insert into public.platform_languages(platform_id,language_id) select v_platform, unnest(v_s.languages);
    end if;
    update public.suggestions set status='approved',reviewer=auth.uid(),decision_at=now(),draft_platform_id=v_platform where id=p_id;
    return jsonb_build_object('id',p_id,'status','approved','draftPlatformId',v_platform);
  end if;
  update public.suggestions set status='rejected',reviewer=auth.uid(),decision_at=now() where id=p_id;
  return jsonb_build_object('id',p_id,'status','rejected');
end;
$$;
revoke execute on function public.admin_moderate_suggestion(uuid,text,uuid) from public;
grant execute on function public.admin_moderate_suggestion(uuid,text,uuid) to authenticated;
