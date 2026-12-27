---
sidebar_position: 7
id: "fr/frontend/prism/theme"
slug: "/fr/docs/frontend/prism/theme"
title: "Thème"
description: "Palette, typographie, ombres, mode sombre, préréglages."
locale: "fr"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# Thème {#theme}

Le thème de Prism repose sur le thème de MUI v9 enrichi d'extensions (ombres personnalisées, jetons de densité, préréglages de marque, surcharge de la couleur primaire à l'exécution). La fabrique est `createPrismTheme` : elle construit un thème MUI complet à partir d'un petit ensemble d'options de haut niveau.

```tsx
import { createPrismTheme } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({
  preset:       'luxury',   // brand palette (see Presets below)
  mode:         'dark',     // 'light' | 'dark' | 'system'
  primaryColor: '#7c4dff',  // runtime primary override (hex)
  borderRadius: 8,          // base radius in px (not `shape`)
  density:      'standard', // 'compact' | 'standard' | 'comfortable'
});
```

> La plupart des applications n'appellent jamais `createPrismTheme` directement : `<PrismProvider>`
> construit le thème pour vous à partir du store de paramètres. Utilisez la fabrique
> lorsque vous avez besoin d'un thème en dehors de React (SSR, Storybook, tests).

## Palette {#palette}

`createPrismTheme` n'accepte pas d'objet `palette` MUI brut. À la place, vous choisissez un `preset` et (facultativement) une `primaryColor`, et Prism construit pour vous la palette complète — incluant les schémas de couleurs clair/sombre et les variantes de canal. L'objet `theme.palette` résultant est une palette MUI standard :

```typescript
theme.palette = {
  mode: 'light' | 'dark',
  primary:   { main, light, dark, contrastText },
  secondary: { main, light, dark, contrastText },
  error / warning / info / success: { main, light, dark, contrastText },
  text:       { primary, secondary, disabled },
  background: { default, paper, neutral },   // 'neutral' for subtle section bg
  action:     { active, hover, selected, disabled, disabledBackground, focus },
  divider,
}
```

Pour définir la couleur de marque, passez `primaryColor: '#7c4dff'` : Prism déduit les nuances claires/sombres et le texte de contraste. Pour une personnalisation plus poussée, transmettez des options MUI brutes via l'option `overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Jetons de couleur sémantiques {#semantic-colour-tokens}

Évitez les codes hexadécimaux dans le code applicatif : utilisez les jetons du thème :

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Cela garantit le bon fonctionnement automatique du mode sombre et vous permet de changer l'habillage visuel sans toucher au code des composants.

### Surfaces d'état lisibles {#readable-status-surfaces}

Les alertes standard et douces, les puces douces (`Chip`) et les étiquettes douces partagent une même politique de contraste. Prism compare les tons de couleur sémantiques à leur remplissage translucide composé sur `background.paper`, en sélectionnant un ton offrant un contraste d'au moins 4,5:1 lorsqu'il est disponible. Il préserve le jeton de couleur et émet les règles des deux schémas, afin que les préfixes de variables CSS personnalisés et le basculement clair/sombre en direct continuent de fonctionner. Cela couvre également les composants MUI `Alert` et `Chip` utilisés directement sous `PrismProvider` ou `createPrismTheme`.

Les palettes personnalisées peuvent utiliser soit les rôles tonaux MUI ordinaires, soit l'échelle sombre inversée de Prism. Lorsqu'aucun des tons fournis n'est lisible, ou qu'une couleur ne peut être résolue que par le navigateur, Prism utilise `text.primary`. Les étiquettes inversées utilisent la surface blanche du thème et un texte gris de repli. Les couleurs résolues par le navigateur, les arrière-plans parents personnalisés et les surcharges `sx` de l'application nécessitent tout de même des vérifications de contraste dans l'interface finale ; le calcul suppose un `background.paper` opaque sous le remplissage translucide.

La prop `color` d'une alerte surcharge son apparence ; `severity` continue de définir sa signification et son icône. Par exemple, `<Alert severity="warning" color="error">` utilise la palette d'erreur avec l'icône d'avertissement. Utilisez du texte en plus de la couleur pour expliquer l'état.

## Typographie {#typography}

