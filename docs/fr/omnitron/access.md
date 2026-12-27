---
id: "fr/omnitron/access"
slug: "/fr/docs/omnitron/access"
title: "Accès à la Console"
description: "Rôles humains, permissions RPC effectives, administration des comptes et révocation partagés par la Console et la CLI."
locale: "fr"
canonicalId: "omnitron/access"
canonicalSha256: "aecd45a07803fa46"
---

# Accès à la Console {#console-access}

La page **Accès** (`/access`) affiche les permissions du compte actuel. Les administrateurs peuvent créer des comptes, modifier des rôles et révoquer des sessions. `omnitron access` appelle le même service `OmnitronAccess`. Ce service s'exécute sur un maître doté de PostgreSQL et d'un service d'audit.

## Une politique unique sur toutes les interfaces {#one-policy-across-interfaces}

Le démon publie des méthodes accompagnées de métadonnées Titan `@Public({ auth: … })`. `OmnitronAccess.describe()` lit ces métadonnées depuis les services réellement enregistrés dans Netron et les évalue avec le validateur d'accès et le gestionnaire d'autorisations de Titan. Le navigateur reçoit un catalogue de capacités `service.method` ; il ne maintient pas une seconde matrice rôle-action.

| Rôle | Usage prévu | Exemples |
| --- | --- | --- |
| `viewer` | Observer l'infrastructure | Statut, journaux, métriques, état de santé et historique des déploiements |
| `operator` | Exploiter les applications | Lectures viewer, plus le cycle de vie, le déploiement et les opérations autorisées sur les nœuds |
| `admin` | Administrer le plan de contrôle | Actions operator, plus les comptes, la configuration, les secrets, les terminaux SSH et l'automatisation par code arbitraire |

Les lectures de traces (`getTrace`, `queryTraces`, `getServiceMap`) sont autorisées pour les rôles viewer.
L'ingestion de traces (`ingestSpan`, `ingestBatch`) écrit des données de supervision et requiert
`operator` ou `admin` ; l'accès viewer n'inclut pas l'envoi de télémétrie.
Ces méthodes RPC n'accordent pas implicitement d'accès aux identités machine.

Ce sont les rôles de démon existants, définis via `@omnitron-dev/access/roles`. Les autorisations exactes proviennent de chaque méthode RPC, et non de ce résumé. `service_role` est une identité machine distincte et ne peut pas être attribué à un compte humain.

Le point d'entrée restreint `@omnitron-dev/prism/auth` de Prism fournit des gardes sans importer de formulaires ni de mises en page d'authentification. La Console contrôle la navigation, l'accès aux pages, les contrôles de mutation et les boîtes de dialogue à l'aide du catalogue. Celui-ci se rafraîchit toutes les 15 secondes tant qu'il est visible ; un échec de rafraîchissement efface les autorisations effectives jusqu'à ce que la vérification réussisse. Un changement de rôle est appliqué par le serveur indépendamment de cet intervalle de rafraîchissement.

Une autorisation du catalogue décrit une règle au niveau de la méthode. La propriété des ressources, les sessions actives et d'autres vérifications continuent de s'appliquer lors de l'invocation. Les politiques dynamiques nécessitant des arguments d'appel sont marquées **Conditional**, et l'interface utilisateur ne les accorde pas de manière spéculative. Un contrôle masqué ne remplace jamais l'autorisation côté serveur.

## Gérer les comptes {#manage-accounts}

Dans **Accès → Comptes Console**, créez un compte nominatif avec le rôle le moins privilégié adapté. Par défaut, la création attribue le rôle viewer. Les noms d'utilisateur autorisent de 1 à 128 lettres, chiffres et caractères `. _ @ + -`, en commençant par une lettre ou un chiffre. Le mot de passe initial et les modifications ultérieures utilisent la même validation : au moins 15 caractères Unicode et au plus 256 octets UTF-8. Les secrets ne sont jamais inclus dans les listes de comptes ni dans les détails d'audit.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

