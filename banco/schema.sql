-- ===================================================================
-- REGISTRO DE VISITAS — estrutura do banco
--
-- Arquivo único e final. Substitui tudo o que rodou antes: cria o que
-- falta, corrige as regras que ficaram frouxas nos testes, apaga o
-- diagnóstico temporário e limpa as linhas de teste.
--
-- Cole inteiro no SQL Editor e rode. Pode rodar quantas vezes quiser —
-- tudo é "if not exists", "or replace" ou "drop if exists" antes de
-- criar.
--
-- ANTES DE CLICAR EM RUN: não deixe nenhum trecho selecionado no
-- editor. Com texto selecionado, o Supabase roda só a seleção, e é
-- assim que um script "dá Success" sem ter entrado inteiro.
--
-- Projeto: https://iozeyyuftogrpsndkrvj.supabase.co
-- Os dois formulários (Focalização e Terra Forte) gravam nesta mesma
-- tabela; o campo "origem" separa um do outro.
-- ===================================================================


-- ===================================================================
-- 1. A TABELA
-- Uma linha por visita. O que o formulário manda está em
-- enviaRegistro(), no index.html; os nomes aqui são os mesmos.
-- ===================================================================
create table if not exists public.visitas (
  id              uuid primary key,          -- gerado no celular, evita duplicata
  origem          text        not null,      -- 'focalizacao' | 'terra-forte'
  consultor       text        not null,
  produtor        text        not null,
  municipio       text,
  data_visita     date        not null,      -- o dia da visita
  descricao       text,                      -- texto puro, para busca
  descricao_html  text,                      -- com negrito/lista, para o PDF
  acao            text,                      -- o que ficou combinado
  prazo_acao      date,
  fotos           text[]      default '{}',  -- URLs públicas no Storage
  extras          jsonb       default '{}',  -- checklist e áreas
  registrado_em   timestamptz not null,      -- quando o celular fechou o registro
  criado_em       timestamptz default now()  -- quando chegou aqui (a fila offline pode atrasar)
);

create index if not exists visitas_data_idx      on public.visitas (data_visita desc);
create index if not exists visitas_consultor_idx on public.visitas (consultor, data_visita desc);
create index if not exists visitas_produtor_idx  on public.visitas (produtor, data_visita desc);
create index if not exists visitas_origem_idx    on public.visitas (origem);

-- busca em texto, em português
create index if not exists visitas_descricao_idx
  on public.visitas using gin (to_tsvector('portuguese', coalesce(descricao, '')));


-- ===================================================================
-- 2. QUEM PODE O QUÊ
--
-- A chave do site fica visível no HTML — é assim por projeto, ela não
-- é segredo. Quem protege os dados é a regra abaixo: o formulário só
-- INSERE. Sem regra de SELECT, ninguém lê a tabela com essa chave,
-- nem sabendo o endereço. O admin lê logado no painel do Supabase,
-- que não passa por aqui.
--
-- Duas coisas que aprendemos apanhando, e que precisam ficar assim:
--
-- "to public" e não "to anon" — public aqui é "qualquer papel" do
-- Postgres, não "aberto para a internet". Quem chega ao banco continua
-- sendo só quem tem a chave.
--
-- NADA DE UPSERT. O formulário insere direto e trata "já existe" como
-- sucesso (409 na tabela, KeyAlreadyExists no Storage), que é o caso
-- da fila reenviando um registro cuja resposta se perdeu. Upsert — o
-- resolution=ignore-duplicates e o x-upsert — precisa de leitura e de
-- update, que este papel não tem e não deve ter. Era isso, e não a
-- regra, que fazia todo insert cair em "new row violates row-level
-- security policy".
-- ===================================================================
alter table public.visitas enable row level security;

grant insert on public.visitas to anon;

drop policy if exists "formulario insere" on public.visitas;
create policy "formulario insere" on public.visitas
  for insert to public
  with check (origem in ('focalizacao', 'terra-forte'));

-- Leitura: quem entrou com conta lê o que é dela, e só isso.
--
-- ANTES DE RODAR ISTO, desligue o cadastro público em
-- Authentication > Sign In / Providers > Email > "Allow new users to
-- sign up". Com ele ligado, qualquer pessoa cria conta sozinha. Hoje
-- ela não veria nada (item 2.1 abaixo: sem vínculo, sem linhas), mas
-- conta que ninguém pediu é porta que ninguém fecha.
--
-- A regra em si está no item 2.1, porque depende da tabela de vínculo.
drop policy if exists "admin le" on public.visitas;

grant select on public.visitas to authenticated;


