---
id: "tr/omnitron/projects"
slug: "/tr/docs/omnitron/projects"
title: "Projeler ve yığınlar"
description: "Xec ve Kysera projeleri oluşturun veya kaydedin, tek seferlik komutları çalıştırın ve adlandırılmış ortamlardaki uygulamaları denetleyin."
locale: "tr"
canonicalId: "omnitron/projects"
canonicalSha256: "771661463b5c590e"
---

# Projeler ve yığınlar {#projects-and-stacks}

Bir depoyu yalnızca bir kez kaydedin. Bir proje kendi uygulamalarının ve dahili kütüphanelerinin sahibidir;
bir yığın ise adlandırılmış tek bir ortam için uygulamaları, altyapıyı ve yerleşimi seçer.
`local`, `test`, `stage` ve `prod` ayrı projeler değil, sıradan yığın adlarıdır.
Bir yığın tek bir makinede çalışabilir veya süreçleri, konteynerleri
ve açıkça yapılandırılmış harici servisleri bir arada kullanarak birden fazla düğüme yayılabilir.

| Sınır | Sahip olduğu | Anlamına gelmediği |
| --- | --- | --- |
| Proje | Depo, uygulama tanımları, dahili kütüphaneler, yığın yapılandırmaları | Tek bir sunucu veya tek bir ortam |
| Yığın | Uygulama seçimi, servis geçersiz kılmaları, düğümler, dağıtım politikası | Yeni bir proje veya kaynak kodun bir kopyası |
| Yerleşim | Fiziksel bir düğümdeki belirli bir uygulama/servis | Tüm yığının sahipliği |
| Servis bağlantısı | Bir tüketicinin açık hedefi ve kimlik bilgileri | Sağlayıcıyı dağıtma veya durdurma izni |

Paylaşılan dahili kodu çalışma alanı paketlerinde tutun. Bağımsız olarak sürümlenen kütüphaneleri
[Omnitron paket kayıt defterinden](../getting-started/package-registry.md) çekin ve sürümlerini kilitleyin. Geliştirme amaçlı bir yerel kopya (checkout),
başka bir deponun dosya sistemine yönelik bir üretim bağımlılığı değil, açık bir yerel geçersiz kılmadır.

## İş yüküne göre proje seçin {#choose-a-project}

Omnitron 0.4.15, **Projeler → Proje oluştur** bölümünde otomasyon, depolama ve denetim için bağımsız seçenekler sunar. İlgili CLI komutunu görmek için aşağıdan bir iş seçin. Her örneği kendi boş dizininde çalıştırın.

