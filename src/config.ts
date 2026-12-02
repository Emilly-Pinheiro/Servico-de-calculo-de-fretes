function lerNumero(valor: string | undefined, padrao: number): number {
  if (valor === undefined || valor.trim() === '') return padrao;
  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : padrao;
}

export const configuracao = {
  porta: lerNumero(process.env.PORTA, 3000),
  taxaFalhaRemota: lerNumero(process.env.TAXA_FALHA_REMOTA, 0.4),
  latenciaRemotaMs: lerNumero(process.env.LATENCIA_REMOTA_MS, 200),
  tempoLimiteMs: lerNumero(process.env.TEMPO_LIMITE_MS, 1000),
  maxTentativas: lerNumero(process.env.MAX_TENTATIVAS, 2),
  falhasParaAbrir: lerNumero(process.env.FALHAS_PARA_ABRIR, 3),
  meioAbertoAposMs: lerNumero(process.env.MEIO_ABERTO_APOS_MS, 10000),
};
