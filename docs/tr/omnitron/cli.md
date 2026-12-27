---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Görevlere göre komutları bulun, bir incelemenin neye yetki verdiğini denetleyin ve ilgili operatör kılavuzuna ulaşın."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "3e88acbe54d411c7"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili dosyadır (binary). Yönetim komutları `~/.omnitron/daemon.sock` üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve migrasyon komutları CLI sürecinde çalışır; uygulama migrasyonları çalışan bir daemon olmadan da yürütülebilir.

Kurulumunuzdaki seçenekleri kontrol etmek için `omnitron <group> <command> --help` komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx) takip eder. Bazı komutlar yayımlanmış bir pakettekinden daha yeni bir denetleyici gerektirir.

## Çalışan bir düğümü denetleyin {#check-a-running-node}

Salt okunur kontrollerle başlayın. `edge` adını listedeki bir adla değiştirin.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Bilmek istediğiniz | Bakacağınız yer |
| --- | --- |
| İsteği hangi kod gönderdi? | CLI sürümü, uzak bir istek için bile komutu çalıştıran makineye aittir. |
| Düğümün tamamı güncellendi mi? | Her backend, owner ve guardian satırındaki paket ve Git commit bilgisini karşılaştırın. Bir backend devri (handoff), diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC** değerini, gözlem yaşını ve sahip (owner) dönemini (epoch) kontrol edin. |
| Çalışan bir uygulamanın neden PID'i yok? | Bir grupta birden fazla süreç olabilir. Terminalinizi genişletin ve adları, durumları ve PID'leri görmek için girintili süreç satırlarını okuyun. Tire işareti, o satır için bir PID sağlanmadığı anlamına gelir. |
| Uygulama istek sunmaya hazır mı? | Sağlık ve sürüm (release) doğrulaması için `omnitron stack status <project> <stack>` komutunu kullanın. Çevrimiçi (online) bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Eski eşler (peers) sürüm veya alt süreçleri atlayabilir. `not reported` değerini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteğinde bulunun ve döndürülen rolleri ve uygulama nesillerini (generations) inceleyin.

## Tek bir yığını inceleyin {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır. Ortaya çıkan komutu hedeflediğiniz denetleyiciye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin, bir anlık görüntü ile başlayın, ardından aynı süreçlerin iki sağlıklı gözlemini bekleyin. `reports` ve `dev` değerlerini kendi projeniz ve yığınınızla değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında bir ikame (replacement) çevrimiçi olabilir. CLI, her sürecin neslini, PID'ini ve yeniden başlatma sayısını; sürüm, başlatma ve altyapı kanıtlarıyla birlikte kontrol eder. Kimlik değişikliği yeni bir gözlem çifti başlatır. Zaman aşımı yığına dokunulmadan sonlanır.

Bir ön koşul eksikse, başlatmaya karar vermeden önce [planlanan değişiklikleri inceleyin](#stack-management). Uzak bir aktarım için işlemi [dağıtım kaydı](#trace-a-deployment) ile karşılaştırın. Aynı kapsamı [Console üzerinden de kontrol edebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam Değişkeni                 | Etki                                                                       |
| ----------------------------------------- | -------------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Makine tarafından okunabilir JSON; döndürücüleri ve biçimlendirmeyi gizler |
| `--version`                               | CLI sürümünü yazdır                                                        |
| `--help`                                  | Komut başına yardım                                                        |

`--json` destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }` sonucu döndürür; hatalar stderr üzerinde `{ "ok": false, "error": ... }` kullanır. Makine çıktısı açık bir eylem sözleşmesidir. Desteklenmeyen komutlar bayrağı **eylemlerini yüklemeden veya yürütmeden önce** çıkış kodu `2`, `JSON_OUTPUT_UNSUPPORTED` kodu ve `outcome: "not-started"` ile reddeder; işlemi gerçekleştirip ardından çıktısı hakkında şikayet etmezler. Bu durum `OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar (aliases) için de geçerlidir.

Bildirilen bir JSON komutu sonuç olmadan dönerse `JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi tamamlanmış olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar çıktılarını doğrular ve çıkmadan önce stdout ile stderr'i boşaltır; böylece büyük günlük dışa aktarımları başka bir sürece borulandığında (pipe) eksiksiz kalır. Hem JSON sonucunu hem de çıkış durumunu kontrol edin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ----- | -------- |
| **Daemon yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değiştirme** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Denetleyici derlemeleri** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Sürüm kabulü** | `stack check-release <project> <stack> <id>` |
| **Geliştirme SDK'sı** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proje** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topoloji** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Yığın (Stack)** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Uygulama yaşam döngüsü** | `start`, `stop`, `restart`, `reload` |
| **Bilgi** | `list` (takma ad `ls`), `status`, `config`, `init` |
| **İzleme** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Ölçekleme** | `scale` |
| **Tanılama** | `doctor`, `inspect`, `exec`, `env` |
| **Veritabanı şeması** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Uzak (Remote)** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Filo (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, [Linux sistem teslimatı](./cluster.md#linux-system-delivery), [ağ geçidi hazırlama](./releases.md#prepare-gateway) |
| **Küme (Cluster)** | `cluster status`, `cluster step-down` |
| **Gizli bilgiler (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Dağıtım** | `deploy app`, `deploy build`, `rollback` |
| **Altyapı** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Boru hatları (Pipelines)** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Yedekleme** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Düğümler** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Erişim** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Web uygulaması** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Bilgi tabanı** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topoloji çalışma alanı {#topology-workspace}

`omnitron topology refresh <project> [stack]` uygulamaları başlatmadan önyükleme (bootstrap) bağımlılık bildirimlerini özel SQLite içine açıkça yakalar. Yönetici (admin) yetkisi gerektirir, sınırlı ayrı okuyucu süreçler kullanır ve son başarılı üst veriyi korurken uygulama bazlı hataları döndürür. Grafik okumaları görüntüleyiciler (viewers) için erişilebilir kalır. Uygulama veya bağımlılık yeniden derlemelerinden sonra yenileyin; kaynak/yakalama zamanlarını ve kapsam uyarılarını `project topology` veya `topology show` ile inceleyin.

Bağımsız olarak sahiplenilen bir yerel yığın için hazırlanan bir adayın bildirimlerini okumak üzere `omnitron topology refresh <project> <stack> --release <id>` komutunu kullanın. Yönetici, önceki sürüm çalışırken bunları yakalayabilir. Bkz. [yerel sürüm hazırlığı](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` yapılandırılmış, istenen ve gözlemlenen yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>` revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular; `apply <project> <stack> <plan-id>` bu hedefi kabul eder. Kabul işlemi yürütülebilir yapılandırmayı değiştirmez veya bir migrasyon çalıştırmaz. Bkz. [topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı migrasyonları {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts` dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça daemon veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir önek seçer ve `down --steps N` bir soneki geri alır. `verify`, bütünlük bilinmediğinde veya uyuşmadığında 2 koduyla çıkar. Doğrudan `up` ve `down` tek başına (standalone) bir kurulum gerektirir. Kümelenmiş bir denetleyici şema değişikliği için incelenmiş backend şema iş akışını kullanın. Bkz. [migrasyon yapılandırması ve kurtarma](./migrations.md).

## Backend değiştirme {#backend-replacement}

`backend status --json`, çalışan arka plan servisinin (daemon) yerleşik
yürütmeyi destekleyip desteklemediğini bildirir. `backend upgrade <sealed-dist> --check` bir adayı ve
geri alma (rollback) yapısını doğrular. `--check` olmadan yalnızca yerleşik modda çalışan bir backend'i değiştirir.
`backend abort <checkpoint>` emekliye ayırma öncesinde hazırlığı iptal eder;
`backend recover <checkpoint>` ilgisiz bir canlı backend'in yerine geçmeyi reddeder; başlangıç seçimi yayını kesintiye uğradığında doğrulanmış bir ardılı uzlaştırabilir.
Genel backend API'si kullanılamaz durumdayken kesintiye uğramış bir etkinleştirmenin
salt okunur incelemesi için `--check` (`omnitron --json backend recover <checkpoint> --check`) geçin; `--check` hiçbir zaman denetim vermez, alındı (receipt) yazmaz veya bir backend başlatmaz.
Geri yüklenen hazırlanmış kaynağı hazır sertifikası yayınlayıp ardından `unconfirmed` bekletmesi altında çıkış yapan yönetilen bir macOS kullanıcı kurulumu için, sertifikalı kaydı incelemek üzere
`omnitron --json backend recover --certified-source --check` ve bir denetim noktası (checkpoint)
argümanı veya başka kurtarma bayraklarıyla birleştirmeden aynı sürümle devam etmeye yetki vermek için `omnitron --json backend recover --certified-source --review <sha256>` çalıştırın. Konumsal bir denetim noktasıyla birlikte `--review` geçmek,
bir incelemenin yanlışlıkla kurtarma yürütmesini önlemek amacıyla reddedilir.

`omnitron backend install <sealed-runtime>` doğrulanmış bir sürümü etkinleştirmeden kalıcı depolamaya kopyalar. `omnitron backend installation --json` başlangıç seçimini ve tamamlanmamış etkinleştirmeyi bildirir. `omnitron backend select <sha256>` kurulu bir sürümü yalnızca backend ve yürütme sahibi durdurulmuşken seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut hazırlık durumu sağlandıktan sonra seçimi işler ve geri alma sürümünü korur. Kararlı başlatıcı `$OMNITRON_HOME/runtime/bin/omnitron` konumundadır.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini (bootstrap) korurken seçili CLI'ı takip eder. Önceki bir güncelleme başlatıcıyı eski bir sürümde bıraktıysa güncel CLI ile `omnitron backend launcher --json` çalıştırın. Bu komut seçili kurulu çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir backend seçmez veya servisleri ya da uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları tam backend yapı kabulünü tekrarlamadan özel seçimi okur; backend başlatmaları ve geçişleri yine de mühürlü çalışma zamanının tamamını doğrular.

