---
sidebar_position: 3
id: "pt-br/titan/validation/error-handling"
slug: "/pt-br/docs/titan/validation/error-handling"
title: "Tratamento de Erros de Validação"
description: "O que os clientes veem quando a validação falha — e como moldar essa resposta."
locale: "pt-br"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "a9fb770b00921c71"
---

# Tratamento de Erros de Validação {#validation-error-handling}

As falhas de validação assumem um de dois formatos de erro, dependendo de qual camada foi executada:

- **A validação automática de entrada `@Contract` do Netron RPC (`validateMethodInput`)**
  lança um `TitanError` com `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'` e `details.fields` preenchido **apenas**
  quando `NODE_ENV === 'development'` (detalhes mínimos em produção evitam
  a exposição do esquema).
- **`ValidationEngine` / `ValidationMiddleware` (envolvendo explicitamente `@Validate`
  ou `@Contract`)** lança `ValidationError` (status `422`) com erros estruturados
  por campo.

Esta página aborda ambos os formatos de erro e como personalizar as mensagens
de validação exibidas ao cliente.

## Formato de erro padrão {#default-error-shape}

### Falha automática de `@Contract` no Netron RPC (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Quando o despachante RPC integrado do Netron rejeita um argumento `input` inválido
de `@Contract`, os clientes recebem um `TitanError` (`400`) em vez de `ValidationError`
(`422`):

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Request data does not match expected format',
    // fields is a string[] of dotted field paths, included ONLY when NODE_ENV === 'development'
    fields:  ['email'],
  },
}
```

### `ValidationError` (`422`) de `@omnitron-dev/titan/errors` e `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

O `ValidationError` canônico (de `@omnitron-dev/titan/errors`)
estende `TitanError`, portanto carrega `code` / `httpStatus` / `details`
como qualquer outro erro. Os problemas de validação ficam em `details.errors`, e
a localização de cada problema é um **`path` em string separada por pontos**:

```typescript
{
  name:       'ValidationError',
  code:       422,                       // ErrorCode.VALIDATION_ERROR
  httpStatus: 422,
  message:    'Validation failed',
  details: {
    errors: [
      { path: 'email', message: 'Invalid email address', code: 'invalid_format' },
      { path: 'age',   message: 'Too small: expected number to be >=13', code: 'too_small' },
    ],
  },
  timestamp:  1747339200000,
}
```

> O `ValidationError` leve de
> `@omnitron-dev/titan/validation` (usado pelo `ValidationEngine`)
> é diferente: nele, `code` é a string `'VALIDATION_ERROR'`,
> `statusCode` é `422` e seu `toJSON()` emite `{ code, message,
> errors }`. Ambos expõem os problemas em um array `errors`, e não
> em `fields`.

O código de status `422` segue a convenção REST para "sintaticamente válido, mas
semanticamente incorreto". Para requisições que falham totalmente na análise (msgpack
malformado, serviço desconhecido), o framework usa `400`.

## Do lado do cliente {#on-the-client-side}

Verifique tanto `ValidationError` (`422`, quando o seu serviço lança um
`ValidationError` canônico ou usa `ValidationMiddleware`) quanto
`ErrorCode.INVALID_ARGUMENT` (`400`, quando a verificação automática de entrada `@Contract`
do Netron rejeita uma chamada):

```typescript
import { ErrorCode, TitanError, ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  } else if (e instanceof TitanError && e.code === ErrorCode.INVALID_ARGUMENT) {
    console.log('Invalid RPC input:', e.message);
  }
}
```

Quando um serviço lança o `ValidationError` canônico de
`@omnitron-dev/titan/errors` (ou um `TitanError` da verificação automática
`@Contract` do Netron), o Netron serializa o `TitanError` e o reidrata em
peers binários (e o mapeia para status HTTP + corpo JSON em HTTP), preservando
`code`, `httpStatus` e `details`.

