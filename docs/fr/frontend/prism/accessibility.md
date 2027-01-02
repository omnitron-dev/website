---
id: "fr/frontend/prism/accessibility"
slug: "/fr/docs/frontend/prism/accessibility"
title: "Accessibilité"
description: "Simulation de la vision, interaction au clavier et composition accessible avec Prism."
locale: "fr"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# Accessibilité {#accessibility}

Le sous-chemin d'accessibilité de Prism exporte des outils de **simulation de la vision** :
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` et
`VISION_MODE_OPTIONS`. Les utilitaires généraux pour ARIA, les liens d'évitement,
le focus et le clavier résident dans `@omnitron-dev/prism/core` (`SkipLink`,
`srOnly`, `focusVisibleStyles`, `announceToScreenReader`, `ARIA_LABELS`,
`generateAriaId`, `combineAriaDescribedBy`, `getAriaExpanded`,
`handleListKeyDown` et `useOverlayFocusReturn`). L'accessibilité des composants
dépend également des libellés, de la sémantique et du comportement du focus
fournis par l'application.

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

Les modes disponibles sont `normal`, `protanopia`, `deuteranopia`, `tritanopia`
et `achromatopsia`. Le hook expose également `toggle`, `reset` et `isFiltered`.
Le fournisseur installe des filtres SVG et applique globalement le mode
sélectionné. Utilisez-le dans un environnement de développement ou de
prévisualisation doté d'un contrôle de réinitialisation visible.

| Option du fournisseur | Signification |
| --- | --- |
| `defaultMode` | Mode initial lorsqu'aucune préférence persistée ne prévaut |
| `storageKey` | Clé de persistance ; `prism-vision-mode` par défaut |
| `disablePersistence` | Démarre sans lire ni écrire la préférence stockée |
| `attributeName` | Attribut utilisé pour le filtre ; `data-vision` par défaut |

La simulation aide à repérer les distinctions reposant uniquement sur la couleur.
Elle ne mesure pas le contraste, n'établit pas de conformité et ne remplace pas
les tests au clavier ni avec les technologies d'assistance.

## Composer des écrans accessibles {#compose-accessible-screens}

| Surface | Responsabilité de l'application |
| --- | --- |
| Actions par icône seule | Fournissez un nom accessible explicite tel que `aria-label` ; utilisez [`iconFocusRingProps`](./theme.md#mixins) pour des anneaux de focus circulaires compacts autour des icônes |
| Champs de saisie | Associez les libellés et les descriptions ; reliez les erreurs de validation au champ |
| Boîtes de dialogue et tiroirs | Vérifiez le focus initial, le comportement de la touche Échap et la restauration du focus |
| Tableaux et comparaisons | Préservez les en-têtes ; exposez l'état de tri, localisez les cases à cocher d'`AdminDataTable` avec `selectionLabels`, fournissez des clés de ligne stables (`rowKey` ou `row.id`) afin qu'`AdminDataTable` puisse mettre en réserve et restaurer le focus clavier lors des mises à jour `refreshing` en arrière-plan (y compris à l'intérieur de lignes de détail dépliées dotées d'une clé) et lors des transitions de pagination au clavier (y compris pour les pages qui deviennent vides), et utilisez [`ComparisonScale`](./components.md#table) pour les comparaisons numériques à plage partagée |
| Cibles interactives et contrôles désactivés | Les liens du fil d'Ariane imposent des cibles de `24 × 24` px ; les composants `Tabs` défilants utilisent des contours de focus intérieurs (`outlineOffset: -4`) afin que les anneaux de focus ne soient pas rognés aux deux bords de la zone de défilement ; `ConfirmDialog` déplace le focus sur `[role="dialog"]` lorsque l'état occupé désactive un bouton d'action afin que `Escape` reste dans la boîte de dialogue ; les actions indisponibles de la barre d'outils `Editor` sont réellement désactivées et ignorées dans l'ordre de tabulation ; définissez `interactive={false}` sur les libellés décoratifs [`MapMarker`](./maps.md#mapmarker) pour appliquer `inert` |
| Résultats asynchrones | Prévoyez les états de chargement, vide et d'échec ; annoncez les changements significatifs |
| Couleurs d'état | Ajoutez un texte ou une forme d'icône en plus de la couleur |
| Mouvement | Respectez les préférences de réduction des animations |

Commencez par la sémantique du contrôle sous-jacent. Évitez de remplacer un
bouton par un `div` cliquable. Les moteurs de rendu personnalisés et les
emplacements peuvent supprimer la sémantique fournie par un composant par
défaut : testez donc la composition finale.

## Menus et fenêtres contextuelles {#menus-and-popovers}

Avec `createPrismTheme` ou `PrismProvider`, les menus, les listes déroulantes
Select et les fenêtres contextuelles libèrent les entrées de pointeur dès que
`open` passe à `false`. Leur animation de sortie peut se terminer dans le DOM,
mais le clic suivant sur un contrôle voisin fonctionne immédiatement. Les
superpositions ouvertes conservent le comportement de clic extérieur de MUI, la
navigation au clavier et la restauration du focus. La fermeture d'un menu à
l'intérieur d'une boîte de dialogue laisse la boîte de dialogue parente modale.

Gardez le déclencheur monté et donnez-lui un nom accessible. Utilisez le
comportement natif de la touche Échap et de restauration du focus ; le
désactiver pour compenser une animation risque de bloquer les utilisateurs au
clavier. Les composants `Select`, `TextField` (avec `select`), `Field.Select`
de Prism ainsi que les menus de pagination des tableaux réinitialisent également
le focus itinérant du menu sur l'option sélectionnée lors d'une fermeture par
Échap suivie d'une réouverture rapide, sans démonter le champ. Dans
`AdminDataTable`, tout menu du nombre de lignes par page ouvert via un portail
est immédiatement fermé si une lecture l'interrompt. Lorsqu'une interaction
nécessite une disparition visuelle immédiate, le composant `Menu` de MUI exporté
depuis `@omnitron-dev/prism/ui` accepte `transitionDuration={{ exit: 0 }}` via
son API publique standard.

Testez le premier clic après une sélection, la réouverture immédiate, la touche
Échap suivie de Tab, ainsi que les menus à l'intérieur des boîtes de dialogue.
Un test qui réessaie un clic bloqué jusqu'à la fin d'une animation peut masquer
la perte du premier clic.

## Boucle de vérification {#verification-loop}

Parcourez un écran représentatif en utilisant uniquement Tab, Maj+Tab, Entrée,
Espace et Échap. Vérifiez la visibilité du focus dans les deux thèmes, puis
testez le zoom et une fenêtre d'affichage étroite. Exécutez la suite
`pnpm -F @omnitron-dev/prism test:a11y` du dépôt pour son application de test et
ajoutez des vérifications pour vos propres écrans. Consultez
[Tests React](../../testing/react.md) pour des exemples au niveau des composants.