-- ===================================================================
-- 2.1 CADA CONSULTOR VÊ O QUE É SEU
--
-- A senha do painel diz QUEM é a pessoa. Ela não diz o que a pessoa
-- pode ver — isso é esta regra, e ela mora aqui no banco de propósito.
-- Separar na tela não separa nada: o navegador é do usuário, e quem
-- tem um token válido chama a API do Supabase direto e recebe o que a
-- regra permitir. Se a regra permite tudo, a tela é enfeite.
--
-- O vínculo é por NOME, e o nome tem que ser igual ao que o formulário
-- grava em visitas.consultor — o mesmo texto que está no CARTEIRA, no
-- index.html. "Daniel Bojarski" com "y" no fim entra no painel e vê
-- uma tela vazia, sem erro nenhum. O item 6 confere isso.
-- ===================================================================
create table if not exists public.consultores (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome    text not null,                    -- igual a visitas.consultor
  admin   boolean not null default false,   -- true = vê todo mundo
  criado_em timestamptz default now()
);

create unique index if not exists consultores_nome_idx
  on public.consultores (nome) where not admin;

-- Ninguém mexe nisto pela chave do site: sem grant de insert/update/
-- delete, o vínculo só se edita aqui no SQL Editor, que roda como
-- service_role e passa por cima da RLS.
alter table public.consultores enable row level security;

grant select on public.consultores to authenticated;

drop policy if exists "cada um ve seu vinculo" on public.consultores;
create policy "cada um ve seu vinculo" on public.consultores
  for select to authenticated
  using (user_id = auth.uid());

-- As duas funções abaixo são "security definer": rodam com os poderes
-- de quem as criou e por isso enxergam a tabela consultores inteira.
-- Sem isso a consulta bateria na RLS logo acima e não acharia nada —
-- a regra da tabela visitas nunca daria true, e ninguém leria nada.
--
-- search_path travado em vazio, com tudo qualificado: uma função
-- security definer com search_path solto é a receita clássica de
-- escalar privilégio no Postgres.
create or replace function public.meu_nome()
  returns text
  language sql
  stable
  security definer
  set search_path = ''
as $func$
  select nome from public.consultores where user_id = auth.uid()
$func$;

create or replace function public.sou_admin()
  returns boolean
  language sql
  stable
  security definer
  set search_path = ''
as $func$
  select coalesce(
    (select admin from public.consultores where user_id = auth.uid()),
    false)
$func$;

revoke execute on function public.meu_nome()  from public, anon;
revoke execute on function public.sou_admin() from public, anon;
grant  execute on function public.meu_nome()  to authenticated;
grant  execute on function public.sou_admin() to authenticated;

-- A regra. Quem não tem vínculo cai no NULL de meu_nome(): a
-- comparação vira NULL, que não é true, e a linha não sai. Falha
-- fechado, que é como tem que falhar.
drop policy if exists "cada um le o seu" on public.visitas;
create policy "cada um le o seu" on public.visitas
  for select to authenticated
  using (public.sou_admin() or consultor = public.meu_nome());


-- ===================================================================
-- 2.2 LIGAR CADA LOGIN AO SEU NOME
--
-- A lista de pessoas NÃO está neste arquivo, de propósito: ela fica em
-- banco/vinculos.sql, que o .gitignore segura fora do repositório.
--
-- Este repositório é público. A regra de acesso pode ser pública sem
-- problema nenhum — ela é forte por ser regra, não por ser secreta.
-- Já a lista de e-mails corporativos, e sobretudo a informação de quem
-- é admin do banco de visitas, é material de phishing pronto.
--
-- Então: a REGRA mora aqui, versionada. As PESSOAS moram lá, só na
-- máquina. Rode este arquivo primeiro, o vinculos.sql depois.
--
-- Sem nenhum vínculo cadastrado, ninguém lê nada — nem quem tem conta.
-- É o padrão certo: quem manda liberar é você, não o cadastro.
-- ===================================================================


