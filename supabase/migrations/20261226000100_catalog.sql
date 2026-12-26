create function public.localized_text(value jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(value) = 'object' and not exists (
    select 1 from unnest(array['en','uk','de']) as l
    where jsonb_typeof(value -> l) is distinct from 'string' or btrim(value ->> l) = ''
  ), false);
$$;

create table public.taxonomy (
  kind text not null check (kind in ('category','location','language','action','type')),
  id text not null check (id ~ '^[a-z][a-z0-9-]*$'),
  labels jsonb not null check (public.localized_text(labels)),
  enabled boolean not null default true,
  journey text,
  primary key (kind,id),
  check ((kind = 'action' and journey is not null and journey in ('pass-it-on','find-it')) or (kind <> 'action' and journey is null))
);

create table public.platforms (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 150),
  type_kind text generated always as ('type') stored,
  type_id text not null,
  destination text not null check (destination ~* '^https?://[^/@[:space:]?#]+([/?#][^[:space:]]*)?$'),
  descriptions jsonb not null check (public.localized_text(descriptions)),
  publication text not null default 'draft' check (publication in ('draft','published','inactive','archived')),
  verification text not null default 'unverified' check (verification in ('unverified','verified','needs_check')),
  last_checked_at timestamptz,
  verified_by uuid references auth.users(id),
  restrictions_documented boolean not null default false,
  rank_adjustment numeric not null default 0 check (rank_adjustment between -1 and 1),
  version bigint not null default 1,
  foreign key (type_kind,type_id) references public.taxonomy(kind,id),
  check (verification <> 'verified' or (last_checked_at is not null and verified_by is not null)),
  check (publication <> 'published' or (last_checked_at is not null and restrictions_documented))
);

create table public.platform_coverage (
  platform_id uuid references public.platforms(id) on delete cascade,
  location_kind text generated always as ('location') stored,
  location_id text not null,
  direct boolean not null default true,
  primary key (platform_id,location_id),
  foreign key (location_kind,location_id) references public.taxonomy(kind,id)
);

create table public.platform_languages (
  platform_id uuid references public.platforms(id) on delete cascade,
  language_kind text generated always as ('language') stored,
  language_id text not null,
  primary key (platform_id,language_id),
  foreign key (language_kind,language_id) references public.taxonomy(kind,id)
);

create table public.platform_capabilities (
  platform_id uuid references public.platforms(id) on delete cascade,
  action_kind text generated always as ('action') stored,
  action_id text not null,
  category_kind text generated always as ('category') stored,
  category_id text not null,
  destination text check (destination ~* '^https?://[^/@[:space:]?#]+([/?#][^[:space:]]*)?$'),
  primary key (platform_id,action_id,category_id),
  foreign key (action_kind,action_id) references public.taxonomy(kind,id),
  foreign key (category_kind,category_id) references public.taxonomy(kind,id)
);

create table public.platform_restrictions (
  id uuid primary key default gen_random_uuid(),
  platform_id uuid not null references public.platforms(id) on delete cascade,
  action_kind text generated always as ('action') stored,
  action_id text,
  category_kind text generated always as ('category') stored,
  category_id text,
  subtype_note text,
  impact text not null check (impact in ('exclude','disclose')),
  explanations jsonb not null check (public.localized_text(explanations)),
  foreign key (action_kind,action_id) references public.taxonomy(kind,id),
  foreign key (category_kind,category_id) references public.taxonomy(kind,id),
  check (subtype_note is null or impact = 'disclose')
);

create table public.ranking_settings (
  singleton boolean primary key default true check (singleton),
  category_weight integer not null default 4 check (category_weight between 0 and 10),
  locality_weight integer not null default 3 check (locality_weight between 0 and 10),
  language_weight integer not null default 2 check (language_weight between 1 and 10),
  verification_weight integer not null default 1 check (verification_weight between 0 and 10),
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
insert into public.ranking_settings default values;

alter table public.taxonomy enable row level security;
alter table public.platforms enable row level security;
alter table public.platform_coverage enable row level security;
alter table public.platform_languages enable row level security;
alter table public.platform_capabilities enable row level security;
alter table public.platform_restrictions enable row level security;
alter table public.ranking_settings enable row level security;

insert into public.taxonomy (kind,id,labels,journey)
select kind,id,jsonb_build_object('en',en,'uk',uk,'de',de),journey from (values
  ('location','munich','Munich','Мюнхен','München',null),
  ('language','en','English','Англійська','Englisch',null),
  ('language','uk','Ukrainian','Українська','Ukrainisch',null),
  ('language','de','German','Німецька','Deutsch',null),
  ('language','ru','Russian','Російська','Russisch',null),
  ('category','kids','Kids & Baby','Діти й немовлята','Kinder & Babys',null),
  ('category','fashion','Fashion','Одяг і аксесуари','Mode',null),
  ('category','home','Home & Furniture','Дім і меблі','Wohnen & Möbel',null),
  ('category','electronics','Electronics','Електроніка','Elektronik',null),
  ('category','sports','Sports & Outdoor','Спорт і відпочинок','Sport & Outdoor',null),
  ('category','books','Books & Media','Книги й медіа','Bücher & Medien',null),
  ('category','other','Everything Else','Усе інше','Alles andere',null),
  ('action','sell','Sell','Продати','Verkaufen','pass-it-on'),
  ('action','give','Give away','Віддати','Verschenken','pass-it-on'),
  ('action','offer-swap','Swap','Обміняти','Tauschen','pass-it-on'),
  ('action','donate','Donate','Пожертвувати','Spenden','pass-it-on'),
  ('action','buy','Buy','Купити','Kaufen','find-it'),
  ('action','receive','Receive for free','Отримати безкоштовно','Kostenlos bekommen','find-it'),
  ('action','find-swap','Swap','Обміняти','Tauschen','find-it'),
  ('action','find-for-one','Find for €1','Знайти за 1 €','Für 1 € finden','find-it'),
  ('type','classifieds','Classifieds','Оголошення','Kleinanzeigen',null),
  ('type','specialist','Specialist marketplace','Спеціалізований майданчик','Spezialisierter Marktplatz',null),
  ('type','facebook','Facebook group','Група у Facebook','Facebook-Gruppe',null),
  ('type','telegram','Telegram group','Група в Telegram','Telegram-Gruppe',null),
  ('type','neighborhood','Neighborhood network','Мережа сусідів','Nachbarschaftsnetzwerk',null),
  ('type','free-sharing','Free-sharing initiative','Ініціатива безкоштовного обміну','Verschenkinitiative',null),
  ('type','charity','Charity or donation point','Благодійна організація або пункт прийому','Wohltätigkeitsorganisation oder Spendenstelle',null),
  ('type','reuse-shop','Reuse shop','Магазин вживаних речей','Gebrauchtwarenladen',null)
) as seed(kind,id,en,uk,de,journey);
