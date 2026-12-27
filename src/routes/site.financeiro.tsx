// SITE-003 — landing page: financeiro, DRE e comissão. Copy: docs/site/LANDING-PAGES.md
import { createFileRoute } from "@tanstack/react-router";
import { BadgeCheck, Banknote, FileSpreadsheet, Landmark, LineChart, PieChart, Receipt, Wallet } from "lucide-react";
import { LandingEspecialidade } from "@/components/site/LandingEspecialidade";
import { MARCA, metaEndereco } from "@/lib/marca";

const TITULO = `Financeiro e DRE para oficinas — ${MARCA.NOME}`;
const DESCRICAO = "Saiba quanto a oficina lucrou no mês. Faturamento da OS em parcelas, caixa com conferência, conciliação bancária, DRE e comissão com rateio entre a equipe.";
export const Route = createFileRoute("/site/financeiro")({
  head: () => ({ meta: [{ title: TITULO }, { name: "description", content: DESCRICAO }, { property: "og:title", content: TITULO }, { property: "og:description", content: DESCRICAO }, { property: "og:image", content: "/site/telas/lp/rel-analise.jpg" }, ...metaEndereco("/site/financeiro").meta], links: metaEndereco("/site/financeiro").links }),
  component: () => (
    <LandingEspecialidade
      origem="lp-financeiro"
      selo="Financeiro da oficina"
      titulo="Movimento você já tem. Agora saiba quanto sobra."
      subtitulo="Cada OS faturada alimenta o caixa, as contas a receber e o resultado do mês. Você vê o lucro, a margem das peças e da mão de obra e quanto pagar de comissão, sem planilha."
      cta="Quero ver o lucro da minha oficina"
      provas={["DRE do mês sem planilha", "Comissão calculada sozinha", "Extrato do banco conferido"]}
      dor={{ titulo: "Se alguma dessas é verdade, falta controle", itens: [
        "O caixa fecha diferente e ninguém sabe por quê.",
        "O mês foi cheio, mas o dinheiro não apareceu.",
        "Calcular comissão no fim do mês leva uma tarde e gera discussão.",
        "Você não sabe se ganha mais na mão de obra ou nas peças.",
      ] }}
      recursos={{ titulo: "O financeiro inteiro, ligado à OS", itens: [
        { icone: Wallet, titulo: "Faturamento em parcelas", texto: "Fatura a OS com a forma de pagamento de cada parcela. As contas a receber saem prontas." },
        { icone: Banknote, titulo: "Caixa do dia", texto: "Entradas, saídas e fechamento com a conferência do dinheiro na gaveta." },
        { icone: Landmark, titulo: "Conciliação bancária", texto: "Importe o extrato (OFX ou CSV) e confira com o que foi lançado." },
        { icone: LineChart, titulo: "DRE do mês", texto: "Receita, custo das peças, despesas, lucro e margem, por competência ou por caixa." },
        { icone: PieChart, titulo: "Análise de OS", texto: "Faturamento por mês, ticket médio, mão de obra contra peças e os modelos que mais faturam." },
        { icone: BadgeCheck, titulo: "Comissão com rateio", texto: "Por mão de obra, peças ou consultor, dividida entre quem fez o serviço. Opcional." },
        { icone: FileSpreadsheet, titulo: "Entrada pelo XML da nota", texto: "A nota do fornecedor dá entrada no estoque e lança as contas a pagar." },
        { icone: Receipt, titulo: "Notas fiscais da OS", texto: "NFS-e e NF-e montadas a partir da OS e conferidas antes de emitir.", selo: "transmissão em implantação" },
      ] }}
      telas={[
        { img: "rel-analise", titulo: "Análise de OS", texto: "Doze meses de uma oficina real: faturamento por mês, mão de obra e peças, ticket médio." },
        { img: "fin-dre", titulo: "DRE", texto: "Receitas, custos, despesas, lucro e margem do mês. Tela da oficina de demonstração." },
        { img: "painel", titulo: "Painel do dono", texto: "Faturamento, lucro, caixa e contas do mês na primeira tela. Cada perfil vê o que pode ver." },
        { img: "fin-caixa", titulo: "Caixa e banco", texto: "Saldo da gaveta, do banco e do PIX, com cada recebimento ligado à OS." },
      ]}
      faq={[
        ["Preciso de contador para usar?", "Não. O DRE é gerencial, para você saber se a oficina dá lucro. Seu contador continua cuidando da parte fiscal."],
        ["O mecânico vê quanto a oficina fatura?", "Não. Valores financeiros só aparecem para os perfis que você liberar."],
        ["A comissão é obrigatória?", "Não. Liga se quiser, com as regras da sua oficina."],
        ["Consigo importar o extrato do meu banco?", "Sim, pelo arquivo OFX ou CSV que o internet banking exporta."],
      ]}
      fechamento={{ titulo: "Descubra quanto a sua oficina lucra de verdade.", texto: "Na demonstração, mostramos o financeiro com o movimento da sua oficina." }}
    />
  ),
});
