---
sidebar_position: 7
id: "tr/omnitron/configuration"
slug: "/tr/docs/omnitron/configuration"
title: "Yapılandırma"
description: "omnitron.config.ts, defineEcosystem() ve defineSystem() yapılarının tüm alanları."
locale: "tr"
canonicalId: "omnitron/configuration"
canonicalSha256: "d550fb0ea68e9e97"
---

# Yapılandırma {#configuration}

Tek bir depo, [birçok yığına sahip tek bir projedir](./projects.md). Paylaşılan uygulama tanımları için kök yapılandırmayı kullanın; ek yapılandırmalar, ek projeler oluşturmadan adlandırılmış yığınlar ekleyebilir.

Omnitron iki dosya tarafından yönlendirilir:

| Dosya | Amaç | İçe Aktarımlar |
| ---- | ------- | ------- |
| `omnitron.config.ts` (depo kökü) | **Ecosystem** — hangi uygulamaların var olduğu, yığınlar, altyapı | `defineEcosystem({ ... })` |
| `apps/<name>/src/bootstrap.ts` (uygulama başına) | **System** — uygulamanın hangi süreçleri çalıştırdığı | `defineSystem({ ... })` |

Ekosistem, `default` olarak veri veya bir factory dışa aktarır; bootstrap ise kendi sistem tanımını dışa aktarır. Ekosistem yükleyici, seçili proje dizininde önce `omnitron.config.ts`, ardından `.js` ve sonrasında `.mjs` dosyalarını kontrol eder. `loadEcosystemConfigFile` ile açıkça belirli bir dosya seçilebilir. Daemon, başlatma sırasında her uygulamanın bootstrap dosyasını okur.

`apps/omnitron/src/config/` (types.ts, define-ecosystem.ts, define-system.ts, defaults.ts) ile doğrulanmıştır.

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

Yapılandırma bölümleri belirtilmediğinde supervisor, izleme (monitoring) ve günlükleme (logging) kendi varsayılan değerlerini kullanır.

### Factory'ler ve taze yapılandırma okumaları {#factories-and-fresh-configuration-reads}

Asenkron bir factory, derleme girdilerini çalışma zamanı gizli anahtarlarından (secret) ayırabilir:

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

Varsayılan faz `runtime`'dır. Olağan sürüm oluşturucu `release` fazını sağlar; örneğin token'ını okumasına gerek yoktur. Örnekte seçilen uygulamanın yine de bir bootstrap, script veya kesin bir sürüm referansı bildirmesi gerekir. Derleme girdileri ve içe aktarılan kayıtlar [kaynak kabulüne](./releases.md) dahil edilir.

Her okuma işlemi, gerçek dosyayı ve tam yerel içe aktarma grafiğini yeni ve kısa ömürlü bir süreçte değerlendirir. Geçişli (transitive) bir içe aktarmayı değiştirmek bir sonraki yeniden yüklemede etkisini gösterir; önceki bir seçimden kalan ESM veya CommonJS önbelleği tutulmaz. TypeScript, `import.meta.url`, `createRequire`, çağrıyı yapan çalışma dizini ve geçerli ortam normal anlamlarını korur. Göreceli uygulama yolları daha sonra yapılandırma dizinine sabitlenir; açıkça belirtilen mutlak `cwd` korunur.

Factory; sade bildirim nesneleri, diziler ve sonlu ilkel değerler döndürür. İsteğe bağlı `undefined` değerleri korunur. Sonuç içindeki fonksiyonlar, erişimciler (accessor), sınıf örnekleri, döngüler, semboller ve bigint değerleri sessizce kaldırılmak veya dönüştürülmek yerine reddedilir. Çalıştırılabilir yaşam döngüsü kancalarını ekosistem sonucuna değil `defineSystem` içine koyun. Bir factory servis başlatmamalı veya denetleyicinin `process.env` değerini değiştirmeye bel bağlamamalıdır: okuma işleminden sonra süreci sonlanır. Yapılandırma, dosya sistemi ve ağ erişimine sahip güvenilir çalıştırılabilir kod olmaya devam eder; bu izolasyon izinleri değil, tazeliği ve yaşam süresini kontrol eder.

```typescript
import { loadEcosystemConfig, loadEcosystemConfigFile } from '@omnitron-dev/omnitron/config';

const config = await loadEcosystemConfig(projectDirectory, 'runtime', { timeoutMs: 30_000 });
const build = await loadEcosystemConfigFile(configFile, 'release', { timeoutMs: 30_000 });
```

`EcosystemLoadOptions.timeoutMs` varsayılan olarak 60 saniyedir ve on dakikaya kadar pozitif bir değer kabul eder. Tanım ve ekosistem okumaları aynı alt süreç yaşam döngüsünü kullanır: çağıran taraf sonucu ve sürecin sonlanmasını bekler, zaman aşımı okuyucuyu sonlandırır ve üst sürecin bağlantısının kesilmesi bekleyen asenkron okumayı bitirir. Çıktı özeldir ve 1 MiB ile sınırlıdır; döndürülen veri ise 16 MiB ile sınırlıdır. Hatalar, sınırlı uzunlukta ve kimlik bilgileri gizlenmiş bir neden ve sebep (cause) bilgisi saklar. İçe aktarma çıktısı CLI JSON çıktısını kirletmez.

