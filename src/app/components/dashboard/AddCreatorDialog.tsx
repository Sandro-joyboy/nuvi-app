"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowDown01Icon, BubbleChatIcon, Cancel01Icon, Copy01Icon, Link01Icon, Search01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { CreatorAvatar } from "./MessagesView";
import { useConversations } from "./messages";
import { addToRoster, useRoster } from "./roster";
import { norm } from "./toolbar";
import { useDialog } from "./useDialog";

type View = "escolher" | "mensagens" | "link";

const HEAD: Record<View, { title: string; body?: string }> = {
  escolher: { title: "Adicionar criador", body: "Escolhe como queres adicionar" },
  mensagens: { title: "Adicionar das mensagens" },
  link: { title: "Criar link de convite", body: "Escolhe a validade do link" },
};

const WAYS = [
  { id: "mensagens", icon: BubbleChatIcon, title: "Das mensagens", body: "Junta à tua lista pessoas das tuas conversas." },
  { id: "link", icon: Link01Icon, title: "Link de convite", body: "Partilha um link para criarem conta de criador." },
] as const;

const DAYS = [
  { id: 1, label: "1 dia" },
  { id: 7, label: "7 dias" },
  { id: 14, label: "14 dias" },
  { id: 30, label: "30 dias" },
];

const ghost = "lg-control sq h-11 cursor-pointer rounded-full px-5 text-[14px] font-semibold text-(--nv-text)";

/** Montado só quando aberto, para começar sempre na escolha. */
export default function AddCreatorDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return open ? <Body onClose={onClose} /> : null;
}

function Body({ onClose }: { onClose: () => void }) {
  const [view, setView] = useState<View>("escolher");
  const panel = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useDialog(true, onClose, panel, heading);

  useEffect(() => {
    heading.current?.focus();
  }, [view]);

  const { title, body } = HEAD[view];
  const back = () => setView("escolher");

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-center sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="adicionar-criador"
        className={`sq flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[28px] bg-(--nv-panel) text-(--nv-text) shadow-[0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] sm:rounded-[28px] ${
          view === "escolher" ? "max-w-[640px]" : "max-w-[540px]"
        }`}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-(--nv-line) p-5 sm:px-6">
          <div>
            <h2
              ref={heading}
              id="adicionar-criador"
              tabIndex={-1}
              className="text-[22px] leading-tight font-bold tracking-[-0.025em] outline-none"
            >
              {title}
            </h2>
            {body && <p className="mt-1 text-[13.5px] text-(--nv-text-2)">{body}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            title="Fechar"
            className="lg-control flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text-2)"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
          </button>
        </header>

        {view === "escolher" && (
          <div className="nuvi-step grid grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 sm:p-6">
            {WAYS.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setView(w.id)}
                className="sq cursor-pointer rounded-[20px] bg-(--nv-solid) p-5 text-left shadow-[inset_0_0_0_1px_var(--nv-line-strong)] transition-shadow hover:shadow-[inset_0_0_0_2px_#4EA7EB]"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]">
                  <HugeiconsIcon icon={w.icon} size={22} strokeWidth={1.9} />
                </span>
                <span className="mt-4 block text-[17px] font-bold tracking-[-0.02em]">{w.title}</span>
                <span className="mt-1 block text-[13.5px] leading-snug text-(--nv-text-2)">{w.body}</span>
              </button>
            ))}
          </div>
        )}
        {view === "mensagens" && <FromMessages onBack={back} onDone={onClose} />}
        {view === "link" && <InviteLink onBack={back} />}
      </div>
    </div>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-(--nv-line) p-5 sm:px-6">{children}</footer>;
}

const Failure = ({ children }: { children: ReactNode }) => (
  <p role="alert" className="text-[13px] font-medium text-[#D70015] dark:text-[#FF6961]">
    {children}
  </p>
);

/* ---------------- Das mensagens ---------------- */

