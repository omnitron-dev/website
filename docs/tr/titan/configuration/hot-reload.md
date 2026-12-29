---
sidebar_position: 4
id: "tr/titan/configuration/hot-reload"
slug: "/tr/docs/titan/configuration/hot-reload"
title: "Yapılandırma Anlık Yenileme"
description: "Uygulamayı yeniden başlatmadan yapılandırmayı değiştirin — ne zaman, nasıl ve dikkat edilmesi gerekenler."
locale: "tr"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "0144213644872a7e"
---

# Yapılandırma Anlık Yenileme {#configuration-hot-reload}

`ConfigWatcherService`, dosya kaynaklarını değişiklikler için izler. Bir
değişiklik olduğunda `ConfigService.reload()` yöntemini tetikler; bu yöntem
**tüm** kaynakları yeniden yükler, isteğe bağlı olarak şemaya göre yeniden
doğrular ve `ConfigService.onChange()` üzerinden kayıtlı abonelere bildirim
gönderir.

Model bilinçli olarak sadedir ve üzerine geliştirme yapmadan önce çalışma
biçimini bilmekte fayda vardır:

- Abonelik yalnızca `onChange(listener)` geri çağrısıdır — uygulama veri
  yolunda (bus) **herhangi bir** `config:changed` olayı yoktur.
- İzleyici, Node'un `fs.watch` API'sini kullanır; yoklama (polling) veya
  geciktirme (debounce) seçenekleri **yoktur**.
- Bir dosya değişikliği **tüm** yapılandırmayı yeniden yükler, yeniden
  doğrular ve **tek** bir olay tetikler — yaprak anahtar bazında fark
  karşılaştırması (diffing) yapılmaz.

