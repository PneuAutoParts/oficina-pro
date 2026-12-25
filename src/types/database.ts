export type UUID = string;
export type Timestamp = string;

export type TipoVeiculo = "diesel_leve" | "linha_leve";
export type TipoPessoa = "fisica" | "juridica";
export type StatusOS =
  | "aberta"
  | "em_execucao"
  | "aguardando_peca"
  | "aguardando_aprovacao"
  | "concluida"
  | "faturada"
  | "cancelada";
// Valores aceitos pela constraint orcamentos_status_check
export type StatusOrcamento = "rascunho" | "enviado" | "aprovado" | "reprovado" | "expirado" | "convertido";
export type StatusConta = "pendente" | "pago" | "atrasado" | "cancelado";
export type TipoMovimentacao = "entrada" | "saida";
// INF-001: papéis aceitos pela constraint usuario_perfis_role_check
export type UserRole = "super_admin" | "gerencial" | "gestor" | "atendente" | "mecanico" | "financeiro";

export interface UsuarioPerfil {
  id: UUID;
  user_id: UUID;
  empresa_id: UUID;
  filial_id: UUID | null;
  role: UserRole;
  filiais_permitidas: UUID[] | null;
  ativo: boolean;
  filiais?: { nome: string } | null;
  empresas?: { nome: string } | null;
}
export type Complexidade = "basico" | "intermediario" | "avancado" | "especializado";

export interface CustoItem {
  id: string;
  nome: string;
  valor: number;
}

export interface CondicaoPagamento {
  id: string;
  nome: string;
  dias: number[];
}

