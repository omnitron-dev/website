---
sidebar_position: 2
id: "pt-br/titan/validation/contracts"
slug: "/pt-br/docs/titan/validation/contracts"
title: "Contratos"
description: "Contratos de método — vincule schemas de entrada e saída em uma única declaração."
locale: "pt-br"
canonicalId: "titan/validation/contracts"
canonicalSha256: "44707a55327c4f7c"
---

# Contratos {#contracts}

Um `Contract` agrupa schemas de entrada e saída por método (além de metadados opcionais) para todo um serviço. `@Contract` aplica o contrato à **classe** do serviço, mapeando o nome de cada método para seu `{ input, output, … }`.

## Estrutura básica {#basic-shape}

```typescript
import { contract } from '@omnitron-dev/titan/validation';
import { Contract } from '@omnitron-dev/titan/decorators';

// A contract is a map of method-name → MethodContract, plus metadata.
const UsersContract = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid() }),
      output: z.union([UserSchema, z.null()]),
    },
  },
  { name: 'users', version: '1.0.0', description: 'User service' },
);

@Service('users@1.0.0')
@Contract(UsersContract)          // class-level, not per-method
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

Cada `MethodContract` pode declarar `input`, `output`,
`errors` (um `Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`) e uma extensão `http`
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
O que acontece quando o contrato é aplicado — o `ValidationMiddleware`
envolve cada método cujo contrato declara um `input` ou `output`
(`src/validation/validation-middleware.ts`):

1. **Validação de entrada.** O primeiro argumento é validado contra o
   `input` do método antes que o corpo do método seja executado. Falhas lançam
   `ValidationError` (status 422).
2. **Validação de saída.** O valor de retorno é validado contra o
   `output` após a execução do corpo do método. Falhas lançam o mesmo
   `ValidationError` — a validação de saída passa pelo mesmo caminho
   `validateAsync` da entrada. Para um método `stream`, cada item
   emitido é validado contra `output`.
3. **Exposição de metadados.** O decorator armazena o contrato nos
   metadados de reflexão (`validation:contract`) e o mescla aos
   metadados `netron:service` do serviço, permitindo que clientes (e o console
   do Omnitron) façam sua introspecção.

## Por que usar contratos em vez de apenas schemas {#why-contracts-not-just-schemas}

Um `@Validate(mc)` no nível do método valida um método diretamente no local. Um
`@Contract` no nível da classe adiciona:

- **Um único objeto de contrato para todo o serviço.** Defina o
  `input`/`output` de cada método em um único mapa, importe-o e reutilize-o no cliente.
- **Validação de saída na fronteira.** Captura bugs do tipo "retornei
  `undefined` quando prometi um `User`" antes que o valor saia
  do serviço. (Executa tanto em desenvolvimento quanto em produção — veja abaixo.)
- **Introspecção de formato de transporte.** Como o contrato é armazenado nos
  metadados do serviço, o console do Omnitron pode renderizá-lo para qualquer
  serviço registrado.
- **Versionamento.** Um contrato carrega metadados incluindo `version`,
  juntamente com a versão do serviço.
- **Schemas de erro por status.** O mapa `errors` de um `MethodContract`
  vincula um schema Zod a cada status HTTP que o método pode retornar.

## Versionamento {#versioning}

O campo `version` de um contrato fica em seus metadados, independente da
versão do serviço:

```typescript
const UsersContractV2 = contract(
  {
    findById: {
      input:  z.object({ id: z.string().uuid(), include: z.array(z.string()).optional() }),
      output: UserSchemaV2,
    },
  },
  { name: 'users', version: '2.0.0' },   // contract metadata
);
```

## Modelos de contrato predefinidos {#predefined-contract-templates}

O namespace `Contracts` oferece estruturas prontas para uso:

```typescript
import { Contracts } from '@omnitron-dev/titan/validation';

// create/read/update/delete/list; second arg overrides the id schema
// (default z.string().uuid()). Ships 409 on create, 404 on update/delete,
// and a paginated { items, total, offset, limit } list output.
const UserContract = Contracts.crud(UserSchema);
const KeyedContract = Contracts.crud(UserSchema, z.number());

