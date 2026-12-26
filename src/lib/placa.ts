export const MODELOS_DIESEL_LEVE = [
  "sprinter","master","ducato","jumper","boxer","transit","hr","delivery","l200","hilux","ranger",
  "s10","amarok","triton","pajero","sw4","everest","mux","d-max","frontier","land cruiser","toro",
  "fiorino",
];

export const isPlacaValida = (placa: string) => {
  const value = placa.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z]{3}[0-9][A-Z][0-9]{2}$/.test(value) || /^[A-Z]{3}[0-9]{4}$/.test(value);
};

export const detectDieselLeve = (combustivel: string | null, modelo: string | null) => {
  if (!combustivel || !modelo) return false;
  if (!combustivel.toLowerCase().includes("diesel")) return false;
  const nome = modelo.toLowerCase();
  return MODELOS_DIESEL_LEVE.some((item) => nome.includes(item));
};

// Valores aceitos pelo banco — não inventar novos.
export const COMBUSTIVEIS = ["diesel", "gasolina", "flex", "etanol", "hibrido", "eletrico"] as const;
export const CATEGORIAS_VEICULO = [
  "passeio","furgao","van","caminhonete","picape","suv","utilitario","caminhao_leve","caminhao","micro_onibus","onibus","moto","outros",
] as const;

export const CATEGORIA_VEICULO_LABEL: Record<string, string> = {
  passeio: "Passeio", furgao: "Furgão", van: "Van", caminhonete: "Caminhonete",
  picape: "Picape", suv: "SUV", utilitario: "Utilitário", caminhao_leve: "Caminhão leve",
  caminhao: "Caminhão", micro_onibus: "Micro-ônibus", onibus: "Ônibus", moto: "Moto", outros: "Outros",
};

export function categoriaVeiculoLabel(c: string | null | undefined): string {
  if (!c) return "—";
  return CATEGORIA_VEICULO_LABEL[c] ?? titleCase(c.replace(/_/g, " "));
}

export const CATEGORIAS_SERVICO = [
  "motor","transmissao","freios","suspensao","eletrica","injecao","lubrificacao","arrefecimento","outros",
] as const;

export const COMPLEXIDADES = ["basico", "intermediario", "avancado", "especializado"] as const;

export const CATEGORIA_SERVICO_CLASS: Record<string, string> = {
  motor: "bg-blue-500/15 text-blue-400 border-blue-500/30",
  transmissao: "bg-purple-500/15 text-purple-400 border-purple-500/30",
  freios: "bg-danger-strong/15 text-danger border-danger-strong/30",
  suspensao: "bg-orange-500/15 text-orange-400 border-orange-500/30",
  eletrica: "bg-yellow-500/15 text-yellow-400 border-yellow-500/30",
  injecao: "bg-warning-strong/15 text-warning border-warning-strong/30",
  lubrificacao: "bg-green-500/15 text-green-400 border-green-500/30",
  arrefecimento: "bg-cyan-500/15 text-cyan-400 border-cyan-500/30",
  outros: "bg-secondary text-secondary-foreground border-transparent",
};

export const titleCase = (value: string) =>
  value.charAt(0).toUpperCase() + value.slice(1).replace(/_/g, " ");
