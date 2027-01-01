---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Komutları göreve göre arayın, bir incelemenin neye yetki verdiğini denetleyin ve eşleşen operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "d7475a74676f2bf3"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek çalıştırılabilir ikili dosyadır. Yönetim komutları `~/.omnitron/daemon.sock` üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve migrasyon komutları CLI sürecinde çalışır; uygulama migrasyonları çalışan bir daemon olmadan da yürütülebilir.

Kurulumunuzdaki seçenekleri kontrol etmek için `omnitron <group> <command> --help` komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx) takip eder. Bazı komutlar yayımlanmış bir pakettekinden daha yeni bir denetleyici gerektirir.

## Çalışan bir düğümü kontrol etme {#check-a-running-node}

Salt okunur kontrollerle başlayın. `edge` yerine listeden bir ad yazın.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Bilmek istediğiniz | Nereye bakmalısınız |
| --- | --- |
| İsteği hangi kod gönderdi? | CLI sürümü, uzak bir istek için bile komutu çalıştıran makineye aittir. |
| Tüm düğüm güncellendi mi? | Her backend, sahip (owner) ve guardian satırındaki paket ile Git commit'ini karşılaştırın. Bir backend devri diğer rolleri önceki bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC** değerini, gözlemin yaşını ve sahip dönemini (owner epoch) kontrol edin. |
| Çalışan bir uygulamanın neden PID'si yok? | Bir grupta birden fazla süreç olabilir. Terminalinizi genişletin ve adları, durumları ve PID'leri görmek için girintili süreç satırlarını okuyun. Tire işareti o satır için PID sağlanmadığı anlamına gelir. |
| Uygulama istekleri sunmaya hazır mı? | Sağlık ve sürüm onayı için `omnitron stack status <project> <stack>` kullanın. Çevrimiçi bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Daha eski eşler (peers) bir sürümü veya alt süreçleri atlayabilir. `not reported` değerini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteği gönderin ve döndürülen rolleri ve uygulama nesillerini inceleyin.

## Tek bir yığını inceleme {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır. Oluşturulan komutu hedeflediğiniz denetleyiciye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin, bir anlık görüntü ile başlayın, ardından aynı süreçlerin iki sağlıklı gözlemi için bekleyin. `reports` ve `dev` değerlerini kendi projeniz ve yığınınızla değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında bir yedek süreç çevrimiçi olabilir. CLI; sürüm, başlatma ve altyapı kanıtlarıyla birlikte her sürecin neslini, PID'sini ve yeniden başlatma sayısını kontrol eder. Kimlik değişikliği yeni bir gözlem çifti başlatır. Zaman aşımı yığına dokunmadan bırakır.

Bir ön koşul eksikse, başlatma kararı vermeden önce [planlanan değişiklikleri inceleyin](#stack-management). Uzak bir aktarım için işlemi [dağıtım kaydı](#trace-a-deployment) ile karşılaştırın. Ayrıca [aynı kapsamı Console'da da kontrol edebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam Değişkeni                 | Etki                                                             |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Makine tarafından okunabilir JSON; döndürücüleri ve biçimlendirmeyi bastırır |
| `--version`                               | CLI sürümünü yazdır                                              |
| `--help`                                  | Komut başına yardım                                              |

`--json` destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }` sonucu döndürür; hatalar stderr üzerinde `{ "ok": false, "error": ... }` kullanır. Makine çıktısı açık bir eylem sözleşmesidir. Desteklenmeyen komutlar **eylemlerini yüklemeden veya çalıştırmadan önce** bayrağı `2` çıkış kodu, `JSON_OUTPUT_UNSUPPORTED` kodu ve `outcome: "not-started"` ile reddeder; işlemi gerçekleştirip ardından çıktısından şikayet etmezler. Bu durum `OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar için de geçerlidir.

Sonuç döndürmeden sonlanan bildirilmiş bir JSON komutu `JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi tamamlanmış olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar çıktılarını doğrular ve çıkmadan önce stdout ile stderr'i boşaltır; böylece büyük günlük dışa aktarımları başka bir sürece yönlendirildiğinde (pipe) eksiksiz kalır. Hem JSON sonucunu hem de çıkış durumunu kontrol edin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ----- | -------- |
| **Daemon yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değiştirme** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Yerel çalışma zamanı güncellemeleri** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **İşletim sistemi denetimi** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
| **Denetleyici derlemeleri ve sürümler** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Sürüm kabulü** | `stack check-release <project> <stack> <id>` |
| **Geliştirme SDK'sı** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proje** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topoloji** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Yığın (Stack)** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Uygulama yaşam döngüsü ve izleme** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Bilgi ve sistem** | `list` (takma ad `ls`), `status`, `config`, `init`, `system`, `audit` |
| **İzleme (Monitoring)** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Ölçeklendirme** | `scale` |
| **Tanılama ve depolama** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Veritabanı şeması** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Uzak (Remote)** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Filo (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux sistem teslimatı](./cluster.md#linux-system-delivery), [ağ geçidi hazırlığı](./releases.md#prepare-gateway) |
| **Küme (Cluster)** | `cluster status`, `cluster step-down` |
| **Gizli bilgiler (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Dağıtım** | `deploy [project]`, `deploy build` |
| **Altyapı ve giriş (ingress)** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **İşlem hatları (Pipelines)** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Yedekleme** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Düğümler** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Erişim ve dosyalar** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH ve Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web uygulaması** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Bilgi tabanı** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topoloji çalışma alanı {#topology-workspace}

`omnitron topology refresh <project> [stack]` uygulamaları başlatmadan özel SQLite içinde önyükleme (bootstrap) bağımlılık bildirimlerini açıkça yakalar. Yönetici yetkisi gerektirir, sınırlandırılmış ayrı okuyucu süreçler kullanır ve son başarılı meta veriyi korurken uygulama bazlı hataları döndürür. Grafik okumaları izleyiciler (viewers) için erişilebilir kalır. Uygulama veya bağımlılık yeniden derlemelerinden sonra yenileyin; kaynak/yakalama zamanlarını ve kapsam uyarılarını `project topology` veya `topology show` ile inceleyin.

Bağımsız olarak sahip olunan yerel bir yığın için hazırlanmış bir adayın bildirimlerini okumak üzere `omnitron topology refresh <project> <stack> --release <id>` komutunu kullanın. Yönetici bunları önceki sürüm çalışırken yakalayabilir. Bkz. [yerel sürüm hazırlığı](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` yığının bildirilen `capacity` ilkesini yapılandırılmış, hazır ve planlanan replikalarla karşılaştırır ve isteğe bağlı olarak uygun eklemeleri topoloji taslağına hazırlar.

`omnitron topology show <project> <stack>` yapılandırılmış, istenen ve gözlemlenen yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>` revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular; `apply <project> <stack> <plan-id>` bu hedefi kabul eder. Kabul işlemi yürütülebilir yapılandırmayı değiştirmez veya bir migrasyon çalıştırmaz. Bkz. [topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı migrasyonları {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts` dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça daemon veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir ön ek seçer ve `down --steps N` bir son eki geri alır. `verify` bütünlük bilinmiyorsa veya uyuşmuyorsa 2 ile çıkar. Doğrudan `up` ve `down` tek başına (standalone) bir kurulum gerektirir. Kümelenmiş bir denetleyici şema değişikliği için incelenmiş backend şema iş akışını kullanın. Bkz. [migrasyon yapılandırması ve kurtarma](./migrations.md).

## Arka uç değiştirme {#backend-replacement}

`backend status --json` çalışan arka plan servisinin yerleşik (resident) yürütmeyi destekleyip desteklemediğini raporlar. `backend upgrade <sealed-dist> --check` bir adayı ve geri alma yapıtını doğrular. `--check` olmadan yalnızca yerleşik moddaki bir arka ucu değiştirir. `backend abort <checkpoint>` emekliye ayırma öncesinde hazırlığı iptal eder; `backend recover <checkpoint>` ilgisiz, canlı bir arka ucu devre dışı bırakmayı reddeder; başlangıç seçimi yayımı kesintiye uğradığında doğrulanmış bir ardılı uzlaştırabilir. Genel arka uç API'si kullanılamaz durumdayken kesintiye uğramış bir etkinleştirmenin salt okunur incelemesi için `--check` (`omnitron --json backend recover <checkpoint> --check`) geçin; `--check` hiçbir zaman denetim yetkisi vermez, makbuz yazmaz veya bir arka uç başlatmaz. Geri yüklenmiş hazırlanmış kaynağı hazır sertifikası yayımlayıp ardından `unconfirmed` bekleme durumunda sonlanmış yönetilen bir macOS kullanıcı kurulumu için, sertifikalı kaydı incelemek üzere `omnitron --json backend recover --certified-source --check` komutunu çalıştırın ve aynı sürümle devam etmeye yetki vermek için bir kontrol noktası argümanı veya diğer kurtarma bayraklarıyla birleştirmeden `omnitron --json backend recover --certified-source --review <sha256>` komutunu çalıştırın. Bir incelemenin yanlışlıkla kurtarma işlemini yürütmesini önlemek için `--review` bayrağının konumsal bir kontrol noktası ile birlikte verilmesi reddedilir.

`omnitron backend install <sealed-runtime>` doğrulanmış bir sürümü etkinleştirmeden kalıcı depolamaya kopyalar. `omnitron backend installation --json` başlangıç seçimini ve tamamlanmamış etkinleştirmeyi raporlar. `omnitron backend select <sha256>` yüklü bir sürümü yalnızca arka uç ve yürütme sahibi durdurulmuşken seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut hazır olma durumundan sonra seçimi kalıcı hâle getirir ve geri alma sürümünü korur. Kararlı başlatıcı `$OMNITRON_HOME/runtime/bin/omnitron` konumundadır.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini korurken seçilen CLI'ı takip eder. Önceki bir güncelleme başlatıcıyı daha eski bir sürümde bıraktıysa, güncel CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu işlem seçili yüklü çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir arka uç seçmez, servisleri veya uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları, tam arka uç yapıtı kabulünü tekrarlamadan özel seçimi okur; arka uç başlatmaları ve geçişleri yine de mühürlü çalışma zamanının tamamını doğrular.

Bir sahip yeniden başlatması zamanlamadan önce adayı yükleyin, ardından örneğe karşı kendi CLI'ını çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check
```

Sonuç, mevcut ve önerilen sürümleri ve geçiş (migration) kapsamını tanımlar; JSON çıktısı ayrıca doğrudan soğuk A→C değişimi desteklendiğinde `directPairRestartProtocol: 1` değerini ve sahip değişiminden önce yeni bir teslimat veya makbuz denetimine ihtiyaç duyan kullanıcı servisi denetleyici yönetimli uygulamalar için `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) alanlarını raporlar. Bu denetimi uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim işlemi, arka uç ve sahip durdurulduktan sonra kurulum kilidi altında denetimleri tekrarlar. Küme koordinasyonu devre dışı bırakılmış, bağımsız olarak denetlenen bir worker her iki sürümdeki eksiksiz SQLite geçiş kayıt defterini karşılaştırır. Denetleyiciler, kayıtlı worker'lar ve kanıtlanmış yönetilen rolü olmayan kurulumlar her iki kayıt defterini karşılaştırır. Değişen worker geçişleri ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim denetimi canlı sahip uyumluluğunu kanıtlamaz. Bu karar için `backend upgrade --check` kullanın.

Sıcak arka uç incelemesi, denetleyici ve koruyucu üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `backend upgrade <sealed-dist> --check --json` incelenen denetleyiciyi, yapılandırma özetini ve kesin yedekleme girişimlerini raporlar. Uygulama işlemi, yalnızca sahip olunan bu girişimleri günlük revizyonları aracılığıyla iptal edebilir. Aday, emekliye ayırma öncesinde dondurulmuş kontrol noktasını yine doğrular; inceleme bir kurtarma sertifikası yayımlamaz. Bilinmeyen sonuçlar ve yeni yedekleme girişimleri geçişi engeller. Tek başına bir yükseltme o komut içinde yeni bir kabul alır; ayrı bir `--check` komutu bir incelemedir, kalıcı bir onay değildir. Filo ve local-sync planları çağrılar arasında incelenmiş yetkilerini korur.

Desteklenen bağımsız servisler için `omnitron backend guardian prepare <sealed-runtime>` özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan>` yürütme sahibini ve uygulama süreçlerini koruyarak planı uygular veya sürdürür. Mevcut arka uç sürümü güncellenmiş koruyucu altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>` ana veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>` bunu paylaşılan geçiş kilidi altında uygular veya sürdürür. Geri almanın ardından `prepare <sealed-runtime> --from-plan <applied-plan>`, özgün çalışma zamanlarını ve kesin veritabanı geçmişini denetleyerek önceden uygulanmış aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>` iki mühürlü sürümü arasındaki bir yükseltme veya geri alma için tam olarak o uygulanmış planı gerektirir. Eski köprüler, değiştirilmiş tanımlar, yabancı veritabanları ve yerel düğüm şema geçişleri reddedilir.

**Omnitron 0.4.13 sürümünden itibaren:** `backend select <installed-sha256> --schema-plan <applied-plan>` önceden uygulanmış bir ana genişletmenin ardından soğuk bir seçime izin verir. Yayımlanmış özel makbuzu, özgün mühürlü sürümleri, gerçek veritabanını ve eksiksiz geçiş geçmişini denetler. Daha sonraki bir adayın, planın hedefiyle birebir aynı ana ve düğüm geçiş ağacına sahip olması gerekir. Komut yalnızca veritabanını inceler; ne geçiş uygular ne de yeni bir genişletmeyi onaylar. Fiili seçim yine de durdurulmuş bir arka uç ve sahip gerektirir. `--check` ayrıca olağan altyapı incelemesini de gerçekleştirir ve başka bir işlem çözülmeden kaldığı sürece reddedebilir.

`backend upgrade --check` için adayın CLI'ını kullanın. Boşaltma (drain) veya devretme öncesinde sahibin beyan ettiği yaşam döngüsü sözleşmelerini denetler; uyumsuz bir sahip planlı bir sahip geçişi gerektirir. Arka uç bildirdiğinde `backend status --json` çıktısı `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesinden sonra kurtarma {#recover-after-an-execution-owner-crash}

Temiz olmayan bir sahip çıkışı uygulama süreçlerini canlı bırakabilir. Yeni bir sahip bunların yerel süreç tanıtıcılarını (handle) devralamaz ve olağan başlangıç aynı önyüklemeye ait temiz olmayan bir makbuzu reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özgü bir boşaltma ile geri alma hazırlayın.

launchd kullanan macOS üzerinde veya systemd sistem servisleri kullanan Linux üzerinde `omnitron backend owner-reconcile prepare <worker-pids>` özel bir kurtarma planını mühürler. Node dışı süreçler de dâhil olmak üzere, çökme öncesinde kaydedilmiş tüm uygulama, worker ve alt süreç PID'lerini virgülle ayrılmış bir liste olarak verin. Plan; süreç ömürlerini, ana makine önyüklemesini, yapılandırılmış servisleri, denetleyici günlüğünü ve temiz olmayan sahip makbuzunu birbirine bağlar. Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd alanını (domain), yerel önyükleme oturumunu, gözlemlenen alt süreçleri ve bunların korunan süreç gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtları yazar; SQLite veritabanını açmaz, servisleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya eski mühürsüz planlar yeni bir hazırlık gerektirir.

