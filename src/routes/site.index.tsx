// SITE-001 — landing page pública do OficinaCalc Pro (sem login). Copy: docs/site/COPY.md
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import {
  BadgeCheck, Banknote, Barcode, Calculator, CarFront, ClipboardCheck, FileSpreadsheet, FileText, Gauge, KanbanSquare,
  Landmark, LineChart, MessageCircle, Package, Printer, Receipt, RefreshCcw, Search, ShieldCheck, ShoppingCart, Star,
  Tags, ThumbsUp, Users, Wallet, Wrench, type LucideIcon,
} from "lucide-react";
import { FormContato, SiteLayout } from "@/components/site/SiteLayout";
import { CartoesPlanos } from "@/components/site/Planos";
import { PLANOS, reais } from "@/lib/planos";
import { MARCA, metaEndereco } from "@/lib/marca";

const TITULO = `${MARCA.NOME} — sistema de gestão para oficinas mecânicas`;
const DESCRICAO = "OS pela placa, orçamento aprovado por item, estoque, financeiro, WhatsApp e notas fiscais. O sistema da oficina de carros, vans, utilitários e caminhões, no computador e no celular.";

export const Route = createFileRoute("/site/")({
  head: () => ({
    meta: [
      { title: TITULO }, { name: "description", content: DESCRICAO },
      { property: "og:title", content: TITULO }, { property: "og:description", content: DESCRICAO },
      { property: "og:image", content: "/site/telas/patio.jpg" }, { property: "og:type", content: "website" },
      ...metaEndereco("/site").meta,
    ],
    links: metaEndereco("/site").links,
  }),
  component: Landing,
});

