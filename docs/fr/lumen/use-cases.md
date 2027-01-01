---
id: "fr/lumen/use-cases"
slug: "/fr/docs/lumen/use-cases"
title: "Cas d'usage de Lumen"
description: "Choisissez un flux de publication pour un manuel, une documentation de référence interactive ou un service documentaire authentifié."
locale: "fr"
canonicalId: "lumen/use-cases"
canonicalSha256: "c6da58280ee138b5"
---

# Cas d'usage de Lumen {#lumen-use-cases}

Choisissez Lumen en fonction du cycle de vie requis par vos contenus. Un guide publié, une documentation interactive de composants et un service d'édition authentifié partagent des structures documentaires communes, mais exigent des efforts de déploiement et de vérification différents.

## Choisir la plus petite frontière utile {#choose-the-smallest-useful-boundary}

| Situation | Socle disponible | Travail à la charge de l'application |
| --- | --- | --- |
| Documentation publique d'un produit ou d'un SDK | Pages statiques, contrôles du corpus, Pagefind, miroirs et exports pour agents | Navigation, exemples, vérification des sources, publication et redirections |
| Référence technique privée | Projection par audience et artefacts statiques indépendants | Authentification à la frontière d'hébergement, politique de cache et séparation des artefacts |
| Documentation interactive de composants | Îlots React enregistrés, `ComponentExample` de Lumen UI (`@omnitron-dev/lumen-ui/blocks`), affichage du code source | Exemples compatibles SSR, enregistrement côté client, vérifications clavier et navigateur |
| Publication mathématique ou technique | KaTeX, objets mathématiques numérotés, graphe de références et PDF Typst hors ligne | Relecture éditoriale, notations prises en charge, couverture des polices et inspection des exports |
| Documentation dynamique dans une application Titan | `LumenModule`, `LumenService`, politique d'accès, service d'édition en direct et adaptateur MCP | Admission des identités, stockage, gestion des conflits de révision et déploiement du service |
| Portail produit multilingue et multi-version | Métadonnées de langue, indicateurs d'obsolescence des traductions et mises en page personnalisées | Routes par langue, instantanés de version, sélecteurs, interface traduite et validation de la recherche |

