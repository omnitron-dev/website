---
id: "tr/omnitron/migrations"
slug: "/tr/docs/omnitron/migrations"
title: "Veritabanı migrasyonları"
description: "Paylaşılan Omnitron API ve CLI üzerinden veritabanı migrasyonlarını tanımlayın, inceleyin ve çalıştırın."
locale: "tr"
canonicalId: "omnitron/migrations"
canonicalSha256: "2151783160b26999"
---

# Veritabanı migrasyonları {#database-migrations}

Migrasyon tanımları, çalıştırma ve inceleme işlemleri için `@omnitron-dev/omnitron/migration` kullanın. `omnitron migrate` de aynı API'yi kullanır. Uygulamaların ayrı bir Kysera bağımlılığına veya ikinci bir migrasyon CLI'ına ihtiyacı yoktur.

## Tek bir yapılandırmayla başlayın {#start-with-one-configuration}

Omnitron'u ve uygulamanızın kullandığı sürücüyü kurun. Bu PostgreSQL örneği dar kapsamlı bir bağdaştırıcı üzerinden havuz ödünç alır; Titan DI'ı başlatmaz veya daemon'ı ayağa kaldırmaz.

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

`--config path/to/config.ts` başka bir yapılandırma seçer. Varsayılan komut `status` komutudur; inceleme hiçbir zaman migrasyonları uygulamaz. `--daemon` açıkça daemon'ın kayıt defterini ve veritabanını seçer; `--config` ile birlikte kullanılamaz. `--to NAME` kapsayıcı bir önek uygular; `--steps N` yalnızca `down` için geçerlidir. Geçersiz veya çakışan argümanlar bir veritabanı açılmadan önce başarısız olur.

