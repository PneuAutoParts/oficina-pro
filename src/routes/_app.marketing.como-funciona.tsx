// FEAT-MKT-001 — manual da pesquisa de satisfação: fluxo, NPS, CES, notas por aspecto, taxa de resposta,
// tratamento das notas baixas, Google e boas práticas. Texto mantido igual ao do Notion (FEAT-MKT-001).
import { createFileRoute, Link } from "@tanstack/react-router";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_app/marketing/como-funciona")({ component: ManualPage });

/** figura do passo a passo: imagem da tela (dados pessoais borrados) + legenda numerada igual às marcações */
function Figura({ src, alt, titulo, itens, numerar = true }: { src: string; alt: string; titulo: string; itens: string[]; numerar?: boolean }) {
  return (
    <figure className="space-y-2 rounded-md border p-2" data-testid="manual-figura">
      <figcaption className="text-sm font-medium">{titulo}</figcaption>
      <a href={src} target="_blank" rel="noopener"><img src={src} alt={alt} loading="lazy" className="w-full rounded border" /></a>
      <ol className="space-y-1 text-sm">
        {itens.map((t, i) => (
          <li key={t} className="flex gap-2">
            {numerar && <span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-amber-500 text-[11px] font-bold text-black">{i + 1}</span>}
            <span>{t}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

const MENSAGENS_EXEMPLO = [
  { titulo: "Cliente novo · boas-vindas (1 mês)", faixa: "pessoa física, 30 a 89 dias sem voltar",
    texto: "Olá, Maria! Aqui é da Oficina. Obrigado por confiar no nosso trabalho com o seu Fiat Ducato. Além do que fizemos, cuidamos de freios, suspensão, motor, injeção e revisão completa. Quando precisar, é só chamar por aqui!" },
  { titulo: "Cliente novo · revisão (3 meses)", faixa: "pessoa física, 90 a 179 dias",
    texto: "Olá, Maria! Aqui é da Oficina. Já faz 95 dias da sua visita com o Fiat Ducato (ABC1D23). Que tal uma checagem rápida de freios, suspensão e óleo, sem compromisso? Responda aqui que a gente agenda no melhor horário para você." },
  { titulo: "Cliente novo · reconquista (6 meses)", faixa: "pessoa física, 180 dias ou mais",
    texto: "Olá, Maria! Aqui é da Oficina. Sentimos sua falta! Faz um tempo que não vemos o seu Fiat Ducato por aqui. Alinhamento, balanceamento e revisão a cada 6 meses evitam desgaste de pneus e suspensão. Vamos agendar?" },
  { titulo: "Cliente novo · empresas (frota)", faixa: "empresas, 30 dias ou mais",
    texto: "Olá, Transportes Silva! Aqui é da Oficina. Atendemos o Renault Master (ABC1D23) da sua empresa e queremos cuidar de toda a frota: manutenção preventiva programada, prioridade no atendimento e histórico por veículo. Posso enviar uma proposta?" },
];

function Secao({ n, titulo, children, id }: { n: number; titulo: string; children: React.ReactNode; id?: string | undefined }) {
  return (
    <Card id={id} className="scroll-mt-20">
      <CardHeader className="pb-2"><CardTitle className="text-base"><span className="mr-2 inline-flex size-6 items-center justify-center rounded-full bg-primary/15 text-sm text-primary">{n}</span>{titulo}</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm leading-relaxed">{children}</CardContent>
    </Card>
  );
}

function ManualPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-10" data-testid="manual">
      <MarketingNav />
      <PageHeader title="Como funciona o marketing" description="Manual da pesquisa de satisfação (NPS, CES, notas por aspecto), das ações de retorno de clientes e da análise de serviços que voltam." />

      <Secao n={1} titulo="O caminho da pesquisa">
        <ol className="list-decimal space-y-1 pl-5">
          <li>A OS é <b>concluída ou faturada</b> → a pesquisa entra sozinha em <Link to="/marketing/pesquisas" className="underline">Marketing &gt; Pesquisas</Link>, na aba “A enviar”. Também dá para pedir pela própria OS (“Pedir avaliação”).</li>
          <li>O atendente clica em <b>“Enviar no WhatsApp”</b>: abre a conversa do cliente com a mensagem pronta e o link. (Quando o WAHA estiver ligado, o envio passa a ser automático.)</li>
          <li>O cliente abre o link no celular, responde em menos de 1 minuto e vê os botões <b>“Avaliar no Google”</b> e <b>“Conhecer nosso site”</b>.</li>
          <li>As respostas viram as métricas em <Link to="/marketing/satisfacao" className="underline">Marketing &gt; Satisfação</Link>.</li>
          <li>Nota baixa abre um <b>tratamento</b> na aba “Notas baixas” para a equipe ligar e resolver.</li>
        </ol>
        <p className="text-muted-foreground">O link é único por OS, vale 30 dias e só pode ser respondido uma vez. O mesmo cliente não recebe outra pesquisa antes do intervalo configurado (padrão: 60 dias).</p>
      </Secao>

      <Secao n={2} titulo="NPS — Net Promoter Score (lealdade)">
        <p><b>Pergunta:</b> “De 0 a 10, quanto você recomendaria a oficina a um amigo?”</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="rounded-md border border-red-600/40 p-2"><p className="font-semibold text-red-500">0 a 6 · Detratores</p><p className="text-xs text-muted-foreground">Insatisfeitos. Podem falar mal e não voltar.</p></div>
          <div className="rounded-md border border-amber-500/40 p-2"><p className="font-semibold text-amber-500">7 a 8 · Neutros</p><p className="text-xs text-muted-foreground">Satisfeitos, mas trocam de oficina por preço ou prazo.</p></div>
          <div className="rounded-md border border-emerald-600/40 p-2"><p className="font-semibold text-emerald-500">9 a 10 · Promotores</p><p className="text-xs text-muted-foreground">Fiéis. Voltam e indicam.</p></div>
        </div>
        <p><b>Cálculo:</b> NPS = % de promotores − % de detratores. Os neutros contam no total, mas não somam nem subtraem. Vai de −100 a +100.</p>
        <p className="rounded-md bg-muted/50 p-2"><b>Exemplo:</b> 20 respostas = 12 promotores (60%), 5 neutros (25%) e 3 detratores (15%). NPS = 60 − 15 = <b>+45</b>.</p>
        <p><b>Como ler</b> (faixas usadas no mercado, como referência):</p>
        <ul className="list-disc pl-5">
          <li><b>75 a 100</b> — excelente</li>
          <li><b>50 a 74</b> — muito bom</li>
          <li><b>0 a 49</b> — razoável: há o que melhorar</li>
          <li><b>abaixo de 0</b> — crítico: há mais detratores que promotores</li>
        </ul>
        <p><b>O que fazer:</b> ligar para todo detrator (ver item 6); pedir indicação e avaliação no Google aos promotores; acompanhar a tendência mês a mês, mais do que um número isolado.</p>
      </Secao>

      <Secao n={3} titulo="CES — Customer Effort Score (facilidade)">
        <p><b>Pergunta:</b> “Foi fácil resolver o que você precisava com a gente?” — <b>1</b> Muito difícil · <b>2</b> Difícil · <b>3</b> Normal · <b>4</b> Fácil · <b>5</b> Muito fácil.</p>
        <p><b>O que mede:</b> o esforço do cliente — conseguir horário, entender o orçamento, aprovar, ser avisado, buscar o carro, pagar. Cliente que teve trabalho tende a não voltar, mesmo que o serviço tenha ficado bom.</p>
        <p><b>Cálculo:</b> média das notas (de 1 a 5) e o percentual de “fácil” (notas 4 e 5). Notas 1 e 2 contam como “difícil”.</p>
        <p className="rounded-md bg-muted/50 p-2"><b>Exemplo:</b> notas 5, 4, 4, 3, 5, 2 → média <b>3,8</b>; “fácil” = 4 de 6 = <b>67%</b>; 1 “difícil”.</p>
        <p><b>Como ler:</b> média <b>4 ou mais</b> é bom; abaixo de 3,5 indica atrito no processo. Olhe os comentários de quem deu 1 ou 2 — eles dizem onde travou.</p>
        <p><b>NPS × CES:</b> o NPS responde “o cliente gosta da oficina?”; o CES responde “foi fácil ser atendido?”. NPS alto com CES baixo = gostam do serviço, mas o processo cansa (ex.: demora para aprovar orçamento, falta de aviso).</p>
      </Secao>

      <Secao n={4} titulo="Notas por aspecto (1 a 5 estrelas)">
        <p>Atendimento, prazo, preço e qualidade do serviço — opcionais para o cliente. Mostram <b>onde</b> agir: o aspecto com a menor média é o primeiro a trabalhar.</p>
        <p>Exemplo: NPS caindo e “Prazo” com 3,1 enquanto os outros estão acima de 4 → o problema é prazo, não qualidade.</p>
      </Secao>

      <Secao n={5} titulo="Taxa de resposta e cliques no Google">
        <p><b>Taxa de resposta</b> = respondidas ÷ enviadas. Envie no mesmo dia ou no dia seguinte à entrega do veículo — depois disso a taxa cai. Uma referência comum para pesquisas por WhatsApp fica entre 20% e 40%.</p>
        <p><b>Cliques no Google</b> = quantos, depois de responder, tocaram em “Avaliar no Google”. Não dá para saber se publicaram de fato, mas mostra o interesse.</p>
        <p><b>Amostra:</b> com poucas respostas o número oscila muito. Considere o NPS confiável a partir de umas 30 respostas no período.</p>
      </Secao>

      <Secao n={6} titulo="Notas baixas: tratamento">
        <p>Toda resposta com <b>NPS de 0 a 6</b> ou <b>CES 1 ou 2</b> abre um tratamento em “Notas baixas”.</p>
        <ol className="list-decimal pl-5">
          <li>Ligar ou chamar no WhatsApp em até 24 horas (botão “Falar”).</li>
          <li>Ouvir, registrar o que foi feito e marcar <b>Contatado</b>.</li>
          <li>Depois de resolver (retorno, ajuste, explicação), marcar <b>Resolvido</b>.</li>
        </ol>
        <p>Cliente insatisfeito que é bem atendido depois costuma voltar — e muitas vezes vira promotor.</p>
      </Secao>

      <Secao n={7} titulo="Avaliação no Google — regra importante">
        <p>O Google <b>proíbe</b> pedir avaliação só a quem ficou satisfeito (“review gating”) e pode remover avaliações ou punir o perfil. Por isso o botão do Google aparece para <b>todos</b> que respondem, com qualquer nota.</p>
        <p>O link vem do Perfil da Empresa no Google: “Pedir avaliações” → copiar o link (g.page/r/…/review). Cadastre em <Link to="/configuracoes/marketing" className="underline">Configurações &gt; Marketing</Link>.</p>
        <p>Também não ofereça brinde ou desconto em troca de avaliação (regra do Google).</p>
      </Secao>

      <Secao n={8} titulo="Boas práticas">
        <ul className="list-disc space-y-1 pl-5">
          <li>Não peça a nota pessoalmente nem diga qual nota dar: isso distorce o resultado.</li>
          <li>Mensagem curta, com o nome do cliente e do veículo (já vem no modelo).</li>
          <li>Respeite quem pedir para não receber mensagens.</li>
          <li>Reveja as métricas todo mês com a equipe: o que melhorou, o que piorou, quais comentários se repetem.</li>
        </ul>
      </Secao>

      <Secao n={9} titulo="Retorno de clientes (Marketing > Retorno de clientes)">
        <p>Lista quem chamar agora para voltar à oficina. Cada empresa cria as suas <b>regras</b> (a gestão); o atendente envia.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><b>Revisão por serviço</b> — escolha um serviço do catálogo e o intervalo. Ex.: troca de óleo a cada 180 dias: aparecem os veículos cuja última troca foi há mais de 180 dias e que não voltaram para fazer de novo.</li>
          <li><b>Orçamento recusado</b> — itens recusados pelo cliente há mais de X dias, sem nenhuma OS do veículo depois (considera até 1 ano).</li>
          <li><b>Cliente inativo</b> — clientes sem nenhuma OS há mais de X dias.</li>
        </ul>
        <p><b>Como usar:</b> escolha a regra → “Enviar no WhatsApp” abre a conversa com a mensagem pronta (variáveis {"{nome}"}, {"{veiculo}"}, {"{placa}"}, {"{servico}"}, {"{grupo}"}, {"{km_rodados}"}, {"{km_estimado}"}, {"{dias}"}, {"{data}"}, {"{oficina}"}). “Descartar” tira da lista sem enviar. Quem foi chamado ou descartado só volta à lista depois do prazo “não chamar de novo por” da regra.</p>
        <p><b>Resultado:</b> para cada regra, quantos foram chamados, quantos <b>voltaram</b> (abriram uma OS em até 60 dias depois do envio, de qualquer serviço), a <b>taxa de retorno</b> e a <b>receita</b> da primeira OS depois do envio.</p>
        <p className="rounded-md bg-muted/50 p-2"><b>Exemplo:</b> 40 chamados na regra de troca de óleo, 9 voltaram → taxa de retorno de 22,5%; se essas 9 OS somaram R$ 5.400, a regra trouxe R$ 5.400 em 60 dias.</p>
        <p><b>Dicas:</b> mensagens curtas e com o nome do veículo; chame em lotes pequenos ao longo do dia; comece pelas regras com mais clientes; acompanhe a taxa de retorno de cada regra e ajuste o texto e o intervalo das que trazem pouco retorno.</p>
      </Secao>

      <Secao n={10} titulo="Serviços que voltam e grupos de serviço (Marketing > Serviços que voltam)" id="servicos-que-voltam">
        <p>Mostra, com o histórico da <b>sua</b> oficina, de quanto em quanto tempo os veículos voltam para repetir cada serviço, e quais regras de retorno vale criar.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><b>Grupos de serviço</b> — o catálogo costuma ter o mesmo serviço com vários nomes (alinhamento de utilitário, de passeio, de van…). Junte as variações num grupo com um nome só. A análise e as regras passam a contar o grupo inteiro. Um serviço do catálogo fica num grupo só.</li>
          <li><b>Sugestões de grupo</b> — o sistema junta nomes parecidos pela palavra principal. É só sugestão: revise e desmarque o que não é o mesmo serviço antes de criar.</li>
          <li><b>Ignorar</b> — tire da análise serviços genéricos (ex.: “serviços diversos”), que distorcem os números. Dá para voltar a considerar depois.</li>
        </ul>
        <p><b>O que cada linha mostra:</b> quantas vezes o serviço foi feito, em quantos veículos, a % de veículos que repetiram, o <b>intervalo típico</b> (mediana: metade volta antes, metade depois) e a faixa em que a maioria volta, quantas repetições foram observadas, o ticket médio e quantos veículos <b>já passaram do prazo</b> típico.</p>
        <p><b>Criar regra:</b> o botão abre a regra de retorno já preenchida com o grupo e o prazo sugerido. Se já existe regra e o prazo dela está muito diferente do que o histórico mostra, aparece o aviso com o botão <b>Ajustar</b>.</p>
        <p className="rounded-md bg-muted/50 p-2"><b>Exemplo:</b> troca de óleo — 41% dos veículos repetiram, volta típica em 112 dias (a maioria entre 69 e 171). Uma regra em 180 dias chama tarde: o aviso sugere ~110 dias.</p>
        <p><b>Lembrete por quilometragem:</b> cada veículo roda num ritmo (uma van de entrega pode rodar 5 vezes mais que um carro de passeio). Na regra por serviço, ligue “Lembrar pela quilometragem de cada veículo” e informe o intervalo em km (ex.: óleo a cada 10.000 km). O sistema calcula quanto cada veículo roda por mês com o km de entrada anotado nas OS anteriores e chama quando ele rodou o intervalo desde o serviço (km rodado = ritmo × dias). O prazo em dias vira o limite máximo e vale para quem não tem histórico de km. Km digitado errado é descartado (km que “volta” ou mais de 600 km por dia), e o ritmo usa as últimas OS, para acompanhar mudança de uso. Quanto mais OS com km anotado, melhor a estimativa.</p>
        <p className="rounded-md bg-muted/50 p-2"><b>Exemplo:</b> regra de óleo “10.000 km ou no máximo 180 dias”. Van que roda 4.500 km/mês entra na fila com ~70 dias; carro que roda 1.000 km/mês entra pelo limite de 180 dias.</p>
        <p><b>Cuidados:</b> o prazo só é sugerido com 30 repetições ou mais (selo “confiança alta”). Repetições com menos de 15 dias contam como retrabalho e ficam de fora, assim como OS canceladas, de garantia e de retorno. Com pouco histórico, serviços de ciclo longo (embreagem, correia) aparecem com prazo <b>menor</b> que o real: use o bom senso e a recomendação do fabricante. Empresa nova, sem histórico, usa as regras manuais.</p>
      </Secao>

      <Secao n={11} titulo="Painel, clientes novos e campanha de cliente novo" id="clientes-novos">
        <p>O marketing fica num lugar só. As abas no topo de cada tela levam ao <b>Painel</b>, a <b>Clientes novos</b>, a <b>Campanhas e retorno</b>, a <b>Serviços que voltam</b>, às <b>Pesquisas</b> e às <b>Avaliações</b>. Uma tela alimenta a outra: quem chega vira campanha, a campanha mede quem voltou, e a avaliação mostra como foi o atendimento.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li><b>Painel</b> — os números principais de cada área e os <b>próximos passos</b> (ex.: “crie a campanha de cliente novo”, “há avaliações negativas para tratar”, “cadastre o link do Google”).</li>
          <li><b>Clientes novos</b> — quem fez a primeira visita no ano ou no mês escolhido, quantos voltaram, a receita e quanto dela veio de quem voltou. Os cliques rápidos <b>1 a 3 meses, 3 a 6 meses e 6 meses+</b> mostram quem não voltou nessa faixa (por padrão, só quem veio uma vez). As faixas são as mesmas das campanhas, para o mesmo cliente não receber duas mensagens. Cada cliente mostra o primeiro serviço, o último contato das campanhas e a última nota NPS.</li>
          <li><b>WhatsApp e exportação</b> — envie um por vez pelo WhatsApp ou exporte a lista em CSV, para o Excel, com nome, celular no formato do WhatsApp e a <b>mensagem pronta</b> de cada cliente. Ao escolher uma campanha de cliente novo, a mensagem é a dela e os exportados podem ser registrados como enviados: assim o resultado aparece em Campanhas e retorno.</li>
          <li><b>Campanha “Cliente novo que não voltou”</b> — cliente que veio UMA vez (primeira visita nos últimos 12 meses) e não voltou há X dias. Tem o prazo inicial (“não voltou há”) e, opcional, o final (“até”), e pode ser só pessoa física ou só empresas (frota). O botão “Criar campanha com este filtro” já abre a campanha com a faixa e o público escolhidos.</li>
        </ul>
        <p className="rounded-md bg-muted/50 p-2"><b>Abordagem sugerida:</b> <b>1 mês</b> — boas-vindas, mostre tudo o que a oficina faz, sem oferta. <b>3 meses</b> — ofereça uma checagem rápida (freios, suspensão, óleo). <b>6 meses ou mais</b> — reconquista, “sentimos sua falta”, com um motivo concreto. <b>Empresas</b> — proposta de manutenção preventiva da frota.</p>
        <p><b>Atenção:</b> “cliente novo” é a primeira OS registrada no sistema. Quem já era cliente antes do início do histórico aparece como novo na primeira OS registrada.</p>
      </Secao>

      <Secao n={12} titulo="Passo a passo com imagens: cliente novo do início ao resultado" id="guia-clientes-novos">
        <p className="text-muted-foreground">As imagens são da tela real, com nomes, telefones e placas borrados. Os números em laranja indicam a ordem de uso.</p>
        <Figura src="/manual/mkt-01-painel.jpg" alt="Painel de marketing" titulo="1. Comece pelo Painel (Marketing > Painel)" itens={[
          "Abas: levam a qualquer tela de marketing (estão no topo de todas).",
          "Próximos passos: o que os números pedem agora. Clique para ir direto à tela que resolve.",
          "Clientes novos do ano: quantos chegaram, quantos voltaram e quantos vieram uma vez e sumiram.",
          "Campanhas: quantas estão ativas, quantos clientes há para chamar e o resultado dos últimos 90 dias.",
        ]} />
        <Figura src="/manual/mkt-02-clientes-novos.jpg" alt="Tela de clientes novos" titulo="2. Veja quem chegou e quem não voltou (Marketing > Clientes novos)" itens={[
          "Ano e mês: o número ao lado do mês é quantos clientes novos chegaram nele.",
          "Resumo: novos, quantos voltaram, a receita e quanto dela veio de quem voltou.",
          "Faixa de tempo sem voltar: 1 a 3 meses, 3 a 6 meses ou 6 meses+.",
          "Abordagem sugerida para a faixa escolhida.",
          "Campanha: ao escolher, a lista assume a faixa e o público dela e passa a usar a mensagem dela.",
          "Exportar: baixa o CSV para o Excel (nome, WhatsApp, mensagem pronta…). Com a chave “registrar” ligada, os exportados contam como enviados.",
          "Criar campanha com este filtro (gestão): abre uma campanha nova já com a faixa e o público.",
          "WhatsApp: abre a conversa com a mensagem pronta, um cliente por vez.",
        ]} />
        <Figura src="/manual/mkt-03-campanha.jpg" alt="Edição da campanha de cliente novo" titulo="3. Ajuste a campanha (Campanhas e retorno > lápis da campanha)" itens={[
          "Nome da campanha.",
          "Não voltou há (dias): início da faixa.",
          "Até (dias): fim da faixa. Deixe vazio na última (6 meses+).",
          "Público: todos, pessoa física ou empresas.",
          "Mensagem, com variáveis como {nome}, {veiculo}, {placa} e {dias}.",
          "Prévia: como a mensagem chega ao cliente.",
          "Salvar.",
        ]} />
        <Figura src="/manual/mkt-04-fila.jpg" alt="Fila de envio da campanha" titulo="4. Envie (Campanhas e retorno)" itens={[
          "Escolha a campanha. O número é quantos clientes há para chamar agora.",
          "Enviar no WhatsApp: abre a conversa com a mensagem pronta e registra o envio.",
          "Descartar: tira o cliente da lista sem enviar.",
        ]} />
        <Figura src="/manual/mkt-05-resultado.jpg" alt="Resultado das campanhas" titulo="5. Acompanhe o resultado (fim da tela Campanhas e retorno)" itens={[
          "Para cada campanha: enviados, quantos voltaram em até 60 dias, a taxa de retorno e a receita. Compare as mensagens e ajuste o texto das que trazem pouco retorno.",
        ]} numerar={false} />

        <p className="pt-2 font-medium">Mensagens de exemplo (já cadastradas como campanhas; edite à vontade)</p>
        <div className="space-y-2" data-testid="manual-mensagens">
          {MENSAGENS_EXEMPLO.map((m) => (
            <div key={m.titulo} className="rounded-md border p-2">
              <p className="text-xs font-medium">{m.titulo} <span className="font-normal text-muted-foreground">· {m.faixa}</span></p>
              <p className="mt-1 rounded bg-emerald-900/30 p-2 text-sm">{m.texto}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">Dicas: mensagens curtas, com o nome do cliente e do veículo; uma pergunta no fim (“Vamos agendar?”) aumenta as respostas; envie em lotes pequenos ao longo do dia; e respeite quem pedir para não receber mensagens.</p>
      </Secao>
    </div>
  );
}
