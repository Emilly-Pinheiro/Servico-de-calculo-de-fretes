const API = process.env.FRETE_URL ?? 'http://localhost:3000';

interface Cotacao {
  transportadora: string;
  precoBRL: number;
  prazoDias: number;
}

async function iniciar() {
  const resposta = await fetch(`${API}/v1/frete/cotacoes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      cepOrigem: '63900000',
      cepDestino: '01000000',
      pesoKg: 1.5,
    }),
  });

  if (!resposta.ok) {
    console.error('Frete indisponível, status', resposta.status);
    return;
  }

  const dados = (await resposta.json()) as {
    cotacoes: Cotacao[];
    degradado: boolean;
  };

  console.log('Opções de frete para o carrinho:');

  for (const cotacao of dados.cotacoes) {
    console.log(
      `- ${cotacao.transportadora}: R$ ${cotacao.precoBRL.toFixed(2)} em ${cotacao.prazoDias} dias`,
    );
  }

  if (dados.degradado) {
    console.log('(aviso: alguma transportadora está indisponível)');
  }
}

iniciar();
