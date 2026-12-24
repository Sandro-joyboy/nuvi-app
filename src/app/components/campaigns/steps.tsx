"use client";

// Os quatro passos com perguntas. O quinto (Rever) está em Review.tsx.
import { useId, useState } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  Add01Icon,
  ArrowDown01Icon,
  Cancel01Icon,
  ChampionIcon,
  CheckmarkBadge01Icon,
  Globe02Icon,
  Location01Icon,
  Megaphone01Icon,
  Note01Icon,
  PackageIcon,
  PlusSignCircleIcon,
  Store01Icon,
  Tag01Icon,
  UserGroupIcon,
  Video01Icon,
  ViewIcon,
  Bus01Icon,
} from "@hugeicons/core-free-icons";
import AppIcon from "@/app/components/AppIcon";
import { useWorkspaceSettings } from "@/app/components/dashboard/settings";
import {
  Cards,
  Chips,
  CoverPicker,
  ErrorText,
  IconTile,
  MoreOptions,
  NumberField,
  OptionRow,
  Section,
  Segmented,
  Stepper,
  Switch,
  TextField,
  cardCls,
  type Icon,
} from "./fields";
import {
  BRIEF_OUTLINE,
  DESTINATIONS,
  MAX_EXAMPLES,
  exampleOf,
  DURATIONS,
  FOLLOWERS,
  LANGUAGES,
  PAY_CYCLES,
  PAY_MODELS,
  PLATFORMS,
  PROVINCES,
  RIGHTS,
  TYPES,
  budgetOf,
  creatorPublishes,
  earnedPerVideo,
  fmtKz,
  fmtNum,
  paysViews,
  plural,
  videosOf,
  withPayModel,
  withType,
  wordCount,
  type CampaignForm,
  type PayModel,
  type CampaignType,
  type Destination,
  type Errors,
} from "./campaigns";

export interface StepProps {
  form: CampaignForm;
  update: (patch: Partial<CampaignForm> | ((f: CampaignForm) => CampaignForm)) => void;
  errors: Errors;
  minDate: string;
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/* ---------------- 1. Campanha ---------------- */

export function CampaignStep({ form: f, update, errors, minDate }: StepProps) {
  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.6fr_1fr]">
        <TextField
          label="Nome da campanha"
          value={f.name}
          onChange={(name) => update({ name })}
          placeholder="Ex.: Regresso às aulas"
          maxLength={60}
          error={errors.name}
        />
        <TextField
          label="Marca"
          value={f.brand}
          onChange={(brand) => update({ brand })}
          placeholder="Ex.: Moco"
          autoComplete="organization"
          maxLength={60}
          error={errors.brand}
        />
      </div>

      <Section title="Tipo de campanha" error={errors.type}>
        <Cards label="Tipo de campanha" options={TYPES} icons={TYPE_ICONS} value={f.type} onChange={(t) => update((x) => withType(x, t))} />
      </Section>

      <Section title="Datas">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            label="Começa"
            type="date"
            min={minDate}
            value={f.startsOn}
            onChange={(startsOn) => update({ startsOn })}
            error={errors.startsOn}
          />
          <TextField
            label="Termina"
            // Sem data de fim, o campo mostra isso em vez de uma data que não conta.
            type={f.ongoing ? "text" : "date"}
            disabled={f.ongoing}
            min={f.startsOn || minDate}
            value={f.ongoing ? "Sem data de fim" : f.endsOn}
            onChange={(endsOn) => update({ endsOn })}
            error={errors.endsOn}
            aside={
              <span className="flex items-center gap-2 text-[12.5px] text-(--nv-text-2)">
                <span aria-hidden>Contínua</span>
                <Switch label="Campanha contínua" checked={f.ongoing} onChange={(ongoing) => update({ ongoing })} />
              </span>
            }
          />
        </div>
      </Section>
    </>
  );
}

/* ---------------- 2. Requisitos ---------------- */

