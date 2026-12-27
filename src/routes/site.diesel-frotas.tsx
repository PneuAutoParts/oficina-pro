// SITE-005 — landing page: oficinas de diesel, vans, utilitários, caminhões e frotas. Copy: docs/site/LANDING-PAGES.md
import { createFileRoute } from "@tanstack/react-router";
import { Building2, CalendarClock, ClipboardCheck, Gauge, History, Truck, Wallet, Wrench } from "lucide-react";
import { LandingEspecialidade } from "@/components/site/LandingEspecialidade";
import { MARCA, metaEndereco } from "@/lib/marca";

const TITULO = `Sistema para oficina de diesel, vans, caminhões e frotas — ${MARCA.NOME}`;
const DESCRICAO = "Preço da hora por tipo de veículo, cliente empresa pelo CNPJ, revisão por quilometragem de cada veículo da frota, faturamento em parcelas e histórico completo por placa.";
export const Route = createFileRoute("/site/diesel-frotas")({
  head: () => ({ meta: [{ title: TITULO }, { name: "description", content: DESCRICAO }, { property: "og:title", content: TITULO }, { property: "og:description", content: DESCRICAO }, { property: "og:image", content: "/site/telas/lp/frota-veiculos.jpg" }, ...metaEndereco("/site/diesel-frotas").meta], links: metaEndereco("/site/diesel-frotas").links }),
  component: () => (
    <LandingEspecialidade
      origem="lp-diesel-frotas"
      selo="Diesel, vans, caminhões e frotas"
      titulo="Van não é carro. O seu sistema deveria saber disso."
      subtitulo="Feito com uma oficina que atende Sprinter, Ducato, Master e caminhões todos os dias. A hora da van custa mais que a do carro, a frota roda muito e o cliente é empresa: o sistema já trabalha assim."
      cta="Quero ver com a minha frota de clientes"
      provas={["Preço da hora por tipo de veículo", "Revisão pela quilometragem", "Cliente empresa pelo CNPJ"]}
      dor={{ titulo: "O que todo sistema de carro de passeio erra na oficina de diesel", itens: [
        "Cobra a mesma hora numa embreagem de carro e numa de van.",
        "Avisa a revisão pela data, mas a van da frota roda 5 mil km por mês.",
        "Cadastrar a empresa cliente leva mais tempo que o serviço.",
        "A transportadora quer pagar em parcelas e o controle fica no caderno.",
      ] }}
      recursos={{ titulo: "Do jeito que a oficina de pesados trabalha", itens: [
        { icone: Truck, titulo: "Preço por tipo de veículo", texto: "Carro, picape, van, caminhão e ônibus, cada um com o seu ajuste. A hora da van sai mais cara sem você fazer conta." },
        { icone: Gauge, titulo: "Revisão por quilometragem", texto: "O sistema calcula quanto cada veículo roda por mês e avisa quando ele chega no km da troca de óleo ou do freio." },
        { icone: Building2, titulo: "Cliente empresa pelo CNPJ", texto: "Digite o CNPJ e razão social, endereço e telefone vêm da Receita Federal.", selo: "plano Completo" },
        { icone: History, titulo: "Histórico por placa", texto: "Tudo o que cada veículo fez, com km, peças e valores. A frota inteira do cliente num lugar só." },
        { icone: Wallet, titulo: "Faturamento em parcelas", texto: "Fatura a OS para a empresa com prazo e forma de pagamento em cada parcela. O contas a receber sai pronto." },
        { icone: CalendarClock, titulo: "Campanha para frotas", texto: "Empresa que veio e não voltou entra numa lista própria, separada dos clientes de carro de passeio." },
        { icone: ClipboardCheck, titulo: "Checklist de entrada", texto: "Avarias, fotos e assinatura do motorista na entrada. Sem discussão com o gestor da frota na entrega." },
        { icone: Wrench, titulo: "Catálogo de serviços pesados", texto: "Tempo padrão e preço de cada serviço, com a variação por tipo de veículo sugerida pelo custo da oficina." },
      ] }}
      telas={[
        { img: "frota-veiculos", titulo: "Atendimentos por tipo de veículo", texto: "Numa oficina real, em 12 meses: 1.963 OS de vans e furgões, com ticket médio de R$ 1.593, e 599 de caminhões e ônibus." },
        { img: "frota-fatores", titulo: "Hora certa para cada tipo", texto: "A mesma oficina, a mesma margem: R$ 129,69 a hora do carro e R$ 162,11 a da van e do caminhão. O ajuste entra sozinho no orçamento." },
        { img: "os-patio", titulo: "Pátio", texto: "Sprinter, Ducato e Uno no mesmo pátio, cada um com o tempo parado e os atrasados em vermelho." },
        { img: "rel-analise", titulo: "Faturamento", texto: "Mão de obra e peças mês a mês e os modelos que mais faturam na oficina." },
      ]}
      passos={[["Placa", "A OS abre com o veículo e a empresa."], ["Orçamento", "Com a hora do tipo certo de veículo."], ["Fatura", "Em parcelas, para a empresa."], ["Volta", "O aviso chega pelo km que o veículo rodou."]]}
      faq={[
        ["Atende oficina que faz carro e van ao mesmo tempo?", "Sim. Cada veículo tem o seu tipo e o preço da hora se ajusta sozinho. Você define o ajuste de cada tipo."],
        ["Como o sistema sabe a quilometragem da van?", "Pelo km informado em cada OS. Com duas visitas ele calcula quanto o veículo roda por mês."],
        ["Dá para separar a frota de cada empresa?", "Sim. Os veículos ficam ligados ao cliente empresa, com o histórico de cada placa."],
        ["Emite nota para a empresa?", "As notas já saem prontas e conferidas da OS. A transmissão para a prefeitura e a SEFAZ está em implantação."],
      ]}
      fechamento={{ titulo: "Veja o sistema com os veículos que a sua oficina atende.", texto: "Na demonstração, mostramos o preço da hora e as revisões por km com a sua frota de clientes." }}
    />
  ),
});
