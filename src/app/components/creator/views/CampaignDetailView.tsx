"use client";

import { LoadError, toast } from "@/app/components/feedback";
import Link from "next/link";
import { useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft01Icon,
  Calendar03Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Location01Icon,
  PackageIcon,
  Video01Icon,
  ShieldIcon,
  Wallet01Icon,
  LanguageSquareIcon,
  Mail01Icon,
} from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { Notice } from "@/app/components/auth/ui";
import {
  DURATIONS,
  PAY_CYCLES,
  PLATFORMS,
  PRODUCT_ACCESS,
  RIGHTS,
  fmtDate,
  labelOf,
  typeTitle,
  type Duration,
  type PayCycle,
  type ProductAccess,
  type Rights,
} from "@/app/components/campaigns/campaign-model";
import { applyTo, useCampaign } from "../data";
import { CampaignThumb, Panel, Pay, RowText, Section, ui } from "../parts";

/** A campanha completa, antes de o criador se candidatar. */
export default function CampaignDetailView({ id }: { id: string }) {
  const { data: c, error, loading, reload } = useCampaign(id);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");

  const back = (
    <Link
      href="/criador/explorar"
      className="-ml-1 inline-flex w-fit items-center gap-1 rounded-full px-1 text-[13.5px] font-semibold text-(--nv-text-2) hover:text-(--nv-text)"
    >
      <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={2} />
      Explorar
    </Link>
  );

  if (!c) {
    return (
      <div className="flex flex-col gap-6">
        {back}
        <Panel className={loading ? "h-80 animate-pulse motion-reduce:animate-none" : "py-12 text-center"}>
          {loading ? null : error && error !== "Não encontrado." ? (
            <LoadError compact message={error} onRetry={reload} />
          ) : (
            <>
              <p className="text-[17px] font-bold">Campanha não encontrada</p>
              <p className="mt-1 text-[13.5px] text-(--nv-text-2)">
                {error && error !== "Não encontrado." ? error : "Esta campanha já fechou ou não existe."}
              </p>
            </>
          )}
        </Panel>
      </div>
    );
  }

  const apply = async () => {
    if (busy) return;
    setBusy(true);
    setFail("");
    const r = await applyTo([c.id]);
    setBusy(false);
    if (!r.ok) return setFail(r.error);
    toast(`Candidatura enviada à ${c.brand}`);
    reload();
  };

  const b = c.brief;
  const facts: { icon: typeof Video01Icon; title: string; body: string }[] = [
    {
      icon: Video01Icon,
      title: `${b.videos} ${b.videos === 1 ? "vídeo" : "vídeos"} por criador`,
      body: c.platforms.map((p) => labelOf(PLATFORMS, p)).join(", "),
    },
    ...(b.duration
      ? [{ icon: Clock01Icon, title: `Duração ${labelOf(DURATIONS, b.duration as Duration)}`, body: b.language ? `Em ${b.language}` : "" }]
      : []),
    { icon: Location01Icon, title: c.where, body: "Onde os criadores podem estar" },
    ...(b.access && b.access !== "nenhum"
      ? [{ icon: PackageIcon, title: labelOf(PRODUCT_ACCESS, b.access as ProductAccess), body: "Acesso ao produto" }]
      : []),
    ...(b.rights
      ? [
          {
            icon: ShieldIcon,
            title: b.rights === "redes" ? "Só nas tuas redes" : `A marca pode usar em anúncios ${labelOf(RIGHTS, b.rights as Rights).toLowerCase()}`,
            body: "Direitos do vídeo",
          },
        ]
      : []),
    ...(b.payCycle
      ? [
          {
            icon: Wallet01Icon,
            title: `Pagamento ${labelOf(PAY_CYCLES, b.payCycle as PayCycle).toLowerCase()}`,
            body: b.viewsCap ? `Limite de ${b.viewsCap.toLocaleString("pt-PT")} Kz por vídeo em visualizações` : "Depois de a marca aprovar",
          },
        ]
      : []),
    ...(b.startsOn
      ? [
          {
            icon: Calendar03Icon,
            title: b.endsOn ? `${fmtDate(b.startsOn)} a ${fmtDate(b.endsOn)}` : `A partir de ${fmtDate(b.startsOn)}`,
            body: b.open ? "Aberta a candidaturas" : "Fechada",
          },
        ]
      : []),
  ];

  return (
    <div className="flex flex-col gap-7">
      {back}
      <article className={`${ui.card} overflow-hidden`}>
        {c.cover && (
          // A capa vem da própria Nuvi, já reduzida pela marca.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.cover} alt="" className="aspect-[16/7] w-full object-cover" />
        )}
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          {c.invited && !c.applied && (
            <p className="flex items-center gap-2 rounded-[16px] bg-(--nv-accent-soft) px-3.5 py-2.5 text-[13.5px] font-semibold text-(--nv-text)">
              <HugeiconsIcon icon={Mail01Icon} size={17} strokeWidth={2} className="shrink-0 text-(--nv-accent)" />
              {c.brand} convidou-te para esta campanha.
            </p>
          )}
          <div className="flex items-start gap-3.5">
            {!c.cover && <CampaignThumb campaign={c} size={56} />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-semibold text-(--nv-text-2)">
                {c.brand}
                {c.type && ` · ${typeTitle(c.type)}`}
              </p>
              <h1 className="mt-0.5 text-[24px] leading-tight font-bold tracking-[-0.03em] sm:text-[28px]">{c.name}</h1>
              <Pay campaign={c} className="mt-1.5 !text-[16px]" />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {c.platforms.map((p) => (
              <span key={p} className="flex items-center gap-1.5 rounded-full bg-(--nv-fill) py-1 pr-2.5 pl-1 text-[12.5px] font-semibold">
                <AppIcon id={p} size={18} />
                {labelOf(PLATFORMS, p)}
              </span>
            ))}
          </div>
          {fail && <Notice>{fail}</Notice>}
          <div className="flex flex-wrap items-center gap-3">
            {c.applied ? (
              <>
                <span className="inline-flex h-12 items-center gap-1.5 rounded-full bg-[#34C759]/12 px-5 text-[14.5px] font-bold text-(--nv-success)">
                  <HugeiconsIcon icon={CheckmarkCircle02Icon} size={18} strokeWidth={2.2} />
                  Candidatura enviada
                </span>
                <Link href="/criador/campanhas" className={ui.secondaryBtn}>
                  As minhas campanhas
                </Link>
              </>
            ) : b.open ? (
              <button type="button" onClick={apply} disabled={busy} className="nuvi-btn sq !h-12 !px-7">
                {busy ? "A enviar…" : "Candidatar-me"}
              </button>
            ) : (
              <span className="text-[14px] font-semibold text-(--nv-text-2)">Esta campanha já fechou.</span>
            )}
          </div>
        </div>
      </article>

      {c.message && (
        <Section title="Briefing">
          <Panel>
            <p className="text-[15px] leading-relaxed whitespace-pre-line">{c.message}</p>
          </Panel>
        </Section>
      )}

      <Section title="Detalhes">
        <Panel className="!p-2">
          <ul>
            {facts.map((f) => (
              <li key={f.title} className="flex items-center gap-3.5 rounded-[18px] px-3 py-3">
                <RowText icon={f.icon} title={f.title} body={f.body || undefined} />
              </li>
            ))}
            {b.language && !b.duration && (
              <li className="flex items-center gap-3.5 rounded-[18px] px-3 py-3">
                <RowText icon={LanguageSquareIcon} title={`Em ${b.language}`} />
              </li>
            )}
          </ul>
        </Panel>
      </Section>
    </div>
  );
}