export function RequirementsStep({ form: f, update, errors }: StepProps) {
  const publishes = creatorPublishes(f.type);
  const total = videosOf(f);
  const ads = f.type === "anuncios";
  const on = [
    f.access !== "nenhum" && f.access !== "visita" && "Produto",
    publishes && f.minFollowers > 0 && "Seguidores",
    publishes && f.approveFirst && "Aprovar antes",
    publishes && f.adLabel && "#pub",
    f.rights !== "redes" && "Anúncios",
  ].filter(Boolean);

  return (
    <>
      <Section title="Redes" error={errors.platforms}>
        <Chips
          label="Redes"
          multi
          options={PLATFORMS.map((p) => ({ ...p, media: <AppIcon id={p.id} /> }))}
          selected={f.platforms}
          onToggle={(p) => update((x) => ({ ...x, platforms: toggle(x.platforms, p) }))}
        />
      </Section>

      {f.platforms.length > 0 && (
        <Section title="Vídeos por criador" error={errors.posts}>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {PLATFORMS.filter((p) => f.platforms.includes(p.id)).map((p) => (
              <div key={p.id} className={`flex items-center gap-3 p-3 ${cardCls}`}>
                <AppIcon id={p.id} size={34} />
                <p className="min-w-0 flex-1 truncate text-[14px] font-semibold">{p.label}</p>
                <Stepper
                  label={`Vídeos no ${p.label}`}
                  value={f.posts[p.id]}
                  min={0}
                  max={30}
                  onChange={(n) => update((x) => ({ ...x, posts: { ...x.posts, [p.id]: n } }))}
                />
              </div>
            ))}
          </div>
          <div className="sq mt-2.5 flex items-center justify-between gap-3 rounded-[18px] bg-(--nv-accent-soft) px-4 py-3">
            <span className="flex items-center gap-2.5 text-[14px] font-semibold">
              <HugeiconsIcon icon={Video01Icon} size={18} strokeWidth={1.9} className="text-[#0076E8] dark:text-[#60B5FF]" />
              Total por criador
            </span>
            <span className="font-title text-[16px] font-bold tabular-nums">{plural(total, "vídeo", "vídeos")}</span>
          </div>
        </Section>
      )}

      <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 sm:gap-4">
        <Section title="Língua" tip="Cada criador usa a língua que preferir entre as escolhidas." error={errors.languages}>
          <Chips
            label="Língua"
            multi
            options={LANGUAGES}
            selected={f.languages}
            onToggle={(l) => update((x) => ({ ...x, languages: toggle(x.languages, l) }))}
          />
        </Section>
        <Section title="Duração">
          <Segmented label="Duração" options={DURATIONS} value={f.duration} onChange={(duration) => update({ duration })} />
        </Section>
      </div>

      <Section title="Criadores" error={errors.provinces}>
        <div className={`flex flex-col gap-3.5 p-3.5 ${cardCls}`}>
          <div className="flex items-center gap-3.5">
            <IconTile icon={UserGroupIcon} on />
            <p className="flex-1 text-[14px] font-semibold">Quantos</p>
            <Stepper label="Número de criadores" value={f.creators} min={1} max={50} onChange={(creators) => update({ creators })} />
          </div>
          <Segmented
            label="Onde"
            options={[
              { id: "pais", label: "Todo o país" },
              { id: "provincias", label: "Por província" },
            ]}
            value={f.nationwide ? "pais" : "provincias"}
            onChange={(v) => update({ nationwide: v === "pais" })}
          />
          {!f.nationwide && <ProvincePicker value={f.provinces} onChange={(provinces) => update({ provinces })} />}
        </div>
      </Section>

      {f.type === "visita" && (
        <TextField
          label="Local da visita"
          value={f.accessPlace}
          onChange={(accessPlace) => update({ accessPlace })}
          placeholder="Bairro, rua e referência"
          maxLength={160}
          error={errors.accessPlace}
        />
      )}

      <MoreOptions
        summary={on.length > 0 ? `Ligado: ${on.join(", ")}` : "Nenhuma ligada"}
        forceOpen={!!errors.accessPlace && f.type !== "visita"}
      >
        {f.type !== "visita" && (
          <OptionRow
            icon={PackageIcon}
            title="Dar o produto"
            body="Para o criador usar no vídeo."
            checked={f.access !== "nenhum"}
            onChange={(v) => update({ access: v ? "entrega" : "nenhum" })}
          >
            <Segmented
              label="Como o criador recebe o produto"
              options={[
                { id: "entrega", label: "Entregamos" },
                { id: "levantamento", label: "O criador levanta" },
              ]}
              value={f.access === "levantamento" ? "levantamento" : "entrega"}
              onChange={(access) => update({ access })}
            />
            {f.access === "levantamento" && (
              <div className="mt-3">
                <TextField
                  label="Onde levantar"
                  value={f.accessPlace}
                  onChange={(accessPlace) => update({ accessPlace })}
                  placeholder="Bairro, rua e referência"
                  maxLength={160}
                  error={errors.accessPlace}
                />
              </div>
            )}
          </OptionRow>
        )}
        {publishes && (
          <>
            <OptionRow
              icon={UserGroupIcon}
              title="Mínimo de seguidores"
              body="Só contas a partir deste tamanho."
              checked={f.minFollowers > 0}
              onChange={(v) => update({ minFollowers: v ? FOLLOWERS[0].id : 0 })}
            >
              <Chips
                label="Mínimo de seguidores"
                options={FOLLOWERS}
                selected={[f.minFollowers]}
                onToggle={(minFollowers) => update({ minFollowers })}
              />
            </OptionRow>
            <OptionRow
              icon={CheckmarkBadge01Icon}
              title="Aprovar antes de publicar"
              body="Vês o vídeo primeiro."
              checked={f.approveFirst}
              onChange={(approveFirst) => update({ approveFirst })}
            />
            <OptionRow
              icon={Tag01Icon}
              title="Identificar com #pub"
              body="Mostra que é uma parceria."
              checked={f.adLabel}
              onChange={(adLabel) => update({ adLabel })}
            />
          </>
        )}
        {ads ? (
          <div className={`p-3.5 ${cardCls}`}>
            <div className="mb-3.5 flex items-center gap-3.5">
              <IconTile icon={Megaphone01Icon} on />
              <p className="text-[14px] font-semibold">Uso em anúncios</p>
            </div>
            <Segmented
              label="Uso em anúncios"
              options={RIGHTS.filter((r) => r.id !== "redes")}
              value={f.rights}
              onChange={(rights) => update({ rights })}
            />
          </div>
        ) : (
          <OptionRow
            icon={Megaphone01Icon}
            title="Usar em anúncios"
            body="Podes promover os vídeos."
            checked={f.rights !== "redes"}
            onChange={(v) => update({ rights: v ? "anuncios-30" : "redes" })}
          >
            <Segmented
              label="Uso em anúncios"
              options={RIGHTS.filter((r) => r.id !== "redes")}
              value={f.rights}
              onChange={(rights) => update({ rights })}
            />
          </OptionRow>
        )}
      </MoreOptions>
    </>
  );
}

