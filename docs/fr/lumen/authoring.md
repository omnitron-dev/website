---
id: "fr/lumen/authoring"
slug: "/fr/docs/lumen/authoring"
title: "Rédiger avec Lumen"
description: "Rédigez une page Lumen avec des liens, des onglets, des exemples exécutables, des formules mathématiques et des diagrammes."
locale: "fr"
canonicalId: "lumen/authoring"
canonicalSha256: "3287fa2847a3c2bd"
---

# Rédiger avec Lumen {#authoring-with-lumen}

Faites en sorte que le document reste utile en HTML statique. Ajoutez un îlot là où l'interaction aide le lecteur à inspecter un résultat.

## Routes et titres stables {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Une barre oblique initiale fait de `slug` une route absolue du site. Un slug relatif est résolu à partir du répertoire du document. Un fichier `index.md` utilise sa route parente. `id` nomme le document dans le corpus et la barre latérale ; il est distinct de la route publique.

Utilisez des identifiants de titre explicites lorsque d'autres pages ou des lecteurs externes dépendent d'un lien. Les titres automatiques répétés reçoivent des suffixes numériques uniques. Les identifiants explicites en double constituent des erreurs.

## Une source, plusieurs lecteurs {#one-source-multiple-readers}

:::note{title="Gardez le contrat visible"}
Indiquez la propriété de l'état, les prérequis, le comportement en cas d'échec et le nettoyage à côté de l'exemple. La recherche et les exports pour agents voient la même arborescence de documents publique.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Ouvrez **Source du diagramme** sous le schéma pour voir son source Mermaid. Il s'agit de la même entrée que celle rendue par le navigateur.

Les diagrammes Mermaid utilisent le véritable moteur du navigateur, y compris ses mises en page ELK. Le HTML statique conserve un source de diagramme lisible. Le client enregistre `MermaidDiagram` et charge le moteur lorsque l'îlot devient visible ; les diagrammes invalides affichent une erreur et conservent leur source. L'assistant partagé est disponible depuis `@omnitron-dev/lumen-ast/diagrams`. Il nécessite un DOM de navigateur pour le rendu SVG ; les exports PDF et Markdown conservent actuellement le source du diagramme. Placez les libellés contenant de la ponctuation entre guillemets, par exemple `A["Infrastructure (Docker / bare-metal)"]`. Les codes d'échappement Mermaid utilisent `#quot;` ou `#40;`, sans préfixe HTML `&`. Sur les écrans étroits, faites défiler le diagramme horizontalement ou dépliez son source.

## Arborescences de fichiers {#file-trees}

Utilisez le bloc d'arborescence de fichiers intégré pour représenter la structure des répertoires. Conservez les noms de fichiers en code en ligne et les descriptions en Markdown ordinaire. À partir de Lumen 0.4.8, les dossiers contenant des enfants utilisent des contrôles dépliables natifs accessibles au clavier et sont initialement dépliés.

:::filetree{title="my-service/"}
- `src/` — source de l'application
  - `main.ts` — point d'entrée
  - `modules/`
    - `users.module.ts` — module fonctionnel
- `package.json` — dépendances et commandes
:::

Copiez ce Markdown pour reproduire l'arborescence :

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Ce bloc est rendu en HTML statique. Les listes imbriquées, les noms de fichiers et les annotations restent lisibles dans la recherche ainsi que dans les exports Markdown et PDF ; les fichiers ne sont pas de faux liens. Il s'agit d'une directive de build Lumen. Prism ResearchEditor la préserve comme source opaque ; le lecteur autonome ResearchDocument signale une directive inconnue plutôt que d'afficher une arborescence de fichiers.

## Îlots React sélectifs {#selective-react-islands}

Un widget PDX déclare des props littérales. Le point d'entrée client du site enregistre son composant React auprès de `LumenShell` ; le runtime partagé du portail l'active selon le déclencheur déclaré.

