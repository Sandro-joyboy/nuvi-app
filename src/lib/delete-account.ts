import "server-only";
import { ApiError } from "./brand";
import { transaction } from "./db";
import type { AccountSession } from "./session";
import { removeObjects } from "./storage";

// Apagar a conta (Lei 22/11, proteção de dados). Os dados pessoais desaparecem. O que outras
// contas precisam de guardar (vídeos aprovados e pagos, registos de dinheiro, mensagens que
// também são delas) fica, mas sem nome, e-mail, foto ou contactos: passa a "Conta apagada".
// Com dinheiro por receber ou por pagar, não apaga: primeiro fecha-se o que está em curso.

const kz = (n: number) => `${n.toLocaleString("pt-PT")} Kz`;
const GONE = "Conta apagada";

export async function deleteAccount(account: AccountSession) {
  const id = account.accountId;
  const files = await transaction(async (q) => {
    // O mesmo cadeado dos levantamentos: nada de dinheiro entra ou sai enquanto se apaga.
    await q("select pg_advisory_xact_lock(hashtext($1))", [id]);
    const files: string[] = [];

    if (account.role === "criador") {
      const { rows } = await q<{ paid: string; withdrawn: string; open: number; coming: string }>(
        `select
           (select coalesce(sum(amount_kz), 0) from nuvi.payouts where creator_id = $1 and status = 'pago') as paid,
           (select coalesce(sum(amount_kz), 0) from nuvi.withdrawals where creator_id = $1 and status <> 'recusado') as withdrawn,
           (select count(*)::int from nuvi.withdrawals where creator_id = $1 and status in ('pedido', 'processamento')) as open,
           (select coalesce(sum(amount_kz), 0) from nuvi.payouts where creator_id = $1 and status in ('pendente', 'processamento', 'disputa')) as coming`,
        [id],
      );
      const c = rows[0];
      const balance = Number(c.paid) - Number(c.withdrawn);
      if (c.open > 0) throw new ApiError(409, "Tens um levantamento em curso. Espera que seja pago antes de apagar a conta.");
      if (balance > 0) throw new ApiError(409, `Ainda tens ${kz(balance)} por levantar. Levanta-os na Carteira antes de apagar a conta.`);
      if (Number(c.coming) > 0)
        throw new ApiError(
          409,
          `Tens ${kz(Number(c.coming))} a caminho por vídeos aprovados. Espera que cheguem e levanta-os antes de apagar a conta.`,
        );

      // Vídeos que nenhuma marca aprovou nem pagou: saem do Storage e da base de dados.
      const drafts = await q<{ object_key: string | null }>(
        `select v.object_key from nuvi.submission_versions v join nuvi.submissions s on s.id = v.submission_id
         where s.creator_id = $1 and s.status <> 'aprovada' and not exists (select 1 from nuvi.payouts p where p.submission_id = s.id)
         union all
         select object_key from nuvi.uploads where creator_id = $1 and used_at is null`,
        [id],
      );
      files.push(...drafts.rows.flatMap((r) => (r.object_key ? [r.object_key] : [])));
      await q(
        `delete from nuvi.submissions s where s.creator_id = $1 and s.status <> 'aprovada'
           and not exists (select 1 from nuvi.payouts p where p.submission_id = s.id)`,
        [id],
      );
      await q("delete from nuvi.uploads where creator_id = $1", [id]);
      await q("delete from nuvi.applications where creator_id = $1 and status = 'pendente'", [id]);
      await q("delete from nuvi.creator_requests where creator_id = $1 and status in ('pendente', 'criador')", [id]);
      await q("delete from nuvi.campaign_invites where creator_id = $1", [id]);
      await q("delete from nuvi.campaign_saves where creator_id = $1", [id]);
      await q("delete from nuvi.social_accounts where creator_id = $1", [id]);
      await q("delete from nuvi.notifications where account_id = $1", [id]);
      // A marca guarda a conversa (também é dela), mas deixa de saber quem era e de lhe poder escrever.
      await q(
        "update nuvi.conversations set name = $2, handle = '@conta.apagada', creator_id = null, creator_hidden_at = now() where creator_id = $1",
        [id, GONE],
      );
      await q(
        `update nuvi.creators set name = $2, handle = 'apagada.' || substr(replace(id::text, '-', ''), 1, 16), avatar = null,
           location = '', region = '', platforms = '{}', card = '{}', listed = false, niches = '{}', birth_year = null,
           source = null, payout_method = null, email_alerts = false, updated_at = now()
         where id = $1`,
        [id, GONE],
      );
    } else {
      const companies = (await q<{ id: string }>("select id from nuvi.companies where account_id = $1", [id])).rows.map((r) => r.id);
      if (companies.length > 0) {
        const { rows } = await q<{ wallet: string; owed: string }>(
          `select
             (select coalesce(sum(amount_kz), 0) from nuvi.wallet_entries where company_id = any($1::uuid[])) as wallet,
             (select coalesce(sum(amount_kz), 0) from nuvi.payouts where company_id = any($1::uuid[]) and status in ('pendente', 'processamento', 'disputa')) as owed`,
          [companies],
        );
        const wallet = Number(rows[0].wallet);
        const owed = Number(rows[0].owed);
        if (owed > 0) throw new ApiError(409, `Tens ${kz(owed)} por pagar a criadores. Conclui os pagamentos antes de apagar a conta.`);
        if (wallet > 0) throw new ApiError(409, `Ainda tens ${kz(wallet)} na carteira. Usa-os em campanhas antes de apagar a conta.`);

        // Campanhas sem trabalho de criadores desaparecem. As outras ficam arquivadas, só com o
        // que os criadores que trabalharam nelas precisam de ver (nome, tipo e quanto pagava).
        await q(
          `delete from nuvi.campaigns ca where ca.company_id = any($1::uuid[])
             and not exists (select 1 from nuvi.applications a where a.campaign_id = ca.id)
             and not exists (select 1 from nuvi.submissions s where s.campaign_id = ca.id)
             and not exists (select 1 from nuvi.creator_requests r where r.campaign_id = ca.id)`,
          [companies],
        );
        await q(
          `update nuvi.campaigns set archived = true, updated_at = now(), form = jsonb_strip_nulls(jsonb_build_object(
             'name', form -> 'name', 'type', form -> 'type', 'platforms', form -> 'platforms', 'payModel', form -> 'payModel',
             'payPerVideo', form -> 'payPerVideo', 'payPerCreator', form -> 'payPerCreator', 'payPer1000', form -> 'payPer1000',
             'brand', $2::text))
           where company_id = any($1::uuid[])`,
          [companies, "Marca apagada"],
        );
        await q("delete from nuvi.campaign_invites i using nuvi.campaigns ca where ca.id = i.campaign_id and ca.company_id = any($1::uuid[])", [
          companies,
        ]);
        for (const table of ["contacts", "notifications", "activities", "daily_stats", "posts", "invites"] as const) {
          await q(`delete from nuvi.${table} where company_id = any($1::uuid[])`, [companies]);
        }
        await q("update nuvi.conversations set brand_hidden_at = now() where company_id = any($1::uuid[])", [companies]);
        await q("update nuvi.companies set name = 'Marca apagada', settings = null, onboarding = null, draft = null where id = any($1::uuid[])", [
          companies,
        ]);
      }
    }

    // A conta deixa de poder entrar. O e-mail fica livre: quem quiser volta a criar uma conta nova.
    await q("delete from nuvi.sessions where account_id = $1", [id]);
    await q("delete from nuvi.login_steps where account_id = $1", [id]);
    await q("delete from nuvi.two_factor where account_id = $1", [id]);
    await q(
      `update nuvi.accounts set email = 'apagada.' || id::text || '@nuvi.invalid', name = null, picture = null,
         display_name = null, photo = null, deleted_at = now()
       where id = $1`,
      [id],
    );
    return files;
  });
  await removeObjects(files);
}
