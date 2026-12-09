-- 018_entrada_notas — FEAT-NF-001: Entrada de Notas de Autopeças
-- Migration aditiva: cria uma tabela nova; não altera tabelas existentes.
-- Cada nota lançada gera uma conta a pagar vinculada (conta_pagar_id).

create table if not exists public.entrada_notas (
  id              uuid primary key default gen_random_uuid(),
  fornecedor      text not null,
  numero_nf       text not null,
  data_emissao    date,
  data_vencimento date,
  valor_total     numeric(12,2) not null default 0 check (valor_total >= 0),
  status          text not null default 'lancada' check (status in ('lancada', 'cancelada')),
  conta_pagar_id  uuid references public.contas_pagar(id) on delete set null,
  itens           jsonb not null default '[]'::jsonb,
  observacoes     text,
  ativo           boolean not null default true,
  filial_id       uuid references public.filiais(id),
  created_by      uuid default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

comment on table public.entrada_notas is 'FEAT-NF-001: notas/cupons de autopeças lançados; cada nota gera conta a pagar.';
comment on column public.entrada_notas.itens is 'Lista [{descricao, quantidade, valor_unitario}] informada no lançamento.';

-- Evita lançar a mesma NF do mesmo fornecedor duas vezes (só entre notas ativas)
create unique index if not exists entrada_notas_fornecedor_nf_uniq
  on public.entrada_notas (lower(fornecedor), numero_nf)
  where ativo;
create index if not exists entrada_notas_data_emissao_idx on public.entrada_notas (data_emissao desc);
create index if not exists entrada_notas_filial_idx on public.entrada_notas (filial_id);

alter table public.entrada_notas enable row level security;

-- Padrão multi-filial (mesmo de contas_pagar: cp_select / cp_write / cp_update)
create policy en_select on public.entrada_notas for select to authenticated
  using (((filial_id = any (public.get_filiais_permitidas())) or filial_id is null)
         and public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro']));
create policy en_insert on public.entrada_notas for insert to authenticated
  with check (public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro']));
create policy en_update on public.entrada_notas for update to authenticated
  using (public.get_user_role() = any (array['super_admin','gerencial','gestor','financeiro']));

-- TRANSITÓRIO: hoje nenhum usuário tem linha em usuario_perfis (get_user_role() = null).
-- Todas as tabelas ainda têm as policies authenticated_* (true); repetimos aqui sem DELETE
-- (soft delete via ativo=false). Remover junto com as demais ao concluir INF-001.
create policy authenticated_select_entrada_notas on public.entrada_notas for select to authenticated using (true);
create policy authenticated_insert_entrada_notas on public.entrada_notas for insert to authenticated with check (true);
create policy authenticated_update_entrada_notas on public.entrada_notas for update to authenticated using (true);
