---
sidebar_position: 2
id: "pt-br/titan/validation/contracts"
slug: "/pt-br/docs/titan/validation/contracts"
title: "Contratos"
description: "Contratos de método — vincule esquemas de entrada e saída como uma única declaração."
locale: "pt-br"
canonicalId: "titan/validation/contracts"
canonicalSha256: "effc5e2ffd288602"
---

# Contratos {#contracts}

Um `Contract` agrupa esquemas de entrada/saída por método (além de
metadados opcionais) para todo um serviço. `@Contract` aplica-o à
**classe** do serviço, mapeando cada nome de método para seu `{ input, output, … }`.

## Formato básico {#basic-shape}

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

1. **Validação de entrada.** O primeiro argumento é analisado em relação ao
   `input` do método antes da execução do corpo do método. Falhas lançam
   `ValidationError` (status 422).
2. **Validação de saída.** O valor de retorno é analisado em relação ao
   `output` após a execução do corpo do método. Falhas lançam o mesmo
   `ValidationError` — a validação de saída passa pelo mesmo
   caminho `validateAsync` que a entrada. Para um método `stream`, cada item
   produzido é validado em relação ao `output`.
3. **Exposição de metadados.** O decorador armazena o contrato nos
   metadados de reflexão (`validation:contract`) e o mescla nos
   metadados `netron:service` do serviço, para que clientes (e o console do Omnitron)
   possam inspecioná-lo.

## Por que contratos, e não apenas esquemas {#why-contracts-not-just-schemas}

Um `@Validate(mc)` no nível de método valida um método diretamente no local. Um
`@Contract` no nível de classe adiciona:

- **Um único objeto de contrato para todo o serviço.** Defina o
  `input`/`output` de cada método em um único mapa, importe-o e reutilize-o no cliente.
- **Validação de saída na fronteira.** Captura erros do tipo "retornei
  `undefined` quando prometi um `User`" antes que o valor saia
  do serviço. (Executa tanto em desenvolvimento quanto em produção — veja abaixo.)
- **Introspecção do formato de transmissão.** Como o contrato é armazenado nos
  metadados do serviço, o console do Omnitron pode renderizá-lo para qualquer
  serviço registrado.
- **Versionamento.** Um contrato carrega metadados incluindo `version`,
  junto à versão do serviço.
- **Esquemas de erro por status.** O mapa `errors` de um `MethodContract`
  vincula um esquema Zod a cada status HTTP que o método pode retornar.

## Versionamento {#versioning}

A propriedade `version` de um contrato reside em seus metadados, independente da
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

## Compatibilidade de implantação de respostas (`checkResponseCompatibility`) {#response-rollout-compatibility}

Antes de implantar ou reverter uma alteração de esquema de resposta entre leitores
e provedores implantados de forma independente, verifique a ordem de implantação com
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

Cada amostra é clonada via `structuredClone` antes da validação para que os esquemas
não possam mutar fixtures; um esquema que rejeita as amostras de sua própria versão
lança um erro imediatamente. Use `result.rollout` e `result.rollback` em portões de
lançamento para confirmar se os leitores ou provedores devem ser implantados primeiro,
ou se uma alteração está `blocked` e requer uma expansão em várias etapas.

## Modelos de contrato predefinidos {#predefined-contract-templates}

O namespace `Contracts` já traz formatos prontos para uso:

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

Para um contrato totalmente personalizado também existe o `contractBuilder()` fluente:
`contractBuilder().method(name, mc).withMetadata({ … }).build()`.

## Esquemas de erro por status {#per-status-error-schemas}

Um `MethodContract` pode declarar o payload de erro para cada status (o
campo `errors` é `Record<number, ZodSchema>` — status HTTP → esquema do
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

Esses esquemas são *contratos tipados para os erros que você emite*, não um
interceptador automático. Lance um erro validado por contrato com
`ContractError.create(contract, method, status, payload)` — ele busca
o esquema para aquele método+status e analisa `payload` em relação a ele,
de modo que um payload de erro malformado falha rapidamente na origem:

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
não corresponde ao esquema resulta em um erro em tempo de compilação.

## Quando usar `@Validate` vs `@Contract` {#when-to-use-validate-vs-contract}

Ambos os decoradores carregam o **mesmo formato `MethodContract`** — `@Validate`
recebe um `MethodContract` e `@Contract` recebe um mapa deles. Portanto, a
escolha não é sobre *quais recursos de validação* você obtém (ambos suportam
`input`, `output`, `errors`, `stream`, `options`); é sobre *onde
o esquema reside* e se você deseja um único objeto de contrato nomeado, versionado e
inspecionável.

| Use `@Validate(mc)` (método) quando …                       | Use `@Contract(c)` (classe) quando …                        |
| ----------------------------------------------------------- | ----------------------------------------------------------- |
| Você deseja anotar um método diretamente no local           | Você deseja um único contrato cobrindo vários métodos       |
| O esquema é local àquele método                             | Você deseja um único objeto de contrato reutilizável        |
| Você não precisa de um contrato nomeado/versionado          | O contrato é estável e vale a pena versioná-lo              |
| A superfície do contrato é pequena / pontual                | Clientes/console devem inspecionar toda a API               |

`@Validate` é o decorador por método; `@Contract` é o
decorador de classe para todo o serviço. Quando ambos estão presentes, o
`@Validate` no nível de método prevalece para aquele método (o middleware verifica
`validation:method` antes do contrato da classe). Os aliases de conveniência
`@ValidateInput(schema)` e `@ValidateOutput(schema)` envolvem `@Validate`
para os casos apenas de entrada ou apenas de saída.

## Validação de saída {#output-validation}

Quando um `MethodContract` declara `output`, o valor de retorno é
validado (tanto em desenvolvimento quanto em produção). O custo é pequeno, mas não nulo
(~1µs por objeto). Não há campo de alternância por ambiente embutido
no contrato; controle isso por conta própria (por exemplo, omitindo `output` fora de dev, ou
via `options`) se o profiling mostrar que isso importa. A validação de saída
captura bugs que, de outra forma, seriam enviados como respostas incompatíveis na rede.

## Antipadrões {#anti-patterns}

- **Esquema inline em cada método.** Defina os esquemas uma única vez (em um
  arquivo `schemas.ts`) e importe-os. Esquemas inline levam à divergência
  entre servidor e cliente.
- **Validar saídas de todos os métodos.** Reserve esquemas de saída para
  métodos `@Public`. Métodos internos são tipados pelo TypeScript;
  a validação em tempo de execução nesses casos é sobrecarga sem benefício.
