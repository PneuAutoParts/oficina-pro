// FEAT-MKT-005 — Marketing > Painel: tudo do marketing num lugar só e ligado entre si — clientes novos, campanhas
// (fila e resultado), serviços que voltam, avaliações (NPS) e links. Cada bloco leva à tela que resolve.
import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CheckCircle2, CircleAlert } from "lucide-react";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { useClientesNovos } from "@/hooks/useClientesNovos";
import { useContagemPesquisas, useMetricasPesquisa } from "@/hooks/usePesquisas";
import { useContagemCandidatos, useRegrasRetorno, useResultadosRetorno } from "@/hooks/useRetorno";
import { prazoDesalinhado, prazoSugerido, useInteligencia } from "@/hooks/useServicoGrupos";
import { formatCurrency } from "@/lib/format";
import { dataNoFuso, fusoEmpresa, lerMarketingConfig } from "@/lib/marketing";

export const Route = createFileRoute("/_app/marketing/")({ component: PainelMarketingPage });

function Bloco({ titulo, to, children, testid }: { titulo: string; to: string; children: React.ReactNode; testid: string }) {
  return (
    <Card data-testid={testid}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-base">{titulo}</CardTitle>
        <Link to={to} className="flex items-center gap-1 text-xs text-primary hover:underline">abrir <ArrowRight className="size-3" /></Link>
      </CardHeader>
      <CardContent className="space-y-1 text-sm">{children}</CardContent>
    </Card>
  );
}
const Num = ({ v, rotulo }: { v: React.ReactNode; rotulo: string }) => (
  <div><p className="text-xl font-semibold leading-tight">{v}</p><p className="text-[11px] text-muted-foreground">{rotulo}</p></div>
);

