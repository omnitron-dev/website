---
id: "tr/omnitron/projects"
slug: "/tr/docs/omnitron/projects"
title: "Projeler ve yığınlar"
description: "Xec ve Kysera projeleri oluşturun veya kaydedin, tek seferlik komutları çalıştırın ve adlandırılmış ortamlardaki uygulamaları denetleyin."
locale: "tr"
canonicalId: "omnitron/projects"
canonicalSha256: "e3f00ddaa7514bb3"
---

# Projeler ve yığınlar {#projects-and-stacks}

Bir depoyu bir kez kaydedin. Proje kendi uygulamalarının ve dahili kütüphanelerinin sahibidir;
yığın ise adlandırılmış tek bir ortam için uygulamaları, altyapıyı ve yerleşimi seçer.
`local`, `test`, `stage` ve `prod` ayrı projeler değil, sıradan yığın adlarıdır.
Bir yığın tek bir makinede çalışabilir veya süreçleri, konteynerleri ve açıkça
yapılandırılmış harici servisleri bir arada kullanarak birden fazla düğüme yayılabilir.

| Sınır | Sahip oldukları | İma etmedikleri |
| --- | --- | --- |
| Proje | Depo, uygulama tanımları, dahili kütüphaneler, yığın yapılandırmaları | Tek bir sunucu veya tek bir ortam |
| Yığın | Uygulama seçimi, servis geçersiz kılmaları, düğümler, dağıtım politikası | Yeni bir proje veya kaynak kodun bir kopyası |
| Yerleşim | Fiziksel bir düğümdeki belirli bir uygulama/servis | Tüm yığının sahipliği |
| Servis bağlantısı | Bir tüketicinin açık hedefi ve kimlik bilgileri | Sağlayıcıyı dağıtma veya durdurma izni |

Paylaşılan dahili kodu çalışma alanı paketlerinde tutun. Bağımsız olarak sürümlenen
kütüphaneleri [Omnitron paket kayıt defterinden](../getting-started/package-registry.md) getirin ve sürümlerini kilitleyin.
Bir geliştirme kopyası (checkout), başka bir deponun dosya sistemine yönelik bir üretim bağımlılığı değil,
açık bir yerel geçersiz kılmadır.

## İş yüküne göre bir proje seçin {#choose-a-project}

Omnitron 0.4.15, **Projeler → Proje oluştur** altında otomasyon, depolama ve denetim için bağımsız seçenekler sunar. İlgili CLI komutunu görmek için aşağıdan bir iş seçin. Her örneği kendi boş dizininde çalıştırın.

:::tabs{label="Bağımsız bir proje seçin"}
:::tab{label="Xec" value="xec"}
İsteğe bağlı bir depo denetimi için Xec kullanın. Başlangıç şablonunun tek bir çalışma zamanı bağımlılığı vardır: `@xec-sh/core`.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

Komut oluşturulan programları Node ile denetler, dosya adlarını yazdırır ve çıkar. Denetiminizin gerçekleştirmesi gereken işi `starter-task.js` dosyasına ekleyin.
:::
:::tab{label="Kysera" value="kysera"}
Bir betiğin veri depolaması ve getirmesi gerektiğinde Kysera kullanın. SQLite tüm akışı kendi makinenizde denemenize olanak tanır.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

Komut `starter.sqlite` içinde `starter_events` tablosunu oluşturur, Kysera yürütücüsü aracılığıyla bir olay ekler ve bunu kimliğine (ID) göre geri okur. Mevcut bir PostgreSQL veya MySQL veritabanı için oluşturma sırasında `--database postgresql` veya `--database mysql` seçeneğini seçin ve komutu çalıştırırken `PROJECT_OBSERVATIONS_DATABASE_URL` değerini sağlayın. Örneğin tablo oluşturabileceği ve satır yazabileceği bir veritabanı kullanın.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
Yerel bir denetimin sonucunu kaydetmek gibi kalıcı bir sonuç bırakması gereken bir iş için bunları birleştirin.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec programları denetler ve veri komutunu çağırır. Çıktı, kaydedilen olay kimliğini içerir. Her yeni çağrı bir satır yazar. Manifest; Xec, Kysera yürütücüsü, Kysely ve SQLite sürücüsünü içerir. İş yükünüz gerektirdiğinde rapor sorgularınızı ve zamanlamanızı ekleyin.
:::
:::