/** Só mostra as províncias escolhidas; as outras estão na lista do sistema. */
function ProvincePicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const id = useId();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {value.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(value.filter((x) => x !== p))}
          aria-label={`Remover ${p}`}
          className="sq inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-(--nv-accent-soft) pr-2.5 pl-3.5 text-[13px] font-semibold text-[#0062BF] dark:text-[#7CC2FF]"
        >
          {p}
          <HugeiconsIcon icon={Cancel01Icon} size={13} strokeWidth={2.4} />
        </button>
      ))}
      {value.length < PROVINCES.length && (
        <span className="relative inline-flex">
          <label htmlFor={id} className="sr-only">
            Adicionar província
          </label>
          <select
            id={id}
            value=""
            onChange={(e) => e.target.value && onChange([...value, e.target.value])}
            className="sq h-9 cursor-pointer appearance-none rounded-full bg-(--nv-fill) pr-9 pl-3.5 text-[13px] font-semibold text-(--nv-text)"
          >
            <option value="">Adicionar província</option>
            {PROVINCES.filter((p) => !value.includes(p)).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <HugeiconsIcon
            icon={ArrowDown01Icon}
            size={15}
            strokeWidth={2.2}
            className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-(--nv-text-3)"
          />
        </span>
      )}
    </div>
  );
}

/* ---------------- 3. Pagamento ---------------- */