-- ===================================================================
-- 2.3 SITUAÇÃO E ÁREA DE CADA PRODUTOR
--
-- Saíram do formulário de visita: são do produtor, não da visita, e
-- se marcam na página produtores.html. Antes cada visita trazia um
-- retrato completo e o estado era "o da última visita"; agora o
-- estado se edita direto, e cada gravação é uma linha nova.
--
-- Só insere, nunca altera. É o histórico de graça — quem marcou o
-- quê e quando — e mantém a regra simples: sem update e sem delete,
-- não há linha alheia para estragar. O estado de hoje é a linha mais
-- recente de cada par consultor + produtor (visão no item 4.5).
--
-- Grava e lê só quem entrou com conta: a chave do site, que está no
-- HTML, não toca nesta tabela. Cada consultor só grava e lê com o
-- próprio nome; o admin, tudo. O alterado_por sai do token, não do
-- que a tela manda, então não dá para gravar em nome de outra conta.
-- ===================================================================
create table if not exists public.situacao_produtor (
  id                    uuid primary key default gen_random_uuid(),
  consultor             text        not null,   -- igual a visitas.consultor
  produtor              text        not null,   -- igual a visitas.produtor
  situacao              jsonb       not null default '{}',  -- ids do ITENS, em carteira.js
  area_manejo_ha        numeric     check (area_manejo_ha >= 0),
  area_experimental_ha  numeric     check (area_experimental_ha >= 0),
  -- set null: apagar a conta de alguém não apaga a situação que ele marcou
  alterado_por          uuid        default auth.uid()
                                    references auth.users(id) on delete set null,
  alterado_em           timestamptz not null default now()
);

create index if not exists situacao_produtor_idx
  on public.situacao_produtor (consultor, produtor, alterado_em desc);

alter table public.situacao_produtor enable row level security;

grant select, insert on public.situacao_produtor to authenticated;

drop policy if exists "consultor grava o seu" on public.situacao_produtor;
create policy "consultor grava o seu" on public.situacao_produtor
  for insert to authenticated
  with check (alterado_por = auth.uid()
              and (public.sou_admin() or consultor = public.meu_nome()));

drop policy if exists "consultor le o seu" on public.situacao_produtor;
create policy "consultor le o seu" on public.situacao_produtor
  for select to authenticated
  using (public.sou_admin() or consultor = public.meu_nome());


-- ===================================================================
-- 2.4 AÇÃO CUMPRIDA OU NÃO
--
-- A ação nasce na visita (visitas.acao e prazo_acao) e se marca como
-- cumprida na página acoes.html. A visita não muda: o consultor não
-- tem update em visitas, e não deve ter — o registro do campo fica
-- como foi feito. A marcação mora aqui, uma linha por clique, no mesmo
-- desenho da 2.3: só insere, e vale a mais recente de cada visita.
-- Desmarcar é uma linha nova com cumprida = false.
--
-- A regra amarra a marcação à visita: só marca quem lê a visita, ou
-- seja, o consultor dela ou o admin (regra "cada um le o seu").
-- ===================================================================
create table if not exists public.acao_cumprida (
  id            uuid        primary key default gen_random_uuid(),
  visita_id     uuid        not null references public.visitas(id) on delete cascade,
  cumprida      boolean     not null,
  alterado_por  uuid        default auth.uid()
                            references auth.users(id) on delete set null,
  alterado_em   timestamptz not null default now()
);

create index if not exists acao_cumprida_idx
  on public.acao_cumprida (visita_id, alterado_em desc);

alter table public.acao_cumprida enable row level security;

grant select, insert on public.acao_cumprida to authenticated;

drop policy if exists "consultor marca a sua" on public.acao_cumprida;
create policy "consultor marca a sua" on public.acao_cumprida
  for insert to authenticated
  with check (alterado_por = auth.uid()
              and exists (select 1 from public.visitas v
                          where v.id = visita_id
                            and (public.sou_admin() or v.consultor = public.meu_nome())));

drop policy if exists "consultor le a sua" on public.acao_cumprida;
create policy "consultor le a sua" on public.acao_cumprida
  for select to authenticated
  using (exists (select 1 from public.visitas v
                 where v.id = visita_id
                   and (public.sou_admin() or v.consultor = public.meu_nome())));


-- ===================================================================
-- 2.5 CORRIGIR A VISITA DEPOIS DE ENVIADA
--
-- O consultor edita o próprio relatório pelo painel, logado. A chave
-- do site continua só inserindo: quem edita é o papel authenticated,
-- e só a linha que ele já lê (o consultor dela, ou o admin).
--
-- A permissão é por COLUNA, não pela tabela: dá para corrigir o texto,
-- a data, a ação e o extras (talhão, relator), mas não trocar o
-- consultor, o produtor, a origem ou o id. Sem isso, um consultor
-- poderia "passar" uma visita para outro nome — e ela sumiria da tela
-- dele e apareceria na do colega.
--
-- Nada se perde: antes de cada alteração, o gatilho guarda a linha
-- inteira como estava em visitas_edicoes. O registro do campo continua
-- recuperável, e fica dito quem mudou e quando.
-- ===================================================================
alter table public.visitas add column if not exists editado_em timestamptz;

create table if not exists public.visitas_edicoes (
  id           uuid        primary key default gen_random_uuid(),
  visita_id    uuid        not null references public.visitas(id) on delete cascade,
  antes        jsonb       not null,   -- a linha inteira, como estava
  editado_por  uuid        default auth.uid()
                           references auth.users(id) on delete set null,
  editado_em   timestamptz not null default now()
);

