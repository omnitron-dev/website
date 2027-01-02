---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Göreve göre komutları arayın, bir incelemenin neye yetki verdiğini denetleyin ve ilgili operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "c270553b3796797a"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili dosyadır (single binary). Yönetim komutları `~/.omnitron/daemon.sock` üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve migrasyon komutları CLI sürecinde çalışır; uygulama migrasyonları çalışan bir daemon olmadan da yürütülebilir.

Kurulumunuzdaki seçenekleri kontrol etmek için `omnitron <group> <command> --help` komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx) takip eder. Bazı komutlar yayımlanmış bir pakettekinden daha yeni bir controller gerektirir.

## Çalışan bir düğümü kontrol etme {#check-a-running-node}

Salt okunur kontrollerle başlayın. `edge` yerine listeden bir ad yazın.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Ne bilmek istiyorsunuz | Nereye bakmalısınız |
| --- | --- |
| İsteği hangi kod gönderdi? | Uzak bir istek için bile CLI sürümü, komutu çalıştıran makineye aittir. |
| Tüm düğüm güncellendi mi? | Her backend, owner ve guardian satırındaki paket ve Git commit bilgisini karşılaştırın. Bir backend devri, diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC** bilgisini, gözlemin yaşını ve owner epoch değerini kontrol edin. |
| Çalışan bir uygulamanın neden PID'i yok? | Bir grupta birden fazla süreç olabilir. Adlarını, durumlarını ve PID'lerini görmek için terminalinizi genişletin ve girintili süreç satırlarını okuyun. Tire işareti, o satır için PID sağlanmadığı anlamına gelir. |
| Uygulama istekleri sunmaya hazır mı? | Sağlık ve sürüm doğrulaması için `omnitron stack status <project> <stack>` komutunu kullanın. Çevrimiçi bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Daha eski eşler (peers) bir sürümü veya alt süreçleri atlayabilir. `not reported` değerini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteğini çalıştırın ve döndürülen roller ile uygulama nesillerini (generations) inceleyin.

## Tek bir yığını inceleme {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır. Ortaya çıkan komutu hedeflediğiniz controller üzerinde kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin, bir anlık görüntü ile başlayın, ardından aynı süreçler için iki sağlıklı gözlem bekleyin. `reports` ve `dev` adlarını kendi projeniz ve yığınınızla değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında bir ikame (replacement) süreç çevrimiçi olabilir. CLI; sürüm, başlatma ve altyapı kanıtlarının yanı sıra her sürecin neslini (generation), PID'ini ve yeniden başlatma sayısını kontrol eder. Bir kimlik değişikliği yeni bir gözlem çifti başlatır. Zaman aşımı durumunda yığına dokunulmaz.

Bir ön koşul eksikse, başlatmaya karar vermeden önce [planlanan değişiklikleri inceleyin](#stack-management). Uzak bir aktarım için işlemi [dağıtım kaydıyla](#trace-a-deployment) karşılaştırın. Aynı kapsamı [Console üzerinden de kontrol edebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam değişkeni                 | Etki                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Makine tarafından okunabilir JSON; döndürücüleri ve biçimlendirmeyi gizler |
| `--version`                               | CLI sürümünü yazdırır                                  |
| `--help`                                  | Komut bazlı yardım                                     |

`--json` bayrağını destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }` sonucu döndürür; hatalar stderr üzerinde `{ "ok": false, "error": ... }` biçimini kullanır. Makine çıktısı açık bir eylem sözleşmesidir. Desteklenmeyen komutlar, **eylemlerini yüklemeden veya yürütmeden önce** bayrağı `2` çıkış kodu, `JSON_OUTPUT_UNSUPPORTED` kodu ve `outcome: "not-started"` ile reddeder; önce işlemi gerçekleştirip ardından çıktısından şikayet etmezler. Bu durum `OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar (aliases) için de geçerlidir.

Sonuç döndürmeden sonlanan bildirilmiş bir JSON komutu `JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi tamamlanmış olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar çıkış yapmadan önce çıktılarını doğrular ve stdout ile stderr akışlarını boşaltır; böylece büyük günlük dışa aktarımları başka bir sürece yönlendirildiğinde (piped) eksiksiz kalır. Hem JSON sonucunu hem de çıkış durumunu kontrol edin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ----- | -------- |
| **Daemon yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değişimi** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Yerel çalışma zamanı güncellemeleri** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **İşletim sistemi gözetimi** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Controller derlemeleri ve sürümleri** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Sürüm kabulü** | `stack check-release <project> <stack> <id>` |
| **Geliştirme SDK'sı** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proje** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topoloji** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Yığın** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Uygulama yaşam döngüsü ve izleme** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Bilgi ve sistem** | `list` (takma ad `ls`), `status`, `config`, `init`, `system`, `audit` |
| **İzleme** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Ölçeklendirme** | `scale` |
| **Tanılama ve depolama** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Veritabanı şeması** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Uzak** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Filo** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux sistem dağıtımı](./cluster.md#linux-system-delivery), [ağ geçidi hazırlama](./releases.md#prepare-gateway) |
| **Küme** | `cluster status`, `cluster step-down` |
| **Gizli anahtarlar** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Dağıtım** | `deploy [project]`, `deploy build` |
| **Altyapı ve ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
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

`omnitron topology refresh <project> [stack]`, uygulamaları başlatmadan özel SQLite içinde önyükleme (bootstrap) bağımlılık bildirimlerini açıkça yakalar. Yönetici (admin) yetkisi gerektirir, sınırlandırılmış ayrı okuyucu süreçler kullanır ve son başarılı meta verileri korurken uygulama bazlı hataları döndürür. Grafik okumaları izleyiciler (viewers) için kullanılabilir kalır. Uygulama veya bağımlılık yeniden derlemelerinden sonra yenileyin; kaynak/yakalama zamanlarını ve kapsam uyarılarını `project topology` veya `topology show` ile inceleyin.

Bağımsız olarak sahip olunan yerel bir yığın için hazırlanmış bir adayın bildirimlerini okumak üzere `omnitron topology refresh <project> <stack> --release <id>` komutunu kullanın. Yönetici, önceki sürüm çalışırken bunları yakalayabilir. Bkz. [yerel sürüm hazırlama](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]`, yığının bildirilen `capacity` politikasını yapılandırılmış, hazır ve planlanan replikalarla karşılaştırır ve isteğe bağlı olarak uygun eklemeleri topoloji taslağına hazırlar.

`omnitron topology show <project> <stack>` yapılandırılmış, hedeflenen ve gözlemlenen yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>` revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular; `apply <project> <stack> <plan-id>` bu hedefi kabul eder. Kabul işlemi yürütülebilir yapılandırmayı değiştirmez veya bir migrasyon çalıştırmaz. Bkz. [topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı migrasyonları {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts` dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça daemon veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir önek seçer ve `down --steps N` bir soneki geri alır. Bütünlük bilinmediğinde veya uyuşmadığında `verify` 2 çıkış koduyla sonlanır. Doğrudan `up` ve `down`, tek başına (standalone) bir kurulum gerektirir. Kümelenmiş bir controller şema değişikliği için incelenmiş backend şema iş akışını kullanın. Bkz. [migrasyon yapılandırması ve kurtarma](./migrations.md).

## Backend değişimi {#backend-replacement}

`backend status --json`, çalışan daemon'ın yerleşik (resident) yürütmeyi destekleyip desteklemediğini raporlar. `backend upgrade <sealed-dist> [--from-check <file>] --check` bir adayı ve geri alma (rollback) yapısını doğrular. `--check` olmadan yalnızca yerleşik moddaki (resident-mode) bir backend'i değiştirir. `backend abort <checkpoint>`, devreden çıkarma öncesinde hazırlığı iptal eder; `backend recover <checkpoint>`, ilgisiz çalışan bir backend'in önüne geçmeyi reddeder; başlangıç seçimi (startup-selection) yayını kesintiye uğradığında doğrulanmış bir ardılı uzlaştırabilir. Genel backend API'si kullanılamaz durumdayken kesintiye uğramış bir etkinleştirmenin salt okunur denetimi için `--check` (`omnitron --json backend recover <checkpoint> --check`) parametresini verin; `--check` hiçbir zaman kontrol yetkisi vermez, alındı (receipt) yazmaz veya bir backend başlatmaz. Gözden geçirilmiş bir kurtarmayı (`--review <sha256>`) yürütmek açık bir mod gerektirir: `--certified-source` (denetim noktası yok; geri yüklenmiş hazırlanmış kaynağı bir hazır sertifikası yayımlayıp ardından `unconfirmed` bekletmesi altında çıkış yapmış yönetilen bir macOS kullanıcı kurulumu için), `--current-state` (denetim noktası yok) veya `--certified-candidate` (hem konumsal bir `<checkpoint>` hem de `--check` veya `--review <sha256>` parametrelerinden birini gerektirir). Bir denetimin yanlışlıkla kurtarmayı yürütmesini önlemek için, `--certified-candidate` olmadan yalnızca konumsal `<checkpoint>` ile `--review` verilmesi reddedilir.

`omnitron backend install <sealed-runtime>`, doğrulanmış bir sürümü etkinleştirmeden kalıcı depolamaya kopyalar. `omnitron backend installation [--recovery] --json`, başlangıç seçimini, tamamlanmamış etkinleştirmeyi ve (`--recovery` ile) kurtarma kayıtlarını raporlar. `omnitron backend select <sha256>`, yalnızca backend ve yürütme sahibi durdurulmuşken kurulu bir sürümü seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut hazır olma durumundan sonra seçimi kesinleştirir ve geri alma (rollback) sürümünü korur. Kararlı başlatıcı `$OMNITRON_HOME/runtime/bin/omnitron` yolundadır.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini (bootstrap) korurken seçili CLI'ı takip eder. Önceki bir güncelleme başlatıcıyı daha eski bir sürümde bıraktıysa, mevcut CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu işlem seçili kurulu çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir backend seçmez, servisleri veya uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları, tam backend yapısı kabulünü tekrarlamadan özel seçimi okur; backend başlatmaları ve geçişleri ise mühürlü çalışma zamanının tamamını doğrulamaya devam eder.

Bir yürütme sahibi yeniden başlatması planlamadan önce adayı kurun, ardından CLI'ını örneğe karşı çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check
```

Sonuç, mevcut ve önerilen sürümleri ve geçiş (migration) kapsamını tanımlar; JSON çıktısı ayrıca doğrudan soğuk A→C değişimi desteklendiğinde `directPairRestartProtocol: 1` değerini ve bir yürütme sahibi geçişinden önce yeni bir teslimat veya alındı (receipt) kontrolü gerektiren kullanıcı servisi denetleyicisi tarafından yönetilen uygulamalar için `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) alanını raporlar. Bu kontrolü uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim işlemi, backend ve yürütme sahibi durduktan sonra kurulum kilidi altında kontrolleri tekrarlar. Küme koordinasyonu devre dışı bırakılmış bağımsız olarak denetlenen bir worker, her iki sürümdeki eksiksiz SQLite geçiş kayıt defterini (migration registry) karşılaştırır. Denetleyiciler (controller), kayıtlı worker'lar ve kanıtlanmış bir yönetilen rolü olmayan kurulumlar her iki kayıt defterini de karşılaştırır. Değişen worker geçişleri ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim kontrolü, canlı yürütme sahibi uyumluluğunu kanıtlamaz. Bu karar için `backend upgrade --check` kullanın.

Sıcak (warm) backend incelemesi, denetleyici ve guardian üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `backend upgrade <sealed-dist> --check --json` incelenen denetleyiciyi, yapılandırma özetini (digest) ve tam yedekleme denemelerini raporlar. Uygulama işlemi, yalnızca sahip olunan bu denemeleri günlük (journal) revizyonları aracılığıyla iptal edebilir. Aday, devreden çıkarma öncesinde dondurulmuş denetim noktasını yine de doğrular; inceleme bir kurtarma sertifikası yayımlamaz. Bilinmeyen sonuçlar ve yeni yedekleme denemeleri geçişi engeller. Tek başına yapılan bir yükseltme o komut içinde yeni bir kabul alır; ayrı bir `--check` kalıcı bir onay değil, bir denetimdir. Filo (fleet) ve local-sync planları, incelenmiş yetkilerini çağrılar arasında korur.

