// SITE-003 — página pública de planos e preços. Dados: src/lib/planos.ts · Copy: docs/site/COPY.md
import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, Minus } from "lucide-react";
import { FormContato, SiteLayout } from "@/components/site/SiteLayout";
import { CartoesPlanos } from "@/components/site/Planos";
import { MARCA, metaEndereco } from "@/lib/marca";
import { COMPARACAO, ORDEM, PLANOS, incluiNoPlano, type PlanoId } from "@/lib/planos";

const TITULO = `Planos e preços — ${MARCA.NOME}`;
const DESCRICAO = "Escolha pelo que a sua oficina usa: orçamento e OS, gestão com estoque e financeiro, notas fiscais ou tudo incluso com consulta de placa.";

export const Route = createFileRoute("/site/planos")({
  validateSearch: (s: Record<string, unknown>): { plano?: PlanoId | undefined } => ({ plano: ORDEM.includes(s["plano"] as PlanoId) ? (s["plano"] as PlanoId) : undefined }),
  head: () => ({ meta: [{ title: TITULO }, { name: "description", content: DESCRICAO }, { property: "og:title", content: TITULO }, { property: "og:description", content: DESCRICAO }, ...metaEndereco("/site/planos").meta], links: metaEndereco("/site/planos").links }),
  component: PaginaPlanos,
});

const FAQ: Array<[string, string]> = [
  ["Posso trocar de plano depois?", "Pode, a qualquer momento. Subiu de plano, as telas novas aparecem na hora; os seus dados continuam os mesmos."],
  ["Tem fidelidade?", "No mensal, não: cancele quando quiser. No anual, você paga 10 meses e usa 12."],
  ["Tem taxa de implantação?", "Não. A importação dos seus clientes, veículos e peças é gratuita no plano anual e tem valor à parte no mensal."],
  ["E se eu passar das notas ou consultas incluídas?", "Você não fica sem emitir: o excedente é cobrado por unidade no mês seguinte, e o sistema avisa antes de chegar no limite."],
  ["A nota fiscal já funciona?", "As notas já são geradas e conferidas a partir da OS. A transmissão automática para a prefeitura e a SEFAZ está em implantação; quem assinar o plano Fiscal agora garante o preço de lançamento."],
  ["Preciso de certificado digital?", "Para emitir NF-e, sim (A1). Para NFS-e depende da prefeitura. A gente ajuda na configuração."],
];

function PaginaPlanos() {
  const { plano: inicial } = Route.useSearch();
  const [plano, setPlano] = useState<PlanoId | null>(inicial ?? null);
  const escolher = (id: PlanoId) => { setPlano(id); document.getElementById("contato")?.scrollIntoView({ behavior: "smooth" }); };
  const nomePlano = PLANOS.find((p) => p.id === plano)?.nome;
  let grupoAnterior = "";
  return (
    <SiteLayout>
      <section className="bg-gradient-to-b from-blue-50 to-white py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h1 className="text-center text-4xl font-extrabold tracking-tight md:text-5xl" data-testid="planos-titulo">Pague pelo que a sua oficina usa</h1>
          <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-slate-600">Comece com orçamento e OS e suba de plano quando precisar de estoque, financeiro, nota fiscal ou consulta de placa. Sem fidelidade no mensal.</p>
          <CartoesPlanos onEscolher={escolher} />
          <p className="mt-6 text-center text-xs text-slate-500">Valores por oficina (uma unidade). Mais de uma unidade? Fale com a gente.</p>
        </div>
      </section>

      <section className="py-14">
        <div className="mx-auto max-w-5xl px-4">
          <h2 className="text-center text-3xl font-bold">Compare os planos</h2>
          <div className="mt-8 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[640px] text-sm" data-testid="planos-tabela">
              <thead className="bg-slate-50">
                <tr><th className="p-3 text-left font-semibold">Funcionalidade</th>{PLANOS.map((p) => <th key={p.id} className={`p-3 text-center font-semibold ${p.destaque ? "text-blue-700" : ""}`}>{p.nome}</th>)}</tr>
              </thead>
              <tbody>
                {COMPARACAO.map(([grupo, item, minimo, obs]) => {
                  const cabecalho = grupo !== grupoAnterior; grupoAnterior = grupo;
                  return [
                    cabecalho && <tr key={`g-${grupo}`} className="bg-slate-50/60"><td colSpan={5} className="px-3 pt-4 pb-1 text-xs font-bold uppercase tracking-wider text-blue-700">{grupo}</td></tr>,
                    <tr key={item} className="border-t border-slate-100">
                      <td className="p-3">{item}{obs && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">{obs}</span>}</td>
                      {ORDEM.map((id) => <td key={id} className="p-3 text-center">{incluiNoPlano(minimo, id) ? <Check className="mx-auto size-5 text-emerald-600" aria-label="incluso" /> : <Minus className="mx-auto size-4 text-slate-300" aria-label="não incluso" />}</td>)}
                    </tr>,
                  ];
                })}
                <tr className="border-t border-slate-200 bg-slate-50 font-medium"><td className="p-3">Usuários</td>{PLANOS.map((p) => <td key={p.id} className="p-3 text-center text-xs">{p.usuarios}</td>)}</tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-14">
        <div className="mx-auto max-w-3xl px-4">
          <h2 className="text-center text-3xl font-bold">Dúvidas sobre os planos</h2>
          <div className="mt-8 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {FAQ.map(([p, r]) => (
              <details key={p} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">{p}<span className="text-slate-400 transition-transform group-open:rotate-45">+</span></summary>
                <p className="mt-2 text-slate-600">{r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section id="contato" className="scroll-mt-20 bg-blue-600 py-14">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 md:grid-cols-2">
          <div className="text-white">
            <h2 className="text-3xl font-bold">{nomePlano ? `Vamos começar com o plano ${nomePlano}?` : "Ficou em dúvida entre dois planos?"}</h2>
            <p className="mt-3 text-blue-100">{nomePlano ? "Deixe seu contato: mostramos o sistema funcionando e liberamos o acesso." : "Deixe seu contato e indicamos o plano certo para o tamanho da sua oficina."}</p>
          </div>
          <div className="rounded-xl bg-white p-6 shadow-xl"><FormContato key={plano ?? "nenhum"} origem={plano ? `site-plano:${plano}` : "site-planos"} plano={nomePlano} /></div>
        </div>
      </section>
    </SiteLayout>
  );
}
