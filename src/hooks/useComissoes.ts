// FEAT-COM-001 — comissionamento: colaboradores, regras da empresa, responsáveis da OS (com rateio) e lançamentos.
// A comissão é lançada pelo banco quando a OS é FATURADA e estornada se ela sair de "faturada" (migration 065).
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

export type FuncaoColaborador = "mecanico" | "consultor" | "vendedor" | "gerente" | "outro";
export const FUNCOES: Array<{ id: FuncaoColaborador; nome: string }> = [
  { id: "mecanico", nome: "Mecânico" }, { id: "consultor", nome: "Consultor" }, { id: "vendedor", nome: "Vendedor" },
  { id: "gerente", nome: "Gerente" }, { id: "outro", nome: "Outro" },
];
export interface Colaborador { id: string; nome: string; funcao: FuncaoColaborador; user_id: string | null; ativo: boolean }
export interface RegraComissao {
  /** a empresa usa comissão? (desligada: os responsáveis continuam registrando quem executou) */
  ativo: boolean; usar_mao_obra: boolean; usar_pecas: boolean; usar_consultor: boolean;
  pct_mao_obra: number; pct_pecas: number; pct_consultor: number;
  base_pecas: "venda" | "margem"; base_consultor: "total" | "mao_obra" | "pecas";
  desconto_rateado: boolean; usar_timer: boolean;
}
export const REGRA_PADRAO: RegraComissao = { ativo: false, usar_mao_obra: true, usar_pecas: true, usar_consultor: true, pct_mao_obra: 0, pct_pecas: 0, pct_consultor: 0, base_pecas: "venda", base_consultor: "total", desconto_rateado: true, usar_timer: true };
export type PapelResp = "consultor" | "mecanico" | "vendedor";
export interface Responsavel { id: string; item_tipo: "os" | "servico" | "peca"; item_id: string | null; papel: PapelResp; colaborador_id: string; rateio: number }
export interface Comissao {
  id: string; os_id: string; colaborador_id: string; papel: string; item_tipo: string; descricao: string; base: number; percentual: number;
  rateio: number; valor: number; competencia: string; status: "pendente" | "paga" | "estornada"; paga_em: string | null; estorno_de: string | null;
  created_at: string; ordens_servico?: { numero: string } | null;
}

export function useColaboradores() {
  const { user } = useAuth();
  const q = useQuery({
    queryKey: ["colaboradores"],
    queryFn: async () => {
      const { data, error } = await supabase.from("colaboradores").select("id,nome,funcao,user_id,ativo").is("deleted_at", null).order("nome");
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as Colaborador[];
    },
    staleTime: 60_000,
  });
  const lista = q.data ?? [];
  return { ...q, lista, ativos: lista.filter((c) => c.ativo), eu: lista.find((c) => c.ativo && user?.id && c.user_id === user.id) ?? null };
}

/** regra da filial do usuário (uma por filial) */
export function useRegraComissao() {
  const { perfil } = useAuth();
  const filial = (perfil as { filial_id?: string | null } | null)?.filial_id ?? null;
  return useQuery({
    queryKey: ["comissao_regras", filial],
    enabled: !!filial,
    queryFn: async () => {
      const { data, error } = await supabase.from("comissao_regras").select("*").eq("filial_id", filial!).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? ({ ...REGRA_PADRAO, ...(data as unknown as Partial<RegraComissao>) } as RegraComissao) : null;
    },
  });
}

export function useResponsaveisOS(osId: string) {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["os_responsaveis", osId],
    queryFn: async () => {
      const { data, error } = await supabase.from("os_responsaveis").select("id,item_tipo,item_id,papel,colaborador_id,rateio").eq("os_id", osId);
      if (error) throw new Error(error.message);
      return (data ?? []).map((r) => ({ ...r, rateio: Number(r.rateio) })) as unknown as Responsavel[];
    },
  });
  const recarregar = () => qc.invalidateQueries({ queryKey: ["os_responsaveis", osId] });
  return { ...q, lista: q.data ?? [], recarregar };
}

/** divide 100% igualmente entre n pessoas (o resto vai para o primeiro): 3 → 33,34 / 33,33 / 33,33 */
export function rateioIgual(n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor((100 / n) * 100) / 100;
  const v = Array.from({ length: n }, () => base);
  v[0] = Number((100 - base * (n - 1)).toFixed(2));
  return v;
}

/** grava os responsáveis de um item: apaga os do papel e insere de novo (rateio já calculado) */
export async function salvarResponsaveis(osId: string, item_tipo: "os" | "servico" | "peca", item_id: string | null, papel: PapelResp,
  pessoas: Array<{ colaborador_id: string; rateio: number }>) {
  let del = supabase.from("os_responsaveis").delete().eq("os_id", osId).eq("item_tipo", item_tipo).eq("papel", papel);
  del = item_id ? del.eq("item_id", item_id) : del.is("item_id", null);
  const { error: e1 } = await del;
  if (e1) throw new Error(e1.message);
  if (!pessoas.length) return;
  const { error } = await supabase.from("os_responsaveis").insert(pessoas.map((p) => ({ os_id: osId, item_tipo, item_id, papel, colaborador_id: p.colaborador_id, rateio: p.rateio })) as never);
  if (error) throw new Error(error.message);
}
