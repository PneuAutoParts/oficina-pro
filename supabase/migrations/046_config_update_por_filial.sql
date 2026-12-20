-- 046_config_update_por_filial — FEAT-IMP-003 / multiempresa (2026-12-20): "cada empresa configure como quiser".
-- A política de UPDATE de config_oficina conferia só o papel (gestão); com mais de uma empresa, um gestor poderia
-- alterar a configuração de outra por chamada direta à API. Passa a exigir também a mesma regra de filial da leitura
-- (config_select: filial permitida ou config sem filial). Sem mudança de dados.
drop policy if exists config_update on public.config_oficina;
create policy config_update on public.config_oficina for update to authenticated
  using (public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor'])
         and (filial_id = any (public.get_filiais_permitidas()) or filial_id is null))
  with check (public.get_user_role() = any (array['super_admin', 'gerencial', 'gestor'])
              and (filial_id = any (public.get_filiais_permitidas()) or filial_id is null));
