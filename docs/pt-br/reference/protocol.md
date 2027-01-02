---
id: "pt-br/reference/protocol"
slug: "/pt-br/docs/reference/protocol"
title: "Protocolo e primitivas HTTP"
description: "Contratos de transmissão e mecanismos HTTP compartilhados usados pelo servidor e pelos clientes no navegador."
locale: "pt-br"
canonicalId: "reference/protocol"
canonicalSha256: "50882cacf7f5ad0e"
---

# Protocolo e primitivas HTTP {#protocol-and-http-primitives}

Dois pacotes mantêm definições compartilhadas pelo Titan e pelo cliente no navegador. A maioria das aplicações usa as APIs de nível mais alto do [servidor](../titan/netron.md) e do [cliente](../frontend/netron/browser.md). Esses pacotes são importantes ao construir um adaptador, inspecionar o contrato de transmissão ou diagnosticar compatibilidade.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Família de exportações | Finalidade |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contratos de serviço tipados com fonte única de verdade compartilhados entre `@Service(...)`, `netron-browser` e `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Geração de identificadores e seu limite de transmissão |
| `Definition`, `Reference` | Definições de serviço e referências remotas |
| `ServiceContract`, `ServiceMetadata`, `ServiceMetadataWithContract`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipos compartilhados de descrição de serviço |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Construção de pacotes, códigos de operação e tipos de stream |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Nomes explícitos de tarefas de transmissão compartilhados entre Titan e peers do navegador para que builds minificados preservem os nomes de roteamento |
| `RemoteSubscriptions` | Coordenador compartilhado de assinaturas por conexão usado pelo `RemotePeer` do Titan e pelo `WebSocketPeer` do navegador: agrupa ouvintes concorrentes em um único `subscribe` remoto, confirma pacotes `emit` recebidos antes da aceitação e enfileira até `1000` eventos pendentes (`maxQueued`) para reprodução ordenada, descarta eventos enfileirados em caso de recusa, encaminha erros de reprodução para `onReplayError` e limpa/rejeita operações pendentes ao desconectar |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taxonomia de erros, decodificação de respostas de erro HTTP e auxiliares de atraso de `Retry-After` compartilhados por ambas as extremidades |
| `TitanError`, `AggregateError`, `ErrorPool` | Falhas estruturadas (`TitanError.responseStatus` mantém o status bruto de transporte HTTP separadamente do `httpStatus` mapeado, excluído dos envelopes RPC de transmissão) |
| `createError`, `ensureError`, `isErrorCode` | Construção e refinamento de tipos de erros |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Classificação para chamadores e transportes |
| `getErrorName`, `getDefaultMessage` | Nomes estáveis e mensagens de fallback |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

O pacote não tem dependências de tempo de execução. Ele é mais do que um conjunto de constantes numéricas: definições de serviço, formatos de pacote e a hierarquia de erros também são compartilhados. Consulte o [índice da API](./api-index.mdx) para ver as exportações exatas na árvore de código-fonte atual.

Um pacote compatível não estabelece autenticação nem valida um payload de negócios. Mantenha essas responsabilidades em seus limites documentados. Não atribua significados privados a um código de operação existente; ambos os peers precisam concordar com qualquer extensão de protocolo.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Exportação | Responsabilidade |
| --- | --- |
| `HttpCacheManager` | Mecânica compartilhada de cache HTTP: `scope` de geração rotacionado em `clear()`, agrupamento single-flight correspondente à política em `getShared()` com guarda de vivacidade `canContinue`, `captureEntry()`, remoção em ordem de escrita por `maxEntries` + `maxSizeBytes` (ignorando entradas individuais acima do limite) e desvinculação de invalidação em andamento |
| `RetryManager` | Retentativas e disjuntor com janela deslizante: exige `idempotent: true` para HTTP `429`, bem como `408`, `5xx`, resets e timeouts (respeitando `retryDelayFloorMs` até `maxDelay` e `2_147_483_647` ms), valida limites de temporizador com `RangeError`, isola exceções de observadores e cerca sondas de meio-aberto |
| `QueryBuilder` | Configuração fluente de consultas: cria um snapshot das opções e clona `methodInput` para retentativas ou atualizações com `.background(interval)`, rejeita `.optimistic()` + `.background()`, limita `.dedupe(intentId)` a transporte/escopo de cache/serviço/método/intenção/otimista (nunca deduplicando escritas otimistas apenas pela chave de cache) e aplica `.invalidateOn(tags)` em caso de sucesso |
| `ConfigurableProxy` | Configuração fluente de requisições em torno de um executor |
| `IHttpRequestExecutor` | Contrato de adaptador para executar uma requisição configurada |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipos de requisição compartilhados por adaptadores |
| `HttpCoreLogger` | Contrato mínimo de registro de logs |

Os tipos complementares incluem `CacheOptions`, `CacheStats`, `RetryOptions`, `RetryStats`, `CircuitBreakerOptions` e `QueryOptions` (observe que `QueryOptions.customMiddleware` é declarado no tipo, mas não é implementado em tempo de execução na `v0.4.51`).
Este ponto de entrada não exporta um `RequestBatcher`.

Prefira a [interface HTTP do cliente de navegador](../frontend/netron/browser.md), a menos que você esteja implementando um executor. Defina a responsabilidade pela invalidação de cache, cancelamento e descarte. Só faça retentativas em uma requisição com efeitos colaterais quando o contrato de idempotência da operação permitir.

## Atualize o servidor e o cliente de forma deliberada {#upgrade-server-and-client-deliberately}

Fixe as dependências da aplicação e preserve o lockfile. Compile contra o contrato pretendido e, em seguida, exercite uma chamada real e um ciclo completo de erro. Clientes já implantados não adquirem um novo contrato quando o servidor é recompilado. Consulte [compatibilidade](./compatibility.md) e [serialização](../titan/netron/serialization.md).
