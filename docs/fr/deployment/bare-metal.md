---
sidebar_position: 5
id: "fr/deployment/bare-metal"
slug: "/fr/docs/deployment/bare-metal"
title: "Linux avec systemd"
description: "Identifiez la portée du service, préparez la supervision et vérifiez une release sur un hôte ou une VM Linux."
locale: "fr"
canonicalId: "deployment/bare-metal"
canonicalSha256: "5bc3f717f9eaaa90"
---

# Exécuter Omnitron sur Linux avec systemd {#run-omnitron-on-linux-with-systemd}

Commencez par le compte de service et son répertoire d'instance. Sur un hôte
existant, inspectez l'installation actuelle avant de modifier les unités, le
runtime ou la sélection d'application. Conservez les builds de rôles actuels et
les identifiants de release applicative pour la reprise sur incident.

## Topologie {#topology}

En [mode résident](../omnitron/architecture.md#component-map), systemd supervise
le processus owner et le guardian. Le guardian supervise le backend. L'owner
exécute les processus applicatifs, qui peuvent survivre à une passation
compatible du backend.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Vérifiez le mode réel avec `omnitron status`. Un démon autonome peut ne disposer
que d'un seul service. Utilisez les informations de rôle signalées par votre
installation.

## Prérequis {#prerequisites}

- Vérifiez les [prérequis d'exécution](../getting-started/installation.md#prerequisites)
  pour la CLI et les applications.
- Choisissez un compte et un répertoire d'instance persistant. Utilisez la même
  variable `OMNITRON_HOME` lorsque vous inspectez cette instance.
- Vérifiez l'espace disque disponible pour le nouveau runtime, la release
  conservée et les données de récupération. Confirmez que le compte de service
  peut lire la configuration de l'application.

```bash
node --version
omnitron --version
omnitron service status
```

## Livrer le build {#ship-the-build}

Compilez et qualifiez l'application sur une cible compatible.
[Préparez la release](../omnitron/releases.md#deploy-a-qualified-release)
sur le contrôleur et vérifiez son destinataire. Une release applicative et le
runtime Omnitron ont des identités et des procédures de mise à jour distinctes.

## Choisir une portée de service {#systemd-unit}

| Portée | Répertoire des unités | Périmètre opérationnel |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Gérée par le gestionnaire utilisateur du compte de service |
| `system` | `/etc/systemd/system/` | Installation au niveau de l'hôte avec validation administrative |

Pour une installation résidente existante avec un runtime scellé sélectionné,
préparez les définitions de service proposées sous la portée visée. Cet exemple
utilise le gestionnaire utilisateur. La préparation écrit un plan et laisse les
processus en cours d'exécution intacts.

```bash
omnitron service install --scope user --prepare
```

Vérifiez les empreintes (hashes) du runtime, la portée et l'identité de
l'instance. Un owner sélectionné indépendamment doit répondre aux exigences du
backend. Pour un hôte Debian ou Ubuntu x86-64 vierge, vous pouvez publier une
distribution Linux x64 `v24.10.0` vérifiée sur le contrôleur avec `pnpm exec xec
publish-initial-runtime` et exécuter **Nodes → Install Omnitron** dans Console
(ce qui crée le compte verrouillé `omnitron` dans `/var/lib/omnitron-node`,
installe les paquets système manquants, active systemd linger ainsi que les deux
unités `/etc/systemd/system`, vérifie les trois rôles et inscrit l'hôte aux
mises à jour gérées sans qu'aucun Node, npm ou checkout ne soit requis sur la
cible). Sinon, pour provisionner manuellement un hôte Linux vide en tant que
nœud système résident à compte dédié, initialisez uniquement la politique du
nœud résident (`omnitron service initialize-system-slave --check` puis
`<review>`), exécutez `omnitron service install --scope system --prepare`,
publiez le premier enregistrement privé de supervision (`omnitron service
publish-initial-system-plan --check` puis `<review>`), et demandez à
l'administrateur root de passer en revue et d'installer la paire d'unités
`/etc/systemd/system` arrêtée avec `omnitron service system-pair-initial
review|install|observe --publication <base64url>` dans un environnement propre.
Sur un nœud système initial intact sans Docker et sans charges de travail,
`omnitron health` signale Docker comme `not-required` jusqu'à ce que Docker ou
une charge de travail soit introduit ; si Docker en mode rootless tourne déjà
pour le compte de service, la première préparation système enregistre son socket
`DOCKER_HOST` vérifié. Consultez
[la préparation de service et les paires système](../omnitron/cli.md#omnitron-service-installuninstallstatus)
et [la livraison système Linux](../omnitron/cluster.md#linux-system-delivery)
pour connaître les étapes relatives au compte Linux dédié et à l'administrateur.

## Activer et vérifier {#enable--start}

Pour la portée utilisateur ci-dessus, l'installation utilise `omnitron service install --scope user`.
N'installez qu'après avoir examiné le plan et effectué tout arrêt requis.
Si vous avez fourni une empreinte d'owner lors de la préparation, fournissez la
même empreinte lors de l'installation.
Conservez le plan et le runtime précédents disponibles jusqu'à l'acceptation.

Relisez le résultat sous le même compte.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Pour la portée système, inspectez le gestionnaire système sans `--user`. Faites
correspondre les commits de l'owner, du guardian et du backend avec ceux du
plan. Examinez toute observation d'owner manquante ou obsolète avant de
modifier des applications.

## Configuration de la base de données {#database-setup}

Identifiez la base de données et le volume utilisés par chaque service. Comparez
le schéma en production avec [l'historique des migrations](../omnitron/releases.md#inspect-migration-provenance).
Testez la récupération sur une copie isolée avant d'accepter un changement de
schéma.

## Proxy inverse {#reverse-proxy-nginx}

Acheminez le nom d'hôte public vers la passerelle applicative prévue. Gardez
l'écouteur de gestion privé. Vérifiez une requête utilisateur normale via la
route publique ainsi qu'une vérification de disponibilité distincte pour chaque
dépendance.

## Certificats TLS {#tls-via-lets-encrypt}

Utilisez le fournisseur de certificats configuré pour votre point d'entrée
(ingress). Confirmez le nom d'hôte, la chaîne et le circuit de renouvellement
depuis l'extérieur de l'hôte après toute modification du proxy.

## Mise à jour {#updating}

| Changement | Procédure |
| --- | --- |
| Code applicatif | [Examiner et lancer une release](./index.md#preview-the-change) |
| Backend uniquement | Vérifiez [l'identité des rôles et la passation](../omnitron/architecture.md#component-map) et assurez-vous que les générations applicatives survivent |
| Owner ou guardian | Passez en revue les définitions de service, le temps d'arrêt, les données conservées et le plan de retour arrière avant de remplacer les rôles |

Si la connexion de gestion est interrompue, [inspectez la tentative existante](../omnitron/releases.md#remote-start-evidence)
avant d'émettre un second changement. Un nouvel owner peut avoir besoin de
vérifier ou de réinstaller les artefacts applicatifs sélectionnés. Confirmez le
déploiement sur le destinataire.

## Sauvegardes {#backups}

Vérifiez [la planification et les résultats réels des sauvegardes](../omnitron/cli.md#backups)
sur le démon responsable de chaque base de données. Incluez les volumes
externes dans le plan de reprise. Un simple basculement de release ne peut pas
restaurer le contenu d'une base de données.

## Flotte multi-serveurs {#multi-server-fleet}

Pour chaque hôte, exécutez les [vérifications d'état à distance](../omnitron/cli.md#check-a-running-node)
et consignez les rôles actuels. Utilisez [le workflow Fleet](../omnitron/cli.md#fleet-operations)
pour appliquer les changements de runtime sur les nœuds enregistrés.

## Supervision {#monitoring}

Comparez l'état du service avec `omnitron stack status example test` pour le
projet et la stack enregistrés. Inspectez la même plage horaire dans les
journaux de l'application et dans le journal systemd. Pour les services
utilisateur, exécutez la commande suivante.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Pare-feu {#firewall}

Inventoriez les écouteurs actifs et les clients autorisés sur cet hôte.
Vérifiez que seul le point d'entrée prévu est accessible publiquement et que la
route de gestion fonctionne depuis le contrôleur.

## Liste de contrôle de durcissement {#hardening-checklist}

- Vérifiez l'identité du service et les permissions sur ses fichiers d'état et
  d'identifiants.
- Maintenez les secrets hors des archives applicatives et des journaux.
- Vérifiez que le runtime conservé et la release précédente sont toujours
  disponibles.
- Testez une récupération avec les données que les utilisateurs auraient écrites
  après le déploiement.

## Quand choisir un hôte Linux {#when-bare-metal-beats-dockerk8s}

Choisissez ce modèle lorsque votre équipe gère l'hôte, le stockage, le point
d'entrée (ingress) et la récupération. Si un orchestrateur gère déjà les
réplicas applicatifs, utilisez ses contrôles de cycle de vie et de santé pour
ces charges de travail.

## Voir aussi {#see-also}

- [Liste de contrôle de déploiement](./index.md)
- [Opérations sur les projets et les stacks](../omnitron/projects.md)
- [Sauvegardes et récupération des données](../omnitron/cli.md#backups)
