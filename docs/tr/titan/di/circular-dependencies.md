---
sidebar_position: 8
id: "tr/titan/di/circular-dependencies"
slug: "/tr/docs/titan/di/circular-dependencies"
title: "Döngüsel Bağımlılıklar"
description: "DI grafiğindeki döngüleri tespit edin, teşhis edin ve kırın."
locale: "tr"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "4b3ec005aa876c7d"
---

# Döngüsel Bağımlılıklar {#circular-dependencies}

Döngüsel bağımlılık, kurucu (constructor) grafiğindeki bir döngüdür: A'nın kurucusu B'ye ihtiyaç duyar, B'nin kurucusu A'ya ihtiyaç duyar. Konteyner, biri önceden oluşturulmadan diğerini oluşturamaz. Nexus bunu tespit eder ve `CircularDependencyError` fırlatır.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Ne görürsünüz {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Mesaj (Nexus'un eyleme dönük hata biçimlendiricisi tarafından oluşturulur), döngüdeki her düğümü sırasıyla adlandırır ve çözüm önerilerini listeler — paylaşılan bir servis çıkarın, tembel enjeksiyon (lazy injection) kullanın, özellik enjeksiyonuna (property injection) geçin veya `forwardRef()` kullanın.

## Döngüler neden kötüdür {#why-cycles-are-bad}

"Konteyner işini yapamaz" durumunun ötesinde:

- **Oluşturma sırası tanımsızdır.** Hem A hem de B bir sırayla
  oluşturulabilseydi, bu sıra çalışma zamanı semantiğine sızardı.
  Testler bir sırada geçerken başka bir sırada başarısız olurdu.
- **Yeniden düzenleme (refactoring) kırılgandır.** Bir metot A'dan B'ye taşınır ve
  döngü aniden kapanır. Derleme bozulur ve kimse nedenini bilmez.
- **Mimari koku (architectural smell).** Birbirine karşılıklı olarak bağımlı
  iki modül, genellikle her ikisinin de bilmesi gereken paylaşılan bir
  kavrama sahiptir. Bunu ayırmak neredeyse her zaman doğru adımdır.

## Döngüyü kırmanın üç yolu {#three-ways-to-break-a-cycle}

### 1. Paylaşılan kavramı ayırın {#1-extract-the-shared-concept}

Çoğu döngü, kendi başına bir modül olması gereken üçüncü bir kavramı gizler.

```typescript
// Before — cycle:
//   UsersService → AuthService
//   AuthService  → UsersService

// After — extract:
class UsersDirectory { /* read-only user lookup */ }

class UsersService { constructor(private dir: UsersDirectory, private auth: AuthService) {} }
class AuthService  { constructor(private dir: UsersDirectory) {} }
// Now AuthService no longer depends on UsersService.
```

En temiz çözüm budur. Üçüncü kavram genellikle alanın (domain) bir
"dizini" (directory), "kayıt defteri" (registry), "bağlamı" (context) veya
"çekirdeğidir" (core).

### 2. Bağımlılığı tersine çevirin {#2-invert-the-dependency}

A ve B çalışma zamanında gerçekten birbirine ihtiyaç duyuyorsa, kurucu
bağımlılığı tek yönde ilerleyecek şekilde yeniden yapılandırın:

```typescript
// Before:
class A { constructor(private b: B) {} foo() { this.b.bar(); } }
class B { constructor(private a: A) {} bar() { this.a.foo(); } }

// After: B publishes a callback, A injects nothing from B.
interface BarHandler { bar(): void; }

class A {
  private barHandler?: BarHandler;
  registerBarHandler(h: BarHandler) { this.barHandler = h; }
  foo() { this.barHandler?.bar(); }
}

class B {
  constructor(private a: A) { a.registerBarHandler(this); }
  bar() { /* … */ }
}
```

### 3. `@Lazy` veya `resolveLazy` ile tembel çözümleme {#3-lazy-resolution-with-forwardref}

Sağlayıcı çözümlemesini ilk özellik erişimine ertelemek için
`@omnitron-dev/titan/decorators` içindeki `@Lazy(() => Token)` **özellik
dekoratörünü** (veya `container.resolveLazy(token)`) kullanın:

```typescript
import { Lazy } from '@omnitron-dev/titan/decorators';

class UsersService {
  @Lazy(() => AuthService)
  private auth!: AuthService;
}
```

> **`forwardRef()` yalnızca modül `imports` alanı içindir.** Nexus'ta
> `forwardRef(() => OtherModule)` ok fonksiyonunun (arrow function) kendisini
> döndürür ve yalnızca `@Module({ imports: [...] })` içindeki modül yükleyici
> tarafından açılır. `forwardRef(() => AuthService)` ifadesini `@Inject(...)`
> dekoratörüne geçirmek, ok fonksiyonunu doğrudan bir DI belirteci (token)
> olarak kaydeder ve çalışma zamanında `DependencyNotFoundError` hatasıyla
> başarısız olur. Sağlayıcı döngüleri için bunun yerine bir özellik üzerinde
> `@Lazy(() => AuthService)` veya (`createLazyToken` ile eşleştirilmiş)
> `container.resolveLazy(token)` kullanın.

Tembel çözümlemeyi ölçülü kullanın — bağlantıları gizler ve bağımlılık
grafiğini takip etmeyi, paylaşılan bir servis çıkarmaya kıyasla daha zor
hale getirir.

## Modüller arası döngüler ve sağlayıcılar arası döngüler {#cycles-between-modules-vs-cycles-between-providers}

| Hata                         | Konum                          | Tespit                                 |
| ---------------------------- | ------------------------------ | -------------------------------------- |
| Modül içe aktarma döngüsü    | `@Module({ imports: [...] })`  | Modül keşfi (başlatma zamanı)          |
| Sağlayıcı kurucu döngüsü     | Kurucu imzaları                | Konteyner grafik analizi               |

Her ikisi de başlatma sırasında hata fırlatır. Her ikisi de döngüyü adlandırır.
Her ikisinin de aynı üç çözümü vardır.

## Tasarımda döngülerden kaçınma {#avoiding-cycles-in-design}

### Modüllerinizi katmanlara ayırın {#layer-your-modules}

Modülleri katmanlara ayırın: çekirdek (alan bağımlılığı yok), alan (çekirdeğe
bağımlı), özellik (alana bağımlı). Bir döngü, katman ihlaline işaret eder.

| Katman | Örnek modüller | Bağımlılık yönü |
| --- | --- | --- |
| Özellik (Feature) | `BillingModule`, `UsersModule`, `OrdersModule` | Alan ve çekirdek |
| Alan (Domain) | `AuthModule` | Çekirdek |
| Çekirdek (Core) | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Paylaşılan altyapı |

Alt katmanlar üst katmanlar tarafından içe aktarılabilir; tersi asla geçerli değildir.

### Alan tiplerini kendi modüllerinde tutun {#domain-types-in-their-own-module}

Hem `UsersModule` hem de `OrdersModule` bir `User` tipine ihtiyaç duyuyorsa,
bu tipi bir `UsersTypesModule` içine (veya sağlayıcı dışa aktarmadan yalnızca
tipleri dışa aktaran paylaşılan bir `domain/users.types` dosyasına) koyun. Her
iki modül de uygulamaya bağımlı olmadan tipleri içe aktarır.

## Büyük bir grafikte döngüyü teşhis etme {#diagnosing-a-cycle-in-a-large-graph}

Döngü yolu uzun olduğunda, tam konteyner grafiğini oluşturmak ve döngüyü
görsel olarak bulmak için [DevTools](./devtools.md) aracını kullanın.
