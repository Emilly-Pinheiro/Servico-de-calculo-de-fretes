
import { describe, it, expect } from 'vitest';
import { CarrierProvider } from '../src/domain/carrier';
import { QuoteService } from '../src/domain/quote-service';
import { LocalCarrier } from '../src/providers/local-carrier';

const broken: CarrierProvider = {
  name: 'Broken',
  quote: async () => { throw new Error('falha'); },
};

const req = {
  originZip: '63900000',
  destinationZip: '01000000',
  weightKg: 2
};

describe('QuoteService', () => {
  it('calcula o preço e o prazo da transportadora local', async () => {
    const result = await new QuoteService([new LocalCarrier()]).quote(req);

    expect(result.quotes[0].priceBRL).toBe(39);
    expect(result.quotes[0].deliveryDays).toBe(9);
    expect(result.degraded).toBe(false);
  });

  it('marca degraded quando uma transportadora falha', async () => {
    const result = await new QuoteService([new LocalCarrier(), broken]).quote(req);

    expect(result.degraded).toBe(true);
    expect(result.failedCarriers).toEqual(['Broken']);
    expect(result.quotes).toHaveLength(1);
  });
});
