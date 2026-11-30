# Frete Service

Serviço reutilizável de cálculo de frete com múltiplas transportadoras e padrões de resiliência, construído em Node.js e TypeScript.

---

## Como executar

### Pré-requisitos
- **Node.js** 20+ (LTS) e **npm**
- **Docker** (opcional, para execução em contêiner)

### Execução local (Node.js)

```bash
# 1. Instalar as dependências
npm install

# 2. Iniciar o servidor em modo de desenvolvimento
npm run dev
```

Para compilar e rodar a versão de produção:

```bash
npm run build
npm start
```

### Execução via Docker (opcional)

```bash
docker build -t frete-service .
docker run -p 3000:3000 frete-service
```

### Documentação interativa (Swagger UI)
Com o servidor em execução, acesse a documentação interativa OpenAPI/Swagger em:
- **Swagger UI:** `http://localhost:3000/docs`
- **Especificação JSON:** `http://localhost:3000/docs/json`

---

## API

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `POST` | `/v1/shipping/quotes` | Calcula cotações de frete nas transportadoras registradas (retorna preço, prazo e estado de degradação). |
| `GET` | `/v1/shipping/carriers` | Lista todas as transportadoras registradas no serviço. |
| `GET` | `/health` | Informa o estado de saúde do serviço e o estado atual do Circuit Breaker de cada transportadora (`ok`, `Closed`, `Open` ou `HalfOpen`). |
| `GET` | `/docs` | Interface interativa Swagger UI gerada automaticamente a partir dos schemas das rotas. |

### Exemplo de Requisição (`POST /v1/shipping/quotes`)

```json
{
  "originZip": "63900000",
  "destinationZip": "01000000",
  "weightKg": 2
}
```

### Exemplo de Resposta (`200 OK`)

```json
{
  "quotes": [
    {
      "carrier": "LocalCarrier",
      "priceBRL": 39,
      "deliveryDays": 9
    },
    {
      "carrier": "ExpressRemoteCarrier",
      "priceBRL": 51,
      "deliveryDays": 4
    }
  ],
  "degraded": false,
  "failedCarriers": []
}
```

> **Nota:** Caso alguma transportadora falhe ou esteja com o circuito aberto, o serviço aplica **Fallback** retornando as cotações das demais transportadoras disponíveis com `"degraded": true` e listando o provedor indisponível em `"failedCarriers"`. Se todas as transportadoras falharem, o endpoint retorna status `503 Service Unavailable`.

---

## Configuração (variáveis de ambiente)

O serviço utiliza configuração externa por meio de variáveis de ambiente (lidas em `src/config.ts`), permitindo ajustar parâmetros de rede e resiliência sem alterar o código-fonte:

| Variável | Descrição | Valor Padrão |
| :--- | :--- | :--- |
| `PORT` | Porta HTTP na qual o servidor Fastify escuta requisições. | `3000` |
| `REMOTE_FAIL_RATE` | Probabilidade de falha simulada da `ExpressRemoteCarrier` (intervalo de `0` a `1`). | `0.4` |
| `REMOTE_LATENCY_MS` | Latência de rede simulada da `ExpressRemoteCarrier` (em milissegundos). | `200` |
| `TIMEOUT_MS` | Tempo limite máximo por tentativa antes de abortar a chamada à transportadora (em ms). | `1000` |
| `MAX_RETRIES` | Número máximo de tentativas extras após falha na chamada ao provedor remoto. | `2` |
| `FAILURES_TO_OPEN` | Quantidade de falhas consecutivas necessárias para abrir o Circuit Breaker. | `3` |
| `HALF_OPEN_AFTER_MS` | Tempo de espera (em ms) com o circuito aberto antes de passar ao estado `HalfOpen` e testar uma nova chamada. | `10000` |

Exemplo para forçar a abertura do Circuit Breaker no PowerShell:

```powershell
$env:REMOTE_FAIL_RATE=1; npm run dev
```

No Linux/macOS:

```bash
REMOTE_FAIL_RATE=1 npm run dev
```

---

## Arquitetura e resiliência

### Estrutura de pastas

```text
frete-service/
  src/
    server.ts                        # Inicializa o servidor HTTP (porta, variáveis de ambiente e montagem real)
    app.ts                           # buildApp(): monta a aplicação Fastify com Swagger e rotas (facilita testes e reuso)
    config.ts                        # Leitura centralizada das variáveis de ambiente com valores padrão
    domain/
      carrier.ts                     # Contrato CarrierProvider e tipos QuoteRequest / Quote (Strategy)
      quote-service.ts               # Orquestrador que consulta transportadoras em paralelo e aplica Fallback
    providers/
      local-carrier.ts               # Transportadora local e determinística (sempre disponível)
      express-remote-carrier.ts      # Transportadora remota simulada com latência e falhas configuráveis
    resilience/
      resilient-carrier.ts           # Decorator que adiciona Timeout, Retry e Circuit Breaker via cockatiel
    routes/
      quotes.ts                      # Rotas HTTP e validação via JSON Schema / OpenAPI
  test/
    quote-service.test.ts            # Testes unitários do serviço de cotação e degradação graciosa
    resilience.test.ts               # Testes unitários de Retry e abertura do Circuit Breaker
    routes.test.ts                   # Testes de integração das rotas HTTP e contrato OpenAPI
  examples/
    client-loja/                     # Exemplo de reuso 1: checkout de loja virtual consumindo a API
    client-pedidos/                  # Exemplo de reuso 2: processamento de pedidos em lote
    custom-carrier/                  # Exemplo de reuso por extensão: adição de nova transportadora sem alterar o núcleo
  docs/
    relatorio.pdf                    # Relatório técnico do trabalho
  README.md
  package.json
  tsconfig.json
  Dockerfile
```

