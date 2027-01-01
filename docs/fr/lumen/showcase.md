---
id: "fr/lumen/showcase"
slug: "/fr/docs/lumen/showcase"
title: "Vitrine Lumen"
description: "Testez des exemples fonctionnels de Lumen et identifiez les parties rendues lors de la compilation ou exécutées dans le navigateur."
locale: "fr"
canonicalId: "lumen/showcase"
canonicalSha256: "e2c20773cc58775f"
---

# Vitrine Lumen {#lumen-showcase}

Ces exemples s'exécutent au sein même de cette publication Lumen. Chacun possède un périmètre précis : navigation dans un document, état du navigateur ou worker isolé. Ils illustrent les composants et leur intégration plutôt que le pilotage d'une instance Omnitron déployée.

## Suivre le pipeline de publication {#follow-the-publishing-pipeline}

Ouvrez le [parcours interactif de l'architecture](./architecture.md#explore-the-pipeline). Ses six étapes exposent des résultats d'API réels capturés pour deux documents : nœuds analysés, ancres résolues, exécutions de contrôles réussies et en échec, projection anonyme et artefacts de publication. La dernière étape ajoute un contrôle React actif doté d'un commutateur explicite statique/interactif.

Il s'agit d'un modèle explicatif reposant sur des jeux de données reproductibles. Il ne prétend pas compiler un site dans le navigateur. Utilisez **Missing target** pour inspecter le diagnostic réel et comparez **HTML**, **Markdown**, **Search** et **Agent index** afin de voir les limites de chaque sortie.

## Naviguer dans un petit document {#navigate-a-small-document}

Choisissez **Prepare** ou **Verify**, ou utilisez le bouton pour passer de l'un à l'autre. La section sélectionnée correspond à un état React interne aux composants `DocLayout` et `DocSidebar` de Prism. Il s'agit d'un aperçu fonctionnel du composant ; cela ne modifie pas la route du site web. La barre latérale environnante et les liens de page constituent la véritable navigation du site.

<PrismExample example="doc-layout" hydrate="visible" locale="fr" />

Le panneau source de l'exemple affiche le même module TSX que celui qui effectue le rendu de l'aperçu. La réinitialisation remonte le composant. Ce lien entre l'implémentation et le code affiché fait partie du wrapper d'exemple du site web, qui s'appuie sur `ComponentExample` de Lumen UI (`@omnitron-dev/lumen-ui/blocks`).

## Modifier un document local {#edit-a-local-document}

Modifiez le texte dans l'éditeur puis cliquez sur **Save snapshot**. Dépliez **Saved Markdown** pour inspecter la source capturée. Cette action met uniquement à jour la mémoire du navigateur : un rechargement annule la modification et aucun service documentaire n'est appelé.

<PrismExample example="research-editor" hydrate="visible" locale="fr" />

Le composant `ResearchEditor` de Prism émet un instantané de la source. Une application de rédaction en production peut relier cette valeur au service avec gestion des révisions de Titan-Lumen, mais doit fournir l'authentification, le stockage et la gestion des conflits. La phrase sur le temps d'exécution dans l'aperçu est un texte d'exemple et non une mesure de performance.

## Exécuter un calcul borné {#execute-a-bounded-computation}

Modifiez le multiplicateur ou le tableau, puis exécutez l'expression. Le résultat est produit par une nouvelle exécution QuickJS dans un worker du navigateur. Il ne s'agit pas d'une sortie préenregistrée. L'exemple ne reçoit aucun accès au DOM, au réseau, au système de fichiers ni aux identifiants de l'hôte.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Une erreur de syntaxe s'affiche dans la zone de résultat. Une exécution ultérieure démarre une nouvelle instance d'exécution. Ce bac à sable illustre le calcul JavaScript ; il n'importe pas le SDK Omnitron et n'invoque aucun service distant.

## Lire un même document sous plusieurs formats {#read-one-document-in-several-formats}

Les onglets suivants sont des directives de document Lumen. Leur contenu est présent dans le HTML statique ; le comportement côté navigateur ajoute la sélection et la navigation au clavier. Utilisez les touches fléchées pour changer d'onglet, ou les touches Début et Fin pour atteindre l'une ou l'autre extrémité.

:::tabs{label="Inspecter un document Lumen"}
:::tab{label="HTML" value="html"}
Lisez la page [architecture](./architecture.md) avec ses titres, ses tableaux et sa navigation.
:::
:::tab{label="Markdown" value="markdown"}
Ouvrez le [miroir Markdown de l'architecture](/fr/docs/lumen/architecture.md) et inspectez le même texte public.
:::
:::tab{label="Index pour agents" value="agents"}
Utilisez l'[index pour agents](https://omnitron.dev/llms.txt) pour découvrir les documents sans scraper la navigation.
:::
:::

## Rechercher dans cette publication {#search-this-publication}

Ouvrez le champ de recherche dans l'en-tête et recherchez **Lumen architecture**. Suivez un résultat jusqu'au document réel. Le client charge les ressources Pagefind depuis la sortie publiée de ce site ; aucun service de recherche Titan n'est impliqué. L'[index d'API](../reference/api-index.mdx) est une vue interactive distincte portant sur un inventaire de symboles généré, avec des filtres par paquet et par chemin d'import.

Rechercher et filtrer répondent à des questions différentes. La recherche plein texte trouve une explication ; l'index d'API identifie un export public. Ni l'un ni l'autre n'établit qu'un comportement d'exécution décrit a été testé.

## Inspecter les limites de rendu {#inspect-rendering-boundaries}

Le [guide de rédaction](./authoring.md) inclut un véritable diagramme Mermaid rendu dans le navigateur, une sortie KaTeX générée à la compilation et une requête de type Twoslash. Comparez leur HTML initial et leur état activé. Le repli source d'un diagramme, le HTML mis en page d'une équation et une annotation générée par le compilateur reflètent chacun une étape différente du pipeline.

Pour les détails d'implémentation, consultez la [construction de ce site](./this-site.md). Pour la syntaxe prise en charge et l'enregistrement, utilisez le [guide de rédaction](./authoring.md). Ces démonstrations utilisent le thème Prism existant du site et le runtime d'îlots Lumen ; elles n'ajoutent pas de framework applicatif distinct.

## Voir aussi {#see-also}

- [Architecture](./architecture.md)
- [Exemples de rédaction](./authoring.md)
- [Cas d'usage](./use-cases.md)
- [Comparaison technique](./comparison.md)
- [Implémentation de ce site](./this-site.md)
