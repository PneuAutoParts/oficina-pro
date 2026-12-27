// AJUDA-001 — base de conhecimento do app (camada 1, sem IA e sem custo).
// Um artigo por assunto, ligado às telas (rotas) que ele explica. Os artigos ficam no código, ao lado das telas:
// quando uma tela mudar, o artigo dela muda no mesmo envio. `npm run ajuda:cobertura` acusa tela sem artigo
// e artigo apontando para tela que não existe mais.
// Regra de conteúdo: só "como usar". Nada sobre segurança interna, acessos ou como contornar regras do sistema.

export type ModuloAjuda =
  | "Primeiros passos" | "OS e pátio" | "Orçamentos" | "Clientes e veículos" | "Catálogo e estoque"
  | "Vendas no balcão" | "Financeiro" | "Notas fiscais" | "WhatsApp e CRM" | "Marketing" | "Relatórios" | "Comissões"
  | "Configurações" | "Plataforma";

export interface TarefaAjuda { titulo: string; passos: string[] }
export interface ProblemaAjuda { problema: string; solucao: string }

export interface ArtigoAjuda {
  id: string;
  titulo: string;
  modulo: ModuloAjuda;
  /** telas que o artigo explica (padrão do roteador, ex.: "/os/$id"); vazio = artigo geral */
  rotas: string[];
  /** onde fica no menu, do jeito que a pessoa vê */
  ondeFica?: string;
  resumo: string;
  tarefas?: TarefaAjuda[];
  /** como as pessoas perguntam (ajuda a busca a achar) */
  perguntas: string[];
  problemas?: ProblemaAjuda[];
  /** palavras extras para a busca (sinônimos, siglas) */
  palavras?: string;
  relacionados?: string[];
  /** para telas que dependem de um registro (ex.: uma OS): para onde o botão "Ir para a tela" leva */
  irPara?: { rota: string; rotulo: string };
  /** tela ainda mudando: artigo curto, completar quando estabilizar */
  emConstrucao?: boolean;
}
