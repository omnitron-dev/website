---
id: "fr/lumen/authoring"
slug: "/fr/docs/lumen/authoring"
title: "Rédiger avec Lumen"
description: "Rédigez une page Lumen avec des liens, des onglets, des exemples exécutables, des mathématiques et des diagrammes."
locale: "fr"
canonicalId: "lumen/authoring"
canonicalSha256: "3fafe58efdbc5dbe"
---

# Rédiger avec Lumen {#authoring-with-lumen}

Veillez à ce que le document reste utile en HTML statique. Ajoutez un îlot lorsque l'interactivité aide le lecteur à inspecter un résultat.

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

Une barre oblique initiale fait de `slug` une route absolue du site. Un slug relatif est résolu à partir du répertoire du document. Un fichier `index.md` utilise la route de son répertoire parent. `id` nomme le document dans le corpus et la barre latérale ; il est distinct de la route publique.

Utilisez des identifiants de titre explicites lorsque d'autres pages ou des lecteurs externes dépendent d'un lien. Les titres automatiques répétés reçoivent des suffixes numériques uniques. Les identifiants explicites en double constituent des erreurs.

## Une seule source, plusieurs lecteurs {#one-source-multiple-readers}

:::note{title="Gardez le contrat visible"}
Précisez la propriété de l'état, les prérequis, le comportement en cas d'échec et le nettoyage juste à côté de l'exemple. La recherche et les exports pour agents voient la même arborescence publique de documents.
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

Ouvrez **Diagram source** sous le schéma pour afficher sa source Mermaid. C'est exactement la même source que celle rendue par le navigateur.

Les diagrammes Mermaid utilisent le véritable moteur du navigateur, y compris ses mises en page ELK. Le HTML statique conserve une source de diagramme lisible. Le client enregistre `MermaidDiagram` et charge le moteur lorsque l'îlot devient visible ; les diagrammes invalides affichent une erreur tout en conservant leur source. L'utilitaire partagé est disponible depuis `@omnitron-dev/lumen-ast/diagrams`. Il nécessite un DOM de navigateur pour le rendu SVG ; les exports PDF et Markdown conservent actuellement la source du diagramme. Placez les libellés contenant de la ponctuation entre guillemets, par exemple `A["Infrastructure (Docker / bare-metal)"]`. Les codes d'échappement Mermaid utilisent `#quot;` ou `#40;`, sans préfixe HTML `&`. Sur les écrans étroits, faites défiler le diagramme horizontalement ou dépliez sa source.

## Arborescences de fichiers {#file-trees}

Utilisez le bloc d'arborescence intégré pour représenter la structure des répertoires. Mettez les noms de fichiers en code en ligne et les descriptions en Markdown ordinaire. À partir de Lumen 0.4.8, les dossiers contenant des enfants utilisent des contrôles natifs de dépliement accessibles au clavier et démarrent dépliés.

:::filetree{title="my-service/"}
- `src/` — code source de l'application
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

Le bloc est rendu en HTML statique. Les listes imbriquées, les noms de fichiers et les annotations restent lisibles dans la recherche ainsi que dans les exports Markdown et PDF ; les fichiers ne sont pas de faux liens. Il s'agit d'une directive de build Lumen. `ResearchEditor` de Prism la conserve comme source opaque ; le lecteur autonome `ResearchDocument` signale une directive inconnue plutôt que d'afficher une arborescence de fichiers.

## Îlots React sélectifs {#selective-react-islands}

Un widget PDX déclare des props littérales. Le point d'entrée client du site enregistre son composant React auprès de `LumenShell` ; le runtime de portail partagé l'active au déclencheur indiqué.

```jsx
<ApiExplorer hydrate="load" />
```

L'[explorateur d'API](../reference/api-index.mdx) de ce site est un îlot fonctionnel alimenté par un inventaire généré des exports publics. Le reste du document demeure rendu côté serveur et lisible sans JavaScript.

