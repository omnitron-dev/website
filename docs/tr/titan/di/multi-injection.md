---
sidebar_position: 5
id: "tr/titan/di/multi-injection"
slug: "/tr/docs/titan/di/multi-injection"
title: "Çoklu enjeksiyon"
description: "Tek token, birden fazla sağlayıcı — eklentiler, doğrulayıcılar ve ara katman zincirleri için standart örüntü."
locale: "tr"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "eae7cd9002252d86"
---

# Çoklu enjeksiyon {#multi-injection}

Çoklu enjeksiyon, birden fazla sağlayıcıya sahip tek bir token demektir. Token
çözümlendiğinde tüm sağlayıcılardan oluşan bir dizi döner. Titan'daki her eklenti
veya kayıt defteri örüntüsünün temelini oluşturur.

## Temel örüntü {#the-basic-pattern}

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

(`useExisting` çalışma zamanında `defineExisting` / `@Module` aracılığıyla da
kabul edilirken, `ProviderWithToken` takma ad özelliğini `useToken` olarak tipler.)

Bir tüketici, diziyi `@omnitron-dev/titan/decorators` içindeki `@InjectAll`
(veya `@InjectMany`) ile enjekte eder — yalnızca ilk sağlayıcıyı çözümleyen
`@Inject` ile **değil**:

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

Dizi, `VALIDATORS` için kayıtlı her sağlayıcıyı kayıt edildikleri sırayla
içerir. Transient olmayan çoklu sağlayıcı kayıtları özel `Symbol` önbellek
anahtarları alır; böylece aynı token üzerindeki (veya ata konteynerler arasındaki)
birden fazla sağlayıcı `instances` ya da `scopedInstances` içinde asla çakışmaz.
`resolveAll` ve `resolveMany`, singleton'ları kayıt yapan konteynerde tutarken
alt konteynerlere devralınan scoped/request kaynaklarının sahipliğini verir.
Yeni modüllerdeki yeni doğrulayıcılar, tüketiciyi değiştirmeden doğrudan sisteme dahil olur.

