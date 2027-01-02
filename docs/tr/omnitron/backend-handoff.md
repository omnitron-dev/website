---
id: "tr/omnitron/backend-handoff"
slug: "/tr/docs/omnitron/backend-handoff"
title: "Backend değiştirme"
description: "Yerleşik bir sahip uygulama süreçlerini korurken kontrol düzlemini değiştirin."
locale: "tr"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f3384906f76d4bd8"
---

# Backend değiştirme {#backend-replacement}

Yerleşik yürütme (resident execution), backend'i uygulamalara sahip olan süreçten ayırır. `omnitron backend upgrade`, yerleşik sahip uygulama PID'lerini, havuzları, yerel topoloji rotalarını, izleyicileri ve disk günlük yakalamasını korurken backend'i değiştirir. CLI ve Console istekleri değiştirme sırasında duraklatılır ve sonrasında yeniden bağlanır; bu kesintisiz bir kontrol düzlemi kullanılabilirliği değildir.

Yerleşik yürütme POSIX üzerinde isteğe bağlı olarak etkinleştirilir. Yönetilmeyen çalışmayı ve yürütme sahibi ile backend koruyucusu (guardian) için ayrı işletim sistemi servislerini destekler. Eski tek servisli düzen reddedilir: bir alt süreci ayırmak bağımsız servis sahipliği oluşturmaz. Sahibin veya Node çalışma zamanının değiştirilmesi hâlâ bir uygulama bakım penceresi gerektirir.

Sahip, koruyucu, düğüm topolojisi ve Console terminolojisine görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## Güncelleme mekanizmasını seçin {#choose-the-update-mechanism}

| Amaç | Giriş noktası | Sınır |
| --- | --- | --- |
| Yerel denetimi, Console'u ve kayıtlı yığınları güncelleme | `runtime update prepare` / `apply` | Tüm yerel planı inceler ve listelenen uygulamalarını yeniden başlatabilir; bkz. [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates). |
| Yerel yerleşik backend'i değiştirme | Yerel denetleyicisi aracılığıyla `backend upgrade <sealed-dist>` | Sahibi ve uygulama süreçlerini korur. Filo (fleet), başlatıcı denetleyicisini güncelleyemez. |
| Uzak yönetilen backend'leri değiştirme | `fleet rollout` veya Console **Düğümler → Yönetilen backend güncellemeleri** | Mühürlü derlemeler ve CLI ile Console arasında paylaşılan tek bir kalıcı alındı (receipt) kullanır. |
| Daha eski bir bağımsız koruyucuyu önyükleme | Yerel `backend guardian prepare` ve incelenmiş `apply` | `kernelHandoff@1` kullanılmadan önce ayrı, nitelikli bir pencere. Seçili backend'i ve sahibi korur. |
| Eşleştirilmiş bir ana bilgisayarın çalışma alanı paketini değiştirme | `fleet upgrade` veya Console **Gelişmiş · çalışma alanı kaynak paketi yükseltmeleri** | Eski ana bilgisayar/uygulama sözleşmesini kullanır ve uygulamaları yeniden başlatabilir. Bağımsız olarak denetlenen ana bilgisayarlar yönetilen backend yolunu gerektirir. |

Eşleştirilmiş bir arka plan programından (daemon) bağımsız bir sahibe yapılan ilk geçiş hâlâ bir uygulama bakım penceresi gerektirir. Ne bir filo planı ne de bir koruyucu güncellemesi uygulama sahipliğini yeni bir sahip sürecine devreder.

Yerel bir çalışma zamanı güncellemesi için, her uygulamanın `prepare` tarafından kaydedilen sağlık durumu, `apply` ve nihai kabul boyunca kabul alt sınırı olarak kalır; geri alma çalışma zamanı yapıt (artifact) doğrulaması, tüketici SDK'sı ve kaynak izleme incelemeleriyle örtüşür, böylece korunan yapıtlar incelemeyi serileştirmeden doğrulanmış kalır. Yeniden kontrolde daha kötü bir sağlık durumu saptanması, kabul veya süreç değişikliklerinden önce güncellemeyi reddeder ve incelenen planı olduğu gibi bırakır. Tek başına daha iyi bir sağlık durumu inceleme özetini (digest) değiştirmez. Nesil (generation), yapılandırma, çalışma zamanı rolü ve altyapı kontrolleri yine de uygulanır; bir worker rotasyonu incelenen nesli veya envanteri hâlâ geçersiz kılabilir.

Nihai kabul, tüm rolleri, uygulama hazırlığını, kaynak izlemelerini, korunan başlatmaları, Console'u ve yerel altyapıyı tek bir gözlem zaman aşımı altında kapsar. Geçici başlangıç hazırlığı, çakışan sahiplikten ve bilinmeyen bir sonuçtan farklıdır. Zaman aşımına uğrayan veya kaybolan bir gözlem, onaylanmamış alındıyı korur; başka bir yeniden başlatma olmadan tam olarak gözlemlenmiş hizmet veren bir adayı kabul etmek için `runtime update reconcile <digest>` komutunu kullanın. Kurtarma kararı ve komutlar için [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates) bölümüne bakın.

Yerel servis kurulumu, backend RPC hazır olmadan önce döner. İncelenen başlangıç gözlemi sırasında, JSON `status` değeri `DAEMON_UNAVAILABLE` ve yapılandırılmış bir yokluk durumu (`stopped`, `stale`, `silent` veya `unknown`) bildirir. İlk üçü paylaşılan zaman aşımı içinde beklemede kalır; bilinmeyen aktarım hataları ve çakışan kimlikler kabulü durdurur. Eksik RPC hiçbir zaman başarı veya başka bir sahip başlatma izni olarak değerlendirilmez.

Mevcut `main` dalında, soğuk başlangıç Console oluşturmayı açık CLI komutlarıyla aynı yaşam döngüsü servisi üzerinden yönetir. İncelenen plan, geçici kurtarma backend'inin başka bir sürüme sahip olduğu durumlar da dahil olmak üzere, bir güncelleme için hedef Console'u ve geri yükleme için önceki tam Console'u seçer. Önceden devre dışı bırakılmış bir Console devre dışı kalır. Çalışma zamanı güncellemesi, rekabet eden bir `webapp start` başlatmak yerine bu sonucu gözlemler. Sıcak backend devirleri hizmet veren Console'u korur. Kurtarma farklı bir sürümden Console varlıklarına ihtiyaç duyduğunda, soğuk başlatıcı `coldConsoleProtocol: 1` yeteneğini bildirmelidir. Kurtarma, adayı durdurmadan önce bu yeteneği ve korunan Console yapıtını doğrular; desteklenmeyen daha eski bir başlatıcı, alındıyı ve süreçleri inceleme için erişilebilir bırakır.

Kurtarma, backend hiç hazır hale gelmediğinde de çalışmalıdır. `xec update local-stage`, mühürlü bir onarım CLI'ını seçmeden veya hizmet veren bir backend gerektirmeden derler ve kurar. Bu CLI, kendi çalışma zamanını etkinleştirmeden daha eski bir tam alındıyı kurtarabilir. macOS üzerinde dar kapsamlı bir kurtarma yolu; boş, boşta ve sahiplenilmemiş bir aday sahibi, koruyucusunu, seçili yapıtı ve yerel süreç kanıtlarını bağımsız olarak doğrular. Servislerini durdurmadan önce bu emekliye ayrılan sahibi kaydeder, ardından özgün planın geri yüklemesini kullanır. Yaşayan bir backend, uygulama, worker, bekleyen işlem veya bilinmeyen süreç kimliği bu yolu reddeder. Alındı hiçbir zaman manuel olarak düzenlenmez ve normal hizmet veren backend kurtarma kontrolleri yürürlükte kalır.

Yerel güncelleme yedekleme kabulü, backend değiştirme ve geri yükleme boyunca kalıcı yerel alındıyı takip eder. Zamanlamalar, ayrı bir serbest bırakma bildirimi olmadan, sonlu bir alındı kalıcı hale getirildikten sonra devam eder. Bilinmeyen yedekleme işlemleri kaynak taleplerini korur; tamamlanmış bir çalışma zamanı güncellemesi bunları çözmez.

Yürütülen güncelleme aracının bu sözleşmeyi uyguladığını doğrulayın ve bağımsız olarak gözlemlenen çalışma zamanı rollerini inceleyin; bir yapıtı tek başına hazırlamak veya kurmak onu etkinleştirmez.

## Sahip uyumluluğu {#owner-compatibility}

Uyumlu bir RPC zarfı, uyumlu yaşam döngüsü davranışı anlamına gelmez. Mühürlü bir backend gerektirdiği sahip sözleşmelerini bildirir; sahip ise uyguladığı sözleşmeleri duyurur. Mevcut `stackControl@1` sözleşmesi kalıcı yığın niyetini, kabul çitlerini (admission fences) ve onaylanmış süreç sonlandırmayı içerir. Yığın durdurma ve başlatma kabulü, eski iç içe adlara sahip korunan uygulamalar da dahil olmak üzere aynı tam yığın önekini kapsar. İzleme ve kurtarma, üst yığını çitlenmiş (fenced) durumdayken böyle bir uygulamayı yeniden başlatamaz.

İsteğe bağlı `executionScopes@1` sahip sözleşmesi, bu kalıcı mekanizmayı `{ project, stack, application? }` için yeniden kullanır. Özel Netron işlemleri `inspectExecution`, `stopExecution` ve `enableExecution`, bir uygulama durdurmasını başlatma nesline ve üst yığın revizyonuna bağlar. Bir alt öğe çiti sahip yeniden başlatmasından sağ çıkar; üst öğeyi etkinleştirmek onu temizleyemez. Alt öğeyi devam ettirmek, gözlemlenen niyet revizyonunu gerektirir. Kurulu yığın kurtarması, herhangi bir süreç başlatmadan önce ayrı olarak çitlenmiş bir alt öğeyi reddeder. Daha eski sahipler RPC veya kurtarma durumu değişikliklerinden önce reddedilir.

Bu sözleşme bir sahip temel birimidir. Herkese açık adlandırılmış `stop` işlemi, bu kalıcı alt öğe çitini işlemeden mevcut yürütmeyi kontrol etmeye devam eder; önyükleme kurtarması sonrasında dışlama sözü vermek için kullanılmamalıdır. Ayrıca tek bir uygulamayı çalışma ağacı ile bir sürüm arasında geçirmek için Console veya CLI seçicisi yoktur. Bunu etkinleştirmek, backend güncellemesinden bağımsız olarak bir sahip geçişi gerektirir. Sahibi eski sürüme düşürmeden önce alt öğe çitlerini açıkça uzlaştırın: eski bir sahip bunları anlamaz.

İsteğe bağlı `stoppedStackReconciliation@1` sözleşmesi, kaynağı ister seçili bir sürüm ister kayıtlı geliştirme yapılandırması olsun, açık bir yerel yığın başlatmasının durdurulmuş bir yığının tam uygulama grafiğini uzlaştırmasına olanak tanır. Sahip mevcut üst revizyonu, her korunan nesli ve canlı süreç tanıtıcılarının yokluğunu doğrular. Eski kaynak izlemelerini iptal eder ve yalnızca seçili grafikte bulunmayan kayıtları emekliye ayırır. Günlükler, sürüm arşivleri, altyapı ve diğer yığınlar bozulmadan kalır. Durdurma ve uzlaştırma tek bir devam eden yürütme sınırını paylaşır; paralel bir başlatma yığını yeniden açamaz.

