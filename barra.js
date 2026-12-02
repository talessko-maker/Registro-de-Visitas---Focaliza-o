/* ===================================================================
   BARRA DE NAVEGAÇÃO — monta as abas (PC), a barra de baixo e a folha
   do "Mais" (celular) a partir do <header class="tb" data-pagina="...">.
   O visual está em /barra.css.

   Para incluir ou tirar uma página, edite só PAGINAS. Carregue este
   arquivo logo depois do </header>.
   =================================================================== */
(function () {
  const CALCULADORA = "https://calculadora-acessa-agro.vercel.app/";

  const ICONE = {
    registro: '<path d="M3 14.8V12l8.2-8.2a1.6 1.6 0 012.3 0l.6.6a1.6 1.6 0 010 2.3L5.9 15H3.2" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 5l3 3" stroke="currentColor" stroke-width="1.5"/>',
    produtores: '<circle cx="9" cy="6" r="2.8" stroke="currentColor" stroke-width="1.5"/><path d="M3.5 15.5c.6-2.9 2.8-4.6 5.5-4.6s4.9 1.7 5.5 4.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    acoes: '<rect x="2.5" y="2.5" width="13" height="13" rx="2.5" stroke="currentColor" stroke-width="1.5"/><path d="M5.8 9.2l2.2 2.2 4.3-4.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
    painel: '<rect x="2.5" y="2.5" width="5.5" height="7" rx="1.3" stroke="currentColor" stroke-width="1.5"/><rect x="10" y="2.5" width="5.5" height="4" rx="1.3" stroke="currentColor" stroke-width="1.5"/><rect x="2.5" y="11.5" width="5.5" height="4" rx="1.3" stroke="currentColor" stroke-width="1.5"/><rect x="10" y="8.5" width="5.5" height="7" rx="1.3" stroke="currentColor" stroke-width="1.5"/>',
    gestao: '<path d="M3 15.5V9M7 15.5V5M11 15.5v-4M15 15.5V3" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    /* folha, para o registro do site Terra Forte */
    tf: '<path d="M14.5 3.5C8 3.5 4 6.5 4 11.2c0 1.3.4 2.4 1 3.3 1-3 3.4-5.4 6.5-6.7-2.6 1.6-4.5 3.9-5.3 6.6.8.4 1.7.6 2.7.6 4.3 0 5.6-4.4 5.6-11.5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
    mip: '<path d="M9 4.6C7.6 3.5 5.4 3 2.5 3.2v10.5c2.9-.2 5.1.3 6.5 1.4 1.4-1.1 3.6-1.6 6.5-1.4V3.2C12.6 3 10.4 3.5 9 4.6z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M9 4.6v10.5" stroke="currentColor" stroke-width="1.5"/>',
    calculadora: '<rect x="3.5" y="2" width="11" height="14" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M6 5.5h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M6.5 9h.01M9 9h.01M11.5 9h.01M6.5 12.5h.01M9 12.5h.01M11.5 12.5h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
    sair: '<path d="M7 2.5H4A1.5 1.5 0 002.5 4v10A1.5 1.5 0 004 15.5h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M11 12.5L14.5 9 11 5.5M14.5 9H6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
    sino: '<path d="M9 2.5a4.3 4.3 0 00-4.3 4.3v2.8L3.2 12.6h11.6l-1.5-3V6.8A4.3 4.3 0 009 2.5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M7.3 14.6a1.8 1.8 0 003.4 0" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
    mais: '<circle cx="3.5" cy="9" r="1.5" fill="currentColor"/><circle cx="9" cy="9" r="1.5" fill="currentColor"/><circle cx="14.5" cy="9" r="1.5" fill="currentColor"/>'
  };
  const svg = (nome, tam = 18) =>
    `<svg width="${tam}" height="${tam}" viewBox="0 0 18 18" fill="none" aria-hidden="true">${ICONE[nome]}</svg>`;
  const externo =
    '<svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M8 2h4v4M12 2L6.5 7.5M10.5 8.5V12H2V3.5h3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  /* id, endereço, nome na aba, nome curto na barra de baixo, e se
     aparece na barra de baixo (as outras vão para o "Mais"). */
  const PAGINAS = [
    ["registro",   "/",                "Registro",   "Registrar",  true],
    /* o formulário do site Terra Forte: outro endereço, abre em outra aba */
    ["tf",         "https://registro-de-visitas-tf-theta.vercel.app/",
                   "Registro Terra Forte", "Registro Terra Forte", false],
    ["produtores", "/produtores.html", "Produtores", "Produtores", true],
    ["acoes",      "/acoes.html",      "Ações",      "Ações",      true],
    ["painel",     "/painel.html",     "Painel",     "Painel",     true],
    /* Gestão: só aparece para quem está em GESTORES (carteira.js); a marca
       é posta por sessao.js depois do login. */
    ["gestao",     "/gestao.html",     "Gestão",     "Gestão",     false],
    ["mip",        "/mip-semente.html#ocorrencia-semente",
                   "MIP · Ocorrência – Semente de Soja", "MIP · Ocorrência – Semente de Soja", false]
  ];

  const header = document.querySelector("header.tb");
  if (!header) return;
  const atual = header.dataset.pagina;
  const marca = id => (id === atual ? ' aria-current="page"' : "") + (id === "gestao" ? " data-restrito" : "");
  /* endereço de outro site: abre em outra aba, com o ícone de "sai daqui" */
  const fora = href => /^https?:/.test(href);
  const alvo = href => fora(href) ? ' target="_blank" rel="noopener"' : "";
  const icFora = href => fora(href) ? " " + externo : "";

  /* --- PC: abas --- */
  const abas = header.querySelector(".tb-abas");
  if (abas) {
    /* as abas são só deste site; os de fora viram botão no topo, ao lado
       da calculadora, para a fileira de abas não ficar larga demais */
    abas.innerHTML = PAGINAS.filter(p => !fora(p[1])).map(([id, href, nome]) =>
      `<a href="${href}"${marca(id)}>${svg(id)}${nome}</a>`).join("");
  }
  const dir = header.querySelector(".tb-dir");
  if (dir) {
    dir.insertAdjacentHTML("afterbegin", PAGINAS.filter(p => fora(p[1])).map(([id, href, nome]) =>
      `<a class="tb-btn" href="${href}"${alvo(href)}>${svg(id, 16)}${nome}${icFora(href)}</a>`).join(""));
  }

  /* --- celular: barra de baixo --- */
  const foraDaBarra = PAGINAS.filter(p => !p[4]);
  const maisAtivo = foraDaBarra.some(p => p[0] === atual);
  const baixo = document.createElement("nav");
  baixo.className = "tb-baixo";
  baixo.setAttribute("aria-label", "Páginas");
  /* Registrar no meio da barra de baixo, ao alcance do polegar */
  const ORDEM_BAIXO = ["produtores", "acoes", "registro", "painel"];
  baixo.innerHTML = ORDEM_BAIXO.map(i => PAGINAS.find(p => p[0] === i)).map(([id, href, , curto]) =>
      `<a href="${href}"${marca(id)}${id === "registro" ? ' class="registrar"' : ""}>
        <span class="ic">${svg(id)}</span>${curto}</a>`).join("")
    + `<button type="button" id="tb-mais" aria-expanded="false" aria-controls="tb-folha"
        ${maisAtivo ? 'aria-current="page"' : ""}>
        <span class="ic">${svg("mais", 20)}</span>Mais</button>`;

  /* --- celular: folha do "Mais" --- */
  const veu = document.createElement("div");
  veu.className = "tb-veu";
  const folha = document.createElement("div");
  folha.className = "tb-folha";
  folha.id = "tb-folha";
  folha.setAttribute("role", "dialog");
  folha.setAttribute("aria-label", "Mais opções");
  folha.innerHTML = `<div class="puxa" aria-hidden="true"></div>
    ${foraDaBarra.map(([id, href, nome]) =>
      `<a href="${href}"${alvo(href)}${marca(id)}>${svg(id)}${nome}${icFora(href)}</a>`).join("")}
    <a href="${CALCULADORA}" target="_blank" rel="noopener">${svg("calculadora")}Calculadora AcessaAgro ${externo}</a>
    <div class="tb-sair" hidden><hr>
      <button type="button" class="sai">${svg("sair")}Sair <small></small></button></div>`;

  header.after(baixo, veu, folha);

  /* Gestão só para os gestores: a marca fica no aparelho depois do login
     (sessao.js, marcaGestor) e some quando a pessoa sai. */
  function aplicaGestor() {
    let sim = false;
    try { sim = localStorage.getItem("tb-gestor") === "1"; } catch (e) {}
    document.body.classList.toggle("tb-gestor", sim);
  }
  aplicaGestor();
  window.addEventListener("tb-gestor", aplicaGestor);
  window.addEventListener("storage", e => { if (e.key === "tb-gestor") aplicaGestor(); });

  /* --- sininho: notificações ---
     Notas novas nos relatórios de quem está logado, dos que perderam
     ponto ou foram para a auditoria (correcoes.js guarda a lista no
     aparelho). Aparece só para quem entrou com conta. O número também
     vai para o ícone do app instalado, onde o aparelho deixa. A lista
     esvazia quando a pessoa abre a aba Notas do Painel. */
  const sino = document.createElement("div");
  sino.className = "tb-sino";
  sino.hidden = true;
  sino.innerHTML = `<button type="button" class="tb-sino-bt" aria-expanded="false" aria-controls="tb-notif"
      aria-label="Notificações">${svg("sino", 20)}<span class="tb-aviso" aria-hidden="true" hidden></span></button>
    <div class="tb-notif" id="tb-notif" role="dialog" aria-label="Notificações" hidden></div>`;
  (header.querySelector(".tb-linha") || header.querySelector(".tb-in") || header).appendChild(sino);
  const sinoBt = sino.querySelector(".tb-sino-bt");
  const notif = sino.querySelector(".tb-notif");
  const esc = t => String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;")
                                             .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const dataBr = d => /^\d{4}-\d{2}-\d{2}$/.test(d || "") ? d.split("-").reverse().join("/") : "";

  function desenhaNotif(x, n) {
    const itens = (x && Array.isArray(x.itens) ? x.itens : []).slice(0, 20);
    let corpo;
    if (!n) {
      corpo = `<div class="tb-notif-vazio">Nada novo por aqui.</div>`;
    } else if (!itens.length) {
      /* guardado por uma versão antiga, só com os ids */
      corpo = `<ul><li><a href="/painel.html#notas"><b>${n} ${n === 1 ? "relatório seu tem" : "relatórios seus têm"} nota nova</b></a></li></ul>`;
    } else {
      corpo = "<ul>" + itens.map(i => `<li><a href="/painel.html#notas-${encodeURIComponent(i.id)}">
          <b>${i.auditoria ? "Em auditoria" : "Nota nova"}</b> · ${esc(i.produtor)}
          <small>Visita de ${dataBr(i.data)} · nota ${esc(i.nota)} ${i.classe ? "· classe " + esc(i.classe) : ""}</small></a></li>`).join("") + "</ul>";
    }
    notif.innerHTML = `<div class="tb-notif-tit">Notificações</div>${corpo}
      <a class="tb-notif-todas" href="/painel.html#notas">Ver todas as notas</a>`;
  }

  function abreNotif(sim) {
    notif.hidden = !sim;
    sinoBt.setAttribute("aria-expanded", String(sim));
  }
  sinoBt.addEventListener("click", e => { e.stopPropagation(); abreNotif(notif.hidden); });
  document.addEventListener("click", e => { if (!notif.hidden && !sino.contains(e.target)) abreNotif(false); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !notif.hidden) { abreNotif(false); sinoBt.focus(); }
  });
  /* tocar num item já no Painel: só o endereço muda, então fecha aqui */
  notif.addEventListener("click", e => { if (e.target.closest("a")) abreNotif(false); });

  function aplicaAvisos() {
    let x = null;
    try { x = JSON.parse(localStorage.getItem("correcoes-novas") || "null"); } catch (e) {}
    const n = x && Array.isArray(x.ids) ? x.ids.length : 0;
    sino.hidden = !(x && x.nome);
    if (sino.hidden) abreNotif(false);
    const b = sino.querySelector(".tb-aviso");
    b.hidden = !n;
    b.textContent = n > 9 ? "9+" : String(n);
    sinoBt.setAttribute("aria-label", n ? `Notificações: ${n} ${n === 1 ? "nova" : "novas"}` : "Notificações");
    desenhaNotif(x, n);
    try {
      if (n && navigator.setAppBadge) navigator.setAppBadge(n).catch(() => {});
      else if (!n && navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
    } catch (e) {}
  }
  aplicaAvisos();
  window.addEventListener("tb-correcoes", aplicaAvisos);
  window.addEventListener("storage", e => { if (e.key === "correcoes-novas") aplicaAvisos(); });

  const btnMais = baixo.querySelector("#tb-mais");
  function abre(sim) {
    document.body.classList.toggle("tb-aberto", sim);
    btnMais.setAttribute("aria-expanded", String(sim));
    if (sim) {
      /* O "Sair" só aparece quando a página tem alguém logado. */
      const sessao = document.getElementById("sessao");
      const logado = !!sessao && !sessao.hidden;
      folha.querySelector(".tb-sair").hidden = !logado;
      if (logado) {
        folha.querySelector(".sai small").textContent =
          (document.getElementById("quem-entrou") || {}).textContent || "";
      }
    }
  }
  /* --- barra de baixo travada no fundo da tela ---
     No iPhone (app instalado) a barra fixa às vezes fica boiando no meio
     da tela, por exemplo depois que o teclado fecha: o aparelho continua
     informando uma tela menor do que a real. Por isso aqui não se confia
     só na altura que ele informa:
     1. mede onde a barra está de fato e onde fica o fundo visível
        (visualViewport);
     2. empurra a barra a diferença e a redesenha quando o teclado fecha
        ou o app volta do segundo plano.
     Não usar a altura de tela cheia (100lvh) como fundo: no app instalado
     a página começa abaixo da barra de status, e a barra de baixo ficava
     "engolida" pela borda da tela.
     Enquanto se digita a barra sai da frente (barra.css).
     Diagnóstico: abra qualquer página com ?diag=1 no endereço para ver
     os números na tela (?diag=0 desliga). */
  const ehCampo = el => el && (el.matches("input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit]),textarea,select") || el.isContentEditable);
  const vv = window.visualViewport;
  const instalado = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const sonda = document.createElement("div");
  sonda.setAttribute("aria-hidden", "true");
  sonda.style.cssText = "position:fixed;top:0;left:0;width:1px;height:100lvh;visibility:hidden;pointer-events:none;z-index:-1";
  document.body.appendChild(sonda);
  const digitando = () => document.body.classList.contains("tb-digitando");

  let diag = null;
  try {
    const q = new URLSearchParams(location.search).get("diag");
    if (q === "1") localStorage.setItem("tb-diag", "1");
    if (q === "0") localStorage.removeItem("tb-diag");
    if (localStorage.getItem("tb-diag") === "1") {
      diag = document.createElement("pre");
      diag.style.cssText = "position:fixed;top:calc(8px + env(safe-area-inset-top));left:8px;z-index:9999;margin:0;padding:6px 8px;border-radius:8px;background:rgba(0,0,0,.78);color:#fff;font:11px/1.35 ui-monospace,monospace;pointer-events:none;white-space:pre";
      document.body.appendChild(diag);
    }
  } catch (e) {}

  function prende() {
    baixo.style.transform = "";
    folha.style.transform = "";
    if (getComputedStyle(baixo).display === "none" || digitando()) return;
    const fundoBarra = baixo.getBoundingClientRect().bottom;
    const fundoVv = vv ? vv.offsetTop + vv.height : window.innerHeight;
    const lvh = sonda.getBoundingClientRect().height;   /* só para o diagnóstico */
    const desvio = Math.round(fundoVv - fundoBarra);
    if (Math.abs(desvio) > 1) {
      const t = `translateY(${desvio}px)`;
      baixo.style.transform = t;
      folha.style.transform = t;
    }
    if (diag) diag.textContent =
      `app instalado: ${instalado ? "sim" : "não"}\n` +
      `innerHeight:   ${window.innerHeight}\n` +
      `visual:        ${vv ? Math.round(vv.height) + " (topo " + Math.round(vv.offsetTop) + ")" : "-"}\n` +
      `100lvh:        ${Math.round(lvh)}\n` +
      `tela:          ${screen.height}\n` +
      `barra fundo:   ${Math.round(fundoBarra)}\n` +
      `correção:      ${Math.abs(desvio) > 1 ? desvio : 0}`;
  }
  /* Tira e põe a barra para o iPhone redesenhar a posição dela. */
  function redesenha() {
    baixo.style.display = "none";
    void baixo.offsetHeight;
    baixo.style.display = "";
    prende();
    requestAnimationFrame(prende);
    setTimeout(prende, 350);
    setTimeout(prende, 900);
  }
  document.addEventListener("focusin", e => {
    if (ehCampo(e.target)) { document.body.classList.add("tb-digitando"); prende(); }
  });
  document.addEventListener("focusout", e => {
    if (!ehCampo(e.target)) return;
    setTimeout(() => {
      if (ehCampo(document.activeElement)) return;   /* passou para outro campo */
      document.body.classList.remove("tb-digitando");
      /* um "toque" na rolagem faz o iPhone recalcular a tela */
      window.scrollTo(window.scrollX, window.scrollY);
      redesenha();
    }, 100);
  });
  if (vv) {
    vv.addEventListener("resize", prende);
    vv.addEventListener("scroll", prende);
  }
  window.addEventListener("resize", prende);
  window.addEventListener("orientationchange", () => setTimeout(redesenha, 300));
  window.addEventListener("scroll", prende, { passive: true });
  window.addEventListener("pageshow", redesenha);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) redesenha(); });
  /* Rede de segurança: confere a posição a cada segundo enquanto o app
     está na tela, para o caso de o iPhone mover a barra sem avisar. */
  setInterval(() => { if (!document.hidden) prende(); }, 1000);
  redesenha();

  btnMais.addEventListener("click", () =>
    abre(!document.body.classList.contains("tb-aberto")));
  veu.addEventListener("click", () => abre(false));
  document.addEventListener("keydown", e => { if (e.key === "Escape") abre(false); });
  folha.querySelector(".sai").addEventListener("click", () => {
    abre(false);
    const sair = document.getElementById("btn-sair");
    if (sair) sair.click();
  });
})();
