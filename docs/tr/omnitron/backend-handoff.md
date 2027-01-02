---
id: "tr/omnitron/backend-handoff"
slug: "/tr/docs/omnitron/backend-handoff"
title: "Backend değiştirme"
description: "Yerleşik sahip uygulama süreçlerini korurken bir kontrol düzlemini değiştirin."
locale: "tr"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "3f7f3cc649e155fc"
---

# Backend değiştirme {#backend-replacement}

Yerleşik yürütme (resident execution), backend'i uygulamalara sahip olan süreçten ayırır. `omnitron backend upgrade`, yerleşik sahip uygulama PID'lerini, havuzları, yerel topoloji rotalarını, izleyicileri (watchers) ve disk günlük yakalamasını korurken backend'i değiştirir. Değiştirme sırasında CLI ve Console istekleri duraklar ve sonrasında yeniden bağlanır; bu, kesintisiz bir kontrol düzlemi kullanılabilirliği değildir.

Yerleşik yürütme POSIX üzerinde isteğe bağlı (opt-in) olarak etkinleştirilir. Yönetilmeyen çalışmayı ve yürütme sahibi ile backend koruyucusu (guardian) için ayrı işletim sistemi servislerini destekler. Eski tek servisli düzen reddedilir: bir alt süreci ayırmak bağımsız servis sahipliği oluşturmaz. Sahibi veya Node çalışma zamanını değiştirmek hâlâ bir uygulama bakım penceresi gerektirir.

Sahip, koruyucu, düğüm topolojisi ve Console terminolojisine görsel bir giriş için
[mimari rehberi](./architecture.md) ile başlayın.

## Güncelleme mekanizmasını seçin {#choose-the-update-mechanism}

| Amaç | Giriş noktası | Sınır |
| --- | --- | --- |
| Yerel denetimi, Console'u ve kayıtlı yığınları güncelleme | `runtime update prepare` / `apply` | Eksiksiz yerel planı inceler ve listelenen uygulamalarını yeniden başlatabilir; bkz. [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates). |
| Yerel yerleşik backend'i değiştirme | Yerel denetleyicisi üzerinden `backend upgrade <sealed-dist>` | Sahibi ve uygulama süreçlerini korur. Filo (fleet), başlatan denetleyicisini güncelleyemez. |
| Uzaktaki yönetilen backend'leri değiştirme | `fleet rollout` veya Console **Nodes → Managed backend updates** | CLI ve Console genelinde mühürlü derlemeler ve tek bir paylaşılan, kalıcı alındı kullanır. |
| Daha eski bir bağımsız koruyucuyu önyükleme | Yerel `backend guardian prepare` ve incelenmiş `apply` | `kernelHandoff@1` kullanılmadan önce ayrı, nitelikli bir pencere. Seçili backend'i ve sahibi korur. |
| Bağlı bir ana bilgisayarın çalışma alanı paketini değiştirme | `fleet upgrade` veya Console **Advanced · workspace source bundle upgrades** | Eski ana bilgisayar/uygulama sözleşmesini kullanır ve uygulamaları yeniden başlatabilir. Bağımsız olarak denetlenen ana bilgisayarlar yönetilen backend yolunu gerektirir. |

Bağlı bir arka plan programından (daemon) bağımsız bir sahibe yapılan ilk geçiş hâlâ
bir uygulama bakım penceresi gerektirir. Ne bir filo planı ne de bir koruyucu güncellemesi
uygulama sahipliğini yeni bir sahip sürecine aktarır.

Yerel bir çalışma zamanı güncellemesi için, `prepare` tarafından kaydedilen her uygulamanın
sağlık durumu `apply` ve nihai kabul boyunca kabul alt sınırı olarak kalır. Yeniden
kontrolde daha kötü bir sağlık durumu saptanması, kabul veya süreç değişikliklerinden önce
güncellemeyi reddeder ve incelenen planı bozulmadan bırakır. Tek başına daha iyi bir
sağlık durumu inceleme özetini (digest) değiştirmez. Nesil, yapılandırma, çalışma zamanı
rolü ve altyapı kontrolleri hâlâ geçerlidir; bir worker rotasyonu incelenen nesli veya
envanteri yine geçersiz kılabilir.

Nihai kabul, tüm rolleri, uygulama hazırlığını, kaynak izlemelerini (source watches), korunan
başlatmaları, Console'u ve yerel altyapıyı tek bir gözlem zaman aşımı altında kapsar.
Geçici başlangıç hazırlığı, çakışan sahiplikten ve bilinmeyen bir sonuçtan farklıdır.
Zaman aşımına uğramış veya kaybolmuş bir gözlem, onaylanmamış alındıyı korur; başka bir
yeniden başlatma olmadan tamamen gözlemlenmiş ve hizmet veren bir adayı kabul etmek için
`runtime update reconcile <digest>` komutunu kullanın. Kurtarma kararı ve komutları
için [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates) bölümüne bakın.

Yerel servis kurulumu, backend RPC hazır olmadan önce döner. İncelenen başlangıç
gözlemi sırasında JSON `status`, `DAEMON_UNAVAILABLE` ve yapılandırılmış bir yokluk
durumu (`stopped`, `stale`, `silent` veya `unknown`) bildirir. İlk üçü paylaşılan zaman
aşımı içinde beklemede kalır; bilinmeyen aktarım hataları ve çakışan kimlikler kabulü
durdurur. Eksik RPC hiçbir zaman başarı veya başka bir sahip başlatma izni olarak
değerlendirilmez.

Mevcut `main` üzerinde soğuk başlangıç (cold startup), açık CLI komutlarıyla aynı yaşam
döngüsü servisi aracılığıyla Console oluşturma sorumluluğuna sahiptir. İncelenen plan,
geçici kurtarma backend'i başka bir sürüme sahip olduğunda bile, güncelleme için hedef
Console'u ve geri yükleme için birebir önceki Console'u seçer. Önceden devre dışı
bırakılmış bir Console devre dışı kalmaya devam eder. Çalışma zamanı güncellemesi, rakip
bir `webapp start` başlatmak yerine bu sonucu gözlemler. Sıcak backend devirleri (warm
backend handoffs) hizmet veren Console'u korur. Kurtarma farklı bir sürümden Console
varlıklarına ihtiyaç duyduğunda, soğuk başlatıcı `coldConsoleProtocol: 1` yeteneğini
duyurmalıdır. Kurtarma, adayı durdurmadan önce bu yeteneği ve korunan Console yapıtını
(artifact) doğrular; desteklenmeyen daha eski bir başlatıcı, alındıyı ve süreçleri inceleme
için erişilebilir bırakır.

Kurtarma, backend hiç hazır hâle gelmediğinde de çalışmalıdır. `xec update local-stage`,
onu seçmeden veya hizmet veren bir backend gerektirmeden mühürlü bir onarım CLI'ı derler
ve kurar. Bu CLI, kendi çalışma zamanını etkinleştirmeden daha eski bir kesin alındıyı
kurtarabilir. macOS üzerinde dar kapsamlı bir kurtarma yolu; boş, boşta, sahipsiz bir
aday sahibi, koruyucusunu, seçili yapıtı ve yerel süreç kanıtlarını bağımsız olarak
doğrular. Servislerini durdurmadan önce bu emekliye ayrılan sahibi kaydeder, ardından
orijinal planın geri yüklemesini kullanır. Yaşayan bir backend, uygulama, worker, bekleyen
bir işlem veya bilinmeyen bir süreç kimliği bu yolu reddeder. Alındı hiçbir zaman elle
düzenlenmez ve normal hizmet veren backend kurtarma kontrolleri yürürlükte kalır.

Yerel güncelleme yedekleme kabulü, backend değiştirme ve geri yükleme boyunca kalıcı
yerel alındıyı takip eder. Zamanlamalar, ayrı bir serbest bırakma bildirimi olmadan,
nihai bir alındı kalıcı hâle getirildikten sonra devam eder. Bilinmeyen yedekleme işlemleri
kaynak taleplerini korur; tamamlanmış bir çalışma zamanı güncellemesi bunları çözmez.

Yürüten güncelleme aracının bu sözleşmeyi uyguladığını doğrulayın ve bağımsız olarak
gözlemlenen çalışma zamanı rollerini inceleyin;
bir yapıtı yalnızca hazırlamak veya kurmak onu etkinleştirmez.

## Sahip uyumluluğu {#owner-compatibility}

Uyumlu bir RPC zarfı (envelope), uyumlu yaşam döngüsü davranışı anlamına gelmez. Mühürlü
bir backend gerektirdiği sahip sözleşmelerini beyan eder; sahip ise uyguladığı sözleşmeleri
duyurur. Mevcut `stackControl@1` sözleşmesi kalıcı yığın niyetini, kabul çitlerini (admission
fences) ve onaylanmış süreç sonlandırmasını içerir. Yığın durdurma ve başlatma kabulü,
eski iç içe adlara sahip korunan uygulamalar da dâhil olmak üzere aynı eksiksiz yığın önekini
kapsar. İzleme ve kurtarma, üst yığını çitlenmişken (fenced) böyle bir uygulamayı yeniden
başlatamaz.

İsteğe bağlı `executionScopes@1` sahip sözleşmesi, bu kalıcı mekanizmayı
`{ project, stack, application? }` için yeniden kullanır. Özel Netron işlemleri olan
`inspectExecution`, `stopExecution` ve `enableExecution`, bir uygulama durdurmasını
başlatma nesline ve üst yığın revizyonuna bağlar. Bir alt çit (child fence), sahip yeniden
başlatmasından sağ çıkar; üst ögeyi etkinleştirmek onu temizleyemez. Alt ögeyi sürdürmek,
gözlemlenen niyet revizyonunu gerektirir. Kurulu yığın kurtarması, herhangi bir süreç
başlatmadan önce ayrı olarak çitlenmiş bir alt ögeyi reddeder. Daha eski sahipler, RPC veya
kurtarma durumu değişikliklerinden önce reddedilir.

Bu sözleşme bir sahip ilkelidir (owner primitive). Genel adlandırılmış `stop` işlemi, bu
kalıcı alt çiti kalıcılaştırmadan mevcut yürütmeyi kontrol etmeye devam eder; önyükleme
kurtarması sonrasında dışlama sözü vermek için kullanılmamalıdır. Ayrıca tek bir uygulamayı
çalışma ağacı ile bir sürüm arasında geçirmek için bir Console veya CLI seçicisi de yoktur.
Bunu etkinleştirmek, backend güncellemesinden bağımsız olarak bir sahip geçişi gerektirir.
Sahibi eski sürüme düşürmeden önce alt çitleri açıkça uzlaştırın: eski bir sahip bunları
anlamaz.

İsteğe bağlı `stoppedStackReconciliation@1` sözleşmesi, kaynağı ister seçili bir sürüm
ister kayıtlı geliştirme yapılandırması olsun, açık bir yerel yığın başlatmasının
durdurulmuş bir yığının eksiksiz uygulama grafiğini uzlaştırmasına olanak tanır. Sahip;
mevcut üst revizyonu, korunan her nesli ve canlı süreç tanıtıcılarının yokluğunu doğrular.
Eskimiş kaynak izlemelerini iptal eder ve yalnızca seçili grafikte bulunmayan kayıtları
emekliye ayırır. Günlükler, sürüm arşivleri, altyapı ve diğer yığınlar bozulmadan kalır.
Durdurma ve uzlaştırma, devam eden tek bir yürütme sınırını paylaşır; paralel bir başlatma
yığını yeniden açamaz.