Dans un terminal, `--password-stdin` ouvre une invite masquée. Un tube est lu jusqu'à la fin de fichier (EOF). Ne placez jamais de mot de passe dans les arguments du shell ni dans des scripts versionnés. La création de compte depuis le navigateur nécessite HTTPS, avec une exception de bouclage (loopback) pour le développement local.

Les listes de comptes contiennent au plus 100 entrées et un curseur de continuation. Utilisez `omnitron access users --after <id>` pour obtenir la page suivante. L'option globale `--json` est prise en charge.

### Connexions simultanées {#concurrent-sign-ins}

Les échecs de vérification de mot de passe pour un même compte s'accumulent dans PostgreSQL même lorsque plusieurs requêtes arrivent simultanément. Une fois verrouillé, le compte rejette les nouvelles connexions jusqu'à l'échéance enregistrée. Une connexion réussie revérifie l'enregistrement de mot de passe actuel, le verrouillage et le rôle, puis crée la session et réinitialise le compteur au sein d'une seule transaction. Une défaillance de la base de données annule les deux écritures. La même politique s'applique lorsqu'une requête de la Console atteint le service via HTTP ou WebSocket.

## Modifier les rôles et révoquer les sessions {#change-roles-and-revoke-sessions}

Consultez d'abord le rôle actuel, puis soumettez-le en tant que valeur précédente attendue :

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Les changements de rôle sont sérialisés dans PostgreSQL et revalident l'acteur à l'intérieur de la transaction. Un rôle attendu obsolète échoue plutôt que d'écraser la modification d'un autre administrateur. Le dernier administrateur ne peut pas être rétrogradé. Un administrateur humain ne peut pas modifier son propre rôle ; passez par un autre administrateur. La CLI locale réservée au propriétaire conserve son mécanisme de récupération autorisé par le système d'exploitation.

Le changement de rôle supprime les sessions du compte concerné et enregistre `account.role.change` dans la même transaction. La création d'un compte enregistre `account.create` ; la révocation explicite enregistre `account.sessions.revoke`. Si l'insertion d'audit échoue, la transaction est annulée. Consultez les événements dans **Audit** ou avec `omnitron audit --resource account`.

La piste d'audit distingue un appelant humain ou via la CLI locale (`user`), un pair du plan de contrôle (`service`) et un traitement autonome du démon (`system`). Un service conserve son identifiant de sujet authentifié ; disposer d'un identifiant ne le transforme pas en humain. La Console et la CLI affichent le type de service à côté de cet identifiant. Les lignes d'audit existantes conservent leurs preuves d'origine et ne sont pas réétiquetées rétrospectivement.

Après la validation de la transaction, le démon invalide les jetons mis en cache et retire les droits des pairs persistants admis. Une validation déjà en cours ne peut pas restaurer une autorisation mise en cache après révocation. SSH vérifie la session active à chaque opération et lors de son balayage de cycle de vie toutes les deux secondes. Le compte doit se reconnecter pour obtenir son nouveau rôle.

Chaque invocation authentifiée en HTTP, WebSocket et TCP vérifie également son identité admise. Les JWT humains requièrent une session active sur le maître (`sid`) ; un rôle signé sans session est insuffisant. Un changement de rôle refuse un pair existant plutôt que de modifier ses permissions après le contrôle d'accès de la méthode. Un JWT expiré doit être renouvelé même si son socket reste connecté. Une panne du magasin de sessions renvoie `503 SESSION_STORE_UNAVAILABLE`, et non une fausse révocation.

Les abonnements aux événements revérifient les droits avant chaque livraison. Chaque pair dispose d'un envoi en cours, d'au plus 256 événements en file d'attente et de 1 Mio de charge utile en file ; un événement individuel est limité à 256 Kio. Un échec d'autorisation, un délai d'envoi dépassé ou un débordement ferme le flux afin que la Console reprenne l'interrogation périodique. Il s'agit d'un flux de notifications en direct, et non d'un journal d'événements rejouable ; la reconnexion actualise l'état faisant autorité.