### Üst düzey alanlar — `IEcosystemConfig` {#top-level-fields--iecosystemconfig}

| Alan           | Tür                                                        | Zorunlu | Varsayılan                           |
| -------------- | ---------------------------------------------------------- | :------: | ------------------------------------ |
| `project`      | `string`                                                   |          | —                                    |
| `apps`         | `IEcosystemAppEntry[]`                                     |    ✓     | —                                    |
| `stacks`       | `Record<StackName, IStackConfig>`                          |          | —                                    |
| `infrastructure` | `InfrastructureConfig`                                   |          | —                                    |
| `gateway`      | `{ port?, configDir?, image? }`                            |          | port `8080`, imaj `openresty/openresty:alpine` |
| `supervision`  | `{ strategy, maxRestarts, window, backoff }`               |    ✓     | one_for_one / 5 / 60 000 ms / expo  |
| `monitoring`   | `{ healthCheck, metrics }`                                 |    ✓     | 15 sn / 5 sn                         |
| `logging`      | `{ level, maxSize, maxFiles, compress, databaseRetentionDays }` |    ✓     | info / 50 MB / 10 / true / 14 gün   |

`StackName` tipi `'dev' | 'test' | 'staging' | 'prod' | string` şeklindedir.

### `IEcosystemAppEntry` {#iecosystemappentry}

`apps[]` içindeki her bir girdi:

```typescript
interface IEcosystemAppEntry {
  name:           string;
  bootstrap?:     string;      // bootstrap mode (preferred)
  script?:        string;      // classic mode (legacy)
  enabled?:       boolean;     // default true
  critical?:      boolean;     // daemon shuts down if this crashes past maxRestarts
  dependsOn?:     string[];    // start order
  env?:           Record<string, string>;
  cwd?:           string;      // auto-stamped to project dir
  restartPolicy?: IRestartPolicy;
  startupTimeout?: number;
  watch?:         string | IWatchConfig | false;
  readiness?:     AppReadinessConfig;
}
```

| Alan            | Amaç                                                                      |
| --------------- | ------------------------------------------------------------------------- |
| `name`          | Benzersiz uygulama kimliği — her CLI komutu tarafından kullanılır        |
| `bootstrap`     | `cwd` konumuna göre göreceli veya mutlak kaynak ya da derlenmiş bootstrap yolu |
| `script`        | Klasik bir `main.ts` dosyasının yolu (eski tek süreçli uygulamalar)      |
| `enabled`       | `false` değeri `startAll` sırasında bu uygulamayı atlar                  |
| `critical`      | `maxRestarts` sınırını aşan çökmeler **daemon**'ı durdurur               |
| `dependsOn`     | Bu uygulamayı başlatmadan önce belirtilen uygulamaların sağlıklı (healthy) duruma gelmesini bekler |
| `env`           | Süreç ortam değişkenlerinin üzerine birleştirilen uygulama düzeyindeki ortam değişkenleri |
| `cwd`           | Göreceli yollar için temel dizin; otomatik olarak yapılandırma dizinine sabitlenir |
| `restartPolicy` | Ekosistem `supervision` ayarının uygulama bazında geçersiz kılınması     |
| `startupTimeout`| Başarısız sayılmadan önce hazır (ready) el sıkışması için azami ms süresi |
| `watch`         | Geliştirme modu dosya izleme: string=dizin; tam yapılandırma; veya `false` |

Bir ekosistem girdisi tek bir uygulamayı tanımlar. Kopya sayılarını `processes[].instances` ile tekil `defineSystem` süreç girdileri üzerinde bildirin; klasik bir `script` girdisi tek bir süreç başlatır. Uygulama genelinde geçerli bir `instances` geçersiz kılması yoktur. Mevcut bir yapılandırmadaki birim dışı bir çarpan, istenenden daha az süreci sessizce başlatmak yerine yaşam döngüsü değişikliklerinden önce reddedilir. Çalışma zamanında havuz yeniden boyutlandırması `omnitron scale <app> <count> --process <pool>` komutunu kullanır ve bildirilen topolojiyi yeniden yazmaz.

### `AppReadinessConfig` {#appreadinessconfig}

