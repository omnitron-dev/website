---
sidebar_position: 4
id: "tr/titan/application/health"
slug: "/tr/docs/titan/application/health"
title: "Sağlık"
description: "Canlılık, hazırlık ve gösterge tabanlı birleştirme."
locale: "tr"
canonicalId: "titan/application/health"
canonicalSha256: "c5d16fd9d6df0f12"
---

# Sağlık {#health}

Bir Titan uygulaması üç bağımsız sinyal raporlar:

| Sinyal | Yanıtladığı soru | Başarısızlık ne anlama gelir |
| --- | --- | --- |
| **Canlılık (Liveness)** | Süreç canlı ve yanıt verebilir durumda mı? | Beni yeniden başlat |
| **Hazırlık (Readiness)** | Yük dengeleyici bana şu an trafik göndermeli mi? | Beni rotasyondan çıkar, çalışır halde bırak |
| **Sağlıklı (Healthy)** | Bağlı olduğum her bağımlılık şu anda çalışıyor mu? | İncele; muhtemelen düşük kaliteli hizmet |

Çekirdek doğrudan bir toplu özet sunar: `app.health()` kayıtlı her
modülün sağlık durumunu birleştiren bir `IHealthStatus` döndürür,
`app.checkHealth(moduleName)` ise tek bir modülün durumunu döndürür.
Daha zengin gösterge kaydı ve HTTP yoklamaları
[`titan-health`](../modules/health) ekosistem modülünden gelir.

## Uygulama içinden sağlık durumunu okuma {#reading-health-from-inside-the-app}

`titan-health` bir `HealthService` sağlar ve göstergeleri uygulamaya
kaydeder. Toplu sağlık durumunu okumanız gereken yerlerde bunu enjekte
edin:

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

Dönüş değerinin tam yapısı ve token adları `titan-health` paketinde yer
alır — kanonik API için kaynak koduna başvurun.

## Göstergeler {#indicators}

Bir *gösterge* (indicator) "bu bağımlılık sağlıklı mı?" sorusunu
yanıtlar. Toplayıcı, kayıtlı kaynaklardan göstergeleri toplar ve bunları
en kötü durumun kazandığı bir kuralla birleştirir:

| Bileşim | Sonuç |
| --- | --- |
| Tümü `healthy` | `healthy` |
| Herhangi biri `degraded`, hiç `unhealthy` yok | `degraded` |
| Herhangi biri `unhealthy` | `unhealthy` |

`degraded` bir uyarıyı; `unhealthy` ise başarısız olmuş bir denetimi
bildirir. Hazırlık durumu, uygulamanın belirli bir iş yüküne hizmet
verip veremeyeceğine karar verir. Diğer denetimler geçtiği için
operasyonel bir arıza uyarıya dönüşmemeli ve hazırlık durumu trafiğe
izin verdiğinde uyarı görünür kalmalıdır.

## Gösterge ekleme {#adding-an-indicator}

Gösterge arayüzü ve kayıt yardımcısı `titan-health` içinde yer alır.
Genellikle şu şekilde kullanılır:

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

Ardından onu kaydedin. İki yol vardır ve bunlar eşdeğer değildir:

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

`indicators` dizisi örnekleri **argümansız** oluşturur
(`new IndicatorClass()`); bu nedenle bu şekilde kaydedilen
`StripeHealth`, `stripe === undefined` değerini alır ve kayıt sırasında
değil ilk denetiminde başarısız olur. Bu yolu hiçbir şeye ihtiyaç
duymayan göstergeler için kullanın; diğerlerini DI'dan çözümleyip
örneği teslim edin.

## Canlılık ve hazırlık {#liveness-vs-readiness}

Çekirdek bunları bilinçli olarak ayırır. İki senaryo bu ayrımı önemli
kılar:

- **Yavaş başlangıç** — uygulamanız canlıdır (canlılık ✓) ancak hâlâ
  önbellekleri ısıtıyor ve bağımlılıklara bağlanıyordur (hazırlık ✗).
  Orkestratör süreci çalışır durumda tutmalı ancak henüz trafik
  göndermemelidir.
- **Geçici bağımlılık arızası** — uygulamanız canlıdır (canlılık ✓) ve
  önbelleğe alınmış yanıtlar sunabilir (hazırlık ✓), ancak Stripe
  erişilemez durumdadır (sağlıklı ✗). Orkestratör trafik akışını
  sürdürmeli; izleme sistemi ise bir uyarı tetiklemelidir.

