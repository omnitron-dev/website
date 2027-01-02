---
sidebar_position: 1
id: "pt-br/titan/validation/overview"
slug: "/pt-br/docs/titan/validation/overview"
title: "Validação"
description: "Validação de entrada baseada em schemas na fronteira do serviço."
locale: "pt-br"
canonicalId: "titan/validation/overview"
canonicalSha256: "0e58df2772ad7829"
---

# Validação {#validation}

O trabalho de um serviço é confiar nas suas entradas. Para isso, o framework
precisa saber o *formato* que as entradas devem ter. O sistema de validação do
Titan usa schemas Zod na fronteira do serviço — declarativo, rápido e com
segurança de tipos.

## O que o Titan valida {#what-titan-validates}

Por padrão, **apenas o que você pedir**. O Titan não valida automaticamente
todos os parâmetros — isso forçaria cada método a ter um schema mesmo
quando o sistema de tipos já oferece essa garantia.

Onde a validação vale a pena:

| Fronteira                                                            | Validar  |
| -------------------------------------------------------------------- | -------- |
| Método `@Public` chamado a partir de um cliente Netron               | Sim      |
| Método interno chamado a partir de outro `@Service` no mesmo processo | Opcional |
| Auxiliar privado dentro de uma classe                                | Não      |
| Parâmetros de construtor                                             | Não      |

A regra geral: valide nas *fronteiras de confiança*. Um método `@Public`
é a fronteira de confiança canônica; tudo o que trafega pela rede não é
confiável até ser analisado contra um schema.

## O exemplo mínimo {#the-minimal-example}

O despacho automático de RPC do Netron valida **schemas `input` declarados
por meio de um `@Contract(...)` no nível da classe** posicionado **acima** de
`@Service(...)` (ou passado como `@Service({ name, version, contract })`):

```typescript
import { z, contract } from '@omnitron-dev/titan/validation';
import { Service, Public, Contract } from '@omnitron-dev/titan/decorators';

const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
  age:   z.number().int().min(13).optional(),
});

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Contract(UsersContract)          // must appear ABOVE @Service (or pass via @Service({ contract }))
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // The first argument is validated against CreateUserSchema before this runs.
    // The TypeScript type matches the schema exactly.
    return this.repo.create(input);
  }
}
```

Quando a validação automática de entrada via `@Contract` falha em uma chamada
RPC do Netron, o corpo do método não é executado e o Netron lança um `TitanError`
com o código `INVALID_ARGUMENT` (`400`, com os detalhes dos campos incluídos
apenas quando `NODE_ENV === 'development'` para evitar a exposição do schema).

### `@Validate` no nível de método e `ValidationMiddleware` {#method-level-validate-and-validationmiddleware}

