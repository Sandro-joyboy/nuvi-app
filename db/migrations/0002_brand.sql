-- Fase 2: tudo o que a marca guarda, e a estrutura que liga a marca ao criador.
-- As tabelas do criador começam vazias. Quem as preenche é a área do criador.

/* ---------------- Contas ---------------- */

alter table nuvi.accounts
  add column display_name text,
  add column photo text,
  add column trial_started_at timestamptz,
  add constraint accounts_id_role unique (id, role);

/* ---------------- Marca ---------------- */

-- `role` é fixo: a chave estrangeira garante que só uma conta de marca tem empresas.
create table nuvi.companies (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null,
  role text not null default 'marca' check (role = 'marca'),
  key text not null check (key = 'main' or key ~ '^[0-9a-f]{16}$'),
  name text not null default '',
  settings jsonb,
  onboarding jsonb,
  draft jsonb,
  created_at timestamptz not null default now(),
  foreign key (account_id, role) references nuvi.accounts (id, role) on delete cascade,
  unique (account_id, key)
);

-- `key` é o id criado no browser, único só dentro da empresa.
-- `ready`: está completa, por isso pode ser mostrada a criadores.
create table nuvi.campaigns (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references nuvi.companies (id) on delete cascade,
  key text not null,
  archived boolean not null default false,
  ready boolean not null default false,
  form jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (company_id, key)
);
create index campaigns_open on nuvi.campaigns (created_at desc) where ready and not archived;

create table nuvi.contacts (
  company_id uuid not null references nuvi.companies (id) on delete cascade,
  key text not null,
  name text not null,
  handle text not null,
  created_at timestamptz not null default now(),
  primary key (company_id, key)
);

/* ---------------- Criador ---------------- */

-- Perfil público. Só aparece em Descobrir quando o criador o publicar (`listed`).
create table nuvi.creators (
  id uuid primary key,
  role text not null default 'criador' check (role = 'criador'),
  handle text not null unique check (handle ~ '^[a-z0-9._]{2,40}$'),
  name text not null,
  avatar text,
  location text not null default '',
  region text not null default '',
  platforms text[] not null default '{}',
  -- O resto do cartão de Descobrir (nichos, vídeos, público…).
  card jsonb not null default '{}',
  listed boolean not null default false,
  created_at timestamptz not null default now(),
  foreign key (id, role) references nuvi.accounts (id, role) on delete cascade
);
create index creators_listed on nuvi.creators (created_at desc) where listed;

/* ---------------- Trabalho entre marca e criador ---------------- */

-- As campanhas com trabalho de criadores não se apagam (restrict): arquivam-se.
create table nuvi.applications (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references nuvi.campaigns (id) on delete restrict,
  creator_id uuid not null references nuvi.creators (id) on delete cascade,
  status text not null default 'pendente' check (status in ('pendente', 'aceite', 'recusado')),
  fit text not null default 'bom' check (fit in ('otimo', 'bom', 'razoavel')),
  samples text[] not null default '{}',
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  unique (campaign_id, creator_id)
);

