---
id: "fr/frontend/prism/accessibility"
slug: "/fr/docs/frontend/prism/accessibility"
title: "Accessibilité"
description: "Simulation de la vision, interaction au clavier et composition accessible avec Prism."
locale: "fr"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1aff8a8989a7b0ee"
---

# Accessibilité {#accessibility}

Le sous-chemin d'accessibilité de Prism exporte des outils de **simulation de la vision** :
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` et
`VISION_MODE_OPTIONS`. Les utilitaires généraux pour ARIA, les liens d'évitement,
le focus et la navigation au clavier résident dans `@omnitron-dev/prism/core`
(`SkipLink`, `srOnly`, `focusVisibleStyles`, `announceToScreenReader`,
`ARIA_LABELS`, `generateAriaId`, `combineAriaDescribedBy`, `getAriaExpanded`,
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
sélectionné. Utilisez-le dans une interface de développement ou de
prévisualisation dotée d'un contrôle de réinitialisation visible.

| Option du fournisseur | Signification |
| --- | --- |
| `defaultMode` | Mode initial lorsqu'aucune préférence enregistrée ne prévaut |
| `storageKey` | Clé de persistance ; vaut `prism-vision-mode` par défaut |
| `disablePersistence` | Démarre sans lire ni écrire la préférence stockée |
| `attributeName` | Attribut utilisé pour le filtre ; vaut `data-vision` par défaut |

La simulation aide à repérer les distinctions qui reposent uniquement sur la
couleur. Elle ne mesure pas le contraste, n'établit pas de conformité et ne
remplace pas les tests au clavier ni avec des technologies d'assistance.

## Composer des écrans accessibles {#compose-accessible-screens}

| Surface | Responsabilité de l'application |
| --- | --- |
| Actions par icône seule | Fournir un nom accessible explicite, tel que `aria-label` |
| Champs de saisie | Associer les libellés et les descriptions ; relier les erreurs de validation au champ |
| Boîtes de dialogue et tiroirs | Vérifier le focus initial, le comportement de la touche Échap et la restauration du focus |
| Tableaux | Préserver les en-têtes ; exposer l'état de tri et libeller les actions sur les lignes |
| Résultats asynchrones | Fournir des états de chargement, vide et d'échec ; annoncer les changements significatifs |
| Couleurs d'état | Inclure du texte ou une icône de forme distincte en plus de la couleur |
| Animations | Respecter les préférences de réduction des animations |

Partez toujours de la sémantique du contrôle sous-jacent. Évitez de remplacer
un bouton par un `div` cliquable. Les moteurs de rendu personnalisés et les slots
peuvent supprimer la sémantique fournie par un composant par défaut ; testez donc
la composition finale.

## Menus et fenêtres contextuelles {#menus-and-popovers}

Avec `createPrismTheme` ou `PrismProvider`, les menus, les listes déroulantes
Select et les fenêtres contextuelles libèrent les événements de pointeur dès que
`open` passe à `false`. Leur animation de sortie peut se terminer dans le DOM,
mais le clic suivant sur un contrôle voisin fonctionne immédiatement. Les
superpositions ouvertes conservent le comportement de clic extérieur de MUI, la
navigation au clavier et la restauration du focus. La fermeture d'un menu à
l'intérieur d'une boîte de dialogue maintient le caractère modal de la boîte
de dialogue parente.

Conservez le déclencheur monté et attribuez-lui un nom accessible. Utilisez le
comportement natif de la touche Échap et de restauration du focus ; le
désactiver pour compenser une animation risque de bloquer les utilisateurs
naviguant au clavier. Lorsqu'une interaction exige un retrait visuel immédiat,
le composant MUI `Menu` exporté depuis `@omnitron-dev/prism/ui` accepte
`transitionDuration={{ exit: 0 }}` via son API publique standard.

Testez le premier clic après une sélection, la réouverture immédiate, la touche
Échap suivie de Tab, ainsi que les menus à l'intérieur des boîtes de dialogue.
Un test qui réessaie un clic bloqué jusqu'à la fin d'une animation peut masquer
un premier clic perdu.

## Boucle de vérification {#verification-loop}

Parcourez un écran représentatif en utilisant uniquement les touches Tab,
Maj+Tab, Entrée, Espace et Échap. Vérifiez la visibilité du focus dans les deux
thèmes, puis testez le zoom et une fenêtre d'affichage étroite. Exécutez la
suite `pnpm -F @omnitron-dev/prism test:a11y` du dépôt pour son application de
test et ajoutez des vérifications pour vos propres écrans. Consultez
[Tests React](../../testing/react.md) pour des exemples au niveau des
composants.