```jsx
<ApiExplorer hydrate="load" />
```

L'[explorateur d'API](../reference/api-index.mdx) de ce site est un îlot fonctionnel alimenté par un inventaire généré des exports publics. Le reste du document demeure rendu côté serveur et lisible sans JavaScript.

Les déclencheurs d'activation pris en charge sont `load`, `idle`, `visible` et `interaction`. Les props traversent une frontière JSON stricte partagée entre le SSR et le navigateur via `@omnitron-dev/lumen-ast/islands`. Les valeurs non prises en charge, les cycles et les props trop volumineuses échouent explicitement ; ils ne sont pas convertis silencieusement en d'autres valeurs. Les expressions arbitraires dans un document ne constituent pas du code applicatif. Importez et enregistrez les composants applicatifs dans le point d'entrée client de confiance.

## Source des composants {#component-source}

Utilisez `ComponentExample` depuis `@omnitron-dev/lumen-ui/blocks` pour conserver un aperçu React de confiance à côté du module exact qui l'implémente :

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Versions requises"}
`ComponentExample`, son panneau dépliable natif Source et son contrôle Reset sont disponibles à partir de Lumen 0.4.8. L'isolation des erreurs de l'aperçu, la coloration syntaxique progressive et le point d'entrée `@omnitron-dev/lumen-ast/highlight` nécessitent Lumen 0.4.9 ou une version ultérieure.
:::

Source utilise un contrôle dépliable natif et reste lisible avant l'hydratation. Reset remonte l'aperçu tout en gardant la source ouverte ; une erreur de rendu côté client reste confinée dans l'aperçu afin que Source et Reset demeurent accessibles. Le contrôle de copie préserve le texte d'origine, les commentaires et les sauts de ligne. Le [catalogue Prism](../frontend/prism/components.md) utilise ce même cadre.

`CodeBlock` ajoute des couleurs syntaxiques claires et sombres lorsque son code source devient visible. Il utilise le point d'entrée sûr pour le navigateur `@omnitron-dev/lumen-ast/highlight`, qui exporte `highlightCode` ainsi que les types littéraux de jetons et charge la grammaire du langage demandé à la volée. Le compilateur TypeScript et Twoslash restent en dehors du bundle client. Les langages inconnus restent en texte brut ; l'échec du téléchargement d'une grammaire affiche un statut à côté du source complet.

À partir de la version 0.4.12, les couleurs syntaxiques sont indépendantes de la charge de la machine. La tokenisation utilise un budget d'entrée déterministe : jusqu'à 2 500 lignes (les 400 premières pour les blocs plus volumineux), 2 048 caractères par ligne et 131 072 caractères au total. Elle s'arrête avant la première ligne qui dépasse ce budget et conserve cette ligne ainsi que tout le source qui suit en texte brut. La copie préserve toujours l'intégralité du source d'origine et les fins de ligne.

## Inspecter les types inférés {#inspect-inferred-types}

Un bloc de code `typescript twoslash` demande une analyse au véritable service de langage TypeScript. Le caret pointe vers le symbole de la ligne précédente :

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

L'annotation ci-dessus est générée lors du build de ce site. Ce n'est pas une étiquette de type rédigée à la main. L'analyse utilise les bibliothèques standard fournies avec le compilateur dans un fichier virtuel autonome ; elle n'exécute pas le code et n'importe pas les dépendances de l'espace de travail de ce site web.

## Documents mathématiques {#mathematical-documents}

Les formules mathématiques en ligne telles que $E = mc^2$ ainsi que les équations centrées utilisent KaTeX :

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Le point d'entrée client de ce site importe `@omnitron-dev/prism/components/research/styles.css`, de sorte que Vite publie la feuille de style mathématique partagée et ses polices avec les autres ressources locales. Aucun CDN de polices n'est requis.

Pour un article, définissez `pdf.paperSections` sur les identifiants de documents ou les chemins sources souhaités, puis exécutez :

