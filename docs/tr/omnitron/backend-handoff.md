---
id: "tr/omnitron/backend-handoff"
slug: "/tr/docs/omnitron/backend-handoff"
title: "Arka uç değiştirme"
description: "Yerleşik sahip uygulama süreçlerini korurken bir kontrol düzlemini değiştirin."
locale: "tr"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "1c62a1ab46b304ea"
---

# Arka uç değiştirme {#backend-replacement}

Yerleşik yürütme, arka ucu uygulamaların sahibi olan süreçten ayırır. `omnitron backend upgrade`, yerleşik sahip uygulama PID'lerini, havuzlarını, yerel topoloji rotalarını, izleyicilerini ve disk günlük yakalamasını korurken arka ucu değiştirir. CLI ve Console istekleri değiştirme sırasında duraklar ve sonrasında yeniden bağlanır; bu kesintisiz bir kontrol düzlemi erişilebilirliği değildir.

Yerleşik yürütme POSIX üzerinde isteğe bağlı olarak etkinleştirilir. Yönetilmeyen çalışmayı ve yürütme sahibi ile arka uç koruyucusu (guardian) için ayrı işletim sistemi servislerini destekler. Eski tek servisli düzen reddedilir: bir alt süreci ayırmak (detach) bağımsız servis sahipliği oluşturmaz. Sahibin veya Node çalışma zamanının değiştirilmesi hâlâ bir uygulama bakım penceresi gerektirir.

Sahip, koruyucu, düğüm topolojisi ve Console terminolojisine görsel bir giriş için
[mimari kılavuzu](./architecture.md) ile başlayın.

## Güncelleme mekanizmasını seçin {#choose-the-update-mechanism}

| Amaç | Giriş noktası | Sınır |
| --- | --- | --- |
| Yerel denetimi, Console'u ve kayıtlı yığınları güncelleme | `runtime update prepare` / `apply` | Eksiksiz yerel planı gözden geçirir ve listelenen uygulamalarını yeniden başlatabilir; bkz. [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates). |
| Yerel yerleşik arka ucu değiştirme | Yerel denetleyicisi üzerinden `backend upgrade <sealed-dist>` | Sahibi ve uygulama süreçlerini korur. Filo, başlatıcı denetleyicisini güncelleyemez. |
| Uzak yönetilen arka uçları değiştirme | `fleet rollout` veya Console **Düğümler → Yönetilen arka uç güncellemeleri** | Mühürlü derlemeleri ve CLI ile Console genelinde tek bir paylaşılan, kalıcı alındıyı (receipt) kullanır. |
| Daha eski bir bağımsız koruyucuyu önyükleme | Yerel `backend guardian prepare` ve gözden geçirilmiş `apply` | `kernelHandoff@1` kullanılmadan önce ayrı, nitelikli bir pencere. Seçili arka ucu ve sahibi korur. |
| Bağlaşık (coupled) bir ana makinenin çalışma alanı paketini değiştirme | `fleet upgrade` veya Console **Gelişmiş · çalışma alanı kaynak paketi yükseltmeleri** | Eski ana makine/uygulama sözleşmesini kullanır ve uygulamaları yeniden başlatabilir. Bağımsız olarak denetlenen ana makineler yönetilen arka uç yolunu gerektirir. |

Bağlaşık bir arka plan hizmetinden (daemon) bağımsız bir sahibe yapılan ilk geçiş hâlâ
bir uygulama bakım penceresi gerektirir. Ne bir filo planı ne de bir koruyucu güncellemesi
uygulama sahipliğini yeni bir sahip sürecine aktarır.

Yerel bir çalışma zamanı güncellemesinde, `prepare` tarafından kaydedilen her uygulamanın sağlık durumu,
`apply` ve nihai kabul boyunca kabul alt sınırı olarak kalır. Yeniden kontrolde daha kötü bir sağlık durumu
saptanması, kabul veya süreç değişikliklerinden önce güncellemeyi reddeder ve gözden geçirilmiş
planı olduğu gibi bırakır. Tek başına daha iyi bir sağlık durumu, inceleme özetini (digest) değiştirmez. Nesil (generation),
yapılandırma, çalışma zamanı rolü ve altyapı kontrolleri geçerliliğini korur; bir çalışan (worker)
rotasyonu yine de gözden geçirilmiş nesli veya envanteri geçersiz kılabilir.

Nihai kabul; tüm rolleri, uygulama hazırlığını, kaynak izlemelerini, korunan
başlatmaları, Console'u ve yerel altyapıyı tek bir gözlem zaman aşımı altında kapsar.
Geçici başlangıç hazırlığı, çakışan sahiplikten ve bilinmeyen bir sonuçtan
farklıdır. Zaman aşımına uğrayan veya kaybolan bir gözlem, doğrulanmamış alındıyı korur; tam olarak
gözlemlenmiş hizmet veren bir adayı başka bir yeniden başlatma olmadan kabul etmek için
`runtime update reconcile <digest>` komutunu kullanın. Kurtarma kararı ve komutları için
[yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates) bölümüne bakın.

Yerel servis kurulumu, arka uç RPC'si hazır olmadan önce döner. Gözden geçirilmiş
başlangıç gözlemi sırasında JSON `status`, `DAEMON_UNAVAILABLE` ve yapılandırılmış
bir yokluk durumu (`stopped`, `stale`, `silent` veya `unknown`) bildirir. İlk üçü
paylaşılan zaman aşımı içinde beklemede kalır; bilinmeyen aktarım hataları ve
çakışan kimlikler kabulü durdurur. Eksik RPC hiçbir zaman başarı
veya başka bir sahip başlatma izni olarak değerlendirilmez.

Mevcut `main` dalında soğuk başlangıç (cold startup), açık CLI komutlarıyla aynı yaşam döngüsü
servisi aracılığıyla Console oluşturmanın sahibidir. Gözden geçirilmiş plan, geçici kurtarma arka ucu
başka bir sürüme sahip olduğunda bile, güncelleme için hedef Console'u
ve geri yükleme için birebir önceki Console'u seçer. Önceden devre dışı bırakılmış bir Console
devre dışı kalmaya devam eder. Çalışma zamanı güncellemesi, rekabet eden bir
`webapp start` başlatmak yerine bu sonucu gözlemler. Sıcak arka uç devirleri (warm handoff), hizmet veren Console'u korur.
Kurtarma farklı bir sürümden Console varlıklarına ihtiyaç duyduğunda, soğuk başlatıcı
`coldConsoleProtocol: 1` özelliğini bildirmelidir. Kurtarma, adayı durdurmadan önce bu yeteneği
ve korunan Console yapıtını (artifact) doğrular; daha eski, desteklenmeyen bir
başlatıcı alındıyı ve süreçleri incelemeye açık bırakır.

Kurtarma, arka uç hiç hazır olmadığında da çalışmalıdır. `xec update local-stage`,
mühürlü bir onarım CLI'ını seçmeden veya hizmet veren bir arka uç gerektirmeden
derler ve kurar. Bu CLI, kendi çalışma zamanını etkinleştirmeden daha eski bir kesin alındıyı kurtarabilir.
macOS üzerinde dar kapsamlı bir kurtarma yolu; boş, boştaki, sahiplenilmemiş bir
aday sahibi, koruyucusunu, seçili yapıtı ve yerel süreç kanıtını bağımsız olarak doğrular.
Servislerini durdurmadan önce bu emekliye ayrılan (retiring) sahibi kaydeder, ardından
orijinal planın geri yüklemesini kullanır. Canlı bir arka uç, uygulama, çalışan (worker), bekleyen
işlem veya bilinmeyen süreç kimliği bu yolu reddeder. Alındı hiçbir zaman manuel olarak
düzenlenmez ve normal hizmet veren arka uç kurtarma kontrolleri geçerliliğini korur.

Yerel güncelleme yedekleme kabulü, arka uç değiştirme ve geri yükleme boyunca
kalıcı yerel alındıyı izler. Zamanlamalar, ayrı bir serbest bırakma bildirimi olmadan,
uç (terminal) bir alındı kalıcı hâle getirildikten sonra devam eder. Bilinmeyen yedekleme işlemleri
kaynak hak taleplerini korur; tamamlanmış bir çalışma zamanı güncellemesi bunları çözmez.

Çalışan güncelleme aracının bu sözleşmeyi uyguladığını doğrulayın ve
bağımsız olarak gözlemlenen çalışma zamanı rollerini inceleyin;
bir yapıtı tek başına hazırlamak veya kurmak onu etkinleştirmez.

## Sahip uyumluluğu {#owner-compatibility}

Uyumlu bir RPC zarfı, uyumlu yaşam döngüsü davranışı anlamına gelmez. Mühürlü bir
arka uç gerektirdiği sahip sözleşmelerini bildirir; sahip ise uyguladığı
sözleşmeleri duyurur. Mevcut `stackControl@1` sözleşmesi kalıcı
yığın niyetini (intent), kabul çitlerini (admission fences) ve doğrulanmış süreç sonlandırmasını içerir.
Yığın durdurma ve başlatma kabulü, eski iç içe adlara sahip korunan uygulamalar da
dahil olmak üzere aynı eksiksiz yığın ön ekini kapsar. İzleme ve kurtarma,
üst yığını çitlenmişken (fenced) böyle bir uygulamayı yeniden başlatamaz.

İsteğe bağlı `executionScopes@1` sahip sözleşmesi, bu kalıcı mekanizmayı
`{ project, stack, application? }` için yeniden kullanır. Özel Netron işlemleri
`inspectExecution`, `stopExecution` ve `enableExecution`, bir uygulama durdurmasını
başlatma nesline ve üst yığın revizyonuna bağlar. Bir alt çit (child fence), sahip yeniden
başlatmasından sağ çıkar; üst yığını etkinleştirmek onu temizleyemez. Alt bileşeni sürdürmek,
gözlemlenen niyet revizyonunu gerektirir. Kurulu yığın kurtarması, herhangi bir süreç başlatmadan önce
ayrı olarak çitlenmiş bir alt bileşeni reddeder. Daha eski sahipler, RPC veya kurtarma durumu
değişikliklerinden önce reddedilir.

Bu sözleşme bir sahip ilkelidir (primitive). Genel adlandırılmış `stop` işlemi,
bu kalıcı alt çiti işlemeden mevcut yürütmeyi kontrol etmeye devam eder; önyükleme kurtarması
sonrasında dışlama sözü vermek için kullanılmamalıdır. Ayrıca tek bir uygulamayı
çalışma ağacı ile bir sürüm arasında geçirmek için Console veya CLI seçicisi yoktur.
Bunu etkinleştirmek, arka uç güncellemesinden bağımsız olarak bir sahip geçişi gerektirir.
Sahibi alt sürüme düşürmeden önce alt çitleri açıkça uzlaştırın (reconcile): eski bir sahip
bunları anlamaz.

İsteğe bağlı `stoppedStackReconciliation@1` sözleşmesi, kaynağı ister seçili bir sürüm
ister kayıtlı geliştirme yapılandırması olsun, açık bir yerel yığın başlatmasının
durdurulmuş bir yığının eksiksiz uygulama grafiğini uzlaştırmasına olanak tanır.
Sahip, mevcut üst revizyonu, korunan her nesli ve canlı süreç tutamaçlarının (handles)
yokluğunu doğrular. Geçersiz kaynak izlemelerini iptal eder ve yalnızca seçili grafikte
bulunmayan kayıtları emekliye ayırır. Günlükler, sürüm arşivleri, altyapı ve diğer yığınlar
bozulmadan kalır. Durdurma ve uzlaştırma tek bir devam eden yürütme sınırını paylaşır;
paralel bir başlatma yığını yeniden açamaz.

