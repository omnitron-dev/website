---
sidebar_position: 6
id: "tr/titan/netron/multi-backend"
slug: "/tr/docs/titan/netron/multi-backend"
title: "Çoklu Arka Uç"
description: "Tek istemci, çok sayıda sunucu — havuzlar, yük devretme, metot düzeyinde yönlendirme."
locale: "tr"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "180e046dab0a9da1"
---

# Çoklu Arka Uç {#multi-backend}

`MultiBackendClient`, birden fazla sunucuya istek dağıtan bir Netron istemcisidir. Tek arka uçlu istemciyle aynı arayüzü sunar; arka uç seçimi dahili olarak yapılır. `@omnitron-dev/titan/netron/multi-backend` altından dışa aktarılır ve seçenek yapısı `packages/titan/src/netron/multi-backend/types.ts` dosyasındaki `MultiBackendClientOptions` arayüzüdür.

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
  Pool -.->|least-connections / weighted| B3
  Pool -.->|fail → retry| Pool
```

Şu durumlarda kullanın:

- **Okuma replikaları.** Okumaları replikalar arasında round-robin ile dağıtırken yazmaları birincil sunucuya gönderin.
- **Parçalanmış (sharded) arka uçlar.** İstek anahtarına (kullanıcı kimliği, kiracı kimliği) göre yönlendirme yapın.
- **Yük devretme hedefleri.** Sağlıklı arka uçlar trafiği karşılar; sağlıksız olanlar devreden çıkar ve yoklamalar başarılı olduğunda tekrar devreye girer.

## En basit örnek {#the-minimal-example}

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

// Connect before invoking (invoking while disconnected throws SERVICE_UNAVAILABLE).
await client.connect();

// `service(name)`, not `queryInterface` — that is the server-side Netron API.
// It returns a proxy whose every method call goes through `invoke()` and the
// router; there is no round trip to fetch a definition first.
const users = client.service<UsersService>('users@1.0.0');
const user  = await users.findById('u_42');     // routed to one of the three
```

`MultiBackendClient` üzerindeki yaşam döngüsü ve topoloji metotları arasında `connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`, `setBackendDraining(id, draining)`, `getMetrics()` ve `getBackendStatuses()` (her `BackendStatus`, `draining` ve `inFlight` alanlarını sunar) yer alır. İstemci `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` ve `'failover'` olaylarını yayar.

Varsayılan olarak, `failover` değeri `true` olsa bile her çağrı (`client.service<T>()` üzerinden yapılan çağrılar dahil) **tek bir deneme** yapar. Yük devretme yalnızca `failover: true` olduğunda **ve** ilgili çağrı `hints: { idempotent: true }` seçeneğiyle (ve `hints.noFailover: true` olmadan) katıldığında, `maxFailoverAttempts` (varsayılan 2) sınırına kadar çalışır.

## Stratejiler {#strategies}

Yük dengeleme stratejisi bir `LoadBalancingStrategy` (`types.ts` içindeki `LoadBalancingStrategy`) değeridir ve bir rota üzerinde (`router.routes[].strategy`) veya `router.defaultStrategy` (varsayılan `round-robin`) olarak ayarlanır. Yönlendirici dağıtımı `ServiceRouter.selectBackend` içinde buna göre yapar:

| Strateji             | Davranış                                               |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Arka uçlar arasında sırayla eşit dağıtım yapar (varsayılan) |
| `random`             | Rastgele bir arka uç seçer                             |
| `least-connections`  | En az aktif bağlantıya sahip arka uca gönderir         |
| `weighted`           | `BackendConfig.weight` (`BackendStatus.weight` üzerinde taşınır; ayarlanmazsa varsayılan `1`, açıkça `<= 0` verilirse `0` ağırlığıyla trafiği boşaltır, yalnızca toplam ağırlık `<= 0` ise tekdüze rastgele seçime döner) kullanarak ağırlıklı rastgele seçim yapar |

Türün ve dağıtımın izin verdiği tek değerler bu dördüdür. `sticky`, `least-busy` veya `primary` stratejisi ya da `stickyKey`/`sessionAffinity` kancası yoktur. "Birincil/yedek" (primary/fallback) semantiği, bir strateji adıyla değil, bir rotanın `backends` ve `fallback` listeleri (`ServiceRouter` içindeki rota `backends`/`fallback` işleyişi) üzerinden ifade edilir.

