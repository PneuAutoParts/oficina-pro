// FEAT-MKT-001 — fila de pesquisas de satisfação, envio (um por vez, wa.me), tratamento das notas baixas e métricas.
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { telefoneWhatsapp } from "@/lib/compartilhar";
import { linkPesquisa, montarMensagem, type MarketingConfig } from "@/lib/marketing";

export type StatusPesquisa = "pendente" | "enviada" | "respondida" | "descartada";
export interface Pesquisa {
  id: string;
  os_id: string;
  token: string;
  status: StatusPesquisa;
  origem: "automatica" | "manual";
  created_at: string;
  enviada_em: string | null;
  expira_em: string;
  respondida_em: string | null;
  nps: number | null;
  ces: number | null;
  nota_atendimento: number | null;
  nota_prazo: number | null;
  nota_preco: number | null;
  nota_qualidade: number | null;
  comentario: string | null;
  clicou_google_em: string | null;
  tratamento: "aberto" | "contatado" | "resolvido" | null;
  tratamento_obs: string | null;
  ordens_servico: { numero: string; data_conclusao: string | null; veiculos: { placa: string; marca: string | null; modelo: string | null } | null } | null;
  clientes: { nome: string; telefone: string | null; tipo_pessoa?: string | null } | null;
}

const CAMPOS = "id,os_id,token,status,origem,created_at,enviada_em,expira_em,respondida_em,nps,ces,nota_atendimento,nota_prazo,nota_preco,nota_qualidade,comentario,clicou_google_em,tratamento,tratamento_obs,ordens_servico(numero,data_conclusao,veiculos(placa,marca,modelo)),clientes(nome,telefone,tipo_pessoa)";

export type Aba = "pendente" | "enviada" | "respondida" | "tratar";
export function usePesquisas(aba: Aba) {
  return useQuery({
    queryKey: ["pesquisas", aba],
    queryFn: async () => {
      let q = supabase.from("pesquisas_satisfacao").select(CAMPOS).limit(300);
      if (aba === "tratar") q = q.in("tratamento", ["aberto", "contatado"]).order("respondida_em", { ascending: false });
      else if (aba === "respondida") q = q.eq("status", "respondida").order("respondida_em", { ascending: false });
      else if (aba === "enviada") q = q.eq("status", "enviada").order("enviada_em", { ascending: false });
      else q = q.eq("status", "pendente").order("created_at", { ascending: true });
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as Pesquisa[];
    },
  });
}

export function useContagemPesquisas() {
  return useQuery({
    queryKey: ["pesquisas", "contagem"],
    queryFn: async () => {
      const base = () => supabase.from("pesquisas_satisfacao").select("id", { count: "exact", head: true });
      const conta = async (q: PromiseLike<{ count: number | null }>) => (await q).count ?? 0;
      const [pendente, enviada, tratar] = await Promise.all([
        conta(base().eq("status", "pendente")),
        conta(base().eq("status", "enviada")),
        conta(base().eq("tratamento", "aberto")),
      ]);
      return { pendente, enviada, tratar };
    },
  });
}

export function usePesquisaDaOS(osId: string) {
  return useQuery({
    queryKey: ["pesquisas", "os", osId],
    queryFn: async () => {
      const { data, error } = await supabase.from("pesquisas_satisfacao").select(CAMPOS).eq("os_id", osId).maybeSingle();
      if (error) throw new Error(error.message);
      return (data as unknown as Pesquisa | null) ?? null;
    },
  });
}

export function useInvalidarPesquisas() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["pesquisas"] });
}

/** cria a pesquisa de uma OS pelo botão "Pedir avaliação" (fora do automático) */
export async function criarPesquisaManual(os: { id: string; filial_id: string | null; cliente_id: string | null }) {
  if (!os.filial_id) throw new Error("OS sem filial.");
  const { error } = await supabase.from("pesquisas_satisfacao").insert({ os_id: os.id, filial_id: os.filial_id, cliente_id: os.cliente_id, origem: "manual" });
  if (error && error.code !== "23505") throw new Error(error.message);
}

export async function marcarEnviada(p: Pick<Pesquisa, "id" | "status">, usuario: string | null) {
  if (p.status !== "pendente") return;
  const { error } = await supabase.from("pesquisas_satisfacao")
    .update({ status: "enviada", enviada_em: new Date().toISOString(), enviada_por: usuario, expira_em: new Date(Date.now() + 30 * 86400000).toISOString() })
    .eq("id", p.id);
  if (error) throw new Error(error.message);
}

export async function descartar(id: string) {
  const { error } = await supabase.from("pesquisas_satisfacao").update({ status: "descartada" }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function atualizarTratamento(id: string, tratamento: "aberto" | "contatado" | "resolvido", obs: string, usuario: string | null) {
  const { error } = await supabase.from("pesquisas_satisfacao")
    .update({ tratamento, tratamento_obs: obs.trim().slice(0, 1000) || null, tratado_por: usuario, tratado_em: new Date().toISOString() }).eq("id", id);
  if (error) throw new Error(error.message);
}

export interface MetricasPesquisa {
  pendentes: number; enviadas: number; respondidas: number; promotores: number; neutros: number; detratores: number;
  ces_respostas: number; ces_medio: number | null; ces_facil: number; ces_dificil: number;
  aspectos: { atendimento: number | null; prazo: number | null; preco: number | null; qualidade: number | null };
  cliques_google: number; cliques_site: number;
  tratamento: { aberto: number; contatado: number; resolvido: number };
  por_mes: Array<{ mes: string; respostas: number; nps: number; ces: number | null }>;
  por_mecanico: Array<{ nome: string; respostas: number; nps: number; ces: number | null }>;
  por_servico: Array<{ servico: string; respostas: number; nps: number }>;
}
export function useMetricasPesquisa(inicio: string, fim: string) {
  return useQuery({
    queryKey: ["pesquisas", "metricas", inicio, fim],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("pesquisa_metricas", { p_inicio: inicio, p_fim: fim });
      if (error) throw new Error(error.message);
      return data as unknown as MetricasPesquisa;
    },
  });
}

/** abre o WhatsApp com a mensagem da pesquisa pronta (envio um por vez); devolve false se o cliente não tem celular válido */
export function abrirEnvioPesquisa(p: Pesquisa, pesquisa: MarketingConfig["pesquisa"], oficina: string | null | undefined, ddi?: string) {
  const v = p.ordens_servico?.veiculos;
  const texto = montarMensagem(pesquisa.mensagem, {
    nome: p.clientes?.nome, tipo: p.clientes?.tipo_pessoa, saudacao: pesquisa.saudacao, veiculo: [v?.marca, v?.modelo].filter(Boolean).join(" "), placa: v?.placa ?? null,
    os: p.ordens_servico?.numero ?? null, oficina, link: linkPesquisa(p.token),
  });
  const tel = telefoneWhatsapp(p.clientes?.telefone, ddi);
  window.open(`https://wa.me/${tel ?? ""}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
  return !!tel;
}

