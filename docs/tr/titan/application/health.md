---
sidebar_position: 4
id: "tr/titan/application/health"
slug: "/tr/docs/titan/application/health"
title: "Sağlık"
description: "Canlılık, hazırlık durumu ve gösterge tabanlı toplama."
locale: "tr"
canonicalId: "titan/application/health"
canonicalSha256: "9c70ad52ba92683a"
---

# Sağlık {#health}

Bir Titan uygulaması üç bağımsız sinyal bildirir:

| Sinyal                  | Yanıtladığı soru                                               | Başarısızlık anlamı                           |
| ----------------------- | -------------------------------------------------------------- | --------------------------------------------- |
| **Canlılık (Liveness)** | Süreç hayatta ve yanıt verebilir durumda mı?                   | Beni yeniden başlat                           |
| **Hazırlık (Readiness)**| Yük dengeleyici şu anda bana trafik göndermeli mi?             | Beni rotasyondan çıkar, çalışır durumda bırak |
| **Sağlıklı (Healthy)**  | Bağımlı olduğum her bileşen şu anda çalışıyor mu?              | İncele; hizmette performans düşüşü olabilir   |

Çekirdek doğrudan bir toplu durum özeti sunar: `app.health()` kayıtlı her modülün sağlık durumunu birleştiren bir `IHealthStatus` döndürür ve `app.checkHealth(moduleName)` tek bir modülün durumunu döndürür. Daha kapsamlı gösterge kaydı ve HTTP yoklamaları [`titan-health`](../modules/health) ekosistem modülünden gelir.

## Uygulama içinden sağlık durumunu okuma {#reading-health-from-inside-the-app}

`titan-health`, bir `HealthService` sağlar ve göstergeleri uygulamaya kaydeder. Toplu sağlık durumunu okumanız gereken yerlerde bunu enjekte edin:

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

Dönüş değerinin tam yapısı ve belirteç (token) adları `titan-health` paketinde yer alır — kanonik API için paket kaynağına başvurun.

## Göstergeler {#indicators}

Bir *gösterge* (indicator), "bu bağımlılık sağlıklı mı?" sorusunu yanıtlar. Toplayıcı (aggregator), kayıtlı kaynaklardan göstergeleri toplar ve bunları en kötü durumun baskın çıktığı (worst-status-wins) bir kuralla birleştirir:

| Bileşim                                       | Sonuç       |
| --------------------------------------------- | ----------- |
| Tümü `healthy`                                | `healthy`   |
| Herhangi biri `degraded`, hiç `unhealthy` yok | `degraded`  |
| Herhangi biri `unhealthy`                     | `unhealthy` |

`degraded` bir uyarıyı; `unhealthy` ise başarısız bir kontrolü bildirir. Hazırlık durumu (readiness), uygulamanın belirli bir iş yüküne hizmet verip veremeyeceğine karar verir. Diğer kontroller geçti diye operasyonel bir hata uyarıya dönüşmemelidir ve hazırlık durumu trafiğe izin verdiğinde bile uyarı görünür kalmalıdır.

## Gösterge ekleme {#adding-an-indicator}

Gösterge arayüzü ve kayıt yardımcısı `titan-health` içinde yer alır. Tipik olarak:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

Ardından bunu kaydedin. İki yol vardır ve bunlar eşdeğer değildir:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

`indicators` dizisi sınıfları **argümansız** (`new IndicatorClass()`) oluşturur; bu nedenle bu şekilde kaydedilen `StripeHealth`, `stripe === undefined` alır ve kayıt sırasında değil ilk kontrolünde başarısız olur. Bunu yalnızca hiçbir bağımlılığa ihtiyaç duymayan göstergeler için kullanın; diğerlerini DI üzerinden çözümleyin ve örneği doğrudan verin.

## Canlılık ve hazırlık durumu karşılaştırması {#liveness-vs-readiness}

Çekirdek bu iki kavramı kasıtlı olarak ayırır. İki senaryo bu ayrımı önemli kılar:

- **Yavaş başlangıç** — uygulamanız hayattadır (canlılık ✓) ancak hâlâ önbellekleri ısıtıyor ve bağımlılıklara bağlanıyordur (hazırlık ✗). Orkestratör süreci çalışır durumda tutmalı ancak henüz trafik göndermemelidir.
- **Geçici bağımlılık hatası** — uygulamanız hayattadır (canlılık ✓) ve önbelleğe alınmış yanıtları sunabilmektedir (hazırlık ✓), ancak Stripe erişilemez durumdadır (sağlık ✗). Orkestratör trafiği göndermeye devam etmeli; izleme sistemi ise bir uyarı tetiklemelidir.

