---
id: "fr/frontend/prism/state"
slug: "/fr/docs/frontend/prism/state"
title: "État et persistance"
description: "Stores d'interface locaux, préférences persistées, migrations et frontière avec l'état serveur."
locale: "fr"
canonicalId: "frontend/prism/state"
canonicalSha256: "e8c907bb68139eba"
---

# État et persistance {#state-and-persistence}

Importez les fabriques de stores depuis `@omnitron-dev/prism/state`. Elles encapsulent Zustand avec des mises à jour Immer, une persistance optionnelle et l'intégration aux DevTools. Utilisez ces stores pour l'état local de l'interface. Conservez les résultats des requêtes distantes dans [le cache de requêtes de Netron](../netron/caching.md), qui régit leurs règles de rafraîchissement et d'invalidation.

## Choisir un store {#choose-a-store}

| Fabrique | Cas d'usage | Persistance |
| --- | --- | --- |
| `createUIStore(initializer, name)` | Panneaux, sélection et contrôles transitoires | Désactivée |
| `createPrismStore(initializer, options)` | Un store avec choix explicite des middlewares | Optionnelle via `options.persist` |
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

Lisez la plus petite tranche nécessaire dans un composant :

```tsx
function SelectionLabel() {
  const selectedId = useSelection((state) => state.selectedId);
  return <span>{selectedId ?? 'Nothing selected'}</span>;
}
```

En dehors de React, utilisez `getState()` et `subscribe()` sur le store retourné. Appelez la fonction de désabonnement lorsque le consommateur est libéré. Enveloppez n'importe quel store avec `createSelectors(store)` pour générer automatiquement des hooks sélecteurs typés `.use.<field>()`. Par défaut, `createPrismStore` préfixe les clés de persistance par `prism-${name}`, sauf si vous remplacez la clé via `persist.name` ; notez également que `options.devtools` vaut `true` par défaut dès que `typeof window !== 'undefined'` (y compris dans les builds de production, à moins de définir explicitement `devtools: false`). Sur les stores persistés retournés par `createPersistedStore`, appelez `store.initializeDefaults(defaults)` (par exemple, `useSettingsStore.initializeDefaults(defaults)`) conjointement avec `getDefaultSettings()` lors de l'initialisation des valeurs par défaut des paramètres.

## Stores intégrés {#built-in-stores}

| Hook | Responsabilité |
| --- | --- |
| `useSettingsStore` | Préférences de thème, densité, `fontSize` (borné entre `12` et `20`), `sidebarCollapsed` (`setSidebarCollapsed` / `getSidebarCollapsed`), `tableRowsPerPage` (`setTableRowsPerPage` / `getTableRowsPerPage`), `updateSettings`, `reset` et `canReset` |
| `useThemeStore` | Store de thème autonome (`@deprecated`) ; ne créez pas une seconde source de vérité pour une arborescence `PrismProvider` |
| `useUIStore` | État partagé de l'interface |
| `useAuthStore` | État local de présentation de l'authentification (démarre avec `status: 'loading'` et ne persiste que `{ status, sessionId }` via `partialize`) |

Chaque store intégré exporte également un store de hooks enveloppé par `createSelectors(...)` — `settingsStore`, `themeStore`, `uiStore` et `authStore` — exposant des hooks sélecteurs React générés `.use.<field>()` ainsi que `.getState()` et `.subscribe()` en dehors de React. Pour une application adossée à un provider, suivez le [guide des thèmes](./theme.md) et mettez à jour `useSettingsStore`. L'état d'authentification dans un store navigateur ne contrôle pas l'accès côté serveur ; utilisez le [provider d'authentification Netron](../netron/auth.md) pour les sessions RPC.

## Persister les préférences délibérément {#persist-preferences-deliberately}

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

La fabrique persistée intercepte les erreurs de stockage indisponible. Sa migration par défaut conserve les champs dont le nom et la forme de base correspondent toujours aux valeurs par défaut actuelles. Un modèle de domaine modifié nécessite une migration explicite : la correspondance de types primitifs ne garantit pas la compatibilité sémantique.

L'interface `persist` inclut `hasHydrated`, `rehydrate`, `clearStorage`, `onHydrate`, `onFinishHydration`, `getOptions` et `setOptions`. Vérifiez l'hydratation avant de rendre un écran qui dépend des préférences ; libérez les écouteurs d'hydratation au démontage.

Pour les migrations structurées, le même sous-chemin exporte `runMigrations`, `createVersionedStorage`, `createVersionedPersistOptions`, `createMigration`, `createRenameMigration`, `createAddFieldMigration`, `createRemoveFieldMigration` et `createTransformMigration`. `validateMigrations` et `getMigrationInfo` facilitent l'inspection d'une chaîne de migrations. `exportSettings`, `importSettings`, `checkSettingsVersion`, `clearSettings` et `createSettingsValidator` prennent en charge l'importation et la récupération des préférences. Consultez l'[index de l'API](../../reference/api-index.mdx) pour connaître chaque signature actuelle.

## Rendu serveur et tests {#server-rendering-and-tests}

Créez des stores spécifiques à chaque requête sur le serveur ; un store mutable au niveau du module risquerait sinon de partager l'état utilisateur entre les requêtes. La persistance côté navigateur n'est disponible qu'après l'hydratation. Rendez un état initial stable des deux côtés, puis appliquez les préférences persistées.

Testez l'état initial, les actions, le rechargement, une montée de version et un stockage indisponible. Utilisez des clés de stockage isolées et réinitialisez les stores entre les tests. Ne placez jamais de mots de passe, de clés privées ou une décision d'autorisation faisant autorité dans un store d'interface persisté.