La dernière ligne relève d'un projet d'intégration. Si des flux prêts à l'emploi pour la gestion des langues et des versions constituent votre besoin principal, comparez ces fonctionnalités directement avec [Docusaurus, Starlight, Rspress et d'autres systèmes](./comparison.md#locales-and-versions).

## Publier un guide avec des contrôles reproductibles {#publish-a-guide-with-repeatable-checks}

Conservez les sources documentaires et le code de confiance du site sous contrôle de version. Exécutez les vérifications du corpus avant de générer une publication complète. Une configuration minimale est présentée dans la [vue d'ensemble](./overview.md#build-a-document-site).

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Inspectez le HTML généré, les résultats de recherche, le miroir Markdown et l'entrée destinée aux agents pour une page représentative. Pour un guide de SDK, compilez les exemples qui importent des modules avec les versions de paquets que vos lecteurs installeront : `codeExamplesGate` n'effectue pas cette compilation à votre place. Dans le cadre d'une migration, comparez les routes et fragments générés avec la publication précédente, y compris les ancres pointées depuis l'extérieur du site.

Le résultat peut être servi sous forme de fichiers statiques. Le système de publication nécessite toutefois un hébergeur, des certificats, des règles de cache et une méthode de retour arrière. Le remplacement local des fichiers de sortie par Lumen ne constitue pas un service de déploiement.

## Expliquer une API avec un composant fonctionnel {#explain-an-api-with-a-working-component}

Placez l'exemple dans un module React TypeScript classique. Utilisez les contrôles et les jetons de thème de Prism, enregistrez le composant auprès de Lumen et affichez le code source directement depuis ce même module. Le lecteur peut ainsi inspecter l'implémentation exacte plutôt qu'une approximation maintenue séparément.

Le rendu initial doit fournir un aperçu statique exploitable. Les contrôles ne doivent devenir interactifs qu'une fois leurs gestionnaires attachés. Les dépendances réservées au navigateur doivent disposer d'un chemin de chargement explicite. La [vitrine](./showcase.md) illustre la navigation, l'édition et l'exécution isolée, et précise quelles actions n'affectent que la mémoire du navigateur.

Pour du code qui se contente d'illustrer un résultat, utilisez un bloc de code. Utilisez Twoslash lorsqu'une annotation de type générée par le compilateur facilite l'explication. Utilisez le terrain de jeu isolé pour un petit calcul JavaScript modifiable. Il s'agit de preuves de nature différente : une capture d'écran, une annotation de type et une exécution réussie ne sont pas interchangeables.

## Publier un article de recherche ou d'ingénierie {#publish-a-research-or-engineering-paper}

Conservez le récit, les équations et les relations mathématiques déclarées dans l'arborescence du document. Un graphe peut détecter une référence non résolue ou un cycle de dépendances, mais les relecteurs doivent toujours évaluer l'argumentation et ses preuves.

Configurez `pdf.paperSections` et exécutez `lumen pdf --outDir papers`. Inspectez les pages générées, les polices, les équations et les solutions de repli source pour les diagrammes. Les transformations HTML et PDF répondent à des contextes de lecture distincts ; une parité visuelle n'est donc pas garantie. Consultez la section sur la [rédaction mathématique](./authoring.md#mathematical-documents).

Lumen ne fournit pas de pipeline d'exécution Jupyter/Knitr. Pour des travaux reposant sur des notebooks Python/R/Julia, comparez Quarto ou MyST et leurs flux de reproductibilité avant de décider si une intégration sur mesure se justifie.

## Ajouter des services authentifiés si nécessaire {#add-authenticated-services-when-needed}

Titan-Lumen est une intégration serveur optionnelle. `LumenService` lit et recherche les documents autorisés, expose les documents modifiables via des appels admis et prend en charge les modifications sensibles aux révisions et aux hachages. `LumenMcpAdapter` achemine les lectures MCP via le gestionnaire Netron de l'hôte existant. Le serveur MCP local en CLI reste une interface anonyme sur un corpus de fichiers.

Un produit d'édition exploitable exige un hôte authentifié, une persistance configurée, des permissions, un éditeur connecté au service ainsi qu'une gestion des conflits et des nouvelles tentatives. `ResearchEditor` de Prism fournit une interface d'édition, mais ne prend pas ces décisions de déploiement à votre place. Une base de connaissances configurée constitue un chemin de recherche supplémentaire, et non un service qu'un build statique démarre automatiquement.

Validez le parcours complet des requêtes avec les rôles réels de l'appelant, y compris les lectures refusées, une révision d'édition obsolète et un résultat de recherche restreint. Ne présentez pas un éditeur en mémoire dans le navigateur comme un outil d'édition collaborative durable.

## Que mesurer avant l'adoption {#what-to-measure-before-adopting}

Utilisez votre propre corpus et des lecteurs représentatifs. Mesurez le temps de publication, la taille des artefacts, le code client pour chaque route importante, le volume de transfert et la pertinence de la recherche, le délai avant l'interactivité des contrôles, le comportement au clavier et l'effort nécessaire pour reproduire le build. Testez le chemin d'hébergement et d'export retenu avec des contenus à accès restreint le cas échéant.

Ces mesures constituent des éléments d'aide à la décision, et non des classements universels. Un index local remplace une dépendance envers un service externe par de la génération d'artefacts et des téléchargements côté client. Un îlot personnalisé offre davantage de contrôle, mais introduit aussi du code à maintenir. Un compilateur partagé réduit la duplication des transformations, mais chaque format exporté nécessite toujours d'être validé.

## Voir aussi {#see-also}

- [Architecture et frontières de vérification](./architecture.md)
- [Comparaison technique](./comparison.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Rédaction](./authoring.md)
- [Framework applicatif Titan](../titan/overview.md)
