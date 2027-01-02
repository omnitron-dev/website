---
id: "tr/omnitron/migrations"
slug: "/tr/docs/omnitron/migrations"
title: "Veritabanı migrasyonları"
description: "Paylaşılan Omnitron API'si ve CLI üzerinden veritabanı migrasyonlarını tanımlayın, inceleyin ve çalıştırın."
locale: "tr"
canonicalId: "omnitron/migrations"
canonicalSha256: "99f600798d795dd6"
---

# Veritabanı migrasyonları {#database-migrations}

Migrasyon tanımları, çalıştırma ve inceleme işlemleri için `@omnitron-dev/omnitron/migration` modülünü kullanın. `omnitron migrate` komutu da aynı API'yi kullanır. Uygulamaların ayrı bir Kysera bağımlılığına veya ikinci bir migrasyon CLI aracına ihtiyacı yoktur.

## Tek bir yapılandırmayla başlayın {#start-with-one-configuration}

Omnitron'u ve uygulamanızın kullandığı sürücüyü yükleyin. Bu PostgreSQL örneği, dar kapsamlı bir bağdaştırıcı (adapter) üzerinden bir havuz ödünç alır; Titan DI'yi başlatmaz veya daemon'u ayağa kaldırmaz.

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

`--config path/to/config.ts` başka bir yapılandırma seçer. Varsayılan komut `status`'tur; inceleme işlemleri hiçbir zaman migrasyon uygulamaz. `--daemon`, daemon'un kayıt defterini ve veritabanını açıkça seçer. `--config` ile birlikte kullanılamaz. `--to NAME` kapsayıcı bir önek uygular; `--steps N` yalnızca `down` için geçerlidir. Geçersiz veya çakışan argümanlar veritabanı açılmadan önce başarısız olur.

