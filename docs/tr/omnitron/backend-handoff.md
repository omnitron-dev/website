---
id: "tr/omnitron/backend-handoff"
slug: "/tr/docs/omnitron/backend-handoff"
title: "Backend değiştirme"
description: "Yerleşik sahip uygulama süreçlerini korurken bir kontrol düzlemini değiştirin."
locale: "tr"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f0c68dd51b8c6066"
---

# Backend değiştirme {#backend-replacement}

Yerleşik yürütme (resident execution), backend'i uygulamalara sahip olan süreçten ayırır. `omnitron backend upgrade`, yerleşik sahip (resident owner) uygulama PID'lerini, havuzları, yerel topoloji rotalarını, izleyicileri ve disk günlük yakalamasını korurken backend'i değiştirir. Değiştirme sırasında CLI ve Console istekleri duraklar ve sonrasında yeniden bağlanır; bu, kesintisiz bir kontrol düzlemi erişilebilirliği değildir.

Yerleşik yürütme POSIX üzerinde isteğe bağlıdır (opt-in). Yönetilmeyen çalışmayı ve yürütme sahibi ile backend koruyucusu (guardian) için ayrı işletim sistemi servislerini destekler. Eski tek servisli yerleşim reddedilir: bir alt süreci ayırmak (detach) bağımsız servis sahipliği tesis etmez. Sahibi veya Node çalışma zamanını değiştirmek hâlâ bir uygulama bakım penceresi gerektirir.

Sahip, koruyucu, düğüm topolojisi ve Console terminolojisine görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## Güncelleme mekanizmasını seçin {#choose-the-update-mechanism}

| Amaç | Giriş noktası | Sınır |
| --- | --- | --- |
| Yerel denetimi, Console'u ve kayıtlı yığınları güncelleme | `runtime update prepare` / `apply` | Tam yerel planı inceler ve listelenen uygulamalarını yeniden başlatabilir; bkz. [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates). |
| Yerel yerleşik backend'i değiştirme | Yerel denetleyicisi aracılığıyla `backend upgrade <sealed-dist>` | Sahibi ve uygulama süreçlerini korur. Filo (fleet), başlatan denetleyicisini güncelleyemez. |
| Uzak yönetilen backend'leri değiştirme | `fleet rollout` veya Console **Düğümler → Yönetilen backend güncellemeleri** | Mühürlü derlemeler ve CLI ile Console arasında paylaşılan tek bir kalıcı alındı kaydı kullanır. |
| Daha eski bir bağımsız koruyucuyu önyükleme | Yerel `backend guardian prepare` ve incelenmiş `apply` | `kernelHandoff@1` kullanılmadan önce ayrı, nitelikli bir penceredir. Seçili backend'i ve sahibi korur. |
| Bağlı bir ana bilgisayarın çalışma alanı paketini değiştirme | `fleet upgrade` veya Console **Gelişmiş · çalışma alanı kaynak paketi yükseltmeleri** | Eski ana bilgisayar/uygulama sözleşmesini kullanır ve uygulamaları yeniden başlatabilir. Bağımsız olarak denetlenen ana bilgisayarlar yönetilen backend yolunu gerektirir. |

Bağlı bir arka plan sürecinden (daemon) bağımsız bir sahibe ilk geçiş hâlâ bir uygulama bakım penceresi gerektirir. Ne bir filo planı ne de bir koruyucu güncellemesi uygulama sahipliğini yeni bir sahip sürecine aktarır.

Yerel bir çalışma zamanı güncellemesi için, `prepare` tarafından kaydedilen her uygulamanın sağlık durumu `apply` ve nihai kabul boyunca kabul tabanı olarak kalır; geri alma çalışma zamanı yapıtı (artifact) doğrulaması, tüketici SDK ve kaynak izleme incelemeleriyle örtüşür, böylece korunan yapıtlar incelemeyi serileştirmeden doğrulanmış halde kalır. Yeniden kontrolde daha kötü bir sağlık durumu saptanması, kabul veya süreç değişikliklerinden önce güncellemeyi reddeder ve incelenen planı bozulmadan bırakır. Tek başına daha iyi sağlık durumu inceleme özetini (digest) değiştirmez. Nesil, yapılandırma, çalışma zamanı rolü ve altyapı kontrolleri yine de uygulanır; bir worker rotasyonu incelenen nesli veya envanteri hâlâ geçersiz kılabilir.

Nihai kabul; tüm rolleri, uygulama hazırlığını, kaynak izleyicilerini, korunan başlatmaları, Console'u ve yerel altyapıyı tek bir gözlem son süresi altında kapsar. Geçici başlangıç hazırlığı, çakışan sahiplikten ve bilinmeyen sonuçtan farklıdır. Zaman aşımına uğrayan veya kaybolan bir gözlem, onaylanmamış alındı kaydını korur; başka bir yeniden başlatma olmadan tam olarak gözlemlenen bir hizmet adayını kabul etmek için `runtime update reconcile <digest>` komutunu kullanın. Kurtarma kararı ve komutları için [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates) bölümüne bakın.

Yerel servis kurulumu, backend RPC hazır olmadan önce döner. İncelenen başlangıç gözlemi sırasında JSON `status` çıktısı `DAEMON_UNAVAILABLE` ve yapılandırılmış bir yokluk durumu (`stopped`, `stale`, `silent` veya `unknown`) bildirir. İlk üçü paylaşılan son süre içinde beklemede kalır; bilinmeyen aktarım hataları ve çakışan kimlikler kabulü durdurur. Eksik RPC hiçbir zaman başarı veya başka bir sahip başlatma izni olarak değerlendirilmez.

Mevcut `main` üzerinde soğuk başlatma, Console oluşturmayı açık CLI komutlarıyla aynı yaşam döngüsü servisi üzerinden yönetir. İncelenen plan, geçici kurtarma backend'i başka bir sürüme sahip olsa bile güncelleme için hedef Console'u ve geri yükleme için tam önceki Console'u seçer. Önceden devre dışı bırakılmış bir Console devre dışı kalır. Çalışma zamanı güncellemesi, rakip bir `webapp start` başlatmak yerine bu sonucu gözlemler. Sıcak backend devirleri hizmet veren Console'u korur. Kurtarma farklı bir sürümden Console varlıklarına ihtiyaç duyduğunda, soğuk başlatıcının `coldConsoleProtocol: 1` duyurması gerekir. Kurtarma, adayı durdurmadan önce bu yeteneği ve korunan Console yapıtını doğrular; desteklemeyen daha eski bir başlatıcı, alındı kaydını ve süreçleri inceleme için erişilebilir bırakır.

Kurtarma, backend hiç hazır hale gelmediğinde de çalışmalıdır. `xec update local-stage`, mühürlü bir onarım CLI'ını seçmeden veya hizmet veren bir backend gerektirmeden derler ve kurar. Bu CLI, kendi çalışma zamanını etkinleştirmeden daha eski bir kesin alındı kaydını kurtarabilir. macOS üzerinde dar kapsamlı bir kurtarma yolu; boş, boştaki, sahiplenilmemiş bir aday sahibi, koruyucusunu, seçili yapıtı ve yerel süreç kanıtlarını bağımsız olarak doğrular. Servislerini durdurmadan önce o emekliye ayrılan sahibi kaydeder, ardından orijinal planın geri yüklemesini kullanır. Yaşayan bir backend, uygulama, worker, bekleyen işlem veya bilinmeyen süreç kimliği bu yolu reddeder. Alındı kaydı hiçbir zaman elle düzenlenmez ve normal hizmet veren backend kurtarma kontrolleri yürürlükte kalır.

Yerel güncelleme yedekleme kabulü, backend değiştirme ve geri yükleme boyunca kalıcı yerel alındı kaydını takip eder. Zamanlamalar, ayrı bir serbest bırakma bildirimi olmadan sonlandırıcı bir alındı kaydı kalıcı hale getirildikten sonra devam eder. Bilinmeyen yedekleme işlemleri kaynak taleplerini korur; tamamlanan bir çalışma zamanı güncellemesi bunları çözmez.

Çalışan güncelleme aracının bu sözleşmeyi uyguladığını doğrulayın ve bağımsız olarak gözlemlenen çalışma zamanı rollerini inceleyin; bir yapıtı yalnızca hazırlamak veya kurmak onu etkinleştirmez.

## Sahip uyumluluğu {#owner-compatibility}

Uyumlu bir RPC zarfı, uyumlu yaşam döngüsü davranışı anlamına gelmez. Mühürlü bir backend gerektirdiği sahip sözleşmelerini beyan eder; sahip ise uyguladığı sözleşmeleri duyurur. Mevcut `stackControl@1` sözleşmesi kalıcı yığın niyetini, kabul bariyerlerini (fences) ve onaylanmış süreç sonlandırmasını içerir. Yığın durdurma ve başlatma kabulü, eski iç içe adlara sahip korunan uygulamalar dahil olmak üzere aynı tam yığın önekini kapsar. İzleme ve kurtarma, üst yığını bariyerle kısıtlandığı (fenced) sürece böyle bir uygulamayı yeniden başlatamaz.

İsteğe bağlı `executionScopes@1` sahip sözleşmesi bu kalıcı mekanizmayı `{ project, stack, application? }` için yeniden kullanır. Özel Netron işlemleri `inspectExecution`, `stopExecution` ve `enableExecution`, bir uygulama durdurmasını başlatma nesline ve üst yığın revizyonuna bağlar. Bir alt bariyer (child fence) sahip yeniden başlatmasında da varlığını sürdürür; üst öğeyi etkinleştirmek onu temizleyemez. Alt öğeyi devam ettirmek, gözlemlenen niyet revizyonunu gerektirir. Kurulu yığın kurtarması, ayrı olarak bariyerlenmiş bir alt öğeyi herhangi bir süreç başlatmadan önce reddeder. Daha eski sahipler, RPC veya kurtarma durumu değişikliklerinden önce reddedilir.

Bu sözleşme bir sahip ilkelidir (primitive). Herkese açık adlandırılmış `stop` işlemi, bu kalıcı alt bariyeri işlemeden mevcut yürütmeyi kontrol etmeye devam eder; önyükleme kurtarmasından sonra dışlama vaat etmek için kullanılmamalıdır. Ayrıca tek bir uygulamayı çalışma ağacı ile bir sürüm arasında değiştirmek için Console veya CLI seçicisi yoktur. Bunu etkinleştirmek, backend güncellemesinden bağımsız olarak bir sahip geçişi gerektirir. Sahibi alt sürüme düşürmeden önce alt bariyerleri açıkça uzlaştırın: eski bir sahip bunları anlamaz.

İsteğe bağlı `stoppedStackReconciliation@1` sahip sözleşmesi, kaynağı ister seçili bir sürüm ister kayıtlı geliştirme yapılandırması olsun, açık bir yerel yığın başlatmasının durdurulmuş bir yığının tam uygulama grafiğini uzlaştırmasına olanak tanır. Sahip; mevcut üst revizyonu, korunan her nesli ve canlı süreç tanıtıcılarının yokluğunu doğrular. Geçersiz kaynak izleyicilerini iptal eder ve yalnızca seçili grafikte bulunmayan kayıtları emekliye ayırır. Günlükler, sürüm arşivleri, altyapı ve diğer yığınlar bozulmadan kalır. Durdurma ve uzlaştırma tek bir devam eden yürütme sınırını paylaşır; paralel bir başlatma yığını yeniden açamaz.