function FromMessages({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const conversations = useConversations();
  const roster = useRoster();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [failed, setFailed] = useState(false);

  const added = new Set(roster.map((c) => c.handle));
  const contacts = conversations.filter((c) => !added.has(c.handle));
  const q = norm(query.trim());
  const shown = contacts.filter((c) => !q || norm(`${c.name} ${c.handle}`).includes(q));
  const picked = contacts.filter((c) => selected.includes(c.id));

  const add = () => {
    if (addToRoster(picked.map(({ id, name, handle }) => ({ id, name, handle })))) onDone();
    else setFailed(true);
  };

  return (
    <>
      <div className="shrink-0 px-5 pt-5 sm:px-6">
        <label className="lg-control sq flex h-11 items-center gap-2.5 rounded-full px-4">
          <HugeiconsIcon icon={Search01Icon} size={17} strokeWidth={2} className="shrink-0 text-(--nv-text-3)" />
          <span className="sr-only">Pesquisar contactos</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Nome ou @utilizador"
            className="h-full w-full min-w-0 bg-transparent text-[14px] outline-none placeholder:text-(--nv-text-3)"
          />
        </label>
        <div className="flex justify-between py-3 text-[13px] tabular-nums" aria-live="polite">
          <span className="text-(--nv-text-2)">
            {shown.length} {shown.length === 1 ? "contacto" : "contactos"}
          </span>
          <span className="font-semibold">
            {picked.length} {picked.length === 1 ? "escolhido" : "escolhidos"}
          </span>
        </div>
      </div>

      <div className="min-h-[120px] overflow-y-auto border-t border-(--nv-line) bg-(--nv-fill-2) p-2">
        {shown.length > 0 ? (
          <ul>
            {shown.map((c) => (
              <li key={c.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-[14px] px-3 py-2.5 hover:bg-(--nv-fill)">
                  <input
                    type="checkbox"
                    checked={selected.includes(c.id)}
                    onChange={() => setSelected((s) => (s.includes(c.id) ? s.filter((x) => x !== c.id) : [...s, c.id]))}
                    className="h-[18px] w-[18px] shrink-0 accent-[#4EA7EB]"
                  />
                  <CreatorAvatar name={c.name} size={34} />
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-semibold">{c.name}</span>
                    <span className="block truncate text-[12.5px] text-(--nv-text-2)">{c.handle}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        ) : (
          <div className="py-8 text-center">
            <p className="text-[14.5px] font-semibold">Nenhum contacto encontrado</p>
            <p className="mt-0.5 text-[13px] text-(--nv-text-2)">
              {conversations.length === 0
                ? "Ainda não tens conversas"
                : contacts.length === 0
                  ? "Já adicionaste todos os contactos"
                  : "Experimenta outro nome"}
            </p>
          </div>
        )}
      </div>

      {failed && (
        <div className="px-6 pt-3">
          <Failure>O browser não deixou guardar. Liberta espaço e tenta de novo.</Failure>
        </div>
      )}
      <Footer>
        <button type="button" onClick={onBack} className={ghost}>
          Voltar
        </button>
        <button type="button" disabled={picked.length === 0} onClick={add} className="nuvi-btn-sm sq">
          {picked.length === 0 ? "Adicionar" : `Adicionar ${picked.length} ${picked.length === 1 ? "criador" : "criadores"}`}
        </button>
      </Footer>
    </>
  );
}

/* ---------------- Link de convite ---------------- */

/** Pede um link novo ao servidor, que é quem o assina. */
async function requestLink(days: number): Promise<{ url: string } | { error: string }> {
  try {
    const res = await fetch("/api/invites", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ days }),
    });
    const data = (await res.json()) as { url?: string; error?: string };
    return res.ok && data.url ? { url: data.url } : { error: data.error ?? "Não foi possível criar o link." };
  } catch {
    return { error: "Sem ligação. Verifica a internet e tenta de novo." };
  }
}

function InviteLink({ onBack }: { onBack: () => void }) {
  const [days, setDays] = useState(14);
  const [link, setLink] = useState<{ days: number; url?: string; error?: string } | null>(null);
  const [copied, setCopied] = useState<"sim" | "falhou" | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true; // ignora a resposta se entretanto mudar a validade
    void requestLink(days).then((r) => current && setLink({ days, ...r }));
    return () => {
      current = false;
    };
  }, [days, attempt]);

  // Nunca mostra o link de outra validade enquanto o novo não chega.
  const ready = link?.days === days ? link : null;
  const label = DAYS.find((d) => d.id === days)!.label;

  const copy = async () => {
    if (!ready?.url) return;
    try {
      await navigator.clipboard.writeText(ready.url);
      setCopied("sim");
    } catch {
      setCopied("falhou"); // sem HTTPS ou sem permissão
    }
  };

  return (
    <>
      <div className="nuvi-step flex flex-col gap-4 overflow-y-auto p-5 sm:p-6">
        <Select
          label="Válido durante"
          value={days}
          onChange={(v) => {
            setDays(Number(v));
            setCopied(null);
          }}
        >
          {DAYS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </Select>
        <Select label="Máximo de utilizações" value="sem-limite">
          <option value="sem-limite">Sem limite</option>
          <option disabled>1 utilização (em breve)</option>
          <option disabled>10 utilizações (em breve)</option>
        </Select>

        <div className="border-t border-(--nv-line) pt-4">
          {ready?.error ? (
            <div className="flex items-center justify-between gap-3">
              <Failure>{ready.error}</Failure>
              <button
                type="button"
                onClick={() => {
                  setLink(null);
                  setAttempt((n) => n + 1);
                }}
                className={`${ghost} !h-9 shrink-0 !px-4 !text-[13px]`}
              >
                Tentar de novo
              </button>
            </div>
          ) : (
            <>
              <div className="flex min-h-12 items-center gap-2 rounded-[14px] bg-(--nv-accent-soft) py-1 pr-1 pl-3.5">
                <input
                  readOnly
                  aria-label="Link de convite"
                  value={ready?.url ?? "A criar o link…"}
                  onFocus={(e) => e.target.select()}
                  className="w-full min-w-0 truncate bg-transparent text-[13.5px] text-[#0062C4] outline-none dark:text-[#60B5FF]"
                />
                <button
                  type="button"
                  onClick={copy}
                  disabled={!ready?.url}
                  aria-label="Copiar link"
                  title="Copiar link"
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#0062C4] hover:bg-(--nv-fill) disabled:opacity-40 dark:text-[#60B5FF]"
                >
                  <HugeiconsIcon icon={copied === "sim" ? Tick02Icon : Copy01Icon} size={17} strokeWidth={2} />
                </button>
              </div>
              <p className="mt-2.5 text-[13px] leading-snug text-(--nv-text-2)">
                Expira em {label} e não tem limite de utilizações. Por agora, quem o usar cria conta, mas não entra sozinho na tua lista.
              </p>
            </>
          )}
          {copied === "falhou" && <Failure>Não foi possível copiar. Seleciona o link e copia-o.</Failure>}
        </div>
      </div>
      <Footer>
        <button type="button" onClick={onBack} className={ghost}>
          Voltar
        </button>
        <button type="button" onClick={copy} disabled={!ready?.url} className="nuvi-btn-sm sq">
          <span aria-live="polite">{copied === "sim" ? "Link copiado" : "Copiar link"}</span>
        </button>
      </Footer>
    </>
  );
}

function Select({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string | number;
  onChange?: (v: string) => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-[13.5px] font-semibold">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          className="sq h-12 w-full cursor-pointer appearance-none rounded-[14px] border border-(--nv-line-strong) bg-(--nv-solid) pr-10 pl-4 text-[15px] text-(--nv-text)"
        >
          {children}
        </select>
        <HugeiconsIcon
          icon={ArrowDown01Icon}
          size={17}
          strokeWidth={2}
          className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-(--nv-text-2)"
        />
      </div>
    </div>
  );
}
