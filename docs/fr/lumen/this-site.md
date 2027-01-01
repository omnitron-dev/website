---
id: "fr/lumen/this-site"
slug: "/fr/docs/lumen/this-site"
title: "Comment ce manuel est construit"
description: "Découvrez comment omnitron.dev compile, vérifie et publie ses pages, sa recherche locale et ses exports Markdown."
locale: "fr"
canonicalId: "lumen/this-site"
canonicalSha256: "b9932b08d224ddab"
---

# Comment ce manuel est construit {#how-this-manual-is-built}

Ce dépôt utilise la CLI standard de Lumen. Sa mise en page s’appuie sur les composants de navigation de Lumen et sur l’identité partagée de Prism utilisée par Omnitron Console.

## La chaîne de compilation {#the-build-path}

1. La tâche Xec native `build` exécute Lumen, puis vérifie les routes générées. `lumen.config.ts` déclare les répertoires de documents et de pages, la mise en page SSR, le registre d’îlots partagés et le point d’entrée client.
2. Lumen analyse le corpus, résout les routes publiques et vérifie les liens internes ainsi que les ancres.
3. La projection pour le public fournit le HTML, la recherche et les exports Markdown.
4. Les exemples React enregistrés sont rendus avec le contexte de la page pendant la compilation, y compris les modules paresseux. Vite empaquette le point d’entrée client déclaré ; `LumenShell` conserve l’aperçu statique visible jusqu’à ce que son remplacement interactif soit validé.
5. La génération terminée remplace la sortie précédente une fois son inventaire complet écrit. En cas d’échec de la vérification du contenu, la génération précédente est conservée.

Aucun RPC applicatif n’est requis pour lire ou effectuer une recherche dans ce manuel statique.

Les commandes de compilation, de vérification, d’aperçu, de développement et d’export de corpus chargent le même graphe de projet exécutable, y compris `import.meta.glob` et les imports de sources brutes. Les intégrations programmatiques utilisent `withLumenProject(root, async ({ config, build }) => { ... })` et terminent leur travail avant que cette fonction de rappel ne retourne.

Vite compile ensemble la configuration approuvée, la mise en page et le moteur de rendu. Les composants locaux et les paquets importés partagent les dépendances paires React du projet. Lumen conserve les modules serveur compilés en mémoire pendant les compilations et le démarrage de l’aperçu, y compris les imports paresseux. Cela évite une écriture par bloc JavaScript. Les fichiers publiés, l’inventaire et l’instantané d’aperçu nécessitent tout de même de l’espace disque.

Les ressources du navigateur passent par `clientEntry`, `stylesheets` ou `publicDir`. Le CSS importé par la mise en page serveur ou les exemples enregistrés, y compris ses polices et images relatives, intègre la même génération de sortie vérifiée. Le compilateur préserve les frontières des modules paresseux, de sorte qu’un composant navigateur différé ne soit pas évalué lors de la construction d’un aperçu statique sans rapport. Les imports JavaScript côté serveur d’URL de ressources nécessitent des actifs intégrés ou des URL publiques explicites ; des fichiers générés en conflit font échouer la compilation.

### Précharger la police utilisée par le navigateur {#client-asset-url}

Supposons qu’une feuille de style client fasse référence à `./book.woff2` et que ce fichier se trouve à côté de votre module de mise en page. La compilation client peut le renommer avec un hachage de contenu. Dans la mise en page serveur, demandez à `clientAssetUrl` l’URL générée afin que le préchargement et la feuille de style demandent le même fichier.

```tsx
import type { LumenPageLayoutProps } from '@omnitron-dev/lumen';

export function Layout({ children, clientAssetUrl }: LumenPageLayoutProps) {
  const source = new URL(import.meta.resolve('./book.woff2'));
  const href = clientAssetUrl?.(source);
  return <>
    {href && <link rel="preload" as="font" type="font/woff2"
      crossOrigin="anonymous" href={href} />}
    <main>{children}</main>
  </>;
}
```

