-- AJUDA-002 (2026-12-27) — camada 2 da ajuda: botão "Perguntar à IA" (Edge Function ajuda-ia).
-- A IA recebe SÓ os artigos da base de ajuda encontrados para a pergunta (nada de dados da oficina) e responde com
-- o passo a passo e o atalho para a tela. Começa DESLIGADA: o administrador da plataforma cola a chave da Anthropic,
-- escolhe o modelo, o plano mínimo e os limites. A chave fica no cofre (Vault); só o servidor lê.
-- Só acrescenta: colunas em plataforma_config, tabela de uso e funções novas.
set lock_timeout = '5s';

alter table public.plataforma_config
  add column if not exists ia_ligada boolean not null default false,
  add column if not exists ia_modelo text not null default 'claude-opus-5-6',
  add column if not exists ia_plano_minimo text not null default 'completo',
  add column if not exists ia_limite_dia_usuario int not null default 20,
  add column if not exists ia_limite_mes_empresa int not null default 300,
  add column if not exists ia_chave_em timestamptz;
alter table public.plataforma_config drop constraint if exists plataforma_config_ia_modelo_check;
alter table public.plataforma_config add constraint plataforma_config_ia_modelo_check
  check (ia_modelo in ('claude-opus-5-6', 'claude-sonnet-5-6', 'claude-haiku-5-5'));
alter table public.plataforma_config drop constraint if exists plataforma_config_ia_plano_check;
alter table public.plataforma_config add constraint plataforma_config_ia_plano_check
  check (ia_plano_minimo in ('oficina', 'gestao', 'fiscal', 'completo'));
alter table public.plataforma_config drop constraint if exists plataforma_config_ia_limites_check;
alter table public.plataforma_config add constraint plataforma_config_ia_limites_check
  check (ia_limite_dia_usuario between 1 and 500 and ia_limite_mes_empresa between 1 and 100000);

