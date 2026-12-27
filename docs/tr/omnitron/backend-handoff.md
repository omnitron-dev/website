---
id: "tr/omnitron/backend-handoff"
slug: "/tr/docs/omnitron/backend-handoff"
title: "Backend değiştirme"
description: "Yerleşik bir sahip uygulama süreçlerini korurken bir kontrol düzlemini değiştirin."
locale: "tr"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "729a057e8c859993"
---

# Backend değiştirme {#backend-replacement}

Yerleşik yürütme, backend'i uygulamalara sahip olan süreçten ayırır. `omnitron backend upgrade`, yerleşik sahip uygulama PID'lerini, havuzları, yerel topoloji yönlendirmelerini, izleyicileri ve disk log yakalamasını korurken backend'i değiştirir. CLI ve Console istekleri değişim sırasında duraklatılır ve sonrasında yeniden bağlanır; bu kesintisiz bir kontrol düzlemi erişilebilirliği değildir.

Yerleşik yürütme POSIX üzerinde isteğe bağlı olarak etkinleştirilir. Yönetilmeyen çalışmayı ve yürütme sahibi ile backend koruyucusu için ayrı işletim sistemi servislerini destekler. Eski tek servisli düzen reddedilir: bir alt süreci ayırmak bağımsız servis sahipliği oluşturmaz. Sahibin veya Node çalışma zamanının değiştirilmesi hâlâ bir uygulama bakım penceresi gerektirir.

Sahip, koruyucu, düğüm topolojisi ve Console terminolojisine görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## Güncelleme mekanizmasını seçin {#choose-the-update-mechanism}

| Amaç | Giriş noktası | Sınır |
| --- | --- | --- |
| Yerel denetimi, Console'u ve kayıtlı yığınları güncellemek | `runtime update prepare` / `apply` | Eksiksiz yerel planı inceler ve listelenen uygulamalarını yeniden başlatabilir; bkz. [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates). |
| Yerel yerleşik backend'i değiştirmek | Yerel denetleyicisi üzerinden `backend upgrade <sealed-dist>` | Sahibi ve uygulama süreçlerini korur. Filo, kendisini başlatan denetleyiciyi güncelleyemez. |
| Uzak yönetilen backend'leri değiştirmek | `fleet rollout` veya Console **Nodes → Managed backend updates** | Mühürlü derlemeler ve CLI ile Console genelinde tek bir paylaşılan, kalıcı makbuz kullanır. |
| Daha eski bir bağımsız koruyucuyu önyüklemek | Yerel `backend guardian prepare` ve incelenmiş `apply` | `kernelHandoff@1` kullanılmadan önce ayrı, nitelikli bir pencere. Seçili backend'i ve sahibi korur. |
| Bağlı bir ana bilgisayarın çalışma alanı paketini değiştirmek | `fleet upgrade` veya Console **Advanced · workspace source bundle upgrades** | Eski ana bilgisayar/uygulama sözleşmesini kullanır ve uygulamaları yeniden başlatabilir. Bağımsız olarak denetlenen ana bilgisayarlar yönetilen backend yolunu gerektirir. |

Bağlı bir arka plan servisinden bağımsız bir sahibe ilk geçiş hâlâ bir uygulama bakım penceresi gerektirir. Ne bir filo planı ne de bir koruyucu güncellemesi uygulama sahipliğini yeni bir sahip sürecine aktarır.

Yerel bir çalışma zamanı güncellemesinde, `prepare` tarafından kaydedilen her uygulamanın sağlık durumu `apply` ve nihai kabul boyunca kabul alt sınırı olarak kalır. Yeniden kontrolde daha kötü bir sağlık durumu saptanması, kabul veya süreç değişikliklerinden önce güncellemeyi reddeder ve incelenen planı bozulmadan bırakır. Tek başına daha iyi bir sağlık durumu inceleme özetini değiştirmez. Nesil, yapılandırma, çalışma zamanı rolü ve altyapı kontrolleri yine de geçerlidir; bir çalışan (worker) rotasyonu incelenen nesli veya envanteri yine geçersiz kılabilir.

Nihai kabul tüm rolleri, uygulama hazırlığını, kaynak izlemelerini, korunan başlatmaları, Console'u ve yerel altyapıyı tek bir gözlem son süresi altında kapsar. Geçici başlangıç hazırlığı, çakışan sahiplikten ve bilinmeyen bir sonuçtan farklıdır. Zaman aşımına uğrayan veya kaybolan bir gözlem, onaylanmamış makbuzu korur; tamamen gözlemlenmiş hizmet veren bir adayı başka bir yeniden başlatma olmadan kabul etmek için `runtime update reconcile <digest>` kullanın. Kurtarma kararı ve komutları için bkz. [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates).

Yerel servis kurulumu, backend RPC hazır olmadan önce döner. İncelenen başlangıç gözlemi sırasında JSON `status`, `DAEMON_UNAVAILABLE` ve yapılandırılmış bir yokluk durumu (`stopped`, `stale`, `silent` veya `unknown`) raporlar. İlk üçü paylaşılan son süre içinde beklemede kalır; bilinmeyen aktarım hataları ve çakışan kimlikler kabulü durdurur. Eksik RPC hiçbir zaman başarı veya başka bir sahip başlatma izni olarak değerlendirilmez.

Mevcut `main` dalında soğuk başlangıç, açık CLI komutlarıyla aynı yaşam döngüsü servisi üzerinden Console oluşturma sorumluluğuna sahiptir. İncelenen plan, geçici kurtarma backend'inin başka bir sürüme sahip olduğu durumlar da dahil olmak üzere, güncelleme için hedef Console'u ve geri yükleme için önceki Console'un tam sürümünü seçer. Önceden devre dışı bırakılmış bir Console devre dışı kalmaya devam eder. Çalışma zamanı güncellemesi, rekabet eden bir `webapp start` başlatmak yerine bu sonucu gözlemler. Sıcak backend devirleri hizmet veren Console'u korur. Kurtarma işlemi farklı bir sürümden Console varlıklarına ihtiyaç duyduğunda, soğuk başlatıcının `coldConsoleProtocol: 1` bildirmesi gerekir. Kurtarma, adayı durdurmadan önce bu yeteneği ve korunan Console yapıtını doğrular; daha eski ve desteklenmeyen bir başlatıcı, makbuzu ve süreçleri inceleme için erişilebilir bırakır.

Kurtarma, backend hiç hazır hale gelmediğinde de çalışmalıdır. `xec update local-stage`, mühürlü bir onarım CLI'ını seçmeden veya hizmet veren bir backend gerektirmeden derler ve kurar. Bu CLI, kendi çalışma zamanını etkinleştirmeden daha eski bir tam makbuzu kurtarabilir. macOS üzerinde dar kapsamlı bir kurtarma yolu; boş, boşta ve sahiplenilmemiş bir aday sahibi, koruyucusunu, seçili yapıtı ve yerel süreç kanıtlarını bağımsız olarak doğrular. Servislerini durdurmadan önce emekliye ayrılan bu sahibi kaydeder, ardından özgün planın geri yüklemesini kullanır. Yaşayan bir backend, uygulama, çalışan (worker), bekleyen işlem veya bilinmeyen süreç kimliği bu yolu reddeder. Makbuz hiçbir zaman elle düzenlenmez ve normal hizmet veren backend kurtarma kontrolleri geçerliliğini korur.

Yerel güncelleme yedekleme kabulü, backend değişimi ve geri yükleme boyunca kalıcı yerel makbuzu izler. Zamanlamalar, ayrı bir bırakma bildirimi olmaksızın, terminal bir makbuz kalıcı hale getirildikten sonra devam eder. Bilinmeyen yedekleme işlemleri kaynak taleplerini korur; tamamlanmış bir çalışma zamanı güncellemesi bunları çözmez.

Çalıştırılan güncelleme aracının bu sözleşmeyi uyguladığını doğrulayın ve bağımsız olarak gözlemlenen çalışma zamanı rollerini inceleyin; bir yapıtı yalnızca hazırlamak veya kurmak onu etkinleştirmez.

## Sahip uyumluluğu {#owner-compatibility}

Uyumlu bir RPC zarfı, uyumlu yaşam döngüsü davranışı anlamına gelmez. Mühürlü bir backend gerektirdiği sahip sözleşmelerini bildirir; sahip ise uyguladığı sözleşmeleri duyurur. Mevcut `stackControl@1` sözleşmesi kalıcı yığın niyetini, kabul bariyerlerini ve onaylanmış süreç sonlandırmayı içerir. Yığın durdurma ve başlatma kabulü, eski iç içe geçmiş adlara sahip korunan uygulamalar da dahil olmak üzere aynı eksiksiz yığın önekini kapsar. İzleme ve kurtarma, üst yığını bariyer altındayken böyle bir uygulamayı yeniden başlatamaz.

İsteğe bağlı `executionScopes@1` sahip sözleşmesi, `{ project, stack, application? }` için bu kalıcı mekanizmayı yeniden kullanır. Özel Netron işlemleri olan `inspectExecution`, `stopExecution` ve `enableExecution`, bir uygulama durdurmasını başlatma nesline ve üst yığın revizyonuna bağlar. Bir alt bariyer sahip yeniden başlatmasından sağ çıkar; üst öğeyi etkinleştirmek onu temizleyemez. Alt öğeyi sürdürmek için gözlemlenen niyet revizyonu gerekir. Kurulu yığın kurtarması, herhangi bir süreç başlatmadan önce ayrı olarak bariyerlenmiş bir alt öğeyi reddeder. Daha eski sahipler, RPC veya kurtarma durumu değişikliklerinden önce reddedilir.

Bu sözleşme bir sahip ilkelidir. Genel adlandırılmış `stop` işlemi, bu kalıcı alt bariyeri işlemeden mevcut yürütmeyi kontrol etmeye devam eder; önyükleme kurtarmasından sonra dışlama sözü vermek için kullanılmamalıdır. Ayrıca tek bir uygulamayı çalışma ağacı ile bir sürüm arasında geçirmek için Console veya CLI seçicisi yoktur. Bunu etkinleştirmek, backend güncellemesinden bağımsız olarak bir sahip geçişi gerektirir. Sahibi eski sürüme düşürmeden önce alt bariyerleri açıkça uzlaştırın: eski bir sahip bunları anlamaz.

İsteğe bağlı `stoppedStackReconciliation@1` sözleşmesi, kaynağı ister seçili bir sürüm ister kayıtlı geliştirme yapılandırması olsun, açık bir yerel yığın başlatmasının durdurulmuş bir yığının eksiksiz uygulama grafiğini uzlaştırmasına olanak tanır. Sahip, mevcut üst revizyonu, korunan her nesli ve canlı süreç tanıtıcılarının yokluğunu doğrular. Eski kaynak izlemelerini iptal eder ve yalnızca seçili grafikte bulunmayan kayıtları emekliye ayırır. Loglar, sürüm arşivleri, altyapı ve diğer yığınlar bozulmadan kalır. Durdurma ve uzlaştırma tek bir devam eden yürütme sınırını paylaşır; paralel bir başlatma yığını yeniden açamaz.

