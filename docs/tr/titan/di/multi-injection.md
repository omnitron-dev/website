---
sidebar_position: 5
id: "tr/titan/di/multi-injection"
slug: "/tr/docs/titan/di/multi-injection"
title: "Çoklu Enjeksiyon"
description: "Tek token, birden fazla sağlayıcı — eklentiler, doğrulayıcılar ve ara yazılım zincirleri için standart desen."
locale: "tr"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "d7ac8bb991f35e76"
---

# Çoklu Enjeksiyon {#multi-injection}

Çoklu enjeksiyon, birden fazla sağlayıcıya sahip tek bir token yapısıdır. Bu token çözümlendiğinde, kayıtlı tüm sağlayıcıların bir dizisini döndürür. Titan'daki her eklenti veya kayıt (registry) deseninin temelini oluşturur.

## Temel desen {#the-basic-pattern}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

interface IValidator {
  name: string;
  validate(input: unknown): boolean;
}

const VALIDATORS = createToken<IValidator[]>('Validators');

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
    { provide: VALIDATORS, useExisting: EmailValidator,    multi: true },
    { provide: VALIDATORS, useExisting: PasswordValidator, multi: true },
  ],
  exports: [VALIDATORS],
})
class ValidationModule {}
```

Tüketici bu diziyi enjekte eder:

```typescript
@Service('signup@1.0.0')
class SignupService {
  constructor(@Inject(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) throw Errors.validation(`${v.name} failed`);
    }
    // …
  }
}
```

Dizi, `VALIDATORS` token'ına kaydedilen tüm sağlayıcıları kayıt sırasına göre içerir. Yeni modüllerdeki yeni doğrulayıcılar, tüketiciyi değiştirmeden doğrudan bu yapıya dahil olur.

> Titan ayrıca bir token'a bağlı *tüm* sağlayıcıları açıkça bir dizi olarak çözümleyen özel bir `@InjectAll(token)` dekoratörü (`@omnitron-dev/titan`) sunar — enjeksiyon noktasında niyetin kesin ve net olmasını istediğinizde bunu kullanın.

## Bu neden önemlidir {#why-this-matters}

Alternatif yaklaşım — tüketicinin kendi tuttuğu bir kayıt defteri — tüketici ile katkı sağlayan modülleri birbirine sıkı sıkıya bağlar. Yeni bir doğrulayıcı eklemek, tüketiciyi düzenlemeyi gerektirir. Çoklu enjeksiyonda ise tüketici bir token'a bağımlıdır; katkı sağlayanlar da aynı token'a bağımlıdır. İkisi doğrudan birbirini tanımaz.

Bu, Titan'daki her genişletilebilirlik noktasının temelidir:

- **Sağlık göstergeleri** — modüller katkı sağlar, toplayıcı tüketir.
- **DI ara yazılımları** — modüller katkı sağlar, konteyner tüketir.
- **Netron RPC ara yazılımları** — modüller katkı sağlar, Netron tüketir.
- **Yaşam döngüsü fazı görevleri** — modüller katkı sağlar, koordinatör tüketir.
- **Özel olay işleyicileri** — modüller katkı sağlar, olay veri yolu (bus) tüketir.

Bunların tümü arka planda çoklu enjeksiyon kullanır.

## Modüller arası çoklu token'lar {#cross-module-multi-tokens}

Çoklu token'lar modüller arasında birleşebilir. A modülü iki sağlayıcı ve B modülü bir sağlayıcı kaydederse, ikisini de içe aktaran bir tüketici üçünü birden alır:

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

Bu birikim, `imports` tanımlarının çalışma zamanı bileşimidir. Kök modülden `ExtraValidatorsModule` modülünü çıkardığınızda, `SignupService` yalnızca çekirdek doğrulayıcıları görür — başka hiçbir kod değişikliği gerekmez.

## Sıralama {#order}

Sağlayıcılar, modüllerinin keşfedilme sırasına göre kaydedilir ve bu da `imports` grafiğini takip eder. Bir modül içinde kayıt işlemi `providers` dizisindeki sırayı izler. Sonuç deterministiktir ancak içe aktarma sırasına bağlıdır; bu nedenle sıralama önemliyse (örneğin ara yazılım zincirlerinde), bunu açıkça belirtin:

```typescript
interface IMiddleware {
  priority: number;        // explicit ordering
  handle(ctx: any, next: () => any): any;
}