:::tabs{label="Bağımsız bir proje seçin"}
:::tab{label="Xec" value="xec"}
İsteğe bağlı bir depo kontrolü için Xec kullanın. Başlangıç şablonunun tek bir çalışma zamanı bağımlılığı vardır: `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Komut, oluşturulan programları Node ile kontrol eder, dosya adlarını yazdırır ve çıkış yapar. `starter-task.js` dosyasını kontrolünüzün yapması gereken işlerle genişletin.
:::
:::tab{label="Kysera" value="kysera"}
Bir betiğin veri depolaması ve geri okuması gerektiğinde Kysera kullanın. SQLite, tüm akışı kendi makinenizde denemenizi sağlar.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Komut, `starter.sqlite` içinde `starter_events` tablosunu oluşturur, Kysera yürütücüsü üzerinden bir olay ekler ve kimliğine göre geri okur. Mevcut bir PostgreSQL veya MySQL veritabanı için oluşturma sırasında `--database postgresql` veya `--database mysql` seçin ve komutu çalıştırırken `PROJECT_OBSERVATIONS_DATABASE_URL` değerini sağlayın. Örneğin bir tablo oluşturabileceği ve bir satır yazabileceği bir veritabanı kullanın.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Yerel bir kontrolün sonucunu kaydetmek gibi kalıcı bir sonuç bırakması gereken işler için ikisini birleştirin.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec programları kontrol eder ve veri komutunu çağırır. Çıktı, kaydedilen olay kimliğini içerir. Her yeni çağrı bir satır yazar. Bildirim dosyası Xec, Kysera yürütücüsü, Kysely ve SQLite sürücüsünü içerir. İş yükünüz gerektirdiğinde rapor sorgularınızı ve zamanlamanızı ekleyin.
:::
:::

Her örnek tamamlanana kadar çalışır ve sıfır yığın tanımlar. Bir sürecin çevrimiçi kalması gerekiyorsa, sade bir çalışan için `--service node` veya Titan'ın uygulama yaşam döngüsü için `--service titan` seçeneğini belirleyin. Bu durumda Omnitron bir `dev` yığını tanımlar ve çalışanın hazırlık durumunu gözlemler. Her iki servisi de aynı otomasyon ve depolama seçenekleriyle birleştirebilirsiniz.

Görevi denetleyici üzerinden yönetmek için proje dizininde `npm run --silent pipeline` komutuyla tanımını oluşturun. Oluşturulan README dosyası sizi tam olarak bu tanımı kontrol etme, kaydetme, gözden geçirme ve başlatma adımlarından geçirir. Çalıştırması ve çıktısı sistem çalışma alanında **Pipelines** altında görünür. Gözden geçirme adımı grafiği ve çalışma dizinini sabitler. Yürütme sırasında çalıştırma başladığında orada bulunan kaynak kod ve bağımlılıklar kullanılır.

[Studio görüşmesi](./studio.md#try-agent-studio), dosyaları oluşturmadan önce aynı yetenekleri seçmenin ve etkilerini incelemenin rehberli bir yolunu sunar.

## Mevcut bir Xec veya Kysera projesini dahil etme {#bring-an-existing-project}

Yönetmek istediğiniz depodan veya çalışma alanı üyesinden, algılanan paket bildirimlerini inceleyin, yapılandırmayı oluşturun ve ardından dizini kaydedin.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Önizleme, paket bildirimlerini ve tanımlı npm, Yarn veya pnpm çalışma alanı üyelerini okur. Yazma işlemi yalnızca boş `apps` ve `stacks` alanlarına sahip `omnitron.config.ts` dosyasını ekler. Mevcut betikleriniz, bağımlılıklarınız, kilit dosyanız ve veritabanınız mevcut yaşam döngüsünü korur. Depoda zaten bir yapılandırma varsa, bunu gözden geçirin ve doğrudan kayıt adımına geçin.

## Tek bir yapılandırmayla başlayın {#start-with-one-configuration}

Uygulamaları kök `omnitron.config.ts` dosyasında bir kez tanımlayın ve ortamları
bu dosyadaki `stacks` eşlemesinde açıklayın. Kök dizini kaydedin, ardından her yerde aynı proje kimliğini kullanın:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Bkz. [yapılandırma](./configuration.md), [altyapı geçersiz kılmaları](./infrastructure.md#stack-level-overrides)
ve [sürüm kabulü](./releases.md). Bir sürümü terfi ettirmek başka bir proje oluşturmaz.

## Büyük bir depoda yapılandırmaları birleştirme {#compose-configurations-in-a-large-repository}

Aynı depo içinde bağımsız olarak sürdürülen bir yapılandırma dizini, sahibi olan projeye
yığınlar ekleyebilir. Bu dizin proje menüsünde ayrı bir çalışma alanı değil, bir
yapılandırma kaynağı olarak kalır. Her kaynak yığın, sahip projede açık ve benzersiz
bir ad alır:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console aynı işlemi **Projeler → Yığınları içe aktar** üzerinden sunar. Dizin,
kayıtlı depo içinde çözümlenmelidir; sembolik bağlantılar bu sınırın dışına çıkamaz.
Yapılandırılmış ve kullanıcı tarafından oluşturulmuş tüm kaynak yığınları eşleyin. Ad çakışması reddedilir.
Yapılandırma, çalıştırılabilir proje kodudur: içe aktarılması bir yönetici işlemidir.

Zaten kayıtlı bir projeye ait olan bir dizin için yeni bir `project add` işlemi,
yığınlarını içe aktarma yönlendirmesiyle reddedilir. Proje ayarları yapılandırma kaynaklarını gösterir;
gezinme yapısı **proje → yığın** şeklinde kalır.

## Uygulamaları kesintiye uğratmadan eski bir kaydı birleştirme {#consolidate-an-older-registration-without-interrupting-applications}

Bir depo alt dizini daha önce `sample-research` olarak kaydedilmişse,
mevcut çalışma zamanı kimliğini açıkça bağlayın:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Bu işlem ayrı katalog projesini atomik olarak kaldırır ve yapılandırmasını
`sample` projesine atar. Süreçleri durdurmaz, yeniden başlatmaz veya yeniden adlandırmaz. Otomatik başlatma ayarları, gizli anahtarlar,
kontrol noktaları, günlük/metrik kimlikleri ve mevcut deney kayıtları
orijinal ad alanlarını korur. CLI yığın işlemleri genel adları bu ad alanlarına çözümler.
`omnitron logs sample/research/api` komutu, eski adıyla aynı uygulamayı çözümler.
Düşük seviyeli süreç tanılamaları yine de korunan çalışma zamanı adını görüntüleyebilir.

Proje genelindeki günlükler ve metrikler sahip olunan yapılandırma kaynaklarını içerir; tek bir yığın
seçmek bunları o kaynakla daraltır. Console, eski kaydın kaydedilmiş bir seçimini
sahip proje içinde geri yükler. Altyapı haritası da aynı sahipliği kullanır.

RPC, `expectedRevision` gerektirir; CLI ve Console okudukları katalog revizyonunu
sağlar. Eşzamanlı bir değişiklik, üzerine yazmak yerine işlemi reddeder. Yapılandırma
sahipliği ve eski proje satırının kaldırılması, SQLite'ta FULL senkron dayanıklılık ile
birlikte işlenir. Kurtarma ve veritabanı yedekleme listelemesi her kaynağı içerir.

Daha yeni geçmişi geri almadan yalnızca sahiplik değişikliğini geri almak için:

```bash
omnitron project configuration detach sample research
```

Bu işlem eski bağımsız kaydı geri yükler ve çalışma zamanı durumunu korur.
Bir içe aktarmayı geri almak için daha yeni telemetri verilerinin üzerine eski bir tam daemon veritabanını geri yüklemeyin.
İçe aktarılmış yapılandırmalara sahip bir sahip proje, bunlar ayrılana kadar kaldırılamaz.

## Proje sınırları ötesinde bir servisi yeniden kullanma {#reuse-a-service-across-project-boundaries}

Tüketici bir proje, sağlayıcının yapılandırmasını içe aktarmaz veya yaşam döngüsünü paylaşmaz.
Bir yığının `serviceOverrides.external` alanını kullanarak harici bir hedef bildirin; tüketici
kimlik bilgilerini projenin gizli bilgi olanakları üzerinden bağlayın. Sağlayıcı kendi
dağıtımından, verilerinden ve erişilebilirliğinden sorumlu olmaya devam eder. Tüketiciyi durdurmak
o sağlayıcıyı durdurmamalı veya verilerini silmemelidir. Açık bir API/protokol sürümü ve uyumluluk politikasıyla birlikte
her tüketici yığın için ayrı, en az ayrıcalıklı kimlik bilgileri kullanın.

Bugün bu bağlantılar açık uç noktalardır. Harici bir geçersiz kılma, o servisin yerel olarak
sağlanmasını devre dışı bırakır; topoloji canlı trafik veya sağlık kanıtını değil, yapılandırma
kanıtını raporlar. Projeler arası sözleşme keşfi, otomatik sağlayıcı seçimi ve tüketici
farkındalıklı dağıtım gelecekteki kontrol düzlemi yetenekleridir; bir uç nokta veya paylaşılan
bir görünen ad tarafından ima edilen izinler değildir.

İstenen yerleşim, gözlemlenen durum ve kabul edilen yürütme arasındaki ayrım için
[topoloji çalışma alanına](./topology.md) ve
[dayanıklı kontrol düzlemi sözleşmesine](./resilient-control-plane.md) bakın.


## Bağımsız bir yığının başlatılmasını doğrulama {#verify-a-standalone-stack-start}

Geliştiricinin yerel kopyası değişirken yerel bir yığını gözden geçirilmiş kod üzerinde tutmak için
[yerel bir sürüm hazırlayın ve seçin](./releases.md#pin-a-local-stack). Seçimi her yığın için
kaydedin. Çalışma dizinleri ve kalıcı verileri kayıtlı projeye bağlı kalır.
Bir yerel kopya yolu geliştirme modunun kanıtı değildir: çalışan uygulamanın sürüm
kimliğini inceleyin. Mevcut yığın geneli seçim sınırı ve HMR davranışı için
[geliştirme modu ve seçilen sürüm](./releases.md#development-mode-and-a-selected-release) bölümüne bakın.

Yerel bir yığını başlatmadan önce **Yığınlar → Tanıla** bölümünü açın veya
`omnitron stack diagnose sample local` komutunu çalıştırın. Bu salt okunur kontrol, her servisi
kimin yönettiğini ve uygulamalar durdurulmuşken hangi önkoşulların doğrulanabileceğini gösterir.

Yığını başlatmak istediğinizde `omnitron --json stack start sample local` komutunu çalıştırın.
Çıkış kodunu, `data.outcome` değerini ve `data.online` ile `data.total` sayılarını kontrol edin.
Kısmi bir başlatma 1 çıkış kodu döndürür. Bağlantı kesilirse, yeni bir başlatma isteği
göndermeden önce mevcut durumu okuyun.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Console'da yığının **Uygulamalar** bölümünü açın veya CLI durum çıktısındaki **Apps** satırlarını
okuyun. **Process** ve **Health** ayrı sütunlardır: çevrimiçi süreçlerin alan
kontrolleri başarısız olmuş olabilir. Yığın sağlık özeti uyarıları, hataları ve eksik
gözlemleri belirtir; detay görünümü uygulamayı ve düğümü korur. **Başlatma önkoşulları**,
hiçbir şeyi başlatmadan yapılandırmayı ve kaynak sağlamayı kontrol eder. Bkz. [süreç ve sağlık okumaları](./diagnostics.md#process-health-and-start-prerequisites).

Bağımsız dağıtımlar olağan başlatma iş akışını kullanır. Kayıtlı bir HA kümesinde,
daha önce durdurulmuş bir kurulumu kurtaran bir operatör
[doğrulanmış sürümünü sürdürebilir](#resume-installed-applications).

## Onaylı yığın durdurmaları {#confirmed-stack-stops}

Console'da bir yığın kartından veya ayrıntı sayfasından **Durdurmayı incele…** seçeneğini seçin. Aynı salt okunur envantere izleyiciler `omnitron --json stack stop <project> <stack> --dry-run` komutuyla da erişebilir. Her satır düğümü, çalışma zamanı kaydını, uygulamaları ve kapsayıcıları tanımlar. Erişilemeyen bir sahip veya eksik bir kaynak bağlaması nedeni ile birlikte görünür ve onaylamayı engeller. İncelemeyi açmak veya kapatmak otomatik devam ettirmeyi değiştirmez ya da bir durdurma işlemi oluşturmaz.

Yığının kapsayıcılarını koruyarak **uygulamaları ve altyapıyı** (varsayılan) mı yoksa **yalnızca uygulamaları** mı durduracağınızı seçin. İkincisi için hem inceleme hem de yürütme aşamasında `--keep-infrastructure` seçeneğini kullanın:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operatörler incelenen envanteri Console'da onaylayabilir. Otomasyon için döndürülen `data.digest` değerini `--review <digest>` ile aynı komuta iletin. Soğuk çalışma zamanı geçişi hazırlayan yerel yöneticiler ayrıca `--for-runtime <artifact>` (soğuk altyapıyı koruyup yedekleri tutar) ve `--backup-window-minutes <1-60>` (varsayılan `15`) seçeneklerini de geçirebilir. Özet (digest), uygulama/kaynak envanterinin yanı sıra seçilen modu da bağlar. Modun, süreç neslinin, tahsisin veya kaynak listesinin değiştirilmesi yeni bir inceleme gerektirir. Sıfır olmayan bir çıkış durumu ve null bir özet, tam etkinin doğrulanamadığı anlamına gelir. Belirsiz bir ağ kesintisinden sonra genel, yerel veya `--keep-infrastructure` durdurma durumunu `omnitron stack status <project> <stack>` ile (`stopOperation` alanını kontrol ederek) inceleyin. Uzak **tam** durdurmalar (`--keep-infrastructure` olmadan) için durumu `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>` ile doğrulayın; kayıtlı alıcılardaki seçili değişmez sürümler için başlatmaları `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` ile doğrulayın (bkz. [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` komutu **herhangi bir durdurma göndermeden önce katılan her düğümde** sahiplik denetimli bir plan hazırlar. Her düğüm kendi özel SQLite günlüğüne bir işlem kimliği, geçerli uygulama nesillerini ve değişmez Docker kapsayıcı kimliklerini kaydeder. Planlar yürütmeden önce on dakika içinde geçerliliğini yitirir. Hazırlık aşaması uygulamaları durdurmaz veya kapsayıcıları kaldırmaz.

