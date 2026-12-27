---
sidebar_position: 3
id: "pt-br/titan/recipes/worker-fleet"
slug: "/pt-br/docs/titan/recipes/worker-fleet"
title: "Frota de workers"
description: "Processamento de tarefas em segundo plano entre pods — gerenciador de processos, lock distribuído, agendador e métricas."
locale: "pt-br"
canonicalId: "titan/recipes/worker-fleet"
canonicalSha256: "dccf9408940b1294"
---

# Frota de workers {#worker-fleet}

Use o despacho do agendador, leases do Redis e workers supervisionados para trabalho em segundo plano.
Um lease coordena uma janela de tempo; ele não torna um efeito de negócio exactly-once.
Persista a idempotência e a conclusão no armazenamento que detém a operação.

## Estrutura {#shape}

- `titan-scheduler` registra e invoca handlers de cron, intervalo e timeout.
- `titan-lock` pode fornecer o lease de coordenação por disparo do agendador.
- `titan-pm` cria workers supervisionados ou pools por meio de chamadas explícitas de API.
- `titan-metrics` registra trabalhos instrumentados explicitamente e consulta o histórico confirmado.

Registre os handlers em toda inicialização. O estado serializado do agendador não consegue reconstruir
closures de funções arbitrárias. Uma reinicialização de processo pode interromper uma tarefa admitida.

## Arquitetura {#architecture}

```mermaid
flowchart TB
  subgraph "Pod A"
    SchedA[titan-scheduler<br/>cron tick]
    SchedA --> WL_A{distributed lock?}
    WL_A -- acquired --> RunA[run job]
    WL_A -- held --> SkipA[skip]
    RunA --> PoolA[titan-pm worker pool]
    PoolA --> WorkerA1[Worker]
    PoolA --> WorkerA2[Worker]
  end

  subgraph "Pod B"
    SchedB[titan-scheduler<br/>cron tick]
    SchedB --> WL_B{distributed lock?}
    WL_B -- held --> SkipB[skip]
  end

  WL_A -.atomic.-> Redis[(Redis)]
  WL_B -.atomic.-> Redis
  RunA --> Metrics[titan-metrics]
  Health[titan-health] -.indicators.-> Redis
```

## `AppModule` {#appmodule}

```typescript
import { Module } from '@omnitron-dev/titan';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanLockModule, LOCK_SERVICE_TOKEN, type IDistributedLockService }
  from '@omnitron-dev/titan-lock';
import { SchedulerModule } from '@omnitron-dev/titan-scheduler';
import { ProcessManagerModule } from '@omnitron-dev/titan-pm';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanRedisModule.forRoot({ config: { url: process.env.REDIS_URL } }),
    TitanLockModule.forRoot({ keyPrefix: 'worker-locks', defaultTtl: 60_000 }),
    SchedulerModule.forRootAsync({
      inject: [LOCK_SERVICE_TOKEN],
      useFactory: (lockProvider: IDistributedLockService) => ({
        enabled: true,
        timezone: 'UTC',
        distributed: { enabled: true, lockTTL: 60_000 },
        lockProvider,
        shutdownTimeout: 30_000,
      }),
    }),
    ProcessManagerModule.forRoot({ isolation: 'worker', handleSignals: false }),
    TitanMetricsModule.forRoot({ appName: 'worker-fleet', storage: { type: 'memory' } }),
  ],
})
export class AppModule {}
```

Adicione seus provedores de tarefas a um módulo de funcionalidade ou a `SchedulerModule.forFeature([...])`.
O exemplo usa histórico de métricas volátil deliberadamente: SQL exige um adaptador, conexão e esquema
explícitos. A persistência do agendador no Redis também precisa de um provedor construído explicitamente
e não transforma handlers em fluxos de trabalho duráveis.