Ayrıca onaylanmış boşaltma işleminden sonra `omnitron backend owner-reconcile acknowledge <absolute-plan>`, eski sahip kimliklerinin sonlanmış olmasını, yapılandırılmış her iki servisin de durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilmiş tüm süreç ömürlerinin sona ermiş olmasını ve yürütme soketlerinin çekirdekte bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler, değişmiş yapılandırma, günlük, önyükleme oturumu veya plan kurtarmayı reddeder. Yalnızca bayatladığı kanıtlanmış bir sahip soketi kaldırılabilir. Özgün temiz olmayan makbuz arşivlenir; temiz bir kapanış iddia etmek için asla değiştirilmez.

macOS üzerinde bu kanıt, verilen kimlikleri, gözlemlenen alt süreçleri ve korunan süreç gruplarını kapsar. Sıradan launchd kullanıcıları cgroup eşdeğeri bir yalıtıma sahip değildir: bu grupta hiç kaydedilmemiş, önceden ayrılmış ve üst süreci değişmiş (reparented) bir süreç güvenilir biçimde keşfedilemez. Bağımsız olarak kaydedilmiş alt süreçleri dâhil edin ve boşaltma işlemini denetleyin; boş sonuç dönen bir süreç adı aramasını kanıt olarak kabul etmeyin. Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümü başarılı olmalıdır.

macOS önyükleme sınırı (boot fence), süreç ömrü incelemesiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Geçmişteki `kern.boottime` metni aynı çekirdek çalışmaya devam ederken kayabilir; değişen bir zaman damgası hiçbir zaman yeniden başlatmayı kanıtlamaz. Kirli bir eski makbuz, metni farklı olsa bile açık bir uzlaştırma gerektirir. Yeni bir plan, özgün makbuzun tamamını ve özetini (hash) korurken geçerli UUID'yi bağlar. Önyükleme zamanı metnine dayanan eski planlar yeniden hazırlanmalıdır. Gerçekten temiz olan eski makbuzlar normal başlangıç için uygun kalmaya devam eder. Eski veya hatalı biçimlendirilmiş günlük yazıcı kimlikleri, PID'leri canlı olduğu sürece doğrulanmamış kalır; tanılama çıktıları belirsizliği açıklar ve kurtarma yalnızca yerel düzeyde sürecin öldüğü kesinleştikten sonra ilerler.

Uyumlu bir yedek sahip, uygulamaları başlatmadan önce onayı çekirdek kilidi altında bir kez tüketir. Linux `flock`, macOS ise yerel `lockf` kullanır. Yardımcı süreç çıktıktan sonra Node kilitli dosya tanımlayıcısını tutar; süreç ölümü, bir kilit dosyasını silmeden veya bayatlamış bir PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, son onay yayımı başarısız olduğunda yeniden oynatmayı da engeller. Bu özel kayıtlar kazara oluşan yarış durumlarına ve kesintiye uğramış kurtarmalara karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı doğrulama belgesi (attestation) niteliği taşımaz.

Başarısız bir başlangıç, yeni bir plan ve yeni yerel kanıtlar gerektirir. Bu kurtarma sözleşmesine sahip olmayan daha eski bir çalışma zamanı, yalnızca bir yedek sahip gerçekten temiz bir kapanışı tamamladıktan sonra geri yüklenebilir. Başka bir sahip çökmesinden sonra koşulsuz bir eski ikili dosyaya geri alma vadetmeyin. Yetim süreçlerin otomatik devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime`, yerleşik artifakt doğrulamasından sorumludur. `omnitron runtime update` ise yerel denetim mekanizmasının, Console'un ve kayıtlı yığınların gözden geçirilmiş bir geçişini yönetir.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Adayı çalıştırmadan mühürlü dosyaları, bağlantıları, çalıştırılabilirlik bitlerini ve konak uyumluluğunu doğrular |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurar ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydeder |
| `omnitron runtime update apply <digest>` | Bu kesin SHA-256 planını yeniden kontrol eder ve bir kez uygular |
| `omnitron runtime update status [digest]` | Kalıcı alındıyı çevrimdışı olarak okur. Bir özet (digest) sağlanması kurulu adayı da kontrol eder. |
| `omnitron runtime update reconcile <digest>` | Bir işlemi durdurmadan, başlatmadan veya yeniden oynatmadan tamamen gözlemlenmiş hizmet veren adayı kabul eder |
| `omnitron runtime update recover <digest>` | Kapanma öncesinde kesintiye uğramış kabulü serbest bırakır veya bir süreç geçişi sonrasında önceki kurulumu geri yükleyip inceler |
| `omnitron runtime update reserve <directory>` | Derleme öncesinde yerel temizleme kilidi altında geçici bir derleme çalışma alanını kaydeder |
| `omnitron runtime update discard <directory>` | Artık ihtiyaç kalmadığında kayıtlı geçici bir derleme çalışma alanını serbest bırakır ve kaldırır |

`omnitron --json runtime update` sırasında stderr üzerinde satır sonu ile ayrılmış ilerleme
olayları üretmek için `OMNITRON_UPDATE_PROGRESS=1` değerini ayarlayın. Temiz bir Omnitron
çalışma kopyasında değişmemiş bir geliştirme kapsamı için `pnpm exec xec update local-auto --status`
mevcut alındıyı inceler ve `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
bir sonraki nitelikli commit'i `local-sync` aracılığıyla önizler veya uygular.

Yerel bir güncelleme sırasında ilerlemeyi görmek için `omnitron runtime update status` komutunu çalıştırın.
Ajanlar, arka plan servisi (daemon) kapalıyken veya aday kullanılamıyorken bile alındıyı okumak için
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
gerçekleştirir ve listelenen uygulamaları yeniden başlatabilir. Kesintiye uğramış bir yanıtın ardından
`pnpm exec xec update local-sync --status` komutunu inceleyin; belirsiz bir işlemi
tekrarlamayın. Aday zaten gözden geçirilmiş durumu sunuyorsa
`pnpm exec xec update local-sync --review <digest> --reconcile` kullanın.
Geri yükleme işlemi `pnpm exec xec update local-sync --review <digest> --rollback` ile yapılır.
Önbellek dizini mevcut kullanıcıya özel olmalıdır. Xec, aynı commit ve yerleşik Node üreticisi
için doğrulanmış bir çalışma zamanını yeniden kullanır; değişmiş bir çalışma kopyası
yeni bir hazırlık gerektirir. Geliştirme çalışma kopyasında, aynı zamanda tam olarak o commit,
platform, mimari ve Node sürümü için tamamlanmış yerel sürüm (release) derlemesini keşfeder.
Baytlar, başka bir derleme, arşiv kopyalama veya CI isteği olmadan kullanımdan önce yerel olarak doğrulanır.
Seçilen geçersiz bir artifakt, sessizce farklı bir derlemeye geri dönmek yerine doğrulamada başarısız olur.
Hazırlık işlemi çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13 sürümünden itibaren:** konak hazırlığı, doğrulanmış hedefinin
sürece yerel (process-local) dosya sistemi kanıtını saklar. Yeniden kullanım, aynı içerikleri tekrar
okumadan her bir girdinin kimliğini, izinlerini, sahipliğini ve değişiklik zamanını kontrol eder.
Değiştirilmiş bir dosya, bağlantı veya bildirim (manifest) bu kanıtı geçersiz kılar; eski baytları
geri yüklemek kanıtı yeniden canlandıramaz. Yeni bir süreç veya ayrı bir kopya bağımsız olarak doğrular.
Serileştirilmiş bir yol ve SHA-256, doğrulamayı atlamak için hiçbir zaman yetki vermez.

Paketleme, en fazla dört bağımsız paketi birlikte kopyalar. Kurulum, en fazla 16 normal dosyayı
birlikte diske yazar (flush), ardından alt öğelerinden sonra dizinleri yazar. Her aşama bir hata
döndürmeden önce kabul edilmiş G/Ç işlemlerinin tamamlanmasını bekler ve kurulum yalnızca doğrulama
ile kalıcılık başarılı olduktan sonra yayımlanır. Bu sınırlar, yedekleme, canlı durum veya geri alma
kabulünü değiştirmeden seri işi azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlü çalışma zamanı kurulur kurulmaz
kurulum alındısını döndürür. `local-sync` gözden geçirme için hazırlanan planı döndürür.
Ayrı bir süreç geçici derleme dizinini geri kazanır. Temizlemeyi incelerken aynı `OMNITRON_DEV_CACHE` değerini koruyun.

Kayıtlı her çalışma alanını, son kaldırma denemesini ve varsa hataları görmek için
`pnpm exec xec update local-cleanup --status` komutunu ya da `$OMNITRON_HOME/runtime/releases/`
altındaki referanssız kurulu çalışma zamanlarını inceleyip kullanımdan kaldırmak (en yeni 5 sürümü,
yakın zamanda dokunulan ağaçları ve etkin/geri alma/Docker referanslarını koruyarak) için
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` komutunu çalıştırın.
Bir kesintiden sonra devam etmek için `pnpm exec xec update local-cleanup` komutunu çalıştırın.
Temiz yerel commit'ler `.runtime-build.lock` altında doğrulanmış dondurulmuş bir `node_modules` ağacını
yeniden kullanır ve derleme alanı kontrolleri macOS disk görüntüsü destekli birimleri otomatik olarak algılar
(`OMNITRON_DEV_CACHE_RESERVE_MIB` ile 1–8 GiB aralığına sınırlandırılmış 1/64 kapasite tabanını yükseltebilirsiniz).
Destekleyici Xec güncelleme alt komutları arasında `xec update revalidate`,
`xec update reattest`, `xec update deploy` ve `xec update host-auto` da yer alır. İşçi (worker),
kaldırma işleminden önce dizinin kimliğini ve derleme kilidini kontrol eder. Kurulu çalışma zamanı
ve güncelleme alındısı temizleme boyunca erişilebilir kalır.

Hazırlık, çalışmakta olan işler açısından salt okunurdur. Planı, güncellemeyi uygulamanın
iptal edebileceği yerel sahiplikli yedekleme denemelerini tam olarak adlandırır. Geri yüklemeler,
bilinmeyen sonuçlar ve doğrulanmış yerel sahipliği olmayan işlemler kabulü hâlâ engeller;
bunlar hiçbir zaman başarılı bir iptal olarak değerlendirilmez.

Hazırlanan uygulamanın sağlık durumu, nihai doğrulamaya kadar kabul tabanı olarak kalır.
`apply` sırasında daha kötü bir sağlık durumu, kabul veya süreç değişikliklerinden önce reddedilir;
gözden geçirilmiş plan daha zayıf bir temel çizgiyle değiştirilmez. Tek başına iyileşme, özeti (digest) korur.
Uygulama nesli, yapılandırma, roller ve altyapı dahil diğer değişiklikler hâlâ mevcut kontrolleri gerektirir.
Soğuk başlangıç (cold-start) altyapı önizlemeleri, korunan proje çalışma kopyası ağ geçidi (gateway)
nesillerini doğrular ve retleri tipli `issue` kodlarıyla (`inspection-unavailable`, `ownership-unverified`,
`unhealthy`, `peer-unverified`, `peer-unhealthy`) etiketler; böylece sağlıksız veya doğrulanmamış bir
eş (peer) servis, ağ geçidinin kendisinden ayrı olarak raporlanır.
Bu durum, bir işçi (worker) rotasyonunu daha önceki bir planla uyumlu hale getirmez. Bkz.
[uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü (snapshot), tam bütünlük özetini korur. Yeniden başlatma amacını
karşılaştırırken yalnızca proje `loadedAt` zaman damgaları hariç tutulur; bu nedenle özdeş tanımların
yeniden yüklenmesi bir planı geçersiz kılmaz. Yapılandırma, başlatma sırası, ortam, sürüm seçimleri
ve sahip/envanter kimlikleri bağlı kalır.

Nihai kabul; rolleri, uygulamaları, sağlığı, kaynak izlemelerini, korunan başlatma tanımlarını,
Console'u ve yerleşik kapsayıcıları tek bir 15 dakikalık süre sınırı altında gözlemler.
Açıkça bekleyen bir başlangıç veya hazırlık gözlemi bu süre bütçesi içinde sonuca ulaşabilir.
Değişen amaç veya yabancı sahiplik derhal reddedilir. Kayıp bir okuma veya süresi dolmuş bir gözlem,
muhtemelen sağlıklı olan bir adayı otomatik olarak kullanımdan kaldırmadan `recovery-required` durumunu kaydeder.
Alındıyı inceleyin ve tam hizmet durumunu uzlaştırın (reconcile) ya da kurtarma isteyin; her iki işlem de belirsiz bir başlatmayı tekrarlamaz.

`af43c7e3` ile derlenmiş bir CLI, süresi dolan bütçeyi `details.timeoutMs` alanında raporlar.
Bir alt sistem bekleyen bir gözlem sağladığında, `details.lastObservation` bunun aşamasını,
nedenini ve raporlanan herhangi bir PID'yi belirtir. Güncellemeyi çevrimdışı incelediğinizde aynı neden
`receipt.error` içinde görünür. Bir `console` gözlemi bekleyen bir Console yayınını tanımlayabilir.
Bir `applications` gözlemi ise yeni bir süreç nesli bekleyen uygulamayı adlandırabilir.

Gözden geçirilmiş özeti uygulamak önce `draining` durumunu kaydeder. `d52ccdde` içeren derlemelerde,
`consolePublication` içeren bir plan mevcut Console ve uygulamalar hizmet verirken yeni nginx kapsayıcısını
tahsis eder. Yerleşik kimliği, portu, yapılandırması ve bağlanan derlemesi planla eşleşmelidir.
Alındı, tahsisin ne zaman başlayıp bittiğini `consoleAllocation.target` içinde kaydeder. Eski Console
adresini serbest bıraktığında, denetleyici aynı kapsayıcıyı başlatır ve HTTP üzerinden derleme damgasını okur.
Kayıp bir Docker yanıtı, kaydedilen kimliğe göre uzlaştırılır.

`d52ccdde` çalıştıran bir macOS örneğinde, orijinal nginx kapsayıcısı hâlâ Console adına ve portuna
sahipken launchd servisi durdurmayı tamamlayabilir. Bu durumda güncelleme
`The canonical Console belongs to another allocation` hatasını raporlar ve uygulama başlatmayı bekletir.
Aynı hata bu derlemede kurtarmayı da engelleyebilir. Operatör destekli kurtarmayı zamanlamadan önce
`plan.consolePublication.containerId` içindeki orijinal kimliği, tahsis alındısını ve HTTP üzerinden
sunulan derlemeyi inceleyin. Hizmet veren kimlik belirlenene kadar mevcut kapsayıcıyı ve yapılandırmasını koruyun.

`d1068168` ile derlenmiş koordinatör, denetimli kapanma sonrasında genel adı hangi kapsayıcının
tuttuğunu doğrular. Seçilen denetleyiciyi başlatmadan önce gözden geçirilmiş selefi tam Docker kimliğiyle
serbest bırakır. Docker yanıtı kaybederse, kurtarma aynı kullanımdan kaldırma alındısını kullanarak
bu kimliği gözlemler. Genel adda farklı bir kapsayıcının bulunması işlemi engeller. Hazır bir tahsisi
yeniden kontrol etmek, ilk hazır hale geldiği zamanı korur.

Kabul sırasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen tamamlanmamış
denemeleri iptal edebilir. Halihazırda tamamlanmış bir deneme, yeniden oynatılmadan gözlemlenir.
Denetleyici daha sonra herhangi bir süreci durdurmadan önce taze bir kurtarma sertifikası ve
değişmemiş yeniden başlatma amacı gerektirir. Yeni bir yedekleme denemesi veya değişmiş etkin revizyon,
yeni bir gözden geçirme gerektirir. Hizmet veren denetleyici bu kabul sözleşmesi için
`runtimeRestartAdmissionProtocol: 1` değerini duyurur.

Duraklatma arka uç (backend) değişiminden etkilenmez: yeni denetleyici, zamanlamaları geri yüklemeden
ve yedekleme etkilerini kabul etmeden önce aynı yerleşik güncelleme alındısını okur. Kayıtlı zamanlamalar,
CLI yanıtı kaybolmuş olsa bile `accepted`, `rolled-back` veya `aborted` kalıcı hale getirildikten sonra
devam eder. Bekletilirken, tek bir kapsamlı gözlemci bir saniye sonra alındıyı yeniden kontrol eder.
Bilinmeyen yedekleme taleplerini hiçbir zaman temizlemez veya operatörün zamanlamalarını yeniden yazmaz.
`omnitron backup schedules` duraklatmayı raporlar; JSON `admission` alanı güncelleme özetini/aşamasını
veya kanıt eksik ya da geçersizse bir `unconfirmed` nedenini içerir.

Kabul, kapanma öncesinde başarısız olursa güncelleme kendi duraklatmasını serbest bırakır ve `aborted` kaydeder;
uygulamalar bir geri alma yeniden başlatması olmadan devam eder. Kayıp bir serbest bırakma onayı alındıda
`draining` durumunu bırakır. Bu aşamayı kurtarmak, uygulamaları durdurmadan veya geri yüklemeden
yalnızca aynı planın kabulünü serbest bırakır. `omnitron backend status` tüm etkinliği ve kurtarma
engelleyicilerini raporlamaya devam eder.

Her yığın zaten tam olarak kaydedilmiş altyapı koruma incelemesine sahip olmadığı sürece, geri alma
arka ucu da gözden geçirilmiş yığın önyüklemesini (boot) desteklemelidir. Yeni bir aday kurmak
bu yeteneği önceki çalışma zamanına eklemez. Daha eski bir kurulum için önce
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` ile yalnızca arka uç geçişini kontrol edin.
Bu geçiş gözden geçirilip etkinleştirildikten sonra `local-sync` adımını tekrar hazırlayın.
Yalnızca arka uç adımı sahibi ve uygulamaları korur; sonraki yerel plan bunların yeniden başlatılmasını
kapsar ve sahip geri alması için yükseltilmiş arka ucu saklar. Kapsamı ve kurtarma sözleşmesi için
bkz. [arka uç devri](./backend-handoff.md).

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` modülünden
`verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`,
`runtimeArtifactDigest` veya `runtimeDigestRecord` öğelerini içe aktarır.
`inspectRuntimeArtifact`, doğrulanmış bir dosya sistemi anlık görüntüsü (`RuntimeArtifact`) için
bir `assertUnchanged()` kontrolü döndürür. Değişmiş bir anlık görüntü kanıtı geçersiz kılar;
bu, çalıştırmak veya etkinleştirmek için kalıcı bir yetki değildir.

## Bir dağıtımı izleme {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef yığını seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı doğrular. Pencereyi kapatmadan önce her neslin (generation) başlatılmasını ve sağlık durumunu kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>`, seçilen yayıncı ile sabitlenmiş proje ve framework commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını inceleyin. |
| İnceleme | `omnitron pipeline show <id>`, ortam değerleri de dahil olmak üzere kayıtlı bir tanımı okur. Çıktıyı gizli tutun. Bir çalıştırma için `omnitron pipeline status <runId>` komutunu kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>`, kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Migrasyon provası yapma | `omnitron stack prepare-rehearsal <project> <stack> <release>`, fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>`, incelenmiş uygulama kayıt defterini (app registry) bu özel kopya üzerinde çalıştırır. |
| Yazma işlemlerinden sonra geri dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>`, geri dönüş sürümüne, yoklama (probe) commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdi ile `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabul kontrolü | `omnitron stack check-release <project> <stack> <release>`, hedefin bu sürümü kabul edip etmediğini bildirir. Herhangi bir şeyi durdurmadan önce engelleyicilerini inceleyin. |