function PainelMarketingPage() {
  const { config } = useConfigOficina();
  const fuso = fusoEmpresa(config);
  const hoje = dataNoFuso(new Date(), fuso);
  const ini90 = dataNoFuso(new Date(Date.now() - 89 * 86400000), fuso);
  const ano = Number(hoje.slice(0, 4));
  const { data: novos = [] } = useClientesNovos(ano);
  const { data: regras = [] } = useRegrasRetorno();
  const { data: contagem = {} } = useContagemCandidatos(regras);
  const { data: resultados = [] } = useResultadosRetorno(ini90, hoje);
  const { data: intel = [] } = useInteligencia(24);
  const { data: m } = useMetricasPesquisa(ini90, hoje);
  const { data: pesq } = useContagemPesquisas();
  const links = lerMarketingConfig(config?.marketing_config).links;

  const cn = useMemo(() => {
    const um = novos.filter((c) => c.visitas === 1);
    return { total: novos.length, voltaram: novos.length - um.length, m3: um.filter((c) => c.dias_sem_voltar >= 90).length, m6: um.filter((c) => c.dias_sem_voltar >= 180).length };
  }, [novos]);
  const ativas = regras.filter((r) => r.ativo);
  const naFila = ativas.reduce((s, r) => s + (contagem[r.id] ?? 0), 0);
  const res = resultados.reduce((s, r) => ({ env: s.env + r.enviados, volt: s.volt + r.voltaram, rec: s.rec + r.receita }), { env: 0, volt: 0, rec: 0 });
  const desal = intel.filter((l) => prazoDesalinhado(l) != null).length;
  const semRegra = intel.filter((l) => !l.generico && !l.regra_id && prazoSugerido(l) != null).length;
  const nps = m && m.respondidas ? Math.round(((m.promotores - m.detratores) / m.respondidas) * 100) : null;
  const temNovo = ativas.some((r) => r.tipo === "novo");

  // próximos passos: o que os números pedem agora (cada um leva à tela certa)
  const passos: Array<{ ok: boolean; texto: string; to: string }> = [
    { ok: temNovo, texto: temNovo ? "Campanha de cliente novo ativa." : `Crie a campanha de cliente novo: ${cn.m3} vieram uma vez e não voltam há 3 meses ou mais.`, to: "/marketing/clientes-novos" },
    { ok: desal === 0, texto: desal ? `${desal} campanha(s) com prazo diferente do que o histórico mostra.` : "Prazos das campanhas alinhados ao histórico.", to: "/marketing/servicos-que-voltam" },
    { ok: semRegra === 0, texto: semRegra ? `${semRegra} serviço(s) que voltam com frequência ainda sem campanha.` : "Serviços que voltam já têm campanha.", to: "/marketing/servicos-que-voltam" },
    { ok: (pesq?.pendente ?? 0) === 0, texto: pesq?.pendente ? `${pesq.pendente} pesquisa(s) de satisfação para enviar.` : "Nenhuma pesquisa pendente.", to: "/marketing/pesquisas" },
    { ok: (pesq?.tratar ?? 0) === 0, texto: pesq?.tratar ? `${pesq.tratar} avaliação(ões) negativa(s) para tratar.` : "Nenhuma avaliação negativa em aberto.", to: "/marketing/pesquisas" },
    { ok: !!links.google, texto: links.google ? "Link de avaliação do Google configurado." : "Cadastre o link de avaliação do Google: ele aparece no fim da pesquisa.", to: "/configuracoes/marketing" },
  ];

  return (
    <div className="space-y-4">
      <MarketingNav />
      <PageHeader title="Painel de marketing" description="Clientes novos, campanhas, serviços que voltam e avaliações num lugar só. Um alimenta o outro: quem chega vira campanha, a campanha mede quem voltou e a avaliação mostra como foi." />

      <Card data-testid="mkt-passos">
        <CardHeader className="pb-2"><CardTitle className="text-base">Próximos passos</CardTitle></CardHeader>
        <CardContent className="grid gap-1.5 md:grid-cols-2">
          {passos.map((p) => (
            <Link key={p.texto} to={p.to} className="flex items-start gap-2 rounded-md p-1.5 text-sm hover:bg-muted">
              {p.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-400" /> : <CircleAlert className="mt-0.5 size-4 shrink-0 text-amber-300" />}
              <span className={p.ok ? "text-muted-foreground" : ""}>{p.texto}</span>
            </Link>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-3 lg:grid-cols-2">
        <Bloco titulo={`Clientes novos em ${ano}`} to="/marketing/clientes-novos" testid="mkt-bloco-novos">
          <div className="grid grid-cols-4 gap-2">
            <Num v={cn.total} rotulo="chegaram" />
            <Num v={`${cn.total ? Math.round((cn.voltaram / cn.total) * 100) : 0}%`} rotulo="voltaram" />
            <Num v={cn.m3} rotulo="1 visita, 3 meses ou mais" />
            <Num v={cn.m6} rotulo="1 visita, 6 meses ou mais" />
          </div>
        </Bloco>
        <Bloco titulo="Campanhas e retorno" to="/marketing/retorno" testid="mkt-bloco-campanhas">
          <div className="grid grid-cols-4 gap-2">
            <Num v={ativas.length} rotulo="campanhas ativas" />
            <Num v={naFila.toLocaleString("pt-BR")} rotulo="clientes para chamar" />
            <Num v={`${res.volt}/${res.env}`} rotulo="voltaram/enviados (90 dias)" />
            <Num v={formatCurrency(res.rec)} rotulo="receita de quem voltou" />
          </div>
          <div className="flex flex-wrap gap-1 pt-1">
            {ativas.map((r) => <span key={r.id} className="rounded-full bg-muted px-2 py-0.5 text-[11px]">{r.nome} · {contagem[r.id] ?? "…"}</span>)}
          </div>
        </Bloco>
        <Bloco titulo="Serviços que voltam" to="/marketing/servicos-que-voltam" testid="mkt-bloco-servicos">
          <div className="grid grid-cols-3 gap-2">
            <Num v={intel.filter((l) => !l.generico).reduce((s, l) => s + l.vencidos_agora, 0).toLocaleString("pt-BR")} rotulo="veículos passaram do prazo típico" />
            <Num v={semRegra} rotulo="serviços sem campanha" />
            <Num v={desal} rotulo="campanhas com prazo desalinhado" />
          </div>
        </Bloco>
        <Bloco titulo="Avaliações (últimos 90 dias)" to="/marketing/satisfacao" testid="mkt-bloco-avaliacoes">
          <div className="grid grid-cols-4 gap-2">
            <Num v={nps ?? "—"} rotulo="NPS" />
            <Num v={m?.respondidas ?? 0} rotulo="respostas" />
            <Num v={pesq?.pendente ?? 0} rotulo="pesquisas para enviar" />
            <Num v={m?.cliques_google ?? 0} rotulo="foram ao Google" />
          </div>
          <p className="pt-1 text-[11px] text-muted-foreground">
            Links: Google {links.google ? "✓" : "—"} · site {links.site ? "✓" : "—"} · Instagram {links.instagram ? "✓" : "—"} ·{" "}
            <Link to="/configuracoes/marketing" className="underline">configurar</Link>
          </p>
        </Bloco>
      </div>
    </div>
  );
}
