# Nuvi: o que falta para estar 100% pronta

Estado a 4/12/2026 (madrugada), depois do ciclo completo: mensagens, avisos, pedidos, link do post, nota, AppyPay, Meta, levantamentos. Legenda: ✅ feito · 🟡 existe mas incompleto · ❌ falta.

---

## 1. Integrações (base de tudo)

| # | Integração | Estado | O que falta |
|---|---|---|---|
| 1.1 | Base de dados (Supabase Postgres, esquema `nuvi`) | ✅ | Trocar a senha da BD por uma com 20+ caracteres. Backups diários ativos e testar restaurar. |
| 1.2 | Storage de vídeos (bucket `entregas`) | ✅ | Trocar a chave secreta (foi colada no chat). Apagar ficheiros de envios abandonados (tarefa diária). |
| 1.3 | Login por código de e-mail | ✅ | — |
| 1.4 | Envio de e-mails (SMTP Gmail) | 🟡 | O Gmail limita ~500/dia e cai em spam. Passar para um serviço transacional (Resend, Postmark ou SES) com domínio próprio, SPF, DKIM e DMARC. |
| 1.5 | Login com Google | 🟡 | App em "Testing": só utilizadores de teste entram. Publicar a app no Google (pede domínio próprio e verificação). |
| 1.6 | Domínio próprio (ex.: nuvi.ao) | ❌ | Comprar, ligar ao Vercel, atualizar `APP_URL`, Google OAuth e e-mail. |
| 1.7 | Pagamentos às marcas (carregar carteira) | 🟡 | **AppyPay ligada e testada contra um servidor falso** (Multicaixa Express + referência, webhook confirmado pela API, `nuvi.charges`). Falta: contrato com a AppyPay (comercial@appy.co.ao), credenciais em `APPYPAY_*` no Vercel, registar o webhook, testar no ambiente `app-tst`. Faturas. |
| 1.8 | Pagamentos aos criadores (levantamentos) | ✅ | Marca paga por vídeo com o saldo (`payments/pay`); criador guarda o método (Express/Unitel/Afrimoney/IBAN) e pede o levantamento (`nuvi.withdrawals`). A equipa marca em processamento / pago / recusado em `/admin` (e-mails em `ADMIN_EMAILS`); o criador recebe aviso e e-mail. Mais tarde: pagar via AppyPay. |
| 1.9 | Notificações em tempo real | 🟡 | Polling leve: mensagens 15–30 s, sino/ganhos 60 s, e ao voltar ao separador. Realtime fica para depois. |
| 1.10 | E-mails de aviso (não só login) | ✅ | Candidatura, vídeo, pedido, mensagem (só quando não há nada por ler), pagamento, carregamento, levantamento. Cada tipo tem símbolo e cor, e os principais levam factos (campanha, marca, valor, método). O criador pode desligar em Gerir conta. |
| 1.11 | Métricas das redes (visualizações, likes) | 🟡 | Instagram/Facebook por OAuth da Meta (seguidores, token cifrado) **testado contra servidor falso**; criador cola o link do post. Falta: criar a app na Meta (META_APP_ID/SECRET, verificação do negócio), TikTok/YouTube, visualizações por post. |
| 1.12 | Monitorização de erros | ❌ | Sentry (ou Vercel Observability) com alertas. |
| 1.13 | Analytics do produto | ❌ | Vercel Analytics ou PostHog: registos, candidaturas, entregas por dia. |
| 1.14 | Proteção contra abuso | 🟡 | Limites por conta existem. Falta captcha (Turnstile) no pedido de código e bloqueio de e-mails descartáveis. |
| 1.15 | Leitor de vídeo / compressão | 🟡 | Vídeos até 50 MB, sem conversão. Ponderar transcodificação (Mux ou Cloudflare Stream) para vídeos grandes e pré-visualização rápida. |

---

## 2. Fluxo completo (ponta a ponta)

Cada passo tem de funcionar, avisar quem tem de agir e deixar rasto.

1. **Marca regista-se** → código por e-mail → onboarding da empresa → painel com "Primeiros passos" (marca, campanha, criador, carteira). ✅
2. **Marca cria campanha** (tipo, redes, nº de vídeos, pagamento, briefing, capa) → publica. ✅
3. **Criador regista-se** → código → onboarding (nome, idade, nichos, redes, província) → Início. ✅
4. **Criador vê a campanha** em Explorar e candidata-se. ✅
5. **Marca recebe o candidato** (aviso e e-mail "Nova candidatura") → vê perfil e portfólio → aceita ou recusa (o criador recebe aviso e e-mail). ✅
6. **Criador aceite** → vê "Entrega o teu vídeo" no Início → envia vídeo. ✅
7. **Marca revê o vídeo** → aprova ou pede alterações com comentários no tempo do vídeo. ✅ *Falta: aviso ao criador.*
8. **Criador envia nova versão** → volta à revisão. ✅
9. **Vídeo aprovado** → criador publica na rede dele e cola o link do post. ✅ (a marca vê o link na entrega e em Posts)
10. **Pagamento**: marca carrega (AppyPay) → aprova → "Rever e pagar" → criador recebe e pede o levantamento. ✅ no código; depende das credenciais AppyPay (1.7).
11. **Avaliação**: marca dá 1–5 estrelas por vídeo aprovado; a média aparece no topo do criador e no perfil. ✅
12. **Campanha termina** → arquivo → relatório para a marca (vídeos, custos, visualizações). 🟡

