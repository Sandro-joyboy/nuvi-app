"use client";

import ConfirmDialog from "@/app/components/campaigns/ConfirmDialog";
import { LoadError, toast } from "@/app/components/feedback";
import type { GlassIconName } from "@/app/components/dashboard/GlassIcon";
import { useState } from "react";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import { Briefcase01Icon, CheckmarkCircle02Icon, CloudUploadIcon, Search01Icon } from "@hugeicons/core-free-icons";
import { STATUS_LABEL, type ApplicationStatus, type MyApplication } from "@/lib/creator-model";
import { cancelApplication, useApplications } from "../data";
import { CampaignThumb, NuviEmpty, PageTitle, Panel, Pay, Segmented, ui } from "../parts";

const STATUS_TONE: Record<ApplicationStatus, string> = {
  pendente: "bg-[#FF9500]/14 text-(--nv-warning)",
  aceite: "bg-[#34C759]/15 text-(--nv-success)",
  recusado: "bg-(--nv-fill) text-(--nv-text-2)",
};

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString("pt-PT", { day: "numeric", month: "short" }).replace(".", "");

type Tab = ApplicationStatus | "concluida";
const tabOf = (a: MyApplication): Tab => (a.status === "aceite" && a.completed ? "concluida" : a.status);

export function ApplicationRow({ application: a, onChanged }: { application: MyApplication; onChanged?: () => void }) {
  const accepted = a.status === "aceite";
  const done = tabOf(a) === "concluida";
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const [asking, setAsking] = useState(false);
  const cancel = async () => {
    if (busy) return;
    setBusy(true);
    setFail("");
    const r = await cancelApplication(a.id);
    setBusy(false);
    if (!r.ok) return setFail(r.error);
    setAsking(false);
    toast("Candidatura cancelada");
    onChanged?.();
  };
  const body = (
    <>
      <CampaignThumb campaign={a.campaign} size={46} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[12px] font-semibold text-(--nv-text-2)">
          {a.campaign.brand} · {fmtDay(a.appliedAt)}
        </p>
        <p className="truncate text-[14.5px] font-bold">{a.campaign.name}</p>
        <Pay campaign={a.campaign} className="!text-[12.5px]" />
      </div>
      {done ? (
        <span className="flex shrink-0 items-center gap-1 rounded-full bg-(--nv-fill) px-2.5 py-1 text-[12px] font-bold text-(--nv-text-2)">
          <HugeiconsIcon icon={CheckmarkCircle02Icon} size={14} strokeWidth={2.2} />
          Concluída
        </span>
      ) : accepted ? (
        <span className="nuvi-btn-sm sq shrink-0 !px-3.5">
          <HugeiconsIcon icon={CloudUploadIcon} size={16} strokeWidth={2} />
          Entregar
        </span>
      ) : (
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${STATUS_TONE[a.status]}`}>{STATUS_LABEL[a.status]}</span>
      )}
    </>
  );
  // Aceite: abre as entregas desta campanha. Em análise: pode cancelar.
  if (accepted)
    return (
      <Link
        href={`/criador/campanhas/${a.campaign.id}`}
        className="sq flex items-center gap-3 rounded-[18px] p-2.5 transition-colors hover:bg-(--nv-fill)"
      >
        {body}
      </Link>
    );
  return (
    <div className="rounded-[18px] p-2.5">
      <div className="flex items-center gap-3">{body}</div>
      {a.status === "pendente" && onChanged && (
        <div className="mt-1 flex items-center gap-3 pl-[58px]">
          <Link href={`/criador/explorar?c=${a.campaign.id}`} className={ui.link}>
            Ver campanha
          </Link>
          <button
            type="button"
            onClick={() => setAsking(true)}
            disabled={busy}
            className="cursor-pointer text-[13.5px] font-semibold text-(--nv-text-2) hover:text-(--nv-danger)"
          >
            {busy ? "A cancelar…" : "Cancelar candidatura"}
          </button>
          {fail && !asking && <span className="text-[12.5px] font-medium text-(--nv-danger)">{fail}</span>}
        </div>
      )}
      {asking && (
        <ConfirmDialog
          title="Cancelar a candidatura?"
          body={`A ${a.campaign.brand} deixa de te ver em “${a.campaign.name}”. Podes voltar a candidatar-te enquanto a campanha estiver aberta.`}
          error={fail || undefined}
          confirmLabel={busy ? "A cancelar…" : "Cancelar candidatura"}
          cancelLabel="Manter"
          busy={busy}
          onClose={() => !busy && setAsking(false)}
          onConfirm={cancel}
        />
      )}
    </div>
  );
}

const TABS: {
  id: Tab;
  label: string;
  empty: string;
  text: string;
  icon: GlassIconName;
}[] = [
  {
    id: "aceite",
    label: "Aceites",
    empty: "Ainda sem campanhas aceites",
    text: "Quando uma marca te aceitar, entregas aqui os teus vídeos.",
    icon: "video",
  },
  {
    id: "pendente",
    label: "Em análise",
    empty: "Nada à espera",
    text: "As candidaturas que enviares ficam aqui até a marca decidir.",
    icon: "clock",
  },
  {
    id: "concluida",
    label: "Concluídas",
    empty: "Ainda sem campanhas concluídas",
    text: "Quando a marca terminar uma campanha em que participaste, fica aqui.",
    icon: "tick",
  },
  {
    id: "recusado",
    label: "Não selecionado",
    empty: "Nenhuma recusa",
    text: "Boa! Nenhuma marca recusou a tua candidatura.",
    icon: "tick",
  },
];

export default function MyCampaignsView() {
  const { data, error, loading, reload } = useApplications();
  const items = data?.items ?? [];
  const [picked, setPicked] = useState<Tab | null>(null);
  // Abre no primeiro separador com campanhas, até o criador escolher outro.
  const tab = picked ?? TABS.find((t) => items.some((a) => tabOf(a) === t.id))?.id ?? "aceite";
  const current = TABS.find((t) => t.id === tab)!;
  const list = items.filter((a) => tabOf(a) === tab);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <PageTitle>As minhas campanhas</PageTitle>
          <p className="mt-1 text-[14.5px] text-(--nv-text-2)">As tuas candidaturas e as entregas.</p>
        </div>
        <Link href="/criador/explorar" className={ui.secondaryBtn}>
          <HugeiconsIcon icon={Search01Icon} size={16} strokeWidth={2} />
          Explorar
        </Link>
      </div>

      {error && !data ? (
        <Panel>
          <LoadError message={error} onRetry={reload} />
        </Panel>
      ) : loading && !data ? (
        <Panel className="h-40 animate-pulse motion-reduce:animate-none">{null}</Panel>
      ) : items.length === 0 ? (
        <Panel>
          <NuviEmpty
            icon="megaphone"
            title="Ainda não te candidataste"
            text="Escolhe uma campanha e envia a tua candidatura. A marca responde aqui."
            action={
              <Link href="/criador/explorar" className="nuvi-btn sq !h-12 !px-7">
                <HugeiconsIcon icon={Briefcase01Icon} size={18} strokeWidth={2} />
                Encontrar campanhas
              </Link>
            }
          />
        </Panel>
      ) : (
        <>
          <Segmented
            label="Estado"
            value={tab}
            onChange={setPicked}
            items={TABS.map((t) => ({
              id: t.id,
              label: t.label,
              count: items.filter((a) => tabOf(a) === t.id).length,
            }))}
          />
          <Panel className={list.length ? "!p-2" : ""}>
            {list.length ? (
              list.map((a) => <ApplicationRow key={a.id} application={a} onChanged={reload} />)
            ) : (
              <NuviEmpty icon={current.icon} title={current.empty} text={current.text} />
            )}
          </Panel>
        </>
      )}
    </div>
  );
}