La révocation met fin aux sessions ; elle ne désactive pas un compte et ne modifie pas son mot de passe. Le propriétaire peut se reconnecter. Changer son propre mot de passe conserve la session de l'appelant et révoque les autres. La déconnexion invalide également les droits mis en cache pour la session concernée.

## Périmètre et points d'extension {#scope-and-extension-points}

Les rôles de la Console régissent l'administration de l'infrastructure. Les utilisateurs applicatifs, les appartenances aux organisations et les politiques propres aux locataires relèvent de la couche d'accès de l'application ; consultez [Authentification et autorisation](../auth/index.md). La sélection d'un projet dans la Console filtre l'espace de travail et ne constitue **pas** une frontière de sécurité entre locataires.

Cette version gère les trois rôles fixes du démon. Elle n'ajoute pas l'édition de rôles personnalisés, les autorisations par projet, les invitations, la suspension de comptes, le SSO, les clés d'accès (passkeys) ni l'enrôlement MFA. Les champs de second facteur en base de données ne suffisent pas à activer ces parcours. Ajoutez ces fonctionnalités via la politique d'accès partagée et l'autorisation serveur avant d'exposer des contrôles dans la Console.

## Activation {#activation}

Mettez à jour le backend maître et la Console dans une même livraison. Avant de basculer le
frontend servi, vérifiez `omnitron access show` sur le maître redémarré.
Un démon plus ancien sans `OmnitronAccess` ne peut pas fournir le catalogue de permissions ;
la nouvelle interface refuse alors l'accès au lieu d'inventer des autorisations. Consultez le
[workflow de build de la Console](./console.md#production-build) pour préparer les ressources
de validation sans remplacer un frontend en cours d'exécution.

## Implémentation et validation {#implementation-and-validation}

L'implémentation se trouve dans `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` et `webapp/src/auth/access.tsx`. Les nouvelles méthodes publiques apparaissent automatiquement dans le catalogue ; les nouvelles actions de l'interface utilisateur doivent utiliser leur permission RPC typée.

Les tests d'intégration sollicitent de véritables transactions PostgreSQL et l'autorisation HTTP : limites des rôles, modifications obsolètes, protection du dernier administrateur, annulation en cas d'échec d'audit et révocation des jetons en cache. Un test de non-régression HTTP distinct vérifie que les rôles viewer peuvent lire des traces mais ne peuvent pas
ingérer de spans ni de lots, et que les appels rejetés n'atteignent jamais le collecteur.
Les tests navigateur couvrent les autorisations en attente, les échecs de rafraîchissement, les modifications de compte et l'isolation du rôle viewer. Consultez [Espace de travail SSH](./terminal.md) pour la propriété et les limites propres aux terminaux.

## Automatisation et futurs agents {#automation-and-future-agents}

Les méthodes de pipeline Xec exigent `admin`, y compris pour la lecture des définitions et de l'historique d'exécution. Une exécution revalide la session humaine et nécessite une intention d'audit durable ainsi que la révision vérifiée de la définition. Les droits d'un opérateur sur le cycle de vie des applications n'accordent pas d'exécution shell arbitraire. Consultez [Automatisation Xec](./automation.md).

Les builds de release suivent la même frontière : les opérateurs compilent le code d'un projet enregistré
à l'aide de ses paramètres déclarés. Une source SDK explicite ou une surcharge non vide des
variables d'environnement nécessite un administrateur revalidé et une intention d'audit durable avant
exécution. Les deux peuvent modifier le code exécuté par les outils. Les enregistrements d'audit n'incluent que
les noms des variables d'environnement, jamais leurs valeurs ; une révocation pendant l'écriture de l'audit
empêche le démarrage du build.

Le serveur MCP local utilise le socket Unix d'administration du propriétaire du démon. La sélection d'outils dans un client d'agent ne réduit pas ces droits sous-jacents. Il ne s'agit pas d'une identité déléguée. Les agents embarqués nécessitent un courtier, des workers isolés et des autorisations limitées aux ressources évaluées par cette même couche d'accès ; la [conception des agents](./agents.md) décrit cette frontière et les tests d'acceptation. Ce chemin délégué n'est pas encore activé.
