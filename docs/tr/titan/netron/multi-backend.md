---
sidebar_position: 6
id: "tr/titan/netron/multi-backend"
slug: "/tr/docs/titan/netron/multi-backend"
title: "Çoklu Arka Uç"
description: "Tek istemci, çok sayıda sunucu — havuzlar, yük devretme, metot düzeyinde yönlendirme."
locale: "tr"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "a11b825b586ea5fd"
---

# Çoklu Arka Uç {#multi-backend}

`MultiBackendClient`, birden fazla sunucuya istek dağıtan bir Netron istemcisidir.
Tek arka uçlu istemciyle aynı arayüzü sunar; arka uç seçimi dahili olarak yönetilir.
`@omnitron-dev/titan/netron/multi-backend` altından dışa aktarılır ve seçenek yapısı
`packages/titan/src/netron/multi-backend/types.ts` dosyasındaki
`MultiBackendClientOptions` arayüzüdür.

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

- **Okuma replikaları.** Okumalar replikalar arasında round-robin ile dağıtılır;
  yazmalar birincil sunucuya gider.
- **Parçalanmış arka uçlar.** İstek anahtarına göre (kullanıcı kimliği, kiracı kimliği) yönlendirme yapın.
- **Yük devretme hedefleri.** Sağlıklı arka uçlar trafiğe hizmet verir;
  sağlıksız olanlar devre dışı kalır, ardından yoklamalar başarılı olduğunda tekrar devreye girer.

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

`MultiBackendClient` üzerindeki yaşam döngüsü ve topoloji metotları arasında `connect()`,
`disconnect()`, `addBackend(config)`, `removeBackend(id)`, `getMetrics()` ve
`getBackendStatuses()` yer alır. İstemci `'backendConnect'`,
`'backendDisconnect'`, `'backendHealthChange'`, `'backendError'` ve
`'failover'` olaylarını yayar.

Çağrı başarısız olursa ve `failover` açıksa (varsayılan), istemci
başka bir arka uçta yeniden dener (en fazla `maxFailoverAttempts` kadar, varsayılan 2).

## Stratejiler {#strategies}

Yük dengeleme stratejisi, bir rota üzerinde (`router.routes[].strategy`) veya
`router.defaultStrategy` (varsayılan `round-robin`) olarak ayarlanan bir `LoadBalancingStrategy` (`types.ts` içindeki `LoadBalancingStrategy`) değeridir.
Yönlendirici, `ServiceRouter.selectBackend` içinde buna göre dağıtım yapar:

| Strateji             | Davranış                                              |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Arka uçlar arasında sırayla eşit olarak dolaşır (varsayılan) |
| `random`             | Rastgele bir arka uç seçer                             |
| `least-connections`  | En az aktif bağlantıya sahip arka uca gönderir         |
| `weighted`           | `BackendConfig.weight` kullanarak ağırlıklı rastgele seçim yapar (`BackendStatus.weight` üzerinde taşınır; ayarlanmamışsa varsayılan `1` olur, açıkça `<= 0` verilmesi `0` ağırlığıyla trafiği boşaltır, yalnızca toplam ağırlık `<= 0` olduğunda tekdüze rastgele seçime geri döner) |

Türün ve dağıtımın izin verdiği tek değerler bu dördüdür.
`sticky`, `least-busy` veya `primary` stratejisi ya da
`stickyKey`/`sessionAffinity` kancası yoktur. "Birincil/yedek" semantiği
bir strateji adıyla değil, bir rotanın `backends` ve `fallback` listeleri
(`ServiceRouter` içindeki rotanın `backends`/`fallback` işlemesi) aracılığıyla ifade edilir.

## Servis düzeyinde yönlendirme kuralları {#service-level-routing-rules}

Yönlendirme, metot adına göre değil **servis adına** göre (`*` joker karakterleriyle)
eşleşir. Bunu `router.routes` altında yapılandırın:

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

Bir rota, arka uç **kimliklerini** (`id`) hedefler. Birincil `backends` kullanılamadığında
`fallback` kimlikleri denenir. Bölgeler arası yedeklemeye düşmeden önce yerel arka uçları
tercih etmek için `router.localityAware: true` ile birlikte `router.clientRegion` ve
arka uç bazında `BackendConfig.region` ayarlayın; çağrı bazında belirli bir arka uca
yönlendirmeyi zorlamak için `context.backendId` geçirin. Okumaları ve yazmaları metoda göre
ayırmak için bunları ayrı servisler (ör. `orders` ve `orders-read`) olarak sunun ve
servis bazında yönlendirin.

## Sağlık izleme {#health-monitoring}

