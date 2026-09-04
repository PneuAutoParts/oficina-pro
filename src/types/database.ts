export type Json = Record<string, unknown> | Array<Record<string, unknown>> | string | number | boolean | null

export interface ConfigOficina {
  id: string
  tenant_id: string | null
  nome_oficina: string | null
  cnpj: string | null
  telefone: string | null
  email: string | null
  endereco: string | null
  logo_url: string | null
  custos_fixos: Array<{ id?: string; nome: string; valor: number }> | null
  custos_variaveis: Array<{ id?: string; nome: string; valor: number }> | null
  num_mecanicos: number | null
  salario_medio: number | null
  encargos_percentual: number | null
  beneficios_por_func: number | null
  dias_uteis: number | null
  horas_dia: number | null
  eficiencia_percentual: number | null
  absenteismo_percentual: number | null
  margem_lucro: number | null
  fator_diesel_leve: number | null
  fator_linha_leve: number | null
  fator_injecao_diesel: number | null
  limite_reaprovacao_percentual: number | null
  condicoes_pagamento: Array<{ id?: string; nome: string; dias: number[] }> | null
  aliquota_iss: number | null
  municipio: string | null
  created_at: string | null
  updated_at: string | null
}

export interface Cliente {
  id: string
  nome: string
  cpf_cnpj: string | null
  tipo_pessoa: 'fisica' | 'juridica'
  telefone: string
  telefone2: string | null
  email: string | null
  endereco: string | null
  numero: string | null
  complemento: string | null
  bairro: string | null
  cidade: string | null
  uf: string | null
  cep: string | null
  observacoes: string | null
  ativo: boolean
  created_at: string
  updated_at: string | null
}

export interface Veiculo {
  id: string
  placa: string
  marca: string
  modelo: string
  ano: number | null
  ano_modelo: number | null
  cor: string | null
  combustivel: 'diesel' | 'gasolina' | 'flex' | 'etanol' | 'hibrido' | 'eletrico'
  categoria: 'passeio' | 'furgao' | 'van' | 'caminhonete' | 'suv' | 'caminhao' | 'onibus' | 'outros'
  renavam: string | null
  chassi: string | null
  quilometragem: number | null
  cliente_id: string | null
  is_diesel_leve: boolean
  dados_api: Json | null
  observacoes: string | null
  ativo: boolean
  created_at: string
  updated_at: string | null
  clientes?: { id: string; nome: string } | null
}

export interface CatalogoServico {
  id: string
  codigo: string
  nome: string
  descricao: string | null
  categoria: 'motor' | 'transmissao' | 'freios' | 'suspensao' | 'eletrica' | 'injecao' | 'lubrificacao' | 'arrefecimento' | 'outros'
  tempo_padrao: number
  complexidade: 'basico' | 'intermediario' | 'avancado' | 'especializado'
  fator_diesel_leve: number
  ativo: boolean
  created_at: string
  updated_at: string | null
}

export interface OrdemServico {
  id: string
  numero: string
  orcamento_id: string | null
  cliente_id: string | null
  veiculo_id: string | null
  mecanico_id: string | null
  status: 'aberta' | 'em_execucao' | 'aguardando_peca' | 'aguardando_aprovacao' | 'concluida' | 'faturada' | 'cancelada'
  data_abertura: string
  data_prevista: string | null
  data_conclusao: string | null
  data_faturamento: string | null
  total_mao_obra: number
  total_pecas: number
  desconto: number
  total_geral: number
  tempo_total_estimado: number
  tempo_total_real: number
  prioridade: 'baixa' | 'normal' | 'urgente'
  observacoes: string | null
  clientes?: { id: string; nome: string; telefone: string | null } | null
  veiculos?: { id: string; placa: string; marca: string; modelo: string; is_diesel_leve: boolean } | null
}

export interface ContaReceber {
  id: string
  numero_documento: string
  descricao: string
  valor_original: number
  valor_saldo: number
  data_vencimento: string
  status: 'pendente' | 'pago' | 'parcial' | 'atrasado' | 'cancelado' | 'protestado'
  clientes?: { nome: string } | null
}

export interface ContaPagar {
  id: string
  numero_documento: string
  descricao: string
  categoria: string
  favorecido: string
  valor_original: number
  valor_saldo: number
  data_vencimento: string
  status: 'pendente' | 'pago' | 'parcial' | 'atrasado' | 'cancelado'
}