Cette recherche n’émet aucun nouveau fichier. L’URL inclut déjà le préfixe de déploiement. Omettez le préchargement si le binaire a été intégré en ligne, si la source correspond à plusieurs sorties, si le fichier est manquant ou si le client ne dispose d’aucune métadonnée de compilation. Dans l’outil réseau du navigateur, filtrez par `woff2` et vérifiez que le préchargement et le CSS partagent la même requête lors d’une visite à froid.

Pour des feuilles de style serveur et client identiques dans le même répertoire d’actifs, Lumen peut réutiliser une seule URL aux deux emplacements. Conserver les deux liens préserve la cascade. Des répertoires différents peuvent résoudre les URL relatives différemment, ces ressources restent donc séparées.

Lumen collecte également l’[initialiseur de thème](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) et le [positionnement de la barre latérale](../frontend/prism/components.md#sidebar-position) de Prism lors du rendu d’une page. Aucun des deux ne nécessite un second script sur le site.

### Remplacer une génération complète {#replace-generation}

La publication persiste un petit journal de récupération avant de déplacer la sortie précédente. Après une interruption, la compilation ou l’exécution de `serve` suivante vérifie la propriété et les hachages des fichiers avant de conserver la nouvelle génération complète ou de restaurer la précédente dans son intégralité. `lumen serve` maintient un instantané vérifié jusqu’à l’arrêt ; redémarrez-le pour prévisualiser une compilation ultérieure. Ne pointez pas un autre serveur de développement vers la sortie mutable pendant une recompilation. Il s’agit d’un remplacement de répertoire récupérable sur un système de fichiers local macOS ou Linux, avec une brève fenêtre lors du renommage ; la publication sous Windows n’est pas prise en charge.

## Ce qui est interactif {#what-is-interactive}

- L’en-tête ouvre la boîte de dialogue de recherche locale de Lumen.
- Les exemples Prism ordinaires incluent leur aperçu initial et leur source dans le HTML statique. Leurs contrôles s’activent lorsque les gestionnaires sont prêts. Les exemples immédiats laissent le chargement asynchrone atteindre la limite externe de Lumen, qui conserve l’aperçu statique complet ; ils ne le remplacent pas par un espace réservé de chargement. Les exemples nécessitant des bibliothèques réservées au navigateur proposent explicitement **Charger l’exemple**, au lieu d’échouer silencieusement pendant la compilation.
- L’[explorateur d’architecture Lumen](./architecture.md#explore-the-pipeline) affiche des sorties reproductibles du compilateur et du corpus ainsi qu’une véritable interaction React locale, en utilisant le même registre d’exemples Prism.
- L’index des API filtre les symboles publics générés par paquet, chemin d’import et type.
- Le guide de rédaction exécute du JavaScript modifiable dans un worker QuickJS borné et affiche un diagramme Mermaid avec le véritable moteur du navigateur.
- Les annotations de type et la mise en forme mathématique sont générées lors de la compilation et restent lisibles sans JavaScript.
- Le menu de thème propose Clair, Sombre et Système. Il mémorise le mode sélectionné ; Système suit les changements de préférence du système d’exploitation. Les jetons de couleur partagés s’appliquent avant le montage du client, et PrismProvider gère les mises à jour de thème en direct.
- La marque d’en-tête se déploie au survol ou au focus clavier, puis revient à son état initial. Elle reste immobile lorsque la réduction des animations est demandée.
- L’inventaire des API n’est récupéré que lorsque son îlot est présent sur la page.
- La section active suit le document sur ordinateur et sur mobile. Le fil d’Ariane renvoie vers les pages parentes publiées. Sur un écran étroit, **Sur cette page** ouvre les liens de section et l’export Markdown. Les pages sans sections proposent **Options de la page**.
- Précédent et Suivant suivent le menu de gauche dans l’ordre de lecture. Lorsqu’un lien franchit une limite de catégorie, la ligne de direction indique la catégorie de destination.
- La navigation et le contenu des pages restent des liens ordinaires et du HTML statique. Les contrôles de thème et de recherche s’activent une fois leurs gestionnaires clients prêts ; le document et la navigation restent utilisables sans JavaScript.

L’inventaire des API est généré à partir des manifestes de paquets publics et des ré-exports TypeScript. Il vérifie que chaque point d’entrée dispose d’un guide ; il ne prouve pas que chaque comportement possède un exemple complet.

## Une page pour les humains et les outils {#a-page-for-people-and-tools}

Les onglets interactifs de format de lecture et les liens directs vers les miroirs Markdown dans cette section nécessitent Lumen 0.4.8 ou une version ultérieure.

Choisissez un format pour le guide de rédaction. Les trois liens font partie du document statique. Utilisez les touches fléchées pour changer d’onglet, ou Début et Fin pour accéder directement à l’une des extrémités.

:::tabs{label="Formats de lecture publics"}
:::tab{label="HTML" value="html"}
Utilisez le [guide de rédaction](./authoring.md) pour essayer le diagramme et l’espace de test.
:::
:::tab{label="Markdown" value="markdown"}
Lisez le [guide de rédaction au format Markdown](/fr/docs/lumen/authoring.md) pour réutiliser son texte et son code.
:::
:::tab{label="Index pour agents" value="agents"}
Trouvez les documents publics dans l’[index pour agents](https://omnitron.dev/llms.txt).
:::
:::

Le Markdown ci-dessous produit ce groupe. Ajoutez un `syncKey` partagé à plusieurs groupes d’une même page lorsque le même choix doit suivre le lecteur. Attribuez la même `value` aux choix correspondants.

```markdown
:::tabs{label="Public reading formats"}
:::tab{label="HTML" value="html"}
Use the [authoring guide](./authoring.md) to try the diagram and playground.
:::
:::tab{label="Markdown" value="markdown"}
Read the [authoring guide as Markdown](/docs/lumen/authoring.md) to reuse its text and code.
:::
:::tab{label="Agent index" value="agents"}
Find public documents in the [agent index](https://omnitron.dev/llms.txt).
:::
:::
```

## Préserver les liens publics {#preserving-public-links}

La migration enregistre l’inventaire des routes et des ancres du site précédent dans `migration/url-contract.json`. La validation compare la nouvelle sortie à ce contrat et vérifie les liens internes dans le HTML émis, y compris les cibles de fragments. Les modifications de contenu doivent conserver les ancres utiles à l’extérieur ou fournir une redirection explicite et vérifiée.

### Paquets de mise en page, de recherche et de migration {#layout-search-and-migration-packages}

Ce site compose son enveloppe de page et sa recherche locale à partir de `@omnitron-dev/lumen-ui` et préserve la parité des routes Docusaurus avec `@omnitron-dev/lumen-migrate` :

| Point d’entrée | Exports principaux |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `resolveSearchSelection` (`LumenSearchTarget`, `LumenSearchSelection`), `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages` (inclut `translationMissing` et `sectionMissing` dans l’ensemble des 8 catalogues intégrés), `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `loadDocusaurusConfigFromDir`, `parseConfigFile`, `parseSidebarsFile`, `parseDocusaurusConfigContent`, `parseDocusaurusSidebarsContent`, `convertSidebarItem`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `crawlDocumentationDirectory`, `compareUrlArrays`, `normalizeUrl`, `normalizeAnchor`, `formatParityReport` |

Exécutez `@omnitron-dev/lumen-migrate` en ligne de commande pour convertir un corpus Docusaurus existant et vérifier la parité exacte des routes et des ancres :

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

**Contrat de migration et limites de sécurité (`@omnitron-dev/lumen-migrate`) :**

- **Mise en zone de transit et propriété de la cible :** `docusaurus` convertit d’abord les fichiers dans un répertoire privé `.lumen-migrate-stage-*` et vérifie la parité des routes et des ancres avant de revendiquer exclusivement un `targetDir` **inexistant** (`mkdir` en mode `0700` ; les répertoires existants — même vides — et les liens symboliques sont refusés, et le répertoire parent doit déjà exister). La copie dans `targetDir` n’est **pas** un échange atomique de répertoire : une copie échouée conserve à la fois le chemin de transit et toute cible incomplète revendiquée pour inspection par l’opérateur. La source et la cible doivent être des chemins physiques distincts et sans chevauchement ; la source reste en lecture seule.
- **Périmètre et limites de conversion :** Sélectionne `<sourceDir>/docs` lorsqu’il est présent (sinon `<sourceDir>`), convertit les fichiers `.md`/`.mdx`/`.pdx` en `.pdx` et copie les autres actifs octet par octet. L’analyse de la configuration et des barres latérales est strictement statique — les expressions JS/TS dynamiques échouent explicitement, et les composants React personnalisés, plugins, thèmes ainsi que `package.json` ne sont pas convertis. Les bornes d’admission (`DOCUMENTATION_LIMITS`) plafonnent les entrées à `10,000` éléments, `64` niveaux de répertoire, `16 MiB` par fichier et `128 MiB` au total. `verify` quitte avec le code `1` en cas de route manquante ou de divergence de parité d’ancre. Les types exportés principaux incluent `MigrationOptions`, `MigrationResult`, `ParityReport`, `ConvertedLumenConfig`, `DocusaurusConfigInput`, `CrawledProjectUrls` et l’union `SidebarItem` (`SidebarDocItem`, `SidebarCategoryItem`, `SidebarLinkItem`, `SidebarAutogeneratedItem`).

## Fonctionnement des guides interactifs {#interactive-guides}

La [visite guidée HTTP](../getting-started/quickstart.md#inside-the-call) utilise deux appels capturés provenant du SDK publié. Les deux s’adressent au même service Titan local. Seule la version demandée par le client change. La page peut afficher la requête, la réponse et les identifiants correspondants sans API active.

Le [générateur de commandes de pile](../omnitron/cli.md#inspect-one-stack) met en forme les noms et les options en lecture seule dans le navigateur. Lumen rend un exemple sur le serveur, puis active les contrôles lorsque vous les atteignez. La mise en page utilise la palette Prism partagée, la navigation par titres et les contrôles de copie. Les styles SSR courants sont dotés d’une empreinte une fois par compilation. Les extraits de code ordinaires omettent les enveloppes de ligne supplémentaires, tandis que les exemples annotés les conservent.

## Source et distribution {#source-and-distribution}

Le site web et le framework résident dans des dépôts séparés. Les lecteurs peuvent utiliser le HTML,
le Markdown et l'index d'agents sans compte. Le build Pages télécharge
les paquets de manière anonyme depuis le [registre Omnitron](../getting-started/package-registry.md).
Il vérifie les archives du gestionnaire de paquets par rapport à leurs fichiers de verrouillage et contrôle
les versions verrouillées des paquets avec OSV. Seule la sortie statique acceptée est publiée sur Pages.

La CI installe les versions publiées
de Lumen et Prism à partir du fichier de verrouillage du site web, puis vérifie la documentation
par rapport au commit Omni exact enregistré dans `src/data/api-index.json`. Ce commit
peut inclure des API de plateforme plus récentes, mais doit déjà être disponible sur GitHub avant
que le site web ne soit poussé. L'index d'API utilise la même révision pour les liens de
déclaration. Une vérification locale réussie des sources ne garantit pas que la CI puisse le récupérer.

Utilisez le workflow habituel du SDK Omnitron pour un checkout de développement et les versions
de paquets publiées pour la distribution. Une version candidate du SDK non publiée doit être
qualifiée explicitement ; un lien de dépendance local ne constitue pas la preuve d'une installation
reproductible depuis le registre. Les exemples interactifs doivent fonctionner avec le moteur de rendu verrouillé.

Consultez [contribuer](../community/contributing.md) pour le workflow du projet et [compatibilité](../reference/compatibility.md) pour les versions prises en charge.


## Voir aussi {#see-also}

- [Architecture de Lumen](./architecture.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Comparaison technique](./comparison.md)
- [Rédaction](./authoring.md)
