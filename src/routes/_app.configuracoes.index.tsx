// CFG-HUB-001 — Central de configurações: reúne num lugar só todas as telas de configuração (e as que estavam
// espalhadas em Estoque e Marketing), agrupadas pelo assunto. Não muda nenhuma tela existente: cada cartão leva
// para a tela que já existe. Mostra só o que o perfil pode abrir e, para quem administra, o que ainda falta configurar.
import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  BadgePercent, Bell, Calculator, Image as ImageIcon, Building2, CheckCircle2, ChevronRight, ClipboardCheck, Clock, Coins, FileText, Layers, LayoutDashboard,
  MessageCircle, Package, Printer, Receipt, Repeat, Search, ShieldCheck, Star, Tag, Timer, Truck, UserCog, Users, Wrench, type LucideIcon,
} from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { useRegraComissao } from "@/hooks/useComissoes";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { useFiscalConfig } from "@/hooks/useFiscalConfig";
import { usePainelConfig } from "@/hooks/usePainel";
import { formatCurrency } from "@/lib/format";
import { logoCadastrado } from "@/lib/logoOficina";
import { podeAcessar } from "@/lib/permissoes";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/_app/configuracoes/")({
  head: () => ({ meta: [{ title: "Configurações | OficinaCalc Pro" }] }),
  component: CentralConfiguracoes,
});

type Situacao = { texto: string; tom: "ok" | "pendente" | "neutro" } | null;
interface Item { to: string; titulo: string; descricao: string; icone: LucideIcon; palavras?: string; situacao?: Situacao; noutraTela?: string }
interface Grupo { titulo: string; descricao: string; itens: Item[] }

