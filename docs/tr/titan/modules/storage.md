---
id: "tr/titan/modules/storage"
slug: "/tr/docs/titan/modules/storage"
title: "titan-storage Modülü"
description: "Tek bir akış adaptörü sözleşmesinin arkasında yerel ve S3 nesne depolama."
locale: "tr"
canonicalId: "titan/modules/storage"
canonicalSha256: "3106ef0e10469399"
---

# titan-storage Modülü {#titan-storage}

`@omnitron-dev/titan-storage`; `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` ve `STORAGE_ADAPTER` enjeksiyon belirtecini (injection token) sağlar.
Nesne baytlarının ve adaptör yaşam döngüsünün sahibi bu pakettir. Hesap kayıtları, yetkilendirme,
kiracılar (tenants), kotalar, paylaşım bağlantıları ve uygulama üstverileri (metadata) uygulama kodunda kalır.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

Modül, Titan'ın yapılandırma ve günlükleme (logger) bağımlılıklarını kullanarak seçilen tek bir adaptörü kaydeder. Paket şu anda S3 SDK bağımlılıklarını içerir; yerel arka ucu (backend) seçmek bir S3 istemcisinin başlatılmasını önler ancak bu paketleri kurulumdan kaldırmaz. Her iki adaptör de aynı sunucu tarafı akış arayüzünü uygular; bu bir tarayıcı yükleme istemcisi değildir.

## Yapılandırma ve yaşam döngüsü {#configuration-and-lifecycle}

| Arka Uç | Yapılandırma |
| --- | --- |
| Yerel | `storage.local.basePath`; varsayılan değeri `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; isteğe bağlı `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

`storage.s3` mevcut değilse S3, ortam değişkenlerinden `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` ve `S3_BUCKET` değerlerini okur. Kimlik bilgilerini çalışma zamanı yapılandırması aracılığıyla sağlayın. Yerel başlatma, yapılandırılan yolu herhangi bir dosya oluşturmadan uygulamanın çalışma dizinine göre çözümler. İlk depolama işlemi kök dizini oluşturur ve doğrular; eşzamanlı işlemler bu işi paylaşır. Bu nedenle, uygulamaya başka bir sağlayıcı hizmet verdiğinde kullanılmayan yerel adaptör dosya sistemine dokunmaz. Başarısız başlatma bekleyen her çağırana ulaşır ve depolama sorunu giderildikten sonra yeniden denenebilir.

S3 başlatma işlemi istemcisini oluşturur; kapatma (teardown) işlemi ise onu yok eder. Adaptör bir modül sağlayıcısı olarak kaydedildiğinde yaşam döngüsü sahipliği Titan'a aittir. Bir adaptörü doğrudan oluşturan çağırıcının yaşam döngüsünü kendisi çağırması gerekir.

`exists()`, eksik bir nesne için `false` döndürür. İzin hataları, güvenli olmayan yollar
ve bozuk üstveriler hata olarak kalır. Kullanım hesaplaması, tamamlanmış gibi görünen kısmi bir toplam döndürmek yerine okunamayan dizinlerde başarısız olur.
Kalıcı verileri mühürlenmiş uygulama ve yürütme sahibi (execution-owner) çalışma zamanlarının dışında tutun.

## İşlemler {#operations}

Kopyalama yaparken S3 adaptörüne özgün nesne anahtarını geçirin. `каталог/a b%20.png` gibi bir anahtar hem boşluk karakterini hem de düz `%20` ifadesini korur. Adaptör, kopyalama üstbilgisini (header) kendisi kodlar.

| Yüzey | Metotlar |
| --- | --- |
| Nesne baytları ve üstveri | `put`, `get`, `head`, `exists` |
| Listeleme ve kopyalama | `list`, `copy` |
| Silme | `delete`, anahtar bazlı hatalarla `deleteMany` |
| Geçici dağıtım | `getSignedUrl` |
| Çok parçalı yüklemeler | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Kullanım | `getStorageInfo` |

`put`, bir Node `Readable` veya `Buffer` ile `PutOptions` kabul eder; `get`, içerik üstverisiyle birlikte bir akış (stream) döndürür ve bayt aralıkları ile koşullu okumaları destekler.
`list`, devam belirteçleri (continuation tokens) kullanır ve ön ekleri gruplayabilir. Kopyalama ve yükleme sonuçları bir ETag taşır ve arka uç sürüm kimliği (version ID) içerebilir. İsteğe bağlı bir sonuç alanından sürümleme (versioning) çıkarımı yapmayın.

Yerel depolama için servise kök dizinine münhasır yazma erişimi verin.
Nesne işlemleri, kök dizinin dışına çıkan yolları ve altındaki sembolik bağlantıları reddeder. `.uploads` dizini ve `.meta.json` yardımcı dosyaları (sidecars) adaptöre aittir.
Bir listeleme imleci (cursor), kendisini üreten ön eke ve ayırıcıya (delimiter) aittir.
Bir sayfa, `maxKeys` sınırına hem nesneleri hem de gruplanmış ön ekleri dahil eder.

Çok parçalı yükleme kimliği, özgün nesne anahtarına bağlıdır. Sonlandırma (finalization), sağlanan parça numaralarını ve ETag değerlerini doğrular ve nesnenin içeriğini değiştirmeden önce aynı dosya sistemi üzerinde nesneyi birleştirir. Hatalı bir parça makbuzu (receipt), önceki içeriği erişilebilir bırakır ve yüklenen parçaları yeniden denemeye hazır tutar.

Çok parçalı bir yüklemeyi tamamlamadan önce arka ucun yetkili parça numaralarını ve ETag değerlerini almak için `listParts` kullanın. Yerel çok parçalı kayıt takibi bellekte tutulur ve süreç yeniden başlatıldığında kaybolur; bu kısıt kabul edilemezse kalıcı bir arka uç kullanın. Yerel adaptörün imzalı URL davranışı ayrıca bir uygulama HTTP dağıtım rotası gerektirir. S3 kullanım raporlaması önbelleğe alınır; atomik bir kota kapısı (quota gate) değildir.

## Uygulama sınırı {#application-boundary}

Adaptörü çağırmadan önce izin verilen bir nesne anahtarı çözümleyin. Kaynak sahipliğini, erişim politikasını, yükleme sınırlarını ve işlemsel (transactional) üstveri değişikliklerini uygulama servislerinde zorunlu kılın. Yetkilendirmeyi hiçbir zaman yalnızca başarılı bir depolama işleminden türetmeyin. Kısmi silme hataları temizleme işleri (cleanup jobs) için görünür kalmalıdır.

Dışa aktarılan tüm türler için [bileşim sınırları](../../foundations/composition.md),
[paylaşılan erişim politikası](../../auth/access-policy.md) ve
[API dizini](../../reference/api-index.mdx) belgelerine bakın.