`probes`, benzersiz olarak adlandırılmış 1–16 adet kontrol içerir. `intervalMs` (1–300 saniye, varsayılan 5 saniye) sonuçların yeniden kullanımını sınırlar; `timeoutMs` (100 ms–10 saniye, varsayılan 3 saniye) her bir HTTP kontrolünü sınırlar. HTTP yoklamaları (probe) `url`, isteğe bağlı başarılı `expectedStatus` ve 1–16 adet birebir JSON skaler alanı içeren isteğe bağlı `expect` alanını bildirir. Klasik uygulama başına bir kalp atışı (heartbeat) yoklaması, `cwd` konumuna göre göreceli `file` ve `maxAgeMs` (1 saniye–24 saat) alanlarını bildirir. Bu raporda birden fazla alan kontrolünü birleştirin. Bootstrap uygulamaları tamamlanan işleri `hooks.onHealthCheck` aracılığıyla bildirir. Bkz. [hazır olma ve kalp atışı örnekleri](./diagnostics.md#classic-services-and-completed-work).

### `IWatchConfig` {#iwatchconfig}

```typescript
interface IWatchConfig {
  directory: string;        // relative to cwd or absolute
  include?:  string[];      // additional directories
  ignore?:   string[];      // whole path segments; merged with defaults
  debounce?: number;        // default 300 ms
}
```

Dosya sistemi izleyici (watcher) tam yol segmentlerini karşılaştırır: `['test']` bir test dizinini hariç tutar; `['test/**']` bir glob deseni değildir ve hiçbir segmentle eşleşmez. Varsayılanlar arasında `node_modules`, `dist`, `.git` ve test dizinleri bulunur. Bootstrap kaynak değişiklikleri, çalışma alanı kütüphaneleri dahil olmak üzere derleyicinin içe aktarma grafiğini kullanır. Her iki izleyici modu için [geliştirme reçetesine](./recipes.md) bakın.

İzleme (watch), paylaşılan bir sahip (owner) içindeki bir uygulama politikasıdır. Kurulu sürümler, diğer uygulamalar geliştirme modunu kullansa bile hem izleyicilerden hem de kaynak derlemesinden hariç tutulur. Bu sürümlerin `releaseRoot` değeri kurulu yürütme sınırını işaretler; başlatma makbuzları ve bütünlük kontrolleri yine de dosyalarını doğrular. Sürüm kabulünü atlamak için bir kaynak girdisine `releaseRoot` eklemeyin.

`watch: false`, bir kaynak girdisi için otomatik yeniden derlemeyi ve yeniden başlatmayı bastırır; açık bir yeniden başlatma yine de güncel TypeScript kaynaklarını derler. İzlemeyi devre dışı bırakmak, izleyicinin kapatılmasını bekler ve kuyruğa alınmış otomatik yeniden başlatmaları iptal eder. İzlemeyi etkinleştirmek, devre dışı olduğu sırada yapılan değişiklikleri başka bir düzenleme gerektirmeden uzlaştırır.

Bir yeniden başlatma işlemi uygulamayı durduruyorken uygulama açıkça yeniden tanımlanırsa, birebir aynı bir yeniden tanımlama dahil olmak üzere önceki yeniden başlatma isteği iptal edilir. Uygulama mevcut tanımıyla durdurulmuş olarak kalır; uygulamayı inceleyin ve açıkça başlatın. Uygulamanın tanımı değişmediğinde, yalnızca küresel izlemeyi devre dışı bırakmak önceden kabul edilmiş bir yeniden başlatmanın tamamlanmasına izin verir.

Kurulu bir yığını durdurmak ve sürdürmek, doğrulanan sürümünü bu izleme politikasından bağımsız olarak korur. Bu garantiler güncel bir yürütme sahibi gerektirir; yalnızca denetleyiciyi güncellemek, eski bir yürütme sahibine zaten yüklenmiş olan izleyiciyi değiştiremez.

### `IStackConfig` {#istackconfig}

Bir yığın (stack), proje içindeki bir ortamın kapsamını belirler. Başlatma ve otomatik kurtarma, etkin yığınları bağımsız olarak kabul eder: yerel Docker kullanılabilirliği, uzak bağlantıyı veya harici altyapı kullanan yığınları engellemez. Sağlama (provisioning) hataları etkilenen yığına bağlı kalır ve yığın bir ila on beş dakika arasında kendi üstel geri çekilme (exponential backoff) süresiyle yeniden dener. Çalışan ve performansı düşmüş yığınlar uygulama gözetimi (supervision) altında kalır; kurtarma işlemi bunları toptan yeniden başlatmaz.

```typescript
interface IStackConfig {
  infrastructureOwnership?: 'stack' | 'controller' | 'external';
  managedOrigin?:      { project: string; stack: string };
  type:               'local' | 'remote' | 'cluster';
  watch?:             boolean;
  nodes?:             IStackNode[];
  infrastructure?:    Partial<InfrastructureConfig>;
  settings?:          IStackSettings;
  apps?:              string[] | 'all';
  portRange?:         { start: number; end: number };
  serviceOverrides?:  Record<string, IServiceOverride>;
}
```

| Alan              | Etki                                                                                |
| ----------------- | ----------------------------------------------------------------------------------- |
| `type`            | `local` — tek ana bilgisayar; `remote` — tek uzak ana bilgisayar; `cluster` — çoklu düğüm |
| `infrastructureOwnership` | `stack` (varsayılan) sağlama/göç işlemlerinin sahibidir; `controller` sahip olmayan üretilmiş bir düğüm tahsisidir; `external` açıkça yapılandırılmış mevcut servisleri kullanır |
| `managedOrigin`   | `controller` tahsisleri için zorunlu kaynak proje/yığın bağlaması; hiçbir zaman proje temel adından çıkarılmaz |
| `watch`           | Yönetilen kaynak uygulamalar için varsayılan `true`; gerektiğinde açıkça devre dışı bırakın |
| `nodes`           | `remote`/`cluster` için: `IStackNode` katılımcılarının listesi                      |
| `infrastructure`  | Ekosistem `infrastructure` ayarının yığın bazında geçersiz kılınması               |
| `settings`        | Konteyner ön eki, port ofsetleri, ortam değişkenleri, günlük düzeyi               |
| `apps`            | `'all'` veya açık liste — bu yığında hangi ekosistem uygulamalarının çalışacağı    |
| `portRange`       | Yığın servisleri için bu aralık dahilinde otomatik port tahsis eder                |
| `serviceOverrides`| Bildirilen altyapının servis bazında geçersiz kılınması (harici ana bilgisayara yönlendirme vb.) |

Sahip olmayan (non-owning) modlar yalnızca yerel uygulama tahsisleri için geçerlidir. Açık uygulama bağlantı ayarlarını korurlar, yığın düzeyindeki altyapı bildirimleri ile `serviceOverrides` ayarlarını reddederler ve diğer yığınlara ait olabilecek ekosistem altyapı varsayılanlarını yok sayarlar. Gereksinim keşfi, bir düğüme yedek servisler oluşturma veya bunların göç (migration) işlemlerini çalıştırma yetkisi vermez. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

### `IStackNode` {#istacknode}

```typescript
interface IStackNode {
  host:   string;
  port?:  number;                                  // daemon port; default 9700
  role:   'app' | 'database' | 'cache' | 'gateway' | 'worker' | 'master';
  apps?:  string[];                                // default 'all'
  ssh?:   { user?; privateKey?; port? };
  label?: string;
}
```

Her uzak düğüm kendi omnitron daemon'ını çalıştırır (genellikle bir
**slave** olarak). Master daemon, `OmnitronSync` servisi aracılığıyla
durum replikasyonunu koordine eder.