create table nuvi.creator_requests (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references nuvi.campaigns (id) on delete restrict,
  creator_id uuid not null references nuvi.creators (id) on delete cascade,
  -- 'criador': à espera do criador. Só ele muda este estado.
  status text not null default 'pendente' check (status in ('pendente', 'criador', 'aprovado', 'recusado')),
  item jsonb not null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index creator_requests_campaign on nuvi.creator_requests (campaign_id);

create table nuvi.submissions (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references nuvi.campaigns (id) on delete restrict,
  creator_id uuid not null references nuvi.creators (id) on delete cascade,
  title text not null,
  status text not null default 'rever' check (status in ('rever', 'criador', 'aprovada', 'recusada')),
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create index submissions_campaign on nuvi.submissions (campaign_id);

create table nuvi.submission_versions (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references nuvi.submissions (id) on delete cascade,
  src text not null,
  poster text,
  created_at timestamptz not null default now(),
  unique (id, submission_id)
);
create index submission_versions_submission on nuvi.submission_versions (submission_id, created_at);

create table nuvi.submission_comments (
  id uuid not null,
  submission_id uuid not null,
  version_id uuid not null,
  author_id uuid not null references nuvi.accounts (id) on delete cascade,
  second integer not null check (second >= 0),
  body text not null,
  resolved boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (submission_id, id),
  -- O comentário é sempre de uma versão desta entrega.
  foreign key (version_id, submission_id) references nuvi.submission_versions (id, submission_id) on delete cascade
);

/* ---------------- Mensagens ---------------- */

-- Sem criador ligado, a conversa ainda só existe do lado da marca.
create table nuvi.conversations (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references nuvi.companies (id) on delete cascade,
  key text not null,
  creator_id uuid references nuvi.creators (id) on delete set null,
  name text not null,
  handle text not null,
  created_at timestamptz not null default now(),
  brand_read_at timestamptz not null default now(),
  -- A marca apagou-a da lista dela. O criador continua a vê-la.
  brand_hidden_at timestamptz,
  unique (company_id, key)
);
create index conversations_creator on nuvi.conversations (creator_id);

create table nuvi.messages (
  conversation_id uuid not null references nuvi.conversations (id) on delete cascade,
  key text not null,
  sender text not null check (sender in ('marca', 'criador')),
  body text not null,
  created_at timestamptz not null default now(),
  primary key (conversation_id, key)
);
create index messages_recent on nuvi.messages (conversation_id, created_at desc);

/* ---------------- Avisos, resultados e dinheiro (a marca só lê) ---------------- */

create table nuvi.notifications (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references nuvi.companies (id) on delete cascade,
  title text not null,
  body text not null,
  tag text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index notifications_company on nuvi.notifications (company_id, created_at desc);

create table nuvi.activities (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references nuvi.companies (id) on delete cascade,
  kind text not null check (kind in ('publicacao', 'candidato', 'pedido', 'entrega', 'pagamento')),
  title text not null,
  detail text not null default '',
  created_at timestamptz not null default now()
);
create index activities_company on nuvi.activities (company_id, created_at desc);

create table nuvi.posts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references nuvi.companies (id) on delete cascade,
  creator_id uuid references nuvi.creators (id) on delete set null,
  title text not null,
  handle text not null,
  platform text not null check (platform in ('tiktok', 'instagram', 'facebook', 'youtube', 'whatsapp')),
  thumb text,
  views bigint not null default 0 check (views >= 0),
  published_at timestamptz not null default now()
);
create index posts_company on nuvi.posts (company_id, published_at desc);
create index posts_creator on nuvi.posts (creator_id);

create table nuvi.daily_stats (
  company_id uuid not null references nuvi.companies (id) on delete cascade,
  day date not null,
  views bigint not null default 0,
  engagement bigint not null default 0,
  likes bigint not null default 0,
  comments bigint not null default 0,
  shares bigint not null default 0,
  primary key (company_id, day)
);

-- Dinheiro: kwanzas inteiros. Não há endpoints para criar ou alterar estas linhas.
-- Só o processador de pagamentos o fará, quando existir. Apagar contas ou empresas com
-- movimentos é recusado (restrict), para não se perder o registo.
create table nuvi.payouts (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references nuvi.companies (id) on delete restrict,
  creator_id uuid not null references nuvi.creators (id) on delete restrict,
  submission_id uuid references nuvi.submissions (id) on delete restrict,
  amount_kz bigint not null check (amount_kz > 0),
  bonus boolean not null default false,
  status text not null default 'pendente' check (status in ('pendente', 'processamento', 'pago', 'disputa')),
  due_at timestamptz,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index payouts_company on nuvi.payouts (company_id, created_at desc);
create index payouts_creator on nuvi.payouts (creator_id);
create index payouts_submission on nuvi.payouts (submission_id);

create table nuvi.wallet_entries (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references nuvi.companies (id) on delete restrict,
  bucket text not null check (bucket in ('disponivel', 'reservado', 'processamento')),
  amount_kz bigint not null check (amount_kz <> 0),
  reason text not null,
  created_at timestamptz not null default now()
);
create index wallet_entries_company on nuvi.wallet_entries (company_id);

/* ---------------- Convites ---------------- */

create table nuvi.invites (
  id text primary key,
  company_id uuid not null references nuvi.companies (id) on delete cascade,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create index invites_company on nuvi.invites (company_id, created_at desc);

-- Quem entrou com cada convite (a área do criador é que a preenche).
create table nuvi.invite_uses (
  invite_id text not null references nuvi.invites (id) on delete cascade,
  creator_id uuid not null references nuvi.creators (id) on delete cascade,
  used_at timestamptz not null default now(),
  primary key (invite_id, creator_id)
);

/* ---------------- Proteção ---------------- */

-- Todas as tabelas com RLS e sem políticas: só o servidor da Nuvi lhes chega.
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'nuvi' loop
    execute format('alter table nuvi.%I enable row level security', t);
  end loop;
end
$$;

revoke all on all tables in schema nuvi from public;
