alter table public.taxonomy add column sort_order integer not null default 100;

update public.taxonomy set sort_order = case
  when kind='action' and journey='pass-it-on' and id='sell' then 10
  when kind='action' and journey='pass-it-on' and id='give' then 20
  when kind='action' and journey='pass-it-on' and id='offer-swap' then 30
  when kind='action' and journey='pass-it-on' and id='donate' then 40
  when kind='action' and journey='find-it' and id='buy' then 10
  when kind='action' and journey='find-it' and id='receive' then 20
  when kind='action' and journey='find-it' and id='find-swap' then 30
  when kind='action' and journey='find-it' and id='find-for-one' then 40
  when kind='category' and id='kids' then 10
  when kind='category' and id='fashion' then 20
  when kind='category' and id='home' then 30
  when kind='category' and id='electronics' then 40
  when kind='category' and id='sports' then 50
  when kind='category' and id='books' then 60
  when kind='category' and id='other' then 70
  when kind='language' and id='en' then 10
  when kind='language' and id='uk' then 20
  when kind='language' and id='ru' then 30
  when kind='language' and id='de' then 40
  else 100 end;

update public.taxonomy set labels = labels || '{"en":"Get for free"}'::jsonb where kind='action' and id='receive';
update public.taxonomy set labels = labels || '{"en":"Swap option"}'::jsonb where kind='action' and id='find-swap';

create or replace function public.read_shuk_taxonomy() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('kind',kind,'id',id,'labels',labels,'journey',journey) order by kind,sort_order,id),'[]')
  from public.taxonomy where enabled;
$$;
revoke execute on function public.read_shuk_taxonomy() from public;
grant execute on function public.read_shuk_taxonomy() to anon, authenticated;
