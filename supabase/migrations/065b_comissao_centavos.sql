-- FEAT-COM-001 (ajuste): no rateio entre várias pessoas, o arredondamento podia perder centavos
-- (ex.: R$ 13,00 em 3 → 4,33 × 3 = 12,99). Agora o centavo que sobra vai para quem tem a maior parte do rateio,
-- e a soma das partes fica igual à comissão do item. Só quando todos do item têm o mesmo % (com % próprios
-- diferentes, cada um é arredondado separado, como antes).
create or replace function public.comissao_fechar_centavos(p_os uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g record; v_dif numeric;
begin
  for g in
    select x.item_tipo, x.item_id, x.papel, max(x.base) base, max(x.percentual) pct, sum(x.rateio) soma_rateio, sum(x.valor) soma_valor
      from public.comissoes x
     where x.os_id = p_os and x.status = 'pendente' and x.estorno_de is null
     group by x.item_tipo, x.item_id, x.papel
    having count(*) > 1 and count(distinct x.percentual) = 1 and count(distinct x.base) = 1
  loop
    v_dif := round(g.base * g.pct / 100 * g.soma_rateio / 100, 2) - g.soma_valor;
    if v_dif <> 0 then
      update public.comissoes set valor = valor + v_dif
       where id = (select id from public.comissoes y where y.os_id = p_os and y.status = 'pendente' and y.estorno_de is null
                     and y.item_tipo = g.item_tipo and y.item_id is not distinct from g.item_id and y.papel = g.papel
                   order by y.rateio desc, y.created_at, y.id limit 1);
    end if;
  end loop;
end $$;
revoke all on function public.comissao_fechar_centavos(uuid) from public, anon, authenticated;

create or replace function public.comissao_ao_mudar_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'faturada' and coalesce(old.status, '') <> 'faturada' then
    if public.comissao_gerar(new.id) > 0 then perform public.comissao_fechar_centavos(new.id); end if;
  elsif old.status = 'faturada' and new.status <> 'faturada' then
    perform public.comissao_estornar(new.id);
  end if;
  return new;
end $$;
revoke all on function public.comissao_ao_mudar_status() from public, anon, authenticated;
