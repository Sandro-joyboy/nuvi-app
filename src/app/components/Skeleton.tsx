// Esqueletos mostrados ao navegar, enquanto a página nova carrega (loading.tsx).
// Só blocos cinzentos a pulsar: nada de dados nem de pedidos.

const bone = "animate-pulse rounded-[10px] bg-(--nv-fill) motion-reduce:animate-none";

function Bone({ className = "", style }: { className?: string; style?: React.CSSProperties }) {
  return <span aria-hidden className={`block ${bone} ${className}`} style={style} />;
}

function Row() {
  return (
    <div className="flex items-center gap-3 py-3">
      <Bone className="h-11 w-11 shrink-0 !rounded-full" />
      <div className="min-w-0 flex-1">
        <Bone className="h-3.5 w-2/5" />
        <Bone className="mt-2 h-3 w-3/5" />
      </div>
      <Bone className="h-8 w-16 shrink-0 !rounded-full" />
    </div>
  );
}

const creatorCard = "sq rounded-[24px] bg-(--nv-solid) p-4 shadow-[0_0_0_1px_var(--nv-line),0_12px_32px_-20px_rgba(0,50,110,0.45)] sm:p-5";
const brandCard = "sq rounded-[22px] bg-(--nv-solid) p-5 shadow-[0_0_0_0.5px_var(--nv-line-strong),0_1px_3px_-1px_var(--nv-shadow)]";

/** Área do criador: título, um cartão de destaque e uma lista. */
export function CreatorSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="A carregar" className="flex flex-col gap-4">
      <div>
        <Bone className="h-7 w-44" />
        <Bone className="mt-2.5 h-3.5 w-64 max-w-full" />
      </div>
      <div className={creatorCard}>
        <div className="flex items-center gap-3">
          <Bone className="h-14 w-14 shrink-0 !rounded-[16px]" />
          <div className="flex-1">
            <Bone className="h-4 w-1/2" />
            <Bone className="mt-2 h-3 w-1/3" />
          </div>
        </div>
        <Bone className="mt-5 h-11 w-full !rounded-full" />
      </div>
      <div className={`${creatorCard} divide-y divide-(--nv-line) !py-1`}>
        <Row />
        <Row />
        <Row />
      </div>
    </div>
  );
}

/** Painel da marca: título, filtros, números e uma tabela. */
export function BrandSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="A carregar" className="mx-auto flex w-full max-w-[1360px] flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Bone className="h-8 w-52" />
          <Bone className="mt-2.5 h-3.5 w-72 max-w-full" />
        </div>
        <Bone className="h-10 w-36 !rounded-full" />
      </div>
      <div className="flex gap-2">
        {[64, 80, 72].map((w) => (
          <Bone key={w} className="h-9 !rounded-full" style={{ width: w }} />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={brandCard}>
            <Bone className="h-3 w-1/2" />
            <Bone className="mt-3 h-7 w-2/3" />
          </div>
        ))}
      </div>
      <div className={`${brandCard} divide-y divide-(--nv-line) !py-1`}>
        <Row />
        <Row />
        <Row />
        <Row />
      </div>
    </div>
  );
}