### `IStackSettings` {#istacksettings}

```typescript
interface IStackSettings {
  redisDbOffset?:    number;   // stack gets non-overlapping Redis DB range
  containerPrefix?: string;    // default `${project}-${stack}`
  env?:             Record<string, string>;
  logLevel?:        'fatal'|'error'|'warn'|'info'|'debug'|'trace';
  portOffsets?:     { postgres?, redis?, minio? };
}
```

Port ofsetleri, aynı ana makinede `dev` ve `staging` yığınlarını yan yana
çalıştırmanıza olanak tanır:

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

| Strateji        | Davranış                                                                                   |
| --------------- | ------------------------------------------------------------------------------------------ |
| `one_for_one`   | Yalnızca çöken uygulamayı yeniden başlat; diğerleri çalışmaya devam eder                   |
| `one_for_all`   | Biri çöktüğünde tüm uygulamaları yeniden başlat (atomik yığın yeniden başlatma)            |
| `rest_for_one`  | Çöken uygulamayı + ondan sonra başlatılan her uygulamayı yeniden başlat (basamaklı onarım) |

Varsayılanlar: `one_for_one` / `5` yeniden başlatma / `60 000` ms pencere /
üstel geri çekilme (exponential backoff) `{ initial: 1 000, max: 30 000, factor: 2 }`.

### `monitoring` {#monitoring}

```typescript
monitoring: {
  healthCheck: { interval: 15_000, timeout: 5_000 },
  metrics:     { interval: 5_000, historyMaxAge: '7d' },
}
```

| Alan                    | Etki                                                                        |
| ----------------------- | --------------------------------------------------------------------------- |
| `healthCheck.interval`  | Yoklamaların (probe) ne sıklıkla çalıştığı (varsayılan 15 sn)               |
| `healthCheck.timeout`   | Yoklama başına zaman aşımı sınırı (varsayılan 5 sn)                         |
| `metrics.interval`      | Örnekleme sıklığı (varsayılan 5 sn)                                         |
| `metrics.historyMaxAge` | Kalıcı geçmiş süresi (varsayılan olarak `7d`); Titan bu süreyi doğrular     |
| `metrics.retention`     | Eski sayısal ayar; kalıcı depoyu kontrol etmez                              |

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
`databaseRetentionDays` ise **tabloyu** sınırlar — farklı bir arıza moduna
sahip farklı bir depo; bu ayar var olana kadar tablonun hiçbir sınırı yoktu:
geliştirme ana makinesi 13 GB `logs` boyutuna ulaşmıştı. İki hafta, hafta sonundan
kalma bir olayı araştırmak için yeterince uzun ve tablonun diskteki en büyük
öğe olmaktan çıkması için yeterince kısadır.

