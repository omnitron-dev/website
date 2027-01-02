---
id: "tr/titan/modules/storage"
slug: "/tr/docs/titan/modules/storage"
title: "titan-storage Depolama Modülü"
description: "Tek bir akış tabanlı adaptör sözleşmesi arkasında yerel ve S3 nesne depolama."
locale: "tr"
canonicalId: "titan/modules/storage"
canonicalSha256: "ea6e54161bc7641f"
---

# titan-storage Depolama Modülü {#titan-storage}

`@omnitron-dev/titan-storage`; `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` bileşenlerini ve `STORAGE_ADAPTER` enjeksiyon belirtecini (token)
sağlar. Nesne baytlarının ve adaptör yaşam döngüsünün sorumluluğunu üstlenir.
Hesap kayıtları, yetkilendirme, kiracılar (tenants), kotalar, paylaşım
bağlantıları ve uygulama meta verileri ise uygulama kodunun sorumluluğunda kalır.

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
kaydeder. Paket şu anda S3 SDK bağımlılıklarını içerir; yerel arka ucu
seçmek bir S3 istemcisinin başlatılmasını önler ancak bu paketleri kurulumdan
kaldırmaz. Her iki adaptör de aynı sunucu taraflı akış (streaming) arayüzünü
uygular; bu bir tarayıcı yükleme istemcisi değildir.

## Yapılandırma ve yaşam döngüsü {#configuration-and-lifecycle}

| Arka uç | Yapılandırma |
| --- | --- |
| Yerel | `storage.local.basePath`; varsayılan olarak `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; isteğe bağlı `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

`storage.s3` mevcut değilse S3, ortam değişkenlerinden `S3_ENDPOINT`,
`S3_ACCESS_KEY`, `S3_SECRET_KEY` ve `S3_BUCKET` değerlerini okur — bu dört
değişkenin tamamı ayarlanmalıdır, aksi halde başlatma hata fırlatır. Kimlik
bilgilerini çalışma zamanı yapılandırması üzerinden sağlayın. Yerel başlatma,
yapılandırılmış yolu dosya oluşturmadan uygulamanın çalışma dizinine göre
çözümler. İlk depolama işlemi kök dizini oluşturur ve doğrular; eşzamanlı
işlemler bu işi paylaşır. Dolayısıyla, uygulamaya başka bir sağlayıcı hizmet
verdiğinde kullanılmayan bir yerel adaptör dosya sistemine dokunmaz. Başarısız
olan başlatma, bekleyen her çağırana ulaşır ve depolama sorunu giderildikten
sonra yeniden denenebilir.

S3 başlatma işlemi, tek bir HTTP soket havuzunu paylaşan iki SDK istemcisi
oluşturur — standart yeniden denemeli istemci ve `singleAttempt: true` yazma
işlemleri için ayrılmış tek denemeli (single-attempt) istemci — ve hiçbir
bucket veya uç nokta (endpoint) değerini günlüğe kaydetmez. `toJSON()`,
`{ backend: 's3' }` döndürür; böylece adaptörün serileştirilmesi yapılandırma,
kimlik bilgileri veya istemcileri sızdırmaz. `onDestroy()` her iki istemciyi de
sonlandırır ve etkin hedefi temizler. Adaptör bir modül sağlayıcısı olarak
kaydedildiğinde yaşam döngüsü sahipliği Titan'a aittir. Bir adaptörü doğrudan
oluşturan çağırıcı, yaşam döngüsünü kendisi çağırmalıdır.

### Bir S3 hedefini sabitleme {#pinning-an-s3-destination}

Depolama işlemlerinin asla ortamda bulunan bir AWS uç noktasını veya
değiştirilmiş bir çalışma zamanı yapılandırmasını değil, incelenmiş tek bir
bucket ve uç noktayı hedeflemesi gerektiğinde, bağımsız ve güvenilir bir
plandan yüklenen bir `S3Destination` (`endpoint`, `bucket`, `region`,
`forcePathStyle`) sabitleyin:

- `S3Adapter.createVerified(config, logger, expected)` yeni bir adaptör
  başlatır ve ağ çağrısı yapmadan etkin rotasını doğrular; doğrulama başarısız
  olursa adaptörü sonlandırır (`onDestroy()` çağrısının sorumluluğu yine
  çağırıcıya aittir).
