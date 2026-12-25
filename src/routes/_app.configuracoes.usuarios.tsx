// CFG-HUB-002 — Configurações → Usuários e permissões (antes ficava no topo da tela Equipe).
import { createFileRoute } from "@tanstack/react-router";
import { UsuariosCard } from "@/components/configuracoes/UsuariosCard";
import { MecanicoAcessoCard } from "@/components/configuracoes/MecanicoAcessoCard";
import { PageHeader } from "@/components/shared/PageHeader";

export const Route = createFileRoute("/_app/configuracoes/usuarios")({
  head: () => ({ meta: [{ title: "Usuários e permissões | OficinaCalc Pro" }] }),
  component: () => (
    <div className="space-y-6">
      <PageHeader title="Usuários e permissões" description="Quem acessa o sistema e com qual perfil. Criar acesso, mudar o perfil, ativar/desativar e gerar senha temporária."
        breadcrumbs={[{ label: "Configurações" }, { label: "Usuários e permissões" }]} />
      <UsuariosCard />
      <MecanicoAcessoCard />
    </div>
  ),
});
