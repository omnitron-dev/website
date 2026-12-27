---
id: "fr/lumen/use-cases"
slug: "/fr/docs/lumen/use-cases"
title: "Cas d'utilisation de Lumen"
description: "Choisissez un flux de publication pour un manuel, une documentation de référence interactive ou un service documentaire authentifié."
locale: "fr"
canonicalId: "lumen/use-cases"
canonicalSha256: "2cd3fc525198ce39"
---

# Cas d'utilisation de Lumen {#lumen-use-cases}

Choisissez Lumen en fonction du cycle de vie dont votre contenu a besoin. Un guide publié, une documentation de référence interactive de composants et un service d'édition authentifié partagent des structures documentaires communes, mais exigent un travail de déploiement et de vérification différent.

## Choisir la plus petite frontière utile {#choose-the-smallest-useful-boundary}

| Situation | Socle disponible | Travail pris en charge par l'application |
| --- | --- | --- |
| Documentation publique de produit ou de SDK | Pages statiques, vérifications du corpus, Pagefind, miroirs et exports pour agents | Navigation, exemples, vérification des sources, publication et redirections |
| Documentation technique privée | Projection par audience et artefacts statiques indépendants | Authentification à la frontière d'hébergement, politique de cache et séparation des artefacts |
| Documentation de composants interactifs | Îlots React enregistrés, `ComponentExample` de Prism, affichage du code source | Exemples compatibles SSR, enregistrement côté client, vérifications clavier et navigateur |
| Publication mathématique ou technique | KaTeX, objets mathématiques numérotés, graphe de références et PDF Typst hors ligne | Relecture éditoriale, notation prise en charge, couverture des polices et inspection de l'export |
| Documentation dynamique dans une application Titan | `LumenModule`, `LumenService`, politique d'accès, service d'édition en direct et adaptateur MCP | Admission d'identité, stockage, gestion des conflits de révision et déploiement du service |
| Portail produit multilingue et multiversion | Métadonnées de langue, indicateurs de décalage de traduction et mises en page personnalisées | Routes de langue, instantanés de version, sélecteurs, interface traduite et validation de la recherche |

