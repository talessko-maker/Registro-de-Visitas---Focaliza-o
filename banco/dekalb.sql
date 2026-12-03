-- ===================================================================
-- DEKALB — só a parte nova (o mesmo item 2.7 do schema.sql)
--
-- Para quem já rodou o schema.sql antes: cole ESTE arquivo inteiro no
-- SQL Editor do Supabase e clique em Run. Pode rodar mais de uma vez.
-- No fim aparece uma linha "dekalb_ok" com quem vê a Dekalb.
-- ===================================================================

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

-- o site passa a enxergar as tabelas novas na hora
notify pgrst, 'reload schema';

select json_build_object(
  'dekalb_ok', true,
  'dekalb_linhas', (select count(*) from public.dekalb_gd),
  'dekalb_quem_ve', (select coalesce(json_agg(c.nome order by c.nome), '[]'::json)
                     from public.consultores c
                     where c.admin or c.nome in ('Andrei'))
) as conferencia;
