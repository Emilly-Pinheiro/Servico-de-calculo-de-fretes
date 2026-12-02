import { describe, it, expect } from 'vitest';
import { ProvedorTransportadora } from '../src/dominio/transportadora';
import { TransportadoraResiliente } from '../src/resiliencia/transportadora-resiliente';

const requisicao = { cepOrigem: '63900000', cepDestino: '01000000', pesoKg: 2 };
const opcoes = {
  tempoLimiteMs: 200,
  maxTentativas: 1,
  falhasParaAbrir: 2,
  meioAbertoAposMs: 60000,
};

describe('TransportadoraResiliente', () => {
  it('repete a chamada e tem sucesso depois de uma falha', async () => {
    let chamadas = 0;
    const instavel: ProvedorTransportadora = {
      nome: 'Instavel',
      cotar: async () => {
        chamadas++;
        if (chamadas < 2) throw new Error('falha');
        return { transportadora: 'Instavel', precoBRL: 1, prazoDias: 1 };
      },
    };
    const resultado = await new TransportadoraResiliente(instavel, opcoes).cotar(requisicao);
    expect(resultado.transportadora).toBe('Instavel');
    expect(chamadas).toBe(2);
  });

  it('abre o circuito após falhas seguidas e para de chamar o provedor', async () => {
    let chamadas = 0;
    const foraDoAr: ProvedorTransportadora = {
      nome: 'ForaDoAr',
      cotar: async () => {
        chamadas++;
        throw new Error('fora do ar');
      },
    };
    const transportadora = new TransportadoraResiliente(foraDoAr, opcoes);

    await expect(transportadora.cotar(requisicao)).rejects.toThrow();
    await expect(transportadora.cotar(requisicao)).rejects.toThrow();
    expect(transportadora.estado()).toBe('Aberto');

    const chamadasAntes = chamadas;
    await expect(transportadora.cotar(requisicao)).rejects.toThrow();
    expect(chamadas).toBe(chamadasAntes); // com o circuito aberto, o provedor nem é chamado
  });

  it('passa para MeioAberto após o tempo de espera e fecha ao se recuperar', async () => {
    let deveFalhar = true;
    const recuperavel: ProvedorTransportadora = {
      nome: 'Recuperavel',
      cotar: async () => {
        if (deveFalhar) throw new Error('falha temporaria');
        return { transportadora: 'Recuperavel', precoBRL: 10, prazoDias: 2 };
      },
    };
    const transportadora = new TransportadoraResiliente(recuperavel, {
      tempoLimiteMs: 200,
      maxTentativas: 0,
      falhasParaAbrir: 2,
      meioAbertoAposMs: 50,
    });

    await expect(transportadora.cotar(requisicao)).rejects.toThrow();
    await expect(transportadora.cotar(requisicao)).rejects.toThrow();
    expect(transportadora.estado()).toBe('Aberto');

    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(transportadora.estado()).toBe('MeioAberto');

    deveFalhar = false;
    const resultado = await transportadora.cotar(requisicao);
    expect(resultado.transportadora).toBe('Recuperavel');
    expect(transportadora.estado()).toBe('Fechado');
  });
});