function CentralConfiguracoes() {
  const { role } = useAuth();
  const [busca, setBusca] = useState("");
  const { config, precificacao } = useConfigOficina();
  const fiscal = useFiscalConfig();
  const regra = useRegraComissao();
  const painel = usePainelConfig();
  const administra = role === "super_admin" || role === "gerencial";
  const usuarios = useQuery({
    queryKey: ["cfg-hub-usuarios"], enabled: administra,
    queryFn: async () => (await supabase.from("usuario_perfis").select("id", { count: "exact", head: true }).eq("ativo", true)).count ?? 0,
  });
  const souPlataforma = useQuery({ queryKey: ["sou_admin_plataforma"], enabled: role === "super_admin", staleTime: 10 * 60_000,
    queryFn: async () => Boolean((await supabase.rpc("sou_admin_plataforma" as never)).data) });

  const c = (config ?? {}) as Record<string, unknown>;
  const wa = (c["whatsapp_config"] ?? {}) as Record<string, unknown>;
  const waOk = Boolean(wa["meta_phone_number_id"] || wa["waha_url"] || wa["url"] || wa["sessao"] || wa["provedor"]);
  const dadosOk = Boolean(c["nome_oficina"] && c["cnpj"] && c["telefone"]);
  const logoOk = Boolean(logoCadastrado(config as never));
  const fx = fiscal.data;
  const certDias = fx?.cert_valido_ate ? Math.floor((new Date(fx.cert_valido_ate).getTime() - Date.now()) / 86_400_000) : null;
  const sit = (ok: boolean, sim: string, nao: string): Situacao => ({ texto: ok ? sim : nao, tom: ok ? "ok" : "pendente" });

  const grupos: Grupo[] = [
    { titulo: "A oficina", descricao: "Quem é a oficina, dados fiscais e o que cada perfil vê ao entrar.", itens: [
      { to: "/configuracoes/oficina", titulo: "Dados da oficina", descricao: "Nome, CNPJ, endereço e telefone usados nos documentos.", icone: Building2, palavras: "empresa cadastro logo endereço cnpj",
        situacao: config ? sit(dadosOk, "completo", "falta CNPJ ou telefone") : null },
      { to: "/configuracoes/identidade", titulo: "Logo e identidade", descricao: "O logo da oficina, usado no menu, na OS, no orçamento, nas etiquetas e nas notas.", icone: ImageIcon, palavras: "logo logotipo marca imagem identidade visual",
        situacao: config ? sit(logoOk, "logo cadastrado", "sem logo") : null },
      { to: "/configuracoes/fiscal", titulo: "Fiscal e certificado digital", descricao: "CNPJ e UF para conferir as NF-e importadas e o certificado A1.", icone: ShieldCheck, palavras: "nfe nota fiscal sefaz certificado a1 xml",
        situacao: fiscal.isLoading ? null : !fx?.cnpj ? { texto: "CNPJ fiscal não informado", tom: "pendente" }
          : certDias == null ? { texto: "sem certificado (XML funciona)", tom: "neutro" } : certDias < 30 ? { texto: `certificado vence em ${certDias} dia(s)`, tom: "pendente" } : { texto: "certificado válido", tom: "ok" } },
      { to: "/configuracoes/painel", titulo: "Painel por perfil", descricao: "Quais números cada perfil vê na tela inicial e a meta de faturamento.", icone: LayoutDashboard, palavras: "dashboard inicio meta blocos",
        situacao: painel.data ? { texto: Object.keys(painel.data.porPapel).length ? "personalizado" : "usando o padrão", tom: "neutro" } : null },
    ] },
    { titulo: "Pessoas e acessos", descricao: "Quem entra no sistema e quem executa os serviços.", itens: [
      { to: "/configuracoes/usuarios", titulo: "Usuários e permissões", descricao: "Criar acessos, definir o perfil de cada um, ativar/desativar e gerar senha temporária.", icone: UserCog, palavras: "login acesso senha perfil usuario",
        situacao: usuarios.data != null ? { texto: `${usuarios.data} usuário(s) ativo(s)`, tom: usuarios.data > 1 ? "ok" : "pendente" } : null },
      { to: "/configuracoes/comissoes", titulo: "Equipe e comissões", descricao: "Mecânicos, consultores e vendedores, e se a oficina paga comissão (e de quê).", icone: BadgePercent, palavras: "mecanico comissao consultor vendedor executor",
        situacao: regra.isLoading ? null : { texto: regra.data?.ativo ? "comissão ligada" : "comissão desligada", tom: "neutro" } },
    ] },
    { titulo: "Custo da hora e preços", descricao: "Use o assistente (os 3 passos numa tela, com o resultado sempre à vista) ou abra cada passo separado.", itens: [
      { to: "/configuracoes/hora-tecnica", titulo: "Assistente da hora técnica", descricao: "Custos → horas produtivas → precificação, com custo e preço da hora sempre visíveis.", icone: Calculator, palavras: "hora tecnica custo preço assistente passo a passo",
        situacao: precificacao ? { texto: `custo ${formatCurrency(precificacao.custo_hora)} · venda ${formatCurrency(precificacao.valor_venda_base)}`, tom: "neutro" } : null },
      { to: "/configuracoes/custos", titulo: "1. Custos da oficina", descricao: "Custos fixos (aluguel, energia, salários…) e variáveis.", icone: Coins, palavras: "aluguel energia despesa custo fixo variavel" },
      { to: "/configuracoes/equipe", titulo: "2. Horas produtivas", descricao: "Nº de mecânicos, dias úteis, horas por dia e eficiência.", icone: Clock, palavras: "horas eficiencia dias uteis mecanicos produtividade" },
      { to: "/configuracoes/precificacao", titulo: "3. Precificação", descricao: "Margem de lucro, fatores por linha de veículo e limite de reaprovação.", icone: Receipt, palavras: "margem preço fator markup valor hora" },
    ] },
    { titulo: "Ordens de serviço", descricao: "Como a OS anda pelo pátio, o que se confere na chegada e como sai impressa.", itens: [
      { to: "/configuracoes/status", titulo: "Status e pátio", descricao: "Colunas do pátio e status dos serviços, com cores e ordem.", icone: Layers, palavras: "kanban patio colunas status fase" },
      { to: "/configuracoes/checklist", titulo: "Checklist de entrada", descricao: "O que a equipe confere quando o veículo chega (luzes, avarias, fotos, ciência).", icone: ClipboardCheck, palavras: "vistoria entrada avaria foto" },
      { to: "/configuracoes/impressao", titulo: "Impressão da OS e do orçamento", descricao: "O que aparece no papel, tamanhos e textos, com prévia.", icone: Printer, palavras: "imprimir pdf layout documento",
        situacao: config ? sit(Boolean(c["impressao_config"]), "personalizada", "usando o padrão") : null },
    ] },
    { titulo: "Estoque e compras", descricao: "Ajustes que ficam nas telas de estoque.", itens: [
      { to: "/estoque/compras", titulo: "Prazo de reposição", descricao: "Dias que cada marca leva para chegar (usado na sugestão de compra).", icone: Truck, palavras: "fornecedor marca prazo compra reposicao", noutraTela: "botão na tela Sugestão de compra" },
      { to: "/estoque/inteligencia", titulo: "Estoque parado e ruptura", descricao: "Quantos dias sem venda contam como parado e a janela de vendas recentes.", icone: Timer, palavras: "parado ruptura giro dias venda", noutraTela: "no topo da tela" },
      { to: "/estoque/grupos-sem-area", titulo: "Áreas dos grupos de peças", descricao: "Em que área (motor, freios…) entra cada grupo de peças.", icone: Package, palavras: "area grupo categoria peça" },
      { to: "/estoque/etiquetas", titulo: "Etiquetas", descricao: "Nome e logotipo da etiqueta e modelos salvos de impressão.", icone: Tag, palavras: "etiqueta pimaco codigo barras logo" },
    ] },
    { titulo: "Clientes e comunicação", descricao: "Conexão do WhatsApp, pesquisa de satisfação e lembretes automáticos.", itens: [
      { to: "/configuracoes/whatsapp", titulo: "WhatsApp", descricao: "Conectar o número da oficina (WAHA ou API oficial da Meta).", icone: MessageCircle, palavras: "whatsapp meta waha mensagem conexão",
        situacao: config ? sit(waOk, "configurado", "não conectado") : null },
      { to: "/configuracoes/marketing", titulo: "Links e pesquisa de satisfação", descricao: "Google, site e redes, e as perguntas da pesquisa pós-serviço.", icone: Star, palavras: "google avaliação nps pesquisa site instagram" },
      { to: "/marketing/retorno", titulo: "Regras de retorno", descricao: "Quando lembrar o cliente: revisão por tempo ou km, orçamento recusado, inativo.", icone: Bell, palavras: "lembrete revisao retorno campanha km", noutraTela: "seção Regras da oficina" },
      { to: "/marketing/servicos-que-voltam", titulo: "Grupos de serviço", descricao: "Junte variações do mesmo serviço para medir de quanto em quanto tempo ele volta.", icone: Repeat, palavras: "grupo serviço intervalo volta" },
    ] },
  ];
  grupos.push({ titulo: "Notas fiscais e integrações", descricao: "Emissão de notas e os serviços de fora (provedor de notas, consulta de placa e de CPF/CNPJ).", itens: [
    { to: "/financeiro/notas-fiscais", titulo: "Notas fiscais", descricao: "Gerar as notas da OS (serviço e peças), conferir o que falta e ver o espelho.", icone: Receipt, palavras: "nfse nfe nota fiscal emissao espelho danfe" },
    { to: "/configuracoes/fiscal", titulo: "Dados de emissão", descricao: "Regime, inscrições, município, serviço (LC 116), ISS, CFOP e provedor.", icone: FileText, palavras: "regime inscricao municipal estadual iss cfop csosn provedor emissao" },
    { to: "/configuracoes/integracoes", titulo: "Integrações", descricao: "O que está conectado e o que falta contratar: notas, placa, CPF/CNPJ, WhatsApp.", icone: Wrench, palavras: "api integracao placa cpf cnpj provedor chave" },
    { to: "/configuracoes/assinatura", titulo: "Meu plano", descricao: "Plano da oficina, limites, usuários em uso e pedido de troca de plano.", icone: Receipt, palavras: "plano assinatura mensalidade limite usuarios upgrade" },
  ] });
  if (souPlataforma.data) grupos.push({ titulo: "Plataforma", descricao: "Só para quem administra o sistema.", itens: [
    { to: "/plataforma", titulo: "Oficinas cadastradas", descricao: "Cadastrar uma nova oficina e gerar senha do administrador de uma oficina (ex.: demonstração).", icone: Wrench, palavras: "empresa nova oficina tenant demo" },
  ] });

  const termo = busca.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const visiveis = useMemo(() => grupos.map((g) => ({ ...g, itens: g.itens.filter((i) => podeAcessar(i.to, role) && (!termo ||
    `${i.titulo} ${i.descricao} ${i.palavras ?? ""} ${g.titulo}`.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").includes(termo))) })).filter((g) => g.itens.length),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [termo, role, config, fx, regra.data, painel.data, usuarios.data, souPlataforma.data]);

  // primeiros passos (quem administra): o que dá para conferir de verdade
  const passos = administra ? [
    { feito: dadosOk, texto: "Dados da oficina (CNPJ e telefone)", to: "/configuracoes/oficina" },
    { feito: logoOk, texto: "Logotipo da oficina", to: "/configuracoes/identidade" },
    { feito: (usuarios.data ?? 0) > 1, texto: "Criar o acesso da equipe", to: "/configuracoes/usuarios" },
    { feito: Boolean(fx?.cnpj), texto: "CNPJ fiscal (conferir NF-e importadas)", to: "/configuracoes/fiscal" },
    { feito: waOk, texto: "Conectar o WhatsApp", to: "/configuracoes/whatsapp" },
  ] : [];
  const feitos = passos.filter((p) => p.feito).length;

  return (
    <div className="max-w-6xl space-y-5">
      <PageHeader title="Configurações" description="Tudo o que dá para ajustar no sistema, agrupado pelo assunto. Cada cartão abre a tela correspondente." breadcrumbs={[{ label: "Configurações" }]} />
      <div className="relative max-w-md">
        <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
        <Input className="pl-8" placeholder="Procurar configuração (ex.: logo, comissão, certificado, etiqueta)" value={busca} onChange={(e) => setBusca(e.target.value)} data-testid="cfg-busca" />
      </div>

      {passos.length > 0 && feitos < passos.length && !termo && (
        <Card className="border-primary/40" data-testid="cfg-primeiros-passos">
          <CardContent className="space-y-2 p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-medium">Comece por aqui</p>
              <span className="text-xs text-muted-foreground">{feitos} de {passos.length} feitos</span>
            </div>
            <div className="h-1.5 rounded bg-muted"><div className="h-1.5 rounded bg-primary transition-all" style={{ width: `${(feitos / passos.length) * 100}%` }} /></div>
            <div className="flex flex-wrap gap-2 pt-1">
              {passos.map((p) => (
                <Link key={p.texto} to={p.to} className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs hover:bg-muted ${p.feito ? "border-success-solid/40 text-muted-foreground line-through" : ""}`}>
                  {p.feito ? <CheckCircle2 className="size-3.5 text-success" /> : <span className="size-3.5 rounded-full border" />}{p.texto}
                </Link>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {!visiveis.length && <p className="text-sm text-muted-foreground" data-testid="cfg-nada">Nenhuma configuração encontrada para “{busca}”.</p>}
      {visiveis.map((g) => (
        <section key={g.titulo} className="space-y-2" data-testid="cfg-grupo">
          <div><h2 className="text-base font-semibold">{g.titulo}</h2><p className="text-xs text-muted-foreground">{g.descricao}</p></div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {g.itens.map((i) => (
              <Link key={i.titulo} to={i.to} className="group" data-testid="cfg-item">
                <Card className="h-full transition-colors group-hover:border-primary/60">
                  <CardContent className="flex h-full gap-3 p-4">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><i.icone className="size-4" /></span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="flex items-center gap-1 text-sm font-medium">{i.titulo}<ChevronRight className="size-3.5 opacity-0 transition-opacity group-hover:opacity-100" /></p>
                      <p className="text-xs text-muted-foreground">{i.descricao}</p>
                      <div className="flex flex-wrap gap-1 pt-0.5">
                        {i.situacao && <Badge variant="outline" className={`text-[10px] ${i.situacao.tom === "ok" ? "border-success-solid/50 text-success" : i.situacao.tom === "pendente" ? "border-warning-strong/50 text-warning-soft" : ""}`}>{i.situacao.texto}</Badge>}
                        {i.noutraTela && <Badge variant="secondary" className="text-[10px]"><FileText className="mr-0.5 size-2.5" />{i.noutraTela}</Badge>}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      ))}
      {!termo && <p className="flex items-center gap-1 text-xs text-muted-foreground"><Users className="size-3" /> Você vê só as configurações que o seu perfil pode abrir.</p>}
    </div>
  );
}