Denetleyici, mevcut SQLite sürüm seçimini kalıcı durdurma bariyerinin arkasında işler. Başarısız bir yazma, kaybolan bir yanıt veya izleyici hatası, yığını inceleme ve açık yeniden deneme ya da geri alma için bariyerli bırakır. Otomatik önyükleme/devam ettirme hiçbir zaman korunan kayıtları emekliye ayırmaz. Bu sözleşme backend devri için isteğe bağlıdır; daha eski sahipler değişmemiş yığın üyeliğini desteklemeye devam eder ve denetleyici seçimi değiştirmeden önce bir grafik değişikliğini reddeder. Sahibin kendisini güncellemek yine de bir uygulama bakım penceresi gerektirir. Bkz. [yerel bir yığının uygulamalarını değiştirme](./releases.md#changing-a-local-stacks-applications).

Etkinleştirme planlamadan önce **adayın CLI'ı** ile `backend upgrade <sealed-dist> --check` komutunu çalıştırın. Bir koruyucuya devretmeden veya backend'i boşaltmadan önce seçili örneğin sahip kimliğini ve sözleşmelerini doğrular. Kontrol bir devir hazırlamadan önce yeniden çalışır ve aday, kontrolü devralmadan önce sahibini bağımsız olarak doğrular. Yetenek beyanı olmayan daha eski bir sahip yeni bir gereksinimi karşılayamaz. Sürüm uyuşmazlığı da reddedilir; daha büyük bir sürüm numarasının geriye dönük uyumlu olduğu varsayılmaz.

`backend status --json`, `execution.ownerCapabilities` alanını gösterir. Eksik bir alan backend'in bu sözleşmeleri bildirmediği anlamına gelir; boş bir nesne ise sahibinin hiçbirini duyurmadığı anlamına gelir. `handoffSupported: true`, gelecekteki her backend ile uyumluluğu değil, aktarım mekanizmasını tanımlar. Gerekli bir sözleşme eksikse, mevcut backend'i çalışır durumda tutun ve uygulama envanteri, hazırlık bütçeleri ve geri alma ile kontrollü bir sahip geçişi hazırlayın. Etkin dosyaları değiştirerek veya duyurulan bir yeteneği değiştirerek reddi asla atlamayın.

Aday ön kontrolünün 30 saniyelik bir son süresi vardır. Hatalar; çalışma zamanı karması (hash), alt PID, geçen süre, son bildirilen yükleme aşaması, çıkış durumu ve sınırlı stderr ile yapılandırılmış bir `BACKEND_PREFLIGHT_*` kodunu korur. CLI JSON, Netron üzerinden taşınan aynı hata ayrıntılarını korur. Bir yükleme ilerleme mesajı yalnızca tanı amaçlıdır: kabul hâlâ başarılı bir protokol yanıtı gerektirir. `not-reported` aşamalı bir zaman aşımı, geçerli bir ilerleme alınmadığı anlamına gelir; belirli bir nedeni kanıtlamaz veya adayı etkinleştirmeyi haklı çıkarmaz.

Sıcak bir güncelleme, hizmet veren backend ve koruyucusu üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `--check --json`, denetleyici kimliğini, etkin yapılandırma özetini ve kesin yedekleme girişimlerini içeren salt okunur bir kabul döndürür. Kurtarma `pending` durumundayken kendisine ait olduğu bilinen bir yedeği inceleyebilir; hazır sertifikası yayınlamaz, işi iptal etmez veya emekliye ayırmaya yetki vermez. Bilinmeyen sonuçlar, geri yüklemeler ve yabancı işlemler incelemeyi hâlâ engeller.

Tek başına bir `backend upgrade` anlık bir işlemdir: o çağrıda taze bir kabul alır. Ayrı bir `--check` bir incelemedir, kaydedilmiş bir onay değil. Filo ve local-sync planları incelenen kabullerini çağrılar arasında korur.

Kabulü uygulamak, yedekleme işlem günlüğünün karşılaştır-ve-ayarla (compare-and-set) revizyon kontrollerini kullanır. Tamamlanmış incelenen bir girişim tekrar oynatılmadan gözlemlenir. Yeni bir girişim veya değişen etkin revizyon taze bir plan gerektirir. Boşaltma (drain) sonrasında denetleyici kontrol noktasını dondurur ve kayıt defterini, etkin tanımları, çözümlenmiş altyapı bildirimlerini ve yerel kimlikleri, yürütme ortamını, sahip yetkisini ve uygulama envanterini inceleme ile karşılaştırır.
Aday, emekliye ayırmadan önce yerel altyapıyı tam olarak o dondurulmuş kontrol noktasına göre kontrol eder. Kaybolan bir hazırlık onayı yeniden denenmez: devam etmeden önce orijinal bileti ve kontrol noktasını inceleyin.

## İlk geçiş {#first-transition}

Bir güncelleme planlamadan önce `omnitron backend status --json` komutunu çalıştırın. `mode: coupled`, backend'in kendi worker'larına doğrudan sahip olduğu anlamına gelir. Bu çalışan fork'lar ve thread'ler, yaşam döngüleri değiştirilmeden başka bir üst sürece aktarılamaz. **İlk geçiş, kontrollü bir uygulama yeniden başlatması gerektirir.** Yükseltme komutu, herhangi bir işlemi boşaltmadan (drain) veya durdurmadan önce eski (legacy) bir daemon'u reddeder.

Onaylı bir bakım penceresi sırasında mevcut yapılandırmayı, proje kayıtlarını, çalışan envanteri ve önceki derlemeyi koruyun. Aşağıdakileri mevcut daemon yapılandırmasıyla birleştirin; kimlik doğrulama veya erişim ayarlarını değiştirmeyin:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Dizin daemon kullanıcısına ait olmalı, `0700` izin moduna sahip olmalı ve Unix soket yolları için yeterince kısa olmalıdır (üretilen en uzun soket yolu 100 bayt içine sığmalıdır). Kontrol noktaları (checkpoint) ve soketler `0600` kullanır. Yapılandırma serileştirilebilir olmalıdır; çalıştırılabilir hook'lar uygulama önyükleme (bootstrap) modüllerinde yer almalıdır.

Mühürlenmiş (sealed) bir backend yapıtından (artifact) başlayın ve uygulama sağlığını, hazırlık durumunu (readiness), alt PID'leri, havuz üyeliğini ve kayıtlı çalışma zamanı bütünlüğünü doğrulayın. Uygulama önyükleme worker'ları, backend'in bağımlılık ağacından bağımsız olarak DI kimliğini koruyarak kendi uygulamalarının yüklü Omnitron adaptörünü ve Titan örneğini kullanır (sınıf modülü girişleri ayrıca `afterCreate(app, RootModule)` içinde yüklenen tam `RootModule` yapıcısını alır ve güvenilir sahipler `@omnitron-dev/omnitron/storage-bootstrap` aracılığıyla özel tek-sahipli (single-claim) depolama yürütücüleri bağlar). Uyumsuz veya eksik bir adaptör açık bir hatayla reddedilir.

## Derleme ve mühürleme {#build-and-seal}

Derleme ve test işlemlerini ayrı bir checkout veya hazırlık (staging) dizininde yapın. Çalışan bir uygulamanın altındaki bağımlılıkları asla yeniden derlemeyin. Kaynak ağacı temiz olmalı ve backend geçerli bir `BUILD.json` içermelidir.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Dondurucu (freezer), yüklü çalışma zamanı bağımlılık kapanımını (dependency closure) ve mevcut Node çalıştırılabilir dosyasını örnek hesabına ait yeni bir dizin ağacına kopyalar (Node 22 ikilisini koruyarak ve mevcut bir kök dizinle birleştirmeyi reddederek numaralandırılmış paketleri 4 yönlü eşzamanlılıkla kopyalar), yapıt içindeki paket bağlantılarını yeniden yazar ve dosya özetlerini (hash) `RUNTIME.json` içine kaydeder. Kurulum betikleri, paket yükseltmeleri veya ağ işlemleri gerçekleştirmez. İsteğe bağlı `package=compiled-package-directory` argümanları, açıkça derlenmiş çalışma alanı paketlerini seçer; sürümleri yüklü grafikle eşleşmelidir. Geri alma (rollback) için mevcut mühürlenmiş yapıtı saklayın. Paket Console içeriyorsa, eksiksiz çıktısı `webapp/dist/index.html` konumunda bulunmalıdır; kısmi bir `webapp` dizini reddedilir. Arayüzsüz (headless) paketler bu dizini içermez. Yüklü bir yapıtı değiştirmek yerine önyüzü (frontend) mühürlemeden önce dahil edin.

Bu sürümü başlatırken yapıtın kendi Node çalıştırılabilir dosyasını ve CLI'ını kullanın:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Kalıcı kurulum ve soğuk başlatma {#permanent-installation-and-cold-start}

`backend upgrade`, backend'i boşaltmadan önce hem aday hem de geri alma (rollback) sürümlerini örneğin kalıcı deposuna kurar. Her dizin `$OMNITRON_HOME/runtime/releases/` altında tam SHA-256 özeti ile adreslenir. Kopyalama işlemi çalışan bir sürümü asla taşımaz veya üzerine yazmaz. Kopyalanan Node çalıştırılabilir dosyası, backend ve bağımlılık kapanımı yayınlama ve çalıştırma öncesinde yeniden doğrulanır; farklı içeriğe sahip mevcut bir dizin reddedilir.

Başlatma seçicisi (startup selector), tam SQLite dayanıklılığı ile mevcut daemon durum deposunu kullanarak `runtime/state.db` içinde işlemsel (transactional) olarak saklanır. Mevcut sürümü, önceki sürümü, seçici revizyonunu ve ayrı olarak sabitlenmiş başlatıcı (launcher) sürümünü kaydeder. Münhasır (exclusive) bir kurulum kiralaması (lease), eşzamanlı yükselticileri veya seçicileri engeller; ölü bir kurucunun kiralaması kurtarılabilir. Soğuk başlatma, daemon başlatılana kadar bu kiralamayı paylaşarak sürüm seçimi/PID dosyası yarış durumunu (race condition) kapatır.

İlk başarılı yükseltmeden sonra kararlı giriş noktasını kullanın:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Farklı bir `OMNITRON_HOME` için başlatıcı (launcher), söz konusu örneğin `runtime/bin` dizininde yer alır ve örnek yolunu korur. Seçili sürümü takip eder ve o sürümün kendi Node'unu kullanır. Normal arka plan (detached) ve ön plan (foreground) başlatma yolları da seçiciye uyar. Eksik, değiştirilmiş veya uyumsuz bir seçili yapıt hataya yol açar; asla bir kaynak checkout'una örtülü geri dönüş (fallback) yapılmaz.

Ön plan başlatması, daemon sürecini çalışır durumda tutarken başlatma sonrasında kurulum kiralamasını serbest bırakır. Seçili çalışma zamanına yönlendirme yapan bir başlatıcı, o süreci bekler ve çıkış durumunu korur. Yerel (native) CLI doğrulaması; RPC kapatma ve zaten çalışan bir daemon'a karşı yinelenen çağrılar dahil olmak üzere arka plan başlatmasını, kurulu ön plan başlatmasını ve başka bir çalışma zamanından yönlendirmeyi kapsar.

Backend ve yürütme sahibi (execution owner) durdurulmuşken bir kurulum hazırlamak için:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` yalnızca kopyalar ve doğrular. `select` çalışan bir backend'i veya yürütme sahibini, tamamlanmamış bir etkinleştirmeyi ve uyumsuz bir geçiş (migration) durumunu reddeder. Çalışan yerleşik bir kurulum için `upgrade` kullanın. Bir sürüm seçmek eski bir devir kontrol noktasını (handoff checkpoint) yeniden oynatmaz: normal bir soğuk başlatma mevcut proje kayıt defterini ve yapılandırmayı okur. Mevcut uygulamalara sahip yaşayan bir yürütme sahibi, başlatma mutabakatı (reconciliation) yerine yine de doğrulanmış kurtarma gerektirir.

Etkinleştirme amacı (activation intent), emekliye ayırma (retirement) öncesinde kalıcı hale getirilir; seçici yalnızca genel hazırlık ve uygulama kimliği kontrollerinden sonra kalıcılaşır (commit). Koordinatör ölürse veya yayınlama başarısız olursa, tamamlanmamış etkinleştirme soğuk başlatmayı engeller. `backend recover`, ikinci bir denetleyici başlatmadan zaten hazır olan bir halefi doğrulayıp onaylayabilir; aksi takdirde backend'in mevcut olmadığını ve yürütme sahibi envanterinin değişmediğini kanıtladıktan sonra doğrulanmış geri alma (rollback) sürümünü geri yükler. Bu durum sırasında yönetimsel tanılama ve kurtarma işlemleri kararlı başlatıcı üzerinden erişilebilir kalır. Başarılı bir etkinleştirmeden sonra, kanıtlanmış yönetim sürümü kurtarma önyükleyicisi (recovery bootstrap) haline gelir; başarısız bir aday onun yerini alamaz. Daha sonra yapılacak eski (legacy) bir geri alma, bu yetenekli yönetim sürümünü korur.

`execution/active-backend.json` bir tanılama makbuzu (diagnostic receipt) olarak kalır. Kurulum veritabanı başlatma seçicisidir. Otomatik sürüm silme işlemi yoktur: seçili, geri alma ve başlatıcı sürümlerini ve bir yürütme sahibi veya uygulama tarafından hâlâ kullanılan her yapıtı saklayın. Özellikle, kalıcı bir backend kurmak halihazırda çalışan bir yürütme sahibini orijinal yapıtından başka bir yere taşımaz.

## Arka ucu değiştirme {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check`, istekleri boşaltmadan hem aday hem de geri alma yapılarını doğrular.
Korunan altyapı mevcut olduğunda (tutulan proje-checkout ağ geçidi nesilleri dahil),
değiştirme işlemi mevcut bir guardian'a devretmeden önce ve kullanımdan kaldırmadan
önce dondurulmuş kontrol noktasına karşı **hem** aday hem de geri alma
devralmasını doğrular; kapsayıcı ve eş retlerini tipli sorun kodları
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`)
aracılığıyla ayırt eder. Değişmemiş, tam olarak eşleşen çalışan bir tahsis
üzerindeki başlatma sonrası kabul sırasında `probe-pending` (hâlâ sağlıklı olan
bir nesil üzerindeki eski veya başarısız yerel probe), hemen başarısız olmak
yerine gözlem süresi dolmadan önce kabulü erteler. `omnitron backend select <sha256> --check`
ayrıca dağıtım ve dönüş çalışma zamanlarını, çift yönlü geçişleri (migrations)
ve canlı soğuk başlangıç altyapı önizlemelerini tek bir salt okunur incelemede
(`returnCheck`) doğrulamak için `--check-return <selected-sha256>` seçeneğini
destekler (`--schema-plan` ile uyumsuzdur); doğrudan soğuk A→C değişimi
desteklendiğinde `directPairRestartProtocol: 1` ve sahip değişikliğinden önce
yeni bir teslimat veya alındı incelemesi gerektiren kullanıcı servisi denetleyici
yönetimli uygulamalar için `infrastructure.ownerActions` (`redeliver` /
`inspect-receipt`) bilgisini raporlar.
`omnitron --json backend install`, yönetimsel alıcı kurulumlarında
`receiverRetentionProtocol: 1` bildirir ve kopyalama öncesi rezerv kontrolleri
kopyalamadan önce reddettiğinde `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`) yayar. Etkinleştirme, kullanımdan kaldırmadan
önce doğrulamayı tekrarlar. Değiştirilmiş veritabanı geçiş dosyaları varsayılan
olarak reddedilir. Uyumlu bir ana şema genişletmesi, aşağıda açıklanan ayrı ve
birebir planı gerektirir. Değiştirme işlemi ayrıca genel giriş (ingress)
açılmadan önce mevcut geçiş günlüğünü Omnitron'un paylaşılan Kysera çalıştırıcısı
aracılığıyla inceler. Bekleyen, değiştirilmiş veya onaylanmamış bilinmeyen geçişler
hazırlık durumunu reddeder; bu kontrol hiçbir zaman geçmiş oluşturmaz veya
geçiş uygulamaz. Sağlama toplamı olmayan eski kayıtlar `omnitron migrate verify --daemon`
tarafından açıkça doğrulanmamış olarak kalır. Bir geçişi ayrı olarak uygulamak
yapı uyumluluk kontrolünü atlamaz.

Değiştirme işlemi şu sınırlar üzerinden ilerler:

1. Etkin SSH oturumlarını, dosya aktarımlarını, boru hatlarını ve sürüm derlemelerini reddedin. Kabul edilmiş RPC çağrılarını, özellik işlemlerini, Netron görevlerini ve altyapı uzlaştırmasını yanıtları üzerinden boşaltın.
2. Aday/geri alma yapılarını doğrulayın ve kurun; yerel kapsayıcı kimliğini ve teknik özelliklerini doğrulayın. Proje sahipliğini, yeniden deneme geri çekilme süresini, izleme yapılandırmasını ve uygulama kimliklerini özel bir kontrol noktasında yakalayın.
3. Metrik yoklamasını ve uyarı değerlendirmesini duraklatın. İstenen tüm alt örneklerin toplanmasını tamamlayın ve kabul edilen yığını kalıcı olarak kaydedin. Halihazırda devam eden uyarı işlerinin tamamlanmasını bekleyin. Bu adımlar başarıyla tamamlandığında, ilk mutasyonuna izin vermeden önce yeni denetleyici iznini kaydedin. Sahip, yazma ve onay işlemlerinde epoch değerini kontrol eder.
4. Yalnızca arka uç servislerini kullanımdan kaldırın. Sahip, uygulamaları çalıştırmaya ve günlükleri yakalamaya devam eder.
5. Adayı başlatın ve mevcut altyapıyı devralın. Aday hazır olduğunda genel RPC'yi açın ve metrik yoklamasını sürdürün.
6. Genel hazırlık durumunu, sahip kimliğini, epoch değerini, uygulama PID'lerini, başlangıç zamanlarını ve yeniden başlatma sayılarını doğrulayın. Yalnızca bundan sonra kullanımdan kaldırmayı tamamlayın.

**Devir işlemi kullanımdan kaldırmadan önce zaman aşımına uğrarsa.** Hizmet veren
arka uç yoklamayı yeniden başlatır. Tamamlanmamış bir etkinleştirme için
`omnitron --json backend installation` çıktısını ve sahip ile uygulama nesilleri
için `omnitron --json status` çıktısını kontrol edin.
`omnitron --json metrics` son işlenen yazmayı, kuyruktaki örnekleri ve bu
süreçte düşürülen sayıyı gösterir.

`0f4b697b` veya sonraki bir sürümden derlenen hizmet veren bir arka uç, 30 saniyelik
süre sınırında neyi beklediğini raporlar. Örneğin, `child metric sampling` bekleyen
bir çekme işlemini, `metric storage flush` kalıcı hale getirme işlemini ve
`writing the firing delivery receipt` bir uyarı gönderildikten sonraki veritabanı
yazma işlemini tanımlar. `pendingSamples` ve `writing` o andaki metrik kuyruğunu
gösterir. Bir bildirim hâlâ teslim edilirken metriklerin kalıcı hale getirilmesi
tamamlanabilir. Eski derlemeler tüm bu beklemeler için tek bir metrik zaman aşımı
raporluyordu.

Bir havuz, devirden sonra normal geri dönüşüm politikası kapsamında bir çalışanı değiştirebilir. Önce aktarım sırasında yakalanan envanteri karşılaştırın. Daha sonraki bir PID değişikliği için, sahip günlüğündeki çalışan kimliğini geri dönüşüm nedeni (örneğin, `max_lifetime`) ve çıkış kodu ile eşleştirin.

Başarısız bir aday durdurulur ve önceki yapı yeni bir epoch altında başlatılır. Geri alma işlemi eski bir izni yeniden kullanmaz. Kimliğin veya envanter korumasının kanıtlanamaması, hangi süreçlerin sonlandırılacağını veya yeniden başlatılacağını tahmin etmek yerine otomatik kurtarmayı durdurur.

Kapsayıcı oluşturmadan önce başarısız olan bir servis, yerel Docker incelemesi kapsayıcının bulunmadığını doğruladığında başarısız durumunu aktarabilir. Kontrol noktası bu yokluğu istenen servisten ve hatasından ayrı olarak bağlar; aday bunu tekrar doğrular ve başarısızlığı korur. Kullanılamayan bir Docker arka plan programı, yokluk kanıtı değildir. Daha önce gözlemlenmiş ancak eksik olan bir kapsayıcı, değişmiş kapsayıcı kimliği/teknik özelliği veya bu kanıta sahip olmayan eski bir kontrol noktası aktarımı reddetmeye devam eder. Devir işlemi altyapıyı onarmaz veya başarısız bir servisi sağlıklı hale getirmez.

### Önceki bir bağlama alındısını doğrulama {#historical-mounts}

Bazı eski arka uçlar, bağlamaları Docker tarafından döndürülen sırada kaydetmiştir.
Devir sırasında aday, tutulan her kapsayıcıyı bir kez kontrol eder. Kanonik
karşılaştırma farklı çıkarsa aday, önceki eksiksiz alındıyı orijinal sırasındaki
aynı gözlemlerle karşılaştırabilir. Servisler arasında karşılaştırma biçimlerini
karıştıramaz veya alternatif sıralamalar deneyemez.

Bir eşleşmeden sonra izleyici kanonik karşılaştırmaları kullanır. Kurtarma için
orijinal onayı korur ve dönüşte kaynakları tekrar kontrol eder. Gerekli kanıt
eksikse devir durur. Değiştirilmiş bir ağ geçidi dosyası ayrı bir
[gözden geçirilmiş yapılandırma güncellemesi](./releases.md#prepare-gateway)
gerektirir. Çalışan bir kapsayıcı tek başına çalışanlarının hangi yapılandırmayı
yüklediğini kanıtlayamaz.

## Arka uç çökmesinden sonra kurtarma {#recovery-after-a-backend-crash}

Mühürlü bir yerleşik arka uç, sahip soketinin yanında, `execution/recovery.db` içinde özel bir kurtarma günlüğü tutar. Arka plan programı SQLite deposunu `synchronous=FULL` ile yeniden kullanır. Sahiplik kayıtlarını değiştirmeden önce önceki sertifikayı kalıcı olarak geçersiz kılar; başarısız bir yazma işlemi mutasyonu reddeder. Son anlık görüntü tanılama için özel olarak erişilebilir kalır ancak hiçbir zaman güncel bir kurtarma sertifikası olarak kabul edilmez.

Sakin bir arka uç her beş saniyede bir, girişi boşaltmadan, kapsayıcı sağlamadan veya uygulamaları duraklatmadan sahibini, proje kayıt defterini ve altyapı kayıtlarını okur. Yalnızca tamamlanmamış bir yürütme mutasyonu veya yaşam döngüsü işlemi olmayan kararlı bir nesil yayınlar. Etkin SSH oturumları, aktarımlar, boru hatları ve derlemeler sertifikalandırmayı engeller. Değişmemiş anlık görüntüler yeniden yazılmaz. `execution.recovery`, nedeni ile birlikte `pending`, `ready` veya `unavailable` durumunu raporlar; bekleyen bir işlem bir uygulama sağlığı arızası değildir.

Çökmüş bir arka ucu mevcut sertifikasından geri yüklemek için kontrol noktası olmadan `omnitron backend recover` komutunu çalıştırın. Canlı bir denetleyiciyi, tamamlanmamış bir etkinleştirmeyi, doğrulanmamış veya farklı bir seçili yapıyı, dışarıdan değiştirilmiş bir proje kayıt defterini, değişmiş bir sahip/denetleyici iznini veya kayıtlı uygulama envanterindeki herhangi bir farklılığı reddeder. Altyapı devralması, genel hazırlık durumundan önce gerçek kapsayıcı teknik özelliklerini kontrol eder. Kurtarma işlemi yeni bir izole (fenced) izin alır ve planlı bir güncelleme ile aynı doğrulanmış değiştirme yolunu kullanır; uygulama başlatmayı veya geçişleri hiçbir zaman yeniden oynatmaz.

Bir mutasyon sırasındaki çökme, kurtarmayı sertifikasız bırakabilir. Sertifikadan sonraki bir uygulama yeniden başlatması dahil olmak üzere değişmiş bir süreç envanteri de otomatik devralma yerine uzlaştırma gerektirir. Araştırmak için raporlanan nedeni ve özel günlüğü kullanın; kontrolün geçmesini sağlamak için çalışan bir sahibi durdurmayın. Kurtarma işleminin kendisi iznini hazırladıktan sonra kesintiye uğrarsa, çalışma zamanı kurulumu `omnitron backend recover /absolute/private/handoff-ID.json` için açık devir kontrol noktasını kaydeder.

Ek hedefli kurtarma ve yükseltme kontrolleri:

- **Sertifikalı aday geri alma:** bir aday arka uç, son envanter kontrolü
  başarısız olmadan önce kendi kurtarma sertifikasını zaten yayınladıysa,
  `omnitron backend recover <checkpoint> --certified-candidate --check` ve
  `--review <sha256>` ile geri almayı önizleyin ve uygulayın.
- **Soğuk mevcut durum kurtarması:** gözden geçirilmiş bir yazıcı `unconfirmed`
  bekletmesi altında çıktıktan sonra `omnitron backend installation --recovery`
  (`userServiceBinding`) çıktısını inceleyin ve kurtarmayı
  `omnitron backend recover --current-state --check` ardından
  `--review <digest>` ile gözden geçirin.
- **Guardian kontrol noktası ve önceden kontrol edilmiş yükseltme:** mevcut bir
  kurtarma kontrol noktasından
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`
  ile bir guardian değişimi hazırlayın veya
  `omnitron backend upgrade <dist> --from-check <file>` ile kaydedilmiş bir
  kontrol dosyasına bağlı bir yükseltme yürütün.
- **İlerleme raporlama, yeniden doğrulama ve otomatik yerel senkronizasyon:**
  `omnitron --json runtime update` sırasında stderr üzerinden satır sonuyla
  ayrılmış ilerleme olayları akışı sağlamak için `OMNITRON_UPDATE_PROGRESS=1`
  ayarlayın. Değişmemiş bir yerel geliştirme kapsamı için
  `pnpm exec xec update local-auto --status` ve
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` kullanın
  (kapanma/başlatma sırasında `code: 'execution-busy'` içeren geçici `pending`
  kurtarma sertifikaları için her iki tarafta da 60 saniyeye kadar bekler; önceki
  bir `--dry-run` işleminden doğrulanmış kurulu bir çalışma zamanını ve eşleşen
  hazırlanmış planı yeniden kullanır, değişmiş temiz bir tüketici commit'i için
  ayrı olarak kabul edilmiş herhangi bir `stack-reattest` (`scopedReview`) devrini
  hazırlıktan önce ve etkinleştirmeden önce tekrar
  `omnitron --json sdk status --project-dir <root> --stack <stack>` üzerinden
  doğrular, denetleyici doğrulayıcısını kendi paketinden çözerken denetleyiciyi
  Turbo aracılığıyla artımlı olarak derler, açıkça izin verilenler listesine
  eklenmiş derleyici ortam değişkenleri için `OMNITRON_DEV_BUILD_ENV` değerini
  dikkate alır ve kabulden sonra temizliği `runtime/accepted-cleanup.json` içinde
  kaydedilen ayrılmış bir arka plan çalışanına devrederken `runtime/local-updates/`
  içindeki eski rol referanslarını yalnızca kesintisiz bir kabul edilmiş sahip
  devirleri zinciri boyunca serbest bırakır, yapılandırılmış saklama nedenlerini
  `policy` / `reasons` altında raporlar ve doğrulamadan sonra yerini alan Console
  referanslarını kullanımdan kaldırır), checkout ağ geçidi yeniden başlatma
  kurtarmasından önceki bir yerel arka uçla köprü kurarken
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) kullanın veya ana bilgisayar
  yükseltmeleri için `pnpm exec xec update deploy` /
  `pnpm exec xec host-update --direct` kullanın (`xec host-operator --user-pair`
  ile hazırlanan Linux kullanıcı yöneticisi `kind: 'user'` yerleşik devirleri
  dahil; burada `verifyManagedBoot`, yerleşik yeniden başlatmalar boyunca kurulu
  alındıları, yürütülebilir dosyaları, altyapıyı ve sürüm ağaçlarını yeniden
  kanıtlar; onaylanmış Linux sistem veya kullanıcı kapsamlı soğuk güncellemelerden
  sonra denetleyici, dört yerel SQLite deposunun tümünü doğruladıktan ve
  `node.runtime.retention` denetimini yaptıktan sonra yerini alan çalışma
  zamanlarını kullanımdan kaldırmak için otomatik olarak ayrı bir saklama kirası
  gönderir).
- **Studio ve Flows geri alma uyumluluğu:** bir denetleyiciyi daha eski mühürlü
  bir sürüme geri almadan önce `shared/controller-journal-formats.json`
  (`studioProviders: 1`) dosyasını kontrol edin ve etkin Studio ekip turlarını,
  eşzamanlı bağdaştırıcı oturumlarını ve eş akış aktarımlarını boşaltın veya
  izole edin; bir günlük biçiminden önceki daha eski bir denetleyici, daha yeni
  oda veya akış aktarım kayıtlarını güvenli bir şekilde yeniden açamaz.

Günlük tek başına bir işletim sistemi denetleyicisi kurmaz veya sahip/ana bilgisayar arızasından kurtarma garantisi vermez. Yönetilmeyen mod, arka ucun kapandığını kanıtladıktan sonra kurtarmayı başlatmak için hâlâ bir operatöre veya harici bir denetleyiciye ihtiyaç duyar.

## Bağımsız işletim sistemi gözetimi {#independent-os-supervision}

`executionHost.enabled` etkinleştirildiğinde, `omnitron service install --prepare` süreçleri durdurmadan veya işletim sistemi servislerini yüklemeden `runtime/supervision-plan` altında incelenebilir bir plan yazar. Plan, özel çalışma zamanı yapılandırmasını ve her iki servis tanımını içerir. Çalışan bir backend için hazırlık aşaması, mevcut kurtarma sertifikasını gerektirir ve ortam değişkenlerini o süreçten alır. Bekleyen bir sertifika için en fazla 15 saniye bekler ve yayıncının ilerleme kaydedebilmesi için denemeler arasında kurulum kilidini serbest bırakır. Her denemede kabul kontrolleri tekrarlanır; sertifika hem mevcut backend PID'siyle hem de seçili çalışma zamanıyla eşleşmelidir. Süresi dolan bir bekleme somut ret nedenini bildirir ve kısmi bir plan yayımlamaz. Bu bekleme hiçbir zaman süreçleri durdurmaz veya kurtarma doğrulamasını atlamaz. Kurulum, duraklama boyunca kurulum kabuğunun değerleriyle değiştirmek yerine hazırlanan ortamı korur. Etkin ve yönetilmeyen bir sahip, işletim sistemi servis sahipliğini yerinde değiştiremez: `omnitron service install` öncesinde kontrollü bir ilk kapatma gerçekleştirin. Kurulum, çalışan bir backend'i veya sahibi örtük olarak durdurmak yerine reddeder.

Varsayılan plan her iki rolü de seçili çalışma zamanına sabitler. Farklı bir kurulu sahip hazırlamak için `omnitron service install --prepare --owner-runtime <sha256>` komutunu kullanın. Standart yapıt doğrulayıcısı; mühürlenmiş baytları, yerel uyumluluğu ve yürütme yeteneklerini seçili backend'e göre denetler. Plan her iki karma değerini kaydeder ve her rolü kendi yürütülebilir dosyasından oluşturur; kurulum aynı sahip ve seçili backend karma değerlerini ile servis kapsamını gerektirir. Bu, oluşturulan servis dosyalarını düzenlemeden açıkça nitelendirilmiş bir kurtarma kombinasyonuna izin verir. Uygulama veya veri şeması uyumluluğunu kanıtlamaz: kaynak izleme sınırlamaları dahil olmak üzere bunları ayrıca nitelendirin.

Örneği durdurduktan sonra, farklı bir kurulu sahibi veya yeni seçilmiş bir backend'i incelemek için `omnitron service install --prepare` komutunu tekrarlayın. Hazırlık aşaması kayıtlı planın yapısını, örneği, yürütme dizinini, servis kapsamını ve yerel rol kimliklerini doğrular. Hazırlayan kabukta karşılık gelen değişkenler bulunmasa bile, gizli veriler dahil olmak üzere kayıtlı özel ortamı birebir kopyalar. Geçersiz bir kayıt reddedilir; hazırlık aşaması bunu kabuk varsayılanlarıyla değiştirmez. Kurulumdan önce yeni planı inceleyin. Açık bir hazırlık aşaması bu bağlamaları kaydedene kadar kurulum değişen sahip veya backend seçimlerini reddetmeye devam eder.

Hazırlık ve kurulum çalışma zamanı işlem kilidini paylaşır. Kurulum ayrıca launchd işlerinin kaldırılmış olmasını veya systemd birimlerinin kuyruğa alınmış iş olmadan etkin olmamasını gerektirir ve etkin dosyaları yazmadan önce süreç kanıtlarını yeniden denetler. Bilinmeyen işletim sistemi sorgu sonuçları kurulumu reddeder. Planlı bir sahip bakım penceresi için önce hazır bir kurtarma sertifikası, bekleyen işlemi olmayan hazır bir guardian ve oturmuş bir çalışma zamanı seçimi şart koşulur; bir sertifika devir tamamlanmadan önce hazır hale gelebilir.

Bir sahip bakım penceresi için her uygulama yığınını `stack stop <project> <stack> --keep-infrastructure --dry-run` ile inceleyip durdurun, ardından aynı modu inceleme özetiyle çalıştırın. Bu işlem veritabanlarını, önbellekleri, diğer yığın konteynerlerini, sahipliği ve seçili sürümleri korurken uygulama devam ettirmeyi kalıcı olarak devre dışı bırakır ve izleyici/kurtarma başlangıçlarını engeller. Yerel sahip servislerini kapatmadan önce süreçlerin sonlandığını ve düğüm başına her makbuzu doğrulayın. Plan altyapının erişilebilir kalmasını gerektiriyorsa bunun yerine tam bir yığın durdurma işlemi uygulamayın. Korunan konteynerler tek başına uygulama veya veri şeması kurtarma güvenliğini kanıtlamaz; tam sürümleri ve alan kurtarmayı ayrıca nitelendirin. Yeni sahip doğrulandıktan sonra, incelenen sürümleri açıkça başlatın ve sağlık durumlarını kontrol edin. Bir backend veya sahip yeniden başlatması bakım durdurmasını sessizce geri almamalıdır.

Sahip, macOS'ta `dev.omnitron.owner` veya Linux'ta `omnitron-owner.service` içinde çalışır. Mevcut arka plan servisi tüm backend nesillerine sahip olan bir guardian çalıştırır. CLI ile aynı değiştirme ve sertifikalı kurtarma işlevlerini kullanır. CLI yükseltmeleri ve kurtarma işlemleri onun özel Unix soketi üzerinden devredilir, böylece kabuktan başlatılan bir ardıl işletim sistemi gözetiminden kaçamaz. Seçili backend'in özel denetim kimliği, gözetmen aramasından önce örnek ana dizinini belirler; özel bir genel soket hiçbir zaman çağıran kabuğun varsayılan örneğine yönlendirilmez. Kurtarma, örneği doğrulanmış denetim noktasından veya sertifikalı günlükten alır ve yürütme dizinini denetler. Bir guardian başka bir örneğin yükseltmesini veya kurtarmasını reddeder. Hiçbir genel HTTP uç noktası bu soketi dışa açmaz.

Periyodik bir guardian sağlık incelemesi operatör işlemi sayılmaz. Bu salt okunur inceleme tamamlanırken en fazla on saniye boyunca bir komut kabul rezervasyonu yapabilir. İkinci bir komut, etkin kurtarma veya kapatma reddedilir. Kabul aşaması, işe başlamadan önce yalıtım kontrollerini tekrarlar. Zaman aşımına uğrayan bir komut daha sonra asla yürütülmez ve `operationPending` rezerve edilen komutu içerir. Düzeltme guardian içinde yer alır: yalnızca backend'i değiştirmek daha eski bir guardian'ın kabul davranışını güncelleyemez.

Yönetilen sahibi kabul etmeden önce backend; yerel launchd/systemd ana PID'lerini, guardian ebeveynini ve Linux'ta ayrı sahip/backend cgroup'larını doğrular. Yalnızca yapılandırma veya ortam bayrakları yalıtımı kanıtlayamaz. Servis giriş noktaları, çalışma zamanını içe aktarmadan önce sabitlenmiş yapıtlarını doğrular. Backend adayları guardian'ın süreç grubunda kalır; sahip ve uygulama süreçleri kendi ayrı servislerinde kalır.

Bir backend çökerse, guardian onu yalnızca sertifikalı bir denetim noktasından veya kaydedilmiş yarıda kesilmiş bir etkinleştirmeden geri yükler. Guardian çökerse, işletim sistemi onu yeniden başlatır ve aynı sahiplik kontrolleri uygulanır. Kurtarma yeniden denemeleri sınırlı geri çekilme kullanır ve durum kanıtlanamadığında nedeni korur. `omnitron service status`, backend erişilemezken bile guardian tanılarını okur; özel `execution/supervisor.log`, `supervisor-state.json` ve `backend-startup.log` dosyaları temel kanıtları sağlar. Yaşayan doğrulanmamış bir backend hiçbir zaman çoğaltılmaz veya otomatik olarak sonlandırılmaz.

Sahip servisi, aynı konak önyüklemesinde yaşanan bir çökmeden sonra kasıtlı olarak yeniden başlamaz. Bazı klasik uygulamalar ayrı süreç grupları kullandığından, yeni bir sahip selefinin tüm süreçlerinin kaybolduğunu varsayamaz. Kalıcı bir makbuz temiz kapatmayı, yeni bir konak önyüklemesini ve belirsiz sahipliği birbirinden ayırır. Sahip kurtarmadan önce hayatta kalan süreçleri uzlaştırın; yalnızca makbuzu değiştirmek uzlaştırma değildir. Normal `omnitron down` hem servisleri hem uygulamaları durdurur, `omnitron up` ise onları tekrar başlatır. Yalnızca backend'i kapsayan işletim sistemi yeniden başlatmaları, sertifikalı bir denetim noktası mevcut olduğunda uygulamaları korur.

Sistem kapsamı için, root olmayan örnek sahibi olarak `omnitron service install --scope system --prepare` komutuyla hazırlık yapın, ardından bir yöneticinin incelenen birim dosyalarını bildirilen yollarına kurmasını sağlayın. Sistem birimleri o hesabı açıkça adlandırır. Uygulama çalışma zamanını root olarak hazırlamayın veya gizli verileri birim ortam yönergelerine kopyalamayın. Özel gözetim kaydı gerekli çalışma zamanı ortam değerlerini korur; birim tanımları yalnızca örnek yolunu taşır.

### Mevcut bir Linux düğümünü taşıma {#migrating-an-existing-linux-node}

Bağlı bir arka plan servisi kendi uygulama süreçlerinin sahibidir. Bağımsız sistem servislerine ilk geçişi, kontrollü bir uygulama yeniden başlatması gerektirir. Sonraki **backend** değiştirmeleri sahibi, uygulama PID'lerini ve çalışma zamanı bağımlılık bağlamalarını korur. Sahibin kendisini değiştirmek ise yine bir bakım penceresi gerektirir.

O düğümün Node yürütülebilir dosyasını ve kurulu bağımlılıklarını kullanarak mühürlenmiş bir kopya hazırlayın. Hiçbir şeyi durdurmadan önce uygulama önyükleme okuyucularını, operasyonel sağlığını, özel soket izinlerini, yerel gözetmen kimliğini ve kayıtlı ortamını doğrulayın. Eski yapılandırmayı, birim tanımlarını, proje kayıtlarını ve çevrimiçi SQLite yedeklerini saklayın; çalışan kurulumun yanında yeni sahip/backend birimlerini ve somut bir geri alma prosedürünü hazırlayın.

Bir sahip değiştirmesi ayrıca her iki yönde de soğuk uygulama kurtarma kontrolleri gerektirir. Aday ve geri alma sürümleri için gerçek proje kayıtlarına, yapılandırma girdilerine ve seçili arşivlere karşı standart sürüm kabulünü çalıştırın. Çalışan bir uygulamanın korunan başlatma tutamacı, bu girdiler değiştikten sonra yeni bir sahibin o sürümü yükleyebileceğini kanıtlamaz. Tek başına başarılı backend devir kontrolleri bu kurtarmayı nitelendirmez. Bakım penceresinden önce bildirim sapmalarını çözün; kurtarma sırasında özet doğrulamasını atlamayın.

Önyükleme alt süreçleri ve havuzları, uygulamanın bildirilen `cwd` dizinini kullanır ve yoksa proje dizinine geri döner. Kalıcı dosyalar oraya veya açıkça yapılandırılmış bir veri dizinine aittir; asla mühürlenmiş sahip çalışma zamanına değil. Bu sınırı gerçek alt süreçlerle doğrulayın; değişmemiş bir paket karma değeri, kurulu bir çalışma zamanı ağacına yapılan beklenmedik yazma işlemlerini mazur göstermez.

Mevcut örnek hesabını, ana dizini ve uygulama bağımlılık bağlamalarını koruyun. Root sahipliğindeki eski bir kurulumu başka bir hesaba taşımak ayrı bir geçiş işlemidir: uygulama dosyalarını, kimlik bilgilerini ve konteyner erişimini etkileyebilir. Otomatik `service install --prepare` akışı yeni sistem kurulumları için root olmayan bir hesap gerektirmeye devam eder. Mevcut root sahipliğindeki bir örneğin yönetici tarafından incelenen geçişi, o kimliği ve özel denetim yollarını açıkça korumalıdır; ikinci bir arka plan servisine veya paylaşılan soketlere yetki vermez.

Onaylanan bakım penceresi sırasında dosya izlemeyi devre dışı bırakın, uygulamaları zarifçe durdurun, süreçlerinin sonlandığını doğrulayın ve ardından eski arka plan servisini emekliye ayırın. Yerleşik yürütmeyi etkinleştirin, mühürlenmiş çalışma zamanını seçin ve bağımsız olarak gözetlenen iki servisi kurun. Backend'den önce sahibi başlatın. Başka bir düğüme geçmeden önce orijinal uygulama envanterini, operasyonel sağlığı, hazır kurtarma sertifikasını, ayrı yerel cgroup'ları ve kalıcı günlük teslimatını doğrulayın.

Süreç başlatma ile alan hazır olma durumunu ayrı planlayın. Bir akış işleyicisi eksiksiz bir gözlem penceresini yeniden oluştururken çevrimiçi olabilir; sağlıklı bir bağlantı veya çalışan bir PID çıktılarının kullanılabilir olduğunun kanıtı değildir. Kabul bütçesini iş yükünün gerçek veri gereksinimlerine, başlatma gecikmesine ve örnekleme temposuna göre belirleyin. Örneğin, beş dakikalık bir girdi penceresi sınırda ek bir tam dakika daha gerektirebilir. Genel amaçlı dört dakikalık bir sağlık zaman aşımı gereksiz bir geri almaya zorlar ve o girdide ikinci bir boşluk yaratır.

En son bekleyen kontrolü, nedenini ve geçen bekleme süresini kaydedin. Daha sonra kurulan başarılı bir bağlantı, tanıda daha önceki bir soket hatasının yerini alır; gerçek engel alan sağlığı olduğunda o bayat hatayı bildirmeyin. Özgün sağlık sonucunu koruyun ve geçene kadar bağımlı çıktıları tutun. Bir veri penceresi uyarısını temizlemek için asla tamlık uydurmayın, kaçırılan bir tahmini yeniden oynatmayın veya sağlıklı bir toplayıcıyı tekrar tekrar yeniden başlatmayın. Geri alma doğrulamasına da aynı hazır olma gereksinimlerini dahil edin. Çalışma zamanı geri yüklemesi başarılı olmuş ancak veri hazır olma durumu bekliyorsa, bu durumları ayrı bildirin ve bakım kaydını kapatmadan önce kurtarmayı doğrulayın.

Geri alma, servis sahipliğini, yapılandırmayı ve korunan çalışma zamanını geri yükler. Önce yeni sahibin ve uygulama süreçlerinin durduğunu kanıtlamalıdır. Yeni yazılan günlükleri, çoğaltma onaylarını ve uygulama verilerini saklayın: geçiş öncesi bir SQLite anlık görüntüsünü bunların üzerine geri yüklemeyin. Tanılama için başarısız geçişin çalışma zamanı ve yürütme günlüklerini koruyun.

Uzak uygulama dağıtımı, yerleşmiş ve mühürlenmiş bir yönetilen backend'i seçili çalışma zamanı, yerel guardian ebeveyni ve ayrı sahip/backend cgroup'ları aracılığıyla tanır. Bayat bir seçim veya uyumsuz bir süreç reddedilir. Bağlı `fleet upgrade` iş akışı, herhangi bir uygulamayı durdurmadan veya yeniden bağlamadan önce bağımsız olarak gözetlenen bir düğümü reddeder. Kayıtlı uzak yönetilen backend'ler için `fleet rollout`, yerel gözetmen için ise `backend upgrade <sealed-runtime>/packages/0/dist` kullanın. Uygulamalar tarafından hâlâ referans verilen çerçeve paketlerini koruyun.

## Mevcut migrasyonlarda sağlama toplamı meta verisi {#checksum-metadata-on-existing-migrations}

Mevcut bir prosedürel migrasyona bildirilen bir sağlama toplamı (checksum) eklemek,
şema işlemini değiştirmez. Soğuk seçim ve arka uç değiştirme tarafından kullanılan
ortak uyumluluk denetimi, bu değişikliği yalnızca tüm migrasyon dosyaları ile
klasörleri değişmediğinde ve bu sabit sağlama toplamı özellikleri çıkarıldıktan sonra
kayıt defterinin çalıştırılabilir sözdizimi birebir aynı olduğunda kabul eder. Adlar,
sıralama, içe aktarılan `up`/`down` bağlamaları ve SQL migrasyon referansları
değişmeden kalmalıdır. Dinamik girdiler, değiştirilmiş gövdeler, kancalar (hooks),
ek ifadeler ve halihazırda bildirilmiş bir sağlama toplamının değiştirilmesi reddedilir.
İnceleme, kayıt defterlerini içe aktarmadan veya migrasyon kodunu çalıştırmadan ayrıştırır.

Daha eski bir guardian hâlâ tüm kayıt defterini bayt bayt karşılaştırır. Aday CLI,
herhangi bir tahliye (drain) işlemine başlamadan önce bu kısıtlamayı açıklar. Seçili
arka ucu, yürütme sahibini ve uygulama süreçlerini koruyarak `migrationChecksumMetadata: 1`
özelliğine sahip bir guardian yüklemek için [mevcut guardian geçişini](#updating-the-guardian)
kullanın. Ardından `backend upgrade --check` komutunu ve gözden geçirilmiş arka uç
geçişini tekrarlayın. Bu işlem yürütme sahibi değişikliği gerektirmez; diğer yürütme
sahibi yetenek değişiklikleri ayrı bir bakım işlemi olarak kalır.

Bu uyumluluk denetimi tarafından hiçbir migrasyon geçmişi satırı yeniden yazılmaz
veya devralınmaz. Geçmişteki null sağlama toplamları, orijinal yürütme zamanları
dahil olmak üzere bilinmeyen olarak kalır. Daha eski bir kayıt defterine geri alma
(rollback), sağlama toplamı bildirimlerini kaldırabilir ancak veritabanındaki kayıtlı
sağlama toplamlarını asla kaldırmaz. Bu daha eski çalışma zamanı, söz konusu
bildirimleri doğrulayamayabilir; bu durum yeni bir bütünlük kanıtı olarak
raporlanmamalıdır. Değiştirilmiş SQL/şema ise hâlâ aşağıdaki ayrı şema planını
gerektirir.

## Uyumlu şema genişletme {#compatible-schema-expansion}

Şema değişiklikleri ve arka uç değiştirme ayrı işlemlerdir. `omnitron backend schema prepare` çalışan master'ın veritabanını okur ve özel bir plan kaydeder; `omnitron backend schema apply` ise bu planı normal Omnitron migrasyonlarıyla aynı Kysera danışma kilidi (advisory lock) altında uygular veya sürdürür.

Etkin başlatıcı (launcher) bu komutlardan önceki bir sürüme aitse, doğrulanmış adayı doğrudan çağırın: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Bir artifaktı tek başına yüklemek onu seçmez veya çalışan başlatıcıyı güncellemez. Başarılı arka uç etkinleştirmesinden sonra kararlı başlatıcı seçili sürümü kullanır.

Hazırlık öncesinde, mevcut migrasyon kayıt defterini korurken şema genişletme protokolü 1'i destekleyen bir uyumluluk köprüsünü etkinleştirin. Bağımsız servisler için guardian'ı şema planlarını anlayan bir sürüme güncelleyin. Her iki adım da yürütme sahibini ve uygulama süreçlerini korur. Uyumluluk protokolüne sahip olmayan eski bir arka uç reddedilir.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Hazırlık işlemi, mühürlenmiş adayı arka uç olarak seçmeden veya çalıştırmadan yükler. Omnitron 0.4.13'ten itibaren arka uç devriyle aynı güncel sahiplik incelemesini kullanır: veritabanı incelenirken bilinen, yerel olarak sahip olunan bir yedekleme devam edebilir. Bu inceleme ne yedeklemeyi iptal eder ne de kurtarmayı onaylar. Şemayı uygulamak hâlâ geçerli bir boşta kurtarma sertifikası gerektirir; hazırlık tek başına hiçbir DDL işlemine yetki vermez. Plan; her iki tam çalışma zamanı karma değerini (hash), örneği (instance), gerçek PostgreSQL veritabanı ve şema kimliğini, değişmemiş migrasyon gövdelerini, sıralı kayıt defterini, kesin yeni sağlama toplamlarını, mevcut geçmişi ve korunan yürütme sahibini tanımlar. Veritabanı parolası içermez. Yalnızca adayın gözden geçirilmiş politikasında geriye dönük uyumlu genişletmeler olarak açıkça bildirilen migrasyonlar nitelendirilir. Tek başına yeni bir dosya adı yeterli değildir. Yayımlanan 0.4.13 politikası; replikasyon alındı sonuçlarını, metrik geçmişini, küme kiralamalarını (cluster leases) ve null olabilir ardışık düzen kabul kayıtlarını kapsar. Her aday desteklediği genişletmeleri `schema-expansion-policy.ts` içinde bildirir. Çalışma zamanı geri alması eklenen sütunları ve verilerini korur. Gözden geçirilmiş istekleri veya kurtarma geçmişini silmek için yıkıcı bir down migrasyonu çalıştırmamalıdır. Korunan geri alma çalışma zamanını genişletilmiş şemaya ve herkese açık DTO projeksiyonuna karşı doğrulayın.

Uygulama (apply) işlemi canlı örneği ve seçimi yeniden doğrular. DDL çalıştırmadan **önce** kesin uyumluluk alındısını kalıcı olarak yayımlar, ardından Kysera'nın kilitli bağlantısı üzerinden geçmişi tekrar denetler. Veritabanı kilit alımı kilit başına beş saniye, tekil ifadeler ise altmış saniye ile sınırlandırılmıştır; engellenmiş bir veritabanı sınırsız bir şema beklemesi yerine hata üretir. Bir koordinatör kesintisi onaylanmış bir planı yarım bırakabilir: aynı `apply` komutunu yeniden çalıştırın. İşlenmiş (committed) eklemeler kayıtlı sağlama toplamlarıyla tanınır ve yeniden oynatılmaz. İlgisiz geçmiş değişiklikleri, kaymalar (drift), eksik tanımlar veya farklı bir veritabanı işlemi durdurur.

Arka plan süreci (daemon) günlüğü artık Kysera'nın null olabilir sağlama toplamı sütunu aracılığıyla yeni içerik sağlama toplamlarını saklar. Mevcut adlar, zaman damgaları ve bilinmeyen eski sağlama toplamları değişmeden kalır; bu durum eski kaynağı geriye dönük olarak doğrulamaz. Salt okunur inceleme bu sütunu asla oluşturmaz. Migrasyon kurulumu sırasında Kysera mevcut kilidini tutarken bu sütunu ekler. Dağıtılmış günlük ve kilit kimliği korunur.

Bir uyumluluk çalışma zamanı, gelecekteki migrasyon geçmişini yalnızca özel bir alındı kendi değişmez artifaktı, orijinal migrasyon gövdeleri, veritabanı kimliği ve gözlemlenen her gelecek sağlama toplamıyla eşleştiğinde kabul eder. Bu aynı zamanda bir migrasyon işlendikten sonra ancak koordinatör planı tamamlandı olarak işaretlemeden önce sonlandığında soğuk yeniden başlatmayı da destekler. Bilinmeyen veya sağlama toplamı olmayan gelecek satırlar reddedilir. Bir uyumluluk çalışma zamanı sahip olmadığı migrasyonları geri alamaz.

`d52ccdde` içeren derlemelerde **Linux storage degraded** uyarısı, master üzerinde
PostgreSQL migrasyonu `018_host_storage_alert`'ı ve SQLite düğümlerinde
`002_host_storage_alert` migrasyonunu ekler. Genişletme öncesinde, yerel olarak
üretilen uyarıları kimliği doğrulanmış bir düğümden alınan olaylardan ayırt edebilen
uyumlu bir arka uç çalıştırın. Omnitron korunan yazıcıyı ve kesin migrasyon
gövdesini doğrular. Kaynağı belirlenemeyen önceki bir olay geçmişte doğrulanmamış
olarak kalır. Master, yerel alındısında yeni şemayı her iki mühürlenmiş çalışma
zamanına bağlar. Bir SQLite düğümü kendi migrasyonunu başlangıçta uygular ve
yerel geçmişi bozulmadan o uyumlu arka uca geri dönebilir.
[Ana bilgisayar depolama tanılama](./diagnostics.md#host-storage-health)

Korunan köprüye dönmek için `backend upgrade <bridge-dist> --schema-plan <same-plan>` komutunu kullanın. Şema genişletilmiş olarak kalır. Hem yükseltme hem de geri alma, uygulanan planı ve veritabanını yeniden doğrular; `--schema-plan` genel bir uyumluluk geçersiz kılma bayrağı değildir. Geri alma gerekli olduğu sürece planını, alındısını, alındı dizinini ve her iki mühürlenmiş sürümü saklayın.

Omnitron 0.4.13'ten itibaren, durdurulmuş bir yönetilen örnek aynı uygulanmış kanıtı kullanarak yüklü bir çalışma zamanını seçebilir:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Veritabanı, özel yönetilen ortam aracılığıyla incelenir. Orijinal geri alma ikili dosyası sabitlenmiş olarak kalır; düzeltilmiş bir aday, hedefin eksiksiz master ve düğüm migrasyon ağacını korumalıdır. Yayımlanan onay, veritabanı kimliği, kayıt defteri sırası, sağlama toplamları ve geçmiş yeniden doğrulanır. İnceleme salt okunur PostgreSQL oturumları kullanır. Herhangi bir DDL veya yeni onay ima edilmez. Normal durdurulmuş servis gereksinimi ve altyapı incelemesi geçerliliğini korur. Gözden geçirilmiş bilinmeyen bir yedekleme gibi diğer kalıcı biçimler, SQL şeması uyumlu olsa bile daha eski bir arka ucu bağımsız olarak yasaklayabilir.

Uygulama düzeyinde bir geri almadan sonra eklemeli şema halihazırda işlenmiş (committed) olabilir.
**Birebir aynı migrasyon tanımlarına** sahip düzeltilmiş bir aday için, korunan ve
uygulanmış plandan yeni bir bağlama (binding) hazırlayın:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Hazırlık; orijinal mühürlenmiş çalışma zamanlarını, veritabanı kimliğini, kayıt defteri
sırasını, migrasyon gövdelerini, sağlama toplamlarını ve eksiksiz yürütme geçmişini
doğrular. Orijinal taban çizgisini korur; eski bilinmeyen sağlama toplamları bilinmeyen
olarak kalır. Yeni bağlamayı uygulamak aynı migrasyon kilidini alır ve gözden geçirilmiş
genişletme zaten tamamlanmış olduğunda hiçbir DDL işlemi gerçekleştirmez. Tamamlanmamış
bir plan önce sürdürülmelidir; yeni bir migrasyon, değiştirilmiş geçmiş veya yabancı bir
geri alma çalışma zamanı reddedilir. Orijinal plan ve alındı, denetim ve geri alma için
kullanılabilir kalır.

Bu iş akışı şu anda master PostgreSQL genişletmelerini kapsar. Yerel düğüm SQLite geçişleri, yıkıcı şema değişiklikleri, sıralama değişiklikleri ve dağıtılmış migrasyon gövdelerinde yapılan düzenlemeler ayrı bir kullanıma sunma (rollout) gerektirir. Hiçbir herkese açık Console uç noktası şema planlarını veya yerel artifaktları çalıştıramaz.

## Guardian'ı güncelleme {#updating-the-guardian}

`omnitron backend guardian`, guardian'ı backend seçimi ve execution owner'dan bağımsız olarak yönetir. Desteklenen kullanıcı servisleri ve uygun root sahipliğindeki Linux sistem servisleri için `omnitron backend guardian prepare` bir plan kaydeder ve `omnitron backend guardian apply` bu planı uygular veya devam ettirir:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

`guardian prepare` komutuna `packages/0/dist` alt dizinini değil, mühürlenmiş çalışma zamanı kökünü (sealed runtime root) verin. Derlenmiş olan bu alt dizin `backend upgrade` için girdidir; guardian yükleyicisi kendi dosyalarını çalışma zamanı manifestinden çözümler. Gözden geçirilmiş geri alma (rollback), bu sürümler farklı olduğunda her rolün kayıtlı yapıtını kullanır.

`--check` seçeneğini sağlayan bir yönetim çalışma zamanı kullanın. Bu seçenek, geçişi başlatmadan hazırlanmış planı okur ve seçili backend'i, owner'ı, envanteri, bekleyen işlemleri, yerel birimi (native unit) ve Linux durdurma sınırını yeniden denetler. Onay öncesinde `phase: prepared` ve `checked: true` değerlerini gözden geçirin. Tamamlanmış bir plan önceki alındısını `checked: false` ile döndürür; bu güncel bir hazırlık denetimi değildir. Uygulama (`apply`) adımı bu denetimleri kurulum kiralaması (installation lease) altında tekrar gerçekleştirir.

Güncel kanıtları gözden geçirdikten sonra aynı planı ayrı olarak uygulayın.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Kurulu başlatıcı bu komutlardan önceki bir sürüme aitse adayın `node` çalıştırılabilir dosyasını ve `packages/0/dist/cli/omnitron.js` dosyasını doğrudan çağırın. Hazırlık aşaması mühürlenmiş yönetim çalışma zamanını doğrular ve kurar, yüklü birim dosyasını ve mevcut owner/uygulama kimliklerini kaydeder ve özel bir plan saklar. Servisleri durdurmaz. Kayıt, kurtarma amacıyla özgün gözetim (supervision) yapılandırmasını ve birimini içerir; içeriğini dışa yayınlamayın.

Hizmet veren backend, herkese açık soket yolunu kimliği doğrulanmış özel kontrol servisi üzerinden sağlar. Bu yapılandırmayı okumak için kurtarma sertifikası gerekmez. `backupHandoffProtocol: 1` ile plan, geçişin iptal edebileceği yerel sahiplikteki kesin yedekleme denemelerini de kaydeder. Hazırlık ve `--check` bu işlemleri yalnızca inceler. Geri yüklemeler, bilinmeyen sonuçlar ve yerel sahipliği doğrulanmamış işlemler engelleyici olarak kalır.

Uygulama adımı, gözden geçirilmiş referansları olağan backend devrine (handoff) iletir. Hazırlık öncesinde ve eski guardian emekliye ayrılmadan önce dondurulmuş kontrol noktasına (checkpoint) karşı geçiş, seçili backend yapıtını ve devralma sözleşmesini (adoption contract) yeniden doğrular. Zaten tamamlanmış bir deneme yeniden oynatılmadan gözlemlenir; yeni veya değişmiş bir etkin deneme yeni bir plan gerektirir. Onaylanan yedeklemeler boşaltıldıktan sonra backend sıkı kontrol noktasını alır ve bir etkinleştirme niyeti (activation intent) kaydeder. Omnitron ancak bundan sonra guardian'ın yerel işletim sistemi işini durdurur, birimini ve özel yapılandırmasını değiştirir ve yeni guardian'ı başlatır. Mevcut backend sürümü yeni bir denetleyici dönemiyle (controller epoch) geri yüklenir. Owner ve uygulama süreçleri kendi ayrı işlerinde kalır. Backend kontrolü geri yüklenirken CLI ve Console istekleri duraklatılır.

Hazırlık yanıtı kaybolursa plan, plan kimliğini, çalışma zamanı karmasını (hash), PID'yi, seçim revizyonunu, denetleyici iznini (grant) ve yapılandırma özetlerini (iptalde temizlenir) sabitleyen kalıcı bir SHA-256 `prepareBinding` ile `preparing` durumunda kalır. Aynı planı sürdürmek özgün denetleyici biletini ve eşleşen bağlamayı gözlemlemek zorundadır; onayı alınmamış bir hazırlığı asla tekrarlamaz veya eksik bir yanıttan başarı sonucu çıkarmaz.

Bir plan inceleme beklerken bir havuz (pool) bir worker'ı geri dönüştürebilir. Salt okunur denetim, emekliye ayırma öncesinde değişmiş bir envanteri reddederse yeni bir plan hazırlayın ve yeni PID ile envanter kanıtlarını gözden geçirin. Eski alındıyı koruyun. Geçiş başladıktan sonra gerçekleşen bir değişiklik, özgün aşamanın ve kontrol noktasının incelenmesini gerektirir.

Plan kaldığı yerden devam ettirilebilir: bir koordinatör kesintisinden sonra aynı `apply` komutunu çalıştırın. Değişmiş birimleri, farklı bir owner'ı, değişmiş uygulama envanterini veya çakışan bir etkinleştirmeyi reddeder. Tamamlanmış bir plan başka bir süreç başlatmadan özgün alındısını döndürür; güncel durum için `omnitron backend status` kullanın. Önceki bir guardian'a dönmek için, saklanan mühürlenmiş çalışma zamanı için yeni bir plan hazırlayın. Veritabanı geçişi (migration) yapılmaz ve backend adayı uyumluluk denetimleri geçerliliğini korur.

Guardian değişimi, kullanıcı launchd/systemd servislerini ve yüklü, bağımsız olarak durdurulabilir bir birime sahip root sahipliğindeki Linux sistem servislerini destekler. Sistem kapsamı için hazırlık aşaması kurulu birimi, çalıştırılabilir dosyasını, durdurma yayılımını (stop propagation), kancalarını (hooks) ve drop-in yapılandırmalarını denetler. Uygulama adımı bu özellikleri yeniden denetler ve birimin hesabını, ortam değişkenlerini ve çalışma dizinini korur. Çitli filo devrinden (fenced fleet handoff) önceki kurulumlar için ayrı bir guardian planı hazırlayıp gözden geçirin. Execution owner'ın çalışma zamanını güncellemek hâlâ bir uygulama bakım penceresi gerektirir.

Linux üzerinde, guardian cgroup'unun tamamı yalnızca kayıtlı guardian ve backend'i içermeli ve dolu alt gruplar (descendants) bulunmamalıdır. Bir ret durumunda göreli grup ile beklenen/gözlemlenen PID'ler, donmuş veya belirsiz grup durumundan ayrı olarak raporlanır. Bir sağlık denetimi kök grupta kısa süreliğine başka bir süreç başlatabilir. Hazırlık sırasında ve `applySupervisorTransition` içindeki boşaltma sonrası durdurma sınırı denetiminde Omnitron, her iki özgün süreç de mevcut olduğunda (`revalidate` geri çağrımıyla `observeServiceFence`) tam denetimler arasında 1,5 saniyeye kadar bekleyebilir. Geçici alt süreç çıktıktan sonra guardian birimini durdurmadan önce aynı süreç yaşam sürelerini doğrular ve owner envanterini, önyükleme kaydını, geçiş planını, seçimi ve etkinleştirmeyi yeniden doğrular (hazırlık, etkinleştirme veya emekliye ayırma adımlarını asla tekrarlamaz). Ret devam ederse raporlanan PID'leri inceleyin. Eksik bir süreç, dolu bir alt grup veya belirsiz bir grup durumu denetimin başarısız olmasına yol açar. İnceleme ve uygulama adımları, birimi durdurmadan önceki denetim de dahil olmak üzere mevcut kapsamı anında denetler.

Çekirdek `cgroup.procs` dosyasını sırasız bir süreç kümesi olarak tanımlar ve bir okuma sırasında bir PID'yi tekrarlayabilir. Okuyucu, ek veya eksik süreçlerin kesin biçimde reddedilmesini korurken sıralamayı ve yinelenen girdileri normalleştirir. Süreç yaşam süreleri, çalıştırılabilir dosya kimlikleri ve cgroup üyeliği bağımsız olarak iki kez denetlenir; normalleştirme bu denetimlerden feragat etmez. Bkz. [Linux cgroup v2 arayüzü](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Kurtarma kontrol noktası izleyicisi meşgul bir anlık görüntüyü 250 ms sonra bir kez yeniden dener. Bu, kısa bir metrik boşaltmasının ortak beş saniyelik periyodun aynı fazında tekrar tekrar örneklenmesini önler. Meşgul bir owner hiçbir zaman onaylanmaz: denetleyici nesli (controller generation), sürmekte olan işlemler ve sahiplik revizyonu yine de uyuşmalıdır. Kalıcı olarak meşgul durum `pending` olarak kalır ve izleyiciyi durdurmak zamanlanmış yeniden denemeyi iptal eder.

## Owner kapatma sınırları {#owner-shutdown-boundaries}

Bir owner güncellemesi, backend devrinden ayrı bir bakım işlemidir. Yerel servisi kaldırmadan (unload) veya değiştirmeden önce uygulamaları özel owner kontrol servisi üzerinden boşaltın, PID'lerinin sonlandığını doğrulayın, owner için zarif kapatma (graceful shutdown) isteyin ve kalıcı temiz alındısını bekleyin. Bir zaman aşımı başarısız bir geçiş anlamına gelir; ikinci bir owner başlatmayın veya bir sonraki ana bilgisayara geçmeyin.

Yeni systemd owner birimleri, kendi cgroup'larını ve `Restart=no` ayarını korurken `SendSIGKILL=no` kullanır. Bir durdurma zaman aşımı, çözümlenmemiş süreçleri açık kurtarma için bırakır; zorla sonlandırmaya (forced kill) yetki vermez. Mevcut kurulu birimler, gözden geçirilmiş bir birim güncellemesine kadar eski ayarlarını korur. launchd sonlu işletim sistemi zaman aşımını korur: sonsuz bir sistem kapatma zaman aşımı ayarlamak yerine işini kaldırmadan önce özel zarif kapatmayı tamamlayın.

Owner kapatma aşamalarını (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`) günlüğe kaydeder. Uygulama durdurma hataları son süreç yöneticisi sonlandırma girişimini atlamaz. Başarısız olan herhangi bir uygulama durdurma, yönetici boşaltma, sonlandırma veya kalıcılaştırma adımı temiz bir alındı oluşmasını engeller; yinelenen kapatma çağrıları bu başarısız sonucu korur. Yerel PID yaşam süreleri ve boş süreç grupları yine de bağımsız olarak doğrulanmalıdır. Herkese açık uygulama `stopAll` çağrısı yöneticiyi kullanılabilir bırakır; son kapatmayı yalnızca owner/yaşam döngüsü gerçekleştirir. Temiz olmayan bir alındıyı ve yerel günlüğü koruyun. Kurtarma; kayıtlı owner yaşam süresi, durdurulmuş uygulama envanteri ve boş işletim sistemi süreç grupları hakkında kanıt gerektirir; tek başına bir alındıyı değiştirmek asla kanıt değildir. Açık bir mutabakat (reconciliation) kaydederken bu kanıtları ve özgün alındıyı saklayın.

