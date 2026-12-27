---
sidebar_position: 5
id: "it/titan/di/multi-injection"
slug: "/it/docs/titan/di/multi-injection"
title: "Multi-iniezione"
description: "Un singolo token, molteplici provider — il pattern canonico per plugin, validatori e catene di middleware."
locale: "it"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# Multi-iniezione {#multi-injection}

La multi-iniezione consiste nell'associare un singolo token a più provider. Risolvendo il token si ottiene un array contenente tutti i provider registrati. È il fondamento di ogni pattern a plugin o registro in Titan.

## Il pattern di base {#the-basic-pattern}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createToken<IValidator[]>('Validators');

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
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

Un consumer inietta l'array:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@Inject(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

L'array contiene ogni provider registrato per `VALIDATORS`, nell'ordine in cui è stato registrato. Nuovi validatori definiti in nuovi moduli si integrano automaticamente senza modificare il consumer.

> Titan mette inoltre a disposizione un decoratore dedicato `@InjectAll(token)`
> (`@omnitron-dev/titan`) che risolve esplicitamente *tutti* i provider
> associati a un token in un array — usalo quando vuoi rendere l'intento
> inequivocabile nel punto di iniezione.

## Perché è importante {#why-this-matters}

L'alternativa — un registro mantenuto dal consumer — accoppia il consumer e chi contribuisce. Aggiungere un nuovo validatore significa dover modificare il consumer. Con la multi-iniezione, il consumer dipende da un token e i contributor dipendono dallo stesso token: i due non si incontrano mai direttamente.

Questo è il cuore di ogni punto di estensibilità in Titan:

- **Indicatori di stato (health indicator)** — i moduli contribuiscono, l'aggregatore consuma.
- **Middleware DI** — i moduli contribuiscono, il container consuma.
- **Middleware RPC Netron** — i moduli contribuiscono, Netron consuma.
- **Task delle fasi del ciclo di vita** — i moduli contribuiscono, il coordinatore consuma.
- **Gestori di eventi personalizzati** — i moduli contribuiscono, il bus consuma.

Tutti utilizzano la multi-iniezione al proprio interno.

## Multi-token tra moduli diversi {#cross-module-multi-tokens}

I multi-token si compongono tra moduli diversi. Se il modulo A registra due provider e il modulo B ne registra uno, un consumer che importa entrambi li riceve tutti e tre:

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

L'accumulazione corrisponde alla composizione a runtime di `imports`. Rimuovendo `ExtraValidatorsModule` dal modulo radice, `SignupService` vede solo i validatori principali — senza bisogno di alcuna altra modifica al codice.

## Ordine {#order}

I provider vengono registrati nell'ordine in cui vengono scoperti i rispettivi moduli, che segue il grafo degli `imports`. All'interno di un modulo, la registrazione segue l'ordine definito in `providers`. Il risultato è deterministico ma legato all'ordine di importazione, quindi se l'ordine è importante (ad esempio nelle catene di middleware), rendilo esplicito:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@Inject(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## Array vuoti opzionali {#optional-empty-arrays}

Se non è registrato alcun provider, la risoluzione di un multi-token restituisce un array vuoto — non `undefined` e senza lanciare eccezioni. Ciò significa che i consumer possono scrivere codice che gestisce in modo naturale l'assenza di contributor:

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## Mescolare multi e single {#mixing-multi-and-single}

Un token è o multi o singolo. Non puoi registrare un provider senza `multi: true` e un altro con `multi: true` sullo stesso token — il framework lancerà un errore in fase di registrazione.

Se hai bisogno del pattern "vince il primo", usa un normale token singolo combinato con `useExisting` per creare un alias verso l'implementazione scelta. Se invece ti serve il pattern "tutti quanti", usa la modalità multi.

## Un esempio reale — indicatori di stato {#a-real-example--health-indicators}

Il modulo dell'ecosistema `titan-health` utilizza la multi-iniezione in modo che qualsiasi modulo possa contribuire con un indicatore senza modificare il consumer:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createToken<IHealthIndicator[]>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useExisting: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Aggiungendo `PaymentsModule` al modulo radice, l'indicatore viene aggiunto all'aggregatore dello stato di salute. Rimuovendo il modulo, l'indicatore viene rimosso. Nessun'altra modifica al codice.

Il nome esatto e la struttura del token appartengono a `titan-health`; il pattern mostrato sopra rappresenta la ricetta generale per la multi-iniezione.

## Anti-pattern {#anti-patterns}

- **Dimenticare `multi: true`.** Senza questa opzione, la seconda registrazione sovrascrive la prima. Sintomo: nell'array compare un solo provider.
- **Mutare l'array risolto.** Il container non effettua una copia difensiva. Mutare l'array altera la risoluzione in cache. Tratta gli array risolti come sola lettura.
- **Comportamento dipendente dall'ordine senza ordinamento esplicito.** Se il tuo consumer presuppone un ordine specifico, codifica tale ordine nei provider stessi (campo `priority`, passaggio di ordinamento) — non affidarti alla coincidenza dell'ordine di importazione.