Desteklenen bağımsız servisler için `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan> [--check]`, yürütme sahibini ve uygulama süreçlerini koruyarak bu planı doğrular ya da uygular/devam ettirir. Mevcut backend sürümü, güncellenmiş guardian altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>` ana (master) veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>`, bu planı paylaşılan geçiş (migration) kilidi altında uygular veya devam ettirir. Geri alma (rollback) sonrasında `prepare <sealed-runtime> --from-plan <applied-plan>`, özgün çalışma zamanlarını ve tam veritabanı geçmişini kontrol ederek halihazırda uygulanmış aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>`, iki mühürlü sürümü arasındaki bir yükseltme veya geri alma için tam olarak o uygulanmış planı gerektirir. Eski köprüler (legacy bridges), değiştirilmiş tanımlar, yabancı veritabanları ve yerel düğüm (node) şema geçişleri reddedilir.

**Omnitron 0.4.13 sürümünden itibaren:** `backend select <installed-sha256> --schema-plan <applied-plan>`, halihazırda uygulanmış bir ana (master) genişletmesinden sonra soğuk seçimi kabul eder. Yayımlanmış özel alındıyı (receipt), özgün mühürlü sürümleri, fiili veritabanını ve eksiksiz geçiş (migration) geçmişini kontrol eder. Daha sonraki bir adayın, planın hedefiyle birebir aynı ana ve düğüm (node) geçiş ağacına sahip olması gerekir. Komut yalnızca veritabanını denetler; ne geçiş uygular ne de yeni bir genişletmeyi onaylar. Fiili seçim için backend ve yürütme sahibinin durdurulmuş olması yine gereklidir. `--check` ayrıca olağan altyapı incelemesini gerçekleştirir ve başka bir işlem çözülmemiş durumdayken reddedebilir.

`backend upgrade --check` için adayın CLI'ını kullanın. Boşaltma (drain) veya devretme öncesinde yürütme sahibinin beyan ettiği yaşam döngüsü sözleşmelerini kontrol eder; uyumsuz bir yürütme sahibi, planlı bir yürütme sahibi geçişi gerektirir. `backend status --json`, backend bunları raporladığında `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesi sonrası kurtarma {#recover-after-an-execution-owner-crash}

Yürütme sahibinin temiz olmayan bir şekilde sonlanması uygulama süreçlerini çalışır durumda bırakabilir. Yeni bir yürütme sahibi bunların yerel süreç tanıtıcılarını (handle) devralamaz ve olağan başlangıç aynı önyükleme (boot) içindeki temiz olmayan bir alındıyı reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özgü bir boşaltma (drain) ve geri alma (rollback) hazırlayın.

`launchd` kullanan macOS'ta veya `systemd` sistem servisleri kullanan Linux'ta `omnitron backend owner-reconcile prepare <worker-pids>`, özel bir kurtarma planını mühürler. Node dışı süreçler dahil olmak üzere çökme öncesinde kaydedilmiş tüm uygulama, worker ve alt (descendant) PID'leri virgülle ayrılmış bir liste olarak sağlayın. Plan; süreç ömürlerini, ana makine önyüklemesini, yapılandırılmış servisleri, denetleyici günlüğünü (journal) ve temiz olmayan yürütme sahibi alındısını bağlar. Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd etki alanını (domain), yerel önyükleme oturumunu, gözlemlenen alt süreçleri ve bunların tutulan süreç gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtları yazar; SQLite veritabanını açmaz, servisleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya eski mühürsüz planlar yeni bir hazırlık gerektirir.

Ayrıca onaylanmış boşaltma (drain) işleminden sonra `omnitron backend owner-reconcile acknowledge <absolute-plan>` komutu; eski yürütme sahibi kimliklerinin sonlanmış olmasını, yapılandırılmış her iki servisin de durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilmiş her süreç ömrünün sona ermiş olmasını ve yürütme soketlerinin çekirdekte (kernel) bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler, değişmiş yapılandırma, günlük (journal), önyükleme oturumu ya da plan kurtarmayı reddeder. Yalnızca bayatlamış olduğu kanıtlanmış bir yürütme sahibi soketi kaldırılabilir. Özgün temiz olmayan alındı (receipt) arşivlenir; temiz bir kapanışı iddia edecek şekilde hiçbir zaman değiştirilmez.

macOS'ta bu kanıt, sağlanan kimlikleri, gözlemlenen alt süreçleri ve tutulan süreç gruplarını kapsar. Sıradan launchd kullanıcıları cgroup eşdeğeri bir yalıtıma sahip değildir: bu grupta hiçbir zaman kaydedilmemiş, halihazırda ayrılmış (detached) ve üst süreci değiştirilmiş (reparented) bir süreç güvenilir şekilde keşfedilemez. Bağımsız olarak kaydedilmiş alt süreçleri dahil edin ve boşaltma (drain) işlemini denetleyin; boş sonuç dönen bir süreç adı aramasını kanıt olarak kabul etmeyin. Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümü başarılı olmalıdır.

macOS önyükleme sınırı (boot fence), süreç ömrü denetimiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Geçmişe dönük `kern.boottime` metni aynı çekirdek çalışmaya devam ederken kayabilir; değişen bir zaman damgası hiçbir zaman yeniden başlatmayı kanıtlamaz. Kirli bir eski alındı (legacy receipt), metni farklı olsa bile açık uzlaştırma gerektirir. Yeni bir plan, özgün alındının tamamını ve karma değerini (hash) koruyarak mevcut UUID'yi bağlar. Önyükleme zamanı metnine dayalı eski planlar yeniden hazırlanmalıdır. Gerçekten temiz olan eski alındılar normal başlangıç için uygun kalır. Eski veya hatalı biçimlendirilmiş günlük yazıcı (log-writer) kimlikleri, PID'leri canlı olduğu sürece doğrulanmamış kalır; tanılama çıktıları belirsizliği açıklar ve kurtarma yalnızca yerel süreç sonlanması kesinleştirildikten sonra ilerler.

Uyumlu bir ikame yürütme sahibi, uygulamaları başlatmadan önce onayı bir çekirdek kilidi altında yalnızca bir kez tüketir. Linux `flock` kullanır; macOS ise yerel `lockf` mekanizmasını kullanır. Yardımcı süreç çıktıktan sonra Node kilitli dosya tanımlayıcısını (file descriptor) tutar; süreç ölümü, kilit dosyasını silmeden veya bayat bir PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, nihai onay yayını başarısız olduğunda yeniden oynatmayı (replay) da önler. Bu özel kayıtlar kazara oluşan yarış durumlarına (race condition) ve kesintiye uğramış kurtarmalara karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı kanıtlama (attestation) niteliği taşımazlar.

Başarısız bir başlatma, yeni bir plan ve yeni yerel kanıt gerektirir. Bu kurtarma sözleşmesine sahip olmayan daha eski bir çalışma zamanı, yalnızca bir ikame yürütme sahibi gerçekten temiz bir kapanışı tamamladıktan sonra geri yüklenebilir. Başka bir yürütme sahibi çökmesinden sonra koşulsuz bir eski ikili (old-binary) geri alması vadetmeyin. Öksüz (orphan) süreçlerin otomatik olarak devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime` platforma özgü yapıt doğrulamasından sorumludur. `omnitron runtime update`
ise yerel gözetimin, Console'un ve kayıtlı yığınların gözden geçirilmiş geçişini yönetir.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Adayı çalıştırmadan mühürlü dosyaları, bağlantıları, çalıştırılabilirlik bitlerini ve ana makine uyumluluğunu doğrular |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı yükler ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydeder |
| `omnitron runtime update apply <digest>` | Bu kesin SHA-256 planını yeniden kontrol eder ve bir kez uygular |
| `omnitron runtime update status [digest]` | Kalıcı makbuzu çevrimdışı okur. Bir özet (digest) belirtmek, yüklü adayı da kontrol eder. |
| `omnitron runtime update reconcile <digest>` | Bir işlemi durdurmadan, başlatmadan veya yeniden oynatmadan tam olarak gözlemlenmiş hizmet veren adayı kabul eder |
| `omnitron runtime update recover <digest>` | Kapatma öncesinde kesintiye uğramış kabulü serbest bırakır veya bir süreç geçişinin ardından önceki kurulumu geri yükleyip inceler |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Bir çalışma zamanı güncellemesinin ardından ertelenen uygulamaları kayıtlı plan özetine göre önizler veya sürdürür |
| `omnitron runtime update reserve` | Çalışan hizmetleri durdurmadan aday Console konteynerini önceden ayırır |
| `omnitron runtime update discard` | Bu örnek tarafından kaydedilmiş kullanılmayan Console konteyner rezervasyonunu serbest bırakır |

`omnitron --json runtime update` sırasında stderr üzerinde satır sonuyla ayrılmış
ilerleme olayları yaymak için `OMNITRON_UPDATE_PROGRESS=1` değerini ayarlayın.
Temiz bir Omnitron çalışma kopyasında değişmemiş bir geliştirme kapsamı için
`pnpm exec xec update local-auto --status` mevcut makbuzu inceler ve
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` ise sonraki nitelikli
işlemeyi (commit) `local-sync` üzerinden önizler veya uygular (hiçbir şey
değişmediğinde önceki bir `--dry-run` çalıştırmasından doğrulanan yüklü çalışma
zamanını ve eşleşen hazırlanmış planı yeniden kullanır). Yeniden kullanılabilir yerel
derlemelerde ek derleyici ortam değişkenlerini izin listesine almak için
`OMNITRON_DEV_BUILD_ENV` değerini ayarlayın.

Yerel bir güncelleme sırasında ilerlemeyi görmek için `omnitron runtime update status`
komutunu çalıştırın. Aracılar (agents), arka plan servisi (daemon) kapalıyken veya aday
kullanılamıyorken bile makbuzu okumak için `omnitron --json runtime update status --journal`
komutunu kullanabilir. `receipt.phaseEnteredAt`, güncelleyicinin her aşamaya ilk
girdiği zamanı kaydeder. Doğrulanmış bir çalıştırılabilir dosya yolu için
`omnitron --json runtime update status <digest>` isteğinde bulunun.

Güncellemeyi hazırlamak için temiz bir Omnitron çalışma kopyasından Xec'i çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma
sınırlamalarını gözden geçirin. `pnpm exec xec update local-sync --review <digest>`
geçişi gerçekleştirir ve listelenen uygulamaları yeniden başlatabilir. Kesintiye
uğramış bir yanıtın ardından `pnpm exec xec update local-sync --status` komutunu
inceleyin; belirsiz bir işlemi tekrarlamayın. Aday zaten gözden geçirilmiş duruma
hizmet veriyorsa `pnpm exec xec update local-sync --review <digest> --reconcile`
komutunu kullanın. Geri yükleme için `pnpm exec xec update local-sync --review <digest> --rollback`
kullanılır. Önbellek dizini mevcut kullanıcıya özel olmalıdır. Xec, aynı işleme
(commit) ve platforma özgü Node üreticisi için doğrulanmış bir çalışma zamanını
yeniden kullanır; değişmiş bir çalışma kopyası yeni bir hazırlık gerektirir.
Geliştirme çalışma kopyasında ayrıca o kesin işleme, platform, mimari ve Node
sürümü için tamamlanmış yerel sürüm derlemesini de keşfeder. Baytlar
kullanılmadan önce başka bir derleme, arşiv kopyası veya CI isteği olmadan
yerel olarak doğrulanır. Seçilen geçersiz bir yapıt, sessizce farklı bir
derlemeye geri dönmek yerine doğrulamada başarısız olur. Hazırlık işlemi çalışma
zamanını etkinleştirmez.

**Omnitron 0.4.13 itibarıyla:** ana makine hazırlığı, doğrulanmış hedefinin
sürece özgü dosya sistemi kanıtını korur. Yeniden kullanım, aynı içerikleri
tekrar okumadan her girdinin kimliğini, izinlerini, sahipliğini ve değişiklik
zamanını kontrol eder. Değişmiş bir dosya, bağlantı veya bildirim (manifest) bu
kanıtı geçersiz kılar; eski baytları geri yüklemek onu yeniden canlandıramaz. Yeni
bir süreç veya ayrı bir kopya bağımsız olarak doğrulama yapar. Serileştirilmiş
bir yol ve SHA-256 hiçbir zaman doğrulamanın atlanmasına yetki vermez.

Paketleme, en fazla dört bağımsız paketi birlikte kopyalar. Kurulum, en fazla 16
normal dosyayı birlikte diske yazar (flush), ardından alt öğelerinden sonra
dizinleri işler. Her aşama bir hata döndürmeden önce kabul edilmiş G/Ç (I/O)
işlemlerinin tamamlanmasını bekler ve kurulum yalnızca doğrulama ve kalıcılık
başarılı olduktan sonra yayımlanır. Bu sınırlar, yedekleme, canlı durum veya geri
alma (rollback) kabulünü değiştirmeden seri işi azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlü çalışma
zamanı yüklenir yüklenmez kurulum makbuzunu döndürür. `local-sync`, gözden
geçirilmesi için hazırlanmış planı döndürür. Ayrı bir süreç geçici derleme
dizinini geri kazanır. Temizliği incelerken aynı `OMNITRON_DEV_CACHE` değerini
koruyun.

Kayıtlı her çalışma alanını, son kaldırma girişimini ve varsa hataları görmek için
`pnpm exec xec update local-cleanup --status` komutunu çalıştırın; ya da
`$OMNITRON_HOME/runtime/releases/` altındaki referanssız yüklü çalışma zamanlarını
inceleyip kullanımdan kaldırmak (en yeni 5 sürümü, yakın zamanda dokunulmuş
ağaçları ve etkin/geri alma/Docker referanslarını koruyarak) için
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
komutunu çalıştırın. Bir kesintiden sonra devam etmek için
`pnpm exec xec update local-cleanup` komutunu çalıştırın. Temiz yerel işlemeler
`.runtime-build.lock` altında doğrulanmış dondurulmuş bir `node_modules` ağacını
yeniden kullanır ve derleme alanı denetimleri macOS disk görüntüsü destekleyen
birimleri otomatik olarak algılar (`OMNITRON_DEV_CACHE_RESERVE_MIB` ile 1–8 GiB
aralığına sabitlenmiş 1/64 kapasite tabanını yükseltin). Destekleyen Xec güncelleme
alt komutları arasında ayrıca `xec update revalidate`, `xec update reattest`,
`xec update deploy` (hem Linux systemd hem de kullanıcı yöneticisi `kind: 'user'`
ilkelerini destekler), `xec update host-auto`,
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--dry-run] [--review <digest>]`
(kabul edilmiş doğrudan bir kurulumun ardından eski bir `pending: 'prepare'` günlük
girdisini kullanımdan kaldırır; belirsiz bir uygulamayı asla kaldırmaz),
`xec update fetch <commit> ... --baseline-catalog <file>` (arşiv indirmelerini
okuyucu kilitlerinden ayırır) ve `xec host-operator <commit> ... --user-pair`
(`$OMNITRON_HOME/user-pair-operators/<review>` altında doğrulanmış bir kullanıcı
yöneticisi arşivi kaydeder) bulunur. Çalışan (worker), kaldırma öncesinde dizinin
kimliğini ve derleme kilidini kontrol eder. Yüklü çalışma zamanı ve güncelleme
makbuzu temizlik boyunca kullanılabilir durumda kalır.

Hazırlık, çalışan işler açısından salt okunurdur. Planı, güncellemeyi uygulamanın
iptal edebileceği yerel sahiplikteki kesin yedekleme girişimlerini adlandırır.
Geri yüklemeler, bilinmeyen sonuçlar ve doğrulanmış yerel sahipliği olmayan
işlemler kabulü engellemeye devam eder; bunlar hiçbir zaman başarılı bir iptal
olarak ele alınmaz.

Hazırlanan uygulamanın sağlığı, son doğrulamaya kadar kabul tabanı olarak kalır.
`apply` sırasında daha kötü bir sağlık durumu kabul veya süreç değişikliklerinden
önce reddedilir; gözden geçirilmiş plan daha zayıf bir temel çizgiyle
değiştirilmez. Yalnızca iyileşme durumu özeti korur. Uygulama nesli,
yapılandırma, roller ve altyapı dahil diğer değişiklikler mevcut kontrolleri
gerektirmeye devam eder. Soğuk başlangıç (cold-start) altyapı önizlemeleri,
korunan proje çalışma kopyası ağ geçidi (gateway) nesillerini doğrular ve
retleri tipli `issue` kodlarıyla etiketler (`inspection-unavailable`,
`ownership-unverified`, `unhealthy`, `peer-unverified`, `peer-unhealthy`);
böylece sağlıksız veya doğrulanmamış bir eş (peer) hizmeti, ağ geçidinin
kendisinden ayrı olarak raporlanır. Bu durum, bir çalışan (worker) rotasyonunu
önceki bir planla uyumlu hale getirmez. Bkz.
[uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü (snapshot) tam bütünlük özetini korur.
Yeniden başlatma niyetinin karşılaştırılması yalnızca proje `loadedAt` zaman
damgalarını hariç tutar; böylece özdeş tanımların yeniden yüklenmesi bir planı
geçersiz kılmaz. Yapılandırma, başlatma sırası, ortam, sürüm seçimleri ve
sahip/envanter kimlikleri bağlı kalır.

Son kabul; rolleri, uygulamaları, sağlığı, kaynak izlemelerini, korunan başlatma
tanımlarını, Console'u ve yerel konteynerleri tek bir 15 dakikalık son süre
altında gözlemler. Açıkça bekleyen bir başlangıç veya hazır olma gözlemi bu süre
bütçesi içinde tamamlanabilir. Değişen niyet veya yabancı sahiplik hemen
reddedilir. Kayıp bir okuma veya süresi dolmuş bir gözlem, muhtemelen sağlıklı
bir adayı otomatik olarak kullanımdan kaldırmadan `recovery-required` kaydını
oluşturur. Makbuzu inceleyin ve hizmet veren tam durumu uzlaştırın ya da
kurtarma isteğinde bulunun; her iki işlem de belirsiz bir başlatmayı tekrarlamaz.

`af43c7e3` ile derlenmiş bir CLI, süresi dolan bütçeyi `details.timeoutMs`
alanında raporlar. Bir alt sistem bekleyen bir gözlem sağladığında
`details.lastObservation` aşamasını, nedenini ve raporlanan herhangi bir PID'yi
tanımlar. Güncellemeyi çevrimdışı incelediğinizde aynı neden `receipt.error`
içinde görünür. Bir `console` gözlemi bekleyen bir Console yayımını
tanımlayabilir. Bir `applications` gözlemi yeni bir süreç nesli bekleyen
uygulamayı adlandırabilir.

Gözden geçirilmiş özeti uygulamak ilk olarak `draining` kaydını oluşturur.
`d52ccdde` içeren derlemelerde `consolePublication` barındıran bir plan, mevcut
Console ve uygulamalar hizmet verirken yeni nginx konteynerini ayırır. Yerel
kimliği, bağlantı noktası, yapılandırması ve bağlanan (mounted) derlemesi planla
eşleşmelidir. Makbuz, ayırmanın ne zaman başlayıp bittiğini
`consoleAllocation.target` içinde kaydeder. Eski Console adresini serbest
bıraktığında denetleyici aynı konteyneri başlatır ve derleme damgasını HTTP
üzerinden okur. Kayıp bir Docker yanıtı kaydedilen kimliğe göre uzlaştırılır.

`d52ccdde` çalıştıran bir macOS örneğinde, orijinal nginx konteyneri hala
Console adına ve bağlantı noktasına sahipken launchd hizmeti durdurmayı
tamamlayabilir. Bu durumda güncelleme `The canonical Console belongs to another
allocation` hatasını raporlar ve uygulama başlatmayı bekletir. Aynı hata bu
derlemede kurtarmayı da engelleyebilir. Operatör destekli kurtarma planlamadan
önce `plan.consolePublication.containerId` içindeki orijinal kimliği, ayırma
makbuzunu ve HTTP üzerinden sunulan derlemeyi inceleyin. Hizmet veren kimlik
belirlenene kadar mevcut konteyneri ve yapılandırmasını koruyun.

`d1068168` ile derlenen koordinatör, denetimli kapatma sonrasında genel adı hangi konteynerin tuttuğunu doğrular. Seçilen denetleyiciyi başlatmadan önce incelenmiş önceki örneği tam Docker kimliğiyle serbest bırakır. Docker yanıtı kaybederse, kurtarma işlemi aynı emekliye ayırma makbuzunu kullanarak bu kimliği gözlemler. Genel adda farklı bir konteynerin bulunması işlemi engeller. Hazır bir tahsisin yeniden kontrol edilmesi, ilk hazır hale geldiği zamanı korur.

Kabul aşamasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen tamamlanmamış denemeleri iptal edebilir. Halihazırda tamamlanmış bir deneme ise yeniden oynatılmadan gözlemlenir. Denetleyici ardından herhangi bir süreci durdurmadan önce güncel bir kurtarma sertifikası ve değişmemiş bir yeniden başlatma niyeti gerektirir. Yeni bir yedekleme denemesi veya değişen bir etkin revizyon, yeni bir inceleme gerektirir. Hizmet veren denetleyici bu kabul sözleşmesi için `runtimeRestartAdmissionProtocol: 1` bilgisini duyurur.

Duraklatma, arka uç değişiminden sonra da korunur: yeni denetleyici, zamanlamaları geri yüklemeden ve yedekleme etkilerini kabul etmeden önce aynı yerel güncelleme makbuzunu okur. CLI yanıtı kaybolmuş olsa bile `accepted`, `rolled-back` veya `aborted` durumu kalıcı hale getirildikten sonra kayıtlı zamanlamalar devam eder. Beklemedeyken kapsamlı tek bir gözlemci bir saniye sonra makbuzu yeniden kontrol eder. Bilinmeyen yedekleme taleplerini asla temizlemez veya operatörün zamanlamalarını yeniden yazmaz. `omnitron backup schedules` duraklatmayı raporlar; JSON `admission` alanı güncelleme özetini/aşamasını veya kanıt eksik ya da geçersizse `unconfirmed` nedenini içerir.

Kabul kapatmadan önce başarısız olursa, güncelleme kendi duraklatmasını serbest bırakır ve `aborted` kaydeder; uygulamalar geri alma amaçlı bir yeniden başlatma olmadan çalışmaya devam eder. Kayıp bir serbest bırakma onayı, makbuzda `draining` durumunu bırakır. Bu aşamanın kurtarılması, uygulamaları durdurmadan veya geri yüklemeden yalnızca aynı planın kabulünü serbest bırakır. `omnitron backend status` tüm etkinlikleri ve kurtarma engelleyicilerini raporlamaya devam eder.

Her yığın zaten kaydedilmiş birebir aynı altyapı koruma incelemesine sahip olmadığı sürece, geri alma arka ucu da incelenmiş yığın başlatmayı desteklemelidir. Yeni bir aday kurmak, önceki çalışma zamanına bu yeteneği eklemez. Daha eski bir kurulum için önce `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` ile yalnızca arka uç geçişini kontrol edin. Bu geçiş incelenip etkinleştirildikten sonra `local-sync` işlemini tekrar hazırlayın. Yalnızca arka uç adımı sahibi ve uygulamaları korur; sonraki yerel plan bunların yeniden başlatılmasını kapsar ve sahip geri alması için yükseltilmiş arka ucu saklar. Kapsamı ve kurtarma sözleşmesi için [arka uç devri](./backend-handoff.md) belgesine bakın.

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` paketinden `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` veya `runtimeDigestRecord` öğelerini içe aktarır. `inspectRuntimeArtifact`, doğrulanmış bir dosya sistemi anlık görüntüsü (`RuntimeArtifact`) için bir `assertUnchanged()` denetimi döndürür. Değişmiş bir anlık görüntü kanıtı geçersiz kılar; yürütmek veya etkinleştirmek için kalıcı bir yetkilendirme değildir.

