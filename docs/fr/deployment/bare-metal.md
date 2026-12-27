---
sidebar_position: 5
id: "fr/deployment/bare-metal"
slug: "/fr/docs/deployment/bare-metal"
title: "Linux avec systemd"
description: "Identifiez la portée du service, préparez la supervision et vérifiez une version sur un hôte Linux ou une machine virtuelle."
locale: "fr"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# Exécuter Omnitron sur Linux avec systemd {#run-omnitron-on-linux-with-systemd}

Commencez par le compte de service et son répertoire d'instance. Sur un hôte existant, inspectez l'installation actuelle avant de modifier les unités, le runtime ou la sélection d'applications. Conservez les builds de rôles actuels et les identifiants de version d'application pour la récupération.

## Topologie {#topology}

En [mode résident](../omnitron/architecture.md#component-map), systemd supervise l'owner et le guardian. Le guardian supervise le backend. L'owner exécute les processus applicatifs, qui peuvent survivre à un transfert compatible du backend.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Vérifiez le mode réel avec `omnitron status`. Un démon autonome peut n'avoir qu'un seul service. Utilisez les informations de rôle signalées par votre installation.

## Prérequis {#prerequisites}

- Vérifiez les [exigences du runtime](../getting-started/installation.md#prerequisites) pour la CLI et les applications.
- Choisissez un compte et un répertoire d'instance persistant. Utilisez la même variable `OMNITRON_HOME` lorsque vous inspectez cette instance.
- Vérifiez l'espace disque disponible pour le nouveau runtime, la version conservée et les données de récupération. Confirmez que le compte de service peut lire la configuration de l'application.

```bash
node --version
omnitron --version
omnitron service status
```

## Livrer le build {#ship-the-build}

Compilez et qualifiez l'application sur une cible compatible. [Préparez la version](../omnitron/releases.md#deploy-a-qualified-release) sur le contrôleur et vérifiez son destinataire. Une version d'application et le runtime Omnitron ont des identités et des procédures de mise à jour distinctes.

## Choisir une portée de service {#systemd-unit}

| Portée | Répertoire d'unités | Périmètre opérationnel |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Géré par le gestionnaire utilisateur du compte de service |
| `system` | `/etc/systemd/system/` | Installation au niveau de l'hôte avec validation administrative |

Pour une installation résidente existante dotée d'un runtime scellé sélectionné, préparez les définitions de service proposées dans la portée souhaitée. Cet exemple utilise le gestionnaire utilisateur. La préparation écrit un plan sans toucher aux processus en cours d'exécution.

```bash
omnitron service install --scope user --prepare
```

Vérifiez les empreintes du runtime, la portée et l'identité de l'instance. Un owner sélectionné indépendamment doit répondre aux exigences du backend. Consultez [la préparation des services et les paires système](../omnitron/cli.md#omnitron-service-installuninstallstatus) pour les étapes relatives au compte Linux dédié et à l'administrateur.

## Activer et vérifier {#enable--start}

Pour la portée utilisateur ci-dessus, l'installation utilise `omnitron service install --scope user`. N'installez qu'après avoir examiné le plan et effectué tout arrêt requis. Si vous avez fourni une empreinte d'owner lors de la préparation, indiquez la même empreinte lors de l'installation. Conservez le plan et le runtime précédents disponibles jusqu'à la recette.

Relisez le résultat sous le même compte.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Pour la portée système, inspectez le gestionnaire système sans `--user`. Faites correspondre les commits de l'owner, du guardian et du backend avec le plan. Examinez toute observation d'owner manquante ou obsolète avant de modifier les applications.

## Configuration de la base de données {#database-setup}

Identifiez la base de données et le volume utilisés par chaque service. Comparez le schéma actif avec [l'historique des migrations](../omnitron/releases.md#inspect-migration-provenance). Testez la récupération sur une copie isolée avant d'accepter une modification de schéma.

## Proxy inverse {#reverse-proxy-nginx}

Acheminez le nom d'hôte public vers la passerelle applicative prévue. Gardez l'écouteur de gestion privé. Vérifiez une requête utilisateur normale via la route publique ainsi qu'une vérification de disponibilité distincte pour chaque dépendance.

## Certificats TLS {#tls-via-lets-encrypt}

Utilisez le fournisseur de certificats configuré pour votre ingress. Confirmez le nom d'hôte, la chaîne et le chemin de renouvellement depuis l'extérieur de l'hôte après une modification du proxy.

## Mise à jour {#updating}

| Modification | Procédure |
| --- | --- |
| Code applicatif | [Examiner et lancer une version](./index.md#preview-the-change) |
| Backend uniquement | Vérifiez [l'identité des rôles et le transfert](../omnitron/architecture.md#component-map) et assurez-vous que les générations d'applications survivent |
| Owner ou guardian | Passez en revue les définitions de service, le temps d'arrêt, les données conservées et le plan de retour arrière avant de remplacer les rôles |

Si la connexion de gestion est interrompue, [inspectez la tentative existante](../omnitron/releases.md#remote-start-evidence) avant de lancer une seconde modification. Un nouvel owner peut avoir besoin de vérifier ou de réinstaller les artefacts applicatifs sélectionnés. Confirmez le déploiement sur le destinataire.

## Sauvegardes {#backups}

Vérifiez [la planification et les résultats réels des sauvegardes](../omnitron/cli.md#backups) sur le démon responsable de chaque base de données. Incluez les volumes externes dans le plan de récupération. Un basculement de version seul ne permet pas de restaurer le contenu d'une base de données.

## Flotte multi-serveurs {#multi-server-fleet}

Pour chaque hôte, exécutez les [vérifications d'état à distance](../omnitron/cli.md#check-a-running-node) et consignez les rôles actuels. Utilisez le [flux de travail Fleet](../omnitron/cli.md#fleet-operations) pour les changements de runtime sur les nœuds enregistrés.

## Surveillance {#monitoring}

Comparez l'état des services avec `omnitron stack status example test` pour le projet et la stack enregistrés. Inspectez la même plage horaire dans les journaux de l'application et dans le journal systemd. Pour les services utilisateur, exécutez la commande suivante.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Pare-feu {#firewall}

Inventoriez les écouteurs actifs et les clients autorisés sur cet hôte. Vérifiez que seul l'ingress prévu est accessible publiquement et que la route de gestion fonctionne depuis le contrôleur.

## Liste de contrôle de durcissement {#hardening-checklist}

- Vérifiez l'identité du service et les permissions sur ses fichiers d'état et d'identifiants.
- Gardez les secrets hors des archives applicatives et des journaux.
- Vérifiez que le runtime conservé et la version précédente sont toujours disponibles.
- Testez une récupération avec les données que les utilisateurs auraient écrites après le déploiement.

## Quand choisir un hôte Linux {#when-bare-metal-beats-dockerk8s}

Choisissez ce modèle lorsque votre équipe gère l'hôte, le stockage, l'ingress et la récupération. Si un ordonnanceur gère déjà les réplicas applicatifs, utilisez ses contrôles de cycle de vie et d'état de santé pour ces charges de travail.

## Voir aussi {#see-also}

- [Liste de contrôle de déploiement](./index.md)
- [Opérations sur les projets et les stacks](../omnitron/projects.md)
- [Sauvegardes et récupération des données](../omnitron/cli.md#backups)
