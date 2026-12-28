---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Komutları göreve göre arayın, bir incelemenin neleri yetkilendirdiğini denetleyin ve ilgili operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "01331071f3733e12"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili dosyadır. Yönetim komutları `~/.omnitron/daemon.sock`
üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve migrasyon komutları
CLI sürecinde yürütülür; uygulama migrasyonları çalışan bir daemon olmadan da
çalıştırılabilir.

Kurulumunuzdaki seçenekleri kontrol etmek için `omnitron <group> <command> --help`
komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx)
takip eder. Bazı komutlar yayımlanmış bir pakettekinden daha yeni bir denetleyici
gerektirir.

## Çalışan bir düğümü kontrol etme {#check-a-running-node}

Salt okunur kontrollerle başlayın. `edge` adını listeden bir adla değiştirin.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Bilmek istediğiniz | Bakmanız gereken yer |
| --- | --- |
| İsteği hangi kod gönderdi? | Uzak bir istek için bile CLI sürümü, komutu çalıştıran makineye aittir. |
| Düğümün tamamı güncellendi mi? | Her backend, owner ve guardian satırındaki paket ve Git commit bilgisini karşılaştırın. Bir backend devri (handoff), diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC**, gözlemin yaşını ve owner epoch değerini kontrol edin. |
| Çalışan bir uygulamanın neden PID'si yok? | Bir grupta birden fazla süreç bulunabilir. Terminalinizi genişletin ve adları, durumları ve PID'leri görmek için girintili süreç satırlarını okuyun. Tire işareti, o satır için PID sağlanmadığı anlamına gelir. |
| Uygulama istek sunmaya hazır mı? | Sağlık ve sürüm (release) onayı için `omnitron stack status <project> <stack>` komutunu kullanın. Çevrimiçi bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Daha eski eşler (peer) bir sürümü veya alt süreçleri atlayabilir. `not reported` değerini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteğinde bulunun ve döndürülen rolleri ile uygulama nesillerini (generation) inceleyin.

## Tek bir yığını inceleme {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu oluşturucu
yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır.
Oluşturulan komutu hedeflediğiniz denetleyiciye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin bir anlık görüntü ile başlayın, ardından aynı süreçlerin iki sağlıklı
gözlemini bekleyin. `reports` ve `dev` değerlerini kendi projeniz ve yığınınızla
değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında bir yedek süreç çevrimiçi olabilir.
CLI, sürüm, başlatma ve altyapı kanıtlarıyla birlikte her sürecin neslini
(generation), PID'sini ve yeniden başlatma sayısını kontrol eder. Kimlik değişikliği
yeni bir gözlem çifti başlatır. Zaman aşımı yığına dokunulmadan bırakır.

