---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Komutları göreve göre arayın, bir incelemenin neye yetki verdiğini denetleyin ve ilgili operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "2dc8f639fefc6903"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili dosyadır. Yönetim komutları `~/.omnitron/daemon.sock`
üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve göç (migration)
komutları CLI sürecinde çalışır; uygulama göçleri çalışan bir daemon olmadan da
yürütülebilir.

Kurulumunuzdaki seçenekleri kontrol etmek için `omnitron <group> <command> --help`
komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx)
izler. Bazı komutlar yayımlanmış bir pakettekinden daha yeni bir denetleyici gerektirir.

## Çalışan bir düğümü kontrol etme {#check-a-running-node}

Salt okunur kontrollerle başlayın. `edge` yerine listedeki bir adı yazın.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Neyi bilmek istiyorsunuz | Nereye bakmalısınız |
| --- | --- |
| İsteği hangi kod gönderdi? | CLI sürümü, uzak bir istek için bile komutu çalıştıran makineye aittir. |
| Tüm düğüm güncellendi mi? | Her backend, owner ve guardian satırındaki paketi ve Git commit değerini karşılaştırın. Bir backend devri (handoff), diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC** değerini, gözlem yaşını ve sahip dönemini (owner epoch) kontrol edin. |
| Çalışan bir uygulamanın neden PID'si yok? | Bir grupta birden fazla süreç bulunabilir. Terminalinizi genişletin ve adlar, durumlar ile PID'ler için girintili süreç satırlarını okuyun. Tire işareti, o satır için bir PID sağlanmadığı anlamına gelir. |
| Uygulama istekleri karşılamaya hazır mı? | Sağlık ve sürüm onayı için `omnitron stack status <project> <stack>` komutunu kullanın. Çevrimiçi bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Daha eski eşler (peer) bir sürümü veya alt süreçleri atlayabilir. `not reported` değerini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteğinde bulunun ve döndürülen rolleri ile uygulama nesillerini inceleyin.

## Tek bir yığını inceleme {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu
oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır.
Ortaya çıkan komutu hedeflediğiniz denetleyiciye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin, bir anlık görüntü ile başlayın, ardından aynı süreçler için iki sağlıklı
gözlem bekleyin. `reports` ve `dev` yerine kendi projenizi ve yığınınızı yazın.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında bir yedek süreç çevrimiçi olabilir.
CLI her sürecin neslini, PID değerini ve yeniden başlatma sayısını; sürüm,
başlatma ve altyapı kanıtlarıyla birlikte kontrol eder. Kimlikteki bir değişiklik
yeni bir gözlem çifti başlatır. Zaman aşımı yığına dokunmadan bırakır.

