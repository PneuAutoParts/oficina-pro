// SITE-003 — landing page: marketing e WhatsApp (cliente que volta). Copy: docs/site/LANDING-PAGES.md
import { createFileRoute } from "@tanstack/react-router";
import { BellRing, Gauge, MessageCircle, RefreshCcw, Star, UserPlus, Users, XCircle } from "lucide-react";
import { LandingEspecialidade } from "@/components/site/LandingEspecialidade";
import { MARCA, metaEndereco } from "@/lib/marca";

const TITULO = `Cliente que volta: marketing pelo WhatsApp para oficinas — ${MARCA.NOME}`;
const DESCRICAO = "Saiba quem está com a revisão vencida, quem recusou orçamento e quem sumiu, e chame cada um pelo WhatsApp com a mensagem pronta. Calculado com o histórico da sua oficina.";
export const Route = createFileRoute("/site/marketing")({
  head: () => ({ meta: [{ title: TITULO }, { name: "description", content: DESCRICAO }, { property: "og:title", content: TITULO }, { property: "og:description", content: DESCRICAO }, { property: "og:image", content: "/site/telas/lp/mkt-retorno.jpg" }, ...metaEndereco("/site/marketing").meta], links: metaEndereco("/site/marketing").links }),
  component: () => (
    <LandingEspecialidade
      origem="lp-marketing"
      selo="Marketing para oficinas"
      titulo="O cliente que já confia em você é o mais fácil de trazer de volta."
      subtitulo="O sistema olha o histórico da sua oficina e mostra quem está com a revisão vencida, quem recusou orçamento e quem não aparece há meses. Você chama cada um pelo WhatsApp, com a mensagem pronta, e vê quem voltou."
      cta="Quero ver com os meus clientes"
      provas={["Usa o histórico que a oficina já tem", "Mensagem pronta no WhatsApp", "Mostra quem voltou e quanto gastou"]}
      dor={{ titulo: "Quanto dinheiro está parado na sua lista de clientes?", itens: [
        "O cliente trocou o óleo há 4 meses e ninguém lembrou ele de voltar.",
        "Ele recusou a pastilha de freio no orçamento e foi fazer em outro lugar.",
        "Veio uma vez, gostou, e nunca mais apareceu.",
        "Você até manda mensagem, mas não sabe se alguém voltou por causa dela.",
      ] }}
      recursos={{ titulo: "Tudo para o cliente voltar", subtitulo: "Cada regra vira uma lista de quem chamar hoje. Você decide o prazo; o sistema sugere pelo que acontece na sua oficina.", itens: [
        { icone: RefreshCcw, titulo: "Revisão por serviço", texto: "Troca de óleo, freio, alinhamento: o sistema avisa quando passou o prazo de cada cliente voltar." },
        { icone: Gauge, titulo: "Lembrete por quilometragem", texto: "Calcula quanto cada veículo roda por mês e avisa quando ele deve estar chegando no km da revisão." },
        { icone: XCircle, titulo: "Orçamento recusado", texto: "O que o cliente não aprovou vira lembrete. Dias depois, ele recebe uma mensagem para fazer o serviço." },
        { icone: UserPlus, titulo: "Cliente novo", texto: "Boas-vindas no primeiro mês, revisão aos 3 meses e reconquista aos 6. Separado para pessoa física e para frotas." },
        { icone: Users, titulo: "Cliente sumido", texto: "Quem não volta há 1 ano aparece numa lista para você reconquistar." },
        { icone: BellRing, titulo: "Serviços que voltam", texto: "Descobre, pelo seu histórico, de quanto em quanto tempo cada serviço se repete e sugere a regra certa." },
        { icone: MessageCircle, titulo: "WhatsApp com mensagem pronta", texto: "Um toque abre a conversa com o nome do cliente, o carro e o serviço. Ou exporte a lista com a mensagem." },
        { icone: Star, titulo: "Pesquisa de satisfação", texto: "Depois do serviço, o cliente dá a nota. Quem gostou é convidado a avaliar a oficina no Google." },
      ] }}
      telas={[
        { img: "mkt-retorno", titulo: "Campanhas e retorno", texto: "Cada regra mostra quantos clientes estão na hora de ser chamados: 443 para troca de óleo, 365 para freio, 1.000 para alinhamento. Números de uma oficina real." },
        { img: "mkt-voltam", titulo: "Serviços que voltam", texto: "O sistema mede de quanto em quanto tempo e quantos km cada serviço se repete na sua oficina e mostra quem já passou do prazo." },
        { img: "mkt-clientes-novos", titulo: "Clientes novos", texto: "Quantos chegaram em cada mês, quantos voltaram e quanto eles gastaram. Quem não voltou está ali, com o botão do WhatsApp." },
        { img: "m-mkt-retorno", titulo: "No celular também", texto: "Chame os clientes do balcão ou do pátio, direto do celular.", celular: true },
        { img: "mkt-painel", titulo: "Painel de marketing", texto: "Clientes novos, campanhas, serviços que voltam e avaliações num lugar só, com os próximos passos indicados." },
      ]}
      passos={[["Liga as regras", "Use as sugeridas pelo seu histórico ou crie as suas."], ["Vê quem chamar", "A lista do dia sai pronta, com o serviço e o veículo de cada um."], ["Chama no WhatsApp", "Um toque abre a conversa com a mensagem pronta."], ["Mede o resultado", "Quem voltou e quanto gastou depois da mensagem."]]}
      faq={[
        ["Precisa da API oficial do WhatsApp?", "Não. Você pode enviar pelo WhatsApp da oficina, um por vez, com a mensagem pronta. Se quiser, também conecta a API oficial da Meta."],
        ["O sistema manda mensagem sozinho?", "Não. Você vê a lista e decide quem chamar. Assim a oficina não vira spam e o número não corre risco de bloqueio."],
        ["Funciona com os clientes que eu já tenho?", "Sim. Importamos clientes, veículos e o histórico de OS, e as listas já saem com eles."],
        ["Preciso entender de marketing?", "Não. As regras já vêm prontas e o sistema sugere os prazos pelo que acontece na sua oficina."],
      ]}
      fechamento={{ titulo: "Veja quantos clientes da sua oficina estão esperando uma mensagem.", texto: "Na demonstração, mostramos as listas com o histórico da sua oficina." }}
    />
  ),
});
