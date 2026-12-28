---
sidebar_position: 6
id: "de/titan/di/contextual-injection"
slug: "/de/docs/titan/di/contextual-injection"
title: "Kontextuelle Injection"
description: "Lösen Sie unterschiedliche Provider basierend auf dem Runtime-Kontext auf – aktueller Benutzer, Umgebung, Feature-Flags, Mandant."
locale: "de"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "63f8779fbc989251"
---

# Kontextuelle Injection {#contextual-injection}

Mit der kontextuellen Injection lässt sich ein einzelnes Token je nach Runtime-Kontext zu **unterschiedlichen Providern** auflösen – abhängig vom aktuellen Benutzer, dem aktiven Mandanten, der Umgebung oder einem Feature-Flag. Dieselbe Abhängigkeit, eine unterschiedliche Implementierung, ausgewählt pro Request oder pro Scope.

Das gesamte Subsystem befindet sich in
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/titan/src/nexus/context.ts).
Es besteht aus vier Bausteinen:

- **`ContextProvider`** – ein Key/Value-Speicher für Kontextwerte
  (`get`/`set`/`has`/…) mit Vererbung über verkettete Elternkontexte.
- **`ContextManager`** – verwaltet den aktiven `ContextProvider`
  (pro asynchronem Ablauf über `AsyncLocalStorage` isoliert) sowie die Registry
  der Auflösungsstrategien.
- **`ResolutionStrategy`** – `{ name, applies(token, ctx), select(providers, ctx) }`;
  wählt aus einem Kandidaten-Array von Providern anhand eines `ResolutionContext`
  einen Provider aus.
- **`ContextAwareProvider`** – `{ provide(ctx), canProvide?(ctx) }`;
  ein Provider, dessen Wert aus dem Auflösungskontext berechnet wird.

```typescript
import {
  ContextKeys,
  InjectContext,
  TenantStrategy,
  ContextManager,
  createContextKey,
  getContextManager,
  RoleBasedStrategy,
  EnvironmentStrategy,
  FeatureFlagStrategy,
  DefaultContextProvider,
  createContextAwareProvider,
  type ContextKey,
  type ContextProvider,
  type ResolutionStrategy,
  type ContextAwareProvider,
} from '@omnitron-dev/titan/nexus';
```

## Wann Sie sie benötigen {#when-you-need-it}

Drei Szenarien, die sich alle auf „Diese Abhängigkeit hängt davon ab, wer anfragt“ zurückführen lassen:

1. **Mandantenfähigkeit (Multi-Tenancy).** Mandant A verwendet ein anderes Storage-Backend
   als Mandant B.
2. **Feature-Flags.** Neue Benutzer erhalten den neuen Zahlungsabwickler;
   Bestandsbenutzer verwenden weiterhin den bisherigen.
3. **Rollenabhängiges Verhalten.** Administratoren sehen Audit-fähige Abfragen; reguläre
   Benutzer sehen einfache Abfragen.

Ohne kontextuelle Injection müssten Sie in jedem Consumer
`if (tenant === 'X') { useA() } else { useB() }` schreiben.
Kontextuelle Injection verlagert diese Entscheidung in den Container.

## Wie der Kontext bei der Auflösung durchgereicht wird {#how-resolution-threads-context}

```mermaid
flowchart TD
  Req[Incoming request]
  Set["Middleware: ctx.set(KEY, value)<br/>on the current ContextProvider"]
  Run["runWithContext(ctx, handler)<br/>(AsyncLocalStorage frame)"]
  RC["createResolutionContext(container, scope)<br/>→ folds context values into metadata"]
  Sel["selectProvider(token, providers, rc)<br/>→ runs strategies in order"]
  Resolved[Chosen provider]
  Req --> Set --> Run --> RC --> Sel --> Resolved
```

Zwei Fakten zu diesem Ablauf sollten Sie von Anfang an festhalten:

1. **Kontextwerte liegen auf einem `ContextProvider`, nicht auf dem
   `ContextManager`.** `ContextManager.getCurrentContext()` liefert den
   aktiven `ContextProvider`, und `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` sind allesamt Methoden auf *diesem* Objekt
   (dem Interface `ContextProvider` in `nexus/context.ts`).
2. **Die Strategieauswahl ist ein expliziter Aufruf.** Eine Strategie läuft niemals
   „automatisch“ bei einem einfachen `container.resolve(token)`. Der Code, der
   über mehrere Kandidaten-Provider für ein Token verfügt, ruft
   `ContextManager.selectProvider(token, providers, resolutionContext)` auf,
   was die registrierten Strategien durchläuft und einen Provider zurückgibt
   (`ContextManager.selectProvider`). Das darin gelesene `ResolutionContext.metadata` wird
   von `createResolutionContext` erstellt, welches den aktuellen
   `ContextProvider` über `toObject()` in ein einfaches Objekt überführt
   (`createResolutionContext`).

