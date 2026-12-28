// FEAT-CRM-002 — CRM > Manual do WhatsApp: qual conexão escolher, passo a passo da conexão com a API oficial da Meta
// (e resumo do WAHA), uso no dia a dia (conversas, janela de 24 h, modelos, campanhas), custos/regras e problemas comuns.
import { createFileRoute, Link } from "@tanstack/react-router";
import { FiguraManual } from "@/components/shared/FiguraManual";
import { PageHeader } from "@/components/shared/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_app/crm/manual")({ component: ManualWhatsappPage });

function Secao({ n, titulo, children, id }: { n: number; titulo: string; children: React.ReactNode; id?: string | undefined }) {
  return (
    <Card id={id} className="scroll-mt-20">
      <CardHeader className="pb-2"><CardTitle className="text-base"><span className="mr-2 inline-flex size-6 items-center justify-center rounded-full bg-primary/15 text-sm text-primary">{n}</span>{titulo}</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm leading-relaxed">{children}</CardContent>
    </Card>
  );
}
const Passo = ({ n, children }: { n: number; children: React.ReactNode }) => (
  <li className="flex gap-2"><span className="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">{n}</span><div className="space-y-1">{children}</div></li>
);
const C = ({ children }: { children: React.ReactNode }) => <code className="rounded bg-muted px-1 text-xs">{children}</code>;

const INDICE = [
  ["escolher", "Qual conexão escolher"], ["antes", "Antes de começar"], ["meta", "Conectar a API oficial da Meta"], ["modelos", "Modelos de mensagem"],
  ["uso", "Uso no dia a dia"], ["custos", "Custos, limites e regras da Meta"], ["problemas", "Problemas comuns"], ["waha", "Conectar pelo WAHA"], ["seguranca", "Segurança e privacidade"],
] as const;

function ManualWhatsappPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-10" data-testid="manual-whatsapp">
      <PageHeader title="Manual do WhatsApp: uso e conexão" description="Como conectar o WhatsApp da oficina (API oficial da Meta ou WAHA), atender pelo sistema e enviar campanhas." />

      <Card><CardContent className="flex flex-wrap gap-2 p-3 text-sm">
        {INDICE.map(([id, t], i) => <a key={id} href={`#${id}`} className="rounded-full border px-2.5 py-0.5 text-xs hover:bg-muted">{i + 1}. {t}</a>)}
      </CardContent></Card>

      <Secao n={1} titulo="Qual conexão escolher" id="escolher">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="border-b text-left text-muted-foreground"><th className="py-1 pr-2"></th><th className="py-1 pr-2">API oficial da Meta (recomendada)</th><th className="py-1">WAHA (auto-hospedado)</th></tr></thead>
            <tbody className="[&_td]:py-1.5 [&_td]:pr-2 [&_td]:align-top [&_tr]:border-b [&_tr]:border-border/50">
              <tr><td className="font-medium">Risco de bloqueio</td><td>Baixo: é o caminho oficial.</td><td>Maior: o WhatsApp pode restringir números que usam ferramenta não oficial, principalmente em envios em massa.</td></tr>
              <tr><td className="font-medium">Custo</td><td>Sem mensalidade da Meta; os <b>modelos</b> (campanhas e avisos) são cobrados por mensagem. Responder o cliente dentro de 24 h não é cobrado.</td><td>Sem cobrança por mensagem; precisa de um servidor (VPS) e de manutenção.</td></tr>
              <tr><td className="font-medium">Responder pelo sistema</td><td>Sim (texto livre em até 24 h; depois, modelo aprovado).</td><td>Pelo celular (o sistema mostra as conversas).</td></tr>
              <tr><td className="font-medium">Campanhas</td><td>Envio direto pelo sistema, com modelo aprovado.</td><td>Um por vez, abrindo o WhatsApp.</td></tr>
              <tr><td className="font-medium">Status de entrega</td><td>Enviada, entregue, lida e “não entregue” com o motivo.</td><td>Enviada, entregue e lida.</td></tr>
              <tr><td className="font-medium">Anúncios (Click-to-WhatsApp)</td><td>Identificados com título, link e id do anúncio.</td><td>Quando o celular repassa o contexto do anúncio.</td></tr>
              <tr><td className="font-medium">Número</td><td>Número dedicado à API (ou, quando a Meta permitir na sua conta, o mesmo do app WhatsApp Business).</td><td>O número do celular conectado por QR code.</td></tr>
            </tbody>
          </table>
        </div>
        <p>A escolha fica em <Link to="/configuracoes/whatsapp" className="underline">Configurações &gt; WhatsApp</Link>. Cada empresa escolhe a sua, e dá para trocar depois. As conversas e o histórico continuam no sistema.</p>
      </Secao>

      <Secao n={2} titulo="Antes de começar (API oficial)" id="antes">
        <ul className="list-disc space-y-1 pl-5">
          <li>Uma conta no <b>Gerenciador de Negócios da Meta</b> (business.facebook.com) em nome da empresa, de preferência com a <b>empresa verificada</b> (CNPJ e documentos). Sem a verificação, os limites de envio são menores.</li>
          <li>Um <b>número de telefone</b> para a API, que receba SMS ou ligação para o código de confirmação. Se o número já é usado no app WhatsApp, veja na sua conta da Meta se dá para migrar ou usar os dois juntos (coexistência), ou use um número novo.</li>
          <li>Acesso de <b>administrador</b> no Gerenciador de Negócios e no sistema (super admin ou gerencial).</li>
          <li>Uma forma de pagamento cadastrada na conta do WhatsApp Business, para os modelos cobrados.</li>
        </ul>
      </Secao>

      <Secao n={3} titulo="Conectar a API oficial da Meta, passo a passo" id="meta">
        <FiguraManual src="/manual/wa-01-conexao.jpg" alt="Escolha da conexão no sistema" titulo="No sistema: Configurações > WhatsApp > API oficial da Meta" itens={[
          "Escolha “API oficial da Meta”.",
          "Status da conexão e o botão “Testar conexão”.",
          "IDs do número e da conta (passo 2 abaixo).",
          "Token permanente (passo 3).",
          "Webhook: URL, token de verificação e chave secreta do aplicativo (passo 5).",
        ]} />
        <ol className="space-y-3">
          <Passo n={1}><p><b>Crie o aplicativo.</b> Em developers.facebook.com, abra Meus apps &gt; Criar app, escolha o tipo para empresas e ligue-o ao portfólio (Gerenciador de Negócios) da oficina.</p></Passo>
          <Passo n={2}><p><b>Adicione o WhatsApp ao app.</b> Em Adicionar produtos, escolha WhatsApp e abra <b>Configuração da API</b>. Adicione o número de produção, confirme pelo código e defina o nome de exibição (a Meta aprova o nome). Anote:</p>
            <ul className="list-disc pl-5"><li><b>ID do número de telefone</b> (Phone number ID);</li><li><b>ID da conta do WhatsApp Business</b> (WhatsApp Business Account ID).</li></ul>
            <p>No sistema, cole os dois e clique em <b>Salvar IDs</b>.</p></Passo>
          <Passo n={3}><p><b>Gere o token permanente.</b> Em business.facebook.com, abra Configurações do negócio &gt; Usuários &gt; <b>Usuários do sistema</b> e adicione um usuário administrador. Em “Atribuir ativos”, dê acesso ao app (controle total) e à conta do WhatsApp. Clique em <b>Gerar token</b>, escolha o app, a validade <b>“Nunca”</b> e as permissões <C>whatsapp_business_messaging</C> e <C>whatsapp_business_management</C>. Copie o token (começa com “EAA…”).</p>
            <p className="text-xs text-muted-foreground">Não use o token temporário da tela de Configuração da API: ele vence em 24 h.</p>
            <p>No sistema, cole o token em “Token de acesso permanente” e clique em <b>Guardar</b>.</p></Passo>
          <Passo n={4}><p><b>Teste.</b> Clique em <b>Testar conexão</b>. Deve aparecer “Conectado”, com o nome verificado, o número e a qualidade (verde, amarela ou vermelha). Se der erro, veja a seção Problemas comuns.</p></Passo>
          <Passo n={5}><p><b>Ligue o webhook</b>, que é por onde a Meta avisa o sistema de cada mensagem e de cada status.</p>
            <ul className="list-disc pl-5">
              <li>No sistema, clique em <b>Gerar token de verificação</b> e copie o token. Ele só aparece nessa hora.</li>
              <li>No painel do app, abra Configurações do app &gt; Básico &gt; <b>Chave secreta do aplicativo</b>, clique em “Mostrar”, copie e cole no sistema em <b>Chave secreta do aplicativo (App Secret)</b>.</li>
              <li>No painel do app, abra WhatsApp &gt; <b>Configuração</b> &gt; Webhook &gt; Editar. Cole a <b>URL de retorno</b> copiada do sistema e o <b>token de verificação</b>, e clique em <b>Verificar e salvar</b>. O sistema passa a mostrar “Webhook verificado: sim”.</li>
              <li>Ainda no Webhook, em Campos, <b>assine o campo “messages”</b>.</li>
            </ul></Passo>
          <Passo n={6}><p><b>Confira.</b> De outro celular, mande uma mensagem para o número da oficina. Ela aparece em <Link to="/crm/conversas" className="underline">CRM &gt; Conversas</Link> em poucos segundos, já com a origem do contato.</p></Passo>
        </ol>
      </Secao>

      <Secao n={4} titulo="Modelos de mensagem (para campanhas e avisos)" id="modelos">
        <p>Quando o cliente <b>não</b> falou com a oficina nas últimas 24 horas, a Meta só deixa enviar <b>modelos aprovados</b>. É o caso das campanhas de retorno e de cliente novo.</p>
        <ol className="space-y-2">
          <Passo n={1}><p>Abra o Gerenciador do WhatsApp (business.facebook.com &gt; WhatsApp &gt; Modelos de mensagem) e clique em <b>Criar modelo</b>. Escolha a categoria <b>Marketing</b> para campanhas ou <b>Utilidade</b> para avisos de serviço (OS pronta, orçamento), o idioma <b>Português (BR)</b> e um nome em minúsculas, como <C>revisao_3_meses</C>.</p></Passo>
          <Passo n={2}><p>Escreva o texto com variáveis numeradas. Exemplo:</p>
            <p className="rounded bg-emerald-900/30 p-2">Olá, {"{{1}}"}! Aqui é da Oficina. Já faz {"{{2}}"} dias da sua visita com o {"{{3}}"}. Que tal uma checagem rápida de freios, suspensão e óleo, sem compromisso?</p>
            <p>Mande para aprovação. Costuma levar de minutos a algumas horas.</p></Passo>
          <Passo n={3}><p>Depois de aprovado, o modelo aparece em Configurações &gt; WhatsApp &gt; Modelos. Em <Link to="/marketing/retorno" className="underline">Marketing &gt; Campanhas e retorno</Link>, edite a campanha e, em “Envio pela API oficial”, escolha o modelo e o que entra em cada variável. No exemplo: {"{{1}}"} = {"{nome}"}, {"{{2}}"} = {"{dias}"} e {"{{3}}"} = {"{veiculo}"}. Pronto: o botão da fila passa a ser <b>“Enviar pela API oficial”</b>.</p></Passo>
        </ol>
        <p className="text-xs text-muted-foreground">Dicas para aprovar: texto claro e sem promessa exagerada, sem pedir dados sensíveis, e a variável nunca no começo nem no fim da frase. Modelo de marketing precisa deixar claro quem está falando.</p>
      </Secao>

      <Secao n={5} titulo="Uso no dia a dia" id="uso">
        <FiguraManual src="/manual/wa-02-conversas.jpg" alt="Conversas com resposta pelo sistema" titulo="Marketing > Conversas do WhatsApp" itens={[
          "Lista de conversas em tempo real: as novas sobem para o topo, com o número de não lidas.",
          "Origem do contato: link rastreável, anúncio, cliente da base… identificada sozinha e ajustável.",
          "Mensagens com o status: ✓ enviada, ✓✓ entregue, ✓✓ azul lida e “não entregue” com o motivo.",
          "Resposta pelo sistema: texto livre dentro de 24 h; fora disso, escolha um modelo aprovado.",
        ]} />
        <ul className="list-disc space-y-1 pl-5">
          <li><b>Conversas:</b> quem atende (gestão e atendente) vê tudo em tempo real. Ao abrir a conversa, as não lidas são zeradas.</li>
          <li><b>Janela de 24 horas:</b> cada mensagem do cliente abre 24 h para respostas livres, sem cobrança. Depois, só modelo aprovado.</li>
          <li><b>Origem dos contatos:</b> em <Link to="/crm/origens" className="underline">CRM &gt; Origem dos contatos</Link>, crie links rastreáveis (Instagram, Google, panfleto…) e veja quantos contatos cada canal trouxe e quantos viraram cliente. Mensagens vindas de anúncio Click-to-WhatsApp são marcadas como “Anúncio”, com o nome do anúncio.</li>
          <li><b>Campanhas:</b> em Marketing &gt; Campanhas e retorno e em Clientes novos, a campanha ligada a um modelo envia direto pela API e registra o envio. O resultado (quem voltou em 60 dias e quanto gastou) aparece no mesmo lugar.</li>
          <li><b>Sem modelo ou com o WAHA:</b> o botão abre o WhatsApp com a mensagem pronta, um cliente por vez.</li>
        </ul>
      </Secao>

      <Secao n={6} titulo="Custos, limites e regras da Meta" id="custos">
        <ul className="list-disc space-y-1 pl-5">
          <li><b>Cobrança:</b> a Meta cobra os <b>modelos</b> enviados (marketing, utilidade, autenticação), por mensagem entregue, com preço por país e categoria. Responder o cliente dentro da janela de 24 h não é cobrado. Os valores mudam; consulte a tabela de preços atual da Meta para o Brasil antes de grandes campanhas.</li>
          <li><b>Limite de envio:</b> o número começa com um limite diário de clientes alcançados por modelos, que sobe conforme a qualidade e o volume. O nível aparece no status da conexão.</li>
          <li><b>Qualidade do número:</b> verde, amarela ou vermelha, conforme bloqueios e denúncias dos clientes. Com qualidade baixa, a Meta reduz o limite ou pausa modelos. Mensagem relevante, para quem conhece a oficina, mantém o verde.</li>
          <li><b>Consentimento:</b> envie modelos só para quem aceitou receber mensagens da oficina (ex.: ao abrir a OS) e retire da lista quem pedir para sair.</li>
        </ul>
      </Secao>

      <Secao n={7} titulo="Problemas comuns" id="problemas">
        <div className="space-y-2">
          {[
            ["“Testar conexão” mostra erro 190 (token inválido ou expirado)", "Gere um token permanente pelo Usuário do sistema (validade “Nunca”) e cole de novo. O token temporário vence em 24 h."],
            ["Erro 100 / objeto não existe", "O ID do número está errado ou o token não tem acesso à conta do WhatsApp. Confira o ID em Configuração da API e, no Usuário do sistema, atribua o ativo da conta do WhatsApp."],
            ["A Meta não verifica o webhook", "A URL precisa ser colada inteira (com o ?f=…) e o token de verificação tem de ser o último gerado no sistema. Gere um novo e cole de novo."],
            ["As mensagens não aparecem nas Conversas", "Confira se o campo “messages” está assinado no Webhook e se a chave secreta do aplicativo no sistema é a do mesmo app. Com a chave errada, o sistema recusa os avisos como “assinatura inválida”."],
            ["“Fora da janela de 24 horas”", "O cliente não falou com a oficina no último dia: envie um modelo aprovado. Quando ele responder, a janela abre de novo."],
            ["Mensagem “não entregue” (131047, 131026…)", "131047: fora das 24 h sem modelo. 131026: o número não tem WhatsApp ou não pode receber. O motivo aparece embaixo da mensagem."],
            ["Modelo rejeitado ou “modelo não existe” (132001)", "Ajuste o texto conforme o motivo da Meta e mande de novo. Na campanha, confira se o nome e o idioma do modelo escolhido são os aprovados."],
          ].map(([p, r]) => (
            <div key={p} className="rounded-md border p-2"><p className="font-medium">{p}</p><p className="text-muted-foreground">{r}</p></div>
          ))}
        </div>
      </Secao>

      <Secao n={8} titulo="Conectar pelo WAHA (alternativa auto-hospedada)" id="waha">
        <ol className="space-y-2">
          <Passo n={1}><p>Instale o WAHA num servidor (VPS) com HTTPS, chave da API (<C>WAHA_API_KEY</C>) e senha no painel.</p></Passo>
          <Passo n={2}><p>No sistema, em Configurações &gt; WhatsApp, escolha <b>WAHA</b>, informe o endereço, a sessão e o número, e clique em <b>Gerar chave de assinatura</b>.</p></Passo>
          <Passo n={3}><p>Copie as 3 linhas mostradas (URL do webhook, eventos e chave HMAC) para a configuração do WAHA e conecte o celular pelo QR code no painel do WAHA.</p></Passo>
        </ol>
        <p className="text-xs text-muted-foreground">Com o WAHA, as conversas chegam ao sistema, mas a resposta é dada pelo celular ou pelo botão que abre o WhatsApp.</p>
      </Secao>

      <Secao n={9} titulo="Segurança e privacidade" id="seguranca">
        <ul className="list-disc space-y-1 pl-5">
          <li>O token, a chave secreta e o token de verificação ficam no <b>cofre do banco</b>. A tela grava, mas nunca mostra de volta, e só o servidor usa.</li>
          <li>Cada aviso da Meta é conferido pela assinatura. Aviso falso é recusado.</li>
          <li>Só a gestão e os atendentes da filial veem as conversas; mecânico e financeiro não. Só a gerência troca a conexão e as chaves.</li>
          <li>As conversas têm dados pessoais (LGPD): use-as só para atender e para ofertas da oficina, e atenda pedidos de exclusão.</li>
        </ul>
      </Secao>
    </div>
  );
}
