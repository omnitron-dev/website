---
id: "fr/lumen/comparison"
slug: "/fr/docs/lumen/comparison"
title: "Comparaison technique de Lumen"
description: "Comparez Lumen à d'autres systèmes de documentation selon le modèle de rédaction, le rendu, la recherche et les besoins de publication."
locale: "fr"
canonicalId: "lumen/comparison"
canonicalSha256: "218e16b3a5c8c91e"
---

# Comparaison technique de Lumen {#lumen-engineering-comparison}

Lumen est un compilateur de documents, un outil de publication statique et une intégration de services optionnelle au sein d'Omnitron. Pour le comparer utilement à d'autres outils, il convient d'examiner ce qui s'exécute, ce que les auteurs peuvent exprimer, où transitent les données et ce qu'une équipe doit maintenir. Des fonctionnalités similaires n'impliquent ni une origine commune ni une dépendance architecturale.

Cette comparaison s'appuie sur les limites implémentées des paquets de Lumen ainsi que sur la documentation officielle liée pour les autres systèmes. Elle ne classe pas la vitesse, la taille des bundles ou la sécurité sans mesure. Docusaurus fait référence à sa famille documentée 3.x ; les autres noms désignent des projets plutôt qu'une affirmation concernant leur dernière version.

## Comment lire cette comparaison {#how-to-read-the-comparison}

**Implémenté** signifie qu'un mécanisme existant est identifiable dans les points d'entrée publics et l'implémentation de Lumen. **Intégration** signifie que l'application hôte doit l'assembler, le configurer ou le vérifier. **Workflow manquant** signifie que la configuration et la CLI actuelles de Lumen ne fournissent pas la fonctionnalité de bout en bout. Un nom de type ou un champ de configuration familier ne transforme pas une tâche d'intégration en un workflow achevé.

| Critère | Limite actuelle de Lumen |
| --- | --- |
| Rendu et îlots | **Implémenté :** HTML statique et îlots React enregistrés sous un contexte partagé, avec déclencheurs au chargement, à l'inactivité, à la visibilité ou à l'interaction |
| Rédaction et validation du contenu | **Implémenté :** AST Markdown/PDX, props littérales des widgets, vérifications des routes/liens/ancres et portes de validation configurables. **Intégration :** revue comportementale et compilation des exemples avec imports |
| Typage | **Implémenté :** AST et configuration typés, unions d'identifiants publics et Twoslash optionnel. **Limite :** les blocs de code ne sont pas automatiquement vérifiés par type par rapport aux SDK installés |
| Recherche et confidentialité | **Implémenté :** sortie Pagefind locale issue de la projection publique. **Intégration :** règles d'accès de l'hôte, politique de cache et tout fournisseur supplémentaire |
| Localisation et versions | **Implémenté :** métadonnées de locale et vérifications d'obsolescence des traductions. **Workflow manquant :** routage automatique par locale/version, instantanés de version et sélecteurs. **À partir de la 0.4.13 :** Pagefind indexe chaque document sous sa locale canonique. La recherche côté serveur n'applique pas encore son option de locale |
| Démonstrations interactives | **Implémenté :** composants enregistrés et exécution isolée sous QuickJS. **Intégration :** couplage source/aperçu, compatibilité SSR et tests navigateur sur le site |
| Contrôle des extensions | **Implémenté :** portes de validation personnalisées, mise en page de confiance, registre d'îlots et API distinctes pour l'analyseur et le moteur de rendu. **Intégration :** maintenance et qualification de ces extensions |
| Déploiement et preuves | **Implémenté :** publication statique et exports PDF/types distincts. **Intégration :** hébergement, services Titan authentifiés, installation reproductible des dépendances et vérification des artefacts |

