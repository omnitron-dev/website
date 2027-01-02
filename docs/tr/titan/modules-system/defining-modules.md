---
sidebar_position: 1
id: "tr/titan/modules-system/defining-modules"
slug: "/tr/docs/titan/modules-system/defining-modules"
title: "Modülleri Tanımlama"
description: "Titan'daki bileşim birimi — modül nedir, nasıl birleştirilir ve iyi modül tasarımı nasıl yapılır."
locale: "tr"
canonicalId: "titan/modules-system/defining-modules"
canonicalSha256: "b2c522c391b4f57d"
---

# Modülleri Tanımlama {#defining-modules}

Modül, Titan'daki bileşim (composition) birimidir. Üç küme bildiren bir
`@Module` dekoratörüne sahip bir sınıftır:

- **`providers`** — bu modülün kapsayıcıya (container) *sağladıkları*.
- **`imports`** — bu modülün diğer modüllerden *bağımlı oldukları*.
- **`exports`** — bu modülün kendisini içe aktaranlara *dışa açtıkları*.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

Çoğu modül için tüm arayüz bundan ibarettir.

## Görünürlük kuralı {#the-visibility-rule}

Bir sağlayıcı (provider) şunlara görünürdür:

1. **Aynı modüldeki diğer sağlayıcılara** — her zaman.
2. **Bu modülü içe aktaran modüllerdeki sağlayıcılara** — yalnızca sağlayıcı
   `exports` içinde listelenmişse.

`providers` içinde yer alıp `exports` içinde yer almayan bir sağlayıcı **modüle özeldir** (module-private).
Bu modüldeki servisler tarafından enjekte edilebilir; ancak bu modülü içe aktaran
başka bir modül onu göremez.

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

Bu, herhangi bir modüler sistemdeki modüllerin size sunduğu kapsülleme kuralının
aynısıdır. Bundan yararlanın. Her şeyi dışa açan bir modülü yeniden düzenlemek (refactor),
yalnızca genel arayüzünü dışa açan bir modülü yeniden düzenlemekten daha zordur.

## Bileşim kuralı {#the-composition-rule}

`imports` tek yönde geçişlidir (transitive): `A`, `B`'yi içe aktarırsa `A`,
`B`'nin dışa aktardıklarını kullanabilir. Ancak zincirleme olarak geçişli **değildir** —
`A`, `B`'yi ve `B` de `C`'yi içe aktarıyorsa, `B` bunları yeniden dışa aktarmadığı (re-export) sürece
`A`, `C`'nin dışa aktardıklarını otomatik olarak göremez.

```typescript
@Module({
  imports: [LoggerModule, ConfigModule],
  exports: [LoggerModule],   // re-export so importers of MyModule see LoggerModule too
})
export class MyModule {}
```

Bir bağımlılığı genel sözleşmenizin (public contract) bir parçası olarak *paketlemek*
istediğinizde yeniden dışa aktarın. Aksi durumda, içe aktaran modüller ihtiyaç duyduklarını
doğrudan içe aktarmalıdır.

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
    this.logger.info({ id }, 'findById');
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

