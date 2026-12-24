"use client";

// A campanha numa janela, por cima do Explorar: capa, o que o criador vai fazer, o briefing,
// quanto ganha (com um simulador de visualizações quando paga por views) e a candidatura em baixo,
// sempre à vista. No telemóvel sobe do fundo; no computador fica ao centro.
import { useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  ArrowDown01Icon,
  Calendar03Icon,
  Cancel01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  FavouriteIcon,
  FlashIcon,
  Location01Icon,
  Mail01Icon,
  PackageIcon,
  PlayIcon,
  SentIcon,
  Share08Icon,
  Shield01Icon,
  Video01Icon,
  Wallet01Icon,
} from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { Notice } from "@/app/components/auth/ui";
import {
  DESTINATIONS,
  DURATIONS,
  PAY_CYCLES,
  PLATFORMS,
  PRODUCT_ACCESS,
  RIGHTS,
  fmtDate,
  fmtKz,
  labelOf,
  typeTitle,
  type Destination,
  type Duration,
  type PayCycle,
  type ProductAccess,
  type Rights,
} from "@/app/components/campaigns/campaign-model";
import { useDialog } from "@/app/components/dashboard/useDialog";
import { LoadError, toast } from "@/app/components/feedback";
import type { ExampleVideo } from "@/app/components/campaigns/campaign-model";
import type { CampaignBrief, OpenCampaign } from "@/lib/creator-model";
import { applyTo, saveCampaign, useCampaign, useExampleThumbs } from "./data";

type Full = OpenCampaign & { brief: CampaignBrief };

const COMPACT = new Intl.NumberFormat("pt-PT", { notation: "compact", maximumFractionDigits: 1 });
const DAY = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", timeZone: "UTC" });

/** "hoje", "ontem", "há 6 dias", "há 3 semanas". */
function ago(iso: string) {
  const t = Date.parse(iso);
  if (!t) return "";
  const d = Math.floor((Date.now() - t) / 86_400_000);
  if (d <= 0) return "hoje";
  if (d === 1) return "ontem";
  if (d < 14) return `há ${d} dias`;
  if (d < 60) return `há ${Math.round(d / 7)} semanas`;
  return `há ${Math.round(d / 30)} meses`;
}

