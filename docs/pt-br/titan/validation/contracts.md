---
sidebar_position: 2
id: "pt-br/titan/validation/contracts"
slug: "/pt-br/docs/titan/validation/contracts"
title: "Contratos"
description: "Contratos de método — vincule schemas de entrada + saída em uma única declaração."
locale: "pt-br"
canonicalId: "titan/validation/contracts"
canonicalSha256: "3c9150a5d77daef2"
---

# Contratos {#contracts}

Um `Contract` reúne schemas de entrada/saída por método (além de metadados opcionais) para todo um serviço. `@Contract` o aplica à **classe** do serviço, mapeando o nome de cada método para o seu `{ input, output, … }`.

## Estrutura básica {#basic-shape}

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';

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

@Contract(UsersContract)          // place ABOVE @Service, or pass @Service({ name: 'users', version: '1.0.0', contract: UsersContract })
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(input: { id: string }) {
    return this.repo.findById(input.id);
  }
}
```

:::caution{title="A ordem dos decoradores importa em WebSocket / TCP / Unix"}
O TypeScript executa decoradores de classe de baixo para cima, e `@Contract` só faz merge nos
metadados `'netron:service'` quando `'netron:service'` já existe. Colocar
`@Contract(...)` **abaixo** de `@Service(...)` faz com que `@Service` sobrescreva
`'netron:service'` com `contract: undefined`: o HTTP recorre a
`'validation:contract'`, mas WebSocket, TCP e Unix (`RemotePeer`) leem apenas
`stub.definition.meta` e ignoram a validação silenciosamente. Sempre posicione
`@Contract(...)` **acima** de `@Service(...)` ou passe
`@Service({ name, version, contract })`.
:::

Cada `MethodContract` pode declarar `input`, `output`,
`errors` (um `Record<httpStatus, ZodSchema>`), `stream`, `options`
(`ValidationOptions`) e uma extensão `http`
(`{ status?, contentType?, streaming?, responseHeaders?, openapi? }`).
A aplicação em tempo de execução se divide em duas camadas na `v0.4.51`:

1. **Validação automática de entrada no Netron RPC (`validateMethodInput`).** Em toda
   chamada RPC recebida via HTTP, WebSocket, TCP e Unix, o Netron valida o primeiro
   argumento contra o schema `input` do método antes de invocar o handler.
   Falhas lançam `TitanError` com `ErrorCode.INVALID_ARGUMENT` (status `400`,
   com `details.fields` incluído apenas quando `NODE_ENV === 'development'`).
   O Netron **não** executa validação de `output` nem de `stream` automaticamente.
2. **Aplicação completa do `ValidationMiddleware` (`applyToInstance` / `wrapService`).**
   Ao encapsular a instância do serviço com
   `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
   (ou `wrapService(instance, UsersContract)`) de
   `@omnitron-dev/titan/validation`, você aplica a validação de `input`, `output` e chunks
   de `stream` (e `wrapMethod(instance, method, middleware.getMethodContract(instance, method))`
   aplica os decoradores `@Validate` em nível de método), lançando `ValidationError`
   (status `422`) em caso de falha.
3. **Exposição de metadados no lado do servidor.** `@Contract` armazena o contrato em
   `validation:contract` e faz o merge dele em `netron:service` para o despacho no lado
   do servidor e a geração de OpenAPI HTTP. Como schemas Zod não são
   serializáveis em msgpack, `publicServiceMetadata` remove explicitamente `contract`
   antes de enviar definições de serviço pela camada binária do Netron.

## Por que usar contratos e não apenas schemas {#why-contracts-not-just-schemas}

Um `@Validate(mc)` em nível de método registra metadados para o `ValidationMiddleware` diretamente
em um único método. Já um `@Contract` em nível de classe acrescenta:

- **Validação automática de entrada no Netron RPC.** Conectada diretamente ao
  despacho via HTTP, WebSocket, TCP e Unix sem precisar encapsular a instância manualmente.
- **Um objeto de contrato para todo o serviço.** Defina o `input`/`output` de cada método
  em um único mapa, importe-o e reutilize-o no cliente.
- **Validação opcional de saída com `ValidationMiddleware`.** Quando encapsulado via
  `new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
  (ou `wrapService(instance, contract)`), captura bugs do tipo "retornei `undefined`
  quando prometi um `User`" antes que o valor saia do serviço.
- **Metadados de OpenAPI e introspecção no lado do servidor.** Armazenados na definição do
  serviço no lado do servidor (removidos das definições binárias trafegadas no Netron, já que
  schemas Zod não são serializáveis em msgpack).
- **Versionamento.** Um contrato carrega metadados, incluindo `version`,
  em conjunto com a versão do serviço.
- **Schemas de erro por status.** O mapa `errors` de um `MethodContract`
  vincula um schema Zod a cada status HTTP que o método pode retornar.

## Versionamento {#versioning}

A propriedade `version` de um contrato fica em seus metadados, de forma independente da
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

## Compatibilidade de rollout de resposta (`checkResponseCompatibility`) {#response-rollout-compatibility}

Antes de realizar o rollout ou rollback de uma alteração de schema de resposta entre leitores e
provedores implantados de forma independente, verifique a ordem de rollout com
`checkResponseCompatibility({ current, next })` de
`@omnitron-dev/titan/validation` (`ResponseSamples`, `ResponseOrder`,
`ResponseCompatibility`):

```typescript
import { z, checkResponseCompatibility } from '@omnitron-dev/titan/validation';

