// SITE-003 — modelo das landing pages por especialidade (tráfego pago: uma página por dor da oficina).
// Cada página passa só os textos e as telas; o formulário grava a origem (ex.: "lp-marketing") para medir cada campanha.
// Copy: docs/site/LANDING-PAGES.md. Telas: public/site/telas/lp (oficina real com nomes, placas, telefones e documentos borrados).
import { Link } from "@tanstack/react-router";
import { CheckCircle2, type LucideIcon } from "lucide-react";
import { FormContato, SiteLayout } from "@/components/site/SiteLayout";

export interface Recurso { icone: LucideIcon; titulo: string; texto: string; selo?: string }
export interface Tela { img: string; titulo: string; texto: string; celular?: boolean; bobina?: boolean }
export interface LandingProps {
  origem: string;
  selo: string;
  titulo: string;
  subtitulo: string;
  cta: string;
  provas: string[];
  dor: { titulo: string; itens: string[] };
  recursos: { titulo: string; subtitulo?: string; itens: Recurso[] };
  telas: Tela[];
  passos?: Array<[string, string]>;
  faq: Array<[string, string]>;
  fechamento: { titulo: string; texto: string };
  /** legenda abaixo das telas (padrão: telas reais com dados pessoais borrados) */
  notaTelas?: string;
}

const OUTRAS: Array<[string, string]> = [
  ["/site/marketing", "Marketing e WhatsApp"], ["/site/os-rapida", "OS rápida e consultas"], ["/site/financeiro", "Financeiro e DRE"],
  ["/site/estoque", "Estoque parado"], ["/site/balcao", "Venda balcão e NFC-e"], ["/site/diesel-frotas", "Diesel, vans e frotas"], ["/site/precificacao", "Preço certo da mão de obra"],
];

export function LandingEspecialidade(p: LandingProps) {
  return (
    <SiteLayout>
      <section className="bg-gradient-to-b from-blue-50 to-white">
        <div className="mx-auto max-w-5xl px-4 py-14 text-center md:py-20">
          <span className="inline-block rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">{p.selo}</span>
          <h1 className="mt-4 text-4xl font-extrabold leading-tight tracking-tight text-slate-900 md:text-5xl" data-testid="lp-titulo">{p.titulo}</h1>
          <p className="mx-auto mt-4 max-w-3xl text-lg text-slate-600">{p.subtitulo}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a href="#contato" className="rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700" data-testid="lp-cta">{p.cta}</a>
            <a href="#telas" className="rounded-lg border border-slate-300 bg-white px-5 py-3 font-semibold text-slate-800 hover:bg-slate-50">Ver as telas</a>
          </div>
          <ul className="mx-auto mt-8 flex max-w-3xl flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-slate-700">
            {p.provas.map((t) => <li key={t} className="flex items-center gap-1.5"><CheckCircle2 className="size-4 text-emerald-600" aria-hidden />{t}</li>)}
          </ul>
        </div>
      </section>

      <section className="py-12">
        <div className="mx-auto max-w-4xl px-4">
          <h2 className="text-center text-2xl font-bold md:text-3xl">{p.dor.titulo}</h2>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {p.dor.itens.map((t) => <li key={t} className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-slate-700">{t}</li>)}
          </ul>
        </div>
      </section>

      <section className="bg-slate-50 py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">{p.recursos.titulo}</h2>
          {p.recursos.subtitulo && <p className="mx-auto mt-3 max-w-2xl text-center text-slate-600">{p.recursos.subtitulo}</p>}
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {p.recursos.itens.map(({ icone: Ic, titulo, texto, selo }) => (
              <div key={titulo} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-2"><Ic className="size-6 text-blue-600" aria-hidden />{selo && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">{selo}</span>}</div>
                <h3 className="mt-3 font-semibold">{titulo}</h3><p className="mt-1 text-sm text-slate-600">{texto}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="telas" className="scroll-mt-20 py-14">
        <div className="mx-auto max-w-6xl px-4">
          <h2 className="text-center text-3xl font-bold">Veja por dentro</h2>
          <div className="mt-10 space-y-12">
            {p.telas.map((t, i) => (
              <figure key={t.img} className={`grid items-center gap-6 md:grid-cols-5 ${i % 2 ? "md:[&>img]:order-2" : ""}`}>
                <img src={`/site/telas/lp/${t.img}.jpg`} alt={t.titulo} loading="lazy"
                  className={t.celular ? "mx-auto w-64 rounded-[2rem] border-4 border-slate-800 shadow-xl md:col-span-2" : t.bobina ? "mx-auto w-60 rounded-sm bg-white shadow-xl ring-1 ring-slate-200 md:col-span-2" : "w-full rounded-xl border border-slate-200 shadow-lg md:col-span-3"} />
                <figcaption className={t.celular || t.bobina ? "md:col-span-3" : "md:col-span-2"}><p className="text-xl font-semibold">{t.titulo}</p><p className="mt-2 text-slate-600">{t.texto}</p></figcaption>
              </figure>
            ))}
          </div>
          <p className="mt-8 text-center text-xs text-slate-500">{p.notaTelas ?? "Telas reais do sistema. Nomes, placas, telefones e documentos foram borrados."}</p>
        </div>
      </section>

      {p.passos && (
        <section className="bg-slate-50 py-14">
          <div className="mx-auto max-w-5xl px-4">
            <h2 className="text-center text-3xl font-bold">Como funciona no dia a dia</h2>
            <ol className="mt-10 grid gap-4 md:grid-cols-4">
              {p.passos.map(([t, d], i) => (
                <li key={t} className="rounded-xl border border-slate-200 bg-white p-5"><span className="flex size-8 items-center justify-center rounded-full bg-blue-600 text-sm font-bold text-white">{i + 1}</span><p className="mt-3 font-semibold">{t}</p><p className="mt-1 text-sm text-slate-600">{d}</p></li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <section className="py-14">
        <div className="mx-auto max-w-3xl px-4">
          <h2 className="text-center text-3xl font-bold">Perguntas frequentes</h2>
          <div className="mt-8 divide-y divide-slate-200 rounded-xl border border-slate-200">
            {p.faq.map(([q, r]) => <details key={q} className="group p-4"><summary className="cursor-pointer font-medium">{q}</summary><p className="mt-2 text-slate-600">{r}</p></details>)}
          </div>
        </div>
      </section>

      <section id="contato" className="scroll-mt-20 bg-blue-700 py-14">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 md:grid-cols-2 md:items-center">
          <div className="text-white"><h2 className="text-3xl font-bold">{p.fechamento.titulo}</h2><p className="mt-3 text-blue-100">{p.fechamento.texto}</p></div>
          <div className="rounded-xl bg-white p-6 shadow-xl"><FormContato origem={p.origem} /></div>
        </div>
      </section>

      <section className="py-10">
        <div className="mx-auto max-w-5xl px-4 text-center">
          <p className="text-sm font-semibold text-slate-700">Conheça também</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            {OUTRAS.filter(([h]) => !h.endsWith(p.origem.replace("lp-", ""))).map(([h, t]) => <a key={h} href={h} className="rounded-full border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">{t}</a>)}
            <Link to="/site" className="rounded-full border border-slate-300 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50">Tudo o que o sistema faz</Link>
          </div>
        </div>
      </section>
    </SiteLayout>
  );
}
