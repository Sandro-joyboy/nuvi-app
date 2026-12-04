// Termos e Política de Privacidade da Nuvi. Escritos a partir do que a plataforma faz de facto
// (ver os comentários no código citado). Antes do lançamento oficial, têm de ser revistos por um
// jurista: identificação da entidade, contactos e transferências de dados para fora de Angola.

export interface LegalSection {
  id: string;
  title: string;
  /** Parágrafos; um array dentro é uma lista. */
  body: (string | string[])[];
}

export interface LegalDoc {
  title: string;
  updated: string;
  intro: string;
  sections: LegalSection[];
}

const CONTACT = "pelo WhatsApp +244 972 772 205";

export const TERMS: LegalDoc = {
  title: "Termos de Utilização",
  updated: "4 de dezembro de 2026",
  intro:
    "Estes termos explicam como funciona a Nuvi, o que podes esperar de nós e o que esperamos de ti. Ao criar uma conta ou usar a Nuvi, aceitas estes termos e a Política de Privacidade.",
  sections: [
    {
      id: "servico",
      title: "1. O que é a Nuvi",
      body: [
        "A Nuvi é uma plataforma que liga marcas a criadores de conteúdo em Angola. As marcas publicam campanhas de conteúdo gerado por criadores (UGC); os criadores candidatam-se ou são convidados, gravam, entregam os vídeos e recebem pelos que forem aprovados.",
        "A Nuvi não é parte nos acordos de conteúdo entre marcas e criadores: dá as ferramentas (campanhas, mensagens, entregas, aprovações e pagamentos) e decide as disputas de pagamento quando lhe são apresentadas.",
      ],
    },
    {
      id: "contas",
      title: "2. Contas",
      body: [
        "Há dois tipos de conta: marca e criador. Entras com o teu e-mail (código de uso único) ou com o Google. Podes ativar a verificação em dois passos em Definições.",
        "Os dados que dás têm de ser verdadeiros e teus. És responsável pelo que acontece na tua conta; se suspeitares de acesso indevido, termina as sessões em Definições e avisa-nos.",
        "Para seres criador precisas de ter pelo menos 16 anos. Entre os 16 e os 18 anos, só podes usar a Nuvi com autorização dos teus pais ou de quem te represente legalmente.",
        "Uma marca pode convidar pessoas para a sua equipa. Quem aceita trabalha na empresa de quem convidou, com a função escolhida (gestor ou administrador), e a dona da conta responde pelo que a equipa faz.",
      ],
    },
    {
      id: "marcas",
      title: "3. Regras para marcas",
      body: [
        "Ao publicar uma campanha, comprometes-te a:",
        [
          "descrever com verdade o produto, o briefing, o valor por vídeo e os direitos de uso;",
          "não pedir conteúdo enganoso, ilegal, ofensivo ou que viole direitos de terceiros;",
          "decidir as entregas num prazo razoável e pagar os vídeos que aprovares, no valor e no prazo da campanha;",
          "usar os vídeos só dentro dos direitos de uso escolhidos na campanha.",
        ],
        "Se contestares um pagamento, a equipa da Nuvi analisa a entrega e o briefing e decide a favor de uma das partes. Ambas são avisadas com a explicação.",
      ],
    },
    {
      id: "criadores",
      title: "4. Regras para criadores",
      body: [
        "Ao entregar um vídeo, garantes que:",
        [
          "o conteúdo é original e teu, e tens autorização de quem aparece nele e da música ou imagens que usas;",
          "segues o briefing e as regras de cada rede social, incluindo indicar que se trata de publicidade quando for o caso;",
          "os números das tuas redes são reais (as redes ligadas pela própria rede mostram os números oficiais).",
        ],
        "Quando um vídeo é aprovado e pago, a marca pode usá-lo de acordo com os direitos de uso da campanha: só nas redes (publicações orgânicas) ou também em anúncios pagos durante 30 ou 90 dias. Continuas a ser o autor do vídeo.",
      ],
    },
    {
      id: "pagamentos",
      title: "5. Pagamentos",
      body: [
        "As marcas carregam a carteira em Kwanzas (por Multicaixa Express ou referência, quando disponíveis) e pagam os vídeos aprovados a partir dela. O criador recebe o valor combinado na campanha.",
        "Os criadores levantam o saldo para o método que escolherem (transferência bancária para IBAN ou carteiras móveis disponíveis). Os levantamentos são confirmados pela equipa da Nuvi antes de serem pagos.",
        "Os valores ficam registados na Nuvi para que ambas as partes possam acompanhar o que foi pago e quando.",
      ],
    },
    {
      id: "plano",
      title: "6. Teste grátis e Nuvi Pro",
      body: [
        "Cada e-mail tem direito a um teste grátis de 1 dia (24 horas), sem cartão. Apagar a conta e criar outra com o mesmo e-mail não dá um novo teste.",
        "Depois do teste, criar campanhas, convidar e aceitar criadores, aprovar vídeos e pagar precisa do plano Nuvi Pro: 24 900 Kz por mês ou 249 000 Kz por ano. Os preços podem mudar; a mudança não afeta períodos já pagos.",
        "O Nuvi Pro paga-se por transferência bancária, com a referência indicada na Nuvi, e o comprovativo enviado por WhatsApp. O plano fica ativo quando confirmarmos o pagamento e não se renova sozinho.",
        "Os períodos já ativados não são reembolsáveis, salvo quando a lei o exija ou quando a Nuvi não conseguir prestar o serviço por causa que lhe seja imputável.",
      ],
    },
    {
      id: "conteudo",
      title: "7. Conteúdo proibido e suspensão",
      body: [
        "Não é permitido usar a Nuvi para conteúdo ilegal, discriminatório, sexual explícito, violento, que engane os consumidores ou que use dados de outras pessoas sem autorização, nem para spam, fraude ou tentativas de contornar a segurança da plataforma.",
        "Podemos esconder campanhas e suspender contas que violem estes termos. A pessoa afetada recebe o motivo. Pagamentos já devidos continuam a ser tratados de forma justa entre as partes.",
      ],
    },
    {
      id: "responsabilidade",
      title: "8. Responsabilidade",
      body: [
        "Fazemos o possível para que a Nuvi esteja disponível e segura, mas pode haver interrupções para manutenção ou por falhas de serviços de terceiros (redes sociais, bancos e prestadores de pagamento).",
        "Cada marca responde pelas suas campanhas e pelo uso que faz dos vídeos; cada criador responde pelo conteúdo que entrega. A Nuvi não responde por acordos feitos fora da plataforma.",
      ],
    },
    {
      id: "fim",
      title: "9. Terminar a conta",
      body: [
        "Podes apagar a tua conta em Definições a qualquer momento, depois de fechar o dinheiro em curso (levantamentos, pagamentos por fazer ou por receber). Os dados pessoais são apagados; os registos que outras contas precisam (vídeos aprovados e pagos, movimentos de dinheiro, mensagens trocadas) ficam sem o teu nome, e-mail, foto ou contactos.",
      ],
    },
    {
      id: "alteracoes",
      title: "10. Alterações e lei aplicável",
      body: [
        "Podemos atualizar estes termos. Quando a mudança for relevante, avisamos na Nuvi e voltamos a pedir que os aceites.",
        `Estes termos regem-se pela lei da República de Angola. Em caso de litígio, procuramos primeiro resolvê-lo contigo ${CONTACT}; não sendo possível, é competente o foro da comarca de Luanda.`,
      ],
    },
  ],
};

