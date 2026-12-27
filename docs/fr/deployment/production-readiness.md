---
id: "fr/deployment/production-readiness"
slug: "/fr/docs/deployment/production-readiness"
title: "Préparation à la production"
description: "Une liste de contrôle pratique pour valider le déploiement, l'observabilité, le contrôle d'accès et la reprise d'activité."
locale: "fr"
canonicalId: "deployment/production-readiness"
canonicalSha256: "982df57bb916b89a"
---

# Préparation à la production {#production-readiness}

Un processus qui démarre n'est que la première vérification. Avant d'autoriser le trafic de production, vérifiez le contrat applicatif, ses dépendances, l'artefact de déploiement et le chemin de reprise.

## Définir ce qui est prêt {#define-what-is-ready}

| Jalon | Preuves à recueillir | Référence |
| --- | --- | --- |
| Build | Un artefact reproductible à partir d'un commit et d'un fichier de verrouillage connus | [Déploiement](./index.md) |
| Configuration | Valeurs requises validées ; secrets fournis à l'exécution | [Configuration](../omnitron/configuration.md) |
| Données | Migrations terminées et identifiants applicatifs testés | [Base de données](../titan/modules/database.mdx) |
| Application | Un véritable appel RPC réussit avec l'identité prévue | [Netron](../titan/netron.md) |
| Disponibilité | Les dépendances requises sont joignables ; les pannes retirent l'état prêt | [Santé](../titan/modules/health.mdx) |
| Observabilité | Les erreurs, la saturation et les défaillances des dépendances sont visibles | [Observabilité](../omnitron/observability.md) |
| Reprise | Un artefact précédent et une procédure de restauration des données testée existent | [Référence CLI](../omnitron/cli.md) |

Considérez ces éléments comme des critères d'acceptation pour votre propre charge de travail. La seule présence d'un module ne valide aucun jalon.

## Définir la frontière d'accès {#set-the-access-boundary}

Liez les points de terminaison de contrôle locaux à l'interface de bouclage ou à un réseau restreint. Terminez le chiffrement TLS au niveau d'un proxy de confiance lorsque cela est approprié. Configurez l'authentification et l'autorisation au niveau des méthodes avant de publier les points de terminaison RPC.

Testez les opérations autorisées et refusées avec des identités distinctes. Vérifiez que les journaux et les erreurs visibles par le client n'exposent ni identifiants ni détails d'infrastructure. Distinguez la politique d'origine du navigateur de l'authentification : CORS contrôle le comportement du navigateur, pas l'accès de serveur à serveur.

Consultez la [sécurité des modules](../titan/modules/security-checklist.mdx) et l'[authentification des opérateurs](../omnitron/auth-rbac.md).

## Observer les bons signaux {#observe-the-right-signals}

Suivez les erreurs de requêtes, la latence, les redémarrages de processus, la saturation des ressources ainsi que les dépendances requises par chaque application. Attribuez à chaque alerte un responsable et une action concrète.

L'écouteur de métriques du démon sert `/metrics` et `/healthz`. Le module de santé de Titan expose l'état de santé de l'application via RPC ; son importation n'ajoute pas de routes de santé HTTP à votre application. Configurez votre ingress ou votre sonde de plateforme sur un point de terminaison que vous avez réellement implémenté.

Une sonde de vivacité (liveness) indique si le processus doit être redémarré. Une sonde de disponibilité (readiness) indique s'il doit recevoir du trafic. Une panne d'une dépendance ne doit pas déclencher automatiquement un cycle de redémarrages sans fin.

## Répéter une mise en production {#rehearse-a-release}

1. Compilez depuis un espace de travail propre et conservez la révision source ainsi que l'artefact.
2. Exécutez les migrations de base de données avec les identifiants et la politique de verrouillage prévus.
3. Déployez dans un environnement de préproduction avec une configuration représentative.
4. Exécutez un appel RPC authentifié et les principaux parcours utilisateur finaux.
5. Interrompez une dépendance et vérifiez les délais d'expiration, les alertes et la reprise.
6. Envoyez un signal SIGTERM sous charge et vérifiez que l'arrêt reste borné dans le temps.
7. Restaurez l'artefact précédent et vérifiez sa compatibilité avec le schéma.

