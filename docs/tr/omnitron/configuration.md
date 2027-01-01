---
sidebar_position: 7
id: "tr/omnitron/configuration"
slug: "/tr/docs/omnitron/configuration"
title: "Yapılandırma"
description: "omnitron.config.ts, defineEcosystem() ve defineSystem() yapılarının tüm alanları."
locale: "tr"
canonicalId: "omnitron/configuration"
canonicalSha256: "b3bc8daee1cce9d6"
---

# Yapılandırma {#configuration}

Tek bir depo, [birçok yığına sahip tek bir projedir](./projects.md). Paylaşılan uygulama tanımları için kök yapılandırmayı kullanın; ek yapılandırmalar yeni projeler oluşturmadan adlandırılmış yığınlar ekleyebilir.

Omnitron iki dosya tarafından yönetilir:

| Dosya | Amaç | İçe Aktarımlar |
| ----- | ---- | -------------- |
| `omnitron.config.ts` (depo kökü) | **Ekosistem** — hangi uygulamaların bulunduğu, yığınlar, altyapı | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (uygulama başına) | **Sistem** — uygulamanın hangi süreçleri çalıştırdığı | `defineSystem({ ... })` |

Ekosistem, `default` olarak veri veya bir fabrika fonksiyonu dışa aktarır; bootstrap dosyası ise sistem tanımını dışa aktarır. Ekosistem yükleyici, seçilen proje dizininde önce `omnitron.config.ts`, ardından `.js`, ardından `.mjs` dosyasını arar. `loadEcosystemConfigFile` ile açıkça belirli bir dosya seçilebilir. Arka plan servisi (daemon), başlatma sırasında her uygulamanın bootstrap dosyasını okur.

`apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts) referans alınarak doğrulanmıştır.

## `defineEcosystem(config)` — `omnitron.config.ts` {#defineecosystemconfig--omnitronconfigts}

```typescript
import { fileURLToPath } from 'node:url';
import { defineEcosystem } from '@omnitron-dev/omnitron';

export default defineEcosystem({
  project: 'my-monorepo',
  apps: [{
    name: 'api',
    cwd: fileURLToPath(new URL('./apps/api/', import.meta.url)),
    bootstrap: fileURLToPath(new URL('./apps/api/dist/bootstrap.js', import.meta.url)),
  }],
});
```

Yapılandırma bölümleri belirtilmediğinde gözetmen (supervisor), izleme ve günlükleme için varsayılan değerler kullanılır.

### Fabrika fonksiyonları ve güncel yapılandırma okumaları {#factories-and-fresh-configuration-reads}

Eşzamansız (async) bir fabrika fonksiyonu, derleme girdilerini çalışma zamanı gizli anahtarlarından ayırabilir:

```typescript
import { readFile } from 'node:fs/promises';
import { defineEcosystem } from '@omnitron-dev/omnitron';
import type { EcosystemPhase } from '@omnitron-dev/omnitron/config';
import { selectedApplication } from './selected-registration.js';

export default async ({ phase }: { phase: EcosystemPhase }) => defineEcosystem({
  apps: [{
    name: 'api',
    ...selectedApplication,
    ...(phase === 'runtime' && {
      env: { API_TOKEN: (await readFile(new URL('./.local/api-token', import.meta.url), 'utf8')).trim() },
    }),
  }],
});
```

`runtime` varsayılan aşamadır. Standart sürüm oluşturucu `release` aşamasını sağlar; örnekteki belirteci (token) okuması gerekmez. Örnekte seçilen uygulama yine de bir bootstrap, betik veya kesin sürüm referansı bildirmelidir. Derleme girdileri ve içe aktarılan kayıtlar [kaynak kabulü](./releases.md) sürecine dahil olur.

Her okuma işlemi, asıl dosyayı ve tüm yerel içe aktarma grafiğini yeni, kısa ömürlü bir süreçte değerlendirir. Geçişli (transitive) bir içe aktarmada yapılan değişiklik bir sonraki yeniden yüklemede geçerli olur; önceki bir seçimden kalan ESM veya CommonJS önbelleği tutulmaz. TypeScript, `import.meta.url`, `createRequire`, çağıran çalışma dizini ve geçerli ortam değişkenleri normal anlamlarını korur. Göreli uygulama yolları daha sonra yapılandırma dizinine göre sabitlenir; açıkça belirtilen mutlak `cwd` yolu korunur.

Fabrika fonksiyonu yalın bildirimsel nesneler, diziler ve sonlu ilkel (primitive) değerler döndürür. İsteğe bağlı `undefined` değerleri korunur. Sonuç içindeki fonksiyonlar, erişimciler (accessor), sınıf örnekleri, döngüsel referanslar, `symbol` ve `bigint` değerleri sessizce kaldırılmak veya dönüştürülmek yerine reddedilir. Çalıştırılabilir yaşam döngüsü kancalarını (lifecycle hooks) ekosistem sonucuna değil `defineSystem` içine yerleştirin. Bir fabrika fonksiyonu servis başlatmamalı veya denetleyicinin `process.env` değerini değiştirmeye bel bağlamamalıdır; çünkü süreci okuma işleminden sonra sonlanır. Yapılandırma, dosya sistemi ve ağ erişimine sahip güvenilir yürütülebilir kod olmayı sürdürür; bu yalıtım izinleri değil, güncelliği ve yaşam süresini kontrol eder.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` varsayılan olarak 60 saniyedir ve on dakikaya kadar pozitif bir değer kabul eder. Tanım ve ekosistem okumaları aynı alt süreç yaşam döngüsünü kullanır: çağıran taraf sonucu ve sürecin çıkışını bekler, zaman aşımı okuyucu süreci sonlandırır ve üst sürecin bağlantısının kesilmesi bekleyen eşzamansız bir okumayı bitirir. Çıktı özeldir ve 1 MiB ile sınırlıdır; döndürülen veri ise 16 MiB ile sınırlıdır. Hatalar; boyutu sınırlandırılmış ve kimlik bilgileri sansürlenmiş bir neden ve kök sebep bilgisini korur. İçe aktarma çıktısı CLI JSON çıktısını kirletmez.