`verify` komutu; değiştirilmiş tanımlar, eksik dosyalar **veya bilinmeyen sağlama toplamları** durumunda `2` çıkış koduyla sonlanır. Başarılı bir işlem `0` ile çıkar; diğer hatalar sıfır olmayan bir çıkış kodu kullanır ve hatanın nedenini ile kurtarma yönergelerini içerir. JSON çıktısı standart Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` sözleşmesini kullanır.

Doğrudan CLI migrasyon yazma işlemleri bağımsız yaşam döngüsü yetkisi gerektirir. Kayıtlı bir denetleyicide (controller), daemon şema değişiklikleri için [arka uç şema planını](./cli.md#backend-replacement) kullanın. Paket migrasyon betikleri sağlayan bağımsız bir ekosistem için `omnitron infra migrate --dry-run`, çözümlenen paketleri bağımlılık sırasına göre listeler.

## Garantiler ve sınırlar {#guarantees-and-limits}

| Mekanizma | Davranış |
| --- | --- |
| Çalıştırma | CLI ve Titan uyumluluk API'leri dahil olmak üzere tek motorun sahibi Kysera'dır |
| PostgreSQL kilitleme | Sabitlenmiş tek bir bağlantı tavsiye kilidini (advisory lock) tutar ve migrasyonları çalıştırır; tek bağlantılı bir havuz yeterlidir |
| Varsayılan atomiklik | Her migrasyon gövdesi, geçmiş satırı ve sağlama toplamı birlikte işlenir (commit) |
| Toplu işlem atomikliği | `transactionMode: 'batch'` tüm işlemi birlikte işler (commit); işlem (transaction) desteği ve hatalarda durmayı gerektirir |
| İnceleme | `status`, `inspect` ve deneme çalıştırmaları (dry run) tablo oluşturmaz veya geçmişi devralmaz |
| Bütünlük | SQL tanımlarının içerik özetleri (digest) vardır; serbest geri çağırma (callback) işlevleri kararlı bir `checksum` sağlamalıdır |
| Geri alma (Rollback) | Eksik tanımlar veya eksik `down` işleyicileri, herhangi bir geri alma yapılmadan önce tüm planı reddeder |
| Yeniden deneme | Belirsiz bir bağlantı hatasından sonra körü körüne yeniden deneme yapılmaz; önce kalıcı geçmişi inceleyin |
| Temizlik | Komutlar kendi sahip oldukları bağlantıları kapatır ve hem işlem hem de temizlik hatalarını korur |

Yeni daemon PostgreSQL ve yerel SQLite migrasyon çalıştırmaları, sağlama toplamlarını aynı motor üzerinden kaydeder. Daha eski prosedürel daemon tanımları, CI'da değişmez kaynak dosyalarına göre denetlenen bildirilmiş SHA-256 kaynak özetleri taşır; derleme (transpilation) ve kurulum yolları bunları değiştirmez. Yeni SQL tanımları ise özetlerini doğrudan SQL'den türetmek için `defineSqlMigration` kullanır.

Yeni bir veritabanı, `omnitron --json migrate up --daemon` komutunun ardından çalıştırılan `omnitron --json migrate verify --daemon` komutundan başarıyla geçmelidir. Sağlama toplamı olmayan daha eski günlük (journal) satırları `unverified` olarak kalır: ne inceleme ne de başka bir `up` çalıştırması geçmişe dönük bütünlük uydurur veya kayıtlı çalıştırma sürelerinin yerini alır. Mevcut migrasyon gövdeleri ve geçmişi, bir sağlama toplamı bildirimi eklenerek yeniden yazılmaz. Bir daemon'u bu bildirimlerle güncellemek, [denetlenen üstveri geçişini](./backend-handoff.md#checksum-metadata-on-existing-migrations) destekleyen bir guardian gerektirir. Aday CLI, yaşam döngüsü durumunu değiştirmeden önce daha eski bir guardian'ı bildirir; bu işlem bir şema migrasyonu uygulamaktan veya geçmiş karmaları (hash) benimsemekten ayrıdır.

PostgreSQL ve SQLite işlemsel (transactional) şema değişikliklerini destekler. MySQL DDL ifadeleri örtük olarak commit edebildiğinden, toplu işlem (batch) modu MySQL'i reddeder. SQLite'ta süreçler arası tavsiye kilidi yoktur: eşzamanlı yazıcılar meşgul (busy) hatasıyla başarısız olabilir. Dağıtımları sıraya koyun ve bu hatayı açıkça ele alın. Bir sürücü havuzuna sahip olan süreç, reddedilen sorgu promise'lerinin yanı sıra asenkron hata olaylarını da gözlemlemelidir.

Toplu işlem (batch) modu, çağıranın sahip olduğu bir transaction yerine bir kök veritabanı tanıtıcısı (handle) alır. Eklenti tamamlama kancaları (hook), toplu işlem commit edildikten sonra çalışır. `MigrationHookError.applied`, gözlemcisi (observer) başarısız olsa bile veritabanı değişikliğinin commit edildiği anlamına gelir: bir gözlemciyi onarmak için migrasyon gövdesini yeniden çalıştırmayın.

## Mevcut bir uygulamayı uyarlayın {#adopt-an-existing-application}

Dağıtılmış günlüğü (journal), sürüm adlarını, sağlama toplamı kodlamasını ve kilit kimliğini koruyun. İkinci bir günlük oluşturmayın veya mevcut tablolardan çalıştırma çıkarımı yapmayın.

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

Metin kilit kimlikleri, daha önce `pg_advisory_xact_lock(hashtext(...))` kullanan uygulamalarla uyumlu olan PostgreSQL `hashtext` işlevini kullanır. Kademeli (rolling) dağıtım sırasında kimliği değiştirmeyin. Yeni uygulamalar satır içi bir sağlama toplamı ve monotonik olarak artan bir `execution_order` kullanır; mevcut günlükler ise kendi gerçek düzenlerini açıkça belirtmelidir. Bağdaştırıcı, mevcut olmayan bir sıralama sütunu isteğini reddeder. PostgreSQL geçmiş araması bağlantının `search_path` ayarını izler; açıkça belirtilen bir `schema`, günlüğü o şemaya sabitler. Yapılandırılmış bir sağlama toplamı yan tablosu (sidecar) yalnızca yazma işlemlerinde oluşturulur; inceleme bunu hiçbir zaman oluşturmaz. Özel `MigrationHistory` yöntemleri, çalıştırmayı, transaction'ları veya kilitlemeyi yeniden uygulamadan mevcut depolama kısıtlamalarını destekler.

Sağlama toplamı olmayan geçmiş bir satır **doğrulanmamış (`unverified`)** durumdadır; kaynağın değişmediğinin kanıtı değildir. Uygulanan yapıtları (artifact) inceledikten sonra, çalıştırıcının açık `adoptChecksums()` veya `baseline(names)` API'lerini kullanın. Her ikisi de migrasyon kilidini alır; ikisi de mevcut bir özetin üzerine yazmaz. Bir baseline, migrasyon gövdesini çalıştırmadan çalıştırmayı kaydeder; bu nedenle şemanın halihazırda eşleştiğine dair kanıt gerektirir.

`createHardenedRunner` ve `runMigrationCli`, mevcut dağıtımlar için önceki Titan günlüğünü, kilidini ve işlev-kaynak sağlama toplamı biçimini korur. İlk kullanımda güven (trust-on-first-use) ve geri alma sapması (rollback-drift) davranışları uyumluluk politikaları olarak kalır; yeni uygulamalar `createMigrationRunner` kullanmalıdır. Eski hata yapıcıları (constructor) `LegacyMigrationLockError` ve `LegacyMigrationChecksumError` olarak dışa aktarılır.

## Stack sahipliğindeki migrasyonlar {#stack-owned-migrations}

Bir veritabanı bağımlılığı, şema değişiklikleri için yetki vermez. Uygulama takma adıyla (alias) tek bir migrasyon sahibi bildirin; veritabanı adı ve paket dizini farklı olabilir:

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

Tek bir bağlama (binding), dizi yerine bir nesne olabilir. `MigrationBinding` türü `@omnitron-dev/omnitron` paketinden dışa aktarılır. Her modül, yukarıda gösterilen mevcut `defineMigrationConfig` işlevini dışa aktarır. Geçmiş bağdaştırıcısı, sağlama toplamı kodlaması ve kilidi bağımsız kalır; dizi, birleştirilmiş bir günlüğü değil çalıştırma sırasını belirtir.

`config`, uygulamanın bildirilen `cwd` değerine göredir. Standart paket derlemesi, derlenmiş yükünün içinde `releaseConfig` üretmelidir. Seçilen yerel sürümler ve uzak dağıtımlar, doğrulanan yapıtın tam olarak bu üyesini kullanır. Eksik, değiştirilmiş veya kapsam dışına taşan üyeler çalıştırmayı reddeder; içe aktarılan bir takma ad, üreticisinin paketini korur. Bir kaynak kod deposuna veya başka bir migrasyon çalıştırıcısına geri dönüş (fallback) yoktur.

Aynı normalleştirilmiş plan; yerel başlatmayı, uzak dağıtımı ve tanılamayı yönetir. Sağlama (provisioning) öncesinde yerel stack; sahipliği, yolları ve çözümlenen bağlantı hedeflerini doğrular. İlk migrasyon bağlantısından önce her yapılandırma içe aktarılır ve tanımları yalıtılmış bir alt süreçte (isolated child) çözümlenir. Tanım fabrikaları yalnızca tanımları yüklemelidir; bağlantı oluşturma sorumluluğu `connect()` işlevine aittir. Ardından çalıştırma işlemi, uygulamanın kendi SDK'sından `executeMigrationOperation` kullanır. SQL ve bağlantı geri çağırmaları çalışma zamanında yine de başarısız olabilir; ön kontrol (preflight), bir migrasyonun başarılı olacağının kanıtı değildir.

Bir yapılandırma; TLS ve oturum seçenekleri dahil olmak üzere çözümlenmiş eksiksiz `DATABASE_URL` değerini alır. Veritabanı yolu, bildirilen veritabanıyla eşleşmelidir. Sorgu seçenekleri URL'nin ana bilgisayarını (host), portunu, veritabanını veya kimlik bilgilerini değiştiremez. Aynı çözümlenen hedefe sahip çakışan sahipler planı reddeder. Yönetilen kasa (vault) çözümlemesi stack'in mevcut ortam sözleşmesinin bir parçası olmaya devam eder; gizli bilgiler hiçbir zaman komut argümanı olarak aktarılmaz.

Migrasyon hazırlığı, migrasyon sahiplerini seçmeden önce `settings.appEnv` ayarını stack'teki her uygulamaya karşı doğrular. Migrasyon yapmayan uygulamaların kendi ortam geçersiz kılmaları (override) olabilir; ancak bilinmeyen bir uygulama adı yine de planı reddeder. Seçilen her migrasyon çalıştırıcısı, diğer stack üyelerinin ortamı yerine, yönetilen gizli bilgiler dahil yalnızca kendi çözümlenmiş uygulama ortamını alır.

Herhangi biri çalıştırılmadan önce istenen tüm programlar hazırlanır. Başarısız bir migrasyon aday uygulamanın etkinleştirilmesini engeller ve kesintiye uğrayan bir migrasyon hiçbir zaman otomatik olarak yeniden denenmez. Daha önce commit edilmiş kayıt defterleri commit edilmiş olarak kalır: kayıt defterleri veya veritabanları arasında küresel bir transaction yoktur. Nasıl devam edeceğinize karar vermeden önce uyumlu şema değişiklikleri, yedekler ve `status`/`verify` komutlarını kullanın.

Uzak stack'lerdeki açık migrasyon sahipleri, tüketicilerden önce işlenen tek ve belirsizliğe yer bırakmayan bir düğümde (node) yer almalıdır. Farklı düğümlere dağılmış birden fazla sahip sağlama öncesinde reddedilir: mevcut dağıtım yolunda küresel bir migrasyon bariyeri yoktur. Çoğaltılmış (replicated) bir uygulama sessizce rastgele bir migrasyon sahibine indirgenmez.

### Mevcut betikler {#existing-scripts}

`migrate: true`, uygulama takma adı olarak veritabanı adını kullanarak geleneksel `src/database/migrate.ts` → `dist/database/migrate.js` programını korur. Bu uyumluluk yazımında, belirtilmemiş veya kök olan bir `cwd` değeri `apps/<database>` konumunu korur; bildirilen başka bir `cwd` öncelik kazanır. Betik, `DATABASE_URL` değerini ve özgün üreticinin uygulama önekli bağlantı alanlarını alır. Bu eski sözleşme, URL sorgu seçeneklerini koruyamaz ve TLS ya da yönlendirme ayarlarını düşürmek yerine bunları reddeder. Çalıştırmayı hiçbir zaman kontrol etmemiş olan `migrationDir` ise açık bir bağlama bildirilmesi yönünde bir çözüm önerisiyle reddedilir.

Onayın olmaması veya `false` olması migrasyon yapılmayacağı anlamına gelir. Uzak düğümler artık `DATABASE_URL`'den veya geleneksel bir betiğin varlığından izin çıkarımı yapmaz. Eski boole bağlamalar her düğümün yerel veritabanını tanımlar; paylaşılan bir veritabanı için açık bir sahip kullanın. Sahip olmayan düğüm tahsisleri, denetleyicilerinin hizmetlerini hiçbir zaman sağlamaz veya migrasyonunu yapmaz.

### Önizleme ve tanılama {#preview-and-diagnosis}

Kayıtlı bir stack için migrasyonlar, daemon'un `OmnitronProject` inceleme ve çalıştırma sözleşmesi (`reviewStackMigrations`, `migrateStack`, `getStackMigration`) üzerinden yürütülür:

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

`--release <id> --ledger <file>` (migrasyon programı başına en fazla 512 KiB boyutunda sıralı JSON dizisi) eklemek, işlemi `OmnitronProject.reviewReleaseMigrations` ve `migrateRelease` üzerinden yönlendirir; her program defterini (ledger) korunan PostgreSQL bağlamalarına göre doğrular, en fazla bir salt okunur ağ geçidi bağlama değişikliğini (`gatewayTransition`, `activationAuthorized: false`) inceler, etkin kaynak çakışmalarını uygulama kapatılmadan *önce* bildirir (ve çalıştırmadan hemen önce yeniden denetler) ve incelenmiş bilinmeyen döküm (unknown-dump) atlamasına yalnızca kanıtlanabilir şekilde emekliye ayrılmış bir PostgreSQL kapsayıcısında (`retiredBackup`) izin verir.

`--dry-run`, `--status` veya birlikte `--review <sha256>` ve `--request-id <uuid>` seçenekleri olmadan yalın bir `omnitron infra migrate --stack <project>/<stack>` komutu, herhangi bir veritabanı bağlantısı açılmadan önce reddedilir. Mevcut bir `--request-id` değerini yeniden kullanmak hiçbir zaman bir migrasyonu tekrar çalıştırmaz; bunun yerine durumunu `--status <uuid>` ile inceleyin. İsteğe bağlı `[app]` argümanı, incelemeyi veya çalıştırmayı tek bir uygulama takma adıyla sınırlar. `--status`, alındının `state` değeri `succeeded` olmadığı her durumda sıfır olmayan bir çıkış koduyla sonlanır.

`--stack` olmadan, kayıtlı bir stack migrasyon politikası bulunmayan bağımsız bir ekosistemde `omnitron infra migrate [app] [--dry-run]`, `migrate` betiğine sahip çalışma alanı paketlerini çözümler ve bağımlılık sırasına göre her paket için bir kez `pnpm run migrate` çalıştırır. Açıkça belirtilmiş bir `migrate: false` politikası hiçbir zaman çalışma alanı betiklerine düşmez.

Console ve CLI stack tanılaması, yapılandırmaları çalıştırmadan veya bir veritabanı bağlantısı açmadan sahipleri ve program kullanılabilirliğini gösterir. Veritabanı erişimi, şema uyumluluğu ve migrasyon tamamlama ayrı kanıtlar olarak kalır. Çalışma zamanı çalışanları (worker), başlangıçta DDL uygulamak yerine gerekli şemalarını salt okunur çalıştırıcı API'si üzerinden incelemelidir.

## İlk yazma işleminden önce bir geri dönüş sürümünü kontrol edin {#post-write-recovery}

Yeni bir sürümün bir sütun ekleyip bu sütuna yazmaya başladığını varsayın. Daha önce çalışan uygulama artık saklanan satırları anlayamayabilir. Bir prova planlamadan önce yayımlanmış üç sürümü inceleyin.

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

`registeredRoot` değerini mutlak fiziksel yapılandırma dizini olarak, `apps` değerini ise statik yükler (payloads) dâhil olmak üzere tüm yapıt (artifact) takma adlarının eksiksiz listesi olarak sağlayın. Her rol kendi `release`, `manifestSha256`, `storeRoot` ve `sourceRoot` değerlerine ihtiyaç duyar. Yayımlanmış manifest baytlarını ve kayıtlı projeyle aynı yapılandırma önekine sahip temiz bir kaynak kod checkout'unu kullanın.

Bir uyuşmazlık; kayıt dışı dosyaları, eksik kaynakları veya değişmiş sağlama toplamlarını (checksum) ortaya çıkarabilir. Orijinal envanterleri saklayın ve etkilenen rolü inceleyin. `reviewHistoricalMigrationScope`, desteklenen bir paketleyici (packer) için geçmiş üretici sınırını açıklayabilir; ancak dağıtım izni vermez.

Aynı `@omnitron-dev/omnitron/recovery-review` giriş noktası, çevrimdışı yeterlilik (qualification) sırasında kullanılan işleyici kurtarma ve transkript doğrulama yardımcılarını da dışa aktarır:

- `prepareHandlerRecovery(request)` ve `stageHandlerRecoveryInputs(request, staging)`
  üç rol genelinde işleyici değişikliği girdilerini doğrular ve hazırlar (stage).
- `reviewHandlerRecovery(request, proof)` hazırlanan kurtarma planını
  yakalanan tekrar oynatma kanıtına (`HandlerReplayEvidence`) göre denetler.
- `reviewEsbuildInputs(request)` sürüm yapıtları genelinde sabitlenmiş esbuild profili girdilerini
  (`EsbuildProfile`, `EsbuildPins`) doğrular.
- `verifyRecoveryTranscript(input)` kaydedilmiş bir kurtarma transkriptini
  beklenen yeterlilik sonuçlarına (`RecoveryQualificationExpected`) göre doğrular.

Başarılı bir kaynak incelemesi yine de veri uyumluluğu sorusunu açıkta bırakır. Yalıtılmış QA ortamında kurtarma yeterliliği Pipeline'ını çalıştırın, yeni yazma işlemlerini test edin ve geri dönüş sürümünü bu satırlara karşı kontrol edin. Başarılı çalıştırma kimliğini (run ID) ve yoklama commit'ini saklayın (`probeCommit`, hem Console hem de `reviewedDeploymentRecovery` içinde tam küçük harfli 40 karakterli SHA-1 veya 64 karakterli SHA-256 Git OID'lerini kabul eder). Ayrıntılar için [sürüm kanıt gereksinimleri](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/README.md#check-three-issued-releases-offline) belgesine bakın.

## İncelenmiş eklemeli PostgreSQL migrasyonları ve veri sahibi {#reviewed-additive-postgres-migrations}

Sıradan `preserve` ve `seamless` dağıtım denetimleri, migrasyon geçmişine yapılan eklemeleri reddeder. Değişmez etkin sürüm **A** (incumbent), hazırlanmış aday **B** ve ayrı bir hazırlanmış geri dönüş sürümü **C** (B'nin migrasyon geçmişini ve statik dosyalarını paylaşırken B tarafından yazılan verilere hizmet verebilen) genelinde incelenmiş bir eklemeli PostgreSQL migrasyonu uygulamak için, alıcı tarafta bağımsız olarak kurulu bir PostgreSQL veri sahibi (data owner) ile birlikte `pnpm exec xec migrate-release` komutunu kullanın.

### Ön koşullar {#reviewed-additive-prerequisites}

- Tüm yazıcılar (writers) üzerinde harici denetime sahip ayrı uygulama ve
  migrasyon veritabanı oturum açma bilgileri.
- Denetleyici (controller) üzerinde doğrulanmış bir geri yükleme noktası ve denetim depolaması (audit storage).
- İncelenmiş bir Pipeline tanımı tarafından üretilmiş ve kayıt (enrollment) öncesinde
  denetlenmiş, yalıtılmış tam ve kesintiye uğratılmış QA prova kanıtları (tekrar oynatma dâhil).
- Mevcut dağıtımlar, açıkça kaydedilene (enroll) kadar geçerli migrasyon politikalarını
  korur; CLI bir ana makineye (host) veri sahibi kaydedemez.

### Operatör iş akışı {#reviewed-additive-workflow}

1. **Aynı SDK'ya sahip bir geri dönüş sürümü hazırlayın (gerektiğinde):** incelenmiş
   TypeScript işleyici değiştirmelerini commit B üzerine özel bir Git ref'ine
   (`refs/omnitron/recovery/handlers-<review>`) hazırlamak (stage) için
   `pnpm exec xec recovery-handlers --dry-run` (ardından `--review <digest>`) kullanın,
   `xec recovery-export` ile dışa aktarın ve `xec recovery-issue` ile yayımlayın.
   Mevcut (incumbent) geçmiş migrasyon programlarını `@omnitron-dev/omnitron/recovery-review`
   içindeki `reviewRegistryCliRelease` ile bağımsız olarak doğrulayın.
2. **Sürüm kümesini yeterlilikten geçirin:** `pnpm exec xec migrate-release plan`,
   A, B ve C sürümleri ile protocol-3 yoklama commit'i için manuel bir Pipeline tanımı
   yazar (bir işleyici deltası kullanırken `plan`, `enrollment`, `review` ve `apply`
   adımlarının tamamında tutarlı bir şekilde `--approval` ve `--approval-sha256` ekleyin).
3. **Kayıt (enrollment) girdilerini dışa aktarın ve karşılaştırın:** QA Pipeline'ı başarılı
   olduktan sonra, `pnpm exec xec migrate-release enrollment` ana makinenin veri sahibini
   bağlamadan önce yeterlilik özetini (digest) ve sahip parmak izini
   (`deploymentAuthorized: false`) dışa aktarır.
4. **İnceleyin ve uygulayın:** `pnpm exec xec migrate-release review` komutunu çalıştırın,
   döndürülen `digest` değerini inceleyin, ardından `--review <digest>` ve yeni bir
   küçük harfli `--operation-id <uuid>` ile `pnpm exec xec migrate-release apply` komutunu yürütün.

| Sonuç | Anlam |
| --- | --- |
| `accepted` | Aday B doğrulamayı ve kararlı hazır olma durumunu (`3` ardışık sağlıklı pencere) geçti. |
| `returned` | Mevcut sürüm A doğrulanmış özgün şemada devam etti veya geri dönüş sürümü C ilerletilmiş şemada doğrulamayı geçti. |
| `cancelled` | Başlangıç yazıcı bariyeri (writer fence), değişiklik olmadığına dair kanıtla reddedildi. |
| `held` | Kanıtlanmış bir sonraki adım yok; rezervasyonu koruyun ve `xec migrate-release status --operation-id <uuid>` ile inceleyin. |

### Veri sahibi API'si — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review`, kayıtlı alıcılar tarafından kullanılan ana makine tarafı PostgreSQL veri sahibi ilkellerini dışa aktarır (`$OMNITRON_HOME/migration-owner/owner.sock` altında özel bir `0600` Unix soketi üzerinden `OmnitronPreservedDataOwner`):

