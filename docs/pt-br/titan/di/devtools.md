---
sidebar_position: 9
id: "pt-br/titan/di/devtools"
slug: "/pt-br/docs/titan/di/devtools"
title: "Ferramentas de Desenvolvimento (DevTools)"
description: "Inspecione o contêiner em tempo de execução — grafo de dependências, desempenho e snapshots de estado."
locale: "pt-br"
canonicalId: "titan/di/devtools"
canonicalSha256: "b1704f496d94d44f"
---

# Introspecção do contêiner {#container-introspection}

> **Histórico.** Um depurador experimental `DevToolsServer` / `DevToolsPlugin`
> (com seu próprio protocolo de comunicação) já existiu em
> `src/nexus/devtools.ts`. Ele não tinha consumidores e foi **removido**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` é `false`. Não existe o subcaminho
> `@omnitron-dev/titan/nexus/devtools`. O que permaneceu — e o que esta
> página documenta — é a exportação do grafo de dependências junto com o
> sistema de observadores de ciclo de vida, ambos exportados pelo barrel
> principal `@omnitron-dev/titan/nexus`.

Você ainda pode fazer a introspecção de um contêiner em execução: quais
provedores estão registrados, o que depende do quê, quanto tempo levam as
resoluções e como está o grafo em memória.

## Duas coisas que você pode inspecionar {#two-things-you-can-inspect}

1. **O grafo de dependências** — `Container.exportGraph()` retorna o grafo de
   provedores/dependências, que pode ser renderizado como DOT, Mermaid ou JSON.
2. **Eventos de ciclo de vida** — o sistema de observadores expõe tempos de
   resolução, uso de memória e uma trilha de auditoria.

## O grafo de dependências — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

O contêiner expõe `exportGraph(options?)` diretamente. Ele percorre os
registros do contêiner e retorna um `DependencyGraph` estável (definido em
`src/nexus/dependency-graph.ts`):

```typescript
import {
  exportToMermaid,
  exportToDot,
  exportToJson,
  focusGraph,
} from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

// Optionally slice the graph around one provider ('ancestors' | 'descendants' | 'both'):
const focused = focusGraph(graph, 'OrdersService', 'both');

console.log(exportToMermaid(focused));        // also: exportToDot, exportToJson
```

A mesma exportação sustenta o comando `omnitron inspect <app> --graph`. Os três
formatadores (`exportToDot` / `exportToMermaid` / `exportToJson`) são
exportados pelo barrel do nexus, para que você possa renderizar o grafo com
Graphviz, Mermaid ou enviar o JSON para qualquer lugar.

## Observadores {#observers}

O DevTools é construído sobre o sistema de observação de ciclo de vida do
Nexus. Três observadores integrados são fornecidos em `nexus/lifecycle.ts`:

| Observador              | Finalidade                                              |
| ----------------------- | ------------------------------------------------------- |
| `AuditObserver`         | Auditar todos os eventos de ciclo de vida de provedores |
| `MemoryObserver`        | Rastrear o crescimento de memória por provedor          |
| `PerformanceObserver`   | Rastrear o tempo de resolução                           |

Anexe hooks de resolução diretamente a um `Container` ativo com
`container.on(event, hook)` / `container.off(event, hook)`:

```typescript
import {
  LifecycleEvent,
  type LifecycleEventData,
} from '@omnitron-dev/titan/nexus';

const onBeforeResolve = (data: LifecycleEventData) => {
  // inspect data.token / data.metadata / data.timestamp
};

container.on(LifecycleEvent.BeforeResolve, onBeforeResolve);
// Later:
container.off(LifecycleEvent.BeforeResolve, onBeforeResolve);
```

> **`LifecycleManager` é independente:** Cada `Container` possui um
> `LifecycleManager` privado e não expõe `getLifecycleManager()` nem
> `addObserver()` na versão `v0.4.48`. Instanciar um `new LifecycleManager()`
> independente com `AuditObserver` / `MemoryObserver` / `PerformanceObserver`
> **não** receberá automaticamente eventos de um `Container` existente, a
> menos que você encaminhe os eventos de `container.on(...)` para ele.

Os eventos de resolução são `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) e `ResolveFailed` (`'resolve:failed'`) —
consulte o mapa completo `LifecycleEvent` em `src/nexus/lifecycle.ts` para
eventos de contêiner, instância, módulo, cache, escopo e middleware.

## Orientações para produção {#production-guidance}

Habilite observadores apenas quando:

- Estiver diagnosticando um problema específico (inicialização lenta, suspeita
  de vazamento, resolução misteriosa).
- Estiver executando em um ambiente controlado com folga adicional de recursos.
- Por um período limitado e, em seguida, desabilite-os.

Observadores adicionam trabalho por resolução e retêm dados de eventos,
portanto a sobrecarga não é nula. Processos de longa duração em produção com
observadores detalhados anexados acumularão memória lentamente — anexe-os por
uma janela limitada e remova-os em seguida.

## Antipadrões {#anti-patterns}

- **Deixar observadores detalhados habilitados em produção por padrão.**
  Trata-se de uma ferramenta de diagnóstico, não de um requisito de tempo de
  execução.
- **Usar dados de introspecção para tomar decisões em tempo de execução.** O
  grafo e os dados dos observadores são para *diagnóstico humano*, não para
  leitura pelo código. Se a sua aplicação precisa conhecer o próprio grafo de
  DI em tempo de execução, você provavelmente reinventou a configuração de uma
  forma pior.

→ Voltar para [Visão Geral de DI](./overview.md).
