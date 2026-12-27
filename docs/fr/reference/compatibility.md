---
id: "fr/reference/compatibility"
slug: "/fr/docs/reference/compatibility"
title: "Compatibilité et statut"
description: "Prérequis d'exécution, périmètres des paquets, gestion des versions et distinction entre les API implémentées et les propositions de conception."
locale: "fr"
canonicalId: "reference/compatibility"
canonicalSha256: "21a21fd8dce5147d"
---

# Compatibilité et statut {#compatibility-and-status}

L'[index des API](./api-index.mdx) enregistre un instantané Git des exports publics. Vérifiez le commit qui y figure par rapport au build que vous utilisez. Pour une installation depuis le registre, consultez les déclarations fournies et le tag correspondant à votre version exacte du paquet. Les [notes de version](../community/changelog.md) renvoient vers les fonctionnalités livrées et leurs guides.

| Composant | Prérequis ou périmètre |
| --- | --- |
| Titan | Node.js 22 ou plus récent, ESM |
| CLI et démon Omnitron | Node.js 22.14+ sur 22.x, 23.6+ sur 23.x, ou 24+ ([prérequis d'installation](../getting-started/installation.md#prerequisites)) |
| Espace de travail source | pnpm 12.16.1 ; utilisez la version indiquée dans le champ racine `packageManager` |
| Applications TypeScript | Décorateurs hérités et métadonnées de décorateur ; voir le [démarrage rapide](../getting-started/quickstart.md) |
| RPC navigateur | `netron-browser` ; HTTP et WebSocket, indépendant du framework d'interface utilisateur |
| Intégration React | `netron-react` et Prism ; consultez leurs `peerDependencies` pour les dépendances React et UI |
| Autres environnements d'exécution | Les [tests multi-environnements](../testing/cross-runtime.md) couvrent une sélection de paquets ; ils n'établissent pas de prise en charge du démon sur Bun ou Deno |
| IPC du démon | Sockets Unix ; validez votre système d'exploitation et votre cible de déploiement avant d'adopter le démon |
| Provisionnement d'infrastructure | Docker pour l'infrastructure en conteneurs ; le [bare-metal](../deployment/bare-metal.md) possède des prérequis distincts |
| Site de documentation | Un consommateur Lumen distinct avec son propre manifeste et sa propre version de TypeScript ; utilisez le pont SDK canonique pour les sources non publiées et un verrouillage du registre pour les paquets publiés |

## API implémentées par rapport aux propositions de conception {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) et [Flux d'événements](../omnitron/flows.md) incluent des flux de travail que vous pouvez utiliser en version 0.4.15. Les pages marquées **Design proposal** ou **Design RFC** décrivent des garanties supplémentaires ou un comportement au niveau applicatif. La [section autorisation](../auth/index.md) inclut de telles conceptions ; il ne s'agit pas d'un interrupteur qui installe un système complet de permissions.

Le démon définit les rôles d'opérateur `admin`, `operator` et `viewer`. L'accès est vérifié par rapport à la liste de rôles explicite de chaque méthode. Les identifiants du plan de contrôle utilisent une identité de service distincte. Consultez [Auth et RBAC](../omnitron/auth-rbac.md) pour connaître les limites ; les applications définissent leurs propres rôles d'utilisateur final.

## Gestion des versions {#versioning}

Omnitron est en version pré-1.0. Une version mineure peut modifier un contrat public. Avant de mettre à niveau :

1. Lisez le [journal des modifications](../community/changelog.md) et le guide de migration correspondant.
2. Commitez le fichier de verrouillage des paquets et compilez à partir de ce graphe de dépendances exact.
3. Compilez à la fois le serveur et le client par rapport au contrat prévu.
4. Exécutez un véritable appel RPC, l'authentification et votre procédure de reprise.
5. Conservez l'artefact d'application précédent ainsi qu'un plan de restauration de la base de données.

Un type partagé détecte les incompatibilités de code lors de la compilation. Il ne peut pas empêcher un client plus ancien, déjà déployé, d'appeler un serveur plus récent. Prévoyez une rétrocompatibilité ou un déploiement coordonné dans ce cas.

## Signaler un problème de compatibilité {#reporting-a-compatibility-problem}

Incluez la version du paquet, la version de Node.js, le système d'exploitation, le transport, la configuration du compilateur et une reproduction minimale dans une [issue](https://github.com/omnitron-dev/omni/issues).