### Kayıp bir yanıtı kurtarma {#recover-a-lost-reply}

İlk olarak özgün çalıştırmayı `omnitron pipeline reconcile <runId>` ile inceleyin. Uzlaştırma (reconciliation), alındı bilgilerini (receipt) okur. Tek başına eksik bir yanıt, alıcının halihazırda işlem yapıp yapmadığını size söyleyemez.

- Seçili bir sürüm için, `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri doğrulayın**. Özgün `--release`, `--manifest` özeti (digest) ve `--node-id` değerlerini sağlayın. Bu işlem, başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam durdurma için, `omnitron stack confirm-stop <project> <stack>` ile **özgün işlemi doğrulayın**. `--operation`, `--source-node` ve `--source-host` değerlerini incelenen durdurma işlemiyle eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>`, bir ön koşul başarısız olduktan sonra atlanan uygulamaları önizler. `--review` parametresini vermeden önce önerilen listeyi doğrulayın.

### Kesintiye uğramış bir kurulumu inceleme {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için, yetkili bir denetleyici ile `omnitron fleet rollout inspect-stage-fence <node>` komutunu kullanın. Karşılık gelen Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı olan `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana makine ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation`, yanıt vermeyen bir yükleyiciyi ve kirasını (lease) inceler. Kayıtlı örnek üzerinde yalnızca incelenmiş kirayı sonlandırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Alındı bilgisini çalıştırma ile birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'ı arka planda başlatır. Geçerli çalışma dizinindeki veya herhangi bir üst dizindeki `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek                      | Etki                                                                     |
| ---------------------------- | ------------------------------------------------------------------------ |
| `-c, --config <path>`        | `omnitron.config.ts` dosyasının açık yolu                                |
| `-p, --project <name>`       | Başlangıç proje adı (varsayılan: geçerli çalışma dizininden otomatik algılanır) |
| `-f, --foreground`           | Daemon'ı terminale veya denetleyiciye (supervisor) bağlı olarak çalıştırır |
| `--no-infra`                 | Docker altyapısı sağlamayı atlar                                         |
| `--no-watch`                 | Daemon genelinde dosya izlemeyi devre dışı bırakır                       |
| `--master`                   | İlk çalıştırma: bir kümede master olarak yapılandırır                    |
| `--slave [host:port]`        | İlk çalıştırma: slave olarak yapılandırır; isteğe bağlı master adresi    |
| `--webapp` / `--no-webapp`   | Otomatik konsol arayüzü (console UI) başlatmayı açıp kapatır             |

Ön planda başlatma, kontrolü CLI çıkış işleyicisine değil daemon yaşam döngüsüne devreder. Süreç başlatıldıktan sonra RPC sunmaya devam eder; kapatma işlemini Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` komutu bu durumu bildirir ve ikinci bir denetleyici (controller) başlatmadan sonlanır.

### `omnitron down` {#omnitron-down}

Daemon'ı durdurur — bu bağımsız kuruluma ait yönetilen her projeyi, yığını ve altyapı kapsayıcısını (container) zarif bir şekilde durdurur. Genel `--json` seçeneğini destekler ve kapatma başarısız olursa veya daemon'a ulaşılamazsa sıfır olmayan bir çıkış koduyla sonlanır.

### `omnitron release preflight` {#omnitron-release-preflight}

Derleme aracı kullanılabilirliğini, yapılandırılmış derleyici (builder) kapasitesini, etkin ve kuyruktaki işleri ve paylaşımlı depo yayınlama desteğini inceler. CI veya pipeline kapıları için `--json` seçeneğini destekler.

### `omnitron release builds [project]` {#omnitron-release-builds}

Denetleyici derleme işlerini listeler; isteğe bağlı olarak kayıtlı tek bir `[project]` ile sınırlandırılabilir. Ajan veya CI istemcileri için `--json` seçeneğini destekler.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Kapıları, ilerleme durumu ve son hatası dahil olmak üzere tek bir derleme işini kimliğine göre okur. İş tamamlanana kadar aşama geçişlerini gözlemlemek için `--follow` parametresini geçin; `--json` seçeneğini destekler.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Diğer projelerin tuttuğu yuvaları (slot) etkilemeden, kuyruktaki veya yürütülen tek bir derleme işini kimliğine göre iptal eder. `--json` seçeneğini destekler.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanarak yerel veya uzak bir yığın için dağıtım kabul kararını okur. `--json` seçeneğini destekler ve ret durumunda sıfır olmayan bir çıkış koduyla sonlanır.

| Seçenek | Etki |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: aynı sahip (owner) ve korunan kapsayıcılar üzerinde bir uygulama yeniden başlatmasını inceler |
| `--add-application <name>` | `--infrastructure preserve` ile birlikte, `stoppedStackReconciliation` özelliğini destekleyen bir alıcıya bağımsız (başlatma bağımlılığı veya migrasyonu olmayan) tek bir uygulama eklemeyi inceler |
| `--return-expansion <digest>` | `--infrastructure preserve` ve `--deployment-review` ile birlikte, tek uygulamalı bir genişletmeden geri dönüşü inceler |
| `--prepared <digest>` | Hazırlanmış kesin bir değiştirme kaynağını yeniden kontrol eder |
| `--recovery-release <id>` | Migrasyon uygulanmış şema üzerinde yazma işlemleri için nitelendirilmiş bir geri dönüş sürümünü inceler |
| `--recovery-run <uuid>` | Kurtarma sürümü için yerel nitelendirme çalıştırma kimliği |
| `--recovery-probe <commit>` | Nitelendirilmiş uygulama kurtarma yoklamasının (probe) tam Git commit'i |
| `--first-write` | Eklemeli (additive) bir migrasyon için denetlenen uygulamaları ve ilk yazma kabulünü inceler |
| `--verify-run <uuid>` | İlk yazma incelemesi sırasında yerel olarak kapatılmış fiziksel bir kopyayı yeniden okur |

### `omnitron ping` {#omnitron-ping}

Daemon'ın kendi soketi üzerinden yanıt verip vermediğini yoklar. Çıkış kodu `0` ulaşılabilir olduğu anlamına gelir; sıfır olmayan bir kod daemon'ın kapalı veya ulaşılamaz olduğunu gösterir. `--json` seçeneğini destekler.

### `omnitron kill` {#omnitron-kill}

`omnitron down` yanıt vermediğinde yerel daemon sürecini zorla sonlandırır. Zarif uygulama boşaltma (draining) işlemi gerçekleştirmez; sonrasında çalışan süreçleri ve sahip (owner) alındı bilgilerini inceleyin.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platformun süreçlerini işletim sistemine kaydeder. Yerleşik (resident) modda, bağımsız koruyucu (guardian) arka ucu (backend) denetlerken sahip (owner) uygulamaları çalışır durumda tutar. Birleşik (coupled) modda, daemon uygulama süreçlerinin de sahibi olur; bu nedenle başarısız olması uygulamaları kesintiye uğratabilir. İşletim sistemi denetimi ve uygulama denetimi ayrı sorumluluklara sahiptir.

| Komut | Etki |
| ----- | ---- |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik mod, durdurulmuş bir arka uç (backend) ve sahip (owner) gerektirir |
| `omnitron service install --prepare` | Süreçleri durdurmadan bağımsız sahip/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Kurulu bir sahip sürümünü seçilen koruyucu/arka uçtan ayrı olarak hazırlar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Özel Linux servis hesabı, kontrol edilmiş denetim kaydını yayınlar ve bir önceki kaydı saklar. |
| `omnitron service system-pair <action>` | Ana makine yöneticisi özel systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma, birebir eşleşen incelemeyi gerektirir. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Özel Linux servis kimliği altında korunan her iki çalışma zamanı (runtime) önizlemesini okur. |
| `omnitron service system-transition <operation>` | İncelenmiş bir systemd çifti geçişini (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`) denetler; `--recovery-review`, uyumsuz ve reddedilmiş bir doğrudan operatörü değiştirirken önceki bir `prepared.json` dosyasının SHA-256 özetini de kabul eder. |
| `omnitron service uninstall` | Denetlenen daemon'ı durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetim yapıp yapmadığını ve ne bildirdiğini gösterir |

Hazırlık işlemi varsayılan olarak her iki rolü de seçilen mühürlü çalışma zamanına (sealed runtime) ayarlar. `--owner-runtime`, halihazırda kurulu ve doğrulanmış başka bir sahibi tam SHA-256 özetiyle seçer. Yerel çalıştırılabilir dosyası ve beyan edilen yetenekleri, seçilen arka ucu karşılamalıdır. İncelenmiş kapatma işleminden sonra aynı sahip özeti (hash), seçilen arka uç özeti ve servis kapsamı ile kurulum yapın. Farklı kurulu rolleri incelemek için durdurulmuş durumdayken `service install --prepare` komutunu tekrarlayın. Kaydedilen plan hala aynı örneğe, yürütme dizinine, kapsama ve yerel servislere ait olmalıdır; geçerli kabukta bulunmayan gizli bilgiler (secrets) dahil olmak üzere doğrulanmış özel ortamı birebir korunur. Geçersiz kayıtlı kayıtlar hazırlığı reddeder. Kurulum, çalışma zamanı işlem kilidi altında katı rol eşleştirmesini korur ve durdurulmuş süreçler ile durağan (quiescent) yerel servisler gerektirir; tek başına eksik bir PID yeterli değildir. Servisleri durdurmaz, bir geri dönüş (fallback) seçmez veya eski bir sahibin yeteneklerini otomatik olarak yükseltmez. Yalnızca arka ucu ilgilendiren güncellemeler `backend upgrade` kullanır ve mevcut sahibi korur.

