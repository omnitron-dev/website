---
id: "tr/omnitron/migrations"
slug: "/tr/docs/omnitron/migrations"
title: "Veritabanı göçleri"
description: "Paylaşılan Omnitron API'si ve CLI aracılığıyla veritabanı göçlerini tanımlayın, inceleyin ve çalıştırın."
locale: "tr"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# Veritabanı göçleri {#database-migrations}

Göç tanımları, çalıştırılması ve incelenmesi için `@omnitron-dev/omnitron/migration` modülünü kullanın. `omnitron migrate` komutu da aynı API'yi kullanır. Uygulamaların ayrı bir Kysera bağımlılığına veya ikinci bir göç CLI'ına ihtiyacı yoktur.

## Tek bir yapılandırmayla başlayın {#start-with-one-configuration}

Omnitron'u ve uygulamanızın kullandığı sürücüyü yükleyin. Bu PostgreSQL örneği dar kapsamlı bir bağdaştırıcı üzerinden bir havuz ödünç alır; Titan DI'ı başlatmaz veya arka plan servisini ayağa kaldırmaz.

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

`--config path/to/config.ts` başka bir yapılandırma seçer. Varsayılan komut `status` şeklindedir; inceleme işlemi hiçbir zaman göç uygulamaz. `--daemon` açıkça arka plan servisinin kayıt defterini ve veritabanını seçer; `--config` ile birlikte kullanılamaz. `--to NAME` kapsayıcı bir ön ek uygular; `--steps N` yalnızca `down` için geçerlidir. Geçersiz veya çakışan argümanlar veritabanı açılmadan önce hata verir.

