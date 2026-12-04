"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import Link from "next/link";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowUpRight01Icon,
  BubbleChatIcon,
  Building03Icon,
  Camera01Icon,
  Cancel01Icon,
  CheckmarkBadge01Icon,
  Delete02Icon,
  Download01Icon,
  Invoice01Icon,
  Mail01Icon,
  MoneyReceive01Icon,
  Notification02Icon,
  Shield01Icon,
  ShoppingBag01Icon,
  Tick02Icon,
  UserCheck01Icon,
  UserGroupIcon,
  Video01Icon,
  Wallet02Icon,
} from "@hugeicons/core-free-icons";
import AppIcon, { type AppId } from "@/app/components/AppIcon";
import { useDashboard } from "./dashboard-context";
import { initialOf, saveProfile, useProfile } from "./prefs";
import { Avatar } from "./ui";
import {
  clearSettings,
  saveSettings,
  updateSettings,
  useWorkspaceSettings,
  type CompanyStage,
  type NotificationPrefs,
  type NotifyChannel,
} from "./settings";
import GlassIcon from "./GlassIcon";
import { useTrial } from "./trial";
import { requirePlan } from "./plan-gate";
import { api, companyPath } from "@/app/components/sync/api";
import { useCreatorApi } from "@/app/components/creator/data";
import { BANK, PROOF_WHATSAPP_LABEL, PRO_MONTH_KZ, PRO_YEAR_KZ, priceOf, proofLink, type PlanMonths } from "@/lib/billing";
import type { Team, TeamMember, TeamRole } from "@/lib/team";
import type { PlanPayment } from "@/lib/plan-payments";
import DeleteAccountDialog from "@/app/components/auth/DeleteAccount";
import { TwoFactorDialog, useTwoFactor } from "./TwoFactor";
import { useDialog } from "./useDialog";
import PaymentMark from "./PaymentMark";
import { PAYMENT_OPTIONS, clearPaymentMethods } from "./payment-methods";

type Icon = typeof UserCheck01Icon;

/* ================================================================
   Navegação: cada secção tem o seu #hash (link partilhável, "Voltar" funciona)
   ================================================================ */
const SECTIONS = ["perfil", "notificacoes", "empresa", "lojas", "verificacao", "equipa", "plano", "historico"] as const;
type SectionId = (typeof SECTIONS)[number];

const NAV_GROUPS: { group: string; items: { id: SectionId; label: string; icon: Icon }[] }[] = [
  {
    group: "Conta",
    items: [
      { id: "perfil", label: "Perfil", icon: UserCheck01Icon },
      { id: "notificacoes", label: "Notificações", icon: Notification02Icon },
    ],
  },
  {
    group: "Espaço de trabalho",
    items: [
      { id: "empresa", label: "Empresa", icon: Building03Icon },
      { id: "lojas", label: "Lojas", icon: ShoppingBag01Icon },
      { id: "verificacao", label: "Verificação", icon: CheckmarkBadge01Icon },
      { id: "equipa", label: "Equipa", icon: UserGroupIcon },
    ],
  },
  {
    group: "Faturação",
    items: [
      { id: "plano", label: "Plano & Pagamento", icon: Wallet02Icon },
      { id: "historico", label: "Histórico", icon: Invoice01Icon },
    ],
  },
];

function subscribeHash(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

function useSection(): SectionId {
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash.slice(1),
    () => "",
  );
  return ((SECTIONS as readonly string[]).includes(hash) ? hash : "perfil") as SectionId;
}

const STAGES: { value: CompanyStage; label: string }[] = [
  { value: "", label: "Selecionar fase" },
  { value: "inicio", label: "A começar" },
  { value: "crescimento", label: "Em crescimento" },
  { value: "estabelecida", label: "Marca estabelecida" },
  { value: "agencia", label: "Agência" },
];

type NotifyKey = keyof Omit<NotificationPrefs, "all">;
const NOTIFY_GROUPS: { title: string; items: { key: NotifyKey; title: string; body: string; icon: Icon }[] }[] = [
  {
    title: "Criadores",
    items: [
      { key: "messages", title: "Mensagens", body: "Um criador envia-te uma mensagem.", icon: BubbleChatIcon },
      { key: "applicants", title: "Candidaturas e pedidos", body: "Um criador candidata-se ou faz um pedido numa campanha.", icon: UserGroupIcon },
      {
        key: "videoReview",
        title: "Vídeos e publicações",
        body: "Uma entrega fica pronta para rever ou o criador publica o vídeo.",
        icon: Video01Icon,
      },
    ],
  },
  {
    title: "Pagamentos",
    items: [
      {
        key: "payoutReceipts",
        title: "Pagamentos e carregamentos",
        body: "Um carregamento da carteira é confirmado ou um pagamento sai.",
        icon: MoneyReceive01Icon,
      },
    ],
  },
];

const CHANNELS: ({ id: NotifyChannel; label: string; noun: string } & ({ icon: Icon } | { app: AppId }))[] = [
  { id: "email", label: "E-mail", icon: Mail01Icon, noun: "e-mail" },
  { id: "app", label: "Na Nuvi", icon: Notification02Icon, noun: "aviso na Nuvi" },
];

const MOCO_URL = "https://moco-lp.vercel.app/";

const inputCls =
  "sq h-11 w-full rounded-[14px] border border-(--nv-line-strong) bg-(--nv-solid) px-3.5 text-[14.5px] text-(--nv-text) outline-none transition-shadow placeholder:text-(--nv-text-3) focus:border-[#4EA7EB] focus:shadow-[0_0_0_4px_rgba(78,167,235,0.14)]";
const ghostBtn =
  "lg-control sq inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-[13px] font-semibold text-(--nv-text)";

const MAX_IMG_BYTES = 2 * 1024 * 1024;

/** Mesmo formato que o servidor aceita (src/lib/nif.ts). */
const NIF_FORMAT = /^([0-9]{10}|[0-9]{9}[A-Z]{2}[0-9]{3})$/;
interface NifState {
  nif: string | null;
  status: "pendente" | "verificado" | "recusado" | null;
  name: string | null;
  note: string | null;
}
interface PlanSummary {
  plan: "pro" | "vitalicio" | null;
  planUntil: number | null;
  pending: PlanPayment | null;
  history: PlanPayment[];
}
const fmtKz = (n: number) => `${n.toLocaleString("pt-PT")} Kz`;
const cleanDomain = (v: string) =>
  v
    .trim()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");

/* ================================================================
   Página
   ================================================================ */
