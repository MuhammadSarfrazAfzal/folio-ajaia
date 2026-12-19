-- Replace TOKEN_SHA256_HEX with the SHA-256 hex digest of a fresh server token.
begin;
create table public.folio_private_documents (
 id integer generated always as identity primary key,
 owner text not null,
 title varchar(100) not null, body text not null,
 members text[] not null default '{}',
 version integer not null default 1, updated bigint not null
);
alter table public.folio_private_documents enable row level security;
revoke all on public.folio_private_documents from public, anon, authenticated;
grant select,insert,update on public.folio_private_documents to anon;
create policy folio_server on public.folio_private_documents for all to anon using (
 encode(sha256(convert_to(current_setting('request.headers',true)::jsonb ->> 'x-folio-token','UTF8')),'hex') = 'TOKEN_SHA256_HEX'
);
commit;
