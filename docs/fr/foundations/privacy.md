---
id: "fr/foundations/privacy"
slug: "/fr/docs/foundations/privacy"
title: "Confidentialité et propriété"
description: "Une plateforme full-stack auto-hébergée : où résident votre code, vos données opérationnelles, vos identifiants et votre plan de contrôle, et quelles connexions vous choisissez."
locale: "fr"
canonicalId: "foundations/privacy"
canonicalSha256: "6e225549c3965cca"
---

# Votre système. Votre périmètre. {#your-system-your-boundary}

Omnitron s'adresse à celles et ceux qui souhaitent concevoir et exploiter un système complet
sans confier son plan de contrôle ni ses données opérationnelles à un éditeur logiciel.
Vous choisissez les machines, le stockage, le réseau et les personnes habilitées à l'administrer.
Le plan de contrôle s'exécute sur votre infrastructure. Lors de l'installation du SDK, votre gestionnaire de paquets envoie des requêtes de paquets au [registre Omnitron](../getting-started/package-registry.md). Les téléchargements sont publics. Conservez vos identifiants de publication séparément des environnements d'installation et d'exécution.

C'est la raison d'être de cette pile complète. **Titan** exécute la logique applicative,
**Netron** la connecte, **Prism** construit son interface, **Lumen** publie sa
documentation, et le **superviseur Omnitron** exploite ses processus et son
infrastructure. Le même système peut fonctionner sur une machine de développement, des
serveurs privés ou des machines cloud que vous administrez. Le choix de l'hébergement vous appartient toujours.

## La confidentialité est une frontière architecturale {#privacy-is-an-architectural-boundary}

```mermaid
flowchart TB
  Engineer["Engineer or authorised agent"]
  Visitor["Application user"]
  subgraph Boundary["Infrastructure and access policies you control"]
    Control["Omnitron CLI, Console and backend"]
    Runtime["Titan applications and Netron services"]
    Data[("Application data")]
    Operations[("Operational logs, metrics and history")]
    Artifacts[("Releases and backups")]
    Docs["Lumen documentation and local search"]
    Control -->|Manage| Runtime
    Runtime -->|Read and write| Data
    Runtime -->|Operational signals| Operations
    Control --> Artifacts
  end
  Engineer -->|Authenticated management| Control
  Visitor -->|Your application interface| Runtime
  Visitor -->|Read and search| Docs
```

La télémétrie opérationnelle intégrée est destinée à **vos opérateurs** : journaux
applicatifs, mesures de processus et historique des déploiements. Le relais local écrit vers
le collecteur de journaux Omnitron configuré. La réplication de flotte envoie les enregistrements au
contrôleur que vous avez configuré. Ces flux ne nécessitent ni compte d'analyse produit
ni point de collecte exploité par Omnitron.

L'auto-hébergement rend cette frontière vérifiable ; il ne garantit pas automatiquement
la confidentialité de chaque application. Le code de votre application, vos intégrations, votre
hébergeur et votre politique réseau déterminent le reste de ses flux de données.

## Savoir où va chaque type de données {#know-where-each-kind-of-data-goes}

| Données | Propriétaire et destination | Ce que vous décidez |
| --- | --- | --- |
| Enregistrements applicatifs et médias | La base de données et le stockage objet de votre application | Accès, rétention, chiffrement et sauvegardes |
| Flux stdout, stderr et événements de cycle de vie de l'application | Journal de remise local, stockage de journaux configuré et réplication de flotte optionnelle | Ce que l'application émet, qui peut le lire et combien de temps il est conservé |
| Métriques des processus et historique de contrôle | Stockage du nœud et base de données du contrôleur configuré | Appartenance à la flotte, accès et rétention |
| Sources et artefacts de version | Arborescences de travail, répertoires d'exécution installés et stockage des versions configuré | Registre, machines de build, accès aux artefacts et sélection des versions |
| Sauvegardes | La destination choisie dans votre configuration de sauvegarde | Planification, rétention, accès à la restauration et suppression |
| Identifiants | Le fournisseur de secrets configuré et les identifiants nécessaires aux processus autorisés | Fournisseur, clés, rotation et accès des processus |
| Recherche dans la documentation | L'index de recherche statique dans le navigateur du lecteur | Quel contenu est publié ; le contenu privé doit être exclu avant publication |