Denetleyici, mevcut SQLite sürüm seçimini kalıcı durdurma çitinin arkasında işler.
Başarısız bir yazma, kayıp bir yanıt veya izleyici hatası; yığını inceleme ve açık
yeniden deneme veya geri alma için çitli hâlde bırakır. Otomatik önyükleme/devam ettirme,
korunan kayıtları hiçbir zaman emekliye ayırmaz. Bu sözleşme backend devri için isteğe
bağlıdır; daha eski sahipler değişmemiş yığın üyeliğini desteklemeye devam eder ve
denetleyici seçimi değiştirmeden önce bir grafik değişikliğini reddeder. Sahibin kendisini
güncellemek hâlâ bir uygulama bakım penceresi gerektirir. Bkz.
[yerel bir yığının uygulamalarını değiştirme](./releases.md#changing-a-local-stacks-applications).

Etkinleştirmeyi planlamadan önce **adayın CLI'ını** `backend upgrade <sealed-dist> --check`
ile çalıştırın. Bu komut, bir koruyucuya devretmeden veya backend'i boşaltmadan (drain)
önce seçili örneğin sahip kimliğini ve sözleşmelerini doğrular. Kontrol, bir devir
hazırlamadan önce yeniden çalışır ve aday, kontrolü devralmadan önce sahibini bağımsız
olarak doğrular. Yetenek beyanı olmayan daha eski bir sahip yeni bir gereksinimi
karşılayamaz. Sürüm uyuşmazlığı da reddedilir; daha büyük bir sürüm numarasının geriye
dönük uyumlu olduğu varsayılmaz.

`backend status --json`, `execution.ownerCapabilities` alanını sunar. Eksik bir alan,
backend'in bu sözleşmeleri bildirmediği anlamına gelir; boş bir nesne ise sahibinin
hiçbir sözleşme duyurmadığı anlamına gelir. `handoffSupported: true`, gelecekteki her
backend ile uyumluluğu değil, aktarım mekanizmasını tanımlar. Gerekli bir sözleşme eksikse,
mevcut backend'i çalışır durumda tutun ve uygulama envanteri, hazırlık bütçeleri ve geri
alma ile kontrollü bir sahip geçişi hazırlayın. Etkin dosyaları değiştirerek veya
duyurulan bir yeteneği değiştirerek reddi hiçbir zaman atlatmayın.

Aday ön kontrolünün (preflight) 30 saniyelik bir zaman sınırı vardır. Hatalar; çalışma
zamanı karması (hash), alt PID, geçen süre, bildirilen son yükleme aşaması, çıkış durumu ve
sınırlı stderr ile yapılandırılmış bir `BACKEND_PREFLIGHT_*` kodunu korur. CLI JSON,
Netron üzerinden taşınan aynı hata ayrıntılarını saklar. Bir yükleme ilerlemesi mesajı
yalnızca tanılama amaçlıdır: kabul için hâlâ başarılı bir protokol yanıtı gerekir.
`not-reported` aşamalı bir zaman aşımı, geçerli bir ilerleme alınmadığı anlamına gelir;
belirli bir neden ortaya koymaz veya adayı etkinleştirmeyi haklı çıkarmaz.

Sıcak bir güncelleme, hizmet veren backend ve koruyucusu üzerinde
`backendHandoffReviewProtocol: 1` gerektirir. `--check --json`; denetleyici kimliğini,
etkin yapılandırma özetini ve kesin yedekleme girişimlerini içeren salt okunur bir kabul
döndürür. Kurtarma `pending` durumundayken sahip olunan bilinen bir yedeklemeyi
inceleyebilir; ancak hazır sertifikası yayınlamaz, işi iptal etmez veya emekliye ayırmaya
yetki vermez. Bilinmeyen sonuçlar, geri yüklemeler ve yabancı işlemler incelemeyi
engellemeye devam eder.

Tek başına bir `backend upgrade` anlık bir işlemdir: bu çağrı içinde yeni bir kabul alır.
Ayrı bir `--check` bir incelemedir, kaydedilmiş bir onay değildir. Filo ve local-sync
planları, incelenmiş kabullerini çağrılar arasında korur.

Kabulün uygulanması, yedekleme işlem günlüğünün karşılaştır-ve-ayarla (compare-and-set)
revizyon kontrollerini kullanır. Tamamlanmış ve incelenmiş bir girişim yeniden
oynatılmadan gözlemlenir. Yeni bir girişim veya değişmiş etkin revizyon, yeni bir plan
gerektirir. Boşaltma (drain) sonrasında denetleyici kontrol noktasını dondurur ve kayıt
defterini, etkin tanımları, çözümlenmiş altyapı bildirimlerini ve yerel kimlikleri,
yürütme ortamını, sahip iznini ve uygulama envanterini inceleme ile karşılaştırır.
Aday, emekliye ayırmadan önce yerel altyapıyı birebir bu dondurulmuş kontrol noktasına
karşı kontrol eder. Kayıp bir hazırlık onayı (prepare acknowledgement) yeniden denenmez:
devam etmeden önce orijinal bileti ve kontrol noktasını inceleyin.

## İlk geçiş {#first-transition}

Bir güncelleme planlamadan önce `omnitron backend status --json` komutunu çalıştırın. `mode: coupled`, backend'in kendi worker'larına doğrudan sahip olduğu anlamına gelir. Bu canlı fork'lar ve iş parçacıkları, yaşam döngüleri değiştirilmeden başka bir üst sürece aktarılamaz. **İlk geçiş, tek seferlik kontrollü bir uygulama yeniden başlatması gerektirir.** Yükseltme komutu, herhangi bir şeyi boşaltmadan veya durdurmadan önce eski bir daemon'ı reddeder.

Onaylı bir bakım penceresi sırasında mevcut yapılandırmayı, proje kayıtlarını, çalışan envanteri ve önceki derlemeyi koruyun. Aşağıdakileri mevcut daemon yapılandırmasıyla birleştirin; kimlik doğrulama veya erişim ayarlarını değiştirmeyin:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Dizin daemon kullanıcısına ait olmalı, `0700` izin moduna sahip olmalı ve Unix soket yolları için yeterince kısa olmalıdır (oluşturulan en uzun soket yolu 100 bayt içine sığmalıdır). Kontrol noktaları ve soketler `0600` kullanır. Yapılandırma serileştirilebilir olmalıdır; çalıştırılabilir kancalar (hook) uygulama önyükleme modüllerinde yer alır.

Mühürlü bir backend artefaktından başlatın ve uygulama sağlığını, hazırlık durumunu, alt süreç PID'lerini, havuz üyeliğini ve kayıtlı çalışma zamanı bütünlüğünü doğrulayın. Uygulama önyükleme worker'ları, uygulamanın yüklü Omnitron adaptörünü ve Titan örneğini kullanarak DI kimliğini backend'in bağımlılık ağacından bağımsız biçimde korur. Uyumsuz veya eksik bir adaptör açık bir hatayla reddedilir.

## Derleme ve mühürleme {#build-and-seal}

Derleme ve test işlemlerini ayrı bir checkout veya hazırlık (staging) dizininde gerçekleştirin. Çalışan bir uygulamanın altındaki bağımlılıkları asla yeniden derlemeyin. Kaynak ağacı temiz olmalı ve backend geçerli bir `BUILD.json` içermelidir.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Dondurucu (freezer), yüklü çalışma zamanı bağımlılık kapanımını ve geçerli Node çalıştırılabilir dosyasını örnek hesabının sahip olduğu yeni bir ağaca kopyalar (Node 22 ikilisini koruyup mevcut bir kök dizinle birleştirmeyi reddederek numaralandırılmış paketleri 4 yönlü eşzamanlılıkla kopyalar), artefakt içindeki paket bağlantılarını yeniden yazar ve dosya özetlerini (hash) `RUNTIME.json` içine kaydeder. Kurulum betikleri, paket yükseltmeleri veya ağ işlemleri gerçekleştirmez. İsteğe bağlı `package=compiled-package-directory` argümanları açıkça derlenmiş çalışma alanı paketlerini seçer; sürümleri yüklü grafikle eşleşmelidir. Geri alma için mevcut mühürlü artefaktı saklayın. Paket Console içeriyorsa eksiksiz çıktısının `webapp/dist/index.html` konumunda bulunması gerekir; eksik bir `webapp` dizini reddedilir. Başsız (headless) paketler bu dizini içermez. Yüklü bir artefaktı değiştirmek yerine önyüzü mühürlemeden önce dahil edin.

Bu sürümü başlatırken artefaktın kendi Node çalıştırılabilir dosyasını ve CLI'ını kullanın:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Kalıcı kurulum ve soğuk başlatma {#permanent-installation-and-cold-start}

`backend upgrade`, backend'i boşaltmadan önce hem aday hem de geri alma sürümlerini örneğin kalıcı deposuna kurar. Her dizin `$OMNITRON_HOME/runtime/releases/` altında tam SHA-256 değeriyle adreslenir. Kopyalama işlemi çalışan bir sürümü asla taşımaz veya üzerine yazmaz. Kopyalanan Node çalıştırılabilir dosyası, backend ve bağımlılık kapanımı yayınlamadan ve çalıştırmadan önce yeniden doğrulanır; farklı içeriğe sahip mevcut bir dizin reddedilir.

Başlatma seçicisi, tam SQLite dayanıklılığıyla mevcut daemon durum deposu kullanılarak `runtime/state.db` içinde işlemsel (transactional) olarak saklanır. Geçerli sürümü, önceki sürümü, seçici revizyonunu ve ayrı olarak sabitlenmiş başlatıcı (launcher) sürümünü kaydeder. Özel bir kurulum kirası (lease), eşzamanlı yükselticileri veya seçicileri engeller; ölü bir kurucunun kirası kurtarılabilir. Soğuk başlatma, daemon başlatılıncaya kadar bu kirayı paylaşarak sürüm seçimi ile PID dosyası arasındaki yarış durumunu (race condition) kapatır.

İlk başarılı yükseltmeden sonra kararlı giriş noktasını kullanın:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Farklı bir `OMNITRON_HOME` için başlatıcı, o örneğin `runtime/bin` dizininde yer alır ve örnek yolunu korur. Seçilen sürümü takip eder ve o sürümün kendi Node'unu kullanır. Normal arka plan (detached) ve ön plan başlatma yolları da seçiciye uyar. Eksik, değiştirilmiş veya uyumsuz bir seçili artefakt hataya yol açar; asla bir kaynak checkout'una örtük geri dönüş yapılmaz.

Ön plan başlatması, daemon sürecini çalışır durumda tutarken başlatma sonrasında kurulum kirasını serbest bırakır. Seçilen çalışma zamanına yönlendirme yapan bir başlatıcı o süreci bekler ve çıkış durumunu korur. Yerel CLI doğrulaması (qualification); RPC kapatmayı ve halihazırda çalışan bir daemon'a karşı yinelenen çağrıyı da içerecek şekilde arka plan başlatmayı, kurulu ön plan başlatmayı ve başka bir çalışma zamanından yönlendirmeyi kapsar.

Backend ve yürütme sahibi (execution owner) durdurulmuşken bir kurulum hazırlamak için:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` yalnızca kopyalar ve doğrular. `select`, çalışan bir backend veya sahibi, tamamlanmamış bir etkinleştirmeyi ve uyumsuz bir veritabanı geçişini reddeder. Çalışan yerleşik bir kurulum için `upgrade` kullanın. Bir sürüm seçmek eski bir devir (handoff) kontrol noktasını yeniden oynatmaz: normal bir soğuk başlatma geçerli proje kaydını ve yapılandırmayı okur. Mevcut uygulamalara sahip canlı bir sahip, başlatma mutabakatı yerine hâlâ doğrulanmış kurtarma gerektirir.

Etkinleştirme niyeti emekliye ayırma öncesinde kalıcı hale getirilir; seçici yalnızca genel hazırlık ve uygulama kimliği denetimlerinden sonra kesinleştirilir (commit). Koordinatör ölürse veya yayınlama başarısız olursa, tamamlanmamış etkinleştirme soğuk başlatmayı engeller. `backend recover`, ikinci bir denetleyici başlatmadan halihazırda hazır olan bir halefi doğrulayıp onaylayabilir; aksi durumda backend'in bulunmadığını ve sahip envanterinin değişmediğini kanıtladıktan sonra doğrulanmış geri alma sürümünü geri yükler. Bu durum sırasında yönetimsel tanılama ve kurtarma işlemlerine kararlı başlatıcı üzerinden erişilebilir olmaya devam edilir. Başarılı bir etkinleştirmeden sonra, kanıtlanmış yönetim sürümü kurtarma önyüklemesi haline gelir; başarısız bir aday bunun yerini alamaz. Daha sonraki bir eski sürüme geri alma işlemi bu yetkin yönetim sürümünü korur.

`execution/active-backend.json` bir tanılama makbuzu olarak kalır. Kurulum veritabanı başlatma seçicisidir. Otomatik sürüm silme işlemi yoktur: seçili, geri alma ve başlatıcı sürümlerini ve bir sahip veya uygulama tarafından hâlâ kullanılan her artefaktı saklayın. Özellikle, kalıcı bir backend kurmak halihazırda çalışan bir sahibi özgün artefaktından taşımaz.

## Backend'i değiştirme {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check`, istekleri boşaltmadan hem aday hem de geri alma artefaktlarını doğrular.
Korunan altyapı mevcut olduğunda (tutulan proje-checkout ağ geçidi nesilleri dahil),
değiştirme işlemi mevcut bir koruyucuya (guardian) devretmeden önce ve emekliye
ayırma öncesinde dondurulmuş kontrol noktasına karşı **hem** aday hem de geri
alma devralmasını doğrular; kapsayıcı (container) ve eş (peer) retlerini tipli
sorun kodlarıyla (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `peer-unverified`, `peer-unhealthy`) ayırt eder.
`omnitron backend select <sha256> --check`, doğrudan soğuk A→C değişimi
desteklendiğinde ek olarak `directPairRestartProtocol: 1` ve bir sahip geçişi
öncesinde yeni bir teslimat veya makbuz incelemesi gerektiren kullanıcı servisi
denetleyicisi tarafından yönetilen uygulamalar için `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) raporlar. Etkinleştirme, emekliye ayırmadan önce
doğrulamayı yineler. Değiştirilen veritabanı migration dosyaları varsayılan olarak
reddedilir. Uyumlu bir ana (master) şema genişletmesi aşağıda açıklanan ayrı ve
kesin planı gerektirir. Bir değiştirme ayrıca genel giriş (ingress) açılmadan önce
mevcut migration günlüğünü Omnitron'un paylaşılan Kysera çalıştırıcısı üzerinden
denetler. Bekleyen, değiştirilmiş veya onaylanmamış bilinmeyen migration'lar
hazırlık durumunu reddeder; bu denetim asla geçmiş oluşturmaz veya migration
uygulamaz. Sağlama toplamı (checksum) olmayan eski kayıtlar `omnitron migrate verify --daemon`
tarafından açıkça doğrulanmamış olarak kalır. Bir migration'ı ayrıca uygulamak
artefakt uyumluluk denetimini atlamaz.

Değiştirme işlemi şu aşama sınırlarından ilerler:

1. Etkin SSH oturumlarını, dosya aktarımlarını, boru hatlarını (pipeline) ve sürüm derlemelerini reddedin. Kabul edilmiş RPC çağrılarını, özellik (property) işlemlerini, Netron görevlerini ve altyapı mutabakatını yanıtları tamamlanana kadar boşaltın.
2. Aday/geri alma artefaktlarını doğrulayın ve kurun; yerel kapsayıcı kimliğini ve spesifikasyonlarını doğrulayın. Proje sahipliğini, yeniden deneme geri çekilme süresini (backoff), izleme yapılandırmasını ve uygulama kimliklerini özel bir kontrol noktasında yakalayın.
3. Metrik yoklamasını ve uyarı değerlendirmesini duraklatın. İstenen tüm alt süreç örneklerini toplamayı tamamlayın ve kabul edilen grubu kalıcı hale getirin. Halihazırda işlenmekte olan uyarı işlerinin sonuçlanmasını bekleyin. Bu adımlar başarılı olduğunda, ilk değişikliğine izin vermeden önce yeni denetleyici iznini (grant) kaydedin. Sahip, yazma ve onaylama işlemlerinde dönem (epoch) bilgisini denetler.
4. Yalnızca backend servislerini emekliye ayırın. Sahip, uygulamaları çalıştırmaya ve günlükleri yakalamaya devam eder.
5. Adayı başlatın ve mevcut altyapıyı devralın. Aday hazır olduğunda genel RPC'yi açın ve metrik yoklamasını sürdürün.
6. Genel hazırlık durumunu, sahip kimliğini, dönemi (epoch), uygulama PID'lerini, başlangıç zamanlarını ve yeniden başlatma sayılarını doğrulayın. Emekliye ayırmayı ancak bundan sonra tamamlayın.

**Devir işlemi emekliye ayırma öncesinde zaman aşımına uğrarsa.** Hizmet veren backend yoklamayı sürdürür.
Tamamlanmamış bir etkinleştirme için `omnitron --json backend installation` çıktısını,
sahip ve uygulama nesilleri için `omnitron --json status` çıktısını denetleyin.
`omnitron --json metrics`; kesinleştirilen son yazma işlemini, kuyruktaki örnekleri ve
bu süreçte düşürülen sayıyı gösterir.

`0f4b697b` veya bunun bir alt sürümünden derlenen hizmet veren bir backend,
30 saniyelik süre sınırında neyi beklediğini raporlar. Örneğin, `child metric sampling`
bekleyen bir çekme işlemini, `metric storage flush` kalıcı hale getirme işlemini ve
`writing the firing delivery receipt` bir uyarı gönderildikten sonraki veritabanı
yazma işlemini tanımlar. `pendingSamples` ve `writing` o andaki metrik kuyruğunu gösterir.
Bir bildirim hâlâ iletilirken metriklerin kalıcı hale getirilmesi tamamlanabilir.
Daha eski derlemeler tüm bu beklemeler için tek bir metrik zaman aşımı raporluyordu.

Bir havuz, devir sonrasında normal geri dönüşüm politikası kapsamında bir worker'ı değiştirebilir. Önce aktarım sırasında yakalanan envanteri karşılaştırın. Daha sonraki bir PID değişikliği için, sahip günlüğündeki worker kimliğini geri dönüşüm nedeni (örneğin `max_lifetime`) ve çıkış koduyla eşleştirin.

Başarısız bir aday durdurulur ve önceki artefakt yeni bir dönem (epoch) altında başlatılır. Geri alma işlemi eski bir izni yeniden kullanmaz. Kimlik veya envanter korunumunun kanıtlanamaması, hangi süreçlerin sonlandırılacağını veya yeniden başlatılacağını tahmin etmek yerine otomatik kurtarmayı durdurur.

Bir kapsayıcı oluşturmadan önce başarısız olan bir servis, yerel Docker denetimi kapsayıcının bulunmadığını doğruladığında başarısız durumunu aktarabilir. Kontrol noktası bu yokluğu, hedeflenen servisten ve hatasından ayrı olarak bağlar; aday bunu tekrar doğrular ve hatayı korur. Erişilemeyen bir Docker daemon'ı yokluk kanıtı değildir. Daha önce gözlemlenmiş eksik bir kapsayıcı, değişen kapsayıcı kimliği/spesifikasyonu veya bu kanıtı içermeyen eski bir kontrol noktası hâlâ aktarımı reddeder. Devir işlemi altyapıyı onarmaz veya başarısız bir servisi sağlıklı hale getirmez.

### Önceki bir bağlama (mount) makbuzunu doğrulama {#historical-mounts}

Bazı eski backend'ler bağlama noktalarını (mount) Docker tarafından döndürülen sırada kaydetmiştir.
Devir sırasında aday, tutulan her kapsayıcıyı bir kez denetler. Kanonik karşılaştırma
farklılık gösterirse aday, önceki makbuzun tamamını aynı gözlemlerle özgün sıralarında
karşılaştırabilir. Servisler arasında karşılaştırma biçimlerini karıştıramaz veya
alternatif sıralamalar deneyemez.

Eşleşmeden sonra izleyici (monitor) kanonik karşılaştırmalar kullanır. Kurtarma
için özgün onayı saklar ve dönüşte kaynakları yeniden denetler. Gerekli kanıt
eksikse devir durur. Değiştirilen bir ağ geçidi dosyası ayrı bir
[incelenmiş yapılandırma güncellemesi](./releases.md#prepare-gateway) gerektirir. Çalışan
bir kapsayıcı tek başına worker'larının hangi yapılandırmayı yüklediğini kanıtlayamaz.

## Bir arka uç çökmesi sonrası kurtarma {#recovery-after-a-backend-crash}

Mühürlü bir yerleşik arka uç, sahip soketinin yanında, `execution/recovery.db` içinde özel bir kurtarma günlüğü tutar. `synchronous=FULL` ayarıyla daemon SQLite deposunu yeniden kullanır. Sahiplik kayıtlarını değiştirmeden önce önceki sertifikayı kalıcı olarak geçersiz kılar; başarısız bir yazma işlemi mutasyonu reddeder. Son anlık görüntü tanılama için özel olarak erişilebilir kalır, ancak hiçbir zaman güncel bir kurtarma sertifikası olarak kabul edilmez.

Her beş saniyede bir, sakin durumdaki bir arka uç; gelen trafiği boşaltmadan, konteyner sağlamadan veya uygulamaları duraklatmadan sahibini, proje kayıt defterini ve altyapı kayıtlarını okur. Yalnızca tamamlanmamış bir yürütme mutasyonu veya yaşam döngüsü işlemi bulunmayan kararlı bir nesli yayımlar. Etkin SSH oturumları, aktarımlar, işlem hatları ve derlemeler sertifikasyonu engeller. Değişmemiş anlık görüntüler yeniden yazılmaz. `execution.recovery`, nedeni ile birlikte `pending`, `ready` veya `unavailable` durumunu raporlar; bekleyen bir işlem bir uygulama sağlığı arızası değildir.

Çökmüş bir arka ucu mevcut sertifikasından geri yüklemek için bir kontrol noktası belirtmeden `omnitron backend recover` komutunu çalıştırın. Bu komut; canlı bir denetleyiciyi, tamamlanmamış bir etkinleştirmeyi, doğrulanmamış veya farklı bir seçili yapıtı, dışarıdan değiştirilmiş bir proje kayıt defterini, değişmiş bir sahip/denetleyici iznini ya da kayıtlı uygulama envanterindeki herhangi bir farkı reddeder. Altyapı devralma işlemi, genel kullanıma hazır olmadan önce gerçek konteyner belirtimlerini denetler. Kurtarma işlemi yeni ve çitlenmiş bir izin alır ve planlı bir güncelleme ile aynı doğrulanmış değiştirme yolunu kullanır; uygulama başlatma veya geçiş işlemlerini hiçbir zaman yeniden oynatmaz.

Bir mutasyon sırasındaki çökme, kurtarmayı sertifikasız bırakabilir. Sertifikadan sonra gerçekleşen bir uygulama yeniden başlatması da dahil olmak üzere değişmiş bir süreç envanteri, otomatik devralma yerine mutabakat gerektirir. İnceleme yapmak için raporlanan nedeni ve özel günlüğü kullanın; denetimin geçmesini sağlamak için çalışan bir sahibi durdurmayın. Kurtarma işleminin kendisi iznini hazırladıktan sonra kesintiye uğrarsa, çalışma zamanı kurulumu `omnitron backend recover /absolute/private/handoff-ID.json` için açık devir teslim kontrol noktasını kaydeder.

Ek hedefli kurtarma ve yükseltme denetimleri:

- **Sertifikalı aday geri alma:** Bir aday arka uç, son envanter denetimi başarısız olmadan önce kendi kurtarma sertifikasını zaten yayımlamışsa, `omnitron backend recover <checkpoint> --certified-candidate --check` ve `--review <sha256>` ile geri almayı önizleyin ve uygulayın.
- **Soğuk mevcut durum kurtarması:** İncelenmiş bir yazıcı `unconfirmed` beklemesi altında çıktıktan sonra `omnitron backend installation --recovery` (`userServiceBinding`) çıktısını inceleyin ve `omnitron backend recover --current-state --check` ile kurtarmayı gözden geçirip ardından `--review <digest>` çalıştırın.
- **Koruyucu kontrol noktası ve ön denetimli yükseltme:** `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` ile mevcut bir kurtarma kontrol noktasından koruyucu değişimi hazırlayın veya `omnitron backend upgrade <dist> --from-check <file>` ile kaydedilmiş bir denetim dosyasına bağlı bir yükseltme gerçekleştirin.
- **İlerleme raporlama, yeniden doğrulama ve otomatik yerel eşitleme:** `omnitron --json runtime update` sırasında stderr üzerinden satır sonu ile ayrılmış ilerleme olaylarını akış olarak almak için `OMNITRON_UPDATE_PROGRESS=1` ayarlayın. Değişmemiş bir yerel geliştirme kapsamı için `pnpm exec xec update local-auto --status` ve `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` kullanın (kapanış/başlatma sırasında `code: 'execution-busy'` ile geçici `pending` kurtarma sertifikaları için her iki tarafta en fazla 60 sn bekler; önceki bir `--dry-run` çalışmasından doğrulanmış kurulu bir çalışma zamanını ve eşleşen hazırlanmış planı yeniden kullanır, denetleyici doğrulayıcısını kendi paketinden çözerken denetleyiciyi Turbo aracılığıyla artımlı olarak derler ve açıkça izin listesine alınmış derleyici ortam değişkenleri için `OMNITRON_DEV_BUILD_ENV` değişkenine uyar), checkout ağ geçidi yeniden başlatma kurtarmasından önceki bir yerel arka ucu köprülerken `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>` (`stack revalidate --checkout-restart`) kullanın veya ana bilgisayar yükseltmeleri için `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` çalıştırın (`verifyManagedBoot` işlevinin yerleşik yeniden başlatmalar boyunca kurulu makbuzları, çalıştırılabilir dosyaları, altyapıyı ve sürüm ağaçlarını yeniden kanıtladığı, `xec host-operator --user-pair` ile hazırlanan Linux kullanıcı yöneticisi `kind: 'user'` yerleşik devir teslimleri dahil).
- **Studio ve Flows geri alma uyumluluğu:** Bir denetleyiciyi daha eski mühürlü bir sürüme geri almadan önce `shared/controller-journal-formats.json` (`studioProviders: 1`) dosyasını denetleyin ve etkin Studio ekip turlarını, eşzamanlı bağdaştırıcı oturumlarını ve eş akış aktarımlarını boşaltın veya çitleyin; bir günlük biçiminden önceki daha eski bir denetleyici, daha yeni oda veya akış aktarımı kayıtlarını güvenli bir şekilde yeniden açamaz.

Günlük tek başına bir işletim sistemi denetleyicisi kurmaz veya sahip/ana bilgisayar arızasından kurtarma garantisi vermez. Yönetilmeyen mod, arka ucun öldüğünü kanıtladıktan sonra kurtarmayı çağırmak için yine de bir operatöre veya harici bir denetleyiciye ihtiyaç duyar.

## Bağımsız işletim sistemi denetimi {#independent-os-supervision}

`executionHost.enabled` etkinleştirildiğinde `omnitron service install --prepare`, süreçleri durdurmadan veya işletim sistemi servislerini yüklemeden `runtime/supervision-plan` altında incelenebilir bir plan yazar. Plan, özel çalışma zamanı yapılandırmasını ve her iki servis tanımını içerir. Çalışan bir arka uç için hazırlık aşaması, mevcut kurtarma sertifikasını gerektirir ve ortam değişkenlerini o süreçten alır. Beklemedeki bir sertifika için en fazla 15 saniye bekler ve yayıncının ilerleyebilmesi için denemeler arasında kurulum kilidini serbest bırakır. Her denemede kabul kontrolleri yinelenir; sertifika hem mevcut arka uç PID'si hem de seçili çalışma zamanı ile eşleşmelidir. Süresi dolan bir bekleme, somut ret nedenini bildirir ve kısmi bir plan yayımlamaz. Bu bekleme hiçbir zaman süreçleri durdurmaz veya kurtarma doğrulamasını atlamaz. Kurulum, hazırlanan ortamı duraklama boyunca korur; kurulumu yapan kabuğun değerleriyle değiştirmez. Etkin durumdaki yönetilmeyen bir sahip, işletim sistemi servis sahipliğini yerinde değiştiremez: `omnitron service install` komutundan önce kontrollü bir ilk kapatma işlemini tamamlayın. Kurulum, çalışan bir arka ucu veya sahibi örtük olarak durdurmak yerine işlemi reddeder.

Varsayılan plan, her iki rolü de seçili çalışma zamanına sabitler. Kurulu farklı bir sahip hazırlamak için `omnitron service install --prepare --owner-runtime <sha256>` komutunu kullanın. Standart yapay nesne (artifact) doğrulayıcısı, mühürlü baytlarını, yerel uyumluluğunu ve yürütme yeteneklerini seçili arka uca göre denetler. Plan her iki karma değerini (hash) de kaydeder ve her rolü kendi yürütülebilir dosyasından oluşturur; kurulum, aynı sahip ve seçili arka uç karma değerlerini ve servis kapsamını gerektirir. Bu, oluşturulan servis dosyalarını düzenlemeden açıkça nitelendirilmiş bir kurtarma kombinasyonuna izin verir. Uygulama veya veri şeması uyumluluğunu ise tek başına garanti etmez: kaynak izleme (source-watch) sınırlamaları da dahil olmak üzere bunları ayrıca nitelendirin.

Örneği durdurduktan sonra, farklı bir kurulu sahibi veya yeni seçilen bir arka ucu incelemek için `omnitron service install --prepare` komutunu tekrarlayın. Hazırlık aşaması; kaydedilen planın yapısını, örneği, yürütme dizinini, servis kapsamını ve yerel rol kimliklerini doğrular. Hazırlığı çalıştıran kabukta karşılık gelen değişkenler bulunmasa bile, gizli anahtarlar (secrets) dahil olmak üzere kaydedilen özel ortamı birebir kopyalar. Geçersiz bir kayıtlı veri reddedilir; hazırlık aşaması bunu kabuk varsayılanlarıyla değiştirmez. Kurulumdan önce yeni planı inceleyin. Açık bir hazırlık işlemi bu bağlamaları kaydedene kadar kurulum, değiştirilmiş sahip veya arka uç seçimlerini reddetmeye devam eder.

Hazırlık ve kurulum, çalışma zamanı işlem kilidini paylaşır. Kurulum ayrıca launchd işlerinin kaldırılmış (unloaded) olmasını ya da systemd birimlerinin kuyruğa alınmış hiçbir işi olmadan etkin dışı (inactive) durumda bulunmasını gerektirir ve etkin dosyaları yazmadan önce süreç kanıtlarını yeniden denetler. Bilinmeyen işletim sistemi sorgu sonuçları kurulumu reddeder. Planlı bir sahip bakım penceresi için öncelikle hazır bir kurtarma sertifikası, bekleyen işlemi olmayan hazır bir koruyucu ve oturmuş bir çalışma zamanı seçimi şart koşun; bir sertifika, devir tamamlanmadan önce hazır hale gelebilir.

Bir sahip bakım penceresi için her uygulama yığınını (stack) `stack stop <project> <stack> --keep-infrastructure --dry-run` komutuyla inceleyip durdurun, ardından aynı modu inceleme özetiyle (review digest) yürütün. Bu işlem veritabanlarını, önbellekleri, diğer yığın kapsayıcılarını, sahipliği ve seçili sürümleri korurken uygulama devam ettirmeyi kalıcı olarak devre dışı bırakır ve izleyici/kurtarma başlatmalarını engeller (fencing). Yerel sahip servislerini kapatmadan önce süreçlerin çıkış yaptığını ve düğüm başına her makbuzun (receipt) alındığını doğrulayın. Plan altyapının erişilebilir kalmasını gerektiriyorsa bunun yerine tam bir yığın durdurma işlemi uygulamayın. Korunan kapsayıcılar tek başına uygulama veya veri şeması kurtarma güvenliğini kanıtlamaz; tam sürümleri ve alan (domain) kurtarmasını ayrıca nitelendirin. Yeni sahip doğrulandıktan sonra, incelenen sürümleri açıkça başlatın ve sağlık durumlarını kontrol edin. Bir arka uç veya sahip yeniden başlatması, bakım durdurmasını sessizce geri almamalıdır.

Sahip, macOS'ta `dev.omnitron.owner` veya Linux'ta `omnitron-owner.service` içinde çalışır. Mevcut arka plan servisi, tüm arka uç nesillerinin sahibi olan bir koruyucu (guardian) çalıştırır. Bu koruyucu, CLI ile aynı değiştirme ve sertifikalı kurtarma işlevlerini kullanır. CLI yükseltmeleri ve kurtarma işlemleri bu koruyucunun özel Unix soketi üzerinden devredilir; böylece kabuktan başlatılan bir halef işletim sistemi denetiminden kaçamaz. Seçili arka ucun özel kontrol kimliği, denetleyici aramasından önce örnek ana dizinini (instance home) belirler; özel bir genel soket hiçbir zaman çağıran kabuğun varsayılan örneğine yönlendirilmez. Kurtarma işlemi örneği doğrulanmış kontrol noktasından (checkpoint) veya sertifikalı günlükten (journal) alır ve yürütme dizinini denetler. Bir koruyucu başka bir örneğin yükseltmesini veya kurtarmasını reddeder. Hiçbir genel HTTP uç noktası bu soketi dışa açmaz.

Periyodik bir koruyucu sağlık denetimi, bir operatör işlemini temsil etmez. Bu salt okunur denetim tamamlanırken, en fazla on saniye boyunca tek bir komut kabul için yer ayırabilir. İkinci bir komut, etkin kurtarma veya kapatma işlemi reddedilir. Kabul mekanizması işe başlamadan önce izolasyon kontrollerini yineler. Zaman aşımına uğrayan bir komut daha sonra asla yürütülmez ve `operationPending` ayrılmış komutu içerir. Bu düzeltme koruyucunun içinde yer alır: yalnızca arka ucu değiştirmek, eski bir koruyucunun kabul davranışını güncelleyemez.

Yönetilen sahibi kabul etmeden önce arka uç; yerel launchd/systemd ana PID'lerini, koruyucu üst sürecini ve Linux'ta ayrı sahip/arka uç cgroup'larını doğrular. Yapılandırma veya ortam bayrakları tek başına izolasyonu kanıtlayamaz. Servis giriş noktaları çalışma zamanını içe aktarmadan önce sabitlenmiş yapay nesnelerini (artifact) doğrular. Arka uç adayları koruyucunun süreç grubunda kalır; sahip ve uygulama süreçleri ise kendi ayrı servislerinde kalır.

Bir arka uç sonlanırsa, koruyucu onu yalnızca sertifikalı bir kontrol noktasından veya kaydedilmiş kesintiye uğramış bir etkinleştirmeden geri yükler. Koruyucu sonlanırsa, işletim sistemi onu yeniden başlatır ve aynı sahiplik kontrolleri uygulanır. Kurtarma yeniden denemeleri sınırlı geri çekilme (bounded backoff) kullanır ve durum kanıtlanamadığında nedeni korur. `omnitron service status`, arka uç erişilemez durumdayken bile koruyucu tanılamalarını okur; özel `execution/supervisor.log`, `supervisor-state.json` ve `backend-startup.log` dosyaları temel kanıtları sağlar. Yaşayan ancak doğrulanmamış bir arka uç asla otomatik olarak çoğaltılmaz veya sonlandırılmaz.

Sahip servisi, aynı ana makine önyüklemesi sırasında bir çökmeden sonra kasıtlı olarak yeniden başlatılmaz. Bazı klasik uygulamalar ayrı süreç grupları kullanır; bu nedenle yeni bir sahip, selefinin tüm süreçlerinin ortadan kalktığını varsayamaz. Kalıcı bir makbuz; temiz kapatmayı, yeni bir ana makine önyüklemesini ve belirsiz sahipliği birbirinden ayırt eder. Sahip kurtarmasından önce hayatta kalan süreçleri uzlaştırın; yalnızca makbuzu değiştirmek uzlaştırma sayılmaz. Normal `omnitron down` hem servisleri hem de uygulamaları durdurur ve `omnitron up` bunları tekrar başlatır. Yalnızca arka uca yönelik işletim sistemi yeniden başlatmaları, sertifikalı bir kontrol noktası mevcut olduğunda uygulamaları korur.

Sistem kapsamı (system scope) için, root olmayan örnek sahibi olarak `omnitron service install --scope system --prepare` komutuyla hazırlık yapın, ardından bir yöneticinin incelenen birim dosyalarını bildirilen yollara kurmasını sağlayın. Sistem birimleri bu hesabı açıkça adlandırır. Uygulama çalışma zamanını root olarak hazırlamayın veya gizli anahtarları birim ortam yönergelerine kopyalamayın. Özel denetim kaydı gerekli çalışma zamanı ortam değerlerini saklar; birim tanımları yalnızca örnek yolunu taşır.

### Mevcut bir Linux düğümünü taşıma {#migrating-an-existing-linux-node}

Bağlı bir arka plan servisi, kendi uygulama süreçlerinin sahibidir. Bağımsız sistem servislerine ilk geçişi, kontrollü bir uygulama yeniden başlatması gerektirir. Sonraki **arka uç** değiştirmeleri sahibi, uygulama PID'lerini ve çalışma zamanı bağımlılık bağlamalarını korur. Sahibin kendisini değiştirmek ise yine bir bakım penceresi gerektirir.

O düğümün Node yürütülebilir dosyasını ve kurulu bağımlılıklarını kullanarak mühürlü bir kopya hazırlayın. Hiçbir şeyi durdurmadan önce uygulama önyükleme (bootstrap) okuyucularını, operasyonel sağlığını, özel soket izinlerini, yerel denetleyici kimliğini ve kayıtlı ortamını doğrulayın. Eski yapılandırmayı, birim tanımlarını, proje kayıtlarını ve çevrimiçi SQLite yedeklerini kaydedin; çalışan kurulumun yanında yeni sahip/arka uç birimlerini ve somut bir geri alma (rollback) prosedürünü hazırlayın.

Bir sahip değiştirmesi, her iki yönde de soğuk uygulama kurtarma kontrolleri gerektirir. Aday ve geri alma sürümü için gerçek proje kayıtlarına, yapılandırma girdilerine ve seçili arşivlere karşı standart sürüm kabulünü çalıştırın. Çalışan bir uygulamanın korunan başlatma tanıtıcısı (launch handle), bu girdiler değiştikten sonra yeni bir sahibin sürümünü yükleyebileceğini kanıtlamaz. Başarılı arka uç devir kontrolleri tek başına bu kurtarmayı nitelendirmez. Bakım penceresinden önce bildirim sapmalarını (declaration drift) giderin; kurtarma sırasında özet (digest) doğrulamasını atlamayın.

Önyükleme alt süreçleri ve havuzları uygulamanın bildirdiği `cwd` dizinini kullanır; bu belirtilmemişse proje dizinine geri döner. Kalıcı dosyalar oraya veya açıkça yapılandırılmış bir veri dizinine aittir; hiçbir zaman mühürlü sahip çalışma zamanına değil. Bu sınırı gerçek alt süreçlerle doğrulayın; değişmemiş bir paket karma değeri (hash), kurulu bir çalışma zamanı ağacına yapılan beklenmedik yazma işlemlerini mazur göstermez.

Mevcut örnek hesabını, ana dizinini ve uygulama bağımlılık bağlamalarını koruyun. Root sahipliğindeki eski bir kurulumu başka bir hesaba geçirmek ayrı bir taşıma işlemidir: uygulama dosyalarını, kimlik bilgilerini ve kapsayıcı erişimini etkileyebilir. Otomatik `service install --prepare` akışı, yeni sistem kurulumları için root olmayan bir hesap gerektirmeye devam eder. Root sahipliğindeki mevcut bir örneğin yönetici tarafından incelenen taşıma işlemi, o kimliği ve özel kontrol yollarını açıkça korumalıdır; ikinci bir arka plan servisine veya paylaşılan soketlere izin vermez.

Onaylanan bakım penceresi sırasında dosya izlemeyi devre dışı bırakın, uygulamaları zarifçe durdurun, süreçlerinin sonlandığını doğrulayın ve ardından eski arka plan servisini emekliye ayırın. Yerleşik yürütmeyi (resident execution) etkinleştirin, mühürlü çalışma zamanını seçin ve bağımsız olarak denetlenen iki servisi kurun. Arka uçtan önce sahibi başlatın. Başka bir düğüme geçmeden önce özgün uygulama envanterini, operasyonel sağlığı, hazır kurtarma sertifikasını, ayrı yerel cgroup'ları ve kalıcı günlük teslimatını doğrulayın.

Süreç başlatma ile alan hazır olma durumunu (domain readiness) ayrı ayrı planlayın. Bir akış işlemcisi tam bir gözlem penceresini yeniden oluştururken çevrimiçi olabilir; sağlıklı bir bağlantı veya çalışan bir PID, çıktılarının kullanılabilir olduğuna dair kanıt değildir. Kabul bütçesini iş yükünün gerçek veri gereksinimlerine, başlangıç gecikmesine ve örnekleme temposuna göre belirleyin. Örneğin, beş dakikalık bir girdi penceresi sınırda fazladan tam bir dakika gerektirebilir. Genel amaçlı dört dakikalık bir sağlık zaman aşımı gereksiz bir geri almaya yol açar ve bu girdide ikinci bir boşluk yaratır.

En son bekleyen denetimi, nedenini ve geçen bekleme süresini kaydedin. Daha sonraki başarılı bir bağlantı, tanılamadaki önceki bir soket hatasının yerini alır; asıl engel alan sağlığı olduğunda bu bayat hatayı bildirmeyin. Özgün sağlık sonucunu koruyun ve geçene kadar bağımlı çıktıları tutun. Bir veri penceresi uyarısını temizlemek için asla tamlık uydurmayın, kaçırılan bir tahmini yeniden oynatmayın veya sağlıklı bir toplayıcıyı art arda yeniden başlatmayın. Aynı hazır olma gereksinimlerini geri alma doğrulamasına da dahil edin. Çalışma zamanı geri yüklemesi başarılı olmuş ancak veri hazır olma durumu bekliyorsa, bu durumları ayrı ayrı bildirin ve bakım kaydını kapatmadan önce kurtarmayı doğrulayın.

Geri alma işlemi servis sahipliğini, yapılandırmayı ve korunan çalışma zamanını geri yükler. Öncelikle yeni sahibin ve uygulama süreçlerinin durduğunu kanıtlamalıdır. Yeni yazılan günlükleri, çoğaltma onaylarını (replication acknowledgments) ve uygulama verilerini koruyun: bunların üzerine geçiş öncesi bir SQLite anlık görüntüsünü geri yüklemeyin. Başarısız geçişin çalışma zamanı ve yürütme günlüklerini (journals) tanılama için saklayın.

Uzak uygulama dağıtımı; oturmuş, mühürlü ve yönetilen bir arka ucu seçili çalışma zamanı, yerel koruyucu üst süreci ve ayrı sahip/arka uç cgroup'ları aracılığıyla tanır. Bayat bir seçim veya uyumsuz bir süreç reddedilir. Bağlı `fleet upgrade` iş akışı, herhangi bir uygulamayı durdurmadan veya yeniden bağlamadan önce bağımsız olarak denetlenen bir düğümü reddeder. Kayıtlı uzak yönetilen arka uçlar için `fleet rollout`, yerel denetleyici için ise `backend upgrade <sealed-runtime>/packages/0/dist` komutunu kullanın. Uygulamalar tarafından hâlâ başvurulan çerçeve (framework) paketlerini koruyun.

## Mevcut migration'larda sağlama toplamı meta verisi {#checksum-metadata-on-existing-migrations}

Mevcut bir yordamsal migration'a bildirilmiş bir sağlama toplamı (checksum) eklemek, şema işlemini değiştirmez. Soğuk seçim ve backend değişimi tarafından kullanılan ortak uyumluluk denetimi, bu değişikliği yalnızca tüm migration dosyaları ve klasörleri değişmediğinde ve bu sabit sağlama toplamı özellikleri kaldırıldıktan sonra kayıt defterinin çalıştırılabilir sözdizimi birebir aynı olduğunda kabul eder. Adlar, sıralama, içe aktarılan `up`/`down` bağlamaları ve SQL migration referansları değişmeden kalmalıdır. Dinamik girdiler, değiştirilmiş gövdeler, kancalar, ek ifadeler ve zaten bildirilmiş bir sağlama toplamının değiştirilmesi reddedilir. İnceleme, kayıt defterlerini içe aktarmadan veya migration kodunu çalıştırmadan ayrıştırır.

Daha eski bir guardian, kayıt defterinin tamamını bayt bayt karşılaştırmaya devam eder. Aday CLI, herhangi bir boşaltma işlemine başlamadan önce bu kısıtlamayı açıklar. Seçili backend'i, yürütme sahibini ve uygulama süreçlerini koruyarak `migrationChecksumMetadata: 1` özelliğine sahip bir guardian kurmak için [mevcut guardian geçişini](#updating-the-guardian) kullanın. Ardından `backend upgrade --check` komutunu ve gözden geçirilmiş backend geçişini tekrarlayın. Bu işlem sahip değişimi gerektirmez; diğer sahip yetenek değişiklikleri ayrı bir bakım işlemi olarak kalır.

Bu uyumluluk denetimi tarafından hiçbir migration geçmişi satırı yeniden yazılmaz veya devralınmaz. Özgün yürütme zamanları da dahil olmak üzere geçmişteki null sağlama toplamları bilinmeyen olarak kalır. Daha eski bir kayıt defterine geri alma, sağlama toplamı bildirimlerini kaldırabilir ancak veritabanına kaydedilmiş sağlama toplamlarını hiçbir zaman silmez. Söz konusu eski çalışma zamanı bu bildirimleri doğrulayamayabilir; bu durum yeni bir bütünlük kanıtı olarak raporlanmamalıdır. Değiştirilmiş SQL/şema ise hâlâ aşağıda açıklanan ayrı şema planını gerektirir.

## Uyumlu şema genişletme {#compatible-schema-expansion}

Şema değişiklikleri ve backend değişimi ayrı işlemlerdir. `omnitron backend schema prepare`, çalışan master'ın veritabanını okur ve özel bir plan kaydeder; `omnitron backend schema apply` ise bu planı normal Omnitron migration'ları ile aynı Kysera danışma kilidi altında uygular veya sürdürür.

Etkin başlatıcı bu komutlardan daha eskiyse, doğrulanmış adayı doğrudan çağırın: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Bir artifaktı tek başına kurmak onu seçmez veya çalışan başlatıcıyı güncellemez. Başarılı backend etkinleştirmesinin ardından kararlı başlatıcı seçilen sürümü kullanır.

Hazırlık işleminden önce, mevcut migration kayıt defterini korurken şema genişletme protokolü 1'i destekleyen bir uyumluluk köprüsünü etkinleştirin. Bağımsız servisler için guardian'ı şema planlarını anlayan bir sürüme güncelleyin. Her iki adım da yürütme sahibini ve uygulama süreçlerini korur. Uyumluluk protokolüne sahip olmayan eski bir backend reddedilir.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Hazırlık işlemi, mühürlenmiş adayı backend olarak seçmeden veya çalıştırmadan kurar. Omnitron 0.4.13 itibarıyla backend devriyle aynı güncel sahiplik incelemesini kullanır: veritabanı incelenirken bilinen, yerel olarak sahip olunan bir yedekleme devam edebilir. Bu inceleme ne yedeklemeyi iptal eder ne de kurtarmayı onaylar. Şemanın uygulanması hâlâ güncel bir boşta kurtarma sertifikası gerektirir; hazırlık tek başına hiçbir DDL işlemine yetki vermez. Plan; her iki tam çalışma zamanı karma değerini, örneği, gerçek PostgreSQL veritabanı ve şema kimliğini, değişmemiş migration gövdelerini, sıralı kayıt defterini, kesin yeni sağlama toplamlarını, mevcut geçmişi ve korunan sahibi tanımlar. Veritabanı parolası içermez. Yalnızca adayın gözden geçirilmiş politikasında geriye dönük uyumlu genişletmeler olarak açıkça bildirilen migration'lar uygun kabul edilir. Yeni bir dosya adı tek başına yeterli değildir. Yayımlanan 0.4.13 politikası; çoğaltma alındı sonuçlarını, metrik geçmişini, küme kiralamalarını ve null atanabilir boru hattı kabul kayıtlarını kapsar. Her aday desteklediği genişletmeleri `schema-expansion-policy.ts` dosyasında bildirir. Bir çalışma zamanı geri alması, eklemeli sütunları ve verilerini korur. Gözden geçirilmiş istekleri veya kurtarma geçmişini silmek için yıkıcı bir down migration çalıştırmamalıdır. Korunan geri alma çalışma zamanını genişletilmiş şemaya ve herkese açık DTO projeksiyonuna karşı doğrulayın.

Uygulama adımı, canlı örneği ve seçimi yeniden doğrular. DDL'i yürütmeden **önce** kesin uyumluluk alındısını kalıcı olarak yayımlar, ardından Kysera'nın kilitli bağlantısı üzerinden geçmişi tekrar denetler. Veritabanı kilidi alma süresi kilit başına beş saniye, tekil ifadeler ise altmış saniye ile sınırlandırılmıştır; engellenmiş bir veritabanı, sınırsız bir şema beklemesi yerine hata üretir. Bir koordinatör kesintisi onaylanmış bir planı yarıda bırakabilir: aynı `apply` komutunu yeniden çalıştırın. İşlenmiş eklemeler kaydedilmiş sağlama toplamları sayesinde tanınır ve yeniden oynatılmaz. İlgisiz geçmiş değişiklikleri, sapma, eksik tanımlar veya farklı bir veritabanı işlemi durdurur.

Daemon günlüğü artık yeni içerik sağlama toplamlarını Kysera'nın null atanabilir checksum sütunu aracılığıyla saklar. Mevcut adlar, zaman damgaları ve bilinmeyen eski sağlama toplamları değişmeden kalır; bu işlem eski kaynağı geriye dönük olarak doğrulamaz. Salt okunur inceleme bu sütunu hiçbir zaman oluşturmaz. Migration kurulumu sırasında Kysera, mevcut kilidini elinde tutarken bu sütunu ekler. Dağıtılmış günlük ve kilit kimliği korunur.

Bir uyumluluk çalışma zamanı, yalnızca özel bir alındı kendi değişmez artifaktıyla, özgün migration gövdeleriyle, veritabanı kimliğiyle ve gözlemlenen her gelecek sağlama toplamıyla eşleştiğinde gelecekteki migration geçmişini kabul eder. Bu durum, bir migration işlendikten sonra koordinatörün planı tamamlandı olarak işaretlemeden önce sonlandığı bir soğuk yeniden başlatmayı da destekler. Bilinmeyen veya sağlama toplamı olmayan gelecek satırları reddedilir. Bir uyumluluk çalışma zamanı, kendisine ait olmayan migration'ları geri alamaz.

`d52ccdde` içeren derlemelerde, **Linux storage degraded** uyarısı master üzerinde `018_host_storage_alert` PostgreSQL migration'ını ve SQLite düğümlerinde `002_host_storage_alert` migration'ını ekler. Genişletmeden önce, yerel olarak üretilen uyarıları kimliği doğrulanmış bir düğümden alınan olaylardan ayırt edebilen uyumlu bir backend çalıştırın. Omnitron, korunan yazıcıyı ve kesin migration gövdesini doğrular. Kaynağı tespit edilemeyen önceki bir olay, geçmişte doğrulanmamış olarak kalır. Master, yerel alındısında yeni şemayı her iki mühürlenmiş çalışma zamanına bağlar. Bir SQLite düğümü kendi migration'ını başlangıçta uygular ve yerel geçmişi bozulmadan o uyumlu backend'e geri dönebilir. [Ana makine depolama tanılaması](./diagnostics.md#host-storage-health)

Korunan köprüye geri dönmek için `backend upgrade <bridge-dist> --schema-plan <same-plan>` komutunu kullanın. Şema genişletilmiş olarak kalır. Hem yükseltme hem de geri alma işlemleri uygulanan planı ve veritabanını yeniden doğrular; `--schema-plan` genel bir uyumluluk geçersiz kılma seçeneği değildir. Geri alma gereksinimi devam ettiği sürece planı, alındıyı, alındı dizinini ve her iki mühürlenmiş sürümü saklayın.

Omnitron 0.4.13 itibarıyla, durdurulmuş bir yönetilen örnek aynı uygulanmış kanıtı kullanarak kurulu bir çalışma zamanını seçebilir:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Veritabanı, özel yönetilen ortam üzerinden incelenir. Özgün geri alma ikilisi sabitlenmiş olarak kalır; düzeltilmiş bir aday, hedefin eksiksiz master ve düğüm migration ağacını korumalıdır. Yayımlanmış onay, veritabanı kimliği, kayıt defteri sırası, sağlama toplamları ve geçmiş yeniden doğrulanır. İnceleme salt okunur PostgreSQL oturumları kullanır. Hiçbir DDL veya yeni onay ima edilmez. Normal durdurulmuş servis gereksinimi ve altyapı incelemesi yine geçerlidir. Gözden geçirilmiş bilinmeyen bir yedekleme gibi diğer kalıcı biçimler, SQL şeması uyumlu olsa bile daha eski bir backend'i bağımsız olarak yasaklayabilir.

Uygulama düzeyinde bir geri almanın ardından, eklemeli şema halihazırda işlenmiş olabilir. **Birebir aynı migration tanımlarına** sahip düzeltilmiş bir aday için, korunan ve uygulanmış plandan yeni bir bağlama hazırlayın:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Hazırlık işlemi; özgün mühürlenmiş çalışma zamanlarını, veritabanı kimliğini, kayıt defteri sırasını, migration gövdelerini, sağlama toplamlarını ve eksiksiz yürütme geçmişini doğrular. Özgün temel çizgiyi korur; eski bilinmeyen sağlama toplamları bilinmeyen olarak kalır. Yeni bağlamanın uygulanması aynı migration kilidini alır ve gözden geçirilmiş genişletme zaten tamamlanmış olduğunda hiçbir DDL yürütmez. Tamamlanmamış bir planın önce sürdürülmesi gerekir; yeni bir migration, değiştirilmiş geçmiş veya yabancı bir geri alma çalışma zamanı reddedilir. Özgün plan ve alındı, denetim ve geri alma için kullanılabilir durumda kalır.

Bu iş akışı şu anda master PostgreSQL genişletmelerini kapsar. Yerel düğüm SQLite geçişleri, yıkıcı şema değişiklikleri, sıralama değişiklikleri ve dağıtılmış migration gövdelerindeki düzenlemeler ayrı bir dağıtım gerektirir. Hiçbir herkese açık Console uç noktası şema planlarını veya yerel artifaktları çalıştıramaz.

## Guardian'ı güncelleme {#updating-the-guardian}

`omnitron backend guardian`, guardian'ı backend seçiminden ve yürütme sahibinden bağımsız olarak yönetir. Desteklenen kullanıcı servisleri ve uygun root sahipliğindeki Linux sistem servisleri için `omnitron backend guardian prepare` bir plan kaydeder ve `omnitron backend guardian apply` bu planı uygular veya kaldığı yerden sürdürür:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

`guardian prepare` komutuna `packages/0/dist` alt dizinini değil, mühürlenmiş çalışma zamanı kök dizinini verin. Derlenmiş bu dizin `backend upgrade` komutunun girdisidir; guardian yükleyicisi kendi dosyalarını çalışma zamanı manifestinden çözümler. İncelenmiş geri alma (rollback), bu sürümler farklı olduğunda her rolün kayıtlı yapıtını (artifact) kullanır.

`--check` seçeneğini sağlayan bir yönetim çalışma zamanı kullanın. Bu seçenek, hazırlanmış planı okur ve geçişi başlatmadan seçili backend'i, sahibi, envanteri, bekleyen işlemleri, yerel birimi (native unit) ve Linux durdurma sınırını yeniden denetler. Onay vermeden önce `phase: prepared` ve `checked: true` alanlarını inceleyin. Tamamlanmış bir plan, `checked: false` değeriyle daha önceki alındısını döndürür; bu güncel bir hazırlık denetimi değildir. Uygulama (apply) adımı, denetimleri kurulum kirası (installation lease) altında yeniden gerçekleştirir.

Güncel kanıtları inceledikten sonra aynı planı ayrı olarak uygulayın.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Kurulu başlatıcı bu komutlardan önceki bir sürüme aitse adayın `node` çalıştırılabilir dosyasını ve `packages/0/dist/cli/omnitron.js` dosyasını doğrudan çağırın. Hazırlık aşaması, mühürlenmiş yönetim çalışma zamanını doğrular ve kurar, yüklü birim dosyasını ve mevcut sahip/uygulama kimliklerini kaydeder ve özel bir plan saklar. Servisleri durdurmaz. Kayıt, kurtarma için özgün gözetim yapılandırmasını ve birimini içerir; içeriğini yayımlamayın.

Hizmet veren backend, genel soket yolunu kimliği doğrulanmış özel denetim servisi aracılığıyla sağlar. Bu yapılandırmayı okumak kurtarma sertifikası gerektirmez. `backupHandoffProtocol: 1` ile plan, geçişin iptal edebileceği yerel sahiplikteki kesin yedekleme girişimlerini de kaydeder. Hazırlık ve `--check` yalnızca bu işlemleri inceler. Geri yüklemeler, bilinmeyen sonuçlar ve yerel sahipliği doğrulanmamış işlemler engelleyici olarak kalır.

Uygulama adımı, incelenmiş referansları olağan backend devrine aktarır. Hazırlık öncesinde ve eski guardian'ı emekliye ayırmadan önce dondurulmuş kontrol noktasına karşı tekrar olmak üzere geçiş, seçili backend yapıtını ve benimseme (adoption) sözleşmesini yeniden doğrular. Zaten tamamlanmış bir girişim yeniden oynatılmadan gözlemlenir; yeni veya değişmiş bir etkin girişim yeni bir plan gerektirir. Onaylanan yedeklemeler boşaltıldıktan sonra backend sıkı kontrol noktasını alır ve bir etkinleştirme niyeti kaydeder. Omnitron ancak bundan sonra guardian'ın yerel işletim sistemi işini durdurur, birimini ve özel yapılandırmasını değiştirir ve yeni guardian'ı başlatır. Mevcut backend sürümü yeni bir denetleyici dönemiyle (epoch) geri yüklenir. Sahip ve uygulama süreçleri kendi ayrı işlerinde kalır. Backend denetimi geri yüklenirken CLI ve Console istekleri duraklatılır.

Hazırlık yanıtı kaybolursa plan, plan kimliğini, çalışma zamanı karmasını (hash), PID'yi, seçim revizyonunu, denetleyici iznini (grant) ve yapılandırma özetlerini sabitleyen kalıcı bir SHA-256 `prepareBinding` ile `preparing` durumunda kalır (iptal edildiğinde temizlenir). Aynı planı sürdürmek için özgün denetleyici biletinin ve eşleşen bağlamanın gözlemlenmesi gerekir; onaylanmamış bir hazırlığı asla tekrarlamaz veya eksik bir yanıttan başarı sonucu çıkarmaz.

Bir plan inceleme beklerken bir havuz bir worker'ı geri dönüştürebilir (recycle). Salt okunur denetim, emekliye ayırma öncesinde değişmiş bir envanteri reddederse yeni bir plan hazırlayın ve yeni PID ile envanter kanıtlarını inceleyin. Eski alındıyı saklayın. Geçiş başladıktan sonra meydana gelen bir değişiklik, özgün aşamanın ve kontrol noktasının incelenmesini gerektirir.

Plan kaldığı yerden sürdürülebilir: bir koordinatör kesintisinden sonra aynı `apply` komutunu çalıştırın. Değişmiş birimleri, farklı bir sahibi, değişmiş uygulama envanterini veya çakışan bir etkinleştirmeyi reddeder. Tamamlanmış bir plan başka bir süreç başlatmadan özgün alındısını döndürür; güncel durum için `omnitron backend status` komutunu kullanın. Önceki bir guardian'a dönmek için, saklanan mühürlenmiş çalışma zamanı için yeni bir plan hazırlayın. Veritabanı geçişi yapılmaz ve backend adayı uyumluluk denetimleri geçerliliğini korur.

Guardian değiştirme, yüklü ve bağımsız olarak durdurulabilen bir birime sahip kullanıcı launchd/systemd servislerini ve root sahipliğindeki Linux sistem servislerini destekler. Sistem kapsamı için hazırlık aşaması kurulu birimi, çalıştırılabilir dosyasını, durdurma yayılımını (stop propagation), kancaları (hooks) ve drop-in dosyalarını denetler. Uygulama adımı bu özellikleri yeniden denetler ve birimin hesabını, ortamını ve çalışma dizinini korur. Çitlenmiş filo devrinden (fenced fleet handoff) önceki kurulumlar için ayrı bir guardian planı hazırlayıp inceleyin. Yürütme sahibinin çalışma zamanını güncellemek hâlâ bir uygulama bakım penceresi gerektirir.

Linux'ta, guardian cgroup'unun tamamı yalnızca kayıtlı guardian ve backend'i içermeli, dolu alt gruplar (descendants) barındırmamalıdır. Bir ret durumunda, göreli grup ve beklenen/gözlemlenen PID'ler, dondurulmuş veya belirsiz grup durumundan ayrı olarak raporlanır. Bir sağlık incelemesi, kök grupta kısa süreliğine başka bir süreç başlatabilir. Hazırlık sırasında, her iki özgün süreç de mevcutsa Omnitron tam incelemeler arasında 1,5 saniyeye kadar bekleyebilir. Aynı süreç ömürlerini doğrular ve planı yalnızca fazladan süreç ayrıldıktan sonra kabul eder. Ret durumu devam ederse raporlanan PID'leri inceleyin. Eksik bir süreç, dolu bir alt grup veya belirsiz bir grup durumu incelemenin başarısız olmasına yol açar. İnceleme ve uygulama adımları, birimi durdurmadan önceki denetim de dahil olmak üzere mevcut kapsamı hemen denetler.

Çekirdek, `cgroup.procs` dosyasını sırasız bir süreç kümesi olarak tanımlar ve bir okuma sırasında aynı PID'yi tekrarlayabilir. Okuyucu, ek veya eksik süreçleri kesin olarak reddetmeyi sürdürürken sıralamayı ve yinelenen girişleri normalleştirir. Süreç ömürleri, çalıştırılabilir dosya kimlikleri ve cgroup üyeliği bağımsız olarak iki kez denetlenir; normalleştirme bu denetimlerden feragat etmez. Bkz. [Linux cgroup v2 arayüzü](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Kurtarma kontrol noktası izleyicisi, meşgul bir anlık görüntüyü 250 ms sonra bir kez yeniden dener. Bu, ortak beş saniyelik bir dönemin aynı fazında kısa bir metrik boşaltımını tekrar tekrar örneklemekten kaçınır. Meşgul bir sahip asla sertifikalandırılmaz: denetleyici nesli (generation), devam eden işlemler ve sahiplik revizyonu yine de uyuşmalıdır. Sürekli meşgul durum `pending` olarak kalır ve izleyiciyi durdurmak zamanlanmış yeniden denemeyi iptal eder.

## Sahip kapatma sınırları {#owner-shutdown-boundaries}

Sahip güncellemesi, backend devrinden ayrı bir bakım işlemidir. Yerel servisi kaldırmadan veya değiştirmeden önce uygulamaları özel sahip denetim servisi üzerinden boşaltın, PID'lerinin çıkış yaptığını doğrulayın, zarif (graceful) sahip kapatması isteyin ve kalıcı temiz alındısını bekleyin. Zaman aşımı başarısız bir geçiş anlamına gelir; ikinci bir sahip başlatmayın veya bir sonraki ana bilgisayara geçmeyin.

Yeni systemd sahip birimleri, cgroup'larını ve `Restart=no` ayarını korurken `SendSIGKILL=no` kullanır. Bir durdurma zaman aşımı, çözümlenmemiş süreçleri açık kurtarma için geride bırakır; zorla sonlandırmaya (forced kill) yetki vermez. Mevcut kurulu birimler, incelenmiş bir birim güncellemesine kadar eski ayarlarını korur. launchd, sonlu işletim sistemi zaman aşımını korur: sonsuz bir sistem kapatma zaman aşımı ayarlamak yerine, işini kaldırmadan önce özel zarif kapatmayı tamamlayın.

Sahip, kapatma aşamalarını günlüğe kaydeder (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Uygulama durdurma hataları, son süreç yöneticisi sonlandırma girişimini atlamaz. Başarısız olan herhangi bir uygulama durdurma, yönetici boşaltma, sonlandırma veya kalıcılaştırma adımı temiz bir alındı oluşturulmasını engeller; yinelenen kapatma çağrıları bu başarısız sonucu korur. Yerel PID ömürleri ve boş süreç grupları yine de bağımsız olarak doğrulanmalıdır. Genel uygulama `stopAll` çağrısı yöneticiyi kullanılabilir durumda bırakır; yalnızca sahip/yaşam döngüsü (owner/lifecycle) nihai kapatmasını gerçekleştirir. Temiz olmayan bir alındıyı ve yerel günlüğü koruyun. Kurtarma, kayıtlı sahip ömrü, durdurulmuş uygulama envanteri ve boş işletim sistemi süreç grupları hakkında kanıt gerektirir; tek başına bir alındıyı değiştirmek asla kanıt değildir. Açık bir mutabakat (reconciliation) kaydederken bu kanıtı ve özgün alındıyı saklayın.

Açık çökme mutabakatı, macOS'ta launchd'yi ve Linux'ta systemd sistem servislerini destekler. CLI, ayrı olarak onaylanmış bir boşaltma öncesinde yerel gözlemi mühürler ve ardından tek kullanımlık bir onay (acknowledgment) vermeden önce bunu yeniden doğrular. Hazırlık, kayıtlı tüm önceki sahip kimliklerinin sona erdiğinin kanıtlanmasını ve canlı bir sahip soketinin bulunmamasını gerektirir. Hayatta kalan bir backend/guardian ve soketi mühürlenmiş envanterde kalır; bunlar incelenebilir bir plan hazırlanmasını engellemez. Onay öncesinde, kayıtlı tüm uygulama süreçleri ve soketleriyle birlikte bunların da durdurulması gerekir. Hazırlık asla bir boşaltmaya yetki vermez veya yeni bir sahip başlatmaz. Yedek sahip, aynı kanıtları devralınan tanımlayıcılı (inherited-descriptor) bir çekirdek kilidi altında denetler (macOS'ta `lockf`, Linux'ta `flock`). Yardımcı sürecin çıkışı kilidi Node tarafından tutulur halde bırakır; sürecin ölümü ise bayat kilit dosyası silinmesine gerek kalmadan kilidi serbest bırakır. Özgün temiz olmayan alındı bozulmadan kalır ve kalıcı bir tüketim kaydı, kesintiye uğramış onay yayımlamaları genelinde yeniden oynatmayı önler.

macOS kanıtları; launchd etki alanını ve önyükleme oturumu UUID'sini, PID doğum kimliklerini, gözlemlenen alt süreçleri, tutulan süreç gruplarını ve yürütme dizini Unix soketlerini birbirine bağlar. Node dışı worker'ları da içerir. Ana bilgisayar ve süreç ömrü çitleri (fences) kararlı `kern.bootsessionuuid` değerini paylaşır; değişen eski `kern.boottime` metni asla bir yeniden başlatma kanıtı değildir. Kirli bir eski alındı korunur ve geçerli UUID'ye yalnızca açık mühürlü mutabakat ile bağlanabilir. Temiz eski kapatma alındıları olağan başlangıç için geçerli kalır; günlük birleştirme, karşılaştırılamayan canlı eski yazıcıları (writers) korur. Süreç doğumları, günlük kurtarma, yerel sahip kanıtları ve dağıtım koordinasyonu için tek bir ortak kimlik sözleşmesi aracılığıyla UTC cinsinden toplanır. Eski bir yerel saat kimliği, PID'si hayatta olduğu sürece belirsiz kalır; gözlemcinin saat dilimini değiştirmek süreç ölümünü kanıtlayamaz veya bir güncelleme çitini kaldıramaz. Yeni macOS kurtarma planları protokol 2'yi kullanır; bu nedenle daha eski kurtarma araçları UTC kimliğini yanlış yorumlamak yerine bu planları reddeder. Böyle bir plan için güncel kurtarma aracını ve sahibini kullanın; eski bir sahip ayrı olarak incelenmiş uyumlu bir kurtarma prosedürü gerektirir. Dağıtım günlükleri, kurallı (canonical) ömrün yanında boş (null) bir eski doğum alanı tutar; böylece daha eski backend'ler geri alma sırasında canlı bir yazıcıyı ihtiyatlı bir şekilde korur. Linux cgroup'larından farklı olarak süreç grupları, gözlemden önce ayrılmış ve yeni bir üst sürece bağlanmış (reparented) kayıtsız bir süreci ortaya çıkaramaz. Kayıtlı grubun tamamını sağlayın ve boşaltmayı bağımsız olarak denetleyin; eksik yerel gözlemler kurtarmayı reddeder. Kurtarma asla süreçlere sinyal göndermez veya tutamaçlarını (handles) devralmaz. Bkz. [CLI kurtarma prosedürü](./cli.md#recover-after-an-execution-owner-crash).

## Sahip günlük yönlendirmesini değiştirme {#changing-owner-log-routing}

Güncel Omnitron tarafından oluşturulan bir launchd birimi, stderr ile birlikte yapılandırılmış stdout'u da korur; systemd ise yerel günlüğü kullanır. Yollar ve saklama sınırları için bkz. [sahip ve gözetmen günlükleri](./observability.md#owner-and-supervisor-journals). Daha önce oluşturulmuş launchd birimleri hâlâ `StandardOutPath=/dev/null` içerebilir.

Yalnızca günlüklemeye yönelik bir düzeltme için tam olarak aynı sahip çalışma zamanını, Node çalıştırılabilir dosyasını, argümanları, ortamı ve yeniden başlatma politikasını koruyun. Kurulu birimi yedekleyin ve yalnızca stdout hedefini değiştirin. İşi kaldırmadan önce geri almayı hazırlayın: yalnızca disk üzerindeki bir plist dosyasını değiştirmek, canlı sahibin stdout'unu onarmaz. Backend'i ve sahibi zarifçe durdurun, temiz sahip kapatma alındısını doğrulayın, düzeltilmiş işi yeniden yükleyin ve ardından backend'i ve tam uygulama envanterini geri yükleyin. Yeni JSON kayıtlarının ve stderr çıktısının hedefe ulaştığını onaylayın. Başlatma veya uygulama sağlığı başarısız olursa aday işleri zarifçe durdurun ve kaydedilen birimi aynı sabitlenmiş çalışma zamanıyla yeniden yükleyin. Veritabanlarını ve deney verilerini koruyun; yeni yazılan verilerin üzerine eski bir veritabanı anlık görüntüsü geri yüklemeyin. Belirsiz bir sahip kapatması, otomatik bir ikinci sahip başlatmayı değil, mutabakat gerektirir.

## Uzun ömürlü RPC istemcileri {#long-lived-rpc-clients}

Arka uç, kopan bir özel soketin ardından yerleşik yürütme sahibine de yeniden bağlanır. Her bağlantı, tutulan olay imleçlerini, onayları veya mutasyonları göndermeden önce soket sahipliğini ve izinlerini yeniden denetler, ardından sahip kimliğini doğrular. Farklı bir sahip hiçbir zaman otomatik olarak benimsenmez. Gözlem yoklaması, dört saniyelik bir istek zaman aşımı sınırıyla kendi aktarımını kullanır; yavaş bir izleme isteği terk edilmiş yoklamalar biriktiremez veya uzun süren bir uygulama işlemini kesintiye uğratamaz. Bir onay hatası, bir gözlem hatasından ayrı bir tanılama kaydı oluşturur. İlgili işlem başarılı olduktan sonra her ikisi de çözümlenir.

Eşzamanlı gözlem istekleri aynı bekleyen işlemi paylaşır. Yeniden oynatmayı etkinleştirmek, halihazırda periyodik bir yoklama çalıştığı için erken dönmek yerine, kalıcılık ve onay dahil olmak üzere bu işlemin tamamlanmasını bekler. Başarısız olan bir yazma veya onay işlemi yine de sahip günlüğünde kayıt bırakır ve teslimat tanılamasını tetikler; bir gözlemin tek başına tamamlanması kalıcı teslimatın kanıtı değildir.

`createDaemonClient()` tarafından döndürülen istemciler ve filo TCP istemcisi, bir arka uç bağlantısı koptuktan sonraki ilk çağrıda yeniden bağlanır. `client.service(name)` ile elde edilen servis tutamaçları kullanılabilir durumda kalır: her çağrı, servisi geçerli bağlantı üzerinden çözümler. Keşif, serileştirme, uzak özellikler ve akış aktarımı yine Netron tarafından yönetilir.

Tekrarlanan veya eşzamanlı `Netron.connect(address)` çağrıları, ilgili örnek üzerinde tek bir kalıcı eş paylaşır. Açık bir değiştirme, zamanlanmış eski bir yeniden bağlanma girişimini iptal eder. Ayrı sorumlular veya bağımsız sahipliğe sahip bağlantılar, benzersiz kimliklere sahip ayrı Netron örnekleri gerektirir.

İkili aktarım el sıkışmalarının sınırlı bir yaşam süresi vardır. Bağlantı kesilmesi, tamamlanmamış bir bağlantıyı hemen reddeder; Netron'u durdurmak bekleyen el sıkışmalarını ve yeniden bağlanma zamanlayıcılarını iptal eder. Önceki bir bağlantıdan gelen gecikmeli bir bağlantı kesilmesi, aynı kimliğe sahip yeni bir eşi kaldıramaz.

Bağlantı koptuğunda halihazırda gönderilmiş olan bir çağrı, `pendingPacketId` değeri dahil edilerek `TransportLostError` ile hemen reddedilir. Bu bir istek zaman aşımı değil, sonucu bilinmeyen bir durumdur. **Hiçbir zaman otomatik olarak yeniden oynatılmaz:** yanıt alınamaması, bir mutasyonun işlenmediğini kanıtlamaz. Yeniden gönderip göndermemeye karar vermeden önce işlem kimliğini veya geçerli durumu inceleyin. Eski bağlantıya ait canlı akışlar ve referanslar, tüketicileri tarafından yeniden açılmalıdır.

Düzenli bir devir sırasında, kabul edilmiş işler boşaltılırken yeni istekler ve görevler açık bir `SHUTTING_DOWN` reddi alır. Zorla kesilen bir bağlantı yine de bir yanıtın ulaşılamaz kalmasına yol açabilir. Kalıcı günlük ve metrik teslimatı ayrı bir protokoldür: günlükler/giden kutuları, bir veritabanı işlemesi onaylanana kadar orijinal kimlikleri korur; böylece kaybolan onaylar güvenle yeniden oynatılabilir. Bkz. [yakalama, kalıcılık ve yeniden oynatma](./observability.md#capture-persistence-and-replay). Genel RPC çağrıları, canlı akışlar ve keyfi olay işleyicileri, aktarım yeniden bağlanmasından kalıcı teslimat özelliği kazanmaz.

Arka uç değiştirmeye güvenmeden önce uzun ömürlü tüketicileri bu istemciye güncelleyin. Arka ucu güncellemek, başka bir süreçte halihazırda yüklenmiş olan istemci kodunu değiştiremez; ham bir servis vekili tutan eski tüketiciler, güncellenmiş bağımlılıkla ayrı ve kontrollü bir yeniden başlatma gerektirir. Özellikle kayıtlı çalışma zamanı bütünlük denetimlerine sahip uygulamalar için bu bağımlılığı arka uçtan bağımsız olarak sabitleyin.

## Kısa ömürlü soket yoklamaları {#short-lived-socket-probes}

Titan PM, kaldırmayı değerlendirmeden önce eski Unix soket dosyalarını denetler. Canlı bir bağlantı, ilk sunucu karşılamasına, EOF'ye veya sınırlı 250 ms zaman aşımı süresine kadar açık kalır; yalnızca eski ve sahipsiz bir yolda alınan açık bir `ECONNREFUSED` hatası kaldırmaya izin verir. Bu, korunan bir uygulama arka uç başlatma sırasında karşılama mesajını göndermeden önce bağlantının hemen kapatılmasını önler.

Netron ayrıca bağlantı kapandığında gönderilmemiş bir karşılamayı iptal eder ve yazma sonucunu gözlemler. El sıkışma öncesinde beklenen bir kapanma bir hata ayıklama olayıdır; açık bir bağlantıdaki yazma hatası ise `connectionId`, aktarım ve `phase: handshake` bilgilerini içeren bir hatadır. Tüm aktarım yazma hatalarını bastırmayın: başarısız bir uygulama RPC'si kendi teslimat değerlendirmesini gerektirir.

## Kesintiye uğramış işlem {#interrupted-operation}

Harekete geçmeden önce orijinal komutun hatasını ve özel yürütme dizinini denetleyin. Kontrol noktası içeriklerini hiçbir zaman yazdırmayın veya yayımlamayın: çözümlenmiş yapılandırma ve ortam değişkenleri içerirler.

| Durum | Eylem |
| --- | --- |
| Genel RPC kapalıyken salt okunur durum gerekiyorsa | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` komutu durumu değiştirmeden aşamayı, `previousAdoptionChecked` ve `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` veya `unconfirmed`) değerlerini raporlar |
| Hazırlandı, orijinal arka uç henüz emekli edilmedi | `omnitron backend abort /absolute/private/handoff-ID.json` komutu onu sürdürür |
| Arka uç emekli edildi veya aday başarısız oldu; canlı arka uç yok | `omnitron backend recover /absolute/private/handoff-ID.json` komutu önceki yapıtı yeni bir dönem ile geri yükler |
| Ardıl hazır, ancak seçim yayımı kesintiye uğradı | `backend recover` yapıtı, sahibi, dönemi ve envanteri doğrular, ardından mevcut süreci onaylar |
| Geri yüklenen kaynak `ready` yayımlayıp çıktıktan sonra yönetilen macOS kullanıcısı `prepared` bekletmesi | Onaylanmamış bekletmeyi arşivlemek ve aynı sürümle devam etmeyi yetkilendirmek için önce `omnitron --json backend recover --certified-source --check`, ardından `--review <sha256>` |
| Arka uç işaretçisi ilgisiz bir canlı sürece veya orijinal etkin arka uca ait | Kurtarma devralmayı reddeder; süreci inceleyin veya henüz emekli edilmemiş bir hazırlığı iptal edin |
| Sahip sonlandı, envanter değişti veya kontrol noktası bayatladı | Otomatik kurtarma reddedilir; bakım planlamadan önce gerçek uygulama durumunu uzlaştırın |
| Günlük işlemesi belirsiz | Kurtarma, başka bir dönem hazırlamadan önce kalıcı izni okur |

