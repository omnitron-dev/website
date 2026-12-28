---
sidebar_position: 1
id: "fr/frontend/prism/index"
slug: "/fr/docs/frontend/prism"
title: "Vue d'ensemble"
description: "Système de design pour frontends React en production — MUI v9 + Prism."
locale: "fr"
canonicalId: "frontend/prism/index"
canonicalSha256: "cfd1734b680c39f6"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> est le système de design. Des composants
pré-assemblés sensibles au thème et des blocs d'interface complets pour
construire des frontends React en production — basés sur **MUI v9** +
**React 19**, intégrés avec **react-hook-form + zod**, et prêts à l'emploi
pour **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Pour les React Server Components, placez les fournisseurs et les composants
Prism interactifs à la frontière client. Les points d'entrée UI publiés déclarent
`"use client"`. Importez directement `@omnitron-dev/prism/http` pour les appels
HTTP côté serveur.

:::tip{title="Idiomes React 19 + MUI v9"}
Prism utilise les modèles les plus récents des deux projets amont :

- **Pas de `forwardRef`** — React 19 achemine `ref` directement via les props,
  de sorte que chaque composant accepte `ref` comme une prop normale.
- **API `slotProps`** — le remplaçant en v9 des anciennes familles
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unifié avec `size={{ xs, sm, md }}`** — le raccourci
  `<Grid item xs={...}>` de la v1 a disparu.
- **Classes de position pour les contrôles groupés** —
  `ToggleButtonGroup` et `ButtonGroup` marquent leurs enfants avec
  `firstButton` / `middleButton` / `lastButton` ; les surcharges de thème
  ciblent ces classes plutôt que le sélecteur de frère déprécié
  `:not(:first-of-type)`.