> **`@Inject` / `resolve` değil, `@InjectAll` / `resolveAll` kullanın:**
> `@InjectAll(token)` ve `@InjectMany(token)` dekoratörleri
> `@omnitron-dev/titan/decorators` tarafından dışa aktarılır (`@omnitron-dev/titan` kökünden değil).
> Programatik olarak `container.resolveAll(VALIDATORS)` çağrısını kullanın — düz
> `container.resolve(VALIDATORS)` çağrısı **yalnızca ilk** kayıtlı sağlayıcıyı
> çözümler. Çoklu olmayan bir token'a programatik kayıt yaparken
> `container.register(token, provider, { multi: true })` çağrısına üçüncü argüman olarak
> `{ multi: true }` geçirin (veya token'ı `createMultiToken<T>(name)` ile oluşturun).

## Bu neden önemlidir {#why-this-matters}

Alternatif yaklaşım — yani tüketicinin kendisinin yönettiği bir kayıt defteri —
tüketici ile katkıda bulunan modülü birbirine sıkı sıkıya bağlar. Yeni bir
doğrulayıcı eklemek, tüketiciyi düzenlemeyi gerektirir. Çoklu enjeksiyonda ise
tüketici bir token'a bağımlıdır; katkıda bulunanlar da aynı token'a bağımlıdır.
İkisi birbirini doğrudan tanımaz.

Titan'daki her genişletilebilirlik noktasının temelinde bu yapı yatar:

- **Sağlık göstergeleri** — modüller katkıda bulunur, toplayıcı
  tüketir.
- **DI ara katmanları** — modüller katkıda bulunur, konteyner tüketir.
- **Netron RPC ara katmanları** — modüller katkıda bulunur, Netron tüketir.
- **Yaşam döngüsü faz görevleri** — modüller katkıda bulunur, koordinatör
  tüketir.
- **Özel olay işleyicileri** — modüller katkıda bulunur, olay veri yolu tüketir.

Bunların tümü arka planda çoklu enjeksiyon kullanır.

## Modüller arası çoklu token'lar {#cross-module-multi-tokens}

Çoklu token'lar modüller arasında birleşir. A modülü iki sağlayıcı,
B modülü bir sağlayıcı kaydederse, her ikisini de içe aktaran bir tüketici
üçünü birden alır:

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

Bu birikim, `imports` yapısının çalışma zamanındaki bileşimidir. Kök modülden
`ExtraValidatorsModule` modülünü çıkardığınızda `SignupService` yalnızca
çekirdek doğrulayıcıları görür — başka hiçbir kod değişikliği gerekmez.

## Sıralama {#order}

Sağlayıcılar, modüllerinin keşfedilme sırasına göre kaydedilir ve bu sıra
`imports` grafiğini izler. Bir modül içinde ise kayıt işlemi `providers`
içindeki sırayı takip eder. Sonuç deterministiktir ancak içe aktarma sırasına
bağlıdır; bu nedenle sıralama önemliyse (örneğin ara katman zincirlerinde)
bunu açıkça belirtin:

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

`VALIDATORS` için hiçbir sağlayıcı kayıtlı değilse, `container.resolveAll(VALIDATORS)`
boş bir `[]` dizisi döndürür (oysa `container.resolve(VALIDATORS)` `DependencyNotFoundError`
hatası fırlatır). Katkıda bulunan olmayan durumun sorunsuz çalışması için her zaman
`resolveAll` / `@InjectAll` kullanın:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Çoklu ve tekli kayıtları karıştırma {#mixing-multi-and-single}

Halihazırda tekli kaydı bulunan bir token'a `multi: true` ile bir sağlayıcı kaydetmek,
o token'ın kaydını hem özgün sağlayıcıyı hem de yenisini içeren bir çoklu sağlayıcı
listesine dönüştürür (hata fırlatmaz). `multi: true` olmadan (ve `{ override: true }`
olmadan) *ikinci* bir tekli sağlayıcı kaydetmek ise `DuplicateRegistrationError` hatası
fırlatır. Belirsizlikten kaçınmak için her token'ı tutarlı biçimde ya tekli ya da
çoklu (`createMultiToken<T>`) olarak tutun.

## Gerçek bir örnek — sağlık göstergeleri {#a-real-example--health-indicators}

`titan-health` ekosistem modülü, herhangi bir modülün tüketiciyi değiştirmeden
gösterge ekleyebilmesi için çoklu enjeksiyon kullanır:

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

`PaymentsModule` modülünü kök modüle eklemek göstergeyi sağlık toplayıcısına
ekler. Modülü kaldırmak göstergeyi kaldırır. Başka hiçbir kod değişikliği gerekmez.

Kesin token adı ve yapısı `titan-health` modülüne aittir; yukarıda gösterilen
örüntü ise genel çoklu enjeksiyon yaklaşımıdır.

## Anti-örüntüler {#anti-patterns}

- **`multi: true` seçeneğini unutmak.** `multi: true` olmadan (veya
  `container.register` üzerinde açık `{ multi: true }` ile `createMultiToken`
  kullanılmadan), `{ override: true }` geçilmediği sürece ikinci bir kayıt
  `DuplicateRegistrationError` hatası fırlatır.
- **Çoklu token üzerinde `@Inject` / `container.resolve` kullanmak.** Her ikisi
  de yalnızca ilk sağlayıcıyı döndürür (ve boş olduğunda `resolve` hata fırlatır);
  her zaman `@InjectAll` (`@omnitron-dev/titan/decorators` içinden) ve
  `container.resolveAll` kullanın.
- **Açık sıralama olmadan sıraya bağımlı davranış kurmak.** `resolveAll` her
  çağrıda kayıt sırasına göre dizilmiş yeni bir dizi döndürür. Tüketiciniz
  belirli bir sıra varsayıyorsa, bu sırayı sağlayıcıların kendisinde tanımlayın
  (`priority` alanı, sıralama adımı) — içe aktarma sırasının rastlantısına güvenmeyin.