Plan kabul edildikten sonra denetleyici otomatik yığın devam ettirmeyi kalıcı olarak devre dışı bırakır. Süreç sahibi, herhangi bir şeyi sonlandırmadan önce ayrı bir yürütme bariyeri (execution fence) kaydeder. Bu bariyer aynı zamanda izleyici (watcher) yeniden başlatmalarını, ölçeklendirmeyi ve otomatik kurtarma başlatmalarını da reddeder. Bariyer yalnızca önceki durdurma onaylandıktan sonra açıkça yapılan yeni bir yığın başlatmasıyla temizlenebilir.

Varsayılan modda uygulamalar altyapılarından önce sonlandırılır. Kapsayıcıların düzgün şekilde kaldırılmasından önce altyapı mutabakatı ve halihazırda kabul edilmiş tedarik işlemleri tamamlanarak boşaltılır. Docker birimleri (volume) korunur. Başarısız bir süreç çıkışı, o düğümde altyapının kaldırılmasını engeller.

`--keep-infrastructure` seçeneğiyle uygulama sonlandırma ve yürütme bariyeri aynıdır, ancak mevcut kapsayıcılar, altyapı sahipliği ve uzak hedef envanteri korunur. Seçilen sürüm değişmez. Otomatik uygulama devam ettirme her iki modda da devre dışı bırakılır: kapsayıcıların korunması bir arka uç veya sahip yeniden başlatmasından sonra uygulamaları yeniden etkinleştirmez. Bakım tamamlandığında açıkça bir yığın başlatması kullanın. Bu nedenle durdurulmuş bir uygulama yığınının çalışan bir altyapısı olabilir; `stack runtime` ve altyapı tanılama bilgilerini ayrı ayrı inceleyin. Diğer yığınlar ve düğüm RPC bağlantıları kullanılabilir durumda kalır.

