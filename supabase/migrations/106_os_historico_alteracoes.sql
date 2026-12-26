-- FE-009 (parte 1), 2026-12-26 — histórico de alterações da OS (quem mudou o quê, quando e quanto).
-- A tabela os_historico_alteracoes já existia (vazia, sem uso) e qualquer usuário logado podia alterar ou apagar.
-- Agora: o próprio banco registra (gatilhos) ao adicionar/remover/mudar serviço ou peça e ao mudar desconto,
-- cliente, veículo ou km; ninguém altera nem apaga o registro (só leitura para quem vê a OS).
-- Não trava nada e nada novo é obrigatório. Mudança de status continua em os_status_historico (já existia).
set lock_timeout = '5s';

-- 1) histórico vira só leitura para os usuários (grava só pelos gatilhos abaixo, com SECURITY DEFINER)
revoke insert, update, delete, truncate, references, trigger on public.os_historico_alteracoes from authenticated;
revoke all on public.os_historico_alteracoes from anon;
drop policy if exists os_historico_alteracoes_update on public.os_historico_alteracoes;
drop policy if exists os_historico_alteracoes_insert on public.os_historico_alteracoes;
-- apagar um login não pode ser impedido pelo histórico: o registro fica, sem o vínculo (o nome continua gravado)
alter table public.os_historico_alteracoes drop constraint if exists os_historico_alteracoes_usuario_id_fkey;
alter table public.os_historico_alteracoes add constraint os_historico_alteracoes_usuario_id_fkey
  foreign key (usuario_id) references auth.users(id) on delete set null;
-- tipos aceitos: os que a tabela já tinha + ALTERAR_DADOS (cliente, veículo, km)
alter table public.os_historico_alteracoes drop constraint if exists os_historico_alteracoes_tipo_alteracao_check;
alter table public.os_historico_alteracoes add constraint os_historico_alteracoes_tipo_alteracao_check check (tipo_alteracao = any (array[
  'ADICIONAR_SERVICO', 'REMOVER_SERVICO', 'EDITAR_SERVICO', 'ADICIONAR_PECA', 'REMOVER_PECA', 'EDITAR_PECA', 'ALTERAR_STATUS',
  'ALTERAR_VALOR', 'ADICIONAR_COMPLEMENTO', 'INICIAR_TIMER', 'PAUSAR_TIMER', 'CONCLUIR_TIMER', 'ALTERAR_DADOS']));
create index if not exists os_historico_alteracoes_os_idx on public.os_historico_alteracoes (os_id, created_at desc);

-- 2) quem fez: nome da equipe (colaboradores) ou o nome/e-mail do login; sem login = "Sistema"
create or replace function public.os_hist_quem()
returns table (uid uuid, nome text, papel text)
language sql stable security definer set search_path = public as $$
  select auth.uid(),
         coalesce((select c.nome from public.colaboradores c where c.user_id = auth.uid() and c.deleted_at is null limit 1),
                  (select coalesce(u.raw_user_meta_data ->> 'nome', u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1))
                     from auth.users u where u.id = auth.uid()),
                  'Sistema'),
         public.get_user_role()
$$;
revoke all on function public.os_hist_quem() from public, anon, authenticated;

create or replace function public.os_hist_gravar(p_os uuid, p_tipo text, p_desc text, p_ant jsonb, p_novo jsonb, p_v_ant numeric, p_v_novo numeric)
returns void language plpgsql security definer set search_path = public as $$
declare q record; o record;
begin
  select id, filial_id, status, origem into o from public.ordens_servico where id = p_os;
  if not found or coalesce(o.origem, '') = 'historico' then return; end if;
  -- o histórico NUNCA pode impedir mexer na OS: se der qualquer erro aqui, a operação segue sem o registro
  begin
    select * into q from public.os_hist_quem();
    insert into public.os_historico_alteracoes (os_id, filial_id, usuario_id, usuario_nome, usuario_role, tipo_alteracao, descricao,
                                                dados_anterior, dados_novo, valor_anterior, valor_novo, status_os_na_alteracao)
    values (p_os, o.filial_id, q.uid, q.nome, q.papel, p_tipo, left(p_desc, 500), p_ant, p_novo, p_v_ant, p_v_novo, o.status);
  exception when others then
    raise warning 'histórico da OS não gravado: %', sqlerrm;
  end;
end $$;
revoke all on function public.os_hist_gravar(uuid, text, text, jsonb, jsonb, numeric, numeric) from public, anon, authenticated;

-- 3) serviços e peças da OS
create or replace function public.os_hist_itens()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_tipo text := case when tg_table_name = 'os_servicos' then 'SERVICO' else 'PECA' end;
  v_rot  text := case when tg_table_name = 'os_servicos' then 'Serviço' else 'Peça' end;
  v_nome_ant text; v_nome_novo text;
