---
id: "fr/frontend/prism/accessibility"
slug: "/fr/docs/frontend/prism/accessibility"
title: "Accessibilité"
description: "Simulation de la vision, interaction au clavier et composition accessible avec Prism."
locale: "fr"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# Accessibilité {#accessibility}

Le sous-chemin d'accessibilité de Prism exporte des outils de **simulation de la vision** :
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` et
`VISION_MODE_OPTIONS`. Les utilitaires généraux relatifs à ARIA, aux liens d'évitement,
au focus et au clavier se trouvent dans `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`,
`focusVisibleStyles`, `announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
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
Utilisez-le sur une surface de développement ou d'aperçu disposant d'un contrôle de
réinitialisation visible.

| Option du fournisseur | Signification |
| --- | --- |
| `defaultMode` | Mode initial lorsqu'aucune préférence persistée n'a priorité |
| `storageKey` | Clé de persistance ; `prism-vision-mode` par défaut |
| `disablePersistence` | Démarre sans lire ni écrire la préférence stockée |
| `attributeName` | Attribut utilisé pour le filtre ; `data-vision` par défaut |

La simulation aide à repérer les distinctions reposant sur la couleur. Elle ne mesure
pas le contraste, n'établit pas la conformité et ne remplace pas les tests au clavier
et avec les technologies d'assistance.

## Composer des écrans accessibles {#compose-accessible-screens}