`verify` değişen tanımlar, eksik dosyalar **veya bilinmeyen sağlama toplamları** için 2 çıkış koduyla sonlanır. Başarılı bir işlem 0 ile sonlanır; diğer hatalar sıfır olmayan bir çıkış kodu kullanır ve nedeni ile kurtarma yönergelerini içerir. JSON çıktısı standart Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` sözleşmesini kullanır.

Doğrudan CLI migrasyon yazma işlemleri tek başına yaşam döngüsü yetkisi gerektirir. Kayıtlı bir denetleyicide, daemon şema değişiklikleri için [arka uç şema planını](./cli.md#backend-replacement) kullanın. Paket migrasyon betikleri sağlayan tek başına bir ekosistemde, `omnitron infra migrate --dry-run` çözümlenen paketleri bağımlılık sırasına göre listeler.

## Garantiler ve sınırlar {#guarantees-and-limits}

| Mekanizma | Davranış |
| --- | --- |
| Çalıştırma | CLI ve Titan uyumluluk API'leri dahil tek motor Kysera'ya aittir |
| PostgreSQL kilitleme | Sabitlenmiş tek bir bağlantı danışma kilidini (advisory lock) tutar ve migrasyonları çalıştırır; tek bağlantılı bir havuz yeterlidir |
| Varsayılan atomiklik | Her migrasyon gövdesi, geçmiş satırı ve sağlama toplamı birlikte commit edilir |
| Toplu atomiklik | `transactionMode: 'batch'` tüm işlemi birlikte commit eder; işlem (transaction) desteği ve hatalarda durma gerektirir |
| İnceleme | `status`, `inspect` ve prova çalıştırmaları (dry run) tablo oluşturmaz veya geçmişi devralmaz |
| Bütünlük | SQL tanımları içerik özetlerine sahiptir; serbest geri çağrımlar kararlı bir `checksum` sağlamalıdır |
| Geri alma | Eksik tanımlar veya eksik `down` işleyicileri, herhangi bir geri alma yapılmadan önce tüm planı reddeder |
| Yeniden deneme | Belirsiz bir bağlantı hatasından sonra körü körüne yeniden deneme yapılmaz; önce kalıcı geçmişi inceleyin |
| Temizlik | Komutlar sahip oldukları bağlantıları kapatır ve hem işlem hem de temizlik hatalarını korur |

Yeni daemon PostgreSQL ve yerel SQLite migrasyon çalıştırmaları, aynı motor üzerinden sağlama toplamlarını kaydeder. Daha eski prosedürel daemon tanımları, CI'da değişmez kaynak dosyalarına karşı doğrulanan bildirilmiş SHA-256 kaynak özetleri taşır; derleme (transpilation) ve kurulum yolları bunları değiştirmez. Yeni SQL tanımları, özetlerini doğrudan SQL'den türetmek için `defineSqlMigration` kullanır.

Yeni bir veritabanı önce `omnitron --json migrate up --daemon`, ardından `omnitron --json migrate verify --daemon` komutlarından geçmelidir. Sağlama toplamı olmayan eski günlük (journal) satırları `unverified` olarak kalır: ne inceleme ne de başka bir `up` komutu geçmiş bütünlüğü uydurur veya kayıtlı çalıştırma zamanlarını değiştirir. Bir sağlama toplamı bildirimi eklemek mevcut migrasyon gövdelerini ve geçmişi yeniden yazmaz. Bir daemon'ı bu bildirimlerle güncellemek, [denetimli üstveri geçişini](./backend-handoff.md#checksum-metadata-on-existing-migrations) destekleyen bir guardian gerektirir. Aday CLI, yaşam döngüsü durumunu değiştirmeden önce eski bir guardian'ı raporlar; bu durum şema migrasyonu uygulamaktan veya geçmiş özetleri devralmaktan ayrıdır.

PostgreSQL ve SQLite işlemsel şema değişikliklerini destekler. MySQL DDL örtük olarak commit edebileceği için toplu (batch) mod MySQL'i reddeder. SQLite süreçler arası danışma kilidine sahip değildir: eşzamanlı yazıcılar meşgul (busy) hatasıyla başarısız olabilir. Dağıtımları sıraya koyun ve bu hatayı açıkça ele alın. Bir sürücü havuzunun sahibi olan süreç, reddedilen sorgu promise'lerinin yanı sıra asenkron hata olaylarını da izlemelidir.

Toplu mod, çağıranın sahip olduğu bir işlemi değil, bir kök veritabanı tanıtıcısını alır. Eklenti tamamlama kancaları, toplu işlem commit edildikten sonra çalışır. `MigrationHookError.applied`, gözlemcisi başarısız olsa bile veritabanı değişikliğinin commit edildiği anlamına gelir: bir gözlemciyi onarmak için migrasyon gövdesini yeniden çalıştırmayın.

## Mevcut bir uygulamayı uyarlayın {#adopt-an-existing-application}

Dağıtılmış günlüğü, sürüm adlarını, sağlama toplamı kodlamasını ve kilit kimliğini koruyun. İkinci bir günlük oluşturmayın veya mevcut tablolardan çalıştırma çıkarımı yapmayın.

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

Metin kilit kimlikleri, daha önce `pg_advisory_xact_lock(hashtext(...))` kullanan uygulamalarla uyumlu şekilde PostgreSQL `hashtext` kullanır. Kademeli dağıtım (rolling deployment) sırasında kimliği değiştirmeyin. Yeni uygulamalar satır içi sağlama toplamı ve monotonik bir `execution_order` kullanır; mevcut günlükler kendi gerçek düzenlerini açıkça seçmelidir. Bağdaştırıcı, var olmayan bir sıralama sütunu isteğini reddeder. PostgreSQL geçmiş araması bağlantının `search_path` değerini izler; açık bir `schema`, günlüğü o şemaya sabitler. Yapılandırılmış bir sağlama toplamı yan tablosu (sidecar) yalnızca yazma işlemlerinde oluşturulur; inceleme bunu hiçbir zaman oluşturmaz. Özel `MigrationHistory` yöntemleri, çalıştırma, işlem veya kilitleme mekanizmalarını yeniden uygulamaya gerek kalmadan mevcut depolama kısıtlamalarını destekler.

Sağlama toplamı olmayan bir geçmiş satırı **doğrulanmamış** kabul edilir; kaynağın değişmediğinin kanıtı değildir. Uygulanan yapıtları inceledikten sonra, yürütücünün açık `adoptChecksums()` veya `baseline(names)` API'lerini kullanın. Her ikisi de migrasyon kilidini alır; hiçbiri mevcut bir özeti üzerine yazmaz. Bir temel çizgi (baseline), migrasyon gövdesini çalıştırmadan yürütmeyi kaydeder; bu nedenle şemanın zaten eşleştiğine dair kanıt gerektirir.

`createHardenedRunner` ve `runMigrationCli`, mevcut dağıtımlar için önceki Titan günlüğünü, kilidini ve fonksiyon kaynağı sağlama toplamı biçimini korur. İlk kullanımda güven ve geri alma sapması davranışları uyumluluk ilkeleri olarak kalır; yeni uygulamalar `createMigrationRunner` kullanmalıdır. Eski hata oluşturucuları `LegacyMigrationLockError` ve `LegacyMigrationChecksumError` olarak dışa aktarılır.

## Yığın sahipli migrasyonlar {#stack-owned-migrations}

Bir veritabanı bağımlılığı şema değişikliklerine yetki vermez. Uygulama takma adına göre tek bir migrasyon sahibi bildirin; veritabanı adı ve paket dizini farklı olabilir:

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

Tek bir bağlama (binding), dizi yerine bir nesne olabilir. `MigrationBinding` türü `@omnitron-dev/omnitron` üzerinden dışa aktarılır. Her modül, yukarıda gösterilen mevcut `defineMigrationConfig` fonksiyonunu dışa aktarır. Geçmiş bağdaştırıcısı, sağlama toplamı kodlaması ve kilidi bağımsız kalır; dizi birleştirilmiş bir günlüğü değil, çalıştırma sırasını belirtir.

`config`, uygulamanın bildirilen `cwd` dizinine görelidir. Standart paket derlemesi, derlenmiş yükünün içine `releaseConfig` dosyasını üretmelidir. Seçilen yerel sürümler ve uzak dağıtımlar, doğrulanan yapıtın tam olarak o üyesini kullanır. Eksik, değişmiş veya kapsam dışına çıkan üyeler çalıştırmayı reddeder; içe aktarılan bir takma ad üreticisinin paketini korur. Kaynak kod kopyasına veya başka bir migrasyon yürütücüsüne geri dönüş (fallback) yoktur.

Aynı normalleştirilmiş plan yerel başlatmayı, uzak dağıtımı ve tanılamayı yönetir. Sağlama (provisioning) öncesinde yerel yığın sahipliği, yolları ve çözümlenen bağlantı hedeflerini doğrular. İlk migrasyon bağlantısından önce her yapılandırma içe aktarılır ve tanımları yalıtılmış bir alt süreçte çözümlenir. Tanım fabrikaları yalnızca tanımları yüklemelidir; bağlantı oluşturma sorumluluğu `connect()` yöntemine aittir. Çalıştırma aşaması daha sonra uygulamanın kendi SDK'sından `executeMigrationOperation` işlevini kullanır. SQL ve bağlantı geri çağrımları çalışma zamanında yine de başarısız olabilir; ön kontrol (preflight), bir migrasyonun başarılı olacağının kanıtı değildir.

Yapılandırma, TLS ve oturum seçenekleri dahil eksiksiz çözümlenmiş `DATABASE_URL` değerini alır. Veritabanı yolu bildirilen veritabanıyla eşleşmelidir. Sorgu seçenekleri URL'nin ana bilgisayarını, portunu, veritabanını veya kimlik bilgilerini değiştiremez. Aynı çözümlenen hedefe sahip çakışan sahipler planı reddeder. Yönetilen kasa (vault) çözümlemesi yığının mevcut ortam sözleşmesinin parçası olmaya devam eder; gizli bilgiler asla komut argümanı olarak aktarılmaz.

Migrasyon hazırlığı, migrasyon sahiplerini seçmeden önce `settings.appEnv` alanını yığındaki her uygulamaya göre doğrular. Migrasyon yapmayan uygulamaların kendi ortam geçersiz kılmaları olabilir; bilinmeyen bir uygulama adı yine de planı reddeder. Seçilen her migrasyon yürütücüsü, diğer yığın üyelerinin ortamı yerine yalnızca yönetilen gizli bilgiler dahil kendi çözümlenmiş uygulama ortamını alır.

İstenen tüm programlar herhangi biri çalıştırılmadan önce hazırlanır. Başarısız bir migrasyon aday uygulamanın etkinleştirilmesini engeller ve kesintiye uğrayan bir migrasyon asla otomatik olarak yeniden denenmez. Daha önce commit edilmiş kayıt defterleri commit edilmiş olarak kalır: kayıt defterleri veya veritabanları arasında genel bir işlem yoktur. Nasıl devam edileceğine karar vermeden önce uyumlu şema değişiklikleri, yedekler ve `status`/`verify` kullanın.

Uzak yığınlardaki açık migrasyon sahipleri, tüketicilerden önce işlenen belirsizliğe yer bırakmayan tek bir düğümde bulunmalıdır. Farklı düğümlere yayılmış birden fazla sahip, sağlama öncesinde reddedilir: mevcut dağıtım yolunda genel bir migrasyon bariyeri yoktur. Çoğaltılmış bir uygulama sessizce rastgele bir migrasyon sahibine indirgenmez.

### Mevcut betikler {#existing-scripts}

`migrate: true`, uygulama takma adı olarak veritabanı adıyla geleneksel `src/database/migrate.ts` → `dist/database/migrate.js` programını korur. Bu uyumluluk yazımı için, belirtilmeyen veya kök `cwd`, `apps/<database>` değerini korur; bildirilen başka bir `cwd` öncelik kazanır. Betik, `DATABASE_URL` değerini ve özgün üreticinin uygulama önekli bağlantı alanlarını alır. Bu eski sözleşme URL sorgu seçeneklerini koruyamaz ve TLS ya da yönlendirme ayarlarını düşürmek yerine bunları reddeder. Çalıştırmayı hiçbir zaman kontrol etmemiş olan `migrationDir`, açık bir bağlama bildirilmesi önerisiyle reddedilir.

Katılım bildiriminin olmaması veya false olarak ayarlanması migrasyon yapılmayacağı anlamına gelir. Uzak düğümler artık `DATABASE_URL` üzerinden veya geleneksel bir betiğin varlığından izin çıkarımı yapmaz. Eski boole bağlamaları her düğümün yerel veritabanını tanımlar; paylaşılan bir veritabanı için açık bir sahip kullanın. Sahip olmayan düğüm tahsisleri hiçbir zaman denetleyicilerinin hizmetlerini sağlamaz veya migrasyondan geçirmez.

### Önizleme ve tanılama {#preview-and-diagnosis}

Kayıtlı bir yığın için migrasyonlar, daemon'ın `OmnitronProject` inceleme ve çalıştırma sözleşmesi (`reviewStackMigrations`, `migrateStack`, `getStackMigration`) üzerinden çalışır:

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
```

