---
id: "tr/omnitron/backend-handoff"
slug: "/tr/docs/omnitron/backend-handoff"
title: "Backend değiştirme"
description: "Yerleşik sahip uygulama süreçlerini korurken bir kontrol düzlemini değiştirin."
locale: "tr"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "9c5fa5ebfbad2af8"
---

# Backend değiştirme {#backend-replacement}

Yerleşik yürütme (resident execution), backend'i uygulamalara sahip olan süreçten ayırır. `omnitron backend upgrade`, yerleşik sahip uygulama PID'lerini, havuzları, yerel topoloji rotalarını, izleyicileri (watchers) ve disk günlük yakalamayı korurken backend'i değiştirir. Değiştirme sırasında CLI ve Console istekleri duraklar ve sonrasında yeniden bağlanır; bu kesintisiz bir kontrol düzlemi erişilebilirliği değildir.

Yerleşik yürütme POSIX üzerinde isteğe bağlıdır. Yönetilmeyen çalışmayı ve yürütme sahibi ile backend koruyucusu (guardian) için ayrı işletim sistemi servislerini destekler. Eski tek servisli düzen reddedilir: bir alt süreci ayırmak (detach) bağımsız servis sahipliği tesis etmez. Sahibi veya Node çalışma zamanını değiştirmek hâlâ bir uygulama bakım penceresi gerektirir.

Sahip, koruyucu, düğüm topolojisi ve Console terminolojisine görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## Güncelleme mekanizmasını seçme {#choose-the-update-mechanism}

| Amaç | Giriş noktası | Sınır |
| --- | --- | --- |
| Yerel denetim (supervision), Console ve kayıtlı yığınları (stacks) güncelleme | `runtime update prepare` / `apply` | Tüm yerel planı gözden geçirir ve listelenen uygulamalarını yeniden başlatabilir; bkz. [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates). |
| Yerel yerleşik backend'i değiştirme | Yerel denetleyicisi üzerinden `backend upgrade <sealed-dist>` | Sahip ve uygulama süreçlerini korur. Filo (fleet) kendi başlatıcı denetleyicisini güncelleyemez. |
| Uzaktaki yönetilen backend'leri değiştirme | `fleet rollout` veya Console **Nodes → Managed backend updates** | Mühürlü derlemeler (sealed builds) ve CLI ile Console arasında paylaşılan tek bir kalıcı alındı (receipt) kullanır. |
| Daha eski bir bağımsız koruyucuyu önyükleme (bootstrap) | Yerel `backend guardian prepare` ve gözden geçirilmiş `apply` | `kernelHandoff@1` kullanılmadan önce ayrı, nitelikli bir penceredir. Seçili backend'i ve sahibi korur. |
| Bağlaşık (coupled) bir ana makinenin çalışma alanı paketini değiştirme | `fleet upgrade` veya Console **Advanced · workspace source bundle upgrades** | Eski ana makine/uygulama sözleşmesini kullanır ve uygulamaları yeniden başlatabilir. Bağımsız olarak denetlenen ana makineler yönetilen backend yolunu gerektirir. |

Bağlaşık bir arka plan servisinden bağımsız bir sahibe yapılan ilk geçiş hâlâ bir uygulama bakım penceresi gerektirir. Ne bir filo planı ne de bir koruyucu güncellemesi uygulama sahipliğini yeni bir sahip sürecine aktarır.

Yerel bir çalışma zamanı güncellemesi için, `prepare` tarafından kaydedilen her uygulamanın sağlık durumu `apply` ve nihai kabul boyunca kabul tabanı olarak kalır. Yeniden kontrolde daha kötü bir sağlık durumu saptanması, kabul veya süreç değişikliklerinden önce güncellemeyi reddeder ve gözden geçirilmiş planı bozulmadan bırakır. Tek başına daha iyi sağlık durumu gözden geçirme özetini (review digest) değiştirmez. Nesil (generation), yapılandırma, çalışma zamanı rolü ve altyapı kontrolleri yine uygulanır; bir worker rotasyonu hâlâ gözden geçirilmiş nesli veya envanteri geçersiz kılabilir.

Nihai kabul; tüm rolleri, uygulama hazırlık durumunu, kaynak izlemelerini, korunan başlatmaları, Console'u ve yerel altyapıyı tek bir gözlem süresi sınırı altında kapsar. Geçici başlangıç hazırlığı, çakışan sahiplikten ve bilinmeyen bir sonuçtan farklıdır. Zaman aşımına uğramış veya kaybolmuş bir gözlem, onaylanmamış alındıyı korur; başka bir yeniden başlatma olmadan tam olarak gözlemlenmiş hizmet veren bir adayı kabul etmek için `runtime update reconcile <digest>` kullanın. Kurtarma kararı ve komutlar için bkz. [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates).

Yerel servis kurulumu, backend RPC hazır olmadan önce döner. Gözden geçirilmiş başlangıç gözlemi sırasında JSON `status`, `DAEMON_UNAVAILABLE` ve yapılandırılmış bir yokluk nedeni (`stopped`, `stale`, `silent` veya `unknown`) bildirir. İlk üçü paylaşılan süre sınırı içinde beklemede kalır; bilinmeyen aktarım (transport) hataları ve çakışan kimlikler kabulü durdurur. Eksik RPC hiçbir zaman başarı veya başka bir sahip başlatma izni olarak değerlendirilmez.

Mevcut `main` üzerinde soğuk başlatma (cold startup), Console oluşturma sürecini açık CLI komutlarıyla aynı yaşam döngüsü servisi üzerinden yönetir. Gözden geçirilmiş plan, geçici kurtarma backend'inin başka bir sürüme sahip olduğu durumlar dahil olmak üzere, güncelleme için hedef Console'u ve geri yükleme için tam önceki Console'u seçer. Önceden devre dışı bırakılmış bir Console devre dışı kalmaya devam eder. Çalışma zamanı güncellemesi, rekabet eden bir `webapp start` başlatmak yerine bu sonucu gözlemler. Sıcak backend devirleri (warm backend handoffs) hizmet veren Console'u korur. Kurtarma işlemi farklı bir sürümden Console varlıklarına ihtiyaç duyduğunda, soğuk başlatıcının `coldConsoleProtocol: 1` bildirmesi gerekir. Kurtarma, adayı durdurmadan önce bu yeteneği ve korunan Console yapıtını (artifact) doğrular; desteklenmeyen daha eski bir başlatıcı, alındıyı ve süreçleri inceleme için hazır bırakır.

Kurtarma, backend hiçbir zaman hazır hale gelmediğinde de çalışmalıdır. `xec update local-stage`, mühürlü bir onarım CLI'sini seçmeden veya hizmet veren bir backend gerektirmeden derler ve kurar. Bu CLI, kendi çalışma zamanını etkinleştirmeden daha eski bir tam alındıyı kurtarabilir. macOS üzerinde dar kapsamlı bir kurtarma yolu; boş, boştaki, sahiplenilmemiş bir aday sahibi, koruyucusunu, seçili yapıtı ve yerel süreç kanıtlarını bağımsız olarak doğrular. Servislerini durdurmadan önce bu ayrılan (retiring) sahibi kaydeder, ardından özgün planın geri yüklemesini kullanır. Yaşayan bir backend, uygulama, worker, bekleyen işlem veya bilinmeyen süreç kimliği bu yolu reddeder. Alındı hiçbir zaman elle düzenlenmez ve normal hizmet veren backend kurtarma kontrolleri geçerliliğini korur.

Yerel güncelleme yedekleme kabulü, backend değiştirme ve geri yükleme boyunca kalıcı yerel alındıyı takip eder. Zamanlamalar, ayrı bir serbest bırakma bildirimi olmaksızın nihai (terminal) bir alındı kalıcı hale getirildikten sonra devam eder. Bilinmeyen yedekleme işlemleri kaynak taleplerini korur; tamamlanmış bir çalışma zamanı güncellemesi bunları çözmez.

Çalışan güncelleme aracının bu sözleşmeyi uyguladığını doğrulayın ve bağımsız olarak gözlemlenen çalışma zamanı rollerini inceleyin; bir yapıtı yalnızca hazırlamak veya kurmak onu etkinleştirmez.

## Sahip uyumluluğu {#owner-compatibility}

Uyumlu bir RPC zarfı (envelope), uyumlu yaşam döngüsü davranışı anlamına gelmez. Mühürlü bir backend gerektirdiği sahip sözleşmelerini beyan eder; sahip ise uyguladığı sözleşmeleri bildirir. Mevcut `stackControl@1` sözleşmesi kalıcı yığın niyetini (durable stack intent), kabul çitlerini (admission fences) ve onaylanmış süreç sonlandırmayı içerir. Yığın durdurma ve başlatma kabulü, eski iç içe adlara sahip korunan uygulamalar dahil olmak üzere aynı tam yığın önekini kapsar. İzleme (watch) ve kurtarma, üst yığını çitlenmiş (fenced) durumdayken böyle bir uygulamayı yeniden başlatamaz.

İsteğe bağlı `executionScopes@1` sahip sözleşmesi, bu kalıcı mekanizmayı `{ project, stack, application? }` için yeniden kullanır. Özel Netron işlemleri `inspectExecution`, `stopExecution` ve `enableExecution`, bir uygulama durdurma işlemini kendi başlatma nesline ve üst yığın revizyonuna bağlar. Bir alt çit (child fence), sahip yeniden başlatmasından sağ çıkar; üst öğeyi etkinleştirmek onu temizleyemez. Alt öğeyi sürdürmek, gözlemlenen niyet revizyonunu gerektirir. Kurulu yığın kurtarması, herhangi bir süreç başlatmadan önce ayrı olarak çitlenmiş bir alt öğeyi reddeder. Daha eski sahipler, RPC veya kurtarma durumu değişikliklerinden önce reddedilir.

Bu sözleşme bir sahip ilkelidir (owner primitive). Genel adlandırılmış `stop` işlemi, bu kalıcı alt çiti işlemeden mevcut yürütmeyi kontrol etmeye devam eder; önyükleme kurtarmasından sonra dışlama (exclusion) sözü vermek için kullanılmamalıdır. Ayrıca tek bir uygulamayı çalışma ağacı ile bir sürüm arasında geçirmek için bir Console veya CLI seçicisi yoktur. Bunu etkinleştirmek, bir backend güncellemesinden bağımsız olarak bir sahip geçişi gerektirir. Sahibi eski sürüme düşürmeden önce alt çitleri açıkça uzlaştırın (reconcile): eski bir sahip bunları anlamaz.

İsteğe bağlı `stoppedStackReconciliation@1` sözleşmesi, açık bir yerel yığın başlatmasının, kaynağı ister seçili bir sürüm ister kayıtlı geliştirme yapılandırması olsun, durdurulmuş bir yığının tam uygulama grafiğini uzlaştırmasına olanak tanır. Sahip; mevcut üst revizyonu, her bir korunan nesli ve canlı süreç tutamaçlarının (handles) yokluğunu doğrular. Eski kaynak izlemelerini iptal eder ve yalnızca seçili grafikte bulunmayan kayıtları emekliye ayırır. Günlükler, sürüm arşivleri, altyapı ve diğer yığınlar bozulmadan kalır. Durdurma ve uzlaştırma tek bir devam eden yürütme sınırını paylaşır; paralel bir başlatma yığını yeniden açamaz.