Denetleyici, mevcut SQLite sürüm seçimini kalıcı durdurma çitinin arkasında işler. Başarısız bir yazma, kayıp yanıt veya izleyici hatası yığını inceleme ve açık yeniden deneme veya geri alma için çitlenmiş bırakır. Otomatik önyükleme/devam ettirme hiçbir zaman korunan kayıtları emekliye ayırmaz. Bu sözleşme backend devri için isteğe bağlıdır; daha eski sahipler değişmemiş yığın üyeliğini desteklemeye devam eder ve denetleyici seçimi değiştirmeden önce bir grafik değişikliğini reddeder. Sahibin kendisini güncellemek hâlâ bir uygulama bakım penceresi gerektirir. Bkz. [yerel bir yığının uygulamalarını değiştirme](./releases.md#changing-a-local-stacks-applications).

Etkinleştirmeyi planlamadan önce **adayın CLI'ını** `backend upgrade <sealed-dist> --check` ile çalıştırın. Bir koruyucuya devretmeden veya backend'i boşaltmadan (drain) önce seçili örneğin sahip kimliğini ve sözleşmelerini doğrular. Kontrol bir devir hazırlamadan önce tekrar çalışır ve aday kontrolü almadan önce sahibini bağımsız olarak doğrular. Yetenek bildirimi olmayan daha eski bir sahip yeni bir gereksinimi karşılayamaz. Sürüm uyuşmazlığı da reddedilir; daha büyük bir sürüm numarasının geriye dönük uyumlu olduğu varsayılmaz.

`backend status --json` komutu `execution.ownerCapabilities` alanını sunar. Alanın yokluğu backend'in bu sözleşmeleri bildirmediği anlamına gelir; boş bir nesne ise sahibinin hiçbir sözleşme duyurmadığı anlamına gelir. `handoffSupported: true` gelecekteki her backend ile uyumluluğu değil, aktarım mekanizmasını tanımlar. Gerekli bir sözleşme eksikse, mevcut backend'i çalışır durumda tutun ve uygulama envanteri, hazırlık bütçeleri ve geri alma ile kontrollü bir sahip geçişi hazırlayın. Etkin dosyaları değiştirerek veya duyurulan bir yeteneği değiştirerek reddi asla atlamayın.

Aday ön kontrolünün (preflight) 30 saniyelik bir zaman aşımı vardır. Hatalar; çalışma zamanı karması, alt PID, geçen süre, bildirilen son yükleme aşaması, çıkış durumu ve sınırlandırılmış stderr ile yapılandırılmış bir `BACKEND_PREFLIGHT_*` kodunu korur. CLI JSON, Netron üzerinden taşınan aynı hata ayrıntılarını korur. Bir yükleme ilerleme mesajı yalnızca tanılama amaçlıdır: kabul için yine de başarılı bir protokol yanıtı gerekir. `not-reported` aşamalı bir zaman aşımı, geçerli bir ilerleme alınmadığı anlamına gelir; belirli bir nedeni ortaya koymaz veya adayı etkinleştirmeyi haklı çıkarmaz.

Sıcak bir güncelleme, hizmet veren backend ve koruyucusu üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `--check --json` denetleyici kimliğini, geçerli yapılandırma özetini ve kesin yedekleme denemelerini içeren salt okunur bir kabul döndürür. Kurtarma `pending` durumundayken bilinen bir sahip olunan yedeklemeyi inceleyebilir; ancak hazır sertifikası yayınlamaz, işi iptal etmez veya emekliye ayırmaya yetki vermez. Bilinmeyen sonuçlar, geri yüklemeler ve yabancı işlemler incelemeyi engellemeye devam eder.

Tek başına `backend upgrade` anlık bir işlemdir: o çağrıda yeni bir kabul alır. Ayrı bir `--check` kayıtlı bir onay değil, bir incelemedir. Filo ve local-sync planları, incelenmiş kabullerini çağrılar arasında korur.

Kabulün uygulanması, yedekleme işlem günlüğünün compare-and-set revizyon kontrollerini kullanır. İncelenmiş ve tamamlanmış bir deneme yeniden oynatılmadan gözlemlenir. Yeni bir deneme veya değişen etkin revizyon yeni bir plan gerektirir. Boşaltma (drain) sonrasında denetleyici kontrol noktasını dondurur ve kayıt defterini, geçerli tanımları, çözümlenmiş altyapı bildirimlerini ve yerel kimlikleri, yürütme ortamını, sahip iznini ve uygulama envanterini incelemeyle karşılaştırır. Aday, emekliye ayırmadan önce yerel altyapıyı tam olarak bu dondurulmuş kontrol noktasına göre kontrol eder. Kayıp bir hazırlık onayı yeniden denenmez: devam etmeden önce özgün bileti ve kontrol noktasını inceleyin.

## İlk geçiş {#first-transition}

Bir güncelleme planlamadan önce `omnitron backend status --json` komutunu çalıştırın. `mode: coupled`, backend'in kendi worker'larına doğrudan sahip olduğu anlamına gelir. Bu canlı fork'lar ve iş parçacıkları, yaşam döngüleri değiştirilmeden başka bir üst sürece aktarılamaz. **İlk geçiş, kontrollü bir uygulama yeniden başlatması gerektirir.** Yükseltme komutu, herhangi bir şeyi boşaltmadan veya durdurmadan önce eski tip (legacy) bir daemon'ı reddeder.

Onaylanmış bir bakım penceresi sırasında mevcut yapılandırmayı, proje kayıtlarını, çalışan envanteri ve önceki derlemeyi koruyun. Aşağıdakileri mevcut daemon yapılandırmasıyla birleştirin; kimlik doğrulama veya erişim ayarlarının üzerine yazmayın:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Dizin, daemon kullanıcısına ait olmalı, `0700` izin moduna sahip olmalı ve Unix soket yolları için yeterince kısa olmalıdır (oluşturulan en uzun soket 100 bayt sınırına sığmalıdır). Kontrol noktaları ve soketler `0600` kullanır. Yapılandırma serileştirilebilir olmalıdır; çalıştırılabilir hook'lar uygulama bootstrap modüllerinde yer almalıdır.

Mühürlenmiş (sealed) bir backend artifact'ı ile başlayın; uygulama sağlığını, hazırlık durumunu (readiness), alt PID'leri, havuz üyeliğini ve kayıtlı çalışma zamanı bütünlüğünü doğrulayın. Uygulama bootstrap worker'ları, uygulamanın kurulu Omnitron adaptörünü ve Titan örneğini kullanarak backend'in bağımlılık ağacından bağımsız olarak DI kimliğini korur (sınıf modülü girişleri ayrıca `afterCreate(app, RootModule)` içinde yüklenen tam `RootModule` yapıcısını alır ve güvenilir sahipler `@omnitron-dev/omnitron/storage-bootstrap` üzerinden özel tek hak talepli (single-claim) depolama yürütücüleri bağlar). Uyumsuz veya eksik bir adaptör açık bir hatayla reddedilir.

## Derleme ve mühürleme {#build-and-seal}

Derleme ve test işlemlerini ayrı bir checkout veya hazırlık (staging) dizininde gerçekleştirin. Çalışan bir uygulamanın altındaki bağımlılıkları asla yeniden derlemeyin. Kaynak ağacı temiz olmalı ve backend geçerli bir `BUILD.json` içermelidir.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Dondurucu (freezer), kurulu çalışma zamanı bağımlılık kapanımını ve mevcut Node yürütülebilir dosyasını örnek hesabına ait yeni bir ağaca kopyalar (Node 22 ikilisini koruyarak ve mevcut bir kök dizine birleştirmeyi reddederek numaralandırılmış paketleri 4 yönlü eşzamanlılıkla kopyalar), artifact içindeki paket bağlantılarını yeniden yazar ve dosya hash'lerini `RUNTIME.json` içine kaydeder. Kurulum betikleri, paket yükseltmeleri veya ağ işlemleri gerçekleştirmez. İsteğe bağlı `package=compiled-package-directory` argümanları açıkça derlenmiş çalışma alanı paketlerini seçer; sürümleri kurulu bağımlılık grafiğiyle eşleşmelidir. Geri alma (rollback) için mevcut mühürlenmiş artifact'ı saklayın. Paket Console içeriyorsa, tam çıktısı `webapp/dist/index.html` konumunda bulunmalıdır; kısmi bir `webapp` dizini reddedilir. Headless paketler bu dizini içermez. Kurulu bir artifact'ı sonradan değiştirmek yerine ön ucu mühürlemeden önce dahil edin.

İlgili sürümü başlatırken artifact'ın Node yürütülebilir dosyasını ve CLI'ını kullanın:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Kalıcı kurulum ve soğuk başlatma {#permanent-installation-and-cold-start}

`backend upgrade`, backend'i boşaltmadan önce hem adayı hem de geri alma (rollback) sürümünü örneğin kalıcı deposuna kurar. Her dizin `$OMNITRON_HOME/runtime/releases/` altında tam SHA-256 değeriyle adreslenir. Kopyalama işlemi çalışan bir sürümü asla taşımaz veya üzerine yazmaz. Kopyalanan Node yürütülebilir dosyası, backend ve bağımlılık kapanımı yayımlama ve çalıştırma öncesinde yeniden doğrulanır; farklı içeriğe sahip mevcut bir dizin reddedilir.

Başlatma seçicisi, tam SQLite dayanıklılığıyla mevcut daemon durum deposunu kullanarak `runtime/state.db` içinde işlemsel (transactional) olarak saklanır. Mevcut sürümü, önceki sürümü, seçici revizyonunu ve ayrıca sabitlenmiş bir başlatıcı (launcher) sürümünü kaydeder. Özel (exclusive) bir kurulum kirası (lease), eşzamanlı yükselticileri veya seçicileri engeller; yanıt vermeyen bir kurucunun kirası kurtarılabilir. Soğuk başlatma, daemon başlatılana kadar bu kirayı paylaşarak sürüm seçimi/PID dosyası yarış durumunu (race condition) kapatır.

İlk başarılı yükseltmeden sonra kararlı giriş noktasını kullanın:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Farklı bir `OMNITRON_HOME` için başlatıcı (launcher), ilgili örneğin `runtime/bin` dizininde yer alır ve örnek yolunu korur. Seçilen sürümü takip eder ve o sürümün kendi Node sürümünü kullanır. Normal ayrılmış (detached) ve ön plan başlatma yolları da seçiciye uyar. Eksik, değiştirilmiş veya uyumsuz bir seçili artifact hata üretir; asla örtük olarak bir kaynak checkout'una geri dönmez.

Ön plan başlatma, başlatma tamamlandıktan sonra daemon sürecini çalışır durumda tutarak kurulum kirasını serbest bırakır. Seçilen çalışma zamanına yönlendirme yapan bir başlatıcı, o süreci bekler ve çıkış kodunu korur. Yerel CLI doğrulaması; ayrılmış başlatmayı, kurulu ön plan başlatmayı ve başka bir çalışma zamanından yönlendirmeyi (RPC kapatma ve halihazırda çalışan bir daemon'a karşı yinelenen çağrı dahil) kapsar.

Backend ve yürütme sahibi (execution owner) durdurulmuşken bir kurulum hazırlamak için:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` yalnızca kopyalar ve doğrular. `select` ise çalışan bir backend veya sahibi, tamamlanmamış bir etkinleştirmeyi ve uyumsuz bir geçiş (migration) adımını reddeder. Çalışan yerleşik bir kurulum için `upgrade` kullanın. Bir sürüm seçmek eski bir devir (handoff) kontrol noktasını yeniden oynatmaz: normal bir soğuk başlatma mevcut proje kaydını ve yapılandırmayı okur. Mevcut uygulamalara sahip canlı bir sahip ise başlatma mutabakatı yerine doğrulanmış kurtarma gerektirir.

Etkinleştirme niyeti emekliye ayırma işleminden önce kalıcı hale getirilir; seçici yalnızca genel hazırlık ve uygulama kimliği kontrollerinden sonra işlenir (commit). Koordinatör sonlanırsa veya yayımlama başarısız olursa, tamamlanmamış etkinleştirme soğuk başlatmayı engeller. `backend recover`, ikinci bir denetleyici başlatmadan halihazırda hazır olan bir halefi doğrulayıp onaylayabilir; aksi takdirde backend'in mevcut olmadığını ve sahip envanterinin değişmediğini kanıtladıktan sonra doğrulanmış geri alma sürümünü geri yükler. Bu durum sırasında yönetimsel tanılama ve kurtarma işlemleri kararlı başlatıcı üzerinden erişilebilir kalır. Başarılı bir etkinleştirmeden sonra kanıtlanmış yönetim sürümü kurtarma önyüklemesi (bootstrap) haline gelir; başarısız bir aday bunun yerini alamaz. Daha sonraki bir eski sürüm geri alması (legacy rollback) bu yetkin yönetim sürümünü korur.

`execution/active-backend.json` bir tanılama makbuzu olarak kalır. Başlatma seçicisi kurulum veritabanıdır. Otomatik sürüm silme işlemi yoktur: seçili, geri alma ve başlatıcı sürümlerini ve bir sahip veya uygulama tarafından hâlâ kullanılan her artifact'ı saklayın. Özellikle, kalıcı bir backend kurmak halihazırda çalışan bir sahibi orijinal artifact'ından taşımaz.

## Arka ucu değiştirme {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check`, istekleri boşaltmadan hem aday hem de geri alma yapıtlarını doğrular.
Korunan altyapı mevcut olduğunda (elde tutulan proje-checkout ağ geçidi
nesilleri dahil), değiştirme işlemi mevcut bir guardian'a yetki devretmeden
önce **hem** aday **hem de** geri alma devralmasını doğrular ve devreden çıkarma
öncesinde dondurulmuş kontrol noktasına karşı yeniden doğrulama yaparak
kapsayıcı ile eş (peer) retlerini tiplenmiş sorun kodları üzerinden ayırt eder
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`).
Değişmemiş, tam olarak eşleşen çalışan bir tahsiste başlatma sonrası kabul
sırasında `probe-pending` (hâlâ sağlıklı olan bir nesildeki bayat veya başarısız
yerel yoklama), kabulü hemen başarısızlığa uğratmak yerine gözlem süresi
içinde erteler. `omnitron backend select <sha256> --check` ayrıca dağıtım ve
dönüş çalışma zamanlarını, çift yönlü geçişleri ve canlı soğuk başlatma
altyapısı önizlemelerini tek bir salt okunur denetimde (`returnCheck`)
doğrulamak için `--check-return <selected-sha256>` (`--schema-plan` ile
uyumsuz) seçeneğini destekler; doğrudan soğuk A→C değişimi desteklendiğinde
`directPairRestartProtocol: 1` değerini ve sahip değişimi öncesinde yeni bir
teslimat ya da makbuz denetimi gerektiren kullanıcı servisi denetleyicisi
tarafından yönetilen uygulamalar için `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) bilgisini raporlar.
`omnitron --json backend install`, yönetimsel alıcı kurulumlarında
`receiverRetentionProtocol: 1` bildirir ve kopyalama öncesi rezerv kontrolleri
kopyalamadan önce reddettiğinde `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`) yayar. Etkinleştirme, devreden çıkarma
öncesinde doğrulamayı tekrarlar. Değiştirilmiş veritabanı geçiş (migration)
dosyaları varsayılan olarak reddedilir. Uyumlu bir ana şema genişlemesi,
aşağıda açıklanan ayrı ve kesin planı gerektirir. Bir değiştirme işlemi ayrıca
genel girişi açmadan önce Omnitron'un paylaşılan Kysera çalıştırıcısı üzerinden
mevcut geçiş günlüğünü de inceler. Bekleyen, değiştirilmiş veya onaylanmamış
bilinmeyen geçişler hazırlık durumunu reddeder; bu kontrol hiçbir zaman geçmiş
oluşturmaz veya geçiş uygulamaz. Sağlama toplamı olmayan eski kayıtlar
`omnitron migrate verify --daemon` tarafından açıkça doğrulanmamış olarak kalır.
Bir geçişi ayrı olarak uygulamak, yapıt uyumluluk kontrolünü atlamaz.

Değiştirme işlemi şu sınırlar üzerinden ilerler:

1. Etkin SSH oturumlarını, dosya aktarımlarını, ardışık düzenleri (pipeline) ve sürüm derlemelerini reddedin. Kabul edilmiş RPC çağrılarını, özellik işlemlerini, Netron görevlerini ve altyapı mutabakatını yanıtları tamamlanana kadar boşaltın.
2. Aday/geri alma yapıtlarını doğrulayın ve kurun; yerel kapsayıcı kimliğini ve spesifikasyonlarını onaylayın. Proje sahipliğini, yeniden deneme geri çekilmesini (retry backoff), izleme yapılandırmasını ve uygulama kimliklerini özel bir kontrol noktasına kaydedin.
3. Metrik yoklamasını ve uyarı değerlendirmesini duraklatın. İstenmiş tüm alt örneklerin toplanmasını tamamlayın ve kabul edilen yığını kalıcı hale getirin. Halihazırda yürütülmekte olan uyarı işlerinin tamamlanmasını bekleyin. Bu adımlar başarıyla tamamlandıktan sonra, ilk mutasyonuna izin vermeden önce yeni denetleyici yetkisini kaydedin. Sahip, yazma ve onay işlemlerinde epoch değerini denetler.
4. Yalnızca arka uç servislerini devreden çıkarın. Sahip, uygulamaları çalıştırmaya ve günlükleri yakalamaya devam eder.
5. Adayı başlatın ve mevcut altyapıyı devralın. Aday hazır olduğunda genel RPC'yi açın ve metrik yoklamasını sürdürün.
6. Genel hazırlık durumunu, sahip kimliğini, epoch değerini, uygulama PID'lerini, başlangıç zamanlarını ve yeniden başlatma sayılarını doğrulayın. Devreden çıkarma işlemini ancak bundan sonra tamamlayın.

**Devir, devreden çıkarma öncesinde zaman aşımına uğrarsa.** Hizmet veren arka
uç yoklamayı sürdürür. Tamamlanmamış bir etkinleştirme için
`omnitron --json backend installation` komutunu, sahip ve uygulama nesilleri
için ise `omnitron --json status` komutunu kontrol edin.
`omnitron --json metrics`; son işlenen yazma işlemini, kuyruktaki örnekleri ve
bu süreçte düşürülen sayıyı gösterir.

`0f4b697b` veya bir alt sürümünden derlenen hizmet veren bir arka uç, 30
saniyelik zaman sınırında neyi beklediğini bildirir. Örneğin,
`child metric sampling` bekleyen bir çekme işlemini, `metric storage flush`
kalıcı hale getirme işlemini ve `writing the firing delivery receipt` ise bir
uyarı gönderildikten sonraki veritabanı yazma işlemini tanımlar. `pendingSamples`
ve `writing`, o andaki metrik kuyruğunu gösterir. Bir bildirim hâlâ teslim
edilirken metrik kalıcılığı tamamlanabilir. Eski derlemeler tüm bu beklemeler
için tek bir metrik zaman aşımı bildirirdi.

Bir havuz, normal geri dönüşüm politikası kapsamında devirden sonra bir çalışanı
değiştirebilir. Önce aktarım sırasında yakalanan envanteri karşılaştırın. Daha
sonraki bir PID değişikliği için sahip günlüğündeki çalışan kimliğini geri
dönüşüm nedeni (örneğin `max_lifetime`) ve çıkış koduyla eşleştirin.

Başarısız bir aday durdurulur ve önceki yapıt yeni bir epoch altında başlatılır.
Geri alma, eski bir yetkiyi yeniden kullanmaz. Kimliği veya envanterin
korunduğunu kanıtlamadaki bir başarısızlık, hangi süreçlerin sonlandırılacağını
veya yeniden başlatılacağını tahmin etmek yerine otomatik kurtarmayı durdurur.

Bir kapsayıcı oluşturmadan önce başarısız olan bir servis, yerel Docker
denetimi kapsayıcının bulunmadığını doğruladığında başarısız durumunu
aktarabilir. Kontrol noktası bu yokluğu istenen servisten ve hatasından ayrı
olarak bağlar; aday bunu yeniden doğrular ve hatayı korur. Kullanılamayan bir
Docker daemon'ı yokluk kanıtı değildir. Önceden gözlemlenmiş eksik bir
kapsayıcı, değişmiş kapsayıcı kimliği/spesifikasyonu veya bu kanıta sahip
olmayan eski bir kontrol noktası aktarımı hâlâ reddeder. Devir işlemi altyapıyı
onarmaz veya başarısız bir servisi sağlıklı hale getirmez.

### Daha önceki bir bağlama makbuzunu doğrulama {#historical-mounts}

Bazı eski arka uçlar, bağlamaları (mount) Docker tarafından döndürülen sırada
kaydetmiştir. Devir sırasında aday her korunan kapsayıcıyı bir kez kontrol
eder. Kurallı (canonical) karşılaştırma farklıysa, aday daha önceki tam
makbuzu aynı gözlemlerle orijinal sıralarında karşılaştırabilir. Servisler
arasında karşılaştırma biçimlerini karıştıramaz veya alternatif sıralamalar
deneyemez.

Bir eşleşmeden sonra izleyici kurallı karşılaştırmaları kullanır. Kurtarma için
orijinal onayı saklar ve dönüşte kaynakları yeniden kontrol eder. Gerekli kanıt
eksikse devir durur. Değiştirilmiş bir ağ geçidi dosyası ayrı bir
[gözden geçirilmiş yapılandırma güncellemesi](./releases.md#prepare-gateway)
gerektirir. Çalışan bir kapsayıcı tek başına çalışanlarının hangi yapılandırmayı
yüklediğini kanıtlayamaz.

## Arka uç çökmesi sonrası kurtarma {#recovery-after-a-backend-crash}

Mühürlü yerleşik bir arka uç, sahip soketinin yanında `execution/recovery.db`
içinde özel bir kurtarma günlüğü tutar. `synchronous=FULL` ile daemon SQLite
deposunu yeniden kullanır. Sahiplik kayıtlarını değiştirmeden önce önceki
sertifikayı kalıcı olarak geçersiz kılar; başarısız bir yazma işlemi mutasyonu
reddeder. Son anlık görüntü tanılama için özel olarak erişilebilir kalır
ancak hiçbir zaman güncel bir kurtarma sertifikası olarak kabul edilmez.

Her beş saniyede bir sakin bir arka uç; giriş trafiğini boşaltmadan, kapsayıcı
sağlamadan veya uygulamaları duraklatmadan sahibini, proje kayıt defterini ve
altyapı kayıtlarını okur. Yalnızca tamamlanmamış bir yürütme mutasyonu veya
yaşam döngüsü işlemi bulunmayan kararlı bir nesil yayımlar. Etkin SSH
oturumları, aktarımlar, ardışık düzenler ve derlemeler sertifikasyonu engeller.
Değişmemiş anlık görüntüler yeniden yazılmaz. `execution.recovery` nedeni ile
birlikte `pending`, `ready` veya `unavailable` durumunu bildirir; bekleyen bir
işlem bir uygulama sağlığı hatası değildir.

Çökmüş bir arka ucu mevcut sertifikasından geri yüklemek için kontrol noktası
olmadan `omnitron backend recover` komutunu çalıştırın. Canlı bir denetleyiciyi,
tamamlanmamış bir etkinleştirmeyi, doğrulanmamış veya farklı seçilmiş bir
yapıtı, dışarıdan değiştirilmiş bir proje kayıt defterini, değişmiş bir
sahip/denetleyici yetkisini veya kaydedilen uygulama envanterindeki herhangi bir
farklılığı reddeder. Altyapı devralması, genel hazırlık durumu öncesinde gerçek
kapsayıcı spesifikasyonlarını kontrol eder. Kurtarma işlemi yeni ve çitlenmiş
(fenced) bir yetki alır ve planlı bir güncelleme ile aynı doğrulanmış
değiştirme yolunu kullanır; uygulama başlatmayı veya geçişleri hiçbir zaman
yeniden oynatmaz.

Bir mutasyon sırasındaki çökme kurtarmayı sertifikasız bırakabilir. Sertifikadan
sonra bir uygulamanın yeniden başlatılması da dahil olmak üzere değişen bir
süreç envanteri de otomatik devralma yerine mutabakat gerektirir. İnceleme
yapmak için bildirilen nedeni ve özel günlüğü kullanın; kontrolün geçmesini
sağlamak için yaşayan bir sahibi durdurmayın. Kurtarmanın kendisi yetkisini
hazırladıktan sonra kesintiye uğrarsa, çalışma zamanı kurulumu
`omnitron backend recover /absolute/private/handoff-ID.json` için açık devir
kontrol noktasını kaydeder.

Ek hedefli kurtarma ve yükseltme denetimleri:

- **Sertifikalı-aday geri alması:** bir aday arka uç, son bir envanter kontrolü
  başarısız olmadan önce kendi kurtarma sertifikasını zaten yayımladıysa,
  `omnitron backend recover <checkpoint> --certified-candidate --check` ve
  `--review <sha256>` ile geri almayı önizleyin ve uygulayın.
- **Soğuk mevcut-durum kurtarması:** gözden geçirilmiş bir yazıcı
  `unconfirmed` beklemesi altında çıktıktan sonra
  `omnitron backend installation --recovery` (`userServiceBinding`) çıktısını
  inceleyin ve kurtarmayı `omnitron backend recover --current-state --check` ve
  ardından `--review <digest>` ile gözden geçirin.
- **Guardian kontrol noktası ve ön kontrollü yükseltme:** mevcut bir kurtarma
  kontrol noktasından bir guardian değişimi hazırlamak için
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`
  komutunu kullanın veya kaydedilmiş bir kontrol dosyasına bağlı bir
  yükseltmeyi `omnitron backend upgrade <dist> --from-check <file>` ile
  yürütün.
- **İlerleme raporlama, yeniden doğrulama ve otomatik yerel eşitleme:**
  `omnitron --json runtime update` sırasında stderr üzerinde satır sonu ile
  ayrılmış ilerleme olayları akışı için `OMNITRON_UPDATE_PROGRESS=1` değerini
  ayarlayın. Değişmemiş bir yerel geliştirme kapsamı için
  `pnpm exec xec update local-auto --status` ve
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` komutlarını
  kullanın (kapatma/başlatma sırasında `code: 'execution-busy'` ile geçici
  `pending` kurtarma sertifikaları için her iki tarafta 60 saniyeye kadar bekler;
  önceki bir `--dry-run` işleminden doğrulanmış bir kurulu çalışma zamanını ve
  eşleşen hazırlanmış planı yeniden kullanır; denetleyici doğrulayıcısını kendi
  paketinden çözerken denetleyiciyi Turbo üzerinden artımlı olarak derler;
  açıkça izin verilen derleyici ortam değişkenleri için
  `OMNITRON_DEV_BUILD_ENV` değişkenini dikkate alır ve kabul sonrasında
  `runtime/accepted-cleanup.json` içinde kaydedilen ayrılmış bir arka plan
  çalışanına temizliği devreder; bunu yaparken `runtime/local-updates/`
  altındaki eski rol referanslarını yalnızca kesintisiz bir kabul edilmiş sahip
  devirleri zinciri boyunca serbest bırakır, `policy` / `reasons` altında
  yapılandırılmış saklama nedenlerini raporlar ve doğrulama sonrasında
  yerine yenisi konan Console referanslarını devreden çıkarır); checkout ağ
  geçidi yeniden başlatma kurtarmasından öncesine ait önceki bir yerel arka uçla
  köprü kurarken
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) komutunu veya konak yükseltmeleri
  için `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct`
  komutlarını kullanın (`xec host-operator --user-pair` ile hazırlanan Linux
  kullanıcı yöneticisi `kind: 'user'` yerleşik devirleri dahil; burada
  `verifyManagedBoot`, yerleşik yeniden başlatmalar boyunca kurulu makbuzları,
  yürütülebilir dosyaları, altyapıyı ve sürüm ağaçlarını yeniden kanıtlar;
  onaylanmış Linux sistem veya kullanıcı kapsamlı soğuk güncellemelerden sonra
  denetleyici, dört yerel SQLite deposunun tümünü doğrulayıp
  `node.runtime.retention` denetimini yaptıktan sonra yerine yenisi konan
  çalışma zamanlarını devreden çıkarmak için otomatik olarak ayrı bir saklama
  kiralaması (retention lease) gönderir).
- **Studio ve Flows geri alma uyumluluğu:** bir denetleyiciyi daha eski bir
  mühürlü sürüme geri almadan önce `shared/controller-journal-formats.json`
  (`studioProviders: 1`) dosyasını kontrol edin ve etkin Studio ekip turlarını,
  eşzamanlı bağdaştırıcı oturumlarını ve eş akış aktarımlarını boşaltın veya
  çitleyin; bir günlük biçiminden öncesine ait daha eski bir denetleyici, daha
  yeni oda veya akış aktarım kayıtlarını güvenli bir şekilde yeniden açamaz.

Günlüğün kendisi bir işletim sistemi denetleyicisi kurmaz veya sahip/konak
arızasından kurtarma garantisi vermez. Yönetilmeyen mod, arka ucun öldüğünü
kanıtladıktan sonra kurtarmayı başlatmak için hâlâ bir operatöre veya harici
bir denetleyiciye ihtiyaç duyar.

## Bağımsız işletim sistemi denetimi {#independent-os-supervision}

`executionHost.enabled` etkinleştirildiğinde `omnitron service install --prepare`, işlemleri durdurmadan veya işletim sistemi servislerini yüklemeden `runtime/supervision-plan` altına incelenebilir bir plan yazar. Plan, özel çalışma zamanı yapılandırmasını ve her iki servis tanımını içerir. Çalışan bir arka uç için hazırlık aşaması, mevcut kurtarma sertifikasını gerektirir ve ortam değişkenlerini o işlemden alır. Bekleyen bir sertifika için 15 saniyeye kadar bekler; yayıncının ilerleyebilmesi için denemeler arasında kurulum kilidini serbest bırakır. Her deneme kabul kontrollerini tekrarlar; sertifika hem mevcut arka uç PID'siyle hem de seçili çalışma zamanıyla eşleşmelidir. Süresi dolan bir bekleme somut ret nedenini bildirir ve kısmi bir plan yayımlamaz. Bu bekleme hiçbir zaman işlemleri durdurmaz veya kurtarma doğrulamasını atlamaz. Kurulum, hazırlanan ortamı kurulum kabuğunun değerleriyle değiştirmek yerine duraklama boyunca korur. Yönetilmeyen etkin bir sahip, işletim sistemi servis sahipliğini yerinde değiştiremez: `omnitron service install` öncesinde kontrollü bir ilk kapatma işlemini tamamlayın. Kurulum, çalışan bir arka ucu veya sahibi örtük olarak durdurmak yerine reddeder.

Varsayılan plan her iki rolü de seçili çalışma zamanına sabitler. Farklı bir kurulu sahip hazırlamak için `omnitron service install --prepare --owner-runtime <sha256>` komutunu kullanın. Standart yapıt doğrulayıcısı; mühürlü baytlarını, yerel uyumluluğunu ve yürütme yeteneklerini seçili arka uca karşı denetler. Plan her iki özeti kaydeder ve her rolü kendi çalıştırılabilir dosyasından oluşturur; kurulum aynı sahip ve seçili arka uç özetleri ile servis kapsamını gerektirir. Bu, oluşturulan servis dosyalarını düzenlemeden açıkça nitelendirilmiş bir kurtarma bileşimine olanak tanır. Ancak uygulama veya veri şeması uyumluluğunu garanti etmez: kaynak izleme sınırlamaları dahil bunları ayrı olarak nitelendirin.

Örneği durdurduktan sonra, farklı bir kurulu sahibi veya yeni seçilen bir arka ucu incelemek için `omnitron service install --prepare` komutunu tekrarlayın. Hazırlık; kayıtlı planın yapısını, örneği, yürütme dizinini, servis kapsamını ve yerel rol kimliklerini doğrular. Hazırlığı yapan kabukta karşılık gelen değişkenler bulunmasa bile, gizli veriler dahil kayıtlı özel ortamı birebir kopyalar. Geçersiz bir kayıtlı veri reddedilir; hazırlık aşaması bunu kabuk varsayılanlarıyla değiştirmez. Kurulumdan önce yeni planı inceleyin. Açık bir hazırlık işlemi bu bağlamaları kaydedene kadar kurulum, değiştirilmiş sahip veya arka uç seçimlerini reddetmeye devam eder.

Hazırlık ve kurulum, çalışma zamanı işlem kilidini paylaşır. Kurulum ayrıca launchd işlerinin kaldırılmış olmasını veya systemd birimlerinin kuyrukta bekleyen işi olmadan etkin dışı olmasını gerektirir ve etkin dosyaları yazmadan önce işlem kanıtlarını yeniden denetler. Bilinmeyen işletim sistemi sorgu sonuçları kurulumu reddeder. Planlı bir sahip bakım penceresi için öncelikle hazır bir kurtarma sertifikası, bekleyen işlemi olmayan hazır bir koruyucu ve kesinleşmiş bir çalışma zamanı seçimi şart koşun; bir sertifika, devir tamamlanmadan önce hazır hale gelebilir.

Bir sahip bakım penceresi için her uygulama yığınını `stack stop <project> <stack> --keep-infrastructure --dry-run` komutuyla inceleyip durdurun, ardından aynı modu inceleme özetiyle yürütün. Bu işlem; veritabanlarını, önbellekleri, diğer yığın kapsayıcılarını, sahipliği ve seçili sürümleri korurken uygulama devam ettirmeyi kalıcı olarak devre dışı bırakır ve izleyici/kurtarma başlatmalarını engeller. Yerel sahip servislerini kapatmadan önce işlem çıkışını ve her düğüme ait makbuzu onaylayın. Plan altyapının erişilebilir kalmasını gerektiriyorsa bunun yerine tam yığın durdurma uygulamayın. Yalnızca korunan kapsayıcılar uygulama veya veri şeması kurtarma güvenliğini kanıtlamaz; kesin sürümleri ve alan kurtarmasını ayrı olarak nitelendirin. Yeni sahip doğrulandıktan sonra, incelenen sürümleri açıkça başlatın ve sağlık durumlarını denetleyin. Bir arka uç veya sahip yeniden başlatması, bakım durdurmasını sessizce geri almamalıdır.

Sahip, macOS'ta `dev.omnitron.owner` içinde veya Linux'ta `omnitron-owner.service` içinde çalışır. Mevcut arka plan servisi, tüm arka uç nesillerinin sahibi olan bir koruyucu çalıştırır. CLI ile aynı değiştirme ve sertifikalı kurtarma işlevlerini kullanır. CLI yükseltmeleri ve kurtarma işlemleri bu koruyucunun özel Unix soketi üzerinden devredilir; böylece kabuktan başlatılan bir halef, işletim sistemi denetiminin dışına çıkamaz. Seçili arka ucun özel denetim kimliği, denetleyici aramasından önce örnek ana dizinini belirler; özel bir genel soket hiçbir zaman çağıran kabuğun varsayılan örneğine yönlendirilmez. Kurtarma, örneği doğrulanmış kontrol noktasından veya sertifikalı günlükten alır ve yürütme dizinini denetler. Bir koruyucu, başka bir örneğin yükseltmesini veya kurtarmasını reddeder. Hiçbir genel HTTP uç noktası bu soketi dışarıya açmaz.

Periyodik bir koruyucu sağlık denetimi, bir operatör işlemini temsil etmez. Bu salt okunur denetim tamamlanırken bir komut, en fazla on saniye boyunca kabul rezervasyonu yapabilir. İkinci bir komut, etkin kurtarma veya kapatma reddedilir. Kabul mekanizması, işe başlamadan önce yalıtım kontrollerini tekrarlar. Zaman aşımına uğrayan bir komut daha sonra asla yürütülmez ve `operationPending` rezerve edilen komutu da içerir. Düzeltme koruyucunun içinde yer alır: yalnızca arka ucu değiştirmek, daha eski bir koruyucunun kabul davranışını güncelleyemez.

Yönetilen sahibi kabul etmeden önce arka uç; yerel launchd/systemd ana PID'lerini, koruyucu üst işlemini ve Linux'ta ayrı sahip/arka uç cgroup'larını doğrular. Yalnızca yapılandırma veya ortam bayrakları yalıtımı sağlayamaz. Servis giriş noktaları, çalışma zamanını içe aktarmadan önce sabitlenmiş yapıtlarını doğrular. Arka uç adayları koruyucunun işlem grubunda kalır; sahip ve uygulama işlemleri kendi ayrı servislerinde kalır.

Bir arka uç sonlanırsa koruyucu onu yalnızca sertifikalı bir kontrol noktasından veya kaydedilmiş kesintili bir etkinleştirmeden geri yükler. Koruyucu sonlanırsa işletim sistemi onu yeniden başlatır ve aynı sahiplik denetimleri geçerli olur. Kurtarma yeniden denemeleri sınırlı geri çekilme kullanır ve durum kanıtlanamadığında nedeni korur. `omnitron service status`, arka uç kullanılamıyorken bile koruyucu tanılamalarını okur; özel `execution/supervisor.log`, `supervisor-state.json` ve `backend-startup.log` dosyaları temel kanıtları sağlar. Yaşayan ve doğrulanmamış bir arka uç hiçbir zaman otomatik olarak çoğaltılmaz veya sonlandırılmaz.

Sahip servisi, aynı ana bilgisayar önyüklemesinde yaşanan bir çökmenin ardından kasıtlı olarak yeniden başlatılmaz. Bazı klasik uygulamalar ayrı işlem grupları kullanır; bu nedenle yeni bir sahip, selefinin tüm işlemlerinin ortadan kalktığını varsayamaz. Kalıcı bir makbuz; temiz kapatmayı, yeni bir ana bilgisayar önyüklemesini ve belirsiz sahipliği birbirinden ayırır. Sahip kurtarma işleminden önce hayatta kalan işlemleri uzlaştırın; yalnızca makbuzu değiştirmek uzlaştırma değildir. Normal `omnitron down` hem servisleri hem de uygulamaları durdurur ve `omnitron up` bunları yeniden başlatır. Yalnızca arka ucu kapsayan işletim sistemi yeniden başlatmaları, sertifikalı bir kontrol noktası mevcut olduğunda uygulamaları korur.

Sistem kapsamı için, root olmayan örnek sahibi olarak `omnitron service install --scope system --prepare` ile hazırlık yapın, ardından bir yöneticinin incelenen birim dosyalarını bildirilen yollara kurmasını sağlayın. Sistem birimleri söz konusu hesabı açıkça adlandırır. Uygulama çalışma zamanını root olarak hazırlamayın veya gizli verileri birim ortam yönergelerine kopyalamayın. Özel denetim kaydı gerekli çalışma zamanı ortam değerlerini korur; birim tanımları yalnızca örnek yolunu taşır.

### Mevcut bir Linux düğümünü taşıma {#migrating-an-existing-linux-node}

Bağlaşık bir arka plan servisi, kendi uygulama işlemlerinin sahibidir. Bağımsız sistem servislerine ilk geçişi kontrollü bir uygulama yeniden başlatması gerektirir. Sonraki **arka uç** değiştirmeleri sahibi, uygulama PID'lerini ve çalışma zamanı bağımlılık bağlamalarını korur. Sahibin kendisini değiştirmek yine de bir bakım penceresi gerektirir.

O düğümün Node çalıştırılabilir dosyasını ve kurulu bağımlılıklarını kullanarak mühürlü bir kopya hazırlayın. Hiçbir şeyi durdurmadan önce uygulama önyükleme okuyucularını, operasyonel sağlığını, özel soket izinlerini, yerel denetleyici kimliğini ve kayıtlı ortamı doğrulayın. Eski yapılandırmayı, birim tanımlarını, proje kayıtlarını ve çevrimiçi SQLite yedeklerini kaydedin; çalışan kurulumun yanında yeni sahip/arka uç birimlerini ve somut bir geri alma prosedürünü hazırlayın.

Bir sahip değişimi ayrıca her iki yönde de soğuk uygulama kurtarma kontrolleri gerektirir. Aday ve geri alma için gerçek proje kayıtlarına, yapılandırma girdilerine ve seçili arşivlere karşı standart sürüm kabulünü çalıştırın. Çalışan bir uygulamanın elinde tuttuğu başlatma tanıtıcısı, bu girdiler değiştikten sonra yeni bir sahibin o sürümü yükleyebileceğini kanıtlamaz. Tek başına başarılı arka uç devir kontrolleri bu kurtarmayı nitelendirmez. Bakım penceresinden önce bildirim sapmasını çözün; kurtarma sırasında özet doğrulamasını atlamayın.

Önyükleme alt işlemleri ve havuzlar, uygulamanın bildirilen `cwd` dizinini kullanır ve bunun yokluğunda proje dizinine geri döner. Kalıcı dosyalar buraya veya açıkça yapılandırılmış bir veri dizinine aittir; hiçbir zaman mühürlü sahip çalışma zamanına değil. Bu sınırı gerçek alt işlemlerle doğrulayın; değişmemiş bir paket özeti, kurulu bir çalışma zamanı ağacına yapılan beklenmedik yazmaları mazur göstermez.

Mevcut örnek hesabını, ana dizinini ve uygulama bağımlılık bağlamalarını koruyun. Root sahipliğindeki eski bir kurulumu başka bir hesaba taşımak ayrı bir geçiş işlemidir: uygulama dosyalarını, kimlik bilgilerini ve kapsayıcı erişimini etkileyebilir. Otomatik `service install --prepare` akışı, yeni sistem kurulumları için root olmayan bir hesap gerektirmeye devam eder. Root sahipliğindeki mevcut bir örneğin yönetici tarafından incelenen geçişi, o kimliği ve özel denetim yollarını açıkça korumalıdır; ikinci bir arka plan servisine veya paylaşılan soketlere izin vermez.

Onaylanan bakım penceresi sırasında dosya izlemeyi devre dışı bırakın, uygulamaları zarifçe durdurun, işlemlerinin sonlandığını doğrulayın ve ardından eski arka plan servisini emekliye ayırın. Yerleşik yürütmeyi etkinleştirin, mühürlü çalışma zamanını seçin ve bağımsız olarak denetlenen iki servisi kurun. Arka uçtan önce sahibi başlatın. Başka bir düğüme geçmeden önce orijinal uygulama envanterini, operasyonel sağlığı, hazır kurtarma sertifikasını, ayrı yerel cgroup'ları ve kalıcı günlük teslimatını doğrulayın.

İşlem başlatmayı ve alan hazırlığını ayrı ayrı planlayın. Bir akış işleyicisi, eksiksiz bir gözlem penceresini yeniden oluştururken çevrimiçi olabilir; sağlıklı bir bağlantı veya çalışan bir PID, çıktılarının kullanılabilir olduğunun kanıtı değildir. Kabul bütçesini iş yükünün gerçek veri gereksinimlerine, başlatma gecikmesine ve örnekleme temposuna göre belirleyin. Örneğin, beş dakikalık bir girdi penceresi sınırda ek bir tam dakika gerektirebilir. Genel amaçlı dört dakikalık bir sağlık zaman aşımı gereksiz bir geri almaya zorlar ve o girdide ikinci bir boşluk yaratır.

Bekleyen en son denetimi, nedenini ve geçen bekleme süresini kaydedin. Daha sonra gerçekleşen başarılı bir bağlantı, tanılamada önceki bir soket hatasının yerini alır; asıl engel alan sağlığı olduğunda o eski hatayı bildirmeyin. Orijinal sağlık sonucunu koruyun ve bu sonuç geçene kadar bağımlı çıktıları bekletin. Bir veri penceresi uyarısını temizlemek için asla bütünlük uydurmayın, kaçırılan bir tahmini yeniden oynatmayın veya sağlıklı bir toplayıcıyı tekrar tekrar yeniden başlatmayın. Aynı hazırlık gereksinimlerini geri alma doğrulamasına da dahil edin. Çalışma zamanı geri yüklemesi başarılı olmuş ancak veri hazırlığı bekliyorsa, bu durumları ayrı ayrı raporlayın ve bakım kaydını kapatmadan önce kurtarmayı doğrulayın.

Geri alma; servis sahipliğini, yapılandırmayı ve korunan çalışma zamanını geri yükler. Öncelikle yeni sahibin ve uygulama işlemlerinin durduğunu kanıtlamalıdır. Yeni yazılan günlükleri, çoğaltma onaylarını ve uygulama verilerini koruyun: bunların üzerine geçiş öncesi bir SQLite anlık görüntüsü geri yüklemeyin. Başarısız geçişin çalışma zamanını ve yürütme günlüklerini tanılama için saklayın.

Uzaktan uygulama dağıtımı; yerleşmiş, mühürlü ve yönetilen bir arka ucu seçili çalışma zamanı, yerel koruyucu üst işlemi ve ayrı sahip/arka uç cgroup'ları üzerinden tanır. Eski bir seçim veya uyumsuz bir işlem reddedilir. Bağlaşık `fleet upgrade` iş akışı, herhangi bir uygulamayı durdurmadan veya yeniden bağlamadan önce bağımsız olarak denetlenen bir düğümü reddeder. Kayıtlı uzak yönetilen arka uçlar için `fleet rollout` ve yerel denetleyici için `backend upgrade <sealed-runtime>/packages/0/dist` kullanın. Uygulamalar tarafından hâlâ referans verilen çerçeve paketlerini koruyun.

## Mevcut migrasyonlarda sağlama toplamı meta verileri {#checksum-metadata-on-existing-migrations}

Mevcut bir yordamsal migrasyona bildirilen bir sağlama toplamı eklemek, şema
işlemini değiştirmez. Soğuk seçim ve arka uç değişimi tarafından kullanılan
ortak uyumluluk denetimi, bu değişikliği yalnızca tüm migrasyon dosyaları ve
klasörleri değişmediğinde ve bu değişmez sağlama toplamı özellikleri
kaldırıldıktan sonra kayıt defterinin yürütülebilir sözdizimi birebir aynı
kaldığında kabul eder. Adlar, sıra, içe aktarılan `up`/`down` bağlamaları ve
SQL migrasyon referansları değişmeden kalmalıdır. Dinamik girdiler, değiştirilmiş
gövdeler, kancalar (hooks), ek ifadeler ve zaten bildirilmiş bir sağlama
toplamının değiştirilmesi reddedilir. İnceleme, kayıt defterlerini içe aktarmadan
veya migrasyon kodunu çalıştırmadan ayrıştırır.

Daha eski bir guardian, kayıt defterinin tamamını bayt bayt karşılaştırmaya
devam eder. Aday CLI, herhangi bir tahliye (drain) işlemine başlamadan önce bu
kısıtlamayı açıklar. Seçili arka ucu, yürütme sahibini ve uygulama süreçlerini
koruyarak `migrationChecksumMetadata: 1` özelliğine sahip bir guardian yüklemek
için [mevcut guardian geçişini](#updating-the-guardian) kullanın. Ardından
`backend upgrade --check` komutunu ve gözden geçirilmiş arka uç geçişini
tekrarlayın. Bu işlem yürütme sahibi değişimi gerektirmez; diğer sahip
yeteneği değişiklikleri ayrı bir bakım işlemi olarak kalır.

Bu uyumluluk denetimi tarafından hiçbir migrasyon geçmişi satırı yeniden
yazılmaz veya benimsenmez. Geçmişe dönük boş (null) sağlama toplamları, özgün
çalıştırma zamanları da dahil olmak üzere bilinmiyor olarak kalır. Daha eski bir
kayıt defterine geri alma (rollback), sağlama toplamı bildirimlerini
kaldırabilir ancak veritabanından kayıtlı sağlama toplamlarını asla kaldırmaz.
Bu daha eski çalışma zamanı söz konusu bildirimleri doğrulayamayabilir; bu
durum yeni bir bütünlük kanıtı olarak raporlanmamalıdır. Değiştirilmiş SQL/şema
için yine aşağıda açıklanan ayrı şema planı gerekir.

## Uyumlu şema genişletme {#compatible-schema-expansion}

Şema değişiklikleri ve arka uç değişimi ayrı işlemlerdir. `omnitron backend schema prepare` çalışan ana sunucunun veritabanını okur ve özel bir plan kaydeder; `omnitron backend schema apply` ise normal Omnitron migrasyonlarıyla aynı Kysera danışma kilidi (advisory lock) altında bu planı uygular veya kaldığı yerden sürdürür.

Etkin başlatıcı (launcher) bu komutlardan daha eskiyse, doğrulanmış adayı doğrudan çağırın: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Yalnızca bir yapıyı (artifact) yüklemek onu seçmez veya çalışan başlatıcıyı güncellemez. Başarılı arka uç etkinleştirmesinden sonra kararlı başlatıcı seçili sürümü kullanır.

Hazırlamadan önce, mevcut migrasyon kayıt defterini korurken şema genişletme protokolü 1'i destekleyen bir uyumluluk köprüsünü etkinleştirin. Bağımsız hizmetler için guardian'ı şema planlarını anlayan bir sürüme güncelleyin. Her iki adım da yürütme sahibini ve uygulama süreçlerini korur. Uyumluluk protokolüne sahip olmayan eski bir arka uç reddedilir.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Hazırlık aşaması, mühürlenmiş adayı arka uç olarak seçmeden veya çalıştırmadan yükler. Omnitron 0.4.13 itibarıyla, arka uç devriyle aynı güncel sahiplik incelemesini kullanır: veritabanı incelenirken bilinen, yerel olarak sahip olunan bir yedekleme devam edebilir. Bu inceleme ne yedeklemeyi iptal eder ne de kurtarmayı onaylar. Şemayı uygulamak için yine de güncel bir boşta kurtarma sertifikası gerekir; tek başına hazırlık hiçbir DDL işlemine yetki vermez. Plan; her iki tam çalışma zamanı karmasını (hash), örneği, gerçek PostgreSQL veritabanı ve şema kimliğini, değişmemiş migrasyon gövdelerini, sıralı kayıt defterini, kesin yeni sağlama toplamlarını, mevcut geçmişi ve korunan sahibi tanımlar. Veritabanı parolası içermez. Yalnızca adayın gözden geçirilmiş politikasında geriye dönük uyumlu genişletmeler olarak açıkça bildirilen migrasyonlar uygunluk kazanır. Tek başına yeni bir dosya adı yeterli değildir. Yayımlanan 0.4.13 politikası çoğaltma (replication) alındı sonuçlarını, metrik geçmişini, küme kiralamalarını (cluster leases) ve boş değer alabilen (nullable) ardışık düzen kabul kayıtlarını kapsar. Her aday desteklediği genişletmeleri `schema-expansion-policy.ts` içinde bildirir. Bir çalışma zamanı geri alması eklenen sütunları ve verilerini korur. Gözden geçirilmiş istekleri veya kurtarma geçmişini silmek için yıkıcı bir down migrasyonu çalıştırmamalıdır. Korunan geri alma çalışma zamanını genişletilmiş şemaya ve herkese açık DTO projeksiyonuna göre doğrulayın.

Uygulama (apply) adımı canlı örneği ve seçimi yeniden doğrular. DDL'i çalıştırmadan **önce** kesin uyumluluk alındısını kalıcı olarak yayımlar, ardından Kysera'nın kilitli bağlantısı üzerinden geçmişi tekrar denetler. Veritabanı kilidi edinimi kilit başına beş saniye ve tekil ifadeler altmış saniye ile sınırlandırılmıştır; engellenmiş bir veritabanı sınırsız bir şema beklemesi yerine hata üretir. Koordinatör kesintisi onaylanmış bir planı yarım bırakabilir: aynı `apply` komutunu yeniden çalıştırın. İşlenmiş (committed) eklemeler kayıtlı sağlama toplamlarından tanınır ve yeniden oynatılmaz. İlgisiz geçmiş değişiklikleri, sapma (drift), eksik tanımlar veya farklı bir veritabanı işlemi durdurur.

Daemon günlüğü artık yeni içerik sağlama toplamlarını Kysera'nın boş değer alabilen (nullable) sağlama toplamı sütunu aracılığıyla depolar. Mevcut adlar, zaman damgaları ve bilinmeyen eski sağlama toplamları değişmeden kalır; bu işlem eski kaynağı geriye dönük olarak doğrulamaz. Salt okunur inceleme bu sütunu asla oluşturmaz. Migrasyon kurulumu sırasında Kysera mevcut kilidini tutarken bu sütunu ekler. Dağıtılmış günlük ve kilit kimliği korunur.

Bir uyumluluk çalışma zamanı, gelecekteki migrasyon geçmişini yalnızca özel bir alındı kendi değişmez yapısıyla, özgün migrasyon gövdeleriyle, veritabanı kimliğiyle ve gözlemlenen her gelecek sağlama toplamıyla eşleştiğinde kabul eder. Bu durum, bir migrasyon işlendikten (commit) sonra koordinatörün planı tamamlandı olarak işaretlemeden önce sonlanması durumunda soğuk yeniden başlatmayı da destekler. Bilinmeyen veya sağlama toplamı olmayan gelecek satırlar reddedilir. Bir uyumluluk çalışma zamanı sahip olmadığı migrasyonları geri alamaz.

`d52ccdde` içeren derlemelerde, **Linux depolama performansı düştü** uyarısı ana sunucuda PostgreSQL migrasyonu `018_host_storage_alert` ve SQLite düğümlerinde `002_host_storage_alert` migrasyonunu ekler. Genişletmeden önce, yerel olarak üretilen uyarıları kimliği doğrulanmış bir düğümden alınan olaylardan ayırt edebilen uyumlu bir arka uç çalıştırın. Omnitron korunan yazıcıyı ve kesin migrasyon gövdesini doğrular. Kaynağı belirlenemeyen önceki bir olay geçmişte doğrulanmamış olarak kalır. Ana sunucu, yerel alındısında yeni şemayı her iki mühürlenmiş çalışma zamanına bağlar. Bir SQLite düğümü kendi migrasyonunu başlangıçta uygular ve yerel geçmişi bozulmadan bu uyumlu arka uca geri dönebilir.
[Ana bilgisayar depolama tanılamaları](./diagnostics.md#host-storage-health)

Korunan köprüye dönmek için `backend upgrade <bridge-dist> --schema-plan <same-plan>` komutunu kullanın. Şema genişletilmiş olarak kalır. Hem yükseltme hem de geri alma, uygulanan planı ve veritabanını yeniden doğrular; `--schema-plan` genel bir uyumluluk geçersiz kılma seçeneği değildir. Geri alma gerekli olduğu sürece planı, alındıyı, alındı dizinini ve her iki mühürlenmiş sürümü saklayın.

Omnitron 0.4.13 itibarıyla, durdurulmuş bir yönetilen örnek aynı uygulanmış kanıtı kullanarak yüklü bir çalışma zamanını seçebilir:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Veritabanı özel yönetilen ortam üzerinden incelenir. Özgün geri alma ikili dosyası sabitlenmiş (pinned) olarak kalır; düzeltilmiş bir aday hedefin eksiksiz ana sunucu ve düğüm migrasyon ağacını korumalıdır. Yayımlanan onay, veritabanı kimliği, kayıt defteri sırası, sağlama toplamları ve geçmiş yeniden doğrulanır. İnceleme salt okunur PostgreSQL oturumları kullanır. Hiçbir DDL veya yeni onay ima edilmez. Normal durdurulmuş hizmet gereksinimi ve altyapı incelemesi geçerliliğini korur. Gözden geçirilmiş bilinmeyen bir yedekleme gibi diğer kalıcı biçimler, SQL şeması uyumlu olsa bile daha eski bir arka ucu bağımsız olarak yasaklayabilir.

Uygulama düzeyinde bir geri almanın ardından, eklemeli şema zaten işlenmiş
(committed) olabilir. **Birebir aynı migrasyon tanımlarına** sahip düzeltilmiş
bir aday için, korunan ve uygulanmış plandan yeni bir bağlama hazırlayın:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Hazırlık aşaması özgün mühürlenmiş çalışma zamanlarını, veritabanı kimliğini,
kayıt defteri sırasını, migrasyon gövdelerini, sağlama toplamlarını ve eksiksiz
çalıştırma geçmişini doğrular. Özgün taban çizgisini (baseline) korur; eski
bilinmeyen sağlama toplamları bilinmiyor olarak kalır. Yeni bağlamayı uygulamak
aynı migrasyon kilidini alır ve gözden geçirilmiş genişletme zaten tamamlanmışsa
hiçbir DDL işlemi gerçekleştirmez. Tamamlanmamış bir plan önce sürdürülmelidir;
yeni bir migrasyon, değiştirilmiş geçmiş veya yabancı bir geri alma çalışma
zamanı reddedilir. Özgün plan ve alındı denetim ve geri alma için erişilebilir
kalır.

Bu iş akışı şu anda ana sunucu PostgreSQL genişletmelerini kapsar. Yerel düğüm SQLite geçişleri, yıkıcı şema değişiklikleri, sıra değişiklikleri ve dağıtılmış migrasyon gövdelerindeki düzenlemeler ayrı bir dağıtım (rollout) gerektirir. Hiçbir herkese açık Console uç noktası şema planlarını veya yerel yapıları çalıştıramaz.

## Guardian'ı güncelleme {#updating-the-guardian}

`omnitron backend guardian`, guardian'ı arka uç seçiminden ve yürütme sahibinden bağımsız olarak yönetir. Desteklenen kullanıcı servisleri ve uygun root sahipli Linux sistem servisleri için `omnitron backend guardian prepare` bir plan kaydeder ve `omnitron backend guardian apply` bu planı uygular veya kaldığı yerden sürdürür:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

`guardian prepare` komutuna `packages/0/dist` alt dizinini değil, mühürlenmiş çalışma zamanı kök dizinini verin. Söz konusu derlenmiş dizin `backend upgrade` komutunun girdisidir; guardian yükleyicisi kendi dosyalarını çalışma zamanı manifestosundan çözümler. İncelenmiş geri alma, bu sürümler farklı olduğunda her rolün kayıtlı yapıtını kullanır.

`--check` seçeneğini sağlayan bir yönetim çalışma zamanı kullanın. Bu seçenek, hazırlanmış planı okur ve geçişi başlatmadan seçili arka ucu, sahibi, envanteri, bekleyen işlemleri, yerel birimi ve Linux durdurma sınırını yeniden denetler. Onaydan önce `phase: prepared` ve `checked: true` değerlerini gözden geçirin. Tamamlanmış bir plan, `checked: false` ile önceki makbuzunu döndürür; bu güncel bir hazırlık denetimi değildir. Apply aşaması, kurulum kirası altında bu denetimleri yeniden gerçekleştirir.

Güncel kanıtları gözden geçirdikten sonra aynı planı ayrı olarak uygulayın.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Kurulu başlatıcı bu komutlardan önceki bir sürüme aitse adayın `node` yürütülebilir dosyasını ve `packages/0/dist/cli/omnitron.js` dosyasını doğrudan çağırın. Hazırlık aşaması mühürlenmiş yönetim çalışma zamanını doğrular ve kurar, yüklü birim dosyasını ve mevcut sahip/uygulama kimliklerini kaydeder ve özel bir plan saklar. Servisleri durdurmaz. Kayıt, kurtarma amacıyla özgün gözetim yapılandırmasını ve birimini içerir; içeriğini yayımlamayın.

Hizmet veren arka uç, genel soket yolunu kimliği doğrulanmış özel denetim servisi üzerinden sağlar. Bu yapılandırmayı okumak için kurtarma sertifikası gerekmez. `backupHandoffProtocol: 1` ile plan, geçişin iptal edebileceği yerel sahipli yedekleme girişimlerini de tam olarak kaydeder. Hazırlık ve `--check` yalnızca bu işlemleri inceler. Geri yüklemeler, bilinmeyen sonuçlar ve yerel sahipliği doğrulanmamış işlemler engelleyici olarak kalır.

Apply aşaması, incelenmiş referansları olağan arka uç devrine iletir. Geçiş, hazırlık öncesinde ve eski guardian'ı emekliye ayırmadan önce dondurulmuş denetim noktasına karşı seçili arka uç yapıtını ve benimseme sözleşmesini yeniden doğrular. Zaten tamamlanmış bir girişim yeniden oynatılmadan gözlemlenir; yeni veya değişmiş bir etkin girişim ise yeni bir plan gerektirir. Onaylanan yedeklemeler boşaltıldıktan sonra arka uç katı denetim noktasını alır ve bir etkinleştirme niyeti kaydeder. Omnitron ancak bundan sonra guardian'ın yerel işletim sistemi işini durdurur, birimini ve özel yapılandırmasını değiştirir ve yeni guardian'ı başlatır. Mevcut arka uç sürümü yeni bir denetleyici dönemiyle geri yüklenir. Sahip ve uygulama süreçleri ayrı işlerinde kalır. Arka uç denetimi geri yüklenirken CLI ve Console istekleri duraklatılır.

Hazırlık yanıtı kaybolursa plan; plan kimliğini, çalışma zamanı özetini, PID'yi, seçim revizyonunu, denetleyici iznini ve yapılandırma özetlerini sabitleyen kalıcı bir SHA-256 `prepareBinding` ile `preparing` durumunda kalır (iptal edildiğinde temizlenir). Aynı plana devam etmek için özgün denetleyici biletinin ve eşleşen bağlamanın gözlemlenmesi gerekir; onaylanmamış bir hazırlığı asla tekrarlamaz veya eksik bir yanıttan başarı sonucu çıkarmaz.

Bir plan inceleme beklerken havuz bir çalışanı geri dönüştürebilir. Salt okunur denetim, emekliye ayırmadan önce değişmiş bir envanteri reddederse yeni bir plan hazırlayın ve yeni PID ile envanter kanıtlarını gözden geçirin. Eski makbuzu saklayın. Geçiş başladıktan sonraki bir değişiklik, özgün aşamanın ve denetim noktasının incelenmesini gerektirir.

Plan sürdürülebilirdir: bir koordinatör kesintisinden sonra aynı `apply` komutunu çalıştırın. Değişmiş birimleri, farklı bir sahibi, değişmiş uygulama envanterini veya çakışan bir etkinleştirmeyi reddeder. Tamamlanmış bir plan başka bir süreç başlatmadan özgün makbuzunu döndürür; güncel durum için `omnitron backend status` komutunu kullanın. Önceki bir guardian'a dönmek için, saklanan mühürlenmiş çalışma zamanı üzerinden yeni bir plan hazırlayın. Veritabanı geçişi yapılmaz ve arka uç adayı uyumluluk denetimleri geçerliliğini korur.

Guardian değişimi, kullanıcı launchd/systemd servislerini ve yüklü, bağımsız olarak durdurulabilen bir birime sahip root sahipli Linux sistem servislerini destekler. Sistem kapsamı için hazırlık aşaması kurulu birimi, yürütülebilir dosyasını, durdurma yayılımını, kancalarını ve drop-in yapılandırmalarını denetler. Apply aşaması bu özellikleri yeniden denetler ve birimin hesabını, ortam değişkenlerini ve çalışma dizinini korur. Çitli filo devrinden önceki kurulumlar için ayrı bir guardian planı hazırlayın ve gözden geçirin. Yürütme sahibinin çalışma zamanını güncellemek hâlâ bir uygulama bakım penceresi gerektirir.

Linux'ta, tüm guardian cgroup'u yalnızca kayıtlı guardian ve arka ucu içermeli, dolu alt süreçlere sahip olmamalıdır. Bir ret durumunda, göreceli grup ve beklenen/gözlemlenen PID'ler, donmuş veya belirsiz grup durumundan ayrı olarak raporlanır. Bir sağlık denetimi, kök grupta kısa süreliğine başka bir süreç başlatabilir. Hazırlık sırasında ve `applySupervisorTransition` içindeki boşaltma sonrası durdurma sınırı denetiminde Omnitron, her iki özgün süreç de mevcut olduğunda tam denetimler arasında 1,5 saniyeye kadar bekleyebilir (`revalidate` geri çağrısıyla `observeServiceFence`). Geçici alt süreç sonlandıktan sonra guardian birimini durdurmadan önce aynı süreç yaşam sürelerini doğrular ve sahip envanterini, önyükleme kaydını, geçiş planını, seçimi ve etkinleştirmeyi yeniden onaylar (hazırlığı, etkinleştirmeyi veya emekliye ayırmayı asla tekrarlamaz). Ret devam ederse raporlanan PID'leri inceleyin. Eksik bir süreç, dolu bir alt süreç veya belirsiz bir grup durumu denetimden geçemez. İnceleme ve uygulama aşamaları, birimi durdurmadan önceki denetim de dahil olmak üzere mevcut kapsamı derhal denetler.

Çekirdek, `cgroup.procs` dosyasını sırasız bir süreç kümesi olarak tanımlar ve okuma sırasında bir PID'yi tekrarlayabilir. Okuyucu, ek veya eksik süreçleri katı bir şekilde reddetmeyi sürdürürken sıralamayı ve yinelenen girdileri normalleştirir. Süreç yaşam süreleri, yürütülebilir dosya kimlikleri ve cgroup üyeliği bağımsız olarak iki kez denetlenir; normalleştirme bu denetimlerden feragat etmez. Bkz. [Linux cgroup v2 arayüzü](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Kurtarma denetim noktası izleyicisi, meşgul bir anlık görüntüyü 250 ms sonra bir kez yeniden dener. Bu, paylaşılan beş saniyelik bir periyodun aynı fazında kısa bir metrik boşaltmasını tekrar tekrar örneklemekten kaçınır. Meşgul bir sahip asla onaylanmaz: denetleyici nesli, sürmekte olan işlemler ve sahiplik revizyonu hâlâ uyuşmalıdır. Sürekli meşgul olan durum `pending` olarak kalır ve izleyiciyi durdurmak zamanlanmış yeniden denemeyi iptal eder.

## Sahip kapatma sınırları {#owner-shutdown-boundaries}

Sahip güncellemesi, arka uç devrinden ayrı bir bakım işlemidir. Yerel servisi kaldırmadan veya değiştirmeden önce uygulamaları özel sahip denetim servisi üzerinden boşaltın, PID'lerinin sonlandığını doğrulayın, zarif sahip kapatması isteyin ve kalıcı temiz makbuzunu bekleyin. Zaman aşımı başarısız bir geçiştir; ikinci bir sahip başlatmayın veya bir sonraki ana makineye geçmeyin.

Yeni systemd sahip birimleri, cgroup'larını ve `Restart=no` ayarını korurken `SendSIGKILL=no` kullanır. Bir durdurma zaman aşımı, çözümlenmemiş süreçleri açık kurtarma için bırakır; zorla sonlandırmaya yetki vermez. Mevcut kurulu birimler, gözden geçirilmiş bir birim güncellemesine kadar eski ayarlarını korur. launchd, sonlu işletim sistemi zaman aşımını korur: sonsuz bir sistem kapatma zaman aşımı ayarlamak yerine, işini kaldırmadan önce özel zarif kapatmayı tamamlayın.

Sahip, kapatma aşamalarını (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`) günlüğe kaydeder. Uygulama durdurma hataları, son süreç yöneticisi sonlandırma girişimini atlamaz. Başarısız olan herhangi bir uygulama durdurma, yönetici boşaltma, sonlandırma veya kalıcılaştırma adımı temiz bir makbuz oluşturulmasını engeller; yinelenen kapatma çağrıları bu başarısız sonucu korur. Yerel PID yaşam süreleri ve boş süreç grupları yine de bağımsız olarak doğrulanmalıdır. Genel uygulama `stopAll` çağrısı yöneticiyi kullanılabilir durumda bırakır; sonlandırıcı kapatmasını yalnızca sahip/yaşam döngüsü gerçekleştirir. Temiz olmayan bir makbuzu ve yerel günlüğü saklayın. Kurtarma; kayıtlı sahip yaşam süresi, durdurulmuş uygulama envanteri ve boş işletim sistemi süreç grupları hakkında kanıt gerektirir; yalnızca bir makbuzu değiştirmek asla kanıt değildir. Açık bir mutabakat kaydederken bu kanıtları ve özgün makbuzu saklayın.

Açık çökme mutabakatı, macOS'ta launchd'yi ve Linux'ta systemd sistem servislerini destekler. CLI, ayrı olarak onaylanmış bir boşaltmadan önce yerel gözlemi mühürler, ardından tek kullanımlık bir onay vermeden önce bunu yeniden doğrular. Hazırlık aşaması, kayıtlı tüm önceki sahip kimliklerinin sonlandığının kanıtlanmasını ve canlı bir sahip soketinin bulunmamasını gerektirir. Hayatta kalan bir arka uç/guardian ve soketi mühürlenmiş envanterde kalır; incelenebilir bir plan hazırlanmasını engellemezler. Onaydan önce, kayıtlı tüm uygulama süreçleri ve soketleriyle birlikte durdurulmaları gerekir. Hazırlık aşaması asla bir boşaltmaya yetki vermez veya yeni bir sahip başlatmaz. Yedek sahip, aynı kanıtları devralınan tanımlayıcı çekirdek kilidi (`lockf` macOS'ta, `flock` Linux'ta) altında denetler. Yardımcı sürecin çıkışı kilidin Node tarafından tutulmasını sağlar; süreç ölümü, bayat kilit dosyası silinmesine gerek kalmadan kilidi serbest bırakır. Özgün temiz olmayan makbuz bozulmadan kalır ve kalıcı bir tüketim kaydı, kesintiye uğramış onay yayımları arasında yeniden oynatmayı önler.

macOS kanıtları; launchd etki alanını ve önyükleme oturumu UUID'sini, PID doğum kimliklerini, gözlemlenen alt süreçleri, tutulan süreç gruplarını ve yürütme dizini Unix soketlerini bağlar. Node dışı çalışanları da içerir. Ana makine ve süreç yaşam süresi çitleri kararlı `kern.bootsessionuuid` değerini paylaşır; eski `kern.boottime` metninin değişmesi asla bir yeniden başlatma kanıtı değildir. Kirli bir eski makbuz korunur ve mevcut UUID'ye yalnızca açık mühürlü mutabakat ile bağlanabilir. Temiz eski kapatma makbuzları olağan başlatma için geçerliliğini korur; günlük birleştirme karşılaştırılamayan canlı eski yazıcıları tutar. Süreç doğumları; günlük kurtarma, yerel sahip kanıtları ve dağıtım koordinasyonu için tek bir paylaşılan kimlik sözleşmesi aracılığıyla UTC cinsinden toplanır. Eski bir yerel saat kimliği, PID'si canlı olduğu sürece belirsiz kalır; gözlemci saat dilimini değiştirmek süreç ölümünü kanıtlayamaz veya bir güncelleme çitini serbest bırakamaz. Yeni macOS kurtarma planları protokol 2 kullanır; bu nedenle önceki kurtarma araçları UTC kimliğini yanlış yorumlamak yerine bu planları reddeder. Böyle bir plan için güncel kurtarma aracını ve sahibini kullanın; eski bir sahip ise ayrı olarak gözden geçirilmiş uyumlu bir kurtarma prosedürü gerektirir. Dağıtım günlükleri, geri alma sırasında eski arka uçların ihtiyatlı bir şekilde canlı bir yazıcıyı tutabilmesi için kanonik yaşam süresinin yanında boş bir eski doğum alanı tutar. Linux cgroup'larının aksine, süreç grupları gözlemden önce ayrılmış ve üst süreci değişmiş kayıt dışı bir süreci ortaya çıkaramaz. Kayıtlı tüm grubu sağlayın ve boşaltmayı bağımsız olarak denetleyin; eksik yerel gözlemler kurtarmayı reddeder. Kurtarma işlemi süreçlere asla sinyal göndermez veya tanıtıcılarını devralmaz. Bkz. [CLI kurtarma prosedürü](./cli.md#recover-after-an-execution-owner-crash).

## Sahip günlük yönlendirmesini değiştirme {#changing-owner-log-routing}

Güncel Omnitron tarafından oluşturulan bir launchd birimi, stderr ile birlikte yapılandırılmış stdout'u da saklar; systemd ise yerel günlüğü kullanır. Yollar ve saklama sınırları için [sahip ve gözetmen günlükleri](./observability.md#owner-and-supervisor-journals) bölümüne bakın. Daha önce oluşturulmuş launchd birimleri hâlâ `StandardOutPath=/dev/null` içerebilir.

Yalnızca günlüklemeye yönelik bir düzeltme için aynı sahip çalışma zamanını, Node yürütülebilir dosyasını, argümanları, ortam değişkenlerini ve yeniden başlatma ilkesini koruyun. Kurulu birimi yedekleyin ve yalnızca stdout hedefini değiştirin. İşi kaldırmadan önce geri almayı hazırlayın: diskteki bir plist dosyasını tek başına değiştirmek, canlı sahibin stdout çıktısını onarmaz. Arka ucu ve sahibi zarifçe durdurun, temiz sahip kapatma makbuzunu doğrulayın, düzeltilmiş işi yeniden yükleyin, ardından arka ucu ve aynı uygulama envanterini geri yükleyin. Yeni JSON kayıtlarının ve stderr çıktısının hedefe ulaştığını doğrulayın. Başlatma veya uygulama sağlığı başarısız olursa aday işleri zarifçe durdurun ve aynı sabitlenmiş çalışma zamanıyla kaydedilmiş birimi yeniden yükleyin. Veritabanlarını ve deney verilerini koruyun; yeni yazma işlemlerinin üzerine eski bir veritabanı anlık görüntüsünü geri yüklemeyin. Belirsiz bir sahip kapatması, otomatik olarak ikinci bir sahip başlatmayı değil, mutabakat gerektirir.

## Uzun ömürlü RPC istemcileri {#long-lived-rpc-clients}

Arka uç, kopan bir özel soketin ardından yerleşik yürütme sahibine de yeniden bağlanır. Her bağlantı, tutulan olay imleçlerini, onayları veya mutasyonları göndermeden önce soket sahipliğini ve izinlerini yeniden denetler, ardından sahip kimliğini doğrular. Farklı bir sahip hiçbir zaman otomatik olarak devralınmaz. Gözlem yoklaması, dört saniyelik bir istek son teslim süresine sahip kendi aktarımını kullanır; yavaş bir izleme isteği terk edilmiş yoklamaları biriktiremez veya uzun süren bir uygulama işlemini kesintiye uğratamaz. Bir onay hatası, bir gözlem hatasından ayrı bir tanılama kaydı oluşturur. İlgili işlem başarılı olduktan sonra her ikisi de çözülür.

Eşzamanlı gözlem istekleri aynı bekleyen işlemi paylaşır. Yeniden oynatmanın etkinleştirilmesi, halihazırda periyodik bir yoklama çalışıyor diye erken dönmek yerine kalıcılık ve onay dahil olmak üzere bu işlemi bekler. Başarısız bir yazma veya onay yine de sahip günlüğünde kayıt bırakır ve teslimat tanılamasını yükseltir; tek başına bir gözlemin tamamlanması kalıcı teslimatın kanıtı değildir.

`createDaemonClient()` tarafından döndürülen istemciler ve filo TCP istemcisi, arka uç bağlantısı kesildikten sonraki ilk çağrıda yeniden bağlanır. `client.service(name)` ile elde edilen servis tutamaçları kullanılabilir kalır: her çağrı servisi geçerli bağlantıya göre çözümler. Keşif, serileştirme, uzak özellikler ve akış aktarımı hâlâ Netron sorumluluğundadır.

Yinelenen veya eşzamanlı `Netron.connect(address)` çağrıları o örnek üzerinde tek bir kalıcı eş paylaşır. Açık bir değiştirme, geçersizleşmiş zamanlanmış yeniden bağlantıyı iptal eder. Ayrı yetkililer veya bağımsız sahipliğe sahip bağlantılar, benzersiz kimliklere sahip ayrı Netron örnekleri gerektirir.

İkili aktarım el sıkışmalarının sınırlı bir ömrü vardır. Bağlantı kesilmesi tamamlanmamış bir bağlantıyı anında reddeder; Netron'u durdurmak bekleyen el sıkışmalarını ve yeniden bağlanma zamanlayıcılarını iptal eder. Önceki bir bağlantıdan gelen geç bir bağlantı kesintisi, aynı kimliğe sahip yeni bir eşi kaldıramaz.

Bağlantı koptuğunda halihazırda gönderilmiş olan bir çağrı, `pendingPacketId` değerini içerecek şekilde `TransportLostError` ile anında reddedilir. Bu bir istek zaman aşımı değil, bilinmeyen bir sonuçtur. **Hiçbir zaman otomatik olarak yeniden oynatılmaz:** eksik bir yanıt, bir mutasyonun işlenmediğini kanıtlamaz. Yeniden gönderip göndermemeye karar vermeden önce işlem kimliğini veya geçerli durumu inceleyin. Eski bağlantıya ait canlı akışlar ve referanslar tüketicileri tarafından yeniden açılmalıdır.

Düzenli bir devir sırasında, kabul edilmiş işler boşaltılırken yeni istekler ve görevler açık bir `SHUTTING_DOWN` reddi alır. Zorunlu bir bağlantı kesilmesi yine de bir yanıtın ulaşılamaz kalmasına yol açabilir. Kalıcı günlük ve metrik teslimatı ayrı bir protokoldür: günlükler/giden kutuları bir veritabanı işlemesi onaylanana kadar özgün kimlikleri korur; böylece kaybolan onaylar güvenle yeniden oynatılabilir. Bkz. [yakalama, kalıcılık ve yeniden oynatma](./observability.md#capture-persistence-and-replay). Genel RPC çağrıları, canlı akışlar ve rastgele olay işleyicileri, bir aktarım yeniden bağlantısından kalıcı teslimat özelliği kazanmaz.

Arka uç değiştirmeye güvenmeden önce uzun ömürlü tüketicileri bu istemciye güncelleyin. Arka ucu güncellemek başka bir süreçte zaten yüklenmiş olan istemci kodunu değiştiremez; ham bir servis vekili tutan eski tüketicilerin güncellenmiş bağımlılıkla ayrı bir kontrollü yeniden başlatmaya ihtiyacı vardır. Özellikle kayıtlı çalışma zamanı bütünlük denetimlerine sahip uygulamalar için bu bağımlılığı arka uçtan bağımsız olarak sabitleyin.

## Kısa ömürlü soket yoklamaları {#short-lived-socket-probes}

Titan PM, kaldırmayı değerlendirmeden önce eski Unix soket dosyalarını denetler. Canlı bir bağlantı ilk sunucu karşılamasına, EOF'a veya 250 ms'lik sınırlı son teslim süresine kadar açık kalır; yalnızca eski ve sahipsiz bir yolda alınan açık bir `ECONNREFUSED` hatası kaldırmaya izin verir. Bu, arka uç başlangıcı sırasında korunan bir uygulama karşılamasını göndermeden hemen önce bağlantının kapatılmasını önler.

Netron ayrıca bağlantı kapandığında gönderilmemiş bir karşılamayı iptal eder ve yazma sonucunu gözlemler. El sıkışma öncesi beklenen bir kapanma bir hata ayıklama olayıdır; açık bir bağlantıdaki yazma hatası ise `connectionId`, aktarım ve `phase: handshake` bilgilerini içeren bir hatadır. Tüm aktarım yazma hatalarını bastırmayın: başarısız bir uygulama RPC'si kendi teslimat değerlendirmesini gerektirir.

## Kesintiye uğramış işlem {#interrupted-operation}

Harekete geçmeden önce özgün komutun hatasını ve özel yürütme dizinini denetleyin. Kontrol noktası içeriklerini hiçbir zaman yazdırmayın veya yayımlamayın: çözümlenmiş yapılandırma ve ortam değişkenlerini içerirler.

| Durum | Eylem |
| --- | --- |
| Genel RPC kapalıyken salt okunur durum gerekiyor | `omnitron --json backend recover /absolute/private/handoff-ID.json --check`, durumu değiştirmeden aşamayı, `previousAdoptionChecked` ve `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` veya `unconfirmed`) değerlerini raporlar |
| Hazırlandı, özgün arka uç henüz emekli olmadı | `omnitron backend abort /absolute/private/handoff-ID.json` onu sürdürür |
| Arka uç emekli oldu veya aday başarısız oldu; canlı arka uç yok | `omnitron backend recover /absolute/private/handoff-ID.json` önceki yapıtı yeni bir dönem ile geri yükler |
| Ardıl hazır, ancak seçim yayımlama kesintiye uğradı | `backend recover` yapıtını, sahibini, dönemini ve envanterini doğrular, ardından bu mevcut süreci onaylar |
| Geri yüklenen kaynak `ready` yayımlayıp çıktıktan sonra yönetilen macOS kullanıcısında `prepared` bekletmesi | Onaylanmamış bekletmeyi arşivlemek ve aynı sürümle devam etmeye yetki vermek için önce `omnitron --json backend recover --certified-source --check`, ardından `--review <sha256>` |
| Arka uç işaretçisi ilgisiz bir canlı sürece veya özgün etkin arka uca ait | Kurtarma devralmayı reddeder; inceleyin veya henüz emekli olmamış bir hazırlığı iptal edin |
| Sahip öldü, envanter değişti veya kontrol noktası eskidi | Otomatik kurtarma reddedilir; bakım planlamadan önce gerçek uygulama durumunu uzlaştırın |
| Günlük işlemesi belirsiz | Kurtarma, başka bir dönem hazırlamadan önce kalıcı izni okur |

Kurtarma kontrol noktaları proje durumunun sürekli güncellenen bir yedeğini değil, belirli bir değiştirmeyi tanımlar. İlgisiz yapılandırma veya uygulama değişikliklerinden sonra yeniden oynatılmamalıdırlar.

Önceki arka ucun, sahip `prepared` durumunda kalırken çıkış yaptığı yönetilen macOS kullanıcı kurulumlarında, hazırlanmış kaynak kurtarma işlemi `preparedSourceRecoveryProtocol: 1` bildiren bir yedek koruyucu gerektirir. Koruyucu değişimi, `bootout` ile `bootstrap` arasında hem çıkış yapmış PID'yi hem de kaldırılmış launchd denetimini doğrular ve kesintiye uğramış bir adımı sürdürmenin hiçbir zaman yinelenen `bootout` veya `bootstrap` çağrıları üretmemesi için `bootstrap` öncesinde `started` kaydını yazar. Kalıcı bir bekletme altında koruyucu, kaybolan bir onayı yeniden denemek yerine yalnızca tam olarak özgün işlenmemiş bileti iptal eder ve kalıcı `controllerId` değeriyle bir adet yedek bilet ister.

Bir `preparedSource` devrinde kurtarılan altyapıyı doğrularken, zaman aşımına uğramış donuk bir Docker sağlık yoklaması (`exitCode: -1`), yalnızca birebir aynı kapsayıcı kimliği, `startedAt`, çalışıyor/sağlıklı durumu ve kesin olarak ilerleyen zaman damgaları için daha sonraki başarılı bir yoklama (`exitCode: 0`) tarafından geçersiz kılınabilir. `omnitron backend
installation --recovery` ortam denetimlerini yazıcı denetimlerinden ayırır ve kesin `stateMismatch` kategorilerini (`readiness`, `probe-identity`, `probe-time`, `state` veya `missing`) raporlar. `--certified-source` devamı sırasında, işçi havuzu döndürmesine yalnızca uygulama üyeliği, nesiller, izlemeler ve işçi sayıları eşleştiğinde ve yerel altyapı devralması yeniden doğrulandığında izin verilir.

## Tanılama ve erişim {#diagnostics-and-access}

`omnitron status --json` çıktısı `execution` alanını içerir; `omnitron backend status --json` ise sahip PID/kimliğini, denetleyici dönemini, aşamayı, gözlem yaşını ve engelleyicileri raporlar. Eksik bir sahip bağlantısı uygulama durumunu bilinmez hale getirir. Arka uç, bir denetim kanalı hatasından uygulamaların durduğu çıkarımını yapmaz. `execution.connection`; `connected`, `unavailable` veya `owner-changed` değerini, son başarılı gözlem zaman damgasını ve somut bir hatayı raporlar. Beş saniyeden eski bir gözlem, başarısız bir istek dönmeden önce bile kullanılamaz sayılır. Uygulama envanteri okunamazsa `omnitron backend status` bağımsız denetim-durumu uç noktasını kullanır. Console Ayarlar → Genel aynı bağlantı bilgisini ve bağımsız denetim koruyucu PID'sini gösterir; durum çubuğu tutulan uygulama sayılarını bayat olarak etiketler ve arka uç erişilebilirliğini bağımsız olarak denetler.

Hem sahip hem de arka uç `df0cf685` içerdiğinde, rutin durum yoklamaları ve devir denetimleri süreç kimliklerini, sağlık durumunu ve olay imleçlerini değiş tokuş eder. Bir uygulamanın son çıktısına yönelik bir istek, kuyruğunu isteğe bağlı olarak okur. Kademeli bir yükseltme sırasında eski bir eş tam envanteri kullanmaya devam eder. Sıradan `omnitron logs` komutu, tutulan geçmiş dahil olmak üzere yakalanan kayıtları okumaya devam eder.

Sahibin sınırlı canlı gözlem arabelleği 10.000 olay tutar. Bu, kalıcı günlük arşivi değildir. Güncellenmiş sahip/arka uç çiftleri tam uygulama kayıtlarını özel bir SQLite günlüğünde yakalar, ardından tam kimlikleri ve içeriği yalnızca veritabanı işlemesi ve dosya projeksiyonundan sonra onaylar. `capture: legacy-owner`, canlı günlük iletileri 4.096 karakterle kesilebilen eski geçici yolu tanımlar; yalnızca arka ucu güncelleyen bir işlem bunu onaramaz. Onaylanmamış canlı gözlemler değiştirmeden sonra yeniden oynatılabilir ve arabellek taşması görünür bir tanılama kaydı olarak kalır. Kalıcı teslimatı canlı arabellekten bağımsız olarak değerlendirmek için [alım durumu](./observability.md#interpreting-diagnostics) ve çoğaltma makbuzlarını kullanın.

İnsan izleyici, operatör ve yönetici rollerinin yanı sıra açık ağ gözlemcisi kimliği de arka uç durumunu okuyabilir. Yapıt etkinleştirme yerel yönetici Unix soketini gerektirir. HTTP yöneticileri bu özel denetim adresini edinemez. Netron, çağıranın kimliği için yöntem politikasını zorunlu kılar. Yerel CLI, Unix soketinde işletim sistemi tarafından yetkilendirilmiş yönetici kimliğini kullanır. Console, HTTP ve WebSocket üzerinde oturum açmış hesabı kullanır. Yürütülebilir yapıt yolları yalnızca yerel yönetim arayüzü üzerinden kabul edilir.

Yerel uygulama topolojisi sahibin içinde kalır. Genel arka uç aktarımları bir güncelleme boyunca yeniden bağlanır. Arka plan programının önceki Netron aktarımında dışa açılan uygulama servislerinin doğrudan dış tüketicileri sahibe otomatik olarak yönlendirilmez; yerleşik yürütmeyi etkinleştirmeden önce bu entegrasyonları doğrulayın.

`OMNITRON_HOME=/absolute/instance`, testler veya ayrı yapılandırılmış bir örnek için yalıtılmış bir arka plan programı durum dizini seçer. Console kapsayıcıları örneğe özgü bir ada ve sahiplik etiketine sahiptir; varsayılan örnek `omnitron-nginx` adını korur. Eski bir kapsayıcının değiştirilebilmesi veya durdurulabilmesi için yapılandırma bağlaması aracılığıyla sahipliğini kanıtlaması gerekir. Console etkinleştirilmemiş bir örneğin kapatılması hiçbir zaman bir Console kapsayıcısını kaldırmaz. Uygulama yolları ve yığın altyapısı yeniden eşlenmez; ayrı dinleyiciler ve altyapı yapılandırması hâlâ gereklidir. Bir arka plan programını yalıtmak için kabuğun `HOME` değişkenini değiştirmeyin.

## Yönetilen arka uç filosunu yükseltme {#upgrade-a-fleet-of-managed-backends}

Bağımsız bir denetleyici (controller), bir Omnitron arka ucunu bağımsız systemd denetimine sahip en fazla 128 kayıtlı uzak Linux sunucusuna dağıtabilir ve etkinleştirebilir. Tüm hedeflerin sabitlenmiş (pinned) bir SSH ana bilgisayar anahtarına, sağlıklı bir yürütme sahibine (execution owner) ve `kernelHandoff@1` duyuran bir guardian'a sahip olması gerekir. Denetleyici sunucuları istenen sırada günceller ve etkinleştirme için bir sonraki sunucuyla iletişime geçmeden önce her devri (handoff) doğrular. Uygulama süreçleri mevcut sahiplerinde kalır.

Filo planlaması, her düğümde adayın olağan `backend upgrade --check` komutunu çalıştırır. Bu nedenle CLI, Console ve yerel bir yükseltme aynı sahip sözleşmelerini, onaylanmış veritabanı kapsamını ve geçiş (migration) uyumluluk kurallarını kullanır. Bağımsız bir worker kendi SQLite kayıt defterini denetler; bir denetleyici veya kayıtlı worker ise PostgreSQL kayıt defterini de denetler. Uyumlu sağlama toplamı (checksum) üst verileri, bunu doğrulayabilen bir guardian gerektirir. Gerçek şema değişiklikleri hâlâ ayrı veritabanı geçişini gerektirir; filo geçişleri uygulamaz veya bir guardian reddini aşmaz. Denetleyici (supervisor), gözden geçirilen planı uygularken aday ve canlı kimlikleri yeniden doğrular.

Daha eski bir guardian için, bakım penceresinden önce yerel (native) Linux üzerinde geçişini nitelendirin. Depo test düzeneğini (fixture) yalıtılmış bir yerel ana bilgisayarda çalıştırın veya hizmet veren (serving) ve aday (candidate) tam commit'ler ile tam hedef Node sürümünü kullanarak **Yönetilen arka uç devrini nitelendirme** iş akışını kullanın. Doğrulanmış yerel kaynaklardan nitelendirme yapmak için GitHub ve npm yayını gerekli değildir. Sonuç, test edilen kesin yapıtları (artifacts) ve çalışma zamanı rollerini tanımlamalıdır; yalnızca kapsayıcı (container) tabanlı bir test, yerel servis denetimini nitelendirmez. Test bir uygulama başlatır, guardian'ı değiştirir, sahip kimliğini doğrular ve uygulama istekleri ile günlüklerini (logs) denetlerken bir arka uç güncellemesi ve geri alması (rollback) uygular.
Tam yerel senaryo önce guardian'ı yükseltir; ardından bu guardian altında arka uç değişimini ve geri almasını, çökme kurtarmasını (crash recovery) ve kesintiye uğramış bir koordinatörle guardian geri almasını doğrular. Ayrı `--backend-only` senaryosu ise kasıtlı olarak özgün guardian'ı korur ve yalnızca bu daha dar kapsamlı işlemi nitelendirir.

Aynı yerel test düzeneği, `--owner-roundtrip` ile bir yürütme sahibi (execution owner) değişimini de nitelendirir. Gözden geçirilen ayak izinin (footprint) tam olarak kendi özel sayaç uygulamasını içerdiğini ve sahip olunan hiçbir kapsayıcı bulunmadığını doğrular; ardından olağan özet (digest) bağlı yığın durdurmasını kullanır. Aynı işlem korunan eski arka uç ve aday ile de çalışır; bu düzenek ayrı altyapı koruma uzantısını nitelendirmez. Eski sahibin temiz bir şekilde kapandığını onaylar, genel CLI üzerinden adayı seçer ve benzersiz test işletim sistemi servislerini yeniden başlatır. Yığın, açık bir başlatma komutu verilene kadar durdurulmuş kalmalıdır. Düzenek geri alma (rollback) için de bu sırayı tekrarlar, mevcut geçiş günlüğünü (migration journal) birebir karşılaştırır ve kaydedilen her test sürecinin sonlandığını denetler. Üretici günlüğü, her iki sahip değişikliği boyunca kalıcı SQLite günlük satırlarıyla karşılaştırılır: zaman damgaları ve çok satırlı metinler kayıp veya yinelenme olmadan birebir eşleşmelidir. Her özel Linux owner/guardian servisi, alt süreçleri dahil 2 GiB bellek, bir CPU ve 128 görev ile sınırlandırılmıştır.
Bu senaryo gerçek bir kurulumda uygulamanın duraklatılmasını gerektirir; başarılı bir arka uç devri, sahip değişimini nitelendirmez.

Yürütme sahibi, guardian ve hizmet veren arka uç üç farklı çalışma zamanı kullanabilir. Her rolü bağımsız olarak gözlemleyin ve kesin birleşimi `--initial-guardian` ve `--initial-backend` ile nitelendirin; ikisi de belirtilmediğinde varsayılan olarak sahip yapıtını (owner artifact) kullanır. Geri alma her özgün rolü geri yükler. Örneğin, depo kök dizininden:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Bir geliştirme yığınını ve sabitlenmiş (pinned) bir uygulama sürümünü aynı sahip değişimi üzerinden test etmek için komuta `--application-sdk <installed-package>` ve `--application-sdk-commit <full-sha>` bayraklarını ekleyin. SHA değerini gözden geçirilmiş uygulama sürümünden alın. Düzenek, servisleri oluşturmadan önce kurulu paket adını, temiz derleme damgasını ve commit'i doğrular. Sonuç, yürütme sahibinin commit ve yapıt karmasının (hash) yanında uygulama çerçevesi commit'ini de kaydeder. Bu, denetleyiciden bağımsız olarak yayınlanan bir uygulama SDK'sını destekler.

Ana bilgisayar ve tam Node sürümü için derlenmiş mühürlü tek kullanımlık yapıtlar kullanın. Test düzeneği özel uygulama verileri ve benzersiz launchd/systemd işleri kullanır. Linux, yalıtılmış sistem servislerini oluşturmak için izin gerektirir. Yerel GitHub nitelendirmesi, seçilen önceki ve aday sürümlerle sahip değişimini ve geri almasını içerir; ayrı sürümlendirilmiş hizmet veren bir sahibin yine de etkinleştirme öncesinde kesin rol birleşiminin denetlenmesi gerekir.

Bir MASTER denetleyiciye ihtiyaç duyan bir proje için aynı düzeneği `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json` ile kullanın. Bu, `--owner-roundtrip` ve `--backend-only` seçeneklerinden ayrı bir moddur. JSON dosyası kullanıcıya ait, normal bir dosya ve 0600 izinli olmalı; ayrıca açık `port` ve `httpPort` değerleri içermelidir. Ayrı bir loopback PostgreSQL veritabanı hazırlayın ve URL'sini `OMNITRON_DATABASE_URL` olarak aktarın. Senaryo `managedMasterScenario(context)` işlevini dışa aktarır, genel servisler için `context.createClient()` kullanır, alt PID'lerini `context.track(...)` ile kaydeder ve yalnızca doğrulamaları (assertions) geçtikten sonra `{ success: true }` döndürür. Ortak düzenek, yerel owner/guardian yaşam döngüsünün ve temizliğinin sahibidir; senaryo başka bir anonim arka plan süreci (daemon) başlatmamalı veya geçişleri yinelememelidir. Harici veritabanı/depo düzenekleri çağıranın sorumluluğunda kalır. Açık bir Unix `DOCKER_HOST` değeri, çakışan Docker context/TLS seçicileri temizlenmiş şekilde yerel çalışma zamanına iletilir.

Test düzeneği işletim sistemi birim (unit) dosyaları münhasıran oluşturulur ve kimlik, içerik ile izinlere göre izlenir. Denetlenmiş bir guardian planı yalnızca kendi kesin değişimine izin verir; temizleme işlemi sonradan değiştirilmiş bir dosyayı reddeder. Bu, kurulum veya geçiş kesintiye uğradığında bile ilgisiz servisleri korur. Bunlar yalıtılmış nitelendirme araçlarıdır, alternatif bir üretim etkinleştirme yolu değildir.

Başarısız bir erişilebilirlik yoklaması (availability probe); geçiş aşamasını, ayrı HTTP ve owner-RPC sonuçları ile sürelerini, döndürülen süreç kimliklerini ve gözlemcinin olay döngüsü (event-loop) gecikmesini kaydeder. Çalıştırma çıktısındaki `availability-probe-failed` kaydını ve korunan düzenek dizinindeki `probe-failures.jsonl` dosyasını inceleyin. Uygulama ayrıca düzeneğin beklenen günlük (expected-log) kanıtlarının yavaş yazımlarını da raporlar. `availability-final` ve korunan `availability-summary.json`, daha sonraki bir aşama başarısız olsa bile yoklama sayılarını saklar. Kesintiye uğramış koordinatör stdout, stderr ve son hatasını `coordinator-result.json` içinde saklar; 180 saniyelik kontrol noktası bütçesi tam yapıt doğrulamasını da kapsar. Bir alt süreç hatası, hazırlık (readiness) denemesi olarak yeniden denenmek yerine derhal raporlanır. HTTP ve RPC yoklama zaman aşımları değişmeden kalır. Yaşam döngüsü geçişleri başarılı olsa bile bir erişilebilirlik hatası yine de nitelendirmeyi reddeder; tam günlük koruma ayrı bir denetimdir.
Tek seferlik kurulum için [guardian geçiş prosedürünü](#updating-the-guardian) kullanın. Filo devri yalnızca guardian protokolü destekledikten sonra başlar. İlk yönetim çalışma zamanı, daha eski bir guardian'dan desteklenmeyen bir filo devri gerçekleştirmesini istemek yerine ayrı olarak nitelendirilmiş bir yerel yol üzerinden kurulmalıdır.

### Toplu paketi denetleyiciye yayımlayın {#publish-the-batch-to-the-controller}

Filodaki her farklı Linux mimarisi ve tam Node sürümü için aynı temiz Git commit'ini derleyin ve nitelendirin. Mühürlü dizinleri denetleyicinin daemon hesabı altında içe aktarın. Bir sürüm hattı bu adımı her varyant için bir kez gerçekleştirebilir. Birden fazla sunucu tek bir derlemeyi yeniden kullanabilir.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Özel katalog; kaynak commit'ini, hedef platformu ve Node sürümünü, çalışma zamanı SHA-256 değerini, sıkıştırılmış arşiv SHA-256 değerini ve bayt sayısını kaydeder. Aynı derlemenin tekrarlanan içe aktarımı güvenlidir. Aynı commit ve hedef için farklı bir çalışma zamanı, derleme tutarsızlığının çözülmesini gerektirir. Yayımlayıcı, içerdiği Node ikili dosyasını çalıştırmadan yabancı mimarileri kabul edebilir. Dosya sistemi yollarını yalnızca yerel yayımlayıcı sağlayabilir.

Alıcı düğüm, arşiv girdilerini çıkarmadan önce doğrular ve mühürlü çalışma zamanı karmasını doğrulamadan önce doğrulanan her normal dosyanın izinlerini geri yükler. Servis `umask 077` kullansa bile çalıştırılabilirlik bitleri aynı kalır; alıcı süreç genelindeki maskeyi değiştirmez. Özel kip bitleri, grup/diğer kullanıcılar tarafından yazılabilir girdiler, doğrulanan arşiv yapısı dışındaki bağlantılar ve sahiplik değişiklikleri reddedilir. Dağıtım ne seçili çalışma zamanını değiştirir ne de bir arka uç başlatır.

### Dağıtın, inceleyin ve etkinleştirin {#distribute-review-and-activate}

Önce kanarya ardından üretim ortamı için gerçek 40 karakterlik commit değerini ve kayıtlı düğüm adlarını yerleştirin. Düğüm argümanı verilmediğinde denetleyici tüm kayıtlı uzak düğümleri ad sırasına göre seçer. Yerel denetleyicinin kendi devir prosedürü vardır.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Zamanlanmış bir bakım penceresindeki nitelendirilmiş bir toplu paket için dağıtım, nitelendirme ve etkinleştirme tek bir komuttan istenebilir.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

`--stage` ile denetleyici, hizmet veren her çalışma zamanını tam bir katalog varyantıyla eşleştirir, kayıtlı SSH bağlantısı üzerinden aktarır ve alıcı kurulumdan bunu doğrulayıp saklamasını ister. Hazırlama (staging) etkin seçimi korur. `omnitron backend install <runtime>` aracılığıyla halihazırda kurulmuş derlemeleri incelemek için `--stage` seçeneğini atlayın. Engellenmiş tek bir hedef, tüm planın etkinleştirilmesini engeller. Başarılı bir plan; tam geri alma yapıtını, adayı, geçerli seçim revizyonunu (`preflightSelectionRevision`, `fleet rollout status` tarafından yazdırılır ve Console'daki **Sahip ve geri alma ayrıntıları** bölümünde gösterilir), arka uç PID değerini, sahibini ve uygulama envanterini kaydeder. Ayrıca geçerli yapılandırma özetini ve tam yedekleme işlemi kimliklerini ve revizyonlarını da bağlar. CLI ve Console, uygulama öncesinde bu iptal izinlerini gösterir; tamamlanan yedekleme arşivleri saklanır. Henüz denenmemiş bir schema-5 Linux sistem geçişi doğrudan kurulumla bağımsız olarak tamamlandıysa, bunu `fleet rollout system-transition observe-external <inboxId> --review <sha256>` ile mutabık kılın ve eskimiş bir `pending: 'prepare'` günlük kaydını `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>` ile sonlandırın.

Console'da **Düğümler → Yönetilen arka uç güncellemeleri → Güncelleme planla** bölümünü açın. Bir katalog commit'i seçin ve sunucuları kanarya sırasıyla seçin ya da açıkça **Tüm kayıtlı uzak düğümler** seçeneğini tercih edin. Boş bir seçim tüm filoyu yetkilendirmez. Dağıtım gerekiyorsa **Denetleyici kataloğundan hazırla** seçeneğini etkinleştirin. Sunucu bazındaki sonuçları inceleyin ve **İncelenen planı uygula** düğmesini seçin. Düğümler URL'sindeki `?rollout=<plan-id>` ve `fleet rollout status
<plan-id>` aynı kalıcı işleme işaret eder. CLI ve Console genel toplu işlem durumunu ve her hedefin sonucunu gösterir. Hazırlık engellendiyse, etkilenen hedefi Console'da veya `omnitron --json fleet rollout status <plan-id>` çıktısındaki `data.targets[].reason` alanında inceleyin. Neden alanı başarısız olan denetimi açıklar. Örneğin, koruyucu devam eden bir işlem bildiriyorsa, yeni bir plan hazırlamadan önce o işlemi inceleyin. Özgün alındı belgesi kendi kimliği altında erişilebilir kalır.

Gelişmiş çalışma alanı kaynak paketi paneli ayrı bir eski işlemi raporlar. Her başarılı devirden sonra denetleyici uygulama hazırlığını ve sahip kimliğini denetler ve bir sonraki sunucuya geçer. Kabul prosedürünüz ayrıca bir çoğaltma filigranının ilerlemesini, herkese açık bir işlemin başarılı olmasını veya bir operatörün sonucu incelemesini gerektiriyorsa, kanarya için tek bir plan kullanın. Kalan sunucular için ikinci bir plan göndermeden önce bu denetimi tamamlayın. Yönetici oturumları bir dağıtımı hazırlayabilir, başlatabilir ve mutabık kılabilir. Okuma erişimi operatörlerin ve izleyicilerin ilerlemeyi takip etmesini sağlar. Her sunucu işlemi başlatan yöneticinin yetkisini yeniden denetler.

Sağlıklı bir havuz rotasyonu, nitelendirmeden sonra bir PID veya envanter özetini değiştirebilir. Gönderim henüz başlamadıysa, yeni bir plan oluşturun ve güncel kimliklerini inceleyin. Özgün alındı belgesini denetim için saklayın. Eskimiş durum nedeniyle verilen bir ret, etkinleştirmenin gerçekleştiğinin veya geri almanın çalıştığının kanıtı değildir. Gönderimden sonra özgün kimliği inceleyin. Hâlâ çalışmakta olan bir işlemi takip edin ve başka bir plan oluşturmadan önce belirsiz bir sonucu mutabık kılın.

Otomatik kurtarma, halefin kanıtlanmış denetleyici yetkisini izler ve incelenmiş yapılandırmayı korur. İptal listesi boştur: geri alma, özgün incelemeden sonra başlatılan yedeklemeleri iptal edemez. Geri almanın boşaltma yapabilmesi için yeni bir etkin denemenin tamamlanması gerekir. İncelenmiş yedekleme kabulü olmayan geçmiş planlar okunabilir kalır ancak etkinleştirilemez; geçerli protokol için yeni bir plan hazırlayın.

### Kabul edilmiş bir düğümü geri alma {#reverse-an-accepted-node}

Başarıyla kabul edilmiş, sağlıklı bir hedefi yeni bir plan kimliğiyle geri alın. Tam olarak bir düğüm adı belirtin ve önceki tam kaynak commit'ini kullanın. Saklanan çalışma zamanı zaten kurulu olduğundan `--stage` seçeneğini atlayın.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Uygulamadan önce JSON çıktısını inceleyin. Tam olarak bir hazır hedef ile değişmemiş sahip kimliğini ve PID değerini doğrulayın. `previous` değeri kabul edilen çalışma zamanıyla eşleşmelidir. `candidate` değeri ise ileri yönlü alındı belgesinde o düğüm için kaydedilen tam SHA-256 ile eşleşmelidir. JSON eksiksiz karma değerlerini sunar.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Hazırlık durumu bozulduysa sonraki güncellemeleri durdurun ve seçimi, sahibi ve envanteri inceleyin. Önce belirsiz bir alındı belgesini mutabık kılın. Mutabakat sonucu tersine çevirmeden gözlemler. Reddedilen bir geri alma planı, ayrıca incelenmiş yalıtılmış bir kurtarma prosedürü gerektirir.

### Toplu işlemi takip etme veya kesintiye uğrayan bir devri kurtarma {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Nitelendirme sürerken planlama bir kimlik döndürür. `--apply` ile CLI, incelenen kimliği göndermeden önce nitelendirmenin tamamlanmasını bekler. Otomasyon için `--json` ve çağıranın eşgüçlü (idempotent) planlamaya ihtiyaç duyduğu durumlarda `--request-id <uuid>` kullanın. Aynı kimlik, istenen commit'i, düğüm seçimini ve hazırlama tercihini bağlar. Gönderimden sonra istemciyi kapatmak, kabul edilen işi denetleyici üzerinde bırakır.

Etkinleştirme başarısız olduğunda denetleyici sonraki düğümlere gönderimi durdurur ve gözlemlenen sonucu kaydeder. Gönderim öncesinde bir ret, mevcut sürümü yerinde bırakır. `failed` durumundaki bir hedef; değişmemiş özgün çalışma zamanını, PID değerini ve seçim revizyonunu ifade edebilir. `rolled-back` durumundaki bir hedef, etkinleştirmenin ardından sabitlenmiş önceki çalışma zamanına dönüldüğüne dair kanıt gerektirir. Yalnızca önceki yapıtı görmek geri almanın gerçekleştiğini kanıtlamaz.

Hazırlık denetimi başarısız olan onaylanmış bir aday, koruyucu hâlâ sahipliği doğruluyorsa geri devredilebilir. Önceden başarılı olmuş düğümler kabul ettikleri sürümleri korur. Bu nedenle daha önceki bir hedef `succeeded` durumundayken ve sonraki hedeflere hiç gönderim yapılmamışken bir toplu işlem `failed` olabilir. CLI ve Console, takip okuması kullanılamadığında yetkili mutabakat sonucu da dahil olmak üzere bu hedef bazlı sonuçları saklar.

Gönderim sonrası `uncertain` durumundaki bir alındı belgesi, mutabakat canlı kanıtları denetleyene kadar yeni bir dağıtımı engeller. Mutabakat, devri yeniden oynatmadan veya sağlıksız bir uygulamayı onarmadan düğümü gözlemler. Kimlik kanıtlanamazsa işlem belirsiz kalır. Uç (terminal) bir sonucu inceledikten sonra kalan düğümler için yeni bir plan oluşturun.

Seçimle belirlenen çoklu denetleyici kümeleri, liderler arasında alıcı tarafı yalıtımı gerektirir; bu iş akışı o yapılandırmada gönderimi reddeder. Yürütme sahibini yükseltmek, Node sürümlerini değiştirmek veya şema değişiklikleri uygulamak her biri için ayrı ayrı nitelendirilmiş bir geçiş gerektirir. Yerel Console kapsayıcısı kendi denetleyicisindeki yayımlama prosedürünü izler.

### Servis birim dosyasının korunması {#service-unit-file-preservation}

Systemd kurtarma işlemi, kısıtlayıcı bir süreç umask değeri altında bile incelenen servis dosyasının sahibini ve izin bitlerini korur. Ayrıcalıklı geçici bir normal dosya yazar, diske boşaltır (flush), özgün kimliği ve içeriği yeniden denetler, ardından dosyayı atomik olarak değiştirir ve dizinini diske boşaltır. İki yoldan birinde sembolik bağlantı bulunması veya eşzamanlı bir değişiklik olması durumunda bağlantıyı izlemek yerine değiştirme işlemini reddeder.