`--dry-run`, `--status` veya hem `--review <sha256>` hem de `--request-id <uuid>` olmadan yalın bir `omnitron infra migrate --stack <project>/<stack>` çağrısı, herhangi bir veritabanı bağlantısı açılmadan önce reddedilir. Mevcut bir `--request-id` değerini yeniden kullanmak hiçbir zaman bir migrasyonu tekrar oynatmaz; bunun yerine durumunu `--status <uuid>` ile inceleyin. İsteğe bağlı `[app]`, incelemeyi veya çalıştırmayı tek bir uygulama takma adıyla sınırlar. Alındının `state` değeri `succeeded` olmadığında `--status` sıfır olmayan bir kodla sonlanır.

`--stack` olmadan, kayıtlı bir yığın migrasyon ilkesi bulunmayan tek başına bir ekosistemde `omnitron infra migrate [app] [--dry-run]`, `migrate` betiğine sahip çalışma alanı paketlerini çözümler ve bağımlılık sırasına göre paket başına bir kez `pnpm run migrate` çalıştırır. Açık bir `migrate: false` ilkesi asla çalışma alanı betiklerine düşmez.

Console ve CLI yığın tanılaması, yapılandırmaları çalıştırmadan veya veritabanı bağlantısı açmadan sahipleri ve program kullanılabilirliğini gösterir. Veritabanı erişimi, şema uyumluluğu ve migrasyon tamamlanması ayrı kanıtlar olarak kalır. Çalışma zamanı çalışanları (worker), başlangıçta DDL uygulamak yerine gereken şemayı salt okunur yürütücü API'si üzerinden incelemelidir.

