-- FEAT-COM-001 (ajuste, pedido do dono 2026-12-24): cada empresa decide SE usa comissão e DE QUÊ.
--  - ativo: liga/desliga a comissão da empresa (desligada = nada é lançado; os responsáveis da OS continuam
--    servindo para registrar quem executou cada serviço);
--  - usar_mao_obra / usar_pecas / usar_consultor: cada tipo de comissão separado.
-- Começa desligada (cada empresa liga quando quiser). Aditiva: colunas novas com padrão.
alter table public.comissao_regras add column if not exists ativo boolean not null default false;
alter table public.comissao_regras add column if not exists usar_mao_obra boolean not null default true;
alter table public.comissao_regras add column if not exists usar_pecas boolean not null default true;
alter table public.comissao_regras add column if not exists usar_consultor boolean not null default true;

create or replace function public.comissao_gerar(p_os uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  o public.ordens_servico%rowtype; rg public.comissao_regras%rowtype; v_fator numeric := 1; v_comp date; v_n int := 0;
  v_bruto numeric; it record; rp record; v_pct numeric; v_base numeric; v_resp int;
begin
  select * into o from public.ordens_servico where id = p_os;
  if not found or o.status <> 'faturada' or coalesce(o.origem, '') = 'historico' then return 0; end if;
  -- já gerada e ainda válida (pendente, ou paga sem estorno): não gera de novo
  if exists (select 1 from public.comissoes c where c.os_id = p_os and c.estorno_de is null
               and (c.status = 'pendente' or (c.status = 'paga' and not exists (select 1 from public.comissoes e where e.estorno_de = c.id)))) then return 0; end if;
  select * into rg from public.comissao_regras where filial_id = o.filial_id;
  if not found or not rg.ativo then return 0; end if;  -- empresa sem regra ou com a comissão desligada
  v_comp := date_trunc('month', (coalesce(o.data_faturamento, now()) at time zone public.fuso_da_filial(o.filial_id)))::date;
  v_bruto := coalesce(o.total_mao_obra, 0) + coalesce(o.total_pecas, 0);
  if rg.desconto_rateado and v_bruto > 0 then v_fator := greatest(0, v_bruto - coalesce(o.desconto, 0)) / v_bruto; end if;

  -- serviços → mecânicos (rateio); sem responsável escolhido: quem marcou o tempo (se a regra permitir)
  for it in select s.id, s.nome_servico, s.subtotal, s.mecanico_timer_id from public.os_servicos s
             where rg.usar_mao_obra and s.os_id = p_os and coalesce(s.status, '') <> 'cancelado' and coalesce(s.subtotal, 0) > 0 loop
    v_base := round(it.subtotal * v_fator, 2);
    select count(*) into v_resp from public.os_responsaveis r where r.os_id = p_os and r.item_tipo = 'servico' and r.item_id = it.id and r.papel = 'mecanico';
    for rp in
      select r.colaborador_id, r.rateio from public.os_responsaveis r where r.os_id = p_os and r.item_tipo = 'servico' and r.item_id = it.id and r.papel = 'mecanico'
      union all
      select c.id, 100::numeric from public.colaboradores c
       where v_resp = 0 and rg.usar_timer and it.mecanico_timer_id is not null and c.user_id = it.mecanico_timer_id and c.filial_id = o.filial_id and c.ativo and c.deleted_at is null
    loop
      select coalesce(cc.pct_mao_obra, rg.pct_mao_obra) into v_pct from (select 1) x left join public.colaborador_comissao cc on cc.colaborador_id = rp.colaborador_id;
      if v_pct > 0 then
        insert into public.comissoes (filial_id, os_id, colaborador_id, papel, item_tipo, item_id, descricao, base, percentual, rateio, valor, competencia)
        values (o.filial_id, p_os, rp.colaborador_id, 'mecanico', 'servico', it.id, left(it.nome_servico, 200), v_base, v_pct, rp.rateio,
                round(v_base * v_pct / 100 * rp.rateio / 100, 2), v_comp);
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;

  -- peças → quem vendeu (base: venda ou margem; peça sem custo não entra na base "margem")
  for it in select p.id, p.nome_peca, p.subtotal, p.valor_custo, p.quantidade from public.os_pecas p where rg.usar_pecas and p.os_id = p_os and coalesce(p.subtotal, 0) > 0 loop
    v_base := case when rg.base_pecas = 'margem'
                   then case when it.valor_custo is null then null else round(it.subtotal * v_fator - it.valor_custo * it.quantidade, 2) end
                   else round(it.subtotal * v_fator, 2) end;
    continue when v_base is null or v_base <= 0;
    for rp in select r.colaborador_id, r.rateio from public.os_responsaveis r where r.os_id = p_os and r.item_tipo = 'peca' and r.item_id = it.id and r.papel = 'vendedor' loop
      select coalesce(cc.pct_pecas, rg.pct_pecas) into v_pct from (select 1) x left join public.colaborador_comissao cc on cc.colaborador_id = rp.colaborador_id;
      if v_pct > 0 then
        insert into public.comissoes (filial_id, os_id, colaborador_id, papel, item_tipo, item_id, descricao, base, percentual, rateio, valor, competencia)
        values (o.filial_id, p_os, rp.colaborador_id, 'vendedor', 'peca', it.id, left(it.nome_peca, 200), v_base, v_pct, rp.rateio,
                round(v_base * v_pct / 100 * rp.rateio / 100, 2), v_comp);
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;

  -- consultor(es) da OS
  v_base := round(case rg.base_consultor when 'mao_obra' then coalesce(o.total_mao_obra, 0) * v_fator
                                         when 'pecas' then coalesce(o.total_pecas, 0) * v_fator
                                         else v_bruto * v_fator end, 2);
  if rg.usar_consultor and v_base > 0 then
    for rp in select r.colaborador_id, r.rateio from public.os_responsaveis r where r.os_id = p_os and r.item_tipo = 'os' and r.papel = 'consultor' loop
      select coalesce(cc.pct_consultor, rg.pct_consultor) into v_pct from (select 1) x left join public.colaborador_comissao cc on cc.colaborador_id = rp.colaborador_id;
      if v_pct > 0 then
        insert into public.comissoes (filial_id, os_id, colaborador_id, papel, item_tipo, item_id, descricao, base, percentual, rateio, valor, competencia)
        values (o.filial_id, p_os, rp.colaborador_id, 'consultor', 'os', null,
                'Consultor · ' || case rg.base_consultor when 'mao_obra' then 'mão de obra' when 'pecas' then 'peças' else 'total' end || ' da ' || o.numero,
                v_base, v_pct, rp.rateio, round(v_base * v_pct / 100 * rp.rateio / 100, 2), v_comp);
        v_n := v_n + 1;
      end if;
    end loop;
  end if;
  return v_n;
end $$;
revoke all on function public.comissao_gerar(uuid) from public, anon, authenticated;
