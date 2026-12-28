---
id: "fr/lumen/this-site"
slug: "/fr/docs/lumen/this-site"
title: "Comment ce manuel est construit"
description: "Découvrez comment omnitron.dev compile, vérifie et publie ses pages, sa recherche locale et ses exports Markdown."
locale: "fr"
canonicalId: "lumen/this-site"
canonicalSha256: "bd5c28a7a50e36d9"
---

# Comment ce manuel est construit {#how-this-manual-is-built}

Ce dépôt utilise l’interface en ligne de commande standard de Lumen. Sa mise en page repose sur les composants de navigation de Lumen et sur l’identité visuelle partagée Prism utilisée par Omnitron Console.

## Le processus de compilation {#the-build-path}

1. La tâche native Xec `build` exécute Lumen, puis vérifie les routes générées. `lumen.config.ts` déclare les répertoires des documents et des pages, la mise en page SSR, le registre d’îlots partagé et le point d’entrée client.
2. Lumen analyse le corpus, résout les routes publiques et vérifie les liens internes et les ancres.
3. La projection d’audience publique fournit les exports HTML, de recherche et Markdown.
4. Les exemples React enregistrés sont rendus avec le contexte de la page lors de la compilation, y compris les modules chargés paresseusement. Vite assemble le point d’entrée client déclaré ; `LumenShell` maintient l’aperçu statique visible jusqu’à ce que son remplacement interactif soit validé.
5. La génération terminée remplace la sortie précédente une fois son inventaire complet écrit. En cas d’échec d’une vérification de contenu, la génération précédente est conservée.

Aucun appel RPC applicatif n’est requis pour lire ou effectuer une recherche dans ce manuel statique.

Les commandes de compilation, de vérification, d’aperçu, de développement et d’export de corpus chargent le même graphe de projet exécutable, incluant `import.meta.glob` et les imports de sources brutes. Les intégrations programmatiques utilisent `withLumenProject(root, async ({ config, build }) => { ... })` et terminent leur travail avant le retour de cette fonction de rappel.

Vite compile ensemble la configuration de confiance, la mise en page et le moteur de rendu. Les composants locaux et les paquets importés partagent les dépendances paires React du projet. Lumen conserve les modules serveur compilés en mémoire pendant les compilations et le démarrage de l’aperçu, y compris les imports paresseux. Cela évite une écriture disque par fragment JavaScript. Les fichiers publiés, l’inventaire et l’instantané d’aperçu nécessitent toutefois de l’espace disque.

Les ressources navigateur entrent via `clientEntry`, `stylesheets` ou `publicDir`. Le CSS importé par la mise en page serveur ou les exemples enregistrés, y compris ses polices et images relatives, rejoint la même génération de sortie vérifiée. Le compilateur préserve les frontières des modules paresseux, si bien qu’un composant navigateur différé n’est pas évalué lors de la compilation d’un aperçu statique sans rapport. Les imports JavaScript côté serveur d’URL de ressources requièrent des ressources en ligne ou des URL publiques explicites ; des fichiers générés en conflit font échouer la compilation.

### Précharger la police utilisée par le navigateur {#client-asset-url}

Supposons qu’une feuille de style client fasse référence à `./book.woff2` et que ce fichier se trouve à côté de votre module de mise en page. La compilation client peut le renommer avec un hachage de contenu. Dans la mise en page serveur, demandez l’URL générée à `clientAssetUrl` afin que le préchargement et la feuille de style demandent le même fichier.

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

Cette recherche n’émet aucun nouveau fichier. L’URL inclut déjà le préfixe de déploiement. Omettez le préchargement si le binaire a été intégré en ligne, si la source correspond à plusieurs sorties, si le fichier est manquant ou si le client ne dispose d’aucune métadonnée de compilation. Dans l’onglet réseau du navigateur, filtrez par `woff2` et vérifiez que le préchargement et le CSS partagent une seule requête lors d’une première visite à froid.

Pour des feuilles de style serveur et client identiques dans le même répertoire de ressources, Lumen peut réutiliser une seule URL aux deux emplacements. Conserver les deux liens préserve la cascade. Des répertoires différents peuvent résoudre les URL relatives différemment, c’est pourquoi ces ressources restent séparées.

