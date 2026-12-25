-- COBRANCA-001 (2026-12-25): oficina isenta de cobrança (a própria oficina do dono da plataforma e a de demonstração).
-- Isenta continua com o plano e as telas normais; só não recebe fatura.
alter table public.assinaturas add column if not exists isenta boolean not null default false;
update public.assinaturas set isenta = true where empresa_id in (select id from public.empresas where nome in ('OficinaCalc Pro', 'Oficina Modelo B (teste)'));

create or replace function public.plataforma_definir_isencao(p_empresa uuid, p_isenta boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  update public.assinaturas set isenta = p_isenta, updated_at = now() where empresa_id = p_empresa;
end $$;
revoke all on function public.plataforma_definir_isencao(uuid, boolean) from public, anon;
grant execute on function public.plataforma_definir_isencao(uuid, boolean) to authenticated;

-- geração de faturas: pula as isentas
do $$
declare v text := pg_get_functiondef('public.plataforma_gerar_faturas(date)'::regprocedure);
begin
  assert position('where s.status in (''ativa'', ''atrasada'')' in v) > 0, 'trecho não encontrado';
  execute replace(v, 'where s.status in (''ativa'', ''atrasada'')', 'where s.status in (''ativa'', ''atrasada'') and not s.isenta');
end $$;

-- lista da Plataforma mostra a isenção
do $$
declare v text := pg_get_functiondef('public.plataforma_assinaturas()'::regprocedure);
begin
  assert position('''observacao'', a.observacao,' in v) > 0, 'trecho não encontrado';
  execute replace(v, '''observacao'', a.observacao,', '''observacao'', a.observacao, ''isenta'', coalesce(a.isenta, false),');
end $$;
