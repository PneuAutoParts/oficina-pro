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

export const COMBUSTIVEIS = ["gasolina", "etanol", "flex", "diesel", "gnv", "eletrico", "hibrido"];
export const CATEGORIAS_VEICULO = [
  "passeio","suv","picape","van","utilitario","caminhao","onibus","moto","outros",
];
