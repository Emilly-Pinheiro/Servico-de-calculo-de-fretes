import { describe, it, expect } from 'vitest';
import { construirAplicacao } from '../src/app';
import { TransportadoraLocal } from '../src/provedores/transportadora-local';

describe('API', () => {
  it('POST /v1/frete/cotacoes retorna cotações', async () => {
    const app = await construirAplicacao([new TransportadoraLocal()]);

    const res = await app.inject({
      method: 'POST',
      url: '/v1/frete/cotacoes',
      payload: {
        cepOrigem: '63900000',
        cepDestino: '01000000',
        pesoKg: 2,
      },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().cotacoes[0].transportadora).toBe('TransportadoraLocal');
  });

  it('rejeita CEP inválido com 400', async () => {
    const app = await construirAplicacao([new TransportadoraLocal()]);

    const res = await app.inject({
      method: 'POST',
      url: '/v1/frete/cotacoes',
      payload: {
        cepOrigem: 'abc',
        cepDestino: '01000000',
        pesoKg: 2,
      },
    });

    expect(res.statusCode).toBe(400);
  });

  it('expõe a documentação OpenAPI', async () => {
    const app = await construirAplicacao([new TransportadoraLocal()]);

    const res = await app.inject({
      method: 'GET',
      url: '/docs/json',
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().paths['/v1/frete/cotacoes']).toBeDefined();
  });
});