## İlk yazma işleminden önce bir dönüş sürümünü kontrol edin {#post-write-recovery}

Yeni bir sürümün bir sütun eklediğini ve bu sütuna yazmaya başladığını varsayalım. Önceden çalışan uygulama artık saklanan satırları anlamayabilir. Bir prova planlamadan önce yayımlanmış üç sürümü gözden geçirin.

| Rol | Soru |
| --- | --- |
| `incumbent` | Şu anda trafiğe hangi sürüm hizmet veriyor? |
| `candidate` | Önerilen sürüm hangi geçiş dosyalarını ekliyor? |
| `recovery` | Yazma işlemleri başladıktan sonra bu geçmişi hangi dönüş sürümü koruyabilir? |

Sunucu tarafındaki `@omnitron-dev/omnitron/recovery-review` giriş noktası yerel Git kaynaklarını, manifestleri ve arşivleri okur. Bu yardımcı, QA'da incelenecek geçiş yollarını döndürür.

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

`registeredRoot` değerini mutlak fiziksel yapılandırma dizini olarak, `apps` değerini ise statik yükler dahil tüm yapıt takma adlarının eksiksiz listesi olarak sağlayın. Her rolün kendi `release`, `manifestSha256`, `storeRoot` ve `sourceRoot` değerlerine ihtiyacı vardır. Yayımlanmış manifest baytlarını ve kayıtlı projeyle aynı yapılandırma ön ekine sahip temiz bir kaynak kod kontrol kopyasını kullanın.

