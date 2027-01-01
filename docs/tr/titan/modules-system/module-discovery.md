---
sidebar_position: 3
id: "tr/titan/modules-system/module-discovery"
slug: "/tr/docs/titan/modules-system/module-discovery"
title: "Modül Keşfi"
description: "Modüllerin nasıl bulunduğu, yüklendiği ve sıralandığı."
locale: "tr"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# Modül Keşfi {#module-discovery}

`Application.create(...)` içinde modül keşfi **varsayılan olarak açıkça tanımlıdır**.
`autoDiscovery: true` / `scanPaths` veya `app.discoverModules()` aracılığıyla
dosya sistemi keşfini özellikle etkinleştirmediğiniz sürece, uygulamanın yüklediği
her modüle kök modülün `imports` grafiğinden ulaşılır (`titan()` basit API'sinin
varsayılan olarak `autoDiscovery: true` seçeneğini etkinleştirdiğini unutmayın).

## Keşif taraması {#the-discovery-walk}

`Application.create(RootModule)` çalıştığında:

1. Kök modül kayıt defterine eklenir.
2. Kök modülün her bir `import` girdisi taranır.
3. İçe aktarılan her modül için kendi `import` girdileri taranır.
4. Keşif, yeni bir modül kalmayana kadar genişlik öncelikli (breadth-first) olarak devam eder.
5. Her benzersiz modül tam olarak bir kez kaydedilir.

Sonuç, topolojik olarak sıralanmış bir modül listesidir. Bağımlılıkların
kendilerine bağımlı olan bileşenlerden önce gelmesi için sağlayıcılar (providers)
kapsayıcıya bu sırayla kaydedilir.

## Neden açıkça belirtilir {#why-this-is-explicit}

Alternatif yaklaşım olan otomatik dosya sistemi taramasının üç ciddi
sorunu vardır:

- **Sürprizler.** Yanlış dizine bir dosya eklemek kodu sessizce yükler.
  Bir dosyayı yeniden adlandırmak, çalışma zamanını `git diff` çıktısında
  görünmeyen şekillerde değiştirir.
- **Test kırılganlığı.** Kısmi bir modül kümesi yükleyen testler,
  başlatma sırasında üretim ortamından farklılaşır.
- **Yavaş başlatma.** Dosya sistemi taramaları kötü ölçeklenir; açık
  içe aktarmalar O(repo-boyutu) değil, O(gerçekte-yüklenen-modüller) karmaşıklığındadır.

Açık grafik, tam olarak kodunuzun söylediği şekilde çalışan bir çalışma
zamanı karşılığında yalnızca birkaç ekstra `imports: [...]` satırıdır.

## Kayıtlı küme {#the-registered-set}

Keşiften sonra kayıt defteri şunları tutar:

| Özellik                                           | Tür           |
| ------------------------------------------------- | ------------- |
| Modül sınıf referansı                             | `Function`    |
| Modül adı (varsayılan olarak sınıf adı)           | `string`      |
| Modül sürümü (isteğe bağlı)                       | `string`      |
| Statik veya dinamik bayrağı                       | `boolean`     |
| Çözümlenen içe aktarmalar (tekilleştirme sonrası) | `IModule[]`   |
| Çözümlenen sağlayıcılar                           | `Provider[]`  |
| Çözümlenen dışa aktarmalar                        | `Token[]`     |

Bunları `module:registered` olayı üzerinden veya programatik olarak
`app.modules` aracılığıyla inceleyebilirsiniz.

## Döngülerin tespiti {#detecting-cycles}

Keşif taraması modüller arasındaki döngüleri tespit eder. Bir döngü,
başlatma sırasında tam döngü yoluyla birlikte hata fırlatır:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Modül içe aktarma döngüleri `TitanError` olarak ortaya çıkar. DI kapsayıcısı
içindeki sağlayıcı düzeyindeki bağımlılık döngüleri ise Nexus'tan gelen
ayrı bir `CircularDependencyError` hatasıdır.)

Çözüm yapısaldır — paylaşılan parçayı üçüncü bir modüle çıkarın veya
bağımlılıklardan birini tersine çevirin (genellikle bir geri çağırım veya
arayüz aracılığıyla). Bkz. [Döngüsel Bağımlılıklar](../di/circular-dependencies.md).

## Tembel yükleme {#lazy-loading}

Bazı uygulamalar modülleri isteğe bağlı olarak yüklemek ister (üretimde
yer alan ancak her başlatmada çalışmaması gereken yönetici özellikleri,
özellik bayrağıyla etkinleştirilen isteğe bağlı entegrasyonlar gibi).

Başlatma sonrası dinamik modül kaydı için `Application`, `app.registerDynamic(module)`
metodunu sunar. Başlatma zamanında seçim için tercih edilen kalıplar şunlardır:

- **Koşullu içe aktarmalar.** Kök modülün `imports` dizisini başlatma sırasında
  koşullu olarak oluşturun:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Koşullu sağlayıcılar.** Bir modül içinde, Nexus'tan gelen `ConditionalProvider`
  türünü kullanarak yalnızca bir yapılandırma bayrağı ayarlanmışsa sağlayıcıları
  kaydedin:

  ```typescript
  @Module({
    providers: [
      {
        provide:   BillingService,
        useClass:  BillingService,
        condition: (ctx) => ctx.container.resolve(ConfigService).get('billing.enabled'),
        fallback:  { useClass: NoopBillingService },
      },
    ],
  })
  export class BillingModule {}
  ```

  Koşullu alanlar `condition` (`ResolutionContext` üzerinde çalışan bir koşul
  fonksiyonu) ve `fallback` (koşul yanlış olduğunda kullanılan sağlayıcı)
  alanlarıdır. `@omnitron-dev/titan/nexus` içindeki `createConditionalProvider`
  yardımcısı da aynı yapıyı üretir.

Bunlara `Application.create` zamanında karar verilir. Çalışma zamanında gerçek
anlamda dinamik yükleme/kaldırma ise çoklu uygulama düzeyinde bir konudur;
bunun için Omnitron orkestratörünü kullanın.

Sağlayıcı kaydı ve çözümlemesi için [bağımlılık enjeksiyonu](../di/overview.md) bölümüne bakın.