---

## 3. Área da marca — ecrãs

| Ecrã | Estado | Detalhes que faltam |
|---|---|---|
| Entrar / Verificar código | ✅ | Reenviar código com contagem; mensagem clara se o e-mail cair em spam. |
| Onboarding da empresa | ✅ | — |
| Início do painel | ✅ | Números reais em todos os cartões (confirmar que nenhum é exemplo). |
| Campanhas (lista, criar, editar, arquivar) | ✅ | Duplicar campanha; pré-visualizar como o criador vê. |
| Candidatos | ✅ | Perfil completo + portfólio (vídeos aprovados, redes, notas, histórico com a marca) ✅. Aceitar/recusar em lote. |
| Entregas (revisão de vídeo) | ✅ | Link do post e nota ao criador ✅. Descarregar o vídeo original. |
| Criadores (os da marca) | 🟡 | Histórico por criador (campanhas, vídeos, pagamentos). |
| Descobrir criadores | ✅ | Diretório real (só criadores listados), filtros por rede, nível, província e nicho, perfil e convite para campanha (30 por dia). |
| Pedidos | ✅ | O criador pede amostra/conta na página da campanha; a marca aprova, recusa ou devolve. |
| Mensagens | ✅ | Ligadas nas duas pontas (conversa ligada ao @ do criador). |
| Pagamentos | 🟡 | Carregar (AppyPay) e "Rever e pagar" ✅. Faturas, recibos. |
| Análises | 🟡 | Precisa das métricas das redes (1.11). |
| Anúncios | 🟡 | Escondido do menu e da paleta (a página ainda existe em /painel/anuncios). |
| Definições (conta, empresa, equipa, 2FA, tema) | ✅ | Sem "em breve". Preferências de avisos (e-mail e sino) respeitadas. Apagar conta ✅. |
| Notificações | ✅ | Ligar a eventos reais de todos os fluxos. |
| Plano / período de teste | 🟡 | Hoje é um aviso; sem cobrança real (depende de 1.7). |

---

## 4. Área do criador — ecrãs

| Ecrã | Estado | Detalhes que faltam |
|---|---|---|
| Onboarding | ✅ | — |
| Início (ganhos, pendências, perfil, campanhas, próximos passos) | ✅ | Pendências reais: alterações pedidas, entrega, link por colar, pedido devolvido. |
| Explorar (Para ti, Guardadas, pesquisa, painel de filtros, destaque) | ✅ | Página de detalhe ✅. Convites primeiro ✅. Guardar campanhas (coração) ✅. |
| As minhas campanhas | ✅ | Concluídas e cancelar candidatura ✅. |
| Entrega de vídeo (enviar, versões, comentários) | ✅ | Link do post, pedidos à marca e "Falar com a marca" ✅. Testar com vídeo real no telemóvel. |
| Mensagens | ✅ | Lista e conversa, com por ler no menu. |
| Perfil → Perfil (nível, visão geral, conquistas) | ✅ | Estrelas reais ✅. |
| Perfil → Dinheiro | ✅ | Saldo disponível, método, pedir/cancelar levantamento, histórico. |
| Perfil → Progresso | ✅ | — |
| Conta (foto, redes, vídeos em destaque, pessoal) | ✅ | Instagram/Facebook por OAuth ✅ (quando `META_*` estiver no Vercel). |
| Gerir conta (e-mail, 2FA, avisos por e-mail, aspeto, sair) | ✅ | Apagar conta ✅. |
| Portfólio | ✅ | Página pública `/c/@` e "Copiar link" ✅. Desempenho por período (Tudo/6M/3M/1M/1S), visão geral, redes ✅. Visualizações e gostos só com as métricas da Meta. |
| Atividade (o sino) | ✅ | Página com filtros, novas/anteriores e "Marcar lidas". |
| Ofensiva | ✅ | Dias seguidos com entregas, semana, desafio 7/14/30 e marcos (sem prémios falsos). |

---

## 5. Detalhes que não podem passar

**Estados em todos os ecrãs**
- [x] A carregar (esqueleto), vazio (com ação), erro (com "Tentar de novo"), sem internet (faixa em baixo).
- [x] Botões com estado "a enviar…" e bloqueados contra duplo clique.
- [x] Confirmação antes de ações sem volta (cancelar candidatura, cancelar levantamento, desligar rede, arquivar, apagar, sair).
- [x] Mensagem de sucesso depois de cada ação (guardado, enviado, aceite).

