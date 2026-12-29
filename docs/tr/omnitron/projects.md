---
id: "tr/omnitron/projects"
slug: "/tr/docs/omnitron/projects"
title: "Projeler ve yığınlar"
description: "Xec ve Kysera projeleri oluşturun veya kaydedin, tek seferlik komutları çalıştırın ve adlandırılmış ortamlardaki uygulamaları denetleyin."
locale: "tr"
canonicalId: "omnitron/projects"
canonicalSha256: "c4dade65c1ca4ebd"
---

# Projeler ve yığınlar {#projects-and-stacks}

Bir depoyu bir kez kaydedin. Bir proje, uygulamalarının ve dahili kütüphanelerinin sahibidir;
bir yığın ise adlandırılmış tek bir ortam için uygulamaları, altyapıyı ve yerleşimi seçer.
`local`, `test`, `stage` ve `prod` ayrı projeler değil, sıradan yığın adlarıdır.
Bir yığın tek bir makinede çalışabilir ya da işlemleri, kapsayıcıları
ve açıkça yapılandırılmış harici servisleri bir arada kullanarak birden fazla düğüme yayılabilir.

| Sınır | Sahip oldukları | Anlamına gelmedikleri |
| --- | --- | --- |
| Proje | Depo, uygulama tanımları, dahili kütüphaneler, yığın yapılandırmaları | Tek bir sunucu veya tek bir ortam |
| Yığın | Uygulama seçimi, servis geçersiz kılmaları, düğümler, dağıtım politikası | Yeni bir proje veya kaynak kodun bir kopyası |
| Yerleşim | Fiziksel bir düğüm üzerindeki belirli bir uygulama/servis | Tüm yığının sahipliği |
| Servis bağlantısı | Bir tüketicinin açık hedefi ve kimlik bilgileri | Sağlayıcıyı dağıtma veya durdurma izni |

Paylaşılan dahili kodu çalışma alanı paketlerinde tutun. Bağımsız olarak sürümlendirilen kütüphaneleri
[Omnitron paket kayıt defterinden](../getting-started/package-registry.md) alın ve sürümlerini kilitleyin. Bir geliştirme çalışma kopyası (checkout),
başka bir deponun dosya sistemine yönelik bir üretim bağımlılığı değil, açık bir yerel geçersiz kılmadır.

## İş yüküne göre bir proje seçin {#choose-a-project}

Omnitron 0.4.15, **Projeler → Proje oluştur** bölümünde otomasyon, depolama ve denetim için bağımsız seçenekler sunar. İlgili CLI komutunu görmek için aşağıdan bir iş seçin. Her örneği kendi boş dizininde çalıştırın.