create index if not exists visitas_edicoes_idx
  on public.visitas_edicoes (visita_id, editado_em desc);

-- Só o gatilho grava aqui (ele é security definer); quem tem conta lê
-- o histórico das visitas que já lê.
alter table public.visitas_edicoes enable row level security;
revoke all on public.visitas_edicoes from anon, authenticated;
grant select on public.visitas_edicoes to authenticated;

drop policy if exists "le a edicao do que le" on public.visitas_edicoes;
create policy "le a edicao do que le" on public.visitas_edicoes
  for select to authenticated
  using (exists (select 1 from public.visitas v
                 where v.id = visita_id
                   and (public.sou_admin() or v.consultor = public.meu_nome())));

-- O Supabase dá update na tabela inteira por padrão. Tira, e devolve
-- só nas colunas que se corrigem. (Revogar na tabela já revoga também
-- o que houvesse por coluna, então rodar de novo dá no mesmo.)
revoke update on public.visitas from anon, authenticated;
grant update (data_visita, descricao, descricao_html, acao, prazo_acao, extras)
  on public.visitas to authenticated;

drop policy if exists "consultor corrige o seu" on public.visitas;
create policy "consultor corrige o seu" on public.visitas
  for update to authenticated
  using      (public.sou_admin() or consultor = public.meu_nome())
  with check (public.sou_admin() or consultor = public.meu_nome());

create or replace function public.guarda_edicao()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $func$
begin
  insert into public.visitas_edicoes (visita_id, antes, editado_por)
  values (old.id, to_jsonb(old), auth.uid());
  new.editado_em := now();
  return new;
end
$func$;

revoke execute on function public.guarda_edicao() from public, anon, authenticated;

drop trigger if exists visitas_guarda_edicao on public.visitas;
create trigger visitas_guarda_edicao
  before update on public.visitas
  for each row execute function public.guarda_edicao();


-- ===================================================================
-- 2.6 EXCLUIR A VISITA
--
-- Quem pode corrigir pode excluir: o consultor da visita, ou o admin.
-- O botão "Excluir" fica no cartão do relatório, no painel.
--
-- Nada se perde: antes de apagar, o gatilho guarda a linha inteira e as
-- correções dela (visitas_edicoes) em visitas_excluidas. Na tabela
-- visitas, as correções e as marcações de "ação cumprida" saem junto
-- (on delete cascade). As fotos continuam no Storage.
--
-- Para devolver uma visita excluída, no SQL Editor (troque o id):
--
--   insert into public.visitas
--   select (jsonb_populate_record(null::public.visitas, x.linha)).*
--   from public.visitas_excluidas x
--   where x.visita_id = '00000000-0000-0000-0000-000000000000'
--   order by x.excluido_em desc
--   limit 1;
--
-- Ela volta como estava na hora da exclusão. As correções antigas
-- ficam só na cópia, na coluna "edicoes".
-- ===================================================================
create table if not exists public.visitas_excluidas (
  id            uuid        primary key default gen_random_uuid(),
  visita_id     uuid        not null,   -- sem FK: a visita não existe mais
  linha         jsonb       not null,   -- a linha inteira, como estava
  edicoes       jsonb,                  -- as correções dela, se houver
  excluido_por  uuid        default auth.uid()
                            references auth.users(id) on delete set null,
  excluido_em   timestamptz not null default now()
);

create index if not exists visitas_excluidas_idx
  on public.visitas_excluidas (visita_id, excluido_em desc);

-- Só o gatilho grava aqui (ele é security definer); só o admin lê.
alter table public.visitas_excluidas enable row level security;
revoke all on public.visitas_excluidas from anon, authenticated;
grant select on public.visitas_excluidas to authenticated;

drop policy if exists "admin le as excluidas" on public.visitas_excluidas;
create policy "admin le as excluidas" on public.visitas_excluidas
  for select to authenticated
  using (public.sou_admin());

-- O Supabase dá delete na tabela para todo mundo por padrão (a regra é
-- que segurava). Tira da chave do site, e deixa só para quem tem conta,
-- com a mesma condição da correção.
revoke delete on public.visitas from anon, authenticated;
grant delete on public.visitas to authenticated;

drop policy if exists "consultor exclui o seu" on public.visitas;
create policy "consultor exclui o seu" on public.visitas
  for delete to authenticated
  using (public.sou_admin() or consultor = public.meu_nome());

create or replace function public.guarda_exclusao()
  returns trigger
  language plpgsql
  security definer
  set search_path = ''
