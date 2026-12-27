---
sidebar_position: 2
id: "tr/titan/decorators/lifecycle"
slug: "/tr/docs/titan/decorators/lifecycle"
title: "Yaşam Döngüsü Dekoratörleri"
description: "PostConstruct, PreDestroy — ve arayüzlerin ne zaman tercih edilmesi gerektiği."
locale: "tr"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# Yaşam Döngüsü Dekoratörleri {#lifecycle-decorators}

Yaşam döngüsü işlemleri iki şekilde bildirilebilir: `OnInit` / `OnStart` / `OnStop` / `OnDestroy` arayüzlerini uygulayarak ya da metotları `@PostConstruct` / `@PreDestroy` ile dekore ederek.

Framework her ikisini de aynı şekilde ele alır. Niyetinize göre seçim yapın.

## `@PostConstruct()` {#postconstruct}

Konteyner örneği oluşturduktan sonra, bağımlılık sırasına göre düzenlenen `onInit` evresinde çalışır. `OnInit.onInit()` metodunu uygulamaya eşdeğerdir.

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

Tek bir sınıftaki birden fazla `@PostConstruct` metodu bildirim sırasına göre çalışır.

## `@PreDestroy()` {#predestroy}

Kapanma sırasında `onDestroy` evresinde çalışır. `OnDestroy.onDestroy()` metodunu uygulamaya eşdeğerdir.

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

Tek bir sınıftaki birden fazla `@PreDestroy` metodu bildirim sırasına göre çalışır. (Tersine çevrilen şey tek bir sınıf içindeki birden fazla `@PreDestroy` metodu değil, *örnekler/modüller arasındaki* imha sırasıdır — bağımlı olanlar bağımlılıklarından önce sonlandırılır.)

## Arayüz biçimi ne zaman tercih edilmeli {#when-to-prefer-the-interface-form}

Arayüz biçimi (`implements OnInit`) şu durumlar için önerilir:

- **Tek amaçlı yaşam döngüsü işi** — evre başına bir metot ve tip sisteminin zorunlu kıldığı bir imza.
- **Genel API** — sınıf yaşam döngüsüne katılımını tip imzasında bildirerek okuyucular için açık hale getirir.
- **Araç desteği** — IDE'ler ve framework arayüzü algılayabilir ve daha iyi otomatik tamamlama / hızlı düzeltmeler sunabilir.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## Dekoratörler ne zaman tercih edilmeli {#when-to-prefer-decorators}

Dekoratör biçimi şu durumlarda kullanışlıdır:

- **Aynı türden birden fazla yaşam döngüsü metodu** — okunabilirlik için ayrılmış, `onInit` aşamasında gerçekleşmesini istediğiniz iki şey olduğunda:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mixin kalıpları** — bir temel sınıf, alt sınıfları bir arayüz uygulamaya zorlamadan yaşam döngüsü davranışı istediğinde.

## Yaşam döngüsü evreleriyle eşleşme {#mapping-to-lifecycle-phases}

| Dekoratör         | Eşdeğer arayüz          | Evre        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

`onStart` / `onStop` için dekoratör eşdeğeri yoktur çünkü `onInit`/`onStart` ile `onStop`/`onDestroy` arasındaki ayrım anlamsal olarak önemlidir — framework evreye göre seçim yapmanızı ister ve arayüz bu seçimi zorunlu kılar.

`onStart` / `onStop` işlemleri için arayüzü uygulayın.

## Kaçınılması gereken pratikler {#anti-patterns}

- **Aynı sınıfta dekoratörleri ve arayüzleri karıştırmak.** Başlatma evresi için bu ikisi birbirini *tamamlamaz*: bir sınıfta herhangi bir `@PostConstruct` metodu varsa, konteyner bunları çalıştırır ve `onInit()` metodunu **atlar**. İkisinin de tetikleneceğine güvenmeyin — sınıf başına tek bir stil seçin.
- **Özel (private) metotlarda yaşam döngüsü dekoratörleri.** Çalışırlar — ancak niyet belirsizdir. Yaşam döngüsü işi, metot özel olsa bile sınıfın genel sözleşmesinin bir parçasıdır.
- **Normal metotlarda yaşam döngüsü işi.** Bir yapıcı metottan (constructor) veya ertelenmiş bir `setImmediate` içinden `await this.warmCache()` çağırmak framework'ün sıralama garantilerini atlar. Uygun yaşam döngüsü kancasını (hook) kullanın.
