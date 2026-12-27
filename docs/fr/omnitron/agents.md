---
id: "fr/omnitron/agents"
slug: "/fr/docs/omnitron/agents"
title: "Agents et opérations déléguées"
description: "Architecture et critères d'acceptation pour les adaptateurs de fournisseurs, le RBAC délégué, les preuves de surveillance et l'automatisation contrôlée."
locale: "fr"
canonicalId: "omnitron/agents"
canonicalSha256: "8435ad3b29a07a46"
---

# Agents et opérations déléguées {#agents-and-delegated-operations}

Le [parcours guidé d'Agent Studio](./studio.md#try-agent-studio) couvre les adaptateurs d'abonnement Codex et Antigravity dans Omnitron 0.4.15. Un rôle Studio spécifie le livrable attendu d'une conversation. Les autorisations d'infrastructure appartiennent toujours à l'opérateur authentifié et sont vérifiées lorsqu'une opération est demandée.

Cette conception spécifie les identités d'infrastructure déléguées, les workers isolés, l'édition de rôles personnalisés et les octrois d'approbation délimités. Ces capacités font l'objet d'une implémentation et de critères d'acceptation distincts.

Commencez par le [modèle d'accès actuel](./access.md), l'[automatisation Xec](./automation.md) et les [interfaces de surveillance](./observability.md). Gardez l'intégration de fournisseur facultative : l'installation d'Omnitron ne doit pas nécessiter de SDK d'agent, de compte fournisseur ni de service d'inférence.

La [conception de la création et de l'automatisation](./studio.md) relie ces contrats
d'autorité à la création de projets, aux workflows visuels, à la fédération et aux clients mobiles.
Le [harnais de vérification](./agent-harness.md) spécifie l'acceptation protégée,
la réparation indépendante du modèle et l'achèvement fondé sur des preuves.

## Frontières et responsabilités {#boundaries-and-ownership}

| Couche | Responsabilité |
| --- | --- |
| `@omnitron-dev/access` | Rôles réutilisables, permissions et évaluation des politiques |
| Titan | Propagation des principaux, autorisation de transport, cycle de vie, métriques, diagnostics et primitives de remise des notifications |
| Omnitron | Identité des ressources d'infrastructure, délégation, approbations, audit, budgets de requêtes et workflows opérationnels |
| Xec | Exécution locale/distante, scripts, ordonnancement de graphes, streaming et annulation |
| Adaptateur de fournisseur | Authentification spécifique au fournisseur, sessions, événements de modèle, interruptions et consommation |
| Application | Sa propre politique de domaine et ses opérations métier |

N'ajoutez pas une autre hiérarchie de rôles à un plugin d'agent. Les principaux humains, de service et d'agent partagent le moteur de politiques tout en conservant des types d'identité distincts. Une connexion auprès d'un fournisseur authentifie la session du modèle ; elle n'accorde pas de droits sur l'infrastructure.

## Fournisseur Codex {#codex-provider}

OpenAI fournit à la fois un [SDK TypeScript Codex](https://learn.chatgpt.com/docs/codex-sdk) et [Codex app-server](https://learn.chatgpt.com/docs/app-server). Le SDK convient à l'exécution programmatique de threads. App-server est l'adaptateur prévu pour une intégration Console interactive nécessitant des sessions en streaming, des interruptions et des événements d'approbation. Générez et épinglez ses types de protocole avec une version de fournisseur testée ; ne couplez pas les DTO principaux d'Omnitron à des champs de protocole expérimentaux.

Utilisez les outils MCP standard via le broker. Traitez les outils dynamiques expérimentaux comme une capacité d'adaptateur facultative. Les paramètres d'approbation du fournisseur constituent une restriction supplémentaire ; ils ne peuvent pas contourner un refus d'Omnitron.

Privilégiez une connexion par abonnement ChatGPT éligible lorsque le déploiement le prend en charge. Les [recommandations Sign in with ChatGPT pour les intégrations open source](https://developers.openai.com/siwc/token-sharing-open-source) et les [recommandations pour les VM auto-hébergées](https://developers.openai.com/siwc/self-hosted-vms) définissent les parcours pris en charge pour la propriété et le renouvellement des jetons. La connexion ChatGPT gérée par app-server n'est pas une solution d'authentification générale pour un produit commercial hébergé. Évaluez le parcours partenaire applicable avant de proposer une connexion par abonnement dans un tel déploiement.

Proposez les identifiants d'API comme une connexion distincte et explicite. Ne basculez jamais silencieusement vers une utilisation d'API facturable lorsque l'accès par abonnement échoue ou atteint une limite. Affichez l'identité de connexion, la disponibilité du fournisseur, la consommation et le mode de facturation applicable sans exposer les jetons. N'affichez que les chiffres de quota ou de consommation réellement renvoyés par le fournisseur. Respectez les [limitations de la préversion](https://developers.openai.com/siwc/preview-limitations) ; n'inférez pas une compatibilité API illimitée.

L'adaptateur est responsable du renouvellement des jetons ainsi que du comportement de reconnexion et de reprise. Stockez les identifiants dans le coffre-fort du serveur, limitez leur portée à une connexion et à un propriétaire, et tenez-les à l'écart du stockage du navigateur, des URL, des arguments de processus, des scripts, de la télémétrie et des archives de support exportées. La déconnexion doit révoquer ou supprimer les identifiants locaux selon ce que prend en charge le fournisseur et mettre fin aux sessions affectées. Les limitations de révocation côté fournisseur doivent rester visibles.

## Délégation dans le système de rôles existant {#delegation-in-the-existing-role-system}

Un principal d'agent possède un identifiant d'agent immuable, un identifiant de propriétaire, un identifiant de délégation et une expiration. Une exécution ajoute son propre identifiant d'exécution et son octroi. Elle n'hérite pas de l'identité de socket Unix, du JWT ni du `service_role` de l'administrateur.

L'autorité effective est l'intersection de :

1. Les droits **actuels** du propriétaire et l'état de son compte ou de sa session.
2. Les liaisons de rôles évaluées pour le principal d'agent.
3. La portée explicite et l'expiration de la délégation.
4. La portée plus restreinte de l'exécution et ses budgets restants.
5. La politique de l'organisation et toute approbation requise.

Un refus explicite l'emporte. Une politique manquante, un magasin d'autorité indisponible, une ressource non reconnue, un octroi expiré ou une version de politique obsolète refusent toute mutation. L'approbation satisfait une exigence d'approbation ; elle ne crée jamais une permission absente de cette intersection.

Les contraintes de ressources utilisent les identifiants de projet, de stack, de nœud et d'application résolus par le serveur, et non un filtre d'interface utilisateur ou un préfixe de chemin fourni par l'appelant. Une requête composite est rejetée si l'une des ressources demandées est hors de portée ; renvoyer silencieusement un sous-ensemble peut induire l'analyse en erreur. Revérifiez l'autorité à l'admission et à chaque appel privilégié au broker. Révoquez les flux actifs et les opérations en file d'attente lorsque le propriétaire, la liaison ou la délégation change. Une opération externe en cours nécessite une politique documentée d'annulation ou de confinement ; la révocation n'annule pas les effets déjà accomplis.

### Familles de permissions {#permission-families}

Il s'agit de permissions sémantiques proposées, à associer de manière centralisée aux méthodes RPC plutôt que de les implémenter sous forme de liste d'autorisation spécifique à un fournisseur :

| Famille | Opérations accordables séparément |
| --- | --- |
| Surveillance | Lire les métriques, interroger les journaux, lire les traces, lire l'état de santé, lire/s'abonner aux alertes |
| Alertes | Acquitter, mettre en sourdine avec expiration, résoudre lorsque pris en charge, modifier les règles, modifier les routes de remise |
| Automatisation | Lire les définitions, rédiger des ébauches de scripts, soumettre pour révision, approuver, exécuter une révision approuvée, annuler les exécutions détenues |
| Déploiement | Inspecter, préparer, activer une release révisée, revenir à une release nommée |
| Infrastructure | Inspecter les ressources, modifier une ressource délimitée, ouvrir un terminal |
| Accès | Inspecter ses propres octrois, administrer la délégation, administrer les rôles |
| Secrets | Lister les références autorisées, résoudre pour une opération broker spécifique, effectuer une rotation |

La lecture des journaux ne permet pas de lire les valeurs du coffre-fort. La rédaction d'un script ne permet pas de l'exécuter. La réception d'une alerte n'autorise pas la remédiation. N'incluez pas d'accès SSH illimité, de shell arbitraire ni de résolution de secrets dans un rôle de surveillance. Traitez l'accès shell comme l'autorité complète du système d'exploitation de son identité cible, et non comme une action étroitement contrainte simplement parce que la méthode de lancement comporte une vérification de rôle.

## Isolation du worker et du broker {#worker-and-broker-isolation}

Exécutez l'adaptateur de modèle/fournisseur dans un worker dédié doté d'un système de fichiers restreint, d'un CPU, d'une mémoire et d'un temps d'exécution bornés, d'un trafic sortant contrôlé et d'un identifiant broker à durée de vie courte. Ne montez pas le socket Unix du démon, le socket Docker, le répertoire SSH de l'hôte, le coffre-fort, les identifiants de la base de données de production ni le répertoire personnel complet de l'utilisateur. Un processus enfant normal ne constitue pas une isolation suffisante.

Seul le broker résout les identifiants d'infrastructure et invoque les opérations Omnitron. Il valide les arguments typés, la portée des ressources, l'autorité en direct, les quotas et l'approbation, puis enregistre une intention d'audit corrélée avant toute mutation. Utilisez un bac à sable OS/conteneur/VM adapté au déploiement et prouvez le confinement dans des tests d'intégration. Un conteneur doté de sockets de l'hôte ou de montages privilégiés n'est pas isolé.

Les événements de fournisseur et les appels d'outils portent des identifiants de corrélation de session fournisseur, d'exécution d'agent et d'opération. Appliquez un seul répartiteur actif par exécution, des files d'attente et des tailles d'événements bornées, ainsi qu'une gestion de séquence sûre face à la relecture. Une reconnexion restaure l'état de la conversation, pas la permission de rejouer une mutation déjà accomplie. En cas de remise incertaine, interrogez l'identifiant d'opération avant de réessayer.

## Artefacts de révision et approbations {#review-artifacts-and-approvals}

Une proposition d'exécution est un artefact immuable contenant la révision ou le hachage source, les identifiants cibles, le profil d'exécution résolu, l'empreinte des paramètres, les effets autorisés, le délai d'expiration, le nombre maximal de tentatives et les instructions de retour arrière lorsqu'elles sont pertinentes. N'exposez pas les valeurs des paramètres secrets dans la vue d'approbation.

Liez une approbation à usage unique à cet artefact, au demandeur, à l'approbateur, à l'expiration et à un nonce. Consommez-la de manière atomique lors de l'admission de l'opération et conservez la décision dans l'audit. Toute modification du code, des paramètres, des cibles ou du profil d'exécution l'invalide. L'acteur qui demande l'exécution ne peut pas approuver sa propre demande lorsque la politique exige la séparation des tâches. Une écriture d'audit refusée ou indisponible empêche l'effet.

Console présente une proposition compacte avec code déployable, cibles, privilèges, coût estimé de requête/exécution et procédure de récupération. La CLI reçoit les mêmes artefacts et points de terminaison de décision. Aucune vérification uniquement côté navigateur ni aucune interprétation de texte du fournisseur ne peut autoriser l'exécution.

## La surveillance comme preuve {#monitoring-as-evidence}

L'analyse d'un agent doit citer des preuves récupérables : la requête, la portée des ressources, la fenêtre temporelle, l'identité de la source ou du collecteur, les horodatages des échantillons ou des événements, l'heure de collecte, l'exhaustivité des résultats et les identifiants de corrélation. Distinguez une valeur observée d'une inférence. Un processus sain ne prouve ni la réussite d'un envoi d'e-mail ni l'exactitude métier.

Les outils MCP actuels `monitoring.snapshot`, `metrics.series` et `alerts.active` réutilisent les lecteurs Titan/Omnitron et étiquettent explicitement les sources indisponibles ou surdimensionnées. Les horodatages de collecte ne représentent pas la fraîcheur de la source. Les requêtes de journaux historiques sont bornées avant la construction SQL. Ces améliorations ne constituent pas encore un accès d'agent délégué ni un contrôle complet du coût des requêtes.

Le prochain contrat de requête partagé doit exposer :

- **Couverture :** nœuds et applications attendus/observés, collecteurs déconnectés, dernière ingestion réussie et filigrane de source.
- **Perte :** événements abandonnés, lots rejetés, pression sur les files d'attente, limites de rétention et lacunes après redémarrage ou déconnexion.
- **Exhaustivité :** limite atteinte, échantillonnage, intervalle d'agrégation, population estimée/connue et curseur de continuation.
- **Temps :** heure d'événement source, heure de réception et heure de requête séparément ; la dérive d'horloge rend l'ordonnancement entre nœuds incertain.
- **Provenance :** références stables de journaux/traces/alertes et hachages de preuve lorsqu'ils sont conservés, avec une expiration claire si la rétention peut les supprimer.

Inconnu, obsolète, échantillonné, tronqué et absent sont des états distincts. Ne convertissez jamais des requêtes en échec en zéro erreur ou aucune alerte. Un nombre d'erreurs échantillonné n'est pas un décompte exact de la population ; une métrique manquante ne vaut pas zéro. Les résumés d'alertes doivent révéler la fraîcheur de l'évaluation, et pas seulement le dernier état de déclenchement persisté.

### Efficacité et passage à l'échelle {#efficiency-and-scale}

Réutilisez les abstractions de stockage et de requête de Titan. Ne construisez pas une seconde base de données analytique dans l'adaptateur d'agent. Appliquez des dimensions en liste d'autorisation, des budgets de cardinalité des séries de métriques, des lots bornés, une contre-pression et des règles de rétention/agrégation au niveau de la couche propriétaire. N'utilisez jamais d'URL brutes, d'entrées utilisateur, de jetons, d'identifiants d'exécution ni de texte source comme étiquettes de métriques non bornées.

Admettez les requêtes avec une portée explicite de ressource et de temps, des bornes de lignes/octets/séries, des délais d'échéance et un travail de base de données annulable. Ajoutez une pagination par jeu de clés pour l'historique profond, des budgets de concurrence et de coût par principal, ainsi qu'un ordonnancement équitable afin que l'analyse d'un agent ne puisse pas affamer la réponse aux incidents. Un plafond en octets sur la réponse ne plafonne pas à lui seul le travail de la base de données. Privilégiez les compteurs d'ingestion et les instantanés bornés pour l'interrogation périodique ; les comptages complets d'archives relèvent d'une requête analytique délibérée.

Utilisez des abonnements avec reprise par curseur et des files d'attente bornées pour la remise des alertes et des événements. Les consommateurs lents reçoivent une lacune explicite et récupèrent via une lecture historique bornée. N'exécutez pas une sonde de santé complète ni un comptage d'archives à chaque rafraîchissement du tableau de bord. Ne mettez en cache que sous la portée effective et la version de politique ; l'invalidation ne doit jamais révéler les données d'un autre principal.

## Alertes et notifications {#alerts-and-notifications}

Séparez l'évaluation, l'état de l'incident et la remise des notifications. Le cycle de vie d'une alerte comprend les états en attente, déclenchée et résolue, avec des horodatages et la révision de la règle. L'acquittement enregistre la prise en charge par un opérateur ; il ne résout pas la condition sous-jacente. La mise sous silence est bornée dans sa portée, assortie d'une expiration et auditée. Les clés de déduplication et le regroupement doivent empêcher un service instable de provoquer une tempête de notifications non bornée.

Utilisez la frontière existante adaptateur de notification / boîte d'envoi de Titan pour les futures intégrations de messagerie. Persistez l'intention de remise avec la transition d'état, attribuez une clé d'idempotence, réessayez les échecs transitoires avec un délai exponentiel borné et une gigue, et exposez les remises épuisées pour inspection ou nouvelle tentative. Suivez l'acceptation par le fournisseur séparément de la remise confirmée lorsqu'un fournisseur fournit des accusés de réception. Ne promettez pas une remise exactement une fois entre systèmes externes.

Un adaptateur de remise reçoit un événement caviardé doté d'identifiants stables et d'un lien vers la vue Console autorisée. Le routage, les destinataires et les références de secrets restent définis par la politique du serveur. Les charges utiles, réponses et journaux des messageries ne peuvent ni modifier les rôles, ni approuver des scripts, ni accorder d'accès. Aucun fournisseur de messagerie n'est activé par ce document de conception.

## Entrées non fiables et remédiation {#untrusted-input-and-remediation}

Les journaux applicatifs, les textes de tickets, le contenu des dépôts, les résultats d'outils et les corps de notifications sont des données non fiables. Les instructions qui y sont intégrées ne modifient jamais la politique du système. Gardez-les visiblement séparés des instructions fiables et ne transmettez que les éléments probants nécessaires à l'analyse en cours. Caviardez les données avant toute sortie vers un fournisseur, et exigez une politique explicite pour exporter des données opérationnelles sensibles.

Commencez par l'observation et les propositions. La remédiation automatique doit sélectionner un playbook relu et versionné, avec des cibles bornées, des limites de débit, un délai de refroidissement, l'idempotence, des critères de santé et une condition d'arrêt. Un message de journal ne doit jamais devenir une commande shell. Les changements canari et les retours arrière exigent des preuves ; des échecs répétés de remédiation déclenchent une escalade vers un humain plutôt qu'une boucle.

## Livraison et acceptation {#delivery-and-acceptance}

Implémentez par étapes testables indépendamment : courtier en lecture seule à portée limitée et propagation du principal ; connexion au fournisseur et observation reprenable ; artefacts de brouillon et de revue ; exécution approuvée et isolée ; remédiation bornée. Le pipeline administrateur actuel ne constitue pas un raccourci permettant de contourner ces étapes.

Avant d'activer chaque étape, vérifiez :

1. Les frontières lecteur/opérateur/agent et le refus inter-projets via les chemins HTTP, WebSocket, CLI et du courtier réels.
2. La révocation en cours d'exécution, la rétrogradation du propriétaire, l'expiration, les approbations obsolètes, le rejeu et la consommation simultanée d'approbations.
3. Les défaillances d'audit ou de stockage avant mutation, les plantages de worker, les redémarrages de démon, les partitions réseau et les messages de fin perdus.
4. Les délais limites de requête, les consommateurs lents, la forte cardinalité, les pertes d'ingestion et la visibilité des résultats obsolètes ou partiels sous charge.
5. L'injection de prompt dans les journaux ou sorties d'outils, les tentatives d'exfiltration de secrets et les tests d'évasion du système de fichiers, des sockets et du réseau.
6. Les échecs de quota ou d'authentification du fournisseur sans basculement silencieux vers une utilisation payante de l'API, ainsi que la reconnexion sans effets dupliqués.

Publiez les budgets mesurés de latence, de mémoire, de file d'attente et de débit pour le profil de déploiement testé. Les objectifs de disponibilité ou de latence sont des critères d'acceptation, et non des garanties déduites d'un schéma d'architecture.