Açık çökme mutabakatı macOS üzerinde launchd'yi ve Linux üzerinde systemd sistem servislerini destekler. CLI, ayrı olarak onaylanmış bir boşaltma öncesinde yerel gözlemi mühürler, ardından tek kullanımlık bir onay (acknowledgment) vermeden önce onu tekrar doğrular. Hazırlık aşaması, kayıtlı tüm önceki owner kimliklerinin artık var olmadığının kanıtlanmasını ve canlı bir owner soketi bulunmamasını gerektirir. Hayatta kalan bir backend/guardian ve soketi mühürlü envanterde kalır; bunlar gözden geçirilebilir bir plan hazırlamayı engellemez. Ancak onay öncesinde, kayıtlı tüm uygulama süreçleri ve soketleriyle birlikte durdurulmaları gerekir. Hazırlık aşaması asla bir boşaltmaya yetki vermez veya yeni bir owner başlatmaz. Değiştirilen yeni owner, miras alınan tanımlayıcılı bir çekirdek kilidi (macOS'ta `lockf`, Linux'ta `flock`) altında aynı kanıtları denetler. Yardımcı sürecin çıkışı kilidin Node tarafından tutulmasını sürdürür; sürecin ölümü ise bayat kilit dosyası silmeye gerek kalmadan kilidi serbest bırakır. Özgün temiz olmayan alındı bozulmadan kalır ve kalıcı bir tüketim kaydı, kesintiye uğramış onay yayımlamaları genelinde yeniden oynatmayı önler.