Consultez [Composants → Refs (React 19)](./components.md#refs-react-19)
et [Composants → Props de slot MUI v9](./components.md#mui-v9-slot-props)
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

Choisissez le niveau qui correspond à votre besoin :

- [**Blocs**](./blocks.md) — copiez un `<DashboardBlock>`, remplissez les
  emplacements, livrez un écran.
- [**Mises en page**](./layouts.md) — gardez la maîtrise du routage ; utilisez
  `<DashboardLayout>` comme enveloppe applicative.
- [**Composants**](./components.md) — assemblez à partir de `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Thème**](./theme.md) — palette, typographie, ombres,
  densité, mode sombre.
- [**Formulaires**](./forms.md) — formulaires guidés par schéma avec `<Field>` +
  `SchemaProvider`.
- [**Catalogue de hooks**](./hooks-catalog.md) — les 55 hooks React.
- [**Cartes**](./maps.md) — carte MapLibre auto-hébergée, marqueurs,
  sélecteur de point et couche de couverture.

## Exportations de sous-chemins {#subpath-exports}

Les sous-chemins publics sont des exportations de paquet explicites dotées
des déclarations JavaScript et TypeScript correspondantes. Par exemple,
`./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` et `./components/map` sont disponibles. Un répertoire
source ne crée pas à lui seul un chemin d'importation public ; il n'existe pas
d'exportations de composants génériques par joker.

Les importations nommées depuis la racine ou `./components` écartent les
modules de composants inutilisés. L'importation de `Card` ne conserve ni
l'éditeur, ni les cartes, ni les moteurs de graphiques. Choisissez un
sous-chemin public lorsque cela rend la frontière de chargement paresseux
d'une route plus claire. Les éditeurs, cartes, documents de recherche et
sélecteurs d'emojis doivent se charger avec les routes qui les utilisent.

Importez explicitement les entrées `styles.css` documentées pour les composants
qui nécessitent du CSS ; ces styles conservent leurs effets de bord et survivent
à l'optimisation de production. L'enregistrement des locales de calendrier reste
avec son composant. La CI compile les consommateurs à partir de l'archive réelle
du paquet et vérifie à la fois la suppression des dépendances inutilisées et la
préservation des dépendances de calendrier, de carte et de feuilles de style.
Exécutez `pnpm check:packages` après la compilation de l'espace de travail pour
répéter cette vérification. Mesurez séparément les chunks finaux de
l'application : leur taille dépend des composants sélectionnés, des dépendances
paires et des frontières de routes.


| Sous-chemin | Ce qu'il exporte |
| ------- | --------------- |
| `@omnitron-dev/prism` | Importations nommées sur toute l'API publique ; les modules inutilisés sont écartés |
| `@omnitron-dev/prism/ui` | Primitives MUI v9 sélectionnées, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` et `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, palette, typographie, ombres, préréglages, utilitaires de couleur |
| `@omnitron-dev/prism/identity` | Surcharges de thème de marque Omnitron partagées (`omnitronTheme`), jetons et `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` et plus de 45 icônes sémantiques |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, combinateurs de fournisseurs (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), utilitaires ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Importations nommées depuis le catalogue de composants (plus 30 sous-chemins par composant sous `/components/*` — voir [Catalogue des composants](./components.md#opt-in-component-imports) — et des sous-chemins `styles.css` à effets de bord pour `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | Carte MapLibre, marqueurs, couches (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) et recherche de lieux |
| `@omnitron-dev/prism/components/editor` | `<Editor>` seul, dans son propre chunk |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` seul — le jeu de données pèse environ 80 kio compressé (gz) |
| `@omnitron-dev/prism/forms` | Utilitaires de formulaires guidés par schéma (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Les 55 hooks React |
| `@omnitron-dev/prism/state` | Fabrique de stores basée sur Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Fournisseur et contrôles de simulation de déficience visuelle |
| `@omnitron-dev/prism/netron` | RPC Netron unifié, gardes d'authentification, interface de connexion (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transports de jetons et hooks |
| `@omnitron-dev/prism/http` | Utilitaires de client HTTP (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Utilitaires CLI (utilisés par le binaire `prism`) |

L'élagage d'arbre (tree-shaking) fonctionne sur chaque sous-chemin — importez
la plus petite portée dont votre bundler a besoin.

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

`<PrismProvider>` construit le thème lui-même — vous n'appelez pas
`createPrismTheme()` pour le lui transmettre, et il n'existe pas de prop
`theme` à renseigner. Il lit le store de paramètres (persisté, afin que les
choix d'un utilisateur survivent à un rechargement), se rabat sur
`defaultSettings` pour tout ce qui n'est pas défini, résout `mode: 'system'`
d'après la préférence du système d'exploitation, et appelle `createPrismTheme()`
avec le résultat. La console Omnitron fournit `mode`, `preset` et `direction`
via cette interface de paramètres.

`defaultSettings` accepte `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily` et `navLayout`. Pour des échappatoires au
niveau MUI, utilisez `themeOverrides`, qui est fusionné dans le thème généré ;
`config` transporte la configuration hors thème. `createPrismTheme()` est
exporté pour construire un thème en dehors du fournisseur (un arbre MUI
autonome, un test de snapshot), et non pour lui en réinjecter un.

Au-delà du thème, le fournisseur configure le `CacheProvider` d'Emotion, le
`ThemeProvider` de MUI, `PrismContext`, le `LocalizationProvider` de dayjs
(`dateAdapterLocale`, `dateLocaleText`), les styles globaux de filtre visuel et
`CssBaseline`. Il ne monte **pas** `<SnackbarProvider>` ni
`<PrismIconProvider>` — montez explicitement `<SnackbarProvider>` lorsque vous
appelez `useSnackbar()`, et `<PrismIconProvider>` lorsque vous surchargez la
famille d'icônes sémantiques.

Pour des applications plus sophistiquées, utilisez `<ProviderStack>` (ou
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps` depuis `@omnitron-dev/prism/core`) pour
empiler proprement plusieurs fournisseurs :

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
persistance `localStorage` optionnelle intégrés). Utilisez `createPrismStore`
pour l'état général et `createPersistedStore` pour l'état persisté avec
migration sensible aux versions :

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

Pour des préférences persistées avec migrations, passez un `version` ainsi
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

Lorsque vous incrémentez `version`, l'état persisté des versions précédentes
passe par `migrate` avant d'être adopté. (Voir aussi les utilitaires de
paramètres versionnés dans `@omnitron-dev/prism/state`.)

## Accessibilité {#accessibility}

`@omnitron-dev/prism/accessibility` exporte la simulation de déficience visuelle
via `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` et
`getVisionModeStyles`. Consultez [Accessibilité](./accessibility.md) pour la
surface d'API réelle et un workflow de vérification au niveau applicatif.

## Intégration Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Liaisons d'authentification et d'interface pré-câblées pour les applications
qui communiquent avec un backend Titan via Netron :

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

Le point d'entrée `@omnitron-dev/prism/netron` ré-exporte également les
composants d'interface d'état de connexion et d'autorisation
(`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`,
`RequireBackendConnection`, `MultiBackendConnectionAware`,
`RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`,
`AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`),
les transports de jetons côté client (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`,
`SessionTokenStorage`, `NoopTokenStorage`), les middlewares d'erreur
d'authentification (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), ainsi que tous les hooks de `@omnitron-dev/netron-react`
— consultez [netron/react](../netron/react.md) pour la référence complète des
hooks.

## CLI — binaire `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

La CLI utilise des modèles provenant de `templates/` (livrés avec le paquet)
ainsi que le schéma dans `registry.json` pour les métadonnées des composants
disponibles.

## Bonnes pratiques {#best-practices}

- **Choisissez la plus petite couche.** Un [`<DashboardBlock>`](./blocks.md)
  est plus rapide que de l'assembler à partir de 12 composants, mais vous
  contraint à son API de props. Descendez à
  [`<DashboardLayout>`](./layouts.md) + des composants lorsque vous avez besoin
  de flexibilité.
- **Un seul `<PrismProvider>` par application.** Plusieurs fournisseurs créent
  des contextes de thème conflictuels et dupliquent les règles `CssBaseline`.
- **Utilisez les points d'entrée déclarés.** Consultez l'[index d'API](../../reference/api-index.mdx) ;
  les chemins arbitraires par composant ne sont pas publiés.
- **Utilisez des formulaires guidés par schéma.** [`<Field>` +
  `SchemaProvider`](./forms.md) produit une UX cohérente sans code répétitif
  par champ.
- **Affichez les erreurs de formulaire en ligne avec `<FormAlert>`** ; réservez
  les notifications toast (`<Snackbar>`) aux événements transitoires en
  arrière-plan.
- **Privilégiez `createPrismStore` / `createPersistedStore` à Zustand brut**
  pour tout état persisté — les utilitaires de paramètres versionnés gèrent les
  migrations.

### Guides complémentaires {#further-guides}

- [État et persistance](./state.md) — stores, hydratation et migrations.
- [Client HTTP](./http.md) — requêtes REST, annulation et intercepteurs.
- [CLI de composants](./cli.md) — copier et maintenir les sources de composants locales.
- [Index d'API](../../reference/api-index.mdx) — chaque exportation publique déclarée.

## Voir aussi {#see-also}

- [Catalogue des composants](./components.md) — plus de 50 widgets avec
  props + exemples
- [Blocs](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Mises en page](./layouts.md) — trois enveloppes d'application
- [Thème](./theme.md) — palette, typographie, mode sombre
- [Formulaires](./forms.md) — modèles de formulaires guidés par schéma
- [Catalogue de hooks](./hooks-catalog.md) — hooks React
- [netron-browser](../netron/browser.md) — le client RPC
- [netron-react](../netron/react.md) — hooks React pour RPC
- [Présentation du frontend](../overview.md) — la vue d'ensemble des trois paquets
