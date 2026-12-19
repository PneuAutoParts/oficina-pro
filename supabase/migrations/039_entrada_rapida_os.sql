-- 039_entrada_rapida_os — FEAT-OS-ENTRADA-001 (pedido do dono 2026-12-19):
-- "na hora que o carro chega, buscar a placa e, de forma simples, informar nome do cliente e placa e já ter uma OS
-- aberta; depois ir preenchendo os dados".
-- Só funções novas; nenhuma tabela/coluna alterada.
--
-- proximo_numero_os(): próximo número OS-AAAA-NNNN. SECURITY DEFINER só para enxergar a numeração de todas as filiais
--   (o número é único no banco inteiro); devolve apenas o texto do número. Trava (advisory lock) evita número repetido
--   quando duas pessoas abrem OS ao mesmo tempo.
-- entrada_buscar_placa(placa): veículo + cliente + resumo do histórico + OS em aberto. SECURITY INVOKER (RLS vale).
-- abrir_os_rapida(...): numa transação só, cria (se preciso) cliente e veículo e abre a OS sem itens.
--   SECURITY INVOKER: as regras de RLS de clientes/veiculos/ordens_servico continuam valendo
--   (inserir: super_admin, gerencial, gestor, atendente).

create or replace function public.proximo_numero_os()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_base text := 'OS-' || to_char(now() at time zone 'America/Sao_Paulo', 'YYYY') || '-';
  v_max int;
begin
  perform pg_advisory_xact_lock(hashtext('ordens_servico.numero'));
  select coalesce(max(nullif(regexp_replace(substr(numero, length(v_base) + 1), '\D', '', 'g'), '')::int), 0)
    into v_max
    from public.ordens_servico
   where numero like v_base || '%';
  return v_base || lpad((v_max + 1)::text, 4, '0');
end;
$$;
revoke all on function public.proximo_numero_os() from public, anon;
grant execute on function public.proximo_numero_os() to authenticated;

create or replace function public.entrada_buscar_placa(p_placa text)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_placa text := upper(regexp_replace(coalesce(p_placa, ''), '[^A-Za-z0-9]', '', 'g'));
  v_veic record;
  v_cli record;
  v_hist jsonb;
  v_aberta jsonb;
  v_resumo jsonb;
begin
  select id, placa, marca, modelo, ano, ano_modelo, cor, quilometragem, cliente_id, is_diesel_leve
    into v_veic from public.veiculos where placa = v_placa limit 1;
  if not found then
    return jsonb_build_object('placa', v_placa, 'encontrado', false);
  end if;

  select id, nome, telefone, telefone2, cpf_cnpj into v_cli from public.clientes where id = v_veic.cliente_id;

  select jsonb_build_object(
           'total_os', count(*),
           'total_gasto', coalesce(round(sum(total_geral)::numeric, 2), 0),
           'primeira_visita', min(data_abertura),
           'ultima_visita', max(data_abertura),
           'maior_km', max(km_entrada))
    into v_resumo
    from public.ordens_servico
   where veiculo_id = v_veic.id and status <> 'cancelada';

  select coalesce(jsonb_agg(h order by h->>'data_abertura' desc), '[]'::jsonb) into v_hist from (
    select jsonb_build_object(
             'id', o.id, 'numero', o.numero, 'data_abertura', o.data_abertura, 'status', o.status,
             'km_entrada', o.km_entrada, 'total_geral', o.total_geral,
             'servicos', (select string_agg(s.nome_servico, ' · ' order by s.ordem nulls last, s.created_at)
                            from (select nome_servico, ordem, created_at from public.os_servicos
                                   where os_id = o.id order by ordem nulls last, created_at limit 4) s)) h
      from public.ordens_servico o
     where o.veiculo_id = v_veic.id and o.status <> 'cancelada'
     order by o.data_abertura desc
     limit 5) x;

  select jsonb_build_object('id', id, 'numero', numero, 'status', status, 'data_abertura', data_abertura)
    into v_aberta
    from public.ordens_servico
   where veiculo_id = v_veic.id and status not in ('faturada', 'cancelada')
   order by data_abertura desc
   limit 1;

  return jsonb_build_object(
    'placa', v_placa, 'encontrado', true,
    'veiculo', to_jsonb(v_veic),
    'cliente', case when v_cli.id is null then null else to_jsonb(v_cli) end,
    'resumo', v_resumo,
    'historico', v_hist,
    'os_aberta', v_aberta);
end;
$$;
revoke all on function public.entrada_buscar_placa(text) from public, anon;
grant execute on function public.entrada_buscar_placa(text) to authenticated;

