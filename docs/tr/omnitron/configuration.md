---
sidebar_position: 7
id: "tr/omnitron/configuration"
slug: "/tr/docs/omnitron/configuration"
title: "Yapılandırma"
description: "omnitron.config.ts, defineEcosystem() ve defineSystem() yapılarının tüm alanları."
locale: "tr"
canonicalId: "omnitron/configuration"
canonicalSha256: "d5285bb2ba1846db"
---

# Yapılandırma {#configuration}

Tek bir depo, [birçok yığına sahip tek bir projedir](./projects.md). Paylaşılan uygulama tanımları için kök yapılandırmayı kullanın; ek yapılandırmalar yeni projeler oluşturmadan adlandırılmış yığınlar ekleyebilir.

Omnitron iki dosya tarafından yönlendirilir:

| Dosya | Amaç | İçe Aktarımlar |
| ---- | ------- | ------- |
| `omnitron.config.ts` (depo kökü) | **Ekosistem** — hangi uygulamaların bulunduğu, yığınlar, altyapı | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (uygulama başına) | **Sistem** — uygulamanın hangi süreçleri çalıştırdığı | `defineSystem({ ... })` |

Ekosistem, veriyi veya bir fabrika fonksiyonunu `default` olarak dışa aktarır; bootstrap ise sistem tanımını dışa aktarır. Ekosistem yükleyici, seçilen proje dizininde önce `omnitron.config.ts`, ardından `.js`, sonra `.mjs` dosyalarını kontrol eder. `loadEcosystemConfigFile` ile açıkça belirli bir dosya seçilebilir. Arka plan servisi (daemon), başlangıçta her uygulamanın bootstrap dosyasını okur.

`apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts) karşısında doğrulanmıştır.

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

Yapılandırma bölümleri belirtilmediğinde gözetmen (supervisor), izleme ve günlükleme varsayılan değerlerini kullanır.

### Fabrikalar ve güncel yapılandırma okumaları {#factories-and-fresh-configuration-reads}

Asenkron bir fabrika, derleme girdilerini çalışma zamanı gizli anahtarlarından ayırabilir:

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

`runtime` varsayılan aşamadır. Standart sürüm derleyicisi `release` değerini sağlar; örneğin belirtecini (token) okumasına gerek yoktur. Örnekte seçilen uygulama yine de bir bootstrap, betik veya tam bir sürüm referansı bildirmelidir. Derleme girdileri ve içe aktarılan kayıtlar [kaynak kabulü](./releases.md) sürecine katılır.

Her okuma, asıl dosyayı ve tüm yerel içe aktarma grafiğini yeni, kısa ömürlü bir süreçte değerlendirir. Geçişli (transitive) bir içe aktarmada yapılan değişiklik bir sonraki yeniden yüklemede geçerli olur; önceki bir seçimden kalan herhangi bir ESM veya CommonJS önbelleği tutulmaz. TypeScript, `import.meta.url`, `createRequire`, çağrıyı yapan çalışma dizini ve mevcut ortam değişkenleri normal anlamlarını korur. Göreli uygulama yolları daha sonra yapılandırma dizinine bağlanır; açıkça belirtilen mutlak bir `cwd` ise olduğu gibi korunur.

Fabrika; düz bildirimsel nesneler, diziler ve sonlu ilkel değerler döndürür. İsteğe bağlı `undefined` değerleri korunur. Sonuç içindeki fonksiyonlar, erişimciler (accessor), sınıf örnekleri, döngüler, semboller ve bigint değerleri sessizce kaldırılmak veya dönüştürülmek yerine reddedilir. Çalıştırılabilir yaşam döngüsü kancalarını ekosistem sonucuna değil `defineSystem` içine koyun. Bir fabrika servis başlatmamalı veya denetleyicinin `process.env` değerini değiştirmeye bel bağlamamalıdır: okuma işleminden sonra kendi süreci sonlanır. Yapılandırma, dosya sistemi ve ağ erişimine sahip güvenilir çalıştırılabilir kod olmaya devam eder; bu yalıtım izinleri değil, tazeliği ve yaşam süresini kontrol eder.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` varsayılan olarak 60 saniyedir ve on dakikaya kadar pozitif bir değeri kabul eder. Tanım ve ekosistem okumaları aynı alt süreç yaşam döngüsünü kullanır: çağıran taraf sonucu ve sürecin sonlanmasını bekler, zaman aşımı okuyucuyu sonlandırır ve üst sürecin bağlantısının kesilmesi bekleyen asenkron bir okumayı bitirir. Çıktı özeldir ve 1 MiB ile sınırlıdır; döndürülen veri ise 16 MiB ile sınırlıdır. Hatalar sınırlandırılmış ve kimlik bilgileri sansürlenmiş bir neden ile sebep bilgisini korur. İçe aktarma çıktısı CLI JSON çıktısını kirletmez.

