export const configuracao = {
  porta: Number(process.env.PORTA ?? 3000),
  taxaFalhaRemota: Number(process.env.TAXA_FALHA_REMOTA ?? 0.4),
  latenciaRemotaMs: Number(process.env.LATENCIA_REMOTA_MS ?? 200),
  tempoLimiteMs: Number(process.env.TEMPO_LIMITE_MS ?? 1000),
  maxTentativas: Number(process.env.MAX_TENTATIVAS ?? 2),
  falhasParaAbrir: Number(process.env.FALHAS_PARA_ABRIR ?? 3),
  meioAbertoAposMs: Number(process.env.MEIO_ABERTO_APOS_MS ?? 10000),
};
