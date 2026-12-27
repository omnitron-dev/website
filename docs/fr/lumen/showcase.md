---
id: "fr/lumen/showcase"
slug: "/fr/docs/lumen/showcase"
title: "Vitrine Lumen"
description: "Testez des exemples fonctionnels de Lumen et découvrez quelles parties sont générées lors du build ou exécutées dans le navigateur."
locale: "fr"
canonicalId: "lumen/showcase"
canonicalSha256: "0f2d055460d110e3"
---

# Vitrine Lumen {#lumen-showcase}

Ces exemples s'exécutent au sein de cette publication Lumen. Chacun possède un périmètre précis : navigation documentaire, état du navigateur ou worker isolé. Ils illustrent les composants et leur intégration plutôt que le pilotage d'une instance Omnitron déployée.

## Suivre le pipeline de publication {#follow-the-publishing-pipeline}

Ouvrez la [présentation interactive de l'architecture](./architecture.md#explore-the-pipeline). Ses six étapes exposent des résultats d'API réellement capturés pour deux documents : nœuds analysés, ancres résolues, exécutions réussies et échouées des portes de validation, projection anonyme et artefacts de publication. L'étape finale ajoute un contrôle React en direct doté d'un commutateur explicite statique/interactif.

Il s'agit d'un modèle explicatif reposant sur des jeux de données reproductibles. Il ne prétend pas compiler un site dans le navigateur. Utilisez **Cible manquante** pour inspecter le diagnostic réel et comparez **HTML**, **Markdown**, **Recherche** et **Index des agents** pour observer les limites de chaque sortie.

## Naviguer dans un petit document {#navigate-a-small-document}

Sélectionnez **Préparer** ou **Vérifier**, ou utilisez le bouton pour passer de l'un à l'autre. La section sélectionnée correspond à un état React interne aux composants `DocLayout` et `DocSidebar` de Prism. Il s'agit d'un aperçu fonctionnel du composant ; il ne modifie pas la route du site web. La barre latérale environnante et les liens de page constituent la véritable navigation du site.

<PrismExample example="doc-layout" hydrate="visible" locale="fr" />

Le panneau de code source de l'exemple affiche le même module TSX que celui qui effectue le rendu de l'aperçu. La réinitialisation remonte le composant. Ce lien entre l'implémentation et le code affiché fait partie du conteneur d'exemple du site web, qui s'appuie sur `ComponentExample` de Prism.

## Modifier un document local {#edit-a-local-document}

Modifiez le texte dans l'éditeur et sélectionnez **Enregistrer l'instantané**. Dépliez **Markdown enregistré** pour inspecter la source capturée. Cette opération met uniquement à jour la mémoire du navigateur : le rechargement de la page supprime la modification et aucun service de gestion de documents n'est appelé.

<PrismExample example="research-editor" hydrate="visible" locale="fr" />

Le composant `ResearchEditor` de Prism émet un instantané du code source. Une application de rédaction en production peut connecter cette valeur au service de gestion des révisions de Titan-Lumen, mais doit fournir l'authentification, le stockage et la gestion des conflits. La phrase sur la durée affichée dans l'aperçu est un texte d'exemple, et non une mesure de performance.

## Exécuter un calcul borné {#execute-a-bounded-computation}

Modifiez le multiplicateur ou le tableau, puis exécutez l'expression. Le résultat est produit par une nouvelle exécution QuickJS dans un worker du navigateur. Il ne s'agit pas d'une sortie préenregistrée. L'exemple n'a accès ni au DOM, ni au réseau, ni au système de fichiers, ni aux identifiants de l'hôte.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Une erreur de syntaxe s'affiche dans la zone de résultat. Une exécution ultérieure démarre une nouvelle instance d'exécution. Cet espace de test illustre le calcul JavaScript ; il n'importe pas le SDK Omnitron et n'invoque aucun service distant.

## Lire un même document dans plusieurs formats {#read-one-document-in-several-formats}

Les onglets suivants sont des directives de document Lumen. Leur contenu est présent dans le HTML statique ; le comportement côté navigateur ajoute la sélection et la navigation au clavier. Utilisez les touches fléchées pour changer d'onglet, ou Début et Fin pour atteindre les extrémités.

:::tabs{label="Inspecter un document Lumen"}
:::tab{label="HTML" value="html"}
Lisez l'[architecture](./architecture.md) avec ses titres, ses tableaux et sa navigation.
:::
:::tab{label="Markdown" value="markdown"}
Ouvrez le [miroir Markdown de l'architecture](/fr/docs/lumen/architecture.md) et inspectez le même texte public.
:::
:::tab{label="Index des agents" value="agents"}
Utilisez l'[index des agents](https://omnitron.dev/llms.txt) pour découvrir les documents sans avoir à scraper la navigation.
:::
:::

## Rechercher dans cette publication {#search-this-publication}

Ouvrez le champ de recherche de l'en-tête et recherchez **Architecture Lumen**. Suivez un résultat jusqu'au document correspondant. Le client charge les ressources Pagefind depuis la sortie publiée de ce site ; aucun service de recherche Titan n'est sollicité. L'[index des API](../reference/api-index.mdx) est une vue interactive distincte portant sur un inventaire généré de symboles, avec des filtres par paquet et par chemin d'importation.

La recherche et le filtrage répondent à des besoins différents. La recherche plein texte permet de trouver une explication ; l'index des API identifie un export public. Ni l'un ni l'autre n'établit qu'un comportement d'exécution décrit a été testé.

## Inspecter les limites de rendu {#inspect-rendering-boundaries}

Le [guide de rédaction](./authoring.md) comprend un véritable diagramme Mermaid rendu dans le navigateur, une sortie KaTeX générée au moment du build et une requête de type Twoslash. Comparez leur HTML initial et leur état activé. Le repli source d'un diagramme, le HTML composé d'une équation et une annotation générée par le compilateur reflètent chacun une étape différente du pipeline.

Pour les détails d'implémentation, consultez [le build de ce site](./this-site.md). Pour la syntaxe prise en charge et l'enregistrement, reportez-vous au [guide de rédaction](./authoring.md). Ces démonstrations utilisent le thème Prism existant du site ainsi que le runtime d'îlots Lumen ; elles n'ajoutent aucun framework applicatif distinct.

## Voir aussi {#see-also}

- [Architecture](./architecture.md)
- [Exemples de rédaction](./authoring.md)
- [Cas d'usage](./use-cases.md)
- [Comparatif technique](./comparison.md)
- [Implémentation de ce site](./this-site.md)
