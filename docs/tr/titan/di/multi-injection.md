---
sidebar_position: 5
id: "tr/titan/di/multi-injection"
slug: "/tr/docs/titan/di/multi-injection"
title: "Çoklu enjeksiyon"
description: "Tek token, birden fazla sağlayıcı — eklentiler, doğrulayıcılar ve ara yazılım zincirleri için standart örüntü."
locale: "tr"
canonicalId: "titan/di/multi-injection"
canonicalSha256: "61da007f1ccde30f"
---

# Çoklu enjeksiyon {#multi-injection}

Çoklu enjeksiyon (multi-injection), tek bir token'a karşılık birden fazla sağlayıcının tanımlanmasıdır. Bu token çözümlendiğinde tüm sağlayıcıların bir dizisini döndürür. Titan'daki her eklenti veya kayıt (registry) örüntüsünün temelini oluşturur.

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

(`useExisting` çalışma zamanında `defineExisting` / `@Module` üzerinden de kabul edilir; `ProviderWithToken` ise takma ad özelliğini `useToken` olarak tipler.)

Tüketici (consumer), bu diziyi `@omnitron-dev/titan/decorators` altından içe aktarılan `@InjectAll` (veya `@InjectMany`) dekoratörüyle enjekte eder — yalnızca ilk sağlayıcıyı çözümleyen `@Inject` ile **değil**:

```typescript
// Import `Errors` from '@omnitron-dev/titan/errors'
@Service('signup@1.0.0')
class SignupService {
  constructor(@InjectAll(VALIDATORS) private readonly validators: IValidator[]) {}

  @Public()
  async signup(input: unknown) {
    for (const v of this.validators) {
      if (!v.validate(input)) {
        throw Errors.validation([{ field: v.name, message: `${v.name} failed` }]);
      }
    }
    // …
  }
}
```

Dizi, `VALIDATORS` token'ına kaydedilen tüm sağlayıcıları kayıt sırasına göre içerir. Geçici (transient) olmayan çoklu sağlayıcı kayıtları özel `Symbol` önbellek anahtarları alır; böylece aynı token üzerindeki (veya ata kapsayıcılar arasındaki) birden fazla sağlayıcı `instances` ya da `scopedInstances` içinde asla çakışmaz. `resolveAll` ve `resolveMany`, singleton örnekleri kaydeden kapsayıcıda tutarken alt kapsayıcılara devralınan scoped/request kaynaklarının sahipliğini verir. Yeni modüllerdeki yeni doğrulayıcılar, tüketiciyi değiştirmeye gerek kalmadan sisteme dahil olur.

