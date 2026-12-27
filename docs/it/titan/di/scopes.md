---
sidebar_position: 3
id: "it/titan/di/scopes"
slug: "/it/docs/titan/di/scopes"
title: "Gli scope"
description: "Transient, Singleton, Scoped, Request — come Nexus decide quando riutilizzare un'istanza."
locale: "it"
canonicalId: "titan/di/scopes"
canonicalSha256: "262ad769fe9bf46b"
---

# Gli scope {#scopes}

Uno scope è la risposta del container alla domanda: "quando devo creare una nuova istanza?"
Nexus ne prevede quattro:

```typescript
import { Scope } from '@omnitron-dev/titan/nexus';

Scope.Transient   // 'transient'
Scope.Singleton   // 'singleton'  (default)
Scope.Scoped      // 'scoped'
Scope.Request     // 'request'
```

```mermaid
flowchart LR
  Resolve[container.resolve]
  Resolve --> CheckScope{Scope?}
  CheckScope -->|Singleton| GlobalCache[(Global instance cache)]
  CheckScope -->|Transient| New[Construct fresh]
  CheckScope -->|Scoped| ChildCache[(Child-container cache)]
  CheckScope -->|Request| ReqCache[(Per-request cache)]
  GlobalCache --> Return
  New --> Return
  ChildCache --> Return
  ReqCache --> Return
```

| Scope         | Nuova istanza per …                                | Da usare per                                              |
| ------------- | -------------------------------------------------- | --------------------------------------------------------- |
| `Singleton`   | Container (una per l'intera applicazione)          | Servizi stateless, infrastruttura (logger, pool DB)       |
| `Transient`   | Chiamata a `resolve()` (ogni volta)                | Value object leggeri, builder                             |
| `Scoped`      | Scope del container figlio                         | Stato per singola feature, factory legate alla richiesta  |
| `Request`     | Scope della richiesta                              | Dati per singola richiesta — utente corrente, request id  |

`Singleton` è il valore predefinito.

## Singleton {#singleton}

Un'unica istanza per l'intero ciclo di vita del container. Il container mette in cache
il risultato della prima chiamata a `resolve()` e lo restituisce a ogni
chiamata successiva.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Da usare per**: servizi stateless, servizi che mantengono infrastruttura
condivisa (pool, client, registry), servizi la cui costruzione è
costosa.

**Da evitare per**: servizi che mantengono uno stato per singola richiesta (utente corrente,
handle di transazione). In questi casi usa `Request`.

## Transient {#transient}

Una nuova istanza ogni volta che il container risolve il token.

```typescript
container.register(REQUEST_BUILDER, {
  useClass: RequestBuilder,
  scope:    Scope.Transient,
});

const a = container.resolve(REQUEST_BUILDER);
const b = container.resolve(REQUEST_BUILDER);
a === b;  // false
```

**Da usare per**: value object leggeri (builder, formatter,
calcolatori a vita breve) la cui istanziazione è economica.

**Da evitare per**: servizi che allocano risorse (file handle,
socket, cache di grandi dimensioni). Ogni istanza causa un leak se non viene
rilasciata esplicitamente.

## Scoped {#scoped}

Un'unica istanza per scope di un container figlio. Serve a isolare lo stato per una
funzionalità o per un gestore di richieste.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Nel codice Titan di tutti i giorni, `Scoped` si sovrappone all'incapsulamento
a livello di modulo; di solito puoi ottenere lo stesso isolamento
dichiarando il provider nel modulo che possiede lo scope ed evitando di
esportarlo.

## Request {#request}

Un'unica istanza per scope di richiesta. Il container crea uno scope figlio
per ciascuna richiesta (tipicamente per ogni chiamata Netron); i provider con scope `Request`
vivono esattamente quanto quello scope.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Da usare per**:
- Mantenere l'utente corrente (impostato dal middleware di autenticazione, letto dalla
  business logic).
- Propagare il contesto di tracciamento tra gli handler all'interno di una stessa richiesta.
- Handle di transazione per singola richiesta nei moduli DB.

**Da evitare per**: infrastruttura condivisa. Un pool di database con scope
`Request` creerebbe una nuova connessione per ogni richiesta — esattamente ciò che il
pool serve a evitare.

## Combinare gli scope — la regola "più ristretto nel più ampio" {#mixing-scopes--the-narrower-into-wider-rule}

Un provider con uno scope più ampio **non deve** dipendere da uno con uno scope più
ristretto. Questo genera un `ScopeMismatchError`:

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — invalid
}
```

Perché: un singleton vive per l'intera durata dell'applicazione. Se cattura un
oggetto con scope di richiesta, quell'oggetto sopravvive al proprio scope. Le richieste
successive vedranno dati obsoleti.

La soluzione: inietta una *factory* che risolva lo scope più ristretto su
richiesta, oppure usa `Lazy` (vedi [Token](./tokens.md)).

## Ciclo di vita per scope {#lifetime-by-scope}

| Scope         | Creazione                           | Rilascio (`dispose`)                                |
| ------------- | ----------------------------------- | --------------------------------------------------- |
| `Singleton`   | Prima risoluzione (`resolve`)       | `container.dispose()`                               |
| `Transient`   | Ogni risoluzione (`resolve`)        | Mai (a carico del chiamante)                        |
| `Scoped`      | Prima risoluzione nello scope       | Rilascio dello scope figlio                         |
| `Request`     | Prima risoluzione nella richiesta   | Fine della richiesta                                |

Le istanze `Transient` non vengono tracciate dal container. Se
detengono risorse, spetta al chiamante rilasciarle.

## Anti-pattern {#anti-patterns}

- **`Singleton` per lo stato per singola richiesta.** Errore frequente; di solito
  si risolve incapsulando lo stato in un servizio che inietta un
  contesto con scope `Request`.
- **`Transient` per servizi che detengono risorse.** Ogni istanza
  causa un leak. Usa `Singleton` o un pooling esplicito.
- **`Request` per calcolatori stateless.** Spreco di risorse — una nuova
  istanza per ogni richiesta, senza alcun vantaggio.
