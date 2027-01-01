---
id: "tr/titan/modules/storage"
slug: "/tr/docs/titan/modules/storage"
title: "titan-storage Depolama Modülü"
description: "Tek bir akış tabanlı adaptör sözleşmesi arkasında yerel ve S3 nesne depolaması."
locale: "tr"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# titan-storage {#titan-storage}

`@omnitron-dev/titan-storage`; `StorageAdapter`, `LocalAdapter`, `S3Adapter`,
`S3Destination`, `S3PutOutcomeUnknownError`, `S3PutAcknowledgementError`,
`StorageModule` bileşenlerini ve `STORAGE_ADAPTER` enjeksiyon belirtecini
sağlar. Nesne baytlarının ve adaptör yaşam döngüsünün sorumluluğunu üstlenir.
Hesap kayıtları, yetkilendirme, kiracılar, kotalar, paylaşım bağlantıları ve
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

Modül, `StorageModule.forRoot({ backend: 's3' | 'local' })` metodunu sunar
(`forRootAsync` veya `isGlobal` seçeneği yoktur) ve Titan'ın yapılandırma ile
günlükleyici bağımlılıklarını kullanarak seçilen tek bir adaptörü kaydeder.
Paket şu anda S3 SDK bağımlılıklarını içerir; yerel arka ucu seçmek bir S3
istemcisinin başlatılmasını önler ancak bu paketleri kurulumdan kaldırmaz. Her
iki adaptör de aynı sunucu tarafı akış arayüzünü uygular; bu bir tarayıcı
yükleme istemcisi değildir.

## Yapılandırma ve yaşam döngüsü {#configuration-and-lifecycle}

| Arka Uç | Yapılandırma |
| --- | --- |
| Yerel | `storage.local.basePath`; varsayılan değer `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; isteğe bağlı `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

`storage.s3` mevcut değilse S3, ortam değişkenlerinden `S3_ENDPOINT`,
`S3_ACCESS_KEY`, `S3_SECRET_KEY` ve `S3_BUCKET` değerlerini okur — dört
değişkenin tamamı ayarlanmış olmalıdır, aksi halde başlatma işlemi hata fırlatır.
Kimlik bilgilerini çalışma zamanı yapılandırması üzerinden sağlayın. Yerel
başlatma, dosya oluşturmadan yapılandırılan yolu uygulamanın çalışma dizinine
göre çözümler. İlk depolama işlemi kök dizini oluşturur ve doğrular; eşzamanlı
işlemler bu işi paylaşır. Dolayısıyla uygulamaya başka bir sağlayıcı hizmet
verdiğinde kullanılmayan bir yerel adaptör dosya sistemine dokunmaz. Başarısız
başlatma bekleyen her çağırana ulaşır ve depolama sorunu giderildikten sonra
yeniden denenebilir.

S3 başlatması, tek bir HTTP soket havuzunu paylaşan iki SDK istemcisi oluşturur —
standart yeniden denemeli istemci ve `singleAttempt: true` yazma işlemleri için
özel tek denemeli istemci — ve hiçbir bucket veya uç nokta değerini günlüğe
kaydetmez. `toJSON()` metodu `{ backend: 's3' }` döndürür; böylece adaptörü
serileştirmek yapılandırma, kimlik bilgileri veya istemcileri sızdıramaz.
`onDestroy()` her iki istemciyi de sonlandırır ve etkin hedefi temizler. Adaptör
bir modül sağlayıcısı olarak kaydedildiğinde yaşam döngüsü sahipliği Titan'a
aittir. Bir adaptörü doğrudan oluşturan çağırıcı ise yaşam döngüsünü kendisi
çağırmalıdır.

### Bir S3 hedefini sabitleme {#pinning-an-s3-destination}

Depolama işlemlerinin ortamdan gelen genel bir AWS uç noktasını veya
değiştirilmiş bir çalışma zamanı yapılandırmasını değil, yalnızca gözden
geçirilmiş tek bir bucket ve uç noktayı hedeflemesi gerektiğinde, bağımsız ve
güvenilir bir plandan yüklenen bir `S3Destination` (`endpoint`, `bucket`,
`region`, `forcePathStyle`) sabitleyin:

- `S3Adapter.createVerified(config, logger, expected)`, yeni bir adaptör başlatır
  ve ağ çağrısı yapmadan etkin rotasını doğrular; doğrulama başarısız olursa
  adaptörü sonlandırır (`onDestroy()` sorumluluğu yine çağırıcıya aittir).
