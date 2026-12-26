// FEAT-MKT-003 — grupos de serviço (as "variáveis": várias variações do catálogo com um nome só) e a inteligência
// "Serviços que voltam" (de quanto em quanto tempo o mesmo veículo repete cada serviço/grupo). Tudo por empresa/filial.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

export interface GrupoServico { id: string; nome: string; itens: Array<{ servico_id: string; nome: string }> }
export interface LinhaInteligencia {
  chave: string; grupo_id: string | null; servico_id: string | null; nome: string; variacoes: number; execucoes: number; veiculos: number;
  veiculos_repetem: number; pct_repetem: number; p25: number | null; mediana: number | null; p75: number | null; amostras: number;
  vencidos_agora: number; ticket_medio: number; regra_id: string | null; regra_dias: number | null; generico: boolean;
  /** km típico entre uma vez e outra (mediana), quantas repetições com km anotado, e o intervalo em km da regra existente */
  km_mediana: number | null; km_amostras: number; regra_km: number | null;
}
export interface SugestaoGrupo { palavra: string; servicos: Array<{ id: string; nome: string; usos: number }>; usos: number }

/** mínimo de repetições observadas para o sistema sugerir um prazo (abaixo disso, a confiança é baixa) */
export const AMOSTRAS_MIN_SUGESTAO = 30;

export function confianca(amostras: number): { nivel: "alta" | "media" | "baixa"; rotulo: string; cor: string } {
  if (amostras >= AMOSTRAS_MIN_SUGESTAO) return { nivel: "alta", rotulo: "confiança alta", cor: "bg-success-strong/15 text-success-soft" };
  if (amostras >= 10) return { nivel: "media", rotulo: "confiança média", cor: "bg-warning-strong/15 text-warning-soft" };
  return { nivel: "baixa", rotulo: "pouco histórico", cor: "bg-muted text-muted-foreground" };
}

/** prazo sugerido (dias) a partir da mediana, arredondado de 5 em 5; nulo sem histórico suficiente */
export function prazoSugerido(l: Pick<LinhaInteligencia, "mediana" | "amostras">): number | null {
  if (l.mediana == null || l.amostras < AMOSTRAS_MIN_SUGESTAO) return null;
  return Math.max(15, Math.round(Number(l.mediana) / 5) * 5);
}

/** intervalo em km sugerido (mediana arredondada de 500 em 500); nulo sem repetições suficientes com km anotado */
export function kmSugerido(l: Pick<LinhaInteligencia, "km_mediana" | "km_amostras">): number | null {
  if (l.km_mediana == null || l.km_amostras < AMOSTRAS_MIN_SUGESTAO) return null;
  return Math.max(500, Math.round(Number(l.km_mediana) / 500) * 500);
}

/** a regra existente está com prazo muito diferente do que o histórico mostra? (> 25% e > 20 dias) */
export function prazoDesalinhado(l: LinhaInteligencia): number | null {
  const sug = prazoSugerido(l);
  if (sug == null || l.regra_dias == null) return null;
  const dif = Math.abs(l.regra_dias - sug);
  return dif > 20 && dif > sug * 0.25 ? sug : null;
}

export function useGruposServico() {
  return useQuery({
    queryKey: ["servico-grupos", "lista"],
    queryFn: async () => {
      const { data, error } = await supabase.from("servico_grupos")
        .select("id,nome,servico_grupo_itens(servico_id,catalogo_servicos(nome))").is("deleted_at", null).order("nome");
      if (error) throw new Error(error.message);
      type Bruto = { id: string; nome: string; servico_grupo_itens: Array<{ servico_id: string; catalogo_servicos: { nome: string } | null }> };
      return ((data ?? []) as unknown as Bruto[]).map((g) => ({
        id: g.id, nome: g.nome,
        itens: g.servico_grupo_itens.map((i) => ({ servico_id: i.servico_id, nome: i.catalogo_servicos?.nome ?? "?" })).sort((a, b) => a.nome.localeCompare(b.nome)),
      })) as GrupoServico[];
    },
  });
}

