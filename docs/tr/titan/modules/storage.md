---
id: "tr/titan/modules/storage"
slug: "/tr/docs/titan/modules/storage"
title: "Titan Depolama (titan-storage)"
description: "Tek bir akış tabanlı adaptör sözleşmesi arkasında yerel ve S3 nesne depolama."
locale: "tr"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# titan-storage {#titan-storage}

`@omnitron-dev/titan-storage`; `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` ve `STORAGE_ADAPTER` enjeksiyon belirtecini sağlar. Nesne
baytlarının ve adaptör yaşam döngüsünün sahibi bu pakettir. Hesap kayıtları,
yetkilendirme, kiracılar, kotalar, paylaşım bağlantıları ve uygulama üst
verileri uygulama kodunun sorumluluğunda kalır.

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
(`forRootAsync` veya `isGlobal` seçeneği yoktur) ve Titan'ın yapılandırma ile
günlükleyici bağımlılıklarını kullanarak seçilen tek bir adaptörü kaydeder.
Paket şu anda S3 SDK bağımlılıklarını içerir; yerel arka ucu seçmek bir S3
istemcisi başlatmaktan kaçınır ancak bu paketleri kurulumdan kaldırmaz. Her iki
adaptör de aynı sunucu tarafı akış (streaming) arayüzünü uygular; bu bir
tarayıcı yükleme istemcisi değildir.

## Yapılandırma ve yaşam döngüsü {#configuration-and-lifecycle}

| Arka Uç | Yapılandırma |
| --- | --- |
| Yerel | `storage.local.basePath`; varsayılan olarak `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; isteğe bağlı `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

`storage.s3` mevcut değilse S3, ortamdan `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` ve `S3_BUCKET` değişkenlerini okur — bu dört değişkenin tümü
ayarlanmalıdır; aksi takdirde başlatma sırasında hata fırlatılır. Kimlik
bilgilerini çalışma zamanı yapılandırması üzerinden sağlayın. Yerel başlatma,
yapılandırılan yolu herhangi bir dosya oluşturmadan uygulamanın çalışma dizinine
göre çözümler. İlk depolama işlemi kök dizini oluşturur ve doğrular; eşzamanlı
işlemler bu işi paylaşır. Dolayısıyla başka bir sağlayıcı uygulamaya hizmet
verirken kullanılmayan bir yerel adaptör dosya sistemine dokunmaz. Başarısız
olan başlatma, bekleyen her çağırana ulaşır ve depolama sorunu giderildikten
sonra yeniden denenebilir.

S3 başlatması, tek bir HTTP soket havuzunu paylaşan iki SDK istemcisi oluşturur —
standart yeniden denemeli istemci ve `singleAttempt: true` yazma işlemleri için
ayrılmış tek denemelik istemci — ve hiçbir bucket veya uç nokta değerini günlüğe
yazmaz. `toJSON()`, `{ backend: 's3' }` döndürür; böylece adaptörün
serileştirilmesi yapılandırmayı, kimlik bilgilerini veya istemcileri sızdıramaz.
`onDestroy()` her iki istemciyi de yok eder ve etkin hedefi temizler. Adaptör
bir modül sağlayıcısı olarak kaydedildiğinde yaşam döngüsü sahipliği Titan'a
aittir. Adaptörü doğrudan oluşturan bir çağıran, yaşam döngüsünü kendisi
çağırmalıdır.

### Bir S3 hedefini sabitleme {#pinning-an-s3-destination}

Depolama işlemleri yalnızca gözden geçirilmiş tek bir bucket ve uç noktayı
hedeflemek zorunda olduğunda — asla ortamdan gelen bir AWS uç noktasını veya
değiştirilmiş bir çalışma zamanı yapılandırmasını değil — bağımsız ve güvenilir
bir plandan yüklenen bir `S3Destination` (`endpoint`, `bucket`, `region`,
`forcePathStyle`) sabitleyin:

- `S3Adapter.createVerified(config, logger, expected)` yeni bir adaptör
  başlatır ve ağ çağrısı yapmadan etkin rotasını doğrular; doğrulama başarısız
  olursa adaptörü yok eder (çağıran yine de `onDestroy()` sorumluluğunu taşır).
