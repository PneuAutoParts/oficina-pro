// FEAT-OS-CHECKLIST-001 — assinatura do cliente com o dedo/mouse; devolve PNG em data URL (limite do banco: 250.000 caracteres).
import { useEffect, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import { Button } from "@/components/ui/button";

const LARG = 600, ALT = 200;

export function AssinaturaPad({ valor, onChange, desabilitado }: { valor: string | null; onChange: (png: string | null) => void; desabilitado?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const desenhando = useRef(false);
  const ultimo = useRef<{ x: number; y: number } | null>(null);
  const riscou = useRef(false);
  const [vazio, setVazio] = useState(!valor);

  // mostra a assinatura já salva
  useEffect(() => {
    const c = ref.current, ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, LARG, ALT);
    if (valor) {
      const img = new Image();
      img.onload = () => ctx.drawImage(img, 0, 0, LARG, ALT);
      img.src = valor;
    }
    setVazio(!valor);
  }, [valor]);

  const ponto = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * LARG, y: ((e.clientY - r.top) / r.height) * ALT };
  };
  const inicio = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (desabilitado) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    desenhando.current = true;
    ultimo.current = ponto(e);
  };
  const mover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!desenhando.current || desabilitado) return;
    const ctx = ref.current!.getContext("2d")!;
    const p = ponto(e);
    ctx.strokeStyle = "#111";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(ultimo.current!.x, ultimo.current!.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ultimo.current = p;
    riscou.current = true;
    setVazio(false);
  };
  const fim = () => {
    if (!desenhando.current) return;
    desenhando.current = false;
    if (riscou.current) onChange(ref.current!.toDataURL("image/png"));
    riscou.current = false;
  };
  const limpar = () => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, LARG, ALT);
    setVazio(true);
    onChange(null);
  };

  return (
    <div className="space-y-1">
      <div className="relative">
        <canvas ref={ref} width={LARG} height={ALT} data-testid="assinatura-pad" aria-label="Área para o cliente assinar"
          className={`w-full touch-none rounded-md border bg-white ${desabilitado ? "opacity-70" : "cursor-crosshair"}`}
          onPointerDown={inicio} onPointerMove={mover} onPointerUp={fim} onPointerLeave={fim} onPointerCancel={fim} />
        {vazio && <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-muted-foreground">Assine aqui com o dedo</span>}
        <div className="pointer-events-none absolute bottom-6 left-6 right-6 border-b border-dashed border-neutral-300" />
      </div>
      {!desabilitado && (
        <Button type="button" size="sm" variant="ghost" onClick={limpar} disabled={vazio}><Eraser className="mr-1 h-3.5 w-3.5" /> Limpar assinatura</Button>
      )}
    </div>
  );
}