### Üst düzey alanlar — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Alan             | Tür                                                             | Zorunlu  | Varsayılan                                       |
| ---------------- | --------------------------------------------------------------- | :------: | ------------------------------------------------ |
| `project`        | `string`                                                        |          | —                                                |
| `apps`           | `IEcosystemAppEntry[]`                                          |    ✓     | —                                                |
| `stacks`         | `Record<StackName, IStackConfig>`                               |          | —                                                |
| `infrastructure` | `InfrastructureConfig`                                          |          | —                                                |
| `gateway`        | `{ port?, configDir?, image? }`                                 |          | port `8080`, imaj `openresty/openresty:alpine`   |
| `supervision`    | `{ strategy, maxRestarts, window, backoff }`                    |    ✓     | one_for_one / 5 / 60 000 ms / expo               |
| `monitoring`     | `{ healthCheck, metrics }`                                      |    ✓     | 15 sn / 5 sn                                     |
| `logging`        | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓     | info / 50 MB / 10 / true / 14 gün                |

`StackName`, `'dev' | 'test' | 'staging' | 'prod' | string` türündedir.

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` içindeki her bir girdi:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   ReleaseArtifactReference; // { readonly release: string; readonly manifestSha256: string; readonly app: string }
  releaseEntry?:  string;      // compiled entry path inside an installed release artifact
  requestOnlyEntry?: string;   // compiled request-only entry for shifted-port migration verification
  releaseRoot?:   string;      // physical root directory marking an installed release boundary
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy; // supports afterExhaustion: 'manual' | 'retry'
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  staticCheckoutFiles?: string[]; // exact cwd-relative tracked static browser assets on classic watch:false apps eligible for sdk reattest
  readiness?:     AppReadinessConfig;
}
```

| Alan            | Amaç                                                                      |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Benzersiz uygulama kimliği — tüm CLI komutları tarafından kullanılır      |
| `bootstrap`     | `cwd` dizinine göreli veya mutlak kaynak ya da derlenmiş bootstrap yolu   |
| `script`        | Klasik `main.ts` dosyasının yolu (eski tek süreçli uygulamalar)           |
| `enabled`       | `false` değeri `startAll` sırasında uygulamayı atlar                      |
| `critical`      | `maxRestarts` sınırını aşan çökmeler **arka plan servisini (daemon)** durdurur |
| `dependsOn`     | Bu uygulamayı başlatmadan önce belirtilen uygulamaların sağlıklı (healthy) duruma gelmesini bekler |
| `env`           | Süreç ortam değişkenlerinin üzerine birleştirilen uygulama düzeyi ortam değişkenleri |
| `cwd`           | Göreli yollar için temel dizin; otomatik olarak yapılandırma dosyasının dizinine ayarlanır |
| `restartPolicy` | Ekosistem `supervision` ayarının uygulama bazında geçersiz kılınması (`afterExhaustion: 'manual' \| 'retry'` dahil) |
| `releaseFrom`   | Doğrulanmış bir üretici sürüm yapıtını içe aktaran `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Sürüm destekli uygulamalar için derlenmiş giriş noktası, yalnızca istek doğrulama giriş noktası ve kurulu sınır kök dizini |
| `startupTimeout`| Başarısız sayılmadan önce hazır el sıkışması (ready handshake) için azami ms süresi (varsayılanlar: bootstrap alt süreçleri için `60_000` ms, klasik `script` uygulamaları için `30_000` ms) |
| `watch`         | Geliştirme modu dosya izleme: string=dizin; tam yapılandırma nesnesi; veya `false` |
| `staticCheckoutFiles` | Yalnızca çalışma kopyası üzerinden `omnitron sdk reattest` için uygun olan klasik `watch: false` uygulamalarındaki, `cwd` dizinine göreli izlenen tam statik tarayıcı varlıkları (`.css`, `.png`, `.jpg`/`.jpeg`, `.webp`, `.gif`, `.ico`, `.woff`, `.woff2`) |

Bir ekosistem girdisi tek bir uygulamayı tanımlar. Kopya sayılarını `defineSystem` içindeki tekil süreç girdilerinde `processes[].instances` ile bildirin; klasik bir `script` girdisi tek bir süreç başlatır. Uygulama genelinde geçerli bir `instances` geçersiz kılması yoktur. Mevcut bir yapılandırmadaki birden farklı bir çarpan değeri, sessizce istenenden daha az süreç başlatmak yerine yaşam döngüsü değişikliklerinden önce reddedilir. Çalışma zamanında havuz boyutunu değiştirmek için `omnitron scale <app> <count> --process <pool>` kullanılır ve bu işlem bildirilen topolojiyi yeniden yazmaz.

### `AppReadinessConfig` {#appreadinessconfig}

`probes` alanı benzersiz adlara sahip 1–16 arası kontrol içerir. `intervalMs` (1–300 saniye, varsayılan 5 saniye) sonucun yeniden kullanım süresini sınırlar; `timeoutMs` (100 ms–10 saniye, varsayılan 3 saniye) her HTTP kontrolünün süresini sınırlar. HTTP yoklamaları (probes) `url`, isteğe bağlı başarılı `expectedStatus` ve 1–16 arası birebir eşleşen JSON skaler alanı içeren isteğe bağlı `expect` tanımlar. Klasik uygulama başına bir nabız (heartbeat) yoklaması `cwd` dizinine göreli `file` ve `maxAgeMs` (1 saniye–24 saat) bildirir. Birden fazla alan kontrolünü o raporda birleştirin. Bootstrap uygulamaları tamamlanan işleri `hooks.onHealthCheck` aracılığıyla bildirir. Bkz. [hazır olma ve nabız örnekleri](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Dosya sistemi izleyicisi (watcher) tam yol segmentlerini karşılaştırır: `['test']` bir test dizinini hariç tutar; `['test/**']` bir glob değildir ve hiçbir segmentle eşleşmez. Varsayılanlar `node_modules`, `dist`, `.git` ve test dizinlerini içerir. Önyükleme (bootstrap) kaynak değişiklikleri, çalışma alanı (workspace) kütüphaneleri de dahil olmak üzere derleyicinin içe aktarma (import) grafiğini kullanır. Her iki izleyici modu için [geliştirme reçetesine](./recipes.md) bakın.

İzleme (watch), paylaşılan bir sahip (owner) içindeki bir uygulama politikasıdır. Kurulu sürümler (installed releases), diğer uygulamalar geliştirme modunu kullansa bile hem izleyicilerden hem de kaynak derlemesinden hariç tutulur. `releaseRoot` değerleri kurulu yürütme sınırını işaretler; başlatma makbuzları (launch receipts) ve bütünlük kontrolleri yine de dosyalarını doğrular. Sürüm kabulünü (release admission) atlamak için bir kaynak girdisine `releaseRoot` eklemeyin.

`watch: false`, bir kaynak girdisi için otomatik yeniden derlemeyi ve yeniden başlatmayı bastırır; açık (explicit) bir yeniden başlatma yine de mevcut TypeScript kaynaklarını derler. İzlemeyi devre dışı bırakmak, izleyicinin sonlandırılmasını (disposal) bekler ve sıraya alınmış otomatik yeniden başlatmaları iptal eder. Etkinleştirmek ise devre dışı bırakıldığı sırada yapılan değişiklikleri başka bir düzenleme gerektirmeden uzlaştırır (reconcile).

Bir yeniden başlatma halihazırda durdurma aşamasındayken bir uygulama açıkça yeniden tanımlanırsa, birebir aynı yeniden tanımlama da dahil olmak üzere önceki yeniden başlatma isteği iptal edilir. Uygulama mevcut tanımıyla durdurulmuş halde kalır; onu inceleyin ve açıkça başlatın. Uygulamanın tanımı değişmediğinde, yalnızca küresel izlemeyi devre dışı bırakmak halihazırda kabul edilmiş bir yeniden başlatmanın tamamlanmasına izin verir.

Kurulu bir yığını (stack) durdurmak ve sürdürmek, doğrulanmış sürümünü bu izleme politikasından bağımsız olarak korur. Bu garantiler güncel bir yürütme sahibi (execution owner) gerektirir; yalnızca denetleyiciyi (controller) güncellemek, daha eski bir sahibe halihazırda yüklenmiş olan izleyiciyi değiştiremez.

### `IStackConfig` {#istackconfig}

Bir yığın (stack), bir proje içindeki bir ortamı kapsar. Önyükleme ve otomatik kurtarma, etkinleştirilmiş yığınları birbirinden bağımsız olarak kabul eder: yerel Docker kullanılabilirliği, uzak bağlantıyı veya harici altyapı kullanan yığınları engellemez. Sağlama (provisioning) hataları etkilenen yığına bağlı kalır ve o yığın birden on beş dakikaya kadar kendi üstel geri çekilmesiyle (exponential backoff) yeniden dener. Çalışan ve performansı düşmüş (degraded) yığınlar uygulama gözetimi (supervision) altında kalır; kurtarma işlemi bunları toptan yeniden başlatmaz.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  installedHandoff?:   ManagedHandoff;
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
  capacity?:          StackCapacity; // opt-in shared traffic & replica reserve budget
  release?:           StackReleaseRequirements;
}
```

