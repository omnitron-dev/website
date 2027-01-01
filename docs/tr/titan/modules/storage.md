---
id: "tr/titan/modules/storage"
slug: "/tr/docs/titan/modules/storage"
title: "titan-storage Modülü"
description: "Tek bir akış (streaming) adaptör sözleşmesi arkasında yerel ve S3 nesne depolama."
locale: "tr"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# titan-storage Modülü {#titan-storage}

`@omnitron-dev/titan-storage`; `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` ve `STORAGE_ADAPTER` enjeksiyon belirtecini (token)
sağlar. Nesne baytlarının ve adaptör yaşam döngüsünün sahibi bu pakettir. Hesap
kayıtları, yetkilendirme, kiracılar (tenants), kotalar, paylaşım bağlantıları ve
uygulama üst verileri uygulama kodunda kalır.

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

Modül, `StorageModule.forRoot({ backend: 's3' | 'local' })` yöntemini sunar
(`forRootAsync` veya `isGlobal` seçeneği yoktur) ve Titan'ın yapılandırma ile
günlükleme (logger) bağımlılıklarını kullanarak seçilen tek bir adaptörü
kaydeder. Paket şu anda S3 SDK bağımlılıklarını içerir; yerel arka ucu seçmek
bir S3 istemcisinin başlatılmasını önler ancak bu paketleri kurulumdan kaldırmaz.
Her iki adaptör de aynı sunucu tarafı akış (streaming) arayüzünü uygular; bu
bir tarayıcı yükleme istemcisi değildir.

## Yapılandırma ve yaşam döngüsü {#configuration-and-lifecycle}

| Arka Uç | Yapılandırma |
| --- | --- |
| Yerel | `storage.local.basePath`; varsayılan olarak `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; isteğe bağlı `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

`storage.s3` mevcut değilse S3; ortam değişkenlerinden `S3_ENDPOINT`,
`S3_ACCESS_KEY`, `S3_SECRET_KEY` ve `S3_BUCKET` değerlerini okur — bu dört
değişkenin tümü ayarlanmalıdır, aksi halde başlatma işlemi hata fırlatır. Kimlik
bilgilerini çalışma zamanı yapılandırması üzerinden sağlayın. Yerel başlatma,
dosya oluşturmadan yapılandırılan yolu uygulamanın çalışma dizinine göre
çözümler. İlk depolama işlemi kök dizini oluşturur ve doğrular; eşzamanlı
işlemler bu işi paylaşır. Bu nedenle kullanılmayan bir yerel adaptör,
uygulamaya başka bir sağlayıcı hizmet verdiğinde dosya sistemine dokunmaz.
Başarısız olan başlatma hatası bekleyen tüm çağırıcılara ulaşır ve depolama
sorunu giderildikten sonra yeniden denenebilir.

S3 başlatma işlemi istemcisini oluşturur; kapatma (teardown) işlemi ise onu yok
eder. Adaptör bir modül sağlayıcısı olarak kaydedildiğinde yaşam döngüsü
sahipliği Titan'a aittir. Bir adaptörü doğrudan oluşturan çağırıcı, onun yaşam
döngüsünü kendisi çağırmalıdır.

Hem `LocalAdapter.exists()` hem de `S3Adapter.exists()`, izin hatalarının (403),
güvenli olmayan yolların, bağlantı hatalarının ve belirsiz hataların
yayılmasına izin verirken **yalnızca** eksik bir nesne için (yerelde `ENOENT`;
S3 üzerinde HTTP 404 `NotFound` veya `NoSuchKey`) `false` döndürür. Kullanım
hesaplaması, görünüşte eksiksiz bir kısmi toplam döndürmek yerine okunamayan
dizinlerde başarısız olur. Kalıcı verileri mühürlenmiş uygulama ve yürütme
sahibi (execution-owner) çalışma zamanlarının dışında tutun.

## İşlemler {#operations}

Kopyalama yaparken S3 adaptörüne özgün nesne anahtarını iletin. `каталог/a b%20.png` gibi bir anahtar hem boşluğunu hem de birebir `%20` ifadesini korur. Kopyalama başlığını adaptör kodlar.

| Yüzey | Yöntemler |
| --- | --- |
| Nesne baytları ve üst veriler | `put`, `get`, `head`, `exists` |
| Listeleme ve kopyalama | `list`, `copy` |
| Silme | `delete`, anahtar bazında hatalarla `deleteMany` |
| Geçici teslimat | `getSignedUrl` |
| Çok parçalı yüklemeler | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Kullanım | `getStorageInfo` |

`put`, bir Node `Readable` veya `Buffer` ile `PutOptions` kabul eder; `get`
içerik üst verileriyle birlikte bir akış döndürür ve bayt aralıkları ile
koşullu okumaları destekler. `list`, devam belirteçleri (continuation tokens)
kullanır ve ön ekleri gruplayabilir. Kopyalama ve yükleme sonuçları bir ETag
taşır ve bir arka uç sürüm kimliği taşıyabilir. İsteğe bağlı bir sonuç
alanından sürümleme (versioning) olduğu çıkarımını yapmayın.