Die vier Grundbausteine:

- **`ContextProvider`** – der Key/Value-Speicher pro Ablauf.
- **`ContextKey<T>`** – typisierter Schlüssel für einen einzelnen Kontextwert.
- **`ResolutionStrategy`** – bildet `(candidate providers, context) → one provider` ab.
- **`ContextAwareProvider`** – ein Provider, dessen Wert aus dem
  Auflösungskontext berechnet wird.

## Integrierte Strategien {#built-in-strategies}

| Strategie               | Was sie ausliest                       |
| ----------------------- | -------------------------------------- |
| `TenantStrategy`        | Mandanten-ID aus dem Kontext           |
| `RoleBasedStrategy`     | Rolle des aktuellen Benutzers          |
| `EnvironmentStrategy`   | NODE_ENV / konfigurationsgesteuerte Umgebung |
| `FeatureFlagStrategy`   | Flag-Abfrage                           |

Diese Strategien arbeiten mit dem `ContextManager` zusammen, um die Auflösung zu steuern.

## Einen Kontextschlüssel definieren {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` ist eine Registry vordefinierter Schlüssel, die das Framework verwendet
(die kanonische Liste finden Sie im Quellcode).

## Kontext pro Request setzen {#setting-context-per-request}

Der `ContextManager` verwaltet die Strategie-Registry und den aktiven
Kontext. Die Key/Value-Zugriffsmethoden –
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` –
befinden sich auf dem **`ContextProvider`**, der von `getCurrentContext()` zurückgegeben wird.
Request-Middleware greift daher über den Manager auf ihn zu, um Werte zu setzen:

```typescript
import { ContextManager, ContextKeys } from '@omnitron-dev/titan/nexus';

@Injectable()
class TenantMiddleware {
  constructor(private readonly contextManager: ContextManager) {}

  async handle(ctx: any, next: () => Promise<any>) {
    const tenantId = ctx.headers.get('x-tenant-id');
    // Set on the active ContextProvider, not on the manager itself.
    this.contextManager.getCurrentContext().set(ContextKeys.Tenant, {
      id: tenantId,
      name: tenantId,
    });
    return next();
  }
}
```

Um einen Kontext an einen einzelnen asynchronen Ablauf zu binden – sodass gleichzeitige Requests
nicht die Werte des jeweils anderen sehen –, umschließen Sie den Request-Handler mit
`runWithContext`. Der aktive `ContextProvider` wird in einem
`AsyncLocalStorage`-Frame gespeichert, sodass jeder `getCurrentContext()`-Aufruf innerhalb
des Callbacks (auch über `await`-Grenzen hinweg) denselben Provider sieht
(`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Der Nexus-`Container` hält seinen eigenen `ContextManager` und einen Root-`ContextProvider`.
> `container.getContext()` liefert diesen Provider zurück und
> `container.withContext(fn)` führt `fn` innerhalb des Kontext-Frames des Containers aus
> (`Container.getContext` / `Container.withContext`) – praktisch, wenn Sie den
> Kontext außerhalb einer HTTP-Schicht verdrahten.

## End-to-End: kontextgesteuerte Provider-Auswahl {#end-to-end-context-driven-provider-selection}

Hier ist der vollständige Durchlauf, angelehnt an den Integrationstest in
`test/nexus/context/context.spec.ts`. Wir befüllen einen Request-gebundenen
Kontext, führen darin einen Handler aus, erstellen einen `ResolutionContext` und lassen
die Strategien den passenden Provider aus einem Kandidaten-Array auswählen:

```typescript
import {
  ContextManager,
  ContextKeys,
  Scope,
} from '@omnitron-dev/titan/nexus';

const manager = new ContextManager(); // default strategies pre-registered

// 1. Build the request context and fill it with the facts strategies read.
const requestContext = manager.createScopedContext();
requestContext.set(ContextKeys.User, { id: '1', name: 'Ada', roles: ['admin'] });
requestContext.set(ContextKeys.Tenant, { id: 'tenant1', name: 'Acme' });
requestContext.set(ContextKeys.Environment, 'production');
requestContext.set(ContextKeys.Features, ['newUI']);

// 2. The candidate providers for one logical token. Each carries the
//    discriminator its strategy looks at (environment / tenant / feature /
//    requiredRole). These are plain descriptors, not container registrations.
const providers = [
  { environment: 'development', value: 'dev-service' },
  { environment: 'production', value: 'prod-service' },
];

// 3. Run the handler inside the context, then select.
const chosen = await manager.runWithContext(requestContext, async () => {
  const resolutionContext = manager.createResolutionContext(
    /* container */ undefined,
    Scope.Request,
  );
  // resolutionContext.metadata now contains { user, tenant, environment,
  // features, ... } flattened from the current ContextProvider.

  return manager.selectProvider(SOME_TOKEN, providers, resolutionContext);
});

chosen.value; // 'prod-service' — EnvironmentStrategy matched 'production'
```

