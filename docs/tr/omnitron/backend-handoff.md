---
id: "tr/omnitron/backend-handoff"
slug: "/tr/docs/omnitron/backend-handoff"
title: "Backend değiştirme"
description: "Yerleşik bir sahip uygulama süreçlerini korurken bir kontrol düzlemini değiştirin."
locale: "tr"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d50761b98fb312c1"
---

# Backend değiştirme {#backend-replacement}

Yerleşik yürütme (resident execution), backend'i uygulamaların sahibi olan süreçten ayırır. `omnitron backend upgrade`, yerleşik sahip uygulama PID'lerini, havuzları, yerel topoloji rotalarını, izleyicileri ve disk günlük yakalamayı korurken backend'i değiştirir. CLI ve Console istekleri değiştirme sırasında duraklatılır ve sonrasında yeniden bağlanır; bu kesintisiz bir kontrol düzlemi erişilebilirliği değildir.

Yerleşik yürütme POSIX üzerinde isteğe bağlı olarak etkinleştirilir. Yönetilmeyen çalışmayı ve yürütme sahibi ile backend koruyucusu (guardian) için ayrı işletim sistemi servislerini destekler. Eski tek servisli düzen reddedilir: bir alt süreci ayırmak bağımsız servis sahipliği oluşturmaz. Sahibi veya onun Node çalışma zamanını değiştirmek hâlâ bir uygulama bakım penceresi gerektirir.

Sahip, koruyucu, düğüm topolojisi ve Console terminolojisine görsel bir giriş için [mimari kılavuzu](./architecture.md) ile başlayın.

## Güncelleme mekanizmasını seçin {#choose-the-update-mechanism}

| Amaç | Giriş noktası | Sınır |
| --- | --- | --- |
| Yerel denetimi, Console'u ve kayıtlı yığınları güncelleme | `runtime update prepare` / `apply` | Tam yerel planı gözden geçirir ve listelenen uygulamalarını yeniden başlatabilir; bkz. [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates). |
| Yerel yerleşik backend'i değiştirme | Yerel denetleyicisi aracılığıyla `backend upgrade <sealed-dist>` | Sahibi ve uygulama süreçlerini korur. Filo (fleet), kendisini başlatan denetleyiciyi güncelleyemez. |
| Uzak yönetilen backend'leri değiştirme | `fleet rollout` veya Console **Nodes → Managed backend updates** | Mühürlü (sealed) derlemeler ve CLI ile Console genelinde tek bir paylaşılan, kalıcı alındı kullanır. |
| Daha eski bir bağımsız koruyucuyu önyükleme | Yerel `backend guardian prepare` ve gözden geçirilmiş `apply` | `kernelHandoff@1` kullanılmadan önce ayrı, nitelikli bir pencere. Seçilen backend'i ve sahibi korur. |
| Bağlı (coupled) bir ana bilgisayarın çalışma alanı paketini değiştirme | `fleet upgrade` veya Console **Advanced · workspace source bundle upgrades** | Eski ana bilgisayar/uygulama sözleşmesini kullanır ve uygulamaları yeniden başlatabilir. Bağımsız olarak denetlenen ana bilgisayarlar yönetilen backend yolunu gerektirir. |

Bağlı bir arka plan programından (daemon) bağımsız bir sahibe ilk geçiş hâlâ bir uygulama bakım penceresi gerektirir. Ne bir filo planı ne de bir koruyucu güncellemesi uygulama sahipliğini yeni bir sahip sürecine aktarır.

Yerel bir çalışma zamanı güncellemesi için `prepare` tarafından kaydedilen her uygulamanın sağlık durumu, `apply` ve nihai kabul boyunca kabul alt sınırı olarak kalır. Yeniden denetlemede daha kötü bir sağlık durumu görülmesi, kabul veya süreç değişikliklerinden önce güncellemeyi reddeder ve gözden geçirilmiş planı bozulmadan bırakır. Tek başına daha iyi bir sağlık durumu gözden geçirme özetini (digest) değiştirmez. Nesil (generation), yapılandırma, çalışma zamanı rolü ve altyapı kontrolleri yine de uygulanır; bir worker döndürmesi (rotation) gözden geçirilmiş nesli veya envanteri hâlâ geçersiz kılabilir.

Nihai kabul; tüm rolleri, uygulama hazırlığını, kaynak izlemelerini, korunan başlatmaları, Console'u ve yerel altyapıyı tek bir gözlem son süresi altında kapsar. Geçici başlangıç hazırlığı, çakışan sahiplikten ve bilinmeyen bir sonuçtan farklıdır. Zaman aşımına uğramış veya kaybolmuş bir gözlem, onaylanmamış alındıyı korur; başka bir yeniden başlatma olmadan tam olarak gözlemlenmiş ve hizmet veren bir adayı kabul etmek için `runtime update reconcile <digest>` komutunu kullanın. Kurtarma kararı ve komutları için [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates) bölümüne bakın.

Yerel servis kurulumu, backend RPC hazır olmadan önce döner. Gözden geçirilmiş başlangıç gözlemi sırasında JSON `status`, `DAEMON_UNAVAILABLE` ve yapılandırılmış bir yokluk durumu (`stopped`, `stale`, `silent` veya `unknown`) bildirir. İlk üçü paylaşılan son süre içinde beklemede kalır; bilinmeyen aktarım hataları ve çakışan kimlikler kabulü durdurur. Eksik RPC hiçbir zaman başarı veya başka bir sahip başlatma izni olarak değerlendirilmez.

Mevcut `main` dalında soğuk başlangıç (cold startup), Console oluşturma işlemini açık CLI komutlarıyla aynı yaşam döngüsü servisi üzerinden sahiplenir. Gözden geçirilmiş plan, geçici kurtarma backend'inin başka bir sürüme sahip olduğu durumlar dahil olmak üzere, güncelleme için hedef Console'u ve geri yükleme için birebir önceki Console'u seçer. Önceden devre dışı bırakılmış bir Console devre dışı kalmaya devam eder. Çalışma zamanı güncellemesi, rakip bir `webapp start` başlatmak yerine bu sonucu gözlemler. Sıcak (warm) backend devirleri hizmet veren Console'u korur. Kurtarma farklı bir sürümden Console varlıklarına ihtiyaç duyduğunda, soğuk başlatıcı `coldConsoleProtocol: 1` yeteneğini bildirmelidir. Kurtarma, adayı durdurmadan önce bu yeteneği ve korunan Console yapıtını (artifact) doğrular; desteklenmeyen daha eski bir başlatıcı, alındıyı ve süreçleri inceleme için erişilebilir bırakır.

Kurtarma, backend hiç hazır hale gelmediğinde de çalışmalıdır. `xec update local-stage`, mühürlü bir onarım CLI'ını onu seçmeden veya hizmet veren bir backend gerektirmeden derler ve kurar. Bu CLI, kendi çalışma zamanını etkinleştirmeden daha eski bir birebir alındıyı kurtarabilir. macOS üzerinde dar kapsamlı bir kurtarma yolu; boş, boşta ve sahiplenilmemiş bir aday sahibi, onun koruyucusunu, seçilen yapıtı ve yerel süreç kanıtlarını bağımsız olarak doğrular. Servislerini durdurmadan önce emekliye ayrılan bu sahibi kaydeder, ardından orijinal planın geri yüklemesini kullanır. Yaşayan bir backend, uygulama, worker, bekleyen işlem veya bilinmeyen süreç kimliği bu yolu reddeder. Alındı hiçbir zaman manuel olarak düzenlenmez ve normal hizmet veren backend kurtarma kontrolleri yürürlükte kalır.

Yerel güncelleme yedekleme kabulü, backend değiştirme ve geri yükleme boyunca kalıcı yerel alındıyı takip eder. Zamanlamalar, ayrı bir sürüm bildirimine gerek kalmadan uç (terminal) bir alındı kalıcı hale getirildikten sonra devam eder. Bilinmeyen yedekleme işlemleri kaynak taleplerini korur; tamamlanmış bir çalışma zamanı güncellemesi bunları çözmez.

Çalışan güncelleme aracının bu sözleşmeyi uyguladığını doğrulayın ve bağımsız olarak gözlemlenen çalışma zamanı rollerini inceleyin; bir yapıtı tek başına hazırlamak veya kurmak onu etkinleştirmez.

## Sahip uyumluluğu {#owner-compatibility}

Uyumlu bir RPC zarfı, uyumlu yaşam döngüsü davranışı anlamına gelmez. Mühürlü bir backend gerektirdiği sahip sözleşmelerini bildirir; sahip ise uyguladığı sözleşmeleri duyurur. Mevcut `stackControl@1` sözleşmesi kalıcı yığın niyetini, kabul çitlerini (admission fences) ve onaylanmış süreç sonlandırmayı içerir. Yığın durdurma ve başlatma kabulü, eski iç içe geçmiş adlara sahip korunan uygulamalar dahil olmak üzere aynı tam yığın önekini kapsar. Üst yığını çitle engellenmişken (fenced) izleme ve kurtarma böyle bir uygulamayı yeniden başlatamaz.

İsteğe bağlı `executionScopes@1` sahip sözleşmesi, bu kalıcı mekanizmayı `{ project, stack, application? }` için yeniden kullanır. Özel Netron işlemleri `inspectExecution`, `stopExecution` ve `enableExecution`, bir uygulama durdurmasını onun başlatma nesline ve üst yığın revizyonuna bağlar. Bir alt çit (child fence), sahip yeniden başlatmasında hayatta kalır; üst öğeyi etkinleştirmek onu temizleyemez. Alt öğeyi devam ettirmek, gözlemlenen niyet revizyonunu gerektirir. Kurulu yığın kurtarması, herhangi bir süreç başlatmadan önce ayrı olarak çitle engellenmiş bir alt öğeyi reddeder. Daha eski sahipler, RPC veya kurtarma durumu değişikliklerinden önce reddedilir.

Bu sözleşme bir sahip ilkelidir (primitive). Herkese açık adlandırılmış `stop` işlemi, bu kalıcı alt çiti işlemeden mevcut yürütmeyi kontrol etmeye devam eder; önyükleme kurtarması sonrasında dışlama taahhüt etmek için kullanılmamalıdır. Ayrıca tek bir uygulamayı çalışma ağacı ile bir sürüm arasında değiştirmek için Console veya CLI seçicisi yoktur. Etkinleştirilmesi, backend güncellemesinden bağımsız olarak bir sahip geçişi gerektirir. Sahibi eski sürüme düşürmeden önce alt çitleri açıkça uzlaştırın: eski bir sahip bunları anlamaz.

İsteğe bağlı `stoppedStackReconciliation@1` sözleşmesi, kaynağı ister seçilen bir sürüm ister kayıtlı geliştirme yapılandırması olsun, açık bir yerel yığın başlatmasının durdurulmuş bir yığının tam uygulama grafiğini uzlaştırmasına olanak tanır. Sahip, mevcut üst revizyonu, korunan her nesli ve canlı süreç tanıtıcılarının yokluğunu doğrular. Eskimiş kaynak izlemelerini iptal eder ve yalnızca seçilen grafikte bulunmayan kayıtları emekliye ayırır. Günlükler, sürüm arşivleri, altyapı ve diğer yığınlar bozulmadan kalır. Durdurma ve uzlaştırma tek bir devam eden yürütme sınırını paylaşır; paralel bir başlatma yığını yeniden açamaz.