export default function SettingsView() {
  const section = useSection();
  const [toast, setToast] = useState<string | null>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const pillsRef = useRef<HTMLElement>(null);

  // Mobile: a pílula da secção ativa fica sempre à vista.
  useEffect(() => {
    pillsRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [section]);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2600);
  };

  // O link muda o #hash sozinho; aqui só voltamos ao topo do conteúdo
  // quando se muda de secção a meio da página.
  const scrollTop = () => {
    const top = topRef.current;
    if (top && top.getBoundingClientRect().top < 0) top.scrollIntoView({ block: "start" });
  };

  return (
    <div ref={topRef} className="mx-auto w-full max-w-[1120px] scroll-mt-4">
      {/* Mobile: secções em pílulas horizontais */}
      <nav ref={pillsRef} aria-label="Secções das definições" className="-mx-4 mb-4 overflow-x-auto px-4 pb-1 lg:hidden">
        <ul className="flex w-max gap-1.5">
          {NAV_GROUPS.flatMap((g) => g.items).map((item) => {
            const active = section === item.id;
            return (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  aria-current={active ? "page" : undefined}
                  className={`sq inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap transition-all ${
                    active ? "bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]" : "lg-control text-(--nv-text-2)"
                  }`}
                >
                  <HugeiconsIcon icon={item.icon} size={15} strokeWidth={2} />
                  {item.label}
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[220px_minmax(0,1fr)] xl:gap-12">
        {/* Desktop: menu lateral fixo */}
        <nav aria-label="Secções das definições" className="hidden lg:sticky lg:top-2 lg:block">
          {NAV_GROUPS.map((g) => (
            <div key={g.group} className="mb-5 last:mb-0">
              <p className="px-3 pb-1.5 text-[11.5px] font-semibold text-(--nv-text-3)">{g.group}</p>
              <ul className="flex flex-col gap-0.5">
                {g.items.map((item) => {
                  const active = section === item.id;
                  return (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        onClick={scrollTop}
                        aria-current={active ? "page" : undefined}
                        className={`sq flex items-center gap-2.5 rounded-[14px] px-3 py-2 text-[13.5px] font-semibold transition-all ${
                          active ? "lg-control text-(--nv-text)" : "text-(--nv-text-2) hover:bg-(--nv-fill) hover:text-(--nv-text)"
                        }`}
                      >
                        <HugeiconsIcon
                          icon={item.icon}
                          size={17}
                          strokeWidth={active ? 2.1 : 1.8}
                          className={active ? "text-[#0076E8] dark:text-[#60B5FF]" : "text-(--nv-text-3)"}
                        />
                        {item.label}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Conteúdo */}
        <div key={section} className="nuvi-step min-w-0 max-w-[720px] pb-6">
          {section === "perfil" && <ProfileSection onSaved={flash} />}
          {section === "notificacoes" && <NotificationsSection />}
          {section === "empresa" && <CompanySection onSaved={flash} />}
          {section === "lojas" && <StoresSection onSaved={flash} />}
          {section === "verificacao" && <VerificationSection onSaved={flash} />}
          {section === "equipa" && <TeamSection onSaved={flash} />}
          {section === "plano" && <PlanSection />}
          {section === "historico" && <HistorySection />}
        </div>
      </div>

      {toast && (
        <div
          role="status"
          className="nuvi-pop sq fixed top-4 left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full bg-(--nv-glass-strong) px-4 py-2.5 text-[13.5px] font-semibold text-(--nv-text) shadow-[inset_0_1px_0_var(--nv-glass-edge),0_0_0_0.5px_var(--nv-line),0_14px_34px_-12px_var(--nv-shadow)] backdrop-blur-2xl"
        >
          <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.6} className="text-[#34C759]" />
          {toast}
        </div>
      )}
    </div>
  );
}

/* ================================================================
   1. PERFIL
   ================================================================ */
function ProfileSection({ onSaved }: { onSaved: (msg: string) => void }) {
  const profile = useProfile();
  const settings = useWorkspaceSettings();
  // A chave remonta o formulário quando os dados guardados mudam
  // (ex.: chegam do localStorage depois da hidratação).
  const key = `${profile.name}|${profile.photo?.length ?? 0}|${settings.email}`;
  return (
    <>
      <ProfileForm key={key} onSaved={onSaved} />
      <SecurityGroup />
      <DeleteGroup />
    </>
  );
}

function ProfileForm({ onSaved }: { onSaved: (msg: string) => void }) {
  const profile = useProfile();
  const settings = useWorkspaceSettings();
  const [name, setName] = useState(profile.name);
  const [photo, setPhoto] = useState<string | null>(profile.photo);
  const [email, setEmail] = useState(settings.email);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const dirty = name !== profile.name || photo !== profile.photo || email !== settings.email;
  const reset = () => {
    setName(profile.name);
    setPhoto(profile.photo);
    setEmail(settings.email);
    setPhotoError(null);
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) return setPhotoError("Escolhe uma imagem PNG, JPG ou WebP.");
    if (file.size > MAX_IMG_BYTES) return setPhotoError("A imagem tem mais de 2 MB.");
    setPhotoError(null);
    const reader = new FileReader();
    reader.onload = () => setPhoto(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!dirty || !name.trim()) return;
        saveProfile({ name: name.trim(), photo });
        updateSettings({ email: email.trim() });
        onSaved("Perfil guardado");
      }}
    >
      <SectionHeader title="Perfil" subtitle="O teu nome, foto e como os criadores te veem nas mensagens." />

      <Group>
        <div className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="group relative h-16 w-16 shrink-0 cursor-pointer rounded-full"
            aria-label="Mudar foto de perfil"
          >
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- data URL local
              <img src={photo} alt="" className="h-16 w-16 rounded-full object-cover" />
            ) : (
              <Avatar profile={{ name, photo: null }} size={64} />
            )}
            <span className="absolute right-0 bottom-0 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#0076E8] shadow-[0_0_0_0.5px_rgba(15,23,42,0.12),0_2px_6px_-1px_rgba(15,23,42,0.25)] transition-transform group-hover:scale-105">
              <HugeiconsIcon icon={Camera01Icon} size={12} strokeWidth={2.2} />
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              onFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} className={ghostBtn}>
                Mudar foto
              </button>
              {photo && (
                <button type="button" onClick={() => setPhoto(null)} className={`${ghostBtn} !text-[#FF3B30]`}>
                  Remover
                </button>
              )}
            </div>
            <p className={`mt-1.5 text-[12px] ${photoError ? "font-medium text-[#FF3B30]" : "text-(--nv-text-3)"}`}>
              {photoError ?? "PNG, JPG ou WebP, até 2 MB."}
            </p>
          </div>
        </div>
      </Group>

      <Group title="Dados pessoais">
        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5">
          <Field label="O teu nome" required>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Sandro Vieira" autoComplete="name" className={inputCls} />
          </Field>
          <Field label="E-mail">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nome@empresa.ao"
              autoComplete="email"
              className={inputCls}
            />
          </Field>
        </div>
      </Group>

      <SaveBar dirty={dirty} disabled={!name.trim()} onDiscard={reset} />
    </form>
  );
}

function SecurityGroup() {
  const { status, error, reload } = useTwoFactor();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Group title="Segurança" subtitle="Como proteges o acesso à tua conta.">
        <Row
          icon={Mail01Icon}
          title="Entrar com código por e-mail"
          body="Um código de 6 dígitos, que expira após 5 tentativas erradas."
          control={<StatusPill tone="success">Ativo</StatusPill>}
        />
        <Row
          icon={Shield01Icon}
          title="Verificação em dois passos"
          body={
            status?.enabled
              ? `Ativa. ${status.recoveryLeft === 1 ? "Resta 1 código" : `Restam ${status.recoveryLeft} códigos`} de recuperação.`
              : (error ?? "Pede um código da tua app autenticadora ao entrar.")
          }
          muted={!status?.enabled}
          control={
            <button type="button" disabled={!status && !error} onClick={() => (status ? setOpen(true) : reload())} className={ghostBtn}>
              {status ? (status.enabled ? "Gerir" : "Ativar") : error ? "Tentar de novo" : "A carregar…"}
            </button>
          }
        />
      </Group>
      {open && status && <TwoFactorDialog status={status} onClose={() => setOpen(false)} onChanged={reload} />}
    </>
  );
}

function DeleteGroup() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Group title="Apagar conta" subtitle="Apaga os teus dados da Nuvi. Não dá para desfazer.">
        <Row
          icon={Delete02Icon}
          title="Apagar a conta e os dados"
          body="O que outras contas precisam de guardar fica, mas sem o teu nome."
          muted
          control={
            <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className={`${ghostBtn} !text-[#D70015] dark:!text-[#FF6961]`}>
              Apagar
            </button>
          }
        />
      </Group>
      {open && <DeleteAccountDialog role="marca" onClose={() => setOpen(false)} />}
    </>
  );
}

/* ================================================================
   2. NOTIFICAÇÕES (guardam-se ao mudar)
   ================================================================ */
