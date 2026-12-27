---
sidebar_position: 2
id: "pt-br/titan/recipes/api-service"
slug: "/pt-br/docs/titan/recipes/api-service"
title: "Stack de serviço de API"
description: "Componha a infraestrutura de API com limites explícitos de autenticação, cache, saúde e instrumentação."
locale: "pt-br"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# Stack de serviço de API {#api-service-stack}

Esta receita compõe provedores para uma aplicação de API. Importar os módulos
não expõe um servidor HTTP, não autoriza requisições nem instrumenta todos os métodos.
A aplicação deve conectar esses provedores aos seus caminhos de serviço e transporte.

## Estrutura {#shape}

| Requisito | Limite de implementação |
| --- | --- |
| Autenticação | Configure a autenticação do Netron e a autorização da aplicação; `titan-auth` fornece as primitivas de verificação |
| Banco de dados | Forneça uma conexão, um esquema e uma política de repositório |
| Cache | Comece com um cache local; o L2 compartilhado exige um `IL2CacheAdapter` |
| Limites de taxa | Verifique uma chave derivada da identidade verificada do chamador; o armazenamento compartilhado precisa estar realmente conectado |
| Saúde | Registre indicadores de dependência e exponha explicitamente quaisquer rotas HTTP de sonda |
| Métricas | Registre observações da aplicação e escolha o armazenamento de histórico; a saída de texto opcional é separada |

## Arquitetura {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

A aplicação implementa as setas do tratamento de requisições para a limitação de taxa,
o cache e as métricas. Configure indicadores de saúde para as dependências de que a política
de prontidão precisa; as importações de módulos não registram todas as dependências automaticamente.

## `AppModule` {#appmodule}

Esta configuração de provedores assume que o PostgreSQL e o Redis estão disponíveis. Ela usa
cache e histórico de métricas em memória para que seu tempo de vida seja explícito.

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

Valide a configuração obrigatória antes da inicialização. Registre os provedores de serviço
da aplicação e configure sua [autenticação do Netron](../netron/authentication.md)
antes de expor um listener. Consulte [auth](../modules/auth.mdx) para ver a configuração
de verificação; importar esse módulo por si só não autentica chamadas do Netron.

A fábrica de limitação de taxa usa o serviço Redis padrão. Se não conseguir obter um
cliente, sua fábrica pode recorrer à memória, portanto verifique o armazenamento selecionado na
aplicação em execução. Nomes do Redis não atribuem clientes implicitamente a outros
módulos. Adicione persistência de métricas em SQL usando o [contrato do adaptador de armazenamento](../modules/metrics.mdx#storage-and-commit-boundaries).

## Um `@Service` típico {#a-typical-service}

Um serviço pode criar esse leitor uma vez e chamá-lo após a autorização e a limitação
de taxa. O chamador fornece o cache, o provedor de métricas e a consulta ao repositório;
este auxiliar é código da aplicação, não uma exportação do Titan.

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

Para resultados dependentes de tenant, inclua o tenant verificado na chave e aplique
a política de acesso do repositório antes de retornar os dados. Não armazene um resultado em
cache sob uma chave compartilhada por chamadores com visibilidades diferentes. Invalide as chaves afetadas
após uma gravação bem-sucedida. O auxiliar agrupa carregamentos concorrentes apenas dentro daquela
instância do auxiliar; ele não é uma transação distribuída nem um registro de idempotência.

`recordTyped` atualiza o registro e enfileira uma amostra de histórico. Em vez disso, `@Metrics`
exige `attachMetricsService(instance, service)` e atualiza apenas o registro.
Nenhum dos dois caminhos é instalado automaticamente por `collection.rpc`.

## Notas de integração entre módulos {#cross-module-wiring-notes}

| Preocupação | Integração necessária |
| --- | --- |
| Cache compartilhado | Implemente/forneça `IL2CacheAdapter`; um cliente `ioredis` bruto não satisfaz o contrato do adaptador de cache |
| Saúde do banco de dados | Forneça `execute`, `raw` ou `query` por meio de um adaptador; um objeto Kysely não pode ser passado diretamente |
| Saúde do Redis | Passe o cliente selecionado explicitamente para o indicador |
| Revogação de JWT | A expiração do cache de verificação não é revogação de token; implemente a política de revogação/sessão necessária separadamente |
| Decorador de autenticação de método | `@RequireAuth` precisa de `__authMiddleware__` e de um argumento semelhante a uma requisição com cabeçalhos; argumentos RPC arbitrários não fornecem esse contexto |
| Decorador de limite de taxa | Resolve `__rateLimitService__` ou o serviço configurado no ambiente; um serviço ausente permite a chamada. Use a identidade verificada para a chave |
| Endpoints de saúde | `HealthService` fornece os resultados; as rotas da aplicação escolhem o status HTTP, o acesso e a política de liveness/readiness |
| Limpeza | Pare os produtores e aguarde a persistência; invoque explicitamente a limpeza exigida pelo [contrato de ciclo de vida](../modules/lifecycle-reference.mdx) |

## Checklist de produção {#production-checklist}

- Verifique o caminho do cliente autenticado e a rejeição de operações não autorizadas.
- Exercite cache misses, gravações, invalidação e separação por tenant por meio do serviço.
- Verifique os limites de taxa entre instâncias da aplicação usando o backend compartilhado real.
- Registre e teste indicadores de saúde de dependências; não marque prontidão apenas com verificações em memória.
- Registre, descarregue e consulte uma métrica conhecida; o histórico em memória desaparece na reinicialização.
- Teste o encerramento e a recuperação usando o armazenamento e os proprietários de conexão selecionados.

Não há um listener HTTP `/metrics`, `/healthz` ou `/readyz` integrado nesses
módulos. Exponha e proteja as rotas de que a implantação realmente precisa.

## Veja também {#see-also}

- [Frota de workers](./worker-fleet.md) — quando a carga de trabalho consiste em jobs
  assíncronos, e não em manipuladores de requisição
- [Stack de observabilidade](./observability-stack.md) — além das métricas:
  traces + telemetry-relay para envio entre pods
- [SaaS multi-tenant](./multi-tenant-saas.md) — estende esta stack
  com isolamento de tenant orientado por RLS
