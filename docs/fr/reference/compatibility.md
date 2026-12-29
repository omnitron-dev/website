---
id: "fr/reference/compatibility"
slug: "/fr/docs/reference/compatibility"
title: "Compatibilité et statut"
description: "Prérequis d'exécution, limites des paquets, gestion des versions et distinction entre les API implémentées et les propositions de conception."
locale: "fr"
canonicalId: "reference/compatibility"
canonicalSha256: "0fc9b649dfeaef01"
---

# Compatibilité et statut {#compatibility-and-status}

L'[index des API](./api-index.mdx) enregistre un instantané Git des exportations publiques. Vérifiez le commit qui y est indiqué par rapport au build que vous utilisez. Pour une installation depuis un registre, consultez les déclarations fournies et le tag correspondant à votre version exacte du paquet. Les [notes de version](../community/changelog.md) renvoient aux fonctionnalités publiées et à leurs guides.

| Surface | Prérequis ou limite |
| --- | --- |
| Titan | Node.js 22 ou plus récent (Bun `>=1.2.0` facultatif), ESM |
| Lumen, `titan-lumen`, `netron-react` et `testing` | Node.js 22.12 ou plus récent (`>=22.12.0`) |
| CLI et démon Omnitron | Node.js 22.14+ sur 22.x, 23.6+ sur 23.x, ou 24+ ([prérequis d'installation](../getting-started/installation.md#prerequisites)) |
| Espace de travail source | pnpm 12.16.1 ; utilisez la version indiquée dans le champ racine `packageManager` |
| Applications TypeScript | Décorateurs hérités et métadonnées de décorateurs ; voir le [démarrage rapide](../getting-started/quickstart.md) |
| RPC navigateur | `netron-browser` ; HTTP et WebSocket, indépendant du framework d'interface utilisateur |
| Intégration React | `netron-react` et Prism ; consultez leurs `peerDependencies` pour les dépendances React et d'interface utilisateur |
| Autres environnements d'exécution | Les [tests multi-environnements d'exécution](../testing/cross-runtime.md) couvrent une sélection de paquets ; ils n'établissent pas la prise en charge du démon sur Bun ou Deno |
| IPC du démon | Sockets Unix ; validez votre système d'exploitation et votre cible de déploiement avant d'adopter le démon |
| Provisionnement d'infrastructure | Docker pour les infrastructures basées sur des conteneurs ; le [bare-metal](../deployment/bare-metal.md) comporte des prérequis distincts |
| Site de documentation | Un consommateur Lumen distinct avec son propre manifeste et sa propre version de TypeScript ; utilisez le pont SDK canonique pour les sources non publiées et un verrouillage de registre pour les paquets publiés |

## API implémentée contre conception {#implemented-api-versus-design}

[Agent Studio](../omnitron/studio.md#team-room) et les [flux d'événements](../omnitron/flows.md) incluent des workflows disponibles depuis la version 0.4.15 (version actuelle : `0.4.43`). Les pages marquées **Proposition de conception** ou **RFC de conception** décrivent des garanties supplémentaires ou des comportements au niveau applicatif. La
[section sur l'autorisation](../auth/index.md) inclut de telles conceptions ; il ne s'agit pas
d'un interrupteur qui installe un système complet de permissions.

Le démon définit les rôles d'opérateur `admin`, `operator` et `viewer`. L'accès est
vérifié par rapport à la liste explicite de rôles de chaque méthode. Les identifiants du plan de contrôle
utilisent une identité de service distincte. Voir [Auth & RBAC](../omnitron/auth-rbac.md)
pour connaître les limites ; les applications définissent leurs propres rôles d'utilisateur final.

## Gestion des versions {#versioning}

Omnitron est en version pré-1.0. Une version mineure peut modifier un contrat public.
Avant de mettre à niveau :

1. Lisez le [journal des modifications](../community/changelog.md) et le guide de migration correspondant.
2. Validez le fichier de verrouillage des paquets et compilez à partir de ce graphe de dépendances exact.
3. Compilez à la fois le serveur et le client en fonction du contrat visé.
4. Testez un appel RPC réel, l'authentification et votre procédure de récupération.
5. Conservez l'artefact applicatif précédent et un plan de récupération de base de données.

Un type partagé détecte le code incompatible lors de la compilation. Il ne peut pas
empêcher un client plus ancien, déjà déployé, d'appeler un serveur plus récent.
Prévoyez une rétrocompatibilité ou un déploiement coordonné dans ce cas.

## Signaler un problème de compatibilité {#reporting-a-compatibility-problem}

Incluez la version du paquet, la version de Node.js, le système d'exploitation, le transport,
la configuration du compilateur et une reproduction minimale dans une
[issue](https://github.com/omnitron-dev/omni/issues).