function NotificationsSection() {
  const settings = useWorkspaceSettings();
  const [channel, setChannel] = useState<NotifyChannel>("email");
  const current = settings.notifications[channel];
  const meta = CHANNELS.find((c) => c.id === channel)!;

  const setPrefs = (next: NotificationPrefs) => saveSettings({ ...settings, notifications: { ...settings.notifications, [channel]: next } });

  const toggleAll = () => {
    const v = !current.all;
    setPrefs({ ...current, all: v, messages: v, applicants: v, videoReview: v, payoutReceipts: v });
  };

  const toggle = (key: NotifyKey) => {
    const next = { ...current, [key]: !current[key] };
    const allOn = NOTIFY_GROUPS.every((g) => g.items.every((i) => next[i.key]));
    setPrefs({ ...next, all: allOn });
  };

  return (
    <>
      <SectionHeader title="Notificações" subtitle="Escolhe o que te avisamos por e-mail e no sino da Nuvi." />

      {/* Canal: separadores com sublinhado */}
      <div role="tablist" aria-label="Canal" className="mb-5 flex gap-1 border-b border-(--nv-line)">
        {CHANNELS.map((c) => {
          const sel = channel === c.id;
          return (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={sel}
              onClick={() => setChannel(c.id)}
              className={`-mb-px flex cursor-pointer items-center gap-1.5 border-b-2 px-3 pt-1 pb-2.5 text-[14px] font-semibold transition-colors ${
                sel ? "border-[#0076E8] text-(--nv-text) dark:border-[#60B5FF]" : "border-transparent text-(--nv-text-3) hover:text-(--nv-text)"
              }`}
            >
              {"app" in c ? <AppIcon id={c.app} size={18} /> : <HugeiconsIcon icon={c.icon} size={16} strokeWidth={1.9} />}
              {c.label}
            </button>
          );
        })}
      </div>

      <Group>
        <Row
          {...("app" in meta ? { media: <AppIcon id={meta.app} size={36} /> } : { icon: meta.icon })}
          title={`Tudo por ${meta.noun}`}
          body="Interruptor geral para todos os avisos abaixo."
          muted={!current.all}
          control={<Switch checked={current.all} label={`Tudo por ${meta.noun}`} onToggle={toggleAll} />}
        />
      </Group>

      {NOTIFY_GROUPS.map((g) => (
        <Group key={g.title} title={g.title}>
          {g.items.map((item) => (
            <Row
              key={item.key}
              icon={item.icon}
              title={item.title}
              body={item.body}
              muted={!current[item.key]}
              control={<Switch checked={current[item.key]} label={item.title} onToggle={() => toggle(item.key)} />}
            />
          ))}
        </Group>
      ))}
    </>
  );
}

/* ================================================================
   3. EMPRESA
   ================================================================ */
type CompanyForm = Pick<
  ReturnType<typeof useWorkspaceSettings>,
  "companyName" | "companyLogo" | "companyAbout" | "companyStage" | "website" | "phone" | "address" | "instagram" | "tiktok" | "linkedin" | "whatsapp"
>;

const pickCompany = (s: CompanyForm): CompanyForm => ({
  companyName: s.companyName,
  companyLogo: s.companyLogo,
  companyAbout: s.companyAbout,
  companyStage: s.companyStage,
  website: s.website,
  phone: s.phone,
  address: s.address,
  instagram: s.instagram,
  tiktok: s.tiktok,
  linkedin: s.linkedin,
  whatsapp: s.whatsapp,
});

function CompanySection({ onSaved }: { onSaved: (msg: string) => void }) {
  const settings = useWorkspaceSettings();
  const saved = pickCompany(settings);
  const key = Object.values(saved)
    .map((v) => (typeof v === "string" && v.length > 200 ? v.length : v))
    .join("|");
  return (
    <>
      <CompanyFormView key={key} saved={saved} onSaved={onSaved} />
      <DangerZone onSaved={onSaved} />
    </>
  );
}

function CompanyFormView({ saved, onSaved }: { saved: CompanyForm; onSaved: (msg: string) => void }) {
  const [form, setForm] = useState<CompanyForm>(saved);
  const logoRef = useRef<HTMLInputElement>(null);
  const set = <K extends keyof CompanyForm>(k: K, v: CompanyForm[K]) => setForm((p) => ({ ...p, [k]: v }));
  const dirty = (Object.keys(saved) as (keyof CompanyForm)[]).some((k) => saved[k] !== form[k]);

  const onLogo = (file: File | undefined) => {
    if (!file || !file.type.startsWith("image/") || file.size > MAX_IMG_BYTES) return;
    const reader = new FileReader();
    reader.onload = () => set("companyLogo", typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  };

  const text = (k: keyof CompanyForm, label: string, placeholder: string, opts: { type?: string; className?: string; required?: boolean } = {}) => (
    <Field label={label} required={opts.required} className={opts.className}>
      <input
        type={opts.type ?? "text"}
        value={(form[k] as string) ?? ""}
        onChange={(e) => set(k, e.target.value as never)}
        placeholder={placeholder}
        className={inputCls}
      />
    </Field>
  );

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!dirty || !form.companyName.trim()) return;
        updateSettings({ ...form, companyName: form.companyName.trim(), website: cleanDomain(form.website) });
        onSaved("Dados da empresa guardados");
      }}
    >
      <SectionHeader title="Empresa" subtitle="Como a tua marca aparece para os criadores." />

      <Group title="Logótipo">
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
          <div className="flex items-center gap-3.5">
            {form.companyLogo ? (
              // eslint-disable-next-line @next/next/no-img-element -- data URL local
              <img src={form.companyLogo} alt="" className="sq h-14 w-14 rounded-[16px] object-cover" />
            ) : (
              <span className="sq flex h-14 w-14 items-center justify-center rounded-[16px] bg-gradient-to-b from-[#4EA7EB] to-[#0076E8] text-[20px] font-bold text-white">
                {initialOf(form.companyName, "N")}
              </span>
            )}
            <div>
              <p className="text-[14px] font-semibold text-(--nv-text)">Logótipo da marca</p>
              <p className="text-[12px] text-(--nv-text-3)">PNG, JPG ou SVG, até 2 MB</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => logoRef.current?.click()} className={ghostBtn}>
              {form.companyLogo ? "Substituir" : "Carregar"}
            </button>
            {form.companyLogo && (
              <button type="button" onClick={() => set("companyLogo", null)} className={`${ghostBtn} !text-[#FF3B30]`}>
                Remover
              </button>
            )}
          </div>
          <input
            ref={logoRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              onLogo(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </div>
      </Group>

      <Group title="Detalhes" subtitle="Nome, contacto e onde estão.">
        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5">
          {text("companyName", "Nome da empresa", "Ex.: Moco", { required: true })}
          <Field label="Fase da empresa">
            <select
              value={form.companyStage}
              onChange={(e) => set("companyStage", e.target.value as CompanyStage)}
              className={`${inputCls} cursor-pointer`}
            >
              {STAGES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          {text("website", "Website", "minhamarca.ao")}
          {text("phone", "Telefone", "+244 923 000 000", { type: "tel" })}
          {text("address", "Endereço", "Ex.: Talatona, Luanda", { className: "sm:col-span-2" })}
          <Field label="Sobre a marca" className="sm:col-span-2">
            <textarea
              value={form.companyAbout}
              maxLength={500}
              rows={3}
              onChange={(e) => set("companyAbout", e.target.value)}
              placeholder="O que vendes e para quem, em poucas linhas. Os criadores veem isto."
              className={`${inputCls} !h-auto min-h-[88px] resize-y py-3 leading-relaxed`}
            />
          </Field>
        </div>
      </Group>

      <Group title="Redes sociais" subtitle="Onde os criadores encontram a tua marca.">
        {SOCIALS.map((n) => (
          <SocialRow key={n.key} net={n} value={form[n.key]} onChange={(v) => set(n.key, v)} />
        ))}
      </Group>

      <SaveBar dirty={dirty} disabled={!form.companyName.trim()} onDiscard={() => setForm(saved)} />
    </form>
  );
}

const SOCIALS: { key: "instagram" | "tiktok" | "whatsapp" | "linkedin"; label: string; app: AppId | null; prefix: string; type: string }[] = [
  { key: "instagram", label: "Instagram", app: "instagram", prefix: "@", type: "text" },
  { key: "tiktok", label: "TikTok", app: "tiktok", prefix: "@", type: "text" },
  { key: "whatsapp", label: "WhatsApp Business", app: "whatsapp-business", prefix: "", type: "tel" },
  { key: "linkedin", label: "LinkedIn", app: null, prefix: "linkedin.com/", type: "text" },
];

/** Uma rede: vazia mostra "Adicionar"; com valor (ou a adicionar) mostra o campo, sem exemplos falsos lá dentro. */
function SocialRow({ net, value, onChange }: { net: (typeof SOCIALS)[number]; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const id = `social-${net.key}`;
  const shown = open || !!value;
  const icon = net.app ? (
    <AppIcon id={net.app} size={36} />
  ) : (
    <span aria-hidden className="sq flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[#0A66C2] text-[15px] font-bold text-white">
      in
    </span>
  );
  return (
    <div className="flex items-center gap-3.5 px-4 py-3 sm:px-5">
      {icon}
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className={`block text-[14px] font-semibold text-(--nv-text) ${shown ? "mb-1" : ""}`}>
          {net.label}
        </label>
        {shown ? (
          <div className="sq flex h-10 items-center rounded-[12px] border border-(--nv-line-strong) bg-(--nv-solid) pl-3 focus-within:border-[#4EA7EB] focus-within:shadow-[0_0_0_4px_rgba(78,167,235,0.14)]">
            {net.prefix && <span className="shrink-0 text-[14px] text-(--nv-text-3)">{net.prefix}</span>}
            <input
              id={id}
              type={net.type}
              value={net.prefix === "@" ? value.replace(/^@+/, "") : value}
              onChange={(e) => {
                setOpen(true); // apagar tudo não fecha o campo a meio
                const v = net.prefix === "@" ? e.target.value.replace(/^@+/, "").trim() : e.target.value;
                onChange(net.prefix === "@" && v ? `@${v}` : v);
              }}
              autoFocus={open && !value}
              autoComplete="off"
              className="h-full min-w-0 flex-1 bg-transparent pr-3 text-[14.5px] text-(--nv-text) outline-none"
            />
          </div>
        ) : (
          <p className="text-[12.5px] text-(--nv-text-3)">Por adicionar</p>
        )}
      </div>
      {shown ? (
        <IconAction
          label={`Remover ${net.label}`}
          icon={Delete02Icon}
          onClick={() => {
            onChange("");
            setOpen(false);
          }}
        />
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={ghostBtn}>
          <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2.4} className="text-[#0076E8]" />
          Adicionar
        </button>
      )}
    </div>
  );
}

function DangerZone({ onSaved }: { onSaved: (msg: string) => void }) {
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="mt-10 border-t border-(--nv-line) pt-6">
      <h3 className="text-[15px] font-bold text-[#D70015] dark:text-[#FF6961]">Zona de perigo</h3>
      <p className="mt-0.5 text-[12.5px] text-(--nv-text-3)">Não dá para desfazer.</p>
      <div className="sq mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-[#FF3B30]/20 bg-[#FF3B30]/[0.06] p-4">
        <div>
          <p className="text-[14px] font-semibold text-(--nv-text)">Apagar dados do espaço de trabalho</p>
          <p className="mt-0.5 text-[12.5px] text-(--nv-text-3)">
            Remove as definições desta empresa: dados, lojas, equipa e preferências. As campanhas e mensagens ficam.
          </p>
        </div>
        {confirm ? (
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setConfirm(false)} className={ghostBtn}>
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                clearPaymentMethods();
                clearSettings();
                setConfirm(false);
                onSaved("Dados apagados");
              }}
              className="sq h-9 cursor-pointer rounded-full bg-[#FF3B30] px-4 text-[13px] font-semibold text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)] transition-transform active:scale-95"
            >
              Apagar de vez
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            className="sq h-9 cursor-pointer rounded-full bg-[#FF3B30] px-4 text-[13px] font-semibold text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)] transition-transform active:scale-95"
          >
            Apagar dados
          </button>
        )}
      </div>
    </div>
  );
}