- DI ile enjekte edilen bir adaptörde `storage instanceof S3Adapter` ile tür
  daraltması yapın ve başlatma sonrasında `storage.assertDestination(expected)`
  yöntemini çağırın.
- `endpoint`, kimlik bilgisi içermeyen açık bir HTTP veya HTTPS kaynağı
  olmalıdır (kullanıcı bilgisi, yol ön eki, sorgu dizesi veya parça içeremez);
  `bucket`, `region` (varsayılan `'us-east-1'`) ve `forcePathStyle` (varsayılan
  `true`) birebir eşleşmelidir.
- Sabitlendikten sonra ara yazılım (middleware), **yeniden denemeler dahil** her
  SDK gönderiminden önce, `getSignedUrl()` öncesinde ve `getStorageInfo()`
  öncesinde (önbelleğe alınmış kullanım bilgisini döndürmeden önce bile) hem
  mevcut yapılandırmayı hem de çözümlenen HTTP isteğini (`protocol`, `hostname`,
  `port` ve bucket yol ön eki) doğrular. Tek denemelik
  `put(..., { singleAttempt: true })`, `head()`, `get()`, `deleteVersionOnce()`
  ve `scanPrefix()` işlemlerinde sabitlenmiş adaptör ayrıca belirsizlik
  içermeyen nesne anahtarlarını zorunlu kılar (nokta segmentleri, ters eğik
  çizgiler veya kontrol karakterleri yasaktır); aktarımdan hemen önce
  serileştirilmiş tam HTTP yöntemini, kaçış karakterli yolu, `host` başlığını,
  sorgu parametrelerini ve `x-amz-copy-source` başlığının bulunmadığını doğrular
  ve dönüşte etkin sabitlemeyi yeniden kontrol eder (bu sayede `putOnce`
  üzerinde mükerrer gönderimi önler ve hedef sapması oluşursa geç gelen
  `GET`/`HEAD` yanıtlarını imha eder).
- Herhangi bir hedef uyuşmazlığı, geçersiz rota veya yapılandırma sapması;
  kimlik bilgilerini, URL'leri veya bucket adlarını sızdırmadan arındırılmış
  `S3 destination is unavailable or has changed` hatasını fırlatır. Sabitlenmiş
  bir adaptör yeniden başlatmayı reddeder (`onDestroy()` sonrasında bile
  `onInit()` hata fırlatır); ayarları değiştirdikten veya kimlik bilgilerini
  yeniledikten sonra yeni bir `S3Adapter` oluşturun.

Sabitleme, çözümlenen istek rotasını beklenen planınıza göre doğrular; bir DNS
adının veya vekil sunucunun arkasında ne olduğunu tespit edemez, halihazırda
gönderilmiş bir isteği iptal edemez veya çağıranın yetkisini kanıtlayamaz.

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

