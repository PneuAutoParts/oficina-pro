// SITE-003 — landing page: OS rápida, consultas automáticas e aprovação pelo cliente. Copy: docs/site/LANDING-PAGES.md
import { createFileRoute } from "@tanstack/react-router";
import { CarFront, ClipboardCheck, FileText, KanbanSquare, Link2, MapPin, Receipt, Sparkles, Users, Zap } from "lucide-react";
import { LandingEspecialidade } from "@/components/site/LandingEspecialidade";
import { MARCA, metaEndereco } from "@/lib/marca";

const TITULO = `OS em segundos pela placa — ${MARCA.NOME}`;
const DESCRICAO = "Digite a placa e a OS abre. Veículo pela placa, empresa pelo CNPJ e endereço pelo CEP preenchidos sozinhos. Orçamento aprovado pelo cliente por link.";
export const Route = createFileRoute("/site/os-rapida")({
  head: () => ({ meta: [{ title: TITULO }, { name: "description", content: DESCRICAO }, { property: "og:title", content: TITULO }, { property: "og:description", content: DESCRICAO }, { property: "og:image", content: "/site/telas/lp/os-patio.jpg" }, ...metaEndereco("/site/os-rapida").meta], links: metaEndereco("/site/os-rapida").links }),
  component: () => (
    <LandingEspecialidade
      origem="lp-os-rapida"
      selo="Atendimento e ordem de serviço"
      titulo="O carro chegou. Digite a placa e a OS está aberta."
      subtitulo="Sem fila no balcão e sem digitar tudo de novo. A placa traz o veículo e o cliente; o CNPJ traz os dados da empresa; o CEP traz o endereço. O orçamento vai pelo WhatsApp e o cliente aprova pelo celular."
      cta="Quero ver a OS abrindo em segundos"
      provas={["Funciona no celular, no pátio", "Cadastro preenchido sozinho", "Cliente aprova por link"]}
      dor={{ titulo: "Onde a oficina perde tempo hoje", itens: [
        "Cliente esperando no balcão enquanto alguém digita nome, CPF, endereço e carro.",
        "Orçamento por telefone, sem registro do que o cliente aprovou.",
        "Discussão na entrega sobre um risco que já estava no carro.",
        "Ninguém sabe em que pé está cada carro do pátio.",
      ] }}
      recursos={{ titulo: "Do portão ao orçamento aprovado", itens: [
        { icone: Zap, titulo: "Entrada rápida pela placa", texto: "Digite a placa: o sistema acha o veículo e o cliente e abre a OS. Carro novo? Cadastra ali mesmo." },
        { icone: CarFront, titulo: "Consulta de placa", texto: "Placa nova vem com marca, modelo e ano preenchidos.", selo: "plano Completo" },
        { icone: Users, titulo: "Consulta de CNPJ", texto: "Cliente empresa: digite o CNPJ e a razão social, o endereço e o telefone vêm da Receita Federal.", selo: "plano Completo" },
        { icone: MapPin, titulo: "Endereço pelo CEP", texto: "Rua, bairro, cidade e estado se preenchem sozinhos. Em todos os planos." },
        { icone: ClipboardCheck, titulo: "Checklist de entrada", texto: "Luzes do painel, avarias marcadas no desenho do carro, fotos e a assinatura do cliente." },
        { icone: Link2, titulo: "Aprovação por link", texto: "O cliente recebe o orçamento no WhatsApp e aprova item por item pelo celular. O que ele recusou vira lembrete." },
        { icone: KanbanSquare, titulo: "Pátio com status", texto: "Cada carro numa coluna, com o tempo parado e os atrasados em vermelho." },
        { icone: FileText, titulo: "Documento com a sua marca", texto: "OS, orçamento e checklist em PDF pelo WhatsApp, com o seu logo." },
        { icone: Receipt, titulo: "Nota fiscal da OS", texto: "NFS-e da mão de obra e NF-e das peças montadas a partir da OS e conferidas antes de emitir.", selo: "transmissão em implantação" },
        { icone: Sparkles, titulo: "Ajuda com IA", texto: "Dúvida sobre o sistema? Pergunte com as suas palavras e a resposta vem com o atalho para a tela certa.", selo: "em breve" },
      ] }}
      telas={[
        { img: "m-os-entrada", titulo: "Entrada rápida no celular", texto: "No pátio, do lado do carro: digite a placa e a OS abre.", celular: true },
        { img: "os-patio", titulo: "Pátio", texto: "Quantos carros estão na oficina, quais estão atrasados e quais estão prontos para retirada." },
        { img: "os-nova", titulo: "Nova OS completa", texto: "Busca o cliente por nome, telefone, CPF/CNPJ ou placa. Previsão de entrega sugerida e checklist no mesmo passo." },
      ]}
      passos={[["Placa", "A OS abre com o veículo e o cliente."], ["Checklist", "Fotos, avarias e assinatura do cliente."], ["Orçamento", "Vai por link; o cliente aprova item por item."], ["Pátio", "Todos veem em que pé está cada carro."]]}
      faq={[
        ["Funciona no celular?", "Sim. Abre no navegador do celular, do tablet e do computador, sem instalar nada."],
        ["A consulta de placa e CNPJ tem custo extra?", "Vem no plano Completo. O CEP funciona em todos os planos."],
        ["O cliente precisa baixar algum aplicativo para aprovar?", "Não. Ele abre o link no WhatsApp, vê os itens e aprova pelo celular."],
        ["Emite nota fiscal?", "As notas já saem prontas e conferidas da OS. A transmissão para a prefeitura e a SEFAZ está em implantação."],
      ]}
      fechamento={{ titulo: "Veja uma OS abrir em segundos.", texto: "Na demonstração, abrimos uma OS do jeito que a sua oficina trabalha." }}
    />
  ),
});
