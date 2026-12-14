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
}

export const PAGE_SIZE = 20;
const OS_SELECT = "*, clientes(id,nome,telefone), veiculos(id,placa,marca,modelo,is_diesel_leve)";

export function useOrdensBusca(f: FiltrosOS) {
  const page = f.page ?? 0;
  return useQuery({
    queryKey: ["ordens-busca", f],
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

      const { data, error, count } = await supabase
        .rpc("buscar_os", args as never, { count: "exact" })
        .select(OS_SELECT)
        .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as unknown as OSRow[], total: count ?? 0 };
    },
  });
}