Bu sayfanın geri kalanı,
[`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.43/packages/titan/src/modules/config)
dizinindeki kaynak kod referanslarıyla birlikte bunların her birini ayrıntılı
olarak ele alır.

## Anlık yenileme ne zaman doğru araçtır {#when-hot-reload-is-the-right-tool}

Bir yeniden başlatma döngüsünden tasarruf sağlar. Şu durumlar için yararlıdır:

- **Özellik bayrakları (Feature flags).** Yeniden dağıtmadan bir özelliği açıp kapatma.
- **Hız sınırı (rate limit) eşikleri.** Bir olay sırasında sınırları sıkılaştırma veya gevşetme.
- **Günlük (log) düzeyleri.** Canlı bir sorunu araştırmak için düzeyi `debug` seviyesine çıkarma.
- **Önbellek TTL süreleri.** Önbelleği geçersiz kılmadan süreyi ayarlama.

Şu durumlar için ise **yanlış** araçtır:

- **Veritabanı bağlantı dizeleri.** Devam eden çağrıları düşürmeden canlı bir bağlantı havuzu değiştirilemez.
- **Servis kimlikleri.** `users@1.0.0` kimliğini çalışma anında yeniden adlandırmak bağlı her istemcide kesintiye yol açar.
- **Şema değişiklikleri.** Çatı (framework), açılış ile kapanış arasında şemanın kararlı kalmasını bekler.

"Yanlış araç" kapsamındaki durumlar için süreci yeniden başlatın.

## Etkinleştirme {#enabling}

Dosya izleme **isteğe bağlıdır (opt-in)**. `watchForChanges` ile etkinleştirin:

```typescript
ConfigModule.forRoot({
  schema: AppConfigSchema,
  sources: [...],
  watchForChanges: true,
})
```

İzlemeyi devre dışı bırakmak için bu seçeneği belirtmeyin (veya `false` olarak ayarlayın).
`onInit` sırasında `ConfigService`, yalnızca hem `watchForChanges` değeri doğru
(truthy) hem de bir izleyici servisi mevcut olduğunda izleyiciyi bağlar;
izleyicinin değişiklik işleyicisi `reload()` yöntemini çağırır (izleyici
bağlantısı `ConfigService.initialize` ve `ConfigService.handleConfigChange` içinde
yer alır). Yalnızca `file` kaynakları izlenir — `ConfigWatcherService`, kaynak
listesini `type === 'file'` olacak şekilde filtreler ve geri kalanını yok sayar
(`ConfigWatcherService.watch`).

## Değişikliklere abone olma {#subscribing-to-changes}

`ConfigService.onChange()` ile bir dinleyici kaydedin. Bu yöntem, dinleyiciyi
dahili bir `Set` yapısına ekler ve onu kaldıran bir abonelikten çıkma
(unsubscribe) işlevi döndürür (`ConfigService.onChange`) — bellek sızıntılarını
önlemek için bunu `onDestroy` içinde çağırın. Uygulama veri yolunda
`config:changed` olayı **yoktur**; tek abonelik yolu bu geri çağrıdır.

```typescript
@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  constructor(private readonly config: ConfigService) {}

  async onInit() {
    this.applyTtl(this.config.get<number>('cache.ttlMs'));

    this.unsubscribe = this.config.onChange((event) => {
      // A file reload emits a single whole-config event
      // (event.path === ''); re-read the key you care about.
      this.applyTtl(this.config.get<number>('cache.ttlMs'));
    });
  }

  async onDestroy() {
    this.unsubscribe?.();
  }

  private applyTtl(ms: number) {
    this.cache.setDefaultTtl(ms);
  }
}
```

Dinleyici bir `IConfigChangeEvent` nesnesi alır:

```typescript
interface IConfigChangeEvent {
  path:      string;   // dotted path; '' for a whole-config reload
  oldValue:  any;
  newValue:  any;
  source:    string;   // e.g. 'reload' or 'runtime'
  timestamp: Date;     // a Date, not epoch ms
}
```

## Neler yayınlanır {#what-gets-emitted}

Bir dosya değişikliği tam bir `reload()` tetikler; bu da `path: ''`,
`source: 'reload'` ve önceki / yeni yapılandırma nesnesinin tamamını taşıyan
`oldValue` / `newValue` alanlarıyla **tek** bir olay yayınlar — yaprak
anahtar bazında fark hesaplayıp ayrı ayrı olay yayınlamaz (`ConfigService.reload`
içinde). Programatik `config.set(path, value)` çağrısı ise diğer yayın
yoludur: o `path` için `source: 'runtime'` ile, ilgili yoldaki eski ve yeni
değeri taşıyan hedeflenmiş bir olay yayınlar (`ConfigService.set`).

Bu nedenle bir `onChange` işleyicisi içinde, dosya yeniden yüklemesinden
anahtar bazlı bir yük beklemek yerine `event.source` (veya `event.path === ''`)
üzerinden dallanın ve ilgilendiğiniz belirli anahtarları `ConfigService`
üzerinden yeniden okuyun.

## Yeniden yüklemede doğrulama {#validation-on-reload}

`reload()`, yalnızca `validateOnStartup` ayarlandığında ve bir şema mevcut
olduğunda yeniden doğrulama yapar (`ConfigService` içinde `validateOnStartup`).
Bu durumda doğrulamadan geçemeyen bir yeniden yükleme **reddedilir** —
`reload()` önceki yapılandırmayı geri yükler ve hata fırlatır; böylece çalışan
uygulama bilinen son sağlam değerlerini korur (`ConfigService.reload` içindeki
doğrulama dalı). Yeniden yükleme, izleyicinin değişiklik işleyicisinden
(`handleConfigChange`) tetiklenir; bu işleyici `reload()` çağrısını bir
`try/catch` bloğu içinde `await` eder ve hatayı yukarı yaymak yerine günlüğe
kaydeder (`ConfigService.handleConfigChange`).

Bu, yapılandırma dosyasındaki bir yazım hatasının çalışan uygulamayı
çökertmeyeceği anlamına gelir. Hatayı günlüklerde görürsünüz, dosyayı
düzeltirsiniz ve bir sonraki değişiklik uygulanır.

> Not: `validateOnStartup` etkin **değilse**, yeniden yükleme yeni
> yapılandırmayı koşulsuz olarak devreye alır. Hatalı yeniden yüklemelerin
> reddedilmesini istiyorsanız `validateOnStartup` seçeneğini etkinleştirin.

## Atomiklik {#atomicity}

`reload()`, *tüm yapılandırmayı* yeniden yükler ve birleştirir, doğrulamayı
çalıştırır ve ardından sonucu atomik olarak devreye alır. Anahtarların
yarısının güncellenip diğer yarısının güncellenmediği bir ara durum yoktur.
Değişim tamamlandıktan sonra tüm yapılandırmayı kapsayan tek bir `onChange`
olayı tetiklenir.

## İzleme mekanizması {#watch-mechanism}

İzleyici, her dosya kaynağının yolunu çözümler ve üzerinde bir Node `fs.watch`
açar; halihazırda izlenen yolları tekilleştirir (`ConfigWatcherService.watch`).
`eventType` değeri `'change'` olan `fs.watch` olaylarına tepki vererek yeniden
yükleme için `ConfigService` servisine geri çağrı yapar. Yoklama aralığı veya
geciktirme (debounce) seçeneği yoktur — değişiklik olayı doğrudan yeniden
yüklemeyi tetikler, dolayısıyla art arda gelen hızlı yazma işlemleri birden
fazla yeniden yüklemeye yol açabilir. `unwatch()`, tüm `FSWatcher` örneklerini
kapatır ve izlenen kümeyi temizler (`ConfigWatcherService.unwatch`);
`ConfigService`, bunu hem `onStop` hem de `onDestroy` sırasında çağırır.
`fs.watch` mekanizmasının güvenilir olmadığı dosya sistemlerinde (örneğin bazı
NFS bağlamalarında) bunun yerine değişiklikte yeniden başlatan bir dağıtım
stratejisi veya `remote` kaynağı tercih edin.

## Çoklu pod değerlendirmeleri {#multi-pod-considerations}

Anlık yenileme, yapılandırmayı **yalnızca dosyanın değiştirildiği pod üzerinde**
değiştirir. Çoklu pod dağıtımları için:

- Tüm pod'lara yapılandırma gönderen bir yapılandırma aracı kullanın (ör. K8s
  ConfigMap + pod yeniden başlatma veya yoklama yapan bir uzak kaynak).
- Ya da yapılandırma değişikliğinde pod'ları yeniden başlatın — bu durumda anlık
  yenileme avantajını kaybedersiniz ancak pod'lar arası tutarlılık kazanırsınız.

`remote` kaynak türü (deneysel) tüm pod'lara gönderim senaryosu için
tasarlanmıştır; merkezi bir sunucuyu yoklar.

## Kaçınılması gereken kalıplar {#anti-patterns}

- **`onChange` geri çağrısını işlemsel (transactional) gibi ele almak.**
  İşleyiciniz yarıda başarısız olursa tutarsız bir durum oluşur. İşleyicileri
  idempotent (aynı etkiyi tekrarlanabilir) yapın.
- **Her yeniden yükleme olayında bir havuzu yeniden başlatmak.** Bir dosya
  yeniden yüklemesi, ilgilendiğiniz anahtar değişmemiş olsa bile tüm
  yapılandırmayı kapsayan bir olay tetikler. Harekete geçmeden önce okuduğunuz
  değeri mevcut değerle karşılaştırın.
- **Sıcak yollarda (hot paths) yapılandırmayı okuyan değiştirilebilir singleton'lar.**
  Değeri `onInit` sırasında bir kez okuyun ve `onChange` içinde güncelleyin. Her
  çağrıda okuma yapmak, arama maliyetini sürekli ödetir.
- **Abonelikten çıkmayı unutmak.** `onChange` bir temizleyici (disposer)
  döndürür; bunu `onDestroy` içinde çağırın.

→ [Yapılandırmaya Genel Bakış](./overview.md) sayfasına dönün.