Lumen collecte également l’[initialiseur de thème](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) et le [positionnement de la barre latérale](../frontend/prism/components.md#sidebar-position) de Prism lors du rendu d’une page. Ni l’un ni l’autre ne nécessite de second script de site.

### Remplacer une génération complète {#replace-generation}

La publication persiste un petit journal de récupération avant de déplacer la sortie précédente. Après une interruption, la compilation ou l’exécution suivante vérifie la propriété et les hachages des fichiers avant de conserver la nouvelle génération complète ou de restaurer la précédente. `lumen serve` conserve un instantané vérifié jusqu’à l’arrêt ; redémarrez-le pour prévisualiser une compilation ultérieure. Ne pointez aucun autre serveur de développement vers la sortie mutable pendant une recompilation. Il s’agit d’un remplacement de répertoire récupérable sur un système de fichiers local macOS ou Linux, avec une brève fenêtre lors du renommage ; la publication sous Windows n’est pas prise en charge.

## Ce qui est interactif {#what-is-interactive}

- L’en-tête ouvre la boîte de dialogue de recherche locale de Lumen.
- Les exemples Prism ordinaires incluent leur aperçu initial et leur code source dans le HTML statique. Leurs contrôles s’activent lorsque les gestionnaires sont prêts. Les exemples immédiats laissent le chargement asynchrone atteindre la frontière externe de Lumen, qui conserve l’aperçu statique complet ; ils ne le remplacent pas par un espace réservé de chargement. Les exemples nécessitant des bibliothèques exclusives au navigateur proposent explicitement **Charger l’exemple**, au lieu d’échouer silencieusement lors de la compilation.
- L’[explorateur d’architecture Lumen](./architecture.md#explore-the-pipeline) affiche des sorties reproductibles du compilateur et du corpus ainsi qu’une véritable interaction React locale, en utilisant le même registre d’exemples Prism.
- L’index d’API filtre les symboles publics générés par paquet, chemin d’import et type.
- Le guide de rédaction exécute du JavaScript modifiable dans un worker QuickJS borné et effectue le rendu d’un diagramme Mermaid avec le véritable moteur du navigateur.
- Les annotations de type et la composition mathématique sont générées pendant la compilation et restent lisibles sans JavaScript.
- Le menu de thème propose Clair, Sombre et Système. Il mémorise le mode sélectionné ; Système suit les changements de préférence du système d’exploitation. Les jetons de couleur partagés s’appliquent avant le montage du client, et PrismProvider gère les mises à jour de thème en direct.
- La marque d’en-tête se déploie au survol ou au focus clavier, puis revient à sa position initiale. Elle reste immobile lorsque la réduction des animations est demandée.
- L’inventaire d’API n’est récupéré que lorsque son îlot est présent sur la page.
- La section active suit le document sur ordinateur et mobile. Le fil d’Ariane pointe vers les pages parentes publiées. Sur écran étroit, **Sur cette page** ouvre les liens de section et l’export Markdown. Les pages sans sections proposent **Options de la page**.
- Précédent et Suivant suivent le menu de gauche dans l’ordre de lecture. Lorsqu’un lien franchit une limite de catégorie, la ligne de direction indique la catégorie de destination.
- La navigation et le contenu des pages restent des liens ordinaires et du HTML statique. Les contrôles de thème et de recherche s’activent une fois leurs gestionnaires clients prêts ; le document et la navigation restent utilisables sans JavaScript.

L’inventaire d’API est généré à partir des manifestes publics des paquets et des réexportations TypeScript. Il vérifie que chaque point d’entrée possède un guide ; il ne prouve pas que chaque comportement dispose d’un exemple complet.

## Une page pour les humains et les outils {#a-page-for-people-and-tools}

Les onglets interactifs de format de lecture et les liens directs vers le miroir Markdown de cette section nécessitent Lumen 0.4.8 ou une version ultérieure.

Choisissez un format pour le guide de rédaction. Les trois liens font partie du document statique. Utilisez les touches fléchées pour changer d’onglet, ou Début et Fin pour accéder directement à l’une ou l’autre extrémité.

:::tabs{label="Formats de lecture publics"}
:::tab{label="HTML" value="html"}
Utilisez le [guide de rédaction](./authoring.md) pour essayer le diagramme et le bac à sable.
:::
:::tab{label="Markdown" value="markdown"}
Lisez le [guide de rédaction au format Markdown](/fr/docs/lumen/authoring.md) pour réutiliser son texte et son code.
:::
:::tab{label="Index d’agents" value="agents"}
Trouvez les documents publics dans l’[index d’agents](https://omnitron.dev/llms.txt).
:::
:::

Le Markdown ci-dessous produit ce groupe. Ajoutez une clé `syncKey` partagée à plusieurs groupes d’une même page lorsque le même choix doit suivre le lecteur. Attribuez la même `value` aux choix correspondants.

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

La migration enregistre l’inventaire des routes et des ancres du site précédent compilé dans `migration/url-contract.json`. La validation compare la nouvelle sortie à ce contrat et vérifie les liens internes dans le HTML généré, y compris les cibles de fragments. Les modifications de contenu doivent conserver les ancres utiles depuis l’extérieur ou fournir une redirection explicite validée.

### Paquets de mise en page, de recherche et de migration {#layout-search-and-migration-packages}

Ce site compose l’enveloppe de ses pages et sa recherche locale à partir de `@omnitron-dev/lumen-ui` et préserve la parité de routage Docusaurus avec `@omnitron-dev/lumen-migrate` :

| Point d’entrée | Exportations clés |
| --- | --- |
| `@omnitron-dev/lumen-ui/layout` | `DocLayout`, `DocPagination`, `DocSectionNav`, `LumenNavbar`, `LumenFooter`, `staticPageLinkProps`, `enhanceCurrentPageLinks`, `preventCurrentPageNavigation` |
| `@omnitron-dev/lumen-ui/search` | `LumenSearchDialog`, `LumenSearchDialogContent`, `PagefindAdapter`, `NetronAdapter`, `getLumenSearchMessages`, `parseSearchSnippet`, `sanitizeSearchResultUrl` |
| `@omnitron-dev/lumen-migrate` & `./cli` | `runLumenMigrateCli`, `migrateMarkdownToPdx`, `transformCallouts`, `stripThemeImports`, `resolveLinks`, `convertDocusaurusConfig`, `convertDocusaurusSidebars`, `autogenerateSidebarForDir`, `extractKatexMacrosFromConfig`, `verifyUrlAndAnchorParity`, `compareDirectories`, `formatParityReport` |

Exécutez `@omnitron-dev/lumen-migrate` en ligne de commande pour convertir un corpus Docusaurus existant avec une préparation atomique et vérifier la parité exacte des routes et des ancres :

```bash
lumen-migrate docusaurus <sourceDir> <targetDir> [--json]
lumen-migrate verify <source> <target> [--json]
```

## Fonctionnement des guides interactifs {#interactive-guides}

La [visite guidée HTTP](../getting-started/quickstart.md#inside-the-call) utilise deux appels capturés issus du SDK publié. Tous deux s’adressent au même service Titan local. Seule la version demandée par le client change. La page peut afficher la requête, la réponse et les identifiants correspondants sans API active.

Le [générateur de commandes de pile](../omnitron/cli.md#inspect-one-stack) met en forme les noms et les options en lecture seule dans le navigateur. Lumen effectue le rendu d’un exemple sur le serveur, puis active les contrôles lorsque vous les atteignez. La mise en page utilise la palette Prism partagée, la navigation par titres et les contrôles de copie. Les styles SSR communs reçoivent une empreinte une seule fois par compilation. Les blocs de code ordinaires omettent les enveloppes de ligne supplémentaires, tandis que les exemples annotés les conservent.

## Code source et distribution {#source-and-distribution}

Le site web et le framework résident dans des dépôts distincts. Les lecteurs peuvent utiliser les versions HTML, Markdown et l’index d’agents sans compte. La compilation Pages télécharge les paquets de manière anonyme depuis le [registre Omnitron](../getting-started/package-registry.md). Elle vérifie les archives du gestionnaire de paquets par rapport à leurs fichiers de verrouillage et contrôle les versions verrouillées avec OSV. Seule la sortie statique acceptée est déployée sur Pages.

L’intégration continue installe les versions publiées de Lumen et de Prism à partir du fichier de verrouillage du site web, puis vérifie la documentation par rapport au commit Omni exact enregistré dans `src/data/api-index.json`. Ce commit peut inclure des API de plateforme plus récentes, mais il doit déjà être disponible sur GitHub avant le push du site web. L’index d’API utilise la même révision pour les liens de déclaration. Une vérification locale réussie des sources ne garantit pas que l’intégration continue puisse la récupérer.

Utilisez le flux de travail habituel du SDK Omnitron pour un environnement de développement local et les versions publiées des paquets pour la distribution. Une version candidate non publiée du SDK doit être qualifiée explicitement ; un lien de dépendance local ne constitue pas une preuve d’installation reproductible depuis le registre. Les exemples interactifs doivent fonctionner avec le moteur de rendu verrouillé.

Consultez [contribuer](../community/contributing.md) pour le flux de travail du projet et [compatibilité](../reference/compatibility.md) pour les versions prises en charge.

## Voir aussi {#see-also}

- [Architecture de Lumen](./architecture.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Comparaison technique](./comparison.md)
- [Rédaction](./authoring.md)
