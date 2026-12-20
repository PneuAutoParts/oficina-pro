// FEAT-OS-CHECKLIST-001 — desenho planificado do veículo (5 vistas) para marcar avarias tocando no lugar.
// Desenho próprio e genérico (utilitário/van), coordenadas das marcas guardadas de 0 a 1 em relação ao desenho inteiro.
import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TIPOS_AVARIA, novoId, type Avaria, type TipoAvaria } from "@/lib/checklist";

const W = 400, H = 300;
const traco = { fill: "#f4f6f8", stroke: "#3b4450", strokeWidth: 1.6, strokeLinejoin: "round" as const };
const vidro = { fill: "#d6e4f0", stroke: "#3b4450", strokeWidth: 1.2 };
const roda = { fill: "#3b4450" };
const rotulo = { fontSize: 9, fill: "#5c6670", textAnchor: "middle" as const, fontFamily: "Arial, sans-serif" };

/** lateral: frente para a esquerda (lado do motorista visto de fora) ou espelhada para a direita */
function Lateral({ y, espelhar }: { y: number; espelhar?: boolean }) {
  return (
    <g transform={espelhar ? `translate(${W},0) scale(-1,1)` : undefined}>
      <path d={`M48 ${y + 52} L48 ${y + 30} Q50 ${y + 20} 62 ${y + 16} L92 ${y + 6} Q98 ${y + 3} 108 ${y + 3} L346 ${y + 3} Q354 ${y + 3} 354 ${y + 11} L354 ${y + 52} Z`} {...traco} />
      <path d={`M66 ${y + 28} L94 ${y + 11} L120 ${y + 11} L120 ${y + 28} Z`} {...vidro} />
      <rect x={126} y={y + 11} width={40} height={17} rx={2} {...vidro} />
      <line x1={172} y1={y + 6} x2={172} y2={y + 52} stroke="#3b4450" strokeWidth={1} />
      <line x1={124} y1={y + 6} x2={124} y2={y + 52} stroke="#3b4450" strokeWidth={1} />
      <rect x={180} y={y + 11} width={70} height={17} rx={2} {...vidro} />
      <line x1={48} y1={y + 40} x2={354} y2={y + 40} stroke="#9aa3ad" strokeWidth={0.8} />
      <circle cx={94} cy={y + 54} r={11} {...roda} /><circle cx={94} cy={y + 54} r={4.5} fill="#c9ced4" />
      <circle cx={304} cy={y + 54} r={11} {...roda} /><circle cx={304} cy={y + 54} r={4.5} fill="#c9ced4" />
      <rect x={44} y={y + 36} width={8} height={6} rx={1} fill="#f2c94c" stroke="#3b4450" strokeWidth={0.8} />
      <rect x={350} y={y + 30} width={5} height={10} rx={1} fill="#e05a4f" stroke="#3b4450" strokeWidth={0.8} />
    </g>
  );
}

function Desenho() {
  return (
    <g>
      <Lateral y={6} />
      <text x={W / 2} y={84} {...rotulo}>LATERAL ESQUERDA (motorista)</text>

      {/* frente */}
      <rect x={14} y={104} width={72} height={78} rx={10} {...traco} />
      <path d="M22 112 L78 112 L74 138 L26 138 Z" {...vidro} />
      <rect x={18} y={150} width={16} height={9} rx={2} fill="#f2c94c" stroke="#3b4450" strokeWidth={0.8} />
      <rect x={66} y={150} width={16} height={9} rx={2} fill="#f2c94c" stroke="#3b4450" strokeWidth={0.8} />
      <rect x={38} y={152} width={24} height={14} rx={2} fill="#c9ced4" stroke="#3b4450" strokeWidth={0.8} />
      <rect x={16} y={182} width={14} height={10} rx={2} {...roda} /><rect x={70} y={182} width={14} height={10} rx={2} {...roda} />
      <text x={50} y={204} {...rotulo}>FRENTE</text>

      {/* teto / capô (vista de cima, frente para a esquerda) */}
      <rect x={104} y={110} width={192} height={70} rx={14} {...traco} />
      <path d="M128 114 L146 118 L146 172 L128 176 Z" {...vidro} />
      <line x1={118} y1={113} x2={118} y2={177} stroke="#9aa3ad" strokeWidth={0.8} />
      <rect x={156} y={120} width={130} height={50} rx={4} fill="none" stroke="#9aa3ad" strokeWidth={0.8} strokeDasharray="3 2" />
      <text x={200} y={204} {...rotulo}>CAPÔ E TETO (frente à esquerda)</text>

      {/* traseira */}
      <rect x={314} y={104} width={72} height={78} rx={8} {...traco} />
      <line x1={350} y1={108} x2={350} y2={176} stroke="#3b4450" strokeWidth={1} />
      <rect x={320} y={112} width={26} height={22} rx={2} {...vidro} /><rect x={354} y={112} width={26} height={22} rx={2} {...vidro} />
      <rect x={316} y={140} width={8} height={18} rx={1} fill="#e05a4f" stroke="#3b4450" strokeWidth={0.8} />
      <rect x={376} y={140} width={8} height={18} rx={1} fill="#e05a4f" stroke="#3b4450" strokeWidth={0.8} />
      <rect x={334} y={164} width={32} height={8} rx={1} fill="#fff" stroke="#3b4450" strokeWidth={0.8} />
      <rect x={316} y={182} width={14} height={10} rx={2} {...roda} /><rect x={370} y={182} width={14} height={10} rx={2} {...roda} />
      <text x={350} y={204} {...rotulo}>TRASEIRA</text>

      <Lateral y={214} espelhar />
      <text x={W / 2} y={294} {...rotulo}>LATERAL DIREITA (passageiro)</text>
    </g>
  );
}