Les déclencheurs d'activation pris en charge sont `load`, `idle`, `visible` et `interaction`. Les props traversent une frontière JSON stricte partagée entre le SSR et le navigateur via `@omnitron-dev/lumen-ast/islands`. Les valeurs non prises en charge, les cycles et les props trop volumineuses échouent explicitement ; ils ne sont pas convertis silencieusement en d'autres valeurs. Les expressions arbitraires dans les documents ne constituent pas du code applicatif. Importez et enregistrez les composants applicatifs dans le point d'entrée client de confiance.

## Code source des composants {#component-source}

Utilisez `ComponentExample` de `@omnitron-dev/lumen-ui/blocks` pour conserver un aperçu React de confiance à côté du module exact qui l'implémente :

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Versions requises"}
`ComponentExample`, son panneau natif de code source et son contrôle de réinitialisation sont disponibles à partir de Lumen 0.4.8. L'isolation des erreurs d'aperçu, la coloration syntaxique progressive et le point d'entrée `@omnitron-dev/lumen-ast/highlight` nécessitent Lumen 0.4.9 ou une version ultérieure.
:::

Le panneau Source utilise un contrôle natif de dépliement et reste lisible avant l'hydratation. Reset remonte l'aperçu tout en gardant la source ouverte ; une erreur de rendu côté client reste confinée à l'aperçu afin que Source et Reset demeurent disponibles. Le contrôle de copie préserve le texte original, les commentaires et les sauts de ligne. Le [catalogue Prism](../frontend/prism/components.md) utilise ce même cadre.

`CodeBlock` ajoute des couleurs syntaxiques claires et sombres lorsque sa source devient visible. Il s'appuie sur le point d'entrée compatible navigateur `@omnitron-dev/lumen-ast/highlight`, qui exporte `highlightCode` ainsi que les types littéraux de jetons et charge à la demande la grammaire du langage demandé. Le compilateur TypeScript et Twoslash restent en dehors du bundle client. Les langages inconnus restent en texte brut ; l'échec du téléchargement d'une grammaire affiche un statut à côté de la source complète.

À partir de la version 0.4.12, les couleurs syntaxiques sont indépendantes de la charge machine. La tokenisation utilise un budget d'entrée déterministe : jusqu'à 2 500 lignes (les 400 premières pour les blocs plus volumineux), 2 048 caractères par ligne et 131 072 caractères au total. Elle s'arrête avant la première ligne qui dépasse le budget et conserve cette ligne ainsi que toute la suite de la source en texte brut. La copie conserve toujours l'intégralité de la source originale et des fins de ligne.

## Inspecter les types inférés {#inspect-inferred-types}

Un bloc de code `typescript twoslash` demande une analyse au véritable service de langage TypeScript. Le curseur (`^?`) pointe vers le symbole de la ligne précédente :

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

L'annotation ci-dessus est générée lors du build de ce site. Il ne s'agit pas d'un libellé de type écrit à la main. L'analyse utilise les bibliothèques standard embarquées du compilateur dans un fichier virtuel autonome ; elle n'exécute pas le code et n'importe pas les dépendances de l'espace de travail de ce site Web.

## Documents mathématiques {#mathematical-documents}

Les mathématiques en ligne telles que $E = mc^2$ et les équations hors ligne utilisent KaTeX :

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Le point d'entrée client de ce site importe `@omnitron-dev/prism/components/research/styles.css`, de sorte que Vite publie la feuille de style mathématique partagée et ses polices avec les autres ressources locales. Aucun CDN de polices n'est requis.

Pour un article, définissez `pdf.paperSections` sur les identifiants de documents ou les chemins sources souhaités, puis exécutez :

```bash
lumen pdf --outDir papers
```