macOS kanıtları; launchd alan adını ve önyükleme oturumu UUID'sini, PID doğum kimliklerini, gözlemlenen alt süreçleri, tutulan süreç gruplarını ve yürütme dizini Unix soketlerini birbirine bağlar. Node dışı worker'ları da kapsar. Ana bilgisayar ve süreç yaşam süresi çitleri kararlı `kern.bootsessionuuid` değerini paylaşır; eski `kern.boottime` metninin değişmesi asla bir yeniden başlatma kanıtı değildir. Kirli bir eski alındı korunur ve geçerli UUID'ye yalnızca açık mühürlü mutabakat ile bağlanabilir. Temiz eski kapatma alındıları olağan başlatma için geçerliliğini korur; günlük birleştirme işlemi karşılaştırılamayan canlı eski yazıcıları tutar. Süreç doğum zamanları; günlük kurtarma, yerel owner kanıtı ve dağıtım koordinasyonu için tek bir ortak kimlik sözleşmesi üzerinden UTC olarak toplanır. Eski bir yerel saat kimliği, PID'si canlı olduğu sürece belirsiz kalır; gözlemcinin saat dilimini değiştirmek süreç ölümünü kanıtlayamaz veya bir güncelleme çitini serbest bırakamaz. Yeni macOS kurtarma planları protokol 2 kullanır; bu nedenle daha eski kurtarma araçları UTC kimliğini yanlış yorumlamak yerine bunları reddeder. Böyle bir plan için güncel kurtarma aracını ve owner'ı kullanın; eski bir owner ayrıca gözden geçirilmiş uyumlu bir kurtarma prosedürü gerektirir. Dağıtım günlükleri, geri alma sırasında eski backend'lerin canlı bir yazıcıyı ihtiyatlı biçimde koruması için kurallı yaşam süresinin yanında null bir eski doğum alanı tutar. Linux cgroup'larının aksine, süreç grupları gözlemden önce ayrılıp başka bir ebeveyne bağlanmış (reparented) kayıt dışı bir süreci ortaya çıkaramaz. Kayıtlı grubun tamamını sağlayın ve boşaltmayı bağımsız olarak denetleyin; eksik yerel gözlemler kurtarmayı reddeder. Kurtarma işlemi hiçbir zaman süreçlere sinyal göndermez veya tutamaçlarını (handles) devralmaz. Bkz. [CLI kurtarma prosedürü](./cli.md#recover-after-an-execution-owner-crash).

