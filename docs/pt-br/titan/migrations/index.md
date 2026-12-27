---
sidebar_position: 1
id: "pt-br/titan/migrations/index"
slug: "/pt-br/docs/titan/migrations"
title: "Guias de migração"
description: "Mova um serviço existente para o Titan — uma responsabilidade por vez."
locale: "pt-br"
canonicalId: "titan/migrations/index"
canonicalSha256: "088d37878bc1b182"
---

# Guias de migração {#migration-guides}

Vindo de outro framework ou de uma stack Node personalizada? Estes guias cobrem os pontos de partida mais comuns e mostram como é a peça equivalente no Titan.

O conselho que vale para todos eles: **migre uma responsabilidade por vez**. Não tente converter toda a base de código para o Titan em um único PR. Comece com uma destas opções:

- Um novo módulo de funcionalidade — escreva-o no estilo do Titan; todo o restante permanece onde está.
- Uma responsabilidade existente (autenticação, métricas, agendamento) — substitua apenas isso, deixando a lógica de negócio intacta.
- A camada de bootstrap — mova o ponto de entrada da aplicação para o `Application.create` do Titan; mantenha seus serviços existentes como provedores `@Injectable`.

## Guias {#guides}

| Origem                                            | O que você mantém, o que você substitui                                                                |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| [Do NestJS](./from-nestjs.md)                     | A maioria dos conceitos mapeia 1:1; as diferenças são os nomes dos decorators, `Netron` para RPC e o ciclo de vida |
| [Do Express / Fastify puro](./from-express.md)    | Adicione estrutura: sistema de módulos, contêiner de DI, ciclo de vida, RPC tipado                     |
| [Do prom-client](./from-prom-client.md)           | Substitua apenas a camada de métricas — mantenha todo o resto                                          |

## Padrões comuns independentemente da origem {#common-patterns-regardless-of-source}

### Strangler fig — módulo por módulo {#strangler-fig--module-by-module}

A estratégia de migração mais segura é o padrão **strangler fig**:

```mermaid
flowchart LR
  subgraph T0["Today"]
    Old1[Legacy: auth]
    Old2[Legacy: orders]
    Old3[Legacy: payments]
    Old4[Legacy: notifications]
  end

  subgraph W1["Week 1"]
    New1[Titan: auth]
    Old2b[Legacy: orders]
    Old3b[Legacy: payments]
    Old4b[Legacy: notifications]
  end

  subgraph W4["Week 4"]
    New1c[Titan: auth]
    New2c[Titan: orders]
    Old3c[Legacy: payments]
    Old4c[Legacy: notifications]
  end

  subgraph W12["Week 12"]
    New1d[Titan: auth]
    New2d[Titan: orders]
    New3d[Titan: payments]
    New4d[Titan: notifications]
  end

  T0 --> W1 --> W4 --> W12
```

Em cada ponto de verificação, a aplicação inicializa, os testes passam e a produção continua no ar.

### Integração na inicialização {#boot-time-bridging}

Se a sua aplicação legada tiver seu próprio bootstrap, envolva-a com `Application.create({ providers: [...] })` do Titan:

```typescript
import { Application } from '@omnitron-dev/titan';
import { existingService } from './legacy/services.js';

const app = await Application.create({
  providers: [
    [EXISTING_SERVICE_TOKEN, { useValue: existingService }],
  ],
  modules: [
    NewFeatureModule,                          // new code lives here
  ],
});

await app.start();
```

O código legado continua funcionando; novos módulos do Titan podem usar `@Inject` nele; você migra no seu próprio ritmo.

### Pontes bidirecionais {#two-way-bridges}

Um serviço do Titan pode chamar uma função legada; uma função legada pode chamar um serviço do Titan por meio do contêiner. Use isso para migrar incrementalmente sem duplicar lógica.

```typescript
// In a Titan service:
constructor(@Inject(LEGACY_PAYMENT_TOKEN) private readonly pay: any) {}

// Or from legacy code:
const titanService = container.resolve(NewService);
await titanService.doSomething();
```

## Testes durante a migração {#testing-during-migration}

Execute o novo código sob os mesmos testes de integração do código legado. Se você puder substituir implementações na DI, poderá:

1. Executar os testes contra a implementação legada — tudo verde.
2. Trocar a vinculação de DI para a implementação do Titan — reexecutar os testes — tudo verde.
3. Excluir o código legado.

Isso detecta desvios comportamentais imediatamente.

## Veja também {#see-also}

- [Boas Práticas / Estruturando serviços](../best-practices/structuring-services.md) — onde ficam os serviços no estilo Titan
- [Sistema de módulos / Definindo módulos](../modules-system/defining-modules.md) — a nova unidade de composição
- [Testes](../testing/overview.md) — como verificar a migração
