-- Disposable acceptance fixtures. Load only into an isolated development database.
delete from public.outbound_openings;
delete from public.feedback;
delete from public.recommendation_sessions;
delete from public.platforms;

insert into public.platforms (id,name,type_id,destination,descriptions,publication,verification,last_checked_at,restriction_review_status,rank_adjustment) values
 ('11111111-1111-4111-8111-111111111111','[Fixture] Ukrainian Kids Telegram','telegram','https://t.me/example-kids','{"en":"Ukrainian parents give kids items away in Munich.","uk":"Українські батьки віддають дитячі речі в Мюнхені.","de":"Ukrainische Eltern verschenken Kindersachen in München."}','published','needs_check',now(),'none',0),
 ('22222222-2222-4222-8222-222222222222','[Fixture] Munich Free Box','free-sharing','https://example.org/free-box','{"en":"Neighborhood free-sharing shelf.","uk":"Полиця безкоштовного обміну в районі.","de":"Nachbarschaftliches Tauschregal."}','published','needs_check',now(),'none',0),
 ('33333333-3333-4333-8333-333333333333','[Fixture] Fashion Only Vinted','specialist','https://example.org/fashion','{"en":"Fashion only marketplace.","uk":"Майданчик лише для одягу.","de":"Marktplatz nur für Mode."}','published','needs_check',now(),'none',0),
 ('44444444-4444-4444-8444-444444444444','[Fixture] Charity With Shoe Rule','charity','https://example.org/charity','{"en":"Charity donation point reviewing items by hand.","uk":"Пункт прийому пожертв з ручною перевіркою.","de":"Spendenstelle mit manueller Prüfung."}','published','needs_check',now(),'none',0),
 ('55555555-5555-4555-8555-555555555555','[Fixture] Donation Only','charity','https://example.org/donate-only','{"en":"Accepts donations but not purchases.","uk":"Приймає пожертви, але не продає.","de":"Nimmt Spenden an, verkauft aber nicht."}','published','needs_check',now(),'none',0),
 ('66666666-6666-4666-8666-666666666666','[Fixture] Draft Kids Group','telegram','https://t.me/example-draft','{"en":"Not yet published.","uk":"Ще не опубліковано.","de":"Noch nicht veröffentlicht."}','draft','unverified',now(),'unknown',0),
 ('77777777-7777-4777-8777-777777777777','[Fixture] Inactive Group','telegram','https://t.me/example-inactive','{"en":"No longer active.","uk":"Більше не активна.","de":"Nicht mehr aktiv."}','inactive','needs_check',now(),'none',0),
 ('88888888-8888-4888-8888-888888888888','[Fixture] Berlin Sneakers','classifieds','https://example.org/berlin','{"en":"Berlin only.","uk":"Лише Берлін.","de":"Nur Berlin."}','published','needs_check',now(),'none',0),
 ('99999999-9999-4999-8999-999999999999','[Fixture] General Classifieds','classifieds','https://example.org/general','{"en":"General local classifieds.","uk":"Загальні місцеві оголошення.","de":"Allgemeine lokale Kleinanzeigen."}','published','needs_check',now(),'none',0);

insert into public.platform_coverage (platform_id,location_id,direct) values
 ('11111111-1111-4111-8111-111111111111','munich',true),('22222222-2222-4222-8222-222222222222','munich',true),
 ('33333333-3333-4333-8333-333333333333','munich',true),('44444444-4444-4444-8444-444444444444','munich',true),
 ('55555555-5555-4555-8555-555555555555','munich',true),('66666666-6666-4666-8666-666666666666','munich',true),
 ('77777777-7777-4777-8777-777777777777','munich',true),('88888888-8888-4888-8888-888888888888','berlin',true),
 ('99999999-9999-4999-8999-999999999999','munich',true);

insert into public.platform_languages (platform_id,language_id) values
 ('11111111-1111-4111-8111-111111111111','uk'),('11111111-1111-4111-8111-111111111111','ru'),
 ('22222222-2222-4222-8222-222222222222','de'),('33333333-3333-4333-8333-333333333333','de'),
 ('44444444-4444-4444-8444-444444444444','de'),('55555555-5555-4555-8555-555555555555','de'),
 ('66666666-6666-4666-8666-666666666666','uk'),('77777777-7777-4777-8777-777777777777','uk'),
 ('88888888-8888-4888-8888-888888888888','de'),('99999999-9999-4999-8999-999999999999','de');

insert into public.platform_capabilities (platform_id,action_id,category_id,destination) values
 ('11111111-1111-4111-8111-111111111111','give','kids',null),('11111111-1111-4111-8111-111111111111','give','fashion',null),
 ('11111111-1111-4111-8111-111111111111','receive','kids',null),
 ('22222222-2222-4222-8222-222222222222','give','home',null),('22222222-2222-4222-8222-222222222222','receive','home',null),
 ('33333333-3333-4333-8333-333333333333','sell','fashion',null),('33333333-3333-4333-8333-333333333333','buy','fashion',null),
 ('44444444-4444-4444-8444-444444444444','donate','kids',null),('44444444-4444-4444-8444-444444444444','give','kids',null),
 ('55555555-5555-4555-8555-555555555555','donate','home',null),
 ('66666666-6666-4666-8666-666666666666','give','kids',null),
 ('77777777-7777-4777-8777-777777777777','give','kids',null),
 ('88888888-8888-4888-8888-888888888888','give','fashion',null),
 ('99999999-9999-4999-8999-999999999999','sell','kids',null),('99999999-9999-4999-8999-999999999999','give','kids',null),
 ('99999999-9999-4999-8999-999999999999','buy','home',null),('99999999-9999-4999-8999-999999999999','receive','home',null);

insert into public.platform_restrictions (platform_id,action_id,category_id,subtype_note,impact,explanations) values
 ('44444444-4444-4444-8444-444444444444','give','kids','shoes','disclose','{"en":"Does not accept kids shoes.","uk":"Не приймає дитяче взуття.","de":"Nimmt keine Kinderschuhe an."}');

update public.platforms
set restriction_review_status = 'listed'
where id = '44444444-4444-4444-8444-444444444444';

-- Development-only admin identity and verification actor.
insert into public.admin_memberships (user_id, active)
select id, true from auth.users on conflict (user_id) do update set active = true;

update public.platforms
set verification = 'verified', verified_by = (select id from auth.users order by created_at limit 1)
where publication = 'published';
