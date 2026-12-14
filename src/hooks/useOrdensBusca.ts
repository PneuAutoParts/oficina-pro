import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { OSRow, OSStatus } from "./useOrdens";

export type TipoItem = "todos" | "servicos" | "produtos";
export type CampoData = "abertura" | "conclusao";

export interface FiltrosOS {
  q?: string | undefined;
  de?: string | undefined; // YYYY-MM-DD
  ate?: string | undefined;
  campo?: CampoData | undefined;
  produto?: string | undefined;
  tipo?: TipoItem | undefined;
  status?: OSStatus | undefined;
  cliente?: string | undefined;
  page?: number | undefined;
}

export const PAGE_SIZE = 20;
const OS_SELECT = "*, clientes(id,nome,telefone), veiculos(id,placa,marca,modelo,is_diesel_leve)";
const LIMITE_IDS = 1000;

/** Remove tudo que não é letra/número e passa para maiúsculas: "abc-1d 23" → "ABC1D23". */
export function normalizarPlaca(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** Regex POSIX que acha a placa ignorando hífen/espaço entre os caracteres. */
export function regexPlaca(s: string): string | null {
  const n = normalizarPlaca(s);
  if (n.length < 2) return null;
  return n.split("").join("[^A-Za-z0-9]*");
}

/** Escapa caracteres que quebram o filtro .or() do PostgREST. */
function limpar(s: string): string {
  return s.trim().replace(/[,()*%\\]/g, " ").replace(/\s+/g, " ").trim();
}

const unicos = (ids: (string | null | undefined)[]) =>
  Array.from(new Set(ids.filter((x): x is string => !!x))).slice(0, LIMITE_IDS);

async function idsVeiculos(texto: string): Promise<string[]> {
  const t = limpar(texto);
  const partes = [`modelo.ilike.%${t}%`, `marca.ilike.%${t}%`, `placa.ilike.%${t}%`];
  const rx = regexPlaca(texto);
  if (rx) partes.push(`placa.imatch.${rx}`);
  const { data, error } = await supabase.from("veiculos").select("id").or(partes.join(",")).limit(LIMITE_IDS);
  if (error) throw new Error(error.message);
  return unicos((data ?? []).map((r: { id: string }) => r.id));
}

async function idsClientes(texto: string): Promise<string[]> {
  const t = limpar(texto);
  const partes = [`nome.ilike.%${t}%`, `cpf_cnpj.ilike.%${t}%`];
  const dig = t.replace(/\D/g, "");
  if (dig.length >= 3 && dig !== t) partes.push(`cpf_cnpj.ilike.%${dig}%`);
  const { data, error } = await supabase.from("clientes").select("id").or(partes.join(",")).limit(LIMITE_IDS);
  if (error) throw new Error(error.message);
  return unicos((data ?? []).map((r: { id: string }) => r.id));
}

/** IDs de OS que têm item (serviço e/ou peça) cuja descrição ou código contém o texto. */
async function idsOSPorItem(texto: string | undefined, tipo: TipoItem): Promise<string[]> {
  const t = texto ? limpar(texto) : "";
  const tarefas: Promise<string[]>[] = [];

  if (tipo !== "produtos") {
    tarefas.push((async () => {
      let q = supabase.from("os_servicos").select("os_id").limit(LIMITE_IDS);
      if (t) {
        const { data: cat } = await supabase.from("catalogo_servicos").select("id").ilike("codigo", `%${t}%`).limit(200);
        const catIds = unicos((cat ?? []).map((r: { id: string }) => r.id));
        const partes = [`nome_servico.ilike.%${t}%`];
        if (catIds.length) partes.push(`servico_id.in.(${catIds.join(",")})`);
        q = q.or(partes.join(","));
      }
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []).map((r: { os_id: string }) => r.os_id);
    })());
  }
  if (tipo !== "servicos") {
    tarefas.push((async () => {
      let q = supabase.from("os_pecas").select("os_id").limit(LIMITE_IDS);
      if (t) {
        const { data: pc } = await supabase.from("pecas").select("id").ilike("codigo", `%${t}%`).limit(200);
        const pcIds = unicos((pc ?? []).map((r: { id: string }) => r.id));
        const partes = [`nome_peca.ilike.%${t}%`];
        if (pcIds.length) partes.push(`peca_id.in.(${pcIds.join(",")})`);
        q = q.or(partes.join(","));
      }
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []).map((r: { os_id: string }) => r.os_id);
    })());
  }
  return unicos((await Promise.all(tarefas)).flat());
}

const VAZIO = "00000000-0000-0000-0000-000000000000";

export function useOrdensBusca(f: FiltrosOS) {
  const page = f.page ?? 0;
  return useQuery({
    queryKey: ["ordens-busca", f],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      let q = supabase
        .from("ordens_servico")
        .select(OS_SELECT, { count: "exact" })
        .order("data_abertura", { ascending: false })
        .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);

      const texto = f.q?.trim();
      if (texto) {
        const vIds = await idsVeiculos(texto);
        const partes = [`numero.ilike.%${limpar(texto)}%`];
        if (vIds.length) partes.push(`veiculo_id.in.(${vIds.join(",")})`);
        q = q.or(partes.join(","));
      }
      if (f.cliente?.trim()) {
        const cIds = await idsClientes(f.cliente);
        q = q.in("cliente_id", cIds.length ? cIds : [VAZIO]);
      }
      const tipo = f.tipo ?? "todos";
      if (f.produto?.trim() || tipo !== "todos") {
        const osIds = await idsOSPorItem(f.produto, tipo);
        q = q.in("id", osIds.length ? osIds : [VAZIO]);
      }
      if (f.status) q = q.eq("status", f.status);
      const col = f.campo === "conclusao" ? "data_conclusao" : "data_abertura";
      if (f.de) q = q.gte(col, `${f.de}T00:00:00`);
      if (f.ate) q = q.lte(col, `${f.ate}T23:59:59.999`);

      const { data, error, count } = await q;
      if (error) throw new Error(error.message);
      return { rows: (data ?? []) as unknown as OSRow[], total: count ?? 0 };
    },
  });
}
