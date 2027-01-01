---
sidebar_position: 4
id: "tr/titan/configuration/hot-reload"
slug: "/tr/docs/titan/configuration/hot-reload"
title: "Yapılandırmada Anlık Yeniden Yükleme"
description: "Yeniden başlatmadan yapılandırmayı değiştirme — ne zaman, nasıl ve dikkat edilmesi gereken tuzaklar."
locale: "tr"
canonicalId: "titan/configuration/hot-reload"
canonicalSha256: "0a1bbe0116359ef5"
---

# Yapılandırmada Anlık Yeniden Yükleme {#configuration-hot-reload}

`ConfigWatcherService`, dosya kaynaklarını değişiklikler açısından izler. Bir değişiklik algılandığında `ConfigService.reload()` metodunu tetikler; bu metot **tüm** kaynakları yeniden yükler, isteğe bağlı olarak şemaya göre yeniden doğrulama yapar ve `ConfigService.onChange()` üzerinden kayıtlı abonelere bildirim gönderir.

Bu model kasıtlı olarak sade tasarlanmıştır ve üzerine bir şey inşa etmeden önce yapısını bilmek faydalıdır:

- Abonelik mekanizması `onChange(listener)` geri çağrısıdır (callback) — `ConfigService` yeniden yüklemeleri `onChange()` dinleyicilerine bildirim yapar ve uygulama veri yolunda `ApplicationEvent.ConfigChanged` olayını **yayınlamaz** (`ApplicationEvent.ConfigChanged` yalnızca `app.configure()` / `app.setConfig()` tarafından yayınlanır).
- İzleyici, Node'un `fs.watch` API'sini kullanır; yoklama (polling) veya gecikme (debounce) seçenekleri **yoktur**.
- Bir dosya değişikliği **tüm** yapılandırmayı yeniden yükler, yeniden doğrular ve **tek** bir olay tetikler — yaprak anahtar (leaf-key) bazında fark hesaplaması yapılmaz.

