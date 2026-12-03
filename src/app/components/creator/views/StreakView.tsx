"use client";

// Ofensiva: dias seguidos a entregar vídeos. Conta um dia sempre que envias um vídeo ou uma nova
// versão (hora de Luanda). Tudo vem das entregas: nada é estimado nem dado como prémio falso.
import { HugeiconsIcon } from "@hugeicons/react";
import { CheckmarkCircle02Icon, FireIcon } from "@hugeicons/core-free-icons";
import { LoadError } from "@/app/components/feedback";
import { useEarnings } from "../data";
import { BackTitle, Panel, Section } from "../parts";

const MILESTONES = [7, 14, 30, 60, 90];
const WEEK = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DAY = 86_400_000;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
const at = (d: string) => Date.parse(`${d}T12:00:00Z`);
const LONG = new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", timeZone: "UTC" });

/** A chama da Nuvi: laranja, num círculo, com brilho por dentro. */
function Flame({ size = 96, on = true }: { size?: number; on?: boolean }) {
  return (
    <span
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full ${
        on
          ? "bg-[radial-gradient(circle_at_35%_30%,#FFD27A,#FF8A1F_55%,#F25C05)] text-white shadow-[inset_0_2px_6px_rgba(255,255,255,0.55),0_14px_30px_-12px_rgba(242,92,5,0.7)]"
          : "bg-(--nv-fill) text-(--nv-text-3)"
      }`}
      style={{ width: size, height: size }}
    >
      <HugeiconsIcon icon={FireIcon} size={size * 0.52} strokeWidth={1.8} />
    </span>
  );
}

export default function StreakView() {
  const q = useEarnings();
  const d = q.data;

  if (!d)
    return (
      <div className="flex flex-col gap-6">
        <BackTitle href="/criador">Ofensiva</BackTitle>
        {q.error ? (
          <Panel>
            <LoadError message={q.error} onRetry={q.reload} />
          </Panel>
        ) : (
          <Panel className="h-72 animate-pulse motion-reduce:animate-none">{null}</Panel>
        )}
      </div>
    );

  const { today, days, best } = d.streak;
  const active = new Set(days);
  const current = d.streakDays;
  const t = at(today);
  // A semana de hoje, de domingo a sábado.
  const sunday = t - new Date(t).getUTCDay() * DAY;
  const week = WEEK.map((label, i) => {
    const day = iso(sunday + i * DAY);
    return { label, day, on: active.has(day), isToday: day === today, future: day > today };
  });
  const last = active.has(today) ? t : t - DAY;
  const startedOn = current > 0 ? iso(last - (current - 1) * DAY) : null;
  const target = MILESTONES.find((m) => m > current) ?? MILESTONES[MILESTONES.length - 1];
  const marks = MILESTONES.filter((m) => m <= target);
  const doneToday = active.has(today);

  return (
    <div className="flex flex-col gap-7">
      <BackTitle href="/criador">Ofensiva</BackTitle>

      <Panel className="!p-5 sm:!p-6">
        <div className="flex items-center justify-center gap-5">
          <Flame on={current > 0} />
          <div>
            <p className={`text-[44px] leading-none font-bold tracking-[-0.04em] tabular-nums ${current ? "text-[#F25C05]" : "text-(--nv-text-3)"}`}>
              {current}
            </p>
            <p className={`mt-1 text-[17px] font-bold ${current ? "text-[#F25C05]" : "text-(--nv-text-2)"}`}>
              {current === 1 ? "dia seguido!" : current ? "dias seguidos!" : "dias seguidos"}
            </p>
          </div>
        </div>
        <ol className="mt-6 grid grid-cols-7 gap-1.5 sm:gap-2.5">
          {week.map((w) => (
            <li
              key={w.day}
              aria-label={`${w.label}${w.on ? ", com entrega" : ""}${w.isToday ? ", hoje" : ""}`}
              className={`flex flex-col items-center gap-1.5 rounded-full py-2.5 ${
                w.isToday ? "shadow-[0_0_0_2px_#FF8A1F]" : "shadow-[0_0_0_1px_var(--nv-line)]"
              } ${w.on ? "bg-[#FFF3E8] dark:bg-[#FF8A1F]/12" : "bg-(--nv-solid)"}`}
            >
              <span className={`text-[11.5px] font-semibold ${w.isToday ? "text-[#F25C05]" : "text-(--nv-text-3)"}`}>{w.label}</span>
              <HugeiconsIcon
                icon={FireIcon}
                size={22}
                strokeWidth={1.9}
                className={w.on ? "text-[#F25C05]" : w.future ? "text-(--nv-line-strong)" : "text-(--nv-text-3)/50"}
              />
            </li>
          ))}
        </ol>
        <p className="mt-4 text-center text-[13px] text-(--nv-text-2)">
          {doneToday
            ? "Hoje já conta. Volta amanhã para a ofensiva continuar."
            : current
              ? "Entrega um vídeo hoje para não perderes a ofensiva."
              : "Entrega um vídeo para começares. Cada dia com uma entrega conta."}
        </p>
      </Panel>

      <Section title="Desafio">
        <Panel>
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[16px] font-bold">Desafio de {target} dias</p>
            <p className="text-[14px] font-semibold text-(--nv-text-2) tabular-nums">
              Dia {Math.min(current, target)} de {target}
            </p>
          </div>
          <div className="relative mt-6 mb-3 h-3 rounded-full bg-(--nv-fill)">
            <span
              className="absolute inset-y-0 left-0 rounded-full bg-[linear-gradient(90deg,#FFB547,#F25C05)] transition-[width] duration-500 motion-reduce:transition-none"
              style={{ width: `${Math.min(100, (current / target) * 100)}%` }}
            />
            {marks.map((m) => (
              <span
                key={m}
                className={`absolute top-1/2 flex h-7 min-w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full px-1 text-[11px] font-bold tabular-nums ${
                  current >= m ? "bg-[#F25C05] text-white" : "bg-(--nv-solid) text-(--nv-text-2) shadow-[0_0_0_1.5px_var(--nv-line-strong)]"
                }`}
                style={{ left: `${Math.min(97, (m / target) * 100)}%` }}
              >
                {m}
              </span>
            ))}
          </div>
        </Panel>
        <div className={`sq grid grid-cols-2 overflow-hidden rounded-[22px] bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line)]`}>
          <div className="px-4 py-4 text-center">
            <p className="text-[16px] font-bold">{startedOn ? LONG.format(new Date(at(startedOn))) : "Não iniciada"}</p>
            <p className="mt-0.5 text-[12.5px] text-(--nv-text-2)">Ofensiva começou</p>
          </div>
          <div className="border-l border-(--nv-line) px-4 py-4 text-center">
            <p className="text-[16px] font-bold tabular-nums">
              {best} {best === 1 ? "dia" : "dias"}
            </p>
            <p className="mt-0.5 text-[12.5px] text-(--nv-text-2)">Recorde</p>
          </div>
        </div>
      </Section>

      <Section title="Marcos">
        <ol className="flex flex-col gap-3">
          {MILESTONES.map((m, i) => {
            const reached = best >= m;
            const next = !reached && MILESTONES.slice(0, i).every((x) => best >= x);
            return (
              <li key={m} className="relative flex items-center gap-3">
                {i < MILESTONES.length - 1 && (
                  <span aria-hidden className="absolute top-12 left-[21px] h-5 border-l-2 border-dashed border-(--nv-line-strong)" />
                )}
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[13px] font-bold tabular-nums ${
                    reached ? "bg-[#F25C05] text-white" : "bg-(--nv-solid) text-(--nv-text-2) shadow-[0_0_0_1.5px_var(--nv-line-strong)]"
                  }`}
                >
                  {m}
                </span>
                <span
                  className={`sq flex min-h-14 flex-1 items-center justify-between gap-3 rounded-[18px] px-4 ${
                    next
                      ? "bg-[#FFF3E8] shadow-[0_0_0_1.5px_#FF8A1F] dark:bg-[#FF8A1F]/12"
                      : "bg-(--nv-solid) shadow-[0_0_0_1px_var(--nv-line)]"
                  }`}
                >
                  <span className="text-[14.5px] font-bold">{m} dias seguidos</span>
                  {reached ? (
                    <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-(--nv-success)">
                      <HugeiconsIcon icon={CheckmarkCircle02Icon} size={16} strokeWidth={2.2} /> Conseguido
                    </span>
                  ) : (
                    <span className="text-[13px] font-semibold text-(--nv-text-2) tabular-nums">
                      {next ? `Faltam ${m - current} ${m - current === 1 ? "dia" : "dias"}` : "Por conseguir"}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      </Section>
    </div>
  );
}
