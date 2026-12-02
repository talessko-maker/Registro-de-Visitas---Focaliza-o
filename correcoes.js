/* ===================================================================
   NOTAS DOS RELATÓRIOS — a nota e a classe de cada relatório que a
   pessoa mesma fez, o que tirou ponto e os alertas da auditoria. Só
   para ela saber: não há botão de corrigir.

   A régua é a mesma da Gestão (avaliador.js). Vale para quem fez o
   relatório (extras.relator, ou o consultor quando ninguém mais está
   marcado), como na Gestão.

   Onde aparece:
   - Painel, aba "Notas" (painel.html#notas);
   - sininho no topo de todas as páginas, com o número e a lista dos
     relatórios que perderam ponto e a pessoa ainda não abriu (barra.js);
   - tela de "Registro salvo" do formulário: o que tirou ponto, na hora.

   As chaves no aparelho ainda se chamam "correcoes-…" (nome antigo).

   Precisa de /avaliador.js carregado antes.
   =================================================================== */
const CORRECOES = (function () {
  /* Só os relatórios das visitas dos últimos dias. */
  const JANELA_DIAS = 30;
  /* Conferência em segundo plano (Ações e Produtores): no máximo uma a
     cada tanto, para não pesar. */
  const INTERVALO_MIN = 15;

  /* No aparelho:
     correcoes-novas   { nome, ids: [...], itens: [...] } — o que o sininho
                       mostra (itens: produtor, data, nota de cada um)
     correcoes-vistas  { id: nº de alertas } — já abertas na aba Notas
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

  /* Os relatórios da pessoa, com a nota, os em auditoria primeiro e
     depois do mais recente ao mais antigo. A comparação de texto
     copiado é só com relatórios da mesma pessoa, então basta avaliar
     os dela. */
  function lista(visitas, nome) {
    if (!nome) return [];
    const meus = visitas.filter(v => ehMeu(v, nome));
    const notas = AVALIADOR.avaliarTodas(meus, autor);
    return meus
      .filter(naJanela)
      .map(v => ({ v, r: notas.get(v.id) }))
      .filter(x => x.r)
      .sort((a, b) =>
        (b.r.alertas.length > 0) - (a.r.alertas.length > 0) ||
        (b.v.data_visita || "").localeCompare(a.v.data_visita || "") ||
        (b.v.registrado_em || "").localeCompare(a.v.registrado_em || ""));
  }

  /* Perdeu ponto ou está em auditoria: só esses dão aviso. */
  const apontado = r => r.pendencias.length > 0 || r.alertas.length > 0;

  /* Nova: relatório que perdeu ponto e nunca foi aberto na aba Notas,
     ou que ganhou alerta depois disso. */
  function novas(itens) {
    const vistas = le(CH_VISTAS, {});
    return itens.filter(x => apontado(x.r) &&
                             (!(x.v.id in vistas) || x.r.alertas.length > vistas[x.v.id]))
                .map(x => x.v.id);
  }

  /* Avisa a barra (e o ícone do app, onde o aparelho deixa). */
  function avisa() {
    try { window.dispatchEvent(new Event("tb-correcoes")); } catch (e) {}
  }

  /* O que o sininho precisa saber de cada relatório. */
  const resumo = (v, r) => ({ id: v.id, produtor: v.produtor || "", data: v.data_visita || "",
                              nota: r.nota, classe: r.classe, auditoria: r.alertas.length > 0 });

  /* Guarda o resultado de uma conferência completa. Devolve as novas. */
  function publica(nome, itens) {
    const ids = novas(itens);
    const porId = new Map(itens.map(x => [x.v.id, x]));
    grava(CH_NOVAS, { nome, ids, itens: ids.map(id => resumo(porId.get(id).v, porId.get(id).r)) });
    grava(CH_EM, { nome, t: Date.now() });
    avisa();
    return ids;
  }

  /* A pessoa abriu a aba Notas: tudo o que está lá foi visto. */
  function marcaVistas(nome, itens) {
    const vistas = {};
    itens.forEach(x => { vistas[x.v.id] = x.r.alertas.length; });
    grava(CH_VISTAS, vistas);
    grava(CH_NOVAS, { nome, ids: [], itens: [] });
    avisa();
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
    } catch (e) { console.warn("notas:", e.message); }
  }

  /* Formulário: o registro acabou de ser salvo. Se é de quem está logado
     neste aparelho e perdeu ponto, a barra já mostra. */
  function avisaRegistro(v, r) {
    const x = le(CH_NOVAS, null);
    if (!x || !x.nome || !ehMeu(v, x.nome) || !naJanela(v)) return;
    if (!apontado(r)) return;
    if (!x.ids.includes(v.id)) {
      x.ids.push(v.id);
      (x.itens = x.itens || []).unshift(resumo(v, r));
    }
    grava(CH_NOVAS, x);
    avisa();
  }

  /* Saiu da conta: o aviso some. */
  function limpa() {
    try { localStorage.removeItem(CH_NOVAS); localStorage.removeItem(CH_EM); } catch (e) {}
    avisa();
  }

  return { JANELA_DIAS, CAMPOS, autor, ehMeu, naJanela, apontado, lista, novas, publica,
           marcaVistas, confere, avisaRegistro, limpa };
})();