- DI ile enjekte edilmiş bir adaptörde, `storage instanceof S3Adapter` ile tür
  daraltması yapın ve başlatma sonrasında `storage.assertDestination(expected)`
  çağrısını yapın.
- `endpoint`; açık, kimlik bilgisi içermeyen bir HTTP veya HTTPS kökeni (origin)
  olmalıdır (kullanıcı bilgisi, yol ön eki, sorgu dizesi veya parça/fragment
  içermemelidir); `bucket`, `region` (varsayılan `'us-east-1'`) ve
  `forcePathStyle` (varsayılan `true`) birebir eşleşmelidir.
- Sabitlendikten sonra ara yazılım (middleware), her SDK gönderiminden önce
  — **yeniden denemeler dahil**, `getSignedUrl()` ve `getStorageInfo()`
  (önbelleğe alınmış kullanımı döndürmeden önce bile) — hem güncel
  yapılandırmayı hem de çözümlenen HTTP isteğini (`protocol`, `hostname`, `port`
  ve bucket yol ön eki) doğrular. Tek denemeli `put(..., { singleAttempt: true })`,
  `head()`, `get()`, `deleteVersionOnce()` ve `scanPrefix()` işlemlerinde
  sabitlenmiş adaptör ayrıca belirsizliğe yer bırakmayan nesne anahtarları
  zorunlu kılar (nokta segmentleri, ters eğik çizgiler veya kontrol
  karakterleri içeremez), aktarımdan hemen önce tam serileştirilmiş HTTP
  yöntemini, kaçış karakterli yolu (escaped path), `host` değerini, sorgu
  parametrelerini ve `x-amz-copy-source` başlığının yokluğunu doğrular ve dönüşte
  etkin sabitlemeyi yeniden denetler (`putOnce` üzerinde yinelenen gönderimi
  önler ve hedef kayması durumunda geciken `GET`/`HEAD` yanıtlarını yok eder).
- Herhangi bir hedef uyuşmazlığı, geçersiz rota veya yapılandırma kayması;
  kimlik bilgilerini, URL'leri veya bucket adlarını sızdırmadan arındırılmış
  `S3 destination is unavailable or has changed` hatasını fırlatır. Sabitlenmiş
  bir adaptör yeniden başlatmayı reddeder (`onInit()`, `onDestroy()` sonrasında
  bile hata fırlatır); ayarları değiştirdikten veya kimlik bilgilerini
  döndürdükten (rotate) sonra yeni bir `S3Adapter` oluşturun.

Sabitleme, çözümlenen istek rotasını beklenen planınıza göre doğrular; bir DNS
adının veya proxy'nin arkasında ne olduğunu tespit edemez, halihazırda
gönderilmiş bir isteği iptal edemez veya çağırıcı yetkilendirmesini
kanıtlayamaz.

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

