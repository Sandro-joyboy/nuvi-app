// Partilhado entre o layout (Server Component) e as preferências do cliente.
export const THEME_KEY = "nuvi-theme";

/** Por agora a Nuvi é só clara: o modo escuro e os botões de tema estão desligados. Para os voltar a ligar, pôr `true`. */
export const DARK_MODE = false;

/** Corre antes da página pintar: aplica o tema guardado sem flash. Sem escolha, fica claro. */
export const THEME_BOOT_SCRIPT = !DARK_MODE
  ? `document.documentElement.dataset.theme="light";`
  : `(function(){try{var p=localStorage.getItem("${THEME_KEY}");var d=p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.dataset.theme=d?"dark":"light";}catch(e){}})();`;