| Alan              | Etki                                                                                |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — tek ana bilgisayar (host); `remote` — tek uzak ana bilgisayar; `cluster` — çoklu düğüm (multi-node) |
| `infrastructureOwnership` | `stack` (varsayılan) sağlama/göç (migration) işlemlerinin sahibidir; `controller` sahip olmayan üretilmiş bir düğüm tahsisidir; `external` açıkça yapılandırılmış mevcut servisleri kullanır |
| `managedOrigin`   | `controller` tahsisleri için zorunlu kaynak proje/yığın bağlaması; hiçbir zaman bir proje temel adından (basename) çıkarılmaz |
| `watch`           | Yönetilen kaynak uygulamalar için varsayılan `true`; gerektiğinde açıkça devre dışı bırakın |
| `nodes`           | `remote`/`cluster` için: `IStackNode` katılımcılarının listesi                     |
| `infrastructure`  | Ekosistem `infrastructure` ayarının yığın bazında geçersiz kılınması                |
| `settings`        | Konteyner öneki, port ofsetleri, env, günlük (log) düzeyi                          |
| `apps`            | `'all'` veya açık liste — bu yığında hangi ekosistem uygulamalarının çalışacağı     |
| `portRange`       | Yığın servisleri için bu aralık dahilinde otomatik port tahsisi yapın               |
| `serviceOverrides`| Bildirilen altyapının servis bazında geçersiz kılınması (harici bir ana bilgisayara yönlendirme vb.) |
| `capacity`        | `omnitron topology capacity` ve kademeli dağıtım (rolling-deployment) duraklatma kabulü tarafından kullanılan isteğe bağlı `StackCapacity` (`apps`, `peakConnections`, `peakRequestsPerSecond`, `connectionsPerNode`, `requestsPerSecondPerNode`, `headroomPercent`, `reserveNodes`, isteğe bağlı `monthlyCostPerHost`) |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Alıcıya yerel doğrulanmış sürüm kurulum işaretçileri (hiçbir zaman devir/handoff RPC üzerinden sağlanmaz) |

Sahip olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için geçerlidir. Bunlar açık uygulama bağlantı ayarlarını korur, yığın düzeyindeki altyapı bildirimlerini ve `serviceOverrides` ayarlarını reddeder ve diğer yığınlara ait olabilecek ekosistem altyapı varsayılanlarını yok sayar. Gereksinim keşfi, bir düğüme yedek servisler oluşturma veya bunların göç (migration) işlemlerini çalıştırma yetkisi vermez. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  nodeId?: string;                                 // registered node ID; required for clustered lifecycle effects
  host:    string;
  port?:   number;                                 // daemon port; default 9700
  role:    'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:   string[];                               // default 'all'
  ssh?:    { user?; privateKey?; port? };
  label?:  string;
}
```

Her uzak düğüm kendi omnitron daemon'ını (genellikle **slave** olarak) çalıştırır. Master daemon, durum çoğaltmasını (state replication) `OmnitronSync` servisi üzerinden koordine eder.

### `IStackSettings` {#istacksettings}

```typescript
type StackEnvValue = string | { readonly secret: string };

