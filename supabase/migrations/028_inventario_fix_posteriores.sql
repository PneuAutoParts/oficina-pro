-- 028_inventario_fix_posteriores — FEAT-EST-004 (correção achada no teste ponta a ponta)
-- Bug: o filtro "not (referencia_tipo = 'inventario' and referencia_id = <inv>)" virava NULL para
-- movimentos sem referência (ex.: ajuste manual) e eles não eram contados como "depois do início".
-- Correção: referencia_id is distinct from <inv>. Redefine as duas funções que usam o filtro.
-- (O arquivo 027 já está com a versão corrigida, para quem recriar o banco do zero.)

-- movimentos de kardex posteriores ao snapshot, por item (para o gestor decidir o ajuste)
create or replace function public.inventario_movimentos_posteriores(p_id uuid)
returns table (item_id uuid, peca_id uuid, qtd_movimentos bigint, soma_delta numeric, saldo_atual integer)
language sql stable security invoker set search_path = public as $$
  select t.id, t.peca_id,
         count(m.id),
         coalesce(sum(m.quantidade_delta), 0),
         p.quantidade_estoque
    from inventario_itens t
    join inventarios i on i.id = t.inventario_id
    join pecas p on p.id = t.peca_id
    left join estoque_movimentacoes m
           on m.peca_id = t.peca_id and m.created_at > i.created_at
          and m.referencia_id is distinct from i.id
   where t.inventario_id = p_id
   group by t.id, t.peca_id, p.quantidade_estoque;
$$;

-- aprova e finaliza: aplica os ajustes aprovados numa única transação
-- p_itens: [{ "item_id": uuid, "aprovado": bool, "motivo": text, "modo": "diferenca"|"contado" }]
create or replace function public.inventario_finalizar(p_id uuid, p_itens jsonb default '[]'::jsonb)
returns table (ajustados int, sem_divergencia int, nao_contados int, nao_aprovados int)
language plpgsql security invoker set search_path = public as $$
declare
  v_inv   record;
  v_it    record;
  v_dec   jsonb;
  v_mov   public.estoque_movimentacoes;
  v_post  bigint;
  v_modo  text;
  v_aj int := 0; v_ok int := 0; v_nc int := 0; v_na int := 0;
begin
  if get_user_role() not in ('super_admin','gerencial','gestor') then
    raise exception 'Somente gestor aprova e finaliza o inventário.' using errcode = '42501';
  end if;
  select * into v_inv from inventarios where id = p_id for update;
  if not found then raise exception 'Inventário não encontrado.'; end if;
  if v_inv.status not in ('contando','em_revisao','aberto') then
    raise exception 'Inventário % — não pode ser finalizado.', v_inv.status;
  end if;

  perform set_config('app.inventario_fin', '1', true);
  -- grava as decisões do gestor
  for v_dec in select * from jsonb_array_elements(coalesce(p_itens, '[]'::jsonb)) loop
    update inventario_itens
       set aprovado = coalesce((v_dec ->> 'aprovado')::boolean, false),
           motivo_divergencia = coalesce(nullif(trim(v_dec ->> 'motivo'), ''), motivo_divergencia),
           modo_ajuste = coalesce(nullif(v_dec ->> 'modo', ''), modo_ajuste)
     where id = (v_dec ->> 'item_id')::uuid and inventario_id = p_id;
  end loop;

  for v_it in select * from inventario_itens where inventario_id = p_id order by id loop
    if v_it.quantidade_contada is null then v_nc := v_nc + 1; continue; end if;

    select count(*) into v_post from estoque_movimentacoes m
     where m.peca_id = v_it.peca_id and m.created_at > v_inv.created_at
       and m.referencia_id is distinct from p_id;

    -- sem divergência e sem movimento posterior: nada a ajustar
    if v_it.divergencia = 0 and v_it.saldo_sistema_snapshot is not null and v_post = 0 then
      v_ok := v_ok + 1; continue;
    end if;
    if not v_it.aprovado then v_na := v_na + 1; continue; end if;

    v_modo := v_it.modo_ajuste;
    if v_post > 0 and v_modo is null then
      raise exception 'A peça do item % teve movimentos depois do início do inventário: escolha como ajustar (diferença ou contado).', v_it.id;
    end if;
    v_modo := coalesce(v_modo, 'contado');   -- sem movimentos posteriores os dois modos dão o mesmo resultado

    if v_modo = 'diferenca' then
      if v_it.divergencia = 0 then v_ok := v_ok + 1; continue; end if;
      v_mov := private.estoque_aplicar(v_it.peca_id, v_it.divergencia, 'inventario',
                 coalesce(v_it.motivo_divergencia, 'Inventário: ' || v_inv.nome), 'inventario', p_id);
    else
      if (select quantidade_estoque from pecas where id = v_it.peca_id) is not distinct from v_it.quantidade_contada::int then
        v_ok := v_ok + 1; continue;
      end if;
      v_mov := private.estoque_aplicar(v_it.peca_id, null, 'inventario',
                 coalesce(v_it.motivo_divergencia, 'Inventário: ' || v_inv.nome), 'inventario', p_id, v_it.quantidade_contada);
    end if;
    update inventario_itens set estoque_mov_id = v_mov.id, modo_ajuste = v_modo where id = v_it.id;
    v_aj := v_aj + 1;
  end loop;

  update inventarios set status = 'finalizado', finalizado_em = now(), finalizado_por = auth.uid() where id = p_id;
  perform set_config('app.inventario_fin', '0', true);
  return query select v_aj, v_ok, v_nc, v_na;
end $$;
