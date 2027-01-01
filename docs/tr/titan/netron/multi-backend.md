---
sidebar_position: 6
id: "tr/titan/netron/multi-backend"
slug: "/tr/docs/titan/netron/multi-backend"
title: "Çoklu Arka Uç"
description: "Tek istemci, çoklu sunucu — havuzlar, yük devretme, yöntem düzeyinde yönlendirme."
locale: "tr"
canonicalId: "titan/netron/multi-backend"
canonicalSha256: "41bf6f735bdfec3f"
---

# Çoklu Arka Uç {#multi-backend}

`MultiBackendClient`, istekleri birden fazla sunucuya dağıtan bir Netron
istemcisidir. Tek arka uçlu bir istemciyle aynı arayüzü sunar; arka uç
seçimi dahili olarak yürütülür. `@omnitron-dev/titan/netron/multi-backend`
modülünden dışa aktarılır ve seçenek yapısı
`packages/titan/src/netron/multi-backend/types.ts` dosyasındaki
`MultiBackendClientOptions` arayüzü ile tanımlanır.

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

Şu senaryolarda kullanın:

- **Okuma replikaları.** Okuma isteklerini replikalar arasında round-robin
  yöntemiyle dağıtın; yazma istekleri birincil sunucuya gider.
- **Parçalanmış (sharded) arka uçlar.** İstek anahtarına (kullanıcı kimliği,
  kiracı kimliği) göre yönlendirme yapın.
- **Yük devretme hedefleri.** Sağlıklı arka uçlar trafiğe hizmet verir;
  sağlıksız olanlar devreden çıkarılır ve yoklamalar başarılı olduğunda
  yeniden devreye alınır.

## En basit örnek {#the-minimal-example}

Her arka ucun benzersiz bir `id` değerine ve bir `url` adresine ihtiyacı vardır:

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

`MultiBackendClient` üzerindeki yaşam döngüsü ve topoloji yöntemleri arasında
`connect()`, `disconnect()`, `addBackend(config)`, `removeBackend(id)`,
`setBackendDraining(id, draining)`, `getMetrics()` ve `getBackendStatuses()`
yer alır (her `BackendStatus` nesnesi `draining` ve `inFlight` alanlarını sunar).
İstemci `'backendConnect'`, `'backendDisconnect'`, `'backendHealthChange'`,
`'backendError'` ve `'failover'` olaylarını yayar.

Varsayılan olarak her çağrı (`client.service<T>()` üzerinden yapılanlar dahil),
`failover` değeri `true` olsa bile yalnızca **tek bir deneme** yapar. Yük devretme
yalnızca `failover: true` olduğunda **ve** ilgili çağrı `hints: { idempotent: true }`
ile açıkça etkinleştirildiğinde (`hints.noFailover: true` olmaksızın), en fazla
`maxFailoverAttempts` (varsayılan 2) kez çalışır.

## Stratejiler {#strategies}

Yük dengeleme stratejisi, bir rota üzerinde (`router.routes[].strategy`) veya
`router.defaultStrategy` (varsayılan `round-robin`) olarak ayarlanan bir
`LoadBalancingStrategy` (`types.ts` içindeki `LoadBalancingStrategy`) değeridir.
Yönlendirici seçimi `ServiceRouter.selectBackend` içinde buna göre yapar:

| Strateji             | Davranış                                               |
| -------------------- | ------------------------------------------------------ |
| `round-robin`        | Arka uçlar arasında eşit sırayla döner (varsayılan)    |
| `random`             | Rastgele bir arka uç seçer                             |
| `least-connections`  | En az etkin bağlantıya sahip arka uca gönderir         |
| `weighted`           | `BackendConfig.weight` kullanarak ağırlıklı rastgele seçim yapar (`BackendStatus.weight` üzerinde taşınır; belirtilmezse varsayılan `1` olur, açıkça `<= 0` verilirse ağırlık `0` ile trafiği boşaltır, yalnızca toplam ağırlık `<= 0` ise tekdüze rastgele seçime döner) |

Tür tanımı ve yönlendirme mekanizması yalnızca bu dört değere izin verir.
`sticky`, `least-busy` veya `primary` stratejileri ve `stickyKey`/`sessionAffinity`
kancası yoktur. "Birincil/yedek" anlamı bir strateji adıyla değil, rotanın
`backends` ve `fallback` listeleriyle (`ServiceRouter` içindeki rota
`backends`/`fallback` işleyişiyle) ifade edilir.

## Servis düzeyinde yönlendirme kuralları {#service-level-routing-rules}

Yönlendirme yöntem adına göre değil, **servis adına** göre (`*` joker karakterleriyle)
eşleşme yapar. Yapılandırmasını `router.routes` altında yapın:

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

