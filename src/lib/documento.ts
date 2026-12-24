// Validação de CPF e CNPJ pelos dígitos verificadores (CLI-01) e busca de endereço pelo CEP (ViaCEP).
import { onlyDigits } from "@/lib/masks";

export function cpfValido(valor: string): boolean {
  const d = onlyDigits(valor);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (base: string, pesoIni: number) => {
    const soma = base.split("").reduce((s, n, i) => s + Number(n) * (pesoIni - i), 0);
    const r = (soma * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(d.slice(0, 9), 10) === Number(d[9]) && dv(d.slice(0, 10), 11) === Number(d[10]);
}

export function cnpjValido(valor: string): boolean {
  const d = onlyDigits(valor);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const dv = (base: string) => {
    const pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    const soma = base.split("").reduce((s, n, i) => s + Number(n) * pesos[i]!, 0);
    const r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return dv(d.slice(0, 12)) === Number(d[12]) && dv(d.slice(0, 13)) === Number(d[13]);
}

/** documento vazio é aceito (é opcional na maioria das empresas); preenchido precisa ser válido */
export function documentoValido(valor: string, tipo: "fisica" | "juridica"): boolean {
  if (!onlyDigits(valor)) return true;
  return tipo === "juridica" ? cnpjValido(valor) : cpfValido(valor);
}

export interface EnderecoCep { endereco: string; bairro: string; cidade: string; uf: string }
/** endereço pelo CEP (ViaCEP, serviço público e gratuito); null se não achar ou se a rede falhar */
export async function buscarCep(cep: string): Promise<EnderecoCep | null> {
  const d = onlyDigits(cep);
  if (d.length !== 8) return null;
  try {
    const r = await fetch(`https://viacep.com.br/ws/${d}/json/`);
    if (!r.ok) return null;
    const j = (await r.json()) as { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
    if (j.erro) return null;
    return { endereco: j.logradouro ?? "", bairro: j.bairro ?? "", cidade: j.localidade ?? "", uf: j.uf ?? "" };
  } catch { return null; }
}