Bir sahip (owner) yeniden başlatması zamanlamadan önce adayı kurun, ardından örneğe karşı kendi CLI'ını çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check
```

Sonuç, mevcut ve önerilen sürümleri ile geçiş (migration) kapsamını tanımlar. Bu denetimi uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim işlemi, backend ve sahip durdurulduktan sonra kurulum kilidi altında denetimleri yineler. Küme koordinasyonu devre dışı bırakılmış bağımsız olarak denetlenen bir worker, her iki sürümdeki tam SQLite geçiş kayıt defterini karşılaştırır. Denetleyiciler (controller), kayıtlı worker'lar ve kanıtlanmış bir yönetilen rolü olmayan kurulumlar her iki kayıt defterini de karşılaştırır. Değiştirilmiş worker geçişleri ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim (cold-selection) denetimi canlı sahip uyumluluğunu doğrulamaz. Bu karar için `backend upgrade --check` kullanın.

Sıcak backend incelemesi, denetleyici ve koruyucu (guardian) üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `backend upgrade <sealed-dist> --check --json` incelenen
denetleyiciyi, yapılandırma özetini (digest) ve kesin yedekleme denemelerini bildirir. Uygulama işlemi
yalnızca bu sahip olunan denemeleri günlük (journal) revizyonları üzerinden iptal edebilir. Aday, emekliye ayırma öncesinde dondurulmuş denetim noktasını yine doğrular; inceleme bir
kurtarma sertifikası yayınlamaz. Bilinmeyen sonuçlar ve yeni yedekleme denemeleri geçişi engeller.
Tek başına bir yükseltme o komut içinde yeni bir kabul alır; ayrı bir `--check`
kalıcı bir onay değil, bir incelemedir. Filo ve local-sync planları
çağrılar arasında incelenmiş yetkilerini korur.

Desteklenen bağımsız servisler için `omnitron backend guardian prepare <sealed-runtime>` özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan>` yürütme sahibini ve uygulama süreçlerini koruyarak bu planı uygular veya sürdürür. Mevcut backend sürümü güncellenmiş koruyucu altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>` ana veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>` bunu paylaşılan geçiş kilidi altında uygular veya sürdürür. Geri almadan sonra `prepare <sealed-runtime> --from-plan <applied-plan>`, özgün çalışma zamanlarını ve kesin veritabanı geçmişini denetleyerek önceden uygulanmış aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` iki mühürlü sürümü arasındaki bir yükseltme veya geri alma için tam olarak o uygulanmış planı gerektirir. Eski köprüler, değiştirilmiş tanımlar, yabancı veritabanları ve yerel düğüm şema geçişleri reddedilir.

**Omnitron 0.4.13'ten itibaren:** `backend select <installed-sha256> --schema-plan <applied-plan>` önceden uygulanmış bir ana genişletmeden sonra soğuk seçimi kabul eder. Özel yayınlanmış alındıyı, özgün mühürlü sürümleri, gerçek veritabanını ve tam geçiş geçmişini denetler. Sonraki bir adayın, planın hedefiyle tamamen aynı ana ve düğüm geçiş ağacına sahip olması gerekir. Komut yalnızca veritabanını inceler; ne geçişleri uygular ne de yeni bir genişletmeyi onaylar. Gerçek seçim için yine durdurulmuş bir backend ve sahip gerekir. `--check` ayrıca olağan altyapı incelemesini gerçekleştirir ve başka bir işlem çözülmeden kaldığında reddedebilir.

`backend upgrade --check` için adayın CLI'ını kullanın. Boşaltma (drain) veya devretme öncesinde sahibin beyan ettiği yaşam döngüsü sözleşmelerini denetler; uyumsuz bir sahip planlı bir sahip geçişi gerektirir. `backend status --json`, backend bildirdiğinde `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesinden sonra kurtarma {#recover-after-an-execution-owner-crash}

Temiz olmayan bir sahip çıkışı uygulama süreçlerini çalışır durumda bırakabilir. Yeni bir sahip
bunların yerel süreç tanıtıcılarını (handle) devralamaz ve olağan başlangıç aynı önyüklemeye ait
temiz olmayan bir alındıyı reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özgü bir boşaltma (drain) ile geri alma hazırlayın.

launchd ile macOS'ta veya systemd sistem servisleriyle Linux'ta,
`omnitron backend owner-reconcile prepare <worker-pids>` özel bir kurtarma
planını mühürler. Node dışı süreçler de dahil olmak üzere, çökme öncesi kaydedilmiş her
uygulama, worker ve alt (descendant) PID'yi virgülle ayrılmış bir
liste olarak sağlayın. Plan; süreç yaşam sürelerini, ana makine
önyüklemesini, yapılandırılmış servisleri, denetleyici günlüğünü ve temiz olmayan sahip alındısını bağlar. Linux
ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd etki alanını, yerel önyükleme
oturumunu, gözlemlenen alt süreçleri ve bunların tutulan süreç gruplarını kaydeder. Komut
yalnızca özel plan/mühür kayıtlarını yazar; SQLite açmaz, servisleri durdurmaz veya
uygulamalara sinyal göndermez. Değiştirilmiş veya eski mühürsüz planlar yeni bir hazırlık gerektirir.

Ayrıca onaylanmış boşaltmadan sonra `omnitron backend owner-reconcile acknowledge
<absolute-plan>`, eski sahip kimliklerinin sonlanmış olmasını, yapılandırılmış her iki
servisin durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilmiş her yaşam süresinin sona ermiş olmasını
ve yürütme soketlerinin çekirdekte bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler,
değişmiş yapılandırma, günlük, önyükleme oturumu veya plan kurtarmayı reddeder. Yalnızca bayatlamış olduğu kanıtlanmış
bir sahip soketi kaldırılabilir. Özgün temiz olmayan alındı arşivlenir; temiz bir kapanışı
iddia etmek üzere asla değiştirilmez.

macOS'ta bu kanıt, sağlanan kimlikleri, gözlemlenen alt süreçleri ve
tutulan süreç gruplarını kapsar. Sıradan launchd kullanıcılarının cgroup eşdeğeri bir
kapsama alanı yoktur: o grupta hiç kaydedilmemiş, önceden ayrılmış ve üst süreci değişmiş (reparented) bir süreç
güvenilir biçimde keşfedilemez. Bağımsız olarak kaydedilmiş alt süreçleri dahil edin
ve boşaltmayı denetleyin; boş bir süreç adı aramasını kanıt olarak değerlendirmeyin.
Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümü başarılı olmalıdır.

macOS önyükleme çiti, süreç yaşam süresi incelemesiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Geçmiş `kern.boottime` metni aynı çekirdek çalışmaya devam ederken kayabilir; değişmiş bir zaman damgası hiçbir zaman yeniden başlatmayı kanıtlamaz. Kirli bir eski alındı, metni farklı olsa bile açık bir uzlaştırma gerektirir. Yeni bir plan, eksiksiz özgün alındıyı ve özetini (hash) korurken geçerli UUID'yi bağlar. Önyükleme zamanı metnine dayalı eski planların yeniden hazırlanması gerekir. Gerçekten temiz eski alındılar normal başlangıç için uygun kalır. Eski veya hatalı biçimlendirilmiş günlük yazıcı (log-writer) kimlikleri, PID'leri canlı olduğu sürece doğrulanmamış kalır; tanılama belirsizliği açıklar ve kurtarma yalnızca yerel sonlanma kanıtlandıktan sonra ilerler.

Uyumlu bir ikame sahip, uygulamaları başlatmadan önce bir çekirdek kilidi altında onayı bir kez tüketir. Linux `flock` kullanır; macOS ise yerel `lockf` işlevini kullanır. Node, yardımcı süreç çıkış yaptıktan sonra kilitli dosya tanımlayıcısını (file descriptor) tutar; süreç ölümü, bir kilit dosyasını silmeden veya bayat bir PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, son onay yayını başarısız olduğunda yeniden oynatmayı da önler. Bu özel kayıtlar kazara oluşan yarış durumlarına ve kesintiye uğramış kurtarmaya karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı tasdik niteliği taşımazlar.

Başarısız bir başlangıç, yeni bir plan ve yeni yerel kanıt gerektirir. Bu kurtarma sözleşmesine sahip olmayan daha eski bir çalışma zamanı, yalnızca bir ikame gerçekten temiz bir kapanışı tamamladıktan sonra geri yüklenebilir. Başka bir sahip çökmesinden sonra koşulsuz bir eski ikili (binary) geri alması vadetmeyin. Öksüz süreçlerin otomatik olarak devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime`, yerel yapıt doğrulamasından sorumludur. `omnitron runtime update` ise yerel denetim, Console ve kayıtlı yığınların gözden geçirilmiş bir geçişini yönetir.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Mühürlenmiş dosyaları, bağlantıları, çalıştırılabilir bitleri ve ana bilgisayar uyumluluğunu adayı çalıştırmadan doğrulayın |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurun ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydedin |
| `omnitron runtime update apply <digest>` | Tam olarak o SHA-256 planını yeniden denetleyin ve bir kez uygulayın |
| `omnitron runtime update status [digest]` | Kalıcı alındıyı çevrimdışı okuyun. Bir özet (digest) sağlamak, kurulu adayı da denetler. |
| `omnitron runtime update reconcile <digest>` | Tamamen gözlemlenmiş, hizmet veren bir adayı herhangi bir işlemi durdurmadan, başlatmadan veya yeniden oynatmadan kabul edin |
| `omnitron runtime update recover <digest>` | Kapatma öncesinde kesintiye uğramış kabulü serbest bırakın veya bir süreç geçişinden sonra önceki kurulumu geri yükleyip inceleyin |

Yerel bir güncelleme sırasında ilerlemeyi görmek için `omnitron runtime update status` çalıştırın.
Aracılar (agents), daemon kapalıyken veya aday kullanılamıyorken bile alındıyı okumak
için `omnitron --json runtime update status --journal` kullanabilir.
`receipt.phaseEnteredAt`, güncelleyicinin her aşamaya ilk girdiği zamanı kaydeder.
Doğrulanmış bir çalıştırılabilir dosya yolu için `omnitron --json runtime update status <digest>` isteğinde bulunun.

Güncellemeyi hazırlamak için Xec'i temiz bir Omnitron çalışma kopyasından çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma sınırlamalarını
gözden geçirin. `pnpm exec xec update local-sync --review <digest>` geçişi
gerçekleştirir ve listelenen uygulamaları yeniden başlatabilir. Kesintiye uğramış
bir yanıtın ardından `pnpm exec xec update local-sync --status` komutunu inceleyin;
belirsiz bir işlemi tekrarlamayın. Aday halihazırda gözden geçirilmiş durumu
sunuyorsa `pnpm exec xec update local-sync --review <digest> --reconcile` kullanın.
Geri yükleme için `pnpm exec xec update local-sync --review <digest> --rollback` kullanılır.
Önbellek dizini yalnızca geçerli kullanıcıya özel olmalıdır. Xec, aynı commit ve yerel
Node üreticisi için doğrulanmış bir çalışma zamanını yeniden kullanır; değişmiş bir
çalışma kopyası yeni bir hazırlık gerektirir. Geliştirme çalışma kopyasında ayrıca
tam olarak o commit, platform, mimari ve Node sürümü için tamamlanmış yerel sürüm
derlemesini de keşfeder. Baytlar, başka bir derleme, arşiv kopyalama veya CI isteği
olmadan kullanımdan önce yerel olarak doğrulanır. Seçilen geçersiz bir yapıt,
sessizce farklı bir derlemeye geri dönmek yerine doğrulamada başarısız olur.
Hazırlık, çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13 itibarıyla:** ana bilgisayar hazırlığı, doğrulanmış hedefinin
sürece özgü dosya sistemi kanıtını korur. Yeniden kullanım, aynı içerikleri
yeniden okumadan her girdinin kimliğini, izinlerini, sahipliğini ve değişiklik
zamanını denetler. Değiştirilmiş bir dosya, bağlantı veya bildirim bu kanıtı
geçersiz kılar; eski baytları geri yüklemek onu yeniden canlandıramaz.
Yeni bir süreç veya ayrı bir kopya bağımsız olarak doğrular. Serileştirilmiş bir
yol ve SHA-256 hiçbir zaman doğrulamanın atlanmasına yetki vermez.

Paketleme en fazla dört bağımsız paketi birlikte kopyalar. Kurulum en fazla 16
normal dosyayı birlikte, ardından alt öğelerinden sonra dizinleri diske yazar.
Her aşama bir hata döndürmeden önce kabul edilmiş G/Ç işlemlerinin tamamlanmasını
bekler ve kurulum yalnızca doğrulama ile kalıcılık başarılı olduktan sonra yayımlanır.
Bu sınırlar yedekleme, canlı durum veya geri alma kabulünü değiştirmeden seri işi azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlenmiş çalışma
zamanı kurulur kurulmaz kurulum alındısını döndürür. `local-sync` ise gözden geçirme
için hazırlanmış planı döndürür. Ayrı bir süreç geçici derleme dizinini geri kazanır.
Temizliği incelerken aynı `OMNITRON_DEV_CACHE` değerini koruyun.

Kayıtlı her çalışma alanını, son kaldırma girişimini ve varsa hataları görmek için
`pnpm exec xec update local-cleanup --status` çalıştırın. Bir kesintiden sonra
devam etmek için `pnpm exec xec update local-cleanup` çalıştırın. Çalışan (worker),
kaldırma öncesinde dizinin kimliğini ve derleme kilidini denetler. Kurulu çalışma
zamanı ve güncelleme alındısı temizlik boyunca kullanılabilir durumda kalır.

Hazırlık, çalışmakta olan işler açısından salt okunurdur. Planı, güncellemeyi
uygulamanın iptal edebileceği tam olarak yerel sahiplikteki yedekleme girişimlerini
adlandırır. Geri yüklemeler, bilinmeyen sonuçlar ve onaylanmış yerel sahipliği
olmayan işlemler kabulü engellemeye devam eder; bunlar hiçbir zaman başarılı bir
iptal olarak değerlendirilmez.

Hazırlanan uygulamanın sağlık durumu, nihai doğrulama boyunca kabul alt sınırı
olarak kalır. `apply` sırasında, daha kötü bir sağlık durumu kabul veya süreç
değişikliklerinden önce reddedilir; gözden geçirilmiş plan daha zayıf bir temel
çizgiyle değiştirilmez. Tek başına iyileşme özeti (digest) korur. Uygulama nesli,
yapılandırma, roller ve altyapı dahil diğer değişiklikler hala mevcut denetimleri
gerektirir. Bu durum, bir çalışan (worker) rotasyonunu daha önceki bir planla
uyumlu hale getirmez. Bkz.
[uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü tam bütünlük özetini korur. Yeniden başlatma
niyetinin karşılaştırılması yalnızca proje `loadedAt` zaman damgalarını hariç tutar;
böylece özdeş tanımların yeniden yüklenmesi bir planı geçersiz kılmaz. Yapılandırma,
başlatma sırası, ortam, sürüm seçimleri ve sahip/envanter kimlikleri bağlı kalır.

Nihai kabul; rolleri, uygulamaları, sağlığı, kaynak izlemelerini, tutulan başlatma
tanımlarını, Console'u ve yerel konteynerleri tek bir 15 dakikalık süre sınırı
içinde gözlemler. Açıkça bekleyen bir başlangıç veya hazırlık gözlemi bu süre
bütçesi içinde sonuca bağlanabilir. Değişen niyet veya yabancı sahiplik hemen
reddedilir. Kayıp bir okuma veya süresi dolmuş bir gözlem, muhtemelen sağlıklı olan
bir adayı otomatik olarak emekliye ayırmadan `recovery-required` kaydeder. Alındıyı
inceleyin ve tam hizmet durumunu uzlaştırın (reconcile) ya da kurtarma isteğinde
bulunun; her iki işlem de belirsiz bir başlatmayı tekrarlamaz.

`af43c7e3` ile derlenmiş bir CLI, süresi dolan bütçeyi `details.timeoutMs` içinde
bildirir. Bir alt sistem bekleyen bir gözlem sağladığında, `details.lastObservation`
bunun aşamasını, nedenini ve bildirilen herhangi bir PID'yi tanımlar. Güncellemeyi
çevrimdışı incelediğinizde aynı neden `receipt.error` içinde görünür. Bir `console`
gözlemi bekleyen bir Console yayımını tanımlayabilir. Bir `applications` gözlemi
yeni bir süreç neslini bekleyen uygulamayı adlandırabilir.

Gözden geçirilmiş özeti uygulamak ilk olarak `draining` kaydeder. `d52ccdde` içeren
derlemelerde, `consolePublication` içeren bir plan mevcut Console ve uygulamalar
hizmet verirken yeni nginx konteynerini tahsis eder. Yerel kimliği, portu,
yapılandırması ve bağlanan derlemesi planla eşleşmelidir. Alındı, tahsisin ne
zaman başladığını ve bittiğini `consoleAllocation.target` içinde kaydeder. Eski
Console adresini serbest bıraktığında, denetleyici aynı konteyneri başlatır ve
HTTP üzerinden derleme damgasını okur. Kayıp bir Docker yanıtı, kayıtlı kimliğe
göre uzlaştırılır.

`d52ccdde` çalıştıran bir macOS örneğinde, launchd hizmeti durdurmayı bitirdiğinde
orijinal nginx konteyneri hala Console adını ve portunu elinde tutuyor olabilir.
Bu durumda güncelleme `The canonical Console belongs to another allocation`
hatasını bildirir ve uygulama başlatmayı bekletir. Aynı hata bu derlemede
kurtarmayı da engelleyebilir. Operatör destekli kurtarma planlamadan önce
`plan.consolePublication.containerId` içindeki orijinal kimliği, tahsis alındısını
ve HTTP üzerinden sunulan derlemeyi inceleyin. Hizmet veren kimlik kesinleşene
kadar mevcut konteyneri ve yapılandırmasını koruyun.

`d1068168` ile derlenen koordinatör, denetimli kapatmadan sonra genel adı hangi
konteynerin tuttuğunu doğrular. Seçilen denetleyiciyi başlatmadan önce gözden
geçirilmiş önceki örneği tam Docker kimliğiyle serbest bırakır. Docker yanıtı
kaybederse, kurtarma aynı emekliye ayırma alındısını kullanarak o kimliği gözlemler.
Genel adda farklı bir konteynerin bulunması işlemi engeller. Hazır bir tahsisin
yeniden denetlenmesi, ilk hazır olduğu zamanı korur.

Kabul sırasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen
tamamlanmamış girişimleri iptal edebilir. Zaten tamamlanmış olan bir girişim
yeniden oynatılmadan gözlemlenir. Denetleyici daha sonra herhangi bir süreci
durdurmadan önce yeni bir kurtarma sertifikası ve değişmemiş bir yeniden başlatma
niyeti gerektirir. Yeni bir yedekleme girişimi veya değişmiş etkin revizyon yeni
bir gözden geçirme gerektirir. Hizmet veren denetleyici bu kabul sözleşmesi için
`runtimeRestartAdmissionProtocol: 1` bildirir.

Duraklatma arka uç değişiminden sağ çıkar: yeni denetleyici zamanlamaları geri
yüklemeden ve yedekleme etkilerini kabul etmeden önce aynı yerel güncelleme
alındısını okur. Kaydedilmiş zamanlamalar, CLI yanıtı kaybolmuş olsa bile
`accepted`, `rolled-back` veya `aborted` kalıcı olarak yazıldıktan sonra devam
eder. Bekletilirken, tek bir kapsamlı gözlemci bir saniye sonra alındıyı yeniden
denetler. Bilinmeyen yedekleme taleplerini hiçbir zaman temizlemez veya
operatörün zamanlamalarını yeniden yazmaz. `omnitron backup schedules` duraklatmayı
bildirir; JSON `admission` alanı güncelleme özetini/aşamasını veya kanıt eksik
ya da geçersizse bir `unconfirmed` nedenini içerir.

Kabul kapatma öncesinde başarısız olursa, güncelleme kendi duraklatmasını serbest
bırakır ve `aborted` kaydeder; uygulamalar geri alma yeniden başlatması olmadan
devam eder. Kayıp bir serbest bırakma onayı alındıda `draining` bırakır. Bu
aşamayı kurtarmak yalnızca aynı planın kabulünü serbest bırakır; uygulamaları
durdurmaz veya geri yüklemez. `omnitron backend status` tüm etkinliği ve
kurtarma engelleyicilerini bildirmeye devam eder.

Her yığın halihazırda tam olarak kaydedilmiş altyapı koruma incelemesine sahip
olmadıkça, geri alma arka ucu da gözden geçirilmiş yığın önyüklemesini
desteklemelidir. Yeni bir aday kurmak bu yeteneği önceki çalışma zamanına
eklemez. Daha eski bir kurulum için önce
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` ile
yalnızca arka uç geçişini denetleyin. Bu geçiş gözden geçirilip etkinleştirildikten
sonra `local-sync` işlemini yeniden hazırlayın. Yalnızca arka uç adımı sahibi
ve uygulamaları korur; sonraki yerel plan bunların yeniden başlatılmasını kapsar
ve sahip geri alması için yükseltilmiş arka ucu saklar. Kapsamı ve kurtarma
sözleşmesi için bkz. [arka uç devri](./backend-handoff.md).

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` içinden
`verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`,
`readRuntimeManifest`, `runtimeArtifactDigest` veya `runtimeDigestRecord` içe
aktarır. `inspectRuntimeArtifact`, doğrulanmış bir dosya sistemi anlık
görüntüsü (`RuntimeArtifact`) için bir `assertUnchanged()` denetimi döndürür.
Değişmiş bir anlık görüntü kanıtı geçersiz kılar; bu, çalıştırma veya
etkinleştirme için kalıcı bir yetki değildir.

## Bir dağıtımı izleme {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef yığını seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanmış bir aktarım yalnızca teslimatı doğrular. Pencereyi kapatmadan önce başlatmayı ve her neslin sağlık durumunu kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>` seçilen yayınlayıcı ile sabitlenmiş proje ve framework commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını gözden geçirin. |
| İnceleme | `omnitron pipeline show <id>` ortam değerleri dahil kayıtlı bir tanımı okur. Çıktıyı gizli tutun. Bir çalıştırma için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Geçiş provası yapma | `omnitron stack prepare-rehearsal <project> <stack> <release>` fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>` incelenen uygulama kayıt defterini o özel kopya üzerinde çalıştırır. |
| Yazma işlemlerinden sonra dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>` dönüş sürümüne, yoklama commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdi ile `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabulü kontrol etme | `omnitron stack check-release <project> <stack> <release>` hedefin bu sürümü kabul edip etmediğini raporlar. Herhangi bir şeyi durdurmadan önce engelleyicileri inceleyin. |

### Kayıp bir yanıtı kurtarma {#recover-a-lost-reply}

Önce orijinal çalıştırmayı `omnitron pipeline reconcile <runId>` ile inceleyin. Uzlaştırma makbuzları okur. Tek başına eksik bir yanıt, alıcının halihazırda işlem yapıp yapmadığını söyleyemez.

- Seçili bir sürüm için `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri doğrulayın**. Orijinal `--release`, `--manifest` özetini ve `--node-id` değerini sağlayın. Bu işlem, başka bir kopya başlatmadan çalışan uygulamaları denetler.
- Tam durdurma için `omnitron stack confirm-stop <project> <stack>` ile **orijinal işlemi doğrulayın**. `--operation`, `--source-node` ve `--source-host` parametrelerini incelenen durdurma işlemiyle eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>` bir ön koşul başarısız olduktan sonra atlanan uygulamaları önizler. `--review` parametresini vermeden önce önerilen listeyi doğrulayın.

### Kesintiye uğramış bir kurulumu inceleme {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için yetkin bir denetçiyle `omnitron fleet rollout inspect-stage-fence <node>` komutunu kullanın. Karşılık gelen Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana makine ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation` sonlanmış bir kurucuyu ve kirasını inceler. Kayıtlı örnekte yalnızca incelenen kirayı sonlandırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Makbuzunu çalıştırmayla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'ı arka planda başlatır. Geçerli çalışma dizinindeki veya herhangi bir üst dizindeki `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek                      | Etki                                                             |
| ---------------------------- | ---------------------------------------------------------------- |
| `-c, --config <path>`        | `omnitron.config.ts` dosyasının açık yolu                        |
| `-p, --project <name>`       | Başlangıç proje adı (varsayılan: CWD'den otomatik algılama)      |
| `-f, --foreground`           | Daemon'ı terminale veya denetleyiciye bağlı olarak çalıştır      |
| `--no-infra`                 | Docker altyapı sağlamayı atla                                    |
| `--no-watch`                 | Daemon genelinde dosya izlemeyi devre dışı bırak                 |
| `--master`                   | İlk çalıştırma: kümede master olarak yapılandır                  |
| `--slave [host:port]`        | İlk çalıştırma: slave olarak yapılandır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp`   | Otomatik konsol arayüzü başlatmayı aç/kapat                      |

Ön planda başlatma, kontrolü CLI çıkış işleyicisine değil daemon yaşam döngüsüne devreder. İşlem, başlatma sonrasında RPC sunmaya devam eder; kapatılmasını Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` çağrısı bu durumu bildirir ve ikinci bir denetleyici başlatmadan döner.

### `omnitron down` {#omnitron-down}

Daemon'ı durdurur — bu tekil kurulumun sahip olduğu tüm yönetilen projeleri, yığınları ve altyapı kapsayıcılarını düzgün bir şekilde durdurur. Genel `--json` bayrağını destekler ve kapatma başarısız olursa veya daemon'a ulaşılamazsa sıfır olmayan bir çıkış koduyla sonlanır.

### `omnitron release preflight` {#omnitron-release-preflight}

Derleme aracı kullanılabilirliğini, yapılandırılmış derleyici kapasitesini, etkin ve kuyruktaki işleri ve paylaşımlı depo yayınlama desteğini inceler. CI veya pipeline kapıları için `--json` bayrağını destekler.

### `omnitron release builds [project]` {#omnitron-release-builds}

İsteğe bağlı olarak kayıtlı tek bir `[project]` ile sınırlandırılabilen denetleyici derleme işlerini listeler. Ajan veya CI istemcileri için `--json` bayrağını destekler.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Kapıları, ilerleme durumu ve son hatası dahil olmak üzere kimliğe göre tek bir derleme işini okur. İş sonuçlanana kadar aşama geçişlerini izlemek için `--follow` geçirin; `--json` bayrağını destekler.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Diğer projelerin tuttuğu yuvaları etkilemeden kuyruktaki veya yürütülmekte olan bir derleme işini kimliğe göre iptal eder. `--json` bayrağını destekler.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanarak yerel veya uzak bir yığın için dağıtım kabul kararını okur. `--json` bayrağını destekler ve reddedilme durumunda sıfır olmayan bir çıkış koduyla sonlanır.

| Seçenek | Etki |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: aynı sahip ve korunan kapsayıcılar üzerinde bir uygulama yeniden başlatmasını incele |
| `--prepared <digest>` | Hazırlanmış tam bir değiştirme kaynağını yeniden denetle |
| `--recovery-release <id>` | Geçişi yapılmış şema üzerinde yazma işlemleri için nitelendirilmiş bir dönüş sürümünü incele |
| `--recovery-run <uuid>` | Kurtarma sürümü için yerel nitelendirme çalıştırma kimliği |
| `--recovery-probe <commit>` | Nitelendirilmiş uygulama kurtarma yoklamasının tam Git commit'i |
| `--first-write` | Eklemeli bir geçiş için denetlenen uygulamaları ve ilk yazma kabulünü incele |
| `--verify-run <uuid>` | İlk yazma incelemesi sırasında yerel kapalı bir fiziksel kopyayı yeniden oku |

### `omnitron ping` {#omnitron-ping}

Daemon'ın soket üzerinden yanıt verip vermediğini yoklar. Çıkış kodu `0` ulaşılabilir olduğu anlamına gelir; sıfır olmayan değer daemon'ın kapalı veya ulaşılamaz olduğunu belirtir. `--json` bayrağını destekler.

### `omnitron kill` {#omnitron-kill}

`omnitron down` yanıt vermediğinde yerel daemon işlemini zorla sonlandırır. Uygulamaların düzgün bir şekilde boşaltılmasını gerçekleştirmez; sonrasında çalışan işlemleri ve sahip makbuzlarını inceleyin.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platform işlemlerini işletim sistemine kaydeder. Yerleşik modda, bağımsız koruyucu arka ucu denetlerken sahip uygulamaları çalışır durumda tutar. Birleşik modda daemon aynı zamanda uygulama işlemlerinin de sahibidir; bu nedenle arızalanması uygulamaları kesintiye uğratabilir. İşletim sistemi denetimi ve uygulama denetimi ayrı sorumluluklara sahiptir.

| Komut | Etki |
| ------- | ------ |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik mod, durdurulmuş bir arka uç ve sahip gerektirir |
| `omnitron service install --prepare` | İşlemleri durdurmadan bağımsız sahip/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Seçili koruyucu/arka uçtan ayrı olarak kurulu bir sahip sürümünü hazırlar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Özel Linux servis hesabı, denetlenmiş gözetim kaydını yayınlar ve bir öncekini korur. |
| `omnitron service system-pair <action>` | Ana makine yöneticisi özel systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma tam incelemeyi gerektirir. |
| `omnitron service uninstall` | Denetlenen daemon'ı durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetleyip denetlemediğini ve ne raporladığını gösterir |

Hazırlık aşaması varsayılan olarak her iki rolü de seçili mühürlenmiş çalışma zamanına atar. `--owner-runtime`, tam SHA-256 değeriyle halihazırda kurulu ve doğrulanmış başka bir sahibi seçer. Yerel yürütülebilir dosyası ve beyan edilen yetenekleri, seçili arka ucu karşılamalıdır. İncelenen kapatma işleminden sonra aynı sahip karması, seçili arka uç karması ve servis kapsamıyla kurulum yapın. Farklı kurulu rolleri incelemek için durdurulmuş durumdayken `service install --prepare` komutunu tekrarlayın. Kaydedilen plan hâlâ aynı örneğe, yürütme dizinine, kapsama ve yerel servislere ait olmalıdır; geçerli kabukta bulunmayan gizli bilgiler dahil olmak üzere doğrulanmış özel ortamı birebir korunur. Geçersiz kayıtlı veriler hazırlamayı reddeder. Kurulum, çalışma zamanı işlem kilidi altında katı rol eşleştirmesini korur ve durdurulmuş işlemler ile hareketsiz yerel servisler gerektirir; tek başına eksik bir PID yeterli değildir. Servisleri durdurmaz, bir yedek seçmez veya eski bir sahibin yeteneklerini otomatik olarak yükseltmez. Yalnızca arka uç güncellemeleri `backend upgrade` kullanır ve mevcut sahibi korur.

| Platform | Yazılan dosya |
| -------- | --------------- |
| macOS | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` konumunda LaunchAgent |
| Linux | `~/.config/systemd/user/omnitron-daemon.service` konumunda systemd kullanıcı birimi |

**Yeniden başlatmalar yalnızca çökme durumundadır**, bu nedenle `up` ve `down` önceki anlamlarını korur. Düzgün bir `omnitron down` işlemi 0 ile çıkar ve kapalı kalır; bir çökme veya `SIGKILL` anormal şekilde sonlanır ve yeniden başlatılır (launchd'de `KeepAlive={SuccessfulExit:false}`, systemd'de `Restart=on-failure`). Servisin kurulması `down` komutunu elinizden almaz.

Birleşik modda denetleyici, `omnitron up` komutunun dallandırdığı aynı `daemon-entry.js` dosyasını çalıştırır — iki başlatıcılı tek bir daemon kod yolu — ve bu giriş noktası tek örnekli bir pid koruması tutar; dolayısıyla ikisi hiçbir zaman aynı anda bağlanamaz.

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9 itibarıyla bir kaynak uygulamayı başlatmak veya yeniden başlatmak,
başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Onarılan bir paket kurulumu,
uygulama kaynak dosyaları değişmemiş olsa bile yeniden çözümlenir. CLI ve RPC
yalnızca çevrimiçi olduğu doğrulanan uygulamalar için başarı bildirir; yeniden denemeden önce
başarısız olmuş veya devam etmekte olan bir başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanı pnpm kancasını ve dağıtım kilit dosyasını hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, gözden geçirilmiş altyapı üzerinde durdurulmuş bir yerel çalışma ağacını başlatır ve izlemeye devam eder. Tek seferlik çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir yığın için SDK çıktılarını ve mevcut sahip nesillerini kayıtlı yenileme makbuzlarıyla karşılaştırır. Genel `--json` bayrağını destekler. |
| `omnitron sdk prepare [checkout] --check` | Bir sonraki geliştirme seçiminin bir kurtarma anlık görüntüsü gerektirip gerektirmediğini öğrenir. Tüketiciler hizmet verirken bunu korumak için `--check` bayrağını kullanmayın. |
| `omnitron sdk reconcile --stack <name> --check` | Kaydedilmiş bir SDK başlatmasını sahip üzerinde inceler. Onaylanmış bir başlatmayı doğrulamak için `--check` bayrağını kullanmayın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuşken mevcut dosyaları gözden geçirir. `--review <digest>` gözden geçirilmiş durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry` | Dondurulmuş kayıt defteri kurulumunu geri yükler |
| `omnitron sdk vendored` | İşlenmiş SDK arşivlerini geri yükler ve kilit dosyası bütünlüğünü, kurulu dosyaları ve geçişli paketleri doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan korunan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` parametresini kabul eder. Geliştirici seçimi makineye yereldir.
İzleyici `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka planda bir
izleyici oluşturmaz. Bu komutu çalışır durumda tutun veya çıktıktan sonra yeniden başlatın.

`recover`, doğrulanmış dosya sahipliğine sahip korunan bir geçiş ve durdurulmuş kaynak
uygulamalar gerektirir. `--stack` ile adlandırılmış yerel yığını da denetler. Kesintiye
uğramış bir derleme veya kurulumdan önce sahipliği kaydedilmemiş ilgisiz düzenlemelerin
veya çıktıların üzerine yazmayı reddeder. Kurtarma işlemi baytları ve bağlamaları geri yükler;
uygulamaları yeniden başlatmaz veya hazırlık durumlarını onaylamaz. Çalışmaya devam etmeden önce
`sdk status` çıktısını ve gözden geçirilmiş yığın durumunu inceleyin.

Omnitron 0.4.9 itibarıyla `sdk status`, geçerli Turbo derleme girdilerini, yerel
Node üreticisini ve çıktı özetlerini de doğrular. Yalnızca kaydedilmiş derleme denetim
noktasıyla eşleştiklerinde güncel bir derleme bildirir. Değişen kaynaklar veya bağımlılıklar,
tamamlanmamış bir derleme ya da daha eski bir denetim noktası yeniden derleme için `sdk dev`
gerektirir; inceleme hiçbir zaman kurulum, derleme veya uygulama yeniden başlatma yapmaz.

SDK izleme, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9 itibarıyla izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini izler; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreteçler ve paylaşılan yapılandırmalar dahil olmak üzere derleme girdilerini Turbo içinde tanımlayın. Desteklenmeyen veya sınırlandırılmamış izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler sonrasında işlenir. Üretilen çıktılar ve kurulu bağımlılıklar bir yeniden derleme döngüsünü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

*Proje*, birden çok adlandırılmış yığına sahip tek bir depodur. Depoyu bir kez
kaydedin; alt dizin yapılandırmaları bu sahibe yığınlar sağlar. Bileşim ve güvenli
konsolidasyon için bkz. [projeler ve yığınlar](./projects.md).

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu bir kez kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Her kaynak yığını içe aktarır; isteğe bağlı `--registration` eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | İçe aktarılan bir kaynağı uygulamaları yeniden başlatmadan bağımsız bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıklar ve kapsam uyarıları; genel `--json` bayrağını destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Yığın yönetimi {#stack-management}

Bir *yığın* (*stack*), bir proje içindeki adlandırılmış bir ortamdır (tipik
değerler: `dev`, `staging`, `prod`). Yığınlar, dağıtımları ve
altyapıyı projenin uygulamalarının bir alt kümesiyle sınırlandırır.

| Komut | Etki |
| ------- | ------ |
| `omnitron stack list [-p project]` (takma ad `stacks list`) | Tüm projelerdeki tüm yığınlar (`-p, --project` ile filtreleyin) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir yığın oluşturun (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir yığını silin |
| `omnitron stack status <project> <stack>` | Yığın içindeki uygulama başına durum |
| `omnitron stack progress <project> [stack]` | İşlem kimliği ve varsa sürüm kimliği dahil olmak üzere yığın, düğüm ve uygulama başına en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesinde salt okunur ön koşul kontrolleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı. Uygulamaları bulunduğu gibi durdurulmuş veya çalışır durumda bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--review <digest>]` | Korunan konteynerlere sahip çalışan bir yerel çalışma ağacı yığınında [yerel ağ geçidi Lua yeniden yüklemesinin](#reload-local-gateway) yönetici önizlemesi veya onayı. |
| `omnitron stack prepare-release <project> <stack> <release>` | Yapılandırılmış depodan eksik bir sürümü getirin, hedef kabulünü kontrol edin ve arşivleri yerel bir yığında hazırlayın |
| `omnitron stack start <project> <stack> [--release <id>]` | Yığını başlatın. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel yığını kayıtlı kaynağından başlatın ve sürüm seçimini temizleyin. Yalnızca sürüm yığınları bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme durdurmasında düğümlerdeki tutulan sürümü devam ettirin. Kısmi ve onaylanmamış sonuçlar sıfırdan farklı çıkış koduyla sonlanır. `--json` çıktısında her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | Her hedefi `--dry-run` ile inceleyin. Varsayılan davranış, birimleri (volume) koruyarak uygulamaları ve konteynerleri durdurur. Konteynerleri ve sahipliği korurken uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti (digest) kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını gösterin (konteynerler, portlar) |

Yalnızca uygulamalara yönelik bir bakım durdurması, otomatik uygulama devam ettirmeyi de
devre dışı bırakır ve seçili sürümü korur. Arka uç veya sahip yeniden başlatması
uygulamayı tekrar başlatmaz; açıkça `stack start` kullanın. Her iki durdurma modu da
aynı izinleri, incelemeyi, yürütme çitini ve düğüm başına alındıları paylaşır. Korumayı
onaylayamayan eski bir uzak düğüm, yıkıcı bir geri dönüş almak yerine hazırlığı engeller.
Bkz. [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatmasından sonra {#revalidate-local}

Aynı konteynerler yeniden sağlıklı hale gelmiş ancak gözlemlenen nesilleri
değişmişse, bir yönetici çalışan arka uç üzerindeki kanıtları inceleyebilir.
Bunun için altyapısına sahip olan kayıtlı bir yerel yığın, korunan bir tahsis
ve mevcut bir koruma başlatma onayı gerekir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, yığını, konteyner kimliklerini ve değişiklikleri karşılaştırın.
Onaylayıp onaylamamaya karar vermeden önce `data.launch` alanını inceleyin.

| Ne değişti? | `data.launch` | Onayın etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kaydedilmiş başlatma onayı güncel kalır. |
| Yalnızca yerel gözlem farklı | `renew` | Omnitron bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme yeni gözlemi alır. Kaydedilmiş başlatma değişmeden kalır. |

Başlatmanın kendi incelemesine ihtiyacı varsa
`omnitron stack start sample dev --infrastructure preserve --dry-run` ile inceleyin.

Onaylamak için tam `data.digest` değerini
`omnitron stack revalidate sample dev --review <digest>` komutuna geçirin. Bu işlem
konteynerleri tekrar inceler. Değiştirilmiş bir konteyner veya değişmiş sahip, yapılandırma
ya da ingress bağlaması onayı engeller. Her iki adım da uygulama başlatmaz,
konteyner sağlamaz, sürüm seçmez veya geçiş (migration) çalıştırmaz.

### Yerel bir ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi konteynerine sahip, bağımsız sahipli çalışan bir yerel çalışma
ağacı yığınında, bir yönetici uygulamaları durdurmadan veya konteyneri değiştirmeden
iki farklı 40 karakterlik Git commit'i arasında değişen tek bir mevcut `lua/*.lua`
dosyasını (`0644` kipinde) inceleyip yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme, her iki commit'i yerel Git nesnelerinden okur; HEAD'in, Git dizininin
(index) ve canlı bağlanmış dosyaların `--to` ile eşleştiğini doğrular; dört salt okunur
ağ geçidi bağlamasını (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
doğrular ve 64 karakterlik bir SHA-256 `digest` ile birlikte `operation: "reload"`
(veya daha önce onaylanmış bir yeniden yükleme yalnızca izleyici uzlaştırmasını bekliyorsa
`"adopt"`) döndürür. `--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme OpenResty yapılandırmasını test eder, `~/.omnitron/gateway-reloads/<container-id>/checkout.json`
altına özel bir niyet alındısı kaydeder, tek bir `HUP` sinyali gönderir, aynı ana
süreç altında yedek çalışanların hazır olmasını bekler ve kaydedilmiş başlatma onayını
yalnızca `launch` değeri `renew` olduğunda yeniler. Onay sırasında RPC alındısı
kaybolursa CLI `outcome: "unknown"` ile sıfırdan farklı bir çıkış koduyla sonlanır ve
otomatik olarak yeniden denemez; başka bir işlem yapmadan önce yığını inceleyin ve yeniden önizleme alın.

### Korunan altyapı ile yeniden başlatma {#restart-with-preserved-infrastructure}

Tutulan bir sürüm için yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenen durdurma işleminden sonra, tam olarak o başlatma için döndürülen özeti kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması, sürüm kabulünü ve yerel altyapı kanıtlarını yeniden kontrol eder.
Altyapı sağlama, kurulum, geçişler, statik yüklemeler ve ortam sağlamayı
atlar; bir uyuşmazlık başlatmayı reddeder. Çalışma zamanı veya kurulu yol değişikliği
önceki özeti geçersiz kılarak yeni bir inceleme gerektirebilir.

`stack stop --keep-infrastructure` kalıcı olarak koruma ilkesini seçer. Düz bir
başlatma veya otomatik başlatma bunu sessizce uzlaştırma ile değiştiremez. Açıkça
belirtilen `--infrastructure reconcile` ayrı olarak incelenen bir sağlama, kurulum ve
geçiş işlemidir. Sorumluluk sınırı için [altyapı sahipliği](./infrastructure.md#infrastructure-ownership)
bölümüne bakın.

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console'da **Stacks → Diagnose** altında da görünür. JSON çıktısı
`checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred`
kapsamını içerir. Çıkış kodu `0`, muhtemelen planlanan oluşturma/indirmelerle birlikte
ön koşul kontrollerinin geçtiği anlamına gelir; `1` engelleyicilerin bulunduğu anlamına gelir;
`2` kanıtların eksik olduğu veya isteğin başarısız olduğu anlamına gelir. Başarılı bir
ön koşul kontrolü veritabanı geçişlerini veya uygulama başlatmasını garanti etmez.
Herhangi bir sağlama veya geçiş işlemi yapılmaz.

Yerel Docker kontrolleri bildirilen konteyner sahipliğini, belirtim değişikliklerini,
sağlığı, imaj ve adlandırılmış birim kullanılabilirliğini, bind mount'ları ve ana makine
port çakışmalarını içerir. Uzak hedef ana makine kontrolleri açıkça eksik kalır;
`infra inspect` ve `node check` tamamlayıcı kanıtlar sağlar. Proje yapılandırması
arka plan programının (daemon) yüklediği yapılandırmadır; proje yapılandırma dosyalarını
düzenledikten sonra yeniden yükleyin.

### Durdurulmuş bir yığını incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Neyi belirler |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Nitelikli derleme makinesinde taşınabilir dağıtım bildirimlerini yakalar. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana makine yapılandırmasını ve birim özetlerini okur. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu bir özel yapılandırmayı tasdik eder ve Linux alıcısında kısa ömürlü pasif bir kuruluma yetki verir. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini kullanarak incelenmiş ana makine yapılandırmalarını kurar. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış parmak izlerini kullanarak verilmiş Monero mainnet alt adreslerini bir cüzdana karşı kontrol eder. |
| `omnitron stack select-placement <project> <stack>` | Durdurulmuş bir yığının sürümünü ve alıcısını inceler. Döndürülen özeti `--review` seçeneğine geçirmek bu yerleşimi kaydeder. |

Bir yerleşim kararı hedefi belirler. Başlatma sonrasında çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch` tek bir uygulama için kaynak gözlemini kontrol eder. Kaydını incelemek için `omnitron watch status <app>`, süreç çalışırken bekletmek için `omnitron watch suspend <app>` ve gelecekteki değişiklikler için o kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` kullanın.

Bu komutlar bir `[app]` argümanı kabul eder. Uygulama belirtilmediğinde
yönetilen **tüm** uygulamalar üzerinde çalışırlar.

`start`, `stop` ve `restart` 0.4.9 sürümünde metin çıktısı kullanır. Bir eylemi
başlatmadan önce `--json` ve `OMNITRON_OUTPUT=json` seçeneklerini reddederler.
Ortaya çıkan uygulama durumunun yapılandırılmış bir gözlemi için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Çalışan arka plan programı üzerinden adlandırılmış bir uygulamayı başlatın. Filo genelinde bir başlatma, durdurulmuş bir arka plan programını da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçili uygulamaları durdurun. Zorla durdurma istemek için `--force` geçirin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Denetimli (supervised) adlandırılmış bir uygulamayı her seferinde bir alt süreç olacak şekilde yeniden yükleyin. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam bir yeniden başlatma çağırır. |

İsteği tek bir süreç grubuyla sınırlandırmak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam bir uygulama adı kullanın. Mevcut bir uygulama, bir proje yeniden yüklemesinden sonra da dahil olmak üzere kayıtlı başlatma tanımını kullanır. İki yığın tarafından paylaşılan bir kısa ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tutamaç eksik olduğunda, start ve restart eşleşen proje ve yığından bir bildirim kabul eder. Adlandırılmış bir başlatma arka plan programına ulaşamazsa hatayla sonlanır. Arka plan programını `omnitron up` ile başlatmak, yapılandırılmış yığınlarını da başlatabilir. Yönetilen her uygulamaya hitap etmek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir arka plan programı gerektirir. Başlatma ve durdurma, bağlantı hatasını sıfırdan farklı bir çıkış koduyla bildirir. 0.4.9 sürümünde restart, kullanılamayan bir arka plan programı bildirdikten sonra 0 çıkış kodu döndürebilir; yalnızca bu çıkış koduna güvenmek yerine gözlemlenen uygulama durumunu doğrulayın. İsteği gönderdikten sonra bağlantı koparsa, yeniden denemeden önce `omnitron list` çıktısını inceleyin. Arka plan programını açıkça kapatmak için `omnitron down` kullanın.

Adlandırılmış bir `stop`, geçerli süreç grubunu kontrol eder; etkin bir yığında uygulama
dışlamasını kalıcı hale **getirmez**. Daha sonraki bir yığın başlatması veya önyükleme
kurtarması bu uygulamayı tekrar başlatabilir. Başarılı bir durdurma alındısını, bir portun
veya iş yükü kimliğinin bir yedek için kullanılabilir kalacağının garantisi olarak kullanmayın.
`stack stop`, **tüm yığın** için kalıcı niyet kaydeder; kardeş uygulamalar etkin kalırken
tek bir uygulamayı dışlamanın yerini tutmaz.
[Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) alt düzey çiti
sağlar, ancak genel uygulama başına yaşam döngüsü henüz bu garantiyi sunmamaktadır.

## Bilgi {#information}

| Komut | Etki |
| ------- | ------ |
| `omnitron list` (takma ad `ls`) | Uygulama başına bir satır, ardından her topoloji süreci için bir satır |
| `omnitron status` | Daemon genelinde özet (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenmiş ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç şablonu yazar. Mevcut bir yapılandırmanın üzerine yazmak onay veya açıkça `--force` gerektirir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için framework bildirimlerini ve yapılandırmayı önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Ctrl+C ile üzerine yazma istemini iptal etmek mevcut yapılandırmayı korur ve `130` çıkış durumuyla sonlanır. Etkileşimsiz değiştirme `--force` gerektirir. Omnitron 0.4.15'ten itibaren `--automation`, `--database` ve `--service`, yeni bir [proje başlangıç şablonu](./projects.md#choose-a-project) için bağımsız yetenekler seçer. Mevcut çalışma alanları için [kayıt kılavuzunu](./projects.md#bring-an-existing-project) izleyin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır, uygulamanın süreç topolojisinin bir girdisidir ve sütunlarından ikisi tek bir sayının ifade edemeyeceği bir şey söyler.

Bir havuz (pool) girdisi — `instances > 1` bildiren bir girdi — birden fazla süreç çalıştırır ve satır bunlardan birinin pid'ini yazdırır, bu nedenle canlı worker sayısını da yazdırır: `transform (worker) ×2`. Bu sayı topolojinin bildirdiğinden saptığında sarı renkte `×1/2` olarak gösterilir; `doctor` da aynı sapmayı bir bulgu olarak raporlar.

`RST`, o satırın yeniden başlatmalarını sayan hiçbir şey olmadığında `0` değil `-` gösterir. Denetleyici (supervisor) alt süreç başına bir yeniden başlatma sayısı tutar ve bir havuz denetleyici alt süreci değildir; bu nedenle bir havuz satırı için dürüst yanıt, takip edilmediğidir. `0`, "hiç yeniden başlatılmadı" ile "sayılmadı" durumlarının aynı görünmesine yol açardı.

`UPTIME`, uygulamanın değil, satırın pid'ini yazdırdığı sürecin çalışma süresidir. Bir haftadır ayakta olan bir uygulamanın altında bir saat önce yeniden başlatılan bir alt süreç bir saat gösterir.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Komut, Console **System** ile aynı sınırlı toplayıcıları kullanır. Adlandırılmış bir düğüm, kimliği doğrulanmış mesh ağı üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, bütünlüğü ve tam anlık görüntüyü (snapshot) içerir. Toplayıcı başına hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1, kullanılamayan, bayatlamış veya kısmi bir okumayı ya da çok ileride olan bir ana bilgisayar saatini gösterir. JSON yine de başarılı olan her ölçümü içerir.

Bir yığın başlatma işlemi de sonucunu JSON olarak sunar. `outcome: "confirmed"`, çalışan bir yığın, bildirilen her uygulamanın çevrimiçi olması ve eksik altyapı ya da düğüm bulunmamasını gerektirir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Yerleşik (resident) mod, bağımsız sahip (owner) ve arka uç koruyucu (guardian) servisleri kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip hatası sınırları için [arka uç değiştirme](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri canlı takip eder (tail). Daemon'ın kendi günlüğünü okumak için `[app]` parametresini atlayın.

| Seçenek | Etki |
| ------ | ------ |
| `-f, --follow` | Yeni kayıtları akış olarak aktarır |
| `-n, --lines <N>` | Son N kaydı gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için minimum önem düzeyi. Tam eşleşme için `unknown` veya uygulama tanımlı bir düzey kullanın. |
| `-g, --grep <pattern>` | İleti düzenli ifadesine (regex) göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışıyken otomatik yedek) |
| `--node <name-or-id>` | Kayıtlı bir uzak düğümden çoğaltılmış kayıtları okur; asla yerel dosyalara geri dönmez |

Üretim ortamı tanılaması için tam uygulama tanıtıcısını kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik önekini çözümler ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file` birbirini dışlar. Yerel makine için `--node` seçeneğini atlayın. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Süreç başına canlı durumu, CPU'yu, RSS belleğini ve yeniden başlatma sayılarını gösteren etkileşimli terminal panosu. Çıkmak için `q` tuşuna basın; `--json` seçeneğini reddeder.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden alınan bileşik daemon ve uygulama sağlık raporu. Tam daemon özeti için `[app]` parametresini atlayın; `--json` seçeneğini destekler ve genel durum bozulmuş veya sağlıksız olduğunda sıfır olmayan bir çıkış koduyla sonlanır.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Mevcut CPU, bellek, gecikme, RPC sayaçları ve metrik depolama onayının (`storage.status`) anlık görüntüsü. `--json` seçeneğini destekler.

| Seçenek | Etki |
| --- | --- |
| `--local-postgres-waits` | Yerel kontrol düzlemi PostgreSQL profilini kullanarak toplam beklemeleri ve tablo sayaçlarını inceler |

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, beyan edilen hazır olma durumunu ve HTTP/TCP erişilebilirliğini denetler. Canlı bir süreç veya HTTP 200 yanıtı, başarısız olmuş bir uygulama denetimini geçersiz kılamaz. Uygulama adı verilmezse, her yerel uygulamayı ve beyan edilen yığın altyapısını içerir.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` komutunu kullanın. Herhangi bir denetim bozulmuş veya sağlıksız olduğunda hem insan tarafından okunabilir hem de JSON modları çıkış durumu 1 ile sonlanır; JSON çıktısı tekil denetimleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Kayıt defterinde henüz izlenmeyen Omnitron yönetimli süreçleri ve kapsayıcıları (container) ortaya çıkarmak için `OmnitronDiscovery.scanAll` üzerinden yerel Docker kapsayıcılarını ve kayıtlı SSH ana bilgisayarlarını tarar. Mevcut bir filoyu devralırken kullanışlıdır.

## Ölçekleme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında beyan edilmiş bir süreç havuzunu yeniden boyutlandırır. Süreç adı zorunludur; klasik uygulamalar ve tekil (singleton) süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tam sayı (safe integer) olmalıdır. Sabit bir havuz, 1 ile yapılandırılmış `maxInstances` değeri (maksimum yapılandırılmamışsa beyan edilen boyut) arasındaki değerleri kabul eder. Otomatik bir havuz, beyan edilen başlangıç boyutunu minimum olarak korur ve yapılandırılmış maksimumu ya da atlandığında başlangıç boyutunun dört katını kullanır.

Bu işlem yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını yeniden yazmaz; yeniden başlatma beyan edilen boyutu geri yükler ve otomatik ölçekleme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını bildirir. Ajanlar için `omnitron --json scale <app> <count> --process <name>` isteği, gözlemi ve `lifetime: "until-restart"` alanını döndürür. Gönderilen bir istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa, yeniden denemeden önce o havuzu inceleyin.

Sahibin (owner) `processPoolResize@1` yeteneğini duyurması gerekir. Daha eski bir sahip, uygulamayı değiştirmeden isteği reddeder. Yalnızca arka ucu güncellemek, çalışan bir sahibe bu yeteneği eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulum üzerinde tek bir tarama yapar; sorunları, onları tanımlayan kanıtlarla ve onları düzelten komutla birlikte raporlar.

Daemon üzerinden değil doğrudan veritabanını okur; çünkü şeması kaybolmuş bir daemon yine de RPC'lere sorunsuz yanıt vermeye devam eder.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar, dolayısıyla bu tablo çıktının kullandığı listenin aynısıdır:

| Alan | Neye bakar |
| ---- | ---------------- |
| `daemon` | Yanıt verip vermediği, ne kadar hızlı yanıt verdiği, yakın zamanda yeniden başlayıp başlamadığı, metrikleri toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ve alt süreçleri ile talep ettikleri bağlantı noktalarına karşılık yanıt verdikleri bağlantı noktaları |
| `disk` | Örnek dosya sistemindeki boş alan ve Linux RAID veya NVMe sağlığı. [Bir depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı kapsayıcıları, sağlık durumları, yayımlanan bağlantı noktaları ve yığından ayrılmış (detached) kapsayıcılar |
| `db` | Erişilebilirlik, daemon'ın ihtiyaç duyduğu tablolar, bekleyen geçişler (migrations) ve yalnızca büyük olmaktan ziyade şişmiş (bloated) bir tablo |
| `build` | Derleme çıktısından daha yeni olan kaynaklar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski bir daemon |
| `webapp` | Console'un sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşmadığı |
| `logs` | Günün hatalarına tek bir iletinin hakim olması; tek bir ileti hakim değilken tekrarların hakim olması; satırların iki kez depolanması; bir işlemin sınırsız şekilde yeniden denenmesi |
| `alerts` | İfadesi asla tetiklenemeyecek etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek okumasının ulaşıp ulaşmadığı |
| `project` | Daemon'dan değil dosyadan okunan, her kayıtlı projenin yapılandırması |
| `auth` | Hangi RPC yöntemlerinin kimlik bilgisi olmadan yanıt verdiği ve daemon'a bu ana bilgisayar dışından ulaşılıp ulaşılamadığı |
| `doctor` | Bir boşluğun asla sessiz kalmaması için kendi adına başarısız olan bir denetim |

| Seçenek | Etki |
| ------ | ------ |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |

Herhangi bir bulgu `error` önem düzeyine sahip olduğunda çıkış kodu `1` olur, bu nedenle CI kapısı (gate) olarak çalışır.

**"Sorun bulunamadı" ne anlama gelir.** Çalışamayan bir denetim, çalışıp hiçbir şey bulamayan bir denetimden ayrı raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Ulaşılamayan bir veritabanı beş denetimi, yanıt vermeyen bir daemon ise yedi denetimi beraberinde devre dışı bırakır. Bu bölüm olmasaydı sessiz bir boşluk ile temiz bir sonuç birebir aynı görünür ve operatörü zıt yönlere yönlendirirdi.

`--json` çıktısında aynı ayrım iki alandan oluşur:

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

`ok` "hiçbir şey bulunamadı"; `complete` ise "her şeye bakıldı" anlamına gelir. Yalnızca `ok` alanını okuyan bir kapı, sağlıklı bir kurulumu incelenmemiş bir kurulumdan ayıramaz.

Bulgular kararlı bir `id` taşır — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` ve benzeri. Bir `skipped` girdisi, denetiminin raporlayacağı kimliği veya bir denetimin birden çok bulgu raporladığı durumlarda `prefix.*` biçimini adlandırır.

`project.config-unloadable`, ihtiyacınız olmadan önce bilmeye değerdir: daemon yükleyemediği bir yapılandırmaya karşı hiç uygulama olmadan başlamak yerine başlamayı reddeder; dolayısıyla bu bulgu, o projenin dizininde başarısız olan bir `omnitron up` komutunun size söyleyeceği şeydir. Denetim daemon'a sormak yerine dosyaları okur; çünkü saatler önce yüklediği bir yapılandırmayı tutan bir daemon, dosyanın o zamandan beri düzenlenip düzenlenmediğini size söyleyemez.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derin tanılama — sunulan servisler, bellek dökümü, bekleyen istekler.

| Seçenek | Etki |
| ------ | ------ |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafını oluşturur |
| `--format <mermaid|dot|json>` | Graf biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafı tek bir token ve kapanışıyla (closure) sınırlar |
| `--direction <ancestors|descendants|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulamada bir RPC yöntemini çağırır:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON gibi göründüğünde JSON olarak, aksi halde dize (string) olarak ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Gizli değerler varsayılan olarak sansürlenmiş (redacted) şekilde, bir uygulama için çözümlenmiş ortam değişkenlerini (proje, yığın ve uygulama bazlı geçersiz kılmalar birleştirildikten sonra) gösterir. `--json` seçeneğini destekler.

| Seçenek | Etki |
| --- | --- |
| `--reveal` | Gizli değerleri düz metin olarak gösterir (yalnızca `admin`; `OmnitronDaemon.revealEnv` çağırır ve denetim kaydına bir girdi ekler) |

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç denetimlerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Bir uzak düğüm kaydeder (varsayılan bağlantı noktası `9700`) |
| `omnitron remote remove <alias>` | Kaydı kaldırır |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias>` | Çalışan rolleri, sahip gözlemlerini ve uygulama süreçlerini inceler |

## Filo işlemleri {#fleet-operations}

Tüm uzak sunucular (ve yerel arka plan servisi) genelinde toplu görünüm sunar.

| Komut | Etki |
| ------- | ------ |
| `omnitron fleet status` | Filo genelindeki durum |
| `omnitron fleet health` | Filo genelindeki sağlık durumu |
| `omnitron fleet metrics` | Filo genelinde toplanmış metrikler |

Kayıtlı bir Linux sistemi için [teslimat ve geçiş](./cluster.md#linux-system-delivery) bölümünü takip edin.
Uygulama varlıkları için [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway) bölümüne bakın.

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ------- | ------ |
| `omnitron cluster status` | Onaylanmış yetki, neden, kiralama (lease) güncelliği, epoch ve alıcı-çitlemeli (recipient-fenced) işlemler. `--json` destekler |
| `omnitron cluster step-down` | Mevcut kiralamayı yönetici olarak serbest bırakır |

Küme işlemleri, arka plan servisi yapılandırmasında `cluster.enabled: true`
ayarını gerektirir.

## Gizli bilgiler (depolamada şifreli) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ------- | ------ |
| `omnitron secret set <key>` | Gizli terminal girdisi veya stdin kullanarak bir gizli bilgi depolar |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girdisi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli bilgiyi okur |
| `omnitron secret list` | Tüm anahtarları listeler (değerler gizlidir) |
| `omnitron secret delete <key>` | Bir gizli bilgiyi siler |

Arka plan servisi, SQLite durum deposunda şifreli bir zarf saklar; önceki
`~/.omnitron/secrets.enc` dosyası eski bir geçiş kaynağıdır. Çalışan bir arka plan
servisi, kasaya yapılan yazma işlemlerinin sahibidir. Reddedilen bir RPC yazma işlemi
hiçbir zaman dosyalarını değiştirmeye geri dönmez.

Terminalde ekrana yansıtılmadan (echo olmadan) girmek için değeri atlayın veya
stdin üzerinden güvenli bir kaynaktan besleyin. Girdi 64 KiB ile sınırlıdır; sondaki
bir LF veya CRLF kaldırılır. Boş girdi ve çakışan konumsal/`--stdin` kaynakları
reddedilir. Konumsal değerler uyumluluğunu korur, ancak kabuk geçmişi ve süreç
argümanları bunları açığa çıkarabileceği için bir uyarı verir. `secret get` bilerek
değeri yazdırır; yalnızca bu çıktının amaçlandığı durumlarda kullanın.

Referansları proje yapılandırmasında tutun; örneğin
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referanslar,
değeri hangi uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak dosyalara,
ön yüz paketlerine (bundle) veya komut argümanlarına koymayın. Depolamada şifreleme,
kasa parolasını, durum yedeklerini ve ana bilgisayar hesabını koruma ihtiyacını
ortadan kaldırmaz.

Uzak dağıtım, kimlik bilgilerini komut argümanlarına gömmek yerine çözümlenmiş
yapılandırmayı ve geçiş ortamını Xec'in SSH stdin kanalı üzerinden gönderir.
Mevcut dağıtım kiralaması bu işlemleri yine de çitler. Düğüm yapılandırması,
uygulamaların denetleyiciden bağımsız olarak yeniden başlatılabilmesi için özel
dosyalarda (0600) somutlaştırılır; o ana bilgisayarın bir yöneticisi bunu okuyabilir.
Geçiş çıktısı ortak tanılama sansürleyicisini (redactor) kullanır, ancak
uygulamalar yine de gizli değerlerin kendisini yazdırmaktan kaçınmalıdır. Başarısız
veya kesintiye uğramış geçişler otomatik olarak yeniden denenmez: tekrar
çalıştırıp çalıştırmamaya karar vermeden önce kayıt defterini (ledger) inceleyin.

## Dağıtım {#deployment}

### Yığın dağıtımı ve geri alma {#stack-deployment-and-rollback}

Derlenmiş bir sürümü `omnitron stack start <project> <stack> --release <id>` ile dağıtın.
Önceki bir sürüme dönmek, gözden geçirilmiş önceki kimlikle aynı iş akışını kullanır.
Kabul, geçerli aktarım kontrolleri ve hazırlık durumu yine uygulanır. Yerel bir yığın
için hazırlık, kontrollü geçiş ve geri alma konularında [Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack) bölümüne bakın.

`omnitron deploy app` ve `omnitron rollback` korunan ret komutlarıdır: uygulamaları
değiştirmeden sıfırdan farklı bir çıkış koduyla sonlanırlar. Eski uygulama bazlı
yolları mevcut kodu yeniden başlatabiliyordu ancak istenen bir sürümü kuramıyor
veya daha önceki bir yapıyı (artifact) geri yükleyemiyordu. Karşılık gelen RPC
mutasyonları da veritabanı veya süreç değişikliklerinden önce reddeder. Tarihsel
bir kayıtta strateji etiketinin kabul edilmesiyle herhangi bir rolling, blue-green
veya canary dağıtım ima edilmez.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapısını (artifact) göndermeden veya başlatmadan derler. Kaynak
commit'ler, bildirimler (manifest) ve kapılarla (gate) bir sürüm derlemek için
`omnitron release build` kullanın.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Bu makinedeki her Tor konteyneri için Tor gizli servis onion adreslerini gösterir
veya tek bir `[project]` ve `[stack]` ile sınırlandırır. Genel `--json` seçeneğini destekler.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Altyapı {#infrastructure}

Her uygulamanın `omnitronConfig.infrastructure` ayarına göre sağlanan altyapı
konteynerlerini (Postgres / Redis / MinIO / özel) yönetir.

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapı servislerini sağlar ve başlatır |
| `omnitron infra down` | Mevcut tek başına (standalone) yapılandırmaya ait konteynerleri kaldırır ve birimlerini (volume) korur. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana bilgisayarı inceler veya kayıtlı bir yığını çözümleyerek yerel konteynerlerini ya da uzak düğüm bazlı gözlemlerini gösterir. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya SQL'i bir kez çalıştırır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçili veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` ile, kayıtlı yığın sahibi (`OmnitronProject`) aracılığıyla geçişleri gözden geçirir (`--dry-run`), yürütür (`--keep-infrastructure` ile uygulamaları durdurduktan sonra `--review` + `--request-id`) veya inceler (`--status`). Tek başına bir ekosistemde `--stack` olmadan, çalışma alanı `pnpm run migrate` betiklerini bağımlılık sırasıyla çalıştırır. Bkz. [Veritabanı geçişleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahip olunan konteynerleri mevcut birimlerini kullanarak yeniden oluşturur. |

Doğrudan altyapı mutasyonları tek başına (standalone) bir kurulum gerektirir. Adlandırılmış yığınlar bildiren projelerde, konteynerleri sağlamak veya kaldırmak için proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü aracılığıyla kabul gerektirir. Doğrudan konteyner işlemleri sahipliği doğrular ve kaldırmadan önce gözlemlenen Docker kimliğini kullanır.

## İş hatları (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafiğini çevrimdışı doğrular. |
| `omnitron pipeline list` | Tüm iş hatlarını listeler |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturur veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştirir |
| `omnitron pipeline run <id> [--params-file <file>]` | Mevcut revizyonu okur ve yürütme için gönderir |
| `omnitron pipeline status <runId> [--json] [--output]` | Adımları, denemeleri, durumu ve isteğe bağlı olarak saklanan çıktıyı inceler |
| `omnitron pipeline cancel <runId>` | İptal talebinde bulunur ve sahip olunan yürütmeyi bekler |

Tüm iş hattı RPC yöntemleri `admin` yetkisi gerektirir. Parametreler kaynak ikamesi değil, veridir. Başarısız, iptal edilmiş ve kesintiye uğramış çalıştırmalar sıfırdan farklı bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışı için [Xec otomasyonu](./automation.md) bölümüne bakın.

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Tek bir veritabanını ya da argüman verilmediğinde yerel olarak sağlanmış tüm yığın veritabanlarını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Tek bir bucket'ın mevcut nesne içeriklerini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Tek bir yığının onion kimliğini yakalar |
| `omnitron backup full` | Bu ana makinedeki yığın veritabanlarını, bildirilen MinIO bucket'larını, Tor anahtarlarını ve daemon durumunu ziyaret eder |
| `omnitron backup list` | Yedekleri kimliği, yığını, hedefi ve bucket'ı ile birlikte listeler |
| `omnitron backup restore <id>` | Kaydedilen kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Tek bir veritabanını, `all` veritabanlarını veya bir `full` geçişini zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, son sonuçlarını ve bir sonraki çalıştırma zamanını gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Tekrarlayan bir `all` veya `full` geçişinden tek bir yerel veritabanını hariç tutmak için,
zamanlamanın sahibi olan daemon üzerinde bir
[zamanlanmış veritabanı hariç tutma kuralı](./configuration.md#scheduled-database-exclusions)
yapılandırın. `omnitron backup schedules`, yalnızca manuel yedekleme için kullanılabilir
olan veritabanlarını belirtir. JSON çıktısı, yüklenen `scheduledDatabaseExclusions`
yapılandırmasını ve her geçişin `excludedDatabases` listesini içerir. Manuel bir
`omnitron backup create catalog/dev/cache` komutu seçilen veritabanını yine de yakalar.

Kaynak yedeklemeleri için proje ve yığını açıkça belirtin. Uygulama yazıcıları
durdurulmuşken tutulan altyapı adreslenebilir kalmaya devam eder. Daemon,
kapsayıcı sahipliğini doğrular ve değişmez kimliğini kullanır. Arşiv dizini
projeyi, yığını ve bucket'ı kaydeder; bir geri yükleme işlemi başka bir yığını
seçmek yerine kullanılamayan bir kaynağı reddeder. Kaynak üst verisi içermeyen
eski arşivler tam olarak bir uygun yerel hedef gerektirir. Eski nesne arşivleri
`storage` bucket'ını ifade eder.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme işlemleri yönetici yetkisi gerektirir. CLI ve Console
istemcileri `OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`,
`{ project, stack, kind: 'storage-objects', bucket }` veya
`{ project, stack, kind: 'tor-keys' }` parametrelerini kabul eder.

Bir `full` geçişi, bildirilmemiş bucket envanterleri ve hatalar dahil olmak üzere
her hedefi bağımsız olarak raporlar. İsteği alan daemon üzerinde sağlanmış kaynakları
kapsar; uzak daemon'larla otomatik olarak iletişim kurmaz. MinIO bucket envanteri,
yığının bildirilen `buckets` tanımından gelir. Açık yapıt yakalama komutu, aynı
sağlanmış servis üzerindeki başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme ardışık düzeni
üzerinden aktarılır. Her işlem özel bir kimlik bilgisi dizinine sahiptir; kimlik
bilgileri ana makine komut argümanlarında görünmez. Bir anlık görüntü yalnızca
aktarım ve arşiv doğrulamasından sonra yayımlanır. Kopyalama sırasında envanterin
değişmesi, desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde çakışan
adlar açık bir hataya yol açar.

Bu nesne arşivleri S3 sürüm geçmişini, ilkeleri, nesne üst verilerini veya etiketleri
değil, yalnızca mevcut baytları korur. Tam bir geçiş, servisler genelinde atomik
bir anlık görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları duraklatın.
Geri yükleme işlemi arşivlenmiş anahtarların üzerine yazar, diğer anahtarlara dokunmaz
ve mevcut bir bucket gerektirir. Geri yükleme kesintiye uğrarsa, yazıcıları yeniden
başlatmadan önce hedefi uzlaştırın.

Veritabanı dökümleri, yerel süreç, sıkıştırma, dosya yazımları ve yayımlama için
özel bir hazırlık dosyası ve tek bir son tarih kullanır. Varsayılan veritabanı
aktarım bütçesi döküm veya geri yükleme başına 30 dakikadır. Bunu her daemon üzerinde
[veritabanı yedekleme politikası](./configuration.md#database-backup-policy)
bölümünde açıklandığı gibi yapılandırın. Hedef münhasıran oluşturulur; mevcut bir
dosyanın üzerine asla yazılmaz. Başarılı bir yayımlama onaylanmadan önce dosya
içerikleri ve kapsayıcı dizin senkronize edilir. Yayımlama veya dizinleme
doğrulanamazsa, tamamlanmış hedef dosya korunur ve hata mesajı dosyayı ve
belirsizliği belirtir. İşlemi tekrarlamadan önce bu yolu ve yedekleme dizinini
inceleyin.

Geçmiş `.meta.json` kayıtları, yalnızca SQLite dizini aynı kimliği ve üst verileri
kalıcı olarak doğruladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt
veya başarısız dosya silme işlemi, daha sonra yeniden denenmek üzere kaynağı korur.
Bu, dizini korur; bir arşivin uygulamasının verilerini geri yükleyebileceğini
doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfırdan farklı bir
CLI çıkış durumu döndürür. Geri yükleme ve zamanlama değişiklikleri olumlu bir onay
gerektirir. Okuma komutları eksik tanılama verilerini boş bir dizinden ayırt eder
ve hiç yedek veya zamanlama bulunmadığında bile kapsanmayan yığınları göstermeye
devam eder. Önceden başarısız olmuş bir zamanlanmış geçiş, aksi halde başarılı olan
bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında etkin
veritabanı aktarım bütçesini raporlar; `--json` aynı tanılama verilerini döndürür.
Süresi dolmuş bir bütçe başarısız bir işlemdir, asla başarılı bir kısmi yedekleme
değildir. PostgreSQL geri yüklemeleri kişisel `psql` başlangıç dosyalarını yoksayar
ve ilk SQL hatasında durur. Ne bir SQL hatası ne de zaman aşımı hedefe zaten
uygulanmış ifadeleri geri alır: geri yükleme tek bir işlem değildir. Tekrar geri
yükleme yapmaya veya başka bir yolla kurtarmaya karar vermeden önce yazıcıları
durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin çıkış yapması, kapsayıcı içindeki komutunun durduğunu
kanıtlamaz. Ardışık düzen, sonlandırma iddiasında bulunmak yerine çözümlenmemiş
temizliği raporlar. Veritabanı bütçesi bu daemon üzerindeki her PostgreSQL dökümü
veya geri yüklemesi için geçerlidir; S3 aktarımları ve Tor arşivlerinin ayrı
sınırları vardır. Veritabanı bazında geçersiz kılmalar ve doğrulanmış kapsayıcı içi
exec sonlandırması uygulanmamıştır.

### Tek bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.** Bu komutlar mevcut
`OmnitronBackups` işlem sözleşmesini dışa açar. Denetleyici ile aynı alındıları
kullanırlar; ayrı bir CLI iş kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` tamamlanmamış yedekleme ve geri yükleme denemelerini
listeler. Tam bir UUID verildiğinde, sonlanma geçmişi dahil olmak üzere o denemeyi
okur. İnceleme salt okunurdur. İptal ve uzlaştırma işlemleri yönetici yetkisi ve
incelenen tam revizyonu gerektirir. Eskimiş bir revizyon, daha yenisini getirip
eylemi tekrarlamadan başarısız olur.

`reconcile` aynı yürütmeyi gözlemler; asla bir döküm veya geri yükleme işlemini
tekrarlamaz. `cancel` sahibinden bu denemeyi durdurmasını ister ve sınırlı onayını
bekler. Başarılı bir uzlaştırma **başarısız** bir yedekleme döndürebilir: bu, bir
arşiv oluşturulduğu anlamına değil, durdurulmuş yürütmenin doğrulandığı anlamına
gelir. Tamamlanmamış veya bilinmeyen bir sonuç, JSON hatası içinde tam alındı ile
birlikte sıfırdan farklı bir çıkış kodu ve `BACKUP_OUTCOME_UNCONFIRMED` döndürür.
Gözden geçirilmemiş bir deneme kaynak talebini korur. Her iki komut da oluşturulması
onaylanmadığında eksik bir arşivi yükseltmez veya bir kapsayıcı kimliği uydurmaz.

`982499fb` ile derlenmiş bir arka uçta, süresi dolmuş bir veritabanı aktarımı
`BACKUP_DEADLINE_EXCEEDED` kodunu taşır. İşlem yapmadan önce `state` değerini okuyun.
`failed` durumundaki bir alındı yürütmenin sona erdiğini doğrular. `unknown`
durumundaki bir alındı son tarihin geçtiği ve yürütmenin hâlâ uzlaştırmaya ihtiyaç
duyduğu anlamına gelir. İşlem UUID'si, alındıyı aktarım aşaması ve arşiv bayt
sayısı ile birlikte daemon tanılamasına bağlar. Önceki derlemelerde, bir alındı
yalnızca `BACKUP_FAILED` bildirdiğinde eşleşen zamanlanmış geçişi veya daemon
hatasını kontrol edin.

### Bilinmeyen bir yedeği gözden geçirme {#backup-unknown-review}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.** Yürütücü uzlaştırması bir
veritabanı yedeğinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı
olduğunu, başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeğe izin
vermek için `omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut; kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve gözden geçirilen
revizyonu orijinal alındıya kaydeder. Durumu `unknown` olarak kalır; tamamlanma
kanıtı veya onaylı bir arşiv yoktur. Mevcut arşivler ve çözümlenmemiş hazırlık
dosyaları bozulmadan kalır. Eski işlem kimliği yeniden çalıştırılamaz. Doğal
uzlaştırma eski yürütmenin durduğunu veya mevcut olmadığını doğrulayana kadar o
kaynak üzerindeki geri yükleme ve diğer etkiler engellenmiş olarak kalırken,
**yeni** bir yedek kimliği veritabanını talep edebilir. Denetleyici, denemenin
sahibi olmaya devam ettiği veya bir çalışma zamanı devrine hazırlandığı sürece
gözden geçirmeyi reddeder. `backup operations` gözden geçirilmiş bilinmeyen
denemeleri göstermeye devam eder.

Sıfır çıkış durumu yalnızca gözden geçirmenin işlendiğini doğrular. Kesintiye
uğramış bir yanıttan sonra, kararı daha yeni bir revizyonla tekrarlamak yerine
orijinal alındıyı inceleyin. İptal ve uzlaştırma kendi sonuç kontrollerini korur.

Bu RPC'den önceki bir denetleyici için `--offline` aynı işlem günlüğünü kullanır.
Tüm yönetilen servislerin normal yaşam döngüsü üzerinden durdurulmasını, kayıtlı
sahibinin temiz bir şekilde kapatılmasını ve yerel süreç kanıtını ve yedek gözden
geçirmeyi destekleyen seçilmiş bir çalışma zamanını gerektirir. Komut servisleri
kendisi **durdurmaz**. Bu yoldan önce bakım penceresini ve geri almayı hazırlayın;
normal çevrimiçi komut, yetenekli bir denetleyicide kapatma gerektirmez.

Bir gözden geçirme kaydedildikten sonra çalışma zamanı seçimi, arka uç değişimi
ve kurtarma işlemleri, geçmişini ve geri yükleme kısıtlamasını koruyamayan bir
denetleyiciyi reddeder. Uygulama sürümleri veya yürütme sahibi önceki sürümlerine
dönse bile geri alma işlemi uyumlu bir arka ucu korumalıdır. Bu bir kabul
kararıdır; eksik yürütme alındısının bir onarımı değildir.

Zamanlamalar daemon yeniden başlatmaları arasında kalıcıdır; daemon kapalıyken
çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama işlemleri arka uç
devrini engeller. Hazırlık aşaması zamanlama kabulünü duraklatır ve iptal edilen
bir devir kalıcı zamanlamaları yeniden etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de koruma
altına alır. Arşiv kaldırma işlemi eşzamansızdır, bu nedenle büyük dosya silme
işlemi RPC veya nabız sinyallerini durdurmaz. Tek bir arşivin geri yüklenmesi ve
silinmesi sıralı olarak yürütülür; bağımsız arşivler bağımsız kalır. Bir silme
işlemi yalnızca dosyaları ve dizin girdisi kaldırıldıktan sonra onaylanır. Hata
durumunda yeniden denemeden önce bildirilen kimliği inceleyin: dizin tamamlanmamış
temizliği korurken dosyalar zaten silinmiş olabilir. Listeleme işlemi bu silmeyi
asla örtülü olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir deployment'ı ölçeklendirir |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel veya sanal makineleri kaydedin. `remote daemons` kavramından farklıdır — düğümler, üzerinde bir daemon çalışıyor olabilen ya da olmayabilen SSH hedefleridir.

| Komut | Etki |
| ------- | ------ |
| `omnitron node list` (takma ad `ls`) | Kayıtlı düğümler ve en son gözlemlenen bağlantı durumu. `--json` çıktısı `data.nodes` içinde tam kimlikleri döndürür. |
| `omnitron node add ...` | Bir düğüm kaydeder (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü günceller |
| `omnitron node remove <id>` (takma ad `rm`) | Bir düğümü kaldırır |
| `omnitron node check [id]` | Bağlantı kontrolü (belirtilmezse tüm düğümler) |
| `omnitron node ssh-keys` | `~/.ssh/` içindeki kullanılabilir SSH anahtarlarını listeler |
| `omnitron node reconcile <node>` | Doğrulanmamış geçmiş metrikleri inceler; yalnızca yönetici yetkisiyle çalışır |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir işçi üzerinden [işaretli bir test olayı](./observability.md#alert-drill) kuyruğa alır ve doğrular. Yönetici yetkisi gerektirir. |

Filo otomasyonu için `omnitron --json node list` komutunu kullanın. Her düğüm tam kimliğini, uç noktalarını, çalışma zamanını, etiketlerini ve en güncel durumunu içerir. Durumun null olması, denetleyicinin henüz bir gözlemi olmadığı anlamına gelir. Aynı komut daha eski denetleyicilerle de çalışır.

Ham düğüm kontrolü sonuçlarını yorumlayan tarayıcı ve CLI araçları,
`@omnitron-dev/omnitron/node-check` paketinden `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`
ile `OmnitronCheck` / `OmnitronFinding` türlerini içe aktarabilir. Her gözlemi
`'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` olarak sınıflandırır;
böylece SSH zaman aşımları veya bozuk çıktılar hiçbir zaman yanlışlıkla `not-installed`
ya da `not-running` olarak yorumlanmaz.

SSH anahtarı kimlik doğrulaması için düğüm kayıt defteri bir dosya referansı veya şifrelenmiş bir özel anahtar saklar. Bir düğümü okurken veya düzenlerken satır içi bir anahtar için **Keep stored key** gösterilir. Bir düğümün ana bilgisayarını, portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlangıç sırasında kasaya (vault) taşınır. Kasa erişilemez durumdaysa, kurtarma amacıyla özgün kimlik bilgisi korunur ve denetleyici bekleyen geçişi bildirir.

`node reconcile`, `--restore` verilmedikçe salt okunurdur. Tutulan kaynak örneklerini
özgün zaman damgası, değer ve normalleştirilmiş etiketleri kullanarak PostgreSQL ile
karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler Titan'ın kalıcı
depolama işlemi aracılığıyla geri yüklenir. Kaynak, kanıtı yalnızca bu işlemin
kesinleşmesinden sonra kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder; bir sayfa
en fazla 256 girdi ve 2 MiB içerir. JSON çıktısı sayımları, çözümlenmemiş kaynak satırlarını
ve bir `continuation` nesnesini içerir. Bunun `after`, `through` ve `epoch` alanlarını
`--after`, `--through` ve `--epoch` ile sürdürün. Başarısız bir onaydan sonra aynı imleci
yeniden deneyin. Tamamlanmış bir onarımı tekrarlamak yeni örnekler oluşturmaz.

Kaynak, mutabakat protokolünü desteklemelidir. Doğrulanmamış girdisi olmayan eski
bir düğüm işlem yapılmayan (no-op) bir yanıt verir. Boşlukları olan eski bir düğüm için
uyumlu bir güncelleme veya gözden geçirilmiş bir bakım işçisi hazırlayın; komut sessizce
SSH kodu çalıştırmaz. Bkz. [geçmiş mutabakatı](./cluster.md#reconcile-historical-metric-receipts).

### `omnitron node add` bayrakları {#omnitron-node-add-flags}

| Bayrak | Zorunlu | Varsayılan |
| ---- | -------- | ------- |
| `--name <name>` | evet | — |
| `--host <host>` | evet | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (veya `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Gizli terminal istemi veya boru hattından (pipe) okuma |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

`--ssh-secret-stdin` ile etkileşimli bir terminal maskelenmiş bir istem gösterir: **Enter**
parolayı veya anahtar parolasını gönderir, **Ctrl+C** ise düğümü değiştirmeden işlemi iptal eder.
Bir boru hattı EOF'a kadar okunur; sondaki tek bir LF/CRLF kaldırılırken boşluklar korunur.
Girdi 64 KiB ile sınırlıdır. Gizli veriler hiçbir zaman komut satırı argümanı olarak verilmez.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` komutunda, `--ssh-auth` açıkça değiştirmediği sürece gizli veri düğümün
kayıtlı kimlik doğrulama yöntemine aittir. Böylece mevcut anahtar doğrulamalı bir düğüm,
`--ssh-auth key` tekrarlanmasına gerek kalmadan anahtar parolasını alır.

## Webapp (konsol arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | React + Vite paketini derler |
| `omnitron webapp start [-f]` | Console'u başlatır ve otomatik başlatmayı etkinleştirir; `-f, --force` bu örneğe ait kapsayıcıyı açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'unu durdurur ve otomatik başlatmayı devre dışı bırakır |
| `omnitron webapp status` | Kapsayıcının durumunu ve yayımlanan adresini okur |
| `omnitron webapp open` | Console'u açar; gerekirse otomatik başlatmayı değiştirmeden geçici olarak başlatır |

Omnitron 0.4.13, CLI ve daemon için tek bir Console yaşam döngüsü sunar. Başlatma işlemi,
hizmet veren daemon'ın yerel yönetici soketini, yapılandırılmış portlarını ve yayımlama
ilkesini kullanır. Durum ve durdurma işlemleri Docker'ı bağımsız olarak inceler; dolayısıyla
arızalı bir arka uç Console'un durdurulmasını engellemez. Etkin ve gözden geçirilmiş bir
çalışma zamanı güncellemesi, alındısı son duruma ulaşana kadar Console değişikliklerini
rezerve eder. Bu yerel yaşam döngüsü işlemleri yerleşik macOS/Linux kilitleme mekanizmasını kullanır.

Beş komutun tamamı genel `--json` bayrağını destekler. Derleme çıktısı `distPath` ve
`durationMs` alanlarını içerir; derleyicinin alt süreç çıktısı yakalanır. Başlatma işlemi
gözlemlenen `running`, `healthy`, `port`, `url` ve `autoStart` değerlerini bildirir;
durdurma işlemi ise `stopped` ve `autoStart` değerlerini bildirir. Null bir `autoStart` değeri,
güncellenecek kayıtlı bir daemon yapılandırması olmadığı anlamına gelir. Açma işlemi sistem
tarayıcı başlatıcısını bekler ve `browserOpened` değerini ile önce Console'u başlatıp
başlatmadığını bildirir.

Yaşam döngüsü hataları `outcome: "not-started"` (örneğin daemon mevcut değil),
`"unknown"` (kapsayıcı işlemi başarısız oldu ve kısmi değişiklikler yapmış olabilir) ve
`"applied"` (Console eylemi tamamlandı ancak sistem tarayıcısını açmak gibi sonraki bir adım
başarısız oldu) durumlarını ayırt eder. Uygulanan bir sonuç geri alma (rollback) değildir.
Yeniden denemeden önce `omnitron --json webapp status` komutunu inceleyin.


## Bilgi tabanı (MCP) {#knowledge-base-mcp}

| Komut | Etki |
| ------- | ------ |
| `omnitron kb mcp` | Yapay zeka asistanları için MCP stdio sunucusunu başlatır |
| `omnitron kb index [--full] [--watch]` | Bilgi tabanını yeniden dizinler |
| `omnitron kb status` | KB dizin sağlığı ve istatistikleri |
| `omnitron kb query <question>` | KB üzerinde bir sorguyu test eder |

## Çıkış kodları {#exit-codes}

| Kod | Anlam |
| ---- | ------- |
| `0`  | Başarılı |
| `1`  | Genel hata (RPC hatası, yapılandırma hatası vb.) |
| `2`  | Daemon'a ulaşılamıyor |
| `3`  | Yetkilendirme başarısız |

`--json` çıktısıyla birleştirildiğinde bu, herhangi bir CI veya ajan hattını yönetmek
için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — betiklenebilir herhangi bir kontrol için
  çıktıyı jq'ya yönlendirin.
- **`omnitron logs my-app -f --grep error`** — sık kullanılan bir desen üzerinde
  takibi daraltın.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için tırnak içine
  alınmış JSON dizesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda neyin çalıştığını kontrol
  etmek yanlışlıkla çift başlatmayı önler.
- **`omnitron --json`** ajan iş akışlarında — biçimlendirilmiş çıktıyı asla
  ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release`, proje ve çalışma zamanı commit'lerinden yapıtları derler ve doğrular.
Derleme, doğrulama kanıtı (attestation), yapıt deposu aktarımı ve saklama komutları için
bkz. [Sürümler ve doğrulama](./releases.md).

Son kaydedilen dağıtımlarının yanında güncel yığın (stack) durumlarını, düğüm
erişilebilirliğini ve uygulama sayılarını görmek için `omnitron release status <project>`
komutunu kullanın. `--json` aynı kanıtları taşır. Çıkış kodu `2`, bildirilmemiş bir güncel
sürüm kimliği dahil olmak üzere eksik bir yanıtı işaret eder; "hiçbir şey dağıtılmamış"
olarak yorumlanmamalıdır. `release list` ve `show`, denetleyici yapıtlarını ve denetim
geçmişini açıklar; bu yapıtların şu anda çalışmakta olduğu iddiasını taşımaz.

`omnitron release status <project> --inspect-installed`, her yığının tutulan arşivleri,
önyükleme (bootstrap) bileşeni ve bildirilen çerçeve derlemesi için açık, salt okunur bir
inceleme ekler. Uygulamaları yeniden başlatmaz veya başlatma kanıtlarını değiştirmez. Arşiv
SHA-256 değeri ve bayt sayısı eşleşen her katalog sürümünü tanımlar; değişiklikler, belirsiz
eşleşmeler ve erişilemeyen düğüm arka uçları görünür kalır. JSON bu sonuçları doğrulanmış
başlatma alındılarından ve denetim geçmişinden ayrı olarak `installed` içinde tutar.
Eşleşen bir önyükleme kısmi bir kontroldür; kurulu veya yüklü tüm kodun kanıtı değildir.
İşlem izleyiciler (viewer) tarafından kullanılabilir ve düğüm, arşiv ve süre sınırlarıyla kısıtlıdır.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uzak bir yığında projenin hesap aracını çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını kasada (vault) saklar; `--show` ve `--census` bunu inceler. `--remove` hesap kimliğini gerektirir. Proje kendi rol modelini ve araç uygulamasını sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi bakım kilidini okur. `on --minutes 15` süreli bir kilit ayarlar; `off` kilidi kaldırır. |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak daemon üzerinde adı verilen uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Denetleyici hesabı altında mühürlenmiş Linux derlemelerini kabul eder. Özdeş içe aktarmalar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özet (digest) değerlerini listeler. `--json` destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir toplu işi kaydeder ve yeterlilik doğrulamasını (qualification) başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply`, her düğüm doğrulandıktan sonra planı gönderir. `--wait` doğrulama veya etkinleştirme sürecini takip eder. Eşgüçlü (idempotent) gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | Gözden geçirilmiş yönetilen arka uç güncellemesini planlanan sırada başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilen planı ve her sunucunun sonucunu okur. Takip etmek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id>` | Belirsiz bir sonucu güncel düğüm kanıtlarıyla karşılaştırarak kontrol eder. |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` tutulan sürümleri kontrol eder. Kirli bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini yazdırmadan bir kasa gizli verisi üretir. `--bytes` 16–1024 aralığını kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex kabul eder. |
| `omnitron secret copy <from> <to>` | Bir değeri yazdırmadan kasa anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana bilgisayar servislerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Kontrol düzlemi değişikliklerini en yeniden eskiye doğru listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfayı `--before-id <entry-id>` ile sürdürün; iki imleç seçeneğini birleştirmeyin. `--limit` 1–500 aralığını kabul eder, varsayılan 50'dir. |

Hesap temizleme modları projenin kendi aracına aittir: `--leftovers` bir sayım (census)
gerçekleştirir, `--leftovers rehearse` geri alınan (rolled-back) işlemler içinde kaldırmayı
önizler ve `--leftovers apply` kesinleştirilmiş kaldırma talebinde bulunur. Temizliği
uygulamadan önce sayımı ve proje ilkesini inceleyin.

Filo planı alındıları her hedefin `backupOperations` alanını sunar. CLI ve Console, plan
uygulanmadan önce bunların kimliklerini, revizyonlarını ve kaynaklarını gösterir. Tamamlanmış
arşivler erişilebilir kalır. Bitmiş bir denemenin iptal edilmesine gerek yoktur; değişmiş
veya yeni etkin denemeler yeni bir gözden geçirme gerektirir. Otomatik geri alma, planlamadan
sonra başlatılan yedeklemeleri iptal etme yetkisi taşımaz.

## Filo kurtarma ve ana makine giriş trafiği {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>`, seçili düğümden bir paket
etkinleştirmesini makbuzundan kurtarmasını ister. İlgili işlem tarafından üretilen
makbuzu kullanın; kurtarma yeni bir sürüm veya rastgele dosyaları dağıtmaya yarayan
bir komut değildir.

`omnitron infra ingress`, ana makineye ait giriş trafiğini (ingress) uygulama
yığınlarından bağımsız olarak yönetir. `status` yapılandırılmış ve gözlemlenen
nesli okur; `recover` kesintiye uğramış bir yayını kurtarır. Bildirim (manifest)
tabanlı işlemler karşılaştır-ve-değiştir (compare-and-swap) kontrolleri için
beklenen nesli kullanır; böylece eski bir plan daha yeni bir sahip durumunun
üzerine yazamaz. Kullanılabilir işlemler için `omnitron infra ingress --help`
komutuna başvurun ve hedeflenen ana makine ile sahibe ait JSON bildirimini sağlayın.

Kontrollü bir bakım penceresi için sahibinin alan adlarını, TLS'i ve ayrılmış
bağlantı noktalarını koruyun ve her rotanın konumları için
`[{ "path": "/", "deny": 503 }]` kullanın. Servislerini veya statik bağlama
noktalarını değiştirmeden önce doğrulayıp uygulayın. HTTPS `503`,
`Retry-After: 60` ve `Cache-Control: no-store` döndürür; diğer sahipler kendi
rotalarını korur. `infra ingress restore` için önceki nesli ve bakım sahibi
revizyonunu saklayın. Trafiği yalnızca özel hazırlık (readiness) kontrolleri
geçtikten sonra açın. Giriş trafiğini geri yüklemek yönlendirmeyi değiştirir,
uygulama süreçlerini veya verilerini değil. Bakım durumu, açık bir yayın veya
geri yükleme yapılana kadar daemon yeniden başlatmalarında da kalıcı olur.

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

Parola girişi, hesap sayfalama ve atomik rol değişiklikleri için [Console erişimi](./access.md) sayfasına bakın. Bağımsız olarak doğrulanan ana makine sabitlemeleri, oturum sahipliği ve `Ctrl+]` bağlantıyı kesme işlemi için [SSH çalışma alanı](./terminal.md) sayfasına bakın.

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | İncelenen kaydı çevrimdışı kurulum (commissioning) ana makinesinde imzalayın. Herkese açık imzalı kaydı yazmak için `--key-file` ve `--output` sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan daemon'dan alınan etkin RPC izinleri |
| `omnitron access users` | Devam imleci (continuation cursor) ile güvenli hesap dizini |
| `omnitron access create` | Gizli istemden veya stdin'den okunan bir parolayla hesap oluşturma |
| `omnitron access role` | Karşılaştır-ve-değiştir rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal etme |
| `omnitron node ssh-key` | Bir ana makine parmak izini inceleme veya açıkça güvenme |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk |
| `omnitron terminal list` | Bu çağırana ait oturumları listeleme |
| `omnitron terminal close` | Sahip olunan bir terminali kapatma |

## Dosya çalışma alanı {#file-workspace}

`omnitron files`, denetlenen Console dosya servisini paylaşır. Komutlar arasında `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` yer alır. Tümü `--json` bayrağını destekler; kontrollü değişiklikler gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>`, açıkça bir arşiv dosyası veya geri yüklenmiş klasör seçer; `archive-formats --node <source> --to-node <destination>` ise düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için [Dosya çalışma alanı](./files.md) sayfasına bakın.

Yığın durdurma/durum JSON çıktısı, düğüm başına onay içeren kalıcı bir
`stopOperation` alanı içerir. Kaybolan bir yanıt onaylanmamış sayılır ve CLI,
gerekli her düğüm durdurmayı onaylayana kadar başarısız çıkış koduyla sonlanır.
Yeniden denemeler, mevcut tahsis bağlamaları ve yükseltme ön koşulları için
[onaylı yığın durdurmaları](./projects.md#confirmed-stack-stops) bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Daemon](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servis referansı](./services-reference.md) — her CLI komutunun
  hedeflediği RPC yüzeyi
- [Console](./console.md) — grafik arayüz (GUI) karşılığı
