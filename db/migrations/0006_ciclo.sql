-- Fecha o ciclo entre marca e criador: avisos para os dois lados, mensagens nas duas pontas,
-- link do post publicado, avaliação, pagamentos (AppyPay), levantamentos e redes ligadas.

/* ---------------- Avisos para criadores (a tabela era só de empresas) ---------------- */
alter table nuvi.notifications
  alter column company_id drop not null,
  add column account_id uuid references nuvi.accounts (id) on delete cascade,
  add column href text,
  add constraint notifications_owner check ((company_id is null) <> (account_id is null));
create index notifications_account on nuvi.notifications (account_id, created_at desc) where account_id is not null;

/* ---------------- Mensagens: o criador também lê e escreve ---------------- */
alter table nuvi.conversations
  add column campaign_id uuid references nuvi.campaigns (id) on delete set null,
  add column creator_read_at timestamptz not null default now(),
  add column creator_hidden_at timestamptz;
-- Uma conversa por par marca↔criador.
create unique index conversations_pair on nuvi.conversations (company_id, creator_id) where creator_id is not null;

/* ---------------- Entregas: post publicado e avaliação ---------------- */
alter table nuvi.submissions
  add column post_url text check (post_url is null or length(post_url) <= 500),
  add column post_platform text check (post_platform in ('tiktok', 'instagram', 'facebook', 'youtube', 'whatsapp')),
  add column posted_at timestamptz,
  add column rating smallint check (rating between 1 and 5),
  add column rated_at timestamptz;

/* ---------------- Criador: como recebe, avisos por e-mail ---------------- */
alter table nuvi.creators
  add column payout_method jsonb,
  add column email_alerts boolean not null default true;

create table nuvi.social_accounts (
  creator_id uuid not null references nuvi.creators (id) on delete cascade,
  platform text not null check (platform in ('instagram', 'facebook', 'tiktok', 'youtube')),
  provider_user_id text not null,
  username text not null default '',
  followers bigint not null default 0 check (followers >= 0),
  token_enc text,
  token_expires_at timestamptz,
  connected_at timestamptz not null default now(),
  refreshed_at timestamptz not null default now(),
  primary key (creator_id, platform)
);

/* ---------------- Dinheiro ---------------- */
-- Carregamentos da carteira da marca, cobrados pelo processador (AppyPay).
create table nuvi.charges (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references nuvi.companies (id) on delete restrict,
  amount_kz bigint not null check (amount_kz > 0),
  method text not null check (method in ('express', 'referencia')),
  phone text check (phone ~ '^9[0-9]{8}$'),
  provider text not null default 'appypay',
  provider_id text unique,
  merchant_tx text not null unique check (merchant_tx ~ '^[A-Za-z0-9]{1,15}$'),
  status text not null default 'pendente' check (status in ('pendente', 'pago', 'falhou', 'expirou')),
  reference jsonb,
  detail text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz
);
create index charges_company on nuvi.charges (company_id, created_at desc);

-- Cada aviso do processador conta uma vez.
create table nuvi.provider_events (
  id text primary key,
  provider text not null,
  payload jsonb not null,
  received_at timestamptz not null default now()
);

-- Levantamentos pedidos pelos criadores (pagos pela Nuvi, fora da plataforma).
create table nuvi.withdrawals (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references nuvi.creators (id) on delete restrict,
  amount_kz bigint not null check (amount_kz > 0),
  method jsonb not null,
  status text not null default 'pedido' check (status in ('pedido', 'processamento', 'pago', 'recusado')),
  note text not null default '',
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index withdrawals_creator on nuvi.withdrawals (creator_id, created_at desc);

-- Ligação do pagamento ao carregamento que o pagou e ao movimento da carteira.
alter table nuvi.wallet_entries add column charge_id uuid references nuvi.charges (id) on delete set null;
alter table nuvi.wallet_entries add column payout_id uuid references nuvi.payouts (id) on delete set null;
create unique index payouts_submission_once on nuvi.payouts (submission_id) where submission_id is not null and not bonus;

/* ---------------- Limpeza ---------------- */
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
  delete from nuvi.notifications where id in
    (select id from nuvi.notifications where created_at < now() - interval '90 days' limit 1000 for update skip locked);
  delete from nuvi.provider_events where id in
    (select id from nuvi.provider_events where received_at < now() - interval '180 days' limit 1000 for update skip locked);
  update nuvi.charges set status = 'expirou', updated_at = now()
    where status = 'pendente' and created_at < now() - interval '4 days';
$$;

/* ---------------- Proteção ---------------- */
alter table nuvi.social_accounts enable row level security;
alter table nuvi.charges enable row level security;
alter table nuvi.provider_events enable row level security;
alter table nuvi.withdrawals enable row level security;
revoke all on all tables in schema nuvi from public;
revoke all on all functions in schema nuvi from public;
