-- Entregas de vídeo pelo criador. O vídeo vai do browser direto para o Storage (bucket privado):
-- aqui fica só o envio pedido, para confirmar depois que é deste criador e desta campanha.

create table nuvi.uploads (
  id uuid primary key,
  creator_id uuid not null references nuvi.creators (id) on delete cascade,
  campaign_id uuid not null references nuvi.campaigns (id) on delete cascade,
  -- Preenchido quando é uma nova versão de uma entrega que já existe.
  submission_id uuid references nuvi.submissions (id) on delete cascade,
  object_key text not null unique check (object_key ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(mp4|mov|webm)$'),
  mime text not null check (mime in ('video/mp4', 'video/quicktime', 'video/webm')),
  size bigint not null check (size > 0),
  created_at timestamptz not null default now(),
  used_at timestamptz
);
create index uploads_creator on nuvi.uploads (creator_id, created_at desc);

-- O ficheiro no Storage. Sem ele (dados antigos), `src` continua a ser o endereço do vídeo.
alter table nuvi.submission_versions add column object_key text unique;
create index submissions_creator on nuvi.submissions (creator_id, campaign_id);

alter table nuvi.uploads enable row level security;
revoke all on nuvi.uploads from public;
