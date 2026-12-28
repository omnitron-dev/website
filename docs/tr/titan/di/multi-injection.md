---
sidebar_position: 5
id: "tr/titan/di/multi-injection"
slug: "/tr/docs/titan/di/multi-injection"
title: "Çoklu enjeksiyon"
description: "Tek token, birden çok sağlayıcı — eklentiler, doğrulayıcılar ve ara katman zincirleri için standart desen."
locale: "tr"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "073a9fcea4bd091b"
---

# Çoklu enjeksiyon {#multi-injection}

Çoklu enjeksiyon, birden fazla sağlayıcıya sahip tek bir token yapısıdır. Token çözümlendiğinde tüm sağlayıcılardan oluşan bir dizi döndürülür. Bu yapı, Titan'daki her eklenti veya kayıt (registry) deseninin temelini oluşturur.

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

(`defineExisting` / `@Module` aracılığıyla çalışma zamanında `useExisting` de kabul edilirken, `ProviderWithToken` takma ad özelliğini `useToken` olarak tiplendirir.)

Bir tüketici, diziyi `@omnitron-dev/titan/decorators` üzerinden gelen `@InjectAll` (veya `@InjectMany`) ile enjekte eder — yalnızca ilk sağlayıcıyı çözümleyen `@Inject` ile **değil**:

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

Dizi, `VALIDATORS` için kaydedilen her sağlayıcıyı kayıt sırasına göre içerir. Yeni modüllerdeki yeni doğrulayıcılar, tüketiciyi değiştirmeye gerek kalmadan devreye girer.

> **`@Inject` / `resolve` yerine `@InjectAll` / `resolveAll` kullanın:**
> `@InjectAll(token)` ve `@InjectMany(token)`, `@omnitron-dev/titan/decorators` üzerinden dışa aktarılır (`@omnitron-dev/titan` kökünden değil).
> Programatik olarak `container.resolveAll(VALIDATORS)` çağırın — düz `container.resolve(VALIDATORS)` **yalnızca ilk** kaydedilen sağlayıcıyı çözümler. Çoklu olmayan bir token üzerine programatik kayıt yaparken `container.register(token, provider, { multi: true })` çağrısına üçüncü argüman olarak `{ multi: true }` geçin (veya token'ı `createMultiToken<T>(name)` ile oluşturun).

## Bu neden önemlidir? {#why-this-matters}

Alternatif yaklaşım olan tüketicinin kendi tuttuğu bir kayıt defteri, tüketici ile katkıda bulunanı birbirine sıkı sıkıya bağlar. Yeni bir doğrulayıcı eklemek, tüketicinin düzenlenmesini gerektirir. Çoklu enjeksiyonda ise tüketici bir token'a bağımlıdır; katkıda bulunanlar da aynı token'a bağımlıdır. İkisi hiçbir zaman doğrudan karşılaşmaz.

Bu yaklaşım, Titan'daki her genişletilebilirlik noktasının çekirdeğini oluşturur:

- **Sağlık göstergeleri (Health indicators)** — modüller katkıda bulunur, toplayıcı tüketir.
- **DI ara katmanları (middleware)** — modüller katkıda bulunur, konteyner tüketir.
- **Netron RPC ara katmanları** — modüller katkıda bulunur, Netron tüketir.
- **Yaşam döngüsü aşama görevleri** — modüller katkıda bulunur, koordinatör tüketir.
- **Özel olay işleyicileri (event handlers)** — modüller katkıda bulunur, olay veri yolu (bus) tüketir.

Bunların tamamı arka planda çoklu enjeksiyon kullanır.

## Modüller arası çoklu token'lar {#cross-module-multi-tokens}

Çoklu token'lar modüller arasında birleştirilebilir. A modülü iki sağlayıcı, B modülü bir sağlayıcı kaydederse, ikisini de içe aktaran bir tüketici üçünü birden alır:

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

Bu birikim, `imports` yapısının çalışma zamanı bileşimidir. Kökten `ExtraValidatorsModule` modülünü çıkardığınızda `SignupService` yalnızca çekirdek doğrulayıcıları görür — başka hiçbir kod değişikliği gerekmez.

## Sıralama {#order}

Sağlayıcılar, modüllerinin keşfedilme sırasına göre kaydedilir ve bu sıra `imports` grafiğini takip eder. Bir modül içinde ise kayıt işlemi `providers` dizisindeki sırayı izler. Sonuç deterministik olmakla birlikte içe aktarma sırasına bağlıdır; dolayısıyla sıranın önemli olduğu durumlarda (örneğin ara katman zincirlerinde) bunu açıkça belirtin:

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

`VALIDATORS` için hiçbir sağlayıcı kaydedilmediğinde `container.resolveAll(VALIDATORS)` boş bir `[]` dizisi döndürür (oysa `container.resolve(VALIDATORS)` çağrısı `DependencyNotFoundError` hatası fırlatır). Katkıda bulunan olmayan durumun sorunsuz çalışması için her zaman `resolveAll` / `@InjectAll` kullanın:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Çoklu ve tekli kayıtları karıştırmak {#mixing-multi-and-single}

Halihazırda tekli bir kayda sahip olan bir token'a `multi: true` ile bir sağlayıcı kaydetmek, o token'ın kaydını hem orijinal sağlayıcıyı hem de yenisini içeren çoklu sağlayıcı listesine dönüştürür (hata fırlatmaz). `multi: true` (ve `{ override: true }`) olmadan *ikinci* bir tekli sağlayıcı kaydetmek ise `DuplicateRegistrationError` hatası fırlatır. Belirsizlikten kaçınmak için her token'ı tutarlı biçimde ya tekli ya da çoklu (`createMultiToken<T>`) olarak kullanın.

## Gerçek bir örnek — sağlık göstergeleri {#a-real-example--health-indicators}

`titan-health` ekosistem modülü, herhangi bir modülün tüketiciyi değiştirmeden gösterge katkısında bulunabilmesi için çoklu enjeksiyon kullanır:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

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

Kök modüle `PaymentsModule` eklendiğinde gösterge de sağlık toplayıcısına eklenir. Modül kaldırıldığında gösterge de kaldırılır. Başka hiçbir kod değişikliği yapılmaz.

Kesin token adı ve yapısı `titan-health` tarafından belirlenir; yukarıda gösterilen desen genel çoklu enjeksiyon tarifidir.

## Kaçınılması gereken desenler {#anti-patterns}

- **`multi: true` seçeneğini unutmak.** `multi: true` olmadan (veya `container.register` üzerinde açıkça `{ multi: true }` belirtilmiş `createMultiToken` kullanılmadan), `{ override: true }` geçilmediği sürece ikinci bir kayıt `DuplicateRegistrationError` hatası fırlatır.
- **Çoklu bir token üzerinde `@Inject` / `container.resolve` kullanmak.** Her ikisi de yalnızca ilk sağlayıcıyı döndürür (ve `resolve` boş olduğunda hata fırlatır); her zaman `@InjectAll` (`@omnitron-dev/titan/decorators` üzerinden) ve `container.resolveAll` kullanın.
- **Açık sıralama olmadan sıraya bağımlı davranış kurgulamak.** `resolveAll`, her çağrıda kayıt sırasına göre yeni bir dizi döndürür. Tüketiciniz belirli bir sıra varsayıyorsa, bu sırayı doğrudan sağlayıcıların kendi içinde tanımlayın (`priority` alanı, sıralama adımı vb.) — içe aktarma sırasının tesadüfüne güvenmeyin.