:::tabs{label="Bağımsız bir proje seçin"}
:::tab{label="Xec" value="xec"}
İsteğe bağlı bir depo kontrolü için Xec kullanın. Başlangıç şablonunun tek bir çalışma zamanı bağımlılığı vardır: `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Komut, oluşturulan programları Node ile kontrol eder, dosya adlarını yazdırır ve çıkar. Kontrolünüzün yapması gereken işi `starter-task.js` dosyasına ekleyin.
:::
:::tab{label="Kysera" value="kysera"}
Bir betiğin veri saklaması ve okuması gerektiğinde Kysera kullanın. SQLite, tüm akışı kendi makinenizde denemenize olanak tanır.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Komut `starter.sqlite` içinde `starter_events` tablosunu oluşturur, Kysera yürütücüsü üzerinden bir olay ekler ve onu kimliğine (ID) göre geri okur. Mevcut bir PostgreSQL veya MySQL veritabanı için oluşturma sırasında `--database postgresql` veya `--database mysql` seçeneğini belirleyin ve komutu çalıştırırken `PROJECT_OBSERVATIONS_DATABASE_URL` değerini sağlayın. Örneğin bir tablo oluşturabileceği ve satır yazabileceği bir veritabanı kullanın.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Yerel bir kontrolün sonucunu kaydetmek gibi kalıcı bir çıktı bırakması gereken bir iş için ikisini birleştirin.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec programları kontrol eder ve veri komutunu çağırır. Çıktı, kaydedilen olay kimliğini içerir. Her yeni çağrı bir satır yazar. Bildirim dosyası (manifest) Xec, Kysera yürütücüsü, Kysely ve SQLite sürücüsünü içerir. İş yükünüz gerektirdiğinde rapor sorgularınızı ve zamanlamanızı ekleyin.
:::
:::

Her örnek tamamlanana kadar çalışır ve sıfır yığın bildirir. Bir işlemin çevrimiçi kalması gerekiyorsa, sade bir çalışan (worker) için `--service node` veya Titan'ın uygulama yaşam döngüsü için `--service titan` seçeneğini belirleyin. Omnitron bu durumda bir `dev` yığını bildirir ve çalışanın hazırlık durumunu gözlemler. Her iki servisi de aynı otomasyon ve depolama seçenekleriyle birleştirebilirsiniz.

Görevi denetleyici üzerinden yürütmek için proje dizininde `npm run --silent pipeline` komutuyla tanımını oluşturun. Oluşturulan README dosyası sizi tam olarak o tanımı kontrol etme, kaydetme, inceleme ve başlatma adımlarından geçirir. Çalıştırma kaydı ve çıktısı sistem çalışma alanındaki **Pipelines** altında görünür. İnceleme adımı çizgeyi ve çalışma dizinini sabitler. Yürütme, çalıştırma başladığında orada bulunan kaynak kodu ve bağımlılıkları kullanır.

[Studio görüşmesi](./studio.md#try-agent-studio), dosyaları oluşturmadan önce aynı yetenekleri seçmek ve etkilerini incelemek için rehberli bir yol sunar.

## Mevcut bir Xec veya Kysera projesini dahil edin {#bring-an-existing-project}

Yönetmek istediğiniz depo veya çalışma alanı üyesi içinden algılanan paket bildirimlerini inceleyin, yapılandırmayı oluşturun ve ardından dizini kaydedin.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Önizleme, paket bildirimlerini ve bildirilen npm, Yarn veya pnpm çalışma alanı üyelerini okur. Yazma işlemi yalnızca boş `apps` ve `stacks` alanlarına sahip `omnitron.config.ts` dosyasını ekler. Mevcut betikleriniz, bağımlılıklarınız, kilit dosyanız ve veritabanınız mevcut yaşam döngüsünü korur. Depoda zaten bir yapılandırma varsa, bunu gözden geçirin ve doğrudan kayıt adımına geçin.

## Tek bir yapılandırmayla başlayın {#start-with-one-configuration}

Uygulamaları kök `omnitron.config.ts` dosyasında bir kez tanımlayın ve ortamları
bunun `stacks` eşleminde açıklayın. Kök dizini kaydedin, ardından her yerde aynı proje kimliğini kullanın:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Bkz. [yapılandırma](./configuration.md), [altyapı geçersiz kılmaları](./infrastructure.md#stack-level-overrides)
ve [sürüm kabulü](./releases.md). Bir sürümü yükseltmek yeni bir proje oluşturmaz.

## Büyük bir depoda yapılandırmaları birleştirin {#compose-configurations-in-a-large-repository}

Aynı depo içinde bağımsız olarak sürdürülen bir yapılandırma dizini,
sahibine yığınlar sağlayabilir. Bu dizin proje menüsünde ayrı bir çalışma alanı değil,
bir yapılandırma kaynağı olarak kalır. Her kaynak yığın, sahip olan projede açık
ve benzersiz bir ad alır:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console aynı işlemi **Projeler → Yığınları içe aktar** üzerinden sunar. Dizinin
kayıtlı depo içinde çözümlenmesi gerekir; sembolik bağlantılar bu sınırın dışına çıkamaz.
Yapılandırılmış ve kullanıcı tarafından oluşturulmuş tüm kaynak yığınları eşleyin. Ad çakışması reddedilir.
Yapılandırma çalıştırılabilir proje kodudur: içe aktarılması bir yönetici işlemidir.

Kayıtlı bir projenin zaten sahip olduğu bir dizin için yapılan yeni bir `project add` işlemi,
yığınlarını içe aktarma yönlendirmesiyle reddedilir. Proje ayarları yapılandırma kaynaklarını gösterir;
gezinme **proje → yığın** şeklinde kalır.

## Uygulamaları kesintiye uğratmadan eski bir kaydı birleştirin {#consolidate-an-older-registration-without-interrupting-applications}

Bir depo alt dizini daha önce `sample-research` olarak kaydedilmişse,
mevcut çalışma zamanı kimliğini açıkça bağlayın:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Bu işlem ayrı katalog projesini atomik olarak kaldırır ve yapılandırmasını
`sample` projesine atar. İşlemleri durdurmaz, yeniden başlatmaz veya yeniden adlandırmaz. Otomatik başlatma ayarları, gizli anahtarlar (secrets),
kontrol noktaları, günlük/metrik kimlikleri ve mevcut deney kayıtları özgün
ad alanlarını korur. CLI yığın işlemleri genel adları bu ad alanlarına çözümler.
`omnitron logs sample/research/api`, eski adıyla aynı uygulamayı çözümler.
Düşük seviyeli işlem tanılama çıktıları korunan çalışma zamanı adını göstermeye devam edebilir.

Proje genelindeki günlükler ve metrikler sahip olunan yapılandırma kaynaklarını içerir; tek bir
yığın seçmek bunları o kaynakla daraltır. Console, eski kaydın kaydedilmiş bir seçimini
sahip olan proje içinde geri yükler. Altyapı haritası aynı sahipliği kullanır.

RPC `expectedRevision` gerektirir; CLI ve Console okudukları katalog revizyonunu
sağlar. Eşzamanlı bir değişiklik, üzerine yazmak yerine işlemi reddeder. Yapılandırma
sahipliği ve eski proje satırının kaldırılması, SQLite içinde FULL
eşzamanlı dayanıklılıkla birlikte işlenir. Kurtarma ve veritabanı yedekleme listeleme işlemleri her kaynağı içerir.

Daha yeni geçmişi geri almadan yalnızca sahiplik değişikliğini geri almak için:

```bash
omnitron project configuration detach sample research
```

Bu işlem eski bağımsız kaydı geri yükler ve çalışma zamanı durumunu korur.
Bir içe aktarmayı geri almak için daha yeni telemetri verilerinin üzerine eski bir tam daemon veritabanını geri yüklemeyin.
İçe aktarılmış yapılandırmalara sahip bir sahip proje, bunlar ayrılana kadar kaldırılamaz.

## Bir servisi proje sınırları arasında yeniden kullanın {#reuse-a-service-across-project-boundaries}

Tüketici bir proje, sağlayıcının yapılandırmasını içe aktarmaz veya yaşam döngüsünü paylaşmaz.
Bir yığının `serviceOverrides.external` alanını kullanarak harici bir hedef bildirin;
tüketici kimlik bilgilerini projenin gizli anahtar (secret) olanakları üzerinden bağlayın. Dağıtımından, verilerinden ve erişilebilirliğinden sağlayıcı sorumlu olmaya devam eder. Tüketiciyi durdurmak o sağlayıcıyı durdurmamalı veya verilerini silmemelidir. Her tüketici yığın için açık bir API/protokol sürümü ve uyumluluk politikasıyla birlikte ayrı, en az ayrıcalıklı kimlik bilgileri kullanın.

Günümüzde bu bağlantılar açık uç noktalardır (endpoint). Harici bir geçersiz kılma, o servisin yerel
sağlamasını (provisioning) devre dışı bırakır; topoloji canlı trafiğin veya sağlığın kanıtını değil, yapılandırma kanıtını raporlar. Projeler arası sözleşme keşfi, otomatik sağlayıcı
seçimi ve tüketici farkındalıklı dağıtım (rollout), bir uç nokta veya ortak bir görünen ad tarafından
ima edilen izinler değil, gelecekteki kontrol düzlemi yetenekleridir.

İstenen yerleşim, gözlemlenen durum ve kabul edilen yürütme arasındaki ayrım için
[topoloji çalışma alanına](./topology.md) ve
[dayanıklı kontrol düzlemi sözleşmesine](./resilient-control-plane.md) bakın.


## Bağımsız bir yığın başlatmasını doğrulayın {#verify-a-standalone-stack-start}

Geliştirici çalışma kopyası değişirken yerel bir yığını incelenmiş kod üzerinde tutmak için
[yerel bir sürüm hazırlayın ve seçin](./releases.md#pin-a-local-stack). Seçimi
her yığın için kaydedin. Çalışma dizinleri ve kalıcı verileri
kayıtlı projeye bağlı kalır.
Bir çalışma kopyası yolu geliştirme modunun kanıtı değildir: çalışan uygulamanın
sürüm kimliğini inceleyin. Mevcut yığın geneli seçim sınırı ve HMR davranışı için [geliştirme modu ve seçilen sürüm](./releases.md#development-mode-and-a-selected-release)
bölümüne bakın.

Yerel bir yığını başlatmadan önce **Yığınlar → Tanıla** bölümünü açın veya
`omnitron stack diagnose sample local` komutunu çalıştırın. Bu salt okunur kontrol, her servisi
kimin yönettiğini ve uygulamalar durdurulmuşken hangi önkoşulların doğrulanabileceğini gösterir.

Yığını başlatmayı amaçladığınızda `omnitron --json stack start sample local` komutunu çalıştırın.
Çıkış kodunu, `data.outcome` değerini ve `data.online` ile `data.total` sayılarını kontrol edin.
Kısmi bir başlatma 1 çıkış kodunu döndürür. Bağlantı koparsa, yeni bir başlatma isteği
göndermeden önce mevcut durumu okuyun.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Console'da yığının **Uygulamalar** bölümünü açın veya CLI durum çıktısındaki **Apps**
satırlarını okuyun. **İşlem** ve **Sağlık** ayrı sütunlardır: çevrimiçi işlemler
alan adı (domain) kontrollerinden başarısız olmuş olabilir. Yığın sağlık özeti uyarıları,
hataları ve eksik gözlemleri belirtir; ayrıntılar uygulama ve düğüm bilgisini korur.
**Başlatma önkoşulları**, hiçbir şeyi başlatmadan yapılandırmayı ve sağlamayı kontrol eder.
Bkz. [işlem ve sağlık okumaları](./diagnostics.md#process-health-and-start-prerequisites).

Bağımsız dağıtımlar olağan başlatma iş akışını kullanır. Kayıtlı bir HA
kümesinde, daha önce durdurulmuş bir kurulumu kurtaran bir operatör
[doğrulanmış sürümünü sürdürebilir](#resume-installed-applications).

## Onaylı yığın durdurmaları {#confirmed-stack-stops}

Console'da, bir yığın kartından veya detay sayfasından **Review stop…** seçeneğini seçin. Aynı salt okunur envantere izleyiciler `omnitron --json stack stop <project> <stack> --dry-run` komutuyla erişebilir. Her satır düğümü, çalışma zamanı kaydını, uygulamaları ve konteynerleri tanımlar. Kullanılamayan bir sahip veya eksik bir kaynak bağlaması gerekçesiyle birlikte görünür ve onaylamayı engeller. İncelemeyi açmak veya kapatmak otomatik devam ettirmeyi değiştirmez ya da bir durdurma işlemi oluşturmaz.

**Uygulamaları ve altyapıyı** (varsayılan) durdurmayı ya da yığının konteynerlerini koruyarak **yalnızca uygulamaları** durdurmayı seçin. İkincisi için hem inceleme hem de yürütme aşamasında `--keep-infrastructure` seçeneğini kullanın:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operatörler incelenen envanteri Console üzerinden onaylayabilir. Otomasyon için, döndürülen `data.digest` değerini `--review <digest>` ile aynı komuta geçirin. Soğuk çalışma zamanı geçişine hazırlanan yerel yöneticiler ayrıca `--for-runtime <artifact>` (soğuk altyapıyı koruyarak ve yedekleri tutarak) ve `--backup-window-minutes <1-60>` (varsayılan `15`) parametrelerini de geçirebilir. Özet (digest), uygulama/kaynak envanterinin yanı sıra seçilen modu da bağlar. Modu, süreç neslini, tahsisi veya kaynak listesini değiştirmek yeni bir inceleme gerektirir. Sıfır olmayan bir çıkış durumu ve null bir özet, tam etkinin doğrulanamadığı anlamına gelir. Belirsiz bir ağ kesintisinden sonra, onaylanmış durumu `omnitron stack confirm-stop` / `stack confirm-start` ile inceleyin (bkz. [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>`, **herhangi bir durdurma göndermeden önce katılan her düğümde** sahiplik denetimli bir plan hazırlar. Her düğüm özel SQLite günlüğüne bir işlem kimliği, mevcut uygulama nesillerini ve değişmez Docker konteyner kimliklerini kaydeder. Planlar yürütmeden önce on dakika içinde zaman aşımına uğrar. Hazırlık aşaması uygulamaları durdurmaz veya konteynerleri kaldırmaz.

