---
sidebar_position: 5
id: "it/titan/di/multi-injection"
slug: "/it/docs/titan/di/multi-injection"
title: "Multi-iniezione"
description: "Un token, molti provider: il pattern canonico per plugin, validatori e catene di middleware."
locale: "it"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "073a9fcea4bd091b"
---

# Multi-iniezione {#multi-injection}

La multi-iniezione consiste nell'associare un singolo token a molti provider. Risolvendo il token si ottiene un array contenente tutti i provider registrati. È la base per ogni pattern di plugin o registro in Titan.

## Il pattern di base {#the-basic-pattern}

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';
import { Injectable, Module, Service } from '@omnitron-dev/titan';
import { InjectAll, Public } from '@omnitron-dev/titan/decorators';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createMultiToken<IValidator>('Validators');

@Injectable()
class EmailValidator implements IValidator {
  name = 'email';
  validate(input: unknown) { return typeof input === 'string' && input.includes('@'); }
}

@Injectable()
class PasswordValidator implements IValidator {
  name = 'password';
  validate(input: unknown) { return typeof input === 'string' && input.length >= 8; }
}

@Module({
  providers: [
    EmailValidator,
    PasswordValidator,
    { provide: VALIDATORS, useToken: EmailValidator,    multi: true },
    { provide: VALIDATORS, useToken: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

(`useExisting` è accettato anche a runtime tramite `defineExisting` / `@Module`,
mentre `ProviderWithToken` tipizza la proprietà alias come `useToken`.)

Un consumer inietta l'array con `@InjectAll` (oppure `@InjectMany`) da
`@omnitron-dev/titan/decorators` — **non** con `@Inject`, che risolve solo il
primo provider:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

L'array contiene ogni provider registrato su `VALIDATORS`,
nell'ordine in cui sono stati registrati. Nuovi validatori in nuovi moduli
si integrano senza dover modificare il consumer.

> **Usa `@InjectAll` / `resolveAll` — non `@Inject` / `resolve`:**
> `@InjectAll(token)` e `@InjectMany(token)` sono esportati da
> `@omnitron-dev/titan/decorators` (non dalla root `@omnitron-dev/titan`).
> Da codice, chiama `container.resolveAll(VALIDATORS)` — la chiamata semplice
> `container.resolve(VALIDATORS)` risolve **solo il primo** provider
> registrato. Quando registri programmaticamente su un token non multi, passa
> `{ multi: true }` come terzo argomento a `container.register(token, provider, { multi: true })`
> (oppure crea il token con `createMultiToken<T>(name)`).

## Perché è importante {#why-this-matters}

L'alternativa — un registro mantenuto dal consumer — accoppia consumer
e contributor. Aggiungere un nuovo validatore significa modificare il consumer.
Con la multi-iniezione, il consumer dipende da un token e i contributor
dipendono dallo stesso token. I due non si incontrano mai.

Questo è il principio alla base di ogni punto di estensibilità in Titan:

- **Indicatori di health** — i moduli contribuiscono, l'aggregatore
  consuma.
- **Middleware DI** — i moduli contribuiscono, il container consuma.
- **Middleware RPC di Netron** — i moduli contribuiscono, Netron consuma.
- **Task delle fasi del ciclo di vita** — i moduli contribuiscono, il coordinatore
  consuma.
- **Handler di eventi personalizzati** — i moduli contribuiscono, il bus consuma.

Tutti utilizzano la multi-iniezione sotto il cofano.

## Multi-token tra moduli diversi {#cross-module-multi-tokens}

I multi-token si compongono tra moduli diversi. Se il modulo A registra due
provider e il modulo B ne registra uno, un consumer che importa entrambi
li riceve tutti e tre:

```typescript
@Module({
  providers: [
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class CoreValidatorsModule {}

@Module({
  providers: [
    { provide: VALIDATORS, useExisting: PhoneNumberValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ExtraValidatorsModule {}

@Module({
  imports: [CoreValidatorsModule, ExtraValidatorsModule],
  providers: [SignupService],
})
class AppModule {}

// SignupService gets [EmailValidator, PasswordValidator, PhoneNumberValidator]
```

L'accumulazione è la composizione a runtime di `imports`. Rimuovi
`ExtraValidatorsModule` dal modulo root e `SignupService` vedrà solo
i validatori principali, senza alcun'altra modifica al codice.

## Ordine {#order}

I provider vengono registrati nell'ordine in cui vengono scoperti i rispettivi moduli,
che segue il grafo degli `imports`. All'interno di un modulo, la registrazione segue
l'ordine in `providers`. Il risultato è deterministico ma legato all'ordine
di importazione; quindi, se l'ordine è rilevante (ad esempio per le catene di middleware),
rendilo esplicito:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@InjectAll(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Array vuoti opzionali {#optional-empty-arrays}

Quando nessun provider è registrato su `VALIDATORS`, `container.resolveAll(VALIDATORS)`
restituisce un array vuoto `[]` (mentre `container.resolve(VALIDATORS)` solleva
`DependencyNotFoundError`). Usa sempre `resolveAll` / `@InjectAll` in modo che
il caso senza contributor funzioni in modo pulito:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mescolare registrazioni multi e singole {#mixing-multi-and-single}

Registrare un provider con `multi: true` su un token che ha già una registrazione
singola converte la registrazione di quel token in una lista di multi-provider
contenente sia il provider originale sia quello nuovo (non solleva errori).
Registrare un *secondo* provider singolo senza `multi: true` (e senza
`{ override: true }`) solleva `DuplicateRegistrationError`. Mantieni ogni token
coerentemente singolo oppure multi (`createMultiToken<T>`) per evitare ambiguità.

## Un esempio reale — indicatori di health {#a-real-example--health-indicators}

Il modulo dell'ecosistema `titan-health` usa la multi-iniezione affinché qualsiasi
modulo possa contribuire con un indicatore senza modificare il consumer:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createMultiToken<IHealthIndicator>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useToken: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Aggiungendo `PaymentsModule` al modulo root, l'indicatore viene aggiunto
all'aggregatore di health. Rimuovendo il modulo, l'indicatore viene rimosso.
Nessun'altra modifica al codice.

Il nome esatto e la struttura del token appartengono a `titan-health`; il
pattern mostrato sopra è lo schema generale per la multi-iniezione.

## Anti-pattern {#anti-patterns}

- **Dimenticare `multi: true`.** Senza `multi: true` (o `createMultiToken`
  con `{ multi: true }` esplicito su `container.register`), una seconda
  registrazione solleva `DuplicateRegistrationError` a meno che non venga
  passato `{ override: true }`.
- **Usare `@Inject` / `container.resolve` su un multi-token.** Entrambi restituiscono
  solo il primo provider (e `resolve` solleva un'eccezione quando è vuoto); usa sempre
  `@InjectAll` (da `@omnitron-dev/titan/decorators`) e `container.resolveAll`.
- **Comportamento dipendente dall'ordine senza ordinamento esplicito.** `resolveAll`
  restituisce un nuovo array a ogni chiamata, ordinato in base alla registrazione. Se il tuo consumer presuppone
  un ordine specifico, codifica quell'ordine nei provider stessi (campo `priority`,
  passaggio di ordinamento) — non fare affidamento sulla casualità dell'ordine di importazione.