Bir ön koşul eksikse, başlatmaya karar vermeden önce [planlanan değişiklikleri inceleyin](#stack-management).
Uzak bir aktarım için işlemi [dağıtım kaydıyla](#trace-a-deployment) karşılaştırın.
Aynı kapsamı [Console'da da kontrol edebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam Değişkeni                 | Etki                                                                                    |
| ----------------------------------------- | --------------------------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Makine tarafından okunabilir JSON; döndürücüleri (spinner) ve biçimlendirmeyi bastırır  |
| `--version`                               | CLI sürümünü yazdırır                                                                   |
| `--help`                                  | Komut bazlı yardım gösterir                                                             |

`--json` seçeneğini destekleyen komutlar stdout üzerinde tek bir
`{ "ok": true, "data": ... }` sonucu döndürür; hatalar stderr üzerinde
`{ "ok": false, "error": ... }` kullanır. Makine çıktısı açık bir eylem
sözleşmesidir. Desteklenmeyen komutlar **eylemlerini yüklemeden veya yürütmeden
önce** bayrağı `2` çıkış kodu, `JSON_OUTPUT_UNSUPPORTED` kodu ve
`outcome: "not-started"` ile reddeder; işlemi gerçekleştirip ardından çıktısından
şikayet etmezler. Bu durum `OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar
(alias) için de geçerlidir.

Sonuç döndürmeden sonlanan tanımlı bir JSON komutu
`JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi
tamamlanmış olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar
çıkış yapmadan önce çıktılarını doğrular ve stdout ile stderr akışlarını boşaltır;
böylece büyük günlük dışa aktarımları başka bir sürece yönlendirildiğinde (pipe)
eksiksiz kalır. Hem JSON sonucunu hem de çıkış durumunu kontrol edin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ---- | -------- |
| **Daemon yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değişimi** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Yerel çalışma zamanı güncellemeleri** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **İşletim sistemi denetimi** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-transition` |
| **Denetleyici derlemeleri ve sürümler** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Sürüm kabulü (admission)** | `stack check-release <project> <stack> <id>` |
| **Geliştirme SDK'sı** | `sdk init`, `sdk dev`, `sdk status`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proje** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topoloji** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Yığın (Stack)** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Uygulama yaşam döngüsü ve izleme** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Bilgi ve sistem** | `list` (takma ad `ls`), `status`, `config`, `init`, `system`, `audit` |
| **İzleme (Monitoring)** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Ölçeklendirme** | `scale` |
| **Tanılama** | `doctor`, `inspect`, `exec`, `env` |
| **Veritabanı şeması** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Uzak (Remote)** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Filo (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, `fleet publish-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, [Linux sistem teslimatı](./cluster.md#linux-system-delivery), [ağ geçidi hazırlama (staging)](./releases.md#prepare-gateway) |
| **Küme (Cluster)** | `cluster status`, `cluster step-down` |
| **Gizli veriler (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth` |
| **Dağıtım** | `deploy [project]`, `deploy build` |
| **Altyapı ve giriş (Ingress)** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **Boru hatları (Pipelines)** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Yedekleme** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Düğümler (Nodes)** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Erişim ve dosyalar** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH ve Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web uygulaması (Webapp)** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Bilgi tabanı** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topoloji çalışma alanı {#topology-workspace}

`omnitron topology refresh <project> [stack]` uygulamaları başlatmadan özel SQLite
içinde önyükleme (bootstrap) bağımlılık bildirimlerini açıkça yakalar. Yönetici
(admin) yetkisi gerektirir, sınırlı ayrı okuyucu süreçler kullanır ve son başarılı
meta verileri korurken uygulama bazlı hataları döndürür. Grafik okumaları izleyiciler
(viewer) için erişilebilir kalır. Uygulama veya bağımlılık yeniden derlemelerinden
sonra yenileyin; kaynak/yakalama zamanlarını ve kapsam uyarılarını `project topology`
veya `topology show` ile inceleyin.

Bağımsız olarak sahiplenilen bir yerel yığın için hazırlanmış bir adayın bildirimlerini
okumak üzere `omnitron topology refresh <project> <stack> --release <id>` komutunu
kullanın. Yönetici, önceki sürüm çalışırken bunları yakalayabilir. Bkz.
[yerel sürüm hazırlama](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` yapılandırılmış, istenen ve gözlemlenen
yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>`
revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular;
`apply <project> <stack> <plan-id>` bu hedefi kabul eder. Kabul etme işlemi
yürütülebilir yapılandırmayı değiştirmez veya bir migrasyon çalıştırmaz. Bkz.
[topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı migrasyonları {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts`
dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça daemon
veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir önek seçer
ve `down --steps N` bir soneki geri alır. Bütünlük bilinmediğinde veya uyuşmadığında
`verify` 2 çıkış koduyla sonlanır. Doğrudan `up` ve `down` komutları tek başına
(standalone) bir kurulum gerektirir. Kümelenmiş bir denetleyici şeması değişikliği
için incelenmiş backend şema iş akışını kullanın. Bkz.
[migrasyon yapılandırması ve kurtarma](./migrations.md).

## Backend değiştirme {#backend-replacement}

`backend status --json`, çalışan arka plan programının (daemon) yerleşik
yürütmeyi destekleyip desteklemediğini raporlar. `backend upgrade <sealed-dist> --check`,
bir adayı ve geri alma (rollback) yapıtını doğrular. `--check` olmadan yalnızca
yerleşik moddaki bir backend'i değiştirir. `backend abort <checkpoint>` devre dışı
bırakmadan (retirement) önce hazırlığı iptal eder; `backend recover <checkpoint>`
ilgisiz canlı bir backend'in yerini zorla almayı reddeder; başlangıç seçimi yayını
kesintiye uğradığında doğrulanmış bir halefi uzlaştırabilir. Genel backend API'si
kullanılamıyorken kesintiye uğramış bir etkinleştirmenin salt okunur incelemesi
için `--check` (`omnitron --json backend recover <checkpoint> --check`) parametresini
geçin; `--check` asla kontrol yetkisi vermez, alındı (receipt) yazmaz veya bir
backend başlatmaz. Geri yüklenen hazırlanmış kaynağı bir hazır sertifikası yayımlayıp
ardından `unconfirmed` bekletmesi altında sonlanan yönetilen bir macOS kullanıcı
kurulumunda, sertifikalı kaydı incelemek için
`omnitron --json backend recover --certified-source --check` komutunu, aynı sürümle
devam etmeye izin vermek için ise bir kontrol noktası argümanı veya başka kurtarma
bayraklarıyla birleştirmeden `omnitron --json backend recover --certified-source --review <sha256>`
komutunu çalıştırın. Bir incelemenin yanlışlıkla kurtarma işlemini yürütmesini önlemek
amacıyla `--review` bayrağının konumsal bir kontrol noktasıyla birlikte geçilmesi reddedilir.

`omnitron backend install <sealed-runtime>`, doğrulanmış bir sürümü etkinleştirmeden kalıcı depolamaya kopyalar. `omnitron backend installation --json` başlangıç seçimini ve tamamlanmamış etkinleştirmeyi raporlar. `omnitron backend select <sha256>`, kurulu bir sürümü yalnızca backend ve yürütme sahibi (execution owner) durdurulmuşken seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut hazır olma durumu sağlandıktan sonra seçimi onaylar ve geri alma noktasını korur. Kararlı başlatıcı `$OMNITRON_HOME/runtime/bin/omnitron` yoludur.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini (bootstrap) korurken seçili CLI'yi takip eder. Önceki bir güncelleme başlatıcıyı daha eski bir sürümde bıraktıysa geçerli CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu komut, seçili kurulu çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir backend seçmez, servisleri veya uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları, tam backend yapıtı kabulünü tekrarlamadan özel seçimi okur; backend başlatmaları ve geçişleri ise yine mühürlü çalışma zamanının tamamını doğrular.

Bir sahip yeniden başlatması planlamadan önce adayı kurun, ardından CLI'sini örneğe karşı çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check
```

Sonuç, mevcut ve önerilen sürümleri ve migrasyon kapsamını belirler. Bu denetimi uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim işlemi, backend ve sahip durdurulduktan sonra kurulum kilidi altında denetimleri yineler. Küme koordinasyonu devre dışı bırakılmış bağımsız olarak denetlenen bir worker, her iki sürümdeki eksiksiz SQLite migrasyon kayıt defterini karşılaştırır. Denetleyiciler, kayıtlı worker'lar ve kanıtlanmış bir yönetilen rolü olmayan kurulumlar her iki kayıt defterini de karşılaştırır. Değişen worker migrasyonları ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim (cold-selection) denetimi canlı sahip uyumluluğunu kanıtlamaz. Bu karar için `backend upgrade --check` kullanın.

Sıcak backend incelemesi, denetleyici ve guardian üzerinde `backendHandoffReviewProtocol: 1`
gerektirir. `backend upgrade <sealed-dist> --check --json` incelenen denetleyiciyi,
yapılandırma özetini (digest) ve tam yedekleme girişimlerini raporlar. Uygulama işlemi
yalnızca bu sahiplenilmiş girişimleri günlük (journal) revizyonları aracılığıyla iptal
edebilir. Aday, devre dışı bırakmadan önce yine dondurulmuş kontrol noktasını doğrular;
inceleme bir kurtarma sertifikası yayımlamaz. Bilinmeyen sonuçlar ve yeni yedekleme
girişimleri geçişi engeller. Tek başına bir yükseltme o komutta yeni bir kabul alır;
ayrı bir `--check` çağrısı kalıcı bir onay değil, bir incelemedir. Filo ve local-sync
planları incelenmiş yetkilerini çağrılar arasında korur.

Desteklenen bağımsız servisler için `omnitron backend guardian prepare <sealed-runtime>` özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan>` yürütme sahibini ve uygulama süreçlerini koruyarak planı uygular veya sürdürür. Mevcut backend sürümü güncellenmiş guardian altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>` ana veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>` bunu paylaşılan migrasyon kilidi altında uygular veya sürdürür. Geri almadan sonra `prepare <sealed-runtime> --from-plan <applied-plan>`, özgün çalışma zamanlarını ve tam veritabanı geçmişini denetleyerek halihazırda uygulanmış aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>`, iki mühürlü sürümü arasındaki bir yükseltme veya geri alma için tam olarak o uygulanmış planı gerektirir. Eski köprüler, değişen tanımlar, yabancı veritabanları ve yerel düğüm şeması geçişleri reddedilir.

**Omnitron 0.4.13 sürümünden itibaren:** `backend select <installed-sha256> --schema-plan <applied-plan>`, halihazırda uygulanmış bir ana veritabanı genişletmesinden sonra soğuk seçime izin verir. Yayımlanmış özel alındıyı, özgün mühürlü sürümleri, gerçek veritabanını ve eksiksiz migrasyon geçmişini denetler. Daha sonraki bir adayın, planın hedefiyle birebir aynı ana ve düğüm migrasyon ağacına sahip olması gerekir. Komut yalnızca veritabanını inceler; migrasyon uygulamaz veya yeni bir genişletmeyi onaylamaz. Gerçek seçim için backend ve sahibin durdurulmuş olması yine gerekir. `--check` ayrıca olağan altyapı incelemesini de gerçekleştirir ve başka bir işlem çözülmeden kaldığı sürece işlemi reddedebilir.

`backend upgrade --check` için adayın CLI'sini kullanın. Boşaltma (draining) veya yetkilendirme öncesinde sahibin bildirdiği yaşam döngüsü sözleşmelerini denetler; uyumsuz bir sahip, planlı bir sahip geçişi gerektirir. `backend status --json`, backend tarafından raporlandığında `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesi sonrasında kurtarma {#recover-after-an-execution-owner-crash}

Temiz olmayan bir sahip çıkışı uygulama süreçlerini çalışır durumda bırakabilir.
Yeni bir sahip bu süreçlerin yerel süreç tanıtıcılarını (handle) devralamaz ve
olağan başlangıç, aynı önyüklemeye ait temiz olmayan bir alındıyı reddeder.
Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme
özgü bir boşaltma ve geri alma hazırlayın.

launchd kullanan macOS veya systemd sistem servislerini kullanan Linux üzerinde
`omnitron backend owner-reconcile prepare <worker-pids>` özel bir kurtarma planını
mühürler. Node olmayan süreçler dahil olmak üzere çökme öncesinde kaydedilmiş her
uygulama, worker ve alt süreç (descendant) PID'sini virgülle ayrılmış bir liste
olarak sağlayın. Plan; süreç yaşam sürelerini, ana makine önyüklemesini, yapılandırılmış
servisleri, denetleyici günlüğünü ve temiz olmayan sahip alındısını birbirine bağlar.
Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd etki alanını,
yerel önyükleme oturumunu, gözlemlenen alt süreçleri ve bunların korunan süreç
gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtları yazar; SQLite'ı açmaz,
servisleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya eski
mühürsüz planlar yeni bir hazırlık gerektirir.

Ayrı olarak onaylanan boşaltma işleminden sonra `omnitron backend owner-reconcile acknowledge
<absolute-plan>`, eski sahip kimliklerinin sonlanmış olmasını, yapılandırılmış her
iki servisin durdurulmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilen
tüm yaşam sürelerinin sona ermesini ve yürütme soketlerinin çekirdekte bulunmamasını
gerektirir. Bilinmeyen veya eksik gözlemler, değişen yapılandırma, günlük, önyükleme
oturumu veya plan kurtarmayı reddeder. Yalnızca bayatlamış olduğu kanıtlanan bir
sahip soketi kaldırılabilir. Özgün temiz olmayan alındı arşivlenir; temiz bir kapanışı
iddia edecek şekilde asla değiştirilmez.

macOS üzerinde bu kanıt; sağlanan kimlikleri, gözlemlenen alt süreçleri ve korunan
süreç gruplarını kapsar. Sıradan launchd kullanıcılarında cgroup eşdeğeri bir
kapsama yoktur: halihazırda ayrılmış (detached) ve üst süreci değiştirilmiş
(reparented), bu grupta hiç kaydedilmemiş bir süreç güvenilir biçimde keşfedilemez.
Bağımsız olarak kaydedilmiş alt süreçleri dahil edin ve boşaltmayı denetleyin; boş
bir süreç adı aramasını kanıt olarak değerlendirmeyin. Yerel `ps`, `launchctl`,
`sysctl` ve `lsof` gözlemlerinin tamamı başarılı olmalıdır.

macOS önyükleme çiti (boot fence), süreç yaşam süresi denetimiyle paylaşılan
`kern.bootsessionuuid` değerini kullanır. Geçmişe dönük `kern.boottime` metni aynı
çekirdek çalışmaya devam ederken kayabilir; değişmiş bir zaman damgası asla yeniden
başlatmayı kanıtlamaz. Kirli bir eski alındı, metni farklı olsa bile açık bir
uzlaştırma gerektirir. Yeni bir plan, eksiksiz özgün alındıyı ve özetini (hash)
korurken geçerli UUID'yi bağlar. Önyükleme zamanı metnine dayalı eski planların
yeniden hazırlanması gerekir. Gerçekten temiz olan eski alındılar normal başlangıç
için uygun kalır. Eski veya hatalı biçimlendirilmiş günlük yazıcısı (log-writer)
kimlikleri, PID'leri canlı olduğu sürece doğrulanmamış kalır; tanılama çıktıları
belirsizliği açıklar ve kurtarma yalnızca yerel süreç ölümü kesinleştikten sonra ilerler.

Uyumlu bir ikame sahip, uygulamaları başlatmadan önce bu onayı bir çekirdek kilidi
altında bir kez tüketir. Linux `flock` kullanır; macOS ise yerel `lockf` mekanizmasını
kullanır. Node, yardımcı süreç çıktıktan sonra kilitli dosya tanımlayıcısını (file
descriptor) tutar; süreç ölümü bir kilit dosyasını silmeden veya bayatlamış bir
PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, son onay yayını
başarısız olduğunda yeniden oynatmayı (replay) da önler. Bu özel kayıtlar kazara
oluşan yarış durumlarına ve kesintiye uğrayan kurtarmaya karşı koruma sağlar; aynı
dosya sistemi UID'sine sahip başka bir sürece karşı doğrulama kanıtı (attestation)
değildir.

Başarısız olan bir başlangıç, yeni bir plan ve güncel yerel kanıt gerektirir. Bu
kurtarma sözleşmesine sahip olmayan daha eski bir çalışma zamanı, yalnızca bir ikame
gerçekten temiz bir kapanışı tamamladıktan sonra geri yüklenebilir. Başka bir sahip
çökmesinden sonra koşulsuz bir eski ikili (old-binary) geri alma sözü vermeyin.
Sahipsiz kalmış (orphan) süreçlerin otomatik devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime` yerel artefakt doğrulamasından sorumludur. `omnitron runtime update` ise yerel denetim, Console ve kayıtlı yığınların (stack) gözden geçirilmiş geçişini yönetir.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Adayı çalıştırmadan mühürlü dosyaları, bağlantıları, çalıştırılabilir bitleri ve ana makine uyumluluğunu doğrular |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurar ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydeder |
| `omnitron runtime update apply <digest>` | Tam olarak o SHA-256 planını yeniden kontrol eder ve bir kez uygular |
| `omnitron runtime update status [digest]` | Kalıcı makbuzu çevrimdışı okur. Bir özet (digest) belirtmek kurulu adayı da kontrol eder. |
| `omnitron runtime update reconcile <digest>` | Herhangi bir işlemi durdurmadan, başlatmadan veya yeniden oynatmadan tam olarak gözlemlenmiş, hizmet veren bir adayı kabul eder |
| `omnitron runtime update recover <digest>` | Kapatma öncesinde kesintiye uğrayan kabulü serbest bırakır veya bir süreç geçişinin ardından önceki kurulumu geri yükleyip inceler |
| `omnitron runtime update reserve <directory>` | Derleme öncesinde yerel temizleme kilidi altına geçici bir derleme çalışma alanı kaydeder |
| `omnitron runtime update discard <directory>` | Artık ihtiyaç kalmadığında kayıtlı geçici derleme çalışma alanını serbest bırakır ve kaldırır |

`omnitron --json runtime update` sırasında `stderr` üzerinde satır sonuyla ayrılmış ilerleme olayları üretmek için `OMNITRON_UPDATE_PROGRESS=1` değerini ayarlayın. Temiz bir Omnitron çalışma kopyasında değişmemiş bir geliştirme kapsamı için `pnpm exec xec update local-auto --status` mevcut makbuzu inceler ve `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` bir sonraki nitelikli commit'i `local-sync` üzerinden önizler veya uygular.

Yerel bir güncelleme sırasında ilerlemeyi görmek için `omnitron runtime update status` komutunu çalıştırın.
Ajanlar, daemon kapalıyken veya aday kullanılamıyorken bile makbuzu okumak için `omnitron --json runtime update status --journal` komutunu kullanabilir.
`receipt.phaseEnteredAt`, güncelleyicinin her aşamaya ilk girdiği zamanı kaydeder.
Doğrulanmış bir çalıştırılabilir dosya yolu için `omnitron --json runtime update status <digest>` isteğinde bulunun.

Güncellemeyi hazırlamak için Xec'i temiz bir Omnitron çalışma kopyasından çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma kısıtlamalarını gözden geçirin. `pnpm exec xec update local-sync --review <digest>` geçişi gerçekleştirir ve listelenen uygulamaları yeniden başlatabilir. Kesintiye uğramış bir yanıtın ardından `pnpm exec xec update local-sync --status` çıktısını inceleyin; belirsiz bir işlemi tekrarlamayın. Aday hâlihazırda gözden geçirilmiş duruma hizmet veriyorsa `pnpm exec xec update local-sync --review <digest> --reconcile` komutunu kullanın.
Geri yükleme için `pnpm exec xec update local-sync --review <digest> --rollback` kullanılır.
Önbellek dizini mevcut kullanıcıya özel olmalıdır. Xec, aynı commit ve yerel Node üreticisi için doğrulanmış bir çalışma zamanını yeniden kullanır; değişmiş bir çalışma kopyası yeni bir hazırlık gerektirir. Geliştirme çalışma kopyasında ayrıca tam olarak o commit, platform, mimari ve Node sürümü için tamamlanmış yerel sürüm derlemesini (release build) keşfeder.
Baytlar, başka bir derleme, arşiv kopyası veya CI isteği olmadan kullanılmadan önce yerel olarak doğrulanır. Seçilen geçersiz bir artefakt, sessizce farklı bir derlemeye geri dönmek yerine doğrulamada başarısız olur. Hazırlık aşaması çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13'ten itibaren:** ana makine hazırlığı, doğrulanmış hedefinin sürece özgü dosya sistemi kanıtını korur. Yeniden kullanım, aynı içeriği yeniden okumadan her girdinin kimliğini, izinlerini, sahipliğini ve değişiklik zamanını kontrol eder. Değişen bir dosya, bağlantı veya manifest bu kanıtı geçersiz kılar; eski baytları geri yüklemek kanıtı yeniden canlandıramaz. Yeni bir süreç veya ayrı bir kopya bağımsız olarak doğrular. Serileştirilmiş bir yol ve SHA-256 hiçbir zaman doğrulamanın atlanmasına yetki vermez.

Paketleme en fazla dört bağımsız paketi birlikte kopyalar. Kurulum en fazla 16 normal dosyayı birlikte diske yazar, ardından alt öğelerinden sonra dizinleri işler. Her aşama, bir hata döndürmeden önce kabul edilen G/Ç işlemlerini bekler ve kurulum yalnızca doğrulama ile kalıcılık başarılı olduktan sonra yayımlanır. Bu sınırlar; yedekleme, canlı durum veya geri alma (rollback) kabulünü değiştirmeden seri çalışmayı azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlü çalışma zamanı kurulur kurulmaz kurulum makbuzunu döndürür. `local-sync` ise gözden geçirme için hazırlanan planı döndürür. Ayrı bir süreç geçici derleme dizinini temizler. Temizliği incelerken aynı `OMNITRON_DEV_CACHE` değerini koruyun.

Kayıtlı her çalışma alanını, son kaldırma girişimini ve varsa hataları görmek için `pnpm exec xec update local-cleanup --status` komutunu çalıştırın. Bir kesintinin ardından devam etmek için `pnpm exec xec update local-cleanup` komutunu çalıştırın. Çalışan (worker), kaldırmadan önce dizinin kimliğini ve derleme kilidini kontrol eder. Kurulu çalışma zamanı ve güncelleme makbuzu temizlik boyunca kullanılabilir kalır.

Hazırlık aşaması, çalışan işlere göre salt okunurdur. Planı, güncellemenin uygulanması durumunda iptal edebileceği, yerel olarak sahip olunan kesin yedekleme girişimlerini adlandırır. Geri yüklemeler, bilinmeyen sonuçlar ve onaylanmış yerel sahipliği olmayan işlemler hâlâ kabulü engeller; bunlar hiçbir zaman başarılı bir iptal olarak değerlendirilmez.

Hazırlanan uygulamanın sağlığı, son doğrulamaya kadar kabul alt sınırı olarak kalır. `apply` sırasında daha kötü bir sağlık durumu, kabul veya süreç değişikliklerinden önce reddedilir; gözden geçirilen plan daha zayıf bir temel çizgiyle değiştirilmez. Tek başına iyileşme, özeti korur. Uygulama nesli (generation), yapılandırma, roller ve altyapı dahil diğer değişiklikler ise hâlâ mevcut kontrolleri gerektirir. Bu durum, bir worker rotasyonunu daha önceki bir planla uyumlu hâle getirmez. Bkz. [uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü tam bütünlük özetini korur. Yeniden başlatma niyetini karşılaştırmak yalnızca proje `loadedAt` zaman damgalarını hariç tutar; böylece özdeş tanımların yeniden yüklenmesi bir planı geçersiz kılmaz. Yapılandırma, başlatma sırası, ortam, sürüm seçimleri ve sahip/envanter kimlikleri bağlı kalmaya devam eder.

Son kabul; rolleri, uygulamaları, sağlığı, kaynak izleyicilerini (source watches), korunan başlatma tanımlarını, Console'u ve yerel konteynerleri tek bir 15 dakikalık son tarih altında gözlemler. Açıkça bekleyen bir başlatma veya hazırlık gözlemi bu süre bütçesi içinde sonuçlanabilir. Değişen niyet veya yabancı sahiplik derhal reddedilir. Kaybolan bir okuma veya süresi dolan bir gözlem, sağlıklı olma ihtimali bulunan bir adayı otomatik olarak emekliye ayırmadan `recovery-required` kaydeder. Makbuzu inceleyip tam hizmet durumunu uzlaştırın veya kurtarma talep edin; her iki işlem de belirsiz bir başlatmayı tekrarlamaz.

`af43c7e3` ile derlenen bir CLI, süresi dolan bütçeyi `details.timeoutMs` içinde bildirir. Bir alt sistem bekleyen bir gözlem sağladığında `details.lastObservation` bunun aşamasını, nedenini ve bildirilen herhangi bir PID'yi tanımlar. Güncellemeyi çevrimdışı incelediğinizde aynı neden `receipt.error` içinde görünür. Bir `console` gözlemi bekleyen bir Console yayımını tanımlayabilir. Bir `applications` gözlemi ise yeni bir süreç nesli bekleyen uygulamayı adlandırabilir.

Gözden geçirilmiş özeti uygulamak ilk olarak `draining` kaydeder. `d52ccdde` içeren derlemelerde, `consolePublication` içeren bir plan mevcut Console ve uygulamalar hizmet verirken yeni nginx konteynerini tahsis eder. Yerel ID'si, portu, yapılandırması ve bağlanan derlemesi planla eşleşmelidir. Makbuz, tahsisin ne zaman başladığını ve bittiğini `consoleAllocation.target` içine kaydeder. Eski Console adresini serbest bıraktığında, denetleyici (controller) aynı konteyneri başlatır ve HTTP üzerinden derleme damgasını okur. Kaybolan bir Docker yanıtı, kaydedilen ID ile uzlaştırılır.

`d52ccdde` çalıştıran bir macOS örneğinde, orijinal nginx konteyneri hâlâ Console adına ve portuna sahipken launchd servisi durdurmayı tamamlayabilir. Bu durumda güncelleme `The canonical Console belongs to another allocation` hatasını bildirir ve uygulama başlatmayı bekletir. Aynı hata bu derlemede kurtarmayı da engelleyebilir. Operatör destekli kurtarma planlamadan önce `plan.consolePublication.containerId` içindeki orijinal ID'yi, tahsis makbuzunu ve HTTP üzerinden sunulan derlemeyi inceleyin. Hizmet veren kimlik belirlenene kadar mevcut konteyneri ve yapılandırmasını koruyun.

`d1068168` ile derlenen koordinatör, denetimli kapatmadan sonra genel adı hangi konteynerin tuttuğunu doğrular. Seçilen denetleyiciyi başlatmadan önce gözden geçirilmiş önceki konteyneri tam Docker ID'siyle serbest bırakır. Docker yanıtı kaybederse kurtarma işlemi aynı emekliye ayırma makbuzunu kullanarak bu ID'yi gözlemler. Genel adda farklı bir konteynerin bulunması işlemi engeller. Hazır bir tahsisin yeniden kontrol edilmesi, ilk hazır olduğu zamanı korur.

Kabul sırasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen tamamlanmamış girişimleri iptal edebilir. Hâlihazırda tamamlanmış bir girişim yeniden oynatılmadan gözlemlenir. Denetleyici daha sonra herhangi bir süreci durdurmadan önce güncel bir kurtarma sertifikası ve değişmemiş yeniden başlatma niyeti gerektirir. Yeni bir yedekleme girişimi veya değişen bir etkin revizyon yeni bir gözden geçirme gerektirir. Hizmet veren denetleyici bu kabul sözleşmesi için `runtimeRestartAdmissionProtocol: 1` bildirir.

Duraklatma, backend değişiminde de korunur: yeni denetleyici, zamanlamaları geri yüklemeden ve yedekleme etkilerini kabul etmeden önce aynı yerel güncelleme makbuzunu okur. Kaydedilen zamanlamalar, CLI yanıtı kaybolmuş olsa bile `accepted`, `rolled-back` veya `aborted` kalıcı olarak kaydedildikten sonra devam eder. Bekletilirken, kapsamı belirlenmiş tek bir gözlemci bir saniye sonra makbuzu yeniden kontrol eder. Bilinmeyen yedekleme taleplerini asla temizlemez veya operatörün zamanlamalarını yeniden yazmaz. `omnitron backup schedules` duraklatmayı bildirir; JSON `admission` alanı, kanıt eksik veya geçersizse güncelleme özetini/aşamasını veya bir `unconfirmed` nedenini içerir.

Kabul, kapatma öncesinde başarısız olursa güncelleme kendi duraklatmasını serbest bırakır ve `aborted` kaydeder; uygulamalar geri alma yeniden başlatması olmadan devam eder. Kaybolan bir serbest bırakma onayı makbuzda `draining` bırakır. Bu aşamayı kurtarmak, uygulamaları durdurmadan veya geri yüklemeden yalnızca aynı planın kabulünü serbest bırakır. `omnitron backend status` tüm etkinliği ve kurtarma engelleyicilerini bildirmeye devam eder.

Geri alma (rollback) backend'i, her yığın hâlihazırda tam olarak kaydedilmiş altyapı koruma gözden geçirmesine sahip olmadığı sürece, gözden geçirilmiş yığın başlatmayı da desteklemelidir. Yeni bir aday kurmak bu yeteneği önceki çalışma zamanına eklemez. Daha eski bir kurulum için önce `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` ile yalnızca backend geçişini kontrol edin. Bu geçiş gözden geçirilip etkinleştirildikten sonra `local-sync` hazırlığını tekrar yapın. Yalnızca backend adımı sahibi ve uygulamaları korur; sonraki yerel plan bunların yeniden başlatılmasını kapsar ve sahip geri alması için yükseltilmiş backend'i korur. Kapsamı ve kurtarma sözleşmesi için bkz. [backend devri](./backend-handoff.md).

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` paketinden `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` veya `runtimeDigestRecord` öğelerini içe aktarır. `inspectRuntimeArtifact`, doğrulanmış bir dosya sistemi anlık görüntüsü (`RuntimeArtifact`) için bir `assertUnchanged()` kontrolü döndürür. Değişmiş bir anlık görüntü kanıtı geçersiz kılar; bu, çalıştırmak veya etkinleştirmek için kalıcı bir yetki değildir.

## Bir dağıtımı izleme {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef yığını seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı doğrular. Pencereyi kapatmadan önce başlatma durumunu ve her bir neslin (generation) sağlığını kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>`, seçilen yayıncı ile sabitlenmiş proje ve framework commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını gözden geçirin. |
| İnceleme | `omnitron pipeline show <id>`, ortam değerleri dahil olmak üzere kayıtlı bir tanımı okur. Çıktıyı gizli tutun. Bir çalıştırma için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>`, kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Geçiş provası yapma | `omnitron stack prepare-rehearsal <project> <stack> <release>`, fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>`, incelenmiş uygulama kayıt defterini (app registry) bu özel kopya üzerinde çalıştırır. |
| Yazma işlemlerinden sonra dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>`, dönüş sürümüne, yoklama (probe) commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdi ile `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabul kontrolü | `omnitron stack check-release <project> <stack> <release>`, hedefin bu sürümü kabul edip etmediğini bildirir. Herhangi bir şeyi durdurmadan önce engelleyicileri gözden geçirin. |

### Kayıp bir yanıtı kurtarma {#recover-a-lost-reply}

Önce özgün çalıştırmayı `omnitron pipeline reconcile <runId>` ile inceleyin. Uzlaştırma (reconciliation) makbuzları okur. Tek başına eksik bir yanıt, alıcının halihazırda işlem yapıp yapmadığını size söyleyemez.

- Seçilen bir sürüm için `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri doğrulayın**. Özgün `--release`, `--manifest` özetini (digest) ve `--node-id` değerini sağlayın. Bu işlem, başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam durdurma için `omnitron stack confirm-stop <project> <stack>` ile **özgün işlemi doğrulayın**. `--operation`, `--source-node` ve `--source-host` parametrelerini incelenen durdurma işlemiyle eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>`, bir ön koşul başarısız olduktan sonra atlanan uygulamaları önizler. `--review` sağlamadan önce önerilen listeyi doğrulayın.

### Kesintiye uğramış bir kurulumu inceleme {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için yetkin bir denetçi ile `omnitron fleet rollout inspect-stage-fence <node>` kullanın. Bunun karşılığı olan Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı olan `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana makine ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation`, durmuş bir yükleyiciyi ve kirasını (lease) inceler. Kayıtlı örnek (instance) üzerinde yalnızca incelenen kirayı sonlandırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Makbuzunu çalıştırmayla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'ı arka planda başlatır. Geçerli çalışma dizininde veya herhangi bir üst
dizininde `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek                      | Etkisi                                                              |
| ---------------------------- | ------------------------------------------------------------------- |
| `-c, --config <path>`        | `omnitron.config.ts` için açık dosya yolu                           |
| `-p, --project <name>`       | Başlangıç proje adı (varsayılan: CWD'den otomatik algılanır)        |
| `-f, --foreground`           | Daemon'ı terminale veya denetleyiciye (supervisor) bağlı çalıştırır |
| `--no-infra`                 | Docker altyapı sağlamasını (provisioning) atlar                     |
| `--no-watch`                 | Daemon genelinde dosya izlemeyi devre dışı bırakır                  |
| `--master`                   | İlk çalıştırma: kümede master olarak yapılandırır                   |
| `--slave [host:port]`        | İlk çalıştırma: slave olarak yapılandırır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp`   | Otomatik konsol arayüzü (console UI) başlatmayı açar/kapatır        |

Ön planda başlatma, kontrolü CLI çıkış işleyicisine değil daemon yaşam döngüsüne devreder. Süreç, başlatma sonrasında RPC hizmeti sunmaya devam eder; kapatma işlemini Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` çağrısı bu durumu bildirir ve ikinci bir denetleyici başlatmadan sonlanır.

### `omnitron down` {#omnitron-down}

Daemon'ı durdurur — bu tekil (standalone) kuruluma ait tüm yönetilen projeleri,
yığınları ve altyapı konteynerlerini düzgün bir şekilde kapatır. Genel `--json`
seçeneğini destekler ve kapatma başarısız olursa veya daemon'a ulaşılamazsa
sıfırdan farklı bir çıkış koduyla sonlanır.

### `omnitron release preflight` {#omnitron-release-preflight}

Derleme aracı kullanılabilirliğini, yapılandırılmış derleyici kapasitesini, etkin
ve kuyruktaki işleri ve paylaşımlı depo (shared-store) yayını desteğini inceler.
CI veya pipeline kapıları için `--json` seçeneğini destekler.

### `omnitron release builds [project]` {#omnitron-release-builds}

Denetleyici derleme işlerini listeler; isteğe bağlı olarak tek bir kayıtlı
`[project]` ile sınırlandırılabilir. Ajan veya CI istemcileri için `--json`
seçeneğini destekler.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Kimliğine göre tek bir derleme işini; kapıları, ilerleme durumu ve son hatası
dahil olmak üzere okur. İş tamamlanana kadar aşama geçişlerini gözlemlemek için
`--follow` geçirin; `--json` seçeneğini destekler.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Diğer projelerin tuttuğu yuvaları (slot) etkilemeden kuyruktaki veya çalışmakta
olan tek bir derleme işini kimliğine göre iptal eder. `--json` seçeneğini destekler.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanarak yerel veya
uzak bir yığın için dağıtım kabul kararını okur. `--json` seçeneğini destekler
ve ret durumunda sıfırdan farklı bir çıkış koduyla sonlanır.

| Seçenek | Etkisi |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: aynı sahip (owner) ve korunan konteynerler üzerinde bir uygulama yeniden başlatmasını inceler |
| `--prepared <digest>` | Hazırlanmış kesin bir değiştirme kaynağını yeniden kontrol eder |
| `--recovery-release <id>` | Geçiş yapılmış şema üzerinde yazma işlemleri için nitelendirilmiş bir dönüş sürümünü inceler |
| `--recovery-run <uuid>` | Kurtarma sürümü için yerel nitelendirme çalıştırması kimliği |
| `--recovery-probe <commit>` | Nitelendirilmiş uygulama kurtarma yoklamasının (probe) tam Git commit'i |
| `--first-write` | Eklemeli (additive) bir geçiş için denetlenen uygulamaları ve ilk yazma kabulünü inceler |
| `--verify-run <uuid>` | İlk yazma incelemesi sırasında yerel kapalı bir fiziksel kopyayı yeniden okur |

### `omnitron ping` {#omnitron-ping}

Daemon'ın soketi üzerinden yanıt verip vermediğini yoklar. Çıkış kodu `0`
ulaşılabilir olduğu anlamına gelir; sıfırdan farklı bir değer daemon'ın kapalı
veya ulaşılamaz olduğu anlamına gelir. `--json` seçeneğini destekler.

### `omnitron kill` {#omnitron-kill}

`omnitron down` yanıt vermediğinde yerel daemon sürecini zorla sonlandırır.
Uygulamaların düzgün bir şekilde boşaltılmasını (draining) gerçekleştirmez;
sonrasında çalışan süreçleri ve sahip (owner) makbuzlarını inceleyin.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platform süreçlerini işletim sistemine kaydeder. Yerleşik (resident) modda,
bağımsız guardian arka ucu (backend) denetlerken sahip (owner) uygulamaları
çalışır durumda tutar. Bağlı (coupled) modda daemon uygulama süreçlerinin de
sahibidir, bu nedenle başarısız olması uygulamaları kesintiye uğratabilir.
İşletim sistemi denetimi ve uygulama denetimi ayrı sorumluluklara sahiptir.

| Komut | Etkisi |
| ----- | ------ |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik mod, arka ucun ve sahibin durdurulmuş olmasını gerektirir |
| `omnitron service install --prepare` | Süreçleri durdurmadan bağımsız sahip/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Kurulu bir sahip sürümünü seçilen guardian/arka uçtan ayrı olarak hazırlar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Adanmış Linux servis hesabı, kontrol edilmiş denetim kaydını yayımlar ve önceki kaydı saklar. |
| `omnitron service system-pair <action>` | Ana makine yöneticisi adanmış systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma tam inceleme gerektirir. |
| `omnitron service uninstall` | Denetlenen daemon'ı durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetim yapıp yapmadığını ve ne bildirdiğini gösterir |

Hazırlık işlemi varsayılan olarak her iki rolü de seçilen mühürlü çalışma
zamanına (sealed runtime) ayarlar. `--owner-runtime`, halihazırda kurulu ve
doğrulanmış başka bir sahibi tam SHA-256 özetiyle seçer. Yerel çalıştırılabilir
dosyası ve beyan edilen yetenekleri, seçilen arka ucu karşılamalıdır. İncelenmiş
kapatma işleminden sonra aynı sahip özeti, seçilen arka uç özeti ve servis
kapsamıyla kurulum yapın. Farklı kurulu rolleri incelemek için durdurulmuş
durumdayken `service install --prepare` komutunu tekrarlayın. Kaydedilen plan
yine aynı örneğe, çalıştırma dizinine, kapsama ve yerel servislere ait olmalıdır;
geçerli kabukta bulunmayan gizli bilgiler dahil olmak üzere doğrulanmış özel
ortamı birebir korunur. Geçersiz kayıtlı kayıtlar hazırlığı reddeder. Kurulum,
çalışma zamanı işlem kilidi altında katı rol eşleştirmesini korur ve durdurulmuş
süreçler ile durağan (quiescent) yerel servisler gerektirir; yalnızca PID'nin
eksik olması yeterli değildir. Servisleri durdurmaz, bir geri dönüş (fallback)
seçmez veya eski bir sahibin yeteneklerini otomatik olarak yükseltmez. Yalnızca
arka uca yönelik güncellemeler `backend upgrade` kullanır ve mevcut sahibi korur.

| Platform | Kapsam (`--scope user\|system`) | Yazılan dosyalar |
| -------- | ------------------------------- | ---------------- |
| macOS | `user` (master için varsayılan) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |
| Linux | `system` (slave için varsayılan) | `/etc/systemd/system/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |

**Yeniden başlatmalar yalnızca çökme durumundadır (crash-only)**; bu nedenle
`up` ve `down` komutları anlamlarını korumaya devam eder. Düzgün bir
`omnitron down` işlemi 0 koduyla çıkar ve kapalı kalır; bir çökme veya `SIGKILL`
sinyali olağan dışı bir çıkışla sonlanır ve yeniden başlatılır
(launchd'de `KeepAlive={SuccessfulExit:false}`, systemd'de `Restart=on-failure`).
Servisi kurmak `down` yeteneğinizi elinizden almaz.

Bağlı (coupled) modda denetleyici, `omnitron up` komutunun çatalladığı (fork)
aynı `daemon-entry.js` dosyasını çalıştırır — iki başlatıcılı tek bir daemon
kod yolu — ve bu giriş noktası tek örnekli bir PID koruması tutar; dolayısıyla
ikisi aynı anda asla bağlanamaz (bind).

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9 sürümünden itibaren, bir kaynak uygulamanın başlatılması veya yeniden başlatılması,
başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Uygulama kaynak dosyaları değişmemiş
olsa bile onarılan bir paket kurulumu yeniden çözümlenir. CLI ve RPC yalnızca çevrimiçi olduğu
doğrulanan uygulamalar için başarı bildirir; yeniden denemeden önce başarısız olmuş veya devam
eden bir başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanı pnpm kancasını ve dağıtım kilit dosyasını hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir; `--reuse-only <digest>` yeniden derleme yapmadan doğrulanmış bir derlemeyi yeniden kullanır |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, durdurulmuş bir yerel çalışma ağacını incelenmiş altyapı üzerinde başlatır ve izlemeye devam eder. Tek seferlik çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir yığın için SDK çıktılarını ve mevcut sahip nesillerini kayıtlı yenileme makbuzlarıyla karşılaştırır. Genel `--json` bayrağını destekler. |
| `omnitron sdk prepare [checkout] --check` | Bir sonraki geliştirme seçiminin kurtarma anlık görüntüsüne ihtiyaç duyup duymadığını belirler. Tüketiciler hizmet verirken anlık görüntüyü korumak için `--check` bayrağını kullanmayın. |
| `omnitron sdk reconcile --stack <name> --check` | Kaydedilmiş bir SDK başlatmasını sahiple karşılaştırarak inceler. Onaylanmış bir başlatmayı kesinleştirmek için `--check` bayrağını kullanmayın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuş haldeyken mevcut dosyaları inceler. `--review <digest>` incelenen durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Açık geri alma yapıtlarıyla incelenmiş bir dondurulmuş kayıt defteri SDK geçişini geri yükler veya hazırlar |
| `omnitron sdk vendored` | Depoya işlenmiş SDK arşivlerini geri yükler ve kilit dosyası bütünlüğünü, kurulu dosyaları ve geçişli paketleri doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan saklanan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` parametresini kabul eder. Geliştirici seçimi makineye özeldir.
İzleyici `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka planda çalışan bir
izleyici oluşturmaz. Bu komutu çalışır durumda tutun veya çıktıktan sonra yeniden başlatın.

`recover`, doğrulanmış dosya sahipliğine sahip saklanmış bir geçiş ve durdurulmuş kaynak
uygulamalar gerektirir. `--stack` ile adlandırılmış yerel yığını da denetler. Kesintiye
uğramış bir derleme veya kurulum öncesinde sahipliği kaydedilmemiş çıktıları ya da ilgisiz
düzenlemelerin üzerine yazmayı reddeder. Kurtarma işlemi baytları ve bağlamaları geri yükler;
uygulamaları yeniden başlatmaz veya hazır olduklarını onaylamaz. Çalışmaya devam etmeden önce
`sdk status` çıktısını ve incelenmiş yığın durumunu kontrol edin.

Omnitron 0.4.9 sürümünden itibaren `sdk status`, mevcut Turbo derleme girdilerini, yerel
Node üreticisini ve çıktı özetlerini de doğrular. Yalnızca kaydedilmiş derleme kontrol
noktasıyla eşleştiklerinde güncel bir derleme bildirir. Değişen kaynaklar veya bağımlılıklar,
tamamlanmamış bir derleme ya da daha eski bir kontrol noktası için `sdk dev` ile yeniden
derleme gerekir; inceleme hiçbir zaman kurulum, derleme veya uygulama yeniden başlatması yapmaz.

SDK izleme, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9 sürümünden itibaren, izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini takip eder; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreticiler ve paylaşılan yapılandırma dahil olmak üzere derleme girdilerini Turbo'da bildirin. Desteklenmeyen veya sınırsız izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler sonrasında işlenir. Üretilen çıktılar ve kurulu bağımlılıklar yeniden derleme döngüsünü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

Bir *proje*, birçok adlandırılmış yığına sahip tek bir depodur. Depoyu bir kez kaydedin;
alt dizin yapılandırmaları bu sahibe yığınlar sağlar. Bileşim ve güvenli birleştirme için
[projeler ve yığınlar](./projects.md) belgesine bakın.

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu bir kez kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Tüm kaynak yığınları içe aktarır; isteğe bağlı `--registration` daha eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | İçe aktarılan bir kaynağı uygulamaları yeniden başlatmadan bağımsız bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıklar ve kapsam uyarıları; genel `--json` bayrağını destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Yığın yönetimi {#stack-management}

Bir *yığın* (*stack*), bir proje içindeki adlandırılmış bir ortamdır (tipik
değerler: `dev`, `staging`, `prod`). Yığınlar, dağıtımları ve
altyapıyı projenin uygulamalarının bir alt kümesiyle sınırlar.

| Komut | Etki |
| ------- | ------ |
| `omnitron stack list [-p project]` (takma ad `stacks list`) | Tüm projelerdeki tüm yığınlar (`-p, --project` ile filtreleyin) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir yığın oluşturun (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir yığını silin |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığın içindeki uygulama bazlı durum (ve isteğe bağlı uzak dağıtım onay beklemesi) |
| `omnitron stack progress <project> [stack]` | İşlem kimliği ve varsa sürüm kimliği dahil olmak üzere yığın, düğüm ve uygulama başına en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesinde salt okunur ön koşul kontrolleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı. Uygulamaları bulunduğu şekliyle durdurulmuş veya çalışır durumda bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Korunan konteynerlere sahip çalışan bir yerel çalışma ağacı yığınında [yerel ağ geçidi Lua yeniden yüklemesinin](#reload-local-gateway) yönetici önizlemesi veya onayı (`--revalidate`, bir Docker yeniden başlatması sonrasında kontrol yapar). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Uygulamaları başlatmadan soğuk başlatma sonrasında yerel bir ağ geçidi değişikliğini inceleyin.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Yapılandırılmış depodan eksik bir sürümü getirin, hedef kabulünü kontrol edin ve arşivleri yerel veya uzak bir yığında hazırlayın |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığını başlatın. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel yığını kayıtlı kaynağından başlatın ve sürüm seçimini temizleyin. Yalnızca sürüm yığınları bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme durdurmasında düğümlerdeki korunan sürümü devam ettirin. Kısmi ve onaylanmamış sonuçlar sıfır olmayan bir çıkış koduyla sonlanır. `--json` çıktısında her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | Her hedefi `--dry-run` ile inceleyin. Varsayılan davranış, birimleri koruyarak uygulamaları ve konteynerleri durdurur. Konteynerleri ve sahipliği koruyarak uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti (digest) kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını gösterin (konteynerler, portlar) |

Yalnızca uygulamalara yönelik bir bakım durdurması, otomatik uygulama devam ettirmeyi de
devre dışı bırakır ve seçili sürümü korur. Bir arka uç veya sahip yeniden başlatması uygulamayı
tekrar başlatmaz; açıkça `stack start` kullanın. Her iki durdurma modu da aynı izinleri,
incelemeyi, yürütme çitini ve düğüm başına makbuzları paylaşır. Korumayı onaylayamayan eski bir
uzak düğüm, yıkıcı bir geri dönüş (fallback) almak yerine hazırlığı engeller.
Bkz. [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatması sonrasında {#revalidate-local}

Aynı konteynerler yeniden sağlıklıysa ancak gözlemlenen nesil (generation)
değiştiyse, bir yönetici çalışan arka uç üzerindeki kanıtları inceleyebilir.
Bunun için altyapısına sahip kayıtlı bir yerel yığın, korunan bir
tahsis ve mevcut bir koruma başlatma onayı gerekir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, yığını, konteyner kimliklerini ve değişiklikleri karşılaştırın.
Onaylayıp onaylamamaya karar vermeden önce `data.launch` alanını inceleyin.

| Ne değişti? | `data.launch` | Onayın etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kaydedilen başlatma onayı güncel kalır. |
| Yalnızca yerel gözlem farklı | `renew` | Omnitron bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme yeni gözlemi alır. Kaydedilen başlatma değişmeden kalır. |

Başlatma işlemi kendi incelemesini gerektiriyorsa, bunu
`omnitron stack start sample dev --infrastructure preserve --dry-run` ile inceleyin.

Onaylamak için tam `data.digest` değerini
`omnitron stack revalidate sample dev --review <digest>` komutuna iletin. Bu işlem
konteynerleri yeniden inceler. Yedek bir konteyner ya da değişmiş sahip, yapılandırma
veya ingress bağlaması onayı engeller. Hiçbir adım uygulamaları başlatmaz,
konteyner sağlamaz, sürüm seçmez veya migrasyon çalıştırmaz.

### Yerel bir ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi konteynerine sahip, çalışan ve bağımsız olarak sahiplenilen
yerel bir çalışma ağacı yığınında yönetici; uygulamaları durdurmadan veya konteyneri
değiştirmeden, iki farklı 40 karakterlik Git commit'i arasında değişen mevcut tek bir
`lua/*.lua` dosyasını (mod `0644`) inceleyip yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme her iki commit'i yerel Git nesnelerinden okur; HEAD, Git dizini
ve canlı bağlı dosyaların `--to` ile eşleştiğini doğrular; dört salt okunur
ağ geçidi bağlamasını (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
geçerler ve 64 karakterlik bir SHA-256 `digest` ile birlikte `operation: "reload"`
(veya önceden onaylanmış bir yeniden yükleme yalnızca izleyici mutabakatını bekliyorsa `"adopt"`)
döndürür. `--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme OpenResty yapılandırmasını test eder, `~/.omnitron/gateway-reloads/<container-id>/checkout.json`
altında özel bir niyet makbuzu kaydeder, bir `HUP` sinyali gönderir, aynı ana süreç
altındaki yedek çalışan süreçleri bekler ve kaydedilen başlatma onayını yalnızca
`launch` değeri `renew` olduğunda yeniler. Onay sırasında RPC onayı kaybolursa,
CLI `outcome: "unknown"` ile sıfır olmayan bir çıkış koduyla sonlanır ve otomatik olarak
yeniden denemez; başka bir işlem yapmadan önce yığını inceleyin ve önizlemeyi tekrar çalıştırın.

Devre dışı bırakılmış bir yerel yığın için, mevcut tamamlanmış `--keep-infrastructure` durdurmasıyla birlikte `--retained-stop <uuid>` kullanın (etkin bir altyapı izleyicisinin çalışmadığı soğuk ağ geçidi durdurması, `stack stop --keep-infrastructure --dry-run` çıktısında `coldGateway: true` ayarlar ve `retainedGatewaySha256` kaydederek bağımsız envanter onayı ile açık bir `--review <digest>` gerektirir). `--revalidate` ve `--retained-stop` birbirini dışlar ve `--retained-stop` küçük harfli bir v4 UUID olmalıdır. Korunan her konteyner kimliğini, başlangıç zamanını ve Lua özetini kontrol edin. `--review <digest>` eklerken aynı commit'leri ve durdurma UUID'sini koruyun. Önizleme ve onay `savedStart: null` ve `launch: "separate-review-required"` bildirir. Uygulamalar durdurulmuş olarak kalır. Ağ geçidi makbuzu bir SDK, yedekleme veya veritabanı migrasyonu için yetki vermez.

### Korunan altyapı ile yeniden başlatma {#restart-with-preserved-infrastructure}

Korunan bir sürüm için, yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenen durdurma sonrasında, tam olarak o başlatma için döndürülen özeti (digest) kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması, sürüm kabulünü ve yerel altyapı kanıtlarını yeniden kontrol eder.
Sağlamayı, kurulumu, migrasyonları, statik yüklemeleri ve ortam sağlamayı atlar;
bir uyuşmazlık başlatmayı reddeder. Bir çalışma zamanı veya kurulum yolu değişikliği
önceki özeti geçersiz kılabilir ve yeni bir inceleme gerektirebilir.

`stack stop --keep-infrastructure` koruma ilkesini kalıcı olarak seçer. Düz bir
başlatma veya otomatik başlatma, bunu sessizce mutabakat ile değiştiremez. Açıkça belirtilen
`--infrastructure reconcile`, ayrı olarak incelenen bir sağlama, kurulum ve
migrasyon işlemidir. Sorumluluk sınırı için bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console içinde **Stacks → Diagnose** altında görünür. JSON çıktısı
`checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred`
kapsamını içerir. Çıkış kodu `0`, ön koşul kontrollerinin (muhtemelen planlanan
oluşturma/indirmelerle) geçtiğini ifade eder; `1` engelleyicilerin bulunduğunu; `2` ise
kanıtların eksik olduğunu veya isteğin başarısız olduğunu gösterir. Başarılı bir ön koşul kontrolü
veritabanı migrasyonlarını veya uygulama başlatmasını garanti etmez. Hiçbir sağlama veya migrasyon gerçekleştirilmez.

Yerel Docker kontrolleri; bildirilen konteyner sahipliğini, spesifikasyon değişikliklerini,
sağlığı, imaj ve adlandırılmış birim kullanılabilirliğini, bind bağlamalarını ve ana bilgisayar port çakışmalarını içerir.
Uzak hedef ana bilgisayar kontrolleri açıkça tamamlanmamış olarak kalır; `infra inspect` ve
`node check` tamamlayıcı kanıt sağlar. Proje yapılandırması, arka plan hizmetinin (daemon)
yüklenmiş yapılandırmasıdır; proje yapılandırma dosyalarını düzenledikten sonra onu yeniden yükleyin.

### Durdurulmuş bir yığını incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Ne sağlar |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Nitelikli derleme makinesinde taşınabilir dağıtım bildirimlerini yakalar. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana bilgisayar yapılandırmasını ve birim özetlerini okur. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu bir özel yapılandırmayı tasdik eder ve Linux alıcısında kısa ömürlü pasif bir kuruluma yetki verir. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini kullanarak incelenen ana bilgisayar yapılandırmalarını kurar. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış parmak izlerini kullanarak verilen Monero ana ağ alt adreslerini bir cüzdana karşı kontrol eder. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Durdurulmuş bir yığının sürümünü ve alıcısını inceler. Döndürülen özeti `--review` parametresine iletmek bu yerleşimi kaydeder (başlatmaları `stack confirm-start --journal-run <ids...>` ile onaylayın). |

Bir yerleşim kararı hedefi belirler. Başlatmadan sonra çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch`, bir uygulama için kaynak gözlemini kontrol eder. Kaydını incelemek için `omnitron watch status <app>`, süreç çalışırken askıya almak için `omnitron watch suspend <app>` ve gelecekteki değişiklikler için bu kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` komutlarını kullanın.

Bu komutlar bir `[app]` argümanı kabul eder. Uygulama belirtilmediğinde **tüm** yönetilen uygulamalar üzerinde çalışırlar.

`start`, `stop` ve `restart` yalnızca metin çıktısı verir ve bir eylemi başlatmadan önce `--json` ile `OMNITRON_OUTPUT=json` ayarlarını reddeder. Oluşan uygulama durumunu yapılandırılmış biçimde gözlemlemek için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Adlandırılmış bir uygulamayı çalışan daemon üzerinden başlatır. Filo genelinde bir başlatma, durmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçili uygulamaları durdurur. Zorla durdurma istemek için `--force` geçin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Adlandırılmış ve gözetim altındaki bir uygulamayı her seferinde bir alt süreç olmak üzere yeniden yükler. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam yeniden başlatma çağırır. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam bir uygulama adı kullanın. Mevcut bir uygulama, proje yeniden yüklendikten sonra bile kayıtlı başlatma tanımını kullanır. İki yığın tarafından paylaşılan kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tutamaç eksik olduğunda `start` ve `restart`, eşleşen projesinden ve yığınından bir bildirimi kabul eder. Adlandırılmış bir başlatma daemon'a ulaşamazsa hatayla sonlanır. Daemon'ı `omnitron up` ile başlatmak, yapılandırılmış yığınlarını da başlatabilir. Yönetilen her uygulamayı hedeflemek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. Kullanılamayan daemon mesajı veya kopan bir bağlantı sonrasında körü körüne yeniden denemek yerine, gözlemlenen uygulama durumunu her zaman `omnitron list --json` ile doğrulayın. Açık bir daemon kapatma işlemi için `omnitron down` kullanın.

Adlandırılmış bir `stop`, mevcut süreç grubunu kontrol eder; etkin bir yığında uygulama dışlamasını kalıcı olarak **kaydetmez**. Sonraki bir yığın başlatma veya önyükleme kurtarma işlemi bu uygulamayı yeniden başlatabilir. Başarılı bir durdurma makbuzunu, bir portun veya iş yükü kimliğinin yerine geçecek uygulama için kullanılabilir kalacağının garantisi olarak kullanmayın. `stack stop`, **tüm yığın** için kalıcı niyet kaydeder; kardeş uygulamalar etkin kalırken tek bir uygulamayı hariç tutmanın yerini tutmaz. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) alt düzey sınırı sağlar, ancak genel uygulama bazlı yaşam döngüsü bu garantiyi henüz sunmaz.

## Bilgi {#information}

| Komut | Etki |
| ------- | ------ |
| `omnitron list` (takma ad `ls`) | Uygulama başına bir satır, ardından topoloji süreci başına bir satır |
| `omnitron status` | Daemon genelinde genel bakış (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenen ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç yapılandırması yazar. Mevcut bir yapılandırmanın üzerine yazmak için onay veya açık `--force` gerekir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için çerçeve bildirimlerini ve yapılandırmasını önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` durumuyla çıkar. Etkileşimsiz değiştirme için `--force` gerekir. Omnitron 0.4.15 sürümünden itibaren `--automation`, `--database` ve `--service`, yeni bir [proje başlangıcı](./projects.md#choose-a-project) için bağımsız yetenekleri seçer. Mevcut çalışma alanları için [kayıt kılavuzunu](./projects.md#bring-an-existing-project) izleyin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır,
uygulamanın süreç topolojisinin bir girdisidir ve sütunlarından ikisi
tek bir sayının ifade edemediği bir şeyi gösterir.

Bir havuz girdisi — `instances > 1` bildiren bir girdi — birden fazla
süreç çalıştırır ve satır bunlardan birinin PID'sini yazdırır; bu nedenle
canlı çalışan sayısını da gösterir: `transform (worker) ×2`. Bu sayı
topolojinin bildirdiği değerden saptığında sarı renkte `×1/2` olarak
gösterilir; `doctor` da aynı sapmayı bir bulgu olarak raporlar.

`RST`, o satırın yeniden başlatmalarını sayan bir mekanizma olmadığında
`0` değil `-` gösterir. Gözetmen her alt süreç için bir yeniden başlatma
sayacı tutar ve bir havuz bir gözetmen alt süreci değildir; dolayısıyla bir
havuz satırı için doğru yanıt bunun izlenmediğidir. `0` değeri, "hiç
yeniden başlatılmadı" ile "sayılmadı" durumlarının aynı görünmesine yol açardı.

`UPTIME`, uygulamanın değil, satırda PID'si yazdırılan sürecin çalışma
süresidir. Bir haftadır açık olan bir uygulamanın altında bir saat önce
yeniden başlatılmış bir alt süreç bir saat gösterir.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Bu komut, Console **System** ile aynı sınırlı toplayıcıları kullanır. Adlandırılmış bir düğüm, kimliği doğrulanmış ağ örgüsü (mesh) üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, tamlığı ve tam anlık görüntüyü içerir. Toplayıcı bazlı hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; kullanılamayan, bayat veya kısmi bir okumayı ya da saatleri çok ileride olan bir ana bilgisayarı gösterir. JSON yine de başarılı olan her ölçümü içerir.

Bir yığın başlatma işlemi de sonucunu JSON olarak sunar. `outcome: "confirmed"` için çalışan bir yığın, bildirilen her uygulamanın çevrimiçi olması ve eksik altyapı ya da düğüm bulunmaması gerekir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği yinelemeden önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Yerleşik (resident) kip, bağımsız sahip ve arka uç koruyucu (guardian) hizmetlerini kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip hatası sınırları için [arka uç değiştirme](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri sondan izleyin (tail). Daemon'ın kendi günlüğünü okumak için `[app]` argümanını atlayın.

| Seçenek | Etki |
| ------ | ------ |
| `-f, --follow` | Yeni kayıtları canlı akıtır |
| `-n, --lines <N>` | Son N kaydı gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için minimum önem derecesi. Tam eşleşme için `unknown` veya uygulama tarafından tanımlanan bir düzey kullanın. |
| `-g, --grep <pattern>` | İleti düzenli ifadesine (regex) göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışı olduğunda otomatik geri dönüş) |
| `--node <name-or-id>` | Kayıtlı bir uzak düğümden çoğaltılmış kayıtları okur; hiçbir zaman yerel dosyalara geri dönmez |

Üretim ortamı tanılaması için tam uygulama tutamacını kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik önekini çözümler ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file` birbirini dışlar. Yerel makine için `--node` seçeneğini atlayın. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Süreç başına canlı durumu, CPU'yu, RSS belleğini ve yeniden başlatma sayılarını gösteren etkileşimli terminal panosu. Çıkmak için `q` tuşuna basın; `--json` seçeneğini reddeder.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden alınan bileşik daemon ve uygulama sağlığı raporu. Tam daemon özeti için `[app]` argümanını atlayın; `--json` seçeneğini destekler ve genel durum bozulmuş veya sağlıksız olduğunda sıfırdan farklı bir çıkış koduyla sonlanır.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Mevcut CPU, bellek, gecikme, RPC sayaçları ve metrik depolama onayının (`storage.status`) anlık görüntüsü. `--json` seçeneğini destekler.

| Seçenek | Etki |
| --- | --- |
| `--local-postgres-waits` | Yerel kontrol düzlemi PostgreSQL profilini kullanarak toplu beklemeleri ve tablo sayaçlarını inceler |

### `omnitron telemetry reset` {#telemetry-reset}

Yöneticiler metrikleri ve operasyonel günlükleri CLI veya Console üzerinden ayrı ayrı sıfırlayabilir.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Yöneticiler `--dry-run` (varsayılan) ile seçilen geçmişin boyutunu önizleyebilir. `--scope` seçeneği `metrics`, `logs` veya `both` değerlerini kabul eder. `--review` ve `--receipt` küçük harfli bir v4 UUID gerektirir ve birbirleriyle ya da `--dry-run` ile birleştirilemez; yinelenen `--scope`, `--review` veya `--receipt` bayrakları ile fazladan konumsal argümanlar reddedilir. Sıfırlama işlemi, denetleyicinin PostgreSQL veritabanındaki (`public.metrics_samples` ve/veya `public.logs`) tüm uygulamalar için bu geçmişi, senkronize kopyalar dahil olmak üzere kalıcı olarak siler. Denetim kayıtları, senkronizasyon makbuzları, günlük dosyaları, yedekler ve uzak veritabanları bozulmadan kalır. Kuyruktaki veya yeni kayıtlar sıfırlamadan sonra görünebilir.

İki dakika içinde aynı oturum ve kapsamda `--review <uuid>` ile bir kez onaylayın. Başlatma öncesi doğrulama hataları `outcome: "not-started"` bildirir. Onay yanıtı kaybolursa CLI `1` durumuyla çıkar ve `{ scope, outcome: "unknown", receiptCommand }` döndürür; sıfırlamayı yinelemek yerine aynı kapsamla `--receipt <uuid>` kullanarak inceleyin.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, beyan edilen hazırlık durumunu ve HTTP/TCP erişilebilirliğini denetler. Canlı bir süreç veya HTTP 200 yanıtı, başarısız olmuş bir uygulama denetimini geçersiz kılamaz. Uygulama adı verilmezse her yerel uygulamayı ve beyan edilen yığın altyapısını kapsar.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` kullanın. Herhangi bir denetim bozulmuş veya sağlıksız olduğunda hem insan tarafından okunabilir hem de JSON kipleri 1 durumuyla çıkar; JSON çıktısı tek tek denetimleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Kayıt defterinde henüz izlenmeyen Omnitron tarafından yönetilen süreçleri ve kapsayıcıları ortaya çıkarmak için `OmnitronDiscovery.scanAll` aracılığıyla yerel Docker kapsayıcılarını ve kayıtlı SSH ana bilgisayarlarını tarar. Mevcut bir filoyu devralırken kullanışlıdır.

## Ölçeklendirme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında beyan edilmiş bir süreç havuzunu yeniden boyutlandırır. Süreç adı gereklidir; klasik uygulamalar ve tekil (singleton) süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tam sayı (safe integer) olmalıdır. Sabit bir havuz 1'den yapılandırılmış `maxInstances` değerine kadar (hiçbir üst sınır yapılandırılmamışsa beyan edilen boyut) değer kabul eder. Otomatik bir havuz, beyan edilen başlangıç boyutunu alt sınır olarak korur ve yapılandırılmış üst sınırını ya da belirtilmemişse başlangıç boyutunun dört katını kullanır.

Bu işlem yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını yeniden yazmaz; yeniden başlatma beyan edilen boyutu geri yükler ve otomatik ölçeklendirme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını raporlar. Ajanlar için `omnitron --json scale <app> <count> --process <name>` isteği, gözlemi ve `lifetime: "until-restart"` değerini döndürür. Gönderilen bir istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa, yeniden denemeden önce o havuzu inceleyin.

Sahip (owner) `processPoolResize@1` yeteneğini duyurmalıdır. Daha eski bir sahip, uygulamayı değiştirmeden isteği reddeder. Yalnızca arka ucu güncellemek bu yeteneği çalışan bir sahibe eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulum üzerinde tek bir tarama yapar; sorunları, onları tanımlayan kanıtlar ve çözen komutlarla birlikte raporlar.

Veritabanını daemon üzerinden değil doğrudan okur; çünkü şeması kaybolmuş bir daemon bile RPC çağrılarına sorunsuz yanıt vermeye devam eder.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar; dolayısıyla bu tablo, çıktının kullandığı listenin aynısıdır:

| Alan | İncelediği unsurlar |
| ---- | ------------------- |
| `daemon` | Yanıt verip vermediği, ne kadar hızlı olduğu, yakın zamanda yeniden başlatılıp başlatılmadığı ve metrik toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ve alt süreçleri ile bildirdikleri portlara karşılık yanıt verdikleri portlar |
| `disk` | Örnek dosya sistemindeki boş alan ve Linux RAID veya NVMe sağlığı. [Bir depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerleri, sağlık durumları, yayımlanan portları ve yığından ayrılmış konteynerler |
| `db` | Erişilebilirlik, daemon'ın ihtiyaç duyduğu tablolar, bekleyen geçişler ve `public.logs` ile `public.metrics_samples` tablolarındaki boyut/şişme (en eski satır yaşı ve `omnitron telemetry reset --scope <metrics\|logs> --dry-run` önizlemesine yönelik yönlendirme dahil) |
| `build` | Derleme çıktısından daha yeni kaynaklar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski bir daemon |
| `webapp` | Konsolun sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşmadığı |
| `logs` | Günün hatalarına tek bir mesajın hakim olması; tek bir mesaj hakim olmasa bile tekrarlamanın baskın olması; satırların iki kez saklanması; bir işlemin sınırsız şekilde yeniden denenmesi |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek olan etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek ölçümünün gelip gelmediği |
| `project` | Kayıtlı her projenin daemon yerine dosyadan okunan yapılandırması |
| `auth` | Kimlik bilgisi olmadan hangi RPC yöntemlerinin yanıt verdiği ve daemon'a bu ana makine dışından erişilip erişilemediği |
| `doctor` | Kendi nedeniyle başarısız olan bir kontrol; böylece bir eksiklik asla sessiz kalmaz |

| Seçenek | Etki |
| ------- | ---- |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |

Herhangi bir bulgunun önem derecesi `error` olduğunda çıkış kodu `1` olur; bu nedenle CI kapısı olarak kullanılabilir.

**"Sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir kontrol, çalıştırılıp hiçbir şey bulamayan bir kontrolden ayrı olarak raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı beş kontrolü, yanıt vermeyen bir daemon ise yedi kontrolü devre dışı bırakır. Bu bölüm olmadan sessiz bir eksiklik ile temiz bir sonuç aynı şekilde yazdırılır; oysa bu iki durum operatörü zıt yönlere yönlendirir.

`--json` çıktısında aynı ayrım iki alan olarak yer alır:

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

`ok` "hiçbir şey bulunamadı" anlamına gelir; `complete` ise "her şey incelendi" demektir. Yalnızca `ok` değerini okuyan bir kapı, sağlıklı bir kurulumu incelenmemiş bir kurulumdan ayırt edemez.

Bulgular kararlı bir `id` taşır — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` vb. Bir `skipped` girdisi, ilgili kontrolün raporlayacağı kimliği veya birden fazla bulgu raporlayan kontrollerde `prefix.*` biçimini belirtir.

`project.config-unloadable` bulgusunu ihtiyaç duymadan önce bilmekte yarar vardır: daemon, yükleyemediği bir yapılandırmayla uygulamasız başlamak yerine başlatmayı reddeder; dolayısıyla bu bulgu, o projenin dizininde başarısız olan bir `omnitron up` komutunun size söyleyeceği şeyin aynısıdır. Kontrol, daemon'a sormak yerine dosyaları doğrudan okur; çünkü saatler önce yüklediği bir yapılandırmayı tutan daemon, dosyanın o zamandan beri düzenlenip düzenlenmediğini bilemez.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derinlemesine tanılama — sunulan servisler, bellek dağılımı, bekleyen istekler.

| Seçenek | Etki |
| ------- | ---- |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafiğini oluşturur |
| `--format <mermaid|dot|json>` | Grafik biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafiği tek bir belirteç ve onun kapanışıyla sınırlar |
| `--direction <ancestors|descendants|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulamada bir RPC yöntemini çağırır:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON'a benziyorsa JSON olarak, aksi halde dize olarak ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulama için (proje, yığın ve uygulama bazlı geçersiz kılmalar birleştirildikten sonra) çözümlenmiş ortam değişkenlerini, gizli değerler varsayılan olarak sansürlenmiş biçimde gösterir. `--json` seçeneğini destekler.

| Seçenek | Etki |
| --- | --- |
| `--reveal` | Gizli değerleri açık metin olarak gösterir (yalnızca `admin`; `OmnitronDaemon.revealEnv` yöntemini çağırır ve denetim kaydına bir girdi ekler) |

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç kontrollerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ------- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Uzak bir düğüm kaydeder (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı kaldırır |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias>` | Çalışan rolleri, sahip gözlemlerini ve uygulama süreçlerini inceler |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde toplu görünüm sunar.

| Komut | Etki |
| ------- | ---- |
| `omnitron fleet status` | Filo genelindeki durum |
| `omnitron fleet health` | Filo genelindeki sağlık durumu |
| `omnitron fleet metrics` | Filo genelindeki toplu metrikler |

Kayıtlı bir Linux sistemi için [teslimat ve geçiş](./cluster.md#linux-system-delivery) adımlarını izleyin.
Uygulama varlıkları için [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway) bölümüne bakın.

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ------- | ---- |
| `omnitron cluster status` | Onaylanmış yetki, neden, kiralama güncelliği, dönem (epoch) ve alıcı çitlemeli işlemler. `--json` seçeneğini destekler |
| `omnitron cluster step-down` | Yönetici olarak mevcut kiralamayı serbest bırakır |

Küme işlemleri, daemon yapılandırmasında `cluster.enabled: true` ayarını gerektirir.

## Gizli değerler (durağan halde şifreli) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ------- | ---- |
| `omnitron secret set <key>` | Gizli terminal girdisi veya stdin kullanarak bir gizli değeri saklar |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girdisi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli değeri okur |
| `omnitron secret list` | Tüm anahtarları listeler (değerler gizlenir) |
| `omnitron secret delete <key>` | Bir gizli değeri siler |

Daemon, SQLite durum deposunda şifreli bir zarf saklar; eski `~/.omnitron/secrets.enc` dosyası eski bir geçiş kaynağıdır. Kasaya yapılan yazma işlemlerinin sahibi çalışan daemon'dır. Reddedilen bir RPC yazma işlemi hiçbir zaman dosyalarını doğrudan değiştirmeye geri dönmez.

Terminalde ekrana yansıtılmadan girmek için değeri belirtmeyin veya stdin üzerinden güvenli bir kaynaktan besleyin. Girdi 64 KiB ile sınırlıdır; sondaki tek bir LF veya CRLF kaldırılır. Boş girdi ve çakışan konumsal/`--stdin` kaynakları reddedilir. Konumsal değerler uyumluluğunu korur ancak kabuk geçmişi ve süreç argümanları bunları açığa çıkarabileceği için bir uyarı üretir. `secret get` değeri kasıtlı olarak yazdırır; yalnızca bu çıktının amaçlandığı durumlarda kullanın.

Referansları proje yapılandırmasında tutun; örneğin `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referanslar, değeri hangi uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak dosyalara, ön yüz paketlerine veya komut argümanlarına koymayın. Durağan halde şifreleme; kasa parolasını, durum yedeklerini ve ana makine hesabını koruma gerekliliğini ortadan kaldırmaz.

Uzak dağıtım, kimlik bilgilerini komut argümanlarına gömmek yerine çözümlenmiş yapılandırmayı ve geçiş ortamını Xec'in SSH stdin kanalı üzerinden gönderir. Mevcut dağıtım kiralaması bu işlemleri çitlemeye devam eder. Uygulamaların denetleyiciden bağımsız olarak yeniden başlatılabilmesi için düğüm yapılandırması özel dosyalara (0600) somutlaştırılır; o ana makinenin yöneticisi bu dosyaları okuyabilir. Geçiş çıktısı ortak tanılama sansürleyicisini kullanır, ancak uygulamalar yine de gizli değerleri kendileri yazdırmaktan kaçınmalıdır. Başarısız olan veya kesintiye uğrayan geçişler otomatik olarak yeniden denenmez: yeniden çalıştırmaya karar vermeden önce kayıt defterini (ledger) inceleyin.

## Dağıtım {#deployment}

### Proje dağıtımı — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]`, ya kayıtlı tek adımlı bir dağıtım ardışık düzenini (`OMNITRON_DEPLOYMENT_TARGET` ile karşılaştırılarak denetlenir — bkz. [Bir dağıtım alındısını doğrulayın](./releases.md#deployment-target)) ya da yerel olarak gözden geçirilmiş değişmez bir sürüm değişimini yürütür:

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

Derlenmiş bir sürümü doğrudan `omnitron stack start <project> <stack> --release <id>` komutuyla da dağıtabilir veya geri alabilirsiniz. Önceki bir sürüme dönmek, önceki kimlikle aynı gözden geçirilmiş iş akışını kullanır. Yerel bir yığın için [Yerel bir yığını sabitleyin](./releases.md#pin-a-local-stack) bölümüne bakın.

`omnitron deploy app` ve `omnitron rollback` korunmuş ret komutlarıdır: önceki uygulama bazlı yolları ne istenen bir sürümü kurabildiği ne de daha eski bir yapıyı geri yükleyebildiği için uygulamaları değiştirmeden sıfır dışı bir çıkış koduyla sonlanırlar. İlgili RPC mutasyonları da veritabanı veya süreç değişikliklerinden önce işlemi reddeder.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapısını dağıtmadan veya başlatmadan derler. Kaynak commit'leri, bildirimler (manifest) ve kapılar içeren bir sürüm derlemek için `omnitron release build` kullanın.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Bu makinedeki her Tor konteyneri için Tor gizli servis onion adreslerini gösterir veya çıktıyı tek bir `[project]` ve `[stack]` ile sınırlar. Genel `--json` seçeneğini destekler.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Altyapı {#infrastructure}

Her uygulamanın `omnitronConfig.infrastructure` ayarına göre sağlanan altyapı konteynerlerini (Postgres / Redis / MinIO / özel) yönetin.

| Komut | Etki |
| ------- | ---- |
| `omnitron infra up` | Tüm altyapı servislerini sağlar ve başlatır |
| `omnitron infra down` | Mevcut bağımsız yapılandırmanın sahip olduğu konteynerleri kaldırır ve birimlerini (volume) korur. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana makineyi inceler veya kayıtlı bir yığını çözümleyerek yerel konteynerlerini ya da uzak düğüm bazlı gözlemlerini gösterir. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya tek seferlik SQL çalıştırır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçili veritabanında bir Redis komutu çalıştırır. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` ile, kayıtlı yığın sahibi (`OmnitronProject`) üzerinden geçişleri gözden geçirir (`--dry-run`), uygulamaları `--keep-infrastructure` ile durdurduktan sonra yürütür (`--review` + `--request-id`) veya inceler (`--status`). Bağımsız bir ekosistemde `--stack` olmadan, çalışma alanı `pnpm run migrate` betiklerini bağımlılık sırasıyla çalıştırır. Bkz. [Veritabanı geçişleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahip olunan konteynerleri mevcut birimlerini kullanarak yeniden oluşturur. |

Doğrudan altyapı mutasyonları bağımsız bir kurulum gerektirir. Adlandırılmış yığınlar tanımlayan projeler için konteyner sağlamak veya kaldırmak amacıyla proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü üzerinden kabul gerektirir. Doğrudan konteyner işlemleri sahipliği doğrular ve kaldırmadan önce gözlemlenen Docker kimliğini kullanır.

## Pipeline'lar (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafını çevrimdışı olarak doğrular |
| `omnitron pipeline list` | Tüm pipeline'ları listeler |
| `omnitron pipeline show <id>` | Tek bir tanımı ve geçerli revizyonunu inceler |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturur veya eşzamanlı düzenlemelerin üzerine yazmadan incelenmiş revizyonunu değiştirir |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Kararlı ve incelenmiş bir isteği çalıştırmadan kalıcı olarak kaydeder |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Hazırlanmış bir isteği tek seferlik sahiplenir ve başlatır |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tamamlanan işi yeniden yürütmeden incelenmiş bir kontrol noktasından devam eder |
| `omnitron pipeline reconcile <runId>` | Yeni iş göndermeden uzak başlatma alındılarını inceler |
| `omnitron pipeline run <id> [--params-file <file>]` | Geçerli revizyonu okur ve çalıştırılmak üzere gönderir |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Adımları, denemeleri, durumu, saklanan çıktıyı ve isteğe bağlı kabuk alındısı doğrulamasını inceler |
| `omnitron pipeline cancel <runId>` | İptal isteğinde bulunur ve sahip olunan yürütmeyi bekler |

Tüm pipeline RPC yöntemleri `admin` gerektirir. Parametreler kaynak ikamesi değil, veridir. Başarısız olan, iptal edilen ve kesintiye uğrayan çalıştırmalar sıfırdan farklı bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışı için [Xec otomasyonu](./automation.md) sayfasına bakın.

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Bir veritabanını veya argüman verilmediğinde yerel olarak sağlanan tüm stack veritabanlarını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Bir bucket'ın geçerli nesne içeriklerini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Bir stack'in onion kimliğini yakalar |
| `omnitron backup full` | Bu ana bilgisayardaki stack veritabanlarını, bildirilmiş MinIO bucket'larını, Tor anahtarlarını ve daemon durumunu ziyaret eder |
| `omnitron backup list` | Yedekleri kimliği, stack'i, hedefi ve bucket'ıyla listeler |
| `omnitron backup restore <id>` | Kaydedilen kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Bir veritabanını, `all` veritabanlarını veya `full` geçişini zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, son sonuçlarını ve sonraki çalıştırmayı gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Bir yerel veritabanını yinelenen bir `all` veya `full` geçişinden hariç tutmak için,
zamanlamasına sahip olan daemon üzerinde bir
[zamanlanmış veritabanı hariç tutması](./configuration.md#scheduled-database-exclusions)
yapılandırın. `omnitron backup schedules` yalnızca manuel yedekleme için kullanılabilir
veritabanlarını tanımlar. JSON çıktısı, yüklenen `scheduledDatabaseExclusions`
değerini ve her geçişin `excludedDatabases` listesini içerir. Manuel bir
`omnitron backup create catalog/dev/cache` komutu seçili veritabanını yakalamaya devam eder.

Kaynak yedeklemeleri için açık proje ve stack belirtin. Uygulama yazıcıları
durdurulmuşken korunan altyapı adreslenebilir kalır. Daemon, kapsayıcı
sahipliğini doğrular ve değişmez kimliğini kullanır. Arşiv dizini projeyi,
stack'i ve bucket'ı kaydeder; bir geri yükleme, başka bir stack seçmek yerine
kullanılamayan bir kaynağı reddeder. Kaynak üst verisi olmayan eski arşivler
tam olarak bir uygun yerel hedef gerektirir. Eski nesne arşivleri `storage`
bucket'ına başvurur.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme işlemleri yönetici yetkisi gerektirir. CLI ve Console
istemcileri `OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`,
`{ project, stack, kind: 'storage-objects', bucket }` veya
`{ project, stack, kind: 'tor-keys' }` kabul eder.

Bir `full` geçişi, bildirilmemiş bucket envanterleri ve hatalar dahil olmak üzere
her hedefi bağımsız olarak raporlar. Alıcı daemon üzerinde sağlanan kaynakları
kapsar; uzak daemon'larla otomatik olarak iletişime geçmez. MinIO bucket envanteri
stack'in bildirilmiş `buckets` tanımından gelir. Açık artifact yakalama işlemi,
aynı sağlanan servis üzerindeki başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme pipeline'ı üzerinden
akıtılır. Her işlemin kendine ait özel bir kimlik bilgisi dizini vardır; kimlik
bilgileri ana bilgisayar komut argümanlarında görünmez. Anlık görüntü yalnızca aktarım
ve arşiv doğrulamasından sonra yayımlanır. Kopyalama sırasındaki envanter
değişiklikleri, desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde
çakışan adlar açık bir hataya neden olur.

Bu nesne arşivleri S3 sürüm geçmişini, politikalarını, nesne üst verilerini veya
etiketlerini değil, geçerli baytları korur. Tam geçiş, servisler genelinde atomik
bir anlık görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları duraklatın.
Geri yükleme, arşivlenmiş anahtarların üzerine yazar, diğer anahtarlara dokunmaz ve
mevcut bir bucket gerektirir. Geri yükleme kesintiye uğrarsa, yazıcıları devam
ettirmeden önce hedefi uzlaştırın.

Veritabanı dökümleri, yerel işlem, sıkıştırma, dosya yazımları ve yayımlama için
özel bir hazırlama dosyası ve tek bir son süre kullanır. Varsayılan veritabanı
aktarım bütçesi döküm veya geri yükleme başına 30 dakikadır. Bunu her daemon
üzerinde [veritabanı yedekleme politikası](./configuration.md#database-backup-policy)
bölümünde açıklandığı şekilde yapılandırın. Hedef münhasır olarak oluşturulur;
mevcut bir dosyanın üzerine asla yazılmaz. Başarılı bir yayımlama onaylanmadan
önce dosya içerikleri ve kapsayan dizin senkronize edilir. Yayımlama veya dizinleme
doğrulanamazsa, tamamlanmış bir hedef korunur ve hata mesajı dosyayı ve belirsizliği
belirtir. İşlemi tekrarlamadan önce bu yolu ve yedekleme dizinini inceleyin.

Geçmiş `.meta.json` kayıtları yalnızca SQLite dizini aynı kimliği ve üst veriyi
kalıcı olarak onayladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt
veya başarısız dosya silme işlemi, kaynağı daha sonra yeniden denenmek üzere korur.
Bu dizini korur; bir arşivin uygulamasının verilerini geri yükleyebileceğini
doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfırdan farklı bir
CLI çıkış durumu döndürür. Geri yükleme ve zamanlama değişiklikleri olumlu bir onay
gerektirir. Okuma komutları eksik tanılama verilerini boş bir dizinden ayırt eder
ve hiç yedekleme veya zamanlama olmadığında bile kapsanmayan stack'leri göstermeye
devam eder. Önceden başarısız olmuş bir zamanlanmış geçiş, aksi halde başarılı olan
bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında geçerli
veritabanı aktarım bütçesini raporlar; `--json` aynı tanılama verilerini döndürür.
Süresi dolmuş bir bütçe başarısız bir işlemdir, hiçbir zaman başarılı bir kısmi
yedekleme değildir. PostgreSQL geri yüklemeleri kişisel `psql` başlangıç dosyalarını
yok sayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de bir zaman aşımı hedefe
önceden uygulanmış ifadeleri geri alır: geri yükleme tek bir işlem değildir. Tekrar
geri yükleme yapmaya veya başka bir yolla kurtarmaya karar vermeden önce yazıcıları
durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin çıkış yapması, kapsayıcı içi komutunun durduğunu
kanıtlamaz. Pipeline, sonlandırma iddiasında bulunmak yerine çözümlenmemiş
temizliği raporlar. Veritabanı bütçesi bu daemon üzerindeki her PostgreSQL
dökümü veya geri yüklemesi için geçerlidir; S3 aktarımları ve Tor arşivleri ayrı
sınırlara sahiptir. Veritabanı başına geçersiz kılmalar ve doğrulanmış kapsayıcı
içi exec sonlandırması uygulanmamıştır.

### Tek bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13 itibarıyla kullanılabilir.** Bu komutlar mevcut `OmnitronBackups`
işlem sözleşmesini kullanıma sunar. Denetleyiciyle aynı alındıları kullanırlar;
ayrı bir CLI iş kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` tamamlanmamış yedekleme ve geri yükleme denemelerini
listeler. Tam bir UUID ile, sonlandırma geçmişi dahil olmak üzere o denemeyi okur.
İnceleme salt okunurdur. İptal ve uzlaştırma için yönetici yetkisi ve incelenen
tam revizyon gerekir. Eski bir revizyon, daha yenisini getirip eylemi tekrarlamadan
başarısız olur.

`reconcile` aynı yürütmeyi gözlemler; hiçbir zaman bir dökümü veya geri yüklemeyi
tekrarlamaz. `cancel` sahibinden o denemeyi durdurmasını ister ve sınırlı onayını
bekler. Başarılı bir uzlaştırma **başarısız** bir yedekleme döndürebilir: bu, bir
arşiv oluşturulduğu anlamına değil, durdurulan yürütmesinin onaylandığı anlamına gelir.
Tamamlanmamış veya bilinmeyen bir sonuç, sıfırdan farklı bir çıkış kodu ve JSON
hatasında tam alındıyla birlikte `BACKUP_OUTCOME_UNCONFIRMED` döndürür. İncelenmemiş
bir deneme kaynak sahipliğini korur. Her iki komut da eksik bir arşivi yükseltmez
veya oluşturulması onaylanmadığında bir kapsayıcı kimliği uydurmaz.

`982499fb` ile derlenen bir arka uçta, süresi dolmuş bir veritabanı aktarımı
`BACKUP_DEADLINE_EXCEEDED` kodunu taşır. İşlem yapmadan önce `state` değerini
okuyun. `failed` alındısı yürütmenin sona erdiğini onaylar. `unknown` alındısı
son sürenin dolduğunu ve yürütmenin hala uzlaştırmaya ihtiyaç duyduğunu gösterir.
İşlem UUID'si, alındıyı aktarım aşaması ve arşiv bayt sayısıyla birlikte daemon
tanılamasına bağlar. Önceki derlemelerde, bir alındı yalnızca `BACKUP_FAILED`
raporladığında eşleşen zamanlanmış geçişe veya daemon hatasına bakın.

### Bilinmeyen bir yedeklemeyi inceleme {#backup-unknown-review}

**Omnitron 0.4.13 itibarıyla kullanılabilir.** Yürütücü uzlaştırması bir veritabanı
yedeklemesinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı olduğunu,
başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeklemeye izin vermek
için `omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut, kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve incelenen revizyonu
orijinal alındıya kaydeder. Durumu `unknown` olarak kalır; tamamlanma kanıtı veya
onaylı bir arşiv yoktur. Mevcut arşivler ve çözümlenmemiş hazırlama dosyaları olduğu
gibi kalır. Eski işlem kimliği yeniden çalıştırılamaz. **Yeni** bir yedekleme kimliği
veritabanını sahiplenebilir, ancak yerel uzlaştırma eski yürütmenin durduğunu veya
mevcut olmadığını onaylayana kadar bu kaynak üzerindeki geri yükleme ve diğer
etkiler engellenmiş olarak kalır. Denetleyici, denemeye hala sahipken veya bir
çalışma zamanı devri hazırlarken incelemeyi reddeder. `backup operations` incelenen
bilinmeyen denemeleri göstermeye devam eder.

Sıfır çıkış durumu yalnızca incelemenin kaydedildiğini onaylar. Kesintiye uğramış
bir yanıttan sonra, kararı daha yeni bir revizyonla tekrarlamak yerine orijinal
alındıyı inceleyin. İptal ve uzlaştırma kendi sonuç kontrollerini korur.

Bu RPC'den önceki bir denetleyici için `--offline` aynı işlem günlüğünü kullanır.
Yönetilen tüm servislerin normal yaşam döngüsü üzerinden durdurulmasını, kaydedilen
sahibin temiz kapanmasını ve yerel işlem kanıtını ve yedekleme incelemesini
destekleyen seçili bir çalışma zamanını gerektirir. Komut servisleri **kendi
başına durdurmaz**. Bu yoldan önce bakım penceresini ve geri almayı hazırlayın;
normal çevrimiçi komut, yetkin bir denetleyicide kapatma gerektirmez.

Bir inceleme kaydedildikten sonra çalışma zamanı seçimi, arka uç değiştirme ve
kurtarma, geçmişini ve geri yükleme kısıtlamasını koruyamayan bir denetleyiciyi
reddeder. Uygulama sürümleri veya yürütme sahibi önceki sürümlerine dönse bile
geri alma uyumlu bir arka ucu korumalıdır. Bu bir kabul kararıdır, eksik yürütme
alındısının onarımı değildir.

Zamanlamalar daemon yeniden başlatmaları boyunca kalıcıdır; daemon kapalıyken
çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama arka uç devrini
engeller. Hazırlık zamanlama kabulünü duraklatır ve iptal edilen bir devir kalıcı
zamanlamaları yeniden etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de sınırlar.
Arşiv kaldırma işlemi eşzamansızdır, bu nedenle büyük dosya silme işlemi RPC'yi
veya nabız sinyallerini (heartbeat) durdurmaz. Tek bir arşivin geri yüklenmesi ve
silinmesi sıralı hale getirilir; bağımsız arşivler bağımsız kalır. Bir silme işlemi
yalnızca dosyaları ve dizin girişi kaldırıldıktan sonra onaylanır. Hata durumunda
yeniden denemeden önce raporlanan kimliği inceleyin: dizin tamamlanmamış temizliği
korurken dosyalar zaten silinmiş olabilir. Listeleme işlemi bu silme işlemini
hiçbir zaman örtük olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir dağıtımı ölçeklendirir |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel / sanal makineleri kaydedin.
`remote daemons` kavramından farklıdır — düğümler, bir daemon çalıştırabilen
veya çalıştırmayan SSH hedefleridir.

| Komut | Etki |
| ------- | ------ |
| `omnitron node list` (takma ad `ls`) | Kayıtlı düğümler ve en son gözlemlenen bağlantı durumu. `--json`, `data.nodes` içinde tam kimlikleri döndürür. |
| `omnitron node add ...` | Bir düğüm kaydedin (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü güncelleyin |
| `omnitron node remove <id>` (takma ad `rm`) | Bir düğümü kaldırın |
| `omnitron node check [id]` | Bağlantı denetimi (belirtilmezse tüm düğümler) |
| `omnitron node ssh-keys` | `~/.ssh/` dizinindeki kullanılabilir SSH anahtarlarını listeleyin |
| `omnitron node reconcile <node>` | Doğrulanmamış geçmiş metrikleri inceleyin; yalnızca yönetici |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir worker'dan bir [işaretli test olayı](./observability.md#alert-drill) kuyruğa alın ve doğrulayın. Yönetici gerektirir. |

Filo otomasyonu için `omnitron --json node list` kullanın. Her düğüm tam kimliğini, uç noktalarını, çalışma zamanını, etiketlerini ve en son durumunu içerir. Null durum, denetleyicinin henüz bir gözleme sahip olmadığı anlamına gelir. Aynı komut eski denetleyicilere karşı da çalışır.

Ham node-check sonuçlarını yorumlayan tarayıcı ve CLI araçları,
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` değerlerini ve `OmnitronCheck` /
`OmnitronFinding` türlerini `@omnitron-dev/omnitron/node-check` paketinden içe aktarabilir.
Her gözlemi `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
şeklinde sınıflandırır; böylece SSH zaman aşımları veya hatalı biçimlendirilmiş çıktılar asla
yanlışlıkla `not-installed` veya `not-running` olarak yorumlanmaz.

SSH anahtarı kimlik doğrulaması için düğüm kayıt defteri bir dosya referansı veya şifrelenmiş özel anahtar tutar. Satır içi anahtara sahip bir düğüm okunurken veya düzenlenirken **Saklanan anahtarı koru** gösterilir. Bir düğümün ana bilgisayarını, portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlangıç sırasında kasaya (vault) taşınır. Kasa kullanılamıyorsa, kurtarma için özgün kimlik bilgisi korunur ve denetleyici bekleyen geçişi bildirir.

`node reconcile`, `--restore` verilmedikçe salt okunurdur. Saklanan kaynak örneklerini
özgün zaman damgası, değer ve normalleştirilmiş etiketleri kullanarak PostgreSQL ile
karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler Titan'ın kalıcı
depolama işlemi üzerinden geri yüklenir. Kaynak, kanıtı yalnızca bu commit işleminden sonra kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder; bir sayfa en fazla 256 girdi
ve 2 MiB içerir. JSON çıktısı sayımları, çözümlenmemiş kaynak satırlarını ve bir `continuation`
nesnesini içerir. `after`, `through` ve `epoch` değerlerini `--after`, `--through` ve
`--epoch` kullanarak sürdürün. Başarısız bir onaydan sonra aynı imleci yeniden deneyin. Tamamlanmış bir
onarımı tekrarlamak yeni örnek oluşturmaz.

Kaynak mutabakat protokolünü desteklemelidir. Doğrulanmamış girdisi olmayan eski bir düğüm
işlem yok (no-op) olarak yanıt verir. Boşlukları olan eski bir düğüm için uyumlu bir
güncelleme veya gözden geçirilmiş bir bakım worker'ı hazırlayın; komut sessizce SSH kodu
çalıştırmaz. Bkz. [geçmiş mutabakatı](./cluster.md#reconcile-historical-metric-receipts).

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

`--ssh-secret-stdin` ile etkileşimli bir terminal maskelenmiş bir istem gösterir: **Enter**
parolayı veya anahtar parolasını gönderir ve **Ctrl+C** düğümü değiştirmeden iptal eder.
Bir pipe EOF'a kadar okunur; sondaki tek bir LF/CRLF kaldırılır, boşluklar ise korunur.
Girdi 64 KiB ile sınırlıdır. Gizli bilgiler hiçbir zaman komut satırı argümanı olarak verilmez.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` üzerinde, `--ssh-auth` tarafından açıkça değiştirilmedikçe gizli bilgi düğümün kayıtlı
kimlik doğrulama yöntemine aittir. Böylece mevcut anahtar doğrulamalı bir düğüm, `--ssh-auth key`
ifadesini tekrarlamaya gerek kalmadan bir anahtar parolası alabilir.

## Webapp (konsol arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | React + Vite paketini derleyin |
| `omnitron webapp start [-f]` | Console'u başlatın ve otomatik başlatmayı etkinleştirin; `-f, --force` bu örneğe ait kapsayıcıyı açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'unu durdurun ve otomatik başlatmayı devre dışı bırakın |
| `omnitron webapp status` | Kapsayıcının durumunu ve yayımlanan adresini okuyun |
| `omnitron webapp open` | Otomatik başlatmayı değiştirmeden gerekirse geçici olarak başlatarak Console'u açın |

Omnitron 0.4.13, CLI ve daemon için tek bir Console yaşam döngüsü sunar. Başlatma,
hizmet veren daemon'ın yerel yönetici soketini, yapılandırılmış portlarını ve
yayımlama politikasını kullanır. Durum ve durdurma işlemleri Docker'ı bağımsız olarak inceler;
bu nedenle başarısız bir arka uç Console'unu durdurmayı engellemez. Etkin ve gözden geçirilmiş bir çalışma zamanı güncellemesi,
alındısı son duruma ulaşana kadar Console değişikliklerini rezerve eder.
Bu yerel yaşam döngüsü işlemleri yerel macOS/Linux kilitlemesi kullanır.

Beş komutun tamamı genel `--json` bayrağını destekler. Derleme çıktısı `distPath` ve
`durationMs` alanlarını içerir; derleyicinin alt süreç çıktısı yakalanır. Başlatma, gözlemlenen
`running`, `healthy`, `port`, `url` ve `autoStart` alanlarını; durdurma ise `stopped` ve
`autoStart` alanlarını bildirir. Null `autoStart`, güncellenecek kayıtlı bir daemon yapılandırması olmadığı anlamına gelir.
Açma işlemi sistem tarayıcı başlatıcısını bekler ve `browserOpened` değerini
ve önce Console'u başlatıp başlatmadığını bildirir.

Yaşam döngüsü hataları `outcome: "not-started"` (örneğin daemon mevcut değil),
`"unknown"` (kapsayıcı işlemi başarısız oldu ve kısmi değişiklikler yapmış olabilir) ve
`"applied"` (Console eylemi tamamlandı, ancak sistem tarayıcısını açma gibi sonraki bir adım
başarısız oldu) durumlarını ayırt eder. Applied sonucu bir geri alma (rollback) değildir.
Yeniden denemeden önce `omnitron --json webapp status` çıktısını inceleyin.


## Bilgi tabanı (MCP) {#knowledge-base-mcp}

| Komut | Etki |
| ------- | ------ |
| `omnitron kb mcp` | Yapay zekâ asistanları için MCP stdio sunucusunu başlatın |
| `omnitron kb index [--full] [--watch]` | Bilgi tabanını yeniden indeksleyin |
| `omnitron kb status` | KB indeks sağlığı ve istatistikleri |
| `omnitron kb query <question>` | KB'ye karşı bir sorgu test edin |

## Çıkış kodları {#exit-codes}

| Kod | Anlam |
| ---- | ------- |
| `0`  | Başarılı |
| `1`  | Genel hata (RPC hatası, yapılandırma hatası, başarısız kapı veya engelleyici) |
| `2`  | Daemon'a ulaşılamıyor, `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` sağlama toplamı uyuşmazlığı veya eksik `stack diagnose` / `release status` kanıtı |
| `3`  | Yetkilendirme başarısız |
| `130` | `Ctrl+C` (`SIGINT`) ile kesildi |

`--json` çıktısıyla birleştirildiğinde bu, herhangi bir CI veya ajan
hattını yönetmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — betiklenebilir herhangi bir denetim için
  jq'ya yönlendirin.
- **`omnitron logs my-app -f --grep error`** — yoğun bir desende takibi
  daraltın.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için tırnak içine alınmış
  JSON dizesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda nelerin çalıştığını kontrol etmek
  kazara çift başlatmayı önler.
- Ajan iş akışlarında **`omnitron --json`** — biçimlendirilmiş çıktıyı asla
  ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release`, proje ve çalışma zamanı commit'lerinden yapıtlar derler ve doğrular.
Derleme, kanıtlama (attestation), yapıt deposu aktarımı ve saklama komutları için
[Sürümler ve doğrulama](./releases.md) sayfasına bakın.

Son kaydedilen dağıtımların yanında mevcut yığın durumlarını, düğüm erişilebilirliğini
ve uygulama sayılarını görmek için `omnitron release status <project>` kullanın.
`--json` aynı kanıtları taşır. Çıkış kodu `2`, bildirilmemiş bir mevcut sürüm kimliği dahil olmak üzere
eksik bir yanıtı işaret eder; "hiçbir şey dağıtılmamış" olarak değerlendirilmemelidir.
`release list` ve `show`, denetleyici yapıtlarını ve denetim geçmişini açıklar; bu yapıtların
şu anda çalışmakta olduğu iddiasını taşımaz.

`omnitron release status <project> --inspect-installed`, her yığının saklanan arşivlerinin,
bootstrap yapısının ve bildirilen çerçeve derlemesinin açık ve salt okunur bir incelemesini ekler.
Uygulamaları yeniden başlatmaz veya başlatma kanıtlarını değiştirmez. Arşiv SHA-256 değeri ve
bayt sayısı her eşleşen katalog sürümünü tanımlar; değişiklikler, belirsiz eşleşmeler ve
kullanılamayan düğüm arka uçları görünür kalır. JSON bu sonuçları `installed` içinde, doğrulanmış
başlatma alındılarından ve denetim geçmişinden ayrı tutar. Eşleşen bir bootstrap kısmi bir
denetimdir; kurulu veya yüklü tüm kodların kanıtı değildir. İşlem görüntüleyicilere açıktır
ve düğüm, arşiv ve süre sınırlarıyla kısıtlıdır.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Projenin hesap aracını uzak bir yığın üzerinde çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını kasada (vault) saklar; `--show` ve `--census` bunu inceler. `--remove` hesap kimliğini gerektirir. Proje kendi rol modelini ve araç uygulamasını sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi bakım kilidini okur. `on --minutes 15` süreli bir kilit ayarlar; `off` kilidi kaldırır. |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak arka plan servisi (daemon) üzerindeki adlandırılmış uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Mühürlenmiş Linux derlemelerini denetleyici hesabı altında içeri alır. Özdeş içe aktarmalar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özet değerlerini (digest) listeler. `--json` destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir partiyi (batch) kaydeder ve doğrulamayı başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply` her düğüm doğrulandıktan sonra planı gönderir. `--wait` doğrulamayı veya etkinleştirmeyi takip eder. Eşgüçlü (idempotent) gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | Gözden geçirilmiş yönetilen arka uç güncellemesini planlanan sırada başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilen planı ve her sunucunun sonucunu okur. Takip etmek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Belirsiz bir sonucu mevcut düğüm kanıtlarıyla karşılaştırarak uzlaştırır (daha yeni bir mühürlenmiş commit ile uzlaştırırken `--superseded-by` kullanın). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Uzak bir düğümde veya yerel olarak (`--local`) sürümler arasında değişmez statik varlık havuzlarını korur. Bkz. [Değişmez statik varlık havuzları](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Eski altyapı bağlamalarının çift taraflı Ed25519 + X25519 onayı için yerel Unix-soket koruyucu (custodian) iş akışı. Bkz. [Korunan altyapı bağlamaları](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Yerel olarak kurulu Agent Studio sağlayıcı CLI'larını ve bağdaştırıcı hazırlığını inceler. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Yerel bir abonelik bağdaştırıcısını bir proje çalışma alanına veya planlama odasına bağlar. Bkz. [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` tutulan sürümleri denetler. Kirli bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini yazdırmadan bir kasa gizli anahtarı üretir. `--bytes` 16–1024 aralığını kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex kabul eder. |
| `omnitron secret copy <from> <to>` | Bir değeri yazdırmadan kasa anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana makine servislerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Denetim düzlemi değişikliklerini en yeniden en eskiye sıralı listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfaya `--before-id <entry-id>` ile devam edin; iki imleç seçeneğini bir arada kullanmayın. `--limit` 1–500 aralığını kabul eder, varsayılan 50'dir. |

Hesap temizleme modları projenin aracına aittir: `--leftovers` bir
sayım (census) gerçekleştirir, `--leftovers rehearse` geri alınan işlemlerde kaldırmayı önizler
ve `--leftovers apply` kalıcı kaldırma talep eder. Temizliği uygulamadan önce sayımı ve
proje ilkesini inceleyin.

Filo planı makbuzları her hedefin `backupOperations` bilgisini sunar. CLI ve Console,
planı uygulamadan önce bunların kimliklerini, revizyonlarını ve kaynaklarını gösterir. Tamamlanan
arşivler erişilebilir kalır. Bitmiş bir deneme iptal gerektirmez; değişen veya
yeni etkin denemeler yeni bir inceleme gerektirir. Otomatik geri alma, planlamadan sonra
başlatılan yedeklemeleri iptal etme iznine sahip değildir.

## Filo kurtarma ve ana makine ingress'i {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` seçilen düğümden, makbuzundan bir paket (bundle)
etkinleştirmesini kurtarmasını ister. İlgili işlem tarafından üretilen makbuzu kullanın;
kurtarma yeni bir sürüm dağıtımı veya rastgele dosyalar dağıtmaya yönelik bir komut değildir.

`omnitron infra ingress` ana makineye ait ingress'i uygulama yığınlarından bağımsız olarak
yönetir. Bildirim (manifest) güdümlü işlemler karşılaştır-ve-değiştir (compare-and-swap) denetimleri
için `expectedGeneration` kullanır; böylece bayatlamış bir plan daha yeni bir sahip durumunun üzerine yazamaz:

- `omnitron --json infra ingress configure <host.json>` — tek seferlik değişmez ana makine vekil sunucu (proxy) kurulumu
- `omnitron --json infra ingress status` — yapılandırılan ve gözlemlenen nesilleri, `ownerRevisions` ve `recoveryPending` değerlerini okur
- `omnitron --json infra ingress check <manifest.json>` — salt okunur kabul denetimi (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — değişmez hazırlama (staging) + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür)
- `omnitron --json infra ingress apply <manifest.json>` — atomik sembolik bağ yayını + loopback onayı (`preparedOwnerRevision` ve ilk eski devralma için `takeover` destekler)
- `omnitron --json infra ingress remove <manifest.json>` — bir `(project, stack, app)` sahibini kaldırır
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`, `expectedGeneration` ve `expectedOwnerRevision` kullanarak bir sahibi geri alır
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — başka bir kiracı katılmadan önce ilk sequence-1 eski köken (origin) devrini geri alır
- `omnitron --json infra ingress recover` — kesintiye uğramış bir yayın veya devralma günlüğünü uzlaştırır

Bildirim şemaları ve devralma ön koşulları için [Ana makineye ait genel ingress](./infrastructure.md#host-owned-public-ingress) belgesine bakın.

Kontrollü bir bakım penceresi için sahibinin alan adlarını, TLS'sini ve
ayrılmış portlarını koruyun ve her rotanın konumları için `[{ "path": "/", "deny": 503 }]` kullanın.
Servislerini veya statik bağlamalarını değiştirmeden önce doğrulayıp uygulayın. HTTPS
`503`, `Retry-After: 60` ve `Cache-Control: no-store` döndürür; diğer sahipler rotalarını
korur. `infra ingress restore` için önceki nesli ve bakım sahibi revizyonunu
saklayın. Trafiği yalnızca özel hazırlık denetimleri geçtikten sonra açın.
Ingress'i geri yüklemek uygulama süreçlerini veya verilerini değil, yönlendirmeyi değiştirir. Bakım durumu,
açık bir yayın veya geri yükleme yapılana kadar arka plan servisi yeniden başlatmalarında kalıcıdır.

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

Parola girişi, hesap sayfalandırma ve atomik rol değişiklikleri için [Console erişimi](./access.md) belgesine bakın. Bağımsız olarak doğrulanan ana makine sabitlemeleri, oturum sahipliği ve `Ctrl+]` bağlantıyı kesme için [SSH çalışma alanı](./terminal.md) belgesine bakın.

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Çevrimdışı devreye alma ana makinesinde gözden geçirilmiş kaydı imzalar. Genel imzalı kaydı yazmak için `--key-file` ve `--output` sağlayın. [Kurulum sahibi kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan arka plan servisinden etkin RPC izinleri |
| `omnitron access users` | Devam imleciyle güvenli hesap dizini |
| `omnitron access create` | Gizli bir istemden veya stdin'den okunan bir parolayla hesap oluşturur |
| `omnitron access role` | Karşılaştır-ve-değiştir rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal eder |
| `omnitron node ssh-key` | Bir ana makine parmak izini inceler veya açıkça güvenir |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk |
| `omnitron terminal list` | Bu çağırana ait oturumları listeler |
| `omnitron terminal close` | Sahip olunan bir terminali kapatır |

## Dosya çalışma alanı {#file-workspace}

`omnitron files`, denetlenen Console dosya servisini paylaşır. Komutlar arasında `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` yer alır. Tümü `--json` destekler; denetlenen değişiklikler gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` bir arşiv dosyasını veya geri yüklenen klasörü açıkça seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için [Dosya çalışma alanı](./files.md) belgesine bakın.

Yığın durdurma/durum JSON çıktısı, düğüm başına onay içeren kalıcı bir `stopOperation` içerir.
Kaybolan bir yanıt doğrulanmamış sayılır ve gerekli her düğüm durdurmayı onaylayana kadar
CLI başarısız çıkış koduyla sonlanır. Yeniden denemeler, mevcut tahsis bağlamaları ve yükseltme ön koşulları için
[onaylı yığın durdurmaları](./projects.md#confirmed-stack-stops) belgesine bakın.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Daemon](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servisler referansı](./services-reference.md) — her
  CLI komutunun hedeflediği RPC yüzeyi
- [Console](./console.md) — GUI karşılığı
