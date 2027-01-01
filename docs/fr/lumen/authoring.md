---
id: "fr/lumen/authoring"
slug: "/fr/docs/lumen/authoring"
title: "Rédiger avec Lumen"
description: "Rédigez une page Lumen avec des liens, des onglets, des exemples exécutables, des mathématiques et des diagrammes."
locale: "fr"
canonicalId: "lumen/authoring"
canonicalSha256: "3ebf0ab8eee3e923"
---

# Rédiger avec Lumen {#authoring-with-lumen}

Faites en sorte que le document reste utile en HTML statique. Ajoutez un îlot là où l'interactivité aide le lecteur à inspecter un résultat.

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

Un slash initial fait de `slug` une route absolue du site. Un slug relatif est résolu à partir du répertoire du document. Un fichier `index.md` utilise sa route parente. `id` nomme le document dans le corpus et la barre latérale ; il est distinct de la route publique.

Utilisez des identifiants de titre explicites lorsque d'autres pages ou des lecteurs externes dépendent d'un lien. Les titres automatiques répétés reçoivent des suffixes numériques uniques. Les identifiants explicites en double constituent des erreurs.

### Schéma du frontmatter et projection d'accès {#frontmatter-and-access}

`LumenFrontmatterSchema` (`@omnitron-dev/lumen-ast`, avec les limites strictes
`MAX_DOCUMENT_BYTES` = `10 MiB` et `MAX_FRONTMATTER_BYTES` = `64 KiB`)
valide `id`, `title`, `description`, `status`, `version`, `tags`,
`relations` (`dependsOn`, `proves`, `seeAlso`, `relatesTo`), `access`
(`'public' | 'internal' | 'confidential'`), `sidebar_position`,
`sidebar_label`, `paper`, `authors`, `abstract`, `keywords`,
`hide_table_of_contents`, `slug` et `custom_edit_url` (avec `.passthrough()`,
par lequel des clés supplémentaires telles que `locale` sont transmises au chargeur de corpus).

La projection d'accès utilise `defaultDocRoleHierarchy` (`anonymous` `0` < `staff` `10`
< `security_officer` `20` < `admin` `30`) et `defaultRoleGrants`
(`docs.read.public`, `docs.read.internal`, `docs.read.*`, `*`), en bloquant par défaut
avec `FRONTMATTER_INVALID_ACCESS` sur les valeurs non reconnues. Vous pouvez également restreindre
un titre ou un bloc individuel à l'aide d'un attribut `access` / `data-access` —
restreindre un titre supprime l'ensemble de sa section et de ses sous-sections imbriquées avant
l'export HTML, la recherche ou l'export Markdown.

## Une source, plusieurs lecteurs {#one-source-multiple-readers}

Lumen prend en charge six types d'encarts intégrés (`ADMONITION_KINDS` : `note`, `tip`,
`warning`, `danger`, `info`, `caution`) via la syntaxe `:::<kind>{title="..."}` :

:::note{title="Gardez le contrat visible"}
Indiquez la propriété de l'état, les prérequis, le comportement en cas d'échec et le nettoyage à côté de l'exemple. La recherche et les exports pour agents voient le même arbre de document public.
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

Ouvrez **Source du diagramme** sous le schéma pour voir son entrée Mermaid. C'est la même entrée que le navigateur restitue.

Les diagrammes Mermaid utilisent le véritable moteur du navigateur, y compris ses mises en page ELK. Le HTML statique
conserve une source de diagramme lisible. Le client enregistre `MermaidDiagram` et
charge le moteur lorsque l'îlot devient visible ; les diagrammes invalides affichent une erreur
et conservent leur source. L'assistant partagé est disponible depuis
`@omnitron-dev/lumen-ast/diagrams`. Il nécessite un DOM navigateur pour le rendu SVG ;
les exports PDF et Markdown conservent actuellement la source du diagramme. Mettez les libellés contenant de la ponctuation entre guillemets, par exemple `A["Infrastructure (Docker / bare-metal)"]`. Les séquences d'échappement Mermaid utilisent `#quot;` ou `#40;`, sans préfixe HTML `&`. Sur les écrans étroits, faites défiler le diagramme horizontalement ou dépliez sa source.

