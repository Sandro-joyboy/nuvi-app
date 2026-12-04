import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkBadge01Icon, Location01Icon, PlayIcon } from "@hugeicons/core-free-icons";
import AppIcon, { type AppId } from "@/app/components/AppIcon";
import ThemeToggle from "@/app/components/auth/ThemeToggle";
import { AuthShell } from "@/app/components/auth/ui";
import { PLATFORMS, fmtNum } from "@/app/components/campaigns/campaign-model";
import { NICHES, levelOf } from "@/lib/creator-model";
import { publicProfile } from "@/lib/creator";

export const metadata: Metadata = {
  title: "Criador na Nuvi",
  referrer: "no-referrer",
};

type Props = { params: Promise<{ handle: string }> };

/** O cartão de visita público de um criador: /c/ana.costa. Sem login, sem vídeos privados. */
export default function PublicCreatorPage({ params }: Props) {
  return (
    <AuthShell corner={<ThemeToggle />} width="md" logo={false}>
      <Suspense fallback={<div className="h-80 animate-pulse rounded-[28px] bg-(--nv-fill) motion-reduce:animate-none" />}>
        <Card params={params} />
      </Suspense>
    </AuthShell>
  );
}

const APP_IDS = new Set<string>(["tiktok", "instagram", "facebook", "youtube", "whatsapp"]);

async function Card({ params }: Props) {
  await connection();
  const p = await publicProfile(decodeURIComponent((await params).handle));
  if (!p) notFound();
  const level = levelOf(p.approvedVideos).level;
  const initial = p.name.trim().charAt(0).toUpperCase() || "C";

  return (
    <article className="flex flex-col gap-7">
      <header className="flex flex-col items-center text-center">
        <span className="rounded-full p-1 shadow-[0_0_0_4px_var(--nv-solid),0_18px_40px_-18px_rgba(0,70,150,0.6)]">
          {p.avatar ? (
            // Foto do perfil: data URL já validada no servidor.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.avatar} alt="" width={116} height={116} className="h-[116px] w-[116px] rounded-full object-cover" />
          ) : (
            <span
              aria-hidden
              className="flex h-[116px] w-[116px] items-center justify-center rounded-full bg-[linear-gradient(180deg,#5DB6F5,#0076E8)] text-[44px] font-bold text-white"
            >
              {initial}
            </span>
          )}
        </span>
        <h1 className="mt-5 text-[30px] leading-tight font-bold tracking-[-0.03em]">{p.name}</h1>
        <p className="mt-1.5 max-w-[460px] text-[14.5px] text-(--nv-text-2)">
          Criador UGC
          {p.niches.length > 0 &&
            ` | ${p.niches
              .map((n) => NICHES.find((x) => x.id === n)?.label)
              .filter(Boolean)
              .join(" & ")}`}
        </p>
        <p className="mt-0.5 flex items-center gap-1 text-[13px] text-(--nv-text-2)">
          @{p.handle}
          {p.province && (
            <>
              {" · "}
              <HugeiconsIcon icon={Location01Icon} size={13} strokeWidth={2} />
              {p.province}
            </>
          )}
        </p>
      </header>

      <section aria-label="Números" className="grid grid-cols-3 gap-2">
        {[
          { value: p.approvedVideos, label: "vídeos aprovados" },
          { value: p.campaigns, label: p.campaigns === 1 ? "campanha" : "campanhas" },
          { value: level.label, label: "nível", color: level.color },
        ].map((s) => (
          <div key={s.label} className="sq rounded-[20px] bg-(--nv-panel) px-3 py-4 text-center shadow-[0_0_0_1px_var(--nv-line)]">
            <p className="text-[22px] leading-none font-bold tracking-[-0.03em] tabular-nums" style={s.color ? { color: s.color } : undefined}>
              {s.value}
            </p>
            <p className="mt-1.5 text-[12px] font-medium text-(--nv-text-2)">{s.label}</p>
          </div>
        ))}
      </section>

      {(p.social.length > 0 || p.platforms.length > 0) && (
        <section aria-label="Redes" className="flex flex-wrap justify-center gap-2">
          {p.platforms.map((id) => {
            const s = p.social.find((x) => x.platform === id);
            return (
              <span
                key={id}
                className="inline-flex h-10 items-center gap-2 rounded-full bg-(--nv-panel) pr-3.5 pl-2 text-[14px] font-semibold shadow-[0_0_0_1px_var(--nv-line)]"
              >
                <AppIcon id={id} size={22} />
                {s ? (
                  <>
                    @{s.username}
                    <span className="text-(--nv-text-2)">· {fmtNum(s.followers)}</span>
                    <HugeiconsIcon icon={CheckmarkBadge01Icon} size={15} strokeWidth={2.2} className="text-(--nv-accent)" aria-label="Ligada" />
                  </>
                ) : (
                  PLATFORMS.find((x) => x.id === id)?.label
                )}
              </span>
            );
          })}
        </section>
      )}

      {p.videos.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="px-1 text-[17px] font-bold tracking-[-0.02em]">Trabalhos aprovados</h2>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {p.videos.map((v) => {
              const inner = (
                <>
                  <span className="sq relative block aspect-[9/16] w-full overflow-hidden rounded-[18px] bg-[linear-gradient(160deg,#1d2b3a,#0b1320)]">
                    {v.poster && (
                      // Imagem tirada do vídeo, guardada como data URL.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={v.poster} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    )}
                    {v.postUrl && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-black shadow">
                          <HugeiconsIcon icon={PlayIcon} size={20} strokeWidth={2} />
                        </span>
                      </span>
                    )}
                    {v.postPlatform && APP_IDS.has(v.postPlatform) && (
                      <span className="absolute top-2 left-2">
                        <AppIcon id={v.postPlatform as AppId} size={22} />
                      </span>
                    )}
                  </span>
                  <span className="block truncate px-0.5 text-[13px] font-bold">{v.title}</span>
                  <span className="block truncate px-0.5 text-[12px] text-(--nv-text-2)">{v.brand}</span>
                </>
              );
              return v.postUrl ? (
                <a key={v.id} href={v.postUrl} target="_blank" rel="noreferrer noopener" className="flex flex-col gap-1.5">
                  {inner}
                </a>
              ) : (
                <figure key={v.id} className="flex flex-col gap-1.5">
                  {inner}
                </figure>
              );
            })}
          </div>
        </section>
      )}

      <footer className="flex flex-col items-center gap-2 pt-2 text-center">
        <p className="text-[13px] text-(--nv-text-2)">
          Queres trabalhar com {p.name.split(" ")[0]}? Cria a tua campanha na Nuvi e convida criadores como este.
        </p>
        <Link href="/cadastro/marca" className="nuvi-btn sq !h-11 !px-6">
          Sou uma marca
        </Link>
      </footer>
    </article>
  );
}