create or replace function public.abrir_os_rapida(
  p_placa text,
  p_cliente_id uuid default null,
  p_cliente_nome text default null,
  p_cliente_telefone text default null,
  p_km integer default null,
  p_reclamacao text default null,
  p_prioridade text default 'normal',
  p_data_prevista timestamptz default null,
  p_marca text default null,
  p_modelo text default null,
  p_ano integer default null,
  p_permitir_duplicada boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_placa text := upper(regexp_replace(coalesce(p_placa, ''), '[^A-Za-z0-9]', '', 'g'));
  v_role text := public.get_user_role();
  v_veic record;
  v_veic_id uuid;
  v_cliente_id uuid;
  v_cliente_novo boolean := false;
  v_veiculo_novo boolean := false;
  v_aberta text;
  v_os_id uuid;
  v_numero text;
begin
  if v_role is null or v_role not in ('super_admin', 'gerencial', 'gestor', 'atendente') then
    raise exception 'Seu perfil não pode abrir OS.' using errcode = '42501';
  end if;
  if v_placa !~ '^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$' then
    raise exception 'Placa inválida: use ABC1D23 (Mercosul) ou ABC1234.' using errcode = '22023';
  end if;
  if p_km is not null and (p_km < 0 or p_km > 3000000) then
    raise exception 'Quilometragem inválida.' using errcode = '22023';
  end if;
  if coalesce(p_prioridade, 'normal') not in ('baixa', 'normal', 'urgente') then
    raise exception 'Prioridade inválida.' using errcode = '22023';
  end if;

  select id, cliente_id, quilometragem into v_veic from public.veiculos where placa = v_placa limit 1;
  v_veic_id := v_veic.id;
  v_cliente_id := v_veic.cliente_id;

  -- cliente: o do veículo; senão o escolhido; senão cria com nome e telefone
  if v_cliente_id is null then
    if p_cliente_id is not null then
      v_cliente_id := p_cliente_id;
    elsif nullif(btrim(coalesce(p_cliente_nome, '')), '') is not null then
      insert into public.clientes (nome, telefone, origem)
      values (upper(btrim(p_cliente_nome)), nullif(btrim(coalesce(p_cliente_telefone, '')), ''), 'entrada_rapida')
      returning id into v_cliente_id;
      v_cliente_novo := true;
    else
      raise exception 'Informe o cliente (escolha um cadastrado ou digite o nome).' using errcode = '22023';
    end if;
  end if;

  if v_veic_id is null then
    insert into public.veiculos (placa, cliente_id, marca, modelo, ano, quilometragem, origem)
    values (v_placa, v_cliente_id, nullif(btrim(coalesce(p_marca, '')), ''), nullif(btrim(coalesce(p_modelo, '')), ''),
            p_ano, coalesce(p_km, 0), 'entrada_rapida')
    returning id into v_veic_id;
    v_veiculo_novo := true;
  elsif v_veic.cliente_id is null then
    update public.veiculos set cliente_id = v_cliente_id, updated_at = now() where id = v_veic_id;
  end if;

  if not p_permitir_duplicada then
    select numero into v_aberta from public.ordens_servico
     where veiculo_id = v_veic_id and status not in ('faturada', 'cancelada')
     order by data_abertura desc limit 1;
    if v_aberta is not null then
      raise exception 'OS_ABERTA:%', v_aberta using errcode = 'P0001',
        hint = 'Este veículo já tem uma OS em andamento.';
    end if;
  end if;

  v_numero := public.proximo_numero_os();
  insert into public.ordens_servico (numero, cliente_id, veiculo_id, created_by, status, km_entrada, observacoes,
                                     prioridade, data_prevista)
  values (v_numero, v_cliente_id, v_veic_id, auth.uid(), 'aberta', p_km, nullif(btrim(coalesce(p_reclamacao, '')), ''),
          coalesce(p_prioridade, 'normal'), p_data_prevista)
  returning id into v_os_id;

  if p_km is not null then
    update public.veiculos set quilometragem = p_km, updated_at = now()
     where id = v_veic_id and (quilometragem is null or quilometragem < p_km);
  end if;

  return jsonb_build_object('os_id', v_os_id, 'numero', v_numero, 'cliente_id', v_cliente_id, 'veiculo_id', v_veic_id,
                            'cliente_novo', v_cliente_novo, 'veiculo_novo', v_veiculo_novo);
exception
  when unique_violation then
    if sqlerrm like '%veiculos_placa_key%' then
      raise exception 'Esta placa já está cadastrada em outra filial.' using errcode = '23505';
    end if;
    raise;
end;
$$;
revoke all on function public.abrir_os_rapida(text, uuid, text, text, integer, text, text, timestamptz, text, text, integer, boolean) from public, anon;
grant execute on function public.abrir_os_rapida(text, uuid, text, text, integer, text, text, timestamptz, text, text, integer, boolean) to authenticated;
