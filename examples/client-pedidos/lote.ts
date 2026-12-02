const API = process.env.FRETE_URL ?? 'http://localhost:3000';

const pedidos = [
  { id: 1, destino: '01000000', peso: 2 },
  { id: 2, destino: '30000000', peso: 5 },
  { id: 3, destino: '80000000', peso: 0.5 },
];

async function main() {
  let total = 0;

  for (const p of pedidos) {
    const res = await fetch(`${API}/v1/shipping/quotes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        originZip: '63900000',
        destinationZip: p.destino,
        weightKg: p.peso,
      }),
    });

    if (!res.ok) {
      console.log(`Pedido ${p.id}: sem cotação (status ${res.status})`);
      continue;
    }

    const data = (await res.json()) as {
      quotes: { carrier: string; priceBRL: number }[];
    };

    const cheapest = data.quotes[0]; // a lista já vem ordenada pelo menor preço

    total += cheapest.priceBRL;

    console.log(
      `Pedido ${p.id}: ${cheapest.carrier} por R$ ${cheapest.priceBRL.toFixed(2)}`
    );
  }

  console.log(`Custo total de frete do lote: R$ ${total.toFixed(2)}`);
}

main();