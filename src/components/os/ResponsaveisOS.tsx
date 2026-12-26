// FEAT-COM-001 — responsáveis da OS: consultor(es) da OS, mecânico(s) de cada serviço e quem vendeu cada peça,
// com rateio (divide igual ao incluir; dá para ajustar, ex.: 70/30). É a base da comissão lançada no faturamento.
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Loader2, Plus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { BuscarPessoa } from "@/components/shared/BuscarPessoa";
import { rateioIgual, salvarResponsaveis, useColaboradores, useRegraComissao, useResponsaveisOS, type FuncaoColaborador, type PapelResp } from "@/hooks/useComissoes";
import { podeAcessar } from "@/lib/permissoes";

interface Props {
  osId: string; status: string;
  servicos: Array<{ id: string; nome_servico: string; mecanico_timer_id?: string | null }>;
  pecas: Array<{ id: string; nome_peca: string }>;
}
type Item = { tipo: "os" | "servico" | "peca"; id: string | null; nome: string; papel: PapelResp; timer?: string | null };
const PAPEL: Record<PapelResp, string> = { consultor: "Consultor", mecanico: "Mecânico", vendedor: "Vendeu" };

export function ResponsaveisOS({ osId, status, servicos, pecas }: Props) {
  const { role } = useAuth();
  const { lista: colaboradores } = useColaboradores();
  const comissaoLigada = !!useRegraComissao().data?.ativo;
  const resp = useResponsaveisOS(osId);
  const [salvando, setSalvando] = useState<string | null>(null);
  const editavel = !["faturada", "cancelada"].includes(status) && !!role && ["super_admin", "gerencial", "gestor", "atendente"].includes(role);
  const nome = useMemo(() => new Map(colaboradores.map((c) => [c.id, c.nome])), [colaboradores]);
  const timerNome = useMemo(() => new Map(colaboradores.filter((c) => c.user_id).map((c) => [c.user_id!, c.nome])), [colaboradores]);

  const itens: Item[] = [
    { tipo: "os", id: null, nome: "OS inteira", papel: "consultor" },
    ...servicos.map((s) => ({ tipo: "servico" as const, id: s.id, nome: s.nome_servico, papel: "mecanico" as const, timer: s.mecanico_timer_id ?? null })),
    ...pecas.map((p) => ({ tipo: "peca" as const, id: p.id, nome: p.nome_peca, papel: "vendedor" as const })),
  ];
  const doItem = (it: Item) => resp.lista.filter((r) => r.item_tipo === it.tipo && (r.item_id ?? null) === it.id && r.papel === it.papel);
  const chave = (it: Item) => `${it.tipo}:${it.id ?? "os"}`;

  const gravar = async (it: Item, pessoas: Array<{ colaborador_id: string; rateio: number }>) => {
    setSalvando(chave(it));
    try { await salvarResponsaveis(osId, it.tipo, it.id, it.papel, pessoas); await resp.recarregar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); }
    finally { setSalvando(null); }
  };
  const incluir = (it: Item, colaborador_id: string) => {
    const ids = [...doItem(it).map((r) => r.colaborador_id), colaborador_id];
    const r = rateioIgual(ids.length);
    void gravar(it, ids.map((c, i) => ({ colaborador_id: c, rateio: r[i]! })));
  };
  const tirar = (it: Item, colaborador_id: string) => {
    const ids = doItem(it).map((r) => r.colaborador_id).filter((c) => c !== colaborador_id);
    const r = rateioIgual(ids.length);
    void gravar(it, ids.map((c, i) => ({ colaborador_id: c, rateio: r[i]! })));
  };
  // OS-ACESSO-001: mesma equipe (e divisão) em todos os serviços, para quem põe 2 ou 3 mecânicos no carro inteiro
  const copiarParaTodos = async (it: Item) => {
    const pessoas = doItem(it).map((r) => ({ colaborador_id: r.colaborador_id, rateio: r.rateio }));
    const outros = itens.filter((x) => x.tipo === "servico" && x.id !== it.id);
    setSalvando(chave(it));
    try {
      for (const o of outros) await salvarResponsaveis(osId, "servico", o.id, "mecanico", pessoas);
      await resp.recarregar();
      toast.success(`Mesmos mecânicos em ${outros.length + 1} serviço(s).`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar."); }
    finally { setSalvando(null); }
  };
  const mudarRateio = (it: Item, colaborador_id: string, valor: number) => {
    const atuais = doItem(it);
    if (atuais.length !== 2) return;
    const v = Math.min(99, Math.max(1, Math.round(valor)));
    void gravar(it, atuais.map((r) => ({ colaborador_id: r.colaborador_id, rateio: r.colaborador_id === colaborador_id ? v : 100 - v })));
  };

  if (!colaboradores.length) {
    return (
      <Card data-testid="os-responsaveis">
        <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm">
          <span className="flex items-center gap-2"><Users className="size-4" /> Responsáveis: ninguém cadastrado na equipe desta empresa.</span>
          {podeAcessar("/configuracoes/comissoes", role) && <Link to="/configuracoes/comissoes" className="text-primary underline">Cadastrar a equipe</Link>}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card data-testid="os-responsaveis">
      <CardHeader className="pb-2"><CardTitle className="flex items-center gap-2 text-base"><Users className="size-4" /> Responsáveis{comissaoLigada ? " (comissão)" : ""}</CardTitle></CardHeader>
      <CardContent className="space-y-1.5 text-sm">
        {!editavel && <p className="text-xs text-muted-foreground">{["faturada", "cancelada"].includes(status) ? "OS fechada: os responsáveis não mudam mais." : "Só a gestão e o atendimento escolhem os responsáveis."}</p>}
        {itens.map((it) => {
          const atuais = doItem(it);
          const k = chave(it);
          return (
            <div key={k} className="flex flex-wrap items-center gap-2 border-b py-1.5 last:border-0" data-testid="resp-item">
              <div className="min-w-0 flex-1 basis-48">
                <p className="truncate">{it.nome}</p>
                <p className="text-xs sm:text-[11px] text-muted-foreground">{PAPEL[it.papel]}{it.tipo === "servico" && !atuais.length && it.timer && timerNome.get(it.timer) ? ` · sem escolha: vai para ${timerNome.get(it.timer)} (marcou o tempo)` : ""}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {atuais.map((r) => (
                  <span key={r.colaborador_id} className="flex items-center gap-1 rounded-full border px-2 py-0.5" data-testid="resp-pessoa">
                    {nome.get(r.colaborador_id) ?? "?"}
                    {atuais.length === 2 && editavel ? (
                      <Input key={`${r.colaborador_id}-${r.rateio}`} aria-label="Rateio %" className="h-6 w-12 px-1 text-xs" type="number" min={1} max={99} defaultValue={r.rateio}
                        onBlur={(e) => { const v = Number(e.target.value); if (v !== r.rateio) mudarRateio(it, r.colaborador_id, v); }} />
                    ) : atuais.length > 1 ? <Badge variant="outline" className="px-1 text-xs sm:text-[10px]">{r.rateio.toLocaleString("pt-BR")}%</Badge> : null}
                    {atuais.length === 2 && editavel && <span className="text-xs">%</span>}
                    {editavel && <button type="button" aria-label="Tirar" onClick={() => tirar(it, r.colaborador_id)}><X className="size-3.5 text-muted-foreground" /></button>}
                  </span>
                ))}
                {editavel && (
                  <BuscarPessoa tamanho="xs" testid="resp-incluir" rotulo={atuais.length ? "Dividir com" : "Buscar"} excluir={atuais.map((r) => r.colaborador_id)}
                    preferir={PREFERIR[it.papel]} onEscolher={(id) => incluir(it, id)} />
                )}
                {editavel && it.tipo === "servico" && atuais.length > 0 && servicos.length > 1 && (
                  <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={() => void copiarParaTodos(it)} data-testid="resp-copiar-todos">
                    Usar em todos os serviços
                  </Button>
                )}
                {salvando === k && <Loader2 className="size-3.5 animate-spin" />}
                {!editavel && !atuais.length && <span className="text-xs text-muted-foreground">—</span>}
              </div>
            </div>
          );
        })}
        {editavel && <p className="pt-1 text-xs sm:text-[11px] text-muted-foreground"><Plus className="inline size-3" /> Opcional: deixe sem ninguém se não quiser registrar. Com 2 pessoas, ajuste a divisão (ex.: 70 e 30); com 3 ou mais, divide igual.</p>}
      </CardContent>
    </Card>
  );
}

/** quem tem a função do papel aparece primeiro na busca */
const PREFERIR: Record<PapelResp, FuncaoColaborador[]> = { mecanico: ["mecanico"], consultor: ["consultor", "gerente"], vendedor: ["vendedor", "consultor"] };