export interface ConfigOficina {
  id: UUID;
  estoque_dias_parado?: number | null; // FEAT-EST-005
  estoque_dias_venda_recente?: number | null;
  prazo_reposicao_dias_padrao?: number | null; // FEAT-PECA-002
  etiqueta_nome_empresa?: string | null; // FEAT-IMP-002
  etiqueta_logo_quadrado?: string | null; // PNG data URL 1:1
  etiqueta_logo_retangular?: string | null; // PNG data URL 3:1
  etiqueta_modelos_salvos?: unknown; // jsonb: ModeloEtiqueta[] (validado no front)
  impressao_config?: unknown; // FEAT-IMP-003: jsonb (lerImpressaoConfig)
  checklist_modelo?: unknown; // FEAT-OS-CHECKLIST-001: jsonb (lerChecklistModelo)
  ddi_padrao?: string | null; // código do país (nulo = 55), migration 055
  fuso_horario?: string | null; // fuso da empresa (nulo = America/Sao_Paulo), migration 054
  marketing_config?: unknown; // FEAT-MKT-001: jsonb (lerMarketingConfig)
  whatsapp_config?: unknown; // FEAT-CRM-001: jsonb { waha_url, sessao, numero, status, status_em, ... } (lerWhatsappConfig)
  orcamento_somente_aprovados?: boolean | null; // FEAT-ORC-OS-001: Lançar na OS só aprovados (false = todos não recusados)
  tenant_id: UUID | null;
  filial_id?: UUID | null; // coluna existente (usada pelo CRM para montar o webhook e criar links)
  nome_oficina: string;
  cnpj: string | null;
  telefone: string | null;
  email: string | null;
  endereco: string | null;
  logo_url: string | null;
  custos_fixos: CustoItem[];
  custos_variaveis: CustoItem[];
  num_mecanicos: number;
  salario_medio: number;
  encargos_percentual: number;
  beneficios_por_func: number;
  dias_uteis: number;
  horas_dia: number;
  eficiencia_percentual: number;
  absenteismo_percentual: number;
  margem_lucro: number;
  fator_diesel_leve: number;
  fator_linha_leve: number;
  fator_injecao_diesel: number;
  fatores_tipo?: Record<string, number> | null; // VEI-TIPO-001: ajuste de preço por tipo de veículo
  fatores_complexidade?: Record<string, number> | null; // PRECO-001
  mecanico_ve_todas_os?: boolean; // OS-ACESSO-001
  modo_preco_fixo?: "todos" | "carro" | null; // PRECO-001
  limite_reaprovacao_percentual: number;
  condicoes_pagamento: CondicaoPagamento[];
  aliquota_iss: number;
  municipio: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface PrecificacaoCalculada {
  custo_fixo_total: number;
  custo_variavel_total: number;
  custo_pessoal_total: number;
  horas_produtivas: number;
  custo_hora: number;
  valor_venda_base: number;
  valor_diesel_leve: number;
  valor_linha_leve: number;
  valor_injecao_diesel: number;
}

export interface Cliente {
  id: UUID;
  nome: string;
  cpf_cnpj: string | null;
  tipo_pessoa: TipoPessoa;
  telefone: string | null;
  telefone2: string | null;
  email: string | null;
  endereco: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  cep: string | null;
  observacoes: string | null;
  ativo: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Veiculo {
  id: UUID;
  placa: string;
  marca: string | null;
  modelo: string | null;
  ano: number | null;
  ano_modelo: number | null;
  cor: string | null;
  combustivel: string | null;
  categoria: string | null;
  renavam: string | null;
  chassi: string | null;
  quilometragem: number | null;
  cliente_id: UUID | null;
  is_diesel_leve: boolean; // VEI-TIPO-001: agora = combustível diesel (compatibilidade)
  tipo_veiculo?: string | null; // VEI-TIPO-001: carro | picape | van | caminhao | moto (calculado da categoria)
  dados_api: Record<string, unknown> | null;
  observacoes: string | null;
  ativo: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CatalogoServico {
  id: UUID;
  codigo: string | null;
  nome: string;
  descricao: string | null;
  categoria: string | null;
  tempo_padrao: number;
  complexidade: Complexidade | null;
  fator_diesel_leve: number;
  fatores_tipo?: Record<string, number> | null; // VEI-TIPO-001: ajuste próprio do serviço por tipo
  tempo_origem?: "informado" | "preco" | "real" | null; // TEMPO-001
  valor_venda: number | null; // FEAT-CATALOGO-001 (migration 017)
  ativo: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Peca {
  id: UUID;
  codigo: string | null;
  nome: string;
  descricao: string | null;
  categoria: string | null;
  unidade: string;
  quantidade_estoque: number | null; // pode vir vazio da importação (FEAT-BUSCA-001)
  quantidade_minima: number | null;
  valor_custo: number | null;
  valor_venda: number;
  markup_percentual: number;
  fornecedor: string | null;
  localizacao: string | null;
  codigo_barras: string | null;
  codigo_importacao: string | null;
  referencia_fabricante: string | null;
  codigo_similaridade: string | null;
  informacao_complementar: string | null;
  aplicacoes: string | null;
  ncm: string | null;
  ativo: boolean;
  created_at: Timestamp;
  updated_at: Timestamp;
  data_ultima_venda?: string | null; // FEAT-EST-003
  marca?: string | null; // FEAT-PECA-002 (fornecedor = legado)
  data_ultima_compra?: string | null;
}

export interface OrdemServico {
  id: UUID;
  numero: string;
  orcamento_id: UUID | null;
  cliente_id: UUID | null;
  veiculo_id: UUID | null;
  mecanico_id: UUID | null;
  created_by: UUID | null;
  status: StatusOS;
  data_abertura: Timestamp;
  data_prevista: Timestamp | null;
  data_conclusao: Timestamp | null;
  data_faturamento: Timestamp | null;
  total_mao_obra: number;
  total_pecas: number;
  desconto: number;
  total_geral: number;
  tempo_total_estimado: number;
  tempo_total_real: number;
  km_entrada: number | null;
  km_saida: number | null;
  prioridade: string | null;
  observacoes: string | null;
  observacoes_internas: string | null;
  created_at: Timestamp;
  updated_at: Timestamp;
}

type GenericRow = Record<string, unknown> & { id: UUID };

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
      ordens_servico: TableDef<OrdemServico>;
      orcamentos: TableDef<GenericRow>;
      orcamento_itens: TableDef<GenericRow>;
      os_servicos: TableDef<GenericRow>;
      os_pecas: TableDef<GenericRow>;
      os_historico_alteracoes: TableDef<GenericRow>;
      os_aprovacoes_acrescimo: TableDef<GenericRow>;
      os_complementos: TableDef<GenericRow>;
      os_complemento_servicos: TableDef<GenericRow>;
      os_complemento_pecas: TableDef<GenericRow>;
      contas_receber: TableDef<GenericRow>;
      contas_pagar: TableDef<GenericRow>;
      movimentacoes_caixa: TableDef<GenericRow>;
      notas_fiscais: TableDef<GenericRow>;
      fechamento_caixa: TableDef<GenericRow>;
    };
    Views: Record<string, never>;
    Functions: {
      calcular_custo_hora_tecnica: {
        Args: Record<string, never>;
        Returns: PrecificacaoCalculada[];
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