- DI ile enjekte edilmiş bir adaptörde `storage instanceof S3Adapter` ile türü
  daraltın ve başlatma sonrasında `storage.assertDestination(expected)` çağrısı
  yapın.
- `endpoint`, açık ve kimlik bilgisi içermeyen bir HTTP veya HTTPS kökeni
  olmalıdır (kullanıcı bilgisi, yol ön eki, sorgu dizesi veya parça içermemelidir);
  `bucket`, `region` (varsayılan `'us-east-1'`) ve `forcePathStyle` (varsayılan
  `true`) bire bir eşleşmelidir.
- Sabitlendikten sonra ara katman yazılımı, her SDK gönderiminden önce — **yeniden
  denemeler**, `getSignedUrl()` ve `getStorageInfo()` dahil (önbelleğe alınmış
  kullanımı döndürmeden önce bile) — hem güncel yapılandırmayı hem de
  çözümlenmiş HTTP isteğini (`protocol`, `hostname`, `port` ve bucket yol ön eki)
  doğrular.
- Herhangi bir hedef uyuşmazlığı, geçersiz rota veya yapılandırma sapması;
  kimlik bilgilerini, URL'leri veya bucket adlarını sızdırmadan arındırılmış
  `S3 destination is unavailable or has changed` hatasını fırlatır. Sabitlenmiş
  bir adaptör yeniden başlatmayı reddeder (`onInit()`, `onDestroy()` sonrasında
  bile hata fırlatır); ayarları değiştirdikten veya kimlik bilgilerini
  döndürdükten sonra yeni bir `S3Adapter` oluşturun.

Sabitleme, çözümlenmiş istek rotasını beklenen planınıza karşı doğrular; bir DNS
adının veya vekil sunucunun arkasında ne olduğunu tespit edemez, halihazırda
gönderilmiş bir isteği iptal edemez veya çağırıcının yetkisini kanıtlayamaz.

```ts
import {
  S3Adapter,
  type S3Destination,
} from '@omnitron-dev/titan-storage';
import type { ConfigService } from '@omnitron-dev/titan/module/config';
import type { ILoggerModule } from '@omnitron-dev/titan/module/logger';

const expected: S3Destination = {
  endpoint: 'https://s3.internal.example:9000',
  bucket: 'approved-artifacts',
  region: 'us-east-1',
  forcePathStyle: true,
};

export async function withPinnedStorage<T>(
  config: ConfigService,
  logger: ILoggerModule,
  work: (storage: S3Adapter) => Promise<T>,
): Promise<T> {
  const storage = await S3Adapter.createVerified(config, logger, expected);
  try {
    return await work(storage);
  } finally {
    storage.onDestroy();
  }
}
```