- `UsersRepository` modüle özeldir. Enjekte edilmiş bir `ConfigService` tutar
  (`ConfigModule`'ü içe aktardığımız için görünürdür).
- `UsersService` dışa aktarılmıştır. `UsersRepository`'ye (aynı modül)
  ve `LoggerService`'e (içe aktarılan) bağımlıdır.
- `UsersModule`, `UsersModule`'ü içe aktaran diğer modüllerin enjekte edebilmesi için
  `UsersService`'i dışa aktarır.

## Kök modül {#the-root-module}

Bir modül özeldir: `Application.create` metoduna verdiğiniz modül. Bu,
**kök** (root) modüldür. Kök modülün geçişli `imports` zinciri tüm kapsayıcıyı
oluşturur.

Bir kök modülün genellikle kendine ait sağlayıcıları yoktur — yalnızca diğerlerini
bir araya getirir:

```typescript
@Module({
  imports: [
    AuthModule.forRoot({ jwtSecret: env.JWT_SECRET }),
    DatabaseModule.forRoot({
      connection: { dialect: 'postgres', connection: env.DATABASE_URL },
    }),
    UsersModule,
    OrdersModule,
    PaymentsModule,
  ],
})
export class AppModule {}

const app = await Application.create(AppModule);
```

Bu güçlü bir uzlaşıdır (convention). Kök modülün uygulamanızın
"manifestosu" olduğu anlamına gelir — `AppModule`'ü açtığınızda uygulamanın
nelerden oluştuğunu görürsünüz.

## Statik ve dinamik modüller {#static-vs-dynamic-modules}

Yukarıdaki örnek bir **statik modüldür** — sınıf tanımlama zamanında bildirilen
sabit bir yapıya sahiptir. Kod tabanınızdaki modüllerin çoğu statik olacaktır.

Bir **dinamik modül**, `DynamicModule` döndüren statik bir `forRoot()` /
`forFeature()` metodu ile oluşturulur. Dinamik modüller yapılandırma alır:

```typescript
DatabaseModule.forRoot({
  connection: { dialect: 'postgres', connection: env.DATABASE_URL },
})
```

Ayrıntılar için [Dinamik Modüller](./dynamic-modules.md) sayfasına bakın.

## Modül kimliği {#module-identity}

Modüller ada göre değil, **sınıf referansına** göre tanımlanır. Aynı modül
sınıfını iki kez içe aktarmak etkisiz bir işlemdir (no-op); framework tekilleştirme yapar.
İkisi de aynı sağlayıcı sınıfını dışa aktaran iki *farklı* sınıfı içe aktarmak
ise bir çakışmadır — kapsayıcı, kayıt zamanında açık bir hata fırlatır.

Bu, aynı uygulamada iki `UsersModule` bulunduramayacağınız anlamına gelir.
Her ikisi de "kullanıcıları" yöneten birbiriyle ilgisiz iki servisi birleştirmek
istiyorsanız, modüllere farklı adlar verin.

## İyi modül tasarımı {#designing-well}

Kod tabanı büyüdükçe karşılığını alacağınız birkaç pratik kural:

### Her sınırlı bağlam için bir modül {#one-module-per-bounded-context}

Servisleri teknik katmana göre değil, hizmet ettikleri alan (domain) kavramına
göre gruplayın. `UsersModule`; `UsersService`, `UsersRepository` ve
`UsersValidator` sınıflarını içerir. Kullanıcı modülü hoş geldiniz e-postaları
gönderse bile `EmailService`'i **içermez** — o, `UsersModule`'ün içe aktardığı
`NotificationsModule` içinde yer alır.

5–10 sağlayıcıyı aşan bir modül genellikle tek bir modül kılığına girmiş
iki ayrı modüldür. Bölün.

### `exports` kümesini küçük tutun {#keep-exports-minimal}

Bir sağlayıcının modül dışından görünür olması gerekmiyorsa onu dışa aktarmayın.
Daha küçük dışa aktarım yüzeylerini yeniden düzenlemek daha kolaydır.

### Döngüsel içe aktarımlardan kaçının {#avoid-circular-imports}

`A`, `B`'yi ve `B` de `A`'yı içe aktarıyorsa her iki modülün de yeniden
yapılandırılması gerekir. Framework bunu başlatma sırasında algılar ve açık bir
döngü yoluyla hata fırlatır. Yaygın çözümler:

- Hem `A`'nın hem de `B`'nin bağımlı olduğu üçüncü bir modül çıkarın.
- İkisinin de uyguladığı ayrı bir modülde paylaşılan bir arayüz kullanın.

Bkz. [Döngüsel Bağımlılıklar](../di/circular-dependencies.md).

### İlgili altyapı modüllerini `forRoot` ile paketleyin {#bundle-related-infra-modules-with-forroot}

`AuthModule.forRoot({ jwtSecret: env.JWT_SECRET })`, her çağırandan `JwtSigner`
ve `JwtVerifier`'ı kendi başına bağlamasını istemekten daha iyidir. Düşük seviyeli
sağlayıcıları bir araya getiren üst düzey bir giriş noktası sağlayın.