Bir rota arka uç **kimliklerini** (`id`) hedefler. Birincil `backends` listesi
kullanılamadığında `fallback` kimlikleri denenir; açıkça tanımlanmış bir rotanın
birincil ve yedek listeleri tükendiğinde `defaultBackends` listesine düşmek yerine
`null` döner. Bölgeler arası yönlendirmeye geçmeden önce yerel arka uçları tercih
etmek için `router.localityAware: true` ayarını `router.clientRegion` ve arka uç
başına `BackendConfig.region` ile birlikte kullanın. Tek başına `context.backendId`
geçmek rota izin listesi içinde bir **tercih** belirtir; ilgili arka ucu kesin
olarak zorunlu kılmak (kullanılamıyorsa gönderim öncesinde hata vermek) için
`context.backendId` ile `hints: { noFailover: true }` seçeneğini birleştirin.
Okuma ve yazma işlemlerini yönteme göre ayırmak için bunları ayrı servisler
(örneğin `orders` ve `orders-read`) olarak sunun ve her servisi ayrı yönlendirin.

## Sağlık izleme {#health-monitoring}

Sağlık denetimi seçenekleri iç içe bir `health` nesnesi değil, **düz** üst düzey
alanlardır (`types.ts` içindeki `MultiBackendClientOptions`):

```typescript
new MultiBackendClient({
  backends: [...],
  healthChecks:        true,          // default true
  healthCheckInterval: 30_000,        // default 30s
  unhealthyThreshold:  3,             // consecutive failures → unhealthy (default 3)
  healthyThreshold:    2,             // consecutive successes → healthy (default 2)
});
```

Denetim başına `timeoutMs` alanı yoktur. Yönlendirici, seçim yapmadan önce
`health` durumu `'unhealthy'` olan tüm arka uçları filtreler (`ServiceRouter`
içinde, seçim öncesinde); böylece sağlıksız arka uçlar rotasyondan çıkarılır.
Havuz bu arka uçları yoklamaya devam eder ve ardışık başarı sayısı
`healthyThreshold` eşiğine ulaştığında yeniden devreye alınırlar.

## Yük devretme {#failover}

`failover` bir seçenek nesnesi değil bir **boolean** değeridir (varsayılan `true`),
`maxFailoverAttempts` (varsayılan 2) ise ek yeniden deneme sayısını sınırlar:

```typescript
new MultiBackendClient({
  backends: [...],
  failover:            true,
  maxFailoverAttempts: 2,             // up to 2 extra backends tried for idempotent calls
});
```

**Yük devretme çağrı başına tercihe bağlıdır ve hata sınıflandırmasına tabidir.**
Her çağrı (`client.service<T>()` vekilleri dahil) **varsayılan olarak tek bir deneme**
yapar. Yük devretme yalnızca şu koşullarda gerçekleşir:

1. İstemcide `failover: true` ve `maxFailoverAttempts > 0` ayarlıdır.
2. Çağrı `hints: { idempotent: true }` iletilerek yapılır ve `hints.noFailover: true` ayarlanmaz.
3. Hata, `retryDelayFloorMs(error) === 0` koşulunu sağlayan yeniden denenebilir bir `TitanError` (`error.isRetryable()`) hatasıdır — HTTP `401`/`403` yetkilendirme retleri ve sıfırdan büyük `Retry-After` gecikmesi taşıyan yanıtlar için asla yük devretme yapılmaz; ayrıca `401`/`403` yanıtları veya çağıran iptali (`hints.signal`) devre kesicileri ya da arka uç hata sayaçlarını tetiklemez.

Tüm yönlendirme, yük devretme dinleyicileri ve denemeler, varsa üst çağrı zaman
sınırı ve `min(client.timeout, hints.timeout)` ile sınırlanan tek bir uçtan uca
teslim süresini (deadline) paylaşır (çağıran iptali için `hints.signal` geçin).
Doğrudan HTTP `/netron/invoke` POST istekleri `redirect: 'error'` uygular.

### Boşaltma ve hata inceleme {#draining-and-failure-inspection}

Sağlık yoklamalarını etkin tutarken ve devam eden çağrıların tamamlanmasına izin
verirken (`BackendStatus.draining` ve `BackendStatus.inFlight`) bir arka ucu yeni
yönlendirmelerin (`getHealthyBackends()`, `hasAvailableBackend()`, `ServiceRouter`
ve doğrudan `BackendClient.invoke`) dışında bırakmak için `BackendConfig` üzerinde
`draining: true` ayarlayın veya `client.setBackendDraining(backendId, true)` çağrısı
yapın. `removeBackend(id)` önce arka ucu boşaltır ve `backendRemoved` olayında
yönlendirici/devre kesici durumunu eşzamanlı olarak temizler.