## Servis düzeyinde yönlendirme kuralları {#service-level-routing-rules}

Yönlendirme, metot adına göre değil **servis adına** göre (`*` joker karakterleriyle) eşleşir. Bunu `router.routes` altında yapılandırın:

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

Bir rota, arka uç **kimliklerini** (`id`) hedefler. Birincil `backends` listesi kullanılamadığında `fallback` kimlikleri denenir; açıkça tanımlanmış bir rotanın hem birincil hem de yedek listelerinin tükenmesi `defaultBackends` listesine dönmek yerine `null` döndürür. Bölgeler arası yük devretmeden önce yerel arka uçları tercih etmek için `router.localityAware: true` ile birlikte `router.clientRegion` ve arka uç başına `BackendConfig.region` değerlerini ayarlayın. Tek başına `context.backendId` geçmek rota izin listesi içinde bir **tercih** belirtir; o arka ucu kesin olarak zorunlu kılmak için (kullanılamıyorsa dağıtımdan önce hata verecek şekilde) `context.backendId` ile `hints: { noFailover: true }` seçeneğini birleştirin. Okuma ve yazma işlemlerini metoda göre ayırmak için bunları ayrı servisler olarak (ör. `orders` ve `orders-read`) sunun ve servis bazında yönlendirin.

## Sağlık izleme {#health-monitoring}

Sağlık denetimi seçenekleri iç içe bir `health` nesnesi değil, **düz** üst düzey alanlardır (`types.ts` içindeki `MultiBackendClientOptions`):

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Denetim başına bir `timeoutMs` alanı yoktur. Yönlendirici, seçim yapmadan önce (`ServiceRouter` içinde, seçimden önce) `health` değeri `'unhealthy'` olan tüm arka uçları eler; böylece sağlıksız arka uçlar rotasyondan çıkarılır. Havuz bunları yoklamaya devam eder ve art arda `healthyThreshold` sayıda başarılı denetim gerçekleştiğinde yeniden devreye alınırlar.

## Yük devretme {#failover}

`failover` bir seçenek nesnesi değil **boolean** bir değerdir (varsayılan `true`) ve `maxFailoverAttempts` (varsayılan 2) ek yeniden denemeleri sınırlar:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Yük devretme çağrı başına isteğe bağlıdır ve hata sınıflandırmasına tabidir.** Her çağrı (`client.service<T>()` üzerinden alınan vekiller dahil) **varsayılan olarak tek bir deneme** yapar. Yük devretme yalnızca şu koşullarda gerçekleşir:

1. İstemcide `failover: true` ve `maxFailoverAttempts > 0` ayarlıdır.
2. Çağrı `hints: { idempotent: true }` geçirir ve `hints.noFailover: true` ayarlamaz.
3. Hata, `retryDelayFloorMs(error) === 0` olan yeniden denenebilir bir `TitanError` (`error.isRetryable()`) hatasıdır — HTTP `401`/`403` kimlik doğrulama retleri ve sıfırdan büyük `Retry-After` gecikmesi taşıyan yanıtlar asla yük devretmez; ayrıca `401`/`403` yanıtları veya çağıran iptali (`hints.signal`) devre kesicileri ya da arka uç hata sayaçlarını tetiklemez.

Tüm yönlendirme, yük devretme dinleyicileri ve denemeler, üst çağrı son süresi ve `min(client.timeout, hints.timeout)` ile sınırlanan tek bir uçtan uca son süreyi paylaşır (çağıran iptali için `hints.signal` geçin). Doğrudan HTTP `/netron/invoke` POST istekleri `redirect: 'error'` uygular.

### Trafik boşaltma ve hata incelemesi {#draining-and-failure-inspection}

