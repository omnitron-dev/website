---
sidebar_position: 1
id: "fr/frontend/prism/index"
slug: "/fr/docs/frontend/prism"
title: "Vue d'ensemble"
description: "Système de design pour les frontends React en production — MUI v9 + Prism."
locale: "fr"
canonicalId: "frontend/prism/index"
canonicalSha256: "ad2bc434071c592d"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> est le système de design. Des composants pré-composés sensibles au thème ainsi que des blocs d'interface complets pour construire des frontends React en production — basés sur **MUI v9** + **React 19**, intégrés avec **react-hook-form + zod**, prêts à l'emploi pour **Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Pour les React Server Components, placez les fournisseurs et les composants Prism interactifs à la frontière client. Les points d'entrée d'interface publiés déclarent `"use client"`. Les points d'entrée neutres côté serveur sans `"use client"` (et sans dépendance d'exécution à React ou MUI) incluent `@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` et `@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiomes React 19 + MUI v9"}
Prism adopte les derniers modèles des deux écosystèmes :

- **Pas de `forwardRef`** — React 19 achemine `ref` directement via les props, chaque composant accepte donc `ref` comme une prop normale.
- **API `slotProps`** — le remplaçant en v9 des anciennes familles `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` / `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unifié avec `size={{ xs, sm, md }}`** — le raccourci `<Grid item xs={...}>` de la v1 a disparu.
- **Classes de position pour les contrôles groupés** — `ToggleButtonGroup` et `ButtonGroup` marquent les enfants avec `firstButton` / `middleButton` / `lastButton` ; les surcharges de thème ciblent ces classes plutôt que le sélecteur de frère obsolète `:not(:first-of-type)`.