@Service('orders@1.0.0')
class OrdersService {
  constructor(@Inject(MIDDLEWARE) private readonly middleware: IMiddleware[]) {
    this.middleware.sort((a, b) => a.priority - b.priority);
  }
}
```

## İsteğe bağlı boş diziler {#optional-empty-arrays}

Hiçbir sağlayıcı kaydedilmemişse, bir çoklu token'ı çözümlemek boş bir dizi döndürür — `undefined` döndürmez ve hata fırlatmaz. Bu, tüketicilerin hiçbir katkı sağlayıcının olmadığı durumu doğal biçimde ele alan kodlar yazabilmesini sağlar:

```typescript
const validators = container.resolve(VALIDATORS);   // [] if nothing registered
for (const v of validators) v.validate(input);       // loop is a no-op
```

## Çoklu ve tekli token'ları karıştırmak {#mixing-multi-and-single}

Bir token ya çokludur ya da teklidir. Aynı token'a bir sağlayıcıyı `multi: true` olmadan, diğerini ise `multi: true` ile kaydedemezsiniz — framework kayıt aşamasında hata fırlatacaktır.

"İlk gelen kazanır" desenine ihtiyacınız varsa, seçilen uygulamaya takma ad (alias) vermek için `useExisting` ile birlikte standart bir tekli token kullanın. "Hepsi dahil" desenine ihtiyacınız varsa çoklu enjeksiyonu kullanın.

## Gerçek bir örnek — sağlık göstergeleri {#a-real-example--health-indicators}

`titan-health` ekosistem modülü, herhangi bir modülün tüketiciyi değiştirmeden gösterge ekleyebilmesi için çoklu enjeksiyon kullanır:

```typescript
import { Injectable } from '@omnitron-dev/titan';
import { createToken } from '@omnitron-dev/titan/nexus';

const HEALTH_INDICATOR = createToken<IHealthIndicator[]>('HealthIndicator');

@Injectable()
class StripeHealth implements IHealthIndicator {
  async check() { /* … */ }
}

@Module({
  providers: [
    StripeHealth,
    { provide: HEALTH_INDICATOR, useExisting: StripeHealth, multi: true },
  ],
  exports: [HEALTH_INDICATOR],
})
class PaymentsModule {}
```

Kök modüle `PaymentsModule` eklemek göstergeyi sağlık toplayıcısına ekler. Modülü kaldırmak ise göstergeyi kaldırır. Başka hiçbir kod değişmez.

Kesin token adı ve yapısı `titan-health` tarafından belirlenir; yukarıda gösterilen desen ise genel çoklu enjeksiyon tarifidir.

## Kaçınılması gereken desenler (Anti-patterns) {#anti-patterns}

- **`multi: true` belirtmeyi unutmak.** Bu olmadan ikinci kayıt ilkinin üzerine yazar. Belirtisi: dizide yalnızca tek bir sağlayıcı görünür.
- **Çözümlenen diziyi değiştirmek (mutating).** Konteyner savunmacı kopyalama (defensive copy) yapmaz. Diziyi değiştirmek, önbelleğe alınmış çözümlemeyi değiştirir. Çözümlenen dizileri salt okunur kabul edin.
- **Açık sıralama olmadan sıraya bağımlı davranış.** Tüketiciniz belirli bir sıra varsayıyorsa, bu sırayı sağlayıcıların kendi içinde kodlayın (`priority` alanı, sıralama adımı) — içe aktarma sırası tesadüfüne güvenmeyin.
