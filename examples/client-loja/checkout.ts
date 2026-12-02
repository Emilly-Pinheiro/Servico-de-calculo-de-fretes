const API = process.env.FRETE_URL ?? 'http://localhost:3000';

interface Quote {
  carrier: string;
  priceBRL: number;
  deliveryDays: number;
}

async function main() {
  const res = await fetch(`${API}/v1/shipping/quotes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      originZip: '63900000',
      destinationZip: '01000000',
      weightKg: 1.5,
    }),
  });

  if (!res.ok) {
    console.error('Frete indisponível, status', res.status);
    return;
  }

  const data = (await res.json()) as {
    quotes: Quote[];
    degraded: boolean;
  };

  console.log('Opções de frete para o carrinho:');

  for (const q of data.quotes) {
    console.log(
      `- ${q.carrier}: R$ ${q.priceBRL.toFixed(2)} em ${q.deliveryDays} dias`
    );
  }

  if (data.degraded) {
    console.log('(aviso: alguma transportadora está indisponível)');
  }
}

main();