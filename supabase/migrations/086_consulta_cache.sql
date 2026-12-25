-- INT-002 (2026-12-25) — consulta de CNPJ grátis (BrasilAPI, reserva CNPJá aberta) pela Edge Function consulta-cnpj.
-- * consulta_cache: resultado público da Receita guardado por 30 dias (CNPJ é dado de empresa, não pessoal),
--   para não repetir a chamada ao serviço gratuito. Só o servidor (service_role) lê e grava.
-- * uso_registrar passa a poder ser chamada pela Edge Function (service_role); continua fechada para a tela.
create table if not exists public.consulta_cache (
  tipo text not null check (tipo in ('cnpj')),
  chave text not null,
  dados jsonb not null,
  fonte text,
  atualizado_em timestamptz not null default now(),
  primary key (tipo, chave)
);
alter table public.consulta_cache enable row level security;
revoke all on public.consulta_cache from anon, authenticated;
grant select, insert, update on public.consulta_cache to service_role;
grant execute on function public.uso_registrar(uuid, uuid, text, text, uuid) to service_role;
