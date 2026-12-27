---
id: "fr/lumen/this-site"
slug: "/fr/docs/lumen/this-site"
title: "Comment ce manuel est construit"
description: "Découvrez comment omnitron.dev construit, vérifie et publie ses pages, sa recherche locale et ses exports Markdown."
locale: "fr"
canonicalId: "lumen/this-site"
canonicalSha256: "b7bdf30933c84ff5"
---

# Comment ce manuel est construit {#how-this-manual-is-built}

Ce dépôt utilise la CLI standard de Lumen. Sa mise en page s'appuie sur les composants de navigation de Lumen et sur l'identité visuelle partagée de Prism utilisée par Omnitron Console.

## Le processus de build {#the-build-path}

1. La tâche Xec native `build` exécute Lumen, puis vérifie les routes générées. `lumen.config.ts` déclare les répertoires de documents et de pages, la mise en page SSR, le registre partagé d'îlots et le point d'entrée client.
2. Lumen analyse le corpus, résout les routes publiques et vérifie les liens internes ainsi que les ancres.
3. La projection destinée au public fournit le HTML, la recherche et les exports Markdown.
4. Les exemples React enregistrés sont rendus avec le contexte de la page pendant le build, y compris les modules chargés paresseusement. Vite regroupe le point d'entrée client déclaré ; `LumenShell` maintient l'aperçu statique visible jusqu'à ce que son remplacement interactif soit validé.
5. Une fois terminée, la nouvelle génération remplace la sortie précédente après l'écriture de son inventaire complet. Si une vérification de contenu échoue, la génération précédente est conservée.

Aucun RPC applicatif n'est nécessaire pour lire ce manuel statique ou y effectuer des recherches.

Les commandes de build, de vérification, d'aperçu, de développement et d'export de corpus chargent le même graphe de projet exécutable, y compris `import.meta.glob` et les imports de sources brutes. Les intégrations programmatiques utilisent `withLumenProject(root, async ({ config, build }) => { ... })` et terminent leur traitement avant le retour de ce callback.

Vite compile ensemble la configuration de confiance, la mise en page et le moteur de rendu. Les composants locaux et les paquets importés partagent les dépendances paires React du projet. Lumen conserve les modules serveur compilés en mémoire pendant les builds et au démarrage de l'aperçu, y compris les imports paresseux. Cela évite une écriture disque par fragment JavaScript. Les fichiers publiés, l'inventaire et l'instantané d'aperçu nécessitent néanmoins de l'espace disque.

Les ressources du navigateur entrent par `clientEntry`, `stylesheets` ou `publicDir`. Le CSS importé par la mise en page serveur ou les exemples enregistrés, y compris ses polices et images relatives, intègre la même génération de sortie vérifiée. Le compilateur préserve les frontières des modules paresseux, de sorte qu'un composant navigateur différé n'est pas évalué lors de la construction d'un aperçu statique sans rapport. Les imports JavaScript côté serveur d'URL de ressources nécessitent des actifs en ligne ou des URL publiques explicites ; des fichiers émis en conflit font échouer le build.

### Précharger la police que le navigateur utilisera {#client-asset-url}

Supposons qu'une feuille de style client fasse référence à `./book.woff2` et que ce fichier se trouve à côté de votre module de mise en page. Le build client peut le renommer avec un hachage de contenu. Dans la mise en page serveur, demandez l'URL émise à `clientAssetUrl` afin que le préchargement et la feuille de style demandent le même fichier.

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

Cette recherche n'émet aucun nouveau fichier. L'URL inclut déjà le préfixe de déploiement. Omettez le préchargement si le binaire a été intégré en ligne, si la source correspond à plusieurs sorties, si le fichier est manquant ou si le client ne dispose pas de métadonnées de build. Dans le panneau réseau du navigateur, filtrez par `woff2` et vérifiez que le préchargement et le CSS partagent une même requête lors d'une première visite à froid.

