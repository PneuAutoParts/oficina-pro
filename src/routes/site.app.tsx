// SITE-001 — página pública de apresentação do app (sem login). Copy: docs/site/COPY.md
import { createFileRoute, Link } from "@tanstack/react-router";
import { Briefcase, Headset, Laptop, Smartphone, Tablet, Wallet, Wrench } from "lucide-react";
import { FormContato, SiteLayout } from "@/components/site/SiteLayout";
import { MARCA, metaEndereco } from "@/lib/marca";

const TITULO = `O app ${MARCA.NOME} — no balcão, no pátio e no escritório`;
const DESCRICAO = "O mesmo sistema no computador, no tablet e no celular, sem instalar nada. Cada pessoa da oficina entra com o seu usuário e vê a tela do seu trabalho.";

export const Route = createFileRoute("/site/app")({
  head: () => ({ meta: [{ title: TITULO }, { name: "description", content: DESCRICAO }, { property: "og:title", content: TITULO }, { property: "og:description", content: DESCRICAO }, { property: "og:image", content: "/site/telas/m-atendimento.jpg" }, ...metaEndereco("/site/app").meta], links: metaEndereco("/site/app").links }),
  component: PaginaApp,
});

const PERFIS: Array<[typeof Headset, string, string]> = [
  [Headset, "Atendente", "Recebe o carro pela placa, monta o orçamento, acompanha o pátio e avisa o cliente pelo WhatsApp."],
  [Wrench, "Mecânico", "Vê os serviços dele, o que está em andamento e as observações de cada OS."],
  [Briefcase, "Dono e gerente", "Faturamento, lucro, contas, produtividade da equipe e o que precisa de atenção hoje."],
  [Wallet, "Financeiro", "Contas a receber e a pagar, caixa do dia, conciliação e notas."],
];

function PaginaApp() {
  return (
    <SiteLayout>
      <section className="bg-gradient-to-b from-blue-50 to-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-[1.2fr_1fr] md:py-20">
          <div>
            <h1 className="text-4xl font-extrabold leading-tight tracking-tight md:text-5xl" data-testid="site-app-titulo">O {MARCA.NOME} no balcão, no pátio e no escritório</h1>
            <p className="mt-4 text-lg text-slate-600">{DESCRICAO}</p>
            <div className="mt-6 flex flex-wrap items-center gap-5 text-sm text-slate-600">
              <span className="flex items-center gap-2"><Laptop className="size-5 text-blue-600" /> Computador</span>
              <span className="flex items-center gap-2"><Tablet className="size-5 text-blue-600" /> Tablet</span>
              <span className="flex items-center gap-2"><Smartphone className="size-5 text-blue-600" /> Celular</span>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#contato" className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700">Agendar demonstração</a>
              <Link to="/login" className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-800 hover:bg-slate-50">Entrar no sistema</Link>
            </div>
          </div>
          <div className="flex justify-center gap-4">
            <img src="/site/telas/m-atendimento.jpg" alt="Painel de atendimento no celular" className="w-40 rounded-[1.75rem] border-[6px] border-slate-900 shadow-2xl sm:w-48" />
            <img src="/site/telas/m-painel.jpg" alt="Painel no celular" className="mt-10 w-40 rounded-[1.75rem] border-[6px] border-slate-900 shadow-2xl sm:w-48" />
          </div>
        </div>
      </section>

      <section className="py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">Uma tela para cada pessoa da oficina</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PERFIS.map(([Ic, t, d]) => (
              <div key={t} className="rounded-xl border border-slate-200 p-5">
                <Ic className="size-7 text-blue-600" /><p className="mt-3 font-semibold">{t}</p><p className="mt-1 text-sm text-slate-600">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-slate-50 py-14">
        <div className="mx-auto max-w-4xl px-4">
          <h2 className="text-center text-3xl font-bold">Comece em 3 passos</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {[["Dados da oficina", "Nome, contato e o custo da sua hora técnica."], ["Sua equipe", "Crie o acesso de cada um, com o perfil certo."], ["Primeira OS", "Digite a placa do primeiro carro do dia."]].map(([t, d], i) => (
              <li key={t} className="rounded-xl border border-slate-200 bg-white p-5">
                <span className="flex size-9 items-center justify-center rounded-full bg-blue-600 font-bold text-white">{i + 1}</span>
                <p className="mt-3 font-semibold">{t}</p><p className="mt-1 text-sm text-slate-600">{d}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 text-center"><a href="/site#funcionalidades" className="font-semibold text-blue-700 hover:underline">Ver todas as funcionalidades →</a></p>
        </div>
      </section>

      <section id="contato" className="scroll-mt-20 bg-blue-600 py-14">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 md:grid-cols-2">
          <div className="text-white"><h2 className="text-3xl font-bold">Quer ver o sistema funcionando com a sua oficina?</h2><p className="mt-3 text-blue-100">Deixe seu contato e marcamos uma demonstração.</p></div>
          <div className="rounded-xl bg-white p-6 shadow-xl"><FormContato origem="site-app" /></div>
        </div>
      </section>
    </SiteLayout>
  );
}
