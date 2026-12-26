// FEAT-MKT-001 — cartão "Avaliação do cliente" na OS: pedir avaliação (cria a pesquisa), enviar pelo WhatsApp e ver o resultado.
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { MessageCircle, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/context/AuthContext";
import { useConfigOficina } from "@/hooks/useConfigOficina";
import { abrirEnvioPesquisa, criarPesquisaManual, marcarEnviada, useInvalidarPesquisas, usePesquisaDaOS } from "@/hooks/usePesquisas";
import { classeNps, lerMarketingConfig } from "@/lib/marketing";
import { supabase } from "@/lib/supabase";
import { ddiEmpresa } from "@/lib/compartilhar";

export function PesquisaDaOS({ os }: { os: { id: string; cliente_id: string | null; status: string } }) {
  const { user } = useAuth();
  const { config } = useConfigOficina();
  const { data: p, isLoading } = usePesquisaDaOS(os.id);
  const invalidar = useInvalidarPesquisas();
  const [ocupado, setOcupado] = useState(false);
  if (isLoading || !os.cliente_id) return null;
  const mkt = lerMarketingConfig(config?.marketing_config);
  const terminada = ["concluida", "faturada"].includes(os.status);
  if (!p && !terminada) return null;

  const enviar = async () => {
    setOcupado(true);
    try {
      let atual = p;
      if (!atual) {
        const { data: o } = await supabase.from("ordens_servico").select("filial_id").eq("id", os.id).single();
        await criarPesquisaManual({ id: os.id, filial_id: (o as { filial_id: string | null } | null)?.filial_id ?? null, cliente_id: os.cliente_id });
        await invalidar();
        const { data } = await supabase.from("pesquisas_satisfacao")
          .select("id,os_id,token,status,origem,created_at,enviada_em,expira_em,respondida_em,nps,ces,nota_atendimento,nota_prazo,nota_preco,nota_qualidade,comentario,clicou_google_em,tratamento,tratamento_obs,ordens_servico(numero,data_conclusao,veiculos(placa,marca,modelo)),clientes(nome,telefone,tipo_pessoa)")
          .eq("os_id", os.id).single();
        atual = data as unknown as typeof p;
      }
      if (!atual) return;
      if (!abrirEnvioPesquisa(atual, mkt.pesquisa, config?.nome_oficina, ddiEmpresa(config))) toast.info("Cliente sem celular válido no cadastro: escolha o contato no WhatsApp.");
      await marcarEnviada(atual, user?.id ?? null);
      await invalidar();
    } catch (e) { toast.error((e as Error).message); } finally { setOcupado(false); }
  };

  const cor = p?.nps != null ? { promotor: "text-success-strong", neutro: "text-warning-strong", detrator: "text-danger" }[classeNps(p.nps)] : "";
  return (
    <Card data-testid="pesquisa-da-os">
      <CardContent className="flex flex-wrap items-center gap-3 p-4">
        <Star className="size-5 text-warning" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Avaliação do cliente</p>
          <p className="text-xs text-muted-foreground">
            {!p && "Peça a avaliação do serviço pelo WhatsApp."}
            {p?.status === "pendente" && "Na fila para enviar."}
            {p?.status === "enviada" && `Enviada em ${new Date(p.enviada_em!).toLocaleDateString("pt-BR")} · aguardando resposta.`}
            {p?.status === "respondida" && <>Respondida: <b className={cor}>NPS {p.nps}</b>{p.ces != null && <> · CES {p.ces}/5</>}{p.comentario && <> · “{p.comentario.slice(0, 80)}{p.comentario.length > 80 ? "…" : ""}”</>}</>}
            {p?.status === "descartada" && "Pesquisa descartada."}
          </p>
        </div>
        {(!p || p.status === "pendente" || p.status === "enviada") && (
          <Button size="sm" variant={p?.status === "enviada" ? "outline" : "default"} onClick={enviar} disabled={ocupado} data-testid="pedir-avaliacao">
            <MessageCircle className="mr-1 size-4" /> {!p ? "Pedir avaliação" : p.status === "enviada" ? "Reenviar" : "Enviar no WhatsApp"}
          </Button>
        )}
        {p?.status === "respondida" && <Button asChild size="sm" variant="outline"><Link to="/marketing/pesquisas">Ver pesquisas</Link></Button>}
      </CardContent>
    </Card>
  );
}