export function useInteligencia(meses: number) {
  return useQuery({
    queryKey: ["servico-grupos", "inteligencia", meses],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("servico_inteligencia", { p_meses: meses, p_limite: 60 });
      if (error) throw new Error(error.message);
      const n = (v: unknown) => (v == null ? null : Number(v));
      return ((data ?? []) as unknown as LinhaInteligencia[]).map((l) => ({
        ...l, execucoes: Number(l.execucoes), veiculos: Number(l.veiculos), veiculos_repetem: Number(l.veiculos_repetem),
        pct_repetem: Number(l.pct_repetem ?? 0), p25: n(l.p25), mediana: n(l.mediana), p75: n(l.p75), amostras: Number(l.amostras),
        vencidos_agora: Number(l.vencidos_agora), ticket_medio: Number(l.ticket_medio ?? 0),
        km_mediana: n(l.km_mediana), km_amostras: Number(l.km_amostras ?? 0), regra_km: n(l.regra_km),
      }));
    },
  });
}

export function useSugestoesGrupo(habilitado: boolean) {
  return useQuery({
    queryKey: ["servico-grupos", "sugestoes"],
    enabled: habilitado,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("servico_sugestao_grupos");
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as SugestaoGrupo[]).map((s) => ({ ...s, usos: Number(s.usos) }));
    },
  });
}

export function useIgnorados() {
  return useQuery({
    queryKey: ["servico-grupos", "ignorados"],
    queryFn: async () => {
      const { data, error } = await supabase.from("servico_inteligencia_ignorar").select("servico_id,catalogo_servicos(nome)");
      if (error) throw new Error(error.message);
      return ((data ?? []) as unknown as Array<{ servico_id: string; catalogo_servicos: { nome: string } | null }>)
        .map((i) => ({ servico_id: i.servico_id, nome: i.catalogo_servicos?.nome ?? "?" }));
    },
  });
}

export function useInvalidarGrupos() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: ["servico-grupos"] }), qc.invalidateQueries({ queryKey: ["retorno"] })]);
}

const erro = (e: { message: string; code?: string } | null) => {
  if (!e) return;
  if (e.code === "23505") throw new Error(e.message.includes("nome") ? "Já existe um grupo com esse nome." : "Um dos serviços já está em outro grupo.");
  throw new Error(e.message);
};

/** cria o grupo (ou atualiza nome e itens de um existente); os itens são ajustados pela diferença */
export async function salvarGrupo(filialId: string, g: { id?: string | undefined; nome: string; servicoIds: string[] }, atuais: string[] = []) {
  const nome = g.nome.trim().slice(0, 60);
  if (!nome) throw new Error("Dê um nome ao grupo.");
  if (g.servicoIds.length === 0) throw new Error("Marque ao menos um serviço.");
  let id = g.id;
  if (id) {
    const { error } = await supabase.from("servico_grupos").update({ nome }).eq("id", id); erro(error);
  } else {
    const { data, error } = await supabase.from("servico_grupos").insert({ filial_id: filialId, nome }).select("id").single(); erro(error);
    id = data!.id;
  }
  const sair = atuais.filter((s) => !g.servicoIds.includes(s));
  const entrar = g.servicoIds.filter((s) => !atuais.includes(s));
  if (sair.length) { const { error } = await supabase.from("servico_grupo_itens").delete().eq("grupo_id", id!).in("servico_id", sair); erro(error); }
  if (entrar.length) {
    const { error } = await supabase.from("servico_grupo_itens").insert(entrar.map((s) => ({ grupo_id: id!, filial_id: filialId, servico_id: s })));
    erro(error);
  }
  return id!;
}

/** desativa o grupo (soft delete) e solta os itens, para poderem entrar em outro grupo; regras ligadas a ele voltam a usar a lista própria */
export async function desativarGrupo(id: string) {
  const { error: e1 } = await supabase.from("servico_grupo_itens").delete().eq("grupo_id", id); erro(e1);
  const { error } = await supabase.from("servico_grupos").update({ deleted_at: new Date().toISOString() }).eq("id", id); erro(error);
}

export async function ignorarServico(filialId: string, servicoId: string) {
  const { error } = await supabase.from("servico_inteligencia_ignorar").insert({ filial_id: filialId, servico_id: servicoId }); erro(error);
}
export async function voltarAConsiderar(servicoId: string) {
  const { error } = await supabase.from("servico_inteligencia_ignorar").delete().eq("servico_id", servicoId); erro(error);
}