// subscribe (stream: true) + unsubscribe; second arg is the filter schema
const FeedContract = Contracts.streaming(PostSchema);

// single execute(input) -> output method
const CalcContract = Contracts.rpc(InputSchema, OutputSchema);
```

Para um contrato totalmente personalizado, há também um `contractBuilder()` fluente:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Schemas de erro por status {#per-status-error-schemas}

Um `MethodContract` pode declarar o payload de erro para cada status (o
campo `errors` é `Record<number, ZodSchema>` — status HTTP → schema do
payload):

```typescript
const UsersContract = contract({
  create: {
    input:  CreateUserSchema,
    output: UserSchema,
    errors: {
      409: z.object({ code: z.literal('ALREADY_EXISTS'), message: z.string() }),
    },
  },
});
```

Esses schemas são *contratos tipados para os erros que você emite*, e não um
interceptador automático. Lance um erro validado pelo contrato com
`ContractError.create(contract, method, status, payload)` — ele busca
o schema para aquele método e status e valida `payload` contra ele,
garantindo que um payload de erro malformado falhe rapidamente na origem:

```typescript
import { ContractError } from '@omnitron-dev/titan/errors';

async create(input: CreateUser) {
  if (await this.repo.exists(input.email)) {
    // payload is type-checked against the 409 schema above
    throw ContractError.create(UsersContract, 'create', 409, {
      code: 'ALREADY_EXISTS',
      message: 'A user with that email already exists',
    });
  }
  return this.repo.create(input);
}
```

O tipo estático de `payload` é inferido a partir do contrato via
`ContractTypes.Errors`, portanto um status não listado ou um payload que
não corresponda ao schema gera um erro em tempo de compilação.

## Quando usar `@Validate` vs `@Contract` {#when-to-use-validate-vs-contract}

Ambos os decorators carregam a **mesma estrutura `MethodContract`** — `@Validate`
recebe um `MethodContract` e `@Contract` recebe um mapa deles. Portanto, a
escolha não é sobre *quais recursos de validação* você obtém (ambos suportam
`input`, `output`, `errors`, `stream`, `options`); ela diz respeito a *onde
o schema fica* e se você deseja um único objeto de contrato nomeado, versionado e
passível de introspecção.

| Use `@Validate(mc)` (método) quando …              | Use `@Contract(c)` (classe) quando …            |
| -------------------------------------------------- | ----------------------------------------------- |
| Você quiser anotar um método diretamente no local  | Você quiser um contrato cobrindo vários métodos |
| O schema for local àquele método                   | Você quiser um único objeto de contrato reutilizável |
| Você não precisar de um contrato nomeado/versionado | O contrato for estável e valer a pena versioná-lo |
| A superfície do contrato for pequena / pontual     | Clientes ou o console precisarem inspecionar toda a API |

`@Validate` é o decorator de método individual; `@Contract` é o
decorator de classe para todo o serviço. Quando ambos estão presentes, o
`@Validate` no nível do método prevalece para aquele método (o middleware verifica
`validation:method` antes do contrato da classe). Os aliases de conveniência
`@ValidateInput(schema)` e `@ValidateOutput(schema)` encapsulam `@Validate`
para os casos de apenas entrada ou apenas saída.

## Validação de saída {#output-validation}

Quando um `MethodContract` declara `output`, o valor de retorno é
validado (tanto em desenvolvimento quanto em produção). O custo é pequeno, porém diferente de zero
(~1µs por objeto). Não há um campo de alternância por ambiente embutido
no contrato; controle isso por conta própria (por exemplo, omitindo `output` fora de desenvolvimento, ou
via `options`) caso o profiling mostre que isso importa. A validação de saída
captura bugs que, de outra forma, seriam entregues como respostas incompatíveis com o formato de transporte.

## Antipadrões {#anti-patterns}

- **Schema inline em todos os métodos.** Defina os schemas uma única vez (em um
  arquivo `schemas.ts`) e importe-os. Schemas inline levam à divergência
  entre servidor e cliente.
- **Validar saídas de todos os métodos.** Reserve schemas de saída para
  métodos `@Public`. Métodos internos já são tipados pelo TypeScript;
  a validação em tempo de execução nesses casos gera sobrecarga sem benefícios.
