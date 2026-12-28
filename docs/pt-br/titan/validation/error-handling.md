---
sidebar_position: 3
id: "pt-br/titan/validation/error-handling"
slug: "/pt-br/docs/titan/validation/error-handling"
title: "Tratamento de Erros de Validação"
description: "O que os clientes veem quando a validação falha — e como moldar essa resposta."
locale: "pt-br"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# Tratamento de Erros de Validação {#validation-error-handling}

Quando a validação falha, o framework lança um `ValidationError`. O
cliente recebe a mesma classe com o mesmo payload pela rede.
Esta página aborda o que há no erro e como personalizar o formato
exposto ao cliente.

## Formato padrão do erro {#default-error-shape}

O `ValidationError` canônico (de `@omnitron-dev/titan/errors`)
estende `TitanError`, portanto carrega `code` / `httpStatus` / `details`
como qualquer outro. Os problemas de validação ficam em `details.errors`, e
a localização de cada problema é uma **string `path` separada por pontos**:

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
> `@omnitron-dev/titan/validation` (usado por `ValidationEngine`)
> difere: nele, `code` é a string `'VALIDATION_ERROR'` e
> `statusCode` é `422`, e seu `toJSON()` emite `{ code, message,
> errors }`. Ambos expõem os problemas em um array `errors`, e não
> em `fields`.

O código de status `422` segue a convenção REST para "sintaticamente válido, mas
semanticamente incorreto". Para requisições que falham totalmente ao serem analisadas (msgpack
malformado, serviço desconhecido), o framework usa `400`.

## No lado do cliente {#on-the-client-side}

```typescript
import { ValidationError } from '@omnitron-dev/titan/errors';

try {
  await users.create(input);
} catch (e) {
  if (e instanceof ValidationError) {
    for (const err of e.validationErrors) {       // also at e.details.errors
      console.log(`field=${err.path}: ${err.message}`);
    }
  }
}
```

O erro é preservado pela rede — o Netron serializa o
`TitanError` e o reidrata como a mesma classe (a hierarquia é
compartilhada via `@omnitron-dev/netron-protocol`), de modo que `code`, `httpStatus`
e `details` sobrevivem intactos.

:::caution{title="Armadilha de classe dupla no mesmo processo"}
Ao capturar erros de validação **no mesmo processo** (fora da desserialização
de rede do Netron), `ValidationEngine`, `@Validate` e `@Contract` lançam o
`ValidationError` leve de `@omnitron-dev/titan/validation` — **não**
a subclasse de `TitanError` de `@omnitron-dev/titan/errors`. Testar
`e instanceof ValidationError` contra a classe de `/errors` retorna `false`
no mesmo processo; importe o `ValidationError` correspondente de
`@omnitron-dev/titan/validation` ou verifique
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Erros de campo estruturados {#structured-field-errors}

Cada entrada em `validationErrors` (espelhada em `details.errors`):

| Campo      | Tipo       | Significado                                                |
| ---------- | ---------- | ---------------------------------------------------------- |
| `path`     | `string`   | Caminho separado por pontos até o campo inválido (`'address.zip'`) |
| `message`  | `string`   | Mensagem legível por humanos (do Zod ou sobrescrita)       |
| `code`     | `string`   | Código do problema do Zod (`invalid_format`, `too_small`)  |
| `expected` | `unknown?` | O que era esperado (quando aplicável)                      |
| `received` | `unknown?` | O que foi recebido (quando aplicável)                      |

`path` é construído unindo o caminho do problema do Zod com `.` — assim, campos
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

## Traduzindo para formatos de cliente {#translating-to-client-formats}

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

(`getSimpleFormat` / `getDetailedFormat` também são os recursos certos para
colocar no corpo de uma resposta de API.)

## Erros de validação vs. erros de domínio {#validation-vs-domain-errors}

Duas categorias de erro são fáceis de confundir:

- **`ValidationError`** — a entrada não corresponde ao esquema. Status
  422. O cliente deve corrigir a entrada.
- **Um erro de conflito / domínio** — a entrada corresponde ao esquema, mas
  não pode ser aplicada (e-mail já em uso, pedido já enviado).
  Status 409, lançado via `Errors.conflict(...)` (um `TitanError` com
  `ErrorCode.CONFLICT`) ou um `DomainError`. O cliente deve tentar novamente com
  outra entrada ou exibir uma mensagem de domínio.

Use o correto. Lançar `ValidationError` para "e-mail já em
uso" diz ao cliente "seu e-mail está malformado", o que está errado.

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
  os detalhes estruturados; o cliente vê um 500 opaco.
- **Validar manualmente no corpo do método.** Anula o
  ganho de desempenho do validador pré-compilado e duplica o
  esquema. Use `@Validate` ou `@Contract`.
- **Retornar erros de validação como valores de sucesso.** Uma resposta 200
  com um array `errors` obriga o cliente a verificar tanto o status HTTP
  quanto o corpo. Lance o erro; deixe o framework sinalizar a falha.

→ Voltar para [Visão Geral da Validação](./overview.md).

## Uploads HTTP rejeitados {#rejected-http-uploads}

O transporte HTTP nativo do Node retorna um `413` correlacionado antes de invocar um
serviço quando o tamanho declarado ou o corpo transmitido em fluxo excede
`maxRequestSize`. Ele descarta o restante da entrada sem reter seus blocos.
Fechar o socket imediatamente após enviar a recusa pode reiniciar um upload
ainda em andamento, fazendo com que o cliente veja `EPIPE` ou `ECONNRESET` em vez do
resultado HTTP. Portanto, o transporte permite que as direções de resposta e requisição
terminem antes de um fechamento solicitado.

Uploads rejeitados permanecem limitados por `requestTimeout`; se a execução normal da
requisição tiver desabilitado explicitamente esse timeout, o padrão normal de 30 segundos
ainda limita o descarte de um corpo recusado. Um cliente que nunca conclui o
upload não pode manter essa requisição rejeitada ativa indefinidamente. Os limites de admissão
e a validação de serviço permanecem independentes.