Hem `LocalAdapter.exists()` hem de `S3Adapter.exists()` **yalnızca** eksik bir
nesne için (`ENOENT` yerel olarak; S3'te HTTP 404 `NotFound` veya `NoSuchKey`)
`false` döndürür; izin hatalarının (403), güvensiz yolların, bağlantı
hatalarının ve belirsiz hataların yayılmasına izin verir. Kullanım hesaplaması,
tam görünümde kısmi bir toplam döndürmek yerine okunamayan dizinlerde başarısız
olur. Kalıcı verileri mühürlü uygulama ve yürütme sahibi çalışma zamanlarının
dışında tutun.

## İşlemler {#operations}

Kopyalama yaparken S3 adaptörüne özgün nesne anahtarını iletin. `каталог/a b%20.png` gibi bir anahtar hem boşluğunu hem de harfi harfine `%20` ifadesini korur. Kopyalama başlığını adaptör kodlar.

| Yüzey | Metotlar |
| --- | --- |
| Nesne baytları ve üst veriler | `put`, `get`, `head`, `exists` |
| Listeleme ve kopyalama | `list`, `copy` |
| Silme | `delete`, anahtar bazlı hatalarla `deleteMany` |
| Geçici teslimat | `getSignedUrl` |
| Çok parçalı yüklemeler | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Kullanım | `getStorageInfo` |

`put`, bir Node `Readable` veya `Buffer` ile `PutOptions` kabul eder; `get`,
içerik üst verileriyle birlikte bir akış döndürür ve bayt aralıkları ile
koşullu okumaları destekler. `list`, devam belirteçleri kullanır ve ön ekleri
gruplayabilir. Kopyalama ve yükleme sonuçları bir ETag taşır ve bir arka uç
sürüm kimliği taşıyabilir. İsteğe bağlı bir sonuç alanından sürümleme yapıldığı
çıkarımında bulunmayın.

| Seçenek sözleşmesi | Alanlar |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` ve `head(key, { signal })`, hem `S3Adapter` hem de
`LocalAdapter` üzerinde bir `AbortSignal` kabul eder: iptal işlemi bekleyen SDK
veya dosya sistemi isteklerini iptal eder, sahiplenilmemiş bir S3 akışını
başlıkların ortasında sonlandırır ve döndürülen akışı (bayt aralığı okumaları
dahil) durdurur.

`S3Adapter`, `getStorageInfo()` sonuçlarını `60_000` ms boyunca
(`STORAGE_INFO_CACHE_TTL`) önbelleğe alır, çağırıcılar arasındaki eşzamanlı
soğuk bucket taramalarını birleştirir (önbelleği yalnızca tam tarama
tamamlandığında doldurur, sığ kopyalar döndürür ve `onDestroy()` ya da yeniden
başlatma sırasında etkin taramaları iptal eder), `list()`, `listParts()` ve
`getStorageInfo()` işlemlerinde eksik, boş, döngüsel veya ilerlemeyen S3
sayfalama belirteçlerini reddeder ve `list()` girdilerinde `contentType: ''`
döndürür (saklanan içerik türü için `head()` kullanın). S3 okuma aktarım
sayaçlarını ve HTTP aracısı soket kuyruklarını `S3Adapter.getReadMetrics(): S3ReadMetrics`
aracılığıyla inceleyebilirsiniz (`ListParts` ve iptal edilen bekleyenleri hariç
tutarak, anahtar, bucket, uç nokta veya başlık içermeden `GET`/`HEAD`/`LIST`
için sayısal `S3ReadCounters` değerlerinin yanı sıra
`pool: { active, idle, queued }` bilgisini sunar). `LocalAdapter` üzerinde
`put()`, bir MD5 ETag hesaplar ve `checksumSHA256`, `contentLength` ile
`singleAttempt` seçeneklerini yoksayar; `get()`, koşullu uyuşmazlıkta
`new Error('Not Modified')` fırlatır; `list()`, `maxKeys` değerini varsayılan
olarak `1000` yapar (geçersiz değerlerde `RangeError` fırlatır); `uploadPart()`,
`partNumber` değerini `1..10000` aralığında doğrular; `getSignedUrl()` ise
`?expires=<ms>` taşıyan yer tutucu bir yerel `file` URI'si döndürür.

### Tek denemeli S3 yüklemeleri {#single-attempt-s3-uploads}

Bir yükleme kapasite kontrollü veya eşgüçlülük takipli bir işe ait olduğunda ve
S3 SDK'sının `PutObject` işlemini otomatik olarak yeniden denememesi
gerektiğinde `PutOptions` içinde `singleAttempt: true` geçirin. Adaptör bu
isteği; sıradan PUT'ları, okumaları, kopyalamaları, çok parçalı yüklemeleri veya
eşzamanlı çağırıcıları etkilemeden izole edilmiş istemcisi üzerinden
(`maxAttempts: 1`, `followRegionRedirects: false`) gönderir.

- **Gönderim öncesi veya açık retler** değiştirilmeden iletilir: ağ gönderimi
  öncesindeki doğrulama, imzalama veya sabitlenmiş hedef hataları, HTTP `3xx`
  (yönlendirmeler takip edilmeden `301`/`307` dahil), `408` dışındaki açık `4xx`
  hataları, HTTP `507` ve `XMinioStorageFull`.
- **Belirsiz gönderim sonrası hataları** (kopan bağlantılar, `408`,
  `507`/`XMinioStorageFull` dışındaki `5xx` yanıtları)
  `S3PutOutcomeUnknownError` fırlatır (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause`
  korunur; `error.key`, nesne anahtarını döndürürken bunu `error.message` ve JSON
  serileştirmesinin dışında tutar).
