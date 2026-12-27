---
sidebar_position: 3
id: "pt-br/titan/configuration/validation"
slug: "/pt-br/docs/titan/configuration/validation"
title: "Validação de configuração"
description: "Configuração validada por schema — falhe na inicialização, não às 3 da manhã."
locale: "pt-br"
canonicalId: "titan/configuration/validation"
canonicalSha256: "aa5b9356a2622c13"
---

# Validação de configuração {#configuration-validation}

Um schema tipado para a sua configuração é o ganho de confiabilidade
mais barato que você pode obter. Uma configuração incorreta passa a ser
uma falha na inicialização em vez de uma quebra em tempo de execução
horas depois.

## Definindo um schema {#defining-a-schema}

```typescript
import { z } from '@omnitron-dev/titan/validation';

export const AppConfigSchema = z.object({
  port:        z.number().int().min(1).max(65535),
  environment: z.enum(['development', 'staging', 'production']),
  database: z.object({
    url:  z.string().url(),
    pool: z.object({
      min: z.number().int().nonnegative().default(2),
      max: z.number().int().positive().default(20),
    }),
  }),
  cache: z.object({
    tier:  z.enum(['memory', 'redis']).default('memory'),
    ttlMs: z.number().int().positive().default(60_000),
  }).prefault({}),
  features: z.object({
    enableBilling: z.boolean().default(false),
  }).prefault({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;
```

:::warning{title=".default({}) em um objeto aninhado descarta os valores padrão internos"}

No zod 4, `.default(v)` é um valor padrão de **saída**: quando a chave
está ausente, `v` é retornado como está, sem passar por parsing. Assim,
`z.object({ tier: …default('memory') }).default({})` resulta em `{}` —
os valores padrão internos nunca são executados, e `config.cache.tier` é
`undefined` enquanto o schema indica que não pode ser. O TypeScript
rejeita isso (o valor padrão precisa satisfazer o tipo de saída), e
vale a pena não contornar isso com casts.

`.prefault({})` é o valor padrão de **entrada**: o valor passa por
parsing, então os valores padrão internos se aplicam e você obtém
`{ tier: 'memory', ttlMs: 60000 }`. Escrever o objeto completo —
`.default({ tier: 'memory', ttlMs: 60_000 })` — também funciona, ao custo
de declarar cada valor padrão duas vezes.
:::

Conecte-o à configuração. **`validateOnStartup` é obrigatório** — ele
não possui valor padrão, portanto um schema por si só não é validado
por nada e uma configuração inválida é carregada silenciosamente:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## O que acontece na inicialização {#what-happens-at-boot}

1. As fontes são carregadas e mescladas em um objeto de configuração candidato.
2. O candidato passa por parsing contra o schema.
3. Em caso de sucesso: o resultado tipado é congelado e exposto por meio do
   `ConfigService`.
4. Em caso de falha: `ConfigService.initialize()` lança
   `Errors.badRequest('Configuration validation failed', { errors })`,
   que aparece como um `TitanError` com o código `BAD_REQUEST`. Não
   existe uma classe `ConfigValidationError`.

Cada campo inválido é incluído em `details.errors`, com uma entrada por
issue do Zod:

```typescript
try {
  await app.start();
} catch (err) {
  if (err instanceof TitanError && err.code === ErrorCode.BAD_REQUEST) {
    // [{ path, message, expected, received }, …]
    console.error(err.details.errors);
  }
}
```

```
[
  { path: 'port',          message: 'Expected number, received string', expected: 'number', received: 'string' },
  { path: 'database.url',  message: 'Required',                          expected: 'string', received: 'undefined' },
  { path: 'cache.tier',    message: "Invalid enum value. Expected 'memory' | 'redis', received 'redos'" }
]
```

`path` é o caminho da issue do Zod unido por `.`, de modo que um campo
aninhado aparece como `database.url`. Use isso para falhar rápido no CI:
uma configuração que não valida localmente também não validará em
produção.

Isso só é executado quando tanto `validateOnStartup` quanto `schema`
estão definidos, como acima.

## Valores padrão {#defaults}

Valores padrão no nível do schema (`z.number().default(60_000)`) são
aplicados quando nenhuma fonte fornece o valor. Este é o lugar certo
para um "valor padrão sensato para desenvolvimento":

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Não coloque valores padrão de produção aqui — eles devem vir de
`production.yaml` para que fiquem explícitos.

## Coerção {#coercion}

`@omnitron-dev/titan/validation` expõe o Zod com coerção habilitada
para fontes de variáveis de ambiente. Um campo `z.number()` pode ler seu
valor a partir da string `"3000"` e fazer a coerção. O mesmo vale para
booleanos e datas.

Para um parsing mais rigoroso (em que a fonte precisa fornecer o tipo
correto), use `z.number().strict()` e equivalentes.

## Validação por seção {#per-section-validation}

Você pode validar apenas uma fatia da configuração sem carregar o
schema inteiro:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` faz o parsing do valor em `path` (ou da
configuração inteira quando `path` é omitido) e lança uma exceção se
não corresponder.

Útil em módulos dinâmicos cujas opções são uma subárvore da
configuração global.

## Branded types para segurança {#branded-types-for-safety}

Para valores que nunca devem se converter entre si por acidente (por
exemplo, URLs vs strings comuns), use `.brand` do Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` e `string` agora são tipos distintos; você não pode
passar uma string comum onde um `DatabaseUrl` é esperado. Isso captura
bugs do tipo "esqueci de ler a chave de configuração certa" em nível de
tipo.

## Antipadrões {#anti-patterns}

- **`z.unknown()` em todo lugar.** Anula o propósito. Use tipos
  específicos; se um valor puder ter vários formatos, use uma union.
- **Validar no código em vez de no schema.** Uma verificação em tempo
  de execução no `onInit` é adequada para invariantes derivadas de
  estado (o schema do banco de dados corresponde ao meu código), mas não
  para o formato da configuração — é para isso que o schema existe.
- **Opcional vs valor padrão para valores de produção.** Use valores
  padrão para conveniências de desenvolvimento. Valores de produção
  devem ser obrigatórios para que a ausência de um deles falhe na
  inicialização.
