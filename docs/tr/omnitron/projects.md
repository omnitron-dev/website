---
id: "tr/omnitron/projects"
slug: "/tr/docs/omnitron/projects"
title: "Projeler ve yığınlar"
description: "Xec ve Kysera projeleri oluşturun veya kaydedin, tek seferlik komutları çalıştırın ve adlandırılmış ortamlardaki uygulamaları denetleyin."
locale: "tr"
canonicalId: "omnitron/projects"
canonicalSha256: "437292505b634d78"
---

# Projeler ve yığınlar {#projects-and-stacks}

Bir depoyu bir kez kaydedin. Bir proje kendi uygulamalarına ve dahili kütüphanelerine sahip olur;
bir yığın ise adlandırılmış tek bir ortam için uygulamaları, altyapıyı ve yerleşimi seçer.
`local`, `test`, `stage` ve `prod` ayrı projeler değil, sıradan yığın adlarıdır.
Bir yığın tek bir makinede çalışabileceği gibi süreçleri, konteynerleri ve açıkça yapılandırılmış
harici hizmetleri bir arada barındırarak birden fazla düğüme de yayılabilir.

| Sınır | Sahip oldukları | Anlamına gelmeyenler |
| --- | --- | --- |
| Proje | Depo, uygulama tanımları, dahili kütüphaneler, yığın yapılandırmaları | Tek bir sunucu veya tek bir ortam |
| Yığın | Uygulama seçimi, hizmet geçersiz kılmaları, düğümler, dağıtım politikası | Yeni bir proje veya kaynak kodun bir kopyası |
| Yerleşim | Fiziksel bir düğümdeki belirli bir uygulama/hizmet | Tüm yığının sahipliği |
| Hizmet bağlantısı | Bir tüketicinin açık hedefi ve kimlik bilgileri | Sağlayıcıyı dağıtma veya durdurma izni |

Paylaşılan dahili kodları çalışma alanı paketlerinde tutun. Bağımsız olarak sürümlendirilen
kütüphaneleri [Omnitron paket kayıt defterinden](../getting-started/package-registry.md) çekin ve sürümlerini kilitleyin. Geliştirme amaçlı bir çalışma kopyası (checkout),
başka bir deponun dosya sistemine yönelik bir üretim bağımlılığı değil, açıkça tanımlanmış yerel bir geçersiz kılmadır.

## İş yüküne göre proje seçin {#choose-a-project}

Omnitron 0.4.15, **Projeler → Proje oluştur** altında otomasyon, depolama ve denetim için bağımsız seçenekler sunar. İlgili CLI komutunu görmek için aşağıdan bir iş seçin. Her örneği kendi boş dizininde çalıştırın.

