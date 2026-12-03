import GlassIcon from "@/app/components/dashboard/GlassIcon";
import { PageTitle, ui } from "../parts";

const panel = ui.card;

export default function MessagesView() {
  return (
    <div className="flex flex-col gap-6">
      <PageTitle>Mensagens</PageTitle>
      <section className={`${panel} flex min-h-[340px] flex-col items-center justify-center px-6 py-12 text-center`}>
        <GlassIcon name="chat" size={120} />
        <p className="mt-5 text-[19px] font-bold tracking-[-0.02em]">Ainda sem conversas</p>
        <p className="mt-1 max-w-[360px] text-[13.5px] text-(--nv-text-2)">
          As conversas com as marcas chegam em breve. Por agora, acompanha tudo em As minhas campanhas.
        </p>
      </section>
    </div>
  );
}
