export type UUID = string;
export type Timestamp = string;

export type TipoVeiculo = "diesel_leve" | "linha_leve";
export type StatusOS =
  | "aberta"
  | "em_execucao"
  | "aguardando_peca"
  | "concluida"
  | "faturada"
  | "cancelada";
export type StatusOrcamento = "rascunho" | "enviado" | "aprovado" | "recusado" | "expirado";
export type StatusConta = "pendente" | "pago" | "atrasado" | "cancelado";
export type TipoMovimentacao = "entrada" | "saida";
export type UserRole = "admin" | "gestor" | "mecanico" | "atendente";

export interface ConfigOficina {
  id: UUID;
  nome_fantasia: string;
  razao_social: string | null;
  cnpj: string | null;
  telefone: string | null;
  email: string | null;
  endereco: string | null;
  horas_produtivas_mes: number;
  custo_fixo_mensal: number;
  qtd_mecanicos: number;
  margem_lucro_desejada: number;
  markup_pecas: number;
  custo_hora_tecnica: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Cliente {
  id: UUID;
  nome: string;
  tipo_pessoa: "pf" | "pj";
  documento: string | null;
  telefone: string | null;
  email: string | null;
  endereco: string | null;
  cidade: string | null;
  uf: string | null;
  observacoes: string | null;
  ativo: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Veiculo {
  id: UUID;
  cliente_id: UUID;
  placa: string;
  marca: string | null;
  modelo: string | null;
  ano: number | null;
  cor: string | null;
  chassi: string | null;
  km_atual: number | null;
  tipo: TipoVeiculo;
  motor: string | null;
  observacoes: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CatalogoServico {
  id: UUID;
  codigo: string | null;
  descricao: string;
  categoria: string | null;
  tempo_padrao_horas: number;
  valor_sugerido: number;
  tipo_veiculo: TipoVeiculo | "ambos";
  ativo: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Peca {
  id: UUID;
  codigo: string | null;
  descricao: string;
  fabricante: string | null;
  custo: number;
  preco_venda: number;
  estoque_atual: number;
  estoque_minimo: number;
  unidade: string;
  localizacao: string | null;
  ativo: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Orcamento {
  id: UUID;
  numero: number;
  cliente_id: UUID;
  veiculo_id: UUID;
  status: StatusOrcamento;
  valor_servicos: number;
  valor_pecas: number;
  desconto: number;
  valor_total: number;
  validade: Timestamp | null;
  observacoes: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface OrcamentoItem {
  id: UUID;
  orcamento_id: UUID;
  tipo: "servico" | "peca";
  servico_id: UUID | null;
  peca_id: UUID | null;
  descricao: string;
  quantidade: number;
  valor_unitario: number;
  valor_total: number;
  created_at: Timestamp;
}

export interface OrdemServico {
  id: UUID;
  numero: number;
  orcamento_id: UUID | null;
  cliente_id: UUID;
  veiculo_id: UUID;
  status: StatusOS;
  mecanico_id: UUID | null;
  km_entrada: number | null;
  data_abertura: Timestamp;
  data_prevista: Timestamp | null;
  data_conclusao: Timestamp | null;
  tempo_total_minutos: number;
  valor_servicos: number;
  valor_pecas: number;
  desconto: number;
  valor_total: number;
  observacoes: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface OsServico {
  id: UUID;
  os_id: UUID;
  servico_id: UUID | null;
  descricao: string;
  quantidade: number;
  tempo_gasto_minutos: number;
  valor_unitario: number;
  valor_total: number;
  created_at: Timestamp;
}

export interface OsPeca {
  id: UUID;
  os_id: UUID;
  peca_id: UUID | null;
  descricao: string;
  quantidade: number;
  custo_unitario: number;
  valor_unitario: number;
  valor_total: number;
  created_at: Timestamp;
}

export interface OsHistoricoAlteracao {
  id: UUID;
  os_id: UUID;
  usuario_id: UUID | null;
  campo: string;
  valor_anterior: string | null;
  valor_novo: string | null;
  created_at: Timestamp;
}

export interface OsAprovacaoAcrescimo {
  id: UUID;
  os_id: UUID;
  valor_acrescimo: number;
  motivo: string | null;
  aprovado: boolean | null;
  aprovado_por: string | null;
  aprovado_em: Timestamp | null;
  created_at: Timestamp;
}

export interface OsComplemento {
  id: UUID;
  os_id: UUID;
  descricao: string | null;
  valor_servicos: number;
  valor_pecas: number;
  valor_total: number;
  aprovado: boolean;
  created_at: Timestamp;
}

export interface OsComplementoServico {
  id: UUID;
  complemento_id: UUID;
  servico_id: UUID | null;
  descricao: string;
  quantidade: number;
  valor_unitario: number;
  valor_total: number;
  created_at: Timestamp;
}

export interface OsComplementoPeca {
  id: UUID;
  complemento_id: UUID;
  peca_id: UUID | null;
  descricao: string;
  quantidade: number;
  valor_unitario: number;
  valor_total: number;
  created_at: Timestamp;
}

export interface ContaReceber {
  id: UUID;
  os_id: UUID | null;
  cliente_id: UUID | null;
  descricao: string;
  valor: number;
  valor_pago: number;
  vencimento: Timestamp;
  pago_em: Timestamp | null;
  forma_pagamento: string | null;
  status: StatusConta;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface ContaPagar {
  id: UUID;
  fornecedor: string | null;
  categoria: string | null;
  descricao: string;
  valor: number;
  valor_pago: number;
  vencimento: Timestamp;
  pago_em: Timestamp | null;
  status: StatusConta;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface MovimentacaoCaixa {
  id: UUID;
  tipo: TipoMovimentacao;
  categoria: string | null;
  descricao: string;
  valor: number;
  data: Timestamp;
  os_id: UUID | null;
  usuario_id: UUID | null;
  created_at: Timestamp;
}

export interface NotaFiscal {
  id: UUID;
  os_id: UUID | null;
  numero: string;
  serie: string | null;
  chave: string | null;
  tipo: "nfe" | "nfse";
  valor: number;
  emitida_em: Timestamp | null;
  status: "pendente" | "emitida" | "cancelada";
  created_at: Timestamp;
}

export interface FechamentoCaixa {
  id: UUID;
  data: Timestamp;
  saldo_inicial: number;
  total_entradas: number;
  total_saidas: number;
  saldo_final: number;
  usuario_id: UUID | null;
  observacoes: string | null;
  created_at: Timestamp;
}

type TableDef<Row> = {
  Row: Row;
  Insert: Partial<Row>;
  Update: Partial<Row>;
  Relationships: [];
};

export interface Database {
  public: {
    Tables: {
      config_oficina: TableDef<ConfigOficina>;
      clientes: TableDef<Cliente>;
      veiculos: TableDef<Veiculo>;
      catalogo_servicos: TableDef<CatalogoServico>;
      pecas: TableDef<Peca>;
      orcamentos: TableDef<Orcamento>;
      orcamento_itens: TableDef<OrcamentoItem>;
      ordens_servico: TableDef<OrdemServico>;
      os_servicos: TableDef<OsServico>;
      os_pecas: TableDef<OsPeca>;
      os_historico_alteracoes: TableDef<OsHistoricoAlteracao>;
      os_aprovacoes_acrescimo: TableDef<OsAprovacaoAcrescimo>;
      os_complementos: TableDef<OsComplemento>;
      os_complemento_servicos: TableDef<OsComplementoServico>;
      os_complemento_pecas: TableDef<OsComplementoPeca>;
      contas_receber: TableDef<ContaReceber>;
      contas_pagar: TableDef<ContaPagar>;
      movimentacoes_caixa: TableDef<MovimentacaoCaixa>;
      notas_fiscais: TableDef<NotaFiscal>;
      fechamento_caixa: TableDef<FechamentoCaixa>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
