-- Fase 1: contas, códigos de entrada, limites e sessões.
-- Fica num esquema próprio, fora da API pública do Supabase: só o servidor da Nuvi lhe chega.

create schema nuvi;
revoke all on schema nuvi from public;

-- O mesmo e-mail pode ter uma conta de marca e outra de criador.
create table nuvi.accounts (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and length(email) between 3 and 254),
  role text not null check (role in ('marca', 'criador')),
  name text,
  picture text,
  created_at timestamptz not null default now(),
  last_login_at timestamptz not null default now(),
  unique (email, role)
);

-- O id (que vai no cookie) e o código só existem aqui como hash.
create table nuvi.login_codes (
  id_hash text primary key,
  email text not null,
  code_hash text not null,
  attempts smallint not null default 0,
  expires_at timestamptz not null
);
create index login_codes_expires on nuvi.login_codes (expires_at);

create table nuvi.sessions (
  id_hash text primary key,
  account_id uuid not null references nuvi.accounts (id) on delete cascade,
  provider text not null check (provider in ('email', 'google')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index sessions_account on nuvi.sessions (account_id);
create index sessions_expires on nuvi.sessions (expires_at);

-- A chave também é um hash: não guarda e-mails nem IPs.
create table nuvi.rate_limits (
  key text primary key,
  count integer not null,
  reset_at timestamptz not null
);
create index rate_limits_reset on nuvi.rate_limits (reset_at);

-- Sem políticas: mesmo que o esquema seja exposto por engano, os papéis públicos não leem nada.
alter table nuvi.accounts enable row level security;
alter table nuvi.login_codes enable row level security;
alter table nuvi.sessions enable row level security;
alter table nuvi.rate_limits enable row level security;

-- Gasta uma utilização em todas as regras, ou em nenhuma se alguma já estiver no limite.
-- Devolve quantos segundos falta esperar (0 = pode avançar).
create function nuvi.take_limit(p_keys text[], p_max integer[], p_window_ms bigint[])
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_wait numeric;
begin
  -- Já no limite: responde sem criar linhas, para um ataque não encher a tabela.
  select max(extract(epoch from l.reset_at - v_now)) into v_wait
  from unnest(p_keys, p_max) as r (key, max)
  join nuvi.rate_limits l on l.key = r.key
  where l.reset_at > v_now and l.count >= r.max;
  if v_wait is not null then
    return greatest(1, ceil(v_wait))::integer;
  end if;

  -- Cria ou bloqueia as linhas, sempre pela mesma ordem (evita bloqueios cruzados).
  insert into nuvi.rate_limits as l (key, count, reset_at)
  select r.key, 0, v_now + r.ms * interval '1 millisecond'
  from unnest(p_keys, p_window_ms) as r (key, ms)
  order by r.key
  on conflict (key) do update set count = l.count;

  -- Outro pedido pode ter gasto a última vaga enquanto esperávamos.
  v_now := clock_timestamp();
  select max(extract(epoch from l.reset_at - v_now)) into v_wait
  from unnest(p_keys, p_max) as r (key, max)
  join nuvi.rate_limits l on l.key = r.key
  where l.reset_at > v_now and l.count >= r.max;
  if v_wait is not null then
    return greatest(1, ceil(v_wait))::integer;
  end if;

  update nuvi.rate_limits l
  set count = case when l.reset_at <= v_now then 1 else l.count + 1 end,
      reset_at = case when l.reset_at <= v_now then v_now + r.ms * interval '1 millisecond' else l.reset_at end
  from unnest(p_keys, p_window_ms) as r (key, ms)
  where l.key = r.key;
  return 0;
end;
$$;

-- Apaga o que já expirou, aos poucos e sem esperar por linhas em uso.
create function nuvi.cleanup()
returns void
language sql
set search_path = ''
as $$
  delete from nuvi.login_codes where id_hash in
    (select id_hash from nuvi.login_codes where expires_at < now() limit 1000 for update skip locked);
  delete from nuvi.rate_limits where key in
    (select key from nuvi.rate_limits where reset_at < now() limit 1000 for update skip locked);
  delete from nuvi.sessions where id_hash in
    (select id_hash from nuvi.sessions where expires_at < now() limit 1000 for update skip locked);
$$;

revoke all on all tables in schema nuvi from public;
revoke all on all functions in schema nuvi from public;
