import { Cotacao, ProvedorTransportadora, RequisicaoCotacao } from '../dominio/transportadora';

export class TransportadoraLocal implements ProvedorTransportadora {
  readonly nome = 'TransportadoraLocal';

  async cotar(requisicao: RequisicaoCotacao): Promise<Cotacao> {
    const diferencaRegiao = Math.abs(
      Number(requisicao.cepOrigem[0]) - Number(requisicao.cepDestino[0]),
    );
    const preco = 10 + requisicao.pesoKg * 2.5 + diferencaRegiao * 4;
    return {
      transportadora: this.nome,
      precoBRL: Math.round(preco * 100) / 100,
      prazoDias: 3 + diferencaRegiao,
    };
  }
}
