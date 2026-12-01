import { FastifyPluginAsync } from 'fastify';
import { QuoteRequest } from '../domain/carrier';
import { QuoteService } from '../domain/quote-service';

const zipSchema = {
  type: 'string',
  pattern: '^[0-9]{8}$',
  description: 'CEP com 8 dígitos, sem hífen',
  examples: ['63900000'],
};

const quoteBodySchema = {
  type: 'object',
  required: ['originZip', 'destinationZip', 'weightKg'],
  additionalProperties: false,
  properties: {
    originZip: zipSchema,
    destinationZip: { ...zipSchema, examples: ['01000000'] },
    weightKg: {
      type: 'number',
      exclusiveMinimum: 0,
      maximum: 100,
      description: 'Peso em kg',
      examples: [2],
    },
  },
};

const quoteResponseSchema = {
  type: 'object',
  properties: {
    quotes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          carrier: { type: 'string' },
          priceBRL: { type: 'number' },
          deliveryDays: { type: 'integer' },
        },
      },
    },
    degraded: {
      type: 'boolean',
      description: 'true se alguma transportadora falhou',
    },
    failedCarriers: {
      type: 'array',
      items: { type: 'string' },
    },
  },
};
