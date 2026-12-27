---
id: "tr/omnitron/migrations"
slug: "/tr/docs/omnitron/migrations"
title: "Veritabanı migrasyonları"
description: "Ortak Omnitron API ve CLI üzerinden veritabanı migrasyonlarını tanımlayın, inceleyin ve yürütün."
locale: "tr"
canonicalId: "omnitron/migrations"
canonicalSha256: "79d565c4817b41f0"
---

# Veritabanı migrasyonları {#database-migrations}

Migrasyon tanımları, yürütme ve inceleme için `@omnitron-dev/omnitron/migration` modülünü kullanın. `omnitron migrate` de aynı API'yi kullanır. Uygulamaların ayrı bir Kysera bağımlılığına veya ikinci bir migrasyon CLI'ına ihtiyacı yoktur.

## Tek bir yapılandırmayla başlayın {#start-with-one-configuration}

Omnitron'u ve uygulamanızın kullandığı sürücüyü yükleyin. Bu PostgreSQL örneği dar kapsamlı bir bağdaştırıcı üzerinden bir havuz ödünç alır; Titan DI'ı başlatmaz veya daemon'u ayağa kaldırmaz.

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

`--config path/to/config.ts` başka bir yapılandırma seçer. Varsayılan komut `status`'tur; inceleme hiçbir zaman migrasyon uygulamaz. `--daemon` açıkça daemon'un kayıt defterini ve veritabanını seçer. `--config` ile birlikte kullanılamaz. `--to NAME` kapsayıcı bir önek uygular; `--steps N` yalnızca `down` için geçerlidir. Geçersiz veya çakışan argümanlar bir veritabanı açılmadan önce başarısız olur.

