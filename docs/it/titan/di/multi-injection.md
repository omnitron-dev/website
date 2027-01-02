---
sidebar_position: 5
id: "it/titan/di/multi-injection"
slug: "/it/docs/titan/di/multi-injection"
title: "Iniezione multipla"
description: "Un token, più provider: il pattern canonico per plugin, validatori e catene di middleware."
locale: "it"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# Iniezione multipla {#multi-injection}

L'iniezione multipla associa un singolo token a più provider. La risoluzione del token
restituisce un array che li contiene tutti. È la base di ogni pattern a plugin
o registro in Titan.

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
mentre `ProviderWithToken` tipizza la proprietà dell'alias come `useToken`.)

Un consumer inietta l'array con `@InjectAll` (o `@InjectMany`) da
`@omnitron-dev/titan/decorators` — **non** con `@Inject`, che risolve solo il
primo provider:

```typescript
// Import `Errors` from '@omnitron-dev/titan/errors'
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) {
        throw Errors.validation([{ field: v.name, message: `${v.name} failed` }]);
      }
    }
    // …
  }
}
```

L'array contiene ogni provider registrato su `VALIDATORS`,
nell'ordine in cui è stato registrato. Le registrazioni multi-provider non transient
ricevono chiavi di cache `Symbol` private in modo che più provider sullo stesso token
(o attraverso container antenati) non entrino mai in collisione in `instances` o
`scopedInstances`; `resolveAll` e `resolveMany` conferiscono ai container figli
la proprietà delle risorse scoped/request ereditate mantenendo i singleton sul
container che ha effettuato la registrazione. I nuovi validatori in nuovi moduli
si integrano senza dover modificare il consumer.

> **Usa `@InjectAll` / `resolveAll` — non `@Inject` / `resolve`:**
> `@InjectAll(token)` e `@InjectMany(token)` sono esportati da
> `@omnitron-dev/titan/decorators` (non dalla root `@omnitron-dev/titan`).
> A livello programmatico, chiama `container.resolveAll(VALIDATORS)` — la semplice
> `container.resolve(VALIDATORS)` risolve **solo il primo** provider
> registrato. Quando registri a livello programmatico su un token non multi, passa
> `{ multi: true }` come terzo argomento a `container.register(token, provider, { multi: true })`
> (oppure crea il token con `createMultiToken<T>(name)`).

## Perché è importante {#why-this-matters}

L'alternativa — un registro mantenuto dal consumer — accoppia consumer
e contributor. Aggiungere un nuovo validatore significa modificare il consumer.
Con l'iniezione multipla, il consumer dipende da un token e i contributor
dipendono dal token: i due non si incontrano mai.

Questo pattern è adatto ai punti di estensibilità gestiti dall'applicazione in cui
più moduli funzionali forniscono implementazioni senza modificare
il servizio che le consuma:

- **Validatori di input/dominio** — i moduli funzionali registrano le regole, il
  servizio applicativo le esegue tutte.
- **Hook di plugin o sink di audit** — i moduli forniscono osservatori,
  un dispatcher distribuisce le notifiche a ogni handler registrato.
- **Formattatori di report/esportazione** — i moduli forniscono formattatori
  indicizzati per formato di output, un esportatore li raccoglie tramite `@InjectAll`.

(I sottosistemi integrati di Titan come `titan-health`, i middleware RPC di Netron
e gli handler di eventi utilizzano opzioni di modulo esplicite o
API a decoratori/registri anziché token DI multipli.)

## Multi-token tra moduli {#cross-module-multi-tokens}

I multi-token si compongono tra moduli. Se il modulo A registra due
provider e il modulo B ne registra uno, un consumer che li importa entrambi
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

L'accumulazione è la composizione a runtime di `imports`. Rimuovendo
`ExtraValidatorsModule` dalla root, `SignupService` vede soltanto
i validatori principali — senza bisogno di altre modifiche al codice.

## Ordine {#order}

I provider vengono registrati nell'ordine in cui vengono rilevati i rispettivi moduli,
che segue il grafo di `imports`. All'interno di un modulo, la registrazione segue
l'ordine in `providers`. Il risultato è deterministico ma legato all'ordine
degli import; quindi, se l'ordine è rilevante (ad esempio nelle catene di middleware),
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
`DependencyNotFoundError`). Usa sempre `resolveAll` / `@InjectAll` affinché il
caso senza contributor funzioni in modo pulito:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Mescolare registrazioni multi e singole {#mixing-multi-and-single}

Registrare un provider `multi: true` su un token che ha già una registrazione
singola converte la registrazione di quel token in un elenco multi-provider
contenente sia il provider originale sia quello nuovo (non solleva errori).
Registrare un *secondo* provider singolo senza `multi: true` (e senza
`{ override: true }`) solleva `DuplicateRegistrationError`. Mantieni ogni token
coerentemente singolo o multi (`createMultiToken<T>`) per evitare ambiguità.

## Un esempio reale — registro applicativo di plugin / audit {#a-real-example--health-indicators}

Supponiamo che la tua applicazione permetta a moduli di dominio indipendenti di fornire
plugin per sink di audit o esportazione senza modificare il servizio centrale
(nota: `titan-health` registra gli indicatori in modo esplicito tramite
`HealthModule.forRoot({ indicators })`, `HealthModule.forFeature([...])`,
oppure `healthService.registerIndicator(...)` anziché tramite un multi-token DI):

```typescript
import { Injectable, Module } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

interface IAuditSink {
  write(event: { action: string; actorId: string }): Promise<void>;
}

const AUDIT_SINKS = createMultiToken<IAuditSink>('AuditSink');

@Injectable()
class BillingAuditSink implements IAuditSink {
  async write(_event: { action: string; actorId: string }) { /* … */ }
}

@Module({
  providers: [
    BillingAuditSink,
    { provide: AUDIT_SINKS, useToken: BillingAuditSink, multi: true },
  ],
  exports: [AUDIT_SINKS],
})
class BillingAuditModule {}
```

Aggiungendo `BillingAuditModule` al modulo root si fornisce
`BillingAuditSink` a qualsiasi servizio che inietti `@InjectAll(AUDIT_SINKS)`.
Rimuovendo il modulo si rimuove il sink senza alcuna modifica al consumer.

## Anti-pattern {#anti-patterns}

- **Dimenticare `multi: true`.** Senza `multi: true` (o `createMultiToken`
  con `{ multi: true }` esplicito su `container.register`), una seconda
  registrazione solleva `DuplicateRegistrationError` a meno che non venga passato
  `{ override: true }`.
- **Usare `@Inject` / `container.resolve` su un multi-token.** Entrambi restituiscono
  solo il primo provider (e `resolve` solleva un'eccezione quando è vuoto); usa sempre
  `@InjectAll` (da `@omnitron-dev/titan/decorators`) e `container.resolveAll`.
- **Comportamento dipendente dall'ordine senza ordinamento esplicito.** `resolveAll`
  restituisce un nuovo array a ogni chiamata, ordinato per registrazione. Se il consumer
  presuppone un ordine specifico, codifica tale ordine nei provider stessi (campo `priority`,
  passaggio di ordinamento) — non fare affidamento su coincidenze dell'ordine di importazione.