export function PaymentStep({ form: f, update, errors }: StepProps) {
  const publishes = creatorPublishes(f.type);
  const views = paysViews(f.payModel);
  return (
    <>
      <Section title="Como pagas">
        <Cards
          label="Como pagas"
          options={publishes ? PAY_MODELS : PAY_MODELS.filter((m) => !m.views)}
          icons={PAY_ICONS}
          value={f.payModel}
          onChange={(m) => update((x) => withPayModel(x, m))}
        />
      </Section>

      <Section
        title="Valor"
        tip={views ? "O limite é o máximo que pagas por visualizações em cada vídeo. É ele que garante o custo máximo." : undefined}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {f.payModel === "fixo" && (
            <NumberField
              label="Por criador"
              value={f.payPerCreator}
              onChange={(payPerCreator) => update({ payPerCreator })}
              placeholder="0"
              error={errors.payPerCreator}
            />
          )}
          {(f.payModel === "video" || f.payModel === "misto") && (
            <div className={f.payModel === "misto" ? "sm:col-span-2" : ""}>
              <NumberField
                label="Por vídeo"
                value={f.payPerVideo}
                onChange={(payPerVideo) => update({ payPerVideo })}
                placeholder="0"
                error={errors.payPerVideo}
              />
            </div>
          )}
          {views && (
            <>
              <NumberField
                label="Por 1 000 visualizações"
                value={f.payPer1000}
                onChange={(payPer1000) => update({ payPer1000 })}
                placeholder="0"
                error={errors.payPer1000}
              />
              <NumberField
                label="Limite por vídeo"
                value={f.viewsCap}
                onChange={(viewsCap) => update({ viewsCap })}
                placeholder="0"
                error={errors.viewsCap}
              />
            </>
          )}
        </div>
        {views && f.payPer1000 > 0 && f.viewsCap > 0 && (
          <dl aria-label="Quanto ganha o criador por vídeo" className="sq mt-3 grid grid-cols-3 rounded-[18px] bg-(--nv-accent-soft) py-3 text-center">
            {[10_000, 50_000, 100_000].map((n) => (
              <div key={n} className="flex min-w-0 flex-col-reverse px-1">
                <dt className="text-[11.5px] text-(--nv-text-2)">{n / 1000} mil views</dt>
                <dd className="font-title text-[14px] font-bold tabular-nums sm:text-[16px]">{fmtKz(earnedPerVideo(f, n))}</dd>
              </div>
            ))}
          </dl>
        )}
      </Section>

      <Section title="Extras">
        <div className="flex flex-col gap-2.5">
          {publishes && (
            <OptionRow
              icon={ChampionIcon}
              title="Bónus por meta"
              body="Um valor extra por vídeo que lá chegue."
              checked={f.bonusOn}
              onChange={(bonusOn) => update({ bonusOn })}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <NumberField
                  label="Meta"
                  unit="views"
                  value={f.bonusViews}
                  onChange={(bonusViews) => update({ bonusViews })}
                  placeholder="0"
                  error={errors.bonusViews}
                />
                <NumberField
                  label="Bónus"
                  value={f.bonusAmount}
                  onChange={(bonusAmount) => update({ bonusAmount })}
                  placeholder="0"
                  error={errors.bonusAmount}
                />
              </div>
            </OptionRow>
          )}
          <OptionRow
            icon={Bus01Icon}
            title="Transporte e dados"
            body="Uma ajuda única por criador."
            checked={f.allowanceOn}
            onChange={(allowanceOn) => update({ allowanceOn })}
          >
            <NumberField
              label="Por criador"
              value={f.allowance}
              onChange={(allowance) => update({ allowance })}
              placeholder="0"
              error={errors.allowance}
            />
          </OptionRow>
        </div>
      </Section>

      <Section title="Quando pagas">
        <Segmented
          label="Quando pagas"
          options={views ? PAY_CYCLES.filter((c) => c.id !== "aprovacao") : PAY_CYCLES}
          value={f.payCycle}
          onChange={(payCycle) => update({ payCycle })}
        />
      </Section>

      <Budget form={f} />
    </>
  );
}

export function Budget({ form: f }: { form: CampaignForm }) {
  const b = budgetOf(f);
  if (b.total === 0) return null;
  const lines: [string, number][] = [
    [f.payModel === "fixo" ? plural(f.creators, "criador", "criadores") : plural(b.videos, "vídeo", "vídeos"), b.base],
    ["Visualizações, no limite", b.views],
    ["Bónus, se todos chegarem à meta", b.bonus],
    ["Transporte e dados", b.allowance],
  ];
  return (
    <section aria-label="Custo máximo" className={`p-4 ${cardCls}`}>
      <dl className="flex flex-col gap-2 text-[13.5px]">
        {lines
          .filter(([, v]) => v > 0)
          .map(([label, v]) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-(--nv-text-2)">{label}</dt>
              <dd className="shrink-0 font-semibold tabular-nums">{fmtKz(v)}</dd>
            </div>
          ))}
        <div className="mt-1 flex items-baseline justify-between gap-3 border-t border-(--nv-line) pt-3">
          <dt className="text-[14.5px] font-semibold">Custo máximo</dt>
          <dd className="font-title shrink-0 text-[20px] font-bold tabular-nums">{fmtKz(b.total)}</dd>
        </div>
      </dl>
    </section>
  );
}