## Owner günlük yönlendirmesini değiştirme {#changing-owner-log-routing}

Güncel Omnitron tarafından oluşturulan bir launchd birimi yapılandırılmış stdout'u stderr ile birlikte korur; systemd ise yerel günlüğü kullanır. Yollar ve saklama sınırları için bkz. [owner ve gözetmen günlükleri](./observability.md#owner-and-supervisor-journals). Önceden oluşturulmuş launchd birimleri hâlâ `StandardOutPath=/dev/null` içerebilir.

Yalnızca günlüklemeye yönelik bir düzeltme için owner çalışma zamanını, Node çalıştırılabilir dosyasını, argümanları, ortam değişkenlerini ve yeniden başlatma politikasını birebir koruyun. Kurulu birimi yedekleyin ve yalnızca stdout hedefini değiştirin. İşi kaldırmadan önce geri almayı hazırlayın: yalnızca diskteki bir plist dosyasını değiştirmek canlı owner'ın stdout akışını onarmaz. Backend'i ve owner'ı zarifçe durdurun, temiz owner kapatma alındısını doğrulayın, düzeltilmiş işi yeniden yükleyin, ardından backend'i ve kesin uygulama envanterini geri yükleyin. Yeni JSON kayıtlarının ve stderr'in hedefe ulaştığını doğrulayın. Başlatma veya uygulama sağlığı başarısız olursa aday işleri zarifçe durdurun ve kaydedilmiş birimi aynı sabitlenmiş çalışma zamanıyla yeniden yükleyin. Veritabanlarını ve deney verilerini koruyun; yeni yazımların üzerine bayat bir veritabanı anlık görüntüsü geri yüklemeyin. Belirsiz bir owner kapatması otomatik bir ikinci owner başlatmayı değil, mutabakat gerektirir.