interface IStackSettings {
  redisDbOffset?:              number;   // stack gets non-overlapping Redis DB range
  containerPrefix?:            string;   // default `${project}-${stack}`
  env?:                        Record<string, StackEnvValue>;
  appEnv?:                     Record<string, Record<string, StackEnvValue>>; // per-app env/secret overrides
  logLevel?:                   'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:                { postgres?, redis?, minio? };
  deploymentLeaseWaitSeconds?: number;
  maintenance?:                { noticeSeconds?: number; etaSeconds?: number; disabled?: boolean };
}
```

Port ofsetleri, `dev` ve `staging` yığınlarını aynı ana bilgisayar üzerinde yan yana çalıştırmanıza olanak tanır:

```typescript
stacks: {
  dev:     { type: 'local', settings: { redisDbOffset: 0,  portOffsets: { postgres: 0,  redis: 0,  minio: 0 } } },
  staging: { type: 'local', settings: { redisDbOffset: 5,  portOffsets: { postgres: 10, redis: 10, minio: 10 } } },
}
```

### `supervision` — yeniden başlatma politikası {#supervision--restart-policy}

```typescript
supervision: {
  strategy:     'one_for_one' | 'one_for_all' | 'rest_for_one';
  maxRestarts:  number;
  window:       number;            // ms
  backoff:      IBackoffOptions;   // from titan-pm
}
```

| Strateji        | Davranış                                                           |
| --------------- | ------------------------------------------------------------------ |
| `one_for_one`   | Yalnızca çöken uygulamayı yeniden başlat; diğerleri çalışmaya devam eder |
| `one_for_all`   | Biri çöktüğünde tüm uygulamaları yeniden başlat (atomik yığın yeniden başlatması) |
| `rest_for_one`  | Çöken uygulamayı + ondan sonra başlatılan her uygulamayı yeniden başlat (kademeli düzeltme) |

Varsayılanlar: `one_for_one` / `5` yeniden başlatma / `60 000` ms pencere /
üstel geri çekilme `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Alan                      | Etki                                            |
| ------------------------- | ----------------------------------------------- |
| `healthCheck.interval`    | Yoklamaların (probe) ne sıklıkla çalışacağı (varsayılan 15 sn) |
| `healthCheck.timeout`     | Yoklama başına zaman aşımı sınırı (varsayılan 5 sn) |
| `metrics.interval`        | Örnekleme sıklığı (varsayılan 5 sn)             |
| `metrics.historyMaxAge`   | Kalıcı geçmiş süresi (varsayılan olarak `7d`); süreyi Titan doğrular. Sanal `storageRoots` kullanan yönetilen master'larda `ControllerMetricsStorage` ana bilgisayar rezervlerini korur ve arşivleme sıklığını uyarlar ([gözlemlenebilirlik](./observability.md#virtual-host-reserve-protection)) |
| `metrics.retention`       | Eski sayısal ayar; kalıcı depoyu kontrol etmez  |
| `alertSink`               | Daemon uyarıları için isteğe bağlı Netron teslim hedefi `{ app, service, method, host? }` |

### `logging` {#logging}

```typescript
logging: {
  level:    'info',            // fatal | error | warn | info | debug | trace
  maxSize:  '50mb',            // per-app file size threshold
  maxFiles: 10,                // rotated files to keep
  compress: true,              // gzip rotated files
  databaseRetentionDays: 14,   // age limit for rows in the `logs` table
}
```

`maxSize` ve `maxFiles` diskteki döndürülen (rotated) **dosyaları** sınırlar.
`databaseRetentionDays` ise **tabloyu** sınırlar — farklı bir hata moduna sahip
farklı bir depo olup var olana kadar tablonun hiçbir sınırı yoktu: geliştirme
ana bilgisayarı 13 GB boyutunda `logs` verisine ulaştı. İki hafta, hafta
sonundan kalma bir olayı araştırmak için yeterince uzun ve tablonun diskteki en
büyük şey olmaktan çıkması için yeterince kısadır.

Saklama (retention) satırları siler; dosyayı küçültmez. Postgres serbest
bırakılan sayfaları tablonun içinde tutar ve yeniden kullanır, dolayısıyla
büyümüş bir tablo diskte büyük kalmaya devam eder — `doctor` bunu ayrı olarak
`db.bloated` şeklinde raporlar ve alanı `VACUUM FULL` veya `pg_repack` ile geri
kazanmanızı söyler. Canlı satır sayısından çok daha büyük bir `logs` tablosu,
saklama politikasının çalıştığı ve alanın yalnızca işletim sistemine geri
verilmediği anlamına gelir.

Daemon, aldığı yapılandırmada bu anahtar bulunmadığında saklamayı **kapatır** —
toplayıcı (collector) içinde seçilen yanlış bir varsayılan, kimsenin silinmesini
istemediği geçmişi silebilir. Normal yoldan yüklenen yapılandırmalar yukarıdaki
varsayılanı taşır; elle oluşturulan bir yapılandırma ise taşımaz.

Uygulama bazında geçersiz kılmalar `IAppDefinition.observability.logging` içinde
yer alır (aşağıdaki `defineSystem` bölümüne bakın).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Yapılandırıldığında Omnitron, yığın başına bir OpenResty/Lua ağ geçidi (gateway)
konteyneri sağlar — ters vekil (reverse proxy), bakım modu (Redis üzerinden
yönetilir), hız sınırlama (rate limiting), gelecekteki PoW captcha.

## `defineSystem(definition)` — uygulama bazlı `bootstrap.ts` {#definesystemdefinition--per-app-bootstrapts}

```typescript
import { defineSystem } from '@omnitron-dev/omnitron';

export default defineSystem({
  name:    'api',
  version: '1.0.0',
  processes: [
    {
      name:   'http',
      module: './modules/http.module.js',
      transports: { http: { port: 3000 } },
      health:     { enabled: true },
    },
    {
      name:   'worker',
      module: './modules/worker.module.js',
      instances: 3,
      scaling: { strategy: 'auto', maxInstances: 10, targetCPU: 70 },
    },
  ],
  observability: { metrics: true, logging: { level: 'info' } },
});
```

