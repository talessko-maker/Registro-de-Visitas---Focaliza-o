/* ===================================================================
   CARTEIRA — compartilhada pelo formulário, pelo painel e pela página
   dos produtores focalizados.

   Fica num arquivo só para que incluir um produtor, um relator ou um
   item de situação se faça num lugar só e valha nas três páginas.
   Carregue este arquivo antes de /relatorio.js, que usa o ITENS.
   =================================================================== */

/* -------------------------------------------------------------------
   1. PRODUTORES
   Uma linha por produtor: consultor, produtor, município. O nome do
   consultor tem que ser igual ao do vínculo de login no banco
   (public.consultores.nome) — é por ele que cada um vê o que é seu.
   ------------------------------------------------------------------- */
const CARTEIRA = [
  ["Johni Rocha","JORGE DALMOLIN","Mafra"],
  ["Alex","MARCOS ECKEL","Mafra"],
  ["Alex","ANTONIO CIDRAL DA COSTA","Mafra"],
  ["Daniel Bojarski","VALDECIR SLABISKI","Itaiópolis"],
  ["Daniel Bojarski","RAFAEL CELSO SOZO","Itaiópolis"],
  ["Daniel Bojarski","ACACIO GABRIEL KACHEL","Itaiópolis"],
  ["Daniel Prestes","EUCLIDES ZIEMANN","Irineópolis"],
  ["Daniel Prestes","THIAGO FELIPE SHAFASCHECK","Irineópolis"],
  ["Daniel Prestes","TURKOT","Irineópolis"],
  ["Gerson","ROMALDO CISLINSKI","Itaiópolis"],
  ["Gerson","CARLOS WAGNER","Itaiópolis"],
  ["Gerson","ALISSON KARACHINSKI","Itaiópolis"],
  ["Gilson","ANILDO DAL PIZZOL","Canoinhas"],
  ["Gilson","MAURO SFAIR","Irineópolis"],
  ["Gilson","FERNANDO/CLEONE GIURIATTI","Canoinhas"],
  ["Grexe","MARCELO RIBAS","Papanduva"],
  ["Grexe","DECIO E SERGIO AMORIM","Papanduva"],
  ["Grexe","DOUGLAS PSCHEIDT","Papanduva"],
  ["Grexe","JOSUI DE ALMEIDA CEZAR","Papanduva"],
  ["Grexe","WALTER SLABISKI","Papanduva"],
  ["Grexe","LAURECI POMA","Papanduva"],
  ["Marçal","BRUNO KENZO IGARASHI AZUMA","Papanduva"],
  ["Marçal","PEDRO GERALDO CIUPKA","Papanduva"],
  ["Jalmir","CÉSAR DANIEL SCHAPIEVSKI/DANIELLE DE LOURDES SCHAPIEVSKI","Major Vieira"],
  ["Jalmir","LOURIVAL RUTHES","Major Vieira"],
  ["Jalmir","MATHEUS ZIMMER SCHUPEL","Major Vieira"],
  ["Marcelo","ISMAEL SOPCZAK","Major Vieira"],
  ["Marcelo","IRINEU/IGOR/YURI RUTHES","Major Vieira"],
  ["Marcelo","MARCIO LISCZKOVSKI","Monte Castelo"],
  ["Marcelo","HELENICE DE SOUZA","Monte Castelo"],
  ["Marcelo","CARLOS AUGUSTO PAPES","Major Vieira"],
  ["Marcelo","REINALDO DUFFECK","Monte Castelo"],
  ["Marcos","AMARILDO HERBST","Papanduva"],
  ["Marcos","JOSÉ MÁRIO GRUBER/LUIS CARLOS GRUBER","Papanduva"],
  ["Marcos","SAUL SCHAFACHEK","Papanduva"],
  ["Marcos","WALMIR HUZIOKA","Papanduva"],
  ["Marçal","FABIO/FERNANDO GLONEK","Papanduva"],
  ["Marçal","JONER ANDRESON ADAMCZEVSKI","Papanduva"],
  ["Marçal","SCHADECK AGROPECUARIA S/A","Papanduva"],
  ["Marçal","JOAO JAIME IANSKOSKI","Papanduva"],
  ["Marçal","PEDRO GIACOMO DE LUCA","Papanduva"],
  ["Shander","MARCELO ENGEL","Canoinhas"],
  ["Shander","RAUL OLESCOWICZ","Canoinhas"],
  ["Shander","MARCIO PAUL","Canoinhas"]
];