## Uzun ömürlü RPC istemcileri {#long-lived-rpc-clients}

Backend ayrıca kopan bir özel soketin ardından yerleşik yürütme sahibine yeniden bağlanır. Her bağlantı, tutulan olay imleçlerini, onayları veya mutasyonları göndermeden önce soket sahipliğini ve izinlerini yeniden kontrol eder, ardından sahip kimliğini doğrular. Farklı bir sahip hiçbir zaman otomatik olarak devralınmaz. Gözlem yoklaması, dört saniyelik istek zaman aşımına sahip kendi aktarım katmanını kullanır; yavaş bir izleme isteği terk edilmiş yoklamaların birikmesine yol açamaz veya uzun süren bir uygulama işlemini kesintiye uğratamaz. Bir onay hatası, gözlem hatasından ayrı bir tanılama kaydı oluşturur. İlgili işlem başarılı olduğunda her ikisi de çözümlenir.

Eşzamanlı gözlem istekleri aynı bekleyen işlemi paylaşır. Yeniden oynatmanın etkinleştirilmesi, halihazırda periyodik bir yoklama çalıştığı için erken dönmek yerine kalıcılık ve onay dahil olmak üzere o işlemin tamamlanmasını bekler. Başarısız bir yazma veya onay işlemi yine de sahip günlüğünde kayıt bırakır ve teslimat tanılama kaydı oluşturur; tek başına bir gözlemin tamamlanması kalıcı teslimatın kanıtı değildir.

`createDaemonClient()` tarafından döndürülen istemciler ve filo TCP istemcisi, bir backend bağlantısı koptuktan sonraki ilk çağrıda yeniden bağlanır. `client.service(name)` ile elde edilen servis tutamaçları kullanılabilir durumda kalır: her çağrı servisi mevcut bağlantı üzerinden çözümler. Keşif, serileştirme, uzak özellikler ve akış aktarımı yine Netron'un sorumluluğundadır.

Yinelenen veya eşzamanlı `Netron.connect(address)` çağrıları o örnek üzerinde tek bir kalıcı eş paylaşır. Açık bir değiştirme işlemi, geçersiz hale gelmiş zamanlanmış bir yeniden bağlantıyı iptal eder. Ayrı yetkililer veya bağımsız sahiplikli bağlantılar, benzersiz kimliklere sahip ayrı Netron örnekleri gerektirir.

İkili aktarım el sıkışmalarının sınırlı bir yaşam süresi vardır. Bağlantının kesilmesi tamamlanmamış bir bağlantıyı derhal reddeder; Netron'un durdurulması ise bekleyen el sıkışmaları ve yeniden bağlanma zamanlayıcılarını iptal eder. Önceki bir bağlantıdan gelen geç bir kopma olayı, aynı kimliğe sahip yeni eş bağlantıyı kaldıramaz.

Bağlantı koptuğu sırada halihazırda gönderilmiş olan bir çağrı, `pendingPacketId` değerini de içerecek şekilde `TransportLostError` ile derhal reddedilir. Bu bir istek zaman aşımı değil, sonucu bilinmeyen bir durumdur. **Hiçbir zaman otomatik olarak yeniden oynatılmaz:** yanıtın gelmemesi bir mutasyonun işlenmediğini kanıtlamaz. İsteği yeniden gönderip göndermemeye karar vermeden önce işlem kimliğini veya mevcut durumu inceleyin. Eski bağlantıya ait canlı akışlar ve referanslar, tüketicileri tarafından yeniden açılmalıdır.

