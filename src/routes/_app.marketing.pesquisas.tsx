// FEAT-MKT-001 — Marketing > Pesquisas de satisfação: fila para enviar (um por vez pelo WhatsApp), enviadas,
// respondidas e notas baixas para tratar. Quando o WAHA estiver no ar, o envio passa a ser automático.
import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Copy, MessageCircle, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { PageHeader } from "@/components/shared/PageHeader";
import { AbasTela, ABAS_PESQUISAS } from "@/components/shared/AbasTela";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { abrirEnvioPesquisa, atualizarTratamento, descartar, marcarEnviada, useContagemPesquisas, useInvalidarPesquisas, usePesquisas, type Aba, type Pesquisa } from "@/hooks/usePesquisas";
import { ddiEmpresa, telefoneWhatsapp } from "@/lib/compartilhar";
import { ASPECTOS, classeNps, lerMarketingConfig, linkPesquisa } from "@/lib/marketing";

export const Route = createFileRoute("/_app/marketing/pesquisas")({ component: PesquisasPage });

const dt = (s: string | null) => (s ? new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");
const corNps = (n: number) => ({ promotor: "bg-success-solid", neutro: "bg-warning-strong", detrator: "bg-danger-solid" })[classeNps(n)];

function PesquisasPage() {
  const [aba, setAba] = useState<Aba>("pendente");
  const { user } = useAuth();
  const { config } = useConfigOficina();
  const mkt = lerMarketingConfig(config?.marketing_config);
  const { data: lista = [], isLoading } = usePesquisas(aba);
  const { data: cont } = useContagemPesquisas();
  const invalidar = useInvalidarPesquisas();
  const [obs, setObs] = useState<Record<string, string>>({});

  const enviar = async (p: Pesquisa) => {
    const temTel = abrirEnvioPesquisa(p, mkt.pesquisa, config?.nome_oficina, ddiEmpresa(config));
    if (!temTel) toast.info("Cliente sem celular válido no cadastro: escolha o contato no WhatsApp.");
    try { await marcarEnviada(p, user?.id ?? null); await invalidar(); } catch (e) { toast.error((e as Error).message); }
  };
  const tratar = async (p: Pesquisa, t: "contatado" | "resolvido") => {
    try { await atualizarTratamento(p.id, t, obs[p.id] ?? p.tratamento_obs ?? "", user?.id ?? null); toast.success(t === "resolvido" ? "Marcado como resolvido." : "Marcado como contatado."); await invalidar(); }
    catch (e) { toast.error((e as Error).message); }
  };

  const abas: Array<{ k: Aba; nome: string; n?: number | undefined }> = [
    { k: "pendente", nome: "A enviar", n: cont?.pendente }, { k: "enviada", nome: "Enviadas", n: cont?.enviada },
    { k: "respondida", nome: "Respondidas" }, { k: "tratar", nome: "Notas baixas", n: cont?.tratar },
  ];

  return (
    <div className="space-y-4">
      <MarketingNav />
      <AbasTela abas={ABAS_PESQUISAS} rotulo="Pesquisas de satisfação" />
      <PageHeader title="Pesquisas de satisfação: enviar" description="Depois do serviço, envie a pesquisa ao cliente. As respostas viram as métricas de NPS e CES." />
      <div className="flex flex-wrap gap-2">
        {abas.map((a) => (
          <Button key={a.k} size="sm" variant={aba === a.k ? "default" : "outline"} onClick={() => setAba(a.k)} data-testid={`pq-aba-${a.k}`}>
            {a.nome}{a.n ? <span className="ml-1.5 rounded-full bg-background/20 px-1.5 text-[11px]">{a.n}</span> : null}
          </Button>
        ))}
        <Button asChild size="sm" variant="ghost" className="ml-auto"><Link to="/marketing/satisfacao">Ver métricas</Link></Button>
      </div>
      {!mkt.pesquisa.ativa && <p className="rounded-md border border-warning-strong/40 bg-warning-strong/10 p-2 text-sm">A criação automática está desligada em <Link to="/configuracoes/marketing" className="underline">Configurações &gt; Marketing</Link>. Ainda dá para pedir avaliação pela OS.</p>}

      <div className="divide-y rounded-md border" data-testid="pq-lista">
        {isLoading && <p className="p-3 text-sm text-muted-foreground">Carregando…</p>}
        {!isLoading && lista.length === 0 && <p className="p-4 text-sm text-muted-foreground">{aba === "pendente" ? "Nenhuma pesquisa a enviar. Elas aparecem aqui quando uma OS é concluída." : "Nada aqui."}</p>}
        {lista.map((p) => {
          const v = p.ordens_servico?.veiculos;
          return (
            <div key={p.id} className="space-y-2 p-3 text-sm" data-testid="pq-item">
              <div className="flex flex-wrap items-center gap-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{p.clientes?.nome ?? "Cliente"} <span className="font-normal text-muted-foreground">· {v?.placa ?? ""} {[v?.marca, v?.modelo].filter(Boolean).join(" ")}</span></p>
                  <p className="text-xs text-muted-foreground">
                    <Link to="/os/$id" params={{ id: p.os_id }} className="underline">{p.ordens_servico?.numero}</Link>
                    {" · "}{p.status === "pendente" ? `na fila desde ${dt(p.created_at)}` : p.status === "enviada" ? `enviada em ${dt(p.enviada_em)} · expira ${dt(p.expira_em)}` : `respondida em ${dt(p.respondida_em)}`}
                    {p.origem === "manual" && " · pedida na OS"}
                  </p>
                </div>
                {p.nps != null && <span className={`rounded px-2 py-0.5 text-xs font-bold text-white ${corNps(p.nps)}`} title="NPS">NPS {p.nps}</span>}
                {p.ces != null && <span className="rounded bg-muted px-2 py-0.5 text-xs" title="Facilidade (CES)">CES {p.ces}/5</span>}
                {p.clicou_google_em && <span className="rounded bg-blue-600/20 px-2 py-0.5 text-xs text-blue-400">clicou no Google</span>}
                {(p.status === "pendente" || p.status === "enviada") && (
                  <>
                    <Button size="sm" onClick={() => enviar(p)} data-testid="pq-enviar"><MessageCircle className="mr-1 size-4" /> {p.status === "pendente" ? "Enviar no WhatsApp" : "Reenviar"}</Button>
                    <Button size="sm" variant="ghost" onClick={async () => { await navigator.clipboard.writeText(linkPesquisa(p.token)); toast.success("Link copiado."); }} title="Copiar link"><Copy className="size-4" /></Button>
                    {p.status === "pendente" && <Button size="sm" variant="ghost" title="Descartar" onClick={async () => { await descartar(p.id); await invalidar(); }}><Trash2 className="size-4" /></Button>}
                  </>
                )}
              </div>
              {p.status === "respondida" && (p.nota_atendimento || p.nota_prazo || p.nota_preco || p.nota_qualidade) && (
                <p className="flex flex-wrap gap-x-4 text-xs text-muted-foreground">
                  {ASPECTOS.map((a) => {
                    const n = p[`nota_${a.k}` as const];
                    return n ? <span key={a.k}>{a.nome}: {n}<Star className="ml-0.5 inline size-3 fill-warning text-warning" /></span> : null;
                  })}
                </p>
              )}
              {p.comentario && <p className="rounded bg-muted/50 p-2 text-sm">“{p.comentario}”</p>}
              {aba === "tratar" && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded px-1.5 text-xs ${p.tratamento === "aberto" ? "bg-danger-solid/20 text-danger" : "bg-warning-strong/20 text-warning"}`}>{p.tratamento === "aberto" ? "aberto" : "contatado"}</span>
                  <Input className="h-8 min-w-48 flex-1 text-xs" placeholder="O que foi feito (ex.: liguei, ofereci revisão)" maxLength={1000}
                    value={obs[p.id] ?? p.tratamento_obs ?? ""} onChange={(e) => setObs({ ...obs, [p.id]: e.target.value })} />
                  {telefoneWhatsapp(p.clientes?.telefone, ddiEmpresa(config)) && (
                    <Button asChild size="sm" variant="outline"><a href={`https://wa.me/${telefoneWhatsapp(p.clientes?.telefone, ddiEmpresa(config))}`} target="_blank" rel="noreferrer"><MessageCircle className="mr-1 size-4" /> Falar</a></Button>
                  )}
                  <Button size="sm" variant="outline" onClick={() => tratar(p, "contatado")}>Contatado</Button>
                  <Button size="sm" onClick={() => tratar(p, "resolvido")} data-testid="pq-resolvido">Resolvido</Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
