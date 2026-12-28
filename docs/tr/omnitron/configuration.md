---
sidebar_position: 7
id: "tr/omnitron/configuration"
slug: "/tr/docs/omnitron/configuration"
title: "Yapılandırma"
description: "omnitron.config.ts, defineEcosystem() ve defineSystem() içindeki tüm alanlar."
locale: "tr"
canonicalId: "omnitron/configuration"
canonicalSha256: "6a0f66d625da390d"
---

# Yapılandırma {#configuration}

Tek bir depo, [birçok yığına sahip tek bir projedir](./projects.md). Paylaşılan uygulama
tanımları için kök yapılandırmayı kullanın; ek yapılandırmalar yeni projeler
oluşturmadan adlandırılmış yığınlar ekleyebilir.

Omnitron iki dosya tarafından yönlendirilir:

| Dosya | Amaç | İçe Aktarılanlar |
| ----- | ---- | ---------------- |
| `omnitron.config.ts` (depo kökü) | **Ekosistem** — hangi uygulamaların bulunduğu, yığınlar, altyapı | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (uygulama başına) | **Sistem** — uygulamanın çalıştırdığı süreçler | `defineSystem({ ... })` |

Ekosistem veriyi veya bir fabrika (factory) fonksiyonunu `default` olarak dışa aktarır; bootstrap ise
sistem tanımını dışa aktarır. Ekosistem yükleyicisi, seçilen proje dizininde önce
`omnitron.config.ts`, ardından `.js`, sonra `.mjs` dosyasını arar. `loadEcosystemConfigFile`
ile belirli bir dosya açıkça seçilebilir. Arka plan servisi (daemon), başlatma sırasında her
uygulamanın bootstrap dosyasını okur.

`apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts,
defaults.ts) dosyalarına göre doğrulanmıştır.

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

Denetleyici (supervisor), izleme ve günlükleme yapılandırma bölümleri belirtilmediğinde varsayılan değerlerini kullanır.

### Fabrika fonksiyonları ve güncel yapılandırma okumaları {#factories-and-fresh-configuration-reads}

Eşzamansız (async) bir fabrika fonksiyonu, derleme girdilerini çalışma zamanı gizli anahtarlarından (secrets) ayırabilir:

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

`runtime` varsayılan aşamadır. Standart sürüm (release) derleyicisi `release` aşamasını sağlar;
örnekteki belirteci (token) okuması gerekmez. Örnekte seçilen uygulamanın yine de bir
bootstrap, script veya kesin bir sürüm referansı bildirmesi gerekir. Derleme girdileri
ve içe aktarılan kayıtlar [kaynak kabulü](./releases.md) sürecine dahil olur.

Her okuma işlemi, asıl dosyayı ve tam yerel içe aktarma (import) grafiğini yeni ve kısa
ömürlü bir süreçte değerlendirir. Geçişli (transitive) bir içe aktarmayı değiştirmek bir sonraki
yeniden yüklemede geçerli olur; önceki bir seçimden kalan ESM veya CommonJS önbelleği
bulunmaz. TypeScript, `import.meta.url`, `createRequire`, çağıran çalışma dizini ve mevcut
ortam normal anlamlarını korur. Göreceli uygulama yolları daha sonra yapılandırma dizinine
sabitlenir; açıkça belirtilmiş mutlak bir `cwd` ise korunur.

Fabrika fonksiyonu düz bildirim nesneleri, diziler ve sonlu ilkel (primitive) değerler döndürür.
İsteğe bağlı `undefined` değerleri korunur. Sonuç içindeki fonksiyonlar, erişimciler (accessors),
sınıf örnekleri, döngüsel referanslar, semboller ve bigint değerleri sessizce kaldırılmak veya
tür dönüşümüne uğratılmak yerine reddedilir. Çalıştırılabilir yaşam döngüsü kancalarını (hooks)
ekosistem sonucuna değil, `defineSystem` içine koyun. Bir fabrika fonksiyonu servis başlatmamalı
veya denetleyicinin `process.env` nesnesini değiştirmeye bel bağlamamalıdır: okuma işleminden
sonra kendi süreci sonlanır. Yapılandırma, dosya sistemi ve ağ erişimine sahip güvenilir
çalıştırılabilir kod olarak kalır; bu izolasyon izinleri değil, güncelliği ve yaşam süresini kontrol eder.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` varsayılan olarak 60 saniyedir ve on dakikaya kadar pozitif bir
değer kabul eder. Tanım ve ekosistem okumaları aynı alt süreç yaşam döngüsünü kullanır:
çağıran taraf sonucu ve sürecin sonlanmasını bekler, zaman aşımı okuyucuyu sonlandırır ve üst
süreç bağlantısının kesilmesi bekleyen eşzamansız bir okumayı bitirir. Çıktı özeldir ve 1 MiB
ile sınırlıdır; döndürülen veri 16 MiB ile sınırlıdır. Hatalar, kimlik bilgileri gizlenmiş sınırlı
bir neden ve sebep bilgisi tutar. İçe aktarma çıktısı CLI JSON çıktısını kirletmez.

