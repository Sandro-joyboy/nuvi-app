import { accountRoute } from "@/lib/account";
import { earnings, listTodo } from "@/lib/creator";

/** Ganhos em kwanzas, para o Início e a Carteira. */
export const GET = accountRoute(
  async ({ account }) => {
    const [e, todo] = await Promise.all([earnings(account.accountId), listTodo(account.accountId)]);
    return { ...e, todo };
  },
  {
    role: "criador",
    limit: { reads: 600, writes: 0 },
  },
);
