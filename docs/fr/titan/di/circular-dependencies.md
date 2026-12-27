---
sidebar_position: 8
id: "fr/titan/di/circular-dependencies"
slug: "/fr/docs/titan/di/circular-dependencies"
title: "Dépendances circulaires"
description: "Détecter, diagnostiquer et briser les cycles dans le graphe d'injection de dépendances."
locale: "fr"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# Dépendances circulaires {#circular-dependencies}

Une dépendance circulaire est un cycle dans le graphe des constructeurs : le constructeur de A a besoin de B, et le constructeur de B a besoin de A. Le conteneur ne peut construire aucun des deux sans que l'autre ne soit déjà construit. Nexus détecte cette situation et lève une erreur `CircularDependencyError`.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Ce que vous voyez {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Le message (généré par le formateur d'erreurs exploitables de Nexus) nomme chaque nœud du cycle, dans l'ordre, et énumère des solutions : extraire un service partagé, utiliser l'injection paresseuse, passer à l'injection par propriété ou utiliser `forwardRef()`.

## Pourquoi les cycles posent problème {#why-cycles-are-bad}

Au-delà du simple fait que « le conteneur ne peut pas faire son travail » :

- **L'ordre de construction est indéfini.** Si A et B pouvaient tous deux être construits dans un certain ordre, cet ordre se répercuterait sur la sémantique d'exécution. Les tests passent selon un ordre et échouent selon un autre.
- **Le refactoring devient fragile.** Une méthode passe de A à B et le cycle se referme soudainement. Le build échoue et personne ne comprend pourquoi.
- **Signal architectural (*architectural smell*).** Deux modules qui dépendent mutuellement l'un de l'autre partagent généralement un concept commun qu'ils doivent tous deux connaître. L'extraire est presque toujours la bonne décision.

## Trois façons de briser un cycle {#three-ways-to-break-a-cycle}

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

C'est la solution la plus propre. Ce troisième concept est généralement un « annuaire », un « registre », un « contexte » ou un « cœur » du domaine.

### 2. Inverser la dépendance {#2-invert-the-dependency}

Si A et B ont réellement besoin l'un de l'autre à l'exécution, restructurez le code de sorte que la dépendance de constructeur n'aille que dans un seul sens :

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

### 3. Résolution paresseuse avec `forwardRef` {#3-lazy-resolution-with-forwardref}

`forwardRef` diffère la résolution de la référence jusqu'à sa première utilisation, ce qui brise le cycle au moment de la construction :

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

Le conteneur résout `AuthService` lorsque le champ est *consulté* pour la première fois, et non lors de la construction de `UsersService`. Utilisez cette approche avec parcimonie : elle masque le câblage et les futurs lecteurs auront du mal à suivre le graphe.

Les jetons paresseux (`createLazyToken`) remplissent le même rôle avec une API différente.

## Cycles entre modules et cycles entre fournisseurs {#cycles-between-modules-vs-cycles-between-providers}

| Erreur                                 | Emplacement                   | Détection                              |
| -------------------------------------- | ----------------------------- | -------------------------------------- |
| Cycle d'importation de modules         | `@Module({ imports: [...] })` | Découverte des modules (au démarrage)  |
| Cycle de constructeurs de fournisseurs | Signatures de constructeurs   | Analyse du graphe du conteneur         |

Les deux lèvent une erreur au démarrage. Les deux nomment le cycle. Les deux disposent des trois mêmes solutions.

## Éviter les cycles dès la conception {#avoiding-cycles-in-design}

### Organiser vos modules en couches {#layer-your-modules}

Répartissez les modules en couches : cœur (aucune dépendance de domaine), domaine (dépend du cœur), fonctionnalité (dépend du domaine). Un cycle révèle une violation de couche.

| Couche         | Exemples de modules                              | Direction des dépendances |
| -------------- | ------------------------------------------------ | ------------------------- |
| Fonctionnalité | `BillingModule`, `UsersModule`, `OrdersModule`   | Domaine et cœur           |
| Domaine        | `AuthModule`                                     | Cœur                      |
| Cœur           | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Infrastructure partagée   |

Les couches inférieures peuvent être importées par les couches supérieures, jamais l'inverse.

### Isoler les types de domaine dans leur propre module {#domain-types-in-their-own-module}

Si `UsersModule` et `OrdersModule` ont tous deux besoin d'un type `User`, placez ce type dans un module `UsersTypesModule` (ou dans un fichier partagé `domain/users.types` qui exporte des types sans aucun fournisseur). Les deux modules importent ainsi les types sans dépendre de l'implémentation.

## Diagnostiquer un cycle dans un grand graphe {#diagnosing-a-cycle-in-a-large-graph}

Lorsque le chemin du cycle est long, utilisez [DevTools](./devtools.md) pour afficher le graphe complet du conteneur et localiser visuellement le cycle.