-- registro de cada pergunta (para limite, custo e para melhorar a base)
create table if not exists public.ajuda_ia_uso (
  id uuid primary key default gen_random_uuid(),
  empresa_id uuid references public.empresas(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  pergunta text,
  rota text,
  artigos text[],
  modelo text,
  status text not null check (status in ('ok', 'recusada', 'erro', 'limite', 'sem_base')),
  tokens_entrada int, tokens_saida int, tokens_cache int,
  custo_usd numeric(10,5),
  created_at timestamptz not null default now()
);
create index if not exists ajuda_ia_uso_user_idx on public.ajuda_ia_uso (user_id, created_at desc);
create index if not exists ajuda_ia_uso_empresa_idx on public.ajuda_ia_uso (empresa_id, created_at desc);
alter table public.ajuda_ia_uso enable row level security;
revoke all on public.ajuda_ia_uso from anon, authenticated;
grant select on public.ajuda_ia_uso to authenticated;
drop policy if exists ajuda_ia_uso_select on public.ajuda_ia_uso;
create policy ajuda_ia_uso_select on public.ajuda_ia_uso for select to authenticated using (public.sou_admin_plataforma());

-- chave da Anthropic no cofre: só o servidor (service_role) grava e lê
create or replace function public.ia_salvar_chave(p_chave text) returns void
language plpgsql security definer set search_path = public, vault as $$
declare v_id uuid;
begin
  if length(coalesce(p_chave, '')) < 20 or length(p_chave) > 300 or p_chave ~ '\s' then raise exception 'Chave inválida.'; end if;
  select id into v_id from vault.secrets where name = 'ajuda_ia_anthropic_key';
  if v_id is null then perform vault.create_secret(p_chave, 'ajuda_ia_anthropic_key', 'AJUDA-002 chave da API da Anthropic');
  else perform vault.update_secret(v_id, p_chave); end if;
  update public.plataforma_config set ia_chave_em = now(), updated_at = now() where id;
end $$;
create or replace function public.ia_ler_chave() returns text
language sql stable security definer set search_path = public, vault as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'ajuda_ia_anthropic_key'
$$;
create or replace function public.ia_remover_chave() returns void
language plpgsql security definer set search_path = public, vault as $$
begin
  delete from vault.secrets where name = 'ajuda_ia_anthropic_key';
  update public.plataforma_config set ia_chave_em = null, ia_ligada = false, updated_at = now() where id;
end $$;
revoke all on function public.ia_salvar_chave(text), public.ia_ler_chave(), public.ia_remover_chave() from public, anon, authenticated;
grant execute on function public.ia_salvar_chave(text), public.ia_ler_chave(), public.ia_remover_chave() to service_role;

-- o usuário logado pode usar a IA agora? (ligada + chave + empresa ativa + plano) e quantas perguntas restam hoje
create or replace function public.ajuda_ia_status() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c record; v_emp uuid := public.get_user_empresa(); v_hoje int; v_mes int; v_ok boolean;
begin
  select * into c from public.plataforma_config where id;
  v_ok := coalesce(c.ia_ligada, false) and c.ia_chave_em is not null and v_emp is not null and public.plano_permite(c.ia_plano_minimo);
  if not v_ok then return jsonb_build_object('ligada', false); end if;
  select count(*) into v_hoje from public.ajuda_ia_uso where user_id = auth.uid() and status in ('ok', 'recusada') and created_at > date_trunc('day', now());
  select count(*) into v_mes from public.ajuda_ia_uso where empresa_id = v_emp and status in ('ok', 'recusada') and created_at > date_trunc('month', now());
  return jsonb_build_object('ligada', true, 'modelo', c.ia_modelo,
    'restantes_hoje', greatest(c.ia_limite_dia_usuario - v_hoje, 0), 'restantes_mes_empresa', greatest(c.ia_limite_mes_empresa - v_mes, 0));
end $$;
revoke all on function public.ajuda_ia_status() from public, anon;
grant execute on function public.ajuda_ia_status() to authenticated, service_role;

-- tela da plataforma: ler e salvar a configuração e ver o uso do mês (só o administrador da plataforma)
create or replace function public.plataforma_ia_config() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare c record;
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  select * into c from public.plataforma_config where id;
  return jsonb_build_object('ligada', c.ia_ligada, 'modelo', c.ia_modelo, 'plano_minimo', c.ia_plano_minimo,
    'limite_dia_usuario', c.ia_limite_dia_usuario, 'limite_mes_empresa', c.ia_limite_mes_empresa, 'chave_em', c.ia_chave_em,
    'uso_mes', (select jsonb_build_object('perguntas', count(*) filter (where status in ('ok', 'recusada')),
                  'erros', count(*) filter (where status = 'erro'), 'custo_usd', coalesce(round(sum(custo_usd), 4), 0))
                  from public.ajuda_ia_uso where created_at > date_trunc('month', now())),
    'ultimas', coalesce((select jsonb_agg(jsonb_build_object('quando', u.created_at, 'pergunta', u.pergunta, 'status', u.status, 'oficina', e.nome) order by u.created_at desc)
                  from (select * from public.ajuda_ia_uso order by created_at desc limit 20) u left join public.empresas e on e.id = u.empresa_id), '[]'::jsonb));
end $$;
create or replace function public.plataforma_ia_salvar(p_ligada boolean, p_modelo text, p_plano text, p_limite_dia int, p_limite_mes int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.sou_admin_plataforma() then raise exception 'Acesso negado.'; end if;
  if p_ligada and (select ia_chave_em from public.plataforma_config where id) is null then
    raise exception 'Cole a chave da Anthropic antes de ligar a IA.';
  end if;
  update public.plataforma_config set ia_ligada = coalesce(p_ligada, false), ia_modelo = p_modelo, ia_plano_minimo = p_plano,
         ia_limite_dia_usuario = p_limite_dia, ia_limite_mes_empresa = p_limite_mes, updated_at = now()
   where id;
end $$;
revoke all on function public.plataforma_ia_config(), public.plataforma_ia_salvar(boolean, text, text, int, int) from public, anon;
grant execute on function public.plataforma_ia_config(), public.plataforma_ia_salvar(boolean, text, text, int, int) to authenticated;
