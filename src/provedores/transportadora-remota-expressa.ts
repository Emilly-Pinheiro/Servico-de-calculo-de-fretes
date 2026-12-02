import { Cotacao, ProvedorTransportadora, RequisicaoCotacao } from '../dominio/transportadora';

export interface OpcoesRemotas {
  taxaFalha: number; // 0 a 1: chance de falhar
  latenciaMs: number; // atraso simulado da rede
}

export class TransportadoraRemotaExpressa implements ProvedorTransportadora {
  readonly nome = 'TransportadoraRemotaExpressa';

  constructor(private readonly opcoes: OpcoesRemotas) {}

  async cotar(requisicao: RequisicaoCotacao): Promise<Cotacao> {
    await new Promise((resolve) => setTimeout(resolve, this.opcoes.latenciaMs));
    if (Math.random() < this.opcoes.taxaFalha) {
      throw new Error('TransportadoraRemotaExpressa indisponível');
    }
    const diferencaRegiao = Math.abs(
      Number(requisicao.cepOrigem[0]) - Number(requisicao.cepDestino[0]),
    );
    const preco = 15 + requisicao.pesoKg * 3 + diferencaRegiao * 5;
    return {
      transportadora: this.nome,
      precoBRL: Math.round(preco * 100) / 100,
      prazoDias: 1 + Math.ceil(diferencaRegiao / 2),
    };
  }
}