```bash
lumen pdf --outDir papers
```

La commande génère un PDF par document public sélectionné à l'aide du compilateur Typst hors ligne. Le répertoire de sortie est obligatoire ; une sélection publique vide ou une entrée `pdf.paperSections` inconnue échoue avant la compilation. Les identifiants de documents déterminent les noms de fichiers PDF dans ce répertoire ; les chemins absolus et la traversée de répertoires sont rejetés. Les commandes mathématiques non prises en charge échouent explicitement. Les `katexMacros` HTML ne définissent pas de macros PDF ; les blocs de diagramme conservent leur source dans la sortie PDF.

Utilisez `lumen types --outDir generated` pour exporter les unions TypeScript des identifiants de documents publics, des routes et des identifiants d'objets mathématiques. Un corpus volontairement vide produit des unions `never`. Les deux commandes d'exportation rejettent les erreurs d'analyse syntaxique et remplacent l'intégralité de leur génération précédente via le mécanisme de publication vérifiée de Lumen. Une compilation échouée préserve la sortie précédente. Utilisez un répertoire dédié pour chaque export, distinct de la sortie du site statique ainsi que de ses répertoires parents ou enfants.

Le répertoire source configuré (`docs` par défaut) doit exister. Il peut être vide, y compris pour un site qui ne contient du contenu que dans `pagesDir` ; un répertoire de pages explicitement configuré doit également exister. Un répertoire manquant constitue une erreur, et non un corpus vide.

## Exécuter un exemple isolé {#run-an-isolated-example}

Cet extrait JavaScript s'exécute dans un worker dédié du navigateur avec un runtime QuickJS dépourvu de capacités système. Il n'a accès ni au réseau, ni au DOM, ni au système de fichiers, ni aux identifiants de l'hôte. Modifier l'extrait ne change que cet exemple local ; cela n'appelle aucun service Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

L'éditeur ci-dessus démarre avec la valeur littérale `code` de ce widget PDX :

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Exécutez l'expression initiale pour produire `[2, 4, 6]`. Modifiez le multiplicateur et relancez l'exécution. Réinitialisez l'expression en rechargeant la page. Un dépassement de délai ou une expression invalide s'affiche dans la zone de résultat ; une exécution ultérieure démarre une nouvelle instance vierge.

## Lire les contenus larges {#reading-wide-content}

Le code, les tableaux, les diagrammes et la liste des symboles d'API conservent leur propre défilement natif. Les barres de défilement internes restent fines et apparaissent au survol ou lors du focus clavier sans modifier la mise en page. Les modes tactiles et à contraste élevé conservent la visibilité native. Utilisez la touche Tab pour atteindre un bloc de code, un tableau ou un diagramme, puis les flèches directionnelles pour faire défiler ; les arborescences de fichiers utilisent leurs contrôles dépliables existants. Le HTML statique reste utilisable sans JavaScript côté client.

Dans un tableau Markdown, la ligne de tirets délimite les en-têtes de colonnes. Ajoutez deux-points à la fin pour aligner à droite une colonne numérique, ou deux-points aux deux extrémités pour la centrer. Ce manuel intègre le correctif du moteur de rendu Lumen qui préserve ces choix en HTML et en PDF. Son miroir Markdown conserve l'alignement d'origine. Vous pouvez inspecter le tableau dans [la liste des paquets](../reference/packages.md).

## Vérifier le résultat {#verify-the-result}

Exécutez `lumen check` pendant la rédaction, puis compilez et inspectez le résultat réel. Le fait qu'un analyseur accepte un widget ne prouve pas que son composant enregistré s'est bien chargé ; testez-le dans l'aperçu de production. Vérifiez le focus clavier, les fenêtres étroites ainsi que les deux thèmes de couleurs.


## Voir aussi {#see-also}

- [Architecture et frontières de vérification](./architecture.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Cas d'usage](./use-cases.md)
- [Le build de ce site](./this-site.md)
