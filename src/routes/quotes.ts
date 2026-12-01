import { FastifyPluginAsync } from 'fastify';
import { QuoteRequest } from '../domain/carrier';
import { QuoteService } from '../domain/quote-service';

//Definição dos Schemas - validam dados recebidos e definem o formato das respostas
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

//Declaração das rotas - atreladas às cotações
export const QuoteRouts = (service: quoteService): FastifyPluginAsync =>
async (app) => {

  //Post - Calcula as cotações de frete
  app.post(
    "/v1/shipping/quotes",
    { 
      schema: {
      tags: ["FRETE"],
      summary: "Calcula as cotações de frete",
      body: quoteBodySchema,
      response: { 200: quoteResponseSchema },
      },
    },
    async(req, reply) => {
      const result = await service.quote(req.body);

      //Verificar se nenhuma transportadora conseguiu fornecer uma cotação
      if (result.quotes.length === 0) {
        reply.code(503);
      }

      return result;
    }
  )

  //Get - Lista a transportadoras
  app.get(
    "/v1/shipping/carriers",
    { 
      schema: {
        tags: ["FRETE"],
        summary: "Lista as tranportadoras registradas",
      },
    },
    async() => {
      return {
        carriers: service.listCarriers()
      }
    }
  )

  //Get - Verifica o estado do serviço
  app.get(
    "/health",
    {
      schema: {
        tags: ["Operação"],
        summary: "Estado do serviço e dos circuit breakers"
      }
    },
    async() => {
      return {status: "ok", carriers: service.health()}
    }
  )
}
  