Pour des feuilles de style serveur et client identiques situées dans le même répertoire d'actifs, Lumen peut réutiliser une même URL aux deux emplacements. Conserver les deux liens préserve la cascade. Des répertoires différents peuvent résoudre les URL relatives différemment, ces ressources restent donc séparées.

Lumen collecte également l'[initialiseur de thème](../frontend/prism/theme.md#flash-of-wrong-theme-prevention-ssr) et le [positionnement de la barre latérale](../frontend/prism/components.md#sidebar-position) de Prism lors du rendu d'une page. Aucun des deux ne nécessite un second script de site.

### Remplacer une génération complète {#replace-generation}

La publication enregistre un petit journal de récupération avant de déplacer la sortie précédente. Après une interruption, la commande build ou serve suivante vérifie la propriété et les hachages de fichiers avant de conserver la nouvelle génération complète ou de restaurer la précédente. `lumen serve` conserve un instantané vérifié jusqu'à son arrêt ; redémarrez-le pour prévisualiser un build ultérieur. Ne pointez pas un autre serveur de développement vers la sortie mutable pendant une reconstruction. Il s'agit d'un remplacement de répertoire récupérable sur un système de fichiers local macOS ou Linux, avec une brève fenêtre de renommage ; la publication sous Windows n'est pas prise en charge.

## Ce qui est interactif {#what-is-interactive}