Her örnek tamamlanana kadar çalışır ve hiç yığın bildirmez. Bir sürecin çevrimiçi kalması gerekiyorsa, yalın bir çalışan (worker) için `--service node` veya Titan'ın uygulama yaşam döngüsü için `--service titan` seçeneğini seçin. Omnitron bu durumda bir `dev` yığını tanımlar ve çalışanın hazır olma durumunu gözlemler. Her iki servisi de aynı otomasyon ve depolama seçenekleriyle birleştirebilirsiniz.

Görevi denetleyici üzerinden çalıştırmak için proje dizininde `npm run --silent pipeline` ile tanımını oluşturun. Oluşturulan README dosyası, tam olarak o tanımı denetleme, kaydetme, inceleme ve başlatma adımlarında size rehberlik eder. Çalıştırması ve çıktısı sistem çalışma alanındaki **Pipelines** altında görünür. İnceleme, grafiği ve çalışma dizinini sabitler. Yürütme, çalıştırma başladığında orada bulunan kaynak kodu ve bağımlılıkları kullanır.

[Studio görüşmesi](./studio.md#try-agent-studio), dosyaları oluşturmadan önce aynı yetenekleri seçmek ve etkilerini incelemek için rehberli bir yol sunar.

## Mevcut bir Xec veya Kysera projesini dahil etme {#bring-an-existing-project}

Yönetmek istediğiniz depodan veya çalışma alanı üyesinden, algılanan paket bildirimlerini inceleyin, yapılandırmayı oluşturun ve ardından dizini kaydedin.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

Önizleme, paket manifestlerini ve tanımlanmış npm, Yarn veya pnpm çalışma alanı üyelerini okur. Yazma işlemi yalnızca boş `apps` ve `stacks` alanlarına sahip `omnitron.config.ts` dosyasını ekler. Mevcut betikleriniz, bağımlılıklarınız, kilit dosyanız ve veritabanınız mevcut yaşam döngüsünü korur. Depoda zaten bir yapılandırma varsa, bunu inceleyin ve doğrudan kayıt işlemine geçin.

## Tek bir yapılandırmayla başlayın {#start-with-one-configuration}

Uygulamaları kök `omnitron.config.ts` dosyasında bir kez tanımlayın ve ortamları
bu dosyanın `stacks` eşlemesinde açıklayın. Kök dizini kaydedin, ardından her yerde aynı proje kimliğini kullanın:

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

Bkz. [yapılandırma](./configuration.md), [altyapı geçersiz kılmaları](./infrastructure.md#stack-level-overrides)
ve [sürüm kabulü](./releases.md). Bir sürümü yükseltmek (promote) başka bir proje oluşturmaz.

## Büyük bir depoda yapılandırmaları birleştirme {#compose-configurations-in-a-large-repository}

Aynı depo içinde bağımsız olarak sürdürülen bir yapılandırma dizini, sahibine yığınlar (stacks)
sağlayabilir. Bu dizin proje menüsünde ayrı bir çalışma alanı değil, bir yapılandırma
kaynağı olarak kalır. Her kaynak yığın, sahip projede açık ve benzersiz bir ad alır:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console aynı işlemi **Projeler → Yığınları içe aktar** üzerinden sunar. Dizin,
kayıtlı depo içinde çözümlenmelidir; sembolik bağlantılar (symlinks) bu sınırın dışına çıkamaz.
Yapılandırılmış ve kullanıcı tarafından oluşturulmuş tüm kaynak yığınları eşleyin. Ad çakışması reddedilir.
Yapılandırma, çalıştırılabilir proje kodudur: içe aktarılması bir yönetici işlemidir.

Zaten kayıtlı bir projeye ait olan bir dizin için yeni bir `project add` işlemi,
yığınlarını içe aktarma yönlendirmesiyle reddedilir. Proje ayarları yapılandırma kaynaklarını gösterir;
gezinme **proje → yığın** şeklinde kalır.

## Uygulamaları kesintiye uğratmadan eski bir kaydı birleştirme {#consolidate-an-older-registration-without-interrupting-applications}

Bir depo alt dizini daha önce `sample-research` olarak kaydedilmişse, mevcut çalışma
zamanı kimliğini açıkça bağlayın:

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

Bu işlem ayrı katalog projesini atomik olarak kaldırır ve yapılandırmasını `sample` projesine
atar. Süreçleri durdurmaz, yeniden başlatmaz veya yeniden adlandırmaz. Otomatik başlatma ayarları,
gizli bilgiler (secrets), kontrol noktaları (checkpoints), günlük/metrik kimlikleri ve mevcut
deney kayıtları orijinal ad alanlarını korur. CLI yığın işlemleri genel adları bu ad alanlarına çözümler.
`omnitron logs sample/research/api`, önceki adıyla aynı uygulamayı çözümler.
Düşük düzeyli süreç tanılamaları korunan çalışma zamanı adını göstermeye devam edebilir.

Proje genelindeki günlükler ve metrikler, sahip olunan yapılandırma kaynaklarını içerir; tek bir
yığın seçmek bunları o kaynakla daraltır. Console, eski kaydın kaydedilmiş bir seçimini
sahip projenin içinde geri yükler. Altyapı haritası da aynı sahipliği kullanır.

RPC, `expectedRevision` gerektirir; CLI ve Console okudukları katalog revizyonunu
sağlar. Eşzamanlı bir değişiklik, üzerine yazmak yerine işlemi reddeder. Yapılandırma
sahipliği ve eski proje satırının kaldırılması, SQLite içinde FULL senkron dayanıklılıkla
birlikte işlenir (commit). Kurtarma ve veritabanı yedekleme listelemesi her kaynağı içerir.

Daha yeni geçmişi geri almadan yalnızca sahiplik değişikliğini geri almak için:

```bash
omnitron project configuration detach sample research
```

Bu işlem eski bağımsız kaydı geri yükler ve çalışma zamanı durumunu korur.
Bir içe aktarmayı geri almak için daha yeni telemetrinin üzerine eski bir tam daemon veritabanı geri yüklemeyin.
İçe aktarılmış yapılandırmalara sahip bir sahip proje, bunlar ayrılana kadar kaldırılamaz.

## Bir servisi proje sınırları ötesinde yeniden kullanma {#reuse-a-service-across-project-boundaries}

Tüketici bir proje, sağlayıcının yapılandırmasını içe aktarmaz veya yaşam döngüsünü paylaşmaz.
Bir yığının `serviceOverrides.external` alanını kullanarak harici bir hedef bildirin; tüketici kimlik
bilgilerini projenin gizli bilgi (secret) olanakları aracılığıyla bağlayın. Sağlayıcı, kendi dağıtımından,
verilerinden ve erişilebilirliğinden sorumlu olmaya devam eder. Tüketiciyi durdurmak o sağlayıcıyı
durdurmamalı veya verilerini silmemelidir. Her tüketici yığın için açık bir API/protokol sürümü
ve uyumluluk politikasıyla birlikte ayrı, en az ayrıcalıklı kimlik bilgileri kullanın.

Günümüzde bu bağlantılar açık uç noktalardır. Harici bir geçersiz kılma, o servisin yerel
sağlamasını (provisioning) devre dışı bırakır; topoloji, canlı trafik veya sağlık kanıtı değil,
yapılandırma kanıtı bildirir. Projeler arası sözleşme keşfi, otomatik sağlayıcı seçimi ve
tüketiciye duyarlı dağıtım (rollout) gelecekteki kontrol düzlemi yetenekleridir; bir uç nokta
veya paylaşılan bir görünen ad tarafından ima edilen izinler değildir.

İstenen yerleşim, gözlemlenen durum ve kabul edilen yürütme arasındaki ayrım için
[topoloji çalışma alanına](./topology.md) ve
[dayanıklı kontrol düzlemi sözleşmesine](./resilient-control-plane.md) bakın.


## Bağımsız bir yığın başlatmasını doğrulama {#verify-a-standalone-stack-start}

Geliştirici kopyası değişirken yerel bir yığını incelenmiş kod üzerinde tutmak için
[yerel bir sürüm hazırlayın ve seçin](./releases.md#pin-a-local-stack). Her yığın için
seçimi kaydedin. Çalışma dizinleri ve kalıcı verileri kayıtlı projeye bağlı kalır.
Bir kopya (checkout) yolu geliştirme modunun kanıtı değildir: çalışan uygulamanın sürüm
kimliğini inceleyin. Mevcut yığın genelindeki seçim sınırı ve HMR davranışı için
[geliştirme modu ve seçili sürüm](./releases.md#development-mode-and-a-selected-release) bölümüne bakın.

Yerel bir yığını başlatmadan önce **Yığınlar → Tanıla** bölümünü açın veya
`omnitron stack diagnose sample local` komutunu çalıştırın. Bu salt okunur denetim, her servisi
kimin yönettiğini ve uygulamalar durdurulmuşken hangi ön koşulların doğrulanabileceğini gösterir.

Yığını başlatmayı amaçladığınızda `omnitron --json stack start sample local` komutunu çalıştırın.
Çıkış kodunu, `data.outcome` değerini ve `data.online` ile `data.total` sayılarını kontrol edin.
Kısmi bir başlatma, 1 çıkış kodunu döndürür. Bağlantı koparsa, başka bir başlatma
göndermeden önce mevcut durumu okuyun.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Console'da yığının **Uygulamalar** bölümünü açın veya CLI durumunda **Apps** satırlarını
okuyun. **Süreç** ve **Sağlık** ayrı sütunlardır: çevrimiçi süreçler alan denetimlerinden
başarısız olmuş olabilir. Yığın sağlık özeti uyarıları, hataları ve eksik gözlemleri belirler;
ayrıntılar uygulamayı ve düğümü korur. **Başlatma ön koşulları**, hiçbir şey başlatmadan
yapılandırmayı ve sağlamayı denetler. Bkz. [süreç ve sağlık okumaları](./diagnostics.md#process-health-and-start-prerequisites).

Bağımsız dağıtımlar sıradan başlatma iş akışını kullanır. Kayıtlı bir HA kümesinde,
daha önce durdurulmuş bir kurulumu kurtaran bir operatör
[doğrulanmış sürümünü sürdürebilir](#resume-installed-applications).

## Onaylı yığın durdurmaları {#confirmed-stack-stops}

Console'da bir yığın kartından veya detay sayfasından **Durdurmayı incele…** seçeneğini seçin. Aynı salt okunur envantere izleyiciler de `omnitron --json stack stop <project> <stack> --dry-run` komutuyla erişebilir. Her satır düğümü, çalışma zamanı kaydını, uygulamaları ve konteynerleri tanımlar. Kullanılamayan bir sahip veya eksik bir kaynak bağlaması nedeni ile birlikte görünür ve onaylamayı engeller. İncelemeyi açmak veya kapatmak otomatik sürdürmeyi değiştirmez ya da bir durdurma işlemi oluşturmaz.

Yığının konteynerlerini koruyarak **uygulamaları ve altyapıyı** (varsayılan) mı yoksa **yalnızca uygulamaları** mı durduracağınızı seçin. İkincisi için hem inceleme hem de yürütme aşamasında `--keep-infrastructure` bayrağını kullanın:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

Operatörler incelenen envanteri Console üzerinden onaylayabilir. Otomasyon için, döndürülen `data.digest` değerini `--review <digest>` ile aynı komuta geçirin. Özet (digest), hem seçilen modu hem de uygulama/kaynak envanterini bağlar. Modu, süreç neslini, tahsisi veya kaynak listesini değiştirmek yeni bir inceleme gerektirir. Sıfır olmayan bir çıkış durumu ve null bir özet, tam etkinin doğrulanamadığı anlamına gelir.

`omnitron stack stop <project> <stack>` komutu, **herhangi bir durdurma sinyali göndermeden önce katılımcı her düğümde** sahiplik denetimli bir plan hazırlar. Her düğüm, özel SQLite günlüğüne bir işlem kimliği, mevcut uygulama nesillerini ve değişmez Docker konteyner kimliklerini kaydeder. Planlar yürütme öncesinde on dakika içinde geçerliliğini yitirir. Hazırlık aşaması uygulamaları durdurmaz veya konteynerleri kaldırmaz.

Kabul edildikten sonra denetleyici, otomatik yığın sürdürmeyi kalıcı olarak devre dışı bırakır. Süreç sahibi, herhangi bir şeyi sonlandırmadan önce ayrı bir yürütme çiti (execution fence) kalıcı hale getirir. Bu çit; izleyici yeniden başlatmalarını, ölçeklendirmeyi ve otomatik kurtarma başlatmalarını da reddeder. Yalnızca önceki durdurma onaylandıktan sonra açıkça başlatılan yeni bir yığın başlatma işlemi bu çiti temizleyebilir.

Varsayılan modda uygulamalar kendi altyapılarından önce sonlandırılır. Altyapı mutabakatı ve halihazırda kabul edilmiş tedarik işlemleri, konteynerlerin zarif bir şekilde kaldırılmasından önce boşaltılır. Docker birimleri (volumes) korunur. Başarısız bir süreç çıkışı, o düğümdeki altyapının kaldırılmasını engeller.

`--keep-infrastructure` kullanıldığında uygulama sonlandırma ve yürütme çiti aynıdır, ancak mevcut konteynerler, altyapı sahipliği ve uzak hedef envanteri korunur. Seçilen sürüm değişmez. Otomatik uygulama sürdürme her iki modda da devre dışı bırakılır: konteynerleri korumak, bir arka uç veya sahip yeniden başlatmasından sonra uygulamaları yeniden etkinleştirmez. Bakım tamamlandığında açık bir yığın başlatma işlemi kullanın. Bu nedenle durdurulmuş bir uygulama yığınının çalışan bir altyapısı olabilir; `stack runtime` ve altyapı tanılamalarını ayrı ayrı inceleyin. Diğer yığınlar ve düğüm RPC bağlantıları kullanılabilir durumda kalır.

Düğüm; yalnızca süreç sonlandırma, geri çekilen RPC servisleri ve istenen altyapı sonucu onaylandıktan sonra kalıcı bir makbuz (receipt) döndürür: tam durdurma için konteynerlerin yokluğu veya yalnızca uygulama durdurması için aynı korunan konteyner kimlikleri. Değişmiş bir korunan konteyner envanteri işlemi onaylanmamış bırakır. Bir işlem kimliğini yeniden denemek makbuzunun mutabakatını sağlar; eski bir makbuz daha sonraki bir uygulama neslini onaylayamaz. Zaman aşımı veya kesilen bir bağlantı **onaylanmamış** olarak kalır. Bu durum uygulamaların durduğu anlamına gelmez ve yalın uygulama adına, porta veya dizine göre süreç sonlandıran bir yedek mekanizmayı tetiklemez.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

Yanıt `stopOperation` alanını içerir: kimliği, aşaması, taahhüt edilen amacı, düğüm bazındaki sonuçları ve tanılama nedenleri. Console, sayfa veya arka uç yeniden yüklemelerinden sonra dahil olmak üzere aynı kalıcı durumu kullanır. Başarısız bir durdurma, mutabakat için gereken kaynakları korur; yeni bir dağıtım başlatmadan önce bunu tamamlayın. Her kullanıcı durdurma işlemi, denetim kaydına başarı veya başarısızlık bilgisini işler.

### Kurulu uygulamaları sürdürme {#resume-installed-applications}

Bir operatör imzalı bir durdurmayı onayladıktan sonra, seçilen denetleyici aynı kurulu uygulamaları orijinal düğümlerinde sürdürebilir. Console'da **Kurulu uygulamaları sürdür** seçeneğini kullanın veya şu komutu çalıştırın:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

Her düğüm hala kaynak yığına bağlı olmalı ve durdurulmuş süreç nesilleri ile doğrulanmış sürüm yapıtlarını (artifacts) korumalıdır. Durdurma işlemi her düğümün tam işlemini tanımlamalı ve hiçbir konteyneri kaldırmamış olmalıdır. Değişmiş bir yerleşim, eksik sahip yeteneği, düğüm işlem kimliği içermeyen eski bir makbuz veya eksik bir kurulum kurtarmayı engeller. Eski bir makbuzu değiştirmek için yeni bir durdurmayı inceleyin. Bir uygulamanın farklı bir sürüme veya yapılandırmaya ihtiyacı olduğunda dağıtım (deployment) kullanın.

Süreç sahibi, doğrulanmış başlatma sırasında uygulama neslini, başlatma yapılandırmasını, manifestoyu, arşivi ve kurulu dizin ağacını birbirine bağlar. Tek başına bir arka uç yükseltmesi, eski bir sahip için bu kanıtı yeniden oluşturamaz. Klasik Node uygulamaları, hazır olma durumunu 30 saniye içinde IPC üzerinden bildirmelidir (örneğin, `process.send?.("ready")`).

Hazırlık aşaması ilk başlatmadan önce her düğümü denetler. Her sahip, uygulamalarını bağımlılık sırasına göre sürdürür. Bir düğüm yalnızca tümünü çevrimiçi olarak gözlemledikten sonra başarıyı onaylar. Sonuç; işlemi, tekil düğümleri, gözlemlenen uygulamaları, zamanı ve başarısızlık nedenini tanımlar. Kayıp bir onay bildirimi, düğümün kalıcı makbuzunun okunmasını tetikler. Denetleyici, ilk belirsiz hedefte dağıtımı durdurur. CLI, kısmi veya onaylanmamış bir sonuç için sıfır olmayan bir çıkış kodu döndürür.

Bir bağlantı kesintisinden sonra kalıcı hale getirilmiş `resumeOperation` kaydını incelemek için yığın durumunu kullanın. Bir gözlem, uygulamaların o andaki durumunu tanımlar. Güncel sağlık durumu için yığının canlı yerleşimlerini ve uygulama tanılamalarını inceleyin. Kısmi bir başlatmanın ardından etkilenen düğümleri inceleyin, ardından başka bir kurtarma girişiminden önce yeni bir durdurmayı inceleyip tamamlayın. Kurtarma işlemi, daha önce devre dışı bırakılmış olan otomatik başlatma politikasını yerinde bırakır.

### Mevcut tahsisler ve kullanıma sunma {#existing-allocations-and-rollout}

Üretilen düğüm yapılandırmaları `managedOrigin: { project, stack }` ve `infrastructureOwnership: 'controller'` alanlarını taşır. Kaynak yığın, tedarik ve taşıma (migration) işlemlerinin sahibidir; üretilen yerel tahsis, açıkça çözümlenmiş bağlantıları kullanır ve başka bir altyapı yığını icat etmeden uygulamaları başlatır. Bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership). Hem uzak denetleyici durdurması hem de üretilen bu yerel yığının doğrudan durdurulması, altyapısı dahil olmak üzere aynı kaynağa bağlı protokolü kullanır. Yayınlama işlemi bu bağlamayı korur ve başka bir yığına ait bir tahsisin üzerine yazmayı reddeder. Mevcut bir bağlanmamış tahsis, açık ve kanıt denetimli bir taşıma gerektirir; yeni bir denetleyici hiçbir zaman proje adından sahiplik tahmini yapmaz. Bu protokolden yoksun eski sahipler ve düğümler, onaylı uzak durdurma kullanılabilir olmadan önce yükseltilmelidir. Yalnızca uygulama durdurması için bir alıcı, envanterinde/planında ve makbuzunda `keepInfrastructure: true` değerini açıkça onaylamalıdır. Bu alanı yok sayan eski bir alıcı, herhangi bir düğüm durdurulmadan önce hazırlık aşamasında reddedilir; denetleyici hiçbir zaman sessizce tam durdurma ile ikame etmez. Bu bir otomatik uyumluluk modu değil, bir etkinleştirme ön koşuludur.

Eski `project/deployed/app` ad alanı, bir düğüm üzerinde proje başına hala bir kaynak yığını destekler. Aynı düğüm üzerindeki eşzamanlı kaynak yığınları [G09](./release-readiness.md) içindeki kanonik tahsis modeline ihtiyaç duyar; bu sırada çakışmalar reddedilir. Dağıtım hedefleri, uzak çalışma başlamadan önce kalıcı olarak kaydedilir. Durdurma işlemi, bu günlüğü mevcut bildirimle birleştirir ve kaldırılan hedefleri denetleyici yeniden başlatmaları boyunca korur; yükümlülükler yalnızca her makbuz ve eşleşen bir günlük revizyonu alındıktan sonra temizlenir. Uzak bildirimden yerel bildirime yapılan bir değişiklik bile uzak yükümlülükleri silmez. Bu günlük var olmadan önce yapılan dağıtımlar, denetlenmiş bir başlangıç envanteri gerektirir; erişilemeyen geçmiş kaynaklar açık boşluklar olarak kalır. Docker envanteri her katılımcı düğümde okunabilir olmalıdır; erişilemeyen bir Docker daemon'ı boş bir envanter olarak yorumlanmaz. Bu sınırlar, tahsis taşıması ve filo kabulü geçene kadar tam yaşam döngüsü kapısını açık tutar.
