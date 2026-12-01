"use client";

import { useRef } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { useWorkspaceSettings } from "@/app/components/dashboard/settings";
import { useDialog } from "@/app/components/dashboard/useDialog";
import AppIcon from "@/app/components/AppIcon";
import {
  PLATFORMS,
  labelOf,
  payHeadline,
  plural,
  regionsText,
  typeTitle,
  useCampaigns,
  type SavedCampaign,
} from "./campaigns";

/** Abre em /painel/campanhas?criada=<id>, logo a seguir a criar a campanha. */
export default function CampaignCreatedModal() {
  const id = useSearchParams().get("criada");
  const campaign = useCampaigns().find((c) => c.id === id);
  return campaign ? <Body key={campaign.id} campaign={campaign} /> : null;
}

function Body({ campaign }: { campaign: SavedCampaign }) {
  const router = useRouter();
  const settings = useWorkspaceSettings();
  const ref = useRef<HTMLDivElement>(null);
  // O foco começa no topo: no botão do fundo, o modal abriria já a meio nos ecrãs pequenos.
  const closeBtn = useRef<HTMLButtonElement>(null);
  // Fechar é tirar o ?criada= do URL: recarregar ou voltar atrás não reabre o modal.
  const close = () => router.replace("/painel/campanhas", { scroll: false });
  useDialog(true, close, ref, closeBtn);

  const f = campaign.form;
  const brand = f.brand.trim();
  // O logótipo das Definições só serve se a campanha for dessa mesma marca.
  const logo = settings.companyName.trim().toLowerCase() === brand.toLowerCase() ? settings.companyLogo : null;
  const pay = payHeadline(f);

  return (
    <div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby="created-title"
      aria-describedby="created-desc"
      className="nuvi-ui fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-(--nv-panel) text-(--nv-text)"
    >
      <div
        aria-hidden
        style={{ opacity: "var(--nv-ambient)" }}
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(55%_50%_at_50%_20%,rgba(78,167,235,0.24),transparent_70%),radial-gradient(40%_45%_at_85%_85%,rgba(78,167,235,0.14),transparent_70%),radial-gradient(35%_40%_at_15%_75%,rgba(175,82,222,0.08),transparent_70%)]"
      />

      <button
        ref={closeBtn}
        type="button"
        onClick={close}
        aria-label="Fechar"
        className="lg-control z-10 mt-4 ml-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full sm:mt-6 sm:ml-6"
      >
        <HugeiconsIcon icon={Cancel01Icon} size={17} strokeWidth={2} />
      </button>

      <div className="nuvi-step relative mx-auto flex w-full max-w-[480px] flex-col items-center px-4 pt-2 pb-10 sm:-mt-4">
        <h2
          id="created-title"
          className="text-center text-[32px] leading-[1.08] font-bold tracking-[-0.035em] text-balance sm:text-[40px]"
        >
          A tua campanha{" "}
          <span className="block bg-gradient-to-r from-[#4EA7EB] to-[#0076E8] bg-clip-text pb-1 text-transparent">
            está criada.
          </span>
        </h2>
        <p id="created-desc" className="mt-2 text-center text-[14.5px] text-(--nv-text-2) sm:text-[15px]">
          Nada foi cobrado.
        </p>

        {/* Cartão da campanha */}
        <article className="sq relative mt-6 w-full overflow-hidden rounded-[28px] bg-(--nv-solid) shadow-[0_0_0_0.5px_var(--nv-line),0_24px_60px_-24px_rgba(0,118,232,0.28)]">
          <div className={`relative bg-gradient-to-b from-[#3393EE] to-[#63B7F6] ${f.cover ? "h-[150px] sm:h-[170px]" : "h-[84px]"}`}>
            {f.cover && (
              // eslint-disable-next-line @next/next/no-img-element -- data URL local
              <img src={f.cover} alt="" className="absolute inset-0 h-full w-full object-cover" />
            )}
            <svg
              aria-hidden
              viewBox="0 0 448 28"
              preserveAspectRatio="none"
              className="absolute inset-x-0 -bottom-px h-6 w-full"
            >
              <path d="M0 28C120 2 328 2 448 28Z" fill="var(--nv-solid)" />
            </svg>
            <Link
              replace
              href={`/campanhas/nova?editar=${encodeURIComponent(campaign.id)}`}
              aria-label="Editar campanha"
              title="Editar campanha"
              className="absolute top-3.5 right-3.5 flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#0A0A0A] shadow-[0_4px_12px_rgba(0,0,0,0.14)] transition-transform hover:scale-105 active:scale-95"
            >
              <HugeiconsIcon icon={PencilEdit02Icon} size={16} strokeWidth={2} />
            </Link>
          </div>

          <div className="relative -mt-11 flex flex-col items-center px-5 pb-6 sm:px-6">
            <span
              aria-hidden
              className="flex h-[72px] w-[72px] items-center justify-center overflow-hidden rounded-full border-4 border-(--nv-solid) bg-gradient-to-b from-[#5DB6F5] to-[#0076E8] text-[27px] font-bold text-white shadow-[0_10px_24px_-8px_rgba(0,118,232,0.5)]"
            >
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element -- data URL local
                <img src={logo} alt="" className="h-full w-full object-cover" />
              ) : (
                (brand[0] ?? "N").toUpperCase()
              )}
            </span>
            <p className="mt-2 max-w-full truncate text-[13px] text-(--nv-text-3)">{brand}</p>
            <h3 className="mt-0.5 max-w-full text-center text-[21px] leading-tight font-bold tracking-[-0.025em] break-words">
              {f.name.trim()}
            </h3>
            <p className="mt-2 text-center text-[13px] font-semibold text-[#0076E8] dark:text-[#60B5FF]">
              {plural(f.creators, "criador", "criadores")} · {regionsText(f)}
            </p>

            <dl className="mt-5 grid w-full grid-cols-2 gap-2.5">
              {[
                { label: pay.unit, value: pay.value, big: true },
                { label: "tipo de campanha", value: typeTitle(f.type), big: false },
              ].map((x) => (
                <div
                  key={x.label}
                  className="sq flex min-w-0 flex-col-reverse items-center justify-center gap-1 rounded-[18px] bg-(--nv-fill-2) px-2.5 py-3.5 text-center shadow-[0_0_0_0.5px_var(--nv-line)]"
                >
                  <dt className="text-[12px] text-(--nv-text-3)">{x.label}</dt>
                  <dd
                    className={`max-w-full font-bold tracking-[-0.02em] break-words ${
                      x.big ? "font-title text-[19px] tabular-nums" : "text-[14px] leading-tight"
                    }`}
                  >
                    {x.value}
                  </dd>
                </div>
              ))}
            </dl>
            <ul aria-label="Redes" className="mt-4 flex flex-wrap justify-center gap-2">
              {f.platforms.filter((p) => f.posts[p] > 0).map((p) => (
                <li
                  key={p}
                  className="sq inline-flex h-8 items-center gap-1.5 rounded-full pr-3 pl-1.5 text-[12.5px] font-semibold shadow-[0_0_0_0.5px_var(--nv-line-strong)]"
                >
                  <AppIcon id={p} size={20} />
                  {labelOf(PLATFORMS, p)}
                </li>
              ))}
            </ul>

            <div className="mt-5 w-full border-t border-(--nv-line) pt-4">
              <p className="text-[13.5px] font-bold">O que o criador vai fazer</p>
              <p className="mt-1 line-clamp-4 text-[13.5px] leading-relaxed break-words whitespace-pre-line text-(--nv-text-2)">
                {f.message.trim()}
              </p>
            </div>
          </div>
        </article>

        <button type="button" onClick={close} className="nuvi-btn sq mt-5 w-full !text-[15.5px]">
          Ver campanhas
        </button>
        <Link
          replace
          href="/painel/descobrir"
          className="lg-control sq mt-2 flex h-12 w-full items-center justify-center rounded-full text-[15px] font-semibold"
        >
          Descobrir criadores
        </Link>
      </div>
    </div>
  );
}
