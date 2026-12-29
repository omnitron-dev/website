---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Göreve göre komutları arayın, bir incelemenin neye yetki verdiğini denetleyin ve ilgili operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "39aace3766add286"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili dosyadır. Yönetim komutları `~/.omnitron/daemon.sock` üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve geçiş komutları CLI sürecinde çalışır; uygulama geçişleri çalışan bir arka plan servisi olmadan çalıştırılabilir.

Kurulumunuzdaki seçenekleri kontrol etmek için `omnitron <group> <command> --help` komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx) takip eder. Bazı komutlar, yayımlanmış bir pakettekinden daha yeni bir denetleyici gerektirir.

## Çalışan bir düğümü kontrol etme {#check-a-running-node}

Salt okunur kontrollerle başlayın. `edge` yerine listedeki bir adı yazın.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Bilmek istediğiniz | Bakmanız gereken yer |
| --- | --- |
| İsteği hangi kod gönderdi? | CLI sürümü, uzak bir istek için bile komutu çalıştıran makineye aittir. |
| Tüm düğüm güncellendi mi? | Her backend, owner ve guardian satırındaki paketi ve Git commit'ini karşılaştırın. Bir backend devri diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC** değerini, gözlemin yaşını ve owner dönemini (epoch) kontrol edin. |
| Çalışan bir uygulamanın neden PID'i yok? | Bir grupta birden fazla süreç olabilir. Terminalinizi genişletin ve adları, durumları ve PID'leri görmek için girintili süreç satırlarını okuyun. Tire işareti o satır için PID sağlanmadığı anlamına gelir. |
| Uygulama istekleri karşılamaya hazır mı? | Sağlık ve sürüm doğrulaması için `omnitron stack status <project> <stack>` komutunu kullanın. Çevrimiçi bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Eski eşler (peers) bir sürümü veya alt süreçleri atlayabilir. `not reported` bilgisini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteğinde bulunun ve döndürülen rolleri ile uygulama nesillerini inceleyin.

## Tek bir yığını inceleme {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır. Ortaya çıkan komutu hedeflediğiniz denetleyiciye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin bir anlık görüntüyle başlayın, ardından aynı süreçlerin iki sağlıklı gözlemi için bekleyin. `reports` ve `dev` değerlerini kendi projeniz ve yığınınızla değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında bir yedek süreç çevrimiçi olabilir. CLI; sürüm, başlatma ve altyapı kanıtlarıyla birlikte her sürecin neslini, PID'ini ve yeniden başlatma sayısını kontrol eder. Kimlikteki bir değişiklik yeni bir gözlem çiftini başlatır. Zaman aşımı durumunda yığına dokunulmaz.

Bir ön koşul eksikse, başlatmaya karar vermeden önce [planlanan değişiklikleri inceleyin](#stack-management). Uzak bir aktarım için işlemi [dağıtım kaydıyla](#trace-a-deployment) karşılaştırın. Ayrıca [aynı kapsamı Console üzerinde de kontrol edebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam Değişkeni                 | Etki                                                           |
| ----------------------------------------- | -------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Makine tarafından okunabilir JSON; döndürücüleri ve biçimlendirmeyi gizler |
| `--version`                               | CLI sürümünü yazdırır                                          |
| `--help`                                  | Komut bazlı yardım gösterir                                    |

`--json` destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }` sonucu döndürür; hatalar stderr üzerinde `{ "ok": false, "error": ... }` kullanır. Makine çıktısı açık bir eylem sözleşmesidir. Desteklemeyen komutlar, **eylemlerini yüklemeden veya yürütmeden önce** `2` çıkış kodu, `JSON_OUTPUT_UNSUPPORTED` kodu ve `outcome: "not-started"` ile bayrağı reddeder; önce işlemi gerçekleştirip ardından çıktısı hakkında şikayet etmezler. Bu durum `OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar (aliases) için de geçerlidir.

