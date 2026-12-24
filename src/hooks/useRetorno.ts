// FEAT-MKT-002 — ações de retorno: regras por empresa, candidatos (quem contatar agora), envio um por vez e resultados.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { TipoRetorno } from "@/lib/marketing";

export interface RegraRetorno {
  id: string; tipo: TipoRetorno; nome: string; servico_id: string | null; servico_ids: string[] | null; grupo_id: string | null; km_intervalo: number | null; publico: "pf" | "pj" | null; dias: number; dias_max: number | null; meta_template: unknown; repetir_dias: number; mensagem: string; ativo: boolean;
  catalogo_servicos?: { nome: string } | null;
}
export interface Candidato {
  cliente_id: string; cliente: string; tipo_pessoa: string | null; telefone: string | null; veiculo_id: string | null; placa: string | null;
  veiculo: string | null; referencia_id: string | null; referencia_em: string | null; detalhe: string | null; valor: number | null; dias: number;
  /** só em regra por km: ritmo do veículo, km estimado hoje e km rodado desde o serviço (ritmo × dias) */
  km_ritmo_mes: number | null; km_estimado: number | null; km_rodados: number | null;
}
export interface ResultadoRetorno { regra_id: string; regra: string; tipo: TipoRetorno; enviados: number; descartados: number; voltaram: number; receita: number }

export function useRegrasRetorno() {
  return useQuery({
    queryKey: ["retorno", "regras"],
    queryFn: async () => {
      const { data, error } = await supabase.from("marketing_regras").select("id,tipo,nome,servico_id,servico_ids,grupo_id,km_intervalo,publico,dias,dias_max,meta_template,repetir_dias,mensagem,ativo,catalogo_servicos(nome)")
        .is("deleted_at", null).order("created_at");
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as RegraRetorno[];
    },
  });
}

export function useCandidatos(regraId: string | null) {
  return useQuery({
    queryKey: ["retorno", "candidatos", regraId],
    enabled: !!regraId,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("marketing_candidatos", { p_regra: regraId!, p_limite: 500 });
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as Candidato[]).map((c) => ({ ...c, valor: c.valor == null ? null : Number(c.valor) }));
    },
  });
}

/** quantos candidatos cada regra ativa tem agora (para os botões) */
export function useContagemCandidatos(regras: RegraRetorno[]) {
  const ids = regras.filter((r) => r.ativo).map((r) => r.id);
  return useQuery({
    queryKey: ["retorno", "contagem", ids],
    enabled: ids.length > 0,
    queryFn: async () => {
      const out: Record<string, number> = {};
      await Promise.all(ids.map(async (id) => {
        const { data } = await supabase.rpc("marketing_candidatos", { p_regra: id, p_limite: 2000 });
        out[id] = (data as unknown[] | null)?.length ?? 0;
      }));
      return out;
    },
  });
}

export function useResultadosRetorno(inicio: string, fim: string) {
  return useQuery({
    queryKey: ["retorno", "resultados", inicio, fim],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("marketing_resultados_retorno", { p_inicio: inicio, p_fim: fim, p_janela_dias: 60 });
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as ResultadoRetorno[]).map((r) => ({ ...r, enviados: Number(r.enviados), descartados: Number(r.descartados), voltaram: Number(r.voltaram), receita: Number(r.receita) }));
    },
  });
}

export function useInvalidarRetorno() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["retorno"] });
}

export async function registrarEnvio(filialId: string, regraId: string, c: Candidato, acao: "enviado" | "descartado") {
  const { error } = await supabase.from("marketing_envios").insert({
    filial_id: filialId, regra_id: regraId, cliente_id: c.cliente_id, veiculo_id: c.veiculo_id, referencia_id: c.referencia_id, acao,
  });
  if (error) throw new Error(error.message);
}

export async function salvarRegra(filialId: string, r: Omit<RegraRetorno, "id" | "catalogo_servicos"> & { id?: string }) {
  const ids = r.tipo === "servico" ? (r.servico_ids?.length ? r.servico_ids : r.servico_id ? [r.servico_id] : []) : [];
  const corpo = { tipo: r.tipo, nome: r.nome.trim(), servico_id: ids[0] ?? null, servico_ids: ids.length ? ids : null, grupo_id: r.tipo === "servico" ? (r.grupo_id ?? null) : null, km_intervalo: r.tipo === "servico" ? (r.km_intervalo || null) : null, publico: r.tipo === "novo" || r.tipo === "inativo" ? (r.publico ?? null) : null, dias_max: r.tipo === "novo" && r.dias_max && r.dias_max > r.dias ? r.dias_max : null, meta_template: (r.meta_template ?? null) as never, dias: r.dias, repetir_dias: r.repetir_dias, mensagem: r.mensagem.trim(), ativo: r.ativo };
  const q = r.id ? supabase.from("marketing_regras").update(corpo).eq("id", r.id) : supabase.from("marketing_regras").insert({ ...corpo, filial_id: filialId });
  const { error } = await q;
  if (error) throw new Error(error.message);
}

export async function removerRegra(id: string) {
  const { error } = await supabase.from("marketing_regras").update({ deleted_at: new Date().toISOString(), ativo: false }).eq("id", id);
  if (error) throw new Error(error.message);
}
