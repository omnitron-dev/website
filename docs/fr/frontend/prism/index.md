---
sidebar_position: 1
id: "fr/frontend/prism/index"
slug: "/fr/docs/frontend/prism"
title: "Vue d'ensemble"
description: "Système de design pour les frontends React en production — MUI v9 + Prism."
locale: "fr"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> est le système de design. Des composants pré-assemblés,
sensibles au thème, ainsi que des blocs d'interface complets pour construire
des frontends React en production — bâtis sur **MUI v9** + **React 19**,
intégrés avec **react-hook-form + zod**, prêts pour **Vite /
Next / Remix** dès l'installation.

```bash
pnpm add @omnitron-dev/prism
```

Pour les React Server Components, placez les fournisseurs et les composants Prism interactifs
à la frontière client. Les points d'entrée d'interface publiés déclarent `"use client"`.
Importez directement `@omnitron-dev/prism/http` pour les appels HTTP côté serveur.

:::tip{title="Idiomes React 19 + MUI v9"}
Prism adopte les derniers motifs des deux projets amont :

- **Pas de `forwardRef`** — React 19 transmet directement `ref` via les props,
  chaque composant accepte donc `ref` comme une prop normale.
- **API `slotProps`** — le remplaçant en v9 des anciennes familles
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unifié avec `size={{ xs, sm, md }}`** — le raccourci
  `<Grid item xs={...}>` de la v1 a disparu.
- **Classes de position pour les contrôles groupés** —
  `ToggleButtonGroup` et `ButtonGroup` marquent les enfants avec
  `firstButton` / `middleButton` / `lastButton` ; les surcharges de thème
  ciblent ces classes au lieu du sélecteur de frère déprécié
  `:not(:first-of-type)`.

