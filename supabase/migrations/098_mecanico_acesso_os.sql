-- OS-ACESSO-001 (2026-12-25) — o que o mecânico enxerga passa a ser configuração da empresa, sem limitar a operação.
-- Pedido do dono: tem oficina que não escala mecânico por carro (põe 1, 2, 3 no mesmo veículo).
--   config_oficina.mecanico_ve_todas_os (padrão true): o mecânico vê todas as OS da oficina.
--   false: vê só as OS em que está escalado — mecânico principal da OS, OU mecânico de algum serviço
--          (responsáveis/comissão), OU quem marcou tempo em algum serviço.
-- os_acesso_info(): quando alguém não pode abrir uma OS, explica o porquê e quem está executando (mesma filial).
alter table public.config_oficina add column if not exists mecanico_ve_todas_os boolean not null default true;

create or replace function public.mecanico_pode_ver_os(p_os uuid, p_filial uuid, p_mecanico uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select c.mecanico_ve_todas_os from config_oficina c where c.filial_id = p_filial limit 1), true)
      or p_mecanico = auth.uid()
      or exists (select 1 from os_responsaveis r join colaboradores cb on cb.id = r.colaborador_id
                 where r.os_id = p_os and r.papel = 'mecanico' and cb.user_id = auth.uid())
      or exists (select 1 from os_servicos s where s.os_id = p_os and s.mecanico_timer_id = auth.uid())
$$;
revoke all on function public.mecanico_pode_ver_os(uuid, uuid, uuid) from public, anon;
grant execute on function public.mecanico_pode_ver_os(uuid, uuid, uuid) to authenticated;

drop policy if exists os_select on public.ordens_servico;
create policy os_select on public.ordens_servico for select
  using ((filial_id = any (get_filiais_permitidas()))
     and ((get_user_role() <> 'mecanico') or public.mecanico_pode_ver_os(id, filial_id, mecanico_id)));

create or replace function public.os_acesso_info(p_os uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v record; v_mec text[]; v_ve_todas boolean;
begin
  select o.id, o.numero, o.status, o.filial_id, o.mecanico_id, v2.placa into v
    from ordens_servico o left join veiculos v2 on v2.id = o.veiculo_id where o.id = p_os;
  if not found or not (v.filial_id = any (get_filiais_permitidas())) then
    return jsonb_build_object('existe', false);
  end if;
  select coalesce(c.mecanico_ve_todas_os, true) into v_ve_todas from config_oficina c where c.filial_id = v.filial_id limit 1;
  select array_agg(distinct n) into v_mec from (
    select cb.nome n from os_responsaveis r join colaboradores cb on cb.id = r.colaborador_id where r.os_id = p_os and r.papel = 'mecanico'
    union select cb.nome from colaboradores cb where cb.user_id = v.mecanico_id and cb.filial_id = v.filial_id
    union select cb.nome from os_servicos s join colaboradores cb on cb.user_id = s.mecanico_timer_id and cb.filial_id = v.filial_id where s.os_id = p_os
  ) x where n is not null;
  return jsonb_build_object('existe', true, 'numero', v.numero, 'status', v.status, 'placa', v.placa,
    'mecanicos', coalesce(to_jsonb(v_mec), '[]'::jsonb), 'papel', get_user_role(), 'mecanico_ve_todas', coalesce(v_ve_todas, true));
end $$;
revoke all on function public.os_acesso_info(uuid) from public, anon;
grant execute on function public.os_acesso_info(uuid) to authenticated;
