---
id: "tr/omnitron/backend-handoff"
slug: "/tr/docs/omnitron/backend-handoff"
title: "Arka uç değiştirme"
description: "Yerleşik bir sahip uygulama süreçlerini korurken bir kontrol düzlemini değiştirin."
locale: "tr"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "5c76075783cc6398"
---

# Arka uç değiştirme {#backend-replacement}

Yerleşik yürütme, arka ucu uygulamaların sahibi olan süreçten ayırır. `omnitron backend upgrade`, yerleşik sahip uygulama PID'lerini, havuzları, yerel topoloji rotalarını, izleyicileri ve disk günlük yakalamayı korurken arka ucu değiştirir. CLI ve Console istekleri değiştirme sırasında duraklatılır ve ardından yeniden bağlanır; bu kesintisiz bir kontrol düzlemi kullanılabilirliği değildir.

Yerleşik yürütme, POSIX üzerinde isteğe bağlı olarak etkinleştirilir. Yönetilmeyen çalışmayı ve yürütme sahibi ile arka uç koruyucusu için ayrı işletim sistemi hizmetlerini destekler. Eski tek hizmetli düzen reddedilir: bir alt süreci ayırmak bağımsız hizmet sahipliği oluşturmaz. Sahibi veya Node çalışma zamanını değiştirmek hâlâ bir uygulama bakım penceresi gerektirir.

Sahip, koruyucu, düğüm topolojisi ve Console terminolojisine görsel bir giriş için
[mimari kılavuzu](./architecture.md) ile başlayın.

## Güncelleme mekanizmasını seçme {#choose-the-update-mechanism}

| Amaç | Giriş noktası | Sınır |
| --- | --- | --- |
| Yerel denetimi, Console'u ve kayıtlı yığınları güncelleme | `runtime update prepare` / `apply` | Tüm yerel planı inceler ve listelenen uygulamaları yeniden başlatabilir; bkz. [yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates). |
| Yerel yerleşik arka ucu değiştirme | Yerel denetleyicisi üzerinden `backend upgrade <sealed-dist>` | Sahibi ve uygulama süreçlerini korur. Filo, başlatıcı denetleyicisini güncelleyemez. |
| Uzak yönetilen arka uçları değiştirme | `fleet rollout` veya Console **Düğümler → Yönetilen arka uç güncellemeleri** | Mühürlü derlemeleri ve CLI ile Console arasında paylaşılan tek bir kalıcı makbuzu kullanır. |
| Daha eski bir bağımsız koruyucuyu önyükleme | Doğal `backend guardian prepare` ve incelenmiş `apply` | `kernelHandoff@1` kullanılmadan önce ayrı, nitelikli bir penceredir. Seçili arka ucu ve sahibi korur. |
| Bağlı bir ana makinenin çalışma alanı paketini değiştirme | `fleet upgrade` veya Console **Gelişmiş · çalışma alanı kaynak paketi yükseltmeleri** | Eski ana makine/uygulama sözleşmesini kullanır ve uygulamaları yeniden başlatabilir. Bağımsız olarak denetlenen ana makineler yönetilen arka uç yolunu gerektirir. |

Bağlı bir arka plan hizmetinden bağımsız bir sahibe ilk geçiş yine de bir
uygulama bakım penceresi gerektirir. Ne bir filo planı ne de bir koruyucu
güncellemesi uygulama sahipliğini yeni bir sahip sürecine aktarır.

Yerel bir çalışma zamanı güncellemesinde, `prepare` tarafından kaydedilen her
uygulamanın sağlık durumu, `apply` ve nihai kabul boyunca kabul alt sınırı
olarak kalır. Yeniden kontrolde daha kötü bir sağlık durumu saptanması,
kabul veya süreç değişikliklerinden önce güncellemeyi reddeder ve incelenmiş
planı bozulmadan bırakır. Tek başına daha iyi bir sağlık durumu inceleme
özetini değiştirmez. Nesil, yapılandırma, çalışma zamanı rolü ve altyapı
kontrolleri geçerliliğini korur; bir çalışan rotasyonu yine de incelenen
nesli veya envanteri geçersiz kılabilir.

