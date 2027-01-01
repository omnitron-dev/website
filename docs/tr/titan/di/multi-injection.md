---
sidebar_position: 5
id: "tr/titan/di/multi-injection"
slug: "/tr/docs/titan/di/multi-injection"
title: "Çoklu enjeksiyon"
description: "Tek bir token, birden fazla sağlayıcı — eklentiler, doğrulayıcılar ve ara yazılım zincirleri için standart desen."
locale: "tr"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "0ef9d58757f4e4ac"
---

# Çoklu enjeksiyon {#multi-injection}

Çoklu enjeksiyon, tek bir token'a karşılık birden fazla sağlayıcının (provider) tanımlanmasıdır. Token çözümlendiğinde tüm sağlayıcılardan oluşan bir dizi döndürülür. Titan'daki tüm eklenti ve kayıt defteri (registry) desenlerinin temelini oluşturur.

## Temel desen {#the-basic-pattern}

```typescript
import { createMultiToken } from '@omnitron-dev/titan/nexus';
import { Injectable, Module, Service } from '@omnitron-dev/titan';
import { InjectAll, Public } from '@omnitron-dev/titan/decorators';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createMultiToken<IValidator>('Validators');

@Injectable()
class EmailValidator implements IValidator {
  name = 'email';
  validate(input: unknown) { return typeof input === 'string' && input.includes('@'); }
}

@Injectable()
class PasswordValidator implements IValidator {
  name = 'password';
  validate(input: unknown) { return typeof input === 'string' && input.length >= 8; }
}

@Module({
  providers: [
    EmailValidator,
    PasswordValidator,
    { provide: VALIDATORS, useToken: EmailValidator,    multi: true },
    { provide: VALIDATORS, useToken: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

(`useExisting` de çalışma zamanında `defineExisting` / `@Module` üzerinden kabul edilir; `ProviderWithToken` ise takma ad özelliğini `useToken` olarak tipler.)

Tüketici (consumer), bu diziyi `@omnitron-dev/titan/decorators` içinden gelen `@InjectAll` (veya `@InjectMany`) ile enjekte eder — yalnızca ilk sağlayıcıyı çözümleyen `@Inject` ile **değil**:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

Dizi, `VALIDATORS` için kaydedilmiş her sağlayıcıyı kayıt sırasına göre içerir. Geçici (transient) olmayan çoklu sağlayıcı kayıtları özel `Symbol` önbellek anahtarları alır; böylece aynı token üzerindeki (veya üst kapsayıcılar arasındaki) birden fazla sağlayıcı `instances` ya da `scopedInstances` içinde asla çakışmaz. `resolveAll` ve `resolveMany`, singleton örnekleri kayıt yapan kapsayıcıda tutarken, alt kapsayıcılara miras alınan scoped/request kaynaklarının sahipliğini verir. Yeni modüllerdeki yeni doğrulayıcılar, tüketicide hiçbir değişiklik yapmadan sisteme dahil olur.

> **`@Inject` / `resolve` yerine `@InjectAll` / `resolveAll` kullanın:**
> `@InjectAll(token)` ve `@InjectMany(token)`, `@omnitron-dev/titan/decorators` üzerinden dışa aktarılır (`@omnitron-dev/titan` kökünden değil). Programatik kullanımda `container.resolveAll(VALIDATORS)` çağrısı yapın — düz `container.resolve(VALIDATORS)` **yalnızca ilk** kayıtlı sağlayıcıyı çözümler. Çoklu olmayan bir token üzerine programatik kayıt yaparken `container.register(token, provider, { multi: true })` çağrısına üçüncü argüman olarak `{ multi: true }` geçin (veya token'ı `createMultiToken<T>(name)` ile oluşturun).

## Bu neden önemli {#why-this-matters}

Alternatif yaklaşım olan tüketicinin kendi kayıt defterini yönetmesi, tüketici ile katkı sağlayan modülleri birbirine sıkı sıkıya bağlar. Yeni bir doğrulayıcı eklemek tüketiciyi düzenlemeyi gerektirir. Çoklu enjeksiyonda ise tüketici bir token'a bağımlıdır; katkı sağlayanlar da aynı token'a bağımlıdır. İkisi doğrudan hiç karşılaşmaz.

Titan'daki her genişletilebilirlik noktasının temelinde bu mekanizma yatar:

- **Sağlık göstergeleri** — modüller katkıda bulunur, toplayıcı (aggregator) tüketir.
- **DI ara yazılımları (middleware)** — modüller katkıda bulunur, kapsayıcı (container) tüketir.
- **Netron RPC ara yazılımları** — modüller katkıda bulunur, Netron tüketir.
- **Yaşam döngüsü aşama görevleri** — modüller katkıda bulunur, koordinatör tüketir.
- **Özel olay işleyicileri (event handlers)** — modüller katkıda bulunur, olay veri yolu (bus) tüketir.

Bunların tümü arka planda çoklu enjeksiyon kullanır.

## Modüller arası çoklu token'lar {#cross-module-multi-tokens}

Çoklu token'lar modüller arasında birleşir. A modülü iki sağlayıcı, B modülü bir sağlayıcı kaydederse, her ikisini de içe aktaran bir tüketici üçünü birden alır:

```typescript
@Module({
  providers: [
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class CoreValidatorsModule {}

@Module({
  providers: [
    { provide: VALIDATORS, useExisting: PhoneNumberValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ExtraValidatorsModule {}

@Module({
  imports: [CoreValidatorsModule, ExtraValidatorsModule],
  providers: [SignupService],
})
class AppModule {}

// SignupService gets [EmailValidator, PasswordValidator, PhoneNumberValidator]
```

Bu birikim, `imports` yapısının çalışma zamanındaki bileşimidir. Kök modülden `ExtraValidatorsModule` çıkarıldığında, başka hiçbir kod değişikliğine gerek kalmadan `SignupService` yalnızca çekirdek doğrulayıcıları görür.

## Sıralama {#order}

Sağlayıcılar, `imports` grafiğini izleyen modül keşif sırasına göre kaydedilir. Bir modül içinde ise kayıt, `providers` dizisindeki sırayı takip eder. Sonuç deterministiktir ancak içe aktarma sırasına bağlıdır; bu nedenle sıralamanın önemli olduğu durumlarda (örneğin ara yazılım zincirlerinde) bunu açıkça belirtin:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@InjectAll(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## İsteğe bağlı boş diziler {#optional-empty-arrays}

`VALIDATORS` için hiçbir sağlayıcı kaydedilmemişse `container.resolveAll(VALIDATORS)` boş bir dizi `[]` döndürür (oysa `container.resolve(VALIDATORS)` çağrısı `DependencyNotFoundError` fırlatır). Katkı sağlayan olmadığı durumun sorunsuz çalışması için her zaman `resolveAll` / `@InjectAll` kullanın:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Çoklu ve tekli kayıtları karıştırma {#mixing-multi-and-single}

Halihazırda tekli bir kayda sahip bir token üzerine `multi: true` ile yeni bir sağlayıcı kaydetmek, o token'ın kaydını hem orijinal sağlayıcıyı hem de yenisini içeren çoklu sağlayıcı listesine dönüştürür (hata fırlatmaz). `multi: true` (ve `{ override: true }`) olmadan *ikinci* bir tekli sağlayıcı kaydetmek ise `DuplicateRegistrationError` fırlatır. Belirsizliği önlemek için her token'ı tutarlı biçimde ya tekli ya da çoklu (`createMultiToken<T>`) olarak kullanın.

## Gerçek bir örnek — sağlık göstergeleri {#a-real-example--health-indicators}

`titan-health` ekosistem modülü, herhangi bir modülün tüketiciyi değiştirmeden bir gösterge ekleyebilmesi için çoklu enjeksiyon kullanır:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createMultiToken<IHealthIndicator>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useToken: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

`PaymentsModule` kök modüle eklendiğinde gösterge de sağlık toplayıcısına eklenir. Modül kaldırıldığında gösterge de kalkar. Başka hiçbir kod değişmez.

Kesin token adı ve yapısı `titan-health` tarafından belirlenir; yukarıda gösterilen desen ise genel çoklu enjeksiyon reçetesidir.

## Kaçınılması gereken desenler {#anti-patterns}

- **`multi: true` seçeneğini unutmak.** `multi: true` (veya `container.register` üzerinde açık `{ multi: true }` ile `createMultiToken`) olmadan yapılan ikinci kayıt, `{ override: true }` geçilmediği sürece `DuplicateRegistrationError` fırlatır.
- **Çoklu bir token üzerinde `@Inject` / `container.resolve` kullanmak.** Her ikisi de yalnızca ilk sağlayıcıyı döndürür (ayrıca boş olduğunda `resolve` hata fırlatır); her zaman (`@omnitron-dev/titan/decorators` içindeki) `@InjectAll` ve `container.resolveAll` kullanın.
- **Açık sıralama olmadan sıraya bağımlı davranış.** `resolveAll` her çağrıda kayıt sırasına göre yeni bir dizi döndürür. Tüketiciniz belirli bir sıra varsayıyorsa, bu sırayı sağlayıcıların kendi içinde tanımlayın (`priority` alanı, sıralama adımı) — içe aktarma sırası tesadüfüne güvenmeyin.