## Arborescences de fichiers {#file-trees}

Utilisez le bloc d'arborescence de fichiers intégré pour représenter la structure des répertoires. Laissez les noms de fichiers en code en ligne
et les descriptions en Markdown ordinaire. À partir de Lumen 0.4.8, les dossiers avec
des enfants utilisent des contrôles de dépliement natifs accessibles au clavier et sont dépliés par défaut.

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

Le bloc est restitué sous forme de HTML statique. Les listes imbriquées, les noms de fichiers et les annotations restent
lisibles dans la recherche et dans les exports Markdown et PDF ; les fichiers ne sont pas de faux liens.
Il s'agit d'une directive de build Lumen. Prism ResearchEditor la préserve comme source
opaque ; le lecteur autonome ResearchDocument signale une directive inconnue
au lieu d'afficher une arborescence de fichiers.

## Îlots React sélectifs {#selective-react-islands}

Un widget PDX déclare des props littérales. Le point d'entrée client du site enregistre son composant React auprès de `LumenShell` ; le runtime de portail partagé l'active au déclencheur déclaré.

```jsx
<ApiExplorer hydrate="load" />
```

L'[explorateur d'API](../reference/api-index.mdx) de ce site est un îlot fonctionnel alimenté par un inventaire généré des exports publics. Le reste du document reste rendu côté serveur et lisible sans JavaScript.

Les déclencheurs d'activation pris en charge sont `load`, `idle`, `visible`, `interaction`, ainsi que
les déclencheurs d'événements DOM personnalisés (`on<event>`, par ex. `onopen-inspector`, pris en charge par
`setupEventTrigger`).
Les props traversent une frontière JSON stricte partagée entre le SSR et le navigateur via
`@omnitron-dev/lumen-ast/islands` (`MAX_ISLAND_PROPS_BYTES` = `256 KiB`, au maximum
`64` niveaux d'imbrication). Les valeurs non prises en charge, les cycles et les props trop volumineuses
échouent explicitement ; ils ne sont pas convertis silencieusement en d'autres valeurs. Les expressions arbitraires dans un document ne constituent pas du code applicatif. Importez et enregistrez les composants applicatifs dans le point d'entrée client de confiance.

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
`ComponentExample`, son volet Source natif et le contrôle Réinitialiser sont disponibles à partir de Lumen 0.4.8. L'isolation des erreurs d'aperçu, la coloration syntaxique progressive et le point d'entrée `@omnitron-dev/lumen-ast/highlight` nécessitent Lumen 0.4.9 ou ultérieur.
:::

Le volet Source utilise un élément de dépliement natif et reste lisible avant l'hydratation. Réinitialiser remonte l'aperçu tout en gardant la source ouverte ; une erreur de rendu côté client reste confinée à l'aperçu afin que Source et Réinitialiser demeurent disponibles. Le contrôle de copie préserve le texte d'origine, les commentaires et les sauts de ligne. Le [catalogue Prism](../frontend/prism/components.md) utilise ce même cadre.

`CodeBlock` ajoute des couleurs syntaxiques en modes clair et sombre lorsque sa source devient visible. Il s'appuie sur le point d'entrée compatible navigateur `@omnitron-dev/lumen-ast/highlight`, qui exporte `highlightCode(code, language?, { signal? })` et des types littéraux de jetons, et charge à la demande la grammaire du langage demandé. Passer un `AbortSignal` permet de partager le téléchargement de la grammaire entre appelants tout en ignorant la tokenisation lorsqu'une navigation ou un changement de props remplace le bloc (`CodeBlock` transmet automatiquement un signal lié à la portée de l'effet). Le compilateur TypeScript et Twoslash restent en dehors du bundle client. Les langages inconnus restent en texte brut ; un échec de téléchargement de grammaire affiche un statut à côté de la source complète.

