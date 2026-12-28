---
id: "tr/titan/modules/storage"
slug: "/tr/docs/titan/modules/storage"
title: "titan-storage Modülü"
description: "Tek bir akış tabanlı adaptör sözleşmesi arkasında yerel ve S3 nesne depolama."
locale: "tr"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# titan-storage Modülü {#titan-storage}

`@omnitron-dev/titan-storage`, `StorageAdapter`, `LocalAdapter`, `S3Adapter`, `StorageModule` ve `STORAGE_ADAPTER` enjeksiyon belirtecini sağlar. Nesne baytlarının ve adaptör yaşam döngüsünün sorumluluğunu üstlenir. Hesap kayıtları, yetkilendirme, kiracılar, kotalar, paylaşım bağlantıları ve uygulama üstverileri uygulama kodunda kalır.

```ts
import { Module, Inject, Injectable } from '@omnitron-dev/titan';
import {
  StorageModule,
  STORAGE_ADAPTER,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

@Injectable()
class ReportsStore {
  constructor(@Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter) {}

  async save(key: string, body: Buffer) {
    return this.storage.put(key, body, { contentType: 'application/pdf' });
  }
}

@Module({
  imports: [StorageModule.forRoot({ backend: 'local' })],
  providers: [ReportsStore],
  exports: [ReportsStore],
})
export class ReportsModule {}
```

Modül, Titan'ın yapılandırma ve günlükleyici bağımlılıklarını kullanarak seçilen tek bir adaptörü kaydeder. Paket şu anda S3 SDK bağımlılıklarını içermektedir; yerel arka ucu seçmek bir S3 istemcisi başlatılmasını önler ancak bu paketleri kurulumdan kaldırmaz. Her iki adaptör de aynı sunucu tarafı akış arayüzünü uygular; bu bir tarayıcı yükleme istemcisi değildir.

## Yapılandırma ve yaşam döngüsü {#configuration-and-lifecycle}

| Arka Uç | Yapılandırma |
| --- | --- |
| Yerel | `storage.local.basePath`; varsayılan olarak `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; isteğe bağlı `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

`storage.s3` mevcut değilse S3, ortam değişkenlerinden `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` ve `S3_BUCKET` değerlerini okur. Kimlik bilgilerini çalışma zamanı yapılandırması üzerinden sağlayın. Yerel başlatma, yapılandırılan yolu herhangi bir dosya oluşturmadan uygulamanın çalışma dizinine göre çözümler. İlk depolama işlemi kök dizini oluşturur ve doğrular; eşzamanlı işlemler bu işi paylaşır. Dolayısıyla uygulamaya başka bir sağlayıcı hizmet verdiğinde kullanılmayan yerel adaptör dosya sistemine dokunmaz. Başarısız olan başlatma bekleyen her çağırana iletilir ve depolama sorunu giderildikten sonra yeniden denenebilir.

S3 başlatma işlemi istemcisini oluşturur; kapatma işlemi ise onu yok eder. Adaptör bir modül sağlayıcısı olarak kaydedildiğinde yaşam döngüsü sahipliği Titan'a aittir. Adaptörü doğrudan oluşturan bir çağırıcı, yaşam döngüsünü kendisi çağırmalıdır.

`exists()` eksik bir nesne için `false` döndürür. İzin hataları, güvenli olmayan yollar ve bozuk üstveriler hata olarak kalmaya devam eder. Kullanım hesaplaması, okunamayan dizinlerde görünüşte eksiksiz bir kısmi toplam döndürmek yerine başarısız olur. Kalıcı verileri mühürlü uygulama ve yürütme sahibi çalışma zamanlarının dışında tutun.

## İşlemler {#operations}

Kopyalama sırasında S3 adaptörüne özgün nesne anahtarını geçirin. `каталог/a b%20.png` gibi bir anahtar hem boşluk karakterini hem de birebir `%20` ifadesini korur. Kopyalama üstbilgisini adaptör kodlar.

