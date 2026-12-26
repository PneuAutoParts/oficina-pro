// INT-001 — Configurações → Integrações: serviços de fora que o sistema usa (ou vai usar) e a situação de cada um.
// Provedor de notas, consulta de placa e consulta de CPF/CNPJ ficam preparados e "a contratar"; as chaves de acesso,
// quando contratados, vão para o cofre do servidor (Vault), nunca para o navegador.
import { createFileRoute, Link } from "@tanstack/react-router";
import { Car, FileText, IdCard, MessageCircle, ShieldCheck, type LucideIcon } from "lucide-react";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { useFiscalConfig } from "@/hooks/useFiscalConfig";

export const Route = createFileRoute("/_app/configuracoes/integracoes")({
  head: () => ({ meta: [{ title: "Integrações | OficinaCalc Pro" }] }),
  component: IntegracoesPage,
});

interface Integracao { icone: LucideIcon; titulo: string; para: string; hoje: string; situacao: { texto: string; tom: "ok" | "pendente" | "neutro" }; link?: { to: string; texto: string } }

function IntegracoesPage() {
  const { config } = useConfigOficina();
  const fiscal = useFiscalConfig();
  const fx = (fiscal.data ?? {}) as unknown as Record<string, string | null>;
  const wa = ((config as unknown as Record<string, unknown> | null)?.["whatsapp_config"] ?? {}) as Record<string, unknown>;
  const waOk = Boolean(wa["meta_phone_number_id"] || wa["waha_url"] || wa["url"] || wa["sessao"] || wa["provedor"]);
  const provedor = fx["provedor"] ?? "nenhum";
  const nomes: Record<string, string> = { focus_nfe: "Focus NFe", nfe_io: "NFE.io", plugnotas: "PlugNotas", outro: "outro provedor" };

  const itens: Integracao[] = [
    { icone: FileText, titulo: "Provedor de notas fiscais", para: "Transmitir a nota de serviço (NFS-e, prefeitura) e a nota de peças (NF-e, SEFAZ) e receber o PDF e o XML autorizados.",
      hoje: "As notas são geradas da OS, conferidas e transmitidas pelo provedor (Financeiro → Notas fiscais): número, PDF, XML, consulta e cancelamento. Ligado hoje: Focus NFe e o modo de simulação para teste.",
      situacao: provedor === "nenhum" ? { texto: "a contratar", tom: "pendente" }
        : provedor === "simulado" ? { texto: "simulação (teste, sem valor fiscal)", tom: "neutro" }
        : provedor !== "focus_nfe" ? { texto: `${nomes[provedor] ?? provedor}: ainda não ligado no sistema`, tom: "pendente" }
        : fx["provedor_token_em"] ? { texto: `Focus NFe ligado (${fx["ambiente"] === "producao" ? "produção" : "homologação"})`, tom: "ok" }
        : { texto: "Focus NFe escolhido · falta a chave de acesso", tom: "neutro" },
      link: { to: "/configuracoes/fiscal", texto: "Dados de emissão e provedor" } },
    { icone: ShieldCheck, titulo: "Certificado digital A1", para: "Assinar as notas e baixar da SEFAZ as notas emitidas contra o CNPJ da oficina.",
      hoje: "Envio e guarda no cofre já funcionam; validade e CNPJ são conferidos.",
      situacao: fx["cert_valido_ate"] ? { texto: "certificado enviado", tom: "ok" } : { texto: "não enviado", tom: "pendente" }, link: { to: "/configuracoes/fiscal", texto: "Certificado" } },
    { icone: Car, titulo: "Consulta de placa", para: "Ao digitar a placa, trazer marca, modelo, ano, cor, combustível e chassi automaticamente.",
      hoje: "O sistema preenche só a partir de veículos já cadastrados na oficina.", situacao: { texto: "a contratar", tom: "pendente" } },
    { icone: IdCard, titulo: "Consulta de CNPJ", para: "Ao digitar o CNPJ do cliente empresa, trazer razão social, endereço e telefone da Receita Federal (ajuda a deixar a nota fiscal completa).",
      hoje: "Botão \"Buscar dados\" no cadastro do cliente (plano Completo). Fonte gratuita: BrasilAPI, com reserva na CNPJá. Conta no uso do mês.", situacao: { texto: "funcionando", tom: "ok" } },
    { icone: IdCard, titulo: "Endereço pelo CEP", para: "Ao digitar o CEP, preencher rua, bairro, cidade e estado.",
      hoje: "Funciona em todos os planos, no cadastro completo e no rápido (ViaCEP, gratuito).", situacao: { texto: "funcionando", tom: "ok" } },
    { icone: IdCard, titulo: "Nome pelo CPF", para: "Ao digitar o CPF de pessoa física, trazer o nome (serviço pago por consulta, ex.: Serpro).",
      hoje: "O sistema confere se o CPF é válido e avisa cliente repetido; o nome é digitado.", situacao: { texto: "a contratar", tom: "pendente" } },
    { icone: MessageCircle, titulo: "WhatsApp", para: "Receber e responder conversas, identificar a origem dos contatos e enviar campanhas.",
      hoje: "Integração pronta (WAHA ou API oficial da Meta).", situacao: waOk ? { texto: "configurado", tom: "ok" } : { texto: "não conectado", tom: "pendente" }, link: { to: "/configuracoes/whatsapp", texto: "Conectar" } },
  ];

  return (
    <div className="max-w-4xl space-y-4">
      <PageHeader title="Integrações" description="Serviços de fora que o sistema usa. Os que estão “a contratar” já têm o lugar pronto: depois de contratar, é só informar a chave de acesso, que fica guardada no cofre do servidor."
        breadcrumbs={[{ label: "Configurações" }, { label: "Integrações" }]} />
      <div className="space-y-3" data-testid="int-lista">
        {itens.map((i) => (
          <Card key={i.titulo} data-testid="int-item">
            <CardContent className="flex gap-3 p-4 text-sm">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><i.icone className="size-4" /></span>
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex flex-wrap items-center gap-2 font-medium">{i.titulo}
                  <Badge variant="outline" className={i.situacao.tom === "ok" ? "border-success-solid/50 text-success" : i.situacao.tom === "pendente" ? "border-warning-strong/50 text-warning-soft" : ""}>{i.situacao.texto}</Badge></p>
                <p className="text-xs text-muted-foreground"><b className="text-foreground">Para quê:</b> {i.para}</p>
                <p className="text-xs text-muted-foreground"><b className="text-foreground">Hoje:</b> {i.hoje}</p>
                {i.link && <Link to={i.link.to} className="text-xs text-primary underline">{i.link.texto}</Link>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