```typescript
typography: {
  fontFamily:     '"Inter", "Roboto", sans-serif',
  fontSize:       14,            // base px
  htmlFontSize:   16,            // for rem conversion
  fontWeightLight:     300,
  fontWeightRegular:   400,
  fontWeightMedium:    500,
  fontWeightBold:      700,

  h1: { fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.2 },
  h2: { fontSize: '2rem',   fontWeight: 700, lineHeight: 1.25 },
  // … h3, h4, h5, h6
  subtitle1: { fontSize: '1rem',     fontWeight: 600, lineHeight: 1.5 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.5 },
  body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.5 },
  body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.4 },
  overline:  { fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' },
  button:    { fontWeight: 600, textTransform: 'none' },     // Prism default: no SHOUTY buttons
}
```

Appliquez via `<Typography>` ou `sx` :

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Espacement {#spacing}

`spacing: 8` signifie `theme.spacing(N) === 8 × N` pixels. Le raccourci `sx` interprète les nombres en unités d'espacement :

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convention : utilisez l'unité d'espacement (`p: 2`) plutôt que des valeurs en pixels (`p: '16px'`), afin de garder un rythme cohérent et ajustable.

## Formes et ombres {#shape--shadows}

Définissez le rayon de base via l'option `borderRadius` (un nombre en px) : `createPrismTheme({ borderRadius: 8 })`. Il apparaît sous `theme.shape.borderRadius` dans le thème MUI généré. Les ombres sont générées automatiquement :

```typescript
shadows: [
  'none',
  '0 1px 2px rgba(0,0,0,0.05)',
  '0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.06)',
  // … 24 steps
]

customShadows: {
  z1:   '...',     // softer cards
  z4:   '...',     // floating panels
  z8:   '...',     // modals
  z16:  '...',     // popovers
  primary:   '...', // primary-tinted shadow
  secondary: '...',
  error: '...',
  warning: '...',
  info: '...',
  success: '...',
}
```

Utilisez `<Paper elevation={N}>` pour `shadows`, et `boxShadow: 'customShadows.z4'` via `sx` pour les variantes personnalisées.

## Mode sombre {#dark-mode}

Prism compile les deux schémas de couleurs MUI. Un composant utilise des variables CSS pour les couleurs et `theme.applyStyles('dark', styles)` pour les règles propres à un schéma ; il ne doit pas choisir ses styles rendus à l'aide de `theme.palette.mode`.

`PrismProvider` prend en charge trois modèles explicites de gestion du mode :

| Propriétaire | Configuration du fournisseur | Mise à jour de la préférence |
| --- | --- | --- |
| Paramètres de l'application | Aucune prop de mode | `usePrismContext().setMode()` ou le store de paramètres |
| Composant parent | `mode` et `onModeChange` | Le parent met à jour la prop contrôlée |
| Préférence du site web | `modeStorageKey` et `defaultMode` facultatif | `usePrismContext().setMode()` ; MUI natif la persiste et la synchronise |

Ne combinez pas `mode` avec `modeStorageKey`. Une sélection contrôlée n'écrit jamais dans le store global des paramètres Prism. La préférence vaut `light`, `dark` ou `system` ; `theme.palette.mode` correspond à la palette résolue. `toggleMode()` choisit la palette résolue opposée, tandis que `setMode('system')` restaure le suivi du système d'exploitation.

```tsx
import { PrismProvider, usePrismContext } from '@omnitron-dev/prism/core';
import { IconButton } from '@omnitron-dev/prism/ui';
import { ThemeModeIcon } from '@omnitron-dev/prism/icons';

function ModeToggle() {
  const { settings, toggleMode } = usePrismContext();
  return (
    <IconButton aria-label="Switch colour theme" onClick={toggleMode}>
      <ThemeModeIcon mode={settings.mode} />
    </IconButton>
  );
}

export function App() {
  return <PrismProvider><ModeToggle /></PrismProvider>;
}
```

### Prévisualiser un changement avant de l'enregistrer {#preview-before-saving}

Prism 0.4.13 ajoute une prop `appearance` à `PrismProvider`. Utilisez-la pour un formulaire dans lequel un utilisateur souhaite prévisualiser un changement de couleur, de contraste, de préréglage ou de taille de police avant de choisir **Save**. Conservez le brouillon dans le formulaire. Ne transmettez que les champs en cours de prévisualisation, et passez `mode` séparément lors de la prévisualisation du mode clair ou sombre. **Cancel** efface le brouillon et restaure l'apparence enregistrée. Le rechargement de la page supprime également le brouillon.

Pour enregistrer une préférence distante, attendez que le serveur accepte le brouillon, puis appliquez les valeurs confirmées avec `useSettingsStore.getState().updateSettings(values)`. Si l'enregistrement échoue, conservez le brouillon disponible pour une nouvelle tentative. Les props contrôlées `mode` et `appearance` sont toutes deux disponibles dans le paquet Prism 0.4.13 publié. [Implémentation du fournisseur](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### Prévention du flash de mauvais thème (SSR) {#flash-of-wrong-theme-prevention-ssr}

Le paquet Prism 0.4.12 publié inclut à la fois `PrismThemeScript` et `modeStorageKey`.

Utilisez la même configuration de fournisseur dans la mise en page serveur et dans l'arborescence client. Effectuez le rendu de `PrismThemeScript` avant le contenu visible. Il utilise `InitColorSchemeScript` de MUI ainsi que le sélecteur réel du fournisseur ; n'ajoutez pas d'amorçage de site distinct, d'écouteur de stockage ni de palette CSS séparée.

```tsx
import { PrismProvider, PrismThemeScript } from '@omnitron-dev/prism/core';
import type { ReactNode } from 'react';

export function SiteTheme({ children }: { children: ReactNode }) {
  return (
    <PrismProvider modeStorageKey="site-theme" defaultMode="system">
      <PrismThemeScript modeStorageKey="site-theme" defaultMode="system" />
      {children}
    </PrismProvider>
  );
}
```

Les deux palettes sont présentes dans le HTML statique. Le petit script initial sélectionne la préférence enregistrée avant le chargement de React. Une valeur par défaut explicite `system` émet également un repli média CSS pour un lecteur sans JavaScript ou sans accès au stockage. Les préférences explicites clair/sombre et les modes forcés ont la priorité. Le script accepte un `nonce` CSP ; lorsqu'il est rendu en dehors d'un fournisseur, passez l'`attribute` correspondant.

Dans un moteur de rendu avec collecte de styles tel que Lumen, Prism fournit également une règle de canevas de faible priorité pour le sélecteur de classe ou d'attribut de données standard. Avec un arrière-plan de palette littéral, le navigateur peut peindre le mode enregistré avant l'arrivée du CSS externe. Un arrière-plan exprimé sous forme de variable CSS a toujours besoin de sa définition. Autorisez le même nonce dans les politiques de script et de style. Les styles propres du site ont la priorité.

Pour vérifier le premier affichage, choisissez Sombre sur un système utilisant Clair, retardez le CSS externe et rechargez. Inspectez l'arrière-plan du document avant l'exécution du premier module client. Répétez avec les préférences inversées et avec System sélectionné.

Pour une palette applicative, passez `themeOverrides={({ mode }) => ({ palette: ... })}`. La fabrique évalue ce rappel pour **les deux** modes concrets, jamais `system`. Gardez la typographie commune et les définitions de composants indépendantes du mode de ce rappel. Les styles des composants utilisent `theme.vars` et `theme.applyStyles()` afin que leur balisage initial serveur et client reste stable.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Préréglages {#presets}

Des palettes pré-ajustées pour des esthétiques courantes. Sélectionnez-en une par son nom via l'option `preset` :

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Préréglages disponibles (`PRESET_NAMES`) : `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Chaque préréglage fournit des palettes claire et sombre appariées. Son identité visuelle ne remplace pas le mode sélectionné. Choisissez un préréglage, puis superposez `primaryColor`, `borderRadius` et `density`.

## Densité {#density}

Trois densités ajustent l'espacement, la typographie et la taille des contrôles :

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Les tableaux, listes, formulaires et boîtes de dialogue s'adaptent automatiquement. Pratique pour les interfaces d'administration riches en informations.

## Mixins {#mixins}

Des utilitaires de style réutilisables (la plupart sont des fonctions retournant un `CSSObject` à décomposer dans `sx`) :

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Mixins intégrés (clés de l'objet `mixins`) :

| Mixin | Effet |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Remplissage de texte en dégradé |
| `bgGradient({ direction, colors, ... })` | Arrière-plan en dégradé linéaire |
| `bgBlur({ blur, color })` | Flou d'arrière-plan |
| `borderGradient({ color, borderWidth, borderRadius })` | Bordure en dégradé |
| `maxLine({ lines, lineHeight })` | Troncature multi-ligne avec points de suspension |
| `scrollbarStyles(theme, { autoHide: true })` | Barre de défilement native thématisée ; révélée au survol/focus sur les pointeurs précis |
| `hideScrollX` / `hideScrollY` | Conteneurs à barre de défilement masquée (objets) |

(Des utilitaires autonomes de barre de défilement et d'ellipse sont également exportés nommément : `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Surcharges de thème des composants {#components-theme-overrides}

Transmettez des surcharges brutes de composants MUI via l'option `overrides` :

```typescript
createPrismTheme({
  overrides: {
    components: {
      MuiButton: {
        defaultProps:  { variant: 'contained', size: 'medium' },
        styleOverrides: {
          root: { borderRadius: 8, textTransform: 'none' },
        },
      },
      MuiTextField: {
        defaultProps: { variant: 'outlined', size: 'small' },
      },
    },
  },
});
```

Utile pour imposer des conventions à l'échelle du projet (par exemple : « tous les boutons sont de style contained, sans majuscules »).

## Exportation des variables CSS {#css-variables-export}

Pour les composants et le CSS autour d'un fournisseur Prism, utilisez les variables émises par MUI, telles que `var(--prism-palette-primary-main)`. Elles suivent le schéma de couleurs actif et le préfixe configuré sans recourir à un autre générateur de thème.

`generateCssVariables(theme, config)` projette une palette résolue unique dans un dictionnaire de variables distinct pour les consommateurs non-MUI :

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Le résultat est un objet, pas une chaîne de feuille de style. Dans un navigateur, cette API installe également la projection dans le document. Elle ne fournit pas de schémas SSR appariés et ne remplace pas `PrismThemeScript` ; ne l'exécutez pas comme un second gestionnaire de mode à côté du fournisseur.

## Anti-modèles {#anti-patterns}

- **Couleurs hexadécimales codées en dur dans les composants.** Utilisez `theme.palette.X` / `sx={{ color: 'primary.main' }}` pour que le mode sombre et les changements de thème fonctionnent.
- **Des `px` partout.** Utilisez les unités d'espacement ; et des `rem` relatifs pour la typographie.
- **Plusieurs `<ThemeProvider>` dans l'arborescence.** Héritage confus, hôtes de snackbar dupliqués.
- **`styled()` par composant pour des couleurs ponctuelles.** Préférez `sx` pour les cas ponctuels et `styled()` pour les motifs récurrents.
- **Gestionnaires de mode concurrents.** Choisissez le store de paramètres, un parent contrôlé ou la persistance native du site web ; n'ajoutez pas d'écouteurs de stockage ou de média par site.
- **Sélecteurs de frères `:not(:first-of-type)` / `:nth-of-type` dans `styleOverrides`.** MUI v9 a abandonné l'ancien modèle `of-type` au profit de classes de position explicites (`firstButton` / `middleButton` / `lastButton` sur `ToggleButtonGroup`, et des marqueurs similaires sur les autres composants groupés). La forme `of-type` échoue silencieusement dès que les consommateurs ajoutent des éléments enveloppants ou des fragments ; les sélecteurs de position d'enfant (`:first-child` / `:last-child` / `:nth-child`) constituent le remplacement générique lorsqu'aucune classe de position n'existe.
- **Enveloppes `forwardRef` dans le code des composants.** React 19 transmet automatiquement `ref` via les props : déclarez `ref?: Ref<HTMLElement>` dans l'interface des props et utilisez-la directement. Plus besoin de `forwardRef` ni de `displayName`.

## Familles d'icônes d'application {#application-icon-families}

`PrismIconProvider` de `@omnitron-dev/prism/icons` fournit un jeu d'icônes sémantiques aux mises en page, éditeurs, graphes et emplacements MUI, y compris les portails. Sa prop `icons` accepte un `PrismIconSet` partiel ; les emplacements manquants conservent l'icône du parent ou l'icône intégrée. Utilisez `Record<PrismIconName, PrismIconComponent>` pour garantir à la compilation la couverture de chaque emplacement, et `prismIconNames` pour les énumérer. Les composants fournis acceptent `SvgIconProps`, transmettent la réf SVG et préservent la sémantique d'accessibilité de MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

L'application fournit ses illustrations et en détient les licences. Le fournisseur ne télécharge pas d'icônes et ne remplace pas le DOM rendu. Les emplacements MUI au niveau des composants et les props d'icône explicites ont la priorité ; les fournisseurs imbriqués héritent du jeu externe.

## Voir aussi {#see-also}

- [Catalogue des composants](./components.md) — composants thématisés via ces jetons
- [Mises en page](./layouts.md) — `<DashboardLayout>` lit la densité
- [Catalogue des hooks](./hooks-catalog.md) — `useSettingsStore`, hooks sensibles au thème
- [Documentation de thématisation MUI v9](https://mui.com/material-ui/customization/theming/) — fondation sous-jacente