Denetleyici, mevcut SQLite sürüm seçimini kalıcı durdurma çitinin arkasında işler.
Başarısız bir yazma, kaybolan bir yanıt veya izleyici hatası; inceleme ve açık yeniden
deneme veya geri alma için yığını çitlenmiş hâlde bırakır. Otomatik önyükleme/devam ettirme,
korunan kayıtları asla emekliye ayırmaz. Bu sözleşme arka uç devri için isteğe bağlıdır;
daha eski sahipler değişmemiş yığın üyeliğini desteklemeye devam eder ve denetleyici seçimi
değiştirmeden önce bir grafik değişikliğini reddeder. Sahibin kendisini güncellemek
hâlâ bir uygulama bakım penceresi gerektirir. Bkz.
[yerel bir yığının uygulamalarını değiştirme](./releases.md#changing-a-local-stacks-applications).

Etkinleştirmeyi planlamadan önce **adayın CLI'ını** `backend upgrade <sealed-dist> --check` ile
çalıştırın. Bu komut, bir koruyucuya yetki devretmeden veya arka ucu boşaltmadan (drain) önce
seçili örneğin sahip kimliğini ve sözleşmelerini doğrular. Devir hazırlanmadan önce
kontrol yeniden çalışır ve aday, kontrolü devralmadan önce sahibini bağımsız olarak doğrular.
Yetenek bildirimi olmayan daha eski bir sahip yeni bir gereksinimi karşılayamaz.
Sürüm uyuşmazlığı da reddedilir; daha büyük bir sürüm numarasının geriye dönük uyumlu olduğu varsayılmaz.

`backend status --json`, `execution.ownerCapabilities` alanını sunar. Eksik bir alan,
arka ucun bu sözleşmeleri bildirmediği anlamına gelir; boş bir nesne, sahibinin
hiçbir sözleşme duyurmadığı anlamına gelir. `handoffSupported: true` aktarım mekanizmasını tanımlar,
gelecekteki her arka uçla uyumluluğu değil. Gerekli bir sözleşme yoksa,
mevcut arka ucu çalışır durumda tutun ve uygulama envanteri, hazırlık bütçeleri ve
geri alma ile kontrollü bir sahip geçişi hazırlayın. Aktif dosyaları değiştirerek veya
duyurulan bir yeteneği değiştirerek reddetmeyi asla atlatmayın.

Aday ön kontrolünün (preflight) 30 saniyelik bir zaman sınırı vardır. Hatalar;
çalışma zamanı karması (hash), alt PID, geçen süre, son bildirilen yükleme aşaması,
çıkış durumu ve sınırlandırılmış stderr ile yapılandırılmış bir `BACKEND_PREFLIGHT_*` kodunu korur.
CLI JSON, Netron üzerinden taşınan aynı hata ayrıntılarını saklar. Bir yükleme ilerleme mesajı
yalnızca tanı amaçlıdır: kabul için hâlâ başarılı bir protokol yanıtı gerekir.
`not-reported` aşamasına sahip bir zaman aşımı, geçerli bir ilerleme alınmadığı anlamına gelir;
belirli bir neden ortaya koymaz veya adayı etkinleştirmeyi haklı çıkarmaz.

Sıcak bir güncelleme, hizmet veren arka uçta ve koruyucusunda `backendHandoffReviewProtocol: 1`
gerektirir. `--check --json`, denetleyici kimliğini, etkin yapılandırma özetini ve
kesin yedekleme denemelerini içeren salt okunur bir kabul döndürür. Kurtarma `pending`
durumundayken bilinen, sahip olunan bir yedeği inceleyebilir; hazır sertifikası yayınlamaz,
işi iptal etmez veya emekliye ayırmaya yetki vermez. Bilinmeyen sonuçlar, geri yüklemeler
ve yabancı işlemler incelemeyi engellemeye devam eder.

Tek başına bir `backend upgrade` anlık bir işlemdir: o çağrıda yeni bir kabul alır.
Ayrı bir `--check` bir incelemedir, kaydedilmiş bir onay değildir. Filo ve `local-sync`
planları, gözden geçirilmiş kabullerini çağrılar arasında korur.

Kabulün uygulanması, yedekleme işlem günlüğünün karşılaştır-ve-ayarla (compare-and-set)
revizyon kontrollerini kullanır. Tamamlanmış ve gözden geçirilmiş bir deneme yeniden oynatılmadan
gözlemlenir. Yeni bir deneme veya değişmiş aktif revizyon yeni bir plan gerektirir. Boşaltma (drain)
sonrasında denetleyici kontrol noktasını (checkpoint) dondurur ve kayıt defterini, etkin tanımları,
çözümlenmiş altyapı bildirimlerini ve yerel kimlikleri, yürütme ortamını, sahip iznini (grant)
ve uygulama envanterini inceleme ile karşılaştırır. Aday, emekliye ayırmadan önce yerel
altyapıyı birebir bu dondurulmuş kontrol noktasına göre denetler. Kaybolan bir hazırlama
onayı (acknowledgement) yeniden denenmez: devam etmeden önce orijinal bileti (ticket) ve kontrol
noktasını inceleyin.

## İlk geçiş {#first-transition}

Bir güncelleme planlamadan önce `omnitron backend status --json` komutunu çalıştırın. `mode: coupled`, backend'in kendi worker'larının doğrudan sahibi olduğu anlamına gelir. Bu canlı fork ve iş parçacıkları (thread'ler), yaşam döngüleri değiştirilmeden başka bir üst sürece (parent) devredilemez. **İlk geçiş, tek seferlik kontrollü bir uygulama yeniden başlatması gerektirir.** Yükseltme komutu, herhangi bir şeyi boşaltmadan (drain) veya durdurmadan önce eski tip (legacy) bir daemon'ı reddeder.

Onaylanmış bir bakım penceresi sırasında mevcut yapılandırmayı, proje kayıtlarını, çalışan envanteri ve önceki derlemeyi koruyun. Aşağıdakileri mevcut daemon yapılandırmasıyla birleştirin; kimlik doğrulama veya erişim ayarlarının üzerine yazmayın:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Dizin daemon kullanıcısına ait olmalı, `0700` izin moduna sahip olmalı ve Unix soket yolları için yeterince kısa olmalıdır (oluşturulan en uzun soket 100 bayt sınırına sığmalıdır). Kontrol noktaları (checkpoint) ve soketler `0600` kullanır. Yapılandırma serileştirilebilir olmalıdır; çalıştırılabilir kancalar (hook) uygulama önyükleme (bootstrap) modüllerinde yer almalıdır.

Mühürlenmiş (sealed) bir backend yapıtından (artifact) başlayın ve uygulama sağlığını, hazırlık durumunu (readiness), alt PID'leri, havuz üyeliğini ve kayıtlı çalışma zamanı (runtime) bütünlüğünü doğrulayın. Uygulama önyükleme worker'ları, uygulamalarının yüklü Omnitron bağdaştırıcısını (adapter) ve Titan örneğini kullanır; böylece DI kimliğini backend'in bağımlılık ağacından bağımsız olarak korur. Uyumsuz veya eksik bir bağdaştırıcı açık bir hatayla reddedilir.

## Derleme ve mühürleme {#build-and-seal}

Derleme ve test işlemlerini ayrı bir çalışma kopyasında (checkout) veya hazırlama (staging) dizininde yapın. Bağımlılıkları asla canlı bir uygulamanın altında yeniden derlemeyin. Kaynak ağacı temiz olmalı ve backend geçerli bir `BUILD.json` içermelidir.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Dondurucu (freezer), yüklü çalışma zamanı bağımlılık kapanışını (dependency closure) ve mevcut Node çalıştırılabilir dosyasını örnek hesabına ait yeni bir ağaca kopyalar, yapıt içindeki paket bağlantılarını yeniden yazar ve dosya özetlerini (hash) `RUNTIME.json` dosyasına kaydeder. Herhangi bir kurulum betiği, paket yükseltmesi veya ağ işlemi gerçekleştirmez. İsteğe bağlı `package=compiled-package-directory` argümanları, açıkça derlenmiş çalışma alanı paketlerini seçer; sürümleri yüklü grafikle eşleşmelidir. Geri alma (rollback) için mevcut mühürlenmiş yapıtı saklayın. Paket Console'u içeriyorsa, eksiksiz çıktısı `webapp/dist/index.html` konumunda bulunmalıdır; kısmi bir `webapp` dizini reddedilir. Başsız (headless) paketler bu dizini içermez. Yüklü bir yapıtı sonradan değiştirmek yerine ön ucu (frontend) mühürlemeden önce dahil edin.

Bu sürümü başlatırken yapıtın kendi Node çalıştırılabilir dosyasını ve CLI'ını kullanın:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Kalıcı kurulum ve soğuk başlatma {#permanent-installation-and-cold-start}

`backend upgrade`, backend'i boşaltmadan (drain) önce hem aday hem de geri alma (rollback) sürümlerini örneğin kalıcı deposuna kurar. Her dizin `$OMNITRON_HOME/runtime/releases/` altında tam SHA-256 değeriyle adreslenir. Kopyalama işlemi çalışan bir sürümü asla taşımaz veya üzerine yazmaz. Kopyalanan Node çalıştırılabilir dosyası, backend ve bağımlılık kapanışı yayımlanmadan ve çalıştırılmadan önce yeniden doğrulanır; farklı içeriğe sahip mevcut bir dizin reddedilir.

Başlatma seçicisi (startup selector), tam SQLite dayanıklılığıyla mevcut daemon durum deposunu kullanarak `runtime/state.db` içinde işlemsel (transactional) olarak saklanır. Mevcut sürümü, önceki sürümü, seçici revizyonunu ve ayrı olarak sabitlenmiş bir başlatıcı (launcher) sürümünü kaydeder. Münhasır (exclusive) bir kurulum kiralaması (lease), eşzamanlı yükselticileri veya seçicileri engeller; sonlanmış bir kurulumcunun kiralaması kurtarılabilir. Soğuk başlatma (cold startup), daemon başlatılana kadar bu kiralamayı paylaşarak sürüm seçimi ile PID dosyası arasındaki yarış durumunu (race condition) kapatır.

İlk başarılı yükseltmeden sonra kararlı giriş noktasını kullanın:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Farklı bir `OMNITRON_HOME` için başlatıcı, o örneğin `runtime/bin` dizininde yer alır ve örnek yolunu korur. Seçilen sürümü takip eder ve o sürümün kendi Node'unu kullanır. Normal ayrılmış (detached) ve ön plan (foreground) başlatma yolları da seçiciye uyar. Eksik, değiştirilmiş veya uyumsuz bir seçili yapıt hataya yol açar; asla bir kaynak çalışma kopyasına örtük geri dönüş yapılmaz.

Ön plan başlatması, başlatma tamamlandıktan sonra daemon sürecini çalışır durumda tutarak kurulum kiralamasını serbest bırakır. Seçilen çalışma zamanına yönlendirme yapan bir başlatıcı, o süreci bekler ve çıkış durumunu korur. Yerel CLI doğrulaması (qualification); ayrılmış başlatmayı, kurulu ön plan başlatmayı ve RPC kapatma ile halihazırda çalışan bir daemon'a yönelik tekrarlanan çağrılar dahil olmak üzere başka bir çalışma zamanından yönlendirmeyi kapsar.

Backend ve yürütme sahibi (execution owner) durdurulmuşken bir kurulum hazırlamak için:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` yalnızca kopyalar ve doğrular. `select`, çalışan bir backend veya yürütme sahibini, tamamlanmamış bir etkinleştirmeyi ve uyumsuz bir geçiş (migration) adımını reddeder. Çalışan yerleşik bir kurulum için `upgrade` kullanın. Bir sürümü seçmek eski bir devir (handoff) kontrol noktasını yeniden oynatmaz: normal bir soğuk başlatma, mevcut proje kaydını ve yapılandırmayı okur. Mevcut uygulamalara sahip canlı bir yürütme sahibi, başlatma mutabakatı yerine hâlâ doğrulanmış kurtarma gerektirir.

Etkinleştirme niyeti emekliye ayırma (retirement) öncesinde kalıcı hale getirilir; seçici yalnızca genel hazırlık durumu ve uygulama kimlik kontrolleri geçtikten sonra işlemi onaylar (commit). Koordinatör çökerse veya yayımlama başarısız olursa, tamamlanmamış etkinleştirme soğuk başlatmayı engeller. `backend recover`, ikinci bir denetleyici başlatmadan halihazırda hazır olan bir halefi doğrulayıp onaylayabilir; aksi takdirde backend'in bulunmadığını ve yürütme sahibi envanterinin değişmediğini kanıtladıktan sonra doğrulanmış geri alma sürümünü geri yükler. Bu durum sırasında yönetim tanılama ve kurtarma işlemleri kararlı başlatıcı üzerinden erişilebilir kalır. Başarılı bir etkinleştirmeden sonra kanıtlanmış yönetim sürümü kurtarma önyüklemesi (recovery bootstrap) haline gelir; başarısız bir aday onun yerini alamaz. Daha sonraki eski sürüme geri dönüşlerde bile bu yetkin yönetim sürümü korunur.

`execution/active-backend.json` bir tanılama makbuzu (receipt) olarak kalır. Kurulum veritabanı başlatma seçicisidir. Otomatik sürüm silme yoktur: seçili, geri alma ve başlatıcı sürümlerinin yanı sıra bir yürütme sahibi veya uygulama tarafından hâlâ kullanılan her yapıtı saklayın. Özellikle, kalıcı bir backend kurmak, halihazırda çalışan bir yürütme sahibini orijinal yapıtından başka bir konuma taşımaz.

## Backend'i değiştirme {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check`, istekleri boşaltmadan (drain) hem aday hem de geri alma yapıtlarını doğrular. Etkinleştirme, emekliye ayırma öncesinde doğrulamayı tekrarlar. Değiştirilmiş veritabanı geçiş (migration) dosyaları varsayılan olarak reddedilir. Uyumlu bir ana şema genişlemesi, aşağıda açıklanan ayrı ve kesin planı gerektirir. Bir değiştirme işlemi ayrıca genel giriş (ingress) açılmadan önce mevcut geçiş günlüğünü Omnitron'un paylaşılan Kysera çalıştırıcısı üzerinden inceler. Bekleyen, değiştirilmiş veya onaylanmamış bilinmeyen geçişler hazırlık durumunu reddeder; bu kontrol hiçbir zaman geçmiş oluşturmaz veya geçiş uygulamaz. Sağlama toplamı (checksum) olmayan eski kayıtlar, `omnitron migrate verify --daemon` tarafından açıkça doğrulanmamış olarak kalır. Bir geçişi ayrı olarak uygulamak yapıt uyumluluk kontrolünü atlatmaz.

Değiştirme işlemi şu sınırlar üzerinden ilerler:

1. Etkin SSH oturumlarını, dosya aktarımlarını, işlem hatlarını (pipeline) ve sürüm derlemelerini reddedin. Kabul edilmiş RPC çağrılarını, özellik (property) işlemlerini, Netron görevlerini ve altyapı mutabakatını yanıtları tamamlanana kadar boşaltın (drain).
2. Aday ve geri alma yapıtlarını doğrulayıp kurun; yerel konteyner kimliğini ve belirtimlerini doğrulayın. Proje sahipliğini, yeniden deneme geri çekilmesini (retry backoff), izleme yapılandırmasını ve uygulama kimliklerini özel bir kontrol noktasına kaydedin.
3. Metrik yoklamasını (polling) ve uyarı değerlendirmesini duraklatın. İstenen alt örneklerin toplanmasını tamamlayın ve kabul edilen grubu (batch) kalıcı olarak kaydedin. Halihazırda işlenmekte olan uyarı işlerinin tamamlanmasını bekleyin. Bu adımlar başarılı olduğunda, ilk değişikliğine izin vermeden önce yeni denetleyici yetkisini (grant) kaydedin. Yürütme sahibi, yazma ve onay (acknowledgement) işlemlerinde dönem (epoch) bilgisini kontrol eder.
4. Yalnızca backend servislerini emekliye ayırın. Yürütme sahibi uygulamaları çalıştırmaya ve günlükleri (log) yakalamaya devam eder.
5. Adayı başlatın ve mevcut altyapıyı devralın. Aday hazır olduğunda genel RPC'yi açın ve metrik yoklamasını sürdürün.
6. Genel hazırlık durumunu, yürütme sahibi kimliğini, dönemi (epoch), uygulama PID'lerini, başlangıç zamanlarını ve yeniden başlatma sayılarını doğrulayın. Emekliye ayırmayı yalnızca bunlardan sonra tamamlayın.

**Devir işlemi emekliye ayırma öncesinde zaman aşımına uğrarsa.** Hizmet veren backend yoklamaya devam eder.
Tamamlanmamış bir etkinleştirme için `omnitron --json backend installation` komutunu,
yürütme sahibi ve uygulama nesilleri (generation) için `omnitron --json status` komutunu kontrol edin.
`omnitron --json metrics`, son işlenen (committed) yazma işlemini, kuyruktaki örnekleri ve
bu süreçte düşürülen (dropped) sayıyı gösterir.

`0f4b697b` veya sonraki bir sürümden derlenmiş, hizmet veren bir backend, 30 saniyelik süre sonunda neyi beklediğini bildirir. Örneğin, `child metric sampling` bekleyen bir çekme işlemini, `metric storage flush` kalıcı kaydetme işlemini ve `writing the firing delivery receipt` bir uyarı gönderildikten sonraki veritabanı yazma işlemini belirtir. `pendingSamples` ve `writing`, o andaki metrik kuyruğunu gösterir. Bir bildirim hâlâ teslim edilirken metrik kalıcılığı tamamlanabilir. Eski derlemeler, tüm bu beklemeler için tek bir metrik zaman aşımı bildirirdi.

Bir havuz, normal geri dönüşüm (recycling) politikası kapsamında devirden sonra bir worker'ı değiştirebilir. Önce aktarım sırasında yakalanan envanteri karşılaştırın. Daha sonraki bir PID değişikliği için, yürütme sahibi günlüğündeki worker kimliğini geri dönüşüm nedeni (örneğin `max_lifetime`) ve çıkış koduyla eşleştirin.

Başarısız olan aday durdurulur ve önceki yapıt yeni bir dönem (epoch) altında başlatılır. Geri alma işlemi eski bir yetkiyi (grant) yeniden kullanmaz. Kimlik veya envanter korumasının kanıtlanamaması, hangi süreçlerin sonlandırılacağını veya yeniden başlatılacağını tahmin etmek yerine otomatik kurtarmayı durdurur.

Bir konteyner oluşturmadan önce başarısız olan bir servis, yerel Docker denetimi konteynerin bulunmadığını doğruladığında başarısız durumunu devredebilir. Kontrol noktası bu yokluğu istenen servisten ve hatasından ayrı olarak bağlar; aday bunu tekrar doğrular ve başarısızlığı korur. Erişilemeyen bir Docker daemon'ı yokluk kanıtı değildir. Önceden gözlemlenmiş ancak kayıp bir konteyner, değişmiş konteyner kimliği/belirtimi veya bu kanıttan yoksun eski bir kontrol noktası hâlâ devri reddeder. Devir işlemi altyapıyı onarmaz veya başarısız bir servisi sağlıklı hale getirmez.

### Önceki bir bağlama makbuzunu doğrulama {#historical-mounts}

Bazı eski backend'ler bağlama (mount) kayıtlarını Docker'ın döndürdüğü sırada kaydetmiştir.
Devir sırasında aday, korunan her konteyneri bir kez kontrol eder. Kanonik
karşılaştırma farklılık gösterirse, aday önceki makbuzun tamamını orijinal
sırasındaki aynı gözlemlerle karşılaştırabilir. Servisler arasında karşılaştırma
biçimlerini karıştıramaz veya alternatif sıralamalar deneyemez.

Eşleşmeden sonra izleyici (monitor) kanonik karşılaştırmalar kullanır. Kurtarma için
orijinal onayı saklar ve dönüşte kaynakları tekrar kontrol eder. Gerekli kanıt
eksikse devir durur. Değiştirilmiş bir ağ geçidi (gateway) dosyası, ayrı bir
[gözden geçirilmiş yapılandırma güncellemesi](./releases.md#prepare-gateway) gerektirir.
Çalışan bir konteyner tek başına worker'larının hangi yapılandırmayı yüklediğini kanıtlayamaz.

## Backend çökmesi sonrası kurtarma {#recovery-after-a-backend-crash}

Mühürlü bir yerleşik backend, sahip soketinin yanında, `execution/recovery.db` konumunda özel bir kurtarma günlüğü tutar. `synchronous=FULL` ayarıyla daemon SQLite deposunu yeniden kullanır. Sahiplik kayıtlarını değiştirmeden önce önceki sertifikayı kalıcı olarak geçersiz kılar; başarısız bir yazma işlemi mutasyonu reddeder. Son anlık görüntü, tanılama amacıyla özel olarak erişilebilir kalır ancak hiçbir zaman güncel bir kurtarma sertifikası olarak kabul edilmez.

Sakin durumdaki bir backend her beş saniyede bir giriş trafiğini boşaltmadan, konteyner sağlamadan veya uygulamaları duraklatmadan sahibini, proje kayıt defterini ve altyapı kayıtlarını okur. Yalnızca tamamlanmamış bir yürütme mutasyonu veya yaşam döngüsü işlemi bulunmayan kararlı bir nesli yayımlar. Etkin SSH oturumları, aktarımlar, işlem hatları ve derlemeler sertifikalandırmayı engeller. Değişmeyen anlık görüntüler yeniden yazılmaz. `execution.recovery` durumunu gerekçesiyle birlikte `pending`, `ready` veya `unavailable` olarak bildirir; bekleyen bir işlem, uygulamanın sağlık hatası değildir.

Çökmüş bir backend'i güncel sertifikasından geri yüklemek için kontrol noktası olmadan `omnitron backend recover` komutunu çalıştırın. Bu işlem canlı bir denetleyiciyi, tamamlanmamış bir etkinleştirmeyi, doğrulanmamış veya farklı bir seçili yapıtı, dışarıdan değiştirilmiş bir proje kayıt defterini, değişmiş bir sahip/denetleyici iznini veya kayıtlı uygulama envanterindeki herhangi bir farklılığı reddeder. Altyapı devralma süreci, genel kullanıma hazır olmadan önce gerçek konteyner belirtimlerini denetler. Kurtarma işlemi yeni bir çitlenmiş (fenced) izin alır ve planlı bir güncellemeyle aynı doğrulanmış değiştirme yolunu kullanır; uygulama başlatma veya geçiş (migration) işlemlerini hiçbir zaman yeniden oynatmaz.

Bir mutasyon sırasında meydana gelen çökme, kurtarmayı sertifikasız bırakabilir. Sertifika sonrasında bir uygulamanın yeniden başlatılması da dahil olmak üzere değişmiş bir süreç envanteri, otomatik devralma yerine mutabakat gerektirir. İnceleme için bildirilen gerekçeyi ve özel günlüğü kullanın; denetimin geçmesi için çalışan bir sahibi durdurmayın. Kurtarma işleminin kendisi iznini hazırladıktan sonra kesintiye uğrarsa çalışma zamanı kurulumu, `omnitron backend recover /absolute/private/handoff-ID.json` için açık devir kontrol noktasını kaydeder.

Ek hedefli kurtarma ve yükseltme denetimleri:

- **Sertifikalı aday geri alma:** Bir aday backend, son envanter denetimi başarısız olmadan önce kendi kurtarma sertifikasını zaten yayımladıysa `omnitron backend recover <checkpoint> --certified-candidate --check` ve `--review <sha256>` ile geri almayı önizleyin ve uygulayın.
- **Soğuk güncel durum kurtarma:** İncelenmiş bir yazıcı `unconfirmed` bekletmesi altında çıktıktan sonra `omnitron backend installation --recovery` (`userServiceBinding`) çıktısını inceleyin ve kurtarmayı önce `omnitron backend recover --current-state --check`, ardından `--review <digest>` ile gözden geçirin.
- **Guardian kontrol noktası ve ön denetimli yükseltme:** Mevcut bir kurtarma kontrol noktasından `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` ile bir guardian değiştirmesi hazırlayın veya kaydedilmiş bir denetim dosyasına bağlı bir yükseltmeyi `omnitron backend upgrade <dist> --from-check <file>` ile yürütün.
- **İlerleme raporlama ve otomatik yerel eşitleme:** `omnitron --json runtime update` sırasında stderr üzerinde satır sonuyla ayrılmış ilerleme olaylarını akışa almak için `OMNITRON_UPDATE_PROGRESS=1` ayarlayın. Değişmemiş bir yerel geliştirme kapsamı için `pnpm exec xec update local-auto --status` ve `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` komutlarını (veya ana bilgisayar yükseltmeleri için `pnpm exec xec host-update` komutunu) kullanın.
- **Studio ve Flows geri alma uyumluluğu:** Bir denetleyiciyi daha eski bir mühürlü sürüme geri almadan önce `shared/controller-journal-formats.json` (`studioProviders: 1`) dosyasını kontrol edin ve etkin Studio ekip turlarını, eşzamanlı bağdaştırıcı oturumlarını ve eş akış aktarımlarını boşaltın veya çitleyin; bir günlük formatından daha eski olan bir denetleyici, daha yeni oda veya akış aktarım kayıtlarını güvenli bir şekilde yeniden açamaz.

Günlük kendi başına bir işletim sistemi denetleyicisi kurmaz veya sahip/ana bilgisayar arızasından kurtarma garantisi vermez. Yönetilmeyen modda, backend'in öldüğünü kanıtladıktan sonra kurtarmayı başlatmak için hâlâ bir operatöre veya harici denetleyiciye ihtiyaç vardır.

## Bağımsız işletim sistemi denetimi {#independent-os-supervision}

`executionHost.enabled` etkinken, `omnitron service install --prepare` süreçleri durdurmadan veya işletim sistemi servislerini yüklemeden `runtime/supervision-plan` altına incelenebilir bir plan yazar. Plan, özel çalışma zamanı yapılandırmasını ve her iki servis tanımını içerir. Çalışan bir backend için hazırlık aşaması mevcut kurtarma sertifikasını gerektirir ve ortam değişkenlerini o süreçten alır. Bekleyen bir sertifika için 15 saniyeye kadar bekler; yayıncının ilerleyebilmesi için denemeler arasında kurulum kiralamasını (lease) serbest bırakır. Her deneme kabul kontrollerini yineler; sertifika hem mevcut backend PID'siyle hem de seçili çalışma zamanıyla eşleşmelidir. Süresi dolan bir bekleme somut ret nedenini bildirir ve kısmi bir plan yayımlamaz. Bu bekleme hiçbir zaman süreçleri durdurmaz veya kurtarma doğrulamasını atlamaz. Kurulum, duraklama boyunca hazırlanmış ortamı korur ve bunu kurulumu yapan kabuğun (shell) değerleriyle değiştirmez. Etkin ve yönetilmeyen bir sahip (owner), işletim sistemi servis sahipliğini yerinde değiştiremez: `omnitron service install` öncesinde kontrollü bir ilk kapatma işlemini tamamlayın. Kurulum, çalışan bir backend veya sahibi örtük olarak durdurmak yerine işlemi reddeder.

Varsayılan plan her iki rolü de seçili çalışma zamanına sabitler. Kurulu farklı bir sahip hazırlamak için `omnitron service install --prepare --owner-runtime <sha256>` komutunu kullanın. Standart yapıt (artifact) doğrulayıcısı, seçili backend'e karşı mühürlenmiş baytları, yerel (native) uyumluluğu ve yürütme yeteneklerini kontrol eder. Plan her iki özeti (hash) kaydeder ve her rolü kendi yürütülebilir dosyasından oluşturur; kurulum, aynı sahip ve seçili backend özetlerini ve servis kapsamını gerektirir. Bu, oluşturulan servis dosyalarını düzenlemeden açıkça nitelendirilmiş bir kurtarma kombinasyonuna izin verir. Uygulama veya veri şeması uyumluluğunu kanıtlamaz: kaynak izleme (source-watch) sınırlamaları da dahil olmak üzere bunları ayrı olarak nitelendirin.

Örneği (instance) durdurduktan sonra, kurulu farklı bir sahibi veya yeni seçilmiş bir backend'i incelemek için `omnitron service install --prepare` komutunu yineleyin. Hazırlık; kaydedilmiş planın yapısını, örneğini, yürütme dizinini, servis kapsamını ve yerel rol kimliklerini doğrular. Hazırlığı yapan kabukta karşılık gelen değişkenler olmasa bile, gizli anahtarları (secrets) dahil olmak üzere kaydedilmiş özel ortamı birebir kopyalar. Geçersiz bir kayıtlı veri reddedilir; hazırlık işlemi bunu kabuk varsayılanlarıyla değiştirmez. Kurulumdan önce yeni planı inceleyin. Açık bir hazırlık işlemi bu bağlamaları kaydedene kadar kurulum, değiştirilmiş sahip veya backend seçimlerini reddetmeye devam eder.

Hazırlık ve kurulum, çalışma zamanı işlem kilidini paylaşır. Kurulum ayrıca launchd işlerinin kaldırılmış (unloaded) olmasını veya systemd birimlerinin kuyrukta bekleyen bir iş olmadan etkin değil (inactive) durumda olmasını gerektirir ve etkin dosyaları yazmadan önce süreç kanıtlarını yeniden kontrol eder. Bilinmeyen işletim sistemi sorgu sonuçları kurulumu reddeder. Planlı bir sahip bakım penceresi için önce hazır bir kurtarma sertifikası, bekleyen işlemi olmayan hazır bir guardian ve yerleşmiş bir çalışma zamanı seçimi şart koşun; bir sertifika, devir (handoff) tamamlanmadan önce hazır hale gelebilir.

Bir sahip bakım penceresi için her uygulama yığınını (stack) `stack stop <project> <stack> --keep-infrastructure --dry-run` ile inceleyip durdurun, ardından aynı modu inceleme özetiyle (review digest) yürütün. Bu işlem; veritabanlarını, önbellekleri, diğer yığın kapsayıcılarını, sahipliği ve seçili sürümleri korurken uygulama devam ettirmeyi (resume) kalıcı olarak devre dışı bırakır ve izleyici (watcher)/kurtarma başlatmalarını engeller (fencing). Yerel sahip servislerini kapatmadan önce süreç çıkışını ve düğüm başına her alındı bilgisini (receipt) doğrulayın. Plan altyapının erişilebilir kalmasını gerektirdiğinde tam bir yığın durdurma işlemini bunun yerine kullanmayın. Korunan kapsayıcılar tek başına uygulama veya veri şeması kurtarma güvenliğini kanıtlamaz; tam sürümleri ve alan (domain) kurtarmasını ayrı olarak nitelendirin. Yeni sahip doğrulandıktan sonra, incelenen sürümleri açıkça başlatın ve sağlık durumlarını kontrol edin. Bir backend veya sahip yeniden başlatması, bakım durdurmasını sessizce geri almamalıdır.

Sahip, macOS'ta `dev.omnitron.owner` veya Linux'ta `omnitron-owner.service` içinde çalışır. Mevcut daemon servisi, tüm backend nesillerine sahip olan bir guardian çalıştırır. CLI ile aynı değiştirme ve sertifikalı kurtarma işlevlerini kullanır. CLI yükseltmeleri ve kurtarma işlemleri kendi özel Unix soketi üzerinden yönlendirilir; böylece kabuktan başlatılan bir halef işletim sistemi denetiminden kaçamaz. Seçili backend'in özel kontrol kimliği, denetleyici (supervisor) aramasından önce örnek ana dizinini (instance home) belirler; özel bir genel soket hiçbir zaman çağıran kabuğun varsayılan örneğine yönlendirilmez. Kurtarma, örneği doğrulanmış kontrol noktasından (checkpoint) veya sertifikalı günlükten (journal) alır ve yürütme dizinini kontrol eder. Bir guardian başka bir örneğin yükseltmesini veya kurtarmasını reddeder. Hiçbir genel HTTP uç noktası bu soketi dışa açmaz.

Periyodik bir guardian sağlık denetimi bir operatör işlemini temsil etmez. Bu salt okunur denetim tamamlanırken bir komut, en fazla on saniye boyunca kabul (admission) rezerve edebilir. İkinci bir komut, etkin kurtarma veya kapatma reddedilir. Kabul, işe başlamadan önce izolasyon kontrollerini yineler. Zaman aşımına uğrayan bir komut daha sonra asla yürütülmez ve `operationPending` rezerve edilen komutu içerir. Düzeltme guardian içinde yer alır: yalnızca backend'i değiştirmek eski bir guardian'ın kabul davranışını güncelleyemez.

Yönetilen sahibi kabul etmeden önce backend; yerel launchd/systemd ana PID'lerini, guardian üst sürecini ve Linux'ta ayrı sahip/backend cgroup'larını doğrular. Yapılandırma veya ortam bayrakları tek başına izolasyon sağlayamaz. Servis giriş noktaları, çalışma zamanını içe aktarmadan önce sabitlenmiş yapıtlarını doğrular. Backend adayları guardian'ın süreç grubunda kalır; sahip ve uygulama süreçleri kendi ayrı servislerinde kalır.

Bir backend çökerse, guardian onu yalnızca sertifikalı bir kontrol noktasından veya kayıtlı bir kesintiye uğramış etkinleştirmeden geri yükler. Guardian çökerse, işletim sistemi onu yeniden başlatır ve aynı sahiplik kontrolleri uygulanır. Kurtarma yeniden denemeleri sınırlı geri çekilme (bounded backoff) kullanır ve durum kanıtlanamadığında nedenini korur. `omnitron service status`, backend erişilemez durumdayken bile guardian tanılamalarını okur; özel `execution/supervisor.log`, `supervisor-state.json` ve `backend-startup.log` dosyaları temel kanıtları sağlar. Yaşayan ve doğrulanmamış bir backend hiçbir zaman otomatik olarak çoğaltılmaz veya sonlandırılmaz.

Sahip servisi, aynı ana bilgisayar önyüklemesinde (boot) bir çökme sonrasında kasıtlı olarak yeniden başlatılmaz. Bazı klasik uygulamalar ayrı süreç grupları kullanır; bu nedenle yeni bir sahip, selefinin tüm süreçlerinin ortadan kalktığını varsayamaz. Kalıcı bir alındı bilgisi; temiz kapatmayı, yeni bir ana bilgisayar önyüklemesini ve belirsiz sahipliği birbirinden ayırır. Sahip kurtarmasından önce hayatta kalan süreçleri uzlaştırın; yalnızca alındı bilgisini değiştirmek uzlaştırma değildir. Normal `omnitron down` hem servisleri hem de uygulamaları durdurur ve `omnitron up` bunları yeniden başlatır. Yalnızca backend'i kapsayan işletim sistemi yeniden başlatmaları, sertifikalı bir kontrol noktası mevcut olduğunda uygulamaları korur.

Sistem kapsamı (system scope) için, root olmayan örnek sahibi olarak `omnitron service install --scope system --prepare` ile hazırlık yapın, ardından bir yöneticinin incelenen birim (unit) dosyalarını bildirilen yollarına kurmasını sağlayın. Sistem birimleri bu hesabı açıkça adlandırır. Uygulama çalışma zamanını root olarak hazırlamayın veya gizli anahtarları birim ortam yönergelerine kopyalamayın. Özel denetim kaydı gerekli çalışma zamanı ortam değerlerini korur; birim tanımları yalnızca örnek yolunu taşır.

### Mevcut bir Linux düğümünü taşıma {#migrating-an-existing-linux-node}

Bağlaşımlı (coupled) bir daemon, uygulama süreçlerinin sahibidir. Bağımsız sistem servislerine ilk geçişi kontrollü bir uygulama yeniden başlatması gerektirir. Sonraki **backend** değiştirmeleri; sahibi, uygulama PID'lerini ve çalışma zamanı bağımlılık bağlamalarını korur. Sahibin kendisini değiştirmek yine de bir bakım penceresi gerektirir.

O düğümün Node yürütülebilir dosyasını ve kurulu bağımlılıklarını kullanarak mühürlenmiş bir kopya hazırlayın. Hiçbir şeyi durdurmadan önce uygulama önyükleme (bootstrap) okuyucularını, operasyonel sağlığını, özel soket izinlerini, yerel denetleyici kimliğini ve kayıtlı ortamını doğrulayın. Eski yapılandırmayı, birim tanımlarını, proje kayıtlarını ve çevrimiçi SQLite yedeklerini kaydedin; çalışan kurulumun yanında yeni sahip/backend birimlerini ve somut bir geri alma (rollback) prosedürünü hazırlayın.

Bir sahip değiştirmesi ayrıca her iki yönde de soğuk uygulama kurtarma kontrolleri gerektirir. Aday ve geri alma sürümleri için gerçek proje kayıtlarına, yapılandırma girdilerine ve seçili arşivlere karşı standart sürüm kabulünü çalıştırın. Çalışan bir uygulamanın korunan başlatma tutamacı (launch handle), bu girdiler değiştikten sonra yeni bir sahibin sürümünü yükleyebileceğini kanıtlamaz. Tek başına başarılı backend devir kontrolleri bu kurtarmayı nitelendirmez. Bakım penceresinden önce bildirim sapmalarını (declaration drift) çözün; kurtarma sırasında özet (digest) doğrulamasını atlamayın.

Önyükleme alt süreçleri ve havuzları, uygulamanın bildirilen `cwd` değerini kullanır; bu yoksa proje dizinine geri döner. Kalıcı dosyalar oraya veya açıkça yapılandırılmış bir veri dizinine aittir, hiçbir zaman mühürlenmiş sahip çalışma zamanına değil. Bu sınırı gerçek alt süreçlerle doğrulayın; değişmemiş bir paket özeti, kurulu bir çalışma zamanı ağacına yapılan beklenmedik yazma işlemlerini mazur göstermez.

Mevcut örnek hesabını, ana dizinini ve uygulama bağımlılık bağlamalarını koruyun. Root sahipliğindeki eski bir kurulumu başka bir hesaba geçirmek ayrı bir taşımadır: uygulama dosyalarını, kimlik bilgilerini ve kapsayıcı erişimini etkileyebilir. Otomatik `service install --prepare` akışı, yeni sistem kurulumları için root olmayan bir hesap gerektirmeye devam eder. Root sahipliğindeki mevcut bir örneğin yönetici tarafından incelenmiş taşınması, bu kimliği ve özel kontrol yollarını açıkça korumalıdır; ikinci bir daemon'a veya paylaşılan soketlere yetki vermez.

Onaylanan bakım penceresi sırasında dosya izlemeyi devre dışı bırakın, uygulamaları zarifçe durdurun, süreçlerinin sonlandığını doğrulayın ve ardından eski daemon'ı kullanımdan kaldırın. Yerleşik yürütmeyi (resident execution) etkinleştirin, mühürlenmiş çalışma zamanını seçin ve bağımsız olarak denetlenen iki servisi kurun. Sahibi backend'den önce başlatın. Başka bir düğüme geçmeden önce orijinal uygulama envanterini, operasyonel sağlığı, hazır kurtarma sertifikasını, ayrı yerel cgroup'ları ve kalıcı günlük teslimatını doğrulayın.

Süreç başlatma ile alan (domain) hazırlığını ayrı planlayın. Bir akış işleyicisi, eksiksiz bir gözlem penceresini yeniden oluştururken çevrimiçi olabilir; sağlıklı bir bağlantı veya çalışan bir PID, çıktılarının kullanılabilir olduğunun kanıtı değildir. Kabul bütçesini iş yükünün gerçek veri gereksinimlerine, başlatma gecikmesine ve örnekleme temposuna göre belirleyin. Örneğin, beş dakikalık bir girdi penceresi sınırda ek bir tam dakika gerektirebilir. Genel bir dört dakikalık sağlık zaman aşımı, gereksiz bir geri almaya zorlar ve bu girdide ikinci bir boşluk yaratır.

Bekleyen en son kontrolü, nedenini ve geçen bekleme süresini kaydedin. Sonradan gerçekleşen başarılı bir bağlantı, tanılamadaki daha önceki bir soket hatasının yerini alır; gerçek engel alan sağlığı olduğunda bu bayat hatayı bildirmeyin. Orijinal sağlık sonucunu koruyun ve geçene kadar bağımlı çıktıları bekletin. Bir veri penceresi uyarısını temizlemek için hiçbir zaman tamlık uydurmayın, kaçırılmış bir tahmini yeniden oynatmayın veya sağlıklı bir toplayıcıyı tekrar tekrar yeniden başlatmayın. Geri alma doğrulamasına da aynı hazırlık gereksinimlerini dahil edin. Çalışma zamanı geri yüklemesi başarılı olmuş ancak veri hazırlığı bekliyorsa, bu durumları ayrı ayrı bildirin ve bakım kaydını kapatmadan önce kurtarmayı doğrulayın.

Geri alma işlemi servis sahipliğini, yapılandırmayı ve korunan çalışma zamanını geri yükler. Önce yeni sahibin ve uygulama süreçlerinin durduğunu kanıtlamalıdır. Yeni yazılan günlükleri, replikasyon onaylarını ve uygulama verilerini koruyun: geçiş öncesi bir SQLite anlık görüntüsünü bunların üzerine geri yüklemeyin. Tanılama için başarısız geçişin çalışma zamanı ve yürütme günlüklerini saklayın.

Uzak uygulama dağıtımı, yerleşmiş ve mühürlenmiş yönetilen bir backend'i seçili çalışma zamanı, yerel guardian üst süreci ve ayrı sahip/backend cgroup'ları aracılığıyla tanır. Bayat bir seçim veya eşleşmeyen bir süreç reddedilir. Bağlaşımlı `fleet upgrade` iş akışı, herhangi bir uygulamayı durdurmadan veya yeniden bağlamadan önce bağımsız olarak denetlenen bir düğümü reddeder. Kayıtlı uzak yönetilen backend'ler için `fleet rollout`, yerel denetleyici için ise `backend upgrade <sealed-runtime>/packages/0/dist` kullanın. Uygulamalar tarafından hala referans verilen çerçeve (framework) paketlerini koruyun.

## Mevcut migrasyonlarda checksum üst verisi {#checksum-metadata-on-existing-migrations}

Mevcut bir prosedürel migrasyona bildirilmiş bir checksum eklemek, şema işlemini değiştirmez. Soğuk seçim (cold selection) ve backend değişimi tarafından kullanılan ortak uyumluluk denetimi, bu değişikliği yalnızca tüm migrasyon dosya ve klasörleri değişmemişse ve bu sabit (literal) checksum özellikleri kaldırıldıktan sonra kayıt defterinin (registry) çalıştırılabilir sözdizimi birebir aynıysa kabul eder. Adlar, sıralama, içe aktarılan `up`/`down` bağlamaları ve SQL migrasyon referansları değişmeden kalmalıdır. Dinamik girdiler, değiştirilmiş gövdeler, kancalar (hooks), fazladan ifadeler ve halihazırda bildirilmiş bir checksum değerinin değiştirilmesi reddedilir. İnceleme işlemi, kayıt defterlerini içe aktarmadan veya migrasyon kodunu çalıştırmadan ayrıştırır.

Daha eski bir guardian, kayıt defterinin tamamını bayt bayt karşılaştırmaya devam eder. Aday CLI, herhangi bir boşaltma (draining) işlemine başlamadan önce bu kısıtlamayı açıklar. Seçili backend'i, yürütme sahibini (execution owner) ve uygulama süreçlerini koruyarak `migrationChecksumMetadata: 1` özelliğine sahip bir guardian kurmak için [mevcut guardian geçişini](#updating-the-guardian) kullanın. Ardından `backend upgrade --check` komutunu ve gözden geçirilmiş backend geçişini tekrarlayın. Bu işlem yürütme sahibi değişimi gerektirmez; diğer sahip yeteneği değişiklikleri ayrı bir bakım işlemi olarak kalır.

Bu uyumluluk denetimi tarafından hiçbir migrasyon geçmişi satırı yeniden yazılmaz veya devralınmaz. Geçmişteki boş (null) checksum değerleri, özgün yürütme zamanları da dahil olmak üzere bilinmiyor olarak kalır. Daha eski bir kayıt defterine geri dönmek (rollback) checksum bildirimlerini kaldırabilir, ancak veritabanına kaydedilmiş checksum değerlerini asla silmez. Söz konusu eski çalışma zamanı bu bildirimleri doğrulayamayabilir; bu durum yeni bir bütünlük kanıtı olarak raporlanmamalıdır. Değiştirilmiş SQL/şema ise hâlâ aşağıda açıklanan ayrı şema planını gerektirir.

## Uyumlu şema genişletme {#compatible-schema-expansion}

Şema değişiklikleri ve backend değişimi birbirinden ayrı işlemlerdir. `omnitron backend schema prepare` çalışan master düğümün veritabanını okur ve özel bir plan kaydeder; `omnitron backend schema apply` ise bu planı normal Omnitron migrasyonlarıyla aynı Kysera danışma kilidi (advisory lock) altında uygular veya kaldığı yerden devam ettirir.

Etkin başlatıcı (launcher) bu komutlardan daha eski bir sürüme aitse, doğrulanmış adayı doğrudan çağırın: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Tek başına bir yapıt (artifact) kurmak onu seçmez veya çalışan başlatıcıyı güncellemez. Başarılı bir backend etkinleştirmesinin ardından kararlı başlatıcı, seçilen sürümü kullanır.

Hazırlık işleminden önce, mevcut migrasyon kayıt defterini korurken şema genişletme protokolü 1'i destekleyen bir uyumluluk köprüsünü (compatibility bridge) etkinleştirin. Bağımsız servisler için guardian'ı şema planlarını anlayan bir sürüme güncelleyin. Her iki adım da yürütme sahibini ve uygulama süreçlerini korur. Uyumluluk protokolüne sahip olmayan eski bir backend reddedilir.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Hazırlık işlemi, mühürlenmiş (sealed) adayı backend olarak seçmeden veya çalıştırmadan kurar. Omnitron 0.4.13'ten itibaren, backend devriyle (handoff) aynı güncel sahiplik incelemesini kullanır: veritabanı incelenirken yerel olarak sahiplenilmiş bilinen bir yedekleme devam edebilir. Bu inceleme ne yedeklemeyi iptal eder ne de kurtarmayı onaylar. Şemanın uygulanması hâlâ güncel bir boşta kurtarma sertifikası (idle recovery certificate) gerektirir; tek başına hazırlık işlemiyle hiçbir DDL işlemine yetki verilmez. Plan; her iki tam çalışma zamanı karma değerini (hash), örneği (instance), gerçek PostgreSQL veritabanı ve şema kimliğini, değişmemiş migrasyon gövdelerini, sıralı kayıt defterini, kesin yeni checksum değerlerini, mevcut geçmişi ve korunan yürütme sahibini tanımlar. Hiçbir veritabanı parolası içermez. Yalnızca adayın gözden geçirilmiş politikasında geriye dönük uyumlu genişletmeler olarak açıkça bildirilen migrasyonlar nitelik kazanır. Yeni bir dosya adı tek başına yeterli değildir. Yayınlanan 0.4.13 politikası; replikasyon alındı sonuçlarını, metrik geçmişini, küme kiralamalarını (cluster leases) ve null atanabilir ardışık düzen kabul kayıtlarını kapsar. Her aday, desteklediği genişletmeleri `schema-expansion-policy.ts` içinde bildirir. Çalışma zamanı geri alması (rollback), eklenen sütunları ve verilerini korur. Gözden geçirilmiş istekleri veya kurtarma geçmişini silmek için yıkıcı bir down migrasyonu çalıştırmamalıdır. Korunan geri alma çalışma zamanını, genişletilmiş şemaya ve herkese açık DTO projeksiyonuna göre doğrulayın.

Uygulama (apply) işlemi canlı örneği ve seçimi yeniden doğrular. DDL çalıştırmadan **önce** kesin uyumluluk alındısını kalıcı olarak yayınlar, ardından Kysera'nın kilitli bağlantısı üzerinden geçmişi tekrar denetler. Veritabanı kilidi edinimi kilit başına beş saniye, tekil ifadeler ise altmış saniye ile sınırlandırılmıştır; engellenmiş bir veritabanı ucu açık bir şema beklemesi yerine hata üretir. Koordinatör kesintisi onaylanmış bir planı yarım bırakabilir: aynı `apply` komutunu yeniden çalıştırın. İşlenmiş (committed) eklemeler kaydedilmiş checksum değerlerinden tanınır ve yeniden oynatılmaz. İlgisiz geçmiş değişiklikleri, kayma (drift), eksik tanımlar veya farklı bir veritabanı işlemi durdurur.

Daemon günlüğü (journal) artık yeni içerik checksum değerlerini Kysera'nın null atanabilir checksum sütunu üzerinden saklar. Mevcut adlar, zaman damgaları ve bilinmeyen eski checksum değerleri değişmeden kalır; bu durum eski kaynağı geriye dönük olarak onaylamaz. Salt okunur inceleme bu sütunu asla oluşturmaz. Migrasyon kurulumu sırasında Kysera, mevcut kilidini elinde tutarken bu sütunu ekler. Dağıtılmış günlük ve kilit kimliği korunur.

Bir uyumluluk çalışma zamanı, gelecekteki migrasyon geçmişini yalnızca özel bir alındı kendi değişmez yapıtıyla (immutable artifact), özgün migrasyon gövdeleriyle, veritabanı kimliğiyle ve gözlemlenen her gelecek checksum değeriyle eşleştiğinde kabul eder. Bu durum, bir migrasyon işlendikten sonra ancak koordinatör planı tamamlandı olarak işaretlemeden önce sonlandığında yapılan soğuk yeniden başlatmayı da destekler. Bilinmeyen veya checksum içermeyen gelecek satırları reddedilir. Bir uyumluluk çalışma zamanı, kendisine ait olmayan migrasyonları geri alamaz.

`d52ccdde` içeren derlemelerde, **Linux storage degraded** uyarısı master düğümde `018_host_storage_alert` PostgreSQL migrasyonunu ve SQLite düğümlerinde `002_host_storage_alert` migrasyonunu ekler. Genişletmeden önce, yerel olarak üretilen uyarıları kimliği doğrulanmış bir düğümden alınan olaylardan ayırt edebilen uyumlu bir backend çalıştırın. Omnitron korunan yazıcıyı (writer) ve kesin migrasyon gövdesini doğrular. Kökeni belirlenemeyen önceki bir olay geçmişte doğrulanmamış olarak kalır. Master düğüm, yerel alındısında yeni şemayı her iki mühürlenmiş çalışma zamanına da bağlar. Bir SQLite düğümü kendi migrasyonunu başlangıçta uygular ve yerel geçmişi bozulmadan söz konusu uyumlu backend'e geri dönebilir.
[Ana makine depolama tanılama](./diagnostics.md#host-storage-health)

Korunan köprüye geri dönmek için `backend upgrade <bridge-dist> --schema-plan <same-plan>` komutunu kullanın. Şema genişletilmiş olarak kalır. Hem yükseltme hem de geri alma işlemleri uygulanan planı ve veritabanını yeniden doğrular; `--schema-plan` genel bir uyumluluk geçersiz kılma (override) seçeneği değildir. Geri alma gereksinimi devam ettiği sürece planı, alındıyı, alındı dizinini ve her iki mühürlenmiş sürümü saklayın.

Omnitron 0.4.13'ten itibaren, durdurulmuş bir yönetilen örnek (managed instance) aynı uygulanmış kanıtı kullanarak kurulu bir çalışma zamanını seçebilir:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Veritabanı, özel yönetilen ortam üzerinden incelenir. Özgün geri alma ikili dosyası (binary) sabitlenmiş olarak kalır; düzeltilmiş bir aday, hedefin eksiksiz master ve düğüm migrasyon ağacını korumalıdır. Yayınlanmış onay, veritabanı kimliği, kayıt defteri sırası, checksum değerleri ve geçmiş yeniden doğrulanır. İnceleme işlemi salt okunur PostgreSQL oturumları kullanır. Herhangi bir DDL veya yeni onay varsayılmaz. Normal durdurulmuş servis gereksinimi ve altyapı incelemesi hâlâ geçerlidir. Gözden geçirilmiş bilinmeyen bir yedekleme gibi diğer kalıcı biçimler, SQL şeması uyumlu olsa bile daha eski bir backend'i bağımsız olarak yasaklayabilir.

Uygulama düzeyinde bir geri almanın ardından, eklemeli (additive) şema halihazırda işlenmiş olabilir. **Birebir aynı migrasyon tanımlarına** sahip düzeltilmiş bir aday için, korunan ve uygulanmış plandan yeni bir bağlama (binding) hazırlayın:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Hazırlık işlemi; özgün mühürlenmiş çalışma zamanlarını, veritabanı kimliğini, kayıt defteri sırasını, migrasyon gövdelerini, checksum değerlerini ve eksiksiz yürütme geçmişini doğrular. Özgün taban çizgisini (baseline) korur; eski bilinmeyen checksum değerleri bilinmiyor olarak kalır. Yeni bağlamanın uygulanması aynı migrasyon kilidini alır ve gözden geçirilmiş genişletme halihazırda tamamlanmışsa hiçbir DDL çalıştırmaz. Tamamlanmamış bir plan önce kaldığı yerden devam ettirilmelidir; yeni bir migrasyon, değişmiş geçmiş veya yabancı bir geri alma çalışma zamanı reddedilir. Özgün plan ve alındı, denetim ve geri alma için erişilebilir kalır.

Bu iş akışı şu anda yalnızca master PostgreSQL genişletmelerini kapsar. Yerel düğüm SQLite geçişleri, yıkıcı şema değişiklikleri, sıralama değişiklikleri ve dağıtılmış migrasyon gövdelerinde yapılan düzenlemeler ayrı bir kullanıma alma (rollout) süreci gerektirir. Hiçbir herkese açık Console uç noktası şema planlarını veya yerel yapıtları çalıştıramaz.

## Guardian'ı güncelleme {#updating-the-guardian}

`omnitron backend guardian`, guardian'ı backend seçiminden ve yürütme sahibinden bağımsız olarak yönetir. Desteklenen kullanıcı servisleri ve uygun root sahipliğindeki Linux sistem servisleri için `omnitron backend guardian prepare` bir plan kaydeder ve `omnitron backend guardian apply` bu planı uygular veya sürdürür:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

`guardian prepare` komutuna `packages/0/dist` alt dizinini değil, mühürlü çalışma zamanı kökünü verin. Söz konusu derlenmiş dizin `backend upgrade` için girdi niteliğindedir; guardian yükleyicisi kendi dosyalarını çalışma zamanı manifestosundan çözümler. Bu sürümler farklılaştığında, gözden geçirilmiş geri alma işlemi her rolün kayıtlı yapıtını kullanır.

`--check` seçeneğini sunan bir yönetim çalışma zamanı kullanın. Bu seçenek, hazırlanmış planı okur ve geçişi başlatmadan seçili backend'i, yürütme sahibini, envanteri, bekleyen işlemleri, yerel birimi ve Linux durdurma sınırını yeniden denetler. Onay öncesinde `phase: prepared` ve `checked: true` alanlarını inceleyin. Tamamlanmış bir plan önceki alındısını `checked: false` ile döndürür; bu güncel bir hazırlık denetimi değildir. Uygulama adımı, kurulum kirası altında denetimleri yeniden gerçekleştirir.

Güncel kanıtları inceledikten sonra aynı planı ayrı olarak uygulayın.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Kurulu başlatıcı bu komutlardan önceki bir sürüme aitse, adayın `node` çalıştırılabilir dosyasını ve `packages/0/dist/cli/omnitron.js` dosyasını doğrudan çağırın. Hazırlık aşaması mühürlü yönetim çalışma zamanını doğrular ve kurar, yüklü birim dosyasını ve mevcut yürütme sahibi/uygulama kimliklerini kaydeder ve özel bir plan saklar. Servisleri durdurmaz. Kayıt, kurtarma amacıyla özgün gözetim yapılandırmasını ve birimi içerir; içeriğini yayımlamayın.

Hizmet veren backend, herkese açık soket yolunu kimliği doğrulanmış özel kontrol servisi üzerinden sağlar. Bu yapılandırmayı okumak için kurtarma sertifikası gerekmez. `backupHandoffProtocol: 1` ile plan, geçişin iptal edebileceği yerel sahiplikteki kesin yedekleme girişimlerini de kaydeder. Hazırlık ve `--check` bu işlemleri yalnızca inceler. Geri yüklemeler, bilinmeyen sonuçlar ve doğrulanmış yerel sahipliği olmayan işlemler engelleyici olmaya devam eder.

Uygulama adımı, gözden geçirilmiş referansları olağan backend devrine aktarır. Halihazırda tamamlanmış bir girişim yeniden oynatılmadan gözlemlenir; yeni veya değişmiş bir etkin girişim ise yeni bir plan gerektirir. Onaylanan yedeklemeler boşaltıldıktan sonra backend sıkı kontrol noktasını alır ve bir etkinleştirme niyeti kaydeder. Omnitron ancak bundan sonra guardian'ın yerel işletim sistemi işini durdurur, birimini ve özel yapılandırmasını değiştirir ve yeni guardian'ı başlatır. Mevcut backend sürümü yeni bir denetleyici dönemiyle geri yüklenir. Yürütme sahibi ve uygulama süreçleri kendi ayrı işlerinde kalır. Backend kontrolü geri yüklenirken CLI ve Console istekleri duraklar.

Hazırlık yanıtı kaybolursa plan `preparing` durumunda kalır. Aynı planı sürdürmek özgün denetleyici biletini gözlemlemelidir; onaylanmamış bir hazırlığı asla tekrarlamaz veya eksik bir yanıttan başarı sonucu çıkarmaz.

Bir plan inceleme beklerken bir havuz çalışanı geri dönüştürebilir. Salt okunur denetim, kullanımdan kaldırma öncesinde değişen bir envanteri reddederse yeni bir plan hazırlayın ve yeni PID ile envanter kanıtlarını inceleyin. Eski alındıyı saklayın. Geçiş başladıktan sonra meydana gelen bir değişiklik, özgün aşamanın ve kontrol noktasının incelenmesini gerektirir.

Plan kaldığı yerden sürdürülebilir: bir koordinatör kesintisinden sonra aynı `apply` komutunu çalıştırın. Değişmiş birimleri, farklı bir yürütme sahibini, değişmiş uygulama envanterini veya çakışan bir etkinleştirmeyi reddeder. Tamamlanmış bir plan başka bir süreç başlatmadan özgün alındısını döndürür; güncel durum için `omnitron backend status` komutunu kullanın. Önceki bir guardian'a dönmek için, saklanan mühürlü çalışma zamanına yönelik yeni bir plan hazırlayın. Veritabanı geçişi yapılmaz ve backend adayı uyumluluk denetimleri geçerliliğini korur.

Guardian değişimi, kullanıcı launchd/systemd servislerini ve yüklü, bağımsız olarak durdurulabilen bir birime sahip root sahipliğindeki Linux sistem servislerini destekler. Sistem kapsamı için hazırlık aşaması kurulu birimi, çalıştırılabilir dosyasını, durdurma yayılımını, kancaları ve drop-in yapılandırmalarını denetler. Uygulama aşaması bu özellikleri yeniden denetler ve birimin hesabını, ortamını ve çalışma dizinini korur. Çitli filo devrinden önceki kurulumlar için ayrı bir guardian planı hazırlayıp inceleyin. Yürütme sahibinin çalışma zamanını güncellemek hâlâ bir uygulama bakım penceresi gerektirir.

Linux'ta, tüm guardian cgroup'u yalnızca kayıtlı guardian ve backend'i içermeli ve dolu alt gruplara sahip olmamalıdır. Bir ret durumunda, göreli grup ve beklenen/gözlemlenen PID'ler, donmuş veya belirsiz grup durumundan ayrı olarak raporlanır. Bir sağlık denetimi kök grupta kısa süreliğine başka bir süreç başlatabilir. Hazırlık sırasında Omnitron, her iki özgün süreç de mevcut olduğunda tam denetimler arasında 1,5 saniyeye kadar bekleyebilir. Aynı süreç ömürlerini doğrular ve planı yalnızca fazladan süreç ayrıldıktan sonra kabul eder. Ret durumu devam ederse raporlanan PID'leri inceleyin. Eksik bir süreç, dolu bir alt grup veya belirsiz bir grup durumu denetimin başarısız olmasına yol açar. İnceleme ve uygulama adımları, birimi durdurmadan önceki denetim de dahil olmak üzere mevcut kapsamı anında denetler.

Çekirdek, `cgroup.procs` dosyasını sırasız bir süreç kümesi olarak tanımlar ve bir okuma sırasında bir PID'yi tekrarlayabilir. Okuyucu, ek veya eksik süreçleri kesin olarak reddetmeyi sürdürürken sıralamayı ve tekrarlanan girdileri normalleştirir. Süreç ömürleri, çalıştırılabilir dosya kimlikleri ve cgroup üyeliği birbirinden bağımsız olarak iki kez denetlenir; normalleştirme bu denetimlerden feragat etmez. Bkz. [Linux cgroup v2 arayüzü](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Kurtarma kontrol noktası izleyicisi, meşgul bir anlık görüntüyü 250 ms sonra bir kez yeniden dener. Bu, kısa bir metrik boşaltımını paylaşılan beş saniyelik bir periyodun aynı fazında tekrar tekrar örneklemekten kaçınır. Meşgul bir yürütme sahibi hiçbir zaman onaylanmaz: denetleyici nesli, devam eden işlemler ve sahiplik revizyonu yine de uyuşmalıdır. Kalıcı olarak meşgul durum `pending` olarak kalır ve izleyiciyi durdurmak zamanlanmış yeniden denemeyi iptal eder.

## Yürütme sahibi kapatma sınırları {#owner-shutdown-boundaries}

Yürütme sahibi güncellemesi, backend devrinden ayrı bir bakım işlemidir. Yerel servisi kaldırmadan veya değiştirmeden önce uygulamaları özel yürütme sahibi kontrol servisi aracılığıyla boşaltın, PID'lerinin sonlandığını doğrulayın, yürütme sahibinin düzgün kapatılmasını isteyin ve kalıcı temiz alındısını bekleyin. Zaman aşımı başarısız bir geçiş anlamına gelir; ikinci bir yürütme sahibi başlatmayın veya sonraki ana bilgisayara devam etmeyin.

Yeni systemd yürütme sahibi birimleri, cgroup'larını ve `Restart=no` ayarını korurken `SendSIGKILL=no` kullanır. Bir durdurma zaman aşımı, çözümlenmemiş süreçleri açık kurtarma için bırakır; zorla sonlandırmaya yetki vermez. Mevcut kurulu birimler, gözden geçirilmiş bir birim güncellemesine kadar eski ayarlarını korur. launchd ise sonlu işletim sistemi zaman aşımını korur: sonsuz bir sistem kapatma zaman aşımı ayarlamak yerine, işini kaldırmadan önce özel düzgün kapatmayı tamamlayın.

Yürütme sahibi kapatma aşamalarını günlüğe kaydeder (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Uygulama durdurma hataları, son süreç yöneticisi sonlandırma girişimini atlamaz. Başarısız olan herhangi bir uygulama durdurma, yönetici boşaltma, sonlandırma veya kalıcılık adımı temiz bir alındı oluşmasını engeller; tekrarlanan kapatma çağrıları bu başarısız sonucu korur. Yerel PID ömürleri ve boş süreç grupları yine de bağımsız olarak doğrulanmalıdır. Herkese açık uygulama `stopAll` çağrısı yöneticiyi kullanılabilir durumda bırakır; nihai kapatmayı yalnızca yürütme sahibi/yaşam döngüsü gerçekleştirir. Temiz olmayan bir alındıyı ve yerel günlüğü saklayın. Kurtarma işlemi, kayıtlı yürütme sahibi ömrü, durdurulmuş uygulama envanteri ve boş işletim sistemi süreç grupları hakkında kanıt gerektirir; tek başına bir alındıyı değiştirmek asla kanıt değildir. Açık bir mutabakat kaydederken bu kanıtı ve özgün alındıyı koruyun.

Açık çökme mutabakatı, macOS'ta launchd'yi ve Linux'ta systemd sistem servislerini destekler. CLI, ayrı olarak onaylanmış bir boşaltmadan önce yerel gözlemi mühürler, ardından tek kullanımlık bir onay düzenlemeden önce bunu yeniden doğrular. Hazırlık, kayıtlı tüm önceki yürütme sahibi kimliklerinin gittiğinin kanıtlanmasını ve canlı bir yürütme sahibi soketinin bulunmamasını gerektirir. Hayatta kalan bir backend/guardian ve soketi mühürlü envanterde kalır; bunlar incelenebilir bir plan hazırlamayı engellemez. Onay öncesinde, kayıtlı tüm uygulama süreçleri ve soketleriyle birlikte bunların da durdurulması gerekir. Hazırlık hiçbir zaman bir boşaltmaya yetki vermez veya yeni bir yürütme sahibi başlatmaz. Yerine geçen yürütme sahibi, aynı kanıtları devralınmış tanımlayıcı çekirdek kilidi (macOS'ta `lockf`, Linux'ta `flock`) altında denetler. Yardımcı sürecin çıkması kilidin Node tarafından tutulmaya devam etmesini sağlar; süreç ölümü ise bayat kilit dosyası silinmesine gerek kalmadan kilidi serbest bırakır. Özgün temiz olmayan alındı bozulmadan kalır ve kalıcı bir tüketim kaydı, kesintiye uğrayan onay yayımlamalarında yeniden oynatmayı önler.

macOS kanıtları launchd alan adını ve önyükleme oturumu UUID'sini, PID doğum kimliklerini, gözlemlenen alt süreçleri, tutulan süreç gruplarını ve yürütme dizini Unix soketlerini birbirine bağlar. Node dışı çalışanları da içerir. Ana bilgisayar ve süreç ömrü çitleri kararlı `kern.bootsessionuuid` değerini paylaşır; eski `kern.boottime` metninin değişmesi asla bir yeniden başlatma kanıtı değildir. Kirli bir eski alındı korunur ve mevcut UUID'ye yalnızca açık mühürlü mutabakat ile bağlanabilir. Temiz eski kapatma alındıları olağan başlatma için geçerliliğini korur; günlük birleştirme karşılaştırılamaz canlı eski yazıcıları tutar. Süreç doğumları; günlük kurtarma, yerel yürütme sahibi kanıtları ve dağıtım koordinasyonu için tek bir paylaşılan kimlik sözleşmesi aracılığıyla UTC cinsinden toplanır. Eski bir yerel saat kimliği, PID'si yaşarken belirsizliğini korur; gözlemci saat dilimini değiştirmek süreç ölümünü kanıtlayamaz veya bir güncelleme çitini serbest bırakamaz. Yeni macOS kurtarma planları protokol 2'yi kullanır; bu nedenle önceki kurtarma araçları UTC kimliğini yanlış yorumlamak yerine bunları reddeder. Böyle bir plan için güncel kurtarma aracını ve yürütme sahibini kullanın; eski bir yürütme sahibi ayrı olarak incelenmiş uyumlu bir kurtarma prosedürü gerektirir. Dağıtım günlükleri, eski backend'lerin geri alma sırasında canlı bir yazıcıyı ihtiyatlı bir şekilde koruyabilmesi için kanonik ömrün yanında boş bir eski doğum alanı tutar. Linux cgroup'larından farklı olarak süreç grupları, gözlemden önce ayrılmış ve yeni bir üst sürece bağlanmış kayıtsız bir süreci ortaya çıkaramaz. Kayıtlı grubun tamamını sağlayın ve boşaltmayı bağımsız olarak denetleyin; eksik yerel gözlemler kurtarmayı reddeder. Kurtarma işlemi süreçlere asla sinyal göndermez veya tanıtıcılarını devralmaz. Bkz. [CLI kurtarma prosedürü](./cli.md#recover-after-an-execution-owner-crash).

## Yürütme sahibi günlük yönlendirmesini değiştirme {#changing-owner-log-routing}

Güncel Omnitron tarafından oluşturulan bir launchd birimi, stderr ile birlikte yapılandırılmış stdout çıktısını da saklar; systemd ise yerel günlüğü kullanır. Yollar ve saklama sınırları için bkz. [yürütme sahibi ve denetleyici günlükleri](./observability.md#owner-and-supervisor-journals). Önceden oluşturulmuş launchd birimleri hâlâ `StandardOutPath=/dev/null` içerebilir.

Yalnızca günlüklemeye yönelik bir düzeltme için birebir aynı yürütme sahibi çalışma zamanını, Node çalıştırılabilir dosyasını, argümanları, ortamı ve yeniden başlatma ilkesini koruyun. Kurulu birimi yedekleyin ve yalnızca stdout hedefini değiştirin. İşi kaldırmadan önce geri almayı hazırlayın: yalnızca diskteki bir plist dosyasını değiştirmek canlı yürütme sahibinin stdout çıktısını onarmaz. Backend'i ve yürütme sahibini düzgün bir şekilde durdurun, temiz yürütme sahibi kapatma alındısını doğrulayın, düzeltilmiş işi yeniden yükleyin, ardından backend'i ve birebir aynı uygulama envanterini geri yükleyin. Yeni JSON kayıtlarının ve stderr çıktısının hedefe ulaştığını onaylayın. Başlatma veya uygulama sağlığı başarısız olursa aday işleri düzgün bir şekilde durdurun ve kaydedilmiş birimi aynı sabitlenmiş çalışma zamanıyla yeniden yükleyin. Veritabanlarını ve deney verilerini koruyun; yeni yazmaların üzerine eski bir veritabanı anlık görüntüsünü geri yüklemeyin. Belirsiz bir yürütme sahibi kapanması, otomatik ikinci bir yürütme sahibi başlatmayı değil mutabakat gerektirir.

## Uzun ömürlü RPC istemcileri {#long-lived-rpc-clients}

Arka uç, kopan bir özel soketin ardından yerleşik yürütme sahibine de yeniden bağlanır. Her bağlantı, tutulan olay imleçlerini, onayları veya mutasyonları göndermeden önce soket sahipliğini ve izinlerini yeniden denetler, ardından sahip kimliğini doğrular. Farklı bir sahip hiçbir zaman otomatik olarak devralınmaz. Gözlem yoklaması, dört saniyelik istek zaman aşımına sahip kendi aktarım katmanını kullanır; yavaş bir izleme isteği, terk edilmiş yoklamaların birikmesine yol açamaz veya uzun süren bir uygulama işlemini kesintiye uğratamaz. Bir onay hatası, gözlem hatasından ayrı bir tanılama kaydı üretir. İlgili işlem başarıyla tamamlandıktan sonra her ikisi de çözülür.

Eşzamanlı gözlem istekleri aynı bekleyen işlemi paylaşır. Yeniden oynatmanın etkinleştirilmesi, periyodik bir yoklamanın halihazırda çalışıyor olması nedeniyle erken dönmek yerine kalıcılık ve onay dahil olmak üzere o işlemin tamamlanmasını bekler. Başarısız bir yazma veya onay işlemi yine de sahip günlüğünde kayıt bırakır ve teslimat tanılamasını tetikler; tek başına bir gözlemin tamamlanması kalıcı teslimatın kanıtı değildir.

`createDaemonClient()` tarafından döndürülen istemciler ve filo TCP istemcisi, arka uç bağlantısı koptuktan sonraki ilk çağrıda yeniden bağlanır. `client.service(name)` ile elde edilen servis tutamaçları kullanılabilir kalır: her çağrı, servisi geçerli bağlantı üzerinden çözümler. Keşif, serileştirme, uzak özellikler ve akış aktarımı yine Netron'un sorumluluğundadır.

Yinelenen veya eşzamanlı `Netron.connect(address)` çağrıları, ilgili örnek üzerinde tek bir kalıcı eş paylaşır. Açıkça yapılan bir değiştirme işlemi, zamanlanmış eski bir yeniden bağlanmayı iptal eder. Ayrı sorumlular veya bağımsız sahipliğe sahip bağlantılar, benzersiz kimliklere sahip ayrı Netron örnekleri gerektirir.

İkili aktarım el sıkışmalarının sınırlı bir yaşam süresi vardır. Bağlantı kesilmesi tamamlanmamış bir bağlantıyı derhal reddeder; Netron'un durdurulması ise bekleyen el sıkışmaları ve yeniden bağlanma zamanlayıcılarını iptal eder. Önceki bir bağlantıdan gelen geç bir kopma olayı, aynı kimliğe sahip yeni yerleştirilen eşi kaldıramaz.

Bağlantı kesildiğinde halihazırda gönderilmiş olan bir çağrı, `pendingPacketId` değerini de içerecek şekilde `TransportLostError` ile derhal reddedilir. Bu bir istek zaman aşımı değil, sonucu belirsiz bir durumdur. **Hiçbir zaman otomatik olarak yeniden oynatılmaz:** yanıtın eksik olması bir mutasyonun işlenmediğini kanıtlamaz. İsteği yeniden gönderip göndermemeye karar vermeden önce işlem kimliğini veya geçerli durumu inceleyin. Eski bağlantıya ait canlı akışlar ve referanslar tüketicileri tarafından yeniden açılmalıdır.

Düzenli bir devir sırasında, kabul edilmiş işler boşaltılırken yeni istekler ve görevler açık bir `SHUTTING_DOWN` reddi alır. Zorla kesilen bir bağlantı yine de bir yanıtın ulaşılamaz kalmasına yol açabilir. Kalıcı günlük ve metrik teslimatı ayrı bir protokoldür: günlükler/giden kutuları, bir veritabanı işlemi onaylanana kadar özgün kimlikleri korur; böylece kaybolan onaylar güvenle yeniden oynatılabilir. Bkz. [yakalama, kalıcılık ve yeniden oynatma](./observability.md#capture-persistence-and-replay). Genel RPC çağrıları, canlı akışlar ve keyfi olay işleyicileri bir aktarım yeniden bağlantısından kalıcı teslimat özelliği kazanmaz.

Arka uç değiştirmeye güvenmeden önce uzun ömürlü tüketicileri bu istemciye güncelleyin. Arka ucun güncellenmesi, başka bir süreçte halihazırda yüklenmiş olan istemci kodunu değiştiremez; ham bir servis vekili tutan daha eski tüketicilerin güncellenmiş bağımlılıkla ayrı ve kontrollü bir yeniden başlatmaya ihtiyacı vardır. Özellikle kayıtlı çalışma zamanı bütünlük denetimlerine sahip uygulamalarda bu bağımlılığı arka uçtan bağımsız olarak sabitleyin.

## Kısa ömürlü soket yoklamaları {#short-lived-socket-probes}

Titan PM, eski Unix soket dosyalarını kaldırmayı değerlendirmeden önce bunları denetler. Canlı bir bağlantı ilk sunucu selamlamasına, EOF sinyaline veya 250 ms ile sınırlandırılmış süre dolumuna kadar açık kalır; yalnızca eski ve sahipsiz bir yolda alınan açık bir `ECONNREFUSED` hatası dosyanın kaldırılmasına izin verir. Bu, arka uç başlangıcı sırasında korunan bir uygulamanın selamlamasını göndermesinden hemen önce bağlantının kapatılmasını önler.

Netron ayrıca bağlantı kapandığında henüz gönderilmemiş bir selamlamayı iptal eder ve yazma sonucunu gözlemler. El sıkışma öncesi beklenen bir kapanma bir hata ayıklama olayıdır; açık bir bağlantıdaki yazma hatası ise `connectionId`, aktarım ve `phase: handshake` bilgilerini içeren bir hatadır. Tüm aktarım yazma hatalarını bastırmayın: başarısız olan bir uygulama RPC'si kendi teslimat değerlendirmesini gerektirir.

## Kesintiye uğramış işlem {#interrupted-operation}

Harekete geçmeden önce özgün komutun hatasını ve özel yürütme dizinini kontrol edin. Denetim noktası içeriklerini asla yazdırmayın veya yayımlamayın: bunlar çözümlenmiş yapılandırmayı ve ortam değişkenlerini içerir.

| Durum | Eylem |
| --- | --- |
| Genel RPC kapalıyken salt okunur durum gerekiyor | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` durumu değiştirmeden aşamayı, `previousAdoptionChecked` ve `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` veya `unconfirmed`) değerlerini raporlar |
| Hazırlandı, özgün arka uç henüz emekliye ayrılmadı | `omnitron backend abort /absolute/private/handoff-ID.json` onu sürdürür |
| Arka uç emekliye ayrıldı veya aday başarısız oldu; canlı arka uç yok | `omnitron backend recover /absolute/private/handoff-ID.json` önceki yapıyı yeni bir dönemle geri yükler |
| Halef hazır ancak seçim yayını kesintiye uğradı | `backend recover` yapıyı, sahibi, dönemi ve envanteri doğrular, ardından mevcut süreci onaylar |
| Geri yüklenen kaynak `ready` yayımlayıp çıktıktan sonra yönetilen macOS kullanıcısı `prepared` bekletmesi | Onaylanmamış bekletmeyi arşivlemek ve aynı sürümle devam etmeye yetki vermek için önce `omnitron --json backend recover --certified-source --check`, ardından `--review <sha256>` |
| Arka uç işaretçisi ilgisiz bir canlı sürece veya özgün etkin arka uca ait | Kurtarma devralmayı reddeder; bunu inceleyin veya henüz emekliye ayrılmamış bir hazırlığı iptal edin |
| Sahip sonlandı, envanter değişti veya denetim noktası bayatladı | Otomatik kurtarma reddedilir; bakım planlamadan önce gerçek uygulama durumunu uzlaştırın |
| Günlük işlemi belirsiz | Kurtarma, başka bir dönem hazırlamadan önce kalıcı izni okur |

Kurtarma denetim noktaları proje durumunun sürekli güncellenen bir yedeğini değil, belirli bir değiştirme işlemini tanımlar. İlgisiz yapılandırma veya uygulama değişikliklerinden sonra yeniden oynatılmamalıdırlar.

Sahip `prepared` durumunda kalırken önceki arka ucun çıkış yaptığı yönetilen macOS kullanıcı kurulumlarında, hazırlanmış kaynak kurtarması `preparedSourceRecoveryProtocol: 1` bildiren bir yedek gözetmen gerektirir. Gözetmen değişimi, `bootout` ve `bootstrap` arasında hem çıkış yapmış PID'yi hem de kaldırılmış launchd gözetimini doğrular ve kesintiye uğramış bir adımı sürdürmenin hiçbir zaman yinelenen `bootout` veya `bootstrap` çağrıları yapmaması için `bootstrap` öncesinde `started` kaydını yazar. Kalıcı bir bekletme altında gözetmen, kayıp bir onayı yeniden denemek yerine yalnızca kesin olarak özgün, işlenmemiş bileti iptal eder ve kalıcı `controllerId` değeriyle tek bir yedek bilet ister.

Bir `preparedSource` devrinde kurtarılan altyapıyı doğrularken, donmuş ve zaman aşımına uğramış bir Docker sağlık yoklaması (`exitCode: -1`), yalnızca birebir aynı kapsayıcı kimliği, `startedAt`, çalışan/sağlıklı durum ve kesinlikle ilerleyen zaman damgaları için daha sonraki başarılı bir yoklama (`exitCode: 0`) ile geçersiz kılınabilir. `omnitron backend installation --recovery`, ortam denetimlerini yazıcı denetimlerinden ayırır ve kesin `stateMismatch` kategorilerini (`readiness`, `probe-identity`, `probe-time`, `state` veya `missing`) raporlar. `--certified-source` devamı sırasında, işçi havuzu rotasyonuna yalnızca uygulama üyeliği, nesiller, izlemeler ve işçi sayıları eşleştiğinde ve yerel altyapı devralması yeniden doğrulandığında izin verilir.

## Tanılama ve erişim {#diagnostics-and-access}

`omnitron status --json` çıktısı `execution` alanını içerir; `omnitron backend status --json` ise sahip PID/kimliğini, denetleyici dönemini, aşamayı, gözlem yaşını ve engelleyicileri raporlar. Eksik bir sahip bağlantısı uygulama durumunu belirsiz hale getirir. Arka uç, bir denetim kanalı hatasından uygulamaların durduğu sonucunu çıkarmaz. `execution.connection`, `connected`, `unavailable` veya `owner-changed` durumunu, son başarılı gözlem zaman damgasını ve somut bir hatayı raporlar. Beş saniyeden eski bir gözlem, başarısız bir istek dönmeden önce bile erişilemez kabul edilir. Uygulama envanteri okunamıyorsa `omnitron backend status` bağımsız denetim-durumu uç noktasını kullanır. Console Settings → General aynı bağlantı bilgilerini ve bağımsız gözetim gözetmen PID'sini gösterir; durum çubuğu tutulan uygulama sayılarını bayat olarak etiketler ve arka uç erişilebilirliğini bağımsız olarak denetler.

Hem sahip hem de arka uç `df0cf685` içerdiğinde, rutin durum yoklamaları ve devir denetimleri süreç kimliklerini, sağlık durumunu ve olay imleçlerini değiş tokuş eder. Bir uygulamanın son çıktısı için yapılan bir istek, çıktının son kısmını isteğe bağlı olarak okur. Kademeli bir yükseltme sırasında daha eski bir eş, tam envanteri kullanmaya devam eder. Standart `omnitron logs` komutu ise tutulan geçmiş dahil yakalanmış kayıtları okumayı sürdürür.

Sahibin sınırlandırılmış canlı gözlem arabelleği 10.000 olayı tutar. Bu kalıcı günlük arşivi değildir. Güncel sahip/arka uç çiftleri tam uygulama kayıtlarını özel bir SQLite günlüğünde yakalar, ardından yalnızca veritabanı işlemi ve dosya projeksiyonu tamamlandıktan sonra kesin kimlikleri ve içeriği onaylar. `capture: legacy-owner`, canlı günlük iletileri 4.096 karaktere kırpılabilen daha eski geçici yolu tanımlar; yalnızca arka uçta yapılan bir güncelleme bunu onaramaz. Onaylanmamış canlı gözlemler değiştirme sonrasında yeniden oynatılabilir ve arabellek taşması görünür bir tanılama kaydı olarak kalır. Kalıcı teslimatı canlı arabellekten bağımsız olarak değerlendirmek için [alım durumu](./observability.md#interpreting-diagnostics) ve çoğaltma makbuzlarını kullanın.

İnsan izleyici, operatör ve yönetici rolleri ile açık ağ gözlemcisi kimliği arka uç durumunu okuyabilir. Yapı etkinleştirme işlemi yerel yönetici Unix soketini gerektirir. HTTP yöneticileri bu özel denetim adresini edinemez. Netron, çağıranın kimliği için yöntem politikasını uygular. Yerel CLI, Unix soketi üzerinde işletim sistemi tarafından yetkilendirilmiş yönetici kimliğini kullanır. Console ise HTTP ve WebSocket üzerinde oturum açmış hesabı kullanır. Yürütülebilir yapı yolları yalnızca yerel yönetim arayüzü üzerinden kabul edilir.

Yerel uygulama topolojisi sahibin içinde kalır. Genel arka uç aktarımları bir güncelleme boyunca yeniden bağlanır. Daemon'ın önceki Netron aktarımı üzerinden sunulan uygulama servislerinin doğrudan harici tüketicileri otomatik olarak sahibe yönlendirilmez; yerleşik yürütmeyi etkinleştirmeden önce bu entegrasyonları doğrulayın.

`OMNITRON_HOME=/absolute/instance`, testler veya ayrı yapılandırılmış bir örnek için yalıtılmış bir daemon durum dizini seçer. Console kapsayıcıları örneğe özgü bir ada ve sahiplik etiketine sahiptir; varsayılan örnek `omnitron-nginx` adını korur. Eski bir kapsayıcı, değiştirilmeden veya durdurulmadan önce yapılandırma bağlaması aracılığıyla sahipliğini kanıtlamalıdır. Console etkin olmayan bir örneğin kapatılması hiçbir zaman bir Console kapsayıcısını kaldırmaz. Uygulama yolları ve yığın altyapısı yeniden eşlenmez; ayrı dinleyiciler ve altyapı yapılandırması yine de gereklidir. Bir daemon'ı yalıtmak için kabuğun `HOME` değişkenini değiştirmeyin.

## Yönetilen arka uç filosunu yükseltme {#upgrade-a-fleet-of-managed-backends}

Bağımsız bir denetleyici, birbirinden bağımsız systemd denetimine sahip en fazla 128 kayıtlı uzak Linux sunucusuna bir Omnitron arka ucunu dağıtabilir ve etkinleştirebilir. Tüm hedeflerin sabitlenmiş bir SSH ana bilgisayar anahtarına, sağlıklı bir yürütme sahibine (execution owner) ve `kernelHandoff@1` duyuran bir koruyucuya (guardian) sahip olması gerekir. Denetleyici, sunucuları istenen sırada günceller ve etkinleştirme için bir sonraki sunucuyla iletişime geçmeden önce her devri (handoff) doğrular. Uygulama süreçleri mevcut sahipleriyle kalır.

Filo planlaması, her düğümde adayın olağan `backend upgrade --check` komutunu çalıştırır. Dolayısıyla CLI, Console ve yerel bir yükseltme aynı sahip sözleşmelerini, onaylı veritabanı kapsamını ve geçiş (migration) uyumluluğu kurallarını kullanır. Bağımsız bir çalışan (worker) kendi SQLite kayıt defterini kontrol eder; bir denetleyici veya kayıtlı bir çalışan ise PostgreSQL kayıt defterini de kontrol eder. Uyumlu sağlama toplamı (checksum) üst verisi, bunu doğrulayabilen bir koruyucu gerektirir. Gerçek şema değişiklikleri hâlâ ayrı veritabanı geçişini gerektirir; filo geçişleri uygulamaz veya bir koruyucu reddini atlamaz. Denetmen (supervisor), gözden geçirilmiş planı uygularken aday ve canlı kimlikleri yeniden doğrular.

Daha eski bir koruyucu için, bakım penceresinden önce geçişini yerel (native) Linux üzerinde doğrulayın. Yalıtılmış yerel bir ana bilgisayarda depo test düzeneğini (fixture) çalıştırın veya tam hizmet veren ve aday commit'ler ile tam hedef Node sürümünü kullanarak **Qualify a managed backend handoff** iş akışını kullanın. Doğrulanmış yerel kaynaklardan yapılan doğrulama için GitHub ve npm yayını gerekmez. Sonuç, test edilen tam artefaktları ve çalışma zamanı rollerini tanımlamalıdır; yalnızca kapsayıcı (container) tabanlı bir test, yerel servis denetimini doğrulamaz. Test bir uygulamayı başlatır, koruyucuyu değiştirir, sahip kimliğini doğrular ve uygulama istekleri ile günlüklerini kontrol ederken bir arka uç güncellemesi ve geri alma (rollback) işlemini uygular.
Tam yerel senaryo önce koruyucuyu yükseltir, ardından bu koruyucu altında arka uç değişimi ile geri almayı, çökme kurtarmasını ve kesintiye uğramış bir koordinatörle koruyucu geri almasını doğrular. Ayrı `--backend-only` senaryosu kasıtlı olarak özgün koruyucuyu korur ve yalnızca bu daha dar kapsamlı işlemi doğrular.

Aynı yerel test düzeneği `--owner-roundtrip` ile bir yürütme sahibi (execution-owner) değişimini de doğrular. Gözden geçirilmiş ayak izinin yalnızca kendi özel sayaç uygulamasını içerdiğini ve sahip olunan hiçbir kapsayıcı bulunmadığını doğrular, ardından özet (digest) değerine bağlı olağan yığın durdurma (stack stop) işlemini kullanır. Aynı işlem, korunan eski arka uç ve aday ile de çalışır; bu test düzeneği ayrı altyapı koruma uzantısını doğrulamaz. Eski sahibin temiz bir şekilde kapandığını onaylar, genel CLI üzerinden adayı seçer ve benzersiz test işletim sistemi servislerini yeniden başlatır. Açıkça başlatılana kadar yığın durdurulmuş halde kalmalıdır. Test düzeneği geri alma için aynı sırayı tekrarlar, mevcut geçiş günlüğünü birebir karşılaştırır ve kaydedilen her test sürecinin sonlandığını kontrol eder. Üretici günlüğü, her iki sahip değişikliği boyunca kalıcı SQLite günlük satırlarıyla karşılaştırılır: zaman damgaları ve çok satırlı metinler kayıp veya yinelenme olmadan birebir eşleşmelidir. Her özel Linux sahip/koruyucu servisi, alt süreçleri dahil 2 GiB bellek, bir CPU ve 128 görev ile sınırlandırılmıştır.
Bu senaryo gerçek bir kurulumda uygulamanın duraklatılmasını gerektirir; başarılı bir arka uç devri, sahip değişimini doğrulamaz.

Yürütme sahibi, koruyucu ve hizmet veren arka uç üç farklı çalışma zamanı kullanabilir. Her rolü bağımsız olarak gözlemleyin ve tam birleşimi `--initial-guardian` ve `--initial-backend` ile doğrulayın; ikisi de belirtilmediğinde varsayılan olarak sahip artefaktını kullanır. Geri alma, her özgün rolü geri yükler. Örneğin, depo kök dizininden:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Bir geliştirme yığınını ve sabitlenmiş bir uygulama sürümünü aynı sahip değişimi üzerinden test etmek için komuta `--application-sdk <installed-package>` ve `--application-sdk-commit <full-sha>` ekleyin. SHA değerini gözden geçirilmiş uygulama sürümünden alın. Servisleri oluşturmadan önce test düzeneği yüklü paket adını, temiz derleme damgasını ve commit'i doğrular. Sonuç, yürütme sahibinin commit'i ve artefakt karma (hash) değeriyle birlikte uygulama çerçevesi commit'ini kaydeder. Bu, denetleyiciden bağımsız olarak yayınlanan bir uygulama SDK'sını destekler.

Ana bilgisayar ve onun tam Node sürümü için derlenmiş mühürlü, tek kullanımlık artefaktlar kullanın. Test düzeneği özel uygulama verileri ve benzersiz launchd/systemd işleri kullanır. Linux, yalıtılmış sistem servislerini oluşturmak için izin gerektirir. Yerel GitHub doğrulaması, seçilen önceki ve aday sürümlerle sahip değişimini ve geri almayı içerir; ayrı sürümlendirilmiş bir hizmet veren sahibin etkinleştirmeden önce yine de tam rol birleşiminin kontrol edilmesi gerekir.

Bir MASTER denetleyiciye ihtiyaç duyan bir proje için aynı test düzeneğini `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json` ile kullanın. Bu, `--owner-roundtrip` ve `--backend-only` modlarından ayrı bir moddur. JSON dosyası kullanıcıya ait, normal bir dosya olmalı, 0600 izinlerine sahip olmalı ve açık `port` ile `httpPort` değerleri içermelidir. Ayrı bir geri döngü (loopback) PostgreSQL veritabanı hazırlayın ve URL'sini `OMNITRON_DATABASE_URL` olarak aktarın. Senaryo `managedMasterScenario(context)` işlevini dışa aktarır, genel servisler için `context.createClient()` kullanır, alt PID'lerini `context.track(...)` ile kaydeder ve yalnızca doğrulamaları geçtikten sonra `{ success: true }` döndürür. Ortak test düzeneği yerel sahip/koruyucu yaşam döngüsüne ve temizliğine sahiptir; senaryo başka bir anonim arka plan süreci başlatmamalı veya geçişleri yinelememelidir. Harici veritabanı/depo test düzenekleri çağıran tarafın sorumluluğunda kalır. Açık bir Unix `DOCKER_HOST` değeri, çakışan Docker bağlam/TLS seçicileri temizlenmiş olarak yerel çalışma zamanına iletilir.

Test düzeneği işletim sistemi birim (unit) dosyaları münhasıran oluşturulur ve kimlik, içerik ile izinlere göre izlenir. Kontrol edilmiş bir koruyucu planı yalnızca kendi tam değişimine yetki verir; temizlik işlemi sonradan değiştirilmiş bir dosyayı reddeder. Bu durum, kurulum veya geçiş kesintiye uğrasa bile ilgisiz servisleri korur. Bunlar alternatif bir üretim etkinleştirme yolu değil, yalıtılmış doğrulama araçlarıdır.

Başarısız bir erişilebilirlik yoklaması (availability probe), geçiş aşamasını, ayrı HTTP ve owner-RPC sonuçları ile sürelerini, döndürülen süreç kimliklerini ve gözlemcinin olay döngüsü (event-loop) gecikmesini kaydeder. Çalıştırma çıktısında `availability-probe-failed` öğesini ve saklanan test düzeneği dizininde `probe-failures.jsonl` dosyasını inceleyin. Uygulama ayrıca test düzeneğinin beklenen günlük kanıtlarının yavaş yazımlarını da raporlar. `availability-final` ve saklanan `availability-summary.json`, daha sonraki bir aşama başarısız olsa bile yoklama sayılarını korur. Kesintiye uğramış koordinatör, stdout, stderr ve sonlandırma hatasını `coordinator-result.json` içinde saklar; 180 saniyelik kontrol noktası bütçesi tam artefakt doğrulamasını içerir. Bir alt süreç hatası, hazırlık (readiness) olarak yeniden denenmek yerine hemen raporlanır. HTTP ve RPC yoklama zaman aşımları değişmeden kalır. Yaşam döngüsü geçişleri başarılı olsa bile bir erişilebilirlik hatası yine de doğrulamayı reddeder; eksiksiz günlük saklama ayrı bir kontroldür.
Tek seferlik kurulum için [koruyucu geçiş prosedürünü](#updating-the-guardian) kullanın. Filo devri yalnızca koruyucu protokolü destekledikten sonra başlar. İlk yönetim çalışma zamanı, daha eski bir koruyucudan desteklenmeyen bir filo devri gerçekleştirmesini istemek yerine, ayrı olarak doğrulanmış yerel bir yol üzerinden kurulmalıdır.

### Toplu paketi denetleyiciye yayımlama {#publish-the-batch-to-the-controller}

Filodaki her farklı Linux mimarisi ve tam Node sürümü için aynı temiz Git commit'ini derleyin ve doğrulayın. Mühürlü dizinleri denetleyicinin arka plan süreci (daemon) hesabı altında içe aktarın. Bir sürüm hattı (release pipeline) bu adımı her varyant için bir kez gerçekleştirebilir. Birden fazla sunucu tek bir derlemeyi yeniden kullanabilir.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Özel katalog; kaynak commit'i, hedef platform ve Node sürümünü, çalışma zamanı SHA-256 değerini, sıkıştırılmış arşiv SHA-256 değerini ve bayt sayısını kaydeder. Aynı derlemenin tekrarlanan içe aktarımı güvenlidir. Aynı commit ve hedef için farklı bir çalışma zamanı, derleme tutarsızlığının çözülmesini gerektirir. Yayımcı, içindeki Node ikili dosyasını çalıştırmadan yabancı mimarileri kabul edebilir. Dosya sistemi yollarını yalnızca yerel yayımcı sağlayabilir.

Alıcı düğüm, çıkarma işleminden önce arşiv girdilerini doğrular ve mühürlü çalışma zamanı karma değerini doğrulamadan önce doğrulanan her normal dosyanın izinlerini geri yükler. Servis `umask 077` kullansa bile çalıştırılabilir bitler aynı kalır; alıcı süreç genelindeki maskeyi değiştirmez. Özel mod bitleri, grup/diğer kullanıcılar tarafından yazılabilir girdiler, doğrulanan arşiv yapısı dışındaki bağlantılar ve sahiplik değişiklikleri reddedilir. Dağıtım ne seçili çalışma zamanını değiştirir ne de bir arka uç başlatır.

### Dağıtma, gözden geçirme ve etkinleştirme {#distribute-review-and-activate}

Önce kanarya (canary), ardından üretim dağıtımı için gerçek 40 karakterlik commit'i ve kayıtlı düğüm adlarını yerleştirin. Düğüm argümanı verilmediğinde denetleyici tüm kayıtlı uzak düğümleri ad sırasına göre seçer. Yerel denetleyicinin kendi devir prosedürü vardır.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Planlanmış bir bakım penceresindeki doğrulanmış bir toplu paket için dağıtım, doğrulama ve etkinleştirme tek bir komuttan istenebilir.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

`--stage` ile denetleyici, hizmet veren her çalışma zamanını tam bir katalog varyantıyla eşleştirir, kayıtlı SSH bağlantısı üzerinden aktarır ve alıcı kurulumdan bunu doğrulayıp saklamasını ister. Hazırlama (staging) etkin seçimi korur. `omnitron backend install <runtime>` aracılığıyla zaten kurulmuş derlemeleri incelemek için `--stage` seçeneğini kullanmayın. Tek bir engellenmiş hedef bile tüm planın etkinleştirilmesini engeller. Başarılı bir plan tam geri alma artefaktını, adayı, geçerli seçim revizyonunu, arka uç PID'sini, sahibini ve uygulama envanterini kaydeder. Ayrıca etkin yapılandırma özetini ve tam yedekleme işlemi kimlikleri ile revizyonlarını da bağlar. CLI ve Console, uygulamadan önce bu iptal izinlerini gösterir; tamamlanmış yedekleme arşivleri korunur.

Console'da **Nodes → Managed backend updates → Plan update** yolunu açın. Bir katalog commit'i seçin ve sunucuları kanarya sırasıyla seçin veya açıkça **All registered remote nodes** seçeneğini belirleyin. Boş bir seçim tüm filoya yetki vermez. Dağıtım gerekiyorsa **Stage from controller catalog** seçeneğini etkinleştirin. Sunucu bazındaki sonuçları gözden geçirin ve **Apply reviewed plan** düğmesini seçin. Nodes URL'sindeki `?rollout=<plan-id>` ile `fleet rollout status <plan-id>` aynı kalıcı işleme atıfta bulunur. CLI ve Console, genel toplu işlem durumunu ve her hedefin sonucunu gösterir. Hazırlık engellenirse etkilenen hedefi Console'da veya `omnitron --json fleet rollout status <plan-id>` çıktısındaki `data.targets[].reason` alanında inceleyin. Neden alanı başarısız olan kontrolü açıklar. Örneğin koruyucu devam eden bir işlem bildirirse, yeni bir plan hazırlamadan önce o işlemi inceleyin. Özgün alındı kaydı (receipt) kendi kimliği altında erişilebilir kalır.

Gelişmiş çalışma alanı kaynak paketi paneli ayrı bir eski işlemi raporlar. Her başarılı devirden sonra denetleyici uygulama hazırlığını ve sahip kimliğini kontrol eder ve bir sonraki sunucuya geçer. Kabul prosedürünüz ayrıca bir çoğaltma filigranının (replication watermark) ilerlemesini, genel bir işlemin başarılı olmasını veya bir operatörün sonucu incelemesini gerektiriyorsa, kanarya için tek bir plan kullanın. Kalan sunucular için ikinci bir plan göndermeden önce bu kontrolü tamamlayın. Yönetici oturumları bir dağıtımı (rollout) hazırlayabilir, başlatabilir ve uzlaştırabilir (reconcile). Okuma erişimi, operatörlerin ve izleyicilerin ilerlemeyi takip etmesine olanak tanır. Her sunucu işlemi, başlatan yöneticinin yetkisini yeniden kontrol eder.

Sağlıklı bir havuz döndürme (pool rotation) işlemi, doğrulamadan sonra bir PID'yi veya envanter özetini değiştirebilir. Dağıtım gönderimi başlamadıysa yeni bir plan oluşturun ve güncel kimliklerini gözden geçirin. Özgün alındı kaydını denetim için saklayın. Eskimiş bir ret, etkinleştirmenin gerçekleştiğinin veya geri almanın çalıştığının kanıtı değildir. Gönderim başladıktan sonra özgün kimliği inceleyin. Başka bir plan oluşturmadan önce hâlâ çalışmakta olan bir işlemi takip edin ve belirsiz bir sonucu uzlaştırın.

Otomatik kurtarma, halefin kanıtlanmış denetleyici yetkisini (controller grant) izler ve gözden geçirilmiş yapılandırmayı korur. İptal listesi boştur: geri alma, özgün gözden geçirmeden sonra başlatılan yedeklemeleri iptal edemez. Geri almanın boşaltma (drain) yapabilmesi için yeni bir etkin denemenin tamamlanması gerekir. Gözden geçirilmiş yedekleme kabulü olmayan geçmiş planlar okunabilir kalır ancak etkinleştirilemez; geçerli protokol için yeni bir plan hazırlayın.

### Kabul edilmiş bir düğümü geri alma {#reverse-an-accepted-node}

Başarıyla kabul edilmiş, sağlıklı bir hedefi yeni bir plan kimliğiyle geri alın. Tam olarak bir düğüm belirtin ve önceki tam kaynak commit'ini kullanın. Korunan çalışma zamanı zaten kurulu olduğundan `--stage` seçeneğini kullanmayın.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Uygulamadan önce JSON çıktısını inceleyin. Tam olarak bir hazır hedef olduğunu ve sahip kimliği ile PID'nin değişmediğini doğrulayın. Hedefin `previous` değeri kabul edilen çalışma zamanıyla eşleşmelidir. `candidate` değeri ise ileri yönlü makbuzda o düğüm için kaydedilen tam SHA-256 değeriyle eşleşmelidir. JSON tam hash değerlerini gösterir.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Hazır olma durumu bozulduysa sonraki güncellemeleri durdurun ve seçimi, sahibi ve envanteri inceleyin. Önce belirsiz bir makbuzu uzlaştırın. Uzlaştırma, sonucu geri almadan gözlemler. Reddedilen bir geri alma planı, ayrıca incelenmiş çitlenmiş (fenced) bir kurtarma prosedürü gerektirir.

### Bir grubu izleme veya kesintiye uğramış devri kurtarma {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Yeterlilik doğrulaması devam ederken planlama bir kimlik döndürür. `--apply` ile CLI, incelenen kimliği göndermeden önce yeterlilik doğrulamasını bekler. Otomasyon için `--json`, çağıran tarafın eşgüçlü (idempotent) planlamaya ihtiyaç duyduğu durumlarda ise `--request-id <uuid>` kullanın. Aynı kimlik; istenen commit'i, düğüm seçimini ve hazırlama (staging) tercihini birbirine bağlar. Gönderimden sonra istemciyi kapatmak, kabul edilen işi denetleyici üzerinde bırakır.

Etkinleştirme başarısız olduğunda denetleyici sonraki düğümlere dağıtımı durdurur ve gözlemlenen sonucu kaydeder. Dağıtım öncesinde bir ret, mevcut sürümü yerinde bırakır. `failed` durumundaki bir hedef; değişmemiş özgün bir çalışma zamanını, PID'yi ve seçim revizyonunu tanımlayabilir. `rolled-back` durumundaki bir hedef ise etkinleştirmenin ardından sabitlenmiş önceki çalışma zamanına dönüldüğüne dair kanıt gerektirir. Yalnızca önceki yapıtın görülmesi bir geri alma işlemini kanıtlamaz.

Hazır olma kontrolü başarısız olan doğrulanmış bir aday, guardian sahipliği hâlâ doğrulayabiliyorsa geri devredilebilir. Önceden başarılı olan düğümler kabul edilmiş sürümlerini korur. Bu nedenle bir grup, önceki bir hedef `succeeded` durumundayken ve sonraki hedeflere hiç dağıtım yapılmamışken `failed` durumunda olabilir. CLI ve Console, bir takip okuması kullanılamadığı durumlarda yetkili uzlaştırma sonucu da dahil olmak üzere bu hedef bazlı sonuçları saklar.

Dağıtım sonrası `uncertain` bir makbuz, uzlaştırma canlı kanıtları kontrol edene kadar yeni bir dağıtımı engeller. Uzlaştırma, devri yeniden oynatmadan veya sağlıksız bir uygulamayı onarmadan düğümü gözlemler. Kimlik kanıtlanamazsa işlem belirsiz kalır. Uç bir sonucu inceledikten sonra kalan düğümler için yeni bir plan oluşturun.

Seçimli çoklu denetleyici kümeleri, liderler arasında alıcı tarafında çitleme (fencing) gerektirir; bu iş akışı söz konusu yapılandırmada dağıtımı reddeder. Yürütme sahibini yükseltmek, Node sürümlerini değiştirmek veya şema değişiklikleri uygulamak ayrı ayrı yeterliliği doğrulanmış geçişler gerektirir. Yerel Console konteyneri, kendi denetleyicisinin yayınlama prosedürünü izler.

### Servis birim dosyasının korunması {#service-unit-file-preservation}

Systemd kurtarma işlemi, kısıtlayıcı bir süreç umask değeri altında bile incelenen servis dosyasının sahibini ve izin bitlerini korur. Özel (exclusive) bir geçici normal dosya yazar, tamponu diske boşaltır, özgün kimliği ve içeriği yeniden kontrol eder ve ardından dosyayı atomik olarak değiştirip dizinini diske yazar. Her iki yoldan birinde bir sembolik bağlantı bulunması veya eşzamanlı bir değişiklik yapılması durumunda, bağlantıyı izlemek yerine değiştirme işlemi reddedilir.