Sağlık yoklamalarını etkin tutup devam eden çağrıların tamamlanmasına izin verirken (`BackendStatus.draining` ve `BackendStatus.inFlight`) bir arka ucu yeni yönlendirmelerin (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter` ve doğrudan `BackendClient.invoke`) dışında bırakmak için `BackendConfig` üzerinde `draining: true` ayarlayın veya `client.setBackendDraining(backendId, true)` çağrısı yapın. `removeBackend(id)` önce arka ucun trafiğini boşaltır ve `backendRemoved` olayında yönlendirici/devre kesici durumunu eşzamanlı olarak temizler.

Başarısız olan herhangi bir çağrıda yerel dağıtım kanıtlarını incelemek için hatayı `@omnitron-dev/titan/netron/multi-backend` altındaki `getBackendCallFailure(error)` işlevine geçirin:

```typescript
import {
  getBackendCallFailure,
  type BackendCallFailure,
} from '@omnitron-dev/titan/netron/multi-backend';

export function describeFailure(error: unknown): BackendCallFailure | undefined {
  // { outcome: 'not-sent' | 'rejected' | 'unknown', cancelled: boolean, backendId?: string }
  return getBackendCallFailure(error);
}
```

Hata *yalıtımı* için **devre kesiciyi** (`types.ts` içindeki `circuitBreaker`) yapılandırın — sorunlu bir arka ucu devre dışı bırakmanın asıl mekanizması budur. Arka uç başına hataları izler ve kapalı → açık → yarı açık geçişlerini (`recordFailure` / `isCircuitClosed`) yönetir:

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Yalnızca `window` aralığındaki hatalar `threshold` eşiğine dahil edilir; daha eskiler zaman aşımına uğrayarak düşer. Yarı açık durumdayken alınan tek bir başarı devreyi kapatır ve geçmişi temizler. Dolayısıyla devre kesici bir hata *oranını* ölçer — 60 saniyelik bir pencerede birer dakika arayla oluşan üç hata hiçbir zaman çakışmaz ve devre kapalı kalır.

## Bağlantı modeli {#connection-model}

Boyutlandırılmış bir bağlantı havuzu yoktur. `BackendPool`, arka uç kimliği başına bir `BackendClient` (`BackendPool`) tutar ve her `BackendClient`, arka ucun `transport` alanına göre seçilen en fazla bir aktarım — tek bir `HttpTransportClient` *veya* tek bir `WebSocketConnection` (`BackendClient`) — barındırır. Arka uç başına `pool: { min, max, idleTimeoutMs }` gerçek bir seçenek değildir.

## Gözlemlenebilirlik {#observability}

Çağrı başına gecikmeyi ve seçilen arka ucu izleyin (kesin metrik yapısı kendi metrik katmanınıza bağlıdır — örnekleme amaçlıdır):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Dengesiz trafiği, yavaş arka uçları veya gözden kaçan yük devretme olaylarını yakalamak için faydalıdır.

## MultiBackend ne zaman kullanılmamalıdır {#when-not-to-use-multibackend}

- **Tek arka uç.** Tek bir eşe bağlanın (`netron.connect(url)` → `queryInterface`) — daha basittir.
- **Bölgeler arası yönlendirme.** Bir bölgedeki istemcinin bölgeler arası yönlendirme yapması, bölgesel bir yük dengeleyicinin daha iyi gizleyebileceği gidiş-dönüş gecikmesi ekler. Çoklu arka uç mantığını yük dengeleyiciye koyun.
- **Durum tutan oturumlar.** WebSocket bağlantıları oturum bilgisi taşır. Çoklu arka uç istemcisi işlem ortasında farklı bir sunucuya yönlendirme yapabilir; bu da mevcut durumu geçersiz kılar. Durum tutan bağlantılar için tek bir arka uca sabitleyin.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Yoğun bir servisin tamamını tek bir arka uca yönlendirmek.** Yüksek trafikli bir servisi tek bir arka uç kimliğine sabitleyen bir rota, yük dağılımını ortadan kaldırır. Yoğun servislere `round-robin` / `least-connections` ile birden fazla arka uç verin.
- **Agresif `unhealthyThreshold`.** Tek bir hatadan sonra arka ucu sağlıksız işaretlemek gürültüye karşı kırılgandır. Üç (varsayılan) iyi bir başlangıç değeridir; çok kararsız ağlarda bunu artırın.
- **Yan etkili yazma işlemlerinde `hints.idempotent: true` ayarlamak.** Yük devretme yalnızca `idempotent: true` olarak işaretlenen çağrıları yeniden dener ve `401`/`403` ile `Retry-After` yanıtlarını atlar; `idempotent: true` değerini kesinlikle yalnızca okumalar veya idempotency anahtarlı yazmalar için ayırın ve bir mutasyonu yeniden denemeden önce `outcome === 'unknown'` olduğunda `getBackendCallFailure(error)` çıktısını inceleyin.