:::caution{title="Armadilha de classe dupla no mesmo processo"}
Ao capturar erros de validação **no mesmo processo** vindos de `ValidationEngine` ou
`ValidationMiddleware` (envolvendo `@Validate` / `@Contract`), o objeto lançado
é o `ValidationError` leve de `@omnitron-dev/titan/validation` —
**não** a subclasse de `TitanError` de `@omnitron-dev/titan/errors`. Testar
`e instanceof ValidationError` contra a classe de `/errors` retorna `false`
no mesmo processo; importe o `ValidationError` correspondente de
`@omnitron-dev/titan/validation` ou verifique
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Erros estruturados por campo {#structured-field-errors}

Cada entrada em `validationErrors` (espelhada em `details.errors`):

| Campo      | Tipo       | Significado                                                       |
| ---------- | ---------- | ----------------------------------------------------------------- |
| `path`     | `string`   | Caminho separado por pontos até o campo inválido (`'address.zip'`) |
| `message`  | `string`   | Mensagem legível por humanos (do Zod ou sobrescrita)              |
| `code`     | `string`   | Código do problema no Zod (`invalid_format`, `too_small`)         |
| `expected` | `unknown?` | O que era esperado (quando aplicável)                             |
| `received` | `unknown?` | O que foi recebido (quando aplicável)                             |

`path` é construído unindo o caminho do problema do Zod com `.` — portanto, campos
aninhados ficam como `'address.zip'`. Formulários de frontend podem usá-lo diretamente:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Personalizando mensagens {#customising-messages}

Mensagens por campo via Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Ou globalmente por meio de um mapa de erros personalizado:

```typescript
import { z } from '@omnitron-dev/titan/validation';

// zod 4: the map takes ONE argument. A second parameter makes the function
// unassignable to `$ZodErrorMap`, and there is no `ctx.defaultError` — return
// `undefined` to fall through to zod's own message.
z.setErrorMap((issue) => {
  if (issue.code === 'invalid_format' && issue.format === 'email') {
    return { message: 'Bad email.' };
  }
  return undefined;
});
```

## Traduzindo para formatos do cliente {#translating-to-client-formats}

O `ValidationError` canônico possui métodos auxiliares para formatos
comuns e consultas por campo:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` também são a opção adequada para
colocar no corpo de resposta de uma API.)

## Erros de validação vs. erros de domínio {#validation-vs-domain-errors}

Duas categorias de erro são fáceis de confundir:

- **`ValidationError`** — a entrada não corresponde ao esquema. Status
  422. O cliente deve corrigir a entrada.
- **Um erro de conflito / domínio** — a entrada corresponde ao esquema, mas
  não pode ser aplicada (e-mail já em uso, pedido já enviado).
  Status 409, lançado via `Errors.conflict(...)` (um `TitanError` com
  `ErrorCode.CONFLICT`) ou um `DomainError`. O cliente deve tentar novamente
  com outra entrada ou exibir uma mensagem de domínio.

Use o tipo correto. Lançar `ValidationError` para "e-mail já
em uso" diz ao cliente "seu e-mail está malformado", o que está errado.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Antipadrões {#anti-patterns}

- **Capturar `ValidationError` e relançar como `Error`.** Remove
  os detalhes estruturados; o cliente recebe um 500 opaco.
- **Validar manualmente no corpo do método.** Anula o ganho de
  desempenho do validador pré-compilado e duplica o esquema. Use
  `@Validate` ou `@Contract`.
- **Retornar erros de validação como valores de sucesso.** Uma resposta 200
  com um array `errors` obriga o cliente a verificar tanto o status HTTP
  quanto o corpo. Lance o erro; deixe o framework sinalizar a falha.

→ Voltar para a [Visão Geral da Validação](./overview.md).

## Uploads HTTP rejeitados {#rejected-http-uploads}

O transporte HTTP nativo do Node retorna um `413` correlacionado antes de invocar
um serviço quando o tamanho declarado ou o corpo transmitido por stream excede
`maxRequestSize`. Ele descarta o restante da entrada sem reter seus chunks.
Fechar o socket imediatamente após enviar a recusa pode reiniciar um upload ainda
em andamento, fazendo o cliente receber `EPIPE` ou `ECONNRESET` em vez do
resultado HTTP. Por isso, o transporte permite que as direções de resposta e requisição
sejam concluídas antes de um fechamento solicitado.

Uploads rejeitados continuam limitados por `requestTimeout`; se a execução normal de
requisições tiver desativado explicitamente esse timeout, o padrão normal de 30 segundos
ainda limita o descarte de um corpo recusado. Um cliente que nunca conclui o
upload não pode manter essa requisição rejeitada ativa indefinidamente. Os limites de admissão
e a validação do serviço permanecem independentes.