as $func$
begin
  insert into public.visitas_excluidas (visita_id, linha, edicoes, excluido_por)
  values (old.id, to_jsonb(old),
          (select jsonb_agg(to_jsonb(e) order by e.editado_em)
             from public.visitas_edicoes e
            where e.visita_id = old.id),
          auth.uid());
  return old;
end
$func$;

revoke execute on function public.guarda_exclusao() from public, anon, authenticated;

drop trigger if exists visitas_guarda_exclusao on public.visitas;
create trigger visitas_guarda_exclusao
  before delete on public.visitas
  for each row execute function public.guarda_exclusao();


-- ===================================================================
-- 2.7 DEKALB — GERAÇÃO DE DEMANDA (GD)
--
-- A planilha "Controle de GD" do representante da Dekalb, uma linha por
-- produtor: o híbrido Dekalb bonificado ou pago, o concorrente ao lado,
-- população, sacos por hectare, plantio e colheita. Fica na Gestão, na
-- aba "Dekalb".
--
-- Quem vê e quem mexe: o admin e quem está na lista da função
-- vejo_dekalb() abaixo (hoje, o Andrei, que cuida da GD). O Andrei
-- não é gestor: na Gestão ele só enxerga esta aba.
--
-- Enviar a planilha de novo SUBSTITUI os dados daquela safra (função
-- dekalb_substitui). Nada se perde: antes de trocar, a versão anterior
-- inteira fica guardada em dekalb_importacoes, na coluna "antes".
-- Dá para editar linha a linha pelo painel também.
-- ===================================================================
create table if not exists public.dekalb_gd (
  id               uuid        primary key default gen_random_uuid(),
  safra            text        not null default 'V26',
  ordem            integer,                -- a ordem das linhas na planilha
  produtor         text        not null,
  municipio        text,
  consultor        text,
  canal            text,
  promotor         text,
  gd_bonificada    text,                   -- híbrido Dekalb bonificado
  sacos            numeric     check (sacos >= 0),   -- sacos bonificados
  pop_bonificada   numeric,
  sc_bonificada    numeric,                -- sacos por hectare na colheita
  gd_paga          text,                   -- híbrido Dekalb da área comercial
  pop_paga         numeric,
  sc_paga          numeric,
  concorrente      text,
  pop_concorrente  numeric,
  sc_concorrente   numeric,
  plantio          date,
  colheita         date,
  obs              text,
  alterado_por     uuid        default auth.uid()
                               references auth.users(id) on delete set null,
  alterado_em      timestamptz not null default now()
);

create index if not exists dekalb_gd_idx on public.dekalb_gd (safra, ordem);

create table if not exists public.dekalb_importacoes (
  id             uuid        primary key default gen_random_uuid(),
  safra          text        not null,
  arquivo        text,                     -- nome do arquivo enviado
  linhas         integer,                  -- quantos produtores vieram
  antes          jsonb,                    -- os dados que foram substituídos
  importado_por  uuid        default auth.uid()
                             references auth.users(id) on delete set null,
  importado_em   timestamptz not null default now()
);

-- Quem vê a Dekalb: admin, ou o nome na lista. O nome é o mesmo da
-- tabela consultores (banco/vinculos.sql). Mesma blindagem das funções
-- do item 2.1: security definer com search_path travado.
create or replace function public.vejo_dekalb()
  returns boolean
  language sql
  stable
  security definer
  set search_path = ''
as $func$
  select coalesce(
    (select c.admin or c.nome in ('Andrei')
       from public.consultores c where c.user_id = auth.uid()),
    false)
$func$;

revoke execute on function public.vejo_dekalb() from public, anon;
grant  execute on function public.vejo_dekalb() to authenticated;

alter table public.dekalb_gd enable row level security;
revoke all on public.dekalb_gd from anon, authenticated;
grant select, insert, update, delete on public.dekalb_gd to authenticated;

drop policy if exists "dekalb le"     on public.dekalb_gd;
drop policy if exists "dekalb grava"  on public.dekalb_gd;
drop policy if exists "dekalb altera" on public.dekalb_gd;
drop policy if exists "dekalb apaga"  on public.dekalb_gd;
create policy "dekalb le"     on public.dekalb_gd for select to authenticated
  using (public.vejo_dekalb());
create policy "dekalb grava"  on public.dekalb_gd for insert to authenticated
  with check (public.vejo_dekalb());
create policy "dekalb altera" on public.dekalb_gd for update to authenticated
  using (public.vejo_dekalb()) with check (public.vejo_dekalb());
create policy "dekalb apaga"  on public.dekalb_gd for delete to authenticated
  using (public.vejo_dekalb());

