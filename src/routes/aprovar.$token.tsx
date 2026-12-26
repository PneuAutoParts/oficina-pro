// FEAT-ORC-OS-001 parte 4b — página pública de aprovação do orçamento (sem login), aberta pelo link enviado ao cliente.
// Lê e responde só pela chave do link (RPCs orcamento_publico_*). O cliente aprova ou recusa cada item; pode mudar
// a resposta até a oficina dar andamento. Nada aqui é obrigatório para a oficina: ela pode continuar marcando na tela.
import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Check, CheckCircle2, Loader2, Phone, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { formatCurrency, formatDate } from "@/lib/format";
import { telefoneWhatsapp } from "@/lib/compartilhar";

export const Route = createFileRoute("/aprovar/$token")({
  ssr: false,
  head: () => ({ meta: [{ title: "Aprovação do orçamento" }, { name: "robots", content: "noindex" }] }),
  component: AprovarPage,
});

type Decisao = "aprovado" | "recusado" | "pendente";
interface Item { id: string; tipo: string; descricao: string; quantidade: number; valor_unitario: number; desconto: number; subtotal: number; decisao: Decisao }
interface Dados {
  erro?: string;
  oficina: string; logo: string | null; oficina_telefone: string | null; ddi: string | null;
  primeiro_nome: string; veiculo: string | null; placa: string | null; numero: string; validade: string | null;
  condicao_pagamento: string | null; observacoes: string | null; desconto: number; total_geral: number;
  respondido_em: string | null; nome: string | null; comentario: string | null; expirado: boolean; fechado: boolean;
  itens: Item[];
}

