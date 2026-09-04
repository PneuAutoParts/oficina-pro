const DIESEL_LEVE_MODELOS = [
  'sprinter',
  'master',
  'ducato',
  'jumper',
  'boxer',
  'transit',
  'hr',
  'delivery',
  'accelo',
  'worker',
  'l200',
  'hilux',
  'ranger',
  's10',
  'amarok',
  'triton',
  'pajero',
  'sw4',
  'everest',
  'mux',
  'd-max',
  'frontier',
  'land cruiser',
  'toro',
  'oro ch',
  'saveiro cross',
]

export function detectarDieselLeve(combustivel: string, modelo: string) {
  const modeloNormalizado = modelo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

  return combustivel === 'diesel' && DIESEL_LEVE_MODELOS.some((item) => modeloNormalizado.includes(item))
}

export function tipoVeiculoLabel(isDieselLeve: boolean) {
  return isDieselLeve ? 'Diesel leve' : 'Linha leve'
}