## Dağıtımı izleyin {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef yığını seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı onaylar. Pencereyi kapatmadan önce başlatmayı ve her neslin sağlığını kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>`, seçilen düzenleyici ve sabitlenmiş proje ile framework commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını inceleyin. |
| İnceleme | `omnitron pipeline show <id>`, ortam değerleri dahil olmak üzere kayıtlı bir tanımı okur. Çıktıyı gizli tutun. Bir yürütme için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>`, kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Geçiş provası | `omnitron stack prepare-rehearsal <project> <stack> <release>`, fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>`, incelenmiş uygulama kayıt defterini bu özel kopya üzerinde çalıştırır. |
| Yazma işlemlerinden sonra dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>`, dönüş sürümüne, yoklama commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdi ile `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabulü kontrol etme | `omnitron stack check-release <project> <stack> <release>`, hedefin bu sürümü kabul edip etmediğini raporlar. Herhangi bir şeyi durdurmadan önce engelleyicilerini inceleyin. |

### Kayıp bir yanıtı kurtarın {#recover-a-lost-reply}

Önce orijinal çalıştırmayı `omnitron pipeline reconcile <runId>` ile inceleyin. Uzlaştırma makbuzları okur. Tek başına eksik bir yanıt, alıcının halihazırda işlem yapıp yapmadığını size söyleyemez.

- Seçili bir sürüm için `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri onaylayın**. Orijinal `--release`, `--manifest` özetini ve `--node-id` değerini sağlayın. Bu, başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam bir durdurma için `omnitron stack confirm-stop <project> <stack>` ile **orijinal işlemi onaylayın**. `--operation`, `--source-node` ve `--source-host` değerlerini incelenmiş durdurma işlemiyle eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>`, bir ön koşul başarısız olduktan sonra atlanan uygulamaları önizler. `--review` sağlamadan önce önerilen listeyi doğrulayın.

### Kesintiye uğramış bir kurulumu inceleyin {#inspect-an-interrupted-installation}