Sağlık kontrolü seçenekleri iç içe bir `health` nesnesi değil, **düz** üst düzey alanlardır
(`types.ts` içindeki `MultiBackendClientOptions`):

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Kontrol bazında bir `timeoutMs` alanı yoktur. Yönlendirici, seçimden önce
(`ServiceRouter` içinde, seçim öncesinde) `health` durumu `'unhealthy'` olan
tüm arka uçları eler; böylece sağlıksız arka uçlar rotasyondan çıkar.
Havuz bu arka uçları yoklamaya devam eder ve art arda başarılı yoklama sayısı
`healthyThreshold` değerine ulaştığında yeniden devreye girerler.

## Yük devretme {#failover}

`failover` bir seçenek nesnesi değil **boolean** değerdir (varsayılan `true`)
ve `maxFailoverAttempts` (varsayılan 2) yeniden deneme sayısını sınırlar:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried
});
```

Yük devretme döngüsü (`MultiBackendClient` yük devretme döngüsündeki `catch` bloğu)
fırlatılan **herhangi bir** hatada yeniden dener — bir `retriableErrors` sınıflandırıcı kancası yoktur,
bu nedenle `catch` bloğu yeniden denemeden önce hatayı incelemez. Ancak devre kesicisi açık olan
(`isCircuitClosed`) bir adayı atlar. Tek bir çağrı, istek bazında `hints.noFailover` (`hints.noFailover`)
aracılığıyla yük devretmeden tamamen çıkabilir.

Hata *izolasyonu* için **devre kesiciyi** (`types.ts` içindeki `circuitBreaker`) yapılandırın
— sorunlu bir arka ucu devreden çıkarmanın gerçek mekanizması budur. Arka uç bazında hataları izler
ve kapalı → açık → yarı açık durumları arasında geçiş yapar (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Yalnızca `window` süresi içindeki hatalar `threshold` hesabına katılır; daha eski hatalar
zaman aşımına uğrayarak düşer. Yarı açık durumdayken gerçekleşen bir başarı devreyi kapatır ve
geçmişi temizler. Dolayısıyla devre kesici bir hata *oranını* ölçer — 60 saniyelik bir pencerede
bir dakika arayla gerçekleşen üç hata hiçbir zaman aynı pencereye denk gelmez ve devre
kapalı kalır.

## Bağlantı modeli {#connection-model}

Boyutlandırılmış bir bağlantı havuzu yoktur. `BackendPool`, arka uç kimliği başına bir
`BackendClient` tutar (`BackendPool`) ve her `BackendClient`, arka ucun `transport` alanıyla
belirlenen en fazla bir aktarım katmanı — tek bir `HttpTransportClient` *veya* tek bir
`WebSocketConnection` (`BackendClient`) — barındırır. Arka uç bazında
`pool: { min, max, idleTimeoutMs }` gerçek bir seçenek değildir.

## Gözlemlenebilirlik {#observability}

Çağrı bazında gecikme süresini ve seçilen arka ucu izleyin (tam metrik yapısı
metrik katmanınıza bağlıdır — örnektir):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Dengesiz trafiği, yavaş arka uçları veya gözden kaçan yük devretme olaylarını
yakalamak için faydalıdır.

## MultiBackend ne zaman kullanılmamalıdır {#when-not-to-use-multibackend}

- **Tek arka uç.** Tek bir eşe bağlanmak (`netron.connect(url)` → `queryInterface`)
  daha basittir.
- **Bölgeler arası yönlendirme.** Bir bölgedeki istemcinin diğer bölgelere yönlendirme
  yapması, bölgesel bir yük dengeleyicinin daha iyi gizleyebileceği gidiş-dönüş
  gecikmesi ekler. Çoklu arka uç mantığını yük dengeleyici (LB) katmanına koyun.
- **Durum bağımlı oturumlar.** WebSocket bağlantıları oturum durumunu taşır.
  Çoklu arka uç istemcisi oturum ortasında yeniden yönlendirme yapabilir ve bu
  durum kaybına yol açar. Durum bağımlı oturumlar için belirli bir arka uca sabitleyin.

## Anti-pattern'ler {#anti-patterns}

- **Yoğun bir servisin tamamını tek bir arka uca yönlendirmek.** Yüksek trafikli bir servisi
  tek bir arka uç kimliğine sabitleyen bir rota, yük dağıtımından vazgeçmiş olur.
  Yoğun servislere `round-robin` veya `least-connections` ile birden fazla arka uç verin.
- **Agresif `unhealthyThreshold`.** Tek bir hatadan sonra arka ucu sağlıksız işaretlemek,
  anlık gürültülere karşı kırılgandır. Üç (varsayılan) iyi bir başlangıç noktasıdır;
  çok kararsız ağlar için bu değeri artırın.
- **Uygulama hatalarını gizlemek için yük devretmeye güvenmek.** Yük devretme şu anda
  her hatada yeniden dener; bu nedenle deterministik bir uygulama hatası tüm arka uçlarda
  yeniden denenir ve yine başarısız olur. Altyapı arızaları için devre kesiciyi tercih edin ve
  4xx sınıfı hataları örtbas etmek için yük devretmeye yaslanmayın.
