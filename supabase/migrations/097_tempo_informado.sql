-- TEMPO-002 (2026-12-25) — "Quanto tempo levou?": um toque grava o tempo real de um serviço concluído sem tempo.
-- Opcional: nada depende disso para encerrar a OS ou cobrar. Só grava tempo_real/tempo_real_origem,
-- e só quando o serviço está concluído e ainda sem tempo (não sobrescreve cronômetro nem outro toque).
create or replace function public.informar_tempo_servico(p_servico uuid, p_horas numeric)
returns boolean language plpgsql security invoker set search_path = public as $$
begin
  if p_horas is null or p_horas < 0.05 or p_horas > 24 then raise exception 'Tempo inválido'; end if;
  update os_servicos set tempo_real = round(p_horas, 2), tempo_real_origem = 'informado'
   where id = p_servico and status = 'concluido' and coalesce(tempo_real, 0) < 0.05;
  return found;
end $$;
revoke all on function public.informar_tempo_servico(uuid, numeric) from public, anon;
grant execute on function public.informar_tempo_servico(uuid, numeric) to authenticated;