Consultez [Composants → Refs (React 19)](./components.md#refs-react-19) et [Composants → Props de slot MUI v9](./components.md#mui-v9-slot-props) pour l'aide-mémoire de migration côté consommateur.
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

- [**Blocs**](./blocks.md) — copiez un `<DashboardBlock>`, remplissez les emplacements, livrez un écran.
- [**Mises en page**](./layouts.md) — gardez le contrôle du routage ; utilisez `<DashboardLayout>` pour l'enveloppe applicative.
- [**Composants**](./components.md) — assemblez à partir de `<Card>` / `<Table>` / `<Drawer>`.
- [**Thème**](./theme.md) — palette, typographie, ombres, densité, mode sombre.
- [**Formulaires**](./forms.md) — formulaires guidés par schéma avec `<Field>` + `SchemaProvider`.
- [**Catalogue de hooks**](./hooks-catalog.md) — l'ensemble des 55 hooks React.
- [**Cartes**](./maps.md) — carte MapLibre auto-hébergée, marqueurs, sélecteur de point et couche de couverture.

## Exports de sous-chemins {#subpath-exports}

Les sous-chemins publics sont des exports de paquet explicites dotés de déclarations JavaScript et TypeScript correspondantes. Par exemple, `./components/card`, `./components/table`, `./components/tabs`, `./components/chart` et `./components/map` sont disponibles. Un répertoire source ne crée pas à lui seul un chemin d'importation public ; il n'existe aucun export générique par joker pour les composants.

Les importations nommées depuis la racine ou `./components` écartent les modules de composants inutilisés. Importer `Card` ne retient ni l'éditeur, ni les cartes, ni les moteurs de graphiques. Choisissez un sous-chemin public lorsque cela clarifie la frontière de chargement différé (lazy loading) d'une route. Les éditeurs, cartes, documents de recherche et sélecteurs d'émojis doivent se charger avec les routes qui les utilisent.

Importez explicitement les entrées `styles.css` documentées pour les composants qui nécessitent du CSS ; ces styles conservent leurs effets de bord et survivent à l'optimisation de production, tandis que les déclarations `.d.ts` publiées suppriment les importations CSS internes à effet de bord et préservent l'augmentation de type des stores Immer de Zustand. L'enregistrement de la locale du calendrier reste attaché à son composant. La CI compile des consommateurs à partir de l'archive réelle du paquet et vérifie à la fois l'élimination des dépendances inutilisées et la préservation des dépendances de calendrier, de carte et de feuilles de style. Exécutez `pnpm check:packages` après le build du workspace (ou `pnpm -F @omnitron-dev/prism run test:dist` pour inspecter directement les points d'entrée compilés, les importations statiques et les budgets d'octets). Mesurez séparément les chunks finaux de l'application : la taille dépend des composants sélectionnés, des dépendances paires et des frontières de routes.


| Sous-chemin | Ce qu'il exporte |
| ------- | --------------- |
| `@omnitron-dev/prism` | Importations nommées sur toute l'API publique ; les modules inutilisés sont écartés |
| `@omnitron-dev/prism/ui` | Primitives MUI v9 sélectionnées (118 exports), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` et `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, palette, typographie, ombres, préréglages, utilitaires de couleur, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Surcharges partagées du thème de marque Omnitron (`omnitronTheme`), jetons et `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` et plus de 45 icônes sémantiques |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (accepte `muiLocale`), `<ProviderStack>`, combinateurs de fournisseurs (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), assistants ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` à sens LTR fixe, `<PrismThemeScript>`, `createPrismSsrThemeScope` et `usePrismContext` sans embarquer `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Importations nommées depuis le catalogue de composants (plus 38 sous-chemins par composant sous `/components/*` — voir [Catalogue de composants](./components.md#opt-in-component-imports) — et 5 sous-chemins `styles.css` à effet de bord pour `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` sans sélecteurs de date/heure ni bundles d'éditeur |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Carte MapLibre (chargée à la demande avec PMTiles au montage), marqueurs, couches (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) et recherche de lieux |
| `@omnitron-dev/prism/components/editor` | `<Editor>` avec blocs de code à coloration syntaxique, dans son propre chunk |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` avec blocs de code éditables bruts — omet les grammaires lowlight et le sélecteur de langage |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` en lecture seule et `registerTipTapNode` sans dépendances d'éditeur |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>`, moteur de rendu Markdown + HTML assaini sans grammaires de coloration syntaxique |
| `@omnitron-dev/prism/components/emoji` | Moteur de rendu de glyphes `<Emoji>` sans le catalogue de recherche du sélecteur d'émojis |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` seul — le jeu de données pèse ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` sans la barre d'outils complète de filtres ni le barrel d'icônes |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Pastille de statut autonome `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` neutre côté serveur (sans `"use client"`, sans React ni MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Utilitaires neutres côté serveur pour le formatage décimal et des montants de cryptomonnaies (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Assistants de formulaires guidés par schéma (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | L'ensemble des 55 hooks React |
| `@omnitron-dev/prism/state` | Fabrique de stores basée sur Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Fournisseur et contrôles de simulation de la vision |
| `@omnitron-dev/prism/netron` | RPC Netron unifié, types de lecture bornée (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, gardes d'authentification, interface de connexion (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transports de jetons et hooks |
| `@omnitron-dev/prism/http` | Assistants de requête HTTP neutres côté serveur (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Assistants CLI (utilisés par le binaire `prism`) |

Le tree-shaking fonctionne sur chaque sous-chemin — importez le périmètre le plus restreint dont votre bundler a besoin.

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

`<PrismProvider>` construit le thème lui-même — vous n'appelez pas `createPrismTheme()` pour le lui passer, et il n'existe aucune prop `theme` à laquelle le fournir. Il lit le store de paramètres (persisté, de sorte que les choix propres à l'utilisateur survivent à un rechargement), se rabat sur `defaultSettings` pour tout ce qui n'est pas défini, résout `mode: 'system'` selon la préférence du système d'exploitation et appelle `createPrismTheme()` avec le résultat. La console Omnitron fournit `mode`, `preset` et `direction` via cette interface de paramètres.

`defaultSettings` accepte `mode`, `preset`, `direction`, `primaryColor`, `contrast`, `fontSize`, `fontFamily` et `navLayout`. Pour des échappatoires au niveau MUI, utilisez `themeOverrides`, qui est fusionné dans le thème généré ; `config` transporte la configuration hors thème. `createPrismTheme()` est exporté pour construire un thème en dehors du fournisseur (une arborescence MUI autonome, un test de snapshot), et non pour le réinjecter dedans.

Au-delà du thème, le fournisseur configure le `CacheProvider` d'Emotion, le `ThemeProvider` de MUI, `PrismContext`, le `LocalizationProvider` de dayjs (`dateAdapterLocale`, `dateLocaleText`), les styles globaux des filtres de vision et `CssBaseline`. Il ne monte **pas** `<SnackbarProvider>` ni `<PrismIconProvider>` — montez explicitement `<SnackbarProvider>` lorsque vous appelez `useSnackbar()`, et `<PrismIconProvider>` lorsque vous surchargez la famille d'icônes sémantiques.

Pour les applications plus avancées, utilisez `<ProviderStack>` (ou `composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps` depuis `@omnitron-dev/prism/core`) afin d'empiler proprement plusieurs fournisseurs :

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

Prism fournit des fabriques de stores basées sur Zustand (avec Immer + DevTools + persistance localStorage optionnelle intégrés). Utilisez `createPrismStore` pour l'état général et `createPersistedStore` pour l'état persisté avec migration sensible aux versions :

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

Pour des préférences persistées avec migrations, passez une propriété `version` ainsi qu'un callback `migrate` via les options de persistance :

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

Lorsque vous incrémentez `version`, l'état persisté issu d'anciennes versions passe par `migrate` avant d'être adopté. (Voir également les assistants de paramètres versionnés dans `@omnitron-dev/prism/state`.)

## Accessibilité {#accessibility}

`@omnitron-dev/prism/accessibility` exporte la simulation de la vision via `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` et `getVisionModeStyles`. Consultez [Accessibilité](./accessibility.md) pour découvrir la surface réelle et un workflow de vérification au niveau applicatif.

## Intégration Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Liaisons d'authentification et d'interface utilisateur préconfigurées pour les applications qui communiquent avec un backend Titan via Netron :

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

Le point d'entrée `@omnitron-dev/prism/netron` réexporte également les composants d'interface utilisateur d'état de connexion et d'autorisation (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), les transports de jetons côté client (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), les middlewares d'erreurs d'authentification (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`), `useNetronSensitiveQuery` (avec `SensitiveQueryOptions`), ainsi que tous les hooks `@omnitron-dev/netron-react` — consultez [netron/react](../netron/react.md) pour la référence complète des hooks.

## CLI — binaire `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

La CLI utilise les modèles situés dans `templates/` (fournis avec le paquet) ainsi que le schéma de `registry.json` pour les métadonnées des composants disponibles.

## Bonnes pratiques {#best-practices}

- **Choisissez la couche la plus petite.** Un [`<DashboardBlock>`](./blocks.md) est plus rapide à mettre en place qu'une composition de 12 composants, mais vous contraint à son API de props. Passez à [`<DashboardLayout>`](./layouts.md) + composants lorsque vous avez besoin de flexibilité.
- **Un seul `<PrismProvider>` par application.** Plusieurs fournisseurs créent des contextes de thème conflictuels et dupliquent les règles `CssBaseline`.
- **Utilisez les points d'entrée déclarés.** Consultez l'[index de l'API](../../reference/api-index.mdx) ; les chemins arbitraires par composant ne sont pas publiés.
- **Utilisez des formulaires pilotés par schéma.** [`<Field>` + `SchemaProvider`](./forms.md) produit une UX cohérente sans aucun code répétitif par champ.
- **Affichez les erreurs de formulaire en ligne avec `<FormAlert>`** ; réservez les toasts (`<Snackbar>`) aux événements transitoires en arrière-plan.
- **Préférez `createPrismStore` / `createPersistedStore` à Zustand brut** pour tout état persistant — les assistants de paramètres versionnés gèrent les migrations.

### Guides complémentaires {#further-guides}

- [État et persistance](./state.md) — stores, hydratation et migrations.
- [Client HTTP](./http.md) — requêtes REST, annulation et intercepteurs.
- [CLI des composants](./cli.md) — copier et maintenir localement le code source des composants.
- [Index de l'API](../../reference/api-index.mdx) — chaque export public déclaré.

## Voir aussi {#see-also}

- [Catalogue des composants](./components.md) — plus de 50 widgets avec props et exemples
- [Blocs](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Mises en page](./layouts.md) — trois squelettes d'application
- [Thème](./theme.md) — palette, typographie, mode sombre
- [Formulaires](./forms.md) — modèles de formulaires basés sur des schémas
- [Catalogue des hooks](./hooks-catalog.md) — hooks React
- [netron-browser](../netron/browser.md) — le client RPC
- [netron-react](../netron/react.md) — hooks React pour RPC
- [Vue d'ensemble du frontend](../overview.md) — vue globale des trois paquets