### Üst düzey alanlar — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Alan             | Tür                                                             | Zorunlu | Varsayılan                                     |
| ---------------- | --------------------------------------------------------------- | :-----: | ---------------------------------------------- |
| `project`        | `string`                                                        |         | —                                              |
| `apps`           | `IEcosystemAppEntry[]`                                          |    ✓    | —                                              |
| `stacks`         | `Record<StackName, IStackConfig>`                               |         | —                                              |
| `infrastructure` | `InfrastructureConfig`                                          |         | —                                              |
| `gateway`        | `{ port?, configDir?, image? }`                                 |         | bağlantı noktası `8080`, imaj `openresty/openresty:alpine` |
| `supervision`    | `{ strategy, maxRestarts, window, backoff }`                    |    ✓    | one_for_one / 5 / 60 000 ms / expo             |
| `monitoring`     | `{ healthCheck, metrics }`                                      |    ✓    | 15 sn / 5 sn                                   |
| `logging`        | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓    | info / 50 MB / 10 / true / 14 gün              |

`StackName`, `'dev' | 'test' | 'staging' | 'prod' | string` türündedir.

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` içindeki her bir girdi:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  releaseFrom?:   { project: string; stack?: string; app?: string }; // imported producer release reference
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

| Alan             | Amaç                                                                      |
| ---------------- | ------------------------------------------------------------------------- |
| `name`           | Benzersiz uygulama kimliği — her CLI komutu tarafından kullanılır          |
| `bootstrap`      | `cwd` dizinine göreli veya mutlak kaynak ya da derlenmiş bootstrap yolu   |
| `script`         | Klasik bir `main.ts` dosyasına giden yol (eski tek süreçli uygulamalar)   |
| `enabled`        | `false` değeri `startAll` sırasında bu uygulamayı atlar                   |
| `critical`       | `maxRestarts` sınırını aşan çökmeler **arka plan servisini (daemon)** durdurur |
| `dependsOn`      | Bu uygulamayı başlatmadan önce belirtilen uygulamaların sağlıklı olduğunu bildirmesini bekler |
| `env`            | Süreç ortam değişkenlerinin üzerine birleştirilen uygulama düzeyi ortam değişkenleri |
| `cwd`            | Göreceli yollar için temel dizin; otomatik olarak yapılandırma dizinine ayarlanır |
| `restartPolicy`  | Ekosistem `supervision` ayarının uygulama bazında geçersiz kılınması (`afterExhaustion: 'manual' \| 'retry'` dahil) |
| `releaseFrom`    | Kayıtlı başka bir üretici proje/yığından doğrulanmış sürüm yapıtı (artifact) içe aktarır |
| `startupTimeout` | Başarısız sayılmadan önce hazır el sıkışması (handshake) için azami milisaniye |
| `watch`          | Geliştirme modu dosya izleme: string=dizin; tam yapılandırma; veya `false` |

Bir ekosistem girdisi tek bir uygulamayı tanımlar. Kopya (replica) sayılarını `processes[].instances`
ile tek tek `defineSystem` süreç girdileri üzerinde bildirin; klasik bir `script` girdisi
tek bir süreç başlatır. Uygulama genelinde geçerli bir `instances` geçersiz kılması yoktur.
Mevcut bir yapılandırmadaki birden farklı bir çarpan, istendiğinden daha az süreci sessizce
başlatmak yerine yaşam döngüsü değişikliklerinden önce reddedilir. Çalışma zamanı havuz
yeniden boyutlandırması `omnitron scale <app> <count> --process <pool>` komutunu kullanır ve
bildirilen topolojiyi yeniden yazmaz.

### `AppReadinessConfig` {#appreadinessconfig}

`probes`, benzersiz adlara sahip 1–16 adet kontrol içerir. `intervalMs` (1–300 saniye,
varsayılan 5 saniye) sonuçların yeniden kullanım süresini sınırlar; `timeoutMs` (100 ms–10 saniye,
varsayılan 3 saniye) her HTTP kontrolünün süresini sınırlar. HTTP yoklamaları `url`, isteğe bağlı
başarılı `expectedStatus` ve 1–16 adet kesin JSON skaler alanı içeren isteğe bağlı `expect`
bildirir. Klasik uygulama başına bir nabız (heartbeat) yoklaması `cwd` dizinine göreli `file`
ve `maxAgeMs` (1 saniye–24 saat) bildirir. Bu raporda birden fazla alan (domain) kontrolünü
birleştirin. Bootstrap uygulamaları tamamlanan işi `hooks.onHealthCheck` aracılığıyla bildirir.
Bkz. [hazır olma durumu ve nabız örnekleri](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Dosya sistemi izleyici tam yol segmentlerini karşılaştırır: `['test']` bir test dizinini
hariç tutar; `['test/**']` bir glob deseni değildir ve hiçbir segmentle eşleşmez. Varsayılanlar
`node_modules`, `dist`, `.git` ve test dizinlerini içerir. Bootstrap kaynak değişiklikleri,
çalışma alanı kütüphaneleri dahil olmak üzere derleyicinin içe aktarma grafiğini kullanır. Her iki
izleyici modu için [geliştirme reçetesine](./recipes.md) bakın.

İzleme (watch), paylaşılan bir sahip (owner) içindeki bir uygulama ilkesidir. Kurulu sürümler,
diğer uygulamalar geliştirme modunu kullansa bile hem izleyicilerden hem de kaynak derlemesinden
hariç tutulur. `releaseRoot` alanları kurulu yürütme sınırını işaretler; başlatma makbuzları ve
bütünlük kontrolleri yine de dosyalarının doğruluğunu onaylar. Sürüm kabulünü atlamak için bir
kaynak girdisine `releaseRoot` eklemeyin.

`watch: false` bir kaynak girdisi için otomatik yeniden derlemeyi ve yeniden başlatmayı bastırır;
açıkça yapılan bir yeniden başlatma yine de güncel TypeScript kaynaklarını derler. İzlemeyi
devre dışı bırakmak izleyicinin kapatılmasını bekler ve kuyruktaki otomatik yeniden başlatmaları
iptal eder. Etkinleştirmek ise devre dışı bırakıldığı sırada yapılan değişiklikleri başka bir
düzenleme gerektirmeden uzlaştırır.

Bir yeniden başlatma işlemi uygulamayı durdururken uygulama açıkça yeniden tanımlanırsa,
birebir aynı yeniden tanımlamalar dahil olmak üzere önceki yeniden başlatma isteği iptal edilir.
Uygulama güncel tanımıyla durdurulmuş halde kalır; uygulamayı inceleyin ve açıkça başlatın.
Yalnızca genel izlemeyi devre dışı bırakmak, uygulamanın tanımı değişmediğinde halihazırda
kabul edilmiş bir yeniden başlatmanın tamamlanmasına izin verir.

Kurulu bir yığını durdurmak ve sürdürmek, doğrulanmış sürümünü bu izleme ilkesinden bağımsız
olarak korur. Bu garantiler güncellenmiş bir yürütme sahibi gerektirir; yalnızca denetleyiciyi
güncellemek, daha eski bir sahibe zaten yüklenmiş olan izleyiciyi değiştiremez.

### `IStackConfig` {#istackconfig}

Bir yığın (stack), bir proje içindeki bir ortamı kapsar. Önyükleme ve otomatik kurtarma,
etkin yığınları bağımsız olarak kabul eder: yerel Docker kullanılabilirliği, uzak bağlantıyı
veya harici altyapı kullanan yığınları engellemez. Sağlama (provisioning) hataları etkilenen
yığına bağlı kalır ve bu yığın birden on beş dakikaya kadar kendi üstel geri çekilme (exponential
backoff) süresiyle yeniden dener. Çalışan ve performansı düşmüş yığınlar uygulama denetimi
altında kalır; kurtarma işlemi bunları toptan yeniden başlatmaz.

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

| Alan                      | Etki                                                                                                                                                                     |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `type`                    | `local` — tek ana makine; `remote` — tek uzak ana makine; `cluster` — çok düğümlü                                                                                        |
| `infrastructureOwnership` | `stack` (varsayılan) sağlama ve geçiş (migration) işlemlerinin sahibidir; `controller` sahip olmayan oluşturulmuş bir düğüm tahsisidir; `external` açıkça yapılandırılmış mevcut servisleri kullanır |
| `managedOrigin`           | `controller` tahsisleri için zorunlu kaynak proje/yığın bağlaması; asla bir proje temel adından (basename) çıkarılmaz                                                    |
| `watch`                   | Yönetilen kaynak uygulamalar için varsayılan `true`; gerektiğinde açıkça devre dışı bırakın                                                                              |
| `nodes`                   | `remote`/`cluster` için: `IStackNode` katılımcılarının listesi                                                                                                           |
| `infrastructure`          | Ekosistem `infrastructure` ayarının yığın bazında geçersiz kılınması                                                                                                     |
| `settings`                | Konteyner ön eki, bağlantı noktası kaydırmaları (offsets), ortam değişkenleri, günlük düzeyi                                                                             |
| `apps`                    | `'all'` veya açık liste — bu yığında hangi ekosistem uygulamalarının çalışacağı                                                                                          |
| `portRange`               | Bu aralık içindeki yığın servisleri için bağlantı noktalarını otomatik tahsis eder                                                                                       |
| `serviceOverrides`        | Bildirilen altyapının servis bazında geçersiz kılınması (harici ana makineye yönlendirme vb.)                                                                            |
| `release`                 | `StackReleaseRequirements`: `mode`, `requiredGates`, `requiredProducerGates`, `requireOnRemote`                                                                          |
| `installedHandoff`        | Alıcıya yerel doğrulanmış sürüm kurulum işaretçileri (asla devir RPC'si üzerinden sağlanmaz)                                                                              |

Sahip olmayan modlar yalnızca yerel uygulama tahsisleri için geçerlidir. Açık uygulama
bağlantı ayarlarını korurlar, yığın düzeyindeki altyapı bildirimlerini ve `serviceOverrides`
alanlarını reddederler ve diğer yığınlara ait olabilecek ekosistem altyapı varsayılanlarını
yoksayarlar. Gereksinim keşfi, bir düğüme yedek servisler oluşturma veya bunların geçişlerini
(migrations) çalıştırma yetkisi vermez. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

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

Her uzak düğüm kendi omnitron daemon'ını çalıştırır (genellikle bir **slave** olarak). Master daemon, `OmnitronSync` servisi aracılığıyla durum replikasyonunu koordine eder.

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

Port ofsetleri, aynı ana bilgisayarda `dev` ve `staging` yığınlarını yan yana çalıştırmanıza olanak tanır:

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

| Strateji        | Davranış                                                                        |
| --------------- | ------------------------------------------------------------------------------- |
| `one_for_one`   | Yalnızca çöken uygulamayı yeniden başlatır; diğerleri çalışmaya devam eder      |
| `one_for_all`   | Biri çöktüğünde tüm uygulamaları yeniden başlatır (atomik yığın yeniden başlatması) |
| `rest_for_one`  | Çöken uygulamayı ve ondan sonra başlatılan her uygulamayı yeniden başlatır (basamaklı düzeltme) |

Varsayılanlar: `one_for_one` / `5` yeniden başlatma / `60 000` ms pencere /
üstel geri çekilme (exponential backoff) `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Alan                      | Etki                                                                     |
| ------------------------- | ------------------------------------------------------------------------ |
| `healthCheck.interval`    | Yoklamaların ne sıklıkla çalıştırılacağı (varsayılan 15 sn)              |
| `healthCheck.timeout`     | Yoklama başına zaman aşımı sınırı (varsayılan 5 sn)                      |
| `metrics.interval`        | Örnekleme sıklığı (varsayılan 5 sn)                                      |
| `metrics.historyMaxAge`   | Kalıcı geçmiş saklama süresi (varsayılan `7d`); Titan süreyi doğrular    |
| `metrics.retention`       | Eski sayısal ayar; kalıcı depoyu kontrol etmez                           |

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
`databaseRetentionDays` ise **tabloyu** sınırlar — farklı bir hata moduna sahip
farklı bir depolama alanıdır ve bu ayar eklenene kadar tablonun hiçbir sınırı
yoktu: geliştirme sunucusundaki `logs` tablosu 13 GB boyutuna ulaşmıştı. İki
hafta, hafta sonu yaşanan bir olayı incelemek için yeterince uzun, tablonun
diskteki en büyük bileşen olmaktan çıkması içinse yeterince kısa bir süredir.

