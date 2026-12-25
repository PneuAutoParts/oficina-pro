// Consulta de OS — busca e filtros combinados.
// FEAT-OS-BUSCA-001: a busca roda no banco (RPC buscar_os, migration 032). A versão anterior juntava IDs no
// navegador e mandava na URL: com o volume real a requisição falhava (URL longa) ou cortava em 1.000 itens.
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { OSRow, OSStatus } from "./useOrdens";

export type TipoItem = "todos" | "servicos" | "produtos";
export type CampoData = "abertura" | "conclusao";

export interface FiltrosOS {
  /** nº da OS (inclui nº antigo), placa, marca/modelo do veículo — até 5 palavras */
  q?: string | undefined;
  de?: string | undefined; // YYYY-MM-DD
  ate?: string | undefined;
  campo?: CampoData | undefined;
  /** produto/serviço executado (nome ou código do item) — até 5 palavras no mesmo item */
  produto?: string | undefined;
  tipo?: TipoItem | undefined;
  /** tipo de serviço executado: categoria do catálogo de serviços */
  catServico?: string | undefined;
  /** tipo de produto usado: grupo (pecas.categoria) ou área da peça */
  grupo?: string | undefined;
  area?: string | undefined;
  status?: OSStatus | undefined;
  cliente?: string | undefined;
  page?: number | undefined;
  /** FEAT-LISTAS-001: status CADASTRADOS (ids de os_status_config, separados por vírgula) */
  sts?: string | undefined;
  /** faixa do total da OS */
  tmin?: string | undefined;
  tmax?: string | undefined;
  /** ordenação por coluna */
  ord?: CampoOrdemOS | undefined;
  dir?: "asc" | "desc" | undefined;
}

export type CampoOrdemOS = "numero" | "abertura" | "status" | "total";
const COLUNA_ORDEM: Record<CampoOrdemOS, string> = { numero: "numero", abertura: "data_abertura", status: "status", total: "total_geral" };

/** status cadastrado → condição: o padrão da fase também cobre as OS sem etapa escolhida (status_config_id nulo) */
export function condicaoStatus(cfgs: Array<{ id: string; fase: string; padrao: boolean }>): string | null {
  if (!cfgs.length) return null;
  return cfgs.map((c) => c.padrao ? `and(status.eq.${c.fase},or(status_config_id.is.null,status_config_id.eq.${c.id}))` : `status_config_id.eq.${c.id}`).join(",");
}

export const PAGE_SIZE = 20;
const OS_SELECT = "*, clientes(id,nome,telefone), veiculos(id,placa,marca,modelo,is_diesel_leve,tipo_veiculo)";

export function useOrdensBusca(f: FiltrosOS, statusCfg: Array<{ id: string; fase: string; padrao: boolean }> = []) {
  const page = f.page ?? 0;
  return useQuery({
    queryKey: ["ordens-busca", f, statusCfg.map((c) => c.id).join(",")],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const args: Record<string, string> = {};
      const put = (k: string, v: string | undefined) => { if (v && v.trim()) args[k] = v.trim(); };
      put("p_texto", f.q);
      put("p_de", f.de);
      put("p_ate", f.ate);
      if (f.campo === "conclusao") args["p_campo"] = "fechamento";
      put("p_item", f.produto);
      if (f.tipo && f.tipo !== "todos") args["p_tipo"] = f.tipo;
      put("p_categoria_servico", f.catServico);
      put("p_grupo_peca", f.grupo);
      put("p_area_peca", f.area);
      put("p_status", f.status);
      put("p_cliente", f.cliente);

      let q = supabase.rpc("buscar_os", args as never, { count: "exact" }).select(OS_SELECT);
      const cond = condicaoStatus(statusCfg);
      if (cond) q = q.or(cond);
      if (f.tmin && Number.isFinite(Number(f.tmin))) q = q.gte("total_geral", Number(f.tmin));
      if (f.tmax && Number.isFinite(Number(f.tmax))) q = q.lte("total_geral", Number(f.tmax));
      if (f.ord) q = q.order(COLUNA_ORDEM[f.ord], { ascending: f.dir !== "desc", nullsFirst: false });
      const { data, error, count } = await q.range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as unknown as OSRow[], total: count ?? 0 };
    },
  });
}