Hem `LocalAdapter.exists()` hem de `S3Adapter.exists()`, izin hatalarının (403),
güvenli olmayan yolların, bağlantı arızalarının ve belirsiz hataların
yayılmasına izin verirken **yalnızca** eksik bir nesne (yerelde `ENOENT`;
S3'te HTTP 404 `NotFound` veya `NoSuchKey`) durumunda `false` döndürür.
Kullanım hesaplaması, görünüşte eksiksiz kısmi bir toplam döndürmek yerine
okunamayan dizinlerde başarısız olur. Kalıcı verileri mühürlü uygulama ve
yürütme sahibi (execution-owner) çalışma zamanlarının dışında tutun.

## İşlemler {#operations}

Kopyalama yaparken S3 adaptörüne orijinal nesne anahtarını geçirin. `каталог/a b%20.png` gibi bir anahtar hem boşluk karakterini hem de birebir `%20` ifadesini korur. Kopyalama üstbilgisini adaptör kodlar.

| Yüzey | Metotlar |
| --- | --- |
| Nesne baytları ve üstveriler | `put`, `get`, `head`, `exists` |
| Listeleme ve kopyalama | `list`, `copy` |
| Silme | `delete`, anahtar bazlı hatalarla `deleteMany`, `deleteVersionOnce` (sürümlü S3) |
| Geçici teslimat | `getSignedUrl` |
| Çok parçalı yüklemeler | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Kullanım | `getStorageInfo`, `scanPrefix` (önbelleğe alınmayan sınırlı S3 envanteri) |

`put`, bir Node `Readable` veya `Buffer` ile `PutOptions` kabul eder; `get`, içerik üstverileriyle birlikte bir akış döndürür ve bayt aralıkları ile koşullu okumaları destekler. `list` devamlılık belirteçleri kullanır ve ön ekleri gruplayabilir. Kopyalama ve yükleme sonuçları bir ETag taşır ve bir arka uç sürüm kimliği taşıyabilir. İsteğe bağlı bir sonuç alanından sürümleme çıkarımı yapmayın.

| Seçenek sözleşmesi | Alanlar |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` ve `head(key, { signal })`, hem `S3Adapter` hem de `LocalAdapter` üzerinde bir `AbortSignal` kabul eder: iptal işlemi bekleyen SDK veya dosya sistemi isteklerini sonlandırır, sahiplenilmemiş bir S3 akışını üstbilgiler ortasındayken imha eder ve döndürülen akışı (bayt aralığı okumaları dahil) durdurur.

`S3Adapter`, `getStorageInfo()` sonuçlarını `60_000` ms (`STORAGE_INFO_CACHE_TTL`) boyunca önbelleğe alır, arayanlar arasındaki eşzamanlı soğuk kova taramalarını birleştirir (önbelleği yalnızca tam tarama tamamlandığında doldurur, sığ kopyalar döndürür ve `onDestroy()` veya yeniden başlatma sırasında etkin taramaları iptal eder), `list()`, `listParts()` ve `getStorageInfo()` üzerinde eksik, boş, döngüsel veya ilerlemeyen S3 sayfalama belirteçlerini reddeder ve `list()` girdilerinde `contentType: ''` döndürür (saklanan içerik türü için `head()` kullanın). Başlatılmış bir `S3Adapter` üzerinde `storage.getReadMetrics(): S3ReadMetrics` örnek metoduyla S3 okuma aktarım sayaçlarını ve HTTP aracısı soket kuyruklarını inceleyin (`GET`/`HEAD`/`LIST` için sayısal `S3ReadCounters` ile birlikte `pool: { active, idle, queued }` değerlerini sunar; `ListParts` ve iptal edilen bekleyicileri hariç tutar; anahtar, kova, uç nokta veya üstbilgi içermez; `onInit()` öncesinde çağrılırsa hata fırlatır). `LocalAdapter` üzerinde `put()` bir MD5 ETag hesaplar ve `checksumSHA256`, `contentLength` ile `singleAttempt` seçeneklerini yoksayar; `get()` koşullu uyuşmazlıkta `new Error('Not Modified')` fırlatır; `list()` varsayılan `maxKeys` değerini `1000` olarak ayarlar (geçersiz değerlerde `RangeError` fırlatır); `uploadPart()`, `partNumber` değerini `1..10000` aralığında doğrular; `getSignedUrl()` ise `?expires=<ms>` taşıyan yer tutucu bir yerel `file` URI'si döndürür.

### Tek denemelik S3 yüklemeleri {#single-attempt-s3-uploads}

Bir yükleme kapasite kontrollü veya eşgüçlülük (idempotency) takipli bir işe ait olduğunda ve S3 SDK'nın `PutObject` isteğini otomatik olarak yeniden denememesi gerektiğinde `PutOptions` içinde `singleAttempt: true` geçirin. Adaptör, bu isteği sıradan PUT'ları, okumaları, kopyalamaları, çok parçalı yüklemeleri veya eşzamanlı arayanları etkilemeden yalıtılmış istemcisi (`maxAttempts: 1`, `followRegionRedirects: false`) üzerinden gönderir.

- **Gönderim öncesi veya açık retler** değiştirilmeden iletilir: ağ gönderimi öncesi doğrulama, imzalama veya sabitlenmiş hedef hataları, HTTP `3xx` (yönlendirmeler takip edilmeden `301`/`307` dahil), `408` dışındaki açık `4xx` hataları, HTTP `507` ve `XMinioStorageFull`.
- **Belirsiz gönderim sonrası hatalar** (kopan bağlantılar, `408`, `507`/`XMinioStorageFull` dışındaki `5xx` hataları) `S3PutOutcomeUnknownError` fırlatır (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` korunur; `error.key`, nesne anahtarını `error.message` ve JSON serileştirmesi dışında tutarak döndürür).
- `singleAttempt: true` başarısında **eksik veya boş ETag**, `S3PutAcknowledgementError` fırlatır (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, bir `S3PutOutcomeUnknownError` değildir). Sıradan PUT işlemleri mevcut `{ etag }` dönüş davranışını korur.

