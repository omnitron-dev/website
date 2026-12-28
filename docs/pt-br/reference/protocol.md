---
id: "pt-br/reference/protocol"
slug: "/pt-br/docs/reference/protocol"
title: "Primitivas de protocolo e HTTP"
description: "Contratos de transmissão compartilhados e mecanismos HTTP usados pelo servidor e pelos clientes de navegador."
locale: "pt-br"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# Primitivas de protocolo e HTTP {#protocol-and-http-primitives}

Dois pacotes armazenam definições compartilhadas pelo Titan e pelo cliente de navegador.
A maioria das aplicações usa as APIs de nível mais alto de
[servidor](../titan/netron.md) e [cliente](../frontend/netron/browser.md).
Esses pacotes são importantes ao construir um adaptador, inspecionar o contrato de transmissão
ou diagnosticar compatibilidade.

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| Família de exportações | Finalidade |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | Contratos de serviço tipados como fonte única de verdade compartilhados entre `@Service(...)`, `netron-browser` e `netron-react` |
| `Uid`, `uuid`, `MAX_UID_VALUE` | Geração de identificadores e seu limite de transmissão |
| `Definition`, `Reference` | Definições de serviço e referências remotas |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | Tipos compartilhados de descrição de serviço |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | Construção de pacotes, códigos de operação e tipos de stream |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | Taxonomia de erros e decodificação de respostas de erro HTTP compartilhadas por ambas as pontas |
| `TitanError`, `AggregateError`, `ErrorPool` | Falhas estruturadas |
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

O pacote não tem dependências de tempo de execução. Ele é mais do que um conjunto de
constantes numéricas: definições de serviço, formatos de pacote e a hierarquia de erros
também são compartilhados. Consulte o [índice da API](./api-index.mdx) para ver as exportações
exatas na árvore de código atual.

Um pacote compatível não estabelece autenticação nem valida um
payload de negócio. Mantenha essas responsabilidades em seus limites documentados.
Não atribua significados privados a um código de operação existente; ambos os pares
devem concordar com qualquer extensão do protocolo.

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| Exportação | Responsabilidade |
| --- | --- |
| `HttpCacheManager` | Mecânica compartilhada de cache HTTP |
| `RetryManager` | Retentativas e comportamento de circuit-breaker |
| `QueryBuilder` | Configuração de consultas |
| `ConfigurableProxy` | Configuração fluente de requisições em torno de um executor |
| `IHttpRequestExecutor` | Contrato de adaptador para executar uma requisição configurada |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | Tipos de requisição compartilhados por adaptadores |
| `HttpCoreLogger` | Contrato mínimo de registro de logs |

Os tipos complementares incluem `CacheOptions`, `CacheStats`, `RetryOptions`,
`RetryStats`, `CircuitBreakerOptions` e `QueryOptions`.
Este ponto de entrada não exporta um `RequestBatcher`.

Dê preferência à [interface HTTP do cliente de navegador](../frontend/netron/browser.md),
a menos que você esteja implementando um executor. Defina a responsabilidade pela
invalidação de cache, cancelamento e descarte. Só repita uma requisição com efeitos
colaterais quando o contrato de idempotência da operação permitir.

## Atualize servidor e cliente de forma deliberada {#upgrade-server-and-client-deliberately}

Fixe as dependências da aplicação e preserve o lockfile. Compile contra
o contrato pretendido e, em seguida, exercite uma chamada real e um ciclo completo de erro.
Clientes já implantados não adquirem um novo contrato quando o servidor
é recompilado. Consulte [compatibilidade](./compatibility.md) e
[serialização](../titan/netron/serialization.md).