La commande génère un PDF par document public sélectionné à l'aide du compilateur Typst hors ligne. Le répertoire de sortie est obligatoire ; une sélection publique vide ou une entrée `pdf.paperSections` inconnue échoue avant la compilation. Les identifiants de documents déterminent les noms des fichiers PDF dans ce répertoire ; les chemins absolus et la traversée de répertoires sont rejetés. Les commandes mathématiques non prises en charge échouent explicitement. Les `katexMacros` HTML ne définissent pas de macros PDF ; les blocs de diagrammes conservent leur source dans la sortie PDF.

Utilisez `lumen types --outDir generated` pour exporter des unions TypeScript des identifiants de documents publics, des routes et des identifiants d'objets mathématiques. Un corpus volontairement vide produit des unions `never`. Les deux commandes d'export rejettent les erreurs d'analyse et remplacent l'intégralité de leur génération précédente via le système de publication vérifiée de Lumen. Une compilation échouée préserve la sortie précédente. Utilisez un répertoire dédié pour chaque export, distinct de la sortie du site statique ainsi que de ses répertoires parents ou enfants.

Le répertoire source configuré (`docs` par défaut) doit exister. Il peut être vide, y compris pour un site qui ne contient du contenu que dans `pagesDir` ; un répertoire de pages explicitement configuré doit également exister. Un répertoire manquant est une erreur, pas un corpus vide.

## Exécuter un exemple isolé {#run-an-isolated-example}

Cet extrait JavaScript s'exécute dans un worker dédié du navigateur doté d'un runtime QuickJS sans capacités. Il ne dispose d'aucun accès au réseau, au DOM, au système de fichiers ni aux identifiants de l'hôte. La modification de l'extrait ne change que cet exemple local ; elle n'appelle aucun service Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

L'éditeur ci-dessus démarre avec la valeur littérale `code` de ce widget PDX :

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Exécutez l'expression initiale pour produire `[2, 4, 6]`. Modifiez le multiplicateur et relancez l'exécution. Réinitialisez l'expression en rechargeant la page. Un dépassement de délai ou une expression invalide s'affiche dans la zone de résultat ; une exécution ultérieure démarre une nouvelle session vierge.

## Lire du contenu large {#reading-wide-content}

Le code, les tableaux, les diagrammes et la liste des symboles d'API conservent leur propre défilement natif. Les barres de défilement internes restent fines et n'apparaissent qu'au survol ou au focus clavier sans modifier la mise en page. Les modes tactiles et à contraste élevé conservent la visibilité native. Utilisez Tab pour atteindre un bloc de code, un tableau ou un diagramme, puis les touches fléchées pour faire défiler ; les arborescences de fichiers utilisent leurs contrôles de dépliement existants. Le HTML statique reste utilisable sans JavaScript côté client.

Dans un tableau Markdown, la ligne de tirets délimite les en-têtes de colonnes. Ajoutez deux-points à droite pour aligner à droite une colonne numérique, ou deux-points aux deux extrémités pour la centrer. Ce manuel embarque le correctif du moteur de rendu Lumen qui préserve ces choix en HTML et en PDF. Son miroir Markdown conserve l'alignement d'origine. Vous pouvez inspecter le tableau dans [la liste des paquets](../reference/packages.md).

## Vérifier le résultat {#verify-the-result}

Exécutez `lumen check` pendant la rédaction, puis compilez et inspectez le résultat réel. Le fait qu'un analyseur accepte un widget ne prouve pas que son composant enregistré s'est bien chargé ; testez-le dans l'aperçu de production. Vérifiez la navigation au clavier, les fenêtres étroites et les deux thèmes de couleurs.

## Points d'entrée programmatiques AST et UI {#programmatic-ast-and-ui}

Les outils de build personnalisés, les éditeurs et les îlots interactifs peuvent consommer directement le compilateur AST sous-jacent et les primitives UI sans passer par la CLI :

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);
```

| Point d'entrée | Exports principaux |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Voir aussi {#see-also}

- [Architecture et limites de vérification](./architecture.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Cas d'usage](./use-cases.md)
- [Le build de ce site](./this-site.md)