Denetleyici, mevcut SQLite sürüm seçimini kalıcı durdurma çitinin arkasında işler. Başarısız bir yazma, kaybolan yanıt veya izleyici hatası, inceleme ve açık yeniden deneme ya da geri alma için yığını çitle engellenmiş halde bırakır. Otomatik önyükleme/devam ettirme korunan kayıtları hiçbir zaman emekliye ayırmaz. Bu sözleşme backend devri için isteğe bağlıdır; daha eski sahipler değişmemiş yığın üyeliğini desteklemeye devam eder ve denetleyici seçimi değiştirmeden önce bir grafik değişikliğini reddeder. Sahibin kendisini güncellemek hâlâ bir uygulama bakım penceresi gerektirir. Bkz. [yerel bir yığının uygulamalarını değiştirme](./releases.md#changing-a-local-stacks-applications).

Etkinleştirmeyi planlamadan önce **adayın CLI'ını** `backend upgrade <sealed-dist> --check` ile çalıştırın. Bir koruyucuya devretmeden veya backend'i boşaltmadan (drain) önce seçilen örneğin sahip kimliğini ve sözleşmelerini doğrular. Kontrol bir devir hazırlanmadan önce yeniden çalışır ve aday, kontrolü devralmadan önce sahibini bağımsız olarak doğrular. Yetenek bildirimi olmayan daha eski bir sahip yeni bir gereksinimi karşılayamaz. Sürüm uyuşmazlığı da reddedilir; daha büyük bir sürüm numarasının geriye dönük uyumlu olduğu varsayılmaz.

`backend status --json`, `execution.ownerCapabilities` alanını sunar. Eksik bir alan, backend'in bu sözleşmeleri bildirmediği anlamına gelir; boş bir nesne, sahibinin hiçbir sözleşme duyurmadığı anlamına gelir. `handoffSupported: true`, gelecekteki her backend ile uyumluluğu değil, aktarım mekanizmasını tanımlar. Gerekli bir sözleşme eksikse mevcut backend'i çalışır durumda tutun ve uygulama envanteri, hazırlık bütçeleri ve geri alma ile kontrollü bir sahip geçişi hazırlayın. Aktif dosyaları değiştirerek veya duyurulan bir yeteneği değiştirerek reddetmeyi asla atlatmayın.

Aday ön kontrolünün (preflight) 30 saniyelik bir son süresi vardır. Hatalar; çalışma zamanı karması (hash), alt PID, geçen süre, son bildirilen yükleme aşaması, çıkış durumu ve sınırlandırılmış stderr ile birlikte yapılandırılmış bir `BACKEND_PREFLIGHT_*` kodunu korur. CLI JSON, Netron üzerinden taşınan aynı hata ayrıntılarını korur. Bir yükleme ilerlemesi mesajı yalnızca tanılama amaçlıdır: kabul için hâlâ başarılı bir protokol yanıtı gerekir. `not-reported` aşamasıyla gerçekleşen bir zaman aşımı, geçerli bir ilerleme alınmadığı anlamına gelir; belirli bir nedeni kanıtlamaz veya adayı etkinleştirmeyi haklı çıkarmaz.

Sıcak bir güncelleme, hizmet veren backend ve onun koruyucusu üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `--check --json`, denetleyici kimliğini, etkin yapılandırma özetini ve birebir yedekleme girişimlerini içeren salt okunur bir kabul döndürür. Kurtarma `pending` durumundayken bilinen bir sahip olunan yedeklemeyi inceleyebilir; hazır sertifikası yayınlamaz, işi iptal etmez veya emekliye ayırmaya yetki vermez. Bilinmeyen sonuçlar, geri yüklemeler ve yabancı işlemler hâlâ gözden geçirmeyi engeller.

Tek başına çalıştırılan bir `backend upgrade` anlık bir işlemdir: o çağrıda taze bir kabul alır. Ayrı bir `--check` incelemedir, kaydedilmiş bir onay değildir. Filo ve local-sync planları, gözden geçirilmiş kabullerini çağrılar arasında korur.

Kabulü uygulamak, yedekleme işlem günlüğünün karşılaştır-ve-değiştir (compare-and-set) revizyon kontrollerini kullanır. Tamamlanmış ve gözden geçirilmiş bir girişim yeniden oynatılmadan gözlemlenir. Yeni bir girişim veya değişen etkin revizyon taze bir plan gerektirir. Boşaltma (drain) sonrasında denetleyici denetim noktasını (checkpoint) dondurur ve kayıt defterini, etkin tanımları, çözümlenmiş altyapı bildirimlerini ve yerel kimlikleri, yürütme ortamını, sahip iznini ve uygulama envanterini gözden geçirme ile karşılaştırır. Aday, emekliye ayırmadan önce yerel altyapıyı birebir o dondurulmuş denetim noktasına göre kontrol eder. Kaybolan bir hazırlama onayı yeniden denenmez: devam etmeden önce orijinal bileti ve denetim noktasını inceleyin.

## İlk geçiş {#first-transition}

Bir güncelleme planlamadan önce `omnitron backend status --json` komutunu çalıştırın. `mode: coupled`, arka ucun çalışanlarına (worker) doğrudan sahip olduğu anlamına gelir. Bu canlı çatal (fork) süreçler ve iş parçacıkları (thread), yaşam döngüleri değiştirilmeden başka bir üst sürece aktarılamaz. **İlk geçiş, kontrollü bir uygulama yeniden başlatması gerektirir.** Yükseltme komutu, herhangi bir şeyi boşaltmadan (drain) veya durdurmadan önce eski tip (legacy) bir arka plan servisini reddeder.

Onaylanmış bir bakım penceresi sırasında mevcut yapılandırmayı, proje kayıtlarını, çalışan envanteri ve önceki derlemeyi koruyun. Aşağıdakileri mevcut arka plan servisi yapılandırmasıyla birleştirin; kimlik doğrulama veya erişim ayarlarını değiştirmeyin:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Dizin arka plan servisi kullanıcısına ait olmalı, `0700` izin moduna sahip olmalı ve Unix soket yolları için yeterince kısa olmalıdır (oluşturulan en uzun soket yolu 100 bayt sınırının altında kalmalıdır). Kontrol noktaları (checkpoint) ve soketler `0600` kullanır. Yapılandırma serileştirilebilir olmalıdır; çalıştırılabilir kancalar (hook) uygulama önyükleme (bootstrap) modüllerine aittir.

Mühürlenmiş bir arka uç yapıtından (artifact) başlayın ve uygulama sağlığını, hazırlık durumunu, alt PID'leri, havuz üyeliğini ve kayıtlı çalışma zamanı bütünlüğünü doğrulayın. Uygulama önyükleme çalışanları, kendi uygulamalarının kurulu Omnitron bağdaştırıcısını (adapter) ve Titan örneğini kullanarak arka ucun bağımlılık ağacından bağımsız biçimde DI kimliğini korur. Uyumsuz veya eksik bir bağdaştırıcı açık bir hatayla reddedilir.

## Derleme ve mühürleme {#build-and-seal}

Derleme ve test işlemlerini ayrı bir checkout veya hazırlık (staging) dizininde gerçekleştirin. Bağımlılıkları asla canlı bir uygulamanın altında yeniden derlemeyin. Kaynak ağacı temiz olmalı ve arka uç geçerli bir `BUILD.json` içermelidir.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Dondurucu (freezer), kurulu çalışma zamanı bağımlılık kapanışını (dependency closure) ve mevcut Node çalıştırılabilir dosyasını örnek hesabına ait yeni bir dizin ağacına kopyalar, yapıt içindeki paket bağlantılarını yeniden yazar ve dosya özetlerini (hash) `RUNTIME.json` dosyasına kaydeder. Kurulum betikleri, paket yükseltmeleri veya ağ işlemleri gerçekleştirmez. İsteğe bağlı `package=compiled-package-directory` argümanları, açıkça derlenmiş çalışma alanı paketlerini seçer; sürümleri kurulu bağımlılık grafiğiyle eşleşmelidir. Geri alma (rollback) için mevcut mühürlenmiş yapıtı saklayın. Paket Console'u içeriyorsa, eksiksiz çıktısı `webapp/dist/index.html` konumunda bulunmalıdır; kısmi bir `webapp` dizini reddedilir. Başsız (headless) paketler bu dizini içermez. Kurulu bir yapıtı değiştirmek yerine önyüzü mühürlemeden önce dahil edin.

Bu sürümü başlatırken yapıtın kendi Node çalıştırılabilir dosyasını ve CLI'ını kullanın:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Kalıcı kurulum ve soğuk başlatma {#permanent-installation-and-cold-start}

`backend upgrade`, arka ucu boşaltmadan (drain) önce hem aday hem de geri alma (rollback) sürümlerini örneğin kalıcı deposuna kurar. Her dizin `$OMNITRON_HOME/runtime/releases/` altında tam SHA-256 değeriyle adreslenir. Kopyalama işlemi çalışan bir sürümü asla taşımaz veya üzerine yazmaz. Kopyalanan Node çalıştırılabilir dosyası, arka uç ve bağımlılık kapanışı yayımlanmadan ve çalıştırılmadan önce yeniden doğrulanır; farklı içeriğe sahip mevcut bir dizin reddedilir.

Başlatma seçicisi, tam SQLite dayanıklılığına sahip mevcut arka plan servisi durum deposu kullanılarak `runtime/state.db` içinde işlemsel (transactional) olarak saklanır. Mevcut sürümü, önceki sürümü, seçici revizyonunu ve ayrı olarak sabitlenmiş bir başlatıcı (launcher) sürümünü kaydeder. Özel (exclusive) bir kurulum kiralaması (lease), eşzamanlı yükselticileri veya seçicileri engeller; sonlanmış bir kurulumcunun kiralaması kurtarılabilir. Soğuk başlatma, arka plan servisi başlatılana kadar bu kiralamayı paylaşarak sürüm seçimi ile PID dosyası arasındaki yarış durumunu (race condition) kapatır.

İlk başarılı yükseltmeden sonra kararlı giriş noktasını kullanın:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Farklı bir `OMNITRON_HOME` için başlatıcı o örneğin `runtime/bin` dizininde yer alır ve örnek yolunu korur. Seçilen sürümü takip eder ve o sürümün kendi Node'unu kullanır. Normal ayrık (detached) ve ön plan (foreground) başlatma yolları da seçiciye uyar. Eksik, değiştirilmiş veya uyumsuz bir seçili yapıt hatadır; asla bir kaynak checkout'a örtük olarak geri dönülmez.

Ön plan başlatması, arka plan servisi sürecini çalışır durumda tutarken başlatma sonrasında kurulum kiralamasını serbest bırakır. Seçili çalışma zamanına yönlendirme yapan bir başlatıcı, o süreci bekler ve çıkış durumunu korur. Yerel CLI doğrulaması (qualification); RPC kapatma ve halihazırda çalışan bir arka plan servisine yönelik yinelenen çağrılar dahil olmak üzere ayrık başlatmayı, kurulu ön plan başlatmayı ve başka bir çalışma zamanından yönlendirmeyi kapsar.

Arka uç ve yürütme sahibi (execution owner) durdurulmuşken bir kurulum hazırlamak için:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` yalnızca kopyalar ve doğrular. `select`, çalışan bir arka ucu veya sahibi, tamamlanmamış bir etkinleştirmeyi ve uyumsuz bir geçiş (migration) değişimini reddeder. Çalışan yerleşik bir kurulum için `upgrade` kullanın. Bir sürüm seçmek eski bir devir (handoff) kontrol noktasını yeniden oynatmaz: normal bir soğuk başlatma mevcut proje kayıt defterini ve yapılandırmayı okur. Mevcut uygulamalara sahip canlı bir sahip, başlatma uzlaştırması yerine yine de doğrulanmış kurtarma gerektirir.

Etkinleştirme niyeti emekliye ayırma (retirement) öncesinde kalıcı hale getirilir; seçici yalnızca genel hazırlık ve uygulama kimliği kontrollerinden sonra işlenir (commit). Koordinatör çökerse veya yayımlama başarısız olursa, tamamlanmamış etkinleştirme soğuk başlatmayı engeller. `backend recover`, ikinci bir denetleyici başlatmadan halihazırda hazır olan bir halefi doğrulayıp onaylayabilir; aksi takdirde arka ucun mevcut olmadığını ve sahip envanterinin değişmediğini kanıtladıktan sonra doğrulanmış geri alma sürümünü geri yükler. Bu durum sırasında yönetimsel tanılama ve kurtarma işlemleri kararlı başlatıcı üzerinden erişilebilir kalır. Başarılı bir etkinleştirmeden sonra kanıtlanmış yönetim sürümü kurtarma önyükleyicisi (recovery bootstrap) haline gelir; başarısız bir aday onun yerini alamaz. Daha sonraki bir eski sürüm geri alması da bu yetenekli yönetim sürümünü korur.

`execution/active-backend.json` bir tanılama makbuzu olarak kalır. Başlatma seçicisi kurulum veritabanıdır. Otomatik sürüm silme yoktur: seçili, geri alma ve başlatıcı sürümlerini ve bir sahip veya uygulama tarafından hâlâ kullanılan her yapıtı saklayın. Özellikle, kalıcı bir arka uç kurmak halihazırda çalışan bir sahibi özgün yapıtından taşımaz.

## Arka ucu değiştirme {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` istekleri boşaltmadan (drain) hem aday hem de geri alma yapıtlarını doğrular.
Korunmuş altyapı mevcut olduğunda (elde tutulan proje-checkout ağ geçidi nesilleri dahil),
değiştirme işlemi mevcut bir koruyucuya (guardian) devretmeden önce ve emekliye ayırma
öncesinde dondurulmuş kontrol noktasına karşı **hem** aday hem de geri alma
benimsemesini (adoption) doğrular; kapsayıcı (container) ile eş (peer) retlerini
tiplendirilmiş sorun kodları (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `peer-unverified`, `peer-unhealthy`) aracılığıyla ayırt eder.
`omnitron backend select <sha256> --check`, doğrudan soğuk A→C değişimi desteklendiğinde
ek olarak `directPairRestartProtocol: 1` bilgisini ve bir sahip değişiminden önce yeni bir
teslimat veya makbuz incelemesi gerektiren kullanıcı servisi denetleyicisi tarafından yönetilen
uygulamalar için `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) alanını bildirir.
Etkinleştirme, emekliye ayırmadan önce doğrulamayı yineler. Değiştirilmiş veritabanı geçiş (migration)
dosyaları varsayılan olarak reddedilir. Uyumlu bir ana şema genişlemesi, aşağıda açıklanan ayrı
ve kesin planı gerektirir. Bir değiştirme işlemi ayrıca genel girişi (public ingress) açmadan önce
Omnitron'un paylaşılan Kysera çalıştırıcısı aracılığıyla mevcut geçiş günlüğünü (migration journal)
inceler. Bekleyen, değiştirilmiş veya onaylanmamış bilinmeyen geçişler hazırlık durumunu reddeder;
bu kontrol asla geçmiş oluşturmaz veya geçiş uygulamaz. Sağlama toplamı (checksum) olmayan eski
kayıtlar `omnitron migrate verify --daemon` tarafından açıkça doğrulanmamış olarak kalır. Bir geçişi
ayrı olarak uygulamak yapıt uyumluluk kontrolünü atlatmaz.

Değiştirme işlemi şu sınırlar üzerinden ilerler:

1. Etkin SSH oturumlarını, dosya aktarımlarını, ardışık düzenleri (pipeline) ve sürüm derlemelerini reddedin. Kabul edilmiş RPC çağrılarını, özellik (property) işlemlerini, Netron görevlerini ve altyapı mutabakatını yanıtları tamamlanana kadar boşaltın.
2. Aday ve geri alma yapıtlarını doğrulayıp kurun; yerel kapsayıcı kimliğini ve teknik özelliklerini doğrulayın. Proje sahipliğini, yeniden deneme geri çekilme (backoff) süresini, izleme yapılandırmasını ve uygulama kimliklerini özel bir kontrol noktasına kaydedin.
3. Metrik yoklamasını ve uyarı değerlendirmesini duraklatın. İstenmiş tüm alt örneklerin toplanmasını tamamlayın ve kabul edilen yığını kalıcı hale getirin. Halihazırda işlenmekte olan uyarı işlerinin tamamlanmasını bekleyin. Bu adımlar başarılı olduğunda, ilk mutasyonuna izin vermeden önce yeni denetleyici iznini (grant) kaydedin. Sahip, yazma ve onay işlemlerinde dönem (epoch) bilgisini denetler.
4. Yalnızca arka uç servislerini emekliye ayırın. Sahip, uygulamaları çalıştırmaya ve günlükleri yakalamaya devam eder.
5. Adayı başlatın ve mevcut altyapıyı devralın (adopt). Aday hazır olduğunda genel RPC'yi açın ve metrik yoklamasını sürdürün.
6. Genel hazırlık durumunu, sahip kimliğini, dönemi (epoch), uygulama PID'lerini, başlangıç zamanlarını ve yeniden başlatma sayılarını doğrulayın. Emekliye ayırmayı yalnızca bundan sonra tamamlayın.

**Devir işlemi emekliye ayırma öncesinde zaman aşımına uğrarsa.** Hizmet veren arka uç
yoklamayı yeniden başlatır. Tamamlanmamış bir etkinleştirme için `omnitron --json backend installation`
komutunu, sahip ve uygulama nesilleri için ise `omnitron --json status` komutunu kontrol edin.
`omnitron --json metrics`, son işlenen (commit) yazmayı, kuyruktaki örnekleri ve bu süreçte
düşürülen sayıyı gösterir.

`0f4b697b` veya alt sürümlerinden (descendant) derlenen bir hizmet veren arka uç, 30 saniyelik
süre sınırında neyi beklediğini bildirir. Örneğin; `child metric sampling` bekleyen bir çekme
işlemini, `metric storage flush` kalıcılaştırmayı ve `writing the firing delivery receipt` bir
uyarı gönderildikten sonraki veritabanı yazma işlemini tanımlar. `pendingSamples` ve `writing`,
o andaki metrik kuyruğunu gösterir. Bir bildirim hâlâ teslim edilirken metrik kalıcılaştırması
tamamlanabilir. Daha eski derlemeler tüm bu beklemeler için tek bir metrik zaman aşımı bildirirdi.

Bir havuz, normal geri dönüşüm (recycling) politikası kapsamında devirden sonra bir çalışanı değiştirebilir. Önce aktarım sırasında yakalanan envanteri karşılaştırın. Daha sonraki bir PID değişikliği için, sahip günlüğündeki çalışan kimliğini geri dönüşüm nedeni (örneğin `max_lifetime`) ve çıkış koduyla eşleştirin.

Başarısız olan bir aday durdurulur ve önceki yapıt yeni bir dönem (epoch) altında başlatılır. Geri alma işlemi eski bir izni (grant) yeniden kullanmaz. Kimlik veya envanter korunumunun kanıtlanamaması, hangi süreçlerin sonlandırılacağını veya yeniden başlatılacağını tahmin etmek yerine otomatik kurtarmayı durdurur.

Bir kapsayıcı oluşturmadan önce başarısız olan bir servis, yerel Docker incelemesi kapsayıcının mevcut olmadığını doğruladığında başarısız durumunu aktarabilir. Kontrol noktası bu yokluğu istenen servisten ve hatasından ayrı olarak bağlar; aday bunu tekrar doğrular ve başarısızlık durumunu korur. Erişilemeyen bir Docker arka plan servisi yokluk kanıtı değildir. Önceden gözlemlenmiş ancak kaybolan bir kapsayıcı, değişmiş kapsayıcı kimliği/özellikleri veya bu kanıta sahip olmayan eski bir kontrol noktası hâlâ aktarımı reddeder. Devir işlemi altyapıyı onarmaz veya başarısız bir servisi sağlıklı hale getirmez.

### Önceki bir bağlama makbuzunu doğrulama {#historical-mounts}

Bazı eski arka uçlar bağlama noktalarını (mount) Docker'ın döndürdüğü sırada kaydederdi.
Devir sırasında aday, elde tutulan her kapsayıcıyı bir kez kontrol eder. Kanonik
karşılaştırma farklılık gösterirse, aday önceki makbuzun tamamını özgün sıralamasındaki
aynı gözlemlerle karşılaştırabilir. Servisler arasında karşılaştırma biçimlerini
karıştıramaz veya alternatif sıralamalar deneyemez.

Bir eşleşmeden sonra izleyici (monitor) kanonik karşılaştırmalar kullanır. Kurtarma
için özgün onayı saklar ve dönüşte kaynakları tekrar kontrol eder. Gerekli kanıt
eksikse devir durur. Değiştirilmiş bir ağ geçidi dosyası ayrı bir
[gözden geçirilmiş yapılandırma güncellemesi](./releases.md#prepare-gateway) gerektirir.
Çalışan bir kapsayıcı tek başına çalışanlarının hangi yapılandırmayı yüklediğini kanıtlayamaz.

## Arka uç çökmesi sonrası kurtarma {#recovery-after-a-backend-crash}

Mühürlü bir yerleşik arka uç, sahip soketinin yanında `execution/recovery.db` konumunda özel bir kurtarma günlüğü tutar. Daemon SQLite deposunu `synchronous=FULL` ile yeniden kullanır. Sahiplik kayıtlarını değiştirmeden önce önceki sertifikayı kalıcı olarak geçersiz kılar; başarısız bir yazma işlemi mutasyonu reddeder. Son anlık görüntü tanılama amacıyla özel olarak erişilebilir kalır ancak hiçbir zaman güncel bir kurtarma sertifikası olarak kabul edilmez.

Her beş saniyede bir, sakin durumdaki bir arka uç; gelen trafiği boşaltmadan, konteyner sağlamadan veya uygulamaları duraklatmadan sahibini, proje kayıt defterini ve altyapı kayıtlarını okur. Yalnızca tamamlanmamış yürütme mutasyonu veya yaşam döngüsü işlemi bulunmayan kararlı bir nesil yayımlar. Etkin SSH oturumları, aktarımlar, ardışık düzenler ve derlemeler sertifikasyonu engeller. Değişmemiş anlık görüntüler yeniden yazılmaz. `execution.recovery`, nedeni ile birlikte `pending`, `ready` veya `unavailable` durumunu raporlar; bekleyen bir işlem bir uygulama sağlığı hatası değildir.

Çökmüş bir arka ucu güncel sertifikasından geri yüklemek için kontrol noktası olmadan `omnitron backend recover` komutunu çalıştırın. Komut; canlı bir denetleyiciyi, tamamlanmamış bir etkinleştirmeyi, doğrulanmamış veya farklı seçilmiş bir yapıyı, dışarıdan değiştirilmiş bir proje kayıt defterini, değişmiş bir sahip/denetleyici iznini ya da kayıtlı uygulama envanterindeki herhangi bir farkı reddeder. Altyapı devralma işlemi, genel hazırlık durumundan önce gerçek konteyner belirtimlerini denetler. Kurtarma işlemi yeni bir izole izin (fenced grant) alır ve planlı bir güncelleme ile aynı doğrulanmış değiştirme yolunu kullanır; uygulama başlatmayı veya geçişleri (migrations) asla yeniden oynatmaz.

Bir mutasyon sırasındaki çökme, kurtarma durumunu sertifikasız bırakabilir. Sertifikadan sonra gerçekleşen bir uygulama yeniden başlatması dahil olmak üzere değişmiş bir süreç envanteri de otomatik devralma yerine mutabakat gerektirir. İnceleme için raporlanan nedeni ve özel günlüğü kullanın; denetimin geçmesini sağlamak için çalışan bir sahibi durdurmayın. Kurtarma işleminin kendisi iznini hazırladıktan sonra kesintiye uğrarsa, çalışma zamanı kurulumu `omnitron backend recover /absolute/private/handoff-ID.json` için açık devir kontrol noktasını kaydeder.

Ek hedefli kurtarma ve yükseltme denetimleri:

- **Sertifikalı aday geri alma:** Bir aday arka uç, son envanter denetimi
  başarısız olmadan önce kendi kurtarma sertifikasını yayımlamışsa,
  `omnitron backend recover <checkpoint> --certified-candidate --check` ve
  `--review <sha256>` ile geri almayı önizleyin ve uygulayın.
- **Soğuk güncel durum kurtarması:** İncelenmiş bir yazıcı `unconfirmed`
  bekletmesi altında çıkış yaptıktan sonra `omnitron backend installation --recovery`
  (`userServiceBinding`) çıktısını inceleyin ve kurtarmayı önce
  `omnitron backend recover --current-state --check`, ardından
  `--review <digest>` ile gözden geçirin.
- **Guardian kontrol noktası ve önceden denetlenmiş yükseltme:** Mevcut bir
  kurtarma kontrol noktasından
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`
  ile bir guardian değiştirmesi hazırlayın veya kaydedilmiş bir denetim
  dosyasına bağlı bir yükseltmeyi
  `omnitron backend upgrade <dist> --from-check <file>` ile yürütün.
- **İlerleme raporlama, yeniden doğrulama ve otomatik yerel eşitleme:**
  `omnitron --json runtime update` sırasında stderr üzerinde satır sonu ile
  ayrılmış ilerleme olaylarını akış olarak almak için `OMNITRON_UPDATE_PROGRESS=1`
  ayarını yapın. Değişmemiş bir yerel geliştirme kapsamı için
  `pnpm exec xec update local-auto --status` ve
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (kapanma/başlatma
  sırasında `code: 'execution-busy'` ile oluşan geçici `pending` kurtarma
  sertifikaları için her iki tarafta 60 saniyeye kadar bekler), checkout ağ
  geçidi yeniden başlatma kurtarmasından önceki bir yerel arka ucu köprülerken
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`), ya da ana bilgisayar yükseltmeleri için
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct`
  komutlarını kullanın.
- **Studio ve Flows geri alma uyumluluğu:** Bir denetleyiciyi daha eski bir
  mühürlü sürüme geri almadan önce `shared/controller-journal-formats.json`
  (`studioProviders: 1`) dosyasını kontrol edin ve etkin Studio ekip turlarını,
  eşzamanlı bağdaştırıcı oturumlarını ve eş akış aktarımlarını boşaltın veya
  izole edin; bir günlük biçiminden daha eski bir denetleyici, daha yeni oda
  veya akış aktarım kayıtlarını güvenli bir şekilde yeniden açamaz.

Günlüğün kendisi bir işletim sistemi denetleyicisi (OS supervisor) kurmaz ya da sahip/ana bilgisayar arızasından kurtarma garantisi vermez. Yönetilmeyen mod, arka ucun öldüğünü doğruladıktan sonra kurtarmayı başlatmak için yine de bir operatöre veya harici bir denetleyiciye ihtiyaç duyar.

## Bağımsız İşletim Sistemi Denetimi {#independent-os-supervision}

`executionHost.enabled` etkinken `omnitron service install --prepare`, süreçleri durdurmadan veya işletim sistemi servislerini yüklemeden `runtime/supervision-plan` altına incelenebilir bir plan yazar. Plan, özel çalışma zamanı yapılandırmasını ve her iki servis tanımını içerir. Çalışan bir backend için hazırlık aşaması, o anki kurtarma sertifikasını gerektirir ve ortam değişkenlerini o süreçten alır. Bekleyen bir sertifika için 15 saniyeye kadar bekler; yayıncının ilerleyebilmesi için denemeler arasında kurulum kilidini (lease) serbest bırakır. Her denemede kabul kontrolleri tekrarlanır; sertifika hem mevcut backend PID'siyle hem de seçili çalışma zamanıyla eşleşmelidir. Süre dolduğunda somut ret nedeni raporlanır ve kısmi bir plan yayımlanmaz. Bu bekleme hiçbir zaman süreçleri durdurmaz veya kurtarma doğrulamasını atlamaz. Kurulum, duraklama boyunca hazırlanan ortamı korur ve bunu kurulumu yapan kabuğun (shell) değerleriyle değiştirmez. Etkin ancak yönetilmeyen bir sahip (owner), işletim sistemi servis sahipliğini yerinde değiştiremez: `omnitron service install` öncesinde kontrollü bir ilk kapatma tamamlayın. Kurulum, çalışan bir backend'i veya sahibi örtük olarak durdurmak yerine işlemi reddeder.

Varsayılan plan her iki rolü de seçili çalışma zamanına sabitler. Farklı bir kurulu sahip hazırlamak için `omnitron service install --prepare --owner-runtime <sha256>` komutunu kullanın. Standart yapıt (artifact) doğrulayıcısı; mühürlü baytlarını, yerel uyumluluğunu ve yürütme yeteneklerini seçili backend'e karşı kontrol eder. Plan her iki özeti (hash) kaydeder ve her rolü kendi çalıştırılabilir dosyasından üretir; kurulum aynı sahip ve seçili backend özetlerini ve servis kapsamını gerektirir. Bu, oluşturulan servis dosyalarını düzenlemeden açıkça nitelendirilmiş bir kurtarma kombinasyonuna izin verir. Ancak uygulama veya veri şeması uyumluluğunu garanti etmez: kaynak izleme (source-watch) sınırlamaları dahil bunları ayrıca doğrulayın.

Örneği (instance) durdurduktan sonra farklı bir kurulu sahibi veya yeni seçilen bir backend'i incelemek için `omnitron service install --prepare` komutunu tekrarlayın. Hazırlık aşaması, kaydedilen planın yapısını, örneği, yürütme dizinini, servis kapsamını ve yerel rol kimliklerini doğrular. Hazırlığı yapan kabukta karşılık gelen değişkenler bulunmasa bile, gizli anahtarlar (secrets) dahil olmak üzere kaydedilmiş özel ortamı birebir kopyalar. Geçersiz bir kayıtlı girdi reddedilir; hazırlık işlemi bunu kabuk varsayılanlarıyla değiştirmez. Kurulumdan önce yeni planı inceleyin. Açık bir hazırlık işlemi bu bağlamaları kaydedene kadar kurulum, değiştirilmiş sahip veya backend seçimlerini reddetmeye devam eder.

Hazırlık ve kurulum, çalışma zamanı işlem kilidini paylaşır. Kurulum ayrıca launchd görevlerinin yükünün kaldırılmış (unloaded) olmasını veya systemd birimlerinin kuyruğa alınmış bir iş olmadan etkin olmamasını gerektirir ve etkin dosyaları yazmadan önce süreç kanıtlarını yeniden kontrol eder. Bilinmeyen işletim sistemi sorgu sonuçları kurulumu reddeder. Planlı bir sahip bakım penceresi için öncelikle hazır bir kurtarma sertifikası, bekleyen işlemi olmayan hazır bir guardian ve yerleşmiş bir çalışma zamanı seçimi şart koşun; bir sertifika, devir işlemi tamamlanmadan önce hazır hale gelebilir.

Bir sahip bakım penceresi için her uygulama yığınını (stack) `stack stop <project> <stack> --keep-infrastructure --dry-run` komutuyla inceleyip durdurun, ardından aynı modu inceleme özetiyle (review digest) çalıştırın. Bu işlem veritabanlarını, önbellekleri, diğer yığın konteynerlerini, sahipliği ve seçili sürümleri korurken uygulama devam ettirmeyi kalıcı olarak devre dışı bırakır ve izleyici/kurtarma başlangıçlarını engeller (fencing). Yerel sahip servislerini kapatmadan önce süreçlerin sonlandığını ve her düğüm bazındaki (per-node) alındı kaydını onaylayın. Plan altyapının erişilebilir kalmasını gerektirdiğinde bunun yerine tam yığın durdurma uygulamayın. Korunan konteynerler tek başına uygulama veya veri şeması kurtarma güvenliğini kanıtlamaz; tam sürümleri ve alan (domain) kurtarmasını ayrıca doğrulayın. Yeni sahip doğrulandıktan sonra, incelenen sürümleri açıkça başlatın ve sağlık durumlarını kontrol edin. Bir backend veya sahip yeniden başlatması, bakım durdurmasını sessizce geri almamalıdır.

Sahip, macOS'ta `dev.omnitron.owner` içinde veya Linux'ta `omnitron-owner.service` içinde çalışır. Mevcut arka plan servisi (daemon), tüm backend nesillerine sahip olan bir guardian çalıştırır. CLI ile aynı değiştirme ve sertifikalı kurtarma işlevlerini kullanır. CLI yükseltmeleri ve kurtarma işlemleri kendi özel Unix soketi üzerinden delege edilir; böylece kabuktan başlatılan bir halef işletim sistemi denetiminden kaçamaz. Seçili backend'in özel kontrol kimliği, denetleyici aramasından önce kendi örnek ana dizinini (instance home) belirler; özel bir genel soket hiçbir zaman çağrıyı yapan kabuğun varsayılan örneğine yönlendirilmez. Kurtarma işlemi, örneği doğrulanmış kontrol noktasından veya sertifikalı günlükten (journal) alır ve yürütme dizinini kontrol eder. Bir guardian, başka bir örneğin yükseltmesini veya kurtarmasını reddeder. Hiçbir genel HTTP uç noktası bu soketi dışarı açmaz.

Periyodik bir guardian sağlık denetimi, bir operatör işlemini temsil etmez. Bu salt okunur denetim tamamlanırken bir komut, en fazla on saniye boyunca kabul izni (admission) rezerve edebilir. İkinci bir komut, etkin kurtarma veya kapatma işlemi reddedilir. Kabul mekanizması işe başlamadan önce yalıtım kontrollerini tekrarlar. Zaman aşımına uğrayan bir komut daha sonra asla yürütülmez ve `operationPending` rezerve edilen komutu da içerir. Düzeltme guardian'da bulunur: yalnızca backend'i değiştirmek, daha eski bir guardian'ın kabul davranışını güncelleyemez.

Yönetilen sahibi kabul etmeden önce backend; yerel launchd/systemd ana PID'lerini, guardian üst sürecini ve Linux'ta ayrı sahip/backend cgroup'larını doğrular. Yalnızca yapılandırma veya ortam bayrakları yalıtımı tesis edemez. Servis giriş noktaları, çalışma zamanını içe aktarmadan önce sabitlenmiş yapıtlarını doğrular. Backend adayları guardian'ın süreç grubunda kalır; sahip ve uygulama süreçleri ise kendi ayrı servislerinde kalır.

Bir backend çökerse, guardian onu yalnızca sertifikalı bir kontrol noktasından veya kayıtlı bir kesintiye uğramış etkinleştirmeden geri yükler. Guardian çökerse işletim sistemi onu yeniden başlatır ve aynı sahiplik kontrolleri uygulanır. Kurtarma yeniden denemeleri sınırlı geri çekilme (bounded backoff) kullanır ve durum kanıtlanamadığında nedeni korur. `omnitron service status`, backend erişilemez durumdayken bile guardian tanı verilerini okur; özel `execution/supervisor.log`, `supervisor-state.json` ve `backend-startup.log` dosyaları altta yatan kanıtları sağlar. Yaşayan ancak doğrulanmamış bir backend hiçbir zaman otomatik olarak çoğaltılmaz veya sonlandırılmaz.

Sahip servisi, aynı ana makine önyüklemesinde (host boot) bir çökmeden sonra kasıtlı olarak yeniden başlatılmaz. Bazı klasik uygulamalar ayrı süreç grupları kullanır; bu nedenle yeni bir sahip, selefinin tüm süreçlerinin ortadan kalktığını varsayamaz. Kalıcı bir alındı kaydı; temiz kapatmayı, yeni bir ana makine önyüklemesini ve belirsiz sahipliği birbirinden ayırır. Sahip kurtarmasından önce hayatta kalan süreçleri uzlaştırın (reconcile); yalnızca alındı kaydını değiştirmek uzlaştırma değildir. Normal `omnitron down` hem servisleri hem de uygulamaları durdurur ve `omnitron up` bunları yeniden başlatır. Yalnızca backend'i kapsayan işletim sistemi yeniden başlatmaları, sertifikalı bir kontrol noktası mevcut olduğunda uygulamaları korur.

Sistem kapsamı (system scope) için, root olmayan örnek sahibi olarak `omnitron service install --scope system --prepare` ile hazırlık yapın, ardından bir yöneticinin incelenen birim (unit) dosyalarını bildirilen yollara kurmasını sağlayın. Sistem birimleri bu hesabı açıkça adlandırır. Uygulama çalışma zamanını root olarak hazırlamayın veya gizli anahtarları birim ortam yönergelerine kopyalamayın. Özel denetim kaydı gerekli çalışma zamanı ortam değerlerini korur; birim tanımları yalnızca örnek yolunu taşır.

### Mevcut Bir Linux Düğümünü Geçirme {#migrating-an-existing-linux-node}

Bağlaşık (coupled) bir arka plan servisi, kendi uygulama süreçlerinin sahibidir. Bağımsız sistem servislerine ilk geçişi, kontrollü bir uygulama yeniden başlatması gerektirir. Sonraki **backend** değiştirmeleri sahibi, uygulama PID'lerini ve çalışma zamanı bağımlılık bağlamalarını korur. Sahibin kendisini değiştirmek ise yine bir bakım penceresi gerektirir.

O düğümün Node çalıştırılabilir dosyasını ve kurulu bağımlılıklarını kullanarak mühürlü bir kopya hazırlayın. Hiçbir şeyi durdurmadan önce uygulama önyükleme (bootstrap) okuyucularını, operasyonel sağlığı, özel soket izinlerini, yerel denetleyici kimliğini ve kayıtlı ortamı doğrulayın. Eski yapılandırmayı, birim tanımlarını, proje kayıtlarını ve çevrimiçi SQLite yedeklerini kaydedin; çalışan kurulumun yanında yeni sahip/backend birimlerini ve somut bir geri alma (rollback) prosedürünü hazırlayın.

Sahip değişimi ayrıca her iki yönde soğuk uygulama kurtarma kontrolleri gerektirir. Aday ve geri alma sürümleri için gerçek proje kayıtlarına, yapılandırma girdilerine ve seçili arşivlere karşı standart sürüm kabulü çalıştırın. Çalışan bir uygulamanın elinde tuttuğu başlatma tutamacı (launch handle), bu girdiler değiştikten sonra yeni bir sahibin sürümü yükleyebileceğini kanıtlamaz. Tek başına başarılı backend devir kontrolleri bu kurtarmayı nitelendirmez. Bakım penceresinden önce bildirim sapmalarını (declaration drift) çözün; kurtarma sırasında özet doğrulamasını atlamayın.

Önyükleme alt süreçleri ve havuzlar uygulamanın bildirilen `cwd` dizinini kullanır; bu yoksa proje dizinine geri döner. Kalıcı dosyalar oraya veya açıkça yapılandırılmış bir veri dizinine aittir, asla mühürlü sahip çalışma zamanına değil. Bu sınırı gerçek alt süreçlerle doğrulayın; değişmemiş bir paket özeti, kurulu bir çalışma zamanı ağacına yapılan beklenmedik yazmaları mazur göstermez.

Mevcut örnek hesabını, ana dizinini ve uygulama bağımlılık bağlamalarını koruyun. Root sahipliğindeki eski bir kurulumu başka bir hesaba geçirmek ayrı bir geçiş işlemidir: uygulama dosyalarını, kimlik bilgilerini ve konteyner erişimini etkileyebilir. Otomatik `service install --prepare` akışı, yeni sistem kurulumları için root olmayan bir hesap gerektirmeye devam eder. Root sahipliğindeki mevcut bir örneğin yönetici tarafından incelenen geçişi, bu kimliği ve özel kontrol yollarını açıkça korumalıdır; ikinci bir arka plan servisine veya paylaşılan soketlere izin vermez.

Onaylanan bakım penceresi sırasında dosya izlemeyi devre dışı bırakın, uygulamaları zarifçe (gracefully) durdurun, süreçlerinin sonlandığını doğrulayın ve ardından eski arka plan servisini emekliye ayırın. Yerleşik yürütmeyi (resident execution) etkinleştirin, mühürlü çalışma zamanını seçin ve bağımsız olarak denetlenen iki servisi kurun. Sahibi backend'den önce başlatın. Başka bir düğüme geçmeden önce orijinal uygulama envanterini, operasyonel sağlığı, hazır kurtarma sertifikasını, ayrı yerel cgroup'ları ve kalıcı günlük teslimatını onaylayın.

Süreç başlangıcını ve alan hazır olma (domain readiness) durumunu ayrı planlayın. Bir akış işleyicisi, tam bir gözlem penceresini yeniden oluştururken çevrimiçi olabilir; sağlıklı bir bağlantı veya çalışan bir PID, çıktılarının kullanılabilir olduğunun kanıtı değildir. Kabul bütçesini iş yükünün gerçek veri gereksinimlerine, başlangıç gecikmesine ve örnekleme ritmine göre belirleyin. Örneğin, beş dakikalık bir girdi penceresi sınırda ek bir tam dakika gerektirebilir. Genel bir dört dakikalık sağlık zaman aşımı, gereksiz bir geri almayı zorlar ve bu girdide ikinci bir boşluk yaratır.

Bekleyen en son kontrolü, nedenini ve geçen bekleme süresini kaydedin. Daha sonraki başarılı bir bağlantı, tanıda daha önceki bir soket hatasının yerini alır; gerçek engel alan sağlığı olduğunda o eski hatayı raporlamayın. Orijinal sağlık sonucunu koruyun ve bu kontrol geçene kadar bağımlı çıktıları bekletin. Asla tamlık uydurmayın, kaçırılan bir tahmini yeniden oynatmayın veya bir veri penceresi uyarısını temizlemek için sağlıklı bir toplayıcıyı art arda yeniden başlatmayın. Geri alma doğrulamasına da aynı hazır olma gereksinimlerini dahil edin. Çalışma zamanı geri yüklemesi başarılı olmuş ancak veri hazır olma durumu bekliyorsa, bu durumları ayrı ayrı raporlayın ve bakım kaydını kapatmadan önce kurtarmayı doğrulayın.

Geri alma işlemi servis sahipliğini, yapılandırmayı ve korunan çalışma zamanını geri yükler. Öncelikle yeni sahibin ve onun uygulama süreçlerinin durduğunu kanıtlamalıdır. Yeni yazılan günlükleri, çoğaltma onaylarını ve uygulama verilerini koruyun: geçiş öncesi bir SQLite anlık görüntüsünü bunların üzerine geri yüklemeyin. Tanılama için başarısız geçişin çalışma zamanı ve yürütme günlüklerini saklayın.

Uzak uygulama dağıtımı; seçili çalışma zamanı, yerel guardian üst süreci ve ayrı sahip/backend cgroup'ları aracılığıyla yerleşmiş, mühürlü bir yönetilen backend'i tanır. Eski bir seçim veya uyuşmayan bir süreç reddedilir. Bağlaşık `fleet upgrade` iş akışı, herhangi bir uygulamayı durdurmadan veya yeniden bağlamadan önce bağımsız olarak denetlenen bir düğümü reddeder. Kayıtlı uzak yönetilen backend'ler için `fleet rollout`, yerel denetleyici için ise `backend upgrade <sealed-runtime>/packages/0/dist` komutunu kullanın. Uygulamalar tarafından hâlâ başvurulan çerçeve (framework) paketlerini koruyun.

## Mevcut migrasyonlarda sağlama toplamı meta verileri {#checksum-metadata-on-existing-migrations}

Mevcut bir prosedürel migrasyona bildirilmiş bir sağlama toplamı (checksum) eklemek, şema işlemini değiştirmez. Soğuk seçim ve arka uç değiştirme tarafından kullanılan ortak uyumluluk denetimi, bu değişikliği yalnızca tüm migrasyon dosyaları ile klasörleri değişmemişse ve bu sabit sağlama toplamı özellikleri çıkarıldıktan sonra kayıt defterinin çalıştırılabilir sözdizimi birebir aynıysa kabul eder. Adlar, sıra, içe aktarılan `up`/`down` bağlamaları ve SQL migrasyon referansları değişmeden kalmalıdır. Dinamik girdiler, değiştirilmiş gövdeler, kancalar (hooks), ek ifadeler ve halihazırda bildirilmiş bir sağlama toplamının değiştirilmesi reddedilir. İnceleme, kayıt defterlerini içe aktarmadan veya migrasyon kodunu çalıştırmadan ayrıştırır.

Daha eski bir guardian, kayıt defterinin tamamını bayt bayt karşılaştırmaya devam eder. Aday CLI, herhangi bir boşaltma (drain) işlemi yapmadan önce bu kısıtlamayı açıklar. Seçili arka ucu, yürütme sahibini (execution owner) ve uygulama süreçlerini koruyarak `migrationChecksumMetadata: 1` özelliğine sahip bir guardian kurmak için [mevcut guardian geçişini](#updating-the-guardian) kullanın. Ardından `backend upgrade --check` komutunu ve gözden geçirilmiş arka uç geçişini tekrarlayın. Bu işlem yürütme sahibi değişimi gerektirmez; diğer sahip yeteneği değişiklikleri ayrı bir bakım işlemi olarak kalır.

Bu uyumluluk denetimi tarafından hiçbir migrasyon geçmişi satırı yeniden yazılmaz veya devralınmaz. Orijinal yürütme zamanları dahil olmak üzere geçmişteki null sağlama toplamları bilinmiyor olarak kalır. Daha eski bir kayıt defterine geri alma (rollback), sağlama toplamı bildirimlerini kaldırabilir ancak veritabanına kaydedilmiş sağlama toplamlarını hiçbir zaman silmez. Söz konusu eski çalışma zamanı bu bildirimleri doğrulayamayabilir; yeni bir bütünlük kanıtı olarak raporlanmamalıdır. Değiştirilmiş SQL/şema yine aşağıdaki ayrı şema planını gerektirir.

## Uyumlu şema genişletme {#compatible-schema-expansion}

Şema değişiklikleri ve arka uç değiştirme ayrı işlemlerdir. `omnitron backend schema prepare` çalışan master'ın veritabanını okur ve özel bir plan kaydeder; `omnitron backend schema apply` bu planı normal Omnitron migrasyonlarıyla aynı Kysera danışma kilidi (advisory lock) altında uygular veya sürdürür.

Etkin başlatıcı (launcher) bu komutlardan daha eskiyse doğrulanmış adayı doğrudan çağırın: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Bir artifaktı tek başına kurmak onu seçmez veya çalışan başlatıcıyı güncellemez. Başarılı arka uç etkinleştirmesinin ardından kararlı başlatıcı seçilen sürümü kullanır.

Hazırlık öncesinde, mevcut migrasyon kayıt defterini korurken şema genişletme protokolü 1'i destekleyen bir uyumluluk köprüsünü etkinleştirin. Bağımsız servisler için guardian'ı şema planlarını anlayan bir sürüme güncelleyin. Her iki adım da yürütme sahibini ve uygulama süreçlerini korur. Uyumluluk protokolüne sahip olmayan eski bir arka uç reddedilir.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Hazırlık, mühürlü adayı arka uç olarak seçmeden veya çalıştırmadan kurar. Omnitron 0.4.13 itibarıyla, arka uç devriyle aynı güncel sahiplik incelemesini kullanır: veritabanı incelenirken bilinen, yerel olarak sahip olunan bir yedekleme devam edebilir. Bu inceleme ne yedeklemeyi iptal eder ne de kurtarmayı onaylar. Şemanın uygulanması yine de güncel bir boşta kurtarma sertifikası (idle recovery certificate) gerektirir; tek başına hazırlık hiçbir DDL işlemine yetki vermez. Plan; her iki tam çalışma zamanı karmasını (hash), örneği (instance), gerçek PostgreSQL veritabanı ve şema kimliğini, değişmemiş migrasyon gövdelerini, sıralı kayıt defterini, tam yeni sağlama toplamlarını, mevcut geçmişi ve korunan yürütme sahibini tanımlar. Hiçbir veritabanı parolası içermez. Yalnızca adayın gözden geçirilmiş politikasında geriye dönük uyumlu genişletmeler olarak açıkça bildirilen migrasyonlar nitelik kazanır. Tek başına yeni bir dosya adı yeterli değildir. Yayımlanan 0.4.13 politikası çoğaltma alındı sonuçlarını, metrik geçmişini, küme kiralamalarını (cluster leases) ve null atanabilir ardışık düzen kabul kayıtlarını (pipeline admission records) kapsar. Her aday desteklediği genişletmeleri `schema-expansion-policy.ts` içinde bildirir. Çalışma zamanı geri alması, eklenen sütunları ve verilerini korur. Gözden geçirilmiş istekleri veya kurtarma geçmişini silmek için yıkıcı bir down migrasyonu çalıştırmamalıdır. Korunan geri alma çalışma zamanını genişletilmiş şemaya ve herkese açık DTO projeksiyonuna göre doğrulayın.

Uygulama (apply), canlı örneği ve seçimi yeniden doğrular. DDL çalıştırmadan **önce** tam uyumluluk alındısını kalıcı olarak yayımlar, ardından Kysera'nın kilitli bağlantısı üzerinde geçmişi tekrar kontrol eder. Veritabanı kilidi alma süresi kilit başına beş saniye, tekil ifadeler ise altmış saniye ile sınırlandırılmıştır; engellenmiş bir veritabanı sınırsız bir şema beklemesine yol açmak yerine hata üretir. Bir koordinatör kesintisi onaylanmış bir planı yarım bırakabilir: aynı `apply` komutunu yeniden çalıştırın. İşlenmiş (committed) eklemeler kaydedilmiş sağlama toplamları sayesinde tanınır ve yeniden yürütülmez. İlgisiz geçmiş değişiklikleri, kayma (drift), eksik tanımlar veya farklı bir veritabanı işlemi durdurur.

Arka plan süreci (daemon) günlüğü artık Kysera'nın null atanabilir sağlama toplamı sütunu aracılığıyla yeni içerik sağlama toplamlarını saklar. Mevcut adlar, zaman damgaları ve bilinmeyen eski sağlama toplamları değişmeden kalır; bu işlem eski kaynakları geriye dönük olarak doğrulamaz. Salt okunur inceleme bu sütunu hiçbir zaman oluşturmaz. Migrasyon kurulumu sırasında Kysera mevcut kilidini elinde tutarken sütunu ekler. Dağıtılmış günlük ve kilit kimliği korunur.

Bir uyumluluk çalışma zamanı, gelecekteki migrasyon geçmişini yalnızca özel bir alındı kendi değişmez artifaktı, orijinal migrasyon gövdeleri, veritabanı kimliği ve gözlemlenen her gelecek sağlama toplamı ile eşleştiğinde kabul eder. Bu aynı zamanda bir migrasyon işlendikten sonra koordinatörün planı tamamlandı olarak işaretlemeden önce sonlanması durumunda yapılan soğuk yeniden başlatmayı da destekler. Bilinmeyen veya sağlama toplamı olmayan gelecek satırları reddedilir. Bir uyumluluk çalışma zamanı sahip olmadığı migrasyonları geri alamaz.

`d52ccdde` içeren derlemelerde **Linux storage degraded** uyarısı, master üzerinde `018_host_storage_alert` PostgreSQL migrasyonunu ve SQLite düğümleri üzerinde `002_host_storage_alert` migrasyonunu ekler. Genişletme öncesinde, yerel olarak üretilen uyarıları kimliği doğrulanmış bir düğümden alınan olaylardan ayırt edebilen uyumlu bir arka uç çalıştırın. Omnitron korunan yazıcıyı (writer) ve tam migrasyon gövdesini doğrular. Kökeni belirlenemeyen önceki bir olay, geçmişte doğrulanmamış olarak kalır. Master, yerel alındısında yeni şemayı her iki mühürlü çalışma zamanına da bağlar. Bir SQLite düğümü kendi migrasyonunu başlangıçta uygular ve yerel geçmişi bozulmadan bu uyumlu arka uca geri dönebilir.
[Ana bilgisayar depolama tanılaması](./diagnostics.md#host-storage-health)

Korunan köprüye dönmek için `backend upgrade <bridge-dist> --schema-plan <same-plan>` komutunu kullanın. Şema genişletilmiş olarak kalır. Hem yükseltme hem de geri alma, uygulanan planı ve veritabanını yeniden doğrular; `--schema-plan` genel bir uyumluluk geçersiz kılma (override) parametresi değildir. Geri alma gereksinimi devam ettiği sürece planı, alındıyı, alındı dizinini ve her iki mühürlü sürümü de saklayın.

Omnitron 0.4.13 itibarıyla, durdurulmuş bir yönetilen örnek aynı uygulanmış kanıtı kullanarak kurulu bir çalışma zamanını seçebilir:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Veritabanı, özel yönetilen ortam aracılığıyla incelenir. Orijinal geri alma ikili dosyası (binary) sabitlenmiş olarak kalır; düzeltilmiş bir aday, hedefin eksiksiz master ve düğüm migrasyon ağacını korumalıdır. Yayımlanmış onay, veritabanı kimliği, kayıt defteri sırası, sağlama toplamları ve geçmiş yeniden doğrulanır. İnceleme salt okunur PostgreSQL oturumları kullanır. Herhangi bir DDL veya yeni onay ima edilmez. Normal durdurulmuş servis gereksinimi ve altyapı incelemesi geçerliliğini korur. Gözden geçirilmiş bilinmeyen bir yedekleme gibi diğer kalıcı biçimler, SQL şeması uyumlu olsa bile daha eski bir arka ucu bağımsız olarak yasaklayabilir.

Uygulama düzeyinde bir geri alma sonrasında, eklemeli (additive) şema halihazırda işlenmiş olabilir. **Birebir aynı migrasyon tanımlarına** sahip düzeltilmiş bir aday için, korunan ve uygulanmış plandan yeni bir bağlama hazırlayın:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Hazırlık; orijinal mühürlü çalışma zamanlarını, veritabanı kimliğini, kayıt defteri sırasını, migrasyon gövdelerini, sağlama toplamlarını ve eksiksiz yürütme geçmişini doğrular. Orijinal taban çizgisini (baseline) korur; eski bilinmeyen sağlama toplamları bilinmiyor olarak kalır. Yeni bağlamayı uygulamak aynı migrasyon kilidini alır ve gözden geçirilmiş genişletme zaten tamamlanmış olduğunda hiçbir DDL işlemi gerçekleştirmez. Tamamlanmamış bir planın önce sürdürülmesi gerekir; yeni bir migrasyon, değiştirilmiş geçmiş veya yabancı bir geri alma çalışma zamanı reddedilir. Orijinal plan ve alındı denetim ve geri alma için erişilebilir kalır.

Bu iş akışı şu anda master PostgreSQL genişletmelerini kapsar. Yerel düğüm SQLite geçişleri, yıkıcı şema değişiklikleri, sıra değişiklikleri ve dağıtılmış migrasyon gövdelerinde yapılan düzenlemeler ayrı bir kullanıma sunma (rollout) gerektirir. Hiçbir herkese açık Console uç noktası şema planlarını veya yerel artifaktları çalıştıramaz.

## Guardian'ı güncelleme {#updating-the-guardian}

`omnitron backend guardian`, guardian'ı backend seçimi ve yürütme sahibinden (execution owner) bağımsız olarak yönetir. Desteklenen kullanıcı servisleri ve uygun root sahipli Linux sistem servisleri için `omnitron backend guardian prepare` bir plan kaydeder ve `omnitron backend guardian apply` bu planı uygular veya sürdürür:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

`guardian prepare` komutuna `packages/0/dist` alt dizinini değil, mühürlenmiş çalışma zamanı (sealed runtime) kökünü geçirin. Söz konusu derlenmiş dizin `backend upgrade` için girdidir; guardian yükleyicisi kendi dosyalarını çalışma zamanı bildiriminden (runtime manifest) çözer. Gözden geçirilmiş geri alma (reviewed rollback), bu sürümler farklı olduğunda her rolün kayıtlı yapıtını kullanır.

`--check` seçeneğini sağlayan bir yönetim çalışma zamanı kullanın. Bu seçenek, hazırlanmış planı okur ve geçişi başlatmadan seçili backend'i, sahibi (owner), envanteri, bekleyen işlemleri, yerel birimi (native unit) ve Linux durdurma sınırını yeniden denetler. Onaylamadan önce `phase: prepared` ve `checked: true` durumlarını gözden geçirin. Tamamlanmış bir plan, `checked: false` ile önceki alındısını (receipt) döndürür; bu güncel bir hazırlık denetimi değildir. Uygulama (apply) adımı, denetimleri kurulum kirası (installation lease) altında tekrar gerçekleştirir.

Mevcut kanıtları gözden geçirdikten sonra, aynı planı ayrı olarak uygulayın.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Yüklü başlatıcı (launcher) bu komutlardan daha eskiyse, adayın `node` yürütülebilir dosyasını ve `packages/0/dist/cli/omnitron.js` dosyasını doğrudan çağırın. Hazırlık aşaması mühürlenmiş yönetim çalışma zamanını doğrular ve kurar, yüklü birim dosyasını ve mevcut sahip/uygulama kimliklerini kaydeder ve özel bir plan oluşturur. Servisleri durdurmaz. Kayıt, kurtarma için özgün gözetim (supervision) yapılandırmasını ve birimini içerir; içeriğini yayımlamayın.

Hizmet veren backend, genel soket yolunu kimlik doğrulamalı özel kontrol servisi aracılığıyla sağlar. Bu yapılandırmayı okumak bir kurtarma sertifikası gerektirmez. `backupHandoffProtocol: 1` ile plan ayrıca geçişin iptal edebileceği, yerel olarak sahiplenilmiş tam yedekleme girişimlerini de kaydeder. Hazırlık ve `--check` yalnızca bu işlemleri denetler. Geri yüklemeler (restores), bilinmeyen sonuçlar ve doğrulanmış yerel sahipliği olmayan işlemler engelleyici (blocker) olarak kalır.

Uygulama adımı, gözden geçirilmiş referansları olağan backend devrine (handoff) iletir. Hazırlamadan önce ve eski guardian'ı emekliye ayırmadan önce dondurulmuş kontrol noktasına (frozen checkpoint) karşı bir kez daha, geçiş seçili backend yapıtını ve benimseme (adoption) sözleşmesini yeniden doğrular. Hâlihazırda tamamlanmış bir girişim yeniden oynatılmadan gözlemlenir; yeni veya değişmiş bir etkin girişim ise yeni bir plan gerektirir. Onaylanan yedeklemeler boşaltıldıktan (drain) sonra backend katı kontrol noktasını alır ve bir etkinleştirme niyeti (activation intent) kaydeder. Omnitron ancak bundan sonra guardian'ın yerel işletim sistemi işini durdurur, birimini ve özel yapılandırmasını değiştirir ve yeni guardian'ı başlatır. Mevcut backend sürümü yeni bir denetleyici dönemiyle (controller epoch) geri yüklenir. Sahip (owner) ve uygulama süreçleri kendi ayrı işlerinde kalır. Backend kontrolü geri yüklenirken CLI ve Console istekleri duraklatılır.

Hazırlık yanıtı kaybolursa plan, plan kimliğini, çalışma zamanı özetini (hash), PID'yi, seçim revizyonunu, denetleyici iznini (controller grant) ve yapılandırma özetlerini (abort durumunda temizlenir) sabitleyen kalıcı bir SHA-256 `prepareBinding` ile `preparing` durumunda kalır. Aynı plana devam ederken özgün denetleyici biletini (controller ticket) ve eşleşen bağlamayı (binding) gözlemlemek gerekir; onaylanmamış bir hazırlığı asla tekrarlamaz veya eksik bir yanıttan başarı çıkarımı yapmaz.

Bir plan gözden geçirme beklerken bir havuz (pool) bir işçiyi (worker) geri dönüştürebilir. Salt okunur denetim, emekliye ayırmadan önce değişmiş bir envanteri reddederse yeni bir plan hazırlayın ve yeni PID ile envanter kanıtlarını gözden geçirin. Eski alındıyı saklayın. Geçiş başladıktan sonraki bir değişiklik, özgün aşamanın ve kontrol noktasının incelenmesini gerektirir.

Plan devam ettirilebilir niteliktedir: bir koordinatör kesintisinden sonra aynı `apply` komutunu çalıştırın. Değişmiş birimleri, farklı bir sahibi, değişmiş uygulama envanterini veya çakışan bir etkinleştirmeyi reddeder. Tamamlanmış bir plan, başka bir süreç başlatmadan özgün alındısını döndürür; güncel durum için `omnitron backend status` kullanın. Önceki bir guardian'a dönmek için, saklanan mühürlenmiş çalışma zamanına yönelik yeni bir plan hazırlayın. Veritabanı göçü (migration) gerçekleştirilmez ve backend aday uyumluluk denetimleri yürürlükte kalır.

Guardian değişimi, kullanıcı launchd/systemd servislerini ve yüklü, bağımsız olarak durdurulabilen bir birime sahip root sahipli Linux sistem servislerini destekler. Sistem kapsamı için hazırlık; yüklü birimi, yürütülebilir dosyasını, durdurma yayılımını (stop propagation), kancaları (hooks) ve ek yapılandırma dosyalarını (drop-ins) denetler. Uygulama bu özellikleri yeniden denetler ve birimin hesabını, ortamını ve çalışma dizinini korur. Çitlenmiş filo devrinden (fenced fleet handoff) önceki kurulumlar için ayrı bir guardian planı hazırlayıp gözden geçirin. Yürütme sahibinin (execution owner) çalışma zamanını güncellemek hâlâ bir uygulama bakım penceresi gerektirir.

Linux'ta, tüm guardian cgroup'u yalnızca kayıtlı guardian'ı ve backend'i içermeli ve içinde işgal edilmiş alt süreçler (occupied descendants) bulunmamalıdır. Bir ret durumunda göreli grup ile beklenen/gözlemlenen PID'ler, donmuş veya belirsiz grup durumundan ayrı olarak raporlanır. Bir sağlık denetimi, kök grupta kısa süreliğine başka bir süreç başlatabilir. Hazırlık sırasında, her iki özgün süreç de mevcut olduğunda Omnitron tam denetimler arasında 1,5 saniyeye kadar bekleyebilir. Aynı süreç ömürlerini doğrular ve planı yalnızca fazladan süreç ayrıldıktan sonra kabul eder. Ret devam ederse raporlanan PID'leri inceleyin. Eksik bir süreç, işgal edilmiş bir alt süreç veya belirsiz bir grup durumu denetimi başarısız kılar. Gözden geçirme ve uygulama, birimi durdurmadan önceki denetim de dâhil olmak üzere mevcut kapsamı derhâl denetler.

Çekirdek, `cgroup.procs` dosyasını sırasız bir süreç kümesi olarak tanımlar ve okuma sırasında bir PID'yi tekrarlayabilir. Okuyucu, ek veya eksik süreçlerin katı reddini korurken sıralamayı ve tekrarlanan girdileri normalleştirir. Süreç ömürleri, yürütülebilir dosya kimlikleri ve cgroup üyeliği bağımsız olarak iki kez denetlenir; normalleştirme bu denetimlerden feragat etmez. Bkz. [Linux cgroup v2 arayüzü](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Kurtarma kontrol noktası izleyicisi (recovery checkpoint monitor), meşgul bir anlık görüntüyü (busy snapshot) 250 ms sonra bir kez yeniden dener. Bu, ortak bir beş saniyelik periyodun aynı fazında kısa bir metrik boşaltma işleminin tekrar tekrar örneklenmesini önler. Meşgul bir sahip hiçbir zaman sertifikalandırılmaz: denetleyici nesli (controller generation), devam eden işlemler ve sahiplik revizyonu hâlâ uyuşmalıdır. Sürekli meşgul durum `pending` olarak kalır ve izleyiciyi durdurmak zamanlanmış yeniden denemeyi iptal eder.

## Sahip kapatma sınırları {#owner-shutdown-boundaries}

Sahip (owner) güncellemesi, backend devrinden (handoff) ayrı bir bakım işlemidir. Uygulamaları özel sahip kontrol servisi aracılığıyla boşaltın (drain), PID'lerinin çıkış yaptığını doğrulayın, zarif sahip kapatması (graceful owner shutdown) isteyin ve yerel servisi kaldırmadan (unload) veya değiştirmeden önce kalıcı temiz alındısını bekleyin. Zaman aşımı başarısız bir geçiştir; ikinci bir sahip başlatmayın veya sonraki ana bilgisayara (host) geçmeyin.

Yeni systemd sahip birimleri, cgroup'larını ve `Restart=no` ayarını korurken `SendSIGKILL=no` kullanır. Bir durdurma zaman aşımı, çözülmemiş süreçleri açık kurtarma (explicit recovery) için bırakır; zorla sonlandırmaya (forced kill) yetki vermez. Mevcut yüklü birimler, gözden geçirilmiş bir birim güncellemesine kadar eski ayarlarını korur. launchd kendi sonlu işletim sistemi zaman aşımını korur: sonsuz bir sistem kapatma zaman aşımı ayarlamak yerine, işini kaldırmadan (unload) önce özel zarif kapatmayı tamamlayın.

Sahip, kapatma aşamalarını (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`) günlüğe kaydeder. Uygulama durdurma hataları, son süreç yöneticisi sonlandırma girişimini atlamaz. Herhangi bir başarısız uygulama durdurma, yönetici boşaltma, sonlandırma veya kalıcılık adımı temiz bir alındıyı engeller; tekrarlanan kapatma çağrıları bu başarısız sonucu korur. Yerel PID ömürleri ve boş süreç grupları yine de bağımsız olarak doğrulanmalıdır. Genel uygulama `stopAll` çağrısı yöneticiyi kullanılabilir durumda bırakır; yalnızca sahip/yaşam döngüsü (owner/lifecycle) uç kapatmasını gerçekleştirir. Temiz olmayan (unclean) bir alındıyı ve yerel günlüğü (journal) saklayın. Kurtarma; kayıtlı sahip ömrü, durdurulmuş uygulama envanteri ve boş işletim sistemi süreç grupları hakkında kanıt gerektirir; yalnızca bir alındıyı değiştirmek asla kanıt değildir. Açık bir mutabakat (reconciliation) kaydederken bu kanıtları ve özgün alındıyı saklayın.

Açık çökme mutabakatı (explicit crash reconciliation), macOS üzerinde launchd'yi ve Linux üzerinde systemd sistem servislerini destekler. CLI, ayrı olarak onaylanmış bir boşaltmadan (drain) önce yerel gözlemi mühürler, ardından tek kullanımlık bir onay (acknowledgment) vermeden önce bunu tekrar doğrular. Hazırlık, kayıtlı tüm önceki sahip kimliklerinin gittiğinin kanıtlanmasını ve canlı bir sahip soketinin olmamasını gerektirir. Hayatta kalan bir backend/guardian ve soketi mühürlü envanterde kalır; gözden geçirilebilir bir plan hazırlamayı engellemezler. Onaydan önce, kayıtlı tüm uygulama süreçleri ve soketleriyle birlikte durdurulmaları gerekir. Hazırlık asla bir boşaltmaya yetki vermez veya yeni bir sahip başlatmaz. Yedek sahip, aynı kanıtları devralınan tanımlayıcılı bir çekirdek kilidi (macOS'ta `lockf`, Linux'ta `flock`) altında denetler. Yardımcı çıkışı kilidi Node tarafından tutulur hâlde bırakır; süreç ölümü ise eski kilit dosyası silinmesine gerek kalmadan kilidi serbest bırakır. Özgün temiz olmayan alındı bozulmadan kalır ve kalıcı bir tüketim kaydı, kesintiye uğramış onay yayımlaması boyunca yeniden oynatmayı (replay) önler.

macOS kanıtları; launchd etki alanını (domain) ve önyükleme oturumu (boot-session) UUID'sini, PID doğum kimliklerini (birth identities), gözlemlenen alt süreçleri, tutulan süreç gruplarını ve yürütme dizini Unix soketlerini bağlar. Node olmayan işçileri (workers) de içerir. Ana bilgisayar ve süreç ömrü çitleri (fences) kararlı `kern.bootsessionuuid` değerini paylaşır; değişen eski `kern.boottime` metni asla bir yeniden başlatma kanıtı değildir. Kirli bir eski (legacy) alındı korunur ve yalnızca açık mühürlü mutabakat yoluyla geçerli UUID'ye bağlanabilir. Temiz eski kapatma alındıları olağan başlangıç için geçerli kalır; günlük birleştirme (log assembly) karşılaştırılamaz canlı eski yazıcıları (writers) tutar. Süreç doğumları; günlük kurtarma, yerel sahip kanıtları ve yayılım (rollout) koordinasyonu için tek bir ortak kimlik sözleşmesi üzerinden UTC olarak toplanır. Eski yerel saat kimliği, PID'si hayatta olduğu sürece belirsiz kalır; gözlemci saat dilimini değiştirmek süreç ölümünü kanıtlayamaz veya bir güncelleme çitini kaldıramaz. Yeni macOS kurtarma planları protokol 2'yi kullanır; bu nedenle daha eski kurtarma araçları UTC kimliğini yanlış yorumlamak yerine bu planları reddeder. Böyle bir plan için güncel kurtarma aracını ve sahibi kullanın; eski bir sahip, ayrı olarak gözden geçirilmiş uyumlu bir kurtarma prosedürü gerektirir. Yayılım günlükleri, daha eski backend'lerin geri alma sırasında canlı bir yazıcıyı ihtiyatlı olarak koruyabilmesi için kanonik ömrün yanında boş (null) bir eski doğum alanı tutar. Linux cgroup'larının aksine süreç grupları, gözlemden önce ayrılmış (detached) ve üst süreci değişmiş (reparented) kayıt dışı bir süreci ortaya çıkaramaz. Kayıtlı tam kohortu sağlayın ve boşaltmayı bağımsız olarak denetleyin; eksik yerel gözlemler kurtarmayı reddeder. Kurtarma asla süreçlere sinyal göndermez veya tanıtıcılarını (handles) benimsemez. Bkz. [CLI kurtarma prosedürü](./cli.md#recover-after-an-execution-owner-crash).

## Sahip günlük yönlendirmesini değiştirme {#changing-owner-log-routing}

Güncel Omnitron tarafından oluşturulan bir launchd birimi, yapılandırılmış stdout'u stderr ile birlikte korur; systemd ise yerel günlüğü (journal) kullanır. Yollar ve saklama sınırları için [sahip ve gözetmen günlükleri](./observability.md#owner-and-supervisor-journals) bölümüne bakın. Önceden oluşturulmuş launchd birimleri hâlâ `StandardOutPath=/dev/null` içerebilir.

Yalnızca günlüğe kaydetmeye yönelik bir düzeltme için tam sahip çalışma zamanını, Node yürütülebilir dosyasını, argümanları, ortamı ve yeniden başlatma ilkesini koruyun. Yüklü birimi yedekleyin ve yalnızca stdout hedefini değiştirin. İşi kaldırmadan (unload) önce geri almayı hazırlayın: diskteki bir plist dosyasını tek başına değiştirmek canlı sahibin stdout'unu onarmaz. Backend'i ve sahibi zarifçe durdurun, temiz sahip kapatma alındısını doğrulayın, düzeltilmiş işi yeniden yükleyin, ardından backend'i ve tam uygulama envanterini geri yükleyin. Yeni JSON kayıtlarının ve stderr'in hedefe ulaştığını onaylayın. Başlatma veya uygulama sağlığı başarısız olursa aday işleri zarifçe durdurun ve kaydedilen birimi aynı sabitlenmiş çalışma zamanıyla yeniden yükleyin. Veritabanlarını ve deney verilerini koruyun; yeni yazmaların üzerine eski bir veritabanı anlık görüntüsünü geri yüklemeyin. Belirsiz bir sahip kapatması otomatik bir ikinci sahip değil, mutabakat gerektirir.

## Uzun ömürlü RPC istemcileri {#long-lived-rpc-clients}

Backend, kopan bir özel soketin ardından yerleşik yürütme sahibine de yeniden bağlanır. Her bağlantı soket sahipliğini ve izinlerini yeniden denetler; ardından elde tutulan olay imleçlerini, onayları veya mutasyonları göndermeden önce sahip kimliğini doğrular. Farklı bir sahip hiçbir zaman otomatik olarak devralınmaz. Gözlem yoklaması, dört saniyelik istek zaman aşımına sahip kendi aktarımını kullanır; yavaş bir izleme isteği terk edilmiş yoklamaların birikmesine yol açamaz veya uzun süren bir uygulama işlemini kesintiye uğratamaz. Bir onay hatası, gözlem hatasından ayrı bir tanılama kaydı üretir. Her ikisi de ilgili işlem başarılı olduktan sonra çözülür.

Eşzamanlı gözlem istekleri aynı bekleyen işlemi paylaşır. Yeniden oynatmanın etkinleştirilmesi, halihazırda periyodik bir yoklama çalıştığı için erken dönmek yerine kalıcılık ve onay dahil olmak üzere o işlemin tamamlanmasını bekler. Başarısız bir yazma veya onay yine de sahip günlüğünde kayıt bırakır ve teslimat tanılama kaydını tetikler; bir gözlemin tamamlanması tek başına kalıcı teslimatın kanıtı değildir.

`createDaemonClient()` tarafından döndürülen istemciler ve filo TCP istemcisi, bir backend bağlantısı koptuktan sonraki ilk çağrıda yeniden bağlanır. `client.service(name)` ile elde edilen servis tutamaçları kullanılabilir kalır: her çağrı, servisi geçerli bağlantı üzerinden çözümler. Keşif, serileştirme, uzak özellikler ve akış aktarımı hâlâ Netron sorumluluğundadır.

Tekrarlanan veya eşzamanlı `Netron.connect(address)` çağrıları, söz konusu örnek üzerinde tek bir kalıcı eş paylaşır. Açık bir değiştirme, zamanlanmış eski bir yeniden bağlanmayı iptal eder. Ayrı kimlikler veya bağımsız sahipliğe sahip bağlantılar, benzersiz kimliklere sahip ayrı Netron örnekleri gerektirir.

İkili aktarım el sıkışmalarının sınırlı bir yaşam süresi vardır. Bağlantı kesilmesi tamamlanmamış bir bağlantıyı anında reddeder; Netron'un durdurulması bekleyen el sıkışmaları ve yeniden bağlanma zamanlayıcılarını iptal eder. Önceki bir bağlantıdan gelen gecikmiş bir kopma olayı, aynı kimliğe sahip yedek eşi kaldıramaz.

Bağlantı koptuğunda halihazırda gönderilmiş olan bir çağrı, `pendingPacketId` bilgisini içerecek şekilde anında `TransportLostError` ile reddedilir. Bu bir istek zaman aşımı değil, sonucu bilinmeyen bir durumdur. **Hiçbir zaman otomatik olarak yeniden oynatılmaz:** yanıtın eksik olması, bir mutasyonun işlenmediğini kanıtlamaz. İsteği yeniden gönderip göndermemeye karar vermeden önce işlem kimliğini veya güncel durumu inceleyin. Eski bağlantıya ait canlı akışlar ve referanslar, tüketicileri tarafından yeniden açılmalıdır.

Düzenli bir devir sırasında, kabul edilmiş işler boşalırken yeni istekler ve görevler açık bir `SHUTTING_DOWN` reddi alır. Zorla kesilen bir bağlantı yine de bir yanıtın ulaşılamaz kalmasına yol açabilir. Kalıcı günlük ve metrik teslimatı ayrı bir protokoldür: günlükler/giden kutuları, veritabanı işlemesi onaylanana kadar özgün kimlikleri saklar; böylece kaybolan onaylar güvenle yeniden oynatılabilir. Bkz. [yakalama, kalıcılık ve yeniden oynatma](./observability.md#capture-persistence-and-replay). Genel RPC çağrıları, canlı akışlar ve rastgele olay işleyicileri, aktarım katmanındaki bir yeniden bağlanma ile kalıcı teslimat garantisi kazanmaz.

Backend değişimine güvenmeden önce uzun ömürlü tüketicileri bu istemciye güncelleyin. Backend'i güncellemek, başka bir süreçte halihazırda yüklenmiş olan istemci kodunu değiştiremez; ham bir servis vekilini tutmaya devam eden eski tüketicilerin güncellenmiş bağımlılıkla ayrı ve kontrollü bir şekilde yeniden başlatılması gerekir. Özellikle kayıtlı çalışma zamanı bütünlük denetimlerine sahip uygulamalar için bu bağımlılığı backend'den bağımsız olarak sabitleyin.

## Kısa ömürlü soket yoklamaları {#short-lived-socket-probes}

Titan PM, eski Unix soket dosyalarını kaldırmayı değerlendirmeden önce kontrol eder. Canlı bir bağlantı, ilk sunucu karşılamasına, EOF'a veya 250 ms'lik sınırlı süre dolana kadar açık kalır; yalnızca eski ve sahipsiz bir yol üzerinde açık bir `ECONNREFUSED` alınması dosyanın kaldırılmasına izin verir. Bu sayede, backend başlatılırken elde tutulan bir uygulamanın karşılamasını göndermesinden hemen önce bağlantının kapatılması önlenir.

Netron ayrıca bağlantı kapandığında gönderilmemiş bir karşılamayı iptal eder ve yazma sonucunu gözlemler. El sıkışma öncesi beklenen bir kapanma bir hata ayıklama olayıdır; açık bir bağlantıdaki yazma hatası ise `connectionId`, aktarım bilgisi ve `phase: handshake` içeren bir hatadır. Tüm aktarım yazma hatalarını bastırmayın: başarısız bir uygulama RPC'si kendi teslimat değerlendirmesini gerektirir.

## Kesintiye uğramış işlem {#interrupted-operation}

Harekete geçmeden önce özgün komutun hatasını ve özel yürütme dizinini kontrol edin. Kontrol noktası içeriklerini asla yazdırmayın veya yayımlamayın: çözümlenmiş yapılandırmayı ve ortam değişkenlerini içerirler.

| Durum | Eylem |
| --- | --- |
| Genel RPC kapalıyken salt okunur durum gerekli | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` komutu durumu değiştirmeden aşamayı, `previousAdoptionChecked` ve `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` veya `unconfirmed`) alanlarını raporlar |
| Hazırlandı, özgün backend henüz emekli olmadı | `omnitron backend abort /absolute/private/handoff-ID.json` komutu onu sürdürür |
| Backend emekli oldu veya aday başarısız oldu; canlı backend yok | `omnitron backend recover /absolute/private/handoff-ID.json` komutu önceki yapıtı yeni bir dönem ile geri yükler |
| Halef hazır, ancak seçim yayımlama kesintiye uğradı | `backend recover` yapıtını, sahibini, dönemini ve envanterini doğrular, ardından mevcut süreci onaylar |
| Geri yüklenen kaynak `ready` yayımlayıp çıktıktan sonra yönetilen macOS kullanıcı `prepared` beklemesi | Onaylanmamış beklemeyi arşivlemek ve aynı sürümle devam etmeye yetki vermek için önce `omnitron --json backend recover --certified-source --check`, ardından `--review <sha256>` çalıştırılır |
| Backend işaretçisi ilgisiz bir canlı sürece veya özgün etkin backend'e ait | Kurtarma devralmayı reddeder; süreci inceleyin veya henüz emekli olmamış bir hazırlığı iptal edin |
| Sahip öldü, envanter değişti veya kontrol noktası bayat | Otomatik kurtarma reddedilir; bakım planlamadan önce gerçek uygulama durumunu uzlaştırın |
| Günlük işlemesi belirsiz | Kurtarma, yeni bir dönem hazırlamadan önce kalıcı izni okur |

Kurtarma kontrol noktaları, proje durumunun sürekli güncellenen bir yedeğini değil, belirli bir değişimi tanımlar. İlgisiz yapılandırma veya uygulama değişikliklerinden sonra yeniden oynatılmamalıdırlar.

Sahip `prepared` durumunda kalırken önceki backend'in sonlandığı yönetilen macOS kullanıcı kurulumlarında, hazırlanmış kaynak kurtarması `preparedSourceRecoveryProtocol: 1` bildiren bir yedek guardian gerektirir. Guardian değişimi, `bootout` ve `bootstrap` arasında hem sonlanmış PID'yi hem de kaldırılmış launchd gözetimini doğrular ve kesintiye uğramış bir adımın sürdürülmesi sırasında asla yinelenen `bootout` veya `bootstrap` çağrıları yapılmaması için `bootstrap` öncesinde `started` kaydını yazar. Kalıcı bir bekleme altında guardian, kaybolan bir onayı yeniden denemek yerine yalnızca işlenmemiş özgün bileti iptal eder ve kalıcı `controllerId` değeriyle tek bir yedek bilet ister.

Bir `preparedSource` devrinde kurtarılan altyapı doğrulanırken, zaman aşımına uğrayarak donmuş bir Docker sağlık yoklaması (`exitCode: -1`) yalnızca aynı kapsayıcı kimliği, `startedAt`, çalışan/sağlıklı durum ve kesin olarak ilerleyen zaman damgaları söz konusu olduğunda daha sonraki başarılı bir yoklama (`exitCode: 0`) ile geçersiz kılınabilir. `omnitron backend installation --recovery` komutu ortam denetimlerini yazıcı denetimlerinden ayırır ve kesin `stateMismatch` kategorilerini (`readiness`, `probe-identity`, `probe-time`, `state` veya `missing`) raporlar. `--certified-source` devamlılığı sırasında işçi havuzu rotasyonuna yalnızca uygulama üyeliği, nesiller, izlemeler ve işçi sayıları eşleştiğinde ve yerel altyapı devralması yeniden doğrulandığında izin verilir.

## Tanılama ve erişim {#diagnostics-and-access}

`omnitron status --json` çıktısı `execution` alanını içerir; `omnitron backend status --json` ise sahip PID/kimliğini, denetleyici dönemini, aşamayı, gözlem yaşını ve engelleyicileri raporlar. Eksik bir sahip bağlantısı uygulama durumunu bilinmez kılar. Backend, bir denetim kanalı arızasından dolayı uygulamaların durduğu çıkarımını yapmaz. `execution.connection` alanı `connected`, `unavailable` veya `owner-changed` durumunu, son başarılı gözlem zaman damgasını ve somut bir hatayı raporlar. Beş saniyeden eski bir gözlem, başarısız bir istek henüz dönmeden önce bile kullanılamaz kabul edilir. Uygulama envanteri okunamıyorsa `omnitron backend status` bağımsız control-status uç noktasını kullanır. Console Ayarlar → Genel aynı bağlantı bilgilerini ve bağımsız gözetim guardian PID'sini gösterir; durum çubuğu elde tutulan uygulama sayılarını bayat olarak etiketler ve backend erişilebilirliğini bağımsız olarak denetler.

Hem sahip hem de backend `df0cf685` içerdiğinde, rutin durum yoklamaları ve devir denetimleri süreç kimliklerini, sağlık durumunu ve olay imleçlerini değiş tokuş eder. Bir uygulamanın son çıktısına yönelik istek, kuyruğu isteğe bağlı olarak okur. Sıralı yükseltme sırasında daha eski bir eş tam envanteri kullanmaya devam eder. Standart `omnitron logs` komutu ise elde tutulan geçmiş dahil olmak üzere yakalanan kayıtları okumayı sürdürür.

Sahibin sınırlı canlı gözlem arabelleği 10.000 olay tutar. Bu arabellek kalıcı günlük arşivi değildir. Güncellenmiş sahip/backend çiftleri tam uygulama kayıtlarını özel bir SQLite günlüğünde yakalar, ardından kesin kimlikleri ve içeriği yalnızca veritabanı işlemesi ve dosya projeksiyonu sonrasında onaylar. `capture: legacy-owner`, canlı günlük iletilerinin 4.096 karakterle kesilebildiği eski uçucu yolu tanımlar; yalnızca backend'i güncellemek bunu onaramaz. Onaylanmamış canlı gözlemler değişim sonrasında yeniden oynatılabilir ve arabellek taşması görünür bir tanılama kaydı olarak kalır. Kalıcı teslimatı canlı arabellekten bağımsız olarak değerlendirmek için [alım durumunu](./observability.md#interpreting-diagnostics) ve çoğaltma makbuzlarını kullanın.

İnsan izleyici, operatör ve yönetici rolleri ile açık ağ gözlemcisi kimliği backend durumunu okuyabilir. Yapıt etkinleştirme için yerel yönetici Unix soketi gerekir. HTTP yöneticileri bu özel denetim adresini alamaz. Netron, çağıranın kimliği için yöntem ilkesini zorunlu kılar. Yerel CLI, Unix soketi üzerinde işletim sistemi tarafından yetkilendirilmiş yönetici kimliğini kullanır. Console ise HTTP ve WebSocket üzerinde oturum açmış hesabı kullanır. Yürütülebilir yapıt yolları yalnızca yerel yönetim arayüzü üzerinden kabul edilir.

Yerel uygulama topolojisi sahibin içinde kalır. Genel backend aktarımları bir güncelleme boyunca yeniden bağlanır. Daemon'ın eski Netron aktarımı üzerinden sunulan uygulama servislerinin doğrudan dış tüketicileri otomatik olarak sahibe yönlendirilmez; yerleşik yürütmeyi etkinleştirmeden önce bu entegrasyonları doğrulayın.

`OMNITRON_HOME=/absolute/instance` testler veya ayrı yapılandırılmış bir örnek için yalıtılmış bir daemon durum dizini seçer. Console kapsayıcıları örneğe özel bir ada ve sahiplik etiketine sahiptir; varsayılan örnek `omnitron-nginx` adını korur. Eski bir kapsayıcının değiştirilebilmesi veya durdurulabilmesi için yapılandırma bağlama noktası üzerinden sahipliğini kanıtlaması gerekir. Console'un etkin olmadığı bir örneğin kapatılması hiçbir zaman bir Console kapsayıcısını kaldırmaz. Uygulama yolları ve yığın altyapısı yeniden eşlenmez; ayrı dinleyiciler ve altyapı yapılandırması hâlâ gereklidir. Bir daemon'ı yalıtmak için kabuğun `HOME` değişkenini değiştirmeyin.

## Yönetilen arka uç filosunu yükseltme {#upgrade-a-fleet-of-managed-backends}

Bağımsız bir denetleyici, bağımsız systemd gözetimine sahip 128 adede kadar kayıtlı uzak Linux sunucusunda bir Omnitron arka ucunu dağıtabilir ve etkinleştirebilir. Tüm hedeflerin sabitlenmiş bir SSH ana bilgisayar anahtarına, sağlıklı bir yürütme sahibine ve `kernelHandoff@1` bildiren bir guardian'a sahip olması gerekir. Denetleyici sunucuları istenen sırada günceller ve etkinleştirme için bir sonraki sunucuya bağlanmadan önce her devir işlemini doğrular. Uygulama süreçleri mevcut sahipleriyle kalır.

Filo planlaması, her düğümde adayın olağan `backend upgrade --check` komutunu çalıştırır. Bu nedenle CLI, Console ve yerel bir yükseltme aynı sahip sözleşmelerini, onaylanmış veritabanı kapsamını ve geçiş uyumluluk kurallarını kullanır. Bağımsız bir worker SQLite kayıt defterini denetler; bir denetleyici veya kayıtlı bir worker ayrıca PostgreSQL kayıt defterini de denetler. Uyumlu sağlama toplamı meta verileri, bunu doğrulayabilen bir guardian gerektirir. Gerçek şema değişiklikleri hâlâ ayrı veritabanı geçişini gerektirir; filo geçişleri uygulamaz veya bir guardian reddini atlamaz. Gözetmen, incelenen planı uygularken aday ve canlı kimlikleri yeniden doğrular.

Daha eski bir guardian için geçişini bakım penceresinden önce yerel Linux üzerinde doğrulayın. Depo test düzeneğini yalıtılmış bir yerel ana bilgisayarda çalıştırın veya tam hizmet veren ve aday commit'ler ile tam hedef Node sürümünü kullanarak **Qualify a managed backend handoff** iş akışını kullanın. Doğrulanmış yerel kaynaklardan yapılan yeterlilik doğrulaması için GitHub ve npm yayımı gerekmez. Sonuç, test edilen tam yapıları ve çalışma zamanı rollerini tanımlamalıdır; yalnızca kapsayıcı (container) tabanlı bir test yerel servis gözetimini doğrulamaz. Test bir uygulama başlatır, guardian'ı değiştirir, sahip kimliğini doğrular ve uygulama istekleri ile günlüklerini denetlerken bir arka uç güncellemesi ile geri almasını (rollback) sınar.
Tam yerel senaryo önce guardian'ı yükseltir, ardından bu guardian altında arka uç değiştirmeyi ve geri almayı, çökme kurtarmasını ve kesintiye uğramış bir koordinatörle guardian geri almasını doğrular. Ayrı `--backend-only` senaryosu kasıtlı olarak özgün guardian'ı korur ve yalnızca bu daha dar işlemi doğrular.

Aynı yerel test düzeneği `--owner-roundtrip` ile bir yürütme sahibi değişimini de doğrular. İncelenen kapsamın tam olarak kendi özel sayaç uygulamasını içerdiğini ve sahip olunan hiçbir kapsayıcı bulunmadığını doğrular, ardından olağan özet değerine (digest) bağlı yığın durdurma işlemini kullanır. Aynı işlem korunan eski arka uç ve adayla da çalışır; bu test düzeneği ayrı altyapı koruma uzantısını doğrulamaz. Eski sahibin temiz kapanışını onaylar, genel CLI üzerinden adayı seçer ve benzersiz test işletim sistemi servislerini yeniden başlatır. Açıkça başlatılana kadar yığın durdurulmuş durumda kalmalıdır. Test düzeneği bu sırayı geri alma için de tekrarlar, mevcut geçiş günlüğünü birebir karşılaştırır ve kaydedilen her test sürecinin sonlandığını denetler. Üretici günlüğü her iki sahip değişikliğinde de kalıcı SQLite günlük satırlarıyla karşılaştırılır: zaman damgaları ve çok satırlı metinler hiçbir kayıp veya yinelenme olmadan eşleşmelidir. Her özel Linux sahibi/guardian servisi, alt süreçleri dâhil 2 GiB bellek, bir CPU ve 128 görev ile sınırlandırılmıştır.
Bu senaryo gerçek bir kurulumda uygulamanın duraklatılmasını gerektirir; başarılı bir arka uç devri, sahip değişimini doğrulamaz.

Yürütme sahibi, guardian ve hizmet veren arka uç üç farklı çalışma zamanı kullanabilir. Her rolü bağımsız olarak gözlemleyin ve tam kombinasyonu `--initial-guardian` ve `--initial-backend` ile doğrulayın; her ikisi de belirtilmediğinde varsayılan olarak sahip yapısını kullanır. Geri alma her özgün rolü geri yükler. Örneğin, depo kök dizininden:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Aynı sahip değişimi üzerinden bir geliştirme yığınını ve sabitlenmiş bir uygulama sürümünü sınamak için komuta `--application-sdk <installed-package>` ve `--application-sdk-commit <full-sha>` ekleyin. SHA değerini incelenen uygulama sürümünden alın. Servisleri oluşturmadan önce test düzeneği kurulu paket adını, temiz derleme damgasını ve commit'i doğrular. Sonuç, yürütme sahibinin commit'i ve yapı karmasıyla (hash) birlikte uygulama çatısı commit'ini kaydeder. Bu, denetleyiciden bağımsız olarak yayımlanan bir uygulama SDK'sını destekler.

Ana bilgisayar ve onun tam Node sürümü için derlenmiş mühürlü, tek kullanımlık yapılar kullanın. Test düzeneği özel uygulama verileri ve benzersiz launchd/systemd işleri kullanır. Linux, yalıtılmış sistem servislerini oluşturmak için izin gerektirir. Yerel GitHub yeterlilik doğrulaması, seçilen önceki ve aday sürümlerle sahip değişimini ve geri almayı içerir; ayrı sürümlendirilmiş bir hizmet veren sahibin ise etkinleştirmeden önce yine de tam rol kombinasyonunun denetlenmesi gerekir.

Bir MASTER denetleyici gerektiren bir proje için aynı test düzeneğini `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json` ile kullanın. Bu, `--owner-roundtrip` ve `--backend-only` modlarından ayrı bir moddur. JSON dosyası kullanıcıya ait, normal bir dosya ve 0600 izinli olmalı, ayrıca açık `port` ve `httpPort` değerlerini içermelidir. Ayrı bir geri döngü (loopback) PostgreSQL veritabanı hazırlayın ve URL'sini `OMNITRON_DATABASE_URL` olarak aktarın. Senaryo `managedMasterScenario(context)` işlevini dışa aktarır, genel servisler için `context.createClient()` kullanır, alt PID'lerini `context.track(...)` ile kaydeder ve yalnızca doğrulamaları geçtikten sonra `{ success: true }` döndürür. Ortak test düzeneği yerel sahip/guardian yaşam döngüsüne ve temizliğine sahiptir; senaryo başka bir anonim arka plan süreci başlatmamalı veya geçişleri yinelememelidir. Harici veritabanı/depo düzenekleri çağıranın sorumluluğunda kalır. Açık bir Unix `DOCKER_HOST` değeri, çakışan Docker context/TLS seçicileri temizlenmiş şekilde yerel çalışma zamanına iletilir.

Test düzeneği işletim sistemi birim dosyaları münhasıran oluşturulur ve kimlik, içerik ve izinlere göre izlenir. Denetlenmiş bir guardian planı yalnızca kendi tam değişimine yetki verir; temizlik işlemi değiştirilmiş bir dosyayı reddeder. Bu, kurulum veya geçiş kesintiye uğradığında bile ilgisiz servisleri korur. Bunlar yalıtılmış yeterlilik doğrulama araçlarıdır, alternatif bir üretim etkinleştirme yolu değildir.

Başarısız bir erişilebilirlik yoklaması, geçiş aşamasını, ayrı HTTP ve owner-RPC sonuçları ile sürelerini, döndürülen süreç kimliklerini ve gözlemcinin olay döngüsü gecikmesini kaydeder. Çalıştırma çıktısında `availability-probe-failed` olayını ve korunan test düzeneği dizinindeki `probe-failures.jsonl` dosyasını inceleyin. Uygulama ayrıca test düzeneğinin beklenen günlük kanıtlarındaki yavaş yazma işlemlerini de raporlar. `availability-final` ve korunan `availability-summary.json`, daha sonraki bir aşama başarısız olsa bile yoklama sayılarını saklar. Kesintiye uğrayan koordinatör stdout, stderr ve son hatasını `coordinator-result.json` içinde tutar; 180 saniyelik kontrol noktası bütçesi tam yapı doğrulamasını içerir. Bir alt süreç hatası hazırlık (readiness) olarak yeniden denenmek yerine hemen raporlanır. HTTP ve RPC yoklama zaman aşımları değişmeden kalır. Yaşam döngüsü geçişleri başarılı olsa bile bir erişilebilirlik hatası yine de yeterlilik doğrulamasını reddeder; eksiksiz günlük saklama ayrı bir denetimdir.
Tek seferlik kurulum için [guardian geçiş prosedürünü](#updating-the-guardian) kullanın. Filo devri yalnızca guardian protokolü destekledikten sonra başlar. İlk yönetim çalışma zamanı, daha eski bir guardian'dan desteklenmeyen bir filo devri gerçekleştirmesini istemek yerine, ayrı olarak doğrulanmış yerel bir yol üzerinden kurulmalıdır.

### Partiyi denetleyiciye yayımlama {#publish-the-batch-to-the-controller}

Filodaki her farklı Linux mimarisi ve tam Node sürümü için aynı temiz Git commit'ini derleyin ve doğrulayın. Mühürlü dizinleri denetleyicinin arka plan süreci hesabı altında içe aktarın. Bir sürüm hattı bu adımı her varyant için bir kez gerçekleştirebilir. Birden fazla sunucu tek bir derlemeyi yeniden kullanabilir.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Özel katalog; kaynak commit'i, hedef platformu ve Node sürümünü, çalışma zamanı SHA-256 değerini, sıkıştırılmış arşiv SHA-256 değerini ve bayt sayısını kaydeder. Aynı derlemenin yinelenerek içe aktarılması güvenlidir. Aynı commit ve hedef için farklı bir çalışma zamanı, derleme tutarsızlığının çözülmesini gerektirir. Yayımlayıcı, içerdiği Node ikili dosyasını çalıştırmadan farklı mimarileri kabul edebilir. Dosya sistemi yollarını yalnızca yerel yayımlayıcı sağlayabilir.

Alıcı düğüm, arşiv girdilerini çıkarmadan önce doğrular ve mühürlü çalışma zamanı karmasını doğrulamadan önce her doğrulanmış normal dosyanın izinlerini geri yükler. Servis `umask 077` kullansa bile çalıştırılabilir bitler birebir korunur; alıcı, süreç genelindeki maskeyi değiştirmez. Özel kip bitleri, grup veya başkaları tarafından yazılabilir girdiler, doğrulanmış arşiv yapısının dışındaki bağlantılar ve sahiplik değişiklikleri reddedilir. Dağıtım ne seçili çalışma zamanını değiştirir ne de bir arka uç başlatır.

### Dağıtma, inceleme ve etkinleştirme {#distribute-review-and-activate}

Önce canary ve ardından üretim dağıtımı için gerçek 40 karakterlik commit'i ve kayıtlı düğüm adlarını yerine koyun. Düğüm argümanı verilmediğinde denetleyici tüm kayıtlı uzak düğümleri ad sırasına göre seçer. Yerel denetleyicinin kendi devir prosedürü vardır.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Zamanlanmış bir pencerede doğrulanmış bir parti için dağıtım, yeterlilik doğrulaması ve etkinleştirme tek bir komuttan istenebilir.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

`--stage` ile denetleyici, hizmet veren her çalışma zamanını tam bir katalog varyantıyla eşleştirir, bunu kayıtlı SSH bağlantısı üzerinden aktarır ve alıcı kurulumdan doğrulayıp saklamasını ister. Aşamalandırma etkin seçimi korur. `omnitron backend install <runtime>` aracılığıyla önceden kurulmuş derlemeleri incelemek için `--stage` bayrağını atlayın. Engellenmiş tek bir hedef, tüm planın etkinleştirilmesini engeller. Başarılı bir plan; tam geri alma yapısını, adayı, mevcut seçim revizyonunu, arka uç PID'sini, sahibini ve uygulama envanterini kaydeder. Ayrıca etkin yapılandırma özetini (digest) ve tam yedekleme işlem kimlikleri ile revizyonlarını bağlar. CLI ve Console, uygulamadan önce bu iptal izinlerini gösterir; tamamlanmış yedek arşivleri korunur.

Console'da **Nodes → Managed backend updates → Plan update** yolunu açın. Bir katalog commit'i seçin ve sunucuları canary sırasıyla seçin ya da açıkça **All registered remote nodes** seçeneğini belirleyin. Boş bir seçim tüm filoya yetki vermez. Dağıtım gerekiyorsa **Stage from controller catalog** seçeneğini etkinleştirin. Sunucu bazındaki sonuçları inceleyin ve **Apply reviewed plan** seçeneğine tıklayın. Nodes URL'sindeki `?rollout=<plan-id>` parametresi ile `fleet rollout status <plan-id>` komutu aynı kalıcı işleme işaret eder. CLI ve Console genel parti durumunu ve her hedefin sonucunu gösterir. Hazırlık engellenirse etkilenen hedefi Console'da veya `omnitron --json fleet rollout status <plan-id>` çıktısındaki `data.targets[].reason` alanında inceleyin. Neden alanı başarısız olan denetimi açıklar. Örneğin guardian devam eden bir işlem bildiriyorsa yeni bir plan hazırlamadan önce o işlemi inceleyin. Özgün alındı kendi kimliği altında erişilebilir kalır.

Gelişmiş çalışma alanı kaynak paketi paneli ayrı bir eski işlemi raporlar.
Her başarılı devirden sonra denetleyici uygulama hazırlığını ve sahip kimliğini denetler ve bir sonraki sunucuya geçer. Kabul prosedürünüz ayrıca bir çoğaltma filigranının ilerlemesini, genel bir işlemin başarıyla tamamlanmasını veya bir operatörün sonucu incelemesini gerektiriyorsa canary için tek bir plan kullanın. Kalan sunucular için ikinci bir plan göndermeden önce bu denetimi tamamlayın. Yönetici oturumları bir dağıtımı hazırlayabilir, başlatabilir ve uzlaştırabilir. Okuma erişimi operatörlerin ve izleyicilerin ilerlemeyi takip etmesine olanak tanır. Her sunucu işlemi başlatan yöneticinin yetkisini yeniden denetler.

Sağlıklı bir havuz rotasyonu yeterlilik doğrulamasından sonra bir PID veya envanter özetini değiştirebilir. Dağıtım başlamadıysa yeni bir plan oluşturun ve güncel kimliklerini inceleyin. Denetim için özgün alındıyı saklayın. Eski kimlik nedeniyle verilen bir ret, etkinleştirmenin gerçekleştiğine veya geri almanın çalıştığına dair bir kanıt değildir. Dağıtım başladıktan sonra özgün kimliği inceleyin. Başka bir plan oluşturmadan önce hâlâ çalışmakta olan bir işlemi takip edin ve belirsiz bir sonucu uzlaştırın.

Otomatik kurtarma, halefin kanıtlanmış denetleyici iznini izler ve incelenen yapılandırmayı korur. İptal listesi boştur: geri alma, özgün incelemeden sonra başlatılan yedeklemeleri iptal edemez. Geri almanın boşaltılabilmesi (drain) için yeni bir etkin denemenin tamamlanması gerekir. İncelenmiş yedekleme kabulü olmayan geçmiş planlar okunabilir kalır ancak etkinleştirilemez; geçerli protokol için yeni bir plan hazırlayın.

### Kabul edilen bir düğümü geri alma {#reverse-an-accepted-node}

Başarıyla kabul edilmiş, sağlıklı bir hedefi yeni bir plan kimliğiyle geri alın. Tam olarak bir düğüm adı belirtin ve önceki tam kaynak commit'ini kullanın. Tutulan çalışma zamanı zaten kurulu olduğundan `--stage` seçeneğini atlayın.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Uygulamadan önce JSON çıktısını inceleyin. Tam olarak bir hazır hedef ile değişmemiş sahip kimliğini ve PID'yi doğrulayın. `previous` değeri kabul edilen çalışma zamanıyla eşleşmelidir. `candidate` değeri ise ileri yönlü alındıda o düğüm için kaydedilen tam SHA-256 ile eşleşmelidir. JSON çıktısı tam karmaları (hash) içerir.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Hazır olma durumu bozulmuşsa sonraki güncellemeleri durdurun ve seçimi, sahibi ve envanteri inceleyin. Önce belirsiz bir alındıyı uzlaştırın. Uzlaştırma, sonucu geri almadan gözlemler. Reddedilen bir geri alma planı, ayrıca gözden geçirilmiş izole (fenced) bir kurtarma prosedürü gerektirir.

### Bir toplu işlemi izleme veya kesintiye uğrayan bir devretmeyi kurtarma {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planlama, yeterlilik doğrulaması devam ederken bir kimlik döndürür. `--apply` ile CLI, gözden geçirilen kimliği göndermeden önce yeterlilik doğrulamasını bekler. Otomasyon için `--json` ve bir çağrıcının eşgüçlü (idempotent) planlamaya ihtiyaç duyduğu durumlarda `--request-id <uuid>` kullanın. Aynı kimlik; istenen commit'i, düğüm seçimini ve hazırlama (staging) tercihini bağlar. Gönderimden sonra istemciyi kapatmak, kabul edilen işi denetleyici üzerinde bırakır.

Etkinleştirme başarısızlığında denetleyici sonraki düğümlere dağıtımı durdurur ve gözlemlenen sonucu kaydeder. Dağıtımdan önce bir ret, mevcut sürümü yerinde bırakır. `failed` durumundaki bir hedef; değişmemiş özgün çalışma zamanını, PID'yi ve seçim revizyonunu ifade edebilir. `rolled-back` durumundaki bir hedef, etkinleştirme gerçekleştiğine ve ardından sabitlenen önceki çalışma zamanına dönüldüğüne dair kanıt gerektirir. Yalnızca önceki yapıyı görmek bir geri almayı kanıtlamaz.

Hazır olma durumu başarısız olan doğrulanmış bir aday, guardian sahipliği hâlâ doğruladığı sürece geri devredilebilir. Daha önce başarılı olan düğümler kabul edilen sürümlerini korur. Dolayısıyla daha önceki bir hedef `succeeded` durumundayken ve sonraki hedeflere hiç dağıtım yapılmamışken bir toplu işlem `failed` durumunda olabilir. CLI ve Console, bir takip okuması kullanılamadığında yetkili uzlaştırma sonucu da dahil olmak üzere bu hedef bazlı sonuçları korur.

Dağıtım sonrası `uncertain` bir alındı, uzlaştırma canlı kanıtları kontrol edene kadar yeni bir dağıtımı engeller. Uzlaştırma, devretmeyi yeniden oynatmadan veya sağlıksız bir uygulamayı onarmadan düğümü gözlemler. Kimlik kanıtlanamazsa işlem belirsiz kalır. Uç bir sonucu gözden geçirdikten sonra kalan düğümler için yeni bir plan oluşturun.

Seçilmiş çoklu denetleyici kümeleri liderler arasında alıcı tarafında izolasyon (fencing) gerektirir; bu iş akışı söz konusu yapılandırmada dağıtımı reddeder. Yürütme sahibini yükseltmek, Node sürümlerini değiştirmek veya şema değişiklikleri uygulamak ayrı ayrı yeterlilik doğrulamasından geçmiş bir geçiş gerektirir. Yerel Console kapsayıcısı, kendi denetleyicisinin yayınlama prosedürünü izler.

### Servis birim dosyasının korunması {#service-unit-file-preservation}

Systemd kurtarma işlemi, kısıtlayıcı bir süreç umask değeri altında bile gözden geçirilen servis dosyasının sahibini ve izin bitlerini korur. Özel (exclusive) bir geçici normal dosya yazar, diske boşaltır (flush), özgün kimliği ve içeriği yeniden kontrol eder ve ardından dosyayı atomik olarak değiştirip dizinini diske boşaltır. Her iki yoldan birinde sembolik bağlantı bulunması veya eşzamanlı bir değişiklik olması durumunda bağlantıyı izlemek yerine değiştirmeyi reddeder.
