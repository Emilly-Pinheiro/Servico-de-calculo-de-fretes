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
  private readonly meioAbertoAposMs: number;
  private abertoEm: number | null = null;

  constructor(
    private readonly interna: ProvedorTransportadora,
    opcoes: OpcoesResiliencia,
  ) {
    this.nome = interna.nome;
    this.meioAbertoAposMs = opcoes.meioAbertoAposMs;
    this.disjuntor = circuitBreaker(handleAll, {
      halfOpenAfter: opcoes.meioAbertoAposMs,
      breaker: new ConsecutiveBreaker(opcoes.falhasParaAbrir),
    });
    this.disjuntor.onBreak(() => {
      this.abertoEm = Date.now();
    });
    this.disjuntor.onReset(() => {
      this.abertoEm = null;
    });
    this.disjuntor.onStateChange((novoEstado) => {
      const horario = new Date().toLocaleTimeString('pt-BR', { hour12: false });
      console.log(`[${horario}] [CircuitBreaker] ${this.nome}: ${ESTADOS_DISJUNTOR[novoEstado]}`);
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
    if (
      this.disjuntor.state === CircuitState.Open &&
      this.abertoEm !== null &&
      Date.now() - this.abertoEm >= this.meioAbertoAposMs
    ) {
      return 'MeioAberto';
    }
    return ESTADOS_DISJUNTOR[this.disjuntor.state]; // 'Fechado', 'Aberto' ou 'MeioAberto'
  }
}
