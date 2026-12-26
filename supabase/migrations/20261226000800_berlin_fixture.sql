insert into public.taxonomy (kind,id,labels,enabled)
values ('location','berlin','{"en":"Berlin","uk":"Берлін","de":"Berlin"}',false)
on conflict (kind,id) do nothing;
