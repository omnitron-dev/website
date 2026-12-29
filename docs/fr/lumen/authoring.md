---
id: "fr/lumen/authoring"
slug: "/fr/docs/lumen/authoring"
title: "Rédiger avec Lumen"
description: "Rédigez une page Lumen avec des liens, des onglets, des exemples exécutables, des formules mathématiques et des diagrammes."
locale: "fr"
canonicalId: "lumen/authoring"
canonicalSha256: "afbb65a7e399406a"
---

# Rédiger avec Lumen {#authoring-with-lumen}

Gardez un document utile sous forme de HTML statique. Ajoutez un îlot là où l'interactivité aide le lecteur à inspecter un résultat.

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

### Schéma du frontmatter et projection d'accès {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, avec les limites strictes
`MAX_DOCUMENT_BYTES` = `10 MiB` et `MAX_FRONTMATTER_BYTES` = `64 KiB`)
valide `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug`, `custom_edit_url` et `locale`.

La projection d'accès utilise `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) et `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), en échouant de manière sécurisée
avec `FRONTMATTER_INVALID_ACCESS` sur les valeurs non reconnues. Vous pouvez également restreindre
un titre ou un bloc individuel avec un attribut `access` / `data-access` —
restreindre un titre supprime l'intégralité de sa section et de ses sous-sections imbriquées avant
l'export HTML, l'indexation de recherche ou l'export Markdown.

## Une source unique, plusieurs lecteurs {#one-source-multiple-readers}

Lumen prend en charge six types d'encadrés intégrés (`ADMONITION_KINDS` : `note`, `tip`,
`warning`, `danger`, `info`, `caution`) via la syntaxe `:::<kind>{title="..."}` :

:::note{title="Gardez le contrat visible"}
Précisez la gestion de l'état, les prérequis, le comportement en cas d'erreur et le nettoyage juste à côté de l'exemple. La recherche et les exports destinés aux agents voient la même arborescence de document publique.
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

Ouvrez **Source du diagramme** sous le schéma pour voir son entrée Mermaid. C'est cette même entrée que le navigateur restitue.

Les diagrammes Mermaid utilisent le véritable moteur du navigateur, y compris ses mises en page ELK. Le HTML
statique conserve le source lisible du diagramme. Le client enregistre `MermaidDiagram` et
charge le moteur lorsque l'îlot devient visible ; les diagrammes invalides affichent une erreur
et conservent leur source. L'assistant partagé est disponible depuis
`@omnitron-dev/lumen-ast/diagrams`. Il nécessite un DOM de navigateur pour le rendu SVG ;
les exports PDF et Markdown conservent actuellement le source du diagramme. Placez les libellés contenant de la ponctuation entre guillemets, par exemple `A["Infrastructure (Docker / bare-metal)"]`. Les séquences d'échappement Mermaid utilisent `#quot;` ou `#40;`, sans préfixe HTML `&`. Sur les écrans étroits, faites défiler le diagramme horizontalement ou dépliez son source.

## Arborescences de fichiers {#file-trees}

Utilisez le bloc d'arborescence de fichiers intégré pour représenter les structures de répertoires. Mettez les noms de fichiers en code en ligne et les descriptions en Markdown ordinaire. Depuis Lumen 0.4.8, les dossiers contenant des enfants utilisent des contrôles d'ouverture natifs accessibles au clavier et démarrent dépliés.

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

Le bloc est rendu sous forme de HTML statique. Les listes imbriquées, les noms de fichiers et les annotations restent
lisibles dans la recherche et dans les exports Markdown et PDF ; les fichiers ne sont pas de faux liens.
Il s'agit d'une directive de compilation Lumen. ResearchEditor de Prism la préserve comme source
opaque ; le lecteur autonome ResearchDocument signale une directive inconnue
au lieu d'afficher une arborescence de fichiers.

## Îlots React sélectifs {#selective-react-islands}

Un widget PDX déclare des props littérales. Le point d'entrée client du site enregistre son composant React auprès de `LumenShell` ; le runtime de portail partagé l'active au déclencheur déclaré.

