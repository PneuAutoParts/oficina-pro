import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Download, Filter, Truck, Car, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader } from "@/components/shared/PageHeader";
import { LoadingSkeleton } from "@/components/shared/LoadingSkeleton";
import { supabase } from "@/lib/supabase";
import { useQuery } from "@tanstack/react-query";

export const Route = createFileRoute("/_app/relatorios/os")({
  head: () => ({ meta: [{ title: "Relatório de OS | OficinaCalc Pro" }] }),
  component: RelatorioOSPage,
});

const STATUS_LABEL: Record<string, string> = {
  aberta: "Aberta", em_execucao: "Em Execução", aguardando_peca: "Aguardando Peça", aguardando_aprovacao: "Aguardando Aprovação",
  concluida: "Concluída", faturada: "Faturada", cancelada: "Cancelada",
};
const STATUS_COLOR: Record<string, string> = {
  aberta: "bg-slate-500", em_execucao: "bg-blue-500", aguardando_peca: "bg-amber-500", aguardando_aprovacao: "bg-orange-500",
  concluida: "bg-emerald-500", faturada: "bg-purple-500", cancelada: "bg-red-500",
};

const moeda = (v: number | null) => (v ?? 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const fmtData = (d: string | null) => d ? new Date(d).toLocaleDateString("pt-BR") : "—";
const fmtHoras = (h: number | null) => h ? `${h.toFixed(1)}h` : "—";

function getPeriodos() {
  const hoje = new Date();
  const inicioMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1).toISOString().slice(0, 10);
  const mesPassadoInicio = new Date(hoje.getFullYear(), hoje.getMonth() - 1, 1).toISOString().slice(0, 10);
  const mesPassadoFim = new Date(hoje.getFullYear(), hoje.getMonth(), 0).toISOString().slice(0, 10);
  const ultimos7 = new Date(hoje.getTime() - 7 * 86400000).toISOString().slice(0, 10);
  const ultimos30 = new Date(hoje.getTime() - 30 * 86400000).toISOString().slice(0, 10);
  const hoje_ = hoje.toISOString().slice(0, 10);
  return { inicioMes, mesPassadoInicio, mesPassadoFim, ultimos7, ultimos30, hoje: hoje_ };
}

// Linha do relatório (consulta abaixo, com clientes e veículos embutidos)
interface LinhaOS {
  id: string;
  numero: string;
  data_abertura: string | null;
  status: string | null;
  tempo_total_estimado: number | null;
  tempo_total_real: number | null;
  total_geral: number | null;
  clientes: { nome: string } | null;
  veiculos: { placa: string; marca: string; modelo: string; is_diesel_leve: boolean | null } | null;
}

function exportarCSV(rows: LinhaOS[]) {
  if (!rows.length) return;
  const headers = ["Número", "Data Abertura", "Cliente", "Placa", "Veículo", "Tipo", "Status", "Tempo Est.", "Tempo Real", "Total"];
  const lines = rows.map((r) => [
    r.numero, fmtData(r.data_abertura),
    r.clientes?.nome ?? "",
    r.veiculos?.placa ?? "",
    `${r.veiculos?.marca ?? ""} ${r.veiculos?.modelo ?? ""}`.trim(),
    r.veiculos?.is_diesel_leve ? "Diesel Leve" : "Linha Leve",
    STATUS_LABEL[r.status ?? ""] ?? r.status,
    fmtHoras(r.tempo_total_estimado),
    fmtHoras(r.tempo_total_real),
    moeda(r.total_geral),
  ].join(";"));
  const csv = [headers.join(";"), ...lines].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = "relatorio_os.csv"; a.click();
  URL.revokeObjectURL(url);
}

