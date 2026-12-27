---
sidebar_position: 3
id: "fr/titan/modules-system/module-discovery"
slug: "/fr/docs/titan/modules-system/module-discovery"
title: "Découverte des modules"
description: "Comment les modules sont trouvés, chargés et ordonnés."
locale: "fr"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# Découverte des modules {#module-discovery}

La découverte des modules est **explicite**. Titan ne parcourt pas le système de fichiers à la recherche de modules au démarrage. Chaque module chargé par l'application est accessible depuis le graphe `imports` du module racine.

## Le parcours de découverte {#the-discovery-walk}

Lorsque `Application.create(RootModule)` s'exécute :

1. Le module racine est ajouté au registre.
2. Chaque `import` du module racine est parcouru.
3. Pour chaque module importé, ses `import`s sont parcourus.
4. La découverte se poursuit en largeur (breadth-first) jusqu'à ce qu'aucun nouveau module n'apparaisse.
5. Chaque module unique est enregistré exactement une seule fois.

Le résultat est une liste de modules triée topologiquement. Les fournisseurs sont enregistrés dans le conteneur selon cet ordre afin que les dépendances précèdent les éléments qui en dépendent.

## Pourquoi ce choix explicite {#why-this-is-explicit}

L'alternative — l'analyse automatique du système de fichiers — présente trois problèmes majeurs :

- **Effets de surprise.** Ajouter un fichier dans le mauvais répertoire charge du code silencieusement. Renommer un fichier modifie l'exécution d'une manière que `git diff` ne montre pas.
- **Fragilité des tests.** Les tests qui chargent un ensemble partiel de modules divergent de la production au démarrage.
- **Démarrage lent.** Les parcours du système de fichiers passent mal à l'échelle ; les imports explicites sont en O(modules réellement chargés), et non en O(taille du dépôt).

Le graphe explicite ne demande que quelques lignes supplémentaires de `imports: [...]` en échange d'un environnement d'exécution qui correspond exactement à ce que dit votre code.

## L'ensemble enregistré {#the-registered-set}

Après la découverte, le registre contient :

| Propriété                                        | Type                  |
| ------------------------------------------------ | --------------------- |
| Référence de classe du module                    | `Function`            |
| Nom du module (par défaut le nom de la classe)   | `string`              |
| Version du module (optionnelle)                  | `string`              |
| Indicateur statique ou dynamique                 | `boolean`             |
| Imports résolus (après déduplication)            | `IModule[]`           |
| Fournisseurs résolus                             | `Provider[]`          |
| Exports résolus                                  | `Token[]`             |

Vous pouvez l'inspecter via l'événement `module:registered` ou par programme via `app.modules`.

## Détection des cycles {#detecting-cycles}

Le parcours de découverte détecte les cycles entre modules. Un cycle lève une erreur au démarrage avec le chemin complet du cycle :

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Les cycles d'imports de modules remontent sous forme de `TitanError`. Les cycles de dépendances au niveau des fournisseurs dans le conteneur d'injection de dépendances constituent une `CircularDependencyError` distincte issue de Nexus.)

La correction est structurelle — extrayez la partie partagée dans un troisième module, ou inversez l'une des dépendances (souvent via un callback ou une interface). Consultez [Dépendances circulaires](../di/circular-dependencies.md).

## Chargement différé {#lazy-loading}

Certaines applications souhaitent charger des modules à la demande (fonctionnalités d'administration livrées en production mais qui ne doivent pas s'exécuter à chaque démarrage, intégrations optionnelles activées par indicateur de fonctionnalité).

Titan ne dispose pas de chargement différé de modules intégré à l'exécution. Les modèles privilégiés sont :

- **Imports conditionnels.** Construisez le tableau `imports` du module racine de manière conditionnelle au démarrage :

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Fournisseurs conditionnels.** À l'intérieur d'un module, n'enregistrez les fournisseurs que si un indicateur de configuration est défini, en utilisant le type `ConditionalProvider` de Nexus :

  ```typescript
  @Module({
    providers: [
      {
        provide:   BillingService,
        useClass:  BillingService,
        condition: (ctx) => ctx.container.resolve(ConfigService).get('billing.enabled'),
        fallback:  { useClass: NoopBillingService },
      },
    ],
  })
  export class BillingModule {}
  ```

  Les champs conditionnels sont `condition` (un prédicat sur le `ResolutionContext`) et `fallback` (un fournisseur utilisé lorsque la condition est fausse). L'assistant `createConditionalProvider` de `@omnitron-dev/titan/nexus` produit la même structure.

Ces choix sont arrêtés au moment de `Application.create`. Le chargement et le déchargement véritablement dynamiques à l'exécution relèvent d'une architecture multi-applications ; utilisez l'orchestrateur Omnitron pour cela.

Consultez [l'injection de dépendances](../di/overview.md) pour l'enregistrement et la résolution des fournisseurs.