Saklama politikası (retention) satırları siler; dosyayı küçültmez. Postgres
boşaltılan sayfaları tablo içinde tutar ve yeniden kullanır, dolayısıyla bir kez
büyümüş olan bir tablo diskte büyük kalır — `doctor` bunu ayrı olarak `db.bloated`
şeklinde raporlar ve `VACUUM FULL` veya `pg_repack` ile geri kazanmanızı söyler.
Canlı satır sayısından çok daha büyük bir `logs` tablosu, saklama politikasının
çalıştığı ancak alanın işletim sistemine geri verilmediği anlamına gelir.

Daemon, aldığı yapılandırmada bu anahtar bulunmadığında saklama politikasını
**kapatır** — toplayıcı (collector) içinde seçilecek yanlış bir varsayılan,
kimsenin silmesini istemediği geçmişi silebilirdi. Normal yolla yüklenen
yapılandırmalar yukarıdaki varsayılanı taşır; elle oluşturulanlar taşımaz.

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

Yapılandırıldığında Omnitron, her yığın için bir OpenResty/Lua gateway
konteyneri sağlar — ters vekil (reverse proxy), bakım modu (Redis üzerinden
yönetilir), hız sınırlama (rate limiting) ve gelecekteki PoW captcha.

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

| Alan             | Tür                                                                                                                  | Zorunlu |
| ---------------- | -------------------------------------------------------------------------------------------------------------------- | :-----: |
| `name`           | `string`                                                                                                             |    ✓    |
| `version`        | `string`                                                                                                             |    ✓    |
| `processes`      | `IProcessEntry[]` — en az 1 öğe içermelidir                                                                          |    ✓    |
| `requires`       | `IAppRequirements` *(kullanımdan kaldırıldı; `config/default.json` içinde `omnitronConfig.infrastructure` kullanın)* |         |
| `auth`           | Uygulama düzeyinde kimlik doğrulama yöneticisi / JWT yapılandırması                                                  |         |
| `config`         | `{ sources?, envPrefix? }`                                                                                           |         |
| `shutdown`       | `{ timeout?, priority?, drainConnections? }`                                                                         |         |
| `hooks`          | `beforeCreate`, `afterCreate`, `beforeStart`, `afterStart`, `beforeStop`, `afterStop`, `onHealthCheck`               |         |
| `omnitronConfig` | `OmnitronAppConfig` — bildirimsel altyapı (database, redis, s3, özel servisler)                                      |         |
| `env`            | `Record<string, string>`                                                                                             |         |
| `cwd`            | `string`                                                                                                             |         |
| `observability`  | `{ metrics?, tracing?, logging? }`                                                                                   |         |

### `IProcessEntry` — `defineSystem`'in kalbi {#iprocessentry--the-heart-of-definesystem}

Her girdi tam olarak bir fork'a (veya `instances > 1` olduğunda N fork'tan oluşan
bir havuza) dönüşür.

