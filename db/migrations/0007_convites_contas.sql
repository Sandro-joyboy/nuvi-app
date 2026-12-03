-- Convites a campanhas: a marca encontra um criador em Descobrir e convida-o para uma campanha aberta.
-- O criador recebe o aviso e candidata-se como a qualquer outra campanha.

create table nuvi.campaign_invites (
  campaign_id uuid not null references nuvi.campaigns (id) on delete cascade,
  creator_id uuid not null references nuvi.creators (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (campaign_id, creator_id)
);
create index campaign_invites_creator on nuvi.campaign_invites (creator_id, created_at desc);
create index campaign_invites_recent on nuvi.campaign_invites (created_at desc);

/* ---------------- Apagar conta ---------------- */
-- A conta apagada fica só como registo anónimo: o dinheiro e os vídeos aprovados de outras
-- contas apontam para ela (restrict), por isso não pode desaparecer.
alter table nuvi.accounts add column deleted_at timestamptz;

/* ---------------- Proteção ---------------- */
alter table nuvi.campaign_invites enable row level security;
revoke all on all tables in schema nuvi from public;