Bunları tek bir sinyalde birleştirirseniz, bir bağımlılıkta geçici bir aksaklık yaşandığında orkestratör uygulamanızı yeniden başlatacaktır (iyi durum → kötü durum).

## Geliştirme sırasında veri kaynağı {#data-origin-during-development}

Çalışma ağacından (working-tree) yürütme ile kurulu değişmez bir sürüm (immutable release), farklı kaynak kanıtları sağlar. Çalışan bir süreç veya başarılı bir sağlık yoklaması, verinin doğrulanmış bir yapıdan (artifact) geldiğini kanıtlamaz. Kaynak bilgisini veritabanı, aktarım (transport) ve çalışan (worker) erişilebilirliğinden ayrı olarak raporlayın.

Uygulamanın hazırlık (readiness) politikasını açık hale getirin. Doğrulanmış üreticiler gerektiren bir iş yükü, eksik kaynak kanıtını varsayılan olarak reddetmelidir. Yerel bir geliştirme yığını, bir kaynak uyarısını koruyarak operasyonel hazırlığa açıkça izin verebilir. Bu tercih kalıcı köken (provenance) bilgisini değiştirmemeli, eski kayıtları yeniden etiketlememeli veya doğrulanmış veri gerektiren tüketicilere doğrulanmamış gözlemleri kabul etmemelidir. Bu istisnayı yalnızca bir proje adından veya eksik bir ortam değişkeninden çıkarım yaparak uygulamayın.

Kontrol önem derecesini her bağdaştırıcı (adapter) boyunca koruyun: süreç sağlığında, CLI'da ve Console'da bir uyarı uyarı olarak kalır; gerçekten başarısız olan herhangi bir bağımlılık ise başarısızlık olarak kalır. Bir operatörün şu anda neleri kullanabileceğini, hangi kanıtların eksik olduğunu ve uyarıyı neyin gidereceğini belgeleyin. Her iki politikayı da gerçek yapılandırma yükleyicisi ve paylaşılan süreç sağlığı bağdaştırıcısı üzerinden test edin.

## Yoklama rotaları {#probe-routes}

`@omnitron-dev/titan-health`, HTTP `/healthz` veya `/readyz` rotalarını kendisi **bağlamaz** — `Health@1.0.0` Netron RPC servisini (`live()`, `ready()`, `check()`, vb.) dışa aktarır. Netron'un HTTP aktarımı ayrı olarak yerleşik bir `GET /health` uç noktası sunar. Kubernetes HTTP yoklamalarını `/healthz` ve `/readyz` adreslerinde sunmak için, `HealthService` (`healthService.live()` ve `healthService.ready()`) üzerine devreden barındırıcıya ait HTTP rotaları bağlayın ve durumu HTTP `200` / `503` kodlarına eşleyin.

Kubernetes için (barındırıcınız bu rotaları dışa aktardıktan sonraki örnek):

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## Sağlıksız durumda programatik kapatma {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()`, toplu `IHealthStatus` nesnesini (`{ status, message?, modules?, details? }`) döndürür; `app.checkHealth(name)` tek bir modülün durumunu döndürür. `HealthCheck` (`'health:check'`) olayının çekirdeğin kendi başına yayınlamadığı ayrılmış bir olay olduğunu unutmayın — sağlık kontrollerini bu olaya abone olarak değil, `app.health()` yöntemini çağırarak (örneğin bir hazırlık yoklamasından veya bir zamanlayıcı aralığından) tetikleyin. Bu desen nadiren kullanılır — genellikle hazırlık yoklamasının bunu şeffaf bir şekilde yönetmesini istersiniz — ancak ihtiyaç duyduğunuzda kullanılabilir durumdadır.

## Kaçınılması gereken desenler {#anti-patterns}

- **Göstergelerde ağır işler yapmak.** Göstergeler sık çağrılır (hazırlık yoklamaları için birkaç saniyede bir). Bunlar tam entegrasyon testleri değil, hafif yoklamalar (ping) olmalıdır.
- **Her bağımlılığı kritik olarak ele almak.** Çoğu bağımlılık tamamen başarısız olmak yerine performans düşüşü (`degraded`) bildirmelidir. Bir önbelleğin devre dışı kalması isteklere yanıt veremeyeceğiniz anlamına gelmez; yalnızca daha yavaş yanıt vereceğiniz anlamına gelir.
- **Canlılığı (liveness) göz ardı etmek.** Kilitlenmiş (deadlock) ancak canlılık yoklamasına yanıt vermeye devam eden bir süreç yeniden başlatılmaz. Canlılık kontrolü, takılmış bir olay döngüsünü (event loop) tespit edebilmek için istek yolunun yeterli bir kısmını çalıştırmalıdır.
