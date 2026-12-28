---
sidebar_position: 3
id: "it/titan/di/scopes"
slug: "/it/docs/titan/di/scopes"
title: "Gli scope"
description: "Transient, Singleton, Scoped, Request — come Nexus decide quando riutilizzare un'istanza."
locale: "it"
canonicalId: "titan/di/scopes"
canonicalSha256: "988d770355a2a23a"
---

# Gli scope {#scopes}

Uno scope è la risposta del container alla domanda "quando devo creare una nuova istanza?"
Nexus ne offre quattro:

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

| Scope         | Nuova istanza per …                                | Da usare per                                                |
| ------------- | -------------------------------------------------- | ----------------------------------------------------------- |
| `Singleton`   | Container (una per l'intera applicazione)          | Servizi stateless, infrastruttura (logger, pool DB)         |
| `Transient`   | Chiamata `resolve()` (ogni volta)                  | Value object leggeri, builder                               |
| `Scoped`      | Scope del container figlio                         | Stato per singola funzionalità, factory legate alla richiesta |
| `Request`     | Scope della richiesta                              | Dati per richiesta — utente corrente, ID richiesta          |

`Singleton` è il valore predefinito.

## Singleton {#singleton}

Un'unica istanza per l'intera durata di vita del container. Il container mette in cache
il risultato della prima chiamata a `resolve()` e lo restituisce a ogni
chiamata successiva.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Da usare per**: servizi stateless, servizi che gestiscono infrastruttura
condivisa (pool, client, registry), servizi la cui costruzione è
costosa.

**Da evitare per**: servizi che mantengono stato per singola richiesta (utente corrente,
handle di transazione). Usa invece `Request`.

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
calcolatori di breve durata) la cui istanziazione è economica.

**Da evitare per**: servizi che allocano risorse (file handle,
socket, cache di grandi dimensioni). Ogni istanza causa leak di risorse se non viene
dismessa esplicitamente.

## Scoped {#scoped}

Un'istanza per ogni scope di container figlio. Usato per isolare lo stato di una
funzionalità o di un handler di richiesta.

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

Un'istanza per ogni scope di richiesta. Il container crea uno scope figlio
per ciascuna richiesta (tipicamente per ogni chiamata Netron); i provider in
scope `Request` vivono esattamente quanto quello scope.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Da usare per**:
- Mantenere l'utente corrente (impostato dal middleware di autenticazione, letto dalla
  logica di business).
- Trasportare il contesto di trace tra i vari handler all'interno di una singola richiesta.
- Handle di transazione per singola richiesta nei moduli DB.

**Da evitare per**: infrastruttura condivisa. Un pool di database in scope
`Request` creerebbe una nuova connessione per ogni richiesta — esattamente ciò che il
pool è progettato per evitare.

## Combinare gli scope — la regola "dal più ristretto al più ampio" {#mixing-scopes--the-narrower-into-wider-rule}

Un provider con scope più ampio **non dovrebbe** dipendere da uno con scope più
ristretto (ad esempio, un singleton che inietta un oggetto in scope `Request`):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Perché: un singleton vive per l'intera applicazione. Se cattura un
oggetto in scope `Request`, quell'oggetto sopravvive al proprio scope e le richieste
successive vedranno dati obsoleti.

> **Nota sull'applicazione della regola:** Sebbene `ScopeMismatchError` sia esportato da
> `@omnitron-dev/titan/nexus`, il container al momento **non** lo rileva né lo
> lancia a runtime quando un singleton dipende da un provider in scope `Request`.
> Fai rispettare questo confine tramite code review e test.

La soluzione: inietta una *factory* che risolva lo scope più ristretto
su richiesta, oppure usa `@Lazy` (vedi [Token](./tokens.md)).

## Ciclo di vita per scope {#lifetime-by-scope}

| Scope         | Creazione                         | Dismissione                                         |
| ------------- | --------------------------------- | --------------------------------------------------- |
| `Singleton`   | Prima risoluzione                 | `container.dispose()`                               |
| `Transient`   | Ogni risoluzione                  | Mai (responsabilità del chiamante)                  |
| `Scoped`      | Prima risoluzione nello scope     | Dismissione dello scope figlio                      |
| `Request`     | Prima risoluzione nella richiesta | Fine della richiesta                                |

Le istanze `Transient` non sono tracciate dal container. Se
detengono risorse, spetta al chiamante dismetterle.

## Anti-pattern {#anti-patterns}

- **`Singleton` per lo stato per singola richiesta.** Errore comune; di solito
  si risolve incapsulando lo stato in un servizio che inietta un
  contesto in scope `Request`.
- **`Transient` per servizi che detengono risorse.** Ogni istanza
  causa leak. Usa `Singleton` o un pooling esplicito.
- **`Request` per calcolatori stateless.** Uno spreco — una nuova
  istanza per ogni richiesta, senza alcun vantaggio.
