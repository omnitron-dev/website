---
sidebar_position: 3
id: "it/titan/validation/error-handling"
slug: "/it/docs/titan/validation/error-handling"
title: "Gestione degli errori di validazione"
description: "Cosa vedono i client quando la validazione fallisce — e come personalizzarne la struttura."
locale: "it"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "5739b2e9c6766fe3"
---

# Gestione degli errori di validazione {#validation-error-handling}

Quando la validazione fallisce, il framework lancia una `ValidationError`. Il
client riceve sulla rete la stessa classe con lo stesso payload.
Questa pagina illustra il contenuto dell'errore e come personalizzarne
la struttura esposta al client.

## Struttura predefinita dell'errore {#default-error-shape}

La `ValidationError` canonica (da `@omnitron-dev/titan/errors`)
estende `TitanError`, quindi include `code` / `httpStatus` / `details`
come qualsiasi altro errore. I problemi di validazione si trovano in `details.errors` e
la posizione di ciascun problema è un **`path` sotto forma di stringa separata da punti**:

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

> La `ValidationError` leggera da
> `@omnitron-dev/titan/validation` (usata da `ValidationEngine`)
> differisce: in quel caso, `code` è la stringa `'VALIDATION_ERROR'` e
> `statusCode` è `422`, mentre il suo `toJSON()` emette `{ code, message,
> errors }`. Entrambe espongono i problemi in un array `errors`, non
> in `fields`.

Il codice di stato `422` segue la convenzione REST per indicare una richiesta "sintatticamente valida ma
semanticamente errata". Per le richieste che non riescono affatto a essere analizzate (msgpack
malformato, servizio sconosciuto), il framework usa `400`.

## Lato client {#on-the-client-side}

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

L'errore viene preservato sulla rete — Netron serializza il
`TitanError` e lo reidrata come la stessa classe (la gerarchia è
condivisa tramite `@omnitron-dev/netron-protocol`), così `code`, `httpStatus`
e `details` rimangono intatti.

## Errori strutturati per campo {#structured-field-errors}

Ogni voce in `validationErrors` (riflessa in `details.errors`):

| Campo      | Tipo       | Significato                                       |
| ---------- | ---------- | --------------------------------------------- |
| `path`     | `string`   | Percorso separato da punti al campo errato (`'address.zip'`)|
| `message`  | `string`   | Messaggio leggibile (da Zod o personalizzato) |
| `code`     | `string`   | Codice del problema Zod (`invalid_format`, `too_small`) |
| `expected` | `unknown?` | Valore atteso (quando applicabile)           |
| `received` | `unknown?` | Valore ricevuto (quando applicabile)           |

`path` viene costruito unendo il percorso del problema Zod con `.` — quindi i
campi annidati appaiono come `'address.zip'`. I form frontend possono usarlo direttamente:

```typescript
catch (e) {
  if (e instanceof ValidationError) {
    e.validationErrors.forEach((err) => {
      form.setFieldError(err.path, err.message);
    });
  }
}
```

## Personalizzare i messaggi {#customising-messages}

Messaggi per singolo campo tramite Zod:

```typescript
const Schema = z.object({
  email: z.string().email({ message: 'Please enter a valid email address.' }),
  age:   z.number().int().min(13, { message: 'You must be 13 or older.' }),
});
```

Oppure globalmente tramite una mappa di errori personalizzata:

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

## Tradurre nei formati per il client {#translating-to-client-formats}

La `ValidationError` canonica dispone di metodi helper per i formati
comuni e per le interrogazioni per singolo campo:

```typescript
const e = ...; // ValidationError instance

e.getSimpleFormat();
// { code: 'VALIDATION_ERROR', message, errors: ['Invalid email format', …] }

e.getDetailedFormat();
// { code: 'VALIDATION_ERROR', message, errors: [{ path, message, code, expected?, received? }, …] }

e.hasFieldError('email');   // boolean
e.getFieldErrors('email');  // [{ message, code }, …]
```

(`getSimpleFormat` / `getDetailedFormat` sono anche la scelta giusta da
inserire nel corpo di una risposta API.)

## Errori di validazione vs errori di dominio {#validation-vs-domain-errors}

Due categorie di errori sono facili da confondere:

- **`ValidationError`** — l'input non corrisponde allo schema. Stato
  422. Il client deve correggere l'input.
- **Un errore di conflitto / dominio** — l'input corrisponde allo schema ma
  non può essere applicato (email già registrata, ordine già spedito).
  Stato 409, lanciato tramite `Errors.conflict(...)` (un `TitanError` con
  `ErrorCode.CONFLICT`) o una `DomainError`. Il client deve riprovare con
  un input diverso o mostrare un messaggio di dominio.

Usa quello giusto. Lanciare `ValidationError` per "email già
registrata" comunica al client "la tua email è malformata", il che è sbagliato.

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

- **Catturare `ValidationError` e rilanciarla come `Error`.** Elimina
  i dettagli strutturati; il client vede un 500 opaco.
- **Validare manualmente nel corpo del metodo.** Annulla il
  vantaggio prestazionale del validatore precompilato e duplica lo
  schema. Usa `@Validate` o `@Contract`.
- **Restituire errori di validazione come valori di successo.** Una risposta 200
  con un array `errors` costringe il client a controllare sia lo stato HTTP
  sia il corpo. Lancia l'errore; lascia che sia il framework a segnalare il fallimento.

→ Torna a [Panoramica sulla validazione](./overview.md).

## Upload HTTP rifiutati {#rejected-http-uploads}

Il trasporto HTTP nativo di Node restituisce un `413` correlato prima di invocare un
servizio quando la lunghezza dichiarata o il corpo in streaming supera
`maxRequestSize`. Scarta l'input rimanente senza trattenerne i chunk.
Chiudere immediatamente il socket dopo aver inviato il rifiuto può interrompere un upload
ancora in corso, facendo vedere al client `EPIPE` o `ECONNRESET` invece del
risultato HTTP. Il trasporto consente quindi alle direzioni di risposta e richiesta
di completarsi prima di una chiusura richiesta.

Gli upload rifiutati restano limitati da `requestTimeout`; se l'esecuzione
ordinaria delle richieste ha disabilitato esplicitamente tale timeout, il valore predefinito normale di 30 secondi
limita comunque lo smaltimento del corpo rifiutato. Un client che non completa mai
l'upload non può mantenere attiva indefinitamente la richiesta rifiutata. I limiti di ammissione
e la validazione del servizio restano indipendenti.