begin
  if tg_op = 'INSERT' then
    v_nome_novo := coalesce(to_jsonb(new) ->> 'nome_servico', to_jsonb(new) ->> 'nome_peca');
    perform public.os_hist_gravar(new.os_id, 'ADICIONAR_' || v_tipo, v_rot || ' adicionado: ' || coalesce(v_nome_novo, '—'),
      null, jsonb_build_object('nome', v_nome_novo, 'quantidade', new.quantidade, 'valor_unitario', new.valor_unitario),
      null, coalesce(new.subtotal, 0));
    return new;
  elsif tg_op = 'DELETE' then
    v_nome_ant := coalesce(to_jsonb(old) ->> 'nome_servico', to_jsonb(old) ->> 'nome_peca');
    perform public.os_hist_gravar(old.os_id, 'REMOVER_' || v_tipo, v_rot || ' removido: ' || coalesce(v_nome_ant, '—'),
      jsonb_build_object('nome', v_nome_ant, 'quantidade', old.quantidade, 'valor_unitario', old.valor_unitario), null,
      coalesce(old.subtotal, 0), null);
    return old;
  else
    -- só o que muda o que é cobrado (cronômetro e status do serviço não entram aqui)
    v_nome_ant := coalesce(to_jsonb(old) ->> 'nome_servico', to_jsonb(old) ->> 'nome_peca');
    v_nome_novo := coalesce(to_jsonb(new) ->> 'nome_servico', to_jsonb(new) ->> 'nome_peca');
    if v_nome_ant is distinct from v_nome_novo or old.quantidade is distinct from new.quantidade
       or old.valor_unitario is distinct from new.valor_unitario or old.subtotal is distinct from new.subtotal then
      perform public.os_hist_gravar(new.os_id, 'EDITAR_' || v_tipo, v_rot || ' alterado: ' || coalesce(v_nome_novo, '—'),
        jsonb_build_object('nome', v_nome_ant, 'quantidade', old.quantidade, 'valor_unitario', old.valor_unitario),
        jsonb_build_object('nome', v_nome_novo, 'quantidade', new.quantidade, 'valor_unitario', new.valor_unitario),
        coalesce(old.subtotal, 0), coalesce(new.subtotal, 0));
    end if;
    return new;
  end if;
end $$;
revoke all on function public.os_hist_itens() from public, anon, authenticated;

drop trigger if exists trg_os_hist_servicos on public.os_servicos;
create trigger trg_os_hist_servicos after insert or update or delete on public.os_servicos
  for each row execute function public.os_hist_itens();
drop trigger if exists trg_os_hist_pecas on public.os_pecas;
create trigger trg_os_hist_pecas after insert or update or delete on public.os_pecas
  for each row execute function public.os_hist_itens();

-- 4) dados da OS que mudam o valor ou de quem é o serviço (status já tem histórico próprio)
create or replace function public.os_hist_cabecalho()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.desconto is distinct from new.desconto then
    perform public.os_hist_gravar(new.id, 'ALTERAR_VALOR', 'Desconto alterado', jsonb_build_object('desconto', old.desconto),
      jsonb_build_object('desconto', new.desconto), coalesce(old.desconto, 0), coalesce(new.desconto, 0));
  end if;
  if old.cliente_id is distinct from new.cliente_id then
    perform public.os_hist_gravar(new.id, 'ALTERAR_DADOS', 'Cliente trocado',
      jsonb_build_object('cliente', (select nome from public.clientes where id = old.cliente_id)),
      jsonb_build_object('cliente', (select nome from public.clientes where id = new.cliente_id)), null, null);
  end if;
  if old.veiculo_id is distinct from new.veiculo_id then
    perform public.os_hist_gravar(new.id, 'ALTERAR_DADOS', 'Veículo trocado',
      jsonb_build_object('placa', (select placa from public.veiculos where id = old.veiculo_id)),
      jsonb_build_object('placa', (select placa from public.veiculos where id = new.veiculo_id)), null, null);
  end if;
  if old.km_entrada is distinct from new.km_entrada and old.km_entrada is not null then
    perform public.os_hist_gravar(new.id, 'ALTERAR_DADOS', 'Km de entrada alterado', jsonb_build_object('km', old.km_entrada),
      jsonb_build_object('km', new.km_entrada), null, null);
  end if;
  return new;
end $$;
revoke all on function public.os_hist_cabecalho() from public, anon, authenticated;

drop trigger if exists trg_os_hist_cabecalho on public.ordens_servico;
create trigger trg_os_hist_cabecalho after update of desconto, cliente_id, veiculo_id, km_entrada on public.ordens_servico
  for each row execute function public.os_hist_cabecalho();