Düzenli bir devir sırasında, kabul edilmiş işler tamamlanırken yeni istekler ve görevler açık bir `SHUTTING_DOWN` reddi alır. Zorunlu bir bağlantı kesilmesi yine de bir yanıtın ulaşılamaz kalmasına yol açabilir. Kalıcı günlük ve metrik teslimatı ayrı bir protokoldür: günlükler/giden kutuları, bir veritabanı işlemesi onaylanana kadar özgün kimlikleri korur; böylece kaybolan onaylar güvenle yeniden oynatılabilir. Bkz. [yakalama, kalıcılık ve yeniden oynatma](./observability.md#capture-persistence-and-replay). Genel RPC çağrıları, canlı akışlar ve rastgele olay işleyicileri, aktarım katmanının yeniden bağlanmasından kalıcı teslimat özelliği kazanmaz.

Backend değiştirmeye güvenmeden önce uzun ömürlü tüketicileri bu istemciye güncelleyin. Backend'i güncellemek, başka bir süreçte zaten yüklenmiş olan istemci kodunu değiştiremez; ham bir servis vekili tutan eski tüketicilerin güncellenmiş bağımlılıkla ayrı ve kontrollü bir şekilde yeniden başlatılması gerekir. Özellikle kayıtlı çalışma zamanı bütünlük denetimlerine sahip uygulamalar için bu bağımlılığı backend'den bağımsız olarak sabitleyin.

## Kısa ömürlü soket yoklamaları {#short-lived-socket-probes}

Titan PM, eski Unix soket dosyalarını kaldırmayı değerlendirmeden önce kontrol eder. Canlı bir bağlantı ilk sunucu karşılamasına, EOF'ye veya sınırlı 250 ms'lik zaman aşımına kadar açık kalır; yalnızca eski ve sahipsiz bir yoldaki açık bir `ECONNREFUSED` hatası dosyanın kaldırılmasına izin verir. Bu, backend başlatılırken korunmuş bir uygulama karşılama mesajını göndermeden hemen önce bağlantının kapatılmasını önler.

Netron ayrıca bağlantı kapandığında gönderilmemiş bir karşılama mesajını iptal eder ve yazma sonucunu gözlemler. El sıkışma öncesinde beklenen bir kapanma bir hata ayıklama olayıdır; açık bir bağlantıdaki yazma hatası ise `connectionId`, aktarım bilgisi ve `phase: handshake` içeren bir hata olarak kaydedilir. Tüm aktarım yazma hatalarını bastırmayın: başarısız bir uygulama RPC'si kendi teslimat değerlendirmesini gerektirir.

## Kesintiye uğramış işlem {#interrupted-operation}

İşlem yapmadan önce özgün komutun hatasını ve özel yürütme dizinini kontrol edin. Kontrol noktası içeriklerini hiçbir zaman yazdırmayın veya yayınlamayın: bunlar çözümlenmiş yapılandırma ve ortam değişkenlerini içerir.

| Durum | Eylem |
| --- | --- |
| Genel RPC kapalıyken salt okunur durum bilgisi gerektiğinde | `omnitron --json backend recover /absolute/private/handoff-ID.json --check`, durumu değiştirmeden aşamayı, `previousAdoptionChecked` ve `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` veya `unconfirmed`) değerlerini raporlar |
| Hazırlandı, özgün backend henüz devreden çıkmadı | `omnitron backend abort /absolute/private/handoff-ID.json` özgün backend'i sürdürür |
| Backend devreden çıktı veya aday başarısız oldu; canlı backend yok | `omnitron backend recover /absolute/private/handoff-ID.json` yeni bir dönem ile önceki yapıtı geri yükler |
| Halef hazır, ancak seçim yayını kesintiye uğradı | `backend recover` yapıtını, sahibini, dönemini ve envanterini doğrular, ardından mevcut süreci onaylar |
| Geri yüklenen kaynak `ready` yayınlayıp çıktıktan sonra yönetilen macOS kullanıcısı `prepared` beklemesi | Onaylanmamış beklemeyi arşivlemek ve aynı sürümle devam etmeye yetki vermek için önce `omnitron --json backend recover --certified-source --check`, ardından `--review <sha256>` çalıştırın |
| Backend işaretçisi ilgisiz bir canlı sürece veya özgün etkin backend'e ait | Kurtarma devralmayı reddeder; inceleyin veya henüz devreden çıkmamış bir hazırlığı iptal edin |
| Sahip sonlandı, envanter değişti veya kontrol noktası bayatladı | Otomatik kurtarma reddedilir; bakım planlamadan önce gerçek uygulama durumunu uzlaştırın |
| Günlük işlemesi belirsiz | Kurtarma, başka bir dönem hazırlamadan önce kalıcı izni okur |

Kurtarma kontrol noktaları, proje durumunun sürekli güncellenen bir yedeğini değil, belirli bir değiştirme işlemini tanımlar. İlgisiz yapılandırma veya uygulama değişikliklerinden sonra yeniden oynatılmamalıdırlar.

Önceki backend'in sahip `prepared` durumundayken çıkış yaptığı yönetilen macOS kullanıcı kurulumlarında, hazırlanmış kaynak kurtarma işlemi `preparedSourceRecoveryProtocol: 1` bildiren bir yedek koruyucu gerektirir. Koruyucu değişimi, `bootout` ve `bootstrap` arasında hem çıkış yapmış PID'yi hem de kaldırılmış launchd denetimini doğrular ve `bootstrap` öncesinde `started` kaydını yazar; böylece kesintiye uğramış bir adımın sürdürülmesi hiçbir zaman mükerrer `bootout` veya `bootstrap` çağrısı yapmaz. Kalıcı bir bekleme altında koruyucu, kaybolmuş bir onayı yeniden denemek yerine yalnızca kesin özgün işlenmemiş bileti iptal eder ve kalıcı `controllerId` değeriyle tek bir yedek bilet ister.

Bir `preparedSource` devrinde kurtarılmış altyapı doğrulanırken, zaman aşımına uğrayıp donmuş bir Docker sağlık yoklaması (`exitCode: -1`), yalnızca birebir aynı konteyner kimliği, `startedAt`, çalışan/sağlıklı durum ve kesin olarak ilerleyen zaman damgaları için daha sonraki başarılı bir yoklama (`exitCode: 0`) tarafından geçersiz kılınabilir. `omnitron backend installation --recovery`, ortam denetimlerini yazıcı denetimlerinden ayırır ve kesin `stateMismatch` kategorilerini (`readiness`, `probe-identity`, `probe-time`, `state` veya `missing`) raporlar. `--certified-source` devamlılığı sırasında, çalışan havuzu rotasyonuna yalnızca uygulama üyeliği, nesiller, izlemeler ve çalışan sayıları eşleştiğinde ve yerel altyapı devralması yeniden doğrulandığında izin verilir.

## Tanılama ve erişim {#diagnostics-and-access}

`omnitron status --json` çıktısı `execution` alanını içerir; `omnitron backend status --json` ise sahip PID/kimliğini, denetleyici dönemini, aşamayı, gözlem yaşını ve engelleyicileri raporlar. Sahip bağlantısının olmaması uygulama durumunu bilinmez kılar. Backend, bir kontrol kanalı hatasından uygulamaların durduğu sonucunu çıkarmaz. `execution.connection` alanı `connected`, `unavailable` veya `owner-changed` durumunu, son başarılı gözlem zaman damgasını ve somut bir hatayı raporlar. Beş saniyeden eski bir gözlem, başarısız bir istek dönmeden önce bile kullanılamaz sayılır. Uygulama envanteri okunamıyorsa `omnitron backend status` bağımsız kontrol-durum uç noktasını kullanır. Console Settings → General bölümü aynı bağlantı bilgilerini ve bağımsız denetim koruyucusu PID'sini gösterir; durum çubuğu tutulan uygulama sayılarını bayat olarak etiketler ve backend erişilebilirliğini bağımsız olarak denetler.

Hem sahip hem de backend `df0cf685` içerdiğinde, rutin durum yoklamaları ve devir denetimleri süreç kimliklerini, sağlık durumunu ve olay imleçlerini değiş tokuş eder. Bir uygulamanın son çıktısına yönelik bir istek, çıktının son kısmını isteğe bağlı olarak okur. Sıralı yükseltme sırasında eski bir eş, tam envanteri kullanmaya devam eder. Standart `omnitron logs` komutu yine de korunmuş geçmiş dahil olmak üzere yakalanan kayıtları okur.

Sahibin sınırlı canlı gözlem arabelleği 10.000 olay tutar. Bu, kalıcı günlük arşivi değildir. Güncellenmiş sahip/backend çiftleri tam uygulama kayıtlarını özel bir SQLite günlüğünde yakalar, ardından kesin kimlikleri ve içeriği yalnızca veritabanı işlemesi ve dosya yansıtması tamamlandıktan sonra onaylar. `capture: legacy-owner`, canlı günlük iletileri 4.096 karakterle kesilebilen daha eski geçici yolu tanımlar; yalnızca backend'i güncellemek bunu onaramaz. Onaylanmamış canlı gözlemler değiştirme sonrasında yeniden oynatılabilir ve arabellek taşması görünür bir tanılama kaydı olarak kalır. Kalıcı teslimatı canlı arabellekten bağımsız olarak değerlendirmek için [alım durumunu](./observability.md#interpreting-diagnostics) ve çoğaltma makbuzlarını kullanın.

İnsan izleyici, operatör ve yönetici rolleri ile açık ağ gözlemcisi kimliği backend durumunu okuyabilir. Yapıt etkinleştirme işlemi yerel yönetici Unix soketini gerektirir. HTTP yöneticileri bu özel kontrol adresini alamaz. Netron, çağıranın kimliği için yöntem politikasını uygular. Yerel CLI, Unix soketinde işletim sistemi tarafından yetkilendirilmiş yönetici kimliğini kullanır. Console ise HTTP ve WebSocket üzerinde oturum açmış hesabı kullanır. Yürütülebilir yapıt yolları yalnızca yerel yönetim arayüzü üzerinden kabul edilir.

Yerel uygulama topolojisi sahip süreçte kalır. Genel backend aktarımları bir güncelleme boyunca yeniden bağlanır. Daemon'un eski Netron aktarımı üzerinden sunulan uygulama servislerinin doğrudan dış tüketicileri otomatik olarak sahibe yönlendirilmez; yerleşik yürütmeyi etkinleştirmeden önce bu entegrasyonları doğrulayın.

`OMNITRON_HOME=/absolute/instance` testler veya ayrı yapılandırılmış bir örnek için yalıtılmış bir daemon durum dizini seçer. Console konteynerleri örneğe özgü bir ada ve sahiplik etiketine sahiptir; varsayılan örnek `omnitron-nginx` adını korur. Eski bir konteynerin değiştirilebilmesi veya durdurulabilmesi için yapılandırma bağlama noktası aracılığıyla sahipliğini kanıtlaması gerekir. Console etkin olmayan bir örneğin kapatılması hiçbir zaman bir Console konteynerini kaldırmaz. Uygulama yolları ve yığın altyapısı yeniden eşlenmez; ayrı dinleyiciler ve altyapı yapılandırması yine de gereklidir. Bir daemon'u yalıtmak için kabuğun `HOME` değişkenini değiştirmeyin.

## Yönetilen arka uç filosunu yükseltme {#upgrade-a-fleet-of-managed-backends}

Bağımsız bir denetleyici, bağımsız systemd gözetimine sahip en fazla 128 kayıtlı uzak Linux sunucusuna bir Omnitron arka ucunu dağıtabilir ve etkinleştirebilir. Tüm hedeflerin sabitlenmiş bir SSH ana bilgisayar anahtarına, sağlıklı bir yürütme sahibine ve `kernelHandoff@1` duyurusu yapan bir guardian'a sahip olması gerekir. Denetleyici, sunucuları istenen sırada günceller ve etkinleştirme için bir sonraki sunucuyla iletişime geçmeden önce her devri doğrular. Uygulama süreçleri mevcut sahipleriyle kalır.

Filo planlaması, her düğümde adayın olağan `backend upgrade --check` komutunu çalıştırır. Bu nedenle CLI, Console ve yerel bir yükseltme aynı sahip sözleşmelerini, onaylanmış veritabanı kapsamını ve geçiş uyumluluk kurallarını kullanır. Bağımsız bir worker kendi SQLite kayıt defterini denetler; bir denetleyici veya kayıtlı worker ise PostgreSQL kayıt defterini de denetler. Uyumlu sağlama toplamı meta verileri, bunu doğrulayabilen bir guardian gerektirir. Gerçek şema değişiklikleri hâlâ ayrı veritabanı geçişini gerektirir; filo geçişleri uygulamaz veya bir guardian reddini atlamaz. Gözetmen, gözden geçirilen planı uygularken aday ve canlı kimlikleri yeniden doğrular.

Daha eski bir guardian için geçişini bakım penceresinden önce yerel Linux üzerinde doğrulayın. Yalıtılmış bir yerel ana bilgisayarda depo test düzeneğini çalıştırın veya tam hizmet veren ve aday commit'ler ile tam hedef Node sürümünü belirterek **Qualify a managed backend handoff** iş akışını kullanın. Doğrulanmış yerel kaynaklardan yapılan doğrulama için GitHub ve npm yayını gerekli değildir. Sonuç, test edilen kesin yapıtları ve çalışma zamanı rollerini tanımlamalıdır; yalnızca kapsayıcı tabanlı bir test yerel servis gözetimini doğrulamaz. Test bir uygulamayı başlatır, guardian'ı değiştirir, sahip kimliğini doğrular ve uygulama isteklerini ve günlüklerini denetlerken bir arka uç güncellemesi ile geri almasını uygular.
Tam yerel senaryo önce guardian'ı yükseltir, ardından bu guardian altında arka uç değişimi ve geri almayı, çökme kurtarmasını ve kesintiye uğramış bir koordinatör ile guardian geri almasını doğrular. Ayrı `--backend-only` senaryosu ise orijinal guardian'ı kasıtlı olarak korur ve yalnızca o daha dar kapsamlı işlemi doğrular.

Aynı yerel test düzeneği `--owner-roundtrip` ile bir yürütme sahibi değişimini de doğrular. Gözden geçirilen ayak izinin tam olarak kendi özel sayaç uygulamasını içerdiğini ve sahip olunan hiçbir kapsayıcı bulunmadığını doğrular, ardından olağan özet bağlı yığın durdurma işlemini kullanır. Aynı işlem, tutulan eski arka uç ve adayla da çalışır; bu düzenek ayrı altyapı tutma uzantısını doğrulamaz. Eski sahibin temiz bir şekilde kapandığını onaylar, genel CLI aracılığıyla adayı seçer ve benzersiz test işletim sistemi servislerini yeniden başlatır. Yığın, açık bir başlatma yapılana kadar durdurulmuş durumda kalmalıdır. Test düzeneği geri alma için aynı sırayı tekrarlar, mevcut geçiş günlüğünü birebir karşılaştırır ve kaydedilen her test sürecinin sonlandığını doğrular. Üretici günlüğü, her iki sahip değişikliği boyunca kalıcı SQLite günlük satırlarıyla karşılaştırılır: zaman damgaları ve çok satırlı metinler herhangi bir kayıp veya yinelenme olmadan eşleşmelidir. Her özel Linux sahip/guardian servisi, alt süreçleri dahil olmak üzere 2 GiB bellek, bir CPU ve 128 görev ile sınırlandırılmıştır.
Bu senaryo gerçek bir kurulumda uygulamanın duraklatılmasını gerektirir; başarılı bir arka uç devri sahip değişimini doğrulamaz.

Yürütme sahibi, guardian ve hizmet veren arka uç üç farklı çalışma zamanı kullanabilir. Her rolü bağımsız olarak gözlemleyin ve kesin birleşimi `--initial-guardian` ve `--initial-backend` ile doğrulayın; belirtilmediklerinde her ikisi de varsayılan olarak sahip yapıtını kullanır. Geri alma her orijinal rolü geri yükler. Örneğin, depo kök dizininden:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Bir geliştirme yığınını ve sabitlenmiş bir uygulama sürümünü aynı sahip değişimi üzerinden test etmek için komuta `--application-sdk <installed-package>` ve `--application-sdk-commit <full-sha>` ekleyin. SHA değerini gözden geçirilen uygulama sürümünden alın. Servisleri oluşturmadan önce test düzeneği, kurulu paket adını, temiz derleme damgasını ve commit'i doğrular. Sonuç, yürütme sahibinin commit'i ve yapıt karmasıyla birlikte uygulama çatısı commit'ini kaydeder. Bu, denetleyiciden bağımsız olarak yayınlanan bir uygulama SDK'sını destekler.

Ana bilgisayar ve onun tam Node sürümü için derlenmiş mühürlü, tek kullanımlık yapıtlar kullanın. Test düzeneği özel uygulama verileri ve benzersiz launchd/systemd işleri kullanır. Linux, yalıtılmış sistem servislerini oluşturmak için izin gerektirir. Yerel GitHub doğrulaması, seçilen önceki ve aday sürümlerle sahip değişimi ve geri almayı içerir; ayrı sürümlendirilmiş bir hizmet veren sahibin yine de etkinleştirmeden önce kesin rol birleşiminin denetlenmesi gerekir.

