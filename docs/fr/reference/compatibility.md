---
id: "fr/reference/compatibility"
slug: "/fr/docs/reference/compatibility"
title: "Compatibilité et statut"
description: "Prérequis d'exécution, périmètres des paquets, gestion des versions et distinction entre API implémentées et propositions de conception."
locale: "fr"
canonicalId: "reference/compatibility"
canonicalSha256: "e6d620041b21f9e9"
---

# Compatibilité et statut {#compatibility-and-status}

L'[index des API](./api-index.mdx) consigne un instantané Git des exports publics. Comparez le commit qui y figure avec la build que vous utilisez. Pour une installation depuis un registre, consultez les déclarations fournies ainsi que le tag correspondant à la version exacte de votre paquet. Les [notes de version](../community/changelog.md) renvoient vers les fonctionnalités livrées et leurs guides.

| Surface | Prérequis ou périmètre |
| --- | --- |
| Titan | Node.js 22 ou plus récent (Bun `>=1.2.0` en option), ESM |
| Lumen, `titan-lumen`, `netron-react` et `testing` | Node.js 22.12 ou plus récent (`>=22.12.0`) |
| CLI Omnitron et démon | Node.js 22.14+ sur 22.x, 23.6+ sur 23.x ou 24+ ([prérequis d'installation](../getting-started/installation.md#prerequisites)) |
| Journal des tâches de stockage (`openStorageJournal`) | Hôte POSIX et `node:sqlite` de Node.js avec `enableDefensive` et `StatementSync.prototype.iterate` (référence testée : Node.js 24.13.0) |
| Espace de travail source | pnpm 12.31.0 ; utilisez la version indiquée dans le champ `packageManager` à la racine |
| Applications TypeScript | Décorateurs historiques et métadonnées de décorateurs ; consultez le [démarrage rapide](../getting-started/quickstart.md) |
| RPC navigateur | `netron-browser` ; HTTP et WebSocket, indépendant du framework d'interface |
| Intégration React | `netron-react` et Prism ; consultez leurs `peerDependencies` pour les dépendances React et d'interface |
| Autres environnements d'exécution | Les [tests multi-environnements](../testing/cross-runtime.md) couvrent une sélection de paquets ; ils n'établissent pas la prise en charge du démon sur Bun ou Deno |
| IPC du démon | Sockets Unix ; validez votre système d'exploitation et votre cible de déploiement avant d'adopter le démon |
| Provisionnement d'infrastructure | Docker pour l'infrastructure en conteneurs ; le mode [bare-metal](../deployment/bare-metal.md) comporte des prérequis distincts |
| Site de documentation | Un consommateur Lumen distinct avec son propre manifeste et sa propre version de TypeScript ; utilisez le pont SDK canonique pour les sources non publiées et un verrouillage de registre pour les paquets publiés |

## API implémentée et propositions de conception {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) et les [flux d'événements](../omnitron/flows.md) incluent des workflows disponibles depuis la version 0.4.15 (version actuelle : `0.4.51`). Les pages marquées **Proposition de conception** ou **RFC de conception** décrivent des garanties supplémentaires ou des comportements au niveau applicatif. La [section d'autorisation](../auth/index.md) inclut de telles propositions ; il ne s'agit pas d'un interrupteur installant un système de permissions complet.

Le démon définit les rôles d'opérateur `admin`, `operator` et `viewer`. L'accès est vérifié par rapport à la liste explicite des rôles de chaque méthode. Les identifiants du plan de contrôle utilisent une identité de service distincte. Consultez [Authentification et RBAC](../omnitron/auth-rbac.md) pour connaître ces périmètres ; les applications définissent leurs propres rôles pour les utilisateurs finaux.

## Gestion des versions {#versioning}

Omnitron est en version pré-1.0. Une version mineure peut modifier un contrat public.
Avant de mettre à niveau :

1. Lisez le [journal des modifications](../community/changelog.md) et le guide de migration correspondant.
2. Commitez le fichier de verrouillage des paquets et effectuez la build à partir de ce graphe de dépendances exact.
3. Compilez le serveur et le client en ciblant le contrat prévu.
4. Testez un véritable appel RPC, l'authentification ainsi que votre procédure de reprise.
5. Conservez l'artefact applicatif précédent ainsi qu'un plan de restauration de la base de données.

Un type partagé détecte le code incompatible lors de la compilation. Il ne peut pas empêcher un client plus ancien, déjà déployé, d'appeler un serveur plus récent. Prévoyez une rétrocompatibilité ou un déploiement coordonné pour ce cas de figure.

## Signaler un problème de compatibilité {#reporting-a-compatibility-problem}

Indiquez la version du paquet, la version de Node.js, le système d'exploitation, le transport, la configuration du compilateur et une reproduction minimale dans une [issue](https://github.com/omnitron-dev/omni/issues).