| Dışa Aktarım | Sorumluluk |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Onaylı bir `MigrationContext` (`qualification`, `layout`), işlem UUID'si, `MigrationDataHost` ve `PostgresMigrationStore` bileşenlerini yerel kimliği doğrulanmış Netron sahip soketine bağlar |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Veritabanları genelinde PostgreSQL yazıcı rollerini sınırlandırır (fence) ve bariyer durumunu okur |
| `PostgresMigrationStore` / `observePostgresMigration` | Kalıcı komut makbuzlarını kaydeder, aylık bölümleri (partition) doğrular ve fiziksel şema/geçmiş durumunu gözlemler |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | İncelenmiş korunan migrasyon geçişlerini yürütür ve kanonik SHA-256 inceleme özetlerini (digest) hesaplar |
| `reviewRegistryCliRelease` | Geçmişte kayıt defteri (registry) tarafından yayımlanmış migrasyon programlarını kaynak, SDK ve kilit dosyası sabitlemelerine (`RegistryCliReleaseRequest`) karşı doğrular |

Hata modları, uzlaştırma kuralları ve kurtarma sınırları için [kurulu veri sahibi sözleşmesi](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/PRESERVED-MIGRATIONS.md) belgesine bakın.

## Programatik kullanım ve sorumluluk sınırları {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)`, CLI'ın yeniden kullanılabilir işlem katmanıdır. Bağlantı temizliğinden sorumludur ve bütünlük bilgilerini döndürür. Doğrudan çalıştırıcılar (runners) `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` ve `adoptChecksums` yöntemlerini sunar. `createMigrationRunnerWithPlugins`, yürütme motorunu değiştirmeden yaşam döngüsü kancaları (hooks) ekler. Çalıştırıcının mevcut bağlantısı üzerinde parametreli SQL için `migrationSqlClient(db)` kullanın. `loadMigrationFiles(directory)`, Node dosya yükleyicisini uyumluluk CLI'ı ile paylaşır ve açıkça dışa aktarılan sağlama toplamlarını korur. `migrationLockKey(databaseName)`, başlangıç kancaları için söz konusu CLI'ın geçmiş kilit kimliğini yeniden üretir; tüm giriş noktalarında aynı kimliği koruyun.

Kysera bağımsız olarak kurulabilir kalır ve kalıcılık (persistence) mekanizmalarının sahibidir. Titan, bağımlılık enjeksiyonunu (DI), bağlantı yaşam döngüsünü ve ortam işlem bağlamını (ambient transaction context) ekler. Omnitron ise operasyonel varsayılanları, komutları ve tanılamaları ekler. Uygulamalar şema değişikliklerinin ve alana özgü veri dönüşümlerinin sahibidir. Console, RPC sonuçlarını tüketir; bir migrasyon motoruna sahip değildir ve hiçbir zaman veritabanı kimlik bilgilerinin sahibi olmaz.

Kurtarma ve bildirim iletimi için [Operasyonel tanılama](diagnostics.md) belgesine bakın.