Sayfanın devamında bunların her biri, [`packages/titan/src/modules/config/`](https://github.com/omnitron-dev/omni/tree/v0.4.45/packages/titan/src/modules/config) dizinindeki kaynak kod referanslarıyla ayrıntılı olarak incelenmektedir.

## Anlık yeniden yükleme ne zaman doğru araçtır {#when-hot-reload-is-the-right-tool}

Yeniden başlatma döngüsünden tasarruf sağlar. Şu durumlar için kullanışlıdır:

- **Özellik bayrakları (Feature flags).** Yeniden dağıtım yapmadan bir özelliği açıp kapatın.
- **Hız sınırı eşikleri.** Bir olay sırasında sınırları sıkılaştırın veya gevşetin.
- **Günlük (log) seviyeleri.** Canlı ortamdaki bir sorunu araştırmak için seviyeyi `debug` düzeyine çıkarın.
- **Önbellek TTL süreleri.** Önbelleği geçersiz kılmadan süreleri ayarlayın.

Şu durumlar için ise **yanlış** araçtır:

- **Veritabanı bağlantı dizeleri.** Çalışan bir bağlantı havuzu, devam eden çağrıları düşürmeden değiştirilemez.
- **Servis kimlikleri.** `users@1.0.0` adını çalışma sırasında değiştirmek, bağlı durumdaki her istemciyi çalışmaz hâle getirir.
- **Şema değişiklikleri.** Çatı (framework), şemanın açılış ile kapanış arasında sabit kalmasını bekler.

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

İzlemeyi devre dışı bırakmak için bu seçeneği belirtmeyin (veya `false` olarak ayarlayın). `onInit` aşamasında `ConfigService`, yalnızca hem `watchForChanges` doğruluk (truthy) değerine sahipse hem de bir izleyici servisi mevcutsa izleyiciyi bağlar; izleyicinin değişiklik işleyicisi `reload()` metodunu çağırır (izleyici bağlantısı `ConfigService.onInit` ve `ConfigService.handleConfigChange` içindedir). Yalnızca `file` kaynakları izlenir — `ConfigWatcherService`, kaynak listesini `type === 'file'` olarak filtreler ve diğerlerini yoksayar (`ConfigWatcherService.watch`).

## Değişikliklere abone olma {#subscribing-to-changes}

`ConfigService.onChange()` ile bir dinleyici kaydedin. Bu metot dinleyiciyi dahili bir `Set` yapısına ekler ve onu kaldıran bir abonelikten çıkma (unsubscribe) işlevi döndürür (`ConfigService.onChange`) — bellek sızıntılarını önlemek için bu işlevi `onDestroy` içinde çağırın. `ConfigService`, `ApplicationEvent.ConfigChanged` olayını yayınlamadığından dosya yeniden yüklemeleri ve `config.set()` güncellemeleri için abonelik yolu `onChange()` metodudur.

```typescript
import { Inject } from '@omnitron-dev/titan';
import { CONFIG_SERVICE_TOKEN, type ConfigService } from '@omnitron-dev/titan/module/config';

@Service('cache@1.0.0')
class CacheService implements OnInit, OnDestroy {
  private unsubscribe?: () => void;

  // ConfigModule registers ConfigService under CONFIG_SERVICE_TOKEN (not by class token)
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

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

## Yayınlanan olaylar {#what-gets-emitted}

Bir dosya değişikliği tam bir `reload()` tetikler; bu da `path: ''`, `source: 'reload'` ve önceki/yeni yapılandırma nesnesinin tamamını tutan `oldValue` / `newValue` alanlarıyla **tek** bir olay yayınlar — yaprak anahtar başına fark alıp ayrı olay yayınlamaz (`ConfigService.reload` içinde). Programatik `config.set(path, value)` çağrısı ise diğer olay yayınlama yoludur: ilgili `path` için `source: 'runtime'` ile hedefli bir olay tetikler ve o yoldaki eski ile yeni değeri taşır (`ConfigService.set`).

Bu nedenle bir `onChange` işleyicisi içinde, dosya yeniden yüklemesinden anahtar bazlı bir veri yükü (payload) beklemek yerine `event.source` (veya `event.path === ''`) değerine göre dallanın ve ilgilendiğiniz belirli anahtarları `ConfigService` üzerinden yeniden okuyun.

## Yeniden yüklemede doğrulama {#validation-on-reload}

`reload()`, yalnızca `validateOnStartup` ayarlanmışsa ve bir şema mevcutsa yeniden doğrulama yapar (`ConfigService` içindeki `validateOnStartup`). Bu durumda doğrulamadan geçemeyen bir yeniden yükleme **reddedilir** — `reload()` önceki yapılandırmayı geri yükler ve hata fırlatır; böylece çalışan uygulama bilinen son geçerli değerlerini korur (`ConfigService.reload` içindeki doğrulama dalı). Yeniden yükleme, izleyicinin değişiklik işleyicisinden (`handleConfigChange`) tetiklenir; bu işleyici `reload()` çağrısını bir `try/catch` bloğu içinde `await` ile bekler ve hatayı yukarı iletmek yerine günlüğe kaydeder (`ConfigService.handleConfigChange`).

Bu durum, yapılandırma dosyasındaki bir yazım hatasının çalışan uygulamayı çökertmeyeceği anlamına gelir. Hatayı günlüklerde görür, dosyayı düzeltirsiniz ve bir sonraki değişiklik uygulanır.

> Not: `validateOnStartup` etkin **değilse**, yeniden yükleme yeni yapılandırmayı koşulsuz olarak devreye alır. Hatalı yeniden yüklemelerin reddedilmesini istiyorsanız `validateOnStartup` seçeneğini etkinleştirin.

## Atomiklik {#atomicity}

`reload()`, *tüm yapılandırmayı* yeniden yükleyip birleştirir, doğrulamayı çalıştırır ve ardından sonucu atomik olarak değiştirir. Anahtarların yarısının güncellenip diğer yarısının güncellenmediği bir ara durum oluşmaz. Değişimin ardından tüm yapılandırmayı kapsayan tek bir `onChange` olayı tetiklenir.

## İzleme mekanizması {#watch-mechanism}

İzleyici her dosya kaynağının yolunu çözer, zaten izlenen yolları tekilleştirerek üzerinde bir Node `fs.watch` başlatır (`ConfigWatcherService.watch`). `eventType` değeri `'change'` olan `fs.watch` olaylarına tepki verir ve yeniden yükleme için `ConfigService` içine geri çağrı yapar. Yoklama aralığı (polling-interval) veya gecikme (debounce) seçenekleri yoktur — değişiklik olayı doğrudan yeniden yüklemeyi tetikler, bu nedenle art arda hızlı yazma işlemleri birden fazla yeniden yüklemeye yol açabilir. `unwatch()` tüm `FSWatcher` örneklerini kapatır ve izlenen kümeyi temizler (`ConfigWatcherService.unwatch`); `ConfigService` bu metodu hem `onStop` hem de `onDestroy` sırasında çağırır. `fs.watch` işlevinin güvenilir olmadığı dosya sistemlerinde (bazı NFS bağlamaları gibi), bunun yerine değişiklikte yeniden başlatan bir dağıtım modeli veya `remote` kaynağı tercih edin.

## Çoklu pod senaryoları {#multi-pod-considerations}

Anlık yeniden yükleme, yapılandırmayı **yalnızca dosyanın değiştirildiği pod üzerinde** günceller. Çoklu pod dağıtımları için:

- Tüm pod'lara yapılandırma iten bir araç kullanın (ör. K8s ConfigMap + pod yeniden başlatma) ya da bir `remote` kaynağını zamanlanmış veya webhook ile tetiklenen açık bir `config.reload()` çağrısıyla eşleştirin.
- Ya da yapılandırma değişikliğinde pod'ları yeniden başlatın — anlık yeniden yükleme avantajından vazgeçersiniz ancak pod'lar arası tutarlılık kazanırsınız.

`remote` kaynak türünün her `load()` / `reload()` çağrısında bir kez veri çektiğini unutmayın (otomatik yoklama **yapmaz** ve `ConfigWatcherService`, `file` dışındaki kaynakları yoksayar).

## Kaçınılması gereken yaklaşımlar {#anti-patterns}

- **`onChange` geri çağrısını işlemsel (transactional) gibi ele almak.** İşleyiciniz yarıda hata verirse tutarsız bir durum oluşur. İşleyicileri idempotent (tekrarlanabilir) olacak şekilde tasarlayın.
- **Her yeniden yükleme olayında bir havuzu yeniden başlatmak.** Bir dosya yeniden yüklemesi, ilgilendiğiniz anahtar değişmemiş olsa bile tüm yapılandırmayı kapsayan bir olay tetikler. İşlem yapmadan önce okuduğunuz değeri mevcut değerle karşılaştırın.
- **Sıcak yollarda (hot paths) yapılandırma okuyan değiştirilebilir singleton'lar.** Yapılandırmayı `onInit` aşamasında bir kez okuyun ve `onChange` içinde güncelleyin. Her çağrıda okumak, sürekli arama maliyetine katlanmanıza neden olur.
- **Abonelikten çıkmayı unutmak.** `onChange` bir temizleyici işlev (disposer) döndürür; bunu `onDestroy` içinde çağırın.

→ [Yapılandırmaya Genel Bakış](./overview.md) sayfasına dönün.