### Üst düzey alanlar — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Alan           | Tür                                                        | Zorunlu  | Varsayılan                           |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`, image `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |    ✓     | one_for_one / 5 / 60 000 ms / expo   |
| `monitoring`   | `{ healthCheck, metrics }`                                 |    ✓     | 15 sn / 5 sn                         |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓     | info / 50 MB / 10 / true / 14 gün    |

`StackName` türü `'dev' | 'test' | 'staging' | 'prod' | string` şeklindedir.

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
  readiness?:     AppReadinessConfig;
}
```

| Alan            | Amaç                                                                      |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Benzersiz uygulama kimliği — her CLI komutu tarafından kullanılır         |
| `bootstrap`     | `cwd` göreli veya mutlak kaynak ya da derlenmiş bootstrap yolu            |
| `script`        | Klasik bir `main.ts` dosyasının yolu (eski tek süreçli uygulamalar)       |
| `enabled`       | `false` değeri `startAll` sırasında atlanmasını sağlar                    |
| `critical`      | `maxRestarts` sınırını aşan çökmeler **arka plan servisini (daemon)** durdurur |
| `dependsOn`     | Bu uygulamayı başlatmadan önce belirtilen uygulamaların sağlıklı olmasını bekler |
| `env`           | Süreç ortam değişkenlerinin üzerine birleştirilen uygulama düzeyi ortam değişkenleri |
| `cwd`           | Göreli yollar için temel dizin; otomatik olarak yapılandırmanın dizinine ayarlanır |
| `restartPolicy` | Ekosistem `supervision` ayarının uygulama bazında geçersiz kılınması (`afterExhaustion: 'manual' \| 'retry'` dahil) |
| `releaseFrom`   | Doğrulanmış bir üretici sürüm yapıtını içe aktaran `ReleaseArtifactReference` (`{ release, manifestSha256, app }`) |
| `releaseEntry` / `requestOnlyEntry` / `releaseRoot` | Sürüm destekli uygulamalar için derlenmiş giriş noktası, yalnızca istek doğrulama giriş noktası ve kurulu sınır kökü |
| `startupTimeout`| Başarısız sayılmadan önce hazır olma el sıkışması için azami ms süresi (varsayılanlar: bootstrap alt süreçleri için `60_000` ms, klasik `script` uygulamaları için `30_000` ms) |
| `watch`         | Geliştirme modu dosya izleme: string=dizin; tam yapılandırma; veya `false` |

Bir ekosistem girdisi tek bir uygulamayı tanımlar. Kopya sayılarını `processes[].instances` ile tekil `defineSystem` süreç girdilerinde bildirin; klasik bir `script` girdisi tek bir süreç başlatır. Uygulama genelinde geçerli bir `instances` geçersiz kılması yoktur. Mevcut bir yapılandırmadaki birim dışı (birden farklı) bir çarpan, istenenden daha az süreci sessizce başlatmak yerine yaşam döngüsü değişikliklerinden önce reddedilir. Çalışma zamanında havuz boyutunu yeniden ayarlamak için `omnitron scale <app> <count> --process <pool>` komutu kullanılır ve bu işlem bildirilen topolojiyi yeniden yazmaz.

### `AppReadinessConfig` {#appreadinessconfig}

`probes`, benzersiz olarak adlandırılmış 1–16 adet denetim içerir. `intervalMs` (1–300 saniye, varsayılan 5 saniye) sonuçların yeniden kullanım süresini sınırlar; `timeoutMs` (100 ms–10 saniye, varsayılan 3 saniye) her HTTP denetimini sınırlar. HTTP probları `url`, isteğe bağlı başarılı `expectedStatus` ve 1–16 adet tam JSON skaler alanı içeren isteğe bağlı `expect` alanlarını bildirir. Klasik uygulama başına bir kalp atışı (heartbeat) probu, `cwd` dizinine göreli `file` yolunu ve `maxAgeMs` süresini (1 saniye–24 saat) bildirir. Birden fazla alan denetimini bu raporda birleştirin. Bootstrap uygulamaları tamamlanan işi `hooks.onHealthCheck` üzerinden bildirir. Bkz. [hazır olma ve kalp atışı örnekleri](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Dosya sistemi izleyici tam yol segmentlerini karşılaştırır: `['test']` bir test dizinini hariç tutar; `['test/**']` bir glob değildir ve hiçbir segmentle eşleşmez. Varsayılanlar `node_modules`, `dist`, `.git` ve test dizinlerini içerir. Bootstrap kaynak değişiklikleri, çalışma alanı (workspace) kütüphaneleri dahil olmak üzere derleyicinin içe aktarma grafiğini kullanır. Her iki izleyici modu için [geliştirme tarifine](./recipes.md) bakın.

İzleme (watch), paylaşılan bir sahip (owner) içindeki bir uygulama politikasıdır. Kurulu sürümler, diğer uygulamalar geliştirme modunu kullansa bile hem izleyicilerden hem de kaynak derlemesinden hariç tutulur. `releaseRoot` alanları kurulu yürütme sınırını işaretler; başlatma makbuzları ve bütünlük denetimleri dosyalarını doğrulamaya devam eder. Sürüm kabulünü atlamak için bir kaynak girdisine `releaseRoot` eklemeyin.

`watch: false`, bir kaynak girdisi için otomatik yeniden derlemeyi ve yeniden başlatmayı bastırır; açıkça yapılan bir yeniden başlatma yine de mevcut TypeScript kaynaklarını derler. İzlemeyi devre dışı bırakmak, izleyicinin kapatılmasını bekler ve kuyruğa alınmış otomatik yeniden başlatmaları iptal eder. Etkinleştirmek ise devre dışı olduğu sırada yapılan değişiklikleri başka bir düzenleme gerektirmeden uzlaştırır.

Bir yeniden başlatma işlemi uygulamayı zaten durdururken uygulama açıkça yeniden tanımlanırsa, birebir aynı bir yeniden tanımlama dahil olmak üzere önceki yeniden başlatma isteği iptal edilir. Uygulama mevcut tanımıyla durdurulmuş olarak kalır; onu inceleyin ve açıkça başlatın. Uygulamanın tanımı değişmediğinde yalnızca genel izlemeyi devre dışı bırakmak, halihazırda kabul edilmiş bir yeniden başlatmanın tamamlanmasına izin verir.

Kurulu bir yığını durdurmak ve sürdürmek, bu izleme politikasından bağımsız olarak doğrulanmış sürümünü korur. Bu güvenceler güncel bir yürütme sahibi gerektirir; yalnızca denetleyiciyi güncellemek, daha eski bir sahibin içinde zaten yüklü olan izleyiciyi değiştiremez.

### `IStackConfig` {#istackconfig}

Bir yığın, bir proje içindeki bir ortamın kapsamını belirler. Açılış ve otomatik kurtarma, etkinleştirilmiş yığınları birbirinden bağımsız olarak kabul eder: yerel Docker kullanılabilirliği, uzak bağlantıları veya harici altyapı kullanan yığınları engellemez. Sağlama (provisioning) hataları etkilenen yığına bağlı kalır ve bu yığın bir ile on beş dakika arasında kendi üstel geri çekilmesiyle yeniden dener. Çalışan ve performansı düşmüş (degraded) yığınlar uygulama gözetimi altında kalır; kurtarma işlemi bunları toptan yeniden başlatmaz.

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
  release?:           StackReleaseRequirements;
}
```