```jsx
<ApiExplorer hydrate="load" />
```

L'[explorateur d'API](../reference/api-index.mdx) de ce site est un îlot fonctionnel alimenté par un inventaire d'exports publics généré. Le reste du document reste rendu côté serveur et lisible sans JavaScript.

Les déclencheurs d'activation pris en charge sont `load`, `idle`, `visible`, `interaction` et
les déclencheurs d'événements DOM personnalisés (`on<event>`, par exemple `onopen-inspector`, pris en charge par
`setupEventTrigger`).
Les props traversent une frontière JSON stricte partagée par le SSR et le navigateur via
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, `64` niveaux
d'imbrication au maximum). Les valeurs non prises en charge, les cycles et les props trop volumineuses
échouent explicitement ; ils ne sont pas convertis silencieusement en d'autres valeurs. Les expressions arbitraires dans un document ne sont pas du code applicatif. Importez et enregistrez les composants applicatifs dans le point d'entrée client de confiance.

## Code source des composants {#component-source}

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
`ComponentExample`, son panneau natif Source et son contrôle Reset sont disponibles à partir de Lumen 0.4.8. L'isolation des erreurs d'aperçu, la coloration syntaxique progressive et le point d'entrée `@omnitron-dev/lumen-ast/highlight` nécessitent Lumen 0.4.9 ou une version ultérieure.
:::

La source utilise un panneau natif et reste lisible avant l'hydratation. Reset remonte l'aperçu tout en gardant la source ouverte ; une erreur de rendu côté client reste confinée à l'aperçu afin que Source et Reset restent disponibles. Le bouton de copie préserve le texte d'origine, les commentaires et les sauts de ligne. Le [catalogue Prism](../frontend/prism/components.md) utilise ce même cadre.

