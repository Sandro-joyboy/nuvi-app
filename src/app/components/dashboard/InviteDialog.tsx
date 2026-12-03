"use client";

// Convidar um criador para uma campanha aberta. O criador recebe o aviso na Nuvi e por e-mail
// e candidata-se como a qualquer outra campanha.
import Link from "next/link";
import { useRef, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { api, companyPath } from "@/app/components/sync/api";
import type { InviteCampaign } from "@/lib/directory-model";
import { useDialog } from "./useDialog";

export default function InviteDialog({
  creator,
  campaigns,
  invitedTo,
  appliedTo,
  invitesLeft,
  onClose,
  onSent,
}: {
  creator: { name: string; handle: string };
  campaigns: InviteCampaign[];
  invitedTo: string[];
  /** Campanhas a que já se candidatou. */
  appliedTo: string[];
  invitesLeft: number;
  onClose: () => void;
  onSent: (campaignId: string, invitesLeft: number) => void;
}) {
  const panel = useRef<HTMLDivElement>(null);
  useDialog(true, onClose, panel);
  const available = campaigns.filter((c) => !invitedTo.includes(c.id) && !appliedTo.includes(c.id));
  const [picked, setPicked] = useState(available.length === 1 ? available[0].id : "");
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState("");
  const [done, setDone] = useState("");

  const send = async () => {
    if (!picked || busy) return;
    setBusy(true);
    setFail("");
    const r = await api<{ invitesLeft: number }>("POST", companyPath(`/directory/${encodeURIComponent(creator.handle)}/invite`), {
      campaign: picked,
    });
    setBusy(false);
    if (!r.ok || !r.data) return setFail(r.error);
    setDone(campaigns.find((c) => c.id === picked)?.name ?? "a campanha");
    onSent(picked, r.data.invitesLeft);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-center sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="invite-title"
        className="nuvi-step sq flex max-h-[90dvh] w-full max-w-[460px] flex-col rounded-t-[28px] bg-(--nv-panel) p-5 shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] sm:rounded-[28px] sm:p-6"
      >
        <header className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="invite-title" className="text-[20px] font-bold tracking-[-0.02em]">
              Convidar {creator.name}
            </h2>
            <p className="mt-0.5 text-[13px] text-(--nv-text-3)">Recebe o convite na Nuvi e por e-mail, e decide se se candidata.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="lg-control flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text)"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
          </button>
        </header>

        {done ? (
          <div role="status" className="mt-5 flex flex-col items-center gap-3 py-4 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-(--nv-success-soft) text-[#1B7F3A] dark:text-[#34C759]">
              <HugeiconsIcon icon={Tick02Icon} size={24} strokeWidth={2.4} />
            </span>
            <p className="text-[15px] font-semibold">Convite enviado para {done}.</p>
            <p className="text-[13px] text-(--nv-text-3)">Quando se candidatar, aparece em Candidatos.</p>
            <button type="button" onClick={onClose} className="nuvi-btn-sm sq mt-2 !h-11 !px-6">
              Feito
            </button>
          </div>
        ) : campaigns.length === 0 ? (
          <div className="mt-5 rounded-[18px] bg-(--nv-fill) p-4 text-[13.5px] text-(--nv-text-2)">
            <p>Não tens campanhas abertas. Publica uma campanha para poderes convidar criadores.</p>
            <Link href="/campanhas/nova" className="nuvi-btn-sm sq mt-3 inline-flex !h-10 !px-4">
              Criar campanha
            </Link>
          </div>
        ) : (
          <>
            <fieldset className="nuvi-scroll mt-5 -mx-1 flex min-h-0 flex-col gap-2 overflow-y-auto px-1">
              <legend className="mb-2 text-[12.5px] font-semibold text-(--nv-text-2)">Campanha</legend>
              {campaigns.map((c) => {
                const applied = appliedTo.includes(c.id);
                const sent = applied || invitedTo.includes(c.id);
                const sel = picked === c.id;
                return (
                  <label
                    key={c.id}
                    className={`sq flex items-center gap-3 rounded-[16px] px-3.5 py-3 text-[14px] font-semibold transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#4EA7EB] ${
                      sent
                        ? "cursor-default bg-(--nv-fill) text-(--nv-text-3)"
                        : sel
                          ? "cursor-pointer bg-(--nv-accent-soft) shadow-[0_0_0_1.5px_#4EA7EB]"
                          : "cursor-pointer bg-(--nv-fill) hover:shadow-[0_0_0_1px_var(--nv-line-strong)]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="invite-campaign"
                      value={c.id}
                      checked={sel}
                      disabled={sent}
                      onChange={() => setPicked(c.id)}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${sel ? "border-[#4EA7EB] bg-[#4EA7EB]" : "border-(--nv-line-strong)"}`}
                    >
                      {sel && <span className="h-2 w-2 rounded-full bg-white" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    {sent && (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-[#1B7F3A] dark:text-[#34C759]">
                        <HugeiconsIcon icon={Tick02Icon} size={13} strokeWidth={2.4} />
                        {applied ? "Já se candidatou" : "Convidado"}
                      </span>
                    )}
                  </label>
                );
              })}
            </fieldset>
            {fail && <p className="mt-3 text-[13.5px] font-semibold text-(--nv-danger)">{fail}</p>}
            <div className="mt-5 flex items-center justify-between gap-3">
              <p className="text-[12.5px] text-(--nv-text-3) tabular-nums">
                {invitesLeft} {invitesLeft === 1 ? "convite" : "convites"} hoje
              </p>
              <button type="button" onClick={send} disabled={!picked || busy || invitesLeft === 0} className="nuvi-btn-sm sq !h-11 !px-6">
                {busy ? "A enviar…" : "Enviar convite"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
