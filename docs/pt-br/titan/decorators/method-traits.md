---
sidebar_position: 3
id: "pt-br/titan/decorators/method-traits"
slug: "/pt-br/docs/titan/decorators/method-traits"
title: "Traits de Método"
description: "Composição de decorators em um único método — ordem, semântica e pilhas comuns."
locale: "pt-br"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "7dd2a85bbf6ada57"
---

# Traits de Método {#method-traits}

Um "trait de método" é uma preocupação transversal aplicada via decorator.
A maioria dos métodos tem um trait ou nenhum; alguns métodos empilham vários.

## Duas formas de expressar a mesma coisa {#two-ways-to-express-the-same-thing}

`@Public(options)` aceita os mesmos metadados que `@Auth`, `@RateLimit` e
`@Cache` definem individualmente (não existe um decorator `@Audit`; `audit` e
`prefetch` existem apenas como chaves de metadados dentro de `@Public(options)`).

> **Nota sobre aplicação em tempo de execução:** O Netron aplica `@Auth` / `@Public({ auth })`,
> `transports`, `readonly` e `holds` durante o despacho. `@RateLimit`, `@Cache`,
> `audit` e `prefetch` de `@omnitron-dev/titan/decorators` apenas armazenam
> metadados do Reflect — o Netron **não** aplica limites de taxa nem cache de resposta
> a partir deles. Aplique limites de taxa via `TransportRequestLimiter`, middleware HTTP
> ou `@omnitron-dev/titan-ratelimit`, e use `@omnitron-dev/titan-cache` para
> cache compartilhado.

### Inline (decorator único): {#inline-single-decorator}

```typescript
@Public({
  auth:       { roles: ['admin'] },
  transports: ['http', 'ws'],
})
async dangerousOp(input: Input) { /* … */ }
```

### Composto (decorators empilhados): {#composed-stacked-decorators}

```typescript
@Public({ transports: ['http', 'ws'] })
@Auth({ roles: ['admin'] })
async dangerousOp(input: Input) { /* … */ }
```

Escolha um estilo por projeto. O inline é mais conciso; o composto é lido de cima para baixo
e agrupa com facilidade.

## A regra de ordem (ao compor) {#the-order-rule-when-composing}

Decorators de metadados (`@Public`, `@Auth`, `@Validate`, `@RateLimit`, `@Cache`)
apenas chamam `Reflect.defineMetadata(...)` — reordená-los **não** altera
a ordem de execução no momento da chamada, que é controlada pelo pipeline de
requisição fixo do Netron (admissão de transporte → autenticação/autorização → validação
de entrada de `@Contract` em nível de classe → invocação do método). Lembre-se de que `@Validate` só é executado quando encapsulado via
`new ValidationMiddleware(new ValidationEngine())`; para validação automática de entrada
RPC no Netron, anexe um `@Contract` em nível de classe acima de `@Service`.