Düğüm yalnızca süreç sonlandırma, geri çekilen RPC servisleri ve istenen altyapı sonucu doğrulandıktan sonra kalıcı bir alındı (receipt) döndürür: tam durdurma için kapsayıcıların bulunmaması veya yalnızca uygulamalar durdurması için aynı korunan kapsayıcı kimliklerinin mevcut olması. Değişmiş bir korunan kapsayıcı envanteri işlemi onaylanmamış bırakır. Bir işlem kimliğini yeniden denemek alındısının mutabakatını sağlar; eski bir alındı daha sonraki bir uygulama neslini onaylayamaz. Zaman aşımı veya kopan bağlantı **onaylanmamış** olarak kalır. Bu, uygulamaların durduğu anlamına gelmez ve yalnızca uygulama adı, port veya dizine göre sonlandırma yapan bir geri dönüş mekanizmasını tetiklemez.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Yanıt `stopOperation` nesnesini içerir: kimliği, aşaması, onaylanmış amacı, düğüm bazlı sonuçları ve tanılama nedenleri. Console, sayfa veya arka uç yeniden yüklemesinden sonra dahil olmak üzere aynı kalıcı durumu kullanır. Başarısız bir durdurma, mutabakat için gereken kaynakları korur; yeni bir dağıtım başlatmadan önce bunu tamamlayın. Her kullanıcı durdurması denetim izine başarı veya başarısızlık olarak kaydedilir.

