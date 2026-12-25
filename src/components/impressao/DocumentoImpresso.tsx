// FEAT-IMP-003 — documento impresso da OS/orçamento, montado pela configuração da oficina (src/lib/impressao.ts).
// Mesmo componente na prévia (Configurações > Impressão, com marcadores numerados) e na impressão real.
// Sempre fundo branco e texto preto (papel), medidas pensadas para A4.
import { nomeTipo } from "@/lib/tipoVeiculo";
import type { CSSProperties, ReactNode } from "react";
import { fonteCss, type DadosDocumento, type ImpressaoConfig } from "@/lib/impressao";

const moeda = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const data = (v: string | null | undefined) => (v ? new Date(v).toLocaleDateString("pt-BR") : "—");
const dataHora = (v: string | null | undefined) => (v ? new Date(v).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" }) : "—");

const STATUS: Record<string, string> = {
  aberta: "Aberta", em_execucao: "Em execução", aguardando_peca: "Aguardando peça", aguardando_aprovacao: "Aguardando aprovação",
  concluida: "Concluída", faturada: "Faturada", cancelada: "Cancelada",
};

/** marcador numerado da prévia (não sai na impressão real) */
function Marca({ n, ativo, children, className = "" }: { n: number; ativo: boolean; children: ReactNode; className?: string }) {
  if (!ativo) return <div className={className}>{children}</div>;
  return (
    <div className={`relative rounded-sm outline outline-1 outline-dashed outline-sky-400/70 ${className}`} data-marca={n}>
      <span className="absolute -right-2 -top-2 z-10 flex size-5 items-center justify-center rounded-full bg-sky-500 text-[10px] font-bold text-white">
        {String(n).padStart(2, "0")}
      </span>
      {children}
    </div>
  );
}

export function DocumentoImpresso({ cfg, d, marcadores = false }: { cfg: ImpressaoConfig; d: DadosDocumento; marcadores?: boolean }) {
  const corpo: CSSProperties = { fontFamily: fonteCss(cfg.corpo.fonte), fontSize: `${cfg.corpo.tamanho}px`, color: "#000", background: "#fff" };
  const rot = "mb-1 text-[0.85em] font-semibold uppercase tracking-wide text-neutral-600";
  const logoVisivel = cfg.cabecalho.logo !== "nenhum" && !!d.oficina.logo;
  const titulo = cfg.cabecalho.titulo.trim() || (logoVisivel ? "" : d.oficina.nome); // CFG-LOGO-002: logo OU nome, não os dois
  const docNome = d.tipo === "os" ? "ORDEM DE SERVIÇO" : "ORÇAMENTO";
  const contato = [d.oficina.telefone, d.oficina.email].filter(Boolean).join(" · ");
  const logo = cfg.cabecalho.logo !== "nenhum" && d.oficina.logo ? (
    <img src={d.oficina.logo} alt="" className="h-16 w-auto max-w-[160px] object-contain" />
  ) : null;

  const blocoOficina = (
    <div className={cfg.cabecalho.logo === "centro" ? "text-center" : ""}>
      {titulo && <p style={{ fontFamily: fonteCss(cfg.cabecalho.fonte_titulo), fontSize: `${cfg.cabecalho.tamanho_titulo}px`, lineHeight: 1.1 }} className="font-bold">{titulo}</p>}
      {cfg.cabecalho.subtitulo.trim() && (
        <p style={{ fontFamily: fonteCss(cfg.cabecalho.fonte_subtitulo), fontSize: `${cfg.cabecalho.tamanho_subtitulo}px` }} className="whitespace-pre-line">{cfg.cabecalho.subtitulo}</p>
      )}
      {cfg.cabecalho.dados_oficina && (
        <div className="text-[0.9em] leading-snug">
          {d.oficina.cnpj && <p>CNPJ: {d.oficina.cnpj}</p>}
          {d.oficina.endereco && <p>{d.oficina.endereco}</p>}
          {contato && <p>{contato}</p>}
        </div>
      )}
    </div>
  );
  const blocoNumero = (
    <div className="shrink-0 text-right text-[0.9em] leading-snug">
      <p className="text-[1.4em] font-bold">{docNome}</p>
      <p className="font-semibold">Nº {d.numero}</p>
      <p>Emissão: {data(d.emissao)}</p>
      {d.validade && <p>Válido até: {data(d.validade)}</p>}
    </div>
  );

  const mostrarCodigo = cfg.itens.codigo_peca && d.pecas.some((p) => p.codigo);
  type Linha = { descricao: string; codigo?: string | null; quantidade: number; unitario: number; subtotal: number; tempo?: number | null; tipo?: "Serviço" | "Peça" };
  const modo = cfg.itens.modo;
  const tabela = (titulo: string, linhas: Linha[], ehPeca: boolean, total?: { rotulo: string; valor: number }) =>
    linhas.length === 0 ? null : (
      <div className="mb-3 break-inside-avoid">
        <p className={rot}>{titulo}</p>
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-neutral-400 text-left">
              {modo === "junto_tipo" && <th className="w-16 py-1 pr-2 font-semibold">Tipo</th>}
              {ehPeca && mostrarCodigo && <th className="w-20 py-1 pr-2 font-semibold">Código</th>}
              <th className="py-1 pr-2 font-semibold">Descrição</th>
              {!ehPeca && cfg.itens.tempo && <th className="w-14 py-1 pr-2 text-right font-semibold">Tempo</th>}
              <th className="w-12 py-1 pr-2 text-right font-semibold">Qtd</th>
              {cfg.itens.unitario && <th className="w-24 py-1 pr-2 text-right font-semibold">Unitário</th>}
              <th className="w-24 py-1 text-right font-semibold">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((l, i) => (
              <tr key={i} className="border-b border-neutral-200">
                {modo === "junto_tipo" && <td className="py-1 pr-2">{l.tipo ?? ""}</td>}
                {ehPeca && mostrarCodigo && <td className="py-1 pr-2 font-mono text-[0.9em]">{l.codigo ?? ""}</td>}
                <td className="py-1 pr-2">{l.descricao}</td>
                {!ehPeca && cfg.itens.tempo && <td className="py-1 pr-2 text-right">{l.tempo ? `${l.tempo}h` : "—"}</td>}
                <td className="py-1 pr-2 text-right">{l.quantidade.toLocaleString("pt-BR")}</td>
                {cfg.itens.unitario && <td className="py-1 pr-2 text-right">{moeda(l.unitario)}</td>}
                <td className="py-1 text-right">{moeda(l.subtotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {total && (
          <p className="mt-1 flex justify-end gap-6 font-semibold" data-testid="impressao-subtotal">
            <span>{total.rotulo}</span><span className="w-24 text-right">{moeda(total.valor)}</span>
          </p>
        )}
      </div>
    );
  const todos: Linha[] = [
    ...d.servicos.map((s) => ({ ...s, codigo: null, tipo: "Serviço" as const })),
    ...d.pecas.map((p) => ({ ...p, tipo: "Peça" as const })),
  ];

  const linhasCliente = d.cliente ? [
    cfg.cliente.documento && d.cliente.documento ? `CPF/CNPJ: ${d.cliente.documento}` : null,
    cfg.cliente.telefone && d.cliente.telefone ? `Telefone: ${d.cliente.telefone}` : null,
    cfg.cliente.email && d.cliente.email ? `E-mail: ${d.cliente.email}` : null,
    cfg.cliente.endereco && d.cliente.endereco ? d.cliente.endereco : null,
  ].filter(Boolean) : [];
  const v = d.veiculo;
  const linhasVeiculo = v ? [
    cfg.veiculo.marca_modelo ? [v.marca, v.modelo].filter(Boolean).join(" ") || null : null,
    cfg.veiculo.ano && v.ano ? `Ano: ${v.ano}` : null,
    cfg.veiculo.cor && v.cor ? `Cor: ${v.cor}` : null,
    cfg.veiculo.km && v.km != null ? `KM: ${v.km.toLocaleString("pt-BR")}` : null,
    cfg.veiculo.chassi && v.chassi ? `Chassi: ${v.chassi}` : null,
    cfg.veiculo.linha && v.tipo ? `Tipo: ${nomeTipo(v.tipo)}` : null, // VEI-TIPO-001
  ].filter(Boolean) : [];
  const linhasOS = d.tipo === "os" ? [
    cfg.os.abertura ? `Abertura: ${dataHora(d.abertura)}` : null,
    cfg.os.previsao && d.previsao ? `Previsão: ${dataHora(d.previsao)}` : null,
    cfg.os.conclusao && d.conclusao ? `Conclusão: ${dataHora(d.conclusao)}` : null,
    cfg.os.status && d.status ? `Status: ${STATUS[d.status] ?? d.status}` : null,
    cfg.os.prioridade && d.prioridade === "urgente" ? "Prioridade: URGENTE" : null,
  ].filter(Boolean) : [];

  return (
    <div style={corpo} className="mx-auto w-full p-[12mm] leading-snug" data-documento={d.tipo}>
      {/* 1 · cabeçalho */}
      <Marca n={1} ativo={marcadores} className="mb-3">
        <header className="border-b-2 border-neutral-800 pb-2">
          {cfg.cabecalho.logo === "centro" ? (
            <div className="space-y-2">
              <div className="flex justify-center">{logo}</div>
              {blocoOficina}
              <div className="flex justify-center">{blocoNumero}</div>
            </div>
          ) : (
            <div className={`flex items-start justify-between gap-4 ${cfg.cabecalho.logo === "direita" ? "flex-row-reverse" : ""}`}>
              <div className={`flex items-start gap-3 ${cfg.cabecalho.logo === "direita" ? "flex-row-reverse text-right" : ""}`}>{logo}{blocoOficina}</div>
              {blocoNumero}
            </div>
          )}
        </header>
      </Marca>

      {/* 2 cliente · 3 veículo */}
      <div className="mb-3 grid grid-cols-2 gap-3">
        <Marca n={2} ativo={marcadores}>
          <div className="h-full rounded border border-neutral-300 p-2">
            <p className={rot}>Cliente</p>
            <p className="font-semibold">{d.cliente?.nome ?? "—"}</p>
            {linhasCliente.map((l) => <p key={l}>{l}</p>)}
          </div>
        </Marca>
        <Marca n={3} ativo={marcadores}>
          <div className="h-full rounded border border-neutral-300 p-2">
            <p className={rot}>Veículo</p>
            <p className="font-semibold">{v?.placa ?? "—"}</p>
            {linhasVeiculo.map((l) => <p key={l}>{l}</p>)}
          </div>
        </Marca>
      </div>

      {/* 4 · dados da OS */}
      {d.tipo === "os" && (linhasOS.length > 0 || (cfg.os.relato && d.relato)) && (
        <Marca n={4} ativo={marcadores} className="mb-3">
          <div className="rounded border border-neutral-300 p-2">
            {linhasOS.length > 0 && <p className="flex flex-wrap gap-x-5">{linhasOS.map((l) => <span key={l}>{l}</span>)}</p>}
            {cfg.os.relato && d.relato && <p className="mt-1"><span className="font-semibold">Relato do cliente: </span><span className="whitespace-pre-line">{d.relato}</span></p>}
          </div>
        </Marca>
      )}

      {/* 5 · serviços e peças */}
      <Marca n={5} ativo={marcadores} className="mb-3">
        {modo === "separado" ? (
          <>
            {tabela("Serviços (mão de obra)", d.servicos, false, { rotulo: "Total de mão de obra", valor: d.totais.mao_obra })}
            {tabela("Peças", d.pecas, true, { rotulo: "Total de peças", valor: d.totais.pecas })}
          </>
        ) : tabela("Serviços e peças", todos, true)}
        {d.servicos.length + d.pecas.length === 0 && <p className="py-2 text-neutral-500">Nenhum item lançado.</p>}
        <div className="ml-auto w-64 break-inside-avoid">
          {modo !== "junto" && (
            <>
              <div className="flex justify-between py-0.5"><span>Mão de obra</span><span>{moeda(d.totais.mao_obra)}</span></div>
              <div className="flex justify-between py-0.5"><span>Peças</span><span>{moeda(d.totais.pecas)}</span></div>
            </>
          )}
          {d.totais.desconto > 0 && <div className="flex justify-between py-0.5"><span>Desconto</span><span>-{moeda(d.totais.desconto)}</span></div>}
          <div className="mt-1 flex justify-between border-t-2 border-neutral-800 pt-1 text-[1.15em] font-bold"><span>TOTAL</span><span>{moeda(d.totais.total)}</span></div>
        </div>
      </Marca>

      {/* 6 · observações */}
      {cfg.observacoes.mostrar && (d.observacoes?.trim() || cfg.observacoes.texto_padrao.trim() || cfg.observacoes.linhas > 0) && (
        <Marca n={6} ativo={marcadores} className="mb-3">
          <div className="break-inside-avoid">
            <p className={rot}>Observações</p>
            {d.observacoes?.trim() && <p className="whitespace-pre-line">{d.observacoes}</p>}
            {cfg.observacoes.texto_padrao.trim() && <p className="mt-1 whitespace-pre-line">{cfg.observacoes.texto_padrao}</p>}
            {Array.from({ length: cfg.observacoes.linhas }, (_, i) => <div key={i} className="h-6 border-b border-neutral-400" />)}
          </div>
        </Marca>
      )}

      {/* 7 · rodapé */}
      <Marca n={7} ativo={marcadores}>
        <footer style={{ fontFamily: fonteCss(cfg.rodape.fonte), fontSize: `${cfg.rodape.tamanho}px` }} className="break-inside-avoid">
          {cfg.rodape.assinaturas && (
            <div className="mb-3 mt-8 grid grid-cols-2 gap-10 text-center">
              <div className="border-t border-neutral-600 pt-1">Assinatura do cliente{d.tipo === "orcamento" ? " (aprovação)" : ""}</div>
              <div className="border-t border-neutral-600 pt-1">{d.oficina.nome}</div>
            </div>
          )}
          {cfg.rodape.texto.trim() && <p className="whitespace-pre-line text-center">{cfg.rodape.texto}</p>}
          {cfg.rodape.data_impressao && <p className="mt-1 text-center text-neutral-500">Impresso em {dataHora(new Date().toISOString())}</p>}
        </footer>
      </Marca>
    </div>
  );
}
