/* ===================================================================
   LOCAL DO REGISTRO — mostra onde o celular estava quando o relatório
   foi salvo (extras.local, gravado pelo formulário). Usado no Painel e
   na Gestão. Registros de antes da captura não têm local, e não
   mostram nada. O local fica só no sistema: não vai para o PDF.

   extras.local = { lat, lng }        só as coordenadas (os registros
                                      dos primeiros dias podem ter também
                                      precisao_m e em; não são mostrados)
                | { erro: "negado" | "tempo" | "indisponivel" }
   =================================================================== */

/* Data a partir da qual o formulário passou a pedir o local: antes dela,
   "sem local" é o normal e não conta nas porcentagens. */
const LOCAL_DESDE = "2026-11-14";

const LOCAL_MOTIVO = {
  negado: "localização bloqueada no celular",
  tempo: "o GPS não respondeu a tempo",
  indisponivel: "GPS indisponível no aparelho",
  aguardando: "o GPS não respondeu a tempo"
};

/* Endereço do mapa (abre no app de mapas do celular). */
function localMapa(l) {
  return `https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`;
}

/* Linhas <dt>/<dd> para uma lista de dados do registro. */
function localHtml(l) {
  if (!l || l.erro === "desligado") return "";   /* captura desligada: não mostra nada */
  if (l.lat == null) {
    return `<dt>Local do registro</dt><dd>não registrado — ${LOCAL_MOTIVO[l.erro] || "sem GPS"}</dd>`;
  }
  /* só as coordenadas; tocar nelas abre o mapa */
  return `<dt>Local do registro</dt><dd><a href="${localMapa(l)}" target="_blank" rel="noopener"
    title="Abrir no mapa">${l.lat.toFixed(6)}, ${l.lng.toFixed(6)}</a></dd>`;
}

/* O registro deveria ter local? (feito depois que a captura começou) */
function localEsperado(v) {
  const l = v.extras && v.extras.local;
  /* feito com a captura desligada (PEDIR_LOCAL, no index.html): não conta */
  if (l && l.erro === "desligado") return false;
  return (v.registrado_em || "").slice(0, 10) >= LOCAL_DESDE;
}
const temLocal = v => !!(v.extras && v.extras.local && v.extras.local.lat != null);