Interceptadores de encapsulamento (`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`,
`@Monitor`, `@Deprecated` e decorators personalizados com `createMethodInterceptor`)
substituem `descriptor.value`: o TypeScript aplica decorators de baixo para cima, portanto o
wrapper mais externo é executado **primeiro** na entrada da chamada e por **último** no retorno.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })                // wrapper: outermost enters first
@Retry({ attempts: 2, delay: 100 })    // wrapper: runs inside Timeout
async dangerousOp(input: Input) { /* … */ }
```

## Pilhas comuns {#common-stacks}

### Endpoint público de leitura {#public-read-endpoint}

```typescript
@Public()
@Validate({ input: IdSchema })
async findById(id: string) {
  return this.cache.getOrSet(`user:${id}`, () => this.repo.findById(id), 30_000);
}
```

### Endpoint autenticado de escrita {#authenticated-write-endpoint}

```typescript
@Public({
  auth: { scopes: ['orders:write'] },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- Aplique orçamentos de taxa por transporte/cliente com `TransportRequestLimiter` ou
  `@omnitron-dev/titan-ratelimit`.
- `@Auth` aplica o escopo necessário antes de o handler ser executado.

### Endpoint exclusivo para administradores {#admin-only-endpoint}

```typescript
@Public({ auth: { roles: ['admin'] } })
@Validate({ input: InputSchema })
async resetDatabase(input: Input) { /* … */ }
```

Sem limite de taxa — operações administrativas são deliberadas e pouco frequentes.
Sem cache — operações administrativas devem sempre ser executadas.

### Método interno (não RPC) {#internal-method-not-rpc}

```typescript
// No @Public — not exposed.
@Retry({ attempts: 3, delay: 100 })
async fetchFromUpstream(id: string) { /* … */ }
```

Métodos internos usam `@Retry`, `@Retryable`, `@Memoize`, `@Timeout` (todos
exportados de `@omnitron-dev/titan/decorators`) — não `@Public` nem `@Auth`,
que se aplicam na fronteira RPC.

## Combinando decorators de ciclo de vida {#combining-lifecycle-decorators}

`@PostConstruct` e `@PreDestroy` marcam métodos para fases do ciclo de vida.
Eles **não** se empilham com traits de método — o método marcado é
executado durante o ciclo de vida, não como um wrapper para uma chamada comum.

```typescript
// Wrong — @Memoize on a lifecycle hook.
@PostConstruct()
@Memoize()
async warm() { /* … */ }
```

Se você precisar de memoização no trabalho de ciclo de vida, extraia o auxiliar
memoizado:

```typescript
@PostConstruct()
async warm() {
  this.dictionary = await this.loadDictionary();
}

@Memoize()
private async loadDictionary() { /* … */ }
```

## Traits personalizados via `createMethodInterceptor` {#custom-traits-via-createmethodinterceptor}

Se você precisar de um trait que os integrados não cobrem, escreva o seu próprio:

```typescript
import { createMethodInterceptor } from '@omnitron-dev/titan/decorators';

const AuditLog = createMethodInterceptor<{ resource: string }>(
  'AuditLog',
  async (originalMethod, args, context) => {
    const result = await originalMethod(...args);
    auditLog.append({
      resource: context.options?.resource,
      method:   context.propertyKey,
      args,
      at: Date.now(),
    });
    return result;
  },
);
```

Uso:

```typescript
@Public()
@AuditLog({ resource: 'orders' })
async create(input: Input) { /* … */ }
```

Interceptadores personalizados são empilhados de dentro para fora junto com os integrados.

## Nível de classe vs. nível de método {#class-level-vs-method-level}

`@Auth`, `@RateLimit` e `@Cache` são **apenas decorators de método** — aplicá-los
a uma classe falha na compilação do TypeScript e grava metadados que o leitor de métodos
do Netron nunca consulta. Padrões para todo o serviço pertencem a `@Service(...)`
(por exemplo, `transports` ou `contract`) ou ao middleware do Netron, enquanto a
autorização por método vai diretamente em cada método `@Public()`.

> **Os tipos da opção de transporte diferem:** `@Service({ transports })` recebe
> **instâncias** de `ITransport[]` (passar strings lança `BadRequest` no momento da
> decoração da classe), enquanto `@Public({ transports })` recebe nomes de
> transporte `string[]`.

```typescript
import { Auth, Public, Service } from '@omnitron-dev/titan/decorators';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { WebSocketTransport } from '@omnitron-dev/titan/netron/transport/websocket';

@Service({
  name: 'orders',
  version: '1.0.0',
  transports: [new HttpTransport(), new WebSocketTransport()],
})
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* ... */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* ... */ }
}
```

## Antipadrões {#anti-patterns}

- **Aplicar `@Auth` ou `@RateLimit` a uma classe.** Ambos são decorators
  exclusivos de método; coloque `@Auth` em cada método `@Public()` protegido.
- **Confiar apenas nos metadados de `@RateLimit` / `@Cache` para aplicação.**
  Nenhum dos dois é executado em tempo de execução no Netron; use `TransportRequestLimiter` /
  `@omnitron-dev/titan-ratelimit` e `@omnitron-dev/titan-cache` em vez disso.
- **Assumir que a ordem de declaração dos decorators reordena o pipeline do Netron.**
  Decorators de metadados (`@Public`, `@Auth`, `@Validate`) não encapsulam o método;
  apenas wrappers de `createMethodInterceptor` são empilhados por ordem.
- **Compartilhar `@Memoize` por instância entre entidades autenticadas.**
  `@Memoize` usa como chave exclusivamente os argumentos serializados — nunca o use em métodos
  cujos resultados variam conforme a identidade do chamador sem incluir a entidade na
  chave.

→ Voltar para [Decorators](./index.md).