/* ================================================================
   4. LOJAS
   ================================================================ */
function StoresSection({ onSaved }: { onSaved: (msg: string) => void }) {
  const settings = useWorkspaceSettings();
  const [mocoOpen, setMocoOpen] = useState(false);
  const stores = settings.mocoStores;

  return (
    <>
      <SectionHeader title="Lojas" subtitle="Guarda o endereço da tua loja para o usares nas campanhas." />

      {/* Moco */}
      <div className="lg-surface sq relative mb-6 overflow-hidden rounded-[24px]">
        <div aria-hidden className="pointer-events-none absolute -top-20 -right-16 h-56 w-56 rounded-full bg-[#0A5CFF]/15 blur-3xl" />
        <div className="relative flex flex-wrap items-start gap-4 p-5 sm:p-6">
          <Image
            src="/brands/moco.png"
            alt="Moco"
            width={56}
            height={56}
            className="sq h-14 w-14 shrink-0 rounded-[16px] shadow-[0_8px_20px_-8px_rgba(10,92,255,0.6)]"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[17px] font-bold tracking-[-0.02em] text-(--nv-text)">Moco</h3>
              <StatusPill tone={stores.length ? "success" : "neutral"}>
                {stores.length === 0 ? "Sem lojas" : `${stores.length} ${stores.length === 1 ? "loja guardada" : "lojas guardadas"}`}
              </StatusPill>
            </div>
            <p className="mt-1 text-[13.5px] leading-snug text-(--nv-text-2)">
              Loja online, pagamentos, faturação AGT e stock num só lugar. Guarda aqui as tuas lojas para as teres sempre à mão.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setMocoOpen(true)} className="nuvi-btn-sm sq !h-10 !gap-1.5 !px-5 !text-[13.5px]">
                <HugeiconsIcon icon={Add01Icon} size={15} strokeWidth={2.4} />
                Guardar loja Moco
              </button>
              <a href={MOCO_URL} target="_blank" rel="noopener noreferrer" className={`${ghostBtn} !h-10`}>
                Conhecer a Moco
                <HugeiconsIcon icon={ArrowUpRight01Icon} size={14} strokeWidth={2.1} />
              </a>
            </div>
          </div>
        </div>

        {stores.length > 0 ? (
          <ul className="relative divide-y divide-(--nv-line) border-t border-(--nv-line)">
            {stores.map((store) => (
              <li key={store.id} className="flex items-center justify-between gap-3 px-5 py-3 sm:px-6">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-(--nv-text)">{store.name}</p>
                  <a
                    href={`https://${store.domain}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate text-[12.5px] text-(--nv-text-3) hover:text-[#0076E8] hover:underline"
                  >
                    {store.domain}
                  </a>
                </div>
                <div className="flex items-center gap-1.5">
                  <StatusPill tone="neutral">Guardada</StatusPill>
                  <IconAction
                    label={`Remover ${store.name}`}
                    icon={Delete02Icon}
                    onClick={() => {
                      updateSettings({ mocoStores: stores.filter((s) => s.id !== store.id) });
                      onSaved("Loja removida");
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="relative border-t border-(--nv-line) px-5 py-3.5 text-[12.5px] text-(--nv-text-3) sm:px-6">
            Ainda não tens loja?{" "}
            <a href={MOCO_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0076E8] hover:underline dark:text-[#60B5FF]">
              Cria a tua grátis na Moco
            </a>{" "}
            e guarda aqui o endereço.
          </p>
        )}
      </div>

      <FormModal
        open={mocoOpen}
        title="Guardar loja Moco"
        subtitle="Indica o endereço da tua loja na Moco."
        submitLabel="Guardar loja"
        onClose={() => setMocoOpen(false)}
        fields={[
          { name: "domain", label: "Endereço da loja", placeholder: "minhaloja.moco.ao", required: true },
          { name: "name", label: "Nome da loja", placeholder: "Ex.: Minha Loja" },
        ]}
        footnote={
          <>
            Ainda não tens loja?{" "}
            <a href={MOCO_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#0076E8] hover:underline dark:text-[#60B5FF]">
              Cria grátis na Moco
            </a>
          </>
        }
        onSubmit={(v) => {
          const domain = cleanDomain(v.domain);
          if (!domain) return false;
          const name = v.name.trim() || domain.split(".")[0] || "Loja Moco";
          updateSettings({ mocoStores: [...stores, { id: crypto.randomUUID(), name, domain, connectedAt: new Date().toISOString() }] });
          onSaved("Loja Moco guardada");
          return true;
        }}
      />
    </>
  );
}

/* ================================================================
   5. VERIFICAÇÃO (NIF em Angola)
   ================================================================ */
function VerificationSection({ onSaved }: { onSaved: (msg: string) => void }) {
  const settings = useWorkspaceSettings();
  const state = useCreatorApi<NifState>(companyPath("/nif"));
  const [typed, setTyped] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const s = state.data;
  const value = typed ?? s?.nif ?? settings.nif ?? "";
  const clean = value.replace(/[\s.-]/g, "").toUpperCase();
  const valid = NIF_FORMAT.test(clean);
  const same = clean === s?.nif && s?.status !== "recusado";

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid || same || busy) return;
    setBusy(true);
    setError("");
    const r = await api<NifState>("PUT", companyPath("/nif"), { nif: clean });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    updateSettings({ nif: clean });
    setTyped(null);
    state.reload();
    onSaved("NIF enviado para verificação");
  };

  return (
    <>
      <SectionHeader title="Verificação" subtitle="O NIF da empresa, confirmado na AGT. Aparece nas faturas e dá confiança aos criadores." />
      {s?.nif && s.status && (
        <Group>
          <Row
            icon={CheckmarkBadge01Icon}
            muted={s.status !== "verificado"}
            title={
              s.status === "verificado" ? `NIF ${s.nif} verificado na AGT` : s.status === "pendente" ? `NIF ${s.nif} em verificação` : `NIF ${s.nif} não confirmado`
            }
            body={
              s.status === "verificado"
                ? (s.name ?? "Confirmado no portal da AGT.")
                : s.status === "pendente"
                  ? "Estamos a confirmar no portal da AGT. Recebes um aviso quando estiver feito."
                  : (s.note ?? "Não encontrámos este NIF na AGT. Confirma e envia de novo.")
            }
            control={
              s.status === "verificado" ? (
                <StatusPill tone="success">Verificado</StatusPill>
              ) : s.status === "pendente" ? (
                <StatusPill tone="warning">Em verificação</StatusPill>
              ) : (
                <StatusPill tone="neutral">Recusado</StatusPill>
              )
            }
          />
        </Group>
      )}
      <Group>
        <form onSubmit={submit} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:p-5">
          <Field label="NIF da empresa" className="flex-1">
            <input
              value={value}
              onChange={(e) => {
                setTyped(e.target.value);
                setError("");
              }}
              inputMode="text"
              autoCapitalize="characters"
              maxLength={20}
              aria-invalid={!!value && !valid}
              aria-describedby="nif-help"
              className={inputCls}
            />
            <span id="nif-help" className={`mt-1.5 block text-[12px] ${value && !valid ? "text-[#D70015] dark:text-[#FF6961]" : "text-(--nv-text-3)"}`}>
              {value && !valid
                ? "O NIF de uma empresa tem 10 algarismos. Em nome individual, é o n.º do BI (9 algarismos, 2 letras, 3 algarismos)."
                : "10 algarismos para empresas, ou o n.º do BI para empresários em nome individual."}
            </span>
          </Field>
          <button type="submit" disabled={!valid || same || busy} className="nuvi-btn-sm sq !h-11 shrink-0 !px-6 sm:mt-[26px]">
            {busy ? "A enviar…" : s?.status === "recusado" && clean === s.nif ? "Enviar de novo" : "Verificar NIF"}
          </button>
        </form>
        {error && (
          <p role="alert" className="px-4 pb-4 text-[13px] font-medium text-[#D70015] sm:px-5 dark:text-[#FF6961]">
            {error}
          </p>
        )}
      </Group>
    </>
  );
}

/* ================================================================
   6. EQUIPA
   ================================================================ */
function TeamSection({ onSaved }: { onSaved: (msg: string) => void }) {
  const team = useCreatorApi<Team>(companyPath("/team"));
  const profile = useProfile();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<TeamRole>("gestor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const t = team.data;
  const canManage = t?.me === "dono" || t?.me === "admin";
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const invite = async () => {
    setBusy(true);
    setError("");
    const to = email.trim().toLowerCase();
    const r = await api("POST", companyPath("/team"), { email: to, role });
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setEmail("");
    team.reload();
    onSaved(`Convite enviado para ${to}`);
  };

  const remove = async (m: TeamMember) => {
    const r = await api("DELETE", companyPath(`/team/${m.id}`));
    if (!r.ok) return setError(r.error);
    team.reload();
    onSaved(m.status === "ativo" ? "Pessoa removida da equipa" : "Convite cancelado");
  };

  return (
    <>
      <SectionHeader title="Equipa" subtitle="Convida quem trabalha contigo. Cada pessoa entra na Nuvi com o próprio e-mail." />

      {canManage && (
        <Group title="Convidar pessoa">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (emailOk && !busy) requirePlan(() => void invite());
            }}
            className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_200px_auto] sm:items-end sm:p-5"
          >
            <Field label="E-mail">
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
                autoComplete="off"
                className={inputCls}
              />
            </Field>
            <Field label="Função">
              <select value={role} onChange={(e) => setRole(e.target.value as TeamRole)} className={`${inputCls} cursor-pointer`}>
                <option value="gestor">Gestor</option>
                <option value="admin">Administrador</option>
              </select>
            </Field>
            <button type="submit" disabled={!emailOk || busy} className="nuvi-btn-sm sq !h-11 !px-6">
              <HugeiconsIcon icon={Mail01Icon} size={16} strokeWidth={2} />
              {busy ? "A enviar…" : "Convidar"}
            </button>
            <p className="text-[12px] leading-snug text-(--nv-text-3) sm:col-span-3">
              {role === "admin"
                ? "Administrador: faz tudo, incluindo convidar e remover pessoas."
                : "Gestor: campanhas, criadores, vídeos e mensagens. Não mexe na equipa."}{" "}
              O convite vale 7 dias.
            </p>
          </form>
          {error && (
            <p role="alert" className="px-4 pb-4 text-[13px] font-medium text-[#D70015] sm:px-5 dark:text-[#FF6961]">
              {error}
            </p>
          )}
        </Group>
      )}

      <div className="lg-surface sq overflow-hidden rounded-[22px]">
        <div className="hidden grid-cols-[minmax(0,1fr)_130px_140px_40px] gap-3 border-b border-(--nv-line) px-5 py-2.5 text-[12px] font-semibold text-(--nv-text-3) sm:grid">
          <span>Membro</span>
          <span>Função</span>
          <span>Estado</span>
          <span />
        </div>
        {team.loading && !t ? (
          <div className="flex flex-col gap-3 p-5" aria-busy="true" aria-label="A carregar a equipa">
            {[0, 1].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded-[12px] bg-(--nv-fill)" />
            ))}
          </div>
        ) : !t ? (
          <p className="p-5 text-[13.5px] text-(--nv-text-2)">
            {team.error || "Não conseguimos carregar a equipa."}{" "}
            <button type="button" onClick={team.reload} className="cursor-pointer font-semibold text-[#0076E8] underline-offset-2 hover:underline">
              Tentar de novo
            </button>
          </p>
        ) : (
          <ul className="divide-y divide-(--nv-line)">
            <MemberRow
              avatar={t.me === "dono" ? <Avatar profile={profile} /> : <InitialAvatar text={t.owner.name || t.owner.email} />}
              name={t.me === "dono" ? `${profile.name || t.owner.name || "Tu"} (tu)` : t.owner.name || t.owner.email.split("@")[0]}
              email={t.owner.email}
              role={<StatusPill tone="accent">Proprietário</StatusPill>}
              status="Acesso total"
            />
            {t.members.map((m) => (
              <MemberRow
                key={m.id}
                avatar={<InitialAvatar text={m.name || m.email} muted={m.status !== "ativo"} />}
                name={m.name || m.email.split("@")[0]}
                email={m.email}
                role={<StatusPill tone="neutral">{m.role === "admin" ? "Administrador" : "Gestor"}</StatusPill>}
                status={m.status === "ativo" ? "Ativo" : m.status === "convidado" ? "Convite enviado" : "Convite expirado"}
                action={
                  canManage ? (
                    <IconAction label={m.status === "ativo" ? `Remover ${m.email}` : `Cancelar o convite a ${m.email}`} icon={Delete02Icon} onClick={() => void remove(m)} />
                  ) : undefined
                }
              />
            ))}
          </ul>
        )}
      </div>
      {t && t.members.length === 0 && canManage && (
        <p className="mt-3 px-1 text-[12.5px] text-(--nv-text-3)">Ainda não convidaste ninguém. Quem convidares aparece aqui.</p>
      )}
    </>
  );
}

function MemberRow({
  avatar,
  name,
  email,
  role,
  status,
  action,
}: {
  avatar: React.ReactNode;
  name: string;
  email: string;
  role: React.ReactNode;
  status: string;
  action?: React.ReactNode;
}) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_130px_120px_40px] sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        {avatar}
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold text-(--nv-text)">{name}</p>
          <p className="truncate text-[12.5px] text-(--nv-text-3)">{email}</p>
          <p className="mt-1 flex items-center gap-2 text-[12px] text-(--nv-text-3) sm:hidden">
            {role}
            {status}
          </p>
        </div>
      </div>
      <div className="hidden sm:block">{role}</div>
      <p className="hidden text-[12.5px] text-(--nv-text-2) sm:block">{status}</p>
      <div className="flex justify-end">{action}</div>
    </li>
  );
}

function InitialAvatar({ text, muted }: { text: string; muted?: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[15px] font-semibold ${
        muted ? "bg-(--nv-fill) text-(--nv-text-2)" : "bg-gradient-to-b from-[#5DB6F5] to-[#0076E8] text-white"
      }`}
    >
      {initialOf(text, "N")}
    </span>
  );
}

/* ================================================================
   7. PLANO & PAGAMENTO
   ================================================================ */
function PlanSection() {
  const { balance, openWallet } = useDashboard();
  const settings = useWorkspaceSettings();
  const [plansOpen, setPlansOpen] = useState(false);
  const trial = useTrial();
  const billing = useCreatorApi<PlanSummary>("/api/brand/plan");
  const pending = billing.data?.pending ?? null;

  // Vindo do aviso "precisas de um plano" (#plano): abre logo o Nuvi Pro.
  useEffect(() => {
    if (location.hash !== "#plano" || trial.status === "plan") return;
    const t = setTimeout(() => setPlansOpen(true), 300);
    return () => clearTimeout(t);
  }, [trial.status]);

  const title =
    trial.status === "plan"
      ? trial.plan === "vitalicio"
        ? "Acesso vitalício"
        : `Nuvi Pro · até ${trial.until}`
      : trial.status === "active"
        ? `Teste de 1 dia · tempo restante: ${trial.left}`
        : trial.status === "ended"
          ? "O teste terminou"
          : "Sem plano ativo";

  return (
    <>
      <SectionHeader title="Plano & Pagamento" subtitle="A tua subscrição, a carteira e como pagas." />

      {/* Subscrição da plataforma */}
      <section aria-labelledby="sub-title" className="lg-surface sq mb-6 overflow-hidden rounded-[24px]">
        <div className="flex items-center gap-3.5 p-4 sm:p-5">
          <Image
            src="/nuvi-cloud.png"
            alt=""
            width={48}
            height={48}
            className="h-12 w-12 shrink-0 rounded-full shadow-[0_4px_12px_-4px_rgba(0,90,180,0.35)]"
          />
          <div className="min-w-0 flex-1">
            <p id="sub-title" className="truncate text-[15.5px] font-bold tracking-[-0.015em] text-(--nv-text)">
              {title}
            </p>
            <p className="truncate text-[12.5px] text-(--nv-text-3)">Subscrição da plataforma Nuvi</p>
          </div>
          <p className="shrink-0 text-right">
            <span className="font-title text-[24px] leading-none font-bold tracking-[-0.03em] text-(--nv-text) tabular-nums">
              {trial.plan === "vitalicio" ? fmtKz(0) : fmtKz(PRO_MONTH_KZ)}
            </span>
            <span className="block text-[11.5px] text-(--nv-text-3)">{trial.plan === "vitalicio" ? "para sempre" : "por mês"}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-(--nv-line) bg-(--nv-fill-2) px-4 py-3 sm:px-5">
          <p className="text-[12.5px] text-(--nv-text-3)">
            {pending
              ? `Pagamento ${pending.reference} à espera de confirmação.`
              : trial.plan === "vitalicio"
                ? "Sem mensalidade. Pagas só os conteúdos que aprovas."
                : "Sem cartão: pagas por transferência e ativamos quando confirmarmos."}
          </p>
          <div className="ml-auto flex gap-2">
            <button
              type="button"
              onClick={() => document.getElementById("dados-fiscais")?.scrollIntoView({ behavior: "smooth", block: "center" })}
              className={`${ghostBtn} !h-10`}
            >
              Detalhes de faturação
            </button>
            {trial.plan !== "vitalicio" && (
              <button type="button" onClick={() => setPlansOpen(true)} className="nuvi-btn-sm sq !h-10 !px-5 !text-[13.5px]">
                {pending ? "Ver pagamento" : trial.plan === "pro" ? "Renovar" : "Ativar o Nuvi Pro"}
              </button>
            )}
          </div>
        </div>
      </section>

      <Group title="Carteira" subtitle="Saldo em Kwanzas para pagar criadores.">
        <Row
          icon={Wallet02Icon}
          title={fmtKz(balance)}
          body="Disponível para pagamentos."
          control={
            <div className="flex gap-2">
              <Link href="/painel/pagamentos" className={`${ghostBtn} hidden sm:inline-flex`}>
                Ver pagamentos
              </Link>
              <button type="button" onClick={openWallet} className={ghostBtn}>
                <HugeiconsIcon icon={Add01Icon} size={14} strokeWidth={2.4} className="text-[#0076E8]" />
                Carregar
              </button>
            </div>
          }
        />
      </Group>

      <Group title="Métodos de carregamento" subtitle="Vão ficar disponíveis quando os carregamentos forem ativados.">
        {PAYMENT_OPTIONS.map((o) => (
          <Row
            key={o.id}
            media={<PaymentMark kind={o.id} size={36} />}
            title={o.label}
            body={o.body}
            control={<StatusPill tone="neutral">Em breve</StatusPill>}
          />
        ))}
      </Group>

      <div id="dados-fiscais" className="scroll-mt-6" />
      <Group title="Dados fiscais" subtitle="Aparecem em todas as faturas.">
        <Row
          icon={Invoice01Icon}
          title={settings.nif ? `NIF ${settings.nif}` : "Sem NIF"}
          body={settings.nif ? "Usado nas faturas e na verificação da marca." : "Adiciona o NIF da empresa para faturas com os teus dados."}
          muted={!settings.nif}
          control={
            <a href="#verificacao" className={ghostBtn}>
              {settings.nif ? "Alterar" : "Adicionar"}
            </a>
          }
        />
      </Group>
      {plansOpen && (
        <ProDialog
          summary={billing.data}
          company={settings.companyName}
          onChanged={billing.reload}
          onClose={() => setPlansOpen(false)}
        />
      )}
    </>
  );
}

const PRO_FEATURES = [
  "Campanhas, convites e aprovações sem prazo",
  "Equipa: convida quem trabalha contigo",
  "Mensagens e pagamentos aos criadores num só sítio",
  "Pagas os conteúdos à parte, só os que aprovas",
];

/** Nuvi Pro: escolher mensal ou anual e pagar por transferência, com o comprovativo por WhatsApp. */
function ProDialog({
  summary,
  company,
  onChanged,
  onClose,
}: {
  summary: PlanSummary | null;
  company: string;
  onChanged: () => void;
  onClose: () => void;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  useDialog(true, onClose, panelRef);
  const [months, setMonths] = useState<PlanMonths>(summary?.pending?.months ?? 1);
  const [payment, setPayment] = useState<PlanPayment | null>(summary?.pending ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");

  const start = async () => {
    setBusy(true);
    setError("");
    const r = await api<{ payment: PlanPayment }>("POST", "/api/brand/plan", { months });
    setBusy(false);
    if (!r.ok || !r.data) return setError(r.error);
    setPayment(r.data.payment);
    onChanged();
  };
  const cancel = async () => {
    setBusy(true);
    const r = await api("DELETE", "/api/brand/plan");
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setPayment(null);
    onChanged();
  };
  const copy = (label: string, value: string) => {
    void navigator.clipboard?.writeText(value.replace(/\s/g, label === "Titular" ? " " : "")).then(() => {
      setCopied(label);
      setTimeout(() => setCopied((c) => (c === label ? "" : c)), 1600);
    });
  };

  const price = priceOf(months);
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-center sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="pro-title"
        className="nuvi-step sq nuvi-scroll max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-t-[28px] bg-(--nv-glass-strong) p-6 shadow-[inset_0_1px_0_var(--nv-glass-edge),0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] backdrop-blur-2xl sm:rounded-[28px]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="pro-title" className="text-[22px] font-bold tracking-[-0.025em] text-(--nv-text)">
              {payment ? "Falta só a transferência" : "Nuvi Pro"}
            </h3>
            <p className="mt-0.5 text-[13px] text-(--nv-text-3)">
              {payment ? "Ativamos o plano assim que confirmarmos o pagamento." : "Tudo o que a Nuvi faz, sem prazo. Depois do teste de 1 dia."}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="lg-control flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text)"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
          </button>
        </div>

        {!payment ? (
          <>
            <div role="radiogroup" aria-label="Duração" className="sq mt-5 grid grid-cols-2 gap-1 rounded-full bg-(--nv-fill) p-1">
              {([1, 12] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={months === m}
                  onClick={() => setMonths(m)}
                  className={`sq h-10 cursor-pointer rounded-full text-[13.5px] font-semibold transition-colors ${
                    months === m ? "bg-(--nv-solid) text-(--nv-text) shadow-[0_1px_3px_rgba(0,0,0,0.12)]" : "text-(--nv-text-2)"
                  }`}
                >
                  {m === 1 ? "Mensal" : "Anual · 2 meses grátis"}
                </button>
              ))}
            </div>
            <p className="mt-5 flex items-end gap-1.5">
              <span className="font-title text-[40px] leading-none font-bold tracking-[-0.04em] text-(--nv-text) tabular-nums">{fmtKz(price)}</span>
              <span className="pb-1 text-[13px] text-(--nv-text-3)">{months === 12 ? "por ano" : "por mês"}</span>
            </p>
            {months === 12 && <p className="mt-1 text-[12.5px] text-(--nv-text-3)">Equivale a {fmtKz(Math.round(PRO_YEAR_KZ / 12))} por mês.</p>}
            <ul className="mt-5 flex flex-col gap-2.5">
              {PRO_FEATURES.map((f) => (
                <li key={f} className="flex items-start gap-2 text-[13.5px] text-(--nv-text-2)">
                  <HugeiconsIcon icon={Tick02Icon} size={16} strokeWidth={2.4} className="mt-0.5 shrink-0 text-[#4EA7EB]" />
                  {f}
                </li>
              ))}
            </ul>
            {error && (
              <p role="alert" className="mt-4 text-[13px] font-medium text-[#D70015] dark:text-[#FF6961]">
                {error}
              </p>
            )}
            <button type="button" onClick={() => void start()} disabled={busy} className="nuvi-btn-sm sq mt-6 w-full !h-12 !text-[15px]">
              {busy ? "A preparar…" : "Pagar por transferência"}
            </button>
            <p className="mt-2.5 text-center text-[12px] text-(--nv-text-3)">Sem cartão e sem renovação automática.</p>
          </>
        ) : (
          <>
            <ol className="mt-5 flex flex-col gap-4">
              <li className="flex gap-3">
                <Step n={1} />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-(--nv-text)">Transfere {fmtKz(payment.amountKz)} para esta conta</p>
                  <div className="sq mt-2 divide-y divide-(--nv-line) rounded-[16px] bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line)]">
                    {[
                      { label: "IBAN", value: BANK.iban, mono: true },
                      { label: "Titular", value: BANK.holder },
                      { label: "Valor", value: fmtKz(payment.amountKz) },
                      { label: "Descritivo", value: payment.reference, mono: true },
                    ].map((r) => (
                      <div key={r.label} className="flex items-center gap-3 px-3.5 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="text-[11.5px] font-semibold text-(--nv-text-3)">{r.label}</p>
                          <p className={`truncate text-[14px] font-semibold text-(--nv-text) ${r.mono ? "font-mono tracking-wide" : ""}`}>{r.value}</p>
                        </div>
                        {r.label !== "Valor" && (
                          <button type="button" onClick={() => copy(r.label, r.value)} className={`${ghostBtn} !h-8 !px-3 !text-[12px]`} aria-label={`Copiar ${r.label}`}>
                            {copied === r.label ? "Copiado" : "Copiar"}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[12px] text-(--nv-text-3)">Escreve a referência {payment.reference} no descritivo: é assim que encontramos o teu pagamento.</p>
                </div>
              </li>
              <li className="flex gap-3">
                <Step n={2} />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-(--nv-text)">Envia o comprovativo por WhatsApp</p>
                  <p className="mt-0.5 text-[12.5px] text-(--nv-text-3)">Para o {PROOF_WHATSAPP_LABEL}. A mensagem já vai com a referência.</p>
                  <a
                    href={proofLink({ reference: payment.reference, amountKz: payment.amountKz, company: company.trim() || "A minha marca" })}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sq mt-2.5 inline-flex h-11 items-center gap-2 rounded-full bg-[#25D366] px-5 text-[14px] font-semibold text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)] transition-transform active:scale-[0.98]"
                  >
                    <AppIcon id="whatsapp" size={20} />
                    Enviar comprovativo
                  </a>
                </div>
              </li>
              <li className="flex gap-3">
                <Step n={3} />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-(--nv-text)">Confirmamos e ativamos</p>
                  <p className="mt-0.5 text-[12.5px] text-(--nv-text-3)">
                    Recebes um e-mail quando o Nuvi Pro estiver ativo ({payment.months === 12 ? "12 meses" : "1 mês"}).
                  </p>
                </div>
              </li>
            </ol>
            {error && (
              <p role="alert" className="mt-4 text-[13px] font-medium text-[#D70015] dark:text-[#FF6961]">
                {error}
              </p>
            )}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void cancel()}
                disabled={busy}
                className="cursor-pointer text-[13px] font-semibold text-(--nv-text-3) hover:text-[#D70015] disabled:opacity-50"
              >
                Cancelar este pedido
              </button>
              <button type="button" onClick={onClose} className="nuvi-btn-sm sq !h-10 !px-6 !text-[13.5px]">
                Já transferi
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function Step({ n }: { n: number }) {
  return (
    <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[13px] font-bold text-[#0076E8] dark:text-[#60B5FF]">
      {n}
    </span>
  );
}

/* ================================================================
   8. HISTÓRICO
   ================================================================ */
function HistorySection() {
  return (
    <>
      <SectionHeader
        title="Histórico"
        subtitle="Faturas e recibos dos carregamentos, prontos a transferir."
        action={
          <button type="button" disabled className={ghostBtn} title="Ainda não há faturas">
            <HugeiconsIcon icon={Download01Icon} size={15} strokeWidth={2} />
            Transferir tudo
          </button>
        }
      />
      <div className="lg-surface sq flex flex-col items-center rounded-[24px] px-6 py-14 text-center">
        <GlassIcon name="wallet" />
        <p className="mt-4 text-[17px] font-bold tracking-[-0.02em] text-(--nv-text)">Sem faturas ainda</p>
        <p className="mt-1 max-w-[300px] text-[13px] leading-snug text-(--nv-text-3)">
          Os recibos aparecem aqui depois do primeiro carregamento da carteira.
        </p>
      </div>
    </>
  );
}

/* ================================================================
   PEÇAS PARTILHADAS
   ================================================================ */
function SectionHeader({ title, subtitle, action }: { title: string; subtitle: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-[24px] leading-tight font-bold tracking-[-0.03em] text-(--nv-text)">{title}</h2>
        <p className="mt-1 text-[13.5px] text-(--nv-text-3)">{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

/** Bloco agrupado (estilo lista do iOS): título fora, linhas dentro de um cartão de vidro. */
function Group({ title, subtitle, action, children }: { title?: string; subtitle?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      {(title || action) && (
        <div className="mb-2.5 flex items-end justify-between gap-3 px-1">
          <div>
            {title && <h3 className="text-[15px] font-bold tracking-[-0.015em] text-(--nv-text)">{title}</h3>}
            {subtitle && <p className="mt-0.5 text-[12.5px] text-(--nv-text-3)">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div className="lg-surface sq divide-y divide-(--nv-line) overflow-hidden rounded-[22px]">{children}</div>
    </section>
  );
}

function Row({
  icon,
  media,
  title,
  body,
  control,
  muted,
}: {
  icon?: Icon;
  /** Logótipo, em vez de `icon`. */
  media?: React.ReactNode;
  title: string;
  body: string;
  control: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <div className="flex items-center gap-3.5 px-4 py-3.5 sm:px-5">
      {media ?? (icon && <IconTile icon={icon} muted={muted} />)}
      <div className="min-w-0 flex-1">
        <p className={`text-[14px] font-semibold transition-colors ${muted ? "text-(--nv-text-2)" : "text-(--nv-text)"}`}>{title}</p>
        <p className="mt-0.5 text-[12.5px] leading-snug text-(--nv-text-3)">{body}</p>
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

function IconTile({ icon, muted }: { icon: Icon; muted?: boolean }) {
  return (
    <span
      className={`sq flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] transition-colors ${
        muted ? "bg-(--nv-fill) text-(--nv-text-3)" : "bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]"
      }`}
    >
      <HugeiconsIcon icon={icon} size={18} strokeWidth={1.9} />
    </span>
  );
}

function IconAction({ label, icon, onClick }: { label: string; icon: Icon; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-(--nv-text-3) transition-colors hover:bg-(--nv-fill) hover:text-[#FF3B30]"
    >
      <HugeiconsIcon icon={icon} size={15} strokeWidth={2} />
    </button>
  );
}

const PILL_TONES = {
  success: "bg-(--nv-success-soft) text-[#188038] dark:text-[#34C759]",
  accent: "bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]",
  warning: "bg-[#FF9F0A]/14 text-[#B25E00] dark:text-[#FFB340]",
  neutral: "bg-(--nv-fill) text-(--nv-text-3)",
} as const;

function StatusPill({ tone, children }: { tone: keyof typeof PILL_TONES; children: React.ReactNode }) {
  return (
    <span
      className={`sq inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${PILL_TONES[tone]}`}
    >
      {tone === "success" && <span className="h-1.5 w-1.5 rounded-full bg-[#34C759]" />}
      {children}
    </span>
  );
}

function Field({ label, required, className = "", children }: { label: string; required?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[12.5px] font-semibold text-(--nv-text-2)">
        {label}
        {required && <span className="ml-0.5 text-[#FF3B30]">*</span>}
      </span>
      {children}
    </label>
  );
}

function Switch({ checked, label, onToggle }: { checked: boolean; label: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className={`relative inline-flex h-[30px] w-[50px] shrink-0 cursor-pointer items-center rounded-full p-[3px] transition-colors duration-200 ${
        checked ? "bg-gradient-to-b from-[#4EA7EB] to-[#0076E8] shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]" : "bg-(--nv-line-strong)"
      }`}
    >
      <span
        className={`h-6 w-6 rounded-full bg-white shadow-[0_2px_4px_rgba(0,0,0,0.2)] transition-transform duration-200 ${
          checked ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  );
}

/** Barra flutuante que aparece quando há alterações por guardar. */
function SaveBar({ dirty, disabled, onDiscard }: { dirty: boolean; disabled?: boolean; onDiscard: () => void }) {
  if (!dirty) return null;
  return (
    <div
      role="region"
      aria-label="Alterações por guardar"
      className="nuvi-pop sq fixed bottom-24 left-1/2 z-40 flex w-[calc(100%-1.5rem)] max-w-[520px] -translate-x-1/2 items-center justify-between gap-3 rounded-full bg-(--nv-glass-strong) py-2 pr-2 pl-5 shadow-[inset_0_1px_0_var(--nv-glass-edge),0_0_0_0.5px_var(--nv-line),0_18px_40px_-14px_var(--nv-shadow)] backdrop-blur-2xl lg:bottom-6"
    >
      <p className="truncate text-[13.5px] font-semibold text-(--nv-text)">Alterações por guardar</p>
      <div className="flex shrink-0 items-center gap-2">
        <button type="button" onClick={onDiscard} className={`${ghostBtn} !h-10`}>
          Descartar
        </button>
        <button type="submit" disabled={disabled} className="nuvi-btn-sm sq !h-10 !px-5 !text-[13.5px]">
          Guardar
        </button>
      </div>
    </div>
  );
}

interface ModalField {
  name: string;
  label: string;
  placeholder?: string;
  type?: string;
  required?: boolean;
  defaultValue?: string;
  options?: { value: string; label: string }[];
}

/**
 * Diálogo com formulário simples. `onSubmit` devolve true (fecha),
 * false (fica aberto) ou uma mensagem de erro.
 */
function FormModal(props: {
  open: boolean;
  title: string;
  subtitle: string;
  submitLabel: string;
  fields: ModalField[];
  footnote?: React.ReactNode;
  onClose: () => void;
  onSubmit: (values: Record<string, string>) => boolean | string;
}) {
  if (!props.open) return null;
  return <FormModalBody {...props} />;
}

function FormModalBody({ title, subtitle, submitLabel, fields, footnote, onClose, onSubmit }: Parameters<typeof FormModal>[0]) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(fields.map((f) => [f.name, f.defaultValue ?? f.options?.[0]?.value ?? ""])),
  );
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  useDialog(true, onClose, panelRef);
  const canSubmit = fields.every((f) => !f.required || values[f.name]?.trim());

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-(--nv-scrim) backdrop-blur-[3px] sm:items-center sm:p-4"
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="nuvi-step sq w-full max-w-[460px] rounded-t-[28px] bg-(--nv-glass-strong) p-6 shadow-[inset_0_1px_0_var(--nv-glass-edge),0_0_0_0.5px_var(--nv-line),0_30px_80px_-20px_var(--nv-shadow)] backdrop-blur-2xl sm:rounded-[28px]"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="settings-modal-title" className="text-[20px] font-bold tracking-[-0.022em] text-(--nv-text)">
              {title}
            </h3>
            <p className="mt-0.5 text-[13px] text-(--nv-text-3)">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="lg-control flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text)"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2} />
          </button>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const r = onSubmit(values);
            if (r === true) onClose();
            else if (typeof r === "string") setError(r);
          }}
          className="mt-5 flex flex-col gap-4"
        >
          {fields.map((f) => (
            <Field key={f.name} label={f.label} required={f.required}>
              {f.options ? (
                <select
                  value={values[f.name]}
                  onChange={(e) => setValues((v) => ({ ...v, [f.name]: e.target.value }))}
                  className={`${inputCls} cursor-pointer`}
                >
                  {f.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={f.type ?? "text"}
                  value={values[f.name]}
                  onChange={(e) => {
                    setValues((v) => ({ ...v, [f.name]: e.target.value }));
                    setError(null);
                  }}
                  placeholder={f.placeholder}
                  className={inputCls}
                />
              )}
            </Field>
          ))}
          {error && <p className="-mt-1 text-[12.5px] font-medium text-[#FF3B30]">{error}</p>}
          <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[12.5px] text-(--nv-text-3)">{footnote}</p>
            <div className="ml-auto flex gap-2">
              <button type="button" onClick={onClose} className={`${ghostBtn} !h-10 !px-5`}>
                Cancelar
              </button>
              <button type="submit" disabled={!canSubmit} className="nuvi-btn-sm sq !h-10 !px-5 !text-[13.5px]">
                {submitLabel}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
