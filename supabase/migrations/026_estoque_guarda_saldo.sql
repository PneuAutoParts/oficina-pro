-- 026_estoque_guarda_saldo — FEAT-EST-003
-- Bloqueia alteração direta de pecas.quantidade_estoque por usuários do app (authenticated/anon).
-- O saldo passa a mudar só pelas funções que gravam o kardex (migration 025), que ligam a flag
-- de transação app.estoque_mov. Migrations/scripts de serviço (postgres/service_role) não são afetados.
-- Aplicada separada da 025 para não quebrar a versão anterior do front durante o deploy.

create or replace function public.pecas_guarda_saldo()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.quantidade_estoque is distinct from old.quantidade_estoque
     and current_user in ('authenticated', 'anon')
     and coalesce(current_setting('app.estoque_mov', true), '') <> '1' then
    raise exception 'O saldo só pode ser alterado por Ajustar estoque, OS, entrada de nota ou inventário (kardex).'
      using errcode = '42501';
  end if;
  return new;
end $$;
drop trigger if exists trg_pecas_guarda_saldo on public.pecas;
create trigger trg_pecas_guarda_saldo before update of quantidade_estoque on public.pecas
  for each row execute function public.pecas_guarda_saldo();