- `singleAttempt: true` başarısında **eksik veya boş ETag**,
  `S3PutAcknowledgementError` fırlatır (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`,
  bu bir `S3PutOutcomeUnknownError` değildir). Sıradan PUT işlemleri mevcut
  `{ etag }` dönüş davranışını korur.

Gönderim öncesinde benzersiz nesne anahtarını, işlem kimliğini ve beklenen özeti
kaydedin; belirsiz sonuçları aynı adaptör üzerinde `head(key)` ve `get(key)` ile
mutabık kılın ve bir yükleme hatasını ya da sonraki bir okumayı uygulama
işleminin kesinleştiğinin kanıtı saymak yerine kalıcı uygulama kanıtlarına
dayanın. `singleAttempt` yalnızca SDK yeniden denemelerini sınırlar — çağırıcı
tekrarlarını veya vekil sunucu yeniden denemelerini engellemez.

```ts
import {
  S3PutAcknowledgementError,
  S3PutOutcomeUnknownError,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

export async function uploadOnce(
  storage: StorageAdapter,
  key: string,
  bytes: Buffer,
  operationId: string,
) {
  try {
    const receipt = await storage.put(key, bytes, {
      contentType: 'application/octet-stream',
      metadata: { operation: operationId },
      singleAttempt: true,
    });
    return { outcome: 'acknowledged', receipt } as const;
  } catch (error) {
    if (error instanceof S3PutAcknowledgementError) {
      return { outcome: 'missing-receipt', key, operationId } as const;
    }
    if (error instanceof S3PutOutcomeUnknownError) {
      return { outcome: 'unknown', key: error.key, operationId } as const;
    }
    throw error;
  }
}
```

### Toplu silme alındıları {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` çağrı başında `keys` dizisinin anlık görüntüsünü
alır ve yinelenenleri temizler (çağrı sonrasında girdi dizisini değiştirmenin
etkisi yoktur; harfi harfine anahtar yazımı korunur) ve herhangi bir toplu iş
göndermeden önce her girdinin boş olmayan bir dize olduğunu doğrular
(`Invalid S3 deletion key`). Anahtarlar `1_000` anahtarlık yığınlar halinde
(`S3_DELETE_BATCH`, `Quiet: false`) gönderilir ve her yığında istenen her
anahtarın `Deleted` ve `Errors` genelinde eşleşen yazımla **tam olarak bir kez**
yer alması gerekir:

- Eksik anahtarlar `Incomplete S3 deletion result` ile reddedilir.
- Boş, yinelenmiş, çelişkili (hem `Deleted` hem de `Errors` içinde yer alan) veya
  ilgisiz anahtarlar `Unexpected or repeated S3 deletion result` ile reddedilir.
- Anahtar bazlı hatalar `Message || Code || 'Deletion failed'` değerine geri
  döner.

Bir ret, sonraki herhangi bir yığın gönderilmeden önce işlemi derhal durdurur.
Önceki yığınlar nesneleri halihazırda kaldırmış olabileceğinden, çağırıcıların
ret durumunda önceki anahtarları mutabık kılması ve söz çözüldüğünde de
`errors` alanını incelemeye devam etmesi gerekir.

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

Yerel depolama için servise kök dizinine yönelik münhasır yazma erişimi verin.
Nesne işlemleri kök dizinin dışına çıkan yolları ve altındaki sembolik
bağlantıları reddeder. `.uploads` dizini ve `.meta.json` yan dosyaları adaptöre
aittir. Bir listeleme imleci, kendisini üreten ön ek ve ayırıcıya aittir. Bir
sayfa `maxKeys` sınırına doğru hem nesneleri hem de gruplanmış ön ekleri sayar.

Çok parçalı yükleme kimliği özgün nesne anahtarına bağlıdır. Sonlandırma,
sağlanan parça numaralarını ve ETag değerlerini doğrular ve içeriği
değiştirmeden önce nesneyi aynı dosya sistemi üzerinde birleştirir. Hatalı bir
parça alındısı, önceki içeriği erişilebilir ve yüklenmiş parçaları yeniden
denemeye hazır halde bırakır.

Çok parçalı bir yüklemeyi tamamlamadan önce arka ucun yetkili parça numaralarını
ve ETag değerlerini almak için `listParts` kullanın. Yerel çok parçalı kayıt
takibi bellekte tutulur ve süreç yeniden başlatıldığında kaybolur; bu kısıt
kabul edilemez olduğunda kalıcı bir arka uç kullanın. Yerel adaptörün imzalı
URL davranışı da bir uygulama HTTP teslimat rotası gerektirir. S3 kullanım
raporlaması önbelleğe alınır; atomik bir kota kapısı değildir.

## Uygulama sınırı {#application-boundary}

Adaptörü çağırmadan önce izin verilen bir nesne anahtarını çözümleyin. Kaynak
sahipliğini, erişim politikasını, yükleme sınırlarını ve işlemsel üst veri
değişikliklerini uygulama servislerinde zorunlu kılın. Yetkilendirmeyi asla
yalnızca başarılı bir depolama işleminden türetmeyin. Kısmi silme hataları
temizleme işleri tarafından görünür kalmalıdır.

Dışa aktarılan tüm türler için [bileşim sınırları](../../foundations/composition.md),
[paylaşılan erişim politikası](../../auth/access-policy.md) ve
[API dizini](../../reference/api-index.mdx) belgelerine bakın.
