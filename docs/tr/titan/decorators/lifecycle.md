---
sidebar_position: 2
id: "tr/titan/decorators/lifecycle"
slug: "/tr/docs/titan/decorators/lifecycle"
title: "Yaşam Döngüsü Dekoratörleri"
description: "PostConstruct, PreDestroy — ve arayüzlerin ne zaman tercih edileceği."
locale: "tr"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# Yaşam Döngüsü Dekoratörleri {#lifecycle-decorators}

Yaşam döngüsü işlemleri iki şekilde bildirilebilir: `@omnitron-dev/titan` ve
`@omnitron-dev/titan/application` üzerinden dışa aktarılan `OnInit` / `OnDestroy` ile
`@omnitron-dev/titan/application` üzerinden dışa aktarılan (kök girişten değil)
`OnStart` / `OnStop` arayüzlerini uygulayarak veya metotları `@PostConstruct` / `@PreDestroy`
dekoratörleriyle süsleyerek.

Çatı her ikisini de aynı şekilde ele alır. Niyetinize göre seçim yapın.

## `@PostConstruct()` {#postconstruct}

Konteyner örneği oluşturduktan sonra, bağımlılık sırasına göre işleyen `onInit`
aşamasında çalışır. `OnInit.onInit()` metodunu uygulamaya eşdeğerdir.

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

Tek bir sınıftaki birden fazla `@PostConstruct` metodu bildirim sırasıyla çalışır.

## `@PreDestroy()` {#predestroy}

Kapanış sırasında `onDestroy` aşamasında çalışır. `OnDestroy.onDestroy()`
metodunu uygulamaya eşdeğerdir.

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

Tek bir sınıftaki birden fazla `@PreDestroy` metodu bildirim sırasıyla çalışır.
(Tersine çevrilen şey tek bir sınıf içindeki birden fazla `@PreDestroy` metodu değil,
*örnekler/modüller arasındaki* yok etme sırasıdır — bağımlı bileşenler kendi
bağımlılıklarından önce sonlandırılır.)

## Arayüz biçimi ne zaman tercih edilmeli {#when-to-prefer-the-interface-form}

Arayüz biçimi (`implements OnInit`) şu durumlarda önerilir:

- **Tek amaçlı yaşam döngüsü işleri** — tür sisteminin zorunlu kıldığı
  bir imzayla, aşama başına tek bir metot.
- **Genel API** — sınıf, yaşam döngüsüne katılımını kendi tür imzasında
  bildirerek okuyucular için açık hale getirir.
- **Araç desteği** — IDE'ler ve çatı bu arayüzü algılayıp daha iyi
  otomatik tamamlama / hızlı düzeltme önerileri sunabilir.

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **Sağlayıcılar `onStart` / `onStop` çalıştırmaz:** Nexus DI, `@Service` ve
> `@Injectable` sağlayıcılarında yalnızca `onInit()` / `initialize()` / `@PostConstruct`
> ve `dispose()` / `onDestroy()` / `@PreDestroy` metotlarını çağırır. `onStart` /
> `onStop` kancalarını `@Module` sınıflarına (`IModule`) yerleştirin veya
> `app.onStart()` / `app.onStop()` üzerinden kaydedin.

## Dekoratörler ne zaman tercih edilmeli {#when-to-prefer-decorators}

Dekoratör biçimi şu durumlarda kullanışlıdır:

- **Aynı türden birden fazla yaşam döngüsü metodu** — okunabilirliği artırmak
  amacıyla, `onInit` aşamasında gerçekleşmesini istediğiniz iki işi birbirinden
  ayırmak istediğinizde:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mixin kalıpları** — bir temel sınıf, alt sınıfları bir arayüz uygulamaya
  zorlamadan yaşam döngüsü davranışı eklemek istediğinde.

## Yaşam döngüsü aşamalarıyla eşleştirme {#mapping-to-lifecycle-phases}

| Dekoratör         | Eşdeğer arayüz       | Sahip | Aşama |
| ----------------- | -------------------- | ----- | ----- |
| `@PostConstruct`  | `OnInit.onInit()`    | Sağlayıcılar (`@Injectable` / `@Service`) | `onInit` |
| —                 | `IModule.onStart(app)` / `app.onStart()` | `@Module` sınıfları ve `Application` | `onStart` |
| —                 | `IModule.onStop(app)` / `app.onStop()`   | `@Module` sınıfları ve `Application` | `onStop` |
| `@PreDestroy`     | `OnDestroy.onDestroy()` / `dispose()`    | Sağlayıcılar (`@Injectable` / `@Service`) | `onDestroy` |

`onStart` / `onStop` için dekoratör eşdeğeri yoktur; çünkü bu kancalar tekil DI
sağlayıcılarına değil, `@Module` sınıflarına (`IModule`) ve `Application`
(`app.onStart` / `app.onStop`) nesnesine aittir. Modül sınıfında `IModule`
arayüzünü uygulayın veya `app.onStart()` / `app.onStop()` kancalarını kaydedin.

## Anti-kalıplar {#anti-patterns}

- **Aynı sınıfta dekoratörleri ve arayüzleri karıştırmak.** Başlatma (`init`)
  aşaması için bu ikisi birikimli *değildir*: bir sınıfta herhangi bir
  `@PostConstruct` metodu varsa konteyner bunları çalıştırır ve `onInit()`
  metodunu **atlar**. Her ikisinin de tetiklenmesine güvenmeyin — sınıf başına
  tek bir stil seçin.
- **Özel (private) metotlarda yaşam döngüsü dekoratörleri kullanmak.** Teknik
  olarak çalışırlar; ancak niyet belirsiz kalır. Metot özel olsa bile yaşam
  döngüsü çalışması sınıfın genel sözleşmesinin bir parçasıdır.
- **Sıradan metotlarda yaşam döngüsü işi yapmak.** Yapıcıdan veya ertelenmiş bir
  `setImmediate` içinden `await this.warmCache()` çağırmak, çatının sıralama
  garantilerini devre dışı bırakır. Bunun yerine uygun kancayı kullanın.