Kurtarma kontrol noktaları, proje durumunun sürekli güncellenen bir yedeğini değil, belirli bir değiştirmeyi tanımlar. İlgisiz yapılandırma veya uygulama değişikliklerinden sonra yeniden oynatılmamalıdırlar.

Sahip `prepared` durumunda kalırken önceki arka ucun çıkış yaptığı yönetilen macOS kullanıcı kurulumlarında, hazırlanmış kaynak kurtarması `preparedSourceRecoveryProtocol: 1` duyuran bir değiştirme koruyucusu gerektirir. Koruyucu değişimi, `bootout` ve `bootstrap` arasında hem çıkış yapmış PID'yi hem de kaldırılmış launchd denetimini doğrular ve kesintiye uğramış bir adımı sürdürmenin hiçbir zaman yinelenen `bootout` veya `bootstrap` çağrıları üretmemesi için `bootstrap` öncesinde `started` kaydını yazar. Kalıcı bir bekletme altında koruyucu, kaybolmuş bir onayı yeniden denemek yerine yalnızca tam olarak orijinal işlenmemiş bileti iptal eder ve kalıcı `controllerId` değeriyle tek bir değiştirme bileti ister.

Bir `preparedSource` devrinde kurtarılan altyapıyı doğrularken, donmuş ve zaman aşımına uğramış bir Docker sağlık yoklaması (`exitCode: -1`), yalnızca aynı kapsayıcı kimliği, `startedAt`, çalışan/sağlıklı durum ve kesin olarak ilerleyen zaman damgaları için daha sonraki başarılı bir yoklama (`exitCode: 0`) tarafından geçersiz kılınabilir. `omnitron backend installation --recovery`, ortam denetimlerini yazıcı denetimlerinden ayırır ve kesin `stateMismatch` kategorilerini (`readiness`, `probe-identity`, `probe-time`, `state` veya `missing`) raporlar. `--certified-source` devamı sırasında, işçi havuzu rotasyonuna yalnızca uygulama üyeliği, nesiller, izlemeler ve işçi sayıları eşleştiğinde ve yerel altyapı benimsenmesi yeniden doğrulandığında izin verilir.