export const PRIVACY: LegalDoc = {
  title: "Política de Privacidade",
  updated: "4 de dezembro de 2026",
  intro:
    "Esta política explica que dados pessoais a Nuvi trata, porquê, com quem os partilha e que direitos tens, nos termos da Lei n.º 22/11, de 17 de junho (Lei da Protecção de Dados Pessoais).",
  sections: [
    {
      id: "responsavel",
      title: "1. Quem trata os dados",
      body: [`O responsável pelo tratamento é a Nuvi. Para qualquer questão sobre os teus dados, fala connosco ${CONTACT}.`],
    },
    {
      id: "dados",
      title: "2. Que dados tratamos",
      body: [
        [
          "Conta: e-mail, nome, foto e tipo de conta. No login com Google, recebemos o e-mail, o nome e a foto da tua conta Google.",
          "Marcas: nome da empresa, logótipo, site, descrição, redes sociais, telefone, endereço, NIF, campanhas, mensagens e os e-mails de quem convidas para a equipa.",
          "Criadores: nome, nome de utilizador, ano de nascimento, província, nichos, redes, vídeos entregues e o método para receber (IBAN ou número da carteira móvel, com o nome do titular).",
          "Redes ligadas pelo criador (TikTok, Instagram, Facebook, YouTube): nome da conta, número de seguidores e, no Instagram, as publicações públicas. Guardamos o acesso cifrado e só para atualizar estes dados.",
          "Pagamentos: valores, referências, estados e datas. Os dados do cartão ou da conta bancária da marca ficam no prestador de pagamento, não na Nuvi.",
          "Segurança: sessões ativas (aparelho e data), códigos de entrada guardados só como resumo cifrado e registos de tentativas para travar abusos.",
        ],
      ],
    },
    {
      id: "finalidades",
      title: "3. Para que usamos",
      body: [
        [
          "criar e proteger a tua conta (execução do contrato e interesse legítimo na segurança);",
          "pôr marcas e criadores em contacto, gerir campanhas, entregas, aprovações e mensagens (execução do contrato);",
          "processar pagamentos, levantamentos e o plano, e cumprir obrigações legais e fiscais (contrato e obrigação legal);",
          "enviar avisos sobre a tua conta e a tua atividade, que podes ajustar em Definições → Notificações;",
          "decidir disputas e travar fraudes e abusos (interesse legítimo).",
        ],
        "Não vendemos dados pessoais e não os usamos para publicidade de terceiros.",
      ],
    },
    {
      id: "partilha",
      title: "4. Com quem partilhamos",
      body: [
        "Entre contas, só o necessário: as marcas veem o perfil público dos criadores e as entregas das suas campanhas; os criadores veem o nome e a campanha das marcas com quem trabalham.",
        "Prestadores que trabalham por nossa conta:",
        [
          "Vercel (alojamento da aplicação e estatísticas de visitas sem cookies);",
          "Supabase (base de dados e armazenamento dos vídeos, em servidores na União Europeia);",
          "Google (login com Google e envio dos e-mails da Nuvi);",
          "Meta, TikTok e Google/YouTube, só quando um criador liga a sua conta;",
          "prestadores de pagamento em Angola (carregamentos da carteira) e o WhatsApp, quando envias um comprovativo.",
        ],
        "Alguns destes prestadores tratam dados fora de Angola. Fazemo-lo com prestadores que oferecem garantias adequadas de proteção, nos termos da lei.",
      ],
    },
    {
      id: "browser",
      title: "5. Cookies e dados no browser",
      body: [
        "Usamos apenas cookies essenciais: o da sessão (para te manter com a conta aberta), o da conta aberta no separador, e cookies temporários durante a entrada com código ou com o Google.",
        "No browser guardamos também rascunhos e preferências (por exemplo, o tema claro ou escuro), para não perderes trabalho. As estatísticas de visitas não usam cookies e não guardam a parte do endereço que pode ter dados pessoais.",
      ],
    },
    {
      id: "prazos",
      title: "6. Quanto tempo guardamos",
      body: [
        "Guardamos os dados enquanto a conta existir. Ao apagares a conta, os dados pessoais são apagados; os registos financeiros e o que outras contas precisam de guardar ficam sem dados que te identifiquem, pelo tempo exigido pela lei.",
        "As sessões e os códigos de entrada expiram sozinhos; os registos de tentativas são limpos periodicamente.",
      ],
    },
    {
      id: "seguranca",
      title: "7. Segurança",
      body: [
        "As ligações são cifradas (HTTPS), os vídeos ficam num armazenamento privado e só abrem por ligações temporárias, os acessos às redes ligadas ficam cifrados e podes ativar a verificação em dois passos. Nenhuma medida é infalível: se detetarmos uma violação que te afete, avisamos-te.",
      ],
    },
    {
      id: "direitos",
      title: "8. Os teus direitos",
      body: [
        "Tens direito a aceder aos teus dados, corrigi-los, apagá-los, opor-te a certos tratamentos e retirar autorizações que tenhas dado (por exemplo, desligar uma rede social). Grande parte faz-se diretamente em Definições; para o resto, fala connosco.",
        `Podes exercer estes direitos ${CONTACT}. Se entenderes que os teus dados não estão a ser bem tratados, podes também apresentar queixa à Agência de Protecção de Dados (APD).`,
      ],
    },
    {
      id: "menores",
      title: "9. Menores",
      body: [
        "A Nuvi não se destina a menores de 16 anos. Criadores entre os 16 e os 18 anos precisam da autorização dos pais ou de quem os represente. Se soubermos que uma conta não cumpre isto, apagamo-la.",
      ],
    },
    {
      id: "alteracoes",
      title: "10. Alterações",
      body: ["Podemos atualizar esta política. Quando a mudança for relevante, avisamos na Nuvi e voltamos a pedir a tua aceitação."],
    },
  ],
};
