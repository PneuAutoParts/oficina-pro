// SITE-003 — landing page: estoque parado, ruptura e sugestão de compra. Copy: docs/site/LANDING-PAGES.md
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Barcode, FileSpreadsheet, Package, ShoppingBag, ShoppingCart, Store, Tags } from "lucide-react";
import { LandingEspecialidade } from "@/components/site/LandingEspecialidade";
import { MARCA, metaEndereco } from "@/lib/marca";

const TITULO = `Estoque parado vira dinheiro — ${MARCA.NOME}`;
const DESCRICAO = "Veja quanto dinheiro está parado na prateleira, o que falta e vende, e o que comprar. Peças paradas podem ir para o marketplace de autopeças.";
export const Route = createFileRoute("/site/estoque")({
  head: () => ({ meta: [{ title: TITULO }, { name: "description", content: DESCRICAO }, { property: "og:title", content: TITULO }, { property: "og:description", content: DESCRICAO }, { property: "og:image", content: "/site/telas/lp/est-parado.jpg" }, ...metaEndereco("/site/estoque").meta], links: metaEndereco("/site/estoque").links }),
  component: () => (
    <LandingEspecialidade
      origem="lp-estoque"
      selo="Peças e estoque"
      titulo="Quanto dinheiro está parado na sua prateleira?"
      subtitulo="O sistema mostra a peça que não vende há meses, a que zerou e o cliente procura, e o que comprar considerando o prazo de cada fornecedor. A peça parada pode ser anunciada no marketplace de autopeças."
      cta="Quero ver o meu estoque parado"
      provas={["Capital parado em reais", "Ruptura com demanda", "Sugestão de compra pronta"]}
      dor={{ titulo: "Estoque sem controle custa caro", itens: [
        "Peça comprada há um ano que nunca saiu da prateleira.",
        "Falta justamente a peça que vende toda semana.",
        "Compra feita no olho, sem saber o consumo.",
        "Ninguém acha a peça pelo código do fornecedor.",
      ] }}
      recursos={{ titulo: "Estoque que paga as contas", itens: [
        { icone: AlertTriangle, titulo: "Ruptura e parado", texto: "O que zerou e vende, o que não vende há 180 dias e o capital parado, em reais." },
        { icone: ShoppingCart, titulo: "Sugestão de compra", texto: "O que comprar, por fornecedor, considerando consumo e prazo de entrega." },
        { icone: Store, titulo: "Venda balcão", texto: "Vendeu a peça no balcão, o estoque baixou: cupom de 80 mm, NFC-e e relatório dos produtos mais vendidos." },
        { icone: Store, titulo: "Marketplace de autopeças", texto: "As peças paradas com estoque podem aparecer no marketplace para venda.", selo: "liberado por oficina" },
        { icone: ShoppingBag, titulo: "Publicar no Mercado Livre", texto: "Anuncie a peça parada no Mercado Livre direto do estoque.", selo: "em desenvolvimento" },
        { icone: Barcode, titulo: "Busca que acha a peça", texto: "Por código, referência do fabricante, código de barras ou descrição." },
        { icone: FileSpreadsheet, titulo: "Entrada pelo XML", texto: "A nota do fornecedor dá entrada no estoque; o sistema aprende o código de cada fornecedor." },
        { icone: Package, titulo: "Inventário e histórico", texto: "Contagem por área e cada movimento da peça registrado." },
        { icone: Tags, titulo: "Etiquetas", texto: "Etiquetas de prateleira e de peça, nos modelos Pimaco." },
      ] }}
      telas={[
        { img: "est-parado", titulo: "Ruptura e estoque parado", texto: "Numa oficina real: R$ 189 mil em peças sem venda há mais de 180 dias e 69 peças em falta que vendem." },
        { img: "est-compras", titulo: "Sugestão de compra", texto: "A lista por fornecedor, com a última venda e o consumo de cada peça." },
      ]}
      faq={[
        ["Meu estoque está numa planilha. Dá para trazer?", "Sim. Importamos as peças com saldo, custo e as datas da última compra e da última venda."],
        ["Como funciona o marketplace?", "É liberado por oficina. As peças paradas com estoque podem ser oferecidas para venda no marketplace de autopeças."],
        ["Quando chega o Mercado Livre?", "Está em desenvolvimento. Avisamos os clientes quando liberar."],
      ]}
      fechamento={{ titulo: "Descubra quanto vale o estoque parado da sua oficina.", texto: "Na demonstração, mostramos o relatório com as peças da sua oficina." }}
    />
  ),
});
