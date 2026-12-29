---
id: "tr/titan/modules/storage"
slug: "/tr/docs/titan/modules/storage"
title: "titan-storage Modülü"
description: "Tek bir akış tabanlı adaptör sözleşmesi arkasında yerel ve S3 nesne depolama."
locale: "tr"
canonicalId: "titan/modules/storage"
canonicalSha256: "47f8104d7ea852eb"
---

# titan-storage Modülü {#titan-storage}

`@omnitron-dev/titan-storage`, `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` ve `STORAGE_ADAPTER` enjeksiyon belirtecini sağlar.
Nesne baytlarından ve adaptör yaşam döngüsünden sorumludur. Hesap kayıtları,
yetkilendirme, kiracılar, kotalar, paylaşım bağlantıları ve uygulama üstverileri
uygulama kodu olarak kalır.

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

Modül `StorageModule.forRoot({ backend: 's3' | 'local' })` yöntemini sunar
(`forRootAsync` veya `isGlobal` seçeneği yoktur) ve Titan'ın yapılandırma ve
günlükleyici bağımlılıklarını kullanarak seçilen tek bir adaptörü kaydeder.
Paket şu anda S3 SDK bağımlılıklarını içermektedir; yerel arka ucu seçmek S3
istemcisinin başlatılmasını önler, ancak bu paketleri kurulumdan kaldırmaz.
Her iki adaptör de aynı sunucu tarafı akış arayüzünü uygular; bu bir tarayıcı
yükleme istemcisi değildir.

## Yapılandırma ve yaşam döngüsü {#configuration-and-lifecycle}

| Arka uç | Yapılandırma |
| --- | --- |
| Yerel | `storage.local.basePath`; varsayılan değer `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; isteğe bağlı `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

`storage.s3` mevcut değilse S3, ortam değişkenlerinden `S3_ENDPOINT`,
`S3_ACCESS_KEY`, `S3_SECRET_KEY` ve `S3_BUCKET` değerlerini okur — dört
değişkenin tamamı ayarlanmış olmalıdır, aksi halde başlatma işlemi hata
fırlatır. Kimlik bilgilerini çalışma zamanı yapılandırması üzerinden sağlayın.
Yerel başlatma, herhangi bir dosya oluşturmadan yapılandırılan yolu uygulamanın
çalışma dizinine göre çözümler. İlk depolama işlemi kök dizini oluşturur ve
doğrular; eşzamanlı işlemler bu işi paylaşır. Dolayısıyla, uygulamaya başka bir
sağlayıcı hizmet verdiğinde kullanılmayan bir yerel adaptör dosya sistemine
dokunmaz. Başarısız başlatma bekleyen tüm çağrıcılara ulaşır ve depolama sorunu
giderildikten sonra yeniden denenebilir.

S3 başlatması istemcisini oluşturur; kapatma ise istemciyi yok eder. Adaptör
bir modül sağlayıcısı olarak kaydedildiğinde yaşam döngüsü sahipliği Titan'a
aittir. Bir adaptörü doğrudan oluşturan çağrıcı, yaşam döngüsünü kendisi
çağırmalıdır.

`LocalAdapter.exists()` eksik bir nesne için `false` döndürürken izin
hatalarının, güvenli olmayan yolların ve bozuk üstverilerin hata olarak
yayılmasına izin verir. `S3Adapter.exists()` ise (kimlik doğrulama, izin veya
ağ hataları dahil) herhangi bir `HeadObject` hatasında `false` döndürür; bu
nedenle eksik nesneleri aktarım veya kimlik bilgisi hatalarından ayırmanız
gerektiğinde doğrudan `head()` yöntemini kontrol edin. Kullanım hesaplaması,
görünüşte eksiksiz kısmi bir toplam döndürmek yerine okunamayan dizinlerde
başarısız olur. Kalıcı verileri mühürlenmiş uygulama ve yürütme sahibi çalışma
zamanlarının dışında tutun.

## İşlemler {#operations}

Kopyalama yaparken S3 adaptörüne orijinal nesne anahtarını geçirin. `каталог/a b%20.png` gibi bir anahtar hem boşluk karakterini hem de birebir `%20` ifadesini korur. Kopyalama başlığını adaptör kodlar.