| Yüzey | Metotlar |
| --- | --- |
| Nesne baytları ve üstveriler | `put`, `get`, `head`, `exists` |
| Listeleme ve kopyalama | `list`, `copy` |
| Silme | `delete`, anahtar bazlı hatalarla birlikte `deleteMany` |
| Geçici sunum | `getSignedUrl` |
| Çok parçalı yüklemeler | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Kullanım | `getStorageInfo` |

`put`, bir Node `Readable` veya `Buffer` ile `PutOptions` kabul eder; `get` ise içerik üstverileriyle birlikte bir akış döndürür, bayt aralıklarını ve koşullu okumaları destekler. `list`, devam belirteçleri kullanır ve önekleri gruplayabilir. Kopyalama ve yükleme sonuçları bir ETag taşır ve arka uç sürüm kimliği de içerebilir. İsteğe bağlı bir sonuç alanından sürümleme yapıldığı çıkarımında bulunmayın.

| Seçenek sözleşmesi | Alanlar |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start, end? }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `metadataDirective` (`'COPY' \| 'REPLACE'`), `contentType`, `metadata` |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter`, `getStorageInfo()` sonuçlarını `60_000` ms (`STORAGE_INFO_CACHE_TTL`) boyunca önbelleğe alır ve `deleteMany` çağrılarını `1_000` anahtarlık (`S3_DELETE_BATCH`) yığınlar halinde toplu işler.

### Akış tabanlı okuma/yazma ve imzalı URL'ler {#streaming-and-signed-urls}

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

### Çok parçalı yükleme akışı {#multipart-upload-flow}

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

Yerel depolama için hizmete kök dizinine özel yazma erişimi verin. Nesne işlemleri, kök dizinin dışına çıkan yolları ve kök altındaki sembolik bağlantıları reddeder. `.uploads` dizini ve `.meta.json` yan dosyaları adaptöre aittir. Bir listeleme imleci, kendisini üreten öneke ve sınırlayıcıya bağlıdır. Bir sayfa, `maxKeys` sınırına hem nesneleri hem de gruplanmış önekleri dahil eder.

Çok parçalı yükleme kimliği özgün nesne anahtarına bağlıdır. Sonlandırma işlemi, sağlanan parça numaralarını ve ETag değerlerini doğrular ve içeriği değiştirmeden önce nesneyi aynı dosya sistemi üzerinde birleştirir. Hatalı bir parça makbuzu, önceki içeriği erişilebilir bırakır ve yüklenen parçaları yeniden denemeye hazır tutar.

Çok parçalı bir yüklemeyi tamamlamadan önce arka ucun yetkili parça numaralarını ve ETag değerlerini almak için `listParts` kullanın. Yerel çok parçalı kayıt takibi bellekte tutulur ve işlem yeniden başlatıldığında kaybolur; bu kısıtlama kabul edilemez olduğunda kalıcı bir arka uç kullanın. Yerel adaptörün imzalı URL davranışı da bir uygulama HTTP sunum rotası gerektirir. S3 kullanım raporlaması önbelleğe alınmıştır; atomik bir kota kapısı değildir.

## Uygulama sınırı {#application-boundary}

Adaptörü çağırmadan önce izin verilen bir nesne anahtarını çözümleyin. Kaynak sahipliğini, erişim ilkesini, yükleme sınırlarını ve işlemsel üstveri değişikliklerini uygulama hizmetlerinde uygulayın. Yetkilendirmeyi hiçbir zaman yalnızca başarılı bir depolama işleminden türetmeyin. Kısmi silme hataları temizlik işleri için görünür kalmalıdır.

Dışa aktarılan tüm türler için [birleşim sınırları](../../foundations/composition.md), [paylaşılan erişim ilkesi](../../auth/access-policy.md) ve [API dizini](../../reference/api-index.mdx) belgelerine bakın.
