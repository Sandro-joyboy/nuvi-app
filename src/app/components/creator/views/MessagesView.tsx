import { HugeiconsIcon } from "@hugeicons/react";
import { BubbleChatIcon } from "@hugeicons/core-free-icons";
import { Panel } from "../parts";

export default function MessagesView() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-[28px] font-bold tracking-[-0.03em] sm:text-[32px]">Mensagens</h1>
      <Panel className="flex flex-col items-center py-14 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-(--nv-accent-soft) text-[#0076E8] dark:text-[#60B5FF]">
          <HugeiconsIcon icon={BubbleChatIcon} size={26} strokeWidth={1.9} />
        </span>
        <p className="mt-4 text-[17px] font-bold">As conversas com as marcas chegam em breve</p>
        <p className="mt-1 max-w-[360px] text-[13.5px] text-(--nv-text-3)">Por agora, acompanha as tuas candidaturas em As minhas campanhas.</p>
      </Panel>
    </div>
  );
}
