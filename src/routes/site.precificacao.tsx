// PRECO-001 / SITE — página exclusiva da precificação (o diferencial do OficinaCalc). Copy: docs/site/COPY.md
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, Calculator, CheckCircle2, Gauge, Layers, Search, TrendingUp } from "lucide-react";
import { FormContato, SiteLayout } from "@/components/site/SiteLayout";
import { MARCA, metaEndereco } from "@/lib/marca";
import { TIPOS_VEICULO } from "@/lib/tipoVeiculo";

const TITULO = `Preço certo pelo custo da sua oficina — ${MARCA.NOME}`;
const DESCRICAO = "O OficinaCalc calcula o preço de cada serviço a partir do custo real da sua oficina, da complexidade do serviço e do tipo de veículo. E mostra onde você está cobrando abaixo do que deveria.";

export const Route = createFileRoute("/site/precificacao")({
  head: () => ({ meta: [{ title: TITULO }, { name: "description", content: DESCRICAO }, { property: "og:title", content: TITULO }, { property: "og:description", content: DESCRICAO }, ...metaEndereco("/site/precificacao").meta], links: metaEndereco("/site/precificacao").links }),
  component: PaginaPrecificacao,
});

const PASSOS: Array<[typeof Calculator, string, string]> = [
  [Calculator, "Seu custo de verdade", "Aluguel, salários, contas e as horas que a equipe realmente produz. O sistema chega no custo da sua hora técnica — o da sua oficina, na sua cidade."],
  [TrendingUp, "Sua margem", "Você define quanto quer ganhar. Sai o valor de venda da hora."],
  [Layers, "A complexidade do serviço", "Trocar óleo não é o mesmo que abrir um câmbio. Serviço mais difícil cobra mais pela mesma hora."],
  [Gauge, "O tipo de veículo", "Uma embreagem de van dá mais trabalho que a de um carro. O ajuste por tipo entra sozinho."],
];

function PaginaPrecificacao() {
  return (
    <SiteLayout>
      <section className="bg-gradient-to-b from-blue-50 to-white">
        <div className="mx-auto max-w-5xl px-4 py-14 text-center md:py-20">
          <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">O "Calc" do {MARCA.NOME}</span>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight md:text-5xl" data-testid="prec-titulo">Pare de chutar o preço do serviço.</h1>
          <p className="mx-auto mt-4 max-w-3xl text-lg text-slate-600">O {MARCA.NOME} calcula quanto cada serviço deveria custar a partir do custo real da sua oficina — e mostra, um por um, onde você está cobrando abaixo do que deveria.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a href="#contato" className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">Quero ver com os números da minha oficina</a>
            <Link to="/site/planos" className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-800 hover:bg-slate-50">Ver planos</Link>
          </div>
        </div>
      </section>

      <section className="py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">Como o preço é calculado</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-slate-600">Quatro números que a sua oficina já tem. O sistema faz a conta em cada orçamento e em cada OS.</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PASSOS.map(([Ic, t, d], i) => (
              <div key={t} className="rounded-xl border border-slate-200 p-5">
                <div className="flex items-center gap-2"><span className="flex size-8 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">{i + 1}</span><Ic className="size-5 text-blue-600" /></div>
                <p className="mt-3 font-semibold">{t}</p><p className="mt-1 text-sm text-slate-600">{d}</p>
              </div>
            ))}
          </div>
          <div className="mx-auto mt-8 max-w-3xl rounded-xl bg-slate-900 p-5 text-center font-mono text-sm text-slate-100 md:text-base">
            preço sugerido = tempo do serviço × valor da sua hora × complexidade × tipo de veículo
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-14">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 md:grid-cols-2">
          <div>
            <h2 className="text-3xl font-bold">Você sabe quais serviços dão prejuízo?</h2>
            <p className="mt-3 text-slate-600">No catálogo, cada serviço mostra lado a lado o <b>preço que você cobra</b> e o <b>preço sugerido pelo seu custo</b>, com o aviso: "18% abaixo", "igual", "10% acima". No topo, o resumo de quantos estão abaixo.</p>
            <ul className="mt-4 space-y-2 text-sm text-slate-700">
              <li className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> Não sabe precificar? Use o preço sugerido e pronto.</li>
              <li className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> Já tem tabela própria? Mantenha — e veja onde ela está deixando dinheiro na mesa.</li>
              <li className="flex gap-2"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> Mudou o aluguel ou contratou alguém? O sugerido se atualiza sozinho.</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" aria-label="Exemplo do catálogo com preço cobrado e sugerido">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Exemplo · catálogo de serviços</p>
            {[["Troca de embreagem", "R$ 380", "R$ 466", "18% abaixo", "text-red-600 bg-red-50"], ["Revisão completa", "R$ 690", "R$ 676", "igual", "text-emerald-700 bg-emerald-50"], ["Troca de óleo e filtros", "R$ 160", "R$ 130", "23% acima", "text-sky-700 bg-sky-50"]].map(([s, c, g, d, cls]) => (
              <div key={s} className="flex items-center justify-between gap-2 border-t border-slate-100 py-2.5 text-sm first:border-t-0">
                <span className="font-medium">{s}</span>
                <span className="flex items-center gap-3 text-slate-600"><span title="cobrado">{c}</span><span className="text-slate-400">·</span><span title="sugerido">{g}</span><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{d}</span></span>
              </div>
            ))}
            <p className="mt-3 flex items-center gap-1 text-[11px] text-slate-500"><AlertTriangle className="size-3" /> Valores ilustrativos.</p>
          </div>
        </div>
      </section>

      <section className="py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">O carro chega, o preço já sai certo</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-slate-600">Pela placa ou pelo modelo, o sistema identifica o tipo do veículo e aplica o ajuste. Se não reconhecer, é um clique para escolher.</p>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {TIPOS_VEICULO.map((t) => (
              <div key={t.id} className="flex flex-col items-center gap-1 rounded-xl border border-slate-200 p-4 text-center">
                <t.icone className="size-7 text-blue-600" /><span className="text-sm font-semibold">{t.nome}</span><span className="text-[11px] text-slate-500">{t.exemplo}</span>
              </div>
            ))}
          </div>
          <div className="mx-auto mt-8 grid max-w-4xl gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-5"><p className="font-semibold">Preço fixo igual para todos</p><p className="mt-1 text-sm text-slate-600">Prefere manter a sua tabela? O sistema respeita — e mostra o sugerido ao lado, só como referência.</p></div>
            <div className="rounded-xl border border-slate-200 p-5"><p className="font-semibold">Preço fixo do carro + ajuste por tipo</p><p className="mt-1 text-sm text-slate-600">Sua tabela vale para carro; van, picape e caminhão recebem o ajuste automaticamente. Você escolhe.</p></div>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-12">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-3 px-4 text-center">
          <Search className="size-7 text-blue-600" />
          <p className="text-xl font-semibold">Preço certo é o que paga as contas da oficina no fim do mês.</p>
          <p className="text-slate-600">O cálculo vem em todos os planos. Comece pelo plano Oficina e veja o seu catálogo com o preço sugerido.</p>
        </div>
      </section>

      <section id="contato" className="scroll-mt-20 bg-blue-600 py-14">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 md:grid-cols-2">
          <div className="text-white"><h2 className="text-3xl font-bold">Quer ver o preço certo dos seus serviços?</h2><p className="mt-3 text-blue-100">Deixe seu contato: montamos o cálculo com os números da sua oficina na demonstração.</p></div>
          <div className="rounded-xl bg-white p-6 shadow-xl"><FormContato origem="site-precificacao" /></div>
        </div>
      </section>
    </SiteLayout>
  );
}
