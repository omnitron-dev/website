---
id: "tr/omnitron/migrations"
slug: "/tr/docs/omnitron/migrations"
title: "Veritabanı migrasyonları"
description: "Paylaşılan Omnitron API ve CLI üzerinden veritabanı migrasyonlarını tanımlayın, inceleyin ve çalıştırın."
locale: "tr"
canonicalId: "omnitron/migrations"
canonicalSha256: "13cea7bfdb82a90d"
---

# Veritabanı migrasyonları {#database-migrations}

Migrasyon tanımları, çalıştırma ve inceleme işlemleri için `@omnitron-dev/omnitron/migration` modülünü kullanın. `omnitron migrate` komutu da aynı API'yi kullanır. Uygulamaların ayrı bir Kysera bağımlılığına veya ikinci bir migrasyon CLI aracına ihtiyacı yoktur.

## Tek bir yapılandırma ile başlayın {#start-with-one-configuration}

Omnitron'u ve uygulamanızın kullandığı sürücüyü kurun. Bu PostgreSQL örneği, dar bir bağdaştırıcı üzerinden bir havuz ödünç alır; Titan DI'ı başlatmaz veya daemon'ı ayağa kaldırmaz.

```typescript title="omnitron.migrations.ts"
import { Pool } from 'pg';
import {
  defineMigrationConfig, defineSqlMigration, createPostgresMigrationDatabase,
} from '@omnitron-dev/omnitron/migration';
import { describeError } from '@omnitron-dev/omnitron/diagnostics';

export default defineMigrationConfig({
  name: 'application',
  migrations: [
    defineSqlMigration('001_widgets',
      'CREATE TABLE widgets (id integer PRIMARY KEY, label text NOT NULL)',
      'DROP TABLE widgets'),
  ],
  async connect() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1,
      connectionTimeoutMillis: 5_000 });
    pool.on('error', error => console.error(describeError(error)));
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

```bash
omnitron migrate status
omnitron migrate up --dry-run
omnitron migrate up
omnitron --json migrate verify
omnitron migrate down --steps 1
```

`--config path/to/config.ts` başka bir yapılandırma seçer. Varsayılan komut `status`'tır; inceleme işlemleri hiçbir zaman migrasyonları uygulamaz. `--daemon`, açıkça daemon'ın kayıt defterini ve veritabanını seçer. `--config` ile birlikte kullanılamaz. `--to NAME` kapsayıcı bir ön ek uygular; `--steps N` yalnızca `down` için geçerlidir. Geçersiz veya çakışan argümanlar veritabanını açmadan önce hata verir.

`verify`, değiştirilmiş tanımlar, eksik dosyalar **veya bilinmeyen sağlama toplamları** için 2 çıkış koduyla sonlanır. Başarılı bir işlem 0 ile sonlanır; diğer hatalar sıfırdan farklı bir çıkış kodu kullanır ve hatanın nedenini ile kurtarma yönergelerini içerir. JSON çıktısı normal Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` sözleşmesini kullanır.