const CurrentUser = z.object({ id: z.string(), name: z.string() });
const NextUser = z.object({ id: z.string(), name: z.string(), tier: z.string().optional() });

export async function verifyUserRollout() {
  const result = await checkResponseCompatibility({
    current: {
      accepts: (value) => CurrentUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada' }],
    },
    next: {
      accepts: (value) => NextUser.safeParse(value).success,
      samples: [{ id: 'u1', name: 'Ada', tier: 'pro' }],
    },
  });
  // result.rollout / result.rollback: 'either' | 'readers-first' | 'providers-first' | 'blocked'
  // result.currentReaderRejectsNext / result.nextReaderRejectsCurrent
  return result;
}
```

Cada amostra é clonada via `structuredClone` antes da validação para que os schemas não possam
modificar as fixtures; um schema que rejeita as amostras de sua própria versão lança um erro
imediatamente. Use `result.rollout` e `result.rollback` em portões de release para
confirmar se leitores ou provedores devem ser implantados primeiro, ou se uma mudança está
`blocked` e requer uma expansão em múltiplas etapas.

## Templates de contrato predefinidos {#predefined-contract-templates}

O namespace `Contracts` já inclui estruturas prontas:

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

Para um contrato totalmente personalizado, também existe a API fluente `contractBuilder()`:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Schemas de erro por status {#per-status-error-schemas}

Um `MethodContract` pode declarar o payload de erro para cada status (o
campo `errors` é `Record<number, ZodSchema>` — status HTTP → schema
do payload):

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
interceptor automático. Lance um erro validado pelo contrato com
`ContractError.create(contract, method, status, payload)` — ele busca
o schema correspondente àquele método+status e valida `payload` contra ele,
fazendo com que um payload de erro malformado falhe imediatamente na origem:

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
`ContractTypes.Errors`, de modo que um status não listado ou um payload que
não corresponda ao schema gera um erro em tempo de compilação.

## Quando usar `@Validate` vs `@Contract` {#when-to-use-validate-vs-contract}

Ambos os decoradores carregam a **mesma estrutura `MethodContract`** — `@Validate`
recebe um único `MethodContract` e `@Contract` recebe um mapa deles. Na `v0.4.51`,
no entanto, apenas o **`@Contract`** em nível de classe é aplicado automaticamente pelo
despacho RPC do Netron (somente para `input`); o **`@Validate`** em nível de método, `@ValidateInput`,
`@ValidateOutput` e verificações de `output`/`stream` exigem encapsulamento com
`new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` /
`wrapService` / `wrapMethod`).

| Use `@Validate(mc)` (método) quando …                       | Use `@Contract(c)` (classe) quando …                        |
| ----------------------------------------------------------- | ----------------------------------------------------------- |
| Você encapsula o serviço com `ValidationMiddleware`         | Você quer validação automática de entrada no Netron RPC     |
| Você quer anotar um único método diretamente no local       | Você quer um único contrato cobrindo vários métodos         |
| O schema é local àquele método                              | Você quer um contrato único, reutilizável e versionado      |
| Você também precisa de validação de `output` ou `stream`    | Você quer metadados OpenAPI HTTP no lado do servidor        |

`@Validate` é o decorador de método por método; `@Contract` é o
decorador de classe para todo o serviço. Quando `ValidationMiddleware` é executado e ambos estão
presentes, o `@Validate` em nível de método prevalece para aquele método (o middleware
verifica `validation:method` antes do contrato da classe). Os aliases de conveniência
`@ValidateInput(schema)` e `@ValidateOutput(schema)` encapsulam `@Validate`
para os casos exclusivos de entrada ou saída.

## Validação de saída {#output-validation}

Quando um `MethodContract` declara `output` **e** o serviço está encapsulado com
`new ValidationMiddleware(new ValidationEngine()).applyToInstance(instance)`
(ou `wrapService(instance, contract)`), o valor de retorno é validado (tanto em dev
quanto em prod; o próprio despacho RPC do Netron valida apenas `input`). O custo é
pequeno, mas diferente de zero (~1µs por objeto). Não há nenhum campo embutido no contrato
para alternar por ambiente; controle isso você mesmo (por exemplo, omitindo `output` fora de dev,
ou via `options`) caso o profiling mostre que faz diferença. A validação de saída captura bugs
que, de outra forma, seriam enviados como respostas incompatíveis na rede.

## Antipadrões {#anti-patterns}

- **Schema inline em cada método.** Defina os schemas uma única vez (em um
  arquivo `schemas.ts`) e importe-os. Schemas inline levam a divergências
  entre servidor e cliente.
- **Validar saídas de todos os métodos.** Reserve schemas de saída para
  métodos `@Public`. Métodos internos são tipados pelo TypeScript;
  a validação em tempo de execução neles gera sobrecarga sem benefício.
