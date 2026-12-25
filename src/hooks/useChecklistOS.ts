// FEAT-OS-CHECKLIST-001 — leitura e gravação do checklist de entrada da OS (tabela os_checklists, bucket os-checklist).
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import { lerChecklistModelo, lerFotos, lerRespostas, type ChecklistModelo, type ChecklistRespostas, type Foto } from "@/lib/checklist";

export const BUCKET_CHECKLIST = "os-checklist";

export interface ChecklistOS {
  id: string;
  os_id: string;
  modelo: ChecklistModelo;
  respostas: ChecklistRespostas;
  fotos: Foto[];
  ciencia_nome: string | null;
  ciencia_assinatura: string | null;
  ciencia_em: string | null;
  concluido: boolean;
  concluido_em: string | null;
  updated_at: string;
}

const CAMPOS = "id,os_id,modelo,respostas,fotos,ciencia_nome,ciencia_assinatura,ciencia_em,concluido,concluido_em,updated_at";

function ler(row: Record<string, unknown>): ChecklistOS {
  return {
    id: row["id"] as string,
    os_id: row["os_id"] as string,
    modelo: lerChecklistModelo(row["modelo"]),
    respostas: lerRespostas(row["respostas"]),
    fotos: lerFotos(row["fotos"]),
    ciencia_nome: (row["ciencia_nome"] as string | null) ?? null,
    ciencia_assinatura: (row["ciencia_assinatura"] as string | null) ?? null,
    ciencia_em: (row["ciencia_em"] as string | null) ?? null,
    concluido: !!row["concluido"],
    concluido_em: (row["concluido_em"] as string | null) ?? null,
    updated_at: row["updated_at"] as string,
  };
}

export function useChecklistOS(osId: string) {
  return useQuery({
    queryKey: ["os-checklist", osId],
    queryFn: async (): Promise<ChecklistOS | null> => {
      const { data, error } = await supabase.from("os_checklists").select(CAMPOS)
        .eq("os_id", osId).eq("tipo", "entrada").is("deleted_at", null).maybeSingle();
      if (error) throw new Error(error.message);
      return data ? ler(data as Record<string, unknown>) : null;
    },
  });
}

export function useInvalidarChecklist() {
  const qc = useQueryClient();
  return (osId: string) => qc.invalidateQueries({ queryKey: ["os-checklist", osId] });
}

export interface DadosSalvarChecklist {
  modelo: ChecklistModelo;
  respostas: ChecklistRespostas;
  fotos: Foto[];
  ciencia_nome: string | null;
  ciencia_assinatura: string | null;
  concluir: boolean;
}

/** cria ou atualiza o checklist de entrada da OS (o modelo fica congelado na primeira gravação) */
export async function salvarChecklist(osId: string, existente: ChecklistOS | null, d: DadosSalvarChecklist): Promise<ChecklistOS> {
  const base = {
    respostas: d.respostas as never,
    fotos: d.fotos as never,
    ciencia_nome: d.ciencia_nome?.trim() || null,
    ciencia_assinatura: d.ciencia_assinatura,
    ciencia_em: d.concluir ? (existente?.ciencia_em ?? new Date().toISOString()) : null,
    concluido: d.concluir,
  };
  const q = existente
    ? supabase.from("os_checklists").update(base).eq("id", existente.id).select(CAMPOS).single()
    : supabase.from("os_checklists").insert({ ...base, os_id: osId, tipo: "entrada", modelo: d.modelo } as never).select(CAMPOS).single(); // filial_id: preenchido pelo banco (trg_set_filial_id)
  const { data, error } = await q;
  if (error) {
    if (error.code === "23505") throw new Error("Esta OS já tem checklist de entrada (aberto em outra tela). Recarregue a página.");
    throw new Error(error.message);
  }
  return ler(data as Record<string, unknown>);
}

/** reduz a foto no aparelho (lado maior 1600 px, JPEG 0,8) antes de enviar */
export async function reduzirFoto(arquivo: File): Promise<Blob> {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await new Promise<HTMLImageElement>((ok, erro) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => erro(new Error("Arquivo não é uma imagem válida."));
      i.src = url;
    });
    const MAX = 1600;
    const esc = Math.min(1, MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * esc);
    c.height = Math.round(img.naturalHeight * esc);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok, erro) => c.toBlob((b) => (b ? ok(b) : erro(new Error("Não foi possível processar a foto."))), "image/jpeg", 0.8));
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function enviarFoto(osId: string, arquivo: File, legenda: string): Promise<Foto> {
  const blob = await reduzirFoto(arquivo);
  const path = `${osId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage.from(BUCKET_CHECKLIST).upload(path, blob, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error(`Falha ao enviar a foto: ${error.message}`);
  return { path, legenda: legenda.slice(0, 60), enviada_em: new Date().toISOString() };
}

/** links temporários (1 h) para mostrar as fotos do bucket privado */
export function useFotosUrls(fotos: Foto[]) {
  const paths = fotos.map((f) => f.path);
  return useQuery({
    queryKey: ["os-checklist-fotos", paths],
    enabled: paths.length > 0,
    staleTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET_CHECKLIST).createSignedUrls(paths, 3600);
      if (error) throw new Error(error.message);
      const m: Record<string, string> = {};
      for (const r of data ?? []) if (r.path && r.signedUrl) m[r.path] = r.signedUrl;
      return m;
    },
  });
}
