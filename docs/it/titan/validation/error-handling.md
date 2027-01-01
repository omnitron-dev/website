---
sidebar_position: 3
id: "it/titan/validation/error-handling"
slug: "/it/docs/titan/validation/error-handling"
title: "Gestione degli errori di validazione"
description: "Cosa vedono i client quando la validazione fallisce — e come personalizzarlo."
locale: "it"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "70f48231769aff08"
---

# Gestione degli errori di validazione {#validation-error-handling}

Gli errori di validazione assumono una di due forme a seconda del livello che è stato eseguito:

- **La validazione automatica dell'input `@Contract` in Netron RPC (`validateMethodInput`)**
  solleva un `TitanError` con `code: ErrorCode.INVALID_ARGUMENT` (`400`),
  `message: 'Input validation failed'` e `details.fields` popolato **solo**
  quando `NODE_ENV === 'development'` (dettagli minimi in produzione prevengono
  l'esposizione dello schema).
- **`ValidationEngine` / `ValidationMiddleware` (che incapsulano esplicitamente `@Validate`
  o `@Contract`)** sollevano `ValidationError` (stato `422`) con errori strutturati
  per singolo campo.

Questa pagina tratta entrambe le forme di errore e come personalizzare i messaggi
di validazione rivolti ai client.

## Forma predefinita dell'errore {#default-error-shape}

### Errore automatico `@Contract` in Netron RPC (`400 INVALID_ARGUMENT`) {#automatic-netron-rpc-contract-failure-400-invalidargument}

Quando il dispatcher RPC integrato di Netron rifiuta un argomento `input`
`@Contract` non valido, i client ricevono un `TitanError` (`400`) anziché un `ValidationError`
(`422`):

```typescript
{
  name:       'TitanError',
  code:       400,                       // ErrorCode.INVALID_ARGUMENT
  httpStatus: 400,
  message:    'Input validation failed',
  details: {
    message: 'Invalid input',
    // fields is included ONLY when NODE_ENV === 'development'
    fields:  [{ path: 'email', message: 'Invalid email address', code: 'invalid_format' }],
  },
}
```

### `ValidationError` (`422`) da `@omnitron-dev/titan/errors` e `ValidationMiddleware` {#validationerror-422-from-omnitron-dev-titan-errors-and-validationmiddleware}

Il `ValidationError` canonico (da `@omnitron-dev/titan/errors`)
estende `TitanError`, quindi contiene `code` / `httpStatus` / `details`
come qualsiasi altro errore. I problemi di validazione si trovano in `details.errors` e
la posizione di ciascun problema è un **`path` sotto forma di stringa puntata**:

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

> Il `ValidationError` leggero di
> `@omnitron-dev/titan/validation` (usato da `ValidationEngine`)
> differisce: lì, `code` è la stringa `'VALIDATION_ERROR'`,
> `statusCode` è `422` e il suo `toJSON()` emette `{ code, message,
> errors }`. Entrambi espongono i problemi sotto un array `errors`, non
> `fields`.

Il codice di stato `422` segue la convenzione REST per "sintatticamente valido ma
semanticamente errato". Per le richieste che non riescono affatto a essere analizzate (msgpack
malformato, servizio sconosciuto), il framework usa `400`.

## Lato client {#on-the-client-side}