type Item = { icone: LucideIcon; titulo: string; texto: string; selo?: string };
const GRUPOS: Array<{ nome: string; itens: Item[] }> = [
  { nome: "Atendimento e OS", itens: [
    { icone: Search, titulo: "Entrada rápida pela placa", texto: "Digite a placa: o sistema acha o veículo e o cliente e abre a OS. Carro novo? Cadastre ali mesmo, sem sair da tela." },
    { icone: Wrench, titulo: "Ordem de serviço completa", texto: "Serviços, peças com baixa no estoque, mecânico responsável, previsão de entrega e todo o histórico do veículo." },
    { icone: ThumbsUp, titulo: "Orçamento aprovado por item", texto: "O cliente aprova o que quer fazer agora. O que ele recusou vira lembrete para depois." },
    { icone: KanbanSquare, titulo: "Pátio com status", texto: "Arraste o carro de coluna em coluna. Os status e as cores são os da sua oficina." },
    { icone: ClipboardCheck, titulo: "Checklist de entrada", texto: "Luzes do painel, avarias no desenho do carro, fotos e a assinatura do cliente. Menos discussão na entrega." },
    { icone: Printer, titulo: "Documento com a sua marca", texto: "OS e orçamento impressos ou enviados em PDF pelo WhatsApp, com o seu logo." },
  ] },
  { nome: "Consultas automáticas", itens: [
    { icone: CarFront, titulo: "Consulta de placa", texto: "Digite a placa e o veículo vem preenchido: marca, modelo e ano. É só confirmar e abrir a OS.", selo: "plano Completo" },
    { icone: Users, titulo: "Consulta de CNPJ", texto: "Cliente empresa? Digite o CNPJ e a razão social, o endereço e o telefone vêm da Receita Federal.", selo: "plano Completo" },
    { icone: Search, titulo: "Endereço pelo CEP", texto: "Digite o CEP e rua, bairro, cidade e estado se preenchem sozinhos. Em todos os planos." },
  ] },
  { nome: "Preço e serviços", itens: [
    { icone: Calculator, titulo: "Custo real da hora técnica", texto: "Some aluguel, salários e contas, informe as horas produtivas e veja quanto custa e por quanto vender a hora. Cada serviço ganha um preço sugerido pelo seu custo." },
    { icone: Gauge, titulo: "Catálogo de serviços", texto: "Tempo padrão e preço por serviço, com ajuste automático por tipo de veículo: carro, picape, van, caminhão e moto." },
  ] },
  { nome: "Peças e estoque", itens: [
    { icone: Barcode, titulo: "Busca de peça que funciona", texto: "Por código, referência do fabricante, código de barras ou descrição." },
    { icone: Package, titulo: "Estoque sob controle", texto: "Histórico de cada movimento, inventário, peças em falta e paradas." },
    { icone: ShoppingCart, titulo: "Sugestão de compra", texto: "O que comprar e quando, considerando o prazo de entrega de cada marca." },
    { icone: FileSpreadsheet, titulo: "Entrada pelo XML da nota", texto: "Envie o XML do fornecedor: o sistema confere a nota, dá entrada no estoque e lança as contas a pagar. Ele aprende o código de cada fornecedor." },
    { icone: Tags, titulo: "Etiquetas", texto: "Etiquetas de prateleira e de peça, nos modelos Pimaco, com o seu logo." },
  ] },
  { nome: "Financeiro", itens: [
    { icone: Wallet, titulo: "Contas a receber e a pagar", texto: "Faturamento da OS em parcelas, com a forma de pagamento de cada uma." },
    { icone: Banknote, titulo: "Caixa do dia", texto: "Entradas, saídas e fechamento com conferência do dinheiro na gaveta." },
    { icone: Landmark, titulo: "Conciliação bancária", texto: "Importe o extrato (OFX ou CSV) e confira com o que foi lançado." },
    { icone: LineChart, titulo: "DRE e previsão de caixa", texto: "Lucro e margem do mês e o que entra e sai nas próximas semanas." },
  ] },
  { nome: "Equipe", itens: [
    { icone: BadgeCheck, titulo: "Comissão opcional", texto: "Por mão de obra, peças ou consultor, com rateio entre quem fez o serviço." },
    { icone: Users, titulo: "Painel por perfil", texto: "Cada perfil vê os números que importam para ele. Valores financeiros só para quem pode." },
  ] },
  { nome: "Clientes e WhatsApp", itens: [
    { icone: MessageCircle, titulo: "WhatsApp no sistema", texto: "Conversas da oficina no sistema e de onde vem cada cliente novo." },
    { icone: RefreshCcw, titulo: "Cliente que volta", texto: "Lembretes de revisão por tempo ou por quilometragem, orçamento recusado e cliente sumido." },
    { icone: Star, titulo: "Pesquisa de satisfação", texto: "Nota do cliente depois do serviço e convite para avaliar no Google." },
  ] },
  { nome: "Venda balcão", itens: [
    { icone: ShoppingCart, titulo: "Venda sem abrir OS", texto: "Peças vendidas no balcão baixam o estoque, entram no caixa e no histórico do cliente. Cupom de 80 mm, troco e devolução de um item só." },
    { icone: LineChart, titulo: "Produtos mais vendidos", texto: "Relatório do balcão com margem, formas de pagamento e vendedores." },
  ] },
  { nome: "Notas fiscais", itens: [
    { icone: Receipt, titulo: "Notas da OS", texto: "NFS-e da mão de obra e NF-e das peças geradas da OS, conferidas antes de emitir.", selo: "transmissão em implantação" },
    { icone: Receipt, titulo: "NFC-e do balcão", texto: "A nota do consumidor sai pronta da venda balcão, com CPF na nota e DANFE de 80 mm com QR Code.", selo: "transmissão em implantação" },
  ] },
];

const PASSOS: Array<[LucideIcon, string, string]> = [
  [CarFront, "Chegou o carro", "Digite a placa e a OS abre em segundos."],
  [ThumbsUp, "Cliente aprova", "Orçamento enviado pelo WhatsApp; ele aprova item por item."],
  [Wrench, "Mão na massa", "Pátio com o status de cada carro e quem está em cada serviço."],
  [Receipt, "Entrega e recebe", "Fatura em parcelas, baixa no caixa e nota fiscal da OS."],
];

const TELAS: Array<[string, string, string]> = [
  ["entrada-placa", "Entrada rápida pela placa", "O carro chegou: digite a placa e abra a OS."],
  ["patio", "Pátio", "Cada carro no seu status, à vista de todos."],
  ["painel", "Painel", "Os números do dia para cada perfil."],
  ["hora-tecnica", "Hora técnica", "Custos, horas produtivas e preço de venda da hora."],
];

