---
sidebar_position: 8
id: "fr/titan/di/circular-dependencies"
slug: "/fr/docs/titan/di/circular-dependencies"
title: "Dépendances circulaires"
description: "Détectez, diagnostiquez et rompez les cycles dans le graphe DI."
locale: "fr"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# Dépendances circulaires {#circular-dependencies}

Une dépendance circulaire est un cycle dans le graphe des constructeurs : le constructeur de A a besoin de B, et celui de B a besoin de A. Le conteneur ne peut construire ni l'un ni l'autre sans que l'autre ne soit déjà construit. Nexus détecte cette situation et lève une erreur `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Ce que vous observez {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Le message (construit par le formateur d'erreurs exploitables de Nexus) nomme chaque nœud du cycle, dans l'ordre, et répertorie des pistes de correction : extraire un service partagé, utiliser l'injection paresseuse, passer à l'injection par propriété ou utiliser `forwardRef()`.

## Pourquoi les cycles sont problématiques {#why-cycles-are-bad}

Au-delà du fait que « le conteneur ne peut pas faire son travail » :

- **L'ordre de construction est indéfini.** Si A et B pouvaient être construits dans un certain ordre, cet ordre se répercuterait sur la sémantique d'exécution. Les tests passeraient dans un ordre et échoueraient dans un autre.
- **Le refactoring est fragile.** Une méthode est déplacée de A vers B et le cycle se referme soudainement. La compilation échoue et personne ne comprend pourquoi.
- **Défaut architectural.** Deux modules qui dépendent mutuellement l'un de l'autre partagent généralement un concept commun qu'ils doivent tous deux connaître. L'extraire est presque toujours la bonne approche.

## Trois façons de rompre un cycle {#three-ways-to-break-a-cycle}

### 1. Extraire le concept partagé {#1-extract-the-shared-concept}

La plupart des cycles dissimulent un troisième concept qui devrait constituer son propre module.

```typescript
// Before — cycle:
//   UsersService → AuthService
//   AuthService  → UsersService

// After — extract:
class UsersDirectory { /* read-only user lookup */ }

class UsersService { constructor(private dir: UsersDirectory, private auth: AuthService) {} }
class AuthService  { constructor(private dir: UsersDirectory) {} }
// Now AuthService no longer depends on UsersService.
```

C'est la solution la plus propre. Ce troisième concept est généralement un « annuaire », un « registre », un « contexte » ou un « noyau » du domaine.

### 2. Inverser la dépendance {#2-invert-the-dependency}

Si A et B ont réellement besoin l'un de l'autre à l'exécution, restructurez le code afin que la dépendance de constructeur soit unidirectionnelle :

```typescript
// Before:
class A { constructor(private b: B) {} foo() { this.b.bar(); } }
class B { constructor(private a: A) {} bar() { this.a.foo(); } }

// After: B publishes a callback, A injects nothing from B.
interface BarHandler { bar(): void; }

class A {
  private barHandler?: BarHandler;
  registerBarHandler(h: BarHandler) { this.barHandler = h; }
  foo() { this.barHandler?.bar(); }
}

class B {
  constructor(private a: A) { a.registerBarHandler(this); }
  bar() { /* … */ }
}
```

### 3. Résolution paresseuse avec `@Lazy` ou `resolveLazy` {#3-lazy-resolution-with-forwardref}

Utilisez le **décorateur de propriété** `@Lazy(() => Token)` de `@omnitron-dev/titan/decorators` (ou `container.resolveLazy(token)`) pour différer la résolution du fournisseur jusqu'au premier accès à la propriété :

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` est réservé aux `imports` de modules.** Dans Nexus, `forwardRef(() => OtherModule)` retourne la fonction fléchée elle-même et n'est déballée que par le chargeur de modules à l'intérieur de `@Module({ imports: [...] })`. Passer `forwardRef(() => AuthService)` à `@Inject(...)` enregistre la fonction fléchée comme un jeton DI littéral et échoue avec une erreur `DependencyNotFoundError` à l'exécution. Pour les cycles entre fournisseurs, utilisez plutôt `@Lazy(() => AuthService)` sur une propriété ou `container.resolveLazy(token)` (associé à `createLazyToken`).

Utilisez la résolution paresseuse avec parcimonie : elle masque le câblage et rend le graphe de dépendances plus difficile à suivre que l'extraction d'un service partagé.

## Cycles entre modules et cycles entre fournisseurs {#cycles-between-modules-vs-cycles-between-providers}

| Erreur                       | Emplacement                    | Détection                                |
| ---------------------------- | ------------------------------ | ---------------------------------------- |
| Cycle d'import de module     | `@Module({ imports: [...] })`  | Découverte des modules (au démarrage)    |
| Cycle de constructeur        | Signatures de constructeurs    | Analyse du graphe du conteneur           |

Les deux lèvent une erreur au démarrage. Les deux nomment le cycle. Les deux disposent des trois mêmes correctifs.

## Éviter les cycles dès la conception {#avoiding-cycles-in-design}

### Organiser vos modules en couches {#layer-your-modules}

Répartissez les modules en couches : noyau (aucune dépendance de domaine), domaine (dépend du noyau), fonctionnalité (dépend du domaine). Un cycle implique une violation de couche.

| Couche | Exemples de modules | Sens des dépendances |
| --- | --- | --- |
| Fonctionnalité | `BillingModule`, `UsersModule`, `OrdersModule` | Domaine et noyau |
| Domaine | `AuthModule` | Noyau |
| Noyau | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Infrastructure partagée |

Les couches inférieures peuvent être importées par les couches supérieures, jamais l'inverse.

### Isoler les types de domaine dans leur propre module {#domain-types-in-their-own-module}

Si `UsersModule` et `OrdersModule` ont tous deux besoin d'un type `User`, placez ce type dans un module `UsersTypesModule` (ou dans un fichier partagé `domain/users.types` qui exporte des types sans fournisseurs). Les deux modules importent ainsi les types sans dépendre de l'implémentation.

## Diagnostiquer un cycle dans un grand graphe {#diagnosing-a-cycle-in-a-large-graph}

Lorsque le chemin du cycle est long, utilisez [DevTools](./devtools.md) pour afficher le graphe complet du conteneur et localiser visuellement le cycle.