Lorsque vous utilisez le superviseur, suivez la documentation de son [orchestrateur](../omnitron/orchestrator.md) et de ses [pratiques opérationnelles](../omnitron/best-practices.md). Lorsque vous exécutez Titan directement, votre gestionnaire de processus régit la politique de redémarrage et de déploiement.

## Coordonner des processus supervisés indépendamment {#coordinate-independently-supervised-processes}

Enregistrez séparément les artefacts du backend, du gardien et du propriétaire d'exécution, ainsi que l'inventaire des applications, les stacks activées, l'état de surveillance et les définitions de services natifs. Un passage de relais du contrôleur doit préserver l'identité du propriétaire et les processus applicatifs ; vérifiez ensuite la reconnexion RPC et la livraison durable des journaux et de la boîte d'envoi (outbox). Un changement de PID du contrôleur est attendu, tandis qu'un redémarrage d'application nécessite une explication.

Si le propriétaire doit être remplacé, préparez une fenêtre de maintenance bornée ainsi que les artefacts précédents avant de l'arrêter. Exigez un accusé d'arrêt propre du propriétaire et confirmez que ses processus enfants se sont terminés avant de démarrer un remplaçant. N'effacez pas un point de contrôle de propriété pour contourner un arrêt incertain. Restaurez les stacks activées et la surveillance à partir de l'intention déclarée, puis vérifiez la disponibilité du domaine ainsi que la présence des processus avant de passer à l'hôte suivant.

Conservez autant que possible les sauvegardes privées et les contenus de configuration sur leur hôte propriétaire ; un plan de revue peut contenir les chemins, les sommes de contrôle et les résultats de vérification. Validez les sauvegardes SQLite en ligne via l'API de sauvegarde et les contrôles d'intégrité de SQLite. Lire avec succès un export de base de données prouve la lisibilité de l'archive, pas la réussite d'une restauration de la base de données ; consignez la vérification qui a réellement été exécutée.

## Séparer le retour arrière de la restauration {#keep-rollback-and-restore-separate}

Revenir à une version précédente du code n'annule pas un changement de schéma ou de données. Privilégiez les migrations additives lorsque l'ancienne et la nouvelle version doivent coexister. Effectuez des sauvegardes adaptées à votre système de stockage de données et vérifiez une restauration dans un environnement isolé.

Consignez la perte de données maximale tolérable (RPO) et le temps que prend réellement une restauration. Stockez les identifiants de sauvegarde séparément des identifiants applicatifs. Évitez de découvrir lors d'un incident que la sauvegarde dépend du même hôte défaillant.

## Diagnostiquer une défaillance {#diagnose-a-failure}

| Symptôme | Premières vérifications |
| --- | --- |
| L'écouteur refuse les connexions | État du processus, adresse liée, port et cible du proxy |
| Le service RPC est absent | Identifiant exact du service, enregistrement du fournisseur et journaux d'exposition |
| L'authentification réussit mais les appels échouent | Liste des rôles de la méthode, audience du jeton et identité de l'appelant |
| Un conteneur arrêté réapparaît | [Réconciliation d'infrastructure](../omnitron/infrastructure.md) ; modifiez l'intention déclarée via le superviseur |
| Une version démarre mais le trafic échoue | Migrations, configuration d'exécution, connectivité des dépendances et disponibilité |
| L'arrêt dépasse le délai imparti | Requêtes en cours, ressources ouvertes et délais des hooks de cycle de vie |

Conservez des notes d'incident indiquant la révision de l'application, les changements de configuration, la chronologie et les preuves observées. Poursuivez avec le guide de [dépannage](../troubleshooting.md) pour les symptômes propres à chaque paquet.