Bir uyuşmazlık; kaydedilmemiş dosyaları, eksik kaynakları veya değişmiş sağlama toplamlarını ortaya çıkarabilir. Orijinal envanterleri saklayın ve etkilenen rolü inceleyin. `reviewHistoricalMigrationScope`, desteklenen bir paketleyici için tarihsel üretici sınırını açıklayabilir; ancak dağıtım izni vermez.

Aynı `@omnitron-dev/omnitron/recovery-review` giriş noktası, çevrimdışı yeterlilik değerlendirmesi sırasında kullanılan işleyici kurtarma ve transkript doğrulama yardımcılarını da dışa aktarır:

- `prepareHandlerRecovery(request)` ve `stageHandlerRecoveryInputs(request, staging)`, üç rol genelinde işleyici değişikliği girdilerini doğrular ve hazırlar.
- `reviewHandlerRecovery(request, proof)`, hazırlanan kurtarma planını yakalanan yeniden oynatma kanıtına (`HandlerReplayEvidence`) göre denetler.
- `reviewEsbuildInputs(request)`, sürüm yapıtları genelinde sabitlenmiş esbuild profil girdilerini (`EsbuildProfile`, `EsbuildPins`) doğrular.
- `verifyRecoveryTranscript(input)`, kaydedilmiş bir kurtarma transkriptini beklenen yeterlilik sonuçlarına (`RecoveryQualificationExpected`) göre doğrular.