Kabul edildikten sonra denetleyici, otomatik yığın devam ettirmeyi kalıcı olarak devre dışı bırakır. Süreç sahibi, herhangi bir şeyi sonlandırmadan önce ayrı bir yürütme çiti (execution fence) kalıcı hale getirir. Bu çit ayrıca izleyici yeniden başlatmalarını, ölçeklendirmeyi ve otomatik kurtarma başlatmalarını da reddeder. Yalnızca önceki durdurma onaylandıktan sonra açık bir yeni yığın başlatma işlemi bu çiti temizleyebilir.

Varsayılan modda uygulamalar kendi altyapılarından önce sonlandırılır. Altyapı mutabakatı ve halihazırda kabul edilmiş tedarik işlemleri, konteynerlerin düzgün bir şekilde kaldırılmasından önce boşaltılır. Docker birimleri korunur. Başarısız bir süreç çıkışı, o düğümde altyapının kaldırılmasını engeller.

`--keep-infrastructure` kullanıldığında, uygulama sonlandırma ve yürütme çiti aynıdır; ancak mevcut konteynerler, altyapı sahipliği ve uzak hedef envanteri korunur. Seçili sürüm değişmez. Her iki modda da otomatik uygulama devam ettirme devre dışı bırakılır: konteynerleri korumak, bir arka uç veya sahip yeniden başlatmasından sonra uygulamaları yeniden etkinleştirmez. Bakım tamamlandığında açık bir yığın başlatma kullanın. Bu nedenle durdurulmuş bir uygulama yığınının çalışan altyapısı olabilir; `stack runtime` ve altyapı tanılamalarını ayrı ayrı inceleyin. Diğer yığınlar ve düğüm RPC bağlantıları kullanılabilir kalır.

