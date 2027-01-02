---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Göreve göre komutları arayın, bir incelemenin neleri yetkilendirdiğini denetleyin ve ilgili operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "56c1cffdd8b6b771"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili dosyadır. Yönetim komutları `~/.omnitron/daemon.sock` üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve geçiş komutları CLI sürecinde çalışır; uygulama geçişleri çalışan bir arka plan servisi (daemon) olmadan da yürütülebilir.

Kurulumunuzdaki seçenekleri kontrol etmek için `omnitron <group> <command> --help` komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx) takip eder. Bazı komutlar, yayımlanmış pakettekinden daha yeni bir denetleyici gerektirir.

## Çalışan bir düğümü kontrol etme {#check-a-running-node}

Salt okunur kontrollerle başlayın. `edge` yerine listedeki bir adı yazın.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Öğrenmek istediğiniz nedir | Nereye bakmalısınız |
| --- | --- |
| İsteği hangi kod gönderdi? | CLI sürümü, uzak bir istek için bile komutu çalıştıran makineye aittir. |
| Tüm düğüm güncellendi mi? | Her backend, owner ve guardian satırındaki paket ile Git commit bilgisini karşılaştırın. Bir backend devri (handoff), diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC**, gözlemin yaşını ve sahip dönemini (owner epoch) kontrol edin. |
| Çalışan bir uygulamanın neden PID'si yok? | Bir grupta birden fazla süreç bulunabilir. Terminalinizi genişletin ve adları, durumları ve PID'leri için girintili süreç satırlarını okuyun. Tire işareti, o satır için PID sağlanmadığı anlamına gelir. |
| Uygulama istekleri karşılamaya hazır mı? | Sağlık ve sürüm doğrulaması için `omnitron stack status <project> <stack>` komutunu kullanın. Çevrimiçi bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Daha eski eşler (peers) sürümü veya alt süreçleri atlayabilir. `not reported` değerini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteği gönderin ve döndürülen roller ile uygulama nesillerini inceleyin.

## Tek bir yığını inceleme {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır. Ortaya çıkan komutu hedeflediğiniz denetleyiciye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin, bir anlık görüntü ile başlayın, ardından aynı süreçlere ait iki sağlıklı gözlem bekleyin. `reports` ve `dev` değerlerini kendi projeniz ve yığınınızla değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında bir yedek süreç çevrimiçi olabilir. CLI, her sürecin neslini, PID'sini ve yeniden başlatma sayısını; sürüm, başlatma ve altyapı kanıtlarıyla birlikte denetler. Kimlik değişikliği yeni bir gözlem çifti başlatır. Zaman aşımı yığını olduğu gibi bırakır.