Başarısız olan herhangi bir çağrıda yerel gönderim kanıtlarını incelemek için hatayı
`@omnitron-dev/titan/netron/multi-backend` içindeki `getBackendCallFailure(error)`
işlevine geçirin:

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

Hata *yalıtımı* için **devre kesiciyi** (`types.ts` içindeki `circuitBreaker`)
yapılandırın — sorunlu bir arka ucu devre dışı bırakmanın asıl mekanizması budur.
Arka uç başına hataları izler ve kapalı → açık → yarı açık durumları arasında
geçiş yapar (`recordFailure` / `isCircuitClosed`):

```typescript
circuitBreaker: {
  enabled:      true,
  threshold:    5,                    // failures inside the window (default 5)
  window:       60_000,               // error-tracking window (default 60s)
  resetTimeout: 30_000,               // wait before half-open (default 30s)
}
```

Yalnızca `window` süresi içindeki hatalar `threshold` eşiğine dahil edilir; daha
eskiler zaman aşımıyla düşer. Yarı açık durumdayken gerçekleşen tek bir başarı
devreyi kapatır ve geçmişi temizler. Dolayısıyla devre kesici bir hata *oranını*
ölçer — 60 saniyelik bir pencerede birer dakika arayla yaşanan üç hata hiçbir zaman
aynı pencereye denk gelmez ve devre kapalı kalır.

## Bağlantı modeli {#connection-model}

Boyutlandırılmış bir bağlantı havuzu yoktur. `BackendPool` her arka uç kimliği için
bir `BackendClient` tutar (`BackendPool`) ve her `BackendClient`, arka ucun `transport`
alanına göre seçilen en fazla bir aktarım katmanı — tek bir `HttpTransportClient`
*veya* tek bir `WebSocketConnection` (`BackendClient`) — barındırır. Arka uç başına
`pool: { min, max, idleTimeoutMs }` gerçek bir seçenek değildir.

## Gözlemlenebilirlik {#observability}

Çağrı başına gecikmeyi ve seçilen arka ucu izleyin (tam metrik yapısı kendi
metrik katmanınıza bağlıdır — örnek amaçlıdır):

```typescript
metrics.recordTyped('histogram', 'rpc_duration_ms', {
  app:     'my-api',
  service: 'users@1.0.0',
  method:  'findById',
  backend: 'api-2',
}, duration);
```

Dengesiz trafiği, yavaş arka uçları veya gözden kaçan yük devretme olaylarını
yakalamak için kullanışlıdır.

## MultiBackend ne zaman kullanılmamalıdır {#when-not-to-use-multibackend}

- **Tek arka uç.** Tek bir eşe bağlanın (`netron.connect(url)` → `queryInterface`)
  — daha basittir.
- **Bölgeler arası yönlendirme.** Bir bölgedeki istemcinin farklı bölgelere
  yönlendirme yapması, bölgesel bir yük dengeleyicinin daha iyi gizleyebileceği
  gidiş-dönüş gecikmesi ekler. Çoklu arka uç mantığını yük dengeleyici katmanına
  taşıyın.
- **Durumlu oturumlar.** WebSocket bağlantıları oturum verisi taşır. Çoklu arka
  uç istemcisi oturum sırasında isteği başka bir sunucuya yönlendirebilir ve bu
  da oturum bütünlüğünü sekteye uğratır. Durumlu oturumlar için tek bir arka uca
  sabitleme yapın.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **Yoğun bir servisin tamamını tek bir arka uca yönlendirmek.** Yüksek trafikli
  bir servisi tek bir arka uç kimliğine sabitleyen bir rota, yük dağıtımından
  feragat eder. Yoğun servislere `round-robin` / `least-connections` ile birden
  fazla arka uç sağlayın.
- **Agresif `unhealthyThreshold` ayarı.** Tek bir hatadan sonra bir arka ucu
  sağlıksız olarak işaretlemek geçici gürültülere karşı kırılgandır. Üç
  (varsayılan) iyi bir başlangıç noktasıdır; çok kararsız ağlarda bu değeri artırın.
- **Yan etkili yazma işlemlerinde `hints.idempotent: true` ayarlamak.** Yük
  devretme yalnızca `idempotent: true` olarak işaretlenen çağrıları yeniden dener
  ve `401`/`403` ile `Retry-After` yanıtlarını atlar; `idempotent: true` seçeneğini
  kesinlikle yalnızca okuma işlemleri veya idempotency anahtarlı yazma işlemleri
  için kullanın ve bir mutasyonu yeniden denemeden önce `outcome === 'unknown'`
  durumunda `getBackendCallFailure(error)` sonucunu inceleyin.