Bir MASTER denetleyiciye ihtiyaç duyan bir proje için aynı test düzeneğini `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json` ile kullanın. Bu, `--owner-roundtrip` ve `--backend-only` modlarından ayrı bir moddur. JSON dosyası kullanıcıya ait, normal bir dosya olmalı, 0600 izinlerine sahip olmalı ve açık `port` ile `httpPort` değerlerini içermelidir. Ayrı bir loopback PostgreSQL veritabanı hazırlayın ve URL'sini `OMNITRON_DATABASE_URL` olarak aktarın. Senaryo `managedMasterScenario(context)` işlevini dışa aktarır, genel servisler için `context.createClient()` kullanır, alt PID'lerini `context.track(...)` ile kaydeder ve yalnızca doğrulamaları geçtikten sonra `{ success: true }` döndürür. Ortak test düzeneği, yerel sahip/guardian yaşam döngüsünün ve temizliğinin sahibidir; senaryo başka bir anonim arka plan süreci başlatmamalı veya geçişleri yinelememelidir. Harici veritabanı/depo düzenekleri çağıranın sorumluluğunda kalır. Açık bir Unix `DOCKER_HOST` değeri, çakışan Docker bağlam/TLS seçicileri temizlenmiş olarak yerel çalışma zamanına iletilir.

Test düzeneği işletim sistemi birim dosyaları münhasıran oluşturulur ve kimlik, içerik ve izinlere göre izlenir. Denetlenmiş bir guardian planı yalnızca kendi tam değişimine izin verir; temizleme işlemi değiştirilmiş bir dosyayı reddeder. Bu, kurulum veya geçiş kesintiye uğradığında bile ilgisiz servisleri korur. Bunlar yalıtılmış doğrulama araçlarıdır; alternatif bir üretim etkinleştirme yolu değildir.

Başarısız olan bir erişilebilirlik yoklaması, geçiş aşamasını, ayrı HTTP ve sahip-RPC sonuçları ile sürelerini, döndürülen süreç kimliklerini ve gözlemcinin olay döngüsü gecikmesini kaydeder. Çalıştırma çıktısında `availability-probe-failed` olayını ve tutulan test düzeneği dizininde `probe-failures.jsonl` dosyasını inceleyin. Uygulama ayrıca test düzeneğinin beklenen günlük kanıtlarının yavaş yazımlarını da bildirir. `availability-final` ve tutulan `availability-summary.json`, daha sonraki bir aşama başarısız olsa bile yoklama sayılarını korur. Kesintiye uğramış koordinatör kendi stdout, stderr ve son hatasını `coordinator-result.json` içinde saklar; 180 saniyelik kontrol noktası bütçesi tam yapıt doğrulamasını içerir. Bir alt süreç hatası, hazırlık olarak yeniden denenmek yerine hemen bildirilir. HTTP ve RPC yoklama son süreleri değişmeden kalır. Yaşam döngüsü geçişleri başarılı olsa bile bir erişilebilirlik hatası yine de doğrulamayı reddeder; eksiksiz günlük saklama ayrı bir denetimdir.
Tek seferlik kurulum için [guardian geçiş prosedürünü](#updating-the-guardian) kullanın. Filo devri yalnızca guardian protokolü destekledikten sonra başlar. İlk yönetim çalışma zamanı, daha eski bir guardian'dan desteklenmeyen bir filo devri gerçekleştirmesini istemek yerine, ayrı olarak doğrulanmış yerel bir yol aracılığıyla kurulmalıdır.

### Partiyi denetleyiciye yayınlama {#publish-the-batch-to-the-controller}

Filodaki her farklı Linux mimarisi ve tam Node sürümü için aynı temiz Git commit'ini derleyin ve doğrulayın. Mühürlü dizinleri denetleyicinin daemon hesabı altında içe aktarın. Bir sürüm hattı bu adımı her varyant için bir kez gerçekleştirebilir. Birden fazla sunucu tek bir derlemeyi yeniden kullanabilir.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Özel katalog; kaynak commit'i, hedef platformu ve Node sürümünü, çalışma zamanı SHA-256 özetini, sıkıştırılmış arşiv SHA-256 özetini ve bayt sayısını kaydeder. Aynı derlemenin tekrar içe aktarılması güvenlidir. Aynı commit ve hedef için farklı bir çalışma zamanı sunulması, derleme tutarsızlığının giderilmesini gerektirir. Yayınlayıcı, içerdiği Node ikili dosyasını çalıştırmadan farklı mimarileri kabul edebilir. Yalnızca yerel yayınlayıcı dosya sistemi yolları sağlayabilir.

Alıcı düğüm, arşiv girdilerini çıkarmadan önce doğrular ve mühürlü çalışma zamanı özetini doğrulamadan önce doğrulanan her normal dosyanın izinlerini geri yükler. Servis `umask 077` kullansa bile çalıştırılabilir bitler aynı kalır; alıcı süreç genelindeki maskeyi değiştirmez. Özel mod bitleri, grup/diğer kullanıcılar tarafından yazılabilir girdiler, doğrulanan arşiv yapısının dışına çıkan bağlantılar ve sahiplik değişiklikleri reddedilir. Dağıtım ne seçili çalışma zamanını değiştirir ne de bir arka uç başlatır.

### Dağıtma, inceleme ve etkinleştirme {#distribute-review-and-activate}

Ardından üretim ortamının geleceği bir kanarya dağıtımı için, gerçek 40 karakterlik commit'i ve kayıtlı düğüm adlarını yerine koyun. Düğüm argümanı verilmediğinde denetleyici, tüm kayıtlı uzak düğümleri ad sırasıyla seçer. Yerel denetleyicinin kendi devir (handoff) prosedürü vardır.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Planlanmış bir zaman aralığındaki doğrulanmış bir parti için dağıtım, doğrulama ve etkinleştirme tek bir komuttan talep edilebilir.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

`--stage` ile denetleyici, hizmet veren her çalışma zamanını tam bir katalog varyantıyla eşleştirir, kayıtlı SSH bağlantısı üzerinden aktarır ve alıcı kurulumdan bunu doğrulayıp saklamasını ister. Aşamalama etkin seçimi korur. `omnitron backend install <runtime>` aracılığıyla halihazırda kurulmuş derlemeleri incelemek için `--stage` seçeneğini kullanmayın. Engellenmiş tek bir hedef, tüm planın etkinleştirilmesini engeller. Başarılı bir plan; tam geri alma yapıtını, adayı, mevcut seçim revizyonunu (`fleet rollout status` tarafından yazdırılan ve Console'daki **Sahip ve geri alma ayrıntıları** bölümünde gösterilen `preflightSelectionRevision`), arka uç PID'sini, sahibini ve uygulama envanterini kaydeder.
Ayrıca etkin yapılandırma özetini ve tam yedekleme işlemi kimlikleri ile revizyonlarını bağlar. CLI ve Console, uygulama öncesinde bu iptal izinlerini gösterir; tamamlanan yedekleme arşivleri saklanır. Denenmemiş bir şema-5 Linux sistem geçişi doğrudan bir kurulumla bağımsız olarak tamamlandıysa, bunu `fleet rollout system-transition observe-external <inboxId> --review <sha256>` ile mutabık kılın ve eski bir `pending: 'prepare'` günlük (journal) kaydını `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>` ile kullanımdan kaldırın.

Console'da **Düğümler → Yönetilen arka uç güncellemeleri → Güncelleme planla** yolunu açın. Bir katalog commit'i seçin ve sunucuları kanarya sırasıyla seçin ya da açıkça **Tüm kayıtlı uzak düğümler** seçeneğini belirleyin. Boş bir seçim tüm filoya yetki vermez. Dağıtım gerekiyorsa **Denetleyici kataloğundan hazırla** seçeneğini etkinleştirin. Sunucu bazındaki sonuçları inceleyin ve **İncelenen planı uygula**'yı seçin. Nodes URL'sindeki `?rollout=<plan-id>` ve `fleet rollout status <plan-id>` aynı kalıcı işleme işaret eder. CLI ve Console genel parti durumunu ve her hedefin sonucunu gösterir. Hazırlık engellenirse, etkilenen hedefi Console'da veya `omnitron --json fleet rollout status <plan-id>` çıktısındaki `data.targets[].reason` alanında inceleyin. Bu neden başarısız olan denetimi açıklar. Örneğin guardian devam eden bir işlem bildirirse, yeni bir plan hazırlamadan önce o işlemi inceleyin. Özgün alındı belgesi kendi kimliği altında erişilebilir kalır.

Gelişmiş çalışma alanı kaynak paketi paneli ayrı bir eski işlemi raporlar.
Her başarılı devirden sonra denetleyici uygulama hazırlığını ve sahip kimliğini denetler ve bir sonraki sunucuya geçer. Kabul prosedürünüz ayrıca bir replikasyon filigranının ilerlemesini, herkese açık bir işlemin başarılı olmasını veya bir operatörün sonucu incelemesini gerektiriyorsa, kanarya için tek bir plan kullanın. Kalan sunucular için ikinci bir plan göndermeden önce bu denetimi tamamlayın. Yönetici oturumları bir dağıtımı (rollout) hazırlayabilir, başlatabilir ve mutabık kılabilir. Okuma erişimi, operatörlerin ve izleyicilerin ilerlemeyi takip etmesine olanak tanır. Her sunucu işlemi, işlemi başlatan yöneticinin yetkisini yeniden denetler.

Sağlıklı bir havuz rotasyonu, doğrulamadan sonra bir PID'yi veya envanter özetini değiştirebilir. Gönderim henüz başlamadıysa yeni bir plan oluşturun ve güncel kimlikleri inceleyin. Özgün alındı belgesini denetim için saklayın. Eskimiş durum nedeniyle verilen bir ret, etkinleştirmenin gerçekleştiğine veya geri almanın çalıştığına dair kanıt değildir. Gönderimden sonra özgün kimliği inceleyin. Hâlâ çalışmakta olan bir işlemi takip edin ve başka bir plan oluşturmadan önce belirsiz bir sonucu mutabık kılın.

Otomatik kurtarma, halefin kanıtlanmış denetleyici iznini takip eder ve incelenen yapılandırmayı korur. İptal listesi boştur: geri alma, özgün incelemeden sonra başlatılan yedeklemeleri iptal edemez. Geri almanın boşaltma (drain) yapabilmesi için yeni bir etkin denemenin tamamlanması gerekir. İncelenmiş yedekleme kabulü olmayan geçmiş planlar okunabilir kalır, ancak etkinleştirilemez; mevcut protokol için yeni bir plan hazırlayın.

### Kabul edilen bir düğümü geri çevirme {#reverse-an-accepted-node}

Başarıyla kabul edilmiş, sağlıklı bir hedefi yeni bir plan kimliğiyle geri çevirin. Tam olarak bir düğüm adı belirtin ve önceki tam kaynak commit'ini kullanın. Tutulan çalışma zamanı zaten kuruludur, bu nedenle `--stage` seçeneğini kullanmayın.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Uygulamadan önce JSON çıktısını inceleyin. Tam olarak bir hazır hedef olduğunu ve sahip kimliği ile PID'nin değişmediğini doğrulayın. `previous` değeri kabul edilen çalışma zamanıyla eşleşmelidir. `candidate` değeri, ileri yönlü alındı belgesinde o düğüm için kaydedilen tam SHA-256 özetiyle eşleşmelidir. JSON tam özetleri gösterir.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Hazırlık durumu bozulduysa sonraki güncellemeleri durdurun ve seçimi, sahibi ve envanteri inceleyin. Önce belirsiz bir alındı belgesini mutabık kılın. Mutabakat sonucu tersine çevirmeden gözlemler. Reddedilen bir geri çevirme planı, ayrı olarak incelenmiş yalıtılmış (fenced) bir kurtarma prosedürü gerektirir.

### Bir partiyi takip etme veya kesintiye uğrayan bir devri kurtarma {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planlama, doğrulama devam ederken bir kimlik döndürür. `--apply` ile CLI, incelenen kimliği göndermeden önce doğrulamanın tamamlanmasını bekler. Otomasyon için `--json`, çağıranın eşgüçlü (idempotent) planlamaya ihtiyaç duyduğu durumlarda ise `--request-id <uuid>` kullanın. Aynı kimlik, talep edilen commit'i, düğüm seçimini ve aşamalama tercihini bağlar. Gönderimden sonra istemciyi kapatmak, kabul edilen işi denetleyici üzerinde bırakır.

Etkinleştirme başarısız olduğunda denetleyici sonraki düğümlere gönderimi durdurur ve gözlemlenen sonucu kaydeder. Gönderim öncesinde bir ret, mevcut sürümü yerinde bırakır. `failed` durumundaki bir hedef, değişmemiş bir özgün çalışma zamanını, PID'yi ve seçim revizyonunu ifade edebilir. `rolled-back` durumundaki bir hedef ise etkinleştirmenin ardından sabitlenmiş önceki çalışma zamanına geri dönüldüğüne dair kanıt gerektirir. Yalnızca önceki yapıtın görülmesi bir geri almayı kanıtlamaz.

Hazırlık denetimi başarısız olan onaylanmış bir aday, guardian sahipliği hâlâ doğruladığı sürece geri devredilebilir. Daha önce başarılı olan düğümler kabul edilen sürümlerini korur. Dolayısıyla önceki bir hedef `succeeded` durumundayken ve sonraki hedeflere hiç gönderim yapılmamışken bir parti `failed` durumunda olabilir. CLI ve Console, bir takip okuması kullanılamadığında yetkili mutabakat sonucu da dahil olmak üzere bu hedef bazlı sonuçları saklar.

Gönderim sonrası `uncertain` durumundaki bir alındı belgesi, mutabakat canlı kanıtları denetleyene kadar yeni bir dağıtımı engeller. Mutabakat, devri yeniden oynatmadan veya sağlıksız bir uygulamayı onarmadan düğümü gözlemler. Kimlik kanıtlanamazsa işlem belirsiz kalır. Uç (terminal) bir sonucu inceledikten sonra kalan düğümler için yeni bir plan oluşturun.

Seçimli çoklu denetleyici kümeleri, liderler arasında alıcı tarafı yalıtımı (fencing) gerektirir; bu iş akışı söz konusu yapılandırmada gönderimi reddeder. Yürütme sahibini yükseltmek, Node sürümlerini değiştirmek veya şema değişiklikleri uygulamak, her biri için ayrı olarak doğrulanmış bir geçiş gerektirir. Yerel Console konteyneri, kendi denetleyicisinin yayınlama prosedürünü izler.

### Servis birim dosyasının korunması {#service-unit-file-preservation}

Systemd kurtarması, kısıtlayıcı bir süreç umask'ı altında dahil olmak üzere incelenen servis dosyasının sahibini ve izin bitlerini korur. Özel (exclusive) bir geçici normal dosya yazar, diske boşaltır (flush), özgün kimliği ve içeriği yeniden denetler ve ardından dosyayı atomik olarak değiştirip dizinini diske boşaltır. Her iki yoldan birindeki bir sembolik bağlantı veya eşzamanlı bir değişiklik, bağlantıyı takip etmek yerine değiştirmeyi reddeder.
