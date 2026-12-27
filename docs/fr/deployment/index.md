---
sidebar_position: 1
id: "fr/deployment/index"
slug: "/fr/docs/deployment"
title: "Déploiement"
description: "Prévisualisez un changement de pile, vérifiez la release sur chaque processus et planifiez un retour arrière qui préserve les nouvelles écritures."
locale: "fr"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# Déployer une release {#deploy-a-release}

Pour une pile Omnitron existante, identifiez la release installée et prévisualisez la
suivante avant d'arrêter quoi que ce soit. Pour une première installation, [choisissez une cible](#choose-your-path)
et [enregistrez le projet et la pile](../omnitron/projects.md).

## Inspecter une pile existante {#inspect-a-stack}

Dans ces exemples, `example` est le projet et `test` est la pile. Remplacez-les par
les noms enregistrés sur votre contrôleur. Ces commandes ne font que lire l'état.

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| Preuve | Ce qu'elle vous indique | Vérification suivante |
| --- | --- | --- |
| Catalogue des releases | Quels builds sont disponibles | Ouvrir le manifeste avec `omnitron release show` et l'ID de release |
| Release sélectionnée | Quel build le contrôleur prévoit d'exécuter | Comparer les générations du nœud, du manifeste et de l'application réelle |
| État des processus | Quelles dépendances répondent actuellement | Tester la route destinée aux utilisateurs via la passerelle habituelle |

Une commande `release status` incomplète se termine avec le code `2`. Résolvez les preuves manquantes avant
d'utiliser le résultat dans une automatisation. La [référence CLI](../omnitron/cli.md#releases)
couvre également l'inspection des archives installées.

## Prévisualiser le changement {#preview-the-change}

