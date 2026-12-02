import { Cotacao, ProvedorTransportadora, RequisicaoCotacao } from './transportadora';

export interface ResultadoCotacao {
  cotacoes: Cotacao[];
  degradado: boolean;
  transportadorasComFalha: string[];
}

export class ServicoCotacao {
  constructor(private readonly transportadoras: ProvedorTransportadora[]) {}

  listarTransportadoras(): string[] {
    return this.transportadoras.map((t) => t.nome);
  }

  saude() {
    return this.transportadoras.map((t) => ({
      nome: t.nome,
      estado: t.estado?.() ?? 'ok',
    }));
  }

  async cotar(requisicao: RequisicaoCotacao): Promise<ResultadoCotacao> {
    const resultados = await Promise.allSettled(
      this.transportadoras.map((t) => t.cotar(requisicao)),
    );
    const cotacoes: Cotacao[] = [];
    const transportadorasComFalha: string[] = [];

    resultados.forEach((resultado, i) => {
      if (resultado.status === 'fulfilled') cotacoes.push(resultado.value);
      else transportadorasComFalha.push(this.transportadoras[i].nome);
    });

    cotacoes.sort((a, b) => a.precoBRL - b.precoBRL);
    return {
      cotacoes,
      degradado: transportadorasComFalha.length > 0,
      transportadorasComFalha,
    };
  }
}