Le [guide d'architecture](./architecture.md) nomme les limites sources qui sous-tendent ces affirmations. La [vitrine](./showcase.md) expose des interactions réelles plutôt que de simples badges de fonctionnalités.

## Modèles de rendu et de composants {#rendering-and-component-models}

| Système | Modèle de document et de rendu | Conséquence pour une référence interactive |
| --- | --- | --- |
| Lumen | Arbre Markdown/PDX typé, publication statique, registre explicite d'îlots React | Les auteurs transmettent des données à des composants approuvés ; le site détient le code des composants et leur activation |
| Docusaurus 3 | MDX compile en composants React ; les plugins Node et le thème React communiquent via le pipeline de build | Une application de documentation React avec portée de composants MDX et personnalisation du thème. [MDX](https://docusaurus.io/docs/markdown-features/react), [architecture](https://docusaurus.io/docs/advanced/architecture) |
| Astro Starlight | Astro restitue les composants en HTML par défaut ; les directives `client:*` activent le comportement côté navigateur | Un choix naturel pour un document majoritairement statique doté de zones interactives ciblées, y compris avec React via son intégration. [Îlots Astro](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Les sources de contenu alimentent Core et UI ; Fumadocs MDX transforme les documents en composants React et en données structurées | Composez votre documentation au sein du framework React de votre choix. La documentation actuelle va au-delà d'une simple intégration Next.js. [Introduction](https://www.fumadocs.dev/docs), [MDX](https://www.fumadocs.dev/docs/mdx) |
| VitePress | Markdown est traité comme un composant monofichier Vue ; les zones statiques sont exclues du JavaScript initial de la page et ignorées lors de l'hydratation | Utilisez des composants Vue et une logique intégrée à la page, tout en respectant la compatibilité SSR. Les îlots React ne constituent pas son modèle de composants documenté. [Vue dans Markdown](https://vitepress.dev/guide/using-vue) |
| Rspress | Documentation statique basée sur Rspack avec React et MDX | Utilisez des composants React dans les documents ainsi que le modèle d'extension de thème et de build fourni. [Introduction](https://rspress.rs/guide/start/introduction) |
| Mintlify | Les pages MDX peuvent contenir des composants JSX/TSX personnalisés et un état client | Son environnement de composants documenté impose des contraintes : hooks injectés, paquets tiers configurés, aucun export par défaut, ni imports dynamiques ou `React.lazy`. [Composants React](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Markdown et des cellules de code exécutables produisent des documents et des sites web | Son workflow de rédaction central relie le récit aux calculs ; utilisez ses mécanismes de sortie interactive pour le langage ou le runtime choisi. [Options d'exécution](https://quarto.org/docs/computations/execution-options.html), [sites web](https://quarto.org/docs/websites/) |
| MyST | MyST Markdown et les notebooks forment un modèle de document structuré ; des thèmes web offrent une expérience de lecture de type livre ou article | Évaluez la composition de documents scientifiques et la réutilisation de notebooks parallèlement à la personnalisation du thème. Cela concerne la CLI MyST, et non le seul analyseur Sphinx distinct. [Aperçu](https://mystmd.org/guide), [thèmes](https://mystmd.org/guide/website-templates) |

Lumen et Astro exposent tous deux des frontières d'activation explicites, mais il s'agit d'implémentations distinctes dotées d'API de configuration et d'extension différentes. Le contexte React partagé de Lumen prend toute son importance lorsque plusieurs contrôles Prism ont besoin du même thème ou fournisseur. Le modèle documenté d'Astro prend également en charge des composants indépendants et plusieurs frameworks d'interface utilisateur. Aucune de ces observations n'établit un résultat universel en matière de performance.

## Rédaction, validation et typage {#authoring-validation-and-typing}

La source d'un document Lumen est constituée de données structurées. PDX autorise des props littérales pour les widgets enregistrés, tandis qu'un module TypeScript standard contient leur implémentation de confiance. Cela restreint ce qu'un document peut exécuter et signifie également que les imports MDX arbitraires et les expressions JavaScript ne sont pas une fonctionnalité de rédaction prête à l'emploi. Les portes de validation de la CLI couvrent des relations définies et certains contrats sources ; `codeExamplesGate` ne compile pas les extraits de code. Voir [ce que prouvent les vérifications](./architecture.md#what-checks-prove).

Docusaurus et Rspress placent la rédaction React/MDX au cœur de leur approche. Docusaurus prend en charge les imports et une portée globale de composants ; Rspress documente Markdown, MDX et les composants React comme faisant partie intégrante de son modèle de rédaction. Cela s'avère utile lorsque les auteurs maintiennent du code d'interface utilisateur aux côtés du texte. L'intégration doit tout de même déterminer comment le code importé est vérifié par type et testé. [MDX Docusaurus](https://docusaurus.io/docs/markdown-features/react), [guide Rspress](https://rspress.rs/guide/start/introduction).

Starlight accepte le Markdown accompagné de métadonnées de page obligatoires et propose MDX ou Markdoc avec leurs syntaxes respectives. Son catalogue de plugins recense séparément un validateur de liens communautaire et une intégration TypeDoc. N'assimilez pas des métadonnées conformes au schéma à l'exactitude du code source ou de l'API. [Rédaction](https://starlight.astro.build/guides/authoring-content/), [plugins](https://starlight.astro.build/resources/plugins/).

Fumadocs MDX fournit des collections de contenu typées. Les schémas de collection valident le frontmatter ou les métadonnées, y compris avec des validateurs compatibles Standard Schema. C'est une distinction utile par rapport au simple typage de la configuration du site. Cela ne prouve toutefois pas qu'un exemple de code se comporte comme décrit. [MDX](https://www.fumadocs.dev/docs/mdx), [schémas de collection](https://www.fumadocs.dev/docs/mdx/collections).

La compilation Vue de VitePress autorise les expressions de template, les directives et la logique de composant dans Markdown. Mintlify prend en charge les composants React réutilisables dans les limites de ses contraintes MDX documentées. Pour les deux, testez précisément les fonctionnalités de rédaction et les dépendances requises par vos exemples plutôt que de présumer une prise en charge illimitée de JavaScript. [VitePress](https://vitepress.dev/guide/using-vue), [Mintlify](https://www.mintlify.com/docs/customize/react-components).

Les cellules exécutables de Quarto exposent des contrôles d'évaluation et de sortie. La rédaction scientifique de MyST inclut des métadonnées structurées, des citations et des références croisées. Ces atouts sont précieux lorsqu'une publication nécessite un support de calcul ou une traçabilité académique. Lumen dispose d'objets mathématiques, de KaTeX et de l'export Typst, mais n'intègre ni pipeline Jupyter/Knitr ni assistant de preuve. [Exécution Quarto](https://quarto.org/docs/computations/execution-options.html), [documents scientifiques MyST](https://mystmd.org/guide/quickstart-myst-documents).

Pour chaque système, distinguez quatre vérifications : la syntaxe du document, le schéma des métadonnées, la compilation des exemples et le comportement des exemples. Les déclarations TypeScript d'une bibliothèque ne garantissent pas automatiquement ces quatre aspects. Un bon essai d'adoption inclut un lien volontairement cassé, un champ invalide, un import erroné et une assertion incorrecte, puis consigne quelle couche intercepte chaque défaillance.

## Recherche et confidentialité {#search-and-privacy}

| Système | Parcours de recherche documenté | Décision à valider |
| --- | --- | --- |
| Lumen | Index Pagefind et ressources générés à partir de la projection anonyme | Testez la pertinence, les téléchargements de fragments et chaque export publié ; la recherche authentifiée côté serveur suit un autre parcours |
| Docusaurus 3 | Algolia DocSearch, Typesense, plugins communautaires de recherche locale ou composant de recherche personnalisé | Choisissez le fournisseur de manière délibérée ; il n'est pas intrinsèquement limité au SaaS. [Recherche](https://docusaurus.io/docs/search) |
| Starlight | Pagefind par défaut ; plugin Algolia DocSearch optionnel | L'indexation locale est déjà une option standard ici. [Recherche sur le site](https://starlight.astro.build/guides/site-search/) |
| Fumadocs | Recherche serveur intégrée ou index statique exporté exploité avec le client statique ; d'autres fournisseurs sont disponibles | Le mode statique télécharge l'index exporté, la taille du corpus influe donc sur le coût côté client. [Recherche intégrée](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress | MiniSearch dans le navigateur avec le fournisseur local ; Algolia et d'autres intégrations sont proposés en alternative | Évaluez la tokenisation, la pertinence et la taille de l'index téléchargé. [Recherche](https://vitepress.dev/reference/default-theme-search) |
| Rspress | Recherche plein texte intégrée utilisant FlexSearch | Inspectez l'index généré et toute extension de recherche personnalisée. [Introduction](https://rspress.rs/guide/start/introduction) |
| Mintlify | Recherche de documentation managée avec classement, exclusion et présentation des résultats configurables | Inspectez la configuration du service et les règles d'accès. Exclure une page de la recherche ne la rend pas inaccessible. [Recherche](https://www.mintlify.com/docs/optimize/search) |
| Quarto | Index plein texte généré localement par défaut ; Algolia hébergé en option | Évaluez la distribution de l'index local ou le service externe retenu. [Recherche du site web](https://quarto.org/docs/websites/website-search.html) |
| MyST | Le comportement de recherche dépend du site/thème et du déploiement choisis | Inspectez le comportement réseau dans ce déploiement concret ; cette comparaison n'affirme pas sans preuve que chaque thème MyST utilise un moteur local particulier. [Thèmes](https://mystmd.org/guide/website-templates), [déploiement](https://mystmd.org/guide/deployment) |

Un index local peut maintenir le traitement des requêtes dans le navigateur, mais l'hôte continue de servir les pages et les ressources. Les outils d'analyse, les composants personnalisés et les fournisseurs externes peuvent générer du trafic réseau supplémentaire. Inversement, un service de recherche peut être auto-hébergé. Examinez les requêtes réelles et les frontières de déploiement ; ni « statique » ni « recherche locale » ne garantissent à eux seuls la confidentialité de l'ensemble du contenu.

## Langues et versions {#locales-and-versions}

| Système | Flux de travail établi ou limite d'intégration |
| --- | --- |
| Lumen | Les champs de langue et les diagnostics de traductions obsolètes existent. Les routes par langue, l'interface traduite, les instantanés de version et les sélecteurs nécessitent un développement applicatif. Validez la gestion des langues de l'instance Pagefind installée ; l'option de langue pour la recherche côté serveur n'est pas encore appliquée |
| Docusaurus 3 | Conventions intégrées pour les fichiers de traduction et instantanés versionnés de documents et de barres latérales. [i18n](https://docusaurus.io/docs/i18n/introduction), [gestion des versions](https://docusaurus.io/docs/versioning) |
| Starlight | Routage multilingue intégré, contenu de repli et prise en charge RTL. Son catalogue officiel répertorie le versionnement de documentation en tant que plugin communautaire. [i18n](https://starlight.astro.build/guides/i18n/), [plugins](https://starlight.astro.build/resources/plugins/) |
| Fumadocs | L'internationalisation de la documentation s'articule avec le framework hôte ; des dossiers racines versionnés peuvent partager un même site, ou chaque version peut faire l'objet d'un déploiement distinct. [Intégration i18n](https://www.fumadocs.dev/docs/next/internationalization), [navigation par version](https://www.fumadocs.dev/docs/next/navigation) |
| VitePress | Les répertoires de langues et la configuration spécifique par langue sont documentés. Choisissez et vérifiez séparément une stratégie de déploiement et de navigation par version de sortie. [Internationalisation](https://vitepress.dev/guide/i18n) |
| Rspress | Configuration des langues et documents/navigation par langue ; configuration multi-versions du thème par défaut et répertoires de versions. [i18n](https://rspress.rs/guide/basic/i18n), [multi-versions](https://rspress.rs/guide/basic/multi-version) |
| Mintlify | Les groupes de navigation prennent en charge les sélecteurs de version et l'organisation par langue. Le cycle de vie du contenu et le processus de traduction nécessitent toujours une politique éditoriale. [Navigation](https://www.mintlify.com/docs/organize/navigation) |
| Quarto / MyST | Partez de la structure de publication et d'hébergement, puis qualifiez les URL de langues/versions, les sélecteurs et les exports requis. Les sources de site web et de thème citées ici n'établissent pas de flux de travail clé en main équivalent pour les versions de SDK. [Sites web Quarto](https://quarto.org/docs/websites/), [déploiement MyST](https://mystmd.org/guide/deployment) |

Les métadonnées de traduction, les libellés d'interface traduits, le routage par langue et la gestion de la langue dans la recherche constituent des fonctionnalités distinctes. De même, un menu déroulant reliant deux builds diffère de la création et de la maintenance d'instantanés de version. Incluez les anciens liens profonds, les traductions manquantes et la navigation inter-versions dans votre évaluation.

## Maîtrise des extensions, déploiement et coût de vérification {#extension-control-deployment-and-evidence-cost}

| Choix | Ce que l'équipe maîtrise | Travail à prévoir |
| --- | --- | --- |
| Lumen | API d'analyse et de transformation, contrôles qualité du corpus, mise en page et îlots React de confiance ; sortie statique ou services Titan optionnels | Maintenir les extensions ; tester chaque export et chaque interaction ; configurer explicitement l'hébergement authentifié et les services en direct |
| Docusaurus 3 | Cycle de vie des plugins Node, thème et composants React/MDX | Qualifier les modifications de plugins/thèmes et le contenu sur l'ensemble des versions prises en charge. [Architecture](https://docusaurus.io/docs/advanced/architecture) |
| Starlight | Intégration Astro, surcharges d'interface et plugins officiels ou communautaires | Vérifier les plugins sélectionnés ainsi que les intégrations d'îlots et de frameworks. [Modèle de plugins](https://starlight.astro.build/resources/plugins/), [îlots](https://docs.astro.build/en/concepts/islands/) |
| Fumadocs | Utilitaires principaux, interface et sources de contenu au sein d'un framework choisi | Assumer le routage et le rendu du framework, les schémas de sources et le déploiement de la recherche. [Introduction](https://www.fumadocs.dev/docs), [recherche](https://www.fumadocs.dev/docs/headless/search/orama) |
| VitePress / Rspress | Code de documentation Vue ou React, configuration du thème et extensions de build | Maintenir l'écosystème de composants choisi et vérifier le SSR, la recherche ainsi que les intégrations personnalisées. [VitePress](https://vitepress.dev/guide/using-vue), [Rspress](https://rspress.rs/guide/start/introduction) |
| Mintlify | Contenu du dépôt, extensions de composants documentées et paramètres du projet managé | Examiner les contraintes de la plateforme et la configuration du service ; son démarrage rapide s'appuie sur un déploiement managé et Git ou un éditeur web. Cela n'implique pas que toute autre option d'export ou d'hébergement soit indisponible. [Démarrage rapide](https://www.mintlify.com/docs/quickstart), [composants](https://www.mintlify.com/docs/customize/react-components) |
| Quarto | Sources documentaires, options d'exécution et sortie de publication | Reproduire les environnements linguistiques et les résultats générés ; l'hébergement de site web statique est pris en charge. [Exécution](https://quarto.org/docs/computations/execution-options.html), [publier un site web](https://quarto.org/docs/websites/) |
| MyST | Structure documentaire, thèmes et déploiement statique ou applicatif | Vérifier le thème choisi et la chaîne d'export ; les deux modes de déploiement présentent des comportements et des exigences d'exploitation différents. [Déploiement](https://mystmd.org/guide/deployment) |

Être propriétaire d'une extension offre la maîtrise de son comportement, mais entraîne aussi la responsabilité des mises à niveau, de l'accessibilité et des anomalies. Un service managé transfère une partie de ce travail à un fournisseur tout en introduisant un contrat de service. Un build statique supprime le besoin d'un serveur applicatif pour la lecture, tout en laissant des dépendances de build et des ressources client à maintenir. Aucune option ne supprime les risques liés aux dépendances ou à la chaîne d'approvisionnement.

## Choisir à partir d'un petit corpus fonctionnel {#choose-with-a-small-working-corpus}

Pour un portail de SDK React doté d'instantanés de version et de traductions établis, examinez d'abord les flux documentés de Docusaurus et Rspress. Pour un site majoritairement statique avec des îlots client explicites et une recherche locale intégrée, Starlight constitue un point de comparaison pertinent. Pour une documentation intégrée dans une application React, évaluez la composition des sources et de l'interface de Fumadocs. VitePress est un choix pertinent lorsque l'équipe et les exemples reposent sur Vue. Un flux de publication managé rend Mintlify intéressant à évaluer au regard des frontières requises pour les composants et les données. Quarto et MyST méritent des essais directs lorsque les notebooks, les citations et les exports scientifiques orientent le projet.

Lumen mérite un essai lorsque le même corpus nécessite des vérifications de graphe, une projection par audience, des exports multiples et des démonstrations React contrôlées au sein de la pile Omnitron. Ses coûts actuels incluent l'assemblage des flux de langues et de versions ainsi que la validation des exemples spécifiques au site, du déploiement et du comportement d'accès. Il s'agit de jugements d'ingénierie fondés sur les mécanismes décrits ci-dessus, et non d'affirmations selon lesquelles un système serait supérieur dans tous les contextes.

Utilisez un guide représentatif, une référence cassée, un exemple avec importations, une section restreinte, une page traduite et un grand ensemble de résultats de recherche. Construisez-les et déployez-les selon le parcours prévu par chaque solution candidate. Consignez les artefacts et le travail d'intégration restant à accomplir en parallèle de vos mesures. Vous obtiendrez ainsi un dossier de décision bien plus utile qu'un simple décompte de fonctionnalités.

## Voir aussi {#see-also}

- [Architecture et vérification de Lumen](./architecture.md)
- [Cas d'usage et limites de déploiement](./use-cases.md)
- [Vitrine fonctionnelle](./showcase.md)
- [Rédaction](./authoring.md)
- [Implémentation de ce site](./this-site.md)
