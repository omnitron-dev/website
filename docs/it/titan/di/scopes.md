---
sidebar_position: 3
id: "it/titan/di/scopes"
slug: "/it/docs/titan/di/scopes"
title: "Scope"
description: "Transient, Singleton, Scoped, Request — come Nexus decide quando riutilizzare un'istanza."
locale: "it"
canonicalId: "titan/di/scopes"
canonicalSha256: "605aed8b6f093a03"
---

# Scope {#scopes}

Uno scope rappresenta la risposta del container alla domanda: "quando devo creare una nuova istanza?"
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

| Scope         | Nuova istanza per …                                | Casi d'uso                                       |
| ------------- | -------------------------------------------------- | ------------------------------------------------ |
| `Singleton`   | Container (una per l'intera app)                   | Servizi stateless, infrastruttura (logger, pool DB) |
| `Transient`   | Chiamata `resolve()` (ogni volta)                  | Value object leggeri, builder                    |
| `Scoped`      | Scope di un container figlio                       | Stato per funzionalità, factory request-aware    |
| `Request`     | Scope di richiesta                                 | Dati per richiesta — utente corrente, ID richiesta |

`Singleton` è l'impostazione predefinita. La precedenza degli scope è: `scope`
esplicito del provider > metadati del decoratore di classe > opzioni di
registrazione (`useValue` restituisce sempre il valore fornito). Le risoluzioni
asincrone concorrenti partizionano le promise in corso per
`(scopeId, registration)` in modo che scope diversi non condividano mai promise
in sospeso.

## Singleton {#singleton}

Una sola istanza per l'intera durata di vita del container. Il container
memorizza nella cache il risultato della prima chiamata `resolve()` e lo
restituisce a ogni chiamata successiva.

```typescript
container.register(LOGGER, {
  useClass: ConsoleLogger,
  scope:    Scope.Singleton,        // default; can omit
});
```

**Da usare per**: servizi stateless, servizi che gestiscono infrastruttura
condivisa (pool, client, registry), servizi con costruzione costosa.

**Da evitare per**: servizi che mantengono stato per singola richiesta (utente
corrente, handle di transazione). Usa invece `Request`.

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

**Da usare per**: value object leggeri (builder, formattatori, calcolatori a
breve durata) la cui istanziazione è economica.

**Da evitare per**: servizi che allocano risorse (handle di file, socket, cache
di grandi dimensioni). Ogni istanza genera un leak se non viene rilasciata
esplicitamente.

## Scoped {#scoped}

Una istanza per ciascuno scope di container figlio. Usato per isolare lo stato
di una funzionalità o di un handler di richiesta.

```typescript
container.register(FEATURE_STATE, {
  useClass: FeatureState,
  scope:    Scope.Scoped,
});
```

Nel codice Titan di tutti i giorni, `Scoped` si sovrappone all'incapsulamento a
livello di modulo; di norma puoi ottenere lo stesso isolamento dichiarando il
provider nel modulo che possiede lo scope ed evitando di esportarlo.

## Request {#request}

Una istanza per ciascuno scope di richiesta. Il container crea uno scope figlio
per ogni richiesta (tipicamente per ogni chiamata Netron); i provider nello
scope `Request` vivono esattamente quanto quello scope.

```typescript
container.register(REQUEST_CONTEXT, {
  useClass: RequestContext,
  scope:    Scope.Request,
});
```

**Da usare per**:
- Mantenere l'utente corrente (impostato dal middleware di autenticazione,
  letto dalla logica di business).
- Propagare il contesto di trace tra gli handler all'interno di una singola
  richiesta.
- Handle di transazione per singola richiesta nei moduli DB.

**Da evitare per**: infrastruttura condivisa. Un pool di database in scope
`Request` creerebbe una nuova connessione per ogni richiesta — esattamente ciò
che il pool dovrebbe prevenire.

## Combinare gli scope — la regola "da più stretto a più ampio" {#mixing-scopes--the-narrower-into-wider-rule}

Un provider con scope più ampio **non dovrebbe** dipendere da uno con scope
più stretto (ad esempio, un singleton che inietta un oggetto in scope request):

```typescript
@Service({ name: 'users' })                 // Singleton (wider)
class UsersService {
  constructor(private ctx: RequestContext) {}   // Request (narrower) — avoid
}
```

Il motivo: un singleton vive per l'intera durata dell'app. Se cattura un oggetto
in scope request, quell'oggetto sopravvive al proprio scope e le richieste
successive vedranno dati obsoleti.

> **Nota sull'applicazione:** Sebbene `ScopeMismatchError` sia esportato da
> `@omnitron-dev/titan/nexus`, attualmente il container **non** lo rileva né lo
> lancia a runtime quando un singleton dipende da un provider in scope request.
> Fai rispettare questo confine tramite code review e test.

La soluzione: inietta una *factory* che risolve lo scope più stretto su
richiesta, oppure usa `@Lazy` (vedi [Token](./tokens.md)).

## Ciclo di vita per scope {#lifetime-by-scope}

| Scope         | Creato                            | Rilasciato                                          |
| ------------- | --------------------------------- | --------------------------------------------------- |
| `Singleton`   | Prima risoluzione                 | `container.dispose()`                               |
| `Transient`   | Ogni risoluzione                  | Mai (responsabilità del chiamante)                  |
| `Scoped`      | Prima risoluzione nello scope     | Rilascio dello scope figlio                         |
| `Request`     | Prima risoluzione nella richiesta | Fine della richiesta                                |

Le istanze `Transient` non vengono tracciate dal container. Se detengono
risorse, il chiamante deve occuparsi del loro rilascio.

## Anti-pattern {#anti-patterns}

- **`Singleton` per stato per singola richiesta.** Errore comune; di solito si
  risolve incapsulando lo stato in un servizio che inietta un contesto in scope
  `Request`.
- **`Transient` per servizi che detengono risorse.** Ogni istanza causa un
  leak. Usa `Singleton` o un pooling esplicito.
- **`Request` per calcolatori stateless.** Spreco di risorse — una nuova
  istanza per ogni richiesta, senza alcun vantaggio.
