/* ===================================================================
   CORREÇÕES DOS RELATÓRIOS — o que cada pessoa pode melhorar nos
   relatórios que ela mesma fez, com os alertas da auditoria.

   A régua é a mesma da Gestão (avaliador.js), mas aqui não aparece nota
   nem classe: só o que corrigir. Vale para quem fez o relatório
   (extras.relator, ou o consultor quando ninguém mais está marcado),
   como na Gestão.

   Onde aparece:
   - Painel, aba "Correções" (painel.html#correcoes);
   - número vermelho na aba Painel da barra, em todas as páginas,
     enquanto houver correção que a pessoa ainda não abriu (barra.js);
   - tela de "Registro salvo" do formulário, na hora.

   Precisa de /avaliador.js carregado antes.
   =================================================================== */
const CORRECOES = (function () {
  /* Só os relatórios das visitas dos últimos dias: corrigir relatório
     de meses atrás não ajuda ninguém. */
  const JANELA_DIAS = 30;
  /* Conferência em segundo plano (Ações e Produtores): no máximo uma a
     cada tanto, para não pesar. */
  const INTERVALO_MIN = 15;

  /* No aparelho:
     correcoes-novas   { nome, ids: [...] } — o que a barra mostra
     correcoes-vistas  { id: nº de alertas } — já abertas na aba Correções
     correcoes-em      { nome, t } — última conferência */
  const CH_NOVAS = "correcoes-novas", CH_VISTAS = "correcoes-vistas", CH_EM = "correcoes-em";

  const CAMPOS = "id,origem,consultor,produtor,municipio,data_visita,descricao,acao," +
                 "prazo_acao,fotos,extras,registrado_em";

  /* compara sem maiúscula nem acento */
  const igual = t => (t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
  const autor = v => (v.extras || {}).relator || v.consultor;
  const ehMeu = (v, nome) => !!nome && igual(autor(v)) === igual(nome);

  function desde() {
    const d = new Date();
    d.setDate(d.getDate() - JANELA_DIAS);
    return d.toISOString().slice(0, 10);
  }
  const naJanela = v => (v.data_visita || "") >= desde();

  const le = (chave, padrao) => {
    try { return JSON.parse(localStorage.getItem(chave) || "null") || padrao; }
    catch (e) { return padrao; }
  };
  const grava = (chave, valor) => {
    try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) {}
  };

  /* Os relatórios da pessoa que têm algo a corrigir ou alerta, do mais
     urgente (auditoria) ao mais recente. A comparação de texto copiado
     é só com relatórios da mesma pessoa, então basta avaliar os dela. */
  function lista(visitas, nome) {
    if (!nome) return [];
    const meus = visitas.filter(v => ehMeu(v, nome));
    const notas = AVALIADOR.avaliarTodas(meus, autor);
    return meus
      .filter(naJanela)
      .map(v => ({ v, r: notas.get(v.id) }))
      .filter(x => x.r && (x.r.pendencias.length || x.r.alertas.length))
      .sort((a, b) =>
        (b.r.alertas.length > 0) - (a.r.alertas.length > 0) ||
        (b.v.data_visita || "").localeCompare(a.v.data_visita || "") ||
        (b.v.registrado_em || "").localeCompare(a.v.registrado_em || ""));
  }

  /* Nova: nunca aberta na aba Correções, ou ganhou alerta depois disso.
     Corrigir parte do relatório não conta como novidade. */
  function novas(itens) {
    const vistas = le(CH_VISTAS, {});
    return itens.filter(x => !(x.v.id in vistas) || x.r.alertas.length > vistas[x.v.id])
                .map(x => x.v.id);
  }

  /* Avisa a barra (e o ícone do app, onde o aparelho deixa). */
  function avisa() {
    try { window.dispatchEvent(new Event("tb-correcoes")); } catch (e) {}
  }

  /* Guarda o resultado de uma conferência completa. Devolve as novas. */
  function publica(nome, itens) {
    const ids = novas(itens);
    grava(CH_NOVAS, { nome, ids });
    grava(CH_EM, { nome, t: Date.now() });
    avisa();
    return ids;
  }

  /* A pessoa abriu a aba Correções: tudo o que está lá foi visto. */
  function marcaVistas(nome, itens) {
    const vistas = {};
    itens.forEach(x => { vistas[x.v.id] = x.r.alertas.length; });
    grava(CH_VISTAS, vistas);
    grava(CH_NOVAS, { nome, ids: [] });
    avisa();
  }

  /* Separa o que dá para corrigir no Painel do que não dá:
     fotos não se acrescentam depois, e produtor e município vêm da
     carteira. */
  function grupos(r) {
    const g = { corrigir: [], proximas: [], carteira: [] };
    for (const p of r.pendencias) {
      if (/foto|até o dia seguinte/i.test(p)) g.proximas.push(p);
      else if (/carteira do produtor/i.test(p)) g.carteira.push(p);
      else g.corrigir.push(p);
    }
    return g;
  }

  /* Ações e Produtores: confere de tempos em tempos, sem atrapalhar a
     página. `pede` é o de sessao.js. */
  async function confere(eu, pede) {
    if (!eu || !eu.nome || typeof AVALIADOR === "undefined") return;
    const ultima = le(CH_EM, null);
    if (ultima && ultima.nome === eu.nome && Date.now() - ultima.t < INTERVALO_MIN * 60e3) return;
    try {
      const dados = await pede(`/rest/v1/visitas?select=${CAMPOS}` +
                               "&order=data_visita.desc,registrado_em.desc&limit=2000");
      if (dados) publica(eu.nome, lista(dados, eu.nome));
    } catch (e) { console.warn("correções:", e.message); }
  }

  /* Formulário: o registro acabou de ser salvo. Se é de quem está logado
     neste aparelho e tem algo a corrigir, a barra já mostra. */
  function avisaRegistro(v, r) {
    const x = le(CH_NOVAS, null);
    if (!x || !x.nome || !ehMeu(v, x.nome) || !naJanela(v)) return;
    if (!r.pendencias.length && !r.alertas.length) return;
    if (!x.ids.includes(v.id)) x.ids.push(v.id);
    grava(CH_NOVAS, x);
    avisa();
  }

  /* Saiu da conta: o aviso some. */
  function limpa() {
    try { localStorage.removeItem(CH_NOVAS); localStorage.removeItem(CH_EM); } catch (e) {}
    avisa();
  }

  return { JANELA_DIAS, CAMPOS, autor, ehMeu, naJanela, lista, novas, publica,
           marcaVistas, grupos, confere, avisaRegistro, limpa };
})();