| Alan              | Etki                                                                                |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — tek ana makine; `remote` — tek uzak ana makine; `cluster` — çoklu düğüm   |
| `infrastructureOwnership` | `stack` (varsayılan) sağlama/göç işlemlerinin sahibidir; `controller` sahip olmayan, üretilmiş bir düğüm tahsisidir; `external` açıkça yapılandırılmış mevcut servisleri kullanır |
| `managedOrigin`   | `controller` tahsisleri için zorunlu kaynak proje/yığın bağlaması; hiçbir zaman bir proje taban adından çıkarılmaz |
| `watch`           | Yönetilen kaynak uygulamalar için varsayılan `true`; gerektiğinde açıkça devre dışı bırakın |
| `nodes`           | `remote`/`cluster` için: `IStackNode` katılımcılarının listesi                      |
| `infrastructure`  | Ekosistem `infrastructure` ayarının yığın bazında geçersiz kılınması               |
| `settings`        | Konteyner öneki, port kaydırmaları, ortam değişkenleri, günlük düzeyi               |
| `apps`            | `'all'` veya açık liste — bu yığında hangi ekosistem uygulamalarının çalışacağı     |
| `portRange`       | Bu aralık içindeki yığın servisleri için portları otomatik tahsis eder              |
| `serviceOverrides`| Bildirilen altyapının servis bazında geçersiz kılınması (harici ana makineye yönlendirme vb.) |
| `release`         | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`, `verifiedOn`, `attest?: { provision?: boolean }` |
| `installedHandoff`| Alıcıya özgü doğrulanmış sürüm kurulum işaretçileri (asla devir RPC'si üzerinden sağlanmaz) |

Sahip olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için geçerlidir. Açık uygulama bağlantı ayarlarını korurlar, yığın düzeyindeki altyapı bildirimlerini ve `serviceOverrides` ayarlarını reddederler ve diğer yığınlara ait olabilecek ekosistem altyapı varsayılanlarını yok sayarlar. Gereksinim keşfi, bir düğüme yedek servisler oluşturma veya bunların göçlerini (migration) çalıştırma yetkisi vermez. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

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

Her uzak düğüm kendi omnitron daemon'ını çalıştırır (genellikle
**slave** olarak). Master daemon, `OmnitronSync` servisi üzerinden
durum replikasyonunu koordine eder.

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

Port ofsetleri, `dev` ve `staging` yığınlarını aynı sunucu üzerinde
yan yana çalıştırmanıza olanak tanır:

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

| Strateji        | Davranış                                                                                |
| --------------- | --------------------------------------------------------------------------------------- |
| `one_for_one`   | Yalnızca çöken uygulamayı yeniden başlatır; diğerleri çalışmaya devam eder              |
| `one_for_all`   | Biri çöktüğünde tüm uygulamaları yeniden başlatır (atomik yığın yeniden başlatması)     |
| `rest_for_one`  | Çöken uygulamayı + ondan sonra başlatılan her uygulamayı yeniden başlatır (basamaklı düzeltme) |

Varsayılanlar: `one_for_one` / `5` yeniden başlatma / `60 000` ms pencere /
üstel geri çekilme (exponential backoff) `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
  // alertSink?: { app: string; service: string; method: string; host?: string }
}
```

| Alan                      | Etki                                                                                    |
| ------------------------- | --------------------------------------------------------------------------------------- |
| `healthCheck.interval`    | Probların ne sıklıkla çalıştığı (varsayılan 15 s)                                       |
| `healthCheck.timeout`     | Prob başına zaman aşımı sınırı (varsayılan 5 s)                                         |
| `metrics.interval`        | Örnekleme sıklığı (varsayılan 5 s)                                                      |
| `metrics.historyMaxAge`   | Kalıcı geçmiş süresi (varsayılan `7d`); süreyi Titan doğrular                           |
| `metrics.retention`       | Eski sayısal ayar; kalıcı depoyu kontrol etmez                                          |
| `alertSink`               | Daemon uyarıları için isteğe bağlı Netron teslimat hedefi `{ app, service, method, host? }` |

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

`maxSize` ve `maxFiles` diskteki döndürülen **dosyaları** sınırlar.
`databaseRetentionDays` ise **tabloyu** sınırlar — farklı bir hata moduna
sahip ayrı bir depo ve bu ayar eklenene kadar tablonun hiçbir sınırı yoktu:
geliştirme sunucusunda `logs` 13 GB'a ulaşmıştı. İki hafta, hafta sonundan
kalan bir olayı incelemek için yeterince uzun, tablonun diskteki en büyük
şey olmaktan çıkması için ise yeterince kısadır.

Saklama politikası satırları siler; dosyayı küçültmez. Postgres serbest
bırakılan sayfaları tablonun içinde tutar ve yeniden kullanır; bu yüzden
bir kez büyümüş bir tablo diskte büyük kalmaya devam eder — `doctor` bunu
ayrıca `db.bloated` olarak raporlar ve alanı `VACUUM FULL` veya `pg_repack`
ile geri kazanmanızı söyler. Canlı satır sayısına göre çok daha büyük bir
`logs` tablosu, saklama politikasının çalıştığı ancak alanın henüz geri
verilmediği anlamına gelir.

Daemon, aldığı yapılandırmada bu anahtar yoksa saklama politikasını **kapatır** —
toplayıcı içinde seçilecek yanlış bir varsayılan değer, kimsenin silinmesini
istemediği geçmişi silebilir. Normal yoldan yüklenen yapılandırmalar yukarıdaki
varsayılanı taşır; elle oluşturulanlar taşımaz.

Uygulama bazlı geçersiz kılmalar `IAppDefinition.observability.logging`
altında yer alır (aşağıdaki `defineSystem` bölümüne bakın).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Yapılandırıldığında Omnitron, yığın başına bir OpenResty/Lua ağ geçidi
konteyneri sağlar — ters proxy, bakım modu (Redis üzerinden yönetilir),
hız sınırlama (rate limiting), gelecekte PoW captcha.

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

| Alan             | Tür                                                                                                                                   | Zorunlu |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------- | :-----: |
| `name`           | `string`                                                                                                                              |    ✓    |
| `version`        | `string`                                                                                                                              |    ✓    |
| `processes`      | `IProcessEntry[]` — ≥ 1 içermelidir                                                                                                   |    ✓    |
| `requires`       | `IAppRequirements` *(kullanımdan kaldırıldı; `config/default.json` içinde `omnitronConfig.infrastructure` kullanın)*                  |         |
| `auth`           | Uygulama düzeyinde kimlik doğrulama yöneticisi / JWT yapılandırması                                                                   |         |
| `config`         | `{ sources?, envPrefix? }`                                                                                                            |         |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                          |         |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                                |         |
| `omnitronConfig` | `OmnitronAppConfig` — bildirimli altyapı (database, redis, s3, özel servisler)                                                        |         |
| `env`            | `Record<string, string>`                                                                                                              |         |
| `cwd`            | `string`                                                                                                                              |         |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                    |         |

### `IProcessEntry` — `defineSystem`'in kalbi {#iprocessentry--the-heart-of-definesystem}

Her girdi tam olarak bir fork'a (veya `instances > 1` olduğunda N fork'luk
bir havuza) karşılık gelir.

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
  hooks?:          /* same shape as IAppDefinition.hooks */;
  observability?:  { metrics?, logging? };
}
```

