"use client";

// Descobrir: os criadores que publicaram o perfil na Nuvi. Tudo o que aparece vem do que
// fizeram na plataforma (vídeos aprovados, notas das marcas, redes ligadas): nada é estimado.
import { LoadError } from "@/app/components/feedback";
import { useMemo, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { FilterHorizontalIcon, Mail01Icon, SparklesIcon, Tick02Icon } from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { PLATFORMS, PROVINCES } from "@/app/components/campaigns/campaign-model";
import { useCreatorApi } from "@/app/components/creator/data";
import { companyPath } from "@/app/components/sync/api";
import { LEVELS, NICHES, levelOf } from "@/lib/creator-model";
import type { DirectoryCreator, InviteCampaign } from "@/lib/directory-model";
import CreatorProfileSheet, { LevelPill, Rating, isNew, nicheLabel } from "./CreatorProfileSheet";
import { fmtCompact } from "./home-data";
import { InboxEmpty, Page, PersonAvatar, Toolbar, platformName } from "./inbox-ui";
import InviteDialog from "./InviteDialog";
import { requirePlan } from "./plan-gate";
import { FilterGroup, Popover, SearchBox, SelectPill, norm, solidCard, toolBtn } from "./toolbar";

type Sort = "recomendados" | "recentes" | "seguidores" | "nota";
type LevelId = (typeof LEVELS)[number]["id"];

const SORTS: { id: Sort; label: string }[] = [
  { id: "recomendados", label: "Recomendados" },
  { id: "recentes", label: "Mais recentes" },
  { id: "seguidores", label: "Mais seguidores" },
  { id: "nota", label: "Melhor nota" },
];

interface Directory {
  items: DirectoryCreator[];
  campaigns: InviteCampaign[];
  invitesLeft: number;
}

/** Página /painel/descobrir. */
export default function DiscoverView() {
  const dir = useCreatorApi<Directory>(companyPath("/directory"), 120_000);
  // Convites enviados nesta visita, até a lista voltar do servidor.
  const [sent, setSent] = useState<Record<string, string[]>>({});
  const [left, setLeft] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState<string | null>(null);
  const [province, setProvince] = useState<string | null>(null);
  const [niche, setNiche] = useState<string | null>(null);
  const [level, setLevel] = useState<LevelId | null>(null);
  const [sort, setSort] = useState<Sort>("recomendados");
  const [profile, setProfile] = useState<string | null>(null);
  const [inviting, setInviting] = useState<{ name: string; handle: string } | null>(null);

  const campaigns = dir.data?.campaigns ?? [];
  const invitesLeft = left ?? dir.data?.invitesLeft ?? 0;
  const all = useMemo(
    () => (dir.data?.items ?? []).map((c) => ({ ...c, invitedTo: [...new Set([...c.invitedTo, ...(sent[c.handle] ?? [])])] })),
    [dir.data, sent],
  );
  const invitedOf = (handle: string) => all.find((c) => c.handle === handle)?.invitedTo ?? sent[handle] ?? [];
  const appliedOf = (handle: string) => all.find((c) => c.handle === handle)?.appliedTo ?? [];

  // Só se oferecem filtros com resultados.
  const provinces = PROVINCES.filter((p) => all.some((c) => c.province === p)).map((p) => ({ id: p, label: p }));
  const niches = NICHES.filter((n) => all.some((c) => c.niches.includes(n.id))).map((n) => ({ id: n.id as string, label: n.label }));
  const platforms = PLATFORMS.filter((p) => all.some((c) => c.platforms.includes(p.id))).map((p) => ({ id: p.id as string, label: p.label }));

  const q = norm(query.trim().replace(/^@/, ""));
  const shown = all
    .filter(
      (c) =>
        (!platform || c.platforms.some((p) => p === platform)) &&
        (!province || c.province === province) &&
        (!niche || c.niches.some((n) => n === niche)) &&
        (!level || levelOf(c.approved).level.id === level) &&
        (!q || norm(`${c.name} ${c.handle} ${c.province} ${c.niches.map(nicheLabel).join(" ")}`).includes(q)),
    )
    .sort((a, b) => {
      if (sort === "recentes") return b.joinedAt.localeCompare(a.joinedAt);
      if (sort === "seguidores") return b.followers - a.followers;
      if (sort === "nota") return (b.rating ?? 0) - (a.rating ?? 0) || b.ratings - a.ratings;
      // Recomendados: quem já entregou bem primeiro; depois quem tem redes ligadas; depois os mais recentes.
      return b.approved - a.approved || (b.rating ?? 0) - (a.rating ?? 0) || b.followers - a.followers || b.joinedAt.localeCompare(a.joinedAt);
    });
  const filters = [platform, province, niche, level].filter(Boolean).length;
  const clear = () => {
    setPlatform(null);
    setProvince(null);
    setNiche(null);
    setLevel(null);
    setQuery("");
  };

  const invite = (c: { name: string; handle: string }) => requirePlan(() => setInviting(c));

  return (
    <Page>
      <Toolbar>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <SelectPill label="Ordenar" value={sort} onChange={setSort} options={SORTS} />
          {dir.data && (
            <span className="inline-flex h-10 items-center gap-1.5 rounded-full bg-(--nv-fill) px-3.5 text-[12.5px] font-semibold text-(--nv-text-2) tabular-nums">
              <HugeiconsIcon icon={Mail01Icon} size={14} strokeWidth={2} className="text-[#4EA7EB]" />
              {invitesLeft} {invitesLeft === 1 ? "convite" : "convites"} hoje
            </span>
          )}
        </div>
        <div className="relative flex w-full flex-wrap items-center gap-2 sm:static sm:w-auto">
          <SearchBox label="Pesquisar criadores" value={query} onChange={setQuery} />
          <Popover label="Filtros" icon={FilterHorizontalIcon} count={filters}>
            {platforms.length > 0 && <FilterGroup label="Rede social" options={platforms} value={platform} onChange={setPlatform} />}
            <FilterGroup label="Nível" options={LEVELS.map((l) => ({ id: l.id, label: l.label }))} value={level} onChange={setLevel} />
            {provinces.length > 0 && <FilterGroup label="Província" options={provinces} value={province} onChange={setProvince} />}
            {niches.length > 0 && <FilterGroup label="Nicho" options={niches} value={niche} onChange={setNiche} />}
          </Popover>
        </div>
      </Toolbar>

      {(filters > 0 || q) && all.length > 0 && (
        <p className="-mt-2 flex items-center gap-3 text-[13px] text-(--nv-text-3) tabular-nums">
          {shown.length} {shown.length === 1 ? "criador" : "criadores"}
          <button type="button" onClick={clear} className="cursor-pointer font-semibold text-[#0076E8] hover:underline dark:text-[#60B5FF]">
            Limpar filtros
          </button>
        </p>
      )}

      {dir.error && !dir.data ? (
        <LoadError message={dir.error} onRetry={dir.reload} />
      ) : dir.loading && !dir.data ? (
        <ul aria-hidden className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <li key={i} className={`h-[248px] animate-pulse ${solidCard}`} />
          ))}
        </ul>
      ) : shown.length > 0 ? (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {shown.map((c) => (
            <CreatorCard key={c.id} c={c} onOpen={() => setProfile(c.handle)} onInvite={() => invite(c)} />
          ))}
        </ul>
      ) : (
        dir.data && (
          <section aria-label="Criadores" className="lg-surface sq flex min-h-[420px] flex-col rounded-[28px]">
            <InboxEmpty
              icon="profile"
              title="Sem criadores ainda"
              body="Os criadores aparecem aqui assim que publicam o perfil na Nuvi."
              filtered={all.length > 0}
            />
          </section>
        )
      )}

      {profile && (
        <CreatorProfileSheet
          handle={profile}
          onClose={() => setProfile(null)}
          actions={(c) => <InviteButton invited={invitedOf(c.handle).length} onClick={() => invite(c)} big />}
        />
      )}

      {inviting && (
        <InviteDialog
          creator={inviting}
          campaigns={campaigns}
          invitedTo={invitedOf(inviting.handle)}
          appliedTo={appliedOf(inviting.handle)}
          invitesLeft={invitesLeft}
          onClose={() => setInviting(null)}
          onSent={(campaignId, n) => {
            setSent((s) => ({ ...s, [inviting.handle]: [...(s[inviting.handle] ?? []), campaignId] }));
            setLeft(n);
          }}
        />
      )}
    </Page>
  );
}

