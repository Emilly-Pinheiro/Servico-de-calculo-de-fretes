import { construirAplicacao } from './app';
import { configuracao } from './config';
import { TransportadoraLocal } from './provedores/transportadora-local';
import { TransportadoraRemotaExpressa } from './provedores/transportadora-remota-expressa';
import { TransportadoraResiliente } from './resiliencia/transportadora-resiliente';

async function iniciar() {
  const transportadoras = [
    new TransportadoraLocal(),
    new TransportadoraResiliente(
      new TransportadoraRemotaExpressa({
        taxaFalha: configuracao.taxaFalhaRemota,
        latenciaMs: configuracao.latenciaRemotaMs,
      }),
      {
        tempoLimiteMs: configuracao.tempoLimiteMs,
        maxTentativas: configuracao.maxTentativas,
        falhasParaAbrir: configuracao.falhasParaAbrir,
        meioAbertoAposMs: configuracao.meioAbertoAposMs,
      },
    ),
  ];

  const app = await construirAplicacao(transportadoras);
  await app.listen({ port: configuracao.porta, host: '0.0.0.0' });
  console.log(`Serviço de Frete no ar: http://localhost:${configuracao.porta}/docs`);
  console.log(
    `Configuração: taxaFalhaRemota=${configuracao.taxaFalhaRemota}, falhasParaAbrir=${configuracao.falhasParaAbrir}, meioAbertoAposMs=${configuracao.meioAbertoAposMs}ms`,
  );
}

iniciar().catch((erro) => {
  console.error(erro);
  process.exit(1);
});
