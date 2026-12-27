---
id: "fr/frontend/prism/accessibility"
slug: "/fr/docs/frontend/prism/accessibility"
title: "Accessibilité"
description: "Simulation de la vision, interaction au clavier et composition accessible avec Prism."
locale: "fr"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "7ea2510cdfa788ee"
---

# Accessibilité {#accessibility}

Le sous-chemin d'accessibilité de Prism exporte des outils de **simulation de la vision** :
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` et
`VISION_MODE_OPTIONS`. Il n'exporte pas de bibliothèque utilitaire ARIA généraliste.
L'accessibilité des composants dépend également des libellés, de la sémantique et du
comportement de focus fournis par l'application.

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
Le fournisseur installe des filtres SVG et applique globalement le mode sélectionné.
Utilisez-le dans une surface de développement ou de prévisualisation avec un contrôle de réinitialisation visible.

| Option du fournisseur | Signification |
| --- | --- |
| `defaultMode` | Mode initial lorsqu'aucune préférence persistée ne prévaut |
| `storageKey` | Clé de persistance ; `prism-vision-mode` par défaut |
| `disablePersistence` | Démarre sans lire ni écrire la préférence enregistrée |
| `attributeName` | Attribut utilisé pour le filtre ; `data-vision` par défaut |

La simulation aide à repérer les distinctions reposant sur la couleur. Elle ne mesure pas
le contraste, n'établit pas de conformité et ne remplace pas les tests au clavier ni avec
des technologies d'assistance.

## Composer des écrans accessibles {#compose-accessible-screens}

| Surface | Responsabilité de l'application |
| --- | --- |
| Actions représentées uniquement par une icône | Fournir un nom accessible clair tel que `aria-label` |
| Champs de saisie | Associer les libellés et les descriptions ; relier les erreurs de validation au champ |
| Boîtes de dialogue et tiroirs | Vérifier le focus initial, le comportement de la touche Échap et la restauration du focus |
| Tableaux | Préserver les en-têtes ; exposer l'état du tri et étiqueter les actions de ligne |
| Résultats asynchrones | Prévoir des états de chargement, vides et d'échec ; annoncer les changements significatifs |
| Couleurs d'état | Inclure du texte ou une forme d'icône en plus de la couleur |
| Animations | Respecter les préférences de mouvement réduit |

Commencez par la sémantique du contrôle sous-jacent. Évitez de remplacer un
bouton par un `div` cliquable. Les moteurs de rendu personnalisés et les slots peuvent supprimer
la sémantique fournie par un composant par défaut : testez donc la composition finale.

## Menus et popovers {#menus-and-popovers}

Sous `createPrismTheme` ou `PrismProvider`, les menus, les listes déroulantes Select et les
popovers libèrent les entrées du pointeur dès que `open` devient `false`. Leur animation
de sortie peut se terminer dans le DOM, mais le clic suivant sur un contrôle voisin
fonctionne immédiatement. Les superpositions ouvertes conservent le comportement de clic à l'extérieur (click-away) de MUI,
la navigation au clavier et la restauration du focus. Fermer un menu à l'intérieur d'une boîte de dialogue
laisse la boîte de dialogue parente modale.

Gardez le déclencheur monté et donnez-lui un nom accessible. Utilisez le comportement natif
de la touche Échap et de restauration du focus ; le désactiver pour compenser
une animation risque de bloquer les utilisateurs au clavier. Lorsqu'une interaction nécessite
une disparition visuelle immédiate, le composant `Menu` de MUI exporté depuis `@omnitron-dev/prism/ui` accepte
`transitionDuration={{ exit: 0 }}` via son API publique habituelle.

Testez le premier clic après la sélection, la réouverture immédiate, Échap suivi
de Tab, ainsi que les menus à l'intérieur des boîtes de dialogue. Un test qui réessaie un clic bloqué jusqu'à
la fin d'une animation peut masquer la perte du premier clic.

## Boucle de vérification {#verification-loop}

Parcourez un écran représentatif en utilisant uniquement Tab, Maj+Tab, Entrée, Espace
et Échap. Vérifiez le focus visible dans les deux thèmes, puis testez le zoom et une fenêtre d'affichage
étroite. Exécutez la suite `pnpm -F @omnitron-dev/prism test:a11y` du dépôt
pour son application de test et ajoutez des vérifications pour vos propres écrans.
Consultez [Tests React](../../testing/react.md) pour des exemples au niveau des composants.
