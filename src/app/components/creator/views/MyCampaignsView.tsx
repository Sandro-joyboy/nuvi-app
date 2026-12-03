"use client";

import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Briefcase01Icon, CloudUploadIcon, Search01Icon } from "@hugeicons/core-free-icons";
import { STATUS_LABEL, type ApplicationStatus, type MyApplication } from "@/lib/creator-model";
import { useApplications } from "../data";
import { CampaignThumb, Panel, Pay } from "../parts";

const STATUS_TONE: Record<ApplicationStatus, string> = {
  pendente: "bg-[#FF9500]/14 text-[#B25E00] dark:text-[#FFB340]",
  aceite: "bg-[#34C759]/15 text-[#1a7f37] dark:text-[#5fd17a]",
  recusado: "bg-(--nv-fill) text-(--nv-text-3)",
};

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("pt-PT", { day: "numeric", month: "short" }).replace(".", "");

export function ApplicationRow({ application: a }: { application: MyApplication }) {
  const accepted = a.status === "aceite";
  const body = (
    <>
      <CampaignThumb campaign={a.campaign} size={46} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-semibold text-(--nv-text-3)">
          {a.campaign.brand} · {fmtDay(a.appliedAt)}
        </p>
        <p className="truncate text-[14.5px] font-bold">{a.campaign.name}</p>
        <Pay campaign={a.campaign} className="!text-[12.5px]" />
      </div>
      {accepted ? (
        <span className="nuvi-btn-sm sq shrink-0 !px-3.5">
          <HugeiconsIcon icon={CloudUploadIcon} size={16} strokeWidth={2} />
          Entregar
        </span>
      ) : (
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${STATUS_TONE[a.status]}`}>{STATUS_LABEL[a.status]}</span>
      )}
    </>
  );
  // Aceite: abre as entregas desta campanha.
  return accepted ? (
    <Link href={`/criador/campanhas/${a.campaign.id}`} className="sq flex items-center gap-3 rounded-[16px] p-2.5 transition-colors hover:bg-(--nv-fill)">
      {body}
    </Link>
  ) : (
    <div className="flex items-center gap-3 rounded-[16px] p-2.5">{body}</div>
  );
}

export default function MyCampaignsView() {
  const { data, error, loading } = useApplications();
  const items = data?.items ?? [];
  const groups: { title: string; status: ApplicationStatus }[] = [
    { title: "Aceites", status: "aceite" },
    { title: "Em análise", status: "pendente" },
    { title: "Não selecionado", status: "recusado" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-bold tracking-[-0.03em] sm:text-[32px]">As minhas campanhas</h1>
        <p className="mt-1 text-[14.5px] text-(--nv-text-2)">As tuas candidaturas e o que a marca decidiu.</p>
      </div>

      {error && !data && <p role="alert" className="text-[14px] font-medium text-[#D70015]">{error}</p>}

      {loading && !data ? (
        <Panel className="h-40 animate-pulse motion-reduce:animate-none">{null}</Panel>
      ) : items.length === 0 ? (
        <Panel className="flex flex-col items-center py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]">
            <HugeiconsIcon icon={Briefcase01Icon} size={26} strokeWidth={1.9} />
          </span>
          <p className="mt-4 text-[17px] font-bold">Ainda não te candidataste</p>
          <p className="mt-1 text-[13.5px] text-(--nv-text-3)">Escolhe uma campanha e envia a tua candidatura.</p>
          <Link href="/criador/explorar" className="nuvi-btn sq mt-5 !h-12 !px-7">
            <HugeiconsIcon icon={Search01Icon} size={18} strokeWidth={2} />
            Encontrar campanhas
          </Link>
        </Panel>
      ) : (
        groups
          .map((g) => ({ ...g, list: items.filter((a) => a.status === g.status) }))
          .filter((g) => g.list.length > 0)
          .map((g) => (
            <section key={g.status} aria-label={g.title}>
              <h2 className="mb-2 px-1 text-[13px] font-bold text-(--nv-text-3)">
                {g.title} · {g.list.length}
              </h2>
              <Panel className="!p-2">
                {g.list.map((a) => (
                  <ApplicationRow key={a.id} application={a} />
                ))}
              </Panel>
            </section>
          ))
      )}
    </div>
  );
}
