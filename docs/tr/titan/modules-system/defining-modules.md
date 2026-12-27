---
sidebar_position: 1
id: "tr/titan/modules-system/defining-modules"
slug: "/tr/docs/titan/modules-system/defining-modules"
title: "Modülleri Tanımlama"
description: "Titan'da bileşim birimi — modülün ne olduğu, nasıl bileşim oluşturduğu ve nasıl iyi tasarlanacağı."
locale: "tr"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "3d04a36975e5d779"
---

# Modülleri Tanımlama {#defining-modules}

Modül, Titan'daki bileşim birimidir. Üç küme bildiren bir `@Module`
dekoratörüne sahip bir sınıftır:

- **`providers`** — bu modülün kapsayıcıya *sağladığı* bileşenler.
- **`imports`** — bu modülün diğer modüllerden *bağımlı olduğu* modüller.
- **`exports`** — bu modülün kendisini içe aktaranlara *sunduğu* bileşenler.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Çoğu modül için tüm yüzey bundan ibarettir.

## Görünürlük kuralı {#the-visibility-rule}

Bir sağlayıcı şunlara görünürdür:

1. **Aynı modüldeki diğer sağlayıcılara** — her zaman.
2. **Bu modülü içe aktaran modüllerdeki sağlayıcılara** — yalnızca
   sağlayıcı `exports` içinde listelenmişse.

`providers` içinde yer alan ancak `exports` içinde bulunmayan bir
sağlayıcı **modüle özeldir (module-private)**. Bu modüldeki servisler
tarafından enjekte edilebilir, ancak bu modülü içe aktaran başka bir
modül onu göremez.

```typescript
@Module({
  providers: [
    UsersService,         // exported below — public
    UsersRepository,      // not exported — private to this module
    UsersValidator,       // not exported — private
  ],
  exports: [UsersService],
})
export class UsersModule {}
```

Bu, herhangi bir modüler sistemdeki modüllerin size sunduğu kapsülleme
kuralının aynısıdır. Bunu kullanın. Her şeyi dışa aktaran bir modülü
yeniden düzenlemek (refactor), yalnızca genel arayüzünü dışa aktaran bir
modülü yeniden düzenlemekten daha zordur.

## Bileşim kuralı {#the-composition-rule}

`imports` tek yönlü geçişlidir: `A`, `B`'yi içe aktarırsa `A`, `B`'nin
dışa aktardıklarını kullanabilir. Ancak çapraz geçişli **değildir** — `A`,
`B`'yi ve `B` de `C`'yi içe aktarırsa, `B` bunları yeniden dışa
aktarmadığı sürece `A`, `C`'nin dışa aktardıklarını otomatik olarak
göremez.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Bir bağımlılığı kendi genel sözleşmenize *dahil etmek* istediğinizde
yeniden dışa aktarma (re-export) yapın. Aksi durumda, içe aktaranlar
ihtiyaç duydukları modülleri doğrudan içe aktarmalıdır.

## Tam bir örnek {#a-complete-example}