Gönderimden önce benzersiz nesne anahtarını, işlem kimliğini ve beklenen özeti kaydedin; belirsiz sonuçları aynı adaptör üzerinde `head(key)` ve `get(key)` ile mutabık kılın ve bir yükleme hatasını ya da sonraki bir okumayı uygulama işlemesinin kanıtı saymak yerine kalıcı uygulama kanıtlarına dayanın. `singleAttempt` yalnızca SDK yeniden denemelerini sınırlar — arayan tekrarlarını veya vekil sunucu yeniden denemelerini engellemez.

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

### Tek denemelik sürüm silme (`deleteVersionOnce`) {#single-attempt-version-deletion}

Sabitlenmiş ve sürümlü bir S3 kovasında, gözden geçirilmiş tek bir değişmez nesne sürümünü yalıtılmış tek denemelik istemci (`maxAttempts: 1`, `followRegionRedirects: false`) üzerinden silmek için `storage.deleteVersionOnce(expected, key, versionId)` çağrısı yapın:

- Boş/boşluk karakterli/yazdırılamayan/aşırı uzun (`> 1024`) `versionId`, birebir `'null'`/`'undefined'`/`'*'` (büyük/küçük harf duyarsız) veya belirsiz `key` (nokta segmentleri, ters eğik çizgiler, kontrol karakterleri, `> 1024` UTF-8 baytı, geçersiz Unicode) durumlarında **gönderimden önce** reddeder (`Invalid S3 version deletion target`).
- `expected` değerini etkin sabitlemeye karşı doğrular; aktarımdan hemen önce tam serileştirilmiş `DELETE` metodunu, ana bilgisayarı, kaçış karakterli yolu ve `versionId` sorgusunu (`x-id=DeleteObject` dışındaki ek sorgu parametrelerini reddederek) kontrol eder ve dönüşte etkin sabitlemeyi yeniden doğrular.
- `{ versionId }` değerini **yalnızca** eşleşen `VersionId === versionId` ve `!DeleteMarker` ile dönen HTTP `204` durumunda çözümler. Diğer tüm gönderim sonrası durumlar, eksik/uyuşmayan makbuzlar, hedef kayması veya aktarım hataları `S3DeleteVersionOutcomeUnknownError` (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`) fırlatır. Asla körü körüne yeniden denemeyin veya yalnızca anahtar tabanlı `delete()` yöntemine geri dönmeyin; kotayı serbest bırakmadan önce tam `(key, versionId)` çiftini mutabık kılın.

### Sınırlı ön ek envanteri (`scanPrefix`) {#bounded-prefix-inventory}

Canlı S3 durumuna karşı kota mutabakatı için sabitlenmiş bir `S3Adapter` üzerinde `storage.scanPrefix(expected, prefix, { signal, maxPages })` çağrısı yapın. `getStorageInfo()` yönteminin aksine `scanPrefix`, 60 saniyelik kullanım önbelleğine asla katılmaz:

- Boş olmayan, iyi biçimlendirilmiş bir `prefix` (`<= 1024` UTF-8 baytı) ve güvenli bir tam sayı olan `maxPages >= 1` değerini doğrular (`Invalid S3 prefix scan bounds`), ayrıca her sayfada tam serileştirilmiş `ListObjectsV2` `GET` isteğini (`list-type=2`, `max-keys=1000`, `prefix`, `continuation-token`, `delimiter` veya ek parametre olmaksızın) denetler.
- Sıkı UTF-8 bayt anahtar sıralaması uygular ve eksik, negatif veya güvenli olmayan boyutlarda, `CommonPrefixes` varlığında, yinelenen anahtarlarda veya eksik / aşılan sayfalamada (`Incomplete or inconsistent S3 prefix page`, `Invalid S3 prefix object`, `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`) açıkça başarısız olur; yalnızca son sayfa doğrulandıktan sonra `{ usedBytes, objectCount }` döndürür.

### Toplu silme makbuzları {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)`, `keys` dizisinin en başta anlık görüntüsünü alır ve yinelenenleri temizler (çağrıdan sonra girdi dizisini değiştirmek hiçbir etki yapmaz; tam birebir anahtar yazımı korunur) ve herhangi bir toplu iş göndermeden önce her girdinin boş olmayan bir dize olduğunu doğrular (`Invalid S3 deletion key`). Anahtarlar `1_000` anahtarlık toplu işler halinde gönderilir (`S3_DELETE_BATCH`, `Quiet: false`) ve her toplu işteki istenen her anahtar, `Deleted` ve `Errors` arasında eşleşen yazımla **tam olarak bir kez** yer almalıdır:

- Eksik anahtarlar `Incomplete S3 deletion result` ile reddedilir.
- Boş, yinelenmiş, çelişkili (hem `Deleted` hem de `Errors` içinde yer alan) veya ilgisiz anahtarlar `Unexpected or repeated S3 deletion result` ile reddedilir.
- Anahtar bazlı hatalar `Message || Code || 'Deletion failed'` değerine geri düşer.

Bir ret, sonraki herhangi bir toplu iş gönderilmeden önce işlemi hemen durdurur. Önceki toplu işler nesneleri zaten kaldırmış olabilir; bu nedenle arayanlar ret durumunda önceki anahtarları mutabık kılmalı ve söz (promise) çözümlendiğinde dahi `errors` alanını incelemelidir.

### Akışlı okuma/yazma ve imzalı URL'ler {#streaming-and-signed-urls}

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

Yerel depolama için servise kök dizinine münhasır yazma erişimi verin. Nesne işlemleri, kök dizinin dışına taşan yolları ve kök altındaki sembolik bağlantıları reddeder. `.uploads` dizini ve `.meta.json` yan dosyaları adaptöre aittir. Bir listeleme imleci, kendisini üreten ön eke ve ayırıcıya aittir. Bir sayfa, `maxKeys` sınırına hem nesneleri hem de gruplanmış ön ekleri dahil eder.

Çok parçalı yükleme kimliği, orijinal nesne anahtarına bağlıdır. Sonlandırma adımı, sağlanan parça numaralarını ve ETag'leri doğrular ve içeriği değiştirmeden önce nesneyi aynı dosya sistemi üzerinde birleştirir. Hatalı bir parça makbuzu, önceki içeriği erişilebilir ve yüklenen parçaları yeniden denemeye hazır bırakır.

Çok parçalı bir yüklemeyi tamamlamadan önce arka ucun yetkili parça numaralarını ve ETag'lerini almak için `listParts` kullanın. Yerel çok parçalı kayıt tutma işlemi bellek içinde yapılır ve süreç yeniden başlatıldığında kaybolur; bu kısıtlamanın kabul edilemez olduğu durumlarda kalıcı bir arka uç kullanın. Yerel adaptörün imzalı URL davranışı ayrıca bir uygulama HTTP teslimat rotası gerektirir. S3 kullanım raporlaması önbelleğe alınır; atomik bir kota kapısı değildir.

## Uygulama sınırı {#application-boundary}

Adaptörü çağırmadan önce izin verilen bir nesne anahtarını çözümleyin. Kaynak sahipliğini, erişim ilkesini, yükleme sınırlarını ve işlemsel üstveri değişikliklerini uygulama servislerinde zorunlu kılın. Yetkilendirmeyi asla yalnızca başarılı bir depolama işleminden çıkarmayın. Kısmi silme hataları temizlik işleri tarafından görünür kalmalıdır.

Dışa aktarılan tüm türler için [bileşim sınırları](../../foundations/composition.md), [paylaşılan erişim ilkesi](../../auth/access-policy.md) ve [API dizini](../../reference/api-index.mdx) sayfalarına bakın.
