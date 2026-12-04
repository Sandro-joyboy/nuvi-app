"use client";

import ConfirmDialog from "@/app/components/campaigns/ConfirmDialog";
import { LoadError, toast } from "@/app/components/feedback";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { BubbleChatIcon, CheckmarkCircle02Icon, FavouriteIcon, Link04Icon, PencilEdit02Icon, PlayIcon, SquareArrowUpRight02Icon } from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { PrimaryButton } from "@/app/components/auth/ui";
import { PLATFORMS, PROVINCES, type PlatformId } from "@/app/components/campaigns/campaign-model";
import { profileSteps, type CreatorProfileData, type NicheId } from "@/lib/creator-model";
import { AgePicker, NichePicker } from "../CreatorOnboarding";
import { CreatorAvatar } from "../CreatorShell";
import { fmtNum } from "@/app/components/campaigns/campaign-model";
import { disconnectSocial, saveProfile, usePortfolio, usePosts, useProfile, useSocial, type SocialAccount } from "../data";
import { NuviEmpty, Panel, TabMark, UpgradeCrown, tabCls, ui, upgradeCard } from "../parts";

/** As redes com ligação oficial (OAuth). O WhatsApp não tem ligação oficial para contas pessoais. */
const CONNECTABLE = PLATFORMS.filter((p): p is (typeof PLATFORMS)[number] & { id: SocialAccount["platform"] } =>
  ["tiktok", "instagram", "facebook", "youtube"].includes(p.id),
);

/** Reduz a foto para 320 px em JPEG: fica leve e sem metadados (localização, câmara…). */
function shrinkPhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 320;
      canvas.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 320, 320);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error());
    };
    img.src = url;
  });
}

export default function ProfileView() {
  const q = useProfile();
  const profile = q.data?.profile;
  return (
    <div className="flex flex-col gap-6">
      <h1 className="sr-only">Conta</h1>
      {profile ? (
        <ProfileForm key={profile.handle} profile={profile} />
      ) : q.error ? (
        <Panel>
          <LoadError message={q.error} onRetry={q.reload} />
        </Panel>
      ) : (
        <Panel className="h-72 animate-pulse motion-reduce:animate-none">{null}</Panel>
      )}
    </div>
  );
}

const labelCls = ui.label;
const fieldCls = ui.field;

type Tab = "redes" | "videos" | "posts" | "pessoal";