```typescript
import { Module, Service, Injectable, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LoggerModule, type LoggerService } from '@omnitron-dev/titan/module/logger';
import { ConfigModule, type ConfigService } from '@omnitron-dev/titan/module/config';

@Injectable()
class UsersRepository {
  constructor(private readonly config: ConfigService) {}
  async findById(id: string) { /* … */ }
}

@Service('users@1.0.0')
class UsersService {
  constructor(
    private readonly repo: UsersRepository,
    private readonly logger: LoggerService,
  ) {}

  @Public()
  async findById(id: string) {
    this.logger.info('findById', { id });
    return this.repo.findById(id);
  }
}

@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Yapıyı yukarıdan aşağıya inceleyelim:

- `UsersRepository` modüle özeldir. Enjekte edilmiş bir `ConfigService`
  tutar (`ConfigModule` içe aktarıldığı için görünürdür).
- `UsersService` dışa aktarılmıştır. `UsersRepository` (aynı modülden) ve
  `LoggerService` (içe aktarılan) bağımlılıklarına sahiptir.
- `UsersModule`, kendisini içe aktaran diğer modüllerin enjekte
  edebilmesi için `UsersService`'i dışa aktarır.

## Kök modül {#the-root-module}

Bir modül özeldir: `Application.create` çağrısına geçirdiğiniz modül. Bu,
**kök (root)** modüldür. Kök modülün geçişli `imports` zinciri tüm
kapsayıcıyı oluşturur.

Kök modülün genellikle kendine ait sağlayıcıları yoktur — yalnızca
diğerlerini bir araya getirir:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwt: { secret: env.JWT_SECRET } }),
    DatabaseModule.forRoot({ url: env.DATABASE_URL }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

Bu güçlü bir uzlaşımdır. Kök modülün uygulamanızın "manifestosu"
olduğu anlamına gelir — `AppModule`'ü açtığınızda uygulamanın nelerden
oluştuğunu görürsünüz.

## Statik ve dinamik modüller {#static-vs-dynamic-modules}

Yukarıdaki örnek bir **statik modüldür** — sınıf tanımı sırasında
bildirilen sabit bir yapıya sahiptir. Kod tabanınızdaki modüllerin çoğu
statik olacaktır.

Bir **dinamik modül**, `DynamicModule` döndüren statik bir `forRoot()` /
`forFeature()` metodu tarafından oluşturulur. Dinamik modüller
yapılandırma alır:

```typescript
DatabaseModule.forRoot({ url: env.DATABASE_URL, dialect: 'postgres' })
```

Ayrıntılar için [Dinamik Modüller](./dynamic-modules.md) bölümüne bakın.

## Modül kimliği {#module-identity}

Modüller ada göre değil, **sınıf referansına** göre tanımlanır. Aynı modül
sınıfını iki kez içe aktarmak etkisizdir (no-op); çatı tekilleştirme
yapar. Aynı sağlayıcı sınıfını dışa aktaran iki *farklı* sınıfı içe
aktarmak ise bir çakışmadır — kapsayıcı, kayıt aşamasında net bir hatayla
istisna fırlatır.

Bu, aynı uygulamada iki adet `UsersModule` bulunamayacağı anlamına gelir.
Her ikisi de "kullanıcıları" yöneten birbiriyle ilgisiz iki servisi
birleştirmek istiyorsanız modüllere farklı adlar verin.

## İyi tasarım ilkeleri {#designing-well}

Kod tabanı büyüdükçe karşılığını veren birkaç temel kural:

### Her sınırlı bağlam için bir modül {#one-module-per-bounded-context}

Servisleri teknik katmana göre değil, hizmet ettikleri alan (domain)
kavramına göre gruplayın. `UsersModule`; `UsersService`,
`UsersRepository` ve `UsersValidator` sınıflarını içerir. Kullanıcılar
modülü hoş geldiniz e-postası gönderse bile `EmailService`'i **içermez** —
o, `UsersModule`'ün içe aktardığı `NotificationsModule` içinde yer alır.

5–10 sağlayıcıyı aşan bir modül, genellikle tek bir modül kılığına
girmiş iki modüldür. Bölün.

### `exports` listesini minimumda tutun {#keep-exports-minimal}

Bir sağlayıcının modül dışında görünür olması gerekmiyorsa onu dışa
aktarmayın. Daha küçük dışa aktarım yüzeylerini yeniden düzenlemek daha
kolaydır.

### Döngüsel içe aktarmalardan kaçının {#avoid-circular-imports}

`A`, `B`'yi ve `B`, `A`'yı içe aktarıyorsa her iki modülün de yeniden
yapılandırılması gerekir. Çatı bunu başlatma (boot) sırasında tespit eder
ve net bir döngü yoluyla hata fırlatır. Yaygın çözümler:

- Hem `A`'nın hem de `B`'nin bağımlı olacağı üçüncü bir modül çıkarın.
- Ayrı bir modülde her ikisinin de uyguladığı ortak bir arayüz kullanın.

Bkz. [Döngüsel Bağımlılıklar](../di/circular-dependencies.md).

### İlgili altyapı modüllerini `forRoot` ile paketleyin {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwt: { … } })`, her çağırandan `JwtSigner` ve
`JwtVerifier`'ı kendisinin bağlamasını istemekten daha iyidir. Düşük
seviyeli sağlayıcıları bir araya getiren üst seviye bir giriş noktası
sağlayın.