Bir önkoşul eksikse, başlatmaya karar vermeden önce [planlanan değişiklikleri inceleyin](#stack-management).
Uzak bir aktarım için işlemi [dağıtım kaydıyla](#trace-a-deployment) karşılaştırın.
Ayrıca [aynı kapsamı Console'da da kontrol edebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam Değişkeni                 | Etki                                                       |
| ----------------------------------------- | ---------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Makine tarafından okunabilir JSON; döndürücüleri ve stillendirmeyi bastırır |
| `--version`                               | CLI sürümünü yazdırır                                      |
| `--help`                                  | Komut bazlı yardım gösterir                                |

`--json` destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }` sonucu
döndürür; hatalar stderr üzerinde `{ "ok": false, "error": ... }` biçimini kullanır. Makine çıktısı
açık bir eylem sözleşmesidir. Desteklemeyen komutlar bu bayrağı **eylemlerini yüklemeden
veya yürütmeden önce**, `2` çıkış kodu, `JSON_OUTPUT_UNSUPPORTED` kodu ve
`outcome: "not-started"` ile reddeder; işlemi gerçekleştirip ardından çıktısından
şikayet etmez. Bu durum `OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar için de
geçerlidir.

JSON desteklediği bildirilen bir komut sonuç döndürmeden çıkarsa
`JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi
tamamlanmış olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar
çıktılarını doğrular ve çıkmadan önce stdout ile stderr akışlarını boşaltır; böylece
büyük günlük dışa aktarımları başka bir sürece borulandığında eksiksiz kalır. Hem JSON
sonucunu hem de çıkış durumunu kontrol edin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ----- | -------- |
| **Daemon yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değiştirme** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Yerel çalışma zamanı güncellemeleri** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **İşletim sistemi gözetimi** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Denetleyici derlemeleri ve sürümler** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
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
| **Uzak bağlantı** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Filo** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux sistem dağıtımı](./cluster.md#linux-system-delivery), [ağ geçidi hazırlama](./releases.md#prepare-gateway) |
| **Küme** | `cluster status`, `cluster step-down` |
| **Gizli bilgiler** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Dağıtım** | `deploy [project]`, `deploy build` |
| **Altyapı ve giriş** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **İşlem hatları** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Yedekleme** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Düğümler** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Erişim ve dosyalar** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH ve Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web uygulaması** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Bilgi tabanı** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topoloji çalışma alanı {#topology-workspace}

`omnitron topology refresh <project> [stack]` komutu, uygulamaları başlatmadan
özel SQLite içinde önyükleme bağımlılık bildirimlerini açıkça yakalar. Yönetici
yetkisi gerektirir, sınırlı ayrı okuyucu süreçler kullanır ve son başarılı üstveriyi
korurken uygulama bazlı hataları döndürür. Çizge okumaları izleyiciler (viewer) için
kullanılabilir kalır. Uygulama veya bağımlılık yeniden derlemelerinden sonra yenileyin;
kaynak/yakalama zamanlarını ve kapsam uyarılarını `project topology` veya
`topology show` ile inceleyin.

Bağımsız olarak sahiplenilen bir yerel yığın için hazırlanmış bir adayın bildirimlerini
okumak üzere `omnitron topology refresh <project> <stack> --release <id>` komutunu
kullanın. Yönetici, önceki sürüm çalışırken bunları yakalayabilir. Bkz.
[yerel sürüm hazırlama](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` komutu, yığının bildirilen
`capacity` ilkesini yapılandırılmış, hazır ve planlanmış replikalarla karşılaştırır ve
isteğe bağlı olarak uygun eklemeleri topoloji taslağına hazırlar.

`omnitron topology show <project> <stack>` komutu yapılandırılmış, istenen ve
gözlemlenen yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>`
revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular; `apply <project> <stack> <plan-id>`
bu hedefi kabul eder. Kabul işlemi çalıştırılabilir yapılandırmayı değiştirmez veya
bir göç çalıştırmaz. Bkz. [topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı göçleri {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts`
dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça daemon
veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir önek seçer ve
`down --steps N` bir soneki geri alır. Bütünlük bilinmediğinde veya uyuşmadığında
`verify` 2 çıkış koduyla sonlanır. Doğrudan `up` ve `down` komutları tek başına (standalone)
bir kurulum gerektirir. Kümelenmiş bir denetleyici şeması değişikliği için incelenmiş
backend şema iş akışını kullanın. Bkz. [göç yapılandırması ve kurtarma](./migrations.md).

## Backend değiştirme {#backend-replacement}

`backend status --json`, çalışan daemon'ın yerleşik (resident) yürütmeyi destekleyip desteklemediğini raporlar. `backend upgrade <sealed-dist> [--from-check <file>] --check`, bir adayı ve geri alma yapıtını (artifact) doğrular. `--check` olmadan yalnızca yerleşik moddaki (resident-mode) bir backend'i değiştirir. `backend abort <checkpoint>`, emekliye ayırma öncesinde hazırlığı iptal eder; `backend recover <checkpoint>`, ilgisiz ve canlı bir backend'in yerini almayı reddeder; başlangıç seçimi yayını kesintiye uğradığında doğrulanmış bir ardılı uzlaştırabilir. Genel backend API'si kullanılamıyorken kesintiye uğramış bir etkinleştirmenin salt okunur incelemesi için `--check` (`omnitron --json backend recover <checkpoint> --check`) parametresini geçin; `--check` hiçbir zaman kontrol yetkisi vermez, alındı (receipt) yazmaz veya bir backend başlatmaz. İncelenmiş bir kurtarmayı (`--review <sha256>`) yürütmek açık bir mod gerektirir: `--certified-source` (denetim noktası yoktur; geri yüklenmiş hazırlanmış kaynağı bir hazır sertifikası yayınlayıp ardından `unconfirmed` beklemesi altında çıkış yapmış yönetilen bir macOS kullanıcı kurulumu için), `--current-state` (denetim noktası yoktur) veya `--certified-candidate` (hem konumsal bir `<checkpoint>` hem de `--check` veya `--review <sha256>` gerektirir). `--certified-candidate` olmadan salt konumsal bir `<checkpoint>` ile `--review` geçilmesi reddedilir; böylece bir inceleme yanlışlıkla kurtarma işlemini yürütmez.

`omnitron backend install <sealed-runtime>`, doğrulanmış bir sürümü etkinleştirme yapmadan kalıcı depolamaya kopyalar (yönetici alıcı kurulumları için `receiverRetentionProtocol: 1` çıktısı ve kopyalama öncesi rezerv kontrolleri kopyalama öncesinde reddederse `kind: 'runtime-copy-refused'` içeren `RuntimeCopyRefused` JSON'ı üretir). `omnitron backend installation [--recovery] --json`, başlangıç seçimini, tamamlanmamış etkinleştirmeyi ve (`--recovery` ile) kurtarma kayıtlarını raporlar. `omnitron backend select <sha256>`, yalnızca backend ve yürütme sahibi durdurulmuşken kurulu bir sürümü seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut hazır olma durumundan sonra seçimi kalıcı hâle getirir ve geri alma sürümünü korur. Kararlı başlatıcı `$OMNITRON_HOME/runtime/bin/omnitron` konumundadır.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini korurken seçili CLI'ı takip eder. Önceki bir güncelleme başlatıcıyı eski bir sürümde bıraktıysa, mevcut CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu işlem seçili kurulu çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir backend seçmez veya servisleri ya da uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları, tam backend yapıt kabulünü tekrarlamadan özel seçimi okur; backend başlatmaları ve geçişleri ise hâlâ mühürlü çalışma zamanının tamamını doğrular.

Bir sahip yeniden başlatması planlamadan önce adayı kurun, ardından örneğe karşı kendi CLI'ını çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Sonuç, mevcut ve önerilen sürümleri ve geçiş (migration) kapsamını tanımlar; `--check-return <selected-sha256>` geçilmesi (`--schema-plan` ile uyumsuzdur) tek bir salt okunur incelemede (`returnCheck`) hem dağıtım hem de dönüş çalışma zamanlarını, çift yönlü geçişleri ve canlı soğuk başlatma altyapı önizlemelerini doğrular. JSON çıktısı ayrıca doğrudan soğuk A→C değişimi desteklendiğinde `directPairRestartProtocol: 1` ve bir sahip değişimi öncesinde yeni bir teslimat veya alındı kontrolü gerektiren kullanıcı servisi denetleyicisi tarafından yönetilen uygulamalar için `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) alanlarını raporlar. Bu kontrolü uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim işlemi, backend ve sahip durduktan sonra kurulum kilidi altında kontrolleri yineler. Küme koordinasyonu devre dışı bırakılmış bağımsız olarak denetlenen bir worker, her iki sürümdeki eksiksiz SQLite geçiş kayıt defterini karşılaştırır. Denetleyiciler, kayıtlı worker'lar ve kanıtlanmış bir yönetilen rolü olmayan kurulumlar her iki kayıt defterini de karşılaştırır. Değişen worker geçişleri ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim kontrolü, canlı sahip uyumluluğunu kanıtlamaz. Bu karar için `backend upgrade --check` kullanın.

Sıcak (warm) backend incelemesi, denetleyici ve guardian üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `backend upgrade <sealed-dist> --check --json`, incelenen denetleyiciyi, yapılandırma özetini (digest) ve kesin yedekleme girişimlerini raporlar. Uygulama işlemi yalnızca sahip olunan bu girişimleri günlük (journal) revizyonları aracılığıyla iptal edebilir. Aday, emekliye ayırma öncesinde dondurulmuş denetim noktasını yine doğrular; inceleme bir kurtarma sertifikası yayınlamaz. Bilinmeyen sonuçlar ve yeni yedekleme girişimleri geçişi engeller. Tek başına bir yükseltme o komut içinde yeni bir kabul alır; ayrı bir `--check` kalıcı bir onay değil, bir incelemedir. Fleet ve local-sync planları, incelenmiş yetkilerini çağrılar boyunca korur.

Desteklenen bağımsız servisler için `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan> [--check]`, yürütme sahibini ve uygulama süreçlerini koruyarak bu planı doğrular veya uygular/devam ettirir. Mevcut backend sürümü güncellenmiş guardian altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>`, ana veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>`, bu planı paylaşılan geçiş kilidi altında uygular veya devam ettirir. Geri alma sonrasında `prepare <sealed-runtime> --from-plan <applied-plan>`, orijinal çalışma zamanlarını ve kesin veritabanı geçmişini kontrol ederek hâlihazırda uygulanmış olan aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>`, iki mühürlü sürümü arasındaki bir yükseltme veya geri alma için tam olarak o uygulanmış planı gerektirir. Eski köprüler, değiştirilmiş tanımlar, yabancı veritabanları ve yerel düğüm şema geçişleri reddedilir.

**Omnitron 0.4.13 itibarıyla:** `backend select <installed-sha256> --schema-plan <applied-plan>`, hâlihazırda uygulanmış bir ana genişletmeden sonra soğuk seçimi kabul eder. Yayınlanmış özel alındıyı, orijinal mühürlü sürümleri, gerçek veritabanını ve eksiksiz geçiş geçmişini kontrol eder. Daha sonraki bir adayın, planın hedefiyle birebir aynı ana ve düğüm geçiş ağacına sahip olması gerekir. Komut yalnızca veritabanını inceler; ne geçiş uygular ne de yeni bir genişletmeyi onaylar. Gerçek seçim yine de durdurulmuş bir backend ve sahip gerektirir. `--check` ayrıca olağan altyapı incelemesini de gerçekleştirir ve başka bir işlem çözülmemiş durumdayken reddedebilir.

`backend upgrade --check` için adayın CLI'ını kullanın. Boşaltma (draining) veya devretme (delegating) öncesinde sahibin beyan ettiği yaşam döngüsü sözleşmelerini kontrol eder; uyumsuz bir sahip, planlı bir sahip geçişi gerektirir. `backend status --json`, backend raporladığında `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesinden sonra kurtarma {#recover-after-an-execution-owner-crash}

Temiz olmayan bir sahip çıkışı uygulama süreçlerini canlı bırakabilir. Yeni bir sahip bunların yerel süreç tanıtıcılarını (process handles) devralamaz ve olağan başlangıç aynı önyüklemeye ait temiz olmayan bir alındıyı reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özel bir boşaltma ve geri alma hazırlayın.

launchd ile macOS veya systemd sistem servisleriyle Linux üzerinde `omnitron backend owner-reconcile prepare <worker-pids>` özel bir kurtarma planını mühürler. Node dışı süreçler de dâhil olmak üzere, çökme öncesinde kaydedilen tüm uygulama, worker ve alt (descendant) PID'leri virgülle ayrılmış bir liste olarak sağlayın. Plan; süreç yaşam sürelerini, ana makine önyüklemesini, yapılandırılmış servisleri, denetleyici günlüğünü ve temiz olmayan sahip alındısını bağlar. Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd etki alanını, yerel önyükleme oturumunu, gözlemlenen alt süreçleri ve bunların tutulan süreç gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtları yazar; SQLite'ı açmaz, servisleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya eski mühürsüz planlar yeniden hazırlık gerektirir.

Ayrıca onaylanmış boşaltma sonrasında `omnitron backend owner-reconcile acknowledge <absolute-plan>`, eski sahip kimliklerinin sonlanmış olmasını, her iki yapılandırılmış servisin durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilen tüm yaşam sürelerinin sona ermiş olmasını ve yürütme soketlerinin çekirdekte bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler, değişmiş yapılandırma, günlük, önyükleme oturumu veya plan kurtarmayı reddeder. Yalnızca eski (stale) olduğu kanıtlanmış bir sahip soketi kaldırılabilir. Orijinal temiz olmayan alındı arşivlenir; temiz bir kapanışı iddia etmek için hiçbir zaman değiştirilmez.

macOS'ta bu kanıt, sağlanan kimlikleri, gözlemlenen alt süreçleri ve tutulan süreç gruplarını kapsar. Sıradan launchd kullanıcılarının cgroup eşdeğeri bir yalıtımı yoktur: bu grupta hiç kaydedilmemiş, hâlihazırda ayrılmış ve üst süreci değişmiş (reparented) bir süreç güvenilir biçimde keşfedilemez. Bağımsız olarak kaydedilmiş alt süreçleri dâhil edin ve boşaltmayı denetleyin; boş bir süreç adı aramasını kanıt olarak değerlendirmeyin. Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümü başarılı olmalıdır.

macOS önyükleme sınırı (boot fence), süreç yaşam süresi denetimiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Geçmişteki `kern.boottime` metni aynı çekirdek çalışmaya devam ederken kayabilir; değişen bir zaman damgası hiçbir zaman yeniden başlatmayı kanıtlamaz. Kirli bir eski alındı, metni farklı olsa bile açık bir uzlaştırma gerektirir. Yeni bir plan, eksiksiz orijinal alındıyı ve hash değerini korurken mevcut UUID'yi bağlar. Önyükleme zamanı metnine dayanan eski planlar yeniden hazırlanmalıdır. Gerçekten temiz olan eski alındılar normal başlangıç için uygun kalır. Eski veya hatalı biçimlendirilmiş günlük yazıcı kimlikleri, PID'leri canlı olduğu sürece doğrulanmamış (unconfirmed) kalır; tanılamalar belirsizliği açıklar ve kurtarma yalnızca yerel ölüm doğrulandıktan sonra devam eder.

Uyumlu bir ikame sahip, uygulamaları başlatmadan önce onayı (acknowledgment) bir çekirdek kilidi altında tek seferde tüketir. Linux `flock` kullanır; macOS ise yerel `lockf` mekanizmasını kullanır. Yardımcı süreç çıkış yaptıktan sonra Node kilitli dosya tanımlayıcısını tutmaya devam eder; sürecin sonlanması, bir kilit dosyasını silmeden veya eski bir PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, son onay yayını başarısız olduğunda yeniden oynatmayı (replay) da önler. Bu özel kayıtlar kazara oluşan yarış durumlarına ve kesintiye uğramış kurtarmalara karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı tasdik (attestation) niteliği taşımazlar.

Başarısız bir başlangıç yeni bir plan ve yeni yerel kanıt gerektirir. Bu kurtarma sözleşmesine sahip olmayan daha eski bir çalışma zamanı, yalnızca bir ikame gerçekten temiz bir kapanmayı tamamladıktan sonra geri yüklenebilir. Başka bir sahip çökmesinden sonra koşulsuz eski ikili dosya geri alması sözü vermeyin. Sahipsiz (orphan) süreçlerin otomatik devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime`, yerel yapıt doğrulamasını yönetir. `omnitron runtime update`
ise yerel denetimin, Console'un ve kayıtlı yığınların incelenmiş geçişini yönetir.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Adayı çalıştırmadan mühürlü dosyaları, bağlantıları, çalıştırılabilir bitleri ve ana bilgisayar uyumluluğunu doğrular |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurar ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydeder |
| `omnitron runtime update apply <digest>` | Bu birebir SHA-256 planını yeniden kontrol eder ve bir kez uygular |
| `omnitron runtime update status [digest]` | Kalıcı makbuzu çevrimdışı okur. Bir özet (digest) belirtmek, kurulu adayı da kontrol eder. |
| `omnitron runtime update reconcile <digest>` | Bir işlemi durdurmadan, başlatmadan veya yeniden oynatmadan, tam olarak gözlemlenmiş hizmet veren adayı kabul eder |
| `omnitron runtime update recover <digest>` | Kapanmadan önce kesintiye uğramış kabulü serbest bırakır veya bir süreç geçişinin ardından önceki kurulumu geri yükleyip inceler |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Bir çalışma zamanı güncellemesinden sonra ertelenen uygulamaları, kayıtlı plan özetine göre önizler veya devam ettirir |
| `omnitron runtime update reserve <directory>` | Çalışan hizmetleri durdurmadan aday Console konteynerini önceden ayırır |
| `omnitron runtime update discard <directory>` | Bu örnek tarafından kaydedilen kullanılmamış bir Console konteyner rezervasyonunu serbest bırakır |

`omnitron --json runtime update` sırasında stderr üzerinde satır sonuyla ayrılmış
ilerleme olayları üretmek için `OMNITRON_UPDATE_PROGRESS=1` ayarlayın. Temiz bir
Omnitron çalışma kopyasında değişmemiş bir geliştirme kapsamı için
`pnpm exec xec update local-auto --status` mevcut makbuzu inceler ve
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]`, `local-sync` üzerinden
bir sonraki nitelikli commit'i önizler veya uygular (hiçbir şey değişmediğinde
önceki bir `--dry-run` işleminden gelen doğrulanmış kurulu çalışma zamanını ve
eşleşen hazırlanmış planı yeniden kullanır). Yeniden kullanılabilir yerel derlemelerde
ek derleyici ortam değişkenlerini izin listesine almak için `OMNITRON_DEV_BUILD_ENV`
ayarlayın.

Yerel bir güncelleme sırasındaki ilerlemeyi görmek için `omnitron runtime update status`
komutunu çalıştırın. Ajanlar, daemon kapalıyken veya aday erişilemez durumdayken bile
makbuzu okumak için `omnitron --json runtime update status --journal` komutunu
kullanabilir. `receipt.phaseEnteredAt`, güncelleyicinin her aşamaya ilk girdiği zamanı
kaydeder. Doğrulanmış bir çalıştırılabilir dosya yolu için
`omnitron --json runtime update status <digest>` isteğinde bulunun.

Güncellemeyi hazırlamak için Xec'i temiz bir Omnitron çalışma kopyasından çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma sınırlamalarını
inceleyin. `pnpm exec xec update local-sync --review <digest>` geçişi gerçekleştirir ve
listelenen uygulamaları yeniden başlatabilir. Kesintiye uğramış bir yanıtın ardından
`pnpm exec xec update local-sync --status` çıktısını inceleyin; belirsiz bir işlemi
tekrarlamayın. Aday halihazırda incelenen duruma hizmet veriyorsa
`pnpm exec xec update local-sync --review <digest> --reconcile` kullanın.
Geri yükleme için `pnpm exec xec update local-sync --review <digest> --rollback`
kullanılır. Önbellek dizini mevcut kullanıcıya özel olmalıdır. Xec, aynı commit ve
yerel Node üreticisi için doğrulanmış bir çalışma zamanını yeniden kullanır; değişmiş bir
çalışma kopyası yeni bir hazırlık gerektirir. Geliştirme çalışma kopyasında, aynı commit,
platform, mimari ve Node sürümü için tamamlanmış yerel sürüm derlemesini de keşfeder.
Baytlar, başka bir derleme, arşiv kopyası veya CI isteği olmadan kullanımdan önce yerel
olarak doğrulanır. Seçilen geçersiz bir yapıt, sessizce farklı bir derlemeye geri düşmek
yerine doğrulamada başarısız olur. Hazırlık, çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13'ten itibaren:** ana bilgisayar hazırlığı, doğrulanmış hedefinin
sürece özgü dosya sistemi kanıtını korur. Yeniden kullanım, aynı içerikleri tekrar
okumadan her girdinin kimliğini, izinlerini, sahipliğini ve değişiklik zamanını kontrol
eder. Değiştirilmiş bir dosya, bağlantı veya bildirim (manifest) bu kanıtı geçersiz
kılar; eski baytları geri yüklemek onu yeniden canlandıramaz. Yeni bir süreç veya ayrı
bir kopya bağımsız olarak doğrulama yapar. Serileştirilmiş bir yol ve SHA-256 asla
doğrulamayı atlama yetkisi vermez.

Paketleme en fazla dört bağımsız paketi birlikte kopyalar. Kurulum en fazla 16 normal
dosyayı birlikte diske yazar (flush), ardından alt öğelerinden sonra dizinleri yazar.
Her aşama, hata döndürmeden önce kabul edilmiş G/Ç işlemlerini bekler ve kurulum
yalnızca doğrulama ile kalıcılık başarılı olduktan sonra yayımlanır. Bu sınırlar,
yedekleme, canlı durum veya geri alma kabulünü değiştirmeden seri işi azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlü çalışma zamanı
kurulur kurulmaz kurulum makbuzunu döndürür. `local-sync` ise inceleme için
hazırlanmış planı döndürür. Ayrı bir süreç geçici derleme dizinini geri alır.
Temizliği incelerken aynı `OMNITRON_DEV_CACHE` değerini koruyun.

Kayıtlı her çalışma alanını, son kaldırma girişimini, varsa hatayı ve
`$OMNITRON_HOME/runtime/accepted-cleanup.json` içindeki kabul sonrası `automatic`
temizleme çalışanı durumunu (`queued | started | deferred | complete`; ayrıca
`xec update local-sync --status` ve `xec update local-auto --status` içinde
`cleanup` olarak da gösterilir; otomatik kullanımdan kaldırma,
`runtime/local-updates/` içindeki eskimiş rol başvurularını yalnızca kesintisiz bir
kabul edilmiş sahip devri zinciri boyunca serbest bırakır) görmek için
`pnpm exec xec update local-cleanup --status` komutunu ya da
`$OMNITRON_HOME/runtime/releases/` altındaki başvurulmayan kurulu çalışma zamanlarını
inceleyip kullanımdan kaldırmak (en yeni 5 sürümü, yakın zamanda dokunulmuş ağaçları ve
etkin/geri alma/Docker başvurularını koruyarak) için
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
komutunu çalıştırın. Bir kesintiden sonra devam etmek için
`pnpm exec xec update local-cleanup` komutunu çalıştırın. Temiz yerel commit'ler
`.runtime-build.lock` altında doğrulanmış dondurulmuş bir `node_modules` ağacını
yeniden kullanır (bağımsız `pnpm exec` çalışma kopyaları arasında çalışır, sıkı iç içe
`verifyDepsBeforeRun=error` altında tek bir eklemeli alt yol dışa aktarımı için
mühürlü çalışma alanı bağlantılarını yeniden kullanır, eksik bağlantılarda veya harici
sabit bağlantılarda yük okumalarından önce hızlıca başarısız olur ve macOS'ta APFS
klonlarını depo yazma sırasıyla okur) ve derleme alanı denetimleri macOS disk görüntüsü
destek birimlerini otomatik olarak algılar (1–8 GiB aralığına kırpılmış 1/64 kapasite
tabanını `OMNITRON_DEV_CACHE_RESERVE_MIB` ile yükseltin). Destekleyici Xec güncelleme
alt komutları arasında `xec update revalidate`, `xec update reattest`,
`xec update deploy` (hem Linux systemd hem de kullanıcı yöneticisi `kind: 'user'`
ilkelerini destekler), `xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(doğrulanmamış bir doğrudan hazırlığı bağımsız ve doğrulanmış bir operatör aracılığıyla
mühürler),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(kabul edilmiş bir doğrudan kurulum veya doğrulanmış geçmiş yer değiştirme sonrasında
bayatlamış bir `pending: 'prepare'` günlük girdisini kullanımdan kaldırır; hiçbir zaman
belirsiz bir uygulamayı değil),
`xec update fetch <commit> ... --baseline-catalog <file>`
(arşiv indirmelerini okuyucu kilitlerinden ayırır),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(ayrılmış Linux disk kullanımını ölçen salt okunur bir Pipeline üretir),
`xec host-operator <commit> ... --user-pair`
(`$OMNITRON_HOME/user-pair-operators/<review>` altında doğrulanmış bir kullanıcı
yöneticisi arşivi kaydeder) ve
`xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(kesintiye uğramış bir GitHub sürüm hazırlığını sınırlı aralık indirmeleriyle sürdürür)
da yer alır. Çalışan, kaldırmadan önce dizinin kimliğini ve derleme kilidini kontrol
eder. Kurulu çalışma zamanı ve güncelleme makbuzu temizlik boyunca kullanılabilir
durumda kalır.

Hazırlık, çalışan işler açısından salt okunurdur. Planı, güncellemeyi uygulamanın
iptal edebileceği yerel sahiplikteki yedekleme girişimlerini tam olarak adlandırır.
Geri yüklemeler, bilinmeyen sonuçlar ve onaylanmış yerel sahipliği olmayan işlemler
kabulü hâlâ engeller; bunlar asla başarılı bir iptal olarak değerlendirilmez.

Hazırlanan uygulamanın sağlığı, son doğrulamaya kadar kabul tabanı olarak kalır.
`apply` sırasında daha kötü sağlık durumu, kabulden veya süreç değişikliklerinden önce
reddedilir; incelenen plan daha zayıf bir temel çizgiyle değiştirilmez. Tek başına
iyileşme, özeti (digest) korur. Uygulama nesli, yapılandırma, roller ve altyapı dahil
diğer değişiklikler hâlâ mevcut kontrolleri gerektirir. Soğuk başlatma altyapı
önizlemeleri, korunan proje çalışma kopyası ağ geçidi nesillerini doğrular ve retleri
tiplenmiş `issue` kodlarıyla (`inspection-unavailable`, `ownership-unverified`,
`unhealthy`, `probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`)
etiketler; böylece sağlıksız veya doğrulanmamış bir eş hizmet, ağ geçidinin kendisinden
ayrı olarak raporlanır (ve değişmemiş bir canlı tahsis üzerindeki `probe-pending`,
başlatma sonrası gözlem süresi içinde çözülebilir). Bu durum, bir çalışan rotasyonunu
daha önceki bir planla uyumlu hale getirmez. Bkz.
[uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü tam bütünlük özetini korur. Yeniden başlatma
niyetinin karşılaştırılması yalnızca proje `loadedAt` zaman damgalarını hariç tutar;
dolayısıyla aynı tanımları yeniden yüklemek bir planı geçersiz kılmaz. Yapılandırma,
başlatma sırası, ortam, sürüm seçimleri ve sahip/envanter kimlikleri bağlı kalır.

Son kabul; rolleri, uygulamaları, sağlığı, kaynak izlemelerini, korunan başlatma
tanımlarını, Console'u ve yerel konteynerleri tek bir 15 dakikalık süre sınırı altında
gözlemler. Açıkça bekleyen bir başlatma veya hazır olma gözlemi bu süre bütçesi içinde
sonuçlanabilir. Değişmiş niyet veya yabancı sahiplik derhal reddedilir. Kayıp bir
okuma veya süresi dolmuş bir gözlem, muhtemelen sağlıklı bir adayı otomatik olarak
kullanımdan kaldırmadan `recovery-required` kaydeder. Makbuzu inceleyin ve hizmet
veren tüm durumu uzlaştırın ya da kurtarma isteyin; her iki işlem de belirsiz bir
başlatmayı tekrarlamaz.

`af43c7e3` ile derlenen bir CLI, süresi dolan bütçeyi `details.timeoutMs` alanında raporlar. Bir alt sistem bekleyen bir gözlem sağladığında, `details.lastObservation` bunun aşamasını, nedenini ve bildirilen herhangi bir PID'yi tanımlar. Güncellemeyi çevrimdışı incelediğinizde aynı neden `receipt.error` alanında görünür. Bir `console` gözlemi bekleyen bir Console yayınını tanımlayabilir. Bir `applications` gözlemi ise yeni bir işlem nesli bekleyen uygulamanın adını verebilir.

İncelenen özeti (digest) uygulamak ilk olarak `draining` durumunu kaydeder. `d52ccdde` içeren derlemelerde, `consolePublication` barındıran bir plan, mevcut Console ve uygulamalar hizmet verirken yeni nginx kapsayıcısını tahsis eder. Yerel kimliği (ID), portu, yapılandırması ve bağlanan derlemesi planla eşleşmelidir. Makbuz, tahsisin ne zaman başlayıp bittiğini `consoleAllocation.target` altında kaydeder. Eski Console adresini serbest bıraktığında, denetleyici aynı kapsayıcıyı başlatır ve derleme damgasını HTTP üzerinden okur. Kaybolan bir Docker yanıtı, kaydedilen kimliğe göre mutabık kılınır.

`d52ccdde` çalıştıran bir macOS örneğinde, orijinal nginx kapsayıcısı hâlâ Console adına ve portuna sahipken launchd hizmeti durdurmayı tamamlayabilir. Bu durumda güncelleme `The canonical Console belongs to another allocation` hatasını raporlar ve uygulama başlatmayı bekletir. Aynı hata bu derlemede kurtarma işlemini de engelleyebilir. Operatör destekli kurtarma planlamadan önce `plan.consolePublication.containerId` içindeki orijinal kimliği, tahsis makbuzunu ve HTTP üzerinden sunulan derlemeyi inceleyin. Hizmet veren kimlik doğrulanana kadar mevcut kapsayıcıyı ve yapılandırmasını koruyun.

`d1068168` ile derlenen koordinatör, denetimli kapatma sonrasında genel adı hangi kapsayıcının tuttuğunu doğrular. Seçilen denetleyiciyi başlatmadan önce incelenen önceki kapsayıcıyı tam Docker kimliğiyle serbest bırakır. Docker yanıtı kaybederse, kurtarma süreci aynı kullanımdan kaldırma makbuzunu kullanarak bu kimliği gözlemler. Genel adda farklı bir kapsayıcının bulunması işlemi engeller. Hazır bir tahsisin yeniden kontrol edilmesi, ilk kez hazır hale geldiği zaman bilgisini korur.

Kabul aşamasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen tamamlanmamış denemeleri iptal edebilir. Zaten tamamlanmış bir deneme yeniden oynatılmadan gözlemlenir. Denetleyici ardından herhangi bir işlemi durdurmadan önce güncel bir kurtarma sertifikası ve değişmemiş bir yeniden başlatma niyeti gerektirir. Yeni bir yedekleme denemesi veya değişmiş bir etkin revizyon yeni bir inceleme gerektirir. Hizmet veren denetleyici, bu kabul sözleşmesi için `runtimeRestartAdmissionProtocol: 1` değerini duyurur.

Duraklatma, arka uç değişimi boyunca korunur: yeni denetleyici, zamanlamaları geri yüklemeden ve yedekleme etkilerini kabul etmeden önce aynı yerel güncelleme makbuzunu okur. CLI yanıtı kaybolmuş olsa bile, `accepted`, `rolled-back` veya `aborted` durumu kalıcı olarak kaydedildikten sonra kayıtlı zamanlamalar devam eder. Bekletme sırasında, tek bir kapsamlı gözlemci makbuzu bir saniye sonra yeniden kontrol eder. Bilinmeyen yedekleme taleplerini hiçbir zaman temizlemez veya operatörün zamanlamalarını yeniden yazmaz. `omnitron backup schedules` komutu duraklatmayı raporlar; JSON çıktısındaki `admission` alanı güncelleme özetini/aşamasını veya kanıt eksik ya da geçersizse bir `unconfirmed` nedenini içerir.

Kabul işlemi kapatma öncesinde başarısız olursa, güncelleme kendi duraklatmasını serbest bırakır ve `aborted` olarak kaydeder; uygulamalar geri alma yeniden başlatması olmadan çalışmaya devam eder. Kaybolan bir serbest bırakma onayı makbuzda `draining` durumunu bırakır. Bu aşamayı kurtarmak, uygulamaları durdurmadan veya geri yüklemeden yalnızca aynı planın kabulünü serbest bırakır. `omnitron backend status` tüm etkinlikleri ve kurtarma engelleyicilerini raporlamaya devam eder.

Her yığın zaten tam olarak kaydedilmiş altyapı koruma incelemesine sahip olmadığı sürece, geri alma arka ucu da incelenmiş yığın başlatmayı desteklemelidir. Yeni bir aday kurmak, önceki çalışma zamanına bu yeteneği eklemez. Daha eski bir kurulum için önce `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` ile yalnızca arka uç geçişini kontrol edin. Bu geçiş incelenip etkinleştirildikten sonra `local-sync` işlemini yeniden hazırlayın. Yalnızca arka uç adımı sahibi ve uygulamaları korur; sonraki yerel plan bunların yeniden başlatılmasını kapsar ve sahip geri alması için yükseltilmiş arka ucu saklar. Kapsamı ve kurtarma sözleşmesi için [arka uç devri](./backend-handoff.md) belgesine bakın.

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` modülünden `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` veya `runtimeDigestRecord` işlevlerini içe aktarır. `inspectRuntimeArtifact`, doğrulanmış bir dosya sistemi anlık görüntüsü (`RuntimeArtifact`) için bir `assertUnchanged()` kontrolü döndürür ve özet doğrulaması ile son tek geçişli güncellik kontrolü arasında çalıştırılan isteğe bağlı bir `readDetails` geri çağrısı kabul eder. Değişen bir anlık görüntü kanıtı geçersiz kılar; bu, yürütme veya etkinleştirme için kalıcı bir yetkilendirme değildir.

## Dağıtımı izleyin {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef yığını seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı doğrular. Pencereyi kapatmadan önce her neslin başlatılmasını ve sağlık durumunu kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>` komutu seçilen yayıncı ile sabitlenmiş proje ve çerçeve commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını inceleyin. |
| İnceleme | `omnitron pipeline show <id>` komutu ortam değerleri dahil kayıtlı bir tanımı okur. Çıktıyı gizli tutun. Bir yürütme için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` komutu kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Geçiş provası yapma | `omnitron stack prepare-rehearsal <project> <stack> <release>` fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>` bu özel kopya üzerinde incelenmiş uygulama kayıt defterini çalıştırır. |
| Yazma sonrası dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>` dönüş sürümüne, yoklama commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdi ile `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabulü kontrol etme | `omnitron stack check-release <project> <stack> <release>` hedefin bu sürümü kabul edip etmediğini raporlar. Herhangi bir şeyi durdurmadan önce engelleyicilerini inceleyin. |

### Kayıp bir yanıtı kurtarın {#recover-a-lost-reply}

Öncelikle orijinal çalıştırmayı `omnitron pipeline reconcile <runId>` ile inceleyin. Mutabakat makbuzları okur. Tek başına eksik bir yanıt, alıcının halihazırda işlem yapıp yapmadığını size söyleyemez.

- Seçilen bir sürüm için `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri doğrulayın**. Orijinal `--release`, `--manifest` özetini ve `--node-id` değerini sağlayın. Bu işlem başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam bir durdurma için `omnitron stack confirm-stop <project> <stack>` ile **orijinal işlemi doğrulayın**. `--operation`, `--source-node` ve `--source-host` parametrelerini incelenen durdurma işlemiyle eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>` komutu, bir ön koşul başarısız olduktan sonra atlanan uygulamaları önizler. `--review` parametresini vermeden önce önerilen listeyi doğrulayın.

### Kesintiye uğramış bir kurulumu inceleyin {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için nitelikli bir denetçi ile `omnitron fleet rollout inspect-stage-fence <node>` komutunu kullanın. Karşılık gelen Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya bunun yerel karşılığı olan `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana bilgisayar ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation` komutu durmuş bir yükleyiciyi ve kira kaydını inceler. Kayıtlı örnek üzerinde yalnızca incelenen kira kaydını sonlandırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Makbuzunu çalıştırma kaydıyla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'ı arka planda başlatır. Geçerli çalışma dizinindeki veya herhangi bir üst dizindeki `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek                      | Etki                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | `omnitron.config.ts` için açık dosya yolu             |
| `-p, --project <name>`       | Başlangıç proje adı (varsayılan: CWD'den otomatik algılanır) |
| `-f, --foreground`           | Daemon'ı terminale veya denetleyiciye (supervisor) bağlı olarak çalıştırır |
| `--no-infra`                 | Docker altyapı sağlamasını atlar                      |
| `--no-watch`                 | Daemon genelinde dosya izlemeyi devre dışı bırakır    |
| `--master`                   | İlk çalıştırma: bir kümede master olarak yapılandırır |
| `--slave [host:port]`        | İlk çalıştırma: slave olarak yapılandırır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp`   | Otomatik konsol arayüzü (console UI) başlatmayı açıp kapatır |

Ön plan başlatması kontrolü CLI çıkış işleyicisine değil, daemon yaşam döngüsüne devreder. Süreç, başlatma sonrasında RPC sunmaya devam eder; kapatma işlemini Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` çağrısı bu durumu bildirir ve ikinci bir denetleyici başlatmadan sonlanır.

### `omnitron down` {#omnitron-down}

Daemon'ı durdurur — bu tekil kuruluma ait yönetilen tüm projeleri, stack'leri ve altyapı konteynerlerini düzgün bir şekilde durdurur. Yalnızca metin çıktısı üretir (`--json` ve `OMNITRON_OUTPUT=json` seçeneklerini başlamadan önce `2` çıkış koduyla reddeder) ve kapatma başarısız olursa veya daemon'a ulaşılamazsa sıfır olmayan bir çıkış koduyla sonlanır.

### `omnitron release preflight` {#omnitron-release-preflight}

Derleme aracı kullanılabilirliğini, yapılandırılmış builder kapasitesini, etkin ve kuyruktaki işleri ve paylaşımlı depo (shared-store) yayını desteğini inceler. CI veya pipeline kapıları için `--json` seçeneğini destekler.

### `omnitron release builds [project]` {#omnitron-release-builds}

Denetleyici derleme işlerini listeler; isteğe bağlı olarak kayıtlı tek bir `[project]` ile sınırlandırılabilir. Ajan veya CI istemcileri için `--json` seçeneğini destekler.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Kapıları, ilerleme durumu ve son hatası dahil olmak üzere tek bir derleme işini ID'ye göre okur. İş sonuçlanana kadar aşama geçişlerini gözlemlemek için `--follow` parametresini geçin; `--json` seçeneğini destekler.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Diğer projelerin tuttuğu yuvaları etkilemeden kuyruktaki veya çalışmakta olan tek bir derleme işini ID'ye göre iptal eder. `--json` seçeneğini destekler.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanarak yerel veya uzak bir stack için dağıtım kabul kararını okur. `--json` seçeneğini destekler ve ret durumunda sıfır olmayan bir çıkış koduyla sonlanır.

| Seçenek | Etki |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: aynı sahip (owner) ve korunan konteynerler üzerinde bir uygulama yeniden başlatmasını inceler |
| `--add-application <name>` | `--infrastructure preserve` ile birlikte, `stoppedStackReconciliation` özelliğini destekleyen bir alıcıda bağımsız bir uygulama (başlatma bağımlılığı veya migrasyonu olmayan) eklenmesini inceler |
| `--return-expansion <digest>` | `--infrastructure preserve` ile birlikte, tek uygulamalı bir genişletmeden dönüşü inceler (elde edilen incelemeyi `stack start --deployment-review <digest>` komutuna geçin) |
| `--prepared <digest>` | Hazırlanmış kesin bir değiştirme kaynağını yeniden denetler |
| `--recovery-release <id>` | Migrasyonu yapılmış şema üzerinde yazma işlemleri için kalifiye edilmiş bir dönüş sürümünü inceler |
| `--recovery-run <uuid>` | Kurtarma sürümü için yerel kalifikasyon çalıştırma ID'si |
| `--recovery-probe <commit>` | Kalifiye edilmiş uygulama kurtarma yoklamasının (probe) tam Git commit'i |
| `--first-write` | Eklemeli bir migrasyon için denetlenen uygulamaları ve ilk yazma kabulünü inceler |
| `--verify-run <uuid>` | İlk yazma incelemesi sırasında yerel bir kapalı fiziksel kopyayı yeniden okur |

### `omnitron ping` {#omnitron-ping}

Daemon'ın soketi üzerinden yanıt verip vermediğini yoklar. `0` çıkış kodu ulaşılabilir anlamına gelir; sıfır olmayan değer daemon'ın kapalı veya ulaşılamaz olduğunu gösterir. Yalnızca metin çıktısı üretir (`--json` ve `OMNITRON_OUTPUT=json` seçeneklerini `2` çıkış koduyla reddeder; yapılandırılmış canlılık kontrolleri için `omnitron --json status` veya `omnitron --json health` komutlarını kullanın).

### `omnitron kill` {#omnitron-kill}

`omnitron down` yanıt vermediğinde yerel daemon sürecini zorla sonlandırır. Uygulamaların düzgün bir şekilde boşaltılmasını (draining) gerçekleştirmez; sonrasında çalışan süreçleri ve sahip (owner) makbuzlarını inceleyin.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platformun süreçlerini işletim sistemine kaydeder. Yerleşik (resident) modda, bağımsız guardian arka ucu denetlerken owner uygulamaları çalışır durumda tutar. Bağlaşık (coupled) modda daemon uygulama süreçlerinin de sahibidir; bu nedenle arızalanması uygulamaları kesintiye uğratabilir. İşletim sistemi denetimi ve uygulama denetimi ayrı sorumluluklara sahiptir.

| Komut | Etki |
| ------- | ------ |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik (resident) mod durdurulmuş bir arka uç ve owner gerektirir |
| `omnitron service install --prepare` | Süreçleri durdurmadan bağımsız owner/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Seçilen guardian/arka uçtan ayrı olarak kurulu bir owner sürümünü hazırlar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Özel Linux servis hesabı, denetlenmiş gözetim kaydını yayınlar ve bir önceki kaydı korur. |
| `omnitron service system-pair <action>` | Ana makine yöneticisi özel systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma kesin inceleme kaydını gerektirir. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Özel Linux servis kimliği altında her iki korunan çalışma zamanı önizlemesini okur. |
| `omnitron service system-transition <operation>` | İncelenmiş bir systemd çifti geçişini (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`) denetler; `--recovery-review`, uyumsuz ve reddedilmiş doğrudan bir operatör değiştirilirken önceki bir `prepared.json` dosyasının SHA-256 özetini de kabul eder (gizli `omnitron service system-seal` komutu onaylanmamış bir doğrudan hazırlığı mühürler). |
| `omnitron service receiver-completion --request <base64url>` | Yüklemeyi yeniden oynatmadan bağımsız bir denetçi aracılığıyla, korunan doğrulanmış kaynağından çözümlenmemiş bir pasif alıcı kurulumunu tamamlar. |
| `omnitron service receiver-retention --request <base64url>` | Olağan bir ardıl kurulumun ardından önceki bir pasif alıcı aşamasından kalan yalnızca doğrulanmış yinelenen `source/` ve `runtime.tgz` dosyalarını kullanımdan kaldırır. |
| `omnitron service user-enrollment --request <input>` | Salt okunur Linux kullanıcı yöneticisi kayıt incelemesi (`--json` gerektirir; kiralama sorgusu veya mutasyon üretmez). |
| `omnitron service user-operator <operation> --review <digest>` | Etkin Fleet kiralaması altında kalifiye edilmiş, etkin olmayan bir Linux kullanıcı yöneticisi operatörünü (`inbox`, `place`, `inspect`) alır veya inceler. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Herhangi bir mutasyon başlatmadan etkin Fleet kiralaması altında bir Linux kullanıcı yöneticisi önerisi hazırlar. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Kayıtlı ana makinede doğrulanmış bir operatörü ve Fleet kullanıcı planını bağlar (veya korunan onayı inceler). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Etkin Fleet kiralaması altında tam olarak onaylanmış kullanıcı yöneticisi komutunu bir kez yürütür (`execute`) veya gözlemler (`observe`) (gizli `omnitron service user-pair-maintenance --selector <hex>` çalışanı incelenmiş ağ geçidi bekletmelerini işler). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Bir Linux sistem teslim geçişi sırasında eski bir pasif hazırlama çitini (staging fence) inceler veya kurtarır |
| `omnitron service recover-installation` | Kesintiye uğramış bir işletim sistemi servis kurulumunu inceler veya kurtarır |
| `omnitron service uninstall` | Denetlenen daemon'ı durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetim yapıp yapmadığını ve ne bildirdiğini gösterir |

Hazırlık aşaması, her iki rolü de varsayılan olarak seçilen mühürlü çalışma zamanına ayarlar. `--owner-runtime`, halihazırda kurulu ve doğrulanmış başka bir owner'ı tam SHA-256 özetiyle seçer. Yerel çalıştırılabilir dosyası ve beyan edilen yetenekleri, seçilen arka ucu karşılamalıdır. İncelenmiş kapatma sonrasında aynı owner özeti, seçilen arka uç özeti ve servis kapsamıyla kurulum yapın. Farklı kurulu rolleri incelemek için durdurulmuş durumdayken `service install --prepare` komutunu tekrarlayın. Kaydedilen plan hâlâ aynı örneğe, yürütme dizinine, kapsama ve yerel servislere ait olmalıdır; geçerli kabukta bulunmayan gizli bilgiler (secrets) dahil olmak üzere doğrulanmış özel ortamı birebir korunur. Geçersiz kaydedilmiş kayıtlar hazırlığı reddeder. Kurulum, çalışma zamanı işlem kilidi altında katı rol eşleşmesini korur ve durdurulmuş süreçler ile durağan yerel servisler gerektirir; yalnızca PID'nin eksik olması yeterli değildir. Servisleri durdurmaz, geri dönüş seçeneği belirlemez veya eski bir owner'ın yeteneklerini otomatik olarak yükseltmez. Yalnızca arka uç güncellemeleri `backend upgrade` komutunu kullanır ve mevcut owner'ı korur.

| Platform | Kapsam (`--scope user\|system`) | Yazılan dosyalar |
| -------- | ------------------------------- | ---------------- |
| macOS | `user` (master için varsayılan) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |
| Linux | `system` (slave için varsayılan) | `/etc/systemd/system/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |

**Yeniden başlatmalar yalnızca çökme durumundadır**, bu nedenle `up` ve `down` komutları önceki anlamlarını korur. Düzgün bir `omnitron down` çağrısı 0 ile çıkar ve kapalı kalır; bir çökme veya `SIGKILL` olağandışı şekilde sonlanır ve süreç yeniden başlatılır (launchd'de `KeepAlive={SuccessfulExit:false}`, systemd'de `Restart=on-failure`). Servisi kurmak `down` komutunu elinizden almaz.

Bağlaşık (coupled) modda denetleyici, `omnitron up` komutunun çatalladığı aynı `daemon-entry.js` dosyasını çalıştırır — iki başlatıcılı tek bir daemon kod yolu — ve bu giriş noktası tekil örnek (single-instance) PID koruması tutar; dolayısıyla ikisi asla aynı anda bağlanamaz.

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9'dan itibaren bir kaynak uygulamanın başlatılması veya yeniden
başlatılması, başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Uygulama
kaynak dosyaları değişmemiş olsa bile onarılmış bir paket kurulumu yeniden
çözümlenir. CLI ve RPC yalnızca çevrimiçi olduğu doğrulanan uygulamalar için
başarı bildirir; yeniden denemeden önce başarısız olmuş veya devam eden bir
başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanı pnpm kancasını ve dağıtım kilit dosyasını hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve onu izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir; `--reuse-only <digest>` yeniden derleme yapmadan doğrulanmış bir derlemeyi yeniden kullanır |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, durdurulmuş bir yerel çalışma ağacını incelenmiş altyapı üzerinde başlatır ve izlemeye devam eder. Tek seferlik çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>] [--explain]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir yığın için, SDK çıktılarını ve mevcut sahip nesillerini kaydedilmiş yenileme makbuzlarıyla karşılaştırır. `--explain`, sahiple iletişim kurmadan (`admission: "not-checked"`) yerel kayıt defteri meta verilerinin, checkout revizyonunun/ağacının, kilit dosyasının/girdilerinin, çözümlenen SDK sürümlerinin ve `previous.identity` değerinin (`device-changed-without-uuid`; yeni macOS makbuzları APFS birim UUID'si + inode bağlar) çevrimdışı tanılamasını çalıştırır. Genel `--json` bayrağını destekler. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Diğer yığınlara dokunmadan, değişmemiş ve kabul edilmiş bir kayıt defteri SDK'sı üzerinde tek bir temiz `preserve` başlatmasını (veya bildirilen `staticCheckoutFiles` ile sınırlı bir değişikliği) onaylar. Depo nesne biçimiyle eşleşen tam küçük harfli SHA-1 (40 onaltılık) veya SHA-256 (64 onaltılık) tüketici commit kimliklerini kabul eder. |
| `omnitron sdk prepare [checkout] --check` | Bir sonraki geliştirme seçiminin bir kurtarma anlık görüntüsüne ihtiyaç duyup duymadığını belirler. Tüketiciler hizmet verirken bunu korumak için `--check` bayrağını kullanmayın. |
| `omnitron sdk reconcile --stack <name> --check` | Kaydedilmiş bir SDK başlatmasını sahibe karşı inceler. Onaylanmış bir başlatmayı doğrulamak için `--check` bayrağını kullanmayın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuş durumdayken mevcut dosyaları inceler. `--review <digest>` incelenen durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Açık geri alma yapıtlarıyla incelenmiş dondurulmuş bir kayıt defteri SDK geçişini geri yükler veya hazırlar (tam SHA-1/SHA-256 tüketici nesne kimliklerini doğrular; önceden SDK makbuzu olmayan ilk geçişte, `plan.before.rollbackPatch` altında geri alma için kesin bir commit edilmiş `@omnitron-dev/prism` yamasını saklayabilir; farklı bir pnpm sürümünü sabitleyen eş yerel bir projeyi incelerken `OMNITRON_SDK_INSPECTION_PNPM` ortam değişkenini mutlak bir pnpm ikili dosyasına ayarlayın) |
| `omnitron sdk vendored` | Commit edilmiş SDK arşivlerini geri yükler; kilit dosyası bütünlüğünü, kurulu dosyaları ve geçişli paketleri doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan korunan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` parametresini kabul eder. Geliştirici seçimi makineye yereldir.
İzleyici `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka planda
bir izleyici oluşturmaz. Bu komutu çalışır durumda tutun veya çıkıştan sonra
yeniden başlatın.

`recover`, doğrulanmış dosya sahipliğine sahip korunmuş bir geçiş ve durdurulmuş
kaynak uygulamalar gerektirir. `--stack` ile adlandırılmış yerel yığını da
denetler. Kesintiye uğramış bir derleme veya kurulum öncesinde sahipliği
kaydedilmemiş ilgisiz düzenlemelerin veya çıktıların üzerine yazmayı reddeder.
Kurtarma işlemi baytları ve bağlamaları geri yükler; uygulamaları yeniden
başlatmaz veya hazır olduklarını onaylamaz. Çalışmaya devam etmeden önce
`sdk status` çıktısını ve incelenen yığın durumunu inceleyin.

Omnitron 0.4.9'dan itibaren `sdk status` ayrıca mevcut Turbo derleme
girdilerini, yerel Node üreticisini ve çıktı özetlerini doğrular. Bunlar
yalnızca kaydedilmiş derleme kontrol noktasıyla eşleştiğinde güncel bir derleme
bildirir. Değişen kaynaklar veya bağımlılıklar, tamamlanmamış bir derleme ya da
daha eski bir kontrol noktası, yeniden derleme için `sdk dev` gerektirir;
inceleme hiçbir zaman kurulum, derleme veya uygulama yeniden başlatması yapmaz.

Onaylanmış bir kayıt defteri SDK kurulumu çalıştıran bir yığın için
`sdk status --stack`, kabul edilmiş bir `local-sync` çalışma zamanı
güncellemeleri zinciri tarafından üretilen yeni uygulama nesillerini de doğrular
(bağlı bir `registeredPath` fiziksel `root` konumuna çözümlendiğinde ve hizmet
veren nesiller, sahip kimliği, korunan durdurma kimliği ve envanter; prepare,
admit, restore ve accept aşamaları boyunca eşleştiğinde `runtime update prepare`
tarafından eklenen salt okunur `registrySdk` temel çizgisini kullanarak).
`registrySdk` yalnızca `sdk status --stack` için temel kanıt niteliğindedir —
hiçbir zaman kurulum makbuzlarını değiştirmez veya SDK seçimi, kurtarma,
uzlaştırma ya da geçiş için yetki vermez; ayrıca iptal edilmiş bir plan, geri
alma, düz durdurma/başlatma, `preservationRenewal` veya değişmiş bir checkout
tarafından oluşturulamaz. SDK koruma işlemi sırasında ilerleme satırları;
tamamlanan normal dosyaları, sembolik bağlantıları ve mantıksal MiB değerini
en fazla 2 saniyede bir (ve `verify` aşamasında bir kez) bildirir.

SDK izleme, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9'dan itibaren izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini izler; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreteçler ve paylaşılan yapılandırma dahil olmak üzere derleme girdilerini Turbo'da bildirin. Desteklenmeyen veya sınırlandırılmamış izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler sonrasında işlenir. Üretilen çıktılar ve kurulu bağımlılıklar bir yeniden derleme döngüsü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

*Proje*, birden fazla adlandırılmış yığına sahip tek bir depodur. Depoyu bir
kez kaydedin; alt dizin yapılandırmaları bu sahibe yığınlar sağlar. Bileşim ve
güvenli birleştirme için bkz. [projeler ve yığınlar](./projects.md).

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu bir kez kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Tüm kaynak yığınları içe aktarır; isteğe bağlı `--registration` daha eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | Uygulamaları yeniden başlatmadan, içe aktarılmış bir kaynağı bağımsız bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıkları ve kapsam uyarılarını gösterir; genel `--json` bayrağını destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Yığın yönetimi {#stack-management}

Bir *yığın* (*stack*), bir proje içinde adlandırılmış bir ortamdır (tipik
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
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı (`--checkout-restart`, checkout ağ geçidi yeniden başlatma kurtarmasından önceki eski bir yerel arka uç ile köprü kurar). Uygulamaları bulundukları durdurulmuş veya çalışır durumda bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Korunan konteynerlere sahip çalışan bir yerel çalışma ağacı yığınında [yerel ağ geçidi Lua yeniden yüklemesinin](#reload-local-gateway) yönetici önizlemesi veya onayı (`--revalidate`, bir Docker yeniden başlatmasından sonra kontrol eder). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Uygulamaları başlatmadan soğuk başlatma sonrasında yerel bir ağ geçidi değişikliğini inceleyin.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Yapılandırılmış depodan eksik bir sürümü getirin, hedef kabulünü kontrol edin ve arşivleri yerel veya uzak bir yığında hazırlayın |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığını başlatın. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. `--infrastructure preserve` ile `--add-application` / `--return-expansion`, tek uygulamalık bir genişletmeyi uygular veya geri alır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel yığını kayıtlı kaynağından başlatın ve sürüm seçimini temizleyin. Yalnızca sürüm (release-only) yığınları bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme durdurmasında düğümlerdeki korunan sürümü sürdürün. Kısmi ve onaylanmamış sonuçlar sıfırdan farklı çıkış koduyla sonlanır. `--json` çıktısında her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ile her hedefi inceleyin. Varsayılan davranış uygulamaları ve konteynerleri durdurur, birimleri (volumes) korur. Konteynerleri ve sahipliği koruyarak yalnızca uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti (digest) kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını (konteynerler, portlar) gösterin |

Yalnızca uygulamalara yönelik bir bakım durdurması, otomatik uygulama sürdürmeyi
de devre dışı bırakır ve seçili sürümü korur. Bir arka uç veya sahip yeniden başlatması
uygulamayı tekrar başlatmaz; bunun için açıkça `stack start` kullanın. Her iki durdurma modu da
aynı izinleri, incelemeyi, yürütme sınırını (execution fence) ve düğüm bazlı makbuzları paylaşır.
Korumayı doğrulayamayan eski bir uzak düğüm, yıkıcı bir geri dönüş (fallback) almak yerine hazırlığı engeller.
Bkz. [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatmasından sonra {#revalidate-local}

Aynı konteynerler yeniden sağlıklı hale gelmiş ancak gözlemlenen nesil (generation)
değişmişse, bir yönetici çalışan arka uç üzerindeki kanıtları inceleyebilir.
Bu işlem, kendi altyapısına sahip kayıtlı bir yerel yığın, korunan
bir tahsis ve mevcut bir koruma (preserve) başlatma onayı gerektirir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, yığını, konteyner kimliklerini ve değişiklikleri karşılaştırın.
Onaylayıp onaylamamaya karar vermeden önce `data.launch` değerini inceleyin.

| Ne değişti? | `data.launch` | Onayın etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kaydedilen başlatma onayı geçerliliğini korur. |
| Yalnızca yerel gözlem farklı | `renew` | Omnitron, bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme yeni gözlemi alır. Kaydedilen başlatma değişmeden kalır. |

Başlatmanın kendi incelemesine ihtiyacı varsa, bunu
`omnitron stack start sample dev --infrastructure preserve --dry-run` ile inceleyin.

Onaylamak için tam `data.digest` değerini
`omnitron stack revalidate sample dev --review <digest>` komutuna iletin. Bu işlem
konteynerleri yeniden inceler. Değiştirilmiş bir konteyner veya değişmiş bir sahip, yapılandırma
ya da ingress bağlaması onayı engeller. Bu adımların hiçbiri uygulamaları başlatmaz,
konteyner sağlamaz, sürüm seçmez veya migrasyon çalıştırmaz.

### Yerel bir ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi konteynerine sahip, çalışan ve bağımsız olarak sahiplenilen
bir yerel çalışma ağacı yığınında yönetici, uygulamaları durdurmadan veya
konteyneri değiştirmeden iki farklı 40 karakterlik Git commit'i arasında değişen
mevcut tek bir `lua/*.lua` dosyasını (mod `0644`) inceleyip yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme, her iki commit'i de yerel Git nesnelerinden okur; HEAD, Git
indeksi ve canlı bağlanmış dosyaların `--to` ile eşleştiğini doğrular; dört salt okunur
ağ geçidi bağlamasını (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
doğrular ve 64 karakterlik SHA-256 `digest` ile birlikte `operation: "reload"` (veya önceden
onaylanmış bir yeniden yükleme yalnızca izleyici mutabakatı beklediğinde `"adopt"`)
döndürür. `--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme OpenResty yapılandırmasını test eder,
`~/.omnitron/gateway-reloads/<container-id>/checkout.json` altına özel bir niyet makbuzu kaydeder,
bir adet `HUP` sinyali gönderir, aynı ana süreç (master) altında yedek çalışanların (workers) hazır olmasını bekler
ve yalnızca `launch` değeri `renew` olduğunda kayıtlı başlatma onayını yeniler. Onay sırasında
RPC alındı bildirimi kaybolursa, CLI `outcome: "unknown"` ile sıfırdan farklı çıkış koduyla sonlanır
ve otomatik olarak yeniden denemez; başka bir işlem yapmadan önce yığını inceleyin ve önizlemeyi tekrar çalıştırın.

Devre dışı bırakılmış bir yerel yığın için, tamamlanmış mevcut `--keep-infrastructure` durdurmasıyla birlikte `--retained-stop <uuid>` kullanın (aktif bir altyapı izleyicisinin çalışmadığı soğuk bir ağ geçidi durdurması, `stack stop --keep-infrastructure --dry-run` çıktısında `coldGateway: true` ayarlar, bağımsız envanter doğrulaması ile açık bir `--review <digest>` gerektirir ve `retainedGatewaySha256` kaydeder). `--revalidate` ve `--retained-stop` birbirini dışlar ve `--retained-stop` küçük harfli bir v4 UUID olmalıdır. Korunan her konteyner kimliğini, başlangıç zamanını ve Lua karma değerini (hash) kontrol edin. `--review <digest>` eklerken aynı commit'leri ve durdurma UUID'sini koruyun. Önizleme ve onay `savedStart: null` ve `launch: "separate-review-required"` bildirir. Uygulamalar durdurulmuş halde kalır. Ağ geçidi makbuzu bir SDK, yedekleme veya veritabanı migrasyonu için yetki vermez.

### Korunan altyapı ile yeniden başlatma {#restart-with-preserved-infrastructure}

Korunan bir sürüm için, yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenen durdurmadan sonra, döndürülen özeti (digest) tam olarak o başlatma için kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması, sürüm kabulünü ve yerel altyapı kanıtlarını yeniden kontrol eder.
Sağlama (provisioning), kurulum, migrasyonlar, statik yüklemeler ve ortam
sağlamayı atlar; bir uyuşmazlık başlatmayı reddeder. Çalışma zamanı veya kurulu yol değişikliği
önceki özeti geçersiz kılabilir ve yeni bir inceleme gerektirebilir.

`stack stop --keep-infrastructure` kalıcı olarak koruma politikasını seçer. Düz bir
başlatma veya otomatik başlatma bunu sessizce mutabakat (reconciliation) ile değiştiremez. Açık
`--infrastructure reconcile`, ayrı olarak incelenen bir sağlama, kurulum ve
migrasyon işlemidir. Sorumluluk sınırı için bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console'da **Stacks → Diagnose** altında görünür. JSON çıktısı
`checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred`
kapsamını içerir. Çıkış kodu `0`, ön koşul kontrollerinin (olası planlı
oluşturma/indirmelerle birlikte) geçtiği anlamına gelir; `1`, engelleyicilerin bulunduğu anlamına gelir;
`2`, kanıtların eksik olduğu veya isteğin başarısız olduğu anlamına gelir. Başarılı bir ön koşul kontrolü
veritabanı migrasyonlarını veya uygulama başlatmayı onaylamaz. Herhangi bir sağlama veya migrasyon gerçekleştirilmez.

Yerel Docker kontrolleri; bildirilen konteyner sahipliğini, belirtim değişikliklerini,
sağlığı, imaj ve adlandırılmış birim (named-volume) kullanılabilirliğini, bağlama noktalarını (bind mounts)
ve ana bilgisayar port çakışmalarını içerir. Uzak hedef ana bilgisayar kontrolleri açıkça eksik kalır;
`infra inspect` ve `node check` tamamlayıcı kanıt sağlar. Proje yapılandırması, arka plan programının
(daemon) yüklü yapılandırmasıdır; proje yapılandırma dosyalarını düzenledikten sonra yeniden yükleyin.

### Durdurulmuş bir yığını incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Neyi belirler |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Nitelikli derleme makinesinde taşınabilir dağıtım bildirimlerini yakalayın. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana bilgisayar yapılandırmasını ve birim özetlerini (digest) okuyun. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu özel bir yapılandırmayı onaylayın (attest) ve Linux alıcısında kısa ömürlü pasif bir kuruluma yetki verin. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini (ticket) kullanarak incelenen ana bilgisayar yapılandırmalarını kurun. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış parmak izlerini kullanarak verilen Monero mainnet alt adreslerini bir cüzdana karşı kontrol edin. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Durdurulmuş bir yığının sürümünü ve alıcısını inceleyin. Döndürülen özeti `--review` parametresine iletmek bu yerleşimi kaydeder (başlatmaları `stack confirm-start --journal-run <ids...>` ile onaylayın). |

Yerleşim kararı hedefi belirler. Başlatmadan sonra çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch`, bir uygulama için kaynak gözlemini kontrol eder. Kaydını incelemek için `omnitron watch status <app>` (mevcut olduğunda `Source build <state> · attempt <N> · accepted <N|none>` çıktısını verir), süreç çalışırken beklemeye almak için `omnitron watch suspend <app>` ve gelecekteki değişiklikler için bu kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` komutunu kullanın.

Bu komutlar bir `[app]` argümanı kabul eder. Herhangi bir uygulama belirtilmediğinde yönetilen **tüm** uygulamalar üzerinde çalışırlar.

`start`, `stop` ve `restart` yalnızca metin çıktısı üretir ve bir işlemi başlatmadan önce `--json` ile `OMNITRON_OUTPUT=json` seçeneklerini reddeder. Ortaya çıkan uygulama durumunu yapılandırılmış biçimde gözlemlemek için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Çalışan daemon üzerinden adı belirtilen bir uygulamayı başlatır. Filo genelinde bir başlatma işlemi durdurulmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçilen uygulamaları durdurur. Zorla durdurma istemek için `--force` geçin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Adı belirtilen bir bootstrap uygulaması için denetlenen alt süreçleri sıralı olarak yeniden yükler; ilk alt süreç hatasında, kimlik değişikliğinde veya 30 saniyelik sağlık zaman aşımında durur. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam yeniden başlatma çağırır. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam bir uygulama adı kullanın. Mevcut bir uygulama, proje yeniden yüklemesinden sonra dahil olmak üzere kayıtlı başlatma tanımını kullanır. İki yığın tarafından paylaşılan kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tanıtıcı eksik olduğunda `start` ve `restart`, eşleşen projesinden ve yığınından bir bildirimi kabul eder. Adlandırılmış bir başlatma komutu daemon'a ulaşamazsa hata vererek çıkar. Daemon'ı `omnitron up` ile başlatmak, yapılandırılmış yığınlarını da başlatabilir. Yönetilen her uygulamayı hedeflemek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. Daemon'a ulaşılamadığına dair bir mesajdan veya kopan bir bağlantıdan sonra körü körüne yeniden denemek yerine gözlemlenen uygulama durumunu her zaman `omnitron list --json` ile doğrulayın. Daemon'ı açıkça kapatmak için `omnitron down` kullanın.

Adlandırılmış bir `stop` komutu mevcut süreç grubunu kontrol eder; etkin bir yığında uygulama dışlamasını kalıcı olarak **kaydetmez**. Sonraki bir yığın başlatma veya önyükleme kurtarma işlemi bu uygulamayı yeniden başlatabilir. Başarılı bir durdurma makbuzunu, bir portun veya iş yükü kimliğinin yeni bir kurulum için kullanılabilir kalacağının garantisi olarak kullanmayın. `stack stop`, **tüm yığın** için kalıcı niyeti kaydeder; kardeş uygulamalar etkin kalırken tek bir uygulamayı dışlamanın yerini tutmaz. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) alt düzey çiti sağlar, ancak genel uygulama bazlı yaşam döngüsü henüz bu garantiyi dışa açmaz.

## Bilgi {#information}

| Komut | Etki |
| ------- | ------ |
| `omnitron list` (takma ad `ls`) | Uygulama başına bir satır, ardından her topoloji süreci için bir satır |
| `omnitron status` | Daemon geneli genel bakış (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenmiş ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç şablonu yazar. Mevcut bir yapılandırmanın üzerine yazmak için onay veya açıkça `--force` gerekir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için çerçeve bildirimlerini ve yapılandırmayı önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` çıkış durumuyla sonlanır. Etkileşimsiz değiştirme için `--force` gerekir. Omnitron 0.4.15'ten itibaren `--automation`, `--database` ve `--service` seçenekleri yeni bir [proje başlangıç şablonu](./projects.md#choose-a-project) için bağımsız yetenekler seçer. Mevcut çalışma alanları için [kayıt rehberini](./projects.md#bring-an-existing-project) takip edin.

**`omnitron list` çıktısındaki alt satırları okuma.** Girintili her satır, uygulamanın süreç topolojisindeki bir girdidir ve sütunlarından ikisi tek bir sayının ifade edemeyeceği bir bilgiyi aktarır.

`instances > 1` bildiren bir havuz girdisi birden fazla süreç çalıştırır ve satır bunların PID'lerinden birini yazdırır; bu nedenle canlı worker sayısını da yazdırır: `transform (worker) ×2`. Bu sayı topolojinin bildirdiğinden saptığında sarı renkte `×1/2` olarak gösterilir; `doctor` aynı sapmayı bir bulgu olarak raporlar.

O satırın yeniden başlatmalarını sayan bir mekanizma olmadığında `RST`, `0` değil `-` gösterir. Denetleyici her alt süreç için bir yeniden başlatma sayısı tutar ve bir havuz denetleyici alt süreci değildir; bu nedenle bir havuz satırı için doğru yanıt izlenmediğidir. `0` değeri "hiç yeniden başlatılmadı" ile "sayılmıyor" durumlarının aynı görünmesine yol açardı.

`UPTIME`, uygulamanın değil, satırda PID'si yazdırılan sürecin çalışma süresidir. Bir haftadır ayakta olan bir uygulamanın altında bir saat önce yeniden başlatılan bir alt süreç bir saat olarak görünür.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Komut, Console **System** ile aynı sınırlandırılmış toplayıcıları kullanır. Adı belirtilen bir düğüm, kimliği doğrulanmış ağ örgüsü üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, tamlığı ve tam anlık görüntüyü içerir. Toplayıcı bazlı hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; kullanılamayan, bayat veya kısmi bir okumayı ya da çok ileride olan bir ana bilgisayar saatini gösterir. JSON yine de başarılı olan her ölçümü içerir.

Bir yığın başlatma işlemi de sonucunu JSON olarak dışa açar. `outcome: "confirmed"` için çalışan bir yığın, bildirilen her uygulamanın çevrimiçi olması ve eksik altyapı veya düğüm bulunmaması gerekir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Yerleşik mod, bağımsız sahip ve arka uç koruyucu servislerini kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip arızası sınırları için [arka uç değiştirme](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri takip eder. Daemon'ın kendi günlüğünü okumak için `[app]` argümanını atlayın.

| Seçenek | Etki |
| ------ | ------ |
| `-f, --follow` | Yeni kayıtları akış olarak iletir |
| `-n, --lines <N>` | Son N kaydı gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için asgari önem düzeyi. Tam eşleşme için `unknown` veya uygulama tanımlı bir düzey kullanın. |
| `-g, --grep <pattern>` | Mesaj düzenli ifadesine göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışı olduğunda otomatik geri dönüş) |
| `--status` | Yerel yakalama, kalıcı kuyruk ve veritabanı işleme durumunu gösterir |
| `--node <name-or-id>` | Kayıtlı bir uzak düğümden çoğaltılmış kayıtları okur; asla yerel dosyalara geri dönmez |

Üretim tanılama işlemleri için tam uygulama tanıtıcısını kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik ön ekini çözümler ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file` seçenekleri birbirini dışlar. Yerel makine için `--node` seçeneğini atlayın. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Süreç bazlı canlı durumu, CPU'yu, RSS belleğini ve yeniden başlatma sayılarını gösteren etkileşimli terminal panosu. Çıkmak için `q` tuşuna basın; `--json` seçeneğini reddeder.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden oluşturulan bileşik daemon ve uygulama sağlık raporu. Tam daemon özeti için `[app]` argümanını atlayın; `--json` seçeneğini destekler ve genel durum bozulmuş veya sağlıksız olduğunda sıfır olmayan bir çıkış koduyla sonlanır.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Mevcut CPU, bellek, gecikme, RPC sayaçları ve metrik depolama onayının (`storage.status`) anlık görüntüsü. `--json` seçeneğini destekler.

| Seçenek | Etki |
| --- | --- |
| `--local-postgres-waits` | Yerel kontrol düzlemi PostgreSQL profilini kullanarak toplu beklemeleri, tablo sayaçlarını, tüm veritabanı `databaseBytes` değerini, ilişki boyutlarını (`metrics_samples`, `logs`, `sync_ingested`) ve `metrics_samples` dizin boyutlarını/taramalarını inceler |

### `omnitron telemetry reset` {#telemetry-reset}

Yöneticiler CLI veya Console üzerinden metrikleri ve operasyonel günlükleri ayrı ayrı sıfırlayabilir.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Yöneticiler `--dry-run` (varsayılan) ile seçilen geçmişin boyutunu önizleyebilir. `--scope` seçeneği `metrics`, `logs` veya `both` değerlerini kabul eder. `--review` ve `--receipt` küçük harfli bir v4 UUID gerektirir ve birbirleriyle ya da `--dry-run` ile birleştirilemez; yinelenen `--scope`, `--review` veya `--receipt` bayrakları ve fazla konumsal argümanlar reddedilir. Sıfırlama işlemi, denetleyicinin PostgreSQL veritabanındaki (`public.metrics_samples` ve/veya `public.logs`) tüm uygulamalar için bu geçmişi, senkronize edilmiş kopyalar dahil olmak üzere kalıcı olarak siler. Denetim kayıtları, senkronizasyon makbuzları, günlük dosyaları, yedeklemeler ve uzak veritabanları bozulmadan kalır. Sıfırlamadan sonra kuyruktaki veya yeni kayıtlar görünebilir.

İki dakika içinde aynı oturumda ve kapsamda `--review <uuid>` ile bir kez onaylayın. Başlatma öncesi doğrulama hataları `outcome: "not-started"` bildirir. Onay yanıtı kaybolursa CLI `1` çıkış durumuyla sonlanır ve `{ scope, outcome: "unknown", receiptCommand }` döndürür; sıfırlamayı tekrarlamak yerine aynı kapsamla `--receipt <uuid>` komutunu inceleyin.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, beyan edilen hazır olma durumunu ve HTTP/TCP erişilebilirliğini kontrol eder. Canlı bir süreç veya HTTP 200 yanıtı, başarısız olmuş bir uygulama kontrolünü geçersiz kılamaz. Uygulama adı verilmediğinde her yerel uygulamayı ve beyan edilen yığın altyapısını kapsar.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` kullanın. Herhangi bir kontrol bozulmuş veya sağlıksız olduğunda hem insan okunabilir hem de JSON modları 1 çıkış durumuyla sonlanır; JSON çıktısı tekil kontrolleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Henüz kayıt defterinde izlenmeyen Omnitron tarafından yönetilen süreçleri ve konteynerleri ortaya çıkarmak için `OmnitronDiscovery.scanAll` aracılığıyla yerel Docker konteynerlerini ve kayıtlı SSH ana bilgisayarlarını tarar. Mevcut bir filoyu devralırken kullanışlıdır.

## Ölçeklendirme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında beyan edilmiş bir süreç havuzunu yeniden boyutlandırır. Süreç adı zorunludur; klasik uygulamalar ve tekil süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tam sayı olmalıdır. Sabit bir havuz, 1'den yapılandırılmış `maxInstances` değerine kadar (bir maksimum yapılandırılmamışsa beyan edilen boyut) değer kabul eder. Otomatik bir havuz, beyan edilen başlangıç boyutunu minimum olarak korur ve yapılandırılmış maksimumunu ya da belirtilmemişse başlangıç boyutunun dört katını kullanır.

Bu işlem, yeniden başlatılana kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını yeniden yazmaz; yeniden başlatma beyan edilen boyutu geri yükler ve otomatik ölçeklendirme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını bildirir. Ajanlar için `omnitron --json scale <app> <count> --process <name>` komutu isteği, gözlemi ve `lifetime: "until-restart"` alanını döndürür. İletilen bir istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa yeniden denemeden önce bu havuzu inceleyin.

Sahibin `processPoolResize@1` yeteneğini duyurması gerekir. Daha eski bir sahip, uygulamayı değiştirmeden isteği reddeder. Yalnızca arka ucu güncellemek bu yeteneği çalışan bir sahibe eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulumu tek seferde tarayarak sorunları, bunları tanımlayan kanıtlarla
ve çözen komutla birlikte raporlar.

Veritabanını daemon üzerinden değil doğrudan okur; çünkü şeması kaybolmuş
bir daemon bile RPC çağrılarına sorunsuz şekilde yanıt vermeye devam eder.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar;
dolayısıyla bu tablo çıktının kullandığı listeyle aynıdır:

| Alan | Neleri inceler |
| ---- | -------------- |
| `daemon` | Yanıt verip vermediği, ne kadar hızlı olduğu, yakın zamanda yeniden başlatılıp başlatılmadığı ve metrikleri toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ve alt süreçleri ile bildirdikleri portların gerçekten yanıt verdikleri portlarla uyumu |
| `disk` | Örnek dosya sistemindeki boş alan ve Linux RAID veya NVMe sağlığı. [Bir depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerleri, yerel yoklama güncellikleri (`infra.health-probe`), depolama/MinIO kapasite marjları ve iş ilkesi kapsamı (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), yayımlanan portları ve yığından ayrılmış konteynerler |
| `db` | Erişilebilirlik, daemon'ın ihtiyaç duyduğu tablolar, bekleyen migrasyonlar ve `public.logs` ile `public.metrics_samples` tablolarındaki boyut/şişme (en eski satır yaşı ve `omnitron telemetry reset --scope <metrics\|logs> --dry-run` önizleme rehberliği dahil) |
| `build` | Derleme çıktısından daha yeni kaynak dosyalar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski bir daemon |
| `webapp` | Konsolun sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşmadığı |
| `logs` | Günün hatalarına tek bir mesajın hakim olması; tek bir mesaj öne çıkmazken tekrarların baskın olması; satırların iki kez saklanması; bir işlemin sınırsız biçimde yeniden denenmesi |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek ölçümünün gelip gelmediği |
| `project` | Kayıtlı her projenin daemon yerine dosyadan okunan yapılandırması |
| `auth` | Kimlik bilgisi olmadan hangi RPC yöntemlerinin yanıt verdiği ve daemon'a bu ana makine dışından erişilip erişilemediği |
| `doctor` | Kendi hesabına başarısız olan bir denetim; böylece hiçbir boşluk sessiz kalmaz |

| Seçenek | Etki |
| ------- | ---- |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |
| `--volumes-only` | Bağlı birimleri isteğe bağlı olarak inceler (soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplanır, `capacityVaries` durumunu algılar) |
| `--compare-volumes <file>` | Mevcut bağlı birim gözlemlerini kaydedilmiş bir `--volumes-only` JSON anlık görüntüsüyle karşılaştırır |
| `--storage-job <file>` | Yerel bir `StorageJobPolicy` JSON dosyasını (`<= 128 KiB`, çağıranın sahipliğinde, bağlantı/grup/genel yazma izni olmadan; `--compare-volumes` ile karşılıklı dışlayıcıdır) alan ayırmadan veya yazma doğrulaması yapmadan `OmnitronInfra.observeStorage()` ile karşılaştırarak denetler (`data.jobCoverage`, `writeVerified: false`, eksik kapsamda `infra.storage-job` bulgusu) |

Herhangi bir bulgunun önem derecesi `error` olduğunda çıkış kodu `1` olur;
bu sayede bir CI kapısı olarak kullanılabilir.

**"Sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir denetim,
çalıştırılıp hiçbir şey bulmayan bir denetimden ayrı olarak raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı kendisiyle birlikte beş denetimi, yanıt
vermeyen bir daemon ise yedi denetimi devre dışı bırakır. Bu bölüm
olmasaydı, sessiz bir boşluk ile temiz bir sonuç aynı şekilde
yazdırılırdı ve bu durum operatörü birbirine tamamen zıt yönlere
yönlendirirdi.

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

`ok` "hiçbir şey bulunamadı"; `complete` ise "her şeye bakıldı" anlamına
gelir. Yalnızca `ok` alanını okuyan bir kapı, sağlıklı bir kurulumu
incelenmemiş bir kurulumdan ayırt edemez.

Bulgular kararlı bir `id` taşır — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` vb. Bir `skipped` girdisi, denetiminin
raporlayacağı kimliği veya bir denetimin birden fazla kimlik raporladığı
durumlarda `prefix.*` kalıbını belirtir.

`project.config-unloadable`, ihtiyacınız olmadan önce bilmeye değer bir
bulgudur: daemon yükleyemediği bir yapılandırmayla hiç uygulama olmadan
başlamak yerine başlamayı reddeder; dolayısıyla bu bulgu, o projenin
dizininde başarısız olan bir `omnitron up` komutunun size söyleyeceği
şeyle aynıdır. Denetim, daemon'a sormak yerine dosyaları okur; çünkü
saatler önce yüklediği bir yapılandırmayı tutan bir daemon, dosyanın o
zamandan beri düzenlenip düzenlenmediğini size söyleyemez.

### `omnitron storage roots` {#omnitron-storage-roots}

İsteğe bağlı denetleyici depolama toplu ayırmaları için örneğe yerel
dosya sistemi kimliklerini (`device` + `inode`) önizleyin veya kaydedin
(`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve
`OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden beslenebilir):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Doğrudan yerel ana makineyi hedeflemek için `--native` ekleyin. Sanal
kökleri yapılandırılmış yönetilen bir ana daemon üzerinde bu kökler
[denetleyici metrikleri ayırma korumasını](./observability.md#virtual-host-reserve-protection)
da etkinleştirir. Bkz. [Depolama kökleri ve toplu ayırmalar](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derinlemesine tanılama — sunulan servisler, bellek
dağılımı, bekleyen istekler.

| Seçenek | Etki |
| ------- | ---- |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafiğini çizer |
| `--format <mermaid\|dot\|json>` | Grafik biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafiği tek bir belirteç ve onun kapanışı ile sınırlar |
| `--direction <ancestors\|descendants\|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulama üzerinde bir RPC yöntemi çağırın:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON gibi göründüklerinde JSON olarak, aksi halde dize
olarak ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulama için çözümlenmiş ortam değişkenlerini (proje, yığın ve
uygulama bazlı geçersiz kılmalar birleştirildikten sonra) gizli değerler
varsayılan olarak sansürlenmiş şekilde gösterir. `--json` seçeneğini
destekler.

| Seçenek | Etki |
| ------- | ---- |
| `--reveal` | Gizli değerleri açık metin olarak gösterir (yalnızca `admin`; `OmnitronDaemon.revealEnv` yöntemini çağırır ve denetim izine bir kayıt ekler) |

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç denetimlerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ----- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Bir uzak düğüm kaydeder (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı siler |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias\|uuid> [--health]` | Takma ad veya tam kayıtlı düğüm UUID'sine göre çalışan rolleri, sahip gözlemlerini ve uygulama süreçlerini inceler (sınırlı hata kodlarıyla mevcut daemon/uygulama sağlığını dahil etmek için `--health` geçin) |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde toplu görünüm ve işlemler sağlar.

| Komut | Etki |
| ----- | ---- |
| `omnitron fleet status` | Filo genelinde durum |
| `omnitron fleet health` | Filo genelinde sağlık |
| `omnitron fleet metrics` | Filo genelinde birleştirilmiş metrikler |
| `omnitron fleet list` | Filo üyelerini nabız güncelliği ve etkin yerleştirme bekletme revizyonlarıyla birlikte listeler |
| `omnitron fleet drain <member-id> [--apply]` | Tam uç noktalı bir yerleştirme bekletmesini önizler (varsayılan) veya uygular; çalışan süreçler ayakta kalır |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Üyenin güncel bir nabzı (`<= 30s`) ve eşleşen revizyonu olduğunda bir yerleştirme bekletmesini önizler veya temizler |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Çevrimdışı bir üye üzerindeki yerleştirme bekletmesini önizler veya temizler ve üyeyi çevrimdışı olarak işaretler (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Daha önce yayımlanmış yerel bir statik varlık havuzunu sabitlenmiş istek ve alındı baytlarıyla karşılaştırarak doğrular |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | İş yüklerini durdurmadan doğrudan bir Linux sistem geçişini ve kaydedilmiş geri alma önyükleme önizlemesini gözlemler |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Bir Linux sistem geçişini yürütür veya inceler (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external`, denenmemiş bir schema-5 planında bağımsız olarak tamamlanmış doğrudan kurulumu uzlaştırmak için ana makinenin kabul edilmiş `runtime update status --journal` alındı özetinden alınan `--review <sha256>` parametresini gerektirir |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Değiştirme başlatmadan bağımsız ve doğrulanmış bir operatör aracılığıyla doğrulanmamış bir doğrudan Linux hazırlığını mühürler |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Bağımsız kurulu bir denetleyici kullanarak çözümlenmemiş bir pasif alıcı kurulumunu tamamlar veya inceler |
| `omnitron fleet rollout user-enrollment <file>` | Bir `userDeploymentPolicy` oluşturmadan önce kayıtlı bir Linux kullanıcı yöneticisini salt okunur olarak inceler |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Etkinleştirme yapmadan gözden geçirilmiş bir Linux kullanıcı yöneticisi operatör arşivini yerleştirir veya inceler |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Kayıtlı bir Linux kullanıcı yöneticisini gözlemler ve ayrı onay için bir plan döndürür |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Gözden geçirilmiş bir kullanıcı yöneticisi planını uygulamadan kayıtlı alıcısına teslim eder |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Tam olarak onaylanmış kullanıcı yöneticisi komutunu bir kez yürütür (`execute`) veya gözlemler (`observe`) |

Kayıtlı bir Linux sistemi için [teslimat ve geçiş](./cluster.md#linux-system-delivery) bölümünü izleyin.
Uygulama varlıkları için bkz. [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway).

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ----- | ---- |
| `omnitron cluster status` | Onaylanmış yetki, neden, kiralama güncelliği, dönem ve alıcı-çitlemeli işlemler. `--json` seçeneğini destekler |
| `omnitron cluster step-down` | Yönetici olarak mevcut kiralamayı bırakır |

Küme işlemleri daemon yapılandırmasında `cluster.enabled: true`
ayarını gerektirir.

## Gizli Bilgiler (durağan halde şifreli) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ------- | ------ |
| `omnitron secret set <key>` | Gizli terminal girdisi veya stdin kullanarak bir gizli bilgi saklar |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girdisi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli bilgiyi okur |
| `omnitron secret list` | Tüm anahtarları listeler (değerler gizlidir) |
| `omnitron secret delete <key>` | Bir gizli bilgiyi siler |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [Sınırlı JSON-RPC sağlık kontrolleri](./infrastructure.md#bounded-jsonrpc-probes) için tek bir kasa JSON gizli bilgisinden (`{ "user", "password" }`) `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` dosyasını (`0700` içinde `0600`) atomik olarak oluşturur veya döndürür |

`secret sync-probe-netrc` seçili etkin yerel denetleyiciye bağlanır,
bir kez kasa okuması yapar, `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) değerini ve
yazdırılabilir ASCII kimlik bilgisi belirteçlerini (`user` içinde `"`, `#`, `\` ve `:` karakterlerini reddederek) doğrular,
eşzamanlı yazıcıları `0700` izinli bir `.{name}.pending` hazırlık dizini üzerinden sıralar,
dosyayı ve üst dizini `fsync` ile diske yazar ve `health.netrc` dosyasını
atomik olarak yeniden adlandırarak yerine yerleştirir. Sembolik bağlantıları, sabit bağlantıları, yönetilmeyen dosyaları, hatalı kipleri/UID'leri veya
> 4096 bayt boyutunu reddeder; kesintiye uğrayan bir yazıcı, operatör çıkışı doğrulayıp hazırlık dizinini temizleyene kadar
yeni eşitlemeleri engelleyen `.{name}.pending` dizinini geride bırakır. Dosyayı doğrudan bağlamak yerine
üst dizini konteynere salt okunur olarak bağlayın.

Daemon, SQLite durum deposunda şifrelenmiş bir zarf saklar; eski
`~/.omnitron/secrets.enc` dosyası yalnızca eski bir geçiş kaynağıdır. Çalışan bir daemon
kasaya yapılan yazma işlemlerinin sahibidir. Reddedilen bir RPC yazma işlemi hiçbir zaman dosyalarını doğrudan değiştirmeye geri düşmez.

Değeri terminalde ekrana yansıtmadan girmek için komutta belirtmeyin veya stdin üzerinden güvenli bir
kaynaktan besleyin. Girdi 64 KiB ile sınırlıdır; sondaki tek bir LF veya CRLF karakteri kaldırılır.
Boş girdi ve çakışan konumsal/`--stdin` kaynakları reddedilir. Konumsal
değerler uyumluluğu korur, ancak kabuk geçmişi ve süreç
argümanları bu değerleri açığa çıkarabileceği için bir uyarı üretir. `secret get` değeri kasıtlı olarak yazdırır; yalnızca
bu çıktının hedeflendiği durumlarda kullanın.

Referansları proje yapılandırmasında tutun; örneğin
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referanslar değeri hangi
uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak dosyalara,
önyüz paketlerine veya komut argümanlarına koymayın. Durağan halde şifreleme; kasa parolasını,
durum yedeklerini ve ana makine hesabını koruma gerekliliğini ortadan kaldırmaz.

Uzak dağıtım, kimlik bilgilerini komut argümanlarına gömmek yerine çözümlenmiş yapılandırmayı ve geçiş ortamını
Xec'in SSH stdin kanalı üzerinden gönderir.
Mevcut dağıtım kiralaması bu işlemleri sınırlamaya devam eder. Düğüm yapılandırması,
uygulamaların denetleyiciden bağımsız olarak yeniden başlatılabilmesi için özel dosyalarda (0600) somutlaştırılır;
o ana makinenin bir yöneticisi bu dosyayı okuyabilir. Geçiş çıktısı
ortak tanılama sansürleyicisini kullanır, ancak uygulamalar yine de
gizli değerlerin kendisini yazdırmaktan kaçınmalıdır. Başarısız olan veya kesintiye uğrayan geçişler otomatik olarak
yeniden denenmez: tekrar çalıştırıp çalıştırmamaya karar vermeden önce kayıt defterlerini inceleyin.

## Dağıtım {#deployment}

### Proje dağıtımı — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]` komutu, kayıtlı bir tek adımlı dağıtım
işlem hattını (`OMNITRON_DEPLOYMENT_TARGET` ile karşılaştırılarak kontrol edilir — bkz.
[Dağıtım makbuzunu doğrulama](./releases.md#deployment-target)) ya da yerel,
gözden geçirilmiş değişmez sürüm değiştirmesini yürütür:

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

Derlenmiş bir sürümü doğrudan
`omnitron stack start <project> <stack> --release <id>` ile de dağıtabilir veya geri alabilirsiniz. Önceki bir
sürüme dönüş, önceki kimlikle aynı gözden geçirilmiş iş akışını kullanır. Yerel bir yığın için
bkz. [Yerel yığını sabitleme](./releases.md#pin-a-local-stack).

`omnitron deploy app` ve `omnitron rollback` korunan ret komutlarıdır: önceki uygulama bazlı yolları
ne istenen bir sürümü kurabildiği ne de daha eski bir yapıyı geri yükleyebildiği için
uygulamaları değiştirmeden sıfır olmayan çıkış koduyla sonlanırlar.
İlgili RPC mutasyonları da veritabanı veya süreç değişikliklerinden önce işlemi reddeder.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapısını dağıtmadan veya başlatmadan derler. Kaynak commit'leri,
bildirimler ve kapılarla birlikte bir sürüm derlemek için `omnitron release build` kullanın.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Bu makinedeki her Tor konteyneri için Tor gizli servis onion adreslerini gösterir
veya kapsamı tek bir `[project]` ve `[stack]` ile daraltır. Genel `--json` bayrağını destekler.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Altyapı {#infrastructure}

Her uygulamanın `omnitronConfig.infrastructure` ayarına göre sağlanan altyapı konteynerlerini
(Postgres / Redis / MinIO / özel) yönetin.

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapı servislerini sağlar ve başlatır |
| `omnitron infra down` | Geçerli bağımsız yapılandırmaya ait konteynerleri kaldırır ve birimlerini korur. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana makineyi inceler veya kayıtlı bir yığını çözümleyerek yerel konteynerlerini ya da düğüm bazlı uzak gözlemlerini gösterir. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya tek seferlik SQL çalıştırır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçili veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` ile kayıtlı yığın sahibi (`OmnitronProject`) üzerinden geçişleri gözden geçirir (`--dry-run`), yürütür (`--keep-infrastructure` ile uygulamaları durdurduktan sonra `--review` + `--request-id`) veya inceler (`--status`); program bazlı kayıt defterleriyle hazırlanmış yerel sürüm geçişleri için `--release <id> --ledger <file>` ekleyin. Bağımsız bir ekosistemde `--stack` olmadan, çalışma alanı `pnpm run migrate` betiklerini bağımlılık sırasına göre çalıştırır. Bkz. [Veritabanı geçişleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Mevcut birimlerini kullanarak sahip olunan konteynerleri yeniden oluşturur. |

Doğrudan altyapı mutasyonları bağımsız bir kurulum gerektirir. Adlandırılmış yığınlar bildiren projeler için konteynerleri sağlamak veya kaldırmak amacıyla proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü üzerinden kabul gerektirir. Doğrudan konteyner işlemleri sahipliği doğrular ve kaldırma işleminden önce gözlemlenen Docker kimliğini kullanır.

## İşlem Hatları (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafiğini çevrimdışı doğrular |
| `omnitron pipeline list` | Tüm işlem hatlarını listeler |
| `omnitron pipeline show <id>` | Tek bir tanımı ve geçerli revizyonunu inceler |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturur veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştirir |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Yürütmeden kararlı bir gözden geçirilmiş istek kalıcı olarak kaydeder |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Hazırlanmış bir isteği tek seferlik sahiplenir ve başlatır |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tamamlanmış işleri yeniden oynatmadan gözden geçirilmiş bir kontrol noktasından devam eder |
| `omnitron pipeline reconcile <runId>` | Yeni iş göndermeden uzak başlatma makbuzlarını inceler |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Geçerli revizyonu okur ve yürütme için gönderir |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Adımları, denemeleri, durumu, saklanan çıktıyı ve isteğe bağlı kabuk makbuzu doğrulamasını inceler |
| `omnitron pipeline cancel <runId>` | İptal talebinde bulunur ve sahip olunan yürütmeyi bekler |

Tüm işlem hattı RPC yöntemleri `admin` yetkisi gerektirir. Parametreler kaynak ikamesi değil, veridir. Başarısız olan, iptal edilen ve kesintiye uğrayan çalıştırmalar sıfır olmayan bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışı için bkz. [Xec otomasyonu](./automation.md).

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Tek bir veritabanını veya argüman verilmediğinde yerel olarak sağlanmış tüm stack veritabanlarını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Tek bir bucket'ın mevcut nesne içeriklerini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Bir stack'in onion kimliğini yakalar |
| `omnitron backup full` | Bu ana bilgisayardaki stack veritabanlarını, bildirilen MinIO bucket'larını, Tor anahtarlarını ve daemon durumunu tarar |
| `omnitron backup list` | Yedeklemeleri ID, stack, hedef ve bucket bilgileriyle listeler |
| `omnitron backup restore <id>` | Kayıtlı kaynağa geri yükleme yapar |
| `omnitron backup schedule <target> <cron>` | Tek bir veritabanını, `all` veritabanlarını veya bir `full` geçişini zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, en son sonuçlarını ve sonraki çalıştırmayı gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Tek bir yerel veritabanını yinelenen bir `all` veya `full` geçişinden hariç tutmak için,
zamanlamasına sahip olan daemon üzerinde bir [zamanlanmış veritabanı hariç tutması](./configuration.md#scheduled-database-exclusions)
yapılandırın. `omnitron backup schedules`, yalnızca manuel yedekleme için kullanılabilir
veritabanlarını tanımlar. JSON çıktısı, yüklenen `scheduledDatabaseExclusions` alanını ve her geçişin
`excludedDatabases` listesini içerir. Manuel bir `omnitron backup create catalog/dev/cache` komutu ise seçili
veritabanını yakalamaya devam eder.

Kaynak yedeklemeleri için açık proje ve stack adını kullanın. Uygulama yazıcıları
durdurulmuşken korunan altyapı adreslenebilir kalır. Daemon, kapsayıcı sahipliğini doğrular
ve değişmez ID'sini kullanır. Arşiv indeksi projeyi, stack'i ve bucket'ı kaydeder; bir geri
yükleme işlemi, başka bir stack seçmek yerine kullanılamayan bir kaynağı reddeder. Kaynak
meta verisi olmayan eski arşivler, tam olarak bir uygun yerel hedef gerektirir. Eski nesne
arşivleri `storage` bucket'ına işaret eder.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme işlemleri bir yönetici gerektirir. CLI ve Console istemcileri
`OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`,
`{ project, stack, kind: 'storage-objects', bucket }` veya
`{ project, stack, kind: 'tor-keys' }` girdisini kabul eder.

Bir `full` geçişi, bildirilmemiş bucket envanterleri ve hatalar dahil olmak üzere her hedefi
bağımsız olarak raporlar. Alıcı daemon üzerinde sağlanmış kaynakları kapsar; uzak daemon'larla
otomatik olarak iletişime geçmez. MinIO bucket envanteri, stack'in bildirilen `buckets`
tanımından gelir. Açık yapıt (artifact) yakalama işlemi, aynı sağlanmış servis üzerindeki
başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme ardışık düzeni (pipeline)
üzerinden akıtılır. Her işlem kendine ait özel bir kimlik bilgisi dizinine sahiptir; kimlik
bilgileri ana bilgisayar komut argümanlarında görünmez. Bir anlık görüntü yalnızca aktarım ve
arşiv doğrulamasından sonra yayımlanır. Kopyalama sırasında envanter değişiklikleri,
desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde çakışan adlar açık bir
hataya yol açar.

Bu nesne arşivleri S3 sürüm geçmişini, politikaları, nesne meta verilerini veya etiketleri değil,
yalnızca mevcut baytları korur. Tam geçiş, servisler arasında atomik bir anlık
görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları duraklatın. Geri yükleme,
arşivlenmiş anahtarların üzerine yazar, diğer anahtarları olduğu gibi bırakır ve mevcut bir
bucket gerektirir. Geri yükleme kesintiye uğrarsa, yazıcıları yeniden başlatmadan önce hedefi
uzlaştırın.

Veritabanı dökümleri özel bir hazırlık (staging) dosyası ve yerel işlem, sıkıştırma,
dosya yazımları ve yayımlama için tek bir zaman sınırı (deadline) kullanır. Varsayılan
veritabanı aktarım bütçesi döküm veya geri yükleme başına 30 dakikadır. Bunu,
[veritabanı yedekleme politikası](./configuration.md#database-backup-policy) bölümünde açıklandığı
gibi her daemon üzerinde yapılandırın. Hedef dosya münhasır olarak oluşturulur; mevcut bir
dosyanın üzerine asla yazılmaz. Başarılı bir yayımlama onaylanmadan önce dosya içerikleri ve
içeren dizin senkronize edilir. Yayımlama veya indeksleme doğrulanamazsa, eksiksiz bir hedef
korunur ve hata mesajı dosyayı ve belirsizliği belirtir. İşlemi tekrarlamadan önce o yolu ve
yedekleme indeksini inceleyin.

Geçmiş `.meta.json` kayıtları, yalnızca SQLite indeksi aynı kimliği ve meta veriyi kalıcı
olarak doğruladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt veya başarısız
dosya silme işlemi, sonraki bir yeniden deneme için kaynağı korur. Bu, indeksi korur; bir
arşivin uygulamasının verilerini geri yükleyebileceğini doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfır olmayan bir CLI çıkış
durumu döndürür. Geri yükleme ve zamanlama değişiklikleri pozitif bir onay gerektirir.
Okuma komutları, eksik tanılama verilerini boş bir indeksten ayırt eder ve hiç yedek veya
zamanlama olmadığında bile kapsanmayan stack'leri göstermeye devam eder. Önceden başarısız
olmuş bir zamanlanmış geçiş, aksi halde başarılı olan bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında etkin veritabanı
aktarım bütçesini ve `databaseFreshness` bilgisini (`source: 'postgres-index'`, envanteri
çıkarılmış yerel PostgreSQL veritabanlarını `withinSchedule`, `overdue`, `missing`,
`unscheduled`, `excluded`, `unconfirmed`, ayrıca `omnitron backup list` içinde de yer alan
`unreachableStacks` ve `inventoryIncomplete` bölümlerine ayırır) raporlar; `--json` aynı
tanılama verisini döndürür. Süresi dolmuş bir bütçe başarısız bir işlemdir, asla başarılı
bir kısmi yedekleme değildir. PostgreSQL geri yüklemeleri kişisel `psql` başlangıç dosyalarını
yoksayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de bir zaman aşımı hedefe halihazırda
uygulanmış ifadeleri geri alır: geri yükleme tek bir işlem (transaction) değildir. Yeniden
geri yükleme yapmaya veya başka bir yolla kurtarmaya karar vermeden önce yazıcıları durdurulmuş
halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin çıkış yapması, kapsayıcı içi komutunun durduğunu kanıtlamaz.
Ardışık düzen, sonlandırma iddiasında bulunmak yerine çözümlenmemiş temizliği raporlar.
Veritabanı bütçesi bu daemon üzerindeki her PostgreSQL dökümü veya geri yüklemesi için
geçerlidir; S3 aktarımları ve Tor arşivlerinin ayrı sınırları vardır. Veritabanı başına
geçersiz kılmalar ve doğrulanmış kapsayıcı içi exec sonlandırması uygulanmamıştır.

### Tek bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.** Bu komutlar mevcut `OmnitronBackups`
işlem sözleşmesini dışa açar. Denetleyiciyle (controller) aynı makbuzları kullanırlar;
ayrı bir CLI iş kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations`, tamamlanmamış yedekleme ve geri yükleme denemelerini listeler.
Tam bir UUID ile verildiğinde, sonlandırılmış geçmişi dahil olmak üzere o denemeyi okur.
İnceleme salt okunurdur. İptal ve uzlaştırma, bir yönetici ve incelenen tam revizyonu
gerektirir. Eski bir revizyon, daha yenisini getirip eylemi tekrarlamadan başarısız olur.

`reconcile`, aynı yürütmeyi gözlemler; asla bir döküm veya geri yükleme işlemini tekrarlamaz.
`cancel`, sahibinden o denemeyi durdurmasını ister ve sınırlı bir onay bekler. Başarılı bir
uzlaştırma **başarısız** bir yedekleme döndürebilir: bu, bir arşivin oluşturulduğu
anlamına değil, durdurulan yürütmenin doğrulandığı anlamına gelir. Tamamlanmamış veya
bilinmeyen bir sonuç, JSON hatasında tam makbuzla birlikte sıfır olmayan bir çıkış kodu ve
`BACKUP_OUTCOME_UNCONFIRMED` döndürür. İncelenmemiş bir deneme kaynak talebini korur.
Her iki komut da eksik bir arşivi yükseltmez veya oluşturulması onaylanmamış bir kapsayıcı ID'si
uydurmaz.

`982499fb` ile derlenmiş bir arka uçta, süresi dolmuş bir veritabanı aktarımı
`BACKUP_DEADLINE_EXCEEDED` kodunu taşır. Harekete geçmeden önce `state` alanını okuyun.
`failed` durumundaki bir makbuz, yürütmenin sona erdiğini doğrular. `unknown` durumundaki
bir makbuz, zaman sınırının dolduğu ve yürütmenin hâlâ uzlaştırmaya ihtiyaç duyduğu anlamına
gelir. İşlem UUID'si, makbuzu aktarım aşaması ve arşiv bayt sayısıyla birlikte daemon
tanılamasına bağlar. Önceki derlemelerde, bir makbuz yalnızca `BACKUP_FAILED` bildirdiğinde
eşleşen zamanlanmış geçişe veya daemon hatasına bakın.

### Bilinmeyen bir yedeklemeyi inceleme {#backup-unknown-review}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.** Yürütücü uzlaştırması bir veritabanı
yedeklemesinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı olduğunu,
başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeklemeye izin vermek için
`omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut; kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve incelenen revizyonu orijinal
makbuza kaydeder. Durumu `unknown` olarak kalır; tamamlanma kanıtı veya sertifikalı bir
arşiv yoktur. Mevcut arşivler ve çözümlenmemiş hazırlık dosyaları bozulmadan kalır. Eski
işlem ID'si yeniden çalıştırılamaz. **Yeni** bir yedekleme ID'si veritabanı üzerinde hak
talep edebilirken, yerel uzlaştırma eski yürütmenin durduğunu veya mevcut olmadığını
doğrulayana kadar bu kaynak üzerindeki geri yükleme ve diğer etkiler engellenmiş olarak kalır.
Denetleyici, denemeye hâlâ sahipken veya bir çalışma zamanı devri hazırlarken
incelemeyi reddeder. `backup operations`, incelenmiş bilinmeyen denemeleri
göstermeye devam eder.

Sıfır çıkış durumu, yalnızca incelemenin işlendiğini doğrular. Kesintiye uğramış
bir yanıttan sonra, kararı daha yeni bir revizyonla tekrarlamak yerine orijinal makbuzu
inceleyin. İptal ve uzlaştırma kendi sonuç kontrollerini korur.

Bu RPC'den önceki bir denetleyici için `--offline`, aynı işlem günlüğünü kullanır. Tüm
yönetilen servislerin normal yaşam döngüsü üzerinden durdurulmasını, kayıtlı sahibin temiz
kapanışını ve yerel işlem kanıtını ve yedekleme incelemesini destekleyen seçili bir çalışma
zamanını gerektirir. Komut servisleri kendisi **durdurmaz**. Bu yoldan önce bakım penceresini
ve geri almayı (rollback) hazırlayın; normal çevrimiçi komut, yetkin bir denetleyicide
kapatma gerektirmez.

Bir inceleme kaydedildikten sonra; çalışma zamanı seçimi, arka uç değişimi ve kurtarma,
geçmişini ve geri yükleme kısıtlamasını koruyamayan bir denetleyiciyi reddeder. Uygulama
sürümleri veya yürütme sahibi önceki sürümlerine dönse bile geri alma uyumlu bir arka ucu
korumalıdır. Bu, eksik yürütme makbuzunun bir onarımı değil, bir kabul kararıdır.

Zamanlamalar daemon yeniden başlatmalarında kalıcıdır; daemon kapalıyken çalışmazlar. Etkin
yakalama, geri yükleme ve zamanlanmış saklama, arka uç devrini engeller. Hazırlık
aşaması zamanlama kabulünü duraklatır ve iptal edilen bir devir kalıcı zamanlamaları yeniden
etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de çitler.
Arşiv silme işlemi eşzamansızdır, bu nedenle büyük dosya silme işlemi RPC veya kalp atışlarını
durdurmaz. Tek bir arşivin geri yüklenmesi ve silinmesi sıraya konur;
bağımsız arşivler bağımsız kalır. Bir silme işlemi, yalnızca dosyaları ve indeks girdisi
kaldırıldıktan sonra onaylanır. Hata durumunda, yeniden denemeden önce bildirilen ID'yi
inceleyin: indeks tamamlanmamış temizliği korurken dosyalar zaten silinmiş olabilir. Listeleme
bu silme işlemini asla örtük olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir deployment'ı ölçeklendirir |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel / sanal makineleri
kaydedin. `remote daemons` kavramından farklı olarak düğümler, üzerinde bir
daemon çalışıyor olabilen veya olmayabilen SSH hedefleridir.

| Komut | Etkisi |
| ------- | ------ |
| `omnitron node list` (`ls` takma adı) | Kayıtlı düğümler ve en son gözlemlenen bağlantı durumu. `--json`, `data.nodes` içinde tam kimlikleri döndürür. |
| `omnitron node add ...` | Bir düğüm kaydeder (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü günceller |
| `omnitron node remove <id>` (`rm` takma adı) | Bir düğümü kaldırır |
| `omnitron node check [id]` | Bağlantı denetimi (belirtilmezse tüm düğümler için) |
| `omnitron node ssh-keys` | `~/.ssh/` içindeki kullanılabilir SSH anahtarlarını listeler |
| `omnitron node reconcile <node>` | Doğrulanmamış geçmiş metrikleri inceler; yalnızca yönetici içindir |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir worker üzerinden [işaretli bir test olayını](./observability.md#alert-drill) kuyruğa alır ve doğrular. Yönetici yetkisi gerektirir. |

Filo otomasyonu için `omnitron --json node list` komutunu kullanın. Her düğüm tam kimliğini, uç noktalarını, çalışma zamanını, etiketlerini ve en son durumunu içerir. Null bir durum değeri, denetleyicinin henüz bir gözlemi olmadığı anlamına gelir. Aynı komut daha eski denetleyicilere karşı da çalışır.

Ham düğüm denetimi sonuçlarını yorumlayan tarayıcı ve CLI araçları, `@omnitron-dev/omnitron/node-check` modülünden
`omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` değerlerini ve `OmnitronCheck` /
`OmnitronFinding` tiplerini içe aktarabilir. Her gözlemi
`'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` sınıflarından birine ayırır;
böylece SSH zaman aşımları veya bozuk çıktılar asla `not-installed` ya da
`not-running` olarak yanlış yorumlanmaz.

SSH anahtarı kimlik doğrulaması için düğüm kayıt defteri bir dosya referansı veya şifrelenmiş bir özel anahtar saklar. Bir düğümü okumak veya düzenlemek, satır içi (inline) bir anahtar için **Keep stored key** seçeneğini gösterir. Bir düğümün sunucu adresini, portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlangıç sırasında kasaya (vault) taşınır. Kasa kullanılamıyorsa, kurtarma için özgün kimlik bilgisi korunur ve denetleyici bekleyen geçişi raporlar.

`node reconcile`, `--restore` verilmediği sürece salt okunurdur. Tutulan kaynak örneklerini
özgün zaman damgası, değer ve normalleştirilmiş etiketleri kullanarak PostgreSQL ile
karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler Titan'ın
kalıcı depolama işlemi aracılığıyla geri yüklenir. Kaynak, kanıtı yalnızca bu commit sonrasında kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder; bir sayfa en fazla 256 girdi
ve 2 MiB içerir. JSON çıktısı sayımları, çözümlenmemiş kaynak satırlarını ve bir `continuation`
nesnesini içerir. Bunun `after`, `through` ve `epoch` değerlerini `--after`, `--through` ve
`--epoch` kullanarak devam ettirin. Başarısız bir onaydan sonra aynı imleci yeniden deneyin. Tamamlanmış bir
onarımı tekrarlamak yeni örnekler oluşturmaz.

Kaynak, mutabakat protokolünü desteklemelidir. Doğrulanmamış girdisi olmayan daha eski
bir düğüm no-op olarak yanıt verir. Eksikleri olan daha eski bir düğüm için uyumlu bir
güncelleme veya gözden geçirilmiş bir bakım worker'ı hazırlayın; komut sessizce
SSH kodu çalıştırmaz. Bkz. [geçmiş metrik mutabakatı](./cluster.md#reconcile-historical-metric-receipts).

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
parolayı veya anahtar parolasını gönderir ve **Ctrl+C** düğümü değiştirmeden iptal eder.
Bir pipe EOF'ye kadar okunur; sondaki bir LF/CRLF kaldırılırken boşluklar korunur.
Girdi 64 KiB ile sınırlıdır. Gizli bilgiler asla komut satırı argümanı değildir.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` komutunda, `--ssh-auth` açıkça değiştirmediği sürece gizli bilgi
düğümün kayıtlı kimlik doğrulama yöntemine aittir. Böylece anahtar tabanlı kimlik doğrulaması kullanan
mevcut bir düğüm, `--ssh-auth key` tekrar edilmeden bir anahtar parolası alır.

## Webapp (Console arayüzü) {#webapp-console-ui}

| Komut | Etkisi |
| ------- | ------ |
| `omnitron webapp build` | React + Vite paketini derler |
| `omnitron webapp start [-f]` | Console'u başlatır ve otomatik başlatmayı etkinleştirir; `-f, --force` bu örneğe ait konteyneri açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'unu durdurur ve otomatik başlatmayı devre dışı bırakır |
| `omnitron webapp status` | Konteynerin durumunu ve yayınlanan adresini okur |
| `omnitron webapp open` | Console'u açar; gerekirse otomatik başlatmayı değiştirmeden geçici olarak başlatır |

Omnitron 0.4.13, CLI ve daemon için tek bir Console yaşam döngüsü sağlar. Başlatma işlemi
hizmet veren daemon'ın yerel yönetici soketini, yapılandırılmış portlarını ve
yayınlama politikasını kullanır. Durum ve durdurma işlemleri Docker'ı bağımsız olarak inceler; dolayısıyla
başarısız olmuş bir arka uç, kendi Console'unun durdurulmasını engellemez. Etkin ve gözden geçirilmiş
bir çalışma zamanı güncellemesi, alındısı sonlanana kadar Console değişikliklerini rezerve eder.
Bu yerel yaşam döngüsü işlemleri yerel macOS/Linux kilitlemesini kullanır.

Beş komutun tümü genel `--json` bayrağını destekler. Derleme çıktısı `distPath` ve
`durationMs` alanlarını içerir; derleyicinin alt süreç çıktısı yakalanır. Başlatma gözlemlenen
`running`, `healthy`, `port`, `url` ve `autoStart` değerlerini; durdurma ise `stopped` ve
`autoStart` değerlerini raporlar. Null bir `autoStart` değeri, güncellenecek kayıtlı bir daemon yapılandırması
olmadığı anlamına gelir. Açma komutu sistem tarayıcı başlatıcısını bekler ve `browserOpened` ile
öncesinde Console'u başlatıp başlatmadığını raporlar.

Yaşam döngüsü hataları `outcome: "not-started"` (örneğin daemon mevcut değil),
`"unknown"` (konteyner işlemi başarısız oldu ve kısmi değişiklikler yapmış olabilir)
ve `"applied"` (Console eylemi tamamlandı ancak sistem tarayıcısını açmak gibi
sonraki bir adım başarısız oldu) durumlarını ayırt eder. `applied` sonucu bir geri alma değildir.
Yeniden denemeden önce `omnitron --json webapp status` çıktısını inceleyin.


## Bilgi tabanı (MCP) {#knowledge-base-mcp}

| Komut | Etkisi |
| ------- | ------ |
| `omnitron kb mcp` | Yapay zeka asistanları için MCP stdio sunucusunu başlatır |
| `omnitron kb index [--full]` | Bilgi tabanını yeniden indeksler (`--watch`, `v0.4.48` sürümünde ayrıştırıcı tarafından kabul edilir ancak tek seferlik bir yeniden indeksleme yapıp çıkar) |
| `omnitron kb status` | Bilgi tabanı indeks sağlığı ve istatistikleri |
| `omnitron kb query <question>` | Bilgi tabanına karşı bir sorguyu test eder |

## Çıkış kodları {#exit-codes}

| Kod | Anlamı |
| ---- | ------- |
| `0`  | Başarılı |
| `1`  | Genel hata (daemon erişilemez, yetkilendirme/RPC hatası, yapılandırma hatası, başarısız gate veya engelleyici) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` sağlama toplamı uyuşmazlığı, `cluster status` üzerinde kullanılamayan `OmnitronCluster` veya eksik `stack diagnose` / `release status` kanıtı |
| `130` | `Ctrl+C` (`SIGINT`) ile kesildi |

`--json` çıktısıyla birleştirildiğinde bu, herhangi bir CI veya
ajan hattını yönetmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — betikleştirilebilir her türlü denetim için
  çıktıyı jq'ya yönlendirin.
- **`omnitron logs my-app -f --grep error`** — sık kullanılan bir desen üzerinde
  daraltılmış canlı takip yapın.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için
  tırnak içine alınmış JSON dizesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda neyin çalıştığını kontrol etmek
  yanlışlıkla çift başlatmayı önler.
- **Ajan iş akışlarında `omnitron --json`** — biçimlendirilmiş çıktıyı asla
  ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release`, proje ve çalışma zamanı commit'lerinden yapıtlar derler ve
doğrular. Derleme, doğrulama kanıtı (attestation), yapıt deposu aktarımı ve
saklama komutları için bkz. [Sürümler ve doğrulama](./releases.md).

Son kaydedilen dağıtımlarının yanında güncel yığın durumlarını, düğüm erişilebilirliğini
ve uygulama sayılarını görmek için `omnitron release status <project>` komutunu kullanın.
`--json` aynı kanıtları taşır. Çıkış kodu `2`, bildirilmemiş bir güncel sürüm kimliği
de dahil olmak üzere eksik bir yanıta işaret eder; "hiçbir şey dağıtılmamış" şeklinde
yorumlanmamalıdır. `release list` ve `show`, denetleyici yapıtlarını ve denetim geçmişini
açıklar; bu yapıtların şu anda çalışmakta olduğu iddiasını taşımaz.

`omnitron release status <project> --inspect-installed`, her yığının tutulan arşivleri,
önyükleme dosyaları ve bildirilen framework derlemesi üzerinde açık, salt okunur bir
inceleme ekler. Uygulamaları yeniden başlatmaz veya başlatma kanıtlarını değiştirmez. Arşiv
SHA-256 özeti ve bayt sayısı eşleşen her katalog sürümünü tanımlar; değişiklikler,
belirsiz eşleşmeler ve erişilemeyen düğüm arka uçları görünür kalır. JSON bu sonuçları
doğrulanmış başlatma alındılarından ve denetim geçmişinden ayrı olarak `installed` içinde tutar.
Eşleşen bir bootstrap kısmi bir kontroldür; kurulu veya yüklenmiş tüm kodun kanıtı değildir.
Bu işlem görüntüleyicilere açıktır ve düğüm, arşiv ve süre sınırlarına tabidir.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Projenin hesap aracını uzak bir yığın (stack) üzerinde çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını kasada (vault) saklar; `--show` ve `--census` bunu inceler. `--remove` hesap kimliğini gerektirir. Proje, kendi rol modelini ve araç uygulamasını sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi (gateway) bakım kilidini doğrudan sorgular (konteyner ortam değişkenlerini okumadan taşıma, veri kanalı, komut ve JSON hatalarını ayırt eder). `on --minutes 15` süreli bir kilit ayarlar ve `off` kilidi serbest bırakır (durdurulan ağ geçitlerini başarısız konteyner incelemelerinden ayırır). İncelenmiş kullanıcı çifti bakım eylemleri `review`, `hold`, `verify` ve `release` için `--user-hold <hex>` seçeneğini `--json` ile birlikte geçin (`--minutes` yasaktır; kesin olarak yığının seçili uzak sürümüne ve kayıtlı alıcıya sabitlenmiştir). |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak daemon üzerinde adı belirtilen uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Mühürlenmiş Linux derlemelerini denetleyici (controller) hesabı altında kabul eder. Özdeş içe aktarmalar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özetleri (digest) listeler. `--json` destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir toplu işi (batch) kaydeder ve yeterlilik doğrulamasını (qualification) başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply` her düğüm yeterlilik kazandığında planı gönderir. `--wait` yeterlilik doğrulamasını veya etkinleştirmeyi takip eder. Eşgüçlü (idempotent) gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | İncelenmiş yönetilen arka uç güncellemesini planlanan sırada başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilmiş planı (`Selection revision at preflight <N>` / `preflightSelectionRevision` dahil) ve her sunucunun sonucunu okur. Takip etmek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Belirsiz bir sonucu güncel düğüm kanıtlarıyla karşılaştırarak uzlaştırır (daha yeni bir mühürlü commit'e göre uzlaştırma yaparken `--superseded-by` kullanın). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Kayıtlı Linux sistem dağıtımı, alıcı kabulü/tamamlama, hazırlık mühürleme ve pasif aşama çiti (stage-fence) kurtarma komutları. Bkz. [Linux sistem dağıtımı](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux kullanıcı yöneticisi salt okunur kayıt, çift dağıtımı, plan bağlama ve tek kullanımlık yerleşik devir komutları. Bkz. [Linux sistem dağıtımı](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Değişmez statik varlık havuzlarını uzak bir düğümde veya yerel olarak (`--local`) sürümler arasında korur. Bkz. [Değişmez statik varlık havuzları](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Eski altyapı bağlamalarının iki taraflı Ed25519 + X25519 onayı için yerel Unix soketi gözetmen (custodian) iş akışı. Bkz. [Korunan altyapı bağlamaları](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Yerel olarak kurulu Agent Studio sağlayıcı CLI'larını ve bağdaştırıcı (adapter) hazırlık durumunu inceler. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Yerel bir abonelik bağdaştırıcısını bir proje çalışma alanına veya planlama odasına bağlar. Bkz. [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` korunan sürümleri kontrol eder. Kirli bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini yazdırmadan bir kasa gizli anahtarı (secret) üretir. `--bytes` 16–1024 aralığını kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex kabul eder. |
| `omnitron secret copy <from> <to>` | Bir değeri yazdırmadan kasa anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana makine (host) servislerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Denetim düzlemi (control-plane) değişikliklerini en yeniden eskiye doğru listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfaya `--before-id <entry-id>` ile devam edin; iki imleç (cursor) seçeneğini birleştirmeyin. `--limit` 1–500 aralığını kabul eder, varsayılan 50'dir. |

Hesap temizleme modları projenin aracına aittir: `--leftovers` bir sayım (census)
gerçekleştirir, `--leftovers rehearse` geri alınan işlemlerde kaldırmayı önizler ve
`--leftovers apply` kalıcı kaldırma ister. Temizliği uygulamadan önce sayımı ve
proje politikasını inceleyin.

Filo planı alındıları her hedefin `backupOperations` alanını sunar. CLI ve Console,
planı uygulamadan önce bunların kimliklerini, revizyonlarını ve kaynaklarını gösterir.
Tamamlanan arşivler erişilebilir kalır. Bitmiş bir denemenin iptal edilmesine gerek
yoktur; değişen veya yeni aktif denemeler yeni bir inceleme gerektirir. Otomatik geri
alma, planlamadan sonra başlatılan yedeklemeleri iptal etme yetkisine sahip değildir.

## Filo kurtarma ve ana makine ingress yönetimi {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` seçili düğümden bir paket etkinleştirmesini
alındısından kurtarmasını ister. İlgili işlem tarafından üretilen alındıyı kullanın;
kurtarma, yeni bir sürüm veya rastgele dosyaları dağıtma komutu değildir.

`omnitron infra ingress`, ana makineye ait ingress'i uygulama yığınlarından bağımsız
olarak yönetir. Bildirim (manifest) odaklı işlemler karşılaştır-ve-değiştir
(compare-and-swap) kontrolleri için `expectedGeneration` kullanır; böylece bayat bir
plan daha yeni bir sahip durumunun üzerine yazamaz:

- `omnitron --json infra ingress configure <host.json>` — tek seferlik değişmez ana makine proxy kurulumu
- `omnitron --json infra ingress status` — yapılandırılmış ve gözlemlenen nesilleri, `ownerRevisions` ve `recoveryPending` değerlerini oku
- `omnitron --json infra ingress check <manifest.json>` — salt okunur kabul kontrolü (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — değişmez hazırlama (staging) + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür)
- `omnitron --json infra ingress apply <manifest.json>` — atomik sembolik bağ (symlink) yayını + loopback onayı (`preparedOwnerRevision` ve başlangıç eski `takeover` destekler)
- `omnitron --json infra ingress remove <manifest.json>` — tek bir `(project, stack, app)` sahibini kaldır
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`, `expectedGeneration` ve `expectedOwnerRevision` kullanarak tek bir sahibi geri al
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — başka bir kiracı katılmadan önce başlangıç sequence-1 eski kaynak devralmasını geri al
- `omnitron --json infra ingress recover` — kesintiye uğramış bir yayın veya devralma günlüğünü (journal) uzlaştır

Bildirim şemaları ve devralma önkoşulları için [Ana makineye ait genel ingress](./infrastructure.md#host-owned-public-ingress) bölümüne bakın.

Kontrollü bir bakım penceresi için sahibinin alan adlarını, TLS'yi ve ayrılmış
portları koruyun ve her rotanın konumları için `[{ "path": "/", "deny": 503 }]`
kullanın. Servislerini veya statik bağlamalarını değiştirmeden önce doğrulayın ve
uygulayın. HTTPS `503`, `Retry-After: 60` ve `Cache-Control: no-store` döndürür;
diğer sahipler kendi rotalarını korur. `infra ingress restore` için önceki nesli ve
bakım sahibi revizyonunu saklayın. Trafiği yalnızca özel hazırlık (readiness)
kontrolleri geçtikten sonra açın. Ingress'i geri yüklemek yönlendirmeyi değiştirir,
uygulama süreçlerini veya verilerini değil. Bakım, açık bir yayın veya geri yükleme
yapılana kadar daemon yeniden başlatmaları boyunca kalıcıdır.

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

Parola girişi, hesap sayfalama ve atomik rol değişiklikleri için [Console erişimi](./access.md) bölümüne bakın. Bağımsız olarak doğrulanan ana makine sabitlemeleri (pins), oturum sahipliği ve `Ctrl+]` bağlantıyı kesme için [SSH çalışma alanı](./terminal.md) bölümüne bakın.

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Çevrimdışı devreye alma ana makinesinde incelenen kaydı imzalayın. Genel imzalı kaydı yazmak için `--key-file` ve `--output` sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan daemon'dan etkin RPC izinleri |
| `omnitron access users` | Devam imleci ile güvenli hesap dizini |
| `omnitron access create` | Gizli istemden veya stdin'den okunan bir parolayla hesap oluştur |
| `omnitron access role` | Karşılaştır-ve-değiştir (compare-and-swap) rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal et |
| `omnitron node ssh-key` | Bir ana makine parmak izini incele veya açıkça güven |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk |
| `omnitron terminal list` | Bu çağırana ait oturumları listele |
| `omnitron terminal close` | Sahip olunan bir terminali kapat |

## Dosya çalışma alanı {#file-workspace}

`omnitron files`, denetlenen Console dosya servisini paylaşır. Komutlar `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` alt komutlarını içerir. Tümü `--json` destekler; denetlenen mutasyonlar gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` bir arşiv dosyasını veya geri yüklenen klasörü açıkça seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için [Dosya çalışma alanı](./files.md) bölümüne bakın.

Yığın durdurma/durum JSON çıktısı, düğüm başına onay içeren kalıcı bir `stopOperation`
içerir. Kaybolan bir yanıt onaylanmamış sayılır ve gerekli her düğüm durdurmayı
onaylayana kadar CLI başarısız olarak çıkış yapar. Yeniden denemeler, mevcut ayırma
bağlamaları ve yükseltme önkoşulları için [onaylı yığın durdurmaları](./projects.md#confirmed-stack-stops)
bölümüne bakın.

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Daemon](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servisler referansı](./services-reference.md) — her CLI komutunun hedeflediği RPC yüzeyi
- [Console](./console.md) — grafik kullanıcı arayüzü (GUI) karşılığı