Denetleyici, mevcut SQLite sürüm seçimini kalıcı durdurma çitinin arkasında işler. Başarısız bir yazma, kaybolan yanıt veya izleyici hatası, yığını inceleme ve açık yeniden deneme veya geri alma için çitlenmiş bırakır. Otomatik önyükleme/sürdürme korunan kayıtları asla emekliye ayırmaz. Bu sözleşme backend devri için isteğe bağlıdır; daha eski sahipler değişmemiş yığın üyeliğini desteklemeye devam eder ve denetleyici seçimi değiştirmeden önce bir grafik değişikliğini reddeder. Sahibin kendisini güncellemek hâlâ bir uygulama bakım penceresi gerektirir. Bkz. [yerel bir yığının uygulamalarını değiştirme](./releases.md#changing-a-local-stacks-applications).

Etkinleştirmeyi planlamadan önce **adayın CLI'sini** `backend upgrade <sealed-dist> --check` ile çalıştırın. Bir koruyucuya devretmeden veya backend'i boşaltmadan önce seçili örneğin sahip kimliğini ve sözleşmelerini doğrular. Kontrol bir devir hazırlamadan önce tekrar çalışır ve aday, kontrolü devralmadan önce sahibini bağımsız olarak doğrular. Yetenek beyanı olmayan daha eski bir sahip yeni bir gereksinimi karşılayamaz. Sürüm uyuşmazlığı da reddedilir; daha büyük bir sürüm numarasının geriye dönük uyumlu olduğu varsayılmaz.

`backend status --json`, `execution.ownerCapabilities` alanını açığa çıkarır. Eksik bir alan backend'in bu sözleşmeleri bildirmediği anlamına gelir; boş bir nesne ise sahibinin hiçbir sözleşme duyurmadığı anlamına gelir. `handoffSupported: true` aktarım mekanizmasını tanımlar, gelecekteki her backend ile uyumluluğu değil. Gerekli bir sözleşme eksikse, mevcut backend'i çalışır durumda tutun ve uygulama envanteri, hazırlık bütçeleri ve geri alma ile kontrollü bir sahip geçişi hazırlayın. Reddi hiçbir zaman etkin dosyaları değiştirerek veya bildirilen bir yeteneği değiştirerek atlamayın.

Aday ön kontrolünün (preflight) 30 saniyelik bir süre sınırı vardır. Hatalar; çalışma zamanı karması (hash), alt PID, geçen süre, son bildirilen yükleme aşaması, çıkış durumu ve sınırlandırılmış stderr ile birlikte yapılandırılmış bir `BACKEND_PREFLIGHT_*` kodunu korur. CLI JSON, Netron üzerinden taşınan aynı hata ayrıntılarını saklar. Bir yükleme ilerleme mesajı yalnızca tanılama amaçlıdır: kabul için hâlâ başarılı bir protokol yanıtı gerekir. `not-reported` aşamalı bir zaman aşımı, geçerli bir ilerleme alınmadığı anlamına gelir; belirli bir nedeni kanıtlamaz veya adayı etkinleştirmeyi haklı çıkarmaz.

Sıcak bir güncelleme, hizmet veren backend ve koruyucusu üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `--check --json`, denetleyici kimliğini, etkin yapılandırma özetini (digest) ve tam yedekleme denemelerini içeren salt okunur bir kabul döndürür. Kurtarma `pending` durumundayken bilinen bir sahip olunan yedeklemeyi inceleyebilir; hazır sertifikası yayınlamaz, işi iptal etmez veya emekliye ayırmaya yetki vermez. Bilinmeyen sonuçlar, geri yüklemeler ve yabancı işlemler incelemeyi engellemeye devam eder.

Tek başına bir `backend upgrade` anlık bir işlemdir: o çağrıda taze bir kabul alır. Ayrı bir `--check` bir incelemedir, kaydedilmiş bir onay değil. Filo ve local-sync planları, gözden geçirilmiş kabullerini çağrılar boyunca korur.

Kabulün uygulanması, yedekleme işlem günlüğünün karşılaştır-ve-değiştir (compare-and-set) revizyon kontrollerini kullanır. Tamamlanmış, gözden geçirilmiş bir deneme yeniden oynatılmadan gözlemlenir. Yeni bir deneme veya değişen etkin revizyon taze bir plan gerektirir. Boşaltma sonrasında denetleyici kontrol noktasını (checkpoint) dondurur ve kayıt defterini, etkin tanımları, çözümlenmiş altyapı bildirimlerini ve yerel kimlikleri, yürütme ortamını, sahip iznini ve uygulama envanterini inceleme ile karşılaştırır. Aday, emekliye ayırmadan önce yerel altyapıyı tam olarak bu dondurulmuş kontrol noktasına göre denetler. Kaybolan bir hazırlık onayı (prepare acknowledgement) yeniden denenmez: devam etmeden önce özgün bileti ve kontrol noktasını inceleyin.

## İlk geçiş {#first-transition}

Bir güncelleme planlamadan önce `omnitron backend status --json` komutunu çalıştırın. `mode: coupled`, backend'in worker'larına doğrudan sahip olduğu anlamına gelir. Bu canlı fork'lar ve thread'ler, yaşam döngüleri değiştirilmeden başka bir üst sürece aktarılamaz. **İlk geçiş, kontrollü bir uygulama yeniden başlatması gerektirir.** Yükseltme komutu, herhangi bir boşaltma (draining) veya durdurma işlemi yapmadan önce eski (legacy) bir daemon'ı reddeder.

Onaylanmış bir bakım penceresi sırasında mevcut yapılandırmayı, proje kayıtlarını, çalışan envanteri ve önceki derlemeyi koruyun. Aşağıdakileri mevcut daemon yapılandırmasıyla birleştirin; kimlik doğrulama veya erişim ayarlarını değiştirmeyin:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Dizin daemon kullanıcısına ait olmalı, `0700` iznine sahip olmalı ve Unix soket yolları için yeterince kısa olmalıdır (üretilen en uzun soket yolu 100 bayta sığmalıdır). Kontrol noktaları ve soketler `0600` iznini kullanır. Yapılandırma serileştirilebilir olmalıdır; çalıştırılabilir hook'lar uygulama bootstrap modüllerine aittir.

Mühürlenmiş (sealed) bir backend yapıtından başlayın ve uygulama sağlığını, hazırlık durumunu, alt PID'leri, havuz üyeliğini ve kayıtlı çalışma zamanı bütünlüğünü doğrulayın. Uygulama bootstrap worker'ları, uygulamanın kurulu Omnitron adaptörünü ve Titan örneğini kullanarak backend'in bağımlılık ağacından bağımsız biçimde DI kimliğini korur (sınıf modülü girişleri ayrıca `afterCreate(app, RootModule)` içinde yüklenen tam `RootModule` kurucusunu alır ve güvenilir sahipler `@omnitron-dev/omnitron/storage-bootstrap` üzerinden atanmış tek-sahiplikli (single-claim) depolama yürütücülerini bağlar). Uyumsuz veya eksik bir adaptör açık bir hatayla reddedilir.

## Derleme ve mühürleme {#build-and-seal}

Derleme ve test işlemlerini ayrı bir checkout veya hazırlık (staging) dizininde gerçekleştirin. Canlı bir uygulamanın altındaki bağımlılıkları asla yeniden derlemeyin. Kaynak ağacı temiz olmalı ve backend geçerli bir `BUILD.json` dosyası içermelidir.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Dondurucu (freezer), kurulu çalışma zamanı bağımlılık kapanışını ve mevcut Node çalıştırılabilir dosyasını örnek hesabına ait yeni bir ağaca kopyalar (Node 22 ikilisini koruyup mevcut bir kök dizinle birleştirmeyi reddederken numaralandırılmış paketleri 4 yönlü eşzamanlılıkla kopyalar), yapıt içindeki paket bağlantılarını yeniden yazar ve dosya karmalarını `RUNTIME.json` dosyasına kaydeder. Kurulum betikleri, paket yükseltmeleri veya ağ işlemleri gerçekleştirmez. İsteğe bağlı `package=compiled-package-directory` argümanları açıkça derlenmiş çalışma alanı paketlerini seçer; sürümleri kurulu bağımlılık grafiğiyle eşleşmelidir. Geri alma (rollback) için mevcut mühürlenmiş yapıtı saklayın. Paket Console içeriyorsa eksiksiz çıktısı `webapp/dist/index.html` konumunda bulunmalıdır; kısmi bir `webapp` dizini reddedilir. Başsız (headless) paketler bu dizini hariç tutar. Kurulu bir yapıtı sonradan değiştirmek yerine ön ucu mühürlemeden önce dahil edin.

Bu sürümü başlatırken yapıtın kendi Node çalıştırılabilir dosyasını ve CLI'ını kullanın:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Kalıcı kurulum ve soğuk başlatma {#permanent-installation-and-cold-start}

`backend upgrade`, backend'i boşaltmadan önce hem aday sürümü hem de geri alma sürümünü örneğin kalıcı deposuna kurar. Her dizin, `$OMNITRON_HOME/runtime/releases/` altında tam SHA-256 değeriyle adreslenir. Kopyalama işlemi çalışan bir sürümü asla taşımaz veya üzerine yazmaz. Kopyalanan Node çalıştırılabilir dosyası, backend ve bağımlılık kapanışı yayımlama ve yürütme öncesinde yeniden doğrulanır; farklı içeriğe sahip mevcut bir dizin reddedilir.

Başlatma seçicisi (startup selector), tam SQLite dayanıklılığına sahip mevcut daemon durum deposunu kullanarak `runtime/state.db` içinde işlemsel (transactional) olarak saklanır. Mevcut sürümü, önceki sürümü, seçici revizyonunu ve ayrı olarak sabitlenmiş bir başlatıcı (launcher) sürümünü kaydeder. Münhasır bir kurulum kirası (lease), eşzamanlı yükselticileri veya seçicileri engeller; ölmüş bir kurucunun kirası kurtarılabilir. Soğuk başlatma, daemon başlatılana kadar bu kirayı paylaşarak sürüm seçimi ile PID dosyası arasındaki yarış durumunu (race condition) kapatır.

İlk başarılı yükseltmeden sonra kararlı giriş noktasını kullanın:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Farklı bir `OMNITRON_HOME` için başlatıcı, o örneğin `runtime/bin` dizininde bulunur ve örnek yolunu korur. Seçilen sürümü takip eder ve o sürümün kendi Node'unu kullanır. Normal ayrılmış (detached) ve ön plan başlatma yolları da seçiciye uyar. Eksik, değiştirilmiş veya uyumsuz bir seçili yapıt hata olarak değerlendirilir; hiçbir zaman örtük olarak bir kaynak checkout'a geri düşülmez.

Ön plan başlatma, daemon sürecini çalışır durumda tutarken başlatma sonrasında kurulum kirasını serbest bırakır. Seçilen çalışma zamanına yönlendirme yapan bir başlatıcı, o süreci bekler ve çıkış durumunu korur. Yerel CLI doğrulaması; ayrılmış başlatmayı, kurulu ön plan başlatmayı ve RPC kapatma ile halihazırda çalışan bir daemon'a yönelik tekrarlanan çağrılar dahil olmak üzere başka bir çalışma zamanından yönlendirmeyi kapsar.

Backend ve yürütme sahibi durdurulmuşken bir kurulumu hazırlamak için:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` yalnızca kopyalar ve doğrular. `select`, çalışan bir backend veya sahibi, tamamlanmamış bir etkinleştirmeyi ve uyumsuz bir geçiş dönüşümünü reddeder. Çalışan yerleşik bir kurulum için `upgrade` kullanın. Bir sürüm seçmek eski bir devir (handoff) kontrol noktasını yeniden oynatmaz: normal bir soğuk başlatma mevcut proje kayıt defterini ve yapılandırmayı okur. Mevcut uygulamalara sahip canlı bir sahip ise başlatma uzlaştırması yerine hâlâ doğrulanmış kurtarma gerektirir.

Etkinleştirme niyeti emekliye ayırma öncesinde kalıcı hale getirilir; seçici yalnızca genel hazırlık ve uygulama kimliği kontrollerinden sonra kesinleştirilir (commit). Koordinatör ölürse veya yayımlama başarısız olursa tamamlanmamış etkinleştirme soğuk başlatmayı engeller. `backend recover`, ikinci bir denetleyici başlatmadan halihazırda hazır olan bir halefi doğrulayıp onaylayabilir; aksi takdirde backend'in bulunmadığını ve sahip envanterinin değişmediğini kanıtladıktan sonra doğrulanmış geri alma sürümünü geri yükler. Bu durum sırasında yönetimsel tanılama ve kurtarma işlemleri kararlı başlatıcı üzerinden erişilebilir kalır. Başarılı bir etkinleştirmeden sonra, kanıtlanmış yönetim sürümü kurtarma önyüklemesi (recovery bootstrap) haline gelir; başarısız bir aday sürüm bunun yerini alamaz. Daha sonraki bir eski sürüme geri alma işlemi de bu yetkin yönetim sürümünü korur.

`execution/active-backend.json` bir tanılama makbuzu olarak kalır. Kurulum veritabanı ise başlatma seçicisidir. Otomatik sürüm silme işlemi yoktur: seçili sürümü, geri alma sürümünü, başlatıcı sürümünü ve bir sahip veya uygulama tarafından hâlâ kullanılan tüm yapıtları koruyun. Özellikle, kalıcı bir backend kurmak halihazırda çalışan bir sahibi orijinal yapıtından taşımaz.

## Arka ucu değiştirin {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check`, istekleri boşaltmadan hem aday hem de geri alma (rollback) yapılarını doğrular.
Korunan altyapı mevcut olduğunda (tutulan project-checkout
ağ geçidi nesilleri dahil), değiştirme işlemi mevcut bir koruyucuya (guardian) yetki devretmeden önce ve kullanımdan kaldırma (retirement) öncesinde dondurulmuş kontrol noktasına karşı **hem** aday hem de geri alma
devralmasını doğrular; kapsayıcı (container) ile eş (peer) retlerini
tiplendirilmiş sorun kodlarıyla (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`) ayırt eder. Değişmemiş, tamamen eşleşen ve çalışmakta olan bir tahsis üzerinde başlatma sonrası kabul sırasında
`probe-pending` (hâlâ sağlıklı bir nesil üzerindeki bayatlamış veya başarısız yerel yoklama),
hemen başarısız olmak yerine gözlem süresi dolmadan kabulü erteler. `omnitron backend select <sha256> --check`,
dağıtım ve dönüş çalışma zamanlarını, çift yönlü
migrasyonları ve canlı soğuk başlatma (cold-start) altyapı önizlemelerini tek bir salt okunur
incelemede (`returnCheck`) doğrulamak için ek olarak (`--schema-plan` ile uyumsuz olan) `--check-return <selected-sha256>` seçeneğini destekler;
doğrudan soğuk A→C değişiminin desteklendiği durumlarda `directPairRestartProtocol: 1` değerini ve sahip değişimi öncesinde
yeni bir teslimat veya alındı incelemesine ihtiyaç duyan kullanıcı servisi denetleyicisi tarafından yönetilen uygulamalar için `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) alanını raporlar.
`omnitron --json backend install`, yönetimsel alıcı kurulumlarında `receiverRetentionProtocol: 1` değerini raporlar ve
kopyalama öncesi rezerv kontrolleri kopyalamadan önce reddettiğinde `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`) olayını yayınlar. Etkinleştirme, kullanımdan kaldırma öncesinde doğrulamayı tekrarlar. Değiştirilen veritabanı migrasyon dosyaları varsayılan olarak reddedilir. Uyumlu bir ana şema genişlemesi, aşağıda açıklanan ayrı ve kesin planı gerektirir. Bir değiştirme işlemi ayrıca genel girişi (public ingress) açmadan önce mevcut migrasyon günlüğünü Omnitron'un paylaşılan Kysera çalıştırıcısı üzerinden inceler. Bekleyen, değişmiş veya onaylanmamış bilinmeyen migrasyonlar hazırlık (readiness) durumunu reddeder; bu kontrol hiçbir zaman geçmiş oluşturmaz veya migrasyon uygulamaz. Sağlama toplamı (checksum) olmayan eski kayıtlar `omnitron migrate verify --daemon` tarafından açıkça doğrulanmamış olarak kalır. Bir migrasyonu ayrı olarak uygulamak, yapı uyumluluk kontrolünü atlamaz.

Değiştirme işlemi şu sınırlar üzerinden ilerler:

1. Etkin SSH oturumlarını, dosya aktarımlarını, işlem hatlarını ve sürüm derlemelerini reddedin. Kabul edilmiş RPC çağrılarını, özellik (property) işlemlerini, Netron görevlerini ve altyapı mutabakatını yanıtları tamamlanana kadar boşaltın.
2. Aday ve geri alma yapılarını doğrulayıp kurun; yerel kapsayıcı kimliğini ve teknik özelliklerini doğrulayın. Proje sahipliğini, yeniden deneme geri çekilme (retry backoff) süresini, izleme yapılandırmasını ve uygulama kimliklerini özel bir kontrol noktasında yakalayın.
3. Metrik yoklamasını ve uyarı değerlendirmesini duraklatın. İstenmiş tüm alt örneklerin toplanmasını tamamlayın ve kabul edilen yığını kalıcı olarak kaydedin. Halihazırda işlenmekte olan uyarı işlerinin tamamlanmasını bekleyin. Bu adımlar başarılı olduğunda, ilk mutasyonuna izin vermeden önce yeni denetleyici iznini (grant) kaydedin. Sahip (owner), yazma ve onay işlemlerinde epoch değerini kontrol eder.
4. Yalnızca arka uç servislerini kullanımdan kaldırın. Sahip, uygulamaları çalıştırmaya ve günlükleri yakalamaya devam eder.
5. Adayı başlatın ve mevcut altyapıyı devralın. Aday hazır olduğunda genel RPC'yi açın ve metrik yoklamasını sürdürün.
6. Genel hazırlık durumunu, sahip kimliğini, epoch değerini, uygulama PID'lerini, başlangıç zamanlarını ve yeniden başlatma sayılarını doğrulayın. Kullanımdan kaldırmayı ancak bundan sonra tamamlayın.

**Devir işlemi kullanımdan kaldırmadan önce zaman aşımına uğrarsa.** Hizmet veren arka uç yoklamaya devam eder.
Tamamlanmamış bir etkinleştirme için `omnitron --json backend installation` komutunu,
sahip ve uygulama nesilleri için ise `omnitron --json status` komutunu kontrol edin.
`omnitron --json metrics` son işlenen yazmayı, kuyruktaki örnekleri ve
bu süreçte düşürülen örnek sayısını gösterir.

`0f4b697b` veya sonraki bir sürümden derlenmiş hizmet veren bir arka uç, 30 saniyelik süre sınırında neyi beklediğini raporlar. Örneğin, `child metric sampling` bekleyen bir çekme işlemini, `metric storage flush` kalıcı hale getirme işlemini ve `writing the firing delivery receipt` bir uyarı gönderildikten sonraki veritabanı yazma işlemini tanımlar. `pendingSamples` ve `writing` o andaki metrik kuyruğunu gösterir. Bir bildirim hâlâ teslim edilirken metriklerin kalıcı hale getirilmesi tamamlanabilir. Daha eski derlemeler tüm bu beklemeler için tek bir metrik zaman aşımı bildiriyordu.