Saklama politikası (retention) satırları siler; dosyayı küçültmez. Postgres
serbest bırakılan sayfaları tablonun içinde tutar ve yeniden kullanır; bu yüzden
bir kez büyümüş olan tablo diskte büyük kalmaya devam eder — `doctor` bunu ayrı
olarak `db.bloated` şeklinde raporlar ve alanı `VACUUM FULL` veya `pg_repack`
ile geri kazanmanızı söyler. Canlı satır sayısına kıyasla çok daha büyük bir
`logs` tablosu, saklama politikasının çalıştığı ve alanın yalnızca işletim
sistemine iade edilmediği anlamına gelir.

Daemon, aldığı yapılandırmada bu anahtar bulunmadığında saklama politikasını
**kapatır** — toplayıcı (collector) içinde seçilen yanlış bir varsayılan değer,
kimsenin silinmesini istemediği geçmiş verileri silebilir. Normal yolla yüklenen
yapılandırmalar yukarıdaki varsayılanı taşır; elle oluşturulanlar ise taşımaz.

Uygulama bazlı geçersiz kılmalar `IAppDefinition.observability.logging` içinde
yer alır (aşağıdaki `defineSystem` bölümüne bakın).

### `gateway` {#gateway}

```typescript
gateway: {
  port:      8080,
  configDir: 'infra/nginx',
  image:     'openresty/openresty:alpine',
}
```