Ablauf von `ContextManager.selectProvider`:

- `selectProvider` bricht vorzeitig ab, wenn 0 oder 1 Kandidat vorhanden ist.
- Andernfalls durchläuft die Methode die Strategien **in Registrierungsreihenfolge**
  (standardmäßig `environment`, dann `feature-flag`, dann `tenant`, dann
  `role-based`) und ruft für jede `applies(token, ctx)` auf.
- Die erste Strategie, bei der `applies` `true` zurückgibt, führt
  `select(providers, ctx)` aus; liefert dies einen Truthy-Provider, gewinnt
  dieser. Hier ist `EnvironmentStrategy.applies` wahr (die Metadaten enthalten
  `environment`) und ihr `select` trifft auf `provider.environment === 'production'` zu.
- Wenn keine Strategie zutrifft (oder keine eine Auswahl trifft), greift als Fallback
  `providers[0]`.

Da `environment` zuerst registriert ist, hat es Vorrang vor
`tenant`, wenn beide zutreffen könnten – die Registrierungsreihenfolge entscheidet bei Gleichstand.

## Einen kontextbewussten Provider erstellen {#building-a-context-aware-provider}

`createContextAwareProvider` ist ein Identitäts-Helper für das
Interface `ContextAwareProvider` – `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` in `nexus/context.ts`). Er gibt sein Argument unverändert zurück; seine einzige Aufgabe
besteht darin, Ihnen die typisierte Struktur bereitzustellen. Der `provide`-Callback erhält den
aktiven `ResolutionContext` und gibt den Wert (oder ein Promise darauf) zurück;
mit dem optionalen `canProvide` kann sich ein Provider aus einem Kontext ausschließen:

```typescript
import { createContextAwareProvider } from '@omnitron-dev/titan/nexus';

const storageProvider = createContextAwareProvider<IStorage>({
  provide(context) {
    const tenant = context.metadata?.['tenant'];
    return tenant?.tier === 'enterprise' ? new S3Storage() : new LocalStorage();
  },
  canProvide(context) {
    return context.metadata?.['tenant'] !== undefined;
  },
});

const storage = await storageProvider.provide(resolutionContext);
```

Die gesamte Verzweigung findet innerhalb von `provide` statt; lesen Sie alles Benötigte aus
`context.metadata`, das `createResolutionContext` aus dem
aktuellen `ContextProvider` über `toObject()` befüllt hat – ein als
`ContextKeys.Tenant` (Name `'tenant'`) gesetzter Schlüssel ist somit unter
`context.metadata['tenant']` lesbar.

Dies ist ein **eigenständiger** Mechanismus neben `ResolutionStrategy`. Ein
kontextbewusster Provider berechnet *einen* Wert aus dem Kontext;
Strategien *wählen zwischen mehreren* vorgefertigten Providern aus. Verwenden Sie einen
kontextbewussten Provider, wenn der Wert günstig inline berechnet werden kann; verwenden Sie
Strategien (+ `selectProvider`), wenn Sie aus mehreren konkreten
Implementierungen auswählen möchten.

## Kombination mit Scopes {#composition-with-scopes}

Kontextuelle Provider leben üblicherweise im Scope `Request` – der Kontext
variiert pro Request, also sollte es auch die Auflösung. Ein kontextueller Provider im Scope `Singleton`
würde einmalig aufgelöst und das Ergebnis zwischengespeichert, was den
Zweck zunichtemachen würde.

| Scope         | Verhalten bei kontextueller Nutzung                                                        |
| ------------- | ------------------------------------------------------------------------------------------ |
| `Singleton`   | Strategie läuft einmalig bei der ersten Auflösung; Ergebnis wird dauerhaft zwischengespeichert |
| `Request`     | Strategie läuft einmal pro Request; Ergebnis wird für den Request zwischengespeichert      |
| `Transient`   | Strategie läuft bei jeder Auflösung                                                        |