À partir de la version 0.4.12, la coloration syntaxique est indépendante de la charge machine. La tokenisation utilise un budget d'entrée déterministe : jusqu'à 2 500 lignes (les 400 premières pour les blocs plus volumineux), 2 048 caractères par ligne et 131 072 caractères au total. Elle s'arrête avant la première ligne dépassant ce budget et conserve cette ligne ainsi que toute la suite de la source dans un unique nœud de texte brut, en préservant exactement les unités de code UTF-16 et les fins de ligne `\n`/`\r\n`/`\r`. La copie conserve toujours l'intégralité de la source d'origine et des fins de ligne. Le contrôleur de copie de `LumenShell` (`DocumentCode`) suit de façon incrémentale la propriété de l'hôte dans une `WeakMap` (les suppressions DOM sans rapport ne réanalysent pas les blocs de code), masque les contrôles de copie dans les zones `contenteditable="true"` et les rétablit lorsque le mode éditable se termine, et met à jour proprement les cibles de copie lorsqu'un élément `<pre>` est remplacé ou déplacé dans `.lumen-doc`.

Les blocs de code prennent également en charge les commentaires de ligne magiques (`parseCodeDirectives` dans
`@omnitron-dev/lumen-ast`) : `[!code highlight]`, `[!code ++]` (ajout dans un diff),
`[!code --]` (suppression dans un diff) et `[!code focus]` dans des commentaires `//`, `#` ou
`/* */`.

## Inspecter les types inférés {#inspect-inferred-types}

Un bloc de code `typescript twoslash` demande une analyse au véritable service de langage TypeScript. L'accent circonflexe pointe vers le symbole de la ligne précédente :

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

L'annotation ci-dessus est générée lors du build de ce site. Il ne s'agit pas d'une étiquette de type rédigée à la main. L'analyse utilise les bibliothèques standard empaquetées du compilateur dans un fichier virtuel autonome ; elle n'exécute pas le code et n'importe pas les dépendances de l'espace de travail de ce site.

## Documents mathématiques {#mathematical-documents}

Les mathématiques en ligne telles que $E = mc^2$ et les équations hors ligne utilisent KaTeX :

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Le point d'entrée client de ce site importe `@omnitron-dev/prism/components/research/styles.css`, si bien que Vite publie la feuille de style mathématique partagée et ses polices avec les autres ressources locales. Aucun CDN de polices n'est requis.

### Environnements mathématiques formels et renvois intelligents {#formal-math-and-smart-refs}

`@omnitron-dev/lumen-ast` prend en charge dix types d'environnements mathématiques formels
(`FORMAL_MATH_ENV_TYPES` : `axiom`, `definition`, `theorem`, `lemma`,
`proposition`, `corollary`, `proof`, `remark`, `example`, `hypothesis`) avec
les attributs `id`, `title`, `status` (`MATH_STATUS_VALUES` : `verified`, `draft`,
`axiom`, `deprecated`), `dependsOn`, `proves`, `number`, `unnumbered`,
`of`/`for` et `access`. `MathNumberingEngine`, `resolveProofLink`,
`generateMathAnchor` et `QED_SYMBOL` assurent la numérotation automatique et
la liaison des preuves entre documents.

Les **renvois intelligents** en ligne (`@<domain>:<target>`, tels que
`@thm:spectral-decomp` ou `@api:CorpusGraph#resolveAnchor`) sont analysés par
`parseSmartRef` et `splitTextWithSmartRefs` (`SMART_REF_PATTERN`) puis résolus
à l'aide du graphe du corpus.

Pour un article, définissez `pdf.paperSections` avec les identifiants de document ou les chemins sources souhaités, puis exécutez :

```bash
lumen pdf --outDir papers
```

La commande génère un PDF par document public sélectionné à l'aide du compilateur Typst hors ligne (`compileTypst(ast, options)` depuis `@omnitron-dev/lumen-ast/typst`). `PdfOptions` / `TypstOptions` configurent `paperSize` (`'a4'` par défaut), `title`, `author`, `date`, `lang`, `fonts`, `abstract`, des données de polices personnalisées `fontData` (jusqu'à `16` fichiers / `32 MiB`), `timeoutMs` (`30_000` par défaut, max `120_000`) et `signal`. Les polices hors ligne embarquées sont `NewCM10-*`, `NewCMMath-Regular.otf` et `DejaVuSansMono.ttf` ; des limites strictes plafonnent la source Typst à `2 MiB`, le PDF généré à `64 MiB`, les équations individuelles à `32 KiB` et la concurrence à `4` workers. Le répertoire de sortie est obligatoire ; une sélection publique vide ou une entrée `pdf.paperSections` inconnue échoue avant la compilation. Les identifiants de document déterminent les noms de fichiers PDF dans ce répertoire ; les chemins absolus et les traversées de répertoire sont rejetés. Les commandes mathématiques non prises en charge échouent explicitement. Les `katexMacros` HTML ne définissent pas de macros PDF ; les blocs de diagrammes conservent leur source dans la sortie PDF.