Bir havuz, devir sonrasında normal geri dönüşüm (recycling) politikası kapsamında bir işçiyi (worker) değiştirebilir. Önce aktarım sırasında yakalanan envanteri karşılaştırın. Daha sonraki bir PID değişikliği için, sahip günlüğündeki işçi kimliğini geri dönüşüm nedeni (örneğin, `max_lifetime`) ve çıkış koduyla eşleştirin.

Başarısız olan bir aday durdurulur ve önceki yapı yeni bir epoch altında başlatılır. Geri alma, eski bir izni yeniden kullanmaz. Kimliği veya envanterin korunduğunu kanıtlayamamak, hangi süreçlerin sonlandırılacağını veya yeniden başlatılacağını tahmin etmek yerine otomatik kurtarmayı durdurur.

Bir kapsayıcı oluşturmadan önce başarısız olan bir servis, yerel Docker incelemesi kapsayıcının bulunmadığını doğruladığında başarısız durumunu aktarabilir. Kontrol noktası bu yokluğu istenen servisten ve hatasından ayrı olarak bağlar; aday bunu tekrar doğrular ve başarısızlığı korur. Erişilemeyen bir Docker arka plan programı, yokluk kanıtı değildir. Daha önce gözlemlenmiş bir kapsayıcının eksik olması, değişen kapsayıcı kimliği/özellikleri veya bu kanıttan yoksun eski bir kontrol noktası yine de aktarımı reddeder. Devir işlemi altyapıyı onarmaz veya başarısız bir servisi sağlıklı hale getirmez.

### Daha eski bir bağlama alındısını doğrulayın {#historical-mounts}

Bazı eski arka uçlar bağlamaları (mounts) Docker tarafından döndürülen sırada kaydediyordu.
Devir sırasında aday, tutulan her kapsayıcıyı bir kez kontrol eder. Kanonik
karşılaştırma farklılık gösterirse, aday önceki tam
alındıyı aynı gözlemlerle orijinal sıralarında karşılaştırabilir.
Servisler arasında karşılaştırma biçimlerini karıştıramaz veya alternatif sıralamalar deneyemez.