Bunları tek bir sinyalde birleştirirseniz, bir bağımlılıkta anlık bir
aksaklık yaşandığında orkestratör uygulamanızı yeniden başlatır (iyi bir
durum → kötü bir durum).

## Geliştirme sırasında veri kaynağı {#data-origin-during-development}

Çalışma ağacından (working-tree) çalıştırma ile kurulu, değiştirilemez
bir sürüm farklı kaynak (origin) kanıtları sağlar. Çalışan bir süreç veya
başarılı bir sağlık yoklaması, verinin doğrulanmış bir yapıdan (artifact)
geldiğini kanıtlamaz. Kaynağı veritabanı, aktarım (transport) ve çalışan
(worker) erişilebilirliğinden ayrı olarak raporlayın.

Uygulamanın hazırlık politikasını açıkça belirleyin. Doğrulanmış
üreticiler gerektiren bir iş yükü, eksik kaynak kanıtını varsayılan olarak
reddetmelidir. Yerel bir geliştirme yığını, kaynak uyarısını korurken
operasyonel hazırlığa açıkça izin verebilir. Bu seçim kalıcı köken
bilgisini (provenance) değiştirmemeli, eski kayıtları yeniden
etiketlememeli veya doğrulanmış veri gerektiren tüketicilere
doğrulanmamış gözlemleri kabul etmemelidir. Bu istisnayı yalnızca bir
proje adından veya eksik bir ortam değişkeninden çıkarım yaparak
uygulamayın.

Denetim önem derecesini her bağdaştırıcıda koruyun: bir uyarı süreç
sağlığında, CLI'da ve Console'da uyarı olarak kalır; gerçek bir bağımlılık
arızası ise başarısızlık olarak kalır. Bir operatörün şu anda neleri
kullanabileceğini, hangi kanıtların eksik olduğunu ve uyarıyı neyin
gidereceğini belgeleyin. Her iki politikayı da gerçek yapılandırma
yükleyicisi ve paylaşılan süreç sağlığı bağdaştırıcısı üzerinden test
edin.

## Yoklama rotaları {#probe-routes}

`titan-health` HTTP yoklama desteğiyle yüklendiğinde, üç sinyale karşılık
gelen rotaları dışa açar (genellikle `/healthz`, `/readyz` ve ayrıntılı
bir JSON varyantı). Tam yol adları ve durum kodları proje bazında
yapılandırılır — `titan-health` paketine başvurun.

Kubernetes için (örnek):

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

`app.health()` toplu `IHealthStatus` değerini
(`{ status, message?, modules?, details? }`) döndürür;
`app.checkHealth(name)` ise tek bir modülün durumunu döndürür.
`HealthCheck` (`'health:check'`) olayının çekirdeğin kendi kendine
yayınlamadığı ayrılmış bir olay olduğuna dikkat edin — sağlık
denetimlerini bu olaya abone olarak değil, `app.health()` çağrısı
yaparak (örneğin bir hazırlık yoklamasından veya belirli bir zaman
aralığından) yürütün. Bu örüntü nadirdir — genellikle bunu hazırlık
yoklamasının şeffaf biçimde yönetmesini istersiniz — ancak ihtiyaç
duyduğunuzda elinizin altındadır.

## Anti-örüntüler {#anti-patterns}

- **Göstergelerde ağır iş yapmak.** Göstergeler sıkça çağrılır (hazırlık
  yoklamaları için birkaç saniyede bir). Bunlar tam kapsamlı entegrasyon
  testleri değil, düşük maliyetli yoklamalar (ping) olmalıdır.
- **Her bağımlılığı kritik olarak ele almak.** Çoğu bağımlılık tamamen
  başarısız olmak yerine kalite düşüşü (`degraded`) bildirmelidir. Bir
  önbelleğin erişilemez olması isteklere yanıt veremeyeceğiniz anlamına
  gelmez; yalnızca daha yavaş yanıt vereceğiniz anlamına gelir.
- **Canlılığı göz ardı etmek.** Kilitlenmiş (deadlock) ancak canlılık
  yoklamasına yanıt vermeye devam eden bir süreç yeniden başlatılmaz.
  Canlılık denetimi, takılmış bir olay döngüsünü (event loop) tespit
  edebilecek kadar istek yolunu çalıştırmalıdır.