La dernière ligne correspond à un projet d'intégration. Si des flux de gestion des langues et des versions prêts à l'emploi constituent le besoin principal, comparez directement ces fonctionnalités avec [Docusaurus, Starlight, Rspress et d'autres systèmes](./comparison.md#locales-and-versions).

## Publier un guide avec des vérifications reproductibles {#publish-a-guide-with-repeatable-checks}

Conservez les sources documentaires et le code fiable du site sous contrôle de version. Exécutez les vérifications du corpus avant de générer une publication complète. Une configuration minimale est présentée dans la [vue d'ensemble](./overview.md#build-a-document-site).

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Inspectez le HTML généré, le résultat de recherche, le miroir Markdown et l'entrée d'agent pour une page représentative. Pour un guide de SDK, compilez les exemples d'importation par rapport aux versions de paquets que vos lecteurs installeront. `codeExamplesGate` n'effectue pas cette compilation à votre place. Pour une migration, comparez les routes et les fragments générés avec ceux de la publication précédente, y compris les ancres accessibles depuis l'extérieur du site.

Le résultat peut être servi sous forme de fichiers statiques. Le système de publication nécessite tout de même un hébergeur, des certificats, des règles de cache et une méthode de retour arrière. Le remplacement local de la sortie par Lumen ne constitue pas un service de déploiement.

## Expliquer une API avec un composant fonctionnel {#explain-an-api-with-a-working-component}

Placez l'exemple dans un module React TypeScript classique. Utilisez les contrôles et les jetons de thème de Prism, enregistrez le composant auprès de Lumen et affichez le code source à partir de ce même module. Le lecteur peut ainsi inspecter l'implémentation exacte plutôt qu'une approximation maintenue séparément.

Le rendu initial doit fournir un aperçu statique utile. Les contrôles ne doivent devenir utilisables qu'une fois leurs gestionnaires d'événements attachés. Les dépendances réservées au navigateur nécessitent un chemin de chargement explicite. La [démonstration](./showcase.md) illustre la navigation, l'édition et l'exécution isolée, et précise quelles actions n'affectent que la mémoire du navigateur.

Pour du code qui illustre simplement un résultat, utilisez un bloc de code délimité. Utilisez Twoslash lorsqu'une annotation de type générée par le compilateur facilite l'explication. Utilisez le bac à sable isolé pour un petit calcul JavaScript modifiable. Il s'agit de formes de preuve différentes ; une capture d'écran, une annotation de type et une exécution réussie ne sont pas interchangeables.

## Publier un article de recherche ou d'ingénierie {#publish-a-research-or-engineering-paper}

Conservez le récit, les équations et les relations mathématiques déclarées dans l'arborescence du document. Un graphe peut détecter une référence non résolue ou un cycle de dépendances ; les relecteurs doivent toutefois évaluer l'argumentation et ses preuves.

Configurez `pdf.paperSections` et exécutez `lumen pdf --outDir papers`. Inspectez les pages produites, les polices, les équations et les solutions de repli textuelles des diagrammes. Les transformations HTML et PDF répondent à des contextes de lecture différents, ce qui n'implique pas de parité visuelle. Consultez la section sur la [rédaction mathématique](./authoring.md#mathematical-documents).

Lumen ne fournit pas de pipeline d'exécution Jupyter/Knitr. Pour des travaux de recherche reposant sur des notebooks Python/R/Julia, comparez Quarto ou MyST ainsi que leurs flux de reproductibilité avant de décider si une intégration personnalisée est justifiée.

## Ajouter des services authentifiés lorsque cela est nécessaire {#add-authenticated-services-when-needed}

Titan-Lumen est une intégration serveur facultative. `LumenService` lit et recherche les documents autorisés, expose les documents modifiables via des appels admis et prend en charge les modifications tenant compte des révisions et des empreintes. `LumenMcpAdapter` achemine les lectures MCP via le gestionnaire Netron de l'hôte existant. Le serveur MCP local en ligne de commande reste une interface anonyme sur un corpus de fichiers.

Un produit d'édition exploitable nécessite un hôte authentifié, une persistance configurée, des permissions, un éditeur connecté au service et une gestion des conflits et des nouvelles tentatives. `ResearchEditor` de Prism fournit une interface d'édition ; il ne prend pas ces décisions de déploiement. Une base de connaissances configurée constitue un chemin de recherche supplémentaire, et non un composant démarré automatiquement par une compilation statique.

Validez l'ensemble du chemin de requête avec les rôles réels de l'appelant, y compris les lectures refusées, une révision d'édition obsolète et un résultat de recherche restreint. Ne présentez pas un éditeur en mémoire dans le navigateur comme une solution d'édition collaborative durable.

## Quoi mesurer avant l'adoption {#what-to-measure-before-adopting}

Utilisez votre propre corpus et des lecteurs représentatifs. Mesurez le temps de publication, la taille des artefacts, le volume de code client pour chaque route importante, la taille des transferts et la pertinence de la recherche, le délai avant l'utilisabilité des contrôles, le comportement au clavier ainsi que l'effort nécessaire pour reproduire le build. Testez la solution d'hébergement et le circuit d'exportation retenus avec du contenu à accès restreint le cas échéant.

Ces mesures constituent des éléments d'aide à la décision, et non des classements universels. Un index local échange la dépendance à un service externe contre la génération d'artefacts et des téléchargements côté client. Un îlot personnalisé offre du contrôle mais crée également du code à maintenir. Un compilateur partagé réduit les transformations dupliquées, mais chaque format exporté nécessite tout de même une validation.

## Voir aussi {#see-also}

- [Architecture et limites de vérification](./architecture.md)
- [Comparaison technique](./comparison.md)
- [Démonstration fonctionnelle](./showcase.md)
- [Rédaction](./authoring.md)
- [Framework applicatif Titan](../titan/overview.md)