| Surface | Responsabilité de l'application |
| --- | --- |
| Actions représentées uniquement par une icône | Fournissez un nom accessible clair tel que `aria-label` ; utilisez [`iconFocusRingProps`](./theme.md#mixins) pour des anneaux de focus circulaires compacts autour des icônes |
| Champs de saisie | Associez des libellés et des descriptions ; reliez les erreurs de validation au champ |
| Boîtes de dialogue et tiroirs | Vérifiez le focus initial, le comportement de la touche Échap et la restauration du focus ; les `Drawer` temporaires relient automatiquement `aria-labelledby` au `title` visible, prennent en charge un `closeLabel` localisé, imposent un bouton de fermeture de `44 × 44` px et acceptent un tableau ordonné `fallbackFocusRef` via `useOverlayFocusReturn` (en vérifiant `visualViewport`, les conteneurs de défilement tronquants et les chevauchements d'éléments fixes) |
| Tableaux et comparaisons | Préservez les en-têtes ; exposez l'état de tri, localisez les cases à cocher de `AdminDataTable` avec `selectionLabels`, passez `viewportRef` lorsqu'un tiroir de détail de ligne a besoin d'un repli de focus persistant entre les actualisations ou les états vides, fournissez des clés de ligne stables (`rowKey` ou `row.id`) afin que `AdminDataTable` préserve le focus clavier et les modifications de cellules non enregistrées lors des mises à jour `refreshing` en arrière-plan, du déploiement/tri des lignes (lignes sœurs plates `detail:`), des contrôles d'en-tête désactivés, de la disparition des actions groupées et des transitions de pagination (y compris les pages qui deviennent vides), appuyez-vous sur le défilement horizontal automatique des contrôles `:focus-visible` tronqués et sur `scrollMarginBlock` lors du passage à la ligne des actions groupées à 200 % de taille de texte, et utilisez [`ComparisonScale`](./components.md#table) pour les comparaisons numériques sur une plage partagée |
| Cibles interactives et contrôles désactivés | Les liens de fil d'Ariane imposent des cibles de `24 × 24` px ; les `Tabs` défilants utilisent des contours de focus intérieurs (`outlineOffset: -4`) et annulent la restauration différée du focus à la fermeture si le focus se déplace ailleurs ; `ConfirmDialog` déplace le focus sur `[role="dialog"]` lorsque `busy` ou `disabled` désactive le bouton d'action focalisé afin que `Escape` reste à l'intérieur de la boîte de dialogue ; `FilterToolbar` expose `aria-pressed` sur les puces booléennes et des bornes `<fieldset>`/`<legend>` sur les plages numériques ; `DurationPicker` passe à la ligne les longs libellés d'unités traduits à fort niveau de zoom et signale les saisies invalides via `onValidityChange` et `role="alert"` ; `CountrySelect` annonce chaque pays une seule fois tout en maintenant les drapeaux décoratifs hors de l'arbre d'accessibilité et `FlagIcon` autonome conserve `role="img"` + `aria-label` en cas d'erreur de chargement de l'image ; les actions indisponibles de la barre d'outils `Editor` sont réellement désactivées et ignorées dans l'ordre de tabulation ; définissez `interactive={false}` sur les libellés [`MapMarker`](./maps.md#mapmarker) décoratifs pour appliquer `inert` |
| Résultats asynchrones | Prévoyez des états de chargement, vides et d'échec ; annoncez les changements significatifs |
| Couleurs d'état | Incluez un texte ou une forme d'icône en plus de la couleur |
| Animations et mouvements | Respectez les préférences de réduction des animations (`autoScroll` de `FormAlert` passe à `'instant'` et le `Drawer` temporaire utilise `transitionDuration={0}` lorsque `prefers-reduced-motion: reduce` est actif) |

Commencez par la sémantique du contrôle sous-jacent. Évitez de remplacer un bouton
par un `div` cliquable. Les moteurs de rendu personnalisés et les slots peuvent
supprimer la sémantique fournie par un composant par défaut : testez donc la
composition finale.

## Menus et popovers {#menus-and-popovers}

Sous `createPrismTheme` ou `PrismProvider`, les menus, les listes déroulantes `Select`
et les popovers libèrent les entrées du pointeur lorsque `open` devient `false`. Leur
animation de sortie peut se terminer dans le DOM, mais le clic suivant sur un contrôle
voisin fonctionne immédiatement. Les superpositions ouvertes conservent le comportement
de clic extérieur, la navigation au clavier et la restauration du focus de MUI. La
fermeture d'un menu à l'intérieur d'une boîte de dialogue maintient le caractère modal de
la boîte de dialogue parente.

Gardez le déclencheur monté et donnez-lui un nom accessible. Utilisez le comportement
natif d'Échap et de restauration du focus ; le désactiver pour compenser une animation
peut piéger les utilisateurs au clavier. Les composants `Select`, `TextField` (avec
`select`), `Field.Select`, le sélecteur d'unités de `DurationPicker` et les menus de
pagination de tableau de Prism réinitialisent également le focus itinérant du menu sur
l'option sélectionnée lors d'un appui rapide sur Échap suivi d'une réouverture, sans
remonter le champ. Dans `AdminDataTable`, tout menu ouvert du nombre de lignes par page
rendu dans un portail est fermé immédiatement si une lecture l'interrompt. Lorsqu'une
interaction nécessite une disparition visuelle immédiate, le composant `Menu` de MUI
exporté depuis `@omnitron-dev/prism/ui` accepte `transitionDuration={{ exit: 0 }}` via
son API publique habituelle.

Testez le premier clic après la sélection, la réouverture immédiate, Échap suivi de
Tab, ainsi que les menus à l'intérieur des boîtes de dialogue. Un test qui réessaie un
clic bloqué jusqu'à la fin d'une animation peut masquer un premier clic perdu.

## Boucle de vérification {#verification-loop}

Parcourez un écran représentatif en utilisant uniquement Tab, Maj+Tab, Entrée, Espace
et Échap. Vérifiez la visibilité du focus dans les deux thèmes, puis testez le zoom et
une fenêtre étroite. Exécutez la suite `pnpm -F @omnitron-dev/prism test:a11y` du dépôt
pour son application de test et ajoutez des vérifications pour vos propres écrans.
Consultez [Tests React](../../testing/react.md) pour des exemples au niveau des composants.
