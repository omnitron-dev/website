---
sidebar_position: 6
id: "tr/titan/netron/multi-backend"
slug: "/tr/docs/titan/netron/multi-backend"
title: "Çoklu Arka Uç"
description: "Tek istemci, çoklu sunucu — havuzlar, yük devretme ve metot düzeyinde yönlendirme."
locale: "tr"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "e61d026b6660e6e3"
---

# Çoklu Arka Uç {#multi-backend}

`MultiBackendClient`, birden fazla sunucuya dağıtım yapan bir Netron istemcisidir. Tek arka uçlu bir istemciyle aynı arayüzü sunar; arka uç seçimi kendi içinde gerçekleştirilir. `@omnitron-dev/titan/netron/multi-backend` alt yolundan dışa aktarılır ve seçenek yapısı `packages/titan/src/netron/multi-backend/types.ts` dosyasındaki `MultiBackendClientOptions` arayüzüdür.

```mermaid
flowchart LR
  Caller[Caller: users.findById]
  Client[MultiBackendClient]
  Router[ServiceRouter<br/>rule match]
  Pool[BackendPool<br/>health-aware]
  B1[backend-1]
  B2[backend-2]
  B3[backend-3]

  Caller --> Client --> Router
  Router -->|matched rule| Pool
  Pool -->|pick by strategy| B1
  Pool -.->|round-robin| B2
  Pool -.->|sticky / weighted| B3
  Pool -.->|fail → retry| Pool
```

Şu durumlarda kullanın:

- **Okuma kopyaları (read replicas).** Okuma isteklerini kopyalar arasında sırayla (round-robin) dağıtın; yazma istekleri birincil sunucuya gider.
- **Parçalanmış (sharded) arka uçlar.** İstek anahtarına (kullanıcı kimliği, kiracı kimliği) göre yönlendirin.
- **Yük devretme hedefleri.** Sağlıklı arka uçlar trafiğe hizmet verir; sağlıksız olanlar devre dışı kalır ve yoklamalar başarılı olduğunda yeniden devreye girer.

## En sade örnek {#the-minimal-example}

Her arka ucun benzersiz bir `id` ve `url` değerine ihtiyacı vardır:

```typescript
import { MultiBackendClient } from '@omnitron-dev/titan/netron/multi-backend';

const client = new MultiBackendClient({
  backends: [
    { id: 'api-1', url: 'http://api-1.internal' },
    { id: 'api-2', url: 'http://api-2.internal' },
    { id: 'api-3', url: 'http://api-3.internal' },
  ],
  // strategy is set per-route (see below), not at the top level.
});

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

Çağrı başarısız olursa ve `failover` açıksa (varsayılan), istemci isteği başka bir arka uçta yeniden dener (en fazla `maxFailoverAttempts` kez, varsayılan 2).

## Stratejiler {#strategies}

Yük dengeleme stratejisi bir `LoadBalancingStrategy` değeridir (`types.ts` içindeki `LoadBalancingStrategy`); bir rotada (`router.routes[].strategy`) veya `router.defaultStrategy` (varsayılan `round-robin`) olarak ayarlanır. Yönlendirici bu değere göre dağıtımı `ServiceRouter.selectBackend` içinde yapar:

| Strateji             | Davranış                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Arka uçlar arasında eşit sırayla dolaşır (varsayılan)  |
| `random`             | Rastgele bir arka uç seçer                             |
| `least-connections`  | En az aktif bağlantıya sahip arka uca gönderir         |
| `weighted`           | `BackendConfig.weight` değerine göre ağırlıklandırması amaçlanır, ancak **şu anda rastgele seçime düşer** — `selectWeighted` işlevi, seçim yaptığı her arka uca ait durum nesnesinde `weight` taşınmadığı için çağrıyı `selectRandom` işlevine yönlendirir (`selectWeighted`) |

Tip ve dağıtım mekanizmasının izin verdiği tek değerler bu dördüdür. `sticky`, `least-busy` veya `primary` stratejisi ya da `stickyKey`/`sessionAffinity` kancası (hook) yoktur. "Birincil/yedek" mantığı bir strateji adıyla değil, rotanın `backends` ve `fallback` listeleri aracılığıyla ifade edilir (`ServiceRouter` içindeki rota `backends`/`fallback` işlemesi).

## Servis düzeyinde yönlendirme kuralları {#service-level-routing-rules}

Yönlendirme, metot adına göre değil **servis adına** göre (`*` joker karakterleriyle) eşleşir. Bu kuralı `router.routes` altında yapılandırın:

```typescript
new MultiBackendClient({
  backends: [
    { id: 'primary',  url: '…primary'  },
    { id: 'replica1', url: '…replica1' },
    { id: 'replica2', url: '…replica2' },
  ],
  router: {
    routes: [
      { service: 'orders@*', backends: ['primary'], fallback: ['replica1', 'replica2'] },
      { service: 'reports@*', backends: ['replica1', 'replica2'], strategy: 'round-robin' },
    ],
    defaultBackends: ['primary'],
    defaultStrategy: 'round-robin',
  },
});
```

Bir rota, arka uç **kimliklerini** hedefler. Birincil `backends` kullanılamadığında `fallback` kimlikleri denenir. Okuma ve yazma işlemlerini metoda göre ayırmak için bunları ayrı servisler olarak sunun (örneğin `orders` ve `orders-read`) ve yönlendirmeyi servis bazında yapın.

## Sağlık izleme {#health-monitoring}

Sağlık kontrolü seçenekleri iç içe bir `health` nesnesi değil, **düz** üst düzey alanlardır (`types.ts` içindeki `MultiBackendClientOptions`):

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Kontrol başına bir `timeoutMs` alanı yoktur. Yönlendirici, seçim yapmadan önce `health` değeri `'unhealthy'` olan arka uçları filtreler (`ServiceRouter` içinde, seçimden önce); böylece sağlıksız arka uçlar rotasyondan çıkarılır. Havuz bunları yoklamaya devam eder ve art arda `healthyThreshold` kadar başarılı kontrol gerçekleştiğinde yeniden devreye girerler.

## Yük devretme (Failover) {#failover}

`failover` bir seçenek nesnesi değil **mantıksal (boolean)** bir değerdir (varsayılan `true`) ve `maxFailoverAttempts` (varsayılan 2) yeniden deneme sayısını sınırlar:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Yük devretme döngüsü (`MultiBackendClient`'ın yük devretme döngüsündeki catch bloğu), fırlatılan **her** hatada yeniden dener — bir `retriableErrors` sınıflandırıcı kancası yoktur, bu nedenle catch bloğu yeniden denemeden önce hatayı incelemez. Ancak devre kesicisi (circuit breaker) açık olan bir adayı atlar (`isCircuitClosed`). Tek bir çağrı, istek bazlı `hints.noFailover` (`hints.noFailover`) aracılığıyla yük devretmeyi tamamen devre dışı bırakabilir.

Hata *izolasyonu* için **devre kesiciyi** (`types.ts` içindeki `circuitBreaker`) yapılandırın — sorunlu bir arka ucu devreden çıkarmanın gerçek mekanizması budur. Arka uç bazlı hataları izler ve kapalı → açık → yarı açık geçişlerini yönetir (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Yalnızca `window` aralığındaki hatalar `threshold` eşiğine sayılır; daha eski olanlar zamanla geçerliliğini yitirir. Yarı açık aşamasında gerçekleşen bir başarı devreyi kapatır ve geçmişi temizler. Dolayısıyla devre kesici bir hata *oranını* ölçer — 60 saniyelik pencereyle birer dakika arayla oluşan üç hata hiçbir zaman çakışmaz ve devre kapalı kalır.

## Bağlantı modeli {#connection-model}

Boyutlandırılmış bir bağlantı havuzu yoktur. `BackendPool`, her arka uç kimliği için tek bir `BackendClient` tutar (`BackendPool`) ve her `BackendClient`, arka ucun `transport` alanına göre seçilen en fazla tek bir taşıma katmanı — tek bir `HttpTransportClient` *veya* tek bir `WebSocketConnection` — barındırır (`BackendClient`). Arka uç bazlı `pool: { min, max, idleTimeoutMs }` gerçek bir seçenek değildir.

## Gözlemlenebilirlik {#observability}

Çağrı başına gecikmeyi ve seçilen arka ucu izleyin (kesin metrik şeması metrik katmanınıza bağlıdır — örnek amaçlıdır):

```typescript
metrics.histogram('rpc.duration_ms', {
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}).observe(duration);
```

Dengesiz trafiği, yavaş arka uçları veya gözden kaçan yük devretme olaylarını yakalamak için kullanışlıdır.

## MultiBackend ne zaman kullanılmamalıdır {#when-not-to-use-multibackend}

- **Tek arka uç.** Tek bir eşe bağlanmak (`netron.connect(url)` → `queryInterface`) daha basittir.
- **Bölgeler arası yönlendirme.** Tek bir bölgede bulunan istemcinin bölgeler arası yönlendirme yapması, bölgesel bir yük dengeleyicinin daha iyi gizleyebileceği gidiş-dönüş gecikmesi ekler. Çoklu arka uç mantığını yük dengeleyici katmanına koyun.
- **Durumlu oturumlar.** WebSocket bağlantıları aktif bağlantıya ait verileri taşır. Çoklu arka uç istemcisi, bağlantı sürerken trafiği farklı bir sunucuya yönlendirebilir; bu da tutulan bilginin geçersiz kalmasına yol açar. Bu tür kullanımlarda tek bir arka uca sabitlenin.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Yoğun bir servisin tamamını tek bir arka uca yönlendirmek.** Yüksek trafikli bir servisi tek bir arka uç kimliğine sabitleyen rota, yük dağıtımını ortadan kaldırır. Yoğun servislere `round-robin` / `least-connections` ile birden fazla arka uç tanımlayın.
- **Agresif `unhealthyThreshold`.** Bir arka ucu tek bir hatadan sonra sağlıksız işaretlemek gürültüye karşı kırılgandır. Üç (varsayılan) iyi bir başlangıç değeridir; çok dalgalı ağlarda bu değeri yükseltin.
- **Uygulama hatalarını gizlemek için yük devretmeye güvenmek.** Yük devretme şu anda her hatada yeniden dener; bu yüzden deterministik bir uygulama hatası tüm arka uçlarda yeniden denenir ve yine başarısız olur. Altyapı arızaları için devre kesiciyi tercih edin ve 4xx sınıfı hataları örtbas etmek için yük devretmeye yaslanmayın.
