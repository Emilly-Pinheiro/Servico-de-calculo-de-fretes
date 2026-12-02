# Serviço de Frete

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
docker build -t servico-frete .
docker run -p 3000:3000 servico-frete
```

### Documentação interativa (Swagger UI)
Com o servidor em execução, acesse a documentação interativa OpenAPI/Swagger em:
- **Swagger UI:** `http://localhost:3000/docs`
- **Especificação JSON:** `http://localhost:3000/docs/json`

---

## API

| Método | Rota | Descrição |
| :--- | :--- | :--- |
| `POST` | `/v1/frete/cotacoes` | Calcula cotações de frete nas transportadoras registradas (retorna preço, prazo e estado de degradação). |
| `GET` | `/v1/frete/transportadoras` | Lista todas as transportadoras registradas no serviço. |
| `GET` | `/saude` | Informa o estado de saúde do serviço e o estado atual do Circuit Breaker de cada transportadora (`ok`, `Fechado`, `Aberto` ou `MeioAberto`). |
| `GET` | `/docs` | Interface interativa Swagger UI gerada automaticamente a partir dos schemas das rotas. |

### Exemplo de Requisição (`POST /v1/frete/cotacoes`)

```json
{
  "cepOrigem": "63900000",
  "cepDestino": "01000000",
  "pesoKg": 2
}
```

### Exemplo de Resposta (`200 OK`)

```json
{
  "cotacoes": [
    {
      "transportadora": "TransportadoraLocal",
      "precoBRL": 39,
      "prazoDias": 9
    },
    {
      "transportadora": "TransportadoraRemotaExpressa",
      "precoBRL": 51,
      "prazoDias": 4
    }
  ],
  "degradado": false,
  "transportadorasComFalha": []
}
```

> **Nota:** Caso alguma transportadora falhe ou esteja com o circuito aberto, o serviço aplica **Fallback** retornando as cotações das demais transportadoras disponíveis com `"degradado": true` e listando o provedor indisponível em `"transportadorasComFalha"`. Se todas as transportadoras falharem, o endpoint retorna status `503 Service Unavailable`.

---

## Configuração (variáveis de ambiente)

O serviço utiliza configuração externa por meio de variáveis de ambiente (lidas em `src/config.ts`), permitindo ajustar parâmetros de rede e resiliência sem alterar o código-fonte:

| Variável | Descrição | Valor Padrão |
| :--- | :--- | :--- |
| `PORTA` | Porta HTTP na qual o servidor Fastify escuta requisições. | `3000` |
| `TAXA_FALHA_REMOTA` | Probabilidade de falha simulada da `TransportadoraRemotaExpressa` (intervalo de `0` a `1`). | `0.4` |
| `LATENCIA_REMOTA_MS` | Latência de rede simulada da `TransportadoraRemotaExpressa` (em milissegundos). | `200` |
| `TEMPO_LIMITE_MS` | Tempo limite máximo por tentativa antes de abortar a chamada à transportadora (em ms). | `1000` |
| `MAX_TENTATIVAS` | Número máximo de tentativas extras após falha na chamada ao provedor remoto. | `2` |
| `FALHAS_PARA_ABRIR` | Quantidade de falhas consecutivas necessárias para abrir o Circuit Breaker. | `3` |
| `MEIO_ABERTO_APOS_MS` | Tempo de espera (em ms) com o circuito aberto antes de passar ao estado `MeioAberto` e testar uma nova chamada. | `10000` |

Exemplo para forçar a abertura do Circuit Breaker no PowerShell:

```powershell
$env:TAXA_FALHA_REMOTA=1; npm run dev
```

No Linux/macOS:

```bash
TAXA_FALHA_REMOTA=1 npm run dev
```

---

## Arquitetura e resiliência

### Estrutura de pastas

```text
servico-de-calculo-de-fretes/
  src/
    server.ts                                # Inicializa o servidor HTTP (porta, variáveis de ambiente e montagem real)
    app.ts                                   # construirAplicacao(): monta a aplicação Fastify com Swagger e rotas (facilita testes e reuso)
    config.ts                                # Leitura centralizada das variáveis de ambiente com valores padrão
    dominio/
      transportadora.ts                      # Contrato ProvedorTransportadora e tipos RequisicaoCotacao / Cotacao (Strategy)
      servico-cotacao.ts                     # Orquestrador que consulta transportadoras em paralelo e aplica Fallback
    provedores/
      transportadora-local.ts                # Transportadora local e determinística (sempre disponível)
      transportadora-remota-expressa.ts      # Transportadora remota simulada com latência e falhas configuráveis
    resiliencia/
      transportadora-resiliente.ts           # Decorator que adiciona Timeout, Retry e Circuit Breaker via cockatiel
    rotas/
      cotacoes.ts                            # Rotas HTTP e validação via JSON Schema / OpenAPI
  testes/
    servico-cotacao.test.ts                  # Testes unitários do serviço de cotação e degradação graciosa
    resiliencia.test.ts                      # Testes unitários de Retry e abertura do Circuit Breaker
    rotas.test.ts                            # Testes de integração das rotas HTTP e contrato OpenAPI
  exemplos/
    cliente-loja/                            # Exemplo de reuso 1: checkout de loja virtual consumindo a API
    cliente-pedidos/                         # Exemplo de reuso 2: processamento de pedidos em lote
    transportadora-customizada/              # Exemplo de reuso por extensão: adição de nova transportadora sem alterar o núcleo
  docs/
    relatorio.pdf                            # Relatório técnico do trabalho
  README.md
  package.json
  tsconfig.json
  Dockerfile
```

