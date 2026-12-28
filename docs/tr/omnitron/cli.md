---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Komutları göreve göre arayın, bir incelemenin nelere yetki verdiğini inceleyin ve ilgili operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "34a13716b7d844b9"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili dosyadır. Yönetim komutları `~/.omnitron/daemon.sock` üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve geçiş (migration) komutları CLI sürecinde çalışır; uygulama geçişleri çalışan bir daemon olmadan da yürütülebilir.

Kurulumunuzdaki seçenekleri denetlemek için `omnitron <group> <command> --help` komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx) takip eder. Bazı komutlar yayımlanmış bir pakettekinden daha yeni bir denetleyici gerektirir.

## Çalışan bir düğümü denetleme {#check-a-running-node}

Salt okunur denetimlerle başlayın. `edge` değerini listedeki bir adla değiştirin.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Ne öğrenmek istiyorsunuz | Nereye bakmalısınız |
| --- | --- |
| İsteği hangi kod gönderdi? | CLI sürümü, uzak bir istek için bile komutu çalıştıran makineye aittir. |
| Düğümün tamamı güncellendi mi? | Her backend, owner ve guardian satırındaki paket ile Git commit değerini karşılaştırın. Bir backend devri (handoff), diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC**, gözlemin yaşını ve owner epoch değerini denetleyin. |
| Çalışan bir uygulamanın neden PID'si yok? | Bir grubun birden fazla süreci olabilir. Terminalinizi genişletin ve adları, durumları ile PID'leri için girintili süreç satırlarını okuyun. Tire işareti, o satır için bir PID sağlanmadığı anlamına gelir. |
| Uygulama isteklere yanıt vermeye hazır mı? | Sağlık ve sürüm onayı için `omnitron stack status <project> <stack>` komutunu kullanın. Çevrimiçi bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Daha eski eşler (peer) bir sürümü veya alt süreçleri atlayabilir. `not reported` ifadesini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteğinde bulunun ve döndürülen rolleri ile uygulama nesillerini (generation) inceleyin.

## Tek bir yığını inceleme {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır. Ortaya çıkan komutu hedef denetleyiciye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin, bir anlık görüntü ile başlayın, ardından aynı süreçlere ait iki sağlıklı gözlem bekleyin. `reports` ve `dev` değerlerini kendi proje ve yığın adlarınızla değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında bir yedek süreç çevrimiçi olabilir. CLI; sürüm, başlatma ve altyapı kanıtlarının yanı sıra her sürecin neslini (generation), PID'sini ve yeniden başlatma sayısını denetler. Kimlik değişikliği yeni bir gözlem çiftini başlatır. Zaman aşımı durumunda yığına dokunulmaz.

Bir ön koşul eksikse, başlatma kararı vermeden önce [planlanan değişiklikleri inceleyin](#stack-management). Uzak bir aktarım için işlemi [dağıtım kaydıyla](#trace-a-deployment) karşılaştırın. Aynı kapsamı [Console üzerinde de denetleyebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam Değişkeni | Etki |
| --- | --- |
| `--json` / `OMNITRON_OUTPUT=json` | Makine tarafından okunabilir JSON; döndürücüleri (spinner) ve biçimlendirmeyi bastırır |
| `--version` | CLI sürümünü yazdırır |
| `--help` | Komut bazlı yardım gösterir |

`--json` destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }` sonucu döndürür; hatalar stderr üzerinde `{ "ok": false, "error": ... }` biçimini kullanır. Makine çıktısı açık bir eylem sözleşmesidir. Desteklenmeyen komutlar bu bayrağı **eylemlerini yüklemeden veya çalıştırmadan önce** `2` çıkış kodu, `JSON_OUTPUT_UNSUPPORTED` kodu ve `outcome: "not-started"` ile reddeder; işlemi gerçekleştirip ardından çıktısından şikayet etmezler. Bu durum `OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar (alias) için de geçerlidir.

Bildirilen bir JSON komutu sonuç döndürmeden sonlanırsa `JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi tamamlanmış olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar, başka bir sürece yönlendirildiğinde (pipe) büyük günlük dışa aktarımlarının eksiksiz kalması için çıkış yapmadan önce çıktılarını doğrular ve stdout ile stderr akışlarını boşaltır. Hem JSON sonucunu hem de çıkış durumunu denetleyin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| --- | --- |
| **Daemon yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değişimi** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Yerel çalışma zamanı güncellemeleri** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **İşletim sistemi gözetimi** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Denetleyici derlemeleri ve sürümleri** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Sürüm kabulü** | `stack check-release <project> <stack> <id>` |
| **Geliştirme SDK'sı** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proje** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topoloji** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Yığın** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Uygulama yaşam döngüsü ve izleme** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Bilgi ve sistem** | `list` (takma ad `ls`), `status`, `config`, `init`, `system`, `audit` |
| **İzleme** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Ölçeklendirme** | `scale` |
| **Tanılama** | `doctor`, `inspect`, `exec`, `env` |
| **Veritabanı şeması** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Uzak bağlantı** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Filo** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux sistem teslimi](./cluster.md#linux-system-delivery), [ağ geçidi hazırlığı](./releases.md#prepare-gateway) |
| **Küme** | `cluster status`, `cluster step-down` |
| **Gizli anahtarlar** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Dağıtım** | `deploy [project]`, `deploy build` |
| **Altyapı ve giriş (ingress)** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **İşlem hatları** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Yedekleme** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Düğümler** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Erişim ve dosyalar** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH ve Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web uygulaması** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Bilgi tabanı** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topoloji çalışma alanı {#topology-workspace}

`omnitron topology refresh <project> [stack]`, uygulamaları başlatmadan önyükleme (bootstrap) bağımlılık bildirimlerini özel SQLite içinde açıkça yakalar. Yönetici yetkisi gerektirir, sınırlı ayrı okuyucu süreçler kullanır ve son başarılı meta verileri korurken uygulama bazlı hataları döndürür. Grafik okumaları izleyiciler (viewer) için erişilebilir kalır. Uygulama veya bağımlılık yeniden derlemelerinden sonra yenileyin; kaynak/yakalama zamanlarını ve kapsam uyarılarını `project topology` veya `topology show` ile inceleyin.

Bağımsız olarak sahip olunan yerel bir yığın için hazırlanmış bir adayın bildirimlerini okumak üzere `omnitron topology refresh <project> <stack> --release <id>` komutunu kullanın. Yönetici, önceki sürüm çalışırken bunları yakalayabilir. Bkz. [yerel sürüm hazırlığı](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` yapılandırılmış, istenen ve gözlemlenen yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>` revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular; `apply <project> <stack> <plan-id>` ise bu hedefi kabul eder. Kabul işlemi yürütülebilir yapılandırmayı değiştirmez veya bir geçiş çalıştırmaz. Bkz. [topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı geçişleri {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts` dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça daemon veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir önek seçer ve `down --steps N` bir soneki geri alır. Bütünlük bilinmediğinde veya uyuşmadığında `verify` 2 çıkış koduyla sonlanır. Doğrudan `up` ve `down` komutları tek başına (standalone) bir kurulum gerektirir. Kümelenmiş bir denetleyici şeması değişikliği için incelenmiş backend şema iş akışını kullanın. Bkz. [geçiş yapılandırması ve kurtarma](./migrations.md).

## Arka uç değiştirme {#backend-replacement}

`backend status --json`, çalışan arka plan servisinin (daemon) yerleşik yürütmeyi destekleyip desteklemediğini raporlar. `backend upgrade <sealed-dist> --check`, bir aday yapıyı ve geri alma yapıtını doğrular. `--check` olmadan yalnızca yerleşik moddaki bir arka ucu değiştirir. `backend abort <checkpoint>` hizmetten çıkarma öncesinde hazırlığı iptal eder; `backend recover <checkpoint>` ilgisiz bir canlı arka ucu devralmayı reddeder; başlangıç seçimi yayını kesintiye uğradığında doğrulanmış bir ardılı uzlaştırabilir. Genel arka uç API'si kullanılamıyorken kesintiye uğramış bir etkinleştirmeyi salt okunur olarak incelemek için `--check` (`omnitron --json backend recover <checkpoint> --check`) geçin; `--check` hiçbir zaman kontrol yetkisi vermez, makbuz yazmaz veya bir arka uç başlatmaz. Geri yüklenen hazırlanmış kaynağı bir hazır sertifikası yayınlayıp ardından `unconfirmed` beklemesi altında çıkış yapmış yönetilen bir macOS kullanıcı kurulumu için, sertifikalı kaydı incelemek üzere `omnitron --json backend recover --certified-source --check` komutunu ve bir kontrol noktası argümanı veya diğer kurtarma bayraklarıyla birleştirmeden aynı sürümle devam etmeye yetki vermek için `omnitron --json backend recover --certified-source --review <sha256>` komutunu çalıştırın. Bir incelemenin yanlışlıkla kurtarma yürütmesini önlemek için `--review` bayrağının konumsal bir kontrol noktasıyla birlikte verilmesi reddedilir.

`omnitron backend install <sealed-runtime>`, doğrulanmış bir sürümü etkinleştirme yapmadan kalıcı depolamaya kopyalar. `omnitron backend installation --json`, başlangıç seçimini ve tamamlanmamış etkinleştirmeyi raporlar. `omnitron backend select <sha256>`, yalnızca arka uç ve yürütme sahibi durdurulmuşken kurulu bir sürümü seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut hazırlık tamamlandıktan sonra seçimi kalıcı hale getirir ve geri alma sürümünü korur. Kararlı başlatıcı `$OMNITRON_HOME/runtime/bin/omnitron` konumundadır.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini korurken seçilen CLI'ı izler. Önceki bir güncelleme başlatıcıyı daha eski bir sürümde bıraktıysa, mevcut CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu komut, seçilen kurulu çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir arka uç seçmez, servisleri veya uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları, tam arka uç yapıtı kabulünü tekrarlamadan özel seçimi okur; arka uç başlatmaları ve geçişleri yine de mühürlü çalışma zamanının tamamını doğrular.