Choisissez une [release qualifiée](../omnitron/releases.md#deploy-a-qualified-release).
Définissez `RELEASE_ID` dans votre shell sur son ID exact dans le catalogue. Un commit Git seul ne permet pas d'identifier
le runtime cible, le manifeste ou la réussite des vérifications de build.

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

Si le contrôleur doit récupérer une archive, utilisez **Récupérer et vérifier** dans la Console ou
`omnitron stack prepare-release` avec le même projet, la même pile et le même ID de release.
La préparation peut écrire dans le catalogue. Répétez les vérifications une fois qu'elle est terminée.

Passez en revue le destinataire, la release, l'infrastructure, l'historique des migrations et le chemin de retour arrière.
Lorsqu'une revue de déploiement est requise, utilisez l'action exacte renvoyée par le
contrôleur. Vérifiez à nouveau une sélection modifiée ou une revue expirée avant de l'appliquer.
Consultez les [règles de démarrage et d'arrêt](../omnitron/cli.md#stack-management).

## Suivre le lancement {#follow-the-launch}

Ouvrez la vue **Déploiements** du projet dans la Console et sélectionnez la pile cible.
Gardez la même activité ouverte entre les tentatives. Depuis un terminal, inspectez séparément le transfert
et les applications en cours d'exécution.

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

Si la connexion est interrompue, [inspectez les preuves du récepteur](../omnitron/releases.md#remote-start-evidence)
avant de réessayer. Lorsque toutes les générations prévues sont en cours d'exécution, vérifiez l'ID de release,
le manifeste et l'état de préparation sur le récepteur. Testez ensuite une requête réelle via la passerelle.
Un transfert terminé établit uniquement la livraison.

## Choisir votre voie {#choose-your-path}

| Cible | Commencer ici |
| --- | --- |
| Un hôte Linux ou une VM | [Exécuter avec systemd](./bare-metal.md) |
| Un conteneur sur un seul hôte | [Docker Compose](./docker.md) |
| Un cluster utilisant un ordonnanceur externe | [Kubernetes](./kubernetes.md) |
| Une plateforme d'applications gérée | [PaaS](./paas.md) |

Choisissez un seul propriétaire pour chaque processus. Si la plateforme externe supervise directement un service,
utilisez ses contrôles de déploiement et de retour arrière pour ce service.

## Liste de contrôle opérationnelle {#cross-cutting-concerns}

### Ce que vous livrez {#what-you-ship}

Conservez ensemble les archives qualifiées, le manifeste, les déclarations de projet et les ressources statiques.
Consignez le commit source, la plateforme et le runtime. [Vérifiez la cible de
build](../omnitron/releases.md#match-the-execution-target) avant de déplacer la release.

### Ce que la cible fournit {#what-you-provide-at-the-target}

Vérifiez la [version de Node.js](../getting-started/installation.md#prerequisites),
l'espace disque et l'accès à chaque base de données, cache et stockage d'objets déclaré.
Notez les identifiants des volumes persistants avant de remplacer tout conteneur.

### Variables d'environnement {#environment-variables--the-canonical-set}

| Paramètre | Portée |
| --- | --- |
| `OMNITRON_HOME` | État de l'instance. Utilisez le même répertoire pour le service et sa CLI. |
| `OMNITRON_RELEASES_DIR` | [Répertoire de stockage des releases](../omnitron/releases.md#choose-build-storage) absolu existant |
| Variables d'application | Définies par les sources de configuration et le préfixe d'environnement de chaque service |

### Journaux et métriques {#logs-and-metrics}

Utilisez l'[état du nœud](../omnitron/cli.md#check-a-running-node) pour faire correspondre les builds de rôle,
les processus et l'ancienneté de l'observation. Comparez les journaux applicatifs avec l'étape en échec
et la même génération. Un point de terminaison de gestion sain ne suffit pas à confirmer
que l'application est prête.

### Secrets {#secrets}

Gardez les identifiants hors des sources de release, des journaux et des exemples de déploiement.
Configurez le fournisseur de secrets de la cible et vérifiez l'accès sous le compte de service.

### Migrations {#migrations}

Comparez l'[historique des migrations](../omnitron/releases.md#inspect-migration-provenance)
avec le schéma actif. Répétez une interruption et un retour arrière après de nouvelles écritures.
Un démarrage avec `--infrastructure preserve` ignore la configuration initiale et les migrations. Utilisez un plan de
réconciliation validé lorsque la release nécessite l'un ou l'autre.

### Sauvegardes {#backups}

Vérifiez `omnitron backup list` et `omnitron backup schedules`. Consignez la base de données,
le propriétaire, l'horodatage et une destination de restauration testée. Sans argument de base de données,
`omnitron backup create` cible toutes les bases de données de la pile provisionnées localement.
Consultez les [portées de sauvegarde et vérifications de restauration](../omnitron/cli.md#backups).

### Disponibilité lors d'une release {#zero-downtime-deploys}

Un rechargement de worker et un déploiement de pile ont des effets différents. Prévisualisez l'arrêt
avec `omnitron stack stop example test --dry-run` lorsqu'un arrêt est nécessaire.
Passez en revue toutes les applications et tous les conteneurs concernés. Prévoyez le temps nécessaire à la récupération des bases de données,
au chargement des caches et aux sondes de dépendances avant de fixer la fenêtre de maintenance.

### Multi-région {#multi-region}

Commencez par une seule cible. Vérifiez sa release et son chemin de requête normal avant de modifier
une autre région. Documentez la manière dont les régions partagent les données et quelle copie accepte les écritures.

### Liste de contrôle d'observabilité {#observability-checklist}

- Comparez les releases sélectionnées et en cours d'exécution pour chaque application.
- Confirmez des générations de processus et des compteurs de redémarrage stables sur plusieurs sondes.
- Vérifiez les dépendances et une requête utilisateur via le point d'entrée habituel.

### Liste de contrôle de sécurité {#security-checklist-deploy-time}

- Confirmez l'identité du destinataire et la portée d'accès pour l'opération.
- Maintenez les interfaces d'administration sur le réseau de gestion prévu.
- Vérifiez le condensat de la release et la source des artefacts de récupération.

### Retour arrière {#rollback}

Choisissez la dernière release qualifiée capable de lire le schéma **actuel** et les nouveaux
enregistrements. Répétez [la prévisualisation](#preview-the-change) avec cet ID de release et le
destinataire actuel. Si cela devait écarter des écritures, utilisez la release de récupération compatible testée
ou arrêtez et passez en revue le plan de récupération des données.

Appliquez l'action validée et répétez la [vérification du lancement](#follow-the-launch).
Les anciennes commandes par application refusent le déploiement et le retour arrière.
[Voir le comportement de la CLI](../omnitron/cli.md#stack-deployment-and-rollback).

## Garder ces guides à portée de main {#read-the-per-target-guides}

[Linux](./bare-metal.md#updating) couvre les mises à jour de service.
[Kubernetes](./kubernetes.md#topology) indique quel contrôleur possède chaque processus.

## Voir aussi {#see-also}

- [Construire et inspecter une release](../omnitron/releases.md#build-and-inspect)
- [Architecture des nœuds et des flottes](../omnitron/architecture.md)
- [Opérations sur les projets et les piles](../omnitron/projects.md)
