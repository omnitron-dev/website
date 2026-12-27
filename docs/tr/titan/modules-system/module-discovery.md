---
sidebar_position: 3
id: "tr/titan/modules-system/module-discovery"
slug: "/tr/docs/titan/modules-system/module-discovery"
title: "Modül Keşfi"
description: "Modüllerin nasıl bulunduğu, yüklendiği ve sıralandığı."
locale: "tr"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# Modül Keşfi {#module-discovery}

Modül keşfi **açıkça (explicit)** yapılır. Titan, başlatma sırasında modüller için
dosya sistemini taramaz. Uygulamanın yüklediği her modüle, kök modülün `imports`
grafiğinden ulaşılabilir.

## Keşif yürüyüşü {#the-discovery-walk}

`Application.create(RootModule)` çalıştığında:

1. Kök modül kayıt defterine eklenir.
2. Kök modülün her bir `import` öğesi taranır.
3. İçe aktarılan her modül için kendi `import` öğeleri taranır.
4. Keşif, yeni bir modül kalmayana kadar genişlik öncelikli olarak devam eder.
5. Her benzersiz modül tam olarak bir kez kaydedilir.

Sonuç, topolojik olarak sıralanmış bir modül listesidir. Sağlayıcılar,
bağımlılıkların bağımlı öğelerden önce gelmesi için kapsayıcıya bu sırayla kaydedilir.

## Neden açıkça belirtilir {#why-this-is-explicit}

Alternatif yaklaşım olan otomatik dosya sistemi taramasının üç ciddi sorunu vardır:

- **Sürpriz davranışlar.** Yanlış dizine bir dosya eklemek, kodun sessizce
  yüklenmesine neden olur. Bir dosyanın adını değiştirmek, çalışma zamanını `git diff`
  çıktısında görünmeyen şekillerde değiştirir.
- **Test kırılganlığı.** Kısmi bir modül kümesi yükleyen testler, başlatma anında
  üretim ortamından sapar.
- **Yavaş başlangıç.** Dosya sistemi taramaları kötü ölçeklenir; açık içe aktarmalar
  O(depo-boyutu) değil, O(gerçekten-yüklenen-modüller) karmaşıklığındadır.

Açık grafik, tam olarak kodunuzun söylediği gibi çalışan bir çalışma zamanı
karşılığında yalnızca birkaç ekstra `imports: [...]` satırı anlamına gelir.

## Kayıtlı küme {#the-registered-set}

Keşiften sonra kayıt defteri şunları tutar:

| Özellik                                            | Tür          |
| -------------------------------------------------- | ------------ |
| Modül sınıfı referansı                             | `Function`   |
| Modül adı (varsayılan olarak sınıf adı)            | `string`     |
| Modül sürümü (isteğe bağlı)                        | `string`     |
| Statik veya dinamik bayrağı                        | `boolean`    |
| Çözümlenmiş içe aktarmalar (tekilleştirme sonrası) | `IModule[]`  |
| Çözümlenmiş sağlayıcılar                           | `Provider[]` |
| Çözümlenmiş dışa aktarmalar                        | `Token[]`    |

`module:registered` olayı aracılığıyla veya programatik olarak `app.modules`
üzerinden inceleyebilirsiniz.

## Döngüleri algılama {#detecting-cycles}

Keşif yürüyüşü, modüller arasındaki döngüleri algılar. Bir döngü, başlatma
sırasında tam döngü yoluyla birlikte hata fırlatır:

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

(Modül içe aktarma döngüleri `TitanError` olarak ortaya çıkar. DI kapsayıcısı
içindeki sağlayıcı düzeyindeki bağımlılık döngüleri ise Nexus kaynaklı ayrı bir
`CircularDependencyError` hatasıdır.)

Çözüm yapısaldır — paylaşılan parçayı üçüncü bir modüle çıkarın veya bağımlılıklardan
birini tersine çevirin (genellikle bir geri çağırma işlevi veya arayüz aracılığıyla).
Bkz. [Döngüsel Bağımlılıklar](../di/circular-dependencies.md).

## Gecikmeli yükleme {#lazy-loading}

Bazı uygulamalar modülleri isteğe bağlı olarak yüklemek ister (üretim ortamına
gönderilen ancak her başlatmada çalışmaması gereken yönetici özellikleri veya özellik
bayrağıyla etkinleştirilen isteğe bağlı entegrasyonlar gibi).

Titan, çalışma zamanında yerleşik gecikmeli modül yükleme desteğine sahip değildir.
Tercih edilen desenler şunlardır:

- **Koşullu içe aktarmalar.** Kök modülün `imports` dizisini başlatma sırasında
  koşullu olarak oluşturun:

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **Koşullu sağlayıcılar.** Bir modül içinde, yalnızca bir yapılandırma bayrağı
  ayarlıysa Nexus'taki `ConditionalProvider` türünü kullanarak sağlayıcıları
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

  Koşullu alanlar `condition` (`ResolutionContext` üzerinde çalışan bir koşul işlevi)
  ve `fallback` (koşul yanlış olduğunda kullanılan sağlayıcı) alanlarıdır.
  `@omnitron-dev/titan/nexus` içindeki `createConditionalProvider` yardımcı işlevi
  aynı yapıyı üretir.

Bunlara `Application.create` aşamasında karar verilir. Çalışma zamanında gerçek
anlamda dinamik yükleme/kaldırma ise çoklu uygulama kapsamına girer; bunun için
Omnitron orkestratörünü kullanın.

Sağlayıcı kaydı ve çözümlemesi için [bağımlılık enjeksiyonu](../di/overview.md) bölümüne bakın.
