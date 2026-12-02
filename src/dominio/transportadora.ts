export interface RequisicaoCotacao {
  cepOrigem: string;
  cepDestino: string;
  pesoKg: number;
}

export interface Cotacao {
  transportadora: string;
  precoBRL: number;
  prazoDias: number;
}

export interface ProvedorTransportadora {
  readonly nome: string;
  cotar(requisicao: RequisicaoCotacao): Promise<Cotacao>;
  estado?(): string;
}