const andList = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs.at(-1)}`);
const initial = (brand: string) => brand.trim().charAt(0).toUpperCase() || "N";

/** O que aparece no topo: "10 000 Kz /vídeo + 500 Kz /1000 views". */
function payParts(c: OpenCampaign): { value: string; unit: string }[] {
  const parts: { value: string; unit: string }[] = [];
  if (c.payModel === "fixo" && c.payPerCreator > 0) parts.push({ value: fmtKz(c.payPerCreator), unit: "/campanha" });
  if ((c.payModel === "video" || c.payModel === "misto") && c.payPerVideo > 0) parts.push({ value: fmtKz(c.payPerVideo), unit: "/vídeo" });
  if ((c.payModel === "views" || c.payModel === "misto") && c.payPer1000 > 0) parts.push({ value: fmtKz(c.payPer1000), unit: "/1000 views" });
  return parts;
}

const roundBtn =
  "flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-(--nv-solid) text-(--nv-text) shadow-[0_0_0_1px_var(--nv-line),0_6px_16px_-8px_var(--nv-shadow)] transition-transform active:scale-90";
const card = "sq overflow-hidden rounded-[22px] bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line),0_10px_28px_-22px_rgba(0,50,110,0.5)]";

export default function CampaignSheet({
  id,
  preview,
  onClose,
  onSavedChange,
  onApplied,
}: {
  id: string;
  /** A campanha como vem na lista, para a janela abrir logo cheia enquanto chega o briefing. */
  preview?: OpenCampaign;
  onClose: () => void;
  onSavedChange?: (id: string, saved: boolean) => void;
  onApplied?: () => void;
}) {
  const { data: full, error, loading, reload } = useCampaign(id);
  const c: OpenCampaign | undefined = full ?? preview;
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const paySection = useRef<HTMLElement>(null);
  useDialog(true, onClose, panel, closeBtn);

  const [compact, setCompact] = useState(false);
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const isSaved = saved ?? c?.saved ?? false;

  const toggleSave = async () => {
    if (!c) return;
    const next = !isSaved;
    setSaved(next);
    const r = await saveCampaign(c.id, next);
    if (!r.ok) {
      setSaved(!next);
      return toast(r.error, "erro");
    }
    onSavedChange?.(c.id, next);
    toast(next ? "Guardada. Encontras em Guardadas." : "Tirada das guardadas");
  };

  const share = async () => {
    if (!c) return;
    const url = `${window.location.origin}/criador/explorar?c=${c.id}`;
    if (navigator.share && /Mobi|Android/i.test(navigator.userAgent)) {
      try {
        await navigator.share({ title: `${c.name} · ${c.brand}`, url });
      } catch {
        /* o criador fechou a partilha */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copiado");
    } catch {
      toast("Não deu para copiar o link", "erro");
    }
  };

  const apply = async () => {
    if (!c || busy) return;
    setBusy(true);
    setFail("");
    const r = await applyTo([c.id]);
    setBusy(false);
    if (!r.ok) return setFail(r.error);
    toast(`Candidatura enviada à ${c.brand}`);
    reload();
    onApplied?.();
  };

  const missing = !c && !loading;
  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-center sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="campanha-titulo"
        className="nuvi-rise-sheet sq relative flex max-h-[94dvh] w-full max-w-[620px] flex-col overflow-hidden rounded-t-[30px] bg-(--nv-panel) shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] sm:max-h-[90dvh] sm:rounded-[30px]"
      >
        {/* Barra de cima: transparente sobre a capa; ao descer, fica sólida com o nome da campanha. */}
        <div
          className={`absolute inset-x-0 top-0 z-20 flex items-center gap-3 px-4 py-3 transition-[background-color,box-shadow] duration-200 sm:px-5 ${
            compact ? "bg-(--nv-panel)/92 shadow-[0_1px_0_var(--nv-line)] backdrop-blur-xl" : ""
          }`}
        >
          <div className={`flex min-w-0 flex-1 items-center gap-2.5 transition-opacity duration-200 ${compact ? "opacity-100" : "pointer-events-none opacity-0"}`} aria-hidden={!compact}>
            {c && (
              <>
                <span className="sq flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[linear-gradient(160deg,#5DB6F5,#0076E8)] text-[14px] font-bold text-white">
                  {initial(c.brand)}
                </span>
                <span className="truncate text-[15.5px] font-bold">{c.name}</span>
              </>
            )}
          </div>
          {c && (
            <>
              <button type="button" onClick={share} aria-label="Partilhar campanha" className={roundBtn}>
                <HugeiconsIcon icon={Share08Icon} size={18} strokeWidth={2} />
              </button>
              <button type="button" onClick={toggleSave} aria-pressed={isSaved} aria-label={isSaved ? "Tirar das guardadas" : "Guardar campanha"} className={roundBtn}>
                <HugeiconsIcon icon={FavouriteIcon} size={18} strokeWidth={2} className={isSaved ? "fill-[#FF3B5C] text-[#FF3B5C]" : ""} />
              </button>
            </>
          )}
          <button ref={closeBtn} type="button" onClick={onClose} aria-label="Fechar" className={roundBtn}>
            <HugeiconsIcon icon={Cancel01Icon} size={18} strokeWidth={2.2} />
          </button>
        </div>

        <div onScroll={(e) => setCompact(e.currentTarget.scrollTop > 170)} className="nuvi-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {!c ? (
            <div className="px-6 pt-20 pb-16 text-center">
              {missing && error && error !== "Não encontrado." ? (
                <LoadError compact message={error} onRetry={reload} />
              ) : missing ? (
                <>
                  <p id="campanha-titulo" className="text-[18px] font-bold">
                    Campanha não encontrada
                  </p>
                  <p className="mt-1 text-[14px] text-(--nv-text-2)">Esta campanha já fechou ou não existe.</p>
                </>
              ) : (
                <div className="mx-auto flex flex-col items-center gap-3" aria-busy>
                  <span className="h-[76px] w-[76px] animate-pulse rounded-[22px] bg-(--nv-fill) motion-reduce:animate-none" />
                  <span className="h-5 w-48 animate-pulse rounded-full bg-(--nv-fill) motion-reduce:animate-none" />
                  <span className="h-4 w-32 animate-pulse rounded-full bg-(--nv-fill) motion-reduce:animate-none" />
                </div>
              )}
            </div>
          ) : (
            <Body
              c={c}
              full={full}
              onPay={() => paySection.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
              paySection={paySection}
            />
          )}
        </div>

        {c && (
          <Footer c={c} brief={full?.brief} busy={busy} fail={fail} onApply={apply} />
        )}
      </div>
    </div>
  );
}

function Body({ c, full, onPay, paySection }: { c: OpenCampaign; full: Full | null; onPay: () => void; paySection: React.RefObject<HTMLElement | null> }) {
  const b = full?.brief;
  const pays = payParts(c);
  const meta = [typeTitle(c.type), ago(c.createdAt)].filter(Boolean).join(" · ");

  return (
    <>
      {/* Capa: a imagem da marca ou o céu da Nuvi. */}
      <div className="relative aspect-[16/7] w-full overflow-hidden">
        {c.cover ? (
          // A capa vem da própria Nuvi, já reduzida pela marca.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.cover} alt="" className="h-full w-full object-cover" />
        ) : (
          <span aria-hidden className="block h-full w-full bg-[#4FA9EE] bg-[url(/LP.svg)] bg-cover bg-[50%_100%]" />
        )}
        <span aria-hidden className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-(--nv-panel) to-transparent" />
      </div>

      <header className="relative -mt-11 flex flex-col items-center px-5 text-center sm:px-6">
        <span className="sq flex h-[76px] w-[76px] items-center justify-center rounded-[22px] bg-[linear-gradient(160deg,#5DB6F5,#0076E8)] text-[32px] font-bold text-white shadow-[0_0_0_4px_var(--nv-panel),0_12px_28px_-12px_rgba(0,80,170,0.6)]">
          {initial(c.brand)}
        </span>
        <h2 id="campanha-titulo" className="mt-3.5 text-[22px] leading-tight font-bold tracking-[-0.02em] text-balance sm:text-[24px]">
          {c.name}
        </h2>
        <p className="mt-1 text-[14px] text-(--nv-text-2)">
          <span className="font-semibold text-(--nv-text)">{c.brand}</span>
          {meta && ` · ${meta}`}
        </p>
        <button
          type="button"
          onClick={onPay}
          className="sq mt-3.5 inline-flex min-h-10 cursor-pointer flex-wrap items-center justify-center gap-x-1.5 rounded-full bg-(--nv-accent-soft) px-4 py-1.5 text-[14px] text-(--nv-text-2) transition-shadow hover:shadow-[0_0_0_1.5px_#4EA7EB]"
        >
          {pays.length ? (
            pays.map((p, i) => (
              <span key={p.unit} className="whitespace-nowrap">
                {i > 0 && <span className="mr-1.5">+</span>}
                <b className="text-[16px] font-bold text-(--nv-text) tabular-nums">{p.value}</b>
                <span className="ml-0.5">{p.unit}</span>
              </span>
            ))
          ) : (
            <b className="font-bold text-(--nv-text)">Valor a combinar</b>
          )}
          <HugeiconsIcon icon={ArrowDown01Icon} size={16} strokeWidth={2.2} />
        </button>
      </header>

      <div className="flex flex-col gap-7 px-4 pt-7 pb-6 sm:px-6">
        {c.invited && !c.applied && (
          <p className="sq flex items-center gap-2.5 rounded-[18px] bg-(--nv-accent-soft) px-4 py-3 text-[14px] font-semibold">
            <HugeiconsIcon icon={Mail01Icon} size={18} strokeWidth={2} className="shrink-0 text-(--nv-accent)" />
            {c.brand} convidou-te para esta campanha.
          </p>
        )}

        <Block title="O que vais fazer">
          {b ? <Tasks c={c} b={b} /> : <div className={`${card} h-40 animate-pulse motion-reduce:animate-none`} />}
        </Block>

        {c.message && (
          <Block title="Briefing">
            <Brief text={c.message} />
          </Block>
        )}

        {b && b.examples.length > 0 && (
          <Block title="Vídeos de exemplo">
            <Examples campaignId={c.id} items={b.examples} />
          </Block>
        )}

        <Block title="Como és pago" ref={paySection}>
          <PayCard c={c} b={b} />
        </Block>

        {b && <Details c={c} b={b} />}
      </div>
    </>
  );
}

function Block({ title, children, ref }: { title: string; children: ReactNode; ref?: React.Ref<HTMLElement> }) {
  return (
    <section ref={ref} className="scroll-mt-20">
      <h3 className="mb-3 px-1 text-[18px] font-bold tracking-[-0.015em]">{title}</h3>
      {children}
    </section>
  );
}

function Row({ icon, title, body, children }: { icon: IconSvgElement; title: ReactNode; body?: ReactNode; children?: ReactNode }) {
  return (
    <li className="flex items-center gap-3.5 px-4 py-3.5">
      <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[13px] bg-(--nv-accent-soft) text-(--nv-accent)">
        <HugeiconsIcon icon={icon} size={20} strokeWidth={1.9} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-(--nv-text)">{title}</span>
        {(body || children) && (
          <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px] text-(--nv-text-2)">
            {children}
            {body}
          </span>
        )}
      </span>
    </li>
  );
}

function Tasks({ c, b }: { c: OpenCampaign; b: CampaignBrief }) {
  const nets = c.platforms.map((p) => labelOf(PLATFORMS, p));
  const length = [b.duration && labelOf(DURATIONS, b.duration as Duration), b.language && `em ${b.language}`].filter(Boolean).join(", ");
  const dest = DESTINATIONS.find((d) => d.id === (b.destination as Destination));
  return (
    <ul className={`${card} divide-y divide-(--nv-line)`}>
      <Row icon={Video01Icon} title={b.videos > 0 ? `${b.videos} ${b.videos === 1 ? "vídeo" : "vídeos"}` : "Vídeos a combinar"} body={length ? `Vídeos de ${length}` : "A marca diz-te o resto no briefing"} />
      {nets.length > 0 && (
        <Row icon={SentIcon} title={nets.length === 1 ? `Publica no ${nets[0]}` : `Publica em ${nets.length} redes`}>
          <span className="flex items-center gap-1">
            {c.platforms.map((p) => (
              <AppIcon key={p} id={p} size={17} />
            ))}
          </span>
          {nets.length > 1 && <span>{andList(nets)}</span>}
        </Row>
      )}
      {b.access && b.access !== "nenhum" && <Row icon={PackageIcon} title={labelOf(PRODUCT_ACCESS, b.access as ProductAccess)} body="Recebes o produto para o vídeo" />}
      {dest && dest.id !== "nenhum" && <Row icon={Location01Icon} title={`Leva as pessoas para ${dest.id === "whatsapp" ? "o WhatsApp" : dest.id === "loja" ? "a loja ou o site" : "a loja física"}`} body="Mostra no vídeo onde comprar" />}
    </ul>
  );
}

const NET_TILE: Record<string, { name: string; bg: string }> = {
  tiktok: { name: "TikTok", bg: "bg-[radial-gradient(120%_80%_at_20%_10%,#25F4EE55,transparent_55%),radial-gradient(120%_80%_at_90%_100%,#FE2C5566,transparent_55%),linear-gradient(170deg,#1C1C1E,#000)]" },
  instagram: { name: "Instagram", bg: "bg-[linear-gradient(160deg,#FEDA75,#FA7E1E_30%,#D62976_60%,#962FBF_80%,#4F5BD5)]" },
  youtube: { name: "YouTube", bg: "bg-[linear-gradient(165deg,#FF4E45,#C4000B)]" },
  facebook: { name: "Facebook", bg: "bg-[linear-gradient(165deg,#4A95FF,#0A5BC4)]" },
};

/** Os exemplos da marca numa fila que desliza. Cada um abre o vídeo na rede (no telemóvel, na app).
 *  A cor da rede aparece logo; a miniatura entra por cima quando o servidor a encontra. */
function Examples({ campaignId, items }: { campaignId: string; items: ExampleVideo[] }) {
  const { data } = useExampleThumbs(campaignId);
  const byUrl = new Map((data?.items ?? []).map((t) => [t.url, t]));
  return (
    <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6">
      {items.map((e) => (
        <li key={e.url} className="w-[136px] shrink-0 snap-start sm:w-[148px]">
          <ExampleTile e={e} thumb={byUrl.get(e.url)?.thumb ?? null} author={e.handle || byUrl.get(e.url)?.author || ""} />
        </li>
      ))}
    </ul>
  );
}

function ExampleTile({ e, thumb, author }: { e: ExampleVideo; thumb: string | null; author: string }) {
  const t = NET_TILE[e.platform] ?? NET_TILE.tiktok;
  const [shown, setShown] = useState(false);
  const [broken, setBroken] = useState(false);
  const image = thumb && !broken;
  return (
    <a
      href={e.url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Ver exemplo${author ? ` de ${author}` : ""} no ${t.name}`}
      className={`sq group relative flex aspect-[9/16] flex-col justify-between overflow-hidden rounded-[20px] p-3 text-white shadow-[0_10px_24px_-14px_rgba(0,0,0,0.6)] ${t.bg}`}
    >
      {image && (
        <>
          {/* Miniatura do CDN da rede (a CSP deixa passar estes endereços). */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumb}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onLoad={() => setShown(true)}
            onError={() => setBroken(true)}
            className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-500 group-hover:scale-[1.04] motion-reduce:transition-none ${shown ? "opacity-100" : "opacity-0"}`}
          />
          <span aria-hidden className={`absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.25),transparent_30%,transparent_55%,rgba(0,0,0,0.7))] transition-opacity duration-500 ${shown ? "opacity-100" : "opacity-0"}`} />
        </>
      )}
      <span className="sq relative flex h-10 w-10 items-center justify-center rounded-[12px] bg-white shadow-[0_4px_10px_-4px_rgba(0,0,0,0.4)]">
        <AppIcon id={e.platform} size={24} />
      </span>
      <span aria-hidden className="absolute inset-0 m-auto flex h-12 w-12 items-center justify-center rounded-full bg-white/25 backdrop-blur-md transition-transform group-hover:scale-110">
        <HugeiconsIcon icon={PlayIcon} size={22} strokeWidth={2} className="translate-x-px fill-white text-white" />
      </span>
      <span className="relative min-w-0">
        <span className="block truncate text-[13.5px] font-bold drop-shadow">{author || "Ver vídeo"}</span>
        <span className="block text-[11.5px] font-medium text-white/80">no {t.name}</span>
      </span>
    </a>
  );
}

/** O briefing, cortado quando é comprido, com "Ver tudo". */
function Brief({ text }: { text: string }) {
  const long = text.length > 320 || text.split("\n").length > 6;
  const [open, setOpen] = useState(!long);
  return (
    <div className={`${card} relative px-4 py-4 sm:px-5`}>
      <p className={`text-[15px] leading-relaxed whitespace-pre-line break-words ${open ? "" : "line-clamp-6"}`}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen((o) => !o)} className="mt-2 cursor-pointer text-[14px] font-semibold text-(--nv-accent) hover:underline">
          {open ? "Ver menos" : "Ver tudo"}
        </button>
      )}
    </div>
  );
}

function PayCard({ c, b }: { c: OpenCampaign; b?: CampaignBrief }) {
  const cycle = b?.payCycle ? labelOf(PAY_CYCLES, b.payCycle as PayCycle) : "";
  const footer = cycle && (
    <p className="flex items-center gap-2 border-t border-(--nv-line) px-4 py-3 text-[13.5px] text-(--nv-text-2) sm:px-5">
      <HugeiconsIcon icon={Wallet01Icon} size={17} strokeWidth={1.9} className="text-(--nv-accent)" />
      Recebes na carteira Nuvi <b className="font-semibold text-(--nv-text)">{cycle.toLowerCase()}</b>
    </p>
  );

  if ((c.payModel === "views" || c.payModel === "misto") && c.payPer1000 > 0) {
    return (
      <div className={card}>
        <ViewsSimulator per1000={c.payPer1000} fixed={c.payModel === "misto" ? c.payPerVideo : 0} cap={b?.viewsCap ?? 0} />
        {footer}
      </div>
    );
  }

  const videos = b?.videos ?? 0;
  const big =
    c.payModel === "fixo" && c.payPerCreator > 0
      ? { value: fmtKz(c.payPerCreator), label: "pela campanha completa", total: videos > 1 ? `${videos} vídeos incluídos` : "" }
      : c.payPerVideo > 0
        ? { value: fmtKz(c.payPerVideo), label: "por cada vídeo aprovado", total: videos > 1 ? `Até ${fmtKz(c.payPerVideo * videos)} pelos ${videos} vídeos` : "" }
        : null;
  return (
    <div className={card}>
      <div className="px-4 py-5 sm:px-5">
        {big ? (
          <>
            <p className="text-[34px] leading-none font-bold tracking-[-0.03em] tabular-nums">{big.value}</p>
            <p className="mt-1.5 text-[14px] text-(--nv-text-2)">{big.label}</p>
            {big.total && (
              <p className="sq mt-4 inline-flex rounded-full bg-(--nv-accent-soft) px-3 py-1.5 text-[13px] font-semibold text-(--nv-accent)">{big.total}</p>
            )}
          </>
        ) : (
          <>
            <p className="text-[20px] font-bold">Valor a combinar</p>
            <p className="mt-1 text-[14px] text-(--nv-text-2)">Combinas o valor com a marca depois de seres aceite.</p>
          </>
        )}
      </div>
      {footer}
    </div>
  );
}

/** Quanto ganha um vídeo com x visualizações: arrasta no gráfico ou na barra. */
function ViewsSimulator({ per1000, fixed, cap }: { per1000: number; fixed: number; cap: number }) {
  // O eixo vai um pouco além do limite (para se ver onde a linha para) ou até 100 mil.
  const capViews = cap > 0 ? Math.ceil((cap / per1000) * 1000) : 0;
  const max = useMemo(() => {
    const raw = capViews ? capViews * 1.35 : 100_000;
    const step = raw > 200_000 ? 50_000 : raw > 20_000 ? 10_000 : 1_000;
    return Math.max(step, Math.ceil(raw / step) * step);
  }, [capViews]);
  const step = max / 100;
  const [views, setViews] = useState(() => Math.round((capViews ? capViews / 2 : max / 5) / step) * step);
  const earn = (v: number) => fixed + Math.min((v / 1000) * per1000, cap > 0 ? cap : Infinity);
  const top = earn(max);

  // Gráfico em coordenadas 0..100 x 0..40.
  const W = 100;
  const H = 40;
  const y = (v: number) => H - 2 - (earn(v) / (top || 1)) * (H - 6);
  const pts = [0, capViews && capViews < max ? capViews : null, max].filter((v): v is number => v !== null);
  const line = pts.map((v) => `${(v / max) * W},${y(v)}`).join(" ");
  const dotX = (views / max) * W;

  const svg = useRef<SVGSVGElement>(null);
  const pick = (clientX: number) => {
    const r = svg.current?.getBoundingClientRect();
    if (!r) return;
    const f = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    setViews(Math.round((f * max) / step) * step);
  };

  return (
    <div className="px-4 pt-4 pb-4 sm:px-5">
      <p className="text-[14px] text-(--nv-text-2)">
        Com <b className="font-semibold text-(--nv-text) tabular-nums">{COMPACT.format(views)}</b> visualizações
      </p>
      <p className="mt-0.5 text-[34px] leading-none font-bold tracking-[-0.03em] tabular-nums" aria-live="polite">
        {fmtKz(Math.round(earn(views)))}
      </p>
      <p className="mt-1 text-[13px] text-(--nv-text-2)">por vídeo</p>

      <div
        className="relative mt-4 h-36 cursor-ew-resize touch-none select-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          pick(e.clientX);
        }}
        onPointerMove={(e) => e.buttons && pick(e.clientX)}
      >
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden className="absolute inset-0 h-full w-full overflow-visible">
          <defs>
            <linearGradient id="nv-earn" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#4EA7EB" stopOpacity="0.28" />
              <stop offset="1" stopColor="#4EA7EB" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75].map((f) => (
            <line key={f} x1="0" x2={W} y1={H * f} y2={H * f} stroke="var(--nv-line)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          <polygon points={`0,${H} ${line} ${W},${H}`} fill="url(#nv-earn)" />
          <polyline points={line} fill="none" stroke="#4EA7EB" strokeWidth="2.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <line x1={dotX} x2={dotX} y1={y(views)} y2={H} stroke="#4EA7EB" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        </svg>
        {/* O ponto fica fora do SVG para não se esticar com ele. */}
        <span
          aria-hidden
          className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-[#4EA7EB] bg-(--nv-solid) shadow-[0_2px_8px_rgba(0,118,232,0.4)]"
          style={{ left: `${(views / max) * 100}%`, top: `${(y(views) / H) * 100}%` }}
        />
      </div>

      <div className="mt-2 flex justify-between text-[12px] font-medium text-(--nv-text-3) tabular-nums">
        <span>0</span>
        <span>{COMPACT.format(max / 2)}</span>
        <span>{COMPACT.format(max)} views</span>
      </div>
      <label className="mt-3 block">
        <span className="sr-only">Visualizações do vídeo</span>
        <input
          type="range"
          min={0}
          max={max}
          step={step}
          value={views}
          onChange={(e) => setViews(Number(e.target.value))}
          aria-valuetext={`${COMPACT.format(views)} visualizações, ${fmtKz(Math.round(earn(views)))}`}
          className="nuvi-range"
        />
      </label>

      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Fact label="Por 1000 views" value={fmtKz(per1000)} />
        {fixed > 0 && <Fact label="Fixo por vídeo" value={fmtKz(fixed)} />}
        {cap > 0 && <Fact label="Máximo em views" value={fmtKz(cap)} />}
      </dl>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="sq rounded-[14px] bg-(--nv-panel) px-3 py-2.5">
      <dt className="text-[12px] text-(--nv-text-2)">{label}</dt>
      <dd className="text-[15px] font-bold tabular-nums">{value}</dd>
    </div>
  );
}

function Details({ c, b }: { c: OpenCampaign; b: CampaignBrief }) {
  const rows: { icon: IconSvgElement; title: string; body: string }[] = [
    { icon: Location01Icon, title: c.where || "Todo o país", body: "Onde podes estar" },
    ...(b.rights
      ? [
          {
            icon: Shield01Icon,
            title: b.rights === "redes" ? "Só nas tuas redes" : `Anúncios durante ${labelOf(RIGHTS, b.rights as Rights)}`,
            body: b.rights === "redes" ? "A marca não usa o vídeo em anúncios" : "A marca pode usar o teu vídeo em anúncios",
          },
        ]
      : []),
    ...(b.startsOn
      ? [
          {
            icon: Calendar03Icon,
            title: b.endsOn ? `${fmtDate(b.startsOn)} a ${fmtDate(b.endsOn)}` : `A partir de ${fmtDate(b.startsOn)}`,
            body: b.endsOn ? "Datas da campanha" : "Sem data para acabar",
          },
        ]
      : []),
    ...(b.duration ? [{ icon: Clock01Icon, title: labelOf(DURATIONS, b.duration as Duration), body: "Duração de cada vídeo" }] : []),
  ];
  return (
    <Block title="Detalhes">
      <ul className={`${card} divide-y divide-(--nv-line)`}>
        {rows.map((r) => (
          <Row key={r.title} icon={r.icon} title={r.title} body={r.body} />
        ))}
      </ul>
    </Block>
  );
}

function Footer({ c, brief, busy, fail, onApply }: { c: OpenCampaign; brief?: CampaignBrief; busy: boolean; fail: string; onApply: () => void }) {
  const open = brief ? brief.open : true;
  const where = !c.where || c.where === "Todo o país" ? "todo o país" : andList(c.where.split(", "));
  return (
    <div className="relative z-10 border-t border-(--nv-line) bg-(--nv-panel) px-4 pt-3 pb-[max(14px,env(safe-area-inset-bottom))] shadow-[0_-12px_24px_-18px_var(--nv-shadow)] sm:px-6 sm:pb-5">
      {fail && (
        <div className="mb-3">
          <Notice>{fail}</Notice>
        </div>
      )}
      {c.applied ? (
        <div className="flex flex-col items-center gap-2.5 sm:flex-row">
          <span className="sq inline-flex h-12 w-full flex-1 items-center justify-center gap-2 rounded-full bg-[#34C759]/12 text-[15px] font-bold text-(--nv-success)">
            <HugeiconsIcon icon={CheckmarkCircle02Icon} size={19} strokeWidth={2.2} />
            Candidatura enviada
          </span>
          <Link
            href="/criador/campanhas"
            className="sq inline-flex h-12 w-full items-center justify-center rounded-full bg-(--nv-solid) px-5 text-[14.5px] font-semibold shadow-[0_0_0_1px_var(--nv-line-strong)] sm:w-auto"
          >
            As minhas campanhas
          </Link>
        </div>
      ) : open ? (
        <>
          <p className="text-center text-[13px] text-(--nv-text-2)">
            Aberta a criadores de <b className="font-semibold text-(--nv-text)">{where}</b>
          </p>
          {c.endsOn && (
            <p className="mt-0.5 flex items-center justify-center gap-1 text-[13px] font-semibold text-(--nv-text-2)">
              <HugeiconsIcon icon={FlashIcon} size={14} strokeWidth={2.2} className="text-[#FF9F0A]" />
              Candidaturas até {DAY.format(new Date(`${c.endsOn}T12:00:00Z`))}
            </p>
          )}
          <button type="button" onClick={onApply} disabled={busy} className="nuvi-btn sq mt-3 !h-[52px] w-full justify-center !text-[16px]">
            {busy ? "A enviar…" : "Candidatar-me"}
          </button>
        </>
      ) : (
        <p className="py-2 text-center text-[14px] font-semibold text-(--nv-text-2)">Esta campanha já fechou.</p>
      )}
    </div>
  );
}
