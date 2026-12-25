// FEAT-IMP-003 — folha de impressão da OS (só aparece no window.print / "Salvar como PDF").
// Monta os dados do documento a partir da OS e busca o que a tela não carrega (dados completos do cliente/veículo,
// códigos das peças). Layout e campos seguem Configurações > Impressão.
import { useQuery } from "@tanstack/react-query";
import { logoOficina } from "@/lib/logoOficina";
import { DocumentoImpresso } from "@/components/impressao/DocumentoImpresso";
import { lerImpressaoConfig, type DadosDocumento } from "@/lib/impressao";
import { supabase } from "@/lib/supabase";
import type { ConfigOficina } from "@/types/database";
import type { OSPeca, OSRow, OSServico } from "@/hooks/useOrdens";

export function ImpressaoOS({ os, servicos, pecas, oficina }: { os: OSRow; servicos: OSServico[]; pecas: OSPeca[]; oficina: ConfigOficina | null }) {
  const extra = useQuery({
    queryKey: ["os-impressao", os.id, os.cliente_id, os.veiculo_id, pecas.map((p) => p.peca_id).join(",")],
    queryFn: async () => {
      const [c, v, pc] = await Promise.all([
        os.cliente_id ? supabase.from("clientes").select("nome,cpf_cnpj,telefone,email,endereco,numero,bairro,cidade,uf").eq("id", os.cliente_id).maybeSingle() : Promise.resolve({ data: null }),
        os.veiculo_id ? supabase.from("veiculos").select("placa,marca,modelo,ano,cor,chassi,is_diesel_leve,tipo_veiculo,quilometragem").eq("id", os.veiculo_id).maybeSingle() : Promise.resolve({ data: null }),
        pecas.some((p) => p.peca_id) ? supabase.from("pecas").select("id,codigo").in("id", pecas.map((p) => p.peca_id).filter(Boolean) as string[]) : Promise.resolve({ data: [] }),
      ]);
      return {
        cliente: c.data as unknown as { nome: string; cpf_cnpj: string | null; telefone: string | null; email: string | null; endereco: string | null; numero: string | null; bairro: string | null; cidade: string | null; uf: string | null } | null,
        veiculo: v.data as unknown as { placa: string; marca: string | null; modelo: string | null; ano: number | null; cor: string | null; chassi: string | null; is_diesel_leve: boolean | null; quilometragem: number | null } | null,
        codigos: new Map(((pc.data ?? []) as Array<{ id: string; codigo: string }>).map((p) => [p.id, p.codigo])),
      };
    },
  });
  const cfg = lerImpressaoConfig(oficina?.impressao_config);
  const c = extra.data?.cliente;
  const v = extra.data?.veiculo;
  const endereco = c ? [c.endereco && [c.endereco, c.numero].filter(Boolean).join(", "), c.bairro, c.cidade && [c.cidade, c.uf].filter(Boolean).join("/")].filter(Boolean).join(" — ") : null;
  const ativos = servicos.filter((s) => (s.status as string) !== "cancelado");

  const d: DadosDocumento = {
    tipo: "os", numero: os.numero, emissao: new Date().toISOString(),
    abertura: os.data_abertura, previsao: os.data_prevista, conclusao: os.data_conclusao,
    status: os.status, prioridade: os.prioridade ?? null, relato: os.observacoes, observacoes: null,
    oficina: { nome: oficina?.nome_oficina ?? "Oficina", cnpj: oficina?.cnpj ?? null, endereco: oficina?.endereco ?? null, telefone: oficina?.telefone ?? null, email: oficina?.email ?? null, logo: logoOficina(oficina as never) },
    cliente: c ? { nome: c.nome, documento: c.cpf_cnpj, telefone: c.telefone, email: c.email, endereco } : os.clientes ? { nome: os.clientes.nome, telefone: os.clientes.telefone } : null,
    veiculo: v ? { placa: v.placa, marca: v.marca, modelo: v.modelo, ano: v.ano, cor: v.cor, km: os.km_entrada ?? v.quilometragem, chassi: v.chassi, diesel: v.is_diesel_leve, tipo: (v as { tipo_veiculo?: string | null }).tipo_veiculo ?? null }
      : os.veiculos ? { placa: os.veiculos.placa, marca: os.veiculos.marca, modelo: os.veiculos.modelo, km: os.km_entrada ?? null, diesel: os.veiculos.is_diesel_leve, tipo: os.veiculos.tipo_veiculo ?? null } : null,
    servicos: ativos.map((s) => ({ descricao: s.nome_servico, quantidade: Number(s.quantidade ?? 1), unitario: Number(s.valor_unitario ?? 0), subtotal: Number(s.subtotal ?? 0), tempo: s.tempo_estimado })),
    pecas: pecas.map((p) => ({ descricao: p.nome_peca, codigo: p.peca_id ? extra.data?.codigos.get(p.peca_id) ?? null : null, quantidade: Number(p.quantidade ?? 1), unitario: Number(p.valor_unitario ?? 0), subtotal: Number(p.subtotal ?? 0) })),
    totais: { mao_obra: Number(os.total_mao_obra ?? 0), pecas: Number(os.total_pecas ?? 0), desconto: Number(os.desconto ?? 0), total: Number(os.total_geral ?? 0) },
  };
  return (
    <div className="hidden bg-white print:block" data-testid="impressao-os">
      <DocumentoImpresso cfg={cfg} d={d} />
    </div>
  );
}