## Tanılama ve erişim {#diagnostics-and-access}

`omnitron status --json` komutu `execution` alanını içerir; `omnitron backend status --json` ise sahip PID/kimliğini, denetleyici dönemini, aşamayı, gözlem yaşını ve engelleyicileri raporlar. Eksik bir sahip bağlantısı uygulama durumunu belirsiz kılar. Arka uç, bir denetim kanalı hatasından uygulamaların durduğu sonucunu çıkarmaz. `execution.connection` alanı `connected`, `unavailable` veya `owner-changed` durumunu, son başarılı gözlem zaman damgasını ve somut bir hatayı raporlar. Beş saniyeden eski bir gözlem, başarısız bir istek dönmeden önce bile kullanılamaz kabul edilir. Uygulama envanteri okunamıyorsa `omnitron backend status` bağımsız denetim-durumu uç noktasını kullanır. Console Settings → General aynı bağlantı bilgilerini ve bağımsız denetim koruyucu PID'sini gösterir; durum çubuğu tutulan uygulama sayılarını bayat olarak etiketler ve arka uç erişilebilirliğini bağımsız olarak denetler.

Hem sahip hem de arka uç `df0cf685` içerdiğinde, rutin durum yoklamaları ve devir denetimleri süreç kimliklerini, sağlık durumunu ve olay imleçlerini değiş tokuş eder. Bir uygulamanın son çıktısına yönelik bir istek, isteğe bağlı olarak kuyruğunu okur. Sıralı bir yükseltme sırasında daha eski bir eş tam envanteri kullanmaya devam eder. Standart `omnitron logs` komutu, tutulan geçmiş dahil olmak üzere yakalanan kayıtları okumaya devam eder.