Düğüm, yalnızca süreç sonlandırma, geri çekilen RPC hizmetleri ve istenen altyapı sonucu onaylandıktan sonra kalıcı bir makbuz döndürür: tam durdurma için konteynerlerin yokluğu veya yalnızca uygulama durdurması için aynı korunan konteyner kimlikleri. Korunan konteyner envanterinin değişmesi işlemi onaylanmamış bırakır. Bir işlem kimliğini yeniden denemek makbuzunun mutabakatını sağlar; eski bir makbuz daha sonraki bir uygulama neslini onaylayamaz. Zaman aşımı veya kesilen bağlantı **onaylanmamış** kalır. Bu, uygulamaların durduğu anlamına gelmez ve yalnızca uygulama adı, port veya dizine göre sonlandırma yapan bir geri dönüş (fallback) tetiklemez.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Yanıt `stopOperation` alanını içerir: kimliği, aşaması, taahhüt edilen amacı, düğüm bazlı sonuçları ve tanılama nedenleri. Console, sayfa/arka uç yeniden yüklemesinden sonra dahil olmak üzere aynı kalıcı durumu kullanır. Başarısız bir durdurma, mutabakat için gereken kaynakları korur; yeni bir dağıtım başlatmadan önce bunu tamamlayın. Her kullanıcı durdurması denetim izine başarı veya başarısızlık olarak kaydedilir.

