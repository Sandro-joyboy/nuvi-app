"use client";

// Dados que só existem no servidor: o trabalho dos criadores, os números, o dinheiro e os avisos.
// Nas decisões, o ecrã muda logo. Se o servidor recusar, volta ao que estava e aparece um aviso.
import { toast } from "@/app/components/feedback";
import { activities, dailyStats, payouts, serverNotifications, topPosts, wallet } from "@/app/components/dashboard/home-data";
import type { Activity, DailyStats, Payout, ServerNotification, TopPost, Wallet } from "@/app/components/dashboard/home-data";
import { applicants, requests, submissions } from "@/app/components/dashboard/inbox";
import type {
  Applicant,
  ApplicantStatus,
  CreatorRequest,
  RequestStatus,
  Submission,
  SubmissionStatus,
  VideoComment,
} from "@/app/components/dashboard/inbox";
import { creators, toCreatorProfile, type CreatorRow } from "@/app/components/onboarding/creators";
import { api, companyPath, type ApiResult } from "./api";
import { notify } from "./status";

interface Inbox {
  applicants: Applicant[];
  requests: CreatorRequest[];
  submissions: Submission[];
  notifications: ServerNotification[];
}

/** Muda quando uma ação começa ou acaba: uma leitura feita a meio já não serve. */
let version = 0;
let saving = 0;

/** Se falhar, fica o que já estava no ecrã. A próxima ronda volta a tentar. */
export async function refreshInbox() {
  const before = version;
  if (saving > 0) return;
  const { data } = await api<Inbox>("GET", companyPath("/inbox"));
  if (!data || version !== before) return;
  applicants.set(data.applicants);
  requests.set(data.requests);
  submissions.set(data.submissions);
  serverNotifications.set(data.notifications);
}

export async function refreshOverview() {
  const [overview, money, people] = await Promise.all([
    api<{ dailyStats: DailyStats[]; topPosts: TopPost[]; activities: Activity[] }>("GET", companyPath("/overview")),
    api<{ wallet: Omit<Wallet, "id">; payouts: Payout[] }>("GET", companyPath("/payments")),
    api<{ items: CreatorRow[] }>("GET", companyPath("/creators")),
  ]);
  if (overview.data) {
    dailyStats.set(overview.data.dailyStats);
    topPosts.set(overview.data.topPosts);
    activities.set(overview.data.activities);
  }
  if (money.data) {
    wallet.set([{ id: "wallet", ...money.data.wallet }]);
    payouts.set(money.data.payouts);
  }
  if (people.data) creators.set(people.data.items.map(toCreatorProfile));
}

/** Faz a ação. Se falhar, avisa e mostra outra vez o que está no servidor. */
async function save(request: Promise<ApiResult<unknown>>, undo: () => void, done?: string) {
  version++;
  saving++;
  const r = await request;
  saving--;
  version++;
  if (r.ok) {
    if (done) toast(done);
    return;
  }
  undo();
  notify(r.error);
  void refreshInbox();
}

type Status = { applicants: ApplicantStatus; requests: RequestStatus; submissions: SubmissionStatus };

// O que a marca lê depois de decidir, quando o servidor confirma. O criador é avisado por e-mail e no sino.
const DONE: { [K in keyof Status]: Partial<Record<Status[K], (n: number) => string>> } = {
  applicants: {
    aceite: (n) => (n === 1 ? "Candidato aceite. Avisámos o criador." : `${n} candidatos aceites. Avisámos os criadores.`),
    recusado: (n) => (n === 1 ? "Candidatura recusada" : `${n} candidaturas recusadas`),
    pendente: () => "Voltou a ficar por decidir",
  },
  requests: {
    aprovado: (n) => (n === 1 ? "Pedido aprovado" : `${n} pedidos aprovados`),
    recusado: (n) => (n === 1 ? "Pedido recusado" : `${n} pedidos recusados`),
    criador: () => "Devolvido ao criador",
  },
  submissions: {
    aprovada: (n) => (n === 1 ? "Vídeo aprovado. Avisámos o criador." : `${n} vídeos aprovados. Avisámos os criadores.`),
    criador: () => "Alterações pedidas ao criador",
    recusada: (n) => (n === 1 ? "Vídeo recusado" : `${n} vídeos recusados`),
    rever: () => "Voltou para revisão",
  },
};

function decide<K extends keyof Status>(
  kind: K,
  list: { get: () => { id: string; status: Status[K] }[]; update: (ids: string[], change: (x: { id: string }) => { status: Status[K] }) => void },
  ids: string[],
  status: Status[K],
) {
  if (ids.length === 0) return;
  const before = new Map(
    list
      .get()
      .filter((x) => ids.includes(x.id))
      .map((x) => [x.id, x.status]),
  );
  list.update(ids, () => ({ status }));
  void save(
    api("PATCH", companyPath(`/${kind}`), { ids, status }),
    () => list.update([...before.keys()], (x) => ({ status: before.get(x.id)! })),
    (DONE[kind] as Partial<Record<string, (n: number) => string>>)[status]?.(ids.length),
  );
}

export const decideApplicants = (ids: string[], status: ApplicantStatus) => decide("applicants", applicants, ids, status);
export const decideRequests = (ids: string[], status: RequestStatus) => decide("requests", requests, ids, status);
export const decideSubmissions = (ids: string[], status: SubmissionStatus) => decide("submissions", submissions, ids, status);

const commentPath = (submissionId: string, id: string) => companyPath(`/submissions/${submissionId}/comments/${id}`);

export function addComment(submissionId: string, c: VideoComment) {
  submissions.update([submissionId], (s) => ({ comments: [...s.comments, c] }));
  const { versionId, time, text } = c;
  void save(api("PUT", commentPath(submissionId, c.id), { versionId, time, text }), () =>
    submissions.update([submissionId], (s) => ({ comments: s.comments.filter((x) => x.id !== c.id) })),
  );
}

export function resolveComment(submissionId: string, id: string, resolved: boolean) {
  const change = (value: boolean) =>
    submissions.update([submissionId], (s) => ({
      comments: s.comments.map((c) => (c.id === id ? { ...c, resolved: value } : c)),
    }));
  change(resolved);
  void save(api("PATCH", commentPath(submissionId, id), { resolved }), () => change(!resolved));
}

export function readNotifications(ids: string[]) {
  const unread = serverNotifications
    .get()
    .filter((n) => !n.read && ids.includes(n.id))
    .map((n) => n.id);
  if (unread.length === 0) return;
  serverNotifications.update(unread, () => ({ read: true }));
  void save(api("PATCH", companyPath("/notifications"), { ids: unread }), () => serverNotifications.update(unread, () => ({ read: false })));
}

/** A nota da marca a um vídeo aprovado (1 a 5). */
export function rateSubmission(submissionId: string, rating: number) {
  const before = submissions.get().find((s) => s.id === submissionId)?.rating ?? null;
  submissions.update([submissionId], () => ({ rating }));
  void save(api("PATCH", companyPath(`/submissions/${submissionId}/rating`), { rating }), () =>
    submissions.update([submissionId], () => ({ rating: before })),
  );
}

/** Paga criadores com o saldo da carteira. Devolve o erro, se houver; depois volta a ler a carteira. */
export async function payCreators(ids: string[]): Promise<string | null> {
  const r = await api<{ paid: number }>("POST", companyPath("/payments/pay"), { ids });
  void refreshOverview();
  return r.ok ? null : r.error;
}
