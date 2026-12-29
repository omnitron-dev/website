---
sidebar_position: 2
id: "tr/titan/configuration/sources"
slug: "/tr/docs/titan/configuration/sources"
title: "Yapılandırma Kaynakları"
description: "Dosyalar, ortam değişkenleri, argv, nesneler, uzak sunucu — yapılandırmayı içeri almanın her yolu."
locale: "tr"
canonicalId: "titan/configuration/sources"
canonicalSha256: "660e7aa43c8e084f"
---

# Yapılandırma Kaynakları {#configuration-sources}

Bir kaynak kısmi bir yapılandırma nesnesi üretir. Birden fazla kaynak birleştirilir;
uygulamanızın gördüğü şey bunların birleşimidir.

Aşağıdaki şekiller `@omnitron-dev/titan/module/config` içindeki gerçek `ConfigSource`
birleşim (union) türleridir:

```typescript
type ConfigSource =
  | IFileConfigSource
  | IEnvironmentConfigSource
  | IArgvConfigSource
  | IObjectConfigSource
  | IRemoteConfigSource;
```

## Beş yerleşik kaynak türü {#five-built-in-source-types}

### Dosya — JSON / YAML / TOML / INI / .env {#file--json--yaml--toml--ini--env}

```typescript
{
  type:     'file',
  path:     'config/default.yaml',
  format?:  'json' | 'yaml' | 'toml' | 'ini' | 'env',  // auto-detected if omitted
  encoding?: 'utf8',
  transform?: (data) => data,
  optional?: false,
}
```

Başlangıçta bir dosya okur. `format` belirtilmemişse biçim uzantıdan
otomatik olarak algılanır.

> `format` türü `'toml' | 'ini'` değerlerini kabul eder, ancak mevcut
> `ConfigLoaderService` yalnızca `json`, `yaml`, `env` ve `properties`
> biçimlerini ayrıştırır — `toml`/`ini` geçirmek yükleme sırasında hata fırlatır.
> Yükleyici desteği eklenene kadar desteklenen biçimlerden birini kullanın.

#### `optional` neyi bağışlar {#what-optional-forgives}

`optional: true`, dosyanın MEVCUT OLMAYABİLECEĞİ anlamına gelir. Dosyanın
HATALI OLABİLECEĞİ anlamına gelmez.

Eksik bir yol `{}` döndürür ve başlatma devam eder; bu seçeneğin amacı da
budur — çoğu makinede bulunmayan, git tarafından yok sayılan bir `config/local.yaml`
dosyası gibi. Ancak MEVCUT olan ve kullanılamayan bir dosya — ayrıştırılamayan
içerik, desteklenmeyen bir `format`, okunamayan bir yol — `optional` olsun ya da
olmasın hata fırlatır.

Sınır, yükleyicinin zaten çizdiği yerde çizilir: varlık kontrolünde. İsteğe
bağlı bir YAML dosyasındaki bir yazım hatası eskiden eksik bir dosya kadar
kolayca atlanıyordu; böylece uygulama, okuması söylenen dosyanın yok sayıldığına
dair hiçbir belirti olmadan varsayılanlarla başlıyordu. Bu, `optional` seçeneğinin
en az göze alabileceği hatadır, çünkü dosyayı yazan operatör onun yürürlükte
olduğuna inanır.

İki durum kod içinde — yükleyici hatayı `malformed` olarak işaretleyerek —
mesaj metnini eşleştirmek yerine ayırt edilir; dolayısıyla ifade biçimi değişse
bile bu davranış değişmez.

### Ortam değişkenleri {#environment-variables}

```typescript
{
  type:      'env',
  prefix?:   'APP_',
  separator?: '__',                                   // for nested paths
  transform?: 'lowercase' | 'uppercase' | 'camelCase' | (key, value) => any,
}
```

`prefix` ile eşleşen ortam değişkenleri yapılandırma anahtarlarına dönüşür.
`separator: '__'` olduğunda `APP_DATABASE__URL`, `database.url` olur.

### Argv {#argv}

```typescript
{
  type:    'argv',
  prefix?: '--app-',
}
```

Komut satırı bayraklarını okur.

### Satır içi nesne {#inline-object}

```typescript
{
  type: 'object',
  data: { port: 3000, debug: true },
}
```

`value` değil `data` olduğuna dikkat edin. Doğrudan bir nesnedir; ayrı bir
dosyayı gerektirmeyen varsayılanlar için kullanışlıdır.

### Uzak HTTP {#remote-http}

```typescript
{
  type:    'remote',
  url:     'https://config.internal/my-app',
  headers?: { Authorization: 'Bearer …' },
  timeout?: 5_000,
  retry?:   3,
}
```

Her `load()` / `reload()` çağrısında yapılandırmayı bir kez getirir (periyodik
olarak yoklama **yapmaz**). `ConfigLoaderService.loadRemote()` varsayılan olarak
`timeout: 5_000` ms ve `5xx`, `408`, `429`, `AbortError` ile geçici ağ
hatalarında 200 ms–2 s üstel geri çekilme (exponential backoff) + jitter ile
`retry: 3` deneme kullanır.

## Kaynak sıralaması {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Ready[(loaded config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Kaynaklar listelendikleri sırayla birleştirilir (derin birleştirme — her
yaprak anahtar için sonraki kazanır):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Doğal sıralama uygun olmadığında temel `IConfigSource` üzerinde açıkça
`priority` de atayabilirsiniz.

## Geleneksel kaynak düzeni {#conventional-source-layout}

Yaygın bir kalıp:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [
    { type: 'file', path: 'config/default.yaml' },
    { type: 'file', path: 'config/local.yaml', optional: true },
    { type: 'env',  prefix: 'APP_' },
  ],
})
```

- `default.yaml` — git'e eklenir, makul varsayılanlar içerir.
- `local.yaml` — git tarafından yok sayılır, geliştirici geçersiz kılmaları.
- `APP_*` ortam değişkenleri — üretim gizli bilgileri, dinamik altyapı parametreleri.

Ortama özgü dosyalar (`production.yaml` vb.), başlangıçta uygulamanızın
ortam algılamasından hesaplanan bir `path` değerine sahip ek bir kaynak
eklenerek yüklenebilir.

## Özel kaynaklar {#custom-sources}

`ConfigLoaderService` sınıfını genişleterek veya bir kayıt ara katmanı
(registration shim) ile birlikte `IConfigSource` arayüzünü uygulayarak kendi
yükleyicinizi sağlayın. Her ikisi de `@omnitron-dev/titan/module/config`
tarafından dışa aktarılır.

## Karşıt kalıplar {#anti-patterns}

- **Git'e işlenen dosyalarda gizli bilgiler.** `config/default.yaml`
  üretim gizli bilgilerini içermemelidir. Ortam değişkenlerini veya bir
  gizli bilgi yöneticisini (secret manager) kullanın.
- **Kullanıcı girdisinden dinamik yapılandırma yolları.** Bir yapılandırma
  enjeksiyonu (config-injection) güvenlik açığıdır. Yalnızca statik yollar
  veya güvenilir kaynaklardan gelen değerler kullanın.
- **Büyük monolitik yapılandırma.** 500 satırlık bir `default.yaml` dosyasını
  takip etmek zordur. Alana özgü dosyalara bölün ve bunları ayrı ayrı yükleyin.