| Seçenek sözleşmesi | Alanlar |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` ve `head(key, { signal })`, hem `S3Adapter` hem de
`LocalAdapter` üzerinde bir `AbortSignal` kabul eder: iptal etmek bekleyen SDK
veya dosya sistemi isteklerini sonlandırır, sahiplenilmemiş bir S3 akışını
başlıkların ortasında yok eder ve döndürülen akışı (bayt aralığı okumaları
dahil) durdurur.

`S3Adapter`, `getStorageInfo()` sonuçlarını `60_000` ms (`STORAGE_INFO_CACHE_TTL`)
süreyle önbelleğe alır, çağırıcılar arasındaki eşzamanlı soğuk kova (bucket)
taramalarını birleştirir (önbelleği yalnızca tam gezinme tamamlandığında
doldurur, sığ kopyalar döndürür ve `onDestroy()` ya da yeniden başlatma
sırasında etkin taramaları iptal eder), `deleteMany` çağrılarını `1_000`
anahtarlık (`S3_DELETE_BATCH`) gruplar halinde toplu işler, `list()`,
`listParts()` ve `getStorageInfo()` çağrılarında eksik, boş, döngüsel veya
ilerlemeyen S3 sayfalama belirteçlerini reddeder ve `list()` girdilerinde
`contentType: ''` döndürür (saklanan içerik türü için `head()` kullanın). S3
okuma aktarım sayaçlarını ve HTTP aracısı soket kuyruklarını
`S3Adapter.getReadMetrics(): S3ReadMetrics` üzerinden inceleyin (`GET`/`HEAD`/`LIST`
için sayısal `S3ReadCounters` ile birlikte `pool: { active, idle, queued }`
değerlerini açığa çıkarır; `ListParts` ile iptal edilen bekleyicileri hariç
tutar ve anahtar, kova, uç nokta veya başlık içermez). `LocalAdapter`
üzerinde `put()`, bir MD5 ETag hesaplar ve `checksumSHA256` / `contentLength`
alanlarını yok sayar; `get()`, koşullu uyumsuzluk durumunda
`new Error('Not Modified')` fırlatır; `list()`, `maxKeys` değerini varsayılan
olarak `1000` kabul eder (geçersiz değerlerde `RangeError` fırlatır);
`uploadPart()`, `partNumber` değerini `1..10000` aralığında doğrular ve
`getSignedUrl()`, `?expires=<ms>` taşıyan yer tutucu bir yerel `file` URI'si
döndürür.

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

Yerel depolama için hizmete kök dizini üzerinde münhasır yazma erişimi
verin. Nesne işlemleri, kök dizinin dışına çıkan yolları ve altındaki sembolik
bağlantıları reddeder. `.uploads` dizini ve `.meta.json` yan dosyaları
adaptöre aittir. Bir listeleme imleci, kendisini oluşturan ön ek ve sınırlayıcıya
aittir. Bir sayfa, hem nesneleri hem de gruplanmış ön ekleri `maxKeys` sınırına
dahil ederek sayar.

Çok parçalı yükleme kimliği, özgün nesne anahtarına bağlıdır. Sonlandırma
işlemi, sağlanan parça numaralarını ve ETag değerlerini doğrular ve nesnenin
içeriğini değiştirmeden önce nesneyi aynı dosya sistemi üzerinde birleştirir.
Hatalı bir parça makbuzu, önceki içeriği erişilebilir ve yüklenmiş parçaları
yeniden denemeye hazır durumda bırakır.

Çok parçalı bir yüklemeyi tamamlamadan önce arka ucun yetkili parça numaralarını
ve ETag değerlerini almak için `listParts` kullanın. Yerel çok parçalı kayıt
tutma işlemi bellek içinde gerçekleştirilir ve işlem yeniden başlatıldığında
kaybolur; bu kısıtlama kabul edilemez olduğunda kalıcı bir arka uç kullanın.
Yerel adaptörün imzalı URL davranışı ayrıca bir uygulama HTTP teslimat rotası
gerektirir. S3 kullanım raporlaması önbelleğe alınır; atomik bir kota kapısı
değildir.

## Uygulama sınırı {#application-boundary}

Adaptörü çağırmadan önce izin verilen bir nesne anahtarını çözümleyin. Kaynak
sahipliğini, erişim politikasını, yükleme sınırlarını ve işlemsel üst veri
değişikliklerini uygulama hizmetlerinde uygulayın. Yetkilendirmeyi asla
yalnızca başarılı bir depolama işleminden çıkarmayın. Kısmi silme hataları
temizlik işleri için görünür kalmalıdır.

Dışa aktarılan tüm türler için
[bileşim sınırları](../../foundations/composition.md),
[paylaşılan erişim politikası](../../auth/access-policy.md) ve
[API dizini](../../reference/api-index.mdx) sayfalarına bakın.