### Kurulu uygulamaları devam ettirme {#resume-installed-applications}

Bir operatör imzalı bir durdurmayı onayladıktan sonra, seçilmiş denetleyici aynı kurulu uygulamaları özgün düğümlerinde devam ettirebilir. Console'da **Resume installed apps** seçeneğini kullanın veya şu komutu çalıştırın:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Her düğüm hala kaynak yığına bağlı olmalı ve durdurulan süreç nesilleri ile doğrulanmış sürüm yapılarını (artifacts) korumalıdır. Durdurma, her düğümün tam işlemini tanımlamalı ve hiçbir konteyneri kaldırmamış olmalıdır. Değişen bir yerleşim, eksik sahip yeteneği, düğüm işlem kimliği olmayan eski bir makbuz veya eksik kurulum kurtarmayı engeller. Eski bir makbuzu değiştirmek için yeni bir durdurmayı inceleyin. Bir uygulamanın farklı bir sürüme veya yapılandırmaya ihtiyacı olduğunda dağıtımı (deployment) kullanın.

Süreç sahibi; doğrulanmış başlatmada uygulama neslini, başlatma yapılandırmasını, manifesti, arşivi ve kurulu dizin ağacını bağlar. Tek başına bir arka uç yükseltmesi eski bir sahip için bu kanıtı yeniden oluşturamaz. Klasik Node uygulamaları 30 saniye içinde IPC üzerinden hazır olduğunu bildirmelidir (örneğin, `process.send?.("ready")`).

