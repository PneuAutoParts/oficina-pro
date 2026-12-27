-- AJUDA-001 (2026-12-27) — base de conhecimento, camada 1: os artigos ficam no app (sem banco e sem IA).
-- Aqui só o registro do que falta: busca sem resultado e "isso ajudou?" (sim/não). Serve para saber o que escrever.
-- Gravação só pela função (com limite por usuário); leitura só para o administrador da plataforma.
-- Só acrescenta: tabela e função novas.
set lock_timeout = '5s';

create table if not exists public.ajuda_feedback (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('sem_resultado', 'ajudou', 'nao_ajudou')),
  pergunta text,
  artigo_id text,
  rota text,
  empresa_id uuid references public.empresas(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists ajuda_feedback_created_idx on public.ajuda_feedback (created_at desc);
alter table public.ajuda_feedback enable row level security;
revoke all on public.ajuda_feedback from anon, authenticated;
grant select on public.ajuda_feedback to authenticated;
drop policy if exists ajuda_feedback_select on public.ajuda_feedback;
create policy ajuda_feedback_select on public.ajuda_feedback for select to authenticated using (public.sou_admin_plataforma());

create or replace function public.ajuda_registrar(p_tipo text, p_pergunta text default null, p_artigo text default null, p_rota text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or p_tipo not in ('sem_resultado', 'ajudou', 'nao_ajudou') then return; end if;
  -- no máximo 60 registros por usuário por dia (evita encher a tabela)
  if (select count(*) from public.ajuda_feedback where user_id = auth.uid() and created_at > now() - interval '1 day') >= 60 then return; end if;
  insert into public.ajuda_feedback (tipo, pergunta, artigo_id, rota, empresa_id, user_id)
  values (p_tipo, nullif(left(trim(coalesce(p_pergunta, '')), 300), ''), left(p_artigo, 80), left(p_rota, 200), public.get_user_empresa(), auth.uid());
end $$;
revoke all on function public.ajuda_registrar(text, text, text, text) from public, anon;
grant execute on function public.ajuda_registrar(text, text, text, text) to authenticated;