### Fluxo de uma requisição

```text
Cliente --> Fastify (valida o corpo da requisição via JSON Schema)
        --> ServicoCotacao (consulta todas as transportadoras registradas em paralelo)
              |-- TransportadoraLocal ............................. resposta direta e determinística
              |-- TransportadoraResiliente(TransportadoraRemotaExpressa)
                    Circuit Breaker -> Retry -> Timeout
        --> Resposta ordenada por menor preço + campo "degradado": true/false
```

### Papel dos padrões de resiliência
A resiliência é aplicada sobre provedores externos através do decorator `TransportadoraResiliente` (utilizando a biblioteca `cockatiel`) combinado ao orquestrador `ServicoCotacao`:

1. **Timeout (`tempoLimiteMs`):** Define um limite máximo de tempo para cada tentativa individual (`TimeoutStrategy.Aggressive`). Se a transportadora remota demorar mais que o limite configurado, a tentativa é cancelada evitando travar a requisição do cliente.
2. **Retry (`maxTentativas`):** Quando ocorre uma falha ou timeout, repete a chamada automaticamente com espera crescente (*Exponential Backoff* iniciando em 100 ms), absorvendo falhas transitórias de rede.
3. **Circuit Breaker (`falhasParaAbrir` / `meioAbertoAposMs`):** Envolve a política de Retry. Se todas as tentativas falharem por `FALHAS_PARA_ABRIR` chamadas seguidas, o disjuntor abre (`Aberto`) e passa a rejeitar chamadas imediatamente sem acionar o provedor instável. Após `MEIO_ABERTO_APOS_MS`, entra no estado semiaberto (`MeioAberto`) e permite uma chamada de teste para verificar se o provedor se recuperou.
4. **Fallback (`Promise.allSettled` + `degradado`):** No `ServicoCotacao`, todas as transportadoras são chamadas em paralelo com `Promise.allSettled`. Se uma transportadora falhar (ou estiver com o circuito aberto), o serviço não falha: ele retorna normalmente as cotações das demais transportadoras operantes e sinaliza `"degradado": true` junto à lista `"transportadorasComFalha"`.

---

## Como adicionar uma transportadora

Graças aos padrões **Strategy** (interface `ProvedorTransportadora`) e **Injeção de Dependência** (função `construirAplicacao(transportadoras)`), é possível plugar uma nova transportadora sem modificar nenhum arquivo do núcleo do serviço:

```typescript
import { construirAplicacao } from './src/app';
import { Cotacao, ProvedorTransportadora } from './src/dominio/transportadora';
import { TransportadoraLocal } from './src/provedores/transportadora-local';

class TransportadoraRetirada implements ProvedorTransportadora {
  readonly nome = 'RetiradaNaLoja';

  async cotar(): Promise<Cotacao> {
    return {
      transportadora: this.nome,
      precoBRL: 0,
      prazoDias: 1,
    };
  }
}

async function iniciar() {
  const app = await construirAplicacao([
    new TransportadoraLocal(),
    new TransportadoraRetirada(),
  ]);
  await app.listen({ port: 3001 });
  console.log('Serviço customizado em http://localhost:3001/docs');
}

iniciar();
```

---

## Testes

A suíte de testes automatizados utiliza **Vitest** e valida o cálculo de cotações, o comportamento de fallback (`degradado: true`), as políticas de resiliência (Retry e abertura do Circuit Breaker) e os endpoints HTTP via `app.inject`:

```bash
npm test
```

---

## Exemplos de reuso

A pasta `exemplos/` contém consumidores independentes que demonstram a reutilização do serviço em diferentes contextos (com o serviço rodando em um terminal via `npm run dev`, execute os comandos abaixo em outro terminal):

1. **Loja Virtual (`exemplos/cliente-loja/checkout.ts`):** Simula o fechamento de carrinho de um e-commerce consultando opções de frete para um cliente final.
   ```bash
   npx tsx exemplos/cliente-loja/checkout.ts
   ```
2. **Processamento de Pedidos em Lote (`exemplos/cliente-pedidos/lote.ts`):** Simula um sistema de logística/ERP que calcula o frete mais barato para uma fila de pedidos e soma o custo total do lote.
   ```bash
   npx tsx exemplos/cliente-pedidos/lote.ts
   ```
3. **Extensão com Nova Transportadora (`exemplos/transportadora-customizada/servidor.ts`):** Demonstra o reuso por extensão instanciando o serviço com uma transportadora customizada (`TransportadoraRetirada` / `RetiradaNaLoja`) sem alterar o código original.
   ```bash
   npx tsx exemplos/transportadora-customizada/servidor.ts
   ```

---

## Autores

- **Emilly Pinheiro**
- **Layssa Oliveira**