| Platform | Kapsam (`--scope user\|system`) | Yazılan dosya |
| -------- | ------------------------------- | ------------- |
| macOS | `user` (master için varsayılan) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |
| Linux | `system` (slave için varsayılan) | `/etc/systemd/system/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |

**Yeniden başlatmalar yalnızca çökme durumunda gerçekleşir**, bu nedenle `up` ve `down` aynı anlamlarını korur. Zarif bir `omnitron down` komutu 0 koduyla çıkar ve kapalı kalır; bir çökme veya `SIGKILL` olağandışı bir şekilde sonlanır ve servis yeniden başlatılır (launchd üzerinde `KeepAlive={SuccessfulExit:false}`, systemd üzerinde `Restart=on-failure`). Servisi kurmak `down` komutunu elinizden almaz.

Birleşik modda denetleyici, `omnitron up` komutunun dallandırdığı (fork) aynı `daemon-entry.js` dosyasını çalıştırır — iki başlatıcıya sahip tek bir daemon kod yolu — ve bu giriş noktası tek örnekli bir PID koruması (pid guard) tutar; böylece ikisi hiçbir zaman aynı anda bağlanamaz.

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9 sürümünden itibaren, bir kaynak uygulamanın başlatılması veya yeniden başlatılması, başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Uygulama kaynak dosyaları değişmemiş olsa bile onarılmış bir paket kurulumu yeniden çözümlenir. CLI ve RPC yalnızca çevrimiçi olduğu doğrulanan uygulamalar için başarı bildirir; yeniden denemeden önce başarısız olmuş veya devam etmekte olan bir başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanı pnpm kancasını ve dağıtım kilit dosyasını hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir; `--reuse-only <digest>` yeniden derlemeden doğrulanmış bir derlemeyi yeniden kullanır |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, gözden geçirilmiş altyapı üzerinde durdurulmuş bir yerel çalışma ağacını başlatır ve gözlemlemeye devam eder. Tek seferlik bir çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>] [--explain]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir yığın için, SDK çıktılarını ve geçerli sahip nesillerini kaydedilmiş yenileme makbuzlarıyla karşılaştırır. `--explain`, sahiple iletişim kurmadan (`admission: "not-checked"`) yerel registry meta verilerinin, checkout revizyonu/ağacının, kilit dosyası/girdilerinin, çözümlenmiş SDK sürümlerinin ve `previous.identity` değerinin (`device-changed-without-uuid`; yeni macOS makbuzları APFS birim UUID'si + inode bağlar) çevrimdışı tanılamasını çalıştırır. Global `--json` seçeneğini destekler. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Diğer yığınlara dokunmadan, değişmemiş ve kabul edilmiş bir registry SDK'sı üzerinde tek bir yeni `preserve` başlatmasını (veya yalnızca bildirilen `staticCheckoutFiles` dosyalarıyla sınırlı bir değişikliği) onaylar. Depo nesne biçimiyle eşleşen tam küçük harfli SHA-1 (40 hex) veya SHA-256 (64 hex) tüketici commit kimliklerini kabul eder. |
| `omnitron sdk prepare [checkout] --check` | Bir sonraki geliştirme seçiminin kurtarma anlık görüntüsü gerektirip gerektirmediğini belirler. Tüketiciler hizmet verirken bu anlık görüntüyü saklamak için `--check` seçeneğini çıkarın. |
| `omnitron sdk reconcile --stack <name> --check` | Kaydedilmiş bir SDK başlatmasını sahibe karşı inceler. Alındığı bildirilmiş bir başlatmayı onaylamak için `--check` seçeneğini çıkarın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuş durumdayken geçerli dosyaları gözden geçirir. `--review <digest>` gözden geçirilen durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Açık geri alma yapıtlarıyla gözden geçirilmiş bir dondurulmuş registry SDK geçişini geri yükler veya hazırlar (tam SHA-1/SHA-256 tüketici nesne kimliklerini doğrular; önceden SDK makbuzu olmayan ilk geçişte, `plan.before.rollbackPatch` altında geri alma için kesin olarak commit edilmiş tek bir `@omnitron-dev/prism` yamasını saklayabilir; farklı bir pnpm sürümünü sabitleyen eş yerel bir projeyi incelerken `OMNITRON_SDK_INSPECTION_PNPM` değişkenini mutlak bir pnpm ikili dosyası yoluna ayarlayın) |
| `omnitron sdk vendored` | Commit edilmiş SDK arşivlerini geri yükler; kilit dosyası bütünlüğünü, kurulu dosyaları ve geçişli paketleri doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan saklanan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` seçeneğini kabul eder. Geliştirici seçimi makineye yereldir. İzleyici, `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka planda bir izleyici oluşturmaz. Bu komutu çalışır durumda tutun veya çıktıktan sonra yeniden başlatın.

`recover` komutu, dosya sahipliği doğrulanmış saklı bir geçiş ve durdurulmuş kaynak uygulamalar gerektirir. `--stack` seçeneğiyle belirtilen yerel yığını da denetler. Kesintiye uğramış bir derleme veya kurulum öncesinde sahipliği kaydedilmemiş çıktıları ya da ilgisiz düzenlemeleri üzerine yazmayı reddeder. Kurtarma işlemi baytları ve bağlamaları geri yükler; uygulamaları yeniden başlatmaz veya hazır olduklarını onaylamaz. Çalışmaya devam etmeden önce `sdk status` çıktısını ve gözden geçirilmiş yığın durumunu inceleyin.

Omnitron 0.4.9 sürümünden itibaren `sdk status`, geçerli Turbo derleme girdilerini, yerel Node üreticisini ve çıktı özetlerini de doğrular. Yalnızca kaydedilmiş derleme kontrol noktasıyla eşleştiklerinde derlemeyi güncel olarak bildirir. Değişen kaynaklar veya bağımlılıklar, tamamlanmamış bir derleme ya da daha eski bir kontrol noktası, yeniden derleme için `sdk dev` gerektirir; inceleme hiçbir zaman kurulum yapmaz, derlemez veya uygulamaları yeniden başlatmaz.

Onaylanmış bir registry SDK kurulumu çalıştıran bir yığın için `sdk status --stack`, kabul edilmiş bir `local-sync` çalışma zamanı güncellemeleri zinciri tarafından üretilen yeni uygulama nesillerini de doğrular (bağlantılı bir `registeredPath` fiziksel `root` konumuna çözümlendiğinde ve hizmet veren nesiller, sahip kimliği, saklanan durdurma kimliği ile envanter hazırlama, kabul etme, geri yükleme ve onaylama adımları boyunca eşleştiğinde `runtime update prepare` tarafından eklenen salt okunur `registrySdk` temel çizgisini kullanarak). `registrySdk` yalnızca `sdk status --stack` için temel kanıttır — kurulum makbuzlarını asla değiştirmez veya SDK seçimi, kurtarma, uzlaştırma ya da geçiş yetkisi vermez ve iptal edilmiş bir plan, geri alma, düz durdurma/başlatma, `preservationRenewal` veya değişmiş bir checkout tarafından oluşturulamaz. SDK saklama işlemi sırasında ilerleme satırları, tamamlanan normal dosyaları, sembolik bağlantıları ve mantıksal MiB değerini en fazla 2 saniyede bir (ve `verify` aşamasında bir kez) bildirir.

SDK izleme, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9 sürümünden itibaren, izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini takip eder; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreteçler ve paylaşılan yapılandırma dahil olmak üzere derleme girdilerini Turbo'da bildirin. Desteklenmeyen veya sınırlandırılmamış izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler sonrasında işlenir. Üretilen çıktılar ve kurulu bağımlılıklar bir yeniden derleme döngüsünü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve registry dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

Bir *proje*, birçok adlandırılmış yığına sahip tek bir depodur. Depoyu bir kez kaydedin; alt dizin yapılandırmaları o sahibe yığınlar ekler. Bileşim ve güvenli birleştirme için bkz. [projeler ve yığınlar](./projects.md).

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu bir kez kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Her kaynak yığını içe aktarır; isteğe bağlı `--registration` daha eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | İçe aktarılan bir kaynağı uygulamaları yeniden başlatmadan bağımsız bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıklar ve kapsam uyarıları; global `--json` seçeneğini destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Yığın yönetimi {#stack-management}

*Yığın (stack)*, bir proje içindeki adlandırılmış bir ortamdır (tipik
değerler: `dev`, `staging`, `prod`). Yığınlar, dağıtımları ve
altyapıyı projenin uygulamalarının bir alt kümesiyle sınırlar.

| Komut | Etkisi |
| ------- | ------ |
| `omnitron stack list [-p project]` (takma ad `stacks list`) | Tüm projelerdeki tüm yığınları listeler (`-p, --project` ile filtrelenir) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir yığın oluşturur (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir yığını kaldırır |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığın içindeki uygulama bazlı durum (ve isteğe bağlı uzak dağıtım onayı beklemesi) |
| `omnitron stack progress <project> [stack]` | İşlem kimliği ve varsa sürüm kimliği dahil olmak üzere yığın, düğüm ve uygulama bazında en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesinde salt okunur ön koşul denetimleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı (`--checkout-restart`, checkout ağ geçidi yeniden başlatma kurtarmasından önce gelen önceki bir yerel arka uçla köprü kurar). Uygulamaları bulduğu şekilde durdurulmuş veya çalışır durumda bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Korunan konteynerlere sahip çalışan bir yerel çalışma ağacı yığınında [yerel ağ geçidi Lua yeniden yüklemesinin](#reload-local-gateway) yönetici önizlemesi veya onayı (`--revalidate` bir Docker yeniden başlatmasının ardından denetim yapar). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Uygulamaları başlatmadan bir soğuk başlatma sonrasında yerel ağ geçidi değişikliğini inceleyin.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Yapılandırılmış depodan eksik bir sürümü alır, hedef kabulünü denetler ve arşivleri yerel veya uzak bir yığında hazırlar |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığını başlatır. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. `--infrastructure preserve` ile `--add-application` / `--return-expansion`, tek uygulamalı bir genişletmeyi uygular veya geri alır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel yığını kayıtlı kaynağından başlatır ve sürüm seçimini temizler. Yalnızca sürümle çalışan yığınlar bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme durdurmasında düğümlerde korunan sürümü devam ettirir. Kısmi ve onaylanmamış sonuçlar sıfır olmayan çıkış koduyla sonlanır. `--json` çıktısındaki her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ile her hedefi inceleyin. Varsayılan davranış, birimleri (volumes) koruyarak uygulamaları ve konteynerleri durdurur. Konteynerleri ve sahipliği koruyarak yalnızca uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti (digest) kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını (konteynerler, portlar) gösterir |

Yalnızca uygulamalara yönelik bir bakım durdurması, otomatik uygulama devam ettirmeyi
de devre dışı bırakır ve seçilen sürümü korur. Bir arka uç veya sahip yeniden başlatması
uygulamayı tekrar başlatmaz; açık bir `stack start` komutu kullanın. Her iki durdurma modu da
aynı izinleri, incelemeyi, yürütme bariyerini ve düğüm başına makbuzları paylaşır. Korumayı
onaylayamayan eski bir uzak düğüm, yıkıcı bir geri dönüş almak yerine hazırlığı engeller.
Bkz. [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatmasından sonra {#revalidate-local}

Aynı konteynerler yeniden sağlıklı durumda ancak gözlemlenen nesilleri
değişmişse, bir yönetici çalışan arka uç üzerindeki kanıtları inceleyebilir.
Bunun için altyapısının sahibi olan kayıtlı bir yerel yığın, korunan bir
tahsis ve mevcut bir koruma başlatma onayı gerekir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, yığını, konteyner kimliklerini ve değişiklikleri karşılaştırın.
Onaylayıp onaylamamaya karar vermeden önce `data.launch` alanını inceleyin.

| Ne değişti? | `data.launch` | Onayın etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kayıtlı başlatma onayı geçerliliğini korur. |
| Yalnızca yerel gözlem farklı | `renew` | Omnitron bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme sistemi yeni gözlemi alır. Kayıtlı başlatma değişmeden kalır. |

Başlatma işlemi kendi incelemesini gerektiriyorsa, bunu
`omnitron stack start sample dev --infrastructure preserve --dry-run` komutuyla inceleyin.

Onaylamak için tam `data.digest` değerini
`omnitron stack revalidate sample dev --review <digest>` komutuna geçin. Bu işlem
konteynerleri yeniden inceler. Değiştirilmiş bir konteyner veya değişmiş bir sahip,
yapılandırma ya da giriş (ingress) bağlaması onayı engeller. Her iki adım da uygulamaları
başlatmaz, konteyner sağlamaz, sürüm seçmez veya migrasyon çalıştırmaz.

### Yerel bir ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi konteynerine sahip, çalışan ve bağımsız olarak sahip
olunan bir yerel çalışma ağacı yığınında yönetici, uygulamaları durdurmadan
veya konteyneri değiştirmeden iki farklı 40 karakterlik Git commit'i arasında
değişen tek bir mevcut `lua/*.lua` dosyasını (mod `0644`) inceleyip yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme her iki commit'i de yerel Git nesnelerinden okur; HEAD, Git
indeksi ve canlı bağlanmış dosyaların `--to` ile eşleştiğini doğrular; dört salt okunur
ağ geçidi bağlamasını (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
doğrular ve 64 karakterlik bir SHA-256 `digest` ile birlikte `operation: "reload"` (veya
önceden onaylanmış bir yeniden yükleme yalnızca monitör mutabakatını bekliyorsa
`"adopt"`) döndürür. `--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme OpenResty yapılandırmasını test eder, `~/.omnitron/gateway-reloads/<container-id>/checkout.json`
altında özel bir niyet makbuzu kaydeder, bir `HUP` sinyali gönderir, aynı ana süreç
altında yedek worker'ları bekler ve yalnızca `launch` değeri `renew` olduğunda kayıtlı
başlatma onayını yeniler. Onay sırasında RPC onayı kaybolursa CLI, `outcome: "unknown"`
ile sıfır olmayan bir çıkış koduyla sonlanır ve otomatik olarak yeniden denemez; başka
bir işlem yapmadan önce yığını inceleyin ve önizlemeyi tekrar çalıştırın.

Devre dışı bırakılmış bir yerel yığın için, mevcut tamamlanmış `--keep-infrastructure` durdurmasıyla birlikte `--retained-stop <uuid>` kullanın (etkin bir altyapı monitörünün çalışmadığı soğuk bir ağ geçidi durdurması, `stack stop --keep-infrastructure --dry-run` çıktısında `coldGateway: true` ayarlar ve `retainedGatewaySha256` kaydını tutarak bağımsız envanter onayı ile açık bir `--review <digest>` gerektirir). `--revalidate` ve `--retained-stop` birbirini dışlar ve `--retained-stop` küçük harfli bir v4 UUID olmalıdır. Korunan her konteyner kimliğini, başlatma zamanını ve Lua özetini denetleyin. `--review <digest>` eklerken aynı commit'leri ve durdurma UUID'sini koruyun. Önizleme ve onay `savedStart: null` ve `launch: "separate-review-required"` bildirir. Uygulamalar durdurulmuş olarak kalır. Ağ geçidi makbuzu bir SDK, yedekleme veya veritabanı migrasyonu için yetki vermez.

### Korunan altyapı ile yeniden başlatma {#restart-with-preserved-infrastructure}

Korunan bir sürüm için yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenen durdurmadan sonra, döndürülen özeti tam olarak o başlatma için kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması, sürüm kabulünü ve yerel altyapı kanıtlarını yeniden denetler.
Sağlama, kurulum, migrasyonlar, statik yüklemeler ve ortam sağlamayı atlar;
bir uyuşmazlık başlatmayı reddeder. Çalışma zamanı veya kurulu yol değişikliği
önceki özeti geçersiz kılabilir ve yeni bir inceleme gerektirebilir.

`stack stop --keep-infrastructure` koruma politikasını kalıcı olarak seçer. Düz bir
başlatma veya otomatik başlatma bunu sessizce mutabakat (reconciliation) ile değiştiremez.
Açık `--infrastructure reconcile`, ayrı olarak incelenen bir sağlama, kurulum ve
migrasyon işlemidir. Sorumluluk sınırı için bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console içinde **Stacks → Diagnose** altında görünür. JSON çıktısı
`checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred`
kapsamını içerir. Çıkış kodu `0` ön koşul denetimlerinin (olası planlanan
oluşturma/indirmelerle birlikte) geçtiğini; `1` engelleyicilerin bulunduğunu; `2`
kanıtların eksik olduğunu veya isteğin başarısız olduğunu gösterir. Başarılı bir ön koşul
denetimi veritabanı migrasyonlarını veya uygulama başlatmayı onaylamaz. Hiçbir sağlama veya migrasyon gerçekleştirilmez.

Yerel Docker denetimleri; bildirilen konteyner sahipliğini, belirtim değişikliklerini,
sağlığı, imaj ve adlandırılmış birim kullanılabilirliğini, bağlama noktalarını (bind mounts)
ve ana makine port çakışmalarını içerir. Uzak hedef ana makine denetimleri açıkça eksik
kalır; `infra inspect` ve `node check` tamamlayıcı kanıtlar sağlar. Proje yapılandırması
daemon'ın yüklü yapılandırmasıdır; proje yapılandırma dosyalarını düzenledikten sonra onu yeniden yükleyin.

### Durdurulmuş bir yığını incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Neyi belirler |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Nitelikli derleme makinesinde taşınabilir dağıtım bildirimlerini yakalar. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana makine yapılandırmasını ve birim (unit) özetlerini okur. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu özel bir yapılandırmayı tasdikler ve Linux alıcısında kısa ömürlü pasif bir kurulumu yetkilendirir. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini kullanarak incelenen ana makine yapılandırmalarını kurar. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış parmak izlerini kullanarak verilen Monero mainnet alt adreslerini bir cüzdana karşı denetler. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Durdurulmuş bir yığının sürümünü ve alıcısını inceler. Döndürülen özeti `--review` parametresine geçmek bu yerleşimi kaydeder (`stack confirm-start --journal-run <ids...>` ile başlatmaları onaylayın). |

Bir yerleşim kararı hedefi belirler. Başlatmadan sonra çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch`, tek bir uygulama için kaynak izlemeyi kontrol eder. Kaydını incelemek için `omnitron watch status <app>` (mevcut olduğunda `Source build <state> · attempt <N> · accepted <N|none>` çıktısını verir), süreç çalışırken izlemeyi bekletmek için `omnitron watch suspend <app>` ve gelecekteki değişiklikler için bu kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` komutunu kullanın.

Bu komutlar bir `[app]` argümanı kabul eder. Uygulama belirtilmediğinde, yönetilen **tüm** uygulamalar üzerinde çalışırlar.

`start`, `stop` ve `restart` yalnızca metin çıktısı üretir ve bir eylemi başlatmadan önce `--json` ile `OMNITRON_OUTPUT=json` seçeneklerini reddeder. Ortaya çıkan uygulama durumunu yapılandırılmış biçimde gözlemlemek için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Adı belirtilen uygulamayı çalışan daemon üzerinden başlatır. Filo genelinde bir başlatma, durdurulmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçilen uygulamaları durdurur. Zorla durdurma istemek için `--force` geçirin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Adı belirtilen bir bootstrap uygulaması için denetlenen alt süreçleri sıralı olarak yeniden yükler; ilk alt süreç hatasında, kimlik değişikliğinde veya 30 saniyelik sağlık zaman aşımında durur. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam yeniden başlatma çağırır. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam bir uygulama adı kullanın. Mevcut bir uygulama, proje yeniden yüklendikten sonra dahil olmak üzere kayıtlı başlatma tanımını kullanır. İki yığın tarafından paylaşılan kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tanıtıcı eksik olduğunda start ve restart, eşleşen projesinden ve yığınından gelen bir bildirimi kabul eder. Adı belirtilen bir başlatma komutu daemon'a ulaşamazsa hatayla sonlanır. Daemon'ı `omnitron up` ile başlatmak, yapılandırılmış yığınlarını da başlatabilir. Yönetilen tüm uygulamalara hitap etmek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. Erişilemeyen daemon mesajı veya kopan bir bağlantı sonrasında körü körüne yeniden denemek yerine, gözlemlenen uygulama durumunu her zaman `omnitron list --json` ile doğrulayın. Açıkça daemon'ı kapatmak için `omnitron down` kullanın.

Adı belirtilen bir `stop` komutu geçerli süreç grubunu kontrol eder; etkin bir yığın içinde bir uygulama dışlamasını kalıcı hale **getirmez**. Sonraki bir yığın başlatma veya önyükleme kurtarma işlemi o uygulamayı yeniden başlatabilir. Başarılı bir durdurma makbuzunu, bir portun veya iş yükü kimliğinin yeni bir kurulum için kullanılabilir kalacağının garantisi olarak kullanmayın. `stack stop`, **tüm yığın** için kalıcı niyet kaydeder; kardeş uygulamalar etkin kalırken tek bir uygulamayı dışlamanın yerini tutmaz. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) alt düzey çiti sağlar, ancak genel uygulama bazlı yaşam döngüsü henüz bu garantiyi dışa açmaz.

## Bilgi {#information}

| Komut | Etki |
| ------- | ------ |
| `omnitron list` (takma ad `ls`) | Uygulama başına bir satır, ardından her topoloji süreci için bir satır |
| `omnitron status` | Daemon genelinde özet (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenmiş ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç şablonu yazar. Mevcut bir yapılandırmanın üzerine yazmak için onay veya açıkça `--force` gerekir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için çerçeve bildirimlerini ve yapılandırmayı önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` çıkış durumuyla sonlanır. Etkileşimsiz değiştirme için `--force` gerekir. Omnitron 0.4.15'ten itibaren `--automation`, `--database` ve `--service`, yeni bir [proje başlangıç şablonu](./projects.md#choose-a-project) için bağımsız yetenekleri seçer. Mevcut çalışma alanları için [kayıt rehberini](./projects.md#bring-an-existing-project) takip edin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır, uygulamanın süreç topolojisinin bir girdisidir ve sütunlarından ikisi tek bir sayının anlatamayacağı bilgileri ifade eder.

Bir havuz girdisi — `instances > 1` bildiren bir girdi — birden fazla süreç çalıştırır ve satır bunların PID'lerinden birini yazdırır; bu nedenle canlı çalışan sayısını da yazdırır: `transform (worker) ×2`. Bu sayı topolojinin bildirdiği değerden saptığında sarı renkte `×1/2` olarak gösterilir; `doctor` da aynı sapmayı bir bulgu olarak raporlar.

Bu satırın yeniden başlatmalarını sayan bir şey olmadığında `RST`, `0` değil `-` gösterir. Denetleyici her alt süreç için bir yeniden başlatma sayısı tutar ve bir havuz denetleyici alt süreci değildir; bu nedenle bir havuz satırı için doğru yanıt izlenmediğidir. `0`, "hiç yeniden başlatılmadı" ile "sayılmadı" durumlarının aynı görünmesine yol açardı.

`UPTIME`, uygulamanın değil, satırın PID'sini yazdırdığı sürecin çalışma süresidir. Bir haftadır ayakta olan bir uygulamanın altında bir saat önce yeniden başlatılan bir alt süreç bir saat olarak görünür.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Komut, Console **System** ile aynı sınırlı toplayıcıları kullanır. Adı belirtilen bir düğüm, kimliği doğrulanmış ağ örgüsü üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, tamlığı ve eksiksiz anlık görüntüyü içerir. Toplayıcı bazlı hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; erişilemeyen, bayatlamış veya kısmi bir okumayı ya da ana bilgisayar saatinin çok ileride olduğunu gösterir. JSON yine de başarılı olan her ölçümü içerir.

Bir yığın başlatma işlemi de sonucunu JSON olarak dışa sunar. `outcome: "confirmed"` için çalışan bir yığının olması, bildirilen her uygulamanın çevrimiçi olması ve eksik altyapı veya düğüm bulunmaması gerekir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Yerleşik mod, bağımsız sahip ve arka uç koruyucu servisleri kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip hatası sınırları için [arka uç değiştirme](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri canlı takip eder. Daemon'ın kendi günlüğünü okumak için `[app]` argümanını atlayın.

| Seçenek | Etki |
| ------ | ------ |
| `-f, --follow` | Yeni girdileri akış halinde izler |
| `-n, --lines <N>` | Son N girdiyi gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için minimum önem düzeyi. Tam eşleşme için `unknown` veya uygulama tarafından tanımlanan bir düzey kullanın. |
| `-g, --grep <pattern>` | Mesaj regex'ine göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışı olduğunda otomatik geri dönüş) |
| `--node <name-or-id>` | Kayıtlı tek bir uzak düğümden çoğaltılmış kayıtları okur; asla yerel dosyalara geri dönmez |

Üretim ortamı tanılaması için tam uygulama tanıtıcısını kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik ön ekini çözümler ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file` birbirini dışlar. Yerel makine için `--node` seçeneğini atlayın. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Süreç bazlı canlı durumu, CPU'yu, RSS belleğini ve yeniden başlatma sayılarını gösteren etkileşimli terminal panosudur. Çıkmak için `q` tuşuna basın; `--json` seçeneğini reddeder.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden elde edilen bileşik daemon ve uygulama sağlık raporu. Tam daemon özeti için `[app]` argümanını atlayın; `--json` destekler ve genel durum bozulmuş veya sağlıksız olduğunda sıfır olmayan bir çıkış koduyla sonlanır.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Güncel CPU, bellek, gecikme, RPC sayaçları ve metrik depolama doğrulamasının (`storage.status`) anlık görüntüsü. `--json` destekler.

| Seçenek | Etki |
| --- | --- |
| `--local-postgres-waits` | Yerel kontrol düzlemi PostgreSQL profilini kullanarak toplu beklemeleri, tablo sayaçlarını, tüm veritabanı `databaseBytes` değerini, ilişki boyutlarını (`metrics_samples`, `logs`, `sync_ingested`) ve `metrics_samples` indeks boyutlarını/taramalarını inceler |

### `omnitron telemetry reset` {#telemetry-reset}

Yöneticiler, CLI veya Console üzerinden metrikleri ve operasyonel günlükleri ayrı ayrı sıfırlayabilir.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Yöneticiler, seçilen geçmişin boyutunu `--dry-run` (varsayılan) ile önizleyebilir. `--scope`; `metrics`, `logs` veya `both` değerlerini kabul eder. `--review` ve `--receipt` küçük harfli bir v4 UUID gerektirir ve birbirleriyle veya `--dry-run` ile birleştirilemez; yinelenen `--scope`, `--review` veya `--receipt` bayrakları ile fazladan konumsal argümanlar reddedilir. Sıfırlama işlemi, senkronize edilmiş kopyalar dahil olmak üzere denetleyicinin PostgreSQL veritabanındaki (`public.metrics_samples` ve/veya `public.logs`) tüm uygulamalar için bu geçmişi kalıcı olarak siler. Denetim kayıtları, senkronizasyon makbuzları, günlük dosyaları, yedekler ve uzak veritabanları bozulmadan kalır. Sıfırlamadan sonra kuyruğa alınmış veya yeni girdiler görünebilir.

İki dakika içinde aynı oturum ve kapsamda `--review <uuid>` ile bir kez onaylayın. Başlatma öncesi doğrulama hataları `outcome: "not-started"` bildirir. Onay yanıtı kaybolursa CLI `1` çıkış durumuyla sonlanır ve `{ scope, outcome: "unknown", receiptCommand }` döndürür; sıfırlamayı tekrarlamak yerine aynı kapsamla `--receipt <uuid>` seçeneğini inceleyin.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, beyan edilen hazırlık durumunu ve HTTP/TCP erişilebilirliğini kontrol eder. Canlı bir süreç veya HTTP 200 yanıtı, başarısız olmuş bir uygulama kontrolünü geçersiz kılamaz. Uygulama adı verilmediğinde tüm yerel uygulamaları ve beyan edilen yığın altyapısını dahil eder.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` kullanın. Herhangi bir kontrol bozulmuş veya sağlıksız olduğunda hem insan okunabilir hem de JSON modları 1 çıkış durumuyla sonlanır; JSON çıktısı tekil kontrolleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Kayıt defterinde henüz izlenmeyen Omnitron tarafından yönetilen süreçleri ve konteynerleri ortaya çıkarmak için `OmnitronDiscovery.scanAll` aracılığıyla yerel Docker konteynerlerini ve kayıtlı SSH ana bilgisayarlarını tarar. Mevcut bir filoyu devralırken kullanışlıdır.

## Ölçekleme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında beyan edilmiş bir süreç havuzunu yeniden boyutlandırır. Süreç adı zorunludur; klasik uygulamalar ve tekil süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tam sayı olmalıdır. Sabit bir havuz, 1'den yapılandırılmış `maxInstances` değerine kadar (bir maksimum yapılandırılmamışsa beyan edilen boyut) kabul eder. Otomatik bir havuz, beyan edilen başlangıç boyutunu minimum olarak korur ve yapılandırılmış maksimumunu ya da belirtilmemişse başlangıç boyutunun dört katını kullanır.

Bu işlem, yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını yeniden yazmaz; yeniden başlatma beyan edilen boyutu geri yükler ve otomatik ölçekleme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını bildirir. Ajanlar için `omnitron --json scale <app> <count> --process <name>` komutu isteği, gözlemi ve `lifetime: "until-restart"` değerini döndürür. Gönderilen bir istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa, yeniden denemeden önce bu havuzu inceleyin.

Sahip (owner), `processPoolResize@1` yeteneğini duyurmalıdır. Daha eski bir sahip, uygulamayı değiştirmeden isteği reddeder. Yalnızca arka ucu güncellemek, çalışan bir sahibe bu yeteneği eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Kurulumun tamamı üzerinde tek bir tarama yapar; sorunları, onları tanımlayan
kanıtlarla ve çözen komutla birlikte raporlar.

Veritabanını daemon üzerinden değil doğrudan okur; çünkü şeması kaybolmuş
bir daemon bile RPC'lere sorunsuz yanıt vermeye devam eder.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar; dolayısıyla
bu tablo çıktının kullandığı listeyle aynıdır:

| Alan | Neye bakar |
| ---- | ---------- |
| `daemon` | Yanıt verip vermediği, ne kadar hızlı olduğu, yakın zamanda yeniden başlatılıp başlatılmadığı ve metrikleri toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ve alt süreçleri ile bildirdikleri portların yanıt verdikleri portlarla karşılaştırılması |
| `disk` | Örnek dosya sistemindeki boş alan ve Linux RAID veya NVMe sağlığı. [Bir depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerleri, yerel probe güncellikleri (`infra.health-probe`), depolama/MinIO kapasite marjları (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), yayımlanan portları ve yığından ayrılmış konteynerler |
| `db` | Erişilebilirlik, daemon'ın ihtiyaç duyduğu tablolar, bekleyen migrasyonlar ve `public.logs` ile `public.metrics_samples` üzerindeki tablo boyutu/şişmesi (en eski satır yaşı ve `omnitron telemetry reset --scope <metrics\|logs> --dry-run` önizleme yönlendirmesi dahil) |
| `build` | Derleme çıktısından daha yeni kaynak dosyalar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski bir daemon |
| `webapp` | Konsolun sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşmadığı |
| `logs` | Günün hatalarına tek bir mesajın hâkim olması; tek bir mesaj öne çıkmazken tekrarların baskın olması; satırların iki kez saklanması; bir işlemin sınırsız şekilde yeniden denenmesi |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek okumasının gelip gelmediği |
| `project` | Kayıtlı her projenin yapılandırması (daemon yerine doğrudan dosyadan okunur) |
| `auth` | Hangi RPC metotlarının kimlik bilgisi olmadan yanıt verdiği ve daemon'a bu ana bilgisayar dışından erişilip erişilemediği |
| `doctor` | Kendi başına başarısız olan bir kontrol; böylece hiçbir boşluk sessiz kalmaz |

| Seçenek | Etki |
| ------- | ---- |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |
| `--volumes-only` | Takılı birimleri isteğe bağlı olarak inceler (soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplanır, `capacityVaries` durumunu algılar) |
| `--compare-volumes <file>` | Mevcut takılı birim gözlemlerini kaydedilmiş bir `--volumes-only` JSON anlık görüntüsüyle karşılaştırır |

Herhangi bir bulgunun önem derecesi `error` olduğunda çıkış kodu `1` olur;
bu sayede bir CI kapısı olarak kullanılabilir.

**"Sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir kontrol,
çalıştırılıp hiçbir şey bulmayan kontrolden ayrı olarak raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı beş kontrolü, yanıt vermeyen bir daemon ise yedi
kontrolü beraberinde devre dışı bırakır. Bu bölüm olmasaydı, sessiz bir boşluk
ile temiz bir sonuç birebir aynı görünür ve operatörü zıt yönlere
yönlendirirdi.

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

`ok` "hiçbir şey bulunamadı"; `complete` ise "her şeye bakıldı" anlamına gelir.
Yalnızca `ok` değerini okuyan bir kapı, sağlıklı bir kurulumu incelenmemiş
bir kurulumdan ayırt edemez.

Bulgular kararlı bir `id` taşır — `db.unreachable`, `app.port-unreachable`,
`infra.detached`, `build.stale-sources`, `auth.anonymous-surface`,
`logs.retry-loop`, `project.config-unloadable` vb. Bir `skipped` girdisi,
kontrolün raporlayacağı kimliği veya bir kontrolün birden fazla bulgu bildirdiği
durumlarda `prefix.*` biçimini belirtir.

`project.config-unloadable` bulgusunu ihtiyaç duymadan önce bilmekte fayda
vardır: daemon, hiç uygulama olmadan başlamak yerine yükleyemediği bir
yapılandırmaya karşı başlatmayı reddeder; dolayısıyla bu bulgu, o projenin
dizininde başarısız olan bir `omnitron up` komutunun size söyleyeceği şeyle
aynıdır. Kontrol, daemon'a sormak yerine dosyaları okur; çünkü saatler önce
yüklediği bir yapılandırmayı tutan daemon, dosyanın o zamandan beri
düzenlenip düzenlenmediğini size söyleyemez.

### `omnitron storage roots` {#omnitron-storage-roots}

İsteğe bağlı denetleyici depolama toplu ayırmaları (`OMNITRON_STORAGE_VM_ROOT`,
`OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden
tohumlanabilir) için örneğe özgü yerel dosya sistemi kimliklerini
(`device` + `inode`) önizleyin veya kaydedin:

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Doğrudan yerel ana bilgisayarı hedeflemek için `--native` ekleyin. Sanal
köklerin yapılandırıldığı yönetilen bir ana daemon üzerinde bu kökler ayrıca
[denetleyici metrikleri rezerv korumasını](./observability.md#virtual-host-reserve-protection)
etkinleştirir. Bkz. [Depolama kökleri ve toplu ayırmalar](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derin tanılama — dışa aktarılan servisler, bellek
dağılımı, bekleyen istekler.

| Seçenek | Etki |
| ------- | ---- |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafiğini oluşturur |
| `--format <mermaid\|dot\|json>` | Grafik biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafiği tek bir belirteç ve onun kapanışıyla sınırlar |
| `--direction <ancestors\|descendants\|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulama üzerinde bir RPC metodu çağırır:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON gibi göründüklerinde JSON olarak, aksi takdirde dize olarak
ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulama için çözümlenmiş ortam değişkenlerini (proje, yığın ve uygulama
bazlı geçersiz kılmalar birleştirildikten sonra) gizli değerler varsayılan
olarak sansürlenmiş biçimde gösterir. `--json` destekler.

| Seçenek | Etki |
| --- | --- |
| `--reveal` | Gizli değerleri açık metin olarak gösterir (yalnızca `admin`; `OmnitronDaemon.revealEnv` çağrısı yapar ve denetim izine bir kayıt düşer) |

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç kontrollerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ----- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Bir uzak düğüm kaydeder (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı kaldırır |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias\|uuid> [--health]` | Takma ad veya tam kayıtlı düğüm UUID'sine göre çalışan rolleri, sahip gözlemlerini ve uygulama süreçlerini inceler (sınırlı hata kodlarıyla birlikte güncel daemon/uygulama sağlığını dahil etmek için `--health` geçin) |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde toplama yapar.

| Komut | Etki |
| ----- | ---- |
| `omnitron fleet status` | Filo genelindeki durum |
| `omnitron fleet health` | Filo genelindeki sağlık durumu |
| `omnitron fleet metrics` | Filo genelinde toplanmış metrikler |
| `omnitron fleet list` | Filo üyelerini kalp atışı güncelliği ve etkin yerleştirme kilidi revizyonlarıyla listeler |
| `omnitron fleet drain <member-id> [--apply]` | Tam uç nokta yerleştirme kilidini önizler (varsayılan) veya uygular; çalışan süreçler açık kalır |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Üye taze bir kalp atışına (`<= 30s`) ve eşleşen revizyona sahip olduğunda yerleştirme kilidini önizler veya kaldırır |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Çevrimdışı bir üye üzerindeki yerleştirme kilidini önizler veya kaldırır ve üyeyi çevrimdışı olarak işaretler (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Önceden yayımlanmış yerel bir statik varlık havuzunu sabitlenmiş istek ve makbuz baytlarına göre doğrular |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | İş yüklerini durdurmadan doğrudan bir Linux sistem geçişini gözlemler |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Bir Linux sistem geçişini yürütür veya inceler (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Kayıtlı bir Linux sistemi için [dağıtım ve geçiş](./cluster.md#linux-system-delivery) adımlarını izleyin.
Uygulama varlıkları için bkz. [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway).

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ----- | ---- |
| `omnitron cluster status` | Onaylanmış yetki, neden, kiralama güncelliği, dönem (epoch) ve alıcıyla sınırlandırılmış işlemler. `--json` destekler |
| `omnitron cluster step-down` | Yönetici olarak mevcut kiralamayı serbest bırakır |

Küme işlemleri, daemon yapılandırmasında `cluster.enabled: true` ayarını
gerektirir.

## Gizli veriler (durağan hâlde şifreli) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ----- | ---- |
| `omnitron secret set <key>` | Gizli terminal girdisi veya stdin kullanarak bir gizli veri saklar |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girdisi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli veriyi okur |
| `omnitron secret list` | Tüm anahtarları listeler (değerler gizlenir) |
| `omnitron secret delete <key>` | Bir gizli veriyi siler |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [Sınırlı JSON-RPC sağlık kontrolleri](./infrastructure.md#bounded-jsonrpc-probes) için tek bir kasa JSON gizli verisinden `{ "user", "password" }` atomik olarak `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` (`0700` içinde `0600`) dosyasını oluşturur veya döndürür |

`secret sync-probe-netrc`, seçili etkin yerel denetleyiciye bağlanır, tek bir
kasa okuması gerçekleştirir, `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) ve
yazdırılabilir ASCII kimlik bilgisi belirteçlerini doğrular (`user` içinde
`"`, `#`, `\` ve `:` karakterlerini reddeder), eşzamanlı yazıcıları `0700` izinli
`.{name}.pending` hazırlama dizini üzerinden sıraya koyar, dosyayı ve üst dizini
`fsync` ile diske yazar ve `health.netrc` dosyasını atomik olarak yerine yeniden
adlandırır. Sembolik bağlantıları, sabit bağlantıları, yönetilmeyen dosyaları,
hatalı dosya kiplerini/UID'leri veya > 4096 bayt boyutunu reddeder; yarıda kesilen
bir yazıcı, operatör çıkışı doğrulayıp hazırlama alanını temizleyene kadar yeni
eşitlemeleri engelleyen `.{name}.pending` dizinini geride bırakır. Dosyayı
doğrudan bağlamak yerine üst dizini konteyner içine salt okunur olarak bağlayın.

Daemon, SQLite durum deposunda şifreli bir zarf saklar; eski
`~/.omnitron/secrets.enc` dosyası yalnızca eski sürümden geçiş kaynağıdır.
Kasaya yapılan yazmaların sahibi çalışan bir daemon'dır. Reddedilen bir RPC
yazması hiçbir zaman dosyalarını değiştirmeye geri dönmez.

Değeri terminalde yankısız girmek için boş bırakın veya stdin üzerinden güvenli
bir kaynaktan besleyin. Girdi 64 KiB ile sınırlıdır; sondaki tek bir LF veya
CRLF kaldırılır. Boş girdi ve çakışan konumsal/`--stdin` kaynakları reddedilir.
Konumsal değerler uyumluluğunu korur, ancak kabuk geçmişi ve süreç argümanları
bunları açığa çıkarabileceği için bir uyarı üretir. `secret get` değeri kasıtlı
olarak yazdırır; yalnızca bu çıktı amaçlandığında kullanın.

Referansları proje yapılandırmasında tutun; örneğin
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referanslar,
değeri hangi uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak
dosyalara, önyüz paketlerine veya komut argümanlarına koymayın. Durağan hâlde
şifreleme, kasa parolasını, durum yedeklerini ve ana bilgisayar hesabını koruma
gereksinimini ortadan kaldırmaz.

Uzak dağıtım, çözümlenmiş yapılandırmayı ve migrasyon ortamını kimlik
bilgilerini komut argümanlarına gömmek yerine Xec'in SSH stdin kanalı üzerinden
gönderir. Mevcut dağıtım kiralaması bu işlemleri hâlâ sınırlandırır. Düğüm
yapılandırması, uygulamaların denetleyiciden bağımsız olarak yeniden
başlatılabilmesi için özel dosyalarda (0600) somutlaştırılır; o ana bilgisayarın
bir yöneticisi bunu okuyabilir. Migrasyon çıktısı ortak tanılama sansürleyicisini
kullanır, ancak uygulamaların yine de gizli değerleri doğrudan yazdırmaktan
kaçınması gerekir. Başarısız olan veya kesintiye uğrayan migrasyonlar otomatik
olarak yeniden denenmez: bunları yeniden çalıştırmaya karar vermeden önce
kayıt defterini inceleyin.

## Dağıtım {#deployment}

### Proje dağıtımı — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` kayıtlı bir tek adımlı dağıtım pipeline'ını
(`OMNITRON_DEPLOYMENT_TARGET` değişkenine göre denetlenir — bkz.
[Dağıtım makbuzunu doğrulama](./releases.md#deployment-target)) veya yerel,
gözden geçirilmiş değişmez (immutable) bir sürüm değiştirmesini yürütür:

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
komutuyla da dağıtabilir veya geri alabilirsiniz. Önceki bir sürüme dönmek,
önceki kimlikle aynı gözden geçirilmiş iş akışını kullanır. Yerel bir yığın için
bkz. [Yerel yığını sabitleme](./releases.md#pin-a-local-stack).

`omnitron deploy app` ve `omnitron rollback` komutları korunmuş ret yanıtlarıdır:
önceki uygulama başına işleyen yolları ne istenen bir sürümü kurabildiği ne de
önceki bir yapıtı (artifact) geri yükleyebildiği için uygulamalarda değişiklik
yapmadan sıfır olmayan bir çıkış koduyla sonlanırlar. Karşılık gelen RPC
mutasyonları da veritabanı veya süreç değişikliklerinden önce isteği reddeder.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapıtını göndermeden veya başlatmadan derler. Kaynak commit'leri,
manifest'ler ve geçitlerle (gates) bir sürüm derlemek için `omnitron release build`
komutunu kullanın.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Bu makinedeki her Tor konteyneri için Tor gizli servis onion adreslerini gösterir
veya kapsamı tek bir `[project]` ve `[stack]` ile daraltır. Genel `--json`
bayrağını destekler.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Altyapı {#infrastructure}

Her uygulamanın `omnitronConfig.infrastructure` yapılandırmasına göre
sağlanan altyapı konteynerlerini (Postgres / Redis / MinIO / özel) yönetin.

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapı servislerini sağlar ve başlatır |
| `omnitron infra down` | Geçerli bağımsız yapılandırmaya ait konteynerleri kaldırır ve birimlerini (volumes) korur. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (diğer adıyla `infra ps`) | Bu ana makineyi inceler veya kayıtlı bir yığını çözümleyerek yerel konteynerlerini ya da düğüm bazlı uzak gözlemlerini gösterir. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya tek seferlik SQL çalıştırır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçili veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` ile kayıtlı yığın sahibi (`OmnitronProject`) aracılığıyla geçişleri (migrations) gözden geçirir (`--dry-run`), yürütür (`--keep-infrastructure` ile uygulamaları durdurduktan sonra `--review` + `--request-id`) veya inceler (`--status`); program başına defterlerle (ledgers) hazırlanmış yerel sürüm geçişleri için `--release <id> --ledger <file>` ekleyin. Bağımsız bir ekosistemde `--stack` olmadan, çalışma alanı `pnpm run migrate` betiklerini bağımlılık sırasına göre çalıştırır. Bkz. [Veritabanı geçişleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Mevcut birimlerini kullanarak sahip olunan konteynerleri yeniden oluşturur. |

Doğrudan altyapı mutasyonları bağımsız (standalone) bir kurulum gerektirir. Adlandırılmış yığınlar tanımlayan projeler için konteyner sağlamak veya kaldırmak üzere proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü üzerinden kabul (admission) gerektirir. Doğrudan konteyner işlemleri kaldırmadan önce sahipliği doğrular ve gözlemlenen Docker kimliğini kullanır.

## Pipeline'lar (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafiğini çevrimdışı olarak doğrular |
| `omnitron pipeline list` | Tüm pipeline'ları listeler |
| `omnitron pipeline show <id>` | Tek bir tanımı ve geçerli revizyonunu inceler |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturur veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştirir |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Gözden geçirilmiş kararlı bir isteği yürütmeden kalıcı hale getirir |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Hazırlanmış bir isteği bir kez sahiplenir ve başlatır |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tamamlanmış işleri yeniden oynatmadan gözden geçirilmiş bir kontrol noktasından devam eder |
| `omnitron pipeline reconcile <runId>` | Yeni iş göndermeden uzak başlatma makbuzlarını inceler |
| `omnitron pipeline run <id> [--params-file <file>]` | Geçerli revizyonu okur ve yürütme için gönderir |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Adımları, denemeleri, durumu, saklanan çıktıyı ve isteğe bağlı kabuk makbuzu doğrulamasını inceler |
| `omnitron pipeline cancel <runId>` | İptal ister ve sahip olunan yürütmeyi bekler |

Tüm pipeline RPC yöntemleri `admin` yetkisi gerektirir. Parametreler kaynak ikamesi değil, veridir. Başarısız olan, iptal edilen ve kesintiye uğrayan çalıştırmalar sıfır olmayan bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışları için bkz. [Xec otomasyonu](./automation.md).

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Tek bir veritabanını veya argüman verilmediğinde yerel olarak sağlanan tüm stack veritabanlarını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Tek bir bucket'ın mevcut nesne içeriğini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Tek bir stack'in onion kimliğini yakalar |
| `omnitron backup full` | Bu ana makinedeki stack veritabanlarını, tanımlı MinIO bucket'larını, Tor anahtarlarını ve daemon durumunu dolaşır |
| `omnitron backup list` | Yedekleri ID, stack, hedef ve bucket bilgileriyle listeler |
| `omnitron backup restore <id>` | Kaydedilen kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Tek bir veritabanını, `all` veritabanlarını veya bir `full` geçişini zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, en son sonuçlarını ve sonraki çalıştırmayı gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Tek bir yerel veritabanını yinelenen bir `all` veya `full` geçişinden hariç tutmak için, zamanlamasının sahibi olan daemon üzerinde bir
[zamanlanmış veritabanı hariç tutma kuralı](./configuration.md#scheduled-database-exclusions)
yapılandırın. `omnitron backup schedules`, yalnızca manuel yedekleme için kullanılabilir olan veritabanlarını tanımlar. JSON çıktısı yüklenen
`scheduledDatabaseExclusions` değerini ve her geçişin `excludedDatabases` listesini içerir. Manuel bir
`omnitron backup create catalog/dev/cache` komutu yine de seçilen veritabanını yakalar.

Kaynak yedeklemeleri için açıkça proje ve stack belirtin. Uygulama yazıcıları durdurulmuşken korunan altyapı adreslenebilir kalır. Daemon,
container sahipliğini doğrular ve değişmez ID'sini kullanır. Arşiv dizini projeyi, stack'i ve bucket'ı kaydeder; bir geri yükleme başka bir stack
seçmek yerine kullanılamayan bir kaynağı reddeder. Kaynak üst verisi olmayan eski arşivler tam olarak bir uygun yerel hedef gerektirir. Eski nesne
arşivleri `storage` bucket'ına işaret eder.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme yönetici yetkisi gerektirir. CLI ve Console istemcileri
`OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`,
`{ project, stack, kind: 'storage-objects', bucket }` veya
`{ project, stack, kind: 'tor-keys' }` girdisini kabul eder.

Bir `full` geçişi, bildirilmemiş bucket envanterleri ve başarısızlıklar dahil olmak üzere her hedefi bağımsız olarak raporlar. Alıcı daemon üzerinde sağlanan
kaynakları kapsar; uzak daemon'larla otomatik olarak iletişim kurmaz. MinIO bucket envanteri, stack'in bildirilen `buckets` tanımından gelir. Açık artifact
yakalama işlemi, aynı sağlanan hizmetteki başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme pipeline'ı üzerinden aktarılır. Her işlem özel bir kimlik bilgisi dizinine sahiptir; kimlik bilgileri
ana makine komut argümanlarında görünmez. Bir anlık görüntü yalnızca aktarım ve arşiv doğrulaması tamamlandıktan sonra yayımlanır. Kopyalama sırasındaki
envanter değişiklikleri, desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde çakışan adlar açık bir başarısızlığa yol açar.

Bu nesne arşivleri S3 sürüm geçmişini, politikaları, nesne üst verilerini veya etiketleri değil, yalnızca mevcut baytları korur. Tam geçiş, hizmetler genelinde
atomik bir anlık görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları duraklatın. Geri yükleme, arşivlenmiş anahtarların üzerine yazar, diğer
anahtarlara dokunmaz ve mevcut bir bucket gerektirir. Geri yükleme kesintiye uğrarsa, yazıcıları sürdürmeden önce hedefi uzlaştırın.

Veritabanı dökümleri, yerel işlem, sıkıştırma, dosya yazımları ve yayımlama için özel bir hazırlık dosyası ve tek bir süre sınırı kullanır. Varsayılan
veritabanı aktarım bütçesi, döküm veya geri yükleme başına 30 dakikadır. Bunu her daemon üzerinde
[veritabanı yedekleme politikası](./configuration.md#database-backup-policy) bölümünde açıklandığı gibi yapılandırın. Hedef münhasıran oluşturulur; mevcut bir
dosyanın üzerine asla yazılmaz. Başarılı bir yayımlama onaylanmadan önce dosya içerikleri ve kapsayan dizin senkronize edilir. Yayımlama veya dizinleme
doğrulanamazsa, eksiksiz bir hedef dosya korunur ve hata, dosyayı ve belirsizliği belirtir. İşlemi tekrarlamadan önce bu yolu ve yedekleme dizinini inceleyin.

Geçmiş `.meta.json` kayıtları, yalnızca SQLite dizini aynı kimliği ve üst veriyi kalıcı olarak doğruladıktan sonra kaldırılır. Bir veritabanı hatası,
çakışan kayıt veya başarısız dosya silme işlemi, daha sonra yeniden denemek üzere kaynağı korur. Bu, dizini korur; bir arşivin uygulamanın verilerini geri
yükleyebileceğini doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfır olmayan bir CLI çıkış durumu döndürür. Geri yükleme ve zamanlama değişiklikleri açık bir
onay gerektirir. Okuma komutları, eksik tanılama verilerini boş bir dizinden ayırt eder ve hiçbir yedek veya zamanlama bulunmadığında bile kapsanmayan stack'leri
göstermeye devam eder. Önceden başarısız olmuş bir zamanlanmış geçiş, aksi halde başarılı olan bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında geçerli veritabanı aktarım bütçesini ve `databaseFreshness` bilgisini
(`source: 'postgres-index'`; envanteri çıkarılmış yerel PostgreSQL veritabanlarını `withinSchedule`, `overdue`, `missing`, `unscheduled`, `excluded`,
`unconfirmed` olarak bölümler ve ayrıca `omnitron backup list` içinde de yer alan `unreachableStacks` ile `inventoryIncomplete` alanlarını içerir)
raporlar; `--json` aynı tanılama verilerini döndürür. Süresi dolmuş bir bütçe başarısız bir işlemdir, asla başarılı bir kısmi yedekleme değildir. PostgreSQL
geri yüklemeleri kişisel `psql` başlangıç dosyalarını yoksayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de bir zaman aşımı hedefe halihazırda
uygulanmış deyimleri geri alır: geri yükleme tek bir işlem değildir. Tekrar geri yükleme yapmaya veya başka bir yolla kurtarmaya karar vermeden önce
yazıcıları durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin sonlanması, container içindeki komutunun durduğunu kanıtlamaz. Pipeline, sonlandırma iddiasında bulunmak yerine çözümlenmemiş
temizliği raporlar. Veritabanı bütçesi bu daemon üzerindeki her PostgreSQL dökümü veya geri yüklemesi için geçerlidir; S3 aktarımlarının ve Tor arşivlerinin
ayrı limitleri vardır. Veritabanı başına geçersiz kılmalar ve doğrulanmış container içi exec sonlandırması uygulanmamıştır.

### Tek bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13'ten itibaren kullanılabilir.** Bu komutlar mevcut
`OmnitronBackups` işlem sözleşmesini dışa açar. Denetleyiciyle aynı alındıları kullanırlar;
ayrı bir CLI iş kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` tamamlanmamış yedekleme ve geri yükleme denemelerini listeler. Tam bir UUID ile, sonlanmış geçmişi dahil olmak üzere o
denemeyi okur. İnceleme salt okunurdur. İptal etme ve uzlaştırma, bir yönetici yetkisi ve incelenen tam revizyonu gerektirir. Bayat bir revizyon, daha
yenisini alıp eylemi tekrarlamadan başarısız olur.

`reconcile` aynı yürütmeyi gözlemler; hiçbir zaman bir dökümü veya geri yüklemeyi tekrarlamaz. `cancel`, sahibinden o denemeyi durdurmasını ister ve sınırlı
onayını bekler. Başarılı bir uzlaştırma **failed** bir yedek döndürebilir: bu, bir arşiv oluşturulduğunu değil, durdurulmuş yürütmesinin doğrulandığını ifade
eder. Tamamlanmamış veya bilinmeyen bir sonuç, sıfır olmayan bir çıkış kodu ve JSON hatasında tam alındıyı içeren `BACKUP_OUTCOME_UNCONFIRMED` döndürür.
Gözden geçirilmemiş bir deneme, kaynak talebini korur. Her iki komut da tamamlanmamış bir arşivi terfi ettirmez veya oluşturulması onaylanmamışsa bir container
ID uydurmaz.

`982499fb` ile derlenmiş bir arka uçta, süresi dolmuş bir veritabanı aktarımı `BACKUP_DEADLINE_EXCEEDED` kodunu taşır. Harekete geçmeden önce `state` değerini
okuyun. `failed` bir alındı, yürütmenin sona erdiğini doğrular. `unknown` bir alındı, süre sınırının dolduğunu ve yürütmenin hâlâ uzlaştırma gerektirdiğini
gösterir. İşlem UUID'si, alındıyı aktarım aşaması ve arşiv bayt sayısıyla birlikte daemon tanılamasına bağlar. Daha önceki derlemelerde, bir alındı yalnızca
`BACKUP_FAILED` raporladığında eşleşen zamanlanmış geçişe veya daemon hatasına bakın.

### Bilinmeyen bir yedeği gözden geçirme {#backup-unknown-review}

**Omnitron 0.4.13'ten itibaren kullanılabilir.** Yürütücü uzlaştırması bir veritabanı yedeğinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı
olduğunu, başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeğe izin vermek için `omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut, kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve gözden geçirilen revizyonu orijinal alındıya kaydeder. Durumu `unknown` olarak kalır; tamamlanma
kanıtı veya onaylanmış bir arşiv yoktur. Mevcut arşivler ve çözümlenmemiş hazırlık dosyaları bozulmadan kalır. Eski işlem ID'si tekrar çalıştırılamaz.
**Yeni** bir yedekleme ID'si veritabanını talep edebilirken, yerel uzlaştırma eski yürütmenin durduğunu veya mevcut olmadığını doğrulayana kadar bu kaynak
üzerindeki geri yükleme ve diğer etkiler engellenmiş olarak kalır. Denetleyici, denemenin sahibi hâlâ kendisiyken veya bir çalışma zamanı devrine
hazırlanırken gözden geçirmeyi reddeder. `backup operations` gözden geçirilmiş bilinmeyen denemeleri göstermeye devam eder.

Sıfır çıkış durumu yalnızca gözden geçirmenin işlendiğini doğrular. Kesintiye uğramış bir yanıttan sonra, kararı daha yeni bir revizyonla tekrarlamak yerine
orijinal alındıyı inceleyin. İptal etme ve uzlaştırma kendi sonuç kontrollerini korur.

Bu RPC'den önceki bir denetleyici için `--offline` aynı işlem günlüğünü kullanır. Tüm yönetilen hizmetlerin normal yaşam döngüsü üzerinden durdurulmasını,
kaydedilen sahibinin temiz bir şekilde kapatılmasını, yerel süreç kanıtını ve yedekleme gözden geçirmesini destekleyen seçilmiş bir çalışma zamanını
gerektirir. Komut hizmetleri kendisi **durdurmaz**. Bu yoldan önce bakım penceresini ve geri almayı hazırlayın; normal çevrimiçi komut, yetkin bir
denetleyicide kapatma gerektirmez.

Bir gözden geçirme kaydedildikten sonra çalışma zamanı seçimi, arka uç değişimi ve kurtarma, geçmişini ve geri yükleme kısıtlamasını koruyamayan bir
denetleyiciyi reddeder. Uygulama sürümleri veya yürütme sahibi önceki sürümlerine dönse bile geri alma, uyumlu bir arka ucu korumalıdır. Bu bir kabul
kararıdır, eksik yürütme alındısının bir onarımı değildir.

Zamanlamalar daemon yeniden başlatmaları boyunca kalıcıdır; daemon kapalıyken çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama işlemleri arka
uç devrini engeller. Hazırlık, zamanlama kabulünü duraklatır ve iptal edilen bir devir, kalıcı zamanlamaları yeniden etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de yalıtır. Arşiv kaldırma işlemi eşzamansızdır, bu nedenle büyük dosya silme işlemi
RPC'yi veya heartbeat'leri durdurmaz. Tek bir arşivin geri yüklenmesi ve silinmesi sıraya konur; bağımsız arşivler bağımsız kalır. Bir silme işlemi, yalnızca
dosyaları ve dizin girdisi kaldırıldıktan sonra onaylanır. Başarısızlık durumunda, yeniden denemeden önce raporlanan ID'yi inceleyin: dizin tamamlanmamış
temizliği korurken dosyalar halihazırda silinmiş olabilir. Listeleme bu silme işlemini hiçbir zaman örtük olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir deployment'ı ölçeklendirir |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel / sanal makineleri kaydedin.
`remote daemons` kavramından farklıdır — düğümler, üzerinde bir daemon çalıştırabilen
veya çalıştırmayabilen SSH hedefleridir.

| Komut | Etki |
| ----- | ---- |
| `omnitron node list` (diğer adı `ls`) | Kayıtlı düğümler ve son gözlemlenen bağlantı durumu. `--json`, `data.nodes` içinde tam kimlikleri döndürür. |
| `omnitron node add ...` | Bir düğüm kaydedin (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü güncelleyin |
| `omnitron node remove <id>` (diğer adı `rm`) | Bir düğümü kaldırın |
| `omnitron node check [id]` | Bağlantı kontrolü (belirtilmezse tüm düğümler için) |
| `omnitron node ssh-keys` | `~/.ssh/` dizinindeki kullanılabilir SSH anahtarlarını listeleyin |
| `omnitron node reconcile <node>` | Geçmişteki doğrulanmamış metrikleri inceleyin; yalnızca yönetici |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir worker üzerinden [işaretli test olayını](./observability.md#alert-drill) kuyruğa alın ve doğrulayın. Yönetici yetkisi gerektirir. |

Filo otomasyonu için `omnitron --json node list` komutunu kullanın. Her düğüm tam kimliğini, uç noktalarını, çalışma zamanını, etiketlerini ve en son durumunu içerir. Boş (null) bir durum, denetleyicinin henüz bir gözlemi olmadığı anlamına gelir. Aynı komut daha eski denetleyicilerle de çalışır.

Ham node-check sonuçlarını yorumlayan tarayıcı ve CLI araçları, `@omnitron-dev/omnitron/node-check` modülünden `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` değerlerini ve `OmnitronCheck` / `OmnitronFinding` türlerini içe aktarabilir. Her gözlemi `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` olarak sınıflandırır; böylece SSH zaman aşımları veya bozuk çıktılar hiçbir zaman yanlışlıkla `not-installed` veya `not-running` olarak yorumlanmaz.

SSH anahtarı kimlik doğrulaması için düğüm kayıt defteri bir dosya referansı veya şifrelenmiş bir özel anahtar saklar. Bir düğüm okunurken veya düzenlenirken satır içi (inline) bir anahtar için **Kayıtlı anahtarı koru** seçeneği gösterilir. Bir düğümün ana bilgisayarını (host), bağlantı noktasını (port) veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlatma sırasında kasaya (vault) taşınır. Kasa kullanılamıyorsa, kurtarma amacıyla özgün kimlik bilgisi korunur ve denetleyici bekleyen geçişi bildirir.

`--restore` verilmediği sürece `node reconcile` salt okunurdur. Saklanan kaynak örneklerini özgün zaman damgası, değer ve normalleştirilmiş etiketler üzerinden PostgreSQL ile karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler Titan'ın kalıcı depolama işlemi (transaction) aracılığıyla geri yüklenir. Kaynak, kanıtı yalnızca bu işlemin onaylanmasından (commit) sonra kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder; bir sayfa en fazla 256 girdi ve 2 MiB içerir. JSON çıktısı sayımları, çözümlenmemiş kaynak satırlarını ve bir `continuation` nesnesini içerir. Bunun `after`, `through` ve `epoch` değerlerini `--after`, `--through` ve `--epoch` ile sürdürün. Başarısız bir onaydan sonra aynı imleci (cursor) yeniden deneyin. Tamamlanmış bir onarımı tekrarlamak yeni örnekler oluşturmaz.

Kaynak, mutabakat protokolünü desteklemelidir. Doğrulanmamış girdisi olmayan eski bir düğüm boş işlem (no-op) olarak yanıt verir. Eksikleri bulunan eski bir düğüm için uyumlu bir güncelleme veya gözden geçirilmiş bir bakım worker'ı hazırlayın; komut sessizce SSH kodu çalıştırmaz. Bkz. [geçmiş mutabakatı](./cluster.md#reconcile-historical-metric-receipts).

### `omnitron node add` bayrakları {#omnitron-node-add-flags}

| Bayrak | Zorunlu | Varsayılan |
| ------ | ------- | ---------- |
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

`--ssh-secret-stdin` ile etkileşimli bir terminal maskelenmiş bir istem gösterir: **Enter** parolayı veya anahtar parolasını gönderir, **Ctrl+C** ise düğümü değiştirmeden işlemi iptal eder. Bir pipe EOF'a kadar okunur; sondaki tek bir LF/CRLF kaldırılırken boşluklar korunur. Girdi 64 KiB ile sınırlıdır. Gizli bilgiler hiçbir zaman komut satırı argümanı olarak alınmaz.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` komutunda, `--ssh-auth` açıkça değiştirmediği sürece gizli bilgi düğümün kayıtlı kimlik doğrulama yöntemine ait olur. Böylece anahtar kimlik doğrulamalı mevcut bir düğüm, `--ssh-auth key` tekrar edilmesine gerek kalmadan bir anahtar parolası alır.

## Web uygulaması (konsol arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ----- | ---- |
| `omnitron webapp build` | React + Vite paketini derleyin |
| `omnitron webapp start [-f]` | Console'u başlatın ve otomatik başlatmayı etkinleştirin; `-f, --force` bu örneğe ait kapsayıcıyı açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'unu durdurun ve otomatik başlatmayı devre dışı bırakın |
| `omnitron webapp status` | Kapsayıcının durumunu ve yayınlanan adresini okuyun |
| `omnitron webapp open` | Console'u açın; gerekirse otomatik başlatmayı değiştirmeden geçici olarak başlatın |

Omnitron 0.4.13, CLI ve daemon için tek bir Console yaşam döngüsü sağlar. Başlatma işlemi, hizmet veren daemon'ın yerel yönetici soketini ve yapılandırılmış bağlantı noktaları ile yayınlama politikasını kullanır. Durum ve durdurma komutları Docker'ı bağımsız olarak inceler; dolayısıyla başarısız bir arka uç, Console'unun durdurulmasını engellemez. Etkin ve gözden geçirilmiş bir çalışma zamanı güncellemesi, alındısı son duruma (terminal state) ulaşana kadar Console değişikliklerini rezerve eder. Bu yerel yaşam döngüsü işlemleri yerel macOS/Linux kilitleme mekanizmasını kullanır.

Beş komutun tümü genel `--json` bayrağını destekler. Derleme çıktısı `distPath` ve `durationMs` alanlarını içerir; derleyicinin alt süreç çıktısı yakalanır. Başlatma işlemi gözlemlenen `running`, `healthy`, `port`, `url` ve `autoStart` değerlerini; durdurma işlemi ise `stopped` ve `autoStart` değerlerini raporlar. `autoStart` değerinin boş (null) olması, güncellenecek kayıtlı bir daemon yapılandırmasının bulunmadığı anlamına gelir. Open komutu sistem tarayıcı başlatıcısını bekler ve `browserOpened` değerini, ayrıca önce Console'u başlatıp başlatmadığını raporlar.

Yaşam döngüsü hataları `outcome: "not-started"` (örneğin, daemon mevcut değil), `"unknown"` (kapsayıcı işlemi başarısız oldu ve kısmi değişiklikler yapmış olabilir) ve `"applied"` (Console eylemi tamamlandı, ancak sistem tarayıcısını açmak gibi sonraki bir adım başarısız oldu) durumlarını birbirinden ayırır. Uygulanan (applied) bir sonuç geri alma (rollback) değildir. Yeniden denemeden önce `omnitron --json webapp status` çıktısını inceleyin.


## Bilgi tabanı (MCP) {#knowledge-base-mcp}

| Komut | Etki |
| ----- | ---- |
| `omnitron kb mcp` | Yapay zeka asistanları için MCP stdio sunucusunu başlatın |
| `omnitron kb index [--full] [--watch]` | Bilgi tabanını yeniden indeksleyin |
| `omnitron kb status` | KB indeks sağlığı ve istatistikleri |
| `omnitron kb query <question>` | KB'ye karşı bir sorgu test edin |

## Çıkış kodları {#exit-codes}

| Kod | Anlam |
| --- | ----- |
| `0`  | Başarı |
| `1`  | Genel hata (RPC hatası, yapılandırma hatası, başarısız kapı veya engelleyici) |
| `2`  | Daemon'a ulaşılamıyor, `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` sağlama toplamı uyuşmazlığı veya eksik `stack diagnose` / `release status` kanıtı |
| `3`  | Yetkilendirme başarısız |
| `130` | `Ctrl+C` (`SIGINT`) ile kesildi |

`--json` çıktısıyla birleştirildiğinde bu, herhangi bir CI veya ajan hattını (pipeline) yönetmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — herhangi bir betiklenebilir kontrol için jq'ya yönlendirin.
- **`omnitron logs my-app -f --grep error`** — sık karşılaşılan bir örüntüyü daraltarak izleyin.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için tırnak içine alınmış JSON dizesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda neyin çalıştığını kontrol etmek, yanlışlıkla çift başlatmayı önler.
- ajan iş akışlarında **`omnitron --json`** — biçimlendirilmiş çıktıyı asla ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release`, proje ve çalışma zamanı commit'lerinden yapıtları (artifact) derler ve doğrular. Derleme, doğrulama kanıtı (attestation), yapıt deposu aktarımı ve saklama komutları için [Sürümler ve doğrulama](./releases.md) sayfasına bakın.

Son kaydedilen dağıtımların yanında mevcut yığın durumlarını, düğüm erişilebilirliğini ve uygulama sayılarını görmek için `omnitron release status <project>` komutunu kullanın. `--json` aynı kanıtı taşır. `2` çıkış kodu, bildirilmemiş bir geçerli sürüm kimliği de dahil olmak üzere eksik bir yanıtı işaret eder; "hiçbir şey dağıtılmamış" şeklinde yorumlanmamalıdır. `release list` ve `show` komutları denetleyici yapıtlarını ve denetim geçmişini açıklar; bu yapıtların şu anda çalışmakta olduğu iddiasını taşımaz.

`omnitron release status <project> --inspect-installed`, her yığının saklanan arşivlerine, önyüklemesine (bootstrap) ve bildirilen çerçeve derlemesine yönelik açık ve salt okunur bir inceleme ekler. Uygulamaları yeniden başlatmaz veya başlatma kanıtlarını değiştirmez. Arşiv SHA-256 değeri ve bayt sayısı eşleşen her katalog sürümünü tanımlar; değişiklikler, belirsiz eşleşmeler ve erişilemeyen düğüm arka uçları görünür kalır. JSON, bu sonuçları doğrulanmış başlatma alındılarından ve denetim geçmişinden ayrı olarak `installed` alanında tutar. Eşleşen bir önyükleme kısmi bir kontroldür; kurulu veya yüklü tüm kodun kanıtı değildir. İşlem görüntüleyiciler (viewer) tarafından kullanılabilir ve düğüm, arşiv ve süre sınırlarıyla kısıtlıdır.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uzak bir stack üzerinde projenin hesap aracını çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını kasada saklar; `--show` ve `--census` hesabı inceler. `--remove` hesap kimliğini gerektirir. Rol modelini ve araç uygulamasını proje sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi bakım kilidini okur. `on --minutes 15` süresi sınırlı bir kilit ayarlar; `off` kilidi kaldırır. |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak daemon üzerinde adı verilen uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Mühürlenmiş Linux derlemelerini denetleyici hesabı altında sisteme kabul eder. Özdeş içe aktarımlar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özetleri (digest) listeler. `--json` destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir toplu işi (batch) kaydeder ve doğrulamayı (qualification) başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply` her düğüm doğrulamayı geçtikten sonra planı gönderir. `--wait` doğrulamayı veya etkinleştirmeyi takip eder. İdempotent gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | İncelenmiş yönetilen backend güncellemesini planlanan sırada başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilen planı ve her sunucunun sonucunu okur. Takip etmek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Belirsiz bir sonucu güncel düğüm kanıtlarıyla karşılaştırarak denetler (daha yeni bir mühürlenmiş commit ile uzlaştırırken `--superseded-by` kullanın). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Uzak bir düğümde veya yerelde (`--local`) sürümler arasında değişmez statik varlık havuzlarını korur. Bkz. [Değişmez statik varlık havuzları](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Eski altyapı bağlamalarının iki taraflı Ed25519 + X25519 onayı için yerel Unix soketi emanetçi iş akışı. Bkz. [Korunan altyapı bağlamaları](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Yerelde kurulu Agent Studio sağlayıcı CLI'larını ve adaptör hazırlık durumunu inceler. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Yerel bir abonelik adaptörünü bir proje çalışma alanına veya planlama odasına bağlar. Bkz. [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` saklanan sürümleri kontrol eder. Kirli bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini yazdırmadan bir kasa gizli değeri üretir. `--bytes` 16–1024 aralığını kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex kabul eder. |
| `omnitron secret copy <from> <to>` | Bir değeri yazdırmadan kasa anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana bilgisayar servislerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Kontrol düzlemi değişikliklerini en yeniden eskiye doğru listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfaya `--before-id <entry-id>` ile devam edin; iki imleç seçeneğini birlikte kullanmayın. `--limit` 1–500 aralığını kabul eder, varsayılan 50'dir. |

Hesap temizleme modları projenin kendi aracına aittir: `--leftovers` bir sayım
(census) gerçekleştirir, `--leftovers rehearse` geri alınan işlemlerde
(transaction) kaldırmayı önizler ve `--leftovers apply` kalıcı (committed)
kaldırma talep eder. Temizliği uygulamadan önce sayımı ve proje ilkesini
inceleyin.

Filo planı alındıları (receipt) her hedefin `backupOperations` bilgisini
sunar. CLI ve Console, planı uygulamadan önce bunların kimliklerini,
revizyonlarını ve kaynaklarını gösterir. Tamamlanan arşivler erişilebilir
kalır. Bitmiş bir denemenin iptal edilmesine gerek yoktur; değişen veya yeni
etkin denemeler yeni bir inceleme gerektirir. Otomatik geri alma, planlamadan
sonra başlatılan yedeklemeleri iptal etme yetkisi taşımaz.

## Filo kurtarma ve ana bilgisayar ingress'i {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` seçilen düğümden, paket
etkinleştirmesini alındısından kurtarmasını ister. İlgili işlem tarafından
üretilen alındıyı kullanın; kurtarma yeni bir sürüm dağıtımı veya rastgele
dosyaları dağıtma komutu değildir.

`omnitron infra ingress`, ana bilgisayara ait ingress'i uygulama stack'lerinden
bağımsız olarak yönetir. Manifest odaklı işlemler compare-and-swap denetimleri
için `expectedGeneration` kullanır; böylece eski bir plan daha yeni bir sahip
durumunun üzerine yazamaz:

- `omnitron --json infra ingress configure <host.json>` — tek seferlik değişmez ana bilgisayar proxy kurulumu
- `omnitron --json infra ingress status` — yapılandırılmış ve gözlemlenen nesilleri (generation), `ownerRevisions` ve `recoveryPending` değerlerini oku
- `omnitron --json infra ingress check <manifest.json>` — salt okunur kabul denetimi (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — değişmez hazırlama (staging) + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür)
- `omnitron --json infra ingress apply <manifest.json>` — atomik sembolik bağ (symlink) yayımlama + loopback onayı (`preparedOwnerRevision` ve başlangıç eski `takeover` desteğine sahiptir)
- `omnitron --json infra ingress remove <manifest.json>` — tek bir `(project, stack, app)` sahibini kaldır
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`, `expectedGeneration` ve `expectedOwnerRevision` kullanarak tek bir sahibi geri al
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — başka bir kiracı (tenant) katılmadan önce ilk sıra-1 (sequence-1) eski kaynak devrini (origin handoff) geri al
- `omnitron --json infra ingress recover` — kesintiye uğramış bir yayımlama veya devralma günlüğünü (journal) uzlaştır

Manifest şemaları ve devralma önkoşulları için [Ana bilgisayara ait genel ingress](./infrastructure.md#host-owned-public-ingress) bölümüne bakın.

Kontrollü bir bakım penceresi için sahibinin alan adlarını, TLS'ini ve
ayrılmış portlarını koruyun ve her rotanın konumları (locations) için
`[{ "path": "/", "deny": 503 }]` kullanın. Servislerini veya statik
bağlamalarını (mount) değiştirmeden önce doğrulayın ve uygulayın. HTTPS `503`,
`Retry-After: 60` ve `Cache-Control: no-store` döndürür; diğer sahipler kendi
rotalarını korur. `infra ingress restore` için önceki nesli ve bakım sahibi
revizyonunu saklayın. Trafiği yalnızca özel hazırlık (readiness) denetimleri
geçtikten sonra açın. Ingress'i geri yüklemek uygulama süreçlerini veya
verilerini değil, yönlendirmeyi değiştirir. Bakım durumu, açık bir yayımlama
veya geri yükleme yapılana kadar daemon yeniden başlatmaları boyunca kalıcı olur.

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

Parola girişi, hesap sayfalandırması ve atomik rol değişiklikleri için [Console erişimi](./access.md) bölümüne bakın. Bağımsız olarak doğrulanan ana bilgisayar pin'leri, oturum sahipliği ve `Ctrl+]` ile bağlantıyı kesme için [SSH çalışma alanı](./terminal.md) bölümüne bakın.

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | İncelenen kaydı çevrimdışı yetkilendirme (commissioning) ana bilgisayarında imzalayın. Herkese açık imzalı kaydı yazmak için `--key-file` ve `--output` sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan daemon'dan etkin RPC izinleri |
| `omnitron access users` | Devam imleci (continuation cursor) ile güvenli hesap dizini |
| `omnitron access create` | Gizli istemden veya stdin'den okunan bir parola ile hesap oluşturun |
| `omnitron access role` | Compare-and-swap rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal edin |
| `omnitron node ssh-key` | Bir ana bilgisayar parmak izini inceleyin veya açıkça güvenin |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk |
| `omnitron terminal list` | Bu çağırana ait oturumları listeleyin |
| `omnitron terminal close` | Sahip olunan bir terminali kapatın |

## Dosya çalışma alanı {#file-workspace}

`omnitron files`, denetlenen Console dosya servisini paylaşır. Komutlar `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` komutlarını içerir. Tümü `--json` destekler; denetlenen mutasyonlar gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` bir arşiv dosyasını veya geri yüklenen klasörü açıkça seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için [Dosya çalışma alanı](./files.md) bölümüne bakın.

Stack durdurma/durum JSON'ı, düğüm başına onay içeren kalıcı bir
`stopOperation` içerir. Kaybolan bir yanıt onaylanmamış sayılır ve CLI, gerekli
her düğüm durdurmayı onaylayana kadar başarısız çıkış koduyla sonlanır.
Yeniden denemeler, mevcut tahsis (allocation) bağlamaları ve yükseltme
önkoşulları için [onaylı stack durdurmaları](./projects.md#confirmed-stack-stops)
bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Daemon](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servis referansı](./services-reference.md) — her CLI komutunun
  hedeflediği RPC yüzeyi
- [Console](./console.md) — grafik arayüz (GUI) eşdeğeri