**Telemóvel**
- [x] Testar todos os ecrãs a 360 px (Android barato é o público principal): 32 ecrãs sem nada a sair da largura. Falta testar num telemóvel real.
- [ ] Envio de vídeo pela galeria e pela câmara, com rede lenta (3G) e retoma.
- [x] Teclado não tapa campos; barra de baixo não tapa botões (fundo do criador fixo, céu azul com nuvens).

**Contas e segurança**
- [ ] Mesmo e-mail como marca e criador: escolha clara ao entrar. ✅
- [x] Sessão expira → aviso "A tua sessão terminou" e volta ao login no mesmo sítio; mensagens e comentários ficam guardados como rascunho.
- [x] 2FA ✅ · Códigos de recuperação ✅ · Apagar conta e dados (Lei 22/11) ✅: dados pessoais saem; o que outras contas precisam fica como "Conta apagada". Com dinheiro em curso, não apaga.
- [ ] Trocar senha da BD e a chave secreta do Supabase antes do lançamento.

**Conteúdo e legal**
- [ ] Termos e Privacidade revistos por advogado (pagamentos, direitos de imagem dos vídeos, menores de idade).
- [ ] Idade mínima do criador e regra para menores.
- [ ] Quem é dono do vídeo depois de aprovado e pago (licença de uso para a marca).
- [x] Sem "em breve" nas duas áreas (criador, Definições da marca, Descobrir).

**Operação**
- [x] Painel interno (admin): levantamentos em `/admin` (lista com número completo, copiar, marcar pago/recusado com nota).
- [x] Painel interno (admin): contas (suspender/reabrir), campanhas (esconder), entregas, disputas (a marca contesta um pagamento, a equipa decide). Tudo fica registado.
- [x] E-mails descartáveis recusados no registo.
- [x] Vercel Web Analytics e Speed Insights (sem a parte do endereço depois do "?").
- [ ] Suporte: e-mail/WhatsApp de ajuda visível nas duas áreas (falta o contacto).
- [x] Limpeza diária: Vercel Cron às 3h chama `/api/cron/cleanup` (precisa de `CRON_SECRET`).
- [ ] Testes automáticos (os de `sec/`) a correr antes de cada merge para `main`.

---

## 6. Ordem sugerida

1. **Segurança e base**: trocar senhas/chaves, domínio próprio, e-mail transacional, Sentry.
2. **Fechar o ciclo sem dinheiro**: mensagens criador↔marca, avisos por e-mail, pedidos de marca no criador, link do post publicado, avaliação.
3. **Dinheiro**: fornecedor de pagamentos, saldo da marca, pagamento por vídeo, levantamento do criador, faturas.
4. **Crescimento**: métricas das redes, análises reais, portfólio público, Descobrir completo.
5. **Polimento**: esconder tudo o que for "em breve", teste completo em telemóvel, revisão legal, painel admin.

---

## 7. O que só o Sandro pode fazer (depois desta noite)

1. **AppyPay**: pedir a conta de comerciante (comercial@appy.co.ao), criar os métodos GPO (Express) e REF (referência) no portal, e pôr no Vercel: `APPYPAY_CLIENT_ID`, `APPYPAY_CLIENT_SECRET`, `APPYPAY_RESOURCE`, `APPYPAY_AUTH_URL`, `APPYPAY_API_URL`, `APPYPAY_GPO_METHOD`, `APPYPAY_REF_METHOD`, `APPYPAY_WEBHOOK_TOKEN`. Registar o webhook `https://nuvi-use.vercel.app/api/webhooks/appypay?token=<APPYPAY_WEBHOOK_TOKEN>`. Até lá, "Carregar carteira" diz que abre em breve.
2. **Meta**: criar a app em developers.facebook.com (Facebook Login, permissões `pages_show_list`, `instagram_basic`, `pages_read_engagement`), redirect `https://nuvi-use.vercel.app/api/creator/social/meta/callback`, e pôr `META_APP_ID` e `META_APP_SECRET` no Vercel. Até lá, o botão "Ligar" não aparece.
3. **Levantamentos**: põe o teu e-mail em `ADMIN_EMAILS` na Vercel (vírgulas para vários). Depois abre `/admin` com a tua conta: vês cada pedido com o número ou IBAN, pagas fora da Nuvi e marcas como pago (com a referência) ou recusas com motivo. O criador recebe o aviso e o e-mail.
4. **Analytics**: na Vercel, em app-nuvi → Analytics e Speed Insights, carregar em "Enable" (se ainda não estiver).
5. **Suporte**: dizer qual o e-mail e o WhatsApp de ajuda.
6. Domínio próprio, e-mail transacional, senha da BD e chave do Supabase novas (ver secção 1).
