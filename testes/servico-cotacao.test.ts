import { describe, it, expect } from 'vitest';
import { ProvedorTransportadora } from '../src/dominio/transportadora';
import { ServicoCotacao } from '../src/dominio/servico-cotacao';
import { TransportadoraLocal } from '../src/provedores/transportadora-local';

const quebrada: ProvedorTransportadora = {
  nome: 'Quebrada',
  cotar: async () => {
    throw new Error('falha');
  },
};

const requisicao = {
  cepOrigem: '63900000',
  cepDestino: '01000000',
  pesoKg: 2,
};

describe('ServicoCotacao', () => {
  it('calcula o preço e o prazo da transportadora local', async () => {
    const resultado = await new ServicoCotacao([new TransportadoraLocal()]).cotar(requisicao);

    expect(resultado.cotacoes[0].precoBRL).toBe(39);
    expect(resultado.cotacoes[0].prazoDias).toBe(9);
    expect(resultado.degradado).toBe(false);
  });

  it('marca degradado quando uma transportadora falha', async () => {
    const resultado = await new ServicoCotacao([
      new TransportadoraLocal(),
      quebrada,
    ]).cotar(requisicao);

    expect(resultado.degradado).toBe(true);
    expect(resultado.transportadorasComFalha).toEqual(['Quebrada']);
    expect(resultado.cotacoes).toHaveLength(1);
  });
});