const rpc = (fn: string, args: Record<string, unknown>) =>
  (supabase.rpc as unknown as (f: string, a: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>)(fn, args);

function AprovarPage() {
  const { token } = Route.useParams();
  const [d, setD] = useState<Dados | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [escolha, setEscolha] = useState<Record<string, Decisao>>({});
  const [nome, setNome] = useState("");
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pronto, setPronto] = useState(false);
  const [editando, setEditando] = useState(false);

  const carregar = async () => {
    const { data, error } = await rpc("orcamento_publico_obter", { p_token: token });
    const dd = error ? ({ erro: "Não foi possível abrir o orçamento. Tente de novo." } as Dados) : (data as Dados);
    setD(dd);
    if (dd && !dd.erro) {
      setEscolha(Object.fromEntries(dd.itens.map((i) => [i.id, i.decisao])));
      setNome(dd.nome ?? ""); setComentario(dd.comentario ?? "");
    }
    setCarregando(false);
  };
  useEffect(() => { void carregar(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  const itens = useMemo(() => d?.itens ?? [], [d]);
  const soma = (dec: Decisao) => itens.filter((i) => escolha[i.id] === dec).reduce((s, i) => s + Number(i.subtotal), 0);
  const pendentes = itens.filter((i) => (escolha[i.id] ?? "pendente") === "pendente").length;

  const enviar = async () => {
    const decisoes = itens.filter((i) => escolha[i.id] === "aprovado" || escolha[i.id] === "recusado").map((i) => ({ id: i.id, decisao: escolha[i.id] }));
    if (decisoes.length === 0) { setErro("Toque em Aprovar ou Recusar em pelo menos um item."); return; }
    setEnviando(true); setErro(null);
    const { data, error } = await rpc("orcamento_publico_responder", { p_token: token, p_decisoes: decisoes, p_nome: nome, p_comentario: comentario });
    setEnviando(false);
    const r = data as { ok?: boolean; erro?: string } | null;
    if (error || !r?.ok) { setErro(r?.erro ?? "Não foi possível enviar. Tente de novo."); return; }
    setPronto(true); setEditando(false);
    await carregar();
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const telOficina = d?.oficina_telefone ? telefoneWhatsapp(d.oficina_telefone, d.ddi ?? undefined) : null;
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
        {telOficina && (
          <a href={`https://wa.me/${telOficina}`} target="_blank" rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 text-sm text-neutral-600 underline" data-testid="ap-falar">
            <Phone className="size-4" aria-hidden /> Falar com a oficina
          </a>
        )}
      </div>
    </div>
  );

  if (carregando) return casca(<p className="flex items-center justify-center gap-2 py-8 text-neutral-500"><Loader2 className="size-4 animate-spin" /> Carregando…</p>);
  if (!d || d.erro) return casca(<p className="py-6 text-center">{d?.erro === "link inválido" ? "Este link não é válido. Peça um novo link à oficina." : d?.erro}</p>);

  const nomeCli = d.primeiro_nome ? d.primeiro_nome.charAt(0).toUpperCase() + d.primeiro_nome.slice(1).toLowerCase() : "";
  const cabecalho = (
    <div>
      <p className="text-lg font-semibold">Olá{nomeCli ? `, ${nomeCli}` : ""}!</p>
      <p className="text-sm text-neutral-600">
        Orçamento {d.numero}{d.veiculo || d.placa ? ` · ${[d.veiculo, d.placa].filter(Boolean).join(" · ")}` : ""}
        {d.validade ? ` · válido até ${formatDate(d.validade)}` : ""}
      </p>
    </div>
  );

  const resumo = (
    <div className="space-y-1 rounded-lg bg-neutral-50 p-3 text-sm" data-testid="ap-resumo">
      <div className="flex justify-between font-semibold text-emerald-700"><span>Aprovado</span><span>{formatCurrency(soma("aprovado"))}</span></div>
      <div className="flex justify-between text-red-700"><span>Recusado</span><span>{formatCurrency(soma("recusado"))}</span></div>
      {pendentes > 0 && <div className="flex justify-between text-neutral-500"><span>Sem resposta ({pendentes})</span><span>{formatCurrency(soma("pendente"))}</span></div>}
      {Number(d.desconto) > 0 && <p className="pt-1 text-[11px] text-neutral-500">Desconto do orçamento: {formatCurrency(Number(d.desconto))} (a oficina ajusta no valor final).</p>}
    </div>
  );

  // já respondeu (ou acabou de responder) e não está mudando
  if ((d.respondido_em && !editando) || d.fechado || (d.expirado && !d.respondido_em)) {
    return casca(
      <div className="space-y-4" data-testid="ap-respondido">
        {(pronto || d.respondido_em) && !d.expirado && (
          <div className="space-y-1 text-center">
            <CheckCircle2 className="mx-auto size-12 text-emerald-600" aria-hidden />
            <p className="text-xl font-bold">{pronto ? "Resposta enviada!" : "Resposta recebida"}</p>
            <p className="text-sm text-neutral-600">A oficina já recebeu e vai seguir com os itens aprovados.</p>
          </div>
        )}
        {d.expirado && !d.respondido_em && <p className="text-center">Este link venceu. Peça um novo link à oficina.</p>}
        {cabecalho}
        <ul className="divide-y divide-neutral-200">
          {itens.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-2 py-2 text-sm">
              <span className={escolha[i.id] === "recusado" ? "text-neutral-400 line-through" : ""}>{i.descricao}</span>
              <span className={`shrink-0 text-xs font-semibold ${escolha[i.id] === "aprovado" ? "text-emerald-700" : escolha[i.id] === "recusado" ? "text-red-700" : "text-neutral-500"}`}>
                {escolha[i.id] === "aprovado" ? "Aprovado" : escolha[i.id] === "recusado" ? "Recusado" : "Sem resposta"}
              </span>
            </li>
          ))}
        </ul>
        {resumo}
        {!d.fechado && !d.expirado && (
          <button type="button" onClick={() => { setEditando(true); setPronto(false); }} data-testid="ap-mudar"
            className="w-full rounded-lg border border-neutral-300 px-4 py-3 font-medium">Mudar minha resposta</button>
        )}
        {d.fechado && <p className="text-center text-xs text-neutral-500">A oficina já deu andamento. Para mudar algo, fale com a oficina.</p>}
      </div>,
    );
  }

  const marcarTodos = (dec: Decisao) => setEscolha(Object.fromEntries(itens.map((i) => [i.id, dec])));

  return casca(
    <div className="space-y-5">
      {cabecalho}
      <p className="text-sm text-neutral-700">Toque em <b>Aprovar</b> ou <b>Recusar</b> em cada item e depois em <b>Enviar resposta</b>.</p>
      <button type="button" onClick={() => marcarTodos("aprovado")} data-testid="ap-aprovar-tudo"
        className="w-full rounded-lg border border-emerald-600 px-4 py-2 text-sm font-semibold text-emerald-700">Aprovar tudo</button>

      <ul className="space-y-3" data-testid="ap-itens">
        {itens.map((i) => {
          const dec = escolha[i.id] ?? "pendente";
          return (
            <li key={i.id} className={`rounded-lg border p-3 ${dec === "aprovado" ? "border-emerald-500 bg-emerald-50" : dec === "recusado" ? "border-red-300 bg-red-50" : "border-neutral-200"}`} data-item={i.descricao} data-decisao={dec}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium leading-tight">{i.descricao}</p>
                  <p className="text-xs text-neutral-500">{i.tipo === "peca" ? "Peça" : "Serviço"}{Number(i.quantidade) > 1 ? ` · ${i.quantidade} × ${formatCurrency(Number(i.valor_unitario))}` : ""}</p>
                </div>
                <p className="shrink-0 font-semibold">{formatCurrency(Number(i.subtotal))}</p>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label={`Decisão: ${i.descricao}`}>
                <button type="button" role="radio" aria-checked={dec === "aprovado"} onClick={() => setEscolha({ ...escolha, [i.id]: "aprovado" })}
                  className={`flex min-h-11 items-center justify-center gap-1 rounded-md border text-sm font-semibold ${dec === "aprovado" ? "border-emerald-600 bg-emerald-600 text-white" : "border-neutral-300 bg-white"}`}>
                  <Check className="size-4" aria-hidden /> Aprovar
                </button>
                <button type="button" role="radio" aria-checked={dec === "recusado"} onClick={() => setEscolha({ ...escolha, [i.id]: "recusado" })}
                  className={`flex min-h-11 items-center justify-center gap-1 rounded-md border text-sm font-semibold ${dec === "recusado" ? "border-red-600 bg-red-600 text-white" : "border-neutral-300 bg-white"}`}>
                  <X className="size-4" aria-hidden /> Recusar
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {resumo}
      {d.condicao_pagamento && <p className="text-xs text-neutral-600">Pagamento: {d.condicao_pagamento}</p>}
      {d.observacoes && <p className="whitespace-pre-line text-xs text-neutral-600">{d.observacoes}</p>}

      <div className="space-y-1">
        <label htmlFor="ap-nome" className="text-sm font-medium">Seu nome <span className="font-normal text-neutral-500">(opcional)</span></label>
        <input id="ap-nome" maxLength={120} value={nome} onChange={(e) => setNome(e.target.value)} autoComplete="name"
          className="h-11 w-full rounded-md border border-neutral-300 bg-white px-2 text-sm" />
      </div>
      <div className="space-y-1">
        <label htmlFor="ap-coment" className="text-sm font-medium">Recado para a oficina <span className="font-normal text-neutral-500">(opcional)</span></label>
        <textarea id="ap-coment" rows={2} maxLength={1000} value={comentario} onChange={(e) => setComentario(e.target.value)}
          className="w-full rounded-md border border-neutral-300 bg-white p-2 text-sm" placeholder="Ex.: pode fazer na sexta" />
      </div>

      {erro && <p className="text-sm text-red-600" role="alert" data-testid="ap-erro">{erro}</p>}
      <button type="button" onClick={() => void enviar()} disabled={enviando} data-testid="ap-enviar"
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 font-semibold text-white disabled:opacity-60">
        {enviando && <Loader2 className="size-4 animate-spin" />} Enviar resposta
      </button>
      {pendentes > 0 && <p className="text-center text-xs text-neutral-500">Itens sem resposta ficam para conversar com a oficina.</p>}
    </div>,
  );
}