Doğrudan CLI üzerinden yapılan migrasyon yazma işlemleri bağımsız yaşam döngüsü yetkisi gerektirir. Kayıtlı bir denetleyicide, daemon şema değişiklikleri için [arka uç şema planını](./cli.md#backend-replacement) kullanın. Paket migrasyon betikleri sağlayan bağımsız bir ekosistemde `omnitron infra migrate --dry-run`, çözümlenen paketleri bağımlılık sırasına göre listeler.

## Garantiler ve sınırlar {#guarantees-and-limits}

| Mekanizma | Davranış |
| --- | --- |
| Çalıştırma | CLI ve Titan uyumluluk API'leri dahil tek motorun sahibi Kysera'dır |
| PostgreSQL kilitleme | Sabitlenmiş tek bir bağlantı advisory lock'ı tutar ve migrasyonları çalıştırır; tek bağlantılı bir havuz çalışır |
| Varsayılan atomiklik | Her migrasyon gövdesi, geçmiş satırı ve sağlama toplamı birlikte commit edilir |
| Toplu işlem atomikliği | `transactionMode: 'batch'` tüm işlemi birlikte commit eder; transaction desteğini ve hatalarda durmayı gerektirir |
| İnceleme | `status`, `inspect` ve deneme çalıştırmaları tablo oluşturmaz veya geçmişi devralmaz |
| Bütünlük | SQL tanımlarının içerik özetleri vardır; keyfi geri çağrılar kararlı bir `checksum` sağlamalıdır |
| Geri alma | Eksik tanımlar veya eksik `down` işleyicileri, herhangi bir geri alma işlemi başlamadan önce tüm planı reddeder |
| Yeniden deneme | Belirsiz bir bağlantı hatasından sonra körü körüne yeniden deneme yapılmaz; önce kalıcı geçmişi inceleyin |
| Temizleme | Komutlar sahip oldukları bağlantıları kapatır ve hem işlem hem de temizleme hatalarını korur |

Yeni daemon PostgreSQL ve yerel SQLite migrasyon çalıştırmaları sağlama toplamlarını aynı motor üzerinden kaydeder. Daha eski prosedürel daemon tanımları, CI'da değişmez kaynak dosyalarına karşı doğrulanan bildirilmiş SHA-256 kaynak özetleri taşır; derleme ve kurulum yolları bunları değiştirmez. Yeni SQL tanımları, özetlerini doğrudan SQL'den türetmek için `defineSqlMigration` kullanır.

Yeni bir veritabanı `omnitron --json migrate up --daemon` ve ardından `omnitron --json migrate verify --daemon` komutlarından geçmelidir. Sağlama toplamı olmayan daha eski günlük satırları `unverified` olarak kalır: ne inceleme ne de başka bir `up` komutu geçmişe dönük bütünlük uydurur veya kayıtlı çalıştırma zamanlarını değiştirir. Bir sağlama toplamı bildirimi eklemek mevcut migrasyon gövdelerini ve geçmişini yeniden yazmaz. Bu bildirimlere sahip bir daemon'ı güncellemek, [denetlenen meta veri geçişini](./backend-handoff.md#checksum-metadata-on-existing-migrations) destekleyen bir guardian gerektirir. Aday CLI, yaşam döngüsü durumunu değiştirmeden önce daha eski bir guardian'ı raporlar; bu işlem bir şema migrasyonu uygulamaktan veya geçmiş özetleri devralmaktan ayrıdır.

PostgreSQL ve SQLite, transaction tabanlı şema değişikliklerini destekler. MySQL DDL örtük olarak commit edebildiğinden toplu işlem modu MySQL'i reddeder. SQLite süreçler arası bir advisory lock'a sahip değildir: eşzamanlı yazıcılar meşgul hatasıyla başarısız olabilir. Dağıtımları sıraya koyun ve bu hatayı açıkça ele alın. Bir sürücü havuzunun sahibi olan bir süreç, reddedilen sorgu promise'larının yanı sıra asenkron hata olaylarını da izlemelidir.

Toplu işlem modu, çağıranın sahip olduğu bir transaction'ı değil, kök veritabanı tutamacını alır. Eklenti tamamlama kancaları toplu işlem commit edildikten sonra çalışır. `MigrationHookError.applied`, gözlemcisi başarısız olsa bile veritabanı değişikliğinin commit edildiği anlamına gelir: bir gözlemciyi onarmak için migrasyon gövdesini yeniden çalıştırmayın.

## Mevcut bir uygulamayı uyarlama {#adopt-an-existing-application}

Dağıtılmış günlüğü, sürüm adlarını, sağlama toplamı kodlamasını ve kilit kimliğini koruyun. İkinci bir günlük oluşturmayın veya tabloların varlığından çalıştırılmış olduğu çıkarımını yapmayın.

```typescript
import { createMigrationRunner, createMigrationHistory } from '@omnitron-dev/omnitron/migration';

const runner = createMigrationRunner(db, migrations, {
  advisoryLockKey: 'application.schema',
  history: createMigrationHistory({
    tableName: 'schema_migrations', keyColumn: 'version', keyType: 'integer',
    executedAtColumn: 'applied_at', checksumTable: 'schema_migration_checksums',
  }),
});
```

Metin tabanlı kilit kimlikleri, daha önce `pg_advisory_xact_lock(hashtext(...))` kullanan uygulamalarla uyumlu olan PostgreSQL `hashtext` işlevini kullanır. Kademeli dağıtım sırasında kimliği değiştirmeyin. Yeni uygulamalar satır içi bir sağlama toplamı ve monotonik bir `execution_order` kullanır; mevcut günlükler kendi gerçek düzenlerini açıkça seçmelidir. Bağdaştırıcı, mevcut olmayan bir sıralama sütunu talebini reddeder. PostgreSQL geçmiş araması bağlantının `search_path` değerini izler; açıkça belirtilen bir `schema` günlüğü o şemaya sabitler. Yapılandırılmış bir sağlama toplamı yan tablosu yalnızca yazma işlemlerinde oluşturulur; inceleme hiçbir zaman oluşturmaz. Özel `MigrationHistory` yöntemleri, çalıştırmayı, transaction'ları veya kilitlemeyi yeniden uygulamaya gerek kalmadan mevcut depolama kısıtlamalarını destekler.

Sağlama toplamı olmayan bir geçmiş satırı **doğrulanmamıştır**; kaynağın değişmediğinin kanıtı değildir. Uygulanan yapıtları inceledikten sonra çalıştırıcının açık `adoptChecksums()` veya `baseline(names)` API'lerini kullanın. Her ikisi de migrasyon kilidini alır; hiçbiri mevcut bir özeti üzerine yazmaz. Bir baseline, migrasyon gövdesini çalıştırmadan yürütmeyi kaydeder; bu nedenle şemanın zaten eşleştiğine dair kanıt gerektirir.

`createHardenedRunner` ve `runMigrationCli`, mevcut dağıtımlar için önceki Titan günlüğünü, kilidini ve fonksiyon-kaynağı sağlama toplamı biçimini korur. İlk kullanımda güven ve geri alma sapması davranışları uyumluluk politikaları olarak kalır; yeni uygulamalar `createMigrationRunner` kullanmalıdır. Eski hata kurucuları `LegacyMigrationLockError` ve `LegacyMigrationChecksumError` olarak dışa aktarılır.

## Yığın sahipli migrasyonlar {#stack-owned-migrations}

Bir veritabanı bağımlılığı şema değişikliklerine yetki vermez. Uygulama takma adıyla tek bir migrasyon sahibi bildirin; veritabanı adı ve paket dizini farklı olabilir:

```typescript
apps: [{ name: 'api-service', cwd: 'apps/api', bootstrap: 'src/bootstrap.ts' }],
infrastructure: {
  services: {
    postgres: {
      preset: 'postgres',
      config: {
        databases: {
          api: {
            migrate: [
              {
                app: 'api-service',
                config: 'src/database/portal.migrations.ts',
                releaseConfig: 'dist/database/portal.migrations.js',
              },
              {
                app: 'api-service',
                config: 'src/database/market.migrations.ts',
                releaseConfig: 'dist/database/market.migrations.js',
              },
            ],
          },
        },
      },
    },
  },
}
```

Tek bir bağlama, dizi yerine bir nesne olabilir. `MigrationBinding` türü `@omnitron-dev/omnitron` üzerinden dışa aktarılır. Her modül, yukarıda gösterilen mevcut `defineMigrationConfig` fonksiyonunu dışa aktarır. Geçmiş bağdaştırıcısı, sağlama toplamı kodlaması ve kilidi bağımsız kalır; dizi, birleştirilmiş bir günlüğü değil çalıştırma sırasını belirtir.

`config`, uygulamanın bildirilen `cwd` dizinine görelidir. Olağan paket derlemesi, derlenmiş çıktısı içinde `releaseConfig` üretmelidir. Seçilen yerel sürümler ve uzak dağıtımlar, doğrulanan yapıtın tam olarak o üyesini kullanır. Eksik, değiştirilmiş veya dışarı taşan üyeler çalıştırmayı reddeder; içe aktarılan bir takma ad, üreticisinin paketini korur. Bir kaynak kod deposuna veya başka bir migrasyon aracına geri dönüş yoktur.

Aynı normalleştirilmiş plan; yerel başlatmayı, uzak dağıtımı ve tanılamayı yönetir. Kaynak tahsisinden önce yerel yığın; sahipliği, yolları ve çözümlenen bağlantı hedeflerini doğrular. İlk migrasyon bağlantısından önce her yapılandırma yalıtılmış bir alt süreçte içe aktarılır ve tanımları çözümlenir. Tanım fabrikaları yalnızca tanımları yüklemelidir; bağlantı oluşturmanın sahibi `connect()` işlevidir. Ardından çalıştırma, uygulamanın kendi SDK'sındaki `executeMigrationOperation` işlevini kullanır. SQL ve bağlantı geri çağrıları çalışma zamanında yine de başarısız olabilir; ön kontrol, bir migrasyonun başarılı olacağının kanıtı değildir.

Bir yapılandırma, TLS ve oturum seçenekleri dahil olmak üzere tam çözümlenmiş `DATABASE_URL` değerini alır. Veritabanı yolu bildirilen veritabanıyla eşleşmelidir. Sorgu seçenekleri URL'nin ana bilgisayarını, bağlantı noktasını, veritabanını veya kimlik bilgilerini değiştiremez. Aynı çözümlenmiş hedefin çakışan sahipleri planı reddeder. Yönetilen kasa çözümlemesi, yığının mevcut ortam sözleşmesinin bir parçası olmaya devam eder; gizli bilgiler asla komut argümanı olarak taşınmaz.

Migrasyon hazırlığı, migrasyon sahiplerini seçmeden önce `settings.appEnv` ayarını yığındaki her uygulamaya göre doğrular. Migrasyon yapmayan uygulamaların kendi ortam geçersiz kılmaları olabilir; bilinmeyen bir uygulama adı yine de planı reddeder. Seçilen her migratör, diğer yığın üyelerinin ortamı yerine, yönetilen gizli bilgiler dahil yalnızca kendi çözümlenmiş uygulama ortamını alır.

İstenen tüm programlar, herhangi biri çalıştırılmadan önce hazırlanır. Başarısız bir migrasyon aday uygulamanın etkinleştirilmesini engeller ve kesintiye uğramış bir migrasyon asla otomatik olarak yeniden denenmez. Daha önce commit edilmiş kayıt defterleri commit edilmiş olarak kalır: kayıt defterleri veya veritabanları arasında küresel bir transaction yoktur. Nasıl devam edeceğinize karar vermeden önce uyumlu şema değişikliklerini, yedeklemeleri ve `status`/`verify` komutlarını kullanın.

Uzak yığınlardaki açık migrasyon sahipleri, tüketicilerden önce işlenen, belirsizliğe yer bırakmayan tek bir düğümde yer almalıdır. Farklı düğümlere yayılmış birden fazla sahip kaynak tahsisinden önce reddedilir: mevcut dağıtım yolunun küresel bir migrasyon bariyeri yoktur. Çoğaltılmış bir uygulama sessizce rastgele bir migrasyon sahibine indirgenmez.

### Mevcut betikler {#existing-scripts}

`migrate: true`, geleneksel `src/database/migrate.ts` → `dist/database/migrate.js` programını, uygulama takma adı olarak veritabanı adıyla korur. Bu uyumluluk yazımında, belirtilmeyen veya kök olan `cwd` değeri `apps/<database>` olarak kalır; bildirilen başka bir `cwd` öncelik kazanır. Betik, `DATABASE_URL` ve orijinal üreticinin uygulama ön ekli bağlantı alanlarını alır. Bu eski sözleşme URL sorgu seçeneklerini koruyamaz ve TLS veya yönlendirme ayarlarını düşürmek yerine bunları reddeder. Çalıştırmayı hiçbir zaman kontrol etmemiş olan `migrationDir`, açık bir bağlama bildirilmesi çözüm önerisiyle reddedilir.

Eksik veya false olarak belirtilen katılım, migrasyon yapılmayacağı anlamına gelir. Uzak düğümler artık `DATABASE_URL` değerinden veya geleneksel bir betiğin varlığından izin çıkarımı yapmaz. Eski boole bağlamalar her düğümün yerel veritabanını tanımlar; paylaşılan bir veritabanı için açık bir sahip kullanın. Sahip olmayan düğüm tahsisleri hiçbir zaman denetleyicisinin hizmetlerini tahsis etmez veya migrasyonunu çalıştırmaz.

### Önizleme ve tanılama {#preview-and-diagnosis}

Kayıtlı bir yığın için migrasyonlar daemon'ın `OmnitronProject` inceleme ve çalıştırma sözleşmesi (`reviewStackMigrations`, `migrateStack`, `getStackMigration`) üzerinden çalışır:

```bash
# 1. Inspect resolved owners, migration bindings and review digest without DB writes:
omnitron --json infra migrate --stack sample/dev --dry-run

# 2. Stop applications while keeping database infrastructure online:
omnitron --json stack stop sample dev --keep-infrastructure --dry-run
omnitron --json stack stop sample dev --keep-infrastructure --review <stop-digest>

# 3. Execute that exact reviewed plan with a fresh operation UUID:
omnitron --json infra migrate --stack sample/dev \
  --review <migration-digest> \
  --request-id <operation-uuid>

# 4. Inspect an existing operation receipt without executing or releasing it:
omnitron --json infra migrate --stack sample/dev --status <operation-uuid>

# 5. Review and execute prepared local release migrations with a per-program ledger:
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json --dry-run
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json \
  --review <migration-digest> --request-id <operation-uuid>
```

`--release <id> --ledger <file>` (migrasyon programı başına en fazla 512 KiB boyutunda sıralı JSON dizisi) eklemek işlemi `OmnitronProject.reviewReleaseMigrations` ve `migrateRelease` üzerinden yönlendirir; her program defterini korunan PostgreSQL bağlamalarına göre doğrular, en fazla bir salt okunur ağ geçidi bağlama değişikliğini (`gatewayTransition`, `activationAuthorized: false`) inceler, etkin kaynak çakışmalarını uygulama kapatılmadan *önce* raporlar (ve çalıştırmadan hemen önce yeniden kontrol eder) ve incelenmiş bilinmeyen döküm atlamasını yalnızca kanıtlanabilir şekilde emekliye ayrılmış bir PostgreSQL kapsayıcısında (`retiredBackup`) kabul eder.

`--dry-run`, `--status` veya hem `--review <sha256>` hem de `--request-id <uuid>` olmadan tek başına verilen bir `omnitron infra migrate --stack <project>/<stack>` komutu, herhangi bir veritabanı bağlantısı açılmadan önce reddedilir. Mevcut bir `--request-id` değerinin yeniden kullanılması asla bir migrasyonu tekrar oynatmaz; bunun yerine durumunu `--status <uuid>` ile inceleyin. İsteğe bağlı `[app]`, incelemeyi veya çalıştırmayı tek bir uygulama takma adına daraltır. Alındının `state` değeri `succeeded` olmadığında `--status` sıfırdan farklı bir çıkış koduyla sonlanır.

`--stack` olmadan, kayıtlı bir yığın migrasyon politikasına sahip olmayan bağımsız bir ekosistemde `omnitron infra migrate [app] [--dry-run]`, `migrate` betiği içeren çalışma alanı paketlerini çözümler ve bağımlılık sırasına göre her paket için `pnpm run migrate` komutunu bir kez çalıştırır. Açık bir `migrate: false` politikası hiçbir zaman çalışma alanı betiklerine düşmez.

Console ve CLI yığın tanılaması, yapılandırmaları çalıştırmadan veya veritabanı bağlantısı açmadan sahipleri ve program kullanılabilirliğini gösterir. Veritabanı erişimi, şema uyumluluğu ve migrasyon tamamlama ayrı kanıtlar olarak kalır. Çalışma zamanı çalışanları, başlangıçta DDL uygulamak yerine gerekli şemalarını salt okunur çalıştırıcı API'si üzerinden incelemelidir.

## İlk yazma işleminden önce dönüş sürümünü kontrol etme {#post-write-recovery}

Yeni bir sürümün bir sütun ekleyip bu sütuna veri yazmaya başladığını varsayalım. Önceden çalışan uygulama artık saklanan satırları anlamayabilir. Bir prova planlamadan önce yayımlanmış üç sürümü inceleyin.

| Rol | Soru |
| --- | --- |
| `incumbent` | Şu anda trafiğe hangi sürüm hizmet veriyor? |
| `candidate` | Önerilen sürüm hangi migrasyon dosyalarını ekliyor? |
| `recovery` | Yazma işlemleri başladıktan sonra bu geçmişi hangi dönüş sürümü koruyabilir? |

Sunucu tarafı giriş noktası `@omnitron-dev/omnitron/recovery-review`, yerel Git kaynaklarını, manifestleri ve arşivleri okur. Bu yardımcı, QA ortamında incelenecek migrasyon yollarını döndürür.

```typescript
import {
  reviewPostWriteRecovery,
  type RecoveryReviewRequest,
} from '@omnitron-dev/omnitron/recovery-review';

export async function migrationsToRehearse(input: RecoveryReviewRequest) {
  const review = await reviewPostWriteRecovery(input);
  return review.addedMigrations;
}
```

`registeredRoot` değerini mutlak fiziksel yapılandırma dizini olarak, `apps` değerini ise statik yükler (static payloads) dahil tüm yapıt takma adlarının (artifact aliases) tam listesi olarak sağlayın. Her rolün kendi `release`, `manifestSha256`, `storeRoot` ve `sourceRoot` değerlerine ihtiyacı vardır. Yayımlanmış manifest baytlarını ve kayıtlı projeyle aynı yapılandırma ön ekine sahip temiz bir kaynak kod checkout'unu kullanın.

Bir uyuşmazlık; kaydedilmemiş dosyaları, eksik kaynakları veya değişmiş sağlama toplamlarını (checksum) ortaya çıkarabilir. Orijinal envanterleri saklayın ve etkilenen rolü inceleyin. `reviewHistoricalMigrationScope`, desteklenen bir paketleyici (packer) için tarihsel üretici sınırını açıklayabilir; ancak dağıtım izni vermez.

Aynı `@omnitron-dev/omnitron/recovery-review` giriş noktası, çevrimdışı kalifikasyon sırasında kullanılan işleyici kurtarma (handler-recovery) ve transkript doğrulama yardımcılarını da dışa aktarır:

- `prepareHandlerRecovery(request)` ve `stageHandlerRecoveryInputs(request, staging)` üç rol genelinde işleyici değişikliği girdilerini doğrular ve hazırlar (stage).
- `reviewHandlerRecovery(request, proof)` hazırlanan kurtarma planını yakalanan yeniden oynatma kanıtına (`HandlerReplayEvidence`) göre denetler.
- `reviewEsbuildInputs(request)` sürüm yapıtları genelinde sabitlenmiş esbuild profil girdilerini (`EsbuildProfile`, `EsbuildPins`) doğrular.
- `verifyRecoveryTranscript(input)` kaydedilmiş bir kurtarma transkriptini beklenen kalifikasyon sonuçlarına (`RecoveryQualificationExpected`) göre doğrular.

Başarılı bir kaynak kodu incelemesi yine de veri uyumluluğu sorusunu açıkta bırakır. İzole QA ortamında kurtarma kalifikasyonu Pipeline'ını çalıştırın, yeni yazma işlemlerini test edin ve dönüş sürümünü bu satırlara karşı kontrol edin. Başarılı çalıştırma kimliğini (run ID) ve yoklama commit'ini (probe commit) saklayın. Bkz. [sürüm kanıtı gereksinimleri](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/README.md#check-three-issued-releases-offline).

## İncelenmiş eklemeli PostgreSQL migrasyonları ve veri sahibi {#reviewed-additive-postgres-migrations}

Sıradan `preserve` ve `seamless` dağıtım kontrolleri, migrasyon geçmişine yapılan eklemeleri reddeder. Değişmez aktif sürüm **A** (mevcut/incumbent), hazırlanmış aday **B** ve ayrı bir hazırlanmış dönüş sürümü **C** (B'nin migrasyon geçmişini ve statik dosyalarını paylaşırken B tarafından yazılan veriye hizmet verebilen) genelinde incelenmiş bir eklemeli PostgreSQL migrasyonu uygulamak için alıcı üzerinde bağımsız olarak kurulmuş bir PostgreSQL veri sahibiyle (data owner) birlikte `pnpm exec xec migrate-release` komutunu kullanın.

### Ön koşullar {#reviewed-additive-prerequisites}

- Tüm yazıcılar (writers) üzerinde harici kontrole sahip ayrı uygulama ve migrasyon veritabanı oturum açma bilgileri.
- Denetleyici (controller) üzerinde doğrulanmış bir geri yükleme noktası ve denetim (audit) depolaması.
- İncelenmiş bir Pipeline tanımı tarafından üretilmiş ve kayıt (enrollment) öncesinde kontrol edilmiş izole tam ve kesintili QA prova kanıtları (yeniden oynatma dahil).
- Mevcut dağıtımlar, açıkça kaydedilene (enrolled) kadar geçerli migrasyon politikalarını korur; CLI bir ana bilgisayar (host) üzerinde veri sahibi kaydedemez.

### Operatör iş akışı {#reviewed-additive-workflow}

1. **Aynı SDK'lı bir dönüş sürümü hazırlayın (gerektiğinde):** incelenmiş TypeScript işleyici değişikliklerini B commit'ine karşı özel bir Git referansına (`refs/omnitron/recovery/handlers-<review>`) hazırlamak için `pnpm exec xec recovery-handlers --dry-run` (ardından `--review <digest>`) komutunu kullanın, `xec recovery-export` ile dışa aktarın ve `xec recovery-issue` ile yayımlayın. Mevcut tarihsel migrasyon programlarını `@omnitron-dev/omnitron/recovery-review` içindeki `reviewRegistryCliRelease` ile bağımsız olarak doğrulayın.
2. **Sürüm kümesini kalifiye edin:** `pnpm exec xec migrate-release plan` A, B ve C sürümleri ile protocol-3 yoklama commit'i için manuel bir Pipeline tanımı yazar (işleyici farkı/delta kullanırken `plan`, `enrollment`, `review` ve `apply` adımlarının tamamında `--approval` ve `--approval-sha256` bayraklarını tutarlı bir şekilde ekleyin).
3. **Kayıt girdilerini dışa aktarın ve karşılaştırın:** QA Pipeline'ı başarılı olduktan sonra `pnpm exec xec migrate-release enrollment`, ana bilgisayarın veri sahibini bağlamadan önce kalifikasyon özetini (digest) ve sahip parmak izini (`deploymentAuthorized: false`) dışa aktarır.
4. **İnceleyin ve uygulayın:** `pnpm exec xec migrate-release review` komutunu çalıştırın, döndürülen `digest` değerini inceleyin, ardından `--review <digest>` ve yeni, küçük harfli bir `--operation-id <uuid>` ile `pnpm exec xec migrate-release apply` komutunu yürütün.

| Sonuç | Anlamı |
| --- | --- |
| `accepted` | Aday B doğrulamayı ve kararlı hazırlık durumunu (`3` ardışık sağlıklı pencere) geçti. |
| `returned` | Mevcut sürüm A orijinal doğrulanmış şema üzerinde devam etti veya dönüş sürümü C ilerletilmiş şema üzerinde doğrulamayı geçti. |
| `cancelled` | Başlangıç yazıcı bariyeri (writer fence) değişiklik olmadığı kanıtıyla reddedildi. |
| `held` | Kanıtlanmış bir sonraki eylem yok; rezervasyonu koruyun ve `xec migrate-release status --operation-id <uuid>` üzerinden inceleyin. |

### Veri sahibi API'si — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review`, kayıtlı alıcılar tarafından kullanılan ana bilgisayar tarafındaki PostgreSQL veri sahibi ilkellerini (`$OMNITRON_HOME/migration-owner/owner.sock` altındaki özel `0600` Unix soketi üzerinden `OmnitronPreservedDataOwner`) dışa aktarır:

| Dışa Aktarım | Sorumluluk |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Onaylanmış bir `MigrationContext` (`qualification`, `layout`), işlem UUID'si, `MigrationDataHost` ve `PostgresMigrationStore`'u yerel kimliği doğrulanmış Netron sahip soketine bağlar |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Veritabanları genelinde PostgreSQL yazıcı rollerini sınırlar (fence) ve bariyer durumunu okur |
| `PostgresMigrationStore` / `observePostgresMigration` | Kalıcı komut makbuzlarını (receipts) saklar, aylık bölümleri (partitions) doğrular ve fiziksel şema/geçmiş durumunu gözlemler |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | İncelenmiş korunmuş-migrasyon geçişlerini yürütür ve kanonik SHA-256 inceleme özetlerini hesaplar |
| `reviewRegistryCliRelease` | Kayıt defteri (registry) tarafından yayımlanmış tarihsel migrasyon programlarını kaynak, SDK ve lockfile sabitlemelerine (`RegistryCliReleaseRequest`) göre doğrular |

Hata modları, mutabakat kuralları ve kurtarma sınırları için [kurulu veri sahibi sözleşmesine](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/PRESERVED-MIGRATIONS.md) bakın.

## Programatik kullanım ve sorumluluk sınırları {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)`, CLI'nin yeniden kullanılabilir işlem katmanıdır. Bağlantı temizliğinden sorumludur ve bütünlük bilgisini döndürür. Doğrudan çalıştırıcılar (direct runners) `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` ve `adoptChecksums` yöntemlerini sunar. `createMigrationRunnerWithPlugins`, yürütme motorunu değiştirmeden yaşam döngüsü kancaları (lifecycle hooks) ekler. Çalıştırıcının mevcut bağlantısı üzerinde parametreli SQL için `migrationSqlClient(db)` kullanın. `loadMigrationFiles(directory)`, Node dosya yükleyicisini uyumluluk CLI'ı ile paylaşır ve açıkça dışa aktarılan sağlama toplamlarını korur. `migrationLockKey(databaseName)`, başlangıç kancaları için bu CLI'ın tarihsel kilit kimliğini yeniden üretir; tüm giriş noktalarında aynı kimliği koruyun.

Kysera bağımsız olarak kurulabilir kalır ve kalıcılık mekanizmalarının sahibidir. Titan; DI, bağlantı yaşam döngüsü ve ortam işlem (ambient transaction) bağlamını ekler. Omnitron; operasyonel varsayılanları, komutları ve tanılamayı (diagnostics) ekler. Uygulamalar şema değişikliklerinden ve alana özgü veri dönüşümlerinden sorumludur. Console, RPC sonuçlarını tüketir; bir migrasyon motoruna sahip değildir ve hiçbir zaman veritabanı kimlik bilgilerine sahip olmaz.

Kurtarma ve bildirim iletimi için [Operasyonel tanılama](diagnostics.md) bölümüne bakın.