Bildirilmiş bir JSON komutu sonuç döndürmeden çıkarsa `JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi tamamlanmış olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar çıktılarını doğrular ve çıkmadan önce stdout ile stderr'i boşaltır; böylece başka bir sürece yönlendirildiğinde (piped) büyük günlük dışa aktarımları eksiksiz kalır. Hem JSON sonucunu hem de çıkış durumunu kontrol edin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ----- | -------- |
| **Arka plan servisi (Daemon) yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değişimi** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Yerel çalışma zamanı güncellemeleri** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **İşletim sistemi denetimi** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Denetleyici derlemeleri ve sürümleri** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Sürüm kabulü** | `stack check-release <project> <stack> <id>` |
| **Geliştirme SDK'sı** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proje** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topoloji** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Yığın (Stack)** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Uygulama yaşam döngüsü ve izleme** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Bilgi ve sistem** | `list` (takma ad `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Gözlemleme** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Ölçeklendirme** | `scale` |
| **Tanılama** | `doctor`, `inspect`, `exec`, `env` |
| **Veritabanı şeması** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Uzak (Remote)** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Filo (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux sistem teslimatı](./cluster.md#linux-system-delivery), [ağ geçidi hazırlığı](./releases.md#prepare-gateway) |
| **Küme (Cluster)** | `cluster status`, `cluster step-down` |
| **Gizli bilgiler (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Dağıtım** | `deploy [project]`, `deploy build` |
| **Altyapı ve giriş (Ingress)** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **İş hatları (Pipelines)** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Yedekleme** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Düğümler (Nodes)** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Erişim ve dosyalar** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH ve Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web uygulaması** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Bilgi tabanı** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topoloji çalışma alanı {#topology-workspace}

`omnitron topology refresh <project> [stack]`, uygulamaları başlatmadan özel SQLite içindeki önyükleme (bootstrap) bağımlılık bildirimlerini açıkça yakalar. Yönetici yetkisi gerektirir, sınırlandırılmış ayrı okuyucu süreçleri kullanır ve son başarılı meta verileri korurken uygulama bazında hatalar döndürür. Grafik okumaları izleyiciler (viewers) için kullanılabilir olmaya devam eder. Uygulama veya bağımlılık yeniden derlemelerinden sonra yenileyin; kaynak/yakalama zamanlarını ve kapsam uyarılarını `project topology` veya `topology show` ile inceleyin.

Bağımsız olarak sahip olunan yerel bir yığın için hazırlanmış bir adayın bildirimlerini okumak üzere `omnitron topology refresh <project> <stack> --release <id>` kullanın. Yönetici, önceki sürüm çalışırken bunları yakalayabilir. Bkz. [yerel sürüm hazırlama](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` yapılandırılmış, istenen ve gözlemlenen yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>` revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular; `apply <project> <stack> <plan-id>` bu hedefi kabul eder. Kabul işlemi yürütülebilir yapılandırmayı değiştirmez veya bir geçiş çalıştırmaz. Bkz. [topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı geçişleri {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts` dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça arka plan servisi veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir ön ek seçer ve `down --steps N` bir son eki geri alır. Bütünlük bilinmediğinde veya uyuşmadığında `verify` 2 koduyla çıkar. Doğrudan `up` ve `down`, tek başına (standalone) bir kurulum gerektirir. Kümelenmiş bir denetleyici şema değişikliği için gözden geçirilmiş backend şema iş akışını kullanın. Bkz. [geçiş yapılandırması ve kurtarma](./migrations.md).

## Backend değiştirme {#backend-replacement}

`backend status --json`, çalışan daemon'ın kalıcı (resident) yürütmeyi destekleyip desteklemediğini raporlar. `backend upgrade <sealed-dist> --check` bir adayı ve geri alma (rollback) yapıtını doğrular. `--check` olmadan yalnızca resident modundaki bir backend'i değiştirir. `backend abort <checkpoint>` kullanımdan kaldırma (retirement) öncesinde hazırlığı iptal eder; `backend recover <checkpoint>` ilgisiz bir canlı backend'in önüne geçmeyi reddeder; başlangıç seçimi yayını kesintiye uğradığında doğrulanmış bir halefi uzlaştırabilir. Herkese açık backend API'si kullanılamıyorken kesintiye uğramış bir etkinleştirmenin salt okunur incelenmesi için `--check` (`omnitron --json backend recover <checkpoint> --check`) parametresini verin; `--check` hiçbir zaman kontrol devretmez, makbuz (receipt) yazmaz veya bir backend başlatmaz. Geri yüklenen hazırlanmış kaynağı bir hazır sertifikası yayımlayıp ardından `unconfirmed` bekletmesi altında çıkış yapmış yönetilen bir macOS kullanıcı kurulumu için, sertifikalı kaydı incelemek üzere `omnitron --json backend recover --certified-source --check` komutunu ve bunu bir checkpoint argümanı veya diğer kurtarma bayraklarıyla birleştirmeden aynı sürümle devam etmeyi yetkilendirmek için `omnitron --json backend recover --certified-source --review <sha256>` komutunu çalıştırın. Konumsal bir checkpoint ile `--review` geçirilmesi reddedilir; böylece bir inceleme yanlışlıkla kurtarma işlemini yürütmez.

`omnitron backend install <sealed-runtime>` doğrulanmış bir sürümü etkinleştirme olmadan kalıcı depolamaya kopyalar. `omnitron backend installation --json` başlangıç seçimini ve tamamlanmamış etkinleştirmeyi raporlar. `omnitron backend select <sha256>` yalnızca backend ve yürütme sahibi (execution owner) durdurulmuşken kurulu bir sürümü seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut hazırlık (readiness) sonrasında seçimi kalıcı hale getirir ve geri alma seçeneğini korur. Kararlı başlatıcı (launcher) `$OMNITRON_HOME/runtime/bin/omnitron` konumundadır.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini (bootstrap) korurken seçilen CLI'yı takip eder. Önceki bir güncelleme başlatıcıyı eski bir sürümde bıraktıysa güncel CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu komut seçili kurulu çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir backend seçmez ya da servisleri veya uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları tam backend yapıt kabulünü tekrarlamadan özel seçimi okur; backend başlatmaları ve geçişleri ise yine mühürlü çalışma zamanının tamamını doğrular.

Bir yürütme sahibi yeniden başlatması planlamadan önce adayı kurun, ardından adayın CLI'sını örneğe karşı çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check
```

Sonuç, mevcut ve önerilen sürümleri ve geçiş (migration) kapsamını tanımlar. Bu denetimi uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim işlemi, backend ve yürütme sahibi durdurulduktan sonra kurulum kilidi altında denetimleri tekrarlar. Küme koordinasyonu devre dışı bırakılmış bağımsız olarak denetlenen bir worker, her iki sürümdeki eksiksiz SQLite geçiş kayıt defterini (migration registry) karşılaştırır. Denetleyiciler (controllers), kayıtlı worker'lar ve kanıtlanmış bir yönetilen rolü olmayan kurulumlar her iki kayıt defterini de karşılaştırır. Değişen worker geçişleri ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim (cold-selection) denetimi canlı yürütme sahibi uyumluluğunu kanıtlamaz. Bu karar için `backend upgrade --check` kullanın.

Sıcak backend incelemesi, controller ve guardian üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `backend upgrade <sealed-dist> --check --json` incelenen controller'ı, yapılandırma özetini (digest) ve tam yedekleme denemelerini raporlar. Uygulama işlemi yalnızca sahip olunan bu denemeleri günlük (journal) revizyonları aracılığıyla iptal edebilir. Aday, kullanımdan kaldırma öncesinde dondurulmuş checkpoint'i yine de doğrular; inceleme bir kurtarma sertifikası yayımlamaz. Bilinmeyen sonuçlar ve yeni yedekleme denemeleri geçişi engeller. Bağımsız bir yükseltme o komut içinde yeni bir kabul (admission) alır; ayrı bir `--check` kalıcı bir onay değil, bir incelemedir. Fleet ve local-sync planları, çağrılar arasında incelenmiş yetkilerini korur.

Desteklenen bağımsız servisler için `omnitron backend guardian prepare <sealed-runtime>` özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan>` yürütme sahibini ve uygulama süreçlerini koruyarak bu planı uygular veya sürdürür. Mevcut backend sürümü güncellenmiş guardian altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>` ana (master) veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>` paylaşılan geçiş kilidi altında bu planı uygular veya sürdürür. Geri alma sonrasında `prepare <sealed-runtime> --from-plan <applied-plan>`, özgün çalışma zamanlarını ve tam veritabanı geçmişini denetleyerek önceden uygulanmış aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` iki mühürlü sürümü arasındaki bir yükseltme veya geri alma için tam olarak o uygulanmış planı gerektirir. Eski köprüler (legacy bridges), değiştirilmiş tanımlar, yabancı veritabanları ve yerel düğüm şema geçişleri reddedilir.

**Omnitron 0.4.13 sürümünden itibaren:** `backend select <installed-sha256> --schema-plan <applied-plan>` önceden uygulanmış bir ana (master) genişletmenin ardından soğuk seçimi kabul eder. Yayımlanmış özel makbuzu, özgün mühürlü sürümleri, gerçek veritabanını ve eksiksiz geçiş geçmişini denetler. Daha sonraki bir adayın, planın hedefiyle birebir aynı master ve düğüm geçiş ağacına sahip olması gerekir. Komut yalnızca veritabanını inceler; ne geçişleri uygular ne de yeni bir genişletmeyi onaylar. Gerçek seçim için hâlâ durdurulmuş bir backend ve yürütme sahibi gerekir. `--check` ayrıca olağan altyapı incelemesini de gerçekleştirir ve başka bir işlem çözülmemiş durumdayken reddedebilir.

`backend upgrade --check` için adayın CLI'sını kullanın. Boşaltma (drain) veya devretme öncesinde yürütme sahibinin beyan edilen yaşam döngüsü sözleşmelerini denetler; uyumsuz bir yürütme sahibi, planlı bir yürütme sahibi geçişi gerektirir. Backend bunları raporladığında `backend status --json` çıktısı `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesi sonrası kurtarma {#recover-after-an-execution-owner-crash}

Temiz olmayan bir yürütme sahibi çıkışı uygulama süreçlerini canlı bırakabilir. Yeni bir yürütme sahibi bunların yerel süreç tanıtıcılarını (handle) devralamaz ve olağan başlangıç, aynı önyüklemedeki temiz olmayan bir makbuzu reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özgü bir boşaltma ve geri alma hazırlayın.

launchd kullanan macOS veya systemd sistem servislerini kullanan Linux sistemlerinde `omnitron backend owner-reconcile prepare <worker-pids>` özel bir kurtarma planını mühürler. Node olmayan süreçler de dahil olmak üzere, çökme öncesinde kaydedilmiş her uygulama, worker ve alt (descendant) PID'yi virgülle ayrılmış bir liste olarak sağlayın. Plan; süreç ömürlerini, ana bilgisayar önyüklemesini, yapılandırılmış servisleri, controller günlüğünü (journal) ve temiz olmayan yürütme sahibi makbuzunu birbirine bağlar. Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd etki alanını, yerel önyükleme oturumunu, gözlemlenen alt süreçleri ve korunan süreç gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtları yazar; SQLite'ı açmaz, servisleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya mühürsüz eski planlar yeniden hazırlanmayı gerektirir.

Ayrı olarak onaylanan boşaltma işleminden sonra `omnitron backend owner-reconcile acknowledge <absolute-plan>`; eski yürütme sahibi kimliklerinin sonlanmış olmasını, her iki yapılandırılmış servisin durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilen tüm süreç ömürlerinin sona ermiş olmasını ve yürütme soketlerinin çekirdekte bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler, değişen yapılandırma, günlük, önyükleme oturumu ya da plan kurtarmayı reddeder. Yalnızca eski (stale) olduğu kanıtlanmış bir yürütme sahibi soketi kaldırılabilir. Özgün temiz olmayan makbuz arşivlenir; temiz bir kapanma iddiasında bulunmak için asla değiştirilmez.

macOS'ta bu kanıt, sağlanan kimlikleri, gözlemlenen alt süreçleri ve korunan süreç gruplarını kapsar. Sıradan launchd kullanıcıları cgroup eşdeğeri bir yalıtıma sahip değildir: halihazırda ayrılmış (detached) ve üst süreci değiştirilmiş (reparented), söz konusu grupta hiç kaydedilmemiş bir süreç güvenilir biçimde keşfedilemez. Bağımsız olarak kaydedilmiş alt süreçleri dahil edin ve boşaltmayı denetleyin; boş sonuç dönen bir süreç adı aramasını kanıt olarak değerlendirmeyin. Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümü başarılı olmalıdır.

macOS önyükleme sınırı (boot fence), süreç ömrü incelemesiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Aynı çekirdek çalışmaya devam ederken geçmiş `kern.boottime` metni kayabilir; değişmiş bir zaman damgası hiçbir zaman yeniden başlatmayı kanıtlamaz. Kirli bir eski makbuz, metni farklı olsa bile açık bir uzlaştırma gerektirir. Yeni bir plan, özgün makbuzun tamamını ve karma (hash) değerini korurken geçerli UUID'yi bağlar. Önyükleme zamanı metnine dayanan eski planlar yeniden hazırlanmalıdır. Gerçekten temiz olan eski makbuzlar normal başlangıç için uygun kalmaya devam eder. Eski veya hatalı biçimlendirilmiş günlük yazıcı (log-writer) kimlikleri PID'leri canlı olduğu sürece doğrulanmamış kalır; tanılama çıktıları belirsizliği açıklar ve kurtarma yalnızca yerel süreç ölümü kesinleştiğinde ilerler.

Uyumlu bir yedek yürütme sahibi, uygulamaları başlatmadan önce bu onayı (acknowledgment) bir çekirdek kilidi altında bir kez tüketir. Linux `flock` kullanır; macOS ise yerel `lockf` mekanizmasını kullanır. Node, yardımcı süreç çıktıktan sonra kilitli dosya tanımlayıcısını (file descriptor) tutar; sürecin ölümü, bir kilit dosyasını silmeden veya eski bir PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, son onay yayını başarısız olduğunda yeniden oynatmayı (replay) da önler. Bu özel kayıtlar kazara oluşan yarış durumlarına ve kesintiye uğramış kurtarma işlemlerine karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı bir doğrulama (attestation) değildir.

Başarısız bir başlangıç, yeni bir plan ve güncel yerel kanıtlar gerektirir. Bu kurtarma sözleşmesine sahip olmayan eski bir çalışma zamanı, yalnızca bir yedek çalışma zamanı gerçekten temiz bir kapanmayı tamamladıktan sonra geri yüklenebilir. Başka bir yürütme sahibi çökmesinden sonra koşulsuz bir eski ikili dosya (old-binary) geri alması vaat etmeyin. Sahipsiz (orphan) süreçlerin otomatik olarak devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime`, doğal yapıt doğrulamasından sorumludur. `omnitron runtime update` ise
yerel denetim, Console ve kayıtlı yığınların gözden geçirilmiş geçişinden sorumludur.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Adayı çalıştırmadan mühürlenmiş dosyaları, bağlantıları, çalıştırılabilirlik bitlerini ve ana makine uyumluluğunu doğrular |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurar ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydeder |
| `omnitron runtime update apply <digest>` | Tam olarak o SHA-256 planını yeniden kontrol eder ve bir kez uygular |
| `omnitron runtime update status [digest]` | Kalıcı alındıyı çevrimdışı olarak okur. Bir özet (digest) verilmesi kurulu adayı da kontrol eder. |
| `omnitron runtime update reconcile <digest>` | Hizmet vermekte olan, tam gözlemlenmiş bir adayı bir işlemi durdurmadan, başlatmadan veya yeniden yürütmeden kabul eder |
| `omnitron runtime update recover <digest>` | Kapatma öncesinde kesintiye uğramış kabulü serbest bırakır veya bir süreç geçişinden sonra önceki kurulumu geri yükleyip inceler |
| `omnitron runtime update reserve <directory>` | Derleme öncesinde yerel temizlik kilidi altında geçici bir derleme çalışma alanı kaydeder |
| `omnitron runtime update discard <directory>` | Artık ihtiyaç duyulmadığında kayıtlı bir geçici derleme çalışma alanını serbest bırakır ve kaldırır |

`omnitron --json runtime update` sırasında stderr üzerinde satır sonu ile ayrılmış
ilerleme olayları üretmek için `OMNITRON_UPDATE_PROGRESS=1` ayarlayın. Temiz bir Omnitron
çalışma kopyasında değişmemiş bir geliştirme kapsamı için `pnpm exec xec update local-auto --status`
mevcut alındıyı inceler ve `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
bir sonraki nitelikli commit'i `local-sync` aracılığıyla önizler veya uygular.

Yerel bir güncelleme sırasında ilerlemeyi görmek için `omnitron runtime update status` komutunu çalıştırın.
Aracılar (agents), daemon kapalıyken veya aday kullanılamıyorken bile alındıyı okumak için
`omnitron --json runtime update status --journal` komutunu kullanabilir.
`receipt.phaseEnteredAt`, güncelleyicinin her aşamaya ilk girdiği zamanı kaydeder.
Doğrulanmış bir çalıştırılabilir dosya yolu için `omnitron --json runtime update status <digest>` isteğinde bulunun.

Güncellemeyi hazırlamak için temiz bir Omnitron çalışma kopyasından Xec'i çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma sınırlamalarını
gözden geçirin. `pnpm exec xec update local-sync --review <digest>` geçişi
gerçekleştirir ve listelenen uygulamaları yeniden başlatabilir. Kesintiye uğramış bir
yanıtın ardından `pnpm exec xec update local-sync --status` komutunu inceleyin; belirsiz bir
işlemi tekrarlamayın. Aday halihazırda gözden geçirilmiş duruma hizmet veriyorsa
`pnpm exec xec update local-sync --review <digest> --reconcile` kullanın.
Geri yükleme için `pnpm exec xec update local-sync --review <digest> --rollback` kullanılır.
Önbellek dizini geçerli kullanıcıya özel olmalıdır. Xec, aynı commit ve doğal Node
üreticisi için doğrulanmış bir çalışma zamanını yeniden kullanır; değişmiş bir çalışma
kopyası yeni bir hazırlık gerektirir. Geliştirme çalışma kopyasında ayrıca tam olarak
o commit, platform, mimari ve Node sürümü için tamamlanmış yerel sürüm derlemesini
keşfeder. Baytlar kullanılmadan önce başka bir derleme, arşiv kopyası veya CI isteği
olmadan yerel olarak doğrulanır. Seçilen geçersiz bir yapıt, sessizce farklı bir
derlemeye geri dönmek yerine doğrulamada başarısız olur. Hazırlık işlemi çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13'ten itibaren:** ana makine hazırlığı, doğrulanan hedefinin
sürece özel (process-local) dosya sistemi kanıtını korur. Yeniden kullanım, aynı
içerikleri tekrar okumadan her girdinin kimliğini, izinlerini, sahipliğini ve
değişiklik zamanını kontrol eder. Değişen bir dosya, bağlantı veya bildirim (manifest)
bu kanıtı geçersiz kılar; eski baytları geri yüklemek kanıtı canlandıramaz.
Yeni bir süreç veya ayrı bir kopya bağımsız olarak doğrulanır. Serileştirilmiş bir
yol ve SHA-256 hiçbir zaman doğrulamayı atlamak için yetki vermez.

Paketleme en fazla dört bağımsız paketi birlikte kopyalar. Kurulum en fazla 16 normal
dosyayı birlikte, ardından alt öğelerinden sonra dizinleri diske yazar. Her aşama bir
hata döndürmeden önce kabul edilmiş G/Ç (I/O) işlemlerini bekler ve kurulum yalnızca
doğrulama ile kalıcılık başarılı olduktan sonra yayımlanır. Bu sınırlar yedekleme,
canlı durum veya geri alma kabulünü değiştirmeden seri işi azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlenmiş çalışma
zamanı kurulur kurulmaz kurulum alındısını döndürür. `local-sync` ise gözden geçirme
için hazırlanan planı döndürür. Ayrı bir süreç geçici derleme dizinini geri kazanır.
Temizliği incelerken aynı `OMNITRON_DEV_CACHE` değerini koruyun.

Kayıtlı her çalışma alanını, son kaldırma girişimini ve varsa hataları görmek için
`pnpm exec xec update local-cleanup --status` komutunu çalıştırın. Bir kesintinin
ardından devam etmek için `pnpm exec xec update local-cleanup` komutunu çalıştırın.
İşçi (worker), kaldırmadan önce dizinin kimliğini ve derleme kilidini kontrol eder.
Kurulu çalışma zamanı ve güncelleme alındısı temizlik boyunca kullanılabilir durumda kalır.

Hazırlık, çalışmakta olan işler açısından salt okunurdur. Planı, güncellemeyi
uygulamanın iptal edebileceği yerel sahiplikli yedekleme girişimlerini tam olarak
adlandırır. Geri yüklemeler, bilinmeyen sonuçlar ve doğrulanmış yerel sahipliği
olmayan işlemler kabulü yine de engeller; bunlar hiçbir zaman başarılı iptal
olarak değerlendirilmez.

Hazırlanan uygulamanın sağlık durumu, nihai doğrulamaya kadar kabul tabanı olarak
kalır. `apply` sırasında daha kötü bir sağlık durumu, kabul veya süreç
değişikliklerinden önce reddedilir; gözden geçirilmiş plan daha zayıf bir temel
ile değiştirilmez. Tek başına iyileşme özeti korur. Uygulama nesli, yapılandırma,
roller ve altyapı dahil diğer değişiklikler mevcut kontrolleri gerektirmeye devam eder.
Soğuk başlangıç (cold-start) altyapı önizlemeleri, korunan proje çalışma kopyası
ağ geçidi nesillerini doğrular ve retleri tipli `issue` kodlarıyla etiketler
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`); böylece sağlıksız veya doğrulanmamış bir
eş (peer) hizmet, ağ geçidinin kendisinden ayrı olarak raporlanır.
Bu, bir işçi (worker) rotasyonunu daha önceki bir planla uyumlu hale getirmez. Bkz.
[uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü tam bütünlük özetini korur. Yeniden başlatma
niyetini karşılaştırmak yalnızca proje `loadedAt` zaman damgalarını hariç tutar;
böylece özdeş tanımların yeniden yüklenmesi bir planı geçersiz kılmaz. Yapılandırma,
başlatma sırası, ortam, sürüm seçimleri ve sahip/envanter kimlikleri bağlı kalır.

Nihai kabul; rolleri, uygulamaları, sağlık durumunu, kaynak izleyicilerini, korunan
başlatma tanımlarını, Console'u ve doğal konteynerleri tek bir 15 dakikalık süre
sınırı altında gözlemler. Açıkça bekleyen bir başlatma veya hazır olma gözlemi bu
süre bütçesi içinde sonuca bağlanabilir. Değişen niyet veya yabancı sahiplik derhal
reddedilir. Kayıp bir okuma veya süresi dolmuş bir gözlem, muhtemelen sağlıklı bir
adayı otomatik olarak emekliye ayırmadan `recovery-required` kaydeder. Alındıyı
inceleyin ve tam hizmet durumunu uzlaştırın veya kurtarma isteyin; her iki işlem
de belirsiz bir başlatmayı tekrarlamaz.

`af43c7e3` ile derlenmiş bir CLI, süresi dolan bütçeyi `details.timeoutMs` içinde
bildirir. Bir alt sistem bekleyen bir gözlem sağladığında, `details.lastObservation`
bunun aşamasını, nedenini ve bildirilen herhangi bir PID'yi tanımlar. Güncellemeyi
çevrimdışı incelediğinizde aynı neden `receipt.error` içinde görünür. Bir `console`
gözlemi bekleyen bir Console yayımını tanımlayabilir. Bir `applications` gözlemi
yeni bir süreç nesli bekleyen uygulamayı adlandırabilir.

Gözden geçirilmiş özeti uygulamak ilk olarak `draining` durumunu kaydeder. `d52ccdde`
içeren derlemelerde, `consolePublication` içeren bir plan, mevcut Console ve uygulamalar
hizmet verirken yeni nginx konteynerini tahsis eder. Doğal kimliği, bağlantı noktası,
yapılandırması ve bağlanan derlemesi planla eşleşmelidir. Alındı, tahsisin ne zaman
başladığını ve bittiğini `consoleAllocation.target` içinde kaydeder. Eski Console
adresini serbest bıraktığında, denetleyici aynı konteyneri başlatır ve HTTP üzerinden
derleme damgasını okur. Kaybolan bir Docker yanıtı, kayıtlı kimliğe göre uzlaştırılır.

`d52ccdde` çalıştıran bir macOS örneğinde launchd, orijinal nginx konteyneri hala
Console adına ve bağlantı noktasına sahipken hizmeti durdurmayı bitirebilir. Bu durumda
güncelleme `The canonical Console belongs to another allocation` hatasını bildirir ve
uygulama başlatmayı bekletir. Aynı hata bu derlemede kurtarmayı da engelleyebilir.
Operatör destekli kurtarma planlamadan önce `plan.consolePublication.containerId`
içindeki orijinal kimliği, tahsis alındısını ve HTTP üzerinden sunulan derlemeyi
inceleyin. Hizmet veren kimlik belirlenene kadar mevcut konteyneri ve yapılandırmasını koruyun.

`d1068168` ile derlenen koordinatör, denetimli kapatmadan sonra genel ada hangi
konteynerin sahip olduğunu doğrular. Seçilen denetleyiciyi başlatmadan önce gözden
geçirilmiş selefi tam Docker kimliğiyle serbest bırakır. Docker yanıtı kaybederse,
kurtarma aynı emekliye ayırma alındısını kullanarak o kimliği gözlemler. Genel adda
farklı bir konteyner bulunması işlemi engeller. Hazır bir tahsisin yeniden kontrol
edilmesi, ilk hazır olduğu zamanı korur.

Kabul sırasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen
tamamlanmamış girişimleri iptal edebilir. Halihazırda tamamlanmış olan bir girişim,
yeniden yürütülmeden gözlemlenir. Denetleyici ardından herhangi bir süreci durdurmadan
önce yeni bir kurtarma sertifikası ve değişmemiş yeniden başlatma niyeti gerektirir.
Yeni bir yedekleme girişimi veya değişen etkin revizyon yeni bir gözden geçirme
gerektirir. Hizmet veren denetleyici bu kabul sözleşmesi için
`runtimeRestartAdmissionProtocol: 1` duyurusunu yapar.

Duraklatma arka uç (backend) değişiminden etkilenmez: yeni denetleyici, zamanlamaları
geri yüklemeden ve yedekleme etkilerini kabul etmeden önce aynı doğal güncelleme
alındısını okur. Kaydedilen zamanlamalar, CLI yanıtı kaybolmuş olsa bile `accepted`,
`rolled-back` veya `aborted` kalıcı hale getirildikten sonra devam eder. Bekletilirken,
tek bir kapsamlı gözlemci bir saniye sonra alındıyı yeniden kontrol eder. Bilinmeyen
yedekleme taleplerini hiçbir zaman temizlemez veya operatörün zamanlamalarını yeniden
yazmaz. `omnitron backup schedules` duraklatmayı bildirir; JSON `admission` alanı
güncelleme özetini/aşamasını veya kanıt eksik ya da geçersizse bir `unconfirmed`
nedenini içerir.

Kapatma öncesinde kabul başarısız olursa, güncelleme kendi duraklatmasını serbest
bırakır ve `aborted` kaydeder; uygulamalar geri alma yeniden başlatması olmadan devam
eder. Kaybolan bir serbest bırakma onayı alındıda `draining` bırakır. Bu aşamayı
kurtarmak, uygulamaları durdurmadan veya geri yüklemeden yalnızca aynı planın kabulünü
serbest bırakır. `omnitron backend status` tüm etkinlikleri ve kurtarma engelleyicilerini
bildirmeye devam eder.

Her yığın halihazırda tam olarak kaydedilmiş altyapı koruma incelemesine sahip olmadığı
sürece, geri alma arka ucu da gözden geçirilmiş yığın başlatmayı desteklemelidir. Yeni bir
adayın kurulması bu yeteneği önceki çalışma zamanına eklemez. Daha eski bir kurulum
için önce `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` ile
yalnızca arka uç geçişini kontrol edin. Bu geçiş gözden geçirilip etkinleştirildikten
sonra `local-sync` işlemini tekrar hazırlayın. Yalnızca arka uç adımı sahibi ve
uygulamaları korur; sonraki yerel plan bunların yeniden başlatılmasını kapsar ve sahip
geri alması için yükseltilmiş arka ucu korur. Kapsamı ve kurtarma sözleşmesi için bkz.
[arka uç devri](./backend-handoff.md).

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` modülünden
`verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`,
`readRuntimeManifest`, `runtimeArtifactDigest` veya `runtimeDigestRecord` öğelerini
içe aktarır. `inspectRuntimeArtifact`, doğrulanmış bir dosya sistemi anlık görüntüsü
(`RuntimeArtifact`) için bir `assertUnchanged()` kontrolü döndürür. Değişen bir anlık
görüntü kanıtı geçersiz kılar; bu, çalıştırmak veya etkinleştirmek için kalıcı bir
yetkilendirme değildir.

## Bir dağıtımı izleme {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef yığını seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı doğrular. Pencereyi kapatmadan önce her bir neslin başlatılmasını ve sağlığını kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>`, seçilen yayıncı ile sabitlenmiş proje ve framework commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını inceleyin. |
| İnceleme | `omnitron pipeline show <id>`, ortam değerleri dahil kaydedilmiş bir tanımı okur. Çıktıyı gizli tutun. Bir yürütme için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>`, kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Taşıma provası yapma | `omnitron stack prepare-rehearsal <project> <stack> <release>`, fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>`, incelenmiş uygulama kayıt defterini o özel kopya üzerinde çalıştırır. |
| Yazma işlemleri sonrası dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>`, dönüş sürümüne, prob commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdiyle `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabul kontrolü | `omnitron stack check-release <project> <stack> <release>`, hedefin bu sürümü kabul edip etmediğini raporlar. Herhangi bir şeyi durdurmadan önce engelleyicilerini inceleyin. |

### Kaybolan bir yanıtı kurtarma {#recover-a-lost-reply}

Öncelikle `omnitron pipeline reconcile <runId>` ile özgün çalıştırmayı inceleyin. Mutabakat, alındıları okur. Tek başına eksik bir yanıt, alıcının halihazırda işlem yapıp yapmadığını söyleyemez.

- Seçili bir sürüm için `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri doğrulayın**. Özgün `--release`, `--manifest` özetini ve `--node-id` değerini sağlayın. Bu işlem, başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam bir durdurma için `omnitron stack confirm-stop <project> <stack>` ile **özgün işlemi doğrulayın**. `--operation`, `--source-node` ve `--source-host` seçeneklerini incelenmiş durdurmayla eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>`, bir ön koşul başarısız olduktan sonra atlanan uygulamaları önizler. `--review` değerini sağlamadan önce önerilen listeyi doğrulayın.

### Kesintiye uğramış bir kurulumu inceleme {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için yetkin bir denetçiyle `omnitron fleet rollout inspect-stage-fence <node>` komutunu kullanın. Bunun karşılığı olan Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı olan `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana bilgisayar ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation`, sonlanmış bir yükleyiciyi ve kirasını inceler. Kayıtlı örnekte yalnızca incelenmiş kirayı sonlandırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Alındısını çalıştırmayla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'u arka planda başlatır. Geçerli çalışma dizininde veya herhangi bir üst dizinde `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek                      | Etki                                                       |
| ---------------------------- | ---------------------------------------------------------- |
| `-c, --config <path>`        | `omnitron.config.ts` dosyasının açık yolu                  |
| `-p, --project <name>`       | Başlangıç proje adı (varsayılan: CWD'den otomatik algılama) |
| `-f, --foreground`           | Daemon'u terminale veya denetleyiciye bağlı olarak çalıştır |
| `--no-infra`                 | Docker altyapı sağlamasını atla                            |
| `--no-watch`                 | Daemon genelinde dosya izlemeyi devre dışı bırak           |
| `--master`                   | İlk çalıştırma: bir kümede master olarak yapılandır        |
| `--slave [host:port]`        | İlk çalıştırma: slave olarak yapılandır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp`   | Otomatik konsol arayüzü başlatmayı aç/kapat                |

Ön planda başlatma, kontrolü CLI çıkış işleyicisine değil daemon yaşam döngüsüne devreder. İşlem, başlatma sonrasında RPC sunmaya devam eder; kapatılmasını Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` çağrısı bu durumu bildirir ve ikinci bir denetleyici başlatmadan döner.

### `omnitron down` {#omnitron-down}

Daemon'u durdurur — bu bağımsız kuruluma ait yönetilen her projeyi, yığını ve altyapı konteynerini düzgün şekilde durdurur. Genel `--json` seçeneğini destekler ve kapatma başarısız olursa veya daemon'a ulaşılamazsa sıfır olmayan bir çıkış koduyla sonlanır.

### `omnitron release preflight` {#omnitron-release-preflight}

Derleme aracı kullanılabilirliğini, yapılandırılmış derleyici kapasitesini, etkin ve kuyruktaki işleri ve paylaşımlı depo yayınlama desteğini inceler. CI veya pipeline kapıları için `--json` seçeneğini destekler.

### `omnitron release builds [project]` {#omnitron-release-builds}

Denetleyici derleme işlerini listeler; isteğe bağlı olarak tek bir kayıtlı `[project]` ile sınırlandırılabilir. Ajan veya CI istemcileri için `--json` seçeneğini destekler.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Kapıları, ilerleme durumu ve son hatası dahil olmak üzere kimliğine göre tek bir derleme işini okur. İş sonuçlanana kadar aşama geçişlerini izlemek için `--follow` geçin; `--json` seçeneğini destekler.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Diğer projelerin tuttuğu yuvaları etkilemeden kuyrukta bekleyen veya yürütülen tek bir derleme işini kimliğine göre iptal eder. `--json` seçeneğini destekler.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanarak yerel veya uzak bir yığın için dağıtım kabul kararını okur. `--json` seçeneğini destekler ve ret durumunda sıfır olmayan bir çıkış koduyla sonlanır.

| Seçenek | Etki |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: aynı sahip ve korunan konteynerler üzerinde bir uygulama yeniden başlatmasını incele |
| `--prepared <digest>` | Hazırlanmış belirli bir değiştirme kaynağını yeniden kontrol et |
| `--recovery-release <id>` | Taşınmış şema üzerinde yazma işlemleri için yetkilendirilmiş bir dönüş sürümünü incele |
| `--recovery-run <uuid>` | Kurtarma sürümü için yerel yetkilendirme çalıştırma kimliği |
| `--recovery-probe <commit>` | Yetkilendirilmiş uygulama kurtarma probunun tam Git commit'i |
| `--first-write` | Eklemeli bir taşıma için denetlenen uygulamaları ve ilk yazma kabulünü incele |
| `--verify-run <uuid>` | İlk yazma incelemesi sırasında yerel olarak kapatılmış fiziksel bir kopyayı yeniden oku |

### `omnitron ping` {#omnitron-ping}

Daemon'un soketi üzerinden yanıt verip vermediğini yoklar. `0` çıkış kodu erişilebilir olduğunu; sıfır olmayan çıkış kodu ise daemon'un kapalı veya erişilemez olduğunu belirtir. `--json` seçeneğini destekler.

### `omnitron kill` {#omnitron-kill}

`omnitron down` yanıt vermediğinde yerel daemon işlemini zorla sonlandırır. Uygulamaların düzgün şekilde boşaltılmasını gerçekleştirmez; sonrasında çalışan işlemleri ve sahip alındılarını inceleyin.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platformun işlemlerini işletim sistemine kaydeder. Yerleşik (resident) modda sahip, uygulamaları çalışır durumda tutarken bağımsız koruyucu (guardian) arka ucu denetler. Birleşik (coupled) modda daemon aynı zamanda uygulama işlemlerinin de sahibidir; bu nedenle arızalanması uygulamaları kesintiye uğratabilir. İşletim sistemi denetimi ve uygulama denetimi ayrı sorumluluklara sahiptir.

| Komut | Etki |
| ----- | ---- |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik mod, arka ucun ve sahibin durdurulmuş olmasını gerektirir |
| `omnitron service install --prepare` | İşlemleri durdurmadan bağımsız sahip/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Kurulu bir sahip sürümünü seçilen koruyucu/arka uçtan ayrı olarak hazırlar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Adanmış Linux servis hesabı, denetlenmiş denetim kaydını yayımlar ve bir önceki kaydı saklar. |
| `omnitron service system-pair <action>` | Ana bilgisayar yöneticisi, adanmış systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma tam inceleme gerektirir. |
| `omnitron service uninstall` | Denetlenen daemon'u durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetleyip denetlemediğini ve ne raporladığını gösterir |

Hazırlık, varsayılan olarak her iki rolü de seçilen mühürlü çalışma zamanına atar. `--owner-runtime`, halihazırda kurulu ve doğrulanmış başka bir sahibi tam SHA-256 değeriyle seçer. Yerel yürütülebilir dosyası ve bildirilen yetenekleri, seçilen arka ucu karşılamalıdır. İncelenen kapatma sonrasında aynı sahip özeti, seçilen arka uç özeti ve servis kapsamıyla kurulum yapın. Farklı kurulu rolleri incelemek için durdurulmuş durumdayken `service install --prepare` komutunu tekrarlayın. Kaydedilen plan yine aynı örneğe, yürütme dizinine, kapsama ve yerel servislere ait olmalıdır; geçerli kabukta bulunmayan gizli bilgiler dahil olmak üzere doğrulanmış özel ortamı birebir korunur. Geçersiz kayıtlı kayıtlar hazırlığı reddeder. Kurulum, çalışma zamanı işlem kilidi altında sıkı rol eşleştirmesini korur ve durdurulmuş işlemler ile durağan yerel servisler gerektirir; tek başına eksik bir PID yeterli değildir. Servisleri durdurmaz, bir geri dönüş seçmez veya eski bir sahibin yeteneklerini otomatik olarak yükseltmez. Yalnızca arka uç güncellemeleri `backend upgrade` kullanır ve mevcut sahibi korur.

| Platform | Kapsam (`--scope user\|system`) | Yazılan dosya |
| -------- | ------------------------------- | ------------- |
| macOS | `user` (master için varsayılan) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |
| Linux | `system` (slave için varsayılan) | `/etc/systemd/system/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |

**Yeniden başlatmalar yalnızca çökme durumundadır**, bu nedenle `up` ve `down` önceki anlamlarını korur. Düzgün bir `omnitron down` 0 koduyla çıkar ve kapalı kalır; bir çökme veya `SIGKILL` anormal şekilde sonlanır ve yeniden başlatılır (launchd üzerinde `KeepAlive={SuccessfulExit:false}`, systemd üzerinde `Restart=on-failure`). Servisi kurmak `down` komutunu elinizden almaz.

Birleşik modda denetleyici, `omnitron up` komutunun çatalladığı aynı `daemon-entry.js` dosyasını çalıştırır — iki başlatıcıya sahip tek bir daemon kod yolu — ve bu giriş noktası tek örnekli bir pid koruması tutar; dolayısıyla ikisi hiçbir zaman aynı anda bağlanamaz.

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9'dan itibaren bir kaynak uygulamanın başlatılması veya yeniden başlatılması,
başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Uygulama kaynak dosyaları değişmemiş
olsa bile onarılan bir paket kurulumu yeniden çözümlenir. CLI ve RPC yalnızca çevrimiçi
olduğu doğrulanan uygulamalar için başarı bildirir; yeniden denemeden önce başarısız olmuş
veya devam eden bir başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanı pnpm kancasını ve dağıtım kilit dosyasını hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir; `--reuse-only <digest>` yeniden derlemeden doğrulanmış bir derlemeyi yeniden kullanır |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, durdurulmuş bir yerel çalışma ağacını incelenmiş altyapı üzerinde başlatır ve izlemeye devam eder. Tek seferlik çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir yığın için SDK çıktılarını ve mevcut sahip nesillerini kaydedilen yenileme alındılarıyla karşılaştırır. Genel `--json` seçeneğini destekler. |
| `omnitron sdk prepare [checkout] --check` | Bir sonraki geliştirme seçiminin bir kurtarma anlık görüntüsüne ihtiyaç duyup duymadığını öğrenir. Tüketiciler hizmet verirken bunu korumak için `--check` seçeneğini çıkarın. |
| `omnitron sdk reconcile --stack <name> --check` | Kaydedilen bir SDK başlatmasını sahibe karşı inceler. Onaylanmış bir başlatmayı doğrulamak için `--check` seçeneğini çıkarın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuş durumdayken mevcut dosyaları inceler. `--review <digest>` incelenen durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Açık geri alma yapıtlarıyla birlikte incelenmiş bir dondurulmuş kayıt defteri SDK geçişini geri yükler veya hazırlar |
| `omnitron sdk vendored` | İşlenmiş SDK arşivlerini geri yükler ve kilit dosyası bütünlüğünü, kurulu dosyaları ve geçişli paketleri doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan korunan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` seçeneğini kabul eder. Geliştirici seçimi makineye özgüdür.
İzleyici `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka planda bir izleyici
oluşturmaz. Bu komutu çalışır durumda tutun veya çıktıktan sonra yeniden başlatın.

`recover`, doğrulanmış dosya sahipliğine sahip korunmuş bir geçiş ve durdurulmuş kaynak
uygulamalar gerektirir. `--stack` ile adlandırılmış yerel yığını da denetler. Kesintiye
uğramış bir derleme veya kurulum öncesinde sahipliği kaydedilmemiş çıktıları veya ilgisiz
düzenlemeleri üzerine yazmayı reddeder. Kurtarma işlemi baytları ve bağlamaları geri yükler;
uygulamaları yeniden başlatmaz veya hazır olduklarını onaylamaz. Çalışmaya devam etmeden önce
`sdk status` çıktısını ve incelenen yığın durumunu kontrol edin.

Omnitron 0.4.9'dan itibaren `sdk status`, mevcut Turbo derleme girdilerini, yerel Node
üreticisini ve çıktı özetlerini de doğrular. Yalnızca kaydedilen derleme denetim noktasıyla
eşleştiklerinde güncel bir derleme bildirir. Değişen kaynaklar veya bağımlılıklar,
tamamlanmamış bir derleme ya da daha eski bir denetim noktası yeniden derleme için `sdk dev`
gerektirir; inceleme işlemi hiçbir zaman kurulum, derleme veya uygulama yeniden başlatma
gerçekleştirmez.

Doğrulanmış bir kayıt defteri SDK kurulumu çalıştıran bir yığın için `sdk status --stack`,
kabul edilmiş bir `local-sync` çalışma zamanı güncellemeleri zinciri tarafından üretilen yeni
uygulama nesillerini de doğrular (bağlı bir `registeredPath` fiziksel `root` konumuna
çözümlendiğinde ve hizmet veren nesiller, sahip kimliği, korunan durdurma kimliği ve
envanter hazırlama, kabul etme, geri yükleme ve onaylama aşamaları boyunca eşleştiğinde
`runtime update prepare` tarafından eklenen salt okunur `registrySdk` temel çizgisini
kullanarak). `registrySdk` yalnızca `sdk status --stack` için bir temel çizgi kanıtıdır —
hiçbir zaman kurulum alındılarını değiştirmez veya SDK seçimi, kurtarma, mutabakat ya da
geçiş için yetki vermez; ayrıca iptal edilmiş bir plan, geri alma, düz durdurma/başlatma,
`preservationRenewal` veya değiştirilmiş checkout tarafından üretilemez. SDK koruma işlemi
sırasında ilerleme satırları, tamamlanan normal dosyaları, sembolik bağlantıları ve mantıksal
MiB değerini en fazla 2 saniyede bir (ve `verify` aşamasında bir kez) bildirir.

SDK izleme, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9'dan itibaren izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini izler; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreticiler ve paylaşılan yapılandırma dahil olmak üzere derleme girdilerini Turbo'da bildirin. Desteklenmeyen veya sınırlandırılmamış izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler sonrasında işlenir. Üretilen çıktılar ve kurulu bağımlılıklar bir yeniden derleme döngüsünü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

*Proje*, birden çok adlandırılmış yığına sahip tek bir depodur. Depoyu bir kez kaydedin;
alt dizin yapılandırmaları bu sahibe yığınlar ekler. Bileşim ve güvenli birleştirme için
bkz. [projeler ve yığınlar](./projects.md).

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu bir kez kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Her kaynak yığını içe aktarır; isteğe bağlı `--registration` daha eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | İçe aktarılan bir kaynağı uygulamaları yeniden başlatmadan bağımsız bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıklar ve kapsam uyarıları; genel `--json` seçeneğini destekler |
| `omnitron project list` (`proj list` takma adı) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı siler (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Yığın yönetimi {#stack-management}

Bir *yığın* (*stack*), bir proje içindeki adlandırılmış bir ortamdır (tipik değerler: `dev`, `staging`, `prod`). Yığınlar, dağıtımları ve altyapıyı projenin uygulamalarının bir alt kümesiyle sınırlar.

| Komut | Etki |
| ------- | ------ |
| `omnitron stack list [-p project]` (takma ad: `stacks list`) | Tüm projelerdeki tüm yığınlar (`-p, --project` ile filtreleyin) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir yığın oluşturun (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir yığını kaldırın |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığın içindeki uygulama başına durum (ve isteğe bağlı uzak dağıtım onay beklemesi) |
| `omnitron stack progress <project> [stack]` | İşlem kimliği ve varsa sürüm kimliği dahil olmak üzere yığın, düğüm ve uygulama başına en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesinde salt okunur ön koşul kontrolleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı. Uygulamaları bulunduğu şekilde durdurulmuş veya çalışır durumda bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Korunan konteynerlere sahip çalışan bir yerel çalışma ağacı yığınında [yerel ağ geçidi Lua yeniden yüklemesinin](#reload-local-gateway) yönetici önizlemesi veya onayı (`--revalidate`, bir Docker yeniden başlatmasının ardından kontrol eder). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Uygulamaları başlatmadan soğuk başlatma sonrasında yerel bir ağ geçidi değişikliğini inceleyin.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Yapılandırılmış depodan eksik bir sürümü alın, hedef kabulünü kontrol edin ve arşivleri yerel veya uzak bir yığında hazırlayın |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığını başlatın. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel yığını kayıtlı kaynağından başlatın ve sürüm seçimini temizleyin. Yalnızca sürüm (release-only) yığınları bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme durdurmasındaki düğümlerde korunan sürümü sürdürün. Kısmi ve onaylanmamış sonuçlar sıfır olmayan çıkış koduyla sonlanır. `--json` çıktısında her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ile her hedefi inceleyin. Varsayılan davranış birimleri (volume) koruyarak uygulamaları ve konteynerleri durdurur. Konteynerleri ve sahipliği korurken uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti (digest) kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını gösterin (konteynerler, portlar) |

Yalnızca uygulamalara yönelik bir bakım durdurması, otomatik uygulama sürdürmeyi de devre dışı bırakır ve seçili sürümü korur. Bir arka uç (backend) veya sahip (owner) yeniden başlatması uygulamayı tekrar başlatmaz; açıkça `stack start` kullanın. Her iki durdurma modu da aynı izinleri, incelemeyi, yürütme çitini (execution fence) ve düğüm başına alındıları paylaşır. Korumayı onaylayamayan eski bir uzak düğüm, yıkıcı bir geri dönüş (fallback) almak yerine hazırlığı engeller. Bkz. [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatmasından sonra {#revalidate-local}

Aynı konteynerler yeniden sağlıklı duruma geldiyse ancak gözlemlenen nesilleri (generation) değiştiyse, bir yönetici çalışan arka uç üzerindeki kanıtları inceleyebilir. Bu işlem, altyapısına sahip kayıtlı bir yerel yığın, korunan bir tahsis ve mevcut bir koruma (preserve) başlatma onayı gerektirir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, yığını, konteyner kimliklerini ve değişiklikleri karşılaştırın. Onaylamaya karar vermeden önce `data.launch` alanını inceleyin.

| Ne değişti? | `data.launch` | Onaylama etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kaydedilen başlatma onayı güncel kalır. |
| Yalnızca yerel (native) gözlem farklı | `renew` | Omnitron bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme sistemi yeni gözlemi alır. Kaydedilen başlatma değişmeden kalır. |

Başlatma işleminin kendi incelemesine ihtiyacı varsa, bunu `omnitron stack start sample dev --infrastructure preserve --dry-run` komutuyla inceleyin.

Onaylamak için tam `data.digest` değerini `omnitron stack revalidate sample dev --review <digest>` komutuna geçirin. Bu komut konteynerleri yeniden inceler. Değiştirilmiş bir konteyner veya değişen bir sahip, yapılandırma ya da giriş (ingress) bağlaması onayı engeller. Hiçbir adım uygulamaları başlatmaz, konteyner sağlamaz, bir sürüm seçmez veya geçiş (migration) çalıştırmaz.

### Yerel bir ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi konteynerine sahip, çalışan ve bağımsız olarak sahiplenilen bir yerel çalışma ağacı yığınında yönetici, uygulamaları durdurmadan veya konteyneri değiştirmeden iki farklı 40 karakterlik Git işlemesi (commit) arasında değişen tek bir mevcut `lua/*.lua` dosyasını (`0644` kipinde) inceleyebilir ve yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme her iki işlemeyi de yerel Git nesnelerinden okur; HEAD'in, Git dizininin ve canlı bağlanmış dosyaların `--to` ile eşleştiğini doğrular; dört salt okunur ağ geçidi bağlamasını (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`) doğrular ve `operation: "reload"` (veya daha önce onaylanmış bir yeniden yükleme yalnızca izleyici mutabakatını bekliyorsa `"adopt"`) ile birlikte 64 karakterlik bir SHA-256 `digest` döndürür. `--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme OpenResty yapılandırmasını test eder, `~/.omnitron/gateway-reloads/<container-id>/checkout.json` altında özel bir niyet alındısı kaydeder, bir adet `HUP` sinyali gönderir, aynı ana süreç (master) altında yeni çalışanların (worker) yerini almasını bekler ve kaydedilen başlatma onayını yalnızca `launch` değeri `renew` olduğunda yeniler. Onay sırasında RPC onay bildirimi kaybolursa CLI `outcome: "unknown"` ile sıfır olmayan bir çıkış koduyla sonlanır ve otomatik olarak yeniden denemez; başka bir işlem yapmadan önce yığını inceleyin ve önizlemeyi tekrar çalıştırın.

Devre dışı bırakılmış bir yerel yığın için, mevcut tamamlanmış `--keep-infrastructure` durdurmasıyla birlikte `--retained-stop <uuid>` kullanın (etkin bir altyapı izleyicisinin çalışmadığı soğuk bir ağ geçidi durdurması, `stack stop --keep-infrastructure --dry-run` çıktısında `coldGateway: true` ayarlar ve `retainedGatewaySha256` değerini kaydederek bağımsız envanter onayı ile açık bir `--review <digest>` gerektirir). `--revalidate` ve `--retained-stop` birbirini dışlar ve `--retained-stop` küçük harfli bir v4 UUID olmalıdır. Korunan her konteyner kimliğini, başlangıç zamanını ve Lua karma değerini (hash) kontrol edin. `--review <digest>` eklerken aynı işlemeleri ve durdurma UUID'sini koruyun. Önizleme ve onay `savedStart: null` ve `launch: "separate-review-required"` bildirir. Uygulamalar durdurulmuş kalır. Ağ geçidi alındısı bir SDK, yedekleme veya veritabanı geçişi için yetki vermez.

### Korunan altyapıyla yeniden başlatma {#restart-with-preserved-infrastructure}

Korunan bir sürüm için, yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenen durdurmanın ardından, tam olarak o başlatma için döndürülen özeti kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması sürüm kabulünü ve yerel altyapı kanıtlarını yeniden kontrol eder. Sağlama, kurulum, geçiş, statik yükleme ve ortam sağlama adımlarını atlar; bir uyuşmazlık durumunda başlatmayı reddeder. Bir çalışma zamanı veya kurulu yol değişikliği önceki özeti geçersiz kılarak yeni bir inceleme gerektirebilir.

`stack stop --keep-infrastructure` koruma ilkesini kalıcı olarak seçer. Düz bir başlatma veya otomatik başlatma bunu sessizce mutabakat (reconciliation) ile değiştiremez. Açıkça belirtilen `--infrastructure reconcile`, ayrı olarak incelenen bir sağlama, kurulum ve geçiş işlemidir. Sorumluluk sınırı için bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console'da **Stacks → Diagnose** altında görünür. JSON çıktısı `checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred` kapsamını içerir. Çıkış kodu `0`, ön koşul kontrollerinin (muhtemelen planlanan oluşturma/indirmelerle birlikte) geçtiği anlamına gelir; `1`, engelleyicilerin bulunduğunu; `2`, kanıtların eksik olduğunu veya isteğin başarısız olduğunu gösterir. Başarılı bir ön koşul kontrolü veritabanı geçişlerini veya uygulama başlatmasını sertifikalandırmaz. Herhangi bir sağlama veya geçiş gerçekleştirilmez.

Yerel Docker kontrolleri bildirilen konteyner sahipliğini, belirtim değişikliklerini, sağlığı, imaj ve adlandırılmış birim kullanılabilirliğini, bind mount'ları ve ana makine port çakışmalarını içerir. Uzak hedef ana makine kontrolleri açıkça eksik kalır; `infra inspect` ve `node check` tamamlayıcı kanıt sağlar. Proje yapılandırması, arka plan programının (daemon) yüklenmiş yapılandırmasıdır; proje yapılandırma dosyalarını düzenledikten sonra bunu yeniden yükleyin.

### Durdurulmuş bir yığını incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Neyi belirlediği |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Nitelikli derleme makinesinde taşınabilir dağıtım bildirimlerini yakalayın. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana makine yapılandırmasını ve birim özetlerini (digest) okuyun. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu bir özel yapılandırmayı tasdikleyin (attest) ve Linux alıcısında kısa ömürlü pasif bir kuruluma yetki verin. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini (ticket) kullanarak incelenmiş ana makine yapılandırmalarını kurun. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış (salted) parmak izlerini kullanarak verilen Monero ana ağ alt adreslerini bir cüzdanla karşılaştırarak kontrol edin. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Durdurulmuş bir yığının sürümünü ve alıcısını inceleyin. Döndürülen özeti `--review` parametresine geçirmek bu yerleşimi kaydeder (onaylamak `stack confirm-start --journal-run <ids...>` ile başlatır). |

Bir yerleşim kararı hedefi tanımlar. Başlatmanın ardından çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch` bir uygulama için kaynak gözlemini kontrol eder. Kaydını incelemek için `omnitron watch status <app>`, süreç çalışırken kaydı bekletmek için `omnitron watch suspend <app>` ve sonraki değişiklikler için bu kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` komutunu kullanın.

Bu komutlar bir `[app]` argümanı alır. Uygulama belirtilmediğinde yönetilen **tüm** uygulamalar üzerinde çalışırlar.

`start`, `stop` ve `restart` yalnızca metin çıktısı üretir ve bir eylem başlatmadan önce `--json` ile `OMNITRON_OUTPUT=json` seçeneklerini reddeder. Ortaya çıkan uygulama durumunu yapılandırılmış biçimde gözlemlemek için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Adı verilen uygulamayı çalışan daemon üzerinden başlatır. Filo genelinde başlatma, durdurulmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçili uygulamaları durdurur. Zorla durdurma istemek için `--force` geçin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Adı verilen gözetimli uygulamayı alt süreçleri tek tek yenileyerek yeniden yükler. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam bir yeniden başlatma tetikler. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam uygulama adı kullanın. Mevcut bir uygulama, proje yeniden yüklendikten sonra dahil olmak üzere kayıtlı başlatma tanımını kullanır. İki yığının paylaştığı kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tanıtıcı eksik olduğunda başlatma ve yeniden başlatma işlemleri eşleşen proje ve yığından bir bildirim kabul eder. Adlandırılmış bir başlatma daemon'a ulaşamazsa hata ile sonlanır. Daemon'ı `omnitron up` ile başlatmak yapılandırılmış yığınları da başlatabilir. Yönetilen her uygulamaya hitap etmek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. Daemon erişilemez mesajı veya kesilen bir bağlantı sonrasında körü körüne yeniden denemek yerine gözlemlenen uygulama durumunu her zaman `omnitron list --json` ile doğrulayın. Açık bir daemon kapatması için `omnitron down` kullanın.

Adlandırılmış bir `stop` mevcut süreç grubunu kontrol eder; etkin bir yığında uygulama dışlamasını kalıcı hale **getirmez**. Sonraki bir yığın başlatması veya önyükleme kurtarması bu uygulamayı yeniden başlatabilir. Başarılı bir durdurma alındısını, bir portun veya iş yükü kimliğinin yerine geçecek bir süreç için kullanılabilir kalacağının garantisi olarak kullanmayın. `stack stop` **tüm yığın** için kalıcı niyet kaydeder; kardeşleri etkin kalırken tek bir uygulamayı dışlamanın yerine geçmez. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) daha alt düzeydeki çiti sağlar ancak herkese açık uygulama bazlı yaşam döngüsü henüz bu garantiyi sunmaz.

## Bilgi {#information}

| Komut | Etki |
| ------- | ------ |
| `omnitron list` (takma ad `ls`) | Uygulama başına bir satır, ardından topoloji süreci başına bir satır |
| `omnitron status` | Daemon genelinde özet (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenen ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç yapılandırması yazar. Mevcut bir yapılandırmanın üzerine yazmak için onay veya açık `--force` gerekir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için çerçeve bildirimlerini ve yapılandırmayı önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` çıkış durumuyla sonlanır. Etkileşimsiz değiştirme `--force` gerektirir. Omnitron 0.4.15 sürümünden itibaren `--automation`, `--database` ve `--service` yeni bir [proje başlangıcı](./projects.md#choose-a-project) için bağımsız yetenekler seçer. Mevcut çalışma alanları için [kayıt rehberini](./projects.md#bring-an-existing-project) izleyin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır uygulamanın süreç topolojisinin bir girdisidir ve sütunlarından ikisi tek bir sayının ifade edemeyeceği bilgiler verir.

Bir havuz girdisi — `instances > 1` bildiren bir girdi — birden fazla süreç çalıştırır ve satır bunlardan birinin PID'sini yazdırır; bu nedenle canlı çalışan sayısını da yazdırır: `transform (worker) ×2`. Bu sayı topolojinin bildirdiğinden saptığında sarı renkte `×1/2` olarak gösterilir; `doctor` aynı sapmayı bir bulgu olarak raporlar.

`RST`, o satırın yeniden başlatmalarını sayan bir mekanizma olmadığında `0` değil `-` gösterir. Gözetmen her alt süreç için bir yeniden başlatma sayısı tutar ve bir havuz gözetmen alt süreci değildir; bu yüzden bir havuz satırı için doğru yanıt izlenmediğidir. `0`, "hiç yeniden başlatılmadı" ile "sayılmadı" durumlarının aynı görünmesine yol açardı.

`UPTIME`, uygulamanın değil, satırın PID'sini yazdırdığı sürecin çalışma süresidir. Bir haftadır ayakta olan bir uygulamanın altında bir saat önce yeniden başlatılan bir alt süreç bir saat gösterir.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Komut, Console **System** ile aynı sınırlı toplayıcıları kullanır. Adlandırılmış bir düğüm kimliği doğrulanmış ağ örgüsü üzerinden sorgulanır. JSON, hedefi, toplama zamanlamasını, bütünlüğü ve tam anlık görüntüyü içerir. Toplayıcı bazlı hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; erişilemeyen, bayat veya kısmi bir okumayı ya da çok ileride olan bir ana bilgisayar saatini belirtir. JSON yine de başarılı olan her ölçümü içerir.

Bir yığın başlatması da sonucunu JSON olarak sunar. `outcome: "confirmed"` için çalışan bir yığın, bildirilen her uygulamanın çevrimiçi olması ve eksik altyapı ya da düğüm bulunmaması gerekir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Yerleşik mod bağımsız sahip ve arka uç koruyucu servisleri kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip arızası sınırları için [arka uç değiştirme](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri takip eder. Daemon'ın kendi günlüğünü okumak için `[app]` argümanını atlayın.

| Seçenek | Etki |
| ------ | ------ |
| `-f, --follow` | Yeni girdileri akış olarak izler |
| `-n, --lines <N>` | Son N girdiyi gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için minimum önem düzeyi. Tam eşleşme için `unknown` veya uygulama tanımlı bir düzey kullanın. |
| `-g, --grep <pattern>` | Mesaj düzenli ifadesine (regex) göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışıyken otomatik geri dönüş) |
| `--node <name-or-id>` | Kayıtlı tek bir uzak düğümden çoğaltılmış kayıtları okur; hiçbir zaman yerel dosyalara geri dönmez |

Üretim ortamı tanılamaları için tam uygulama tanıtıcısını kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node` kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik önekini çözer ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file` birbirini dışlar. Yerel makine için `--node` seçeneğini atlayın. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Süreç bazlı canlı durumu, CPU'yu, RSS belleği ve yeniden başlatma sayılarını gösteren etkileşimli terminal panosu. Çıkmak için `q` tuşuna basın; `--json` seçeneğini reddeder.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden elde edilen bileşik daemon ve uygulama sağlık raporu. Tam daemon özeti için `[app]` argümanını atlayın; `--json` seçeneğini destekler ve genel durum bozulmuş veya sağlıksız olduğunda sıfır olmayan çıkış koduyla sonlanır.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Güncel CPU, bellek, gecikme, RPC sayaçları ve metrik depolama onayının (`storage.status`) anlık görüntüsü. `--json` seçeneğini destekler.

| Seçenek | Etki |
| --- | --- |
| `--local-postgres-waits` | Yerel kontrol düzlemi PostgreSQL profilini kullanarak toplu beklemeleri ve tablo sayaçlarını inceler |

### `omnitron telemetry reset` {#telemetry-reset}

Yöneticiler metrikleri ve operasyonel günlükleri CLI veya Console üzerinden ayrı ayrı sıfırlayabilir.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Yöneticiler seçilen geçmişin boyutunu `--dry-run` (varsayılan) ile önizleyebilir. `--scope`; `metrics`, `logs` veya `both` değerlerini kabul eder. `--review` ve `--receipt` küçük harfli bir v4 UUID gerektirir ve birbirleriyle ya da `--dry-run` ile birlikte kullanılamaz; yinelenen `--scope`, `--review` veya `--receipt` bayrakları ve fazla konumsal argümanlar reddedilir. Sıfırlama işlemi, denetleyicinin PostgreSQL veritabanındaki (`public.metrics_samples` ve/veya `public.logs`) tüm uygulamalar için senkronize edilmiş kopyalar dahil bu geçmişi kalıcı olarak siler. Denetim kayıtları, senkronizasyon alındıları, günlük dosyaları, yedekler ve uzak veritabanları bozulmadan kalır. Sıfırlamadan sonra kuyruğa alınmış veya yeni girdiler görünebilir.

İki dakika içinde aynı oturum ve kapsamda `--review <uuid>` ile bir kez onaylayın. Başlangıç öncesi doğrulama hataları `outcome: "not-started"` bildirir. Onay yanıtı kaybolursa CLI `1` çıkış durumuyla sonlanır ve `{ scope, outcome: "unknown", receiptCommand }` döndürür; sıfırlamayı tekrarlamak yerine aynı kapsamla `--receipt <uuid>` seçeneğini inceleyin.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, beyan edilen hazırlık durumunu ve HTTP/TCP erişilebilirliğini kontrol eder. Canlı bir süreç veya HTTP 200 yanıtı, başarısız olmuş bir uygulama kontrolünü geçersiz kılamaz. Uygulama adı verilmediğinde her yerel uygulamayı ve beyan edilen yığın altyapısını kapsar.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` kullanın. Herhangi bir kontrol bozulmuş veya sağlıksız olduğunda hem okunabilir metin hem de JSON modu çıkış kodu 1 ile sonlanır; JSON çıktısı tekil kontrolleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Henüz kayıt defterinde izlenmeyen Omnitron yönetimli süreçleri ve konteynerleri ortaya çıkarmak için `OmnitronDiscovery.scanAll` üzerinden yerel Docker konteynerlerini ve kayıtlı SSH ana bilgisayarlarını tarar. Mevcut bir filoyu devralırken kullanışlıdır.

## Ölçeklendirme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir önyükleme (bootstrap) uygulamasında beyan edilen bir süreç havuzunu yeniden boyutlandırır. Süreç adı zorunludur; klasik uygulamalar ve tekil (singleton) süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tam sayı olmalıdır. Sabit bir havuz, 1'den yapılandırılmış `maxInstances` değerine kadar (bir maksimum yapılandırılmadığında beyan edilen boyut) değer kabul eder. Otomatik bir havuz, beyan edilen başlangıç boyutunu minimum olarak korur ve yapılandırılmış maksimumu ya da belirtilmediğinde başlangıç boyutunun dört katını kullanır.

Bu işlem yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını yeniden yazmaz; yeniden başlatma beyan edilen boyutu geri yükler ve otomatik ölçeklendirme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını bildirir. Ajanlar için `omnitron --json scale <app> <count> --process <name>`, isteği, gözlemi ve `lifetime: "until-restart"` değerini döndürür. İletilen bir istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa yeniden denemeden önce bu havuzu inceleyin.

Sahibin `processPoolResize@1` yeteneğini duyurması gerekir. Daha eski bir sahip, uygulamayı değiştirmeden isteği reddeder. Yalnızca arka ucu güncellemek bu yeteneği çalışan bir sahibe eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulum üzerinde tek bir tarama gerçekleştirir; sorunları,
onları tanımlayan kanıtlarla ve düzelten komutla birlikte raporlar.

Veritabanını daemon üzerinden değil doğrudan okur; çünkü şeması
kaybolmuş bir daemon bile RPC çağrılarına sorunsuz yanıt vermeye devam
edebilir.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar;
dolayısıyla bu tablo çıktıda kullanılan listenin aynısıdır:

| Alan | Neye bakar |
| ---- | ---------- |
| `daemon` | Yanıt verip vermediği, ne kadar hızlı olduğu, yakın zamanda yeniden başlayıp başlamadığı, metrikleri toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ve alt süreçleri ile talep ettikleri portlara karşılık yanıt verdikleri portlar |
| `disk` | Örnek dosya sistemindeki boş alan ve Linux RAID veya NVMe sağlığı. [Depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerleri, sağlık durumları, yayımlanan portları ve stack'ten ayrılmış konteynerler |
| `db` | Erişilebilirlik, daemon'ın ihtiyaç duyduğu tablolar, bekleyen migrasyonlar ve `public.logs` ile `public.metrics_samples` tablolarındaki boyut/şişkinlik (en eski satır yaşı ve `omnitron telemetry reset --scope <metrics\|logs> --dry-run` komutunu önizleme yönlendirmesi dahil) |
| `build` | Derleme çıktısından daha yeni kaynaklar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski bir daemon |
| `webapp` | Konsolun sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşmadığı |
| `logs` | Günün hatalarına tek bir mesajın hakim olması; tek bir mesaj öne çıkmazken tekrarların baskın olması; iki kez saklanan satırlar; sınırsız biçimde yeniden denenen bir işlem |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek ölçümünün gelip gelmediği |
| `project` | Kayıtlı her projenin daemon yerine dosyadan okunan yapılandırması |
| `auth` | Kimlik bilgisi olmadan hangi RPC metotlarının yanıt verdiği ve daemon'a bu ana bilgisayar dışından erişilip erişilemediği |
| `doctor` | Kendi başına başarısız olan bir kontrol; böylece hiçbir boşluk sessiz kalmaz |

| Seçenek | Etki |
| ------- | ---- |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |

Herhangi bir bulgunun önem derecesi `error` olduğunda çıkış kodu `1`
olur; bu sayede bir CI kapısı olarak kullanılabilir.

**"Sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir kontrol,
çalıştırılıp hiçbir şey bulamayan bir kontrolden ayrı olarak raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı kendisiyle birlikte beş kontrolü, yanıt
vermeyen bir daemon ise yedi kontrolü devre dışı bırakır. Bu bölüm
olmasaydı, sessiz bir boşluk ile temiz bir sonuç aynı şekilde
yazdırılırdı ve bu durum operatörü tamamen zıt yönlere yönlendirirdi.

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

`ok` "hiçbir şey bulunamadı" anlamına gelir; `complete` ise "her şey
incelendi" demektir. Yalnızca `ok` değerini okuyan bir kontrol kapısı,
sağlıklı bir kurulumu incelenmemiş bir kurulumdan ayırt edemez.

Bulgular kararlı bir `id` taşır — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` ve benzerleri. Bir `skipped` girdisi,
kontrolün raporlayacağı id'yi veya bir kontrolün birden fazla bulgu
bildirdiği durumlarda `prefix.*` biçimini adlandırır.

`project.config-unloadable` bulgusunu ihtiyacınız olmadan önce bilmenizde
yarar vardır: daemon, yükleyemediği bir yapılandırmayla uygulamasız
başlamak yerine başlatmayı reddeder; bu nedenle bu bulgu, söz konusu
projenin dizininde başarısız olan bir `omnitron up` komutunun size
söyleyeceği şeyin aynısıdır. Kontrol, daemon'a sormak yerine dosyaları
doğrudan okur; çünkü saatler önce yüklediği bir yapılandırmayı tutan
daemon, dosyanın o zamandan beri düzenlenip düzenlenmediğini size
söyleyemez.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derinlemesine tanılama — sunulan servisler, bellek
dökümü, bekleyen istekler.

| Seçenek | Etki |
| ------- | ---- |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafiğini oluşturur |
| `--format <mermaid|dot|json>` | Grafik biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafiği tek bir token ve kapanışı (closure) ile sınırlar |
| `--direction <ancestors|descendants|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulama üzerinde bir RPC metodu çağırır:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON'a benziyorsa JSON olarak, aksi halde dize (string)
olarak ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulama için çözümlenmiş ortam değişkenlerini (proje, stack ve
uygulama bazlı geçersiz kılmalar birleştirildikten sonra) gizli değerler
varsayılan olarak sansürlenmiş biçimde gösterir. `--json` seçeneğini
destekler.

| Seçenek | Etki |
| ------- | ---- |
| `--reveal` | Gizli değerleri açık metin olarak gösterir (yalnızca `admin`; `OmnitronDaemon.revealEnv` çağrısı yapar ve denetim izine bir kayıt ekler) |

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç kontrollerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ----- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Uzak düğüm kaydeder (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı kaldırır |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias>` | Çalışan rolleri, sahip (owner) gözlemlerini ve uygulama süreçlerini inceler |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde toplu görünüm sunar.

| Komut | Etki |
| ----- | ---- |
| `omnitron fleet status` | Filo genelindeki durum |
| `omnitron fleet health` | Filo genelindeki sağlık durumu |
| `omnitron fleet metrics` | Filo genelindeki toplu metrikler |

Kayıtlı bir Linux sistemi için [dağıtım ve geçiş](./cluster.md#linux-system-delivery) adımlarını izleyin.
Uygulama varlıkları için [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway) bölümüne bakın.

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ----- | ---- |
| `omnitron cluster status` | Onaylanmış yetki, neden, kiralama (lease) güncelliği, epoch ve alıcıya göre sınırlandırılmış (recipient-fenced) işlemler. `--json` destekler |
| `omnitron cluster step-down` | Yönetici olarak mevcut kiralamayı (lease) serbest bırakır |

Küme işlemleri, daemon yapılandırmasında `cluster.enabled: true` ayarını
gerektirir.

## Gizli veriler (durağan halde şifreli) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ----- | ---- |
| `omnitron secret set <key>` | Gizli terminal girişi veya stdin kullanarak bir gizli veri saklar |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girişi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli veriyi okur |
| `omnitron secret list` | Tüm anahtarları listeler (değerler gizlidir) |
| `omnitron secret delete <key>` | Bir gizli veriyi siler |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [Sınırlandırılmış JSON-RPC sağlık kontrolleri](./infrastructure.md#bounded-jsonrpc-probes) için tek bir kasa JSON gizli verisinden `{ "user", "password" }` atomik olarak `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0700` içinde `0600`) dosyasını oluşturur veya döndürür |

`secret sync-probe-netrc` seçili etkin yerel denetleyiciye bağlanır,
bir kasa okuması gerçekleştirir, `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) adını ve
yazdırılabilir ASCII kimlik bilgisi belirteçlerini doğrular (`user` içinde `"`,
`#`, `\` ve `:` karakterlerini reddeder), eşzamanlı yazıcıları `0700` izinli bir
`.{name}.pending` hazırlık dizini aracılığıyla sıralar, dosyayı ve üst dizini
`fsync` ile diske yazar ve `health.netrc` dosyasını atomik olarak yerine yeniden
adlandırır. Sembolik bağlantıları, sabit bağlantıları, yönetilmeyen dosyaları,
hatalı dosya modlarını/UID'lerini veya 4096 bayttan büyük boyutları reddeder;
yarıda kesilen bir yazıcı, operatör çıkışı doğrulayıp hazırlık dizinini
temizleyene kadar yeni senkronizasyonları engelleyen bir `.{name}.pending`
bırakır. Dosyayı doğrudan bağlamak yerine üst dizini konteynere salt okunur
olarak bağlayın (mount).

Daemon, şifrelenmiş bir zarfı SQLite durum deposunda saklar; eski
`~/.omnitron/secrets.enc` dosyası yalnızca eski sürümden geçiş kaynağıdır.
Çalışan bir daemon, kasaya yapılan yazma işlemlerinin sahibidir. Reddedilen bir
RPC yazma işlemi hiçbir zaman dosyalarını doğrudan değiştirmeye geri dönmez.

Değeri terminalde yankısız (echo olmadan) girmek için boş bırakın veya stdin
üzerinden güvenli bir kaynaktan besleyin. Girdi 64 KiB ile sınırlandırılmıştır;
sondaki tek bir LF veya CRLF karakteri kaldırılır. Boş girdi ve çakışan
konumsal/`--stdin` kaynakları reddedilir. Konumsal değerler uyumluluğunu korur
ancak kabuk geçmişi ve süreç argümanları bunları açığa çıkarabileceği için bir
uyarı üretir. `secret get` değeri kasıtlı olarak yazdırır; yalnızca bu çıktının
amaçlandığı durumlarda kullanın.

Referansları proje yapılandırmasında tutun; örneğin
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referanslar
değeri hangi uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak dosyalara,
ön yüz paketlerine veya komut argümanlarına koymayın. Durağan halde şifreleme;
kasa parolasını, durum yedeklerini ve ana bilgisayar hesabını koruma ihtiyacını
ortadan kaldırmaz.

Uzak dağıtım, kimlik bilgilerini komut argümanlarına gömmek yerine çözümlenmiş
yapılandırmayı ve migrasyon ortamını Xec'in SSH stdin kanalı üzerinden gönderir.
Mevcut dağıtım kiralaması (lease) bu işlemleri sınırlandırmaya devam eder. Düğüm
yapılandırması, uygulamaların denetleyiciden bağımsız olarak yeniden
başlatılabilmesi için özel dosyalarda (0600) somutlaştırılır; o ana bilgisayarın
bir yöneticisi bu dosyaları okuyabilir. Migrasyon çıktısı ortak tanılama
sansürleyicisini kullanır, ancak uygulamalar yine de gizli değerleri doğrudan
yazdırmaktan kaçınmalıdır. Başarısız olan veya yarıda kesilen migrasyonlar
otomatik olarak yeniden denenmez: tekrar çalıştırıp çalıştırmamaya karar vermeden
önce kayıt defterlerini (ledger) inceleyin.

## Dağıtım {#deployment}

### Proje dağıtımı — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` komutu, ya kayıtlı tek adımlı bir dağıtım hattını
(`OMNITRON_DEPLOYMENT_TARGET` ile karşılaştırılarak denetlenir — bkz.
[Dağıtım makbuzunu doğrulama](./releases.md#deployment-target)) ya da yerel,
gözden geçirilmiş bir değişmez sürüm (immutable release) değişimini yürütür:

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

Derlenmiş bir sürümü doğrudan `omnitron stack start <project> <stack> --release <id>`
komutuyla da dağıtabilir veya geri alabilirsiniz. Önceki bir sürüme dönmek için
önceki kimlikle aynı gözden geçirilmiş iş akışı kullanılır. Yerel bir stack için
bkz. [Yerel stack sabitleme](./releases.md#pin-a-local-stack).

`omnitron deploy app` ve `omnitron rollback` komutları korunmuş retler (retained
refusals) olarak kalır: eski uygulama bazlı yolları ne istenen bir sürümü
kurabildiği ne de daha önceki bir yapıtı geri yükleyebildiği için uygulamaları
değiştirmeden sıfır dışı çıkış koduyla sonlanırlar. İlgili RPC mutasyonları da
veritabanı veya süreç değişikliği yapılmadan önce reddedilir.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapıtını göndermeden veya başlatmadan derler. Kaynak commit'leri,
bildirimler (manifest) ve kapılarla birlikte bir sürüm derlemek için
`omnitron release build` kullanın.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Bu makinedeki her Tor konteyneri için Tor gizli servis (hidden-service) onion
adreslerini gösterir veya çıktıyı tek bir `[project]` ve `[stack]` ile daraltır.
Genel `--json` seçeneğini destekler.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Altyapı {#infrastructure}

Her uygulamanın `omnitronConfig.infrastructure` yapılandırmasına göre sağlanan altyapı konteynerlerini (Postgres / Redis / MinIO / özel) yönetin.

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapı servislerini sağlar ve başlatır |
| `omnitron infra down` | Geçerli bağımsız (standalone) yapılandırmaya ait konteynerleri kaldırır ve birimlerini (volume) korur. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana bilgisayarı inceler veya kayıtlı bir yığını çözümleyerek yerel konteynerlerini ya da uzak düğüm başına gözlemlerini gösterir. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya tek seferlik SQL çalıştırır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçili veritabanında bir Redis komutu çalıştırır. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` ile kayıtlı yığın sahibi (`OmnitronProject`) üzerinden migrasyonları gözden geçirir (`--dry-run`), çalıştırır (`--keep-infrastructure` ile uygulamaları durdurduktan sonra `--review` + `--request-id`) veya inceler (`--status`). Bağımsız bir ekosistemde `--stack` olmadan, çalışma alanı `pnpm run migrate` betiklerini bağımlılık sırasına göre çalıştırır. Bkz. [Veritabanı migrasyonları](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Mevcut birimlerini (volume) kullanarak sahip olunan konteynerleri yeniden oluşturur. |

Doğrudan altyapı değişiklikleri bağımsız (standalone) bir kurulum gerektirir. Adlandırılmış yığınlar tanımlayan projelerde, konteynerleri sağlamak veya kaldırmak için proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü aracılığıyla kabul (admission) gerektirir. Doğrudan konteyner işlemleri sahipliği doğrular ve kaldırmadan önce gözlemlenen Docker kimliğini kullanır.

## Pipeline'lar (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafiğini çevrimdışı olarak doğrular |
| `omnitron pipeline list` | Tüm pipeline'ları listeler |
| `omnitron pipeline show <id>` | Bir tanımı ve geçerli revizyonunu inceler |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturur veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştirir |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Kararlı ve gözden geçirilmiş bir isteği çalıştırmadan kalıcı olarak kaydeder |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Hazırlanmış bir isteği tek seferlik sahiplenir ve başlatır |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tamamlanan işi yeniden yürütmeden gözden geçirilmiş bir denetim noktasından (checkpoint) devam eder |
| `omnitron pipeline reconcile <runId>` | Yeni iş göndermeden uzak başlatma alındılarını (launch receipt) inceler |
| `omnitron pipeline run <id> [--params-file <file>]` | Geçerli revizyonu okur ve çalıştırılmak üzere gönderir |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Adımları, denemeleri, durumu, saklanan çıktıyı ve isteğe bağlı kabuk alındısı (shell receipt) doğrulamasını inceler |
| `omnitron pipeline cancel <runId>` | İptal talebinde bulunur ve sahip olunan yürütmeyi bekler |

Tüm pipeline RPC yöntemleri `admin` gerektirir. Parametreler kaynak ikamesi değil, veridir. Başarısız olan, iptal edilen ve kesintiye uğrayan çalıştırmalar sıfır olmayan bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışı için bkz. [Xec otomasyonu](./automation.md).

## Yedeklemeler {#backups}

| Komut | Etki |
| ----- | ---- |
| `omnitron backup create [database]` | Tek bir veritabanını veya argüman verilmezse yerel olarak sağlanmış her yığın veritabanını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Tek bir bucket'ın mevcut nesne içeriğini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Bir yığının onion kimliğini yakalar |
| `omnitron backup full` | Bu konaktaki yığın veritabanlarını, bildirilen MinIO bucket'larını, Tor anahtarlarını ve daemon durumunu tarar |
| `omnitron backup list` | Yedekleri ID, yığın, hedef ve bucket bilgileriyle listeler |
| `omnitron backup restore <id>` | Kayıtlı kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Tek bir veritabanını, `all` veritabanlarını veya bir `full` geçişi zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, son sonuçlarını ve sonraki çalışma zamanlarını gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Yinelenen bir `all` veya `full` geçişinden tek bir yerel veritabanını çıkarmak için zamanlamanın sahibi olan daemon üzerinde bir [zamanlanmış veritabanı hariç tutma](./configuration.md#scheduled-database-exclusions) yapılandırın. `omnitron backup schedules` yalnızca manuel yedeklemeye uygun veritabanlarını belirtir. JSON çıktısı, yüklenen `scheduledDatabaseExclusions` listesini ve her geçişin `excludedDatabases` bilgisini içerir. Manuel olarak çalıştırılan `omnitron backup create catalog/dev/cache` komutu seçilen veritabanını yine de yakalar.

Kaynak yedeklemeleri için proje ve yığını açıkça belirtin. Uygulama yazıcıları durdurulmuşken korunan altyapı adreslenebilir kalır. Daemon, konteyner sahipliğini doğrular ve değişmez ID'sini kullanır. Arşiv dizini proje, yığın ve bucket bilgisini kaydeder; geri yükleme işlemi başka bir yığın seçmek yerine erişilemeyen bir kaynağı reddeder. Kaynak üst verisi olmayan eski arşivler tam olarak bir uygun yerel hedef gerektirir. Eski nesne arşivleri `storage` bucket'ını ifade eder.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme işlemleri yönetici yetkisi gerektirir. CLI ve Console istemcileri `OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`, `{ project, stack, kind: 'storage-objects', bucket }` veya `{ project, stack, kind: 'tor-keys' }` kabul eder.

Bir `full` geçişi, bildirilmemiş bucket envanterleri ve hatalar dahil olmak üzere her hedefi bağımsız olarak raporlar. Alıcı daemon üzerinde sağlanmış kaynakları kapsar; uzak daemon'larla otomatik olarak iletişime geçmez. MinIO bucket envanteri yığının bildirilen `buckets` tanımından gelir. Açık artifact yakalama işlemi aynı sağlanmış hizmetteki başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme ardışık düzeni üzerinden aktarılır. Her işlem özel bir kimlik bilgisi dizinine sahip olur; kimlik bilgileri konak komut argümanlarında yer almaz. Bir anlık görüntü yalnızca aktarım ve arşiv doğrulaması tamamlandıktan sonra yayımlanır. Kopyalama sırasındaki envanter değişiklikleri, desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde çakışan adlar açık bir hataya yol açar.

Bu nesne arşivleri S3 sürüm geçmişini, politikaları, nesne üst verilerini veya etiketleri değil, yalnızca mevcut baytları korur. Tam geçiş, hizmetler arasında atomik bir anlık görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları duraklatın. Geri yükleme işlemi arşivlenen anahtarların üzerine yazar, diğer anahtarlara dokunmaz ve mevcut bir bucket gerektirir. Geri yükleme kesintiye uğrarsa yazıcıları yeniden başlatmadan önce hedefi uzlaştırın.

Veritabanı dökümleri, yerel süreç, sıkıştırma, dosya yazma işlemleri ve yayımlama için özel bir hazırlık dosyası ve tek bir süre sınırı kullanır. Varsayılan veritabanı aktarım bütçesi döküm veya geri yükleme başına 30 dakikadır. Bunu [veritabanı yedekleme politikası](./configuration.md#database-backup-policy) bölümünde açıklandığı gibi her daemon üzerinde yapılandırın. Hedef münhasıran oluşturulur; mevcut bir dosyanın üzerine asla yazılmaz. Başarılı bir yayımlama onaylanmadan önce dosya içerikleri ve kapsayan dizin diske senkronize edilir. Yayımlama veya dizinleme onaylanamazsa eksiksiz hedef korunur ve hata mesajı dosyayı ve belirsizliği belirtir. İşlemi tekrarlamadan önce söz konusu yolu ve yedekleme dizinini inceleyin.

Geçmiş `.meta.json` kayıtları, yalnızca SQLite dizini aynı kimliği ve üst veriyi kalıcı olarak onayladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt veya başarısız dosya silme işlemi, daha sonra yeniden denenmek üzere kaynağı korur. Bu mekanizma dizini korur; bir arşivin uygulamasının verilerini geri yükleyebileceğini doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfırdan farklı bir CLI çıkış kodu döndürür. Geri yükleme ve zamanlama değişiklikleri olumlu bir onay gerektirir. Okuma komutları eksik tanılama verilerini boş bir dizinden ayırt eder ve hiç yedek ya da zamanlama olmadığında bile kapsanmayan yığınları göstermeye devam eder. Önceden başarısız olmuş bir zamanlanmış geçiş, diğer açılardan başarılı olan bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında geçerli veritabanı aktarım bütçesini raporlar; `--json` aynı tanılama verilerini döndürür. Süresi dolan bir bütçe başarısız bir işlemdir, hiçbir zaman başarılı bir kısmi yedek değildir. PostgreSQL geri yüklemeleri kişisel `psql` başlangıç dosyalarını yoksayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de bir zaman aşımı hedefe zaten uygulanmış ifadeleri geri alır: geri yükleme tek bir işlem değildir. Yeniden geri yükleme yapmaya veya başka bir yolla kurtarmaya karar vermeden önce yazıcıları durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin sonlanması, konteyner içindeki komutunun durduğunu kanıtlamaz. Ardışık düzen, sonlandırma iddiasında bulunmak yerine çözülmemiş temizliği raporlar. Veritabanı bütçesi bu daemon üzerindeki her PostgreSQL dökümü veya geri yüklemesi için geçerlidir; S3 aktarımları ve Tor arşivleri ayrı sınırlara sahiptir. Veritabanı bazında geçersiz kılmalar ve doğrulanmış konteyner içi exec sonlandırması uygulanmamıştır.

### Tek bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.** Bu komutlar mevcut `OmnitronBackups` işlem sözleşmesini sunar. Denetleyici ile aynı makbuzları kullanırlar; ayrı bir CLI iş kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` tamamlanmamış yedekleme ve geri yükleme girişimlerini listeler. Tam bir UUID verildiğinde ise sonlanma geçmişi dahil olmak üzere o girişimi okur. İnceleme salt okunurdur. İptal ve uzlaştırma işlemleri yönetici yetkisi ve incelenen kesin revizyonu gerektirir. Eski bir revizyon, daha yeni bir revizyon alıp eylemi tekrarlamadan başarısız olur.

`reconcile` aynı yürütmeyi gözlemler; asla bir döküm veya geri yüklemeyi tekrarlamaz. `cancel` sahibinden söz konusu girişimi durdurmasını ister ve sınırlı süreli onayını bekler. Başarılı bir uzlaştırma **başarısız** bir yedek döndürebilir: bu durum bir arşivin oluşturulduğu anlamına değil, durdurulmuş yürütmenin doğrulandığı anlamına gelir. Tamamlanmamış veya bilinmeyen bir sonuç, JSON hatasında tam makbuz ile birlikte sıfırdan farklı bir çıkış kodu ve `BACKUP_OUTCOME_UNCONFIRMED` döndürür. İncelenmemiş bir girişim kaynak sahipliğini korur. Her iki komut da eksik bir arşivi onaylı duruma yükseltmez veya oluşturulması onaylanmamış bir konteyner ID'si uydurmaz.

`982499fb` ile derlenmiş bir arka uçta, süresi dolan bir veritabanı aktarımı `BACKUP_DEADLINE_EXCEEDED` kodunu taşır. Harekete geçmeden önce `state` alanını okuyun. `failed` makbuzu yürütmenin sona erdiğini doğrular. `unknown` makbuzu sürenin dolduğunu ve yürütmenin hâlâ uzlaştırma gerektirdiğini ifade eder. İşlem UUID'si, makbuzu aktarım aşaması ve arşiv bayt sayısıyla birlikte daemon tanılamasına bağlar. Daha eski derlemelerde, bir makbuz yalnızca `BACKUP_FAILED` bildirdiğinde eşleşen zamanlanmış geçişi veya daemon hatasını kontrol edin.

### Bilinmeyen bir yedeği inceleme {#backup-unknown-review}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.** Yürütücü uzlaştırması bir veritabanı yedeğinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı olduğunu, başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeğe izin vermek için `omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut, kimliği doğrulanmış aktörü, gerekçeyi, zaman damgasını ve incelenen revizyonu özgün makbuza kaydeder. Durumu `unknown` olarak kalır; tamamlanma kanıtı veya onaylanmış bir arşiv yoktur. Mevcut arşivler ve çözülmemiş hazırlık dosyaları bozulmadan kalır. Eski işlem ID'si tekrar çalıştırılamaz. **Yeni** bir yedek ID'si veritabanını sahiplenebilir; ancak yerel uzlaştırma eski yürütmenin durduğunu veya mevcut olmadığını doğrulayana kadar o kaynak üzerindeki geri yükleme ve diğer etkiler engellenmiş kalır. Denetleyici, girişimin sahibi olduğu veya bir çalışma zamanı devrine hazırlandığı sürece incelemeyi reddeder. `backup operations`, incelenmiş bilinmeyen girişimleri göstermeye devam eder.

Sıfır çıkış durumu yalnızca incelemenin kaydedildiğini doğrular. Kesintiye uğramış bir yanıtın ardından kararı daha yeni bir revizyonla tekrarlamak yerine özgün makbuzu inceleyin. İptal ve uzlaştırma kendi sonuç kontrollerini korur.

Bu RPC'den önceki bir denetleyici için `--offline` aynı işlem günlüğünü kullanır. Yönetilen tüm hizmetlerin normal yaşam döngüsü aracılığıyla durdurulmasını, kayıtlı sahibin temiz bir şekilde kapatılmasını ve yerel süreç kanıtını ve yedek incelemeyi destekleyen seçili bir çalışma zamanını gerektirir. Komut hizmetleri kendisi **durdurmaz**. Bu yolu kullanmadan önce bakım penceresini ve geri alma planını hazırlayın; uyumlu bir denetleyicide normal çevrimiçi komut herhangi bir kapatma gerektirmez.

Bir inceleme kaydedildikten sonra çalışma zamanı seçimi, arka uç değişimi ve kurtarma işlemleri, geçmişini ve geri yükleme kısıtlamasını koruyamayan bir denetleyiciyi reddeder. Uygulama sürümleri veya yürütme sahibi önceki sürümlerine dönse bile geri alma işlemi uyumlu bir arka ucu korumalıdır. Bu bir kabul kararıdır, eksik yürütme makbuzunun onarımı değildir.

Zamanlamalar daemon yeniden başlatmaları boyunca korunur; daemon kapalıyken çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama işlemleri arka uç devrini engeller. Hazırlık aşaması zamanlama kabulünü duraklatır ve iptal edilen bir devir kalıcı zamanlamaları yeniden etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de koruma altına alır. Arşiv kaldırma eşzamansızdır; böylece büyük dosyaların silinmesi RPC veya nabız sinyallerini durdurmaz. Tek bir arşivin geri yüklenmesi ve silinmesi sıralı hale getirilir; bağımsız arşivler bağımsız kalır. Bir silme işlemi yalnızca dosyaları ve dizin girdisi kaldırıldıktan sonra onaylanır. Hata durumunda yeniden denemeden önce bildirilen ID'yi inceleyin: dizin tamamlanmamış temizliği korurken dosyalar zaten silinmiş olabilir. Listeleme işlemi bu silmeyi hiçbir zaman örtük olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ----- | ---- |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir dağıtımı ölçeklendirir |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel / sanal makineleri kaydedin.
`remote daemons` kavramından farklıdır — düğümler, bir daemon çalıştırıyor
olabilecek veya olmayabilecek SSH hedefleridir.

| Komut | Etki |
| ------- | ------ |
| `omnitron node list` (takma ad `ls`) | Kayıtlı düğümler ve son gözlemlenen bağlantı durumu. `--json`, `data.nodes` içinde tam kimlikleri döndürür. |
| `omnitron node add ...` | Bir düğüm kaydeder (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü günceller |
| `omnitron node remove <id>` (takma ad `rm`) | Bir düğümü kaldırır |
| `omnitron node check [id]` | Bağlantı denetimi (belirtilmezse tüm düğümler için) |
| `omnitron node ssh-keys` | `~/.ssh/` içindeki kullanılabilir SSH anahtarlarını listeler |
| `omnitron node reconcile <node>` | Geçmiş doğrulanmamış metrikleri inceler; yalnızca yönetici |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir worker üzerinden [işaretli test olayını](./observability.md#alert-drill) kuyruğa alır ve doğrular. Yönetici yetkisi gerektirir. |

Filo otomasyonu için `omnitron --json node list` kullanın. Her düğüm tam kimliğini, uç noktalarını, çalışma zamanını (runtime), etiketlerini ve en güncel durumunu içerir. `null` durum, denetleyicinin henüz bir gözlemi olmadığı anlamına gelir. Aynı komut daha eski denetleyicilerle de çalışır.

Ham düğüm denetimi (`node-check`) sonuçlarını yorumlayan tarayıcı ve CLI araçları,
`@omnitron-dev/omnitron/node-check` modülünden `omnitronFinding`, `NOT_RUNNING`,
`NOT_INSTALLED` öğelerini ve `OmnitronCheck` / `OmnitronFinding` tiplerini içe
aktarabilir. Her gözlemi `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
olarak sınıflandırır; böylece SSH zaman aşımları veya bozuk çıktılar hiçbir zaman
yanlışlıkla `not-installed` ya da `not-running` olarak yorumlanmaz.

SSH anahtarı kimlik doğrulaması için düğüm kayıt defteri bir dosya referansı veya şifrelenmiş bir özel anahtar saklar. Bir düğümü okurken veya düzenlerken satır içi (inline) anahtarlar için **Kayıtlı anahtarı koru** seçeneği gösterilir. Bir düğümün ana bilgisayarını (host), portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlangıç sırasında kasaya (vault) taşınır. Kasa kullanılamıyorsa, kurtarma için özgün kimlik bilgisi korunur ve denetleyici bekleyen geçişi raporlar.

`node reconcile`, `--restore` verilmediği sürece salt okunurdur. Saklanan kaynak
örneklerini özgün zaman damgası, değer ve normalleştirilmiş etiketler üzerinden
PostgreSQL ile karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler
Titan'ın kalıcı depolama işlemi (transaction) aracılığıyla geri yüklenir. Kaynak,
kanıtı yalnızca bu işlem onaylandıktan (commit) sonra kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder;
bir sayfa en fazla 256 girdi ve 2 MiB içerir. JSON çıktısı sayıları, çözümlenmemiş
kaynak satırlarını ve bir `continuation` nesnesini içerir. Bunun `after`, `through`
ve `epoch` değerlerini `--after`, `--through` ve `--epoch` kullanarak sürdürün.
Başarısız bir onaydan sonra aynı imleci (cursor) yeniden deneyin. Tamamlanmış bir
onarımı tekrarlamak yeni örnekler oluşturmaz.

Kaynağın uzlaştırma (reconciliation) protokolünü desteklemesi gerekir. Doğrulanmamış
girdisi olmayan daha eski bir düğüm no-op (işlemsiz) olarak yanıt verir. Boşlukları
bulunan daha eski bir düğüm için uyumlu bir güncelleme veya gözden geçirilmiş bir
bakım worker'ı hazırlayın; komut sessizce SSH kodu çalıştırmaz. Bkz.
[geçmiş uzlaştırma](./cluster.md#reconcile-historical-metric-receipts).

### `omnitron node add` bayrakları {#omnitron-node-add-flags}

| Bayrak | Zorunlu | Varsayılan |
| ---- | -------- | ------- |
| `--name <name>` | evet | — |
| `--host <host>` | evet | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (veya `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Gizli terminal istemi veya bir pipe'tan okuma |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

`--ssh-secret-stdin` ile etkileşimli bir terminal maskeli bir istem gösterir: **Enter**
parolayı veya anahtar parolasını gönderir, **Ctrl+C** ise düğümde değişiklik yapmadan
iptal eder. Bir pipe EOF'a kadar okunur; sondaki tek bir LF/CRLF kaldırılırken boşluklar
korunur. Girdi 64 KiB ile sınırlıdır. Gizli bilgiler hiçbir zaman komut satırı argümanı
olarak alınmaz.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` komutunda, `--ssh-auth` açıkça değiştirmediği sürece gizli bilgi
düğümün kayıtlı kimlik doğrulama yöntemine aittir. Böylece mevcut anahtar kimlik
doğrulamalı bir düğüm, `--ssh-auth key` bayrağını tekrarlamaya gerek kalmadan bir
anahtar parolası alabilir.

## Webapp (Console arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | React + Vite paketini (bundle) derler |
| `omnitron webapp start [-f]` | Console'ı başlatır ve otomatik başlatmayı etkinleştirir; `-f, --force` bu örneğe ait kapsayıcıyı açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'ını durdurur ve otomatik başlatmayı devre dışı bırakır |
| `omnitron webapp status` | Kapsayıcının durumunu ve yayımlanan adresini okur |
| `omnitron webapp open` | Gerekirse otomatik başlatmayı değiştirmeden geçici olarak başlatıp Console'ı açar |

Omnitron 0.4.13, CLI ve daemon için tek bir Console yaşam döngüsü sağlar. Başlatma
işlemi, hizmet veren daemon'ın yerel yönetici soketini, yapılandırılmış portlarını
ve yayımlama ilkesini kullanır. Durum ve durdurma işlemleri Docker'ı bağımsız olarak
inceler; bu nedenle arızalı bir arka uç (backend) Console'ın durdurulmasını engellemez.
Etkin ve gözden geçirilmiş bir çalışma zamanı güncellemesi, alındısı (receipt) sonlanana
kadar Console değişikliklerini rezerve eder. Bu yerel yaşam döngüsü işlemleri yerel
macOS/Linux kilitleme mekanizmasını kullanır.

Beş komutun tümü genel `--json` bayrağını destekler. Derleme çıktısı `distPath` ve
`durationMs` alanlarını içerir; derleyicinin alt süreç çıktısı yakalanır. Başlatma
işlemi gözlemlenen `running`, `healthy`, `port`, `url` ve `autoStart` değerlerini;
durdurma işlemi ise `stopped` ve `autoStart` değerlerini raporlar. `null` bir `autoStart`
değeri, güncellenecek kayıtlı bir daemon yapılandırması bulunmadığı anlamına gelir.
Açma işlemi sistem tarayıcı başlatıcısını bekler ve `browserOpened` değerini ile
Console'ı önce başlatıp başlatmadığını raporlar.

Yaşam döngüsü hataları şu sonuçları ayırt eder: `outcome: "not-started"` (örneğin
daemon mevcut değildir), `"unknown"` (kapsayıcı işlemi başarısız olmuştur ve kısmi
değişiklikler yapmış olabilir) ve `"applied"` (Console eylemi tamamlanmıştır ancak
sistem tarayıcısını açmak gibi sonraki bir adım başarısız olmuştur). `applied`
sonucu bir geri alma (rollback) değildir. Yeniden denemeden önce
`omnitron --json webapp status` çıktısını inceleyin.


## Bilgi tabanı (MCP) {#knowledge-base-mcp}

| Komut | Etki |
| ------- | ------ |
| `omnitron kb mcp` | Yapay zeka asistanları için MCP stdio sunucusunu başlatır |
| `omnitron kb index [--full] [--watch]` | Bilgi tabanını yeniden indeksler |
| `omnitron kb status` | Bilgi tabanı indeks sağlığı ve istatistikleri |
| `omnitron kb query <question>` | Bilgi tabanına karşı bir sorguyu test eder |

## Çıkış kodları {#exit-codes}

| Kod | Anlamı |
| ---- | ------- |
| `0`  | Başarılı |
| `1`  | Genel hata (RPC hatası, yapılandırma hatası, başarısız kapı (gate) veya engelleyici) |
| `2`  | Daemon'a ulaşılamıyor, `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` sağlama toplamı uyuşmazlığı veya eksik `stack diagnose` / `release status` kanıtı |
| `3`  | Yetkilendirme başarısız |
| `130` | `Ctrl+C` (`SIGINT`) ile kesildi |

`--json` çıktısıyla birleştirildiğinde, bu herhangi bir CI veya ajan
hattını (pipeline) yönetmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — betikleştirilebilir her türlü denetim için çıktıyı `jq`'ya yönlendirin.
- **`omnitron logs my-app -f --grep error`** — yoğun bir deseni daraltarak canlı takip edin.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için tırnak içine alınmış JSON dizesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda nelerin çalıştığını kontrol etmek yanlışlıkla çift başlatmayı önler.
- Ajan iş akışlarında **`omnitron --json`** — biçimlendirilmiş çıktıyı asla ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release`, proje ve çalışma zamanı commit'lerinden yapıtlar (artifact)
derler ve doğrular. Derleme, doğrulama belgesi (attestation), yapıt deposu
aktarımı ve saklama komutları için [Sürümler ve doğrulama](./releases.md)
sayfasına bakın.

Mevcut yığın (stack) durumlarını, düğüm erişilebilirliğini ve uygulama sayılarını
son kaydedilen dağıtımların yanında görmek için `omnitron release status <project>`
komutunu kullanın. `--json` aynı kanıtları taşır. Çıkış kodu `2`, bildirilmemiş
mevcut sürüm kimliği dahil olmak üzere eksik bir yanıta işaret eder;
"hiçbir şey dağıtılmamış" olarak yorumlanmamalıdır. `release list` ve `show`
komutları denetleyici yapıtlarını ve denetim geçmişini açıklar; bu yapıtların
şu anda çalışmakta olduğu iddiasını taşımaz.

`omnitron release status <project> --inspect-installed`, her yığının saklanan
arşivleri, önyükleme (bootstrap) dosyaları ve bildirilen framework derlemesi
üzerinde açık, salt okunur bir inceleme ekler. Uygulamaları yeniden başlatmaz veya
başlatma kanıtlarını değiştirmez. Arşiv SHA-256 özeti ve bayt sayısı eşleşen her
katalog sürümünü tanımlar; değişiklikler, belirsiz eşleşmeler ve erişilemeyen düğüm
arka uçları görünür kalır. JSON bu sonuçları, doğrulanmış başlatma alındılarından
ve denetim geçmişinden ayrı olarak `installed` alanında tutar. Eşleşen bir
önyükleme kısmi bir denetimdir; kurulu veya yüklü tüm kodun kanıtı değildir. Bu işlem
görüntüleyici (viewer) rolüne açıktır ve düğüm, arşiv ve süre sınırlarıyla
kısıtlanmıştır.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uzak bir stack üzerinde projenin hesap aracını çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını vault'ta saklar; `--show` ve `--census` hesabı inceler. `--remove` için hesap kimliği gerekir. Rol modelini ve araç uygulamasını proje sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi bakım kilidini okur. `on --minutes 15` süreli bir kilit ayarlar; `off` kilidi serbest bırakır. |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak daemon üzerinde adı belirtilen uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Mühürlü Linux derlemelerini denetleyici hesabı altında kabul eder. Özdeş içe aktarımlar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özetleri (digest) listeler. `--json` bayrağını destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir toplu işi (batch) kaydeder ve yeterlilik doğrulamasını (qualification) başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply` her düğüm yeterlilik kazandığında planı gönderir. `--wait` yeterlilik doğrulamasını veya etkinleştirmeyi takip eder. İdempotent gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | Gözden geçirilmiş yönetilen arka uç güncellemesini planlanan sırada başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilmiş planı ve her sunucunun sonucunu okur. İzlemek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Belirsiz bir sonucu mevcut düğüm kanıtlarıyla karşılaştırarak denetler (daha yeni bir mühürlü commit ile uzlaştırırken `--superseded-by` kullanın). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Uzak bir düğümde veya yerelde (`--local`) sürümler boyunca değişmez statik varlık havuzlarını korur. Bkz. [Değişmez statik varlık havuzları](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Eski altyapı bağlamalarının iki taraflı Ed25519 + X25519 onayı için yerel Unix soketi emanetçi (custodian) iş akışı. Bkz. [Korunan altyapı bağlamaları](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Yerelde kurulu Agent Studio sağlayıcı CLI'larını ve bağdaştırıcı hazırlık durumunu inceler. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Yerel bir abonelik bağdaştırıcısını bir proje çalışma alanına veya planlama odasına bağlar. Bkz. [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` korunan sürüm sayısını kontrol eder. Değişiklik içeren (dirty) bir çalışma ağacı için `--allow-dirty` gerekir. |
| `omnitron secret generate <key>` | Değerini ekrana yazdırmadan bir vault gizli anahtarı üretir. `--bytes` 16–1024 aralığını kabul eder (varsayılan 32); `--encoding` base64, base64url veya hex değerlerini kabul eder. |
| `omnitron secret copy <from> <to>` | Bir değeri ekrana yazdırmadan vault anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana makine servislerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Kontrol düzlemi değişikliklerini en yeniden en eskiye doğru listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfaya `--before-id <entry-id>` ile devam edin; iki imleç seçeneğini birlikte kullanmayın. `--limit` 1–500 aralığını kabul eder (varsayılan 50). |

Hesap temizleme modları projenin kendi aracına aittir: `--leftovers` bir sayım (census)
gerçekleştirir, `--leftovers rehearse` geri alınan (rolled-back) işlemler içinde
kaldırma önizlemesi yapar ve `--leftovers apply` kalıcı (committed) kaldırma ister.
Temizliği uygulamadan önce sayımı ve proje ilkesini inceleyin.

Filo planı makbuzları (receipt) her hedefin `backupOperations` bilgisini sunar. CLI ve
Console, plan uygulanmadan önce bunların kimliklerini, revizyonlarını ve kaynaklarını
gösterir. Tamamlanan arşivler erişilebilir kalır. Bitmiş bir girişimin iptal edilmesine
gerek yoktur; değişen veya yeni etkin girişimler yeni bir inceleme gerektirir. Otomatik
geri alma, planlamadan sonra başlatılan yedeklemeleri iptal etme iznine sahip değildir.

## Filo kurtarma ve ana makine girişi (ingress) {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` seçilen düğümden, makbuzunu kullanarak bir
paket etkinleştirmesini kurtarmasını ister. İlgili işlem tarafından üretilen makbuzu kullanın;
kurtarma yeni bir sürüm yayınlama veya rastgele dosyaları dağıtma komutu değildir.

`omnitron infra ingress`, uygulama stack'lerinden bağımsız olarak ana makineye ait
girişi (host-owned ingress) yönetir. Bildirim (manifest) tabanlı işlemler karşılaştır-ve-değiştir
(compare-and-swap) denetimleri için `expectedGeneration` kullanır; böylece eski bir plan
daha yeni bir sahip durumunun üzerine yazamaz:

- `omnitron --json infra ingress configure <host.json>` — tek seferlik değişmez ana makine proxy kurulumu
- `omnitron --json infra ingress status` — yapılandırılmış ve gözlemlenen nesilleri (generation), `ownerRevisions` ve `recoveryPending` değerlerini okur
- `omnitron --json infra ingress check <manifest.json>` — salt okunur kabul denetimi (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — değişmez hazırlık aşaması (staging) + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür)
- `omnitron --json infra ingress apply <manifest.json>` — atomik sembolik bağ yayınlama + geri döngü (loopback) onayı (`preparedOwnerRevision` ve ilk eski `takeover` işlemlerini destekler)
- `omnitron --json infra ingress remove <manifest.json>` — tek bir `(project, stack, app)` sahibini kaldırır
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`, `expectedGeneration` ve `expectedOwnerRevision` kullanarak bir sahibi geri alır
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — başka bir kiracı (tenant) katılmadan önce ilk sıra-1 (sequence-1) eski kaynak devrini geri alır
- `omnitron --json infra ingress recover` — kesintiye uğramış bir yayınlama veya devralma günlüğünü uzlaştırır

Bildirim şemaları ve devralma ön koşulları için bkz. [Ana makineye ait genel giriş](./infrastructure.md#host-owned-public-ingress).

Kontrollü bir bakım penceresi için sahibinin alan adlarını, TLS ayarlarını ve ayrılmış
bağlantı noktalarını koruyun ve her rotanın konumları (locations) için `[{ "path": "/", "deny": 503 }]`
kullanın. Servislerini veya statik bağlamalarını değiştirmeden önce doğrulayın ve uygulayın.
HTTPS `503`, `Retry-After: 60` ve `Cache-Control: no-store` döndürür; diğer sahipler kendi
rotalarını korur. `infra ingress restore` için önceki nesli (generation) ve bakım sahibi
revizyonunu saklayın. Trafiği yalnızca özel hazırlık denetimleri geçtikten sonra açın.
Girişi (ingress) geri yüklemek uygulama süreçlerini veya verilerini değil, yönlendirmeyi
değiştirir. Bakım durumu, açık bir yayınlama veya geri yükleme yapılana kadar daemon
yeniden başlatmaları boyunca kalıcıdır.

## Console erişimi ve etkileşimli SSH {#console-access-and-interactive-ssh}

`omnitron access` ve `omnitron terminal`, Console ile aynı servisleri ve ilkeyi kullanır.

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

Parola girişi, hesap sayfalama ve atomik rol değişiklikleri için bkz. [Console erişimi](./access.md). Bağımsız olarak doğrulanan ana makine sabitlemeleri (host pins), oturum sahipliği ve `Ctrl+]` ile bağlantı kesme için bkz. [SSH çalışma alanı](./terminal.md).

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Çevrimdışı devreye alma ana makinesinde gözden geçirilmiş kaydı imzalar. Genel imzalı kaydı yazmak için `--key-file` ve `--output` seçeneklerini sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan daemon'dan alınan etkin RPC izinleri |
| `omnitron access users` | Devamlılık imleci (continuation cursor) ile güvenli hesap dizini |
| `omnitron access create` | Gizli istemden veya stdin'den okunan bir parolayla hesap oluşturur |
| `omnitron access role` | Karşılaştır-ve-değiştir (compare-and-swap) rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal eder |
| `omnitron node ssh-key` | Bir ana makine parmak izini inceler veya açıkça güvenir |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk |
| `omnitron terminal list` | Bu çağıranın sahip olduğu oturumları listeler |
| `omnitron terminal close` | Sahip olunan bir terminali kapatır |

## Dosya çalışma alanı {#file-workspace}

`omnitron files`, denetlenen Console dosya servisini paylaşır. Komutlar arasında `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` yer alır. Tümü `--json` bayrağını destekler; denetimli değişiklikler (checked mutations) gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` açıkça bir arşiv dosyası veya geri yüklenmiş klasör seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için bkz. [Dosya çalışma alanı](./files.md).

Stack durdurma/durum JSON çıktısı, düğüm başına onay içeren kalıcı bir `stopOperation`
barındırır. Kayıp bir yanıt onaylanmamış sayılır ve gerekli tüm düğümler durdurmayı
onaylayana kadar CLI başarısız çıkış koduyla sonlanır. Yeniden denemeler, mevcut tahsis
bağlamaları ve yükseltme ön koşulları için bkz. [onaylı stack durdurmaları](./projects.md#confirmed-stack-stops).

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Daemon](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servis referansı](./services-reference.md) — her CLI komutunun hedeflediği RPC yüzeyi
- [Console](./console.md) — GUI karşılığı