### Kurulu uygulamaları devam ettirme {#resume-installed-applications}

Bir operatör imzalı bir durdurmayı onayladıktan sonra, seçilen denetleyici aynı kurulu uygulamaları özgün düğümlerinde devam ettirebilir. Console'da **Kurulu uygulamaları devam ettir** seçeneğini kullanın veya şunu çalıştırın:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Her düğüm hâlâ kaynak yığına bağlı olmalı, durdurulmuş süreç nesillerini ve doğrulanmış sürüm yapıtlarını (artifact) korumalıdır. Durdurma işlemi her düğümün tam işlemini tanımlamalı ve hiçbir kapsayıcıyı kaldırmamış olmalıdır. Değişmiş bir yerleşim, eksik sahip yeteneği, düğüm işlem kimliği olmayan eski bir alındı veya eksik kurulum kurtarmayı engeller. Eski bir alındıyı değiştirmek için yeni bir durdurmayı inceleyin. Bir uygulamanın farklı bir sürüme veya yapılandırmaya ihtiyacı olduğunda dağıtım (deployment) kullanın.

Süreç sahibi, doğrulanmış başlatma sırasında uygulama neslini, başlatma yapılandırmasını, manifesti, arşivi ve kurulu dizin ağacını birbirine bağlar. Yalnızca bir arka uç yükseltmesi eski bir sahip için bu kanıtı yeniden oluşturamaz. Klasik Node uygulamaları 30 saniye içinde IPC üzerinden hazır olduklarını bildirmelidir (örneğin, `process.send?.("ready")`).

