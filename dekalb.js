/* ===================================================================
   DEKALB — GERAÇÃO DE DEMANDA (aba "Dekalb" da Gestão)

   Os dados vêm da planilha "Controle de GD" do representante da Dekalb
   (hoje, o Andrei): uma linha por produtor, com o híbrido Dekalb
   bonificado ou pago, o concorrente ao lado, população, sacos por
   hectare, plantio e colheita.

   - Painel: números, gráficos e a comparação de produtividade.
   - Enviar planilha: lê o .xlsx aqui mesmo no navegador, mostra o que
     entendeu e, confirmado, SUBSTITUI os dados da safra (o banco guarda
     a versão anterior, em dekalb_importacoes).
   - Tabela: cada produtor se edita, se apaga ou se acrescenta à mão.

   Quem vê: admin e a lista DEKALB (carteira.js). Quem manda é o banco
   (vejo_dekalb, banco/schema.sql 2.7).

   Usa da gestao.html: $, escapa, num, br, barras; de sessao.js: pede.
   =================================================================== */
const DEKALB_UI = (function () {
  const SAFRA_PADRAO = "V26";

  /* As colunas, na ordem da planilha. "tipo" diz como ler e editar. */
  const CAMPOS = [
    ["produtor",        "Produtor",               "texto"],
    ["municipio",       "Município",              "texto"],
    ["consultor",       "Consultor",              "texto"],
    ["canal",           "Canal",                  "texto"],
    ["promotor",        "Promotor",               "texto"],
    ["gd_bonificada",   "GD bonificada (híbrido)", "texto"],
    ["sacos",           "Sacos bonificados",      "numero"],
    ["pop_bonificada",  "População (bonificada)", "numero"],
    ["sc_bonificada",   "Sc/ha (bonificada)",     "numero"],
    ["gd_paga",         "GD paga (híbrido)",      "texto"],
    ["pop_paga",        "População (paga)",       "numero"],
    ["sc_paga",         "Sc/ha (paga)",           "numero"],
    ["concorrente",     "Concorrente",            "texto"],
    ["pop_concorrente", "População (concorrente)", "numero"],
    ["sc_concorrente",  "Sc/ha (concorrente)",    "numero"],
    ["plantio",         "Plantio",                "data"],
    ["colheita",        "Colheita",               "data"],
    ["obs",             "Observação",             "longo"]
  ];

  let linhas = [];        /* as linhas da safra escolhida */
  let todas = [];         /* todas as safras */
  let envios = [];        /* últimos envios de planilha */
  let safra = null;
  let previa = null;      /* { safra, arquivo, linhas, avisos } antes de confirmar */
  let carregado = false;
  let filtro = { busca: "", consultor: "", tipo: "" };

  const normal = t => String(t == null ? "" : t).normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ").trim().toLowerCase();
  const vazio = v => v == null || String(v).trim() === "";
  const n1 = n => n == null ? "—" : Number(n).toLocaleString("pt-BR", { maximumFractionDigits: 1 });

  /* ================================================================
     1. LEITURA DO .XLSX — sem biblioteca: o .xlsx é um zip de XMLs.
     O navegador descompacta (DecompressionStream) e lê o XML.
     ================================================================ */
  async function descompacta(bytes, metodo) {
    if (metodo === 0) return bytes;
    if (metodo !== 8) throw new Error("planilha compactada de um jeito que não conheço");
    if (typeof DecompressionStream === "undefined")
      throw new Error("este navegador não abre .xlsx; atualize o navegador ou use o computador");
    const fluxo = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(fluxo).arrayBuffer());
  }

  async function abreZip(buf) {
    const b = new Uint8Array(buf), d = new DataView(buf);
    /* fim do diretório central: assinatura 0x06054b50, procurada do fim */
    let fim = -1;
    for (let i = b.length - 22; i >= Math.max(0, b.length - 66000); i--) {
      if (d.getUint32(i, true) === 0x06054b50) { fim = i; break; }
    }
    if (fim < 0) throw new Error("o arquivo não é um .xlsx (salve a planilha como .xlsx)");
    const total = d.getUint16(fim + 10, true);
    let p = d.getUint32(fim + 16, true);
    const arquivos = {};
    for (let k = 0; k < total; k++) {
      if (d.getUint32(p, true) !== 0x02014b50) break;
      const metodo = d.getUint16(p + 10, true);
      const tamanho = d.getUint32(p + 20, true);
      const nLen = d.getUint16(p + 28, true), xLen = d.getUint16(p + 30, true), cLen = d.getUint16(p + 32, true);
      const local = d.getUint32(p + 42, true);
      const nome = new TextDecoder().decode(b.subarray(p + 46, p + 46 + nLen));
      arquivos[nome] = { metodo, tamanho, local };
      p += 46 + nLen + xLen + cLen;
    }
    const le = async nome => {
      const a = arquivos[nome];
      if (!a) return null;
      const inicio = a.local + 30 + d.getUint16(a.local + 26, true) + d.getUint16(a.local + 28, true);
      return new TextDecoder().decode(await descompacta(b.subarray(inicio, inicio + a.tamanho), a.metodo));
    };
    return { nomes: Object.keys(arquivos), le };
  }

  /* Devolve { titulo, linhas: [[célula, ...], ...] } da primeira aba. */
  async function leXlsx(arquivo) {
    const zip = await abreZip(await arquivo.arrayBuffer());
    const xml = t => new DOMParser().parseFromString(t, "application/xml");
    const tags = (no, nome) => [...no.getElementsByTagName(nome)];

    const ss = await zip.le("xl/sharedStrings.xml");
    const textos = ss ? tags(xml(ss), "si").map(si => tags(si, "t").map(t => t.textContent).join("")) : [];

    /* a primeira aba, pelo workbook (o nome do arquivo da aba pode variar) */
    let caminho = "xl/worksheets/sheet1.xml";
    const wb = await zip.le("xl/workbook.xml"), rels = await zip.le("xl/_rels/workbook.xml.rels");
    if (wb && rels) {
      const s1 = tags(xml(wb), "sheet")[0];
      const rid = s1 && (s1.getAttribute("r:id") || s1.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id"));
      const rel = tags(xml(rels), "Relationship").find(r => r.getAttribute("Id") === rid);
      if (rel) caminho = "xl/" + rel.getAttribute("Target").replace(/^\/?xl\//, "").replace(/^\//, "");
    }
    if (!zip.nomes.includes(caminho)) caminho = zip.nomes.find(n => /^xl\/worksheets\/[^/]+\.xml$/.test(n));
    if (!caminho) throw new Error("não achei nenhuma aba na planilha");

    const col = ref => { let n = 0; for (const c of ref.replace(/\d+/g, "")) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
    const saida = [];
    for (const row of tags(xml(await zip.le(caminho)), "row")) {
      const r = +row.getAttribute("r") - 1;
      const linha = saida[r] = [];
      for (const c of tags(row, "c")) {
        const t = c.getAttribute("t");
        const v = tags(c, "v")[0];
        let val = v ? v.textContent : "";
        if (t === "s") val = textos[+val] || "";
        else if (t === "inlineStr") val = tags(c, "t").map(x => x.textContent).join("");
        else if (t === "b") val = val === "1";
        else if (val !== "" && t !== "str" && t !== "e" && !isNaN(+val)) val = +val;
        linha[col(c.getAttribute("r"))] = val;
      }
    }
    return saida.map(l => l || []);
  }

  /* ================================================================
     2. DA PLANILHA PARA AS LINHAS DO BANCO
     A linha de cabeçalho é a que tem "PRODUTOR". População e Sc/ha se
     repetem: valem as que vêm logo depois de GD BONIFICADA, GD PAGA e
     CONCORRENTE. Coluna a mais ou fora de ordem não atrapalha.
     ================================================================ */
  function dataIso(v) {
    if (vazio(v)) return null;
    if (typeof v === "number" && v > 20000 && v < 80000)   /* número de série do Excel */
      return new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5).toISOString().slice(0, 10);
    const s = String(v).trim();
    let m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})$/);
    if (m) {
      const a = m[3].length === 2 ? "20" + m[3] : m[3];
      return `${a}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
    }
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
  }

  function numero(v) {
    if (vazio(v)) return null;
    if (typeof v === "number") return v;
    let s = String(v).replace(/[^\d,.-]/g, "");
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");   /* 8,5 / 1.234,5 */
    else s = s.replace(/[.,](?=\d{3}(\D|$))/g, "");                         /* 82.000 */
    const n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  /* "2 sacos de 242", "1 saco de 230, 1 de 242 e 1 de 252" -> 2, 3 */
  function sacosDaObs(obs) {
    let total = 0, achou = false;
    for (const m of String(obs || "").matchAll(/(\d+(?:[.,]\d+)?)\s*(?:sacos?|sc)?\s*(?:de\s+)?(?:dkb\s*)?\d{3}\b/gi)) {
      total += numero(m[1]); achou = true;
    }
    if (!achou) for (const m of String(obs || "").matchAll(/(\d+(?:[.,]\d+)?)\s*sacos?\b/gi)) {
      total += numero(m[1]); achou = true;
    }
    return achou ? total : null;
  }

  function interpreta(planilha, arquivo) {
    const avisos = [];
    const iCab = planilha.findIndex(l => l.some(c => normal(c) === "produtor"));
    if (iCab < 0) throw new Error('não achei a linha de cabeçalho (com a coluna "PRODUTOR")');
    const cab = planilha[iCab].map(normal);
    const acha = (...nomes) => cab.findIndex(c => nomes.some(n => c === n || c.startsWith(n)));
    const depois = (i, nome) => i >= 0 && (cab[i + 1] || "").startsWith(nome) ? i + 1 :
                                i >= 0 && (cab[i + 2] || "").startsWith(nome) ? i + 2 : -1;
    const idx = {
      produtor: acha("produtor"), municipio: acha("municipio"), consultor: acha("consultor"),
      canal: acha("canal"), promotor: acha("promotor"),
      gd_bonificada: acha("gd bonificada"), gd_paga: acha("gd paga"), concorrente: acha("concorrente"),
      plantio: acha("plantio"), colheita: acha("colheita"), obs: acha("obs", "observ"), sacos: acha("sacos")
    };
    idx.pop_bonificada = depois(idx.gd_bonificada, "popula"); idx.sc_bonificada = depois(idx.gd_bonificada, "sc");
    idx.pop_paga = depois(idx.gd_paga, "popula");             idx.sc_paga = depois(idx.gd_paga, "sc");
    idx.pop_concorrente = depois(idx.concorrente, "popula");  idx.sc_concorrente = depois(idx.concorrente, "sc");
    const faltam = ["gd_bonificada", "gd_paga", "concorrente"].filter(k => idx[k] < 0);
    if (faltam.length) avisos.push("Colunas não encontradas: " + faltam.map(k => CAMPOS.find(c => c[0] === k)[1]).join(", ") + ".");

    /* safra pelo título (ex.: "PLANILHA CONTROLE GD V26 ..."), ou pelo nome do arquivo */
    const titulo = planilha.slice(0, iCab).flat().join(" ") + " " + arquivo;
    const ms = titulo.match(/\bV\s?(\d{2})\b/i);
    const safraLida = ms ? "V" + ms[1] : (safra || SAFRA_PADRAO);

    const saida = [];
    let sacosDaObsN = 0;
    planilha.slice(iCab + 1).forEach((l, k) => {
      const pega = c => idx[c] >= 0 ? l[idx[c]] : null;
      const produtor = String(pega("produtor") || "").trim();
      if (!produtor) { if (l.some(c => !vazio(c))) avisos.push(`Linha ${iCab + k + 2} sem produtor: ignorada.`); return; }
      const r = { ordem: saida.length + 1, produtor };
      for (const [campo, , tipo] of CAMPOS) {
        if (campo === "produtor" || campo === "sacos") continue;
        const v = pega(campo);
        r[campo] = tipo === "numero" ? numero(v) : tipo === "data" ? dataIso(v) : vazio(v) ? null : String(v).trim();
      }
      r.sacos = idx.sacos >= 0 ? numero(pega("sacos")) : null;
      if (r.sacos == null && r.gd_bonificada) { r.sacos = sacosDaObs(r.obs); if (r.sacos != null) sacosDaObsN++; }
      saida.push(r);
    });
    if (idx.sacos < 0 && sacosDaObsN) avisos.push(`Sacos bonificados tirados da observação em ${sacosDaObsN} produtores. Confira na prévia.`);
    if (!saida.length) throw new Error("a planilha não tem nenhum produtor abaixo do cabeçalho");
    return { safra: safraLida, arquivo, linhas: saida, avisos };
  }

  /* ================================================================
     3. BANCO
     ================================================================ */
  async function carrega() {
    const caixa = $("dk-conteudo");
    caixa.innerHTML = `<div class="carregando">Carregando…</div>`;
    try {
      const [ls, es] = await Promise.all([
        pede("/rest/v1/dekalb_gd?select=*&order=safra.desc,ordem.asc.nullslast,produtor.asc&limit=5000"),
        pede("/rest/v1/dekalb_importacoes?select=safra,arquivo,linhas,importado_em&order=importado_em.desc&limit=10")
          .catch(() => [])
      ]);
      if (ls === null) return;
      todas = ls; envios = es || [];
      const safras = [...new Set(todas.map(l => l.safra))].sort().reverse();
      if (!safra || !safras.includes(safra)) safra = safras[0] || SAFRA_PADRAO;
      carregado = true;
      desenha();
    } catch (e) {
      console.error(e);
      caixa.innerHTML = `<div class="erro">${/404|dekalb_gd|does not exist|42P01/.test(e.message)
        ? "A tabela da Dekalb ainda não existe no banco: rode o banco/schema.sql no Supabase."
        : /401|403|42501/.test(e.message) ? "Esta conta não tem acesso à Dekalb."
        : "Não foi possível carregar a Dekalb. " + escapa(e.message)}</div>`;
    }
  }

  /* ================================================================
     4. PAINEL
     ================================================================ */
  const hibridos = t => String(t || "").split(/\s*[\/;,]\s*|\s+e\s+/).map(s => s.trim()).filter(Boolean);
  /* "DKB230/242/252" -> DKB230, DKB242, DKB252 */
  function hibridosDekalb(t) {
    const partes = hibridos(t);
    return partes.map((p, i) => i > 0 && /^\d{3}/.test(p) && /^dkb/i.test(partes[0]) ? "DKB" + p : p);
  }
  const ehSemConcorrente = t => /100\s*%?\s*dkb|100\s*%?\s*dekalb/i.test(t || "");
  const conta = (lista, chave) => {
    const m = new Map();
    for (const l of lista) for (const k of [].concat(chave(l))) if (k) m.set(k, (m.get(k) || 0) + 1);
    return [...m].map(([nome, valor]) => ({ nome, valor }))
      .sort((a, b) => b.valor - a.valor || a.nome.localeCompare(b.nome, "pt-BR"));
  };
  const tile = (rotulo, valor, sub) => `<div class="tile"><p class="rotulo">${rotulo}</p>
    <p class="valor">${valor}</p><p class="sub">${sub}</p></div>`;
  const produtores = n => n === 1 ? "produtor" : "produtores";

  function desenha() {
    const safras = [...new Set(todas.map(l => l.safra))].sort().reverse();
    linhas = todas.filter(l => l.safra === safra);
    const ultimo = envios.find(e => e.safra === safra);
    const editado = linhas.reduce((m, l) => l.alterado_em > m ? l.alterado_em : m, "");
    const quando = t => t ? new Date(t).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "";

    $("dk-conteudo").innerHTML = `
      <div class="dk-topo">
        <div>
          <h2 class="dk-titulo">Geração de demanda Dekalb${safras.length > 1 ? "" : " · safra " + escapa(safra)}</h2>
          <p class="explica">${linhas.length
            ? `${linhas.length} ${produtores(linhas.length)}. ` +
              (ultimo && ultimo.linhas ? `Planilha enviada em ${quando(ultimo.importado_em)}${ultimo.arquivo ? ` (${escapa(ultimo.arquivo)})` : ""}. ` : "") +
              (editado && (!ultimo || editado > ultimo.importado_em) ? `Última edição em ${quando(editado)}.` : "")
            : "Ainda não há dados desta safra. Envie a planilha de controle de GD abaixo."}</p>
        </div>
        ${safras.length > 1 ? `<div><label for="dk-safra">Safra</label>
          <select id="dk-safra">${safras.map(s => `<option${s === safra ? " selected" : ""}>${escapa(s)}</option>`).join("")}</select></div>` : ""}
      </div>
      ${blocoEnvio()}
      ${linhas.length ? painel() : ""}
      ${tabela()}`;
    desenhaLista();
  }

  function painel() {
    const bon = linhas.filter(l => l.gd_bonificada);
    const paga = linhas.filter(l => l.gd_paga);
    const sacos = bon.reduce((s, l) => s + (Number(l.sacos) || 0), 0);
    const semSacos = bon.filter(l => l.sacos == null).length;
    const plantados = linhas.filter(l => l.plantio).length;
    const colhidos = linhas.filter(l => l.colheita || l.sc_bonificada != null || l.sc_paga != null).length;

    /* código curto (DKB242) vira o nome completo (DKB242PRO4) quando só
       um nome completo da planilha começa com ele */
    const completos = [...new Set(linhas.flatMap(l => [...hibridosDekalb(l.gd_bonificada), ...hibridosDekalb(l.gd_paga)]))]
      .filter(h => !/^dkb\d{3}$/i.test(h));
    const inteiro = h => {
      if (!/^dkb\d{3}$/i.test(h)) return h;
      const c = completos.filter(x => x.toUpperCase().startsWith(h.toUpperCase()));
      return c.length === 1 ? c[0] : h;
    };
    const hDekalb = conta(linhas, l => [...new Set([...hibridosDekalb(l.gd_bonificada), ...hibridosDekalb(l.gd_paga)].map(inteiro))]);
    const conc = conta(linhas, l => vazio(l.concorrente) ? "Não informado"
      : ehSemConcorrente(l.concorrente) ? "100% Dekalb (sem concorrente)" : hibridos(l.concorrente));
    const porConsultor = conta(linhas, l => l.consultor || "Sem consultor");
    const porMunicipio = conta(linhas, l => l.municipio || "Sem município");

    /* plantio por semana (a segunda-feira de cada semana) */
    const semana = iso => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7)); return d.toISOString().slice(0, 10); };
    const semanas = conta(linhas.filter(l => l.plantio), l => semana(l.plantio))
      .sort((a, b) => a.nome.localeCompare(b.nome)).map(s => ({ nome: "semana de " + br(s.nome).slice(0, 5), valor: s.valor }));

    const un = n => n === 1 ? "produtor" : "produtores";
    return `
      <div class="tiles">
        ${tile("Produtores", num(linhas.length), "na planilha desta safra")}
        ${tile("GD bonificada", num(bon.length), `${un(bon.length)} · ${n1(sacos)} ${sacos === 1 ? "saco" : "sacos"}${semSacos ? ` (${semSacos} sem quantidade)` : ""}`)}
        ${tile("GD paga", num(paga.length), un(paga.length) + " com área comercial")}
        ${tile("Plantados", `${plantados} de ${linhas.length}`, "com data de plantio")}
        ${tile("Colhidos", `${colhidos} de ${linhas.length}`, "com colheita ou produtividade")}
      </div>
      <div class="grade2">
        <section class="cartao"><h2>Híbridos Dekalb</h2>
          <p class="explica">Em quantos produtores cada híbrido está, bonificado ou pago.</p>
          ${hDekalb.length ? barras(hDekalb, un) : `<div class="vazio">Nenhum híbrido informado.</div>`}</section>
        <section class="cartao"><h2>Concorrentes ao lado</h2>
          <p class="explica">O material da concorrência plantado para comparar.</p>
          ${barras(conc, un)}</section>
        <section class="cartao"><h2>Por consultor</h2>
          <p class="explica">Como está na planilha (o nome pode ser diferente do usado no app).</p>
          ${barras(porConsultor, un)}</section>
        <section class="cartao"><h2>Por município</h2>
          <p class="explica">Onde estão as áreas de GD.</p>
          ${barras(porMunicipio, un)}</section>
      </div>
      <section class="cartao"><h2>Plantio por semana</h2>
        <p class="explica">${semanas.length ? `${plantados} de ${linhas.length} com data de plantio.` : ""}</p>
        ${semanas.length ? barras(semanas, un) : `<div class="vazio">Nenhuma data de plantio ainda.</div>`}</section>
      ${produtividade()}`;
  }

  /* Dekalb x concorrente, produtor a produtor, quando houver Sc/ha. */
  function produtividade() {
    const com = linhas.map(l => {
      const dk = l.sc_bonificada ?? l.sc_paga;
      const hib = l.sc_bonificada != null ? l.gd_bonificada : l.gd_paga;
      return { l, dk, hib, cc: l.sc_concorrente };
    }).filter(x => x.dk != null || x.cc != null);
    if (!com.length) return `<section class="cartao"><h2>Produtividade: Dekalb x concorrente</h2>
      <p class="explica">Aparece aqui conforme a colheita for lançada (Sc/ha do Dekalb e do concorrente).</p>
      <div class="vazio">Nenhuma produtividade lançada ainda.</div></section>`;
    const pares = com.filter(x => x.dk != null && x.cc != null);
    const media = a => a.length ? a.reduce((s, n) => s + n, 0) / a.length : null;
    const mDk = media(pares.map(x => x.dk)), mCc = media(pares.map(x => x.cc));
    const ganhou = pares.filter(x => x.dk > x.cc).length;
    return `<section class="cartao"><h2>Produtividade: Dekalb x concorrente</h2>
      <p class="explica">${pares.length
        ? `${pares.length === 1 ? "No produtor" : `Nos ${pares.length} produtores`} com os dois números: Dekalb ${n1(mDk)} sc/ha contra ${n1(mCc)} do concorrente
           (${mDk >= mCc ? "+" : ""}${n1(mDk - mCc)} sc/ha). Dekalb na frente em ${ganhou} de ${pares.length}.`
        : "Ainda não há produtor com o Sc/ha do Dekalb e do concorrente ao mesmo tempo."}</p>
      <div class="rolagem"><table class="lista">
        <thead><tr><th>Produtor</th><th>Dekalb</th><th>Sc/ha</th><th>Concorrente</th><th>Sc/ha</th><th>Diferença</th></tr></thead>
        <tbody>${com.map(x => `<tr><td>${escapa(x.l.produtor)}</td><td>${escapa(x.hib || "—")}</td>
          <td class="n">${n1(x.dk)}</td><td>${escapa(x.l.concorrente || "—")}</td><td class="n">${n1(x.cc)}</td>
          <td class="n ${x.dk != null && x.cc != null ? (x.dk >= x.cc ? "dk-mais" : "dk-menos") : ""}">${x.dk != null && x.cc != null
            ? (x.dk >= x.cc ? "+" : "") + n1(x.dk - x.cc) : "—"}</td></tr>`).join("")}</tbody>
      </table></div></section>`;
  }

  /* ================================================================
     5. ENVIAR A PLANILHA
     ================================================================ */
  function blocoEnvio() {
    if (previa) {
      const p = previa;
      const mostra = ["produtor", "municipio", "consultor", "gd_bonificada", "sacos", "gd_paga", "concorrente", "plantio"];
      return `<section class="cartao dk-envio">
        <h2>Conferir antes de gravar</h2>
        <p class="explica"><b>${escapa(p.arquivo)}</b>: ${p.linhas.length} ${produtores(p.linhas.length)}, safra <b>${escapa(p.safra)}</b>.
          Gravar <b>substitui</b> os dados desta safra${todas.some(l => l.safra === p.safra) ? ` (hoje com ${todas.filter(l => l.safra === p.safra).length} produtores)` : ""}.
          A versão anterior fica guardada no banco.</p>
        ${p.avisos.length ? `<ul class="dk-avisos">${p.avisos.map(a => `<li>${escapa(a)}</li>`).join("")}</ul>` : ""}
        <div class="rolagem"><table class="lista">
          <thead><tr>${mostra.map(c => `<th>${CAMPOS.find(x => x[0] === c)[1]}</th>`).join("")}</tr></thead>
          <tbody>${p.linhas.map(l => `<tr>${mostra.map(c => `<td${c === "sacos" ? ' class="n"' : ""}>${
            c === "plantio" ? br(l[c]) || "—" : c === "sacos" ? n1(l[c]) : escapa(l[c] || "—")}</td>`).join("")}</tr>`).join("")}</tbody>
        </table></div>
        <div class="dk-acoes">
          <button type="button" id="dk-gravar">Gravar ${p.linhas.length} produtores</button>
          <button type="button" class="leve" id="dk-cancelar">Cancelar</button>
          <span class="dk-estado" id="dk-estado" role="status" aria-live="polite"></span>
        </div>
      </section>`;
    }
    return `<section class="cartao dk-envio">
      <h2>Enviar planilha</h2>
      <p class="explica">Escolha a planilha de controle de GD (.xlsx). Antes de gravar aparece o que foi lido,
        para conferir. A planilha nova substitui a anterior da mesma safra.</p>
      <div class="dk-acoes">
        <label class="dk-arquivo"><input type="file" id="dk-arquivo"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet">
          <span>Escolher planilha</span></label>
        ${linhas.length ? `<button type="button" class="leve" id="dk-csv">Baixar os dados (CSV)</button>
          <button type="button" class="leve dk-perigo" id="dk-excluir">Excluir planilha atual</button>` : ""}
        <span class="dk-estado" id="dk-estado" role="status" aria-live="polite"></span>
      </div>
    </section>`;
  }

  async function escolheArquivo(input) {
    const arq = input.files && input.files[0];
    if (!arq) return;
    const estado = $("dk-estado");
    estado.className = "dk-estado"; estado.textContent = "Lendo a planilha…";
    try {
      if (!/\.xlsx$/i.test(arq.name)) throw new Error("envie o arquivo em .xlsx (no Excel: Salvar como > Pasta de Trabalho do Excel)");
      previa = interpreta(await leXlsx(arq), arq.name);
      desenha();
      $("dk-gravar").focus();
    } catch (e) {
      console.error(e);
      estado.className = "dk-estado falhou";
      estado.textContent = "Não deu para ler: " + e.message;
      input.value = "";
    }
  }

  async function grava() {
    const b = $("dk-gravar"), estado = $("dk-estado");
    b.disabled = true; b.textContent = "Gravando…";
    try {
      const r = await pede("/rest/v1/rpc/dekalb_substitui",
        { p_safra: previa.safra, p_arquivo: previa.arquivo, p_linhas: previa.linhas });
      if (r === null) return;
      safra = previa.safra;
      previa = null;
      await carrega();
      const e = $("dk-estado");
      if (e) { e.className = "dk-estado ok"; e.textContent = "Planilha gravada. O painel já está atualizado."; }
    } catch (e) {
      console.error(e);
      estado.className = "dk-estado falhou";
      estado.textContent = /42501|403|permiss/.test(e.message) ? "O banco não deixou gravar: esta conta não tem acesso à Dekalb."
        : /404|dekalb_substitui/.test(e.message) ? "Falta rodar o banco/schema.sql no Supabase."
        : "Não foi possível gravar. " + e.message;
      b.disabled = false; b.textContent = `Gravar ${previa.linhas.length} produtores`;
    }
  }

  /* Excluir a planilha atual: a mesma troca do envio, com uma planilha
     vazia. O banco guarda o que havia (dekalb_importacoes, "antes"), então
     dá para recuperar. Pede confirmação com um segundo toque. */
  async function excluiPlanilha(b) {
    const estado = $("dk-estado");
    if (b.dataset.certeza !== "1") {
      b.dataset.certeza = "1";
      b.textContent = `Confirmar: excluir os ${linhas.length} produtores`;
      estado.className = "dk-estado falhou";
      estado.textContent = "Toque de novo para excluir. Os dados ficam guardados no banco.";
      return;
    }
    b.disabled = true; b.textContent = "Excluindo…";
    try {
      const r = await pede("/rest/v1/rpc/dekalb_substitui",
        { p_safra: safra, p_arquivo: "(planilha excluída)", p_linhas: [] });
      if (r === null) return;
      await carrega();
      const e = $("dk-estado");
      if (e) { e.className = "dk-estado ok"; e.textContent = "Planilha excluída. Uma cópia ficou guardada no banco."; }
    } catch (e) {
      console.error(e);
      b.disabled = false; b.dataset.certeza = ""; b.textContent = "Excluir planilha atual";
      estado.className = "dk-estado falhou";
      estado.textContent = /42501|403|permiss/.test(e.message) ? "O banco não deixou excluir: esta conta não tem acesso à Dekalb."
        : "Não foi possível excluir. " + e.message;
    }
  }

  function baixaCsv() {
    const q = v => { const s = v == null ? "" : String(v); return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const txt = [CAMPOS.map(c => c[1]).join(";"),
      ...linhas.map(l => CAMPOS.map(([c, , t]) => q(t === "data" ? br(l[c]) : t === "numero" && l[c] != null ? String(l[c]).replace(".", ",") : l[c])).join(";"))
    ].join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + txt], { type: "text/csv;charset=utf-8" }));
    a.download = `dekalb-gd-${safra}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ================================================================
     6. TABELA: VER, EDITAR, APAGAR E ACRESCENTAR
     ================================================================ */
  function tabela() {
    const consultores = [...new Set(linhas.map(l => l.consultor).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
    return `<section class="cartao">
      <div class="dk-topo"><div><h2>Produtores</h2>
        <p class="explica">Toque num produtor para ver tudo e editar. A colheita e o Sc/ha podem ser lançados aqui.</p></div>
        <button type="button" class="leve" id="dk-novo">+ Acrescentar produtor</button></div>
      <div class="filtros-rel">
        <div><label for="dk-busca">Buscar</label><input type="text" id="dk-busca" value="${escapa(filtro.busca)}" placeholder="produtor, município, híbrido…"></div>
        <div><label for="dk-f-consultor">Consultor</label><select id="dk-f-consultor"><option value="">Todos</option>
          ${consultores.map(c => `<option${c === filtro.consultor ? " selected" : ""}>${escapa(c)}</option>`).join("")}</select></div>
        <div><label for="dk-f-tipo">GD</label><select id="dk-f-tipo">
          <option value="">Todas</option>
          <option value="bon"${filtro.tipo === "bon" ? " selected" : ""}>Bonificada</option>
          <option value="paga"${filtro.tipo === "paga" ? " selected" : ""}>Paga</option></select></div>
      </div>
      <div id="dk-novo-form"></div>
      <div id="dk-lista"></div>
    </section>`;
  }

  function filtradas() {
    const b = normal(filtro.busca);
    return linhas.filter(l =>
      (!filtro.consultor || l.consultor === filtro.consultor) &&
      (!filtro.tipo || (filtro.tipo === "bon" ? l.gd_bonificada : l.gd_paga)) &&
      (!b || normal(CAMPOS.map(c => l[c[0]]).join(" ")).includes(b)));
  }

  function desenhaLista() {
    const caixa = $("dk-lista");
    if (!caixa) return;
    const ls = filtradas();
    if (!ls.length) { caixa.innerHTML = `<div class="vazio">${linhas.length ? "Nenhum produtor com esses filtros." : "Nenhum produtor ainda."}</div>`; return; }
    caixa.innerHTML = ls.map(l => `
      <details class="rel dk-linha" data-id="${escapa(l.id)}">
        <summary>
          <span class="prod">${escapa(l.produtor)}</span>
          <span class="quem">${escapa([l.municipio, l.consultor].filter(Boolean).join(" · "))}</span>
          <span class="dk-tags">${l.gd_bonificada ? `<span class="dk-tag bon">Bonificada${l.sacos != null ? " · " + n1(l.sacos) + " sc" : ""}</span>` : ""}${l.gd_paga ? `<span class="dk-tag paga">Paga</span>` : ""}</span>
          <span class="seta"></span>
        </summary>
        <div class="rel-corpo">${ficha(l)}</div>
      </details>`).join("");
  }

  function ficha(l) {
    return `<dl class="dk-ficha">${CAMPOS.filter(c => c[0] !== "produtor").map(([c, rot, t]) =>
        `<dt>${rot}</dt><dd>${t === "data" ? br(l[c]) || "—" : t === "numero" ? n1(l[c]) : escapa(l[c] || "—")}</dd>`).join("")}</dl>
      <div class="dk-acoes"><button type="button" class="leve dk-editar">Editar</button>
        <button type="button" class="leve dk-apagar">Apagar</button>
        <span class="dk-estado" role="status" aria-live="polite"></span></div>`;
  }

  function formulario(l) {
    const v = l || {};
    return `<form class="dk-form" novalidate>
      <div class="dk-campos">${CAMPOS.map(([c, rot, t]) => {
        const id = `dk-${c}-${v.id || "novo"}`;
        const val = v[c] == null ? "" : v[c];
        return `<div class="${t === "longo" ? "largo" : ""}"><label for="${id}">${rot}${c === "produtor" ? " *" : ""}</label>${
          t === "longo" ? `<textarea id="${id}" name="${c}" rows="2">${escapa(val)}</textarea>`
          : `<input id="${id}" name="${c}" type="${t === "data" ? "date" : "text"}"${t === "numero" ? ' inputmode="decimal"' : ""}
               value="${escapa(t === "numero" && val !== "" ? String(val).replace(".", ",") : val)}">`}</div>`;
      }).join("")}</div>
      <div class="dk-acoes"><button type="submit">${l ? "Salvar" : "Acrescentar"}</button>
        <button type="button" class="leve dk-cancela">Cancelar</button>
        <span class="dk-estado" role="status" aria-live="polite"></span></div>
    </form>`;
  }

  function lerForm(f) {
    const r = {};
    for (const [c, , t] of CAMPOS) {
      const v = f.elements[c].value;
      r[c] = t === "numero" ? numero(v) : t === "data" ? (v || null) : (v.trim() || null);
    }
    return r;
  }

  async function salva(f) {
    const estado = f.querySelector(".dk-estado"), b = f.querySelector("button[type=submit]");
    const det = f.closest("details.dk-linha");
    const id = det && det.dataset.id;
    const corpo = lerForm(f);
    if (!corpo.produtor) { estado.className = "dk-estado falhou"; estado.textContent = "Informe o produtor."; return; }
    b.disabled = true; estado.className = "dk-estado"; estado.textContent = "Salvando…";
    try {
      let r;
      if (id) r = await pede(`/rest/v1/dekalb_gd?id=eq.${encodeURIComponent(id)}`, corpo, "PATCH");
      else {
        corpo.safra = safra;
        corpo.ordem = linhas.reduce((m, l) => Math.max(m, l.ordem || 0), 0) + 1;
        r = await pede("/rest/v1/dekalb_gd", corpo, "POST");
      }
      if (r === null) return;
      await carrega();
      if (id) {
        const novo = [...document.querySelectorAll("details.dk-linha")].find(d => d.dataset.id === id);
        if (novo) { novo.open = true; const e = novo.querySelector(".dk-estado"); e.className = "dk-estado ok"; e.textContent = "Salvo."; }
      }
    } catch (e) {
      console.error(e);
      b.disabled = false;
      estado.className = "dk-estado falhou";
      estado.textContent = /42501|403|permiss/.test(e.message) ? "O banco não deixou salvar: esta conta não tem acesso à Dekalb."
        : "Não foi possível salvar. " + e.message;
    }
  }

  async function apaga(det, botao) {
    const estado = det.querySelector(".dk-estado");
    if (botao.dataset.certeza !== "1") {
      botao.dataset.certeza = "1"; botao.textContent = "Confirmar: apagar";
      estado.className = "dk-estado"; estado.textContent = "Toque de novo para apagar este produtor.";
      return;
    }
    botao.disabled = true;
    try {
      const r = await pede(`/rest/v1/dekalb_gd?id=eq.${encodeURIComponent(det.dataset.id)}`, null, "DELETE");
      if (r === null) return;
      if (!r.length) throw new Error("sem permissão");
      await carrega();
    } catch (e) {
      console.error(e);
      botao.disabled = false;
      estado.className = "dk-estado falhou";
      estado.textContent = "Não foi possível apagar. " + e.message;
    }
  }

  /* ================================================================
     7. EVENTOS (um ouvinte só, no painel da aba)
     ================================================================ */
  function liga() {
    const raiz = $("dekalb");
    raiz.addEventListener("change", e => {
      const t = e.target;
      if (t.id === "dk-arquivo") escolheArquivo(t);
      if (t.id === "dk-safra") { safra = t.value; desenha(); }
      if (t.id === "dk-f-consultor") { filtro.consultor = t.value; desenhaLista(); }
      if (t.id === "dk-f-tipo") { filtro.tipo = t.value; desenhaLista(); }
    });
    raiz.addEventListener("input", e => {
      if (e.target.id === "dk-busca") { filtro.busca = e.target.value; desenhaLista(); }
    });
    raiz.addEventListener("click", e => {
      const t = e.target.closest("button");
      if (!t) return;
      if (t.id === "dk-gravar") return grava();
      if (t.id === "dk-cancelar") { previa = null; return desenha(); }
      if (t.id === "dk-csv") return baixaCsv();
      if (t.id === "dk-excluir") return excluiPlanilha(t);
      if (t.id === "dk-novo") { $("dk-novo-form").innerHTML = formulario(null); $("dk-novo-form").querySelector("input").focus(); return; }
      const det = t.closest("details.dk-linha");
      if (t.classList.contains("dk-editar") && det) {
        det.querySelector(".rel-corpo").innerHTML = formulario(linhas.find(l => l.id === det.dataset.id));
        return;
      }
      if (t.classList.contains("dk-apagar") && det) return apaga(det, t);
      if (t.classList.contains("dk-cancela")) {
        if (det) det.querySelector(".rel-corpo").innerHTML = ficha(linhas.find(l => l.id === det.dataset.id));
        else $("dk-novo-form").innerHTML = "";
      }
    });
    raiz.addEventListener("submit", e => {
      if (!e.target.classList.contains("dk-form")) return;
      e.preventDefault();
      salva(e.target);
    });
  }

  let ligado = false;
  return {
    /* abre a aba: liga os eventos uma vez e carrega na primeira vez */
    abre() {
      if (!ligado) { liga(); ligado = true; }
      if (!carregado) carrega();
    },
    limpa() { linhas = []; todas = []; envios = []; previa = null; carregado = false; safra = null; },
    /* para testes */
    _interpreta: interpreta, _leXlsx: leXlsx, _sacosDaObs: sacosDaObs
  };
})();
