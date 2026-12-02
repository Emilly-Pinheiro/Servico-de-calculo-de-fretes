import {
  circuitBreaker,
  CircuitBreakerPolicy,
  CircuitState,
  ConsecutiveBreaker,
  ExponentialBackoff,
  handleAll,
  IPolicy,
  retry,
  timeout,
  TimeoutStrategy,
  wrap,
} from 'cockatiel';
import { Cotacao, ProvedorTransportadora, RequisicaoCotacao } from '../dominio/transportadora';

export interface OpcoesResiliencia {
  tempoLimiteMs: number; // tempo máximo de cada tentativa
  maxTentativas: number; // tentativas extras após a primeira falha
  falhasParaAbrir: number; // falhas seguidas para abrir o circuito
  meioAbertoAposMs: number; // tempo até testar de novo
}

const ESTADOS_DISJUNTOR: Record<CircuitState, string> = {
  [CircuitState.Closed]: 'Fechado',
  [CircuitState.Open]: 'Aberto',
  [CircuitState.HalfOpen]: 'MeioAberto',
  [CircuitState.Isolated]: 'Isolado',
};

export class TransportadoraResiliente implements ProvedorTransportadora {
  readonly nome: string;
  private readonly disjuntor: CircuitBreakerPolicy;
  private readonly politica: IPolicy;

  constructor(
    private readonly interna: ProvedorTransportadora,
    opcoes: OpcoesResiliencia,
  ) {
    this.nome = interna.nome;
    this.disjuntor = circuitBreaker(handleAll, {
      halfOpenAfter: opcoes.meioAbertoAposMs,
      breaker: new ConsecutiveBreaker(opcoes.falhasParaAbrir),
    });
    const politicaRetentativa = retry(handleAll, {
      maxAttempts: opcoes.maxTentativas,
      backoff: new ExponentialBackoff({ initialDelay: 100 }),
    });
    const politicaTempoLimite = timeout(opcoes.tempoLimiteMs, TimeoutStrategy.Aggressive);
    // ordem: da camada mais externa para a mais interna
    this.politica = wrap(this.disjuntor, politicaRetentativa, politicaTempoLimite);
  }

  cotar(requisicao: RequisicaoCotacao): Promise<Cotacao> {
    return this.politica.execute(() => this.interna.cotar(requisicao));
  }

  estado(): string {
    return ESTADOS_DISJUNTOR[this.disjuntor.state]; // 'Fechado', 'Aberto' ou 'MeioAberto'
  }
}