Bir sahip yeniden başlatması planlamadan önce aday sürümü kurun, ardından CLI'ını örnek üzerinde çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check
```

Sonuç, mevcut ve önerilen sürümleri ve geçiş (migration) kapsamını tanımlar. Bu denetimi uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim işlemi, arka uç ve sahip durdurulduktan sonra kurulum kilidi altında denetimleri tekrarlar. Küme koordinasyonu devre dışı bırakılmış bağımsız olarak denetlenen bir çalışan (worker), her iki sürümdeki eksiksiz SQLite geçiş kayıt defterini karşılaştırır. Denetleyiciler, kayıtlı çalışanlar ve kanıtlanmış bir yönetilen rolü olmayan kurulumlar her iki kayıt defterini de karşılaştırır. Değişen çalışan geçişleri ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim denetimi, canlı sahip uyumluluğunu kanıtlamaz. Bu karar için `backend upgrade --check` kullanın.

Sıcak arka uç incelemesi, denetleyicide ve koruyucuda (guardian) `backendHandoffReviewProtocol: 1` gerektirir. `backend upgrade <sealed-dist> --check --json`, incelenen denetleyiciyi, yapılandırma özetini ve kesin yedekleme girişimlerini raporlar. Uygulama işlemi yalnızca sahip olunan bu girişimleri günlük revizyonları üzerinden iptal edebilir. Aday sürüm, hizmetten çıkarma öncesinde dondurulmuş kontrol noktasını yine de doğrular; inceleme bir kurtarma sertifikası yayınlamaz. Bilinmeyen sonuçlar ve yeni yedekleme girişimleri geçişi engeller. Tek başına bir yükseltme, o komutta yeni bir kabul alır; ayrı bir `--check` işlemi yalnızca bir incelemedir, kalıcı bir onay değildir. Filo ve local-sync planları, çağrılar boyunca incelenmiş yetkilerini korur.

Desteklenen bağımsız servisler için `omnitron backend guardian prepare <sealed-runtime>` özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan>`, yürütme sahibini ve uygulama süreçlerini koruyarak bu planı uygular veya sürdürür. Mevcut arka uç sürümü, güncellenmiş koruyucu altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>`, ana veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>`, bunu paylaşılan geçiş kilidi altında uygular veya sürdürür. Geri alma sonrasında `prepare <sealed-runtime> --from-plan <applied-plan>`, orijinal çalışma zamanlarını ve kesin veritabanı geçmişini denetleyerek halihazırda uygulanmış aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>`, iki mühürlü sürümü arasındaki bir yükseltme veya geri alma işlemi için tam olarak o uygulanmış planı gerektirir. Eski köprüler, değiştirilmiş tanımlar, yabancı veritabanları ve yerel düğüm şema geçişleri reddedilir.

**Omnitron 0.4.13 itibarıyla:** `backend select <installed-sha256> --schema-plan <applied-plan>`, halihazırda uygulanmış bir ana genişletme sonrasında soğuk bir seçimi kabul eder. Özel yayınlanmış makbuzu, orijinal mühürlü sürümleri, gerçek veritabanını ve eksiksiz geçiş geçmişini denetler. Daha sonraki bir adayın, planın hedefiyle birebir aynı ana ve düğüm geçiş ağacına sahip olması gerekir. Komut yalnızca veritabanını inceler; ne geçiş uygular ne de yeni bir genişletmeyi onaylar. Gerçek seçim için arka ucun ve sahibin durdurulmuş olması yine de gerekir. `--check` ayrıca olağan altyapı incelemesini gerçekleştirir ve başka bir işlem çözülmemişken reddedebilir.

`backend upgrade --check` için adayın CLI'ını kullanın. Bu komut, boşaltma veya devretme öncesinde sahibin bildirdiği yaşam döngüsü sözleşmelerini denetler; uyumsuz bir sahip, planlı bir sahip geçişi gerektirir. `backend status --json`, arka uç bildirdiğinde `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesi sonrası kurtarma {#recover-after-an-execution-owner-crash}

Temiz olmayan bir sahip çıkışı uygulama süreçlerini canlı bırakabilir. Yeni bir sahip bunların yerel süreç tanıtıcılarını devralamaz ve olağan başlangıç aynı önyüklemeye ait temiz olmayan bir makbuzu reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özgü bir boşaltma ve geri alma hazırlayın.

launchd kullanan macOS veya systemd sistem servislerini kullanan Linux üzerinde `omnitron backend owner-reconcile prepare <worker-pids>` özel bir kurtarma planını mühürler. Node dışı süreçler de dahil olmak üzere, çökme öncesi kaydedilen her uygulama, çalışan ve alt süreç PID'sini virgülle ayrılmış bir liste olarak sağlayın. Plan; süreç yaşam sürelerini, ana makine önyüklemesini, yapılandırılmış servisleri, denetleyici günlüğünü ve temiz olmayan sahip makbuzunu birbirine bağlar. Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd alanını, yerel önyükleme oturumunu, gözlemlenen alt süreçleri ve bunların korunan süreç gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtları yazar; SQLite'ı açmaz, servisleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya eski mühürsüz planlar yeni bir hazırlık gerektirir.

Ayrı olarak onaylanmış boşaltma sonrasında `omnitron backend owner-reconcile acknowledge <absolute-plan>`, eski sahip kimliklerinin sonlanmış olmasını, yapılandırılmış her iki servisin durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilen her yaşam süresinin sona ermiş olmasını ve yürütme soketlerinin çekirdekte bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler ya da değişmiş yapılandırma, günlük, önyükleme oturumu veya plan kurtarmayı reddeder. Yalnızca bayat olduğu kanıtlanmış bir sahip soketi kaldırılabilir. Orijinal temiz olmayan makbuz arşivlenir; hiçbir zaman temiz bir kapanışı iddia edecek şekilde değiştirilmez.

macOS üzerinde bu kanıt; sağlanan kimlikleri, gözlemlenen alt süreçleri ve korunan süreç gruplarını kapsar. Sıradan launchd kullanıcılarında cgroup eşdeğeri bir yalıtım yoktur: Bu grupta hiç kaydedilmemiş, halihazırda ayrılmış ve üst süreci değiştirilmiş bir süreç güvenilir şekilde keşfedilemez. Bağımsız olarak kaydedilmiş alt süreçleri dahil edin ve boşaltmayı denetleyin; boş sonuç dönen bir süreç adı aramasını kanıt olarak değerlendirmeyin. Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümünün başarılı olması gerekir.

macOS önyükleme çiti, süreç yaşam süresi denetimiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Geçmişe dönük `kern.boottime` metni, aynı çekirdek çalışmaya devam ederken kayabilir; değişen bir zaman damgası hiçbir zaman yeniden başlatmayı kanıtlamaz. Kirli bir eski makbuz, metni farklı olsa bile açık bir uzlaştırma gerektirir. Yeni bir plan, orijinal makbuzun tamamını ve karma değerini korurken geçerli UUID'yi bağlar. Önyükleme zamanı metnine dayanan eski planlar yeniden hazırlanmalıdır. Gerçekten temiz eski makbuzlar normal başlangıç için uygun kalmaya devam eder. Eski veya hatalı biçimlendirilmiş günlük yazıcı kimlikleri, PID'leri canlı olduğu sürece doğrulanmamış kalır; tanılama çıktıları belirsizliği açıklar ve kurtarma yalnızca yerel süreç ölümü doğrulandıktan sonra devam eder.

Uyumlu bir ikame sahip, uygulamaları başlatmadan önce bir çekirdek kilidi altında onayı bir kez tüketir. Linux `flock` kullanır; macOS ise kendi yerel `lockf` mekanizmasını kullanır. Yardımcı süreç sonlandıktan sonra Node kilitli dosya tanımlayıcısını elinde tutar; süreç ölümü, bir kilit dosyasını silmeden veya bayat bir PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, son onay yayını başarısız olduğunda yeniden oynatmayı da önler. Bu özel kayıtlar kazara oluşan yarış durumlarına ve kesintiye uğrayan kurtarmaya karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı kanıt niteliği taşımazlar.

Başarısız bir başlangıç, yeni bir plan ve yeni yerel kanıt gerektirir. Bu kurtarma sözleşmesine sahip olmayan daha eski bir çalışma zamanı, yalnızca bir ikame gerçekten temiz bir kapanışı tamamladıktan sonra geri yüklenebilir. Başka bir sahip çökmesinden sonra koşulsuz bir eski ikili geri alımı taahhüt etmeyin. Yetim süreçlerin otomatik devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime`, yerel yapıt doğrulamasını üstlenir. `omnitron runtime update` ise yerel denetim, Console ve kayıtlı yığınların gözden geçirilmiş bir geçişini yönetir.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Adayı çalıştırmadan mühürlü dosyaları, bağlantıları, çalıştırılabilirlik bitlerini ve ana makine uyumluluğunu doğrular |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurar ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydeder |
| `omnitron runtime update apply <digest>` | Bu kesin SHA-256 planını yeniden denetler ve bir kez uygular |
| `omnitron runtime update status [digest]` | Kalıcı alındıyı çevrimdışı olarak okur. Bir özet (digest) belirtmek kurulu adayı da denetler. |
| `omnitron runtime update reconcile <digest>` | Bir işlemi durdurmadan, başlatmadan veya yeniden oynatmadan tamamen gözlemlenmiş hizmet veren bir adayı kabul eder |
| `omnitron runtime update recover <digest>` | Kapatma öncesinde kesintiye uğrayan kabulü serbest bırakır veya bir süreç geçişinden sonra önceki kurulumu geri yükleyip inceler |
| `omnitron runtime update reserve <directory>` | Derleme öncesinde yerel temizleme kilidi altında geçici bir derleme çalışma alanı kaydeder |
| `omnitron runtime update discard <directory>` | Artık gerek kalmadığında kayıtlı geçici derleme çalışma alanını serbest bırakır ve kaldırır |

`omnitron --json runtime update` sırasında `stderr` üzerinde satır sonuyla ayrılmış ilerleme olayları üretmek için `OMNITRON_UPDATE_PROGRESS=1` ayarlayın. Temiz bir Omnitron çalışma kopyasındaki değişmemiş bir geliştirme kapsamı için `pnpm exec xec update local-auto --status` mevcut alındıyı inceler ve `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` bir sonraki nitelikli commit'i `local-sync` üzerinden önizler veya uygular.

Yerel bir güncelleme sırasındaki ilerleme durumu için `omnitron runtime update status` komutunu çalıştırın. Ajanlar, arka plan servisi (daemon) çalışmadığında veya aday erişilebilir olmadığında bile alındıyı okumak için `omnitron --json runtime update status --journal` komutunu kullanabilir. `receipt.phaseEnteredAt`, güncelleyicinin her aşamaya ilk girdiği zamanı kaydeder. Doğrulanmış bir çalıştırılabilir yol için `omnitron --json runtime update status <digest>` isteğinde bulunun.

Güncellemeyi hazırlamak için Xec'i temiz bir Omnitron çalışma kopyasından çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma sınırlamalarını gözden geçirin. `pnpm exec xec update local-sync --review <digest>` geçişi gerçekleştirir ve listelenen uygulamaları yeniden başlatabilir. Kesintiye uğramış bir yanıtın ardından `pnpm exec xec update local-sync --status` komutunu inceleyin; belirsiz bir işlemi tekrarlamayın. Aday zaten gözden geçirilmiş durumu sunuyorsa `pnpm exec xec update local-sync --review <digest> --reconcile` komutunu kullanın. Geri yükleme için `pnpm exec xec update local-sync --review <digest> --rollback` kullanılır. Önbellek dizini mevcut kullanıcıya özel olmalıdır. Xec, aynı commit ve yerel Node üreticisi için doğrulanmış bir çalışma zamanını yeniden kullanır; değişmiş bir çalışma kopyası yeni bir hazırlık gerektirir. Geliştirme çalışma kopyasında ayrıca o kesin commit, platform, mimari ve Node sürümü için tamamlanmış yerel sürüm derlemesini keşfeder. Baytlar, başka bir derleme, arşiv kopyası veya CI isteği olmadan kullanılmadan önce yerel olarak doğrulanır. Seçilen geçersiz bir yapıt, sessizce farklı bir derlemeye geri dönmek yerine doğrulamada başarısız olur. Hazırlık aşaması çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13'ten itibaren:** ana makine hazırlığı, doğrulanmış hedefinin sürece özgü yerel dosya sistemi kanıtını saklar. Yeniden kullanım, aynı içeriği yeniden okumadan her girdinin kimliğini, izinlerini, sahipliğini ve değişiklik zamanını denetler. Değişen bir dosya, bağlantı veya bildirim bu kanıtı geçersiz kılar; eski baytları geri yüklemek kanıtı yeniden canlandıramaz. Yeni bir süreç veya ayrı bir kopya bağımsız olarak doğrulama yapar. Serileştirilmiş bir yol ve SHA-256 hiçbir zaman doğrulamanın atlanmasına izin vermez.

Paketleme, en fazla dört bağımsız paketi birlikte kopyalar. Kurulum, en fazla 16 normal dosyayı birlikte diske yazar ve ardından alt öğelerinden sonra dizinleri işler. Her aşama bir hata döndürmeden önce kabul ettiği G/Ç işlemlerini bekler ve kurulum yalnızca doğrulama ve kalıcılık başarılı olduktan sonra yayımlanır. Bu sınırlar, yedekleme, canlı durum veya geri alma kabulünü değiştirmeden seri işi azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlü çalışma zamanı kurulur kurulmaz kurulum alındısını döndürür. `local-sync` ise gözden geçirme için hazırlanan planı döndürür. Ayrı bir süreç geçici derleme dizinini geri kazanır. Temizliği incelerken aynı `OMNITRON_DEV_CACHE` değerini koruyun.

Her kayıtlı çalışma alanını, son kaldırma girişimini ve varsa hataları görmek için `pnpm exec xec update local-cleanup --status` komutunu çalıştırın. Bir kesintiden sonra devam etmek için `pnpm exec xec update local-cleanup` çalıştırın. Çalışan (worker), kaldırma öncesinde dizinin kimliğini ve derleme kilidini denetler. Kurulu çalışma zamanı ve güncelleme alındısı temizlik boyunca erişilebilir kalır.

Hazırlık aşaması, çalışmakta olan işler açısından salt okunurdur. Planı, güncellemeyi uygulamanın iptal edebileceği yerel sahiplikteki kesin yedekleme girişimlerini adlandırır. Geri yüklemeler, bilinmeyen sonuçlar ve yerel sahipliği doğrulanmamış işlemler kabulü engellemeye devam eder; bunlar hiçbir zaman başarılı iptal olarak değerlendirilmez.

Hazırlanan uygulamanın sağlığı, son doğrulamaya kadar kabul tabanı olarak kalır. `apply` sırasında daha kötü bir sağlık durumu, kabul veya süreç değişikliklerinden önce reddedilir; gözden geçirilmiş plan daha zayıf bir temel çizgiyle değiştirilmez. Tek başına iyileşme özeti (digest) korur. Uygulama nesli, yapılandırma, roller ve altyapı dahil diğer değişiklikler yine mevcut denetimleri gerektirir. Bu durum, bir worker rotasyonunu daha önceki bir planla uyumlu hale getirmez. Bkz. [uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü tam bütünlük özetini korur. Yeniden başlatma niyetinin karşılaştırılması yalnızca proje `loadedAt` zaman damgalarını hariç tutar; dolayısıyla özdeş tanımların yeniden yüklenmesi bir planı geçersiz kılmaz. Yapılandırma, başlatma sırası, ortam, sürüm seçimleri ve sahip/envanter kimlikleri bağlı kalmaya devam eder.

Son kabul; rolleri, uygulamaları, sağlığı, kaynak izlemelerini, tutulan başlatma tanımlarını, Console'u ve yerel konteynerleri tek bir 15 dakikalık zaman sınırı altında gözlemler. Açıkça bekleyen bir başlatma veya hazırlık gözlemi bu bütçe içinde sonuçlanabilir. Değişen niyet veya yabancı sahiplik hemen reddedilir. Kaybedilen bir okuma veya süresi dolan bir gözlem, sağlıklı olabilecek bir adayı otomatik olarak emekliye ayırmadan `recovery-required` kaydeder. Alındıyı inceleyin ve eksiksiz hizmet durumunu uzlaştırın veya kurtarma isteyin; her iki işlem de belirsiz bir başlatmayı tekrarlamaz.

`af43c7e3` ile derlenen bir CLI, süresi dolan bütçeyi `details.timeoutMs` içinde bildirir. Bir alt sistem bekleyen bir gözlem sağladığında `details.lastObservation` aşamasını, nedenini ve bildirilen tüm PID'leri tanımlar. Güncellemeyi çevrimdışı incelediğinizde aynı neden `receipt.error` içinde görünür. Bir `console` gözlemi bekleyen bir Console yayımını tanımlayabilir. Bir `applications` gözlemi yeni bir süreç nesli bekleyen uygulamayı adlandırabilir.

Gözden geçirilmiş özetin uygulanması önce `draining` kaydeder. `d52ccdde` içeren derlemelerde, `consolePublication` içeren bir plan, mevcut Console ve uygulamalar hizmet verirken yeni nginx konteynerini tahsis eder. Yerel kimliği, portu, yapılandırması ve bağlı derlemesi planla eşleşmelidir. Alındı, tahsisin ne zaman başladığını ve bittiğini `consoleAllocation.target` içinde kaydeder. Eski Console adresini serbest bıraktığında denetleyici aynı konteyneri başlatır ve HTTP üzerinden derleme damgasını okur. Kaybolan bir Docker yanıtı kaydedilen kimliğe göre uzlaştırılır.

`d52ccdde` çalıştıran bir macOS örneğinde, orijinal nginx konteyneri hala Console adına ve portuna sahipken launchd servisi durdurmayı tamamlayabilir. Bu durumda güncelleme `The canonical Console belongs to another allocation` hatasını bildirir ve uygulama başlatmayı bekletir. Aynı hata bu derlemede kurtarmayı da engelleyebilir. Operatör destekli kurtarma planlamadan önce `plan.consolePublication.containerId` içindeki orijinal kimliği, tahsis alındısını ve HTTP üzerinden sunulan derlemeyi inceleyin. Hizmet veren kimlik doğrulanana kadar mevcut konteyneri ve yapılandırmasını koruyun.

`d1068168` ile derlenen koordinatör, denetimli kapatma sonrasında genel adı hangi konteynerin tuttuğunu doğrular. Seçilen denetleyiciyi başlatmadan önce gözden geçirilmiş önceki öğeyi tam Docker kimliğiyle serbest bırakır. Docker yanıtı kaybederse kurtarma işlemi aynı emeklilik alındısını kullanarak o kimliği gözlemler. Genel addaki farklı bir konteyner işlemi engeller. Hazır bir tahsisin yeniden denetlenmesi, ilk hazır olduğu zamanı korur.

Kabul sırasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen tamamlanmamış girişimleri iptal edebilir. Zaten tamamlanmış bir girişim yeniden oynatılmadan gözlemlenir. Denetleyici ardından herhangi bir süreci durdurmadan önce yeni bir kurtarma sertifikası ve değişmemiş yeniden başlatma niyeti gerektirir. Yeni bir yedekleme girişimi veya değişmiş etkin revizyon yeni bir gözden geçirme gerektirir. Hizmet veren denetleyici bu kabul sözleşmesi için `runtimeRestartAdmissionProtocol: 1` ilan eder.

Duraklatma, arka uç değişiminden sağ çıkar: yeni denetleyici, zamanlamaları geri yüklemeden ve yedekleme etkilerini kabul etmeden önce aynı yerel güncelleme alındısını okur. CLI yanıtı kaybolmuş olsa bile `accepted`, `rolled-back` veya `aborted` kalıcı olarak kaydedildikten sonra kayıtlı zamanlamalar devam eder. Tutulduğu süre boyunca tek bir kapsamlı gözlemci bir saniye sonra alındıyı yeniden denetler. Bilinmeyen yedekleme taleplerini asla temizlemez veya operatörün zamanlamalarını yeniden yazmaz. `omnitron backup schedules` duraklatmayı bildirir; JSON `admission` alanı güncelleme özetini/aşamasını veya kanıt eksik ya da geçersizse bir `unconfirmed` nedenini içerir.

Kabul kapatma öncesinde başarısız olursa güncelleme kendi duraklatmasını serbest bırakır ve `aborted` kaydeder; uygulamalar geri alma yeniden başlatması olmadan devam eder. Kaybolan bir serbest bırakma onayı alındıda `draining` bırakır. Bu aşamanın kurtarılması, uygulamaları durdurmadan veya geri yüklemeden yalnızca aynı planın kabulünü serbest bırakır. `omnitron backend status`, tüm etkinlikleri ve kurtarma engelleyicilerini bildirmeye devam eder.

Her yığın zaten kesin kayıtlı altyapı koruma incelemesine sahip olmadıkça geri alma arka ucu da gözden geçirilmiş yığın başlatmayı desteklemelidir. Yeni bir aday kurmak bu yeteneği önceki çalışma zamanına eklemez. Daha eski bir kurulum için önce `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` ile yalnızca arka uç geçişini denetleyin. Bu geçiş gözden geçirilip etkinleştirildikten sonra `local-sync` işlemini yeniden hazırlayın. Yalnızca arka uç adımı sahibi ve uygulamaları korur; sonraki yerel plan bunların yeniden başlatılmasını kapsar ve sahip geri alması için yükseltilmiş arka ucu saklar. Kapsamı ve kurtarma sözleşmesi için bkz. [arka uç devri](./backend-handoff.md).

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` modülünden `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` veya `runtimeDigestRecord` öğelerini içe aktarır. `inspectRuntimeArtifact`, doğrulanmış bir dosya sistemi anlık görüntüsü (`RuntimeArtifact`) için bir `assertUnchanged()` denetimi döndürür. Değişen bir anlık görüntü kanıtı geçersiz kılar; bu, çalıştırma veya etkinleştirme için kalıcı bir yetkilendirme değildir.

## Bir dağıtımı izleyin {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef yığını seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı doğrular. Pencereyi kapatmadan önce başlatma durumunu ve her bir neslin (generation) sağlığını kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>`, seçilen düzenleyici (issuer) ile sabitlenmiş proje ve framework commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını gözden geçirin. |
| İnceleme | `omnitron pipeline show <id>`, ortam değerleri dahil kayıtlı bir tanımı okur. Çıktıyı gizli tutun. Bir çalıştırma için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>`, kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Geçiş provası | `omnitron stack prepare-rehearsal <project> <stack> <release>`, fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>`, incelenen uygulama kayıt defterini bu özel kopya üzerinde çalıştırır. |
| Yazma işlemlerinden sonra geri dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>`, geri dönüş sürümüne, yoklama (probe) commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdi ile `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabul kontrolü | `omnitron stack check-release <project> <stack> <release>`, hedefin bu sürümü kabul edip etmediğini raporlar. Herhangi bir şeyi durdurmadan önce engelleyicilerini inceleyin. |

### Kaybolan bir yanıtı kurtarma {#recover-a-lost-reply}

Öncelikle özgün çalıştırmayı `omnitron pipeline reconcile <runId>` ile inceleyin. Mutabakat (reconciliation) makbuzları okur. Eksik bir yanıt tek başına alıcının halihazırda işlem yapıp yapmadığını söyleyemez.

- Seçili bir sürüm için `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri onaylayın**. Özgün `--release`, `--manifest` özeti (digest) ve `--node-id` değerlerini sağlayın. Bu işlem, başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam bir durdurma için `omnitron stack confirm-stop <project> <stack>` ile **özgün işlemi onaylayın**. `--operation`, `--source-node` ve `--source-host` parametrelerini incelenen durdurma işlemiyle eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>`, bir ön koşul başarısız olduktan sonra atlanan uygulamaları önizler. `--review` sağlamadan önce önerilen listeyi doğrulayın.

### Kesintiye uğramış bir kurulumu inceleme {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için, yetkin bir inceleyici ile `omnitron fleet rollout inspect-stage-fence <node>` kullanın. Karşılık gelen Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı olan `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana makine ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation`, durmuş bir yükleyiciyi ve kirasını (lease) inceler. Kayıtlı örnek (instance) üzerinde yalnızca incelenen kirayı sonlandırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Makbuzunu çalıştırmayla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'ı arka planda başlatır. Geçerli çalışma dizininde veya herhangi bir üst dizinde `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek                       | Etki                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | `omnitron.config.ts` için açık dosya yolu             |
| `-p, --project <name>`       | Başlangıç proje adı (varsayılan: CWD'den otomatik algılanır) |
| `-f, --foreground`           | Daemon'ı terminale veya denetleyiciye bağlı olarak çalıştırır |
| `--no-infra`                 | Docker altyapı sağlamasını atlar                      |
| `--no-watch`                 | Daemon genelinde dosya izlemeyi devre dışı bırakır    |
| `--master`                   | İlk çalıştırma: kümede master olarak yapılandırır     |
| `--slave [host:port]`        | İlk çalıştırma: slave olarak yapılandırır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp`   | Otomatik konsol arayüzü başlatmayı açar / kapatır     |

Ön planda başlatma, kontrolü CLI çıkış işleyicisine değil daemon yaşam döngüsüne devreder. Süreç, başlatma sonrasında RPC sunmaya devam eder; kapatılmasını Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` çağrısı bu durumu raporlar ve ikinci bir denetleyici başlatmadan döner.

### `omnitron down` {#omnitron-down}

Daemon'ı durdurur — bu tekil kuruluma ait yönetilen tüm projeleri, yığınları ve altyapı konteynerlerini düzgün bir şekilde durdurur. Global `--json` seçeneğini destekler ve kapatma başarısız olursa ya da daemon'a ulaşılamazsa sıfırdan farklı bir çıkış koduyla sonlanır.

### `omnitron release preflight` {#omnitron-release-preflight}

Derleme aracı kullanılabilirliğini, yapılandırılmış derleyici kapasitesini, etkin ve kuyruktaki işleri ve paylaşımlı depo yayını desteğini inceler. CI veya pipeline kapıları için `--json` seçeneğini destekler.

### `omnitron release builds [project]` {#omnitron-release-builds}

Denetleyici derleme işlerini listeler; isteğe bağlı olarak kayıtlı tek bir `[project]` ile sınırlandırılabilir. Ajan veya CI istemcileri için `--json` seçeneğini destekler.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Kimliğe göre tek bir derleme işini; kapıları, ilerlemesi ve son hatası dahil olmak üzere okur. İş sonuçlanana kadar aşama geçişlerini izlemek için `--follow` parametresini geçin; `--json` seçeneğini destekler.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Diğer projelerin tuttuğu yuvaları bozmadan, kuyruktaki veya çalışmakta olan tek bir derleme işini kimliğe göre iptal eder. `--json` seçeneğini destekler.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanarak yerel veya uzak bir yığın için dağıtım kabul kararını okur. `--json` seçeneğini destekler ve ret durumunda sıfırdan farklı bir çıkış koduyla sonlanır.

| Seçenek | Etki |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: aynı sahip (owner) ve korunan konteynerler üzerinde bir uygulama yeniden başlatmasını inceler |
| `--prepared <digest>` | Tam olarak hazırlanmış bir değiştirme kaynağını yeniden kontrol eder |
| `--recovery-release <id>` | Geçirilen şema üzerinde yazma işlemleri için yetkilendirilmiş bir geri dönüş sürümünü inceler |
| `--recovery-run <uuid>` | Kurtarma sürümü için yerel yetkilendirme çalıştırma kimliği |
| `--recovery-probe <commit>` | Yetkilendirilmiş uygulama kurtarma yoklamasının tam Git commit'i |
| `--first-write` | Eklemeli bir geçiş (additive migration) için denetlenen uygulamaları ve ilk yazma kabulünü inceler |
| `--verify-run <uuid>` | İlk yazma incelemesi sırasında yerel bir kapalı fiziksel kopyayı yeniden okur |

### `omnitron ping` {#omnitron-ping}

Daemon'ın soketi üzerinden yanıt verip vermediğini yoklar. `0` çıkış kodu erişilebilir olduğunu; sıfırdan farklı bir kod ise daemon'ın kapalı veya erişilemez olduğunu belirtir. `--json` seçeneğini destekler.

### `omnitron kill` {#omnitron-kill}

`omnitron down` yanıt vermediğinde yerel daemon sürecini zorla sonlandırır. Uygulamaların düzgün bir şekilde boşaltılmasını (draining) gerçekleştirmez; sonrasında çalışan süreçleri ve sahip makbuzlarını inceleyin.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platformun süreçlerini işletim sistemine kaydeder. Yerleşik (resident) modda, bağımsız koruyucu (guardian) arka ucu denetlerken sahip (owner) uygulamaları çalışır durumda tutar. Bağlı (coupled) modda, daemon uygulama süreçlerinin de sahibidir; bu nedenle arızalanması uygulamaları kesintiye uğratabilir. İşletim sistemi denetimi ve uygulama denetimi ayrı sorumluluklara sahiptir.

| Komut | Etki |
| ------- | ------ |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik modda durdurulmuş bir arka uç ve sahip gerekir |
| `omnitron service install --prepare` | Süreçleri durdurmadan bağımsız sahip/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Kurulu bir sahip sürümünü seçilen koruyucu/arka uçtan ayrı olarak hazırlar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Özel Linux servis hesabı, denetlenmiş denetim kaydını yayımlar ve öncekini saklar. |
| `omnitron service system-pair <action>` | Ana makine yöneticisi özel systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma tam incelemeyi gerektirir. |
| `omnitron service uninstall` | Denetlenen daemon'ı durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetim yapıp yapmadığını ve ne raporladığını gösterir |

Hazırlık aşaması her iki rolü de varsayılan olarak seçilen mühürlü çalışma zamanına ayarlar. `--owner-runtime`, tam SHA-256 değeriyle halihazırda kurulu ve doğrulanmış başka bir sahibi seçer. Yerel yürütülebilir dosyası ve beyan edilen yetenekleri, seçilen arka ucu karşılamalıdır. İncelenen kapatma işleminden sonra aynı sahip özeti (hash), seçilen arka uç özeti ve servis kapsamı ile kurulum yapın. Farklı kurulu rolleri incelemek için durdurulmuş durumdayken `service install --prepare` komutunu tekrarlayın. Kaydedilen plan hâlâ aynı örneğe, çalıştırma dizinine, kapsama ve yerel servislere ait olmalıdır; geçerli kabukta bulunmayan gizli bilgiler dahil olmak üzere doğrulanmış özel ortamı aynen korunur. Geçersiz kayıtlı kayıtlar hazırlamayı reddeder. Kurulum, çalışma zamanı işlem kilidi altında katı rol eşleştirmesini korur ve durdurulmuş süreçler ile dingin (quiescent) yerel servisler gerektirir; yalnızca eksik bir PID yeterli değildir. Servisleri durdurmaz, bir geri dönüş seçmez veya eski bir sahibin yeteneklerini otomatik olarak yükseltmez. Yalnızca arka uç güncellemeleri `backend upgrade` kullanır ve mevcut sahibi korur.

| Platform | Kapsam (`--scope user\|system`) | Yazılanlar |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (master için varsayılan) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |
| Linux | `system` (slave için varsayılan) | `/etc/systemd/system/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |

**Yeniden başlatmalar yalnızca çökme (crash-only) durumlarında gerçekleşir**, bu nedenle `up` ve `down` aynı anlamlarını korur. Düzgün bir `omnitron down` 0 koduyla çıkar ve kapalı kalır; bir çökme veya `SIGKILL` olağandışı bir çıkışla sonlanır ve süreç yeniden başlatılır (launchd üzerinde `KeepAlive={SuccessfulExit:false}`, systemd üzerinde `Restart=on-failure`). Servisi kurmak `down` komutunu elinizden almaz.

Bağlı modda, denetleyici `omnitron up` komutunun çatalladığı aynı `daemon-entry.js` dosyasını çalıştırır — iki başlatıcılı tek bir daemon kod yolu — ve bu giriş noktası tek örnekli bir PID koruması tutar; böylece ikisi hiçbir zaman aynı anda bağlanamaz.

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9 sürümünden itibaren, bir kaynak uygulamayı başlatmak veya yeniden
başlatmak, başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Onarılan bir
paket kurulumu, uygulama kaynak dosyaları değişmemiş olsa bile yeniden çözümlenir.
CLI ve RPC yalnızca çevrimiçi olduğu doğrulanan uygulamalar için başarı bildirir;
yeniden denemeden önce başarısız olmuş veya devam eden bir başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanı pnpm kancasını ve dağıtım kilit dosyasını hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve onu izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir; `--reuse-only <digest>` yeniden derlemeden doğrulanmış bir derlemeyi yeniden kullanır |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, durdurulmuş bir yerel çalışma ağacını gözden geçirilmiş altyapı üzerinde başlatır ve izlemeye devam eder. Tek seferlik çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir yığın için SDK çıktılarını ve mevcut sahip nesillerini kaydedilmiş yenileme makbuzlarıyla karşılaştırır. Genel `--json` seçeneğini destekler. |
| `omnitron sdk prepare [checkout] --check` | Bir sonraki geliştirme seçiminin bir kurtarma anlık görüntüsüne ihtiyaç duyup duymadığını belirler. Tüketiciler hizmet verirken bu görüntüyü korumak için `--check` bayrağını kullanmayın. |
| `omnitron sdk reconcile --stack <name> --check` | Kaydedilmiş bir SDK başlatmasını sahiple karşılaştırarak inceler. Onaylanmış bir başlatmayı doğrulamak için `--check` bayrağını kullanmayın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuş durumdayken mevcut dosyaları gözden geçirir. `--review <digest>` gözden geçirilmiş durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Açık geri alma yapılarıyla birlikte gözden geçirilmiş bir dondurulmuş registry SDK geçişini geri yükler veya hazırlar |
| `omnitron sdk vendored` | İşlenmiş (committed) SDK arşivlerini geri yükler ve kilit dosyası bütünlüğünü, kurulu dosyaları ve geçişli paketleri doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan korunan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` seçeneğini kabul eder. Geliştirici seçimi makineye özeldir.
İzleyici, `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka planda
bir izleyici oluşturmaz. Bu komutu çalışır durumda tutun veya çıkıştan sonra devam ettirin.

`recover`, doğrulanmış dosya sahipliğine sahip korunan bir geçiş ve durdurulmuş
kaynak uygulamalar gerektirir. `--stack` ile belirtilen yerel yığını da kontrol eder.
Kesintiye uğramış bir derleme veya kurulum öncesinde sahipliği kaydedilmemiş
ilgisiz düzenlemelerin veya çıktıların üzerine yazmayı reddeder. Kurtarma işlemi
baytları ve bağlamaları geri yükler; uygulamaları yeniden başlatmaz veya çalışmaya
hazır olduklarını onaylamaz. Çalışmaya devam etmeden önce `sdk status` çıktısını
ve gözden geçirilmiş yığın durumunu inceleyin.

Omnitron 0.4.9 sürümünden itibaren `sdk status`, mevcut Turbo derleme girdilerini,
yerel Node üreticisini ve çıktı özetlerini (digest) de doğrular. Yalnızca kaydedilen
derleme denetim noktasıyla eşleştiklerinde güncel bir derleme olduğunu bildirir.
Değişen kaynaklar veya bağımlılıklar, tamamlanmamış bir derleme ya da daha eski
bir denetim noktası yeniden derleme için `sdk dev` gerektirir; inceleme hiçbir zaman
kurulum, derleme veya uygulama yeniden başlatma işlemi yapmaz.

SDK izleme işlemi dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9 sürümünden itibaren izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini izler; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreteçler ve paylaşılan yapılandırma dahil olmak üzere derleme girdilerini Turbo'da bildirin. Desteklenmeyen veya sınırlandırılmamış izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler daha sonra işlenir. Üretilen çıktılar ve kurulan bağımlılıklar yeniden derleme döngüsünü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

Bir *proje*, birden fazla adlandırılmış yığına sahip tek bir depodur. Depoyu
bir kez kaydedin; alt dizin yapılandırmaları bu sahibe yığın katkısı sağlar.
Birleştirme ve güvenli konsolidasyon için bkz. [projeler ve yığınlar](./projects.md).

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu bir kez kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Tüm kaynak yığınları içe aktarır; isteğe bağlı `--registration` eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | İçe aktarılan bir kaynağı uygulamaları yeniden başlatmadan bağımsız bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıkları ve kapsama uyarılarını gösterir; genel `--json` seçeneğini destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Yığın yönetimi {#stack-management}

Bir *yığın* (stack), bir proje içindeki adlandırılmış bir ortamdır (tipik değerler: `dev`, `staging`, `prod`). Yığınlar, dağıtımları ve altyapıyı projenin uygulamalarının bir alt kümesiyle sınırlar.

| Komut | Etki |
| ------- | ------ |
| `omnitron stack list [-p project]` (takma ad `stacks list`) | Tüm projelerdeki tüm yığınlar (`-p, --project` ile filtreleyin) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir yığın oluşturun (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir yığını kaldırın |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığın içindeki uygulama bazlı durum (ve isteğe bağlı uzak dağıtım onayı beklemesi) |
| `omnitron stack progress <project> [stack]` | İşlem kimliği ve varsa sürüm kimliği dahil olmak üzere yığın, düğüm ve uygulama başına en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesinde salt okunur ön koşul kontrolleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | [Korunan konteyner gözlemleri](#revalidate-local) için yönetici önizlemesi veya onayı. Uygulamaları bulunduğu gibi durdurulmuş veya çalışır durumda bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Korunan konteynerlere sahip çalışan bir yerel çalışma ağacı yığınında [yerel ağ geçidi Lua yeniden yüklemesi](#reload-local-gateway) için yönetici önizlemesi veya onayı (`--revalidate` bir Docker yeniden başlatmasından sonra kontrol eder). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Soğuk başlatmadan sonra uygulamaları çalıştırmadan yerel ağ geçidindeki değişiklikleri inceleyin.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Yapılandırılmış depodan eksik bir sürümü getirin, hedef kabulünü kontrol edin ve arşivleri yerel veya uzak bir yığında hazırlayın |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığını başlatın. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel yığını kayıtlı kaynağından başlatın ve sürüm seçimini temizleyin. Yalnızca sürüm yığınları bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme durdurmasındaki düğümlerde tutulan sürümü devam ettirin. Kısmi ve onaylanmamış sonuçlar sıfır olmayan çıkış koduyla sonlanır. `--json` çıktısında her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ile her hedefi inceleyin. Varsayılan davranış, birimleri (volumes) koruyarak uygulamaları ve konteynerleri durdurur. Konteynerleri ve sahipliği koruyarak yalnızca uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özet değerini kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını gösterin (konteynerler, bağlantı noktaları) |

Yalnızca uygulamalara yönelik bir bakım durdurması, otomatik uygulama devam ettirmeyi de devre dışı bırakır ve seçili sürümü korur. Arka uç veya sahip yeniden başlatması uygulamayı tekrar başlatmaz; açıkça `stack start` kullanın. Her iki durdurma modu da aynı izinleri, incelemeyi, yürütme sınırını ve düğüm bazlı alındıları paylaşır. Korumayı onaylayamayan eski bir uzak düğüm, yıkıcı bir geri dönüş almak yerine hazırlığı engeller. Bkz. [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatmasından sonra {#revalidate-local}

Aynı konteynerler yeniden sağlıklı hale geldiyse ancak gözlemlenen nesilleri değiştiyse, bir yönetici çalışan arka uç üzerindeki kanıtları inceleyebilir. Bu işlem; altyapısının sahibi olan kayıtlı bir yerel yığın, korunmuş bir tahsis ve mevcut bir koruma başlatma onayı gerektirir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, yığını, konteyner kimliklerini ve değişiklikleri karşılaştırın. Onaylamaya karar vermeden önce `data.launch` alanını inceleyin.

| Ne değişti? | `data.launch` | Onaylamanın etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kaydedilen başlatma onayı geçerliliğini korur. |
| Yalnızca yerel gözlem farklı | `renew` | Omnitron, bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme sistemi yeni gözlemi alır. Kaydedilen başlatma değişmeden kalır. |

Başlatma kendi incelemesini gerektiriyorsa, bunu `omnitron stack start sample dev --infrastructure preserve --dry-run` ile inceleyin.

Onaylamak için tam `data.digest` değerini `omnitron stack revalidate sample dev --review <digest>` komutuna iletin. Bu işlem konteynerleri yeniden inceler. Değiştirilmiş bir konteyner veya değişmiş sahip, yapılandırma ya da ingress bağlaması onayı engeller. Her iki adım da uygulamaları başlatmaz, konteyner sağlamaz, sürüm seçmez veya migrasyon çalıştırmaz.

### Yerel bir ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi konteynerine sahip, çalışan ve bağımsız olarak sahiplenilmiş bir yerel çalışma ağacı yığınında yönetici; iki farklı 40 karakterlik Git commit'i arasında değişen mevcut tek bir `lua/*.lua` dosyasını (`0644` modu) uygulamaları durdurmadan veya konteyneri değiştirmeden inceleyebilir ve yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme her iki commit'i de yerel Git nesnelerinden okur; HEAD, Git indeksi ve canlı bağlanmış dosyaların `--to` ile eşleştiğini doğrular, dört salt okunur ağ geçidi bağlamasını (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`) kontrol eder ve 64 karakterlik bir SHA-256 `digest` ile birlikte `operation: "reload"` (veya daha önce onaylanmış bir yeniden yükleme yalnızca izleyici mutabakatını bekliyorsa `"adopt"`) döndürür. `--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme, OpenResty yapılandırmasını test eder, `~/.omnitron/gateway-reloads/<container-id>/checkout.json` altında özel bir niyet alındısı kaydeder, bir `HUP` sinyali gönderir, aynı ana süreç altında yedek çalışanların hazır olmasını bekler ve kaydedilen başlatma onayını yalnızca `launch` değeri `renew` olduğunda yeniler. Onay sırasında RPC onayı kaybolursa, CLI `outcome: "unknown"` ile sıfır olmayan çıkış kodu verir ve otomatik olarak yeniden denemez; başka bir işlem yapmadan önce yığını ve önizlemeyi yeniden inceleyin.

Devre dışı yerel yığın için `--retained-stop <uuid>` seçeneğine `--keep-infrastructure` ile tamamlanmış ve hâlâ geçerli olan durdurma işleminin UUID değerini girin. `--revalidate` kullanmayın. Korunan tüm konteynerlerin kimliklerini, başlatma zamanlarını ve Lua özetlerini doğrulayın. Aynı commit’ler ve durdurma UUID’siyle `--review <digest>` ekleyerek onaylayın. Uygulamalar durdurulmuş halde kalır. Ağ geçidi makbuzu SDK veya veritabanı geçişi için yetki vermez.

### Korunan altyapı ile yeniden başlatma {#restart-with-preserved-infrastructure}

Korunan bir sürüm için yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenen durdurmadan sonra, döndürülen özet değerini tam olarak o başlatma için kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması, sürüm kabulünü ve yerel altyapı kanıtlarını yeniden kontrol eder. Kaynak sağlama, kurulum, migrasyonlar, statik yüklemeler ve ortam sağlamayı atlar; bir uyuşmazlık başlatmayı reddeder. Çalışma zamanı veya kurulu yol değişikliği önceki özet değerini geçersiz kılarak yeni bir inceleme gerektirebilir.

`stack stop --keep-infrastructure` kalıcı olarak koruma ilkesini seçer. Düz bir başlatma veya otomatik başlatma bunu sessizce mutabakat ile değiştiremez. Açıkça belirtilen `--infrastructure reconcile`, ayrı olarak incelenen bir kaynak sağlama, kurulum ve migrasyon işlemidir. Sorumluluk sınırı için bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console'da **Stacks → Diagnose** altında görünür. JSON çıktısı `checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açıkça ertelenmiş (`deferred`) kapsamı içerir. `0` çıkış kodu ön koşul kontrollerinin geçtiği (muhtemelen planlanan oluşturma/indirmelerle birlikte) anlamına gelir; `1` engelleyicilerin bulunduğunu, `2` ise kanıtların eksik olduğunu veya isteğin başarısız olduğunu gösterir. Başarılı bir ön koşul kontrolü veritabanı migrasyonlarını veya uygulama başlatmayı doğrulamaz. Herhangi bir kaynak sağlama veya migrasyon gerçekleştirilmez.

Yerel Docker kontrolleri; bildirilen konteyner sahipliğini, spesifikasyon değişikliklerini, sağlığı, imaj ve adlandırılmış birim kullanılabilirliğini, bind mount'ları ve ana makine bağlantı noktası çakışmalarını içerir. Uzak hedef ana makine kontrolleri açıkça eksik kalır; `infra inspect` ve `node check` tamamlayıcı kanıtlar sağlar. Proje yapılandırması daemon'ın yüklü yapılandırmasıdır; proje yapılandırma dosyalarını düzenledikten sonra onu yeniden yükleyin.

### Durdurulmuş bir yığını incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Ne belirler |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Nitelikli derleme makinesinde taşınabilir dağıtım bildirimlerini yakalar. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana makine yapılandırmasını ve birim özetlerini okur. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu bir özel yapılandırmayı onaylar ve Linux alıcısında kısa ömürlü pasif bir kuruluma yetki verir. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini kullanarak incelenen ana makine yapılandırmalarını kurar. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış parmak izlerini kullanarak verilen Monero mainnet alt adreslerini bir cüzdana karşı kontrol eder. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Durdurulmuş bir yığının sürümünü ve alıcısını inceler. Döndürülen özet değerini `--review` seçeneğine iletmek bu yerleşimi kaydeder (başlatmaları `stack confirm-start --journal-run <ids...>` ile onaylayın). |

Yerleşim kararı hedefi belirler. Başlatmadan sonra çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch` tek bir uygulama için kaynak gözlemini kontrol eder. Kaydını incelemek için `omnitron watch status <app>`, süreç çalışırken askıya almak için `omnitron watch suspend <app>` ve gelecekteki değişiklikler için bu kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` komutunu kullanın.

Bu komutlar bir `[app]` argümanı kabul eder. Uygulama belirtilmezse yönetilen **tüm** uygulamalar üzerinde çalışırlar.

`start`, `stop` ve `restart` yalnızca metin çıktısı verir ve bir eylem başlatmadan önce `--json` ile `OMNITRON_OUTPUT=json` seçeneklerini reddeder. Ortaya çıkan uygulama durumunun yapılandırılmış bir gözlemi için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Adlandırılmış bir uygulamayı çalışan daemon üzerinden başlatın. Filo genelinde bir başlatma, durdurulmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçili uygulamaları durdurun. Zorunlu durdurma istemek için `--force` iletin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Adlandırılmış bir denetimli uygulamayı her seferinde bir alt süreç olacak şekilde yeniden yükleyin. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam bir yeniden başlatma çağırır. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam bir uygulama adı kullanın. Mevcut bir uygulama, bir proje yeniden yüklemesinden sonra da dahil olmak üzere kayıtlı başlatma tanımını kullanır. İki yığın tarafından paylaşılan kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tutamaç eksik olduğunda, start ve restart eşleşen proje ve yığından bir bildirim kabul eder. Adlandırılmış bir start komutu daemon'a ulaşamazsa hatayla sonlanır. Daemon'ı `omnitron up` ile başlatmak, yapılandırılmış yığınlarını da başlatabilir. Yönetilen her uygulamayı hedeflemek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. Kullanılamayan daemon mesajından veya kopan bir bağlantıdan sonra körü körüne yeniden denemek yerine, gözlemlenen uygulama durumunu her zaman `omnitron list --json` ile doğrulayın. Açıkça daemon'ı kapatmak için `omnitron down` kullanın.

Adlandırılmış bir `stop` mevcut süreç grubunu kontrol eder; etkinleştirilmiş bir yığında kalıcı bir uygulama hariç tutması **kaydetmez**. Daha sonraki bir yığın başlatması veya önyükleme kurtarması bu uygulamayı yeniden başlatabilir. Başarılı bir durdurma alındısını, bir bağlantı noktasının veya iş yükü kimliğinin bir yedek için kullanılabilir kalacağının sözü olarak kullanmayın. `stack stop` **tüm yığın** için kalıcı niyet kaydeder; kardeş uygulamalar etkin kalırken tek bir uygulamayı hariç tutmanın yerini tutmaz. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) daha alt düzey sınırı sağlar, ancak herkese açık uygulama bazlı yaşam döngüsü bu garantiyi henüz sunmaz.

## Bilgi {#information}

| Komut | Etki |
| ------- | ------ |
| `omnitron list` (takma ad `ls`) | Uygulama başına bir satır, ardından her topoloji süreci için bir satır |
| `omnitron status` | Daemon genel bakışı (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenmiş ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç şablonu yazar. Mevcut bir yapılandırmanın üzerine yazmak onay veya açıkça `--force` gerektirir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için framework bildirimlerini ve yapılandırmasını önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` çıkış durumuyla sonlanır. Etkileşimsiz değiştirme için `--force` gerekir. Omnitron 0.4.15 sürümünden itibaren `--automation`, `--database` ve `--service`, yeni bir [proje başlangıç şablonu](./projects.md#choose-a-project) için bağımsız yetenekleri seçer. Mevcut çalışma alanları için [kayıt kılavuzunu](./projects.md#bring-an-existing-project) izleyin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır,
uygulamanın süreç topolojisindeki bir girdiyi gösterir ve sütunlarından
ikisi tek bir sayının ifade edemeyeceği bilgiler taşır.

`instances > 1` bildiren bir havuz girdisi birden fazla süreç
çalıştırır ve satır bunlardan birinin PID değerini yazdırır; bu nedenle
canlı worker sayısını da gösterir: `transform (worker) ×2`. Bu sayı
topolojinin bildirdiğinden saptığında sarı renkte `×1/2` olarak
gösterilir; `doctor` aynı sapmayı bir bulgu olarak raporlar.

`RST`, o satırın yeniden başlatmalarını sayan bir mekanizma olmadığında
`0` yerine `-` gösterir. Supervisor her alt süreç için bir yeniden başlatma
sayacı tutar ve bir havuz supervisor'ın doğrudan alt süreci değildir; bu
nedenle bir havuz satırı için dürüst yanıt, bunun izlenmediğidir. `0`
değeri "hiç yeniden başlatılmadı" ile "sayılmıyor" durumlarının aynı
görünmesine yol açardı.

`UPTIME`, uygulamanın değil, satırda PID'si yazdırılan sürecin çalışma
süresidir. Bir haftadır ayakta olan bir uygulamanın altında bir saat önce
yeniden başlatılan bir alt süreç bir saat olarak görünür.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Bu komut, Console **System** ile aynı sınırlı toplayıcıları kullanır. Adlandırılmış bir düğüm, kimliği doğrulanmış ağ (mesh) üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, eksiksizliği ve tam anlık görüntüyü içerir. Toplayıcı bazlı hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; erişilemeyen, bayat veya kısmi bir okumayı ya da çok ileri ayarlanmış bir ana makine saatini gösterir. JSON yine de başarılı olan tüm ölçümleri içerir.

Bir yığın başlatma işlemi de sonucunu JSON olarak sunar. `outcome: "confirmed"` durumu; çalışan bir yığını, bildirilen her uygulamanın çevrimiçi olmasını ve eksik altyapı ya da düğüm bulunmamasını gerektirir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Kalıcı mod, bağımsız sahip (owner) ve arka uç koruyucu (guardian) servislerini kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip arızası sınırları için [arka uç değişimi](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Logları canlı izler (tail). Daemon'ın kendi logunu okumak için `[app]` argümanını atlayın.

| Seçenek | Etki |
| ------ | ------ |
| `-f, --follow` | Yeni kayıtları akış halinde izler |
| `-n, --lines <N>` | Son N kaydı gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için minimum önem düzeyi. Tam eşleşme için `unknown` veya uygulama tanımlı bir düzey kullanın. |
| `-g, --grep <pattern>` | Mesaj regex'ine göre filtreler |
| `--file` | Log dosyalarından okur (daemon çevrimdışı olduğunda otomatik geri dönüş) |
| `--node <name-or-id>` | Kayıtlı bir uzak düğümden çoğaltılmış kayıtları okur; hiçbir zaman yerel dosyalara geri dönmez |

Üretim ortamı tanılaması için tam uygulama tanıtıcısını (handle) kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik ön ekini
çözümler ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır.
`--node` ve `--file` birbirini dışlar. Yerel makine için `--node` seçeneğini
atlayın. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiç istek
yapılmadığını kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Süreç bazlı canlı durumu, CPU'yu, RSS belleğini ve yeniden başlatma sayılarını
gösteren etkileşimli terminal panosu. Çıkmak için `q` tuşuna basın; `--json`
seçeneğini reddeder.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden elde edilen bileşik daemon ve uygulama sağlık
raporu. Tam daemon özeti için `[app]` argümanını atlayın; `--json` seçeneğini
destekler ve genel durum düşüşte (degraded) veya sağlıksız (unhealthy) olduğunda
sıfırdan farklı bir çıkış koduyla sonlanır.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Anlık CPU, bellek, gecikme, RPC sayaçları ve metrik depolama onayının
(`storage.status`) anlık görüntüsü. `--json` seçeneğini destekler.

| Seçenek | Etki |
| --- | --- |
| `--local-postgres-waits` | Yerel kontrol düzlemi PostgreSQL profilini kullanarak toplu beklemeleri ve tablo sayaçlarını inceler |

### `omnitron telemetry reset` {#telemetry-reset}

Yöneticiler metrikleri ve işlem günlüklerini CLI veya Console üzerinden ayrı ayrı temizleyebilir.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Yöneticiler `--dry-run` (varsayılan) ile seçilen geçmişin boyutunu görebilir. `--scope`, `metrics`, `logs` veya `both` değerini kabul eder. Temizleme, eşitlenmiş kopyalar dahil bu geçmişi denetleyicinin PostgreSQL veritabanındaki tüm uygulamalar için kalıcı olarak siler. Denetim kayıtları, dosyalar ve uzak veritabanları korunur. Daha sonra yeni kayıtlar ve kuyruktaki kayıtlar görünebilir.

İki dakika içinde aynı oturum ve kapsamda `--review <uuid>` ile yalnızca bir kez onaylayın. Yanıt kaybolursa aynı kapsamda `--receipt <uuid>` ile işlem makbuzunu kontrol edin. Temizlemeyi tekrarlamayın.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, beyan edilen hazırlık durumunu (readiness)
ve HTTP/TCP erişilebilirliğini denetler. Canlı bir süreç veya HTTP 200 yanıtı,
başarısız bir uygulama denetimini geçersiz kılamaz. Uygulama adı verilmediğinde
her yerel uygulamayı ve beyan edilen yığın altyapısını kapsar.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` komutunu
kullanın. Herhangi bir denetim düşüşte (degraded) veya sağlıksız (unhealthy)
olduğunda hem insan okunabilir hem de JSON modları 1 çıkış durumuyla sonlanır;
JSON çıktısı tekil denetimleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Kayıt defterinde henüz izlenmeyen Omnitron yönetimli süreçleri ve konteynerleri
ortaya çıkarmak için yerel Docker konteynerlerini ve kayıtlı SSH ana makinelerini
`OmnitronDiscovery.scanAll` üzerinden tarar. Mevcut bir filoyu devralırken
kullanışlıdır.

## Ölçekleme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında beyan edilmiş bir süreç havuzunu yeniden
boyutlandırır. Süreç adı zorunludur; klasik uygulamalar ve tekil (singleton)
süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tamsayı olmalıdır.
Sabit bir havuz, 1'den yapılandırılmış `maxInstances` değerine kadar (maksimum
yapılandırılmadığında beyan edilen boyut) değer kabul eder. Otomatik bir havuz,
beyan edilen başlangıç boyutunu minimum olarak korur ve yapılandırılmış maksimum
değeri ya da belirtilmemişse başlangıç boyutunun dört katını kullanır.

Bu işlem, yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama
yapılandırmasını yeniden yazmaz; yeniden başlatma beyan edilen boyutu geri yükler
ve otomatik ölçekleme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını
raporlar. Ajanlar için `omnitron --json scale <app> <count> --process <name>`
isteği, gözlemi ve `lifetime: "until-restart"` alanını döndürür. Gönderilen bir
istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa, yeniden denemeden önce
ilgili havuzu inceleyin.

Sahip (owner) `processPoolResize@1` yeteneğini duyurmalıdır. Daha eski bir sahip,
uygulamayı değiştirmeden isteği reddeder. Yalnızca arka ucu güncellemek çalışan
bir sahibe bu yeteneği eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulum üzerinde tek bir geçiş yaparak sorunları, onları tanımlayan
kanıtlarla ve çözen komutla birlikte raporlar.

Veritabanını daemon üzerinden değil doğrudan okur; çünkü şeması kaybolmuş
bir daemon bile RPC isteklerine sorunsuz yanıt vermeye devam eder.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar;
dolayısıyla bu tablo çıktının kullandığı listenin aynısıdır:

| Alan | İnceledikleri |
| ---- | ---------------- |
| `daemon` | Yanıt verip vermediği, ne kadar hızlı olduğu, yakın zamanda yeniden başlatılıp başlatılmadığı, metrikleri toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ile alt süreçleri ve bildirdikleri portlar ile yanıt verdikleri portların karşılaştırılması |
| `disk` | Örnek dosya sistemindeki boş alan ve Linux RAID veya NVMe sağlığı. [Bir depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerleri, sağlık durumları, yayımlanan portları ve yığından ayrılmış konteynerler |
| `db` | Erişilebilirlik, daemon'ın gereksinim duyduğu tablolar, bekleyen migrasyonlar ve yalnızca büyük olmak yerine şişmiş (bloated) olan tablolar |
| `build` | Derleme çıktısından daha yeni kaynak dosyalar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski bir daemon |
| `webapp` | Console'un sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşmadığı |
| `logs` | Günün hatalarına tek bir mesajın baskın çıkması; tek bir mesaj öne çıkmazken tekrarların baskın olması; iki kez depolanan satırlar; sınırsız biçimde yeniden denenen bir işlem |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek okumasının gelip gelmediği |
| `project` | Kayıtlı her projenin daemon yerine dosyadan okunan yapılandırması |
| `auth` | Hangi RPC yöntemlerinin kimlik bilgisi olmadan yanıt verdiği ve daemon'a bu ana makine dışından erişilip erişilemediği |
| `doctor` | Kendi başına başarısız olan bir denetim; böylece hiçbir boşluk sessiz kalmaz |

| Seçenek | Etki |
| ------ | ------ |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |

Herhangi bir bulgu `error` önem düzeyine sahip olduğunda çıkış kodu `1`
olur; bu sayede CI kapısı (gate) olarak kullanılabilir.

**"Sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir denetim,
çalıştırılıp hiçbir şey bulamayan bir denetimden ayrı olarak raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı kendisiyle birlikte beş denetimi, yanıt
vermeyen bir daemon ise yedi denetimi devre dışı bırakır. Bu bölüm olmadan
sessiz bir boşluk ile temiz bir sonuç aynı şekilde yazdırılır ve bir
operatörü zıt yönlere yönlendirir.

`--json` çıktısında aynı ayrım iki alanla ifade edilir:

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

`ok` "hiçbir şey bulunamadı"; `complete` ise "her şey incelendi" anlamına
gelir. Yalnızca `ok` alanını okuyan bir kapı (gate), sağlıklı bir kurulumla
incelenmemiş bir kurulumu birbirinden ayırt edemez.

Bulgular kararlı bir `id` taşır — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` vb. Bir `skipped` girdisi, denetimin raporlayacağı
id'yi veya bir denetimin birden fazla bulgu bildirdiği durumlarda
`prefix.*` biçimini adlandırır.

`project.config-unloadable` bulgusunu ihtiyaç duymadan önce bilmekte
yarar vardır: daemon, yükleyemediği bir yapılandırmayla hiç uygulama
olmadan başlamak yerine başlatmayı reddeder; dolayısıyla bu bulgu,
ilgili projenin dizininde başarısız olan bir `omnitron up` komutunun size
söyleyeceği şeyin aynısıdır. Denetim, daemon'a sormak yerine dosyaları
doğrudan okur; çünkü saatler önce yüklediği bir yapılandırmayı tutan bir
daemon, dosyanın o zamandan beri düzenlenip düzenlenmediğini bilemez.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derinlemesine tanılama — sunulan servisler, bellek
dağılımı, bekleyen istekler.

| Seçenek | Etki |
| ------ | ------ |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafiğini oluşturur |
| `--format <mermaid|dot|json>` | Grafik biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafiği tek bir belirteç (token) + kapanışı (closure) ile sınırlar |
| `--direction <ancestors|descendants|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulama üzerinde bir RPC yöntemi çağırır:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON'a benziyorsa JSON olarak, aksi takdirde dize (string) olarak
ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulama için çözümlenmiş ortam değişkenlerini (proje, yığın ve uygulama
bazlı geçersiz kılmalar birleştirildikten sonra) gizli değerler varsayılan olarak
sansürlenmiş şekilde gösterir. `--json` seçeneğini destekler.

| Seçenek | Etki |
| --- | --- |
| `--reveal` | Gizli değerleri açık metin olarak gösterir (yalnızca `admin`; `OmnitronDaemon.revealEnv` çağrısı yapar ve denetim izine bir kayıt düşer) |

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç denetimlerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Bir uzak düğüm kaydeder (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı siler |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias>` | Çalışan rolleri, sahip gözlemlerini ve uygulama süreçlerini inceler |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde toplu işlem yapar.

| Komut | Etki |
| ------- | ------ |
| `omnitron fleet status` | Filo genelindeki durum |
| `omnitron fleet health` | Filo genelindeki sağlık durumu |
| `omnitron fleet metrics` | Filo genelinde birleştirilmiş metrikler |

Kayıtlı bir Linux sistemi için [dağıtım ve geçiş](./cluster.md#linux-system-delivery) bölümünü izleyin.
Uygulama varlıkları için bkz. [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway).

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ------- | ------ |
| `omnitron cluster status` | Onaylanmış yetki, neden, kiralama güncelliği, dönem (epoch) ve alıcı çitlemeli (recipient-fenced) işlemler. `--json` destekler |
| `omnitron cluster step-down` | Yönetici olarak mevcut kiralamayı serbest bırakır |

Küme işlemleri, daemon yapılandırmasında `cluster.enabled: true` ayarının bulunmasını gerektirir.

## Gizli veriler (durağan halde şifrelenmiş) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ------- | ------ |
| `omnitron secret set <key>` | Gizli terminal girişi veya stdin kullanarak bir gizli veri depolar |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girişi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli veriyi okur |
| `omnitron secret list` | Tüm anahtarları listeler (değerler gizlenir) |
| `omnitron secret delete <key>` | Bir gizli veriyi siler |

Daemon, SQLite durum deposunda şifrelenmiş bir zarf saklar; önceki `~/.omnitron/secrets.enc` dosyası yalnızca eski bir geçiş kaynağıdır. Kasaya (vault) yapılan yazma işlemlerinin sahibi çalışan daemon'dur. Reddedilen bir RPC yazma işlemi hiçbir zaman dosyaları doğrudan değiştirme yoluna geri dönmez.

Değeri terminalde yankısız (echo olmadan) girmek için komutta belirtmeden bırakın veya stdin üzerinden güvenli bir kaynaktan besleyin. Giriş 64 KiB ile sınırlıdır; sondaki tek bir LF veya CRLF karakteri kaldırılır. Boş girişler ve çakışan konumsal/`--stdin` kaynakları reddedilir. Konumsal değerler uyumluluğunu korur; ancak kabuk geçmişi ve süreç argümanları bu değerleri açığa çıkarabileceği için bir uyarı verir. `secret get` değeri kasıtlı olarak yazdırır; yalnızca bu çıktının hedeflendiği durumlarda kullanın.

Referansları proje yapılandırmasında tutun; örneğin `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referanslar, değeri hangi uygulamanın alacağını sınırlandırır. Kimlik bilgilerini kaynak dosyalara, önyüz (frontend) paketlerine veya komut argümanlarına koymayın. Durağan halde şifreleme; kasa parolasını, durum yedeklerini ve ana bilgisayar hesabını koruma ihtiyacını ortadan kaldırmaz.

Uzaktan dağıtım, kimlik bilgilerini komut argümanlarına gömmek yerine çözümlenmiş yapılandırmayı ve geçiş (migration) ortamını Xec'in SSH stdin kanalı üzerinden gönderir. Mevcut dağıtım kiralaması bu işlemleri hâlâ çitler (fence). Düğüm yapılandırması, uygulamaların denetleyiciden bağımsız olarak yeniden başlatılabilmesi için özel dosyalarda (0600) somutlaştırılır; o ana bilgisayarın bir yöneticisi bunu okuyabilir. Geçiş çıktısı ortak tanılama sansürleyicisini (redactor) kullanır, ancak uygulamaların gizli değerleri doğrudan yazdırmaktan kaçınması yine de gerekir. Başarısız olan veya kesintiye uğrayan geçişler otomatik olarak yeniden denenmez: tekrar çalıştırıp çalıştırmamaya karar vermeden önce günlük defterlerini (ledger) inceleyin.

## Dağıtım {#deployment}

### Proje dağıtımı — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` komutu, ya kayıtlı tek adımlı bir dağıtım ardışık düzenini (`OMNITRON_DEPLOYMENT_TARGET` ile karşılaştırılarak denetlenir — bkz. [Dağıtım makbuzunu doğrulama](./releases.md#deployment-target)) ya da yerel, gözden geçirilmiş değişmez (immutable) bir sürüm değiştirmesini yürütür:

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

Derlenmiş bir sürümü doğrudan `omnitron stack start <project> <stack> --release <id>` komutuyla da dağıtabilir veya geri alabilirsiniz. Önceki bir sürüme dönmek, önceki kimlikle aynı gözden geçirilmiş iş akışını kullanır. Yerel bir yığın (stack) için bkz. [Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack).

`omnitron deploy app` ve `omnitron rollback` korunmuş ret komutlarıdır: önceki uygulama bazlı yolları ne istenen bir sürümü kurabildiği ne de daha eski bir yapıyı geri yükleyebildiği için uygulamaları değiştirmeden sıfır dışı bir çıkış koduyla sonlanırlar. İlgili RPC mutasyonları da veritabanı veya süreç değişikliklerinden önce isteği reddeder.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapısını (artifact) göndermeden veya başlatmadan derler. Kaynak commit'leri, manifestler ve geçitlerle (gate) bir sürüm derlemek için `omnitron release build` kullanın.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Bu makinedeki her Tor konteyneri için Tor gizli servis (hidden-service) onion adreslerini gösterir veya çıktıyı tek bir `[project]` ve `[stack]` ile daraltır. Genel `--json` seçeneğini destekler.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Altyapı {#infrastructure}

Her uygulamanın `omnitronConfig.infrastructure` ayarına göre sağlanan altyapı konteynerlerini (Postgres / Redis / MinIO / özel) yönetin.

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapı servislerini sağlar ve başlatır |
| `omnitron infra down` | Mevcut tek başına (standalone) yapılandırmaya ait konteynerleri kaldırır ve birimlerini (volume) korur. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana bilgisayarı inceler veya kayıtlı bir yığını çözümleyerek yerel konteynerlerini ya da düğüm bazlı uzak gözlemlerini gösterir. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya tek seferlik SQL çalıştırır. Komut, istemcinin çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçilen veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` ile, kayıtlı yığın sahibi (`OmnitronProject`) üzerinden geçişleri gözden geçirir (`--dry-run`), yürütür (`--keep-infrastructure` ile uygulamaları durdurduktan sonra `--review` + `--request-id`) veya inceler (`--status`). Tek başına bir ekosistemde `--stack` olmadan, çalışma alanı `pnpm run migrate` betiklerini bağımlılık sırasına göre çalıştırır. Bkz. [Veritabanı geçişleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahip olunan konteynerleri mevcut birimlerini (volume) kullanarak yeniden oluşturur. |

Doğrudan altyapı mutasyonları tek başına (standalone) bir kurulum gerektirir. Adlandırılmış yığınlar bildiren projeler için konteynerleri sağlamak veya kaldırmak amacıyla proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü üzerinden kabul gerektirir. Doğrudan konteyner işlemleri sahipliği doğrular ve kaldırma işleminden önce gözlemlenen Docker kimliğini kullanır.

## Ardışık düzenler (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafiğini çevrimdışı olarak doğrular |
| `omnitron pipeline list` | Tüm ardışık düzenleri listeler |
| `omnitron pipeline show <id>` | Tek bir tanımı ve mevcut revizyonunu inceler |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturur veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştirir |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Gözden geçirilmiş kararlı bir isteği yürütmeden kalıcı olarak kaydeder |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Hazırlanmış bir isteği sahiplenir ve bir kez başlatır |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tamamlanmış işleri yeniden oynatmadan gözden geçirilmiş bir kontrol noktasından devam eder |
| `omnitron pipeline reconcile <runId>` | Yeni iş göndermeden uzak başlatma makbuzlarını inceler |
| `omnitron pipeline run <id> [--params-file <file>]` | Mevcut revizyonu okur ve yürütme için gönderir |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Adımları, denemeleri, durumu, saklanan çıktıyı ve isteğe bağlı kabuk makbuzu doğrulamasını inceler |
| `omnitron pipeline cancel <runId>` | İptal talebinde bulunur ve sahip olunan yürütmenin sonlanmasını bekler |

Tüm ardışık düzen RPC yöntemleri `admin` yetkisi gerektirir. Parametreler kaynak ikamesi değil, veridir. Başarısız olan, iptal edilen ve kesintiye uğrayan çalıştırmalar sıfır dışı bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışı için bkz. [Xec otomasyonu](./automation.md).

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Bir veritabanını veya argüman verilmediğinde yerel olarak sağlanan tüm stack veritabanlarını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Bir bucket'ın mevcut nesne içeriklerini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Bir stack'in onion kimliğini yakalar |
| `omnitron backup full` | Bu ana bilgisayardaki stack veritabanlarını, bildirilen MinIO bucket'larını, Tor anahtarlarını ve daemon durumunu dolaşır |
| `omnitron backup list` | Yedekleri ID, stack, hedef ve bucket bilgileriyle listeler |
| `omnitron backup restore <id>` | Kaydedilen kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Bir veritabanını, `all` veritabanları veya bir `full` geçişi zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, son sonuçlarını ve bir sonraki çalıştırma zamanını gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Yerel bir veritabanını yinelenen bir `all` veya `full` geçişinden hariç tutmak için, zamanlamasının sahibi olan daemon üzerinde bir [zamanlanmış veritabanı hariç tutma](./configuration.md#scheduled-database-exclusions) yapılandırın. `omnitron backup schedules`, yalnızca manuel yedekleme için kullanılabilen veritabanlarını belirtir. JSON çıktısı, yüklenen `scheduledDatabaseExclusions` değerini ve her geçişin `excludedDatabases` listesini içerir. Manuel bir `omnitron backup create catalog/dev/cache` komutu seçilen veritabanını yine de yakalar.

Kaynak yedeklemeleri için açıkça proje ve stack belirtin. Uygulama yazıcıları durdurulmuşken korunan altyapı adreslenebilir kalır. Daemon, kapsayıcı (container) sahipliğini doğrular ve değişmez ID'sini kullanır. Arşiv dizini projeyi, stack'i ve bucket'ı kaydeder; bir geri yükleme işlemi, başka bir stack seçmek yerine kullanılamayan bir kaynağı reddeder. Kaynak üst verisi olmayan eski arşivler tam olarak bir uygun yerel hedef gerektirir. Eski nesne arşivleri `storage` bucket'ına işaret eder.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme için yönetici yetkisi gerekir. CLI ve Console istemcileri `OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`, `{ project, stack, kind: 'storage-objects', bucket }` veya `{ project, stack, kind: 'tor-keys' }` kabul eder.

Bir `full` geçişi, bildirilmemiş bucket envanterleri ve hatalar dahil olmak üzere her hedefi bağımsız olarak raporlar. Alıcı daemon üzerinde sağlanan kaynakları kapsar; uzak daemon'larla otomatik olarak iletişime geçmez. MinIO bucket envanteri, stack'in bildirilen `buckets` tanımından gelir. Açık artifact yakalama, aynı sağlanan servis üzerindeki başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme hattı üzerinden aktarılır. Her işlem özel bir kimlik bilgisi dizinine sahiptir; kimlik bilgileri ana bilgisayar komut argümanlarında görünmez. Bir anlık görüntü yalnızca aktarım ve arşiv doğrulamasından sonra yayımlanır. Kopyalama sırasındaki envanter değişiklikleri, desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde çakışan adlar açık bir hataya yol açar.

Bu nesne arşivleri yalnızca mevcut baytları korur; S3 sürüm geçmişini, politikaları, nesne üst verilerini veya etiketleri korumaz. Tam (full) geçiş, servisler genelinde atomik bir anlık görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları duraklatın (quiesce). Geri yükleme, arşivlenen anahtarların üzerine yazar, diğer anahtarlara dokunmaz ve mevcut bir bucket gerektirir. Geri yükleme kesintiye uğrarsa, yazıcıları sürdürmeden önce hedefi uzlaştırın.

Veritabanı dökümleri (dump), yerel işlem, sıkıştırma, dosya yazma ve yayımlama için özel bir hazırlık (staging) dosyası ve tek bir son süre (deadline) kullanır. Varsayılan veritabanı aktarım bütçesi döküm veya geri yükleme başına 30 dakikadır. Bunu her daemon üzerinde [veritabanı yedekleme politikası](./configuration.md#database-backup-policy) bölümünde açıklandığı şekilde yapılandırın. Hedef özel olarak (exclusively) oluşturulur; mevcut bir dosyanın üzerine asla yazılmaz. Başarılı bir yayımlama onaylanmadan önce dosya içerikleri ve kapsayan dizin senkronize edilir. Yayımlama veya dizinleme doğrulanamazsa, tamamlanmış hedef korunur ve hata mesajı dosyayı ve belirsizliği belirtir. İşlemi tekrarlamadan önce bu yolu ve yedekleme dizinini inceleyin.

Geçmiş `.meta.json` kayıtları, yalnızca SQLite dizini aynı kimliği ve üst verileri kalıcı olarak doğruladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt veya başarısız dosya kaldırma işlemi, daha sonra yeniden denenmek üzere kaynağı korur. Bu, dizini korur; bir arşivin uygulamasının verilerini geri yükleyebileceğini doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfırdan farklı bir CLI çıkış durumu döndürür. Geri yükleme ve zamanlama değişiklikleri olumlu bir onay gerektirir. Okuma komutları, eksik tanılama verilerini boş bir dizinden ayırt eder ve hiçbir yedek veya zamanlama bulunmadığında bile kapsanmayan stack'leri göstermeye devam eder. Daha önce başarısız olmuş bir zamanlanmış geçiş, aksi halde başarılı olan bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında geçerli veritabanı aktarım bütçesini raporlar; `--json` aynı tanılama verilerini döndürür. Süresi dolmuş bir bütçe başarısız bir işlemdir, asla başarılı bir kısmi yedekleme değildir. PostgreSQL geri yüklemeleri kişisel `psql` başlangıç dosyalarını yok sayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de bir zaman aşımı hedefe zaten uygulanmış ifadeleri geri alır: geri yükleme tek bir işlem (transaction) değildir. Tekrar geri yükleyip yüklemeyeceğinize veya başka bir yolla kurtarıp kurtarmayacağınıza karar vermeden önce yazıcıları durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin sonlanması, kapsayıcı içindeki komutunun durduğunu kanıtlamaz. İşlem hattı, sonlandırma iddiasında bulunmak yerine çözümlenmemiş temizliği raporlar. Veritabanı bütçesi bu daemon üzerindeki her PostgreSQL dökümü veya geri yüklemesi için geçerlidir; S3 aktarımları ve Tor arşivleri ayrı sınırlara sahiptir. Veritabanı bazında geçersiz kılmalar ve doğrulanmış kapsayıcı içi exec sonlandırması uygulanmamıştır.

### Bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13 itibarıyla kullanılabilir.** Bu komutlar mevcut `OmnitronBackups` işlem sözleşmesini dışa açar. Denetleyici (controller) ile aynı alındıları (receipt) kullanırlar; ayrı bir CLI iş kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations`, tamamlanmamış yedekleme ve geri yükleme denemelerini listeler. Tam bir UUID verildiğinde, sonlanma geçmişi dahil olmak üzere o denemeyi okur. İnceleme salt okunurdur. İptal ve uzlaştırma işlemleri için bir yönetici ve incelenen tam revizyon gerekir. Eski (stale) bir revizyon, daha yenisini alıp eylemi tekrarlamadan başarısız olur.

`reconcile` aynı yürütmeyi gözlemler; hiçbir zaman bir döküm veya geri yükleme işlemini tekrarlamaz. `cancel` sahibinden o denemeyi durdurmasını ister ve sınırlı süreli onayını bekler. Başarılı bir uzlaştırma **failed** (başarısız) bir yedekleme döndürebilir: bu, bir arşivin oluşturulduğu anlamına değil, durdurulan yürütmenin onaylandığı anlamına gelir. Tamamlanmamış veya bilinmeyen bir sonuç, JSON hatasında tam alındı ile birlikte sıfırdan farklı bir çıkış kodu ve `BACKUP_OUTCOME_UNCONFIRMED` döndürür. Gözden geçirilmemiş bir deneme kaynak talebini (claim) korur. Her iki komut da eksik bir arşivi yükseltmez veya oluşturulması onaylanmadığında bir kapsayıcı ID'si uydurmaz.

`982499fb` ile derlenen bir arka uçta (backend), süresi dolmuş bir veritabanı aktarımı `BACKUP_DEADLINE_EXCEEDED` kodunu taşır. Harekete geçmeden önce `state` değerini okuyun. `failed` durumundaki bir alındı yürütmenin sona erdiğini doğrular. `unknown` durumundaki bir alındı son sürenin dolduğunu ve yürütmenin hâlâ uzlaştırma gerektirdiğini belirtir. İşlem UUID'si, alındıyı aktarım aşaması ve arşiv bayt sayısıyla birlikte daemon tanılamasına bağlar. Daha eski derlemelerde, bir alındı yalnızca `BACKUP_FAILED` bildirdiğinde eşleşen zamanlanmış geçişe veya daemon hatasına bakın.

### Bilinmeyen bir yedeği gözden geçirme {#backup-unknown-review}

**Omnitron 0.4.13 itibarıyla kullanılabilir.** Yürütücü uzlaştırması bir veritabanı yedeğinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı olduğunu, başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeğe izin vermek için `omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut, kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve gözden geçirilen revizyonu orijinal alındıya kaydeder. Durumu `unknown` olarak kalır; tamamlanma kanıtı veya onaylı bir arşiv yoktur. Mevcut arşivler ve çözümlenmemiş hazırlık dosyaları bozulmadan kalır. Eski işlem ID'si tekrar çalıştırılamaz. **Yeni** bir yedekleme ID'si veritabanını talep edebilir; ancak yerel (native) uzlaştırma eski yürütmenin durduğunu veya mevcut olmadığını doğrulayana kadar o kaynak üzerindeki geri yükleme ve diğer etkiler engellenmiş kalır. Denetleyici, denemenin sahibi olduğu sürece veya bir çalışma zamanı devrine (runtime handoff) hazırlanırken gözden geçirmeyi reddeder. `backup operations` gözden geçirilmiş bilinmeyen denemeleri göstermeye devam eder.

Sıfır çıkış durumu yalnızca gözden geçirmenin işlendiğini (commit) doğrular. Kesintiye uğramış bir yanıttan sonra, kararı daha yeni bir revizyonla tekrarlamak yerine orijinal alındıyı inceleyin. İptal ve uzlaştırma kendi sonuç kontrollerini korur.

Bu RPC'den önceki bir denetleyici için `--offline` aynı işlem günlüğünü kullanır. Tüm yönetilen servislerin normal yaşam döngüsü üzerinden durdurulmasını, kaydedilen sahibin temiz kapanışını ve yerel süreç kanıtını ve yedekleme gözden geçirmesini destekleyen seçili bir çalışma zamanını gerektirir. Komut servisleri kendisi **durdurmaz**. Bu yola başvurmadan önce bakım penceresini ve geri alma (rollback) planını hazırlayın; yetkin bir denetleyicide normal çevrimiçi komut herhangi bir kapatma gerektirmez.

Bir gözden geçirme kaydedildikten sonra çalışma zamanı seçimi, arka uç değişimi ve kurtarma, bu geçmişi ve geri yükleme kısıtlamasını koruyamayan bir denetleyiciyi reddeder. Uygulama sürümleri veya yürütme sahibi önceki sürümlerine dönse bile, geri alma (rollback) uyumlu bir arka ucu korumalıdır. Bu bir kabul (admission) kararıdır; eksik yürütme alındısının bir onarımı değildir.

Zamanlamalar daemon yeniden başlatmalarında kalıcıdır; daemon kapalıyken çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama (retention) arka uç devrini engeller. Hazırlık aşaması zamanlama kabulünü duraklatır ve iptal edilen bir devir kalıcı zamanlamaları yeniden etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de sınırlandırır (fence). Arşiv kaldırma eşzamansızdır, bu nedenle büyük dosya silme işlemi RPC'leri veya nabız (heartbeat) sinyallerini durdurmaz. Tek bir arşivin geri yüklenmesi ve silinmesi sıralı olarak (serialized) yürütülür; bağımsız arşivler bağımsız kalır. Bir silme işlemi yalnızca dosyaları ve dizin girdisi kaldırıldıktan sonra onaylanır. Hata durumunda, yeniden denemeden önce bildirilen ID'yi inceleyin: dizin tamamlanmamış temizliği korurken dosyalar zaten silinmiş olabilir. Listeleme işlemi bu silme işlemini asla örtük olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir deployment'ı ölçekler |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo işlemleri ve uzak dağıtımlar için fiziksel / sanal makineleri kaydedin. `remote daemons` kavramından farklı olarak düğümler, üzerinde bir arka plan servisi çalışıyor olabilen veya olmayabilen SSH hedefleridir.

| Komut | Etki |
| ------- | ------ |
| `omnitron node list` (`ls` takma adı) | Kayıtlı düğümler ve en son gözlemlenen bağlantı durumu. `--json`, tam kimlikleri `data.nodes` içinde döndürür. |
| `omnitron node add ...` | Bir düğüm kaydedin (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü güncelleyin |
| `omnitron node remove <id>` (`rm` takma adı) | Bir düğümü kaldırın |
| `omnitron node check [id]` | Bağlantı kontrolü (belirtilmezse tüm düğümler) |
| `omnitron node ssh-keys` | `~/.ssh/` dizinindeki kullanılabilir SSH anahtarlarını listeleyin |
| `omnitron node reconcile <node>` | Geçmişteki doğrulanmamış metrikleri inceleyin; yalnızca yönetici |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir çalışandan gelen [işaretli bir test olayını](./observability.md#alert-drill) kuyruğa alın ve doğrulayın. Yönetici gerektirir. |

Filo otomasyonu için `omnitron --json node list` komutunu kullanın. Her düğüm; tam kimliğini, uç noktalarını, çalışma zamanını, etiketlerini ve en son durumunu içerir. Durumun null olması, denetleyicinin henüz bir gözlemi olmadığı anlamına gelir. Aynı komut daha eski denetleyicilerle de çalışır.

Ham düğüm kontrolü sonuçlarını yorumlayan tarayıcı ve CLI araçları; `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` değerlerini ve `OmnitronCheck` / `OmnitronFinding` tiplerini `@omnitron-dev/omnitron/node-check` modülünden içe aktarabilir. Bu modül her gözlemi `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` olarak sınıflandırır; böylece SSH zaman aşımları veya bozuk çıktılar hiçbir zaman `not-installed` ya da `not-running` şeklinde yanlış yorumlanmaz.

SSH anahtarı kimlik doğrulaması için düğüm kayıt defteri bir dosya referansı veya şifrelenmiş bir özel anahtar tutar. Bir düğümü okurken veya düzenlerken satır içi bir anahtar için **Kayıtlı anahtarı koru** görünür. Bir düğümün ana bilgisayarını, portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlangıç sırasında kasaya taşınır. Kasa kullanılamıyorsa, kurtarma için özgün kimlik bilgisi saklanır ve denetleyici bekleyen geçişi bildirir.

`--restore` verilmediği sürece `node reconcile` salt okunurdur. Saklanan kaynak örneklerini özgün zaman damgası, değer ve normalleştirilmiş etiketler üzerinden PostgreSQL ile karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler Titan'ın kalıcı depolama işlemi (transaction) aracılığıyla geri yüklenir. Kaynak, kanıtı yalnızca bu işlemin onaylanmasından (commit) sonra kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder; bir sayfa en fazla 256 girdi ve 2 MiB içerir. JSON çıktısı sayımları, çözümlenmemiş kaynak satırlarını ve bir `continuation` nesnesini içerir. Bunun `after`, `through` ve `epoch` değerlerini `--after`, `--through` ve `--epoch` kullanarak sürdürün. Başarısız bir onaydan sonra aynı imleci yeniden deneyin. Tamamlanmış bir onarımı tekrarlamak yeni örnekler oluşturmaz.

Kaynak, mutabakat protokolünü desteklemelidir. Doğrulanmamış girdisi olmayan daha eski bir düğüm işlem yapılmayan (no-op) yanıt verir. Eksikleri olan daha eski bir düğüm için uyumlu bir güncelleme veya gözden geçirilmiş bir bakım çalışanı hazırlayın; komut sessizce SSH kodu yürütmez. Bkz. [geçmiş mutabakatı](./cluster.md#reconcile-historical-metric-receipts).

### `omnitron node add` bayrakları {#omnitron-node-add-flags}

| Bayrak | Zorunlu | Varsayılan |
| ---- | -------- | ------- |
| `--name <name>` | evet | — |
| `--host <host>` | evet | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (veya `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Gizli terminal istemi veya bir pipe üzerinden okunur |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

`--ssh-secret-stdin` ile etkileşimli bir terminal maskelenmiş bir istem gösterir: **Enter** parolayı veya anahtar parolasını gönderir, **Ctrl+C** ise düğümü değiştirmeden işlemi iptal eder. Bir pipe EOF'a kadar okunur; sondaki tek bir LF/CRLF kaldırılırken boşluklar korunur. Girdi 64 KiB ile sınırlıdır. Gizli bilgiler hiçbir zaman komut satırı argümanı olarak geçirilmez.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` komutunda gizli bilgi, `--ssh-auth` açıkça değiştirmediği sürece düğümün kayıtlı kimlik doğrulama yöntemine aittir. Böylece anahtar kimlik doğrulamalı mevcut bir düğüm, `--ssh-auth key` ifadesini tekrarlamaya gerek kalmadan bir anahtar parolası alabilir.

## Webapp (konsol arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | React + Vite paketini derleyin |
| `omnitron webapp start [-f]` | Console'u başlatın ve otomatik başlatmayı etkinleştirin; `-f, --force` bu örneğe ait kapsayıcıyı açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'unu durdurun ve otomatik başlatmayı devre dışı bırakın |
| `omnitron webapp status` | Kapsayıcının durumunu ve yayınlanan adresini okuyun |
| `omnitron webapp open` | Otomatik başlatmayı değiştirmeden, gerekirse geçici olarak başlatarak Console'u açın |

Omnitron 0.4.13, CLI ve arka plan servisi için tek bir Console yaşam döngüsü sunar. Başlatma işlemi, hizmet veren arka plan servisinin yerel yönetici soketini, yapılandırılmış portlarını ve yayınlama politikasını kullanır. Durum ve durdurma komutları Docker'ı bağımsız olarak inceler; dolayısıyla başarısız bir arka uç, Console'unun durdurulmasını engellemez. Etkin ve gözden geçirilmiş bir çalışma zamanı güncellemesi, alındısı son duruma (terminal state) ulaşana kadar Console değişikliklerini rezerve eder. Bu yerel yaşam döngüsü işlemleri yerleşik macOS/Linux kilitleme mekanizmasını kullanır.

Beş komutun tümü genel `--json` bayrağını destekler. Derleme çıktısı `distPath` ve `durationMs` alanlarını içerir; derleyicinin alt süreç çıktısı yakalanır. Başlatma işlemi gözlemlenen `running`, `healthy`, `port`, `url` ve `autoStart` değerlerini; durdurma işlemi ise `stopped` ve `autoStart` değerlerini bildirir. `autoStart` değerinin null olması, güncellenecek kayıtlı bir arka plan servisi yapılandırmasının bulunmadığı anlamına gelir. Açma işlemi sistem tarayıcı başlatıcısını bekler ve `browserOpened` değerini ile öncesinde Console'u başlatıp başlatmadığını bildirir.

Yaşam döngüsü hataları; `outcome: "not-started"` (örneğin arka plan servisi mevcut değildir), `"unknown"` (kapsayıcı işlemi başarısız olmuştur ve kısmi değişiklikler yapmış olabilir) ve `"applied"` (Console eylemi tamamlanmıştır ancak sistem tarayıcısını açmak gibi sonraki bir adım başarısız olmuştur) durumlarını ayırt eder. Applied sonucu bir geri alma (rollback) değildir. Yeniden denemeden önce `omnitron --json webapp status` komutunu inceleyin.


## Bilgi tabanı (MCP) {#knowledge-base-mcp}

| Komut | Etki |
| ------- | ------ |
| `omnitron kb mcp` | Yapay zeka asistanları için MCP stdio sunucusunu başlatın |
| `omnitron kb index [--full] [--watch]` | Bilgi tabanını yeniden indeksleyin |
| `omnitron kb status` | Bilgi tabanı indeks sağlığı ve istatistikleri |
| `omnitron kb query <question>` | Bilgi tabanına karşı bir sorguyu test edin |

## Çıkış kodları {#exit-codes}

| Kod | Anlam |
| ---- | ------- |
| `0`  | Başarılı |
| `1`  | Genel hata (RPC hatası, yapılandırma hatası, başarısız kapı veya engelleyici) |
| `2`  | Arka plan servisine ulaşılamıyor, `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` sağlama toplamı uyuşmazlığı veya eksik `stack diagnose` / `release status` kanıtı |
| `3`  | Yetkilendirme başarısız oldu |
| `130` | `Ctrl+C` (`SIGINT`) ile kesildi |

`--json` çıktısıyla birleştirildiğinde bu yapı, herhangi bir CI veya ajan hattını yönetmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — betikleştirilebilir her türlü kontrol için çıktıyı jq'ya yönlendirin.
- **`omnitron logs my-app -f --grep error`** — sık karşılaşılan bir örüntüde canlı takibi daraltın.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için tırnak içine alınmış JSON dizgesine dikkat edin.
- **`up` komutundan önce `omnitron status`** — halihazırda nelerin çalıştığını kontrol etmek yanlışlıkla çift başlatmayı önler.
- Ajan iş akışlarında **`omnitron --json`** — biçimlendirilmiş çıktıyı asla ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release` proje ve çalışma zamanı commit'lerinden yapıtlar derler ve doğrular. Derleme, doğrulama kanıtı (attestation), yapıt deposu aktarımı ve saklama komutları için bkz. [Sürümler ve doğrulama](./releases.md).

Mevcut yığın durumlarını, düğüm erişilebilirliğini ve uygulama sayılarını kaydedilen son dağıtımlarının yanında görmek için `omnitron release status <project>` komutunu kullanın. `--json` aynı kanıtları taşır. Çıkış kodu `2`, bildirilmemiş bir güncel sürüm kimliği dahil olmak üzere eksik bir yanıtı işaret eder; "hiçbir şey dağıtılmamış" şeklinde yorumlanmamalıdır. `release list` ve `show`, denetleyici yapıtlarını ve denetim geçmişini açıklar; bu yapıtların şu anda çalışmakta olduğu iddiasını taşımaz.

`omnitron release status <project> --inspect-installed`, her yığının saklanan arşivlerini, önyükleme (bootstrap) yapısını ve bildirilen çerçeve derlemesini açık bir salt okunur incelemeyle denetler. Uygulamaları yeniden başlatmaz veya başlatma kanıtlarını değiştirmez. Arşiv SHA-256 değeri ve bayt sayısı eşleşen her katalog sürümünü tanımlar; değişiklikler, belirsiz eşleşmeler ve kullanılamayan düğüm arka uçları görünür kalır. JSON bu sonuçları, doğrulanmış başlatma alındılarından ve denetim geçmişinden ayrı olarak `installed` altında tutar. Eşleşen bir önyükleme kısmi bir kontroldür; kurulu veya yüklü tüm kodların kanıtı değildir. Bu işlem izleyiciler (viewers) için kullanılabilir ve düğüm, arşiv ve süre sınırlarıyla kısıtlıdır.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uzak bir yığın üzerinde projenin hesap aracını çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını kasada (vault) saklar; `--show` ve `--census` bunu inceler. `--remove` hesap kimliğini gerektirir. Rol modelini ve araç uygulamasını proje sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi (gateway) bakım kilidini okur. `on --minutes 15` süreli bir kilit ayarlar; `off` kilidi kaldırır. |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak daemon üzerinde belirtilen uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Mühürlü Linux derlemelerini denetleyici (controller) hesabı altında kabul eder. Özdeş içe aktarımlar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özetleri (digest) listeler. `--json` seçeneğini destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir toplu işi kaydeder ve yeterlilik değerlendirmesini başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply` her düğüm yeterlilik kazandıktan sonra planı gönderir. `--wait` yeterlilik veya etkinleştirme sürecini izler. İdempotent gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | İncelenmiş yönetilen arka uç (backend) güncellemesini planlanan sırayla başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilen planı ve her sunucunun sonucunu okur. İzlemek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Belirsiz bir sonucu mevcut düğüm kanıtlarıyla karşılaştırarak denetler (daha yeni bir mühürlü commit'e göre uzlaştırırken `--superseded-by` kullanın). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Uzak bir düğümde veya yerelde (`--local`) sürümler arasında değişmez statik varlık havuzlarını korur. Bkz. [Değişmez statik varlık havuzları](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Eski altyapı bağlamalarının karşılıklı Ed25519 + X25519 onayı için yerel Unix soketi emanetçi (custodian) iş akışı. Bkz. [Korunan altyapı bağlamaları](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Yerelde kurulu Agent Studio sağlayıcı CLI'larını ve bağdaştırıcı (adapter) hazırlık durumunu inceler. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Yerel bir abonelik bağdaştırıcısını bir proje çalışma alanına veya planlama odasına bağlar. Bkz. [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` korunan sürümleri kontrol eder. Kirli (değişiklik içeren) bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini yazdırmadan bir kasa (vault) gizli anahtarı üretir. `--bytes` 16–1024 aralığını kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex değerlerini kabul eder. |
| `omnitron secret copy <from> <to>` | Bir değeri yazdırmadan kasa anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana makine servislerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Denetim düzlemi değişikliklerini en yeniden eskiye doğru listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfaya `--before-id <entry-id>` ile devam edin; iki imleç seçeneğini birleştirmeyin. `--limit` 1–500 aralığını kabul eder, varsayılan 50'dir. |

Hesap temizleme modları projenin aracına aittir: `--leftovers` bir sayım
gerçekleştirir, `--leftovers rehearse` geri alınan (rolled-back) işlemler
içinde kaldırma işlemini önizler ve `--leftovers apply` kalıcı kaldırma
ister. Temizliği uygulamadan önce sayımı ve proje politikasını inceleyin.

Filo planı alındıları her hedefin `backupOperations` bilgisini sunar. CLI ve
Console, planı uygulamadan önce bunların kimliklerini, revizyonlarını ve
kaynaklarını gösterir. Tamamlanan arşivler erişilebilir kalır. Bitmiş bir
denemenin iptal edilmesine gerek yoktur; değişen veya yeni etkin denemeler
yeni bir inceleme gerektirir. Otomatik geri alma, planlamadan sonra başlatılan
yedeklemeleri iptal etme yetkisine sahip değildir.

## Filo kurtarma ve ana makine giriş trafiği {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` seçilen düğümden bir paket
etkinleştirmesini kendi alındısından kurtarmasını ister. İlgili işlem
tarafından üretilen alındıyı kullanın; kurtarma yeni bir sürüm yayınlama veya
rastgele dosyaları dağıtma komutu değildir.

`omnitron infra ingress` ana makine sahipliğindeki giriş trafiğini (ingress)
uygulama yığınlarından bağımsız olarak yönetir. Bildirim (manifest) güdümlü
işlemler karşılaştır-ve-değiştir (compare-and-swap) denetimleri için
`expectedGeneration` kullanır; böylece eski bir plan daha yeni bir sahip
durumunun üzerine yazamaz:

- `omnitron --json infra ingress configure <host.json>` — tek seferlik değişmez ana makine vekil sunucu (proxy) kurulumu
- `omnitron --json infra ingress status` — yapılandırılmış ve gözlemlenen nesilleri, `ownerRevisions` ve `recoveryPending` değerlerini okur
- `omnitron --json infra ingress check <manifest.json>` — salt okunur kabul denetimi (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — değişmez hazırlama (staging) + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür)
- `omnitron --json infra ingress apply <manifest.json>` — atomik sembolik bağ yayınlama + loopback onayı (`preparedOwnerRevision` ve ilk eski `takeover` geçişini destekler)
- `omnitron --json infra ingress remove <manifest.json>` — tek bir `(project, stack, app)` sahibini kaldırır
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`, `expectedGeneration` ve `expectedOwnerRevision` kullanarak tek bir sahibi geri alır
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — başka bir kiracı katılmadan önce başlangıç sequence-1 eski köken devrini geri alır
- `omnitron --json infra ingress recover` — kesintiye uğramış bir yayınlama veya devralma günlüğünü uzlaştırır

Bildirim şemaları ve devralma ön koşulları için [Ana makine sahipliğindeki genel giriş trafiği](./infrastructure.md#host-owned-public-ingress) bölümüne bakın.

Kontrollü bir bakım penceresi için sahibinin alan adlarını, TLS ayarlarını ve
ayrılmış bağlantı noktalarını koruyun ve her yönlendirmenin konumları için
`[{ "path": "/", "deny": 503 }]` kullanın. Servislerini veya statik bağlama
noktalarını değiştirmeden önce doğrulayıp uygulayın. HTTPS, `503`,
`Retry-After: 60` ve `Cache-Control: no-store` döndürür; diğer sahipler kendi
yönlendirmelerini korur. `infra ingress restore` için önceki nesli ve bakım
sahibi revizyonunu saklayın. Trafiği yalnızca özel hazırlık (readiness)
denetimleri geçtikten sonra açın. Giriş trafiğini geri yüklemek uygulama
süreçlerini veya verilerini değil, yönlendirmeyi değiştirir. Bakım durumu,
açık bir yayınlama veya geri yükleme yapılana kadar daemon yeniden başlatmaları
boyunca kalıcı olur.

## Console erişimi ve etkileşimli SSH {#console-access-and-interactive-ssh}

`omnitron access` ve `omnitron terminal` Console ile aynı servisleri ve politikayı kullanır.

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

Parola girişi, hesap sayfalandırma ve atomik rol değişiklikleri için [Console erişimi](./access.md) bölümüne bakın. Bağımsız olarak doğrulanan ana makine parmak izi sabitlemeleri (pin), oturum sahipliği ve `Ctrl+]` ile bağlantı kesme hakkında bilgi için [SSH çalışma alanı](./terminal.md) bölümüne bakın.

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | İncelenmiş kaydı çevrimdışı devreye alma ana makinesinde imzalar. Genel imzalı kaydı yazmak için `--key-file` ve `--output` sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan daemon'dan alınan geçerli RPC izinleri |
| `omnitron access users` | Devam imleci içeren güvenli hesap dizini |
| `omnitron access create` | Gizli bir istemden veya stdin'den okunan bir parolayla hesap oluşturur |
| `omnitron access role` | Karşılaştır-ve-değiştir (compare-and-swap) rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal eder |
| `omnitron node ssh-key` | Bir ana makine parmak izini inceler veya açıkça güvenir |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk |
| `omnitron terminal list` | Bu çağırana ait oturumları listeler |
| `omnitron terminal close` | Sahip olunan bir terminali kapatır |

## Dosya çalışma alanı {#file-workspace}

`omnitron files` denetlenen Console dosya servisini paylaşır. Komutlar arasında `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` bulunur. Tümü `--json` seçeneğini destekler; denetimli değişiklikler gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` bir arşiv dosyasını veya geri yüklenen klasörü açıkça seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için [Dosya çalışma alanı](./files.md) bölümüne bakın.

Yığın durdurma/durum JSON çıktısı, düğüm başına onay içeren kalıcı bir
`stopOperation` içerir. Kaybolan bir yanıt onaylanmamış sayılır ve gerekli her
düğüm durdurmayı onaylayana kadar CLI başarısız çıkış koduyla sonlanır.
Yeniden denemeler, mevcut tahsis bağlamaları ve yükseltme ön koşulları için
[onaylı yığın durdurmaları](./projects.md#confirmed-stack-stops) bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Daemon](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servisler referansı](./services-reference.md) — her CLI komutunun hedeflediği
  RPC yüzeyi
- [Console](./console.md) — grafik arayüz (GUI) karşılığı
