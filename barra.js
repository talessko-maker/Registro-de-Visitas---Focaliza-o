/* ===================================================================
   BARRA DE NAVEGAÇÃO — o topo da primeira versão, em todas as páginas:
   as marcas, o título e, à direita, uma fileira de botões para as
   outras páginas, o sininho e o "Sair". No celular a fileira desce para
   baixo do título e quebra em linhas. Sem abas e sem barra fixa
   embaixo.

   Os botões são montados aqui, a partir do <header class="tb"
   data-pagina="...">. O visual está em /barra.css.

   Para incluir ou tirar uma página, edite só PAGINAS. Carregue este
   arquivo logo depois do </header>.
   =================================================================== */
(function () {
  const CALCULADORA = "https://calculadora-acessa-agro.vercel.app/";

  const ICONE = {
    barter: '<path d="M3 6h10.5M11 3.5L13.5 6 11 8.5M15 12H4.5M7 9.5L4.5 12 7 14.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
    seta: '<path d="M4.5 11.5L9 7l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    menu: '<path d="M3 5h12M3 9h12M3 13h12" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
    nova: '<path d="M9 3.6v10.8M3.6 9h10.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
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
    sino: '<path d="M9 2.5a4.3 4.3 0 00-4.3 4.3v2.8L3.2 12.6h11.6l-1.5-3V6.8A4.3 4.3 0 009 2.5z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M7.3 14.6a1.8 1.8 0 003.4 0" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>'
  };
  const svg = (nome, tam = 18) =>
    `<svg width="${tam}" height="${tam}" viewBox="0 0 18 18" fill="none" aria-hidden="true">${ICONE[nome]}</svg>`;
  const externo =
    '<svg width="13" height="13" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M8 2h4v4M12 2L6.5 7.5M10.5 8.5V12H2V3.5h3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';


  /* id, endereço e nome no botão. A página aberta não aparece. As
     marcadas com "mais" não ficam na fileira: vão para o menu de três
     riscos (☰), ao lado do sininho. */
  const PAGINAS = [
    ["nova",       "/",                "Nova visita",  "registro"],
    /* o formulário Terra Forte (produtores não focalizados): mora dentro
       deste app (registro-tf.html) e funciona sem internet */
    ["tf",         "/registro-tf.html", "Registro Terra Forte (não focalizados)"],
    ["produtores", "/produtores.html", "Produtores"],
    ["acoes",      "/acoes.html",      "Ações"],
    ["painel",     "/painel.html",     "Painel"],
    /* Gestão: só aparece para quem está em GESTORES (carteira.js); a marca
       é posta por sessao.js depois do login. */
    ["gestao",     "/gestao.html",     "Gestão"],
    /* no menu ☰, nesta ordem: simulador, MIP e calculadora */
    /* simulador de barter: mora dentro deste app (barter.html), com o mesmo
       login e funcionando sem internet */
    ["barter",     "/barter.html",     "Simulador de Barter", "barter", "mais"],
    ["mip",        "/mip-semente.html#ocorrencia-semente", "MIP Semente de Soja", "mip", "mais"],
    ["calculadora", CALCULADORA,       "Calculadora AcessaAgro", "calculadora", "mais"]
  ];

  const header = document.querySelector("header.tb");
  if (!header) return;
  const atual = header.dataset.pagina;
  /* O logo da Focalização, no canto de cima, só no formulário de registro
     da Focalização; nas outras páginas fica só o da Terra Forte. */
  if (atual !== "registro") header.querySelectorAll(".marcas .risco, .marcas .lg-foc").forEach(el => el.remove());
  /* endereço de outro site: abre em outra aba, com o ícone de "sai daqui" */
  const fora = href => /^https?:/.test(href);

  /* a fileira fica no .tb-dir, entre o e-mail de quem entrou e o "Sair" */
  const dir = header.querySelector(".tb-dir") ||
    header.querySelector(".tb-linha").appendChild(Object.assign(document.createElement("div"), { className: "tb-dir" }));
  /* o botão da calculadora que vem escrito na página sai: entra na fileira */
  dir.querySelectorAll(":scope > a.tb-btn").forEach(a => a.remove());
  const menu = document.createElement("nav");
  menu.className = "tb-menu";
  menu.setAttribute("aria-label", "Outras páginas");
  const link = (id, href, nome, classe) =>
    `<a class="${classe}" data-pg="${id}" href="${href}"${fora(href) ? ' target="_blank" rel="noopener"' : ""}${id === "gestao" ? " data-restrito" : ""}>${svg(id, 16)}${nome}${fora(href) ? " " + externo : ""}</a>`;
  const visiveis = PAGINAS.filter(p => (p[3] || p[0]) !== atual);
  menu.innerHTML = visiveis.filter(p => p[4] !== "mais").map(([id, href, nome]) => link(id, href, nome, "tb-btn")).join("");
  dir.appendChild(menu);

  /* --- seta ao lado do "Sair": esconde e mostra os botões da barra ---
     Recolhida, a barra fica só com o título, o sininho e a seta (virada
     para baixo). A escolha fica guardada no aparelho e vale para todas as
     páginas. */
  const recolhe = document.createElement("button");
  recolhe.type = "button";
  recolhe.className = "tb-recolhe";
  recolhe.innerHTML = svg("seta", 18);
  dir.appendChild(recolhe);
  function aplicaRecolhido(sim) {
    header.classList.toggle("tb-recolhido", sim);
    recolhe.setAttribute("aria-expanded", String(!sim));
    recolhe.setAttribute("aria-label", sim ? "Mostrar os botões da barra" : "Esconder os botões da barra");
    recolhe.title = sim ? "Mostrar os botões" : "Esconder os botões";
  }
  let recolhido = false;
  try { recolhido = localStorage.getItem("tb-recolhido") === "1"; } catch (e) {}
  aplicaRecolhido(recolhido);
  recolhe.addEventListener("click", () => {
    recolhido = !recolhido;
    try { recolhido ? localStorage.setItem("tb-recolhido", "1") : localStorage.removeItem("tb-recolhido"); } catch (e) {}
    aplicaRecolhido(recolhido);
  });

  /* --- menu de três riscos: MIP, calculadora e simulador --- */
  const mais = document.createElement("div");
  mais.className = "tb-mais";
  mais.innerHTML = `<button type="button" class="tb-mais-bt" aria-expanded="false" aria-controls="tb-maislista"
      aria-label="Mais: MIP, calculadora e simulador">${svg("menu", 18)}</button>
    <div class="tb-notif tb-maislista" id="tb-maislista" role="menu" aria-label="Mais" hidden>
      ${visiveis.filter(p => p[4] === "mais").map(([id, href, nome]) => link(id, href, nome, "tb-mais-item")).join("")}</div>`;
  dir.appendChild(mais);
  const maisBt = mais.querySelector(".tb-mais-bt"), maisLista = mais.querySelector(".tb-maislista");
  const abreMais = sim => { maisLista.hidden = !sim; maisBt.setAttribute("aria-expanded", String(sim)); };
  maisBt.addEventListener("click", e => { e.stopPropagation(); abreMais(maisLista.hidden); });
  document.addEventListener("click", e => { if (!maisLista.hidden && !mais.contains(e.target)) abreMais(false); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !maisLista.hidden) { abreMais(false); maisBt.focus(); } });
  maisLista.addEventListener("click", e => { if (e.target.closest("a")) setTimeout(() => abreMais(false), 0); });

  /* Gestão só para os gestores: a marca fica no aparelho depois do login
     (sessao.js, marcaGestor) e some quando a pessoa sai. */
  function aplicaGestor() {
    let sim = false, dk = false;
    try {
      sim = localStorage.getItem("tb-gestor") === "1";
      dk = localStorage.getItem("tb-dekalb") === "1";
    } catch (e) {}
    document.body.classList.toggle("tb-gestor", sim);
    /* quem só vê a Dekalb também tem o botão Gestão, que abre direto nela */
    document.body.classList.toggle("tb-dekalb", dk);
    const g = menu.querySelector('a[data-pg="gestao"]');
    if (g) g.setAttribute("href", !sim && dk ? "/gestao.html#dekalb" : "/gestao.html");
  }
  aplicaGestor();
  window.addEventListener("tb-gestor", aplicaGestor);
  window.addEventListener("storage", e => { if (e.key === "tb-gestor" || e.key === "tb-dekalb") aplicaGestor(); });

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
      aria-label="Notificações">${svg("sino", 17)}<span class="tb-aviso" aria-hidden="true" hidden></span></button>
    <div class="tb-notif" id="tb-notif" role="dialog" aria-label="Notificações" hidden></div>`;
  dir.appendChild(sino);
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

})();
