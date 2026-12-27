---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Komutları göreve göre arayın, bir incelemenin neleri yetkilendirdiğini inceleyin ve ilgili operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "4b96cc98377b8b22"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili dosyadır (binary). Yönetim komutları
`~/.omnitron/daemon.sock` üzerinden Netron RPC kullanır. Yerel derleme,
yapılandırma ve geçiş (migration) komutları CLI sürecinde çalışır;
uygulama geçişleri çalışan bir daemon olmadan da yürütülebilir.

Kurulumunuzdaki seçenekleri kontrol etmek için `omnitron <group> <command> --help` komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx) takip eder. Bazı komutlar yayımlanmış bir pakettekinden daha yeni bir denetleyici (controller) gerektirir.

## Çalışan bir düğümü kontrol etme {#check-a-running-node}

Salt okunur kontrollerle başlayın. `edge` yerine listeden bir ad yazın.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Neyi bilmek istiyorsunuz? | Nereye bakmalısınız? |
| --- | --- |
| İsteği hangi kod gönderdi? | Uzak bir istekte bile CLI sürümü komutu çalıştıran makineye aittir. |
| Tüm düğüm güncellendi mi? | Her backend, owner ve guardian satırındaki paket ve Git commit bilgisini karşılaştırın. Bir backend devri diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC** değerini, gözlemin yaşını ve sahip dönemini (owner epoch) kontrol edin. |
| Çalışan bir uygulamanın neden PID'si yok? | Bir grupta birden fazla süreç olabilir. Terminalinizi genişletin ve adları, durumları ve PID'leri için girintili süreç satırlarını okuyun. Tire işareti o satır için PID sağlanmadığı anlamına gelir. |
| Uygulama istekleri sunmaya hazır mı? | Sağlık ve sürüm (release) onayı için `omnitron stack status <project> <stack>` komutunu kullanın. Çevrimiçi bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Eski eşler (peer) bir sürümü veya alt süreçleri atlayabilir. `not reported` değerini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteğinde bulunun ve döndürülen rolleri ve uygulama nesillerini (generation) inceleyin.

## Tek bir yığını inceleme {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu
oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır.
Oluşan komutu hedeflediğiniz denetleyiciye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin, bir anlık görüntü ile başlayın, ardından aynı süreçlerin iki sağlıklı
gözlemi için bekleyin. `reports` ve `dev` değerlerini kendi projeniz ve yığınınızla değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında yeni bir süreç devreye girebilir.
CLI her sürecin neslini (generation), PID'sini ve yeniden başlatma sayısını; sürüm,
başlatma ve altyapı kanıtlarıyla birlikte kontrol eder. Bir kimlik değişikliği
yeni bir gözlem çifti başlatır. Zaman aşımı yığına dokunmadan bırakır.