Les enregistrements opérationnels peuvent contenir des données sensibles. Une destination privée ne
rend pas pour autant la journalisation d'un mot de passe sûre. Limitez la collecte à la source et accordez
les accès de diagnostic de manière délibérée. Voir [observabilité](../omnitron/observability.md),
[secrets](../omnitron/cli.md#secrets-encrypted-at-rest) et [sauvegardes](../omnitron/cli.md#backups).

## Les connexions font partie intégrante de la conception {#connections-are-part-of-the-design}

L'exécution du plan de contrôle ne nécessite aucun contact avec un cloud Omnitron.
D'autres connexions répondent à des usages précis :

- **L'installation et le provisionnement** peuvent télécharger des paquets, Node.js, des sources ou
  des images de conteneurs depuis les registres configurés et les services de distribution en
  amont. Un environnement d'exécution auto-hébergé n'équivaut pas à un installateur hors ligne.
- **L'administration à distance** se connecte aux nœuds que vous enregistrez. L'identité d'hôte SSH
  et l'autorité RPC font l'objet de vérifications distinctes. Une connexion SSH réussie ne suffit pas à
  autoriser toutes les opérations dans Console.
- **L'observabilité de la flotte** connecte les nœuds au contrôleur et au stockage que vous
  configurez. Un contrôleur peut être un poste de travail ou un serveur dans un réseau
  d'administration ; son emplacement n'est pas imposé par l'éditeur logiciel.
- **Les intégrations optionnelles** peuvent contacter des services externes de messagerie, de stockage, de supervision ou
  applicatifs lorsqu'elles sont configurées. Passez en revue leurs destinations dans le cadre de
  votre propre déploiement.

Ce manuel sert ses polices et son index de recherche directement avec le site. La recherche s'exécute
localement. Suivre un lien source externe fait quitter le site, et ouvrir un
exemple de carte peut contacter le fournisseur de tuiles choisi par cet exemple. L'hébergement
statique possède également sa propre politique de journaux d'accès.

## Le contrôle doit rester traçable {#control-must-remain-accountable}

La confidentialité, la sécurité et la fiabilité répondent à des questions distinctes :

| Question | Mécanisme |
| --- | --- |
| Qui reçoit les données ? | Des destinations de stockage et réseau explicites sous votre contrôle |
| Qui peut modifier le système ? | RPC authentifié, rôles d'opérateur, sockets locaux privés et identités de nœuds de confiance |
| Qu'est-ce qu'une opération a réellement modifié ? | Plans cloisonnés par périmètre, révisions enregistrées, identités de version et reçus d'opération |
| Qu'est-ce qui survit à une interruption du plan de contrôle ? | En mode résident, prise en charge applicative indépendante, journaux durables et reprise supervisée du backend |
| Comment rétablir le système après une mise à jour ? | Artefacts conservés, retour arrière vérifié et disponibilité observée ; les migrations de données applicatives nécessitent leur propre plan de reprise |

La CLI, Console et les intégrations d'agents utilisent les mêmes services backend. Un agent
doit recevoir les autorisations adaptées à sa tâche. Connecter un agent ou
utiliser du RPC typé ne rend ni ses instructions fiables ni ses actions
infaillibles. Le [modèle d'accès](../omnitron/auth-rbac.md) et
les [périmètres d'opération](../omnitron/projects.md) définissent les limites concrètes.

## Une pile complète, sans adoption obligatoire de chaque couche {#full-stack-without-mandatory-adoption-of-every-layer}

Utilisez la plateforme complète lorsque vous souhaitez une chaîne cohérente du code
applicatif jusqu'à l'exploitation. Utilisez des paquets individuels lorsqu'ils répondent à un besoin plus ciblé :
un service Titan peut s'exécuter directement sous Node.js, et un manuel Lumen peut être servi
sous forme de fichiers statiques. Le superviseur est facultatif pour ces usages.

La plateforme s'appuie sur des dépendances open source et sur les mécanismes du système ; elle ne
prétend pas supprimer la chaîne d'approvisionnement logicielle ni la nécessité de sécuriser l'hôte.
Sa responsabilité consiste à rendre ses propres frontières explicites et vérifiables.
La [cartographie de la pile complète](./architecture.md) montre comment les paquets s'articulent entre eux ;
[à l'intérieur d'un nœud](../omnitron/architecture.md) explique où résident le contrôle et l'exécution.