-- Só a função grava aqui; quem vê a Dekalb lê o histórico de envios.
alter table public.dekalb_importacoes enable row level security;
revoke all on public.dekalb_importacoes from anon, authenticated;
grant select on public.dekalb_importacoes to authenticated;

drop policy if exists "dekalb le importacoes" on public.dekalb_importacoes;
create policy "dekalb le importacoes" on public.dekalb_importacoes
  for select to authenticated
  using (public.vejo_dekalb());

-- Quem mudou e quando, em toda alteração pelo painel.
create or replace function public.dekalb_carimba()
  returns trigger
  language plpgsql
  set search_path = ''
as $func$
begin
  new.alterado_por := auth.uid();
  new.alterado_em  := now();
  return new;
end
$func$;

drop trigger if exists dekalb_gd_carimba on public.dekalb_gd;
create trigger dekalb_gd_carimba
  before update on public.dekalb_gd
  for each row execute function public.dekalb_carimba();

-- Planilha nova: troca tudo da safra de uma vez (ou nada, se der erro
-- no meio), guardando antes o que havia.
create or replace function public.dekalb_substitui(p_safra text, p_arquivo text, p_linhas jsonb)
  returns integer
  language plpgsql
  security definer
  set search_path = ''
as $func$
declare
  n integer;
begin
  if not public.vejo_dekalb() then
    raise exception 'sem permissão para a Dekalb' using errcode = '42501';
  end if;
  if p_linhas is null or jsonb_typeof(p_linhas) <> 'array' then
    raise exception 'planilha sem linhas';
  end if;

  insert into public.dekalb_importacoes (safra, arquivo, linhas, antes, importado_por)
  values (p_safra, p_arquivo, jsonb_array_length(p_linhas),
          (select coalesce(jsonb_agg(to_jsonb(d) order by d.ordem), '[]'::jsonb)
             from public.dekalb_gd d where d.safra = p_safra),
          auth.uid());

  delete from public.dekalb_gd where safra = p_safra;

  insert into public.dekalb_gd
    (safra, ordem, produtor, municipio, consultor, canal, promotor,
     gd_bonificada, sacos, pop_bonificada, sc_bonificada,
     gd_paga, pop_paga, sc_paga,
     concorrente, pop_concorrente, sc_concorrente,
     plantio, colheita, obs, alterado_por)
  select p_safra, r.ordem, trim(r.produtor), r.municipio, r.consultor, r.canal, r.promotor,
         r.gd_bonificada, r.sacos, r.pop_bonificada, r.sc_bonificada,
         r.gd_paga, r.pop_paga, r.sc_paga,
         r.concorrente, r.pop_concorrente, r.sc_concorrente,
         r.plantio, r.colheita, r.obs, auth.uid()
  from jsonb_populate_recordset(null::public.dekalb_gd, p_linhas) r
  where coalesce(trim(r.produtor), '') <> '';

  get diagnostics n = row_count;
  return n;
end
$func$;

revoke execute on function public.dekalb_substitui(text, text, jsonb) from public, anon;
grant  execute on function public.dekalb_substitui(text, text, jsonb) to authenticated;

-- ===================================================================
-- 3. AS FOTOS
-- Bucket público porque o PDF e o painel montam a URL direta. O caminho
-- carrega o uuid do registro, então não é endereço adivinhável.
-- ===================================================================
insert into storage.buckets (id, name, public)
values ('fotos-visitas', 'fotos-visitas', true)
on conflict (id) do update set public = true;

drop policy if exists "formulario envia foto" on storage.objects;
create policy "formulario envia foto" on storage.objects
  for insert to public
  with check (bucket_id = 'fotos-visitas');

-- Sem regra de update: o upload não usa mais x-upsert. Esta linha
-- remove a regra que existia no desenho antigo.
drop policy if exists "formulario regrava foto" on storage.objects;


-- ===================================================================
-- 4. AS VISÕES — é por aqui que o admin olha
--
-- "security_invoker = on" não é detalhe: sem ele a visão roda com os
-- poderes de quem a criou e FURA a regra do item 2 — a tabela ficaria
-- trancada e a visão aberta ao público.
-- ===================================================================