`verify`, değişmiş tanımlar, eksik dosyalar **veya bilinmeyen sağlama toplamları** durumunda 2 çıkış koduyla sonlanır. Başarılı bir işlem 0 çıkış koduyla tamamlanır; diğer hatalar sıfır olmayan bir çıkış kodu döndürür ve hata nedenini ile kurtarma rehberliğini içerir. JSON çıktısı standart Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }` sözleşmesini kullanır.

Doğrudan CLI üzerinden göç yazma işlemleri bağımsız yaşam döngüsü yetkisi gerektirir. Kayıtlı bir denetleyici üzerinde, arka plan servisi şema değişiklikleri için [arka uç şema planını](./cli.md#backend-replacement) kullanın. Paket göç betikleri sağlayan bağımsız bir ekosistemde `omnitron infra migrate --dry-run` çözümlenen paketleri bağımlılık sırasına göre listeler.

## Garantiler ve sınırlar {#guarantees-and-limits}

| Mekanizma | Davranış |
| --- | --- |
| Çalıştırma | CLI ve Titan uyumluluk API'leri dahil tek motorun sahibi Kysera'dır |
| PostgreSQL kilitleme | Sabitlenmiş tek bir bağlantı danışma kilidini tutar ve göçleri çalıştırır; tek bağlantılı bir havuz yeterlidir |
| Varsayılan atomiklik | Her göç gövdesi, geçmiş satırı ve sağlama toplamı birlikte işlenir (commit) |
| Toplu atomiklik | `transactionMode: 'batch'` tüm işlemi birlikte işler; işlem (transaction) desteği ve hatada durma gerektirir |
| İnceleme | `status`, `inspect` ve deneme çalıştırmaları tablo oluşturmaz veya geçmişi devralmaz |
| Bütünlük | SQL tanımlarının içerik özetleri vardır; keyfi geri çağırma işlevleri kararlı bir `checksum` sağlamalıdır |
| Geri alma | Eksik tanımlar veya eksik `down` işleyicileri, herhangi bir geri alma başlamadan önce tüm planı reddeder |
| Yeniden deneme | Belirsiz bir bağlantı hatasından sonra körü körüne yeniden deneme yapılmaz; önce kalıcı geçmiş incelenir |
| Temizleme | Komutlar sahip oldukları bağlantıları kapatır ve hem işlem hem de temizleme hatalarını korur |

Yeni arka plan servisi PostgreSQL ve yerel SQLite göç çalıştırmaları, sağlama toplamlarını aynı motor üzerinden kaydeder. Eski yordamsal arka plan servisi tanımları, CI'da değişmez kaynak dosyalarına karşı doğrulanan bildirilmiş SHA-256 kaynak özetleri taşır; derleme ve kurulum yolları bunları değiştirmez. Yeni SQL tanımları ise özetlerini doğrudan SQL'den türetmek için `defineSqlMigration` kullanır.

Temiz bir veritabanı `omnitron --json migrate up --daemon` ve ardından `omnitron --json migrate verify --daemon` komutlarından başarıyla geçmelidir. Sağlama toplamı olmayan eski günlük satırları `unverified` olarak kalır: ne inceleme ne de yeni bir `up` çalıştırması geriye dönük bütünlük üretir ya da kayıtlı çalıştırma zamanlarını değiştirir. Bir sağlama toplamı bildirimi eklendiğinde mevcut göç gövdeleri ve geçmişi yeniden yazılmaz. Arka plan servisini bu bildirimlerle güncellemek, [denetlenen üstveri geçişini](./backend-handoff.md#checksum-metadata-on-existing-migrations) destekleyen bir guardian gerektirir. Aday CLI, yaşam döngüsü durumunu değiştirmeden önce eski bir guardian sürümünü raporlar; bu durum, şema göçü uygulamaktan veya geçmiş karma değerlerini devralmaktan ayrıdır.

PostgreSQL ve SQLite işlemsel şema değişikliklerini destekler. MySQL DDL örtük olarak commit edebildiğinden toplu kip MySQL'i reddeder. SQLite süreçler arası bir danışma kilidine sahip değildir: eşzamanlı yazıcılar meşgul hatasıyla başarısız olabilir. Dağıtımları sıraya koyun ve bu hatayı açıkça ele alın. Bir sürücü havuzunun sahibi olan süreç, reddedilen sorgu promise'lerinin yanı sıra asenkron hata olaylarını da izlemelidir.

Toplu kip, çağıranın sahip olduğu bir işlemi değil, kök veritabanı tanıtıcısını alır. Eklenti tamamlama kancaları toplu işlem commit edildikten sonra çalışır. `MigrationHookError.applied`, gözlemcisi başarısız olsa bile veritabanı değişikliğinin commit edildiği anlamına gelir: bir gözlemciyi onarmak için göç gövdesini yeniden çalıştırmayın.

## Mevcut bir uygulamayı uyarlama {#adopt-an-existing-application}

Dağıtılmış günlüğü, sürüm adlarını, sağlama toplamı kodlamasını ve kilit kimliğini koruyun. İkinci bir günlük oluşturmayın veya tabloların varlığından çalıştırma çıkarımı yapmayın.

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

Metin tabanlı kilit kimlikleri, daha önce `pg_advisory_xact_lock(hashtext(...))` kullanan uygulamalarla uyumlu şekilde PostgreSQL `hashtext` işlevini kullanır. Sıralı dağıtım sırasında bu kimliği değiştirmeden koruyun. Yeni uygulamalar satır içi sağlama toplamı ve monotonik bir `execution_order` kullanır; mevcut günlükler ise kendi gerçek düzenlerini açıkça seçmelidir. Bağdaştırıcı, var olmayan bir sıralama sütunu istendiğinde bunu reddeder. PostgreSQL geçmiş araması bağlantının `search_path` değerini izler; açıkça belirtilen `schema` günlüğü o şemaya sabitler. Yapılandırılmış bir sağlama toplamı yan tablosu yalnızca yazma işlemlerinde oluşturulur; inceleme bunu hiçbir zaman oluşturmaz. Özel `MigrationHistory` yöntemleri; çalıştırma, işlem veya kilitleme mantığını yeniden yazmaya gerek kalmadan mevcut depolama kısıtlamalarını destekler.

Sağlama toplamı olmayan bir geçmiş satırı **doğrulanmamıştır**, kaynağın değişmediğinin kanıtı değildir. Uygulanan yapıtları gözden geçirdikten sonra çalıştırıcının açık `adoptChecksums()` veya `baseline(names)` API'lerini kullanın. Her ikisi de göç kilidini alır; hiçbiri mevcut bir özetin üzerine yazmaz. Bir taban çizgisi, göç gövdesini çalıştırmadan yürütmeyi kaydeder; bu nedenle şemanın zaten eşleştiğine dair kanıt gerektirir.

`createHardenedRunner` ve `runMigrationCli`, mevcut dağıtımlar için önceki Titan günlüğünü, kilidini ve işlev-kaynağı sağlama toplamı biçimini korur. İlk kullanımda güven ve geri alma sapması davranışları uyumluluk ilkeleri olarak kalır; yeni uygulamalar `createMigrationRunner` kullanmalıdır. Eski hata kurucuları `LegacyMigrationLockError` ve `LegacyMigrationChecksumError` olarak dışa aktarılır.

## Yığın sahipliğindeki göçler {#stack-owned-migrations}

Bir veritabanı bağımlılığı şema değişiklikleri için yetki vermez. Uygulama takma adıyla tek bir göç sahibi bildirin; veritabanı adı ve paket dizini farklı olabilir:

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

Tek bir bağlama, dizi yerine bir nesne olabilir. `MigrationBinding` türü `@omnitron-dev/omnitron` üzerinden dışa aktarılır. Her modül, yukarıda gösterilen mevcut `defineMigrationConfig` yapılandırmasını dışa aktarır. Geçmiş bağdaştırıcısı, sağlama toplamı kodlaması ve kilidi bağımsız kalır; dizi, birleştirilmiş bir günlüğü değil çalıştırma sırasını belirtir.

`config`, uygulamanın bildirilen `cwd` yoluna göredir. Normal paket derlemesi, derlenmiş yükünün içinde `releaseConfig` çıktısı üretmelidir. Seçilen yerel sürümler ve uzak dağıtımlar, doğrulanan yapıtın tam olarak o üyesini kullanır. Eksik, değişmiş veya kapsam dışına taşan üyeler çalıştırmayı reddeder; içe aktarılan bir takma ad, üretici paketini korur. Bir kaynak kod deposuna veya başka bir göç çalıştırıcısına geri dönüş yapılmaz.

Aynı normalleştirilmiş plan; yerel başlatmayı, uzak dağıtımı ve tanılama sürecini yönetir. Sağlama öncesinde yerel yığın; sahipliği, yolları ve çözümlenmiş bağlantı hedeflerini doğrular. İlk göç bağlantısından önce her yapılandırma içe aktarılır ve tanımları yalıtılmış bir alt süreçte çözümlenir. Tanım fabrikaları yalnızca tanımları yüklemelidir; bağlantı oluşturma sorumluluğu `connect()` işlevine aittir. Ardından çalıştırma işlemi, uygulamanın kendi SDK'sından `executeMigrationOperation` kullanarak gerçekleşir. SQL ve bağlantı geri çağırmaları çalışma zamanında yine de başarısız olabilir; ön kontrol, bir göçün başarılı olacağının kanıtı değildir.

Bir yapılandırma, TLS ve oturum seçenekleri dahil olmak üzere tam çözümlenmiş `DATABASE_URL` değerini alır. Veritabanı yolu bildirilen veritabanıyla eşleşmelidir. Sorgu seçenekleri URL'nin ana makinesini, bağlantı noktasını, veritabanını veya kimlik bilgilerini değiştiremez. Aynı çözümlenmiş hedefin çakışan sahipleri planı reddeder. Yönetilen kasa çözümlemesi yığının mevcut ortam sözleşmesinin bir parçası olarak kalır; gizli bilgiler hiçbir zaman komut argümanı olarak taşınmaz.

Göç hazırlığı, göç sahiplerini seçmeden önce `settings.appEnv` ayarını yığındaki her uygulamaya karşı doğrular. Göç yapmayan uygulamaların kendi ortam geçersiz kılmaları olabilir; bilinmeyen bir uygulama adı yine de planı reddeder. Seçilen her göç çalıştırıcısı, diğer yığın üyelerinin ortamını değil, yönetilen gizli bilgiler dahil yalnızca kendi çözümlenmiş uygulama ortamını alır.

Herhangi biri çalıştırılmadan önce istenen tüm programlar hazırlanır. Başarısız bir göç, aday uygulamanın etkinleştirilmesini engeller ve kesintiye uğrayan bir göç hiçbir zaman otomatik olarak yeniden denenmez. Önceden commit edilmiş kayıt defterleri commit edilmiş olarak kalır: kayıt defterleri veya veritabanları arasında genel bir işlem yoktur. Nasıl devam edileceğine karar vermeden önce uyumlu şema değişiklikleri, yedekler ve `status`/`verify` komutlarını kullanın.

Uzak yığınlardaki açık göç sahipleri, tüketicilerden önce işlenen tek ve belirsizliğe yer bırakmayan bir düğümde yer almalıdır. Farklı düğümlere dağılmış birden fazla sahip sağlama öncesinde reddedilir: mevcut dağıtım yolunda genel bir göç bariyeri yoktur. Çoğaltılmış bir uygulama sessizce rastgele bir göç sahibine indirgenmez.

### Mevcut betikler {#existing-scripts}

`migrate: true`, uygulama takma adı olarak veritabanı adını kullanacak şekilde geleneksel `src/database/migrate.ts` → `dist/database/migrate.js` programını korur. Bu uyumluluk yazımı için belirtilmeyen veya kök olan `cwd` değeri `apps/<database>` olarak kalır; bildirilen başka bir `cwd` öncelik kazanır. Betik, `DATABASE_URL` ve özgün üreticinin uygulama ön ekli bağlantı alanlarını alır. Bu eski sözleşme URL sorgu seçeneklerini koruyamaz; TLS veya yönlendirme ayarlarını düşürmek yerine bunları reddeder. Çalıştırmayı hiçbir zaman kontrol etmemiş olan `migrationDir`, açık bir bağlama bildirilmesi yönünde bir çözüm önerisiyle reddedilir.

Açık onay olmaması veya `false` olması göç yapılmayacağı anlamına gelir. Uzak düğümler artık `DATABASE_URL` değerinden veya geleneksel bir betiğin varlığından izin çıkarımı yapmaz. Eski boole bağlamaları her düğümün yerel veritabanını tanımlar; paylaşılan bir veritabanı için açık bir sahip kullanın. Sahip olmayan düğüm tahsisleri hiçbir zaman denetleyicisinin servislerini sağlamaz veya göç ettirmez.

### Önizleme ve tanılama {#preview-and-diagnosis}

Kayıtlı bir yığın için göçler, arka plan servisinin `OmnitronProject` inceleme ve çalıştırma sözleşmesi (`reviewStackMigrations`, `migrateStack`, `getStackMigration`) üzerinden yürütülür:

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

`--dry-run`, `--status` ya da hem `--review <sha256>` hem `--request-id <uuid>` olmadan yalın biçimde çalıştırılan `omnitron infra migrate --stack <project>/<stack>`, herhangi bir veritabanı bağlantısı açılmadan önce reddedilir. Mevcut bir `--request-id` değerinin yeniden kullanılması hiçbir zaman göçü tekrar çalıştırmaz; bunun yerine durumunu `--status <uuid>` ile inceleyin. İsteğe bağlı `[app]` incelemeyi veya çalıştırmayı tek bir uygulama takma adıyla daraltır. `--status`, makbuzun `state` değeri `succeeded` olmadığı sürece sıfır olmayan bir kodla çıkar.

`--stack` olmadan, kayıtlı bir yığın göç politikası bulunmayan bağımsız bir ekosistemde `omnitron infra migrate [app] [--dry-run]`, `migrate` betiğine sahip çalışma alanı paketlerini çözümler ve bağımlılık sırasına göre paket başına bir kez `pnpm run migrate` çalıştırır. Açık bir `migrate: false` politikası hiçbir zaman çalışma alanı betiklerine devredilmez.

Console ve CLI yığın tanılaması, yapılandırmaları çalıştırmadan veya bir veritabanı bağlantısı açmadan sahipleri ve program erişilebilirliğini gösterir. Veritabanı erişimi, şema uyumluluğu ve göçün tamamlanması ayrı kanıtlar olarak kalır. Çalışma zamanı çalışanları, başlangıçta DDL uygulamak yerine gerekli şemayı salt okunur çalıştırıcı API'si üzerinden incelemelidir.

## İlk yazma işleminden önce geri dönüş sürümünü kontrol etme {#post-write-recovery}

Yeni bir sürümün bir sütun eklediğini ve bu sütuna yazmaya başladığını varsayın.
Önceden çalışan uygulama, depolanan satırları artık anlamayabilir. Bir prova
planlamadan önce yayımlanmış üç sürümü gözden geçirin.

| Rol | Soru |
| --- | --- |
| `incumbent` | Şu anda trafiğe hangi sürüm hizmet veriyor? |
| `candidate` | Önerilen sürüm hangi geçiş dosyalarını ekliyor? |
| `recovery` | Yazma işlemleri başladıktan sonra bu geçmişi hangi geri dönüş sürümü koruyabilir? |

Sunucu tarafındaki `@omnitron-dev/omnitron/recovery-review` giriş noktası yerel
Git kaynaklarını, manifestoları ve arşivleri okur. Bu yardımcı işlev, QA
ortamında incelenecek geçiş yollarını döndürür.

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

`registeredRoot` değerini mutlak fiziksel yapılandırma dizini olarak, `apps`
değerini ise statik yükler dahil tüm yapıt takma adlarının eksiksiz listesi
olarak sağlayın. Her rolün kendi `release`, `manifestSha256`, `storeRoot` ve
`sourceRoot` değerlerine ihtiyacı vardır. Yayımlanmış manifesto baytlarını ve
kayıtlı projeyle aynı yapılandırma önekine sahip temiz bir kaynak kopyasını
kullanın.

Bir uyuşmazlık; kaydedilmemiş dosyaları, eksik kaynakları veya değişmiş
sağlama toplamlarını ortaya çıkarabilir. Orijinal envanterleri saklayın ve
etkilenen rolü inceleyin. `reviewHistoricalMigrationScope`, desteklenen bir
paketleyici için tarihsel üretici sınırını açıklayabilir; ancak dağıtım izni
vermez.

Aynı `@omnitron-dev/omnitron/recovery-review` giriş noktası, çevrimdışı
yeterlilik sırasında kullanılan işleyici kurtarma ve transkript doğrulama
yardımcı işlevlerini de dışa aktarır:

- `prepareHandlerRecovery(request)` ve `stageHandlerRecoveryInputs(request, staging)`
  üç rol genelinde işleyici değişikliği girdilerini doğrular ve hazırlar.
- `reviewHandlerRecovery(request, proof)` hazırlanan kurtarma planını
  yakalanan yeniden oynatma kanıtına (`HandlerReplayEvidence`) göre denetler.
- `reviewEsbuildInputs(request)` sürüm yapıtları genelinde sabitlenmiş esbuild
  profil girdilerini (`EsbuildProfile`, `EsbuildPins`) doğrular.
- `verifyRecoveryTranscript(input)` kaydedilmiş bir kurtarma transkriptini
  beklenen yeterlilik sonuçlarına (`RecoveryQualificationExpected`) göre doğrular.

Başarılı bir kaynak incelemesi bile veri uyumluluğu sorusunu açık bırakır.
Yalıtılmış QA ortamında kurtarma yeterliliği Pipeline'ını çalıştırın, yeni
yazma işlemlerini test edin ve geri dönüş sürümünü bu satırlara karşı doğrulayın.
Başarılı çalıştırma kimliğini ve yoklama commit'ini saklayın. Ayrıntılar için
[sürüm kanıtı gereksinimlerine](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline) bakın.

## Programatik kullanım ve sorumluluk sınırları {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)`, CLI'nin yeniden kullanılabilir işlem
katmanıdır. Bağlantı temizleme sorumluluğunu üstlenir ve bütünlük bilgilerini
döndürür. Doğrudan çalıştırıcılar `up`, `upTo`, `down`, `reset`, `inspect`,
`baseline` ve `adoptChecksums` yöntemlerini sunar. `createMigrationRunnerWithPlugins`,
yürütme motorunu değiştirmeden yaşam döngüsü kancaları ekler. Çalıştırıcının
geçerli bağlantısı üzerinde parametreli SQL için `migrationSqlClient(db)` kullanın.
`loadMigrationFiles(directory)`, Node dosya yükleyicisini uyumluluk CLI'ı ile
paylaşır ve açıkça dışa aktarılmış sağlama toplamlarını korur.
`migrationLockKey(databaseName)`, başlangıç kancaları için söz konusu CLI'ın
tarihsel kilit kimliğini yeniden üretir; tüm giriş noktalarında aynı kimliği
koruyun.

Kysera bağımsız olarak kurulabilir kalır ve kalıcılık mekanizmalarını yönetir.
Titan; bağımlılık enjeksiyonu (DI), bağlantı yaşam döngüsü ve ortam işlem
bağlamı ekler. Omnitron; operasyonel varsayılanları, komutları ve tanılamayı
ekler. Şema değişiklikleri ve alana özgü veri dönüşümleri uygulamaların
sorumluluğundadır. Console, RPC sonuçlarını tüketir; bir geçiş motoruna sahip
değildir ve hiçbir zaman veritabanı kimlik bilgilerini barındırmaz.

Kurtarma ve bildirim iletimi için [Operasyonel tanılama](diagnostics.md) belgesine bakın.
