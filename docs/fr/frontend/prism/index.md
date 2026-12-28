---
sidebar_position: 1
id: "fr/frontend/prism/index"
slug: "/fr/docs/frontend/prism"
title: "Vue d'ensemble"
description: "Système de design pour frontends React en production — MUI v9 + Prism."
locale: "fr"
canonicalId: "frontend/prism/index"
canonicalSha256: "8ed96ceaae45e0a8"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> est le système de design. Des composants
précomposés et sensibles au thème ainsi que des blocs d'interface complets
pour concevoir des frontends React en production — basés sur **MUI v9** +
**React 19**, intégrés avec **react-hook-form + zod**, et prêts à l'emploi
pour **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Pour les React Server Components, placez les fournisseurs et les composants
Prism interactifs à la frontière client. Les points d'entrée UI publiés
déclarent `"use client"`. Importez `@omnitron-dev/prism/http` directement
pour les appels HTTP côté serveur.

:::tip{title="Idiomes React 19 + MUI v9"}
Prism utilise les derniers modèles des deux projets amont :

- **Pas de `forwardRef`** — React 19 transmet `ref` directement via les
  props, chaque composant accepte donc `ref` comme une prop normale.
- **API `slotProps`** — le remplaçant v9 des anciennes familles
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unifié avec `size={{ xs, sm, md }}`** — la syntaxe abrégée
  `<Grid item xs={...}>` de la v1 a disparu.
- **Classes de position pour les contrôles groupés** —
  `ToggleButtonGroup` et `ButtonGroup` marquent les enfants avec
  `firstButton` / `middleButton` / `lastButton` ; les surcharges de thème
  ciblent ces classes au lieu du sélecteur de voisin obsolète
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

- [**Blocs**](./blocks.md) — copiez un `<DashboardBlock>`, remplissez
  les emplacements et livrez un écran.
- [**Mises en page**](./layouts.md) — gérez le routage ; utilisez
  `<DashboardLayout>` comme enveloppe.
