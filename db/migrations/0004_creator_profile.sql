-- Perfil do criador, preenchido no onboarding e na página Perfil.
-- Os nichos também vão para `card.niches`, que é o que Descobrir mostra às marcas.

alter table nuvi.creators
  add column birth_year smallint check (birth_year between 1900 and 2100),
  add column niches text[] not null default '{}' check (cardinality(niches) <= 5),
  add column source text check (source ~ '^[a-z-]{2,20}$'),
  add column onboarded_at timestamptz,
  add column updated_at timestamptz not null default now();

-- As campanhas abertas aos criadores, mais recentes primeiro.
create index if not exists campaigns_open_recent on nuvi.campaigns (updated_at desc) where ready and not archived;
create index if not exists applications_creator on nuvi.applications (creator_id, created_at desc);