/* Consultores sem produtor na carteira: aparecem na lista do formulário
   e digitam o nome do produtor visitado. */
const CONSULTORES_SEM_CARTEIRA = ["Rodrigo"];

/* -------------------------------------------------------------------
   2. RELATORES
   Quem digitou o relatório, quando não foi o próprio consultor da
   visita. Para incluir ou tirar alguém, edite só esta linha.
   ------------------------------------------------------------------- */
const RELATORES = ["Yuri", "Guilherme", "Tales"];

/* -------------------------------------------------------------------
   2b. GESTÃO
   Quem vê a página de Gestão (números da equipe e a nota de qualidade
   dos relatórios). Precisa ser admin no banco E estar nesta lista; o
   nome é o do vínculo de login (public.consultores.nome). Os outros
   admins continuam vendo todas as visitas no Painel, mas não a Gestão.
   ------------------------------------------------------------------- */
/* "Pedrom": a conta do Pedro Marcos não está em banco/vinculos.sql, então
   o nome dela vem do e-mail (pedrom@ -> "Pedrom"). Fica também "Pedro
   Marcos" para o dia em que o vínculo ganhar o nome completo. */
const GESTORES = ["Tales", "Pedro Marcos", "Pedrom"];

/* Quem cuida da geração de demanda da Dekalb: além dos admins, só estes
   abrem a aba Dekalb da Gestão (e só ela). A regra de verdade está no
   banco, em vejo_dekalb() (banco/schema.sql, 2.7): mudou aqui, mude lá. */
const DEKALB = ["Andrei"];

/* -------------------------------------------------------------------
   3. SITUAÇÃO DO PRODUTOR
   id, rótulo, explicação curta (opcional). Marcada na página dos
   produtores focalizados; o PDF das visitas antigas também usa os
   rótulos, por isso o id de um item existente não deve mudar.
   ------------------------------------------------------------------- */
const ITENS = [
  ["consultoria_contratada","Consultoria contratada",""],
  ["visita_yuri","Visita do Yuri","Consultor de desenvolvimento de mercado"],
  ["visita_guilherme","Visita do Guilherme",""],
  ["ja_tem_ap","Já tem agricultura de precisão",""],
  ["ja_tinha_analise_solo","Já tinha análise de solo",""],
  ["regulagem_pulverizador","Regulagem de pulverizador",""],
  ["coleta_analise_solo","Coleta de análise de solo",""],
  ["coleta_analise_nematoide","Coleta de análise de nematoide",""]
];

/* -------------------------------------------------------------------
   4. CONHECIMENTO DAS TECNOLOGIAS SYNGENTA
   id, nome, explicação curta (opcional). Marcado na página dos
   produtores focalizados, um nível por tecnologia, duas vezes por
   safra: no início e no fim, para comparar o antes e o depois. Fica
   gravado dentro da situação, em situacao.tecnologias[SAFRA].inicio e
   .fim. O id de uma tecnologia existente não deve mudar, senão o nível
   já salvo some.

   Na safra seguinte, troque SAFRA: os cartões abrem em branco para a
   safra nova e as anteriores continuam guardadas.
   ------------------------------------------------------------------- */
const SAFRA = "2026/27";

const TECNOLOGIAS = [
  ["virestina","VIRESTINA™ technology","metproxibiciclona"],
  ["invencis","INVENCIS®",""],
  ["plinazolin","PLINAZOLIN®",""],
  ["victrato","VICTRATO®",""],
  ["tymirium","TYMIRIUM®",""],
  ["alade","ALADE®",""],
  ["verdavis","VERDAVIS®",""],
  ["adepidyn","ADEPIDYN®",""],
  ["mitrion_mz","MITRION MZ",""],
  ["seeker","SEEKER",""]
];

/* id, rótulo no início, rótulo no fim (opcional; sem ele, o mesmo). */
const NIVEIS = [
  ["nao_conhece","Não conhece"],
  ["conhece","Conhece"],
  ["ja_usa","Já usa","Passou a usar"]
];
