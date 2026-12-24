// FEAT-COM-001 — botão de busca para escolher pessoas da equipe DA EMPRESA (colaboradores cadastrados em
// Configurações → Comissões e equipe). Nada vem pré-escolhido: a pessoa é incluída só quando o usuário escolhe.
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "@/context/AuthContext";
import { FUNCOES, useColaboradores, type FuncaoColaborador } from "@/hooks/useComissoes";
import { podeAcessar } from "@/lib/permissoes";

const nomeFuncao = (f: FuncaoColaborador) => FUNCOES.find((x) => x.id === f)?.nome ?? f;

/** botão "Buscar" que abre a lista da equipe com busca; quem já está escolhido não aparece */
export function BuscarPessoa({ excluir = [], onEscolher, rotulo = "Buscar", testid, preferir, tamanho = "sm" }: {
  excluir?: string[] | undefined; onEscolher: (id: string) => void; rotulo?: string | undefined; testid?: string | undefined;
  /** funções que aparecem primeiro (ex.: mecânico para serviço) */ preferir?: FuncaoColaborador[] | undefined; tamanho?: "sm" | "xs" | undefined;
}) {
  const { role } = useAuth();
  const { ativos } = useColaboradores();
  const [aberto, setAberto] = useState(false);
  const lista = ativos.filter((c) => !excluir.includes(c.id))
    .sort((a, b) => (preferir?.includes(a.funcao) ? 0 : 1) - (preferir?.includes(b.funcao) ? 0 : 1) || a.nome.localeCompare(b.nome));
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className={tamanho === "xs" ? "h-7 px-2 text-xs" : ""} data-testid={testid}>
          <Search className="mr-1 size-3.5" /> {rotulo}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <Command>
          <CommandInput placeholder="Nome…" />
          <CommandList>
            <CommandEmpty>
              {ativos.length ? "Ninguém com esse nome." : "Nenhuma pessoa cadastrada na equipe."}
              {podeAcessar("/configuracoes/comissoes", role) && <div className="mt-1"><Link to="/configuracoes/comissoes" className="text-primary underline">Cadastrar na equipe</Link></div>}
            </CommandEmpty>
            <CommandGroup>
              {lista.map((c) => (
                <CommandItem key={c.id} value={`${c.nome} ${nomeFuncao(c.funcao)}`} onSelect={() => { onEscolher(c.id); setAberto(false); }} data-testid="bp-opcao">
                  <span className="flex-1">{c.nome}</span><span className="text-xs text-muted-foreground">{nomeFuncao(c.funcao)}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

/** lista de pessoas escolhidas (chips com X) + botão de busca; vazio = ninguém */
export function EscolherPessoas({ valor, onChange, multiplo = true, rotulo, testid, preferir }: {
  valor: string[]; onChange: (ids: string[]) => void; multiplo?: boolean; rotulo?: string | undefined; testid?: string | undefined; preferir?: FuncaoColaborador[] | undefined;
}) {
  const { lista } = useColaboradores();
  const nome = (id: string) => lista.find((c) => c.id === id)?.nome ?? "?";
  return (
    <div className="flex flex-wrap items-center gap-1.5" data-testid={testid}>
      {valor.map((id) => (
        <span key={id} className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-sm" data-testid="ep-pessoa">
          {nome(id)}
          <button type="button" aria-label={`Tirar ${nome(id)}`} onClick={() => onChange(valor.filter((x) => x !== id))}><X className="size-3.5 text-muted-foreground" /></button>
        </span>
      ))}
      {!valor.length && <span className="text-xs text-muted-foreground">Ninguém</span>}
      {(multiplo || !valor.length) && (
        <BuscarPessoa excluir={valor} preferir={preferir} rotulo={rotulo ?? (valor.length ? "Adicionar" : "Buscar")} testid={testid ? `${testid}-buscar` : undefined}
          onEscolher={(id) => onChange(multiplo ? [...valor, id] : [id])} />
      )}
    </div>
  );
}
