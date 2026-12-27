---
sidebar_position: 8
id: "tr/titan/di/circular-dependencies"
slug: "/tr/docs/titan/di/circular-dependencies"
title: "Döngüsel Bağımlılıklar"
description: "DI grafiğindeki döngüleri tespit edin, tanılayın ve kırın."
locale: "tr"
canonicalId: "titan/di/circular-dependencies"
canonicalSha256: "00a038a7791a49a1"
---

# Döngüsel Bağımlılıklar {#circular-dependencies}

Döngüsel bağımlılık, yapıcı (constructor) grafiğindeki bir döngüdür: A'nın yapıcısı B'ye, B'nin yapıcısı ise A'ya ihtiyaç duyar. Konteyner, diğeri zaten oluşturulmadan ikisinden birini oluşturamaz. Nexus bunu tespit eder ve `CircularDependencyError` fırlatır.

```typescript
import { CircularDependencyError, forwardRef } from '@omnitron-dev/titan/nexus';
```

## Ne görürsünüz {#what-you-see}

```
CircularDependencyError: Circular dependency detected: UsersService
  The dependency chain forms a cycle:
  UsersService -> SessionService -> AuthService -> UsersService
```

Mesaj (Nexus'un eyleme geçirilebilir hata biçimlendiricisi tarafından oluşturulur), döngüdeki her düğümü sırasıyla adlandırır ve çözümleri listeler: ortak bir servis çıkarın, tembel enjeksiyon (lazy injection) kullanın, özellik enjeksiyonuna (property injection) geçin veya `forwardRef()` kullanın.

## Döngüler neden sorunludur {#why-cycles-are-bad}

"Konteynerin işini yapamamasının" ötesinde:

- **Oluşturma sırası tanımsızdır.** Hem A hem de B bir sırayla oluşturulabilseydi bile, bu sıra çalışma zamanı semantiğine sızardı. Testler bir sırada geçer, diğer sırada başarısız olur.
- **Yeniden düzenleme (refactoring) kırılgandır.** Bir metot A'dan B'ye taşınır ve döngü aniden kapanır. Derleme bozulur ve kimse nedenini bilemez.
- **Mimari koku (architectural smell).** Karşılıklı olarak birbirine bağımlı iki modülün genellikle her ikisinin de bilmesi gereken ortak bir kavramı vardır. Bunu dışarı çıkarmak neredeyse her zaman doğru hamledir.

## Döngü kırmanın üç yolu {#three-ways-to-break-a-cycle}

### 1. Ortak kavramı ayırın {#1-extract-the-shared-concept}

Çoğu döngü, kendi modülü olması gereken üçüncü bir kavramı gizler.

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

Bu en temiz çözümdür. Üçüncü kavram genellikle alanın bir "directory", "registry", "context" veya "core" yapısıdır.

### 2. Bağımlılığı tersine çevirin {#2-invert-the-dependency}

A ve B çalışma zamanında gerçekten birbirine ihtiyaç duyuyorsa, yapıcı bağımlılığının tek yöne akacağı şekilde yeniden yapılandırın:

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

### 3. `forwardRef` ile tembel (lazy) çözümleme {#3-lazy-resolution-with-forwardref}

`forwardRef`, referans çözümlemesini ilk kullanıma kadar erteleyerek oluşturma zamanındaki döngüyü kırar:

```typescript
import { forwardRef } from '@omnitron-dev/titan/nexus';
import { Inject } from '@omnitron-dev/titan';

class UsersService {
  constructor(
    @Inject(forwardRef(() => AuthService)) private auth: AuthService,
  ) {}
}
```

Konteyner `AuthService`'i `UsersService` oluşturulduğunda değil, alana ilk *erişildiğinde* çözümler. Bunu ölçülü kullanın — bağlantıları gizler; kodu gelecekte okuyacak kişiler grafiği izlemekte zorlanacaktır.

Tembel belirteçler (`createLazyToken`) aynı amaca farklı bir API ile hizmet eder.

## Modüller arası döngüler ve sağlayıcılar arası döngüler {#cycles-between-modules-vs-cycles-between-providers}

| Hata | Nerede | Tespit |
| --- | --- | --- |
| Modül içe aktarma döngüsü | `@Module({ imports: [...] })` | Modül keşfi (başlatma zamanı) |
| Sağlayıcı yapıcı döngüsü | Yapıcı (constructor) imzaları | Konteyner grafik analizi |

Her ikisi de başlatma (boot) sırasında hata fırlatır. Her ikisi de döngüyü adlandırır. Her ikisi de aynı üç çözüme sahiptir.

## Tasarımda döngülerden kaçınma {#avoiding-cycles-in-design}

### Modüllerinizi katmanlara ayırın {#layer-your-modules}

Modülleri katmanlara göre sıralayın: çekirdek (alan bağımlılığı yok), alan (çekirdeğe bağımlı), özellik (alana bağımlı). Bir döngü, katman ihlali anlamına gelir.

| Katman | Örnek modüller | Bağımlılık yönü |
| --- | --- | --- |
| Özellik (Feature) | `BillingModule`, `UsersModule`, `OrdersModule` | Alan ve çekirdek |
| Alan (Domain) | `AuthModule` | Çekirdek |
| Çekirdek (Core) | `LoggerModule`, `ConfigModule`, `DatabaseModule` | Paylaşılan altyapı |

Alt katmanlar üst katmanlar tarafından içe aktarılabilir, tersi asla olmamalıdır.

### Alan tiplerini kendi modülünde tutun {#domain-types-in-their-own-module}

Hem `UsersModule` hem de `OrdersModule` bir `User` tipine ihtiyaç duyuyorsa, bu tipi bir `UsersTypesModule` içine (veya sağlayıcı değil yalnızca tipleri dışa aktaran paylaşılan bir `domain/users.types` dosyasına) koyun. Her iki modül de implementasyona bağımlı olmadan tipleri içe aktarır.

## Büyük bir grafikte döngü tanılama {#diagnosing-a-cycle-in-a-large-graph}

Döngü yolu uzun olduğunda, tam konteyner grafiğini oluşturmak ve döngüyü görsel olarak bulmak için [DevTools](./devtools.md) kullanın.
