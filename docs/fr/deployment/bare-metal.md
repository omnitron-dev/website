---
sidebar_position: 5
id: "fr/deployment/bare-metal"
slug: "/fr/docs/deployment/bare-metal"
title: "Linux avec systemd"
description: "Identifiez la portée du service, préparez la supervision et vérifiez une version sur un hôte ou une VM Linux."
locale: "fr"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# Exécuter Omnitron sur Linux avec systemd {#run-omnitron-on-linux-with-systemd}

Commencez par le compte de service et son répertoire d'instance. Sur un hôte existant,
inspectez l'installation actuelle avant de modifier les unités, le runtime ou la sélection
d'application. Conservez les builds de rôles et les identifiants de version d'application
actuels à des fins de restauration.

## Topologie {#topology}

En [mode résident](../omnitron/architecture.md#component-map), systemd supervise
l'owner et le guardian. Le guardian supervise le backend. L'owner exécute les
processus applicatifs, qui peuvent survivre à un transfert compatible du backend.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Vérifiez le mode réel avec `omnitron status`. Un démon autonome peut ne comporter
qu'un seul service. Utilisez les informations de rôle signalées par votre installation.

## Prérequis {#prerequisites}

- Vérifiez les [exigences d'exécution](../getting-started/installation.md#prerequisites)
  pour la CLI et les applications.
- Choisissez un compte et un répertoire d'instance persistant. Utilisez la même
  variable `OMNITRON_HOME` lorsque vous inspectez cette instance.
- Vérifiez l'espace disque disponible pour le nouveau runtime, la version conservée
  et les données de restauration. Confirmez que le compte de service peut lire
  la configuration de l'application.

```bash
node --version
omnitron --version
omnitron service status
```

## Livrer le build {#ship-the-build}

Compilez et qualifiez l'application sur une cible compatible.
[Préparez la version](../omnitron/releases.md#deploy-a-qualified-release)
sur le contrôleur et vérifiez son destinataire. Une version d'application et le
runtime Omnitron disposent d'identités et de procédures de mise à jour distinctes.

## Choisir une portée de service {#systemd-unit}

| Portée | Répertoire des unités | Périmètre opérationnel |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Géré par le gestionnaire utilisateur du compte de service |
| `system` | `/etc/systemd/system/` | Installation au niveau de l'hôte avec revue administrative |

Pour une installation résidente existante dotée d'un runtime scellé sélectionné,
préparez les définitions de service proposées sous la portée souhaitée. Cet exemple
utilise le gestionnaire utilisateur. La préparation écrit un plan et laisse les
processus en cours d'exécution intacts.

```bash
omnitron service install --scope user --prepare
```

Vérifiez les empreintes du runtime, la portée et l'identité de l'instance. Un owner
sélectionné indépendamment doit satisfaire aux exigences du backend. Pour un hôte
Linux vierge mis en service en tant que nœud esclave système résident à compte dédié,
initialisez uniquement la politique d'esclave résident (`omnitron service initialize-system-slave --check`
puis `<review>`), exécutez `omnitron service install --scope system --prepare`, publiez
le premier enregistrement de supervision privé (`omnitron service publish-initial-system-plan
--check` puis `<review>`), et demandez à l'administrateur root de passer en revue et
d'installer la paire d'unités `/etc/systemd/system` à l'arrêt avec `omnitron service
system-pair-initial review|install|observe --publication <base64url>` dans un environnement
propre. Consultez [la préparation des services et les paires système](../omnitron/cli.md#omnitron-service-installuninstallstatus)
ainsi que [la livraison système Linux](../omnitron/cluster.md#linux-system-delivery)
pour connaître les étapes relatives au compte Linux dédié et à l'administrateur.

## Activer et vérifier {#enable--start}

Pour la portée utilisateur ci-dessus, l'installation utilise `omnitron service install --scope user`.
N'installez qu'après avoir examiné le plan et effectué tout arrêt requis.
Si vous avez fourni une empreinte d'owner lors de la préparation, indiquez la même
empreinte lors de l'installation. Conservez le plan précédent et le runtime disponibles
jusqu'à l'acceptation.

Relisez le résultat sous le même compte.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Pour la portée système, inspectez le gestionnaire système sans `--user`. Faites
correspondre les commits de l'owner, du guardian et du backend avec le plan.
Examinez toute observation d'owner manquante ou obsolète avant de modifier les applications.

## Configuration de la base de données {#database-setup}

Identifiez la base de données et le volume utilisés par chaque service. Comparez le
schéma actif avec l'[historique des migrations](../omnitron/releases.md#inspect-migration-provenance).
Testez la restauration sur une copie isolée avant d'accepter une modification de schéma.

## Proxy inverse {#reverse-proxy-nginx}

Acheminez le nom d'hôte public vers la passerelle applicative prévue. Gardez
l'écouteur de gestion privé. Vérifiez une requête utilisateur normale via la route
publique ainsi qu'un contrôle de disponibilité distinct pour chaque dépendance.

## Certificats TLS {#tls-via-lets-encrypt}

Utilisez le fournisseur de certificats configuré pour votre ingress. Confirmez le
nom d'hôte, la chaîne de certification et le chemin de renouvellement depuis
l'extérieur de l'hôte après une modification du proxy.

## Mise à jour {#updating}

| Modification | Procédure |
| --- | --- |
| Code applicatif | [Examiner et lancer une version](./index.md#preview-the-change) |
| Backend uniquement | Vérifiez [l'identité des rôles et le transfert](../omnitron/architecture.md#component-map) et assurez-vous que les générations applicatives survivent |
| Owner ou guardian | Passez en revue les définitions de service, l'indisponibilité, les données conservées et le plan de retour arrière avant de remplacer les rôles |

En cas de déconnexion de la gestion, [inspectez la tentative existante](../omnitron/releases.md#remote-start-evidence)
avant de soumettre une seconde modification. Un nouvel owner peut avoir besoin de
vérifier ou de réinstaller les artefacts applicatifs sélectionnés. Confirmez le
déploiement sur le destinataire.

## Sauvegardes {#backups}

Vérifiez la [planification et les résultats effectifs des sauvegardes](../omnitron/cli.md#backups)
sur le démon responsable de chaque base de données. Incluez les volumes externes dans
le plan de restauration. Un changement de version seul ne peut pas restaurer le contenu
d'une base de données.

## Flotte multi-serveurs {#multi-server-fleet}

Pour chaque hôte, exécutez les [vérifications d'état à distance](../omnitron/cli.md#check-a-running-node)
et consignez les rôles actuels. Utilisez le [workflow Fleet](../omnitron/cli.md#fleet-operations)
pour appliquer des modifications de runtime sur les nœuds enregistrés.

## Surveillance {#monitoring}

Comparez l'état des services avec `omnitron stack status example test` pour le projet
et la pile enregistrés. Inspectez la même plage horaire dans les journaux applicatifs
et dans le journal systemd. Pour les services utilisateur, exécutez la commande suivante.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Pare-feu {#firewall}

Inventoriez les écouteurs actifs et les clients autorisés sur cet hôte. Vérifiez que
seul l'ingress prévu est accessible publiquement et que la route de gestion fonctionne
depuis le contrôleur.

## Liste de contrôle de durcissement {#hardening-checklist}

- Vérifiez l'identité du service et les permissions sur ses fichiers d'état et d'identifiants.
- Gardez les secrets hors des archives applicatives et des journaux.
- Vérifiez que le runtime conservé et la version précédente sont toujours disponibles.
- Testez une restauration avec les données que les utilisateurs auraient écrites après le déploiement.

## Quand choisir un hôte Linux {#when-bare-metal-beats-dockerk8s}

Choisissez ce modèle lorsque votre équipe gère l'hôte, le stockage, l'ingress et la
restauration. Si un ordonnanceur gère déjà les réplicas applicatifs, utilisez ses
contrôles de cycle de vie et d'état de santé pour ces charges de travail.

## Voir aussi {#see-also}

- [Liste de contrôle de déploiement](./index.md)
- [Opérations sur les projets et les piles](../omnitron/projects.md)
- [Sauvegardes et restauration des données](../omnitron/cli.md#backups)
