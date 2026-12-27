// SITE-006 — landing page: venda balcão (PDV) com cupom 80 mm, NFC-e, devolução e relatório de vendas. Copy: docs/site/LANDING-PAGES.md
import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, Barcode, ChartBar, Printer, Receipt, RotateCcw, ShoppingCart, UserRound, Wallet } from "lucide-react";
import { LandingEspecialidade } from "@/components/site/LandingEspecialidade";
import { MARCA, metaEndereco } from "@/lib/marca";

const TITULO = `Venda balcão para oficina e autopeças: cupom e NFC-e — ${MARCA.NOME}`;
const DESCRICAO = "Venda peças no balcão sem abrir OS: o estoque baixa, o dinheiro cai no caixa, sai o cupom de 80 mm e a NFC-e. Devolução, cancelamento e relatório dos produtos mais vendidos no mesmo sistema da oficina.";
export const Route = createFileRoute("/site/balcao")({
  head: () => ({ meta: [{ title: TITULO }, { name: "description", content: DESCRICAO }, { property: "og:title", content: TITULO }, { property: "og:description", content: DESCRICAO }, { property: "og:image", content: "/site/telas/lp/pdv-venda.jpg" }, ...metaEndereco("/site/balcao").meta], links: metaEndereco("/site/balcao").links }),
  component: () => (
    <LandingEspecialidade
      origem="lp-balcao"
      selo="Venda balcão (PDV)"
      titulo="Vendeu no balcão? O estoque baixa e o dinheiro cai no caixa na hora."
      subtitulo="Venda de peças sem abrir OS: busque pelo código, ponha no carrinho, receba e imprima o cupom. A venda entra no estoque, no caixa, no histórico do cliente e no relatório de produtos mais vendidos, no mesmo sistema da oficina."
      cta="Quero ver uma venda no balcão"
      provas={["Estoque baixa na hora", "Cupom de 80 mm e NFC-e", "Devolução sem planilha"]}
      dor={{ titulo: "Como é hoje a venda no balcão da sua oficina?", itens: [
        "A peça sai, mas ninguém dá baixa no estoque, e o saldo nunca bate.",
        "A venda vai para um caderno ou outro sistema e não aparece no lucro do mês.",
        "O cliente volta para trocar a peça e ninguém sabe quanto devolver.",
        "Você não sabe quais peças vendem mais no balcão.",
      ] }}
      recursos={{ titulo: "O balcão dentro da gestão da oficina", subtitulo: "Cada venda baixa o estoque, entra no caixa e aparece nos relatórios, sem digitar duas vezes.", itens: [
        { icone: Barcode, titulo: "Busca pelo código", texto: "Código, código de barras, referência, nome ou aplicação. Toque na peça e ela vai para o carrinho." },
        { icone: ShoppingCart, titulo: "Carrinho e item avulso", texto: "Quantidade e preço editáveis. Vende também o que não está cadastrado, sem baixar estoque." },
        { icone: UserRound, titulo: "Consumidor final ou cliente", texto: "Venda rápida sem cadastro, ou identifique o cliente e a venda entra no histórico dele." },
        { icone: Wallet, titulo: "Pagamento e troco", texto: "PIX, dinheiro, cartão, boleto ou parcelado, com desconto. No dinheiro, o troco aparece na tela e no cupom." },
        { icone: Printer, titulo: "Cupom de 80 mm", texto: "Comprovante na impressora térmica comum, pelo navegador, com o logo da oficina." },
        { icone: Receipt, titulo: "NFC-e com CPF na nota", texto: "A nota do consumidor sai pronta da venda, com DANFE de 80 mm e QR Code.", selo: "transmissão em implantação" },
        { icone: RotateCcw, titulo: "Devolução e cancelamento", texto: "Devolva só um item ou cancele a venda: estoque, caixa, parcelas e comissão se acertam sozinhos." },
        { icone: ChartBar, titulo: "Produtos mais vendidos", texto: "Relatório do balcão com margem, formas de pagamento, vendedores e clientes, e exportação em CSV." },
        { icone: BadgeCheck, titulo: "Comissão do vendedor", texto: "Escolha o vendedor na venda e a comissão entra no cálculo do mês. Opcional." },
      ] }}
      telas={[
        { img: "pdv-venda", titulo: "A venda em uma tela", texto: "Busca, carrinho, cliente, desconto, parcelas e troco. Finalizou: o estoque já baixou e o pagamento já está no caixa." },
        { img: "pdv-cupom", titulo: "Cupom de 80 mm", texto: "Itens, desconto, forma de pagamento e troco, com o logo da oficina. Sai em qualquer impressora térmica de 80 mm instalada no computador.", bobina: true },
        { img: "pdv-danfe", titulo: "DANFE NFC-e com QR Code", texto: "A nota do consumidor no modelo da SEFAZ: chave de acesso, protocolo e QR Code de consulta. Exemplo em homologação, sem valor fiscal.", bobina: true },
        { img: "pdv-devolucao", titulo: "Devolução de um item", texto: "Informe o que voltou. O valor já desconta a parte do desconto e o sistema mostra como devolver o dinheiro.", celular: true },
      ]}
      passos={[["Busca", "Pelo código ou pelo leitor de código de barras."], ["Recebe", "PIX, cartão, dinheiro com troco ou parcelado."], ["Imprime", "Cupom de 80 mm e, se quiser, a NFC-e."], ["Acompanha", "Produtos mais vendidos e margem no relatório."]]}
      faq={[
        ["Precisa de uma impressora especial?", "Não. Serve qualquer impressora térmica de 80 mm instalada no computador ou no notebook do balcão. O cupom sai pelo navegador."],
        ["Funciona com leitor de código de barras?", "Sim. O leitor comum (USB) digita o código na busca e a peça aparece para pôr no carrinho."],
        ["E o cupom fiscal?", "Na maioria dos estados o cupom fiscal antigo foi substituído pela NFC-e, a nota do consumidor. Ela sai pronta da venda; a transmissão para a SEFAZ está em implantação e usa o provedor de notas da oficina."],
        ["O que preciso para emitir a NFC-e?", "O certificado digital da empresa, o código CSC gerado no site da SEFAZ do seu estado e o NCM das peças no cadastro. Ajudamos a configurar."],
        ["E se o cliente devolver a peça?", "Você devolve só o item, ou cancela a venda inteira. O estoque, o caixa, as parcelas e a comissão se acertam sozinhos."],
        ["Quem pode vender e cancelar?", "O atendente vende e emite o cupom; cancelar e devolver ficam com a gestão, sempre com o motivo registrado."],
      ]}
      notaTelas="Telas do sistema numa oficina de demonstração, com dados fictícios."
      fechamento={{ titulo: "Veja uma venda de balcão do começo ao fim.", texto: "Na demonstração, fazemos uma venda com as peças da sua oficina: carrinho, pagamento, cupom e relatório." }}
    />
  ),
});