### Fluxo de uma requisição

```text
Cliente --> Fastify (valida o corpo da requisição via JSON Schema)
        --> QuoteService (consulta todas as transportadoras registradas em paralelo)
              |-- LocalCarrier ............................. resposta direta e determinística
              |-- ResilientCarrier(ExpressRemoteCarrier)
                    Circuit Breaker -> Retry -> Timeout
        --> Resposta ordenada por menor preço + campo "degraded": true/false
```

### Papel dos padrões de resiliência
A resiliência é aplicada sobre provedores externos através do decorator `ResilientCarrier` (utilizando a biblioteca `cockatiel`) combinado ao orquestrador `QuoteService`:

1. **Timeout (`timeoutMs`):** Define um limite máximo de tempo para cada tentativa individual (`TimeoutStrategy.Aggressive`). Se a transportadora remota demorar mais que o limite configurado, a tentativa é cancelada evitando travar a requisição do cliente.
2. **Retry (`maxRetries`):** Quando ocorre uma falha ou timeout, repete a chamada automaticamente com espera crescente (*Exponential Backoff* iniciando em 100 ms), absorvendo falhas transitórias de rede.
3. **Circuit Breaker (`failuresToOpen` / `halfOpenAfterMs`):** Envolve a política de Retry. Se todas as tentativas falharem por `FAILURES_TO_OPEN` chamadas seguidas, o disjuntor abre (`Open`) e passa a rejeitar chamadas imediatamente sem acionar o provedor instável. Após `HALF_OPEN_AFTER_MS`, entra no estado semiaberto (`HalfOpen`) e permite uma chamada de teste para verificar se o provedor se recuperou.
4. **Fallback (`Promise.allSettled` + `degraded`):** No `QuoteService`, todas as transportadoras são chamadas em paralelo com `Promise.allSettled`. Se uma transportadora falhar (ou estiver com o circuito aberto), o serviço não falha: ele retorna normalmente as cotações das demais transportadoras operantes e sinaliza `"degraded": true` junto à lista `"failedCarriers"`.

---

## Como adicionar uma transportadora

Graças aos padrões **Strategy** (interface `CarrierProvider`) e **Injeção de Dependência** (função `buildApp(carriers)`), é possível plugar uma nova transportadora sem modificar nenhum arquivo do núcleo do serviço:

```typescript
import { buildApp } from './src/app';
import { CarrierProvider, Quote } from './src/domain/carrier';
import { LocalCarrier } from './src/providers/local-carrier';

class PickupCarrier implements CarrierProvider {
  readonly name = 'RetiradaNaLoja';

  async quote(): Promise<Quote> {
    return {
      carrier: this.name,
      priceBRL: 0,
      deliveryDays: 1,
    };
  }
}

async function main() {
  const app = await buildApp([new LocalCarrier(), new PickupCarrier()]);
  await app.listen({ port: 3001 });
  console.log('Serviço customizado em http://localhost:3001/docs');
}

main();
```

---

## Testes

A suíte de testes automatizados utiliza **Vitest** e valida o cálculo de cotações, o comportamento de fallback (`degraded: true`), as políticas de resiliência (Retry e abertura do Circuit Breaker) e os endpoints HTTP via `app.inject`:

```bash
npm test
```

---

## Exemplos de reuso

A pasta `examples/` contém consumidores independentes que demonstram a reutilização do serviço em diferentes contextos (com o serviço rodando em um terminal via `npm run dev`, execute os comandos abaixo em outro terminal):

1. **Loja Virtual (`examples/client-loja/checkout.ts`):** Simula o fechamento de carrinho de um e-commerce consultando opções de frete para um cliente final.
   ```bash
   npx tsx examples/client-loja/checkout.ts
   ```
2. **Processamento de Pedidos em Lote (`examples/client-pedidos/lote.ts`):** Simula um sistema de logística/ERP que calcula o frete mais barato para uma fila de pedidos e soma o custo total do lote.
   ```bash
   npx tsx examples/client-pedidos/lote.ts
   ```
3. **Extensão com Nova Transportadora (`examples/custom-carrier/server.ts`):** Demonstra o reuso por extensão instanciando o serviço com uma transportadora customizada (`PickupCarrier` / `RetiradaNaLoja`) sem alterar o código original.
   ```bash
   npx tsx examples/custom-carrier/server.ts
   ```

---

## Autores

- **Emilly Pinheiro**
- **Layssa Oliveira**