Hazırlık aşaması ilk başlatmadan önce her düğümü denetler. Her sahip uygulamalarını bağımlılık sırasına göre devam ettirir. Bir düğüm yalnızca hepsini çevrimiçi olarak gözlemledikten sonra başarıyı onaylar. Sonuç; işlemi, tekil düğümleri, gözlemlenen uygulamaları, zamanı ve başarısızlık nedenini tanımlar. Kaybolan bir bildirim düğümün kalıcı alındısının okunmasını tetikler. Denetleyici ilk belirsiz hedefte dağıtımı durdurur. CLI, kısmi veya onaylanmamış bir sonuç için sıfır olmayan bir çıkış kodu döndürür.

Bağlantı kesintisinden sonra kalıcı `resumeOperation` durumunu incelemek için yığın durumunu (stack status) kullanın. Bir gözlem uygulamaları o anki durumuyla tanımlar. Güncel sağlık durumu için yığının canlı yerleşimlerini ve uygulama tanılama bilgilerini inceleyin. Kısmi bir başlatmadan sonra etkilenen düğümleri inceleyin, ardından başka bir kurtarma denemesinden önce yeni bir durdurmayı inceleyip tamamlayın. Kurtarma işlemi, önceden devre dışı bırakılmış otomatik başlatma ilkesini olduğu gibi bırakır.

