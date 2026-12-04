-- Planos, verificação do NIF e equipa.

-- Plano da conta da marca. "pro" é pago por transferência e dura até plan_until; "vitalicio" é dado
-- pela equipa da Nuvi e não acaba. Sem plano, vale o teste grátis de 1 dia (trial_started_at).
alter table nuvi.accounts add column plan text check (plan in ('pro', 'vitalicio'));
alter table nuvi.accounts add column plan_until timestamptz;
alter table nuvi.accounts add column plan_granted_at timestamptz;
alter table nuvi.accounts add constraint accounts_plan_until check (plan is distinct from 'pro' or plan_until is not null);

-- O teste é 1 dia por e-mail, para sempre: apagar a conta e criar outra não dá mais um dia.
create table nuvi.trial_emails (
  email text primary key check (email = lower(email) and length(email) between 3 and 254),
  started_at timestamptz not null
);
insert into nuvi.trial_emails (email, started_at)
  select email, min(trial_started_at) from nuvi.accounts
  where role = 'marca' and trial_started_at is not null group by email;

-- Pagamentos do plano por transferência: a marca pede, transfere com a referência e envia o
-- comprovativo; a equipa confirma em /admin e só então o plano fica ativo.
create table nuvi.plan_payments (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references nuvi.accounts (id) on delete cascade,
  reference text not null unique check (reference ~ '^NV[0-9A-Z]{6}$'),
  months int not null check (months in (1, 12)),
  amount_kz int not null check (amount_kz > 0),
  status text not null default 'pendente' check (status in ('pendente', 'confirmado', 'recusado', 'cancelado')),
  note text check (length(note) <= 500),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by text
);
-- No máximo um pedido em aberto por conta.
create unique index plan_payments_open on nuvi.plan_payments (account_id) where status = 'pendente';
create index plan_payments_recent on nuvi.plan_payments (created_at desc);

-- NIF da empresa, confirmado pela equipa no portal da AGT.
alter table nuvi.companies add column nif text check (nif ~ '^([0-9]{10}|[0-9]{9}[A-Z]{2}[0-9]{3})$');
alter table nuvi.companies add column nif_status text check (nif_status in ('pendente', 'verificado', 'recusado'));
alter table nuvi.companies add column nif_name text check (length(nif_name) <= 200);
alter table nuvi.companies add column nif_note text check (length(nif_note) <= 500);
alter table nuvi.companies add column nif_sent_at timestamptz;
alter table nuvi.companies add column nif_checked_at timestamptz;
create index companies_nif_pending on nuvi.companies (nif_sent_at) where nif_status = 'pendente';

-- Equipa: quem a marca convida para uma empresa. O convite vai por e-mail com um código de uso
-- único (só o hash fica aqui). Ao aceitar, a pessoa vê a empresa na sua conta com outra chave.
create table nuvi.team_members (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references nuvi.companies (id) on delete cascade,
  email text not null check (email = lower(email) and length(email) between 3 and 254),
  role text not null check (role in ('admin', 'gestor')),
  token_hash text unique,
  invited_by uuid references nuvi.accounts (id) on delete set null,
  invited_at timestamptz not null default now(),
  expires_at timestamptz not null,
  account_id uuid references nuvi.accounts (id) on delete cascade,
  member_key text check (member_key ~ '^[0-9a-f]{16}$'),
  accepted_at timestamptz,
  unique (company_id, email),
  unique (account_id, member_key),
  check ((accepted_at is null) = (account_id is null) and (account_id is null) = (member_key is null))
);
create index team_members_account on nuvi.team_members (account_id) where account_id is not null;

alter table nuvi.trial_emails enable row level security;
alter table nuvi.plan_payments enable row level security;
alter table nuvi.team_members enable row level security;
revoke all on nuvi.trial_emails, nuvi.plan_payments, nuvi.team_members from public;