### Üst düzey alanlar — `IAppDefinition` {#top-level-fields--iappdefinition}

| Alan             | Tür                                                                                                                                 | Zorunlu |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------- | :-----: |
| `name`           | `string`                                                                                                                            |    ✓    |
| `version`        | `string`                                                                                                                            |    ✓    |
| `processes`      | `IProcessEntry[]` — ≥ 1 içermelidir                                                                                                 |    ✓    |
| `requires`       | `IAppRequirements` *(kullanımdan kaldırıldı; `config/default.json` içinde `omnitronConfig.infrastructure` kullanın)*                |         |
| `auth`           | Uygulama düzeyinde kimlik doğrulama yöneticisi / JWT yapılandırması                                                                 |         |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |         |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                        |         |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |         |
| `omnitronConfig` | `OmnitronAppConfig` — bildirimsel altyapı (veritabanı, redis, s3, özel servisler)                                                   |         |
| `env`            | `Record<string, string>`                                                                                                            |         |
| `cwd`            | `string`                                                                                                                            |         |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |         |

### `IProcessEntry` — `defineSystem`'in kalbi {#iprocessentry--the-heart-of-definesystem}

Her girdi tam olarak bir fork oluşturur (veya `instances > 1` olduğunda N fork'tan
oluşan bir havuz).

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
  rateLimit?:      ProcessRateLimit; // shared HTTP + WS TransportRequestLimiter per worker
  auth?:           IAppDefinition['auth'] | false;
  health?:         { enabled?, interval?, timeout?, retries? };
  startupTimeout?: number;     // default 60_000 for bootstrap children (30_000 for classic script apps)
  scaling?:        { strategy?, maxInstances?, targetCPU?, targetMemory?, queueThreshold?, cooldownPeriod? };
  restartPolicy?:  IRestartPolicy;
  env?:            Record<string, string>;
  customRoutes?:   Array<{ method, pattern, handler }>;
  activation?:     'after-ready'; // defers activation via hooks.prepare until all workers & probes pass (single-instance only)
  hooks?:          /* same shape as IAppDefinition.hooks, plus prepare?: (app, signal) => Promise<PreparedOperation> */;
  observability?:  { metrics?, logging? };
}
```

#### Topoloji — süreçler arası servis ağı (service mesh) {#topology--cross-process-service-mesh}

```typescript
processes: [
  // Worker exposes its @Service to other processes:
  { name: 'aggregator', module: './aggregator.module.js',
    topology: { expose: true } },

  // Consumer injects proxies to specific sibling services:
  { name: 'gateway', module: './gateway.module.js',
    topology: { access: ['AggregatorService'] } },
]
```

- `expose: true` — Omnitron, bu süreçten `@Service` üstverisini otomatik olarak
  keşfeder ve uygulamanın özel Netron bağlamına bir proxy kaydeder. Havuzlar yük
  dengelemeli dağıtım kullanır; tekil örnekler mevcut alt süreçlerini takip eder.
- `access: [...]` — bu sürecin ihtiyaç duyduğu Netron servis adlarının listesi.
  Bootstrap, proxy'leri `createToken('topology:{ServiceName}')` altında DI'a
  enjekte eder.

Servis adları tek bir uygulama başlatması içinde çözümlenir. Başka bir projedeki
veya yığındaki aynı adlar bağımsızdır; tek bir uygulama içindeki yinelenen
sağlayıcılar başlatmayı başarısız kılar. Bkz. [uygulama servis izolasyonu](./topology.md#application-service-isolation).

`access`, enjekte edilen kardeş proxy'leri bildirir. Bir uygulamadaki süreçler
uygulamanın özel servis ad alanını paylaşır. Bu kardeşler arasında işletim sistemi
izolasyonu veya metot bazlı yetkilendirme oluşturmaz.

#### Aktarımlar (Transports) {#transports}

```typescript
interface IHttpTransportConfig {
  port: number;
  host?: string;
  cors?: any;
  // ...
}

interface IWebSocketTransportConfig {
  port: number;
  host?: string;
  path?: string;
  // ...
}
```

Netron'u bu belirli süreçten söz konusu protokoller üzerinden dışa açmak için
`transports.http.port` veya `.websocket.port` değerini ayarlayın.

#### Ölçeklendirme (havuz modu, `instances > 1`) {#scaling-pool-mode-instances--1}

```typescript
scaling: {
  strategy:        'auto' | 'fixed',
  maxInstances:    10,
  targetCPU:       70,         // % per instance
  targetMemory:    80,         // % heap
  queueThreshold:  100,        // pending RPC calls before scale-up
  cooldownPeriod:  60_000,
}
```

`auto` stratejisi `titan-pm` otomatik ölçeklendiricisini kullanır — orkestratör
hedeflere göre worker ekler veya kaldırır. `fixed`, yükten bağımsız olarak
bildirilen `instances` sayısını korur.

#### Süreç bazlı kimlik doğrulama {#per-process-auth}

```typescript
processes: [
  // Inherit app-level auth:
  { name: 'http', module: './http.js' },

  // Override:
  { name: 'metrics', module: './metrics.js', auth: false },  // explicitly no auth
  { name: 'admin',   module: './admin.js',
    auth: { jwt: { enabled: true, tokenCacheTtl: 60 } } },
]
```

`auth: false` açıkça devre dışı bırakır; belirtilmezse uygulamanın kimlik
doğrulama ayarını devralır.

### `OmnitronAppConfig` — bildirimsel altyapı (uygulama bazlı `config/default.json`) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

`bootstrap.ts` içinde değil, `config/default.json` içinde `omnitron` anahtarı
altında yer alır:

```json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       { "bucket": "uploads", "quota": "10gb" },
    "services": {
      "discovery":     true,
      "notifications": true
    },
    "infrastructure": {
      "search": {
        "type": "daemon",
        "ports": { "http": 9200 },
        "env":   { "SEARCH_URL": "http://${host}:${port:http}" },
        "docker": { "image": "elasticsearch:8.11.0" }
      }
    }
  }
}
```

| Alan              | Tür                                                           |
| ----------------- | ------------------------------------------------------------- |
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` okunmaz; her uygulama yığının paylaşımlı PostgreSQL konteynerinde kendi veritabanını alır) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` okunmaz; her uygulama atanmış bir DB indeksiyle yığının Redis konteynerini paylaşır) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — özel konteynerler     |

`services`, daemon'ın sizin için sağladığı altyapı yerine sizin adınıza bağladığı
paylaşımlı yetenekleri etkinleştirir:

| Bayrak | Bağladığı bileşen |
| ------ | ----------------- |
| `discovery` | Uygulamayı servis keşfine kaydeder |
| `notifications` | Uygulamayı bildirimler Redis veritabanına bağlar |
| `pricing` | `pricingRedis` — host, port, parola ve **fiyatlandırma uygulamasının kendi Redis veritabanı indeksini** — enjekte eder; böylece bu uygulama fiyat verilerini RPC üzerinden istemek yerine doğrudan kaynaktan okuyabilir |

`pricing`, varlığını bilmeye değer bir seçenektir: tasarım gereği uygulamalar
arasıdır, veritabanı indeksi sizin tarafınızdan yazılmak yerine daemon tarafından
tahsis edilir ve başka hiçbir şey bir uygulamaya diğer bir uygulamanın Redis'ine
bağlantı sağlamaz.

Omnitron bunları okur, eksik altyapıyı sağlar ve çözümlenmiş ortam değişkenlerini
(`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) başlatma sırasında uygulamaya enjekte
eder. Uygulama hiçbir zaman altyapı adreslerini koda sabit (hardcode) olarak yazmaz.