Nihai kabul; tüm rolleri, uygulama hazırlık durumunu, kaynak izlemelerini,
korunan başlatmaları, Console'u ve doğal altyapıyı tek bir gözlem son süresi
altında kapsar. Geçici başlangıç hazırlık durumu, çakışan sahiplikten ve
bilinmeyen sonuçtan farklıdır. Zaman aşımına uğramış veya kaybolmuş bir gözlem
onaylanmamış makbuzu korur; tam olarak gözlemlenmiş hizmet veren bir adayı
başka bir yeniden başlatma olmadan kabul etmek için `runtime update reconcile <digest>`
komutunu kullanın. Kurtarma kararı ve komutlar için
[yerel çalışma zamanı güncellemeleri](./cli.md#local-runtime-updates) bölümüne bakın.

Doğal hizmet kurulumu, arka uç RPC'si hazır olmadan önce döner. İncelenen
başlangıç gözlemi sırasında JSON `status`, `DAEMON_UNAVAILABLE` ve
yapılandırılmış bir yokluk durumu (`stopped`, `stale`, `silent` veya `unknown`)
bildirir. İlk üçü paylaşılan son süre içinde beklemede kalır; bilinmeyen
iletim hataları ve çakışan kimlikler kabulü durdurur. Eksik RPC hiçbir zaman
başarı veya başka bir sahip başlatma izni olarak değerlendirilmez.

Mevcut `main` üzerinde soğuk başlatma, açık CLI komutlarıyla aynı yaşam
döngüsü hizmeti aracılığıyla Console oluşturmanın sahipliğini üstlenir.
İncelenen plan, geçici kurtarma arka ucunun başka bir sürüme sahip olduğu
durumlar da dahil olmak üzere, güncelleme için hedef Console'u ve geri
yükleme için önceki Console'un tam sürümünü seçer. Önceden devre dışı
bırakılmış bir Console devre dışı kalmaya devam eder. Çalışma zamanı
güncellemesi, rekabet eden bir `webapp start` başlatmak yerine bu sonucu
gözlemler. Sıcak arka uç devirleri hizmet veren Console'u korur. Kurtarma
işlemi farklı bir sürümden Console varlıklarına ihtiyaç duyduğunda, soğuk
başlatıcının `coldConsoleProtocol: 1` özelliğini duyurması gerekir. Kurtarma,
adayı durdurmadan önce bu yeteneği ve korunan Console yapıtını doğrular;
desteklenmeyen daha eski bir başlatıcı, makbuzu ve süreçleri inceleme için
erişilebilir bırakır.

Kurtarma, arka ucun hiçbir zaman hazır hale gelmediği durumlarda da
çalışmalıdır. `xec update local-stage`, mühürlü bir onarım CLI'sini onu
seçmeden veya hizmet veren bir arka uca ihtiyaç duymadan derler ve kurar.
Bu CLI, kendi çalışma zamanını etkinleştirmeden daha eski bir tam makbuzu
kurtarabilir. macOS üzerinde dar kapsamlı bir kurtarma yolu; boş, boştaki
ve sahiplenilmemiş bir aday sahibi, koruyucusunu, seçilen yapıtı ve doğal
süreç kanıtlarını bağımsız olarak doğrular. Hizmetlerini durdurmadan önce
emekliye ayrılan bu sahibi kaydeder, ardından özgün planın geri yüklemesini
kullanır. Yaşayan bir arka uç, uygulama, çalışan, bekleyen işlem veya
bilinmeyen süreç kimliği bu yolu reddeder. Makbuz hiçbir zaman elle
düzenlenmez ve normal hizmet veren arka uç kurtarma kontrolleri yerinde kalır.

Yerel güncelleme yedekleme kabulü, arka uç değiştirme ve geri yükleme boyunca
kalıcı doğal makbuzu izler. Zamanlamalar, ayrı bir serbest bırakma bildirimi
olmadan, kalıcı bir bitiş makbuzu kaydedildikten sonra devam eder. Bilinmeyen
yedekleme işlemleri kaynak taleplerini korur; tamamlanmış bir çalışma zamanı
güncellemesi bunları çözümlemez.

Yürütülen güncelleme aracının bu sözleşmeyi uyguladığını doğrulayın ve bağımsız
olarak gözlemlenen çalışma zamanı rollerini inceleyin; bir yapıtı tek başına
hazırlamak veya kurmak onu etkinleştirmez.

## Sahip uyumluluğu {#owner-compatibility}

Uyumlu bir RPC zarfı, uyumlu yaşam döngüsü davranışı anlamına gelmez. Mühürlü
bir arka uç ihtiyaç duyduğu sahip sözleşmelerini bildirir; sahip ise
uyguladığı sözleşmeleri duyurur. Mevcut `stackControl@1` sözleşmesi kalıcı
yığın niyetini, kabul bariyerlerini ve onaylanmış süreç sonlandırmasını
içerir. Yığın durdurma ve başlatma kabulü, eski iç içe adlara sahip korunan
uygulamalar dahil olmak üzere aynı tam yığın önekini kapsar. Üst yığını
bariyerle engellendiği sürece izleme ve kurtarma böyle bir uygulamayı yeniden
başlatamaz.

İsteğe bağlı `executionScopes@1` sahip sözleşmesi, bu kalıcı mekanizmayı
`{ project, stack, application? }` için yeniden kullanır. Özel Netron
işlemleri olan `inspectExecution`, `stopExecution` ve `enableExecution`, bir
uygulama durdurmasını başlatma nesline ve üst yığın revizyonuna bağlar. Bir
alt bariyer sahip yeniden başlatmasından sonra da varlığını sürdürür; üstü
etkinleştirmek onu temizleyemez. Alt öğeyi sürdürmek, gözlemlenen niyet
revizyonunu gerektirir. Kurulu yığın kurtarma işlemi, herhangi bir süreç
başlatmadan önce ayrı olarak bariyerlenmiş bir alt öğeyi reddeder. Daha eski
sahipler RPC veya kurtarma durumu değişikliklerinden önce reddedilir.

Bu sözleşme bir sahip ilkelidir. Herkese açık adlandırılmış `stop` işlemi,
bu kalıcı alt bariyeri işlemeden mevcut yürütmeyi kontrol etmeye devam eder;
önyükleme kurtarması sonrasında dışlama garantisi vermek için kullanılmamalıdır.
Ayrıca tek bir uygulamayı çalışma ağacı ile bir sürüm arasında geçirmek için
Console veya CLI seçicisi yoktur. Bunu etkinleştirmek, arka uç
güncellemesinden bağımsız olarak bir sahip geçişi gerektirir. Sahibi eski
sürüme düşürmeden önce alt bariyerleri açıkça uzlaştırın: eski bir sahip
bunları anlamaz.

İsteğe bağlı `stoppedStackReconciliation@1` sözleşmesi, kaynağı ister seçili
bir sürüm ister kayıtlı geliştirme yapılandırması olsun, açık bir yerel
yığın başlatmasının durdurulmuş bir yığının tüm uygulama grafiğini
uzlaştırmasına olanak tanır. Sahip, geçerli üst revizyonu, korunan her nesli
ve canlı süreç tutamaçlarının yokluğunu doğrular. Eskimiş kaynak izlemelerini
iptal eder ve yalnızca seçili grafikte bulunmayan kayıtları emekliye ayırır.
Günlükler, sürüm arşivleri, altyapı ve diğer yığınlar bozulmadan kalır.
Durdurma ve uzlaştırma, devam eden tek bir yürütme sınırını paylaşır;
paralel bir başlatma yığını yeniden açamaz.

Denetleyici, mevcut SQLite sürüm seçimini kalıcı durdurma bariyerinin
arkasına işler. Başarısız bir yazma, kaybolmuş bir yanıt veya izleyici hatası
yığını inceleme ve açık yeniden deneme ya da geri alma için bariyerli bırakır.
Otomatik önyükleme/sürdürme hiçbir zaman korunan kayıtları emekliye ayırmaz.
Bu sözleşme arka uç devri için isteğe bağlıdır; daha eski sahipler değişmemiş
yığın üyeliğini desteklemeye devam eder ve denetleyici seçimi değiştirmeden
önce bir grafik değişikliğini reddeder. Sahibin kendisini güncellemek hâlâ
bir uygulama bakım penceresi gerektirir. Bkz.
[yerel bir yığının uygulamalarını değiştirme](./releases.md#changing-a-local-stacks-applications).

Etkinleştirmeyi planlamadan önce **adayın CLI'sini** `backend upgrade <sealed-dist> --check`
ile çalıştırın. Bu komut, bir koruyucuya devretmeden veya arka ucu boşaltmadan
önce seçili örneğin sahip kimliğini ve sözleşmelerini doğrular. Kontrol,
devir hazırlanmadan önce yeniden çalışır ve aday, kontrolü devralmadan önce
sahibini bağımsız olarak doğrular. Yetenek bildirimi olmayan daha eski bir
sahip yeni bir gereksinimi karşılayamaz. Sürüm uyuşmazlığı da reddedilir;
daha büyük bir sürüm numarasının geriye dönük uyumlu olduğu varsayılmaz.

`backend status --json`, `execution.ownerCapabilities` alanını sunar. Eksik bir
alan arka ucun bu sözleşmeleri bildirmediği, boş bir nesne ise sahibinin
hiçbirini duyurmadığı anlamına gelir. `handoffSupported: true`, gelecekteki her
arka uçla uyumluluğu değil, aktarım mekanizmasını tanımlar. Gerekli bir
sözleşme eksikse mevcut arka ucu çalışır durumda tutun ve uygulama envanteri,
hazırlık bütçeleri ve geri alma içeren kontrollü bir sahip geçişi hazırlayın.
Etkin dosyaları değiştirerek veya duyurulan bir yeteneği değiştirerek reddi
asla atlatmayın.

Aday ön kontrolünün 30 saniyelik bir son süresi vardır. Hatalar; çalışma
zamanı karması, alt PID, geçen süre, son bildirilen yükleme aşaması, çıkış
durumu ve sınırlandırılmış stderr ile yapılandırılmış bir `BACKEND_PREFLIGHT_*`
kodunu korur. CLI JSON, Netron üzerinden taşınan aynı hata ayrıntılarını
korur. Yükleme ilerlemesi iletisi yalnızca tanılama amaçlıdır: kabul için
yine de başarılı bir protokol yanıtı gerekir. `not-reported` aşamasına sahip
bir zaman aşımı, geçerli bir ilerleme alınmadığı anlamına gelir; belirli bir
nedeni ortaya koymaz veya adayın etkinleştirilmesini haklı çıkarmaz.

Sıcak bir güncelleme, hizmet veren arka uçta ve koruyucusunda
`backendHandoffReviewProtocol: 1` gerektirir. `--check --json`; denetleyici
kimliğini, etkin yapılandırma özetini ve tam yedekleme denemelerini içeren
salt okunur bir kabul döndürür. Kurtarma `pending` durumundayken bilinen bir
sahipli yedeklemeyi inceleyebilir; hazır sertifikası yayınlamaz, işi iptal
etmez veya emekliye ayırmayı yetkilendirmez. Bilinmeyen sonuçlar, geri
yüklemeler ve yabancı işlemler yine de incelemeyi engeller.

Tek başına bir `backend upgrade` anlık bir işlemdir: o çağrıda yeni bir kabul
alır. Ayrı bir `--check` işlemi incelemedir, kaydedilmiş bir onay değildir.
Filo ve local-sync planları, incelenmiş kabullerini çağrılar arasında korur.

Kabulü uygulamak, yedekleme işlem günlüğünün karşılaştır-ve-ayarla revizyon
kontrollerini kullanır. Tamamlanmış ve incelenmiş bir deneme yeniden
oynatılmadan gözlemlenir. Yeni bir deneme veya değişmiş etkin revizyon yeni
bir plan gerektirir. Boşaltma sonrasında denetleyici kontrol noktasını
dondurur ve kayıt defterini, etkin tanımları, çözümlenmiş altyapı
bildirimlerini ve doğal kimlikleri, yürütme ortamını, sahip iznini ve
uygulama envanterini inceleme ile karşılaştırır. Aday, emekliye ayırmadan
önce doğal altyapıyı tam olarak o dondurulmuş kontrol noktasına göre
denetler. Kaybolmuş bir hazırlık onayı yeniden denenmez: devam etmeden önce
özgün bileti ve kontrol noktasını inceleyin.

## İlk geçiş {#first-transition}

Bir güncelleme planlamadan önce `omnitron backend status --json` komutunu çalıştırın. `mode: coupled` değeri, arka ucun kendi worker'larının doğrudan sahibi olduğu anlamına gelir. Bu canlı fork'lar ve iş parçacıkları (thread'ler), yaşam döngüleri değiştirilmeden başka bir üst sürece aktarılamaz. **İlk geçiş, kontrollü bir uygulama yeniden başlatması gerektirir.** Yükseltme komutu, herhangi bir şeyi boşaltmadan veya durdurmadan önce eski tip (legacy) bir daemon'ı reddeder.

Onaylanmış bir bakım penceresi sırasında mevcut yapılandırmayı, proje kayıtlarını, çalışan envanteri ve önceki derlemeyi koruyun. Aşağıdakileri mevcut daemon yapılandırmasıyla birleştirin; kimlik doğrulama veya erişim ayarlarını değiştirmeyin:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Dizin daemon kullanıcısına ait olmalı, `0700` izin moduna sahip olmalı ve Unix soket yolları için yeterince kısa olmalıdır (oluşturulan en uzun soket yolu 100 bayt içine sığmalıdır). Kontrol noktaları ve soketler `0600` modunu kullanır. Yapılandırma serileştirilebilir olmalıdır; çalıştırılabilir kancalar (hook'lar) uygulama önyükleme (bootstrap) modüllerinde yer alır.

Mühürlü bir arka uç yapıtından başlayın ve uygulama sağlığını, hazırlık durumunu, alt PID'leri, havuz üyeliğini ve kayıtlı çalışma zamanı bütünlüğünü doğrulayın. Uygulama önyükleme worker'ları, uygulamanın kurulu Omnitron bağdaştırıcısını (adapter) ve Titan örneğini kullanarak arka ucun bağımlılık ağacından bağımsız biçimde DI kimliğini korur. Uyumsuz veya eksik bir bağdaştırıcı açık bir hatayla reddedilir.

## Derleme ve mühürleme {#build-and-seal}

Derleme ve test işlemlerini ayrı bir checkout veya hazırlık (staging) dizininde yapın. Çalışan bir uygulamanın altında bağımlılıkları asla yeniden derlemeyin. Kaynak ağacı temiz olmalı ve arka uç geçerli bir `BUILD.json` içermelidir.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Dondurucu (freezer), kurulu çalışma zamanı bağımlılık kapanışını (dependency closure) ve mevcut Node çalıştırılabilir dosyasını örnek hesabına ait yeni bir dizin ağacına kopyalar, yapıt içindeki paket bağlantılarını yeniden yazar ve dosya karma değerlerini (hash) `RUNTIME.json` dosyasına kaydeder. Herhangi bir kurulum betiği, paket yükseltmesi veya ağ işlemi gerçekleştirmez. İsteğe bağlı `package=compiled-package-directory` argümanları açıkça derlenmiş çalışma alanı paketlerini seçer; sürümleri kurulu bağımlılık grafiğiyle eşleşmelidir. Geri alma (rollback) için mevcut mühürlü yapıtı saklayın. Paket Console'u içeriyorsa, tam çıktısının `webapp/dist/index.html` konumunda bulunması gerekir; eksik bir `webapp` dizini reddedilir. Başsız (headless) paketlerde bu dizin bulunmaz. Kurulu bir yapıtı değiştirmek yerine, ön yüzü mühürlemeden önce dahil edin.

Bu sürümü başlatırken yapıtın kendi Node çalıştırılabilir dosyasını ve CLI'ını kullanın:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Kalıcı kurulum ve soğuk başlatma {#permanent-installation-and-cold-start}

`backend upgrade`, arka ucu boşaltmadan önce hem aday hem de geri alma sürümünü örneğin kalıcı deposuna kurar. Her dizin, `$OMNITRON_HOME/runtime/releases/` altında tam SHA-256 değeriyle adreslenir. Kopyalama işlemi, çalışan bir sürümü asla taşımaz veya üzerine yazmaz. Kopyalanan Node çalıştırılabilir dosyası, arka uç ve bağımlılık kapanışı yayımlamadan ve çalıştırmadan önce yeniden doğrulanır; farklı içeriğe sahip mevcut bir dizin reddedilir.

Başlatma seçicisi (startup selector), tam SQLite dayanıklılığıyla mevcut daemon durum deposunu kullanarak `runtime/state.db` içinde işlemsel (transactional) olarak saklanır. Mevcut sürümü, önceki sürümü, seçici revizyonunu ve ayrı olarak sabitlenmiş bir başlatıcı (launcher) sürümünü kaydeder. Münhasır bir kurulum kirası (lease), eşzamanlı yükselticileri veya seçicileri engeller; sonlanmış bir kurulumcunun kirası kurtarılabilir. Soğuk başlatma, daemon başlatılana kadar bu kirayı paylaşarak sürüm seçimi ile PID dosyası arasındaki yarış durumunu (race condition) kapatır.

İlk başarılı yükseltmeden sonra kararlı giriş noktasını kullanın:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Farklı bir `OMNITRON_HOME` için başlatıcı (launcher), o örneğin `runtime/bin` dizininde yer alır ve örnek yolunu korur. Seçili sürümü takip eder ve o sürümün kendi Node'unu kullanır. Normal arka plan (detached) ve ön plan başlatma yolları da seçiciye uyar. Eksik, değiştirilmiş veya uyumsuz bir seçili yapıt hataya yol açar; asla örtük olarak bir kaynak checkout'una geri dönülmez.

Ön plan başlatması, daemon sürecini çalışır durumda tutarken başlatma tamamlandıktan sonra kurulum kirasını serbest bırakır. Seçili çalışma zamanına yönlendirme yapan bir başlatıcı, bu süreci bekler ve çıkış durumunu korur. Yerel CLI doğrulaması (qualification); RPC kapatma ve halihazırda çalışan bir daemon'a yönelik tekrarlanan çağrı dahil olmak üzere arka plan başlatmayı, kurulu ön plan başlatmayı ve başka bir çalışma zamanından yönlendirmeyi kapsar.

Arka uç ve yürütme sahibi (execution owner) durdurulmuşken bir kurulum hazırlamak için:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` yalnızca kopyalar ve doğrular. `select`; çalışan bir arka ucu veya sahibi, tamamlanmamış bir etkinleştirmeyi ve uyumsuz bir migration geçişini reddeder. Çalışan yerleşik bir kurulum için `upgrade` kullanın. Bir sürüm seçmek eski bir devir kontrol noktasını yeniden oynatmaz: normal bir soğuk başlatma mevcut proje kayıt defterini ve yapılandırmayı okur. Mevcut uygulamalara sahip canlı bir sahip, başlatma uzlaştırması yerine yine de doğrulanmış kurtarma gerektirir.

Etkinleştirme niyeti devre dışı bırakmadan önce kalıcı hale getirilir; seçici yalnızca genel hazırlık ve uygulama kimliği kontrollerinden sonra kalıcı olarak onaylanır (commit). Koordinatör çökerse veya yayımlama başarısız olursa, tamamlanmamış etkinleştirme soğuk başlatmayı engeller. `backend recover`, ikinci bir denetleyici başlatmadan halihazırda hazır olan bir halefi doğrulayıp onaylayabilir; aksi takdirde arka ucun mevcut olmadığını ve sahip envanterinin değişmediğini kanıtladıktan sonra doğrulanmış geri alma sürümünü geri yükler. Bu durum sırasında yönetimsel tanılama ve kurtarma işlemleri kararlı başlatıcı üzerinden erişilebilir kalır. Başarılı bir etkinleştirmeden sonra kanıtlanmış yönetim sürümü kurtarma önyükleyicisi (recovery bootstrap) haline gelir; başarısız bir aday onun yerini alamaz. Daha sonraki bir eski sürüm geri alması (legacy rollback) bu yetkin yönetim sürümünü korur.

`execution/active-backend.json` bir tanılama makbuzu olarak kalır. Kurulum veritabanı ise başlatma seçicisidir. Otomatik sürüm silme işlemi yoktur: seçili, geri alma ve başlatıcı sürümlerini ve bir sahip veya uygulama tarafından hâlâ kullanılan her yapıtı saklayın. Özellikle, kalıcı bir arka uç kurmak halihazırda çalışan bir sahibi özgün yapıtından başka bir yere taşımaz.

## Arka ucu değiştirme {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check`, istekleri boşaltmadan hem aday hem de geri alma yapıtlarını doğrular.
Korunan altyapı mevcut olduğunda (elde tutulan proje-checkout
ağ geçidi nesilleri dahil), değiştirme işlemi mevcut bir guardian'a devretmeden önce ve
devre dışı bırakmadan önce dondurulmuş kontrol noktasına karşı **hem** aday hem de geri alma
benimsemesini doğrular; kapsayıcı (container) ile eş (peer) retlerini
tiplendirilmiş sorun kodlarıyla (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`) ayırt eder. Etkinleştirme, devre dışı bırakmadan önce doğrulamayı tekrarlar. Değiştirilmiş veritabanı migration dosyaları varsayılan olarak reddedilir. Uyumlu bir ana şema genişletmesi, aşağıda açıklanan ayrı ve kesin planı gerektirir. Değiştirme işlemi ayrıca genel girişi (public ingress) açmadan önce mevcut migration günlüğünü Omnitron'un paylaşılan Kysera çalıştırıcısı üzerinden inceler. Bekleyen, değiştirilmiş veya onaylanmamış bilinmeyen migration'lar hazırlık durumunu reddeder; bu kontrol asla geçmiş oluşturmaz veya migration uygulamaz. Sağlama toplamı (checksum) olmayan eski kayıtlar, `omnitron migrate verify --daemon` tarafından açıkça doğrulanmamış olarak kalır. Bir migration'ı ayrı olarak uygulamak yapıt uyumluluk kontrolünü atlamaz.

Değiştirme işlemi şu aşama sınırlarından geçerek ilerler:

1. Etkin SSH oturumlarını, dosya aktarımlarını, boru hatlarını (pipeline) ve sürüm derlemelerini reddedin. Kabul edilmiş RPC çağrılarını, özellik işlemlerini, Netron görevlerini ve altyapı uzlaştırmasını yanıtları tamamlanana kadar boşaltın.
2. Aday ve geri alma yapıtlarını doğrulayın ve kurun; yerel kapsayıcı kimliğini ve belirtimlerini doğrulayın. Proje sahipliğini, yeniden deneme geri çekilmesini (retry backoff), izleme yapılandırmasını ve uygulama kimliklerini özel bir kontrol noktasına kaydedin.
3. Metrik yoklamasını ve uyarı değerlendirmesini duraklatın. İstenmiş tüm alt örneklerin toplanmasını tamamlayın ve kabul edilen yığını kalıcı olarak kaydedin. Halihazırda işlemdeki uyarı çalışmalarının tamamlanmasını bekleyin. Bu adımlar başarılı olduğunda, ilk mutasyonuna izin vermeden önce yeni denetleyici yetkisini (grant) kaydedin. Sahip, yazma ve onay işlemlerinde epoch değerini kontrol eder.
4. Yalnızca arka uç hizmetlerini devre dışı bırakın. Sahip, uygulamaları çalıştırmaya ve günlükleri yakalamaya devam eder.
5. Adayı başlatın ve mevcut altyapıyı devralın (adopt). Aday hazır olduğunda genel RPC'yi açın ve metrik yoklamasını sürdürün.
6. Genel hazırlık durumunu, sahip kimliğini, epoch değerini, uygulama PID'lerini, başlangıç zamanlarını ve yeniden başlatma sayılarını doğrulayın. Yalnızca bundan sonra devre dışı bırakmayı tamamlayın.

**Devir, devre dışı bırakmadan önce zaman aşımına uğrarsa.** Hizmet veren arka uç yoklamaya devam eder.
Tamamlanmamış bir etkinleştirme için `omnitron --json backend installation` komutunu,
sahip ve uygulama nesilleri için ise `omnitron --json status` komutunu kontrol edin.
`omnitron --json metrics` son kalıcı yazma işlemini, kuyruktaki örnekleri ve
bu süreçte düşürülen (dropped) sayıyı gösterir.

`0f4b697b` veya sonraki bir işlemden derlenen bir hizmet veren arka uç, 30 saniyelik son sınırda neyi beklediğini raporlar. Örneğin, `child metric sampling` bekleyen bir veri çekme işlemini, `metric storage flush` kalıcı yazma işlemini ve `writing the firing delivery receipt` ise bir uyarı gönderildikten sonraki veritabanı yazma işlemini belirtir. `pendingSamples` ve `writing` o andaki metrik kuyruğunu gösterir. Bir bildirim hâlâ iletilirken metrik kalıcılaştırması tamamlanabilir. Daha eski derlemeler tüm bu beklemeler için tek bir metrik zaman aşımı bildiriyordu.

Bir havuz, devirden sonra normal geri dönüştürme (recycling) politikası kapsamında bir worker'ı değiştirebilir. Önce aktarım sırasında yakalanan envanteri karşılaştırın. Daha sonraki bir PID değişikliği için, sahip günlüğündeki worker kimliğini geri dönüştürme nedeni (örneğin, `max_lifetime`) ve çıkış koduyla eşleştirin.

Başarısız bir aday durdurulur ve önceki yapıt yeni bir epoch altında başlatılır. Geri alma işlemi eski bir yetkiyi (grant) yeniden kullanmaz. Kimlik veya envanter korumasının kanıtlanamaması durumunda, hangi süreçlerin sonlandırılacağını veya yeniden başlatılacağını tahmin etmek yerine otomatik kurtarma durdurulur.

Kapsayıcı oluşturmadan önce başarısız olan bir hizmet, yerel Docker incelemesi kapsayıcının mevcut olmadığını doğruladığında başarısız durumunu aktarabilir. Kontrol noktası bu yokluğu istenen hizmetten ve hatasından ayrı olarak bağlar; aday bunu tekrar doğrular ve başarısızlığı korur. Erişilemeyen bir Docker daemon'ı yokluk kanıtı değildir. Daha önce gözlemlenmiş eksik bir kapsayıcı, değişmiş kapsayıcı kimliği/belirtimi veya bu kanıta sahip olmayan eski tip bir kontrol noktası aktarımı reddetmeye devam eder. Devir işlemi altyapıyı onarmaz veya başarısız bir hizmeti sağlıklı hale getirmez.

### Önceki bir bağlama makbuzunu doğrulama {#historical-mounts}

Bazı eski arka uçlar, bağlamaları (mount) Docker tarafından döndürülen sırada kaydetmiştir.
Devir sırasında aday, elde tutulan her kapsayıcıyı bir kez kontrol eder.
Kanonik karşılaştırma farklılık gösterirse, aday önceki tam
makbuzu özgün sırasındaki aynı gözlemlerle karşılaştırabilir.
Hizmetler arasında karşılaştırma biçimlerini karıştıramaz veya alternatif sıralamalar deneyemez.

Bir eşleşmeden sonra izleyici (monitor) kanonik karşılaştırmalar kullanır. Kurtarma için özgün
onayı saklar ve dönüşte kaynakları tekrar kontrol eder. Gerekli
kanıt eksikse devir durur. Değiştirilmiş bir ağ geçidi dosyası ayrı bir
[gözden geçirilmiş yapılandırma güncellemesi](./releases.md#prepare-gateway) gerektirir. Çalışan bir
kapsayıcı tek başına worker'larının hangi yapılandırmayı yüklediğini kanıtlayamaz.

## Backend çökmesi sonrası kurtarma {#recovery-after-a-backend-crash}

Mühürlü bir yerleşik backend, sahip soketinin yanında, `execution/recovery.db` içinde özel bir kurtarma günlüğü tutar. `synchronous=FULL` ayarıyla daemon SQLite deposunu yeniden kullanır. Sahiplik kayıtlarını değiştirmeden önce önceki sertifikayı kalıcı olarak geçersiz kılar; başarısız bir yazma işlemi mutasyonu reddeder. Son anlık görüntü tanılama amacıyla özel olarak erişilebilir kalır ancak hiçbir zaman güncel bir kurtarma sertifikası olarak kabul edilmez.

Sakin bir backend her beş saniyede bir, gelen trafiği (ingress) boşaltmadan, konteyner tedarik etmeden veya uygulamaları duraklatmadan sahibini, proje kayıt defterini ve altyapı kayıtlarını okur. Yalnızca tamamlanmamış bir yürütme mutasyonu veya yaşam döngüsü işlemi içermeyen kararlı bir nesli yayımlar. Etkin SSH oturumları, aktarımlar, işlem hatları (pipeline) ve derlemeler sertifikalandırmayı engeller. Değişmemiş anlık görüntüler yeniden yazılmaz. `execution.recovery`, nedeni ile birlikte `pending`, `ready` veya `unavailable` durumunu raporlar; bekleyen bir işlem bir uygulama sağlığı arızası değildir.

Çökmüş bir backend'i güncel sertifikasından geri yüklemek için kontrol noktası olmadan `omnitron backend recover` komutunu çalıştırın. Komut; canlı bir denetleyiciyi, tamamlanmamış bir etkinleştirmeyi, doğrulanmamış veya farklı seçilmiş bir yapıyı (artifact), dışarıdan değiştirilmiş bir proje kayıt defterini, değişmiş bir sahip/denetleyici yetkisini (grant) ya da kayıtlı uygulama envanterindeki herhangi bir farklılığı reddeder. Altyapı devralma işlemi, genel hazır olma durumundan önce gerçek konteyner belirtimlerini denetler. Kurtarma yeni ve çitlenmiş (fenced) bir yetki alır ve planlı bir güncellemeyle aynı doğrulanmış değiştirme yolunu kullanır; uygulama başlatma veya geçiş (migration) işlemlerini asla yeniden oynatmaz.

Bir mutasyon sırasında meydana gelen çökme, kurtarmayı sertifikasız bırakabilir. Sertifika sonrasında gerçekleşen bir uygulama yeniden başlatması da dahil olmak üzere değişmiş bir süreç envanteri, otomatik devralma yerine uzlaştırma gerektirir. İnceleme için raporlanan nedeni ve özel günlüğü kullanın; denetimin geçmesi için yaşayan bir sahibi durdurmayın. Kurtarma işleminin kendisi yetkisini hazırladıktan sonra kesintiye uğrarsa, çalışma zamanı kurulumu `omnitron backend recover /absolute/private/handoff-ID.json` için açık devir kontrol noktasını kaydeder.

Ek hedefli kurtarma ve yükseltme denetimleri:

- **Sertifikalı aday geri alma:** Bir aday backend, son envanter denetimi başarısız olmadan önce kendi kurtarma sertifikasını zaten yayımlamışsa, `omnitron backend recover <checkpoint> --certified-candidate --check` ve `--review <sha256>` ile geri almayı önizleyin ve uygulayın.
- **Soğuk mevcut durum kurtarma:** İncelenen bir yazıcı `unconfirmed` bekletmesi altında çıkış yaptıktan sonra `omnitron backend installation --recovery` (`userServiceBinding`) çıktısını inceleyin ve kurtarmayı önce `omnitron backend recover --current-state --check`, ardından `--review <digest>` ile gözden geçirin.
- **Guardian kontrol noktası ve önceden denetlenmiş yükseltme:** Mevcut bir kurtarma kontrol noktasından `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` ile bir guardian değiştirmesi hazırlayın veya `omnitron backend upgrade <dist> --from-check <file>` ile kayıtlı bir denetim dosyasına bağlı bir yükseltme yürütün.
- **İlerleme raporlama ve otomatik yerel eşitleme:** `omnitron --json runtime update` sırasında stderr üzerinde satır sonuyla ayrılmış ilerleme olaylarını akış olarak almak için `OMNITRON_UPDATE_PROGRESS=1` ayarlayın. Değişmemiş bir yerel geliştirme kapsamı için `pnpm exec xec update local-auto --status` ve `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (veya ana makine yükseltmeleri için `pnpm exec xec host-update`) komutlarını kullanın.
- **Studio ve Flows geri alma uyumluluğu:** Bir denetleyiciyi daha eski mühürlü bir sürüme geri almadan önce `shared/controller-journal-formats.json` (`studioProviders: 1`) dosyasını kontrol edin ve etkin Studio ekip turlarını, eşzamanlı bağdaştırıcı oturumlarını ve eş akış (peer flow) aktarımlarını boşaltın veya çitleyin; bir günlük biçiminden daha eski olan bir denetleyici, daha yeni oda veya akış aktarımı kayıtlarını güvenli bir şekilde yeniden açamaz.

Günlük tek başına bir işletim sistemi denetleyicisi (supervisor) kurmaz veya sahip/ana makine arızasından kurtarma garantisi vermez. Yönetilmeyen mod, backend'in öldüğünü doğruladıktan sonra kurtarmayı çağırmak için yine de bir operatöre veya harici bir denetleyiciye ihtiyaç duyar.

## Bağımsız işletim sistemi denetimi {#independent-os-supervision}

`executionHost.enabled` etkinken `omnitron service install --prepare`, süreçleri durdurmadan veya işletim sistemi servislerini yüklemeden `runtime/supervision-plan` altında incelenebilir bir plan yazar. Plan, özel çalışma zamanı yapılandırmasını ve her iki servis tanımını içerir. Çalışan bir arka uç için hazırlık aşaması, mevcut kurtarma sertifikasını gerektirir ve ortam değişkenlerini o süreçten alır. Bekleyen bir sertifika için 15 saniyeye kadar bekler; yayıncının ilerleyebilmesi için denemeler arasında kurulum kilidini (lease) serbest bırakır. Her deneme kabul kontrollerini tekrarlar; sertifika hem mevcut arka uç PID'siyle hem de seçili çalışma zamanıyla eşleşmelidir. Süresi dolan bir bekleme, somut reddi raporlar ve kısmi plan yayımlamaz. Bu bekleme hiçbir zaman süreçleri durdurmaz veya kurtarma doğrulamasını atlamaz. Kurulum, duraklama boyunca hazırlanmış ortamı korur; kurulumu yapan kabuğun değerleriyle değiştirmez. Yönetilmeyen aktif bir sahip (owner), işletim sistemi servis sahipliğini yerinde değiştiremez: `omnitron service install` öncesinde kontrollü bir ilk kapatmayı tamamlayın. Kurulum, çalışan bir arka ucu veya sahibi örtük olarak durdurmak yerine reddeder.

Varsayılan plan her iki rolü de seçili çalışma zamanına sabitler. Farklı bir kurulu sahip hazırlamak için `omnitron service install --prepare --owner-runtime <sha256>` kullanın. Standart yapıt doğrulayıcısı; mühürlenmiş baytlarını, yerel uyumluluğunu ve yürütme yeteneklerini seçili arka uca göre kontrol eder. Plan her iki karmayı (hash) da kaydeder ve her rolü kendi yürütülebilir dosyasından oluşturur; kurulum, aynı sahip ve seçili arka uç karmalarını ve servis kapsamını gerektirir. Bu, oluşturulan servis dosyalarını düzenlemeden açıkça nitelendirilmiş bir kurtarma kombinasyonuna olanak tanır. Uygulama veya veri şeması uyumluluğunu garanti etmez: kaynak izleme (source-watch) sınırlamaları dahil olmak üzere bunları ayrıca doğrulayın.

Örneği (instance) durdurduktan sonra, farklı bir kurulu sahibi veya yeni seçilen arka ucu incelemek için `omnitron service install --prepare` komutunu tekrarlayın. Hazırlık aşaması; kaydedilmiş planın yapısını, örneğini, yürütme dizinini, servis kapsamını ve yerel rol kimliklerini doğrular. Hazırlığı yapan kabukta karşılık gelen değişkenler bulunmasa bile, gizli anahtarlar (secrets) dahil olmak üzere kaydedilmiş özel ortamı birebir kopyalar. Geçersiz bir kayıt reddedilir; hazırlık aşaması bunu kabuk varsayılanlarıyla değiştirmez. Kurulumdan önce yeni planı inceleyin. Açık bir hazırlık adımı bu bağlamaları kaydedene kadar kurulum, değişmiş sahip veya arka uç seçimlerini reddetmeye devam eder.

Hazırlık ve kurulum, çalışma zamanı işlem kilidini paylaşır. Kurulum ayrıca launchd işlerinin kaldırılmış (unloaded) olmasını veya systemd birimlerinin kuyruğa alınmış işi olmayan etkin dışı durumda (inactive) bulunmasını gerektirir ve etkin dosyaları yazmadan önce süreç kanıtlarını yeniden kontrol eder. Bilinmeyen işletim sistemi sorgu sonuçları kurulumu reddeder. Planlı bir sahip bakım penceresi için öncelikle hazır bir kurtarma sertifikası, bekleyen işlemi olmayan hazır bir koruyucu (guardian) ve kesinleşmiş bir çalışma zamanı seçimi şart koşun; bir sertifika, devir (handoff) tamamlanmadan önce hazır hale gelebilir.

Bir sahip bakım penceresi için her uygulama yığınını (stack) `stack stop <project> <stack> --keep-infrastructure --dry-run` ile inceleyip durdurun, ardından inceleme özetiyle (review digest) aynı modu çalıştırın. Bu işlem; uygulama devam ettirmeyi kalıcı olarak devre dışı bırakıp izleyici/kurtarma başlangıçlarını engellerken (fencing) veritabanlarını, önbellekleri, diğer yığın kapsayıcılarını, sahipliği ve seçili sürümleri korur. Yerel sahip servislerini kapatmadan önce süreç çıkışını ve düğüm başına her makbuzu (receipt) onaylayın. Plan altyapının erişilebilir kalmasını gerektiriyorsa bunun yerine tam bir yığın durdurma işlemi uygulamayın. Korunan kapsayıcılar tek başına uygulama veya veri şeması kurtarma güvenliğini kanıtlamaz; tam sürümleri ve alan kurtarmasını ayrıca doğrulayın. Yeni sahip doğrulandıktan sonra, incelenen sürümleri açıkça başlatın ve sağlık durumlarını kontrol edin. Bir arka uç veya sahip yeniden başlatması, bakım durdurmasını sessizce geri almamalıdır.

Sahip, macOS'ta `dev.omnitron.owner` veya Linux'ta `omnitron-owner.service` içinde çalışır. Mevcut arka plan servisi (daemon service), tüm arka uç nesillerine sahip olan bir koruyucu (guardian) çalıştırır. CLI ile aynı değiştirme ve sertifikalı kurtarma işlevlerini kullanır. CLI yükseltmeleri ve kurtarma işlemleri özel Unix soketi üzerinden yönlendirilir; böylece kabuktan başlatılan bir halef, işletim sistemi denetiminden kaçamaz. Seçili arka ucun özel kontrol kimliği, denetleyici (supervisor) aramasından önce örnek ana dizinini (instance home) belirler; özel bir genel soket asla komutu çağıran kabuğun varsayılan örneğine yönlendirilmez. Kurtarma, örneği doğrulanmış kontrol noktasından (checkpoint) veya sertifikalı günlükten (journal) alır ve yürütme dizinini kontrol eder. Bir koruyucu, başka bir örneğin yükseltme veya kurtarma işlemini reddeder. Hiçbir genel HTTP uç noktası bu soketi dışarıya açmaz.

Periyodik bir koruyucu sağlık denetimi, bir operatör işlemini temsil etmez. Bu salt okunur denetim tamamlanırken bir komut, en fazla on saniyeliğine kabul rezervasyonu yapabilir. İkinci bir komut, aktif kurtarma veya kapatma reddedilir. Kabul mekanizması işe başlamadan önce yalıtım kontrollerini tekrarlar. Zaman aşımına uğrayan bir komut daha sonra asla yürütülmez ve `operationPending` rezerve edilen komutu da içerir. Düzeltme koruyucunun içinde yer alır: yalnızca arka ucu değiştirmek, daha eski bir koruyucunun kabul davranışını güncelleyemez.

Yönetilen sahibi kabul etmeden önce arka uç; yerel launchd/systemd ana PID'lerini, koruyucu üst sürecini ve Linux'ta ayrı sahip/arka uç cgroup'larını doğrular. Tek başına yapılandırma veya ortam bayrakları yalıtımı sağlayamaz. Servis giriş noktaları, çalışma zamanını içe aktarmadan önce sabitlenmiş yapıtlarını doğrular. Arka uç adayları koruyucunun süreç grubunda kalır; sahip ve uygulama süreçleri kendi ayrı servislerinde kalır.

Bir arka uç sonlanırsa, koruyucu onu yalnızca sertifikalı bir kontrol noktasından veya kaydedilmiş kesintiye uğramış bir etkinleştirmeden geri yükler. Koruyucu sonlanırsa işletim sistemi onu yeniden başlatır ve aynı sahiplik kontrolleri uygulanır. Kurtarma denemeleri sınırlı geri çekilme (bounded backoff) kullanır ve durum kanıtlanamadığında nedenini korur. `omnitron service status`, arka uç kullanılamaz durumdayken bile koruyucu tanılamalarını okur; özel `execution/supervisor.log`, `supervisor-state.json` ve `backend-startup.log` dosyaları temel kanıtları sağlar. Yaşayan ve doğrulanmamış bir arka uç asla otomatik olarak çoğaltılmaz veya sonlandırılmaz.

Sahip servisi, aynı ana makine önyüklemesinde (host boot) bir çökmeden sonra kasıtlı olarak yeniden başlatılmaz. Bazı klasik uygulamalar ayrı süreç grupları kullanır; bu nedenle yeni bir sahip, selefinin tüm süreçlerinin ortadan kalktığını varsayamaz. Kalıcı bir makbuz; temiz kapatmayı, yeni bir ana makine önyüklemesini ve belirsiz sahipliği birbirinden ayırır. Sahip kurtarmasından önce hayatta kalan süreçleri uzlaştırın; yalnızca makbuzu değiştirmek uzlaştırma değildir. Normal `omnitron down` hem servisleri hem de uygulamaları durdurur ve `omnitron up` bunları yeniden başlatır. Yalnızca arka uca yönelik işletim sistemi yeniden başlatmaları, sertifikalı bir kontrol noktası mevcut olduğunda uygulamaları korur.

Sistem kapsamı (system scope) için, root olmayan örnek sahibi olarak `omnitron service install --scope system --prepare` ile hazırlık yapın; ardından bir yöneticinin incelenen birim dosyalarını bildirilen yollarına kurmasını sağlayın. Sistem birimleri o hesabı açıkça adlandırır. Uygulama çalışma zamanını root olarak hazırlamayın veya gizli anahtarları birim ortam yönergelerine kopyalamayın. Özel denetim kaydı gerekli çalışma zamanı ortam değerlerini korur; birim tanımları yalnızca örnek yolunu taşır.

### Mevcut bir Linux düğümünü geçirme {#migrating-an-existing-linux-node}

Bitişik (coupled) bir arka plan servisi, uygulama süreçlerinin sahibidir. Bağımsız sistem servislerine ilk geçişi, kontrollü bir uygulama yeniden başlatması gerektirir. Sonraki **arka uç** değiştirmeleri sahibi, uygulama PID'lerini ve çalışma zamanı bağımlılık bağlamalarını korur. Sahibin kendisini değiştirmek ise yine de bir bakım penceresi gerektirir.

O düğümün Node yürütülebilir dosyasını ve kurulu bağımlılıklarını kullanarak mühürlenmiş bir kopya hazırlayın. Herhangi bir şeyi durdurmadan önce uygulama önyükleme okuyucularını, operasyonel sağlığını, özel soket izinlerini, yerel denetleyici kimliğini ve kaydedilmiş ortamını doğrulayın. Eski yapılandırmayı, birim tanımlarını, proje kayıtlarını ve çevrimiçi SQLite yedeklerini saklayın; çalışan kurulumun yanında yeni sahip/arka uç birimlerini ve somut bir geri alma (rollback) prosedürünü hazırlayın.

Sahip değiştirmesi, her iki yönde de soğuk uygulama kurtarma kontrolleri gerektirir. Aday ve geri alma sürümü için gerçek proje kayıtlarına, yapılandırma girdilerine ve seçili arşivlere karşı standart sürüm kabulünü çalıştırın. Çalışan bir uygulamanın elinde tuttuğu başlatma tanıtıcısı (launch handle), bu girdiler değiştikten sonra yeni bir sahibin o sürümü yükleyebileceğini kanıtlamaz. Tek başına başarılı arka uç devir kontrolleri bu kurtarmayı nitelendirmez. Bakım penceresinden önce bildirim sapmasını (declaration drift) çözün; kurtarma sırasında özet (digest) doğrulamasını atlamayın.

Önyükleme alt süreçleri ve havuzlar, uygulamanın bildirilen `cwd` değerini kullanır ve bu yoksa proje dizinine geri döner. Kalıcı dosyalar oraya veya açıkça yapılandırılmış bir veri dizinine aittir; asla mühürlenmiş sahip çalışma zamanına değil. Bu sınırı gerçek alt süreçlerle doğrulayın; değişmemiş bir paket karması, kurulu bir çalışma zamanı ağacına yapılan beklenmedik yazmaları mazur göstermez.

Mevcut örnek hesabını, ana dizinini ve uygulama bağımlılık bağlamalarını koruyun. Root sahipliğindeki eski bir kurulumu başka bir hesaba taşımak ayrı bir geçiştir: uygulama dosyalarını, kimlik bilgilerini ve kapsayıcı erişimini etkileyebilir. Otomatik `service install --prepare` akışı, yeni sistem kurulumları için root olmayan bir hesap gerektirmeye devam eder. Root sahipliğindeki mevcut bir örneğin yönetici onaylı geçişi, o kimliği ve özel kontrol yollarını açıkça korumalıdır; ikinci bir arka plan servisine veya paylaşılan soketlere yetki vermez.

Onaylanan bakım penceresi sırasında dosya izlemeyi devre dışı bırakın, uygulamaları zarifçe durdurun, süreçlerinin sonlandığını doğrulayın ve ardından eski arka plan servisini devre dışı bırakın. Yerleşik yürütmeyi (resident execution) etkinleştirin, mühürlenmiş çalışma zamanını seçin ve bağımsız olarak denetlenen iki servisi kurun. Arka uçtan önce sahibi başlatın. Başka bir düğüme geçmeden önce orijinal uygulama envanterini, operasyonel sağlığı, hazır kurtarma sertifikasını, ayrı yerel cgroup'ları ve kalıcı günlük teslimatını doğrulayın.

Süreç başlatma ile alan hazırlığını (domain readiness) ayrı ayrı planlayın. Bir akış işleyicisi, eksiksiz bir gözlem penceresini yeniden oluştururken çevrimiçi olabilir; sağlıklı bir bağlantı veya çalışan bir PID, çıktılarının kullanılabilir olduğunun kanıtı değildir. Kabul bütçesini iş yükünün gerçek veri gereksinimlerinden, başlatma gecikmesinden ve örnekleme sıklığından (sampling cadence) belirleyin. Örneğin, beş dakikalık bir girdi penceresi sınırda bir tam dakika daha gerektirebilir. Genel bir dört dakikalık sağlık zaman aşımı, gereksiz bir geri almaya zorlar ve o girdide ikinci bir boşluk yaratır.

En son bekleyen kontrolü, nedenini ve geçen bekleme süresini kaydedin. Daha sonraki başarılı bir bağlantı, tanılamada önceki bir soket hatasının yerini alır; gerçek engel alan sağlığı olduğunda o bayat hatayı raporlamayın. Orijinal sağlık sonucunu koruyun ve geçene kadar bağımlı çıktıları bekletin. Asla bütünlük uydurmayın, kaçırılmış bir tahmini yeniden oynatmayın veya bir veri penceresi uyarısını temizlemek için sağlıklı bir toplayıcıyı tekrar tekrar yeniden başlatmayın. Aynı hazırlık gereksinimlerini geri alma doğrulamasına da dahil edin. Çalışma zamanı geri yüklemesi başarılı olmuş ancak veri hazırlığı henüz bekleniyorsa, bu durumları ayrı ayrı raporlayın ve bakım kaydını kapatmadan önce kurtarmayı doğrulayın.

Geri alma işlemi servis sahipliğini, yapılandırmayı ve korunan çalışma zamanını geri yükler. Öncelikle yeni sahibin ve uygulama süreçlerinin durduğunu kanıtlamalıdır. Yeni yazılan günlükleri, çoğaltma onaylarını ve uygulama verilerini koruyun: geçiş öncesi bir SQLite anlık görüntüsünü bunların üzerine geri yüklemeyin. Tanılama için başarısız geçişin çalışma zamanını ve yürütme günlüklerini saklayın.

Uzak uygulama dağıtımı; seçili çalışma zamanı, yerel koruyucu üst süreci ve ayrı sahip/arka uç cgroup'ları aracılığıyla yerleşmiş, mühürlenmiş ve yönetilen bir arka ucu tanır. Bayat bir seçim veya eşleşmeyen bir süreç reddedilir. Bitişik `fleet upgrade` iş akışı, herhangi bir uygulamayı durdurmadan veya yeniden bağlamadan önce bağımsız olarak denetlenen bir düğümü reddeder. Kayıtlı uzak yönetilen arka uçlar için `fleet rollout` ve yerel denetleyici için `backend upgrade <sealed-runtime>/packages/0/dist` kullanın. Uygulamalar tarafından hâlâ başvurulan çerçeve (framework) paketlerini koruyun.

## Mevcut migrasyonlarda sağlama toplamı meta verisi {#checksum-metadata-on-existing-migrations}

Mevcut bir prosedürel migrasyona bildirilmiş bir sağlama toplamı eklemek, şema işlemini değiştirmez. Soğuk seçim ve arka uç değiştirme tarafından kullanılan ortak uyumluluk denetimi; yalnızca tüm migrasyon dosyaları ve klasörleri değişmemişse ve bu sabit değerli sağlama toplamı özellikleri kaldırıldıktan sonra kayıt defterinin (registry) yürütülebilir sözdizimi birebir aynıysa bu değişikliği kabul eder. Adlar, sıra, içe aktarılan `up`/`down` bağlamaları ve SQL migrasyon referansları değişmeden kalmalıdır. Dinamik girdiler, değiştirilmiş gövdeler, kancalar (hooks), fazladan ifadeler ve önceden bildirilmiş bir sağlama toplamının değiştirilmesi reddedilir. İnceleme, kayıt defterlerini içe aktarmadan veya migrasyon kodunu çalıştırmadan ayrıştırır.

Daha eski bir guardian, kayıt defterinin tamamını bayt bayt karşılaştırmaya devam eder. Aday CLI, herhangi bir boşaltma (drain) işleminden önce bu sınırlamayı açıklar. Seçili arka ucu, yürütme sahibini ve uygulama süreçlerini koruyarak `migrationChecksumMetadata: 1` özelliğine sahip bir guardian kurmak için [mevcut guardian geçişini](#updating-the-guardian) kullanın. Ardından `backend upgrade --check` komutunu ve gözden geçirilen arka uç geçişini tekrarlayın. Bu işlem yürütme sahibi değişikliği gerektirmez; diğer yürütme sahibi yetenek değişiklikleri ayrı bir bakım işlemi olarak kalır.

Bu uyumluluk denetimi tarafından hiçbir migrasyon geçmişi satırı yeniden yazılmaz veya devralınmaz. Geçmişteki null sağlama toplamları, özgün yürütme zamanları da dahil olmak üzere bilinmiyor olarak kalır. Daha eski bir kayıt defterine geri dönmek (rollback) sağlama toplamı bildirimlerini kaldırabilir, ancak veritabanına kaydedilmiş sağlama toplamlarını hiçbir zaman silmez. Söz konusu eski çalışma zamanı bu bildirimleri doğrulayamayabilir; bu durum yeni bir bütünlük kanıtı olarak raporlanmamalıdır. Değiştirilen SQL/şema ise hâlâ aşağıdaki ayrı şema planını gerektirir.

## Uyumlu şema genişletme {#compatible-schema-expansion}

Şema değişiklikleri ve arka uç değiştirme ayrı işlemlerdir. `omnitron backend schema prepare`, çalışan ana (master) düğümün veritabanını okur ve özel bir plan kaydeder; `omnitron backend schema apply` ise bu planı normal Omnitron migrasyonlarıyla aynı Kysera danışma kilidi (advisory lock) altında uygular veya devam ettirir.

Etkin başlatıcı (launcher) bu komutlardan önceki bir sürüme aitse doğrulanmış adayı doğrudan çağırın: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Yalnızca bir yapıyı (artifact) kurmak onu seçmez veya çalışan başlatıcıyı güncellemez. Başarılı bir arka uç etkinleştirmesinin ardından kararlı başlatıcı seçilen sürümü kullanır.

Hazırlık işleminden önce, mevcut migrasyon kayıt defterini korurken şema genişletme protokolü 1'i destekleyen bir uyumluluk köprüsünü etkinleştirin. Bağımsız servisler için guardian'ı şema planlarını anlayan bir sürüme güncelleyin. Her iki adım da yürütme sahibini ve uygulama süreçlerini korur. Uyumluluk protokolüne sahip olmayan eski bir arka uç reddedilir.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Hazırlık işlemi, mühürlü adayı arka uç olarak seçmeden veya çalıştırmadan kurar. Omnitron 0.4.13 itibarıyla arka uç devriyle aynı güncel sahiplik incelemesini kullanır: veritabanı incelenirken bilinen, yerel olarak sahip olunan bir yedekleme devam edebilir. Bu inceleme yedeklemeyi iptal etmez ve kurtarmayı da belgelemez. Şemanın uygulanması hâlâ güncel bir boşta (idle) kurtarma sertifikası gerektirir; hazırlık tek başına hiçbir DDL işlemine yetki vermez. Plan; her iki tam çalışma zamanı karmasını (hash), örneği (instance), gerçek PostgreSQL veritabanı ve şema kimliğini, değişmemiş migrasyon gövdelerini, sıralı kayıt defterini, birebir yeni sağlama toplamlarını, mevcut geçmişi ve korunan yürütme sahibini tanımlar. Veritabanı parolası içermez. Yalnızca adayın gözden geçirilmiş politikasında geriye dönük uyumlu genişletmeler olarak açıkça bildirilen migrasyonlar uygun kabul edilir. Yeni bir dosya adı tek başına yeterli değildir. Yayımlanan 0.4.13 politikası; çoğaltma alındı sonuçlarını, metrik geçmişini, küme kiralamalarını (cluster leases) ve null değer alabilen ardışık düzen (pipeline) kabul kayıtlarını kapsar. Her aday desteklediği genişletmeleri `schema-expansion-policy.ts` içinde bildirir. Çalışma zamanı geri alma (rollback) işlemi eklenen sütunları ve verilerini korur. Gözden geçirilmiş istekleri veya kurtarma geçmişini silmek için yıkıcı bir down migrasyonu çalıştırmamalıdır. Korunan geri alma çalışma zamanını genişletilmiş şemaya ve herkese açık DTO projeksiyonuna göre doğrulayın.

Uygulama adımı canlı örneği ve seçimi yeniden doğrular. DDL çalıştırmadan **önce** birebir uyumluluk alındısını kalıcı olarak yayımlar, ardından Kysera'nın kilitli bağlantısı üzerinden geçmişi tekrar denetler. Veritabanı kilidi alma süresi kilit başına beş saniye, tekil ifadeler ise altmış saniye ile sınırlandırılmıştır; engellenmiş bir veritabanı sınırsız bir şema beklemesi yerine hata üretir. Koordinatör kesintisi onaylanmış bir planı yarım bırakabilir: aynı `apply` komutunu yeniden çalıştırın. İşlenmiş (committed) eklemeler kaydedilmiş sağlama toplamlarıyla tanınır ve yeniden oynatılmaz. İlgisiz geçmiş değişiklikleri, kayma (drift), eksik tanımlar veya farklı bir veritabanı işlemi durdurur.

Daemon günlüğü (journal) artık yeni içerik sağlama toplamlarını Kysera'nın null değer alabilen sağlama toplamı sütunu aracılığıyla depolar. Mevcut adlar, zaman damgaları ve bilinmeyen eski sağlama toplamları değişmeden kalır; bu işlem eski kaynağı geriye dönük olarak doğrulamaz. Salt okunur inceleme hiçbir zaman sütun oluşturmaz. Migrasyon kurulumu sırasında Kysera, mevcut kilidini elinde tutarken bu sütunu ekler. Dağıtılmış günlük ve kilit kimliği korunur.

Bir uyumluluk çalışma zamanı, gelecekteki migrasyon geçmişini yalnızca özel bir alındı kendi değişmez yapısıyla (artifact), özgün migrasyon gövdeleriyle, veritabanı kimliğiyle ve gözlemlenen her gelecek sağlama toplamıyla eşleştiğinde kabul eder. Bu, bir migrasyon işlendikten (commit) sonra koordinatörün planı tamamlandı olarak işaretlemeden önce sonlanması durumundaki soğuk yeniden başlatmayı da destekler. Bilinmeyen veya sağlama toplamı olmayan gelecek satırları reddedilir. Bir uyumluluk çalışma zamanı, sahibi olmadığı migrasyonları geri alamaz.

`d52ccdde` içeren derlemelerde **Linux storage degraded** uyarısı, ana düğümde (master) `018_host_storage_alert` PostgreSQL migrasyonunu ve SQLite düğümlerinde `002_host_storage_alert` migrasyonunu ekler. Genişletmeden önce, yerel olarak üretilen uyarıları kimliği doğrulanmış bir düğümden alınan olaylardan ayırt edebilen uyumlu bir arka uç çalıştırın. Omnitron korunan yazıcıyı (writer) ve birebir migrasyon gövdesini doğrular. Kaynağı belirlenemeyen önceki bir olay geçmişte doğrulanmamış olarak kalır. Ana düğüm, yerel alındısında yeni şemayı her iki mühürlü çalışma zamanına bağlar. Bir SQLite düğümü migrasyonunu başlangıçta uygular ve yerel geçmişi bozulmadan o uyumlu arka uca geri dönebilir.
[Ana bilgisayar depolama tanılaması](./diagnostics.md#host-storage-health)

Korunan köprüye dönmek için `backend upgrade <bridge-dist> --schema-plan <same-plan>` komutunu kullanın. Şema genişletilmiş olarak kalır. Hem yükseltme hem de geri alma işlemleri uygulanan planı ve veritabanını yeniden doğrular; `--schema-plan` genel bir uyumluluk geçersiz kılma seçeneği değildir. Geri alma gereksinimi devam ettiği sürece planı, alındıyı, alındı dizinini ve her iki mühürlü sürümü saklayın.

Omnitron 0.4.13 itibarıyla, durdurulmuş bir yönetilen örnek (managed instance) aynı uygulanan kanıtı kullanarak kurulu bir çalışma zamanını seçebilir:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Veritabanı, özel yönetilen ortam üzerinden incelenir. Özgün geri alma ikilisi (binary) sabitlenmiş olarak kalır; düzeltilmiş bir aday, hedefin eksiksiz ana ve düğüm migrasyon ağacını korumalıdır. Yayımlanmış onay, veritabanı kimliği, kayıt defteri sırası, sağlama toplamları ve geçmiş yeniden doğrulanır. İnceleme, salt okunur PostgreSQL oturumları kullanır. Hiçbir DDL işlemi veya yeni onay varsayılmaz. Normal durdurulmuş servis gereksinimi ve altyapı incelemesi geçerliliğini korur. Gözden geçirilmiş bilinmeyen bir yedekleme gibi diğer kalıcı biçimler, SQL şeması uyumlu olsa bile daha eski bir arka ucu bağımsız olarak yasaklayabilir.

Uygulama düzeyinde bir geri alma işleminden sonra eklemeli şema zaten işlenmiş (committed) olabilir.
**Birebir aynı migrasyon tanımlarına** sahip düzeltilmiş bir aday için, saklanan ve
uygulanmış plandan yeni bir bağlama hazırlayın:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Hazırlık işlemi özgün mühürlü çalışma zamanlarını, veritabanı kimliğini, kayıt defteri
sırasını, migrasyon gövdelerini, sağlama toplamlarını ve eksiksiz yürütme geçmişini
doğrular. Özgün temel çizgiyi (baseline) korur; eski bilinmeyen sağlama toplamları
bilinmiyor olarak kalır. Yeni bağlamanın uygulanması aynı migrasyon kilidini alır ve
gözden geçirilen genişletme zaten tamamlanmışsa hiçbir DDL işlemi gerçekleştirmez.
Tamamlanmamış bir planın önce devam ettirilmesi gerekir; yeni bir migrasyon,
değiştirilmiş bir geçmiş veya yabancı bir geri alma çalışma zamanı reddedilir. Özgün
plan ve alındı, denetim ve geri alma için erişilebilir kalır.

Bu iş akışı şu anda ana düğüm (master) PostgreSQL genişletmelerini kapsar. Yerel düğüm SQLite geçişleri, yıkıcı şema değişiklikleri, sıra değişiklikleri ve dağıtılmış migrasyon gövdelerindeki düzenlemeler ayrı bir dağıtım gerektirir. Hiçbir herkese açık Console uç noktası şema planlarını veya yerel yapıları (artifacts) çalıştıramaz.

## Guardian'ı güncelleme {#updating-the-guardian}

`omnitron backend guardian`, guardian'ı backend seçiminden ve execution owner'dan bağımsız olarak yönetir. Desteklenen kullanıcı servisleri ve uygun root sahipliğindeki Linux sistem servisleri için `omnitron backend guardian prepare` bir plan kaydeder, `omnitron backend guardian apply` ise bu planı uygular veya kaldığı yerden devam ettirir:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

`guardian prepare` komutuna `packages/0/dist` alt dizinini değil, mühürlenmiş çalışma zamanı (sealed runtime) kök dizinini verin. Derlenmiş olan o dizin `backend upgrade` için bir girdidir; guardian yükleyicisi kendi dosyalarını çalışma zamanı manifest'inden çözümler. İncelenmiş geri alma (reviewed rollback), bu sürümler farklı olduğunda her rolün kaydedilmiş yapıtını (artifact) kullanır.

`--check` seçeneğini sağlayan bir yönetim çalışma zamanı kullanın. Bu seçenek, hazırlanmış planı okur ve geçişi başlatmadan seçili backend'i, owner'ı, envanteri, bekleyen işlemleri, yerel unit'i ve Linux durdurma sınırını yeniden kontrol eder. Onay öncesinde `phase: prepared` ve `checked: true` değerlerini gözden geçirin. Tamamlanmış bir plan, `checked: false` ile önceki makbuzunu döndürür; bu güncel bir hazırlık kontrolü değildir. Apply aşaması kontrolleri kurulum kiralaması (installation lease) altında yeniden gerçekleştirir.

Güncel kanıtları inceledikten sonra aynı planı ayrı olarak uygulayın.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Yüklü başlatıcı (launcher) bu komutlardan daha eskiyse, adayın `node` çalıştırılabilir dosyasını ve `packages/0/dist/cli/omnitron.js` dosyasını doğrudan çağırın. Hazırlık aşaması mühürlenmiş yönetim çalışma zamanını doğrular ve kurar, yüklü unit dosyasını ve mevcut owner/uygulama kimliklerini kaydeder ve özel bir plan saklar. Servisleri durdurmaz. Kayıt, kurtarma için özgün gözetim (supervision) yapılandırmasını ve unit'i içerir; içeriğini yayımlamayın.

Hizmet veren backend, genel soket yolunu kimliği doğrulanmış özel kontrol servisi üzerinden sağlar. Bu yapılandırmanın okunması bir kurtarma sertifikası gerektirmez. `backupHandoffProtocol: 1` ile plan, geçişin iptal edebileceği yerel sahiplikteki kesin yedekleme girişimlerini de kaydeder. Hazırlık ve `--check` yalnızca bu işlemleri inceler. Geri yüklemeler (restore), bilinmeyen sonuçlar ve yerel sahipliği doğrulanmamış işlemler engelleyici (blocker) olarak kalır.

Apply aşaması, incelenmiş referansları olağan backend devrine (handoff) iletir. Geçiş, hazırlamadan önce ve eski guardian'ı emekliye ayırmadan önce dondurulmuş kontrol noktasına (checkpoint) karşı seçili backend yapıtını ve devralma sözleşmesini (adoption contract) yeniden doğrular. Zaten tamamlanmış bir girişim yeniden oynatılmadan (replay) gözlemlenir; yeni veya değişmiş bir etkin girişim yeni bir plan gerektirir. Onaylı yedeklemeler boşaltıldıktan (drain) sonra backend sıkı kontrol noktasını alır ve bir etkinleştirme niyeti (activation intent) kaydeder. Omnitron ancak bundan sonra guardian'ın yerel işletim sistemi işini (OS job) durdurur, unit'ini ve özel yapılandırmasını değiştirir ve yeni guardian'ı başlatır. Mevcut backend sürümü yeni bir denetleyici dönemiyle (controller epoch) geri yüklenir. Owner ve uygulama süreçleri kendi ayrı işlerinde kalır. Backend kontrolü geri yüklenirken CLI ve Console istekleri duraklatılır.

Hazırlık yanıtı kaybolursa, plan; plan kimliğini, çalışma zamanı özetini (hash), PID'yi, seçim revizyonunu, denetleyici iznini (controller grant) ve yapılandırma özetlerini (digest) sabitleyen kalıcı bir SHA-256 `prepareBinding` ile `preparing` durumunda kalır (iptal edildiğinde temizlenir). Aynı plana devam edilirken özgün denetleyici bileti (controller ticket) ve eşleşen bağlama (binding) gözlemlenmelidir; onaylanmamış bir hazırlığı asla tekrarlamaz veya eksik bir yanıttan başarı çıkarımı yapmaz.

Bir plan inceleme beklerken bir havuz (pool) bir çalışanı (worker) geri dönüştürebilir. Salt okunur kontrol, emekliye ayırma öncesinde değişmiş bir envanteri reddederse yeni bir plan hazırlayın ve yeni PID ile envanter kanıtlarını inceleyin. Eski makbuzu saklayın. Geçiş başladıktan sonra meydana gelen bir değişiklik, özgün aşamanın ve kontrol noktasının incelenmesini gerektirir.

Plan kaldığı yerden devam ettirilebilir: bir koordinatör kesintisinden sonra aynı `apply` komutunu çalıştırın. Değişmiş unit'leri, farklı bir owner'ı, değişmiş uygulama envanterini veya çakışan bir etkinleştirmeyi reddeder. Tamamlanmış bir plan, başka bir süreç başlatmadan özgün makbuzunu döndürür; güncel durum için `omnitron backend status` komutunu kullanın. Önceki bir guardian'a dönmek için, saklanan mühürlenmiş çalışma zamanı için yeni bir plan hazırlayın. Veritabanı geçişi (migration) yapılmaz ve backend adayı uyumluluk kontrolleri geçerliliğini korur.

Guardian değişimi, kullanıcı launchd/systemd servislerini ve yüklü, bağımsız olarak durdurulabilen bir unit'e sahip root sahipliğindeki Linux sistem servislerini destekler. Sistem kapsamı için hazırlık aşaması yüklü unit'i, çalıştırılabilir dosyasını, durdurma yayılımını (stop propagation), kancaları (hook) ve drop-in dosyalarını kontrol eder. Apply aşaması bu özellikleri yeniden kontrol eder ve unit'in hesabını, ortamını ve çalışma dizinini korur. Çitli filo devrinden (fenced fleet handoff) önceki kurulumlar için ayrı bir guardian planı hazırlayıp inceleyin. Execution owner'ın çalışma zamanını güncellemek hâlâ bir uygulama bakım penceresi gerektirir.

Linux'ta, tüm guardian cgroup'u yalnızca kayıtlı guardian ve backend'i içermeli, içinde dolu alt gruplar (descendant) bulunmamalıdır. Bir ret durumunda göreli grup ve beklenen/gözlemlenen PID'ler, donmuş veya belirsiz grup durumundan ayrı olarak raporlanır. Bir sağlık denetimi, kök grupta kısa süreliğine başka bir süreç başlatabilir. Hazırlık sırasında Omnitron, her iki özgün süreç de mevcut olduğunda tam denetimler arasında 1,5 saniyeye kadar bekleyebilir. Aynı süreç ömürlerini (lifetime) doğrular ve planı yalnızca fazladan süreç ayrıldıktan sonra kabul eder. Ret devam ederse bildirilen PID'leri inceleyin. Eksik bir süreç, dolu bir alt grup veya belirsiz bir grup durumu denetimin başarısız olmasına yol açar. İnceleme ve apply aşamaları, unit durdurulmadan önceki kontrol de dahil olmak üzere mevcut kapsamı anında kontrol eder.

Çekirdek `cgroup.procs` dosyasını sırasız bir süreç kümesi olarak tanımlar ve okuma sırasında bir PID'yi tekrarlayabilir. Okuyucu, ek veya eksik süreçleri sıkı biçimde reddetmeyi sürdürürken sıralamayı ve yinelenen girdileri normalleştirir. Süreç ömürleri, çalıştırılabilir dosya kimlikleri ve cgroup üyeliği bağımsız olarak iki kez kontrol edilir; normalleştirme bu kontrollerden feragat etmez. Bkz. [Linux cgroup v2 arayüzü](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Kurtarma kontrol noktası izleyicisi (recovery checkpoint monitor), meşgul bir anlık görüntüyü (snapshot) 250 ms sonra bir kez yeniden dener. Bu, paylaşılan beş saniyelik bir periyodun aynı fazında kısa bir metrik boşaltımını tekrar tekrar örneklemekten kaçınır. Meşgul bir owner asla sertifikalandırılmaz: denetleyici nesli (controller generation), devam eden (in-flight) işlemler ve sahiplik revizyonu hâlâ uyuşmalıdır. Sürekli meşgul durum `pending` olarak kalır ve izleyiciyi durdurmak zamanlanmış yeniden denemeyi iptal eder.

## Owner kapatma sınırları {#owner-shutdown-boundaries}

Bir owner güncellemesi, backend devrinden ayrı bir bakım işlemidir. Yerel servisi kaldırmadan (unload) veya değiştirmeden önce uygulamaları özel owner kontrol servisi üzerinden boşaltın (drain), PID'lerinin çıkış yaptığını doğrulayın, düzgün (graceful) owner kapatma isteği gönderin ve kalıcı temiz makbuzunu bekleyin. Zaman aşımı başarısız bir geçiş anlamına gelir; ikinci bir owner başlatmayın veya bir sonraki ana bilgisayara (host) geçmeyin.

Yeni systemd owner unit'leri, cgroup'larını ve `Restart=no` ayarını korurken `SendSIGKILL=no` kullanır. Bir durdurma zaman aşımı, çözümlenmemiş süreçleri açık kurtarma (explicit recovery) için bırakır; zorla sonlandırmaya (forced kill) yetki vermez. Mevcut yüklü unit'ler, incelenmiş bir unit güncellemesine kadar eski ayarlarını korur. launchd sonlu işletim sistemi zaman aşımını korur: sonsuz bir sistem kapatma zaman aşımı ayarlamak yerine, işini kaldırmadan önce özel düzgün kapatma işlemini tamamlayın.

Owner kapatma aşamalarını günlüğe kaydeder (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Uygulama durdurma hataları son süreç yöneticisi sonlandırma girişimini atlamaz. Başarısız olan herhangi bir uygulama durdurma, yönetici boşaltma, sonlandırma veya kalıcılık (persistence) adımı temiz bir makbuz oluşmasını engeller; tekrarlanan kapatma çağrıları bu başarısız sonucu korur. Yerel PID ömürleri ve boş süreç grupları yine de bağımsız olarak doğrulanmalıdır. Genel uygulama `stopAll` çağrısı yöneticiyi kullanılabilir durumda bırakır; yalnızca owner/yaşam döngüsü (lifecycle) onun nihai kapatmasını gerçekleştirir. Temiz olmayan (unclean) bir makbuzu ve yerel günlüğü (journal) koruyun. Kurtarma, kayıtlı owner ömrü, durdurulmuş uygulama envanteri ve boş işletim sistemi süreç grupları hakkında kanıt gerektirir; yalnızca bir makbuzu değiştirmek asla kanıt değildir. Açık bir mutabakat (reconciliation) kaydederken bu kanıtı ve özgün makbuzu saklayın.

Açık çökme mutabakatı (explicit crash reconciliation), macOS'ta launchd ve Linux'ta systemd sistem servislerini destekler. CLI, ayrı olarak onaylanmış bir boşaltma öncesinde yerel gözlemi mühürler, ardından tek kullanımlık bir onay (acknowledgment) düzenlemeden önce bunu yeniden doğrular. Hazırlık aşaması, kayıtlı tüm önceki owner kimliklerinin sonlandığının kanıtlanmasını ve canlı bir owner soketinin bulunmamasını gerektirir. Hayatta kalan bir backend/guardian ve soketi mühürlenmiş envanterde kalır; bunlar incelenebilir bir plan hazırlanmasını engellemez. Onay öncesinde, kayıtlı tüm uygulama süreçleri ve soketleriyle birlikte bunların da durdurulması gerekir. Hazırlık aşaması asla bir boşaltmaya yetki vermez veya yeni bir owner başlatmaz. Değişim owner'ı, devralınan tanımlayıcı (inherited-descriptor) çekirdek kilidi (macOS'ta `lockf`, Linux'ta `flock`) altında aynı kanıtları kontrol eder. Yardımcı (helper) çıkış yaptığında kilit Node tarafından tutulmaya devam eder; sürecin ölümü, bayat (stale) kilit dosyası silinmesine gerek kalmadan kilidi serbest bırakır. Özgün temiz olmayan makbuz bozulmadan kalır ve kalıcı bir tüketim kaydı, kesintiye uğramış onay yayımlaması boyunca yeniden oynatmayı (replay) önler.

macOS kanıtları; launchd alanını ve önyükleme oturumu (boot-session) UUID'sini, PID doğum kimliklerini, gözlemlenen alt süreçleri (descendant), korunan süreç gruplarını ve yürütme dizini Unix soketlerini birbirine bağlar. Node dışı çalışanları (worker) da içerir. Ana bilgisayar ve süreç ömrü çitleri (fence) kararlı `kern.bootsessionuuid` değerini paylaşır; değişen eski `kern.boottime` metni asla bir yeniden başlatma kanıtı değildir. Kirli (dirty) bir eski makbuz korunur ve yalnızca açık mühürlü mutabakat ile mevcut UUID'ye bağlanabilir. Temiz eski kapatma makbuzları olağan başlangıç için geçerli kalır; günlük birleştirme (log assembly) karşılaştırılamayan canlı eski yazıcıları (writer) korur. Süreç doğumları; günlük kurtarma, yerel owner kanıtı ve dağıtım (rollout) koordinasyonu için tek bir ortak kimlik sözleşmesi üzerinden UTC olarak toplanır. Eski bir yerel saat kimliği, PID'si hayatta olduğu sürece belirsiz kalır; gözlemcinin saat dilimini değiştirmek sürecin öldüğünü kanıtlayamaz veya bir güncelleme çitini serbest bırakamaz. Yeni macOS kurtarma planları protokol 2 kullanır; bu nedenle önceki kurtarma araçları UTC kimliğini yanlış yorumlamak yerine bu planları reddeder. Böyle bir plan için güncel kurtarma aracını ve owner'ı kullanın; eski bir owner, ayrı olarak incelenmiş uyumlu bir kurtarma prosedürü gerektirir. Dağıtım günlükleri (rollout journal), kurallı (canonical) ömrün yanında null bir eski doğum alanı tutar; böylece eski backend'ler geri alma sırasında canlı bir yazıcıyı ihtiyatlı bir şekilde korur. Linux cgroup'larının aksine süreç grupları, gözlemden önce ayrılıp (detach) yeni bir üst sürece bağlanan (reparent) kayıtsız bir süreci ortaya çıkaramaz. Kayıtlı grubun (cohort) tamamını sağlayın ve boşaltmayı bağımsız olarak denetleyin; eksik yerel gözlemler kurtarmayı reddeder. Kurtarma hiçbir zaman süreçlere sinyal göndermez veya tutamaçlarını (handle) devralmaz. Bkz. [CLI kurtarma prosedürü](./cli.md#recover-after-an-execution-owner-crash).

## Owner günlük yönlendirmesini değiştirme {#changing-owner-log-routing}

Güncel Omnitron tarafından oluşturulan bir launchd unit'i, yapılandırılmış stdout'u stderr ile birlikte saklar; systemd ise yerel günlüğü (journal) kullanır. Yollar ve saklama sınırları için bkz. [owner ve supervisor günlükleri](./observability.md#owner-and-supervisor-journals). Önceden oluşturulmuş launchd unit'leri hâlâ `StandardOutPath=/dev/null` içerebilir.

Yalnızca günlük kaydına yönelik bir düzeltme için birebir aynı owner çalışma zamanını, Node çalıştırılabilir dosyasını, argümanları, ortamı ve yeniden başlatma ilkesini koruyun. Yüklü unit'i yedekleyin ve yalnızca stdout hedefini değiştirin. İşi kaldırmadan (unload) önce geri almayı hazırlayın: diskteki bir plist dosyasını tek başına değiştirmek, canlı owner'ın stdout'unu onarmaz. Backend'i ve owner'ı düzgün şekilde durdurun, temiz owner kapatma makbuzunu doğrulayın, düzeltilmiş işi yeniden yükleyin, ardından backend'i ve birebir aynı uygulama envanterini geri yükleyin. Yeni JSON kayıtlarının ve stderr'in hedefe ulaştığını doğrulayın. Başlatma veya uygulama sağlığı başarısız olursa, aday işleri düzgün şekilde durdurun ve kaydedilmiş unit'i aynı sabitlenmiş çalışma zamanıyla yeniden yükleyin. Veritabanlarını ve deney verilerini koruyun; yeni yazmaların üzerine bayat bir veritabanı anlık görüntüsü (snapshot) geri yüklemeyin. Belirsiz bir owner kapatması otomatik bir ikinci owner başlatılmasını değil, mutabakat gerektirir.

## Uzun ömürlü RPC istemcileri {#long-lived-rpc-clients}

Arka uç, kopan bir özel soketin ardından yerleşik yürütme sahibine de yeniden bağlanır. Her bağlantı soket sahipliğini ve izinlerini yeniden denetler; ardından saklanan olay imleçlerini, onayları veya değişiklikleri göndermeden önce sahip kimliğini doğrular. Farklı bir sahip hiçbir zaman otomatik olarak benimsenmez. Gözlem yoklaması, dört saniyelik istek zaman aşımına sahip kendi aktarım kanalını kullanır; yavaş bir izleme isteği terk edilmiş yoklamaların birikmesine yol açamaz veya uzun süren bir uygulama işlemini kesintiye uğratamaz. Onay hatası, gözlem hatasından ayrı bir tanılama kaydı oluşturur. İlgili işlem başarılı olduğunda her ikisi de çözümlenir.

Eşzamanlı gözlem istekleri aynı bekleyen işlemi paylaşır. Yeniden oynatmanın etkinleştirilmesi, halihazırda periyodik bir yoklama çalışıyor diye erken dönmek yerine kalıcılık ve onay dahil olmak üzere o işlemin tamamlanmasını bekler. Başarısız bir yazma veya onay işlemi yine de sahip günlüğünde kayıt bırakır ve teslimat tanılamasını tetikler; bir gözlemin tamamlanması tek başına kalıcı teslimatın kanıtı değildir.

`createDaemonClient()` tarafından döndürülen istemciler ve filo TCP istemcisi, arka uç bağlantısı koptuktan sonraki ilk çağrıda yeniden bağlanır. `client.service(name)` ile edinilen servis tutamaçları kullanılabilir durumda kalır: her çağrı servisi geçerli bağlantı üzerinden çözümler. Keşif, serileştirme, uzak özellikler ve akış aktarımı yine Netron'un sorumluluğundadır.

Tekrarlanan veya eşzamanlı `Netron.connect(address)` çağrıları, ilgili örnek üzerinde tek bir kalıcı eş paylaşır. Açık bir değiştirme işlemi, zamanlanmış eski bir yeniden bağlanma girişimini iptal eder. Ayrı sorumlular veya bağımsız sahipliğe sahip bağlantılar, benzersiz kimliklere sahip ayrı Netron örnekleri gerektirir.

İkili aktarım el sıkışmalarının sınırlı bir yaşam süresi vardır. Bağlantının kesilmesi tamamlanmamış bir bağlantıyı anında reddeder; Netron'un durdurulması bekleyen el sıkışmalarını ve yeniden bağlanma zamanlayıcılarını iptal eder. Önceki bir bağlantıdan gelen geç bir kopma sinyali, aynı kimliğe sahip yeni bir ikame eşi kaldıramaz.

Bağlantı koptuğunda halihazırda gönderilmiş olan bir çağrı, `pendingPacketId` bilgisiyle birlikte anında `TransportLostError` hatasıyla reddedilir. Bu bir istek zaman aşımı değil, sonucu belirsiz bir durumdur. **Hiçbir zaman otomatik olarak yeniden oynatılmaz:** yanıt alınamaması, bir değişikliğin işlenmediğini kanıtlamaz. Yeniden gönderip göndermemeye karar vermeden önce işlem kimliğini veya geçerli durumu inceleyin. Eski bağlantıya ait canlı akışlar ve referanslar, tüketicileri tarafından yeniden açılmalıdır.

Düzenli bir devir sırasında, kabul edilmiş işler boşaltılırken yeni istekler ve görevler açık bir `SHUTTING_DOWN` reddi alır. Zorla gerçekleştirilen bir bağlantı kesilmesi yine de bir yanıtın ulaşılamaz kalmasına yol açabilir. Kalıcı günlük ve metrik teslimatı ayrı bir protokoldür: günlükler/giden kutuları, bir veritabanı işlemesi onaylanana kadar özgün kimlikleri korur; böylece kaybolan onaylar güvenle yeniden oynatılabilir. Bkz. [yakalama, kalıcılık ve yeniden oynatma](./observability.md#capture-persistence-and-replay). Genel RPC çağrıları, canlı akışlar ve rastgele olay işleyicileri, aktarım katmanındaki bir yeniden bağlanmadan kalıcı teslimat garantisi kazanmaz.

Arka uç değiştirmeye güvenmeden önce uzun ömürlü tüketicileri bu istemciye güncelleyin. Arka ucu güncellemek, başka bir süreçte halihazırda yüklenmiş olan istemci kodunu değiştiremez; ham bir servis vekili tutan eski tüketicilerin güncellenmiş bağımlılıkla ayrıca kontrollü biçimde yeniden başlatılması gerekir. Özellikle kayıtlı çalışma zamanı bütünlük denetimlerine sahip uygulamalar için bu bağımlılığı arka uçtan bağımsız olarak sabitleyin.

## Kısa ömürlü soket yoklamaları {#short-lived-socket-probes}

Titan PM, kaldırmayı değerlendirmeden önce eski Unix soket dosyalarını denetler. Canlı bir bağlantı ilk sunucu selamlamasına, EOF'a veya 250 ms'lik sınırlı süre sonuna kadar açık kalır; yalnızca eski ve sahipsiz bir yolda alınan açık bir `ECONNREFUSED` hatası kaldırmaya izin verir. Bu sayede, arka uç başlangıcı sırasında korunan bir uygulama selamlamasını göndermeden hemen önce bağlantının kapatılması önlenir.

Netron ayrıca bağlantı kapandığında gönderilmemiş bir selamlamayı iptal eder ve yazma sonucunu gözlemler. El sıkışma öncesinde beklenen bir kapanma bir hata ayıklama olayıdır; açık bir bağlantıdaki yazma hatası ise `connectionId`, aktarım ve `phase: handshake` bilgilerini içeren bir hatadır. Tüm aktarım yazma hatalarını bastırmayın: başarısız olan bir uygulama RPC'si kendi teslimat değerlendirmesini gerektirir.

## Kesintiye uğramış işlem {#interrupted-operation}

Harekete geçmeden önce özgün komutun hatasını ve özel yürütme dizinini denetleyin. Kontrol noktası içeriklerini asla yazdırmayın veya yayımlamayın: çözümlenmiş yapılandırmayı ve ortam değişkenlerini içerirler.

| Durum | Eylem |
| --- | --- |
| Genel RPC kapalıyken salt okunur durum gerekiyor | `omnitron --json backend recover /absolute/private/handoff-ID.json --check`, durumu değiştirmeden aşamayı, `previousAdoptionChecked` ve `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` veya `unconfirmed`) değerlerini raporlar |
| Hazırlandı, özgün arka uç henüz emekli olmadı | `omnitron backend abort /absolute/private/handoff-ID.json` onu devam ettirir |
| Arka uç emekli oldu veya aday başarısız oldu; canlı arka uç yok | `omnitron backend recover /absolute/private/handoff-ID.json` önceki yapıtı yeni bir dönemle geri yükler |
| Halef hazır, ancak seçim yayımlaması kesintiye uğradı | `backend recover` yapıtını, sahibini, dönemini ve envanterini doğrular, ardından mevcut süreci onaylar |
| Geri yüklenen kaynak `ready` yayımlayıp çıktıktan sonra yönetilen macOS kullanıcısı `prepared` beklemesi | Onaylanmamış beklemeyi arşivlemek ve aynı sürümle devam etmeye yetki vermek için önce `omnitron --json backend recover --certified-source --check`, ardından `--review <sha256>` |
| Arka uç işaretçisi ilgisiz bir canlı sürece veya özgün etkin arka uca ait | Kurtarma devralmayı reddeder; inceleyin veya henüz emekli olmamış bir hazırlığı iptal edin |
| Sahip öldü, envanter değişti veya kontrol noktası bayatladı | Otomatik kurtarma reddedilir; bakım planlamadan önce gerçek uygulama durumunu uzlaştırın |
| Günlük işlemesi belirsiz | Kurtarma, yeni bir dönem hazırlamadan önce kalıcı izni okur |

Kurtarma kontrol noktaları, proje durumunun sürekli güncellenen bir yedeğini değil, belirli bir değiştirme işlemini tanımlar. İlgisiz yapılandırma veya uygulama değişikliklerinden sonra yeniden oynatılmamalıdırlar.

Sahip `prepared` durumundayken önceki arka ucun çıkış yaptığı yönetilen macOS kullanıcı kurulumlarında, hazırlanmış kaynak kurtarması `preparedSourceRecoveryProtocol: 1` bildiren bir ikame koruyucu gerektirir. Koruyucu değişimi, `bootout` ve `bootstrap` arasında hem çıkış yapan PID'yi hem de kaldırılmış launchd denetimini doğrular ve kesintiye uğramış bir adımı sürdürmenin hiçbir zaman yinelenen `bootout` veya `bootstrap` çağrıları üretmemesi için `bootstrap` öncesinde `started` kaydını yazar. Kalıcı bir bekleme altında koruyucu, kaybolan bir onayı yeniden denemek yerine yalnızca kesin özgün işlenmemiş bileti iptal eder ve kalıcı `controllerId` değeriyle tek bir ikame bileti ister.

Bir `preparedSource` devrinde kurtarılan altyapı doğrulanırken, donmuş ve zaman aşımına uğramış bir Docker sağlık yoklaması (`exitCode: -1`), yalnızca aynı kapsayıcı kimliği, `startedAt`, çalışıyor/sağlıklı durumu ve kesin olarak ilerleyen zaman damgaları için daha sonraki başarılı bir yoklama (`exitCode: 0`) tarafından geçersiz kılınabilir. `omnitron backend installation --recovery`, ortam denetimlerini yazıcı denetimlerinden ayırır ve kesin `stateMismatch` kategorilerini (`readiness`, `probe-identity`, `probe-time`, `state` veya `missing`) raporlar. `--certified-source` devamı sırasında işçi havuzu rotasyonuna yalnızca uygulama üyeliği, nesiller, izlemeler ve işçi sayıları eşleştiğinde ve yerel altyapı benimsemesi yeniden doğrulandığında izin verilir.

## Tanılama ve erişim {#diagnostics-and-access}

`omnitron status --json`, `execution` alanını içerir; `omnitron backend status --json` ise sahip PID/kimliğini, denetleyici dönemini, aşamayı, gözlem yaşını ve engelleyicileri raporlar. Eksik bir sahip bağlantısı uygulama durumunu bilinmez kılar. Arka uç, bir denetim kanalı arızasından uygulamaların durduğu sonucunu çıkarmaz. `execution.connection`; `connected`, `unavailable` veya `owner-changed` durumunu, son başarılı gözlem zaman damgasını ve somut bir hatayı raporlar. Beş saniyeden eski bir gözlem, başarısız bir istek dönmeden önce bile kullanılamaz sayılır. Uygulama envanteri okunamıyorsa `omnitron backend status` bağımsız denetim-durumu uç noktasını kullanır. Console Ayarlar → Genel aynı bağlantı bilgilerini ve bağımsız denetim koruyucu PID'sini gösterir; durum çubuğu saklanan uygulama sayılarını bayat olarak etiketler ve arka uç erişilebilirliğini bağımsız olarak denetler.

Hem sahip hem de arka uç `df0cf685` içerdiğinde, rutin durum yoklamaları ve devir denetimleri süreç kimliklerini, sağlık durumunu ve olay imleçlerini değiş tokuş eder. Bir uygulamanın son çıktısına yönelik bir istek, kuyruğunu isteğe bağlı olarak okur. Kademeli bir yükseltme sırasında, daha eski bir eş tam envanteri kullanmaya devam eder. Sıradan `omnitron logs` komutu, saklanan geçmiş dahil olmak üzere yakalanan kayıtları okumaya devam eder.

Sahibin sınırlı canlı gözlem arabelleği 10.000 olay saklar. Kalıcı günlük arşivi değildir. Güncellenmiş sahip/arka uç çiftleri tam uygulama kayıtlarını özel bir SQLite günlüğünde yakalar, ardından yalnızca veritabanı işlemesi ve dosya projeksiyonu tamamlandıktan sonra kesin kimlikleri ve içeriği onaylar. `capture: legacy-owner`, canlı günlük iletilerinin 4.096 karaktere kırpılabildiği eski geçici yolu tanımlar; yalnızca arka ucu güncelleyen bir işlem bunu onaramaz. Onaylanmamış canlı gözlemler değiştirmeden sonra yeniden oynatılabilir ve arabellek taşması görünür bir tanılama kaydı olarak kalır. Kalıcı teslimatı canlı arabellekten bağımsız olarak değerlendirmek için [alım durumu](./observability.md#interpreting-diagnostics) ve çoğaltma alındılarını kullanın.

İnsan izleyici, operatör ve yönetici rollerinin yanı sıra açık ağ gözlemcisi kimliği arka uç durumunu okuyabilir. Yapıt etkinleştirme, yerel yönetici Unix soketini gerektirir. HTTP yöneticileri bu özel denetim adresini edinemez. Netron, çağıranın kimliği için yöntem ilkesini uygular. Yerel CLI, Unix soketi üzerinde işletim sistemi tarafından yetkilendirilmiş yönetici kimliğini kullanır. Console, HTTP ve WebSocket üzerinde oturum açmış hesabı kullanır. Yürütülebilir yapıt yolları yalnızca yerel yönetim arayüzü üzerinden kabul edilir.

Yerel uygulama topolojisi sahibin içinde kalır. Genel arka uç aktarım kanalları bir güncelleme boyunca yeniden bağlanır. Daemon'ın önceki Netron aktarım kanalında sunulan uygulama servislerinin doğrudan dış tüketicileri sahibe otomatik olarak yönlendirilmez; yerleşik yürütmeyi etkinleştirmeden önce bu entegrasyonları doğrulayın.

`OMNITRON_HOME=/absolute/instance`, testler veya ayrı yapılandırılmış bir örnek için yalıtılmış bir daemon durum dizini seçer. Console kapsayıcıları örneğe özgü bir ada ve sahiplik etiketine sahiptir; varsayılan örnek `omnitron-nginx` adını korur. Eski bir kapsayıcının değiştirilebilmesi veya durdurulabilmesi için yapılandırma bağlama noktası üzerinden sahipliğini kanıtlaması gerekir. Console'un etkin olmadığı bir örneğin kapatılması hiçbir zaman bir Console kapsayıcısını kaldırmaz. Uygulama yolları ve yığın altyapısı yeniden eşlenmez; ayrı dinleyiciler ve altyapı yapılandırması yine gereklidir. Bir daemon'ı yalıtmak için kabuğun `HOME` değişkenini değiştirmeyin.

## Yönetilen arka uç filosunu yükseltin {#upgrade-a-fleet-of-managed-backends}

Bağımsız bir denetleyici, bağımsız systemd gözetimi altındaki en fazla 128 kayıtlı uzak Linux sunucusuna bir Omnitron arka ucu dağıtabilir ve etkinleştirebilir. Tüm hedeflerde sabitlenmiş bir SSH ana bilgisayar anahtarı, sağlıklı bir yürütme sahibi ve `kernelHandoff@1` bildiren bir koruyucu bulunmalıdır. Denetleyici, sunucuları istenen sırayla günceller ve etkinleştirme için bir sonraki sunucuyla iletişime geçmeden önce her devri doğrular. Uygulama süreçleri mevcut sahipleriyle kalır.

Filo planlaması, her düğümde adayın olağan `backend upgrade --check` komutunu çalıştırır. Bu nedenle CLI, Console ve yerel bir yükseltme aynı sahip sözleşmelerini, tasdikli veritabanı kapsamını ve geçiş uyumluluğu kurallarını kullanır. Bağımsız bir çalışan düğüm SQLite kayıt defterini denetler; bir denetleyici veya kayıtlı çalışan düğüm ise PostgreSQL kayıt defterini de denetler. Uyumlu sağlama toplamı meta verileri, bunu doğrulayabilen bir koruyucu gerektirir. Gerçek şema değişiklikleri yine ayrı veritabanı geçişini gerektirir; filo geçişleri uygulamaz veya bir koruyucu reddini atlamaz. Gözetmen, incelenen planı uygularken aday ve canlı kimlikleri yeniden doğrular.

Daha eski bir koruyucu için, bakım penceresinden önce geçişini yerel Linux üzerinde niteliklendirin. Yalıtılmış bir yerel ana bilgisayarda depo test düzeneğini çalıştırın veya tam hizmet veren ve aday commit'ler ile tam hedef Node sürümünü kullanarak **Yönetilen arka uç devrini niteliklendir** iş akışını kullanın. Doğrulanmış yerel kaynaklardan niteliklendirme için GitHub ve npm yayını gerekmez. Sonuç, test edilen tam yapıtları ve çalışma zamanı rollerini tanımlamalıdır; yalnızca kapsayıcı tabanlı bir test yerel servis gözetimini niteliklendirmez. Test bir uygulama başlatır, koruyucuyu değiştirir, sahip kimliğini doğrular ve uygulama istekleri ile günlüklerini denetlerken bir arka uç güncellemesi ve geri alması gerçekleştirir.
Tam yerel senaryo önce koruyucuyu yükseltir, ardından bu koruyucu altında arka uç değişimini ve geri almayı, çökme kurtarmayı ve kesintiye uğramış bir koordinatörle koruyucu geri almasını doğrular. Ayrı `--backend-only` senaryosu kasıtlı olarak özgün koruyucuyu korur ve yalnızca bu daha dar işlemi niteliklendirir.

Aynı yerel test düzeneği, `--owner-roundtrip` ile bir yürütme sahibi değişimini de niteliklendirir. İncelenen kapsamın tam olarak kendi özel sayaç uygulamasını içerdiğini ve sahip olunan hiçbir kapsayıcı barındırmadığını doğrular, ardından olağan özete bağlı yığın durdurma işlemini kullanır. Aynı işlem, korunan eski arka uç ve aday ile çalışır; bu düzenek ayrı altyapı koruma uzantısını niteliklendirmez. Eski sahibin temiz kapanışını onaylar, genel CLI üzerinden adayı seçer ve benzersiz test işletim sistemi servislerini yeniden başlatır. Yığın, açık bir başlatmaya kadar durdurulmuş kalmalıdır. Düzenek bu sırayı geri alma için tekrarlar, mevcut geçiş günlüğünü birebir karşılaştırır ve kaydedilen her test sürecinin sonlandığını denetler. Üretici günlüğü, her iki sahip değişikliğinde de kalıcı SQLite günlük satırlarıyla karşılaştırılır: zaman damgaları ve çok satırlı metinler kayıp veya yinelenme olmadan eşleşmelidir. Her özel Linux sahip/koruyucu servisi, alt süreçleri dahil 2 GiB bellek, bir CPU ve 128 görev ile sınırlandırılmıştır.
Bu senaryo gerçek bir kurulumda uygulamanın duraklatılmasını gerektirir; başarılı bir arka uç devri, sahip değişimini niteliklendirmez.

Yürütme sahibi, koruyucu ve hizmet veren arka uç üç farklı çalışma zamanı kullanabilir. Her rolü bağımsız olarak gözlemleyin ve tam birleşimi `--initial-guardian` ve `--initial-backend` ile niteliklendirin; ikisi de belirtilmediğinde varsayılan olarak sahip yapıtını kullanır. Geri alma, her özgün rolü geri yükler. Örneğin, depo kök dizininden:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Bir geliştirme yığınını ve sabitlenmiş bir uygulama sürümünü aynı sahip değişimi üzerinden test etmek için komuta `--application-sdk <installed-package>` ve `--application-sdk-commit <full-sha>` ekleyin. SHA değerini incelenen uygulama sürümünden alın. Servisleri oluşturmadan önce düzenek, yüklü paket adını, temiz derleme damgasını ve commit'i doğrular. Sonuç, yürütme sahibinin commit'i ve yapıt karması yanında uygulama çerçevesi commit'ini de kaydeder. Bu, denetleyiciden bağımsız olarak yayınlanan bir uygulama SDK'sını destekler.

Ana bilgisayar ve tam Node sürümü için derlenmiş mühürlü tek kullanımlık yapıtlar kullanın. Test düzeneği özel uygulama verileri ve benzersiz launchd/systemd işleri kullanır. Linux, yalıtılmış sistem servislerini oluşturmak için izin gerektirir. Yerel GitHub niteliklendirmesi, seçilen önceki ve aday sürümlerle sahip değişimini ve geri almayı içerir; ayrı sürümlendirilmiş bir hizmet veren sahibin ise etkinleştirmeden önce tam rol birleşiminin denetlenmesi gerekir.

MASTER denetleyiciye ihtiyaç duyan bir proje için aynı düzeneği `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json` ile kullanın. Bu, `--owner-roundtrip` ve `--backend-only` seçeneklerinden ayrı bir moddur. JSON dosyası sahipli, normal bir dosya ve 0600 izinli olmalı, ayrıca açık `port` ve `httpPort` değerleri içermelidir. Ayrı bir loopback PostgreSQL veritabanı hazırlayın ve URL'sini `OMNITRON_DATABASE_URL` olarak aktarın. Senaryo `managedMasterScenario(context)` işlevini dışa aktarır, genel servisler için `context.createClient()` kullanır, alt PID'lerini `context.track(...)` ile kaydeder ve yalnızca doğrulamaları geçtikten sonra `{ success: true }` döndürür. Ortak düzenek yerel sahip/koruyucu yaşam döngüsüne ve temizliğe sahiptir; senaryo başka bir anonim arka plan süreci başlatmamalı veya geçişleri yinelememelidir. Harici veritabanı/depo düzenekleri çağıranın sorumluluğunda kalır. Açık bir Unix `DOCKER_HOST` değeri, çakışan Docker bağlam/TLS seçicileri temizlenerek yerel çalışma zamanına iletilir.

Düzenek işletim sistemi birim dosyaları münhasıran oluşturulur ve kimlik, içerik ve izinlere göre izlenir. Denetlenmiş bir koruyucu planı yalnızca kendi tam değişimine yetki verir; temizlik işlemi değiştirilmiş bir dosyayı reddeder. Bu, kurulum veya geçiş kesintiye uğrasa bile ilgisiz servisleri korur. Bunlar yalıtılmış niteliklendirme araçlarıdır; alternatif bir üretim etkinleştirme yolu değildir.

Başarısız bir erişilebilirlik yoklaması; geçiş aşamasını, ayrı HTTP ve owner-RPC sonuçlarını ve sürelerini, döndürülen süreç kimliklerini ve gözlemcinin olay döngüsü gecikmesini kaydeder. Çalıştırma çıktısında `availability-probe-failed` kaydını ve saklanan düzenek dizininde `probe-failures.jsonl` dosyasını inceleyin. Uygulama ayrıca düzeneğin beklenen günlük kanıtlarının yavaş yazımlarını da bildirir. `availability-final` ve saklanan `availability-summary.json`, daha sonraki bir aşama başarısız olsa bile yoklama sayılarını korur. Kesintiye uğrayan koordinatör; stdout, stderr ve son hatasını `coordinator-result.json` içinde saklar; 180 saniyelik kontrol noktası bütçesi tam yapıt doğrulamasını içerir. Bir alt süreç hatası hazırlık olarak yeniden denenmek yerine hemen bildirilir. HTTP ve RPC yoklama zaman aşımları değişmeden kalır. Yaşam döngüsü geçişleri başarılı olsa bile bir erişilebilirlik hatası yine de niteliklendirmeyi reddeder; eksiksiz günlük saklama ayrı bir denetimdir.
Tek seferlik kurulum için [koruyucu geçiş prosedürünü](#updating-the-guardian) kullanın. Filo devri yalnızca koruyucu protokolü destekledikten sonra başlar. İlk yönetim çalışma zamanı, daha eski bir koruyucudan desteklenmeyen bir filo devri gerçekleştirmesini istemek yerine ayrı olarak niteliklendirilmiş bir yerel yol aracılığıyla kurulmalıdır.

### Toplu sürümü denetleyiciye yayınlayın {#publish-the-batch-to-the-controller}

Filodaki her farklı Linux mimarisi ve tam Node sürümü için aynı temiz Git commit'ini derleyin ve niteliklendirin. Mühürlü dizinleri denetleyicinin arka plan servisi hesabı altında içeri aktarın. Bir sürüm hattı bu adımı her varyant için bir kez gerçekleştirebilir. Birden fazla sunucu tek bir derlemeyi yeniden kullanabilir.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Özel katalog; kaynak commit'i, hedef platformu ve Node sürümünü, çalışma zamanı SHA-256 özetini, sıkıştırılmış arşiv SHA-256 özetini ve bayt sayısını kaydeder. Aynı derlemenin yinelenen içe aktarımı güvenlidir. Aynı commit ve hedef için farklı bir çalışma zamanı, derleme uyuşmazlığının çözülmesini gerektirir. Yayıncı, içerdiği Node ikili dosyasını çalıştırmadan yabancı mimarileri kabul edebilir. Yalnızca yerel yayıncı dosya sistemi yolları sağlayabilir.

Alıcı düğüm, arşiv girdilerini çıkarmadan önce doğrular ve mühürlü çalışma zamanı karmasını doğrulamadan önce doğrulanmış her normal dosyanın izinlerini geri yükler. Servis `umask 077` kullansa bile çalıştırılabilir bitler aynı kalır; alıcı süreç genelindeki maskeyi değiştirmez. Özel kip bitleri, grup/diğer kullanıcılar tarafından yazılabilir girdiler, doğrulanmış arşiv yapısı dışındaki bağlantılar ve sahiplik değişiklikleri reddedilir. Dağıtım ne seçili çalışma zamanını değiştirir ne de bir arka uç başlatır.

### Dağıtın, inceleyin ve etkinleştirin {#distribute-review-and-activate}

Kanarya aşamasının ardından üretime geçiş için gerçek 40 karakterlik commit'i ve kayıtlı düğüm adlarını yerleştirin. Düğüm argümanı verilmezse denetleyici tüm kayıtlı uzak düğümleri ad sırasına göre seçer. Yerel denetleyicinin kendi devir prosedürü vardır.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Planlı bir bakım penceresindeki niteliklendirilmiş bir toplu sürüm için dağıtım, niteliklendirme ve etkinleştirme tek bir komuttan istenebilir.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

`--stage` ile denetleyici, hizmet veren her çalışma zamanını tam bir katalog varyantıyla eşleştirir, kayıtlı SSH bağlantısı üzerinden aktarır ve alıcı kurulumdan bunu doğrulayıp depolamasını ister. Aşamalama etkin seçimi korur. `omnitron backend install <runtime>` aracılığıyla zaten kurulmuş derlemeleri incelemek için `--stage` seçeneğini atlayın. Engellenen tek bir hedef tüm planın etkinleştirilmesini önler. Başarılı bir plan; tam geri alma yapıtını, adayı, geçerli seçim revizyonunu, arka uç PID'sini, sahibini ve uygulama envanterini kaydeder. Ayrıca etkin yapılandırma özetini ve tam yedekleme işlemi kimlikleri ile revizyonlarını da bağlar. CLI ve Console uygulamadan önce bu iptal izinlerini gösterir; tamamlanan yedekleme arşivleri saklanır.

Console'da **Düğümler → Yönetilen arka uç güncellemeleri → Güncelleme planla** yolunu açın. Bir katalog commit'i seçin ve sunucuları kanarya sırasına göre işaretleyin veya açıkça **Tüm kayıtlı uzak düğümler** seçeneğini belirleyin. Boş bir seçim tüm filoya yetki vermez. Dağıtım gerekiyorsa **Denetleyici kataloğundan aşamala** seçeneğini etkinleştirin. Sunucu bazındaki sonuçları inceleyin ve **İncelenen planı uygula** düğmesini seçin. Düğümler URL'sindeki `?rollout=<plan-id>` ve `fleet rollout status <plan-id>` aynı kalıcı işleme atıfta bulunur. CLI ve Console genel toplu işlem durumunu ve her hedefin sonucunu gösterir. Hazırlık engellenirse, etkilenen hedefi Console'da veya `omnitron --json fleet rollout status <plan-id>` çıktısındaki `data.targets[].reason` alanında inceleyin. Neden alanı başarısız olan denetimi açıklar. Örneğin koruyucu devam eden bir işlem bildiriyorsa, yeni bir plan hazırlamadan önce o işlemi inceleyin. Özgün makbuz kendi kimliği altında erişilebilir kalır.

Gelişmiş çalışma alanı kaynak paketi paneli ayrı bir eski işlemi bildirir.
Her başarılı devrin ardından denetleyici uygulama hazırlığını ve sahip kimliğini denetler ve bir sonraki sunucuya geçer. Kabul prosedürünüz ayrıca bir çoğaltma filigranının ilerlemesini, genel bir işlemin başarılı olmasını veya bir operatörün sonucu incelemesini gerektiriyorsa kanarya için tek bir plan kullanın. Kalan sunucular için ikinci bir plan göndermeden önce bu denetimi tamamlayın. Yönetici oturumları bir dağıtımı hazırlayabilir, başlatabilir ve uzlaştırabilir. Okuma erişimi, operatörlerin ve izleyicilerin ilerlemeyi takip etmesini sağlar. Her sunucu işlemi başlatan yöneticinin yetkisini yeniden denetler.

Sağlıklı bir havuz rotasyonu niteliklendirme sonrasında bir PID'yi veya envanter özetini değiştirebilir. Gönderim henüz başlamadıysa yeni bir plan oluşturun ve güncel kimliklerini inceleyin. Özgün makbuzu denetim için saklayın. Eskimiş kimlik reddi, bir etkinleştirmenin gerçekleştiğinin veya geri almanın çalıştığının kanıtı değildir. Gönderimden sonra özgün kimliği inceleyin. Hâlâ çalışmakta olan bir işlemi takip edin ve başka bir plan oluşturmadan önce belirsiz bir sonucu uzlaştırın.

Otomatik kurtarma, halefin kanıtlanmış denetleyici iznini takip eder ve incelenen yapılandırmayı korur. İptal listesi boştur: geri alma, özgün incelemeden sonra başlatılan yedeklemeleri iptal edemez. Geri almanın boşaltma yapabilmesi için yeni bir etkin denemenin tamamlanması gerekir. İncelenmiş yedekleme kabulü olmayan geçmiş planlar okunabilir kalır, ancak etkinleştirilemez; geçerli protokol için yeni bir plan hazırlayın.

### Kabul edilmiş bir düğümü geri alma {#reverse-an-accepted-node}

Başarıyla kabul edilmiş, sağlıklı bir hedefi yeni bir plan kimliğiyle geri alın. Tam olarak bir düğüm adı belirtin ve önceki tam kaynak commit'ini kullanın. Tutulan çalışma zamanı zaten kurulu olduğundan `--stage` seçeneğini kullanmayın.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Uygulamadan önce JSON çıktısını inceleyin. Tam olarak bir hazır hedef olduğunu ve sahip kimliği ile PID değerinin değişmediğini doğrulayın. `previous` alanı kabul edilen çalışma zamanıyla eşleşmelidir. `candidate` alanı ise ileri yönlü alındıda o düğüm için kaydedilen tam SHA-256 özetiyle eşleşmelidir. JSON çıktısı eksiksiz özet değerlerini gösterir.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Hazırlık durumu bozulduysa sonraki güncellemeleri durdurun; seçimi, sahibi ve envanteri inceleyin. Belirsiz bir alındıyı önce mutabakata bağlayın. Mutabakat, sonucu geri almadan gözlemler. Reddedilen bir geri alma planı, ayrıca gözden geçirilmiş yalıtılmış bir kurtarma prosedürü gerektirir.

### Bir toplu işlemi izleme veya kesintiye uğramış bir devri kurtarma {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planlama, yeterlilik doğrulaması sürerken bir kimlik döndürür. `--apply` ile CLI, gözden geçirilen kimliği göndermeden önce yeterlilik doğrulamasının tamamlanmasını bekler. Otomasyon için `--json` seçeneğini, çağıranın idempotent planlamaya ihtiyaç duyduğu durumlarda ise `--request-id <uuid>` seçeneğini kullanın. Aynı kimlik; istenen commit'i, düğüm seçimini ve hazırlama tercihini birbirine bağlar. Gönderimden sonra istemcinin kapatılması, kabul edilmiş işi denetleyici üzerinde bırakır.

Etkinleştirme başarısızlığında denetleyici sonraki düğümlere dağıtımı durdurur ve gözlemlenen sonucu kaydeder. Dağıtım öncesindeki bir ret, mevcut sürümü yerinde bırakır. `failed` durumundaki bir hedef; değişmemiş özgün bir çalışma zamanını, PID'yi ve seçim revizyonunu ifade edebilir. `rolled-back` durumundaki bir hedef ise etkinleştirmenin gerçekleştiğine ve ardından sabitlenmiş önceki çalışma zamanına dönüldüğüne dair kanıt gerektirir. Yalnızca önceki yapıtın görülmesi bir geri almanın gerçekleştiğini kanıtlamaz.

Hazırlık kontrolü başarısız olan onaylanmış bir aday, koruyucu hâlâ sahipliği doğruluyorsa geri devredilebilir. Önceden başarılı olmuş düğümler kabul edilen sürümlerini korur. Bu nedenle, daha önceki bir hedef `succeeded` durumundayken ve sonraki hedeflere hiç dağıtım yapılmamışken bir toplu işlem `failed` durumunda olabilir. CLI ve Console, takip okumasının yapılamadığı durumlarda yetkili mutabakat sonucu da dahil olmak üzere bu hedef bazlı sonuçları saklar.

Dağıtım sonrası `uncertain` durumundaki bir alındı, mutabakat canlı kanıtları kontrol edene kadar yeni bir dağıtımı engeller. Mutabakat, devri yeniden oynatmadan veya sağlıksız bir uygulamayı onarmadan düğümü gözlemler. Kimlik kanıtlanamazsa işlem belirsiz kalır. Uç bir sonucu gözden geçirdikten sonra kalan düğümler için yeni bir plan oluşturun.

Seçimli çoklu denetleyici kümeleri, liderler arasında alıcı tarafında yalıtım gerektirir; bu iş akışı söz konusu yapılandırmada dağıtımı reddeder. Yürütme sahibini yükseltmek, Node sürümlerini değiştirmek veya şema değişiklikleri uygulamak ayrı ayrı yeterlilik doğrulamasından geçmiş bir geçiş gerektirir. Yerel Console kapsayıcısı, kendi denetleyicisinin yayınlama prosedürünü izler.

### Servis birim dosyasının korunması {#service-unit-file-preservation}

Systemd kurtarma işlemi, kısıtlayıcı bir süreç umask değeri altında bile gözden geçirilmiş servis dosyasının sahibini ve izin bitlerini korur. Özel erişimli geçici bir normal dosya yazar, diske boşaltır, özgün kimliği ve içeriği yeniden kontrol eder ve ardından dosyayı atomik olarak değiştirip bulunduğu dizini diske boşaltır. Her iki yoldan birinde sembolik bağlantı bulunması veya eşzamanlı bir değişiklik olması durumunda bağlantıyı izlemek yerine değiştirme işlemini reddeder.
