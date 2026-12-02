const API = process.env.FRETE_URL ?? 'http://localhost:3000';

const pedidos = [
  { id: 1, destino: '01000000', peso: 2 },
  { id: 2, destino: '30000000', peso: 5 },
  { id: 3, destino: '80000000', peso: 0.5 },
];

async function iniciar() {
  let total = 0;

  for (const pedido of pedidos) {
    const resposta = await fetch(`${API}/v1/frete/cotacoes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cepOrigem: '63900000',
        cepDestino: pedido.destino,
        pesoKg: pedido.peso,
      }),
    });

    if (!resposta.ok) {
      console.log(`Pedido ${pedido.id}: sem cotação (status ${resposta.status})`);
      continue;
    }

    const dados = (await resposta.json()) as {
      cotacoes: { transportadora: string; precoBRL: number }[];
    };

    const maisBarata = dados.cotacoes[0]; // a lista já vem ordenada pelo menor preço

    total += maisBarata.precoBRL;

    console.log(
      `Pedido ${pedido.id}: ${maisBarata.transportadora} por R$ ${maisBarata.precoBRL.toFixed(2)}`,
    );
  }

  console.log(`Custo total de frete do lote: R$ ${total.toFixed(2)}`);
}

iniciar();
