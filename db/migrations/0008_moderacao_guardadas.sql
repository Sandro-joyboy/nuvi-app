-- Moderação pela equipa da Nuvi (/admin) e disputas de pagamentos.

-- Conta bloqueada: não entra, as sessões caem e deixa de aparecer às outras contas.
alter table nuvi.accounts add column blocked_at timestamptz;
alter table nuvi.accounts add column blocked_reason text;

-- Campanha escondida pela equipa: sai de Explorar e ninguém se candidata.
alter table nuvi.campaigns add column hidden_at timestamptz;
alter table nuvi.campaigns add column hidden_reason text;

-- Disputa: a marca contesta um pagamento por fazer; a equipa decide a favor de um dos lados.
-- A favor do criador, volta a "pendente" (a marca paga). A favor da marca, fica "cancelado".
alter table nuvi.payouts drop constraint payouts_status_check;
alter table nuvi.payouts add constraint payouts_status_check
  check (status in ('pendente', 'processamento', 'pago', 'disputa', 'cancelado'));
alter table nuvi.payouts add column dispute_reason text;
alter table nuvi.payouts add column disputed_at timestamptz;
alter table nuvi.payouts add column resolution text;
alter table nuvi.payouts add column resolved_at timestamptz;
create index payouts_disputes on nuvi.payouts (disputed_at desc) where disputed_at is not null;

-- Rasto do que a equipa faz: quem, o quê, a quem e porquê.
create table nuvi.admin_actions (
  id uuid primary key default gen_random_uuid(),
  admin_email text not null,
  action text not null,
  target_id uuid not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index admin_actions_recent on nuvi.admin_actions (created_at desc);
create index admin_actions_target on nuvi.admin_actions (target_id, created_at desc);
alter table nuvi.admin_actions enable row level security;
revoke all on all tables in schema nuvi from public;

-- Campanhas guardadas pelo criador (o coração em Explorar).
create table nuvi.campaign_saves (
  creator_id uuid not null references nuvi.creators (id) on delete cascade,
  campaign_id uuid not null references nuvi.campaigns (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (creator_id, campaign_id)
);
alter table nuvi.campaign_saves enable row level security;
revoke all on all tables in schema nuvi from public;