#### Topoloji — süreçler arası servis ağı {#topology--cross-process-service-mesh}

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

- `expose: true` — Omnitron bu süreçten `@Service` üst verilerini otomatik
  olarak keşfeder ve uygulamanın özel Netron bağlamına bir proxy kaydeder.
  Havuzlar yük dengelemeli dağıtım kullanır; tekil örnekler (singleton) mevcut
  alt süreçlerini takip eder.
- `access: [...]` — bu sürecin ihtiyaç duyduğu Netron servis adlarının listesi.
  Bootstrap, proxyleri DI'a `createToken('topology:{ServiceName}')` altında
  enjekte eder.

Servis adları tek bir uygulama başlatımı içinde çözümlenir. Başka bir proje
veya yığındaki aynı adlar bağımsızdır; tek bir uygulama içindeki yinelenen
sağlayıcılar başlatmayı başarısız kılar. Bkz. [uygulama servis izolasyonu](./topology.md#application-service-isolation).

`access`, enjekte edilen kardeş proxyleri bildirir. Bir uygulamadaki süreçler
uygulamanın özel servis ad alanını paylaşır. Bu kardeşler arasında işletim sistemi
izolasyonu veya metot bazlı yetkilendirme oluşturmaz.

#### Aktarımlar {#transports}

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

Netron'u bu belirli süreçten söz konusu protokoller üzerinden sunmak için
`transports.http.port` veya `.websocket.port` ayarlarını yapın.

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

`auto` stratejisi `titan-pm` otomatik ölçeklendiricisini kullanır — orkestratör,
hedeflere göre çalışan ekler / çıkarır. `fixed` ise yükten bağımsız olarak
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

`auth: false` açıkça devre dışı bırakır; belirtilmediğinde uygulamanın kimlik
doğrulama ayarını miras alır.

### `OmnitronAppConfig` — bildirimli altyapı (uygulama bazlı `config/default.json`) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

`bootstrap.ts` yerine `config/default.json` içinde `omnitron` anahtarı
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
| `database`        | `boolean \| { dialect?, pool?, extensions?, dedicated? }` (`dedicated` okunmaz; her uygulama yığının paylaşılan PostgreSQL konteynerinde kendi veritabanını alır) |
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` okunmaz; her uygulama atanan bir DB indeksi ile yığının Redis konteynerini paylaşır) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — özel konteynerler     |

`services`, altyapı sağlamanın aksine daemon'ın sizin için bağladığı paylaşılan
yetenekleri etkinleştirir:

| Bayrak | Ne bağlar |
| ---- | ------------- |
| `discovery` | Uygulamayı servis keşfine (service discovery) kaydeder |
| `notifications` | Uygulamayı bildirimler Redis veritabanına bağlar |
| `pricing` | `pricingRedis` bilgisini — host, port, parola ve **pricing uygulamasının kendi Redis veritabanı indeksini** — enjekte eder; böylece bu uygulama fiyat verilerini RPC üzerinden istemek yerine doğrudan kaynağından okuyabilir |

Var olduğunu bilmeye değer olanı `pricing`'dir: tasarım gereği uygulamalar
arasıdır, veritabanı indeksi sizin tarafınızdan yazılmak yerine daemon
tarafından tahsis edilir ve başka hiçbir şey bir uygulamaya başka bir
uygulamanın Redis'ine bağlantı vermez.

Omnitron bunları okur, eksik altyapıyı sağlar ve çözümlenmiş ortam
değişkenlerini (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) başlangıçta
uygulamaya enjekte eder. Uygulama hiçbir zaman altyapı adreslerini koda
sabit yazmaz.

→ Tam başvuru kaynağı: [Altyapı](./infrastructure.md).

### Yaşam döngüsü kancaları {#lifecycle-hooks}

Uygulama ve süreç düzeyindeki `hooks` aynı yapıya sahiptir:

```typescript
hooks: {
  beforeCreate?: () => Promise<void>;
  afterCreate?:  (app: any) => Promise<void>;
  beforeStart?:  (app: any) => Promise<void>;
  afterStart?:   (app: any) => Promise<void>;
  beforeStop?:   (app: any) => Promise<void>;
  afterStop?:    () => Promise<void>;
  onHealthCheck?: (app: any) => Promise<{
    status: 'healthy' | 'degraded' | 'unhealthy';
    checks?: Array<{ name: string; status: 'pass' | 'warn' | 'fail'; message?: string }>;
  }>;
}
```

Süreç düzeyindeki kancalar uygulama düzeyindekileri geçersiz kılar. Şema
tutarlılık kontrolleri için `beforeStart`, önbellek ısıtma (cache priming)
için `afterStart`, sağlık probuna özel kontroller sunmak için `onHealthCheck`
kullanın. Uygulanabilir `message` değerlerine sahip adlandırılmış `checks`
döndürün: `details` gibi keyfi alanlar süreç sağlık sözleşmesinin parçası
değildir. Daemon, kontrol adlarını ve mesajlarını hem CLI hem de Console
için korur. Bkz. [alan hazırlığı](./diagnostics.md#domain-readiness).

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

Özel rotalar, aynı HTTP aktarımı üzerinde Netron ile sunulan servislerle
yan yana yer alır.

## Daemon yapılandırması — `IDaemonConfig` (proje yapılandırması değildir) {#daemon-config--idaemonconfig-not-project-config}

Daemon'ın kendi yapılandırması — yollar, portlar, rol, küme, gizli anahtarlar (secrets),
sağlık monitörü — `omnitron.config.ts` içinde **yer almaz**. Varsayılan değerler
yerleşiktir (bkz. [Daemon / yapılandırma varsayılanları](./daemon.md#daemon-configuration)).
Desteklenen örnek (instance) politikalarını `~/.omnitron/config.json` (veya seçili
`OMNITRON_HOME`) içinde kalıcı hale getirin. CLI bayrakları ve ortam değişkenleri yalnızca
açıkça sundukları ayarları geçersiz kılar. Bunlar çalışma anı değişiklikleri değil, başlangıç ayarlarıdır.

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

Doğrudan `IDaemonConfig` üzerinde değil, `SavedDaemonConfig`
(`~/.omnitron/config.json`) içinde saklanan iki ek örnek düzeyinde ayar daha vardır: `webapp?: boolean`
(Console sunucusunun otomatik olarak başlatılıp başlatılmayacağı) ve `releaseStore?: ReleaseStoreConfig`
(S3 uyumlu yapıt deposu `{ endpoint, bucket, region?, forcePathStyle?, prefix?, ssh?, accessKey: SecretRef, secretKey: SecretRef }`).

### Veritabanı yedekleme politikası {#database-backup-policy}

Bu alanı, diğer ayarlarını ve özel dosya izinlerini koruyarak daemon'ın mevcut
`config.json` dosyasıyla birleştirin:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Değer milisaniye cinsinden pozitif bir tam sayıdır ve en fazla `86400000` (24 saat) olabilir.
Belirtilmezse 30 dakika seçilir. Aynı süre bütçesi; akışlar, sıkıştırma ve dayanıklı dosya
yayınlama dahil olmak üzere her yerel veya Docker PostgreSQL döküm (dump) ve geri yükleme
işlemini kapsar. Geçersiz değerler, yedekleme RPC'si ve zamanlamaları kullanılabilir hale gelmeden
önce başlangıcı reddeder. S3 nesne aktarımları ve Tor arşivleri bu ayarı kullanmaz.

Değiştirilen bir politikayı planlı bir yeniden başlatma veya gözden geçirilmiş bir
[arka uç değişimi](./backend-handoff.md) üzerinden yükleyin. Geçerli
`databaseTimeoutMs` değerini ve son zamanlanmış geçişi
`omnitron backup schedules --json` ile okuyun. Süre sınırı, büyüyen bir arşivi yazmak için
harcanan zamanı da içerir. Süre dolduğunda, tanılama çıktısı aşamayı ve işlenen arşiv bayt
sayısını bildirir. Gzip dökümü için bu sayı sıkıştırılmış bayt cinsindendir. PostgreSQL,
sıkıştırılmamış aktarım ilerlemesini ayrı olarak raporlar. Süre bütçesini artırırken depolama alanında
arşivin tamamı için yer olduğunu doğrulayın. Geri yükleme süresi dolmadan önce uygulanan SQL
ifadeleri veritabanında kalabilir. Bkz. [yedekleme ve geri yükleme](./cli.md#backups).

#### Yerel veritabanlarını zamanlanmış dökümlerden hariç tutma {#scheduled-database-exclusions}

0.4.13 sürümü, daemon'ın `config.json` dosyasına `backups.scheduledDatabaseExclusions`
alanını ekler. Bunu tam `project/stack/database` hedeflerinden oluşan bir listeye
ayarlayın. `project/stack` biçimindeki bir girdi, bu ana bilgisayardaki o yığında (stack)
bulunan tüm PostgreSQL veritabanlarını kapsar. Örneğin bir geliştirici, mevcut saatlik
zamanlama diğer veritabanlarını korumaya devam ederken yeniden üretilebilir bir önbelleği
ve geçici bir çalışma ortamını hariç tutabilir.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Belirtilmemiş veya boş bir liste tüm uygun veritabanlarını dahil eder. Daemon, politikayı
başlangıçta zamanlanmış `all`, `full` ve tek veritabanı geçişlerine uygular.
Kontrol düzlemi (control-plane), daemon durumu ve diğer kaynak yedeklemeleri normal kapsamlarını korur.
Gözden geçirilmiş bir yeniden başlatma veya arka uç değişiminin ardından `omnitron backup schedules --json`
komutu; yüklenen hariç tutmaları, kapsadıkları erişilebilir veritabanlarını ve her geçişte
kaydedilen hariç tutmaları gösterir. Manuel yedekleme ve geri yükleme hâlâ kayıtlı veritabanı
kaynağını kullanır. Zamanlanmış döndürme (rotation), hariç tutulan bir veritabanına ait arşivleri
saklar. Ayrıca, kayıtlı kaynakları bir hariç tutmayla eşleşebilecek daha eski arşivleri de korur.
Diğer veritabanları normal döndürme düzenini sürdürür.

## Çalışma zamanı DTO'ları (RPC tarafından döndürülür) {#runtime-dtos-returned-by-rpc}

Bu veri yapıları `omnitron status` JSON çıktısında ve
web uygulaması verilerinde yer alır.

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

`src/config/types.ts` dosyasında tanımlanmıştır — tam alan yapıları için
oraya bakın. CLI ve web uygulaması bunları doğrudan tipli
`DaemonClient` üzerinden tüketir.

## Doğrulama {#validation}

`defineSystem()`, modül yüklenirken eşzamanlı olarak doğrulama yapar:

| Kontrol                                                                        | Fırlatılan hata                                             |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| `name` eksik veya string değil                                                 | `DefineSystemError`                                         |
| `processes` boş                                                                | `DefineSystemError('At least one process must be defined')` |
| `name` alanı olmayan süreç                                                     | `DefineSystemError('Every process must have a name')`       |
| `module` alanı olmayan süreç                                                   | `DefineSystemError('Process X must have a module path')`    |
| Yinelenen süreç adı                                                            | `DefineSystemError('Duplicate process name X')`             |
| HTTP portu 1–65535 arası tam sayı değil                                        | `DefineSystemError('Process X has invalid HTTP port N')`    |
| WebSocket portu 1–65535 arası tam sayı değil                                   | `DefineSystemError('Process X has invalid WebSocket port N')` |
| HTTP/WS portu olmayan bir süreçte `rateLimit` veya serileştirilemeyen politika | `DefineSystemError` (`validateRateLimits`)                  |

Geçersiz yapılandırmalar `import('bootstrap.js')` aşamasında başarısız olur — daemon
hatayı yüzeye çıkarır ve uygulamayı `errored` olarak işaretler.

## Yükleyici davranışı {#loader-behaviour}

`loader.ts` içindeki `loadEcosystemConfig(cwd)` işlevi `omnitron.config.ts`,
`omnitron.config.js` ve `omnitron.config.mjs` dosyalarını **doğrudan `cwd` içinde** arar —
üst dizinlere doğru tarama yapmaz. `omnitron up` çalıştırıldığında çözümleme sırasıyla şunları kontrol eder:

1. Açıkça belirtilen `--config <path>`.
2. Proje kayıt defterinde açıkça belirtilen `--project <name>`.
3. `cwd` ile eşleşen kayıtlı proje (doğrudan `cwd` içinde `omnitron.config.ts`).
4. İlk kayıtlı proje, ardından `loadEcosystemConfig(cwd)`.

Proje dizinindeki `omnitron.stacks.json` dosyasında saklanan kullanıcı tanımlı yığınlar,
`omnitron.config.ts` içindeki bildirimlerin altına birleştirilir (ad çakışmalarında
`config.stacks` önceliklidir). `@omnitron-dev/omnitron/config` ayrıca
`createOmnitronConfigSchema(z)` (`config/default.json` içindeki `omnitron` bloğu için Zod
doğrulayıcı), `loadEcosystemConfigSafe`, `ECOSYSTEM_CONFIG_NOT_FOUND`,
`DEFAULT_ECOSYSTEM`, `DEFAULT_PORTS`, `CLI_VERSION` ve `DAEMON_SERVICE_ID` değerlerini de dışa aktarır.

`IEcosystemAppEntry` üzerindeki `cwd` alanı, uygulamayı bildiren yapılandırma
dosyasının dizinine otomatik olarak ayarlanır — uygulama girdisi içindeki göreceli
yollar daemon'ın çalışma dizinine göre değil, proje kök dizinine göre çözümlenir.
Manuel olarak geçersiz kılınmasına nadiren ihtiyaç duyulur.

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
  - `nginx/` — ağ geçidi yapılandırmaları (ecosystem.gateway tarafından referans verilir)
- `package.json`
:::

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Gizli anahtarları `omnitron.config.ts` içine koymak.** Bu dosya
  sürüm kontrolüne dahil edilir. `omnitron secret set` kullanın ve uygulama içinden
  `process.env` aracılığıyla okuyun.
- **Aynı uygulamada `bootstrap` ve `script` alanlarını karıştırmak.** Birini seçin:
  yeni kod için `bootstrap`, yalnızca eski klasik uygulamalar için `script`.
- **Yığınlar arasında port numaralarını sabit kodlamak.** Geliştirme ve hazırlık
  (dev / staging) ortamlarının aynı ana bilgisayarda bir arada bulunabilmesi için `portOffsets` kullanın.
- **`topology.expose` olmadan `instances > 1` kullanmak.** Havuz çalışanları (pool workers)
  `expose` olmadan kardeş süreçler tarafından görülemez. Ya bunu ekleyin ya da
  havuzu kaldırın.
- **Her yerde `critical: true` kullanmak.** Bu durumda herhangi bir çökme daemon'ı
  durdurur. `critical` ayarını yalnızca yokluğu dağıtımı gerçekten geçersiz kılan
  tek uygulama için ayırın.
- **`OmnitronAppConfig` kullanmak yerine altyapı eklemek için `config/default.json`
  dosyasını elle düzenlemek.** Şema doğrulanır — bildirimsel (declarative) yaklaşım doğru yoldur.

## Etkileşimli SSH politikası {#interactive-ssh-policy}

`IDaemonConfig.terminal`, bir daemon'ı programatik olarak oluştururken veya başlatırken (`DaemonStartOptions`) `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` ve `disconnectTimeoutMs` alanlarını kabul eder. `omnitron.config.ts` dosyasından okunmaz. Bkz. [SSH politika tablosu ve varsayılanlar](./terminal.md#session-lifetime-and-limits).


## Dosya çalışma alanı dışa aktarımları {#file-workspace-exports}

`~/.omnitron/config.json` içindeki `files` alanı, düğüm başına yönetici dosya erişimini yapılandırır; bir proje ekosistemi ayarı değildir. Belirtilmezse `/` dosya sistemi daemon'ın işletim sistemi izinleri dahilinde dışa açılır. Dışa aktarımları devre dışı bırakmak için `enabled: false` veya `roots: []` ayarlayın. Açık bir `roots` dizisi, varsayılanın yerine `{ id, label, path, readOnly? }` girdilerini koyar. Yapılandırma örnekleri ve sınırlar için bkz. [Dosya çalışma alanı](./files.md#configure-access-per-node).

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — bu yapılandırmaların neleri yönettiği
- [Daemon](./daemon.md) — kendi yapılandırması ve yaşam döngüsü
- [Orkestratör](./orchestrator.md) — başlatma sırasında `defineSystem` yapısının
  neye dönüştüğü
- [Altyapı](./infrastructure.md) — `OmnitronAppConfig` derinlemesine incelemesi
- [CLI](./cli.md) — bu yapılandırmayı okuyan komutlar
