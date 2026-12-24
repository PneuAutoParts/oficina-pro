// FEAT-MKT-001 — página pública da pesquisa de satisfação (sem login), aberta pelo link enviado ao cliente.
// Lê e responde só pela chave do link (RPCs pesquisa_publica_*). Os botões do Google e do site aparecem para TODOS
// depois de responder (o Google proíbe pedir avaliação só a quem ficou satisfeito — "review gating").
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, ExternalLink, Loader2, Star } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ASPECTOS } from "@/lib/marketing";

export const Route = createFileRoute("/avaliacao/$token")({
  ssr: false,
  head: () => ({ meta: [{ title: "Avalie nosso serviço" }, { name: "robots", content: "noindex" }] }),
  component: AvaliacaoPage,
});

interface Dados {
  erro?: string;
  oficina: string; logo: string | null; primeiro_nome: string; veiculo: string | null; placa: string | null; os: string;
  respondida: boolean; expirada: boolean; perguntar_ces: boolean; perguntar_aspectos: boolean;
  link_google: string | null; link_site: string | null;
}
const CES = ["Muito difícil", "Difícil", "Normal", "Fácil", "Muito fácil"];

function AvaliacaoPage() {
  const { token } = Route.useParams();
  const [d, setD] = useState<Dados | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [nps, setNps] = useState<number | null>(null);
  const [ces, setCes] = useState<number | null>(null);
  const [asp, setAsp] = useState<Record<string, number>>({});
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    void (async () => {
      const { data, error } = await supabase.rpc("pesquisa_publica_obter", { p_token: token });
      setD(error ? ({ erro: "Não foi possível abrir a pesquisa. Tente de novo." } as Dados) : (data as unknown as Dados));
      setCarregando(false);
    })();
  }, [token]);

  const enviar = async () => {
    if (nps == null) { setErro("Escolha uma nota de 0 a 10."); return; }
    setEnviando(true); setErro(null);
    const { data, error } = await supabase.rpc("pesquisa_publica_responder", {
      p_token: token, p_nps: nps, p_ces: ces, p_atendimento: asp["atendimento"] ?? null, p_prazo: asp["prazo"] ?? null,
      p_preco: asp["preco"] ?? null, p_qualidade: asp["qualidade"] ?? null, p_comentario: comentario,
    } as never);
    setEnviando(false);
    const r = data as { ok?: boolean; erro?: string } | null;
    if (error || !r?.ok) { setErro(r?.erro ?? "Não foi possível enviar. Tente de novo."); return; }
    setPronto(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const abrir = (destino: "google" | "site", url: string) => {
    // o cliente do Supabase só dispara a chamada quando alguém espera o resultado (then)
    void supabase.rpc("pesquisa_publica_clique", { p_token: token, p_destino: destino }).then(() => undefined);
    window.open(url, "_blank", "noopener");
  };

  const casca = (filho: React.ReactNode) => (
    <div className="min-h-screen bg-neutral-100 px-4 py-6 text-neutral-900" style={{ colorScheme: "light" }}>
      <div className="mx-auto max-w-md space-y-4">
        {d && !d.erro && (
          <div className="flex items-center gap-3">
            {d.logo && <img src={d.logo} alt="" className="h-12 w-12 rounded object-contain" />}
            <p className="text-lg font-bold">{d.oficina}</p>
          </div>
        )}
        <div className="rounded-xl bg-white p-5 shadow-sm">{filho}</div>
        <p className="text-center text-[11px] text-neutral-400">Suas respostas são usadas só para melhorar o atendimento.</p>
      </div>
    </div>
  );

  if (carregando) return casca(<p className="flex items-center justify-center gap-2 py-8 text-neutral-500"><Loader2 className="size-4 animate-spin" /> Carregando…</p>);
  if (!d || d.erro) return casca(<p className="py-6 text-center">{d?.erro === "link inválido" ? "Este link não é válido." : d?.erro}</p>);

  const botoesFinais = (d.link_google || d.link_site) && (
    <div className="space-y-2 pt-2" data-testid="av-links">
      {d.link_google && (
        <button type="button" onClick={() => abrir("google", d.link_google!)} data-testid="av-google"
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white">
          <Star className="size-4 fill-white" /> Avaliar no Google <ExternalLink className="size-3.5 opacity-80" />
        </button>
      )}
      {d.link_site && (
        <button type="button" onClick={() => abrir("site", d.link_site!)} data-testid="av-site"
          className="flex w-full items-center justify-center gap-2 rounded-lg border border-neutral-300 px-4 py-3 font-medium">
          Conhecer nosso site <ExternalLink className="size-3.5 opacity-70" />
        </button>
      )}
    </div>
  );

  if (pronto || d.respondida) {
    const baixa = pronto && nps != null && nps <= 6;
    return casca(
      <div className="space-y-3 text-center" data-testid="av-obrigado">
        <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
        <p className="text-xl font-bold">Obrigado{d.primeiro_nome ? `, ${d.primeiro_nome}` : ""}!</p>
        <p className="text-neutral-600">
          {pronto ? (baixa ? "Sentimos muito que a experiência não foi a esperada. Nossa equipe vai entrar em contato para resolver." : "Sua opinião ajuda muito a nossa equipe.") : "Esta pesquisa já foi respondida."}
        </p>
        {botoesFinais && <p className="pt-2 text-sm text-neutral-600">Se puder, deixe também sua avaliação pública:</p>}
        {botoesFinais}
      </div>,
    );
  }
  if (d.expirada) return casca(<p className="py-6 text-center">Este link de pesquisa expirou. Obrigado pela atenção!</p>);

  return casca(
    <div className="space-y-6">
      <div>
        <p className="text-lg font-semibold">Olá{d.primeiro_nome ? `, ${d.primeiro_nome}` : ""}!</p>
        <p className="text-sm text-neutral-600">Como foi o serviço {d.veiculo || d.placa ? `no seu ${d.veiculo ?? d.placa}` : ""} (OS {d.os})? Leva menos de 1 minuto.</p>
      </div>

      <div className="space-y-2">
        <p className="font-medium">De 0 a 10, quanto você recomendaria a {d.oficina} a um amigo?</p>
        <div className="grid grid-cols-11 gap-1" role="radiogroup" aria-label="Nota de 0 a 10" data-testid="av-nps">
          {Array.from({ length: 11 }, (_, i) => (
            <button key={i} type="button" role="radio" aria-checked={nps === i} onClick={() => setNps(i)}
              className={`aspect-square rounded-md border text-sm font-semibold ${nps === i ? (i <= 6 ? "border-red-500 bg-red-500 text-white" : i <= 8 ? "border-amber-500 bg-amber-500 text-white" : "border-emerald-600 bg-emerald-600 text-white") : "border-neutral-300 bg-white"}`}>
              {i}
            </button>
          ))}
        </div>
        <div className="flex justify-between text-[11px] text-neutral-500"><span>Nada provável</span><span>Muito provável</span></div>
      </div>

      {d.perguntar_ces && (
        <div className="space-y-2">
          <p className="font-medium">Foi fácil resolver o que você precisava com a gente?</p>
          <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label="Facilidade" data-testid="av-ces">
            {CES.map((r, i) => (
              <button key={r} type="button" role="radio" aria-checked={ces === i + 1} onClick={() => setCes(i + 1)}
                className={`rounded-md border px-1 py-2 text-[11px] leading-tight ${ces === i + 1 ? "border-blue-600 bg-blue-600 font-semibold text-white" : "border-neutral-300 bg-white"}`}>
                {r}
              </button>
            ))}
          </div>
        </div>
      )}

      {d.perguntar_aspectos && (
        <div className="space-y-2" data-testid="av-aspectos">
          <p className="font-medium">Avalie rapidinho <span className="text-sm font-normal text-neutral-500">(opcional)</span></p>
          {ASPECTOS.map((a) => (
            <div key={a.k} className="flex items-center justify-between gap-2">
              <span className="text-sm">{a.nome}</span>
              <div className="flex gap-0.5" role="radiogroup" aria-label={a.nome}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} type="button" role="radio" aria-checked={asp[a.k] === n} aria-label={`${n} estrela${n > 1 ? "s" : ""}`} onClick={() => setAsp({ ...asp, [a.k]: n })} className="p-1">
                    <Star className={`size-6 ${(asp[a.k] ?? 0) >= n ? "fill-amber-400 text-amber-400" : "text-neutral-300"}`} />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="space-y-1">
        <label htmlFor="av-coment" className="font-medium">Quer contar algo? <span className="text-sm font-normal text-neutral-500">(opcional)</span></label>
        <textarea id="av-coment" rows={3} maxLength={1000} value={comentario} onChange={(e) => setComentario(e.target.value)}
          className="w-full rounded-md border border-neutral-300 bg-white p-2 text-sm" placeholder="Elogio, sugestão ou o que podemos melhorar" />
      </div>

      {erro && <p className="text-sm text-red-600" data-testid="av-erro">{erro}</p>}
      <button type="button" onClick={enviar} disabled={enviando} data-testid="av-enviar"
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white disabled:opacity-60">
        {enviando && <Loader2 className="size-4 animate-spin" />} Enviar avaliação
      </button>
    </div>,
  );
}