Utilisez `lumen types --outDir generated` pour exporter les unions TypeScript des identifiants de documents publics, des routes et des identifiants d'objets mathématiques. Un corpus intentionnellement vide produit des unions `never`. Les deux commandes d'export rejettent les erreurs d'analyse syntaxique et remplacent intégralement leur génération précédente via le système de publication vérifié de Lumen. Une compilation échouée préserve la sortie précédente. Utilisez un répertoire dédié pour chaque export, distinct de la sortie du site statique ainsi que de ses répertoires parents ou descendants.

Le répertoire source configuré (`docs` par défaut) doit exister. Il peut être vide, y compris pour un site qui ne contient du contenu que dans `pagesDir` ; un répertoire de pages explicitement configuré doit également exister. Un répertoire manquant constitue une erreur, et non un corpus vide.

## Exécuter un exemple isolé {#run-an-isolated-example}

Cet extrait JavaScript s'exécute dans un worker de navigateur dédié doté d'un runtime QuickJS
sans capacités privilégiées. Il ne dispose d'aucun accès réseau, DOM, système de fichiers ni d'identifiants hôtes. La modification de l'extrait
ne change que cet exemple local ; elle n'appelle aucun service Omnitron.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

L'éditeur ci-dessus démarre avec la valeur littérale `code` issue de ce widget PDX :

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

Exécutez l'expression initiale pour produire `[2, 4, 6]`. Modifiez le multiplicateur et exécutez-la à nouveau. Réinitialisez l'expression en rechargeant la page. Un dépassement de délai ou une expression invalide s'affiche dans la zone de résultat ; une exécution ultérieure démarre une nouvelle session d'exécution.

Les applications intégrant leur propre bac à sable interactif peuvent utiliser `NetronPlayground`
et `executeSandboxedCode` depuis `@omnitron-dev/lumen-ui` (`mode: 'local' | 'server'`,
`execute`, `timeoutMs`, `readOnly`, `snapshot`, `onExecute`).

## Lire du contenu large {#reading-wide-content}

Le code, les tableaux, les diagrammes et la liste des symboles d'API conservent leur propre défilement natif.
Les barres de défilement internes restent fines et s'affichent au survol ou au focus clavier sans
modifier la mise en page. Les modes tactile et à contraste élevé conservent leur visibilité native.
Utilisez la touche Tab pour atteindre un bloc de code, un tableau ou un diagramme, puis les touches fléchées pour faire défiler ; les arborescences
de fichiers utilisent leurs contrôles de déploiement existants. Le HTML statique reste utilisable
sans JavaScript côté client.

Dans un tableau Markdown, la ligne de tirets délimite les en-têtes de colonnes. Ajoutez un deux-points en fin de ligne pour aligner une colonne numérique à droite, ou des deux-points aux deux extrémités pour la centrer. Ce manuel intègre le correctif du moteur de rendu Lumen qui préserve ces choix en HTML et en PDF. Son miroir Markdown conserve l'alignement d'origine. Vous pouvez examiner le tableau dans [la liste des paquets](../reference/packages.md).

## Vérifier le résultat {#verify-the-result}

Exécutez `lumen check` pendant la rédaction, puis compilez et inspectez le résultat réel. Le fait qu'un analyseur accepte un widget ne prouve pas que son composant enregistré s'est bien chargé ; testez-le dans l'aperçu de production. Vérifiez le focus clavier, les fenêtres étroites et les deux thèmes de couleur.

