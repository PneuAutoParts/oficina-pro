// INT-002 — botão "Buscar dados" do CNPJ. No plano Completo consulta a Receita (consulta-cnpj); nos outros, mostra o cadeado.
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Loader2, Lock, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { usePlano } from "@/hooks/usePlano";
import { cnpjValido, consultarCnpj, type DadosCnpj } from "@/lib/documento";
import { onlyDigits } from "@/lib/masks";

export function BotaoBuscarCnpj({ cnpj, onDados }: { cnpj: string; onDados: (d: DadosCnpj) => void }) {
  const { plano } = usePlano();
  const [buscando, setBuscando] = useState(false);
  const pronto = onlyDigits(cnpj).length === 14 && cnpjValido(cnpj);
  if (plano && plano !== "completo") {
    return (
      <Button type="button" variant="outline" size="sm" asChild title="Consulta automática no plano Completo" data-testid="cnpj-bloqueado">
        <Link to="/configuracoes/assinatura" search={{ plano: "completo" }}><Lock className="mr-1 size-3.5 text-warning-strong" /> Buscar dados</Link>
      </Button>
    );
  }
  const buscar = async () => {
    setBuscando(true);
    const r = await consultarCnpj(cnpj);
    setBuscando(false);
    if (!r.ok) { toast.error(r.erro); return; }
    onDados(r.dados);
    if (r.dados.situacao && r.dados.situacao.toUpperCase() !== "ATIVA") toast.warning(`Atenção: CNPJ com situação ${r.dados.situacao} na Receita Federal.`);
    else toast.success("Dados da Receita Federal preenchidos. Confira antes de salvar.");
  };
  return (
    <Button type="button" variant="outline" size="sm" disabled={!pronto || buscando} onClick={() => void buscar()} data-testid="cnpj-buscar"
      title={pronto ? "Preencher com os dados da Receita Federal" : "Digite um CNPJ válido"}>
      {buscando ? <Loader2 className="mr-1 size-3.5 animate-spin" /> : <Search className="mr-1 size-3.5" />} Buscar dados
    </Button>
  );
}

/** junta os dados do CNPJ no formulário sem apagar o que já foi digitado (o nome é trocado só se estiver vazio) */
export function mesclarCnpj<T extends Record<string, unknown>>(atual: T, d: DadosCnpj, mascaraTel?: (v: string) => string, mascaraCep?: (v: string) => string): T {
  const vazio = (k: string) => !String(atual[k] ?? "").trim();
  const novo: Record<string, unknown> = { ...atual };
  const pos = (k: string, v: string | null | undefined) => { if (v && vazio(k)) novo[k] = v; };
  pos("nome", d.razao_social);
  pos("cep", d.cep ? (mascaraCep ? mascaraCep(d.cep) : d.cep) : null);
  pos("endereco", d.endereco); pos("numero", d.numero); pos("complemento", d.complemento);
  pos("bairro", d.bairro); pos("cidade", d.cidade); pos("uf", d.uf);
  pos("telefone", d.telefone ? (mascaraTel ? mascaraTel(d.telefone) : d.telefone) : null);
  pos("email", d.email);
  return novo as T;
}