| Yüzey | Yöntemler |
| --- | --- |
| Nesne baytları ve üstveri | `put`, `get`, `head`, `exists` |
| Listeleme ve kopyalama | `list`, `copy` |
| Silme | `delete`, anahtar bazında hatalarla birlikte `deleteMany` |
| Geçici teslimat | `getSignedUrl` |
| Çok parçalı yüklemeler | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Kullanım | `getStorageInfo` |

`put`, bir Node `Readable` veya `Buffer` ve `PutOptions` kabul eder; `get`,
içerik üstverisiyle birlikte bir akış döndürür ve bayt aralıkları ile koşullu
okumaları destekler. `list`, devam belirteçleri kullanır ve ön ekleri
gruplayabilir. Kopyalama ve yükleme sonuçları bir ETag taşır ve bir arka uç
sürüm kimliği taşıyabilir. İsteğe bağlı bir sonuç alanından sürümleme
çıkarımı yapmayın.

| Seçenek sözleşmesi | Alanlar |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter`, `getStorageInfo()` sonuçlarını `60_000` ms (`STORAGE_INFO_CACHE_TTL`)
boyunca önbelleğe alır, `deleteMany` çağrılarını `1_000` anahtarlık gruplar
(`S3_DELETE_BATCH`) halinde toplu işler ve `list()` girdilerinde `contentType: ''`
döndürür (depolanan içerik türü için `head()` kullanın). `LocalAdapter` üzerinde
`put()`, bir MD5 ETag hesaplar ve `checksumSHA256` / `contentLength`
değerlerini yok sayar; `get()`, koşullu uyuşmazlıkta `new Error('Not Modified')`
fırlatır; `list()`, `maxKeys` değerini varsayılan olarak `1000` yapar (geçersiz
değerlerde `RangeError` fırlatır); `uploadPart()`, `partNumber` değerini
`1..10000` aralığında doğrular; ve `getSignedUrl()`, `?expires=<ms>` taşıyan
yer tutucu bir yerel `file` URI'si döndürür.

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

Yerel depolama için servise kök dizinine münhasır yazma erişimi verin.
Nesne işlemleri, kök dizinin dışına çıkan yolları ve kök dizin altındaki
sembolik bağlantıları reddeder. `.uploads` dizini ve `.meta.json` yardımcı
dosyaları adaptöre aittir. Bir listeleme imleci, onu oluşturan ön eke ve
ayırıcıya aittir. Bir sayfa, `maxKeys` sınırına hem nesneleri hem de
gruplanmış ön ekleri dahil eder.

Çok parçalı yükleme kimliği, orijinal nesne anahtarına bağlıdır. Sonlandırma,
sağlanan parça numaralarını ve ETag değerlerini doğrular ve nesnenin içeriğini
değiştirmeden önce nesneyi aynı dosya sistemi üzerinde birleştirir. Hatalı bir
parça bildirimi, önceki içeriği erişilebilir ve yüklenmiş parçaları yeniden
denemeye hazır halde bırakır.

Çok parçalı bir yüklemeyi tamamlamadan önce arka ucun yetkili parça
numaralarını ve ETag değerlerini almak için `listParts` yöntemini kullanın.
Yerel çok parçalı kayıt tutma işlemi bellek içinde tutulur ve süreç yeniden
başlatıldığında kaybolur; bu kısıtlamanın kabul edilemez olduğu durumlarda
kalıcı bir arka uç kullanın. Yerel adaptörün imzalı URL davranışı ayrıca bir
uygulama HTTP teslimat rotası gerektirir. S3 kullanım raporlaması önbelleğe
alınır; atomik bir kota kapısı değildir.

## Uygulama sınırı {#application-boundary}

Adaptörü çağırmadan önce izin verilen bir nesne anahtarı çözümleyin. Kaynak
sahipliğini, erişim politikasını, yükleme sınırlarını ve işlemsel üstveri
değişikliklerini uygulama servislerinde zorunlu kılın. Yetkilendirmeyi hiçbir
zaman yalnızca başarılı bir depolama işleminden türetmeyin. Kısmi silme
hataları temizleme işleri tarafından görünür kalmalıdır.

Dışa aktarılan tüm türler için [birleşim sınırları](../../foundations/composition.md),
[paylaşılan erişim politikası](../../auth/access-policy.md) ve
[API dizini](../../reference/api-index.mdx) belgelerine bakın.