`Request` ist fast immer die richtige Wahl. (Dies setzt voraus, dass Sie
`selectProvider`/`provide` in eine Factory eingebunden haben, die in diesem
Scope registriert ist – der Scope bestimmt, wie oft diese Factory erneut ausgeführt wird, und in der
Factory wird die Strategie bzw. das kontextbewusste `provide` aufgerufen.)

## `@InjectContext`-Dekorator {#injectcontext-decorator}

`@InjectContext(key)` ist ein **Parameter**-Dekorator, der einen
Konstruktor- (oder Methoden-)Parameter markiert, um einen einzelnen Kontext-**Wert**
zu erhalten, der über seinen `ContextKey` identifiziert wird – er injiziert nicht den
`ContextManager`:

```typescript
import { InjectContext, ContextKeys } from '@omnitron-dev/titan/nexus';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @InjectContext(ContextKeys.Tenant) private readonly tenant: { id: string; name: string },
  ) {}

  @Public()
  async whoAmI() {
    return this.tenant?.id;
  }
}
```

Unter der Haube zeichnet der Dekorator lediglich Metadaten auf: Er schreibt den Schlüssel
über `Reflect.defineMetadata('context:inject', …)` in eine nach Parameterindex
aufgeschlüsselte `context:inject`-Map (der Dekorator `InjectContext`).
Die integrierende Runtime liest diese Metadaten aus und liefert
`getCurrentContext().get(key)` für den markierten Parameter. (Ein reines
`container.resolve()` wertet `context:inject` nicht selbstständig aus –
die Auswertung übernimmt die Service-Schicht, die die Instanz erzeugt.)

Setzen Sie ihn sparsam ein. Kontext direkt in Geschäftscode zu ziehen verwischt die Grenze,
die kontextuelle Injection eigentlich ziehen soll: Idealerweise erhält ein Service die
passende *Implementierung* und inspiziert den Kontext niemals selbst.

## Benutzerdefinierte Strategien {#custom-strategies}

Implementieren Sie `ResolutionStrategy` – `{ name, applies(token, ctx), select(providers, ctx) }`
– und registrieren Sie die Strategie über `contextManager.registerStrategy(...)`:

```typescript
import type { ResolutionStrategy } from '@omnitron-dev/titan/nexus';

const PaymentTierStrategy: ResolutionStrategy = {
  name: 'payment-tier',
  applies: (_token, ctx) => ctx.metadata?.['user']?.tier !== undefined,
  select: (providers, ctx) => {
    const tier = ctx.metadata?.['user']?.tier;     // 'free' | 'premium' | …
    return providers.find((p) => p.tier === tier) ?? providers[0];
  },
};
```

`select` erhält das **Array** der Kandidaten-Provider sowie den
`ResolutionContext` und gibt den gewählten Provider zurück. `applies` steuert,
ob die Strategie für ein gegebenes Token bzw. einen Kontext überhaupt ausgeführt wird.

`registerStrategy` schlüsselt Strategien nach `name` auf, sodass das Registrieren einer
Strategie, deren Name einer integrierten entspricht, diese ersetzt; verwenden Sie einen neuen
Namen, um sie zusätzlich zu den Standardstrategien hinzuzufügen, oder `unregisterStrategy('environment')`,
um eine integrierte Strategie zu entfernen. Neu registrierte Strategien werden angehängt und
daher *nach* den vier Standardstrategien konsultiert – die Reihenfolge ist entscheidend, weil die
erste Strategie gewinnt, bei der sowohl `applies` zutrifft als auch ein Provider zurückgegeben wird
(Strategieregistrierung und `selectProvider`).

## Anti-Patterns {#anti-patterns}

- **Kontextuelle Injection für statische Entscheidungen.** Wenn bereits beim Start feststeht,
  „welcher Storage“ verwendet wird, nutzen Sie einen regulären Provider (oder
  `EnvironmentStrategy` zur Registrierungszeit). Kontextuelle Auflösung verursacht
  Runtime-Kosten.
- **Kontext manuell in Services auslesen.** Der Sinn der
  kontextuellen Injection besteht darin, die Entscheidung in eine Strategie oder einen
  kontextbewussten Provider zu verlagern, nicht in die Geschäftslogik.
- **Vergessen, den Kontext zu setzen.** Eine Strategie, die `tenant` aus einem
  nie gesetzten Kontext liest, hat nichts zum Abgleichen, sodass
  `selectProvider` auf `providers[0]` zurückfällt. Stellen Sie sicher, dass die Middleware,
  die den Kontext setzt, (innerhalb von `runWithContext`) vor der Auswahl
  ausgeführt wird.
- **Strategien mit Nebeneffekten.** Strategien werden während der
  Auflösung abgefragt; sie sollten reine Funktionen des Kontexts sein.
