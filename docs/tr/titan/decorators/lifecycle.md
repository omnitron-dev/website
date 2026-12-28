---
sidebar_position: 2
id: "tr/titan/decorators/lifecycle"
slug: "/tr/docs/titan/decorators/lifecycle"
title: "Yaşam Döngüsü Dekoratörleri"
description: "PostConstruct, PreDestroy — ve arayüzlerin ne zaman tercih edileceği."
locale: "tr"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# Yaşam Döngüsü Dekoratörleri {#lifecycle-decorators}

Yaşam döngüsü işleri iki şekilde tanımlanabilir: `OnInit` / `OnDestroy` (`@omnitron-dev/titan` ve `@omnitron-dev/titan/application` paketlerinden dışa aktarılır) ve `OnStart` / `OnStop` (kök giriş noktasından değil, `@omnitron-dev/titan/application` paketinden dışa aktarılır) arayüzlerini uygulayarak veya metotları `@PostConstruct` / `@PreDestroy` ile dekore ederek.

Framework ikisini de aynı şekilde ele alır. Niyetinize göre seçim yapın.

## `@PostConstruct()` {#postconstruct}

Container örneği oluşturduktan sonra, bağımlılık sırasına göre çalışan `onInit` aşamasında çalışır. `OnInit.onInit()` metodunu uygulamaya eşdeğerdir.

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

Kapanış sırasında `onDestroy` aşamasında çalışır. `OnDestroy.onDestroy()` metodunu uygulamaya eşdeğerdir.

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

Tek bir sınıftaki birden fazla `@PreDestroy` metodu bildirim sırasına göre çalışır. (Tersine çevrilen şey tek bir sınıf içindeki birden fazla `@PreDestroy` metodu değil, *örnekler/modüller arasındaki* imha sırasıdır — bağımlı bileşenler bağımlılıklarından önce sonlandırılır.)

## Arayüz biçimi ne zaman tercih edilmeli {#when-to-prefer-the-interface-form}

Arayüz biçimi (`implements OnInit`) şu durumlarda önerilir:

- **Tek amaçlı yaşam döngüsü işi** — aşama başına tek metot ve tip sisteminin zorunlu kıldığı bir imza.
- **Genel (public) API** — sınıf, tip imzasında yaşam döngüsüne katılımını bildirerek bunu okuyucular için açık hale getirir.
- **Araç desteği** — IDE'ler ve framework arayüzü algılayabilir ve daha iyi otomatik tamamlama / hızlı düzeltme önerileri sunabilir.

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { OnStart, OnStop } from '@omnitron-dev/titan/application';

@Service('users@1.0.0')
class UsersService implements OnInit, OnStart, OnStop, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onStart()   { /* open listeners or background loops */ }
  async onStop()    { /* stop accepting work */ }
  async onDestroy() { await this.queue.drain(); }
}
```

## Dekoratörler ne zaman tercih edilmeli {#when-to-prefer-decorators}

Dekoratör biçimi şu durumlarda kullanışlıdır:

- **Aynı türden birden fazla yaşam döngüsü metodu** — okunabilirlik için ayrı tutulmuş iki işlemin `onInit` aşamasında gerçekleşmesini istediğinizde:

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **Mixin kalıpları** — bir temel sınıf, alt sınıfları bir arayüz uygulamaya zorlamadan yaşam döngüsü davranışı istediğinde.

## Yaşam döngüsü aşamalarıyla eşleme {#mapping-to-lifecycle-phases}

| Dekoratör         | Eşdeğer arayüz          | Aşama       |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

`onStart` / `onStop` için dekoratör eşdeğeri yoktur çünkü `onInit`/`onStart` ile `onStop`/`onDestroy` arasındaki ayrım anlamsal olarak önemlidir — framework seçimi aşamaya göre yapmanızı ister ve arayüz bu seçimi zorunlu kılar.

`onStart` / `onStop` işleri için arayüzü uygulayın.

## Anti-kalıplar {#anti-patterns}

- **Aynı sınıfta dekoratörleri ve arayüzleri karıştırmak.** Başlatma (`init`) aşaması için bu ikisi *birikimli* değildir: bir sınıfta herhangi bir `@PostConstruct` metodu varsa, container bunları çalıştırır ve `onInit()` metodunu **atlar**. İkisinin birden tetiklenmesine güvenmeyin — sınıf başına tek bir stil seçin.
- **Private metotlar üzerinde yaşam döngüsü dekoratörleri.** Çalışırlar — ancak niyet belirsizdir. Yaşam döngüsü işi, metot private olsa bile sınıfın genel sözleşmesinin bir parçasıdır.
- **Normal metotların içinde yaşam döngüsü işi yapmak.** Yapıcıdan (constructor) veya ertelenmiş bir `setImmediate` içinden `await this.warmCache()` çağırmak framework'ün sıralama garantilerini atlar. Uygun yaşam döngüsü kancasını kullanın.
