import Fastify from 'fastify';
import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import { ProvedorTransportadora } from './dominio/transportadora';
import { ServicoCotacao } from './dominio/servico-cotacao';
import { rotasCotacao } from './rotas/cotacoes';

export async function construirAplicacao(transportadoras: ProvedorTransportadora[]) {
  const app = Fastify();

  // Configuração da documentação da API - Swagger
  await app.register(swagger, {
    openapi: {
      info: {
        title: 'Serviço de Frete',
        description: 'Serviço reutilizável de cálculo de frete com múltiplas transportadoras.',
        version: '1.0.0',
      },
    },
  });

  // Registro da interface Swagger
  await app.register(swaggerUi, {
    routePrefix: '/docs',
  });

  // Conectando a aplicação às rotas de cotação
  await app.register(rotasCotacao(new ServicoCotacao(transportadoras)));

  return app;
}
