"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { HugeiconsIcon } from "@hugeicons/react";
import { Camera01Icon, CheckmarkCircle02Icon } from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { Notice, PrimaryButton } from "@/app/components/auth/ui";
import { PLATFORMS, PROVINCES, type PlatformId } from "@/app/components/campaigns/campaign-model";
import type { CreatorProfileData, NicheId } from "@/lib/creator-model";
import { AgePicker, NichePicker } from "../CreatorOnboarding";
import { CreatorAvatar } from "../CreatorShell";
import { saveProfile, useProfile } from "../data";
import { Panel } from "../parts";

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
  const { data } = useProfile();
  const profile = data?.profile;
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[28px] font-bold tracking-[-0.03em] sm:text-[32px]">Perfil</h1>
        <p className="mt-1 text-[14.5px] text-(--nv-text-2)">É isto que as marcas veem quando procuram criadores.</p>
      </div>
      {profile ? <ProfileForm key={profile.handle} profile={profile} /> : <Panel className="h-72 animate-pulse motion-reduce:animate-none">{null}</Panel>}
    </div>
  );
}

const labelCls = "mb-2 block text-[13px] font-bold text-(--nv-text-2)";

function ProfileForm({ profile }: { profile: CreatorProfileData }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(profile.name);
  const [age, setAge] = useState(profile.age ?? 21);
  const [niches, setNiches] = useState<NicheId[]>(profile.niches);
  const [province, setProvince] = useState(profile.province);
  const [platforms, setPlatforms] = useState<PlatformId[]>(profile.platforms);
  const [avatar, setAvatar] = useState(profile.avatar);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const pickPhoto = async (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 8_000_000) {
      return setMsg({ ok: false, text: "Escolhe uma foto PNG, JPG ou WebP até 8 MB." });
    }
    try {
      setAvatar(await shrinkPhoto(file));
      setMsg(null);
    } catch {
      setMsg({ ok: false, text: "Não foi possível ler essa foto." });
    }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    const r = await saveProfile({ name, age, niches, province, platforms, avatar: avatar === profile.avatar ? undefined : avatar });
    setBusy(false);
    setMsg(r.ok ? { ok: true, text: "Perfil guardado." } : { ok: false, text: r.error });
    // O menu lateral mostra o nome e a foto: atualiza-o.
    if (r.ok) router.refresh();
  };

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <Panel className="flex items-center gap-4">
        <CreatorAvatar name={name} avatar={avatar} size={72} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[17px] font-bold">{name || "O teu nome"}</p>
          <p className="truncate text-[13.5px] text-(--nv-text-3)">@{profile.handle}</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} className="lg-control sq inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold">
              <HugeiconsIcon icon={Camera01Icon} size={16} strokeWidth={1.9} />
              {avatar ? "Mudar foto" : "Pôr foto"}
            </button>
            {avatar && (
              <button type="button" onClick={() => setAvatar(null)} className="cursor-pointer px-2 text-[13px] font-semibold text-[#D70015]">
                Remover
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => {
            pickPhoto(e.target.files?.[0]);
            e.target.value = "";
          }} />
        </div>
      </Panel>

      <Panel className="flex flex-col gap-6">
        <label>
          <span className={labelCls}>Nome</span>
          <input
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            className="sq h-12 w-full rounded-[14px] border border-(--nv-line-strong) bg-(--nv-solid) px-4 text-[15px] outline-none focus:border-[#4EA7EB] focus:shadow-[0_0_0_4px_rgba(78,167,235,0.15)]"
          />
        </label>
        <div>
          <span className={labelCls}>Idade</span>
          <AgePicker value={age} onChange={setAge} />
        </div>
        <label>
          <span className={labelCls}>Província</span>
          <select
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            className="sq h-12 w-full cursor-pointer rounded-[14px] border border-(--nv-line-strong) bg-(--nv-solid) px-4 text-[15px] outline-none focus:border-[#4EA7EB]"
          >
            <option value="">Escolhe a tua província</option>
            {PROVINCES.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
      </Panel>

      <Panel>
        <span className={labelCls}>Onde publicas</span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {PLATFORMS.map((p) => {
            const sel = platforms.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={sel}
                onClick={() => setPlatforms(sel ? platforms.filter((x) => x !== p.id) : [...platforms, p.id])}
                className={`sq flex h-12 cursor-pointer items-center gap-2.5 rounded-[15px] px-3 text-[14px] font-semibold transition-shadow ${
                  sel ? "bg-(--nv-solid) shadow-[0_0_0_2px_#4EA7EB]" : "bg-(--nv-fill) hover:shadow-[0_0_0_1px_var(--nv-line-strong)]"
                }`}
              >
                <AppIcon id={p.id} size={22} />
                {p.label}
                {sel && <HugeiconsIcon icon={CheckmarkCircle02Icon} size={17} strokeWidth={2.2} className="ml-auto text-[#0076E8]" />}
              </button>
            );
          })}
        </div>
      </Panel>

      <Panel>
        <span className={labelCls}>Nichos</span>
        <NichePicker value={niches} onChange={setNiches} />
      </Panel>

      {msg && (msg.ok ? <p role="status" className="text-center text-[14px] font-semibold text-[#1a7f37] dark:text-[#5fd17a]">{msg.text}</p> : <Notice>{msg.text}</Notice>)}
      <div className="sticky bottom-24 lg:bottom-6">
        <PrimaryButton type="submit" loading={busy} loadingText="A guardar…" disabled={name.trim().length < 2 || niches.length === 0}>
          Guardar perfil
        </PrimaryButton>
      </div>
    </form>
  );
}