Kesintiye uğramış pasif bir aşama için nitelikli bir denetçiyle `omnitron fleet rollout inspect-stage-fence <node>` komutunu kullanın. Karşılık gelen Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana makine ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation`, ölü bir yükleyiciyi ve kirasını inceler. Yalnızca kayıtlı örnek üzerindeki incelenmiş kirayı emekliye ayırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Makbuzunu çalıştırmayla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'ı arka planda başlatır. Geçerli çalışma dizinindeki veya herhangi bir
üst dizindeki `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek                      | Etki                                                                 |
| ---------------------------- | -------------------------------------------------------------------- |
| `-c, --config <path>`        | `omnitron.config.ts` için açık yol                                   |
| `-p, --project <name>`       | Başlangıç proje adı (varsayılan: CWD'den otomatik algılama)          |
| `-f, --foreground`           | Daemon'ı terminale veya denetleyiciye (supervisor) bağlı çalıştırır  |
| `--no-infra`                 | Docker altyapı provizyonunu atlar                                    |
| `--no-watch`                 | Daemon genelinde dosya izlemeyi devre dışı bırakır                   |
| `--master`                   | İlk çalıştırma: bir kümede master olarak yapılandırır                |
| `--slave [host:port]`        | İlk çalıştırma: slave olarak yapılandırır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp`   | Otomatik console UI başlatmayı açar/kapatır                          |

Ön plan başlatma, kontrolü CLI çıkış işleyicisine değil daemon yaşam döngüsüne devreder. Süreç, başlatma sonrasında RPC sunmaya devam eder; kapatma işlemini Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` komutu bu durumu bildirir ve ikinci bir denetleyici başlatmadan döner.

### `omnitron down` {#omnitron-down}

Daemon'ı durdurur — bu bağımsız kuruluma ait yönetilen tüm projeleri, stack'leri ve
altyapı konteynerlerini düzgün bir şekilde kapatır. Genel `--json` bayrağını
destekler ve kapatma başarısız olursa veya daemon'a ulaşılamazsa sıfırdan farklı
bir çıkış koduyla sonlanır.

### `omnitron release preflight` {#omnitron-release-preflight}

Derleme araçlarının kullanılabilirliğini, yapılandırılmış builder kapasitesini,
etkin ve kuyruktaki işleri ve paylaşımlı depo (shared-store) yayınlama desteğini
inceler. CI veya pipeline geçitleri için `--json` seçeneğini destekler.

### `omnitron release builds [project]` {#omnitron-release-builds}

Denetleyici derleme işlerini listeler; isteğe bağlı olarak kayıtlı tek bir
`[project]` ile sınırlandırılabilir. Ajan veya CI istemcileri için `--json`
seçeneğini destekler.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Geçitleri, ilerleme durumu ve son hatası dahil olmak üzere tek bir derleme işini
kimliğe (ID) göre okur. İş tamamlanana kadar aşama geçişlerini gözlemlemek için
`--follow` bayrağını verin; `--json` seçeneğini destekler.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Diğer projelerin tuttuğu yuvaları etkilemeden kuyruktaki veya yürütülmekte olan
tek bir derleme işini kimliğe (ID) göre iptal eder. `--json` seçeneğini destekler.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanarak yerel veya
uzak bir stack için dağıtım kabul kararını okur. `--json` seçeneğini destekler
ve ret durumunda sıfırdan farklı bir çıkış koduyla sonlanır.

| Seçenek | Etki |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: aynı owner ve korunan konteynerler üzerinde bir uygulama yeniden başlatmasını inceler |
| `--add-application <name>` | `--infrastructure preserve` ile birlikte, `stoppedStackReconciliation` özelliğini destekleyen bir alıcıda tek bir bağımsız uygulama (başlatma bağımlılığı veya migrasyonu olmayan) eklenmesini inceler |
| `--return-expansion <digest>` | `--infrastructure preserve` ile birlikte, tek uygulamalı bir genişlemeden geri dönüşü inceler (elde edilen incelemeyi `stack start --deployment-review <digest>` komutuna aktarın) |
| `--prepared <digest>` | Hazırlanmış kesin bir değiştirme kaynağını yeniden denetler |
| `--recovery-release <id>` | Migrasyonu yapılmış şema üzerinde yazma işlemleri için nitelendirilmiş bir dönüş sürümünü inceler |
| `--recovery-run <uuid>` | Kurtarma sürümü için yerel nitelendirme çalıştırma kimliği |
| `--recovery-probe <commit>` | Nitelendirilmiş uygulama kurtarma yoklamasının tam Git commit'i |
| `--first-write` | Eklemeli (additive) bir migrasyon için denetlenen uygulamaları ve ilk yazma kabulünü inceler |
| `--verify-run <uuid>` | İlk yazma incelemesi sırasında yerel kapatılmış bir fiziksel kopyayı yeniden okur |

### `omnitron ping` {#omnitron-ping}

Daemon'ın soketi üzerinden yanıt verip vermediğini yoklar. Çıkış kodu `0`
ulaşılabilir olduğu anlamına gelir; sıfırdan farklı bir değer daemon'ın kapalı
veya ulaşılamaz olduğunu gösterir. `--json` seçeneğini destekler.

### `omnitron kill` {#omnitron-kill}

`omnitron down` yanıt vermediğinde yerel daemon sürecini zorla sonlandırır.
Uygulamaların düzgün bir şekilde boşaltılmasını (draining) gerçekleştirmez;
sonrasında çalışan süreçleri ve owner makbuzlarını inceleyin.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platformun süreçlerini işletim sistemine kaydeder. Yerleşik (resident) modda,
bağımsız guardian arka ucu (backend) denetlerken owner uygulamaları çalışır
durumda tutar. Bağlı (coupled) modda ise uygulama süreçlerinin sahibi de
daemon'dır; bu nedenle daemon'ın arızalanması uygulamaları kesintiye uğratabilir.
İşletim sistemi denetimi ile uygulama denetiminin sorumlulukları ayrıdır.

| Komut | Etki |
| ------- | ------ |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik mod, durdurulmuş bir arka uç (backend) ve owner gerektirir |
| `omnitron service install --prepare` | Süreçleri durdurmadan bağımsız owner/backend servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Kurulu bir owner sürümünü seçilen guardian/backend'den ayrı olarak hazırlar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Ayrılmış Linux servis hesabı, denetlenmiş gözetim kaydını yayınlar ve bir önceki sürümü korur. |
| `omnitron service system-pair <action>` | Ana makine yöneticisi ayrılmış systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma, birebir eşleşen incelemeyi gerektirir. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Ayrılmış Linux servis kimliği altında her iki korunan çalışma zamanı önizlemesini okur. |
| `omnitron service system-transition <operation>` | İncelenmiş bir systemd çifti geçişini (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`) denetler; uyumsuz ve reddedilmiş bir doğrudan operatör değiştirilirken `--recovery-review` önceki bir `prepared.json` dosyasının SHA-256 özetini de kabul eder. |
| `omnitron service user-operator <operation> --review <digest>` | Etkin Fleet kirası (lease) altında nitelendirilmiş, etkin olmayan bir Linux user-manager operatörünü (`inbox`, `place`, `inspect`) alır veya inceler. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Etkin Fleet kirası altında herhangi bir değişiklik yapmadan bir Linux user-manager önerisi hazırlar. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Kayıtlı ana makinede doğrulanmış bir operatörü ve Fleet kullanıcı planını bağlar (veya korunan onayı inceler). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Etkin Fleet kirası altında tam olarak onaylanmış user-manager komutunu bir kez yürütür (`execute`) veya gözlemler (`observe`) (gizli `omnitron service user-pair-maintenance --selector <hex>` çalışanı incelenmiş ağ geçidi bekletmelerini yönetir). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Bir Linux sistem teslim geçişi sırasında eski bir pasif hazırlama çitini (staging fence) inceler veya kurtarır |
| `omnitron service recover-installation` | Kesintiye uğramış bir işletim sistemi servis kurulumunu inceler veya kurtarır |
| `omnitron service uninstall` | Denetlenen daemon'ı durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetim yapıp yapmadığını ve ne raporladığını gösterir |

Hazırlık aşaması her iki rolü de varsayılan olarak seçilen mühürlü çalışma zamanına
ayarlar. `--owner-runtime`, halihazırda kurulu ve doğrulanmış başka bir owner'ı tam
SHA-256 özetiyle seçer. Yerel çalıştırılabilir dosyası ve beyan edilen yetenekleri,
seçilen arka ucu (backend) karşılamalıdır. İncelenmiş kapatma işleminden sonra aynı
owner özeti, seçilen arka uç özeti ve servis kapsamı ile kurulum yapın. Farklı kurulu
rolleri incelemek için durdurulmuş durumdayken `service install --prepare` komutunu
tekrarlayın. Kaydedilen plan hâlâ aynı örneğe (instance), yürütme dizinine, kapsama
ve yerel servislere ait olmalıdır; geçerli kabukta bulunmayan gizli bilgiler (secrets)
dahil olmak üzere doğrulanmış özel ortamı birebir korunur. Geçersiz kayıtlı veriler
hazırlığı reddeder. Kurulum, çalışma zamanı işlem kilidi altında katı rol eşleştirmesini
korur ve durdurulmuş süreçler ile dingin (quiescent) yerel servisler gerektirir;
yalnızca eksik bir PID yeterli değildir. Servisleri otomatik olarak durdurmaz, yedek
bir seçenek seçmez veya eski bir owner'ın yeteneklerini yükseltmez. Yalnızca arka uç
güncellemeleri `backend upgrade` komutunu kullanır ve mevcut owner'ı korur.

| Platform | Kapsam (`--scope user\|system`) | Yazılan dosyalar |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (master için varsayılan) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |
| Linux | `system` (slave için varsayılan) | `/etc/systemd/system/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |

**Yeniden başlatmalar yalnızca çökme durumundadır**, bu nedenle `up` ve `down`
komutları önceki anlamlarını korur. Düzgün bir `omnitron down` işlemi 0 koduyla
çıkar ve kapalı kalır; bir çökme veya `SIGKILL` olağandışı şekilde sonlanır ve
süreç yeniden başlatılır (launchd üzerinde `KeepAlive={SuccessfulExit:false}`,
systemd üzerinde `Restart=on-failure`). Servisi kurmak `down` komutunu elinizden
almaz.

Bağlı (coupled) modda denetleyici, `omnitron up` komutunun çatalladığı (fork) aynı
`daemon-entry.js` dosyasını çalıştırır — iki başlatıcısı olan tek bir daemon kod
yolu — ve bu giriş noktası tek örnekli (single-instance) bir PID koruması tutar;
böylece ikisi hiçbir zaman aynı anda bağlanamaz.

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9 itibarıyla bir kaynak uygulamayı başlatmak veya yeniden başlatmak,
başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Onarılmış bir paket kurulumu,
uygulama kaynak dosyaları değişmemiş olsa bile yeniden çözümlenir. CLI ve RPC yalnızca
çevrimiçi olduğu doğrulanan uygulamalar için başarı bildirir; yeniden denemeden önce
başarısız olmuş veya devam eden bir başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanı pnpm kancasını ve dağıtım kilit dosyasını (lockfile) hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve onu izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir; `--reuse-only <digest>` doğrulanmış bir derlemeyi yeniden derlemeden yeniden kullanır |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, gözden geçirilmiş altyapı üzerinde durdurulmuş bir yerel çalışma ağacını başlatır ve izlemeye devam eder. Tek seferlik çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>] [--explain]` | İçe aktarımları doğrular ve etkin kaynağı gösterir. Bir yığın için, SDK çıktılarını ve mevcut sahip nesillerini kaydedilmiş yenileme makbuzlarıyla (receipt) karşılaştırır. `--explain`, sahiple iletişim kurmadan (`admission: "not-checked"`) yerel kayıt defteri meta verileri, checkout revizyonu/ağacı, lockfile/girdiler, çözümlenmiş SDK sürümleri ve `previous.identity` (`device-changed-without-uuid`; yeni macOS makbuzları APFS birim UUID'si + inode bağlar) üzerinde çevrimdışı bir tanılama çalıştırır. Global `--json` seçeneğini destekler. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Diğer yığınlara dokunmadan, değişmemiş ve kabul edilmiş bir kayıt defteri SDK'sı üzerinde tek bir yeni `preserve` başlatmasını (veya yalnızca bildirilmiş `staticCheckoutFiles` ile sınırlı bir değişikliği) onaylar. Depo nesne biçimiyle eşleşen tam küçük harfli SHA-1 (40 hex) veya SHA-256 (64 hex) tüketici commit kimliklerini kabul eder. |
| `omnitron sdk prepare [checkout] --check` | Bir sonraki geliştirme seçiminin kurtarma anlık görüntüsü (snapshot) gerektirip gerektirmediğini öğrenir. Tüketiciler hizmet verirken bunu saklamak için `--check` seçeneğini kullanmayın. |
| `omnitron sdk reconcile --stack <name> --check` | Kaydedilmiş bir SDK başlatmasını sahibe karşı inceler. Onaylanmış (acknowledged) bir başlatmayı doğrulamak için `--check` seçeneğini kullanmayın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuş durumdayken mevcut dosyaları gözden geçirir. `--review <digest>` gözden geçirilmiş durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Açık geri alma yapıtlarıyla (rollback artifacts) gözden geçirilmiş dondurulmuş bir kayıt defteri SDK geçişini geri yükler veya hazırlar (tam SHA-1/SHA-256 tüketici nesne kimliklerini doğrular; önceden SDK makbuzu olmayan ilk geçişte `plan.before.rollbackPatch` altında geri alma için commit edilmiş tek bir tam `@omnitron-dev/prism` yamasını saklayabilir; farklı bir pnpm sürümünü sabitleyen eş yerel bir projeyi incelerken `OMNITRON_SDK_INSPECTION_PNPM` değişkenini mutlak pnpm ikili dosya yoluna ayarlayın) |
| `omnitron sdk vendored` | Commit edilmiş SDK arşivlerini geri yükler ve bunların lockfile bütünlüğünü, kurulu dosyalarını ve geçişli (transitive) paketlerini doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan saklanan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` seçeneğini kabul eder. Geliştirici seçimi makineye yereldir.
İzleyici `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka planda bir
izleyici oluşturmaz. Bu komutu çalışır durumda tutun veya çıktıktan sonra yeniden başlatın.

`recover`, doğrulanmış dosya sahipliğine sahip saklanmış bir geçiş ve durdurulmuş
kaynak uygulamalar gerektirir. `--stack` ile belirtilen yerel yığını da denetler.
Kesintiye uğramış bir derleme veya kurulum öncesinde sahipliği kaydedilmemiş ilgisiz
düzenlemelerin veya çıktıların üzerine yazmayı reddeder. Kurtarma işlemi baytları
ve bağlamaları geri yükler; uygulamaları yeniden başlatmaz veya hazır olduklarını
onaylamaz. Çalışmaya devam etmeden önce `sdk status` çıktısını ve gözden geçirilmiş
yığın durumunu inceleyin.

Omnitron 0.4.9 itibarıyla `sdk status` mevcut Turbo derleme girdilerini, yerel
Node üreticisini ve çıktı özetlerini (digest) de doğrular. Yalnızca kaydedilmiş
derleme kontrol noktasıyla eşleştiklerinde güncel bir derleme bildirir. Değişen
kaynaklar veya bağımlılıklar, tamamlanmamış bir derleme veya daha eski bir kontrol
noktası yeniden derleme için `sdk dev` gerektirir; inceleme komutu hiçbir zaman
kurulum, derleme veya uygulama yeniden başlatması yapmaz.

Doğrulanmış bir kayıt defteri SDK kurulumu çalıştıran bir yığın için `sdk status --stack`,
kabul edilmiş `local-sync` çalışma zamanı güncellemeleri zinciri tarafından üretilen
yeni uygulama nesillerini de doğrular (bağlı bir `registeredPath` fiziksel `root`
dizinine çözümlendiğinde ve hizmet veren nesiller, sahip kimliği, saklanan durdurma
kimliği ve envanter prepare, admit, restore ve accept aşamalarında eşleştiğinde
`runtime update prepare` tarafından eklenen salt okunur `registrySdk` temel çizgisini
kullanarak). `registrySdk` yalnızca `sdk status --stack` için bir temel çizgi kanıtıdır —
hiçbir zaman kurulum makbuzlarını değiştirmez veya SDK seçimi, kurtarma, uzlaştırma ya da
geçiş için yetki vermez; ayrıca iptal edilmiş bir plan, geri alma, düz durdurma/başlatma,
`preservationRenewal` veya değiştirilmiş checkout tarafından üretilemez. SDK saklama
sırasında ilerleme satırları tamamlanan normal dosyaları, sembolik bağlantıları ve mantıksal
MiB miktarını en fazla 2 saniyede bir (ve `verify` aşamasında bir kez) bildirir.

SDK izleme, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9 itibarıyla izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini izler; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreteçler (generators) ve paylaşılan yapılandırmalar dahil olmak üzere derleme girdilerini Turbo içinde bildirin. Desteklenmeyen veya sınırsız izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler sonrasında işlenir. Üretilen çıktılar ve kurulu bağımlılıklar yeniden derleme döngüsü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

Bir *proje*, birçok adlandırılmış yığına sahip tek bir depodur. Depoyu bir kez
kaydedin; alt dizin yapılandırmaları bu sahibe yığınlar sağlar. Bileşim ve güvenli
konsolidasyon için bkz. [projeler ve yığınlar](./projects.md).

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu tek seferliğine kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Her kaynak yığını içe aktarır; isteğe bağlı `--registration` daha eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | İçe aktarılmış bir kaynağı, uygulamaları yeniden başlatmadan bağımsız bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıkları ve kapsam uyarılarını gösterir; global `--json` seçeneğini destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini (bootstrap) tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Yığın yönetimi {#stack-management}

Bir *yığın* (stack), bir proje içindeki adlandırılmış bir ortamdır (tipik
değerler: `dev`, `staging`, `prod`). Yığınlar, dağıtımları ve altyapıyı
projenin uygulamalarının bir alt kümesiyle sınırlar.

| Komut | Etkisi |
| ------- | ------ |
| `omnitron stack list [-p project]` (takma ad `stacks list`) | Tüm projelerdeki tüm yığınlar (`-p, --project` ile filtreleyin) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir yığın oluşturur (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir yığını siler |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığın içindeki uygulama bazlı durum (ve isteğe bağlı uzak dağıtım onay beklemesi) |
| `omnitron stack progress <project> [stack]` | Yığın, düğüm ve uygulama başına işlem kimliğini ve varsa sürüm kimliğini içeren en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesi salt okunur ön koşul kontrolleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı (`--checkout-restart`, checkout ağ geçidi yeniden başlatma kurtarmasından önceki yerel arka uç ile köprü kurar). Uygulamaları bulduğu şekilde durdurulmuş veya çalışır halde bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Korunan konteynerlere sahip çalışan bir yerel çalışma ağacı (working-tree) yığınında [yerel ağ geçidi Lua yeniden yüklemesinin](#reload-local-gateway) yönetici önizlemesi veya onayı (`--revalidate`, bir Docker yeniden başlatmasından sonra kontrol eder). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Uygulamaları başlatmadan soğuk başlangıç sonrasında yerel ağ geçidi değişikliğini inceleyin.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Eksik bir sürümü yapılandırılmış depodan alır, hedef kabulünü kontrol eder ve arşivleri yerel veya uzak bir yığında hazırlar (stage) |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığını başlatır. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir ve sonraki başlatmalarda yeniden kullanılır. `--infrastructure preserve` ile `--add-application` / `--return-expansion`, tek uygulamalı bir genişletmeyi uygular veya geri alır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel yığını kayıtlı kaynağından başlatır ve sürüm seçimini temizler. Yalnızca sürüm (release-only) yığınları bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme durdurmasındaki düğümlerde tutulan sürümü sürdürür. Kısmi ve onaylanmamış sonuçlar sıfır olmayan çıkış koduyla sonlanır. `--json` çıktısında her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ile her hedefi inceleyin. Varsayılan davranış birimleri (volumes) koruyarak uygulamaları ve konteynerleri durdurur. Konteynerleri ve sahipliği koruyarak yalnızca uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti (digest) kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını gösterir (konteynerler, portlar) |

Yalnızca uygulamalara yönelik bir bakım durdurması, otomatik uygulama sürdürmeyi
de devre dışı bırakır ve seçili sürümü korur. Bir arka uç veya sahip (owner)
yeniden başlatması uygulamayı tekrar başlatmaz; açıkça `stack start` kullanın. Her
iki durdurma modu da aynı izinleri, incelemeyi, yürütme çitini (execution fence)
ve düğüm başına makbuzları paylaşır. Korumayı onaylayamayan eski bir uzak düğüm,
yıkıcı bir geri dönüş almak yerine hazırlığı engeller. Bkz.
[onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel Docker yeniden başlatması sonrası {#revalidate-local}

Aynı konteynerler yeniden sağlıklıysa ancak gözlemlenen nesil (generation)
değişmişse, bir yönetici çalışan arka uç üzerindeki kanıtları inceleyebilir.
Bunun için kendi altyapısına sahip kayıtlı bir yerel yığın, tutulan bir tahsis
(allocation) ve mevcut bir koruma (preserve) başlangıç onayı gerekir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, yığını, konteyner kimliklerini ve değişiklikleri
karşılaştırın. Onaylayıp onaylamamaya karar vermeden önce `data.launch` alanını
inceleyin.

| Ne değişti? | `data.launch` | Onayın etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kayıtlı başlatma onayı geçerliliğini korur. |
| Yalnızca yerel (native) gözlem farklı | `renew` | Omnitron bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme yeni gözlemi alır. Kayıtlı başlatma değişmeden kalır. |

Başlatma kendi incelemesini gerektiriyorsa,
`omnitron stack start sample dev --infrastructure preserve --dry-run` ile inceleyin.

Onaylamak için tam `data.digest` değerini
`omnitron stack revalidate sample dev --review <digest>` komutuna geçin. Bu
işlem konteynerleri tekrar inceler. Yedek bir konteyner veya değişmiş bir sahip,
yapılandırma ya da giriş (ingress) bağlaması onayı engeller. Her iki adım da
uygulamaları başlatmaz, konteyner sağlamaz, sürüm seçmez veya veritabanı geçişi
(migration) çalıştırmaz.

### Yerel ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi konteynerine sahip, çalışan ve bağımsız olarak
sahiplenilmiş bir yerel çalışma ağacı yığınında yönetici; uygulamaları
durdurmadan veya konteyneri değiştirmeden, iki farklı 40 karakterlik Git commit'i
arasında değişen tek bir mevcut `lua/*.lua` dosyasını (`0644` modu) inceleyip
yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme her iki commit'i yerel Git nesnelerinden okur; HEAD'in, Git dizininin
(index) ve canlı bağlanmış (mounted) dosyaların `--to` ile eşleştiğini
doğrular; dört salt okunur ağ geçidi bağlamasını (`nginx.conf`,
`docker-entrypoint.sh`, `maintenance.html`, `lua`) doğrular ve 64 karakterlik
bir SHA-256 `digest` ile birlikte `operation: "reload"` (veya önceden onaylanmış
bir yeniden yükleme yalnızca izleyici mutabakatını bekliyorsa `"adopt"`)
döndürür. `--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme, OpenResty yapılandırmasını test eder,
`~/.omnitron/gateway-reloads/<container-id>/checkout.json` altında özel bir
niyet makbuzu kaydeder, bir `HUP` sinyali gönderir, aynı ana süreç (master)
altında yedek çalışanları (worker) bekler ve yalnızca `launch` değeri `renew`
olduğunda kayıtlı başlatma onayını yeniler. Onay sırasında RPC alındısı
kaybolursa CLI, `outcome: "unknown"` ile sıfır olmayan bir çıkış koduyla sonlanır
ve otomatik olarak yeniden denemez; başka bir işlem yapmadan önce yığını ve
önizlemeyi tekrar inceleyin.

Devre dışı bırakılmış bir yerel yığın için, mevcut tamamlanmış
`--keep-infrastructure` durdurmasıyla birlikte `--retained-stop <uuid>` kullanın
(etkin bir altyapı izleyicisinin çalışmadığı soğuk bir ağ geçidi durdurması,
`stack stop --keep-infrastructure --dry-run` çıktısında `coldGateway: true`
ayarlar ve `retainedGatewaySha256` kaydederek bağımsız envanter onayının yanı
sıra açık bir `--review <digest>` gerektirir). `--revalidate` ve
`--retained-stop` birbirini dışlar ve `--retained-stop` küçük harfli bir v4 UUID
olmalıdır. Tutulan her konteyner kimliğini, başlangıç zamanını ve Lua karmasını
(hash) kontrol edin. `--review <digest>` eklerken aynı commit'leri ve durdurma
UUID'sini koruyun. Önizleme ve onay `savedStart: null` ve
`launch: "separate-review-required"` bildirir. Uygulamalar durdurulmuş halde
kalır. Ağ geçidi makbuzu bir SDK, yedekleme veya veritabanı geçişi için yetki
vermez.

### Korunan altyapı ile yeniden başlatma {#restart-with-preserved-infrastructure}

Tutulan bir sürüm için, yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenen durdurmadan sonra, tam olarak o başlatma için döndürülen özeti kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması, sürüm kabulünü ve yerel altyapı kanıtlarını yeniden kontrol
eder. Altyapı sağlamayı, kurulumu, geçişleri (migrations), statik yüklemeleri ve
ortam sağlamayı atlar; bir uyuşmazlık başlatmayı reddeder. Bir çalışma zamanı veya
kurulum yolu değişikliği önceki özeti geçersiz kılabilir ve yeni bir inceleme
gerektirebilir.

`stack stop --keep-infrastructure` kalıcı olarak koruma ilkesini seçer. Düz bir
başlatma veya otomatik başlatma, bunu sessizce mutabakat (reconciliation) ile
değiştiremez. Açıkça belirtilen `--infrastructure reconcile`, ayrı olarak
incelenen bir sağlama, kurulum ve geçiş işlemidir. Sorumluluk sınırı için bkz.
[altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console içinde **Stacks → Diagnose** altında da görünür. JSON çıktısı
`checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred`
kapsamını içerir. Çıkış kodu `0`, ön koşul kontrollerinin (muhtemelen
planlanan oluşturma/indirmelerle) geçtiğini; `1` engelleyiciler bulunduğunu; `2`
kanıtların eksik olduğunu veya isteğin başarısız olduğunu gösterir. Başarılı bir
ön koşul kontrolü, veritabanı geçişlerini veya uygulama başlatmayı doğrulamaz.
Herhangi bir sağlama veya geçiş işlemi gerçekleştirilmez.

Yerel Docker kontrolleri; bildirilen konteyner sahipliğini, belirtim
değişikliklerini, sağlığı, imaj ve adlandırılmış birim (named-volume)
kullanılabilirliğini, bağlama noktalarını (bind mounts) ve ana makine port
çakışmalarını içerir. Uzak hedef ana makine kontrolleri açıkça eksik
bırakılır; `infra inspect` ve `node check` tamamlayıcı kanıt sağlar. Proje
yapılandırması, arka plan hizmetinin (daemon) yüklediği yapılandırmadır; proje
yapılandırma dosyalarını düzenledikten sonra yeniden yükleyin.

### Durdurulmuş bir yığını incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Neyi belirler |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Yetkin derleme makinesinde taşınabilir dağıtım bildirimlerini yakalar. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana makine yapılandırmasını ve birim özetlerini okur. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu bir özel yapılandırmayı onaylar (attest) ve Linux alıcısında kısa ömürlü pasif bir kurulumu yetkilendirir. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini kullanarak incelenen ana makine yapılandırmalarını kurar. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış parmak izlerini kullanarak, verilmiş Monero mainnet alt adreslerini bir cüzdana karşı kontrol eder. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Durdurulmuş bir yığının sürümünü ve alıcısını inceler. Döndürülen özeti `--review` parametresine geçmek bu yerleşimi kaydeder (başlatmaları `stack confirm-start --journal-run <ids...>` ile onaylayın). |

Bir yerleşim kararı hedefi belirler. Başlatmadan sonra çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch`, bir uygulama için kaynak gözlemini kontrol eder. Kaydını incelemek için `omnitron watch status <app>` (mevcut olduğunda `Source build <state> · attempt <N> · accepted <N|none>` çıktısını verir), süreç çalışırken askıda tutmak için `omnitron watch suspend <app>` ve gelecekteki değişiklikler için bu kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` komutunu kullanın.

Bu komutlar bir `[app]` argümanı alır. Uygulama belirtilmediğinde yönetilen **tüm** uygulamalar üzerinde çalışırlar.

`start`, `stop` ve `restart` yalnızca metin çıktısı üretir ve bir eylem başlatmadan önce `--json` ile `OMNITRON_OUTPUT=json` seçeneklerini reddeder. Ortaya çıkan uygulama durumunu yapılandırılmış biçimde gözlemlemek için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Adlandırılmış bir uygulamayı çalışan daemon üzerinden başlatır. Filo genelinde bir başlatma, durdurulmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçilen uygulamaları durdurur. Zorla durdurma istemek için `--force` geçirin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Adlandırılmış bir bootstrap uygulaması için denetlenen alt süreçleri sırayla yeniden yükler; ilk alt süreç hatasında, kimlik değişikliğinde veya 30 saniyelik sağlık zaman aşımında durur. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam bir yeniden başlatma çağırır. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam uygulama adını kullanın. Mevcut bir uygulama, proje yeniden yüklemesinden sonra dahil olmak üzere kayıtlı başlatma tanımını kullanır. İki yığın tarafından paylaşılan kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tanıtıcı eksik olduğunda `start` ve `restart`, eşleşen proje ve yığından bir bildirim kabul eder. Adlandırılmış bir başlatma daemon'a ulaşamazsa hatayla çıkar. Daemon'ı `omnitron up` ile başlatmak yapılandırılmış yığınlarını da başlatabilir. Yönetilen her uygulamayı hedeflemek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. Daemon kullanılamıyor mesajından veya kopan bir bağlantıdan sonra körü körüne yeniden denemek yerine gözlemlenen uygulama durumunu her zaman `omnitron list --json` ile doğrulayın. Açık bir daemon kapatması için `omnitron down` kullanın.

Adlandırılmış bir `stop`, geçerli süreç grubunu kontrol eder; etkin bir yığında uygulama hariç tutmayı kalıcı hale **getirmez**. Daha sonraki bir yığın başlatması veya önyükleme kurtarması bu uygulamayı yeniden başlatabilir. Başarılı bir durdurma alındısını, bir portun veya iş yükü kimliğinin yerine geçecek bir süreç için kullanılabilir kalacağının garantisi olarak kullanmayın. `stack stop`, **tüm yığın** için kalıcı niyet kaydeder; kardeşleri aktif kalırken tek bir uygulamayı hariç tutmanın yerine geçmez. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) alt düzey sınırı sağlar, ancak genel uygulama bazlı yaşam döngüsü henüz bu garantiyi sunmaz.

## Bilgi {#information}

| Komut | Etki |
| ------- | ------ |
| `omnitron list` (takma ad `ls`) | Uygulama başına bir satır, ardından her topoloji süreci için bir satır |
| `omnitron status` | Daemon genelinde özet (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenmiş ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç yapılandırması yazar. Mevcut bir yapılandırmanın üzerine yazmak onay veya açıkça `--force` gerektirir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için çerçeve bildirimlerini ve yapılandırmayı önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` çıkış durumuyla sonlanır. Etkileşimsiz değiştirme `--force` gerektirir. Omnitron 0.4.15 itibarıyla `--automation`, `--database` ve `--service`, yeni bir [proje başlangıcı](./projects.md#choose-a-project) için bağımsız yetenekler seçer. Mevcut çalışma alanları için [kayıt rehberini](./projects.md#bring-an-existing-project) izleyin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır, uygulamanın süreç topolojisinin bir girdisidir ve sütunlarından ikisi tek bir sayının ifade edemeyeceği bir bilgiyi gösterir.

`instances > 1` bildiren bir havuz girdisi birden fazla süreç çalıştırır ve satır bunlardan birinin pid'ini yazdırır; bu nedenle canlı çalışan sayısını da yazdırır: `transform (worker) ×2`. Bu sayı topolojinin bildirdiğinden saptığında sarı renkte `×1/2` olarak gösterilir; `doctor` aynı sapmayı bir bulgu olarak raporlar.

Bu satırın yeniden başlatmalarını sayan bir mekanizma olmadığında `RST`, `0` yerine `-` gösterir. Denetleyici alt süreç başına bir yeniden başlatma sayısı tutar ve bir havuz denetleyici alt süreci değildir; bu nedenle bir havuz satırı için doğru yanıt izlenmediğidir. `0` göstermek "hiç yeniden başlatılmadı" ile "sayılmıyor" durumlarının aynı görünmesine yol açardı.

`UPTIME`, satırın pid'ini yazdırdığı sürecin çalışma süresidir — uygulamanın değil. Bir haftadır ayakta olan bir uygulamanın altında bir saat önce yeniden başlatılan bir alt süreç bir saat olarak görünür.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Bu komut, Console **System** ile aynı sınırlı toplayıcıları kullanır. Adlandırılmış bir düğüm, kimliği doğrulanmış ağ örgüsü üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, tamlığı ve eksiksiz anlık görüntüyü içerir. Toplayıcı bazlı hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; kullanılamayan, bayatlamış ya da kısmi bir okumayı veya çok ileri gitmiş bir ana makine saatini gösterir. JSON yine de başarılı olan her ölçümü içerir.

Bir yığın başlatması da sonucunu JSON olarak sunar. `outcome: "confirmed"` durumu; çalışan bir yığın, bildirilen her uygulamanın çevrimiçi olması ve eksik altyapı ya da düğüm bulunmamasını gerektirir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Yerleşik mod, bağımsız sahip ve arka uç koruyucu servisleri kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip hatası sınırları için [arka uç değiştirme](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri izleyin. Daemon'ın kendi günlüğünü okumak için `[app]` argümanını belirtmeyin.

| Seçenek | Etki |
| ------ | ------ |
| `-f, --follow` | Yeni girdileri canlı akışla izler |
| `-n, --lines <N>` | Son N girdiyi gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için asgari önem düzeyi. Tam eşleşme için `unknown` veya uygulama tarafından tanımlanan bir düzey kullanın. |
| `-g, --grep <pattern>` | Mesaj düzenli ifadesine (regex) göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışı olduğunda otomatik geri dönüş) |
| `--status` | Yerel yakalama, kalıcı kuyruk ve veritabanı işleme durumunu gösterir |
| `--node <name-or-id>` | Kayıtlı bir uzak düğümden çoğaltılmış kayıtları okur; asla yerel dosyalara geri dönmez |

Üretim tanılama işlemleri için tam uygulama tanıtıcısını kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik önekini çözümler ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file` birbirini dışlar. Yerel makine için `--node` seçeneğini kullanmayın. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Süreç bazlı canlı durumu, CPU kullanımını, RSS belleğini ve yeniden başlatma sayılarını gösteren etkileşimli terminal panosu. Çıkmak için `q` tuşuna basın; `--json` seçeneğini reddeder.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden alınan bileşik daemon ve uygulama sağlık raporu. Tam daemon özeti için `[app]` argümanını belirtmeyin; `--json` seçeneğini destekler ve genel durum bozulmuş veya sağlıksız olduğunda sıfır olmayan bir çıkış koduyla sonlanır.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Geçerli CPU, bellek, gecikme, RPC sayaçları ve metrik depolama onayının (`storage.status`) anlık görüntüsü. `--json` seçeneğini destekler.

| Seçenek | Etki |
| --- | --- |
| `--local-postgres-waits` | Yerel kontrol düzlemi PostgreSQL profilini kullanarak toplu beklemeleri, tablo sayaçlarını, tüm veritabanı `databaseBytes` değerini, ilişki boyutlarını (`metrics_samples`, `logs`, `sync_ingested`) ve `metrics_samples` dizin boyutlarını/taramalarını inceler |

### `omnitron telemetry reset` {#telemetry-reset}

Yöneticiler metrikleri ve operasyonel günlükleri CLI veya Console üzerinden ayrı ayrı sıfırlayabilir.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Yöneticiler seçilen geçmişin boyutunu `--dry-run` (varsayılan) ile önizleyebilir. `--scope`, `metrics`, `logs` veya `both` değerlerini kabul eder. `--review` ve `--receipt` küçük harfli bir v4 UUID gerektirir ve birbirleriyle veya `--dry-run` ile birleştirilemez; yinelenen `--scope`, `--review` veya `--receipt` bayrakları ile fazladan konumsal argümanlar reddedilir. Sıfırlama işlemi, denetleyicinin PostgreSQL veritabanındaki (`public.metrics_samples` ve/veya `public.logs`) tüm uygulamalar için bu geçmişi, senkronize edilmiş kopyalar dahil olmak üzere kalıcı olarak siler. Denetim kayıtları, senkronizasyon alındıları, günlük dosyaları, yedekler ve uzak veritabanları bozulmadan kalır. Sıfırlamadan sonra kuyruğa alınmış veya yeni girdiler görünebilir.

İki dakika içinde aynı oturum ve kapsamda `--review <uuid>` ile bir kez onaylayın. Başlatma öncesi doğrulama hataları `outcome: "not-started"` bildirir. Onay yanıtı kaybolursa CLI `1` çıkış durumuyla sonlanır ve `{ scope, outcome: "unknown", receiptCommand }` döndürür; sıfırlamayı tekrarlamak yerine aynı kapsamla `--receipt <uuid>` seçeneğini inceleyin.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, beyan edilen hazırlık durumunu ve HTTP/TCP erişilebilirliğini denetler. Canlı bir süreç veya HTTP 200 yanıtı, başarısız olmuş bir uygulama denetimini geçersiz kılamaz. Uygulama adı belirtilmediğinde tüm yerel uygulamaları ve bildirilen yığın altyapısını kapsar.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` kullanın. Herhangi bir denetim bozulmuş veya sağlıksız olduğunda hem insan tarafından okunabilir mod hem de JSON modu 1 çıkış durumuyla sonlanır; JSON çıktısı tekil denetimleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Henüz kayıt defterinde izlenmeyen Omnitron tarafından yönetilen süreçleri ve kapsayıcıları ortaya çıkarmak için `OmnitronDiscovery.scanAll` aracılığıyla yerel Docker kapsayıcılarını ve kayıtlı SSH ana makinelerini tarar. Mevcut bir filoyu sisteme dahil ederken yararlıdır.

## Ölçekleme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında bildirilen bir süreç havuzunu yeniden boyutlandırır. Süreç adı zorunludur; klasik uygulamalar ve tekil (singleton) süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tam sayı olmalıdır. Sabit bir havuz, 1 ile yapılandırılmış `maxInstances` değeri (maksimum yapılandırılmadığında bildirilen boyut) arasındaki değerleri kabul eder. Otomatik bir havuz, bildirilen başlangıç boyutunu minimum olarak korur ve yapılandırılmış maksimumunu ya da belirtilmediğinde başlangıç boyutunun dört katını kullanır.

Bu işlem yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını yeniden yazmaz; yeniden başlatma bildirilen boyutu geri yükler ve otomatik ölçekleme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını bildirir. Aracılar için `omnitron --json scale <app> <count> --process <name>` komutu isteği, gözlemi ve `lifetime: "until-restart"` alanını döndürür. Gönderilen bir istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa yeniden denemeden önce ilgili havuzu inceleyin.

Sahibin `processPoolResize@1` yeteneğini duyurması gerekir. Daha eski bir sahip, uygulamayı değiştirmeden isteği reddeder. Yalnızca arka ucu güncellemek bu yeteneği çalışan bir sahibe eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulumu tek seferde tarayarak sorunları, onları tespit eden
kanıtlarla ve çözen komutla birlikte raporlar.

Veritabanını daemon üzerinden değil doğrudan okur; çünkü şeması
kaybolmuş bir daemon yine de RPC'lere sorunsuz yanıt verebilir.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla
başlar; dolayısıyla bu tablo çıktının kullandığı listenin aynısıdır:

| Alan | Neyi inceler |
| ---- | ------------ |
| `daemon` | Yanıt verip vermediği, ne kadar hızlı yanıt verdiği, yakın zamanda yeniden başlatılıp başlatılmadığı, metrikleri toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ve alt süreçleri, ayrıca talep ettikleri portlar ile yanıt verdikleri portların karşılaştırılması |
| `disk` | Örnek dosya sistemindeki boş alan ve Linux RAID veya NVMe sağlığı. [Bir depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerleri, yerel yoklama güncellikleri (`infra.health-probe`), depolama/MinIO kapasite payları (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), yayımlanan portları ve yığından ayrılmış konteynerler |
| `db` | Erişilebilirlik, daemon'ın ihtiyaç duyduğu tablolar, bekleyen migrasyonlar ve `public.logs` ile `public.metrics_samples` tablolarındaki boyut/şişme (en eski satır yaşı ve `omnitron telemetry reset --scope <metrics\|logs> --dry-run` önizlemesi için yönlendirme dahil) |
| `build` | Derleme çıktısından daha yeni kaynak dosyalar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski bir daemon |
| `webapp` | Konsolun sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşmadığı |
| `logs` | Günün hatalarına tek bir mesajın hakim olması; tek bir mesaj öne çıkmazken tekrarların hakim olması; satırların iki kez saklanması; bir işlemin sınırsız biçimde yeniden denenmesi |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek ölçümünün gelip gelmediği |
| `project` | Daemon yerine doğrudan dosyadan okunan her kayıtlı projenin yapılandırması |
| `auth` | Hangi RPC yöntemlerinin kimlik bilgisi olmadan yanıt verdiği ve daemon'a bu ana makinenin dışından erişilip erişilemediği |
| `doctor` | Kendi adına başarısız olan bir kontrol; böylece bir eksiklik asla sessiz kalmaz |

| Seçenek | Etki |
| ------- | ---- |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |
| `--volumes-only` | Bağlı birimleri isteğe bağlı olarak incele (soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplanır, `capacityVaries` durumunu tespit eder) |
| `--compare-volumes <file>` | Mevcut bağlı birim gözlemlerini kaydedilmiş bir `--volumes-only` JSON anlık görüntüsüyle karşılaştır |

Herhangi bir bulgunun önem derecesi `error` olduğunda çıkış kodu
`1` olur; bu nedenle CI kapısı olarak kullanılabilir.

**"Sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir
kontrol, çalışıp hiçbir şey bulamayan bir kontrolden ayrı olarak
raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı beş kontrolü, yanıt vermeyen bir daemon
ise yedi kontrolü beraberinde devre dışı bırakır. O bölüm olmadan
sessiz bir eksiklik ile temiz bir sonuç aynı şekilde yazdırılır ve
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

`ok` "hiçbir şey bulunamadı"; `complete` ise "her şeye bakıldı"
anlamına gelir. Yalnızca `ok` alanını okuyan bir kapı, sağlıklı bir
kurulumu incelenmemiş bir kurulumdan ayırt edemez.

Bulgular kararlı bir `id` taşır — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` gibi. Bir `skipped` girdisi, kontrolün
raporlayacağı kimliği veya bir kontrolün birden fazla bulgu bildirdiği
durumlarda `prefix.*` biçiminde ön eki belirtir.

`project.config-unloadable`, ihtiyacınız olmadan önce bilmeye değer
bir bulgudur: daemon, yükleyemediği bir yapılandırmayla hiçbir uygulama
olmadan başlamak yerine başlamayı reddeder; dolayısıyla bu bulgu,
o projenin dizininde başarısız olan bir `omnitron up` komutunun size
söyleyeceği şeyin aynısıdır. Kontrol, daemon'a sormak yerine dosyaları
doğrudan okur; çünkü saatler önce yüklediği bir yapılandırmayı tutan
bir daemon, dosyanın o zamandan beri düzenlenip düzenlenmediğini size
söyleyemez.

### `omnitron storage roots` {#omnitron-storage-roots}

İsteğe bağlı denetleyici depolama toplu rezervasyonları için örneğe yerel
dosya sistemi kimliklerini (`device` + `inode`) önizleyin veya kaydedin
(`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve
`OMNITRON_STORAGE_SCRATCH_ROOT` ile beslenebilir):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Doğrudan yerel ana makineyi hedeflemek için `--native` ekleyin. Sanal
kökleri yapılandırılmış yönetilen bir ana daemon üzerinde bu kökler
ayrıca [denetleyici metrikleri rezerv korumasını](./observability.md#virtual-host-reserve-protection)
da etkinleştirir. Bkz. [Depolama kökleri ve toplu rezervasyonlar](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derinlemesine tanılama — sunulan servisler,
bellek dökümü, bekleyen istekler.

| Seçenek | Etki |
| ------- | ---- |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafiğini oluştur |
| `--format <mermaid|dot|json>` | Grafik biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafiği tek bir belirteç ve onun kapanışıyla sınırla |
| `--direction <ancestors|descendants|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulama üzerinde bir RPC yöntemi çağırın:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON gibi göründüklerinde JSON olarak, aksi halde
metin (string) olarak ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulamanın çözümlenmiş ortam değişkenlerini (proje, yığın ve
uygulama bazlı geçersiz kılmalar birleştirildikten sonra) gizli değerler
varsayılan olarak sansürlenmiş şekilde gösterin. `--json` seçeneğini
destekler.

| Seçenek | Etki |
| --- | --- |
| `--reveal` | Gizli değerleri açık metin olarak göster (yalnızca `admin`; `OmnitronDaemon.revealEnv` yöntemini çağırır ve denetim izine bir kayıt düşer) |

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç kontrollerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ----- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Bir uzak düğüm kaydet (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı kaldır |
| `omnitron remote list` | Kayıtlı uzak düğümleri listele |
| `omnitron remote status <alias\|uuid> [--health]` | Takma ad veya tam kayıtlı düğüm UUID'sine göre çalışan rolleri, sahip gözlemlerini ve uygulama süreçlerini incele (sınırlı hata kodlarıyla mevcut daemon/uygulama sağlığını dahil etmek için `--health` geçin) |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde toplu görünüm ve işlemler.

| Komut | Etki |
| ----- | ---- |
| `omnitron fleet status` | Filo genelindeki durum |
| `omnitron fleet health` | Filo genelindeki sağlık |
| `omnitron fleet metrics` | Filo genelinde toplanmış metrikler |
| `omnitron fleet list` | Kalp atışı güncelliği ve etkin yerleştirme kilidi revizyonlarıyla filo üyelerini listele |
| `omnitron fleet drain <member-id> [--apply]` | Tam uç nokta yerleştirme kilidini önizle (varsayılan) veya uygula; çalışan süreçler ayakta kalır |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Üye güncel bir kalp atışına (`<= 30s`) ve eşleşen revizyona sahip olduğunda yerleştirme kilidini önizle veya kaldır |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Çevrimdışı bir üye üzerindeki yerleştirme kilidini önizle veya kaldır ve üyeyi çevrimdışı olarak işaretle (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Daha önce yayımlanmış yerel bir statik varlık havuzunu sabitlenmiş istek ve makbuz baytlarına karşı doğrula |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | İş yüklerini durdurmadan doğrudan bir Linux sistem geçişini gözlemle |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Bir Linux sistem geçişini yönet veya incele (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external`, denenmemiş bir schema-5 planı üzerinde bağımsız olarak tamamlanmış doğrudan bir kurulumu mutabık kılmak için ana makinenin kabul edilmiş `runtime update status --journal` makbuz özetinden `--review <sha256>` gerektirir |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | İncelenmiş bir Linux kullanıcı yöneticisi operatör arşivini etkinleştirmeden yerleştir veya incele |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Kayıtlı bir Linux kullanıcı yöneticisini gözlemle ve ayrı onay için bir plan döndür |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | İncelenmiş bir kullanıcı yöneticisi planını uygulamadan kayıtlı alıcısına teslim et |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Tam olarak onaylanmış kullanıcı yöneticisi komutunu bir kez yürüt (`execute`) veya gözlemle (`observe`) |

Kayıtlı bir Linux sistemi için [teslimat ve geçiş](./cluster.md#linux-system-delivery) adımlarını izleyin.
Uygulama varlıkları için bkz. [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway).

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ----- | ---- |
| `omnitron cluster status` | Onaylanmış yetki, neden, kiralama güncelliği, dönem ve alıcıyla sınırlandırılmış işlemler. `--json` seçeneğini destekler |
| `omnitron cluster step-down` | Mevcut kiralamayı yönetici olarak serbest bırak |

Küme işlemleri, daemon yapılandırmasında `cluster.enabled: true`
ayarını gerektirir.

## Gizli bilgiler (beklemede şifreli) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ----- | ---- |
| `omnitron secret set <key>` | Gizlenmiş terminal girdisi veya stdin kullanarak bir gizli bilgi kaydet |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girdisi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli bilgiyi oku |
| `omnitron secret list` | Tüm anahtarları listele (değerler gizli) |
| `omnitron secret delete <key>` | Bir gizli bilgiyi sil |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [Sınırlı JSON-RPC sağlık kontrolleri](./infrastructure.md#bounded-jsonrpc-probes) için tek bir kasa JSON gizli bilgisinden `{ "user", "password" }` atomik olarak `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` dosyasını (`0700` içinde `0600`) oluştur veya döndür |

`secret sync-probe-netrc`, seçili etkin yerel denetleyiciye bağlanır,
tek bir kasa okuması gerçekleştirir, `<name>` değerini (`^[a-z0-9][a-z0-9_-]{0,62}$`)
ve yazdırılabilir ASCII kimlik bilgisi belirteçlerini doğrular (`user` içinde `"`,
`#`, `\` ve `:` karakterlerini reddeder), eşzamanlı yazıcıları `0700` izinli bir
`.{name}.pending` hazırlama dizini üzerinden sıraya koyar, dosyayı ve üst dizini
`fsync` ile diske yazar ve `health.netrc` dosyasını atomik olarak yeniden
adlandırıp yerine taşır. Sembolik bağlantıları, sabit bağlantıları, yönetilmeyen
dosyaları, yanlış modları/UID'leri veya > 4096 bayt boyutundaki dosyaları
reddeder; kesintiye uğrayan bir yazıcı, operatör çıkışı doğrulayıp hazırlama
dizinini temizleyene kadar yeni eşitlemeleri engelleyen `.{name}.pending`
dizinini bırakır. Dosyayı doğrudan bağlamak yerine üst dizini konteynere salt
okunur olarak bağlayın.

Daemon, SQLite durum deposunda şifrelenmiş bir zarf saklar; eski
`~/.omnitron/secrets.enc` dosyası yalnızca eski bir geçiş kaynağıdır. Çalışan
bir daemon kasaya yapılan yazma işlemlerinin sahibidir. Reddedilen bir RPC
yazma işlemi asla dosyalarını doğrudan değiştirmeye geri dönmez.

Bir terminalde yankısız girmek için değeri belirtmeyin veya stdin üzerinden
güvenli bir kaynaktan besleyin. Girdi 64 KiB ile sınırlıdır; sondaki tek bir
LF veya CRLF karakteri kaldırılır. Boş girdi ve çakışan konumsal/`--stdin`
kaynakları reddedilir. Konumsal değerler uyumlu kalmaya devam eder ancak kabuk
geçmişi ve süreç argümanları bunları açığa çıkarabileceği için bir uyarı
üretir. `secret get` değeri kasıtlı olarak yazdırır; yalnızca bu çıktının
amaçlandığı durumlarda kullanın.

Referansları proje yapılandırmasında tutun; örneğin
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referanslar
değeri hangi uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak
dosyalara, ön yüz paketlerine veya komut argümanlarına koymayın. Beklemede
şifreleme, kasa parolasını, durum yedeklerini ve ana makine hesabını koruma
gereksinimini ortadan kaldırmaz.

Uzak dağıtım, kimlik bilgilerini komut argümanlarına gömmek yerine çözümlenmiş
yapılandırmayı ve migrasyon ortamını Xec'in SSH stdin kanalı üzerinden
gönderir. Mevcut dağıtım kiralaması bu işlemleri sınırlamaya devam eder. Düğüm
yapılandırması, uygulamaların denetleyiciden bağımsız olarak yeniden
başlatılabilmesi için özel dosyalarda (0600) somutlaştırılır; o ana makinenin
bir yöneticisi bu dosyaları okuyabilir. Migrasyon çıktısı ortak tanılama
sansürleyicisini kullanır ancak uygulamaların kendilerinin de gizli değerleri
yazdırmaktan kaçınması gerekir. Başarısız olan veya kesintiye uğrayan
migrasyonlar otomatik olarak yeniden denenmez: yeniden çalıştırıp
çalıştırmayacağınıza karar vermeden önce günlük defterlerini inceleyin.

## Dağıtım {#deployment}

### Proje dağıtımı — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]`, kayıtlı tek adımlı bir dağıtım hattını (`OMNITRON_DEPLOYMENT_TARGET` ile karşılaştırılarak doğrulanır — bkz. [Dağıtım alındısını doğrulama](./releases.md#deployment-target)) ya da gözden geçirilmiş yerel değişmez sürüm değişimini çalıştırır:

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

Ayrıca derlenmiş bir sürümü doğrudan `omnitron stack start <project> <stack> --release <id>` komutuyla dağıtabilir veya geri alabilirsiniz. Önceki bir sürüme dönmek için, önceki kimlikle aynı gözden geçirilmiş iş akışı kullanılır. Yerel bir yığın için bkz. [Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack).

`omnitron deploy app` ve `omnitron rollback` komutları korunmuş ret yanıtlarıdır: önceki uygulama bazlı yolları ne istenen bir sürümü kurabildiği ne de daha eski bir yapıyı geri yükleyebildiği için uygulamaları değiştirmeden sıfır dışı bir çıkış koduyla sonlanırlar. İlgili RPC mutasyonları da veritabanı veya süreç değişikliklerinden önce isteği reddeder.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapısını dağıtmadan veya başlatmadan derler. Kaynak commit'leri, bildirimler ve kapılar ile bir sürüm derlemek için `omnitron release build` komutunu kullanın.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Bu makinedeki tüm Tor konteynerleri için Tor gizli servis onion adreslerini gösterir veya çıktıyı tek bir `[project]` ve `[stack]` ile sınırlar. Genel `--json` seçeneğini destekler.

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
| `omnitron infra down` | Geçerli bağımsız yapılandırmaya ait konteynerleri kaldırır ve birimlerini (volume) korur. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana bilgisayarı inceler veya kayıtlı bir yığını çözümleyerek yerel konteynerlerini ya da uzak düğüm bazlı gözlemlerini gösterir. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya tek seferlik SQL çalıştırır. Komut, istemcinin çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçilen veritabanında bir Redis komutu çalıştırır. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` ile kayıtlı yığın sahibi (`OmnitronProject`) üzerinden geçişleri (migration) gözden geçirir (`--dry-run`), yürütür (`--keep-infrastructure` ile uygulamaları durdurduktan sonra `--review` + `--request-id`) veya inceler (`--status`); program bazlı defterlerle hazırlanmış yerel sürüm geçişleri için `--release <id> --ledger <file>` ekleyin. Bağımsız bir ekosistemde `--stack` olmadan kullanıldığında çalışma alanı `pnpm run migrate` betiklerini bağımlılık sırasına göre çalıştırır. Bkz. [Veritabanı geçişleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahip olunan konteynerleri mevcut birimlerini kullanarak yeniden oluşturur. |

Doğrudan altyapı mutasyonları bağımsız bir kurulum gerektirir. Adlandırılmış yığınlar bildiren projeler için konteyner sağlamak veya kaldırmak amacıyla proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü aracılığıyla kabul gerektirir. Doğrudan konteyner işlemleri kaldırmadan önce sahipliği doğrular ve gözlemlenen Docker kimliğini kullanır.

## İşlem Hatları (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafiğini çevrimdışı doğrular |
| `omnitron pipeline list` | Tüm işlem hatlarını listeler |
| `omnitron pipeline show <id>` | Bir tanımı ve geçerli revizyonunu inceler |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturur veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştirir |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Kararlı, gözden geçirilmiş bir isteği çalıştırmadan kalıcı olarak kaydeder |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Hazırlanmış bir isteği bir kez sahiplenir ve başlatır |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tamamlanmış işleri yeniden oynatmadan gözden geçirilmiş bir kontrol noktasından devam eder |
| `omnitron pipeline reconcile <runId>` | Yeni iş göndermeden uzak başlatma alındılarını inceler |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Geçerli revizyonu okur ve çalıştırılmak üzere gönderir |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Adımları, denemeleri, durumu, saklanan çıktıyı ve isteğe bağlı kabuk alındısı doğrulamasını inceler |
| `omnitron pipeline cancel <runId>` | İptal ister ve sahip olunan yürütmenin tamamlanmasını bekler |

Tüm işlem hattı RPC yöntemleri `admin` yetkisi gerektirir. Parametreler kaynak ikamesi değil, veridir. Başarısız olan, iptal edilen ve kesintiye uğrayan çalıştırmalar sıfır dışı bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışı için bkz. [Xec otomasyonu](./automation.md).

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Tek bir veritabanını veya argüman verilmediğinde yerel olarak sağlanan her yığın veritabanını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Tek bir bucket'ın mevcut nesne içeriklerini alır |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Tek bir yığının onion kimliğini alır |
| `omnitron backup full` | Bu ana bilgisayardaki yığın veritabanlarını, tanımlanmış MinIO bucket'larını, Tor anahtarlarını ve daemon durumunu dolaşır |
| `omnitron backup list` | Yedekleri kimliği, yığını, hedefi ve bucket'ı ile listeler |
| `omnitron backup restore <id>` | Kaydedilen kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Tek bir veritabanını, `all` veritabanlarını veya bir `full` geçişini zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, son sonuçlarını ve sonraki çalıştırmayı gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Yinelenen bir `all` veya `full` geçişinden tek bir yerel veritabanını hariç tutmak için, zamanlamasının sahibi olan daemon üzerinde bir [zamanlanmış veritabanı hariç tutması](./configuration.md#scheduled-database-exclusions) yapılandırın. `omnitron backup schedules`, yalnızca manuel yedekleme için kullanılabilir veritabanlarını tanımlar. JSON çıktısı, yüklenen `scheduledDatabaseExclusions` değerini ve her geçişin `excludedDatabases` alanını içerir. Manuel `omnitron backup create catalog/dev/cache` komutu seçili veritabanını almaya devam eder.

Kaynak yedeklemeleri için projeyi ve yığını açıkça belirtin. Uygulama yazıcıları durdurulmuşken tutulan altyapı adreslenebilir kalır. Daemon, kapsayıcı sahipliğini doğrular ve kapsayıcının değişmez kimliğini kullanır. Arşiv dizini projeyi, yığını ve bucket'ı kaydeder; geri yükleme, başka bir yığın seçmek yerine kullanılamayan bir kaynağı reddeder. Kaynak üst verisi olmayan eski arşivler tam olarak bir uygun yerel hedef gerektirir. Eski nesne arşivleri `storage` bucket'ına başvurur.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme işlemleri yönetici yetkisi gerektirir. CLI ve Console istemcileri `OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup` işlevi `{ project, stack, kind: 'storage-objects', bucket }` veya `{ project, stack, kind: 'tor-keys' }` kabul eder.

Bir `full` geçişi, bildirilmemiş bucket envanterleri ve hatalar dahil olmak üzere her hedefi bağımsız olarak raporlar. İsteği alan daemon üzerinde sağlanan kaynakları kapsar; uzak daemon'larla otomatik olarak iletişim kurmaz. MinIO bucket envanteri, yığının tanımlanmış `buckets` alanından gelir. Açık artifact yakalama işlemi, aynı sağlanan hizmetteki başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme işlem hattı üzerinden aktarılır. Her işlem özel bir kimlik bilgisi dizinine sahiptir; kimlik bilgileri ana bilgisayar komut argümanlarında görünmez. Bir anlık görüntü yalnızca aktarım ve arşiv doğrulamasının ardından yayımlanır. Kopyalama sırasında envanter değişiklikleri, desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde çakışan adlar açık bir hataya neden olur.

Bu nesne arşivleri S3 sürüm geçmişini, ilkelerini, nesne üst verilerini veya etiketlerini değil, geçerli baytları korur. Tam geçiş, hizmetler genelinde atomik bir anlık görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları duraklatın. Geri yükleme, arşivlenen anahtarların üzerine yazar, diğer anahtarları olduğu gibi bırakır ve mevcut bir bucket gerektirir. Geri yükleme kesintiye uğrarsa, yazıcıları sürdürmeden önce hedefi uzlaştırın.

Veritabanı dökümleri, yerel işlem, sıkıştırma, dosya yazma işlemleri ve yayımlama için özel bir hazırlık dosyası ve tek bir son tarih kullanır. Varsayılan veritabanı aktarım bütçesi döküm veya geri yükleme başına 30 dakikadır. Bunu [veritabanı yedekleme ilkesi](./configuration.md#database-backup-policy) bölümünde açıklandığı gibi her daemon üzerinde yapılandırın. Hedef özel olarak oluşturulur; mevcut bir dosyanın üzerine asla yazılmaz. Başarılı bir yayımlama onaylanmadan önce dosya içerikleri ve kapsayan dizin senkronize edilir. Yayımlama veya dizinleme onaylanamazsa tam hedef korunur ve hata, dosyayı ve belirsizliği belirtir. İşlemi tekrarlamadan önce bu yolu ve yedekleme dizinini inceleyin.

Geçmiş `.meta.json` kayıtları yalnızca SQLite dizini aynı kimliği ve üst veriyi kalıcı olarak onayladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt veya başarısız dosya kaldırma işlemi, daha sonra yeniden denemek üzere kaynağı korur. Bu, dizini korur; bir arşivin uygulamasının verilerini geri yükleyebileceğini doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfır olmayan bir CLI çıkış durumu döndürür. Geri yükleme ve zamanlama mutasyonları pozitif bir onay gerektirir. Okuma komutları, eksik tanılama verilerini boş bir dizinden ayırt eder ve hiçbir yedek veya zamanlama olmadığında bile kapsanmayan yığınları göstermeye devam eder. Önceden başarısız olmuş bir zamanlanmış geçiş, aksi halde başarılı olan bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında etkin veritabanı aktarım bütçesini ve `databaseFreshness` bilgisini (`source: 'postgres-index'`; envanteri çıkarılmış yerel PostgreSQL veritabanlarını `withinSchedule`, `overdue`, `missing`, `unscheduled`, `excluded`, `unconfirmed` olarak böler ve `omnitron backup list` çıktısına da dahil edilen `unreachableStacks` ile `inventoryIncomplete` alanlarını ekler) raporlar; `--json` aynı tanılama verilerini döndürür. Süresi dolmuş bir bütçe başarısız bir işlemdir, asla başarılı bir kısmi yedekleme değildir. PostgreSQL geri yüklemeleri kişisel `psql` başlangıç dosyalarını yok sayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de bir zaman aşımı hedefe zaten uygulanmış ifadeleri geri almaz: geri yükleme tek bir işlem değildir. Tekrar geri yükleme yapmaya veya başka bir yolla kurtarmaya karar vermeden önce yazıcıları durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin çıkması, kapsayıcı içindeki komutunun durduğunu kanıtlamaz. İşlem hattı, sonlandırma iddiasında bulunmak yerine çözümlenmemiş temizliği raporlar. Veritabanı bütçesi bu daemon üzerindeki her PostgreSQL dökümü veya geri yüklemesi için geçerlidir; S3 aktarımları ve Tor arşivleri ayrı sınırlara sahiptir. Veritabanı başına geçersiz kılmalar ve doğrulanmış kapsayıcı içi exec sonlandırması uygulanmamıştır.

### Bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.** Bu komutlar mevcut `OmnitronBackups` işlem sözleşmesini kullanıma sunar. Denetleyiciyle aynı makbuzları kullanırlar; ayrı bir CLI iş kaydı yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` tamamlanmamış yedekleme ve geri yükleme denemelerini listeler. Tam bir UUID ile, sonlanma geçmişi dahil olmak üzere söz konusu denemeyi okur. İnceleme salt okunurdur. İptal ve uzlaştırma için yönetici yetkisi ve incelenen tam revizyon gerekir. Güncel olmayan bir revizyon, daha yenisini getirip eylemi tekrarlamadan başarısız olur.

`reconcile` aynı yürütmeyi gözlemler; asla bir döküm veya geri yüklemeyi tekrarlamaz. `cancel` sahibinden bu denemeyi durdurmasını ister ve sınırlı onayını bekler. Başarılı bir uzlaştırma **başarısız** bir yedek döndürebilir: bu, bir arşivin oluşturulduğu anlamına değil, durdurulan yürütmenin onaylandığı anlamına gelir. Tamamlanmamış veya bilinmeyen bir sonuç, JSON hatasında tam makbuzla birlikte sıfır olmayan bir çıkış kodu ve `BACKUP_OUTCOME_UNCONFIRMED` döndürür. Gözden geçirilmemiş bir deneme kaynak sahipliğini korur. Her iki komut da eksik bir arşivi yükseltmez veya oluşturulması onaylanmadığında bir kapsayıcı kimliği uydurmaz.

`982499fb` ile derlenmiş bir arka uçta, süresi dolmuş bir veritabanı aktarımı `BACKUP_DEADLINE_EXCEEDED` kodunu taşır. İşlem yapmadan önce `state` alanını okuyun. `failed` makbuzu yürütmenin sona erdiğini onaylar. `unknown` makbuzu ise son tarihin dolduğunu ve yürütmenin hâlâ uzlaştırma gerektirdiğini belirtir. İşlem UUID'si, makbuzu aktarım aşaması ve arşiv bayt sayısıyla birlikte daemon tanılamasına bağlar. Önceki derlemelerde, bir makbuz yalnızca `BACKUP_FAILED` raporladığında eşleşen zamanlanmış geçişe veya daemon hatasına bakın.

### Bilinmeyen bir yedeği gözden geçirme {#backup-unknown-review}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.** Yürütücü uzlaştırması bir veritabanı yedeğinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı olduğunu, başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeğe izin vermek için `omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut, kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve gözden geçirilmiş revizyonu orijinal makbuza kaydeder. Durumu `unknown` olarak kalır; tamamlanma kanıtı veya onaylı bir arşiv yoktur. Mevcut arşivler ve çözümlenmemiş hazırlık dosyaları bozulmadan kalır. Eski işlem kimliği yeniden çalıştırılamaz. **Yeni** bir yedekleme kimliği veritabanını sahiplenebilir; buna karşın yerel uzlaştırma eski yürütmenin durduğunu veya mevcut olmadığını onaylayana kadar söz konusu kaynak üzerindeki geri yükleme ve diğer etkiler engelli kalır. Denetleyici, denemeye hâlâ sahipken veya bir çalışma zamanı devri hazırlarken gözden geçirmeyi reddeder. `backup operations`, gözden geçirilmiş bilinmeyen denemeleri göstermeye devam eder.

Sıfır çıkış durumu yalnızca gözden geçirmenin işlendiğini onaylar. Kesintiye uğramış bir yanıtın ardından, kararı daha yeni bir revizyonla tekrarlamak yerine orijinal makbuzu inceleyin. İptal ve uzlaştırma kendi sonuç denetimlerini korur.

Bu RPC'den önceki bir denetleyici için `--offline` aynı işlem günlüğünü kullanır. Tüm yönetilen hizmetlerin normal yaşam döngüsü üzerinden durdurulmasını, kayıtlı sahibinin temiz bir şekilde kapatılmasını ve yerel süreç kanıtını ve yedekleme gözden geçirmesini destekleyen seçili bir çalışma zamanını gerektirir. Komut hizmetleri kendisi **durdurmaz**. Bu yola başvurmadan önce bakım penceresini ve geri almayı hazırlayın; normal çevrimiçi komut, yetkin bir denetleyicide kapatma gerektirmez.

Bir gözden geçirme kaydedildikten sonra, çalışma zamanı seçimi, arka uç değişimi ve kurtarma, geçmişini ve geri yükleme kısıtlamasını koruyamayan bir denetleyiciyi reddeder. Uygulama sürümleri veya yürütme sahibi önceki sürümlerine dönse bile geri alma uyumlu bir arka ucu korumalıdır. Bu, eksik yürütme makbuzunun bir onarımı değil, bir kabul kararıdır.

Zamanlamalar daemon yeniden başlatmalarında kalıcıdır; daemon kapalıyken çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama arka uç devrini engeller. Hazırlık zamanlama kabulünü duraklatır ve iptal edilen bir devir kalıcı zamanlamaları yeniden etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de sınırlar. Arşiv kaldırma eşzamansızdır, bu nedenle büyük dosya silme işlemleri RPC veya nabız sinyallerini durdurmaz. Tek bir arşivin geri yüklenmesi ve silinmesi sıralı hale getirilir; bağımsız arşivler bağımsız kalır. Bir silme işlemi yalnızca dosyaları ve dizin girdisi kaldırıldıktan sonra onaylanır. Hata durumunda yeniden denemeden önce bildirilen kimliği inceleyin: dizin tamamlanmamış temizliği korurken dosyalar zaten silinmiş olabilir. Listeleme bu silme işlemini hiçbir zaman örtük olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir dağıtımı ölçeklendirir |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel / sanal makineleri
kaydedin. `remote daemons` kavramından farklıdır — düğümler, bir daemon
çalıştırabilen veya çalıştırmayabilen SSH hedefleridir.

| Komut | Etki |
| ------- | ------ |
| `omnitron node list` (takma ad `ls`) | Kayıtlı düğümler ve son gözlemlenen bağlantı durumu. `--json`, `data.nodes` içinde tam kimlikleri döndürür. |
| `omnitron node add ...` | Bir düğüm kaydeder (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü günceller |
| `omnitron node remove <id>` (takma ad `rm`) | Bir düğümü kaldırır |
| `omnitron node check [id]` | Bağlantı kontrolü (belirtilmezse tüm düğümler) |
| `omnitron node ssh-keys` | `~/.ssh/` dizinindeki kullanılabilir SSH anahtarlarını listeler |
| `omnitron node reconcile <node>` | Geçmiş doğrulanmamış metrikleri inceler; yalnızca yönetici (administrator) |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir worker üzerinden [işaretli bir test olayını](./observability.md#alert-drill) kuyruğa alır ve doğrular. Yönetici yetkisi gerektirir. |

Filo otomasyonu için `omnitron --json node list` komutunu kullanın. Her düğüm; tam kimliğini, uç noktalarını, çalışma zamanını (runtime), etiketlerini ve en son durumunu içerir. Null bir durum, denetleyicinin (controller) henüz bir gözlemi olmadığı anlamına gelir. Aynı komut daha eski denetleyicilere karşı da çalışır.

Ham düğüm kontrolü (node-check) sonuçlarını yorumlayan tarayıcı ve CLI araçları,
`@omnitron-dev/omnitron/node-check` paketinden `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`
öğelerini ve `OmnitronCheck` / `OmnitronFinding` türlerini içe aktarabilir. Her gözlemi
`'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` olarak sınıflandırır;
böylece SSH zaman aşımları veya hatalı biçimlendirilmiş çıktılar asla yanlışlıkla
`not-installed` veya `not-running` olarak yorumlanmaz.

SSH anahtarı kimlik doğrulaması için düğüm kayıt defteri bir dosya referansı veya şifrelenmiş bir özel anahtar tutar. Bir düğümü okurken veya düzenlerken satır içi (inline) bir anahtar için **Keep stored key** gösterilir. Bir düğümün ana bilgisayarını (host), portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlatma sırasında kasaya (vault) taşınır. Kasa kullanılamıyorsa, kurtarma için özgün kimlik bilgisi korunur ve denetleyici bekleyen geçişi (migration) raporlar.

`node reconcile`, `--restore` verilmediği sürece salt okunurdur. Tutulan kaynak
örneklerini özgün zaman damgası, değer ve normalleştirilmiş etiketleri kullanarak
PostgreSQL ile karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler Titan'ın
dayanıklı depolama işlemi (transaction) aracılığıyla geri yüklenir. Kaynak, kanıtı yalnızca bu işlemden (commit) sonra kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder; bir sayfa en fazla
256 girdi ve 2 MiB içerir. JSON çıktısı sayımları, çözümlenmemiş kaynak satırlarını ve bir `continuation`
nesnesini içerir. `after`, `through` ve `epoch` değerlerini `--after`, `--through` ve
`--epoch` kullanarak devam ettirin. Başarısız bir onaydan (acknowledgement) sonra aynı imleci yeniden deneyin.
Tamamlanmış bir onarımı tekrarlamak yeni örnekler oluşturmaz.

Kaynağın mutabakat (reconciliation) protokolünü desteklemesi gerekir. Doğrulanmamış girdisi olmayan
daha eski bir düğüm, işlem yapmadan (no-op) yanıt verir. Boşlukları olan daha eski bir düğüm için
uyumlu bir güncelleme veya incelenmiş bir bakım worker'ı hazırlayın; komut sessizce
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
| `--ssh-secret-stdin` | — | Gizli terminal istemi veya bir pipe'tan okunur |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

`--ssh-secret-stdin` ile etkileşimli bir terminal maskelenmiş bir istem gösterir: **Enter**
parolayı veya anahtar parolasını (passphrase) gönderir, **Ctrl+C** ise düğümü değiştirmeden iptal eder.
Bir pipe EOF'a kadar okunur; sondaki tek bir LF/CRLF kaldırılırken boşluklar korunur.
Girdi 64 KiB ile sınırlıdır. Gizli bilgiler asla komut satırı argümanı değildir.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` işleminde, `--ssh-auth` tarafından açıkça değiştirilmediği sürece gizli bilgi düğümün
kayıtlı kimlik doğrulama yöntemine aittir. Bu nedenle mevcut anahtar doğrulamalı bir düğüm,
`--ssh-auth key` tekrarlanmasına gerek kalmadan bir anahtar parolası alır.

## Webapp (konsol arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | React + Vite paketini derler |
| `omnitron webapp start [-f]` | Console'u başlatır ve otomatik başlatmayı etkinleştirir; `-f, --force` bu örneğe ait kapsayıcıyı (container) açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'unu durdurur ve otomatik başlatmayı devre dışı bırakır |
| `omnitron webapp status` | Kapsayıcının durumunu ve yayınlanan adresini okur |
| `omnitron webapp open` | Console'u açar; gerekirse otomatik başlatmayı değiştirmeden geçici olarak başlatır |

Omnitron 0.4.13, CLI ve daemon için tek bir Console yaşam döngüsü sağlar. Başlatma işlemi,
hizmet veren daemon'ın yerel yönetici soketini, yapılandırılmış portlarını ve
yayınlama politikasını kullanır. Durum ve durdurma işlemleri Docker'ı bağımsız olarak inceler; bu nedenle arızalı bir
arka uç (backend), Console'unun durdurulmasını engellemez. Etkin ve incelenmiş bir çalışma zamanı güncellemesi,
alındısı (receipt) bir uç duruma ulaşana kadar Console değişikliklerini rezerve eder.
Bu yerel yaşam döngüsü işlemleri yerel macOS/Linux kilitleme mekanizmasını kullanır.

Beş komutun tümü genel `--json` seçeneğini destekler. Derleme çıktısı `distPath` ve
`durationMs` alanlarını içerir; derleyicinin alt süreç (subprocess) çıktısı yakalanır. Başlatma; gözlemlenen
`running`, `healthy`, `port`, `url` ve `autoStart` değerlerini raporlar; durdurma ise `stopped` ve
`autoStart` değerlerini raporlar. Null bir `autoStart`, güncellenecek kayıtlı bir daemon yapılandırmasının olmadığı anlamına gelir.
Açma işlemi sistem tarayıcı başlatıcısını bekler ve `browserOpened` değerini ve önce Console'u başlatıp başlatmadığını raporlar.

Yaşam döngüsü hataları `outcome: "not-started"` (örneğin daemon
mevcut değil), `"unknown"` (kapsayıcı işlemi başarısız oldu ve kısmi değişiklikler
yapmış olabilir) ve `"applied"` (Console eylemi tamamlandı ancak sistem tarayıcısını açmak gibi sonraki bir adım başarısız oldu) durumlarını ayırt eder. `applied` sonucu bir geri alma (rollback) değildir. Yeniden denemeden önce `omnitron --json webapp status` çıktısını inceleyin.


## Bilgi tabanı (MCP) {#knowledge-base-mcp}

| Komut | Etki |
| ------- | ------ |
| `omnitron kb mcp` | Yapay zeka asistanları için MCP stdio sunucusunu başlatır |
| `omnitron kb index [--full] [--watch]` | Bilgi tabanını yeniden indeksler |
| `omnitron kb status` | KB indeks sağlığı ve istatistikleri |
| `omnitron kb query <question>` | KB'ye karşı bir sorguyu test eder |

## Çıkış kodları {#exit-codes}

| Kod | Anlamı |
| ---- | ------- |
| `0`  | Başarılı |
| `1`  | Genel hata (daemon'a ulaşılamıyor, yetkilendirme/RPC hatası, yapılandırma hatası, başarısız geçit veya engelleyici) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` sağlama toplamı uyuşmazlığı, `cluster status` üzerinde kullanılamayan `OmnitronCluster` veya eksik `stack diagnose` / `release status` kanıtı |
| `130` | `Ctrl+C` (`SIGINT`) ile kesildi |

`--json` çıktısıyla birleştirildiğinde bu, herhangi bir CI veya
ajan (agent) ardışık düzenini yönetmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — betiklenebilir herhangi bir kontrol için
  jq'ya yönlendirin.
- **`omnitron logs my-app -f --grep error`** — sık görülen bir desen üzerinde
  takibi daraltın.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için tırnak içine
  alınmış JSON dizesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda neyin çalıştığını kontrol etmek,
  kazara çift başlatmayı önler.
- **Ajan iş akışlarında `omnitron --json`** — biçimlendirilmiş çıktıyı asla
  ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release`, proje ve çalışma zamanı commit'lerinden yapıtlar (artifact) derler ve doğrular.
Derleme, doğrulama (attestation), yapıt deposu (artifact-store) aktarımı ve saklama komutları için
[Sürümler ve doğrulama](./releases.md) belgesine bakın.

Mevcut yığın (stack) durumlarını, düğüm erişilebilirliğini ve son kaydedilen dağıtımlarının yanındaki
uygulama sayılarını görmek için `omnitron release status <project>` komutunu kullanın.
`--json` aynı kanıtları taşır. Çıkış kodu `2`, bildirilmemiş bir mevcut sürüm kimliği dahil olmak üzere
eksik bir yanıta işaret eder; bu durum "hiçbir şey dağıtılmamış" olarak değerlendirilmemelidir.
`release list` ve `show`, denetleyici yapıtlarını ve denetim geçmişini açıklar; bu yapıtların şu anda çalışmakta olduğu iddiasını taşımaz.

`omnitron release status <project> --inspect-installed`, her yığının tutulan arşivlerinin,
bootstrap yapısının ve bildirilen framework derlemesinin açık ve salt okunur bir incelemesini ekler.
Uygulamaları yeniden başlatmaz veya başlatma kanıtlarını değiştirmez. Arşiv SHA-256 değeri ve bayt sayısı
eşleşen her katalog sürümünü tanımlar; değişiklikler, belirsiz eşleşmeler ve kullanılamayan düğüm arka uçları
görünür kalır. JSON bu sonuçları `installed` içinde, doğrulanmış başlatma alındılarından ve denetim geçmişinden ayrı tutar.
Eşleşen bir bootstrap kısmi bir kontroldür; kurulu veya yüklü tüm kodun kanıtı değildir.
Bu işlem görüntüleyicilere (viewer) açıktır ve düğüm, arşiv ve süre sınırlarıyla kısıtlıdır.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Projenin hesap aracını uzak bir yığın üzerinde çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını kasada saklar; `--show` ve `--census` bunu inceler. `--remove` hesap kimliğini gerektirir. Rol modelini ve araç uygulamasını proje sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi bakım kilidini okur. `on --minutes 15` süreli bir kilit ayarlar; `off` kilidi kaldırır. İncelenmiş kullanıcı çifti bakım eylemleri `review`, `hold`, `verify` ve `release` için `--json` ile birlikte `--user-hold <hex>` geçin (`--minutes` yasaktır). |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak daemon üzerinde adı verilen uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Mühürlü Linux derlemelerini denetleyici hesabı altında kabul eder. Özdeş içe aktarımlar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özetleri listeler. `--json` destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir toplu işi kaydeder ve yeterlilik doğrulamasını başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply` her düğüm yeterlilik kazandığında planı gönderir. `--wait` yeterlilik doğrulamasını veya etkinleştirmeyi takip eder. İdempotent gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | İncelenmiş yönetilen arka uç güncellemesini planlanan sırayla başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilmiş planı (`Selection revision at preflight <N>` / `preflightSelectionRevision` dahil) ve her sunucunun sonucunu okur. Takip etmek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Belirsiz bir sonucu güncel düğüm kanıtlarıyla karşılaştırarak mutabakat sağlar (daha yeni bir mühürlü commit'e göre mutabakat yaparken `--superseded-by` kullanın). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Kayıtlı Linux sistem teslimatı, alıcı kabulü ve pasif aşama çiti (stage-fence) kurtarma komutları. Bkz. [Linux sistem teslimatı](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux kullanıcı yöneticisi çifti teslimatı, plan bağlama ve tek kullanımlık yerleşik devir komutları. Bkz. [Linux sistem teslimatı](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Uzak bir düğümde veya yerelde (`--local`) sürümler boyunca değişmez statik varlık havuzlarını korur. Bkz. [Değişmez statik varlık havuzları](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Eski altyapı bağlamalarının iki taraflı Ed25519 + X25519 onayı için yerel Unix soketi emanetçi iş akışı. Bkz. [Korunan altyapı bağlamaları](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Yerel olarak kurulu Agent Studio sağlayıcı CLI'larını ve bağdaştırıcı hazırlığını inceler. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Yerel bir abonelik bağdaştırıcısını bir proje çalışma alanına veya planlama odasına bağlar. Bkz. [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` korunan sürümleri kontrol eder. Kirli bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini yazdırmadan bir kasa gizli anahtarı üretir. `--bytes` 16–1024 aralığını kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex kabul eder. |
| `omnitron secret copy <from> <to>` | Bir değeri yazdırmadan kasa anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana bilgisayar servislerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Denetim düzlemi değişikliklerini en yeniden eskiye listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfaya `--before-id <entry-id>` ile devam edin; iki imleç seçeneğini birleştirmeyin. `--limit` 1–500 aralığını kabul eder, varsayılan 50'dir. |

Hesap temizleme modları projenin kendi aracına aittir: `--leftovers` bir sayım
gerçekleştirir, `--leftovers rehearse` geri alınan işlemler içinde kaldırmayı
önizler ve `--leftovers apply` kalıcı kaldırma ister. Temizliği uygulamadan önce
sayımı ve proje ilkesini inceleyin.

Filo planı alındıları her hedefin `backupOperations` bilgisini sunar. CLI ve
Console, plan uygulanmadan önce bunların kimliklerini, revizyonlarını ve
kaynaklarını gösterir. Tamamlanmış arşivler erişilebilir kalır. Bitmiş bir
denemenin iptal edilmesi gerekmez; değişmiş veya yeni etkin denemeler yeni bir
inceleme gerektirir. Otomatik geri alma, planlamadan sonra başlatılan
yedeklemeleri iptal etme iznine sahip değildir.

## Filo kurtarma ve ana bilgisayar ingress'i {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>`, seçilen düğümden bir paket
etkinleştirmesini alındısından kurtarmasını ister. İlgili işlem tarafından
üretilen alındıyı kullanın; kurtarma yeni bir sürüm yayınlama veya rastgele
dosyalar dağıtma komutu değildir.

`omnitron infra ingress`, ana bilgisayarın sahip olduğu ingress'i uygulama
yığınlarından bağımsız olarak yönetir. Bildirim tabanlı işlemler,
karşılaştır-ve-değiştir denetimleri için `expectedGeneration` kullanır; böylece
eski bir plan daha yeni bir sahip durumunun üzerine yazamaz:

- `omnitron --json infra ingress configure <host.json>` — tek seferlik değişmez ana bilgisayar proxy kurulumu
- `omnitron --json infra ingress status` — yapılandırılmış ve gözlemlenen nesilleri, `ownerRevisions` ve `recoveryPending` değerlerini okur
- `omnitron --json infra ingress check <manifest.json>` — salt okunur kabul denetimi (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — değişmez hazırlama + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür)
- `omnitron --json infra ingress apply <manifest.json>` — atomik sembolik bağ yayımlama + geri döngü onayı (`preparedOwnerRevision` ve başlangıçtaki eski `takeover` desteğine sahiptir)
- `omnitron --json infra ingress remove <manifest.json>` — bir `(project, stack, app)` sahibini kaldırır
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`, `expectedGeneration` ve `expectedOwnerRevision` kullanarak bir sahibi geri alır
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — başka bir kiracı katılmadan önce başlangıçtaki sequence-1 eski kaynak devralmasını geri alır
- `omnitron --json infra ingress recover` — kesintiye uğramış bir yayımlama veya devralma günlüğünü mutabakatla düzeltir

Bildirim şemaları ve devralma ön koşulları için bkz. [Ana bilgisayarın sahip olduğu genel ingress](./infrastructure.md#host-owned-public-ingress).

Kontrollü bir bakım penceresi için sahibinin alan adlarını, TLS'ini ve
ayrılmış portlarını koruyun ve her rotanın konumları için
`[{ "path": "/", "deny": 503 }]` kullanın. Servislerini veya statik
bağlamalarını değiştirmeden önce doğrulayın ve uygulayın. HTTPS `503`,
`Retry-After: 60` ve `Cache-Control: no-store` döndürür; diğer sahipler
rotalarını korur. `infra ingress restore` için önceki nesli ve bakım sahibi
revizyonunu saklayın. Trafiği yalnızca özel hazırlık denetimleri geçtikten
sonra açın. Ingress'i geri yüklemek uygulama süreçlerini veya verilerini değil,
yönlendirmeyi değiştirir. Bakım, açık bir yayımlama veya geri yükleme yapılana
kadar daemon yeniden başlatmaları boyunca kalıcı olur.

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

Parola girişi, hesap sayfalandırma ve atomik rol değişiklikleri için bkz. [Console erişimi](./access.md). Bağımsız olarak doğrulanan ana bilgisayar sabitlemeleri, oturum sahipliği ve `Ctrl+]` bağlantıyı kesme için bkz. [SSH çalışma alanı](./terminal.md).

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | İncelenen kaydı çevrimdışı devreye alma ana bilgisayarında imzalayın. Genel imzalı kaydı yazmak için `--key-file` ve `--output` sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan daemon'dan etkin RPC izinleri |
| `omnitron access users` | Devam imleçli güvenli hesap dizini |
| `omnitron access create` | Gizli istemden veya stdin'den okunan parolayla hesap oluşturur |
| `omnitron access role` | Karşılaştır-ve-değiştir rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal eder |
| `omnitron node ssh-key` | Bir ana bilgisayar parmak izini inceler veya açıkça güvenir |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk |
| `omnitron terminal list` | Bu çağırana ait oturumları listeler |
| `omnitron terminal close` | Sahip olunan bir terminali kapatır |

## Dosya çalışma alanı {#file-workspace}

`omnitron files`, denetlenen Console dosya servisini paylaşır. Komutlar `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` alt komutlarını içerir. Tümü `--json` destekler; denetlenen mutasyonlar gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` açıkça bir arşiv dosyası veya geri yüklenen klasör seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için bkz. [Dosya çalışma alanı](./files.md).

Yığın durdurma/durum JSON çıktısı, düğüm başına onay içeren kalıcı bir
`stopOperation` içerir. Kaybolan bir yanıt doğrulanmamıştır ve gerekli her
düğüm durdurmayı onaylayana kadar CLI başarısız olarak sonlanır. Yeniden
denemeler, mevcut tahsis bağlamaları ve yükseltme ön koşulları için bkz.
[onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Daemon](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servis referansı](./services-reference.md) — her CLI komutunun hedeflediği
  RPC yüzeyi
- [Console](./console.md) — GUI eşdeğeri
