---
sidebar_position: 3
id: "pt-br/titan/decorators/method-traits"
slug: "/pt-br/docs/titan/decorators/method-traits"
title: "Traits de método"
description: "Composição de decoradores em um único método — ordem, semântica e pilhas comuns."
locale: "pt-br"
canonicalId: "titan/decorators/method-traits"
canonicalSha256: "e02e7eb3644a17d1"
---

# Traits de método {#method-traits}

Um "trait de método" é uma preocupação transversal aplicada via decorador.
A maioria dos métodos tem um trait ou nenhum; alguns métodos empilham vários.

## Duas maneiras de expressar a mesma coisa {#two-ways-to-express-the-same-thing}

`@Public(options)` aceita a mesma configuração que `@Auth`,
`@RateLimit`, `@Cache` e `@Audit` definem individualmente. Os dois estilos
são equivalentes.

### Inline (decorador único): {#inline-single-decorator}

```typescript
@Public({
  auth:      { roles: ['admin'] },
  rateLimit: { limit: 10, window: 60_000 },
  cache:     { ttl: 30_000 },
})
async dangerousOp(input: Input) { /* … */ }
```

### Composto (decoradores empilhados): {#composed-stacked-decorators}

```typescript
@Public()
@Auth({ roles: ['admin'] })
@RateLimit({ limit: 10, window: 60_000 })
@Cache({ ttl: 30_000 })
async dangerousOp(input: Input) { /* … */ }
```

Escolha um estilo por projeto. O inline é mais conciso; o composto lê-se de
cima para baixo e agrupa com facilidade.

## A regra de ordem (ao compor) {#the-order-rule-when-composing}

Os decoradores são avaliados **de fora para dentro** na declaração; em tempo
de chamada, eles executam **de dentro para fora**.

```typescript
@Public()                                              //  ← outer, processes last
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, processes first
async dangerousOp(input: Input) { /* … */ }
```

`@Validate` executa primeiro, depois `@RateLimit`, depois `@Auth` e então
`@Public` finaliza o despacho. A ordem em tempo de execução é crítica para
pilhas como "validar antes de limitar a taxa", para que requisições malformadas
não consumam a cota de requisições.

## Pilhas comuns {#common-stacks}

### Endpoint público de leitura {#public-read-endpoint}

```typescript
@Public({
  cache:     { ttl: 30_000 },
  rateLimit: { limit: 100, window: 60_000 },
})
@Validate({ input: IdSchema })
async findById(id: string) { /* … */ }
```

- Cache mais externo — acertos de cache pulam todo o resto.
- Limite de taxa antes da validação.

### Endpoint autenticado de escrita {#authenticated-write-endpoint}

```typescript
@Public({
  auth:      { scopes: ['orders:write'] },
  rateLimit: { limit: 10, window: 60_000 },
})
@Validate({ input: CreateOrderSchema })
async create(input: z.infer<typeof CreateOrderSchema>) { /* … */ }
```

- O limite de taxa se aplica a *todos* os chamadores (autenticados ou não).
- A autenticação impõe um escopo.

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

Métodos internos usam `@Retry`, `@Memoize`, `@Timeout` (de
`/decorators/utility.ts`), etc. — mas não `@Public`, `@Auth` ou
`@RateLimit`, que só fazem sentido na borda da rede.

## Combinando decoradores de ciclo de vida {#combining-lifecycle-decorators}

`@PostConstruct` e `@PreDestroy` marcam métodos para fases do ciclo de vida.
Eles **não** se empilham com traits de método — o método marcado é
executado durante o ciclo de vida, e não como um wrapper para uma chamada comum.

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

Interceptadores personalizados empilham-se de dentro para fora com os integrados.

## Nível de classe vs nível de método {#class-level-vs-method-level}

Muitos traits também suportam aplicação no nível da classe — eles se aplicam a
todo método `@Public` na classe:

```typescript
@Service('orders@1.0.0')
@Auth({ scopes: ['orders:*'] })                          // class-level
@RateLimit({ limit: 100, window: 60_000 })               // class-level
class OrdersService {
  @Public() async list() { /* inherits class-level traits */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })                    // overrides class-level
  async create(input: CreateInput) { /* … */ }
}
```

Decoradores no nível do método **sobrescrevem** os do nível da classe para aquele
método.

## Antipadrões {#anti-patterns}

- **Cache fora de um método protegido por autenticação.** Acertos de cache pulam a
  verificação de autenticação — qualquer pessoa que consiga aquecer o cache pode
  ler seu conteúdo. Coloque `@Auth` fora de `@Cache`, ou faça cache por usuário com
  um `keyGenerator` que inclua a identidade do usuário.
- **Limite de taxa dentro da autenticação.** Usuários mal-intencionados não
  autenticados atingem seu backend de autenticação na taxa máxima. Aplique o limite
  de taxa *antes* da autenticação (ou aplique o limite de taxa no nível da classe
  para cobrir todos os métodos).
- **Validar após o limite de taxa em endpoints leves.** Requisições malformadas
  devem ser rejeitadas antes de consumir a cota de requisições — `@Validate`
  pertence à parte interna (executado primeiro).
- **Empilhar decoradores semelhantes.** `@Cache` e `@Memoize` juntos armazenam a
  mesma chamada em cache duas vezes. Escolha um — `@Cache` para compartilhado,
  `@Memoize` para por instância.

→ Voltar para [Decoradores](./index.md).
