-- Verificação em dois passos: depois do e-mail ou do Google, pede o código de uma app autenticadora.
-- Como tudo em `nuvi`: RLS sem políticas, por isso só o servidor lê e escreve.

-- `secret` vem cifrado pelo servidor. Sem `enabled_at`, a ativação ainda não foi confirmada.
-- `last_step` é o último código usado (um por cada 30 segundos): nenhum serve duas vezes.
create table nuvi.two_factor (
  account_id uuid primary key references nuvi.accounts (id) on delete cascade,
  secret text not null,
  last_step bigint not null default 0,
  created_at timestamptz not null default now(),
  enabled_at timestamptz
);

-- Um código de recuperação é apagado quando é usado. Desativar apaga-os todos.
create table nuvi.recovery_codes (
  account_id uuid not null references nuvi.two_factor (account_id) on delete cascade,
  code_hash text not null,
  primary key (account_id, code_hash)
);

-- Quem já passou o e-mail ou o Google, mas ainda não o segundo passo. Não é uma sessão.
create table nuvi.login_steps (
  id_hash text primary key,
  account_id uuid not null references nuvi.two_factor (account_id) on delete cascade,
  provider text not null check (provider in ('email', 'google')),
  attempts smallint not null default 0,
  expires_at timestamptz not null
);
create index login_steps_account on nuvi.login_steps (account_id);
create index login_steps_expires on nuvi.login_steps (expires_at);

alter table nuvi.two_factor enable row level security;
alter table nuvi.recovery_codes enable row level security;
alter table nuvi.login_steps enable row level security;

create or replace function nuvi.cleanup()
returns void
language sql
set search_path = ''
as $$
  delete from nuvi.login_codes where id_hash in
    (select id_hash from nuvi.login_codes where expires_at < now() limit 1000 for update skip locked);
  delete from nuvi.login_steps where id_hash in
    (select id_hash from nuvi.login_steps where expires_at < now() limit 1000 for update skip locked);
  delete from nuvi.rate_limits where key in
    (select key from nuvi.rate_limits where reset_at < now() limit 1000 for update skip locked);
  delete from nuvi.sessions where id_hash in
    (select id_hash from nuvi.sessions where expires_at < now() limit 1000 for update skip locked);
$$;

revoke all on all tables in schema nuvi from public;
revoke all on all functions in schema nuvi from public;
