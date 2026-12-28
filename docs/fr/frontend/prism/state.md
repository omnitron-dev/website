---
id: "fr/frontend/prism/state"
slug: "/fr/docs/frontend/prism/state"
title: "État et persistance"
description: "Stores d'interface locaux, préférences persistées, migrations et frontière avec l'état serveur."
locale: "fr"
canonicalId: "frontend/prism/state"
canonicalSha256: "abd74771073f6eff"
---

# État et persistance {#state-and-persistence}

Importez les fabriques de stores depuis `@omnitron-dev/prism/state`. Elles encapsulent Zustand avec des mises à jour Immer, une persistance optionnelle et l'intégration aux DevTools. Utilisez ces stores pour l'état local de l'interface. Conservez les résultats de requêtes distantes dans le [cache de requêtes de Netron](../netron/caching.md), qui gère leurs règles de rafraîchissement et d'invalidation.

## Choisir un store {#choose-a-store}

| Fabrique | Cas d'usage | Persistance |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Panneaux, sélection et contrôles transitoires | Désactivée |
| `createPrismStore(initializer, options)` | Un store avec des choix de middleware explicites | Activée sur demande via `options.persist` |
| `createPersistedStore(initializer, name, persistOptions?)` | Préférences qui survivent aux rechargements | Activée ; expose l'API `persist` |

```typescript
import { createUIStore } from '@omnitron-dev/prism/state';

interface Selection {
  selectedId: string | null;
  select: (id: string | null) => void;
}

export const useSelection = createUIStore<Selection>((set) => ({
  selectedId: null,
  select: (id) => set((state) => { state.selectedId = id; }),
}), 'selection');
```

Lisez la tranche la plus petite dans un composant :

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

En dehors de React, utilisez `getState()` et `subscribe()` sur le store retourné. Appelez la fonction de désabonnement lorsque le consommateur est supprimé. Enveloppez n'importe quel store avec `createSelectors(store)` pour générer automatiquement des hooks de sélecteur typés `.use.<field>()`. `createPrismStore` préfixe automatiquement les clés de persistance par `prism-${name}` ; utilisez `PersistedStore.initializeDefaults(defaults)` et `getDefaultSettings()` lors de l'initialisation des paramètres par défaut.

## Stores intégrés {#built-in-stores}

| Hook | Responsabilité |
| --- | --- |
| `useSettingsStore` | Préférences de thème, densité, navigation et paramètres de l'application |
| `useThemeStore` | Le store de thème autonome ; ne créez pas une seconde source de vérité pour une arborescence `PrismProvider` |
| `useUIStore` | État partagé de l'interface |
| `useAuthStore` | État local de présentation de l'authentification |

Chacun exporte également un alias qui n'est pas un hook : `settingsStore`, `themeStore`, `uiStore` et `authStore`. Pour une application adossée à un fournisseur, suivez le [guide des thèmes](./theme.md) et mettez à jour `useSettingsStore`. L'état d'authentification dans un store navigateur n'impose pas l'accès côté serveur ; utilisez le [fournisseur d'authentification Netron](../netron/auth.md) pour les sessions RPC.

## Persister les préférences de manière réfléchie {#persist-preferences-deliberately}

```typescript
import { createPersistedStore } from '@omnitron-dev/prism/state';

interface Preferences {
  compact: boolean;
  setCompact: (compact: boolean) => void;
}

export const usePreferences = createPersistedStore<Preferences>(
  (set) => ({
    compact: false,
    setCompact: (compact) => set((state) => { state.compact = compact; }),
  }),
  'preferences',
  { version: 1 },
);
```

La fabrique persistée intercepte les erreurs de stockage indisponible. Sa migration par défaut conserve les champs dont les noms et les formes de base correspondent toujours aux valeurs par défaut actuelles. Un modèle de domaine modifié nécessite une migration explicite : la correspondance des types primitifs n'établit pas une compatibilité sémantique.

La surface `persist` inclut `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` et `setOptions`. Vérifiez l'hydratation avant d'afficher un écran dépendant des préférences ; supprimez les écouteurs d'hydratation lors du démontage.

Pour les migrations structurées, le même sous-chemin exporte `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` et `createTransformMigration`. `validateMigrations` et `getMigrationInfo` permettent d'inspecter une chaîne de migrations. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` et `createSettingsValidator` prennent en charge l'importation et la récupération des préférences. Consultez l'[index de l'API](../../reference/api-index.mdx) pour connaître chaque signature actuelle.

## Rendu serveur et tests {#server-rendering-and-tests}

Créez des stores propres à chaque requête sur le serveur ; un store mutable au niveau du module pourrait sinon partager l'état utilisateur entre les requêtes. La persistance dans le navigateur n'est disponible qu'après l'hydratation. Affichez un état initial stable des deux côtés, puis appliquez les préférences persistées.

Testez l'état initial, les actions, le rechargement, une montée de version et l'indisponibilité du stockage. Utilisez des clés de stockage isolées et réinitialisez les stores entre les tests. Ne placez jamais de mots de passe, de clés privées ou de décision d'autorisation faisant autorité dans un store d'interface persisté.
