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
        <p><b>Resumo:</b> cada empresa cadastra a <b>própria equipe</b> e decide <b>se usa comissão</b> e <b>de quê</b> (serviço, peças, consultor). Em cada OS você busca e escolhe, se quiser, <b>quem fez</b> cada serviço, <b>quem vendeu</b> as peças e <b>quem atendeu</b>; nada vem pré-escolhido e pode ficar sem ninguém. Com a comissão ligada, ela é calculada quando a OS é <b>faturada</b>.</p>
        <p className="text-muted-foreground">Os exemplos usam 10% só por serviço e a equipe de teste (Lucas, João e Gabriel). Cada oficina define os próprios.</p>
      </CardContent></Card>

      <Secao n={1} titulo="Regras e equipe (uma vez só)" id="config">
        <p>Em <Link to="/configuracoes/comissoes" className="text-primary underline">Configurações → Comissões e equipe</Link> (só a gestão).</p>
        <FiguraManual src="/manual/com-01-regras-equipe.jpg" alt="Tela de comissão da empresa e cadastro da equipe" titulo="Comissão da empresa e equipe" itens={[
          "Usar comissão: liga ou desliga para a empresa inteira. Começa desligada. Desligada, nada é lançado, mas dá para continuar registrando quem executou cada serviço.",
          "Por serviço (mão de obra): ligue se paga o mecânico. Informe o % e se, quando ninguém for escolhido, vai para quem marcou o tempo.",
          "Por peças: ligue se paga quem vende. Escolha o % e se é sobre a venda ou só a margem (venda − custo).",
          "Consultor: ligue se paga quem atende. Escolha o % e se é sobre o total, a mão de obra ou as peças.",
          "Salve. Vale para as OS faturadas a partir daí; as já faturadas não mudam.",
          "Equipe da sua empresa: cadastre nome, função e, se a pessoa usa o sistema, o login (assim ela vê as próprias comissões).",
          "Na lista dá para mudar a função, ligar o login, dar um % diferente só para essa pessoa (vazio = usa o da empresa) e desativar quem saiu (o histórico fica).",
        ]} />
        <p className="text-muted-foreground">A chave "descontar o desconto da OS" abate o desconto proporcionalmente em cada item antes do cálculo.</p>
      </Secao>

      <Secao n={2} titulo="Na abertura da OS" id="nova">
        <p>Na <Link to="/os/nova" className="text-primary underline">Nova OS</Link>, quadro "Responsáveis". É opcional: tudo começa em "Ninguém".</p>
        <FiguraManual src="/manual/com-02-nova-os.jpg" alt="Quadro de responsáveis na Nova OS com a busca aberta" titulo="Escolher pela busca" itens={[
          "Consultor: toque em Buscar e escolha quem atendeu, ou deixe Ninguém.",
          "Mecânico(s): cada um escolhido aparece com um X para tirar; Adicionar inclui mais um. Eles entram em todos os serviços, com a mão de obra dividida igual.",
          "A busca mostra só a equipe da sua empresa; digite parte do nome. Quem já foi escolhido não aparece de novo.",
          "Peças vendidas por: quem vendeu as peças desta OS (opcional).",
        ]} />
        <p className="text-muted-foreground">Não precisa decidir tudo na entrada: dá para ajustar item a item na página da OS até ela ser faturada.</p>
      </Secao>

      <Secao n={3} titulo="Dividir entre mecânicos (item a item)" id="os">
        <p>Na página da OS, quadro <b>Responsáveis (comissão)</b>.</p>
        <FiguraManual src="/manual/com-03-responsaveis-os.jpg" alt="Responsáveis de cada serviço na OS com rateio e busca" titulo="Quem fez cada serviço e a divisão" itens={[
          "OS inteira: o consultor. Buscar para escolher; pode ficar sem ninguém.",
          "Cada serviço mostra quem executou.",
          "Com 2 pessoas, digite a parte de uma (ex.: 70) e a outra fica com o resto (30).",
          "O X tira a pessoa do serviço. Com 3 ou mais, divide igual (33,34% / 33,33% / 33,33%) e o centavo que sobra vai para a primeira.",
          "\"Dividir com\" abre a busca para incluir mais alguém naquele serviço.",
        ]} />
        <p>Exemplo do teste: troca de óleo dividida Lucas 70% / João 30%, alinhamento só do Gabriel.</p>
        <p className="text-muted-foreground">Depois que a OS é faturada (ou cancelada), os responsáveis ficam travados. Só a gestão e o atendimento escolhem responsáveis; o mecânico só vê.</p>
      </Secao>

      <Secao n={4} titulo="Quando a comissão entra" id="quando">
        <ul className="list-disc space-y-1 pl-5">
          <li>Só se a empresa estiver com <b>Usar comissão</b> ligado, e só dos tipos ligados.</li>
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
          <li><b>A comissão não apareceu.</b> Confira se "Usar comissão" e o tipo (serviço, peças ou consultor) estão ligados, se a OS foi faturada, se o item tem responsável e se o % não está 0.</li>
          <li><b>O mecânico não aparece na busca.</b> Ele precisa estar cadastrado e ativo na equipe da sua empresa (Configurações → Comissões e equipe).</li>
          <li><b>Não quero comissão, só registrar quem fez.</b> Deixe "Usar comissão" desligado e escolha os responsáveis normalmente.</li>
          <li><b>O sistema paga o funcionário?</b> Não: ele calcula e registra. Marcar como paga só controla o acerto. Comissão habitual entra na remuneração (DSR, férias, 13º): confira com o contador.</li>
        </ul>
      </Secao>
    </div>
  );
}