-- 4.1 A planilha: o extras aberto em colunas de verdade.
--     É esta que o admin exporta para o Excel.
create or replace view public.visitas_planilha
with (security_invoker = on) as
select
  v.data_visita,
  v.consultor,
  v.produtor,
  v.municipio,
  v.origem,
  (v.extras->>'area_manejo_ha')::numeric       as area_manejo_ha,
  (v.extras->>'area_experimental_ha')::numeric as area_experimental_ha,
  (v.extras->'situacao'->>'consultoria_contratada')::boolean   as consultoria_contratada,
  (v.extras->'situacao'->>'visita_yuri')::boolean              as visita_yuri,
  (v.extras->'situacao'->>'visita_guilherme')::boolean         as visita_guilherme,
  (v.extras->'situacao'->>'ja_tem_ap')::boolean                as ja_tem_ap,
  (v.extras->'situacao'->>'ja_tinha_analise_solo')::boolean    as ja_tinha_analise_solo,
  (v.extras->'situacao'->>'regulagem_pulverizador')::boolean   as regulagem_pulverizador,
  (v.extras->'situacao'->>'coleta_analise_solo')::boolean      as coleta_analise_solo,
  (v.extras->'situacao'->>'coleta_analise_nematoide')::boolean as coleta_analise_nematoide,
  v.acao,
  v.prazo_acao,
  coalesce(array_length(v.fotos, 1), 0) as qtd_fotos,
  v.descricao,
  v.registrado_em,
  v.id
from public.visitas v
order by v.data_visita desc, v.registrado_em desc;


-- 4.2 Situação de cada produtor pela ÚLTIMA VISITA — o desenho antigo.
--     As visitas novas não trazem mais situação (item 2.3); esta visão
--     fica para consultar o histórico. O estado de hoje está na 4.5.
--     O checklist é retrato daquela visita, não estado acumulado:
--     "já tem AP" marcado em março e desmarcado em maio não é erro, é
--     o que o consultor viu em cada dia. Por isso pergunta de estado se
--     responde pela ÚLTIMA visita de cada produtor — somar as linhas
--     infla o número sozinho conforme as visitas se repetem.
create or replace view public.situacao_atual
with (security_invoker = on) as
select distinct on (v.produtor)
  v.produtor,
  v.municipio,
  v.consultor,
  v.data_visita as ultima_visita,
  current_date - v.data_visita as dias_desde_a_visita,
  (v.extras->'situacao'->>'consultoria_contratada')::boolean   as consultoria_contratada,
  (v.extras->'situacao'->>'ja_tem_ap')::boolean                as ja_tem_ap,
  (v.extras->'situacao'->>'ja_tinha_analise_solo')::boolean    as ja_tinha_analise_solo,
  (v.extras->'situacao'->>'coleta_analise_solo')::boolean      as coleta_analise_solo,
  (v.extras->'situacao'->>'coleta_analise_nematoide')::boolean as coleta_analise_nematoide
from public.visitas v
order by v.produtor, v.data_visita desc, v.registrado_em desc;


-- 4.3 O que ficou combinado, já venceu e não foi cumprido — lista de
--     cobrança. "Cumprida" é a marcação mais recente da 2.4.
create or replace view public.acoes_pendentes
with (security_invoker = on) as
select
  v.prazo_acao,
  current_date - v.prazo_acao as dias_de_atraso,
  v.consultor,
  v.produtor,
  v.municipio,
  v.acao,
  v.data_visita,
  v.id
from public.visitas v
where coalesce(trim(v.acao), '') <> ''
  and v.prazo_acao is not null
  and v.prazo_acao < current_date
  and not coalesce((select c.cumprida from public.acao_cumprida c
                    where c.visita_id = v.id
                    order by c.alterado_em desc limit 1), false)
order by v.prazo_acao;


-- 4.4 Produtividade por consultor e mês.
--     atraso_medio_do_registro mostra quem preenche na hora e quem
--     preenche uma semana depois.
create or replace view public.visitas_por_mes
with (security_invoker = on) as
select
  date_trunc('month', v.data_visita)::date as mes,
  v.consultor,
  v.origem,
  count(*)                   as visitas,
  count(distinct v.produtor) as produtores_distintos,
  round(avg(v.registrado_em::date - v.data_visita), 1) as atraso_medio_do_registro
from public.visitas v
group by 1, 2, 3
order by 1 desc, 4 desc;


-- 4.5 Situação e área de cada produtor HOJE: a linha mais recente de
--     cada par consultor + produtor, aberta em colunas para o Excel.
--     A página produtores.html calcula o mesmo a partir da tabela.
create or replace view public.produtores_hoje
with (security_invoker = on) as
select distinct on (s.consultor, s.produtor)
  s.consultor,
  s.produtor,
  s.area_manejo_ha,
  s.area_experimental_ha,
  (s.situacao->>'consultoria_contratada')::boolean   as consultoria_contratada,
  (s.situacao->>'visita_yuri')::boolean              as visita_yuri,
  (s.situacao->>'visita_guilherme')::boolean         as visita_guilherme,
  (s.situacao->>'ja_tem_ap')::boolean                as ja_tem_ap,
  (s.situacao->>'ja_tinha_analise_solo')::boolean    as ja_tinha_analise_solo,
  (s.situacao->>'regulagem_pulverizador')::boolean   as regulagem_pulverizador,
  (s.situacao->>'coleta_analise_solo')::boolean      as coleta_analise_solo,
  (s.situacao->>'coleta_analise_nematoide')::boolean as coleta_analise_nematoide,
  s.alterado_em