const FAQ: Array<[string, string]> = [
  ["Precisa instalar alguma coisa?", "Não. Funciona no navegador do computador, do tablet e do celular."],
  ["Consigo trazer os dados do sistema que uso hoje?", "Sim. Ajudamos a importar clientes, veículos, peças e o histórico de OS."],
  ["Emite nota fiscal?", "As notas já saem prontas e conferidas da OS. A transmissão para a prefeitura e a SEFAZ está em implantação."],
  ["Funciona com o meu WhatsApp?", "Sim, com o número da oficina."],
  ["Quantas pessoas podem usar?", "A equipe toda, cada um com o seu perfil: dono, gerente, atendente, mecânico e financeiro. O número de usuários depende do plano."],
  ["Quanto custa?", `A partir de ${reais(PLANOS[0]?.mensal ?? 0)} por mês, sem fidelidade no plano mensal. Veja os planos na página de preços.`],
];

function Landing() {
  const navigate = useNavigate();
  return (
    <SiteLayout>
      {/* Hero */}
      <section className="bg-gradient-to-b from-blue-50 to-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-2 md:py-20">
          <div>
            <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">Para oficinas de carros, vans, utilitários e caminhões</span>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight text-slate-900 md:text-5xl" data-testid="site-titulo">A oficina inteira num sistema só.</h1>
            <p className="mt-4 text-lg text-slate-600">Da placa na entrada até o dinheiro no caixa: ordem de serviço, orçamento, estoque, financeiro e WhatsApp, com o custo real da sua hora técnica.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#contato" className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white shadow-sm hover:bg-blue-700">Agendar demonstração</a>
              <a href="#funcionalidades" className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-800 hover:bg-slate-50">Ver o que o sistema faz</a>
            </div>
          </div>
          <div className="relative">
            <img src="/site/telas/patio.jpg" alt={`Tela do pátio do ${MARCA.NOME}`} className="w-full rounded-xl border border-slate-200 shadow-2xl" loading="eager" />
            <img src="/site/telas/m-entrada-placa.jpg" alt="Entrada pela placa no celular" className="absolute -bottom-6 -left-4 hidden w-28 rounded-2xl border-4 border-slate-900 shadow-xl sm:block md:w-32" />
          </div>
        </div>
      </section>

      {/* PRECO-001: diferencial — preço calculado pelo custo */}
      <section className="py-14" data-testid="site-destaque-preco">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 md:grid-cols-[1.2fr_1fr]">
          <div>
            <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">O diferencial do OficinaCalc</span>
            <h2 className="mt-3 text-3xl font-bold">O preço de cada serviço, calculado pelo custo da sua oficina</h2>
            <p className="mt-3 text-slate-600">Seu custo real de hora técnica × a complexidade do serviço × o tipo de veículo. O sistema sugere o preço em cada orçamento e mostra no catálogo onde você está cobrando abaixo do que deveria.</p>
            <a href="/site/precificacao" className="mt-4 inline-block font-semibold text-blue-700 hover:underline">Entender como funciona →</a>
          </div>
          <div className="rounded-xl bg-slate-900 p-5 font-mono text-sm text-slate-100">
            <p className="text-slate-400">// troca de embreagem, 3 h, complexidade avançada</p>
            <p>3 h × R$ 130 × 1,30 × <span className="text-amber-300">van 1,25</span></p>
            <p className="mt-1 text-lg font-bold text-emerald-300">= R$ 633,75 sugerido</p>
            <p className="mt-2 text-slate-400">você cobra R$ 520 → <span className="text-red-300">18% abaixo</span></p>
          </div>
        </div>
      </section>

      {/* Como funciona */}
      <section id="como-funciona" className="scroll-mt-20 py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">Do jeito que a oficina trabalha</h2>
          <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PASSOS.map(([Ic, t, d], i) => (
              <li key={t} className="rounded-xl border border-slate-200 p-5">
                <div className="flex items-center gap-3"><span className="flex size-10 items-center justify-center rounded-full bg-blue-600 font-bold text-white">{i + 1}</span><Ic className="size-6 text-blue-600" /></div>
                <p className="mt-3 font-semibold">{t}</p><p className="mt-1 text-sm text-slate-600">{d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Funcionalidades */}
      <section id="funcionalidades" className="scroll-mt-20 bg-slate-50 py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">Tudo o que a oficina usa no dia a dia</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-slate-600">Cada pessoa vê só o que precisa. O dono vê o lucro; o atendente vê o pátio; o mecânico vê os serviços dele.</p>
          <div className="mt-10 space-y-10">
            {GRUPOS.map((g) => (
              <div key={g.nome}>
                <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-blue-700">{g.nome}</h3>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {g.itens.map(({ icone: Ic, titulo, texto, selo }) => (
                    <div key={titulo} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                      <Ic className="size-6 text-blue-600" />
                      <p className="mt-3 font-semibold">{titulo}</p>
                      <p className="mt-1 text-sm text-slate-600">{texto}</p>
                      {selo && <span className="mt-3 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">{selo}</span>}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Telas */}
      <section className="py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">Veja por dentro</h2>
          <div className="mt-10 grid gap-8 md:grid-cols-2">
            {TELAS.map(([img, t, d]) => (
              <figure key={img}>
                <img src={`/site/telas/${img}.jpg`} alt={t} loading="lazy" className="w-full rounded-xl border border-slate-200 shadow-lg" />
                <figcaption className="mt-3"><span className="font-semibold">{t}.</span> <span className="text-slate-600">{d}</span></figcaption>
              </figure>
            ))}
          </div>
          <p className="mt-6 text-center text-xs text-slate-400">Telas de uma oficina de demonstração, com dados fictícios.</p>
        </div>
      </section>

      {/* Consultas + segurança */}
      <section className="bg-slate-50 py-14">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 md:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-blue-700"><Search className="size-4" /> Cadastro que se preenche sozinho</p>
            <p className="mt-2 text-slate-700">Digite a placa e o sistema traz marca, modelo e ano. Digite o CNPJ e ele traz a razão social e o endereço da empresa; digite o CEP e o endereço se completa. Menos digitação no balcão, menos erro no cadastro.</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-emerald-700"><ShieldCheck className="size-4" /> Seus dados são só seus</p>
            <p className="mt-2 text-slate-700">Cada oficina tem os dados separados, cada pessoa entra com o próprio usuário e permissões, e certificado digital e chaves ficam num cofre criptografado.</p>
          </div>
        </div>
      </section>

      {/* Planos (SITE-003) */}
      <section id="planos" className="scroll-mt-20 py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">Planos para cada momento da oficina</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-slate-600">Comece com orçamento e OS e suba quando precisar de estoque, financeiro, nota fiscal ou consulta de placa.</p>
          <CartoesPlanos compacto onEscolher={(id) => void navigate({ to: "/site/planos", hash: "contato", search: { plano: id } })} />
          <p className="mt-6 text-center"><a href="/site/planos" className="font-semibold text-blue-700 hover:underline">Comparar todos os planos →</a></p>
        </div>
      </section>

      {/* FAQ */}
      <section id="perguntas" className="scroll-mt-20 py-14">
        <div className="mx-auto max-w-3xl px-4">
          <h2 className="text-center text-3xl font-bold">Perguntas frequentes</h2>
          <div className="mt-8 divide-y divide-slate-200 rounded-xl border border-slate-200">
            {FAQ.map(([p, r]) => (
              <details key={p} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">{p}<span className="text-slate-400 transition-transform group-open:rotate-45">+</span></summary>
                <p className="mt-2 text-slate-600">{r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Contato */}
      <section id="contato" className="scroll-mt-20 bg-blue-600 py-14">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 md:grid-cols-2">
          <div className="text-white">
            <FileText className="size-8 opacity-80" />
            <h2 className="mt-3 text-3xl font-bold">Quer ver o sistema funcionando com a sua oficina?</h2>
            <p className="mt-3 text-blue-100">Deixe seu contato e marcamos uma demonstração.</p>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-xl"><FormContato origem="site" /></div>
        </div>
      </section>
    </SiteLayout>
  );
}
