// O que a equipa da Nuvi tirou de circulação não aparece a ninguém. Pedaços de SQL partilhados
// por Explorar, Descobrir, candidaturas, convites e páginas públicas.

/** Campanha (alias `ca`) que a equipa não escondeu e cuja marca não está bloqueada. */
export const CAMPAIGN_LIVE = `ca.hidden_at is null and not exists (
  select 1 from nuvi.companies hc join nuvi.accounts ha on ha.id = hc.account_id
  where hc.id = ca.company_id and ha.blocked_at is not null)`;

/** Criador (pelo alias dado) com a conta ativa: nem apagada nem bloqueada. */
export const creatorLive = (alias: string) =>
  `not exists (select 1 from nuvi.accounts xa where xa.id = ${alias}.id and (xa.deleted_at is not null or xa.blocked_at is not null))`;