Sahibin sınırlı canlı gözlem arabelleği 10.000 olay tutar. Kalıcı günlük arşivi değildir. Güncellenmiş sahip/arka uç çiftleri, tüm uygulama kayıtlarını özel bir SQLite günlüğünde yakalar, ardından tam kimlikleri ve içeriği yalnızca veritabanı işlemesi ve dosya projeksiyonundan sonra onaylar. `capture: legacy-owner`, canlı günlük mesajlarının 4.096 karaktere kırpılabildiği eski geçici yolu tanımlar; yalnızca arka ucu güncelleyen bir güncelleme bunu onaramaz. Onaylanmamış canlı gözlemler değiştirmeden sonra yeniden oynatılabilir ve arabellek taşması görünür bir tanılama olarak kalır. Kalıcı teslimatı canlı arabellekten bağımsız olarak değerlendirmek için [alım durumu](./observability.md#interpreting-diagnostics) ve çoğaltma makbuzlarını kullanın.

İnsan izleyici, operatör ve yönetici rollerinin yanı sıra açık ağ gözlemcisi kimliği arka uç durumunu okuyabilir. Yapıt etkinleştirme, yerel yönetici Unix soketini gerektirir. HTTP yöneticileri bu özel denetim adresini edinemez. Netron, çağıranın kimliği için yöntem politikasını uygular. Yerel CLI, Unix soketinde işletim sistemi tarafından yetkilendirilmiş yönetici kimliğini kullanır. Console, HTTP ve WebSocket üzerinde oturum açmış hesabı kullanır. Yürütülebilir yapıt yolları yalnızca yerel yönetim arayüzü aracılığıyla kabul edilir.

Yerel uygulama topolojisi sahipte kalır. Genel arka uç aktarımları bir güncelleme boyunca yeniden bağlanır. Daemon'ın eski Netron aktarımında sunulan uygulama servislerinin doğrudan harici tüketicileri otomatik olarak sahibe yönlendirilmez; yerleşik yürütmeyi etkinleştirmeden önce bu entegrasyonları doğrulayın.

`OMNITRON_HOME=/absolute/instance` testler veya ayrı yapılandırılmış bir örnek için yalıtılmış bir daemon durum dizini seçer. Console kapsayıcıları örneğe özgü bir ada ve sahiplik etiketine sahiptir; varsayılan örnek `omnitron-nginx` adını korur. Eski bir kapsayıcının değiştirilebilmesi veya durdurulabilmesi için yapılandırma bağlaması aracılığıyla sahipliğini kanıtlaması gerekir. Console etkinleştirilmemiş bir örneğin kapatılması hiçbir zaman bir Console kapsayıcısını kaldırmaz. Uygulama yolları ve yığın altyapısı yeniden eşlenmez; ayrı dinleyiciler ve altyapı yapılandırması hâlâ gereklidir. Bir daemon'ı yalıtmak için kabuğun `HOME` değişkenini değiştirmeyin.

## Yönetilen arka uç filosunu yükseltme {#upgrade-a-fleet-of-managed-backends}

Bağımsız bir denetleyici, birbirinden bağımsız systemd gözetimine sahip en fazla
128 kayıtlı uzak Linux sunucusuna bir Omnitron arka ucunu dağıtabilir ve
etkinleştirebilir. Tüm hedeflerin sabitlenmiş bir SSH ana bilgisayar anahtarına,
sağlıklı bir yürütme sahibine ve `kernelHandoff@1` bildiren bir koruyucuya sahip
olması gerekir. Denetleyici, sunucuları istenen sırada günceller ve
etkinleştirme için bir sonraki sunucuya bağlanmadan önce her devri doğrular.
Uygulama süreçleri mevcut sahiplerinde kalır.

Filo planlaması, her düğümde adayın olağan `backend upgrade --check` komutunu
çalıştırır. Dolayısıyla CLI, Console ve yerel bir yükseltme aynı sahip
sözleşmelerini, onaylanmış veritabanı kapsamını ve geçiş uyumluluk kurallarını
kullanır. Bağımsız bir çalışan kendi SQLite kayıt defterini denetler; bir
denetleyici veya kayıtlı bir çalışan ayrıca PostgreSQL kayıt defterini de
denetler. Uyumlu sağlama toplamı meta verileri, bunu doğrulayabilen bir koruyucu
gerektirir. Gerçek şema değişiklikleri hâlâ ayrı veritabanı geçişini gerektirir;
filo geçişleri uygulamaz veya bir koruyucu reddini atlamaz. Gözetmen, incelenen
planı uygularken aday ve canlı kimlikleri yeniden doğrular.

Daha eski bir koruyucu için, bakım penceresinden önce geçişini yerel Linux
üzerinde nitelendirin. Yalıtılmış bir yerel ana bilgisayarda depo test düzeneğini
çalıştırın veya tam hizmet veren ve aday commit'ler ile tam hedef Node sürümünü
kullanarak **Qualify a managed backend handoff** iş akışını kullanın. Doğrulanmış
yerel kaynaklardan nitelendirme için GitHub ve npm yayını gerekmez. Sonuç, test
edilen tam yapıtları ve çalışma zamanı rollerini tanımlamalıdır; yalnızca
kapsayıcı tabanlı bir test, yerel hizmet gözetimini nitelendirmez. Test bir
uygulama başlatır, koruyucuyu değiştirir, sahip kimliğini doğrular ve uygulama
istekleri ile günlüklerini denetlerken bir arka uç güncellemesi ve geri alımı
gerçekleştirir.
Tam yerel senaryo önce koruyucuyu yükseltir; ardından bu koruyucu altında arka
uç değişimi ve geri alımını, çökme kurtarmasını ve kesintiye uğramış bir
koordinatörle koruyucu geri alımını doğrular. Ayrı `--backend-only` senaryosu
kasıtlı olarak özgün koruyucuyu korur ve yalnızca bu daha dar kapsamlı işlemi
nitelendirir.

Aynı yerel test düzeneği, `--owner-roundtrip` ile bir yürütme sahibi değişimini
de nitelendirir. İncelenen ayak izinin tam olarak kendi özel sayaç uygulamasını
içerdiğini ve sahip olunan hiçbir kapsayıcı bulunmadığını doğrular, ardından
olağan özet değerine bağlı yığın durdurma işlemini kullanır. Aynı işlem, korunan
eski arka uç ve adayla da çalışır; bu test düzeneği ayrı altyapı koruma
uzantısını nitelendirmez. Eski sahibin temiz bir şekilde kapandığını onaylar,
genel CLI aracılığıyla adayı seçer ve benzersiz test işletim sistemi
hizmetlerini yeniden başlatır. Yığın, açık bir başlatma yapılana kadar
durdurulmuş durumda kalmalıdır. Test düzeneği geri alma için aynı sırayı
yineler, mevcut geçiş günlüğünü birebir karşılaştırır ve kaydedilen her test
sürecinin sonlandığını denetler. Üretici günlüğü, her iki sahip değişikliği
boyunca kalıcı SQLite günlük satırlarıyla karşılaştırılır: zaman damgaları ve
çok satırlı metinler kayıp veya yinelenme olmaksızın eşleşmelidir. Her özel
Linux sahip/koruyucu hizmeti, alt süreçleri de dahil olmak üzere 2 GiB bellek,
bir CPU ve 128 görev ile sınırlandırılmıştır.
Bu senaryo gerçek bir kurulumda uygulamanın duraklatılmasını gerektirir;
başarılı bir arka uç devri, sahip değişimini nitelendirmez.

Yürütme sahibi, koruyucu ve hizmet veren arka uç üç farklı çalışma zamanı
kullanabilir. Her rolü bağımsız olarak gözlemleyin ve tam birleşimi
`--initial-guardian` ve `--initial-backend` ile nitelendirin; ikisi de
belirtilmediğinde varsayılan olarak sahip yapıtını kullanır. Geri alma, her özgün
rolü geri yükler. Örneğin, depo kök dizininden:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Bir geliştirme yığınını ve sabitlenmiş bir uygulama sürümünü aynı sahip değişimi
üzerinden test etmek için komuta `--application-sdk <installed-package>` ve
`--application-sdk-commit <full-sha>` ekleyin. SHA değerini incelenen uygulama
sürümünden alın. Test düzeneği, hizmetleri oluşturmadan önce yüklü paket adını,
temiz derleme damgasını ve commit'i doğrular. Sonuç, yürütme sahibinin commit'i
ve yapıt karma değeriyle birlikte uygulama çerçevesi commit'ini kaydeder. Bu,
denetleyiciden bağımsız olarak yayımlanan bir uygulama SDK'sını destekler.

Ana bilgisayar ve tam Node sürümü için derlenmiş mühürlü, tek kullanımlık
yapıtlar kullanın. Test düzeneği özel uygulama verilerini ve benzersiz
launchd/systemd işlerini kullanır. Linux, yalıtılmış sistem hizmetlerini
oluşturmak için izin gerektirir. Yerel GitHub nitelendirmesi, seçilen önceki ve
aday sürümlerle sahip değişimi ve geri alımını içerir; ayrı sürümlendirilmiş
hizmet veren bir sahibin etkinleştirmeden önce yine de tam rol birleşiminin
denetlenmesi gerekir.

Bir MASTER denetleyiciye ihtiyaç duyan bir proje için aynı test düzeneğini
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json` ile kullanın. Bu,
`--owner-roundtrip` ve `--backend-only` seçeneklerinden ayrı bir moddur. JSON
dosyası kullanıcıya ait, normal bir dosya olmalı, 0600 izinlerine sahip olmalı ve
açık `port` ile `httpPort` değerlerini içermelidir. Ayrı bir geri döngü
(loopback) PostgreSQL veritabanı hazırlayın ve URL'sini
`OMNITRON_DATABASE_URL` olarak iletin. Senaryo `managedMasterScenario(context)`
işlevini dışa aktarır, genel hizmetler için `context.createClient()` kullanır,
alt PID'lerini `context.track(...)` ile kaydeder ve yalnızca doğrulamaları
geçtikten sonra `{ success: true }` döndürür. Ortak test düzeneği yerel
sahip/koruyucu yaşam döngüsünün ve temizliğin sahibidir; senaryo başka bir
anonim arka plan süreci başlatmamalı veya geçişleri yinelememelidir. Harici
veritabanı/depo düzenekleri çağıranın sorumluluğundadır. Açık bir Unix
`DOCKER_HOST` değeri, çakışan Docker bağlam/TLS seçicileri temizlenmiş olarak
yerel çalışma zamanına iletilir.

Test düzeneği işletim sistemi birim dosyaları münhasıran oluşturulur ve kimlik,
içerik ve izinlere göre izlenir. Denetlenmiş bir koruyucu planı yalnızca kendi
tam değişimine yetki verir; temizlik işlemi değiştirilmiş bir dosyayı
reddeder. Bu, kurulum veya geçiş kesintiye uğradığında bile ilgisiz hizmetleri
korur. Bunlar alternatif bir üretim etkinleştirme yolu değil, yalıtılmış
nitelendirme araçlarıdır.

Başarısız olan bir kullanılabilirlik yoklaması geçiş aşamasını, ayrı HTTP ve
owner-RPC sonuçları ile sürelerini, döndürülen süreç kimliklerini ve gözlemcinin
olay döngüsü gecikmesini kaydeder. Çalıştırma çıktısındaki
`availability-probe-failed` kaydını ve korunan test düzeneği dizinindeki
`probe-failures.jsonl` dosyasını inceleyin. Uygulama ayrıca test düzeneğinin
beklenen günlük kanıtlarının yavaş yazımlarını da bildirir. `availability-final`
ve korunan `availability-summary.json`, daha sonraki bir aşama başarısız olsa
bile yoklama sayılarını tutar. Kesintiye uğramış koordinatör stdout, stderr ve
son hatasını `coordinator-result.json` içinde saklar; 180 saniyelik kontrol
noktası bütçesi tam yapıt doğrulamasını içerir. Bir alt süreç hatası, hazırlık
olarak yeniden denenmek yerine hemen bildirilir. HTTP ve RPC yoklama zaman
aşımları değişmeden kalır. Yaşam döngüsü geçişleri başarılı olsa bile bir
kullanılabilirlik hatası yine de nitelendirmeyi reddeder; tam günlük saklama ayrı
bir denetimdir.
Tek seferlik kurulum için [koruyucu geçiş prosedürünü](#updating-the-guardian)
kullanın. Filo devri yalnızca koruyucu protokolü destekledikten sonra başlar.
İlk yönetim çalışma zamanı, daha eski bir koruyucudan desteklenmeyen bir filo
devri gerçekleştirmesini istemek yerine, ayrı olarak nitelendirilmiş bir yerel
yol üzerinden kurulmalıdır.

### Partiyi denetleyiciye yayınlayın {#publish-the-batch-to-the-controller}

Filodaki her farklı Linux mimarisi ve tam Node sürümü için aynı temiz Git commit'ini derleyin ve nitelendirin. Mühürlü dizinleri denetleyicinin arka plan servisi (daemon) hesabı altında içe aktarın. Bir sürüm hattı (pipeline) bu adımı her varyant için bir kez gerçekleştirebilir. Birden fazla sunucu tek bir derlemeyi yeniden kullanabilir.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Özel katalog; kaynak commit'i, hedef platform ve Node sürümünü, çalışma zamanı SHA-256 değerini, sıkıştırılmış arşiv SHA-256 değerini ve bayt sayısını kaydeder. Aynı derlemenin tekrarlanan içe aktarımı güvenlidir. Aynı commit ve hedef için farklı bir çalışma zamanı, derleme tutarsızlığının çözülmesini gerektirir. Yayımcı, içerdiği Node ikili dosyasını çalıştırmadan yabancı mimarileri kabul edebilir. Yalnızca yerel yayımcı dosya sistemi yollarını sağlayabilir.

Alıcı düğüm, arşiv girdilerini çıkarmadan önce doğrular ve mühürlü çalışma zamanı karma (hash) değerini doğrulamadan önce doğrulanmış her normal dosyanın izinlerini geri yükler. Servis `umask 077` kullansa bile çalıştırılabilir bitler aynı kalır; alıcı süreç genelindeki maskeyi değiştirmez. Özel kip bitleri, grup/diğer kullanıcılar tarafından yazılabilir girdiler, doğrulanmış arşiv yapısının dışındaki bağlantılar ve sahiplik değişiklikleri reddedilir. Dağıtım, ne seçili çalışma zamanını değiştirir ne de bir arka ucu başlatır.

### Dağıtın, inceleyin ve etkinleştirin {#distribute-review-and-activate}

Kanarya dağıtımı ve ardından üretim dağıtımı için gerçek 40 karakterlik commit'i ve kayıtlı düğüm adlarını yerine koyun. Düğüm argümanı verilmediğinde denetleyici, tüm kayıtlı uzak düğümleri ad sırasına göre seçer. Yerel denetleyicinin kendi devir prosedürü vardır.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Planlanmış bir zaman penceresindeki nitelendirilmiş bir parti için dağıtım, nitelendirme ve etkinleştirme tek bir komuttan talep edilebilir.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

`--stage` ile denetleyici, hizmet veren her çalışma zamanını tam bir katalog varyantıyla eşleştirir, bunu kayıtlı SSH bağlantısı üzerinden aktarır ve alıcı kurulumdan doğrulayıp saklamasını ister. Hazırlama (staging), etkin seçimi korur. Halihazırda `omnitron backend install <runtime>` aracılığıyla kurulmuş derlemeleri incelemek için `--stage` seçeneğini kullanmayın. Tek bir engellenmiş hedef bile tüm planın etkinleştirilmesini önler. Başarılı bir plan; tam geri alma yapıtını (artifact), adayı, mevcut seçim revizyonunu (`fleet rollout status` tarafından yazdırılan ve Console'da **Owner and rollback details** bölümünde gösterilen `preflightSelectionRevision`), arka uç PID'sini, sahibini ve uygulama envanterini kaydeder.
Ayrıca etkin yapılandırma özetini (digest) ve tam yedekleme işlemi kimliklerini ve revizyonlarını bağlar. CLI ve Console bu iptal izinlerini uygulamadan önce gösterir; tamamlanmış yedek arşivleri korunur. Denenmemiş bir schema-5 Linux sistem geçişi doğrudan kurulumla bağımsız olarak tamamlandıysa, bunu `fleet rollout system-transition observe-external <inboxId> --review <sha256>` ile uzlaştırın ve bayatlamış bir `pending: 'prepare'` günlük (journal) girdisini `pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>` ile kullanımdan kaldırın.

Console'da **Nodes → Managed backend updates → Plan update** yolunu açın. Bir katalog commit'i seçin ve sunucuları kanarya sırasıyla seçin ya da açıkça **All registered remote nodes** seçeneğini belirleyin. Boş bir seçim tüm filoyu yetkilendirmez. Dağıtım gerekiyorsa **Stage from controller catalog** seçeneğini etkinleştirin. Sunucu bazındaki sonuçları inceleyin ve **Apply reviewed plan** seçeneğini seçin. Nodes URL'sindeki `?rollout=<plan-id>` ile `fleet rollout status <plan-id>` aynı kalıcı işleme karşılık gelir. CLI ve Console, genel parti durumunu ve her hedefin sonucunu gösterir. Hazırlık engellenirse, etkilenen hedefi Console'da veya `omnitron --json fleet rollout status <plan-id>` çıktısındaki `data.targets[].reason` alanında inceleyin. Neden alanı başarısız olan denetimi açıklar. Örneğin, guardian devam eden bir işlem bildiriyorsa, yeni bir plan hazırlamadan önce o işlemi inceleyin. Özgün alındı belgesi kendi kimliği altında erişilebilir kalır.

Gelişmiş çalışma alanı kaynak paketi paneli ayrı bir eski (legacy) işlemi raporlar.
Her başarılı devirden sonra denetleyici, uygulama hazırlığını ve sahip kimliğini kontrol eder ve bir sonraki sunucuya geçer. Kabul prosedürünüz ayrıca bir replikasyon filigranının (watermark) ilerlemesini, herkese açık bir işlemin (transaction) başarılı olmasını veya bir operatörün sonucu incelemesini gerektiriyorsa, kanarya için tek bir plan kullanın. Kalan sunucular için ikinci bir plan göndermeden önce bu denetimi tamamlayın. Yönetici oturumları bir dağıtımı (rollout) hazırlayabilir, başlatabilir ve uzlaştırabilir. Okuma erişimi, operatörlerin ve izleyicilerin ilerlemeyi takip etmesine olanak tanır. Her sunucu işlemi, işlemi başlatan yöneticinin yetkisini yeniden denetler.

Sağlıklı bir havuz rotasyonu, nitelendirmeden sonra bir PID'yi veya envanter özetini değiştirebilir. Gönderim (dispatch) henüz başlamadıysa yeni bir plan oluşturun ve güncel kimlikleri inceleyin. Denetim için özgün alındı belgesini saklayın. Bayatlamış (stale) bir ret, etkinleştirmenin gerçekleştiğine veya geri almanın çalıştığına dair kanıt değildir. Gönderimden sonra özgün kimliği inceleyin. Hâlâ çalışmakta olan bir işlemi takip edin ve başka bir plan oluşturmadan önce belirsiz bir sonucu uzlaştırın.

Otomatik kurtarma, halefin kanıtlanmış denetleyici yetkisini (grant) izler ve incelenen yapılandırmayı korur. İptal listesi boştur: geri alma, özgün incelemeden sonra başlatılan yedeklemeleri iptal edemez. Geri almanın boşaltma (drain) yapabilmesi için yeni bir etkin denemenin tamamlanması gerekir. İncelenmiş yedekleme kabulü olmayan geçmiş planlar okunabilir kalır, ancak etkinleştirilemez; geçerli protokol için yeni bir plan hazırlayın.

### Kabul edilmiş bir düğümü geri çevirin {#reverse-an-accepted-node}

Başarıyla kabul edilmiş, sağlıklı bir hedefi yeni bir plan kimliğiyle geri çevirin. Tam olarak bir düğüm adı belirtin ve önceki tam kaynak commit'ini kullanın. Tutulan çalışma zamanı zaten kurulu olduğundan `--stage` seçeneğini kullanmayın.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Uygulamadan önce JSON çıktısını inceleyin. Tam olarak bir hazır hedef olduğunu ve sahip kimliği ile PID'nin değişmediğini doğrulayın. `previous` değeri kabul edilen çalışma zamanıyla eşleşmelidir. `candidate` değeri ise ileri alındı belgesinde o düğüm için kaydedilen tam SHA-256 ile eşleşmelidir. JSON tam karma (hash) değerlerini gösterir.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Hazırlık durumu bozulduysa sonraki güncellemeleri durdurun ve seçimi, sahibi ve envanteri inceleyin. Önce belirsiz bir alındı belgesini uzlaştırın. Uzlaştırma, sonucu geri çevirmeden gözlemler. Reddedilen bir geri çevirme planı, ayrı olarak incelenmiş çitlenmiş (fenced) bir kurtarma prosedürü gerektirir.

### Bir partiyi takip edin veya kesintiye uğrayan devri kurtarın {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Nitelendirme devam ederken planlama bir kimlik döndürür. `--apply` ile CLI, incelenen kimliği göndermeden önce nitelendirmenin tamamlanmasını bekler. Otomasyon için `--json`, çağıranın eşgüçlü (idempotent) planlamaya ihtiyaç duyduğu durumlarda `--request-id <uuid>` kullanın. Aynı kimlik; istenen commit'i, düğüm seçimini ve hazırlama (staging) tercihini bağlar. Gönderimden sonra istemciyi kapatmak, kabul edilen işi denetleyici üzerinde bırakır.

Etkinleştirme hatasında denetleyici sonraki düğümlere gönderimi durdurur ve gözlemlenen sonucu kaydeder. Gönderimden önce bir ret, mevcut sürümü (incumbent) yerinde bırakır. `failed` durumundaki bir hedef, değişmemiş özgün çalışma zamanını, PID'yi ve seçim revizyonunu ifade edebilir. `rolled-back` durumundaki bir hedef ise etkinleştirmenin ardından sabitlenmiş önceki çalışma zamanına dönüş yapıldığına dair kanıt gerektirir. Yalnızca önceki yapıtı görmek bir geri alma (rollback) işlemini kanıtlamaz.

Hazırlığı başarısız olan doğrulanmış bir aday, guardian sahipliği hâlâ doğruladığı sürece geri devredilebilir. Önceden başarılı olan düğümler kabul edilmiş sürümlerini korur. Dolayısıyla önceki bir hedef `succeeded` durumundayken ve sonraki hedeflere hiç gönderim yapılmamışken bir parti `failed` durumunda olabilir. CLI ve Console, bir takip okuması kullanılamadığında yetkili uzlaştırma sonucu dahil olmak üzere hedef bazındaki bu sonuçları saklar.

Gönderim sonrası `uncertain` durumundaki bir alındı belgesi, uzlaştırma canlı kanıtları denetleyene kadar yeni bir dağıtımı engeller. Uzlaştırma, devri yeniden oynatmadan veya sağlıksız bir uygulamayı onarmadan düğümü gözlemler. Kimlik kanıtlanamazsa işlem belirsiz kalır. Uç (terminal) bir sonucu inceledikten sonra kalan tüm düğümler için yeni bir plan oluşturun.

Seçilmiş çoklu denetleyici kümeleri, liderler arasında alıcı tarafında çitleme (fencing) gerektirir; bu iş akışı söz konusu yapılandırmada gönderimi reddeder. Yürütme sahibini yükseltmek, Node sürümlerini değiştirmek veya şema değişiklikleri uygulamak ayrı ayrı nitelendirilmiş bir geçiş gerektirir. Yerel Console kapsayıcısı (container), kendi denetleyicisinin yayınlama prosedürünü izler.

### Servis birim dosyasının korunması {#service-unit-file-preservation}

Systemd kurtarması, kısıtlayıcı bir süreç umask değeri altında bile incelenen servis dosyasının sahibini ve izin bitlerini korur. Özel (exclusive) bir geçici normal dosya yazar, diske boşaltır (flush), özgün kimliği ve içeriği yeniden kontrol eder ve ardından dosyayı atomik olarak değiştirip dizinini diske boşaltır. Her iki yoldan birinde sembolik bağlantı (symlink) bulunması veya eşzamanlı bir değişiklik olması durumunda, bağlantıyı izlemek yerine değiştirme reddedilir.