Os decoradores de método `@Validate({ input?, output?, options? })`,
`@ValidateInput(schema, options?)` e `@ValidateOutput(schema, options?)`
registram metadados de validação no método, mas **o despacho RPC do Netron não
invoca `ValidationMiddleware` automaticamente na `v0.4.49`**. Para aplicar
`@Validate`, `@ValidateInput`, `@ValidateOutput` ou a validação de `output` /
`stream` do contrato (que lança `ValidationError`, status `422`), instancie
`new ValidationMiddleware(new ValidationEngine())` de
`@omnitron-dev/titan/validation` e chame `applyToInstance(instance)` /
`wrapService(instance, contract)` (ou `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
para métodos que usam apenas `@Validate`):

```typescript
import {
  ValidationEngine,
  ValidationMiddleware,
  z,
} from '@omnitron-dev/titan/validation';
import { Validate } from '@omnitron-dev/titan/decorators';

const CreateUserInput = z.object({ email: z.string().email() });

class UsersLocalService {
  @Validate({ input: CreateUserInput })
  async create(input: z.infer<typeof CreateUserInput>) {
    return input;
  }
}

const service = new UsersLocalService();
const validation = new ValidationMiddleware(new ValidationEngine());
const createValidated = validation.wrapMethod(
  service,
  'create',
  validation.getMethodContract(service, 'create'),
);
```

## Como a validação é executada {#how-validation-runs}

```mermaid
flowchart LR
  Wire[Bytes arrive] --> Decode[msgpack decode]
  Decode --> Lookup[Service descriptor lookup]
  Lookup --> Validate{"@Contract input check"}
  Validate -- valid --> Body[Method body runs]
  Validate -- invalid --> Err["TitanError 400<br/>(INVALID_ARGUMENT)"]
  Body --> Output[Result]
  Output --> Encode[msgpack encode]
  Err --> Encode
  Encode --> WireOut[Bytes sent]
```

No despacho automático de RPC do Netron:

1. O transporte recebe os bytes.
2. O msgpack decodifica os bytes na lista de argumentos da chamada.
3. O Netron busca a entrada `@Contract` no nível da classe correspondente ao método
   (`validateMethodInput`) e analisa o primeiro argumento contra `contract.input`.
4. Em caso de sucesso: o valor analisado é passado ao corpo do método.
5. Em caso de falha: o Netron lança `TitanError` (`ErrorCode.INVALID_ARGUMENT` / `400`).
   O corpo do método não é executado.

Se você também quiser executar decoradores `@Validate`, schemas `output` ou
validação de chunks `stream`, envolva o serviço com
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(ou `wrapService(instance, contract)` / `wrapMethod(...)`) — esse wrapper
valida antes/depois do corpo do método e lança `ValidationError` (`422`).
O `ValidationEngine` armazena em cache os validadores compilados incondicionalmente após o primeiro uso.

## O que você pode expressar {#what-you-can-express}

O Zod oferece o conjunto completo de recursos:

- Tipos primitivos (`string`, `number`, `boolean`, `date`).
- Tipos compostos (`object`, `array`, `tuple`, `union`, `intersection`).
- Refinamentos (`min`, `max`, `regex`, `email`, predicados personalizados).
- Transformações (`trim`, `toLowerCase`, mapeamentos personalizados).
- Uniões discriminadas (`z.discriminatedUnion`).
- Schemas recursivos (`z.lazy`).
- Tipos com marcação nominal (`.brand<'UserId'>`).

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

O tipo TypeScript `z.infer<typeof OrderSchema>` é o tipo que o corpo
do seu método enxerga.

## Opções de resultado da validação {#validation-result-options}

O comportamento é controlado pelas `options` (`ValidationOptions`) do contrato.
O campo `mode` decide como chaves desconhecidas são tratadas:

```typescript
@Validate({ input: Schema, options: { mode: 'strip' } })        // unknown keys dropped
@Validate({ input: Schema, options: { mode: 'passthrough' } })  // unknown keys preserved
@Validate({ input: Schema, options: { mode: 'strict' } })       // unknown keys rejected
```

Outros campos ativos de `ValidationOptions` incluem `abortEarly`, `coerce` e
`errorFormat` (`'simple' | 'detailed'`). Na `v0.4.49`, `cacheValidators`,
`lazyCompilation` e `errorMap` por chamada existem no tipo, mas não têm efeito em
tempo de execução — validadores compilados são armazenados em cache incondicionalmente,
e mapas de erro personalizados devem ser registrados globalmente com `z.setErrorMap(...)`.
O comportamento padrão exato para chaves desconhecidas depende do schema (um
`z.object` simples remove chaves desconhecidas a menos que `.strict()` / `.passthrough()`
seja aplicado); para APIs de produção, seja explícito.

## Continue lendo {#read-on}

| Página                                            | Quando ler                                           |
| ------------------------------------------------- | ---------------------------------------------------- |
| [Contratos](./contracts.md)                       | Schemas de entrada e saída por método como contratos |
| [Tratamento de erros](./error-handling.md)        | O que os clientes veem quando a validação falha      |
