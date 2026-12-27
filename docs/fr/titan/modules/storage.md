---
id: "fr/titan/modules/storage"
slug: "/fr/docs/titan/modules/storage"
title: "Module titan-storage"
description: "Stockage d'objets local et S3 derrière un contrat d'adaptateur en streaming unique."
locale: "fr"
canonicalId: "titan/modules/storage"
canonicalSha256: "3106ef0e10469399"
---

# Module titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fournit `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` et le jeton d'injection `STORAGE_ADAPTER`.
Il gère les octets des objets et le cycle de vie de l'adaptateur. Les enregistrements de compte, l'autorisation,
les locataires, les quotas, les liens de partage et les métadonnées applicatives restent dans le code de l'application.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Le module enregistre un adaptateur sélectionné en utilisant les dépendances de configuration et de journalisation de Titan. Le paquet inclut actuellement les dépendances du SDK S3 ; choisir
le backend local évite d'initialiser un client S3, mais ne supprime pas ces
paquets de l'installation. Les deux adaptateurs implémentent la même interface de streaming côté serveur ; il ne s'agit pas d'un client de téléversement côté navigateur.

## Configuration et cycle de vie {#configuration-and-lifecycle}

| Backend | Configuration |
| --- | --- |
| Local | `storage.local.basePath` ; vaut `./data/storage` par défaut |
| S3 | `storage.s3` : `bucket`, `accessKeyId`, `secretAccessKey` ; options facultatives `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Si `storage.s3` est absent, S3 lit `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` et `S3_BUCKET` depuis l'environnement. Fournissez les identifiants via
la configuration d'exécution. L'initialisation locale résout le chemin configuré par rapport au
répertoire de travail de l'application sans créer de fichiers. La première opération de
stockage crée et valide la racine ; les opérations concurrentes partagent ce travail.
Un adaptateur local inutilisé laisse donc le système de fichiers intact lorsqu'un autre
fournisseur dessert l'application. Une initialisation échouée remonte à chaque appelant en attente
et peut être relancée une fois le problème de stockage réparé.

L'initialisation S3 crée son client ; l'arrêt le détruit. La gestion du cycle de vie
appartient à Titan lorsque l'adaptateur est enregistré en tant que fournisseur de module. Un appelant
construisant directement un adaptateur doit invoquer lui-même son cycle de vie.

`exists()` renvoie `false` pour un objet manquant. Les erreurs de permission, les chemins non sécurisés
et les métadonnées corrompues restent des erreurs. Le calcul d'utilisation échoue sur les répertoires
illisibles plutôt que de renvoyer un total partiel apparemment complet.
Conservez les données persistantes en dehors des environnements d'exécution scellés de l'application et du propriétaire d'exécution.

## Opérations {#operations}

Passez la clé d'objet d'origine à l'adaptateur S3 lors de la copie. Une clé telle que `каталог/a b%20.png` conserve à la fois son espace et son `%20` littéral. L'adaptateur encode l'en-tête de copie.

| Surface | Méthodes |
| --- | --- |
| Octets et métadonnées d'objet | `put`, `get`, `head`, `exists` |
| Listage et copie | `list`, `copy` |
| Suppression | `delete`, `deleteMany` avec échecs par clé |
| Mise à disposition temporaire | `getSignedUrl` |
| Téléversements multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilisation | `getStorageInfo` |

`put` accepte un `Readable` ou un `Buffer` Node et `PutOptions` ; `get` renvoie un
flux avec les métadonnées de contenu et prend en charge les plages d'octets et les lectures conditionnelles.
`list` utilise des jetons de continuation et peut regrouper les préfixes. Les résultats de copie et de téléversement
contiennent un ETag et peuvent contenir un identifiant de version du backend. Ne déduisez pas le versionnement à partir
d'un champ de résultat facultatif.

Pour le stockage local, accordez au service un accès exclusif en écriture à sa racine.
Les opérations sur les objets rejettent les chemins qui s'échappent de la racine et les liens symboliques situés
en dessous. Le répertoire `.uploads` et les fichiers annexes `.meta.json` appartiennent à l'adaptateur.
Un curseur de listage appartient au préfixe et au délimiteur qui l'ont émis.
Une page comptabilise à la fois les objets et les préfixes regroupés dans `maxKeys`.

Un identifiant de téléversement multipart est lié à sa clé d'objet d'origine. La finalisation
valide les numéros de partie et les ETag fournis et assemble l'objet sur le
même système de fichiers avant de remplacer son contenu. Une pièce justificative de partie invalide laisse
le contenu précédent disponible et les parties téléversées prêtes pour une nouvelle tentative.

Utilisez `listParts` pour obtenir les numéros de partie et les ETag faisant autorité auprès du backend
avant de finaliser un téléversement multipart. Le suivi multipart local est conservé en mémoire
et est perdu au redémarrage du processus ; utilisez un backend durable lorsque cette contrainte est
inacceptable. Le comportement d'URL signée de l'adaptateur local nécessite également une route de livraison
HTTP applicative. Le rapport d'utilisation S3 est mis en cache ; ce n'est pas un verrou de quota atomique.

## Frontière applicative {#application-boundary}

Résolvez une clé d'objet autorisée avant d'appeler l'adaptateur. Appliquez la propriété des
ressources, la politique d'accès, les limites de téléversement et les modifications transactionnelles de métadonnées dans
les services applicatifs. Ne déduisez jamais l'autorisation uniquement du succès d'une
opération de stockage. Les erreurs de suppression partielle doivent rester visibles pour les tâches de nettoyage.

Consultez les [frontières de composition](../../foundations/composition.md),
la [politique d'accès partagée](../../auth/access-policy.md) et l'[index de l'API](../../reference/api-index.mdx) pour obtenir l'ensemble des types exportés.