## Points d'entrée programmatiques de l'AST et de l'interface utilisateur {#programmatic-ast-and-ui}

Les outils de build personnalisés, les éditeurs et les îlots interactifs peuvent consommer directement le compilateur
d'AST et les primitives d'interface utilisateur sous-jacents sans passer par la CLI :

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

`projectTextRange(input, leaf, rendered, space, range)` mappe des plages UTF-16 semi-ouvertes
indexées à partir de zéro (`LumenTextRange`) dans les deux sens (`'text'` →
`'source'` ou `'source'` → `'text'`), en n'admettant que la normalisation des fins de ligne CRLF/CR → LF
et en renvoyant `{ kind: 'unavailable', reason }` dès que des positions
sont manquantes, que le texte a été transformé, que les bornes sont invalides ou qu'une limite coupe une
paire CRLF ou de substitution.

| Point d'entrée | Exportations clés |
| --- | --- |
| `@omnitron-dev/lumen-ast` | `parseDocument`, `parseDocumentSync`, `parseSafeFrontmatter`, `toHtmlSsr`, `toHtmlTree`, `toCleanMarkdown`, `toTypst`, `projectTextRange`, `projectDocumentAccess`, `buildTableOfContents`, `computeTocFromNodes`, `slugifyHeading`, `validateFrontmatter`, `createDocumentAccessPredicate`, `renderKaTeX`, `parseTwoslashAnnotations`, `renderCodeBlockHtml`, `sanitizeUrl`, `sanitizeTypstPaperSize`, `escapeTypst`, `LumenMacroRegistry`, `LumenHighlighter`, `getShikiHighlighter`, `defaultHighlighter`, et les gardes de type AST (`isHeading`, `isParagraph`, `isText`, `isCodeBlock`, `isAdmonition`, `isTabs`, `isJsxWidget`, `isMathInline`, `isMathBlock`, `isMathEnvironment`, `isDiagram`, `isSmartRef`, `isFormalMathEnv`) |
| `@omnitron-dev/lumen-ast/execution` & `./execution/limits` | `evaluatePlayground`, `PLAYGROUND_LIMITS` (`codeBytes: 65_536`, `resultBytes: 65_536`, `memoryBytes: 16 MiB`, `timeoutMs: 1850`, `maxTimeoutMs: 5000`) |
| `@omnitron-dev/lumen-ast/typst` | `compileTypst`, `PdfOptions` |
| `@omnitron-dev/lumen-ast/islands` | `serializeIslandProps`, `parseIslandProps`, `parseHydrationTrigger`, `MAX_ISLAND_PROPS_BYTES`, `HydrationTrigger` |
| `@omnitron-dev/lumen-ast/diagrams` | `validateDiagramSource`, `renderDiagramHtml`, `renderDiagramSvg`, `DIAGRAM_LIMITS` |
| `@omnitron-dev/lumen-ast/highlight` | `highlightCode(code, language?, { signal? })`, `tokenizeCode`, `getCodeTokenizer`, `resolveHighlightLanguage` |
| `@omnitron-dev/lumen-ui` | `ApiExplorer` (maintient la sélection au clavier et `aria-activedescendant` bornés aux lignes visibles lors du défilement), `MermaidDiagram`, `NetronPlayground`, `executeSandboxedCode`, `getIslandComponent`, `getLumenDiagramMessages` |
| `@omnitron-dev/lumen-ui/blocks` | `ComponentExample`, `CodeBlock`, `ArticleCover`, `ArticleFeed`, `BacklinksSection`, `HoverReferenceCard`, `MathTheoremBlock`, `PageAgentActions`, `orderArticles` |
| `@omnitron-dev/lumen-ui/runtime` | `LumenShell`, `LumenContext`, `useLumen`, `useLumenLocale`, `PortalIslandHost`, `PortalIslandManager`, `setupTrigger`, `setupLoadTrigger`, `setupIdleTrigger`, `setupVisibleTrigger`, `setupInteractionTrigger`, `setupEventTrigger` |


## Voir aussi {#see-also}

- [Architecture et limites de vérification](./architecture.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Cas d'usage](./use-cases.md)
- [Le build de ce site](./this-site.md)