Controlla sia `ValidationError` (`422`, quando il tuo servizio solleva un
`ValidationError` canonico o utilizza `ValidationMiddleware`) sia
`ErrorCode.INVALID_ARGUMENT` (`400`, quando il controllo automatico `@Contract` di Netron
sull'input rifiuta una chiamata):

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

Quando un servizio solleva il `ValidationError` canonico da
`@omnitron-dev/titan/errors` (o `TitanError` dal controllo automatico
`@Contract` di Netron), Netron serializza il `TitanError` e lo reidrata sui
peer binari (e lo mappa su stato HTTP + corpo JSON su HTTP), preservando
`code`, `httpStatus` e `details`.

:::caution{title="Trappola della doppia classe in-process"}
Quando si catturano errori di validazione **in-process** da `ValidationEngine` o
`ValidationMiddleware` (che incapsulano `@Validate` / `@Contract`), l'oggetto sollevato
è il `ValidationError` leggero da `@omnitron-dev/titan/validation` —
**non** la sottoclasse di `TitanError` da `@omnitron-dev/titan/errors`. Verificare
`e instanceof ValidationError` rispetto alla classe di `/errors` restituisce `false`
in-process; importa il `ValidationError` corrispondente da
`@omnitron-dev/titan/validation` oppure controlla
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Errori strutturati per campo {#structured-field-errors}

Ogni voce in `validationErrors` (riflessa in `details.errors`):

| Campo      | Tipo       | Significato                                              |
| ---------- | ---------- | -------------------------------------------------------- |
| `path`     | `string`   | Percorso puntato verso il campo errato (`'address.zip'`) |
| `message`  | `string`   | Messaggio leggibile (da Zod o personalizzato)            |
| `code`     | `string`   | Codice di errore Zod (`invalid_format`, `too_small`)     |
| `expected` | `unknown?` | Valore atteso (quando applicabile)                       |
| `received` | `unknown?` | Valore ricevuto (quando applicabile)                     |

`path` viene costruito unendo il percorso dell'errore Zod con `.` — quindi i
campi annidati risultano come `'address.zip'`. I form frontend possono usarlo direttamente:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Personalizzazione dei messaggi {#customising-messages}

Messaggi per singolo campo tramite Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Oppure globalmente attraverso una error map personalizzata:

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

## Traduzione nei formati per il client {#translating-to-client-formats}

Il `ValidationError` canonico dispone di metodi helper per i formati
comuni e per interrogazioni per singolo campo:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` sono anche la soluzione adatta da
inserire nel corpo di una risposta API.)

## Errori di validazione vs errori di dominio {#validation-vs-domain-errors}

Due categorie di errori sono facili da confondere:

- **`ValidationError`** — l'input non corrisponde allo schema. Stato
  422. Il client dovrebbe correggere l'input.
- **Un errore di conflitto / dominio** — l'input corrisponde allo schema ma
  non può essere applicato (email già registrata, ordine già spedito).
  Stato 409, sollevato tramite `Errors.conflict(...)` (un `TitanError` con
  `ErrorCode.CONFLICT`) o un `DomainError`. Il client dovrebbe riprovare con
  un input diverso o mostrare un messaggio di dominio.

Usa quello giusto. Sollevare `ValidationError` per "email già
registrata" comunica al client "la tua email è malformata", il che è errato.

```typescript
@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  const existing = await this.repo.findByEmail(input.email);
  if (existing) throw Errors.conflict('email already registered', { email: input.email });
  // … create user
}
```

## Anti-pattern {#anti-patterns}

- **Catturare `ValidationError` e risollevarlo come `Error`.** Elimina
  il dettaglio strutturato; il client vede un opaco 500.
- **Validare manualmente nel corpo del metodo.** Annulla il
  guadagno prestazionale del validatore pre-compilato e duplica lo
  schema. Usa `@Validate` o `@Contract`.
- **Restituire gli errori di validazione come valori di successo.** Una risposta 200
  con un array `errors` costringe il client a controllare sia lo stato HTTP
  sia il corpo. Solleva l'errore; lascia che sia il framework a segnalare il fallimento.

→ Torna alla [Panoramica della validazione](./overview.md).

## Upload HTTP rifiutati {#rejected-http-uploads}

Il trasporto HTTP nativo di Node restituisce un `413` correlato prima di invocare un
servizio quando la lunghezza dichiarata o il corpo in streaming supera
`maxRequestSize`. Scarta l'input rimanente senza trattenerne i chunk.
Chiudere il socket immediatamente dopo l'invio del rifiuto può resettare un upload
ancora in corso, facendo sì che il client riceva `EPIPE` o `ECONNRESET` anziché il
risultato HTTP. Il trasporto consente quindi alle direzioni di risposta e richiesta
di completarsi prima di una chiusura richiesta.

Gli upload rifiutati rimangono vincolati a `requestTimeout`; se l'esecuzione ordinaria
della richiesta ha disabilitato esplicitamente quel timeout, il valore predefinito normale di 30 secondi
limita comunque lo smaltimento di un corpo rifiutato. Un client che non completa mai
l'upload non può mantenere in vita indefinitamente quella richiesta rifiutata. I limiti di ammissione
e la validazione del servizio restano indipendenti.