Bir ön koşul eksikse, başlatmaya karar vermeden önce [planlanan değişiklikleri inceleyin](#stack-management).
Uzak bir aktarım için işlemi [dağıtım kaydıyla](#trace-a-deployment) karşılaştırın.
Ayrıca [Console'da aynı kapsamı kontrol edebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam Değişkeni                 | Etki                                                                                     |
| ----------------------------------------- | ---------------------------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Makine tarafından okunabilir JSON; döndürücüleri (spinner) ve stillendirmeyi gizler     |
| `--version`                               | CLI sürümünü yazdırır                                                                    |
| `--help`                                  | Komut bazlı yardım                                                                       |

`--json` seçeneğini destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }`
sonucu döndürür; hatalar stderr üzerinde `{ "ok": false, "error": ... }` kullanır. Makine çıktısı
açık bir eylem sözleşmesidir. Desteklemeyen komutlar bayrağı **eylemlerini yüklemeden veya
yürütmeden önce** `2` çıkış kodu, `JSON_OUTPUT_UNSUPPORTED` kodu ve
`outcome: "not-started"` ile reddeder; önce işlemi gerçekleştirip sonra çıktısından
şikayet etmezler. Bu durum `OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar (alias) için de geçerlidir.

Sonuç döndürmeden sonlanan bildirilmiş bir JSON komutu
`JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi tamamlanmış
olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar çıkış yapmadan önce
çıktılarını doğrular ve stdout ile stderr akışlarını boşaltır; böylece büyük günlük (log)
dışa aktarımları başka bir sürece yönlendirildiğinde (pipe) eksiksiz kalır. Hem JSON sonucunu hem de çıkış durumunu kontrol edin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ---- | -------- |
| **Daemon yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değişimi** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Denetleyici derlemeleri** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Sürüm kabulü** | `stack check-release <project> <stack> <id>` |
| **Geliştirme SDK'sı** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proje** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topoloji** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Yığın** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Uygulama yaşam döngüsü** | `start`, `stop`, `restart`, `reload` |
| **Bilgi** | `list` (takma ad `ls`), `status`, `config`, `init` |
| **İzleme** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Ölçeklendirme** | `scale` |
| **Tanılama** | `doctor`, `inspect`, `exec`, `env` |
| **Veritabanı şeması** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Uzak (Remote)** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Filo (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, [Linux sistem teslimi](./cluster.md#linux-system-delivery), [ağ geçidi hazırlığı](./releases.md#prepare-gateway) |
| **Küme (Cluster)** | `cluster status`, `cluster step-down` |
| **Gizli diziler (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Dağıtım** | `deploy app`, `deploy build`, `rollback` |
| **Altyapı** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **İş hatları (Pipelines)** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Yedekleme** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Düğümler** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Erişim** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Web uygulaması** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Bilgi tabanı** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topoloji çalışma alanı {#topology-workspace}

`omnitron topology refresh <project> [stack]`, uygulamaları başlatmadan önyükleme (bootstrap) bağımlılık
bildirimlerini özel SQLite veritabanına açıkça yakalar. Yönetici (admin) yetkisi gerektirir,
sınırlandırılmış ayrı okuyucu süreçler kullanır ve son başarılı üst veriyi korurken
uygulama bazlı hataları döndürür. Grafik okumaları izleyiciler (viewer) için erişilebilir kalır.
Uygulama veya bağımlılık yeniden derlemelerinden sonra yenileyin; kaynak/yakalama zamanlarını ve
kapsam uyarılarını `project topology` veya `topology show` ile inceleyin.

Bağımsız olarak sahip olunan yerel bir yığın için hazırlanmış bir adayın bildirimlerini
okumak amacıyla `omnitron topology refresh <project> <stack> --release <id>` komutunu kullanın.
Yönetici bunları önceki sürüm çalışırken yakalayabilir. Bkz.
[yerel sürüm hazırlığı](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>`, yapılandırılmış, hedeflenen ve gözlemlenen
yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>` revizyon
korumalı bir taslak kaydeder; `plan` bunu doğrular; `apply <project> <stack> <plan-id>`
bu hedefi kabul eder. Kabul işlemi yürütülebilir yapılandırmayı değiştirmez veya bir geçiş
(migration) çalıştırmaz. Bkz. [topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı geçişleri {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts` dosyasını
kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça daemon veritabanını seçer.
`up --dry-run` önizleme yapar, `up --to NAME` bir önek seçer ve `down --steps N` bir soneki
geri alır. Bütünlük bilinmediğinde veya uyuşmadığında `verify` 2 koduyla çıkar. Doğrudan `up` ve
`down` bağımsız (standalone) bir kurulum gerektirir. Kümelenmiş bir denetleyici şema değişikliği için
incelenmiş backend şema iş akışını kullanın. Bkz. [geçiş yapılandırması ve kurtarma](./migrations.md).

## Backend değiştirme {#backend-replacement}

`backend status --json` çalışan daemon'ın yerleşik (resident) yürütmeyi destekleyip desteklemediğini raporlar. `backend upgrade <sealed-dist> --check` bir adayı ve geri alma (rollback) artifaktını doğrular. `--check` olmadan yalnızca resident modundaki bir backend'i değiştirir. `backend abort <checkpoint>` emekliye ayırma öncesinde hazırlığı iptal eder; `backend recover <checkpoint>` ilgisiz bir canlı backend'in yerini almayı reddeder; başlangıç seçimi yayını kesintiye uğradığında doğrulanmış bir halefi uzlaştırabilir. Genel backend API'si kullanılamıyorken kesintiye uğramış bir etkinleştirmenin salt okunur incelemesi için `--check` (`omnitron --json backend recover <checkpoint> --check`) parametresini verin; `--check` hiçbir zaman kontrol yetkisi vermez, makbuz (receipt) yazmaz veya bir backend başlatmaz. Geri yüklenen hazırlanmış kaynağı bir hazır sertifikası yayınlayıp ardından `unconfirmed` beklemesi altında çıkış yapmış yönetilen bir macOS kullanıcı kurulumu için, sertifikalı kaydı incelemek üzere `omnitron --json backend recover --certified-source --check` ve bir kontrol noktası argümanı veya diğer kurtarma bayraklarıyla birleştirmeden aynı sürümle devam etmeye yetki vermek üzere `omnitron --json backend recover --certified-source --review <sha256>` komutunu çalıştırın. İncelemenin yanlışlıkla kurtarma yürütmesini önlemek için `--review` bayrağının konumsal bir kontrol noktasıyla birlikte verilmesi reddedilir.

`omnitron backend install <sealed-runtime>` doğrulanmış bir sürümü etkinleştirme olmadan kalıcı depolamaya kopyalar. `omnitron backend installation --json` başlangıç seçimini ve tamamlanmamış etkinleştirmeyi raporlar. `omnitron backend select <sha256>` kurulu bir sürümü yalnızca backend ve yürütme sahibi durdurulmuşken seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut seçimi hazır olduktan sonra kesinleştirir ve geri alma sürümünü korur. Kararlı başlatıcı `$OMNITRON_HOME/runtime/bin/omnitron` yolundadır.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini korurken seçili CLI'yi izler. Önceki bir güncelleme başlatıcıyı daha eski bir sürümde bıraktıysa, mevcut CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu komut, seçili kurulu çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir backend seçmez veya servisleri ya da uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları, tam backend artifakt kabulünü tekrarlamadan özel seçimi okur; backend başlatmaları ve geçişleri yine de mühürlü çalışma zamanının tamamını doğrular.

Bir sahip (owner) yeniden başlatması planlamadan önce adayı kurun, ardından CLI'sini örnek üzerinde çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check
```

Sonuç, mevcut ve önerilen sürümleri ve geçiş (migration) kapsamını tanımlar. Bu denetimi uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim, backend ve sahip durdurulduktan sonra kurulum kilidi altında denetimleri tekrarlar. Küme koordinasyonu devre dışı bırakılmış bağımsız olarak denetlenen bir worker, her iki sürümdeki tam SQLite geçiş kayıt defterini karşılaştırır. Controller'lar, kayıtlı worker'lar ve kanıtlanmış bir yönetilen rolü olmayan kurulumlar her iki kayıt defterini de karşılaştırır. Değişen worker geçişleri ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim (cold-selection) denetimi canlı sahip uyumluluğunu kanıtlamaz. Bu karar için `backend upgrade --check` kullanın.

Sıcak backend incelemesi, controller ve guardian üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `backend upgrade <sealed-dist> --check --json` incelenen controller'ı, yapılandırma özetini (digest) ve tam yedekleme denemelerini raporlar. Uygulama işlemi yalnızca sahip olunan bu denemeleri günlük (journal) revizyonları üzerinden iptal edebilir. Aday yine de emekliye ayırma öncesinde dondurulmuş kontrol noktasını doğrular; inceleme bir kurtarma sertifikası yayınlamaz. Bilinmeyen sonuçlar ve yeni yedekleme denemeleri geçişi engeller. Bağımsız bir yükseltme o komut içinde yeni bir kabul alır; ayrı bir `--check` kalıcı bir onay değil, bir incelemedir. Fleet ve local-sync planları çağrılar arasında incelenmiş yetkilerini korur.

Desteklenen bağımsız servisler için `omnitron backend guardian prepare <sealed-runtime>` özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan>` yürütme sahibini ve uygulama süreçlerini koruyarak bu planı uygular veya sürdürür. Mevcut backend sürümü güncellenmiş guardian altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>` ana veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>` bu planı paylaşılan geçiş kilidi altında uygular veya sürdürür. Geri alma sonrasında `prepare <sealed-runtime> --from-plan <applied-plan>`, orijinal çalışma zamanlarını ve tam veritabanı geçmişini denetleyerek halihazırda uygulanmış aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>`, kendi iki mühürlü sürümü arasındaki bir yükseltme veya geri alma için tam olarak o uygulanmış planı gerektirir. Eski köprüler, değiştirilmiş tanımlar, yabancı veritabanları ve yerel düğüm şema geçişleri reddedilir.

**Omnitron 0.4.13 sürümünden itibaren:** `backend select <installed-sha256> --schema-plan <applied-plan>` halihazırda uygulanmış bir ana genişletmeden sonra soğuk seçimi kabul eder. Özel olarak yayınlanmış makbuzu, orijinal mühürlü sürümleri, gerçek veritabanını ve tam geçiş geçmişini denetler. Sonraki bir adayın, planın hedefiyle birebir aynı ana ve düğüm geçiş ağacına sahip olması gerekir. Komut yalnızca veritabanını inceler; ne geçiş uygular ne de yeni bir genişletmeyi onaylar. Gerçek seçim yine de durdurulmuş bir backend ve sahip gerektirir. `--check` ayrıca olağan altyapı incelemesini gerçekleştirir ve başka bir işlem çözülmemiş durumdayken reddedebilir.

`backend upgrade --check` için adayın CLI'sini kullanın. Boşaltma (drain) veya devretme öncesinde sahibin beyan ettiği yaşam döngüsü sözleşmelerini denetler; uyumsuz bir sahip planlı bir sahip geçişi gerektirir. `backend status --json`, backend bildirdiğinde `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesinden sonra kurtarma {#recover-after-an-execution-owner-crash}

Temiz olmayan bir sahip çıkışı uygulama süreçlerini canlı bırakabilir. Yeni bir sahip bunların yerel süreç tanıtıcılarını (handle) devralamaz ve olağan başlangıç aynı önyüklemeye ait temiz olmayan bir makbuzu reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özel bir boşaltma ve geri alma planı hazırlayın.

launchd kullanan macOS veya systemd sistem servislerini kullanan Linux üzerinde `omnitron backend owner-reconcile prepare <worker-pids>` özel bir kurtarma planını mühürler. Node dışındaki süreçler dahil olmak üzere, çökme öncesinde kaydedilen her uygulama, worker ve alt süreç (descendant) PID'sini virgülle ayrılmış bir liste olarak verin. Plan; süreç yaşam sürelerini, ana bilgisayar önyüklemesini, yapılandırılmış servisleri, controller günlüğünü ve temiz olmayan sahip makbuzunu birbirine bağlar. Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd etki alanını, yerel önyükleme oturumunu, gözlemlenen alt süreçleri ve bunların korunan süreç gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtlarını yazar; SQLite açmaz, servisleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya eski mühürsüz planlar yeni bir hazırlık gerektirir.

Ayrı olarak onaylanan boşaltmadan sonra `omnitron backend owner-reconcile acknowledge <absolute-plan>`, eski sahip kimliklerinin ölü olmasını, yapılandırılmış her iki servisin durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilen her yaşam süresinin sona ermiş olmasını ve yürütme soketlerinin çekirdekte (kernel) bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler, değişen yapılandırma, günlük, önyükleme oturumu veya plan kurtarmayı reddeder. Yalnızca eski olduğu kanıtlanmış bir sahip soketi kaldırılabilir. Orijinal temiz olmayan makbuz arşivlenir; temiz bir kapanmayı iddia edecek şekilde asla değiştirilmez.

macOS üzerinde bu kanıt, sağlanan kimlikleri, gözlemlenen alt süreçleri ve korunan süreç gruplarını kapsar. Sıradan launchd kullanıcılarının cgroup eşdeğeri bir yalıtımı yoktur: bu grupta hiçbir zaman kaydedilmemiş, halihazırda ayrılmış (detached) ve üst süreci değiştirilmiş (reparented) bir süreç güvenilir biçimde keşfedilemez. Bağımsız olarak kaydedilmiş alt süreçleri dahil edin ve boşaltmayı denetleyin; boş bir süreç adı aramasını kanıt olarak kabul etmeyin. Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümü başarılı olmalıdır.

macOS önyükleme çiti, süreç yaşam süresi incelemesiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Tarihsel `kern.boottime` metni aynı çekirdek çalışmaya devam ederken kayabilir; değişen bir zaman damgası hiçbir zaman yeniden başlatmayı kanıtlamaz. Kirli bir eski makbuz, metni farklı olsa bile açık uzlaştırma gerektirir. Yeni bir plan, tam orijinal makbuzu ve karma (hash) değerini korurken geçerli UUID'yi bağlar. Önyükleme zamanı metnine dayalı eski planların yeniden hazırlanması gerekir. Gerçekten temiz olan eski makbuzlar normal başlangıç için uygun kalır. Eski veya hatalı biçimlendirilmiş günlük yazıcı (log-writer) kimlikleri, PID'leri canlı olduğu sürece doğrulanmamış (unconfirmed) olarak kalır; tanılamalar belirsizliği açıklar ve kurtarma yalnızca yerel ölüm kesinleştikten sonra devam eder.

Uyumlu bir yedek sahip, uygulamaları başlatmadan önce bir çekirdek kilidi altında onayı bir kez tüketir. Linux `flock` kullanır; macOS ise yerel `lockf` kullanır. Yardımcı çıkış yaptıktan sonra Node kilitli dosya tanımlayıcısını elinde tutar; süreç ölümü bir kilit dosyasını silmeden veya eski bir PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, son onay yayını başarısız olduğunda tekrar oynatmayı da önler. Bu özel kayıtlar kazara oluşan yarış durumlarına (race) ve kesintiye uğramış kurtarmalara karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı doğrulama (attestation) niteliği taşımazlar.

Başarısız bir başlangıç, yeni bir plan ve yeni yerel kanıt gerektirir. Bu kurtarma sözleşmesine sahip olmayan daha eski bir çalışma zamanı, yalnızca bir yedek gerçekten temiz bir kapanmayı tamamladıktan sonra geri yüklenebilir. Başka bir sahip çökmesinden sonra koşulsuz bir eski ikili dosya (old-binary) geri alması vadetmeyin. Yetim süreçlerin otomatik devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime`, yerel yapıt doğrulamasından sorumludur. `omnitron runtime update` ise yerel denetimin, Console'un ve kayıtlı yığınların gözden geçirilmiş geçişinden sorumludur.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Mühürlü dosyaları, bağlantıları, çalıştırılabilir bitleri ve ana makine uyumluluğunu adayı çalıştırmadan doğrulayın |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurun ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydedin |
| `omnitron runtime update apply <digest>` | Tam olarak o SHA-256 planını yeniden kontrol edin ve bir kez uygulayın |
| `omnitron runtime update status [digest]` | Kalıcı makbuzu çevrimdışı olarak okuyun. Bir özet değeri (digest) sağlamak kurulu adayı da kontrol eder. |
| `omnitron runtime update reconcile <digest>` | Herhangi bir işlemi durdurmadan, başlatmadan veya yeniden yürütmeden, hizmet verdiği tam olarak gözlemlenen bir adayı kabul edin |
| `omnitron runtime update recover <digest>` | Kapatma öncesinde kesintiye uğramış kabulü serbest bırakın veya bir süreç geçişinden sonra önceki kurulumu geri yükleyip inceleyin |

Yerel bir güncelleme sırasındaki ilerlemeyi görmek için `omnitron runtime update status` komutunu çalıştırın.
Ajanlar, arka plan servisi (daemon) kapalıyken veya aday kullanılamıyorken bile makbuzu okumak için
`omnitron --json runtime update status --journal` komutunu kullanabilir.
`receipt.phaseEnteredAt`, güncelleyicinin her aşamaya ilk girdiği zamanı kaydeder.
Doğrulanmış bir çalıştırılabilir dosya yolu için `omnitron --json runtime update status <digest>` isteğinde bulunun.

Güncellemeyi hazırlamak için temiz bir Omnitron çalışma kopyasından Xec'i çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma sınırlamalarını gözden geçirin.
`pnpm exec xec update local-sync --review <digest>` geçişi gerçekleştirir ve listelenen uygulamaları yeniden başlatabilir.
Kesintiye uğramış bir yanıttan sonra `pnpm exec xec update local-sync --status` komutunu inceleyin;
belirsiz bir işlemi tekrarlamayın. Aday zaten gözden geçirilmiş duruma hizmet veriyorsa,
`pnpm exec xec update local-sync --review <digest> --reconcile` komutunu kullanın.
Geri yükleme için `pnpm exec xec update local-sync --review <digest> --rollback` kullanılır.
Önbellek dizini geçerli kullanıcıya özel olmalıdır. Xec, aynı commit ve yerel Node üreticisi için
doğrulanmış bir çalışma zamanını yeniden kullanır; değişen bir çalışma kopyası yeni bir hazırlık gerektirir.
Geliştirme çalışma kopyasında, tam olarak o commit, platform, mimari ve Node sürümü için tamamlanmış
yerel sürüm derlemesini de keşfeder. Baytlar, başka bir derleme, arşiv kopyası veya CI isteği olmadan
kullanımdan önce yerel olarak doğrulanır. Seçilen geçersiz bir yapıt, sessizce farklı bir derlemeye
geri dönmek yerine doğrulamada başarısız olur. Hazırlık, çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13 itibarıyla:** ana makine hazırlığı, doğrulanmış hedefinin sürece özel dosya sistemi kanıtını korur.
Yeniden kullanım, aynı içeriği tekrar okumadan her girdinin kimliğini, izinlerini, sahipliğini ve değişiklik
zamanını kontrol eder. Değiştirilmiş bir dosya, bağlantı veya bildirim (manifest) bu kanıtı geçersiz kılar;
eski baytları geri yüklemek kanıtı canlandıramaz. Yeni bir süreç veya ayrı bir kopya bağımsız olarak doğrulanır.
Serileştirilmiş bir yol ve SHA-256 hiçbir zaman doğrulamayı atlamak için yetki vermez.

Paketleme işlemi en fazla dört bağımsız paketi birlikte kopyalar. Kurulum, en fazla 16 normal dosyayı
birlikte diske yazar, ardından alt öğelerinden sonra dizinleri işler. Her aşama, bir hata döndürmeden
önce kabul edilen G/Ç işlemlerinin tamamlanmasını bekler ve kurulum yalnızca doğrulama ile kalıcılık
başarılı olduktan sonra yayımlanır. Bu sınırlar; yedekleme, canlı durum veya geri alma kabulünü değiştirmeden
seri çalışmayı azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlü çalışma zamanı kurulur kurulmaz
kurulum makbuzunu döndürür. `local-sync`, gözden geçirme için hazırlanan planı döndürür.
Ayrı bir süreç geçici derleme dizinini geri kazanır. Temizliği incelerken aynı `OMNITRON_DEV_CACHE` değerini koruyun.

Kayıtlı her çalışma alanını, son kaldırma girişimini ve varsa hataları görmek için
`pnpm exec xec update local-cleanup --status` komutunu çalıştırın. Bir kesintiden sonra devam etmek için
`pnpm exec xec update local-cleanup` komutunu çalıştırın. Çalışan süreç (worker), kaldırmadan önce
dizinin kimliğini ve derleme kilidini kontrol eder. Kurulu çalışma zamanı ve güncelleme makbuzu temizlik
boyunca kullanılabilir kalır.

Hazırlık, çalışmakta olan işler açısından salt okunurdur. Planı, güncellemenin uygulanması sırasında
iptal edilebilecek yerel sahiplikli yedekleme girişimlerini tam adlarıyla belirtir. Geri yüklemeler,
bilinmeyen sonuçlar ve doğrulanmış yerel sahipliği olmayan işlemler kabulü engellemeye devam eder;
bunlar hiçbir zaman başarılı iptal olarak değerlendirilmez.

Hazırlanan uygulamanın sağlık durumu, nihai doğrulamaya kadar kabul tabanı olarak kalır.
`apply` sırasında, daha kötü bir sağlık durumu kabulden veya süreç değişikliklerinden önce reddedilir;
gözden geçirilmiş plan daha zayıf bir temel çizgiyle değiştirilmez. Tek başına iyileşme özet değerini (digest) korur.
Uygulama nesli, yapılandırma, roller ve altyapı dahil diğer değişiklikler mevcut kontrolleri gerektirmeye devam eder.
Bu durum, bir worker rotasyonunu daha önceki bir planla uyumlu hale getirmez.
Bkz. [uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü tam bütünlük özet değerini korur. Yeniden başlatma niyetinin
karşılaştırılması yalnızca proje `loadedAt` zaman damgalarını hariç tutar; bu nedenle özdeş tanımların
yeniden yüklenmesi bir planı geçersiz kılmaz. Yapılandırma, başlatma sırası, ortam, sürüm seçimleri ve
sahip/envanter kimlikleri bağlı kalmaya devam eder.

Nihai kabul; rolleri, uygulamaları, sağlık durumunu, kaynak izlemelerini, saklanan başlatma tanımlarını,
Console'u ve yerel konteynerleri tek bir 15 dakikalık süre sınırı altında gözlemler. Açıkça bekleyen bir
başlatma veya hazırlık gözlemi bu süre bütçesi içinde sonuçlanabilir. Değişen niyet veya yabancı sahiplik
derhal reddedilir. Kayıp bir okuma veya süresi dolmuş bir gözlem, muhtemelen sağlıklı olan bir adayı
otomatik olarak devre dışı bırakmadan `recovery-required` durumunu kaydeder. Makbuzu inceleyin ve
eksiksiz hizmet durumunu uzlaştırın (reconcile) ya da kurtarma isteyin; her iki işlem de belirsiz bir başlatmayı tekrarlamaz.

`af43c7e3` ile derlenen bir CLI, süresi dolmuş bütçeyi `details.timeoutMs` içinde bildirir.
Bir alt sistem bekleyen bir gözlem sağladığında `details.lastObservation` bunun aşamasını, nedenini ve
bildirilen herhangi bir PID değerini tanımlar. Güncellemeyi çevrimdışı incelediğinizde aynı neden
`receipt.error` içinde görünür. Bir `console` gözlemi bekleyen bir Console yayımını tanımlayabilir.
Bir `applications` gözlemi ise yeni bir süreç nesli bekleyen uygulamanın adını verebilir.

Gözden geçirilmiş özet değerini uygulamak ilk olarak `draining` durumunu kaydeder. `d52ccdde` içeren
derlemelerde, `consolePublication` içeren bir plan mevcut Console ve uygulamalar hizmet verirken yeni
nginx konteynerini tahsis eder. Yerel kimliği, portu, yapılandırması ve bağlanan derlemesi planla eşleşmelidir.
Makbuz, tahsisin ne zaman başladığını ve bittiğini `consoleAllocation.target` içinde kaydeder.
Eski Console adresini serbest bıraktığında denetleyici aynı konteyneri başlatır ve HTTP üzerinden
derleme damgasını okur. Kayıp bir Docker yanıtı kaydedilen kimliğe göre uzlaştırılır.

`d52ccdde` çalıştıran bir macOS örneğinde, orijinal nginx konteyneri hala Console adına ve portuna
sahipken launchd servisi durdurmayı tamamlayabilir. Bu durumda güncelleme
`The canonical Console belongs to another allocation` hatasını bildirir ve uygulama başlatmayı bekletir.
Aynı hata bu derlemede kurtarmayı da engelleyebilir. Operatör destekli kurtarma planlamadan önce
`plan.consolePublication.containerId` içindeki orijinal kimliği, tahsis makbuzunu ve HTTP üzerinden sunulan
derlemeyi inceleyin. Hizmet veren kimlik kesinleştirilene kadar mevcut konteyneri ve yapılandırmasını koruyun.

`d1068168` ile derlenen koordinatör, denetimli kapatmadan sonra genel adı hangi konteynerin tuttuğunu doğrular.
Seçilen denetleyiciyi başlatmadan önce gözden geçirilmiş önceki sürümü tam Docker kimliğiyle serbest bırakır.
Docker yanıtı kaybederse, kurtarma işlemi aynı emekliye ayırma makbuzunu kullanarak bu kimliği gözlemler.
Genel adda farklı bir konteynerin bulunması işlemi engeller. Hazır bir tahsisi yeniden kontrol etmek,
ilk hazır hale geldiği zamanı korur.

Kabul sırasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen tamamlanmamış girişimleri
iptal edebilir. Halihazırda tamamlanmış bir girişim, yeniden yürütülmeden gözlemlenir. Denetleyici daha sonra
herhangi bir süreci durdurmadan önce güncel bir kurtarma sertifikası ve değişmemiş yeniden başlatma niyeti
gerektirir. Yeni bir yedekleme girişimi veya değişen bir etkin revizyon yeni bir gözden geçirme gerektirir.
Hizmet veren denetleyici bu kabul sözleşmesi için `runtimeRestartAdmissionProtocol: 1` değerini bildirir.

Duraklatma, arka uç değişiminden etkilenmez: yeni denetleyici, zamanlamaları geri yüklemeden ve yedekleme
etkilerini kabul etmeden önce aynı yerel güncelleme makbuzunu okur. CLI yanıtı kaybolmuş olsa bile
`accepted`, `rolled-back` veya `aborted` kalıcı olarak kaydedildikten sonra kayıtlı zamanlamalar devam eder.
Bekletme sırasında, tek bir kapsamlı gözlemci bir saniye sonra makbuzu yeniden kontrol eder. Bilinmeyen
yedekleme taleplerini hiçbir zaman temizlemez veya operatörün zamanlamalarını yeniden yazmaz.
`omnitron backup schedules` duraklatmayı bildirir; JSON `admission` alanı güncelleme özet değerini/aşamasını
veya kanıt eksik ya da geçersizse bir `unconfirmed` nedenini içerir.

Kapatma öncesinde kabul başarısız olursa, güncelleme kendi duraklatmasını serbest bırakır ve `aborted`
durumunu kaydeder; uygulamalar geri alma yeniden başlatması olmadan devam eder. Kayıp bir serbest bırakma
onayı makbuzda `draining` durumunu bırakır. Bu aşamanın kurtarılması, uygulamaları durdurmadan veya
geri yüklemeden yalnızca aynı planın kabulünü serbest bırakır. `omnitron backend status`, tüm etkinlikleri
ve kurtarma engelleyicilerini bildirmeye devam eder.

Her yığın zaten tam olarak kaydedilmiş altyapı koruma incelemesine sahip olmadığı sürece, geri alma arka ucu
da gözden geçirilmiş yığın başlatmayı desteklemelidir. Yeni bir aday kurmak bu yeteneği önceki çalışma
zamanına eklemez. Daha eski bir kurulum için önce `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`
ile yalnızca arka uç geçişini kontrol edin. Bu geçiş gözden geçirilip etkinleştirildikten sonra
`local-sync` adımını yeniden hazırlayın. Yalnızca arka uç adımı sahibi ve uygulamaları korur; sonraki yerel plan
bunların yeniden başlatılmasını kapsar ve sahip geri alması için yükseltilmiş arka ucu saklar.
Kapsamı ve kurtarma sözleşmesi için bkz. [arka uç devri](./backend-handoff.md).

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` içinden `verifyRuntimeArtifact` veya
`inspectRuntimeArtifact` işlevlerini içe aktarır. İkincisi, doğrulanmış bir dosya sistemi anlık görüntüsü
için bir `assertUnchanged()` kontrolü döndürür. Değiştirilmiş bir anlık görüntü kanıtı geçersiz kılar;
bu, çalıştırma veya etkinleştirme için kalıcı bir yetki değildir.

## Bir dağıtımı izleme {#trace-a-deployment}

**Projects → Deployments** ekranını açın ve hedef yığını seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı doğrular. Pencereyi kapatmadan önce başlatmayı ve her neslin sağlık durumunu kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>`, seçilen yayıncı ile sabitlenmiş proje ve framework commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını gözden geçirin. |
| İnceleme | `omnitron pipeline show <id>`, ortam değerleri dahil kaydedilmiş bir tanımı okur. Çıktıyı gizli tutun. Bir çalıştırma için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>`, kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Geçiş provası yapma | `omnitron stack prepare-rehearsal <project> <stack> <release>` fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>`, gözden geçirilmiş uygulama kayıt defterini bu özel kopya üzerinde çalıştırır. |
| Yazma işlemlerinden sonra dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>`, dönüş sürümüne, yoklama commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdi ile `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabul kontrolü | `omnitron stack check-release <project> <stack> <release>`, hedefin bu sürümü kabul edip etmediğini raporlar. Herhangi bir şeyi durdurmadan önce engelleyicileri gözden geçirin. |

### Kayıp bir yanıtı kurtarma {#recover-a-lost-reply}

Önce özgün çalıştırmayı `omnitron pipeline reconcile <runId>` ile inceleyin. Uzlaştırma (reconciliation), alındıları okur. Tek başına eksik bir yanıt, alıcının halihazırda işlem yapıp yapmadığını söyleyemez.

- Seçilen bir sürüm için `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri doğrulayın**. Özgün `--release`, `--manifest` özetini (digest) ve `--node-id` değerini sağlayın. Bu işlem, başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam durdurma için `omnitron stack confirm-stop <project> <stack>` ile **özgün işlemi doğrulayın**. `--operation`, `--source-node` ve `--source-host` değerlerini gözden geçirilen durdurma işlemiyle eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>`, bir önkoşul başarısız olduktan sonra atlanan uygulamaların önizlemesini gösterir. `--review` parametresini vermeden önce önerilen listeyi doğrulayın.

### Kesintiye uğramış bir kurulumu inceleme {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için yetkili bir denetleyici ile `omnitron fleet rollout inspect-stage-fence <node>` komutunu kullanın. Karşılık gelen Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı olan `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana bilgisayar ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation` yanıt vermeyen bir yükleyiciyi ve kirasını (lease) inceler. Kayıtlı örnek üzerinde yalnızca gözden geçirilmiş kirayı sonlandırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Alındısını çalıştırmayla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'ı arka planda başlatır. Geçerli çalışma dizininde veya herhangi bir üst dizinde `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek | Etki |
| --- | --- |
| `-c, --config <path>` | `omnitron.config.ts` için açık dosya yolu |
| `-p, --project <name>` | Başlangıç proje adı (varsayılan: CWD'den otomatik algılama) |
| `-f, --foreground` | Daemon'ı terminale veya denetleyiciye bağlı olarak çalıştırır |
| `--no-infra` | Docker altyapı sağlamasını (provisioning) atlar |
| `--no-watch` | Tüm daemon genelinde dosya izlemeyi devre dışı bırakır |
| `--master` | İlk çalıştırma: kümede ana (master) düğüm olarak yapılandırır |
| `--slave [host:port]` | İlk çalıştırma: ikincil (slave) düğüm olarak yapılandırır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp` | Otomatik konsol arayüzü (UI) başlatmayı açıp kapatır |

Ön planda başlatma, kontrolü CLI çıkış işleyicisine değil daemon yaşam döngüsüne devreder. Süreç, başlatma sonrasında RPC sunmaya devam eder; kapatma işlemini Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` çağrısı bu durumu bildirir ve ikinci bir denetleyici başlatmadan döner.

### `omnitron down` {#omnitron-down}

Daemon'ı durdurur — her projeyi, yığını ve altyapı kapsayıcısını (container) düzgün bir şekilde kapatır.

### `omnitron release preflight` {#omnitron-release-preflight}

Araç kullanılabilirliğini, yapılandırılmış derleyici (builder) kapasitesini, etkin ve kuyruktaki işleri ve paylaşımlı depo (shared-store) yayını desteğini inceler. Bir pipeline içinde `--json` kullanın.

### `omnitron release builds` {#omnitron-release-builds}

İsteğe bağlı olarak tek bir projeyle sınırlandırılmış şekilde denetleyici işlerini listeler. Bir ajan veya CI istemcisinde `--json` kullanın.

### `omnitron release job` {#omnitron-release-job}

Kimliğe (ID) göre tek bir işi okur. Sonuçlanana kadar aşamaları gözlemlemek için `--follow` kullanın.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Belirtilen kuyruktaki veya yürütülmekte olan işi iptal eder. Diğer projeler kendi yuvalarını (slot) korur.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Belirtilen proje, yığın ve sürüm kimliği için kabul kontrolü yapar. Bu, Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanır. Reddedilme durumunda çıkış kodu sıfırdan farklıdır.

### `omnitron ping` {#omnitron-ping}

Daemon'ın çalışıp çalışmadığını yoklar. Çıkış kodu `0` = çalışıyor, sıfır dışı = durmuş.

### `omnitron kill` {#omnitron-kill}

Daemon sürecini zorla sonlandırır. Yalnızca `down` komutu yanıt vermediğinde kullanın.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platform süreçlerini işletim sistemine kaydeder. Yerleşik (resident) modda sahip (owner), uygulamaları çalışır durumda tutarken bağımsız guardian arka ucu (backend) denetler. Birleşik (coupled) modda daemon, uygulama süreçlerinin de sahibidir; bu nedenle arızalanması uygulamaları kesintiye uğratabilir. İşletim sistemi denetimi ve uygulama denetimi ayrı sorumluluklara sahiptir.

| Komut | Etki |
| --- | --- |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik mod, arka ucun ve sahibin (owner) durdurulmuş olmasını gerektirir |
| `omnitron service install --prepare` | Süreçleri durdurmadan bağımsız sahip/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Kurulu bir sahip (owner) sürümünü seçilen guardian/arka uçtan ayrı olarak hazırlar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Özel Linux servis hesabı, kontrol edilmiş denetim kaydını yayımlar ve öncekini saklar. |
| `omnitron service system-pair <action>` | Ana bilgisayar yöneticisi özel systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma tam eşleşen inceleme gerektirir. |
| `omnitron service uninstall` | Denetlenen daemon'ı durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetim yapıp yapmadığını ve ne raporladığını gösterir |

Hazırlık varsayılan olarak her iki rolü de seçilen mühürlü çalışma zamanına (sealed runtime) atar. `--owner-runtime`, halihazırda kurulu ve doğrulanmış başka bir sahibi tam SHA-256 özetiyle seçer. Yerel yürütülebilir dosyası ve beyan edilen yetenekleri, seçilen arka ucu karşılamalıdır. Gözden geçirilen kapatma işleminden sonra aynı sahip hash'i, seçilen arka uç hash'i ve servis kapsamıyla kurulum yapın. Farklı kurulu rolleri incelemek için durdurulmuş durumdayken `service install --prepare` komutunu tekrarlayın. Kaydedilen plan hâlâ aynı örneğe, yürütme dizinine, kapsama ve yerel servislere ait olmalıdır; geçerli kabukta bulunmayan gizli bilgiler (secrets) dahil olmak üzere doğrulanmış özel ortamı birebir korunur. Geçersiz kayıtlı kayıtlar hazırlığı reddeder. Kurulum, çalışma zamanı işlem kilidi altında katı rol eşleştirmesini korur ve durdurulmuş süreçler ile durağan (quiescent) yerel servisler gerektirir; tek başına eksik bir PID yeterli değildir. Servisleri durdurmaz, bir yedek (fallback) seçmez veya eski bir sahibin yeteneklerini otomatik olarak yükseltmez. Yalnızca arka ucu ilgilendiren güncellemeler `backend upgrade` kullanır ve mevcut sahibi korur.

| Platform | Yazılan dosya |
| --- | --- |
| macOS | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` konumunda LaunchAgent |
| Linux | `~/.config/systemd/user/omnitron-daemon.service` konumunda systemd kullanıcı birimi (user unit) |

**Yeniden başlatmalar yalnızca çökme durumuna özeldir**, bu nedenle `up` ve `down` önceki anlamlarını korur. Düzgün bir `omnitron down` komutu 0 ile çıkar ve kapalı kalır; bir çökme veya `SIGKILL` olağandışı şekilde çıkar ve yeniden başlatılır (launchd üzerinde `KeepAlive={SuccessfulExit:false}`, systemd üzerinde `Restart=on-failure`). Servisi kurmak `down` komutunu elinizden almaz.

Birleşik modda denetleyici, `omnitron up` komutunun çatalladığı (fork) aynı `daemon-entry.js` dosyasını çalıştırır — iki başlatıcıya sahip tek bir daemon kod yolu — ve bu giriş noktası tek örnekli bir PID koruması (pid guard) tutar; böylece ikisi hiçbir zaman aynı anda bağlanamaz.

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9'dan itibaren bir kaynak uygulamasını başlatmak veya yeniden
başlatmak, başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Onarılan bir
paket kurulumu, uygulama kaynak dosyaları değişmemiş olsa bile yeniden
çözümlenir. CLI ve RPC yalnızca çevrimiçi olduğu doğrulanan uygulamalar için
başarı bildirir; yeniden denemeden önce başarısız olmuş veya devam eden bir
başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanının pnpm kancasını ve dağıtım kilit dosyasını hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, durdurulmuş bir yerel çalışma ağacını incelenmiş altyapı üzerinde başlatır ve izlemeye devam eder. Tek seferlik çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir yığın için SDK çıktılarını ve mevcut sahip nesillerini kayıtlı yenileme makbuzlarıyla karşılaştırır. Genel `--json` seçeneğini destekler. |
| `omnitron sdk prepare [checkout] --check` | Sonraki geliştirme seçiminin bir kurtarma anlık görüntüsüne ihtiyaç duyup duymadığını belirler. Tüketiciler hizmet verirken bunu saklamak için `--check` seçeneğini kullanmayın. |
| `omnitron sdk reconcile --stack <name> --check` | Kayıtlı bir SDK başlatmasını sahiple karşılaştırarak inceler. Onaylanmış bir başlatmayı doğrulamak için `--check` seçeneğini kullanmayın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuş durumdayken mevcut dosyaları inceler. `--review <digest>` incelenen durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry` | Dondurulmuş kayıt defteri kurulumunu geri yükler |
| `omnitron sdk vendored` | Depoya işlenmiş SDK arşivlerini geri yükler ve kilit dosyası bütünlüğünü, kurulu dosyaları ve geçişli paketleri doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan saklanan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` seçeneğini kabul eder. Geliştirici seçimi makineye yereldir.
İzleyici `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka planda bir
izleyici oluşturmaz. Bu komutu çalışır durumda tutun veya çıkıştan sonra yeniden başlatın.

`recover`, doğrulanmış dosya sahipliğine sahip saklanmış bir geçiş ve durdurulmuş
kaynak uygulamaları gerektirir. `--stack` ile adlandırılmış yerel yığını da denetler.
Kesintiye uğramış bir derleme veya kurulum öncesinde sahipliği kaydedilmemiş
çıktıların ya da ilgisiz düzenlemelerin üzerine yazmayı reddeder. Kurtarma işlemi
baytları ve bağlamaları geri yükler; uygulamaları yeniden başlatmaz veya hazırlık
durumlarını onaylamaz. Çalışmaya devam etmeden önce `sdk status` çıktısını ve
incelenen yığın durumunu kontrol edin.

Omnitron 0.4.9'dan itibaren `sdk status`, mevcut Turbo derleme girdilerini, yerel
Node üreticisini ve çıktı özetlerini de doğrular. Yalnızca kaydedilmiş derleme
kontrol noktasıyla eşleştiklerinde güncel bir derleme bildirir. Değişen kaynaklar
veya bağımlılıklar, tamamlanmamış bir derleme ya da daha eski bir kontrol noktası,
yeniden derlemek için `sdk dev` gerektirir; inceleme hiçbir zaman kurulum yapmaz,
derleme gerçekleştirmez veya uygulamaları yeniden başlatmaz.

SDK izleme, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9'dan itibaren izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini takip eder; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreteçler ve paylaşılan yapılandırma dahil olmak üzere derleme girdilerini Turbo'da bildirin. Desteklenmeyen veya sınırlandırılmamış izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler sonrasında işlenir. Üretilen çıktılar ve kurulu bağımlılıklar yeniden derleme döngüsünü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

*Proje*, birden çok adlandırılmış yığına sahip tek bir depodur. Depoyu bir kez
kaydedin; alt dizin yapılandırmaları bu sahibe yığınlar ekler. Bileşim ve güvenli
konsolidasyon için bkz. [projeler ve yığınlar](./projects.md).

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu bir kez kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Tüm kaynak yığınlarını içe aktarır; isteğe bağlı `--registration` eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | İçe aktarılan bir kaynağı uygulamaları yeniden başlatmadan bağımsız bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıklar ve kapsam uyarıları; genel `--json` seçeneğini destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Stack yönetimi {#stack-management}

*Stack*, bir proje içindeki adlandırılmış bir ortamdır (tipik değerler: `dev`, `staging`, `prod`). Stack'ler, dağıtımları ve altyapıyı projenin uygulamalarının bir alt kümesine sınırlar.

| Komut | Etki |
| ------- | ------ |
| `omnitron stack list [-p project]` (takma ad `stacks list`) | Tüm projelerdeki tüm stack'ler (`-p, --project` ile filtreleyin) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir stack oluşturun (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir stack'i silin |
| `omnitron stack status <project> <stack>` | Stack içindeki uygulama bazlı durum |
| `omnitron stack progress <project> [stack]` | İşlem kimliği ve varsa sürüm kimliği dahil olmak üzere stack, düğüm ve uygulama başına en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesi salt okunur ön koşul kontrolleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı. Uygulamaları bulundukları gibi durdurulmuş veya çalışır durumda bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Korunan konteynerlere sahip, çalışan bir yerel çalışma ağacı (working-tree) stack'i üzerinde [yerel ağ geçidi Lua yeniden yüklemesinin](#reload-local-gateway) yönetici önizlemesi veya onayı. |
| `omnitron stack prepare-release <project> <stack> <release>` | Eksik bir sürümü yapılandırılmış depodan getirin, hedef kabulünü kontrol edin ve yerel bir stack üzerinde arşivleri hazırlayın |
| `omnitron stack start <project> <stack> [--release <id>]` | Stack'i başlatın. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel stack'i kayıtlı kaynağından başlatın ve sürüm seçimini temizleyin. Yalnızca sürüm (release-only) stack'ler bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylı bir küme durdurmasında düğümlerdeki korunan sürümü sürdürün. Kısmi ve onaylanmamış sonuçlar sıfırdan farklı bir çıkış koduyla sonlanır. `--json` çıktısında her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | `--dry-run` ile her hedefi inceleyin. Varsayılan davranış birimleri (volumes) koruyarak uygulamaları ve konteynerleri durdurur. Konteynerleri ve sahipliği koruyarak yalnızca uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti (digest) kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını (konteynerler, portlar) gösterin |

Yalnızca uygulamaları kapsayan bir bakım durdurması, otomatik uygulama sürdürmeyi de devre dışı bırakır ve seçili sürümü korur. Bir arka uç (backend) veya sahip (owner) yeniden başlatması uygulamayı yeniden başlatmaz; açık bir `stack start` komutu kullanın. Her iki durdurma modu da aynı izinleri, incelemeyi, yürütme çitini (execution fence) ve düğüm başına makbuzları paylaşır. Korumayı onaylayamayan eski (legacy) bir uzak düğüm, yıkıcı bir geri dönüş (fallback) almak yerine hazırlığı engeller. Bkz. [onaylı stack durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatmasından sonra {#revalidate-local}

Aynı konteynerler yeniden sağlıklıysa ancak gözlemlenen nesilleri (generation) değişmişse, bir yönetici çalışan arka uçtaki kanıtları inceleyebilir. Bunun için altyapısına sahip kayıtlı bir yerel stack, korunan bir tahsis ve mevcut bir koruma başlangıç (preserve startup) onayı gerekir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, stack'i, konteyner kimliklerini ve değişiklikleri karşılaştırın. Onaylayıp onaylamamaya karar vermeden önce `data.launch` alanını inceleyin.

| Ne değişti? | `data.launch` | Onayın etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kayıtlı başlatma onayı güncel kalır. |
| Yalnızca yerel (native) gözlem farklı | `renew` | Omnitron bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme yeni gözlemi alır. Kayıtlı başlatma değişmeden kalır. |

Başlatmanın kendi incelemesine ihtiyacı varsa, bunu `omnitron stack start sample dev --infrastructure preserve --dry-run` ile inceleyin.

Onaylamak için tam `data.digest` değerini `omnitron stack revalidate sample dev --review <digest>` komutuna geçin. Bu işlem konteynerleri yeniden inceler. Değiştirilmiş bir konteyner ya da değişmiş sahip, yapılandırma veya giriş (ingress) bağlaması onayı engeller. Her iki adım da uygulamaları başlatmaz, konteyner sağlamaz (provision), bir sürüm seçmez veya geçişleri (migrations) çalıştırmaz.

### Yerel bir ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi konteynerine sahip, bağımsız sahipliğe sahip çalışan bir yerel çalışma ağacı (working-tree) stack'i üzerinde bir yönetici, iki farklı 40 karakterlik Git commit'i arasında değişen mevcut tek bir `lua/*.lua` dosyasını (kip `0644`) uygulamaları durdurmadan veya konteyneri değiştirmeden inceleyip yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme her iki commit'i yerel Git nesnelerinden okur; HEAD, Git dizini (index) ve canlı bağlanmış dosyaların `--to` ile eşleştiğini doğrular; dört salt okunur ağ geçidi bağlamasını (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`) geçerliliğini denetler ve 64 karakterlik bir SHA-256 `digest` ile birlikte `operation: "reload"` (veya önceden onaylanmış bir yeniden yükleme yalnızca izleyici mutabakatını bekliyorsa `"adopt"`) döndürür. `--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme OpenResty yapılandırmasını test eder, `~/.omnitron/gateway-reloads/<container-id>/checkout.json` altına özel bir niyet makbuzu kaydeder, tek bir `HUP` sinyali gönderir, aynı ana süreç (master) altında yedek çalışanları (workers) bekler ve kayıtlı başlatma onayını yalnızca `launch` değeri `renew` olduğunda yeniler. Onay sırasında RPC alındısı kaybolursa, CLI `outcome: "unknown"` ile sıfırdan farklı bir çıkış koduyla sonlanır ve otomatik olarak yeniden denemez; başka bir işlem yapmadan önce stack'i inceleyin ve yeniden önizleme alın.

### Korunan altyapı ile yeniden başlatma {#restart-with-preserved-infrastructure}

Korunan bir sürüm için yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenmiş durdurmanın ardından, tam o başlatma için döndürülen özeti (digest) kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması, sürüm kabulünü ve yerel altyapı kanıtlarını yeniden kontrol eder. Altyapı sağlama, kurulum, geçişler, statik yüklemeler ve ortam sağlamayı atlar; bir uyuşmazlık durumunda başlatmayı reddeder. Bir çalışma zamanı veya kurulu yol değişikliği önceki özeti (digest) geçersiz kılabilir ve yeni bir inceleme gerektirebilir.

`stack stop --keep-infrastructure`, koruma ilkesini kalıcı olarak seçer. Düz bir başlatma veya otomatik başlatma bunu sessizce mutabakat (reconciliation) ile değiştiremez. Açıkça belirtilen `--infrastructure reconcile`, ayrı olarak incelenen bir sağlama, kurulum ve geçiş işlemidir. Sorumluluk sınırı için bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console'da **Stacks → Diagnose** altında da görünür. JSON çıktısı `checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred` kapsamını içerir. Çıkış kodu `0` ön koşul kontrollerinin (muhtemelen planlanan oluşturma/indirmelerle) geçtiğini; `1` engelleyiciler bulunduğunu; `2` kanıtların eksik olduğunu veya isteğin başarısız olduğunu ifade eder. Başarılı bir ön koşul kontrolü veritabanı geçişlerini veya uygulama başlatmayı doğrulamaz. Herhangi bir altyapı sağlama veya geçiş işlemi yapılmaz.

Yerel Docker kontrolleri; bildirilen konteyner sahipliğini, belirtim değişikliklerini, sağlığı, imaj ve adlandırılmış birim (named-volume) kullanılabilirliğini, bind mount'ları ve ana makine port çakışmalarını içerir. Uzak hedef ana makine kontrolleri açıkça eksik kalır; `infra inspect` ve `node check` tamamlayıcı kanıtlar sağlar. Proje yapılandırması, daemon'ın yüklü yapılandırmasıdır; proje yapılandırma dosyalarını düzenledikten sonra yeniden yükleyin.

### Durdurulmuş bir stack'i incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Ne sağlar |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Nitelikli derleme makinesinde taşınabilir dağıtım bildirimlerini yakalar. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana makine yapılandırmasını ve birim özetlerini (unit digests) okur. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu bir özel yapılandırmayı tasdik eder (attest) ve Linux alıcısında kısa ömürlü pasif bir kuruluma yetki verir. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini kullanarak incelenmiş ana makine yapılandırmalarını kurar. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış (salted) parmak izlerini kullanarak verilen Monero ana ağ alt adreslerini bir cüzdana karşı kontrol eder. |
| `omnitron stack select-placement <project> <stack>` | Durdurulmuş bir stack'in sürümünü ve alıcısını inceler. Döndürülen özeti `--review` parametresine geçmek bu yerleşimi kaydeder. |

Bir yerleşim kararı hedefi belirler. Başlatmadan sonra çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch`, tek bir uygulama için kaynak gözlemini kontrol eder. Kaydını incelemek için `omnitron watch status <app>`, süreç çalışırken duraklatmak için `omnitron watch suspend <app>` ve gelecekteki değişiklikler için bu kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` komutunu kullanın.

Bu komutlar bir `[app]` argümanı kabul eder. Uygulama belirtilmediğinde, yönetilen **tüm** uygulamalar üzerinde çalışırlar.

`start`, `stop` ve `restart` komutları 0.4.9 sürümünde metin çıktısı kullanır. Bir eylemi başlatmadan önce `--json` ve `OMNITRON_OUTPUT=json` seçeneklerini reddederler. Oluşan uygulama durumunun yapılandırılmış bir gözlemi için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Adlandırılmış bir uygulamayı çalışan daemon üzerinden başlatın. Filo çapında bir başlatma, durdurulmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçili uygulamaları durdurun. Zorla durdurma istemek için `--force` geçin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Adlandırılmış, denetlenen (supervised) bir uygulamayı her seferinde bir alt süreç olacak şekilde yeniden yükleyin. Klasik uygulamalar yeniden başlar. Mevcut toplu komut tam bir yeniden başlatma çağırır. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam bir uygulama adı kullanın. Mevcut bir uygulama, proje yeniden yüklemesinden sonra bile kayıtlı başlatma tanımını kullanır. İki stack tarafından paylaşılan kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tanıtıcı (handle) eksik olduğunda, `start` ve `restart` eşleşen proje ve stack'ten bir bildirim kabul eder. Adlandırılmış bir başlatma daemon'a ulaşamazsa hata ile sonlanır. Daemon'ı `omnitron up` ile başlatmak, yapılandırılmış stack'lerini de başlatabilir. Yönetilen her uygulamaya hitap etmek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. `start` ve `stop`, bağlantı hatasını sıfırdan farklı bir çıkış koduyla bildirir. 0.4.9 sürümünde `restart`, kullanılamayan bir daemon bildirdikten sonra çıkış kodu 0 döndürebilir; yalnızca bu çıkış koduna güvenmek yerine gözlemlenen uygulama durumunu doğrulayın. İstek gönderildikten sonra bağlantı kesilirse, yeniden denemeden önce `omnitron list` komutunu inceleyin. Açık bir daemon kapatma işlemi için `omnitron down` kullanın.

Adlandırılmış bir `stop` mevcut süreç grubunu kontrol eder; etkinleştirilmiş bir stack içinde uygulama hariç tutmasını kalıcı hale **getirmez**. Sonraki bir stack başlatması veya önyükleme kurtarması bu uygulamayı yeniden başlatabilir. Başarılı bir durdurma makbuzunu, bir portun veya iş yükü kimliğinin bir yedek için kullanılabilir kalacağının garantisi olarak kullanmayın. `stack stop`, **tüm stack** için kalıcı niyet kaydeder; kardeş uygulamalar etkin kalırken tek bir uygulamayı hariç tutmanın yerine geçmez. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) daha alt düzeydeki çiti (fence) sağlar, ancak herkese açık uygulama bazlı yaşam döngüsü henüz bu garantiyi sunmamaktadır.

## Bilgi {#information}

| Komut | Etki |
| ----- | ---- |
| `omnitron list` (takma ad `ls`) | Uygulama başına bir satır, ardından her topoloji süreci için bir satır |
| `omnitron status` | Daemon genelinde özet (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenmiş ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizinde bir başlangıç yapılandırması yazar. Mevcut bir yapılandırmanın üzerine yazmak için onay veya açıkça `--force` gerekir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için framework bildirimlerini ve yapılandırmasını önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` çıkış koduyla sonlanır. Etkileşimsiz değiştirme için `--force` gerekir. Omnitron 0.4.15 sürümünden itibaren `--automation`, `--database` ve `--service`, yeni bir [proje başlangıcı](./projects.md#choose-a-project) için bağımsız yetenekler seçer. Mevcut çalışma alanları için [kayıt rehberini](./projects.md#bring-an-existing-project) izleyin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır, uygulamanın süreç topolojisindeki bir girdidir ve sütunlarından ikisi tek bir sayının ifade edemeyeceği bilgiler verir.

Bir havuz girdisi — `instances > 1` bildiren bir girdi — birden fazla süreç çalıştırır ve satır bunlardan birinin pid'ini yazdırır; bu nedenle canlı worker sayısını da yazdırır: `transform (worker) ×2`. Bu sayı topolojinin bildirdiği değerden saptığında sarı renkte `×1/2` olarak gösterilir; `doctor` aynı sapmayı bir bulgu olarak raporlar.

`RST`, o satırın yeniden başlatmalarını sayan bir şey olmadığında `0` değil `-` gösterir. Süpervizör her alt süreç için bir yeniden başlatma sayacı tutar ve bir havuz bir süpervizör alt süreci değildir; bu yüzden bir havuz satırı için doğru yanıt bunun izlenmediğidir. `0` değeri "hiç yeniden başlatılmadı" ile "sayılmıyor" durumlarının aynı görünmesine yol açardı.

`UPTIME`, uygulamanın değil — satırın pid'ini yazdırdığı sürecin çalışma süresidir. Bir haftadır ayakta olan bir uygulamanın altında bir saat önce yeniden başlatılan bir alt süreç bir saat olarak görünür.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Komut, Console **System** ile aynı sınırlandırılmış toplayıcıları kullanır. Adlandırılmış bir düğüm, kimliği doğrulanmış mesh üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, eksiksizlik durumunu ve tam anlık görüntüyü içerir. Toplayıcı bazındaki hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; kullanılamayan, bayat veya kısmi bir okumayı ya da çok ileride olan bir ana bilgisayar saatini gösterir. JSON yine de başarılı olan her ölçümü içerir.

Bir yığın başlatma işlemi de sonucunu JSON olarak sunar. `outcome: "confirmed"` için çalışan bir yığın, bildirilen tüm uygulamaların çevrimiçi olması ve eksik altyapı veya düğüm bulunmaması gerekir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Bir aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Kalıcı mod, bağımsız owner ve backend guardian servislerini kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve owner arıza sınırları için [backend değiştirme](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri takip eder. Daemon'ın kendi günlüğünü okumak için `[app]` argümanını belirtmeyin.

| Seçenek | Etki |
| ------- | ---- |
| `-f, --follow` | Yeni kayıtları akış olarak gösterir |
| `-n, --lines <N>` | Son N kaydı gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için minimum önem seviyesi. Tam eşleşme için `unknown` veya uygulama tanımlı bir seviye kullanın. |
| `-g, --grep <pattern>` | Mesaj regex'ine göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışı olduğunda otomatik geri dönüş) |
| `--node <name-or-id>` | Kayıtlı bir uzak düğümden çoğaltılmış kayıtları okur; asla yerel dosyalara geri dönmez |

Üretim ortamı tanılaması için tam uygulama tanımlayıcısını kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz ID ön ekini çözümler ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file` birbirini dışlar. Yerel makine için `--node` seçeneğini belirtmeyin. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Canlı TUI panosu — süreç başına CPU / RSS / yeniden başlatma sayılarını gerçek zamanlı gösteren terminal uygulaması. `q` ile çıkılır.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden alınan bileşik sağlık raporu.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Mevcut CPU / bellek / gecikme / RPC sayaçlarının anlık görüntüsü.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, bildirilen hazırlık durumunu ve HTTP/TCP erişilebilirliğini denetler. Canlı bir süreç veya HTTP 200 yanıtı, başarısız olmuş bir uygulama denetimini geçersiz kılamaz. Uygulama adı belirtilmediğinde her yerel uygulamayı ve bildirilen yığın altyapısını içerir.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` komutunu kullanın. Herhangi bir denetim bozulmuş veya sağlıksız olduğunda hem insan tarafından okunabilir mod hem de JSON modu 1 çıkış koduyla sonlanır; JSON çıktısı tekil denetimleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Bilinen ana bilgisayarlarda henüz kayıt defterinde olmayan Omnitron tarafından yönetilen süreçleri bulmak için Docker + SSH taraması yapar. Mevcut bir filoyu içeri aktarırken kullanışlıdır.

## Ölçeklendirme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında bildirilen tek bir süreç havuzunu yeniden boyutlandırır. Süreç adı zorunludur; klasik uygulamalar ve tekil (singleton) süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tam sayı olmalıdır. Sabit bir havuz 1 ile yapılandırılmış `maxInstances` değeri (maksimum yapılandırılmamışsa bildirilen boyut) arasındaki değerleri kabul eder. Otomatik bir havuz, bildirilen başlangıç boyutunu minimum olarak korur ve yapılandırılmış maksimumunu ya da belirtilmemişse başlangıç boyutunun dört katını kullanır.

Bu işlem yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını yeniden yazmaz; yeniden başlatma bildirilen boyutu geri yükler ve otomatik ölçeklendirme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını raporlar. Ajanlar için `omnitron --json scale <app> <count> --process <name>` isteği, gözlemi ve `lifetime: "until-restart"` alanını döndürür. Gönderilen bir istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa yeniden denemeden önce o havuzu inceleyin.

Owner `processPoolResize@1` yeteneğini duyurmalıdır. Daha eski bir owner, uygulamayı değiştirmeden isteği reddeder. Yalnızca backend'i güncellemek çalışan bir owner'a bu yeteneği eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulum üzerinde tek bir geçiş yaparak sorunları, onları tanımlayan kanıtlarla ve düzelten komutla birlikte raporlar.

Daemon üzerinden değil doğrudan veritabanını okur; çünkü şeması kaybolmuş bir daemon yine de RPC'lere sorunsuz yanıt vermeye devam eder.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar; dolayısıyla bu tablo çıktının kullandığı listeyle aynıdır:

| Alan | Neye bakar |
| ---- | ---------- |
| `daemon` | Yanıt verip vermediği, ne kadar hızlı olduğu, yakın zamanda yeniden başlatılıp başlatılmadığı, metrikleri toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ve alt süreçleri ile talep ettikleri portlara karşılık yanıt verdikleri portlar |
| `disk` | Örnek dosya sistemindeki boş alan ve Linux RAID veya NVMe sağlığı. [Bir depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerleri, sağlık durumları, yayımlanan portları ve yığından kopmuş konteynerler |
| `db` | Erişilebilirlik, daemon'ın ihtiyaç duyduğu tablolar, bekleyen geçişler ve yalnızca büyük olmaktan ziyade şişmiş bir tablo |
| `build` | Derleme çıktısından daha yeni kaynaklar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski bir daemon |
| `webapp` | Konsolun sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşmadığı |
| `logs` | Günün hatalarına tek bir mesajın hakim olması; tek bir mesaj hakim değilken tekrarların hakim olması; satırların iki kez depolanması; bir işlemin sınırsız şekilde yeniden denenmesi |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek okumasının ulaşıp ulaşmadığı |
| `project` | Daemon yerine doğrudan dosyadan okunan her kayıtlı projenin yapılandırması |
| `auth` | Hangi RPC metotlarının kimlik bilgisi olmadan yanıt verdiği ve daemon'ın bu ana bilgisayar dışından erişilebilir olup olmadığı |
| `doctor` | Bir boşluğun asla sessiz kalmaması için kendi başına başarısız olan bir denetim |

| Seçenek | Etki |
| ------- | ---- |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |

Herhangi bir bulgu `error` önem derecesine sahip olduğunda çıkış kodu `1` olur, bu nedenle bir CI kapısı (gate) olarak çalışır.

**"Sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir denetim, çalışıp hiçbir şey bulamayan bir denetimden ayrı raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı kendisiyle birlikte beş denetimi, yanıt vermeyen bir daemon ise yedi denetimi devre dışı bırakır. Bu bölüm olmasaydı sessiz bir boşluk ile temiz bir sonuç birebir aynı görünürdü ve bir operatörü zıt yönlere yönlendirirdi.

`--json` çıktısında aynı ayrım iki alandır:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok` "hiçbir şey bulunmadı"; `complete` ise "her şeye bakıldı" anlamına gelir. Yalnızca `ok` değerini okuyan bir kapı, sağlıklı bir kurulumu incelenmemiş bir kurulumdan ayıramaz.

Bulgular kararlı bir `id` taşır — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` vb. Bir `skipped` girdisi, denetiminin hangi id altında raporlayacağını veya bir denetim birden fazla bulgu raporluyorsa `prefix.*` biçimini adlandırır.

`project.config-unloadable` bulgusunu ihtiyacınız olmadan önce bilmeye değer: daemon yükleyemediği bir yapılandırmaya karşı hiç uygulama olmadan başlamak yerine başlamayı reddeder; dolayısıyla bu bulgu, o projenin dizininde başarısız olmuş bir `omnitron up` komutunun size söyleyeceği şeydir. Denetim daemon'a sormak yerine dosyaları okur; çünkü saatler önce yüklediği bir yapılandırmayı tutan bir daemon, dosyanın o zamandan beri düzenlenip düzenlenmediğini bilemez.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derin tanılama — sunulan servisler, bellek dökümü, bekleyen istekler.

| Seçenek | Etki |
| ------- | ---- |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafiğini oluşturur |
| `--format <mermaid|dot|json>` | Grafik biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafiği tek bir belirteç (token) + kapanışıyla sınırlar |
| `--direction <ancestors|descendants|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulamada bir RPC metodu çağırır:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON gibi göründüklerinde JSON olarak, aksi takdirde dize olarak ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulama için çözümlenmiş ortam değişkenlerini gösterir (proje / yığın / uygulama bazlı geçersiz kılmalar birleştirildikten sonra).

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç denetimlerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ----- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Bir uzak düğüm kaydeder (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı kaldırır |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias>` | Çalışan rolleri, owner gözlemlerini ve uygulama süreçlerini inceler |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde toplu görünüm sağlar.

| Komut | Etki |
| ----- | ---- |
| `omnitron fleet status` | Filo genelinde durum |
| `omnitron fleet health` | Filo genelinde sağlık |
| `omnitron fleet metrics` | Filo genelinde birleştirilmiş metrikler |

Kayıtlı bir Linux sistemi için [dağıtım ve geçiş](./cluster.md#linux-system-delivery) bölümünü izleyin.
Uygulama varlıkları için [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway) bölümüne bakın.

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ----- | ---- |
| `omnitron cluster status` | Doğrulanmış yetki, neden, kiralama (lease) güncelliği, epoch ve alıcı-çitli (recipient-fenced) işlemler. `--json` destekler |
| `omnitron cluster step-down` | Yönetici olarak mevcut kiralamayı (lease) serbest bırakır |

Küme işlemleri, daemon yapılandırmasında `cluster.enabled: true` olmasını gerektirir.

## Gizli Veriler (durağan hâlde şifreli) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ------- | ------ |
| `omnitron secret set <key>` | Gizli terminal girdisi veya stdin kullanarak bir gizli veri kaydedin |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girdisi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli veriyi okuyun |
| `omnitron secret list` | Tüm anahtarları listeleyin (değerler gizlenir) |
| `omnitron secret delete <key>` | Bir gizli veriyi silin |

Daemon, SQLite durum deposunda şifreli bir zarf saklar; eski `~/.omnitron/secrets.enc` dosyası yalnızca eski bir geçiş kaynağıdır. Kasaya yazma işlemlerinin sahibi çalışan daemon'dır. Reddedilen bir RPC yazma işlemi hiçbir zaman dosyalarını değiştirmeye geri düşmez.

Bir terminalde yankılama olmadan girmek için değeri atlayın veya güvenli bir kaynaktan stdin üzerinden besleyin. Girdi 64 KiB ile sınırlıdır; sondaki bir LF veya CRLF kaldırılır. Boş girdi ve çakışan konumsal/`--stdin` kaynakları reddedilir. Konumsal değerler uyumlu kalmaya devam eder, ancak kabuk geçmişi ve süreç argümanları bunları açığa çıkarabileceği için bir uyarı verir. `secret get` değeri kasıtlı olarak yazdırır; yalnızca bu çıktı amaçlandığında kullanın.

Referansları proje yapılandırmasında tutun; örneğin `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referanslar değeri hangi uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak dosyalara, önyüz paketlerine veya komut argümanlarına koymayın. Durağan hâlde şifreleme, kasa parolasını, durum yedeklerini ve ana bilgisayar hesabını koruma ihtiyacını ortadan kaldırmaz.

Uzak dağıtım, kimlik bilgilerini komut argümanlarına gömmek yerine çözümlenmiş yapılandırmayı ve geçiş ortamını Xec'in SSH stdin kanalı üzerinden gönderir. Mevcut dağıtım kiralaması bu işlemleri sınırlamaya devam eder. Düğüm yapılandırması özel dosyalarda (0600) somutlaştırılır; böylece uygulamalar denetleyiciden bağımsız olarak yeniden başlatılabilir; o ana bilgisayarın bir yöneticisi bunu okuyabilir. Geçiş çıktısı ortak tanılama gizleyicisini kullanır, ancak uygulamaların yine de gizli değerlerin kendisini yazdırmaktan kaçınması gerekir. Başarısız veya kesintiye uğramış geçişler otomatik olarak yeniden denenmez: tekrar çalıştırıp çalıştırmayacağınıza karar vermeden önce kayıt defterini inceleyin.

## Dağıtım {#deployment}

### Yığın dağıtımı ve geri alma {#stack-deployment-and-rollback}

Derlenmiş bir sürümü `omnitron stack start <project> <stack> --release <id>` ile dağıtın. Önceki bir sürüme dönmek için gözden geçirilmiş önceki kimlikle aynı iş akışı kullanılır. Kabul, geçerli aktarım denetimleri ve hazırlık durumu yine uygulanır. Yerel bir yığın için hazırlık, kontrollü geçiş ve geri alma konularında [Yerel bir yığını sabitleyin](./releases.md#pin-a-local-stack) bölümüne bakın.

`omnitron deploy app` ve `omnitron rollback` korunan ret komutlarıdır: uygulamaları değiştirmeden sıfır olmayan bir çıkış koduyla sonlanırlar. Eski uygulama bazlı yolları mevcut kodu yeniden başlatabiliyordu ancak istenen bir sürümü kuramıyor veya daha önceki bir yapıtı geri yükleyemiyordu. İlgili RPC mutasyonları da veritabanı veya süreç değişikliklerinden önce reddeder. Tarihsel bir kayıtta bir strateji etiketinin kabul edilmesiyle herhangi bir rolling, blue-green veya canary dağıtımı ima edilmez.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapıtını göndermeden veya başlatmadan derleyin. Kaynak commit'leri, bildirimler ve kapılarla bir sürüm derlemek için `omnitron release build` kullanın.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Çalışan yığın için Tor gizli servis onion adreslerini gösterin. Üst düzey komuttur; bayrak almaz.

## Altyapı {#infrastructure}

Uygulamanın `omnitronConfig.infrastructure` yapılandırmasına göre sağlanan altyapı kapsayıcılarını (Postgres / Redis / MinIO / özel) yönetin.

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapı servislerini sağlayın ve başlatın |
| `omnitron infra down` | Mevcut tekil yapılandırmanın sahip olduğu kapsayıcıları kaldırın ve birimlerini koruyun. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana bilgisayarı inceleyin veya kayıtlı bir yığını çözümleyip yerel kapsayıcılarını ya da uzak düğüm bazlı gözlemlerini gösterin. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüleyin |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açın veya tek seferlik SQL çalıştırın. Komut istemcinin çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açın veya seçili veritabanında bir Redis komutu yürütün. |
| `omnitron infra migrate [app] [--dry-run]` | Tekil bir ekosistemde, seçilen uygulamaları paket geçiş betiklerine çözümleyin ve her paketi bağımlılık sırasına göre bir kez çalıştırın. `--dry-run` ile paketleri önizleyin. Başarısız olan bir betik diziyi durdurur ve ait olduğu uygulamayı belirtir. |
| `omnitron infra reset --yes` | Sahip olunan kapsayıcıları mevcut birimlerini kullanarak yeniden oluşturun. |

Doğrudan altyapı mutasyonları tekil bir kurulum gerektirir. Adlandırılmış yığınlar bildiren projeler için kapsayıcıları sağlamak veya kaldırmak üzere proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü aracılığıyla kabul gerektirir. Doğrudan kapsayıcı işlemleri sahipliği doğrular ve kaldırmadan önce gözlemlenen Docker kimliğini kullanır.

## Ardışık Düzenler (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafiğini çevrimdışı doğrulayın. |
| `omnitron pipeline list` | Tüm ardışık düzenleri listeleyin |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturun veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştirin |
| `omnitron pipeline run <id> [--params-file <file>]` | Mevcut revizyonu okuyun ve yürütme için gönderin |
| `omnitron pipeline status <runId> [--json] [--output]` | Adımları, denemeleri, durumu ve isteğe bağlı olarak saklanan çıktıyı inceleyin |
| `omnitron pipeline cancel <runId>` | İptal isteğinde bulunun ve sahip olunan yürütmeyi bekleyin |

Tüm ardışık düzen RPC yöntemleri `admin` gerektirir. Parametreler kaynak ikamesi değil, veridir. Başarısız, iptal edilmiş ve kesintiye uğramış çalıştırmalar sıfır olmayan bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışı için [Xec otomasyonu](./automation.md) sayfasına bakın.

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Tek bir veritabanını veya argüman verilmediğinde yerel olarak sağlanmış tüm yığın veritabanlarını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Tek bir bucket'ın mevcut nesne içeriklerini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Tek bir yığının onion kimliğini yakalar |
| `omnitron backup full` | Bu ana bilgisayardaki yığın veritabanlarını, bildirilen MinIO bucket'larını, Tor anahtarlarını ve daemon durumunu dolaşır |
| `omnitron backup list` | Yedeklemeleri ID, yığın, hedef ve bucket bilgileriyle listeler |
| `omnitron backup restore <id>` | Kaydedilen kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Tek bir veritabanını, `all` veritabanlarını veya bir `full` geçişini zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, en son sonuçlarını ve sonraki çalışmayı gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Tekrarlanan bir `all` veya `full` geçişinden tek bir yerel veritabanını hariç tutmak için, zamanlamanın sahibi olan daemon üzerinde bir [zamanlanmış veritabanı hariç tutma](./configuration.md#scheduled-database-exclusions) yapılandırın. `omnitron backup schedules`, yalnızca manuel yedekleme için kullanılabilir olan veritabanlarını belirtir. JSON çıktısı, yüklenen `scheduledDatabaseExclusions` alanını ve her geçişin `excludedDatabases` listesini içerir. Manuel bir `omnitron backup create catalog/dev/cache` komutu seçilen veritabanını yine de yakalar.

Kaynak yedeklemeleri için açık proje ve yığın adını kullanın. Uygulama yazıcıları durdurulmuşken tutulan altyapı adreslenebilir kalır. Daemon, konteyner sahipliğini doğrular ve değişmez ID'sini kullanır. Arşiv indeksi projeyi, yığını ve bucket'ı kaydeder; geri yükleme, başka bir yığın seçmek yerine kullanılamayan bir kaynağı reddeder. Kaynak meta verisi olmayan eski arşivler, tam olarak bir uygun yerel hedef gerektirir. Eski nesne arşivleri `storage` bucket'ına işaret eder.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme yönetici yetkisi gerektirir. CLI ve Console istemcileri `OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`, `{ project, stack, kind: 'storage-objects', bucket }` veya `{ project, stack, kind: 'tor-keys' }` parametrelerini kabul eder.

Bir `full` geçişi, bildirilmemiş bucket envanterleri ve hatalar da dahil olmak üzere her hedefi bağımsız olarak raporlar. İsteği alan daemon üzerindeki sağlanmış kaynakları kapsar; uzak daemon'larla otomatik olarak iletişime geçmez. MinIO bucket envanteri yığının bildirilen `buckets` tanımından gelir. Açık yapıt yakalama komutu, aynı sağlanmış servis üzerindeki başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme boru hattı üzerinden akışla aktarılır. Her işlemin kendine ait özel bir kimlik bilgisi dizini vardır; kimlik bilgileri ana bilgisayar komut argümanlarında görünmez. Bir anlık görüntü yalnızca aktarım ve arşiv doğrulaması tamamlandıktan sonra yayımlanır. Kopyalama sırasındaki envanter değişiklikleri, desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde çakışan adlar açık bir hataya yol açar.

Bu nesne arşivleri S3 sürüm geçmişini, politikaları, nesne meta verilerini veya etiketleri değil, yalnızca mevcut baytları korur. Tam geçiş, servisler genelinde atomik bir anlık görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları durdurun. Geri yükleme, arşivlenmiş anahtarların üzerine yazar, diğer anahtarlara dokunmaz ve mevcut bir bucket gerektirir. Geri yükleme kesintiye uğrarsa, yazıcıları yeniden başlatmadan önce hedefi uzlaştırın.

Veritabanı dökümleri, yerel işlem, sıkıştırma, dosya yazımları ve yayımlama için özel bir hazırlık (staging) dosyası ve tek bir son tarih kullanır. Varsayılan veritabanı aktarım bütçesi, döküm veya geri yükleme başına 30 dakikadır. Bunu [veritabanı yedekleme politikası](./configuration.md#database-backup-policy) bölümünde açıklandığı şekilde her daemon üzerinde yapılandırın. Hedef münhasıran oluşturulur; mevcut bir dosyanın üzerine asla yazılmaz. Başarılı bir yayımlama onaylanmadan önce dosya içerikleri ve kapsayan dizin senkronize edilir. Yayımlama veya indeksleme doğrulanamazsa, tamamlanmış hedef korunur ve hata mesajında dosyanın adı ile belirsizliğin kaynağı belirtilir. İşlemi tekrarlamadan önce bu yolu ve yedekleme indeksini inceleyin.

Geçmiş `.meta.json` kayıtları, yalnızca SQLite indeksi aynı kimliği ve meta verileri kalıcı olarak doğruladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt veya başarısız dosya kaldırma işlemi, kaynağı daha sonra yeniden denenmek üzere saklar. Bu, indeksi korur; bir arşivin uygulamasının verilerini geri yükleyebileceğini doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfır olmayan bir CLI çıkış kodu döndürür. Geri yükleme ve zamanlama değişiklikleri pozitif bir onay gerektirir. Okuma komutları, eksik tanılama verilerini boş bir indeksten ayırt eder ve hiçbir yedekleme veya zamanlama bulunmadığında bile kapsanmayan yığınları göstermeye devam eder. Daha önce başarısız olmuş bir zamanlanmış geçiş, diğer yönleriyle başarılı olan bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında geçerli veritabanı aktarım bütçesini raporlar; `--json` aynı tanılama verilerini döndürür. Süresi dolmuş bir bütçe başarısız bir işlemdir, asla başarılı bir kısmi yedekleme değildir. PostgreSQL geri yüklemeleri kişisel `psql` başlangıç dosyalarını yoksayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de bir zaman aşımı hedefe zaten uygulanmış ifadeleri geri alır: geri yükleme tek bir işlem (transaction) değildir. Yeniden geri yükleme yapmaya veya başka bir şekilde kurtarma uygulamaya karar vermeden önce yazıcıları durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin çıkış yapması, konteyner içindeki komutunun durduğunu kanıtlamaz. Boru hattı, sonlandırma iddiasında bulunmak yerine çözümlenmemiş temizliği raporlar. Veritabanı bütçesi bu daemon üzerindeki her PostgreSQL dökümü veya geri yüklemesi için geçerlidir; S3 aktarımları ve Tor arşivleri ayrı limitlere sahiptir. Veritabanı bazında geçersiz kılmalar ve doğrulanmış konteyner içi exec sonlandırması uygulanmamıştır.

### Bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.** Bu komutlar mevcut `OmnitronBackups` işlem sözleşmesini dışa açar. Denetleyici ile aynı alındıları kullanırlar; ayrı bir CLI iş kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations`, tamamlanmamış yedekleme ve geri yükleme girişimlerini listeler. Tam bir UUID ile verildiğinde, sonlandırılmış geçmişi dahil olmak üzere o girişimi okur. İnceleme salt okunurdur. İptal ve uzlaştırma işlemleri yönetici yetkisi ve incelenen tam revizyonu gerektirir. Bayat bir revizyon, daha yeni bir revizyon getirip eylemi tekrarlamadan başarısız olur.

`reconcile` aynı yürütmeyi gözlemler; asla bir döküm veya geri yükleme işlemini tekrarlamaz. `cancel` ise yürütme sahibinden o girişimi durdurmasını ister ve sınırlı bir süre içinde onayını bekler. Başarılı bir uzlaştırma **failed** (başarısız) bir yedekleme döndürebilir: bu, durdurulmuş yürütmenin doğrulandığı anlamına gelir, bir arşiv oluşturulduğu anlamına gelmez. Tamamlanmamış veya bilinmeyen bir sonuç, JSON hatası içinde tam alındı ile birlikte sıfır olmayan bir çıkış kodu ve `BACKUP_OUTCOME_UNCONFIRMED` döndürür. İncelenmemiş bir girişim kaynak talebini korur. Her iki komut da tamamlanmamış bir arşivi terfi ettirmez veya oluşturulması onaylanmamış bir konteyner ID'si uydurmaz.

`982499fb` ile derlenmiş bir arka uçta, süresi dolmuş bir veritabanı aktarımı `BACKUP_DEADLINE_EXCEEDED` kodunu taşır. Harekete geçmeden önce `state` alanını okuyun. `failed` durumundaki bir alındı, yürütmenin sona erdiğini doğrular. `unknown` durumundaki bir alındı ise son tarihin dolduğunu ve yürütmenin hâlâ uzlaştırmaya ihtiyaç duyduğunu gösterir. İşlem UUID'si, alındıyı aktarım aşaması ve arşiv bayt sayısıyla birlikte daemon tanılamasına bağlar. Daha önceki derlemelerde, bir alındı yalnızca `BACKUP_FAILED` raporluyorsa eşleşen zamanlanmış geçişe veya daemon hatasına bakın.

### Bilinmeyen bir yedeklemeyi inceleme {#backup-unknown-review}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.** Yürütücü uzlaştırması bir veritabanı yedeklemesinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı olduğunu, başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeklemeye izin vermek için `omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut, kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve incelenen revizyonu orijinal alındıya kaydeder. Durumu `unknown` olarak kalır; tamamlanma kanıtı veya onaylı bir arşiv yoktur. Mevcut arşivler ve çözümlenmemiş hazırlık dosyaları bozulmadan kalır. Eski işlem ID'si tekrar çalıştırılamaz. **Yeni** bir yedekleme ID'si veritabanını talep edebilir; ancak yerel uzlaştırma eski yürütmenin durduğunu veya mevcut olmadığını doğrulayana kadar bu kaynak üzerindeki geri yükleme ve diğer etkiler engellenmiş olarak kalır. Denetleyici, girişimin sahibi olmaya devam ederken veya bir çalışma zamanı devri hazırlarken incelemeyi reddeder. `backup operations` incelenmiş bilinmeyen girişimleri göstermeye devam eder.

Sıfır çıkış kodu yalnızca incelemenin kaydedildiğini doğrular. Kesintiye uğramış bir yanıtın ardından, kararı daha yeni bir revizyonla tekrarlamak yerine orijinal alındıyı inceleyin. İptal ve uzlaştırma kendi sonuç kontrollerini korur.

Bu RPC'den önceki bir denetleyici için `--offline`, aynı işlem günlüğünü kullanır. Yönetilen tüm servislerin normal yaşam döngüsü üzerinden durdurulmasını, kayıtlı sahibin temiz bir şekilde kapanmasını ve yerel süreç kanıtını ve yedekleme incelemesini destekleyen seçili bir çalışma zamanını gerektirir. Komut servisleri kendisi **durdurmaz**. Bu yoldan önce bakım penceresini ve geri alma planını hazırlayın; normal çevrimiçi komut, bunu destekleyen bir denetleyicide kapatma gerektirmez.

Bir inceleme kaydedildikten sonra çalışma zamanı seçimi, arka uç değişimi ve kurtarma işlemleri, geçmişini ve geri yükleme kısıtlamasını koruyamayan bir denetleyiciyi reddeder. Uygulama sürümleri veya yürütme sahibi önceki sürümlerine dönse bile, geri alma uyumlu bir arka ucu korumalıdır. Bu bir kabul kararıdır; eksik yürütme alındısının onarımı değildir.

Zamanlamalar daemon yeniden başlatmalarında kalıcıdır; daemon kapalıyken çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama işlemleri arka uç devrini engeller. Hazırlık aşaması zamanlama kabulünü duraklatır ve iptal edilen bir devir, kalıcı zamanlamaları yeniden etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de sınırlar. Arşiv kaldırma eşzamansızdır; bu nedenle büyük dosya silme işlemleri RPC veya kalp atışlarını durdurmaz. Tek bir arşivin geri yüklenmesi ve silinmesi sıralı hale getirilir; bağımsız arşivler bağımsız kalır. Bir silme işlemi yalnızca dosyaları ve indeks girdisi kaldırıldıktan sonra onaylanır. Hata durumunda, yeniden denemeden önce raporlanan ID'yi inceleyin: indeks tamamlanmamış temizliği korurken dosyalar zaten silinmiş olabilir. Listeleme işlemi bu silme işlemini asla örtük olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir deployment'ı ölçekler |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel / sanal makineleri kaydedin. `remote daemons` kavramından farklıdır — düğümler, bir daemon çalıştırabilen veya çalıştırmayabilen SSH hedefleridir.

| Komut | Etki |
| ------- | ------ |
| `omnitron node list` (takma ad `ls`) | Kayıtlı düğümler ve en son gözlemlenen bağlantı durumu. `--json`, tam kimlikleri `data.nodes` içinde döndürür. |
| `omnitron node add ...` | Bir düğüm kaydeder (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü günceller |
| `omnitron node remove <id>` (takma ad `rm`) | Bir düğümü kaldırır |
| `omnitron node check [id]` | Bağlantı denetimi (belirtilmezse tüm düğümler) |
| `omnitron node ssh-keys` | `~/.ssh/` içindeki kullanılabilir SSH anahtarlarını listeler |
| `omnitron node reconcile <node>` | Geçmişteki doğrulanmamış metrikleri inceler; yalnızca yönetici |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir worker'dan [işaretli test olayı](./observability.md#alert-drill) kuyruğa alır ve doğrular. Yönetici yetkisi gerektirir. |

Filo otomasyonu için `omnitron --json node list` kullanın. Her düğüm tam kimliğini, uç noktalarını, çalışma zamanını, etiketlerini ve en güncel durumunu içerir. Null durum, denetleyicinin henüz bir gözlemi olmadığı anlamına gelir. Aynı komut daha eski denetleyicilerle de çalışır.

SSH anahtarı kimlik doğrulaması için düğüm kayıt defteri bir dosya referansı veya şifrelenmiş bir özel anahtar saklar. Bir düğümü okurken veya düzenlerken satır içi anahtar için **Keep stored key** (Kayıtlı anahtarı koru) görünür. Bir düğümün ana bilgisayarını, portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlangıç sırasında kasaya (vault) taşınır. Kasa kullanılamıyorsa, kurtarma amacıyla özgün kimlik bilgisi korunur ve denetleyici bekleyen geçişi bildirir.

`node reconcile`, `--restore` sağlanmadığı sürece salt okunurdur. Tutulan kaynak örnekleri özgün zaman damgası, değer ve normalleştirilmiş etiketleri kullanarak PostgreSQL ile karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler Titan'ın kalıcı depolama işlemi aracılığıyla geri yüklenir. Kaynak, kanıtı yalnızca bu işlemin onaylanmasından (commit) sonra kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder; bir sayfa en fazla 256 girdi ve 2 MiB içerir. JSON çıktısı sayıları, çözümlenmemiş kaynak satırlarını ve bir `continuation` nesnesini içerir. Bunun `after`, `through` ve `epoch` değerlerini `--after`, `--through` ve `--epoch` ile sürdürün. Başarısız bir onaydan sonra aynı imleci yeniden deneyin. Tamamlanmış bir onarımı yinelemek yeni örnekler oluşturmaz.

Kaynağın mutabakat (reconciliation) protokolünü desteklemesi gerekir. Doğrulanmamış girdisi olmayan daha eski bir düğüm işlem yapmadan (no-op) yanıt verir. Eksikleri bulunan daha eski bir düğüm için uyumlu bir güncelleme veya gözden geçirilmiş bir bakım worker'ı hazırlayın; komut sessizce SSH kodu çalıştırmaz. Bkz. [geçmiş mutabakat](./cluster.md#reconcile-historical-metric-receipts).

### `omnitron node add` bayrakları {#omnitron-node-add-flags}

| Bayrak | Zorunlu | Varsayılan |
| ---- | -------- | ------- |
| `--name <name>` | evet | — |
| `--host <host>` | evet | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (veya `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Gizli terminal istemi veya bir pipe üzerinden okuma |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

`--ssh-secret-stdin` ile etkileşimli bir terminal maskelenmiş bir istem gösterir: **Enter** parolayı veya anahtar parolasını (passphrase) gönderir, **Ctrl+C** ise düğümü değiştirmeden iptal eder. Bir pipe EOF'a kadar okunur; sondaki tek bir LF/CRLF kaldırılırken boşluklar korunur. Girdi 64 KiB ile sınırlıdır. Gizli bilgiler hiçbir zaman komut satırı argümanı olarak verilmez.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` işleminde gizli bilgi, `--ssh-auth` bunu açıkça değiştirmediği sürece düğümün kayıtlı kimlik doğrulama yöntemine aittir. Böylece anahtar kimlik doğrulamalı mevcut bir düğüm, `--ssh-auth key` tekrar edilmesine gerek kalmadan bir anahtar parolası alır.

## Webapp (konsol arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | React + Vite paketini derler |
| `omnitron webapp start [-f]` | Console'u başlatır ve otomatik başlatmayı etkinleştirir; `-f, --force` bu örneğe ait kapsayıcıyı açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'unu durdurur ve otomatik başlatmayı devre dışı bırakır |
| `omnitron webapp status` | Kapsayıcının durumunu ve yayınlanan adresini okur |
| `omnitron webapp open` | Otomatik başlatmayı değiştirmeden gerekirse geçici olarak başlatarak Console'u açar |

Omnitron 0.4.13, CLI ve daemon için tek bir Console yaşam döngüsü sunar. Başlatma işlemi, hizmet veren daemon'ın yerel yönetici soketini, yapılandırılmış portlarını ve yayınlama politikasını kullanır. Durum ve durdurma komutları Docker'ı bağımsız olarak inceler; dolayısıyla başarısız olmuş bir arka uç Console'unun durdurulmasını engellemez. Etkin ve gözden geçirilmiş bir çalışma zamanı güncellemesi, makbuzu son duruma ulaşana kadar Console değişikliklerini rezerve eder. Bu yerel yaşam döngüsü işlemleri yerleşik macOS/Linux kilitleme mekanizmasını kullanır.

Beş komutun tümü genel `--json` bayrağını destekler. Derleme çıktısı `distPath` ve `durationMs` alanlarını içerir; derleyicinin alt süreç çıktısı yakalanır. Start komutu gözlemlenen `running`, `healthy`, `port`, `url` ve `autoStart` değerlerini bildirir; stop komutu `stopped` ve `autoStart` değerlerini bildirir. Null `autoStart`, güncellenecek kayıtlı bir daemon yapılandırmasının bulunmadığı anlamına gelir. Open komutu sistem tarayıcı başlatıcısını bekler ve `browserOpened` ile önce Console'u başlatıp başlatmadığını bildirir.

Yaşam döngüsü hataları `outcome: "not-started"` (örneğin daemon mevcut değildir), `"unknown"` (kapsayıcı işlemi başarısız olmuştur ve kısmi değişiklikler yapmış olabilir) ve `"applied"` (Console eylemi tamamlanmıştır ancak sistem tarayıcısını açmak gibi sonraki bir adım başarısız olmuştur) durumlarını ayırt eder. Uygulanan bir sonuç geri alma (rollback) değildir. Yeniden denemeden önce `omnitron --json webapp status` çıktısını inceleyin.


## Bilgi tabanı (MCP) {#knowledge-base-mcp}

| Komut | Etki |
| ------- | ------ |
| `omnitron kb mcp` | Yapay zeka asistanları için MCP stdio sunucusunu başlatır |
| `omnitron kb index [--full] [--watch]` | Bilgi tabanını yeniden indeksler |
| `omnitron kb status` | Bilgi tabanı indeks sağlığı ve istatistikleri |
| `omnitron kb query <question>` | Bilgi tabanına karşı bir sorguyu test eder |

## Çıkış kodları {#exit-codes}

| Kod | Anlam |
| ---- | ------- |
| `0`  | Başarılı |
| `1`  | Genel hata (RPC hatası, yapılandırma hatası vb.) |
| `2`  | Daemon'a ulaşılamıyor |
| `3`  | Yetkilendirme başarısız |

`--json` çıktısıyla birleştirildiğinde bu, herhangi bir CI veya ajan hattını yönetmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — betiklenebilir herhangi bir denetim için `jq` aracına yönlendirin.
- **`omnitron logs my-app -f --grep error`** — sık tekrarlanan bir desende canlı takibi daraltın.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için tırnak içine alınmış JSON dizgesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda nelerin çalıştığını denetlemek kazara çift başlatmayı önler.
- Ajan iş akışlarında **`omnitron --json`** kullanın — biçimlendirilmiş çıktıyı kesinlikle ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release` proje ve çalışma zamanı commit'lerinden yapıtları (artifact) derler ve doğrular. Derleme, tasdik (attestation), yapıt deposu aktarımı ve saklama komutları için [Sürümler ve doğrulama](./releases.md) sayfasına bakın.

Geçerli yığın durumlarını, düğüm erişilebilirliğini ve uygulama sayılarını son kaydedilen dağıtımlarının yanında görmek için `omnitron release status <project>` komutunu kullanın. `--json` aynı kanıtı taşır. `2` çıkış kodu, bildirilmemiş bir geçerli sürüm kimliği de dahil olmak üzere eksik bir yanıtı işaret eder; "hiçbir şey dağıtılmamış" olarak yorumlanmamalıdır. `release list` ve `show`, söz konusu yapıtların şu anda çalışmakta olduğu iddiasını değil, denetleyici yapıtlarını ve denetim geçmişini açıklar.

`omnitron release status <project> --inspect-installed`, her yığının tutulan arşivlerinin, önyükleme (bootstrap) dosyalarının ve bildirilen çerçeve derlemesinin açık ve salt okunur bir incelemesini ekler. Uygulamaları yeniden başlatmaz veya başlatma kanıtlarını değiştirmez. Arşiv SHA-256 özeti ve bayt sayısı eşleşen her katalog sürümünü tanımlar; değişiklikler, belirsiz eşleşmeler ve kullanılamayan düğüm arka uçları görünür kalır. JSON bu sonuçları, doğrulanmış başlatma makbuzlarından ve denetim geçmişinden ayrı olarak `installed` alanında tutar. Eşleşen bir önyükleme dosyası kısmi bir denetimdir; kurulu veya yüklü tüm kodun kanıtı değildir. Bu işlem görüntüleyiciler tarafından kullanılabilir ve düğüm, arşiv ve süre sınırlarıyla kısıtlıdır.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Projenin hesap aracını uzak bir yığın üzerinde çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını kasada saklar; `--show` ve `--census` bunu inceler. `--remove` hesap kimliğini gerektirir. Rol modelini ve araç uygulamasını proje sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi bakım kilidini okur. `on --minutes 15` süreli bir kilit ayarlar; `off` kilidi kaldırır. |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak daemon üzerinde adı belirtilen uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Denetleyici hesabı altında mühürlü Linux derlemelerini kabul eder. Özdeş içe aktarımlar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özetleri (digest) listeler. `--json` destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir toplu işi kaydeder ve yeterlilik denetimini başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply` her düğüm yeterlilik aldıktan sonra planı gönderir. `--wait` yeterlilik veya etkinleştirme sürecini takip eder. Eşgüçlü (idempotent) gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | Gözden geçirilmiş yönetilen arka uç güncellemesini planlanan sırada başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilen planı ve her sunucunun sonucunu okur. Takip etmek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id>` | Belirsiz bir sonucu geçerli düğüm kanıtlarıyla karşılaştırarak denetler. |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` saklanan sürümleri kontrol eder. Kirli bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini yazdırmadan bir kasa gizli anahtarı üretir. `--bytes` 16–1024 aralığını kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex kabul eder. |
| `omnitron secret copy <from> <to>` | Bir değeri yazdırmadan kasa anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana bilgisayar hizmetlerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Kontrol düzlemi değişikliklerini en yeniden eskiye doğru listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfaya `--before-id <entry-id>` ile devam edin; iki imleç seçeneğini birleştirmeyin. `--limit` 1–500 aralığını kabul eder, varsayılan 50'dir. |

Hesap temizleme kipleri projenin aracına aittir: `--leftovers` bir sayım (census) gerçekleştirir, `--leftovers rehearse` geri alınan işlemlerde kaldırmayı önizler ve `--leftovers apply` kalıcı kaldırma talebinde bulunur. Temizliği uygulamadan önce sayımı ve proje politikasını inceleyin.

Filo planı makbuzları her hedefin `backupOperations` alanını açığa çıkarır. CLI ve Console, planı uygulamadan önce bunların kimliklerini, revizyonlarını ve kaynaklarını gösterir. Tamamlanmış arşivler erişilebilir kalır. Bitmiş bir denemenin iptal edilmesine gerek yoktur; değişen veya yeni etkin denemeler yeni bir gözden geçirme gerektirir. Otomatik geri alma, planlamadan sonra başlatılan yedeklemeleri iptal etme yetkisi taşımaz.

## Filo kurtarma ve ana makine ingress'i {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` komutu, seçilen düğümden (node) ilgili makbuzu kullanarak bir paket etkinleştirmesini (bundle activation) kurtarmasını ister. İlgili işlem tarafından üretilen makbuzu kullanın; kurtarma işlemi yeni bir sürüm (release) veya rastgele dosyaları dağıtmak için kullanılan bir komut değildir.

`omnitron infra ingress`, uygulama yığınlarından bağımsız olarak ana makineye ait ingress'i yönetir. `status` yapılandırılmış ve gözlemlenen nesli (generation) okur; `recover` kesintiye uğramış bir yayını kurtarır. Manifest tabanlı işlemler, karşılaştır-ve-değiştir (compare-and-swap) kontrolleri için beklenen nesli kullanır; böylece eski bir plan daha yeni bir sahip durumunun üzerine yazamaz. Kullanılabilir işlemler için `omnitron infra ingress --help` çıktısına bakın ve hedef ana makine ile sahibe ait JSON manifestini sağlayın.

Kontrollü bir bakım penceresi için sahibin alan adlarını, TLS'yi ve ayrılmış bağlantı noktalarını koruyun ve her rotanın konumları için `[{ "path": "/", "deny": 503 }]` kullanın. Servislerini veya statik bağlamalarını değiştirmeden önce doğrulayıp uygulayın. HTTPS `503`, `Retry-After: 60` ve `Cache-Control: no-store` döner; diğer sahipler kendi rotalarını korur. `infra ingress restore` için önceki nesli ve bakım sahibi revizyonunu saklayın. Trafiği yalnızca özel hazırlık (readiness) kontrolleri geçtikten sonra açın. Ingress'i geri yüklemek uygulama süreçlerini veya verilerini değil, yönlendirmeyi değiştirir. Bakım modu, açıkça yeni bir yayın veya geri yükleme yapılana kadar arka plan servisi (daemon) yeniden başlatmalarında da kalıcı olur.

## Console erişimi ve etkileşimli SSH {#console-access-and-interactive-ssh}

`omnitron access` ve `omnitron terminal`, Console ile aynı servisleri ve politikayı kullanır.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

Parola girişi, hesap sayfalandırma ve atomik rol değişiklikleri için [Console erişimi](./access.md) belgesine bakın. Bağımsız olarak doğrulanan ana makine parmak izi sabitlemeleri, oturum sahipliği ve `Ctrl+]` ile bağlantıyı kesme hakkında bilgi için [SSH çalışma alanı](./terminal.md) belgesine bakın.

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Gözden geçirilen kaydı çevrimdışı devreye alma ana makinesinde imzalar. Herkese açık imzalı kaydı yazmak için `--key-file` ve `--output` parametrelerini sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan arka plan servisinden etkin RPC izinlerini gösterir |
| `omnitron access users` | Devam imleci (continuation cursor) ile güvenli hesap dizinini listeler |
| `omnitron access create` | Gizli istemden veya stdin'den okunan bir parolayla hesap oluşturur |
| `omnitron access role` | Karşılaştır-ve-değiştir rol değişikliği ve oturum iptali yapar |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal eder |
| `omnitron node ssh-key` | Ana makine parmak izini inceler veya açıkça güvenir |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk başlatır |
| `omnitron terminal list` | Bu çağırana ait oturumları listeler |
| `omnitron terminal close` | Sahip olunan bir terminali kapatır |

## Dosya çalışma alanı {#file-workspace}

`omnitron files`, denetlenmiş Console dosya servisini paylaşır. Komutlar arasında `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` yer alır. Tümü `--json` bayrağını destekler; kontrollü değişiklikler gözlemlenen bir `--version` değeri kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` açıkça bir arşiv dosyası veya geri yüklenmiş klasör seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için [Dosya çalışma alanı](./files.md) belgesine bakın.

Yığın durdurma/durum JSON çıktısı, düğüm bazında onay içeren kalıcı bir `stopOperation` nesnesi barındırır.
Kayıp bir yanıt onaylanmamış sayılır ve CLI, gerekli tüm düğümler durdurmayı onaylayana kadar
başarısız çıkış koduyla sonlanır. Yeniden denemeler, mevcut tahsis (allocation) bağlamaları ve yükseltme ön koşulları için
[onaylı yığın durdurmaları](./projects.md#confirmed-stack-stops) bölümüne bakın.

## Ayrıca bakın {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Arka Plan Servisi (Daemon)](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servisler referansı](./services-reference.md) — her CLI komutunun hedeflediği
  RPC yüzeyi
- [Console](./console.md) — grafik arayüz (GUI) karşılığı
