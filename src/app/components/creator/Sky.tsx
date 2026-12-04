// O fundo da área do criador: o céu da Nuvi (public/LP.svg). Fica parado (no telemóvel, fixed com a
// altura do ecrã inteiro; no computador, preso ao cartão arredondado) enquanto o conteúdo desliza por cima.
// Ancorado em baixo, para a relva ficar sempre à vista.
// No tema escuro, escurece por cima para o texto continuar a ler-se bem.
export default function Sky() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-0 h-lvh overflow-hidden lg:absolute lg:inset-0 lg:h-auto">
      <div className="absolute inset-0 bg-[#4FA9EE] bg-[url(/LP.svg)] bg-cover bg-[50%_100%] bg-no-repeat" />
      <div className="absolute inset-0 hidden bg-[linear-gradient(180deg,rgba(8,20,36,0.86),rgba(10,24,42,0.78))] dark:block" />
    </div>
  );
}
