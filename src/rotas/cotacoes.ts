import { FastifyPluginAsync } from 'fastify';
import { RequisicaoCotacao } from '../dominio/transportadora';
import { ServicoCotacao } from '../dominio/servico-cotacao';

// Definição dos schemas - validam dados recebidos e definem o formato das respostas
const esquemaCep = {
  type: 'string',
  pattern: '^[0-9]{8}$',
  description: 'CEP com 8 dígitos, sem hífen',
  examples: ['63900000'],
};

const esquemaCorpoCotacao = {
  type: 'object',
  required: ['cepOrigem', 'cepDestino', 'pesoKg'],
  additionalProperties: false,
  properties: {
    cepOrigem: esquemaCep,
    cepDestino: { ...esquemaCep, examples: ['01000000'] },
    pesoKg: {
      type: 'number',
      exclusiveMinimum: 0,
      maximum: 100,
      description: 'Peso em kg',
      examples: [2],
    },
  },
};

const esquemaRespostaCotacao = {
  type: 'object',
  properties: {
    cotacoes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          transportadora: { type: 'string' },
          precoBRL: { type: 'number' },
          prazoDias: { type: 'integer' },
        },
      },
    },
    degradado: {
      type: 'boolean',
      description: 'true se alguma transportadora falhou',
    },
    transportadorasComFalha: {
      type: 'array',
      items: { type: 'string' },
    },
  },
};

// Declaração das rotas - atreladas às cotações
export const rotasCotacao = (servico: ServicoCotacao): FastifyPluginAsync =>
  async (app) => {
    // POST - Calcula as cotações de frete
    app.post<{ Body: RequisicaoCotacao }>(
      '/v1/frete/cotacoes',
      {
        schema: {
          tags: ['Frete'],
          summary: 'Calcula as cotações de frete',
          body: esquemaCorpoCotacao,
          response: {
            200: esquemaRespostaCotacao,
            503: esquemaRespostaCotacao,
          },
        },
      },
      async (req, reply) => {
        const resultado = await servico.cotar(req.body);

        // Verifica se nenhuma transportadora conseguiu fornecer uma cotação
        if (resultado.cotacoes.length === 0) {
          reply.code(503);
        }

        return resultado;
      },
    );

    // GET - Lista as transportadoras
    app.get(
      '/v1/frete/transportadoras',
      {
        schema: {
          tags: ['Frete'],
          summary: 'Lista as transportadoras registradas',
        },
      },
      async () => ({
        transportadoras: servico.listarTransportadoras(),
      }),
    );

    // GET - Verifica o estado do serviço
    app.get(
      '/saude',
      {
        schema: {
          tags: ['Operação'],
          summary: 'Estado do serviço e dos circuit breakers',
        },
      },
      async () => ({
        status: 'ok',
        transportadoras: servico.saude(),
      }),
    );
  };