### Mevcut tahsisler ve yaygınlaştırma {#existing-allocations-and-rollout}

Oluşturulan düğüm yapılandırmaları `managedOrigin: { project, stack }` ve `infrastructureOwnership: 'controller'` alanlarını taşır. Kaynak yığın tedarik (provisioning) ve geçiş (migration) işlemlerinin sahibidir; oluşturulan yerel tahsis açıkça çözümlenmiş bağlantıları kullanır ve başka bir altyapı yığını icat etmeden uygulamaları başlatır. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership). Hem uzak denetleyici durdurması hem de oluşturulan o yerel yığının doğrudan durdurulması, altyapısı dahil olmak üzere aynı kaynağa bağlı protokolü kullanır. Yayınlama bağlamayı korur ve başka bir yığına ait bir tahsisin üzerine yazmayı reddeder. Mevcut bir bağlanmamış tahsis açık, kanıt denetimli bir geçiş gerektirir; yeni bir denetleyici sahipliği asla projenin adından tahmin etmez. Bu protokole sahip olmayan eski sahipler ve düğümler, onaylı uzak durdurma kullanılabilmeden önce yükseltilmelidir. Bir alıcı, yalnızca uygulamalar durdurması için envanter/planında ve alındısında `keepInfrastructure: true` değerini açıkça onaylamalıdır. Bu alanı yok sayan eski bir alıcı, herhangi bir düğüm durdurulmadan önce hazırlık aşamasında reddedilir; denetleyici bunun yerine asla sessizce tam durdurma uygulamaz. Bu otomatik bir uyumluluk modu değil, bir etkinleştirme ön koşuludur.

Eski `project/deployed/app` ad alanı hâlâ bir düğümde proje başına bir kaynak yığınını destekler. Aynı düğümdeki eşzamanlı kaynak yığınları [G09](./release-readiness.md) belgesindeki kurallı tahsis modelini gerektirir; bu sırada çakışmalar reddedilir. Dağıtım hedefleri uzak çalışma başlamadan önce kalıcı olarak kaydedilir. Durdurma işlemi bu günlüğü geçerli bildirimle birleştirir ve kaldırılan hedefleri denetleyici yeniden başlatmaları boyunca korur; yükümlülükler yalnızca her alındı ve eşleşen bir günlük revizyonu alındıktan sonra temizlenir. Uzak bildirimden yerel bildirime geçilmesi bile uzak yükümlülükleri silmez. Bu günlük var olmadan önce yapılan dağıtımlar denetlenmiş bir başlangıç envanteri gerektirir; erişilemeyen geçmiş kaynaklar açık boşluklar olarak kalır. Docker envanteri katılan her düğümde okunabilir olmalıdır; erişilemeyen bir Docker arka plan programı (daemon) boş bir envanter olarak yorumlanmaz. Linux kullanıcı yöneticisi konaklarındaki uzak yığınlar için `omnitron stack maintenance --user-hold` yalnızca yığının seçili uzak sürümüne ve kayıtlı alıcısına sabitlenir (bkz. [Linux sistem dağıtımı](./cluster.md#linux-system-delivery)) ve denetleyicinin varsayılan özel deposundaki onaylı uzak dağıtımlar, iki yenileme onaylandıktan sonra geri almayı (rollback) koruyarak başvurulmayan eski uygulama arşivlerini otomatik olarak kullanımdan kaldırır (bkz. [onay sonrası arşivlerin kullanımdan kaldırılması](./releases.md#post-confirmation-archive-retirement)). Bu sınırlar, tahsis geçişi ve filo kabulü geçene kadar tam yaşam döngüsü kapısını açık tutar.
