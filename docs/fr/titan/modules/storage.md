---
id: "fr/titan/modules/storage"
slug: "/fr/docs/titan/modules/storage"
title: "Module titan-storage"
description: "Stockage objet local et S3 derrière un contrat d'adaptateur de streaming unique."
locale: "fr"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
---

# Module titan-storage {#titan-storage}

`@omnitron-dev/titan-storage` fournit `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` et le jeton d'injection `STORAGE_ADAPTER`.
Il gère les octets des objets et le cycle de vie des adaptateurs. Les enregistrements
de comptes, l'autorisation, les locataires (tenants), les quotas, les liens de partage
et les métadonnées applicatives restent dans le code applicatif.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Le module enregistre un adaptateur sélectionné à l'aide des dépendances de
configuration et de journalisation de Titan. Le paquet inclut actuellement les
dépendances du SDK S3 ; choisir le backend local évite d'initialiser un client S3,
mais ne supprime pas ces paquets de l'installation. Les deux adaptateurs implémentent
la même interface de streaming côté serveur ; il ne s'agit pas d'un client de
téléversement pour navigateur.

## Configuration et cycle de vie {#configuration-and-lifecycle}

| Backend | Configuration |
| --- | --- |
| Local | `storage.local.basePath` ; `./data/storage` par défaut |
| S3 | `storage.s3` : `bucket`, `accessKeyId`, `secretAccessKey` ; options facultatives `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

Si `storage.s3` est absent, S3 lit `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` et `S3_BUCKET` depuis l'environnement. Fournissez les identifiants
via la configuration d'exécution. L'initialisation locale résout le chemin
configuré par rapport au répertoire de travail de l'application sans créer de
fichiers. La première opération de stockage crée et valide la racine ; les
opérations concurrentes partagent ce travail. Un adaptateur local inutilisé laisse
donc le système de fichiers intact lorsqu'un autre fournisseur dessert
l'application. Un échec d'initialisation est propagé à chaque appelant en attente
et peut être relancé une fois le problème de stockage résolu.

L'initialisation S3 crée son client ; le nettoyage le détruit. La gestion du cycle
de vie appartient à Titan lorsque l'adaptateur est enregistré en tant que
fournisseur de module. Un appelant qui instancie directement un adaptateur doit
invoquer son cycle de vie lui-même.

`exists()` renvoie `false` pour un objet manquant. Les erreurs de permission, les
chemins non sécurisés et les métadonnées corrompues restent des erreurs. Le calcul
de l'utilisation échoue sur les répertoires illisibles plutôt que de renvoyer un
total partiel qui semblerait complet. Conservez les données persistantes en
dehors des environnements d'exécution scellés de l'application et du propriétaire
d'exécution.

## Opérations {#operations}

Passez la clé d'objet d'origine à l'adaptateur S3 lors d'une copie. Une clé telle que `каталог/a b%20.png` conserve à la fois son espace et sa séquence littérale `%20`. L'adaptateur se charge d'encoder l'en-tête de copie.

| Domaine | Méthodes |
| --- | --- |
| Octets et métadonnées des objets | `put`, `get`, `head`, `exists` |
| Listage et copie | `list`, `copy` |
| Suppression | `delete`, `deleteMany` avec échecs par clé |
| Diffusion temporaire | `getSignedUrl` |
| Téléversements multipart | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Utilisation | `getStorageInfo` |

`put` accepte un `Readable` Node ou un `Buffer` ainsi que des `PutOptions` ; `get`
renvoie un flux accompagné des métadonnées de contenu et prend en charge les
plages d'octets ainsi que les lectures conditionnelles. `list` utilise des jetons
de continuation et peut regrouper les préfixes. Les résultats de copie et de
téléversement comportent un ETag et peuvent contenir un identifiant de version du
backend. Ne déduisez pas la présence d'un versionnage à partir d'un champ de
résultat optionnel.

### Lecture/écriture en streaming et URL signées {#streaming-and-signed-urls}

```typescript
import { Readable } from 'node:stream';
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function storeAndDownload(storage: StorageAdapter, key: string) {
  const { etag } = await storage.put(key, Readable.from([Buffer.from('report')]), {
    contentType: 'text/plain; charset=utf-8',
    cacheControl: 'private, max-age=60',
    metadata: { source: 'worker' },
  });

  const result = await storage.get(key, { range: { start: 0, end: 5 } });
  const downloadUrl = await storage.getSignedUrl(key, 300); // 5-minute TTL
  return { etag, contentLength: result.contentLength, downloadUrl, stream: result.body };
}
```

### Flux de téléversement multipart {#multipart-upload-flow}

```typescript
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function uploadLargeObject(
  storage: StorageAdapter,
  key: string,
  chunks: Buffer[],
) {
  const { uploadId } = await storage.createMultipartUpload({
    key,
    contentType: 'application/octet-stream',
  });

  try {
    for (let i = 0; i < chunks.length; i++) {
      const body = chunks[i]!;
      await storage.uploadPart({
        uploadId,
        key,
        partNumber: i + 1,
        body,
        contentLength: body.length,
      });
    }

    // Read authoritative part numbers and ETags back from the backend before finalizing.
    const uploaded = await storage.listParts(uploadId, key);
    return await storage.completeMultipartUpload(
      uploadId,
      key,
      uploaded.map(({ partNumber, etag }) => ({ partNumber, etag })),
    );
  } catch (error) {
    await storage.abortMultipartUpload(uploadId, key);
    throw error;
  }
}
```

Pour le stockage local, accordez au service un accès exclusif en écriture sur sa
racine. Les opérations sur les objets rejettent les chemins qui sortent de la
racine ainsi que les liens symboliques situés en dessous. Le répertoire `.uploads`
et les fichiers compagnons `.meta.json` appartiennent à l'adaptateur. Un curseur
de listage est lié au préfixe et au délimiteur qui l'ont produit. Une page
comptabilise à la fois les objets et les préfixes regroupés dans la limite
`maxKeys`.

Un identifiant de téléversement multipart est lié à sa clé d'objet d'origine.
La finalisation valide les numéros de partie et les ETag fournis, puis assemble
l'objet sur le même système de fichiers avant d'en remplacer le contenu. Un reçu
de partie invalide laisse le contenu précédent disponible et les parties déjà
téléversées prêtes pour une nouvelle tentative.

Utilisez `listParts` pour obtenir les numéros de partie et les ETag faisant foi
auprès du backend avant de finaliser un téléversement multipart. Le suivi
multipart local est conservé en mémoire et est perdu lors du redémarrage du
processus ; utilisez un backend durable lorsque cette contrainte est
inacceptable. Le comportement des URL signées de l'adaptateur local nécessite
également une route HTTP de diffusion côté application. Le rapport d'utilisation
S3 est mis en cache ; il ne constitue pas un contrôle de quota atomique.

## Frontière applicative {#application-boundary}

Résolvez une clé d'objet autorisée avant d'appeler l'adaptateur. Appliquez la
propriété des ressources, la politique d'accès, les limites de téléversement et
les modifications transactionnelles de métadonnées dans les services applicatifs.
Ne déduisez jamais une autorisation du seul succès d'une opération de stockage.
Les erreurs de suppression partielle doivent rester visibles pour les tâches de
nettoyage.

Consultez les [frontières de composition](../../foundations/composition.md),
la [politique d'accès partagée](../../auth/access-policy.md) et l'[index de l'API](../../reference/api-index.mdx)
pour l'ensemble des types exportés.