Bir ön koşul eksikse, başlatmaya karar vermeden önce [planlanan değişiklikleri inceleyin](#stack-management). Uzaktan aktarım için işlemi [dağıtım kaydı](#trace-a-deployment) ile karşılaştırın. Ayrıca [aynı kapsamı Console'da kontrol edebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam Değişkeni                 | Etki                                                             |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Makine tarafından okunabilir JSON; döndürücüleri ve stillendirmeyi gizler |
| `--version`                               | CLI sürümünü yazdırır                                            |
| `--help`                                  | Komut başına yardım                                              |

`--json` destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }` sonucu döndürür; hatalar stderr üzerinde `{ "ok": false, "error": ... }` kullanır. Makine çıktısı açık bir eylem sözleşmesidir. Desteklenmeyen komutlar bayrağı **eylemlerini yüklemeden veya çalıştırmadan önce** `2` çıkış kodu, `JSON_OUTPUT_UNSUPPORTED` kodu ve `outcome: "not-started"` ile reddeder; işlemi gerçekleştirip ardından çıktısından şikayet etmezler. Bu durum `OMNITRON_OUTPUT=json`, iç içe geçmiş komutlar ve takma adlar için de geçerlidir.

Sonuç döndürmeden sonlanan bildirilmiş bir JSON komutu `JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi tamamlanmış olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar çıktılarını doğrular ve çıkmadan önce stdout ile stderr'i boşaltır; böylece büyük günlük dışa aktarımları başka bir sürece yönlendirildiğinde eksiksiz kalır. Hem JSON sonucunu hem de çıkış durumunu kontrol edin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ----- | -------- |
| **Daemon yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değişimi** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Yerel çalışma zamanı güncellemeleri** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **İS denetimi** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Denetleyici derlemeleri ve sürümleri** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Sürüm kabulü** | `stack check-release <project> <stack> <id>` |
| **Geliştirme SDK'sı** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proje** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topoloji** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Yığın** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Uygulama yaşam döngüsü ve izleme** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Bilgi ve sistem** | `list` (takma ad `ls`), `status`, `config`, `init`, `system`, `audit` |
| **Gözlemleme** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Ölçeklendirme** | `scale` |
| **Tanılama ve depolama** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Veritabanı şeması** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Uzak** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Filo** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux sistem teslimatı](./cluster.md#linux-system-delivery), [ağ geçidi hazırlama](./releases.md#prepare-gateway) |
| **Küme** | `cluster status`, `cluster step-down` |
| **Gizli bilgiler** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Dağıtım** | `deploy [project]`, `deploy build` |
| **Altyapı ve giriş** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **İş hatları** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Yedekleme** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Düğümler** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Erişim ve dosyalar** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH ve Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web uygulaması** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Bilgi tabanı** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topoloji çalışma alanı {#topology-workspace}

`omnitron topology refresh <project> [stack]`, uygulamaları başlatmadan önyükleme (bootstrap) bağımlılık bildirimlerini özel SQLite içinde açıkça yakalar. Yönetici yetkisi gerektirir, sınırlandırılmış ayrı okuyucu süreçler kullanır ve son başarılı meta veriyi korurken uygulama bazlı hataları döndürür. Grafik okumaları izleyiciler için erişilebilir kalır. Uygulama veya bağımlılık yeniden derlemelerinden sonra yenileyin; kaynak/yakalama zamanlarını ve kapsam uyarılarını `project topology` veya `topology show` ile inceleyin.

Bağımsız olarak sahip olunan yerel bir yığın için hazırlanmış bir adayın bildirimlerini okumak üzere `omnitron topology refresh <project> <stack> --release <id>` komutunu kullanın. Yönetici bunları önceki sürüm çalışırken yakalayabilir. Bkz. [yerel sürüm hazırlığı](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]`, yığının bildirilen `capacity` ilkesini yapılandırılmış, hazır ve planlanmış replikalarla karşılaştırır ve isteğe bağlı olarak uygun eklemeleri topoloji taslağına hazırlar.

`omnitron topology show <project> <stack>`, yapılandırılmış, istenen ve gözlemlenen yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>` revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular; `apply <project> <stack> <plan-id>` bu hedefi kabul eder. Kabul işlemi çalıştırılabilir yapılandırmayı değiştirmez veya bir geçiş çalıştırmaz. Bkz. [topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı geçişleri {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts` dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça arka plan servisi (daemon) veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir önek seçer ve `down --steps N` bir soneki geri alır. Bütünlük bilinmediğinde veya uyuşmadığında `verify` 2 çıkış koduyla çıkar. Doğrudan `up` ve `down` tek başına bir kurulum gerektirir. Kümelenmiş bir denetleyici şema değişikliği için incelenmiş backend şema iş akışını kullanın. Bkz. [geçiş yapılandırması ve kurtarma](./migrations.md).

## Arka uç değiştirme {#backend-replacement}

`backend status --json`, çalışan daemon'ın yerleşik (resident) yürütmeyi destekleyip desteklemediğini bildirir. `backend upgrade <sealed-dist> [--from-check <file>] --check`, bir adayı ve geri alma (rollback) yapıtını doğrular. `--check` olmadan yalnızca yerleşik moddaki bir backend'i değiştirir. `backend abort <checkpoint>`, kullanımdan kaldırma (retirement) öncesinde hazırlığı iptal eder; `backend recover <checkpoint>`, ilgisiz bir canlı backend'in yerini zorla almayı reddeder; başlangıç seçimi yayımı kesintiye uğradığında doğrulanmış bir ardılı uzlaştırabilir. Genel backend API'si kullanılamazken kesintiye uğramış bir etkinleştirmenin salt okunur incelemesi için `--check` (`omnitron --json backend recover <checkpoint> --check`) bayrağını geçin; `--check` hiçbir zaman kontrol vermez, makbuz yazmaz veya bir backend başlatmaz. İncelenmiş bir kurtarmayı (`--review <sha256>`) yürütmek için açık bir mod gerekir: `--certified-source` (denetim noktası yok; geri yüklenen hazırlanmış kaynağı hazır sertifikası yayımladıktan sonra `unconfirmed` bekletmesi altında sonlanan yönetilen bir macOS kullanıcı kurulumu için), `--current-state` (denetim noktası yok) veya `--certified-candidate` (hem konumsal `<checkpoint>` hem de `--check` veya `--review <sha256>` gerektirir). Bir incelemenin yanlışlıkla kurtarma yürütmesini önlemek amacıyla, `--certified-candidate` olmadan yalnızca konumsal `<checkpoint>` ile `--review` geçilmesi reddedilir.

`omnitron backend install <sealed-runtime>`, doğrulanmış bir sürümü etkinleştirme yapmadan kalıcı depolamaya kopyalar (yönetimsel alıcı kurulumları için `receiverRetentionProtocol: 1` ve kopyalama öncesi rezerv denetimleri kopyalamadan önce reddettiğinde `kind: 'runtime-copy-refused'` içeren `RuntimeCopyRefused` JSON çıktısı üretir). `omnitron backend installation [--recovery] --json`, başlangıç seçimini, tamamlanmamış etkinleştirmeyi ve (`--recovery` ile) kurtarma kayıtlarını bildirir. `omnitron backend select <sha256>`, kurulu bir sürümü yalnızca backend ve yürütme sahibi (execution owner) durdurulmuşken seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut hazırlık durumuna ulaşıldıktan sonra seçimi işler ve geri alma sürümünü korur. Kararlı başlatıcı `$OMNITRON_HOME/runtime/bin/omnitron` yoludur.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini (bootstrap) korurken seçili CLI'ı takip eder. Önceki bir güncelleme başlatıcıyı eski bir sürümde bıraktıysa, güncel CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu işlem seçili kurulu çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir backend seçmez veya hizmetleri ya da uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları, tam backend yapıtı kabulünü tekrarlamadan özel seçimi okur; backend başlatmaları ve geçişleri yine de mühürlü çalışma zamanının tamamını doğrular.

Bir yürütme sahibi yeniden başlatması planlamadan önce adayı kurun, ardından CLI'ını örnek üzerinde çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Sonuç, mevcut ve önerilen sürümleri ve geçiş (migration) kapsamını tanımlar; `--check-return <selected-sha256>` geçilmesi (`--schema-plan` ile uyumsuzdur), tek bir salt okunur incelemede (`returnCheck`) hem dağıtım hem de dönüş çalışma zamanlarını, çift yönlü geçişleri ve canlı soğuk başlatma altyapı önizlemelerini doğrular. JSON çıktısı ayrıca doğrudan soğuk A→C değişimi desteklendiğinde `directPairRestartProtocol: 1` değerini ve bir yürütme sahibi geçişinden önce yeni bir teslimat veya makbuz denetimi gerektiren kullanıcı hizmeti denetleyicisi tarafından yönetilen uygulamalar için `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) alanını bildirir. Bu denetimi uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim işlemi, backend ve yürütme sahibi durdurulduktan sonra kurulum kilidi altında denetimleri tekrarlar. Küme koordinasyonu devre dışı bırakılmış bağımsız olarak denetlenen bir worker, her iki sürümdeki eksiksiz SQLite geçiş kayıt defterini karşılaştırır. Denetleyiciler (controllers), kayıtlı worker'lar ve kanıtlanmış yönetilen rolü olmayan kurulumlar her iki kayıt defterini de karşılaştırır. Değişen worker geçişleri ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim denetimi, canlı yürütme sahibi uyumluluğunu doğrulamaz. Bu karar için `backend upgrade --check` kullanın.

Sıcak backend incelemesi, denetleyicide ve guardian üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `backend upgrade <sealed-dist> --check --json`, incelenen denetleyiciyi, yapılandırma özetini (digest) ve kesin yedekleme girişimlerini bildirir. Uygulama işlemi yalnızca sahip olunan bu girişimleri günlük (journal) revizyonları üzerinden iptal edebilir. Aday, kullanımdan kaldırma öncesinde yine de dondurulmuş denetim noktasını doğrular; inceleme bir kurtarma sertifikası yayımlamaz. Bilinmeyen sonuçlar ve yeni yedekleme girişimleri geçişi engeller. Bağımsız bir yükseltme, o komutta yeni bir kabul (admission) alır; ayrı bir `--check` yalnızca bir incelemedir, kalıcı bir onay değildir. Filo (fleet) ve local-sync planları, çağrılar boyunca incelenmiş yetkilerini korur.

Desteklenen bağımsız hizmetler için `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]`, özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan> [--check]`, yürütme sahibini ve uygulama süreçlerini koruyarak bunu doğrular veya uygular/sürdürür. Mevcut backend sürümü güncellenmiş guardian altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>`, ana (master) veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>`, bunu paylaşılan geçiş kilidi altında uygular veya sürdürür. Geri alma sonrasında `prepare <sealed-runtime> --from-plan <applied-plan>`, özgün çalışma zamanlarını ve tam veritabanı geçmişini denetleyerek halihazırda uygulanmış aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>`, iki mühürlü sürümü arasındaki bir yükseltme veya geri alma için tam olarak o uygulanmış planı gerektirir. Eski köprüler, değişen tanımlar, yabancı veritabanları ve yerel düğüm şema geçişleri reddedilir.

**Omnitron 0.4.13 sürümünden itibaren:** `backend select <installed-sha256> --schema-plan <applied-plan>`, halihazırda uygulanmış bir ana veritabanı genişletmesinden sonra soğuk bir seçimi kabul eder. Yayımlanmış özel makbuzu, özgün mühürlü sürümleri, fiili veritabanını ve eksiksiz geçiş geçmişini denetler. Daha sonraki bir aday, planın hedefiyle birebir aynı ana ve düğüm geçiş ağacına sahip olmalıdır. Komut yalnızca veritabanını inceler; ne geçişleri uygular ne de yeni bir genişletmeyi onaylar. Fiili seçim için yine durdurulmuş bir backend ve yürütme sahibi gerekir. `--check` ayrıca olağan altyapı incelemesini gerçekleştirir ve başka bir işlem çözülmeden kaldığı sürece reddedebilir.

`backend upgrade --check` için adayın CLI'ını kullanın. Boşaltma (drain) veya yetkilendirme öncesinde yürütme sahibinin bildirdiği yaşam döngüsü sözleşmelerini denetler; uyumsuz bir yürütme sahibi planlı bir yürütme sahibi geçişi gerektirir. Backend bildirdiğinde `backend status --json` çıktısı `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesinden sonra kurtarma {#recover-after-an-execution-owner-crash}

Temiz olmayan bir yürütme sahibi çıkışı, uygulama süreçlerini canlı bırakabilir. Yeni bir yürütme sahibi bunların yerel süreç tanıtıcılarını (process handles) devralamaz ve olağan başlangıç aynı önyüklemedeki temiz olmayan bir makbuzu reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özgü bir boşaltma ve geri alma hazırlayın.

launchd kullanan macOS veya systemd sistem hizmetlerini kullanan Linux üzerinde `omnitron backend owner-reconcile prepare <worker-pids>`, özel bir kurtarma planını mühürler. Node dışı süreçler de dahil olmak üzere, çökme öncesi kaydedilen tüm uygulama, worker ve alt (descendant) PID'leri virgülle ayrılmış bir liste olarak sağlayın. Plan; süreç yaşam sürelerini, ana bilgisayar önyüklemesini, yapılandırılmış hizmetleri, denetleyici günlüğünü ve temiz olmayan yürütme sahibi makbuzunu bağlar. Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd etki alanını, yerel önyükleme oturumunu, gözlemlenen alt süreçleri ve bunların korunan süreç gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtları yazar; SQLite'ı açmaz, hizmetleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya eski mühürsüz planlar yeni bir hazırlık gerektirir.

Ayrıca onaylanan boşaltmadan sonra `omnitron backend owner-reconcile acknowledge <absolute-plan>`, eski yürütme sahibi kimliklerinin sonlanmış olmasını, yapılandırılmış her iki hizmetin de durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilen her yaşam süresinin sona ermiş olmasını ve yürütme soketlerinin çekirdekte (kernel) bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler, değişmiş yapılandırma, günlük, önyükleme oturumu ya da plan kurtarmayı reddeder. Yalnızca bayat (stale) olduğu kanıtlanmış bir yürütme sahibi soketi kaldırılabilir. Özgün temiz olmayan makbuz arşivlenir; temiz bir kapatma iddia edecek şekilde asla değiştirilmez.

macOS üzerinde bu kanıt; sağlanan kimlikleri, gözlemlenen alt süreçleri ve korunan süreç gruplarını kapsar. Olağan launchd kullanıcılarında cgroup eşdeğeri bir kapsayıcılık (containment) yoktur: halihazırda ayrılmış ve üst süreci değiştirilmiş (reparented), o grupta hiç kaydedilmemiş bir süreç güvenilir biçimde keşfedilemez. Bağımsız olarak kaydedilmiş alt süreçleri dahil edin ve boşaltmayı denetleyin; boş bir süreç adı aramasını kanıt olarak değerlendirmeyin. Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümü başarılı olmalıdır.

macOS önyükleme çiti (boot fence), süreç yaşam süresi incelemesiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Geçmiş `kern.boottime` metni aynı çekirdek çalışmaya devam ederken kayabilir; değişmiş bir zaman damgası hiçbir zaman yeniden başlatmayı kanıtlamaz. Kirli bir eski makbuz, metni farklı olsa bile açık bir uzlaştırma gerektirir. Yeni bir plan, özgün makbuzun tamamını ve özetini (hash) korurken geçerli UUID'yi bağlar. Önyükleme zamanı metnine dayalı eski planlar yeniden hazırlanmalıdır. Gerçekten temiz olan eski makbuzlar normal başlangıç için uygun kalmaya devam eder. Eski veya hatalı biçimlendirilmiş günlük yazıcı kimlikleri, PID'leri canlı olduğu sürece doğrulanmamış kalır; tanılama çıktıları belirsizliği açıklar ve kurtarma yalnızca yerel süreç ölümü kesinleştiğinde ilerler.

Uyumlu bir yedek yürütme sahibi, uygulamaları başlatmadan önce bu onayı bir çekirdek kilidi altında tek seferde tüketir. Linux `flock` kullanır; macOS ise yerel `lockf` mekanizmasını kullanır. Yardımcı çıktıktan sonra Node kilitli dosya tanımlayıcısını elinde tutar; süreç ölümü, bir kilit dosyasını silmeden veya bayat bir PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, nihai onay yayımı başarısız olduğunda yeniden oynatmayı (replay) da önler. Bu özel kayıtlar kazara oluşan yarış durumlarına ve kesintiye uğramış kurtarmalara karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı bir doğrulama kanıtı (attestation) değildir.

Başarısız bir başlangıç, yeni bir plan ve yeni yerel kanıtlar gerektirir. Bu kurtarma sözleşmesine sahip olmayan daha eski bir çalışma zamanı, yalnızca bir yedek çalışma zamanı gerçekten temiz bir kapatmayı tamamladıktan sonra geri yüklenebilir. Başka bir yürütme sahibi çökmesinden sonra koşulsuz bir eski ikili (old-binary) geri alması vaat etmeyin. Sahipsiz (orphan) süreçlerin otomatik olarak devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime` yerel yapıt doğrulamasını üstlenir. `omnitron runtime update` ise
yerel gözetimin, Console'un ve kayıtlı yığınların gözden geçirilmiş geçişini yönetir.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Adayı çalıştırmadan mühürlü dosyaları, bağlantıları, çalıştırılabilir bitleri ve ana makine uyumluluğunu doğrular |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurar ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydeder |
| `omnitron runtime update apply <digest>` | Tam olarak o SHA-256 planını yeniden denetler ve bir kez uygular |
| `omnitron runtime update status [digest]` | Kalıcı alındıyı çevrimdışı okur. Bir özet (digest) belirtmek kurulu adayı da denetler. |
| `omnitron runtime update reconcile <digest>` | Bir işlemi durdurmadan, başlatmadan veya yeniden oynatmadan, tam olarak gözlemlenmiş hizmet veren bir adayı kabul eder |
| `omnitron runtime update recover <digest>` | Kapatma öncesinde kesintiye uğramış kabulü serbest bırakır veya bir süreç geçişi sonrasında önceki kurulumu geri yükleyip inceler |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Bir çalışma zamanı güncellemesi sonrasında ertelenmiş uygulamaları kayıtlı plan özetine karşı önizler veya sürdürür |
| `omnitron runtime update reserve <directory>` | Çalışan hizmetleri durdurmadan aday Console kapsayıcısını önceden ayırır |
| `omnitron runtime update discard <directory>` | Bu örnek tarafından kaydedilmiş kullanılmayan bir Console kapsayıcısı ayırmasını serbest bırakır |

`omnitron --json runtime update` sırasında `stderr` üzerinde satır sonuyla
ayrılmış ilerleme olayları yayınlamak için `OMNITRON_UPDATE_PROGRESS=1`
ayarlayın. Temiz bir Omnitron çalışma kopyasında değişmemiş bir geliştirme
kapsamı için `pnpm exec xec update local-auto --status` mevcut alındıyı
inceler ve `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`,
`local-sync` aracılığıyla bir sonraki nitelikli commit'i önizler veya uygular
(sabitlenmiş bir yerel başlatma hazırlamadan önce kirli kayıtlı tüketici
çalışma ağaçlarının temizlenmesini bekler, hiçbir şey değişmediğinde önceki
bir `--dry-run` çalıştırmasından doğrulanan kurulu çalışma zamanını ve eşleşen
hazırlanmış planı yeniden kullanır ve kabul edilmiş bir `scopedReview` yığını
yeni ve temiz bir commit'e ilerlediğinde, hazırlıktan önce ve etkinleştirmeden
önce yeniden `omnitron --json sdk status --project-dir <root> --stack <stack>`
aracılığıyla tam olarak o commit için bağımsız olarak kabul edilmiş bir
`stack-reattest` devrini ve taze koruma durdurma/başlatmasını doğrular; bu
sırada işlenmemiş değişiklikleri veya onaylanmamış yeniden başlatmaları
engellemeye devam eder). Yeniden kullanılabilir yerel derlemelerde ek derleyici
ortam değişkenlerini izin listesine almak için `OMNITRON_DEV_BUILD_ENV`
ayarlayın.

Yerel bir güncelleme sırasında ilerlemeyi görmek için `omnitron runtime update status`
çalıştırın. Ajanlar, arka plan hizmeti kapalıyken veya aday kullanılamıyorken bile
alındıyı okumak için `omnitron --json runtime update status --journal` kullanabilir.
`receipt.phaseEnteredAt`, güncelleyicinin her aşamaya ilk kez girdiği zamanı
kaydeder. Doğrulanmış bir çalıştırılabilir dosya yolu için
`omnitron --json runtime update status <digest>` isteğinde bulunun.

Güncellemeyi hazırlamak için temiz bir Omnitron çalışma kopyasından Xec çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma
sınırlamalarını gözden geçirin. `pnpm exec xec update local-sync --review <digest>`
geçişi gerçekleştirir ve listelenen uygulamaları yeniden başlatabilir. Kesintiye
uğramış bir yanıtın ardından `pnpm exec xec update local-sync --status` ile
inceleme yapın; belirsiz bir işlemi tekrarlamayın. Aday gözden geçirilmiş durumu
zaten sunuyorsa `pnpm exec xec update local-sync --review <digest> --reconcile`
kullanın. Geri yükleme için `pnpm exec xec update local-sync --review <digest> --rollback`
kullanılır. Önbellek dizini geçerli kullanıcıya özel olmalıdır. Xec, aynı commit
ve yerel (native) Node üreticisi için doğrulanmış bir çalışma zamanını yeniden
kullanır; değişmiş bir çalışma kopyası yeni bir hazırlık gerektirir. Geliştirme
çalışma kopyasında, tam olarak o commit, platform, mimari ve Node sürümü için
tamamlanmış yerel sürüm derlemesini de keşfeder. Baytlar, başka bir derleme,
arşiv kopyası veya CI isteği olmadan kullanımdan önce yerel olarak doğrulanır.
Seçilen geçersiz bir yapıt, sessizce farklı bir derlemeye geri dönmek yerine
doğrulamada başarısız olur. Hazırlık, çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13 itibarıyla:** ana makine hazırlığı, doğrulanan hedefinin
sürece özgü dosya sistemi kanıtını korur. Yeniden kullanım, aynı içeriği tekrar
okumadan her girdinin kimliğini, izinlerini, sahipliğini ve değişiklik zamanını
denetler. Değiştirilen bir dosya, bağlantı veya bildirim (manifest) bu kanıtı
geçersiz kılar; eski baytların geri yüklenmesi kanıtı yeniden canlandıramaz.
Yeni bir süreç veya ayrı bir kopya bağımsız olarak doğrulama yapar. Serileştirilmiş
bir yol ve SHA-256 hiçbir zaman doğrulamayı atlama yetkisi vermez.

Paketleme, en fazla dört bağımsız paketi birlikte kopyalar. Kurulum, en fazla
16 normal dosyayı birlikte, ardından alt öğelerinden sonra dizinleri diske
yazar (flush). Her aşama, bir hata döndürmeden önce kabul edilmiş G/Ç
işlemlerini bekler ve kurulum yalnızca doğrulama ile kalıcılık başarılı
olduktan sonra yayımlanır. Bu sınırlar, yedekleme, canlı durum veya geri alma
kabulünü değiştirmeden seri işi azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlü çalışma
zamanı kurulur kurulmaz kurulum alındısını döndürür. `local-sync` ise gözden
geçirilmek üzere hazırlanmış planı döndürür. Ayrı bir süreç geçici derleme
dizinini geri kazanır. Temizliği incelerken aynı `OMNITRON_DEV_CACHE` değerini
koruyun.

Kayıtlı her çalışma alanını, son kaldırma denemesini, varsa hatayı ve
`$OMNITRON_HOME/runtime/accepted-cleanup.json` içinden `automatic` kabul sonrası
temizlik çalışanı durumunu (`queued | started | deferred | complete`; ayrıca
`xec update local-sync --status` ve `xec update local-auto --status` çıktılarında
`cleanup` olarak da yüzeye çıkarılır; otomatik emekliye ayırma,
`runtime/local-updates/` içindeki geçersiz rol referanslarını yalnızca kesintisiz
bir kabul edilmiş sahip devri zinciri boyunca serbest bırakır) görmek için
`pnpm exec xec update local-cleanup --status` çalıştırın veya
`$OMNITRON_HOME/runtime/releases/` altındaki referanssız kurulu çalışma zamanlarını
incelemek ve emekliye ayırmak için (en yeni 5 sürümü, yakın zamanda dokunulmuş
ağaçları ve etkin/geri alma/Docker referanslarını koruyarak, yapılandırılmış
saklama nedenlerini `policy` / `reasons` altında raporlayarak ve doğrulama
sonrasında yerini yenisi almış Console referanslarını emekliye ayırarak)
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
çalıştırın. Bir kesintinin ardından devam etmek için
`pnpm exec xec update local-cleanup` çalıştırın. Temiz yerel commit'ler
`.runtime-build.lock` altında doğrulanmış dondurulmuş bir `node_modules` ağacını
yeniden kullanır (bağımsız `pnpm exec` çalışma kopyaları arasında çalışır, tam
bir yeniden kurulum yapmadan doğrulanmış çalışma alanı bağımlılıklarındaki yama
sürümlerini yeniler, kurulum geçen süresini ve değişen önbellek girdi gruplarını
doğrulamadan ayrı olarak raporlar, katı iç içe `verifyDepsBeforeRun=error`
altında tek bir eklemeli alt yol dışa aktarımı için mühürlü çalışma alanı
bağlantılarını yeniden kullanır, eksik bağlantılarda veya harici sabit
bağlantılarda yük okumalarından önce hızlıca başarısız olur ve macOS üzerinde
APFS klonlarını depo yazma sırasıyla okur) ve derleme alanı denetimleri macOS
disk görüntüsü destekli birimleri otomatik olarak algılar (`OMNITRON_DEV_CACHE_RESERVE_MIB`
ile 1–8 GiB aralığına sıkıştırılmış 1/64 kapasite tabanını yükseltin).
Destekleyici Xec güncelleme alt komutları arasında ayrıca şunlar bulunur:
`xec update revalidate`, `xec update reattest`, `xec update deploy`
(hem Linux systemd hem de kullanıcı yöneticisi `kind: 'user'` politikalarını
destekler), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(onaylanmamış bir doğrudan hazırlığı bağımsız, doğrulanmış bir operatör
aracılığıyla mühürler),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(mühürlü bir korunmuş yığın başlatma seçimini bağımsız bir yenileme operatörü
aracılığıyla bir kez yeniler),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(kabul edilmiş bir doğrudan kurulum veya doğrulanmış geçmiş yer değiştirme
sonrasında eski bir `pending: 'prepare'` günlük girdisini emekliye ayırır;
belirsiz bir uygulamayı asla emekliye ayırmaz),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(arşiv indirmelerini okuyucu kilitlerinden ayırır ve başarısız bir aktarım
sonrasında özel, doğrulanmış bir GitHub Actions ZIP dosyasını yeniden kullanır),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(ayrılmış Linux disk kullanımını ölçen salt okunur bir Pipeline oluşturur;
`capacity`, dosya ağaçlarını taramadan `/` ve `/home` için salt okunur bir `df`
kapasite ve inode raporu yayınlar),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(isteğe bağlı yerel ZIP yeniden kullanımıyla `$OMNITRON_HOME/user-pair-operators/<review>`
altında doğrulanmış bir kullanıcı yöneticisi arşivi kaydeder; indirme
ilerlemesini `stderr` üzerine, JSON sonucunu `stdout` üzerine yazar),
`xec publish-initial-runtime <commit> (--previous <commit> --work <dir> | --source <dir> --artifact <sha256>) --reader-artifact <sha256> --linux-fs <tgz>`
(Console'daki **Omnitron'u Kur** için sabitlenmiş `@xec-sh/linux-fs` `0.13.10`
ile doğrulanmış bir Linux x64 `v24.10.0` ilk kurulum dağıtımını
`$OMNITRON_HOME/initial-node-catalog/<artifact>` içine nitelendirir/sürdürür veya
içe aktarır) ve
`xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(sınırlı aralık indirmeleriyle kesintiye uğramış bir GitHub sürüm hazırlığını
sürdürür). Çalışan, kaldırmadan önce dizinin kimliğini ve derleme kilidini
denetler. Kurulu çalışma zamanı ve güncelleme alındısı temizlik boyunca
kullanılabilir durumda kalır.

Hazırlık, çalışan işlere göre salt okunurdur. Planı, güncellemenin
uygulanmasının iptal edebileceği tam olarak yerel sahipliğe sahip yedekleme
girişimlerini adlandırır. Geri yüklemeler, bilinmeyen sonuçlar ve onaylanmış
yerel sahipliği olmayan işlemler kabulü engellemeye devam eder; bunlar hiçbir
zaman başarılı iptal olarak değerlendirilmez.

Hazırlanan uygulamanın sağlık durumu, son doğrulama boyunca kabul alt sınırı olarak kalır. `apply` sırasında, daha kötü bir sağlık durumu kabul veya süreç değişikliklerinden önce reddedilir; gözden geçirilen plan daha zayıf bir temel çizgiyle değiştirilmez. Tek başına iyileşme özeti (digest) korur. Uygulama nesli, yapılandırma, roller ve altyapı dahil diğer değişiklikler için mevcut kontroller hâlâ gereklidir. Soğuk başlatma altyapı önizlemeleri, elde tutulan proje-checkout ağ geçidi nesillerini doğrular ve retleri tipli `issue` kodlarıyla (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`) etiketler; böylece sağlıksız veya doğrulanmamış bir eş hizmet, ağ geçidinin kendisinden ayrı olarak raporlanır (ve değişmemiş bir canlı tahsis üzerindeki `probe-pending`, başlatma sonrası gözlem süresi içinde çözümlenebilir). Bu durum, bir işçi (worker) rotasyonunu daha önceki bir planla uyumlu hâle getirmez. Bkz. [uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü tam bütünlük özetini korur. Yeniden başlatma amacının karşılaştırılması yalnızca proje `loadedAt` zaman damgalarını hariç tutar; dolayısıyla özdeş tanımların yeniden yüklenmesi bir planı geçersiz kılmaz. Yapılandırma, başlatma sırası, ortam, sürüm seçimleri ve sahip/envanter kimlikleri bağlı kalır.

Nihai kabul; rolleri, uygulamaları, sağlığı, kaynak izleyicilerini, elde tutulan başlatma tanımlarını, Console'u ve yerel konteynerleri tek bir 15 dakikalık süre sınırı altında gözlemler. Açıkça beklemede olan bir başlatma veya hazırlık gözlemi bu süre bütçesi içinde çözümlenebilir. Değişen amaç veya yabancı sahiplik derhâl reddedilir. Kayıp bir okuma veya süresi dolan bir gözlem, muhtemelen sağlıklı olan bir adayı otomatik olarak emekliye ayırmadan `recovery-required` kaydeder. Alındıyı inceleyin ve tüm hizmet durumunu uzlaştırın veya kurtarma isteyin; her iki işlem de belirsiz bir başlatmayı tekrarlamaz.

`af43c7e3` ile derlenmiş bir CLI, süresi dolan bütçeyi `details.timeoutMs` içinde raporlar. Bir alt sistem beklemede olan bir gözlem sağladığında, `details.lastObservation` bunun aşamasını, nedenini ve bildirilen herhangi bir PID'yi tanımlar. Güncellemeyi çevrimdışı incelediğinizde aynı neden `receipt.error` içinde görünür. Bir `console` gözlemi bekleyen bir Console yayınını tanımlayabilir. Bir `applications` gözlemi yeni bir süreç nesli bekleyen uygulamayı adlandırabilir.

Gözden geçirilen özeti uygulamak ilk olarak `draining` kaydeder. `d52ccdde` içeren derlemelerde, `consolePublication` bulunan bir plan, mevcut Console ve uygulamalar hizmet verirken yeni nginx konteynerini tahsis eder. Yerel kimliği, portu, yapılandırması ve bağlanan derlemesi planla eşleşmelidir. Alındı, tahsisin ne zaman başlayıp bittiğini `consoleAllocation.target` içinde kaydeder. Eski Console adresini serbest bıraktığında, denetleyici aynı konteyneri başlatır ve derleme damgasını HTTP üzerinden okur. Kayıp bir Docker yanıtı kaydedilen kimliğe göre uzlaştırılır.

`d52ccdde` çalıştıran bir macOS örneğinde, orijinal nginx konteyneri hâlâ Console adına ve portuna sahipken launchd hizmeti durdurmayı bitirebilir. Bu durumda güncelleme `The canonical Console belongs to another allocation` hatasını raporlar ve uygulama başlatmayı bekletir. Aynı hata bu derlemede kurtarmayı da engelleyebilir. Operatör destekli kurtarma zamanlamadan önce `plan.consolePublication.containerId` içindeki orijinal kimliği, tahsis alındısını ve HTTP üzerinden sunulan derlemeyi inceleyin. Hizmet veren kimlik belirlenene kadar mevcut konteyneri ve yapılandırmasını koruyun.

`d1068168` ile derlenen koordinatör, gözetimli kapatma sonrasında genel adı hangi konteynerin tuttuğunu doğrular. Seçilen denetleyiciyi başlatmadan önce gözden geçirilen öncülü tam Docker kimliğiyle serbest bırakır. Docker yanıtı kaybederse, kurtarma aynı emekliye ayırma alındısını kullanarak o kimliği gözlemler. Genel addaki farklı bir konteyner işlemi engeller. Hazır bir tahsisi yeniden kontrol etmek, ilk hazır olduğu zamanı korur.

Kabul aşamasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen tamamlanmamış denemeleri iptal edebilir. Zaten tamamlanmış bir deneme tekrar oynatılmadan gözlemlenir. Denetleyici ardından herhangi bir süreci durdurmadan önce güncel bir kurtarma sertifikası ve değişmemiş yeniden başlatma amacı gerektirir. Yeni bir yedekleme denemesi veya değişmiş aktif revizyon yeni bir inceleme gerektirir. Hizmet veren denetleyici bu kabul sözleşmesi için `runtimeRestartAdmissionProtocol: 1` duyurur.

Duraklatma arka uç değişiminden sağ çıkar: yeni denetleyici zamanlamaları geri yüklemeden ve yedekleme etkilerini kabul etmeden önce aynı yerel güncelleme alındısını okur. Kayıtlı zamanlamalar, CLI yanıtı kaybolmuş olsa bile `accepted`, `rolled-back` veya `aborted` kalıcı hâle getirildikten sonra devam eder. Bekletme sırasında, tek bir kapsamlı gözlemci bir saniye sonra alındıyı yeniden kontrol eder. Bilinmeyen yedekleme taleplerini asla temizlemez veya operatörün zamanlamalarını yeniden yazmaz. `omnitron backup schedules` duraklatmayı raporlar; JSON `admission` alanı güncelleme özetini/aşamasını veya kanıt eksik ya da geçersizse bir `unconfirmed` nedenini içerir.

Kabul kapatmadan önce başarısız olursa, güncelleme kendi duraklatmasını serbest bırakır ve `aborted` kaydeder; uygulamalar geri alma yeniden başlatması olmadan devam eder. Kayıp bir serbest bırakma onayı alındı içinde `draining` bırakır. Bu aşamayı kurtarmak, uygulamaları durdurmadan veya geri yüklemeden yalnızca aynı planın kabulünü serbest bırakır. `omnitron backend status` tüm etkinliği ve kurtarma engelleyicilerini raporlamaya devam eder.

Her yığın zaten tam olarak kaydedilmiş altyapı koruma incelemesine sahip olmadığı sürece, geri alma arka ucu da gözden geçirilmiş yığın önyüklemesini desteklemelidir. Yeni bir adayın kurulması bu yeteneği önceki çalışma zamanına eklemez. Daha eski bir kurulum için önce `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` ile yalnızca arka uç geçişini kontrol edin. Bu geçiş gözden geçirilip etkinleştirildikten sonra `local-sync`'i yeniden hazırlayın. Yalnızca arka uç adımı sahibi ve uygulamaları korur; sonraki yerel plan bunların yeniden başlatılmasını kapsar ve sahip geri alması için yükseltilmiş arka ucu korur. Kapsamı ve kurtarma sözleşmesi için bkz. [arka uç devri](./backend-handoff.md).

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` içinden `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` veya `runtimeDigestRecord` öğelerini içe aktarır. `inspectRuntimeArtifact`, doğrulanmış bir dosya sistemi anlık görüntüsü (`RuntimeArtifact`) için bir `assertUnchanged()` denetimi döndürür ve özet doğrulaması ile son tek geçişli güncellik kontrolü arasında çalıştırılan isteğe bağlı bir `readDetails` geri çağrısı kabul eder. Değişen bir anlık görüntü kanıtı geçersiz kılar; yürütmek veya etkinleştirmek için kalıcı bir yetkilendirme değildir.

## Dağıtımı izleme {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef yığını seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı onaylar. Pencereyi kapatmadan önce her neslin başlatılmasını ve sağlığını kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>` seçilen yayınlayıcı ile sabitlenmiş proje ve çerçeve commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını inceleyin. |
| İnceleme | `omnitron pipeline show <id>` ortam değerleri dahil kayıtlı bir tanımı okur. Çıktıyı gizli tutun. Bir yürütme için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Geçiş provası yapma | `omnitron stack prepare-rehearsal <project> <stack> <release>` fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>` gözden geçirilen uygulama kayıt defterini o özel kopya üzerinde çalıştırır. |
| Yazma sonrası dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>` dönüş sürümüne, yoklama commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdi ile `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabulü kontrol etme | `omnitron stack check-release <project> <stack> <release>` hedefin bu sürümü kabul edip etmediğini raporlar. Herhangi bir şeyi durdurmadan önce engelleyicilerini inceleyin. |

### Kayıp bir yanıtı kurtarma {#recover-a-lost-reply}

Önce orijinal çalıştırmayı `omnitron pipeline reconcile <runId>` ile inceleyin. Uzlaştırma alındıları okur. Tek başına eksik bir yanıt, alıcının halihazırda harekete geçip geçmediğini söyleyemez.

- Seçilen bir sürüm için, `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri onaylayın**. Orijinal `--release`, `--manifest` özetini ve `--node-id` değerini sağlayın. Bu, başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam bir durdurma için, `omnitron stack confirm-stop <project> <stack>` ile **orijinal işlemi onaylayın**. `--operation`, `--source-node` ve `--source-host` değerlerini gözden geçirilen durdurmayla eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>`, bir önkoşul başarısız olduktan sonra atlanan uygulamaları önizler. `--review` sağlamadan önce önerilen listeyi doğrulayın.

### Kesintiye uğramış bir kurulumu inceleme {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için nitelikli bir denetçiyle `omnitron fleet rollout inspect-stage-fence <node>` kullanın. Karşılık gelen Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana bilgisayar ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation`, ölü bir yükleyiciyi ve kiralamasını (lease) inceler. Kayıtlı örnekte yalnızca gözden geçirilen kiralamayı emekliye ayırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Alındısını çalıştırmayla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'ı arka planda başlatır. Geçerli çalışma dizininde veya herhangi bir üst
dizinde `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek                      | Etki                                                         |
| ---------------------------- | ------------------------------------------------------------ |
| `-c, --config <path>`        | `omnitron.config.ts` için açık dosya yolu                    |
| `-p, --project <name>`       | İlk proje adı (varsayılan: CWD'den otomatik algılanır)       |
| `-f, --foreground`           | Daemon'ı terminale veya denetleyiciye bağlı olarak çalıştırır |
| `--no-infra`                 | Docker altyapı provizyonunu atlar                            |
| `--no-watch`                 | Daemon genelinde dosya izlemeyi devre dışı bırakır           |
| `--master`                   | İlk çalıştırma: bir kümede master olarak yapılandırır        |
| `--slave [host:port]`        | İlk çalıştırma: slave olarak yapılandırır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp`   | Otomatik konsol arayüzü başlatmayı açar/kapatır              |

Ön planda başlatma, kontrolü CLI çıkış işleyicisine değil daemon yaşam döngüsüne devreder. Süreç başlatıldıktan sonra RPC sunmaya devam eder; kapatma işlemini Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` komutu bu durumu bildirir ve ikinci bir denetleyici başlatmadan döner.

### `omnitron down` {#omnitron-down}

Daemon'ı durdurur — bu bağımsız kurulumun sahip olduğu tüm yönetilen projeleri,
yığınları ve altyapı konteynerlerini zarif biçimde durdurur. Yalnızca metin çıktısı
üretir (`--json` ve `OMNITRON_OUTPUT=json` seçeneklerini başlatmadan önce `2`
çıkış koduyla reddeder) ve kapatma başarısız olursa ya da daemon'a erişilemezse
sıfırdan farklı bir çıkış koduyla sonlanır.

### `omnitron release preflight` {#omnitron-release-preflight}

Derleme aracı kullanılabilirliğini, yapılandırılmış derleyici kapasitesini,
etkin ve kuyruktaki işleri ve paylaşımlı depo yayınlama desteğini inceler.
CI veya ardışık düzen kapıları için `--json` seçeneğini destekler.

### `omnitron release builds [project]` {#omnitron-release-builds}

Denetleyici derleme işlerini listeler; isteğe bağlı olarak kayıtlı tek bir
`[project]` ile sınırlandırılabilir. Ajan veya CI istemcileri için `--json`
seçeneğini destekler.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Kapıları, ilerleme durumu ve son hatası dahil olmak üzere kimliğine göre tek bir
derleme işini okur. İş sonuçlanana kadar aşama geçişlerini izlemek için `--follow`
parametresini geçirin; `--json` seçeneğini destekler.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Diğer projelerin tuttuğu yuvaları etkilemeden kuyruktaki veya yürütülmekte olan
tek bir derleme işini kimliğine göre iptal eder. `--json` seçeneğini destekler.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanarak yerel
veya uzak bir yığın için dağıtım kabul kararını okur. `--json` seçeneğini
destekler ve ret durumunda sıfırdan farklı bir çıkış koduyla sonlanır.

| Seçenek | Etki |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: aynı sahip ve korunan konteynerler üzerinde bir uygulama yeniden başlatmasını inceler |
| `--add-application <name>` | `--infrastructure preserve` ile birlikte, `stoppedStackReconciliation` özelliğini destekleyen bir alıcıda bağımsız tek bir uygulamanın (başlatma bağımlılıkları veya migrasyonları olmayan) eklenmesini inceler |
| `--return-expansion <digest>` | `--infrastructure preserve` ile birlikte, tek uygulamalı bir genişlemeden geri dönüşü inceler (oluşan incelemeyi `stack start --deployment-review <digest>` komutuna geçirin) |
| `--prepared <digest>` | Hazırlanmış kesin bir değiştirme kaynağını yeniden kontrol eder |
| `--recovery-release <id>` | Migrasyonu yapılmış şema üzerinde yazma işlemleri için nitelenmiş bir dönüş sürümünü inceler |
| `--recovery-run <uuid>` | Kurtarma sürümü için yerel nitelendirme çalıştırma kimliği |
| `--recovery-probe <commit>` | Nitelenmiş uygulama kurtarma yoklamasının tam Git commit'i |
| `--first-write` | Eklemeli bir migrasyon için denetlenen uygulamaları ve ilk yazma kabulünü inceler |
| `--verify-run <uuid>` | İlk yazma incelemesi sırasında yerel olarak kapatılmış bir fiziksel kopyayı yeniden okur |

### `omnitron ping` {#omnitron-ping}

Daemon'ın soketi üzerinden yanıt verip vermediğini yoklar. `0` çıkış kodu
erişilebilir olduğu anlamına gelir; sıfırdan farklı bir kod daemon'ın kapalı
veya erişilemez olduğunu gösterir. Yalnızca metin çıktısı üretir (`--json` ve
`OMNITRON_OUTPUT=json` seçeneklerini `2` çıkış koduyla reddeder; yapılandırılmış
canlılık kontrolleri için `omnitron --json status` veya `omnitron --json health`
kullanın).

### `omnitron kill` {#omnitron-kill}

`omnitron down` yanıt vermediğinde yerel daemon sürecini zorla sonlandırır.
Zarif uygulama boşaltma işlemi gerçekleştirmez; sonrasında çalışan süreçleri ve
sahip makbuzlarını inceleyin.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platformun süreçlerini işletim sistemine kaydeder. Yerleşik modda sahip (owner),
uygulamaları çalışır durumda tutarken bağımsız guardian arka ucu (backend) denetler.
Bağlaşık modda daemon uygulama süreçlerinin de sahibidir; bu nedenle başarısız
olması uygulamaları kesintiye uğratabilir. İşletim sistemi denetimi ve uygulama
denetimi ayrı sorumluluklara sahiptir.

| Komut | Etki |
| ------- | ------ |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik modda durdurulmuş bir arka uç ve sahip gerekir |
| `omnitron service install --prepare` | Süreçleri durdurmadan bağımsız sahip/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Seçilen guardian/arka uçtan ayrı olarak kurulu bir sahip sürümünü hazırlar |
| `omnitron service initialize-system-slave [review] [--check]` | Hem sistem hem de kullanıcı systemd yöneticileri her iki rolün de bulunmadığını bildirdiğinde, boş bir Linux kurulumunun yalnızca yerleşik slave politikasını (`executionHost.enabled: true` içeren `config.json`) denetler (`--check`) veya ilk kez başlatır |
| `omnitron service publish-initial-system-plan [review] [--check]` | `service install --scope system --prepare` sonrasında boş bir Linux kurulumunda ilk özel yerleşik denetim kaydını (`supervision.json` ve `execution/`) denetler (`--check`) veya yayınlar |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Durdurulmuş ilk `/etc/systemd/system` birim çiftini incelemek, kurmak veya gözlemlemek için kök operatör komutu (`OMNITRON_HOME`, `NODE_OPTIONS` veya `NODE_PATH` içermeyen temiz bir ortamda); `partial` durumunda `1` ile çıkar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Özel Linux servis hesabı, denetlenmiş denetim kaydını yayınlar ve bir öncekini korur. |
| `omnitron service system-pair <action>` | Ana bilgisayar yöneticisi özel systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma işlemleri tam incelemeyi gerektirir. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Özel Linux servis kimliği altında her iki korunan çalışma zamanı önizlemesini okur. |
| `omnitron service system-transition <operation>` | İncelenmiş bir systemd çifti geçişini (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`) denetler; `--recovery-review`, uyumsuz ve reddedilmiş bir doğrudan operatörü değiştirirken önceki bir `prepared.json` dosyasının SHA-256 değerini kabul eder ve `--retention <hex>`, onaylanmış bir soğuk güncellemenin ardından yerini aldığı çalışma zamanını kaldırmak için `retire` işlemini yürütür (gizli `omnitron service system-seal` onaylanmamış bir doğrudan hazırlığı mühürler; gizli `omnitron service system-revalidate` mühürlenmiş, korunmuş yığın başlatma seçimini bir kez yeniler veya gözlemler). |
| `omnitron service receiver-completion --request <base64url>` | Yüklemeyi yeniden oynatmadan, bağımsız bir denetçi aracılığıyla korunan doğrulanmış kaynağından çözümlenmemiş bir pasif alıcı kurulumunu tamamlar. |
| `omnitron service receiver-retention --request <base64url>` | Olağan bir ardıl kurulumun ardından önceki bir pasif alıcı aşamasından yalnızca doğrulanmış yinelenen `source/` ve `runtime.tgz` öğelerini emekliye ayırır. |
| `omnitron service user-enrollment --request <input>` | Salt okunur Linux kullanıcı yöneticisi kayıt incelemesi (`--json` gereklidir; kira sınaması veya değişiklik üretmez). |
| `omnitron service user-operator <operation> --review <digest>` | Etkin Fleet kirası altında nitelenmiş, etkin olmayan bir Linux kullanıcı yöneticisi operatörünü (`inbox`, `place`, `inspect`) alır veya inceler. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Herhangi bir değişiklik yapmadan etkin Fleet kirası altında bir Linux kullanıcı yöneticisi önerisi hazırlar. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Kayıtlı ana bilgisayarda doğrulanmış bir operatörü ve Fleet kullanıcı planını bağlar (veya korunan onayı inceler). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Etkin Fleet kirası altında onaylanmış tam kullanıcı yöneticisi komutunu bir kez yürütür (`execute`) veya gözlemler (`observe`) (gizli `omnitron service user-pair-maintenance --selector <hex>` incelenmiş ağ geçidi bekletmelerini yönetir; gizli `omnitron service user-pair-retention --request <hex>` onaylanmış bir soğuk güncellemenin ardından yerini aldığı Linux kullanıcı kapsamlı çalışma zamanını emekliye ayırır). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Linux sistem teslimatı geçişi sırasında eski bir pasif hazırlama çitini inceler veya kurtarır |
| `omnitron service recover-installation` | Kesintiye uğramış bir işletim sistemi servis kurulumunu inceler veya kurtarır |
| `omnitron service uninstall` | Denetlenen daemon'ı durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetim yapıp yapmadığını ve ne bildirdiğini gösterir |

Hazırlama, her iki rolü de varsayılan olarak seçilen mühürlü çalışma zamanına
atar. `--owner-runtime`, tam SHA-256 değeriyle halihazırda kurulu ve
doğrulanmış başka bir sahibi seçer. Yerel yürütülebilir dosyası ve bildirilen
yetenekleri seçilen arka ucu karşılamalıdır. İncelenmiş kapatmanın ardından aynı
sahip karması, seçilen arka uç karması ve servis kapsamıyla kurulum yapın.
Kurulu farklı rolleri incelemek için durdurulmuş durumdayken
`service install --prepare` komutunu tekrarlayın. Kaydedilen plan hâlâ aynı
örneğe, yürütme dizinine, kapsama ve yerel servislere ait olmalıdır; geçerli
kabukta bulunmayan gizli bilgiler dahil doğrulanmış özel ortamı birebir korunur.
Geçersiz kayıtlı kayıtlar hazırlamayı reddeder. Kurulum, çalışma zamanı işlem
kilidi altında katı rol eşleştirmesini korur ve durdurulmuş süreçler ile dingin
yerel servisler gerektirir; yalnızca eksik bir PID yeterli değildir. Servisleri
durdurmaz, yedek bir seçenek seçmez veya eski bir sahibin yeteneklerini
otomatik olarak yükseltmez. Yalnızca arka uca yönelik güncellemeler
`backend upgrade` kullanır ve mevcut sahibi korur.

| Platform | Kapsam (`--scope user\|system`) | Yazılan dosya |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (master için varsayılan) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |
| Linux | `system` (slave için varsayılan) | `/etc/systemd/system/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |

**Yeniden başlatmalar yalnızca çökme durumundadır**, bu nedenle `up` ve `down`
önceki anlamlarını korur. Zarif bir `omnitron down` 0 koduyla çıkar ve kapalı
kalır; bir çökme veya `SIGKILL` olağandışı biçimde sonlanır ve yeniden başlatılır
(launchd üzerinde `KeepAlive={SuccessfulExit:false}`, systemd üzerinde
`Restart=on-failure`). Servisi kurmak `down` komutunu elinizden almaz.

Bağlaşık modda denetleyici, `omnitron up` komutunun çatalladığı aynı
`daemon-entry.js` dosyasını çalıştırır — iki başlatıcısı olan tek bir daemon
kod yolu — ve bu giriş noktası tek örnek PID koruması tutar; dolayısıyla ikisi
hiçbir zaman aynı anda bağlanamaz.

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9 sürümünden itibaren bir kaynak uygulamasını başlatmak veya yeniden başlatmak,
başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Onarılan bir paket kurulumu,
uygulama kaynak dosyaları değişmemiş olsa bile yeniden çözümlenir. CLI ve RPC
yalnızca çevrimiçi olduğu doğrulanan uygulamalar için başarı bildirir; başarısız olan veya
devam eden bir başlatmayı yeniden denemeden önce inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanı pnpm kancasını ve dağıtım kilit dosyasını hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir; `--reuse-only <digest>` yeniden derlemeden doğrulanmış bir derlemeyi yeniden kullanır |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, durdurulmuş bir yerel çalışma ağacını incelenmiş altyapı üzerinde başlatır ve izlemeye devam eder. Tek seferlik bir çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>] [--explain]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir yığın için SDK çıktılarını ve geçerli sahip nesillerini kaydedilen yenileme makbuzlarıyla karşılaştırır. `--explain`, sahiple iletişim kurmadan (`admission: "not-checked"`) yerel kayıt defteri meta verilerinin, checkout revizyonu/ağacının, kilit dosyası/girdilerinin, çözümlenen SDK sürümlerinin ve `previous.identity` (`device-changed-without-uuid`; yeni macOS makbuzları APFS birim UUID + inode bağlar) değerinin çevrimdışı bir tanılamasını çalıştırır. Genel `--json` seçeneğini destekler. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Değişmemiş, kabul edilmiş bir kayıt defteri SDK'sı üzerinde diğer yığınlara dokunmadan tek bir yeni `preserve` başlatmasını (veya bildirilen `staticCheckoutFiles` ile sınırlı bir değişikliği) onaylar. Depo nesne biçimiyle eşleşen tam küçük harfli SHA-1 (40 hex) veya SHA-256 (64 hex) tüketici commit kimliklerini kabul eder. |
| `omnitron sdk prepare [checkout] --check` | Bir sonraki geliştirme seçiminin bir kurtarma anlık görüntüsüne ihtiyaç duyup duymadığını belirler. Tüketiciler hizmet verirken görüntüyü tutmak için `--check` seçeneğini çıkarın. |
| `omnitron sdk reconcile --stack <name> --check` | Kaydedilen bir SDK başlatmasını sahibe karşı inceler. Onaylanmış bir başlatmayı doğrulamak için `--check` seçeneğini çıkarın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuş durumdayken geçerli dosyaları inceler. `--review <digest>` incelenen durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Açık geri alma yapıtlarıyla incelenmiş dondurulmuş bir kayıt defteri SDK geçişini geri yükler veya hazırlar (tam SHA-1/SHA-256 tüketici nesne kimliklerini doğrular; önceden SDK makbuzu olmayan ilk geçişte, `plan.before.rollbackPatch` altında geri alma için tam olarak bir adet commit edilmiş `@omnitron-dev/prism` yamasını saklayabilir; farklı bir pnpm sürümünü sabitleyen eş bir yerel projeyi incelerken `OMNITRON_SDK_INSPECTION_PNPM` değişkenini mutlak bir pnpm ikili dosyasına ayarlayın) |
| `omnitron sdk vendored` | Commit edilmiş SDK arşivlerini geri yükler ve kilit dosyası bütünlüğünü, kurulu dosyaları ve geçişli paketleri doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derlemeden veya kurulum yapmadan saklanan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` seçeneğini kabul eder. Geliştirici seçimi makineye özeldir.
İzleyici, `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka planda
bir izleyici oluşturmaz. Bu komutu çalışır durumda tutun veya çıktıktan sonra devam ettirin.

`recover`, doğrulanmış dosya sahipliğine sahip saklanan bir geçiş ve durdurulmuş
kaynak uygulamaları gerektirir. `--stack` ile adlandırılmış yerel yığını da denetler.
Kesintiye uğramış bir derleme veya kurulum öncesinde sahipliği kaydedilmemiş olan
ilgisiz düzenlemelerin veya çıktıların üzerine yazmayı reddeder. Kurtarma işlemi
baytları ve bağlamaları geri yükler; uygulamaları yeniden başlatmaz veya hazır olduklarını
onaylamaz. Çalışmaya devam etmeden önce `sdk status` çıktısını ve incelenen yığın durumunu inceleyin.

Omnitron 0.4.9 sürümünden itibaren `sdk status` ayrıca geçerli Turbo derleme
girdilerini, yerel Node üreticisini ve çıktı özetlerini (digest) doğrular. Yalnızca
kaydedilen derleme kontrol noktasıyla eşleştiklerinde güncel bir derleme bildirir.
Değişen kaynaklar veya bağımlılıklar, tamamlanmamış bir derleme ya da daha eski bir
kontrol noktası, yeniden derlemek için `sdk dev` gerektirir; inceleme hiçbir zaman
uygulamaları kurmaz, derlemez veya yeniden başlatmaz.

Onaylanmış bir kayıt defteri SDK kurulumunu çalıştıran bir yığın için `sdk status --stack`
ayrıca kabul edilen `local-sync` çalışma zamanı güncellemeleri zinciri tarafından üretilen
yeni uygulama nesillerini de doğrular (bağlı bir `registeredPath` fiziksel `root` konumuna
çözümlendiğinde ve hizmet veren nesiller, sahip kimliği, saklanan durdurma kimliği ve
envanter hazırlama, kabul etme, geri yükleme ve onaylama aşamaları boyunca eşleştiğinde
`runtime update prepare` tarafından eklenen salt okunur `registrySdk` temel çizgisi kullanılarak).
`registrySdk` yalnızca `sdk status --stack` için temel kanıttır — kurulum makbuzlarını
hiçbir zaman değiştirmez veya SDK seçimi, kurtarma, uzlaştırma ya da geçiş için yetki vermez
ve iptal edilen bir plan, geri alma, düz durdurma/başlatma, `preservationRenewal` veya
değişmiş checkout tarafından düzenlenemez. SDK saklama sırasında ilerleme satırları,
tamamlanan normal dosyaları, sembolik bağlantıları ve mantıksal MiB miktarını en fazla
2 saniyede bir (ve `verify` aşamasında bir kez) bildirir. Başlatma incelemesi hataları
yapılandırılmış `[<code>]` tanılamaları (`native-probe-failed`, `infrastructure.preservation-blocked`,
`infrastructure-review-changed`, `infrastructure-review-unavailable`,
`infrastructure-review-invalid`, `infrastructure-review-required`) yayar ve checkout
doğrulaması etkilenen `<project>/<stack>` öğesini adlandırırken `SDK consumer` ile
`SDK rollback checkout (--previous)` ve commit edilmemiş değişiklikler ile uyumsuz
bir `scopedReview` commit'i arasındaki ayrımı belirtir.

SDK izleme, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9 sürümünden itibaren izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini takip eder; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreteçler ve paylaşılan yapılandırmalar dahil olmak üzere derleme girdilerini Turbo içinde bildirin. Desteklenmeyen veya sınırsız izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler sonrasında işlenir. Üretilen çıktılar ve kurulan bağımlılıklar bir yeniden derleme döngüsünü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

Bir *proje*, birçok adlandırılmış yığına sahip tek bir depodur. Depoyu
bir kez kaydedin; alt dizin yapılandırmaları o sahibe yığınlar ekler. Bileşim ve güvenli birleştirme için
[projeler ve yığınlar](./projects.md) bölümüne bakın.

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu tek seferlik kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Her kaynak yığınını içe aktarır; isteğe bağlı `--registration` daha eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | İçe aktarılan bir kaynağı uygulamaları yeniden başlatmadan bağımsız bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıklar ve kapsam uyarıları; genel `--json` seçeneğini destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Yığın yönetimi {#stack-management}

Bir *yığın* (*stack*), bir proje içindeki adlandırılmış bir ortamdır (tipik
değerler: `dev`, `staging`, `prod`). Yığınlar, dağıtımları ve altyapıyı
projenin uygulamalarının bir alt kümesiyle sınırlar.

| Komut | Etki |
| ------- | ------ |
| `omnitron stack list [-p project]` (takma ad `stacks list`) | Tüm projelerdeki tüm yığınlar (`-p, --project` ile filtreleyin) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir yığın oluşturur (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir yığını siler |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığın içindeki uygulama bazlı durum (ve isteğe bağlı uzak dağıtım onay beklemesi) |
| `omnitron stack progress <project> [stack]` | İşlem kimliği ve varsa sürüm kimliği dahil olmak üzere yığın, düğüm ve uygulama başına en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesi salt okunur ön koşul kontrolleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı (`--checkout-restart`, checkout ağ geçidi yeniden başlatma kurtarmasından önceki eski bir yerel arka uca köprü kurar). Uygulamaları bulunduğu şekliyle durdurulmuş veya çalışır durumda bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Korunan konteynerlere sahip çalışan bir yerel çalışma ağacı (working-tree) yığınında [yerel ağ geçidi Lua yeniden yüklemesinin](#reload-local-gateway) yönetici önizlemesi veya onayı (`--revalidate` Docker yeniden başlatması sonrasında kontrol eder). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Uygulamaları başlatmadan soğuk başlatma sonrasında bir yerel ağ geçidi değişikliğini inceleyin.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Yapılandırılan depodan eksik bir sürümü getirir, hedef kabulünü denetler ve arşivleri yerel veya uzak bir yığında hazırlar |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığını başlatır. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. `--infrastructure preserve` ile `--add-application` / `--return-expansion` tek uygulamalı bir genişletmeyi uygular veya geri alır. |
| `omnitron stack start <project> <stack> --working-tree [--infrastructure preserve --review <digest> --wait-healthy <1-3600>]` | Durdurulmuş bir yerel yığını kayıtlı kaynağından başlatır ve sürüm seçimini temizler. Yalnızca sürüm (release-only) yığınları bu seçeneği reddeder. Onaylanmış bir `--keep-infrastructure` durdurmasından sonra `--infrastructure preserve --review <digest> --wait-healthy <seconds>` geçilmesi, aynı onaylanmış süreç nesillerine ait iki farklı sağlıklı gözlemi bekler (`--json` çıktısında `stopOperationId` ve `infrastructureReview`; `--dry-run`, `--release`, `--prepared`, `--reinstall`, `--allow-dirty` ve `--deployment-review` ile uyumsuzdur). Kayıp yanıt veya zaman aşımı durumunda, yeniden işlem yapmadan önce `omnitron stack status <project> <stack> --json` çıktısını inceleyin. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme durdurmasındaki düğümlerde tutulan sürümü sürdürür. Kısmi ve onaylanmamış sonuçlar sıfırdan farklı çıkış koduyla sonlanır. `--json` çıktısındaki her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ile her hedefi inceleyin. Varsayılan davranış, birimleri (volumes) koruyarak uygulamaları ve konteynerleri durdurur. Konteynerleri ve sahipliği koruyarak yalnızca uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti (digest) kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını gösterir (konteynerler, portlar) |

Yalnızca uygulamalara yönelik bir bakım durdurması aynı zamanda otomatik
uygulama sürdürmeyi devre dışı bırakır ve seçili sürümü korur. Bir arka uç
veya sahip (owner) yeniden başlatması yığını tekrar başlatmaz; bunun için açıkça
`stack start` kullanın. Her iki durdurma modu da aynı izinleri, incelemeyi,
yürütme çitini (execution fence) ve düğüm başına alındıları paylaşır. Korumayı
onaylayamayan eski bir uzak düğüm, yıkıcı bir geri dönüş (fallback) almak
yerine hazırlığı engeller. Bkz. [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatmasından sonra {#revalidate-local}

Aynı konteynerler tekrar sağlıklı duruma gelmiş ancak gözlemlenen nesilleri
değişmişse, bir yönetici çalışan arka uç üzerindeki kanıtları inceleyebilir.
Bu işlem; kendi altyapısına sahip kayıtlı bir yerel yığın, tutulmuş bir
tahsis (allocation) ve mevcut bir koruma (preserve) başlangıç onayı gerektirir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, yığını, konteyner kimliklerini ve değişiklikleri
karşılaştırın. Onaylayıp onaylamamaya karar vermeden önce `data.launch`
alanını inceleyin.

| Ne değişti? | `data.launch` | Onaylamanın etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kaydedilmiş başlatma onayı güncel kalır. |
| Yalnızca yerel (native) gözlem farklı | `renew` | Omnitron, bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme sistemi yeni gözlemi alır. Kaydedilmiş başlatma değişmeden kalır. |

Başlatma işleminin kendi incelemesini gerektirmesi durumunda,
`omnitron stack start sample dev --infrastructure preserve --dry-run` komutuyla inceleyin.

Onaylamak için tam `data.digest` değerini
`omnitron stack revalidate sample dev --review <digest>` komutuna geçin. Bu işlem
konteynerleri yeniden denetler. Değiştirilmiş bir konteyner veya değişmiş sahip,
yapılandırma ya da ingress bağlaması onayı engeller. Her iki adım da uygulamaları
başlatmaz, konteyner sağlamaz, sürüm seçmez veya migrasyon çalıştırmaz.

### Yerel bir ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi konteynerine sahip, çalışan ve bağımsız olarak
sahiplenilen bir yerel çalışma ağacı (working-tree) yığınında bir yönetici;
iki farklı 40 karakterlik Git commit'i arasında değişen mevcut tek bir
`lua/*.lua` dosyasını (`0644` kipinde) uygulamaları durdurmadan veya
konteyneri değiştirmeden inceleyebilir ve yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme her iki commit'i yerel Git nesnelerinden okur; `HEAD`, Git indeksi
ve canlı bağlanmış dosyaların `--to` ile eşleştiğini doğrular; dört salt
okunur ağ geçidi bağlamasını (`nginx.conf`, `docker-entrypoint.sh`,
`maintenance.html`, `lua`) denetler ve 64 karakterlik bir SHA-256 `digest`
ile birlikte `operation: "reload"` (veya önceden onaylanmış bir yeniden
yükleme yalnızca izleyici mutabakatı bekliyorsa `"adopt"`) döndürür.
`--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme OpenResty yapılandırmasını test eder,
`~/.omnitron/gateway-reloads/<container-id>/checkout.json` altında özel bir
niyet alındısı (intent receipt) kaydeder, tek bir `HUP` sinyali gönderir,
aynı ana süreç altındaki yedek çalışanların (workers) hazır olmasını bekler ve
yalnızca `launch` değeri `renew` olduğunda kaydedilmiş başlatma onayını yeniler.
Onay sırasında RPC alındısı kaybolursa CLI `outcome: "unknown"` ile sıfırdan
farklı bir çıkış koduyla sonlanır ve otomatik olarak yeniden denemez; başka
bir işlem yapmadan önce yığını ve önizlemeyi yeniden inceleyin.

Devre dışı bırakılmış bir yerel yığın için, tamamlanmış mevcut `--keep-infrastructure` durdurmasıyla birlikte `--retained-stop <uuid>` kullanın (etkin bir altyapı izleyicisinin çalışmadığı soğuk bir ağ geçidi durdurması, `stack stop --keep-infrastructure --dry-run` çıktısında `coldGateway: true` ayarlar ve bağımsız envanter onayının yanı sıra açık bir `--review <digest>` gerektirir; `retainedGatewaySha256` değerini kaydeder). `--revalidate` ve `--retained-stop` birbirini dışlar ve `--retained-stop` küçük harfli bir v4 UUID olmalıdır. Tutulan her konteyner kimliğini, başlangıç zamanını ve Lua özetini (hash) kontrol edin. `--review <digest>` eklerken aynı commit'leri ve durdurma UUID'sini koruyun. Önizleme ve onay `savedStart: null` ve `launch: "separate-review-required"` bildirir. Uygulamalar durdurulmuş olarak kalır. Ağ geçidi alındısı bir SDK, yedekleme veya veritabanı migrasyonu için yetki vermez.

### Korunan altyapı ile yeniden başlatma {#restart-with-preserved-infrastructure}

Tutulan bir sürüm için, yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenmiş durdurmanın ardından, döndürülen özeti (digest) tam olarak o başlatma için kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması sürüm kabulünü ve yerel altyapı kanıtlarını yeniden denetler.
Sağlama (provisioning), kurulum, migrasyonlar, statik yüklemeler ve ortam
sağlamayı atlar; bir uyuşmazlık başlatmayı reddeder. Çalışma zamanı veya
kurulu yol değişikliği önceki özeti geçersiz kılarak yeni bir inceleme gerektirebilir.

`stack stop --keep-infrastructure` kalıcı olarak koruma politikasını seçer.
Düz bir başlatma veya otomatik başlatma bunu sessizce mutabakat (reconciliation)
ile değiştiremez. Açık `--infrastructure reconcile`, ayrı olarak incelenen bir
sağlama, kurulum ve migrasyon işlemidir. Sorumluluk sınırı için bkz.
[altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console'da **Stacks → Diagnose** altında görünür. JSON çıktısı
`checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred`
kapsamını içerir. Çıkış kodu `0` ön koşul kontrollerinin (olası planlı
oluşturma/indirmelerle birlikte) geçtiği; `1` engelleyicilerin bulunduğu; `2`
kanıtların eksik olduğu veya isteğin başarısız olduğu anlamına gelir. Başarılı
bir ön koşul kontrolü veritabanı migrasyonlarını veya uygulama başlatmasını
sertifikalandırmaz. Herhangi bir sağlama veya migrasyon gerçekleştirilmez.

Yerel Docker kontrolleri; bildirilen konteyner sahipliğini, belirtim
değişikliklerini, sağlığı, imaj ve adlandırılmış birim (named-volume)
kullanılabilirliğini, bind mount bağlamalarını ve ana bilgisayar port
çakışmalarını içerir. Uzak hedef ana bilgisayar kontrolleri açıkça eksik kalır;
`infra inspect` ve `node check` tamamlayıcı kanıtlar sağlar. Proje yapılandırması
daemon'ın yüklü yapılandırmasıdır; proje yapılandırma dosyalarını düzenledikten
sonra daemon'ı yeniden yükleyin.

### Durdurulmuş bir yığını incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Neyi belirler |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Nitelikli derleme makinesinde taşınabilir dağıtım bildirimlerini yakalar. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana bilgisayar yapılandırmasını ve birim özetlerini (digests) okur. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu özel bir yapılandırmayı tasdik eder (attest) ve Linux alıcısında kısa ömürlü pasif bir kurulumu yetkilendirir. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini kullanarak incelenmiş ana bilgisayar yapılandırmalarını kurar. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış parmak izlerini kullanarak verilen Monero ana ağ (mainnet) alt adreslerini bir cüzdana karşı kontrol eder. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Durdurulmuş bir yığının sürümünü ve alıcısını inceler. Döndürülen özetin `--review` parametresine geçilmesi bu yerleşimi kaydeder (onay işlemi `stack confirm-start --journal-run <ids...>` ile başlatılır). |

Bir yerleşim kararı hedefi tanımlar. Başlatma sonrasında çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch` tek bir uygulama için kaynak gözlemini yönetir. Kaydını incelemek için `omnitron watch status <app>` (mevcut olduğunda `Source build <state> · attempt <N> · accepted <N|none>` çıktısını verir), süreç çalışırken bekletmek için `omnitron watch suspend <app>` ve gelecekteki değişiklikler için bu kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` komutlarını kullanın.

Bu komutlar bir `[app]` argümanı kabul eder. Uygulama belirtilmezse yönetilen **tüm** uygulamalar üzerinde çalışırlar.

`start`, `stop` ve `restart` yalnızca metin çıktısı üretir ve bir işlemi başlatmadan önce `--json` ile `OMNITRON_OUTPUT=json` seçeneklerini reddeder. Ortaya çıkan uygulama durumunu yapılandırılmış biçimde gözlemlemek için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Çalışan daemon üzerinden adlandırılmış bir uygulamayı başlatır. Filo genelinde bir başlatma işlemi, durdurulmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçilen uygulamaları durdurur. Zorla durdurma isteği göndermek için `--force` parametresini geçin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Adlandırılmış bir bootstrap uygulaması için denetlenen alt süreçleri sırayla yeniden yükler; ilk alt süreç hatasında, kimlik değişikliğinde veya 30 saniyelik sağlık zaman aşımında durur. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam bir yeniden başlatma tetikler. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam bir uygulama adı kullanın. Mevcut bir uygulama, bir proje yeniden yüklemesinden sonra da dahil olmak üzere kayıtlı başlatma tanımını kullanır. İki yığın tarafından paylaşılan kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tanıtıcı eksik olduğunda `start` ve `restart`, eşleşen projesinden ve yığınından bir bildirimi kabul eder. Adlandırılmış bir başlatma işlemi daemon'a ulaşamazsa hatayla sonlanır. Daemon'ı `omnitron up` ile başlatmak, yapılandırılmış yığınlarını da başlatabilir. Yönetilen her uygulamaya hitap etmek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. Kullanılamayan daemon mesajı veya kesilen bir bağlantı sonrasında körü körüne yeniden denemek yerine, gözlemlenen uygulama durumunu her zaman `omnitron list --json` ile doğrulayın. Daemon'ı açıkça kapatmak için `omnitron down` kullanın.

Adlandırılmış bir `stop` komutu geçerli süreç grubunu kontrol eder; etkin bir yığında bir uygulamanın hariç tutulmasını kalıcı hale **getirmez**. Sonraki bir yığın başlatma veya önyükleme kurtarma işlemi o uygulamayı yeniden başlatabilir. Başarılı bir durdurma alındı bilgisini, bir portun veya iş yükü kimliğinin yerine geçecek bir bileşen için kullanılabilir kalacağının garantisi olarak kullanmayın. `stack stop`, **tüm yığın** için kalıcı niyeti kaydeder; kardeşleri aktif kalırken tek bir uygulamayı hariç tutmanın yerini tutmaz. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) daha alt düzeyde bir yalıtım sağlar, ancak genel uygulama bazlı yaşam döngüsü henüz bu garantiyi sunmaz.

## Bilgi {#information}

| Komut | Etki |
| ------- | ------ |
| `omnitron list` (takma ad `ls`) | Her uygulama için bir satır, ardından her topoloji süreci için bir satır |
| `omnitron status` | Daemon genelinde özet (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenmiş ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç şablonu yazar. Mevcut bir yapılandırmanın üzerine yazmak onay veya açıkça `--force` gerektirir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için çerçeve bildirimlerini ve yapılandırmayı önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` çıkış durumuyla sonlanır. Etkileşimsiz değiştirme `--force` gerektirir. Omnitron 0.4.15'ten itibaren `--automation`, `--database` ve `--service` seçenekleri yeni bir [proje başlangıç şablonu](./projects.md#choose-a-project) için bağımsız yetenekleri seçer. Mevcut çalışma alanları için [kayıt rehberini](./projects.md#bring-an-existing-project) izleyin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır, uygulamanın süreç topolojisindeki bir girdidir ve sütunlarından ikisi tek bir sayının ifade edemeyeceği bir bilgi verir.

Bir havuz girdisi — `instances > 1` bildiren bir girdi — birden fazla süreç çalıştırır ve satır bunlardan birinin pid'ini yazdırır; bu nedenle canlı çalışan sayısını da yazdırır: `transform (worker) ×2`. Bu sayı topolojinin bildirdiğinden saptığında sarı renkte `×1/2` olarak gösterilir; `doctor` aynı sapmayı bir bulgu olarak raporlar.

`RST`, o satırın yeniden başlatmalarını sayan bir mekanizma olmadığında `0` değil `-` gösterir. Denetleyici alt süreç başına bir yeniden başlatma sayacı tutar ve bir havuz bir denetleyici alt süreci değildir; bu nedenle bir havuz satırı için doğru yanıt bunun izlenmediğidir. `0` yazması, "hiç yeniden başlatılmadı" ile "sayılmadı" durumlarının aynı görünmesine yol açardı.

`UPTIME`, satırın pid'ini yazdırdığı sürecin çalışma süresidir — uygulamanın değil. Bir haftadır ayakta olan bir uygulama altında bir saat önce yeniden başlatılan bir alt süreç bir saat olarak görünür.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Komut, Console **System** ile aynı sınırlandırılmış toplayıcıları kullanır. Adlandırılmış bir düğüm, kimliği doğrulanmış ağ örgüsü üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, tamlığı ve eksiksiz anlık görüntüyü içerir. Toplayıcı bazındaki hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; erişilemeyen, bayat veya kısmi bir okumayı ya da saatleri çok ileride olan bir ana bilgisayarı gösterir. JSON yine de başarılı olan her ölçümü içerir.

Bir yığın başlatma işlemi de sonucunu JSON olarak sunar. `outcome: "confirmed"` için çalışan bir yığın, bildirilen her uygulamanın çevrimiçi olması ve eksik altyapı ya da düğüm bulunmaması gerekir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Yerleşik mod, bağımsız sahip ve arka uç koruyucu servisleri kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip hatası sınırları için [arka uç değişimi](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri takip eder. Daemon'ın kendi günlüğünü okumak için `[app]` argümanını atlayın.

| Seçenek | Etki |
| ------ | ------ |
| `-f, --follow` | Yeni girdileri canlı akışla gösterir |
| `-n, --lines <N>` | Son N girdiyi gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için minimum önem düzeyi. Tam eşleşme için `unknown` veya uygulama tanımlı bir düzey kullanın. |
| `-g, --grep <pattern>` | Mesaj düzenli ifadesine (regex) göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışıyken otomatik geri dönüş) |
| `--status` | Yerel yakalama, kalıcı kuyruk ve veritabanı işleme durumunu gösterir |
| `--node <name-or-id>` | Kayıtlı bir uzak düğümden çoğaltılmış kayıtları okur; hiçbir zaman yerel dosyalara geri dönmez |

Üretim tanılaması için tam uygulama tanıtıcısını kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik önekini çözümler ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file` birbirini dışlar. Yerel makine için `--node` seçeneğini atlayın. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Süreç başına canlı durum, CPU, RSS bellek ve yeniden başlatma sayılarını gösteren etkileşimli terminal panosu. Çıkmak için `q` tuşuna basın; `--json` seçeneğini reddeder.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden elde edilen bileşik daemon ve uygulama sağlık raporu. Tam daemon özeti için `[app]` argümanını atlayın; `--json` seçeneğini destekler ve genel durum bozulmuş veya sağlıksız olduğunda sıfırdan farklı bir çıkış koduyla sonlanır.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Geçerli CPU, bellek, gecikme, RPC sayaçları ve metrik depolama onayının (`storage.status`) anlık görüntüsü. `--json` seçeneğini destekler.

| Seçenek | Etki |
| --- | --- |
| `--local-postgres-waits` | Yerel kontrol düzlemi PostgreSQL profilini kullanarak toplu beklemeleri, tablo sayaçlarını, veritabanının tamamı için `databaseBytes` değerini, ilişki boyutlarını (`metrics_samples`, `logs`, `sync_ingested`) ve `metrics_samples` indeks boyutlarını/taramalarını inceler |

### `omnitron telemetry reset` {#telemetry-reset}

Yöneticiler, CLI veya Console üzerinden metrikleri ve operasyonel günlükleri ayrı ayrı sıfırlayabilir.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Yöneticiler seçilen geçmişin boyutunu `--dry-run` (varsayılan) ile önizleyebilir. `--scope` seçeneği `metrics`, `logs` veya `both` değerlerini kabul eder. `--review` ve `--receipt` küçük harfli bir v4 UUID gerektirir ve birbirleriyle ya da `--dry-run` ile birlikte kullanılamaz; yinelenen `--scope`, `--review` veya `--receipt` bayrakları ile fazla konumsal argümanlar reddedilir. Sıfırlama işlemi, senkronize edilmiş kopyalar dahil olmak üzere denetleyicinin PostgreSQL veritabanındaki (`public.metrics_samples` ve/veya `public.logs`) tüm uygulamalar için bu geçmişi kalıcı olarak siler. Denetim kayıtları, senkronizasyon alındıları, günlük dosyaları, yedekler ve uzak veritabanları bozulmadan kalır. Kuyruktaki veya yeni girdiler sıfırlamadan sonra görünebilir.

İki dakika içinde aynı oturum ve kapsamda `--review <uuid>` ile bir kez onaylayın. Başlatma öncesi doğrulama hataları `outcome: "not-started"` raporlar. Onay yanıtı kaybolursa CLI `1` çıkış durumuyla sonlanır ve `{ scope, outcome: "unknown", receiptCommand }` döndürür; sıfırlamayı tekrarlamak yerine aynı kapsamla `--receipt <uuid>` seçeneğini inceleyin.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, beyan edilen hazırlık durumunu ve HTTP/TCP erişilebilirliğini denetler. Canlı bir süreç veya HTTP 200 yanıtı, başarısız olmuş bir uygulama denetimini geçersiz kılamaz. Uygulama adı belirtilmezse her yerel uygulamayı ve beyan edilen yığın altyapısını içerir.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` kullanın. Herhangi bir denetim bozulmuş veya sağlıksız olduğunda hem insan tarafından okunabilir hem de JSON modları 1 çıkış durumuyla sonlanır; JSON çıktısı tekil denetimleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Henüz kayıt defterinde izlenmeyen Omnitron tarafından yönetilen süreçleri ve konteynerleri ortaya çıkarmak için yerel Docker konteynerlerini ve kayıtlı SSH ana bilgisayarlarını `OmnitronDiscovery.scanAll` aracılığıyla tarar. Mevcut bir filoyu devralırken kullanışlıdır.

## Ölçekleme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında beyan edilmiş bir süreç havuzunu yeniden boyutlandırır. Süreç adı zorunludur; klasik uygulamalar ve tekil süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tam sayı olmalıdır. Sabit bir havuz, 1 ile yapılandırılan `maxInstances` değeri (maksimum yapılandırılmamışsa beyan edilen boyut) arasındaki değerleri kabul eder. Otomatik bir havuz, beyan edilen başlangıç boyutunu minimum olarak korur ve yapılandırılan maksimum değeri veya belirtilmemişse başlangıç boyutunun dört katını kullanır.

Bu işlem, yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını yeniden yazmaz; yeniden başlatma beyan edilen boyutu geri yükler ve otomatik ölçekleme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını raporlar. Ajanlar için `omnitron --json scale <app> <count> --process <name>` komutu isteği, gözlemi ve `lifetime: "until-restart"` alanını döndürür. İletilen bir istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa, yeniden denemeden önce o havuzu inceleyin.

Sahibin `processPoolResize@1` yeteneğini duyurması gerekir. Daha eski bir sahip, uygulamayı değiştirmeden isteği reddeder. Yalnızca arka ucu güncellemek, çalışan bir sahibe bu yeteneği eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulum üzerinde tek bir tarama yapar; sorunları, onları
tanımlayan kanıtlarla ve çözen komutla birlikte raporlar.

Veritabanını daemon üzerinden değil doğrudan okur; çünkü şeması
kaybolmuş bir daemon bile RPC çağrılarına sorunsuz yanıt vermeye
devam eder.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar;
dolayısıyla bu tablo, çıktının kullandığı listeyle aynıdır:

| Alan | Ne inceler |
| ---- | ---------- |
| `daemon` | Yanıt verip vermediğini, ne kadar hızlı yanıt verdiğini, yakın zamanda yeniden başlatılıp başlatılmadığını ve metrikleri toplayıp toplamadığını |
| `app` | Yönetilen uygulamaları ve alt süreçlerini, ayrıca bildirdikleri portlar ile yanıt verdikleri portları |
| `disk` | Örnek dosya sistemindeki boş alanı ve Linux RAID veya NVMe sağlığını. [Bir depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerlerini, yerel yoklama güncelliğini (`infra.health-probe`), depolama/MinIO kapasite marjlarını ve iş politikası kapsamını (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), yayımlanan portlarını ve yığından ayrılmış konteynerleri |
| `db` | Erişilebilirliği, daemon'ın ihtiyaç duyduğu tabloları, bekleyen migration'ları ve `public.logs` ile `public.metrics_samples` tablolarındaki boyut/şişmeyi (en eski satır yaşını ve `omnitron telemetry reset --scope <metrics\|logs> --dry-run` önizlemesi için yönlendirmeyi içerir) |
| `build` | Derleme çıktısından daha yeni olan kaynak dosyaları, hiç derlenmemiş kaynakları ve çalıştırdığı derlemeden daha eski bir daemon'ı |
| `webapp` | Konsolun sunulup sunulmadığını ve proxy'sinin daemon'a ulaşıp ulaşmadığını |
| `logs` | Günün hatalarına tek bir mesajın hakim olup olmadığını; tek bir mesaj hakim değilken tekrarların baskın olup olmadığını; satırların iki kez saklanıp saklanmadığını; bir işlemin sınırsızca yeniden denenip denenmediğini |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek olan etkin uyarı kurallarını |
| `metrics` | Herhangi bir CPU veya bellek ölçümünün ulaşıp ulaşmadığını |
| `project` | Kayıtlı her projenin yapılandırmasını (daemon'dan almak yerine doğrudan dosyadan okur) |
| `auth` | Kimlik bilgisi olmadan hangi RPC yöntemlerinin yanıt verdiğini ve daemon'a bu ana makine dışından erişilip erişilemediğini |
| `doctor` | Kendi başına başarısız olan bir denetimi; böylece hiçbir boşluk sessizce gözden kaçmaz |

| Seçenek | Etki |
| ------- | ---- |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |
| `--volumes-only` | Bağlı birimleri isteğe bağlı olarak inceler (soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplanır; `capacityVaries` durumunu algılar) |
| `--compare-volumes <file>` | Mevcut bağlı birim gözlemlerini kaydedilmiş bir `--volumes-only` JSON anlık görüntüsüyle karşılaştırır |
| `--storage-job <file>` | Yerel bir `StorageJobPolicy` JSON dosyasını (`<= 128 KiB`, çağıran kişiye ait, bağlantı/grup/genel yazma izni olmayan; `--compare-volumes` ile birlikte kullanılamaz) alan ayırmadan veya yazmayı doğrulamadan `OmnitronInfra.observeStorage()` ile karşılaştırır (`data.jobCoverage`, `writeVerified: false`, eksik kapsam durumunda `infra.storage-job` bulgusu) |

Herhangi bir bulgunun önem derecesi `error` olduğunda çıkış kodu `1` olur;
bu sayede CI kapısı olarak kullanılabilir.

**"Sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir denetim,
çalıştırılıp hiçbir şey bulamayan bir denetimden ayrı olarak raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı kendisiyle birlikte beş denetimi, yanıt
vermeyen bir daemon ise yedi denetimi devre dışı bırakır. O bölüm olmadan,
sessiz bir boşluk ile temiz bir sonuç birebir aynı çıktıyı verir; oysa
operatörü zıt yönlere yönlendirirler.

`--json` çıktısında aynı ayrım iki alanla gösterilir:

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
incelendi" demektir. Yalnızca `ok` alanını okuyan bir kapı, sağlıklı bir
kurulumu incelenmemiş bir kurulumdan ayırt edemez.

Bulgular kararlı bir `id` taşır — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` vb. Bir `skipped` girdisi, denetimin
raporlayacağı `id` adını veya birden fazla bulgu bildiren bir denetim söz
konusuysa `prefix.*` biçimindeki öneki belirtir.

`project.config-unloadable` bulgusunu ihtiyacınız olmadan önce bilmekte
fayda var: daemon, yükleyemediği bir yapılandırmayla hiç uygulama olmadan
başlamak yerine başlamayı reddeder; dolayısıyla bu bulgu, o projenin
dizininde başarısız olan bir `omnitron up` komutunun size söyleyeceği şeyin
aynısıdır. Denetim, daemon'a sormak yerine dosyaları doğrudan okur; çünkü
saatler önce yüklediği bir yapılandırmayı tutan daemon, dosyanın o zamandan
beri düzenlenip düzenlenmediğini bilemez.

### `omnitron storage roots` {#omnitron-storage-roots}

İsteğe bağlı denetleyici depolama toplu rezervasyonları
(`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve
`OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden başlatılabilir) için örneğe
özgü yerel dosya sistemi kimliklerini (`device` + `inode`) önizleyin veya
kaydedin:

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Doğrudan yerel ana makineyi hedeflemek için `--native` ekleyin. Sanal
kökleri yapılandırılmış yönetilen bir ana daemon'da bu kökler ayrıca
[denetleyici metrikleri rezerv korumasını](./observability.md#virtual-host-reserve-protection)
da etkinleştirir. Bkz. [Depolama kökleri ve toplu rezervasyonlar](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derin tanılama — dışa açılan servisler, bellek
dökümü, bekleyen istekler.

| Seçenek | Etki |
| ------- | ---- |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafiğini oluşturur |
| `--format <mermaid|dot|json>` | Grafik biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafiği tek bir token ve kapanışı (closure) ile sınırlar |
| `--direction <ancestors|descendants|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulamada bir RPC yöntemini çağırın:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON gibi göründüğünde JSON olarak, aksi halde metin (string)
olarak ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulama için çözümlenmiş ortam değişkenlerini (proje, yığın ve uygulama
bazlı geçersiz kılmalar birleştirildikten sonra) gizli değerler varsayılan
olarak sansürlenmiş şekilde gösterir. `--json` seçeneğini destekler.

| Seçenek | Etki |
| ------- | ---- |
| `--reveal` | Gizli değerleri açık metin olarak gösterir (yalnızca `admin`; `OmnitronDaemon.revealEnv` çağrısını yapar ve denetim izine bir kayıt ekler) |

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç denetimlerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ----- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Bir uzak düğüm kaydeder (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı siler |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias\|uuid> [--health]` | Takma ad veya tam kayıtlı düğüm UUID'si ile çalışan rolleri, sahip gözlemlerini ve uygulama süreçlerini inceler (sınırlı hata kodlarıyla birlikte güncel daemon/uygulama sağlığını dahil etmek için `--health` geçirin) |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde toplama yapar.

| Komut | Etki |
| ----- | ---- |
| `omnitron fleet status` | Filo genelinde durum |
| `omnitron fleet health` | Filo genelinde sağlık durumu |
| `omnitron fleet metrics` | Filo genelinde toplanmış metrikler |
| `omnitron fleet list` | Filo üyelerini heartbeat güncelliği ve etkin yerleştirme kilidi revizyonlarıyla listeler |
| `omnitron fleet drain <member-id> [--apply]` | Tam uç nokta yerleştirme kilidini önizler (varsayılan) veya uygular; çalışan süreçler ayakta kalır |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Üyenin güncel bir heartbeat'i (`<= 30s`) ve eşleşen revizyonu olduğunda yerleştirme kilidini önizler veya kaldırır |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Çevrimdışı bir üyedeki yerleştirme kilidini önizler veya kaldırır ve üyeyi çevrimdışı olarak işaretler (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Daha önce yayımlanmış bir yerel statik varlık havuzunu sabitlenmiş istek ve alındı baytlarına göre doğrular |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | İş yüklerini durdurmadan doğrudan bir Linux sistem geçişini ve kaydedilmiş geri alma önyükleme önizlemesini gözlemler |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Bir Linux sistem geçişini yönetir veya inceler (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external`, denenmemiş bir schema-5 planında bağımsız olarak tamamlanmış doğrudan kurulumu uzlaştırmak için ana makinenin kabul edilmiş `runtime update status --journal` alındı özetinden `--review <sha256>` gerektirir |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Değişim başlatmadan doğrulanmış bağımsız bir operatör aracılığıyla onaylanmamış bir doğrudan Linux hazırlığını mühürler |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Mühürlenmiş korunmuş yığın başlatma seçiminin tek kullanımlık yenilemesini bağımsız bir yenileme operatörü aracılığıyla inceler, bir kez uygular veya gözlemler |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Bağımsız olarak kurulmuş bir denetçi kullanarak çözümlenmemiş bir pasif alıcı kurulumunu tamamlar veya inceler |
| `omnitron fleet rollout user-enrollment <file>` | Bir `userDeploymentPolicy` oluşturmadan önce kayıtlı bir Linux kullanıcı yöneticisini salt okunur olarak inceler |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Etkinleştirme yapmadan, incelenmiş bir Linux kullanıcı yöneticisi operatör arşivini yerleştirir veya inceler |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Kayıtlı bir Linux kullanıcı yöneticisini gözlemler ve ayrı onay için bir plan döndürür |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | İncelenmiş bir kullanıcı yöneticisi planını uygulamadan kayıtlı alıcısına teslim eder |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Tam olarak onaylanmış kullanıcı yöneticisi komutunu bir kez çalıştırır (`execute`) veya gözlemler (`observe`) |

Kayıtlı bir Linux sistemi için [teslimat ve geçiş](./cluster.md#linux-system-delivery) bölümünü izleyin.
Uygulama varlıkları için bkz. [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway).

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ----- | ---- |
| `omnitron cluster status` | Onaylanmış yetki, neden, kira güncelliği, epoch ve alıcıyla sınırlanmış işlemler. `--json` seçeneğini destekler |
| `omnitron cluster step-down` | Yönetici olarak mevcut kirayı serbest bırakır |

Küme işlemleri, daemon yapılandırmasında `cluster.enabled: true`
ayarını gerektirir.

## Gizli Veriler (durağan halde şifrelenmiş) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ------- | ------ |
| `omnitron secret set <key>` | Gizli terminal girdisi veya stdin kullanarak bir gizli veriyi sakla |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girdisi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli veriyi oku |
| `omnitron secret list` | Tüm anahtarları listele (değerler gizlenir) |
| `omnitron secret delete <key>` | Bir gizli veriyi sil |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [sınırlı JSON-RPC sağlık kontrolleri](./infrastructure.md#bounded-jsonrpc-probes) için tek bir kasa JSON gizli verisinden (`{ "user", "password" }`) `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` dosyasını (`0700` içinde `0600`) atomik olarak oluştur veya döndür |

`secret sync-probe-netrc` seçili etkin yerel denetleyiciye bağlanır, bir kasa
okuması gerçekleştirir, `<name>` değerini (`^[a-z0-9][a-z0-9_-]{0,62}$`) ve
yazdırılabilir ASCII kimlik bilgisi belirteçlerini (`user` içinde `"`, `#`, `\` ve
`:` karakterlerini reddederek) doğrular, eşzamanlı yazıcıları `0700` izinli bir
`.{name}.pending` hazırlık dizini üzerinden sıraya koyar, dosyaya ve üst dizine
`fsync` uygular ve `health.netrc` dosyasını atomik olarak yerine yeniden
adlandırır. Sembolik bağlantıları, sabit bağlantıları, yönetilmeyen dosyaları,
hatalı modları/UID'leri veya > 4096 bayt boyutunu reddeder; yarıda kesilen bir
yazıcı, operatör çıkışı doğrulayıp hazırlık dizinini temizleyene kadar yeni
senkronizasyonları engelleyen `.{name}.pending` dizinini bırakır. Dosyayı
doğrudan bağlamak yerine üst dizini konteynere salt okunur olarak bağlayın.

Arka plan servisi, SQLite durum deposunda şifrelenmiş bir zarf saklar; eski
`~/.omnitron/secrets.enc` dosyası yalnızca eski bir geçiş kaynağıdır. Çalışan
bir arka plan servisi kasaya yapılan yazma işlemlerinin sahibidir. Reddedilen bir
RPC yazma işlemi hiçbir zaman dosyalarını değiştirmeye geri düşmez.

Değeri terminalde yankılanmadan girmek için değeri atlayın veya stdin üzerinden
güvenli bir kaynaktan besleyin. Girdi 64 KiB ile sınırlıdır; sondaki bir adet LF
veya CRLF kaldırılır. Boş girdi ve çakışan konumsal/`--stdin` kaynakları
reddedilir. Konumsal değerler uyumlu olmaya devam eder, ancak kabuk geçmişi ve
işlem argümanları bunları açığa çıkarabileceği için bir uyarı verir. `secret get`
değeri kasıtlı olarak yazdırır; yalnızca bu çıktı amaçlandığında kullanın.

Referansları proje yapılandırmasında tutun; örneğin
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referanslar
değeri hangi uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak
dosyalara, önyüz paketlerine veya komut argümanlarına koymayın. Durağan halde
şifreleme; kasa parolasını, durum yedeklerini ve ana bilgisayar hesabını koruma
ihtiyacını ortadan kaldırmaz.

Uzak dağıtım, kimlik bilgilerini komut argümanlarına gömmek yerine çözümlenmiş
yapılandırmayı ve geçiş ortamını Xec'in SSH stdin kanalı üzerinden gönderir.
Mevcut dağıtım kiralaması bu işlemleri hâlâ sınırlandırır. Düğüm yapılandırması,
uygulamaların denetleyiciden bağımsız olarak yeniden başlatılabilmesi için özel
dosyalarda (0600) somutlaştırılır; o ana bilgisayarın bir yöneticisi bu dosyayı
okuyabilir. Geçiş çıktısı ortak tanılama gizleyicisini kullanır, ancak
uygulamaların yine de gizli değerleri doğrudan yazdırmaktan kaçınması gerekir.
Başarısız olan veya kesintiye uğrayan geçişler otomatik olarak yeniden denenmez:
tekrar çalıştırıp çalıştırmamaya karar vermeden önce kayıt defterlerini inceleyin.

## Dağıtım {#deployment}

### Proje dağıtımı — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` ya kayıtlı tek adımlı bir dağıtım ardışık düzenini
(`OMNITRON_DEPLOYMENT_TARGET` değerine göre denetlenir — bkz.
[Dağıtım makbuzunu doğrulama](./releases.md#deployment-target)) ya da yerel,
gözden geçirilmiş, değiştirilemez bir sürüm değişimini çalıştırır:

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
önceki kimlikle aynı gözden geçirilmiş iş akışını kullanır. Yerel bir yığın
için bkz. [Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack).

`omnitron deploy app` ve `omnitron rollback` korunan ret komutlarıdır: eski
uygulama bazlı yolları ne istenen bir sürümü kurabildiği ne de daha önceki bir
yapıtı geri yükleyebildiği için uygulamaları değiştirmeden sıfır olmayan bir
çıkış koduyla sonlanırlar. İlgili RPC mutasyonları da veritabanı veya işlem
değişikliklerinden önce reddeder.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapıtını göndermeden veya başlatmadan derleyin. Kaynak commit'leri,
bildirimler ve geçitlerle bir sürüm derlemek için `omnitron release build` kullanın.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Bu makinedeki her Tor konteyneri için Tor gizli servis onion adreslerini
gösterin veya tek bir `[project]` ve `[stack]` ile daraltın. Genel `--json`
seçeneğini destekler.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Altyapı {#infrastructure}

Her uygulamanın `omnitronConfig.infrastructure` ayarına göre sağlanan altyapı
konteynerlerini (Postgres / Redis / MinIO / özel) yönetin.

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapı servislerini sağla ve başlat |
| `omnitron infra down` | Geçerli bağımsız yapılandırmaya ait konteynerleri kaldır ve birimlerini koru. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana bilgisayarı incele veya kayıtlı bir yığını çözümleyerek yerel konteynerlerini ya da düğüm bazlı uzak gözlemlerini göster. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüle |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu aç veya bir kez SQL çalıştır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu aç veya seçilen veritabanında bir Redis komutu çalıştır. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` ile kayıtlı yığın sahibi (`OmnitronProject`) üzerinden geçişleri gözden geçir (`--dry-run`), yürüt (`--keep-infrastructure` ile uygulamaları durdurduktan sonra `--review` + `--request-id`) veya incele (`--status`); program bazlı kayıt defterleriyle hazırlanmış yerel sürüm geçişleri için `--release <id> --ledger <file>` ekle. Bağımsız bir ekosistemde `--stack` olmadan, çalışma alanı `pnpm run migrate` betiklerini bağımlılık sırasına göre çalıştır. Bkz. [Veritabanı geçişleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahip olunan konteynerleri mevcut birimlerini kullanarak yeniden oluştur. |

Doğrudan altyapı mutasyonları bağımsız bir kurulum gerektirir. Adlandırılmış yığınlar tanımlayan projeler için konteynerleri sağlamak veya kaldırmak amacıyla proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü aracılığıyla kabul gerektirir. Doğrudan konteyner işlemleri sahipliği doğrular ve kaldırmadan önce gözlemlenen Docker kimliğini kullanır.

## Ardışık Düzenler (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafiğini çevrimdışı doğrula |
| `omnitron pipeline list` | Tüm ardışık düzenleri listele |
| `omnitron pipeline show <id>` | Tek bir tanımı ve geçerli revizyonunu incele |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluştur veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştir |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Kararlı, gözden geçirilmiş bir isteği yürütmeden kalıcı olarak kaydet |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Hazırlanmış bir isteği bir kez sahiplen ve başlat |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tamamlanan işi yeniden oynatmadan gözden geçirilmiş bir kontrol noktasından devam et |
| `omnitron pipeline reconcile <runId>` | Yeni iş göndermeden uzak başlatma makbuzlarını incele |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Geçerli revizyonu oku ve yürütme için gönder |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Adımları, denemeleri, durumu, adım bazlı `· remote command <unconfirmed\|completed>` sonucunu, `cancelling`/`cancelled`/`interrupted` çalıştırmalardaki uzak iş uyarılarını, saklanan çıktıyı ve isteğe bağlı kabuk makbuzu doğrulamasını incele |
| `omnitron pipeline cancel <runId>` | İptal iste ve sahip olunan yürütmeyi bekle (yeniden denemeden önce uzak işi doğrulama uyarısı verir; `status` yazdırır ve `unconfirmed` adımlar hakkında uyarır; kayıp veya başarısız bir RPC yanıtında `getRunStatus` okur ve `1` çıkış koduyla `{ runId, outcome: 'unconfirmed', observedStatus }` yayar) |

Tüm ardışık düzen RPC yöntemleri `admin` gerektirir. Parametreler kaynak yerine koyma değil, veridir. Başarısız olan, iptal edilen ve kesintiye uğrayan çalıştırmalar sıfır olmayan bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışı için bkz. [Xec otomasyonu](./automation.md).

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Tek bir veritabanını veya argüman verilmediğinde yerel olarak sağlanmış her yığın veritabanını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Tek bir bucket'ın mevcut nesne içeriklerini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Tek bir yığının onion kimliğini yakalar |
| `omnitron backup full` | Bu ana bilgisayardaki yığın veritabanlarını, bildirilen MinIO bucket'larını, Tor anahtarlarını ve daemon durumunu tarar |
| `omnitron backup list` | Yedekleri kimlik (ID), yığın, hedef ve bucket bilgileriyle listeler |
| `omnitron backup restore <id>` | Kaydedilen kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Tek bir veritabanını, `all` veritabanlarını veya `full` geçişini zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, son sonuçlarını ve sonraki çalışma zamanını gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Tek bir yerel veritabanını yinelenen bir `all` veya `full` geçişinin dışında tutmak için, zamanlamasının sahibi olan daemon üzerinde bir
[zamanlanmış veritabanı hariç tutması](./configuration.md#scheduled-database-exclusions)
yapılandırın. `omnitron backup schedules`, yalnızca manuel yedekleme için uygun olan veritabanlarını belirtir. JSON çıktısı, yüklenen `scheduledDatabaseExclusions` değerlerini ve her geçişin `excludedDatabases` listesini içerir. Manuel olarak çalıştırılan `omnitron backup create catalog/dev/cache` komutu ise seçili veritabanını yakalamaya devam eder.

Kaynak yedeklemeleri için proje ve yığını açıkça belirtin. Uygulama yazıcıları durdurulmuşken korunan altyapı adreslenebilir kalır. Daemon, kapsayıcı (container) sahipliğini doğrular ve değişmez kimliğini (ID) kullanır. Arşiv dizini projeyi, yığını ve bucket'ı kaydeder; geri yükleme işlemi, başka bir yığın seçmek yerine erişilemeyen bir kaynağı reddeder. Kaynak üst verisi (metadata) olmayan eski arşivler tam olarak bir uygun yerel hedef gerektirir. Eski nesne arşivleri `storage` bucket'ına işaret eder.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme işlemleri yönetici yetkisi gerektirir. CLI ve Console istemcileri `OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`,
`{ project, stack, kind: 'storage-objects', bucket }` veya
`{ project, stack, kind: 'tor-keys' }` parametrelerini kabul eder.

Bir `full` geçişi, bildirilmemiş bucket envanterleri ve hatalar dahil olmak üzere her hedefi bağımsız olarak raporlar. İsteği alan daemon üzerindeki sağlanmış (provisioned) kaynakları kapsar; uzak daemon'larla otomatik olarak iletişime geçmez. MinIO bucket envanteri, yığının bildirilen `buckets` tanımından gelir. Açık yapıt (artifact) yakalama işlemi, aynı sağlanmış servis üzerindeki başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme boru hattı (pipeline) üzerinden akışla aktarılır. Her işlem özel bir kimlik bilgisi dizinine sahiptir; kimlik bilgileri ana bilgisayar komut argümanlarında görünmez. Bir anlık görüntü (snapshot), yalnızca aktarım ve arşiv doğrulamasından sonra yayımlanır. Kopyalama sırasındaki envanter değişiklikleri, desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde çakışan adlar açık bir hataya yol açar.

Bu nesne arşivleri S3 sürüm geçmişini, politikaları, nesne üst verilerini veya etiketlerini değil, yalnızca mevcut baytları korur. Tam geçiş, servisler genelinde atomik bir anlık görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları duraklatın (quiesce). Geri yükleme işlemi arşivlenmiş anahtarların üzerine yazar, diğer anahtarlara dokunmaz ve mevcut bir bucket gerektirir. Geri yükleme kesintiye uğrarsa, yazıcıları devam ettirmeden önce hedefi uzlaştırın.

Veritabanı dökümleri (dump) özel bir hazırlık (staging) dosyası ve yerel süreç, sıkıştırma, dosya yazma ve yayımlama için tek bir son süre (deadline) kullanır. Varsayılan veritabanı aktarım bütçesi, döküm veya geri yükleme başına 30 dakikadır. Bunu [veritabanı yedekleme politikası](./configuration.md#database-backup-policy) bölümünde açıklandığı gibi her daemon üzerinde yapılandırın. Hedef yalnızca yeni olarak (exclusively) oluşturulur; mevcut bir dosyanın üzerine asla yazılmaz. Başarılı bir yayımlama onaylanmadan önce dosya içerikleri ve bulunduğu dizin senkronize edilir. Yayımlama veya dizinleme doğrulanamazsa, tamamlanmış hedef korunur ve hata mesajı dosyayı ve belirsizliği belirtir. İşlemi tekrarlamadan önce bu yolu ve yedekleme dizinini inceleyin.

Geçmiş `.meta.json` kayıtları, yalnızca SQLite dizini aynı kimliği ve üst veriyi kalıcı olarak doğruladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt veya başarısız dosya silme işlemi, daha sonra yeniden denenmek üzere kaynağı korur. Bu, dizini korur; bir arşivin uygulamasının verilerini geri yükleyebileceğini doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfırdan farklı (nonzero) bir CLI çıkış kodu döndürür. Geri yükleme ve zamanlama değişiklikleri açık bir onay gerektirir. Okuma komutları, eksik tanılama verilerini boş bir dizinden ayırt eder ve hiç yedek veya zamanlama bulunmadığında bile kapsanmayan yığınları göstermeye devam eder. Daha önce başarısız olmuş bir zamanlanmış geçiş, aksi durumda başarılı olan bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında etkin veritabanı aktarım bütçesini ve `databaseFreshness` bilgisini (`source: 'postgres-index'`; envantere alınmış yerel PostgreSQL veritabanlarını `withinSchedule`, `overdue`, `missing`, `unscheduled`, `excluded`, `unconfirmed` olarak bölümler ve ayrıca `omnitron backup list` içinde de yer alan `unreachableStacks` ile `inventoryIncomplete` alanlarını içerir) raporlar; `--json` aynı tanılama verilerini döndürür. Süresi dolmuş bir bütçe başarısız bir işlemdir, asla başarılı bir kısmi yedekleme değildir. PostgreSQL geri yüklemeleri kişisel `psql` başlangıç dosyalarını yoksayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de zaman aşımı hedefe zaten uygulanmış ifadeleri geri alır (rollback): geri yükleme tek bir işlem (transaction) değildir. Tekrar geri yükleme yapmaya veya başka bir yolla kurtarmaya karar vermeden önce yazıcıları durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin çıkış yapması, kapsayıcı içindeki komutunun durduğunu kanıtlamaz. Boru hattı, sonlandırma iddiasında bulunmak yerine çözümlenmemiş temizliği raporlar. Veritabanı bütçesi bu daemon üzerindeki her PostgreSQL dökümü veya geri yüklemesi için geçerlidir; S3 aktarımları ve Tor arşivlerinin ayrı sınırları vardır. Veritabanı başına geçersiz kılmalar ve doğrulanmış kapsayıcı içi exec sonlandırması uygulanmamıştır.

### Tek bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13 itibarıyla kullanılabilir.** Bu komutlar mevcut `OmnitronBackups` işlem sözleşmesini dışa açar. Denetleyiciyle (controller) aynı alındıları (receipt) kullanırlar; ayrı bir CLI iş kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` tamamlanmamış yedekleme ve geri yükleme denemelerini listeler. Tam bir UUID verildiğinde, sonlanma geçmişi dahil olmak üzere o denemeyi okur. İnceleme salt okunurdur. İptal ve uzlaştırma işlemleri bir yönetici ve incelenen tam revizyon numarasını gerektirir. Bayat (stale) bir revizyon, daha yeni bir revizyon alıp eylemi tekrarlamadan başarısız olur.

`reconcile` aynı yürütmeyi gözlemler; asla bir dökümü veya geri yüklemeyi tekrarlamaz. `cancel` ise sahiplerden (owner) bu denemeyi durdurmasını ister ve sınırlı onayını bekler. Başarılı bir uzlaştırma **başarısız** (**failed**) bir yedekleme döndürebilir: bu, bir arşivin oluşturulduğu anlamına değil, durdurulan yürütmenin doğrulandığı anlamına gelir. Tamamlanmamış veya bilinmeyen bir sonuç, sıfırdan farklı bir çıkış kodu ve JSON hatası içinde tam alındı ile birlikte `BACKUP_OUTCOME_UNCONFIRMED` döndürür. Gözden geçirilmemiş bir deneme kaynak talebini korur. Her iki komut da eksik bir arşivi yükseltmez veya oluşturulması onaylanmadığında bir kapsayıcı kimliği (ID) uydurmaz.

`982499fb` ile derlenmiş bir arka uçta (backend), süresi dolmuş bir veritabanı aktarımı `BACKUP_DEADLINE_EXCEEDED` kodunu taşır. Harekete geçmeden önce `state` alanını okuyun. Bir `failed` alındısı yürütmenin sona erdiğini doğrular. Bir `unknown` alındısı ise son sürenin dolduğunu ve yürütmenin hâlâ uzlaştırma gerektirdiğini ifade eder. İşlem UUID'si, alındıyı aktarım aşaması ve arşiv bayt sayısıyla birlikte daemon tanılamasına bağlar. Daha eski derlemelerde, bir alındı yalnızca `BACKUP_FAILED` bildirdiğinde eşleşen zamanlanmış geçişi veya daemon hatasını kontrol edin.

### Bilinmeyen bir yedeği gözden geçirme {#backup-unknown-review}

**Omnitron 0.4.13 itibarıyla kullanılabilir.** Yürütücü uzlaştırması bir veritabanı yedeğinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı olduğunu, başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeğe izin vermek için `omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut; kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve gözden geçirilen revizyonu orijinal alındıya kaydeder. Durumu `unknown` olarak kalır; tamamlanma kanıtı veya onaylanmış bir arşiv yoktur. Mevcut arşivler ve çözümlenmemiş hazırlık (staging) dosyaları bozulmadan kalır. Eski işlem kimliği yeniden çalışamaz. **Yeni** bir yedekleme kimliği veritabanını talep edebilir; ancak yerel (native) uzlaştırma eski yürütmenin durduğunu veya mevcut olmadığını doğrulayana kadar bu kaynak üzerindeki geri yükleme ve diğer etkiler engellenmiş kalır. Denetleyici, denemenin sahipliğini hâlâ elinde tutarken veya bir çalışma zamanı devri (runtime handoff) hazırlarken gözden geçirmeyi reddeder. `backup operations`, gözden geçirilmiş bilinmeyen denemeleri göstermeye devam eder.

Sıfır çıkış kodu yalnızca gözden geçirmenin işlendiğini (committed) doğrular. Kesintiye uğramış bir yanıtın ardından, kararı daha yeni bir revizyonla tekrarlamak yerine orijinal alındıyı inceleyin. İptal ve uzlaştırma kendi sonuç kontrollerini korur.

Bu RPC'den önceki bir denetleyici için `--offline`, aynı işlem günlüğünü (journal) kullanır. Yönetilen tüm servislerin normal yaşam döngüsü üzerinden durdurulmasını, kayıtlı sahibin temiz kapanışını ve yerel süreç kanıtını, ayrıca yedekleme gözden geçirmesini destekleyen bir çalışma zamanının seçilmiş olmasını gerektirir. Komut, servisleri kendisi **durdurmaz**. Bu yola başvurmadan önce bakım penceresini ve geri alma (rollback) planını hazırlayın; normal çevrimiçi komut, yetkin bir denetleyicide herhangi bir kapatma gerektirmez.

Bir gözden geçirme kaydedildikten sonra çalışma zamanı seçimi, arka uç değişimi ve kurtarma işlemleri, geçmişini ve geri yükleme kısıtlamasını koruyamayan bir denetleyiciyi reddeder. Uygulama sürümleri veya yürütme sahibi önceki sürümlerine dönse bile, geri alma işlemi uyumlu bir arka ucu korumalıdır. Bu bir kabul (admission) kararıdır, eksik yürütme alındısının onarımı değildir.

Zamanlamalar daemon yeniden başlatmaları arasında kalıcıdır; daemon kapalıyken çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama (retention) işlemleri arka uç devrini engeller. Hazırlık aşaması zamanlama kabulünü duraklatır ve iptal edilen bir devir, kalıcı zamanlamaları yeniden etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de sınırlandırır (fence). Arşiv kaldırma eşzamansızdır; bu nedenle büyük dosya silme işlemi RPC'yi veya nabız sinyallerini (heartbeat) durdurmaz. Tek bir arşivin geri yüklenmesi ve silinmesi sıralı (serialized) yürütülür; bağımsız arşivler bağımsız kalır. Bir silme işlemi, yalnızca dosyaları ve dizin girdisi kaldırıldıktan sonra onaylanır. Hata durumunda, yeniden denemeden önce bildirilen kimliği inceleyin: dizin tamamlanmamış temizliği korurken dosyalar zaten silinmiş olabilir. Listeleme işlemi bu silmeyi asla örtük olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir deployment'ı ölçeklendirir |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel / sanal makineleri kaydedin.
`remote daemons` yapısından farklıdır — düğümler, üzerinde daemon çalışabilen
veya çalışmayabilen SSH hedefleridir.

| Komut | Etki |
| ----- | ---- |
| `omnitron node list` (takma ad `ls`) | Kayıtlı düğümler ve son gözlemlenen bağlantı durumu. `--json`, `data.nodes` içinde tam kimlikleri döndürür. |
| `omnitron node add ...` | Bir düğüm kaydeder (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü günceller |
| `omnitron node remove <id>` (takma ad `rm`) | Bir düğümü kaldırır |
| `omnitron node check [id]` | Bağlantı denetimi (belirtilmezse tüm düğümler) |
| `omnitron node ssh-keys` | `~/.ssh/` dizinindeki kullanılabilir SSH anahtarlarını listeler |
| `omnitron node reconcile <node>` | Geçmişe dönük doğrulanmamış metrikleri inceler; yalnızca yönetici |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir worker üzerinden [işaretli bir test olayı](./observability.md#alert-drill) kuyruğa alır ve doğrular. Yönetici yetkisi gerektirir. |

Filo otomasyonu için `omnitron --json node list` komutunu kullanın. Her düğüm tam kimliğini, uç noktalarını, çalışma zamanını, etiketlerini ve en güncel durumunu içerir. Null bir durum, denetleyicinin henüz bir gözlemi olmadığı anlamına gelir. Aynı komut daha eski denetleyicilerle de çalışır.

Ham düğüm denetimi sonuçlarını yorumlayan tarayıcı ve CLI araçları,
`@omnitron-dev/omnitron/node-check` modülünden `omnitronFinding`, `NOT_RUNNING`,
`NOT_INSTALLED` ile `OmnitronCheck` / `OmnitronFinding` türlerini içe aktarabilir.
Bu modül her gözlemi `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
şeklinde sınıflandırır; böylece SSH zaman aşımları veya bozuk çıktılar hiçbir zaman
`not-installed` ya da `not-running` olarak yanlış yorumlanmaz.

SSH anahtarı kimlik doğrulaması için düğüm kayıt defteri bir dosya referansı veya şifrelenmiş bir özel anahtar saklar. Bir düğümü okurken veya düzenlerken satır içi bir anahtar için **Keep stored key** seçeneği gösterilir. Bir düğümün ana bilgisayarını, portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlangıç sırasında kasaya taşınır. Kasa kullanılamıyorsa orijinal kimlik bilgisi kurtarma amacıyla korunur ve denetleyici bekleyen geçişi bildirir.

`node reconcile`, `--restore` verilmediği sürece salt okunurdur. Saklanan kaynak
örneklerini orijinal zaman damgası, değer ve normalize edilmiş etiketler üzerinden
PostgreSQL ile karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler
Titan'ın kalıcı depolama işlemi aracılığıyla geri yüklenir. Kaynak, kanıtı yalnızca
bu işlem onaylandıktan sonra kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder;
bir sayfa en fazla 256 girdi ve 2 MiB içerir. JSON çıktısı sayıları, çözümlenmemiş
kaynak satırlarını ve bir `continuation` nesnesini içerir. Bunun `after`, `through`
ve `epoch` alanlarını `--after`, `--through` ve `--epoch` ile devam ettirin.
Başarısız bir onaydan sonra aynı imleci yeniden deneyin. Tamamlanmış bir onarımı
tekrarlamak yeni örnek oluşturmaz.

Kaynağın mutabakat protokolünü desteklemesi gerekir. Doğrulanmamış girdisi
olmayan daha eski bir düğüm işlem yapılmadı (no-op) yanıtı verir. Boşlukları
bulunan daha eski bir düğüm için uyumlu bir güncelleme veya gözden geçirilmiş bir
bakım worker'ı hazırlayın; komut sessizce SSH kodu çalıştırmaz. Bkz.
[geçmişe dönük mutabakat](./cluster.md#reconcile-historical-metric-receipts).

### `omnitron node add` bayrakları {#omnitron-node-add-flags}

| Bayrak | Zorunlu | Varsayılan |
| ------ | ------- | ---------- |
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

`--ssh-secret-stdin` kullanıldığında etkileşimli bir terminal maskelenmiş bir istem
gösterir: **Enter** parolayı veya anahtar parolasını gönderir, **Ctrl+C** ise düğümü
değiştirmeden iptal eder. Bir pipe EOF'a kadar okunur; sondaki tek bir LF/CRLF
kaldırılırken boşluklar korunur. Girdi 64 KiB ile sınırlandırılmıştır. Gizli bilgiler
hiçbir zaman komut satırı argümanı olarak geçirilmez.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` işleminde, `--ssh-auth` ile açıkça değiştirilmediği sürece gizli bilgi
düğümün kayıtlı kimlik doğrulama yöntemine aittir. Böylece anahtar kimlik doğrulamalı
mevcut bir düğüm, `--ssh-auth key` bayrağını tekrarlamaya gerek kalmadan bir anahtar
parolası alır.

## Webapp (konsol arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ----- | ---- |
| `omnitron webapp build` | React + Vite paketini derler |
| `omnitron webapp start [-f]` | Console'u başlatır ve otomatik başlatmayı etkinleştirir; `-f, --force`, bu örneğe ait konteyneri açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'unu durdurur ve otomatik başlatmayı devre dışı bırakır |
| `omnitron webapp status` | Konteynerin durumunu ve yayımlanan adresini okur |
| `omnitron webapp open` | Otomatik başlatmayı değiştirmeden, gerekirse geçici olarak başlatarak Console'u açar |

Omnitron 0.4.13, CLI ve daemon için tek bir Console yaşam döngüsü sağlar. Başlatma
işlemi, hizmet veren daemon'ın yerel yönetici soketini, yapılandırılmış portlarını
ve yayımlama ilkesini kullanır. Durum ve durdurma komutları Docker'ı bağımsız
olarak inceler; dolayısıyla başarısız olmuş bir arka uç, Console'unun durdurulmasını
engellemez. Etkin ve gözden geçirilmiş bir çalışma zamanı güncellemesi, makbuzu
son duruma ulaşana kadar Console değişikliklerini rezerve eder. Bu yerel yaşam
döngüsü işlemleri yerel macOS/Linux kilitleme mekanizmasını kullanır.

Beş komutun tümü genel `--json` bayrağını destekler. Derleme çıktısı `distPath`
ve `durationMs` alanlarını içerir; derleyicinin alt süreç çıktısı yakalanır.
Başlatma işlemi gözlemlenen `running`, `healthy`, `port`, `url` ve `autoStart`
değerlerini bildirir; durdurma işlemi `stopped` ve `autoStart` değerlerini bildirir.
`autoStart` değerinin null olması, güncellenecek kayıtlı bir daemon yapılandırması
bulunmadığı anlamına gelir. Açma işlemi sistem tarayıcı başlatıcısını bekler ve
`browserOpened` değerini ve önce Console'u başlatıp başlatmadığını bildirir.

Yaşam döngüsü hataları `outcome: "not-started"` (örneğin daemon mevcut değildir),
`"unknown"` (konteyner işlemi başarısız olmuştur ve kısmi değişiklikler yapmış
olabilir) ve `"applied"` (Console eylemi tamamlanmıştır ancak sistem tarayıcısını
açmak gibi sonraki bir adım başarısız olmuştur) durumlarını ayırt eder. Uygulanmış
bir sonuç bir geri alma değildir. Yeniden denemeden önce `omnitron --json webapp status`
çıktısını inceleyin.


## Bilgi tabanı (MCP) {#knowledge-base-mcp}

| Komut | Etki |
| ----- | ---- |
| `omnitron kb mcp` | Yapay zeka asistanları için MCP stdio sunucusunu başlatır |
| `omnitron kb index [--full]` | Bilgi tabanını yeniden indeksler (`--watch` bayrağı `v0.4.51` sürümünde ayrıştırıcı tarafından kabul edilir ancak tek seferlik bir yeniden indeksleme yapıp çıkar) |
| `omnitron kb status` | KB indeks sağlığı ve istatistikleri |
| `omnitron kb query <question>` | KB üzerinde bir sorguyu test eder |

## Çıkış kodları {#exit-codes}

| Kod | Anlam |
| --- | ----- |
| `0`  | Başarılı |
| `1`  | Genel hata (daemon'a ulaşılamıyor, yetkilendirme/RPC hatası, yapılandırma hatası, başarısız kapı veya engelleyici) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` sağlama toplamı uyuşmazlığı, `cluster status` üzerinde kullanılamayan `OmnitronCluster` veya eksik `stack diagnose` / `release status` kanıtı |
| `130` | `Ctrl+C` (`SIGINT`) ile kesildi |

`--json` çıktısıyla birleştirildiğinde bu, herhangi bir CI veya ajan hattını
yönetmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — betiklenebilir her türlü denetim
  için çıktıyı jq'ya yönlendirin.
- **`omnitron logs my-app -f --grep error`** — sık karşılaşılan bir desen
  üzerinde daraltılmış canlı takip.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için
  tırnak içine alınmış JSON dizesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda neyin çalıştığını
  kontrol etmek yanlışlıkla çift başlatmayı önler.
- ajan iş akışlarında **`omnitron --json`** — biçimlendirilmiş çıktıyı
  asla ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release`, proje ve çalışma zamanı commit'lerinden yapıtlar derler ve
doğrular. `omnitron release build <project> --issuer <node> --run-id <id>`
çağrılırken `--run-id`, test referans noktaları çözümlenmeden önce doğrulanır
(geçersiz veya boş kimlikler `outcome: 'not-started'` ve çıkış kodu `1` ile hemen
başarısız olur). Derleme, doğrulama kanıtı, yapıt deposu aktarımı ve saklama
komutları için bkz. [Sürümler ve doğrulama](./releases.md).

Mevcut yığın durumlarını, düğüm erişilebilirliğini ve uygulama sayılarını son
kaydedilen dağıtımlarının yanında görmek için `omnitron release status <project>`
komutunu kullanın. `--json` aynı kanıtı taşır. `2` çıkış kodu, bildirilmemiş bir
mevcut sürüm kimliği dahil olmak üzere eksik bir yanıtı işaret eder; "hiçbir şey
dağıtılmamış" olarak yorumlanmamalıdır. `release list` ve `show` komutları
denetleyici yapıtlarını ve denetim geçmişini açıklar; bu yapıtların şu anda
çalışmakta olduğu iddiasını taşımaz.

`omnitron release status <project> --inspect-installed`, her yığının saklanan
arşivlerinin, önyükleme yapısının ve bildirilen çerçeve derlemesinin açık ve salt
okunur bir incelemesini ekler. Uygulamaları yeniden başlatmaz veya başlatma
kanıtlarını değiştirmez. Arşiv SHA-256 değeri ve bayt sayısı eşleşen her katalog
sürümünü tanımlar; değişiklikler, belirsiz eşleşmeler ve kullanılamayan düğüm arka
uçları görünür kalır. JSON bu sonuçları, doğrulanmış başlatma makbuzlarından ve
denetim geçmişinden ayrı olarak `installed` alanında tutar. Eşleşen bir bootstrap
kısmi bir kontroldür; kurulu veya yüklenmiş tüm kodun kanıtı değildir. Bu işlem
görüntüleyici rolüne açıktır ve düğüm, arşiv ve süre sınırlarıyla kısıtlıdır.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Projenin hesap aracını uzak bir stack üzerinde çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını vault'ta saklar; `--show` ve `--census` bunu inceler. `--remove` hesap kimliğini gerektirir. Proje kendi rol modelini ve araç uygulamasını sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak doğrudan ağ geçidi bakım kilidini sorgular (kapsayıcı ortamını okumadan aktarım, veri kanalı, komut ve JSON hatalarını ayırt eder). `on --minutes 15` süreli bir kilit ayarlar ve `off` kilidi kaldırır (durmuş ağ geçitlerini başarısız kapsayıcı incelemelerinden ayırır). İncelenmiş kullanıcı-çifti bakım eylemleri olan `review`, `hold`, `verify` ve `release` için `--user-hold <hex>` seçeneğini `--json` ile birlikte iletin (`--minutes` yasaktır; kesin olarak stack'in seçili uzak sürümüne ve kayıtlı alıcısına sabitlenir). |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak daemon üzerindeki belirtilen uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Mühürlenmiş Linux derlemelerini denetleyici hesabı altında içeri alır. Özdeş içe aktarmalar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özet değerlerini listeler. `--json` destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir toplu işlemi kaydeder ve yeterlilik kontrolünü başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply` her düğüm yeterlilik kazandıktan sonra planı gönderir. `--wait` yeterlilik kontrolünü veya etkinleştirmeyi takip eder. Eşgüçlü (idempotent) gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | İncelenmiş yönetilen arka uç güncellemesini planlanan sırada başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilen planı (`Selection revision at preflight <N>` / `preflightSelectionRevision` dahil) ve her sunucunun sonucunu okur. Takip etmek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Belirsiz bir sonucu güncel düğüm kanıtlarıyla karşılaştırarak denetler (daha yeni bir mühürlü commit'e göre uzlaştırma yaparken `--superseded-by` kullanın). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Kayıtlı Linux sistem teslimatı, alıcı kabulü/tamamlanması, hazırlık mühürleme, tek kullanımlık başlatma-seçimi yeniden doğrulaması ve pasif aşama-çiti kurtarma komutları. Bkz. [Linux sistem teslimatı](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux kullanıcı yöneticisi salt okunur kayıt, çift teslimatı, plan bağlama ve tek kullanımlık yerleşik devir komutları. Bkz. [Linux sistem teslimatı](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Uzak bir düğümde veya yerel olarak (`--local`) sürümler arasında değişmez statik varlık havuzlarını korur. Bkz. [Değişmez statik varlık havuzları](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Eski altyapı bağlamalarının iki taraflı Ed25519 + X25519 onayı için yerel Unix soketi koruyucu iş akışı. Bkz. [Korunan altyapı bağlamaları](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Yerel olarak kurulu Agent Studio sağlayıcı CLI'larını ve bağdaştırıcı hazırlığını inceler. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Yerel bir abonelik bağdaştırıcısını bir proje çalışma alanına veya planlama odasına bağlar. Bkz. [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` korunan sürümleri denetler. Kirli bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini yazdırmadan bir vault sırrı üretir. `--bytes` 16–1024 aralığını kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex kabul eder. |
| `omnitron secret copy <from> <to>` | Değerini yazdırmadan vault anahtarları arasında bir değer kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana makine servislerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Denetim düzlemi değişikliklerini en yeniden eskiye doğru listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfaya `--before-id <entry-id>` ile devam edin; iki imleç seçeneğini birleştirmeyin. `--limit` 1–500 aralığını kabul eder, varsayılan 50'dir. |

Hesap temizleme modları projenin kendi aracına aittir: `--leftovers` bir
sayım (census) gerçekleştirir, `--leftovers rehearse` geri alınan işlemler içinde kaldırma önizlemesi yapar
ve `--leftovers apply` kesinleştirilmiş kaldırma talep eder. Temizliği uygulamadan önce sayımı ve
proje politikasını inceleyin.

Filo planı makbuzları her hedefin `backupOperations` bilgisini sunar. CLI ve Console,
planı uygulamadan önce bunların kimliklerini, revizyonlarını ve kaynaklarını gösterir. Tamamlanmış
arşivler erişilebilir kalır. Bitmiş bir denemenin iptal edilmesi gerekmez; değişen veya
yeni etkin denemeler yeni bir inceleme gerektirir. Otomatik geri alma, planlama sonrasında
başlatılan yedeklemeleri iptal etme iznine sahip değildir.

## Filo kurtarma ve ana makine girişi {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` seçilen düğümden, makbuzunu kullanarak bir
paket etkinleştirmesini kurtarmasını ister. İlgili işlem tarafından üretilen makbuzu kullanın;
kurtarma yeni bir sürüm yayınlama veya rastgele dosyaları dağıtma komutu değildir.

`omnitron infra ingress` ana makineye ait girişi uygulama stack'lerinden bağımsız olarak
yönetir. Bildirim (manifest) güdümlü işlemler karşılaştır-ve-değiştir denetimleri için `expectedGeneration`
kullanır; böylece eski bir plan daha yeni bir sahip durumunun üzerine yazamaz:

- `omnitron --json infra ingress configure <host.json>` — tek seferlik değişmez ana makine proxy kurulumu
- `omnitron --json infra ingress status` — yapılandırılmış ve gözlemlenen nesilleri, `ownerRevisions` ve `recoveryPending` değerlerini okur
- `omnitron --json infra ingress check <manifest.json>` — salt okunur kabul denetimi (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — değişmez hazırlama + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür)
- `omnitron --json infra ingress apply <manifest.json>` — atomik sembolik bağ yayınlama + geri döngü onayı (`preparedOwnerRevision` ve başlangıçtaki eski `takeover` işlemlerini destekler)
- `omnitron --json infra ingress remove <manifest.json>` — tek bir `(project, stack, app)` sahibini kaldırır
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`, `expectedGeneration` ve `expectedOwnerRevision` kullanarak tek bir sahibi geri alır
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — başka bir kiracı katılmadan önce ilk sıra-1 eski kaynak devrini geri alır
- `omnitron --json infra ingress recover` — kesintiye uğramış bir yayınlama veya devralma günlüğünü uzlaştırır

Bildirim şemaları ve devralma önkoşulları için [Ana makineye ait genel giriş](./infrastructure.md#host-owned-public-ingress) bölümüne bakın.

Kontrollü bir bakım penceresi için sahibinin alan adlarını, TLS'ini ve
ayrılmış bağlantı noktalarını koruyun ve her rotanın konumları için `[{ "path": "/", "deny": 503 }]` kullanın.
Servislerini veya statik bağlamalarını değiştirmeden önce doğrulayıp uygulayın. HTTPS,
`503`, `Retry-After: 60` ve `Cache-Control: no-store` döndürür; diğer sahipler rotalarını
korur. `infra ingress restore` için önceki nesli ve bakım sahibi revizyonunu
saklayın. Trafiği yalnızca özel hazırlık denetimleri geçtikten sonra açın.
Girişi geri almak uygulama süreçlerini veya verilerini değil, yönlendirmeyi değiştirir. Bakım,
açık bir yayınlama veya geri alma yapılana kadar daemon yeniden başlatmalarında kalıcı olur.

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

Parola girişi, hesap sayfalama ve atomik rol değişiklikleri için [Console erişimi](./access.md) bölümüne bakın. Bağımsız olarak doğrulanan ana makine sabitlemeleri, oturum sahipliği ve `Ctrl+]` ile bağlantı kesme için [SSH çalışma alanı](./terminal.md) bölümüne bakın.

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | İncelenen kaydı çevrimdışı devreye alma ana makinesinde imzalayın. Herkese açık imzalı kaydı yazmak için `--key-file` ve `--output` sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan daemon'dan alınan etkin RPC izinleri |
| `omnitron access users` | Devam imleci ile güvenli hesap dizini |
| `omnitron access create` | Gizli istemden veya stdin'den okunan bir parola ile hesap oluşturur |
| `omnitron access role` | Karşılaştır-ve-değiştir rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal eder |
| `omnitron node ssh-key` | Bir ana makine parmak izini inceler veya açıkça güvenir |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk |
| `omnitron terminal list` | Bu çağırana ait oturumları listeler |
| `omnitron terminal close` | Sahip olunan bir terminali kapatır |

## Dosya çalışma alanı {#file-workspace}

`omnitron files` denetlenen Console dosya servisini paylaşır. Komutlar arasında `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` yer alır. Tümü `--json` destekler; denetlenen mutasyonlar gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` açıkça bir arşiv dosyası veya geri yüklenen klasör seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için [Dosya çalışma alanı](./files.md) bölümüne bakın.

Stack durdurma/durum JSON'u düğüm başına onay içeren kalıcı bir `stopOperation` içerir.
Kayıp bir yanıt onaylanmamış sayılır ve gereken her düğüm durdurmayı onaylayana
kadar CLI başarısız olarak çıkar. Yeniden denemeler, mevcut tahsis bağlamaları ve
yükseltme önkoşulları için [onaylı stack durdurmaları](./projects.md#confirmed-stack-stops)
bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Daemon](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servisler başvurusu](./services-reference.md) — her CLI komutunun hedeflediği
  RPC yüzeyi
- [Console](./console.md) — grafik arayüz (GUI) eşdeğeri