function ProfileForm({ profile }: { profile: CreatorProfileData }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  // O que está guardado: serve para saber se há alterações por guardar.
  const [base, setBase] = useState(profile);
  const [name, setName] = useState(profile.name);
  const [age, setAge] = useState(profile.age ?? 21);
  const [niches, setNiches] = useState<NicheId[]>(profile.niches);
  const [province, setProvince] = useState(profile.province);
  const [avatar, setAvatar] = useState(profile.avatar);
  const videos = usePortfolio().data?.videos ?? [];
  const social = useSocial();
  const connected = social.data?.items ?? [];
  // As redes do perfil são as ligadas pela própria rede (Conectar); enquanto carrega, as guardadas.
  const platforms: PlatformId[] = social.data ? connected.map((c) => c.platform) : profile.platforms;
  // /criador/conta?ver=videos abre logo esse separador (o lápis do Portfólio vem para aqui).
  const ver = useSearchParams().get("ver");
  const [tab, setTab] = useState<Tab>(ver === "videos" || ver === "posts" || ver === "pessoal" ? ver : "redes");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // Desligar uma rede pede confirmação: os seguidores deixam de aparecer às marcas.
  const [unlink, setUnlink] = useState<{ id: PlatformId; label: string } | null>(null);
  const [unlinking, setUnlinking] = useState(false);
  const [unlinkFail, setUnlinkFail] = useState("");
  const confirmUnlink = async () => {
    if (!unlink || unlinking) return;
    setUnlinking(true);
    setUnlinkFail("");
    const r = await disconnectSocial(unlink.id);
    setUnlinking(false);
    if (!r.ok) return setUnlinkFail(r.error);
    toast(`${unlink.label} desligado`);
    setUnlink(null);
    social.reload();
    router.refresh();
  };
  // Ao voltar da rede (Meta, TikTok ou Google), a rota traz ?rede=... com o resultado.
  const rede = useSearchParams().get("rede");
  useEffect(() => {
    if (!rede) return;
    const text: Record<string, string> = {
      instagram: "Instagram ligado.",
      facebook: "Facebook ligado.",
      tiktok: "TikTok ligado.",
      youtube: "YouTube ligado.",
      "sem-canal": "Não encontrámos um canal de YouTube nessa conta Google.",
      recusada: "Não autorizaste a ligação. Podes tentar outra vez quando quiseres.",
      "sem-conta": "Não encontrámos uma página de Facebook ou conta Instagram profissional ligada a esse login.",
      desligada: "A ligação com esta rede ainda não está ativa.",
      invalida: "A ligação expirou. Tenta outra vez.",
      erro: "Não foi possível ligar. Tenta outra vez.",
    };
    const ok = rede === "instagram" || rede === "facebook" || rede === "tiktok" || rede === "youtube";
    // Fora do render: a mensagem aparece logo a seguir à primeira pintura.
    const t = setTimeout(() => {
      setMsg({ ok, text: text[rede] ?? text.erro });
      if (ok) {
        social.reload();
        router.refresh();
      }
      window.history.replaceState(null, "", "/criador/conta");
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rede]);

  const steps = profileSteps({
    ...profile,
    name,
    age,
    niches,
    province,
    platforms,
    avatar,
  });
  const missing = steps.filter((x) => !x.done);
  const pct = Math.round(((steps.length - missing.length) / steps.length) * 100);
  const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
  const dirty =
    name !== base.name ||
    age !== (base.age ?? 21) ||
    province !== base.province ||
    avatar !== base.avatar ||
    !same(niches, base.niches);
  const valid = name.trim().length >= 2 && niches.length > 0;

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 8_000_000) {
      return setMsg({
        ok: false,
        text: "Escolhe uma foto PNG, JPG ou WebP até 8 MB.",
      });
    }
    try {
      setAvatar(await shrinkPhoto(file));
      setMsg(null);
    } catch {
      setMsg({ ok: false, text: "Não foi possível ler essa foto." });
    }
  };

  const discard = () => {
    setName(base.name);
    setAge(base.age ?? 21);
    setNiches(base.niches);
    setProvince(base.province);
    setAvatar(base.avatar);
    setMsg(null);
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !valid) return;
    setBusy(true);
    const r = await saveProfile({
      name,
      age,
      niches,
      province,
      avatar: avatar === base.avatar ? undefined : avatar,
    });
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    setBase({
      ...base,
      name: name.trim().replace(/\s+/g, " "),
      age,
      niches,
      province,
      avatar,
    });
    setName((n) => n.trim().replace(/\s+/g, " "));
    setMsg({ ok: true, text: "Perfil guardado." });
    toast("Perfil guardado");
    // O menu e o topo mostram o nome e a foto: atualiza-os.
    router.refresh();
  };

  const TABS: { id: Tab; label: string; count?: number }[] = [
    { id: "redes", label: "Redes sociais", count: connected.length },
    { id: "videos", label: "Vídeos em destaque", count: videos.length },
    { id: "posts", label: "Publicações" },
    { id: "pessoal", label: "Pessoal" },
  ];

  return (
    <form onSubmit={save} className="flex flex-col gap-4">
      <div className={`${ui.card} overflow-hidden`}>
        {/* Cabeçalho do cartão */}
        <section className="flex flex-col items-center px-5 pt-8 pb-6 text-center">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            aria-label={`${avatar ? "Mudar foto" : "Pôr foto"} · perfil ${pct}% completo`}
            title={pct === 100 ? "Perfil completo" : `Perfil ${pct}% completo`}
            className="group relative cursor-pointer rounded-full"
          >
            <svg viewBox="0 0 128 128" aria-hidden className="absolute -inset-2 h-[calc(100%+16px)] w-[calc(100%+16px)] -rotate-90">
              <circle cx="64" cy="64" r="61" fill="none" stroke="var(--nv-fill)" strokeWidth="4" />
              <circle
                cx="64"
                cy="64"
                r="61"
                fill="none"
                stroke="#4EA7EB"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={`${(pct / 100) * 383} 400`}
                className="transition-[stroke-dasharray] duration-700 motion-reduce:transition-none"
              />
            </svg>
            <CreatorAvatar name={name} avatar={avatar} size={104} />
            <span className="absolute right-0 bottom-0 flex h-9 w-9 items-center justify-center rounded-full bg-nuvi text-white ring-[3px] ring-(--nv-solid) transition-transform group-hover:scale-105">
              <HugeiconsIcon icon={PencilEdit02Icon} size={16} strokeWidth={2} />
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              pickPhoto(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <p className="mt-5 text-[24px] leading-tight font-bold tracking-[-0.03em] text-(--nv-text)">{name.trim() || "O teu nome"}</p>
          <p className="mt-1 text-[14px] font-medium text-(--nv-text-2)">
            @{profile.handle}
            {province && ` · ${province}`}
          </p>
          {missing.length > 0 ? (
            <button
              type="button"
              onClick={() => (missing[0].id === "foto" ? fileRef.current?.click() : setTab(missing[0].id === "redes" ? "redes" : "pessoal"))}
              className="mt-3 inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-(--nv-accent-soft) px-3 text-[13px] font-semibold text-[#0A84D6] dark:text-[#7CC4F5]"
            >
              <span className="tabular-nums">{pct}% completo</span>
              <span aria-hidden>·</span>
              <span>Adiciona {missing[0].label.toLowerCase()}</span>
            </button>
          ) : (
            <span className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-full bg-[#34C759]/14 px-3 text-[13px] font-semibold text-(--nv-success)">
              <HugeiconsIcon icon={CheckmarkCircle02Icon} size={15} strokeWidth={2.2} />
              Perfil completo
            </span>
          )}
          <Link href="/criador/conta/gerir" className={`${ui.secondaryBtn} mt-4`}>
            Gerir conta
          </Link>
          {missing.length > 0 && (
            <div className={`${upgradeCard} mt-5 flex w-full items-center gap-3 p-4 text-left`}>
              <UpgradeCrown size={30} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15.5px] font-bold">Melhora o teu perfil</span>
                <span className="mt-0.5 block text-[13px] leading-snug text-(--nv-text-2)">
                  Adiciona {missing[0].label.toLowerCase()} para as marcas te conhecerem melhor.
                </span>
              </span>
              <button
                type="button"
                onClick={() => (missing[0].id === "foto" ? fileRef.current?.click() : setTab(missing[0].id === "redes" ? "redes" : "pessoal"))}
                className="h-9 shrink-0 cursor-pointer rounded-full bg-[#1C1C1E] px-4 text-[13.5px] font-semibold text-white transition-opacity hover:opacity-85 dark:bg-white dark:text-black"
              >
                Melhorar
              </button>
            </div>
          )}
          {avatar && (
            <button
              type="button"
              onClick={() => setAvatar(null)}
              className="mt-2.5 cursor-pointer text-[13px] font-semibold text-(--nv-text-2) hover:text-(--nv-danger)"
            >
              Remover foto
            </button>
          )}
        </section>

        {/* Separadores */}
        <div role="tablist" aria-label="Partes do perfil" className="flex border-b border-(--nv-line) px-2 sm:px-5">
          {TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={tabCls(tab === t.id)}>
              {t.label}
              {t.count !== undefined && <span className="ml-1.5 text-(--nv-text-2) tabular-nums">{t.count}</span>}
              {tab === t.id && <TabMark />}
            </button>
          ))}
        </div>

        <div className="p-5 sm:p-7">
          {tab === "redes" && (
            <div>
              <p className="text-[15px] font-bold">As tuas contas</p>
              <p className="mt-0.5 text-[12.5px] text-(--nv-text-2)">
                Conecta pela própria rede: autorizas lá e a Nuvi só lê o nome da conta e os seguidores. As marcas filtram por rede.
              </p>
              <ul className="mt-4 overflow-hidden rounded-[18px] shadow-[0_0_0_1px_var(--nv-line)]">
                {CONNECTABLE.map((p, i) => {
                  const link = connected.find((c) => c.platform === p.id);
                  const canLink = Boolean(social.data?.available?.[p.id]);
                  return (
                    <li key={p.id} className={`flex items-center gap-3 px-4 py-3 ${i > 0 ? "border-t border-(--nv-line)" : ""}`}>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-(--nv-bg) shadow-[0_0_0_1px_var(--nv-line)]">
                        <AppIcon id={p.id} size={22} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold text-(--nv-text)">{p.label}</span>
                        {link ? (
                          <span className="flex items-center gap-1 text-[12.5px] font-medium text-(--nv-success)">
                            <HugeiconsIcon icon={Link04Icon} size={13} strokeWidth={2.2} />
                            <span className="truncate">
                              @{link.username} · {fmtNum(link.followers)} {p.id === "youtube" ? "subscritores" : "seguidores"}
                            </span>
                          </span>
                        ) : (
                          <span className="block text-[12.5px] text-(--nv-text-2)">
                            {canLink ? "Por ligar" : social.data ? "A ligação oficial chega em breve" : " "}
                          </span>
                        )}
                      </span>
                      {link ? (
                        <button
                          type="button"
                          onClick={() => {
                            setUnlinkFail("");
                            setUnlink({ id: p.id, label: p.label });
                          }}
                          className="cursor-pointer text-[13px] font-semibold text-(--nv-text-2) hover:text-(--nv-danger)"
                        >
                          Desligar
                        </button>
                      ) : canLink ? (
                        <a href={`/api/creator/social/connect?platform=${p.id}`} className={ui.outlineBtn}>
                          Conectar
                        </a>
                      ) : social.data ? (
                        <span className="rounded-full bg-(--nv-fill) px-3 py-1.5 text-[12.5px] font-semibold text-(--nv-text-2)">Brevemente</span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {tab === "videos" &&
            (videos.length ? (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {videos.slice(0, 6).map((v) => (
                  <figure key={v.id} className="flex flex-col gap-1.5">
                    <video
                      src={v.src}
                      poster={v.poster ?? undefined}
                      controls
                      playsInline
                      preload="none"
                      className="sq aspect-[9/16] w-full rounded-[18px] bg-[linear-gradient(160deg,#1d2b3a,#0b1320)] object-cover"
                    />
                    <figcaption className="min-w-0 px-0.5">
                      <span className="block truncate text-[13px] font-bold">{v.title}</span>
                      <span className="block truncate text-[12px] text-(--nv-text-2)">{v.brand}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <NuviEmpty icon="video" title="Ainda sem vídeos em destaque" text="Os vídeos que as marcas aprovarem aparecem aqui." />
            ))}

          {tab === "posts" && <PostsTab onConnect={() => setTab("redes")} />}

          {tab === "pessoal" && (
            <div className="flex flex-col gap-6">
              <label>
                <span className={labelCls}>Nome</span>
                <input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} autoComplete="name" className={fieldCls} />
              </label>
              <label>
                <span className={labelCls}>Província</span>
                <select value={province} onChange={(e) => setProvince(e.target.value)} className={`${fieldCls} cursor-pointer`}>
                  <option value="">Escolhe a tua província</option>
                  {PROVINCES.map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              <div>
                <span className={labelCls}>Idade</span>
                <div className="sq rounded-[18px] bg-(--nv-bg) px-4 pt-4 pb-3 shadow-[0_0_0_1px_var(--nv-line)]">
                  <AgePicker compact value={age} onChange={setAge} />
                </div>
              </div>
              <div>
                <div className="mb-4 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[13.5px] font-semibold text-(--nv-text)">Nichos</p>
                    <p className="mt-0.5 text-[12.5px] text-(--nv-text-2)">As marcas usam isto para te encontrar.</p>
                  </div>
                  <span className="shrink-0 text-[13px] font-semibold text-(--nv-text-2) tabular-nums">{niches.length} de 5</span>
                </div>
                <NichePicker value={niches} onChange={setNiches} />
              </div>
            </div>
          )}
        </div>
      </div>

      {msg && !dirty && (
        <p
          role={msg.ok ? "status" : "alert"}
          className={`text-center text-[14px] font-semibold ${msg.ok ? "text-(--nv-success)" : "text-(--nv-danger)"}`}
        >
          {msg.ok && <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} strokeWidth={2.2} className="mr-1 inline -translate-y-px" />}
          {msg.text}
        </p>
      )}

      {/* Só aparece quando há alterações */}
      {dirty && (
        <div className="nuvi-pop sticky bottom-24 z-20 lg:bottom-6">
          <div className="sq flex items-center gap-3 rounded-full bg-(--nv-solid) py-2 pr-2 pl-5 shadow-[0_0_0_1px_var(--nv-line-strong),0_16px_36px_-14px_rgba(0,40,90,0.5)]">
            <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-(--nv-text)">
              {!valid
                ? niches.length === 0
                  ? "Escolhe pelo menos um nicho"
                  : "Escreve o teu nome"
                : msg && !msg.ok
                  ? msg.text
                  : "Alterações por guardar"}
            </span>
            <button
              type="button"
              onClick={discard}
              className="h-10 shrink-0 cursor-pointer rounded-full px-3 text-[14px] font-semibold text-(--nv-text-2) hover:text-(--nv-text)"
            >
              Descartar
            </button>
            <PrimaryButton type="submit" loading={busy} loadingText="A guardar…" disabled={!valid} className="!h-10 !w-auto !px-5 !text-[14px]">
              Guardar perfil
            </PrimaryButton>
          </div>
        </div>
      )}

      {unlink && (
        <ConfirmDialog
          title={`Desligar o ${unlink.label}?`}
          body="As marcas deixam de ver os teus seguidores desta rede. Podes voltar a ligar quando quiseres."
          error={unlinkFail || undefined}
          confirmLabel={unlinking ? "A desligar…" : "Desligar"}
          busy={unlinking}
          icon={Link04Icon}
          onClose={() => !unlinking && setUnlink(null)}
          onConfirm={confirmUnlink}
        />
      )}
    </form>
  );
}

/** As últimas publicações do Instagram ligado: aparecem sozinhas depois de ligar a conta. */
function PostsTab({ onConnect }: { onConnect: () => void }) {
  const q = usePosts();
  if (q.loading && !q.data) return <div className="grid grid-cols-3 gap-1.5">{Array.from({ length: 6 }, (_, i) => <span key={i} className="aspect-square animate-pulse rounded-[14px] bg-(--nv-fill)" />)}</div>;
  if (q.error && !q.data) return <LoadError message={q.error} onRetry={q.reload} />;
  const d = q.data;
  if (!d?.connected)
    return (
      <NuviEmpty
        icon="image"
        title="Liga o Instagram"
        text={d?.meta ? "As tuas últimas publicações aparecem aqui, para as marcas verem o teu estilo." : "Em breve vais poder ligar o Instagram e as tuas publicações aparecem aqui."}
        action={
          d?.meta ? (
            <button type="button" onClick={onConnect} className={ui.secondaryBtn}>
              Ligar o Instagram
            </button>
          ) : undefined
        }
      />
    );
  if (!d.items.length) return <NuviEmpty icon="image" title="Ainda sem publicações" text="Quando publicares no Instagram, as tuas publicações aparecem aqui." />;
  return (
    <ul className="grid grid-cols-3 gap-1.5">
      {d.items.map((p) => (
        <li key={p.id}>
          <a
            href={p.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${p.caption ? p.caption.slice(0, 60) : "Publicação"} (abre no Instagram)`}
            className="group sq relative block aspect-square overflow-hidden rounded-[14px] bg-(--nv-fill)"
          >
            {p.image ? (
              // Imagem do CDN do Instagram (permitido na CSP).
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-(--nv-text-3)">
                <AppIcon id="instagram" size={26} />
              </span>
            )}
            {p.kind === "video" && (
              <span className="absolute top-2 right-2 text-white drop-shadow">
                <HugeiconsIcon icon={PlayIcon} size={16} strokeWidth={2.4} />
              </span>
            )}
            <span className="absolute inset-0 flex items-center justify-center gap-3 bg-black/45 text-[13px] font-bold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              {p.likes !== null && (
                <span className="inline-flex items-center gap-1">
                  <HugeiconsIcon icon={FavouriteIcon} size={15} strokeWidth={2.2} />
                  {fmtNum(p.likes)}
                </span>
              )}
              {p.comments !== null && (
                <span className="inline-flex items-center gap-1">
                  <HugeiconsIcon icon={BubbleChatIcon} size={15} strokeWidth={2.2} />
                  {fmtNum(p.comments)}
                </span>
              )}
              {p.likes === null && p.comments === null && <HugeiconsIcon icon={SquareArrowUpRight02Icon} size={18} strokeWidth={2} />}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
