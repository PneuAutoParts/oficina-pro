// FEAT-OS-CHECKLIST-001 — versão para imprimir / salvar em PDF (só aparece na impressão: hidden print:block).
import { DesenhoAvarias } from "@/components/os/checklist/DesenhoAvarias";
import { COMBUSTIVEL_NOMES, SITUACOES, type ChecklistModelo, type ChecklistRespostas, type Foto } from "@/lib/checklist";

export interface DadosChecklistImpresso {
  oficina: { nome: string; telefone?: string | null; logo?: string | null };
  numero: string;
  placa: string;
  veiculo: string;
  cliente: string | null;
  m: ChecklistModelo;
  r: ChecklistRespostas;
  fotos: Foto[];
  urls: Record<string, string>;
  cienciaNome: string;
  assinatura: string | null;
  concluidoEm: string | null;
}

const rot = "mb-1 text-[0.8em] font-bold uppercase tracking-wide text-neutral-600";
const dt = (s: string | null) => (s ? new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");

export function ChecklistImpresso({ d }: { d: DadosChecklistImpresso }) {
  const { m, r } = d;
  return (
    <div className="hidden bg-white text-[11px] leading-snug text-black print:block" data-testid="checklist-impresso" style={{ fontFamily: "Arial, Helvetica, sans-serif" }}>
      <style>{"@page { size: A4; margin: 10mm; }"}</style>
      <header className="mb-3 flex items-start justify-between border-b-2 border-neutral-800 pb-2">
        <div className="flex items-start gap-3">
          {d.oficina.logo && <img src={d.oficina.logo} alt="" className="max-h-14 max-w-32 object-contain" />}
          <div>
            {!d.oficina.logo && <p className="text-[1.5em] font-bold">{d.oficina.nome}</p>}
            {d.oficina.telefone && <p>{d.oficina.telefone}</p>}
          </div>
        </div>
        <div className="text-right">
          <p className="text-[1.3em] font-bold">CHECKLIST DE ENTRADA</p>
          <p className="font-semibold">OS {d.numero}</p>
          <p>{d.placa}{d.veiculo ? ` · ${d.veiculo}` : ""}</p>
          {d.cliente && <p>Cliente: {d.cliente}</p>}
        </div>
      </header>

      <div className="mb-3 flex flex-wrap gap-x-8 gap-y-1">
        {m.km && <p><b>KM:</b> {r.km != null ? r.km.toLocaleString("pt-BR") : "—"}</p>}
        {m.combustivel && <p><b>Combustível:</b> {r.combustivel != null ? COMBUSTIVEL_NOMES[r.combustivel] : "—"}</p>}
        {m.luzes.ativo && <p><b>Luzes acesas no painel:</b> {r.luzes.length ? r.luzes.join(", ") : r.sem_luzes ? "nenhuma" : "—"}</p>}
      </div>

      {m.secoes.length > 0 && (
        <div className="mb-3 grid grid-cols-3 gap-3">
          {m.secoes.map((s) => (
            <div key={s.id} className="break-inside-avoid">
              <p className={rot}>{s.titulo}</p>
              <table className="w-full border-collapse">
                <tbody>
                  {s.itens.map((i) => {
                    const resp = r.itens[i.id];
                    const sit = SITUACOES.find((x) => x.id === resp?.s);
                    return (
                      <tr key={i.id} className="border-b border-neutral-200 align-top">
                        <td className="py-0.5 pr-1">{i.nome}{resp?.obs ? <span className="block text-[0.9em] text-neutral-600">{resp.obs}</span> : null}</td>
                        <td className={`w-16 py-0.5 text-right ${resp?.s === "problema" ? "font-bold" : ""}`}>{sit?.curto ?? "—"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {m.avarias && (
        <div className="mb-3 break-inside-avoid">
          <p className={rot}>Avarias {r.sem_avarias && r.avarias.length === 0 ? "— nenhuma" : ""}</p>
          <div className="mx-auto max-w-[100mm]"><DesenhoAvarias avarias={r.avarias} somenteLeitura /></div>
        </div>
      )}

      {(m.objetos && r.objetos) || (m.observacoes && r.observacoes) ? (
        <div className="mb-3 grid grid-cols-2 gap-3">
          {m.objetos && r.objetos && <div><p className={rot}>Objetos no veículo</p><p className="whitespace-pre-line">{r.objetos}</p></div>}
          {m.observacoes && r.observacoes && <div><p className={rot}>Observações</p><p className="whitespace-pre-line">{r.observacoes}</p></div>}
        </div>
      ) : null}

      {m.fotos.ativo && d.fotos.length > 0 && (
        <div className="mb-3">
          <p className={rot}>Fotos ({d.fotos.length})</p>
          <div className="grid grid-cols-5 gap-2">
            {d.fotos.map((f) => (
              <figure key={f.path} className="break-inside-avoid">
                {d.urls[f.path] ? <img src={d.urls[f.path]} alt={f.legenda} className="h-24 w-full rounded border object-cover" /> : <div className="h-24 rounded border" />}
                <figcaption className="text-center text-[0.9em]">{f.legenda || "Foto"}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      )}

      <div className="mt-2 break-inside-avoid border-t border-neutral-400 pt-1.5">
        {m.termo && <p className="mb-1 text-[0.95em]">{m.termo}</p>}
        <div className="flex items-end justify-between gap-6">
          <div className="w-80 text-center">
            {d.assinatura ? <img src={d.assinatura} alt="Assinatura" className="mx-auto h-14 object-contain" /> : <div className="h-14" />}
            <div className="border-t border-neutral-800 pt-0.5">{d.cienciaNome || "Assinatura do cliente"}</div>
          </div>
          <p className="text-right text-[0.9em] text-neutral-600">Ciência em: {dt(d.concluidoEm)}<br />Impresso em: {dt(new Date().toISOString())}</p>
        </div>
      </div>
    </div>
  );
}
