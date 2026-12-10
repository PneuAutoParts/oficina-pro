/**
 * O PostgREST devolve no máximo 1.000 linhas por requisição. Para listas que
 * precisam vir completas (seletores, relatórios), busca em páginas com .range().
 *
 * Uso: const rows = await fetchAll((de, ate) => supabase.from("x").select("...").order("id").range(de, ate));
 * A consulta deve ter ordenação estável (order) para a paginação ser consistente.
 */
type Pagina<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

export async function fetchAll<T>(
  pagina: (de: number, ate: number) => Pagina<T>,
  tamanho = 1000,
  maxLinhas = 50000,
): Promise<T[]> {
  const out: T[] = [];
  for (let de = 0; de < maxLinhas; de += tamanho) {
    const { data, error } = await pagina(de, de + tamanho - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length < tamanho) break;
  }
  return out;
}