/* ---------------- 4. Briefing ---------------- */

/** Moeda de kwanza, no traço dos outros ícones. */
const KwanzaIcon: Icon = [
  ["circle", { cx: "12", cy: "12", r: "10", stroke: "currentColor", strokeWidth: "1.5", key: "0" }],
  ["path", { d: "M7.5 8V16M11.75 8L7.5 12.4M9 10.9L12 16", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5", key: "1" }],
  ["path", { d: "M13.75 11.5H17L13.75 16H17", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5", key: "2" }],
];

const TYPE_ICONS: Record<CampaignType, Icon> = {
  ugc: Video01Icon,
  influencia: UserGroupIcon,
  anuncios: Megaphone01Icon,
  visita: Location01Icon,
};

const PAY_ICONS: Record<PayModel, Icon> = {
  video: Video01Icon,
  fixo: KwanzaIcon,
  views: ViewIcon,
  misto: PlusSignCircleIcon,
};

const DESTINATION_ICONS: Record<Exclude<Destination, "whatsapp">, Icon> = {
  nenhum: Cancel01Icon,
  loja: Globe02Icon,
  fisica: Store01Icon,
};

export function BriefStep({ form: f, update, errors }: StepProps) {
  const { mocoStores } = useWorkspaceSettings();
  const id = useId();
  const dest = DESTINATIONS.find((d) => d.id === f.destination);
  const words = wordCount(f.message);
  return (
    <>
      <Section title="Imagem de capa">
        <CoverPicker value={f.cover} onChange={(cover) => update({ cover })} />
      </Section>

      <section data-error={errors.message ? "" : undefined}>
        <label htmlFor={id} className="mb-3 block text-[17px] font-bold tracking-[-0.02em]">
          O que o criador vai fazer
        </label>
        <div
          className={`overflow-hidden ${cardCls} ${
            errors.message ? "!shadow-[0_0_0_1px_#FF3B30]" : "focus-within:!shadow-[0_0_0_1px_#4EA7EB,0_0_0_5px_rgba(78,167,235,0.15)]"
          }`}
        >
          <textarea
            id={id}
            rows={8}
            maxLength={4000}
            value={f.message}
            onChange={(e) => update({ message: e.target.value })}
            placeholder="O que mostrar, o que dizer e o que evitar."
            aria-invalid={errors.message ? true : undefined}
            aria-describedby={errors.message ? `${id}-e` : undefined}
            className="block w-full resize-y bg-transparent px-4 pt-4 pb-2 text-[15px] leading-relaxed text-(--nv-text) outline-none placeholder:text-(--nv-text-3)"
          />
          <div className="flex min-h-12 items-center justify-between gap-3 border-t border-(--nv-line) px-3 py-1.5">
            {f.message.trim() ? (
              <span />
            ) : (
              <button
                type="button"
                onClick={() => update({ message: BRIEF_OUTLINE })}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-[#0076E8] hover:bg-(--nv-fill) dark:text-[#60B5FF]"
              >
                <HugeiconsIcon icon={Note01Icon} size={16} strokeWidth={2} />
                Usar estrutura
              </button>
            )}
            <span className="pr-1 text-[12.5px] text-(--nv-text-3) tabular-nums">{plural(words, "palavra", "palavras")}</span>
          </div>
        </div>
        <ErrorText id={`${id}-e`}>{errors.message}</ErrorText>
      </section>

      <Section title="Vídeos de exemplo" tip="Links de vídeos com o estilo que queres. Os criadores veem-nos na campanha." aside={<span className="text-[12.5px] text-(--nv-text-3) tabular-nums">{f.examples.length}/{MAX_EXAMPLES}</span>}>
        <ExamplesField value={f.examples} onChange={(examples) => update({ examples })} />
      </Section>

      <Section title="Levar o cliente para" tip="O convite que o criador faz no fim do vídeo.">
        <Chips
          label="Levar o cliente para"
          options={DESTINATIONS.map(({ id, label }) =>
            id === "whatsapp" ? { id, label, media: <AppIcon id={id} /> } : { id, label, icon: DESTINATION_ICONS[id] },
          )}
          selected={[f.destination]}
          onToggle={(destination) => destination !== f.destination && update({ destination, destinationValue: "" })}
        />
        {dest?.field && (
          <div className="nuvi-step mt-3" key={dest.id}>
            <TextField
              label={dest.field}
              value={f.destinationValue}
              onChange={(destinationValue) => update({ destinationValue })}
              placeholder={dest.placeholder}
              inputMode={dest.id === "whatsapp" ? "tel" : dest.id === "loja" ? "url" : "text"}
              autoComplete={dest.id === "whatsapp" ? "tel" : "off"}
              maxLength={160}
              error={errors.destinationValue}
            />
          </div>
        )}
        {f.destination === "loja" && mocoStores.length > 0 && (
          <div className="mt-2.5">
            <Chips
              label="Lojas Moco ligadas"
              options={mocoStores.map((s) => ({ id: s.domain, label: s.name, icon: f.destinationValue === s.domain ? undefined : Add01Icon }))}
              selected={[f.destinationValue]}
              onToggle={(destinationValue) => update({ destinationValue })}
            />
          </div>
        )}
      </Section>
    </>
  );
}

const NET_NAME: Record<string, string> = { tiktok: "TikTok", instagram: "Instagram", youtube: "YouTube", facebook: "Facebook" };

/** Colar um link e carregar em Adicionar (ou Enter). Só aceita vídeos do TikTok, Instagram, YouTube e Facebook. */
function ExamplesField({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const full = value.length >= MAX_EXAMPLES;
  const add = () => {
    if (!draft.trim()) return;
    const e = exampleOf(draft);
    if (!e) return setError("Cola o link de um vídeo do TikTok, Instagram, YouTube ou Facebook.");
    if (value.includes(e.url)) return setError("Este vídeo já está na lista.");
    onChange([...value, e.url]);
    setDraft("");
    setError("");
  };
  return (
    <div className="flex flex-col gap-2.5">
      {value.length > 0 && (
        <ul className={`divide-y divide-(--nv-line) ${cardCls}`}>
          {value.map((url) => {
            const e = exampleOf(url);
            if (!e) return null;
            return (
              <li key={url} className="flex items-center gap-3 px-3.5 py-2.5">
                <AppIcon id={e.platform} size={26} />
                <a href={e.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 hover:underline">
                  <span className="block text-[14px] font-semibold">{e.handle || `Vídeo do ${NET_NAME[e.platform]}`}</span>
                  <span className="block truncate text-[12.5px] text-(--nv-text-3)">{e.url.replace(/^https:\/\//, "")}</span>
                </a>
                <button
                  type="button"
                  onClick={() => onChange(value.filter((x) => x !== url))}
                  aria-label={`Tirar ${e.handle || "este vídeo"} dos exemplos`}
                  className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-(--nv-text-2) hover:bg-(--nv-fill) hover:text-(--nv-text)"
                >
                  <HugeiconsIcon icon={Cancel01Icon} size={16} strokeWidth={2.2} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {!full && (
        <div className="flex items-start gap-2" onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), add())}>
          <div className="min-w-0 flex-1">
            <TextField
              label="Link do vídeo"
              value={draft}
              onChange={(v) => {
                setDraft(v);
                if (error) setError("");
              }}
              placeholder="tiktok.com/@conta/video/…"
              inputMode="url"
              autoComplete="off"
              maxLength={400}
              error={error}
            />
          </div>
          <button
            type="button"
            onClick={add}
            disabled={!draft.trim()}
            className="sq mt-9 inline-flex h-12 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-(--nv-solid) px-4 text-[14px] font-semibold text-[#0076E8] shadow-[inset_0_0_0_1.5px_#4EA7EB] transition-colors hover:bg-(--nv-accent-soft) disabled:cursor-default disabled:opacity-50 dark:text-[#60B5FF]"
          >
            <HugeiconsIcon icon={Add01Icon} size={16} strokeWidth={2.2} />
            Adicionar
          </button>
        </div>
      )}
    </div>
  );
}

/** Formata o número de seguidores para os resumos. */
export const followersText = (n: number) => (n > 0 ? `${fmtNum(n)}+ seguidores` : "");