```typescript
interface IProcessEntry {
  name:            string;
  module:          string;     // path to the @Module file
  critical?:       boolean;
  instances?:      number;     // > 1 = PM pool with load balancing
  topology?:       { expose?: boolean; access?: string[] };
  transports?:     { http?: IHttpTransportConfig; websocket?: IWebSocketTransportConfig };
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

- `expose: true` — Omnitron bu süreçteki `@Service` üst verilerini otomatik
  olarak keşfeder ve uygulamanın özel Netron bağlamına bir proxy kaydeder.
  Havuzlar yük dengelemeli dağıtım kullanır; tekiller (singleton) ise mevcut alt
  süreçlerini izler.
- `access: [...]` — bu sürecin ihtiyaç duyduğu Netron servis adlarının listesi.
  Bootstrap, proxy'leri DI içine `createToken('topology:{ServiceName}')`
  altında enjekte eder.

Servis adları tek bir uygulama başlatması içinde çözümlenir. Başka bir projedeki
veya yığındaki özdeş adlar bağımsızdır; tek bir uygulama içinde yinelenen
sağlayıcılar başlangıcın başarısız olmasına yol açar. Bkz.
[uygulama servis izolasyonu](./topology.md#application-service-isolation).

`access`, enjekte edilen kardeş proxy'leri bildirir. Tek bir uygulamadaki
süreçler onun özel servis ad alanını paylaşır. Bu kardeşler arasında işletim
sistemi izolasyonu veya yöntem bazlı yetkilendirme oluşturmaz.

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

Netron'u bu belirli süreçten söz konusu protokoller üzerinden dışa açmak için
`transports.http.port` veya `.websocket.port` değerlerini ayarlayın.

#### Ölçekleme (havuz modu, `instances > 1`) {#scaling-pool-mode-instances--1}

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

`auto` stratejisi `titan-pm` otomatik ölçekleyicisini kullanır — orkestratör,
hedeflere göre işçi (worker) ekler veya kaldırır. `fixed`, yükten bağımsız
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

`auth: false` açıkça devre dışı bırakır; belirtilmediğinde uygulamanın kimlik
doğrulama ayarını devralır.

### `OmnitronAppConfig` — bildirimsel altyapı (uygulama bazlı `config/default.json`) {#omnitronappconfig--declarative-infrastructure-per-app-configdefaultjson}

`config/default.json` içindeki `omnitron` anahtarının altında yer alır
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

| Alan             | Tür                                                       |
| ---------------- | --------------------------------------------------------- |
| `database`       | `boolean \| { dialect?, pool?, extensions?, dedicated? }` |
| `redis`          | `boolean \| { prefix?, dedicated? }`                      |
| `s3`             | `boolean \| { bucket?, quota? }`                          |
| `services`       | `{ discovery?, notifications?, quotes? }`                 |
| `infrastructure` | `Record<string, IServiceRequirement>` — özel konteynerler |

`services`, daemon'ın sizin için sağladığı altyapı yerine bağladığı paylaşılan
yetenekleri etkinleştirir:

| Bayrak          | Neyi bağlar                                                                                                                                                                                                                 |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `discovery`     | Uygulamayı servis keşfine (service discovery) kaydeder                                                                                                                                                                      |
| `notifications` | Uygulamayı bildirimler (notifications) Redis veritabanına bağlar                                                                                                                                                            |
| `quotes`        | `quotesRedis` bilgilerini — ana makine, port, parola ve **quotes uygulamasının kendi Redis veritabanı indeksini** — enjekte eder; böylece bu uygulama fiyat verilerini RPC üzerinden quotes'a sormak yerine doğrudan kaynaktan okuyabilir |

`quotes`, varlığının bilinmesine değer olan seçenektir: tasarımı gereği
uygulamalar arasıdır, veritabanı indeksi sizin tarafınızdan yazılmak yerine daemon
tarafından tahsis edilir ve başka hiçbir şey bir uygulamaya başka bir
uygulamanın Redis'ine bağlantı sağlamaz.

Omnitron bunları okur, eksik altyapıyı sağlar ve çözümlenmiş ortam
değişkenlerini (`DATABASE_URL`, `REDIS_URL`, `SEARCH_URL`) başlangıçta
uygulamaya enjekte eder. Uygulama hiçbir zaman altyapı adreslerini koda sabit
olarak yazmaz.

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
tutarlılık kontrolleri için `beforeStart`, önbellek hazırlığı için `afterStart`
ve sağlık yoklamasına özel kontroller sunmak için `onHealthCheck` kullanın.
Eyleme geçirilebilir `message` değerlerine sahip adlandırılmış `checks` döndürün:
`details` gibi keyfi alanlar süreç sağlığı sözleşmesinin bir parçası değildir.
Daemon, hem CLI hem de Console için kontrol adlarını ve mesajlarını korur. Bkz.
[alan hazırlığı](./diagnostics.md#domain-readiness).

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

Özel rotalar, aynı HTTP aktarımı üzerinde Netron ile dışa açılan servislerle
yan yana yer alır.

## Daemon yapılandırması — `IDaemonConfig` (proje yapılandırması değil) {#daemon-config--idaemonconfig-not-project-config}

Daemon'ın kendi yapılandırması — yollar, portlar, rol, küme, gizli anahtarlar (secrets),
sağlık monitörü — `omnitron.config.ts` içinde **yer almaz**. Varsayılanlar
kodun içine gömülüdür (bkz. [Daemon / yapılandırma varsayılanları](./daemon.md#daemon-configuration)).
Desteklenen örnek (instance) politikalarını `~/.omnitron/config.json` (veya seçili
`OMNITRON_HOME`) içinde kalıcı hale getirin. CLI bayrakları ve ortam değişkenleri yalnızca
açıkça dışa aktardıkları ayarları geçersiz kılar. Bunlar çalışma zamanında anlık değiştirilen
mutasyonlar değil, başlangıç ayarlarıdır.

```typescript
interface IDaemonConfig {
  socketPath:  string;     // ~/.omnitron/daemon.sock
  port:        number;     // TCP, default 9700
  host:        string;     // bind address; default 127.0.0.1
  httpPort:    number;     // default 9800
  pidFile:     string;     // ~/.omnitron/daemon.pid
  stateFile:   string;     // ~/.omnitron/state.json
  logDir:      string;     // ~/.omnitron/logs
  role:        'master' | 'slave';
  master?:     { host: string; port: number };
  sync?:       ISyncConfig;
  cluster?:    { enabled, discovery?: 'postgres', clusterId?, leaseTtlMs?, heartbeatInterval? };
  secrets?:    { provider: 'file'|'env'; path?; passphrase? };
  auth?:       { jwtSecret? };
  healthMonitor?: { intervalMs?, concurrency?, offlineTimeoutMs?, ...retentionDays? };
  applicationReadiness?: Record<string, AppReadinessConfig>; // qualified app names, HTTP fallback
  backups?: { databaseTimeoutMs?: number; scheduledDatabaseExclusions?: string[] };
}
```

### Veritabanı yedekleme politikası {#database-backup-policy}

Bu alanı daemon'ın mevcut `config.json` dosyasıyla birleştirin; diğer ayarlarını
ve özel dosya izinlerini koruyun:

```json
{
  "backups": {
    "databaseTimeoutMs": 1800000
  }
}
```

Değer, milisaniye cinsinden pozitif bir tam sayıdır ve en fazla `86400000` (24 saat) olabilir.
Belirtilmezse 30 dakika seçilir. Aynı süre bütçesi; akışlar, sıkıştırma ve kalıcı dosya
yayınlama dahil olmak üzere her yerel veya Docker PostgreSQL dump ve geri yükleme (restore)
işlemini kapsar. Geçersiz değerler, yedekleme RPC'si ve zamanlamalar kullanıma açılmadan önce
başlatmayı reddeder. S3 nesne aktarımları ve Tor arşivleri bu ayarı kullanmaz.

Değiştirilen bir politikayı planlı bir yeniden başlatma veya gözden geçirilmiş bir
[backend değişimi](./backend-handoff.md) üzerinden yükleyin. Etkin `databaseTimeoutMs`
değerini ve son zamanlanmış geçişi `omnitron backup schedules --json` ile okuyun.
Zaman aşımı sınırı, büyüyen bir arşivi yazmak için harcanan süreyi de içerir. Süre dolduğunda
tanılama çıktısı aşamayı ve işlenen arşiv baytlarını raporlar. Bir gzip dump için bu sayı
sıkıştırılmış baytlardır. PostgreSQL sıkıştırılmamış aktarım ilerlemesini ayrı olarak
raporlar. Süre bütçesini artırırken depolamada tüm arşiv için yeterli alan olduğunu doğrulayın.
Geri yükleme süresi dolmadan önce uygulanan SQL veritabanında kalabilir. Bkz. [yedekleme ve geri yükleme](./cli.md#backups).

#### Yerel veritabanlarını zamanlanmış dump'lardan hariç tutma {#scheduled-database-exclusions}

0.4.13 sürümü daemon'ın `config.json` dosyasına `backups.scheduledDatabaseExclusions`
alanını ekler. Bunu tam `project/stack/database` hedeflerinden oluşan bir liste olarak
ayarlayın. `project/stack` biçiminde adlandırılan bir girdi, bu ana bilgisayardaki o yığında
(stack) bulunan tüm PostgreSQL veritabanlarını kapsar. Örneğin bir geliştirici, mevcut saatlik
zamanlama diğer veritabanlarını korumaya devam ederken yeniden üretilebilir bir önbelleği ve
geçici (scratch) bir ortamı hariç tutabilir.

```json
{
  "backups": {
    "scheduledDatabaseExclusions": ["catalog/dev/cache", "catalog/scratch"]
  }
}
```

Belirtilmeyen veya boş bir liste tüm uygun veritabanlarını dahil eder. Daemon, politikayı
başlangıçta zamanlanmış `all`, `full` ve tek veritabanı geçişlerine uygular. Control-plane,
daemon-state ve diğer kaynak yedeklemeleri normal kapsamlarını korur. Gözden geçirilmiş bir
yeniden başlatma veya backend değişiminin ardından `omnitron backup schedules --json`;
yüklenen hariç tutmaları, bunların kapsadığı erişilebilir veritabanlarını ve her geçiş tarafından
kaydedilen hariç tutmaları gösterir. Manuel yedekleme ve geri yükleme hâlâ kaydedilmiş
veritabanı kaynağını kullanır. Zamanlanmış rotasyon, hariç tutulan bir veritabanına ait
arşivleri saklar. Ayrıca, kaydedilmiş kaynakları bir hariç tutmayla eşleşebilecek durumdaki
eski arşivleri de korur. Diğer veritabanları normal rotasyonlarını sürdürür.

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

`src/config/types.ts` içinde tanımlanmıştır — tam alan yapıları için oraya bakın.
CLI ve web uygulaması bunları doğrudan tipli `DaemonClient` üzerinden tüketir.

## Doğrulama {#validation}

`defineSystem()` modül yüklenirken eşzamanlı olarak doğrulama yapar:

| Kontrol                                       | Fırlattığı hata                                 |
| --------------------------------------------- | ----------------------------------------------- |
| `name` eksik veya string değil                | `DefineSystemError`                             |
| `processes` boş                               | `DefineSystemError('At least one process must be defined')` |
| `name` alanı olmayan işlem (process)          | `DefineSystemError('Every process must have a name')` |
| `module` alanı olmayan işlem (process)        | `DefineSystemError('Process X must have a module path')` |
| Yinelenen işlem adı                           | `DefineSystemError('Duplicate process name X')` |
| HTTP portu 1–65535 aralığında tam sayı değil  | `DefineSystemError('Process X has invalid HTTP port N')` |
| WebSocket portu 1–65535 aralığında tam sayı değil | `DefineSystemError('Process X has invalid WebSocket port N')` |

Geçersiz yapılandırmalar `import('bootstrap.js')` aşamasında başarısız olur — daemon
hatayı yüzeye çıkarır ve uygulamayı `errored` olarak işaretler.

## Yükleyici davranışı {#loader-behaviour}

`loader.ts`, CLI çalıştırıldığında `omnitron.config.ts` dosyasını CWD'den yukarı doğru
otomatik olarak algılar. Çözümleme sırası:

1. `omnitron up` komutunda açıkça belirtilen `--config <path>`.
2. CWD içindeki `omnitron.config.ts`.
3. Dosya sistemi köküne kadar üst dizinlerde yürüyerek bulunan `omnitron.config.ts`.

`IEcosystemAppEntry` üzerindeki `cwd` alanı, uygulamayı bildiren yapılandırmanın dizinine
otomatik olarak sabitlenir — uygulama girdisi içindeki göreceli yollar daemon'ın çalışma
dizinine göre değil, proje köküne göre çözümlenir. Manuel olarak geçersiz kılmak nadiren gerekir.

## Önerilen dizin düzeni {#recommended-layout}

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
  - `nginx/` — ağ geçidi (gateway) yapılandırmaları (ecosystem.gateway tarafından referans verilir)
- `package.json`
:::

## Kaçınılması gereken kalıplar (Anti-patterns) {#anti-patterns}

- **Gizli anahtarları (secrets) `omnitron.config.ts` içine koymak.** Bu dosya
  depoya commit edilir. `omnitron secret set` kullanın ve uygulama içinde
  `process.env` üzerinden okuyun.
- **Aynı uygulamada `bootstrap` ve `script` seçeneklerini karıştırmak.** Birini seçin:
  yeni kodlar için `bootstrap`, yalnızca eski klasik uygulamalar için `script`.
- **Yığınlar (stacks) arasında port numaralarını sabit kodlamak.** Geliştirme (dev) / hazırlık (staging)
  ortamlarının tek bir ana bilgisayarda birlikte çalışabilmesi için `portOffsets` kullanın.
- **`topology.expose` olmadan `instances > 1` kullanmak.** Havuz çalışanları (workers),
  `expose` olmadan kardeş süreçlere görünmezdir. Ya bunu ekleyin ya da havuzu kaldırın.
- **Her yerde `critical: true` kullanmak.** Bu durumda herhangi bir çökme daemon'ı
  durdurur. `critical` ayarını yalnızca yokluğu dağıtımı gerçekten geçersiz kılan
  tek uygulamaya ayırın.
- **`OmnitronAppConfig` kullanmak yerine altyapı eklemek için `config/default.json` dosyasını elle düzenlemek.**
  Şema doğrulanır — bildirimsel (declarative) yaklaşım doğru yoldur.

## Etkileşimli SSH politikası {#interactive-ssh-policy}

`daemon.terminal`; `enabled`, `maxSessions`, `maxSessionsPerOwner`, `idleTimeoutMs`, `absoluteTimeoutMs` ve `disconnectTimeoutMs` alanlarını kabul eder. Bkz. [SSH politika tablosu ve örneği](./terminal.md#session-lifetime-and-limits). Bu, tarayıcı ayarlarından bağımsız olarak daemon tarafından uygulanan bir başlangıç politikasıdır.


## Dosya çalışma alanı dışa aktarımları {#file-workspace-exports}

`~/.omnitron/config.json` içindeki `files`, düğüm (node) başına yönetici dosya erişimini yapılandırır; proje ekosistemi ayarı değildir. Belirtilmezse `/` dosya sistemini daemon'ın işletim sistemi izinleri dahilinde dışa açar. Dışa aktarımları devre dışı bırakmak için `enabled: false` veya `roots: []` ayarlayın. Açıkça belirtilen bir `roots` dizisi, varsayılanı `{ id, label, path, readOnly? }` girdileriyle değiştirir. Yapılandırma örnekleri ve sınırlar için bkz. [Dosya çalışma alanı](./files.md#configure-access-per-node).

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — bu yapılandırmaların yönettiği bileşenler
- [Daemon](./daemon.md) — kendi yapılandırması ve yaşam döngüsü
- [Orkestratör](./orchestrator.md) — başlatma sırasında `defineSystem` yapısının dönüştüğü biçim
- [Altyapı](./infrastructure.md) — `OmnitronAppConfig` derinlemesine incelemesi
- [CLI](./cli.md) — bu yapılandırmayı okuyan komutlar