Consultez [Composants → Refs (React 19)](./components.md#refs-react-19)
et [Composants → Props de slots MUI v9](./components.md#mui-v9-slot-props)
pour l'aide-mémoire de migration côté consommateur.
:::

## Trois couches d'API {#three-layers-of-api}

```mermaid
flowchart LR
  Blocks[Blocks<br/>full-page composites]
  Layouts[Layouts<br/>shell + slots]
  Components[Components<br/>composable widgets]
  Core[Core primitives<br/>theme, providers, types]

  Blocks --> Layouts
  Blocks --> Components
  Layouts --> Components
  Components --> Core
  Layouts --> Core
```

Choisissez le niveau adapté à votre besoin :

- [**Blocs**](./blocks.md) — copiez un `<DashboardBlock>`, remplissez les
  slots, publiez un écran.
- [**Mises en page**](./layouts.md) — gardez la maîtrise du routage ; utilisez
  `<DashboardLayout>` comme structure principale.
- [**Composants**](./components.md) — assemblez à partir de `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Thème**](./theme.md) — palette, typographie, ombres,
  densité, mode sombre.
- [**Formulaires**](./forms.md) — formulaires guidés par schéma avec `<Field>` +
  `SchemaProvider`.
- [**Catalogue des hooks**](./hooks-catalog.md) — l'ensemble des 48 hooks React.
- [**Cartes**](./maps.md) — carte MapLibre auto-hébergée, marqueurs,
  sélecteur de point et couche de couverture.

## Exports de sous-chemins {#subpath-exports}

Les sous-chemins publics sont des exports de paquet explicites accompagnés des
déclarations JavaScript et TypeScript correspondantes. Par exemple, `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` et `./components/map` sont disponibles.
Un répertoire source ne crée pas à lui seul un chemin d'importation public ; il n'existe pas
d'exports génériques par joker pour les composants.

Les importations nommées depuis la racine ou `./components` écartent les modules de composants inutilisés.
Importer `Card` ne conserve ni l'éditeur, ni les cartes, ni les moteurs de graphiques. Choisissez un
sous-chemin public lorsqu'il clarifie la frontière de chargement différé d'une route. Les éditeurs,
cartes, documents de recherche et sélecteurs d'émojis doivent se charger avec les routes qui les
utilisent.

Importez explicitement les entrées `styles.css` documentées pour les composants nécessitant du CSS ;
ces styles conservent des effets de bord et survivent à l'optimisation de production. L'enregistrement
de la locale du calendrier reste associé à son composant. La CI compile des consommateurs à partir de l'archive
réelle du paquet et vérifie à la fois la suppression des dépendances inutilisées et la préservation des
dépendances de calendrier, de carte et de feuille de style. Exécutez `pnpm check:packages` après le
build du workspace pour reproduire cette vérification. Mesurez séparément les chunks finaux de l'application :
leur taille dépend des composants sélectionnés, des dépendances paires et des frontières de routes.


| Sous-chemin | Ce qu'il exporte |
| ----------- | ---------------- |
| `@omnitron-dev/prism` | Importations nommées à travers l'API publique ; les modules inutilisés sont écartés |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palette, typographie, ombres, préréglages |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, primitives de contexte |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>` |
| `@omnitron-dev/prism/components` | Importations nommées depuis le catalogue des composants |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable` |
| `@omnitron-dev/prism/components/map` | Carte MapLibre, marqueurs, couches et recherche de lieux |
| `@omnitron-dev/prism/components/editor` | `<Editor>` seul, dans son propre chunk |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` seul — le jeu de données pèse ~80 ko gzippé |
| `@omnitron-dev/prism/forms` | Utilitaires de formulaires guidés par schéma |
| `@omnitron-dev/prism/hooks` | 48 hooks React |
| `@omnitron-dev/prism/state` | Fabrique de stores basée sur Zustand |
| `@omnitron-dev/prism/accessibility` | Fournisseur et contrôles de simulation de la vision |
| `@omnitron-dev/prism/netron` | Liaisons d'authentification et d'interface pré-câblées pour Netron |
| `@omnitron-dev/prism/http` | Utilitaires de requête HTTP |
| `@omnitron-dev/prism/cli` | Utilitaires CLI (utilisés par le binaire `prism`) |

Le tree-shaking fonctionne sur chaque sous-chemin — importez le périmètre le plus restreint
dont votre bundler a besoin.

## Câblage minimal {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="fr" />

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

function App() {
  return (
    <PrismProvider
      defaultSettings={{ mode: 'dark', preset: 'midnight', primaryColor: '#7c4dff' }}
    >
      <Outlet />
    </PrismProvider>
  );
}
```

`<PrismProvider>` construit lui-même le thème — vous n'appelez pas
`createPrismTheme()` pour le lui transmettre, et il n'y a aucune prop `theme`
à laquelle le passer. Il lit le store des paramètres (persisté, afin que les
choix propres à un utilisateur survivent à un rechargement), se rabat sur
`defaultSettings` pour tout ce qui n'est pas défini, résout `mode: 'system'`
selon la préférence du système d'exploitation et appelle `createPrismTheme()` avec
le résultat. La console Omnitron fournit `mode`, `preset` et
`direction` via cette interface de paramètres.

`defaultSettings` accepte `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` et
`navLayout`. Pour des ajustements au niveau de MUI, utilisez `themeOverrides`, qui est
fusionné dans le thème généré ; `config` transporte la configuration
hors thème. `createPrismTheme()` est exporté pour construire un
thème en dehors du fournisseur (une arborescence MUI autonome, un test de
snapshot), et non pour lui en réinjecter un.

Au-delà du thème, le fournisseur met en place le `ThemeProvider` de MUI,
`CssBaseline`, l'hôte de snackbars, le registre d'icônes et le
contexte de localisation (`dateAdapterLocale`, `dateLocaleText`).

Pour les applications plus avancées, utilisez `<ProviderStack>` afin d'empiler
proprement plusieurs fournisseurs :

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
    [RouterProvider,       { router }],
  ]}
>
  <Outlet />
</ProviderStack>
```

## Gestion d'état — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism fournit des fabriques de stores basées sur Zustand (Immer + DevTools +
persistance `localStorage` optionnelle intégrés). Utilisez
`createPrismStore` pour l'état général et `createPersistedStore`
pour l'état persisté avec migration sensible à la version :

```tsx
import { createPrismStore } from '@omnitron-dev/prism/state';

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

// Immer middleware is enabled — mutate `state` directly in `set`.
export const useUIStore = createPrismStore<UIState, Pick<UIState, 'sidebarOpen'>>((set) => ({
  sidebarOpen:   true,
  toggleSidebar: () => set((s) => { s.sidebarOpen = !s.sidebarOpen; }),
}), {
  name:    'ui-store',
  persist: { partialize: (s) => ({ sidebarOpen: s.sidebarOpen }) },
});
```

Pour des préférences persistées avec migrations, passez une `version`
ainsi qu'un callback `migrate` via les options de persistance :

```tsx
import { createPersistedStore } from '@omnitron-dev/prism/state';

export const useSettings = createPersistedStore<SettingsState>(
  (set) => ({ /* … */ }),
  'settings',                       // store name (positional)
  {
    version: 2,
    migrate: (persisted, version) => {
      // version-aware migration
      return persisted as SettingsState;
    },
  },
);
```

Lorsque vous incrémentez `version`, l'état persisté issu des versions antérieures
passe par `migrate` avant d'être adopté. (Voir également les
utilitaires de paramètres versionnés dans `@omnitron-dev/prism/state`.)

