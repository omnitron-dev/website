---
sidebar_position: 3
id: "fr/titan/modules-system/module-discovery"
slug: "/fr/docs/titan/modules-system/module-discovery"
title: "Découverte des modules"
description: "Comment les modules sont trouvés, chargés et ordonnés."
locale: "fr"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# Découverte des modules {#module-discovery}

La découverte des modules est **explicite par défaut** dans `Application.create(...)`.
Chaque module chargé par l'application est accessible depuis le graphe
`imports` du module racine, sauf si vous activez la découverte sur le
système de fichiers via `autoDiscovery: true` / `scanPaths` ou
`app.discoverModules()` (notez que l'API simplifiée `titan()` active
`autoDiscovery: true` par défaut).

## Le parcours de découverte {#the-discovery-walk}

Lorsque `Application.create(RootModule)` s'exécute :

1. Le module racine est ajouté au registre.
2. Chaque `import` du module racine est parcouru.
3. Pour chaque module importé, ses `import` sont parcourus.
4. La découverte se poursuit en largeur d'abord jusqu'à ce qu'aucun nouveau module n'apparaisse.
5. Chaque module unique est enregistré exactement une fois.

Le résultat est une liste de modules triée topologiquement. Les fournisseurs sont
enregistrés auprès du conteneur dans cet ordre afin que les dépendances précèdent
les dépendants.

## Pourquoi ce choix explicite {#why-this-is-explicit}

L'alternative — l'analyse automatique du système de fichiers — présente trois problèmes
sérieux :

- **Effet de surprise.** Ajouter un fichier dans le mauvais répertoire charge du code
  silencieusement. Renommer un fichier modifie l'exécution d'une manière que `git diff`
  ne montre pas.
- **Fragilité des tests.** Les tests qui chargent un ensemble partiel de modules divergent
  de la production au démarrage.
- **Démarrage lent.** Les parcours du système de fichiers passent mal à l'échelle ; les
  imports explicites sont en O(modules-réellement-chargés), et non en O(taille-du-dépôt).

Le graphe explicite représente quelques lignes supplémentaires de `imports: [...]` en
échange d'un comportement à l'exécution qui correspond exactement à ce que dit votre code.

## L'ensemble enregistré {#the-registered-set}

Après la découverte, le registre contient :

| Propriété                                            | Type         |
| ---------------------------------------------------- | ------------ |
| Référence de classe du module                        | `Function`   |
| Nom du module (nom de la classe par défaut)          | `string`     |
| Version du module (optionnelle)                      | `string`     |
| Indicateur statique ou dynamique                     | `boolean`    |
| Imports résolus (après déduplication)                | `IModule[]`  |
| Fournisseurs résolus                                 | `Provider[]` |
| Exports résolus                                      | `Token[]`    |

Inspectez-le via l'événement `module:registered` ou par programmation à l'aide de
`app.modules`.

## Détection des cycles {#detecting-cycles}

Le parcours de découverte détecte les cycles entre modules. Un cycle lève une erreur au
démarrage avec le chemin complet du cycle :

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Les cycles d'import de modules se manifestent sous la forme d'une `TitanError`. Les
cycles de dépendances au niveau des fournisseurs dans le conteneur d'injection de dépendances
constituent une `CircularDependencyError` distincte provenant de Nexus.)

La correction est structurelle : extrayez la partie partagée dans un troisième module,
ou inversez l'une des dépendances (souvent via un rappel ou une interface).
Consultez [Dépendances circulaires](../di/circular-dependencies.md).

## Chargement paresseux {#lazy-loading}

Certaines applications ont besoin de charger des modules à la demande (fonctionnalités
d'administration livrées en production mais qui ne doivent pas s'exécuter à chaque démarrage,
intégrations optionnelles activées par indicateur de fonctionnalité).

Pour l'enregistrement dynamique de modules après le démarrage, `Application` expose
`app.registerDynamic(module)`. Pour la sélection au démarrage, les modèles privilégiés sont :

- **Imports conditionnels.** Construisez le tableau `imports` du module racine
  de manière conditionnelle au démarrage :

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Fournisseurs conditionnels.** À l'intérieur d'un module, n'enregistrez les fournisseurs
  que si un indicateur de configuration est défini, à l'aide du type `ConditionalProvider`
  de Nexus :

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

  Les champs conditionnels sont `condition` (un prédicat sur le `ResolutionContext`) et
  `fallback` (un fournisseur utilisé lorsque la condition est fausse). L'assistant
  `createConditionalProvider` de `@omnitron-dev/titan/nexus` produit la même structure.

Ces choix sont décidés au moment de `Application.create`. Le chargement et le déchargement
véritablement dynamiques à l'exécution relèvent d'une problématique multi-applications ;
utilisez l'orchestrateur Omnitron pour cela.

Consultez [l'injection de dépendances](../di/overview.md) pour l'enregistrement et la résolution des fournisseurs.