Hem `LocalAdapter.exists()` hem de `S3Adapter.exists()`, **yalnızca** eksik
bir nesne için (yerelde `ENOENT`; S3'te HTTP 404 `NotFound` veya `NoSuchKey`)
`false` döndürürken izin hatalarının (403), güvenli olmayan yolların, bağlantı
hatalarının ve belirsiz hataların yayılmasına izin verir. Kullanım hesaplaması,
okunamayan dizinlerde görünüşte eksiksiz bir kısmi toplam döndürmek yerine
başarısız olur. Kalıcı verileri mühürlü uygulama ve yürütme sahibi
(execution-owner) çalışma zamanlarının dışında tutun.

## İşlemler {#operations}

Kopyalama yaparken S3 adaptörüne orijinal nesne anahtarını geçirin. `каталог/a b%20.png` gibi bir anahtar hem boşluk karakterini hem de birebir `%20` ifadesini korur. Kopyalama başlığını adaptör kodlar.

| Yüzey | Metotlar |
| --- | --- |
| Nesne baytları ve üst veriler | `put`, `get`, `head`, `exists` |
| Listeleme ve kopyalama | `list`, `copy` |
| Silme | `delete`, anahtar bazlı hatalarla `deleteMany`, `deleteVersionOnce` (sürümlü S3) |
| Geçici teslimat | `getSignedUrl` |
| Çok parçalı yüklemeler | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Kullanım | `getStorageInfo`, `scanPrefix` (önbelleksiz, sınırlı S3 envanteri) |

`put` bir Node `Readable` veya `Buffer` ile `PutOptions` alır; `get` içerik üst verilerini içeren bir
akış (stream) döndürür ve bayt aralıkları ile koşullu okumaları destekler. `list` devam belirteçleri
kullanır ve önekleri gruplayabilir. Kopyalama ve yükleme sonuçları bir ETag taşır ve bir arka uç sürüm
kimliği taşıyabilir. İsteğe bağlı bir sonuç alanından sürümleme yapıldığı çıkarımında bulunmayın.

| Seçenek sözleşmesi | Alanlar |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` ve `head(key, { signal })`, hem `S3Adapter` hem de `LocalAdapter` üzerinde bir
`AbortSignal` kabul eder: iptal işlemi bekleyen SDK veya dosya sistemi isteklerini sonlandırır,
sahiplenilmemiş bir S3 akışını başlık aşamasının ortasında yok eder ve döndürülen akışı durdurur
(bayt aralığı okumaları dahil).

`S3Adapter`, `getStorageInfo()` sonuçlarını `60_000` ms (`STORAGE_INFO_CACHE_TTL`) boyunca önbelleğe
alır, eşzamanlı soğuk bucket taramalarını çağıranlar arasında birleştirir (önbelleği yalnızca tarama
eksiksiz tamamlandığında doldurur, sığ kopyalar döndürür ve `onDestroy()` veya yeniden başlatmada
aktif taramaları iptal eder), `list()`, `listParts()` ve `getStorageInfo()` üzerinde eksik, boş,
döngüsel veya ilerlemeyen S3 sayfalama belirteçlerini reddeder ve `list()` girdilerinde
`contentType: ''` döndürür (saklanan içerik türü için `head()` kullanın). Başlatılmış bir `S3Adapter`
üzerinde `storage.getReadMetrics(): S3ReadMetrics` örnek metodu aracılığıyla S3 okuma aktarım
sayaçlarını ve HTTP ajan soket kuyruklarını inceleyin (`GET`/`HEAD`/`LIST` için sayısal
`S3ReadCounters` ve ek olarak `pool: { active, idle, queued }` değerlerini sunar; `ListParts` ve
iptal edilen bekleyenleri hariç tutar; anahtar, bucket, uç nokta veya başlık içermez; `onInit()`
öncesinde çağrılırsa hata fırlatır). `LocalAdapter` üzerinde `put()` bir MD5 ETag hesaplar ve
`checksumSHA256`, `contentLength` ile `singleAttempt` seçeneklerini yoksayar; `get()` koşullu
uyuşmazlıkta `new Error('Not Modified')` fırlatır; `list()` için `maxKeys` varsayılan olarak `1000`
değerini alır (geçersiz değerlerde `RangeError` fırlatır); `uploadPart()` `partNumber` değerinin
`1..10000` aralığında olduğunu doğrular; `getSignedUrl()` ise `?expires=<ms>` taşıyan bir yer tutucu
yerel `file` URI'si döndürür.

### Tek denemeli S3 yüklemeleri {#single-attempt-s3-uploads}

Bir yükleme kapasite kontrollü veya eşgüçlülük (idempotency) takipli bir işe ait olduğunda ve S3
SDK'sının `PutObject` işlemini otomatik olarak yeniden denememesi gerektiğinde `PutOptions` içinde
`singleAttempt: true` geçirin. Adaptör bu isteği, sıradan PUT işlemlerini, okumaları, kopyalamaları,
çok parçalı yüklemeleri veya eşzamanlı çağıranları etkilemeden yalıtılmış istemcisi
(`maxAttempts: 1`, `followRegionRedirects: false`) üzerinden gönderir.

- **Gönderim öncesi veya açık retler** değiştirilmeden iletilir: ağ üzerinden gönderim öncesindeki
  doğrulama, imzalama veya sabitlenmiş hedef (pinned-destination) hataları, HTTP `3xx`
  (yönlendirmeler takip edilmeden `301`/`307` dahil), `408` dışındaki açık `4xx` yanıtları,
  HTTP `507` ve `XMinioStorageFull`.
- **Gönderim sonrası belirsiz hatalar** (kopan bağlantılar, `408`, `507`/`XMinioStorageFull`
  dışındaki `5xx` yanıtları) `S3PutOutcomeUnknownError` fırlatır (`code: 'S3_PUT_OUTCOME_UNKNOWN'`,
  `cause` korunur; `error.key` nesne anahtarını döndürürken onu `error.message` ve JSON
  serileştirmesinin dışında tutar).
- `singleAttempt: true` başarısında **eksik veya boş ETag** alınması `S3PutAcknowledgementError`
  fırlatır (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, bir `S3PutOutcomeUnknownError` değildir).
  Sıradan PUT işlemleri mevcut `{ etag }` dönüş davranışını korur.

Gönderim öncesinde benzersiz nesne anahtarını, işlem kimliğini ve beklenen özeti (digest) kaydedin;
belirsiz sonuçları aynı adaptör üzerinde `head(key)` ve `get(key)` ile mutabakat yaparak doğrulayın
ve bir yükleme hatasını ya da sonraki bir okumayı uygulama işleminin kesinleştiğine dair kanıt
saymak yerine kalıcı uygulama kanıtlarına dayanın. `singleAttempt` yalnızca SDK yeniden denemelerini
sınırlar — çağıran tekrarlarını veya proxy yeniden denemelerini engellemez.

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

### Tek denemeli sürüm silme (`deleteVersionOnce`) {#single-attempt-version-deletion}

Sabitlenmiş, sürümlü bir S3 bucket üzerinde, incelenmiş değişmez bir nesne sürümünü yalıtılmış tek
denemeli istemci (`maxAttempts: 1`, `followRegionRedirects: false`) üzerinden silmek için
`storage.deleteVersionOnce(expected, key, versionId)` çağrısı yapın:

- Boş/boşluk karakterli/yazdırılamayan/aşırı uzun (`> 1024`) `versionId`, birebir
  `'null'`/`'undefined'`/`'*'` (büyük/küçük harf duyarsız) veya belirsiz `key` (nokta segmentleri,
  ters eğik çizgiler, kontrol karakterleri, `> 1024` UTF-8 bayt, geçersiz Unicode) durumlarında
  **gönderim öncesinde** reddeder (`Invalid S3 version deletion target`).
- Aktarım hemen öncesinde `expected` değerini etkin sabitlemeye göre doğrular, serileştirilmiş tam
  `DELETE` metodunu, ana bilgisayarı (host), kaçışlı yolu (escaped path) ve `versionId` sorgusunu
  (`x-id=DeleteObject` dışındaki ek sorgu parametrelerini reddederek) kontrol eder ve dönüşte etkin
  sabitlemeyi yeniden denetler.
- **Yalnızca** eşleşen `VersionId === versionId` ve `!DeleteMarker` ile birlikte HTTP `204`
  alındığında `{ versionId }` ile çözümlenir. Diğer herhangi bir gönderim sonrası durum,
  eksik/uyuşmayan alındı, hedef kayması veya aktarım hatası `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`) fırlatır. Asla körü körüne yeniden denemeyin veya
  yalnızca anahtar tabanlı `delete()` metoduna geri dönmeyin; kotayı serbest bırakmadan önce tam
  `(key, versionId)` çiftini mutabakatla doğrulayın.

### Sınırlı önek envanteri (`scanPrefix`) {#bounded-prefix-inventory}

Canlı S3 durumuna karşı kota mutabakatı için sabitlenmiş bir `S3Adapter` üzerinde
`storage.scanPrefix(expected, prefix, { signal, maxPages })` çağrısı yapın. `getStorageInfo()`
metodunun aksine `scanPrefix`, 60 saniyelik kullanım önbelleğine asla katılmaz:

- Boş olmayan, düzgün biçimlendirilmiş bir `prefix` (`<= 1024` UTF-8 bayt) ve güvenli bir tam sayı
  `maxPages >= 1` (`Invalid S3 prefix scan bounds`) doğrulaması yapar ve her sayfada tam
  serileştirilmiş `ListObjectsV2` `GET` isteğini (`list-type=2`, `max-keys=1000`, `prefix`,
  `continuation-token`, `delimiter` veya ek parametre yok) denetler.
- HTTP `200` zorunluluğu uygular (`$metadata.httpStatusCode === 200`, `206` gibi kısmi yanıtları
  reddeder), depolama kotası kapatılmadan önce kısmi veya alt sınırlı listelemelerin boş bir öneki
  kanıtlayamaması için boş olmayan `StartAfter` veya `Delimiter` içeren yanıtları reddeder, katı
  UTF-8 bayt anahtar sıralamasını zorunlu kılar ve eksik, negatif veya güvensiz boyutlar,
  `CommonPrefixes`, tekrarlanan anahtarlar ya da eksik / aşılmış sayfalama durumlarında (`Incomplete or
  inconsistent S3 prefix page`, `Invalid S3 prefix object`,
  `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`) açıkça hata verir; yalnızca
  son sayfa doğrulandıktan sonra `{ usedBytes, objectCount }` döndürür.

### Toplu silme alındıları {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` çağrı başında `keys` dizisinin anlık görüntüsünü alır ve
yinelenenleri tekilleştirir (çağrıdan sonra girdi dizisini değiştirmenin bir etkisi olmaz;
anahtarların birebir yazımı korunur) ve herhangi bir toplu işlem göndermeden önce her girdinin boş
olmayan bir dize olduğunu doğrular (`Invalid S3 deletion key`). Anahtarlar `1_000` anahtarlık
gruplar halinde gönderilir (`S3_DELETE_BATCH`, `Quiet: false`) ve her grupta istenen her anahtar,
eşleşen yazımla `Deleted` ve `Errors` genelinde **tam olarak bir kez** yer almalıdır:

- Eksik anahtarlar `Incomplete S3 deletion result` ile reddedilir.
- Boş, yinelenen, çelişkili (hem `Deleted` hem `Errors` içinde) veya ilgisiz anahtarlar
  `Unexpected or repeated S3 deletion result` ile reddedilir.
- Anahtar bazlı hatalar `Message || Code || 'Deletion failed'` değerine geri düşer.

Bir ret, sonraki herhangi bir grup gönderilmeden önce işlemi derhal durdurur. Önceki gruplar
nesneleri halihazırda kaldırmış olabilir; bu nedenle çağıranlar ret durumunda önceki anahtarları
mutabakatla doğrulamalı ve promise çözümlendiğinde de `errors` alanını incelemeye devam
etmelidir.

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

Yerel depolama için hizmete kök dizinine münhasır yazma erişimi verin. Nesne işlemleri kök dizin
dışına taşan yolları ve kök altındaki sembolik bağlantıları reddeder. `.uploads` dizini ve
`.meta.json` yan dosyaları adaptöre aittir. Bir listeleme imleci, kendisini oluşturan önek ve
ayırıcıya (delimiter) aittir. Bir sayfa, `maxKeys` sınırına hem nesneleri hem de gruplanmış
önekleri dahil eder.

Çok parçalı bir yükleme kimliği orijinal nesne anahtarına bağlıdır. Sonlandırma adımı, sağlanan
parça numaralarını ve ETag'leri doğrular ve içeriği değiştirmeden önce nesneyi aynı dosya sistemi
üzerinde birleştirir. Hatalı bir parça alındısı, önceki içeriği erişilebilir ve yüklenen parçaları
yeniden denemeye hazır halde bırakır.

Çok parçalı bir yüklemeyi tamamlamadan önce arka ucun yetkili parça numaralarını ve ETag'lerini
almak için `listParts` kullanın. Yerel çok parçalı kayıt tutma işlemi bellekte gerçekleşir ve süreç
yeniden başlatıldığında kaybolur; bu kısıtlama kabul edilemez olduğunda kalıcı bir arka uç
kullanın. Yerel adaptörün imzalı URL davranışı da bir uygulama HTTP teslimat rotası gerektirir. S3
kullanım raporlaması önbelleğe alınır; atomik bir kota kapısı değildir.

## Uygulama sınırı {#application-boundary}

Adaptörü çağırmadan önce izin verilen bir nesne anahtarını çözümleyin. Kaynak sahipliğini, erişim
ilkesini, yükleme sınırlarını ve işlemsel (transactional) üst veri değişikliklerini uygulama
hizmetlerinde uygulayın. Yetkilendirmeyi asla yalnızca başarılı bir depolama işleminden çıkarmayın.
Kısmi silme hataları temizleme işleri tarafından görünür kalmalıdır.

Dışa aktarılan tüm türler için [bileşim sınırları](../../foundations/composition.md),
[paylaşılan erişim ilkesi](../../auth/access-policy.md) ve
[API dizini](../../reference/api-index.mdx) belgelerine bakın.