const corDe = (t: TipoAvaria) => TIPOS_AVARIA.find((x) => x.id === t) ?? TIPOS_AVARIA[TIPOS_AVARIA.length - 1]!;

export function DesenhoAvarias({ avarias, onChange, somenteLeitura }: { avarias: Avaria[]; onChange?: (a: Avaria[]) => void; somenteLeitura?: boolean }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [tipo, setTipo] = useState<TipoAvaria>("risco");
  const [sel, setSel] = useState<string | null>(null);
  const editavel = !somenteLeitura && !!onChange;
  const selecionada = avarias.find((a) => a.id === sel) ?? null;

  const marcar = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!editavel || !svgRef.current) return;
    const r = svgRef.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    const nova: Avaria = { id: novoId("av"), x: Math.round(x * 1000) / 1000, y: Math.round(y * 1000) / 1000, tipo, obs: "" };
    onChange!([...avarias, nova]);
    setSel(nova.id);
  };

  return (
    <div className="space-y-2">
      {editavel && (
        <div className="flex flex-wrap items-center gap-1.5" role="radiogroup" aria-label="Tipo de avaria">
          <span className="mr-1 text-xs text-muted-foreground">Toque no desenho para marcar:</span>
          {TIPOS_AVARIA.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={tipo === t.id} onClick={() => setTipo(t.id)} data-testid={`avaria-tipo-${t.id}`}
              className={`flex items-center gap-1 rounded-full border px-2 py-1 text-xs ${tipo === t.id ? "border-primary bg-primary/10 font-medium" : "border-border"}`}>
              <span className="flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white" style={{ background: t.cor }}>{t.letra}</span>
              {t.nome}
            </button>
          ))}
        </div>
      )}
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className={`w-full rounded-md border bg-white ${editavel ? "cursor-crosshair touch-manipulation" : ""}`}
        onClick={marcar} data-testid="desenho-avarias" role="img" aria-label={`Desenho do veículo com ${avarias.length} avaria(s) marcada(s)`}>
        <Desenho />
        {avarias.map((a, i) => {
          const t = corDe(a.tipo);
          const ativo = a.id === sel;
          return (
            <g key={a.id} transform={`translate(${a.x * W},${a.y * H})`} data-testid="avaria-marca"
              onClick={(e) => { if (!editavel) return; e.stopPropagation(); setSel(a.id); }} className={editavel ? "cursor-pointer" : ""}>
              <circle r={ativo ? 9 : 7.5} fill={t.cor} stroke={ativo ? "#111" : "#fff"} strokeWidth={ativo ? 2 : 1.5} />
              <text y={3} fontSize={8} fontWeight={700} fill="#fff" textAnchor="middle" fontFamily="Arial, sans-serif">{t.letra}</text>
              <text x={10} y={-6} fontSize={7} fill="#111" fontFamily="Arial, sans-serif">{i + 1}</text>
            </g>
          );
        })}
      </svg>
      {editavel && selecionada && (
        <div className="flex flex-wrap items-center gap-2 rounded-md border p-2">
          <span className="text-xs font-medium">Marca {avarias.indexOf(selecionada) + 1} · {corDe(selecionada.tipo).nome}</span>
          <select aria-label="Tipo da marca selecionada" className="h-8 rounded-md border bg-background px-2 text-xs" value={selecionada.tipo}
            onChange={(e) => onChange!(avarias.map((a) => (a.id === selecionada.id ? { ...a, tipo: e.target.value as TipoAvaria } : a)))}>
            {TIPOS_AVARIA.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
          </select>
          <Input className="h-8 min-w-40 flex-1 text-xs" placeholder="Detalhe (opcional): ex. risco na porta" maxLength={200} value={selecionada.obs}
            onChange={(e) => onChange!(avarias.map((a) => (a.id === selecionada.id ? { ...a, obs: e.target.value } : a)))} />
          <Button type="button" size="sm" variant="ghost" onClick={() => { onChange!(avarias.filter((a) => a.id !== selecionada.id)); setSel(null); }}>
            <Trash2 className="mr-1 h-3.5 w-3.5" /> Tirar marca
          </Button>
        </div>
      )}
      {avarias.length > 0 && (
        <ol className="grid gap-x-4 gap-y-0.5 text-xs sm:grid-cols-2">
          {avarias.map((a, i) => (
            <li key={a.id}><span className="font-semibold">{i + 1}.</span> {corDe(a.tipo).nome}{a.obs ? ` — ${a.obs}` : ""}</li>
          ))}
        </ol>
      )}
    </div>
  );
}
