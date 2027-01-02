---
sidebar_position: 0
id: "fr/getting-started/package-registry"
slug: "/fr/docs/getting-started/package-registry"
title: "Registre de paquets"
description: "Installez les paquets publiés sans jeton, vérifiez la source des paquets et résolvez les erreurs de routage ou d’intégrité."
locale: "fr"
canonicalId: "getting-started/package-registry"
canonicalSha256: "348fcc887a9599d0"
---

# Se connecter au registre Omnitron {#connect-to-the-omnitron-registry}

**Vous pouvez installer des paquets sans vous connecter.** Utilisez `https://registry.omnitron.dev/` pour Omnitron, Xec, Kysera et leurs dépendances tierces. Seuls les éditeurs ont besoin d’un accès spécifique.

| Votre besoin | Par où commencer |
| --- | --- |
| Vérifier le premier paquet | [Lire la version publiée](#access) |
| Configurer une application | [Définir le registre du projet](#project) |
| Compiler en CI | [Utiliser le fichier de verrouillage figé](#ci) |
| Publier une version de la plateforme | [Processus de publication](../community/contributing.md#release-process) |

## 1. Vérifier l’accès aux paquets {#access}

Avant de modifier les paramètres d’un projet, vérifiez la version exacte de Titan utilisée dans le [démarrage rapide](./quickstart.md).

```bash
npm view @omnitron-dev/titan@0.4.48 version --registry=https://registry.omnitron.dev/
```

Vous devez obtenir `0.4.48`. Cette commande vérifie les métadonnées publiées d’un paquet spécifique. La racine du registre ou un simple ping ne suffit pas à confirmer que cette version est disponible.

## 2. Définir le registre du projet {#project}

Le registre héberge les paquets `@omnitron-dev`, `@xec-sh` et `@kysera` et relaie les dépendances tierces. Configurez à la fois la route par défaut et les routes propres à chaque portée pour regrouper ces téléchargements.

### npm {#npm}

Ajoutez les entrées suivantes au fichier `.npmrc` du projet. npm ignore le fichier du projet lors des installations globales ; passez donc `--registry=https://registry.omnitron.dev/` lorsque vous installez une CLI globale.

```ini
registry=https://registry.omnitron.dev/
@omnitron-dev:registry=https://registry.omnitron.dev/
@xec-sh:registry=https://registry.omnitron.dev/
@kysera:registry=https://registry.omnitron.dev/
```

### pnpm 12 {#pnpm}

Fusionnez cette correspondance dans `pnpm-workspace.yaml` à la racine de l’espace de travail. Conservez les paquets d’espace de travail existants ainsi que les autres paramètres. L’entrée `@` définit le registre par défaut. Les autres entrées acheminent explicitement les trois portées propriétaires.

```yaml
registries:
  https://registry.omnitron.dev/:
    scopes: ["@", "@omnitron-dev", "@xec-sh", "@kysera"]
```

Vérifiez la route depuis l’espace de travail avant d’installer. L’URL de l’archive tar doit commencer par `https://registry.omnitron.dev/`.

```bash
pnpm view @omnitron-dev/titan dist.tarball
pnpm view @xec-sh/cli version
pnpm view @kysera/core version
```

## 3. Installer et vérifier {#verify}

Pour un nouveau projet, suivez le [démarrage rapide](./quickstart.md). Pour une copie de travail existante, utilisez son gestionnaire épinglé et son fichier de verrouillage. Avec `pnpm-lock.yaml`, exécutez `pnpm install --frozen-lockfile`. Avec `package-lock.json`, exécutez `npm ci`.

Un commit source, un paquet publié et un démon en cours d’exécution peuvent avoir des versions différentes. Comparez le paquet installé avec l’étiquette du registre avant de diagnostiquer une mise à niveau.

```bash
npm ls @omnitron-dev/titan
npm view @omnitron-dev/titan dist-tags.latest
```

Pour une version exacte, comparez son `dist.integrity` avec le fichier de verrouillage et le SHA-512 de l’[archive téléchargée](../omnitron/releases.md#promoting-a-dependency-from-npm). Pour un nœud en cours d’exécution, [inspectez chaque rôle](../omnitron/cli.md#check-a-running-node).

## Lire des paquets en CI {#ci}

Commitez le routage du registre, l’épinglage du gestionnaire de paquets et le fichier de verrouillage. Effectuez l’installation avec la même commande figée que celle exécutée en local. Gardez les identifiants de publication hors des tâches de compilation, des caches et des journaux.

La [compilation du site web](../lumen/this-site.md) vérifie l’archive du gestionnaire de paquets par rapport à son fichier de verrouillage avant l’installation. La publication utilise un [workflow de publication](../community/contributing.md#release-process) distinct.

## Diagnostiquer une installation {#troubleshooting}

| Symptôme | Vérification suivante |
| --- | --- |
| `401` ou `E401` à l’installation | Vérifiez l’URL effective et tout identifiant de registre obsolète dans votre configuration utilisateur. Répétez [la vérification du paquet](#access) depuis un environnement propre. |
| `403` | Vérifiez la portée et l’opération. L’accès public en lecture n’accorde aucun droit de publication. |
| `404` | Vérifiez le paquet et la version exacts avec `npm view`. Confirmez que la version a bien été publiée. |
| Une requête part vers un ancien registre | Vérifiez la correspondance de l’espace de travail, les surcharges d’environnement et les URL d’archives explicites dans le fichier de verrouillage. Validez le condensat de l’archive avant de modifier une URL verrouillée. |
| pnpm signale qu’un paquet est trop récent | Une archive importée peut avoir un horodatage de publication récent. Attendez la fin de la fenêtre d’ancienneté, ou demandez une exception temporaire pour la version exacte après vérification SHA-512. Laissez la politique de l’espace de travail activée. |
| Non-concordance d’intégrité | Arrêtez l’opération. Comparez la version exacte, la réponse du registre, le fichier de verrouillage et le reçu de publication avant de réessayer. |

Le registre ne dispose d’aucun point de terminaison d’audit. La [compilation du site web](../lumen/this-site.md) vérifie séparément les versions verrouillées. L’accès aux paquets et les vérifications d’avis de sécurité peuvent échouer indépendamment.