## Accessibilité {#accessibility}

`@omnitron-dev/prism/accessibility` exporte la simulation de la vision via
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` et
`getVisionModeStyles`. Consultez [Accessibilité](./accessibility.md) pour
la surface d'API réelle et un workflow de vérification au niveau applicatif.

## Intégration Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Liaisons d'authentification et d'interface pré-câblées pour les applications qui communiquent avec un backend
Titan via Netron :

```tsx
import { NetronProvider, createNetronClient }
  from '@omnitron-dev/prism/netron';

const client = createNetronClient({ transport: 'http', url: '/api' });

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

Pour les configurations multi-backends :

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl: '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
    realtime:{ path: '/api/realtime' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

Les liaisons réexportent les hooks de `@omnitron-dev/netron-react` —
consultez [netron/react](../netron/react.md) pour la référence complète des hooks.

## CLI — binaire `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

La CLI utilise des modèles issus de `templates/` (fournis avec le
paquet) ainsi que le schéma dans `registry.json` pour les métadonnées des
composants disponibles.

## Bonnes pratiques {#best-practices}

- **Choisissez la couche la plus réduite.** Un [`<DashboardBlock>`](./blocks.md)
  est plus rapide qu'une composition à partir de 12 composants, mais vous contraint
  à son API de props. Descendez au niveau [`<DashboardLayout>`](./layouts.md)
  + composants lorsque vous avez besoin de flexibilité.
- **Un seul `<PrismProvider>` par application.** Des fournisseurs multiples créent
  des hôtes de snackbars en double et des contextes de thème incohérents.
- **Utilisez les points d'entrée déclarés.** Consultez l'[index de l'API](../../reference/api-index.mdx) ;
  les chemins arbitraires par composant ne sont pas publiés.
- **Utilisez des formulaires guidés par schéma.** [`<Field>` +
  `SchemaProvider`](./forms.md) produit une UX cohérente sans
  code répétitif par champ.
- **Affichez les erreurs de formulaire en ligne avec `<FormAlert>`** ; réservez
  les toasts (`<Snackbar>`) aux événements d'arrière-plan transitoires.
- **`createPrismStore` / `createPersistedStore` plutôt que Zustand
  brut** pour tout état persistant — les utilitaires de paramètres versionnés
  gèrent les migrations.

### Guides complémentaires {#further-guides}

- [État et persistance](./state.md) — stores, hydratation et migrations.
- [Client HTTP](./http.md) — requêtes REST, annulation et intercepteurs.
- [CLI des composants](./cli.md) — copier et maintenir les sources locales des composants.
- [Index de l'API](../../reference/api-index.mdx) — chaque export public déclaré.

## Voir aussi {#see-also}

- [Catalogue des composants](./components.md) — plus de 50 widgets avec
  props + exemples
- [Blocs](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Mises en page](./layouts.md) — trois structures d'application
- [Thème](./theme.md) — palette, typographie, mode sombre
- [Formulaires](./forms.md) — motifs de formulaires guidés par schéma
- [Catalogue des hooks](./hooks-catalog.md) — hooks React
- [netron-browser](../netron/browser.md) — le client RPC
- [netron-react](../netron/react.md) — hooks React pour RPC
- [Vue d'ensemble du frontend](../overview.md) — la vue d'ensemble des trois paquets
