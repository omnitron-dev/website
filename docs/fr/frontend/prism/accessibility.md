---
id: "fr/frontend/prism/accessibility"
slug: "/fr/docs/frontend/prism/accessibility"
title: "Accessibilité"
description: "Simulation de la vision, interactions au clavier et composition accessible avec Prism."
locale: "fr"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "caa8a2526259d517"
---

# Accessibilité {#accessibility}

Le sous-chemin d'accessibilité de Prism exporte des outils de **simulation de la vision** :
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` et
`VISION_MODE_OPTIONS`. Les utilitaires généraux d'ARIA, de lien d'évitement, de focus et de navigation au clavier
se trouvent dans `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` et
`useOverlayFocusReturn`). L'accessibilité des composants dépend également des libellés,
de la sémantique et du comportement du focus fournis par l'application.

## Simuler la perception des couleurs {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

Les modes disponibles sont `normal`, `protanopia`, `deuteranopia`, `tritanopia` et
`achromatopsia`. Le hook expose également `toggle`, `reset` et `isFiltered`.
Le fournisseur installe des filtres SVG et applique le mode sélectionné globalement.
Utilisez-le dans un environnement de développement ou de prévisualisation doté d'un contrôle de réinitialisation visible.

| Option du fournisseur | Signification |
| --- | --- |
| `defaultMode` | Mode initial lorsqu'aucune préférence persistée n'a la priorité |
| `storageKey` | Clé de persistance ; la valeur par défaut est `prism-vision-mode` |
| `disablePersistence` | Démarre sans lire ni écrire la préférence stockée |
| `attributeName` | Attribut utilisé pour le filtre ; la valeur par défaut est `data-vision` |

La simulation aide à repérer les distinctions qui reposent sur la couleur. Elle ne mesure pas
les contrastes, n'établit pas de conformité et ne remplace pas les tests au clavier ni les tests avec des technologies
d'assistance.

## Composer des écrans accessibles {#compose-accessible-screens}

| Surface | Responsabilité de l'application |
| --- | --- |
| Actions par icône seule | Fournissez un nom accessible clair tel que `aria-label` ; utilisez [iconFocusRingProps](./theme.md#mixins) pour des anneaux de focus circulaires compacts autour des icônes |
| Champs de saisie | Associez les libellés et les descriptions ; reliez les erreurs de validation au champ |
| Boîtes de dialogue et tiroirs | Vérifiez le focus initial, le comportement de la touche Échap et la restauration du focus ; les `Drawer` temporaires associent automatiquement `aria-labelledby` au `title` visible, prennent en charge un `closeLabel` localisé, imposent un bouton de fermeture de `44 × 44` px et acceptent un tableau ordonné `fallbackFocusRef` via `useOverlayFocusReturn` (en vérifiant `visualViewport`, les conteneurs de défilement tronquants et les chevauchements d'éléments fixes) |
| Tableaux et comparaisons | Préservez les en-têtes ; exposez l'état de tri, localisez les cases à cocher d'`AdminDataTable` avec `selectionLabels`, passez `viewportRef` lorsqu'un tiroir de détail de ligne nécessite un repli de focus persistant entre les actualisations ou les états vides, fournissez des clés de ligne stables (`rowKey` ou `row.id`) afin qu'`AdminDataTable` conserve le focus clavier lors des mises à jour `refreshing` en arrière-plan (y compris à l'intérieur des lignes de détail développées dotées d'une clé) et des transitions de pagination (y compris vers des pages qui deviennent vides), appuyez-vous sur le défilement horizontal automatique des contrôles `:focus-visible` tronqués ainsi que sur le retour à la ligne des actions groupées à une taille de texte de 200 %, et utilisez [ComparisonScale](./components.md#table) pour les comparaisons numériques sur une plage partagée |
| Cibles interactives et contrôles désactivés | Les liens du fil d'Ariane imposent des cibles de `24 × 24` px ; les `Tabs` défilants utilisent des contours de focus internes (`outlineOffset: -4`) et annulent la restauration différée du focus à la fermeture si le focus se déplace ailleurs ; `ConfirmDialog` déplace le focus sur `[role="dialog"]` lorsque `busy` ou `disabled` désactive le bouton d'action ayant le focus afin que `Escape` reste dans la boîte de dialogue ; `FilterToolbar` expose `aria-pressed` sur les puces booléennes et des bornes `<fieldset>`/`<legend>` sur les plages numériques ; `DurationPicker` signale les saisies invalides via `onValidityChange` et `role="alert"` ; les actions indisponibles de la barre d'outils `Editor` sont réellement désactivées et ignorées dans l'ordre de tabulation ; définissez `interactive={false}` sur les étiquettes décoratives de [MapMarker](./maps.md#mapmarker) pour appliquer `inert` |
| Résultats asynchrones | Prévoyez des états de chargement, vide et d'échec ; annoncez les changements significatifs |
| Couleurs d'état | Incluez un texte ou une icône distinctive en plus de la couleur |
| Animations | Respectez les préférences de réduction des animations (`autoScroll` de `FormAlert` passe à `'instant'` et le `Drawer` temporaire utilise `transitionDuration={0}` lorsque `prefers-reduced-motion: reduce` est actif) |

Commencez par la sémantique du contrôle sous-jacent. Évitez de remplacer un
bouton par un `div` cliquable. Les moteurs de rendu personnalisés et les slots peuvent supprimer
la sémantique fournie par un composant par défaut ; testez donc la composition finale.

## Menus et popovers {#menus-and-popovers}

Avec `createPrismTheme` ou `PrismProvider`, les menus, les listes déroulantes Select et
les popovers libèrent les entrées du pointeur dès que `open` passe à `false`. Leur animation
de sortie peut se terminer dans le DOM, mais le clic suivant sur un contrôle voisin
fonctionne immédiatement. Les calques ouverts conservent le comportement de clic extérieur de MUI, la navigation
au clavier et la restauration du focus. La fermeture d'un menu à l'intérieur d'une boîte de dialogue laisse
la boîte de dialogue parente modale.

Laissez le déclencheur monté et attribuez-lui un nom accessible. Utilisez le comportement
natif d'Échap et de restauration du focus ; le désactiver pour compenser
une animation risque de bloquer les utilisateurs au clavier. `Select`, `TextField` (avec
`select`), `Field.Select`, le sélecteur d'unité de `DurationPicker` et les menus de pagination
des tableaux de Prism réinitialisent également le focus itinérant du menu sur l'option sélectionnée lors d'un enchaînement rapide Échap +
réouverture sans remonter le champ. Dans `AdminDataTable`, tout menu du nombre de lignes
par page ouvert via un portail est fermé
immédiatement si une lecture l'interrompt. Lorsqu'une interaction nécessite une
disparition visuelle immédiate, le composant MUI `Menu` exporté depuis `@omnitron-dev/prism/ui` accepte
`transitionDuration={{ exit: 0 }}` via son API publique standard.

Testez le premier clic après une sélection, la réouverture immédiate, Échap suivi
de Tab, ainsi que les menus à l'intérieur des boîtes de dialogue. Un test qui réessaie un clic bloqué jusqu'à
la fin d'une animation peut masquer la perte du premier clic.

## Boucle de vérification {#verification-loop}

Parcourez un écran représentatif en utilisant uniquement Tab, Maj+Tab, Entrée, Espace
et Échap. Vérifiez la visibilité du focus dans les deux thèmes, puis testez le zoom et une fenêtre
étroite. Exécutez la suite `pnpm -F @omnitron-dev/prism test:a11y` du dépôt
pour son application de test et ajoutez des vérifications pour vos propres écrans.
Consultez [Tests React](../../testing/react.md) pour des exemples au niveau des composants.
