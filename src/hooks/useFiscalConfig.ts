// F9 — configuração fiscal da empresa (CNPJ, UF, ambiente e dados públicos do certificado A1)
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

export interface Fiscal { filial_id: string; cnpj: string | null; uf: string | null; ambiente: "homologacao" | "producao"; cert_titular: string | null; cert_cnpj: string | null; cert_emissor: string | null; cert_valido_de: string | null; cert_valido_ate: string | null; cert_enviado_em: string | null }

export function useFiscalConfig() {
  const { perfil } = useAuth();
  const filial = (perfil as { filial_id?: string | null } | null)?.filial_id ?? null;
  return useQuery({
    queryKey: ["fiscal_config", filial], enabled: !!filial,
    queryFn: async () => {
      const { data, error } = await supabase.from("fiscal_config").select("*").eq("filial_id", filial!).maybeSingle();
      if (error) throw new Error(error.message);
      return (data as unknown as Fiscal | null) ?? null;
    },
  });
}
