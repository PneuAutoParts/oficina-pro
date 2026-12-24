// FEAT-COM-001 — manual de uso das comissões: configurar regras e equipe, escolher os responsáveis (Nova OS e OS),
// dividir entre mecânicos, quando a comissão entra, relatório e pagamento. Prints com as marcações numeradas.
import { createFileRoute, Link } from "@tanstack/react-router";
import { FiguraManual } from "@/components/shared/FiguraManual";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_app/comissoes/manual")({
  head: () => ({ meta: [{ title: "Comissões: como funciona | OficinaCalc Pro" }, { name: "description", content: "Passo a passo das comissões de mecânicos, vendedores e consultores." }] }),
  component: ManualComissoesPage,
});

function Secao({ n, titulo, children, id }: { n: number; titulo: string; children: React.ReactNode; id: string }) {
  return (
    <Card id={id} className="scroll-mt-20">
      <CardHeader className="pb-2"><CardTitle className="text-base"><span className="mr-2 inline-flex size-6 items-center justify-center rounded-full bg-primary/15 text-sm text-primary">{n}</span>{titulo}</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm leading-relaxed">{children}</CardContent>
    </Card>
  );
}

const INDICE = [["config", "Regras e equipe"], ["nova", "Na abertura da OS"], ["os", "Dividir entre mecânicos"], ["quando", "Quando a comissão entra"], ["relatorio", "Relatório e pagamento"], ["duvidas", "Dúvidas comuns"]] as const;

function ManualComissoesPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-10" data-testid="manual-comissoes">
      <PageHeader title="Comissões: como funciona" description="Como configurar, escolher os responsáveis de cada OS, dividir a mão de obra e pagar as comissões." />

      <Card><CardContent className="flex flex-wrap gap-2 p-3 text-sm">
        {INDICE.map(([id, t], i) => <a key={id} href={`#${id}`} className="rounded-full border px-2.5 py-0.5 text-xs hover:bg-muted">{i + 1}. {t}</a>)}
      </CardContent></Card>

      <Card><CardContent className="space-y-1 p-4 text-sm">
        <p><b>Resumo:</b> em cada OS você diz <b>quem fez</b> cada serviço (um ou mais mecânicos), <b>quem vendeu</b> as peças e <b>quem atendeu</b> (consultor). Quando a OS é <b>faturada</b>, o sistema calcula a comissão de cada um pelas regras da sua oficina.</p>
        <p className="text-muted-foreground">Os exemplos usam 10% sobre a mão de obra. Cada oficina define os próprios percentuais.</p>
      </CardContent></Card>

      <Secao n={1} titulo="Regras e equipe (uma vez só)" id="config">
        <p>Em <Link to="/configuracoes/comissoes" className="text-primary underline">Configurações → Comissões e equipe</Link> (só a gestão).</p>
        <FiguraManual src="/manual/com-01-regras-equipe.jpg" alt="Tela de regras de comissão e cadastro da equipe" titulo="Regras da empresa e equipe" itens={[
          "Percentuais da oficina: mecânico sobre a mão de obra, vendedor sobre as peças e consultor sobre a OS. Deixe 0 em quem não ganha comissão.",
          "Peças: comissão sobre o valor de venda ou só sobre a margem (venda menos custo). Peça avulsa não tem custo e fica de fora na margem.",
          "Consultor: sobre o total da OS, só a mão de obra ou só as peças.",
          "Salve. As regras valem para as OS faturadas a partir daí; as já faturadas não mudam.",
          "Cadastre cada pessoa: nome, função e, se ela usa o sistema, o login (assim ela vê as próprias comissões).",
          "Na lista dá para mudar a função, ligar o login, dar um % diferente só para essa pessoa (vazio = usa o da oficina) e desativar quem saiu (o histórico fica).",
        ]} />
        <p className="text-muted-foreground">As chaves embaixo das regras: descontar o desconto da OS antes de calcular (proporcional em cada item) e, quando ninguém for escolhido num serviço, dar a comissão a quem marcou o tempo dele.</p>
      </Secao>

      <Secao n={2} titulo="Na abertura da OS" id="nova">
        <p>Na <Link to="/os/nova" className="text-primary underline">Nova OS</Link> aparece o quadro "Responsáveis" (quando há equipe cadastrada).</p>
        <FiguraManual src="/manual/com-02-nova-os.jpg" alt="Quadro de responsáveis na Nova OS" titulo="Responsáveis já na abertura" itens={[
          "Consultor: já vem quem está logado (se estiver cadastrado na equipe). Pode trocar ou deixar sem.",
          "Mecânicos: toque em um ou mais. Eles entram em todos os serviços, com a mão de obra dividida igual.",
          "Peças vendidas por: quem ganha a comissão das peças desta OS.",
        ]} />
        <p className="text-muted-foreground">Não precisa decidir tudo na entrada: dá para ajustar item a item na página da OS até ela ser faturada.</p>
      </Secao>

      <Secao n={3} titulo="Dividir entre mecânicos (item a item)" id="os">
        <p>Na página da OS, quadro <b>Responsáveis (comissão)</b>.</p>
        <FiguraManual src="/manual/com-03-responsaveis-os.jpg" alt="Responsáveis de cada serviço na OS com rateio" titulo="Quem fez cada serviço e a divisão" itens={[
          "OS inteira: o consultor (pode ter mais de um, dividindo).",
          "Cada serviço mostra os mecânicos responsáveis.",
          "Com 2 pessoas, digite a parte de uma (ex.: 60) e a outra fica com o resto (40).",
          "Com 3 ou mais, a divisão é igual (33,34% / 33,33% / 33,33%). O centavo que sobra vai para a primeira pessoa.",
          "\"+ dividir com…\" inclui mais alguém no serviço; o X tira.",
        ]} />
        <p>Exemplo do teste: troca de óleo dividida Lucas 60% / João 40%, alinhamento só do Lucas, pastilhas divididas entre João, Lucas e Gabriel.</p>
        <p className="text-muted-foreground">Depois que a OS é faturada (ou cancelada), os responsáveis ficam travados. Só a gestão e o atendimento escolhem responsáveis; o mecânico só vê.</p>
      </Secao>

      <Secao n={4} titulo="Quando a comissão entra" id="quando">
        <ul className="list-disc space-y-1 pl-5">
          <li><b>Ao faturar a OS</b> o sistema lança a comissão de cada pessoa, item por item: valor do item × % × parte do rateio.</li>
          <li>Se a OS tiver desconto (e a chave estiver ligada), o desconto é abatido proporcionalmente antes do cálculo.</li>
          <li><b>OS reaberta ou cancelada:</b> as comissões a pagar são estornadas. Se alguma já tinha sido paga, entra um lançamento negativo, descontado no próximo acerto. Ao faturar de novo, ela é recalculada.</li>
          <li>OS do histórico importado e oficina sem regras não geram comissão.</li>
        </ul>
      </Secao>

      <Secao n={5} titulo="Relatório e pagamento" id="relatorio">
        <p>Em <Link to="/comissoes" className="text-primary underline">Relatórios → Comissões</Link>.</p>
        <FiguraManual src="/manual/com-04-relatorio.jpg" alt="Relatório de comissões do mês por mecânico" titulo="Comissões do mês" itens={[
          "Escolha o mês. Vale o mês em que a OS foi faturada.",
          "Totais do mês: comissões, a pagar e pagas.",
          "Cada pessoa com o total e quanto ganhou em mão de obra, peças e como consultor. Toque no nome para abrir o detalhe.",
          "Detalhe por OS e serviço, com a conta (valor × % × rateio). O número da OS abre a OS.",
          "\"Pagar tudo\" marca como pagas as comissões em aberto dessa pessoa. Para pagar só algumas, marque as bolinhas e use o botão que aparece embaixo.",
        ]} />
        <p>O botão <b>CSV</b> baixa a planilha do mês (para conferência ou para a folha). A gestão vê todos; mecânico, atendente e financeiro com login ligado veem só as próprias, em "Minhas comissões".</p>
      </Secao>

      <Secao n={6} titulo="Dúvidas comuns" id="duvidas">
        <ul className="list-disc space-y-1 pl-5">
          <li><b>Mudei o % e a OS antiga não mudou.</b> Correto: a comissão fica com a regra do dia em que a OS foi faturada.</li>
          <li><b>A comissão não apareceu.</b> Confira se a OS foi faturada, se o serviço tem responsável (ou alguém marcou o tempo) e se o % daquela função não está 0.</li>
          <li><b>O mecânico não aparece para escolher.</b> Ele precisa estar cadastrado e ativo em Comissões e equipe.</li>
          <li><b>O sistema paga o funcionário?</b> Não: ele calcula e registra. Marcar como paga só controla o acerto. Comissão habitual entra na remuneração (DSR, férias, 13º): confira com o contador.</li>
        </ul>
      </Secao>
    </div>
  );
}