- [**Composants**](./components.md) — assemblez à partir de `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Thème**](./theme.md) — palette, typographie, ombres, densité,
  mode sombre.
- [**Formulaires**](./forms.md) — formulaires guidés par schéma avec
  `<Field>` + `SchemaProvider`.
- [**Catalogue des hooks**](./hooks-catalog.md) — l'ensemble des 55 hooks React.
- [**Cartes**](./maps.md) — carte MapLibre auto-hébergée, marqueurs,
  sélecteur de point et couche de couverture.

## Exports de sous-chemins {#subpath-exports}

Les sous-chemins publics sont des exports de paquet explicites accompagnés
des déclarations JavaScript et TypeScript correspondantes. Par exemple,
`./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` et `./components/map` sont disponibles. Un répertoire
source ne crée pas à lui seul un chemin d'import public ; il n'existe pas
d'exports génériques par joker pour les composants.

Les imports nommés depuis la racine ou `./components` éliminent les modules
de composants inutilisés. Importer `Card` ne conserve ni l'éditeur, ni les
cartes, ni les moteurs de graphiques. Choisissez un sous-chemin public
lorsqu'il clarifie la frontière de chargement paresseux d'une route. Les
éditeurs, cartes, documents de recherche et sélecteurs d'émojis doivent être
chargés avec les routes qui les utilisent.

Importez explicitement les entrées `styles.css` documentées pour les
composants qui nécessitent du CSS ; ces styles conservent leurs effets de
bord et survivent à l'optimisation de production, tandis que les déclarations
`.d.ts` publiées suppriment les imports CSS internes à effets de bord et
préservent l'augmentation de type du store Immer de Zustand. L'enregistrement
des locales de calendrier reste rattaché à son composant. L'intégration
continue compile des consommateurs à partir de l'archive réelle du paquet et
vérifie à la fois la suppression des dépendances inutilisées et la
préservation des dépendances de calendrier, de carte et de feuilles de style.
Exécutez `pnpm check:packages` après le build du workspace pour répéter cette
vérification. Mesurez séparément les chunks finaux de l'application : leur
taille dépend des composants sélectionnés, des dépendances paires et des
frontières de routes.


| Sous-chemin | Ce qu'il exporte |
| ------- | --------------- |
| `@omnitron-dev/prism` | Imports nommés sur l'ensemble de l'API publique ; les modules inutilisés sont éliminés |
| `@omnitron-dev/prism/ui` | Primitives MUI v9 sélectionnées, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` et `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palette, typographie, ombres, préréglages, utilitaires de couleurs |
| `@omnitron-dev/prism/identity` | Surcharges partagées du thème de marque Omnitron (`omnitronTheme`), jetons et `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` et plus de 45 icônes sémantiques |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, combinateurs de fournisseurs (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), utilitaires ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Imports nommés depuis le catalogue des composants (plus 30 sous-chemins par composant sous `/components/*` — voir [Catalogue des composants](./components.md#opt-in-component-imports) — et des sous-chemins `styles.css` à effets de bord pour `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Carte MapLibre, marqueurs, couches (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) et recherche de lieux |
| `@omnitron-dev/prism/components/editor` | `<Editor>` seul, dans son propre chunk |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` seul — le jeu de données pèse ~80 kB gz |
| `@omnitron-dev/prism/forms` | Utilitaires de formulaires guidés par schéma (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | L'ensemble des 55 hooks React |
| `@omnitron-dev/prism/state` | Fabrique de stores basée sur Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Fournisseur et contrôles de simulation de vision |
| `@omnitron-dev/prism/netron` | RPC Netron unifié, types de lecture bornée (`QueryCapacityError`, `QueryLimits`), gardes d'authentification, UI de connexion (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transports de jetons et hooks |
| `@omnitron-dev/prism/http` | Utilitaires de client HTTP (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Utilitaires CLI (utilisés par le binaire `prism`) |

Le tree-shaking fonctionne sur chaque sous-chemin — importez le périmètre le
plus restreint dont votre bundler a besoin.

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
`createPrismTheme()` pour le lui transmettre, et il n'existe pas de prop
`theme` à renseigner. Il lit le store de paramètres (persisté, de sorte que
les choix propres de l'utilisateur survivent à un rechargement), se rabat sur
`defaultSettings` pour toute valeur non définie, résout `mode: 'system'`
d'après la préférence du système d'exploitation et appelle
`createPrismTheme()` avec le résultat. La console Omnitron fournit `mode`,
`preset` et `direction` via cette interface de paramètres.

`defaultSettings` accepte `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily` et `navLayout`. Pour des échappatoires
au niveau de MUI, utilisez `themeOverrides`, qui est fusionné dans le thème
généré ; `config` transporte la configuration hors thème.
`createPrismTheme()` est exporté pour construire un thème en dehors du
fournisseur (un arbre MUI autonome, un test de snapshot), et non pour lui
en réinjecter un.

Au-delà du thème, le fournisseur configure le `CacheProvider` d'Emotion, le
`ThemeProvider` de MUI, `PrismContext`, le `LocalizationProvider` de dayjs
(`dateAdapterLocale`, `dateLocaleText`), les styles globaux de filtre de
vision et `CssBaseline`. Il ne monte **pas** `<SnackbarProvider>` ni
`<PrismIconProvider>` — montez explicitement `<SnackbarProvider>` lorsque
vous appelez `useSnackbar()`, et `<PrismIconProvider>` lorsque vous
surchargez la famille d'icônes sémantiques.

Pour les applications plus complexes, utilisez `<ProviderStack>` (ou
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps` depuis `@omnitron-dev/prism/core`)
afin d'empiler proprement plusieurs fournisseurs :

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
persistance optionnelle dans `localStorage` intégrés). Utilisez
`createPrismStore` pour l'état général et `createPersistedStore` pour
l'état persisté avec migration sensible à la version :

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

Pour des préférences persistées avec migrations, passez une `version` ainsi
qu'un callback `migrate` via les options de persistance :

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

Lorsque vous incrémentez `version`, l'état persisté issu d'anciennes versions
passe par `migrate` avant d'être adopté. (Voir également les utilitaires de
paramètres versionnés dans `@omnitron-dev/prism/state`.)

## Accessibilité {#accessibility}

`@omnitron-dev/prism/accessibility` exporte la simulation de vision via
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` et
`getVisionModeStyles`. Consultez [Accessibilité](./accessibility.md) pour
connaître l'interface réelle exposée et un workflow de vérification au
niveau applicatif.

## Intégration Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Liaisons pré-câblées d'authentification + UI pour les applications qui
dialoguent avec un backend Titan via Netron :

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

Le point d'entrée `@omnitron-dev/prism/netron` réexporte également les
composants UI d'état de connexion et d'autorisation (`ConnectionAware`,
`RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`,
`PermissionGuard`, `GuestGuard`, `Show`, `Hide`), les transports de jetons
côté client (`BearerClientTokenTransport`, `CookieClientTokenTransport`,
`HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`),
les middlewares d'erreur d'authentification (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), ainsi que tous les hooks de `@omnitron-dev/netron-react`
— consultez [netron/react](../netron/react.md) pour la référence complète
des hooks.

## CLI — binaire `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

Le CLI utilise les modèles de `templates/` (livrés avec le paquet) ainsi
que le schéma dans `registry.json` pour les métadonnées des composants
disponibles.

## Bonnes pratiques {#best-practices}

- **Choisissez la plus petite couche.** Un [`<DashboardBlock>`](./blocks.md)
  est plus rapide à mettre en œuvre qu'une composition de 12 composants, mais
  vous contraint à son API de props. Descendez au niveau
  [`<DashboardLayout>`](./layouts.md) + composants lorsque vous avez besoin de
  flexibilité.
- **Un seul `<PrismProvider>` par application.** Plusieurs fournisseurs
  créent des contextes de thème conflictuels et dupliquent les règles
  `CssBaseline`.
- **Utilisez les points d'entrée déclarés.** Consultez l'[index de l'API](../../reference/api-index.mdx) ;
  les chemins arbitraires par composant ne sont pas publiés.
- **Utilisez des formulaires guidés par schéma.** [`<Field>` +
  `SchemaProvider`](./forms.md) offre une UX cohérente sans code répétitif
  par champ.
- **Affichez les erreurs de formulaire en ligne avec `<FormAlert>`** ;
  réservez les toasts (`<Snackbar>`) aux événements transitoires en
  arrière-plan.
- **Préférez `createPrismStore` / `createPersistedStore` à Zustand brut**
  pour tout état persisté — les utilitaires de paramètres versionnés gèrent
  les migrations.

### Guides complémentaires {#further-guides}

- [État et persistance](./state.md) — stores, hydratation et migrations.
- [Client HTTP](./http.md) — requêtes REST, annulation et intercepteurs.
- [CLI de composants](./cli.md) — copier et maintenir les sources de composants locales.
- [Index de l'API](../../reference/api-index.mdx) — chaque export public déclaré.

## Voir aussi {#see-also}

- [Catalogue des composants](./components.md) — plus de 50 widgets avec
  props + exemples
- [Blocs](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Mises en page](./layouts.md) — trois enveloppes d'application
- [Thème](./theme.md) — palette, typographie, mode sombre
- [Formulaires](./forms.md) — modèles de formulaires guidés par schéma
- [Catalogue des hooks](./hooks-catalog.md) — hooks React
- [netron-browser](../netron/browser.md) — le client RPC
- [netron-react](../netron/react.md) — hooks React pour RPC
- [Vue d'ensemble frontend](../overview.md) — l'architecture à trois paquets