Bir eşleşmeden sonra izleyici kanonik karşılaştırmalar kullanır. Kurtarma için orijinal
onayı saklar ve dönüşte kaynakları tekrar kontrol eder. Gerekli
kanıt eksikse devir durur. Değiştirilmiş bir ağ geçidi dosyası ayrı bir
[gözden geçirilmiş yapılandırma güncellemesi](./releases.md#prepare-gateway) gerektirir. Çalışan bir
kapsayıcı tek başına işçilerinin hangi yapılandırmayı yüklediğini kanıtlayamaz.

## Arka uç çökmesi sonrası kurtarma {#recovery-after-a-backend-crash}

Mühürlü bir yerleşik arka uç, sahip soketinin yanında `execution/recovery.db` konumunda özel bir kurtarma günlüğü tutar. Arka plan programı SQLite deposunu `synchronous=FULL` ile yeniden kullanır. Sahiplik kayıtlarını değiştirmeden önce önceki sertifikayı kalıcı olarak geçersiz kılar; başarısız bir yazma işlemi mutasyonu reddeder. Son anlık görüntü tanılama için özel olarak erişilebilir kalır ancak hiçbir zaman güncel bir kurtarma sertifikası olarak kabul edilmez.

Her beş saniyede bir, sakin durumdaki bir arka uç; giriş trafiğini boşaltmadan, kapsayıcı sağlamadan veya uygulamaları duraklatmadan sahibini, proje kayıt defterini ve altyapı kayıtlarını okur. Yalnızca tamamlanmamış yürütme mutasyonu veya yaşam döngüsü işlemi olmayan kararlı bir nesli yayınlar. Etkin SSH oturumları, aktarımlar, işlem hatları ve derlemeler sertifikasyonu engeller. Değişmemiş anlık görüntüler yeniden yazılmaz. `execution.recovery`, nedeni ile birlikte `pending`, `ready` veya `unavailable` durumunu raporlar; bekleyen bir işlem uygulama sağlığı arızası değildir.

Çökmüş bir arka ucu mevcut sertifikasından geri yüklemek için kontrol noktası olmadan `omnitron backend recover` komutunu çalıştırın. Bu komut; canlı bir denetleyiciyi, tamamlanmamış bir etkinleştirmeyi, doğrulanmamış veya farklı seçilmiş bir yapıyı, dışarıdan değiştirilmiş bir proje kayıt defterini, değişmiş bir sahip/denetleyici iznini veya kayıtlı uygulama envanterindeki herhangi bir farklılığı reddeder. Altyapı devralması, genel hazırlık durumundan önce gerçek kapsayıcı teknik özelliklerini kontrol eder. Kurtarma işlemi yeni bir çitlenmiş izin (fenced grant) alır ve planlı bir güncellemeyle aynı doğrulanmış değiştirme yolunu kullanır; uygulama başlatmayı veya migrasyonları asla yeniden oynatmaz.

Bir mutasyon sırasındaki çökme kurtarmayı sertifikasız bırakabilir. Sertifikadan sonra bir uygulamanın yeniden başlatılması da dahil olmak üzere değişmiş bir süreç envanteri de otomatik devralma yerine mutabakat gerektirir. Araştırma yapmak için raporlanan nedeni ve özel günlüğü kullanın; kontrolün geçmesini sağlamak için yaşayan bir sahibi durdurmayın. Kurtarma işleminin kendisi iznini hazırladıktan sonra kesintiye uğrarsa, çalışma zamanı kurulumu `omnitron backend recover /absolute/private/handoff-ID.json` için açık devir kontrol noktasını kaydeder.

Ek hedefli kurtarma ve yükseltme kontrolleri:

- **Sertifikalı aday geri alması:** bir aday arka uç, son envanter kontrolü başarısız olmadan önce kendi
  kurtarma sertifikasını zaten yayınladıysa,
  `omnitron backend recover <checkpoint> --certified-candidate --check` ve
  `--review <sha256>` ile geri almayı önizleyin ve uygulayın.
- **Soğuk mevcut durum kurtarması:** gözden geçirilmiş bir yazıcı `unconfirmed` beklemesi altında çıktıktan sonra
  `omnitron backend installation --recovery` (`userServiceBinding`) çıktısını inceleyin ve
  `omnitron backend recover --current-state --check` ile ardından
  `--review <digest>` komutunu kullanarak kurtarmayı gözden geçirin.
- **Koruyucu kontrol noktası ve önceden kontrol edilmiş yükseltme:** mevcut bir kurtarma kontrol noktasından
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` ile bir koruyucu değişimi hazırlayın
  veya kaydedilmiş bir kontrol dosyasına bağlı bir yükseltmeyi
  `omnitron backend upgrade <dist> --from-check <file>` ile yürütün.
- **İlerleme raporlama, yeniden doğrulama ve otomatik yerel senkronizasyon:** `omnitron --json runtime update` sırasında
  stderr üzerinde satır sonuyla ayrılmış ilerleme olaylarını akışa almak için
  `OMNITRON_UPDATE_PROGRESS=1` ayarlayın. Değişmemiş bir yerel
  geliştirme kapsamı için `pnpm exec xec update local-auto --status` ve
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (kapanma/başlatma sırasında
  `code: 'execution-busy'` ile geçici `pending` kurtarma sertifikaları için
  her iki tarafta da 60 saniyeye kadar bekler; önceki bir `--dry-run` işleminden gelen doğrulanmış kurulu çalışma zamanını
  ve eşleşen hazırlanmış planı yeniden kullanır, denetleyici doğrulayıcısını kendi paketinden çözerken
  denetleyiciyi Turbo aracılığıyla artımlı olarak derler, açıkça izin listesine alınmış derleyici ortam değişkenleri için
  `OMNITRON_DEV_BUILD_ENV` değerine uyar ve kabul sonrasında temizlik işini `runtime/accepted-cleanup.json` dosyasında
  kayıtlı ayrılmış bir arka plan işçisine devrederken `runtime/local-updates/` içindeki eski rol referanslarını yalnızca
  kesintisiz bir kabul edilmiş sahip devirleri zinciri boyunca serbest bırakır),
  checkout ağ geçidi yeniden başlatma kurtarmasından önceki bir yerel arka uca köprü kurarken
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) veya ana makine yükseltmeleri için
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` (`verifyManagedBoot` işlevinin
  yerleşik yeniden başlatmalar boyunca kurulu alındıları, yürütülebilir dosyaları, altyapıyı ve sürüm ağaçlarını yeniden kanıtladığı
  `xec host-operator --user-pair` ile hazırlanmış Linux kullanıcı yöneticisi `kind: 'user'` yerleşik devirleri dahil) kullanın.
- **Studio ve Flows geri alma uyumluluğu:** bir denetleyiciyi
  daha eski mühürlü bir sürüme geri almadan önce `shared/controller-journal-formats.json`
  (`studioProviders: 1`) dosyasını kontrol edin ve etkin Studio ekip turlarını, eşzamanlı
  bağdaştırıcı oturumlarını ve eş akış aktarımlarını boşaltın veya çitleyin; bir
  günlük biçiminden daha eski olan bir denetleyici daha yeni oda veya akış aktarımı kayıtlarını güvenli bir şekilde yeniden açamaz.

Günlük tek başına bir işletim sistemi denetleyicisi kurmaz veya sahip/ana makine arızasından kurtarma garantisi vermez. Yönetilmeyen mod, arka ucun öldüğünü kanıtladıktan sonra kurtarmayı başlatmak için hâlâ bir operatöre veya harici denetleyiciye ihtiyaç duyar.

## Bağımsız işletim sistemi gözetimi {#independent-os-supervision}

`executionHost.enabled` etkinleştirildiğinde `omnitron service install --prepare`, işlemleri durdurmadan veya işletim sistemi hizmetlerini yüklemeden `runtime/supervision-plan` altında incelenebilir bir plan yazar. Plan, özel çalışma zamanı yapılandırmasını ve her iki hizmet tanımını içerir. Çalışan bir arka uç için hazırlık aşaması, o anki kurtarma sertifikasını gerektirir ve ortamını o işlemden alır. Bekleyen bir sertifika için 15 saniyeye kadar bekler ve yayımlayıcının ilerleyebilmesi için denemeler arasında kurulum kirasını serbest bırakır. Her deneme kabul kontrollerini yineler; sertifika hem mevcut arka uç PID'si hem de seçili çalışma zamanı ile eşleşmelidir. Süresi dolan bir bekleme somut ret nedenini raporlar ve kısmi bir plan yayımlamaz. Bu bekleme hiçbir zaman işlemleri durdurmaz veya kurtarma doğrulamasını atlamaz. Kurulum, duraklama boyunca hazırlanan ortamı kurulum yapan kabuğun değerleriyle değiştirmek yerine korur. Etkin ve yönetilmeyen bir sahip, işletim sistemi hizmet sahipliğini yerinde değiştiremez: `omnitron service install` öncesinde kontrollü bir ilk kapatmayı tamamlayın. Kurulum, çalışan bir arka ucu veya sahibi örtük olarak durdurmak yerine reddeder.

Varsayılan plan her iki rolü de seçili çalışma zamanına sabitler. Farklı bir kurulu sahip hazırlamak için `omnitron service install --prepare --owner-runtime <sha256>` komutunu kullanın. Standart yapıt doğrulayıcı; mühürlü baytlarını, yerel uyumluluğunu ve yürütme yeteneklerini seçili arka uca karşı denetler. Plan her iki özeti kaydeder ve her rolü kendi yürütülebilir dosyasından oluşturur; kurulum aynı sahip ve seçili arka uç özetleri ile hizmet kapsamını gerektirir. Bu, oluşturulan hizmet dosyalarını düzenlemeden açıkça nitelendirilmiş bir kurtarma kombinasyonuna izin verir. Uygulama veya veri şeması uyumluluğunu garanti etmez: kaynak izleme sınırlamaları da dahil olmak üzere bunları ayrı olarak doğrulayın.

Örneği durdurduktan sonra, farklı bir kurulu sahibi veya yeni seçilen arka ucu incelemek için `omnitron service install --prepare` komutunu yineleyin. Hazırlık; kayıtlı planın yapısını, örneği, yürütme dizinini, hizmet kapsamını ve yerel rol kimliklerini doğrular. Hazırlık yapan kabukta karşılık gelen değişkenler bulunmasa bile, gizli anahtarlar dahil kayıtlı özel ortamı birebir kopyalar. Geçersiz bir kayıtlı veri reddedilir; hazırlık onu kabuk varsayılanlarıyla değiştirmez. Kurulumdan önce yeni planı inceleyin. Açık bir hazırlık bu bağlamaları kaydedene kadar kurulum, değiştirilmiş sahip veya arka uç seçimlerini reddetmeye devam eder.

Hazırlık ve kurulum, çalışma zamanı işlem kilidini paylaşır. Kurulum ayrıca launchd işlerinin kaldırılmış olmasını veya systemd birimlerinin kuyrukta bekleyen işi olmadan etkin dışı olmasını gerektirir ve etkin dosyaları yazmadan önce işlem kanıtlarını yeniden denetler. Bilinmeyen işletim sistemi sorgu sonuçları kurulumu reddeder. Planlı bir sahip bakım penceresi için önce hazır bir kurtarma sertifikası, bekleyen işlemi olmayan hazır bir koruyucu ve oturmuş bir çalışma zamanı seçimi şartı arayın; bir sertifika, devir tamamlanmadan önce hazır duruma geçebilir.

Bir sahip bakım penceresi için her uygulama yığınını `stack stop <project> <stack> --keep-infrastructure --dry-run` ile inceleyip durdurun, ardından aynı modu inceleme özetiyle çalıştırın. Bu işlem; veritabanlarını, önbellekleri, diğer yığın kapsayıcılarını, sahipliği ve seçili sürümleri korurken uygulama devam ettirmeyi kalıcı olarak devre dışı bırakır ve izleyici/kurtarma başlatmalarını engeller. Yerel sahip hizmetlerini kapatmadan önce işlemin sonlandığını ve düğüm başına düşen her onay kaydını doğrulayın. Plan altyapının erişilebilir kalmasını gerektirdiğinde bunun yerine tam yığın durdurma uygulamayın. Korunan kapsayıcılar tek başına uygulama veya veri şeması kurtarma güvenliğini kanıtlamaz; tam sürümleri ve alan kurtarmasını ayrı olarak doğrulayın. Yeni sahip doğrulandıktan sonra, incelenen sürümleri açıkça başlatın ve sağlık durumlarını kontrol edin. Bir arka uç veya sahip yeniden başlatması, bakım durdurmasını sessizce geri almamalıdır.

Sahip, macOS'ta `dev.omnitron.owner` veya Linux'ta `omnitron-owner.service` içinde çalışır. Mevcut daemon hizmeti, tüm arka uç nesillerinin sahibi olan bir koruyucu çalıştırır. CLI ile aynı değiştirme ve sertifikalı kurtarma işlevlerini kullanır. CLI yükseltmeleri ve kurtarma işlemleri bu koruyucunun özel Unix soketi üzerinden devredilir; böylece kabuktan başlatılan bir halef, işletim sistemi gözetiminden kaçamaz. Seçili arka ucun özel kontrol kimliği, gözetmen aramasından önce örnek ana dizinini belirler; özel bir genel soket hiçbir zaman çağıran kabuğun varsayılan örneğine yönlendirilmez. Kurtarma işlemi örneği doğrulanmış denetim noktasından veya sertifikalı günlükten alır ve yürütme dizinini denetler. Bir koruyucu, başka bir örneğin yükseltmesini veya kurtarmasını reddeder. Hiçbir genel HTTP uç noktası bu soketi dışarıya açmaz.

Periyodik bir koruyucu sağlık denetimi bir operatör işlemini temsil etmez. Bu salt okunur denetim tamamlanırken bir komut, en fazla on saniye boyunca kabul rezervasyonu yapabilir. İkinci bir komut, etkin kurtarma veya kapatma reddedilir. Kabul mekanizması işe başlamadan önce yalıtım kontrollerini yineler. Zaman aşımına uğrayan bir komut daha sonra asla yürütülmez ve `operationPending` rezerve edilen komutu içerir. Düzeltme koruyucunun içinde yer alır: yalnızca arka ucu değiştirmek, daha eski bir koruyucunun kabul davranışını güncelleyemez.

Yönetilen sahibi kabul etmeden önce arka uç; yerel launchd/systemd ana PID'lerini, koruyucu üst işlemini ve Linux'ta ayrı sahip/arka uç cgroup'larını doğrular. Yalnızca yapılandırma veya ortam bayrakları yalıtımı sağlayamaz. Hizmet giriş noktaları çalışma zamanını içe aktarmadan önce sabitlenmiş yapıtlarını doğrular. Arka uç adayları koruyucunun işlem grubunda kalır; sahip ve uygulama işlemleri kendi ayrı hizmetlerinde kalır.

Bir arka uç çökerse, koruyucu onu yalnızca sertifikalı bir denetim noktasından veya kaydedilmiş kesintiye uğramış bir etkinleştirmeden geri yükler. Koruyucu çökerse, işletim sistemi onu yeniden başlatır ve aynı sahiplik kontrolleri uygulanır. Kurtarma yeniden denemeleri sınırlı geri çekilme (bounded backoff) kullanır ve durum kanıtlanamadığında nedeni korur. `omnitron service status`, arka uç kullanılamıyorken bile koruyucu tanılamalarını okur; özel `execution/supervisor.log`, `supervisor-state.json` ve `backend-startup.log` dosyaları temel kanıtları sağlar. Yaşayan ancak doğrulanmamış bir arka uç hiçbir zaman otomatik olarak çoğaltılmaz veya sonlandırılmaz.

Sahip hizmeti, aynı ana bilgisayar önyüklemesinde bir çökmeden sonra kasıtlı olarak yeniden başlatılmaz. Bazı klasik uygulamalar ayrı işlem grupları kullanır; dolayısıyla yeni bir sahip, selefinin tüm işlemlerinin yok olduğunu varsayamaz. Kalıcı bir onay kaydı; temiz kapatmayı, yeni bir ana bilgisayar önyüklemesini ve belirsiz sahipliği birbirinden ayırır. Sahip kurtarmasından önce hayatta kalan işlemleri uzlaştırın; yalnızca onay kaydını değiştirmek uzlaştırma değildir. Normal `omnitron down` hem hizmetleri hem de uygulamaları durdurur ve `omnitron up` bunları yeniden başlatır. Yalnızca arka ucu kapsayan işletim sistemi yeniden başlatmaları, sertifikalı bir denetim noktası mevcut olduğunda uygulamaları korur.

Sistem kapsamı için, root olmayan örnek sahibi olarak `omnitron service install --scope system --prepare` ile hazırlık yapın, ardından bir yöneticinin incelenen birim dosyalarını raporlanan yollara kurmasını sağlayın. Sistem birimleri bu hesabı açıkça adlandırır. Uygulama çalışma zamanını root olarak hazırlamayın veya gizli anahtarları birim ortam yönergelerine kopyalamayın. Özel gözetim kaydı gerekli çalışma zamanı ortam değerlerini korur; birim tanımları yalnızca örnek yolunu taşır.

### Mevcut bir Linux düğümünü taşıma {#migrating-an-existing-linux-node}

Bağlı bir daemon, uygulama işlemlerinin sahibidir. Bağımsız sistem hizmetlerine ilk geçişi, kontrollü bir uygulama yeniden başlatması gerektirir. Sonraki **arka uç** değiştirmeleri sahibi, uygulama PID'lerini ve çalışma zamanı bağımlılık bağlamalarını korur. Sahibin kendisini değiştirmek ise yine bir bakım penceresi gerektirir.

O düğümün Node yürütülebilir dosyasını ve kurulu bağımlılıklarını kullanarak mühürlü bir kopya hazırlayın. Hiçbir şeyi durdurmadan önce uygulama önyükleme okuyucularını, operasyonel sağlığını, özel soket izinlerini, yerel gözetmen kimliğini ve kayıtlı ortamını doğrulayın. Eski yapılandırmayı, birim tanımlarını, proje kayıtlarını ve çevrimiçi SQLite yedeklerini saklayın; çalışan kurulumun yanında yeni sahip/arka uç birimlerini ve somut bir geri alma prosedürünü hazırlayın.

Bir sahip değişimi ayrıca her iki yönde de soğuk uygulama kurtarma kontrollerini gerektirir. Aday ve geri alma için gerçek proje kayıtlarına, yapılandırma girdilerine ve seçili arşivlere karşı standart sürüm kabulünü çalıştırın. Çalışan bir uygulamanın koruduğu başlatma tutamacı, bu girdiler değiştikten sonra yeni bir sahibin o sürümü yükleyebileceğini kanıtlamaz. Tek başına başarılı arka uç devir kontrolleri bu kurtarmayı nitelendirmez. Bakım penceresinden önce bildirim kaymalarını giderin; kurtarma sırasında özet doğrulamasını atlamayın.

Önyükleme alt işlemleri ve havuzlar uygulamanın bildirilen `cwd` değerini kullanır, bu yoksa proje dizinine geri döner. Kalıcı dosyalar oraya veya açıkça yapılandırılmış bir veri dizinine aittir; asla mühürlü sahip çalışma zamanına ait değildir. Bu sınırı gerçek alt işlemlerle doğrulayın; değişmemiş bir paket özeti, kurulu bir çalışma zamanı ağacına yapılan beklenmedik yazmaları mazur göstermez.

Mevcut örnek hesabını, ana dizinini ve uygulama bağımlılık bağlamalarını koruyun. Root sahipliğindeki eski bir kurulumu başka bir hesaba geçirmek ayrı bir taşıma işlemidir: uygulama dosyalarını, kimlik bilgilerini ve kapsayıcı erişimini etkileyebilir. Otomatik `service install --prepare` akışı, yeni sistem kurulumları için root olmayan bir hesap gerektirmeye devam eder. Root sahipliğindeki mevcut bir örneğin yönetici tarafından incelenen taşıması, bu kimliği ve özel kontrol yollarını açıkça korumalıdır; ikinci bir daemon veya paylaşılan soketler için yetki vermez.

Onaylanan bakım penceresi sırasında dosya izlemeyi devre dışı bırakın, uygulamaları zarifçe durdurun, işlemlerinin sonlandığını doğrulayın ve ardından eski daemon'ı devre dışı bırakın. Yerleşik yürütmeyi etkinleştirin, mühürlü çalışma zamanını seçin ve bağımsız olarak gözetlenen iki hizmeti kurun. Sahibi arka uçtan önce başlatın. Başka bir düğüme geçmeden önce özgün uygulama envanterini, operasyonel sağlığı, hazır kurtarma sertifikasını, ayrı yerel cgroup'ları ve kalıcı günlük teslimini doğrulayın.

İşlem başlatmayı ve alan hazırlığını ayrı planlayın. Bir akış işleyicisi, eksiksiz bir gözlem penceresini yeniden oluştururken çevrimiçi olabilir; sağlıklı bir bağlantı veya çalışan bir PID, çıktılarının kullanılabilir olduğunun kanıtı değildir. Kabul bütçesini iş yükünün gerçek veri gereksinimlerine, başlatma gecikmesine ve örnekleme sıklığına göre belirleyin. Örneğin, beş dakikalık bir girdi penceresi sınırda bir tam dakika daha gerektirebilir. Genel bir dört dakikalık sağlık zaman aşımı, gereksiz bir geri almaya zorlar ve o girdide ikinci bir boşluk yaratır.

En son bekleyen denetimi, nedenini ve geçen bekleme süresini kaydedin. Daha sonraki başarılı bir bağlantı, tanılamada önceki bir soket hatasının yerini alır; asıl engel alan sağlığı olduğunda o eski hatayı raporlamayın. Özgün sağlık sonucunu koruyun ve geçene kadar bağımlı çıktıları bekletin. Veri penceresi uyarısını temizlemek için asla tamlık uydurmayın, kaçırılan bir tahmini yeniden oynatmayın veya sağlıklı bir toplayıcıyı tekrar tekrar yeniden başlatmayın. Geri alma doğrulamasına da aynı hazırlık gereksinimlerini dahil edin. Çalışma zamanı geri yüklemesi başarılı olmuş ancak veri hazırlığı bekliyorsa, bu durumları ayrı ayrı raporlayın ve bakım kaydını kapatmadan önce kurtarmayı doğrulayın.

Geri alma işlemi hizmet sahipliğini, yapılandırmayı ve korunan çalışma zamanını geri yükler. Öncelikle yeni sahibin ve uygulama işlemlerinin durduğunu kanıtlamalıdır. Yeni yazılan günlükleri, çoğaltma onaylarını ve uygulama verilerini koruyun: bunların üzerine geçiş öncesi bir SQLite anlık görüntüsünü geri yüklemeyin. Başarısız geçişin çalışma zamanını ve yürütme günlüklerini tanılama için saklayın.

Uzak uygulama dağıtımı; oturmuş, mühürlü ve yönetilen bir arka ucu seçili çalışma zamanı, yerel koruyucu üst işlemi ve ayrı sahip/arka uç cgroup'ları üzerinden tanır. Bayat bir seçim veya uyumsuz bir işlem reddedilir. Bağlı `fleet upgrade` iş akışı, herhangi bir uygulamayı durdurmadan veya yeniden bağlamadan önce bağımsız olarak gözetlenen bir düğümü reddeder. Kayıtlı uzak yönetilen arka uçlar için `fleet rollout`, yerel gözetmen için ise `backend upgrade <sealed-runtime>/packages/0/dist` komutunu kullanın. Uygulamalar tarafından hâlâ referans verilen framework paketlerini koruyun.

## Mevcut migrasyonlarda sağlama toplamı meta verileri {#checksum-metadata-on-existing-migrations}

Mevcut bir yordamsal migrasyona bildirilmiş bir sağlama toplamı eklemek, şema işlemini değiştirmez. Soğuk seçim ve arka uç değiştirme tarafından kullanılan ortak uyumluluk denetimi, bu değişikliği yalnızca tüm migrasyon dosya ve klasörleri değişmeden kaldığında ve bu sabit sağlama toplamı özellikleri çıkarıldıktan sonra kayıt defterinin yürütülebilir sözdizimi birebir aynı olduğunda kabul eder. Adlar, sıralama, içe aktarılan `up`/`down` bağlamaları ve SQL migrasyon referansları değişmeden kalmalıdır. Dinamik girdiler, değiştirilmiş gövdeler, kancalar, fazladan deyimler ve hâlihazırda bildirilmiş bir sağlama toplamının değiştirilmesi reddedilir. İnceleme, kayıt defterlerini içe aktarmadan veya migrasyon kodunu çalıştırmadan ayrıştırır.

Daha eski bir guardian, kayıt defterinin tamamını bayt bayt karşılaştırmaya devam eder. Aday CLI, herhangi bir boşaltma işlemi başlatmadan önce bu kısıtlamayı açıklar. Seçili arka ucu, yürütme sahibini ve uygulama süreçlerini koruyarak `migrationChecksumMetadata: 1` özelliğine sahip bir guardian yüklemek için [mevcut guardian geçişini](#updating-the-guardian) kullanın. Ardından `backend upgrade --check` komutunu ve gözden geçirilmiş arka uç geçişini tekrarlayın. Bu işlem bir sahip değişikliği gerektirmez; diğer sahip yeteneği değişiklikleri ayrı bir bakım işlemi olarak kalır.

Bu uyumluluk denetimi tarafından hiçbir migrasyon geçmişi satırı yeniden yazılmaz veya devralınmaz. Geçmişteki null sağlama toplamları, özgün yürütme zamanları da dâhil olmak üzere bilinmeyen olarak kalır. Daha eski bir kayıt defterine geri alma işlemi sağlama toplamı bildirimlerini kaldırabilir ancak veritabanına kaydedilmiş sağlama toplamlarını hiçbir zaman silmez. Söz konusu eski çalışma zamanı bu bildirimleri doğrulayamayabilir; bu durum yeni bir bütünlük kanıtı olarak raporlanmamalıdır. Değiştirilen SQL/şema ise hâlâ aşağıdaki ayrı şema planını gerektirir.

## Uyumlu şema genişletme {#compatible-schema-expansion}

Şema değişiklikleri ve arka uç değiştirme ayrı işlemlerdir. `omnitron backend schema prepare` çalışan birincil sunucunun veritabanını okur ve özel bir plan kaydeder; `omnitron backend schema apply` ise normal Omnitron migrasyonlarıyla aynı Kysera danışma kilidi altında bu planı uygular veya devam ettirir.

Etkin başlatıcı bu komutlardan önceki bir sürüme aitse doğrulanmış adayı doğrudan çağırın: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Yalnızca bir yapıt yüklemek, onu seçmez veya çalışan başlatıcıyı güncellemez. Başarılı bir arka uç etkinleştirmesinin ardından kararlı başlatıcı, seçilen sürümü kullanır.

Hazırlık öncesinde, mevcut migrasyon kayıt defterini korurken şema genişletme protokolü 1'i destekleyen bir uyumluluk köprüsünü etkinleştirin. Bağımsız servisler için guardian'ı şema planlarını anlayan bir sürüme güncelleyin. Her iki adım da yürütme sahibini ve uygulama süreçlerini korur. Uyumluluk protokolüne sahip olmayan eski bir arka uç reddedilir.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Hazırlık aşaması, mühürlü adayı arka uç olarak seçmeden veya çalıştırmadan yükler. Omnitron 0.4.13 sürümünden itibaren, arka uç devriyle aynı güncel sahiplik incelemesini kullanır: veritabanı incelenirken bilinen, yerel olarak sahip olunan bir yedekleme devam edebilir. Bu inceleme ne yedeklemeyi iptal eder ne de kurtarmayı onaylar. Şemayı uygulamak yine de güncel bir boşta kurtarma sertifikası gerektirir; tek başına hazırlık hiçbir DDL işlemine yetki vermez. Plan; her iki tam çalışma zamanı karmasını, örneği, gerçek PostgreSQL veritabanı ve şema kimliğini, değişmemiş migrasyon gövdelerini, sıralı kayıt defterini, kesin yeni sağlama toplamlarını, mevcut geçmişi ve korunan sahibi tanımlar. Veritabanı parolası içermez. Yalnızca adayın gözden geçirilmiş politikasında geriye dönük uyumlu genişletmeler olarak açıkça bildirilen migrasyonlar uygun sayılır. Tek başına yeni bir dosya adı yeterli değildir. Yayımlanan 0.4.13 politikası; çoğaltma alındı sonuçlarını, metrik geçmişini, küme kiralamalarını ve null değer alabilen ardışık düzen kabul kayıtlarını kapsar. Her aday desteklediği genişletmeleri `schema-expansion-policy.ts` içinde bildirir. Çalışma zamanı geri alma işlemi eklemeli sütunları ve verilerini korur. Gözden geçirilmiş istekleri veya kurtarma geçmişini silmek için yıkıcı bir down migrasyonu çalıştırmamalıdır. Korunan geri alma çalışma zamanını, genişletilmiş şema ve genel DTO projeksiyonu karşısında doğrulayın.

Uygulama aşaması canlı örneği ve seçimi yeniden doğrular. DDL'yi yürütmeden **önce** kesin uyumluluk alındısını kalıcı olarak yayımlar, ardından Kysera'nın kilitli bağlantısı üzerinden geçmişi tekrar denetler. Veritabanı kilidi alma süresi kilit başına beş saniye, tekil deyimler ise altmış saniye ile sınırlandırılmıştır; engellenmiş bir veritabanı sınırsız bir şema beklemesi yerine hata üretir. Koordinatör kesintisi onaylanmış bir plan bırakabilir: aynı `apply` komutunu yeniden çalıştırın. Kesinleşmiş eklemeler kayıtlı sağlama toplamlarından tanınır ve yeniden oynatılmaz. İlgisiz geçmiş değişiklikleri, sapma, eksik tanımlar veya farklı bir veritabanı işlemi durdurur.

Arka plan programı günlüğü artık yeni içerik sağlama toplamlarını Kysera'nın null değer alabilen sağlama toplamı sütunu aracılığıyla saklar. Mevcut adlar, zaman damgaları ve bilinmeyen eski sağlama toplamları değişmeden kalır; bu işlem eski kaynak kodu geriye dönük olarak onaylamaz. Salt okunur inceleme hiçbir zaman bu sütunu oluşturmaz. Migrasyon kurulumu sırasında Kysera, mevcut kilidini tutarken bu sütunu ekler. Dağıtılmış günlük ve kilit kimliği korunur.

Bir uyumluluk çalışma zamanı, gelecekteki migrasyon geçmişini yalnızca özel bir alındı kendi değişmez yapıtıyla, özgün migrasyon gövdeleriyle, veritabanı kimliğiyle ve gözlemlenen her gelecek sağlama toplamıyla eşleştiğinde kabul eder. Bu, bir migrasyon kesinleştikten sonra ancak koordinatör planı tamamlandı olarak işaretlemeden önce sonlandığında yapılan soğuk yeniden başlatmayı da destekler. Bilinmeyen veya sağlama toplamı içermeyen gelecek satırları reddedilir. Bir uyumluluk çalışma zamanı, kendisine ait olmayan migrasyonları geri alamaz.

`d52ccdde` içeren derlemelerde **Linux storage degraded** uyarısı, birincil sunucuda `018_host_storage_alert` PostgreSQL migrasyonunu ve SQLite düğümlerinde `002_host_storage_alert` migrasyonunu ekler. Genişletme öncesinde, yerel olarak üretilen uyarıları kimliği doğrulanmış bir düğümden alınan olaylardan ayırt edebilen uyumlu bir arka uç çalıştırın. Omnitron korunan yazıcıyı ve kesin migrasyon gövdesini doğrular. Kaynağı belirlenemeyen önceki bir olay geçmişte doğrulanmamış olarak kalır. Birincil sunucu, yerel alındısında yeni şemayı her iki mühürlü çalışma zamanına bağlar. Bir SQLite düğümü migrasyonunu başlangıçta uygular ve yerel geçmişi bozulmadan bu uyumlu arka uca dönebilir.
[Ana makine depolama tanılamaları](./diagnostics.md#host-storage-health)

Korunan köprüye dönmek için `backend upgrade <bridge-dist> --schema-plan <same-plan>` komutunu kullanın. Şema genişletilmiş olarak kalır. Hem yükseltme hem de geri alma, uygulanan planı ve veritabanını yeniden doğrular; `--schema-plan` genel bir uyumluluk geçersiz kılma bayrağı değildir. Geri alma gereksinimi devam ettiği sürece planı, alındıyı, alındı dizinini ve her iki mühürlü sürümü saklayın.

Omnitron 0.4.13 sürümünden itibaren, durdurulmuş bir yönetilen örnek aynı uygulanmış kanıtları kullanarak yüklü bir çalışma zamanını seçebilir:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Veritabanı, özel yönetilen ortam aracılığıyla incelenir. Özgün geri alma ikili dosyası sabitlenmiş olarak kalır; düzeltilmiş bir aday, hedefin eksiksiz birincil sunucu ve düğüm migrasyon ağacını korumalıdır. Yayımlanmış onay, veritabanı kimliği, kayıt defteri sırası, sağlama toplamları ve geçmiş yeniden doğrulanır. İnceleme salt okunur PostgreSQL oturumları kullanır. Hiçbir DDL veya yeni onay ima edilmez. Normal durdurulmuş servis gereksinimi ve altyapı incelemesi geçerliliğini korur. Gözden geçirilmiş bilinmeyen bir yedekleme gibi diğer kalıcı biçimler, SQL şeması uyumlu olsa bile daha eski bir arka ucu bağımsız olarak yasaklayabilir.

Uygulama düzeyinde bir geri almanın ardından eklemeli şema zaten kesinleşmiş olabilir.
**Özdeş migrasyon tanımlarına** sahip düzeltilmiş bir aday için, korunan ve uygulanmış plandan yeni bir bağlama hazırlayın:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Hazırlık aşaması özgün mühürlü çalışma zamanlarını, veritabanı kimliğini, kayıt defteri sırasını, migrasyon gövdelerini, sağlama toplamlarını ve eksiksiz yürütme geçmişini doğrular. Özgün taban çizgisini korur; eski bilinmeyen sağlama toplamları bilinmeyen olarak kalır. Yeni bağlamanın uygulanması aynı migrasyon kilidini alır ve gözden geçirilmiş genişletme zaten tamamlanmışsa hiçbir DDL gerçekleştirmez. Tamamlanmamış bir plan önce devam ettirilmelidir; yeni bir migrasyon, değiştirilmiş geçmiş veya yabancı bir geri alma çalışma zamanı reddedilir. Özgün plan ve alındı, denetim ve geri alma için erişilebilir kalır.

Bu iş akışı şu anda birincil sunucu PostgreSQL genişletmelerini kapsamaktadır. Yerel düğüm SQLite geçişleri, yıkıcı şema değişiklikleri, sıralama değişiklikleri ve dağıtılmış migrasyon gövdelerindeki düzenlemeler ayrı bir devreye alma süreci gerektirir. Hiçbir genel Console uç noktası şema planlarını veya yerel yapıtları yürütemez.

## Guardian'ı güncelleme {#updating-the-guardian}

`omnitron backend guardian`, guardian'ı backend seçimi ve execution owner'dan bağımsız olarak yönetir. Desteklenen kullanıcı servisleri ve uygun root sahipliğindeki Linux sistem servisleri için `omnitron backend guardian prepare` bir plan kaydeder ve `omnitron backend guardian apply` bu planı uygular veya sürdürür:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

`guardian prepare` komutuna `packages/0/dist` alt dizinini değil, mühürlü çalışma zamanı kökünü (sealed runtime root) verin. Derlenmiş o dizin `backend upgrade` için girdidir; guardian yükleyicisi kendi dosyalarını çalışma zamanı manifestinden çözümler. İncelenmiş geri alma (reviewed rollback), bu sürümler farklı olduğunda her rolün kayıtlı yapıtını (artifact) kullanır.

`--check` sağlayan bir yönetim çalışma zamanı kullanın. Bu seçenek, hazırlanmış planı okur ve geçişi başlatmadan seçili backend'i, owner'ı, envanteri, bekleyen işlemleri, yerel unit'i ve Linux durdurma sınırını yeniden kontrol eder. Onaylamadan önce `phase: prepared` ve `checked: true` değerlerini inceleyin. Tamamlanmış bir plan, `checked: false` ile önceki makbuzunu (receipt) döndürür; bu güncel bir hazırlık kontrolü değildir. Apply, kurulum kiralaması (installation lease) altında kontrolleri yeniden gerçekleştirir.

Güncel kanıtları inceledikten sonra aynı planı ayrı olarak uygulayın.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Kurulu başlatıcı (launcher) bu komutlardan daha eskiyse adayın `node` yürütülebilir dosyasını ve `packages/0/dist/cli/omnitron.js` dosyasını doğrudan çağırın. Hazırlık aşaması mühürlü yönetim çalışma zamanını doğrular ve kurar, yüklü unit dosyasını ve mevcut owner/uygulama kimliklerini kaydeder ve özel bir plan saklar. Servisleri durdurmaz. Kayıt, kurtarma için özgün gözetim yapılandırmasını ve unit'i içerir; içeriğini yayımlamayın.

Hizmet veren backend, genel soket yolunu kimliği doğrulanmış özel kontrol servisi üzerinden sağlar. Bu yapılandırmayı okumak kurtarma sertifikası gerektirmez. `backupHandoffProtocol: 1` ile plan, geçişin iptal edebileceği yerel sahipliği doğrulanmış kesin yedekleme girişimlerini de kaydeder. Hazırlık ve `--check` bu işlemleri yalnızca inceler. Geri yüklemeler, bilinmeyen sonuçlar ve yerel sahipliği onaylanmamış işlemler engelleyici olarak kalır.

Apply, incelenen referansları olağan backend devrine (handoff) iletir. Hazırlık öncesinde ve eski guardian'ı emekliye ayırmadan önce dondurulmuş kontrol noktasına (checkpoint) karşı geçiş, seçili backend yapıtını ve benimseme (adoption) sözleşmesini yeniden doğrular. Zaten tamamlanmış bir girişim yeniden oynatılmadan gözlemlenir; yeni veya değişmiş bir etkin girişim yeni bir plan gerektirir. Onaylanan yedeklemeler boşaltıldıktan (drain) sonra backend katı kontrol noktasını alır ve bir etkinleştirme niyeti (activation intent) kaydeder. Omnitron ancak bundan sonra guardian'ın yerel işletim sistemi işini durdurur, unit'ini ve özel yapılandırmasını değiştirir ve yeni guardian'ı başlatır. Mevcut backend sürümü yeni bir controller dönemi (epoch) ile geri yüklenir. Owner ve uygulama süreçleri kendi ayrı işlerinde kalır. Backend kontrolü geri yüklenirken CLI ve Console istekleri duraklar.

Hazırlık yanıtı kaybolursa plan, plan kimliğini, çalışma zamanı karmasını (hash), PID'yi, seçim revizyonunu, controller iznini ve yapılandırma özetlerini sabitleyen (iptal durumunda temizlenen) kalıcı bir SHA-256 `prepareBinding` ile `preparing` durumunda kalır. Aynı planı sürdürmek, özgün controller biletini ve eşleşen bağlamayı (binding) gözlemlemek zorundadır; onaylanmamış bir hazırlığı asla tekrarlamaz veya eksik bir yanıttan başarı çıkarımı yapmaz.

Bir plan inceleme beklerken bir havuz (pool) bir worker'ı geri dönüştürebilir (recycle). Salt okunur kontrol, emekliye ayırma öncesinde değişmiş bir envanteri reddederse yeni bir plan hazırlayın ve yeni PID ile envanter kanıtlarını inceleyin. Eski makbuzu koruyun. Geçiş başladıktan sonra meydana gelen bir değişiklik, özgün aşamasının ve kontrol noktasının incelenmesini gerektirir.

Plan kaldığı yerden sürdürülebilir: bir koordinatör kesintisinden sonra aynı `apply` komutunu çalıştırın. Değişmiş unit'leri, farklı bir owner'ı, değişmiş uygulama envanterini veya çakışan bir etkinleştirmeyi reddeder. Tamamlanmış bir plan başka bir süreç başlatmadan özgün makbuzunu döndürür; güncel durum için `omnitron backend status` kullanın. Önceki bir guardian'a dönmek için, onun saklanan mühürlü çalışma zamanı için yeni bir plan hazırlayın. Veritabanı geçişi (migration) yapılmaz ve backend adayı uyumluluk kontrolleri yürürlükte kalır.

Guardian değişimi, yüklü ve bağımsız olarak durdurulabilir bir unit'e sahip kullanıcı launchd/systemd servislerini ve root sahipliğindeki Linux sistem servislerini destekler. Sistem kapsamı için hazırlık aşaması kurulu unit'i, yürütülebilir dosyasını, durdurma yayılımını (stop propagation), kancaları (hooks) ve drop-in dosyalarını kontrol eder. Apply bu özellikleri yeniden kontrol eder ve unit'in hesabını, ortamını ve çalışma dizinini korur. Çitli filo devrinden (fenced fleet handoff) önceki kurulumlar için ayrı bir guardian planı hazırlayın ve inceleyin. Execution owner'ın çalışma zamanını güncellemek hâlâ bir uygulama bakım penceresi gerektirir.

Linux'ta guardian cgroup'unun tamamı yalnızca kayıtlı guardian ve backend'i içermeli, dolu alt dalları (descendants) bulunmamalıdır. Bir ret, göreli grubu ve beklenen/gözlemlenen PID'leri donmuş veya belirsiz grup durumundan ayrı olarak bildirir. Bir sağlık denetimi kök grupta kısa süreliğine başka bir süreç başlatabilir. Hazırlık sırasında ve `applySupervisorTransition` içindeki boşaltma sonrası durdurma sınırı (post-drain stop-boundary) kontrolünde Omnitron, her iki özgün süreç de mevcut olduğunda (`revalidate` geri çağrılı `observeServiceFence`) tam denetimler arasında 1,5 saniyeye kadar bekleyebilir. Guardian unit'ini durdurmadan önce geçici alt süreç çıktıktan sonra aynı süreç ömürlerini doğrular ve owner envanterini, önyükleme kaydını, geçiş planını, seçimi ve etkinleştirmeyi yeniden doğrular (hazırlık, etkinleştirme veya emekliye ayırmayı asla tekrarlamaz). Ret devam ederse bildirilen PID'leri inceleyin. Eksik bir süreç, dolu bir alt dal veya belirsiz bir grup durumu denetimden başarısız olur. İnceleme ve uygulama, unit'i durdurmadan önceki kontrol de dahil olmak üzere mevcut kapsamı derhal kontrol eder.

Çekirdek (kernel), `cgroup.procs` dosyasını sırasız bir süreç kümesi olarak tanımlar ve okuma sırasında bir PID'yi tekrarlayabilir. Okuyucu, ek veya eksik süreçlere yönelik katı reddi korurken sıralamayı ve yinelenen girdileri normalleştirir. Süreç ömürleri, yürütülebilir dosya kimlikleri ve cgroup üyeliği bağımsız olarak iki kez kontrol edilir; normalleştirme bu kontrollerden feragat etmez. Bkz. [Linux cgroup v2 arayüzü](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Kurtarma kontrol noktası izleyicisi, meşgul bir anlık görüntüyü 250 ms sonra bir kez yeniden dener. Bu, ortak beş saniyelik bir periyodun aynı fazında kısa bir metrik boşaltımının tekrar tekrar örneklenmesini önler. Meşgul bir owner asla onaylanmaz: controller nesli (generation), sürmekte olan işlemler ve sahiplik revizyonu yine de uyuşmalıdır. Sürekli meşgul kalan durum `pending` olarak kalır ve izleyiciyi durdurmak zamanlanmış yeniden denemeyi iptal eder.

## Owner kapanış sınırları {#owner-shutdown-boundaries}

Owner güncellemesi, backend devrinden ayrı bir bakım işlemidir. Uygulamaları özel owner kontrol servisi üzerinden boşaltın (drain), PID'lerinin sonlandığını doğrulayın, düzgün (graceful) owner kapanışı isteyin ve yerel servisi kaldırmadan (unload) veya değiştirmeden önce kalıcı temiz makbuzunu bekleyin. Zaman aşımı başarısız bir geçiştir; ikinci bir owner başlatmayın veya bir sonraki ana bilgisayara (host) geçmeyin.

Yeni systemd owner unit'leri cgroup'larını ve `Restart=no` ayarını korurken `SendSIGKILL=no` kullanır. Durdurma zaman aşımı, çözümlenmemiş süreçleri açık kurtarma için bırakır; zorla sonlandırmaya (forced kill) yetki vermez. Mevcut kurulu unit'ler, incelenmiş bir unit güncellemesine kadar eski ayarlarını korur. launchd sonlu işletim sistemi zaman aşımını korur: sonsuz bir sistem kapanış zaman aşımı ayarlamak yerine, işini kaldırmadan önce özel düzgün kapanışı tamamlayın.

Owner kapanış aşamalarını günlüğe kaydeder (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Uygulama durdurma hataları, son süreç yöneticisi sonlandırma girişimini atlamaz. Başarısız herhangi bir uygulama durdurma, yönetici boşaltma, sonlandırma veya kalıcılık adımı temiz bir makbuzu engeller; tekrarlanan kapanış çağrıları bu başarısız sonucu korur. Yerel PID ömürleri ve boş süreç grupları yine de bağımsız olarak doğrulanmalıdır. Genel uygulama `stopAll` çağrısı yöneticiyi kullanılabilir durumda bırakır; yalnızca owner/yaşam döngüsü sonlandırma kapanışını gerçekleştirir. Temiz olmayan bir makbuzu ve yerel günlüğü (journal) koruyun. Kurtarma; kayıtlı owner ömrü, durdurulan uygulama envanteri ve boş işletim sistemi süreç grupları hakkında kanıt gerektirir; yalnızca bir makbuzu değiştirmek asla kanıt değildir. Açık bir mutabakat (reconciliation) kaydederken bu kanıtları ve özgün makbuzu saklayın.

Açık çökme mutabakatı (explicit crash reconciliation), macOS üzerinde launchd'yi ve Linux üzerinde systemd sistem servislerini destekler. CLI, ayrı olarak onaylanmış bir boşaltma öncesinde yerel gözlemi mühürler, ardından tek kullanımlık bir onay (acknowledgment) düzenlemeden önce bunu yeniden doğrular. Hazırlık, kayıtlı tüm önceki owner kimliklerinin yok olduğunun kanıtlanmasını ve canlı bir owner soketinin bulunmamasını gerektirir. Hayatta kalan bir backend/guardian ve soketi mühürlü envanterde kalır; incelenebilir bir plan hazırlanmasını engellemezler. Onay öncesinde, kayıtlı tüm uygulama süreçleri ve soketleriyle birlikte bunların da durdurulması gerekir. Hazırlık asla bir boşaltmaya yetki vermez veya yeni bir owner başlatmaz. Değişim owner'ı, devralınan tanımlayıcı (inherited-descriptor) çekirdek kilidi altında (macOS'ta `lockf`, Linux'ta `flock`) aynı kanıtı kontrol eder. Yardımcı (helper) çıkışı kilidi Node tarafından tutulur halde bırakır; süreç ölümü kilidi eski kilit dosyası silinmeden serbest bırakır. Özgün temiz olmayan makbuz bozulmadan kalır ve kalıcı bir tüketim kaydı, kesintiye uğrayan onay yayımlaması boyunca yeniden oynatmayı (replay) önler.

macOS kanıtları launchd etki alanını ve önyükleme oturumu (boot-session) UUID'sini, PID doğum kimliklerini, gözlemlenen alt süreçleri, tutulan süreç gruplarını ve yürütme dizini Unix soketlerini bağlar. Node olmayan worker'ları da içerir. Ana bilgisayar ve süreç ömrü çitleri kararlı `kern.bootsessionuuid` değerini paylaşır; eski `kern.boottime` metninin değişmesi asla bir yeniden başlatma kanıtı değildir. Kirli bir eski makbuz korunur ve mevcut UUID'ye yalnızca açık mühürlü mutabakat ile bağlanabilir. Temiz eski kapanış makbuzları olağan başlangıç için geçerli kalır; günlük birleştirme karşılaştırılamayan canlı eski yazıcıları korur. Süreç doğumları; günlük kurtarma, yerel owner kanıtları ve dağıtım (rollout) koordinasyonu için ortak bir kimlik sözleşmesi üzerinden UTC olarak toplanır. Eski bir yerel saat kimliği, PID'si hayatta olduğu sürece belirsiz kalır; gözlemcinin saat dilimini değiştirmek süreç ölümünü kanıtlayamaz veya bir güncelleme çitini serbest bırakamaz. Yeni macOS kurtarma planları protokol 2'yi kullanır; bu nedenle daha eski kurtarma araçları UTC kimliğini yanlış yorumlamak yerine bunları reddeder. Böyle bir plan için güncel kurtarma aracını ve owner'ı kullanın; eski bir owner ayrı olarak incelenmiş uyumlu bir kurtarma prosedürü gerektirir. Dağıtım günlükleri, kurallı (canonical) ömrün yanında boş (null) bir eski doğum alanı tutar; böylece daha eski backend'ler geri alma sırasında canlı bir yazıcıyı ihtiyatlı olarak korur. Linux cgroup'larının aksine, süreç grupları gözlemden önce ayrılmış ve üst sürecini değiştirmiş (reparented) kayıtsız bir süreci ortaya çıkaramaz. Kayıtlı grubun tamamını sağlayın ve boşaltmayı bağımsız olarak denetleyin; eksik yerel gözlemler kurtarmayı reddeder. Kurtarma asla süreçlere sinyal göndermez veya tutamaçlarını (handles) devralmaz. Bkz. [CLI kurtarma prosedürü](./cli.md#recover-after-an-execution-owner-crash).

## Owner günlük yönlendirmesini değiştirme {#changing-owner-log-routing}

Güncel Omnitron tarafından oluşturulan bir launchd unit'i, yapılandırılmış stdout'u stderr ile birlikte korur; systemd yerel günlüğü (journal) kullanır. Yollar ve saklama sınırları için bkz. [owner ve supervisor günlükleri](./observability.md#owner-and-supervisor-journals). Önceden oluşturulmuş launchd unit'leri hâlâ `StandardOutPath=/dev/null` içerebilir.

Yalnızca günlüğe kaydetmeye yönelik bir düzeltme için birebir aynı owner çalışma zamanını, Node yürütülebilir dosyasını, argümanları, ortamı ve yeniden başlatma ilkesini koruyun. Kurulu unit'i yedekleyin ve yalnızca stdout hedefini değiştirin. İşi kaldırmadan (unload) önce geri almayı hazırlayın: yalnızca diskteki bir plist dosyasını değiştirmek canlı owner'ın stdout'unu onarmaz. Backend'i ve owner'ı düzgün şekilde durdurun, temiz owner kapanış makbuzunu doğrulayın, düzeltilmiş işi yeniden yükleyin, ardından backend'i ve birebir aynı uygulama envanterini geri yükleyin. Yeni JSON kayıtlarının ve stderr'in hedefe ulaştığını doğrulayın. Başlatma veya uygulama sağlığı başarısız olursa aday işleri düzgün şekilde durdurun ve kaydedilen unit'i aynı sabitlenmiş çalışma zamanıyla yeniden yükleyin. Veritabanlarını ve deney verilerini koruyun; yeni yazmaların üzerine bayat (stale) bir veritabanı anlık görüntüsü geri yüklemeyin. Belirsiz bir owner kapanışı otomatik bir ikinci owner değil, mutabakat gerektirir.

## Uzun ömürlü RPC istemcileri {#long-lived-rpc-clients}

Arka uç ayrıca kopan bir özel soketten sonra yerleşik yürütme sahibine (execution owner) yeniden bağlanır. Her bağlantı; elde tutulan olay imleçlerini, onayları (acknowledgments) veya mutasyonları göndermeden önce soket sahipliğini ve izinlerini yeniden kontrol eder, ardından sahip kimliğini doğrular. Farklı bir sahip hiçbir zaman otomatik olarak devralınmaz. Gözlem yoklaması (observation polling), dört saniyelik istek zaman aşımına sahip kendi aktarımını (transport) kullanır; yavaş bir izleme isteği terk edilmiş yoklamalar biriktiremez veya uzun süren bir uygulama işlemini kesintiye uğratamaz. Onay hatası, gözlem hatasından ayrı bir tanılama (diagnostic) üretir. İlgili işlem başarılı olduktan sonra her ikisi de çözülür.

Eşzamanlı gözlem istekleri aynı bekleyen işlemi paylaşır. Yeniden oynatmayı (replay) etkinleştirmek, halihazırda periyodik bir yoklama çalıştığı için erken dönmek yerine kalıcılık ve onay dahil olmak üzere o işlemin tamamlanmasını bekler. Başarısız bir yazma veya onay işlemi yine de sahip günlüğünde (owner journal) kayıt bırakır ve teslimat tanılamasını tetikler; bir gözlemin tek başına tamamlanması, kalıcı teslimatın (durable delivery) kanıtı değildir.

`createDaemonClient()` tarafından döndürülen istemciler ve filo (fleet) TCP istemcisi, arka uç bağlantısı kesildikten sonraki bir sonraki çağrıda yeniden bağlanır. `client.service(name)` ile alınan servis tanıtıcıları (handles) kullanılabilir kalır: her çağrı servisi mevcut bağlantı üzerinden çözümler. Keşif (discovery), serileştirme (serialization), uzak özellikler (remote properties) ve akış aktarımı (stream transport) yine Netron'un sorumluluğundadır.

Yinelenen veya eşzamanlı `Netron.connect(address)` çağrıları o örnek (instance) üzerinde tek bir kalıcı eş (peer) paylaşır. Açık bir değiştirme (replacement), güncelliğini yitirmiş zamanlanmış bir yeniden bağlanmayı iptal eder. Ayrı sorumlular (principals) veya bağımsız sahipli bağlantılar, benzersiz kimliklere sahip ayrı Netron örnekleri gerektirir.

İkili (binary) aktarım el sıkışmalarının (handshakes) sınırlı bir ömrü vardır. Bağlantı kesilmesi tamamlanmamış bir bağlantıyı anında reddeder; Netron'u durdurmak bekleyen el sıkışmalarını ve yeniden bağlanma zamanlayıcılarını iptal eder. Önceki bir bağlantıdan gelen geç bir kesilme, aynı kimliğe sahip yeni bir ikame eşi (replacement peer) kaldıramaz.

Bağlantı koptuğunda halihazırda gönderilmiş olan bir çağrı, `pendingPacketId` bilgisini de içerecek şekilde anında `TransportLostError` ile reddedilir. Bu bir istek zaman aşımı değil, bilinmeyen bir sonuçtur. **Hiçbir zaman otomatik olarak yeniden oynatılmaz:** yanıtın eksik olması, bir mutasyonun işlenmediğini (commit edilmediğini) kanıtlamaz. Yeniden gönderip göndermemeye karar vermeden önce işlem kimliğini veya mevcut durumu inceleyin. Eski bağlantıya ait canlı akışlar ve referanslar, tüketicileri (consumer) tarafından yeniden açılmalıdır.

Düzenli bir devir (handoff) sırasında, kabul edilmiş işler boşaltılırken (drains) yeni istekler ve görevler açık bir `SHUTTING_DOWN` reddi alır. Zorunlu bir bağlantı kesilmesi yine de bir yanıtın ulaşılamaz kalmasına yol açabilir. Kalıcı günlük ve metrik teslimatı ayrı bir protokoldür: günlükler/giden kutuları (journals/outboxes), veritabanı işlemesi (commit) onaylanana kadar özgün kimlikleri saklar; böylece kayıp onaylar güvenli bir şekilde yeniden oynatılabilir. Bkz. [yakalama, kalıcılık ve yeniden oynatma](./observability.md#capture-persistence-and-replay). Genel RPC çağrıları, canlı akışlar ve rastgele olay işleyicileri, aktarım yeniden bağlanmasından kalıcı teslimat özelliği kazanmaz.

Arka uç değiştirmeye güvenmeden önce uzun ömürlü tüketicileri bu istemciye güncelleyin. Arka ucu güncellemek, başka bir süreçte (process) halihazırda yüklenmiş olan istemci kodunu değiştiremez; ham servis vekilini (raw service proxy) elinde tutan eski tüketicilerin güncellenmiş bağımlılıkla ayrı ve kontrollü bir şekilde yeniden başlatılması gerekir. Özellikle kayıtlı çalışma zamanı bütünlük denetimlerine (runtime integrity checks) sahip uygulamalar için bu bağımlılığı arka uçtan bağımsız olarak sabitleyin (pin).

## Kısa ömürlü soket yoklamaları {#short-lived-socket-probes}

Titan PM, kaldırmayı değerlendirmeden önce eski Unix soket dosyalarını kontrol eder. Canlı bir bağlantı ilk sunucu karşılamasına (greeting), EOF'a veya sınırlı 250 ms zaman aşımına kadar açık kalır; yalnızca eski ve sahipsiz bir yolda açıkça alınan `ECONNREFUSED` kaldırmaya izin verir. Bu, arka uç başlangıcı sırasında elde tutulan bir uygulama karşılamasını göndermeden önce bağlantının anında kapatılmasını önler.

Netron ayrıca bağlantı kapandığında gönderilmemiş bir karşılamayı iptal eder ve yazma sonucunu gözlemler. El sıkışma öncesi beklenen bir kapanma hata ayıklama (debug) olayıdır; açık bir bağlantıdaki yazma hatası ise `connectionId`, aktarım ve `phase: handshake` içeren bir hatadır. Tüm aktarım yazma hatalarını bastırmayın: başarısız olan bir uygulama RPC'si kendi teslimat değerlendirmesini gerektirir.

## Kesintiye uğramış işlem {#interrupted-operation}

Harekete geçmeden önce özgün komutun hatasını ve özel yürütme dizinini kontrol edin. Kontrol noktası (checkpoint) içeriklerini asla yazdırmayın veya yayımlamayın: bunlar çözümlenmiş yapılandırmayı ve ortam değişkenlerini içerir.

| Durum | Eylem |
| --- | --- |
| Genel RPC kapalıyken salt okunur duruma ihtiyaç var | `omnitron --json backend recover /absolute/private/handoff-ID.json --check`, durumu değiştirmeden aşamayı, `previousAdoptionChecked` ve `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` veya `unconfirmed`) değerlerini raporlar |
| Hazırlandı, özgün arka uç henüz emekli olmadı | `omnitron backend abort /absolute/private/handoff-ID.json` onu devam ettirir |
| Arka uç emekli oldu veya aday başarısız oldu; canlı arka uç yok | `omnitron backend recover /absolute/private/handoff-ID.json`, önceki yapıtı (artifact) yeni bir dönem (epoch) ile geri yükler |
| Halef (successor) hazır ancak seçim yayımı kesintiye uğradı | `backend recover` yapıtı, sahibi, dönemi ve envanteri doğrular, ardından mevcut süreci onaylar |
| Geri yüklenen kaynak `ready` yayımlayıp çıktıktan sonra yönetilen macOS kullanıcısı `prepared` bekletmesi | Onaylanmamış bekletmeyi arşivlemek ve aynı sürümle devam etmeyi yetkilendirmek için önce `omnitron --json backend recover --certified-source --check`, ardından `--review <sha256>` |
| Arka uç işaretçisi (marker) ilgisiz bir canlı sürece veya özgün etkin arka uca ait | Kurtarma devralmayı reddeder; inceleyin veya henüz emekli olmamış bir hazırlığı iptal edin |
| Sahip sonlandı, envanter değişti veya kontrol noktası bayat (stale) | Otomatik kurtarma reddedilir; bakım planlamadan önce gerçek uygulama durumunu uzlaştırın |
| Günlük işlemesi (commit) belirsiz | Kurtarma, başka bir dönem hazırlamadan önce kalıcı izni (durable grant) okur |

Kurtarma kontrol noktaları, proje durumunun sürekli güncellenen bir yedeğini değil, belirli bir değiştirmeyi (replacement) tanımlar. İlgisiz yapılandırma veya uygulama değişikliklerinden sonra yeniden oynatılmamalıdırlar.

Önceki arka ucun sahip `prepared` durumundayken çıkış yaptığı yönetilen macOS kullanıcı kurulumlarında, hazırlanmış kaynak kurtarması (prepared-source recovery) `preparedSourceRecoveryProtocol: 1` bildiren bir ikame koruyucu (guardian) gerektirir. Koruyucu değişimi, `bootout` ve `bootstrap` arasında hem çıkış yapmış PID'yi hem de kaldırılmış launchd denetimini doğrular ve `bootstrap` öncesinde `started` kaydını yazar; böylece kesintiye uğramış bir adımı sürdürmek asla yinelenen `bootout` veya `bootstrap` çağrıları yapmaz. Kalıcı bir bekletme (durable hold) altında koruyucu, kayıp bir onayı yeniden denemek yerine yalnızca tam olarak özgün işlenmemiş bileti (uncommitted ticket) iptal eder ve kalıcı `controllerId` değeriyle tek bir ikame bilet ister.

Bir `preparedSource` devrinde kurtarılan altyapıyı doğrularken, donmuş ve zaman aşımına uğramış bir Docker sağlık yoklaması (`exitCode: -1`), yalnızca aynı konteyner kimliği, `startedAt`, çalışan/sağlıklı durum ve kesin olarak ilerleyen zaman damgaları için daha sonraki başarılı bir yoklama (`exitCode: 0`) ile geçersiz kılınabilir. `omnitron backend installation --recovery`, ortam denetimlerini yazıcı (writer) denetimlerinden ayırır ve kesin `stateMismatch` kategorilerini (`readiness`, `probe-identity`, `probe-time`, `state` veya `missing`) raporlar. `--certified-source` devamlılığı sırasında çalışan havuzu (worker pool) rotasyonuna yalnızca uygulama üyeliği, nesiller (generations), izlemeler (watches) ve çalışan sayıları eşleştiğinde ve yerel altyapı devralması yeniden doğrulandığında izin verilir.

## Tanılama ve erişim {#diagnostics-and-access}

`omnitron status --json` çıktısı `execution` alanını içerir; `omnitron backend status --json` ise sahip PID/kimliğini, denetleyici dönemini (epoch), aşamayı, gözlem yaşını ve engelleyicileri raporlar. Eksik bir sahip bağlantısı uygulama durumunu bilinmez hale getirir. Arka uç, bir kontrol kanalı hatasından uygulamaların durduğu sonucunu çıkarmaz. `execution.connection`; `connected`, `unavailable` veya `owner-changed` durumunu, son başarılı gözlem zaman damgasını ve somut bir hatayı raporlar. Beş saniyeden eski bir gözlem, başarısız bir istek dönmeden önce bile kullanılamaz kabul edilir. Uygulama envanteri okunamıyorsa `omnitron backend status` bağımsız kontrol durumu uç noktasını kullanır. Console Ayarlar → Genel bölümü aynı bağlantı bilgisini ve bağımsız denetim koruyucusu (guardian) PID'sini gösterir; durum çubuğu elde tutulan uygulama sayılarını bayat (stale) olarak etiketler ve arka uç erişilebilirliğini bağımsız olarak denetler.

Hem sahip hem de arka uç `df0cf685` içerdiğinde, rutin durum yoklamaları ve devir denetimleri süreç kimliklerini, sağlık durumunu ve olay imleçlerini değiş tokuş eder. Bir uygulamanın son çıktısına yönelik bir istek, kuyruğunu (tail) isteğe bağlı olarak okur. Sıralı yükseltme (rolling upgrade) sırasında eski bir eş tam envanteri kullanmaya devam eder. Sıradan `omnitron logs` komutu ise elde tutulan geçmiş dahil yakalanmış kayıtları okumayı sürdürür.

Sahibin sınırlı canlı gözlem arabelleği 10.000 olay tutar. Bu arabellek kalıcı günlük arşivi değildir. Güncellenmiş sahip/arka uç çiftleri tam uygulama kayıtlarını özel bir SQLite günlüğünde yakalar, ardından yalnızca veritabanı işlemesi (commit) ve dosya projeksiyonu tamamlandıktan sonra kesin kimlikleri ve içeriği onaylar. `capture: legacy-owner`, canlı günlük mesajları 4.096 karakterle kesilebilen eski geçici (volatile) yolu tanımlar; yalnızca arka uca yapılan bir güncelleme bunu onaramaz. Onaylanmamış canlı gözlemler değiştirmeden sonra yeniden oynatılabilir ve arabellek taşması görünür bir tanılama olarak kalır. Kalıcı teslimatı canlı arabellekten bağımsız olarak değerlendirmek için [alım durumunu](./observability.md#interpreting-diagnostics) ve çoğaltma alındılarını (replication receipts) kullanın.

İnsan izleyici (viewer), operatör ve yönetici rolleri ile açık ağ gözlemcisi (mesh observer) kimliği arka uç durumunu okuyabilir. Yapıt etkinleştirmesi yerel yönetici Unix soketini gerektirir. HTTP yöneticileri bu özel kontrol adresini alamaz. Netron, çağıranın kimliği için yöntem ilkesini (method policy) uygular. Yerel CLI, Unix soketi üzerinde işletim sistemi tarafından yetkilendirilmiş yönetici kimliğini kullanır. Console ise HTTP ve WebSocket üzerinde oturum açmış hesabı kullanır. Yürütülebilir yapıt yolları yalnızca yerel yönetim arayüzü üzerinden kabul edilir.

Yerel uygulama topolojisi sahibin içinde kalır. Genel arka uç aktarımları bir güncelleme boyunca yeniden bağlanır. Arka plan hizmetinin (daemon) eski Netron aktarımı üzerinde sunulan uygulama servislerinin doğrudan dış tüketicileri otomatik olarak sahibe yönlendirilmez; yerleşik yürütmeyi etkinleştirmeden önce bu entegrasyonları doğrulayın.

`OMNITRON_HOME=/absolute/instance`, testler veya ayrı yapılandırılmış bir örnek için yalıtılmış bir arka plan hizmeti durum dizini seçer. Console konteynerleri örneğe özgü bir ada ve sahiplik etiketine sahiptir; varsayılan örnek `omnitron-nginx` adını korur. Eski bir konteynerin değiştirilebilmesi veya durdurulabilmesi için yapılandırma bağlaması (mount) aracılığıyla sahipliğini kanıtlaması gerekir. Console'un etkin olmadığı bir örneğin kapatılması hiçbir zaman bir Console konteynerini kaldırmaz. Uygulama yolları ve yığın (stack) altyapısı yeniden eşlenmez; ayrı dinleyiciler ve altyapı yapılandırması yine gereklidir. Bir arka plan hizmetini yalıtmak için kabuğun `HOME` değişkenini değiştirmeyin.

## Yönetilen arka uç filosunu yükseltme {#upgrade-a-fleet-of-managed-backends}

Bağımsız bir denetleyici, bağımsız systemd gözetimine sahip en fazla 128 kayıtlı uzak Linux sunucusuna bir Omnitron arka ucunu dağıtabilir ve etkinleştirebilir. Tüm hedeflerin sabitlenmiş bir SSH ana bilgisayar anahtarına, sağlıklı bir yürütme sahibine ve `kernelHandoff@1` duyuran bir koruyucuya sahip olması gerekir. Denetleyici, sunucuları istenen sırada günceller ve etkinleştirme için bir sonraki sunucuyla iletişime geçmeden önce her devri doğrular. Uygulama süreçleri mevcut sahiplerinde kalır.

Filo planlaması, her düğümde adayın olağan `backend upgrade --check` komutunu çalıştırır. Bu nedenle CLI, Console ve yerel bir yükseltme aynı sahip sözleşmelerini, onaylanmış veritabanı kapsamını ve geçiş (migration) uyumluluk kurallarını kullanır. Bağımsız bir worker kendi SQLite kayıt defterini denetler; bir denetleyici veya kayıtlı worker ise PostgreSQL kayıt defterini de denetler. Uyumlu sağlama toplamı meta verileri, bunu doğrulayabilen bir koruyucu gerektirir. Gerçek şema değişiklikleri hâlâ ayrı veritabanı geçişini gerektirir; filo geçişleri uygulamaz veya bir koruyucu reddini atlamaz. Gözetmen (supervisor), gözden geçirilen planı uygularken adayı ve canlı kimlikleri yeniden doğrular.

Daha eski bir koruyucu için, bakım penceresinden önce yerel Linux üzerinde geçişini doğrulayın. Depo test düzeneğini yalıtılmış bir yerel ana bilgisayarda çalıştırın veya tam hizmet veren ve aday commit'ler ile tam hedef Node sürümünü kullanarak **Qualify a managed backend handoff** iş akışını kullanın. Doğrulanmış yerel kaynaklardan yapılan yeterlilik doğrulaması için GitHub ve npm yayını gerekmez. Sonuç, test edilen kesin yapıtları ve çalışma zamanı rollerini tanımlamalıdır; yalnızca kapsayıcı (container) tabanlı bir test, yerel servis gözetimini doğrulamaz. Test bir uygulamayı başlatır, koruyucuyu değiştirir, sahip kimliğini doğrular ve uygulama istekleri ile günlüklerini denetlerken bir arka uç güncellemesi ve geri almasını uygular.
Tam yerel senaryo önce koruyucuyu yükseltir; ardından bu koruyucu altında arka uç değişimini ve geri almayı, çökme kurtarmasını ve kesintiye uğramış bir koordinatör ile koruyucu geri almasını doğrular. Ayrı `--backend-only` senaryosu ise orijinal koruyucuyu kasıtlı olarak korur ve yalnızca bu daha dar kapsamlı işlemi doğrular.

Aynı yerel test düzeneği, `--owner-roundtrip` ile bir yürütme sahibi değişimini de doğrular. Gözden geçirilen ayak izinin tam olarak kendi özel sayaç uygulamasını içerdiğini ve sahip olunan kapsayıcı bulunmadığını doğrular, ardından olağan özet (digest) bağlı yığın durdurma işlemini kullanır. Aynı işlem, korunan eski arka uç ve aday ile de çalışır; bu düzenek ayrı altyapı koruma uzantısını doğrulamaz. Eski sahibin temiz bir şekilde kapandığını onaylar, genel CLI üzerinden adayı seçer ve benzersiz test işletim sistemi servislerini yeniden başlatır. Yığın, açık bir başlatma komutu verilene kadar durdurulmuş durumda kalmalıdır. Düzenek bu diziyi geri alma için tekrarlar, mevcut geçiş günlüğünü birebir karşılaştırır ve kaydedilen her test sürecinin sonlandığını denetler. Üretici günlüğü, her iki sahip değişikliği boyunca kalıcı SQLite günlük satırlarıyla karşılaştırılır: zaman damgaları ve çok satırlı metinler kayıp veya yinelenme olmadan eşleşmelidir. Her özel Linux sahip/koruyucu servisi, alt süreçleri dahil olmak üzere 2 GiB bellek, bir CPU ve 128 görev ile sınırlandırılmıştır.
Bu senaryo gerçek bir kurulumda uygulamanın duraklatılmasını gerektirir; başarılı bir arka uç devri, sahip değişimini doğrulamaz.

Yürütme sahibi, koruyucu ve hizmet veren arka uç üç farklı çalışma zamanı kullanabilir. Her rolü bağımsız olarak gözlemleyin ve tam kombinasyonu `--initial-guardian` ve `--initial-backend` ile doğrulayın; her ikisi de belirtilmediğinde varsayılan olarak sahip yapıtını kullanır. Geri alma, her orijinal rolü geri yükler. Örneğin, depo kök dizininden:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Aynı sahip değişimi üzerinden bir geliştirme yığınını ve sabitlenmiş bir uygulama sürümünü test etmek için komuta `--application-sdk <installed-package>` ve `--application-sdk-commit <full-sha>` seçeneklerini ekleyin. SHA değerini gözden geçirilmiş uygulama sürümünden alın. Servisleri oluşturmadan önce düzenek, kurulu paket adını, temiz derleme damgasını ve commit'i doğrular. Sonuç, yürütme sahibinin commit'i ve yapıt karması (hash) ile birlikte uygulama çerçevesi commit'ini kaydeder. Bu, denetleyiciden bağımsız olarak yayınlanan bir uygulama SDK'sını destekler.

Ana bilgisayar ve tam Node sürümü için derlenmiş mühürlü, tek kullanımlık yapıtlar kullanın. Düzenek özel uygulama verilerini ve benzersiz launchd/systemd işlerini kullanır. Linux, yalıtılmış sistem servislerini oluşturmak için izin gerektirir. Yerel GitHub yeterlilik doğrulaması, seçilen önceki ve aday sürümlerle sahip değişimini ve geri almayı içerir; ayrı sürümlendirilmiş bir hizmet veren sahibin ise etkinleştirmeden önce tam rol kombinasyonunun doğrulanması gerekir.

MASTER denetleyiciye ihtiyaç duyan bir proje için aynı düzeneği `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json` ile kullanın. Bu, `--owner-roundtrip` ve `--backend-only` seçeneklerinden ayrı bir moddur. JSON dosyasının size ait, normal bir dosya olması, 0600 izinlerine sahip olması ve açık `port` ile `httpPort` değerlerini içermesi gerekir. Ayrı bir geri döngü (loopback) PostgreSQL veritabanı hazırlayın ve URL'sini `OMNITRON_DATABASE_URL` olarak iletin. Senaryo `managedMasterScenario(context)` işlevini dışa aktarır, genel servisler için `context.createClient()` kullanır, alt PID'lerini `context.track(...)` ile kaydeder ve yalnızca doğrulamalar geçtikten sonra `{ success: true }` döndürür. Ortak düzenek, yerel sahip/koruyucu yaşam döngüsüne ve temizliğine sahiptir; senaryo başka bir anonim arka plan süreci başlatmamalı veya geçişleri yinelememelidir. Harici veritabanı/depo düzenekleri çağıranın sorumluluğundadır. Açık bir Unix `DOCKER_HOST` değeri, çakışan Docker bağlam/TLS seçicileri temizlenmiş olarak yerel çalışma zamanına iletilir.

Düzenek işletim sistemi birim dosyaları münhasıran oluşturulur ve kimlik, içerik ve izinlere göre izlenir. Denetlenmiş bir koruyucu planı yalnızca kendi tam değişimine yetki verir; temizleme işlemi değiştirilmiş bir dosyayı reddeder. Bu, kurulum veya geçiş kesintiye uğradığında bile ilgisiz servisleri korur. Bunlar yalıtılmış yeterlilik doğrulama araçlarıdır, alternatif bir üretim etkinleştirme yolu değildir.

Başarısız olan bir erişilebilirlik yoklaması (availability probe); geçiş aşamasını, ayrı HTTP ve sahip-RPC sonuçları ile sürelerini, döndürülen süreç kimliklerini ve gözlemcinin olay döngüsü gecikmesini kaydeder. Çalıştırma çıktısındaki `availability-probe-failed` olayını ve korunan düzenek dizinindeki `probe-failures.jsonl` dosyasını inceleyin. Uygulama ayrıca düzeneğin beklenen günlük kanıtlarındaki yavaş yazma işlemlerini de bildirir. `availability-final` ve korunan `availability-summary.json`, daha sonraki bir aşama başarısız olsa bile yoklama sayılarını saklar. Kesintiye uğramış koordinatör; stdout, stderr ve sonlandırıcı hatasını `coordinator-result.json` dosyasında tutar; 180 saniyelik kontrol noktası bütçesi tam yapıt doğrulamasını içerir. Bir alt süreç hatası, hazırlık yoklaması olarak yeniden denenmek yerine hemen bildirilir. HTTP ve RPC yoklama zaman aşımları değişmeden kalır. Yaşam döngüsü geçişleri başarılı olsa bile bir erişilebilirlik hatası yeterlilik doğrulamasını reddeder; eksiksiz günlük saklama ayrı bir denetimdir.
Tek seferlik kurulum için [koruyucu geçiş prosedürünü](#updating-the-guardian) kullanın. Filo devri yalnızca koruyucu protokolü destekledikten sonra başlar. İlk yönetim çalışma zamanı, daha eski bir koruyucudan desteklenmeyen bir filo devri yapmasını istemek yerine, ayrı olarak doğrulanmış bir yerel yol üzerinden kurulmalıdır.

### Paketi denetleyiciye yayınlayın {#publish-the-batch-to-the-controller}

Filodaki her farklı Linux mimarisi ve tam Node sürümü için aynı temiz Git
commit'ini derleyin ve doğrulayın. Mühürlenmiş dizinleri denetleyicinin daemon
hesabı altında içe aktarın. Bir sürüm hattı bu adımı her varyant için bir kez
gerçekleştirebilir. Birden fazla sunucu tek bir derlemeyi yeniden kullanabilir.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Özel katalog; kaynak commit'i, hedef platformu ve Node sürümünü, çalışma zamanı
SHA-256 özetini, sıkıştırılmış arşiv SHA-256 özetini ve bayt sayısını kaydeder.
Aynı derlemenin tekrarlı olarak içe aktarılması güvenlidir. Aynı commit ve
hedef için farklı bir çalışma zamanı söz konusu olduğunda derleme tutarsızlığının
giderilmesi gerekir. Yayıncı, içerdiği Node ikili dosyasını çalıştırmadan farklı
mimarileri kabul edebilir. Dosya sistemi yollarını yalnızca yerel yayıncı
sağlayabilir.

Alıcı düğüm, arşiv girdilerini çıkarmadan önce doğrular ve mühürlenmiş çalışma zamanı özetini doğrulamadan önce doğrulanan her normal dosyanın izinlerini geri yükler. Servis `umask 077` kullansa bile çalıştırılabilirlik bitleri aynı kalır; alıcı süreç genelindeki maskeyi değiştirmez. Özel kip bitleri, grup veya diğer kullanıcılar tarafından yazılabilir girdiler, doğrulanan arşiv yapısı dışındaki bağlantılar ve sahiplik değişiklikleri reddedilir. Dağıtım ne seçili çalışma zamanını değiştirir ne de bir arka uç başlatır.

### Dağıtın, inceleyin ve etkinleştirin {#distribute-review-and-activate}

Önce kanarya ardından üretim ortamı için gerçek 40 karakterlik commit'i ve
kayıtlı düğüm adlarını yerleştirin. Düğüm argümanı verilmediğinde denetleyici
tüm kayıtlı uzak düğümleri ad sırasına göre seçer. Yerel denetleyicinin kendi
devir prosedürü vardır.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Planlanmış bir zaman penceresindeki doğrulanmış bir paket için dağıtım,
doğrulama ve etkinleştirme tek bir komuttan istenebilir.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

`--stage` seçeneğiyle denetleyici, hizmet veren her çalışma zamanını tam bir
katalog varyantıyla eşleştirir, kayıtlı SSH bağlantısı üzerinden aktarır ve
alıcı kurulumdan bunu doğrulayıp saklamasını ister. Hazırlama (staging) etkin
seçimi korur. `omnitron backend install <runtime>` aracılığıyla zaten kurulmuş
derlemeleri incelemek için `--stage` seçeneğini kullanmayın. Engellenmiş tek
bir hedef, tüm planın etkinleştirilmesini engeller. Başarılı bir plan; tam geri
alma yapıtını, adayı, geçerli seçim revizyonunu (`preflightSelectionRevision`,
`fleet rollout status` tarafından yazdırılır ve Console'da **Sahip ve geri alma
ayrıntıları** bölümünde gösterilir), arka uç PID'sini, sahibini ve uygulama
envanterini kaydeder.
Ayrıca etkin yapılandırma özetini ve kesin yedekleme işlemi kimlikleri ile
revizyonlarını da bağlar. CLI ve Console, uygulama öncesinde bu iptal izinlerini
gösterir; tamamlanmış yedekleme arşivleri korunur. Denenmemiş bir schema-5 Linux
sistem geçişi doğrudan kurulumla bağımsız olarak tamamlandıysa, bunu
`fleet rollout system-transition observe-external <inboxId> --review <sha256>`
ile mutabık kılın ve eskiyen `pending: 'prepare'` günlük girdisini
`pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`
ile kullanımdan kaldırın.

Console'da **Düğümler → Yönetilen arka uç güncellemeleri → Güncelleme planla**
yolunu açın. Bir katalog commit'i seçin ve sunucuları kanarya sırasıyla seçin ya
da açıkça **Tüm kayıtlı uzak düğümler** seçeneğini işaretleyin. Boş bir seçim
tüm filo için yetki vermez. Dağıtım gerekiyorsa **Denetleyici kataloğundan
hazırla** seçeneğini etkinleştirin. Sunucu bazlı sonuçları inceleyin ve
**İncelenen planı uygula** seçeneğini seçin. Düğümler URL'sindeki
`?rollout=<plan-id>` ile `fleet rollout status <plan-id>` aynı kalıcı işleme
işaret eder. CLI ve Console genel paket durumunu ve her hedefin sonucunu
gösterir. Hazırlık engellenirse, etkilenen hedefi Console'da veya
`omnitron --json fleet rollout status <plan-id>` çıktısındaki
`data.targets[].reason` alanında inceleyin. Neden alanı başarısız olan denetimi
açıklar. Örneğin guardian devam eden bir işlem bildiriyorsa, yeni bir plan
hazırlamadan önce o işlemi inceleyin. Orijinal alındı bilgisi kendi kimliği
altında erişilebilir kalır.

Gelişmiş çalışma alanı kaynak paketi paneli
ayrı bir eski işlemi raporlar.
Her başarılı devrin ardından denetleyici uygulama hazırlığını ve sahip kimliğini
denetler ve bir sonraki sunucuya geçer. Kabul prosedürünüz ayrıca bir çoğaltma
filigranının ilerlemesini, herkese açık bir işlemin başarılı olmasını veya bir
operatörün sonucu incelemesini gerektiriyorsa, kanarya için tek bir plan kullanın.
Kalan sunucular için ikinci bir plan göndermeden önce bu denetimi tamamlayın.
Yönetici oturumları bir dağıtımı hazırlayabilir, başlatabilir ve mutabık
kılabilir. Okuma erişimi operatörlerin ve izleyicilerin ilerlemeyi takip
etmesine olanak tanır. Her sunucu işlemi, başlatan yöneticinin yetkisini yeniden
denetler.

Sağlıklı bir havuz rotasyonu, doğrulamadan sonra bir PID'yi veya envanter
özetini değiştirebilir. Gönderim başlamadıysa yeni bir plan oluşturun ve güncel
kimliklerini inceleyin. Denetim için orijinal alındı bilgisini saklayın. Eskimiş
bir reddetme, bir etkinleştirmenin gerçekleştiğinin veya geri almanın
çalıştığının kanıtı değildir. Gönderimden sonra orijinal kimliği inceleyin.
Hâlâ çalışmakta olan bir işlemi takip edin ve başka bir plan oluşturmadan önce
belirsiz bir sonucu mutabık kılın.

Otomatik kurtarma, halefin kanıtlanmış denetleyici iznini takip eder ve
incelenmiş yapılandırmayı korur. İptal listesi boştur: geri alma, orijinal
incelemeden sonra başlatılan yedeklemeleri iptal edemez. Geri almanın
boşaltılabilmesi için yeni bir etkin denemenin tamamlanması gerekir. İncelenmiş
yedekleme kabulü olmayan geçmiş planlar okunabilir kalır ancak
etkinleştirilemez; geçerli protokol için yeni bir plan hazırlayın.

### Kabul edilmiş bir düğümü geri döndürün {#reverse-an-accepted-node}

Başarıyla kabul edilmiş, sağlıklı bir hedefi yeni bir plan kimliğiyle geri
döndürün. Tam olarak bir düğüm belirtin ve önceki tam kaynak commit'ini
kullanın. Saklanan çalışma zamanı zaten kurulu olduğundan `--stage` seçeneğini
kullanmayın.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Uygulamadan önce JSON çıktısını inceleyin. Tam olarak bir hazır hedef ile
değişmemiş sahip kimliği ve PID olduğunu doğrulayın. `previous` değeri kabul
edilmiş çalışma zamanıyla eşleşmelidir. `candidate` değeri ise ileri yönlü
alındı bilgisinde o düğüm için kaydedilen tam SHA-256 ile eşleşmelidir. JSON
tam özetleri açıkça gösterir.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Hazırlık durumu bozulduysa sonraki güncellemeleri durdurun; seçimi, sahibi ve
envanteri inceleyin. Önce belirsiz bir alındı bilgisini mutabık kılın.
Mutabakat, sonucu geri döndürmeden gözlemler. Reddedilen bir geri döndürme planı,
ayrıca incelenmiş yalıtılmış (fenced) bir kurtarma prosedürü gerektirir.

### Bir paketi takip edin veya kesintiye uğrayan bir devri kurtarın {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planlama, doğrulama devam ederken bir kimlik döndürür. `--apply` ile CLI,
incelenen kimliği göndermeden önce doğrulamanın tamamlanmasını bekler. Otomasyon
için `--json`, çağıranın eşgüçlü (idempotent) planlamaya ihtiyaç duyduğu
durumlarda ise `--request-id <uuid>` kullanın. Aynı kimlik; istenen commit'i,
düğüm seçimini ve hazırlama tercihini bağlar. Gönderimden sonra istemcinin
kapatılması, kabul edilen işi denetleyici üzerinde bırakır.

Etkinleştirme başarısız olduğunda denetleyici sonraki düğümlere gönderimi
durdurur ve gözlemlenen sonucu kaydeder. Gönderim öncesinde bir reddetme,
mevcut kurulumu yerinde bırakır. `failed` durumundaki bir hedef; değişmemiş
orijinal çalışma zamanını, PID'yi ve seçim revizyonunu ifade edebilir.
`rolled-back` durumundaki bir hedef ise etkinleştirmenin ardından sabitlenmiş
önceki çalışma zamanına geri dönüldüğüne dair kanıt gerektirir. Yalnızca önceki
yapıtın görülmesi bir geri almayı kanıtlamaz.

Guardian sahipliği doğrulamaya devam ettiğinde, hazırlığı başarısız olan
onaylanmış bir aday geri devredilebilir. Önceden başarılı olan düğümler kabul
edilmiş sürümlerini korur. Bu nedenle bir paket; daha önceki bir hedef
`succeeded` durumundayken ve sonraki hedeflere hiç gönderim yapılmamışken
`failed` durumunda olabilir. CLI ve Console, bir takip okuması kullanılamadığı
sırada yetkili mutabakat sonucu da dahil olmak üzere bu hedef bazlı sonuçları
saklar.

Gönderim sonrası `uncertain` durumundaki bir alındı bilgisi, mutabakat canlı
kanıtları denetleyene kadar yeni bir dağıtımı engeller. Mutabakat, devri yeniden
oynatmadan veya sağlıksız bir uygulamayı onarmadan düğümü gözlemler. Kimlik
kanıtlanamazsa işlem belirsiz kalır. Nihai bir sonucu inceledikten sonra kalan
düğümler için yeni bir plan oluşturun.

Seçilmiş çoklu denetleyici kümeleri, liderler arasında alıcı tarafında yalıtım
(fencing) gerektirir; bu iş akışı söz konusu yapılandırmada gönderimi reddeder.
Yürütme sahibini yükseltmek, Node sürümlerini değiştirmek veya şema
değişiklikleri uygulamak her biri için ayrı olarak doğrulanmış bir geçiş
gerektirir. Yerel Console kapsayıcısı, kendi denetleyicisinin yayınlama
prosedürünü izler.

### Servis birim dosyasının korunması {#service-unit-file-preservation}

Systemd kurtarması, kısıtlayıcı bir süreç umask değeri altında bile incelenen
servis dosyasının sahibini ve izin bitlerini korur. Özel bir geçici normal
dosya yazar, diske boşaltır, orijinal kimliği ve içeriği yeniden denetler ve
ardından dosyayı atomik olarak değiştirip dizinini diske boşaltır. Her iki
yoldan birindeki bir sembolik bağlantı veya eşzamanlı bir değişiklik, bağlantıyı
izlemek yerine değiştirmeyi reddeder.
