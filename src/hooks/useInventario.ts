// FEAT-EST-004 — inventário (tabelas inventarios / inventario_itens, RPCs da migration 027).
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { fetchAll } from "@/lib/fetchAll";

export type InventarioStatus = "aberto" | "contando" | "em_revisao" | "finalizado" | "cancelado";
export type InventarioEscopo = "todas" | "categoria" | "localizacao" | "lista";

export const STATUS_INVENTARIO_LABEL: Record<InventarioStatus, string> = {
  aberto: "Aberto",
  contando: "Contando",
  em_revisao: "Em revisão",
  finalizado: "Finalizado",
  cancelado: "Cancelado",
};
export const ESCOPO_LABEL: Record<InventarioEscopo, string> = {
  todas: "Todas as peças ativas",
  categoria: "Categoria",
  localizacao: "Localização",
  lista: "Lista de peças",
};

export interface Inventario {
  id: string;
  nome: string;
  escopo: InventarioEscopo;
  escopo_valor: string | null;
  contagem_cega: boolean;
  status: InventarioStatus;
  created_at: string;
  revisao_em: string | null;
  finalizado_em: string | null;
  cancelado_em: string | null;
  inventario_itens?: Array<{ count: number }>;
}

export interface InventarioItem {
  id: string;
  inventario_id: string;
  peca_id: string;
  saldo_sistema_snapshot: number | null;
  valor_custo_snapshot: number | null;
  quantidade_contada: number | null;
  contado_em: string | null;
  divergencia: number | null;
  motivo_divergencia: string | null;
  aprovado: boolean;
  modo_ajuste: "diferenca" | "contado" | null;
  recontagens: number;
  estoque_mov_id: string | null;
  pecas: { codigo: string | null; nome: string; localizacao: string | null; categoria: string | null; fornecedor: string | null } | null;
}

export interface MovPosterior {
  item_id: string;
  peca_id: string;
  qtd_movimentos: number;
  soma_delta: number;
  saldo_atual: number | null;
}

const msg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function useInventarios() {
  return useQuery({
    queryKey: ["inventarios"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("inventarios")
        .select("*, inventario_itens(count)")
        .order("created_at", { ascending: false })
        .limit(100);
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as Inventario[];
    },
  });
}

export function useInventario(id: string) {
  return useQuery({
    queryKey: ["inventario", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("inventarios").select("*").eq("id", id).single();
      if (error) throw new Error(error.message);
      return data as unknown as Inventario;
    },
  });
}

export function useInventarioItens(id: string) {
  return useQuery({
    queryKey: ["inventario-itens", id],
    queryFn: async () => {
      const rows = await fetchAll((de, ate) =>
        supabase
          .from("inventario_itens")
          .select("*, pecas(codigo,nome,localizacao,categoria,fornecedor)")
          .eq("inventario_id", id)
          .order("id")
          .range(de, ate),
      );
      return rows as unknown as InventarioItem[];
    },
  });
}

export function useMovimentosPosteriores(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ["inventario-posteriores", id],
    enabled,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("inventario_movimentos_posteriores", { p_id: id });
      if (error) throw new Error(error.message);
      return (data ?? []) as unknown as MovPosterior[];
    },
  });
}

export function useCriarInventario() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { nome: string; escopo: InventarioEscopo; valor?: string | undefined; cega: boolean; pecas?: string[] | undefined }) => {
      const args: { p_nome: string; p_escopo: string; p_contagem_cega: boolean; p_escopo_valor?: string; p_pecas?: string[] } =
        { p_nome: p.nome, p_escopo: p.escopo, p_contagem_cega: p.cega };
      if (p.valor) args.p_escopo_valor = p.valor;
      if (p.pecas?.length) args.p_pecas = p.pecas;
      const { data, error } = await supabase.rpc("inventario_criar", args);
      if (error) throw new Error(error.message);
      return data as unknown as string;
    },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["inventarios"] }); },
    onError: (e) => toast.error(msg(e)),
  });
}

export function useContarItem(inventarioId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { itemId: string; quantidade: number | null }) => {
      const { data, error } = await supabase.rpc("inventario_contar", {
        p_item_id: p.itemId,
        p_quantidade: p.quantidade as number, // null = desfazer contagem
      });
      if (error) throw new Error(error.message);
      return data as unknown as InventarioItem;
    },
    onSuccess: (item) => {
      // atualiza a linha no cache sem recarregar a lista inteira (contagem rápida no celular)
      qc.setQueryData<InventarioItem[]>(["inventario-itens", inventarioId], (old) =>
        old?.map((i) => (i.id === item.id ? { ...i, ...item, pecas: i.pecas } : i)));
      qc.invalidateQueries({ queryKey: ["inventario", inventarioId] });
    },
    onError: (e) => toast.error(msg(e)),
  });
}

export function useStatusInventario(inventarioId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (status: "contando" | "em_revisao" | "cancelado") => {
      const { error } = await supabase.rpc("inventario_status", { p_id: inventarioId, p_status: status });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["inventario", inventarioId] }),
        qc.invalidateQueries({ queryKey: ["inventarios"] }),
      ]);
    },
    onError: (e) => toast.error(msg(e)),
  });
}

export function useRecontar(inventarioId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (itemId: string) => {
      const { error } = await supabase.rpc("inventario_recontar", { p_item_id: itemId });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      toast.success("Item volta para contagem.");
      await qc.invalidateQueries({ queryKey: ["inventario-itens", inventarioId] });
    },
    onError: (e) => toast.error(msg(e)),
  });
}

export function useFinalizarInventario(inventarioId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (itens: Array<{ item_id: string; aprovado: boolean; motivo?: string | undefined; modo?: string | null }>) => {
      const { data, error } = await supabase.rpc("inventario_finalizar", { p_id: inventarioId, p_itens: itens });
      if (error) throw new Error(error.message);
      const r = (data as unknown as Array<{ ajustados: number; sem_divergencia: number; nao_contados: number; nao_aprovados: number }>)[0];
      if (!r) throw new Error("Resposta vazia ao finalizar.");
      return r;
    },
    onSuccess: async (r) => {
      toast.success(`Inventário finalizado: ${r.ajustados} ajuste(s) aplicado(s), ${r.nao_contados} não contado(s) sem alteração.`);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["inventario", inventarioId] }),
        qc.invalidateQueries({ queryKey: ["inventario-itens", inventarioId] }),
        qc.invalidateQueries({ queryKey: ["inventarios"] }),
        qc.invalidateQueries({ queryKey: ["busca-pecas"] }),
      ]);
    },
    onError: (e) => toast.error(msg(e)),
  });
}

/** CSV com ; e BOM (abre direto no Excel em pt-BR). */
export function baixarCSV(nome: string, linhas: Array<Array<string | number | null | undefined>>) {
  const esc = (v: string | number | null | undefined) => {
    const s = v == null ? "" : typeof v === "number" ? String(v).replace(".", ",") : String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const blob = new Blob(["﻿" + linhas.map((l) => l.map(esc).join(";")).join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  a.click();
  URL.revokeObjectURL(url);
}