→ Tam referans: [Altyapı](./infrastructure.md).

### Yaşam döngüsü kancaları (Lifecycle hooks) {#lifecycle-hooks}

Uygulama ve süreç düzeyindeki `hooks` aynı yapıya sahiptir:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  prepare?:      (app: any, signal: AbortSignal) => Promise<PreparedOperation>; // required when activation: 'after-ready'
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Süreç düzeyindeki kancalar uygulama düzeyindekileri geçersiz kılar. Şema tutarlılık
kontrolleri için `beforeStart`, etkinleştirmeyi doğrulanmış worker ve probe
hazırlığına bağlamak için (`afterStart` yerine tekil örnekli süreçlerde
`activation: 'after-ready'` ile birlikte) `prepare` (herhangi bir süreç
`activation` bildirdiğinde varsayılan `shutdown.timeout` değeri `15_000` ms /
`PREPARED_SHUTDOWN_MS` olur), önbellek ön ısıtması için `afterStart`, sağlık
probe'una özel kontrolleri yansıtmak için `onHealthCheck` kullanın. Eyleme
geçirilebilir `message` değerleriyle adlandırılmış `checks` döndürün: `details`
gibi keyfi alanlar süreç sağlık sözleşmesinin bir parçası değildir. Daemon hem
CLI hem de Console için kontrol adlarını ve mesajlarını korur. Bkz. [alan hazırlığı](./diagnostics.md#domain-readiness).

### Özel rotalar {#custom-routes}

```typescript
processes: [{
  name: 'http',
  module: './http.module.js',
  transports: { http: { port: 3000 } },
  customRoutes: [
    { method: 'GET', pattern: '/healthz',
      handler: async () => new Response('ok', { status: 200 }) },
    { method: 'POST', pattern: '/webhooks/github',
      handler: async (req) => handleGithub(req) },
  ],
}]
```

Özel rotalar, aynı HTTP aktarımı üzerinde Netron tarafından dışa açılan
servislerin yanında yer alır.

## Daemon yapılandırması — `IDaemonConfig` (proje yapılandırması değil) {#daemon-config--idaemonconfig-not-project-config}

Daemon'ın kendi yapılandırması — yollar, portlar, rol, küme, gizli anahtarlar,
health-monitor — `omnitron.config.ts` içinde **değildir**. Varsayılanlar
yerleşiktir (bkz. [Daemon / yapılandırma varsayılanları](./daemon.md#daemon-configuration)).
Desteklenen örnek politikasını `~/.omnitron/config.json` (veya seçilen
`OMNITRON_HOME`) içinde kalıcı hale getirin. CLI bayrakları ve ortam değişkenleri
yalnızca açıkça dışa vurdukları ayarları geçersiz kılar. Bunlar canlı değişiklikler
değil, başlatma ayarlarıdır.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; effectiveBindHost() defaults to 127.0.0.1 on master, 0.0.0.0 on slave when omitted
  advertiseHost?: string;  // advertised cluster host when different from bind address
  httpPort:    number;     // default 9800
  consoleBindHost?: string; // bind address for Console HTTP/WS listener
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json (legacy import path; live state is data/daemon-state.db)
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, recipientId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  wsMaxPayload?: number;   // max inbound WebSocket frame size in bytes (default 8 MiB)
  ownerRecovery?: { authorityFile: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseBuildConcurrency?: number;
  executionHost?:    { enabled: boolean; directory?: string }; // resident execution owner toggle and state dir
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

Üç ek örnek düzeyi ayar, `IDaemonConfig` üzerinde değil `SavedDaemonConfig`
(`~/.omnitron/config.json`) içinde saklanır: `webapp?: boolean` (Console
sunucusunun otomatik olarak başlatılıp başlatılmayacağı), `releaseStore?: ReleaseStoreConfig`
(S3 uyumlu yapıt deposu `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`)
ve `storageRoots?: StorageRootPolicy` (`omnitron storage roots` tarafından
kaydedilen örnek-yerel dosya sistemi kimlikleri; başlangıçta
`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve
`OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden beslenebilir, hiçbir zaman RPC üzerinden
görünür daemon ayarlarıyla birleştirilmez ve sanal modda yapılandırıldığında
yönetilen master'larda [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)
bileşenini de etkinleştirir).

### Veritabanı yedekleme politikası {#database-backup-policy}

Diğer ayarları ve özel dosya izinlerini koruyarak bu alanı daemon'ın mevcut
`config.json` dosyasıyla birleştirin:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Değer, milisaniye cinsinden en fazla `86400000` (24 saat) olabilen pozitif bir
tam sayıdır. Belirtilmemesi 30 dakikayı seçer. Aynı süre bütçesi akışlar,
sıkıştırma ve dayanıklı dosya yayınlama dahil olmak üzere her yerel veya Docker
PostgreSQL dump ve restore işlemini kapsar. Geçersiz değerler, yedekleme RPC'si
ve zamanlamalar kullanılabilir hale gelmeden önce başlatmayı reddeder. S3 nesne
aktarımları ve Tor arşivleri bu ayarı kullanmaz.

Değiştirilen bir politikayı planlı bir yeniden başlatma veya gözden geçirilmiş bir
[arka uç değişimi](./backend-handoff.md) aracılığıyla yükleyin. Etkin
`databaseTimeoutMs` değerini ve son zamanlanmış geçişi `omnitron backup schedules --json`
ile okuyun. Süre sınırı, büyüyen bir arşivin yazılmasına harcanan zamanı da içerir.
Süre dolduğunda tanılama çıktısı aşamayı ve işlenen arşiv bayt sayısını bildirir.
Bir gzip dump için bu sayı sıkıştırılmış bayt cinsindendir. PostgreSQL,
sıkıştırılmamış aktarım ilerlemesini ayrı olarak raporlar. Süre bütçesini artırırken
depolama alanında arşivin tamamı için yeterli yer bulunduğunu doğrulayın. Bir
restore işlemi zaman aşımına uğramadan önce uygulanan SQL ifadeleri veritabanında
kalabilir. Bkz. [yedekleme ve geri yükleme](./cli.md#backups).

#### Yerel veritabanlarını zamanlanmış dump işlemlerinden hariç tutma {#scheduled-database-exclusions}

0.4.13 kaynağı daemon'ın `config.json` dosyasına `backups.scheduledDatabaseExclusions`
alanını ekler. Bunu tam `project/stack/database` hedeflerinden oluşan bir listeye
ayarlayın. `project/stack` adını taşıyan bir girdi, bu ana bilgisayardaki söz
konusu yığındaki her PostgreSQL veritabanını kapsar. Örneğin, mevcut saatlik
zamanlama diğer veritabanlarını korumaya devam ederken bir geliştirici yeniden
üretilebilir bir önbelleği ve geçici bir çalışma ortamını hariç tutabilir.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Belirtilmemiş veya boş bir liste tüm uygun veritabanlarını dahil eder. Daemon bu
politikayı başlatma sırasında zamanlanmış `all`, `full` ve tek veritabanı
geçişlerine uygular. Kontrol düzlemi, daemon durumu ve diğer kaynak yedeklemeleri
normal kapsamlarını korur. Gözden geçirilmiş bir yeniden başlatma veya arka uç
değişiminin ardından `omnitron backup schedules --json` komutu yüklenen hariç
tutmaları, bunların kapsadığı erişilebilir veritabanlarını ve her geçişte
kaydedilen hariç tutmaları gösterir. Manuel yedekleme ve geri yükleme hâlâ
kaydedilmiş veritabanı kaynağını kullanır. Zamanlanmış rotasyon, hariç tutulan bir
veritabanına ait arşivleri saklar. Ayrıca kaydedilmiş kaynağı bir hariç tutmayla
eşleşebilecek eski arşivleri de korur. Diğer veritabanları normal rotasyonunu
sürdürür.

## Çalışma zamanı DTO'ları (RPC tarafından döndürülen) {#runtime-dtos-returned-by-rpc}

Bu yapılar `omnitron status` JSON çıktısında ve web uygulaması verilerinde görünür.

### `ProcessInfoDto` {#processinfodto}

```typescript
interface ProcessInfoDto {
  name:       string;
  pid:        number | null;
  status:     'stopped' | 'starting' | 'online' | 'stopping' | 'errored' | 'crashed';
  cpu:        number;
  memory:     number;
  uptime:     number;
  restarts:   number;
  instances:  number;
  port:       number | null;
  mode:       'classic' | 'bootstrap';
  critical:   boolean;
  workspace?: string;
  release?:   unknown;
  generation?: string;
  watch?:      SourceWatchReading;   // build state, attempt, accepted & sanitized issue
  processes?: SubProcessInfoDto[];   // bootstrap mode
}
```

### `DaemonStatusDto` {#daemonstatusdto}

```typescript
interface DaemonStatusDto {
  version:      string;
  pid:          number;
  uptime:       number;
  apps:         ProcessInfoDto[];
  totalCpu:     number;
  totalMemory:  number;
  daemonMemory?: number;
  appsMemory?:   number;
  execution?:   unknown;
  build?:       unknown;
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

`src/config/types.ts` içinde tanımlıdır — tam alan yapıları için oraya başvurun
(`AggregatedHealthDto.apps[name]` ayrıca isteğe bağlı `observedAt` alanını içerir).
CLI ve web uygulaması bunları doğrudan tiplendirilmiş `DaemonClient` üzerinden tüketir.

## Doğrulama {#validation}

`defineSystem()`, modül yüklenirken `validateProcessTopology` (ayrıca `@omnitron-dev/omnitron` ve `@omnitron-dev/omnitron/config` paketlerinden de dışa aktarılır) kullanarak eşzamanlı olarak doğrulama yapar:

| Kontrol                                       | Fırlatılan Hata                                 |
| --------------------------------------------- | ----------------------------------------------- |
| `name` eksik veya string değil                | `DefineSystemError`                             |
| `processes` boş                               | `DefineSystemError('At least one process must be defined')` |
| Düz nesne olmayan veya numaralandırılamaz süreç tanımlayıcıları | `DefineSystemError` (`validateProcessTopology`) |
| `name` alanı olmayan süreç                    | `DefineSystemError('Every process must have a name')` |
| `module` alanı olmayan süreç                  | `DefineSystemError('Process X must have a module path')` |
| Yinelenen süreç adı                           | `DefineSystemError('Duplicate process name X')` |
| HTTP portu 1–65535 aralığında tam sayı değil  | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket portu 1–65535 aralığında tam sayı değil | `DefineSystemError('Process X has invalid WebSocket port N')` |
| `instances > 1` iken sabit HTTP/WS portu kullanımı veya çakışan bağlama adresleri (`0.0.0.0`, `[::]`, kanonikleştirilmiş IPv6) | `DefineSystemError` (`validateProcessTopology`) |
| Geçersiz otomatik ölçeklendirme sınırları (`2 <= instances <= maxInstances` koşulu sağlanmalıdır) | `DefineSystemError` (`validateProcessTopology`) |
| `instances > 1` iken `activation: 'after-ready'` kullanımı, `hooks.prepare` eksikliği veya `afterStart` ile birlikte kullanımı | `DefineSystemError` (`validateProcessTopology`) |
| HTTP/WS portu olmayan bir süreçte `rateLimit` kullanımı veya serileştirilemeyen politika | `DefineSystemError` (`validateRateLimits`) |

Geçersiz yapılandırmalar `import('bootstrap.js')` aşamasında başarısız olur — daemon hatayı yüzeye çıkarır ve uygulamayı `errored` olarak işaretler.

## Yükleyici davranışı {#loader-behaviour}

`loader.ts` içindeki `loadEcosystemConfig(cwd)` işlevi, `omnitron.config.ts`, `omnitron.config.js` ve `omnitron.config.mjs` dosyalarını **doğrudan `cwd` içinde** arar — üst dizinlere doğru tarama yapmaz. `omnitron up` çalıştırıldığında çözümleme sırasıyla şunları kontrol eder:

1. Açık `--config <path>` parametresi.
2. Proje kayıt defterinde açık `--project <name>` parametresi.
3. `cwd` ile eşleşen kayıtlı proje (doğrudan `cwd` içindeki `omnitron.config.ts`).
4. İlk kayıtlı proje, ardından `loadEcosystemConfig(cwd)`.

Proje dizinindeki `omnitron.stacks.json` dosyasında saklanan kullanıcı tanımlı yığınlar, `omnitron.config.ts` bildirimlerinin altına birleştirilir (ad çakışmalarında `config.stacks` öncelik alır). `@omnitron-dev/omnitron/config` ayrıca `createOmnitronConfigSchema(z)` (`config/default.json` içindeki `omnitron` bloğu için Zod doğrulayıcısı), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`, `DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` ve `DAEMON_SERVICE_ID` öğelerini dışa aktarır.

`IEcosystemAppEntry` üzerindeki `cwd` alanı, uygulamayı bildiren yapılandırmanın dizinine otomatik olarak ayarlanır — uygulama girdisi içindeki göreceli yollar daemon'ın çalışma dizinine göre değil, proje köküne göre çözümlenir. Manuel olarak geçersiz kılınması nadiren gerekir.

## Önerilen dizin yapısı {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — derlenmiş yapıt
  - `ingest/`
- `infra/`
  - `nginx/` — ağ geçidi yapılandırmaları (ecosystem.gateway tarafından referans alınır)
- `package.json`
:::

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **Gizli bilgileri `omnitron.config.ts` içine koymak.** Bu dosya sürüm kontrolüne dahil edilir. Bunun yerine `omnitron secret set` kullanın ve uygulama içinde `process.env` üzerinden okuyun.
- **Aynı uygulama üzerinde `bootstrap` ve `script` alanlarını birlikte kullanmak.** Birini seçin: yeni kodlar için `bootstrap`, yalnızca eski klasik uygulamalar için `script`.
- **Yığınlar genelinde port numaralarını sabit kodlamak.** Geliştirme ve hazırlık (dev / staging) ortamlarının aynı sunucuda bir arada çalışabilmesi için `portOffsets` kullanın.
- **`topology.expose` olmadan `instances > 1` kullanmak.** Havuz çalışanları, `expose` olmadan kardeş süreçler tarafından görünmez. Ya `expose` ekleyin ya da havuzu kaldırın.
- **Her yerde `critical: true` kullanmak.** Bu durumda herhangi bir çökme daemon'ı durdurur. `critical` seçeneğini yalnızca yokluğu dağıtımı gerçekten geçersiz kılan tek bir uygulama için saklayın.
- **Altyapı eklemek için `config/default.json` dosyasını elle düzenlemek** yerine `OmnitronAppConfig` kullanmak. Şema doğrulamadan geçer — bildirimsel yöntem doğru yoldur.

## Etkileşimli SSH politikası {#interactive-ssh-policy}

`IDaemonConfig.terminal`, programatik olarak bir daemon oluşturulurken veya başlatılırken (`DaemonStartOptions`) `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` ve `disconnectTimeoutMs` alanlarını kabul eder. Bu ayarlar `omnitron.config.ts` dosyasından okunmaz. Bkz. [SSH politikası tablosu ve varsayılanlar](./terminal.md#session-lifetime-and-limits).


## Dosya çalışma alanı dışa aktarımları {#file-workspace-exports}

`~/.omnitron/config.json` içindeki `files` alanı, düğüm başına yönetici dosya erişimini yapılandırır; bu bir proje ekosistemi ayarı değildir. Belirtilmemesi halinde daemon işletim sistemi izinleri dahilinde `/` dosya sistemini dışa açar. Dışa aktarımları devre dışı bırakmak için `enabled: false` veya `roots: []` ayarlayın. Açıkça tanımlanmış bir `roots` dizisi, varsayılanın yerine `{ id, label, path, readOnly? }` girdilerini koyar. Yapılandırma örnekleri ve sınırlar için bkz. [Dosya çalışma alanı](./files.md#configure-access-per-node).

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — bu yapılandırmaların neleri yönettiği
- [Daemon](./daemon.md) — kendi yapılandırması ve yaşam döngüsü
- [Orkestratör](./orchestrator.md) — `defineSystem` yapısının başlatma sırasında neye dönüştüğü
- [Altyapı](./infrastructure.md) — `OmnitronAppConfig` derinlemesine inceleme
- [CLI](./cli.md) — bu yapılandırmayı okuyan komutlar
