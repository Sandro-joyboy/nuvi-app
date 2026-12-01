import { brandRoute } from "@/lib/brand";
import { query } from "@/lib/db";

/** Números, melhores vídeos e atividade, para o Início e as Análises. */
export const GET = brandRoute<{ company: string }>({}, async ({ companyId }) => {
  const [stats, posts, activities] = await Promise.all([
    query(
      // 181 dias: os 90 do gráfico, os 90 anteriores para comparar e mais um por causa do fuso horário.
      `select to_char(day, 'YYYY-MM-DD') as id, views::float8, engagement::float8, likes::float8, comments::float8, shares::float8
       from nuvi.daily_stats where company_id = $1 and day > current_date - 182 order by day`,
      [companyId]
    ),
    query(
      `select id, title, handle, platform, thumb, views::float8 from nuvi.posts
       where company_id = $1 and published_at > now() - interval '30 days' order by views desc limit 20`,
      [companyId]
    ),
    query(
      `select id, kind, title, detail, created_at as at from nuvi.activities
       where company_id = $1 order by created_at desc limit 20`,
      [companyId]
    ),
  ]);
  return { dailyStats: stats.rows, topPosts: posts.rows, activities: activities.rows };
});
