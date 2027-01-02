---
sidebar_position: 6
id: "de/titan/di/contextual-injection"
slug: "/de/docs/titan/di/contextual-injection"
title: "Kontextuelle Injection"
description: "Lösen Sie unterschiedliche Provider basierend auf dem Runtime-Kontext auf – aktueller Benutzer, Umgebung, Feature-Flags, Tenant."
locale: "de"
canonicalId: "titan/di/contextual-injection"
canonicalSha256: "0110e674ca9222c4"
---

# Kontextuelle Injection {#contextual-injection}

Mit kontextueller Injection lässt sich ein einzelnes Token je nach
Runtime-Kontext auf **unterschiedliche Provider** auflösen – etwa
abhängig vom aktuellen Benutzer, dem aktiven Tenant, der Umgebung oder
einem Feature-Flag. Dieselbe Dependency, eine andere Implementierung,
ausgewählt pro Request oder pro Scope.

Das gesamte Subsystem befindet sich in
[`packages/titan/src/nexus/context.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/titan/src/nexus/context.ts).
Es besteht aus vier Bausteinen:

- **`ContextProvider`** – ein Key/Value-Container für Kontextwerte
  (`get`/`set`/`has`/…), mit Vererbung über verkettete Elternkontexte.
- **`ContextManager`** – verwaltet den aktiven `ContextProvider`
  (pro asynchronem Ablauf isoliert über `AsyncLocalStorage`) sowie die
  Registry der Auflösungsstrategien.
- **`ResolutionStrategy`** – `{ name, applies(token, ctx), select(providers, ctx) }`;
  wählt aus einem Array potenzieller Provider anhand eines
  `ResolutionContext` einen passenden aus.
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

Drei Szenarien, die sich alle auf „diese Dependency hängt davon ab, wer
anfragt“ zurückführen lassen:

1. **Mandantenfähigkeit (Multi-Tenancy).** Tenant A nutzt ein anderes
   Storage-Backend als Tenant B.
2. **Feature-Flags.** Neue Benutzer erhalten den neuen
   Zahlungsabwickler, bestehende Benutzer weiterhin den bisherigen.
3. **Rollenabhängiges Verhalten.** Admins erhalten Audit-fähige
   Abfragen, reguläre Benutzer einfache Abfragen.

Ohne kontextuelle Injection müssten Sie in jedem Consumer
`if (tenant === 'X') { useA() } else { useB() }` schreiben. Kontextuelle
Injection verlagert diese Entscheidung in den Container.

## Wie die Auflösung den Kontext weiterreicht {#how-resolution-threads-context}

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

Zwei Fakten zu diesem Ablauf sollten Sie vorab festhalten:

1. **Kontextwerte liegen auf einem `ContextProvider`, nicht auf dem
   `ContextManager`.** `ContextManager.getCurrentContext()` gibt den
   aktiven `ContextProvider` zurück, und `get`/`set`/`has`/`delete`/`clear`/
   `keys`/`toObject`/`createChild` sind allesamt Methoden auf *diesem*
   Objekt (dem `ContextProvider`-Interface in `nexus/context.ts`).
2. **Die Strategieauswahl ist ein expliziter Aufruf.** Eine Strategie
   läuft niemals „automatisch“ bei einem einfachen
   `container.resolve(token)`. Der Code, dem mehrere Kandidaten-Provider
   für ein Token vorliegen, ruft
   `ContextManager.selectProvider(token, providers, resolutionContext)` auf,
   was die registrierten Strategien durchläuft und einen Provider
   zurückgibt (`ContextManager.selectProvider`). Das darin gelesene
   `ResolutionContext.metadata` wird von `createResolutionContext`
   erstellt, indem der aktuelle `ContextProvider` über `toObject()` in ein
   einfaches Objekt überführt wird (`createResolutionContext`).

Die vier Bausteine:

- **`ContextProvider`** – der Key/Value-Container pro Ablauf.
- **`ContextKey<T>`** – typisierter Key für ein einzelnes Kontextdatum.
- **`ResolutionStrategy`** – bildet `(candidate providers, context) →
  one provider` ab.
- **`ContextAwareProvider`** – ein Provider, dessen Wert aus dem
  Auflösungskontext berechnet wird.

## Integrierte Strategien {#built-in-strategies}

| Strategie               | Was sie liest                      |
| ----------------------- | ---------------------------------- |
| `TenantStrategy`        | Tenant-ID aus dem Kontext          |
| `RoleBasedStrategy`     | Rolle des aktuellen Benutzers      |
| `EnvironmentStrategy`   | `context.metadata['environment']` (gesetzt über `ContextKeys.Environment` – liest `process.env.NODE_ENV` nicht automatisch) |
| `FeatureFlagStrategy`   | Flag-Abfrage                       |

Diese lassen sich mit dem `ContextManager` kombinieren, um die Auflösung
zu steuern.

## Einen Kontext-Key definieren {#defining-a-context-key}

```typescript
import { createContextKey } from '@omnitron-dev/titan/nexus';

const TENANT_ID = createContextKey<string>('tenant.id');
const USER_ROLE = createContextKey<string>('user.role');
```

`ContextKeys` ist eine Registry vordefinierter Keys, die das Framework
verwendet (die kanonische Liste finden Sie im Quellcode).

## Kontext pro Request setzen {#setting-context-per-request}

Der `ContextManager` verwaltet die Strategie-Registry und den aktiven
Kontext. Die Key/Value-Zugriffsmethoden –
`get`/`set`/`has`/`delete`/`clear`/`keys`/`toObject`/`createChild` –
befinden sich auf dem von `getCurrentContext()` zurückgegebenen
**`ContextProvider`**. Request-Middleware greift daher über den Manager auf
diesen zu, um Werte zu setzen:

`ContextManager` wird nicht automatisch als Container-Provider registriert;
registrieren Sie entweder explizit eine Instanz oder rufen Sie
`getContextManager()` aus `@omnitron-dev/titan/nexus` auf.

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

Um einen Kontext an einen einzelnen asynchronen Ablauf zu binden – sodass
gleichzeitige Requests nicht die Werte der jeweils anderen sehen –,
umschließen Sie den Request-Handler mit `runWithContext`. Der aktive
`ContextProvider` wird in einem `AsyncLocalStorage`-Frame gespeichert,
sodass jeder Aufruf von `getCurrentContext()` innerhalb des Callbacks
(auch über `await`-Grenzen hinweg) denselben Provider sieht
(`ContextManager.runWithContext`):

```typescript
const requestContext = contextManager.createScopedContext();
requestContext.set(ContextKeys.Tenant, { id: 'acme', name: 'Acme' });

await contextManager.runWithContext(requestContext, async () => {
  // Everything here resolves against the `acme` tenant context.
  await handleRequest();
});
```

> Der Nexus-`Container` besitzt seinen eigenen `ContextManager` und einen
> Root-`ContextProvider`. `container.getContext()` gibt diesen Provider
> zurück und `container.withContext(fn)` führt `fn` innerhalb des
> Kontext-Frames des Containers aus (`Container.getContext` /
> `Container.withContext`) – praktisch, wenn Sie Kontext außerhalb einer
> HTTP-Schicht verdrahten.

## End-to-End: kontextgesteuerte Provider-Auswahl {#end-to-end-context-driven-provider-selection}

Hier ist der vollständige Durchlauf, angelehnt an den Integrationstest in
`test/nexus/context/context.spec.ts`. Wir befüllen einen
Request-spezifischen Kontext, führen darin einen Handler aus, erstellen
einen `ResolutionContext` und lassen die Strategien den passenden Provider
aus einem Kandidaten-Array auswählen:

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

- `selectProvider` bricht vorzeitig ab, wenn 0 oder 1 Kandidat vorliegt.
- Andernfalls durchläuft es die Strategien **in Registrierungsreihenfolge**
  (standardmäßig `environment`, dann `feature-flag`, dann `tenant`, dann
  `role-based`) und ruft für jede `applies(token, ctx)` auf.
- Die erste Strategie, bei der `applies` `true` zurückgibt, führt
  `select(providers, ctx)` aus; liefert dies einen Truthy-Provider
  zurück, gewinnt dieser. Hier ist `EnvironmentStrategy.applies` wahr
  (`metadata` enthält `environment`) und sein `select` passt auf
  `provider.environment === 'production'`.
- Wenn keine Strategie zutrifft (oder keine einen Provider auswählt),
  fällt es auf `providers[0]` zurück.

Da `environment` zuerst registriert ist, hat es Vorrang vor `tenant`,
wenn beide passen könnten – die Registrierungsreihenfolge entscheidet bei
Gleichstand.

## Einen kontextbewussten Provider erstellen {#building-a-context-aware-provider}

`createContextAwareProvider` ist eine Identitäts-Hilfsfunktion über das
`ContextAwareProvider`-Interface – `{ provide(context), canProvide?(context) }`
(`createContextAwareProvider` in `nexus/context.ts`). Sie gibt ihr
Argument unverändert zurück; ihre einzige Aufgabe besteht darin, Ihnen die
typisierte Struktur bereitzustellen. Der `provide`-Callback erhält den
aktiven `ResolutionContext` und gibt den Wert (oder ein Promise darauf)
zurück; das optionale `canProvide` ermöglicht es einem Provider, sich für
einen Kontext auszuschließen:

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

Die gesamte Verzweigung liegt in `provide`; lesen Sie alles Nötige aus
`context.metadata`, das `createResolutionContext` über `toObject()` aus
dem aktuellen `ContextProvider` befüllt hat – ein über
`ContextKeys.Tenant` (Name `'tenant'`) gesetzter Key ist somit unter
`context.metadata['tenant']` lesbar.

Dies ist ein **eigenständiger** Mechanismus neben `ResolutionStrategy`.
Ein kontextbewusster Provider berechnet *einen* Wert aus dem Kontext;
Strategien *wählen zwischen mehreren* vorgefertigten Providern. Verwenden
Sie einen kontextbewussten Provider, wenn sich der Wert günstig inline
berechnen lässt; verwenden Sie Strategien (+ `selectProvider`), wenn Sie
mehrere konkrete Implementierungen zur Auswahl haben.

## Kombination mit Scopes {#composition-with-scopes}

Kontextuelle Provider leben meist im Scope `Request` – der Kontext ändert
sich pro Request, daher sollte sich auch die Auflösung ändern. Ein
kontextueller `Singleton`-Provider würde einmal aufgelöst und das Ergebnis
für immer zwischengespeichert, was den Zweck zunichtemachen würde.

| Scope         | Verhalten mit kontextueller Auflösung                         |
| ------------- | ------------------------------------------------------------- |
| `Singleton`   | Strategie läuft einmal bei der ersten Auflösung; Ergebnis dauerhaft gecacht |
| `Request`     | Strategie läuft einmal pro Request; Ergebnis für den Request gecacht |
| `Transient`   | Strategie läuft bei jeder Auflösung                           |

`Request` ist fast immer die richtige Wahl. (Dies setzt voraus, dass Sie
`selectProvider`/`provide` in einer Factory verdrahtet haben, die mit
diesem Scope registriert ist – der Scope bestimmt, wie oft diese Factory
erneut ausgeführt wird, und in der Factory werden die Strategie oder das
kontextbewusste `provide` aufgerufen.)

## `@InjectContext`-Decorator {#injectcontext-decorator}

`@InjectContext(key)` ist ein **Parameter**-Decorator, der einen
Konstruktor- (oder Methoden-)Parameter markiert, um einen einzelnen
Kontext-**Wert** zu erhalten, identifiziert durch seinen `ContextKey` – er
injiziert nicht den `ContextManager`:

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

Unter der Haube zeichnet der Decorator lediglich Metadaten auf: Er
schreibt den Key über `Reflect.defineMetadata('context:inject', …)` in
eine nach Parameterindex geschlüsselte `context:inject`-Map (der
`InjectContext`-Decorator). Weder `container.resolve()` noch eine
integrierte Titan-Serviceschicht liest `'context:inject'`-Metadaten
derzeit automatisch aus – werten Sie sie in Ihrer eigenen Factory oder
Ihrem eigenen Resolver aus, oder rufen Sie direkt
`getContextManager().getCurrentContext().get(key)` auf.

Setzen Sie ihn sparsam ein. Kontext in Business-Code zu ziehen, verwischt
die Grenze, die kontextuelle Injection eigentlich ziehen soll: Idealerweise
bekommt ein Service die richtige *Implementierung* übergeben und inspiziert
den Kontext niemals selbst.

## Benutzerdefinierte Strategien {#custom-strategies}

Implementieren Sie `ResolutionStrategy` – `{ name, applies(token, ctx), select(providers, ctx) }`
– und registrieren Sie sie über `contextManager.registerStrategy(...)`:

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
`ResolutionContext` und gibt den ausgewählten Provider zurück. `applies`
steuert, ob die Strategie für ein bestimmtes Token bzw. einen bestimmten
Kontext überhaupt ausgeführt wird.

`registerStrategy` schlüsselt Strategien nach `name`, sodass das
Registrieren einer Strategie mit dem Namen einer integrierten Strategie
diese ersetzt; verwenden Sie einen neuen Namen, um sie zusätzlich zu den
Standardstrategien hinzuzufügen, oder `unregisterStrategy('environment')`,
um eine integrierte Strategie zu entfernen. Neu registrierte Strategien
werden angehängt und daher *nach* den vier Standardstrategien geprüft – die
Reihenfolge ist entscheidend, da die erste Strategie gewinnt, bei der
sowohl `applies` zutrifft als auch ein Provider zurückgegeben wird
(Strategieregistrierung und `selectProvider`).

## Anti-Patterns {#anti-patterns}

- **Kontextuelle Injection für statische Entscheidungen.** Wenn bereits
  beim Start feststeht, „welcher Speicher“ verwendet wird, nutzen Sie
  einen regulären Provider (oder `EnvironmentStrategy` zum Zeitpunkt der
  Registrierung). Kontextuelle Auflösung verursacht Runtime-Kosten.
- **Kontext manuell in Services auslesen.** Der Sinn kontextueller
  Injection besteht darin, die Entscheidung in eine Strategie oder einen
  kontextbewussten Provider zu verlagern – nicht in die Geschäftslogik.
- **Vergessen, den Kontext zu setzen.** Eine Strategie, die `tenant` aus
  einem nie gesetzten Kontext liest, hat nichts zum Abgleichen, sodass
  `selectProvider` auf `providers[0]` zurückfällt. Stellen Sie sicher, dass
  Middleware, die den Kontext setzt, (innerhalb von `runWithContext`)
  läuft, bevor die Auswahl stattfindet.
- **Strategien mit Seiteneffekten.** Strategien werden während der
  Auflösung abgefragt; sie sollten reine Funktionen des Kontexts sein.
