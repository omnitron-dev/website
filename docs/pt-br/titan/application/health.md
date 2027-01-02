---
sidebar_position: 4
id: "pt-br/titan/application/health"
slug: "/pt-br/docs/titan/application/health"
title: "Saúde"
description: "Liveness, readiness e agregação baseada em indicadores."
locale: "pt-br"
canonicalId: "titan/application/health"
canonicalSha256: "9c70ad52ba92683a"
---

# Saúde {#health}

Uma aplicação Titan reporta três sinais independentes:

| Sinal        | Pergunta que ele responde                                     | Falha significa                               |
| ------------ | ------------------------------------------------------------- | --------------------------------------------- |
| **Liveness** | O processo está vivo e respondendo?                           | Reinicie-me                                   |
| **Readiness**| O balanceador de carga deve me enviar tráfego agora?          | Tire-me da rotação, mas deixe-me em execução  |
| **Healthy**  | Toda dependência da qual dependo está funcionando no momento? | Investigue; serviço possivelmente degradado   |

O kernel expõe diretamente um resumo agregado: `app.health()`
retorna um `IHealthStatus` combinando a saúde de cada módulo registrado,
e `app.checkHealth(moduleName)` retorna o status de um módulo. O registro
de indicadores mais completo e as probes HTTP vêm do módulo do ecossistema
[`titan-health`](../modules/health).

## Lendo a saúde de dentro da aplicação {#reading-health-from-inside-the-app}

O `titan-health` fornece um `HealthService` e registra indicadores na
aplicação. Injete-o onde você precisar ler a saúde agregada:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

O formato exato do valor de retorno e os nomes dos tokens ficam no
pacote `titan-health` — consulte o código-fonte dele para ver a API canônica.

## Indicadores {#indicators}

Um *indicador* responde à pergunta "esta dependência está saudável?". O
agregador coleta indicadores das fontes registradas e os combina com a
regra de prevalência do pior status:

| Composição                           | Resultado   |
| ------------------------------------ | ----------- |
| Todos `healthy`                      | `healthy`   |
| Algum `degraded`, nenhum `unhealthy` | `degraded`  |
| Algum `unhealthy`                    | `unhealthy` |

`degraded` reporta um aviso; `unhealthy` reporta uma verificação com falha. O
readiness decide se a aplicação pode atender a uma determinada carga de trabalho.
Uma falha operacional não deve se transformar em um aviso apenas porque outras
verificações passam, e um aviso deve permanecer visível quando o readiness
permite tráfego.

## Adicionando um indicador {#adding-an-indicator}

A interface do indicador e o auxiliar de registro ficam no
`titan-health`. Normalmente:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

Em seguida, registre-o. Existem dois caminhos, e eles não são equivalentes:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

O array `indicators` instancia **sem argumentos**
(`new IndicatorClass()`), então `StripeHealth` registrado dessa forma
receberia `stripe === undefined` e falharia em sua primeira verificação em vez
de falhar no registro. Use-o para indicadores que não precisam de nada; resolva
os demais a partir da DI e entregue a instância.

## Liveness vs. readiness {#liveness-vs-readiness}

O kernel separa esses sinais intencionalmente. Dois cenários tornam essa
distinção importante:

- **Inicialização lenta** — sua aplicação está viva (liveness ✓), mas ainda
  está aquecendo caches e se conectando às dependências (readiness ✗). O
  orquestrador deve manter o processo em execução, mas ainda não enviar
  tráfego.
- **Falha transitória de dependência** — sua aplicação está viva (liveness ✓)
  e poderia servir respostas em cache (readiness ✓), mas o Stripe está fora do ar
  (healthy ✗). O orquestrador deve manter o tráfego fluindo; o sistema de
  monitoramento deve disparar um alerta.

Se você juntar esses sinais em um único sinal, o orquestrador reiniciará
sua aplicação (algo bom → algo ruim) quando uma dependência oscilar.

## Origem dos dados durante o desenvolvimento {#data-origin-during-development}

A execução na árvore de trabalho e uma release imutável instalada fornecem
evidências de origem diferentes. Um processo em execução ou uma probe de saúde
bem-sucedida não comprova que os dados vieram de um artefato verificado. Reporte
a origem separadamente da disponibilidade de banco de dados, transporte e
workers.

Torne explícita a política de readiness da aplicação. Uma carga de trabalho que
exige produtores verificados deve rejeitar evidências de origem ausentes por
padrão. Uma stack de desenvolvimento local pode permitir explicitamente o
readiness operacional enquanto mantém um aviso de origem. Essa escolha não deve
alterar a proveniência persistida, rotular novamente registros antigos nem
admitir observações não verificadas para consumidores que exigem dados
verificados. Não infira essa exceção apenas a partir do nome de um projeto ou
de uma variável de ambiente ausente.

Preserve a severidade da verificação em todos os adaptadores: um aviso continua
sendo um aviso na saúde do processo, na CLI e no Console; qualquer dependência
realmente com falha continua sendo uma falha. Documente o que um operador pode
usar agora, qual evidência está faltando e o que eliminaria o aviso. Teste ambas
as políticas por meio do carregador de configuração real e do adaptador
compartilhado de saúde do processo.

## Rotas de probe {#probe-routes}

O `@omnitron-dev/titan-health` **não** monta rotas HTTP `/healthz` ou `/readyz`
por conta própria — ele expõe o serviço RPC Netron `Health@1.0.0` (`live()`,
`ready()`, `check()`, etc.). O transporte HTTP do Netron expõe separadamente um
endpoint integrado `GET /health`. Para expor probes HTTP do Kubernetes em
`/healthz` e `/readyz`, monte rotas HTTP pertencentes ao host que deleguem para
`HealthService` (`healthService.live()` e `healthService.ready()`) e mapeiem o
status para HTTP `200` / `503`.

Para o Kubernetes (exemplo assim que o seu host expuser essas rotas):

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## Encerramento programático em estado unhealthy {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` retorna o `IHealthStatus` agregado
(`{ status, message?, modules?, details? }`); `app.checkHealth(name)`
retorna o status de um único módulo. Observe que `HealthCheck`
(`'health:check'`) é um evento reservado que o kernel não emite por conta
própria — acione as verificações de saúde chamando `app.health()` (por exemplo,
a partir de uma probe de readiness ou de um intervalo), e não se inscrevendo
nele. Esse padrão é raro — normalmente você quer que a probe de readiness lide
com isso de forma transparente — mas ele está disponível quando você precisar.

## Antipadrões {#anti-patterns}

- **Trabalho pesado em indicadores.** Indicadores são chamados com frequência
  (a cada poucos segundos para probes de readiness). Eles devem ser pings
  leves, não testes de integração completos.
- **Tratar toda dependência como crítica.** A maioria das dependências deve
  degradar o serviço, não falhar. Um cache fora do ar não significa que você
  não possa atender requisições; significa que você as atende mais devagar.
- **Ignorar o liveness.** Um processo que entrou em deadlock, mas continuou
  respondendo ao liveness, não será reiniciado. O liveness deve exercitar o
  suficiente do caminho da requisição para detectar um event loop travado.
