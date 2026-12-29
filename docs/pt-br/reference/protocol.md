---
id: "pt-br/reference/protocol"
slug: "/pt-br/docs/reference/protocol"
title: "Primitivas de protocolo e HTTP"
description: "Contratos de comunicação compartilhados e mecanismos HTTP usados pelo servidor e pelos clientes de navegador."
locale: "pt-br"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# Primitivas de protocolo e HTTP {#protocol-and-http-primitives}

Dois pacotes mantêm definições compartilhadas pelo Titan e pelo cliente de navegador.
A maioria das aplicações usa as APIs de mais alto nível do
[servidor](../titan/netron.md) e do [cliente](../frontend/netron/browser.md).
Esses pacotes são relevantes quando você está construindo um adaptador,
inspecionando o contrato de comunicação ou diagnosticando compatibilidade.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Família de exportações | Finalidade |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contratos de serviço tipados como fonte única de verdade compartilhados entre `@Service(...)`, `netron-browser` e `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Geração de identificadores e seu limite de transmissão |
| `Definition`, `Reference` | Definições de serviço e referências remotas |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipos compartilhados de descrição de serviço |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Construção de pacotes, códigos de operação e tipos de stream |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | Taxonomia de erros, decodificação de respostas de erro HTTP e auxiliares de atraso `Retry-After` compartilhados por ambas as pontas |
| `TitanError`, `AggregateError`, `ErrorPool` | Falhas estruturadas (`TitanError.responseStatus` mantém o status bruto de transporte HTTP separadamente de `httpStatus` mapeado, excluído dos envelopes de comunicação RPC) |
| `createError`, `ensureError`, `isErrorCode` | Construção e refinamento de erros |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | Classificação para chamadores e transportes |
| `getErrorName`, `getDefaultMessage` | Nomes estáveis e descrições de fallback |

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

O pacote não possui dependências de runtime. Ele é mais do que um conjunto de
constantes numéricas: definições de serviço, formatos de pacote e a hierarquia
de erros também são compartilhados. Consulte o [índice da API](./api-index.mdx)
para obter as exportações exatas na árvore de código-fonte atual.

Um pacote compatível não estabelece autenticação nem valida um payload de
negócios. Mantenha essas responsabilidades em seus limites documentados.
Não atribua significados privados a um código de operação existente; ambos os
pares devem concordar com qualquer extensão do protocolo.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Exportação | Responsabilidade |
| --- | --- |
| `HttpCacheManager` | Mecânica compartilhada de cache HTTP: `scope` de geração rotacionado em `clear()`, coalescência single-flight com correspondência de política em `getShared()` com guarda de vivacidade `canContinue`, `captureEntry()`, despejo em ordem de escrita `maxEntries` + `maxSizeBytes` (ignorando entradas únicas acima do limite) e desvinculação de invalidação em andamento |
| `RetryManager` | Retentativas e disjuntor em janela deslizante: exige `idempotent: true` para HTTP `429`, bem como `408`, `5xx`, resets e timeouts (respeitando `retryDelayFloorMs` até `maxDelay` e `2_147_483_647` ms), valida limites de temporizador com `RangeError`, isola exceções de observadores e cerca sondas em estado meio-aberto |
| `QueryBuilder` | Configuração fluente de consultas: cria snapshots das opções e clona `methodInput` para retentativas ou atualizações com `.background(interval)`, rejeita `.optimistic()` + `.background()`, define o escopo de `.dedupe(intentId)` para transporte/escopo de cache/serviço/método/intenção/otimista (nunca deduplicando escritas otimistas apenas pela chave de cache) e aplica `.invalidateOn(tags)` em caso de sucesso |
| `ConfigurableProxy` | Configuração fluente de requisições em torno de um executor |
| `IHttpRequestExecutor` | Contrato de adaptador para executar uma requisição configurada |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipos de requisição compartilhados por adaptadores |
| `HttpCoreLogger` | Contrato mínimo de logging |

Os tipos complementares incluem `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` e `QueryOptions`.
Este ponto de entrada não exporta um `RequestBatcher`.

Prefira a [interface HTTP do cliente de navegador](../frontend/netron/browser.md),
a menos que você esteja implementando um executor. Defina a responsabilidade por
invalidação de cache, cancelamento e descarte. Só tente novamente uma requisição
com efeitos colaterais quando o contrato de idempotência da operação permitir.

## Atualize servidor e cliente deliberadamente {#upgrade-server-and-client-deliberately}

Fixe as dependências da aplicação e preserve o arquivo de lock. Compile contra
o contrato pretendido e, em seguida, exercite uma chamada real e um ciclo
completo de ida e volta de erro. Clientes já implantados não adquirem um novo
contrato quando o servidor é recompilado. Veja
[compatibilidade](./compatibility.md) e
[serialização](../titan/netron/serialization.md).
