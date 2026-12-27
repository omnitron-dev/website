---
sidebar_position: 2
id: "tr/titan/configuration/sources"
slug: "/tr/docs/titan/configuration/sources"
title: "Yapılandırma Kaynakları"
description: "Dosyalar, ortam değişkenleri, argv, nesneler, uzak kaynaklar — yapılandırmayı içeri almanın her yolu."
locale: "tr"
canonicalId: "titan/configuration/sources"
canonicalSha256: "3d8f8abe5159fac7"
---

# Yapılandırma Kaynakları {#configuration-sources}

Bir kaynak kısmi bir yapılandırma nesnesi üretir. Birden fazla kaynak birleştirilir;
uygulamanızın gördüğü şey bu birleşimdir.

Aşağıdaki yapılar, `@omnitron-dev/titan/module/config` içindeki gerçek `ConfigSource`
birleşim (union) türüdür:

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

Başlangıçta bir dosyayı okur. `format` belirtilmemişse biçim uzantıdan
otomatik olarak algılanır.

> `format` türü `'toml' | 'ini'` değerlerini kabul eder, ancak mevcut
> `ConfigLoaderService` yalnızca `json`, `yaml`, `env` ve
> `properties` biçimlerini ayrıştırır — `toml`/`ini` geçilmesi yükleme
> sırasında hata fırlatır. Yükleyici desteği eklenene kadar desteklenen
> biçimlerden birini kullanın.

#### `optional` seçeneğinin göz ardı ettiği durumlar {#what-optional-forgives}

`optional: true`, dosyanın MEVCUT OLMAYABİLECEĞİ anlamına gelir. Dosyanın HATALI
olabileceği anlamına gelmez.

Eksik bir yol `{}` döndürür ve başlatma devam eder; bu seçeneğin amacı da
budur — çoğu makinede bulunmayan ve git tarafından yoksayılan bir
`config/local.yaml` dosyası gibi. Ancak MEVCUT OLAN ve kullanılamayan bir dosya
— ayrıştırılamayan içerik, desteklenmeyen bir `format`, okunamayan bir yol —
`optional` olsun ya da olmasın hata fırlatır.

Sınır, yükleyicinin zaten çizdiği yerde çizilir: varlık kontrolü. İsteğe
bağlı bir YAML dosyasındaki yazım hatası eskiden eksik bir dosya kadar kolayca
atlanıyordu; bu yüzden uygulama, okuması söylenen dosyanın yoksayıldığına dair
hiçbir belirti olmadan varsayılanlarla başlıyordu. Bu, `optional` seçeneğinin
en az göze alabileceği hatadır; çünkü dosyayı yazan operatör onun devrede
olduğuna inanır.

İki durum kod içinde bir mesaj metnini eşleştirerek değil, yükleyicinin hatayı
`malformed` olarak işaretlemesiyle birbirinden ayrılır; bu nedenle ifade biçimi
değişse bile bu davranış değişmez.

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
`separator: '__'` olduğunda `APP_DATABASE__URL`, `database.url` haline gelir.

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

`value` değil `data` kullanıldığına dikkat edin. Değişmez (literal) bir
nesnedir; ayrı bir dosya gerektirmeyen varsayılan değerler için kullanışlıdır.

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

Yapılandırmayı bir URL'den çeker. Periyodik yeniden çekme davranışı uygulamaya
bağlıdır; güncel davranış için `ConfigLoaderService` kaynak kodunu kontrol edin.

## Kaynak sıralaması {#source-ordering}

```mermaid
flowchart LR
  S1[file: default.yaml] --> Merge[deep merge]
  S2[file: local.yaml] --> Merge
  S3[env: APP_*] --> Merge
  S4[argv: --app-*] --> Merge
  Merge --> Validate{schema?}
  Validate -- valid --> Frozen[(frozen config)]
  Validate -- invalid --> Throw[/throw TitanError BAD_REQUEST/]
```

Kaynaklar listelendikleri sırayla birleştirilir (derin birleştirme — her
yaprak anahtarda sonraki kazanır):

```typescript
sources: [
  { type: 'object', data: { db: { url: 'localhost', pool: { max: 10 } } } },
  { type: 'env',    prefix: 'APP_' },        // APP_DB__URL=prod-db
]
// Result: { db: { url: 'prod-db', pool: { max: 10 } } }
```

Doğal sıralamanın kullanışsız olduğu durumlarda temel `IConfigSource` üzerinde
açıkça `priority` da atayabilirsiniz.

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

- `default.yaml` — git'e işlenmiş, makul varsayılan değerler.
- `local.yaml` — git tarafından yoksayılan, geliştirici geçersiz kılmaları.
- `APP_*` ortam değişkenleri — üretim gizli bilgileri, dinamik altyapı
  parametreleri.

Ortama özgü dosyalar (`production.yaml` vb.), `path` değeri başlangıçta
uygulamanızın ortam algılamasından hesaplanan ek bir kaynak eklenerek
yüklenebilir.

## Özel kaynaklar {#custom-sources}

`ConfigLoaderService` sınıfını genişleterek veya `IConfigSource` ile birlikte
bir kayıt ara katmanı (registration shim) uygulayarak kendi yükleyicinizi
sağlayabilirsiniz. Kaynak arayüzü ve yükleyici
`@omnitron-dev/titan/module/config/config-loader.service.ts` içinde yer alır.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Git'e işlenen dosyalarda gizli bilgiler.** `config/default.yaml` üretim
  gizli bilgilerini içermemelidir. Ortam değişkenlerini veya bir gizli bilgi
  yöneticisini (secret manager) kullanın.
- **Kullanıcı girdisinden gelen dinamik yapılandırma yolları.** Bir
  yapılandırma enjeksiyonu açığıdır. Yalnızca statik yolları veya güvenilir
  kaynaklardan gelen değerleri kullanın.
- **Büyük monolitik yapılandırma.** 500 satırlık bir `default.yaml` dosyasını
  anlamak ve yönetmek zordur. Alanlara göre ayrı dosyalara bölün ve bunları
  tek tek yükleyin.