:::tabs{label="Tek başına bir proje seçin"}
:::tab{label="Xec" value="xec"}
İsteğe bağlı bir depo kontrolü için Xec kullanın. Başlangıç şablonunda tek bir çalışma zamanı bağımlılığı bulunur: `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Komut, oluşturulan programları Node ile denetler, dosya adlarını yazdırır ve çıkar. Kontrolünüzün yapması gereken işi eklemek için `starter-task.js` dosyasını genişletin.
:::
:::tab{label="Kysera" value="kysera"}
Bir betiğin veri depolaması ve alması gerektiğinde Kysera kullanın. SQLite tüm akışı kendi makinenizde denemenizi sağlar.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Komut `starter.sqlite` içinde `starter_events` tablosunu oluşturur, Kysera yürütücüsü üzerinden bir olay ekler ve onu kimliğiyle (ID) geri okur. Mevcut bir PostgreSQL veya MySQL veritabanı için oluşturma sırasında `--database postgresql` veya `--database mysql` seçeneğini belirleyin ve komutu çalıştırırken `PROJECT_OBSERVATIONS_DATABASE_URL` değerini sağlayın. Örneğin tablo oluşturup satır yazabileceği bir veritabanı kullanın.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Yerel bir kontrolün sonucunu kaydetmek gibi kalıcı bir sonuç bırakması gereken bir iş için ikisini birleştirin.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec programları denetler ve veri komutunu çağırır. Çıktı, kaydedilen olay kimliğini içerir. Her yeni çalıştırmada bir satır yazılır. Manifest dosyası Xec, Kysera yürütücüsü, Kysely ve SQLite sürücüsünü içerir. İş yükünüz gerektirdiğinde rapor sorgularınızı ve zamanlamanızı ekleyin.
:::
:::

Her örnek tamamlanana kadar çalışır ve sıfır yığın bildirir. Bir sürecin çevrimiçi kalması gerekiyorsa düz bir worker için `--service node`, Titan'ın uygulama yaşam döngüsü için ise `--service titan` seçeneğini belirleyin. Omnitron bu durumda bir `dev` yığını tanımlar ve worker'ın hazır olma durumunu izler. Her iki hizmeti de aynı otomasyon ve depolama seçenekleriyle birleştirebilirsiniz.

Görevi denetleyici üzerinden çalıştırmak için `npm run --silent pipeline` komutuyla proje dizininde görev tanımını oluşturun. Oluşturulan README dosyası sizi tam olarak o tanımı kontrol etme, kaydetme, gözden geçirme ve başlatma adımlarından geçirir. Çalıştırma ve çıktısı sistem çalışma alanındaki **Pipelines** altında görünür. İnceleme adımı grafiği ve çalışma dizinini sabitler. Yürütme sırasında, çalıştırma başladığında orada mevcut olan kaynak kod ve bağımlılıklar kullanılır.

[Studio görüşmesi](./studio.md#try-agent-studio), dosya oluşturmadan önce aynı yetenekleri seçmek ve etkilerini incelemek için rehberli bir yol sunar.

## Mevcut bir Xec veya Kysera projesini dahil edin {#bring-an-existing-project}

Yönetmek istediğiniz depodan veya çalışma alanı üyesinden, algılanan paket bildirimlerini inceleyin, yapılandırmayı oluşturun ve ardından dizini kaydedin.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Önizleme, paket manifest dosyalarını ve bildirilen npm, Yarn veya pnpm çalışma alanı üyelerini okur. Yazma işlemi yalnızca boş `apps` ve `stacks` alanlarına sahip `omnitron.config.ts` dosyasını ekler. Mevcut betikleriniz, bağımlılıklarınız, kilit dosyanız ve veritabanınız mevcut yaşam döngülerini korur. Depoda zaten bir yapılandırma varsa onu gözden geçirin ve doğrudan kayıt adımına geçin.

## Tek bir yapılandırmayla başlayın {#start-with-one-configuration}

Uygulamaları kök dizindeki `omnitron.config.ts` dosyasında bir kez tanımlayın ve ortamları
dosyanın `stacks` eşleminde açıklayın. Kök dizini kaydedin, ardından her yerde aynı proje kimliğini kullanın:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Bkz. [yapılandırma](./configuration.md), [altyapı geçersiz kılmaları](./infrastructure.md#stack-level-overrides)
ve [sürüm kabulü](./releases.md). Bir sürümü terfi ettirmek başka bir proje oluşturmaz.

## Büyük bir depoda yapılandırmaları birleştirin {#compose-configurations-in-a-large-repository}

Aynı depo içinde bağımsız olarak sürdürülen bir yapılandırma dizini,
sahibine yığınlar katkıda bulunabilir. Bu dizin proje menüsünde ayrı bir çalışma alanı değil,
bir yapılandırma kaynağı olarak kalır. Her kaynak yığın, sahip olan projede açık ve benzersiz bir ad alır:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console aynı işlemi **Projeler → Yığınları içe aktar** üzerinden sunar. Dizin kayıtlı depo
içinde çözümlenmelidir; sembolik bağlantılar bu sınırın dışına çıkamaz.
Yapılandırılmış ve kullanıcı tarafından oluşturulmuş tüm kaynak yığınları eşleyin. Ad çakışmaları reddedilir.
Yapılandırma çalıştırılabilir proje kodudur: içe aktarılması yönetici düzeyinde bir işlemdir.

Halihazırda kayıtlı bir projenin sahip olduğu bir dizin için yeni bir `project add` komutu,
yığınlarını içe aktarma yönlendirmesiyle reddedilir. Proje ayarları yapılandırma kaynaklarını gösterir;
gezinme **proje → yığın** şeklinde kalır.

## Uygulamaları kesintiye uğratmadan eski bir kaydı birleştirin {#consolidate-an-older-registration-without-interrupting-applications}

Bir depo alt dizini daha önce `sample-research` olarak kaydedilmişse,
mevcut çalışma zamanı kimliğini açıkça bağlayın:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Bu işlem ayrı katalog projesini atomik olarak kaldırır ve yapılandırmasını `sample` projesine atar.
Süreçleri durdurmaz, yeniden başlatmaz veya yeniden adlandırmaz. Otomatik başlatma ayarları, gizli bilgiler (secrets),
kontrol noktaları (checkpoints), günlük/metrik kimlikleri ve mevcut deney kayıtları orijinal ad alanlarını korur.
CLI yığın işlemleri genel adları bu ad alanlarına çözümler.
`omnitron logs sample/research/api` komutu eski adıyla aynı uygulamayı çözümler.
Düşük düzey süreç tanılamaları korunan çalışma zamanı adını göstermeye devam edebilir.

Proje genelindeki günlükler ve metrikler sahip olunan yapılandırma kaynaklarını içerir; tek bir yığının
seçilmesi bunları o kaynağa daraltır. Console, sahip olan proje içinde eski kaydın kaydedilmiş bir
seçimini geri yükler. Altyapı haritası da aynı sahipliği kullanır.

RPC, `expectedRevision` gerektirir; CLI ve Console okudukları katalog revizyonunu sağlar.
Eşzamanlı bir değişiklik, üzerine yazmak yerine işlemi reddeder. Yapılandırma sahipliği ve eski proje
satırının kaldırılması, SQLite içinde FULL eşzamanlı dayanıklılıkla birlikte işlenir.
Kurtarma ve veritabanı yedekleme listelemesi her kaynağı içerir.

Daha yeni geçmişi geri almadan yalnızca sahiplik değişikliğini geri almak için:

```bash
omnitron project configuration detach sample research
```

Bu işlem eski tek başına kaydı geri yükler ve çalışma zamanı durumunu korur.
Bir içe aktarmayı geri almak için eski bir tam daemon veritabanını daha yeni telemetri verilerinin üzerine geri yüklemeyin.
İçe aktarılmış yapılandırmalara sahip bir sahip proje, bunlar ayrılana kadar kaldırılamaz.

## Proje sınırları arasında bir hizmeti yeniden kullanın {#reuse-a-service-across-project-boundaries}

Tüketici bir proje, sağlayıcının yapılandırmasını içe aktarmaz veya yaşam döngüsünü paylaşmaz.
Bir yığının `serviceOverrides.external` alanını kullanarak harici bir hedef bildirin;
tüketici kimlik bilgilerini projenin gizli bilgi (secret) olanakları üzerinden bağlayın.
Sağlayıcı kendi dağıtımından, verilerinden ve erişilebilirliğinden sorumlu olmaya devam eder.
Tüketiciyi durdurmak o sağlayıcıyı durdurmamalı veya verilerini silmemelidir.
Her tüketici yığın için açık bir API/protokol sürümü ve uyumluluk politikasıyla ayrı, en az ayrıcalıklı kimlik bilgileri kullanın.

Günümüzde bu bağlantılar açık uç noktalardır. Harici bir geçersiz kılma, o hizmetin yerel olarak
sağlanmasını devre dışı bırakır; topoloji canlı trafik veya sağlık kanıtını değil, yapılandırma kanıtını raporlar.
Projeler arası sözleşme keşfi, otomatik sağlayıcı seçimi ve tüketici farkındalıklı dağıtım (rollout),
bir uç nokta veya paylaşılan görünen ad tarafından ima edilen izinler değil, gelecekteki kontrol düzlemi yetenekleridir.

İstenen yerleşim, gözlemlenen durum ve kabul edilmiş yürütme arasındaki ayrım için
[topoloji çalışma alanına](./topology.md) ve [dayanıklı kontrol düzlemi sözleşmesine](./resilient-control-plane.md) bakın.

## Tek başına bir yığın başlatmasını doğrulayın {#verify-a-standalone-stack-start}

Geliştirici çalışma kopyası değişirken yerel bir yığını gözden geçirilmiş kod üzerinde tutmak için
[yerel bir sürüm hazırlayın ve seçin](./releases.md#pin-a-local-stack). Seçimi her yığın için kaydedin.
Çalışma dizinleri ve kalıcı verileri kayıtlı projeye bağlı kalır.
Bir çalışma kopyası yolu geliştirme modunun kanıtı değildir: çalışan uygulamanın sürüm kimliğini inceleyin.
Mevcut yığın geneli seçim sınırı ve HMR davranışı için [geliştirme modu ve seçili bir sürüm](./releases.md#development-mode-and-a-selected-release) bölümüne bakın.

Yerel bir yığını başlatmadan önce **Yığınlar → Tanıla** bölümünü açın veya
`omnitron stack diagnose sample local` komutunu çalıştırın. Bu salt okunur denetim, her hizmeti kimin
yönettiğini ve uygulamalar durdurulmuşken hangi önkoşulların doğrulanabileceğini gösterir.

Yığını başlatmayı amaçladığınızda `omnitron --json stack start sample local` komutunu çalıştırın.
Çıkış kodunu, `data.outcome` değerini ve `data.online` ile `data.total` sayılarını kontrol edin.
Kısmi bir başlatma 1 çıkış kodu döndürür. Bağlantı koparsa, başka bir başlatma göndermeden önce
mevcut durumu okuyun.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Console'da yığının **Uygulamalar** bölümünü açın veya CLI durumunda **Uygulamalar** satırlarını okuyun.
**Süreç** ve **Sağlık** ayrı sütunlardır: çevrimiçi süreçlerin alan (domain) kontrolleri başarısız olmuş olabilir.
Yığın sağlık özeti uyarıları, hataları ve eksik gözlemleri belirtir; ayrıntılar ise uygulamayı ve düğümü korur.
**Başlatma önkoşulları**, hiçbir şey başlatmadan yapılandırmayı ve sağlamayı (provisioning) denetler.
Bkz. [süreç ve sağlık okumaları](./diagnostics.md#process-health-and-start-prerequisites).

Tek başına dağıtımlar olağan başlatma iş akışını kullanır. Kayıtlı bir HA kümesinde,
daha önce durdurulmuş bir kurulumu kurtaran bir operatör [doğrulanmış sürümünü sürdürebilir](#resume-installed-applications).

## Onaylı yığın durdurmaları {#confirmed-stack-stops}

Console'da bir yığın kartında veya detay sayfasında **Durdurmayı incele…** seçeneğini belirleyin. Aynı salt okunur envantere görüntüleyiciler `omnitron --json stack stop <project> <stack> --dry-run` komutuyla erişebilir. Her satır düğümü, çalışma zamanı kaydını, uygulamaları ve konteynerleri tanımlar. Kullanılamayan bir sahip veya eksik bir kaynak bağlaması nedenini belirterek görünür ve onaylamayı engeller. İncelemeyi açmak veya kapatmak otomatik sürdürmeyi değiştirmez ya da bir durdurma işlemi oluşturmaz.

**Uygulamaları ve altyapıyı** (varsayılan) durdurmayı ya da yığının konteynerlerini koruyarak **yalnızca uygulamaları** durdurmayı seçin. İkincisi için hem inceleme hem de yürütme sırasında `--keep-infrastructure` bayrağını kullanın:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operatörler incelenen envanteri Console'da onaylayabilir. Otomasyon için, döndürülen `data.digest` değerini `--review <digest>` ile aynı komuta iletin. Soğuk çalışma zamanı geçişi hazırlayan yerel yöneticiler ayrıca `--for-runtime <artifact>` (soğuk altyapıyı koruyarak ve yedekleri tutarak) ve `--backup-window-minutes <1-60>` (varsayılan `15`) parametrelerini de iletebilir. Özet (digest), uygulama/kaynak envanterinin yanı sıra seçilen modu da bağlar. Modun, süreç neslinin, tahsisin veya kaynak listesinin değiştirilmesi yeni bir inceleme gerektirir. Sıfırdan farklı bir çıkış durumu ve null özet, tam etkinin doğrulanamadığı anlamına gelir. Belirsiz bir ağ kesintisinden sonra genel, yerel veya `--keep-infrastructure` durdurma durumunu `omnitron stack status <project> <stack>` ile (`stopOperation` alanını kontrol ederek) inceleyin. Uzak **tam** durdurmalar için (`--keep-infrastructure` olmadan) durumu `omnitron stack confirm-stop <project> <stack> --operation <uuid> --source-node <id> --source-host <host>` ile; kayıtlı alıcılardaki seçili değişmez sürümler için ise başlatmaları `omnitron stack confirm-start <project> <stack> --release <id> --manifest <sha256> --node-id <id>` ile onaylayın (bkz. [CLI](./cli.md#recover-a-lost-reply)).

`omnitron stack stop <project> <stack>` komutu, **herhangi bir durdurma göndermeden önce katılan her düğümde** sahipliği doğrulanmış bir plan hazırlar. Her düğüm, özel SQLite günlüğüne bir işlem kimliği, mevcut uygulama nesillerini ve değişmez Docker konteyner kimliklerini kaydeder. Planlar yürütülmeden önce on dakika içinde zaman aşımına uğrar. Hazırlık aşaması uygulamaları durdurmaz veya konteynerleri kaldırmaz.

Kabul edildikten sonra denetleyici, otomatik yığın sürdürmeyi kalıcı olarak devre dışı bırakır. Süreç sahibi, herhangi bir şeyi sonlandırmadan önce ayrı bir yürütme bariyeri (execution fence) kalıcı hale getirir. Bu bariyer ayrıca izleyici yeniden başlatmalarını, ölçeklendirmeyi ve otomatik kurtarma başlatmalarını da reddeder. Yalnızca önceki durdurma onaylandıktan sonra açıkça başlatılan yeni bir yığın başlatma işlemi bu bariyeri temizleyebilir.

Varsayılan modda uygulamalar altyapılarından önce sonlandırılır. Düzgün konteyner kaldırma işleminden önce altyapı mutabakatı ve halihazırda kabul edilmiş tedarik işlemleri tamamlanır. Docker birimleri korunur. Başarısız bir süreç çıkışı, o düğümdeki altyapının kaldırılmasını engeller.

`--keep-infrastructure` ile uygulama sonlandırma ve yürütme bariyeri aynıdır, ancak mevcut konteynerler, altyapı sahipliği ve uzak hedef envanteri korunur. Seçilen sürüm değişmez. Her iki modda da otomatik uygulama sürdürme devre dışı bırakılır: konteynerlerin korunması, bir arka uç veya sahip yeniden başlatmasının ardından uygulamaları tekrar etkinleştirmez. Bakım tamamlandığında açık bir yığın başlatma işlemi kullanın. Bu nedenle durdurulmuş bir uygulama yığınının çalışan bir altyapısı olabilir; `stack runtime` çıktısını ve altyapı tanılamalarını ayrı ayrı inceleyin. Diğer yığınlar ve düğüm RPC bağlantıları kullanılabilir kalır.

Düğüm; yalnızca süreç sonlandırma, geri çekilen RPC servisleri ve istenen altyapı sonucu onaylandıktan sonra kalıcı bir alındı döndürür: tam durdurma için konteynerlerin yokluğu, yalnızca uygulama durdurması için ise korunan aynı konteyner kimlikleri. Korunan konteyner envanterindeki bir değişiklik, işlemi onaylanmamış bırakır. Bir işlem kimliğini yeniden denemek alındısını mutabık kılar; eski bir alındı sonraki bir uygulama neslini onaylayamaz. Zaman aşımı veya bağlantı kaybı **onaylanmamış** olarak kalır. Bu durum uygulamaların durduğu anlamına gelmez ve yalın uygulama adı, port veya dizine göre sonlandırma yapan bir geri dönüş mekanizmasını tetiklemez.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Yanıt `stopOperation` nesnesini içerir: kimliği, aşaması, taahhüt edilen niyeti, düğüm bazlı sonuçları ve tanılama nedenleri. Console, sayfa veya arka uç yeniden yüklendikten sonra bile aynı kalıcı durumu kullanır. Başarısız bir durdurma, mutabakat için gereken kaynakları korur; yeni bir dağıtım başlatmadan önce bunu tamamlayın. Her kullanıcı durdurması, denetim izine başarı veya başarısızlık kaydı düşer.

### Kurulu uygulamaları sürdür {#resume-installed-applications}

Bir operatör imzalı bir durdurmayı onayladıktan sonra, seçilen denetleyici aynı kurulu uygulamaları özgün düğümlerinde yeniden sürdürebilir. Console'da **Kurulu uygulamaları sürdür** seçeneğini kullanın veya şu komutu çalıştırın:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Her düğüm hala kaynak yığına bağlı olmalı ve durdurulan süreç nesilleri ile doğrulanmış sürüm yapılarını korumalıdır. Durdurma işlemi her düğümün tam işlemini tanımlamalı ve hiçbir konteyneri kaldırmamış olmalıdır. Değişmiş bir yerleşim, eksik sahip yeteneği, düğüm işlem kimliği içermeyen eski bir alındı veya eksik bir kurulum kurtarmayı engeller. Eski bir alındıyı değiştirmek için yeni bir durdurma incelemesi yapın. Bir uygulamanın farklı bir sürüme veya yapılandırmaya ihtiyacı olduğunda dağıtım (deployment) kullanın.

Süreç sahibi, doğrulanmış başlatma sırasında uygulama neslini, başlatma yapılandırmasını, manifesti, arşivi ve kurulu dizin ağacını birbirine bağlar. Tek başına bir arka uç yükseltmesi eski bir sahip için bu kanıtı yeniden oluşturamaz. Klasik Node uygulamaları 30 saniye içinde IPC üzerinden hazır olduğunu bildirmelidir (örneğin, `process.send?.("ready")`).

Hazırlık aşaması ilk başlatmadan önce her düğümü kontrol eder. Her sahip uygulamalarını bağımlılık sırasına göre sürdürür. Bir düğüm yalnızca tümünün çevrimiçi olduğunu gözlemledikten sonra başarıyı onaylar. Sonuç; işlemi, tekil düğümleri, gözlemlenen uygulamaları, zamanı ve başarısızlık nedenini tanımlar. Kaybolan bir onay mesajı, düğümün kalıcı alındısının okunmasını tetikler. Denetleyici ilk belirsiz hedefte dağıtımı durdurur. CLI, kısmi veya onaylanmamış bir sonuç için sıfırdan farklı bir çıkış kodu döndürür.

Bağlantı kesildikten sonra kalıcı hale getirilen `resumeOperation` durumunu incelemek için yığın durumunu kullanın. Bir gözlem, uygulamaların o andaki durumunu açıklar. Güncel sağlık durumu için yığının canlı yerleşimlerini ve uygulama tanılamalarını inceleyin. Kısmi bir başlatmadan sonra etkilenen düğümleri inceleyin, ardından başka bir kurtarma girişiminden önce yeni bir durdurmayı gözden geçirip tamamlayın. Kurtarma işlemi, daha önce devre dışı bırakılmış otomatik başlatma ilkesini olduğu gibi bırakır.

### Mevcut tahsisler ve yaygınlaştırma {#existing-allocations-and-rollout}

Oluşturulan düğüm yapılandırmaları `managedOrigin: { project, stack }` ve `infrastructureOwnership: 'controller'` alanlarını taşır. Tedarik ve geçişlerin sahibi kaynak yığındır; oluşturulan yerel tahsis açıkça çözümlenmiş bağlantıları kullanır ve başka bir altyapı yığını icat etmeden uygulamaları başlatır. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership). Hem uzak denetleyici durdurması hem de oluşturulan o yerel yığının doğrudan durdurulması, altyapısı dahil olmak üzere aynı kaynağa bağlı protokolü kullanır. Yayınlama işlemi bu bağlamayı korur ve başka bir yığına ait bir tahsisin üzerine yazmayı reddeder. Mevcut bir bağlanmamış tahsis, açık ve kanıtla doğrulanmış bir geçiş gerektirir; yeni bir denetleyici sahipliği asla projenin adından tahmin etmez. Onaylı uzak durdurmanın kullanılabilmesi için bu protokolden yoksun eski sahiplerin ve düğümlerin yükseltilmesi gerekir. Yalnızca uygulama durdurması için bir alıcı, envanterinde/planında ve alındısında `keepInfrastructure: true` değerini açıkça onaylamalıdır. Bu alanı yok sayan eski bir alıcı, herhangi bir düğüm durdurulmadan önce hazırlık aşamasında reddedilir; denetleyici asla sessizce tam durdurmaya geçiş yapmaz. Bu bir otomatik uyumluluk modu değil, bir etkinleştirme ön koşuludur.

Eski `project/deployed/app` ad alanı, bir düğümde proje başına hala bir kaynak yığınını desteklemektedir. Aynı düğümdeki eşzamanlı kaynak yığınları, [G09](./release-readiness.md) belgesindeki kanonik tahsis modeline ihtiyaç duyar; bu arada çakışmalar reddedilir. Dağıtım hedefleri uzak çalışma başlamadan önce kalıcı olarak kaydedilir. Durdurma işlemi, bu günlüğü mevcut bildirimle birleştirir ve kaldırılan hedefleri denetleyici yeniden başlatmaları boyunca korur; yükümlülükler yalnızca her alındı ve eşleşen bir günlük revizyonundan sonra temizlenir. Uzak bir bildirimden yerel bir bildirime geçiş bile uzak yükümlülükleri silmez. Bu günlük var olmadan önce yapılan dağıtımlar, denetlenmiş bir başlangıç envanteri gerektirir; erişilemeyen geçmiş kaynaklar açık boşluklar olarak kalır. Katılan her düğümde Docker envanteri okunabilir olmalıdır; kullanılamayan bir Docker arka plan programı (daemon) boş bir envanter olarak yorumlanmaz. Bu sınırlar, tahsis geçişi ve filo kabulü başarılı olana kadar tam yaşam döngüsü kapısını açık tutar.
