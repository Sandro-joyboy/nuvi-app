"use client";

import { useDraft } from "@/app/components/session";
import { LoadError } from "@/app/components/feedback";
import Link from "next/link";
import { Fragment, useEffect, useRef, useState, type FormEvent } from "react";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowLeft01Icon, SentIcon } from "@hugeicons/core-free-icons";
import { fmtClock, fmtDay, isSameDay } from "@/app/components/dashboard/messages";
import { sendMessage, useConversation, type Message } from "../data";
import { Panel, ui } from "../parts";
import { BrandMark } from "./MessagesView";

/** Uma conversa com a marca. As mensagens novas chegam de 15 em 15 segundos. */
export default function ConversationView({ id }: { id: string }) {
  const { data, error, loading, reload } = useConversation(id);
  // O que estou a escrever fica guardado se a sessão cair ou a página recarregar.
  const [text, setText, clearText] = useDraft(`conversa:${id}`);
  const [sending, setSending] = useState(false);
  const [fail, setFail] = useState("");
  // As que acabei de enviar, até o servidor as devolver.
  const [sent, setSent] = useState<Message[]>([]);
  const end = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const serverMessages = data?.messages ?? [];
  const messages = [...serverMessages, ...sent.filter((m) => !serverMessages.some((s) => s.id === m.id))];
  const count = messages.length;

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [count]);

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setFail("");
    const r = await sendMessage({ conversationId: id }, body);
    setSending(false);
    if (!r.ok || !r.data) return setFail(r.error);
    setSent((l) => [...l, r.data!.message]);
    clearText();
    input.current?.focus();
    reload();
  };

  const back = (
    <Link
      href="/criador/mensagens"
      className="-ml-1 inline-flex w-fit items-center gap-1 rounded-full px-1 text-[13.5px] font-semibold text-(--nv-text-2) hover:text-(--nv-text)"
    >
      <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={2} />
      Mensagens
    </Link>
  );

  if (!data) {
    return (
      <div className="flex flex-col gap-6">
        {back}
        <Panel className={loading ? "h-80 animate-pulse motion-reduce:animate-none" : "py-12 text-center"}>
          {loading ? null : error && error !== "Não encontrado." ? (
            <LoadError compact message={error} onRetry={reload} />
          ) : (
            <>
              <p className="text-[17px] font-bold">Conversa não encontrada</p>
              <p className="mt-1 text-[13.5px] text-(--nv-text-2)">
                {error && error !== "Não encontrado." ? error : "Esta conversa não existe ou já não está na tua lista."}
              </p>
            </>
          )}
        </Panel>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {back}
      <header className="flex items-center gap-3">
        <BrandMark name={data.brand.name} logo={null} size={48} />
        <div className="min-w-0">
          <h1 className="truncate text-[22px] leading-tight font-bold tracking-[-0.03em]">{data.brand.name}</h1>
          {data.campaign && (
            <Link href={`/criador/campanhas/${data.campaign.id}`} className={`${ui.link} block truncate`}>
              {data.campaign.name}
            </Link>
          )}
        </div>
      </header>

      <Panel className="flex min-h-[420px] flex-col !p-3 sm:!p-4">
        <div className="flex flex-1 flex-col gap-1.5 overflow-y-auto">
          {messages.length === 0 && (
            <p className="m-auto max-w-[300px] py-10 text-center text-[13.5px] text-(--nv-text-2)">
              Ainda não há mensagens. Escreve a primeira à marca.
            </p>
          )}
          {messages.map((m, i) => {
            const at = Date.parse(m.at);
            const prev = messages[i - 1];
            const newDay = !prev || !isSameDay(Date.parse(prev.at), at);
            return (
              <Fragment key={m.id}>
                {newDay && <p className="my-2 text-center text-[11.5px] font-semibold text-(--nv-text-2)">{fmtDay(at)}</p>}
                <div className={`flex ${m.mine ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[82%] rounded-[18px] px-3.5 py-2.5 text-[14.5px] leading-snug whitespace-pre-wrap break-words ${
                      m.mine
                        ? "rounded-br-[6px] bg-nuvi text-white shadow-[inset_0_0_10px_rgba(255,255,255,0.25)]"
                        : "rounded-bl-[6px] bg-(--nv-fill) text-(--nv-text)"
                    }`}
                  >
                    {m.body}
                    <span className={`mt-1 block text-right text-[10.5px] tabular-nums ${m.mine ? "text-white/80" : "text-(--nv-text-2)"}`}>
                      {fmtClock(at)}
                    </span>
                  </div>
                </div>
              </Fragment>
            );
          })}
          <div ref={end} />
        </div>

        <form onSubmit={submit} className="mt-3 flex items-end gap-2 border-t border-(--nv-line) pt-3">
          <textarea
            ref={input}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void submit();
              }
            }}
            rows={1}
            maxLength={5000}
            aria-label="Mensagem"
            placeholder="Escreve uma mensagem"
            className={`${ui.field} min-h-12 flex-1 resize-none !py-3 leading-snug`}
          />
          <button
            type="submit"
            disabled={!text.trim() || sending}
            aria-label="Enviar"
            title="Enviar"
            className="nuvi-btn sq !h-12 !w-12 shrink-0 !p-0 disabled:opacity-50"
          >
            <HugeiconsIcon icon={SentIcon} size={20} strokeWidth={2} />
          </button>
        </form>
        {fail && (
          <p role="alert" className="mt-2 text-[13px] font-medium text-(--nv-danger)">
            {fail}
          </p>
        )}
      </Panel>
    </div>
  );
}
