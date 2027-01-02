---
sidebar_position: 3
id: "pt-br/titan/configuration/validation"
slug: "/pt-br/docs/titan/configuration/validation"
title: "Validação de Configuração"
description: "Configuração verificada por esquema — falhe na inicialização, não às 3h da manhã."
locale: "pt-br"
canonicalId: "titan/configuration/validation"
canonicalSha256: "fe27845eded521eb"
---

# Validação de Configuração {#configuration-validation}

Um esquema tipado para a sua configuração é o ganho de confiabilidade mais barato que você pode obter. Uma configuração incorreta passa a ser uma falha na inicialização, em vez de uma quebra em tempo de execução horas depois.

## Definindo um esquema {#defining-a-schema}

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

:::warning{title=".default({}) em um objeto aninhado descarta os padrões internos"}

No zod 4, `.default(v)` é um valor padrão de **saída**: quando a chave está ausente, `v` é retornado como está, sem passar por parsing. Portanto, `z.object({ tier: …default('memory') }).default({})` resulta em `{}` — os padrões internos nunca são executados e `config.cache.tier` fica `undefined`, embora o esquema pareça garantir o contrário. O TypeScript rejeita isso (o valor padrão deve satisfazer o tipo de saída), e vale a pena não contornar esse erro com type casts.

`.prefault({})` é o valor padrão de **entrada**: o valor passa por parsing, então os padrões internos são aplicados e você obtém `{ tier: 'memory', ttlMs: 60000 }`. Escrever o objeto completo — `.default({ tier: 'memory', ttlMs: 60_000 })` — também funciona, ao custo de declarar cada padrão duas vezes.
:::

Conecte-o na configuração. **`validateOnStartup` é obrigatório** — ele não tem valor padrão, portanto um esquema por si só não é analisado por nada e uma configuração inválida é carregada silenciosamente:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  validateOnStartup: true,
  sources: [...],
})
```

## O que acontece na inicialização {#what-happens-at-boot}

1. As fontes são carregadas e mescladas em um objeto de configuração candidato.
2. Quando tanto `validateOnStartup: true` quanto `schema` estão definidos,
   `ConfigService.onInit()` valida a configuração mesclada contra o esquema
   (observação: `ConfigValidatorService` executa `schema.parse(config)` para verificar
   a validade e descarta a cópia analisada — ele **não** congela `this.config`
   e **não** grava valores `.default()` / `.prefault({})` do Zod de volta no
   armazenamento bruto do `ConfigService`).
3. Em caso de sucesso: a configuração carregada é exposta via `ConfigService` (use
   `config.getTyped(AppConfigSchema)` ou `ConfigModule.forFeature(name, schema)`
   para obter o objeto analisado pelo Zod com os padrões do esquema aplicados).
4. Em caso de falha: `ConfigService.onInit()` lança
   `Errors.badRequest('Configuration validation failed', { errors })`,
   que aparece como um `TitanError` com o código `BAD_REQUEST`. Não existe
   uma classe `ConfigValidationError`.

Cada campo inválido é incluído em `details.errors`, uma entrada por problema do Zod:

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

`path` é o caminho do problema do Zod unido com `.`, portanto um campo aninhado fica como `database.url`. Use isso para falhar rápido no CI: uma configuração que não valida localmente também não validará em produção.

Isso é executado apenas quando tanto `validateOnStartup` quanto `schema` estão definidos, como mostrado acima.

## Valores padrão {#defaults}

Os padrões no nível do esquema (`z.number().default(60_000)`) são aplicados ao ler por meio de
`config.getTyped(schema, path?)` ou `ConfigModule.forFeature(name, schema)`
(a validação na inicialização por si só não grava os padrões do Zod de volta nas consultas brutas de
`config.get(...)` — passe um argumento de fallback para `config.get(path, fallback)`,
use `ConfigModule.forRoot({ defaults })` quando `sources` for omitido ou coloque
`{ type: 'object', data: { ... } }` como a primeira entrada ao especificar `sources` explicitamente). Este é o lugar certo para um "padrão sensato para desenvolvimento":

```typescript
cache: z.object({
  ttlMs: z.number().int().positive().default(60_000),
})
```

Não coloque padrões de produção aqui — eles devem vir de `production.yaml` para que fiquem explícitos.

## Coerção {#coercion}

`@omnitron-dev/titan/validation` reexporta o Zod padrão (`export { z } from 'zod'`)
sem um wrapper de coerção personalizado. Em vez disso, `ConfigLoaderService.parseEnvValue()`
faz o pré-parsing de strings de variáveis de ambiente para booleanos (`true` / `false`),
inteiros/floats, `null` e arrays/objetos JSON — assim, um campo `z.number()` ou
`z.boolean()` recebe o tipo primitivo já analisado a partir de uma fonte `env`. Datas
**não** são analisadas automaticamente por `parseEnvValue()` (elas permanecem como strings, a menos que o seu
esquema use `z.coerce.date()`).

## Validação por seção {#per-section-validation}

Você pode validar apenas uma fatia da configuração sem carregar o esquema inteiro:

```typescript
const cacheConfig = this.config.getTyped<CacheConfig>(CacheConfigSchema, 'cache');
//      ^? CacheConfig (z.infer<typeof CacheConfigSchema>)
```

`getTyped<T>(schema, path?)` analisa o valor em `path` (ou toda a configuração quando `path` é omitido) e lança um erro se não corresponder.

Útil em módulos dinâmicos cujas opções são uma subárvore da configuração global.

## Branded types para segurança {#branded-types-for-safety}

Para valores que nunca devem ser intercambiados acidentalmente (por exemplo, URLs vs strings simples), use `.brand` do Zod:

```typescript
const DatabaseUrl = z.string().url().brand<'DatabaseUrl'>();
type DatabaseUrl = z.infer<typeof DatabaseUrl>;

const Schema = z.object({
  database: z.object({ url: DatabaseUrl }),
});
```

`DatabaseUrl` e `string` agora são tipos distintos; você não pode passar uma string simples onde um `DatabaseUrl` é esperado. Isso detecta erros do tipo "esqueci de ler a chave de configuração certa" já no nível de tipos.

## Antipadrões {#anti-patterns}

- **`z.unknown()` em tudo.** Anula o propósito. Use tipos específicos; se um valor puder ter vários formatos, use uma union.
- **Validar no código em vez de validar no esquema.** Uma verificação em tempo de execução no `onInit` faz sentido para invariantes derivadas de estado (o esquema do banco de dados corresponde ao meu código), mas não para o formato da configuração — é para isso que o esquema existe.
- **Opcional vs padrão para valores de produção.** Use padrões para conveniências de desenvolvimento. Valores de produção devem ser obrigatórios para que a ausência de um deles falhe na inicialização.
