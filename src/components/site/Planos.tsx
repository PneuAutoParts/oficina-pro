// SITE-003 — cartões de planos do site. Dados: src/lib/planos.ts
import { useState } from "react";
import { Check } from "lucide-react";
import { DESCONTO_ANUAL, PLANOS, mensalNoAnual, reais, type PlanoId } from "@/lib/planos";

export function SeletorPeriodo({ anual, setAnual }: { anual: boolean; setAnual: (v: boolean) => void }) {
  return (
    <div className="mx-auto mt-6 flex w-fit items-center gap-1 rounded-full border border-slate-300 bg-white p-1 text-sm" role="radiogroup" aria-label="Período de cobrança">
      {([[false, "Mensal"], [true, `Anual · ${Math.round(DESCONTO_ANUAL * 12)} meses grátis`]] as const).map(([v, t]) => (
        <button key={t} type="button" role="radio" aria-checked={anual === v} onClick={() => setAnual(v)} data-testid={`periodo-${v ? "anual" : "mensal"}`}
          className={`rounded-full px-4 py-1.5 font-medium ${anual === v ? "bg-blue-600 text-white" : "text-slate-600 hover:text-slate-900"}`}>{t}</button>
      ))}
    </div>
  );
}

export function CartoesPlanos({ onEscolher, compacto = false }: { onEscolher?: (id: PlanoId) => void; compacto?: boolean }) {
  const [anual, setAnual] = useState(false);
  return (
    <>
      <SeletorPeriodo anual={anual} setAnual={setAnual} />
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4" data-testid="planos-cartoes">
        {PLANOS.map((p) => {
          const preco = anual ? mensalNoAnual(p) : p.mensal;
          return (
            <div key={p.id} data-testid={`plano-${p.id}`}
              className={`relative flex flex-col rounded-2xl border bg-white p-6 ${p.destaque ? "border-blue-600 shadow-xl ring-2 ring-blue-600" : "border-slate-200 shadow-sm"}`}>
              {p.selo && <span className={`absolute -top-3 left-6 rounded-full px-3 py-0.5 text-xs font-semibold ${p.destaque ? "bg-blue-600 text-white" : "bg-amber-100 text-amber-800"}`}>{p.selo}</span>}
              <p className="text-lg font-bold">{p.nome}</p>
              <p className="mt-1 min-h-[2.5rem] text-sm text-slate-600">{p.resumo}</p>
              <p className="mt-4"><span className="text-4xl font-extrabold tracking-tight" data-testid={`preco-${p.id}`}>{reais(preco)}</span><span className="text-slate-500">/mês</span></p>
              <p className="mt-1 h-5 text-xs text-slate-500">{anual ? `${reais(preco * 12)} por ano` : "sem fidelidade"}</p>
              <p className="mt-2 text-sm font-medium text-slate-700">{p.usuarios}</p>
              <button type="button" onClick={() => onEscolher?.(p.id)} data-testid={`escolher-${p.id}`}
                className={`mt-5 rounded-lg px-4 py-2.5 font-semibold ${p.destaque ? "bg-blue-600 text-white hover:bg-blue-700" : "border border-slate-300 text-slate-800 hover:bg-slate-50"}`}>
                Quero o {p.nome}
              </button>
              <ul className="mt-5 space-y-2 text-sm text-slate-700">
                {(compacto ? p.inclui.slice(0, 4) : p.inclui).map((i) => (
                  <li key={i} className={`flex gap-2 ${i.startsWith("Tudo do plano") ? "font-semibold" : ""}`}><Check className="mt-0.5 size-4 shrink-0 text-emerald-600" />{i}</li>
                ))}
                {compacto && p.inclui.length > 4 && <li className="pl-6 text-slate-500">e mais {p.inclui.length - 4} itens</li>}
              </ul>
            </div>
          );
        })}
      </div>
    </>
  );
}