> **`@Inject` / `resolve` yerine `@InjectAll` / `resolveAll` kullanın:**
> `@InjectAll(token)` ve `@InjectMany(token)` dekoratörleri `@omnitron-dev/titan`
> kök paketinden değil, `@omnitron-dev/titan/decorators` alt yolundan dışa aktarılır.
> Programatik olarak `container.resolveAll(VALIDATORS)` çağrısını kullanın — düz
> `container.resolve(VALIDATORS)` çağrısı **yalnızca ilk** kayıtlı sağlayıcıyı
> çözümler. Çoklu olmayan bir token'a programatik kayıt yaparken
> `container.register(token, provider, { multi: true })` çağrısına üçüncü argüman olarak
> `{ multi: true }` geçin (veya token'ı `createMultiToken<T>(name)` ile oluşturun).

## Neden önemlidir? {#why-this-matters}

Alternatif yaklaşım — yani tüketicinin kendisinin yönettiği bir kayıt defteri (registry) — tüketici ile katkıda bulunan modülleri birbirine sıkı sıkıya bağlar. Yeni bir doğrulayıcı eklemek, tüketiciyi düzenlemeyi gerektirir. Çoklu enjeksiyonda ise tüketici bir token'a bağımlıdır; katkıda bulunanlar da aynı token'a bağımlıdır. İki taraf doğrudan birbiriyle hiç karşılaşmaz.

Bu örüntü, birden fazla özellik modülünün tüketici servisi düzenlemeden kendi uygulamalarını sunduğu uygulama düzeyindeki genişletilebilirlik noktaları için idealdir:

- **Girdi/alan doğrulayıcıları (validators)** — özellik modülleri kuralları kaydeder, uygulama servisi bunların tümünü çalıştırır.
- **Eklenti kancaları veya denetim hedefleri (audit sinks)** — modüller gözlemciler (observers) ekler, bir dağıtıcı (dispatcher) olayı kayıtlı her işleyiciye iletir.
- **Rapor/dışa aktarım biçimlendiricileri** — modüller çıktı biçimine göre anahtarlanmış biçimlendiriciler sağlar, bir dışa aktarıcı bunları `@InjectAll` aracılığıyla toplar.

(Yerleşik Titan alt sistemleri — örneğin `titan-health`, Netron RPC ara yazılımları ve olay işleyicileri — DI çoklu enjeksiyon token'ları yerine açık modül seçeneklerini veya dekoratör/kayıt API'lerini kullanır.)

## Modüller arası çoklu token'lar {#cross-module-multi-tokens}

Çoklu token'lar modüller arasında birleşir. A modülü iki sağlayıcı, B modülü bir sağlayıcı kaydederse, her ikisini de içe aktaran bir tüketici üç sağlayıcının tamamını alır:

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

Bu birikim, `imports` yapılandırmasının çalışma zamanındaki bileşimidir. `ExtraValidatorsModule` modülünü kök modülden çıkardığınızda, `SignupService` yalnızca çekirdek doğrulayıcıları görür — başka hiçbir kod değişikliği gerekmez.

## Sıralama {#order}

Sağlayıcılar, `imports` grafiğini izleyen modül keşif sırasına göre kaydedilir. Bir modül içinde ise kayıt, `providers` dizisindeki sırayı takip eder. Sonuç deterministiktir ancak içe aktarma sırasına bağlıdır; dolayısıyla sıranın önemli olduğu durumlarda (örneğin ara yazılım zincirlerinde) bunu açıkça belirtin:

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

`VALIDATORS` token'ına hiçbir sağlayıcı kaydedilmediğinde, `container.resolveAll(VALIDATORS)` boş bir dizi `[]` döndürür (oysa `container.resolve(VALIDATORS)` çağrısı `DependencyNotFoundError` hatası fırlatır). Hiçbir katkıda bulunanın olmadığı durumların sorunsuz çalışması için her zaman `resolveAll` / `@InjectAll` kullanın:

```typescript
const validators = container.resolveAll(VALIDATORS);  // [] if nothing registered
for (const v of validators) v.validate(input);         // loop is a no-op
```

## Çoklu ve tekli kayıtları karıştırma {#mixing-multi-and-single}

Halihazırda tekil bir kaydı bulunan bir token'a `multi: true` ile yeni bir sağlayıcı kaydetmek, o token'ın kaydını hem özgün sağlayıcıyı hem de yenisini içeren çoklu sağlayıcı listesine dönüştürür (hata fırlatmaz). Buna karşılık, `multi: true` (ve `{ override: true }`) olmadan *ikinci* bir tekil sağlayıcı kaydetmek `DuplicateRegistrationError` hatası fırlatır. Belirsizlikten kaçınmak için her token'ı tutarlı biçimde ya tekil ya da çoklu (`createMultiToken<T>`) olarak kullanın.

## Gerçek bir örnek — uygulama eklentisi / denetim kayıt defteri {#a-real-example--health-indicators}

Uygulamanızın, bağımsız alan (domain) modüllerinin merkezi servisi değiştirmeden denetim hedefi (audit-sink) veya dışa aktarım eklentileri eklemesine izin verdiğini varsayalım (not: `titan-health`, göstergeleri bir DI çoklu token'ı yerine açıkça `HealthModule.forRoot({ indicators })`, `HealthModule.forFeature([...])` veya `healthService.registerIndicator(...)` aracılığıyla kaydeder):

```typescript
import { Injectable, Module } from '@omnitron-dev/titan';
import { createMultiToken } from '@omnitron-dev/titan/nexus';

interface IAuditSink {
  write(event: { action: string; actorId: string }): Promise<void>;
}

const AUDIT_SINKS = createMultiToken<IAuditSink>('AuditSink');

@Injectable()
class BillingAuditSink implements IAuditSink {
  async write(_event: { action: string; actorId: string }) { /* … */ }
}

@Module({
  providers: [
    BillingAuditSink,
    { provide: AUDIT_SINKS, useToken: BillingAuditSink, multi: true },
  ],
  exports: [AUDIT_SINKS],
})
class BillingAuditModule {}
```

`BillingAuditModule` modülünü kök modüle eklemek, `@InjectAll(AUDIT_SINKS)` enjekte eden tüm servislere `BillingAuditSink` sağlayıcısını ekler. Modülü kaldırmak ise tüketicide hiçbir değişiklik yapmadan bu hedefi kaldırır.

## Kaçınılması gerekenler (Anti-patterns) {#anti-patterns}

- **`multi: true` seçeneğini unutmak.** `multi: true` olmadan (veya `container.register` üzerinde açıkça `{ multi: true }` belirtilen `createMultiToken` kullanılmadan), `{ override: true }` geçilmediği sürece ikinci kayıt `DuplicateRegistrationError` hatası fırlatır.
- **Çoklu token üzerinde `@Inject` / `container.resolve` kullanmak.** Her ikisi de yalnızca ilk sağlayıcıyı döndürür (ve `resolve` boş olduğunda hata fırlatır); her zaman `@InjectAll` (`@omnitron-dev/titan/decorators` içinden) ve `container.resolveAll` kullanın.
- **Açık sıralama olmadan sıraya bağımlı davranış.** `resolveAll` her çağrıda kayıt sırasına göre yeni bir dizi döndürür. Tüketiciniz belirli bir sıra varsayıyorsa, bu sırayı sağlayıcıların kendi içinde tanımlayın (`priority` alanı, sıralama adımı gibi) — içe aktarma sırasının rastlantısına güvenmeyin.
