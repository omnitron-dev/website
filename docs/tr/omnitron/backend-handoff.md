---
id: "tr/omnitron/backend-handoff"
slug: "/tr/docs/omnitron/backend-handoff"
title: "Backend değişimi"
description: "Yerleşik bir sahip uygulama süreçlerini korurken bir kontrol düzlemini değiştirin."
locale: "tr"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "d0d6e784b5537060"
---

# Backend değişimi {#backend-replacement}

Yerleşik yürütme, backend'i uygulamaların sahibi olan süreçten ayırır. `omnitron backend upgrade`, yerleşik sahip uygulama PID'lerini, havuzları, yerel topoloji rotalarını, izleyicileri ve disk günlük yakalamasını korurken backend'i değiştirir. CLI ve Console istekleri değişim sırasında duraklar ve sonrasında yeniden bağlanır; bu kesintisiz bir kontrol düzlemi erişilebilirliği değildir.

Yerleşik yürütme POSIX üzerinde isteğe bağlı olarak etkinleştirilir. Yönetilmeyen çalışmayı ve yürütme sahibi ile backend koruyucusu (guardian) için ayrı işletim sistemi servislerini destekler. Eski tek servisli düzen reddedilir: bir alt süreci ayırmak bağımsız servis sahipliği oluşturmaz. Sahibi veya onun Node çalışma zamanını değiştirmek hâlâ bir uygulama bakım penceresi gerektirir.

Sahip, koruyucu, düğüm topolojisi ve Console terminolojisine görsel bir giriş için
[mimari kılavuzu](./architecture.md) ile başlayın.

## Güncelleme mekanizmasını seçin {#choose-the-update-mechanism}

| Amaç | Giriş noktası | Sınır |
| --- | --- | --- |
| Yerel gözetimi, Console'u ve kayıtlı yığınları güncelleme | `runtime update prepare` / `apply` | Tam yerel planı gözden geçirir ve listelenen uygulamalarını yeniden başlatabilir; bkz. [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates). |
| Yerel yerleşik backend'i değiştirme | Yerel gözetmeni aracılığıyla `backend upgrade <sealed-dist>` | Sahibi ve uygulama süreçlerini korur. Filo, başlatıcı denetleyicisini güncelleyemez. |
| Uzak yönetilen backend'leri değiştirme | `fleet rollout` veya Console **Nodes → Managed backend updates** | Mühürlü derlemeler ve CLI ile Console arasında tek bir paylaşılan, kalıcı makbuz kullanır. |
| Daha eski bir bağımsız koruyucuyu önyükleme | Yerel `backend guardian prepare` ve gözden geçirilmiş `apply` | `kernelHandoff@1` kullanmadan önce ayrı, nitelikli bir pencere. Seçili backend'i ve sahibi korur. |
| Bağlı bir ana makinenin çalışma alanı paketini değiştirme | `fleet upgrade` veya Console **Advanced · workspace source bundle upgrades** | Eski ana makine/uygulama sözleşmesini kullanır ve uygulamaları yeniden başlatabilir. Bağımsız olarak gözetlenen ana makineler yönetilen backend yolunu gerektirir. |

Bağlı bir arka plan sürecinden (daemon) bağımsız bir sahibe ilk geçiş hâlâ
bir uygulama bakım penceresi gerektirir. Ne bir filo planı ne de bir koruyucu
güncellemesi uygulama sahipliğini yeni bir sahip sürecine aktarır.

Yerel bir çalışma zamanı güncellemesi için `prepare` tarafından kaydedilen her
uygulamanın sağlık durumu, `apply` ve nihai kabul boyunca kabul alt sınırı olarak
kalır. Yeniden kontrolde daha kötü bir sağlık durumu saptanması, kabul veya süreç
değişikliklerinden önce güncellemeyi reddeder ve gözden geçirilmiş planı bozulmadan
bırakır. Tek başına daha iyi bir sağlık durumu inceleme özetini (digest) değiştirmez.
Nesil (generation), yapılandırma, çalışma zamanı rolü ve altyapı kontrolleri yine
uygulanır; bir worker rotasyonu gözden geçirilmiş nesli veya envanteri hâlâ geçersiz
kılabilir.

Nihai kabul tüm rolleri, uygulama hazırlığını, kaynak izlemelerini, korunan
başlatmaları, Console'u ve yerel altyapıyı tek bir gözlem zaman aşımı altında kapsar.
Geçici başlangıç hazırlığı, çakışan sahiplikten ve bilinmeyen bir sonuçtan farklıdır.
Zaman aşımına uğramış veya kaybolmuş bir gözlem, doğrulanmamış makbuzu korur; başka bir
yeniden başlatma olmadan tam olarak gözlemlenmiş hizmet veren bir adayı kabul etmek için
`runtime update reconcile <digest>` kullanın. Kurtarma kararı ve komutlar için
[yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates) bölümüne bakın.

Yerel servis kurulumu, backend RPC hazır olmadan önce döner. Gözden geçirilmiş
başlangıç gözlemi sırasında JSON `status`, `DAEMON_UNAVAILABLE` ve yapılandırılmış
bir yokluk durumu (`stopped`, `stale`, `silent` veya `unknown`) bildirir. İlk üçü
paylaşılan son tarih içinde beklemede kalır; bilinmeyen aktarım hataları ve çakışan
kimlikler kabulü durdurur. Eksik RPC hiçbir zaman başarı veya başka bir sahip
başlatma izni olarak değerlendirilmez.

Mevcut `main` üzerinde soğuk başlatma, Console oluşturmayı açık CLI komutlarıyla
aynı yaşam döngüsü servisi üzerinden sahiplenir. Gözden geçirilmiş plan, geçici
kurtarma backend'i başka bir sürüme sahip olduğunda bile bir güncelleme için hedef
Console'u ve geri yükleme için önceki tam Console'u seçer. Önceden devre dışı
bırakılmış bir Console devre dışı kalmaya devam eder. Çalışma zamanı güncellemesi,
rekabet eden bir `webapp start` başlatmak yerine bu sonucu gözlemler. Sıcak backend
devirleri hizmet veren Console'u korur. Kurtarma işlemi farklı bir sürümden Console
varlıklarına ihtiyaç duyduğunda, soğuk başlatıcının `coldConsoleProtocol: 1` yeteneğini
bildirmesi gerekir. Kurtarma, adayı durdurmadan önce bu yeteneği ve korunan Console
yapıtını doğrular; desteklenmeyen daha eski bir başlatıcı makbuzu ve süreçleri
inceleme için erişilebilir bırakır.

Kurtarma, backend hiç hazır hale gelmediğinde de çalışmalıdır. `xec update local-stage`,
seçmeden veya hizmet veren bir backend gerektirmeden mühürlü bir onarım CLI'ı derler
ve kurar. Bu CLI, kendi çalışma zamanını etkinleştirmeden daha eski bir tam makbuzu
kurtarabilir. macOS üzerinde dar bir kurtarma yolu; boş, boşta, sahipsiz bir aday
sahibi, koruyucusunu, seçili yapıtı ve yerel süreç kanıtlarını bağımsız olarak
doğrular. Servislerini durdurmadan önce emekliye ayrılan bu sahibi kaydeder,
ardından özgün planın geri yüklemesini kullanır. Yaşayan bir backend, uygulama,
worker, bekleyen işlem veya bilinmeyen süreç kimliği bu yolu reddeder. Makbuz
hiçbir zaman elle düzenlenmez ve normal hizmet veren backend kurtarma kontrolleri
yürürlükte kalır.

Yerel güncelleme yedekleme kabulü, backend değişimi ve geri yükleme boyunca kalıcı
yerel makbuzu izler. Zamanlamalar, ayrı bir serbest bırakma bildirimi olmadan,
sonlandırıcı bir makbuz kalıcı hale getirildikten sonra devam eder. Bilinmeyen
yedekleme işlemleri kaynak taleplerini korur; tamamlanmış bir çalışma zamanı
güncellemesi bunları çözmez.

Çalışan güncelleme aracının bu sözleşmeyi uyguladığını doğrulayın ve bağımsız
olarak gözlemlenen çalışma zamanı rollerini inceleyin;
bir yapıtı yalnızca hazırlamak veya kurmak onu etkinleştirmez.

## Sahip uyumluluğu {#owner-compatibility}

Uyumlu bir RPC zarfı, uyumlu yaşam döngüsü davranışı anlamına gelmez. Mühürlü
bir backend gerektirdiği sahip sözleşmelerini bildirir; sahip ise uyguladığı
sözleşmeleri duyurur. Mevcut `stackControl@1` sözleşmesi kalıcı yığın niyetini,
kabul çitlerini (fence) ve onaylanmış süreç sonlandırmasını içerir.
Yığın durdurma ve başlatma kabulü, eski iç içe geçmiş adlara sahip korunan
uygulamalar da dahil olmak üzere aynı tam yığın önekini kapsar. İzleme ve kurtarma,
üst yığını çitlenmişken böyle bir uygulamayı yeniden başlatamaz.

İsteğe bağlı `executionScopes@1` sahip sözleşmesi, bu kalıcı mekanizmayı
`{ project, stack, application? }` için yeniden kullanır. Özel Netron işlemleri
`inspectExecution`, `stopExecution` ve `enableExecution`, bir uygulama durdurmasını
onun başlatma nesline ve üst yığın revizyonuna bağlar. Bir alt çit, sahip yeniden
başlatmasından sağ çıkar; üst öğeyi etkinleştirmek onu temizleyemez. Alt öğeyi
devam ettirmek, gözlemlenen niyet revizyonunu gerektirir. Kurulu yığın kurtarması,
herhangi bir süreç başlatmadan önce ayrı olarak çitlenmiş bir alt öğeyi reddeder.
Daha eski sahipler, RPC veya kurtarma durumu değişikliklerinden önce reddedilir.

Bu sözleşme bir sahip temel birimidir (primitive). Herkese açık adlandırılmış `stop`
işlemi, bu kalıcı alt çiti işlemeden mevcut yürütmeyi kontrol etmeye devam eder;
önyükleme kurtarmasından sonra dışlama sözü vermek için kullanılmamalıdır. Ayrıca tek
bir uygulamayı çalışma ağacı ile bir sürüm arasında geçirmek için Console veya CLI
seçicisi de yoktur. Bunu etkinleştirmek, backend güncellemesinden bağımsız olarak bir
sahip geçişi gerektirir. Sahibin sürümünü düşürmeden önce alt çitleri açıkça
uzlaştırın: eski bir sahip bunları anlamaz.

İsteğe bağlı `stoppedStackReconciliation@1` sözleşmesi, kaynağı ister seçili bir
sürüm ister kayıtlı geliştirme yapılandırması olsun, açık bir yerel yığın
başlatmasının durdurulmuş bir yığının tam uygulama grafiğini uzlaştırmasına olanak
tanır. Sahip; mevcut üst revizyonu, her bir korunan nesli ve canlı süreç
tanıtıcılarının yokluğunu doğrular. Eski kaynak izlemelerini iptal eder ve yalnızca
seçili grafikte bulunmayan kayıtları emekliye ayırır. Günlükler, sürüm arşivleri,
altyapı ve diğer yığınlar bozulmadan kalır. Durdurma ve uzlaştırma tek bir devam
eden yürütme sınırını paylaşır; paralel bir başlatma yığını yeniden açamaz.