function RelatorioOSPage() {
  const navigate = useNavigate();
  const periodos = getPeriodos();
  const [status, setStatus] = useState("todos");
  const [tipoVeiculo, setTipoVeiculo] = useState("todos");
  const [dataInicio, setDataInicio] = useState(periodos.inicioMes);
  const [dataFim, setDataFim] = useState(periodos.hoje);
  const [periodo, setPeriodo] = useState("mes_atual");
  const [page, setPage] = useState(0);
  const pageSize = 20;

  function aplicarPeriodo(p: string) {
    setPeriodo(p);
    const pr = getPeriodos();
    if (p === "mes_atual") { setDataInicio(pr.inicioMes); setDataFim(pr.hoje); }
    else if (p === "mes_anterior") { setDataInicio(pr.mesPassadoInicio); setDataFim(pr.mesPassadoFim); }
    else if (p === "ultimos_7") { setDataInicio(pr.ultimos7); setDataFim(pr.hoje); }
    else if (p === "ultimos_30") { setDataInicio(pr.ultimos30); setDataFim(pr.hoje); }
    setPage(0);
  }

  const { data, isLoading } = useQuery({
    queryKey: ["relatorio-os", status, tipoVeiculo, dataInicio, dataFim, page],
    queryFn: async () => {
      // FEAT-REL-OS-002: filtro de tipo de veículo no banco (antes filtrava depois de paginar)
      const comTipo = tipoVeiculo !== "todos";
      let q = supabase
        .from("ordens_servico")
        .select(`*, clientes(id,nome), veiculos${comTipo ? "!inner" : ""}(id,placa,marca,modelo,is_diesel_leve)`, { count: "exact" })
        .gte("data_abertura", dataInicio)
        .lte("data_abertura", dataFim + "T23:59:59")
        .order("data_abertura", { ascending: false })
        .range(page * pageSize, page * pageSize + pageSize - 1);
      if (status !== "todos") q = q.eq("status", status);
      if (tipoVeiculo === "diesel") q = q.eq("veiculos.is_diesel_leve", true);
      if (tipoVeiculo === "leve") q = q.not("veiculos.is_diesel_leve", "is", true);
      const { data, error, count } = await q;
      if (error) throw new Error(error.message);
      const rows = (data ?? []) as unknown as LinhaOS[];
      return { rows, total: count ?? 0 };
    },
  });

  // FEAT-REL-OS-002: totais do PERÍODO inteiro, calculados no banco (antes somava só as 20 linhas da página)
  const totais = useQuery({
    queryKey: ["relatorio-os-totais", status, tipoVeiculo, dataInicio, dataFim],
    queryFn: async () => {
      const { data: t, error } = await supabase.rpc("relatorio_os_totais", { p_inicio: dataInicio, p_fim: dataFim, p_status: status, p_tipo_veiculo: tipoVeiculo });
      if (error) throw new Error(error.message);
      return t as unknown as { os: number; faturamento: number; horas_estimadas: number; horas_reais: number };
    },
  });
  const rows = data?.rows ?? [];
  const totalGeral = Number(totais.data?.faturamento ?? 0);
  const totalHorasEst = Number(totais.data?.horas_estimadas ?? 0);
  const totalHorasReal = Number(totais.data?.horas_reais ?? 0);
  const totalPages = Math.ceil((data?.total ?? 0) / pageSize);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatório de OS"
        description="Volume, prazos e valores das ordens de serviço"
        breadcrumbs={[{ label: "Relatórios" }, { label: "OS" }]}
        action={
          <Button variant="outline" onClick={() => exportarCSV(rows)} disabled={!rows.length}>
            <Download className="mr-2 size-4" /> Exportar CSV
          </Button>
        }
      />

      {/* Filtros */}
      <div className="flex flex-wrap gap-3">
        <Select value={periodo} onValueChange={aplicarPeriodo}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="mes_atual">Mês atual</SelectItem>
            <SelectItem value="mes_anterior">Mês anterior</SelectItem>
            <SelectItem value="ultimos_7">Últimos 7 dias</SelectItem>
            <SelectItem value="ultimos_30">Últimos 30 dias</SelectItem>
            <SelectItem value="custom">Personalizado</SelectItem>
          </SelectContent>
        </Select>
        {periodo === "custom" && (
          <>
            <Input type="date" value={dataInicio} onChange={(e) => { setDataInicio(e.target.value); setPage(0); }} className="w-44" />
            <Input type="date" value={dataFim} onChange={(e) => { setDataFim(e.target.value); setPage(0); }} className="w-44" />
          </>
        )}
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0); }}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos os status</SelectItem>
            {Object.entries(STATUS_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={tipoVeiculo} onValueChange={(v) => { setTipoVeiculo(v); setPage(0); }}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Tipo veículo" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos veículos</SelectItem>
            <SelectItem value="diesel">Diesel Leve 🚐</SelectItem>
            <SelectItem value="leve">Linha Leve 🚗</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Totalizadores */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "OS no período", value: `${data?.total ?? 0}`, sub: "" },
          { label: "Faturamento", value: moeda(totalGeral), sub: "sem canceladas" },
          { label: "Horas Estimadas", value: fmtHoras(totalHorasEst), sub: "" },
          { label: "Horas Reais", value: fmtHoras(totalHorasReal), sub: totalHorasEst > 0 ? `${((totalHorasReal / totalHorasEst) * 100).toFixed(0)}% do estimado` : "" },
        ].map((c) => (
          <Card key={c.label}>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">{c.label}</p>
              <p className="text-lg font-bold">{c.value}</p>
              {c.sub && <p className="text-xs text-muted-foreground">{c.sub}</p>}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Tabela */}
      {isLoading ? <LoadingSkeleton /> : (
        <div className="rounded-lg border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 border-b border-border">
                <tr>
                  {["Nº OS", "Data", "Cliente", "Veículo", "Status", "T.Est.", "T.Real", "Total", ""].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {rows.length === 0 && (
                  <tr><td colSpan={9} className="px-4 py-12 text-center text-muted-foreground">Nenhuma OS no período.</td></tr>
                )}
                {rows.map((r) => {
                  const v = r.veiculos;
                  const isDiesel = v?.is_diesel_leve as boolean;
                  return (
                    <tr key={r.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-medium">{r.numero}</td>
                      <td className="px-4 py-3 text-muted-foreground text-xs">{fmtData(r.data_abertura)}</td>
                      <td className="px-4 py-3">{r.clientes?.nome ?? "—"}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {isDiesel ? <Truck className="size-3 text-amber-400" /> : <Car className="size-3 text-emerald-400" />}
                          <span className="text-xs">{v?.placa} {v?.modelo}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={`${STATUS_COLOR[r.status ?? ""] ?? "bg-slate-500"} text-white text-xs`}>
                          {STATUS_LABEL[r.status ?? ""] ?? r.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{fmtHoras(r.tempo_total_estimado)}</td>
                      <td className="px-4 py-3">
                        {(r.tempo_total_real ?? 0) > 0 && (r.tempo_total_estimado ?? 0) > 0 && (
                          <span className={(r.tempo_total_real ?? 0) > (r.tempo_total_estimado ?? 0) * 1.2 ? "text-amber-400" : ""}>
                            {fmtHoras(r.tempo_total_real)}
                          </span>
                        )}
                        {!((r.tempo_total_real ?? 0) > 0) && <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="px-4 py-3 font-semibold">{moeda(r.total_geral)}</td>
                      <td className="px-4 py-3">
                        <Button size="sm" variant="ghost"
                          onClick={() => navigate({ to: "/os/$id", params: { id: r.id } })}>
                          Ver
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-border">
              <p className="text-xs text-muted-foreground">{data?.total} OS · pág {page + 1} de {totalPages}</p>
              <div className="flex gap-1">
                <Button size="icon" variant="outline" onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0}><ChevronLeft className="size-4" /></Button>
                <Button size="icon" variant="outline" onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}><ChevronRight className="size-4" /></Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