`CodeBlock` ajoute des couleurs syntaxiques claires et sombres lorsque sa source devient visible. Il utilise le point d'entrée compatible navigateur `@omnitron-dev/lumen-ast/highlight`, qui exporte `highlightCode(code, language?, { signal? })` ainsi que les types de jetons littéraux et charge à la demande la grammaire du langage demandé. Passer un `AbortSignal` partage le téléchargement de la grammaire entre les appelants tout en ignorant la tokenisation lorsqu'une navigation ou un changement de props rend le bloc obsolète (`CodeBlock` passe automatiquement un signal lié à la portée de l'effet). Le compilateur TypeScript et Twoslash restent hors du bundle client. Les langages inconnus restent en texte brut ; un échec de téléchargement de grammaire affiche un statut à côté du source complet.

À partir de la version 0.4.12, la coloration syntaxique est indépendante de la charge de la machine. La tokenisation utilise un budget d'entrée déterministe : jusqu'à 2 500 lignes (les 400 premières pour les blocs plus volumineux), 2 048 caractères par ligne et 131 072 caractères au total. Elle s'arrête avant la première ligne qui dépasse le budget et conserve cette ligne ainsi que tout le source suivant sous la forme d'un nœud texte brut unique préservant exactement les unités de code UTF-16 et les fins de ligne `\n`/`\r\n`/`\r`. La copie conserve toujours l'intégralité du source d'origine et des fins de ligne. Le contrôleur de bouton de copie de `LumenShell` (`DocumentCode`) suit la propriété de l'hôte de manière incrémentale dans une `WeakMap` (les suppressions DOM sans rapport ne réanalysent pas les blocs de code), masque les contrôles de copie dans les zones `contenteditable="true"` et les restaure lorsque le mode d'édition se termine, et met proprement à jour les cibles de copie lorsqu'un `<pre>` est remplacé ou déplacé dans `.lumen-doc`.

Les blocs de code prennent également en charge les commentaires magiques sur une ligne (`parseCodeDirectives` dans
`@omnitron-dev/lumen-ast`) : `[!code highlight]`, `[!code ++]` (ajout dans le diff),
`[!code --]` (suppression dans le diff) et `[!code focus]` dans des commentaires `//`, `#` ou `/* */`.

## Inspecter les types inférés {#inspect-inferred-types}

Un bloc `typescript twoslash` demande une analyse au véritable service de langage TypeScript. L'accent circonflexe pointe vers le symbole de la ligne précédente :

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

L'annotation ci-dessus est générée lors de la compilation de ce site. Il ne s'agit pas d'une étiquette de type écrite à la main. L'analyse utilise les bibliothèques standard fournies avec le compilateur dans un fichier virtuel autonome ; elle n'exécute pas le code et n'importe pas les dépendances de l'espace de travail de ce site web.

## Documents mathématiques {#mathematical-documents}

Les formules mathématiques en ligne telles que $E = mc^2$ et les équations en bloc utilisent KaTeX :

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Le point d'entrée client de ce site importe `@omnitron-dev/prism/components/research/styles.css`, de sorte que Vite publie la feuille de style mathématique partagée et ses polices avec les autres ressources locales. Aucun CDN de polices n'est requis.

### Environnements mathématiques formels et renvois intelligents {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` prend en charge dix types d'environnements mathématiques formels
(`FORMAL_MATH_ENV_TYPES` : `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) avec les
attributs `id`, `title`, `status` (`MATH_STATUS_VALUES` : `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` et `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` et `QED_SYMBOL` assurent la numérotation automatique et le
chaînage des preuves entre les documents.

Les **renvois intelligents** en ligne (`@<domain>:<target>`, tels que
`@thm:spectral-decomp` ou `@api:CorpusGraph#resolveAnchor`) sont analysés par
`parseSmartRef` et `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) puis résolus
à l'aide du graphe du corpus.

Pour un article, définissez `pdf.paperSections` sur les identifiants de document ou les chemins source souhaités, puis exécutez :

```bash
lumen pdf --outDir papers
```

La commande écrit un PDF par document public sélectionné à l'aide du compilateur Typst hors ligne (`compileTypst(ast, options)` depuis `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` configurent `paperSize` (`'a4'` par défaut), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, `fontData` personnalisé (jusqu'à `16` fichiers / `32 MiB`), `timeoutMs` (`30_000` par défaut, `120_000` maximum) et `signal`. Les polices hors ligne intégrées sont `NewCM10-*`, `NewCMMath-Regular.otf` et `DejaVuSansMono.ttf` ; des limites strictes plafonnent le source Typst à `2 MiB`, le PDF généré à `64 MiB`, chaque équation individuelle à `32 KiB` et la concurrence à `4` workers. Le répertoire de sortie est obligatoire ; une sélection publique vide ou une entrée `pdf.paperSections` inconnue échoue avant la compilation. Les identifiants de document déterminent les noms de fichiers PDF dans ce répertoire ; les chemins absolus et les traversées de répertoires sont rejetés. Les commandes mathématiques non prises en charge échouent explicitement. Les macros HTML `katexMacros` ne définissent pas de macros PDF ; les blocs de diagramme conservent leur source dans la sortie PDF.

Utilisez `lumen types --outDir generated` pour exporter les unions TypeScript des identifiants de documents publics, des routes et des identifiants d'objets mathématiques. Un corpus intentionnellement vide produit des unions `never`. Les deux commandes d'export rejettent les erreurs d'analyse et remplacent l'intégralité de leur génération précédente via le système de publication vérifié de Lumen. Une compilation ayant échoué conserve la sortie précédente. Utilisez un répertoire dédié pour chaque export, distinct de la sortie du site statique et de ses ancêtres ou descendants.

Le répertoire source configuré (`docs` par défaut) doit exister. Il peut être vide, y compris pour un site qui ne contient du contenu que dans `pagesDir` ; un répertoire de pages configuré explicitement doit également exister. Un répertoire manquant est une erreur, pas un corpus vide.

## Exécuter un exemple isolé {#run-an-isolated-example}

Cet extrait JavaScript s'exécute dans un worker de navigateur dédié doté d'un runtime QuickJS
sans capacités privilégiées. Il ne dispose d'aucun accès réseau, DOM, système de fichiers ni identifiant d'hôte. Modifier
l'extrait ne change que cet exemple local ; cela n'appelle aucun service Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

L'éditeur ci-dessus démarre avec la valeur littérale `code` de ce widget PDX :

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Exécutez l'expression initiale pour produire `[2, 4, 6]`. Changez le multiplicateur et exécutez-la à nouveau. Réinitialisez l'expression en rechargeant la page. Un dépassement de délai ou une expression invalide s'affiche dans la zone de résultat ; une exécution ultérieure démarre une nouvelle exécution.

Les applications intégrant leur propre bac à sable interactif peuvent utiliser `NetronPlayground`
et `executeSandboxedCode` depuis `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Lecture des contenus larges {#reading-wide-content}

Le code, les tableaux, les diagrammes et la liste des symboles d'API conservent leur propre défilement natif.
Les barres de défilement internes restent fines et s'affichent au survol ou lors du focus clavier sans
modifier la mise en page. Les modes tactile et à contraste élevé conservent la visibilité native.
Utilisez Tab pour atteindre un bloc de code, un tableau ou un diagramme, puis les touches fléchées pour faire défiler ; les
arborescences de fichiers utilisent leurs contrôles de dépliage existants. Le HTML statique reste utilisable
sans JavaScript côté client.

Dans un tableau Markdown, la ligne de tirets délimite les en-têtes de colonnes. Ajoutez deux-points à droite pour aligner à droite une colonne numérique, ou deux-points aux deux extrémités pour la centrer. Ce manuel embarque le correctif du moteur de rendu Lumen qui préserve ces choix en HTML et en PDF. Son miroir Markdown conserve l'alignement d'origine. Vous pouvez inspecter le tableau dans [la liste des paquets](../reference/packages.md).

## Vérifier le résultat {#verify-the-result}

Exécutez `lumen check` pendant la rédaction, puis compilez et inspectez le résultat réel. Le fait qu'un analyseur accepte un widget ne prouve pas que son composant enregistré soit chargé ; mettez-le à l'épreuve dans l'aperçu de production. Vérifiez le focus clavier, les fenêtres étroites et les deux thèmes de couleurs.

## Points d'entrée programmatiques AST et UI {#programmatic-ast-and-ui}

Les outils de build personnalisés, les éditeurs et les îlots interactifs peuvent consommer directement le
compilateur AST sous-jacent et les primitives d'interface utilisateur sans passer par la CLI :

```typescript
import {
  parseDocument,
  toHtmlSsr,
  toCleanMarkdown,
  toTypst,
  projectTextRange,
  type LumenTextNode,
} from '@omnitron-dev/lumen-ast';

const ast = await parseDocument('# Heading {#intro}\n\nInline $E = mc^2$.\n', 'docs/intro.md');
const html = toHtmlSsr(ast);
const markdown = toCleanMarkdown(ast);
const typst = toTypst(ast);

export function sliceRenderedRange(
  input: string,
  leaf: LumenTextNode,
  renderedText: string,
  from: number,
  to: number,
) {
  const projected = projectTextRange(input, leaf, renderedText, 'text', { from, to });
  return projected.kind === 'exact'
    ? input.slice(projected.source.from, projected.source.to)
    : undefined;
}
```

`projectTextRange(input, leaf, rendered, space, range)` met en correspondance des plages UTF-16 semi-ouvertes indexées à zéro (`LumenTextRange`) dans l'un ou l'autre sens (`'text'` →
`'source'` ou `'source'` → `'text'`), en n'admettant que la normalisation des fins de ligne CRLF/CR → LF et en renvoyant `{ kind: 'unavailable', reason }` dès que des positions
sont manquantes, que le texte a été transformé, que les bornes sont invalides ou qu'une limite coupe une
paire CRLF ou une paire de substitution.

| Point d'entrée | Exportations clés |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `buildTableOfContents`, `validateFrontmatter`, `createDocumentAccessPredicate`, `LumenMacroRegistry`, `LumenHighlighter` |
| `@omnitron-dev/lumen-ast/execution` et `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger` |


## Voir aussi {#see-also}

- [Architecture et limites de vérification](./architecture.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Cas d'usage](./use-cases.md)
- [La compilation de ce site](./this-site.md)