Yapılandırıldığında, Omnitron her yığın için bir OpenResty/Lua ağ geçidi
(gateway) konteyneri sağlar — ters vekil (reverse proxy), bakım modu (Redis
üzerinden yönetilen), hız sınırlama (rate limiting) ve gelecekteki PoW captcha.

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
| `processes`      | `IProcessEntry[]` — en az 1 tane içermelidir                                                                                        |    ✓    |
| `requires`       | `IAppRequirements` *(kullanımdan kaldırıldı; bunun yerine `config/default.json` içinde `omnitronConfig.infrastructure` kullanın)*   |         |
| `auth`           | Uygulama düzeyinde kimlik doğrulama yöneticisi / JWT yapılandırması                                                                 |         |
| `config`         | `{ sources?, envPrefix? }`                                                                                                          |         |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                                       |         |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`                              |         |
| `omnitronConfig` | `OmnitronAppConfig` — bildirimsel altyapı (veritabanı, redis, s3, özel servisler)                                                   |         |
| `env`            | `Record<string, string>`                                                                                                            |         |
| `cwd`            | `string`                                                                                                                            |         |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                                  |         |

### `IProcessEntry` — `defineSystem`'in kalbi {#iprocessentry--the-heart-of-definesystem}

Her girdi tam olarak bir fork'a dönüşür (veya `instances > 1` olduğunda
N fork'tan oluşan bir havuza).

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
  startupTimeout?: number;     // default 30_000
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

- `expose: true` — Omnitron bu süreçteki `@Service` üstverilerini otomatik
  olarak keşfeder ve uygulamanın özel Netron bağlamına bir proxy kaydeder.
  Havuzlar yük dengelemeli dağıtım kullanır; singleton'lar ise mevcut alt
  süreçlerini takip eder.
- `access: [...]` — bu sürecin ihtiyaç duyduğu Netron servis adlarının
  listesi. Bootstrap, proxy'leri `createToken('topology:{ServiceName}')`
  altında DI'ya enjekte eder.

Servis adları tek bir uygulama başlatması içinde çözümlenir. Başka bir proje
veya yığındaki aynı adlar birbirinden bağımsızdır; tek bir uygulama içinde
yinelenen sağlayıcılar başlatmanın başarısız olmasına yol açar. Bkz.
[uygulama servis izolasyonu](./topology.md#application-service-isolation).

`access`, enjekte edilen kardeş proxy'leri bildirir. Bir uygulamadaki süreçler
uygulamanın özel servis ad alanını paylaşır. Bu kardeşler arasında işletim
sistemi izolasyonu veya metot bazlı yetkilendirme oluşturmaz.

#### Aktarım katmanları (Transports) {#transports}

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
`transports.http.port` veya `.websocket.port` değerlerini ayarlayın.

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

`auto` stratejisi `titan-pm` otomatik ölçekleyicisini kullanır — orkestratör
hedeflere göre işçi (worker) ekler veya çıkarır. `fixed` ise yükten bağımsız
olarak bildirilen `instances` sayısını korur.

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

`config/default.json` içinde `omnitron` anahtarının altında yer alır
(`bootstrap.ts` içinde değil):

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
| `redis`           | `boolean \| { prefix?, dedicated? }` (`dedicated` okunmaz; her uygulama yığının Redis konteynerini kendisine atanan bir DB indeksiyle paylaşır) |
| `s3`              | `boolean \| { bucket?, quota? }`                              |
| `services`        | `{ discovery?, notifications?, pricing? }`                    |
| `infrastructure`  | `Record<string, IServiceRequirement>` — özel konteynerler     |

`services`, daemon'ın sizin için sağladığı altyapı yerine sizin adınıza
bağladığı paylaşımlı yetenekleri etkinleştirir:

| Bayrak | Neyi bağlar |
| ---- | ------------- |
| `discovery` | Uygulamayı servis keşfine (service discovery) kaydeder |
| `notifications` | Uygulamayı bildirimler Redis veritabanına bağlar |
| `pricing` | `pricingRedis`'i — ana bilgisayar, port, parola ve **pricing uygulamasının kendi Redis veritabanı indeksini** — enjekte eder; böylece bu uygulama fiyat verilerini RPC üzerinden istemek yerine doğrudan kaynaktan okuyabilir |

`pricing`, varlığından haberdar olmaya değer olan seçenektir: tasarımı gereği
uygulamalar arasıdır, veritabanı indeksi sizin tarafınızdan yazılmak yerine
daemon tarafından tahsis edilir ve başka hiçbir mekanizma bir uygulamaya başka
bir uygulamanın Redis'ine bağlantı sağlamaz.

Omnitron bunları okur, eksik altyapıyı sağlar ve çözümlenen ortam
değişkenlerini (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) başlangıçta
uygulamaya enjekte eder. Uygulama hiçbir zaman altyapı adreslerini koda sabit
(hardcode) olarak yazmaz.

→ Tam başvuru kılavuzu: [Altyapı](./infrastructure.md).

### Yaşam döngüsü kancaları (Lifecycle hooks) {#lifecycle-hooks}

Uygulama ve süreç düzeyindeki `hooks` alanları aynı yapıya sahiptir:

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
doğruluk kontrolleri için `beforeStart`, önbellek ısıtma (cache priming) için
`afterStart`, sağlık yoklamasına özel kontroller sunmak için `onHealthCheck`
kullanın. Eyleme dönüştürülebilir `message` değerlerine sahip adlandırılmış
`checks` döndürün: `details` gibi keyfi alanlar süreç sağlık sözleşmesinin bir
parçası değildir. Daemon hem CLI hem de Console için kontrol adlarını ve
mesajlarını korur. Bkz. [alan hazırlığı](./diagnostics.md#domain-readiness).

### Özel rotalar (Custom routes) {#custom-routes}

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

Özel rotalar, aynı HTTP aktarım katmanı üzerinde Netron tarafından dışa açılan
servislerle yan yana yer alır.

## Daemon yapılandırması — `IDaemonConfig` (proje yapılandırması değil) {#daemon-config--idaemonconfig-not-project-config}

Daemon'ın kendi yapılandırması — yollar, portlar, rol, küme, gizli anahtarlar (secrets), sağlık izleyici (health-monitor) — `omnitron.config.ts` içinde **yer almaz**. Varsayılanlar kod içine gömülüdür (bkz. [Daemon / yapılandırma varsayılanları](./daemon.md#daemon-configuration)). Desteklenen örnek (instance) politikalarını `~/.omnitron/config.json` (veya seçili `OMNITRON_HOME`) dosyasında kalıcı hale getirin. CLI bayrakları ve ortam değişkenleri yalnızca açıkça dışa aktardıkları ayarları geçersiz kılar. Bunlar çalışma zamanında canlı değiştirilen değerler değil, başlangıç ayarlarıdır.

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
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  ownerRecovery?: { authorityFile?: string }; // path to mode-0600 commissioned owner-recovery authority JSON (master only)
  requestRateLimit?: { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? };
  httpRateLimit?:    { windowMs?, maxRequests?, globalMaxRequests?, trustProxy?, enabled? }; // legacy alias
  releaseStore?:     { root?: string; retention?: { keepPerStack?: number; maxAgeDays?: number } };
  releaseBuildConcurrency?: number;
  executionHost?:    { mode?: 'coupled' | 'resident'; socketPath?: string };
  files?:            { enabled?: boolean; roots?: Array<{ id: string; label: string; path: string; readOnly?: boolean }> };
  webapp?:           { enabled?: boolean; distDir?: string };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, startupTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
  terminal?: Partial<TerminalPolicy>; // programmatic IDaemonConfig startup policy
}
```