## Uma tarefa agendada coordenada {#a-scheduled-task-exactly-once}

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { Schedulable, Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Injectable()
@Schedulable()
class CleanupTasks {
  @Cron(CronExpression.EVERY_HOUR, { name: 'cleanup:hourly', timezone: 'UTC' })
  async hourlyCleanup() {
    await deleteExpiredRecords(); // application operation with idempotent effects
  }
}
```

Com `distributed.enabled` e `lockProvider` configurados acima, os disparos agendados
competem por uma chave derivada da tarefa e da janela de tempo. O agendador mantém esse
lease até o TTL, em vez de liberá-lo após um handler rápido. Um `@WithDistributedLock`
simples libera no retorno, permitindo que um pod posterior o adquira e execute
novamente na mesma hora. Nenhuma das abordagens garante entrega exactly-once: pausas,
expiração de TTL, efeitos colaterais com falha e um vencedor que travou ainda exigem lógica de recuperação.
O `triggerJob` manual ignora a coordenação de disparos agendados.

## Um pool de workers com uso intensivo de CPU {#a-cpu-bound-worker-pool}

Crie um pool uma vez e reutilize-o entre requisições. O próprio pool é o proxy de
serviço; chame o método público do worker nele:

```typescript
import { Process, Public, ProcessManager } from '@omnitron-dev/titan-pm';

@Process({ name: 'calculation-worker' })
export class CalculationWorker {
  @Public()
  sumSquares(limit: number): number {
    if (!Number.isInteger(limit) || limit < 0 || limit > 100_000) {
      throw new RangeError('limit must be an integer from 0 to 100000');
    }
    let total = 0;
    for (let i = 0; i < limit; i++) total += i * i;
    return total;
  }
}

export async function createCalculationPool(pm: ProcessManager) {
  return pm.pool(CalculationWorker, { size: 2 });
}
```

Mantenha as classes de worker em módulos importáveis seguindo os [requisitos de ponto de
entrada do PM](../modules/pm.mdx). O host interrompe a admissão e aguarda
`pm.shutdown()` enquanto as dependências ainda estão disponíveis. `ProcessManagerModule`
não instala essa ponte de encerramento; `handleSignals: true` é uma opção separada (opt-in).
Não crie um novo pool para cada requisição.

## Notas de integração entre módulos {#cross-module-wiring-notes}

| Ponto de atenção | Comportamento obrigatório |
| --- | --- |
| Coordenação do agendador | Forneça um provedor de lock e habilite o modo distribuído; uma conexão Redis isolada é insuficiente |
| Recuperação de handlers | Registre handlers chamáveis em toda inicialização; a persistência não restaura closures |
| Efeitos de negócio | Armazene idempotência/conclusão de forma transacional; a posse do lease não é um comprovante de conclusão |
| Encerramento do PM | O host aguarda `shutdown`; handlers de sinal são opcionais (opt-in) |
| Limites de recursos | Verifique a aplicação pelo spawner escolhido; `resources.maxCpu` não é uma implementação de cota de CPU |
| Métricas | Forneça rótulos `app` personalizados e instrumentação explícita; configure um adaptador SQL para persistência |

## Checklist de produção {#production-checklist}

- Exercite o caminho de disparo agendado em nós concorrentes, incluindo um detentor de lease travado.
- Verifique a recuperação após reinicialização e a idempotência da própria operação de negócio.
- Registre novamente os handlers na inicialização e observe se as tarefas esperadas foram descobertas.
- Reutilize pools, interrompa a admissão, aguarde o encerramento do PM e só então feche as conexões compartilhadas.
- Verifique o histórico de métricas passando por registro, flush e consulta; cheque erros ou perda de armazenamento.
- Defina limites de recursos no host/contêiner onde uma cota do sistema operacional for necessária.

## Veja também {#see-also}

- [`titan-scheduler`](../modules/scheduler.mdx) — referência completa do agendador
- [`titan-lock`](../modules/lock.mdx) — semântica de lock distribuído
- [`titan-pm`](../modules/pm.mdx) — referência completa do gerenciador de processos
- [Resiliência / Retentativa](../resilience/retry.md) — combine com retentativa para falhas transitórias
