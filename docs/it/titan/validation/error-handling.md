---
sidebar_position: 3
id: "it/titan/validation/error-handling"
slug: "/it/docs/titan/validation/error-handling"
title: "Gestione degli errori di validazione"
description: "Cosa vedono i client quando la validazione fallisce — e come modellarne la struttura."
locale: "it"
canonicalId: "titan/validation/error-handling"
canonicalSha256: "48a521823c61380a"
---

# Gestione degli errori di validazione {#validation-error-handling}

Quando la validazione fallisce, il framework solleva un `ValidationError`. Il
client riceve la stessa classe con lo stesso payload attraverso la rete.
Questa pagina descrive il contenuto dell'errore e come personalizzare la
struttura esposta al client.

## Struttura predefinita dell'errore {#default-error-shape}

Il `ValidationError` canonico (da `@omnitron-dev/titan/errors`)
estende `TitanError`, quindi contiene `code` / `httpStatus` / `details`
come qualsiasi altro errore. I problemi di validazione si trovano in `details.errors` e
la posizione di ciascun problema è un **`path` espresso come stringa puntata**:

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
> è diverso: in quel caso, `code` è la stringa `'VALIDATION_ERROR'` e
> `statusCode` è `422`, mentre il suo `toJSON()` produce `{ code, message,
> errors }`. Entrambi espongono i problemi sotto un array `errors`, non
> `fields`.

Il codice di stato `422` segue la convenzione REST per "sintatticamente valido ma
semanticamente errato". Per le richieste che non riescono affatto a essere analizzate (msgpack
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

L'errore viene preservato attraverso la rete — Netron serializza il
`TitanError` e lo reidrata come la stessa classe (la gerarchia è
condivisa tramite `@omnitron-dev/netron-protocol`), quindi `code`, `httpStatus`
e `details` rimangono intatti.

:::caution{title="Trappola della doppia classe in-process"}
Quando si catturano errori di validazione **in-process** (al di fuori della deserializzazione
di rete di Netron), `ValidationEngine`, `@Validate` e `@Contract` sollevano il
`ValidationError` leggero da `@omnitron-dev/titan/validation` — **non**
la sottoclasse di `TitanError` da `@omnitron-dev/titan/errors`. Verificare
`e instanceof ValidationError` rispetto alla classe di `/errors` restituisce `false`
in-process; importare il `ValidationError` corrispondente da
`@omnitron-dev/titan/validation` oppure verificare
`e?.code === 'VALIDATION_ERROR' || e?.code === ErrorCode.VALIDATION_ERROR`.
:::

## Errori strutturati sui campi {#structured-field-errors}

Ogni voce in `validationErrors` (riflessa in `details.errors`):

| Campo      | Tipo       | Significato                                                 |
| ---------- | ---------- | ----------------------------------------------------------- |
| `path`     | `string`   | Percorso puntato al campo errato (`'address.zip'`)          |
| `message`  | `string`   | Messaggio leggibile (da Zod o sovrascritto)                 |
| `code`     | `string`   | Codice di errore Zod (`invalid_format`, `too_small`)        |
| `expected` | `unknown?` | Valore atteso (quando applicabile)                          |
| `received` | `unknown?` | Valore ricevuto (quando applicabile)                        |

`path` viene costruito unendo il percorso del problema Zod con `.` — così i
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

## Traduzione nei formati per il client {#translating-to-client-formats}

Il `ValidationError` canonico dispone di metodi helper per i formati
più comuni e per le interrogazioni per singolo campo:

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

- **`ValidationError`** — l'input non rispetta lo schema. Stato
  422. Il client deve correggere l'input.
- **Un errore di conflitto / dominio** — l'input rispetta lo schema ma
  non può essere applicato (email già utilizzata, ordine già spedito).
  Stato 409, sollevato tramite `Errors.conflict(...)` (un `TitanError` con
  `ErrorCode.CONFLICT`) o un `DomainError`. Il client deve riprovare con
  un input diverso o mostrare un messaggio di dominio.

Usa quello giusto. Sollevare `ValidationError` per "email già
utilizzata" comunica al client "la tua email è malformata", il che è sbagliato.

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

- **Catturare `ValidationError` e rilanciarlo come `Error`.** Elimina
  i dettagli strutturati; il client vede un 500 opaco.
- **Validare manualmente nel corpo del metodo.** Annulla il
  vantaggio prestazionale del validatore precompilato e duplica lo
  schema. Usa `@Validate` o `@Contract`.
- **Restituire gli errori di validazione come valori di successo.** Una risposta 200
  con un array `errors` costringe il client a controllare sia lo stato HTTP
  sia il corpo. Solleva l'errore; lascia che sia il framework a segnalare il fallimento.

→ Torna a [Panoramica della validazione](./overview.md).

## Upload HTTP rifiutati {#rejected-http-uploads}

Il trasporto HTTP nativo di Node restituisce un `413` correlato prima di invocare un
servizio quando la lunghezza dichiarata o il corpo trasmesso in streaming supera
`maxRequestSize`. Scarta il resto dell'input senza trattenerne i chunk.
Chiudere il socket immediatamente dopo aver inviato il rifiuto può interrompere un upload
ancora in corso, facendo sì che il client veda `EPIPE` o `ECONNRESET` invece del
risultato HTTP. Il trasporto consente quindi alle direzioni di risposta e richiesta
di completarsi prima di una chiusura richiesta.

Gli upload rifiutati restano limitati da `requestTimeout`; se l'esecuzione ordinaria
della richiesta ha esplicitamente disabilitato tale timeout, il normale valore predefinito
di 30 secondi continua comunque a limitare lo smaltimento di un corpo rifiutato. Un client che non
completa mai l'upload non può mantenere in vita quella richiesta rifiutata all'infinito. I limiti
di ammissione e la validazione del servizio restano indipendenti.
