export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      areas_peca: {
        Row: {
          ativo: boolean
          id: string
          nome: string
          ordem: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          id?: string
          nome: string
          ordem: number
        }
        Update: {
          ativo?: boolean
          id?: string
          nome?: string
          ordem?: number
        }
        Relationships: []
      }
      backup_20261210_catalogo_servicos: {
        Row: {
          ativo: boolean | null
          categoria: string | null
          codigo: string | null
          complexidade: string | null
          created_at: string | null
          descricao: string | null
          fator_diesel_leve: number | null
          filial_id: string | null
          id: string | null
          nome: string | null
          origem: string | null
          tempo_padrao: number | null
          updated_at: string | null
          valor_venda: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          categoria?: string | null
          codigo?: string | null
          complexidade?: string | null
          created_at?: string | null
          descricao?: string | null
          fator_diesel_leve?: number | null
          filial_id?: string | null
          id?: string | null
          nome?: string | null
          origem?: string | null
          tempo_padrao?: number | null
          updated_at?: string | null
          valor_venda?: number | null
        }
        Update: {
          ativo?: boolean | null
          categoria?: string | null
          codigo?: string | null
          complexidade?: string | null
          created_at?: string | null
          descricao?: string | null
          fator_diesel_leve?: number | null
          filial_id?: string | null
          id?: string | null
          nome?: string | null
          origem?: string | null
          tempo_padrao?: number | null
          updated_at?: string | null
          valor_venda?: number | null
        }
        Relationships: []
      }
      backup_20261210_clientes: {
        Row: {
          ativo: boolean | null
          bairro: string | null
          cep: string | null
          cidade: string | null
          codigo_origem: string | null
          complemento: string | null
          cpf_cnpj: string | null
          created_at: string | null
          email: string | null
          endereco: string | null
          filial_id: string | null
          id: string | null
          nome: string | null
          numero: string | null
          observacoes: string | null
          origem: string | null
          telefone: string | null
          telefone2: string | null
          tipo_pessoa: string | null
          uf: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          codigo_origem?: string | null
          complemento?: string | null
          cpf_cnpj?: string | null
          created_at?: string | null
          email?: string | null
          endereco?: string | null
          filial_id?: string | null
          id?: string | null
          nome?: string | null
          numero?: string | null
          observacoes?: string | null
          origem?: string | null
          telefone?: string | null
          telefone2?: string | null
          tipo_pessoa?: string | null
          uf?: string | null
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean | null
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          codigo_origem?: string | null
          complemento?: string | null
          cpf_cnpj?: string | null
          created_at?: string | null
          email?: string | null
          endereco?: string | null
          filial_id?: string | null
          id?: string | null
          nome?: string | null
          numero?: string | null
          observacoes?: string | null
          origem?: string | null
          telefone?: string | null
          telefone2?: string | null
          tipo_pessoa?: string | null
          uf?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      backup_20261210_ordens_servico: {
        Row: {
          cliente_id: string | null
          conferir_importacao: boolean | null
          created_at: string | null
          created_by: string | null
          data_abertura: string | null
          data_conclusao: string | null
          data_faturamento: string | null
          data_prevista: string | null
          desconto: number | null
          filial_id: string | null
          id: string | null
          km_entrada: number | null
          km_saida: number | null
          mecanico_id: string | null
          numero: string | null
          numero_origem: string | null
          obs_importacao: string | null
          observacoes: string | null
          observacoes_internas: string | null
          orcamento_id: string | null
          origem: string | null
          prioridade: string | null
          status: string | null
          tempo_total_estimado: number | null
          tempo_total_real: number | null
          tipo_atendimento: string | null
          total_geral: number | null
          total_mao_obra: number | null
          total_origem: number | null
          total_pecas: number | null
          updated_at: string | null
          veiculo_id: string | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          conferir_importacao?: boolean | null
          created_at?: string | null
          created_by?: string | null
          data_abertura?: string | null
          data_conclusao?: string | null
          data_faturamento?: string | null
          data_prevista?: string | null
          desconto?: number | null
          filial_id?: string | null
          id?: string | null
          km_entrada?: number | null
          km_saida?: number | null
          mecanico_id?: string | null
          numero?: string | null
          numero_origem?: string | null
          obs_importacao?: string | null
          observacoes?: string | null
          observacoes_internas?: string | null
          orcamento_id?: string | null
          origem?: string | null
          prioridade?: string | null
          status?: string | null
          tempo_total_estimado?: number | null
          tempo_total_real?: number | null
          tipo_atendimento?: string | null
          total_geral?: number | null
          total_mao_obra?: number | null
          total_origem?: number | null
          total_pecas?: number | null
          updated_at?: string | null
          veiculo_id?: string | null
        }
        Update: {
          cliente_id?: string | null
          conferir_importacao?: boolean | null
          created_at?: string | null
          created_by?: string | null
          data_abertura?: string | null
          data_conclusao?: string | null
          data_faturamento?: string | null
          data_prevista?: string | null
          desconto?: number | null
          filial_id?: string | null
          id?: string | null
          km_entrada?: number | null
          km_saida?: number | null
          mecanico_id?: string | null
          numero?: string | null
          numero_origem?: string | null
          obs_importacao?: string | null
          observacoes?: string | null
          observacoes_internas?: string | null
          orcamento_id?: string | null
          origem?: string | null
          prioridade?: string | null
          status?: string | null
          tempo_total_estimado?: number | null
          tempo_total_real?: number | null
          tipo_atendimento?: string | null
          total_geral?: number | null
          total_mao_obra?: number | null
          total_origem?: number | null
          total_pecas?: number | null
          updated_at?: string | null
          veiculo_id?: string | null
        }
        Relationships: []
      }
      backup_20261210_os_pecas: {
        Row: {
          avulso: boolean | null
          codigo_origem: string | null
          created_at: string | null
          filial_id: string | null
          id: string | null
          nome_peca: string | null
          os_id: string | null
          peca_id: string | null
          quantidade: number | null
          subtotal: number | null
          valor_custo: number | null
          valor_unitario: number | null
        }
        ComputedFields: never
        Insert: {
          avulso?: boolean | null
          codigo_origem?: string | null
          created_at?: string | null
          filial_id?: string | null
          id?: string | null
          nome_peca?: string | null
          os_id?: string | null
          peca_id?: string | null
          quantidade?: number | null
          subtotal?: number | null
          valor_custo?: number | null
          valor_unitario?: number | null
        }
        Update: {
          avulso?: boolean | null
          codigo_origem?: string | null
          created_at?: string | null
          filial_id?: string | null
          id?: string | null
          nome_peca?: string | null
          os_id?: string | null
          peca_id?: string | null
          quantidade?: number | null
          subtotal?: number | null
          valor_custo?: number | null
          valor_unitario?: number | null
        }
        Relationships: []
      }
      backup_20261210_os_servicos: {
        Row: {
          codigo_origem: string | null
          created_at: string | null
          fator_complexidade: number | null
          filial_id: string | null
          id: string | null
          mecanico_timer_id: string | null
          motivo_pausa: string | null
          nome_servico: string | null
          ordem: number | null
          os_id: string | null
          quantidade: number | null
          servico_id: string | null
          status: string | null
          subtotal: number | null
          tempo_acumulado_segundos: number | null
          tempo_estimado: number | null
          tempo_real: number | null
          timer_iniciado_em: string | null
          timer_pausado_em: string | null
          updated_at: string | null
          valor_custo: number | null
          valor_unitario: number | null
        }
        ComputedFields: never
        Insert: {
          codigo_origem?: string | null
          created_at?: string | null
          fator_complexidade?: number | null
          filial_id?: string | null
          id?: string | null
          mecanico_timer_id?: string | null
          motivo_pausa?: string | null
          nome_servico?: string | null
          ordem?: number | null
          os_id?: string | null
          quantidade?: number | null
          servico_id?: string | null
          status?: string | null
          subtotal?: number | null
          tempo_acumulado_segundos?: number | null
          tempo_estimado?: number | null
          tempo_real?: number | null
          timer_iniciado_em?: string | null
          timer_pausado_em?: string | null
          updated_at?: string | null
          valor_custo?: number | null
          valor_unitario?: number | null
        }
        Update: {
          codigo_origem?: string | null
          created_at?: string | null
          fator_complexidade?: number | null
          filial_id?: string | null
          id?: string | null
          mecanico_timer_id?: string | null
          motivo_pausa?: string | null
          nome_servico?: string | null
          ordem?: number | null
          os_id?: string | null
          quantidade?: number | null
          servico_id?: string | null
          status?: string | null
          subtotal?: number | null
          tempo_acumulado_segundos?: number | null
          tempo_estimado?: number | null
          tempo_real?: number | null
          timer_iniciado_em?: string | null
          timer_pausado_em?: string | null
          updated_at?: string | null
          valor_custo?: number | null
          valor_unitario?: number | null
        }
        Relationships: []
      }
      backup_20261210_veiculos: {
        Row: {
          ano: number | null
          ano_modelo: number | null
          ativo: boolean | null
          categoria: string | null
          chassi: string | null
          cliente_id: string | null
          combustivel: string | null
          cor: string | null
          created_at: string | null
          dados_api: Json | null
          filial_id: string | null
          id: string | null
          is_diesel_leve: boolean | null
          marca: string | null
          modelo: string | null
          motorizacao: string | null
          observacoes: string | null
          origem: string | null
          placa: string | null
          quilometragem: number | null
          renavam: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          ano_modelo?: number | null
          ativo?: boolean | null
          categoria?: string | null
          chassi?: string | null
          cliente_id?: string | null
          combustivel?: string | null
          cor?: string | null
          created_at?: string | null
          dados_api?: Json | null
          filial_id?: string | null
          id?: string | null
          is_diesel_leve?: boolean | null
          marca?: string | null
          modelo?: string | null
          motorizacao?: string | null
          observacoes?: string | null
          origem?: string | null
          placa?: string | null
          quilometragem?: number | null
          renavam?: string | null
          updated_at?: string | null
        }
        Update: {
          ano?: number | null
          ano_modelo?: number | null
          ativo?: boolean | null
          categoria?: string | null
          chassi?: string | null
          cliente_id?: string | null
          combustivel?: string | null
          cor?: string | null
          created_at?: string | null
          dados_api?: Json | null
          filial_id?: string | null
          id?: string | null
          is_diesel_leve?: boolean | null
          marca?: string | null
          modelo?: string | null
          motorizacao?: string | null
          observacoes?: string | null
          origem?: string | null
          placa?: string | null
          quilometragem?: number | null
          renavam?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      catalogo_servicos: {
        Row: {
          ativo: boolean | null
          categoria: string
          codigo: string
          complexidade: string | null
          created_at: string | null
          descricao: string | null
          fator_diesel_leve: number | null
          filial_id: string | null
          id: string
          nome: string
          origem: string | null
          tempo_padrao: number
          updated_at: string | null
          valor_venda: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          categoria: string
          codigo: string
          complexidade?: string | null
          created_at?: string | null
          descricao?: string | null
          fator_diesel_leve?: number | null
          filial_id?: string | null
          id?: string
          nome: string
          origem?: string | null
          tempo_padrao: number
          updated_at?: string | null
          valor_venda?: number | null
        }
        Update: {
          ativo?: boolean | null
          categoria?: string
          codigo?: string
          complexidade?: string | null
          created_at?: string | null
          descricao?: string | null
          fator_diesel_leve?: number | null
          filial_id?: string | null
          id?: string
          nome?: string
          origem?: string | null
          tempo_padrao?: number
          updated_at?: string | null
          valor_venda?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "catalogo_servicos_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      clientes: {
        Row: {
          ativo: boolean | null
          bairro: string | null
          cep: string | null
          cidade: string | null
          codigo_origem: string | null
          complemento: string | null
          cpf_cnpj: string | null
          created_at: string | null
          email: string | null
          endereco: string | null
          filial_id: string | null
          id: string
          nome: string
          numero: string | null
          observacoes: string | null
          origem: string | null
          telefone: string | null
          telefone2: string | null
          tipo_pessoa: string | null
          uf: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          codigo_origem?: string | null
          complemento?: string | null
          cpf_cnpj?: string | null
          created_at?: string | null
          email?: string | null
          endereco?: string | null
          filial_id?: string | null
          id?: string
          nome: string
          numero?: string | null
          observacoes?: string | null
          origem?: string | null
          telefone?: string | null
          telefone2?: string | null
          tipo_pessoa?: string | null
          uf?: string | null
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean | null
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          codigo_origem?: string | null
          complemento?: string | null
          cpf_cnpj?: string | null
          created_at?: string | null
          email?: string | null
          endereco?: string | null
          filial_id?: string | null
          id?: string
          nome?: string
          numero?: string | null
          observacoes?: string | null
          origem?: string | null
          telefone?: string | null
          telefone2?: string | null
          tipo_pessoa?: string | null
          uf?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "clientes_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      colaborador_comissao: {
        Row: {
          colaborador_id: string
          filial_id: string
          pct_consultor: number | null
          pct_mao_obra: number | null
          pct_pecas: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          colaborador_id: string
          filial_id: string
          pct_consultor?: number | null
          pct_mao_obra?: number | null
          pct_pecas?: number | null
          updated_at?: string
        }
        Update: {
          colaborador_id?: string
          filial_id?: string
          pct_consultor?: number | null
          pct_mao_obra?: number | null
          pct_pecas?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "colaborador_comissao_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: true
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "colaborador_comissao_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      colaboradores: {
        Row: {
          ativo: boolean
          created_at: string
          deleted_at: string | null
          filial_id: string
          funcao: string
          id: string
          nome: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          deleted_at?: string | null
          filial_id: string
          funcao?: string
          id?: string
          nome: string
          user_id?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          deleted_at?: string | null
          filial_id?: string
          funcao?: string
          id?: string
          nome?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "colaboradores_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      comissao_regras: {
        Row: {
          ativo: boolean
          base_consultor: string
          base_pecas: string
          desconto_rateado: boolean
          filial_id: string
          pct_consultor: number
          pct_mao_obra: number
          pct_pecas: number
          updated_at: string
          usar_consultor: boolean
          usar_mao_obra: boolean
          usar_pecas: boolean
          usar_timer: boolean
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          base_consultor?: string
          base_pecas?: string
          desconto_rateado?: boolean
          filial_id: string
          pct_consultor?: number
          pct_mao_obra?: number
          pct_pecas?: number
          updated_at?: string
          usar_consultor?: boolean
          usar_mao_obra?: boolean
          usar_pecas?: boolean
          usar_timer?: boolean
        }
        Update: {
          ativo?: boolean
          base_consultor?: string
          base_pecas?: string
          desconto_rateado?: boolean
          filial_id?: string
          pct_consultor?: number
          pct_mao_obra?: number
          pct_pecas?: number
          updated_at?: string
          usar_consultor?: boolean
          usar_mao_obra?: boolean
          usar_pecas?: boolean
          usar_timer?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "comissao_regras_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: true
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      comissoes: {
        Row: {
          base: number
          colaborador_id: string
          competencia: string
          created_at: string
          descricao: string
          estorno_de: string | null
          filial_id: string
          id: string
          item_id: string | null
          item_tipo: string
          os_id: string
          paga_em: string | null
          paga_por: string | null
          papel: string
          percentual: number
          rateio: number
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          base: number
          colaborador_id: string
          competencia: string
          created_at?: string
          descricao: string
          estorno_de?: string | null
          filial_id: string
          id?: string
          item_id?: string | null
          item_tipo: string
          os_id: string
          paga_em?: string | null
          paga_por?: string | null
          papel: string
          percentual: number
          rateio: number
          status?: string
          valor: number
        }
        Update: {
          base?: number
          colaborador_id?: string
          competencia?: string
          created_at?: string
          descricao?: string
          estorno_de?: string | null
          filial_id?: string
          id?: string
          item_id?: string | null
          item_tipo?: string
          os_id?: string
          paga_em?: string | null
          paga_por?: string | null
          papel?: string
          percentual?: number
          rateio?: number
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "comissoes_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_estorno_de_fkey"
            columns: ["estorno_de"]
            isOneToOne: false
            referencedRelation: "comissoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
        ]
      }
      config_oficina: {
        Row: {
          absenteismo_percentual: number | null
          aliquota_iss: number | null
          beneficios_por_func: number | null
          checklist_modelo: Json | null
          cnpj: string | null
          condicoes_pagamento: Json | null
          cpf_cnpj_obrigatorio: boolean | null
          created_at: string | null
          custos_fixos: Json | null
          custos_variaveis: Json | null
          ddi_padrao: string | null
          dias_uteis: number | null
          eficiencia_percentual: number | null
          email: string | null
          encargos_percentual: number | null
          endereco: string | null
          estoque_dias_parado: number | null
          estoque_dias_venda_recente: number | null
          etiqueta_logo_quadrado: string | null
          etiqueta_logo_retangular: string | null
          etiqueta_modelo_quadrado: string | null
          etiqueta_modelo_retangular: string | null
          etiqueta_modelos_salvos: Json | null
          etiqueta_nome_empresa: string | null
          fator_diesel_leve: number | null
          fator_injecao_diesel: number | null
          fator_linha_leve: number | null
          filial_id: string | null
          fuso_horario: string | null
          horas_dia: number | null
          id: string
          impressao_config: Json | null
          limite_reaprovacao_percentual: number | null
          logo_url: string | null
          margem_lucro: number | null
          marketing_config: Json | null
          municipio: string | null
          nome_oficina: string | null
          num_mecanicos: number | null
          orcamento_somente_aprovados: boolean | null
          prazo_reposicao_dias_padrao: number | null
          salario_medio: number | null
          telefone: string | null
          tenant_id: string | null
          updated_at: string | null
          whatsapp_config: Json | null
        }
        ComputedFields: never
        Insert: {
          absenteismo_percentual?: number | null
          aliquota_iss?: number | null
          beneficios_por_func?: number | null
          checklist_modelo?: Json | null
          cnpj?: string | null
          condicoes_pagamento?: Json | null
          cpf_cnpj_obrigatorio?: boolean | null
          created_at?: string | null
          custos_fixos?: Json | null
          custos_variaveis?: Json | null
          ddi_padrao?: string | null
          dias_uteis?: number | null
          eficiencia_percentual?: number | null
          email?: string | null
          encargos_percentual?: number | null
          endereco?: string | null
          estoque_dias_parado?: number | null
          estoque_dias_venda_recente?: number | null
          etiqueta_logo_quadrado?: string | null
          etiqueta_logo_retangular?: string | null
          etiqueta_modelo_quadrado?: string | null
          etiqueta_modelo_retangular?: string | null
          etiqueta_modelos_salvos?: Json | null
          etiqueta_nome_empresa?: string | null
          fator_diesel_leve?: number | null
          fator_injecao_diesel?: number | null
          fator_linha_leve?: number | null
          filial_id?: string | null
          fuso_horario?: string | null
          horas_dia?: number | null
          id?: string
          impressao_config?: Json | null
          limite_reaprovacao_percentual?: number | null
          logo_url?: string | null
          margem_lucro?: number | null
          marketing_config?: Json | null
          municipio?: string | null
          nome_oficina?: string | null
          num_mecanicos?: number | null
          orcamento_somente_aprovados?: boolean | null
          prazo_reposicao_dias_padrao?: number | null
          salario_medio?: number | null
          telefone?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          whatsapp_config?: Json | null
        }
        Update: {
          absenteismo_percentual?: number | null
          aliquota_iss?: number | null
          beneficios_por_func?: number | null
          checklist_modelo?: Json | null
          cnpj?: string | null
          condicoes_pagamento?: Json | null
          cpf_cnpj_obrigatorio?: boolean | null
          created_at?: string | null
          custos_fixos?: Json | null
          custos_variaveis?: Json | null
          ddi_padrao?: string | null
          dias_uteis?: number | null
          eficiencia_percentual?: number | null
          email?: string | null
          encargos_percentual?: number | null
          endereco?: string | null
          estoque_dias_parado?: number | null
          estoque_dias_venda_recente?: number | null
          etiqueta_logo_quadrado?: string | null
          etiqueta_logo_retangular?: string | null
          etiqueta_modelo_quadrado?: string | null
          etiqueta_modelo_retangular?: string | null
          etiqueta_modelos_salvos?: Json | null
          etiqueta_nome_empresa?: string | null
          fator_diesel_leve?: number | null
          fator_injecao_diesel?: number | null
          fator_linha_leve?: number | null
          filial_id?: string | null
          fuso_horario?: string | null
          horas_dia?: number | null
          id?: string
          impressao_config?: Json | null
          limite_reaprovacao_percentual?: number | null
          logo_url?: string | null
          margem_lucro?: number | null
          marketing_config?: Json | null
          municipio?: string | null
          nome_oficina?: string | null
          num_mecanicos?: number | null
          orcamento_somente_aprovados?: boolean | null
          prazo_reposicao_dias_padrao?: number | null
          salario_medio?: number | null
          telefone?: string | null
          tenant_id?: string | null
          updated_at?: string | null
          whatsapp_config?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "config_oficina_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_pagar: {
        Row: {
          categoria: string
          comprovante_url: string | null
          conta_pai_id: string | null
          created_at: string | null
          created_by: string | null
          data_emissao: string | null
          data_pagamento: string | null
          data_vencimento: string
          descricao: string
          entrada_nota_id: string | null
          favorecido: string
          filial_id: string | null
          forma_pagamento: string | null
          id: string
          nota_fiscal_url: string | null
          numero_documento: string
          observacoes: string | null
          periodicidade: string | null
          recorrente: boolean | null
          status: string | null
          updated_at: string | null
          valor_desconto: number | null
          valor_juros: number | null
          valor_multa: number | null
          valor_original: number
          valor_pago: number | null
          valor_saldo: number | null
        }
        ComputedFields: never
        Insert: {
          categoria: string
          comprovante_url?: string | null
          conta_pai_id?: string | null
          created_at?: string | null
          created_by?: string | null
          data_emissao?: string | null
          data_pagamento?: string | null
          data_vencimento: string
          descricao: string
          entrada_nota_id?: string | null
          favorecido: string
          filial_id?: string | null
          forma_pagamento?: string | null
          id?: string
          nota_fiscal_url?: string | null
          numero_documento: string
          observacoes?: string | null
          periodicidade?: string | null
          recorrente?: boolean | null
          status?: string | null
          updated_at?: string | null
          valor_desconto?: number | null
          valor_juros?: number | null
          valor_multa?: number | null
          valor_original: number
          valor_pago?: number | null
          valor_saldo?: never
        }
        Update: {
          categoria?: string
          comprovante_url?: string | null
          conta_pai_id?: string | null
          created_at?: string | null
          created_by?: string | null
          data_emissao?: string | null
          data_pagamento?: string | null
          data_vencimento?: string
          descricao?: string
          entrada_nota_id?: string | null
          favorecido?: string
          filial_id?: string | null
          forma_pagamento?: string | null
          id?: string
          nota_fiscal_url?: string | null
          numero_documento?: string
          observacoes?: string | null
          periodicidade?: string | null
          recorrente?: boolean | null
          status?: string | null
          updated_at?: string | null
          valor_desconto?: number | null
          valor_juros?: number | null
          valor_multa?: number | null
          valor_original?: number
          valor_pago?: number | null
          valor_saldo?: never
        }
        Relationships: [
          {
            foreignKeyName: "contas_pagar_conta_pai_id_fkey"
            columns: ["conta_pai_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_entrada_nota_id_fkey"
            columns: ["entrada_nota_id"]
            isOneToOne: false
            referencedRelation: "entrada_notas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_pagar_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_receber: {
        Row: {
          cliente_id: string
          complemento_id: string | null
          comprovante_url: string | null
          created_at: string | null
          created_by: string | null
          data_emissao: string | null
          data_pagamento: string | null
          data_vencimento: string
          descricao: string
          filial_id: string | null
          forma_pagamento: string | null
          id: string
          numero_documento: string
          numero_parcela: number | null
          observacoes: string | null
          os_id: string | null
          parcela_pai_id: string | null
          status: string | null
          total_parcelas: number | null
          updated_at: string | null
          valor_desconto: number | null
          valor_juros: number | null
          valor_multa: number | null
          valor_original: number
          valor_pago: number | null
          valor_saldo: number | null
        }
        ComputedFields: never
        Insert: {
          cliente_id: string
          complemento_id?: string | null
          comprovante_url?: string | null
          created_at?: string | null
          created_by?: string | null
          data_emissao?: string | null
          data_pagamento?: string | null
          data_vencimento: string
          descricao: string
          filial_id?: string | null
          forma_pagamento?: string | null
          id?: string
          numero_documento: string
          numero_parcela?: number | null
          observacoes?: string | null
          os_id?: string | null
          parcela_pai_id?: string | null
          status?: string | null
          total_parcelas?: number | null
          updated_at?: string | null
          valor_desconto?: number | null
          valor_juros?: number | null
          valor_multa?: number | null
          valor_original: number
          valor_pago?: number | null
          valor_saldo?: never
        }
        Update: {
          cliente_id?: string
          complemento_id?: string | null
          comprovante_url?: string | null
          created_at?: string | null
          created_by?: string | null
          data_emissao?: string | null
          data_pagamento?: string | null
          data_vencimento?: string
          descricao?: string
          filial_id?: string | null
          forma_pagamento?: string | null
          id?: string
          numero_documento?: string
          numero_parcela?: number | null
          observacoes?: string | null
          os_id?: string | null
          parcela_pai_id?: string | null
          status?: string | null
          total_parcelas?: number | null
          updated_at?: string | null
          valor_desconto?: number | null
          valor_juros?: number | null
          valor_multa?: number | null
          valor_original?: number
          valor_pago?: number | null
          valor_saldo?: never
        }
        Relationships: [
          {
            foreignKeyName: "contas_receber_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_complemento_id_fkey"
            columns: ["complemento_id"]
            isOneToOne: false
            referencedRelation: "os_complementos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contas_receber_parcela_pai_id_fkey"
            columns: ["parcela_pai_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
        ]
      }
      empresas: {
        Row: {
          ativo: boolean | null
          cnpj: string | null
          created_at: string | null
          id: string
          nome: string
          plano: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          cnpj?: string | null
          created_at?: string | null
          id?: string
          nome: string
          plano?: string | null
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean | null
          cnpj?: string | null
          created_at?: string | null
          id?: string
          nome?: string
          plano?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      entrada_notas: {
        Row: {
          ativo: boolean
          chave: string | null
          cnpj_emitente: string | null
          conta_pagar_id: string | null
          created_at: string
          created_by: string | null
          data_emissao: string | null
          data_vencimento: string | null
          filial_id: string | null
          fornecedor: string
          fornecedor_id: string | null
          id: string
          itens: NonNullable<Json>
          natureza_operacao: string | null
          numero_nf: string
          observacoes: string | null
          origem: string
          protocolo: string | null
          serie: string | null
          status: string
          totais: Json | null
          updated_at: string
          valor_total: number
          xml: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          chave?: string | null
          cnpj_emitente?: string | null
          conta_pagar_id?: string | null
          created_at?: string
          created_by?: string | null
          data_emissao?: string | null
          data_vencimento?: string | null
          filial_id?: string | null
          fornecedor: string
          fornecedor_id?: string | null
          id?: string
          itens?: NonNullable<Json>
          natureza_operacao?: string | null
          numero_nf: string
          observacoes?: string | null
          origem?: string
          protocolo?: string | null
          serie?: string | null
          status?: string
          totais?: Json | null
          updated_at?: string
          valor_total?: number
          xml?: string | null
        }
        Update: {
          ativo?: boolean
          chave?: string | null
          cnpj_emitente?: string | null
          conta_pagar_id?: string | null
          created_at?: string
          created_by?: string | null
          data_emissao?: string | null
          data_vencimento?: string | null
          filial_id?: string | null
          fornecedor?: string
          fornecedor_id?: string | null
          id?: string
          itens?: NonNullable<Json>
          natureza_operacao?: string | null
          numero_nf?: string
          observacoes?: string | null
          origem?: string
          protocolo?: string | null
          serie?: string | null
          status?: string
          totais?: Json | null
          updated_at?: string
          valor_total?: number
          xml?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entrada_notas_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entrada_notas_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entrada_notas_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
        ]
      }
      estoque_movimentacoes: {
        Row: {
          created_at: string
          filial_id: string
          id: string
          motivo: string | null
          peca_id: string
          quantidade_antes: number | null
          quantidade_delta: number
          quantidade_depois: number
          referencia_id: string | null
          referencia_tipo: string | null
          tipo: string
          usuario_id: string | null
          valor_custo_unitario: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filial_id: string
          id?: string
          motivo?: string | null
          peca_id: string
          quantidade_antes?: number | null
          quantidade_delta: number
          quantidade_depois: number
          referencia_id?: string | null
          referencia_tipo?: string | null
          tipo: string
          usuario_id?: string | null
          valor_custo_unitario?: number | null
        }
        Update: {
          created_at?: string
          filial_id?: string
          id?: string
          motivo?: string | null
          peca_id?: string
          quantidade_antes?: number | null
          quantidade_delta?: number
          quantidade_depois?: number
          referencia_id?: string | null
          referencia_tipo?: string | null
          tipo?: string
          usuario_id?: string | null
          valor_custo_unitario?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "estoque_movimentacoes_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentacoes_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "pecas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "estoque_movimentacoes_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "vw_pecas_area"
            referencedColumns: ["peca_id"]
          },
        ]
      }
      extrato_lancamentos: {
        Row: {
          chave: string
          conciliado_em: string | null
          conciliado_por: string | null
          conta: string
          created_at: string
          data: string
          descricao: string
          extrato_id: string
          filial_id: string
          id: string
          motivo: string | null
          movimentacao_id: string | null
          status: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          chave: string
          conciliado_em?: string | null
          conciliado_por?: string | null
          conta: string
          created_at?: string
          data: string
          descricao: string
          extrato_id: string
          filial_id: string
          id?: string
          motivo?: string | null
          movimentacao_id?: string | null
          status?: string
          valor: number
        }
        Update: {
          chave?: string
          conciliado_em?: string | null
          conciliado_por?: string | null
          conta?: string
          created_at?: string
          data?: string
          descricao?: string
          extrato_id?: string
          filial_id?: string
          id?: string
          motivo?: string | null
          movimentacao_id?: string | null
          status?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "extrato_lancamentos_extrato_id_fkey"
            columns: ["extrato_id"]
            isOneToOne: false
            referencedRelation: "extratos_bancarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extrato_lancamentos_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extrato_lancamentos_movimentacao_id_fkey"
            columns: ["movimentacao_id"]
            isOneToOne: false
            referencedRelation: "movimentacoes_caixa"
            referencedColumns: ["id"]
          },
        ]
      }
      extratos_bancarios: {
        Row: {
          arquivo: string | null
          banco: string | null
          conta: string
          created_at: string
          filial_id: string
          id: string
          importado_por: string | null
          periodo_ate: string | null
          periodo_de: string | null
          saldo_final: number | null
        }
        ComputedFields: never
        Insert: {
          arquivo?: string | null
          banco?: string | null
          conta: string
          created_at?: string
          filial_id: string
          id?: string
          importado_por?: string | null
          periodo_ate?: string | null
          periodo_de?: string | null
          saldo_final?: number | null
        }
        Update: {
          arquivo?: string | null
          banco?: string | null
          conta?: string
          created_at?: string
          filial_id?: string
          id?: string
          importado_por?: string | null
          periodo_ate?: string | null
          periodo_de?: string | null
          saldo_final?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "extratos_bancarios_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      fechamento_caixa: {
        Row: {
          created_at: string | null
          data_fechado: string | null
          data_fechamento: string
          data_reaberto: string | null
          detalhe: Json | null
          diferenca_caixa: number | null
          entradas_os: number | null
          entradas_outros: number | null
          fechado_por: string | null
          filial_id: string | null
          id: string
          motivo_reabertura: string | null
          observacoes: string | null
          reaberto_por: string | null
          saidas_despesas: number | null
          saidas_fornecedores: number | null
          saidas_impostos: number | null
          saidas_salarios: number | null
          saldo_anterior: number | null
          saldo_final: number | null
          saldo_fisico_informado: number | null
          status: string | null
          tipo: string
          total_entradas: number | null
          total_saidas: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data_fechado?: string | null
          data_fechamento: string
          data_reaberto?: string | null
          detalhe?: Json | null
          diferenca_caixa?: never
          entradas_os?: number | null
          entradas_outros?: number | null
          fechado_por?: string | null
          filial_id?: string | null
          id?: string
          motivo_reabertura?: string | null
          observacoes?: string | null
          reaberto_por?: string | null
          saidas_despesas?: number | null
          saidas_fornecedores?: number | null
          saidas_impostos?: number | null
          saidas_salarios?: number | null
          saldo_anterior?: number | null
          saldo_final?: never
          saldo_fisico_informado?: number | null
          status?: string | null
          tipo: string
          total_entradas?: number | null
          total_saidas?: number | null
        }
        Update: {
          created_at?: string | null
          data_fechado?: string | null
          data_fechamento?: string
          data_reaberto?: string | null
          detalhe?: Json | null
          diferenca_caixa?: never
          entradas_os?: number | null
          entradas_outros?: number | null
          fechado_por?: string | null
          filial_id?: string | null
          id?: string
          motivo_reabertura?: string | null
          observacoes?: string | null
          reaberto_por?: string | null
          saidas_despesas?: number | null
          saidas_fornecedores?: number | null
          saidas_impostos?: number | null
          saidas_salarios?: number | null
          saldo_anterior?: number | null
          saldo_final?: never
          saldo_fisico_informado?: number | null
          status?: string | null
          tipo?: string
          total_entradas?: number | null
          total_saidas?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "fechamento_caixa_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      filiais: {
        Row: {
          ativo: boolean | null
          cidade: string | null
          cnpj: string | null
          created_at: string | null
          empresa_id: string
          endereco: string | null
          id: string
          mecanico_ve_valores: boolean | null
          nome: string
          telefone: string | null
          uf: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          cidade?: string | null
          cnpj?: string | null
          created_at?: string | null
          empresa_id: string
          endereco?: string | null
          id?: string
          mecanico_ve_valores?: boolean | null
          nome: string
          telefone?: string | null
          uf?: string | null
          updated_at?: string | null
        }
        Update: {
          ativo?: boolean | null
          cidade?: string | null
          cnpj?: string | null
          created_at?: string | null
          empresa_id?: string
          endereco?: string | null
          id?: string
          mecanico_ve_valores?: boolean | null
          nome?: string
          telefone?: string | null
          uf?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "filiais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
        ]
      }
      fiscal_config: {
        Row: {
          ambiente: string
          cert_cnpj: string | null
          cert_emissor: string | null
          cert_enviado_em: string | null
          cert_enviado_por: string | null
          cert_serial: string | null
          cert_titular: string | null
          cert_valido_ate: string | null
          cert_valido_de: string | null
          cnpj: string | null
          filial_id: string
          uf: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ambiente?: string
          cert_cnpj?: string | null
          cert_emissor?: string | null
          cert_enviado_em?: string | null
          cert_enviado_por?: string | null
          cert_serial?: string | null
          cert_titular?: string | null
          cert_valido_ate?: string | null
          cert_valido_de?: string | null
          cnpj?: string | null
          filial_id: string
          uf?: string | null
          updated_at?: string
        }
        Update: {
          ambiente?: string
          cert_cnpj?: string | null
          cert_emissor?: string | null
          cert_enviado_em?: string | null
          cert_enviado_por?: string | null
          cert_serial?: string | null
          cert_titular?: string | null
          cert_valido_ate?: string | null
          cert_valido_de?: string | null
          cnpj?: string | null
          filial_id?: string
          uf?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fiscal_config_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: true
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      fornecedores: {
        Row: {
          ativo: boolean
          cnpj: string
          created_at: string
          email: string | null
          filial_id: string
          id: string
          ie: string | null
          municipio: string | null
          nome_fantasia: string | null
          razao_social: string
          telefone: string | null
          uf: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cnpj: string
          created_at?: string
          email?: string | null
          filial_id: string
          id?: string
          ie?: string | null
          municipio?: string | null
          nome_fantasia?: string | null
          razao_social: string
          telefone?: string | null
          uf?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          cnpj?: string
          created_at?: string
          email?: string | null
          filial_id?: string
          id?: string
          ie?: string | null
          municipio?: string | null
          nome_fantasia?: string | null
          razao_social?: string
          telefone?: string | null
          uf?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fornecedores_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      grupo_area: {
        Row: {
          area_id: string
          categoria: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          area_id: string
          categoria: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          area_id?: string
          categoria?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "grupo_area_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "areas_peca"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "grupo_area_area_id_fkey"
            columns: ["area_id"]
            isOneToOne: false
            referencedRelation: "vw_pecas_area"
            referencedColumns: ["area_id"]
          },
        ]
      }
      imp_hist_catalogo: {
        Row: {
          categoria: string
          codigo: string
          nome: string
          ocorrencias: number | null
          ultimo_uso: string | null
          valor_venda: number | null
        }
        ComputedFields: never
        Insert: {
          categoria: string
          codigo: string
          nome: string
          ocorrencias?: number | null
          ultimo_uso?: string | null
          valor_venda?: number | null
        }
        Update: {
          categoria?: string
          codigo?: string
          nome?: string
          ocorrencias?: number | null
          ultimo_uso?: string | null
          valor_venda?: number | null
        }
        Relationships: []
      }
      imp_hist_clientes: {
        Row: {
          bairro: string | null
          cep: string | null
          cidade: string | null
          codigo_origem: string
          complemento: string | null
          cpf_cnpj: string | null
          criado_em: string | null
          email: string | null
          endereco: string | null
          nome: string
          numero: string | null
          observacoes: string | null
          telefone: string | null
          telefone2: string | null
          tipo_pessoa: string | null
          uf: string | null
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          codigo_origem: string
          complemento?: string | null
          cpf_cnpj?: string | null
          criado_em?: string | null
          email?: string | null
          endereco?: string | null
          nome: string
          numero?: string | null
          observacoes?: string | null
          telefone?: string | null
          telefone2?: string | null
          tipo_pessoa?: string | null
          uf?: string | null
        }
        Update: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          codigo_origem?: string
          complemento?: string | null
          cpf_cnpj?: string | null
          criado_em?: string | null
          email?: string | null
          endereco?: string | null
          nome?: string
          numero?: string | null
          observacoes?: string | null
          telefone?: string | null
          telefone2?: string | null
          tipo_pessoa?: string | null
          uf?: string | null
        }
        Relationships: []
      }
      imp_hist_itens: {
        Row: {
          codigo: string | null
          descricao: string
          numero_origem: string
          ordem: number
          quantidade: number
          subtotal: number
          tipo: string
          valor_custo: number | null
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          codigo?: string | null
          descricao: string
          numero_origem: string
          ordem: number
          quantidade: number
          subtotal: number
          tipo: string
          valor_custo?: number | null
          valor_unitario: number
        }
        Update: {
          codigo?: string | null
          descricao?: string
          numero_origem?: string
          ordem?: number
          quantidade?: number
          subtotal?: number
          tipo?: string
          valor_custo?: number | null
          valor_unitario?: number
        }
        Relationships: []
      }
      imp_hist_os: {
        Row: {
          cliente_codigo_origem: string | null
          conferir: boolean
          data_abertura: string | null
          data_conclusao: string | null
          desconto: number | null
          km_entrada: number | null
          numero: string
          numero_origem: string
          obs_importacao: string | null
          observacoes: string | null
          placa: string | null
          tipo_atendimento: string | null
          total_geral: number | null
          total_mao_obra: number | null
          total_origem: number | null
          total_pecas: number | null
        }
        ComputedFields: never
        Insert: {
          cliente_codigo_origem?: string | null
          conferir?: boolean
          data_abertura?: string | null
          data_conclusao?: string | null
          desconto?: number | null
          km_entrada?: number | null
          numero: string
          numero_origem: string
          obs_importacao?: string | null
          observacoes?: string | null
          placa?: string | null
          tipo_atendimento?: string | null
          total_geral?: number | null
          total_mao_obra?: number | null
          total_origem?: number | null
          total_pecas?: number | null
        }
        Update: {
          cliente_codigo_origem?: string | null
          conferir?: boolean
          data_abertura?: string | null
          data_conclusao?: string | null
          desconto?: number | null
          km_entrada?: number | null
          numero?: string
          numero_origem?: string
          obs_importacao?: string | null
          observacoes?: string | null
          placa?: string | null
          tipo_atendimento?: string | null
          total_geral?: number | null
          total_mao_obra?: number | null
          total_origem?: number | null
          total_pecas?: number | null
        }
        Relationships: []
      }
      imp_hist_veiculos: {
        Row: {
          categoria: string | null
          cliente_codigo_origem: string | null
          combustivel: string | null
          is_diesel_leve: boolean
          marca: string | null
          modelo: string | null
          motorizacao: string | null
          placa: string
          quilometragem: number | null
        }
        ComputedFields: never
        Insert: {
          categoria?: string | null
          cliente_codigo_origem?: string | null
          combustivel?: string | null
          is_diesel_leve?: boolean
          marca?: string | null
          modelo?: string | null
          motorizacao?: string | null
          placa: string
          quilometragem?: number | null
        }
        Update: {
          categoria?: string | null
          cliente_codigo_origem?: string | null
          combustivel?: string | null
          is_diesel_leve?: boolean
          marca?: string | null
          modelo?: string | null
          motorizacao?: string | null
          placa?: string
          quilometragem?: number | null
        }
        Relationships: []
      }
      importacao_estoque_20261210: {
        Row: {
          aplicacoes: string | null
          carregado_em: string
          categoria: string | null
          codigo: string
          codigo_barras: string | null
          codigo_importacao: string | null
          codigo_similaridade: string | null
          fornecedor: string | null
          linha_planilha: number
          localizacao: string | null
          ncm: string | null
          nome: string
          quantidade_estoque: number | null
          quantidade_minima: number | null
          referencia_fabricante: string | null
          unidade: string | null
          valor_custo: number | null
          valor_venda: number | null
        }
        ComputedFields: never
        Insert: {
          aplicacoes?: string | null
          carregado_em?: string
          categoria?: string | null
          codigo: string
          codigo_barras?: string | null
          codigo_importacao?: string | null
          codigo_similaridade?: string | null
          fornecedor?: string | null
          linha_planilha: number
          localizacao?: string | null
          ncm?: string | null
          nome: string
          quantidade_estoque?: number | null
          quantidade_minima?: number | null
          referencia_fabricante?: string | null
          unidade?: string | null
          valor_custo?: number | null
          valor_venda?: number | null
        }
        Update: {
          aplicacoes?: string | null
          carregado_em?: string
          categoria?: string | null
          codigo?: string
          codigo_barras?: string | null
          codigo_importacao?: string | null
          codigo_similaridade?: string | null
          fornecedor?: string | null
          linha_planilha?: number
          localizacao?: string | null
          ncm?: string | null
          nome?: string
          quantidade_estoque?: number | null
          quantidade_minima?: number | null
          referencia_fabricante?: string | null
          unidade?: string | null
          valor_custo?: number | null
          valor_venda?: number | null
        }
        Relationships: []
      }
      inventario_itens: {
        Row: {
          aprovado: boolean
          contado_em: string | null
          contado_por: string | null
          divergencia: number | null
          estoque_mov_id: string | null
          filial_id: string | null
          id: string
          inventario_id: string
          modo_ajuste: string | null
          motivo_divergencia: string | null
          peca_id: string
          quantidade_contada: number | null
          recontagens: number
          saldo_sistema_snapshot: number | null
          valor_custo_snapshot: number | null
        }
        ComputedFields: never
        Insert: {
          aprovado?: boolean
          contado_em?: string | null
          contado_por?: string | null
          divergencia?: never
          estoque_mov_id?: string | null
          filial_id?: string | null
          id?: string
          inventario_id: string
          modo_ajuste?: string | null
          motivo_divergencia?: string | null
          peca_id: string
          quantidade_contada?: number | null
          recontagens?: number
          saldo_sistema_snapshot?: number | null
          valor_custo_snapshot?: number | null
        }
        Update: {
          aprovado?: boolean
          contado_em?: string | null
          contado_por?: string | null
          divergencia?: never
          estoque_mov_id?: string | null
          filial_id?: string | null
          id?: string
          inventario_id?: string
          modo_ajuste?: string | null
          motivo_divergencia?: string | null
          peca_id?: string
          quantidade_contada?: number | null
          recontagens?: number
          saldo_sistema_snapshot?: number | null
          valor_custo_snapshot?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inventario_itens_estoque_mov_id_fkey"
            columns: ["estoque_mov_id"]
            isOneToOne: false
            referencedRelation: "estoque_movimentacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventario_itens_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventario_itens_inventario_id_fkey"
            columns: ["inventario_id"]
            isOneToOne: false
            referencedRelation: "inventarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventario_itens_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "pecas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventario_itens_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "vw_pecas_area"
            referencedColumns: ["peca_id"]
          },
        ]
      }
      inventarios: {
        Row: {
          cancelado_em: string | null
          contagem_cega: boolean
          created_at: string
          criado_por: string | null
          escopo: string
          escopo_valor: string | null
          filial_id: string | null
          finalizado_em: string | null
          finalizado_por: string | null
          id: string
          nome: string
          observacoes: string | null
          revisao_em: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          cancelado_em?: string | null
          contagem_cega?: boolean
          created_at?: string
          criado_por?: string | null
          escopo: string
          escopo_valor?: string | null
          filial_id?: string | null
          finalizado_em?: string | null
          finalizado_por?: string | null
          id?: string
          nome: string
          observacoes?: string | null
          revisao_em?: string | null
          status?: string
        }
        Update: {
          cancelado_em?: string | null
          contagem_cega?: boolean
          created_at?: string
          criado_por?: string | null
          escopo?: string
          escopo_valor?: string | null
          filial_id?: string | null
          finalizado_em?: string | null
          finalizado_por?: string | null
          id?: string
          nome?: string
          observacoes?: string | null
          revisao_em?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventarios_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      marca_prazo_reposicao: {
        Row: {
          marca: string
          prazo_dias: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          marca: string
          prazo_dias: number
          updated_at?: string
        }
        Update: {
          marca?: string
          prazo_dias?: number
          updated_at?: string
        }
        Relationships: []
      }
      marketing_envios: {
        Row: {
          acao: string
          cliente_id: string
          created_at: string
          filial_id: string
          id: string
          referencia_id: string | null
          regra_id: string
          usuario_id: string | null
          veiculo_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          cliente_id: string
          created_at?: string
          filial_id: string
          id?: string
          referencia_id?: string | null
          regra_id: string
          usuario_id?: string | null
          veiculo_id?: string | null
        }
        Update: {
          acao?: string
          cliente_id?: string
          created_at?: string
          filial_id?: string
          id?: string
          referencia_id?: string | null
          regra_id?: string
          usuario_id?: string | null
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "marketing_envios_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_envios_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_envios_regra_id_fkey"
            columns: ["regra_id"]
            isOneToOne: false
            referencedRelation: "marketing_regras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_envios_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_regras: {
        Row: {
          ativo: boolean
          created_at: string
          deleted_at: string | null
          dias: number
          dias_max: number | null
          filial_id: string
          grupo_id: string | null
          id: string
          km_intervalo: number | null
          mensagem: string
          meta_template: Json | null
          nome: string
          publico: string | null
          repetir_dias: number
          servico_id: string | null
          servico_ids: string[] | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          deleted_at?: string | null
          dias: number
          dias_max?: number | null
          filial_id: string
          grupo_id?: string | null
          id?: string
          km_intervalo?: number | null
          mensagem: string
          meta_template?: Json | null
          nome: string
          publico?: string | null
          repetir_dias?: number
          servico_id?: string | null
          servico_ids?: string[] | null
          tipo: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          deleted_at?: string | null
          dias?: number
          dias_max?: number | null
          filial_id?: string
          grupo_id?: string | null
          id?: string
          km_intervalo?: number | null
          mensagem?: string
          meta_template?: Json | null
          nome?: string
          publico?: string | null
          repetir_dias?: number
          servico_id?: string | null
          servico_ids?: string[] | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketing_regras_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_regras_grupo_id_fkey"
            columns: ["grupo_id"]
            isOneToOne: false
            referencedRelation: "servico_grupos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketing_regras_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "catalogo_servicos"
            referencedColumns: ["id"]
          },
        ]
      }
      movimentacoes_caixa: {
        Row: {
          categoria: string
          comprovante_url: string | null
          conta_pagar_id: string | null
          conta_receber_id: string | null
          created_at: string | null
          created_by: string | null
          data_movimentacao: string | null
          descricao: string
          destino: string | null
          filial_id: string | null
          id: string
          observacoes: string | null
          origem: string
          os_id: string | null
          tipo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          categoria: string
          comprovante_url?: string | null
          conta_pagar_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          created_by?: string | null
          data_movimentacao?: string | null
          descricao: string
          destino?: string | null
          filial_id?: string | null
          id?: string
          observacoes?: string | null
          origem: string
          os_id?: string | null
          tipo: string
          valor: number
        }
        Update: {
          categoria?: string
          comprovante_url?: string | null
          conta_pagar_id?: string | null
          conta_receber_id?: string | null
          created_at?: string | null
          created_by?: string | null
          data_movimentacao?: string | null
          descricao?: string
          destino?: string | null
          filial_id?: string | null
          id?: string
          observacoes?: string | null
          origem?: string
          os_id?: string | null
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "movimentacoes_caixa_conta_pagar_id_fkey"
            columns: ["conta_pagar_id"]
            isOneToOne: false
            referencedRelation: "contas_pagar"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_caixa_conta_receber_id_fkey"
            columns: ["conta_receber_id"]
            isOneToOne: false
            referencedRelation: "contas_receber"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_caixa_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_caixa_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_caixa_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
        ]
      }
      nfe_vinculos: {
        Row: {
          codigo_fornecedor: string
          ean: string | null
          filial_id: string
          fornecedor_id: string
          id: string
          peca_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo_fornecedor: string
          ean?: string | null
          filial_id: string
          fornecedor_id: string
          id?: string
          peca_id: string
          updated_at?: string
        }
        Update: {
          codigo_fornecedor?: string
          ean?: string | null
          filial_id?: string
          fornecedor_id?: string
          id?: string
          peca_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "nfe_vinculos_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfe_vinculos_fornecedor_id_fkey"
            columns: ["fornecedor_id"]
            isOneToOne: false
            referencedRelation: "fornecedores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfe_vinculos_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "pecas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nfe_vinculos_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "vw_pecas_area"
            referencedColumns: ["peca_id"]
          },
        ]
      }
      notas_fiscais: {
        Row: {
          aliquota_iss: number | null
          base_calculo_iss: number | null
          cliente_cpf_cnpj: string
          cliente_email: string | null
          cliente_endereco: string | null
          cliente_id: string
          cliente_nome: string
          codigo_verificacao: string | null
          complemento_id: string | null
          created_at: string | null
          created_by: string | null
          data_cancelamento: string | null
          data_competencia: string | null
          data_emissao: string | null
          filial_id: string | null
          id: string
          link_nfe: string | null
          motivo_cancelamento: string | null
          motivo_erro: string | null
          numero_nfe: string | null
          observacoes: string | null
          os_id: string | null
          pdf_url: string | null
          protocolo: string | null
          serie: string | null
          status: string | null
          updated_at: string | null
          valor_desconto: number | null
          valor_iss: number | null
          valor_outras_deducoes: number | null
          valor_pecas: number | null
          valor_servicos: number
          valor_total_nfe: number
          xml_url: string | null
        }
        ComputedFields: never
        Insert: {
          aliquota_iss?: number | null
          base_calculo_iss?: number | null
          cliente_cpf_cnpj: string
          cliente_email?: string | null
          cliente_endereco?: string | null
          cliente_id: string
          cliente_nome: string
          codigo_verificacao?: string | null
          complemento_id?: string | null
          created_at?: string | null
          created_by?: string | null
          data_cancelamento?: string | null
          data_competencia?: string | null
          data_emissao?: string | null
          filial_id?: string | null
          id?: string
          link_nfe?: string | null
          motivo_cancelamento?: string | null
          motivo_erro?: string | null
          numero_nfe?: string | null
          observacoes?: string | null
          os_id?: string | null
          pdf_url?: string | null
          protocolo?: string | null
          serie?: string | null
          status?: string | null
          updated_at?: string | null
          valor_desconto?: number | null
          valor_iss?: number | null
          valor_outras_deducoes?: number | null
          valor_pecas?: number | null
          valor_servicos?: number
          valor_total_nfe: number
          xml_url?: string | null
        }
        Update: {
          aliquota_iss?: number | null
          base_calculo_iss?: number | null
          cliente_cpf_cnpj?: string
          cliente_email?: string | null
          cliente_endereco?: string | null
          cliente_id?: string
          cliente_nome?: string
          codigo_verificacao?: string | null
          complemento_id?: string | null
          created_at?: string | null
          created_by?: string | null
          data_cancelamento?: string | null
          data_competencia?: string | null
          data_emissao?: string | null
          filial_id?: string | null
          id?: string
          link_nfe?: string | null
          motivo_cancelamento?: string | null
          motivo_erro?: string | null
          numero_nfe?: string | null
          observacoes?: string | null
          os_id?: string | null
          pdf_url?: string | null
          protocolo?: string | null
          serie?: string | null
          status?: string | null
          updated_at?: string | null
          valor_desconto?: number | null
          valor_iss?: number | null
          valor_outras_deducoes?: number | null
          valor_pecas?: number | null
          valor_servicos?: number
          valor_total_nfe?: number
          xml_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notas_fiscais_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_complemento_id_fkey"
            columns: ["complemento_id"]
            isOneToOne: false
            referencedRelation: "os_complementos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notas_fiscais_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
        ]
      }
      numeracao_documentos: {
        Row: {
          ano: number
          filial_id: string
          tipo: string
          ultimo: number
        }
        ComputedFields: never
        Insert: {
          ano: number
          filial_id: string
          tipo: string
          ultimo?: number
        }
        Update: {
          ano?: number
          filial_id?: string
          tipo?: string
          ultimo?: number
        }
        Relationships: [
          {
            foreignKeyName: "numeracao_documentos_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      orcamento_itens: {
        Row: {
          codigo_peca: string | null
          created_at: string | null
          decidido_em: string | null
          decisao: string | null
          desconto_item: number | null
          fator_aplicado: number | null
          id: string
          motivo_recusa: string | null
          nome_servico: string
          orcamento_id: string
          ordem: number | null
          peca_id: string | null
          quantidade: number | null
          servico_id: string | null
          subtotal: number
          tempo_estimado: number
          tipo: string | null
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          codigo_peca?: string | null
          created_at?: string | null
          decidido_em?: string | null
          decisao?: string | null
          desconto_item?: number | null
          fator_aplicado?: number | null
          id?: string
          motivo_recusa?: string | null
          nome_servico: string
          orcamento_id: string
          ordem?: number | null
          peca_id?: string | null
          quantidade?: number | null
          servico_id?: string | null
          subtotal: number
          tempo_estimado: number
          tipo?: string | null
          valor_unitario: number
        }
        Update: {
          codigo_peca?: string | null
          created_at?: string | null
          decidido_em?: string | null
          decisao?: string | null
          desconto_item?: number | null
          fator_aplicado?: number | null
          id?: string
          motivo_recusa?: string | null
          nome_servico?: string
          orcamento_id?: string
          ordem?: number | null
          peca_id?: string | null
          quantidade?: number | null
          servico_id?: string | null
          subtotal?: number
          tempo_estimado?: number
          tipo?: string | null
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "orcamento_itens_orcamento_id_fkey"
            columns: ["orcamento_id"]
            isOneToOne: false
            referencedRelation: "orcamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orcamento_itens_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "pecas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orcamento_itens_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "vw_pecas_area"
            referencedColumns: ["peca_id"]
          },
          {
            foreignKeyName: "orcamento_itens_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "catalogo_servicos"
            referencedColumns: ["id"]
          },
        ]
      }
      orcamentos: {
        Row: {
          aprovado_em: string | null
          cliente_id: string | null
          condicao_pagamento: string | null
          convertido_em: string | null
          created_at: string | null
          created_by: string | null
          data_validade: string | null
          desconto: number | null
          enviado_em: string | null
          filial_id: string | null
          id: string
          numero: string
          observacoes: string | null
          observacoes_internas: string | null
          os_id: string | null
          status: string | null
          tempo_total_estimado: number | null
          total_geral: number | null
          total_mao_obra: number | null
          total_pecas: number | null
          updated_at: string | null
          validade_dias: number | null
          veiculo_id: string | null
        }
        ComputedFields: never
        Insert: {
          aprovado_em?: string | null
          cliente_id?: string | null
          condicao_pagamento?: string | null
          convertido_em?: string | null
          created_at?: string | null
          created_by?: string | null
          data_validade?: string | null
          desconto?: number | null
          enviado_em?: string | null
          filial_id?: string | null
          id?: string
          numero: string
          observacoes?: string | null
          observacoes_internas?: string | null
          os_id?: string | null
          status?: string | null
          tempo_total_estimado?: number | null
          total_geral?: number | null
          total_mao_obra?: number | null
          total_pecas?: number | null
          updated_at?: string | null
          validade_dias?: number | null
          veiculo_id?: string | null
        }
        Update: {
          aprovado_em?: string | null
          cliente_id?: string | null
          condicao_pagamento?: string | null
          convertido_em?: string | null
          created_at?: string | null
          created_by?: string | null
          data_validade?: string | null
          desconto?: number | null
          enviado_em?: string | null
          filial_id?: string | null
          id?: string
          numero?: string
          observacoes?: string | null
          observacoes_internas?: string | null
          os_id?: string | null
          status?: string | null
          tempo_total_estimado?: number | null
          total_geral?: number | null
          total_mao_obra?: number | null
          total_pecas?: number | null
          updated_at?: string | null
          validade_dias?: number | null
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orcamentos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orcamentos_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orcamentos_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orcamentos_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orcamentos_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      ordens_servico: {
        Row: {
          cliente_id: string | null
          conferir_importacao: boolean
          created_at: string | null
          created_by: string | null
          data_abertura: string | null
          data_conclusao: string | null
          data_faturamento: string | null
          data_prevista: string | null
          desconto: number | null
          filial_id: string | null
          id: string
          km_entrada: number | null
          km_saida: number | null
          mecanico_id: string | null
          numero: string
          numero_origem: string | null
          obs_importacao: string | null
          observacoes: string | null
          observacoes_internas: string | null
          orcamento_id: string | null
          origem: string | null
          prioridade: string | null
          status: string | null
          status_config_id: string | null
          tempo_total_estimado: number | null
          tempo_total_real: number | null
          tipo_atendimento: string | null
          total_geral: number | null
          total_mao_obra: number | null
          total_origem: number | null
          total_pecas: number | null
          updated_at: string | null
          veiculo_id: string | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          conferir_importacao?: boolean
          created_at?: string | null
          created_by?: string | null
          data_abertura?: string | null
          data_conclusao?: string | null
          data_faturamento?: string | null
          data_prevista?: string | null
          desconto?: number | null
          filial_id?: string | null
          id?: string
          km_entrada?: number | null
          km_saida?: number | null
          mecanico_id?: string | null
          numero: string
          numero_origem?: string | null
          obs_importacao?: string | null
          observacoes?: string | null
          observacoes_internas?: string | null
          orcamento_id?: string | null
          origem?: string | null
          prioridade?: string | null
          status?: string | null
          status_config_id?: string | null
          tempo_total_estimado?: number | null
          tempo_total_real?: number | null
          tipo_atendimento?: string | null
          total_geral?: number | null
          total_mao_obra?: number | null
          total_origem?: number | null
          total_pecas?: number | null
          updated_at?: string | null
          veiculo_id?: string | null
        }
        Update: {
          cliente_id?: string | null
          conferir_importacao?: boolean
          created_at?: string | null
          created_by?: string | null
          data_abertura?: string | null
          data_conclusao?: string | null
          data_faturamento?: string | null
          data_prevista?: string | null
          desconto?: number | null
          filial_id?: string | null
          id?: string
          km_entrada?: number | null
          km_saida?: number | null
          mecanico_id?: string | null
          numero?: string
          numero_origem?: string | null
          obs_importacao?: string | null
          observacoes?: string | null
          observacoes_internas?: string | null
          orcamento_id?: string | null
          origem?: string | null
          prioridade?: string | null
          status?: string | null
          status_config_id?: string | null
          tempo_total_estimado?: number | null
          tempo_total_real?: number | null
          tipo_atendimento?: string | null
          total_geral?: number | null
          total_mao_obra?: number | null
          total_origem?: number | null
          total_pecas?: number | null
          updated_at?: string | null
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ordens_servico_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordens_servico_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordens_servico_orcamento_id_fkey"
            columns: ["orcamento_id"]
            isOneToOne: false
            referencedRelation: "orcamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordens_servico_status_config_id_fkey"
            columns: ["status_config_id"]
            isOneToOne: false
            referencedRelation: "os_status_config"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordens_servico_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      os_aprovacoes_acrescimo: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          aprovado_por_id: string | null
          created_at: string | null
          enviado_email: boolean | null
          enviado_whatsapp: boolean | null
          expira_em: string | null
          filial_id: string | null
          id: string
          itens_acrescimo: Json | null
          motivo_reprovacao: string | null
          os_id: string
          percentual_acrescimo: number
          resposta_cliente: string | null
          status: string | null
          valor_novo: number
          valor_original: number
          whatsapp_enviado_em: string | null
        }
        ComputedFields: never
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          aprovado_por_id?: string | null
          created_at?: string | null
          enviado_email?: boolean | null
          enviado_whatsapp?: boolean | null
          expira_em?: string | null
          filial_id?: string | null
          id?: string
          itens_acrescimo?: Json | null
          motivo_reprovacao?: string | null
          os_id: string
          percentual_acrescimo: number
          resposta_cliente?: string | null
          status?: string | null
          valor_novo: number
          valor_original: number
          whatsapp_enviado_em?: string | null
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          aprovado_por_id?: string | null
          created_at?: string | null
          enviado_email?: boolean | null
          enviado_whatsapp?: boolean | null
          expira_em?: string | null
          filial_id?: string | null
          id?: string
          itens_acrescimo?: Json | null
          motivo_reprovacao?: string | null
          os_id?: string
          percentual_acrescimo?: number
          resposta_cliente?: string | null
          status?: string | null
          valor_novo?: number
          valor_original?: number
          whatsapp_enviado_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "os_aprovacoes_acrescimo_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_aprovacoes_acrescimo_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_aprovacoes_acrescimo_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
        ]
      }
      os_checklists: {
        Row: {
          atualizado_por: string | null
          ciencia_assinatura: string | null
          ciencia_em: string | null
          ciencia_nome: string | null
          concluido: boolean
          concluido_em: string | null
          created_at: string
          deleted_at: string | null
          filial_id: string | null
          fotos: NonNullable<Json>
          id: string
          modelo: NonNullable<Json>
          os_id: string
          preenchido_por: string | null
          respostas: NonNullable<Json>
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          atualizado_por?: string | null
          ciencia_assinatura?: string | null
          ciencia_em?: string | null
          ciencia_nome?: string | null
          concluido?: boolean
          concluido_em?: string | null
          created_at?: string
          deleted_at?: string | null
          filial_id?: string | null
          fotos?: NonNullable<Json>
          id?: string
          modelo: NonNullable<Json>
          os_id: string
          preenchido_por?: string | null
          respostas?: NonNullable<Json>
          tipo?: string
          updated_at?: string
        }
        Update: {
          atualizado_por?: string | null
          ciencia_assinatura?: string | null
          ciencia_em?: string | null
          ciencia_nome?: string | null
          concluido?: boolean
          concluido_em?: string | null
          created_at?: string
          deleted_at?: string | null
          filial_id?: string | null
          fotos?: NonNullable<Json>
          id?: string
          modelo?: NonNullable<Json>
          os_id?: string
          preenchido_por?: string | null
          respostas?: NonNullable<Json>
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "os_checklists_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_checklists_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_checklists_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
        ]
      }
      os_complemento_pecas: {
        Row: {
          complemento_id: string
          created_at: string | null
          id: string
          nome_peca: string
          peca_id: string | null
          quantidade: number | null
          subtotal: number
          valor_custo: number | null
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          complemento_id: string
          created_at?: string | null
          id?: string
          nome_peca: string
          peca_id?: string | null
          quantidade?: number | null
          subtotal: number
          valor_custo?: number | null
          valor_unitario: number
        }
        Update: {
          complemento_id?: string
          created_at?: string | null
          id?: string
          nome_peca?: string
          peca_id?: string | null
          quantidade?: number | null
          subtotal?: number
          valor_custo?: number | null
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "os_complemento_pecas_complemento_id_fkey"
            columns: ["complemento_id"]
            isOneToOne: false
            referencedRelation: "os_complementos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_complemento_pecas_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "pecas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_complemento_pecas_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "vw_pecas_area"
            referencedColumns: ["peca_id"]
          },
        ]
      }
      os_complemento_servicos: {
        Row: {
          complemento_id: string
          created_at: string | null
          id: string
          nome_servico: string
          quantidade: number | null
          servico_id: string | null
          status: string | null
          subtotal: number
          tempo_acumulado_segundos: number | null
          tempo_estimado: number
          tempo_real: number | null
          timer_iniciado_em: string | null
          timer_pausado_em: string | null
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          complemento_id: string
          created_at?: string | null
          id?: string
          nome_servico: string
          quantidade?: number | null
          servico_id?: string | null
          status?: string | null
          subtotal: number
          tempo_acumulado_segundos?: number | null
          tempo_estimado: number
          tempo_real?: number | null
          timer_iniciado_em?: string | null
          timer_pausado_em?: string | null
          valor_unitario: number
        }
        Update: {
          complemento_id?: string
          created_at?: string | null
          id?: string
          nome_servico?: string
          quantidade?: number | null
          servico_id?: string | null
          status?: string | null
          subtotal?: number
          tempo_acumulado_segundos?: number | null
          tempo_estimado?: number
          tempo_real?: number | null
          timer_iniciado_em?: string | null
          timer_pausado_em?: string | null
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "os_complemento_servicos_complemento_id_fkey"
            columns: ["complemento_id"]
            isOneToOne: false
            referencedRelation: "os_complementos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_complemento_servicos_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "catalogo_servicos"
            referencedColumns: ["id"]
          },
        ]
      }
      os_complementos: {
        Row: {
          aprovado_por_cliente: boolean | null
          created_at: string | null
          created_by: string | null
          data_aprovacao_cliente: string | null
          data_conclusao: string | null
          data_faturamento: string | null
          faturado_junto: boolean | null
          filial_id: string | null
          id: string
          mecanico_id: string | null
          motivo: string
          numero_complemento: string
          os_original_id: string
          requer_aprovacao_cliente: boolean | null
          status: string | null
          total_geral: number | null
          total_mao_obra: number | null
          total_pecas: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          aprovado_por_cliente?: boolean | null
          created_at?: string | null
          created_by?: string | null
          data_aprovacao_cliente?: string | null
          data_conclusao?: string | null
          data_faturamento?: string | null
          faturado_junto?: boolean | null
          filial_id?: string | null
          id?: string
          mecanico_id?: string | null
          motivo: string
          numero_complemento: string
          os_original_id: string
          requer_aprovacao_cliente?: boolean | null
          status?: string | null
          total_geral?: number | null
          total_mao_obra?: number | null
          total_pecas?: number | null
          updated_at?: string | null
        }
        Update: {
          aprovado_por_cliente?: boolean | null
          created_at?: string | null
          created_by?: string | null
          data_aprovacao_cliente?: string | null
          data_conclusao?: string | null
          data_faturamento?: string | null
          faturado_junto?: boolean | null
          filial_id?: string | null
          id?: string
          mecanico_id?: string | null
          motivo?: string
          numero_complemento?: string
          os_original_id?: string
          requer_aprovacao_cliente?: boolean | null
          status?: string | null
          total_geral?: number | null
          total_mao_obra?: number | null
          total_pecas?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "os_complementos_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_complementos_os_original_id_fkey"
            columns: ["os_original_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_complementos_os_original_id_fkey"
            columns: ["os_original_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
        ]
      }
      os_historico_alteracoes: {
        Row: {
          created_at: string | null
          dados_anterior: Json | null
          dados_novo: Json | null
          descricao: string
          diferenca_valor: number | null
          filial_id: string | null
          id: string
          motivo_alteracao: string | null
          os_id: string
          status_os_na_alteracao: string
          tipo_alteracao: string
          usuario_id: string | null
          usuario_nome: string
          usuario_role: string | null
          valor_anterior: number | null
          valor_novo: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          dados_anterior?: Json | null
          dados_novo?: Json | null
          descricao: string
          diferenca_valor?: never
          filial_id?: string | null
          id?: string
          motivo_alteracao?: string | null
          os_id: string
          status_os_na_alteracao: string
          tipo_alteracao: string
          usuario_id?: string | null
          usuario_nome: string
          usuario_role?: string | null
          valor_anterior?: number | null
          valor_novo?: number | null
        }
        Update: {
          created_at?: string | null
          dados_anterior?: Json | null
          dados_novo?: Json | null
          descricao?: string
          diferenca_valor?: never
          filial_id?: string | null
          id?: string
          motivo_alteracao?: string | null
          os_id?: string
          status_os_na_alteracao?: string
          tipo_alteracao?: string
          usuario_id?: string | null
          usuario_nome?: string
          usuario_role?: string | null
          valor_anterior?: number | null
          valor_novo?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "os_historico_alteracoes_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_historico_alteracoes_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_historico_alteracoes_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
        ]
      }
      os_pecas: {
        Row: {
          avulso: boolean
          codigo_origem: string | null
          created_at: string | null
          filial_id: string | null
          id: string
          nome_peca: string
          os_id: string
          peca_id: string | null
          quantidade: number | null
          subtotal: number
          valor_custo: number | null
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          avulso?: boolean
          codigo_origem?: string | null
          created_at?: string | null
          filial_id?: string | null
          id?: string
          nome_peca: string
          os_id: string
          peca_id?: string | null
          quantidade?: number | null
          subtotal: number
          valor_custo?: number | null
          valor_unitario: number
        }
        Update: {
          avulso?: boolean
          codigo_origem?: string | null
          created_at?: string | null
          filial_id?: string | null
          id?: string
          nome_peca?: string
          os_id?: string
          peca_id?: string | null
          quantidade?: number | null
          subtotal?: number
          valor_custo?: number | null
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "os_pecas_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_pecas_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_pecas_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_pecas_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "pecas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_pecas_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "vw_pecas_area"
            referencedColumns: ["peca_id"]
          },
        ]
      }
      os_responsaveis: {
        Row: {
          colaborador_id: string
          created_at: string
          filial_id: string
          id: string
          item_id: string | null
          item_tipo: string
          os_id: string
          papel: string
          rateio: number
        }
        ComputedFields: never
        Insert: {
          colaborador_id: string
          created_at?: string
          filial_id: string
          id?: string
          item_id?: string | null
          item_tipo: string
          os_id: string
          papel: string
          rateio?: number
        }
        Update: {
          colaborador_id?: string
          created_at?: string
          filial_id?: string
          id?: string
          item_id?: string | null
          item_tipo?: string
          os_id?: string
          papel?: string
          rateio?: number
        }
        Relationships: [
          {
            foreignKeyName: "os_responsaveis_colaborador_id_fkey"
            columns: ["colaborador_id"]
            isOneToOne: false
            referencedRelation: "colaboradores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_responsaveis_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_responsaveis_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_responsaveis_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
        ]
      }
      os_servicos: {
        Row: {
          codigo_origem: string | null
          created_at: string | null
          fator_complexidade: number | null
          filial_id: string | null
          id: string
          mecanico_timer_id: string | null
          motivo_pausa: string | null
          nome_servico: string
          ordem: number | null
          os_id: string
          quantidade: number | null
          servico_id: string | null
          status: string | null
          status_config_id: string | null
          subtotal: number
          tempo_acumulado_segundos: number | null
          tempo_estimado: number
          tempo_real: number | null
          timer_iniciado_em: string | null
          timer_pausado_em: string | null
          updated_at: string | null
          valor_custo: number | null
          valor_unitario: number
        }
        ComputedFields: never
        Insert: {
          codigo_origem?: string | null
          created_at?: string | null
          fator_complexidade?: number | null
          filial_id?: string | null
          id?: string
          mecanico_timer_id?: string | null
          motivo_pausa?: string | null
          nome_servico: string
          ordem?: number | null
          os_id: string
          quantidade?: number | null
          servico_id?: string | null
          status?: string | null
          status_config_id?: string | null
          subtotal: number
          tempo_acumulado_segundos?: number | null
          tempo_estimado: number
          tempo_real?: number | null
          timer_iniciado_em?: string | null
          timer_pausado_em?: string | null
          updated_at?: string | null
          valor_custo?: number | null
          valor_unitario: number
        }
        Update: {
          codigo_origem?: string | null
          created_at?: string | null
          fator_complexidade?: number | null
          filial_id?: string | null
          id?: string
          mecanico_timer_id?: string | null
          motivo_pausa?: string | null
          nome_servico?: string
          ordem?: number | null
          os_id?: string
          quantidade?: number | null
          servico_id?: string | null
          status?: string | null
          status_config_id?: string | null
          subtotal?: number
          tempo_acumulado_segundos?: number | null
          tempo_estimado?: number
          tempo_real?: number | null
          timer_iniciado_em?: string | null
          timer_pausado_em?: string | null
          updated_at?: string | null
          valor_custo?: number | null
          valor_unitario?: number
        }
        Relationships: [
          {
            foreignKeyName: "os_servicos_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_servicos_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_servicos_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_servicos_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "catalogo_servicos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_servicos_status_config_id_fkey"
            columns: ["status_config_id"]
            isOneToOne: false
            referencedRelation: "os_status_config"
            referencedColumns: ["id"]
          },
        ]
      }
      os_status_config: {
        Row: {
          ativo: boolean
          cor: string
          created_at: string
          fase: string
          id: string
          nome: string
          ordem: number
          padrao: boolean
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cor?: string
          created_at?: string
          fase: string
          id?: string
          nome: string
          ordem?: number
          padrao?: boolean
          tipo: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          cor?: string
          created_at?: string
          fase?: string
          id?: string
          nome?: string
          ordem?: number
          padrao?: boolean
          tipo?: string
          updated_at?: string
        }
        Relationships: []
      }
      os_status_historico: {
        Row: {
          entrou_em: string
          id: number
          origem: string
          os_id: string
          status: string
          status_config_id: string | null
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          entrou_em?: string
          id?: never
          origem?: string
          os_id: string
          status: string
          status_config_id?: string | null
          usuario_id?: string | null
        }
        Update: {
          entrou_em?: string
          id?: never
          origem?: string
          os_id?: string
          status?: string
          status_config_id?: string | null
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "os_status_historico_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_status_historico_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "os_status_historico_status_config_id_fkey"
            columns: ["status_config_id"]
            isOneToOne: false
            referencedRelation: "os_status_config"
            referencedColumns: ["id"]
          },
        ]
      }
      pecas: {
        Row: {
          aplicacoes: string | null
          ativo: boolean | null
          busca_texto: string | null
          categoria: string | null
          codigo: string
          codigo_barras: string | null
          codigo_importacao: string | null
          codigo_similaridade: string | null
          created_at: string | null
          data_ultima_compra: string | null
          data_ultima_venda: string | null
          descricao: string | null
          filial_id: string | null
          fornecedor: string | null
          id: string
          informacao_complementar: string | null
          localizacao: string | null
          marca: string | null
          markup_percentual: number | null
          ncm: string | null
          nome: string
          quantidade_estoque: number | null
          quantidade_minima: number | null
          referencia_fabricante: string | null
          tem_estoque: boolean | null
          unidade: string | null
          updated_at: string | null
          valor_custo: number | null
          valor_venda: number | null
        }
        ComputedFields: never
        Insert: {
          aplicacoes?: string | null
          ativo?: boolean | null
          busca_texto?: string | null
          categoria?: string | null
          codigo: string
          codigo_barras?: string | null
          codigo_importacao?: string | null
          codigo_similaridade?: string | null
          created_at?: string | null
          data_ultima_compra?: string | null
          data_ultima_venda?: string | null
          descricao?: string | null
          filial_id?: string | null
          fornecedor?: string | null
          id?: string
          informacao_complementar?: string | null
          localizacao?: string | null
          marca?: string | null
          markup_percentual?: number | null
          ncm?: string | null
          nome: string
          quantidade_estoque?: number | null
          quantidade_minima?: number | null
          referencia_fabricante?: string | null
          tem_estoque?: never
          unidade?: string | null
          updated_at?: string | null
          valor_custo?: number | null
          valor_venda?: number | null
        }
        Update: {
          aplicacoes?: string | null
          ativo?: boolean | null
          busca_texto?: string | null
          categoria?: string | null
          codigo?: string
          codigo_barras?: string | null
          codigo_importacao?: string | null
          codigo_similaridade?: string | null
          created_at?: string | null
          data_ultima_compra?: string | null
          data_ultima_venda?: string | null
          descricao?: string | null
          filial_id?: string | null
          fornecedor?: string | null
          id?: string
          informacao_complementar?: string | null
          localizacao?: string | null
          marca?: string | null
          markup_percentual?: number | null
          ncm?: string | null
          nome?: string
          quantidade_estoque?: number | null
          quantidade_minima?: number | null
          referencia_fabricante?: string | null
          tem_estoque?: never
          unidade?: string | null
          updated_at?: string | null
          valor_custo?: number | null
          valor_venda?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pecas_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      pecas_backup_20261210: {
        Row: {
          aplicacoes: string | null
          ativo: boolean | null
          categoria: string | null
          codigo: string | null
          codigo_barras: string | null
          codigo_importacao: string | null
          codigo_similaridade: string | null
          created_at: string | null
          descricao: string | null
          filial_id: string | null
          fornecedor: string | null
          id: string | null
          informacao_complementar: string | null
          localizacao: string | null
          markup_percentual: number | null
          ncm: string | null
          nome: string | null
          quantidade_estoque: number | null
          quantidade_minima: number | null
          referencia_fabricante: string | null
          unidade: string | null
          updated_at: string | null
          valor_custo: number | null
          valor_venda: number | null
        }
        ComputedFields: never
        Insert: {
          aplicacoes?: string | null
          ativo?: boolean | null
          categoria?: string | null
          codigo?: string | null
          codigo_barras?: string | null
          codigo_importacao?: string | null
          codigo_similaridade?: string | null
          created_at?: string | null
          descricao?: string | null
          filial_id?: string | null
          fornecedor?: string | null
          id?: string | null
          informacao_complementar?: string | null
          localizacao?: string | null
          markup_percentual?: number | null
          ncm?: string | null
          nome?: string | null
          quantidade_estoque?: number | null
          quantidade_minima?: number | null
          referencia_fabricante?: string | null
          unidade?: string | null
          updated_at?: string | null
          valor_custo?: number | null
          valor_venda?: number | null
        }
        Update: {
          aplicacoes?: string | null
          ativo?: boolean | null
          categoria?: string | null
          codigo?: string | null
          codigo_barras?: string | null
          codigo_importacao?: string | null
          codigo_similaridade?: string | null
          created_at?: string | null
          descricao?: string | null
          filial_id?: string | null
          fornecedor?: string | null
          id?: string | null
          informacao_complementar?: string | null
          localizacao?: string | null
          markup_percentual?: number | null
          ncm?: string | null
          nome?: string | null
          quantidade_estoque?: number | null
          quantidade_minima?: number | null
          referencia_fabricante?: string | null
          unidade?: string | null
          updated_at?: string | null
          valor_custo?: number | null
          valor_venda?: number | null
        }
        Relationships: []
      }
      pecas_backup_20261210_est: {
        Row: {
          aplicacoes: string | null
          ativo: boolean | null
          busca_texto: string | null
          categoria: string | null
          codigo: string | null
          codigo_barras: string | null
          codigo_importacao: string | null
          codigo_similaridade: string | null
          created_at: string | null
          descricao: string | null
          filial_id: string | null
          fornecedor: string | null
          id: string | null
          informacao_complementar: string | null
          localizacao: string | null
          markup_percentual: number | null
          ncm: string | null
          nome: string | null
          quantidade_estoque: number | null
          quantidade_minima: number | null
          referencia_fabricante: string | null
          tem_estoque: boolean | null
          unidade: string | null
          updated_at: string | null
          valor_custo: number | null
          valor_venda: number | null
        }
        ComputedFields: never
        Insert: {
          aplicacoes?: string | null
          ativo?: boolean | null
          busca_texto?: string | null
          categoria?: string | null
          codigo?: string | null
          codigo_barras?: string | null
          codigo_importacao?: string | null
          codigo_similaridade?: string | null
          created_at?: string | null
          descricao?: string | null
          filial_id?: string | null
          fornecedor?: string | null
          id?: string | null
          informacao_complementar?: string | null
          localizacao?: string | null
          markup_percentual?: number | null
          ncm?: string | null
          nome?: string | null
          quantidade_estoque?: number | null
          quantidade_minima?: number | null
          referencia_fabricante?: string | null
          tem_estoque?: boolean | null
          unidade?: string | null
          updated_at?: string | null
          valor_custo?: number | null
          valor_venda?: number | null
        }
        Update: {
          aplicacoes?: string | null
          ativo?: boolean | null
          busca_texto?: string | null
          categoria?: string | null
          codigo?: string | null
          codigo_barras?: string | null
          codigo_importacao?: string | null
          codigo_similaridade?: string | null
          created_at?: string | null
          descricao?: string | null
          filial_id?: string | null
          fornecedor?: string | null
          id?: string | null
          informacao_complementar?: string | null
          localizacao?: string | null
          markup_percentual?: number | null
          ncm?: string | null
          nome?: string | null
          quantidade_estoque?: number | null
          quantidade_minima?: number | null
          referencia_fabricante?: string | null
          tem_estoque?: boolean | null
          unidade?: string | null
          updated_at?: string | null
          valor_custo?: number | null
          valor_venda?: number | null
        }
        Relationships: []
      }
      pecas_backup_20261210_marca: {
        Row: {
          aplicacoes: string | null
          ativo: boolean | null
          busca_texto: string | null
          categoria: string | null
          codigo: string | null
          codigo_barras: string | null
          codigo_importacao: string | null
          codigo_similaridade: string | null
          created_at: string | null
          data_ultima_compra: string | null
          data_ultima_venda: string | null
          descricao: string | null
          filial_id: string | null
          fornecedor: string | null
          id: string | null
          informacao_complementar: string | null
          localizacao: string | null
          markup_percentual: number | null
          ncm: string | null
          nome: string | null
          quantidade_estoque: number | null
          quantidade_minima: number | null
          referencia_fabricante: string | null
          tem_estoque: boolean | null
          unidade: string | null
          updated_at: string | null
          valor_custo: number | null
          valor_venda: number | null
        }
        ComputedFields: never
        Insert: {
          aplicacoes?: string | null
          ativo?: boolean | null
          busca_texto?: string | null
          categoria?: string | null
          codigo?: string | null
          codigo_barras?: string | null
          codigo_importacao?: string | null
          codigo_similaridade?: string | null
          created_at?: string | null
          data_ultima_compra?: string | null
          data_ultima_venda?: string | null
          descricao?: string | null
          filial_id?: string | null
          fornecedor?: string | null
          id?: string | null
          informacao_complementar?: string | null
          localizacao?: string | null
          markup_percentual?: number | null
          ncm?: string | null
          nome?: string | null
          quantidade_estoque?: number | null
          quantidade_minima?: number | null
          referencia_fabricante?: string | null
          tem_estoque?: boolean | null
          unidade?: string | null
          updated_at?: string | null
          valor_custo?: number | null
          valor_venda?: number | null
        }
        Update: {
          aplicacoes?: string | null
          ativo?: boolean | null
          busca_texto?: string | null
          categoria?: string | null
          codigo?: string | null
          codigo_barras?: string | null
          codigo_importacao?: string | null
          codigo_similaridade?: string | null
          created_at?: string | null
          data_ultima_compra?: string | null
          data_ultima_venda?: string | null
          descricao?: string | null
          filial_id?: string | null
          fornecedor?: string | null
          id?: string | null
          informacao_complementar?: string | null
          localizacao?: string | null
          markup_percentual?: number | null
          ncm?: string | null
          nome?: string | null
          quantidade_estoque?: number | null
          quantidade_minima?: number | null
          referencia_fabricante?: string | null
          tem_estoque?: boolean | null
          unidade?: string | null
          updated_at?: string | null
          valor_custo?: number | null
          valor_venda?: number | null
        }
        Relationships: []
      }
      pesquisas_satisfacao: {
        Row: {
          ces: number | null
          clicou_google_em: string | null
          clicou_site_em: string | null
          cliente_id: string | null
          comentario: string | null
          created_at: string
          enviada_em: string | null
          enviada_por: string | null
          expira_em: string
          filial_id: string
          id: string
          nota_atendimento: number | null
          nota_prazo: number | null
          nota_preco: number | null
          nota_qualidade: number | null
          nps: number | null
          origem: string
          os_id: string
          respondida_em: string | null
          status: string
          token: string
          tratado_em: string | null
          tratado_por: string | null
          tratamento: string | null
          tratamento_obs: string | null
        }
        ComputedFields: never
        Insert: {
          ces?: number | null
          clicou_google_em?: string | null
          clicou_site_em?: string | null
          cliente_id?: string | null
          comentario?: string | null
          created_at?: string
          enviada_em?: string | null
          enviada_por?: string | null
          expira_em?: string
          filial_id: string
          id?: string
          nota_atendimento?: number | null
          nota_prazo?: number | null
          nota_preco?: number | null
          nota_qualidade?: number | null
          nps?: number | null
          origem?: string
          os_id: string
          respondida_em?: string | null
          status?: string
          token?: string
          tratado_em?: string | null
          tratado_por?: string | null
          tratamento?: string | null
          tratamento_obs?: string | null
        }
        Update: {
          ces?: number | null
          clicou_google_em?: string | null
          clicou_site_em?: string | null
          cliente_id?: string | null
          comentario?: string | null
          created_at?: string
          enviada_em?: string | null
          enviada_por?: string | null
          expira_em?: string
          filial_id?: string
          id?: string
          nota_atendimento?: number | null
          nota_prazo?: number | null
          nota_preco?: number | null
          nota_qualidade?: number | null
          nps?: number | null
          origem?: string
          os_id?: string
          respondida_em?: string | null
          status?: string
          token?: string
          tratado_em?: string | null
          tratado_por?: string | null
          tratamento?: string | null
          tratamento_obs?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pesquisas_satisfacao_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pesquisas_satisfacao_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pesquisas_satisfacao_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pesquisas_satisfacao_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "os_completa"
            referencedColumns: ["id"]
          },
        ]
      }
      servico_grupo_itens: {
        Row: {
          created_at: string
          filial_id: string
          grupo_id: string
          servico_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filial_id: string
          grupo_id: string
          servico_id: string
        }
        Update: {
          created_at?: string
          filial_id?: string
          grupo_id?: string
          servico_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "servico_grupo_itens_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "servico_grupo_itens_grupo_id_fkey"
            columns: ["grupo_id"]
            isOneToOne: false
            referencedRelation: "servico_grupos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "servico_grupo_itens_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "catalogo_servicos"
            referencedColumns: ["id"]
          },
        ]
      }
      servico_grupos: {
        Row: {
          created_at: string
          deleted_at: string | null
          filial_id: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          filial_id: string
          id?: string
          nome: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          filial_id?: string
          id?: string
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "servico_grupos_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      servico_inteligencia_ignorar: {
        Row: {
          created_at: string
          filial_id: string
          servico_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filial_id: string
          servico_id: string
        }
        Update: {
          created_at?: string
          filial_id?: string
          servico_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "servico_inteligencia_ignorar_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "servico_inteligencia_ignorar_servico_id_fkey"
            columns: ["servico_id"]
            isOneToOne: false
            referencedRelation: "catalogo_servicos"
            referencedColumns: ["id"]
          },
        ]
      }
      sugestoes_compra: {
        Row: {
          created_at: string
          criado_por: string | null
          encerrada_em: string | null
          filial_id: string | null
          id: string
          observacoes: string | null
          status: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criado_por?: string | null
          encerrada_em?: string | null
          filial_id?: string | null
          id?: string
          observacoes?: string | null
          status?: string
          titulo: string
        }
        Update: {
          created_at?: string
          criado_por?: string | null
          encerrada_em?: string | null
          filial_id?: string | null
          id?: string
          observacoes?: string | null
          status?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "sugestoes_compra_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      sugestoes_compra_itens: {
        Row: {
          comprado_em: string | null
          created_at: string
          custo_unitario: number | null
          entrada_nota_id: string | null
          filial_id: string | null
          fornecedor_sugerido: string | null
          id: string
          marca: string | null
          minimo_na_geracao: number | null
          motivo: string
          peca_id: string
          quantidade_aprovada: number | null
          quantidade_comprada: number | null
          quantidade_sugerida: number | null
          saldo_na_geracao: number | null
          status: string
          sugestao_id: string
          total_estimado: number | null
        }
        ComputedFields: never
        Insert: {
          comprado_em?: string | null
          created_at?: string
          custo_unitario?: number | null
          entrada_nota_id?: string | null
          filial_id?: string | null
          fornecedor_sugerido?: string | null
          id?: string
          marca?: string | null
          minimo_na_geracao?: number | null
          motivo: string
          peca_id: string
          quantidade_aprovada?: number | null
          quantidade_comprada?: number | null
          quantidade_sugerida?: number | null
          saldo_na_geracao?: number | null
          status?: string
          sugestao_id: string
          total_estimado?: never
        }
        Update: {
          comprado_em?: string | null
          created_at?: string
          custo_unitario?: number | null
          entrada_nota_id?: string | null
          filial_id?: string | null
          fornecedor_sugerido?: string | null
          id?: string
          marca?: string | null
          minimo_na_geracao?: number | null
          motivo?: string
          peca_id?: string
          quantidade_aprovada?: number | null
          quantidade_comprada?: number | null
          quantidade_sugerida?: number | null
          saldo_na_geracao?: number | null
          status?: string
          sugestao_id?: string
          total_estimado?: never
        }
        Relationships: [
          {
            foreignKeyName: "sugestoes_compra_itens_entrada_nota_id_fkey"
            columns: ["entrada_nota_id"]
            isOneToOne: false
            referencedRelation: "entrada_notas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sugestoes_compra_itens_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sugestoes_compra_itens_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "pecas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sugestoes_compra_itens_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "vw_pecas_area"
            referencedColumns: ["peca_id"]
          },
          {
            foreignKeyName: "sugestoes_compra_itens_sugestao_id_fkey"
            columns: ["sugestao_id"]
            isOneToOne: false
            referencedRelation: "sugestoes_compra"
            referencedColumns: ["id"]
          },
        ]
      }
      usuario_perfis: {
        Row: {
          ativo: boolean | null
          created_at: string | null
          empresa_id: string
          filiais_permitidas: string[] | null
          filial_id: string | null
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          created_at?: string | null
          empresa_id: string
          filiais_permitidas?: string[] | null
          filial_id?: string | null
          id?: string
          role: string
          user_id: string
        }
        Update: {
          ativo?: boolean | null
          created_at?: string | null
          empresa_id?: string
          filiais_permitidas?: string[] | null
          filial_id?: string | null
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "usuario_perfis_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: false
            referencedRelation: "empresas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuario_perfis_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      veiculos: {
        Row: {
          ano: number | null
          ano_modelo: number | null
          ativo: boolean | null
          categoria: string | null
          chassi: string | null
          cliente_id: string | null
          combustivel: string | null
          cor: string | null
          created_at: string | null
          dados_api: Json | null
          filial_id: string | null
          id: string
          is_diesel_leve: boolean | null
          marca: string | null
          modelo: string | null
          motorizacao: string | null
          observacoes: string | null
          origem: string | null
          placa: string
          quilometragem: number | null
          renavam: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          ano_modelo?: number | null
          ativo?: boolean | null
          categoria?: string | null
          chassi?: string | null
          cliente_id?: string | null
          combustivel?: string | null
          cor?: string | null
          created_at?: string | null
          dados_api?: Json | null
          filial_id?: string | null
          id?: string
          is_diesel_leve?: boolean | null
          marca?: string | null
          modelo?: string | null
          motorizacao?: string | null
          observacoes?: string | null
          origem?: string | null
          placa: string
          quilometragem?: number | null
          renavam?: string | null
          updated_at?: string | null
        }
        Update: {
          ano?: number | null
          ano_modelo?: number | null
          ativo?: boolean | null
          categoria?: string | null
          chassi?: string | null
          cliente_id?: string | null
          combustivel?: string | null
          cor?: string | null
          created_at?: string | null
          dados_api?: Json | null
          filial_id?: string | null
          id?: string
          is_diesel_leve?: boolean | null
          marca?: string | null
          modelo?: string | null
          motorizacao?: string | null
          observacoes?: string | null
          origem?: string | null
          placa?: string
          quilometragem?: number | null
          renavam?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "veiculos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "veiculos_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_contatos: {
        Row: {
          cliente_id: string | null
          created_at: string
          enviadas: number
          filial_id: string
          id: string
          ja_era_cliente: boolean
          nao_lidas: number
          nome_whatsapp: string | null
          origem: string
          origem_detalhe: string | null
          origem_id: string | null
          origem_por: string
          primeira_mensagem: string | null
          primeira_resposta_em: string | null
          primeiro_contato_em: string
          recebidas: number
          telefone: string | null
          ultimo_contato_em: string
          updated_at: string
          wa_id: string
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          created_at?: string
          enviadas?: number
          filial_id: string
          id?: string
          ja_era_cliente?: boolean
          nao_lidas?: number
          nome_whatsapp?: string | null
          origem?: string
          origem_detalhe?: string | null
          origem_id?: string | null
          origem_por?: string
          primeira_mensagem?: string | null
          primeira_resposta_em?: string | null
          primeiro_contato_em: string
          recebidas?: number
          telefone?: string | null
          ultimo_contato_em: string
          updated_at?: string
          wa_id: string
        }
        Update: {
          cliente_id?: string | null
          created_at?: string
          enviadas?: number
          filial_id?: string
          id?: string
          ja_era_cliente?: boolean
          nao_lidas?: number
          nome_whatsapp?: string | null
          origem?: string
          origem_detalhe?: string | null
          origem_id?: string | null
          origem_por?: string
          primeira_mensagem?: string | null
          primeira_resposta_em?: string | null
          primeiro_contato_em?: string
          recebidas?: number
          telefone?: string | null
          ultimo_contato_em?: string
          updated_at?: string
          wa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_contatos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_contatos_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_contatos_origem_id_fkey"
            columns: ["origem_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_origens"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_mensagens: {
        Row: {
          ack: number | null
          contato_id: string
          created_at: string
          direcao: string
          enviada_em: string
          erro: string | null
          filial_id: string
          id: string
          tem_midia: boolean
          texto: string | null
          tipo: string
          waha_id: string
        }
        ComputedFields: never
        Insert: {
          ack?: number | null
          contato_id: string
          created_at?: string
          direcao: string
          enviada_em: string
          erro?: string | null
          filial_id: string
          id?: string
          tem_midia?: boolean
          texto?: string | null
          tipo?: string
          waha_id: string
        }
        Update: {
          ack?: number | null
          contato_id?: string
          created_at?: string
          direcao?: string
          enviada_em?: string
          erro?: string | null
          filial_id?: string
          id?: string
          tem_midia?: boolean
          texto?: string | null
          tipo?: string
          waha_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_mensagens_contato_id_fkey"
            columns: ["contato_id"]
            isOneToOne: false
            referencedRelation: "whatsapp_contatos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_mensagens_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_origens: {
        Row: {
          ativo: boolean
          codigo: string | null
          created_at: string
          deleted_at: string | null
          filial_id: string
          id: string
          mensagem: string | null
          nome: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          codigo?: string | null
          created_at?: string
          deleted_at?: string | null
          filial_id: string
          id?: string
          mensagem?: string | null
          nome: string
        }
        Update: {
          ativo?: boolean
          codigo?: string | null
          created_at?: string
          deleted_at?: string | null
          filial_id?: string
          id?: string
          mensagem?: string | null
          nome?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_origens_filial_id_fkey"
            columns: ["filial_id"]
            isOneToOne: false
            referencedRelation: "filiais"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      alertas_vencimento: {
        Row: {
          cliente_nome: string | null
          data_vencimento: string | null
          dias_atraso: number | null
          id: string | null
          numero_documento: string | null
          situacao: string | null
          tipo: string | null
          valor_saldo: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      os_completa: {
        Row: {
          cliente_id: string | null
          created_at: string | null
          data_abertura: string | null
          data_conclusao: string | null
          data_faturamento: string | null
          data_prevista: string | null
          id: string | null
          mecanico_id: string | null
          numero: string | null
          prioridade: string | null
          status: string | null
          tempo_total_estimado: number | null
          tempo_total_real: number | null
          valor_complementos: number | null
          valor_original: number | null
          valor_total_real: number | null
          veiculo_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "ordens_servico_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordens_servico_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      posicao_financeira: {
        Row: {
          qtd_titulos_pagar: number | null
          qtd_titulos_receber: number | null
          saldo_caixa_atual: number | null
          total_a_pagar: number | null
          total_a_receber: number | null
          total_atrasado_pagar: number | null
          total_atrasado_receber: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_pecas_area: {
        Row: {
          area_id: string | null
          area_nome: string | null
          area_ordem: number | null
          categoria: string | null
          peca_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      abrir_os_rapida: {
        Args: {
          p_ano?: number
          p_cliente_id?: string
          p_cliente_nome?: string
          p_cliente_telefone?: string
          p_data_prevista?: string
          p_km?: number
          p_marca?: string
          p_modelo?: string
          p_permitir_duplicada?: boolean
          p_placa: string
          p_prioridade?: string
          p_reclamacao?: string
        }
        Returns: Json
      }
      ajustar_estoque: {
        Args: {
          p_delta?: number
          p_motivo?: string
          p_nova_quantidade?: number
          p_peca_id: string
          p_ref_id?: string
          p_ref_tipo?: string
          p_tipo?: string
        }
        Returns: {
          created_at: string
          filial_id: string
          id: string
          motivo: string | null
          peca_id: string
          quantidade_antes: number | null
          quantidade_delta: number
          quantidade_depois: number
          referencia_id: string | null
          referencia_tipo: string | null
          tipo: string
          usuario_id: string | null
          valor_custo_unitario: number | null
        }
        SetofOptions: {
          from: "*"
          to: "estoque_movimentacoes"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      buscar_os: {
        Args: {
          p_area_peca?: string
          p_ate?: string
          p_campo?: string
          p_categoria_servico?: string
          p_cliente?: string
          p_de?: string
          p_grupo_peca?: string
          p_item?: string
          p_status?: string
          p_texto?: string
          p_tipo?: string
        }
        Returns: {
          cliente_id: string | null
          conferir_importacao: boolean
          created_at: string | null
          created_by: string | null
          data_abertura: string | null
          data_conclusao: string | null
          data_faturamento: string | null
          data_prevista: string | null
          desconto: number | null
          filial_id: string | null
          id: string
          km_entrada: number | null
          km_saida: number | null
          mecanico_id: string | null
          numero: string
          numero_origem: string | null
          obs_importacao: string | null
          observacoes: string | null
          observacoes_internas: string | null
          orcamento_id: string | null
          origem: string | null
          prioridade: string | null
          status: string | null
          status_config_id: string | null
          tempo_total_estimado: number | null
          tempo_total_real: number | null
          tipo_atendimento: string | null
          total_geral: number | null
          total_mao_obra: number | null
          total_origem: number | null
          total_pecas: number | null
          updated_at: string | null
          veiculo_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "ordens_servico"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      buscar_pecas: {
        Args: { apenas_ativas?: boolean; q?: string }
        Returns: {
          aplicacoes: string | null
          ativo: boolean | null
          busca_texto: string | null
          categoria: string | null
          codigo: string
          codigo_barras: string | null
          codigo_importacao: string | null
          codigo_similaridade: string | null
          created_at: string | null
          data_ultima_compra: string | null
          data_ultima_venda: string | null
          descricao: string | null
          filial_id: string | null
          fornecedor: string | null
          id: string
          informacao_complementar: string | null
          localizacao: string | null
          marca: string | null
          markup_percentual: number | null
          ncm: string | null
          nome: string
          quantidade_estoque: number | null
          quantidade_minima: number | null
          referencia_fabricante: string | null
          tem_estoque: boolean | null
          unidade: string | null
          updated_at: string | null
          valor_custo: number | null
          valor_venda: number | null
        }[]
        SetofOptions: {
          from: "*"
          to: "pecas"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      buscar_pecas_por_codigos: {
        Args: { p_codigos: string[] }
        Returns: {
          campo: string
          entrada: string
          peca_id: string
        }[]
      }
      caixa_dia_esta_fechado: {
        Args: { p_filial: string; p_quando: string }
        Returns: boolean
      }
      caixa_fechar: {
        Args: { p_contado: number; p_data: string; p_obs?: string }
        Returns: Json
      }
      caixa_reabrir: {
        Args: { p_data: string; p_motivo: string }
        Returns: undefined
      }
      caixa_resumo: { Args: { p_data: string }; Returns: Json }
      calcular_custo_hora_tecnica: {
        Args: Record<PropertyKey, never>
        Returns: {
          custo_fixo_total: number
          custo_hora: number
          custo_pessoal_total: number
          custo_variavel_total: number
          horas_produtivas: number
          valor_diesel_leve: number
          valor_injecao_diesel: number
          valor_linha_leve: number
          valor_venda_base: number
        }[]
      }
      calcular_tempo_real_segundos: {
        Args: { p_servico_id: string }
        Returns: number
      }
      calcular_total_os: {
        Args: { p_os_id: string }
        Returns: {
          tempo_estimado: number
          tempo_real: number
          total_geral: number
          total_mao_obra: number
          total_pecas: number
        }[]
      }
      cliente_buscar_duplicado: {
        Args: { p_documento?: string; p_telefone?: string }
        Returns: {
          cpf_cnpj: string
          id: string
          motivo: string
          nome: string
          telefone: string
        }[]
      }
      cliente_resumo: { Args: { p_cliente: string }; Returns: Json }
      comissao_estornar: { Args: { p_os: string }; Returns: number }
      comissao_fechar_centavos: { Args: { p_os: string }; Returns: undefined }
      comissao_gerar: { Args: { p_os: string }; Returns: number }
      comissao_marcar_pagas: { Args: { p_ids: string[] }; Returns: number }
      comissao_usuarios: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          role: string
          user_id: string
        }[]
      }
      conciliacao_automatica: { Args: { p_extrato: string }; Returns: number }
      conciliacao_conciliar: {
        Args: { p_lancamento: string; p_movimentacao: string }
        Returns: undefined
      }
      conciliacao_criar_lancamento: {
        Args: {
          p_categoria: string
          p_descricao?: string
          p_lancamento: string
        }
        Returns: string
      }
      conciliacao_desfazer: {
        Args: { p_lancamento: string }
        Returns: undefined
      }
      conciliacao_ignorar: {
        Args: { p_lancamento: string; p_motivo: string }
        Returns: undefined
      }
      conciliacao_importar: {
        Args: {
          p_arquivo: string
          p_banco: string
          p_conta: string
          p_linhas: Json
          p_saldo_final?: number
        }
        Returns: Json
      }
      conciliacao_sugestoes: {
        Args: { p_extrato: string }
        Returns: {
          data_mov: string
          descricao_mov: string
          dias: number
          lancamento_id: string
          movimentacao_id: string
          qtd_candidatos: number
        }[]
      }
      consumo_mensal_peca: {
        Args: { p_data_ref?: string; p_peca_id: string }
        Returns: number
      }
      converter_orcamento_em_os: {
        Args: {
          p_iniciar?: boolean
          p_numero: string
          p_orcamento_id: string
          p_pecas?: Json
        }
        Returns: string
      }
      ddi_da_filial: { Args: { p_filial: string }; Returns: string }
      definir_minimo_pecas: {
        Args: { p_minimo: number; p_pecas: string[] }
        Returns: number
      }
      entrada_buscar_placa: { Args: { p_placa: string }; Returns: Json }
      entrada_nota_estoque: {
        Args: { p_estornar?: boolean; p_nota_id: string }
        Returns: number
      }
      estoque_classificacao: {
        Args: {
          p_data_ref?: string
          p_dias_parado?: number
          p_dias_venda?: number
        }
        Returns: {
          abaixo_minimo: boolean
          bucket: string
          capital: number
          categoria: string
          codigo: string
          data_ultima_compra: string
          data_ultima_venda: string
          dias_sem_venda: number
          id: string
          localizacao: string
          marca: string
          nome: string
          quantidade_estoque: number
          quantidade_minima: number
          valor_custo: number
          valor_venda: number
        }[]
      }
      estoque_inteligencia_resumo: {
        Args: {
          p_data_ref?: string
          p_dias_parado?: number
          p_dias_venda?: number
        }
        Returns: {
          bucket: string
          capital: number
          itens: number
          unidades: number
        }[]
      }
      estoque_parado_por_grupo: {
        Args: {
          p_data_ref?: string
          p_dias_parado?: number
          p_dias_venda?: number
          p_grupo?: string
        }
        Returns: {
          capital: number
          grupo: string
          itens: number
          sem_registro: number
        }[]
      }
      estoque_por_dimensao: {
        Args: { p_dim?: string }
        Returns: {
          chave: string
          itens: number
          itens_estoque_nao_informado: number
          ordem: number
          saldo: number
          valor_custo: number
        }[]
      }
      financeiro_baixar: {
        Args: {
          p_data?: string
          p_forma: string
          p_id: string
          p_obs?: string
          p_tipo: string
          p_valor: number
        }
        Returns: Json
      }
      financeiro_fluxo_previsto: {
        Args: { p_semanas?: number }
        Returns: {
          a_pagar: number
          a_receber: number
          atrasado: boolean
          saldo_projetado: number
          semana_fim: string
          semana_inicio: string
        }[]
      }
      financeiro_mensal: {
        Args: { p_ate: string; p_de: string }
        Returns: {
          custo_pecas: number
          descontos: number
          despesas: number
          faturado: number
          mes: string
          pago: number
          qtd_os: number
          recebido: number
          resultado: number
        }[]
      }
      fiscal_contexto_usuario: {
        Args: Record<PropertyKey, never>
        Returns: {
          filial_id: string
          papel: string
        }[]
      }
      fiscal_ler_certificado: {
        Args: { p_filial: string }
        Returns: {
          pfx: string
          senha: string
        }[]
      }
      fiscal_remover_certificado: {
        Args: { p_filial: string }
        Returns: undefined
      }
      fiscal_salvar_certificado: {
        Args: {
          p_filial: string
          p_meta: Json
          p_pfx_base64: string
          p_senha: string
          p_usuario: string
        }
        Returns: undefined
      }
      fuso_da_filial: { Args: { p_filial: string }; Returns: string }
      gerar_codigo_peca: { Args: Record<PropertyKey, never>; Returns: string }
      gerar_codigo_servico: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      gerar_dre: {
        Args: { p_data_fim: string; p_data_inicio: string; p_regime?: string }
        Returns: {
          custo_mao_obra: number
          custo_pecas: number
          deducoes: number
          descontos: number
          despesas_categorias: Json
          despesas_operacionais: number
          impostos: number
          lucro_bruto: number
          lucro_liquido: number
          margem_bruta: number
          margem_liquida: number
          qtd_os: number
          receita_bruta: number
          receita_liquida: number
          receita_pecas: number
          receita_servicos: number
          regime: string
          ticket_medio: number
        }[]
      }
      gerar_numero_complemento: {
        Args: { p_numero_os: string }
        Returns: string
      }
      gerar_numero_conta_pagar: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      gerar_numero_conta_receber: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      gerar_numero_orcamento: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      gerar_numero_os: { Args: Record<PropertyKey, never>; Returns: string }
      get_dashboard_kpis: {
        Args: Record<PropertyKey, never>
        Returns: {
          custo_hora_tecnica: number
          eficiencia_produtiva: number
          faturamento_mes: number
          faturamento_mes_anterior: number
          os_atrasadas: number
          os_em_aberto: number
          qtd_os_mes: number
          ticket_medio: number
        }[]
      }
      get_filiais_permitidas: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_grafico_diesel_leve: {
        Args: { p_fim?: string; p_inicio?: string }
        Returns: {
          cor: string
          qtd: number
          tipo: string
          valor: number
        }[]
      }
      get_top_servicos: {
        Args: { p_fim?: string; p_inicio?: string; p_limite?: number }
        Returns: {
          categoria: string
          nome_servico: string
          qtd_execucoes: number
          tempo_medio: number
          total_valor: number
        }[]
      }
      get_user_empresa: { Args: Record<PropertyKey, never>; Returns: string }
      get_user_filial: { Args: Record<PropertyKey, never>; Returns: string }
      get_user_role: { Args: Record<PropertyKey, never>; Returns: string }
      grupos_sem_area: {
        Args: Record<PropertyKey, never>
        Returns: {
          categoria: string
          pecas: number
        }[]
      }
      inventario_contar: {
        Args: { p_item_id: string; p_quantidade: number }
        Returns: {
          aprovado: boolean
          contado_em: string | null
          contado_por: string | null
          divergencia: number | null
          estoque_mov_id: string | null
          filial_id: string | null
          id: string
          inventario_id: string
          modo_ajuste: string | null
          motivo_divergencia: string | null
          peca_id: string
          quantidade_contada: number | null
          recontagens: number
          saldo_sistema_snapshot: number | null
          valor_custo_snapshot: number | null
        }
        SetofOptions: {
          from: "*"
          to: "inventario_itens"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      inventario_criar: {
        Args: {
          p_contagem_cega?: boolean
          p_escopo: string
          p_escopo_valor?: string
          p_nome: string
          p_pecas?: string[]
        }
        Returns: string
      }
      inventario_finalizar: {
        Args: { p_id: string; p_itens?: Json }
        Returns: {
          ajustados: number
          nao_aprovados: number
          nao_contados: number
          sem_divergencia: number
        }[]
      }
      inventario_movimentos_posteriores: {
        Args: { p_id: string }
        Returns: {
          item_id: string
          peca_id: string
          qtd_movimentos: number
          saldo_atual: number
          soma_delta: number
        }[]
      }
      inventario_recontar: { Args: { p_item_id: string }; Returns: undefined }
      inventario_status: {
        Args: { p_id: string; p_status: string }
        Returns: undefined
      }
      listar_usuarios_empresa: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          criado_em: string
          email: string
          filial_id: string
          filial_nome: string
          perfil_id: string
          role: string
          ultimo_acesso: string
          user_id: string
        }[]
      }
      marketing_candidatos: {
        Args: { p_limite?: number; p_regra: string }
        Returns: {
          cliente: string
          cliente_id: string
          detalhe: string
          dias: number
          km_estimado: number
          km_ritmo_mes: number
          km_rodados: number
          placa: string
          referencia_em: string
          referencia_id: string
          telefone: string
          tipo_pessoa: string
          valor: number
          veiculo: string
          veiculo_id: string
        }[]
      }
      marketing_clientes_novos: {
        Args: { p_fim: string; p_inicio: string }
        Returns: {
          cliente_id: string
          dias_sem_voltar: number
          email: string
          gasto: number
          nome: string
          nps: number
          placa: string
          primeira_visita: string
          primeiro_servico: string
          telefone: string
          tipo_pessoa: string
          ultima_visita: string
          ultimo_contato: string
          veiculo: string
          visitas: number
        }[]
      }
      marketing_pesquisa_cfg: { Args: { p_filial: string }; Returns: Json }
      marketing_resultados_retorno: {
        Args: { p_fim: string; p_inicio: string; p_janela_dias?: number }
        Returns: {
          descartados: number
          enviados: number
          receita: number
          regra: string
          regra_id: string
          tipo: string
          voltaram: number
        }[]
      }
      nfe_importar: { Args: { p: Json }; Returns: Json }
      nome_saudacao:
        | { Args: { p_nome: string; p_tipo: string }; Returns: string }
        | {
            Args: {
              p_detectar: boolean
              p_iniciais: boolean
              p_modo: string
              p_nome: string
              p_tipo: string
            }
            Returns: string
          }
      normalizar_codigo_peca: { Args: { p: string }; Returns: string }
      normalize_search: { Args: { txt: string }; Returns: string }
      orcamento_aplicar_na_os: {
        Args: { p_orcamento_id: string; p_pecas?: Json }
        Returns: string
      }
      os_adicionar_peca: {
        Args: {
          p_avulso?: boolean
          p_nome_peca: string
          p_os_id: string
          p_peca_id: string
          p_quantidade: number
          p_valor_unitario: number
        }
        Returns: string
      }
      os_faturar: {
        Args: { p_obs?: string; p_os: string; p_parcelas: Json }
        Returns: Json
      }
      os_remover_peca: { Args: { p_os_peca_id: string }; Returns: undefined }
      pecas_montar_busca_texto: {
        Args: {
          p_aplicacoes: string
          p_codigo: string
          p_codigo_barras: string
          p_nome: string
          p_ref1: string
          p_ref2: string
          p_similaridade: string
        }
        Returns: string
      }
      pesquisa_metricas: {
        Args: { p_fim: string; p_inicio: string }
        Returns: Json
      }
      pesquisa_publica_clique: {
        Args: { p_destino: string; p_token: string }
        Returns: undefined
      }
      pesquisa_publica_obter: { Args: { p_token: string }; Returns: Json }
      pesquisa_publica_responder: {
        Args: {
          p_atendimento: number
          p_ces: number
          p_comentario: string
          p_nps: number
          p_prazo: number
          p_preco: number
          p_qualidade: number
          p_token: string
        }
        Returns: Json
      }
      proximo_numero_doc: {
        Args: { p_filial?: string; p_tipo: string }
        Returns: string
      }
      proximo_numero_os: { Args: Record<PropertyKey, never>; Returns: string }
      receber_criar_titulo: {
        Args: {
          p_cliente: string
          p_descricao: string
          p_obs?: string
          p_parcelas: Json
        }
        Returns: Json
      }
      registrar_alteracao_os: {
        Args: {
          p_dados_anterior?: Json
          p_dados_novo?: Json
          p_descricao: string
          p_motivo?: string
          p_os_id: string
          p_tipo_alteracao: string
          p_usuario_id: string
          p_usuario_nome: string
          p_usuario_role: string
          p_valor_anterior?: number
          p_valor_novo?: number
        }
        Returns: undefined
      }
      relatorio_oportunidades_servico: {
        Args: { p_limite?: number; p_meses?: number; p_servico_id: string }
        Returns: {
          cliente: string
          cliente_id: string
          dias: number
          km_ultima: number
          placa: string
          telefone: string
          ultima_vez: string
          ultima_visita: string
          veiculo: string
          veiculo_id: string
          vezes: number
        }[]
      }
      relatorio_os_analise: {
        Args: { p_fim: string; p_inicio: string }
        Returns: Json
      }
      relatorio_os_totais: {
        Args: {
          p_fim: string
          p_inicio: string
          p_status?: string
          p_tipo_veiculo?: string
        }
        Returns: Json
      }
      servico_inteligencia: {
        Args: { p_limite?: number; p_meses?: number }
        Returns: {
          amostras: number
          chave: string
          execucoes: number
          generico: boolean
          grupo_id: string
          km_amostras: number
          km_mediana: number
          mediana: number
          nome: string
          p25: number
          p75: number
          pct_repetem: number
          regra_dias: number
          regra_id: string
          regra_km: number
          servico_id: string
          ticket_medio: number
          variacoes: number
          veiculos: number
          veiculos_repetem: number
          vencidos_agora: number
        }[]
      }
      servico_sugestao_grupos: {
        Args: Record<PropertyKey, never>
        Returns: {
          palavra: string
          servicos: Json
          usos: number
        }[]
      }
      sugerir_pecas_servico: {
        Args: {
          p_limite?: number
          p_nome_servico?: string
          p_servico_id: string
          p_veiculo_id?: string
        }
        Returns: {
          base: number
          codigo: string
          estoque: number
          nome: string
          origem: string
          pct: number
          peca_id: string
          qtd_sugerida: number
          ultima_vez: string
          valor_venda: number
          vezes: number
        }[]
      }
      sugestao_compra_adicionar: {
        Args: {
          p_peca_id: string
          p_quantidade?: number
          p_sugestao_id?: string
        }
        Returns: string
      }
      sugestao_compra_gerar: { Args: { p_titulo?: string }; Returns: string }
      tel_br: { Args: { p: string }; Returns: string }
      tel_local: { Args: { p: string; p_ddi: string }; Returns: string }
      ultimo_fornecedor_peca: { Args: { p_peca_id: string }; Returns: string }
      unaccent: { Args: { "": string }; Returns: string }
      veiculo_ritmo_km: {
        Args: { p_filial: string; p_veiculo: string }
        Returns: {
          d_ref: string
          km_dia: number
          km_ref: number
          trechos: number
        }[]
      }
      verificar_reaprovacao: {
        Args: { p_os_id: string; p_valor_novo: number }
        Returns: {
          limite_configurado: number
          percentual_acrescimo: number
          precisa_reaprovacao: boolean
          valor_original: number
        }[]
      }
      whatsapp_classificar_origem: {
        Args: {
          p_anuncio: string
          p_cliente: string
          p_filial: string
          p_texto: string
        }
        Returns: {
          origem: string
          origem_detalhe: string
          origem_id: string
        }[]
      }
      whatsapp_config_mesclar: {
        Args: { p_filial: string; p_patch: Json }
        Returns: undefined
      }
      whatsapp_contexto_usuario: {
        Args: Record<PropertyKey, never>
        Returns: {
          filial_id: string
          papel: string
        }[]
      }
      whatsapp_definir_segredo: {
        Args: { p_tipo: string; p_valor: string }
        Returns: undefined
      }
      whatsapp_ler_segredo: {
        Args: { p_filial: string; p_tipo: string }
        Returns: string
      }
      whatsapp_metricas_origem: {
        Args: { p_fim: string; p_inicio: string }
        Returns: {
          com_os: number
          contatos: number
          novos: number
          origem: string
          origem_id: string
          origem_nome: string
          resposta_media_min: number
          viraram_cliente: number
        }[]
      }
      whatsapp_registrar_mensagem: {
        Args: {
          p_anuncio: string
          p_direcao: string
          p_enviada_em: string
          p_filial: string
          p_nome: string
          p_telefone: string
          p_tem_midia: boolean
          p_texto: string
          p_tipo: string
          p_wa_id: string
          p_waha_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