Denetleyici, mevcut SQLite sürüm seçimini kalıcı durdurma çitinin arkasında işler.
Başarısız bir yazma, kaybolan bir yanıt veya izleyici hatası, inceleme ve açık
yeniden deneme veya geri alma için yığını çitlenmiş halde bırakır. Otomatik
önyükleme/devam ettirme korunan kayıtları asla emekliye ayırmaz. Bu sözleşme
backend devri için isteğe bağlıdır; daha eski sahipler değişmemiş yığın üyeliğini
desteklemeye devam eder ve denetleyici seçimi değiştirmeden önce bir grafik
değişikliğini reddeder. Sahibin kendisini güncellemek hâlâ bir uygulama bakım
penceresi gerektirir. Bkz.
[yerel bir yığının uygulamalarını değiştirme](./releases.md#changing-a-local-stacks-applications).

Etkinleştirmeyi planlamadan önce **adayın CLI'ını** `backend upgrade <sealed-dist> --check`
ile çalıştırın. Bu komut, bir koruyucuya yetki devretmeden veya backend'i boşaltmadan
(drain) önce seçili örneğin sahip kimliğini ve sözleşmelerini doğrular. Kontrol, bir
devir hazırlanmadan önce yeniden çalışır ve aday, kontrolü devralmadan önce sahibini
bağımsız olarak doğrular. Yetenek bildirimi olmayan daha eski bir sahip yeni bir
gereksinimi karşılayamaz. Bir sürüm uyuşmazlığı da reddedilir; daha büyük bir sürüm
numarasının geriye dönük uyumlu olduğu varsayılmaz.

`backend status --json`, `execution.ownerCapabilities` alanını sunar. Eksik bir alan
backend'in bu sözleşmeleri bildirmediği anlamına gelir; boş bir nesne ise sahibinin
hiçbir sözleşme duyurmadığı anlamına gelir. `handoffSupported: true` aktarım
mekanizmasını tanımlar, gelecekteki her backend ile uyumluluğu değil. Gerekli bir
sözleşme eksikse, mevcut backend'i çalışır durumda tutun ve uygulama envanteri,
hazırlık bütçeleri ve geri alma ile kontrollü bir sahip geçişi hazırlayın. Etkin
dosyaları değiştirerek veya duyurulan bir yeteneği değiştirerek reddi asla atlamayın.

Aday ön kontrolünün (preflight) 30 saniyelik bir zaman aşımı vardır. Hatalar;
çalışma zamanı karma değerini, alt PID'yi, geçen süreyi, bildirilen son yükleme
aşamasını, çıkış durumunu ve sınırlandırılmış stderr çıktısını içeren yapılandırılmış
bir `BACKEND_PREFLIGHT_*` kodunu korur. CLI JSON, Netron üzerinden taşınan aynı hata
ayrıntılarını korur. Bir yükleme ilerleme mesajı yalnızca tanı amaçlıdır: kabul için
hâlâ başarılı bir protokol yanıtı gerekir. `not-reported` aşamasıyla gerçekleşen bir
zaman aşımı, geçerli bir ilerleme alınmadığı anlamına gelir; belirli bir nedeni
kanıtlamaz veya adayı etkinleştirmeyi haklı çıkarmaz.

Sıcak bir güncelleme, hizmet veren backend'de ve koruyucusunda
`backendHandoffReviewProtocol: 1` gerektirir. `--check --json`; denetleyici
kimliğini, etkin yapılandırma özetini ve tam yedekleme denemelerini içeren salt
okunur bir kabul döndürür. Kurtarma `pending` durumundayken bilinen bir sahip
olunan yedeği inceleyebilir; hazır bir sertifika yayımlamaz, işi iptal etmez veya
emekliye ayırmaya yetki vermez. Bilinmeyen sonuçlar, geri yüklemeler ve yabancı
işlemler incelemeyi engellemeye devam eder.

Tek başına bir `backend upgrade` anlık bir işlemdir: o çağrı içinde yeni bir kabul
alır. Ayrı bir `--check` işlemi yalnızca incelemedir, kaydedilmiş bir onay değildir.
Filo ve local-sync planları, gözden geçirilmiş kabullerini çağrılar arasında korur.

Kabulün uygulanması, yedekleme işlem günlüğünün karşılaştır-ve-ayarla
(compare-and-set) revizyon kontrollerini kullanır. Gözden geçirilmiş tamamlanmış bir
deneme yeniden oynatılmadan gözlemlenir. Yeni bir deneme veya değişmiş bir etkin
revizyon yeni bir plan gerektirir. Boşaltma (drain) sonrasında denetleyici kontrol
noktasını dondurur ve kayıt defterini, etkin tanımları, çözümlenmiş altyapı
bildirimlerini ve yerel kimlikleri, yürütme ortamını, sahip iznini ve uygulama
envanterini inceleme ile karşılaştırır.
Aday, emekliye ayırmadan önce yerel altyapıyı tam olarak bu dondurulmuş kontrol
noktasına göre denetler. Kaybolan bir hazırlık onayı yeniden denenmez: devam etmeden
önce özgün bileti ve kontrol noktasını inceleyin.

## İlk geçiş {#first-transition}

Bir güncelleme planlamadan önce `omnitron backend status --json` komutunu çalıştırın. `mode: coupled`, arka ucun çalışan süreçlerinin (worker) sahipliğini doğrudan elinde tuttuğu anlamına gelir. Bu canlı fork süreçleri ve iş parçacıkları, yaşam döngüleri değiştirilmeden başka bir üst sürece devredilemez. **İlk geçiş, tek seferlik kontrollü bir uygulama yeniden başlatması gerektirir.** Yükseltme komutu, herhangi bir boşaltma (drain) veya durdurma işlemi yapmadan önce eski bir arka plan hizmetini reddeder.

Onaylanmış bir bakım penceresi sırasında mevcut yapılandırmayı, proje kayıtlarını, çalışan envanteri ve önceki derlemeyi koruyun. Aşağıdakileri mevcut arka plan hizmeti yapılandırmasına birleştirin; kimlik doğrulama veya erişim ayarlarını değiştirmeyin:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Dizin, arka plan hizmeti kullanıcısına ait olmalı, `0700` kipine sahip olmalı ve Unix soket yolları için yeterince kısa olmalıdır (üretilen en uzun soket yolu 100 bayt sınırına sığmalıdır). Denetim noktaları (checkpoint) ve soketler `0600` kullanır. Yapılandırma serileştirilebilir olmalıdır; çalıştırılabilir kancalar uygulama önyükleme (bootstrap) modüllerine aittir.

Mühürlenmiş bir arka uç yapıtından (artifact) başlayın ve uygulama sağlığını, hazırlık durumunu, alt PID'leri, havuz üyeliğini ve kayıtlı çalışma zamanı bütünlüğünü doğrulayın. Uygulama önyükleme çalışanları, arka ucun bağımlılık ağacından bağımsız olarak DI kimliğini koruyarak kendi uygulamalarında kurulu Omnitron bağdaştırıcısını ve Titan örneğini kullanır. Uyumsuz veya eksik bir bağdaştırıcı açık bir hatayla reddedilir.

## Derleme ve mühürleme {#build-and-seal}

Derleme ve test işlemlerini ayrı bir çalışma kopyasında (checkout) veya hazırlık dizininde yapın. Çalışan bir uygulamanın altındaki bağımlılıkları asla yeniden derlemeyin. Kaynak ağacı temiz olmalı ve arka uç geçerli bir `BUILD.json` içermelidir.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Dondurucu (freezer), kurulu çalışma zamanı bağımlılık kapanışını ve mevcut Node çalıştırılabilir dosyasını örnek hesabına ait yeni bir dizin ağacına kopyalar, yapıt içindeki paket bağlantılarını yeniden yazar ve dosya özetlerini `RUNTIME.json` dosyasına kaydeder. Herhangi bir kurulum betiği, paket yükseltmesi veya ağ işlemi gerçekleştirmez. İsteğe bağlı `package=compiled-package-directory` argümanları açıkça derlenmiş çalışma alanı paketlerini seçer; sürümleri kurulu bağımlılık grafiğiyle eşleşmelidir. Geri alma için mevcut mühürlenmiş yapıtı saklayın. Paket Console'u içeriyorsa, eksiksiz çıktısının `webapp/dist/index.html` konumunda bulunması gerekir; kısmi bir `webapp` dizini reddedilir. Başsız paketler bu dizini içermez. Kurulu bir yapıtı değiştirmek yerine önyüzü mühürlemeden önce dahil edin.

Bu sürümü başlatırken yapıtın kendi Node çalıştırılabilir dosyasını ve CLI'ını kullanın:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Kalıcı kurulum ve soğuk başlatma {#permanent-installation-and-cold-start}

`backend upgrade`, arka ucu boşaltmadan önce hem aday hem de geri alma sürümlerini örneğin kalıcı deposuna kurar. Her dizin, `$OMNITRON_HOME/runtime/releases/` altında tam SHA-256 değeriyle adreslenir. Kopyalama işlemi hiçbir zaman çalışan bir sürümü taşımaz veya üzerine yazmaz. Kopyalanan Node çalıştırılabilir dosyası, arka uç ve bağımlılık kapanışı yayınlama ve çalıştırma öncesinde yeniden doğrulanır; farklı içeriğe sahip mevcut bir dizin reddedilir.

Başlatma seçicisi, tam SQLite dayanıklılığıyla mevcut arka plan hizmeti durum deposunu kullanarak `runtime/state.db` içinde işlemsel olarak saklanır. Mevcut sürümü, önceki sürümü, seçici revizyonunu ve ayrı olarak sabitlenmiş başlatıcı (launcher) sürümünü kaydeder. Münhasır bir kurulum kiralaması (lease) eşzamanlı yükselticileri veya seçicileri engeller; yanıt vermeyen bir kurucunun kiralaması kurtarılabilir. Soğuk başlatma, arka plan hizmeti başlatılana kadar bu kiralamayı paylaşarak sürüm seçimi ile PID dosyası arasındaki yarış durumunu ortadan kaldırır.

İlk başarılı yükseltmeden sonra kararlı giriş noktasını kullanın:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Farklı bir `OMNITRON_HOME` için başlatıcı o örneğin `runtime/bin` dizininde yer alır ve örnek yolunu korur. Seçili sürümü takip eder ve o sürümün kendi Node'unu kullanır. Normal arka plan (detached) ve ön plan (foreground) başlatma yolları da seçiciye uyar. Eksik, değiştirilmiş veya uyumsuz bir seçili yapıt hata olarak değerlendirilir; hiçbir zaman örtük olarak bir kaynak kod kopyasına geri dönülmez.

Ön plan başlatma, arka plan hizmeti sürecini çalışır durumda tutarken başlatma tamamlandıktan sonra kurulum kiralamasını serbest bırakır. Seçili çalışma zamanına yönlendirme yapan bir başlatıcı, o süreci bekler ve çıkış kodunu korur. Yerel CLI doğrulaması; RPC kapatma ve halihazırda çalışan bir arka plan hizmetine yapılan yinelenen çağrı da dahil olmak üzere arka plan başlatmayı, kurulu ön plan başlatmayı ve başka bir çalışma zamanından yönlendirmeyi kapsar.

Arka uç ve yürütme sahibi durdurulmuşken bir kurulum hazırlamak için:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` yalnızca kopyalar ve doğrular. `select`, çalışan bir arka ucu veya yürütme sahibini, tamamlanmamış bir etkinleştirmeyi ve uyumsuz bir veritabanı taşıma (migration) geçişini reddeder. Çalışan yerleşik bir kurulum için `upgrade` kullanın. Bir sürüm seçmek eski bir devir (handoff) denetim noktasını yeniden oynatmaz: normal bir soğuk başlatma mevcut proje kayıt defterini ve yapılandırmayı okur. Mevcut uygulamalara sahip canlı bir yürütme sahibi, başlatma uzlaştırması yerine yine doğrulanmış kurtarma gerektirir.

Etkinleştirme niyeti, emekliye ayırma öncesinde kalıcı hale getirilir; seçici yalnızca genel hazırlık ve uygulama kimliği denetimlerinden sonra işlenir. Koordinatör sonlanırsa veya yayınlama başarısız olursa, tamamlanmamış etkinleştirme soğuk başlatmayı engeller. `backend recover`, ikinci bir denetleyici başlatmadan halihazırda hazır olan bir halefi doğrulayıp onaylayabilir; aksi takdirde arka ucun bulunmadığını ve sahip envanterinin değişmediğini kanıtladıktan sonra doğrulanmış geri alma sürümünü geri yükler. Bu durum sırasında yönetimsel tanılama ve kurtarma işlemleri kararlı başlatıcı üzerinden erişilebilir kalır. Başarılı bir etkinleştirmeden sonra, kanıtlanmış yönetim sürümü kurtarma önyüklemesi haline gelir; başarısız bir aday onun yerini alamaz. Daha sonra eski bir sürüme yapılan geri alma bile bu yetkin yönetim sürümünü korur.

`execution/active-backend.json` bir tanılama makbuzu olarak kalır. Başlatma seçicisi ise kurulum veritabanıdır. Otomatik sürüm silme yoktur: seçili, geri alma ve başlatıcı sürümlerini ve bir yürütme sahibi veya uygulama tarafından hâlâ kullanılan her yapıtı saklayın. Özellikle, kalıcı bir arka uç kurmak halihazırda çalışan bir yürütme sahibini orijinal yapıtından başka bir yere taşımaz.

## Arka ucu değiştirme {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check`, istekleri boşaltmadan hem aday hem de geri alma yapıtlarını doğrular. Etkinleştirme, emekliye ayırma öncesinde doğrulamayı yineler. Değiştirilmiş veritabanı taşıma (migration) dosyaları varsayılan olarak reddedilir. Uyumlu bir ana şema genişlemesi, aşağıda açıklanan ayrı ve kesin planı gerektirir. Bir değiştirme işlemi ayrıca genel girişi açmadan önce mevcut taşıma günlüğünü Omnitron'un paylaşılan Kysera çalıştırıcısı üzerinden inceler. Bekleyen, değiştirilmiş veya onaylanmamış bilinmeyen taşımalar hazırlık durumunu reddeder; bu denetim hiçbir zaman geçmiş oluşturmaz veya taşıma uygulamaz. Sağlama toplamı (checksum) içermeyen eski kayıtlar, `omnitron migrate verify --daemon` tarafından açıkça doğrulanmamış olarak kalır. Bir taşımayı ayrı olarak uygulamak, yapıt uyumluluk denetimini atlamaz.

Değiştirme işlemi şu sınırlar boyunca ilerler:

1. Etkin SSH oturumlarını, dosya aktarımlarını, boru hatlarını ve sürüm derlemelerini reddedin. Kabul edilmiş RPC çağrılarını, özellik işlemlerini, Netron görevlerini ve altyapı uzlaştırmalarını yanıtları dönene kadar boşaltın.
2. Aday/geri alma yapıtlarını doğrulayın ve kurun; yerel konteyner kimliğini ve belirtimlerini doğrulayın. Proje sahipliğini, yeniden deneme bekleme süresini, izleme yapılandırmasını ve uygulama kimliklerini özel bir denetim noktasında yakalayın.
3. Metrik yoklamasını ve uyarı değerlendirmesini duraklatın. İstenen alt örneklerin toplanmasını tamamlayın ve kabul edilen yığını kalıcı olarak kaydedin. Halihazırda işlenmekte olan uyarı işlerinin sonuçlanmasını bekleyin. Bu adımlar başarılı olduğunda, ilk değişikliğine izin vermeden önce yeni denetleyici yetkisini kaydedin. Yürütme sahibi, yazma ve onaylama işlemlerinde dönem (epoch) bilgisini kontrol eder.
4. Yalnızca arka uç hizmetlerini emekliye ayırın. Yürütme sahibi uygulamaları çalıştırmaya ve günlükleri yakalamaya devam eder.
5. Adayı başlatın ve mevcut altyapıyı devralın. Aday hazır olduğunda genel RPC'yi açın ve metrik yoklamasını sürdürün.
6. Genel hazırlık durumunu, yürütme sahibi kimliğini, dönemi (epoch), uygulama PID'lerini, başlangıç zamanlarını ve yeniden başlatma sayılarını doğrulayın. Emekliye ayırmayı yalnızca bunlardan sonra tamamlayın.

**Devir işlemi emekliye ayırma öncesinde zaman aşımına uğrarsa.** Hizmet veren arka uç yoklamaya devam eder.
Tamamlanmamış bir etkinleştirme için `omnitron --json backend installation`, yürütme sahibi ve uygulama nesilleri için `omnitron --json status` komutlarını kontrol edin.
`omnitron --json metrics` son işlenen yazma işlemini, kuyruktaki örnekleri ve bu süreçte düşürülen sayıyı gösterir.

`0f4b697b` veya sonraki bir sürümden derlenen hizmet veren bir arka uç, 30 saniyelik süre sınırında neyi beklediğini bildirir. Örneğin, `child metric sampling` tamamlanmamış bir çekme işlemini, `metric storage flush` kalıcı kaydetmeyi, `writing the firing delivery receipt` ise bir uyarı gönderildikten sonraki veritabanı yazma işlemini tanımlar. `pendingSamples` ve `writing` o andaki metrik kuyruğunu gösterir. Bir bildirim hâlâ teslim edilirken metrik kalıcı kaydetme işlemi tamamlanabilir. Eski derlemeler tüm bu beklemeler için tek bir metrik zaman aşımı bildiriyordu.

Bir havuz, normal geri dönüşüm politikası kapsamında devir işleminden sonra bir çalışanı değiştirebilir. Önce aktarım sırasında yakalanan envanteri karşılaştırın. Daha sonraki bir PID değişikliği için, yürütme sahibi günlüğündeki çalışan kimliğini geri dönüşüm nedeni (örneğin `max_lifetime`) ve çıkış koduyla eşleştirin.

Başarısız olan bir aday durdurulur ve önceki yapıt yeni bir dönem (epoch) altında başlatılır. Geri alma işlemi eski bir yetkiyi yeniden kullanmaz. Kimlik veya envanter korumasının kanıtlanamaması durumunda, hangi süreçlerin sonlandırılacağını veya yeniden başlatılacağını tahmin etmek yerine otomatik kurtarma durdurulur.

Bir konteyner oluşturmadan önce başarısız olan bir hizmet, yerel Docker incelemesi konteynerin bulunmadığını doğruladığında başarısız durumunu devredebilir. Denetim noktası, bu yokluğu hedeflenen hizmetten ve hatasından ayrı olarak bağlar; aday bunu tekrar doğrular ve başarısızlığı korur. Erişilemeyen bir Docker arka plan hizmeti yokluk kanıtı değildir. Daha önce gözlemlenmiş bir konteynerin eksik olması, değişmiş konteyner kimliği/belirtimi veya bu kanıtı içermeyen eski bir denetim noktası devri hâlâ reddeder. Devir işlemi altyapıyı onarmaz veya başarısız bir hizmeti sağlıklı hale getirmez.

### Önceki bir bağlama makbuzunu doğrulama {#historical-mounts}

Bazı eski arka uçlar bağlama noktalarını (mount) Docker'ın döndürdüğü sırayla kaydediyordu.
Devir sırasında aday, korunan her konteyneri bir kez kontrol eder. Kanonik
karşılaştırma farklılık gösterirse, aday önceki makbuzun tamamını orijinal sırasındaki
aynı gözlemlerle karşılaştırabilir. Hizmetler arasında karşılaştırma biçimlerini
karıştıramaz veya alternatif sıralamalar deneyemez.

Eşleşmeden sonra izleyici kanonik karşılaştırmalar kullanır. Kurtarma
için orijinal onayı korur ve dönüşte kaynakları tekrar kontrol eder. Gerekli
kanıtlar eksikse devir durur. Değiştirilmiş bir ağ geçidi dosyası, ayrı bir
[gözden geçirilmiş yapılandırma güncellemesi](./releases.md#prepare-gateway) gerektirir. Tek başına
çalışan bir konteyner, çalışanlarının hangi yapılandırmayı yüklediğini kanıtlayamaz.

## Backend çökmesi sonrası kurtarma {#recovery-after-a-backend-crash}

Mühürlü bir yerleşik backend, owner soketinin yanında `execution/recovery.db` konumunda özel bir kurtarma günlüğü tutar. `synchronous=FULL` ayarıyla daemon SQLite deposunu yeniden kullanır. Sahiplik kayıtlarını değiştirmeden önce önceki sertifikayı kalıcı olarak geçersiz kılar; başarısız bir yazma işlemi mutasyonu reddeder. Son anlık görüntü tanılama amacıyla özel olarak erişilebilir kalır ancak hiçbir zaman güncel bir kurtarma sertifikası olarak kabul edilmez.

Sakin durumdaki bir backend her beş saniyede bir; gelen trafiği boşaltmadan (drain), konteyner sağlamadan veya uygulamaları duraklatmadan owner, proje kayıt defteri ve altyapı kayıtlarını okur. Yalnızca tamamlanmamış bir yürütme mutasyonu veya yaşam döngüsü işlemi bulunmayan kararlı bir nesli (generation) yayımlar. Etkin SSH oturumları, aktarımlar, işlem hatları (pipeline) ve derlemeler (build) sertifikasyonu engeller. Değişmeyen anlık görüntüler yeniden yazılmaz. `execution.recovery`, nedeni ile birlikte `pending`, `ready` veya `unavailable` durumunu bildirir; bekleyen bir işlem bir uygulama sağlığı hatası değildir.

Çökmüş bir backend'i güncel sertifikasından geri yüklemek için kontrol noktası (checkpoint) belirtmeden `omnitron backend recover` komutunu çalıştırın. Bu işlem; etkin bir denetleyiciyi (controller), tamamlanmamış bir etkinleştirmeyi, doğrulanmamış veya farklı seçilmiş bir yapıtı (artifact), dışarıdan değiştirilmiş bir proje kayıt defterini, değişmiş bir owner/controller yetkisini veya kayıtlı uygulama envanterindeki herhangi bir farklılığı reddeder. Altyapı devralma (adoption) süreci, genel kullanıma hazır olmadan önce gerçek konteyner özelliklerini denetler. Kurtarma işlemi yeni bir çitlenmiş yetki (fenced grant) alır ve planlı bir güncellemeyle aynı doğrulanmış değiştirme yolunu kullanır; uygulama başlatma veya geçiş (migration) adımlarını asla yeniden oynatmaz.

Bir mutasyon sırasındaki çökme, kurtarma durumunu sertifikasız bırakabilir. Sertifikadan sonra gerçekleşen bir uygulama yeniden başlatması da dahil olmak üzere değişmiş bir süreç envanteri, otomatik devralma yerine mutabakat (reconciliation) gerektirir. İnceleme yapmak için bildirilen nedeni ve özel günlüğü kullanın; denetimin geçmesi için çalışan bir owner'ı durdurmayın. Kurtarma işleminin kendisi yetkisini hazırladıktan sonra kesintiye uğrarsa, çalışma zamanı kurulumu `omnitron backend recover /absolute/private/handoff-ID.json` için açık devir kontrol noktasını (handoff checkpoint) kaydeder.

Günlük kendi başına bir işletim sistemi denetleyicisi (OS supervisor) kurmaz ya da owner veya ana makine arızasından kurtarma garantisi vermez. Yönetilmeyen mod (unmanaged mode), backend'in kapandığı doğrulandıktan sonra kurtarmayı başlatmak için yine de bir operatöre veya harici bir denetleyiciye ihtiyaç duyar.

## Bağımsız işletim sistemi denetimi {#independent-os-supervision}

`executionHost.enabled` ile `omnitron service install --prepare`, süreçleri durdurmadan veya işletim sistemi servislerini yüklemeden `runtime/supervision-plan` altında incelenebilir bir plan yazar. Plan, özel çalışma zamanı yapılandırmasını ve her iki servis tanımını içerir. Çalışan bir backend için hazırlık işlemi, mevcut kurtarma sertifikasını gerektirir ve ortam değişkenlerini o süreçten alır. Bekleyen bir sertifika için en fazla 15 saniye bekler ve yayıncının ilerleyebilmesi için denemeler arasında kurulum kilidini (installation lease) serbest bırakır. Her deneme kabul kontrollerini yineler; sertifika hem mevcut backend PID'si hem de seçili çalışma zamanıyla eşleşmelidir. Süresi dolan bir bekleme somut ret nedenini bildirir ve kısmi bir plan yayımlamaz. Bu bekleme hiçbir zaman süreçleri durdurmaz veya kurtarma doğrulamasını atlamaz. Kurulum, duraklama boyunca hazırlanan ortamı kurulumu yapan kabuğun (shell) değerleriyle değiştirmek yerine korur. Etkin bir yönetilmeyen sahip, işletim sistemi servis sahipliğini yerinde değiştiremez: `omnitron service install` öncesinde kontrollü bir ilk kapatma tamamlayın. Kurulum, çalışan bir backend'i veya sahibi örtük olarak durdurmak yerine reddeder.

Varsayılan plan her iki rolü de seçili çalışma zamanına sabitler. Farklı bir kurulu sahip hazırlamak için `omnitron service install --prepare --owner-runtime <sha256>` komutunu kullanın. Standart yapıt doğrulayıcısı, mühürlenmiş baytlarını, yerel uyumluluğunu ve yürütme yeteneklerini seçili backend'e göre denetler. Plan her iki hash değerini de kaydeder ve her rolü kendi yürütülebilir dosyasından oluşturur; kurulum aynı sahip ve seçili backend hash'lerini ve servis kapsamını gerektirir. Bu, oluşturulan servis dosyalarını düzenlemeden açıkça doğrulanmış bir kurtarma kombinasyonuna izin verir. Ancak uygulama veya veri şeması uyumluluğunu garanti etmez: kaynak izleme sınırlamaları dahil olmak üzere bunları ayrıca doğrulayın.

Örneği durdurduktan sonra farklı bir kurulu sahibi veya yeni seçilen bir backend'i incelemek için `omnitron service install --prepare` komutunu yineleyin. Hazırlık; kayıtlı planın yapısını, örneği, yürütme dizinini, servis kapsamını ve yerel rol kimliklerini doğrular. Hazırlığı yapan kabukta karşılık gelen değişkenler bulunmasa bile, gizli anahtarları dahil olmak üzere kayıtlı özel ortamı birebir kopyalar. Geçersiz bir kayıtlı girdi reddedilir; hazırlık işlemi bunu kabuk varsayılanlarıyla değiştirmez. Kurulumdan önce yeni planı inceleyin. Açık bir hazırlık işlemi bu bağlamaları kaydedene kadar kurulum, değiştirilmiş sahip veya backend seçimlerini reddetmeye devam eder.

Hazırlık ve kurulum, çalışma zamanı işlem kilidini paylaşır. Kurulum ayrıca launchd işlerinin kaldırılmış (unloaded) olmasını veya systemd birimlerinin kuyruğa alınmış hiçbir işi olmadan etkin dışı (inactive) durumda bulunmasını gerektirir ve etkin dosyaları yazmadan önce süreç kanıtlarını yeniden kontrol eder. Bilinmeyen işletim sistemi sorgu sonuçları kurulumu reddeder. Planlı bir sahip penceresi için önce hazır bir kurtarma sertifikası, bekleyen işlemi olmayan hazır bir koruyucu (guardian) ve kesinleşmiş bir çalışma zamanı seçimi şart koşun; bir sertifika, devir (handoff) tamamlanmadan önce hazır hale gelebilir.

Bir sahip bakım penceresi için her uygulama yığınını `stack stop <project> <stack> --keep-infrastructure --dry-run` ile inceleyip durdurun, ardından aynı modu inceleme özetiyle (review digest) çalıştırın. Bu işlem veritabanlarını, önbellekleri, diğer yığın kapsayıcılarını, sahipliği ve seçili sürümleri korurken uygulama sürdürmeyi kalıcı olarak devre dışı bırakır ve izleyici/kurtarma başlatmalarını engeller. Yerel sahip servislerini kapatmadan önce süreç çıkışını ve düğüm başına her makbuzu onaylayın. Plan altyapının erişilebilir kalmasını gerektiriyorsa bunun yerine tam bir yığın durdurma uygulamayın. Korunan kapsayıcılar tek başına uygulama veya veri şeması kurtarma güvenliğini kanıtlamaz; tam sürümleri ve alan (domain) kurtarmasını ayrıca doğrulayın. Yeni sahip doğrulandıktan sonra incelenen sürümleri açıkça başlatın ve sağlık durumlarını kontrol edin. Bir backend veya sahip yeniden başlatması, bakım durdurmasını sessizce geri almamalıdır.

Sahip, macOS üzerinde `dev.omnitron.owner` veya Linux üzerinde `omnitron-owner.service` içinde çalışır. Mevcut artalan servisi (daemon service), tüm backend nesillerine sahip olan bir koruyucu çalıştırır. Bu koruyucu, CLI ile aynı değiştirme ve sertifikalı kurtarma işlevlerini kullanır. CLI yükseltmeleri ve kurtarma işlemleri özel Unix soketi üzerinden buraya devredilir; böylece kabuktan başlatılan bir halef işletim sistemi denetiminin dışına çıkamaz. Seçili backend'in özel denetim kimliği, denetleyici aramasından önce kendi örnek ana dizinini belirler; özel bir genel soket hiçbir zaman çağıran kabuğun varsayılan örneğine yönlendirilmez. Kurtarma, örneği doğrulanmış kontrol noktasından veya sertifikalı günlükten alır ve yürütme dizinini denetler. Bir koruyucu başka bir örneğin yükseltmesini veya kurtarmasını reddeder. Hiçbir genel HTTP uç noktası bu soketi dışarı açmaz.

Periyodik bir koruyucu sağlık denetimi bir operatör işlemini temsil etmez. Salt okunur bu denetim tamamlanırken bir komut en fazla on saniye boyunca kabul rezerve edebilir. İkinci bir komut, etkin kurtarma veya kapatma reddedilir. Kabul mekanizması işe başlamadan önce yalıtım kontrollerini yineler. Zaman aşımına uğrayan bir komut daha sonra asla yürütülmez ve `operationPending` rezerve edilen komutu da içerir. Düzeltme koruyucunun içinde yer alır: yalnızca backend'i değiştirmek eski bir koruyucunun kabul davranışını güncelleyemez.

Yönetilen sahibi kabul etmeden önce backend; yerel launchd/systemd ana PID'lerini, koruyucu üst sürecini ve Linux üzerinde ayrı sahip/backend cgroup'larını doğrular. Yapılandırma veya ortam bayrakları tek başına yalıtım sağlayamaz. Servis giriş noktaları çalışma zamanını içe aktarmadan önce sabitlenmiş yapıtlarını doğrular. Backend adayları koruyucunun süreç grubunda kalır; sahip ve uygulama süreçleri ise kendi ayrı servislerinde kalır.

Bir backend çökerse, koruyucu onu yalnızca sertifikalı bir kontrol noktasından veya kayıtlı bir kesintiye uğramış etkinleştirmeden geri yükler. Koruyucu çökerse, işletim sistemi onu yeniden başlatır ve aynı sahiplik kontrolleri uygulanır. Kurtarma yeniden denemeleri sınırlı geri çekilme (bounded backoff) kullanır ve durum kanıtlanamadığında nedeni korur. `omnitron service status`, backend erişilemez durumdayken bile koruyucu tanı bilgilerini okur; özel `execution/supervisor.log`, `supervisor-state.json` ve `backend-startup.log` dosyaları altta yatan kanıtları sağlar. Çalışan ancak doğrulanmamış bir backend hiçbir zaman çoğaltılmaz veya otomatik olarak sonlandırılmaz.

Sahip servisi, aynı ana makine açılışında bir çökmeden sonra kasıtlı olarak yeniden başlatılmaz. Bazı klasik uygulamalar ayrı süreç grupları kullandığından, yeni bir sahip önceki sahibin tüm süreçlerinin kaybolduğunu varsayamaz. Kalıcı bir makbuz; temiz kapatmayı, yeni bir ana makine açılışını ve belirsiz sahipliği birbirinden ayırır. Sahip kurtarmasından önce hayatta kalan süreçleri uzlaştırın; yalnızca makbuzu değiştirmek uzlaştırma değildir. Normal `omnitron down` komutu hem servisleri hem de uygulamaları durdurur, `omnitron up` ise bunları yeniden başlatır. Yalnızca backend'i kapsayan işletim sistemi yeniden başlatmaları, sertifikalı bir kontrol noktası mevcut olduğunda uygulamaları korur.

Sistem kapsamı için, root olmayan örnek sahibi olarak `omnitron service install --scope system --prepare` ile hazırlık yapın, ardından bir yöneticinin incelenen birim dosyalarını bildirilen yollara kurmasını sağlayın. Sistem birimleri bu hesabı açıkça adlandırır. Uygulama çalışma zamanını root olarak hazırlamayın veya gizli anahtarları birim ortam yönergelerine kopyalamayın. Özel denetim kaydı gerekli çalışma zamanı ortam değerlerini korur; birim tanımları yalnızca örnek yolunu taşır.

### Mevcut bir Linux düğümünü taşıma {#migrating-an-existing-linux-node}

Birleşik bir artalan servisi kendi uygulama süreçlerine sahiptir. Bağımsız sistem servislerine ilk geçişi, kontrollü bir uygulama yeniden başlatması gerektirir. Sonraki **backend** değiştirmeleri sahibi, uygulama PID'lerini ve çalışma zamanı bağımlılık bağlamalarını korur. Sahibin kendisini değiştirmek ise yine bir bakım penceresi gerektirir.

O düğümün Node yürütülebilir dosyasını ve kurulu bağımlılıklarını kullanarak mühürlü bir kopya hazırlayın. Hiçbir şeyi durdurmadan önce uygulama önyükleme okuyucularını, operasyonel sağlığını, özel soket izinlerini, yerel denetleyici kimliğini ve kayıtlı ortamını doğrulayın. Eski yapılandırmayı, birim tanımlarını, proje kayıtlarını ve çevrimiçi SQLite yedeklerini kaydedin; çalışan kurulumun yanında yeni sahip/backend birimlerini ve somut bir geri alma (rollback) prosedürünü hazırlayın.

Sahip değişikliği her iki yönde de soğuk uygulama kurtarma kontrolleri gerektirir. Aday ve geri alma sürümü için gerçek proje kayıtları, yapılandırma girdileri ve seçili arşivler üzerinde standart sürüm kabulünü çalıştırın. Çalışan bir uygulamanın korunan başlatma tutamacı, bu girdiler değiştikten sonra yeni bir sahibin o sürümü yükleyebileceğini kanıtlamaz. Başarılı backend devir kontrolleri tek başına bu kurtarmayı nitelendirmez. Bakım penceresinden önce bildirim sapmasını giderin; kurtarma sırasında özet (digest) doğrulamasını atlamayın.

Önyükleme alt süreçleri ve havuzlar uygulamanın bildirilen `cwd` değerini kullanır ve bu yoksa proje dizinine geri döner. Kalıcı dosyalar oraya veya açıkça yapılandırılmış bir veri dizinine aittir; hiçbir zaman mühürlü sahip çalışma zamanının içine ait değildir. Bu sınırı gerçek alt süreçlerle doğrulayın; değişmemiş bir paket hash değeri, kurulu bir çalışma zamanı ağacına yapılan beklenmedik yazma işlemlerini mazur göstermez.

Mevcut örnek hesabını, ana dizinini ve uygulama bağımlılık bağlamalarını koruyun. Root sahipliğindeki eski bir kurulumu başka bir hesaba geçirmek ayrı bir taşıma işlemidir: uygulama dosyalarını, kimlik bilgilerini ve kapsayıcı erişimini etkileyebilir. Otomatik `service install --prepare` akışı, yeni sistem kurulumları için root olmayan bir hesap gerektirmeye devam eder. Mevcut root sahipliğindeki bir örneğin yönetici tarafından incelenmiş taşıma işlemi, o kimliği ve özel denetim yollarını açıkça korumalıdır; ikinci bir artalan servisine veya paylaşılan soketlere izin vermez.

Onaylanan pencere sırasında dosya izlemeyi devre dışı bırakın, uygulamaları zarifçe durdurun, süreçlerinin sonlandığını doğrulayın ve ardından eski artalan servisini devre dışı bırakın. Kalıcı yürütmeyi etkinleştirin, mühürlü çalışma zamanını seçin ve bağımsız olarak denetlenen iki servisi kurun. Sahibi backend'den önce başlatın. Başka bir düğüme geçmeden önce özgün uygulama envanterini, operasyonel sağlığı, hazır kurtarma sertifikasını, ayrı yerel cgroup'ları ve kalıcı günlük teslimatını doğrulayın.

Süreç başlatma ve alan hazır oluşunu (domain readiness) ayrı planlayın. Bir akış işleyicisi, tam bir gözlem penceresini yeniden oluştururken çevrimiçi olabilir; sağlıklı bir bağlantı veya çalışan bir PID, çıktılarının kullanılabilir olduğunun kanıtı değildir. Kabul bütçesini iş yükünün gerçek veri gereksinimlerine, başlangıç gecikmesine ve örnekleme sıklığına göre belirleyin. Örneğin, beş dakikalık bir girdi penceresi sınırda fazladan tam bir dakika daha gerektirebilir. Genel bir dört dakikalık sağlık zaman aşımı, gereksiz bir geri almaya zorlar ve o girdide ikinci bir boşluk yaratır.

Bekleyen en son denetimi, nedenini ve geçen bekleme süresini kaydedin. Daha sonraki başarılı bir bağlantı, tanıdaki önceki bir soket hatasının yerini alır; gerçek engel alan sağlığı olduğunda bu bayat hatayı bildirmeyin. Özgün sağlık sonucunu koruyun ve geçene kadar bağımlı çıktıları bekletin. Veri penceresi uyarısını temizlemek için hiçbir zaman tamlık uydurmayın, kaçırılan bir tahmini yeniden oynatmayın veya sağlıklı bir toplayıcıyı tekrar tekrar yeniden başlatmayın. Aynı hazır oluş gereksinimlerini geri alma doğrulamasına da dahil edin. Çalışma zamanı geri yüklemesi başarılı olmuş ancak veri hazır oluşu bekliyorsa, bu durumları ayrı ayrı bildirin ve bakım kaydını kapatmadan önce kurtarmayı doğrulayın.

Geri alma, servis sahipliğini, yapılandırmayı ve korunan çalışma zamanını geri yükler. Önce yeni sahibin ve uygulama süreçlerinin durduğunu kanıtlamalıdır. Yeni yazılan günlükleri, çoğaltma onaylarını ve uygulama verilerini koruyun: geçiş öncesi bir SQLite anlık görüntüsünü bunların üzerine geri yüklemeyin. Başarısız geçişin çalışma zamanı ve yürütme günlüklerini tanı amacıyla saklayın.

Uzaktan uygulama dağıtımı, kesinleşmiş ve mühürlenmiş bir yönetilen backend'i seçili çalışma zamanı, yerel koruyucu üst süreci ve ayrı sahip/backend cgroup'ları aracılığıyla tanır. Bayat bir seçim veya uyumsuz bir süreç reddedilir. Birleşik `fleet upgrade` iş akışı, herhangi bir uygulamayı durdurmadan veya yeniden bağlamadan önce bağımsız olarak denetlenen bir düğümü reddeder. Kayıtlı uzak yönetilen backend'ler için `fleet rollout`, yerel denetleyici için ise `backend upgrade <sealed-runtime>/packages/0/dist` komutunu kullanın. Uygulamalar tarafından hâlâ referans verilen çerçeve paketlerini koruyun.

## Mevcut migrasyonlardaki sağlama toplamı üst verisi {#checksum-metadata-on-existing-migrations}

Mevcut bir yordamsal migrasyona bildirilen bir sağlama toplamı eklemek, şema işlemini değiştirmez. Soğuk seçim ve arka uç değişimi tarafından kullanılan ortak uyumluluk denetimi, bu değişikliği yalnızca tüm migrasyon dosya ve klasörleri değişmeden kaldığında ve söz konusu sabit sağlama toplamı özellikleri çıkarıldıktan sonra kayıt defterinin yürütülebilir sözdizimi birebir aynı olduğunda kabul eder. Adlar, sıralama, içe aktarılan `up`/`down` bağlamaları ve SQL migrasyon referansları değişmeden kalmalıdır. Dinamik girdiler, değiştirilmiş gövdeler, kancalar, fazladan deyimler ve halihazırda bildirilmiş bir sağlama toplamının değiştirilmesi reddedilir. İnceleme, kayıt defterlerini içe aktarmadan veya migrasyon kodunu çalıştırmadan ayrıştırır.

Daha eski bir guardian hâlâ tüm kayıt defterini bayt bayt karşılaştırır. Aday CLI, herhangi bir boşaltma (drain) işleminden önce bu kısıtlamayı açıklar. Seçili arka ucu, yürütme sahibini ve uygulama süreçlerini koruyarak `migrationChecksumMetadata: 1` özelliğine sahip bir guardian kurmak için [mevcut guardian geçişini](#updating-the-guardian) kullanın. Ardından `backend upgrade --check` komutunu ve gözden geçirilmiş arka uç geçişini tekrarlayın. Bu işlem yürütme sahibi değişimi gerektirmez; diğer sahip yetenek değişiklikleri ayrı bir bakım işlemi olarak kalır.

Bu uyumluluk denetimi tarafından hiçbir migrasyon geçmişi satırı yeniden yazılmaz veya devralınmaz. Geçmişteki null sağlama toplamları, orijinal yürütme zamanları da dahil olmak üzere bilinmeyen olarak kalır. Daha eski bir kayıt defterine geri alma işlemi sağlama toplamı bildirimlerini kaldırabilir, ancak veritabanından kayıtlı sağlama toplamlarını asla silmez. Söz konusu eski çalışma zamanı bu bildirimleri doğrulayamayabilir; bu durum yeni bir bütünlük kanıtı olarak raporlanmamalıdır. Değiştirilmiş SQL/şema ise hâlâ aşağıdaki ayrı şema planını gerektirir.

## Uyumlu şema genişletme {#compatible-schema-expansion}

Şema değişiklikleri ve arka uç değişimi ayrı işlemlerdir. `omnitron backend schema prepare` çalışan master'ın veritabanını okur ve özel bir plan kaydeder; `omnitron backend schema apply` ise bu planı normal Omnitron migrasyonlarıyla aynı Kysera danışma kilidi altında uygular veya kaldığı yerden devam ettirir.

Etkin başlatıcı bu komutlardan daha eskiyse, doğrulanmış adayı doğrudan çağırın: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Bir derleme çıktısını (artifact) tek başına kurmak onu seçmez veya çalışan başlatıcıyı güncellemez. Başarılı arka uç etkinleştirmesinden sonra kararlı başlatıcı seçili sürümü kullanır.

Hazırlık öncesinde, mevcut migrasyon kayıt defterini korurken şema genişletme protokolü 1'i destekleyen bir uyumluluk köprüsünü etkinleştirin. Bağımsız servisler için guardian'ı şema planlarını anlayan bir sürüme güncelleyin. Her iki adım da yürütme sahibini ve uygulama süreçlerini korur. Uyumluluk protokolüne sahip olmayan eski bir arka uç reddedilir.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Hazırlık işlemi, mühürlü adayı arka uç olarak seçmeden veya çalıştırmadan kurar. Omnitron 0.4.13 itibarıyla, arka uç devriyle aynı güncel sahiplik incelemesini kullanır: veritabanı incelenirken bilinen, yerel olarak sahiplenilmiş bir yedekleme devam edebilir. Bu inceleme ne yedeklemeyi iptal eder ne de kurtarmayı onaylar. Şemayı uygulamak yine de güncel bir boşta kurtarma sertifikası gerektirir; yalnızca hazırlık aşaması hiçbir DDL işlemine yetki vermez. Plan; her iki tam çalışma zamanı özetini (hash), örneği, gerçek PostgreSQL veritabanı ve şema kimliğini, değişmemiş migrasyon gövdelerini, sıralı kayıt defterini, kesin yeni sağlama toplamlarını, mevcut geçmişi ve korunan yürütme sahibini tanımlar. Hiçbir veritabanı parolası içermez. Yalnızca adayın gözden geçirilmiş politikasında geriye dönük uyumlu genişletmeler olarak açıkça bildirilen migrasyonlar uygun kabul edilir. Tek başına yeni bir dosya adı yeterli değildir. Yayımlanan 0.4.13 politikası; çoğaltma alındı sonuçlarını, metrik geçmişini, küme kiralamalarını (cluster leases) ve null atanabilir boru hattı (pipeline) kabul kayıtlarını kapsar. Her aday desteklediği genişletmeleri `schema-expansion-policy.ts` içinde bildirir. Çalışma zamanı geri alma işlemi eklemeli sütunları ve verilerini korur. Gözden geçirilmiş istekleri veya kurtarma geçmişini silmek için yıkıcı bir down migrasyonu çalıştırmamalıdır. Korunan geri alma çalışma zamanını, genişletilmiş şemaya ve herkese açık DTO projeksiyonuna karşı doğrulayın.

Uygulama adımı çalışan örneği ve seçimi yeniden doğrular. DDL çalıştırmadan **önce** kesin uyumluluk alındısını kalıcı olarak yayımlar, ardından Kysera'nın kilitli bağlantısı üzerinde geçmişi tekrar denetler. Veritabanı kilidi alma süresi kilit başına beş saniye, tekil deyimler ise altmış saniye ile sınırlandırılmıştır; engellenmiş bir veritabanı sınırsız bir şema beklemesi yerine hata üretir. Koordinatör kesintisi onaylanmış bir planı yarım bırakabilir: aynı `apply` komutunu yeniden çalıştırın. İşlenmiş (commit edilmiş) eklemeler kayıtlı sağlama toplamlarından tanınır ve tekrar yürütülmez. İlgisiz geçmiş değişiklikleri, durum sapması, eksik tanımlar veya farklı bir veritabanı işlemi durdurur.

Daemon günlüğü artık yeni içerik sağlama toplamlarını Kysera'nın null atanabilir sağlama toplamı sütunu aracılığıyla saklar. Mevcut adlar, zaman damgaları ve bilinmeyen eski sağlama toplamları değişmeden kalır; bu durum eski kaynağı geriye dönük olarak doğrulamaz. Salt okunur inceleme bu sütunu asla oluşturmaz. Migrasyon kurulumu sırasında Kysera, mevcut kilidini elinde tutarken bu sütunu ekler. Dağıtılmış günlük ve kilit kimliği korunur.

Bir uyumluluk çalışma zamanı, gelecekteki migrasyon geçmişini yalnızca özel bir alındı kendi değişmez derleme çıktısı, orijinal migrasyon gövdeleri, veritabanı kimliği ve gözlemlenen her gelecek sağlama toplamıyla eşleştiğinde kabul eder. Bu, bir migrasyon işlendikten sonra ancak koordinatör planı tamamlandı olarak işaretlemeden önce sonlandığında yapılan soğuk yeniden başlatmayı da destekler. Bilinmeyen veya sağlama toplamı bulunmayan gelecek satırlar reddedilir. Bir uyumluluk çalışma zamanı sahibi olmadığı migrasyonları geri alamaz.

`d52ccdde` içeren derlemelerde, **Linux depolama durumu bozuldu (Linux storage degraded)** uyarısı master üzerinde `018_host_storage_alert` PostgreSQL migrasyonunu ve SQLite düğümlerinde `002_host_storage_alert` migrasyonunu ekler. Genişletmeden önce, yerel olarak üretilen uyarıları kimliği doğrulanmış bir düğümden alınan olaylardan ayırt edebilen uyumlu bir arka uç çalıştırın. Omnitron, korunan yazıcıyı ve tam migrasyon gövdesini doğrular. Kaynağı belirlenemeyen önceki bir olay geçmişte doğrulanmamış olarak kalır. Master, yerel alındısında yeni şemayı her iki mühürlü çalışma zamanına bağlar. Bir SQLite düğümü kendi migrasyonunu başlangıçta uygular ve yerel geçmişi bozulmadan söz konusu uyumlu arka uca geri dönebilir. [Ana bilgisayar depolama tanılama](./diagnostics.md#host-storage-health)

Korunan köprüye dönmek için `backend upgrade <bridge-dist> --schema-plan <same-plan>` komutunu kullanın. Şema genişletilmiş olarak kalır. Hem yükseltme hem de geri alma işlemleri uygulanan planı ve veritabanını yeniden doğrular; `--schema-plan` genel bir uyumluluk geçersiz kılma seçeneği değildir. Geri alma gereksinimi devam ettiği sürece planı, alındıyı, alındı dizinini ve her iki mühürlü sürümü saklayın.

Omnitron 0.4.13 itibarıyla, durdurulmuş bir yönetilen örnek aynı uygulanmış kanıtları kullanarak kurulu bir çalışma zamanını seçebilir:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Veritabanı, özel yönetilen ortam üzerinden incelenir. Orijinal geri alma ikili dosyası (binary) sabitlenmiş olarak kalır; düzeltilmiş bir aday, hedefin tüm master ve düğüm migrasyon ağacını korumalıdır. Yayımlanmış onay, veritabanı kimliği, kayıt defteri sırası, sağlama toplamları ve geçmiş yeniden doğrulanır. İnceleme salt okunur PostgreSQL oturumları kullanır. Hiçbir DDL veya yeni onay ima edilmez. Normal durdurulmuş servis gereksinimi ve altyapı incelemesi hâlâ geçerlidir. Gözden geçirilmiş bilinmeyen bir yedekleme gibi diğer kalıcı biçimler, SQL şeması uyumlu olsa bile daha eski bir arka ucu bağımsız olarak yasaklayabilir.

Uygulama düzeyinde bir geri alma sonrasında, eklemeli şema halihazırda veritabanına işlenmiş olabilir. **Birebir aynı migrasyon tanımlarına** sahip düzeltilmiş bir aday için, korunan ve uygulanmış plandan yeni bir bağlama hazırlayın:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Hazırlık işlemi; orijinal mühürlü çalışma zamanlarını, veritabanı kimliğini, kayıt defteri sırasını, migrasyon gövdelerini, sağlama toplamlarını ve tam yürütme geçmişini doğrular. Orijinal taban çizgisini korur; eski bilinmeyen sağlama toplamları bilinmeyen olarak kalır. Yeni bağlamayı uygulamak aynı migrasyon kilidini alır ve gözden geçirilmiş genişletme zaten tamamlanmışsa hiçbir DDL yürütmez. Tamamlanmamış bir plan önce kaldığı yerden devam ettirilmelidir; yeni bir migrasyon, değiştirilmiş geçmiş veya yabancı bir geri alma çalışma zamanı reddedilir. Orijinal plan ve alındı, denetim ve geri alma için erişilebilir kalır.

Bu iş akışı şu anda yalnızca master PostgreSQL genişletmelerini kapsar. Yerel düğüm SQLite geçişleri, yıkıcı şema değişiklikleri, sıralama değişiklikleri ve dağıtılmış migrasyon gövdelerindeki düzenlemeler ayrı bir kullanıma sunma (rollout) gerektirir. Hiçbir herkese açık Console uç noktası şema planlarını veya yerel derleme çıktılarını yürütemez.

## Guardian'ı güncelleme {#updating-the-guardian}

`omnitron backend guardian`, guardian'ı backend seçiminden ve yürütme sahibinden bağımsız olarak yönetir. Desteklenen kullanıcı servisleri ve nitelikli root sahipliğindeki Linux sistem servisleri için `omnitron backend guardian prepare` bir plan kaydeder ve `omnitron backend guardian apply` bu planı uygular veya sürdürür:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

`guardian prepare` komutuna `packages/0/dist` alt dizinini değil, mühürlü çalışma zamanı kök dizinini verin. Bu derlenmiş dizin `backend upgrade` için girdidir; guardian yükleyicisi kendi dosyalarını çalışma zamanı manifestinden çözümler. İncelenmiş geri alma (rollback), bu sürümler farklı olduğunda her rolün kayıtlı yapıtını kullanır.

`--check` seçeneğini sağlayan bir yönetim çalışma zamanı kullanın. Bu seçenek hazırlanmış planı okur ve geçişi başlatmadan seçili backend'i, sahibi, envanteri, bekleyen işlemleri, yerel birimi (native unit) ve Linux durdurma sınırını yeniden kontrol eder. Onaylamadan önce `phase: prepared` ve `checked: true` değerlerini inceleyin. Tamamlanmış bir plan, `checked: false` ile önceki makbuzunu döndürür; bu güncel bir hazırlık kontrolü değildir. Apply, kurulum kirası (installation lease) altında kontrolleri yeniden gerçekleştirir.

Mevcut kanıtları inceledikten sonra aynı planı ayrı olarak uygulayın.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Kurulu başlatıcı (launcher) bu komutlardan önceki bir sürüme aitse adayın `node` çalıştırılabilir dosyasını ve `packages/0/dist/cli/omnitron.js` dosyasını doğrudan çağırın. Hazırlık aşaması mühürlü yönetim çalışma zamanını doğrular ve kurar, yüklü birim dosyasını ve mevcut sahip/uygulama kimliklerini kaydeder ve özel bir plan saklar. Servisleri durdurmaz. Kayıt, kurtarma için özgün gözetim yapılandırmasını ve birimini içerir; içeriğini yayımlamayın.

Hizmet veren backend, genel soket yolunu kimliği doğrulanmış özel kontrol servisi üzerinden sağlar. Bu yapılandırmayı okumak için bir kurtarma sertifikası gerekmez. `backupHandoffProtocol: 1` ile plan, geçişin iptal edebileceği yerel sahiplikteki kesin yedekleme girişimlerini de kaydeder. Hazırlık ve `--check` yalnızca bu işlemleri inceler. Geri yüklemeler, bilinmeyen sonuçlar ve doğrulanmış yerel sahipliği olmayan işlemler engelleyici olmaya devam eder.

Apply, incelenmiş referansları olağan backend devrine iletir. Zaten tamamlanmış bir girişim yeniden oynatılmadan gözlemlenir; yeni veya değişmiş bir etkin girişim ise yeni bir plan gerektirir. Onaylanan yedeklemeler boşaltıldıktan sonra backend sıkı kontrol noktasını (strict checkpoint) alır ve bir etkinleştirme niyeti kaydeder. Omnitron ancak bundan sonra guardian'ın yerel işletim sistemi işini durdurur, birimini ve özel yapılandırmasını değiştirir ve yeni guardian'ı başlatır. Mevcut backend sürümü yeni bir denetleyici dönemiyle (controller epoch) geri yüklenir. Sahip ve uygulama süreçleri kendi ayrı işlerinde kalır. Backend kontrolü geri yüklenirken CLI ve Console istekleri duraklatılır.

Hazırlık yanıtı kaybolursa plan `preparing` durumunda kalır. Aynı plana devam etmek özgün denetleyici biletini (controller ticket) gözlemlemelidir; onaylanmamış bir hazırlığı asla yinelemez veya eksik bir yanıttan başarı çıkarımı yapmaz.

Bir plan inceleme beklerken havuz bir worker'ı geri dönüştürebilir. Salt okunur kontrol, devreden çıkarma öncesinde değişmiş bir envanteri reddederse yeni bir plan hazırlayın ve yeni PID ile envanter kanıtlarını inceleyin. Eski makbuzu koruyun. Geçiş başladıktan sonra meydana gelen bir değişiklik, özgün aşamasının ve kontrol noktasının incelenmesini gerektirir.

Plan sürdürülebilirdir: bir koordinatör kesintisinden sonra aynı `apply` komutunu çalıştırın. Değişmiş birimleri, farklı bir sahibi, değişmiş uygulama envanterini veya çakışan bir etkinleştirmeyi reddeder. Tamamlanmış bir plan başka bir süreç başlatmadan özgün makbuzunu döndürür; güncel durum için `omnitron backend status` komutunu kullanın. Önceki bir guardian'a dönmek için, saklanan mühürlü çalışma zamanı için yeni bir plan hazırlayın. Herhangi bir veritabanı taşıması yapılmaz ve backend aday uyumluluk kontrolleri geçerliliğini korur.

Guardian değiştirme, kullanıcı launchd/systemd servislerini ve yüklü, bağımsız olarak durdurulabilen bir birime sahip root sahipliğindeki Linux sistem servislerini destekler. Sistem kapsamı için hazırlık aşaması kurulu birimi, çalıştırılabilir dosyasını, durdurma yayılımını (stop propagation), kancaları (hooks) ve drop-in dosyalarını kontrol eder. Apply bu özellikleri yeniden kontrol eder ve birimin hesabını, ortam değişkenlerini ve çalışma dizinini korur. Çitlenmiş filo devrinden (fenced fleet handoff) önceki kurulumlar için ayrı bir guardian planı hazırlayın ve inceleyin. Yürütme sahibinin çalışma zamanını güncellemek hâlâ bir uygulama bakım penceresi gerektirir.

Linux'ta, tüm guardian cgroup'u yalnızca kayıtlı guardian ve backend'i içermeli ve dolu alt gruplara (occupied descendants) sahip olmamalıdır. Bir ret durumunda, göreli grup ve beklenen/gözlemlenen PID'ler, donmuş veya belirsiz grup durumundan ayrı olarak raporlanır. Bir sağlık incelemesi kök grupta kısa süreliğine başka bir süreç başlatabilir. Hazırlık sırasında, her iki özgün süreç de mevcut olduğunda Omnitron tam incelemeler arasında 1,5 saniyeye kadar bekleyebilir. Aynı süreç ömürlerini doğrular ve planı yalnızca fazladan süreç ayrıldıktan sonra kabul eder. Ret devam ederse raporlanan PID'leri inceleyin. Eksik bir süreç, dolu bir alt grup veya belirsiz bir grup durumu incelemeden geçemez. İnceleme ve apply, birimi durdurmadan önceki kontrol de dahil olmak üzere mevcut kapsamı anında kontrol eder.

Çekirdek `cgroup.procs` dosyasını sırasız bir süreç kümesi olarak tanımlar ve okuma sırasında bir PID'yi tekrarlayabilir. Okuyucu, fazladan veya eksik süreçlerin kesin reddini koruyarak sıralamayı ve tekrarlanan girdileri normalleştirir. Süreç ömürleri, çalıştırılabilir dosya kimlikleri ve cgroup üyeliği bağımsız olarak iki kez kontrol edilir; normalleştirme bu kontrollerden feragat etmez. Bkz. [Linux cgroup v2 arayüzü](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Kurtarma kontrol noktası izleyicisi meşgul bir anlık görüntüyü 250 ms sonra bir kez yeniden dener. Bu, paylaşılan beş saniyelik bir periyodun aynı fazında kısa bir metrik boşaltımını tekrar tekrar örneklemekten kaçınır. Meşgul bir sahip asla sertifikalandırılmaz: denetleyici nesli, devam eden işlemler ve sahiplik revizyonu yine de uyuşmalıdır. Sürekli meşgul durum `pending` olarak kalır ve izleyiciyi durdurmak zamanlanmış yeniden denemeyi iptal eder.

## Sahip kapatma sınırları {#owner-shutdown-boundaries}

Sahip güncellemesi, backend devrinden ayrı bir bakım işlemidir. Yerel servisi boşaltmadan (unload) veya değiştirmeden önce uygulamaları özel sahip kontrol servisi üzerinden boşaltın, PID'lerinin sonlandığını doğrulayın, sahip için zarif kapatma (graceful shutdown) isteyin ve kalıcı temiz makbuzunu bekleyin. Zaman aşımı başarısız bir geçiş anlamına gelir; ikinci bir sahip başlatmayın veya bir sonraki ana bilgisayara geçmeyin.

Yeni systemd sahip birimleri cgroup'larını ve `Restart=no` ayarını korurken `SendSIGKILL=no` kullanır. Durdurma zaman aşımı, çözümlenmemiş süreçleri açık kurtarma için bırakır; zorla sonlandırmaya yetki vermez. Mevcut kurulu birimler, incelenmiş bir birim güncellemesine kadar eski ayarlarını korur. launchd sonlu işletim sistemi zaman aşımını korur: sonsuz bir sistem kapatma zaman aşımı ayarlamak yerine, işini boşaltmadan önce özel zarif kapatmayı tamamlayın.

Sahip kapatma aşamalarını günlüğe kaydeder (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Uygulama durdurma hataları son süreç yöneticisi sonlandırma girişimini atlamaz. Başarısız olan herhangi bir uygulama durdurma, yönetici boşaltma, sonlandırma veya kalıcılık adımı temiz bir makbuzu engeller; tekrarlanan kapatma çağrıları bu başarısız sonucu korur. Yerel PID ömürleri ve boş süreç grupları yine de bağımsız olarak doğrulanmalıdır. Genel uygulama `stopAll` çağrısı yöneticiyi kullanılabilir durumda bırakır; yalnızca sahip/yaşam döngüsü (owner/lifecycle) nihai kapatmasını gerçekleştirir. Temiz olmayan bir makbuzu ve yerel günlüğü koruyun. Kurtarma, kayıtlı sahip ömrü, durdurulmuş uygulama envanteri ve boş işletim sistemi süreç grupları hakkında kanıt gerektirir; tek başına bir makbuzu değiştirmek asla kanıt değildir. Açık bir mutabakat (reconciliation) kaydederken bu kanıtları ve özgün makbuzu saklayın.

Açık çökme mutabakatı macOS'ta launchd'yi ve Linux'ta systemd sistem servislerini destekler. CLI, ayrı olarak onaylanmış bir boşaltmadan önce yerel gözlemi mühürler, ardından tek kullanımlık bir onay vermeden önce bunu yeniden doğrular. Hazırlık, kayıtlı tüm önceki sahip kimliklerinin sona erdiğinin kanıtlanmasını ve canlı bir sahip soketinin olmamasını gerektirir. Hayatta kalan bir backend/guardian ve soketi mühürlü envanterde kalır; bunlar incelenebilir bir plan hazırlamayı engellemez. Onaydan önce, kayıtlı tüm uygulama süreçleri ve soketleriyle birlikte durdurulmaları gerekir. Hazırlık asla bir boşaltmaya yetki vermez veya yeni bir sahip başlatmaz. Yedek sahip aynı kanıtları miras alınan tanımlayıcılı bir çekirdek kilidi (macOS'ta `lockf`, Linux'ta `flock`) altında kontrol eder. Yardımcının çıkışı kilidin Node tarafından tutulmaya devam etmesini sağlar; süreç ölümü ise bayat kilit dosyası silinmeden kilidi serbest bırakır. Özgün temiz olmayan makbuz bozulmadan kalır ve kalıcı bir tüketim kaydı, kesintiye uğramış onay yayımlamaları genelinde yeniden oynatmayı önler.

macOS kanıtları; launchd alan adını ve önyükleme oturumu UUID'sini, PID doğum kimliklerini, gözlemlenen alt süreçleri, korunan süreç gruplarını ve yürütme dizini Unix soketlerini birbirine bağlar. Node dışı worker'ları da kapsar. Ana bilgisayar ve süreç ömrü çitleri kararlı `kern.bootsessionuuid` değerini paylaşır; eski `kern.boottime` metninin değişmesi asla bir yeniden başlatma kanıtı değildir. Kirli bir eski makbuz korunur ve mevcut UUID'ye yalnızca açık mühürlü mutabakat ile bağlanabilir. Temiz eski kapatma makbuzları olağan başlatma için geçerliliğini korur; günlük birleştirme, karşılaştırılamayan canlı eski yazıcıları tutar. Süreç doğumları; günlük kurtarma, yerel sahip kanıtı ve dağıtım koordinasyonu için tek bir paylaşılan kimlik sözleşmesi aracılığıyla UTC olarak toplanır. Eski bir yerel zaman kimliği, PID'si hayatta olduğu sürece belirsiz kalır; gözlemcinin saat dilimini değiştirmek süreç ölümünü kanıtlayamaz veya bir güncelleme çitini serbest bırakamaz. Yeni macOS kurtarma planları protokol 2'yi kullanır; bu nedenle daha eski kurtarma araçları UTC kimliğini yanlış yorumlamak yerine bunları reddeder. Böyle bir plan için güncel kurtarma aracını ve sahibini kullanın; eski bir sahip, ayrı olarak incelenmiş uyumlu bir kurtarma prosedürü gerektirir. Dağıtım günlükleri, eski backend'lerin geri alma sırasında canlı bir yazıcıyı ihtiyatlı bir şekilde koruyabilmesi için kanonik ömrün yanında null bir eski doğum alanı tutar. Linux cgroup'larının aksine, süreç grupları gözlemden önce ayrılmış ve başka bir üst sürece bağlanmış (reparented) kayıtsız bir süreci ortaya çıkaramaz. Eksiksiz kayıtlı grubu sağlayın ve boşaltmayı bağımsız olarak denetleyin; eksik yerel gözlemler kurtarmayı reddeder. Kurtarma asla süreçlere sinyal göndermez veya tanıtıcılarını (handles) devralmaz. Bkz. [CLI kurtarma prosedürü](./cli.md#recover-after-an-execution-owner-crash).

## Sahip günlük yönlendirmesini değiştirme {#changing-owner-log-routing}

Güncel Omnitron tarafından oluşturulan bir launchd birimi yapılandırılmış stdout'u stderr ile birlikte korur; systemd ise yerel günlüğü (native journal) kullanır. Yollar ve saklama sınırları için [sahip ve gözetmen günlükleri](./observability.md#owner-and-supervisor-journals) bölümüne bakın. Daha önce oluşturulmuş launchd birimleri hâlâ `StandardOutPath=/dev/null` içerebilir.

Yalnızca günlüklemeye yönelik bir düzeltme için birebir aynı sahip çalışma zamanını, Node çalıştırılabilir dosyasını, argümanları, ortam değişkenlerini ve yeniden başlatma politikasını koruyun. Kurulu birimi yedekleyin ve yalnızca stdout hedefini değiştirin. İşi boşaltmadan (unload) önce geri almayı hazırlayın: yalnızca diskteki bir plist dosyasını değiştirmek canlı sahibin stdout'unu onarmaz. Backend'i ve sahibi zarif bir şekilde durdurun, temiz sahip kapatma makbuzunu doğrulayın, düzeltilmiş işi yeniden yükleyin, ardından backend'i ve birebir aynı uygulama envanterini geri yükleyin. Yeni JSON kayıtlarının ve stderr'in hedefe ulaştığını doğrulayın. Başlatma veya uygulama sağlığı başarısız olursa aday işleri zarif bir şekilde durdurun ve kaydedilen birimi aynı sabitlenmiş çalışma zamanıyla yeniden yükleyin. Veritabanlarını ve deney verilerini koruyun; yeni yazmaların üzerine bayat bir veritabanı anlık görüntüsünü geri yüklemeyin. Belirsiz bir sahip kapatması, otomatik bir ikinci sahip başlatmayı değil mutabakatı gerektirir.

## Uzun ömürlü RPC istemcileri {#long-lived-rpc-clients}

Arka uç, kopan bir özel soketin ardından yerleşik yürütme sahibine de yeniden bağlanır. Her bağlantı soket sahipliğini ve izinlerini yeniden denetler; ardından tutulan olay imleçlerini, onayları veya değişiklikleri göndermeden önce sahip kimliğini doğrular. Farklı bir sahip hiçbir zaman otomatik olarak benimsenmez. Gözlem yoklaması, dört saniyelik bir istek zaman aşımı sınırıyla kendi aktarımını kullanır; yavaş bir izleme isteği terk edilmiş yoklamalar biriktiremez veya uzun süren bir uygulama işlemini kesintiye uğratamaz. Bir onay hatası, gözlem hatasından ayrı bir tanılama kaydı oluşturur. Her ikisi de ilgili işlem başarılı olduktan sonra çözülür.

Eşzamanlı gözlem istekleri aynı bekleyen işlemi paylaşır. Yeniden oynatmayı etkinleştirmek, hâlihazırda periyodik bir yoklama çalışıyor diye erken dönmek yerine kalıcılık ve onay dâhil olmak üzere o işlemin tamamlanmasını bekler. Başarısız bir yazma veya onay işlemi yine de sahip günlüğünde kayıt bırakır ve teslimat tanılama kaydını oluşturur; yalnızca bir gözlemin tamamlanması kalıcı teslimatın kanıtı değildir.

`createDaemonClient()` tarafından döndürülen istemciler ve filo TCP istemcisi, arka uç bağlantısı kesildikten sonraki ilk çağrıda yeniden bağlanır. `client.service(name)` ile elde edilen servis tutamaçları kullanılabilir kalır: her çağrı, servisi geçerli bağlantı üzerinden çözümler. Keşif, serileştirme, uzak özellikler ve akış aktarımı yine Netron tarafından yönetilir.

Tekrarlanan veya eşzamanlı `Netron.connect(address)` çağrıları o örnek üzerinde tek bir kalıcı eş paylaşır. Açık bir değiştirme işlemi, zamanlanmış eski bir yeniden bağlanmayı iptal eder. Ayrı yetkililer veya bağımsız sahiplikli bağlantılar, benzersiz kimliklere sahip ayrı Netron örnekleri gerektirir.

İkili aktarım el sıkışmalarının sınırlı bir ömrü vardır. Bağlantı kesilmesi tamamlanmamış bir bağlantıyı anında reddeder; Netron'u durdurmak bekleyen el sıkışmalarını ve yeniden bağlanma zamanlayıcılarını iptal eder. Önceki bir bağlantıdan geç gelen bir kopma, aynı kimliğe sahip yeni eşin kaldırılmasına yol açamaz.

Bağlantı koptuğunda hâlihazırda gönderilmiş olan bir çağrı, `pendingPacketId` değerini de içerecek şekilde `TransportLostError` ile anında reddedilir. Bu bir istek zaman aşımı değil, belirsiz bir sonuçtur. **Hiçbir zaman otomatik olarak yeniden oynatılmaz:** eksik bir yanıt, bir değişikliğin işlenmediğini kanıtlamaz. Yeniden gönderip göndermemeye karar vermeden önce işlem kimliğini veya geçerli durumu inceleyin. Eski bağlantıya ait canlı akışlar ve referanslar tüketicileri tarafından yeniden açılmalıdır.

Düzenli bir devir sırasında, kabul edilmiş işler boşaltılırken yeni istekler ve görevler açık bir `SHUTTING_DOWN` reddi alır. Zorunlu bir bağlantı kesilmesi yine de bir yanıtın ulaşılamaz kalmasına yol açabilir. Kalıcı günlük ve metrik teslimatı ayrı bir protokoldür: günlükler/giden kutuları, bir veritabanı işlemesi onaylanana kadar özgün kimlikleri korur; böylece kaybolan onaylar güvenle yeniden oynatılabilir. Bkz. [yakalama, kalıcılık ve yeniden oynatma](./observability.md#capture-persistence-and-replay). Genel RPC çağrıları, canlı akışlar ve rastgele olay işleyicileri, aktarım yeniden bağlantısından kalıcı teslimat garantisi kazanmaz.

Arka uç değiştirmeye güvenmeden önce uzun ömürlü tüketicileri bu istemciye güncelleyin. Arka ucu güncellemek, başka bir süreçte hâlihazırda yüklenmiş olan istemci kodunu değiştiremez; ham bir servis vekili tutan eski tüketiciler, güncellenmiş bağımlılıkla ayrı ve kontrollü bir yeniden başlatma gerektirir. Özellikle kayıtlı çalışma zamanı bütünlük denetimlerine sahip uygulamalar için bu bağımlılığı arka uçtan bağımsız olarak sabitleyin.

## Kısa ömürlü soket yoklamaları {#short-lived-socket-probes}

Titan PM, eski Unix soket dosyalarını kaldırmayı değerlendirmeden önce kontrol eder. Canlı bir bağlantı ilk sunucu selamlamasına, EOF'a veya 250 ms'lik sınırlı bir süreye kadar açık kalır; yalnızca eski ve sahipsiz bir yolda açıkça `ECONNREFUSED` alınması kaldırmaya izin verir. Bu, arka uç başlangıcı sırasında korunan bir uygulama selamlamasını göndermeden hemen önce bağlantının kapatılmasını önler.

Netron ayrıca bağlantı kapandığında gönderilmemiş bir selamlamayı iptal eder ve yazma sonucunu gözlemler. Beklenen bir el sıkışma öncesi kapanma hata ayıklama olayıdır; açık bir bağlantıdaki yazma hatası ise `connectionId`, aktarım ve `phase: handshake` bilgilerini içeren bir hatadır. Tüm aktarım yazma hatalarını bastırmayın: başarısız bir uygulama RPC'si kendi teslimat değerlendirmesini gerektirir.

## Kesintiye uğramış işlem {#interrupted-operation}

Harekete geçmeden önce özgün komutun hatasını ve özel yürütme dizinini kontrol edin. Kontrol noktası içeriklerini hiçbir zaman yazdırmayın veya yayınlamayın: çözümlenmiş yapılandırma ve ortam değişkenlerini içerirler.

| Durum | Eylem |
| --- | --- |
| Hazırlandı, özgün arka uç henüz emekli olmadı | `omnitron backend abort /absolute/private/handoff-ID.json` komutuyla sürdürülür |
| Arka uç emekli oldu veya aday başarısız oldu; canlı arka uç yok | `omnitron backend recover /absolute/private/handoff-ID.json` önceki yapıyı yeni bir dönemle geri yükler |
| Halef hazır, ancak seçim yayınlanması kesintiye uğradı | `backend recover` yapıyı, sahibi, dönemi ve envanteri doğrular, ardından mevcut süreci onaylar |
| Arka uç işaretçisi ilgisiz bir canlı sürece veya özgün etkin arka uca ait | Kurtarma devralmayı reddeder; inceleyin veya henüz emekli olmamış bir hazırlığı iptal edin |
| Sahip kapandı, envanter değişti veya kontrol noktası bayatladı | Otomatik kurtarma reddedilir; bakım planlamadan önce gerçek uygulama durumunu uzlaştırın |
| Günlük işlemesi belirsiz | Kurtarma, başka bir dönem hazırlamadan önce kalıcı izni okur |

Kurtarma kontrol noktaları, proje durumunun sürekli güncellenen bir yedeğini değil, belirli bir değiştirme işlemini tanımlar. İlgisiz yapılandırma veya uygulama değişikliklerinden sonra yeniden oynatılmamalıdırlar.

## Tanılama ve erişim {#diagnostics-and-access}

`omnitron status --json` çıktısı `execution` alanını içerir; `omnitron backend status --json` ise sahip PID/kimliğini, denetleyici dönemini, aşamayı, gözlem yaşını ve engelleyicileri raporlar. Eksik bir sahip bağlantısı uygulama durumunu belirsiz hâle getirir. Arka uç, bir denetim kanalı hatasından uygulamaların durduğu çıkarımını yapmaz. `execution.connection`; `connected`, `unavailable` veya `owner-changed` durumunu, son başarılı gözlem zaman damgasını ve somut bir hatayı bildirir. Beş saniyeden eski bir gözlem, başarısız bir istek dönmeden önce bile kullanılamaz sayılır. Uygulama envanteri okunamazsa `omnitron backend status` bağımsız denetim-durum uç noktasını kullanır. Console Ayarlar → Genel aynı bağlantı bilgilerini ve bağımsız gözetim koruyucu (guardian) PID'sini gösterir; durum çubuğu tutulan uygulama sayılarını bayat olarak etiketler ve arka uç erişilebilirliğini bağımsız olarak denetler.

Hem sahip hem de arka uç `df0cf685` içerdiğinde, rutin durum yoklamaları ve
devir denetimleri süreç kimliklerini, sağlık durumunu ve olay imleçlerini değiş tokuş eder.
Bir uygulamanın son çıktısına yönelik bir istek, kuyruğunu isteğe bağlı olarak okur.
Kademeli bir yükseltme sırasında eski bir eş tam envanteri kullanmaya devam eder.
Standart `omnitron logs` komutu ise tutulan geçmiş de dâhil olmak üzere yakalanan kayıtları okumayı sürdürür.

Sahibin sınırlı canlı gözlem arabelleği 10.000 olay tutar. Bu arabellek kalıcı günlük arşivi değildir. Güncellenmiş sahip/arka uç çiftleri tüm uygulama kayıtlarını özel bir SQLite günlüğüne yakalar, ardından tam kimlikleri ve içeriği yalnızca veritabanı işlemesi ve dosya yansıtması tamamlandıktan sonra onaylar. `capture: legacy-owner`, canlı günlük iletileri 4.096 karakterle kesilebilen eski geçici yolu tanımlar; yalnızca arka ucu güncellemek bunu onaramaz. Onaylanmamış canlı gözlemler değiştirmeden sonra yeniden oynatılabilir ve arabellek taşması görünür bir tanılama kaydı olarak kalır. Kalıcı teslimatı canlı arabellekten bağımsız olarak değerlendirmek için [alım durumunu](./observability.md#interpreting-diagnostics) ve çoğaltma makbuzlarını kullanın.

İnsan izleyici, operatör ve yönetici rolleri ile açık ağ gözlemci kimliği arka uç durumunu okuyabilir. Yapı etkinleştirmesi yerel yönetici Unix soketini gerektirir. HTTP yöneticileri bu özel denetim adresini alamaz. Netron, çağıranın kimliği için yöntem ilkesini zorunlu kılar. Yerel CLI, Unix soketinde işletim sistemi tarafından yetkilendirilmiş yönetici kimliğini kullanır. Console, HTTP ve WebSocket üzerinde oturum açmış hesabı kullanır. Yürütülebilir yapı yolları yalnızca yerel yönetim arayüzü aracılığıyla kabul edilir.

Yerel uygulama topolojisi sahibin içinde kalır. Herkese açık arka uç aktarımları bir güncelleme boyunca yeniden bağlanır. Arka plan hizmetinin önceki Netron aktarımında sunulan uygulama servislerinin doğrudan dış tüketicileri otomatik olarak sahibe yönlendirilmez; yerleşik yürütmeyi etkinleştirmeden önce bu entegrasyonları doğrulayın.

`OMNITRON_HOME=/absolute/instance`, testler veya ayrı yapılandırılmış bir örnek için yalıtılmış bir arka plan hizmeti durum dizini seçer. Console kapsayıcılarının örneğe özgü bir adı ve sahiplik etiketi vardır; varsayılan örnek `omnitron-nginx` adını korur. Eski bir kapsayıcı değiştirilmeden veya durdurulmadan önce yapılandırma bağlama noktası üzerinden sahipliğini kanıtlamalıdır. Console etkin olmayan bir örneğin kapatılması hiçbir zaman bir Console kapsayıcısını kaldırmaz. Uygulama yolları ve yığın altyapısı yeniden eşlenmez; yine de ayrı dinleyiciler ve altyapı yapılandırması gerekir. Bir arka plan hizmetini yalıtmak için kabuğun `HOME` değişkenini değiştirmeyin.

## Yönetilen arka uç filosunu yükseltin {#upgrade-a-fleet-of-managed-backends}

Bağımsız bir denetleyici, bağımsız systemd gözetimine sahip en fazla 128 kayıtlı uzak Linux sunucusuna bir Omnitron arka ucunu dağıtabilir ve etkinleştirebilir. Tüm hedeflerde sabitlenmiş bir SSH ana bilgisayar anahtarı, sağlıklı bir yürütme sahibi ve `kernelHandoff@1` duyuran bir koruyucu (guardian) bulunmalıdır. Denetleyici, sunucuları istenen sırada günceller ve etkinleştirme için bir sonraki sunucuyla iletişime geçmeden önce her devri doğrular. Uygulama süreçleri mevcut sahipleriyle kalır.

Filo planlaması, her düğümde adayın olağan `backend upgrade --check` komutunu çalıştırır. Bu nedenle CLI, Console ve yerel yükseltme aynı sahip sözleşmelerini, onaylanmış veritabanı kapsamını ve geçiş (migration) uyumluluk kurallarını kullanır. Bağımsız bir çalışan (worker) kendi SQLite kayıt defterini denetler; bir denetleyici veya kayıtlı çalışan ise PostgreSQL kayıt defterini de denetler. Uyumlu sağlama toplamı (checksum) üst verisi, bunu doğrulayabilen bir koruyucu gerektirir. Gerçek şema değişiklikleri hâlâ ayrı veritabanı geçişini gerektirir; filo geçişleri uygulamaz veya bir koruyucu reddini atlamaz. Gözetmen (supervisor), incelenen planı uygularken aday ve canlı kimlikleri yeniden doğrular.

Daha eski bir koruyucu için, bakım penceresinden önce geçişini yerel (native) Linux üzerinde nitelendirin. Yalıtılmış bir yerel ana bilgisayarda depo test düzeneğini (fixture) çalıştırın veya tam hizmet veren ve aday commit'ler ile tam hedef Node sürümüyle **Qualify a managed backend handoff** iş akışını kullanın. Doğrulanmış yerel kaynaklardan nitelendirme için GitHub ve npm yayını gerekmez. Sonuç, test edilen kesin yapıtları (artifact) ve çalışma zamanı rollerini tanımlamalıdır; yalnızca kapsayıcı (container) tabanlı bir test, yerel hizmet gözetimini nitelendirmez. Test bir uygulama başlatır, koruyucuyu değiştirir, sahip kimliğini doğrular ve uygulama isteklerini ve günlüklerini denetlerken bir arka uç güncellemesi ile geri alma (rollback) işlemini uygular.
Tam yerel senaryo önce koruyucuyu yükseltir, ardından bu koruyucu altında arka uç değişimini ve geri almayı, çökme kurtarmayı ve kesintiye uğramış bir koordinatörle koruyucu geri almasını doğrular. Ayrı `--backend-only` senaryosu ise özgün koruyucuyu bilinçli olarak korur ve yalnızca bu daha dar işlemi nitelendirir.

Aynı yerel test düzeneği, `--owner-roundtrip` ile yürütme sahibi değişimini de nitelendirir. İncelenen ayak izinin tam olarak kendi özel sayaç uygulamasını içerdiğini ve sahip olunan kapsayıcı bulunmadığını doğrular, ardından olağan özet (digest) bağlı yığın durdurma işlemini kullanır. Aynı işlem, korunan eski arka uç ve aday ile çalışır; bu düzenek ayrı altyapı koruma uzantısını nitelendirmez. Eski sahibin temiz kapanışını onaylar, genel CLI üzerinden adayı seçer ve benzersiz test işletim sistemi hizmetlerini yeniden başlatır. Yığın, açık bir başlatmaya kadar durdurulmuş kalmalıdır. Düzenek bu sırayı geri alma için tekrarlar, mevcut geçiş günlüğünü birebir karşılaştırır ve kayıtlı her test sürecinin sonlandığını denetler. Üretici günlüğü, her iki sahip değişikliği boyunca kalıcı SQLite günlük satırlarıyla karşılaştırılır: zaman damgaları ve çok satırlı metinler kayıp veya yinelenme olmadan eşleşmelidir. Her özel Linux sahip/koruyucu hizmeti, alt süreçleri dahil olmak üzere 2 GiB bellek, bir CPU ve 128 görev ile sınırlandırılmıştır.
Bu senaryo gerçek bir kurulumda uygulamanın duraklatılmasını gerektirir; başarılı bir arka uç devri, sahip değişimini nitelendirmez.

Yürütme sahibi, koruyucu ve hizmet veren arka uç üç farklı çalışma zamanı kullanabilir. Her rolü bağımsız olarak gözlemleyin ve tam birleşimi `--initial-guardian` ve `--initial-backend` ile nitelendirin; ikisi de belirtilmediğinde varsayılan olarak sahip yapıtını kullanır. Geri alma, her bir özgün rolü geri yükler. Örneğin, depo kök dizininden:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Bir geliştirme yığınını ve sabitlenmiş bir uygulama sürümünü aynı sahip değişimi üzerinden test etmek için komuta `--application-sdk <installed-package>` ve `--application-sdk-commit <full-sha>` ekleyin. SHA değerini incelenen uygulama sürümünden alın. Hizmetleri oluşturmadan önce düzenek; kurulu paket adını, temiz derleme damgasını ve commit'i doğrular. Sonuç, yürütme sahibinin commit'i ve yapıt karması (hash) ile birlikte uygulama çerçevesi commit'ini de kaydeder. Bu, denetleyiciden bağımsız olarak yayımlanan bir uygulama SDK'sını destekler.

Ana bilgisayar ve tam Node sürümü için derlenmiş mühürlü, tek kullanımlık yapıtlar kullanın. Düzenek özel uygulama verileri ve benzersiz launchd/systemd işleri kullanır. Linux, yalıtılmış sistem hizmetlerini oluşturmak için izin gerektirir. Yerel GitHub nitelendirmesi, seçilen önceki ve aday sürümlerle sahip değişimini ve geri almayı içerir; ayrı sürümlendirilmiş bir hizmet veren sahibin yine de etkinleştirme öncesinde tam rol birleşiminin denetlenmesi gerekir.

Bir MASTER denetleyicisine ihtiyaç duyan bir proje için, aynı düzeneği `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json` ile kullanın. Bu, `--owner-roundtrip` ve `--backend-only` seçeneklerinden ayrı bir moddur. JSON dosyası kullanıcıya ait, normal bir dosya, 0600 izinli olmalı ve açık `port` ile `httpPort` değerlerini içermelidir. Ayrı bir geri döngü (loopback) PostgreSQL veritabanı hazırlayın ve URL'sini `OMNITRON_DATABASE_URL` olarak iletin. Senaryo `managedMasterScenario(context)` dışa aktarır, genel hizmetler için `context.createClient()` kullanır, alt PID'lerini `context.track(...)` ile kaydeder ve yalnızca doğrulamaları geçtikten sonra `{ success: true }` döndürür. Ortak düzenek yerel sahip/koruyucu yaşam döngüsünün ve temizliğin sahibidir; senaryo başka bir anonim arka plan süreci (daemon) başlatmamalı veya geçişleri yinelememelidir. Harici veritabanı/depo düzenekleri çağıranın sorumluluğunda kalır. Açık bir Unix `DOCKER_HOST`, çakışan Docker bağlam/TLS seçicileri temizlenerek yerel çalışma zamanına iletilir.

Düzenek işletim sistemi birim (unit) dosyaları münhasıran oluşturulur ve kimlik, içerik ve izinlere göre izlenir. Denetlenmiş bir koruyucu planı yalnızca kendi tam değişimine yetki verir; temizleme işlemi değiştirilmiş bir dosyayı reddeder. Bu, kurulum veya geçiş kesintiye uğrasa bile ilgisiz hizmetleri korur. Bunlar yalıtılmış nitelendirme araçlarıdır, alternatif bir üretim etkinleştirme yolu değildir.

Başarısız bir erişilebilirlik yoklaması (probe); geçiş aşamasını, ayrı HTTP ve sahip-RPC sonuçlarını ve sürelerini, döndürülen süreç kimliklerini ve gözlemcinin olay döngüsü (event-loop) gecikmesini kaydeder. Çalıştırma çıktısında `availability-probe-failed` olayını ve korunan düzenek dizininde `probe-failures.jsonl` dosyasını inceleyin. Uygulama ayrıca düzeneğin beklenen günlük kanıtının yavaş yazımlarını da bildirir. `availability-final` ve korunan `availability-summary.json`, daha sonraki bir aşama başarısız olsa bile yoklama sayılarını saklar. Kesintiye uğrayan koordinatör; stdout, stderr ve son hatasını `coordinator-result.json` dosyasında tutar; 180 saniyelik denetim noktası bütçesi tam yapıt doğrulamasını içerir. Bir alt süreç hatası, hazırlık yoklaması olarak yeniden denenmek yerine hemen bildirilir. HTTP ve RPC yoklama zaman aşımları değişmeden kalır. Yaşam döngüsü geçişleri başarılı olsa bile bir erişilebilirlik hatası nitelendirmeyi yine de reddeder; eksiksiz günlük saklama ayrı bir denetimdir.
Tek seferlik kurulum için [koruyucu geçiş prosedürünü](#updating-the-guardian) kullanın. Filo devri yalnızca koruyucu protokolü destekledikten sonra başlar. İlk yönetim çalışma zamanı, daha eski bir koruyucudan desteklenmeyen bir filo devri gerçekleştirmesini istemek yerine, ayrı olarak nitelendirilmiş bir yerel yol aracılığıyla kurulmalıdır.

### Partiyi denetleyiciye yayımlayın {#publish-the-batch-to-the-controller}

Filodaki her farklı Linux mimarisi ve tam Node sürümü için aynı temiz Git commit'ini derleyin ve nitelendirin. Mühürlü dizinleri denetleyicinin daemon hesabı altında içe aktarın. Bir sürüm hattı (release pipeline) bu adımı her varyant için bir kez gerçekleştirebilir. Birden fazla sunucu tek bir derlemeyi yeniden kullanabilir.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Özel katalog; kaynak commit'ini, hedef platform ve Node sürümünü, çalışma zamanı SHA-256 değerini, sıkıştırılmış arşiv SHA-256 değerini ve bayt sayısını kaydeder. Aynı derlemenin yinelenen içe aktarımı güvenlidir. Aynı commit ve hedef için farklı bir çalışma zamanı olması, derleme tutarsızlığının giderilmesini gerektirir. Yayımcı, içerilen Node ikili dosyasını çalıştırmadan yabancı mimarileri kabul edebilir. Yalnızca yerel yayımcı dosya sistemi yolları sağlayabilir.

Alıcı düğüm, çıkartma işleminden önce arşiv girdilerini doğrular ve mühürlü çalışma zamanı karmasını doğrulamadan önce doğrulanan her normal dosyanın izinlerini geri yükler. Hizmet `umask 077` kullansa bile çalıştırılabilir (executable) bitler aynı kalır; alıcı süreç genelindeki maskeyi değiştirmez. Özel mod bitleri, grup/diğer kullanıcılar tarafından yazılabilir girdiler, doğrulanan arşiv yapısı dışındaki bağlantılar ve sahiplik değişiklikleri reddedilir. Dağıtım ne seçili çalışma zamanını değiştirir ne de bir arka uç başlatır.

### Dağıtın, inceleyin ve etkinleştirin {#distribute-review-and-activate}

Önce canary ardından üretim dağıtımı için gerçek 40 karakterlik commit değerini ve kayıtlı düğüm adlarını yerleştirin. Düğüm argümanı verilmediğinde denetleyici tüm kayıtlı uzak düğümleri ad sırasına göre seçer. Yerel denetleyicinin kendi devir prosedürü vardır.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Zamanlanmış bir pencerede nitelendirilmiş bir parti için dağıtım, nitelendirme ve etkinleştirme tek bir komuttan istenebilir.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

`--stage` ile denetleyici, hizmet veren her çalışma zamanını tam bir katalog varyantıyla eşleştirir, kayıtlı SSH bağlantısı üzerinden aktarır ve alıcı kurulumdan bunu doğrulayıp saklamasını ister. Hazırlama (staging) etkin seçimi korur. `omnitron backend install <runtime>` aracılığıyla halihazırda kurulu olan derlemeleri incelemek için `--stage` seçeneğini atlayın. Tek bir engellenmiş hedef tüm planın etkinleştirilmesini önler. Başarılı bir plan; tam geri alma yapıtını, adayı, geçerli seçim revizyonunu, arka uç PID'sini, sahibini ve uygulama envanterini kaydeder. Ayrıca etkin yapılandırma özetini ve tam yedekleme işlemi kimlikleri ile revizyonlarını bağlar. CLI ve Console, uygulama öncesinde bu iptal izinlerini gösterir; tamamlanan yedekleme arşivleri korunur.

Console'da **Nodes → Managed backend updates → Plan update** yolunu açın. Bir katalog commit'i seçin ve sunucuları canary sırasıyla seçin ya da açıkça **All registered remote nodes** seçeneğini belirleyin. Boş bir seçim tüm filoya yetki vermez. Dağıtım gerekiyorsa **Stage from controller catalog** seçeneğini etkinleştirin. Sunucu bazındaki sonuçları inceleyin ve **Apply reviewed plan** düğmesini seçin. Nodes URL'sindeki `?rollout=<plan-id>` ile `fleet rollout status <plan-id>` aynı kalıcı işleme karşılık gelir. CLI ve Console, genel parti durumunu ve her hedefin sonucunu gösterir. Hazırlık engellenirse, etkilenen hedefi Console'da veya `omnitron --json fleet rollout status <plan-id>` çıktısındaki `data.targets[].reason` alanında inceleyin. Neden alanı başarısız olan denetimi açıklar. Örneğin, koruyucu devam eden bir işlem bildiriyorsa, yeni bir plan hazırlamadan önce o işlemi inceleyin. Özgün alındı (receipt) kendi kimliği altında erişilebilir kalır.

Gelişmiş çalışma alanı kaynak paketi paneli ayrı bir eski (legacy) işlemi bildirir. Başarılı her devirden sonra denetleyici, uygulamanın hazırlık durumunu ve sahip kimliğini denetler ve bir sonraki sunucuya geçer. Kabul prosedürünüz ayrıca bir çoğaltma (replication) filigranının ilerlemesini, genel bir işlemin (transaction) başarılı olmasını veya bir operatörün sonucu incelemesini gerektiriyorsa, canary için tek bir plan kullanın. Kalan sunucular için ikinci bir plan göndermeden önce bu denetimi tamamlayın. Yönetici oturumları bir dağıtımı (rollout) hazırlayabilir, başlatabilir ve uzlaştırabilir. Okuma erişimi, operatörlerin ve izleyicilerin ilerlemeyi takip etmesini sağlar. Her sunucu işlemi, başlatan yöneticinin yetkisini yeniden denetler.

Sağlıklı bir havuz döndürme (pool rotation) işlemi, nitelendirme sonrasında bir PID'yi veya envanter özetini değiştirebilir. Gönderim başlamadıysa yeni bir plan oluşturun ve güncel kimliklerini inceleyin. Denetim için özgün alındıyı saklayın. Eskimiş (stale) bir ret, bir etkinleştirmenin gerçekleştiğinin veya geri almanın çalıştığının kanıtı değildir. Gönderimden sonra özgün kimliği inceleyin. Hâlâ çalışmakta olan bir işlemi takip edin ve başka bir plan oluşturmadan önce belirsiz bir sonucu uzlaştırın.

Otomatik kurtarma, ardılın kanıtlanmış denetleyici iznini takip eder ve incelenen yapılandırmayı korur. İptal listesi boştur: geri alma, özgün incelemeden sonra başlatılan yedeklemeleri iptal edemez. Geri almanın boşaltılabilmesi (drain) için yeni bir etkin girişimin tamamlanması gerekir. İncelenmiş yedekleme kabulü olmayan geçmiş planlar okunabilir kalır ancak etkinleştirilemez; geçerli protokol için yeni bir plan hazırlayın.

### Kabul edilmiş bir düğümü geri alma {#reverse-an-accepted-node}

Başarıyla kabul edilmiş, sağlıklı bir hedefi yeni bir plan kimliğiyle (ID) geri alın. Tam olarak
bir düğüm belirtin ve önceki tam kaynak commit değerini kullanın. Tutulan çalışma zamanı zaten
kuruludur; bu nedenle `--stage` seçeneğini atlayın.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Uygulamadan önce JSON çıktısını inceleyin. Tam olarak bir hazır hedef ile değişmemiş sahip
kimliği ve PID değerlerini doğrulayın. `previous` değeri kabul edilmiş çalışma zamanıyla
eşleşmelidir. `candidate` değeri ise ileri yönlü alındıda (receipt) o düğüm için kaydedilen
tam SHA-256 ile eşleşmelidir. JSON çıktısı tam karma (hash) değerlerini gösterir.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Hazırlık durumu (readiness) bozulduysa sonraki güncellemeleri durdurun; seçimi, sahibi ve
envanteri inceleyin. Önce belirsiz (uncertain) bir alındıyı uzlaştırın (reconcile). Uzlaştırma,
sonucu geri almadan gözlemler. Reddedilen bir geri alma planı, ayrı olarak gözden geçirilmiş
bir yalıtılmış (fenced) kurtarma prosedürü gerektirir.

### Bir toplu işi takip etme veya kesintiye uğramış bir devri kurtarma {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planlama, yeterlilik doğrulaması (qualification) devam ederken bir kimlik (ID) döndürür. `--apply` ile CLI,
gözden geçirilmiş kimliği göndermeden önce yeterlilik doğrulamasını bekler. Otomasyon için `--json` ve
çağıranın idempotent planlamaya ihtiyaç duyduğu durumlarda `--request-id <uuid>` kullanın.
Aynı kimlik; istenen commit'i, düğüm seçimini ve hazırlama (staging) tercihini birbirine bağlar.
Gönderimden sonra istemciyi kapatmak, kabul edilen işi denetleyici (controller) üzerinde bırakır.

Etkinleştirme başarısız olduğunda denetleyici sonraki düğümlere dağıtımı durdurur ve
gözlemlenen sonucu kaydeder. Dağıtım öncesindeki bir ret, mevcut sürümü yerinde bırakır.
`failed` durumundaki bir hedef; değişmemiş özgün çalışma zamanını, PID değerini ve seçim
revizyonunu tanımlayabilir. `rolled-back` durumundaki bir hedef ise etkinleştirmenin ardından
sabitlenmiş önceki çalışma zamanına dönüş yapıldığına dair kanıt gerektirir. Yalnızca önceki
yapıtı (artifact) görmek geri alma işlemini kanıtlamaz.

Hazırlık durumu başarısız olmuş, onaylanmış bir aday; guardian sahipliği hâlâ
doğrulayabiliyorsa geri devredilebilir. Önceden başarılı olmuş düğümler kabul edilmiş
sürümlerini korur. Dolayısıyla önceki bir hedef `succeeded` durumundayken ve sonraki
hedefler hiç dağıtılmamışken bir toplu iş `failed` durumunda olabilir. CLI ve Console,
takip amaçlı bir okuma erişilemez durumda olsa bile yetkili uzlaştırma sonucu da dahil
olmak üzere bu hedef bazlı sonuçları saklar.

Dağıtım sonrası `uncertain` bir alındı, uzlaştırma canlı kanıtları kontrol edene kadar
yeni bir yayılımı engeller. Uzlaştırma, devir işlemini yeniden oynatmadan veya sağlıksız bir
uygulamayı onarmadan düğümü gözlemler. Kimlik kanıtlanamazsa işlem belirsiz (uncertain) kalır.
Nihai bir sonucu gözden geçirdikten sonra kalan düğümler için yeni bir plan oluşturun.

Seçimli çoklu denetleyici (multi-controller) kümeleri, liderler arasında alıcı tarafı yalıtımı (fencing)
gerektirir; bu iş akışı söz konusu yapılandırmada dağıtımı reddeder. Yürütme sahibini (execution owner)
yükseltmek, Node sürümlerini değiştirmek veya şema değişiklikleri uygulamak ayrı ayrı yeterliliği
doğrulanmış bir geçiş gerektirir. Yerel Console konteyneri, bağlı olduğu denetleyicinin yayımlama
prosedürünü izler.

### Servis birim dosyasının korunması {#service-unit-file-preservation}

Systemd kurtarma işlemi, kısıtlayıcı bir süreç umask değeri altında bile gözden geçirilmiş
servis dosyasının sahibini ve izin bitlerini korur. Özel (exclusive) bir geçici normal dosya
yazar, veriyi diske boşaltır (flush), özgün kimliği ve içeriği yeniden kontrol eder ve
ardından dosyayı atomik olarak değiştirip dizinini diske boşaltır. Herhangi bir yoldaki
sembolik bağ (symlink) veya eşzamanlı bir değişiklik, bağı izlemek yerine değiştirme
işlemini reddeder.