Hazırlık aşaması ilk başlatmadan önce her düğümü kontrol eder. Her sahip uygulamalarını bağımlılık sırasına göre devam ettirir. Bir düğüm yalnızca tümünü çevrimiçi gözlemledikten sonra başarıyı onaylar. Sonuç; işlemi, tek tek düğümleri, gözlemlenen uygulamaları, zamanı ve başarısızlık nedenini belirtir. Kaybolan bir onay bildirimi, düğümün kalıcı makbuzunun okunmasını tetikler. Denetleyici ilk belirsiz hedefte dağıtımı durdurur. CLI, kısmi veya onaylanmamış bir sonuç için sıfır olmayan bir çıkış kodu döndürür.

Bağlantı kesildikten sonra kalıcı hale getirilen `resumeOperation` alanını incelemek için yığın durumunu kullanın. Bir gözlem, uygulamaları o andaki haliyle tanımlar. Güncel sağlık durumu için yığının canlı yerleşimlerini ve uygulama tanılamalarını inceleyin. Kısmi bir başlatmadan sonra etkilenen düğümleri inceleyin, ardından başka bir kurtarma denemesinden önce yeni bir durdurmayı inceleyip tamamlayın. Kurtarma işlemi, önceden devre dışı bırakılan otomatik başlatma politikasını yerinde bırakır.

### Mevcut tahsisler ve dağıtım {#existing-allocations-and-rollout}

Oluşturulan düğüm yapılandırmaları `managedOrigin: { project, stack }` ve `infrastructureOwnership: 'controller'` alanlarını taşır. Kaynak yığın, tedarik (provisioning) ve geçişlerin (migrations) sahibidir; oluşturulan yerel tahsis, açıkça çözümlenmiş bağlantıları kullanır ve başka bir altyapı yığını icat etmeden uygulamaları başlatır. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership). Hem uzak denetleyici durdurması hem de oluşturulan bu yerel yığının doğrudan durdurulması, altyapısı dahil olmak üzere aynı kaynağa bağlı protokolü kullanır. Yayınlama, bağlamayı korur ve başka bir yığına ait bir tahsisin üzerine yazmayı reddeder. Mevcut bir bağlanmamış tahsis, açık ve kanıt denetimli bir geçiş gerektirir; yeni bir denetleyici sahipliği asla projenin adından tahmin etmez. Bu protokolden yoksun eski sahipler ve düğümler, onaylı uzak durdurma kullanılabilir hale gelmeden önce yükseltilmelidir. Yalnızca uygulama durdurması için bir alıcının envanterinde/planında ve makbuzunda `keepInfrastructure: true` değerini açıkça onaylaması gerekir. Alanı yok sayan eski bir alıcı, herhangi bir düğüm durdurulmadan önce hazırlık sırasında reddedilir; denetleyici asla sessizce tam durdurmayı ikame etmez. Bu bir otomatik uyumluluk modu değil, bir etkinleştirme ön koşuludur.

Eski `project/deployed/app` ad alanı, bir düğümde proje başına hala bir kaynak yığınını destekler. Aynı düğümdeki eşzamanlı kaynak yığınları, [G09](./release-readiness.md) içindeki kanonik tahsis modeline ihtiyaç duyar; bu sırada çakışma reddedilir. Dağıtım hedefleri, uzak çalışma başlamadan önce kalıcı olarak kaydedilir. Durdurma işlemi, bu günlüğü mevcut bildirimle birleştirir ve kaldırılan hedefleri denetleyici yeniden başlatmaları boyunca korur; yükümlülükler yalnızca her makbuz ve eşleşen bir günlük revizyonu alındıktan sonra temizlenir. Uzak bir bildirimden yerel bir bildirime geçiş bile uzak yükümlülükleri silmez. Bu günlük var olmadan önce yapılan dağıtımlar, denetlenmiş bir başlangıç envanteri gerektirir; kullanılamayan geçmiş kaynaklar açık boşluklar olarak kalır. Katılan her düğümde Docker envanteri okunabilir olmalıdır; kullanılamayan bir Docker daemon'ı boş bir envanter olarak yorumlanmaz. Bu sınırlar, tahsis geçişi ve filo kabulü geçene kadar tam yaşam döngüsü kapısını açık tutar.
