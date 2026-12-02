import { construirAplicacao } from '../../src/app';
import { Cotacao, ProvedorTransportadora } from '../../src/dominio/transportadora';
import { TransportadoraLocal } from '../../src/provedores/transportadora-local';

class TransportadoraRetiradaNaLoja implements ProvedorTransportadora {
  readonly nome = 'RetiradaNaLoja';

  async cotar(): Promise<Cotacao> {
    return {
      transportadora: this.nome,
      precoBRL: 0,
      prazoDias: 1,
    };
  }
}

async function iniciar() {
  const app = await construirAplicacao([
    new TransportadoraLocal(),
    new TransportadoraRetiradaNaLoja(),
  ]);

  await app.listen({ port: 3001 });
  console.log('Serviço customizado em http://localhost:3001/docs');
}

iniciar();