- L'en-tête ouvre la boîte de dialogue de recherche locale de Lumen.
- Les exemples Prism ordinaires incluent leur aperçu initial et leur code source dans le HTML statique. Leurs contrôles s'activent lorsque les gestionnaires sont prêts. Les exemples immédiats laissent le chargement asynchrone remonter jusqu'à la frontière externe de Lumen, qui conserve l'aperçu statique complet ; ils ne le remplacent pas par un indicateur de chargement. Les exemples nécessitant des bibliothèques réservées au navigateur proposent explicitement **Charger l'exemple**, au lieu d'échouer silencieusement pendant le build.
- L'[explorateur d'architecture Lumen](./architecture.md#explore-the-pipeline) affiche des sorties reproductibles du compilateur et du corpus ainsi qu'une véritable interaction React locale, en utilisant le même registre d'exemples Prism.
- L'index d'API filtre les symboles publics générés par paquet, chemin d'import et catégorie.
- Le guide de rédaction exécute du JavaScript modifiable dans un worker QuickJS borné et effectue le rendu d'un diagramme Mermaid avec le moteur réel du navigateur.
- Les annotations de type et la composition mathématique sont générées pendant le build et restent lisibles sans JavaScript.
- Le menu de thème propose Clair, Sombre et Système. Il mémorise le mode sélectionné ; Système suit les changements de préférence du système d'exploitation. Les jetons de couleur partagés s'appliquent avant le montage côté client, et PrismProvider gère les mises à jour de thème en direct.
- L'emblème de l'en-tête se déploie au survol ou au focus clavier, puis revient à sa position initiale. Il reste immobile lorsque la réduction des animations est demandée.
- L'inventaire d'API n'est récupéré que lorsque son îlot est présent sur la page.
- La section active suit le document sur ordinateur et sur mobile. Le fil d'Ariane pointe vers les pages parentes publiées. Sur un écran étroit, **Sur cette page** ouvre les liens vers les sections et l'export Markdown. Les pages sans sections proposent **Options de la page**.
- Précédent et Suivant suivent le menu de gauche dans l'ordre de lecture. Lorsqu'un lien franchit une limite de catégorie, la ligne de direction indique la catégorie de destination.
- La navigation et le contenu des pages restent de simples liens et du HTML statique. Les contrôles de thème et de recherche s'activent une fois leurs gestionnaires clients prêts ; le document et la navigation demeurent utilisables sans JavaScript.

L'inventaire d'API est généré à partir des manifestes publics des paquets et des réexports TypeScript. Il vérifie que chaque point d'entrée dispose d'un guide ; il ne prouve pas que chaque comportement possède un exemple complet.

## Une page pour les humains et les outils {#a-page-for-people-and-tools}

Les onglets interactifs de format de lecture et les liens directs vers le miroir Markdown de cette section nécessitent Lumen 0.4.8 ou une version ultérieure.

Choisissez un format pour le guide de rédaction. Les trois liens font partie du document statique. Utilisez les touches fléchées pour changer d'onglet, ou Début et Fin pour aller à l'une ou l'autre extrémité.

:::tabs{label="Formats de lecture publics"}
:::tab{label="HTML" value="html"}
Utilisez le [guide de rédaction](./authoring.md) pour essayer le diagramme et le bac à sable.
:::
:::tab{label="Markdown" value="markdown"}
Lisez le [guide de rédaction en Markdown](/fr/docs/lumen/authoring.md) pour en réutiliser le texte et le code.
:::
:::tab{label="Index des agents" value="agents"}
Consultez les documents publics dans l'[index des agents](https://omnitron.dev/llms.txt).
:::
:::

Le Markdown ci-dessous produit ce groupe. Ajoutez un `syncKey` partagé à plusieurs groupes sur une même page lorsque le même choix doit suivre le lecteur. Attribuez la même `value` aux choix correspondants.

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

La migration enregistre l'inventaire des routes et des ancres du site compilé précédent dans `migration/url-contract.json`. La validation compare la nouvelle sortie à ce contrat et vérifie les liens internes dans le HTML émis, y compris les cibles de fragments. Les modifications de contenu doivent conserver les ancres utiles à l'extérieur ou fournir une redirection explicite validée.

## Fonctionnement des guides interactifs {#interactive-guides}

La [présentation HTTP pas à pas](../getting-started/quickstart.md#inside-the-call) utilise deux appels capturés provenant du SDK publié. Tous deux s'adressent au même service Titan local. Seule la version demandée par le client change. La page peut ainsi afficher la requête, la réponse et les identifiants correspondants sans API active.

Le [générateur de commandes de pile](../omnitron/cli.md#inspect-one-stack) met en forme les noms et les options en lecture seule dans le navigateur. Lumen effectue le rendu d'un exemple sur le serveur, puis active les contrôles lorsque vous y accédez. La mise en page utilise la palette partagée de Prism, la navigation par titres et les contrôles de copie. Les styles SSR communs reçoivent une empreinte une fois par build. Les listes de code ordinaires omettent les enveloppes de ligne supplémentaires, tandis que les exemples annotés les conservent.

## Sources et distribution {#source-and-distribution}

Le site web et le framework constituent des dépôts distincts. Les lecteurs peuvent utiliser le HTML, le Markdown et l'index des agents sans compte. Le build Pages télécharge les paquets de manière anonyme depuis le [registre Omnitron](../getting-started/package-registry.md). Il vérifie les archives du gestionnaire de paquets par rapport à leurs fichiers de verrouillage et contrôle les versions verrouillées avec OSV. Seule la sortie statique acceptée est envoyée vers Pages.

L'intégration continue installe les versions publiées de Lumen et Prism depuis le fichier de verrouillage du site web, puis vérifie la documentation par rapport au commit Omni exact enregistré dans `src/data/api-index.json`. Ce commit peut inclure des API de plateforme plus récentes, mais il doit déjà être disponible sur GitHub avant que le site web ne soit poussé. L'index d'API utilise la même révision pour les liens de déclaration. Une vérification locale réussie des sources ne garantit pas que l'intégration continue puisse les récupérer.

Utilisez le workflow normal du SDK Omnitron pour un clone de développement et des versions de paquets publiées pour la distribution. Une version candidate non publiée du SDK doit être qualifiée explicitement ; un lien de dépendance local ne constitue pas la preuve d'une installation reproductible depuis le registre. Les exemples en direct doivent fonctionner avec le moteur de rendu verrouillé.

Consultez [contribuer](../community/contributing.md) pour le workflow du projet et [compatibilité](../reference/compatibility.md) pour les versions prises en charge.

## Voir aussi {#see-also}

- [Architecture de Lumen](./architecture.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Comparaison technique](./comparison.md)
- [Rédaction](./authoring.md)