Denetleyici, mevcut SQLite sürüm seçimini kalıcı durdurma bariyerinin arkasında işler. Başarısız bir yazma, kaybolan bir yanıt veya izleyici hatası, yığını inceleme ve açık yeniden deneme ya da geri alma için bariyer altında bırakır. Otomatik önyükleme/sürdürme korunan kayıtları hiçbir zaman emekliye ayırmaz. Bu sözleşme backend devri için isteğe bağlıdır; daha eski sahipler değişmemiş yığın üyeliğini desteklemeye devam eder ve denetleyici seçimi değiştirmeden önce bir grafik değişikliğini reddeder. Sahibin kendisini güncellemek hâlâ bir uygulama bakım penceresi gerektirir. Bkz. [yerel bir yığının uygulamalarını değiştirme](./releases.md#changing-a-local-stacks-applications).

Etkinleştirmeyi planlamadan önce **adayın CLI'ını** `backend upgrade <sealed-dist> --check` ile çalıştırın. Bir koruyucuya devretmeden veya backend'i boşaltmadan önce seçili örneğin sahip kimliğini ve sözleşmelerini doğrular. Kontrol bir devir hazırlanmadan önce yeniden çalışır ve aday, kontrolü devralmadan önce sahibini bağımsız olarak doğrular. Yetenek bildirimi olmayan daha eski bir sahip yeni bir gereksinimi karşılayamaz. Sürüm uyuşmazlığı da reddedilir; daha büyük bir sürüm numarasının geriye dönük uyumlu olduğu varsayılmaz.

`backend status --json`, `execution.ownerCapabilities` alanını sunar. Eksik bir alan backend'in bu sözleşmeleri raporlamadığı anlamına gelir; boş bir nesne ise sahibinin hiçbir sözleşme duyurmadığı anlamına gelir. `handoffSupported: true` aktarım mekanizmasını tanımlar, gelecekteki her backend ile uyumluluğu değil. Gerekli bir sözleşme yoksa mevcut backend'i çalışır durumda tutun ve uygulama envanteri, hazırlık bütçeleri ve geri alma ile kontrollü bir sahip geçişi hazırlayın. Etkin dosyaları değiştirerek veya duyurulan bir yeteneği değiştirerek reddi hiçbir zaman aşmaya çalışmayın.

Aday ön kontrolünün 30 saniyelik bir son süresi vardır. Hatalar; çalışma zamanı karması, alt PID, geçen süre, son bildirilen yükleme aşaması, çıkış durumu ve sınırlandırılmış stderr ile yapılandırılmış bir `BACKEND_PREFLIGHT_*` kodu korur. CLI JSON, Netron üzerinden taşınan aynı hata ayrıntılarını saklar. Bir yükleme ilerleme mesajı yalnızca tanılama amaçlıdır: kabul için hâlâ başarılı bir protokol yanıtı gerekir. `not-reported` aşamasıyla gerçekleşen bir zaman aşımı, geçerli bir ilerleme alınmadığı anlamına gelir; belirli bir nedeni kanıtlamaz veya adayı etkinleştirmeyi haklı çıkarmaz.

Sıcak bir güncelleme, hizmet veren backend ve koruyucusu üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `--check --json`, denetleyici kimliğini, etkin yapılandırma özetini ve kesin yedekleme denemelerini içeren salt okunur bir kabul döndürür. Kurtarma `pending` durumundayken sahip olunan bilinen bir yedeği inceleyebilir; hazır sertifikası yayınlamaz, işi iptal etmez veya emekliye ayırmayı yetkilendirmez. Bilinmeyen sonuçlar, geri yüklemeler ve yabancı işlemler incelemeyi engellemeye devam eder.

Tek başına bir `backend upgrade` anlık bir işlemdir: o çağrıda yeni bir kabul alır. Ayrı bir `--check` bir incelemedir, kaydedilmiş bir onay değildir. Filo ve local-sync planları, incelenmiş kabullerini çağrılar arasında korur.

Kabulün uygulanması, yedekleme işlemi günlüğünün compare-and-set revizyon kontrollerini kullanır. Tamamlanmış bir incelenen deneme yeniden oynatılmadan gözlemlenir. Yeni bir deneme veya değişmiş bir etkin revizyon yeni bir plan gerektirir. Boşaltma sonrasında denetleyici kontrol noktasını dondurur ve kayıt defterini, etkin tanımları, çözümlenmiş altyapı bildirimlerini ve yerel kimlikleri, yürütme ortamını, sahip iznini ve uygulama envanterini inceleme ile karşılaştırır.
Aday, emekliye ayırmadan önce yerel altyapıyı tam olarak bu dondurulmuş kontrol noktasına göre doğrular. Kaybolan bir hazırlık onayı yeniden denenmez: devam etmeden önce özgün bileti ve kontrol noktasını inceleyin.

## İlk geçiş {#first-transition}

Bir güncelleme planlamadan önce `omnitron backend status --json` komutunu çalıştırın. `mode: coupled`, backend'in kendi worker'larının doğrudan sahibi olduğu anlamına gelir. Bu canlı fork'lar ve thread'ler, yaşam döngüleri değiştirilmeden başka bir üst sürece aktarılamaz. **İlk geçiş, kontrollü bir uygulama yeniden başlatması gerektirir.** Yükseltme komutu, herhangi bir boşaltma (draining) veya durdurma işlemi yapmadan önce eski (legacy) bir daemon'ı reddeder.

Onaylanmış bir bakım penceresi sırasında mevcut yapılandırmayı, proje kayıtlarını, çalışan envanteri ve önceki derlemeyi koruyun. Aşağıdakileri mevcut daemon yapılandırmasıyla birleştirin; kimlik doğrulama veya erişim ayarlarını değiştirmeyin:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Dizin daemon kullanıcısına ait olmalı, `0700` izin moduna sahip olmalı ve Unix soket yolları için yeterince kısa olmalıdır (oluşturulan en uzun soket 100 bayt sınırına sığmalıdır). Kontrol noktaları (checkpoints) ve soketler `0600` kullanır. Yapılandırma serileştirilebilir olmalıdır; çalıştırılabilir kancalar (hooks) uygulama önyükleme (bootstrap) modüllerinde yer alır.

Mühürlenmiş (sealed) bir backend yapıtından (artifact) başlayın ve uygulama sağlığını, hazırlık durumunu, alt PID'leri, havuz (pool) üyeliğini ve kayıtlı çalışma zamanı bütünlüğünü doğrulayın. Uygulama önyükleme worker'ları, kendi uygulamalarının kurulu Omnitron adaptörünü ve Titan örneğini kullanarak bağımlılık enjeksiyonu (DI) kimliğini backend'in bağımlılık ağacından bağımsız biçimde korur. Uyumsuz veya eksik bir adaptör açık bir hatayla reddedilir.

## Derleme ve mühürleme {#build-and-seal}

Derleme ve test işlemlerini ayrı bir çalışma kopyasında (checkout) veya hazırlık (staging) dizininde gerçekleştirin. Çalışan bir uygulamanın altındaki bağımlılıkları asla yeniden derlemeyin. Kaynak ağacı temiz olmalı ve backend geçerli bir `BUILD.json` dosyası içermelidir.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Dondurucu (freezer), kurulu çalışma zamanı bağımlılık kapanımını (dependency closure) ve mevcut Node çalıştırılabilir dosyasını örnek hesabına ait yeni bir dizin ağacına kopyalar, yapıt içindeki paket bağlantılarını yeniden yazar ve dosya özetlerini (hash) `RUNTIME.json` içine kaydeder. Kurulum betikleri, paket yükseltmeleri veya ağ işlemleri gerçekleştirmez. İsteğe bağlı `package=compiled-package-directory` argümanları, açıkça derlenmiş çalışma alanı paketlerini seçer; sürümleri kurulu bağımlılık grafiğiyle eşleşmelidir. Geri alma (rollback) için mevcut mühürlenmiş yapıtı saklayın. Paket Console içeriyorsa, eksiksiz çıktısının `webapp/dist/index.html` konumunda bulunması gerekir; kısmi bir `webapp` dizini reddedilir. Headless paketlerde bu dizin bulunmaz. Kurulu bir yapıtı sonradan değiştirmek yerine ön ucu (frontend) mühürlemeden önce dahil edin.

Bu sürümü başlatırken yapıtın kendi Node çalıştırılabilir dosyasını ve CLI'ını kullanın:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Kalıcı kurulum ve soğuk başlatma {#permanent-installation-and-cold-start}

`backend upgrade`, backend'i boşaltmadan önce hem aday hem de geri alma (rollback) sürümlerini örneğin kalıcı deposuna kurar. Her dizin `$OMNITRON_HOME/runtime/releases/` altında tam SHA-256 değeriyle adreslenir. Kopyalama işlemi çalışan bir sürümü asla taşımaz veya üzerine yazmaz. Kopyalanan Node çalıştırılabilir dosyası, backend ve bağımlılık kapanımı yayınlama ve çalıştırma öncesinde yeniden doğrulanır; farklı içeriğe sahip mevcut bir dizin reddedilir.

Başlatma seçicisi (startup selector), tam SQLite dayanıklılığına sahip mevcut daemon durum deposu kullanılarak `runtime/state.db` içinde işlemsel (transactional) olarak saklanır. Geçerli sürümü, önceki sürümü, seçici revizyonunu ve ayrı olarak sabitlenmiş bir başlatıcı (launcher) sürümünü kaydeder. Özel (exclusive) bir kurulum kiralaması (lease) eşzamanlı yükselticileri veya seçicileri engeller; sonlanmış bir kurucunun kiralaması kurtarılabilir. Soğuk başlatma, daemon başlatılana kadar bu kiralamayı paylaşarak sürüm seçimi/PID dosyası yarış durumunu (race condition) ortadan kaldırır.

İlk başarılı yükseltmeden sonra kararlı giriş noktasını kullanın:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Farklı bir `OMNITRON_HOME` için başlatıcı o örneğin `runtime/bin` dizininde yer alır ve örnek yolunu korur. Seçilen sürümü izler ve o sürümün kendi Node çalıştırılabilir dosyasını kullanır. Normal arka plan (detached) ve ön plan (foreground) başlatma yolları da seçiciye uyar. Eksik, değiştirilmiş veya uyumsuz bir seçili yapıt hata olarak değerlendirilir; hiçbir zaman örtük olarak bir kaynak çalışma kopyasına geri dönüş yapılmaz.

Ön plan başlatması, daemon sürecini çalışır durumda tutarken başlatma tamamlandıktan sonra kurulum kiralamasını serbest bırakır. Seçilen çalışma zamanına yönlendirme yapan bir başlatıcı, o sürecin bitmesini bekler ve çıkış durumunu korur. Yerel CLI doğrulaması; RPC kapatma ve halihazırda çalışan bir daemon'a karşı yinelenen çağrılar da dahil olmak üzere arka plan başlatmasını, kurulu ön plan başlatmasını ve başka bir çalışma zamanından yönlendirmeyi kapsar.

Backend ve yürütme sahibi (execution owner) durdurulmuşken bir kurulum hazırlamak için:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` yalnızca kopyalar ve doğrular. `select`, çalışan bir backend veya sahibi, tamamlanmamış bir etkinleştirmeyi ve uyumsuz bir geçiş (migration) adımını reddeder. Çalışan yerleşik bir kurulum için `upgrade` kullanın. Bir sürüm seçmek eski bir devir (handoff) kontrol noktasını yeniden oynatmaz: normal bir soğuk başlatma mevcut proje kayıt defterini ve yapılandırmasını okur. Mevcut uygulamalara sahip canlı bir sahip, başlatma uzlaştırması yerine yine de doğrulanmış kurtarma gerektirir.

Etkinleştirme niyeti emekliye ayırma (retirement) öncesinde kalıcı olarak kaydedilir; seçici yalnızca genel hazırlık ve uygulama kimliği kontrollerinden sonra kalıcı hale getirilir (commit). Koordinatör sonlanırsa veya yayınlama başarısız olursa, tamamlanmamış etkinleştirme soğuk başlatmayı engeller. `backend recover`, ikinci bir denetleyici başlatmadan halihazırda hazır olan bir halefi doğrulayıp onaylayabilir; aksi takdirde backend'in mevcut olmadığını ve sahip envanterinin değişmediğini kanıtladıktan sonra doğrulanmış geri alma sürümünü geri yükler. Bu durum sırasında yönetimsel tanılama ve kurtarma işlemleri kararlı başlatıcı üzerinden erişilebilir kalır. Başarılı bir etkinleştirmeden sonra, kanıtlanmış yönetim sürümü kurtarma önyükleyicisi (recovery bootstrap) haline gelir; başarısız bir aday onun yerini alamaz. Daha sonraki bir eski (legacy) geri alma işlemi, bu yetkin yönetim sürümünü korur.

`execution/active-backend.json` bir tanılama makbuzu olarak kalır. Başlatma seçicisi kurulum veritabanıdır. Otomatik sürüm silme yoktur: seçili, geri alma ve başlatıcı sürümlerini ve bir sahip veya uygulama tarafından hala kullanılan tüm yapıtları saklayın. Özellikle, kalıcı bir backend kurmak halihazırda çalışan bir sahibi orijinal yapıtından başka bir konuma taşımaz.

## Backend'i değiştirme {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check`, istekleri boşaltmadan hem aday hem de geri alma yapıtlarını doğrular. Etkinleştirme, emekliye ayırma öncesinde doğrulamayı yineler. Değiştirilmiş veritabanı geçiş (migration) dosyaları varsayılan olarak reddedilir. Uyumlu bir ana şema genişletmesi, aşağıda açıklanan ayrı ve kesin bir plan gerektirir. Bir değiştirme işlemi ayrıca genel girişi (public ingress) açmadan önce Omnitron’un paylaşılan Kysera çalıştırıcısı aracılığıyla mevcut geçiş günlüğünü (migration journal) inceler. Bekleyen, değiştirilmiş veya onaylanmamış bilinmeyen geçişler hazırlık durumunu reddeder; bu kontrol asla geçmiş kaydı oluşturmaz veya geçiş uygulamaz. Sağlama toplamı (checksum) olmayan eski kayıtlar `omnitron migrate verify --daemon` tarafından açıkça doğrulanmamış olarak kalır. Bir geçişi ayrı olarak uygulamak, yapıt uyumluluk kontrolünü atlamaz.

Değiştirme işlemi şu sınırlar üzerinden ilerler:

1. Etkin SSH oturumlarını, dosya aktarımlarını, boru hatlarını (pipelines) ve sürüm derlemelerini reddedin. Kabul edilmiş RPC çağrılarını, özellik işlemlerini, Netron görevlerini ve altyapı uzlaştırmasını yanıtları tamamlanana kadar boşaltın (drain).
2. Aday/geri alma yapıtlarını doğrulayın ve kurun; yerel konteyner kimliğini ve belirtimlerini (specifications) doğrulayın. Proje sahipliğini, yeniden deneme geri çekilme (backoff) süresini, izleme yapılandırmasını ve uygulama kimliklerini özel bir kontrol noktasına (checkpoint) kaydedin.
3. Metrik yoklamasını ve uyarı (alert) değerlendirmesini duraklatın. İstenmiş tüm alt örneklerin toplanmasını tamamlayın ve kabul edilen yığını kalıcı hale getirin. Halihazırda işlenmekte olan uyarı işlerinin sonuçlanmasını bekleyin. Bu adımlar başarılı olduğunda, ilk değişikliğe izin vermeden önce yeni denetleyici iznini (grant) kaydedin. Sahip, yazma ve onay işlemlerinde epoch değerini kontrol eder.
4. Yalnızca backend servislerini emekliye ayırın. Sahip, uygulamaları çalıştırmaya ve günlükleri (log) yakalamaya devam eder.
5. Adayı başlatın ve mevcut altyapıyı devralın. Aday hazır olduğunda genel RPC'yi açın ve metrik yoklamasını sürdürün.
6. Genel hazırlık durumunu, sahip kimliğini, epoch değerini, uygulama PID'lerini, başlangıç zamanlarını ve yeniden başlatma sayılarını doğrulayın. Emekliye ayırmayı yalnızca bundan sonra tamamlayın.

**Devir işlemi emekliye ayırma öncesinde zaman aşımına uğrarsa.** Hizmet veren backend yoklamayı sürdürür.
Tamamlanmamış bir etkinleştirme için `omnitron --json backend installation` komutunu,
sahip ve uygulama nesilleri için `omnitron --json status` komutunu kontrol edin.
`omnitron --json metrics`, bu süreçte işlenen son yazma işlemini, kuyruktaki örnekleri ve
düşürülen sayıyı gösterir.

`0f4b697b` veya sonraki bir işlemden derlenen hizmet veren bir backend, 30 saniyelik süre sınırında
neyi beklediğini bildirir. Örneğin, `child metric sampling` bekleyen bir çekme işlemini,
`metric storage flush` kalıcı yazma işlemini ve
`writing the firing delivery receipt` bir uyarı gönderildikten sonraki veritabanı yazma işlemini tanımlar.
`pendingSamples` ve `writing`, o andaki metrik kuyruğunu gösterir.
Bir bildirim hala iletilirken metrik kalıcılaştırma işlemi tamamlanabilir.
Eski derlemeler tüm bu beklemeler için tek bir metrik zaman aşımı bildiriyordu.

Bir havuz, normal geri dönüşüm (recycling) politikası kapsamında devir işleminden sonra bir worker'ı değiştirebilir. İlk olarak aktarım sırasında yakalanan envanteri karşılaştırın. Daha sonraki bir PID değişikliği için, sahip günlüğündeki worker kimliğini geri dönüşüm nedeni (örneğin `max_lifetime`) ve çıkış koduyla eşleştirin.

Başarısız olan bir aday durdurulur ve önceki yapıt yeni bir epoch altında başlatılır. Geri alma işlemi eski bir izni (grant) yeniden kullanmaz. Kimliğin veya envanterin korunduğunun kanıtlanamaması, hangi süreçlerin sonlandırılacağını veya yeniden başlatılacağını tahmin etmek yerine otomatik kurtarmayı durdurur.

Bir konteyner oluşturmadan önce başarısız olan bir servis, yerel Docker incelemesi konteynerin mevcut olmadığını doğruladığında başarısız durumunu aktarabilir. Kontrol noktası bu yokluğu istenen servisten ve hatasından ayrı olarak bağlar; aday bunu tekrar doğrular ve başarısızlık durumunu korur. Erişilemeyen bir Docker daemon'ı yokluk kanıtı değildir. Daha önce gözlemlenmiş ancak artık eksik olan bir konteyner, değişmiş konteyner kimliği/belirtimi veya bu kanıtı içermeyen eski bir kontrol noktası hala aktarımı reddeder. Devir işlemi altyapıyı onarmaz veya başarısız bir servisi sağlıklı hale getirmez.

### Daha önceki bir bağlama (mount) makbuzunu doğrulama {#historical-mounts}

Bazı eski backend'ler bağlamaları (mounts) Docker tarafından döndürülen sırayla kaydetmişti.
Devir sırasında aday, tutulan her konteyneri bir kez kontrol eder. Kanonik
karşılaştırma farklılık gösterirse, aday eksiksiz olan önceki makbuzu
orijinal sıralarındaki aynı gözlemlerle karşılaştırabilir.
Servisler arasında karşılaştırma biçimlerini karıştıramaz veya alternatif sıralamalar deneyemez.

Bir eşleşmeden sonra izleyici (monitor) kanonik karşılaştırmalar kullanır. Kurtarma için orijinal
onayı saklar ve dönüşte kaynakları tekrar kontrol eder. Gerekli kanıtlar
eksikse devir işlemi durur. Değiştirilmiş bir ağ geçidi (gateway) dosyası, ayrı bir
[incelenmiş yapılandırma güncellemesi](./releases.md#prepare-gateway) gerektirir. Tek başına çalışan
bir konteyner, worker'larının hangi yapılandırmayı yüklediğini kanıtlayamaz.

## Backend çökmesi sonrası kurtarma {#recovery-after-a-backend-crash}

Mühürlenmiş bir yerleşik backend, sahip soketinin yanında, `execution/recovery.db` konumunda özel bir kurtarma günlüğü tutar. Bu günlük, daemon SQLite deposunu `synchronous=FULL` ayarıyla yeniden kullanır. Sahiplik kayıtlarını değiştirmeden önce önceki sertifikayı kalıcı olarak geçersiz kılar; başarısız bir yazma işlemi mutasyonu reddeder. Son anlık görüntü, tanılama amacıyla özel olarak erişilebilir kalır ancak hiçbir zaman güncel bir kurtarma sertifikası olarak kabul edilmez.

Her beş saniyede bir, sakin durumdaki bir backend; giriş trafiğini boşaltmadan, konteyner provizyonu yapmadan veya uygulamaları duraklatmadan kendi sahibini, proje kayıt defterini ve altyapı kayıtlarını okur. Yalnızca tamamlanmamış bir yürütme mutasyonu veya yaşam döngüsü işlemi bulunmayan kararlı bir nesli yayımlar. Etkin SSH oturumları, aktarımlar, işlem hatları ve derlemeler sertifikasyonu engeller. Değişmeyen anlık görüntüler yeniden yazılmaz. `execution.recovery`, nedeni ile birlikte `pending`, `ready` veya `unavailable` durumunu raporlar; bekleyen bir işlem, uygulamanın sağlık hatası değildir.

Çökmüş bir backend'i mevcut sertifikasından geri yüklemek için kontrol noktası belirtmeden `omnitron backend recover` komutunu çalıştırın. Bu işlem; canlı bir denetleyiciyi, tamamlanmamış bir etkinleştirmeyi, doğrulanmamış veya farklı seçilmiş bir yapıtı, dışarıdan değiştirilmiş bir proje kayıt defterini, değişmiş bir sahip/denetleyici iznini ya da kayıtlı uygulama envanterindeki herhangi bir farklılığı reddeder. Altyapı devralma süreci, genel kullanıma hazır duruma geçmeden önce gerçek konteyner belirtimlerini denetler. Kurtarma işlemi yeni bir çitli (fenced) izin alır ve planlı bir güncellemeyle aynı doğrulanmış değiştirme yolunu kullanır; uygulama başlatmayı veya göçleri (migration) hiçbir zaman yeniden oynatmaz.

Bir mutasyon sırasında gerçekleşen çökme, kurtarmayı sertifikasız bırakabilir. Sertifikadan sonraki bir uygulama yeniden başlatması dahil olmak üzere değişmiş bir süreç envanteri de otomatik devralma yerine uzlaştırma gerektirir. İnceleme için raporlanan nedeni ve özel günlüğü kullanın; denetimin geçmesini sağlamak için çalışan bir sahibi durdurmayın. Kurtarma işleminin kendisi iznini hazırladıktan sonra kesintiye uğrarsa, çalışma zamanı kurulumu `omnitron backend recover /absolute/private/handoff-ID.json` komutu için açık devir kontrol noktasını kaydeder.

Günlüğün kendisi bir işletim sistemi denetleyicisi (supervisor) kurmaz veya sahip/ana makine arızasından kurtarma garantisi vermez. Yönetilmeyen modda, backend'in kapandığı kanıtlandıktan sonra kurtarmayı başlatmak için yine bir operatöre veya harici bir denetleyiciye ihtiyaç vardır.

## Bağımsız işletim sistemi denetimi {#independent-os-supervision}

`executionHost.enabled` etkinken `omnitron service install --prepare`, süreçleri durdurmadan veya işletim sistemi servislerini yüklemeden `runtime/supervision-plan` altında incelenebilir bir plan yazar. Plan, özel çalışma zamanı yapılandırmasını ve her iki servis tanımını içerir. Çalışan bir backend için hazırlık aşaması, o anki kurtarma sertifikasını gerektirir ve ortam değişkenlerini bu süreçten alır. Bekleyen bir sertifika için 15 saniyeye kadar bekler; yayıncının ilerleyebilmesi için denemeler arasında kurulum kilidini (lease) serbest bırakır. Her deneme kabul kontrollerini tekrarlar; sertifika hem mevcut backend PID'siyle hem de seçili çalışma zamanıyla eşleşmelidir. Süresi dolan bekleme somut ret nedenini bildirir ve kısmi bir plan yayımlamaz. Bu bekleme hiçbir zaman süreçleri durdurmaz veya kurtarma doğrulamasını atlamaz. Kurulum, duraklama boyunca hazırlanan ortamı kurulumu yapan kabuğun değerleriyle değiştirmek yerine korur. Yönetilmeyen etkin bir sahip (owner), işletim sistemi servis sahipliğini yerinde değiştiremez: `omnitron service install` öncesinde kontrollü bir ilk kapatma tamamlayın. Kurulum, çalışan bir backend'i veya sahibi örtük olarak durdurmak yerine işlemi reddeder.

Varsayılan plan her iki rolü de seçili çalışma zamanına sabitler. Farklı bir kurulu sahip hazırlamak için `omnitron service install --prepare --owner-runtime <sha256>` komutunu kullanın. Standart yapıt (artifact) doğrulayıcısı, mühürlü baytlarını, yerel uyumluluğunu ve yürütme yeteneklerini seçili backend'e göre denetler. Plan her iki karmayı (hash) da kaydeder ve her rolü kendi yürütülebilir dosyasından oluşturur; kurulum aynı sahip ve seçili backend karmalarını ve servis kapsamını gerektirir. Bu, oluşturulan servis dosyalarını düzenlemeden açıkça kalifiye edilmiş bir kurtarma kombinasyonuna izin verir. Uygulama veya veri şeması uyumluluğunu sağlamaz: kaynak izleme (source-watch) sınırlamaları dahil bunları ayrıca doğrulayın.

Örneği (instance) durdurduktan sonra farklı bir kurulu sahibi veya yeni seçilen backend'i incelemek için `omnitron service install --prepare` komutunu tekrarlayın. Hazırlık aşaması, kaydedilen planın yapısını, örneğini, yürütme dizinini, servis kapsamını ve yerel rol kimliklerini doğrular. Hazırlığı yapan kabukta karşılık gelen değişkenler bulunmasa bile, gizli anahtarları dahil kaydedilen özel ortamı birebir kopyalar. Geçersiz bir kayıtlı veri reddedilir; hazırlık işlemi bunu kabuk varsayılanlarıyla değiştirmez. Kurulumdan önce yeni planı inceleyin. Açık bir hazırlık işlemi bu bağlamaları kaydedene kadar kurulum, değiştirilmiş sahip veya backend seçimlerini reddetmeye devam eder.

Hazırlık ve kurulum, çalışma zamanı işlem kilidini paylaşır. Kurulum ayrıca launchd işlerinin kaldırılmış (unloaded) olmasını veya systemd birimlerinin kuyrukta bekleyen işi olmadan etkin olmamasını gerektirir ve etkin dosyaları yazmadan önce süreç kanıtlarını yeniden kontrol eder. Bilinmeyen işletim sistemi sorgu sonuçları kurulumu reddeder. Planlı bir sahip bakım penceresi için önce hazır bir kurtarma sertifikası, bekleyen işlemi olmayan hazır bir guardian ve oturmuş bir çalışma zamanı seçimi şart koşun; bir sertifika, devir (handoff) tamamlanmadan önce hazır hale gelebilir.

Bir sahip bakım penceresi için her uygulama yığınını `stack stop <project> <stack> --keep-infrastructure --dry-run` ile inceleyip durdurun, ardından aynı modu inceleme özeti (digest) ile yürütün. Bu işlem, uygulama devam ettirmeyi kalıcı olarak devre dışı bırakıp izleyici/kurtarma başlatmalarını engellerken (fencing) veritabanlarını, önbellekleri, diğer yığın kapsayıcılarını, sahipliği ve seçili sürümleri korur. Yerel sahip servislerini kapatmadan önce süreç çıkışını ve her düğüm bazlı makbuzu onaylayın. Plan altyapının kullanılabilir kalmasını gerektiriyorsa bunun yerine tam bir yığın durdurma uygulamayın. Korunan kapsayıcılar tek başına uygulama veya veri şeması kurtarma güvenliğini kanıtlamaz; kesin sürümleri ve alan (domain) kurtarmasını ayrıca kalifiye edin. Yeni sahip doğrulandıktan sonra incelenen sürümleri açıkça başlatın ve sağlık durumlarını kontrol edin. Bir backend veya sahip yeniden başlatması, bakım durdurmasını sessizce geri almamalıdır.

Sahip, macOS'ta `dev.omnitron.owner` içinde veya Linux'ta `omnitron-owner.service` üzerinde çalışır. Mevcut arka plan servisi (daemon), tüm backend nesillerinin sahibi olan bir guardian çalıştırır. CLI ile aynı değiştirme ve sertifikalı kurtarma işlevlerini kullanır. CLI yükseltmeleri ve kurtarma işlemleri bu servisin özel Unix soketi üzerinden devredilir; böylece kabuktan başlatılan bir halef işletim sistemi denetiminden kaçamaz. Seçili backend'in özel denetim kimliği, denetleyici (supervisor) aramasından önce örnek ana dizinini (instance home) belirler; özel bir genel soket hiçbir zaman çağıran kabuğun varsayılan örneğine yönlendirilmez. Kurtarma, örneği doğrulanmış kontrol noktasından veya sertifikalı günlükten (journal) alır ve yürütme dizinini denetler. Bir guardian başka bir örneğin yükseltme veya kurtarma işlemini reddeder. Hiçbir genel HTTP uç noktası bu soketi dışarı açmaz.

Periyodik bir guardian sağlık incelemesi bir operatör işlemini temsil etmez. Bu salt okunur inceleme tamamlanırken tek bir komut en fazla on saniye boyunca kabul (admission) rezerve edebilir. İkinci bir komut, etkin kurtarma veya kapatma reddedilir. Kabul mekanizması işe başlamadan önce yalıtım kontrollerini tekrarlar. Zaman aşımına uğrayan bir komut daha sonra asla yürütülmez ve `operationPending` rezerve edilen komutu da içerir. Bu düzeltme guardian içinde yer alır: yalnızca backend'i değiştirmek eski bir guardian'ın kabul davranışını güncelleyemez.

Yönetilen sahibi kabul etmeden önce backend, yerel launchd/systemd ana PID'lerini, guardian üst sürecini ve Linux'ta ayrı sahip/backend cgroup'larını doğrular. Yalnızca yapılandırma veya ortam bayrakları yalıtımı kanıtlayamaz. Servis giriş noktaları, çalışma zamanını içe aktarmadan önce sabitlenmiş yapıtlarını doğrular. Backend adayları guardian'ın süreç grubunda kalır; sahip ve uygulama süreçleri kendi ayrı servislerinde kalır.

Bir backend sonlanırsa, guardian onu yalnızca sertifikalı bir kontrol noktasından veya kayıtlı bir kesintiye uğramış etkinleştirmeden geri yükler. Guardian sonlanırsa işletim sistemi onu yeniden başlatır ve aynı sahiplik kontrolleri uygulanır. Kurtarma yeniden denemeleri sınırlı geri çekilme (bounded backoff) kullanır ve durum kanıtlanamadığında nedeni korur. `omnitron service status`, backend kullanılamıyor olsa bile guardian tanılamalarını okur; özel `execution/supervisor.log`, `supervisor-state.json` ve `backend-startup.log` dosyaları temel kanıtları sağlar. Doğrulanmamış canlı bir backend hiçbir zaman otomatik olarak çoğaltılmaz veya sonlandırılmaz.

Sahip servisi, aynı ana bilgisayar önyüklemesi (host boot) içinde bir çökmeden sonra kasıtlı olarak yeniden başlatılmaz. Bazı klasik uygulamalar ayrı süreç grupları kullanır; dolayısıyla yeni bir sahip, selefinin tüm süreçlerinin ortadan kalktığını varsayamaz. Kalıcı bir makbuz, temiz kapatmayı, yeni bir ana bilgisayar önyüklemesini ve belirsiz sahipliği birbirinden ayırır. Sahip kurtarmasından önce hayatta kalan süreçleri uzlaştırın (reconcile); yalnızca makbuzu değiştirmek uzlaştırma değildir. Normal `omnitron down` hem servisleri hem de uygulamaları durdurur ve `omnitron up` bunları yeniden başlatır. Yalnızca backend'i kapsayan işletim sistemi yeniden başlatmaları, sertifikalı bir kontrol noktası mevcut olduğunda uygulamaları korur.

Sistem kapsamı için, root olmayan örnek sahibi olarak `omnitron service install --scope system --prepare` ile hazırlık yapın, ardından bir yöneticinin incelenen birim dosyalarını bildirilen yollarına kurmasını sağlayın. Sistem birimleri bu hesabı açıkça adlandırır. Uygulama çalışma zamanını root olarak hazırlamayın veya gizli anahtarları birim ortam yönergelerine kopyalamayın. Özel denetim kaydı gerekli çalışma zamanı ortam değerlerini saklar; birim tanımları yalnızca örnek yolunu taşır.

### Mevcut bir Linux düğümünü geçirme {#migrating-an-existing-linux-node}

Birleşik (coupled) bir arka plan servisi, uygulama süreçlerinin sahibidir. Bağımsız sistem servislerine ilk geçişi, kontrollü bir uygulama yeniden başlatması gerektirir. Sonraki **backend** değiştirmeleri sahibi, uygulama PID'lerini ve çalışma zamanı bağımlılık bağlamalarını korur. Sahibin kendisinin değiştirilmesi yine de bir bakım penceresi gerektirir.

O düğümün Node yürütülebilir dosyasını ve kurulu bağımlılıklarını kullanarak mühürlü bir kopya hazırlayın. Hiçbir şeyi durdurmadan önce uygulamanın önyükleme (bootstrap) okuyucularını, operasyonel sağlığını, özel soket izinlerini, yerel denetleyici kimliğini ve kayıtlı ortamını doğrulayın. Eski yapılandırmayı, birim tanımlarını, proje kayıtlarını ve çevrimiçi SQLite yedeklerini kaydedin; çalışan kurulumun yanında yeni sahip/backend birimlerini ve somut bir geri alma (rollback) prosedürünü hazırlayın.

Sahip değiştirme işlemi, her iki yönde de soğuk (cold) uygulama kurtarma kontrolleri gerektirir. Hem aday hem de geri alma sürümü için gerçek proje kayıtlarına, yapılandırma girdilerine ve seçili arşivlere karşı standart sürüm kabulünü çalıştırın. Çalışan bir uygulamanın elinde tuttuğu başlatma tanıtıcısı (launch handle), bu girdiler değiştikten sonra yeni bir sahibin sürümünü yükleyebileceğini kanıtlamaz. Tek başına başarılı backend devir kontrolleri bu kurtarmayı kalifiye etmez. Bakım penceresinden önce bildirim sapmalarını (declaration drift) giderin; kurtarma sırasında özet (digest) doğrulamasını atlamayın.

Önyükleme alt süreçleri ve havuzları uygulamanın bildirdiği `cwd` değerini kullanır, aksi durumda proje dizinine geri döner. Kalıcı dosyalar oraya veya açıkça yapılandırılmış bir veri dizinine aittir; hiçbir zaman mühürlü sahip çalışma zamanına değil. Bu sınırı gerçek alt süreçlerle doğrulayın; değişmemiş bir paket karması, kurulu bir çalışma zamanı ağacına yapılan beklenmedik yazma işlemlerini mazur göstermez.

Mevcut örnek hesabını, ana dizinini ve uygulama bağımlılık bağlamalarını koruyun. Root sahipliğindeki eski bir kurulumu başka bir hesaba geçirmek ayrı bir geçiştir: uygulama dosyalarını, kimlik bilgilerini ve kapsayıcı erişimini etkileyebilir. Otomatik `service install --prepare` akışı, yeni sistem kurulumları için root olmayan bir hesap gerektirmeye devam eder. Root sahipliğindeki mevcut bir örneğin yönetici tarafından incelenen geçişi, bu kimliği ve özel denetim yollarını açıkça korumalıdır; ikinci bir arka plan servisine veya paylaşılan soketlere izin vermez.

Onaylanan bakım penceresi sırasında dosya izlemeyi devre dışı bırakın, uygulamaları zarifçe durdurun, süreçlerinin sonlandığını doğrulayın ve ardından eski arka plan servisini emekliye ayırın. Kalıcı yürütmeyi (resident execution) etkinleştirin, mühürlü çalışma zamanını seçin ve bağımsız olarak denetlenen iki servisi kurun. Backend'den önce sahibi başlatın. Başka bir düğüme geçmeden önce özgün uygulama envanterini, operasyonel sağlığı, hazır kurtarma sertifikasını, ayrı yerel cgroup'ları ve kalıcı günlük teslimini doğrulayın.

Süreç başlatma ile alan (domain) hazır olma durumunu ayrı ayrı planlayın. Bir akış işleyicisi, eksiksiz bir gözlem penceresini yeniden oluştururken çevrimiçi olabilir; sağlıklı bir bağlantı veya çalışan bir PID, çıktılarının kullanılabilir olduğunun kanıtı değildir. Kabul bütçesini iş yükünün gerçek veri gereksinimlerinden, başlangıç gecikmesinden ve örnekleme temposundan (cadence) yola çıkarak belirleyin. Örneğin, beş dakikalık bir girdi penceresi sınırda fazladan bir tam dakika gerektirebilir. Genel bir dört dakikalık sağlık zaman aşımı, gereksiz bir geri almaya zorlar ve bu girdide ikinci bir boşluk yaratır.

Bekleyen en son kontrolü, nedenini ve geçen bekleme süresini kaydedin. Daha sonraki başarılı bir bağlantı, tanılamada önceki bir soket hatasının yerini alır; gerçek engel alan sağlığı olduğunda bu bayat hatayı bildirmeyin. Özgün sağlık sonucunu koruyun ve bu kontrol geçene kadar bağımlı çıktıları bekletin. Bir veri penceresi uyarısını temizlemek için hiçbir zaman tamlık uydurmayın, kaçırılmış bir tahmini yeniden oynatmayın veya sağlıklı bir toplayıcıyı (collector) defalarca yeniden başlatmayın. Aynı hazır olma gereksinimlerini geri alma doğrulamasına da dahil edin. Çalışma zamanı geri yüklemesi başarılı olmuş ancak veri hazır olma durumu bekliyorsa, bu durumları ayrı ayrı bildirin ve bakım kaydını kapatmadan önce kurtarmayı doğrulayın.

Geri alma işlemi servis sahipliğini, yapılandırmayı ve korunan çalışma zamanını geri yükler. Öncelikle yeni sahibin ve uygulama süreçlerinin durduğunu kanıtlamalıdır. Yeni yazılan günlükleri, çoğaltma onaylarını ve uygulama verilerini koruyun: bunların üzerine geçiş öncesi bir SQLite anlık görüntüsünü geri yüklemeyin. Tanılama için başarısız geçişin çalışma zamanı ve yürütme günlüklerini saklayın.

Uzaktan uygulama dağıtımı, oturmuş ve mühürlü bir yönetilen backend'i seçili çalışma zamanı, yerel guardian üst süreci ve ayrı sahip/backend cgroup'ları aracılığıyla tanır. Bayat bir seçim veya eşleşmeyen bir süreç reddedilir. Birleşik `fleet upgrade` iş akışı, herhangi bir uygulamayı durdurmadan veya yeniden bağlamadan önce bağımsız olarak denetlenen bir düğümü reddeder. Kayıtlı uzak yönetilen backend'ler için `fleet rollout`, yerel denetleyici için ise `backend upgrade <sealed-runtime>/packages/0/dist` komutunu kullanın. Uygulamalar tarafından hâlâ referans verilen çerçeve (framework) paketlerini koruyun.

## Mevcut migrasyonlarda sağlama toplamı meta verisi {#checksum-metadata-on-existing-migrations}

Mevcut bir prosedürel migrasyona bildirilen bir sağlama toplamı (checksum) eklemek, şema işlemini değiştirmez. Soğuk seçim (cold selection) ve backend değişimi tarafından kullanılan ortak uyumluluk denetimi, bu değişikliği yalnızca tüm migrasyon dosyaları ve klasörleri değişmediğinde ve bu değişmez sağlama toplamı özellikleri çıkarıldıktan sonra kayıt defterinin (registry) yürütülebilir sözdizimi birebir aynı kaldığında kabul eder. Adlar, sıralama, içe aktarılan `up`/`down` bağlamaları ve SQL migrasyon referansları değişmeden kalmalıdır. Dinamik girdiler, değiştirilmiş gövdeler, kancalar (hooks), ek ifadeler ve hâlihazırda bildirilmiş bir sağlama toplamının değiştirilmesi reddedilir. İnceleme, kayıt defterlerini içe aktarmadan veya migrasyon kodunu çalıştırmadan ayrıştırır.

Daha eski bir guardian, kayıt defterinin tamamını bayt bayt karşılaştırmaya devam eder. Aday CLI, herhangi bir boşaltma (draining) işlemine başlamadan önce bu kısıtlamayı açıklar. Seçili backend'i, yürütme sahibini (execution owner) ve uygulama süreçlerini koruyarak `migrationChecksumMetadata: 1` özelliğine sahip bir guardian kurmak için [mevcut guardian geçişi](#updating-the-guardian) yöntemini kullanın. Ardından `backend upgrade --check` komutunu ve gözden geçirilmiş backend geçişini tekrarlayın. Bu işlem yürütme sahibi değişimi gerektirmez; diğer yürütme sahibi yetenek değişiklikleri ayrı bir bakım işlemi olarak kalır.

Bu uyumluluk denetimi tarafından hiçbir migrasyon geçmişi satırı yeniden yazılmaz veya devralınmaz. Geçmişteki null sağlama toplamları, orijinal yürütme zamanları da dahil olmak üzere bilinmeyen olarak kalır. Daha eski bir kayıt defterine geri dönme (rollback), sağlama toplamı bildirimlerini kaldırabilir ancak veritabanına kaydedilmiş sağlama toplamlarını asla silmez. Söz konusu eski çalışma zamanı bu bildirimleri doğrulayamayabilir; bu durum yeni bir bütünlük kanıtı olarak raporlanmamalıdır. Değişen SQL/şema için hâlâ aşağıdaki ayrı şema planı gereklidir.

## Uyumlu şema genişletme {#compatible-schema-expansion}

Şema değişiklikleri ve backend değişimi ayrı işlemlerdir. `omnitron backend schema prepare` komutu çalışan master'ın veritabanını okur ve özel bir plan kaydeder; `omnitron backend schema apply` komutu ise bu planı normal Omnitron migrasyonlarıyla aynı Kysera danışma kilidi (advisory lock) altında uygular veya devam ettirir.

Etkin başlatıcı (launcher) bu komutlardan önceki bir sürüme aitse, doğrulanan adayı doğrudan çağırın: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Yalnızca bir yapıt (artifact) kurmak onu seçmez veya çalışan başlatıcıyı güncellemez. Başarılı backend etkinleştirmesinin ardından kararlı başlatıcı seçilen sürümü kullanır.

Hazırlık öncesinde, mevcut migrasyon kayıt defterini korurken şema genişletme protokolü 1'i destekleyen bir uyumluluk köprüsünü (compatibility bridge) etkinleştirin. Bağımsız servisler için guardian'ı şema planlarını anlayan bir sürüme güncelleyin. Her iki adım da yürütme sahibini ve uygulama süreçlerini korur. Uyumluluk protokolüne sahip olmayan eski bir backend reddedilir.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Hazırlık aşaması, mühürlü adayı backend olarak seçmeden veya çalıştırmadan kurar. Omnitron 0.4.13 sürümünden itibaren backend devriyle aynı güncel sahiplik incelemesini kullanır: veritabanı incelenirken bilinen, yerel sahipliğe sahip bir yedekleme devam edebilir. Bu inceleme ne yedeklemeyi iptal eder ne de kurtarmayı onaylar. Şemanın uygulanması için hâlâ güncel ve boşta bir kurtarma sertifikası gerekir; yalnızca hazırlık işlemiyle hiçbir DDL yetkilendirilmez. Plan; her iki tam çalışma zamanı karmasını (hash), örneği (instance), gerçek PostgreSQL veritabanı ve şema kimliğini, değişmemiş migrasyon gövdelerini, sıralı kayıt defterini, kesin yeni sağlama toplamlarını, mevcut geçmişi ve korunan yürütme sahibini tanımlar. Veritabanı parolası içermez. Yalnızca adayın gözden geçirilmiş politikasında geriye dönük uyumlu genişletmeler olarak açıkça bildirilen migrasyonlar nitelik kazanır. Tek başına yeni bir dosya adı yeterli değildir. Yayımlanan 0.4.13 politikası; replikasyon alındı sonuçlarını, metrik geçmişini, küme kiralamalarını (cluster leases) ve null atanabilir ardışık düzen kabul kayıtlarını (pipeline admission records) kapsar. Her aday, desteklediği genişletmeleri `schema-expansion-policy.ts` dosyasında bildirir. Çalışma zamanı geri alma işlemi eklenen sütunları ve verilerini korur. Gözden geçirilmiş istekleri veya kurtarma geçmişini silmek için yıkıcı bir down migrasyonu çalıştırmamalıdır. Korunan geri alma çalışma zamanını, genişletilmiş şemaya ve genel DTO projeksiyonuna göre doğrulayın.

Uygulama (apply) aşaması canlı örneği ve seçimi yeniden doğrular. DDL'i yürütmeden **önce** kesin uyumluluk alındısını kalıcı olarak yayımlar, ardından Kysera'nın kilitli bağlantısı üzerinden geçmişi tekrar denetler. Veritabanı kilidi edinimi kilit başına beş saniye, tekil ifadeler ise altmış saniye ile sınırlandırılmıştır; engellenmiş bir veritabanı sınırsız bir şema beklemesi yerine hata üretir. Koordinatör kesintisi onaylanmış bir planı yarım bırakabilir: aynı `apply` komutunu yeniden çalıştırın. İşlenmiş (committed) eklemeler kaydedilmiş sağlama toplamları aracılığıyla tanınır ve tekrar oynatılmaz. İlgisiz geçmiş değişiklikleri, kaymalar (drift), eksik tanımlar veya farklı bir veritabanı işlemi durdurur.

Daemon günlüğü (journal) artık yeni içerik sağlama toplamlarını Kysera'nın null atanabilir sağlama toplamı sütunu üzerinden saklar. Mevcut adlar, zaman damgaları ve bilinmeyen eski sağlama toplamları değişmeden kalır; bu durum eski kaynağı geriye dönük olarak doğrulamaz. Salt okunur inceleme bu sütunu hiçbir zaman oluşturmaz. Migrasyon kurulumu sırasında Kysera, mevcut kilidini tutarken bu sütunu ekler. Dağıtılmış günlük ve kilit kimliği korunur.

Bir uyumluluk çalışma zamanı, gelecekteki migrasyon geçmişini yalnızca özel bir alındı kendi değişmez yapıtıyla, orijinal migrasyon gövdeleriyle, veritabanı kimliğiyle ve gözlemlenen her gelecek sağlama toplamıyla eşleştiğinde kabul eder. Bu, bir migrasyon işlendikten sonra koordinatörün planı tamamlandı olarak işaretlemeden önce sonlanması durumunda soğuk yeniden başlatmayı (cold restart) da destekler. Bilinmeyen veya sağlama toplamı olmayan gelecek satırlar reddedilir. Bir uyumluluk çalışma zamanı sahip olmadığı migrasyonları geri alamaz.

`d52ccdde` içeren derlemelerde, **Linux storage degraded** uyarısı master üzerinde `018_host_storage_alert` PostgreSQL migrasyonunu ve SQLite düğümlerinde `002_host_storage_alert` migrasyonunu ekler. Genişletme öncesinde, yerel olarak üretilen uyarıları kimliği doğrulanmış bir düğümden alınan olaylardan ayırt edebilen uyumlu bir backend çalıştırın. Omnitron, korunan yazıcıyı (writer) ve kesin migrasyon gövdesini doğrular. Kaynağı belirlenemeyen önceki bir olay geçmişte doğrulanmamış olarak kalır. Master, yeni şemayı yerel alındısında her iki mühürlü çalışma zamanına da bağlar. Bir SQLite düğümü kendi migrasyonunu başlangıçta uygular ve yerel geçmişi bozulmadan o uyumlu backend'e geri dönebilir. [Ana bilgisayar depolama tanılama](./diagnostics.md#host-storage-health)

Korunan köprüye geri dönmek için `backend upgrade <bridge-dist> --schema-plan <same-plan>` komutunu kullanın. Şema genişletilmiş olarak kalır. Hem yükseltme hem de geri alma işlemleri uygulanan planı ve veritabanını yeniden doğrular; `--schema-plan` genel bir uyumluluk geçersiz kılma seçeneği değildir. Geri alma gereksinimi devam ettiği sürece planını, alındısını, alındı dizinini ve her iki mühürlü sürümü saklayın.

Omnitron 0.4.13 sürümünden itibaren, durdurulmuş bir yönetilen örnek (managed instance) aynı uygulanmış kanıtı kullanarak kurulu bir çalışma zamanını seçebilir:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Veritabanı, özel yönetilen ortam üzerinden incelenir. Orijinal geri alma ikili dosyası sabitlenmiş (pinned) olarak kalır; düzeltilmiş bir aday, hedefin eksiksiz master ve düğüm migrasyon ağacını korumalıdır. Yayımlanmış onay, veritabanı kimliği, kayıt defteri sırası, sağlama toplamları ve geçmiş yeniden doğrulanır. İnceleme salt okunur PostgreSQL oturumları kullanır. Herhangi bir DDL veya yeni onay ima edilmez. Normal durdurulmuş servis gereksinimi ve altyapı incelemesi hâlâ geçerlidir. Gözden geçirilmiş bilinmeyen bir yedekleme gibi diğer kalıcı biçimler, SQL şeması uyumlu olsa bile daha eski bir backend'i bağımsız olarak yasaklayabilir.

Uygulama düzeyinde bir geri alma işleminden sonra eklemeli şema hâlihazırda işlenmiş olabilir. **Birebir aynı migrasyon tanımlarına** sahip düzeltilmiş bir aday için, korunan ve uygulanmış plandan yeni bir bağlama hazırlayın:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Hazırlık aşaması orijinal mühürlü çalışma zamanlarını, veritabanı kimliğini, kayıt defteri sırasını, migrasyon gövdelerini, sağlama toplamlarını ve eksiksiz yürütme geçmişini doğrular. Orijinal temel çizgiyi (baseline) korur; eski bilinmeyen sağlama toplamları bilinmeyen olarak kalır. Yeni bağlamanın uygulanması aynı migrasyon kilidini alır ve gözden geçirilmiş genişletme zaten tamamlanmışsa hiçbir DDL yürütmez. Tamamlanmamış bir planın önce devam ettirilmesi gerekir; yeni bir migrasyon, değişmiş geçmiş veya yabancı bir geri alma çalışma zamanı reddedilir. Orijinal plan ve alındı denetim ve geri alma için erişilebilir kalır.

Bu iş akışı şu anda master PostgreSQL genişletmelerini kapsar. Yerel düğüm SQLite geçişleri, yıkıcı şema değişiklikleri, sıralama değişiklikleri ve dağıtılmış migrasyon gövdelerindeki düzenlemeler ayrı bir kullanıma sunma (rollout) gerektirir. Hiçbir genel Console uç noktası şema planlarını veya yerel yapıtları yürütemez.

## Guardian'ı güncelleme {#updating-the-guardian}

`omnitron backend guardian`, guardian'ı backend seçiminden ve yürütme sahibinden bağımsız olarak yönetir. Desteklenen kullanıcı hizmetleri ve nitelikli root sahipliğindeki Linux sistem hizmetleri için `omnitron backend guardian prepare` bir plan kaydeder ve `omnitron backend guardian apply` bu planı uygular veya devam ettirir:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

`guardian prepare` komutuna `packages/0/dist` alt dizinini değil, mühürlü çalışma zamanı kökünü (runtime root) geçin. Bu derlenmiş dizin `backend upgrade` için girdidir; guardian yükleyicisi kendi dosyalarını çalışma zamanı bildiriminden (manifest) çözer. Gözden geçirilmiş geri alma (rollback), bu sürümler farklı olduğunda her rolün kayıtlı yapıtını (artifact) kullanır.

`--check` seçeneğini sağlayan bir yönetim çalışma zamanı kullanın. Bu seçenek, hazırlanmış planı okur ve geçişi başlatmadan seçili backend'i, yürütme sahibini, envanteri, bekleyen işlemleri, yerel birimi (native unit) ve Linux durdurma sınırını yeniden kontrol eder. Onaylamadan önce `phase: prepared` ve `checked: true` değerlerini inceleyin. Tamamlanmış bir plan, `checked: false` ile önceki makbuzunu döndürür; bu güncel bir hazırlık kontrolü değildir. Uygulama (`apply`), kontrolleri kurulum kirası (installation lease) altında yeniden gerçekleştirir.

Güncel kanıtları inceledikten sonra aynı planı ayrı olarak uygulayın.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Yüklü başlatıcı bu komutlardan daha eski bir sürüme aitse, adayın `node` çalıştırılabilir dosyasını ve `packages/0/dist/cli/omnitron.js` dosyasını doğrudan çağırın. Hazırlık aşaması, mühürlü yönetim çalışma zamanını doğrular ve kurar, yüklü birim dosyasını ve mevcut sahip/uygulama kimliklerini kaydeder ve özel bir plan saklar. Hizmetleri durdurmaz. Kayıt, kurtarma amacıyla özgün gözetim yapılandırmasını ve birimini içerir; içeriğini yayımlamayın.

Hizmet veren backend, genel soket yolunu kimliği doğrulanmış özel kontrol hizmeti üzerinden sağlar. Bu yapılandırmayı okumak için kurtarma sertifikası gerekmez. `backupHandoffProtocol: 1` ile plan, geçişin iptal edebileceği tam olarak yerel sahiplikteki yedekleme girişimlerini de kaydeder. Hazırlık ve `--check` yalnızca bu işlemleri inceler. Geri yüklemeler, bilinmeyen sonuçlar ve doğrulanmış yerel sahipliği olmayan işlemler engelleyici olmaya devam eder.

Uygulama (`apply`), incelenmiş referansları olağan backend devrine aktarır. Zaten tamamlanmış bir girişim tekrar oynatılmadan gözlemlenir; yeni veya değişmiş bir etkin girişim yeni bir plan gerektirir. Onaylanan yedeklemeler boşaltıldıktan sonra backend katı kontrol noktasını (strict checkpoint) alır ve bir etkinleştirme niyeti kaydeder. Omnitron ancak bundan sonra guardian'ın yerel işletim sistemi işini durdurur, birimini ve özel yapılandırmasını değiştirir ve yeni guardian'ı başlatır. Mevcut backend sürümü yeni bir denetleyici dönemiyle (controller epoch) geri yüklenir. Sahip ve uygulama süreçleri kendi ayrı işlerinde kalır. Backend kontrolü geri yüklenirken CLI ve Console istekleri duraklatılır.

Hazırlık yanıtı kaybolursa plan `preparing` durumunda kalır. Aynı plana devam etmek özgün denetleyici biletini gözlemlemelidir; onaylanmamış bir hazırlığı asla tekrarlamaz veya eksik bir yanıttan başarı çıkarımı yapmaz.

Bir plan inceleme beklerken bir havuz bir çalışanı (worker) geri dönüştürebilir. Salt okunur kontrol, kullanımdan kaldırma öncesinde değişmiş bir envanteri reddederse yeni bir plan hazırlayın ve yeni PID ile envanter kanıtlarını inceleyin. Eski makbuzu saklayın. Geçiş başladıktan sonraki bir değişiklik, özgün aşamasının ve kontrol noktasının incelenmesini gerektirir.

Plan kaldığı yerden devam ettirilebilir: bir koordinatör kesintisinden sonra aynı `apply` komutunu çalıştırın. Değişmiş birimleri, farklı bir yürütme sahibini, değişmiş uygulama envanterini veya çakışan bir etkinleştirmeyi reddeder. Tamamlanmış bir plan başka bir süreç başlatmadan özgün makbuzunu döndürür; güncel durum için `omnitron backend status` komutunu kullanın. Önceki bir guardian'a dönmek için, saklanan mühürlü çalışma zamanı için yeni bir plan hazırlayın. Veritabanı taşıması (migration) yapılmaz ve backend adayı uyumluluk kontrolleri geçerliliğini korur.

Guardian değiştirme işlemi, kullanıcı launchd/systemd hizmetlerini ve yüklü, bağımsız olarak durdurulabilen bir birime sahip root sahipliğindeki Linux sistem hizmetlerini destekler. Sistem kapsamı için hazırlık aşaması yüklü birimi, çalıştırılabilir dosyasını, durdurma yayılımını (stop propagation), kancaları (hooks) ve drop-in dosyalarını kontrol eder. Uygulama (`apply`) bu özellikleri yeniden kontrol eder ve birimin hesabını, ortamını ve çalışma dizinini korur. Çitlenmiş filo devrinden (fenced fleet handoff) önceki kurulumlar için ayrı bir guardian planı hazırlayın ve inceleyin. Yürütme sahibinin çalışma zamanını güncellemek hâlâ bir uygulama bakım penceresi gerektirir.

Linux üzerinde tüm guardian cgroup'u yalnızca kayıtlı guardian ve backend'i içermeli, dolu alt gruplara (occupied descendants) sahip olmamalıdır. Bir ret durumunda, göreli grup ve beklenen/gözlemlenen PID'ler, donmuş veya belirsiz grup durumundan ayrı olarak raporlanır. Bir sağlık denetimi kök grupta kısa süreliğine başka bir süreç başlatabilir. Hazırlık sırasında, her iki özgün süreç de mevcut olduğunda Omnitron tam denetimler arasında 1,5 saniyeye kadar bekleyebilir. Aynı süreç yaşam sürelerini doğrular ve planı yalnızca fazladan süreç ayrıldıktan sonra kabul eder. Ret devam ederse bildirilen PID'leri inceleyin. Eksik bir süreç, dolu bir alt grup veya belirsiz bir grup durumu denetimi başarısız kılar. İnceleme ve uygulama aşamaları, birimi durdurmadan önceki kontrol de dahil olmak üzere geçerli kapsamı derhal kontrol eder.

Çekirdek `cgroup.procs` dosyasını sırasız bir süreç kümesi olarak tanımlar ve okuma sırasında bir PID'yi tekrarlayabilir. Okuyucu, ek veya eksik süreçleri katı biçimde reddetmeye devam ederken sıralamayı ve tekrarlanan girdileri normalleştirir. Süreç yaşam süreleri, çalıştırılabilir dosya kimlikleri ve cgroup üyeliği bağımsız olarak iki kez kontrol edilir; normalleştirme bu kontrollerden feragat etmez. Bkz. [Linux cgroup v2 arayüzü](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Kurtarma kontrol noktası izleyicisi, meşgul bir anlık görüntüyü (snapshot) 250 ms sonra bir kez yeniden dener. Bu, ortak beş saniyelik bir periyodun aynı fazında kısa bir metrik boşaltma işleminin tekrar tekrar örneklenmesini önler. Meşgul bir yürütme sahibi hiçbir zaman sertifikalandırılmaz: denetleyici nesli (controller generation), devam eden işlemler ve sahiplik revizyonu yine de uyuşmalıdır. Sürekli meşgul durum `pending` olarak kalır ve izleyiciyi durdurmak zamanlanmış yeniden denemeyi iptal eder.

## Yürütme sahibi kapatma sınırları {#owner-shutdown-boundaries}

Bir yürütme sahibi güncellemesi, backend devrinden ayrı bir bakım işlemidir. Uygulamaları özel sahip kontrol hizmeti üzerinden boşaltın, PID'lerinin çıkış yaptığını doğrulayın, zarif (graceful) sahip kapatması isteyin ve yerel hizmeti kaldırmadan veya değiştirmeden önce kalıcı temiz makbuzunu bekleyin. Zaman aşımı başarısız bir geçiş demektir; ikinci bir sahip başlatmayın veya bir sonraki ana bilgisayara (host) geçmeyin.

Yeni systemd sahip birimleri, cgroup'larını ve `Restart=no` ayarını korurken `SendSIGKILL=no` kullanır. Bir durdurma zaman aşımı, çözülmemiş süreçleri açık kurtarma için bırakır; zorla sonlandırmaya (forced kill) yetki vermez. Mevcut yüklü birimler, gözden geçirilmiş bir birim güncellemesine kadar eski ayarlarını korur. launchd, sonlu işletim sistemi zaman aşımını korur: sonsuz bir sistem kapatma zaman aşımı ayarlamak yerine, işini kaldırmadan önce özel zarif kapatmayı tamamlayın.

Sahip, kapatma aşamalarını günlüğe kaydeder (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Uygulama durdurma hataları, son süreç yöneticisi sonlandırma girişimini atlamaz. Başarısız olan herhangi bir uygulama durdurma, yönetici boşaltma, sonlandırma veya kalıcılık adımı temiz bir makbuz oluşturulmasını engeller; tekrarlanan kapatma çağrıları bu başarısız sonucu korur. Yerel PID yaşam süreleri ve boş süreç grupları yine de bağımsız olarak doğrulanmalıdır. Genel uygulama `stopAll` çağrısı yöneticiyi kullanılabilir durumda bırakır; yalnızca sahip/yaşam döngüsü (owner/lifecycle) nihai kapatmasını gerçekleştirir. Temiz olmayan bir makbuzu ve yerel günlüğü koruyun. Kurtarma; kayıtlı sahip yaşam süresi, durdurulmuş uygulama envanteri ve boş işletim sistemi süreç grupları hakkında kanıt gerektirir; tek başına bir makbuzu değiştirmek asla kanıt değildir. Açık bir mutabakat (reconciliation) kaydederken bu kanıtları ve özgün makbuzu saklayın.

Açık çökme mutabakatı, macOS'ta launchd ve Linux'ta systemd sistem hizmetlerini destekler. CLI, ayrı olarak onaylanmış bir boşaltma öncesinde yerel gözlemi mühürler, ardından tek kullanımlık bir onay (acknowledgment) vermeden önce bunu yeniden doğrular. Hazırlık aşaması, kayıtlı tüm önceki sahip kimliklerinin sonlandığının kanıtlanmasını ve canlı bir sahip soketinin bulunmamasını gerektirir. Hayatta kalan bir backend/guardian ve soketi mühürlü envanterde kalır; bunlar incelenebilir bir plan hazırlanmasını engellemez. Onay öncesinde, kayıtlı tüm uygulama süreçleri ve soketleriyle birlikte bunların da durdurulması gerekir. Hazırlık aşaması asla bir boşaltmaya yetki vermez veya yeni bir sahip başlatmaz. Yedek sahip, aynı kanıtları devralınmış tanımlayıcı çekirdek kilidi (macOS'ta `lockf`, Linux'ta `flock`) altında kontrol eder. Yardımcı sürecin çıkışı kilidi Node tarafından tutulur halde bırakır; sürecin ölümü ise eski kilit dosyasını silmeye gerek kalmadan kilidi serbest bırakır. Özgün temiz olmayan makbuz bozulmadan kalır ve kalıcı bir tüketim kaydı, kesintiye uğrayan onay yayımlaması boyunca tekrar oynatmayı önler.

macOS kanıtları; launchd etki alanını ve önyükleme oturumu (boot-session) UUID'sini, PID doğum kimliklerini, gözlemlenen alt süreçleri, korunan süreç gruplarını ve yürütme dizini Unix soketlerini birbirine bağlar. Node dışı çalışanları (worker) da içerir. Ana bilgisayar ve süreç yaşam süresi çitleri kararlı `kern.bootsessionuuid` değerini paylaşır; eski `kern.boottime` metninin değişmesi asla bir yeniden başlatma kanıtı değildir. Kirli bir eski makbuz korunur ve yalnızca açık mühürlü mutabakat ile geçerli UUID'ye bağlanabilir. Temiz eski kapatma makbuzları olağan başlangıç için geçerliliğini korur; günlük birleştirme (log assembly), karşılaştırılamayan canlı eski yazıcıları saklar. Süreç doğum zamanları; günlük kurtarma, yerel sahip kanıtı ve dağıtım koordinasyonu için tek bir ortak kimlik sözleşmesi üzerinden UTC olarak toplanır. Eski bir yerel zaman kimliği, PID'si hayatta olduğu sürece belirsiz kalır; gözlemci saat dilimini değiştirmek süreç ölümünü kanıtlayamaz veya bir güncelleme çitini kaldıramaz. Yeni macOS kurtarma planları protokol 2 kullanır; bu nedenle önceki kurtarma araçları UTC kimliğini yanlış yorumlamak yerine bunları reddeder. Böyle bir plan için güncel kurtarma aracını ve sahibini kullanın; eski bir sahip, ayrı olarak incelenmiş uyumlu bir kurtarma prosedürü gerektirir. Dağıtım günlükleri (rollout journals), eski backend'lerin geri alma sırasında canlı bir yazıcıyı ihtiyatlı biçimde koruması için kurallı (canonical) yaşam süresinin yanında null bir eski doğum alanı tutar. Linux cgroup'larının aksine süreç grupları, gözlemden önce ayrılmış ve yeni bir üst sürece bağlanmış (reparented) kayıtsız bir süreci ortaya çıkaramaz. Kayıtlı grubun tamamını sağlayın ve boşaltmayı bağımsız olarak denetleyin; eksik yerel gözlemler kurtarmayı reddeder. Kurtarma işlemi asla süreçlere sinyal göndermez veya tanıtıcılarını (handle) devralmaz. Bkz. [CLI kurtarma prosedürü](./cli.md#recover-after-an-execution-owner-crash).

## Yürütme sahibi günlük yönlendirmesini değiştirme {#changing-owner-log-routing}

Güncel Omnitron tarafından oluşturulan bir launchd birimi, yapılandırılmış stdout çıktısını stderr ile birlikte korur; systemd ise yerel günlüğü (journal) kullanır. Yollar ve saklama sınırları için [sahip ve gözetmen günlükleri](./observability.md#owner-and-supervisor-journals) bölümüne bakın. Daha önce oluşturulmuş launchd birimleri hâlâ `StandardOutPath=/dev/null` içerebilir.

Yalnızca günlük kaydına yönelik bir düzeltme için aynı sahip çalışma zamanını, Node çalıştırılabilir dosyasını, argümanları, ortamı ve yeniden başlatma ilkesini koruyun. Yüklü birimi yedekleyin ve yalnızca stdout hedefini değiştirin. İşi kaldırmadan önce geri almayı hazırlayın: yalnızca diskteki bir plist dosyasını değiştirmek, canlı sahibin stdout çıktısını onarmaz. Backend'i ve sahibi zarif biçimde durdurun, temiz sahip kapatma makbuzunu doğrulayın, düzeltilmiş işi yeniden yükleyin, ardından backend'i ve aynı uygulama envanterini geri yükleyin. Yeni JSON kayıtlarının ve stderr çıktısının hedefe ulaştığını doğrulayın. Başlatma veya uygulama sağlığı başarısız olursa, aday işleri zarif biçimde durdurun ve kaydedilmiş birimi aynı sabitlenmiş çalışma zamanıyla yeniden yükleyin. Veritabanlarını ve deney verilerini koruyun; yeni yazmaların üzerine eski bir veritabanı anlık görüntüsü geri yüklemeyin. Belirsiz bir sahip kapatması, otomatik olarak ikinci bir sahip başlatmayı değil mutabakatı gerektirir.

## Uzun ömürlü RPC istemcileri {#long-lived-rpc-clients}

Arka uç ayrıca, kopan bir özel soketin ardından yerleşik yürütme sahibine yeniden bağlanır. Her bağlantı soket sahipliğini ve izinlerini yeniden kontrol eder, ardından tutulan olay imleçlerini, onayları veya mutasyonları göndermeden önce sahip kimliğini doğrular. Farklı bir sahip asla otomatik olarak devralınmaz. Gözlem yoklaması, dört saniyelik bir istek son tarihine sahip kendi aktarım katmanını kullanır; yavaş bir izleme isteği terk edilmiş yoklamaların birikmesine yol açamaz veya uzun süren bir uygulama işlemini kesintiye uğratamaz. Onay hatası, gözlem hatasından ayrı bir tanılama kaydı oluşturur. Her ikisi de ilgili işlem başarılı olduktan sonra çözülür.

Eşzamanlı gözlem istekleri aynı bekleyen işlemi paylaşır. Yeniden oynatmanın etkinleştirilmesi, periyodik bir yoklama halihazırda çalıştığı için erken dönmek yerine kalıcılık ve onay dahil olmak üzere o işlemin tamamlanmasını bekler. Başarısız bir yazma veya onay işlemi yine de sahip günlüğünde kayıt bırakır ve teslimat tanılama kaydını oluşturur; yalnızca bir gözlemin tamamlanması kalıcı teslimatın kanıtı değildir.

`createDaemonClient()` tarafından döndürülen istemciler ve filo TCP istemcisi, bir arka uç bağlantısı koptuktan sonraki ilk çağrıda yeniden bağlanır. `client.service(name)` ile elde edilen servis tutamaçları kullanılabilir kalır: her çağrı servisi geçerli bağlantı üzerinden çözümler. Keşif, serileştirme, uzak özellikler ve akış aktarımı hâlâ Netron sorumluluğundadır.

Tekrarlanan veya eşzamanlı `Netron.connect(address)` çağrıları o örnek üzerinde tek bir kalıcı eş (peer) paylaşır. Açık bir değiştirme işlemi, zamanlanmış eski yeniden bağlanma girişimini iptal eder. Ayrı yetkililer (principals) veya bağımsız sahiplikli bağlantılar, benzersiz kimliklere sahip ayrı Netron örnekleri gerektirir.

İkili aktarım el sıkışmalarının sınırlı bir yaşam süresi vardır. Bağlantının kesilmesi tamamlanmamış bir bağlantıyı derhal reddeder; Netron'un durdurulması bekleyen el sıkışmaları ve yeniden bağlanma zamanlayıcılarını iptal eder. Önceki bir bağlantıdan gelen geç bir kopma, aynı kimliğe sahip yeni eşin kaldırılmasına neden olamaz.

Bağlantı koptuğunda halihazırda gönderilmiş olan bir çağrı, `pendingPacketId` bilgisini içerecek şekilde `TransportLostError` ile derhal reddedilir. Bu bir istek zaman aşımı değil, sonucu belirsiz bir durumdur. **Asla otomatik olarak yeniden oynatılmaz:** yanıtın gelmemesi bir mutasyonun işlenmediğini kanıtlamaz. Yeniden gönderip göndermemeye karar vermeden önce işlem kimliğini veya geçerli durumu inceleyin. Eski bağlantıya ait canlı akışlar ve referanslar tüketicileri tarafından yeniden açılmalıdır.

Düzenli bir devir sırasında, kabul edilmiş işler boşaltılırken yeni istekler ve görevler açık bir `SHUTTING_DOWN` reddi alır. Zorla kesilen bir bağlantı yine de bir yanıtın ulaşılamaz kalmasına yol açabilir. Kalıcı günlük ve metrik teslimatı ayrı bir protokoldür: günlükler/giden kutuları, veritabanı işlemesi onaylanana kadar özgün kimlikleri korur; böylece kaybolan onaylar güvenle yeniden oynatılabilir. Bkz. [yakalama, kalıcılık ve yeniden oynatma](./observability.md#capture-persistence-and-replay). Genel RPC çağrıları, canlı akışlar ve keyfi olay işleyicileri, aktarım yeniden bağlantısından kalıcı teslimat garantisi kazanmaz.

Arka uç değiştirmeye güvenmeden önce uzun ömürlü tüketicileri bu istemciye güncelleyin. Arka ucu güncellemek başka bir süreçte halihazırda yüklenmiş istemci kodunu değiştiremez; ham bir servis vekili tutan daha eski tüketicilerin güncellenmiş bağımlılıkla ayrı ve kontrollü bir şekilde yeniden başlatılması gerekir. Özellikle kayıtlı çalışma zamanı bütünlük denetimlerine sahip uygulamalar için bu bağımlılığı arka uçtan bağımsız olarak sabitleyin.

## Kısa ömürlü soket yoklamaları {#short-lived-socket-probes}

Titan PM, eski Unix soket dosyalarını silmeyi değerlendirmeden önce kontrol eder. Canlı bir bağlantı ilk sunucu selamlamasına, EOF'a veya 250 ms'lik sınırlı son süreye kadar açık kalır; yalnızca eski ve sahipsiz bir yolda açık bir `ECONNREFUSED` hatası alınması silmeye izin verir. Bu, arka uç başlangıcı sırasında tutulan bir uygulama selamlamasını göndermeden hemen önce bağlantının kapatılmasını önler.

Netron ayrıca bağlantı kapandığında gönderilmemiş bir selamlamayı iptal eder ve yazma sonucunu gözlemler. El sıkışma öncesinde beklenen bir kapanma bir hata ayıklama olayıdır; açık bir bağlantıdaki yazma hatası ise `connectionId`, aktarım bilgisi ve `phase: handshake` içeren bir hatadır. Tüm aktarım yazma hatalarını bastırmayın: başarısız bir uygulama RPC'si kendi teslimat değerlendirmesini gerektirir.

## Kesintiye uğrayan işlem {#interrupted-operation}

Harekete geçmeden önce özgün komutun hatasını ve özel yürütme dizinini kontrol edin. Kontrol noktası (checkpoint) içeriklerini asla yazdırmayın veya yayımlamayın: bunlar çözümlenmiş yapılandırmayı ve ortam değişkenlerini içerir.

| Durum | Eylem |
| --- | --- |
| Genel RPC kapalıyken salt okunur durum bilgisi gerektiğinde | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` durumu değiştirmeden aşamayı, `previousAdoptionChecked` ve `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` veya `unconfirmed`) değerlerini raporlar |
| Hazırlandı, özgün arka uç henüz emekliye ayrılmadı | `omnitron backend abort /absolute/private/handoff-ID.json` özgün arka ucu sürdürür |
| Arka uç emekliye ayrıldı veya aday başarısız oldu; canlı arka uç yok | `omnitron backend recover /absolute/private/handoff-ID.json` önceki yapıtı yeni bir dönemle (epoch) geri yükler |
| Ardıl hazır, ancak seçim yayını kesintiye uğradı | `backend recover` yapıtını, sahibini, dönemini ve envanterini doğrular, ardından mevcut süreci onaylar |
| Geri yüklenen kaynak `ready` yayımlayıp çıktıktan sonra yönetilen macOS kullanıcısında `prepared` bekletmesi | Onaylanmamış bekletmeyi arşivlemek ve aynı sürümle devamı yetkilendirmek için `omnitron --json backend recover --certified-source --check`, ardından `--review <sha256>` |
| Arka uç işaretçisi ilgisiz bir canlı sürece veya özgün etkin arka uca ait | Kurtarma devralmayı reddeder; süreci inceleyin veya henüz emekliye ayrılmamış bir hazırlığı iptal edin |
| Sahip öldü, envanter değişti veya kontrol noktası bayatladı | Otomatik kurtarma reddedilir; bakım planlamadan önce gerçek uygulama durumunu uzlaştırın |
| Günlük işlemesi belirsiz | Kurtarma, başka bir dönem hazırlamadan önce kalıcı izni (grant) okur |

Kurtarma kontrol noktaları, proje durumunun sürekli güncellenen bir yedeğini değil, belirli bir değiştirmeyi tanımlar. İlgisiz yapılandırma veya uygulama değişikliklerinden sonra yeniden oynatılmamalıdırlar.

Önceki arka ucun çıkış yaptığı ancak sahibin `prepared` durumunda kaldığı yönetilen macOS kullanıcı kurulumlarında, hazırlanmış kaynak kurtarması `preparedSourceRecoveryProtocol: 1` bildiren bir yedek koruyucu (guardian) gerektirir. Koruyucu değişimi, `bootout` ile `bootstrap` arasında hem çıkış yapmış PID'yi hem de kaldırılmış launchd denetimini doğrular ve kesintiye uğramış bir adımı sürdürmenin asla yinelenen `bootout` veya `bootstrap` çağrıları üretmemesi için `bootstrap` öncesinde `started` kaydını yazar. Kalıcı bir bekletme altında koruyucu, kaybolan bir onayı yeniden denemek yerine yalnızca kesin özgün işlenmemiş bileti iptal eder ve kalıcı `controllerId` değeriyle tek bir yedek bilet ister.

Bir `preparedSource` devrinde kurtarılan altyapı doğrulanırken, zaman aşımına uğrayarak donmuş bir Docker sağlık yoklaması (`exitCode: -1`), yalnızca birebir aynı kapsayıcı kimliği, `startedAt`, çalışır/sağlıklı durumu ve kesin olarak ilerleyen zaman damgaları söz konusu olduğunda daha sonraki başarılı bir yoklama (`exitCode: 0`) tarafından geçersiz kılınabilir. `omnitron backend installation --recovery`, ortam denetimlerini yazıcı denetimlerinden ayırır ve kesin `stateMismatch` kategorilerini (`readiness`, `probe-identity`, `probe-time`, `state` veya `missing`) raporlar. `--certified-source` devamı sırasında, işçi havuzu döndürmesine yalnızca uygulama üyeliği, nesiller, izlemeler ve işçi sayıları eşleştiğinde ve yerel altyapı devralması yeniden doğrulandığında izin verilir.

## Tanılama ve erişim {#diagnostics-and-access}

`omnitron status --json` çıktısı `execution` alanını içerir; `omnitron backend status --json` ise sahip PID/kimliğini, denetleyici dönemini, aşamayı, gözlem yaşını ve engelleyicileri raporlar. Eksik bir sahip bağlantısı uygulama durumunu belirsiz hale getirir. Arka uç, bir denetim kanalı arızasından uygulamaların durduğu sonucunu çıkarmaz. `execution.connection` alanı `connected`, `unavailable` veya `owner-changed` durumunu, son başarılı gözlem zaman damgasını ve somut bir hatayı bildirir. Beş saniyeden eski bir gözlem, başarısız bir istek dönmeden önce bile kullanılamaz sayılır. Uygulama envanteri okunamıyorsa `omnitron backend status` bağımsız denetim-durumu uç noktasını kullanır. Console Settings → General aynı bağlantı bilgilerini ve bağımsız denetim koruyucu PID'sini gösterir; durum çubuğu tutulan uygulama sayılarını bayat olarak etiketler ve arka uç erişilebilirliğini bağımsız olarak denetler.

Hem sahip hem de arka uç `df0cf685` içerdiğinde, rutin durum yoklamaları ve devir denetimleri süreç kimliklerini, sağlık durumunu ve olay imleçlerini değiş tokuş eder. Bir uygulamanın son çıktısına yönelik bir istek, çıktının son kısmını isteğe bağlı olarak okur. Sıralı yükseltme sırasında daha eski bir eş, tam envanteri kullanmaya devam eder. Standart `omnitron logs` komutu, tutulan geçmiş dahil olmak üzere yakalanan kayıtları okumaya devam eder.

Sahibin sınırlı canlı gözlem arabelleği 10.000 olayı tutar. Bu arabellek kalıcı günlük arşivi değildir. Güncellenmiş sahip/arka uç çiftleri tüm uygulama kayıtlarını özel bir SQLite günlüğünde yakalar, ardından yalnızca veritabanı işlemesi ve dosya projeksiyonu tamamlandıktan sonra kesin kimlikleri ve içeriği onaylar. `capture: legacy-owner`, canlı günlük mesajları 4.096 karaktere kırpılabilen eski geçici yolu tanımlar; yalnızca arka ucu güncelleyen bir işlem bunu onaramaz. Onaylanmamış canlı gözlemler değiştirme sonrasında yeniden oynatılabilir ve arabellek taşması görünür bir tanılama kaydı olarak kalır. Kalıcı teslimatı canlı arabellekten bağımsız olarak değerlendirmek için [alım durumunu](./observability.md#interpreting-diagnostics) ve çoğaltma alındılarını kullanın.

İnsan izleyici, operatör ve yönetici rollerinin yanı sıra açık ağ gözlemcisi kimliği de arka uç durumunu okuyabilir. Yapıt etkinleştirme yerel yönetici Unix soketini gerektirir. HTTP yöneticileri bu özel denetim adresini edinemez. Netron, çağıranın kimliği için yöntem politikasını zorunlu kılar. Yerel CLI, Unix soketinde işletim sistemi tarafından yetkilendirilmiş yönetici kimliğini kullanır. Console, HTTP ve WebSocket üzerinde oturum açmış hesabı kullanır. Yürütülebilir yapıt yolları yalnızca yerel yönetim arayüzü üzerinden kabul edilir.

Yerel uygulama topolojisi sahibin içinde kalır. Genel arka uç aktarımları bir güncelleme boyunca yeniden bağlanır. Arka plan programının eski Netron aktarımında sunulan uygulama servislerinin doğrudan dış tüketicileri sahibe otomatik olarak yönlendirilmez; yerleşik yürütmeyi etkinleştirmeden önce bu entegrasyonları doğrulayın.

`OMNITRON_HOME=/absolute/instance`, testler veya ayrı yapılandırılmış bir örnek için yalıtılmış bir arka plan programı durum dizini seçer. Console kapsayıcıları örneğe özgü bir ada ve sahiplik etiketine sahiptir; varsayılan örnek `omnitron-nginx` adını korur. Eski bir kapsayıcının değiştirilebilmesi veya durdurulabilmesi için yapılandırma bağlama noktası üzerinden sahipliğini kanıtlaması gerekir. Console'un etkin olmadığı bir örneğin kapatılması asla bir Console kapsayıcısını kaldırmaz. Uygulama yolları ve yığın altyapısı yeniden eşlenmez; farklı dinleyiciler ve altyapı yapılandırması yine de gereklidir. Bir arka plan programını yalıtmak için kabuğun `HOME` değişkenini değiştirmeyin.

## Yönetilen backend filosunu yükseltme {#upgrade-a-fleet-of-managed-backends}

Bağımsız bir denetleyici, bağımsız systemd denetimine sahip en fazla 128 kayıtlı uzak Linux sunucusuna bir Omnitron backend dağıtabilir ve etkinleştirebilir. Tüm hedeflerde sabitlenmiş (pinned) bir SSH ana bilgisayar anahtarı, sağlıklı bir yürütme sahibi (execution owner) ve `kernelHandoff@1` duyurusu yapan bir guardian bulunmalıdır. Denetleyici, sunucuları istenen sırada günceller ve etkinleştirme için bir sonraki sunucuyla iletişime geçmeden önce her devir işlemini (handoff) doğrular. Uygulama süreçleri mevcut sahipleriyle kalır.

Filo planlaması, her düğümde adayın olağan `backend upgrade --check` komutunu çalıştırır. Bu nedenle CLI, Console ve yerel bir yükseltme aynı sahip sözleşmelerini, onaylanmış veritabanı kapsamını ve geçiş (migration) uyumluluk kurallarını kullanır. Bağımsız bir worker kendi SQLite kayıt defterini denetler; bir denetleyici veya kayıtlı (enrolled) bir worker ayrıca PostgreSQL kayıt defterini de denetler. Uyumlu sağlama toplamı (checksum) üst verileri, bunu doğrulayabilecek bir guardian gerektirir. Gerçek şema değişiklikleri hâlâ ayrı veritabanı geçişini gerektirir; filo geçişleri uygulamaz veya bir guardian reddini atlamaz. Denetmen (supervisor), gözden geçirilmiş planı uygularken aday ve canlı kimlikleri yeniden doğrular.

Daha eski bir guardian için, bakım penceresinden önce geçişini yerel (native) Linux üzerinde doğrulayın (qualify). Depo test düzeneğini (fixture) yalıtılmış bir yerel ana bilgisayarda çalıştırın veya tam hizmet veren ve aday commit'ler ile tam hedef Node sürümünü kullanarak **Qualify a managed backend handoff** iş akışını kullanın. Doğrulanmış yerel kaynaklardan doğrulama yapmak için GitHub ve npm yayını gerekli değildir. Sonuç, test edilen kesin yapıtları (artifacts) ve çalışma zamanı rollerini tanımlamalıdır; yalnızca kapsayıcı (container) tabanlı bir test, yerel servis denetimini doğrulamaz. Test bir uygulama başlatır, guardian'ı değiştirir, sahip kimliğini doğrular ve uygulama istekleri ile günlüklerini kontrol ederken bir backend güncellemesi ve geri almayı (rollback) uygular.
Tam yerel senaryo önce guardian'ı yükseltir, ardından bu guardian altında backend değiştirme ve geri almayı, çökme kurtarmayı ve kesintiye uğramış bir koordinatörle guardian geri almayı doğrular. Ayrı `--backend-only` senaryosu ise kasıtlı olarak orijinal guardian'ı korur ve yalnızca bu daha dar kapsamlı işlemi doğrular.

Aynı yerel test düzeneği, `--owner-roundtrip` ile bir yürütme sahibi değişimini de doğrular. İncelenen ayak izinin tam olarak kendi özel sayaç uygulamasını içerdiğini ve sahip olunan hiçbir kapsayıcı bulunmadığını doğrular, ardından özet değerine bağlı (digest-bound) olağan yığın durdurma işlemini kullanır. Aynı işlem, korunan eski backend ve aday ile de çalışır; bu düzenek ayrı altyapı koruma uzantısını doğrulamaz. Eski sahibin temiz bir şekilde kapandığını onaylar, genel CLI üzerinden adayı seçer ve benzersiz test işletim sistemi servislerini yeniden başlatır. Yığın, açık bir başlatma komutu verilene kadar durdurulmuş durumda kalmalıdır. Düzenek, geri alma için bu sırayı tekrarlar, mevcut geçiş günlüğünü (migration journal) birebir karşılaştırır ve kaydedilen her test sürecinin sonlandığını denetler. Üretici günlüğü, her iki sahip değişikliği boyunca kalıcı SQLite günlük satırlarıyla karşılaştırılır: zaman damgaları ve çok satırlı metinler kayıp veya yinelenme olmadan birebir eşleşmelidir. Her özel Linux sahip/guardian servisi, alt süreçleri dahil olmak üzere 2 GiB bellek, bir CPU ve 128 görev ile sınırlandırılmıştır.
Bu senaryo gerçek bir kurulumda uygulamanın duraklatılmasını gerektirir; başarılı bir backend devri, sahip değişimini doğrulamaz.

Yürütme sahibi, guardian ve hizmet veren backend üç farklı çalışma zamanı kullanabilir. Her rolü bağımsız olarak gözlemleyin ve `--initial-guardian` ile `--initial-backend` bayraklarını kullanarak tam birleşimi doğrulayın; her ikisi de belirtilmediğinde varsayılan olarak sahip yapıtını kullanır. Geri alma, her orijinal rolü geri yükler. Örneğin, depo kök dizininden:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Bir geliştirme yığınını ve sabitlenmiş bir uygulama sürümünü aynı sahip değişimi üzerinden test etmek için komuta `--application-sdk <installed-package>` ve `--application-sdk-commit <full-sha>` bayraklarını ekleyin. SHA değerini incelenen uygulama sürümünden alın. Düzenek, servisleri oluşturmadan önce kurulu paket adını, temiz derleme damgasını (build stamp) ve commit'i doğrular. Sonuç, yürütme sahibinin commit'i ve yapıt karma (hash) değeriyle birlikte uygulama çerçevesi (framework) commit'ini de kaydeder. Bu, denetleyiciden bağımsız olarak yayınlanan bir uygulama SDK'sını destekler.

Ana bilgisayar ve tam Node sürümü için derlenmiş mühürlü, tek kullanımlık yapıtlar kullanın. Test düzeneği özel uygulama verileri ve benzersiz launchd/systemd işleri kullanır. Linux, yalıtılmış sistem servislerini oluşturmak için izin gerektirir. Yerel GitHub doğrulaması, seçilen önceki ve aday sürümlerle sahip değişimini ve geri almayı içerir; ayrı sürümlendirilmiş bir hizmet veren sahip için ise etkinleştirme öncesinde tam rol birleşiminin yine de denetlenmesi gerekir.

Bir MASTER denetleyiciye ihtiyaç duyan bir proje için aynı düzeneği `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json` ile kullanın. Bu, `--owner-roundtrip` ve `--backend-only` modlarından ayrı bir moddur. JSON dosyası kullanıcıya ait, normal bir dosya olmalı, 0600 izinlerine sahip olmalı ve açık `port` ile `httpPort` değerlerini içermelidir. Ayrı bir loopback PostgreSQL veritabanı hazırlayın ve URL'sini `OMNITRON_DATABASE_URL` olarak aktarın. Senaryo `managedMasterScenario(context)` işlevini dışa aktarır, genel servisler için `context.createClient()` kullanır, alt PID'lerini `context.track(...)` ile kaydeder ve yalnızca doğrulamaları geçtikten sonra `{ success: true }` döndürür. Ortak düzenek yerel sahip/guardian yaşam döngüsünün ve temizliğin sahibidir; senaryo başka bir anonim arka plan süreci (daemon) başlatmamalı veya geçişleri yinelememelidir. Harici veritabanı/depo düzenekleri çağıranın sorumluluğundadır. Açık bir Unix `DOCKER_HOST` değişkeni, çakışan Docker context/TLS seçicileri temizlenmiş şekilde yerel çalışma zamanına iletilir.

Düzenek işletim sistemi birim (unit) dosyaları özel olarak oluşturulur ve kimlik, içerik ve izinlere göre izlenir. Denetlenmiş bir guardian planı yalnızca kendi birebir değişimine yetki verir; temizleme işlemi sonradan değiştirilmiş bir dosyayı reddeder. Bu, kurulum veya geçiş kesintiye uğradığında bile ilgisiz servisleri korur. Bunlar yalıtılmış doğrulama araçlarıdır; alternatif bir üretim etkinleştirme yolu değildir.

Başarısız bir erişilebilirlik yoklaması (availability probe); geçiş aşamasını, ayrı HTTP ve owner-RPC sonuçları ile sürelerini, döndürülen süreç kimliklerini ve gözlemcinin olay döngüsü (event-loop) gecikmesini kaydeder. Çalıştırma çıktısında `availability-probe-failed` kaydını ve korunan düzenek dizinindeki `probe-failures.jsonl` dosyasını inceleyin. Uygulama ayrıca düzeneğin beklenen günlük kanıtlarındaki yavaş yazma işlemlerini de raporlar. `availability-final` ve korunan `availability-summary.json`, daha sonraki bir aşama başarısız olsa bile yoklama sayılarını saklar. Kesintiye uğrayan koordinatör stdout, stderr ve sonlandırma hatasını `coordinator-result.json` içinde tutar; 180 saniyelik kontrol noktası bütçesi tam yapıt doğrulamasını da içerir. Bir alt süreç hatası, hazırlık (readiness) denemesi olarak yeniden denenmek yerine hemen raporlanır. HTTP ve RPC yoklama zaman aşımları değişmeden kalır. Yaşam döngüsü geçişleri başarılı olsa bile bir erişilebilirlik hatası doğrulamayı yine de reddeder; eksiksiz günlük saklama ayrı bir denetimdir.
Tek seferlik kurulum için [guardian geçiş prosedürünü](#updating-the-guardian) kullanın. Filo devri yalnızca guardian protokolü destekledikten sonra başlar. İlk yönetim çalışma zamanı, daha eski bir guardian'dan desteklenmeyen bir filo devri gerçekleştirmesini istemek yerine, ayrı olarak doğrulanmış yerel bir yol üzerinden kurulmalıdır.

### Toplu sürümü denetleyiciye yayınlama {#publish-the-batch-to-the-controller}

Filodaki her farklı Linux mimarisi ve tam Node sürümü için aynı temiz Git commit'ini derleyin ve doğrulayın. Mühürlü dizinleri denetleyicinin daemon hesabı altında içe aktarın. Bir sürüm hattı (pipeline) bu adımı her varyant için bir kez gerçekleştirebilir. Birden fazla sunucu tek bir derlemeyi yeniden kullanabilir.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Özel katalog; kaynak commit'i, hedef platformu ve Node sürümünü, çalışma zamanı SHA-256 özetini, sıkıştırılmış arşiv SHA-256 özetini ve bayt sayısını kaydeder. Aynı derlemenin tekrarlanan içe aktarımı güvenlidir. Aynı commit ve hedef için farklı bir çalışma zamanı, derleme tutarsızlığının giderilmesini gerektirir. Yayımcı, içerdiği Node ikili dosyasını çalıştırmadan yabancı mimarileri kabul edebilir. Yalnızca yerel yayımcı dosya sistemi yolları sağlayabilir.

Alıcı düğüm, arşiv girdilerini çıkarmadan önce doğrular ve mühürlü çalışma zamanı karma değerini doğrulamadan önce doğrulanan her normal dosyanın izinlerini geri yükler. Servis `umask 077` kullansa bile çalıştırılabilir (executable) bitler aynı kalır; alıcı süreç genelindeki maskeyi değiştirmez. Özel mod bitleri, grup/diğer kullanıcılar tarafından yazılabilir girdiler, doğrulanan arşiv yapısı dışındaki bağlantılar ve sahiplik değişiklikleri reddedilir. Dağıtım ne seçili çalışma zamanını değiştirir ne de bir backend başlatır.

### Dağıtma, gözden geçirme ve etkinleştirme {#distribute-review-and-activate}

Bir canary aşaması ve ardından üretim için gerçek 40 karakterlik commit'i ve kayıtlı düğüm adlarını yerine koyun. Düğüm argümanı verilmediğinde denetleyici, tüm kayıtlı uzak düğümleri ad sırasına göre seçer. Yerel denetleyicinin kendi devir prosedürü vardır.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Planlanmış bir bakım penceresindeki doğrulanmış bir toplu sürüm için dağıtım, doğrulama ve etkinleştirme tek bir komuttan istenebilir.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

`--stage` ile denetleyici, hizmet veren her çalışma zamanını tam bir katalog varyantıyla eşleştirir, kayıtlı SSH bağlantısı üzerinden aktarır ve alıcı kurulumdan bunu doğrulayıp saklamasını ister. Hazırlama (staging) etkin seçimi korur. `omnitron backend install <runtime>` aracılığıyla halihazırda kurulmuş derlemeleri incelemek için `--stage` bayrağını kullanmayın. Tek bir engellenmiş hedef bile tüm planın etkinleştirilmesini engeller. Başarılı bir plan; tam geri alma yapıtını, adayı, geçerli seçim revizyonunu, backend PID'sini, sahibini ve uygulama envanterini kaydeder. Ayrıca geçerli yapılandırma özetini (digest) ve kesin yedekleme işlemi kimlikleri ile revizyonlarını da bağlar. CLI ve Console, uygulama öncesinde bu iptal izinlerini gösterir; tamamlanmış yedekleme arşivleri korunur.

Console'da **Nodes → Managed backend updates → Plan update** yolunu açın. Bir katalog commit'i seçin ve sunucuları canary sırasıyla işaretleyin veya açıkça **All registered remote nodes** seçeneğini seçin. Boş bir seçim tüm filoya yetki vermez. Dağıtım gerekiyorsa **Stage from controller catalog** seçeneğini etkinleştirin. Sunucu bazındaki sonuçları gözden geçirin ve **Apply reviewed plan** seçeneğini seçin. Nodes URL'sindeki `?rollout=<plan-id>` ve `fleet rollout status <plan-id>` aynı kalıcı işleme işaret eder. CLI ve Console, genel toplu sürüm durumunu ve her hedefin sonucunu gösterir. Hazırlık engellenirse, etkilenen hedefi Console'da veya `omnitron --json fleet rollout status <plan-id>` çıktısındaki `data.targets[].reason` alanını inceleyin. Neden alanı başarısız olan denetimi açıklar. Örneğin, guardian devam eden bir işlem bildiriyorsa, yeni bir plan hazırlamadan önce o işlemi inceleyin. Orijinal alındı belgesi (receipt) kendi kimliği altında erişilebilir kalır.

Gelişmiş çalışma alanı kaynak paketi (source bundle) paneli ayrı bir eski (legacy) işlemi raporlar.
Her başarılı devirden sonra denetleyici, uygulamanın hazırlık durumunu ve sahip kimliğini denetler ve bir sonraki sunucuya devam eder. Kabul prosedürünüz ayrıca bir çoğaltma (replication) filigranının ilerlemesini, genel bir işlemin (transaction) başarılı olmasını veya bir operatörün sonucu incelemesini gerektiriyorsa, canary için tek bir plan kullanın. Kalan sunucular için ikinci bir plan göndermeden önce bu denetimi tamamlayın. Yönetici oturumları bir dağıtımı (rollout) hazırlayabilir, başlatabilir ve mutabakatını (reconcile) yapabilir. Okuma erişimi, operatörlerin ve izleyicilerin ilerlemeyi takip etmesine olanak tanır. Her sunucu işlemi, işlemi başlatan yöneticinin yetkisini yeniden denetler.

Sağlıklı bir havuz döndürmesi (pool rotation), doğrulama sonrasında bir PID'yi veya envanter özetini değiştirebilir. Dağıtım (dispatch) henüz başlamadıysa yeni bir plan oluşturun ve güncel kimliklerini gözden geçirin. Orijinal alındı belgesini denetim için saklayın. Eskimiş (stale) bir ret, bir etkinleştirmenin gerçekleştiğinin veya geri almanın çalıştığının kanıtı değildir. Dağıtım başladıktan sonra orijinal kimliği inceleyin. Başka bir plan oluşturmadan önce hâlâ çalışmakta olan bir işlemi takip edin ve belirsiz bir sonucun mutabakatını yapın.

Otomatik kurtarma, halefin kanıtlanmış denetleyici yetkisini (grant) izler ve gözden geçirilmiş yapılandırmayı korur. İptal listesi boştur: geri alma, orijinal gözden geçirmeden sonra başlatılan yedeklemeleri iptal edemez. Geri almanın boşaltma (drain) yapabilmesi için yeni bir etkin denemenin tamamlanması gerekir. Gözden geçirilmiş yedekleme kabulü olmayan geçmiş planlar okunabilir kalır ancak etkinleştirilemez; geçerli protokol için yeni bir plan hazırlayın.

### Kabul edilen bir düğümü geri alma {#reverse-an-accepted-node}

Başarıyla kabul edilmiş sağlıklı bir hedefi yeni bir plan kimliğiyle geri alın. Tam olarak bir düğüm belirtin ve bu düğümün bir önceki tam kaynak commit'ini kullanın. Korunan çalışma zamanı zaten kurulu olduğundan `--stage` bayrağını kullanmayın.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Uygulamadan önce JSON çıktısını inceleyin. Tam olarak bir hazır hedef olduğunu ve sahip kimliği ile PID değerinin değişmediğini doğrulayın. `previous` alanı kabul edilen çalışma zamanıyla eşleşmelidir. `candidate` alanı, ileri yöndeki makbuzda o düğüm için kaydedilen tam SHA-256 değeriyle eşleşmelidir. JSON çıktısı tam hash değerlerini içerir.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Hazır olma durumu bozulduysa sonraki güncellemeleri durdurun; seçimi, sahibi ve envanteri inceleyin. Belirsiz bir makbuzu önce uzlaştırın. Uzlaştırma, sonucu geri almadan gözlemler. Reddedilen bir geri alma planı, ayrıca gözden geçirilmiş yalıtımlı (fenced) bir kurtarma prosedürü gerektirir.

### Bir toplu işlemi takip etme veya kesintiye uğrayan devri kurtarma {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planlama, doğrulama devam ederken bir kimlik döndürür. `--apply` ile CLI, gözden geçirilmiş kimliği göndermeden önce doğrulamanın tamamlanmasını bekler. Otomasyon için `--json`, çağıranın idempotent planlamaya ihtiyaç duyduğu durumlarda ise `--request-id <uuid>` kullanın. Aynı kimlik, istenen commit'i, düğüm seçimini ve hazırlama (staging) tercihini birbirine bağlar. Gönderimden sonra istemcinin kapatılması, kabul edilen işin denetleyici üzerinde kalmasını sağlar.

Etkinleştirme hatası durumunda denetleyici sonraki düğümlere dağıtımı durdurur ve gözlemlenen sonucu kaydeder. Dağıtım öncesindeki bir ret, mevcut sürümü yerinde bırakır. `failed` durumundaki bir hedef; değişmemiş özgün çalışma zamanını, PID değerini ve seçim revizyonunu ifade edebilir. `rolled-back` durumu için etkinleştirmenin gerçekleştiğine ve ardından sabitlenen önceki çalışma zamanına dönüldüğüne dair kanıt gerekir. Yalnızca önceki yapının görülmesi geri alma işlemini kanıtlamaz.

Hazır olma kontrolü başarısız olan onaylanmış bir aday, guardian sahipliği hâlâ doğruluyorsa geri devredilebilir. Önceden başarılı olmuş düğümler kabul edilen sürümlerini korur. Bu nedenle, daha önceki bir hedef `succeeded` durumundayken ve sonraki hedeflere hiç dağıtım yapılmamışken bir toplu işlem `failed` durumunda olabilir. CLI ve Console, bir takip okuması yapılamadığı durumlarda yetkili uzlaştırma sonucu da dahil olmak üzere bu hedef bazlı sonuçları saklar.

Dağıtım sonrası `uncertain` durumundaki bir makbuz, uzlaştırma canlı kanıtları kontrol edene kadar yeni bir dağıtımı engeller. Uzlaştırma, devri yeniden oynatmadan veya sağlıksız bir uygulamayı onarmadan düğümü gözlemler. Kimlik kanıtlanamazsa işlem belirsiz kalır. Nihai bir sonucu inceledikten sonra kalan düğümler için yeni bir plan oluşturun.

Lider seçimli çoklu denetleyici kümeleri, liderler arasında alıcı tarafı yalıtımı (fencing) gerektirir; bu iş akışı söz konusu yapılandırmada dağıtımı reddeder. Yürütme sahibini yükseltmek, Node sürümlerini değiştirmek veya şema değişiklikleri uygulamak, her biri ayrı olarak doğrulanmış bir geçiş gerektirir. Yerel Console kapsayıcısı, kendi denetleyicisinin yayınlama prosedürünü izler.

### Servis birim dosyasının korunması {#service-unit-file-preservation}

Systemd kurtarma işlemi, kısıtlayıcı bir süreç umask değeri altında bile gözden geçirilmiş servis dosyasının sahibini ve izin bitlerini korur. Özel bir geçici normal dosya yazar, diske boşaltır (flush), özgün kimliği ve içeriği yeniden kontrol eder, ardından dosyayı atomik olarak değiştirir ve dizinini diske boşaltır. Her iki yoldan birinde sembolik bağlantı bulunması veya eşzamanlı bir değişiklik yapılması durumunda bağlantıyı izlemek yerine değiştirmeyi reddeder.