### Veritabanı yedekleme politikası {#database-backup-policy}

Bu alanı daemon'ın mevcut `config.json` dosyasına, diğer ayarları ve özel dosya izinlerini koruyarak birleştirin:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Değer milisaniye cinsinden pozitif bir tam sayıdır ve en fazla `86400000` (24 saat) olabilir. Belirtilmezse 30 dakika seçilir. Aynı süre bütçesi; akışlar, sıkıştırma ve kalıcı dosya yayınlama dahil olmak üzere her yerel veya Docker PostgreSQL döküm (dump) ve geri yükleme (restore) işlemini kapsar. Geçersiz değerler, yedekleme RPC'si ve zamanlamalar kullanılabilir hale gelmeden önce başlangıcı reddeder. S3 nesne aktarımları ve Tor arşivleri bu ayarı kullanmaz.

Değiştirilen bir politikayı planlı bir yeniden başlatma veya gözden geçirilmiş bir [arka uç değiştirme](./backend-handoff.md) üzerinden yükleyin. Etkin `databaseTimeoutMs` değerini ve son zamanlanmış geçişi `omnitron backup schedules --json` ile okuyun. Zaman sınırı, büyüyen bir arşivin yazılması için harcanan süreyi içerir. Süre dolduğunda, tanılama çıktısı aşamayı ve işlenen arşiv bayt sayısını bildirir. Gzip dökümü için bu sayı sıkıştırılmış bayt miktarıdır. PostgreSQL, sıkıştırılmamış aktarım ilerlemesini ayrı olarak bildirir. Süre bütçesini artırırken depolama alanında tüm arşiv için yer olduğunu doğrulayın. Bir geri yükleme süresi dolmadan önce uygulanan SQL veritabanında kalabilir. Bkz. [yedekleme ve geri yükleme](./cli.md#backups).

#### Yerel veritabanlarını zamanlanmış dökümlerden hariç tutma {#scheduled-database-exclusions}

0.4.13 sürümü, daemon'ın `config.json` dosyasına `backups.scheduledDatabaseExclusions` alanını ekler. Bunu tam `project/stack/database` hedeflerinden oluşan bir listeye ayarlayın. `project/stack` adını veren bir girdi, bu ana makinedeki o yığındaki tüm PostgreSQL veritabanlarını kapsar. Örneğin bir geliştirici, mevcut saatlik zamanlama diğer veritabanlarını korumaya devam ederken yeniden üretilebilir bir önbelleği ve geçici bir çalışma ortamını hariç tutabilir.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Belirtilmemiş veya boş bir liste, uygun tüm veritabanlarını dahil eder. Daemon, politikayı başlangıçta zamanlanmış `all`, `full` ve tek veritabanlı geçişlere uygular. Kontrol düzlemi (control-plane), daemon durumu (daemon-state) ve diğer kaynak yedekleri normal kapsamlarını korur. Gözden geçirilmiş bir yeniden başlatma veya arka uç değiştirme sonrasında `omnitron backup schedules --json` komutu yüklenen hariç tutmaları, bunların kapsadığı erişilebilir veritabanlarını ve her geçiş tarafından kaydedilen hariç tutmaları gösterir. Manuel yedekleme ve geri yükleme hâlâ kayıtlı veritabanı kaynağını kullanır. Zamanlanmış rotasyon, hariç tutulan bir veritabanına ait arşivleri saklar. Ayrıca kayıtlı kaynakları bir hariç tutmayla eşleşebilecek eski arşivleri de korur. Diğer veritabanları normal rotasyonlarını sürdürür.

## Çalışma zamanı DTO'ları (RPC tarafından döndürülür) {#runtime-dtos-returned-by-rpc}

Bu yapılar `omnitron status` JSON çıktısında ve web uygulaması verilerinde yer alır.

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
}
```

### `AggregatedMetricsDto`, `AggregatedHealthDto`, `LogEntryDto`, `AppDiagnosticsDto` {#aggregatedmetricsdto-aggregatedhealthdto-logentrydto-appdiagnosticsdto}

`src/config/types.ts` içinde tanımlanmıştır — tam alan yapıları için oraya başvurun. CLI ve web uygulaması bunları doğrudan tiplendirilmiş `DaemonClient` aracılığıyla tüketir.

## Doğrulama {#validation}

`defineSystem()` modül yüklemesi sırasında senkron olarak doğrulama yapar:

| Kontrol                                       | Fırlatılan Hata                                 |
| --------------------------------------------- | ----------------------------------------------- |
| `name` eksik veya dize (string) değil         | `DefineSystemError`                             |
| `processes` boş                               | `DefineSystemError('At least one process must be defined')` |
| `name` alanı olmayan işlem (process)          | `DefineSystemError('Every process must have a name')` |
| `module` alanı olmayan işlem (process)        | `DefineSystemError('Process X must have a module path')` |
| Yinelenen işlem adı                           | `DefineSystemError('Duplicate process name X')` |
| HTTP portu 1–65535 aralığında tam sayı değil  | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket portu 1–65535 aralığında tam sayı değil | `DefineSystemError('Process X has invalid WebSocket port N')` |

Geçersiz yapılandırmalar `import('bootstrap.js')` aşamasında başarısız olur — daemon hatayı yüzeye çıkarır ve uygulamayı `errored` olarak işaretler.

## Yükleyici davranışı {#loader-behaviour}

`loader.ts`, CLI çalıştırıldığında `omnitron.config.ts` dosyasını geçerli çalışma dizininden (CWD) yukarıya doğru otomatik olarak algılar. Çözümleme sırası:

1. `omnitron up` üzerinde açıkça belirtilen `--config <path>`.
2. Geçerli çalışma dizinindeki (CWD) `omnitron.config.ts`.
3. Dosya sistemi köküne kadar üst dizinlere doğru taranan `omnitron.config.ts`.

`IEcosystemAppEntry` üzerindeki `cwd` alanı, uygulamayı tanımlayan yapılandırma dosyasının dizinine otomatik olarak ayarlanır — uygulama girdisi içindeki göreli yollar daemon'ın çalışma dizinine göre değil, proje köküne göre çözümlenir. Manuel olarak geçersiz kılmaya nadiren ihtiyaç duyulur.

## Önerilen dizin yapısı {#recommended-layout}

:::filetree{title="my-monorepo/"}
- `omnitron.config.ts` — defineEcosystem({...})
- `apps/`
  - `api/`
    - `src/bootstrap.ts` — defineSystem({...})
    - `src/modules/http.module.ts`
    - `src/modules/worker.module.ts`
    - `config/default.json` — OmnitronAppConfig
    - `dist/bootstrap.js` — derlenmiş çıktı (artefact)
  - `ingest/`
- `infra/`
  - `nginx/` — ağ geçidi (gateway) yapılandırmaları (ecosystem.gateway tarafından referans alınır)
- `package.json`
:::

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Gizli anahtarları (secrets) `omnitron.config.ts` içine koymak.** Bu dosya sürüm kontrolüne (commit) eklenir. `omnitron secret set` kullanın ve uygulama içinde `process.env` üzerinden okuyun.
- **Aynı uygulamada `bootstrap` ve `script` alanlarını bir arada kullanmak.** Birini seçin: yeni kodlar için `bootstrap`, yalnızca eski klasik uygulamalar için `script`.
- **Yığınlar genelinde port numaralarını sabit kodlamak (hardcode).** Geliştirme ve hazırlık (dev / staging) ortamlarının tek bir ana makinede bir arada bulunabilmesi için `portOffsets` kullanın.
- **`topology.expose` olmadan `instances > 1` kullanmak.** Havuz (pool) çalışanları `expose` olmadan kardeş süreçler için görünmezdir. Ya bunu ekleyin ya da havuzu kaldırın.
- **Her yerde `critical: true` kullanmak.** Aksi takdirde herhangi bir çökme daemon'ı durdurur. `critical` ayarını yalnızca yokluğu dağıtımı gerçekten geçersiz kılan tek uygulama için saklayın.
- **`OmnitronAppConfig` kullanmak yerine altyapı eklemek için `config/default.json` dosyasını elle düzenlemek.** Şema doğrulanır — bildirimsel (declarative) yaklaşım doğru yoldur.

## Etkileşimli SSH politikası {#interactive-ssh-policy}

`IDaemonConfig.terminal`, bir daemon'ı programatik olarak oluştururken veya başlatırken (`DaemonStartOptions`) `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` ve `disconnectTimeoutMs` alanlarını kabul eder. Bu ayarlar `omnitron.config.ts` dosyasından okunmaz. Bkz. [SSH politika tablosu ve varsayılanlar](./terminal.md#session-lifetime-and-limits).


## Dosya çalışma alanı dışa aktarımları {#file-workspace-exports}

`~/.omnitron/config.json` içindeki `files` alanı, düğüm başına yönetici dosya erişimini yapılandırır; bir proje ekosistemi ayarı değildir. Belirtilmezse, daemon'ın işletim sistemi izinleri dahilinde `/` dosya sistemini dışa açar. Dışa aktarımları devre dışı bırakmak için `enabled: false` veya `roots: []` ayarlayın. Açıkça belirtilen bir `roots` dizisi, varsayılanı `{ id, label, path, readOnly? }` girdileriyle değiştirir. Yapılandırma örnekleri ve sınırlar için bkz. [Dosya çalışma alanı](./files.md#configure-access-per-node).

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — bu yapılandırmaların neleri yönettiği
- [Daemon](./daemon.md) — kendi yapılandırması ve yaşam döngüsü
- [Orkestratör](./orchestrator.md) — `defineSystem`'ın başlatma sırasında neye dönüştüğü
- [Altyapı](./infrastructure.md) — `OmnitronAppConfig` derinlemesine inceleme
- [CLI](./cli.md) — bu yapılandırmayı okuyan komutlar