from public.situacao_produtor s
order by s.consultor, s.produtor, s.alterado_em desc;


-- As visões só podem ser lidas por quem entrou com conta — elas herdam
-- a regra da tabela por causa do security_invoker. Este grant vem aqui
-- no fim porque as visões precisam existir antes.
grant select on public.visitas_planilha, public.situacao_atual,
                public.acoes_pendentes, public.visitas_por_mes,
                public.produtores_hoje
  to authenticated;


-- ===================================================================
-- 5. LIMPEZA DO QUE FOI TESTE
-- ===================================================================

-- a função que usei para descobrir qual papel o site assume
drop function if exists public.quem_sou_eu();

-- as linhas gravadas durante os testes contra o banco
delete from public.visitas
where consultor in ('TESTE', 'TESTE - APAGAR', 'x')
   or produtor  in ('TESTE - APAGAR', 'x')
   or origem = 'invasor';

-- As fotos de teste ficam no Storage e não saem por SQL: apague pelo
-- menu Storage > fotos-visitas (a pasta "teste" e a pasta com a data de
-- hoje). Como ainda não há registro real, dá para esvaziar o bucket.


-- ===================================================================
-- 6. COMO FICOU (é este resultado que aparece na tela)
-- ===================================================================
select json_build_object(
  'linhas_na_tabela', (select count(*) from public.visitas),
  'linhas_de_situacao', (select count(*) from public.situacao_produtor),
  'marcacoes_de_acao', (select count(*) from public.acao_cumprida),
  'edicoes_de_visita', (select count(*) from public.visitas_edicoes),
  'visitas_excluidas', (select count(*) from public.visitas_excluidas),
  'regra_de_excluir', (select count(*) from pg_policy
                        where polrelid = 'public.visitas'::regclass
                          and polname = 'consultor exclui o seu'),
  'dekalb_linhas', (select count(*) from public.dekalb_gd),
  'dekalb_quem_ve', (select coalesce(json_agg(c.nome order by c.nome), '[]'::json)
                     from public.consultores c
                     where c.admin or c.nome in ('Andrei')),

  'rls_ligada', (select relrowsecurity
                 from pg_class where oid = 'public.visitas'::regclass),

  'politicas', (
    select json_agg(json_build_object(
      'onde',     p.polrelid::regclass::text,
      'nome',     p.polname,
      'comando',  case p.polcmd when 'a' then 'insert' when 'w' then 'update'
                                when 'r' then 'select' when 'd' then 'delete'
                                else p.polcmd::text end,
      'papeis',   coalesce((select array_agg(r.rolname::text)
                            from pg_roles r where r.oid = any(p.polroles)),
                           array['public']),
      'condicao', pg_get_expr(p.polwithcheck, p.polrelid)))
    from pg_policy p
    where p.polrelid in ('public.visitas'::regclass, 'storage.objects'::regclass)
      and p.polname like 'formulario%'),

  'visoes', (
    select json_agg(viewname order by viewname)
    from pg_views where schemaname = 'public'),

  'bucket_publico', (select public from storage.buckets where id = 'fotos-visitas'),

  -- Quem já pode entrar e o que cada um alcança
  'vinculos', (
    select json_agg(json_build_object(
      'nome',  c.nome,
      'email', u.email,
      'admin', c.admin,
      'visitas_que_ve', case when c.admin
        then (select count(*) from public.visitas)
        else (select count(*) from public.visitas v where v.consultor = c.nome)
      end) order by c.admin desc, c.nome)
    from public.consultores c join auth.users u on u.id = c.user_id),

  -- O erro que não dá erro: nome gravado nas visitas que não tem
  -- login nenhum ligado a ele. Quem estiver nesta lista não consegue
  -- ver as próprias visitas.
  'consultores_sem_login', (
    select coalesce(json_agg(x.consultor order by x.consultor), '[]'::json)
    from (select distinct v.consultor from public.visitas v
          where not exists (select 1 from public.consultores c
                            where c.nome = v.consultor)) x),

  -- O contrário: login ligado a um nome que nunca apareceu em visita
  -- nenhuma. Costuma ser erro de digitação no item 2.2.
  'login_sem_visita', (
    select coalesce(json_agg(c.nome order by c.nome), '[]'::json)
    from public.consultores c
    where not c.admin
      and not exists (select 1 from public.visitas v where v.consultor = c.nome))
) as conferencia;