`verify`, değişmiş tanımlar, eksik dosyalar **veya bilinmeyen sağlama toplamları** için 2 çıkış koduyla sonlanır. Başarılı bir işlem 0 ile çıkar; diğer başarısızlıklar sıfır olmayan bir çıkış kodu kullanır ve neden ile kurtarma yönergelerini içerir. JSON çıktısı normal Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` sözleşmesini kullanır.

Doğrudan CLI migrasyon yazma işlemleri bağımsız yaşam döngüsü yetkisi gerektirir. Kayıtlı bir denetleyicide, daemon şema değişiklikleri için [arka uç şema planını](./cli.md#backend-replacement) kullanın. Paket migrasyon betikleri sağlayan bağımsız bir ekosistem için `omnitron infra migrate --dry-run`, çözümlenen paketleri bağımlılık sırasına göre listeler.

## Garantiler ve sınırlar {#guarantees-and-limits}

| Mekanizma | Davranış |
| --- | --- |
| Yürütme | CLI ve Titan uyumluluk API'leri dahil tek motor Kysera'ya aittir |
| PostgreSQL kilitleme | Sabitlenmiş tek bir bağlantı danışma kilidini (advisory lock) tutar ve migrasyonları yürütür; tek bağlantılı bir havuz yeterlidir |
| Varsayılan atomiklik | Her migrasyon gövdesi, geçmiş satırı ve sağlama toplamı birlikte commit edilir |
| Toplu işlem atomikliği | `transactionMode: 'batch'` tüm işlemi birlikte commit eder; işlem (transaction) desteği ve hatalarda durma gerektirir |
| İnceleme | `status`, `inspect` ve prova çalıştırmaları tablo oluşturmaz veya geçmişi devralmaz |
| Bütünlük | SQL tanımlarının içerik özetleri vardır; keyfi geri çağrılar kararlı bir `checksum` sağlamalıdır |
| Geri alma | Eksik tanımlar veya eksik `down` işleyicileri, herhangi bir geri alma yapılmadan önce tüm planı reddeder |
| Yeniden deneme | Belirsiz bir bağlantı hatasından sonra körü körüne yeniden deneme yapılmaz; önce kalıcı geçmişi inceleyin |
| Temizlik | Komutlar sahip oldukları bağlantıları kapatır ve hem işlem hem de temizlik hatalarını korur |

Yeni daemon PostgreSQL ve yerel SQLite migrasyon yürütmeleri, sağlama toplamlarını aynı motor üzerinden kaydeder. Daha eski prosedürel daemon tanımları, CI'da değişmez kaynak dosyalarına göre denetlenen bildirilmiş SHA-256 kaynak özetleri taşır; derleme (transpilation) ve kurulum yolları bunları değiştirmez. Yeni SQL tanımları, özetlerini doğrudan SQL'den türetmek için `defineSqlMigration` kullanır.

Yeni bir veritabanı, `omnitron --json migrate up --daemon` ve ardından `omnitron --json migrate verify --daemon` komutlarını başarıyla geçmelidir. Sağlama toplamı olmayan eski günlük (journal) satırları `unverified` olarak kalır: ne inceleme ne de başka bir `up` geçmişe dönük bütünlük uydurur veya kayıtlı yürütme zamanlarını değiştirir. Bir sağlama toplamı bildirimi eklemek mevcut migrasyon gövdelerini ve geçmişini yeniden yazmaz. Bir daemon'u bu bildirimlerle güncellemek, [denetimli üstveri geçişini](./backend-handoff.md#checksum-metadata-on-existing-migrations) destekleyen bir guardian gerektirir. Aday CLI, yaşam döngüsü durumunu değiştirmeden önce daha eski bir guardian'ı bildirir; bu, bir şema migrasyonu uygulamaktan veya geçmiş özetleri devralmaktan ayrıdır.

PostgreSQL ve SQLite işlemsel (transactional) şema değişikliklerini destekler. MySQL DDL örtük olarak commit edebileceğinden toplu işlem modu MySQL'i reddeder. SQLite'ta süreçler arası danışma kilidi yoktur: eşzamanlı yazıcılar meşgul (busy) hatasıyla başarısız olabilir. Dağıtımları sıraya koyun ve bu hatayı açıkça ele alın. Bir sürücü havuzunun sahibi olan süreç, reddedilen sorgu promise'lerinin yanı sıra eşzamansız hata olaylarını da izlemelidir.

Toplu işlem modu, çağıranın sahip olduğu bir işlemi (transaction) değil, bir kök veritabanı tanıtıcısını (handle) alır. Eklenti tamamlama kancaları, toplu işlem commit edildikten sonra çalışır. `MigrationHookError.applied`, gözlemcisi başarısız olsa bile veritabanı değişikliğinin commit edildiği anlamına gelir: bir gözlemciyi onarmak için migrasyon gövdesini yeniden çalıştırmayın.

## Mevcut bir uygulamayı uyarlama {#adopt-an-existing-application}

Dağıtılmış günlüğü, sürüm adlarını, sağlama toplamı kodlamasını ve kilit kimliğini koruyun. İkinci bir günlük oluşturmayın veya mevcut tablolardan yürütme çıkarımı yapmayın.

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

Metin kilit kimlikleri, daha önce `pg_advisory_xact_lock(hashtext(...))` kullanan uygulamalarla uyumlu olan PostgreSQL `hashtext` işlevini kullanır. Kademeli dağıtım (rolling deployment) sırasında kimliği değiştirmeyin. Yeni uygulamalar satır içi sağlama toplamı ve monotonik `execution_order` kullanır; mevcut günlükler kendi gerçek düzenlerini açıkça seçmelidir. Bağdaştırıcı, var olmayan bir sıralama sütunu isteğini reddeder. PostgreSQL geçmiş araması bağlantının `search_path` değerini izler; açık bir `schema`, günlüğü o şemaya sabitler. Yapılandırılmış bir sağlama toplamı yan tablosu (sidecar) yalnızca yazma işlemlerinde oluşturulur; inceleme bunu hiçbir zaman oluşturmaz. Özel `MigrationHistory` yöntemleri; yürütme, işlemler veya kilitlemeyi yeniden uygulamadan mevcut depolama kısıtlamalarını destekler.

Sağlama toplamı olmayan bir geçmiş satırı **doğrulanmamıştır (unverified)**; kaynağın değişmediğinin kanıtı değildir. Uygulanan yapıtları inceledikten sonra, çalıştırıcının açık `adoptChecksums()` veya `baseline(names)` API'lerini kullanın. Her ikisi de migrasyon kilidini alır; hiçbiri mevcut bir özeti üzerine yazmaz. Bir temel çizgi (baseline), migrasyon gövdesini çalıştırmadan yürütmeyi kaydeder; bu nedenle şemanın halihazırda eşleştiğine dair kanıt gerektirir.

`createHardenedRunner` ve `runMigrationCli`, mevcut dağıtımlar için önceki Titan günlüğü, kilit ve işlev-kaynağı sağlama toplamı biçimini korur. İlk kullanımda güven (trust-on-first-use) ve geri alma kayması (rollback-drift) davranışları uyumluluk ilkeleri olarak kalır; yeni uygulamalar `createMigrationRunner` kullanmalıdır. Eski hata kurucuları `LegacyMigrationLockError` ve `LegacyMigrationChecksumError` olarak dışa aktarılır.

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

Tek bir bağlama, dizi yerine bir nesne olabilir. `MigrationBinding` türü `@omnitron-dev/omnitron` paketinden dışa aktarılır. Her modül yukarıda gösterilen mevcut `defineMigrationConfig` işlevini dışa aktarır. Geçmiş bağdaştırıcısı, sağlama toplamı kodlaması ve kilidi bağımsız kalır; dizi birleştirilmiş bir günlüğü değil, yürütme sırasını belirtir.

`config`, uygulamanın bildirilen `cwd` dizinine göredir. Normal paket derlemesi, derlenmiş yükünün içine `releaseConfig` çıktısını üretmelidir. Seçilen yerel sürümler ve uzak dağıtımlar, doğrulanmış yapıtın tam olarak bu üyesini kullanır. Eksik, değişmiş veya dışarı taşan üyeler yürütmeyi reddeder; içe aktarılan bir takma ad üreticisinin paketini korur. Bir kaynak kod deposuna veya başka bir migrasyon çalıştırıcısına geri dönüş (fallback) yoktur.

Aynı normalleştirilmiş plan yerel başlatmayı, uzak dağıtımı ve tanılamayı yönetir. Sağlama (provisioning) öncesinde yerel yığın; sahipliği, yolları ve çözümlenen bağlantı hedeflerini doğrular. İlk migrasyon bağlantısından önce her yapılandırma içe aktarılır ve tanımları yalıtılmış bir alt süreçte çözümlenir. Tanım fabrikaları yalnızca tanımları yüklemelidir; bağlantı oluşturma `connect()` işlevine aittir. Yürütme daha sonra uygulamanın kendi SDK'sından `executeMigrationOperation` kullanır. SQL ve bağlantı geri çağrıları çalışma zamanında yine de başarısız olabilir; ön kontrol, bir migrasyonun başarılı olacağının kanıtı değildir.

Bir yapılandırma, TLS ve oturum seçenekleri dahil olmak üzere çözümlenmiş tam `DATABASE_URL` değerini alır. Veritabanı yolu bildirilen veritabanıyla eşleşmelidir. Sorgu seçenekleri URL'nin ana bilgisayarını, bağlantı noktasını, veritabanını veya kimlik bilgilerini değiştiremez. Aynı çözümlenen hedefin çakışan sahipleri planı reddeder. Yönetilen kasa (vault) çözümlemesi yığının mevcut ortam sözleşmesinin bir parçası olarak kalır; gizli veriler hiçbir zaman komut argümanı olarak taşınmaz.

Migrasyon hazırlığı, migrasyon sahiplerini seçmeden önce `settings.appEnv` ayarını yığındaki her uygulamaya karşı doğrular. Migrasyon yapmayan uygulamaların kendi ortam geçersiz kılmaları olabilir; bilinmeyen bir uygulama adı yine de planı reddeder. Seçilen her migrasyon çalıştırıcısı, diğer yığın üyelerinin ortamı yerine, yönetilen gizli veriler dahil olmak üzere yalnızca kendi çözümlenmiş uygulama ortamını alır.

Herhangi biri yürütülmeden önce istenen tüm programlar hazırlanır. Başarısız bir migrasyon aday uygulamanın etkinleştirilmesini engeller ve kesintiye uğramış bir migrasyon asla otomatik olarak yeniden denenmez. Daha önce commit edilmiş kayıt defterleri commit edilmiş olarak kalır: kayıt defterleri veya veritabanları arasında genel bir işlem (transaction) yoktur. Nasıl devam edeceğinize karar vermeden önce uyumlu şema değişiklikleri, yedeklemeler ve `status`/`verify` komutlarını kullanın.

Uzak yığınlardaki açık migrasyon sahipleri, tüketicilerden önce işlenen tek ve belirsizliği olmayan bir düğümde bulunmalıdır. Farklı düğümlere yayılmış birden fazla sahip, sağlama öncesinde reddedilir: mevcut dağıtım yolunda genel bir migrasyon bariyeri yoktur. Çoğaltılmış (replicated) bir uygulama sessizce rastgele bir migrasyon sahibine indirgenmez.

### Mevcut betikler {#existing-scripts}

`migrate: true`, geleneksel `src/database/migrate.ts` → `dist/database/migrate.js` programını, uygulama takma adı olarak veritabanı adıyla korur. Bu uyumluluk yazımı için, belirtilmemiş veya kök `cwd` değeri `apps/<database>` olarak kalır; bildirilen başka bir `cwd` önceliklidir. Betik, `DATABASE_URL` değerini ve özgün üreticinin uygulama önekli bağlantı alanlarını alır. Bu eski sözleşme URL sorgu seçeneklerini koruyamaz ve TLS veya yönlendirme ayarlarını düşürmek yerine bunları reddeder. Yürütmeyi hiçbir zaman kontrol etmemiş olan `migrationDir`, açık bir bağlama bildirme çözümü önerilerek reddedilir.

Eksik veya false olarak belirtilmiş katılım (opt-in) migrasyon yapılmayacağı anlamına gelir. Uzak düğümler artık `DATABASE_URL` değerinden veya geleneksel bir betiğin varlığından izin çıkarımı yapmaz. Eski mantıksal (boolean) bağlamalar her düğümün yerel veritabanını tanımlar; paylaşılan bir veritabanı için açık bir sahip kullanın. Sahip olmayan düğüm tahsisleri hiçbir zaman denetleyicilerinin hizmetlerini sağlamaz veya migrasyonunu yapmaz.

### Önizleme ve tanılama {#preview-and-diagnosis}

```bash
omnitron infra migrate --stack dev --dry-run
omnitron infra migrate --stack dev
```

Bağımsız komut aynı bildirilen hedefleri ve sıralı yapılandırmaları kullanır. Uygulamanın ve yığının açık ortamını veya çağıran ortamı okur; bağlantı varsayılanları uydurmaz veya yönetilen bir kasadan veri almaz. Kayıtlı veya uzak bir yığın, seçilmiş denetleyiciyi gerektirir. Hiçbir veritabanı migrasyon ilkesi yoksa, açıkça çağrılan daha eski `infra migrate` yolu hâlâ çalışma alanı paketi `migrate` betiklerini bağımlılık sırasına göre çalıştırır. Açıkça false olan bir ilke hiçbir zaman bu betiklere düşmez.

Omnitron 0.4.12 ve 0.4.13 sürümlerinde, bildirilen bir yığını seçmek, sahibin çözümlenmiş uygulama ortamını bu bağımsız komuta sunmaz. Veritabanı URL'si yalnızca o yönetilen ortamda mevcutsa, planlama herhangi bir migrasyon SQL'i çalışmadan önce reddedilir. Bildirilen migrasyon sahibi ve CLI'ın bağlantıyı çözümleyebilmesi ayrı denetimlerdir.

Console ve CLI yığın tanılaması, yapılandırmaları yürütmeden veya bir veritabanı bağlantısı açmadan sahipleri ve program kullanılabilirliğini gösterir. Veritabanı erişimi, şema uyumluluğu ve migrasyonun tamamlanması ayrı kanıtlar olarak kalır. Çalışma zamanı işçileri (workers), başlangıçta DDL uygulamak yerine gerekli şemalarını salt okunur çalıştırıcı API'si üzerinden incelemelidir.

## İlk yazma işleminden önce geri dönüş sürümünü kontrol etme {#post-write-recovery}

Yeni bir sürümün bir sütun eklediğini ve bu sütuna yazmaya başladığını varsayın. Daha önce çalışan uygulama, depolanan satırları artık anlayamayabilir. Bir prova planlamadan önce yayımlanmış üç sürümü gözden geçirin.

| Rol | Soru |
| --- | --- |
| `incumbent` | Şu anda trafiğe hangi sürüm hizmet veriyor? |
| `candidate` | Önerilen sürüm hangi migrasyon dosyalarını ekliyor? |
| `recovery` | Yazma işlemleri başladıktan sonra bu geçmişi hangi geri dönüş sürümü koruyabilir? |

Sunucu tarafındaki `@omnitron-dev/omnitron/recovery-review` giriş noktası yerel Git kaynaklarını, manifestleri ve arşivleri okur. Bu yardımcı işlev, QA ortamında incelenecek migrasyon yollarını döndürür.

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

`registeredRoot` değerini mutlak fiziksel yapılandırma dizini, `apps` değerini ise statik yükler dahil olmak üzere artifact takma adlarının tam listesi olarak sağlayın. Her rol kendi `release`, `manifestSha256`, `storeRoot` ve `sourceRoot` değerlerine ihtiyaç duyar. Yayımlanmış manifest baytlarını ve kayıtlı projeyle aynı yapılandırma önekine sahip temiz bir kaynak kod checkout kopyasını kullanın.

Bir uyuşmazlık, kayıtsız dosyaları, eksik kaynakları veya değişmiş sağlama toplamlarını (checksum) tespit edebilir. Orijinal envanterleri saklayın ve etkilenen rolü inceleyin. `reviewHistoricalMigrationScope`, desteklenen bir paketleyici (packer) için geçmiş üretici sınırını açıklayabilir; ancak dağıtım izni vermez.

Başarılı bir kaynak incelemesi bile veri uyumluluğu sorusunu açıkta bırakır. İzole QA ortamında kurtarma yeterlilik Pipeline'ını çalıştırın, yeni yazma işlemlerini test edin ve geri dönüş sürümünü bu satırlara karşı kontrol edin. Başarılı çalıştırma kimliğini (run ID) ve yoklama (probe) commit'ini saklayın. Bkz. [sürüm kanıtı gereksinimleri](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline).

## Programatik kullanım ve sorumluluk sınırları {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)`, CLI'ın yeniden kullanılabilir işlem katmanıdır. Bağlantı temizleme sorumluluğunu üstlenir ve bütünlük bilgilerini döndürür. Doğrudan çalıştırıcılar (direct runner) `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` ve `adoptChecksums` yöntemlerini sunar. `createMigrationRunnerWithPlugins`, yürütme motorunu değiştirmeden yaşam döngüsü kancaları (lifecycle hook) ekler. Çalıştırıcının mevcut bağlantısı üzerinde parametreli SQL çalıştırmak için `migrationSqlClient(db)` kullanın. `loadMigrationFiles(directory)`, uyumluluk CLI'ı ile aynı Node dosya yükleyicisini paylaşır ve açıkça dışa aktarılan sağlama toplamlarını korur. `migrationLockKey(databaseName)`, başlangıç kancaları için söz konusu CLI'ın geçmiş kilit kimliğini yeniden üretir; tüm giriş noktalarında aynı kimliği kullanın.

Kysera bağımsız olarak kurulabilir kalır ve kalıcılık (persistence) mekanizmalarının sahibidir. Titan, DI, bağlantı yaşam döngüsü ve ortam işlem (transaction) bağlamı ekler. Omnitron operasyonel varsayılanları, komutları ve tanılama araçlarını ekler. Uygulamalar şema değişikliklerinin ve alana özgü veri dönüşümlerinin sahibidir. Console, RPC sonuçlarını tüketir; bir migrasyon motoruna sahip değildir ve hiçbir zaman veritabanı kimlik bilgilerini barındırmaz.

Kurtarma ve bildirim iletimi için bkz. [Operasyonel tanılama](diagnostics.md).