Başarılı bir kaynak incelemesi bile veri uyumluluğu sorusunu açık bırakır. Yalıtılmış QA ortamında kurtarma yeterlilik Pipeline'ını çalıştırın, yeni yazma işlemlerini test edin ve dönüş sürümünü bu satırlara karşı kontrol edin. Başarılı çalıştırma kimliğini ve yoklama (probe) commit'ini saklayın. Bkz. [sürüm kanıtı gereksinimleri](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/README.md#check-three-issued-releases-offline).

## İncelenmiş eklemeli PostgreSQL geçişleri ve veri sahibi {#reviewed-additive-postgres-migrations}

Sıradan `preserve` ve `seamless` dağıtım denetimleri, geçiş geçmişine yapılan eklemeleri reddeder. Değişmez etkin bir **A** sürümü (mevcut), hazırlanmış bir **B** adayı ve ayrı hazırlanmış bir **C** dönüş sürümü (B'nin geçiş geçmişini ve statik dosyalarını paylaşırken B tarafından yazılan verilere hizmet verebilen) genelinde incelenmiş eklemeli bir PostgreSQL geçişi uygulamak için, alıcı üzerinde bağımsız olarak kurulu bir PostgreSQL veri sahibiyle birlikte `pnpm exec xec migrate-release` kullanın.

### Ön koşullar {#reviewed-additive-prerequisites}

- Tüm yazıcılar üzerinde harici kontrole sahip ayrı uygulama ve geçiş veritabanı oturum açma bilgileri.
- Denetleyici üzerinde doğrulanmış bir geri yükleme noktası ve denetim depolaması.
- İncelenmiş bir Pipeline tanımı tarafından üretilen ve kayıt (enrollment) öncesinde denetlenen yalıtılmış tam ve kesintiye uğratılmış QA prova kanıtları (yeniden oynatma dahil).
- Mevcut dağıtımlar, açıkça kaydedilene kadar geçerli geçiş ilkelerini korur; CLI, bir ana bilgisayar üzerinde veri sahibi kaydedemez.

### Operatör iş akışı {#reviewed-additive-workflow}

1. **Aynı SDK'ya sahip bir dönüş sürümü hazırlayın (gerektiğinde):** B commit'ine karşı incelenmiş TypeScript işleyici değişikliklerini özel bir Git referansına (`refs/omnitron/recovery/handlers-<review>`) hazırlamak için `pnpm exec xec recovery-handlers --dry-run` (ardından `--review <digest>`) kullanın, `xec recovery-export` ile dışa aktarın ve `xec recovery-issue` ile yayımlayın. Mevcut tarihsel geçiş programlarını `@omnitron-dev/omnitron/recovery-review` içindeki `reviewRegistryCliRelease` ile bağımsız olarak doğrulayın.
2. **Sürüm kümesini yeterlilikten geçirin:** `pnpm exec xec migrate-release plan`, A, B ve C sürümleri ile protocol-3 yoklama commit'i için manuel bir Pipeline tanımı yazar (bir işleyici farkı kullanırken `plan`, `enrollment`, `review` ve `apply` genelinde `--approval` ve `--approval-sha256` seçeneklerini tutarlı biçimde ekleyin).
3. **Kayıt girdilerini dışa aktarın ve karşılaştırın:** QA Pipeline'ı başarılı olduktan sonra, `pnpm exec xec migrate-release enrollment`, ana bilgisayarın veri sahibini bağlamadan önce yeterlilik özetini ve sahip parmak izini (`deploymentAuthorized: false`) dışa aktarır.
4. **İnceleyin ve uygulayın:** `pnpm exec xec migrate-release review` komutunu çalıştırın, döndürülen `digest` değerini inceleyin, ardından `--review <digest>` ve yeni, küçük harfli bir `--operation-id <uuid>` ile `pnpm exec xec migrate-release apply` komutunu yürütün.

| Sonuç | Anlamı |
| --- | --- |
| `accepted` | Aday B, doğrulamayı ve kararlı hazır olma durumunu (`3` ardışık sağlıklı pencere) geçti. |
| `returned` | Mevcut sürüm A orijinal doğrulanmış şema üzerinde devam etti veya dönüş sürümü C ilerletilmiş şema üzerinde doğrulamayı geçti. |
| `cancelled` | İlk yazıcı engeli (fence), değişiklik olmadığı kanıtıyla reddedildi. |
| `held` | Kanıtlanmış bir sonraki eylem yok; rezervasyonu koruyun ve `xec migrate-release status --operation-id <uuid>` üzerinden inceleyin. |

### Veri sahibi API'si — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review`, kayıtlı alıcılar tarafından kullanılan ana bilgisayar tarafı PostgreSQL veri sahibi ilkellerini dışa aktarır (`$OMNITRON_HOME/migration-owner/owner.sock` altındaki özel `0600` Unix soketi üzerinden `OmnitronPreservedDataOwner`):

| Dışa Aktarım | Sorumluluk |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Onaylı bir `MigrationContext` (`qualification`, `layout`), işlem UUID'si, `MigrationDataHost` ve `PostgresMigrationStore` bileşenlerini yerel kimliği doğrulanmış Netron sahip soketine bağlar |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Veritabanları genelinde PostgreSQL yazıcı rollerini sınırlar ve bariyer durumunu okur |
| `PostgresMigrationStore` / `observePostgresMigration` | Kalıcı komut alındılarını saklar, aylık bölümleri doğrular ve fiziksel şema/geçmiş durumunu gözlemler |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | İncelenmiş korunmuş geçiş (preserved-migration) geçişlerini yürütür ve kurallı SHA-256 inceleme özetlerini hesaplar |
| `reviewRegistryCliRelease` | Kayıt defterinden yayımlanmış tarihsel geçiş programlarını kaynak, SDK ve kilit dosyası sabitlemelerine (`RegistryCliReleaseRequest`) göre doğrular |

Arıza modları, mutabakat kuralları ve kurtarma sınırları için [kurulu veri sahibi sözleşmesine](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/PRESERVED-MIGRATIONS.md) bakın.

## Programatik kullanım ve sorumluluk sınırları {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)`, CLI'nin yeniden kullanılabilir işlem katmanıdır. Bağlantı temizliğinden sorumludur ve bütünlük bilgisini döndürür. Doğrudan çalıştırıcılar `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` ve `adoptChecksums` yöntemlerini sunar. `createMigrationRunnerWithPlugins`, yürütme motorunu değiştirmeden yaşam döngüsü kancaları ekler. Çalıştırıcının geçerli bağlantısında parametreli SQL için `migrationSqlClient(db)` kullanın. `loadMigrationFiles(directory)`, Node dosya yükleyicisini uyumluluk CLI'ı ile paylaşır ve açıkça dışa aktarılan sağlama toplamlarını korur. `migrationLockKey(databaseName)`, başlangıç kancaları için bu CLI'ın tarihsel kilit kimliğini yeniden üretir; tüm giriş noktalarında aynı kimliği koruyun.

Kysera bağımsız olarak kurulabilir kalır ve kalıcılık mekanizmalarının sahibidir. Titan; DI, bağlantı yaşam döngüsü ve ortam işlem (ambient transaction) bağlamı ekler. Omnitron; operasyonel varsayılanları, komutları ve tanılamaları ekler. Uygulamalar, şema değişikliklerinin ve alana özgü veri dönüşümlerinin sahibidir. Console, RPC sonuçlarını tüketir; bir geçiş motoruna sahip değildir ve hiçbir zaman veritabanı kimlik bilgilerine sahip olmaz.

Kurtarma ve bildirim teslimi için bkz. [Operasyonel tanılama](diagnostics.md).
