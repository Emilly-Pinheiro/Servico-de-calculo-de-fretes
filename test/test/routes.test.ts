
import { describe, it, expect } from 'vitest';
import { buildApp } from '../src/app';
import { LocalCarrier } from '../src/providers/local-carrier';

describe('API', () => {
  it('POST /v1/shipping/quotes retorna cotações', async () => {
    const app = await buildApp([new LocalCarrier()]);

    const res = await app.inject({
      method: 'POST',
      url: '/v1/shipping/quotes',
      payload: {
        originZip: '63900000',
        destinationZip: '01000000',
        weightKg: 2,
      },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().quotes[0].carrier).toBe('LocalCarrier');
  });

  it('rejeita CEP inválido com 400', async () => {
    const app = await buildApp([new LocalCarrier()]);

    const res = await app.inject({
      method: 'POST',
      url: '/v1/shipping/quotes',
      payload: {
        originZip: 'abc',
        destinationZip: '01000000',
        weightKg: 2,
      },
    });

    expect(res.statusCode).toBe(400);
  });

  it('expõe a documentação OpenAPI', async () => {
    const app = await buildApp([new LocalCarrier()]);

    const res = await app.inject({
      method: 'GET',
      url: '/docs/json',
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().paths['/v1/shipping/quotes']).toBeDefined();
  });
});