function CreatorCard({ c, onOpen, onInvite }: { c: DirectoryCreator; onOpen: () => void; onInvite: () => void }) {
  const extra = c.niches.length - 2;
  return (
    <li className={`flex flex-col p-4 ${solidCard}`}>
      <div className="flex items-start gap-3">
        <button type="button" onClick={onOpen} tabIndex={-1} aria-hidden className="shrink-0 cursor-pointer">
          <PersonAvatar person={{ ...c, avatar: c.avatar ?? undefined }} size={52} />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-bold tracking-[-0.015em]">
            <button type="button" onClick={onOpen} className="cursor-pointer truncate text-left hover:underline">
              {c.name}
            </button>
          </h2>
          <p className="truncate text-[12.5px] text-(--nv-text-3)">
            @{c.handle}
            {c.province && ` · ${c.province}`}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <LevelPill approved={c.approved} />
            {isNew(c.joinedAt) && (
              <span className="inline-flex h-6 items-center gap-1 rounded-full bg-[#F1EAFE] px-2 text-[11.5px] font-bold text-[#6D28D9] dark:bg-[#2A1D38] dark:text-[#D8B4FE]">
                <HugeiconsIcon icon={SparklesIcon} size={12} strokeWidth={2.2} />
                Novo
              </span>
            )}
          </div>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-1.5 text-center">
        <Fact label="Aprovados" value={String(c.approved)} />
        <div className="rounded-[12px] bg-(--nv-fill) px-1 py-2">
          <dt className="text-[11px] text-(--nv-text-3)">Nota</dt>
          <dd className="mt-0.5 text-[14px]">
            {c.rating === null ? (
              <span className="font-bold text-(--nv-text-3)">—</span>
            ) : (
              <Rating rating={c.rating} count={c.ratings} className="justify-center" />
            )}
          </dd>
        </div>
        <Fact label="Seguidores" value={c.followers ? fmtCompact(c.followers) : "—"} />
      </dl>

      <div className="mt-3 flex min-h-[26px] flex-wrap items-center gap-1.5">
        {c.platforms.map((p) => (
          <span key={p} title={platformName(p)}>
            <AppIcon id={p} size={20} />
            <span className="sr-only">{platformName(p)}</span>
          </span>
        ))}
        {c.niches.slice(0, 2).map((n) => (
          <span key={n} className="truncate rounded-full bg-(--nv-fill) px-2.5 py-1 text-[11.5px] font-semibold text-(--nv-text-2)">
            {nicheLabel(n)}
          </span>
        ))}
        {extra > 0 && <span className="text-[11.5px] font-semibold text-(--nv-text-3)">+{extra}</span>}
      </div>

      <div className="mt-auto flex items-center gap-2 pt-4">
        <button type="button" onClick={onOpen} className={`${toolBtn} flex-1 justify-center`}>
          Ver perfil
        </button>
        <InviteButton invited={c.invitedTo.length} onClick={onInvite} />
      </div>
    </li>
  );
}

function InviteButton({ invited, onClick, big }: { invited: number; onClick: () => void; big?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`nuvi-btn-sm sq flex-1 ${big ? "!h-11 !px-5 !text-[14px]" : "!h-10 !text-[13.5px]"}`}
      title={invited ? `Já convidado para ${invited} ${invited === 1 ? "campanha" : "campanhas"}` : undefined}
    >
      {invited > 0 && <HugeiconsIcon icon={Tick02Icon} size={15} strokeWidth={2.4} />}
      {invited > 0 ? "Convidado" : "Convidar"}
    </button>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[12px] bg-(--nv-fill) px-1 py-2">
      <dt className="text-[11px] text-(--nv-text-3)">{label}</dt>
      <dd className="mt-0.5 text-[14px] font-bold tabular-nums">{value}</dd>
    </div>
  );
}
