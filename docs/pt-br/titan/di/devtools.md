---
sidebar_position: 9
id: "pt-br/titan/di/devtools"
slug: "/pt-br/docs/titan/di/devtools"
title: "Ferramentas de Desenvolvimento"
description: "Inspecione o contêiner em tempo de execução — grafo de dependências, desempenho e snapshots de estado."
locale: "pt-br"
canonicalId: "titan/di/devtools"
canonicalSha256: "4eab4b0ec2a7a95f"
---

# Introspecção do Contêiner {#container-introspection}

> **Histórico.** Um depurador experimental `DevToolsServer` / `DevToolsPlugin`
> (com seu próprio protocolo de rede) existiu anteriormente em
> `src/nexus/devtools.ts`. Ele não tinha consumidores e foi **removido**
> (NX-5); `NEXUS_FEATURES.DEVTOOLS` é `false`. Não há subcaminho
> `@omnitron-dev/titan/nexus/devtools`. O que permaneceu — e
> o que esta página documenta — é a exportação do grafo de dependências junto com o
> sistema de observadores de ciclo de vida, ambos fornecidos a partir do
> barrel principal `@omnitron-dev/titan/nexus`.

Você ainda pode fazer introspecção em um contêiner em execução: quais provedores estão
registrados, o que depende de quê, quanto tempo levam as resoluções e como está o
grafo em memória.

## Duas coisas que você pode inspecionar {#two-things-you-can-inspect}

1. **O grafo de dependências** — `Container.exportGraph()` retorna o
   grafo de provedores/dependências, renderizável como DOT, Mermaid ou JSON.
2. **Eventos de ciclo de vida** — o sistema de observadores expõe tempos de
   resolução, memória e uma trilha de auditoria.

## O grafo de dependências — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

O contêiner expõe `exportGraph(options?)` diretamente. Ele percorre os
registros do contêiner e retorna um `DependencyGraph` estável
(definido em `src/nexus/dependency-graph.ts`):

```typescript
import { exportToMermaid, exportToDot, exportToJson } from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

console.log(exportToMermaid(graph));          // also: exportToDot, exportToJson
```

A mesma exportação dá suporte a `omnitron inspect <app> --graph`. Os três
formatadores (`exportToDot` / `exportToMermaid` / `exportToJson`) são
exportados do barrel nexus, permitindo renderizar o grafo com
Graphviz, Mermaid ou redirecionar o JSON para qualquer lugar.

## Observadores {#observers}

As ferramentas de inspeção baseiam-se no sistema de observação de ciclo de vida do Nexus. Três
observadores integrados são fornecidos em `nexus/lifecycle.ts`:

| Observador              | Finalidade                                           |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver`         | Audita todo evento de ciclo de vida de provedor      |
| `MemoryObserver`        | Acompanha o crescimento de memória por provedor      |
| `PerformanceObserver`   | Acompanha o tempo de resolução                       |

Anexe observadores via `LifecycleManager`:

```typescript
import {
  LifecycleManager,
  AuditObserver,
  PerformanceObserver,
  type LifecycleEvent,
  type LifecycleEventData,
  type LifecycleObserver,
} from '@omnitron-dev/titan/nexus';

const manager = new LifecycleManager();
manager.addObserver(new AuditObserver());
manager.addObserver(new PerformanceObserver());

manager.on(LifecycleEvent.BeforeResolve, (data: LifecycleEventData) => {
  // …
});
```

Os eventos de resolução são `BeforeResolve` (`'resolve:before'`),
`AfterResolve` (`'resolve:after'`) e `ResolveFailed`
(`'resolve:failed'`) — veja o mapa completo de `LifecycleEvent` em
`src/nexus/lifecycle.ts` para eventos de contêiner, instância, módulo, cache,
escopo e middleware.

## Orientações para produção {#production-guidance}

Habilite observadores apenas quando:

- Estiver diagnosticando um problema específico (inicialização lenta, suspeita de vazamento,
  resolução inexplicável).
- Estiver executando em um ambiente controlado com margem de recursos extra.
- Por um período limitado, desabilitando em seguida.

Observadores adicionam trabalho por resolução e retêm dados de eventos, portanto a
sobrecarga não é zero. Processos de produção de longa duração com observadores
detalhados anexados acumularão memória lentamente — anexe-os por uma
janela limitada e depois remova-os.

## Antipadrões {#anti-patterns}

- **Deixar observadores detalhados ligados em produção por padrão.**
  Trata-se de ferramental de diagnóstico, não de um requisito de tempo de execução.
- **Usar dados de introspecção para tomar decisões em tempo de execução.** Os dados do grafo
  e dos observadores são para *diagnóstico por humanos*, não para leitura pelo código.
  Se sua aplicação precisa conhecer seu próprio grafo de DI em tempo de execução,
  você provavelmente reinventou configuração de uma forma pior.

→ Voltar para [Visão Geral de DI](./overview.md).
