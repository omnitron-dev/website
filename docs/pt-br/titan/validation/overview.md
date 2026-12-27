---
sidebar_position: 1
id: "pt-br/titan/validation/overview"
slug: "/pt-br/docs/titan/validation/overview"
title: "Validação"
description: "Validação de entradas orientada por esquemas na fronteira do serviço."
locale: "pt-br"
canonicalId: "titan/validation/overview"
canonicalSha256: "ce52c913af4b15cd"
---

# Validação {#validation}

O trabalho de um serviço é confiar em suas entradas. Para isso, o framework precisa conhecer o *formato* que as entradas devem ter. O sistema de validação do Titan usa esquemas Zod na fronteira do serviço — declarativo, rápido e type-safe.

## O que o Titan valida {#what-titan-validates}

Por padrão, **apenas o que você solicitar**. O Titan não valida automaticamente todos os parâmetros — isso forçaria cada método a ter um esquema mesmo quando o sistema de tipos já oferece essa garantia.

Onde a validação vale a pena:

| Fronteira                                                       | Validar  |
| --------------------------------------------------------------- | -------- |
| Método `@Public` chamado a partir de um cliente Netron          | Sim      |
| Método interno chamado a partir de outro `@Service` em processo | Opcional |
| Auxiliar privado dentro de uma classe                           | Não      |
| Parâmetros do construtor                                        | Não      |

A regra geral: valide nas *fronteiras de confiança*. Um método `@Public` é a fronteira de confiança canônica; o que trafega pela rede não é confiável até que seja analisado contra um esquema.

## O exemplo mínimo {#the-minimal-example}

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

@Service('users@1.0.0')
class UsersService {
  // @Validate is a METHOD decorator taking a MethodContract
  // ({ input, output?, options? }) — not a parameter decorator.
  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is parsed and trusted here.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

`@Validate` valida o **primeiro argumento** do método contra `input`. Os atalhos `@ValidateInput(schema, options?)` e `@ValidateOutput(schema, options?)` existem para os casos comuns.

O corpo de `create` só é executado se a entrada passar pela validação. Caso contrário, o chamador recebe um `ValidationError` tipado com as mensagens de erro por campo do esquema.

## Como a validação funciona {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Validate / @Contract"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err[ValidationError 422]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

A validação acontece **antes** do corpo do método, como parte do despacho de chamadas do Netron:

1. O transporte recebe os bytes.
2. O msgpack decodifica para o objeto de argumentos da chamada.
3. `@Validate({ input })` (ou um `@Contract` no nível da classe) executa o esquema contra o primeiro argumento do método.
4. Em caso de sucesso: o valor analisado (e possivelmente transformado) substitui a entrada bruta. O corpo do método é executado com o valor confiável.
5. Em caso de falha: um `ValidationError` é enviado de volta ao cliente. O corpo do método não é executado.

O esquema é **pré-compilado** no momento do decorator, não a cada chamada. A sobrecarga de validação por chamada é da ordem de microssegundos para esquemas típicos.

## O que você pode expressar {#what-you-can-express}

O Zod oferece o conjunto completo de ferramentas:

- Tipos primitivos (`string`, `number`, `boolean`, `date`).
- Tipos compostos (`object`, `array`, `tuple`, `union`, `intersection`).
- Refinamentos (`min`, `max`, `regex`, `email`, predicados personalizados).
- Transformações (`trim`, `toLowerCase`, mapeamentos personalizados).
- Uniões discriminadas (`z.discriminatedUnion`).
- Esquemas recursivos (`z.lazy`).
- Tipos com marca (`.brand<'UserId'>`).

```typescript
const OrderSchema = z.object({
  id:        z.string().uuid(),
  items:     z.array(z.object({
    productId: z.string(),
    quantity:  z.number().int().positive(),
  })).min(1),
  payment:   z.discriminatedUnion('method', [
    z.object({ method: z.literal('card'),    last4: z.string().length(4) }),
    z.object({ method: z.literal('bank'),    iban:  z.string() }),
  ]),
  metadata:  z.record(z.string(), z.unknown()).optional(),
});
```

O tipo TypeScript `z.infer<typeof OrderSchema>` é o tipo que o corpo do seu método enxerga.

## Opções de resultado da validação {#validation-result-options}

O comportamento é controlado pelas `options` (`ValidationOptions`) do contrato. O campo `mode` decide como chaves desconhecidas são tratadas:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Outras `ValidationOptions` incluem `abortEarly`, `coerce`, `errorFormat` (`'simple' | 'detailed'`), `errorMap` e `cacheValidators`. O padrão exato depende do esquema (um `z.object` simples remove chaves desconhecidas a menos que `.strict()`/`.passthrough()` seja aplicado); para APIs de produção, seja explícito.

## Leia mais {#read-on}

| Página                                     | Quando ler                                            |
| ------------------------------------------ | ----------------------------------------------------- |
| [Contratos](./contracts.md)                | Esquemas de entrada + saída por método como contratos |
| [Tratamento de Erros](./error-handling.md) | O que os clientes veem quando a validação falha       |
