---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Komutları göreve göre arayın, bir incelemenin neleri yetkilendirdiğini görün ve ilgili operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "b20025e1f6757a5e"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili dosyadır (binary). Yönetim komutları `~/.omnitron/daemon.sock` üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve geçiş (migration) komutları CLI sürecinde çalışır; uygulama geçişleri çalışan bir daemon olmadan da yürütülebilir.

Kurulumunuzdaki seçenekleri kontrol etmek için `omnitron <group> <command> --help` komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx) takip eder. Bazı komutlar yayımlanmış bir pakettekinden daha yeni bir denetleyici gerektirir.

## Çalışan bir düğümü kontrol etme {#check-a-running-node}

Salt okunur kontrollerle başlayın. `edge` yerine listedeki bir adı yazın.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Ne öğrenmek istiyorsunuz | Nereye bakmalısınız |
| --- | --- |
| İsteği hangi kod gönderdi? | CLI sürümü, uzak bir istek için bile komutu çalıştıran makineye aittir. |
| Düğümün tamamı güncellendi mi? | Her backend, owner ve guardian satırındaki paket ve Git commit değerlerini karşılaştırın. Bir backend devri (handoff), diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC**, gözlemin yaşı ve owner dönemi (epoch) bilgilerini kontrol edin. |
| Çalışan bir uygulamanın neden PID'i yok? | Bir grupta birden fazla süreç olabilir. Terminalinizi genişletin ve adlarını, durumlarını ve PID'lerini görmek için girintili süreç satırlarını okuyun. Tire işareti, o satır için bir PID sağlanmadığı anlamına gelir. |
| Uygulama istek sunmaya hazır mı? | Sağlık ve sürüm onayı için `omnitron stack status <project> <stack>` komutunu kullanın. Çevrimiçi bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Daha eski eşler (peer) bir sürümü veya alt süreçleri atlayabilir. `not reported` değerini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteğinde bulunun ve döndürülen rolleri ve uygulama nesillerini (generation) inceleyin.

## Tek bir yığını inceleme {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır. Ortaya çıkan komutu hedeflediğiniz denetleyiciye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin, bir anlık görüntüyle başlayın, ardından aynı süreçlerin iki sağlıklı gözlemini bekleyin. `reports` ve `dev` değerlerini kendi projeniz ve yığınınızla değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında yeni bir yedek süreç (replacement) çevrimiçi olabilir. CLI; sürüm, başlatma ve altyapı kanıtlarıyla birlikte her sürecin neslini (generation), PID'ini ve yeniden başlatma sayısını kontrol eder. Bir kimlik değişikliği yeni bir gözlem çifti başlatır. Zaman aşımı yığına dokunmadan işlemi sonlandırır.

Bir ön koşul eksikse, başlatmaya karar vermeden önce [planlanan değişiklikleri inceleyin](#stack-management). Uzak bir aktarım için işlemi [dağıtım kaydıyla](#trace-a-deployment) karşılaştırın. Ayrıca [aynı kapsamı Console üzerinden de kontrol edebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam Değişkeni | Etki |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json` | Makine tarafından okunabilir JSON; döndürücüleri (spinner) ve biçimlendirmeyi bastırır |
| `--version` | CLI sürümünü yazdırır |
| `--help` | Komut bazlı yardım |

`--json` destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }` sonucu döndürür; hatalar stderr üzerinde `{ "ok": false, "error": ... }` kullanır. Makine çıktısı açık bir eylem sözleşmesidir. Desteklemeyen komutlar bu bayrağı **eylemlerini yüklemeden veya yürütmeden önce**, `2` çıkış kodu, `JSON_OUTPUT_UNSUPPORTED` kodu ve `outcome: "not-started"` ile reddeder; işlemi gerçekleştirip ardından çıktısından şikayet etmezler. Bu durum `OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar (alias) için de geçerlidir.

Sonuç döndürmeden sonlanan bildirilmiş bir JSON komutu `JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi tamamlanmış olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar çıkış yapmadan önce çıktılarını doğrular ve stdout ile stderr akışlarını boşaltır; böylece büyük günlük (log) dışa aktarımları başka bir sürece yönlendirildiğinde (pipe) eksiksiz kalır. Hem JSON sonucunu hem de çıkış durumunu kontrol edin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ----- | -------- |
| **Daemon yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değiştirilmesi** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Yerel çalışma zamanı güncellemeleri** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **İşletim sistemi denetimi** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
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
| **Uzak bağlantılar** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Filo** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux sistem teslimatı](./cluster.md#linux-system-delivery), [ağ geçidi hazırlama](./releases.md#prepare-gateway) |
| **Küme** | `cluster status`, `cluster step-down` |
| **Gizli bilgiler (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Dağıtım** | `deploy [project]`, `deploy build` |
| **Altyapı ve giriş (ingress)** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **İşlem hatları (Pipelines)** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Yedekleme** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Düğümler** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Erişim ve dosyalar** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH ve Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web uygulaması** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Bilgi tabanı** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topoloji çalışma alanı {#topology-workspace}

`omnitron topology refresh <project> [stack]`, uygulamaları başlatmadan önyükleme (bootstrap) bağımlılık bildirimlerini özel SQLite içinde açıkça yakalar. Yönetici (admin) yetkisi gerektirir, sınırlandırılmış ayrı okuyucu süreçler kullanır ve son başarılı üst verileri korurken uygulama bazlı hataları döndürür. Grafik okumaları görüntüleyiciler (viewer) için erişilebilir kalır. Uygulama veya bağımlılık yeniden derlemelerinden sonra yenileyin; kaynak/yakalama zamanlarını ve kapsam uyarılarını `project topology` veya `topology show` ile inceleyin.

Bağımsız olarak sahiplenilmiş yerel bir yığın için hazırlanmış bir adayın bildirimlerini okumak üzere `omnitron topology refresh <project> <stack> --release <id>` komutunu kullanın. Yönetici, önceki sürüm çalışırken bunları yakalayabilir. Bkz. [yerel sürüm hazırlığı](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]`, yığının bildirilen `capacity` ilkesini yapılandırılmış, hazır ve planlanan kopyalarla (replica) karşılaştırır ve isteğe bağlı olarak uygun eklemeleri topoloji taslağına hazırlar.

`omnitron topology show <project> <stack>` yapılandırılmış, istenen ve gözlemlenen yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>` revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular; `apply <project> <stack> <plan-id>` ise bu hedefi kabul eder. Kabul işlemi yürütülebilir yapılandırmayı değiştirmez veya bir geçiş çalıştırmaz. Bkz. [topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı geçişleri {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts` dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça daemon veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir ön ek seçer ve `down --steps N` bir son eki geri alır. `verify`, bütünlük bilinmediğinde veya uyuşmadığında 2 çıkış koduyla sonlanır. Doğrudan `up` ve `down` komutları tek başına (standalone) bir kurulum gerektirir. Kümelenmiş bir denetleyici şema değişikliği için gözden geçirilmiş backend şema iş akışını kullanın. Bkz. [geçiş yapılandırması ve kurtarma](./migrations.md).

## Arka uç değiştirme {#backend-replacement}

`backend status --json`, çalışan arka plan servisinin yerleşik (resident) yürütmeyi destekleyip desteklemediğini raporlar. `backend upgrade <sealed-dist> [--from-check <file>] --check` bir adayı ve geri alma (rollback) yapısını doğrular. `--check` olmadan yalnızca yerleşik moddaki bir arka ucu değiştirir. `backend abort <checkpoint>`, kullanımdan kaldırma (retirement) öncesinde hazırlığı iptal eder; `backend recover <checkpoint>`, ilgisiz bir canlı arka ucun yerini almayı reddeder; başlangıç seçimi yayını kesintiye uğradığında doğrulanmış bir halefi uzlaştırabilir. Genel arka uç API'si kullanılamaz durumdayken kesintiye uğramış bir etkinleştirmenin salt okunur incelemesi için `--check` (`omnitron --json backend recover <checkpoint> --check`) parametresini geçin; `--check` hiçbir zaman kontrol vermez, alındı (receipt) yazmaz veya bir arka uç başlatmaz. İncelenmiş bir kurtarmayı (`--review <sha256>`) yürütmek için açık bir mod belirtilmesi gerekir: `--certified-source` (kontrol noktası olmadan; geri yüklenen hazırlanmış kaynağı bir hazır sertifikası yayınlayıp ardından `unconfirmed` bekletmesi altında sonlanmış yönetilen bir macOS kullanıcı kurulumu için), `--current-state` (kontrol noktası olmadan) veya `--certified-candidate` (hem konumsal bir `<checkpoint>` hem de `--check` ya da `--review <sha256>` gerektirir). Bir incelemenin yanlışlıkla kurtarma yürütmesini önlemek amacıyla, `--certified-candidate` olmadan yalın bir konumsal `<checkpoint>` ile `--review` geçilmesi reddedilir.

`omnitron backend install <sealed-runtime>`, doğrulanmış bir sürümü etkinleştirme yapmadan kalıcı depolama alanına kopyalar. `omnitron backend installation [--recovery] --json`, başlangıç seçimini, tamamlanmamış etkinleştirmeyi ve (`--recovery` ile birlikte) kurtarma kayıtlarını raporlar. `omnitron backend select <sha256>`, kurulu bir sürümü yalnızca arka uç ve yürütme sahibi (execution owner) durdurulmuş durumdayken seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut hazır olma durumundan sonra seçimi kalıcı hale getirir ve geri alma sürümünü korur. Kararlı başlatıcı `$OMNITRON_HOME/runtime/bin/omnitron` yoludur.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini (bootstrap) korurken seçili CLI'ı takip eder. Önceki bir güncelleme başlatıcıyı daha eski bir sürümde bıraktıysa, güncel CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu işlem seçili kurulu çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir arka uç seçmez, servisleri veya uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları, tam arka uç yapısı kabulünü (admission) tekrarlamadan özel seçimi okur; arka uç başlatmaları ve geçişleri yine de mühürlü çalışma zamanının tamamını doğrular.

Bir yürütme sahibi yeniden başlatması planlamadan önce adayı kurun, ardından adayın CLI'ını ilgili örnek üzerinde çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check
```

Sonuç, mevcut ve önerilen sürümleri ve geçiş (migration) kapsamını tanımlar; JSON çıktısı ayrıca doğrudan soğuk A→C değişimi desteklendiğinde `directPairRestartProtocol: 1` değerini ve yürütme sahibi değişimi öncesinde yeni bir teslimat veya alındı kontrolü gerektiren kullanıcı servisi denetleyici yönetimli uygulamalar için `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) alanını raporlar. Bu kontrolü uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim işlemi, arka uç ve yürütme sahibi durdurulduktan sonra kontrolleri kurulum kilidi altında tekrarlar. Küme koordinasyonu devre dışı bırakılmış, bağımsız olarak denetlenen bir worker, her iki sürümdeki tam SQLite geçiş kayıt defterini karşılaştırır. Denetleyiciler, kayıtlı worker'lar ve kanıtlanmış bir yönetilen rolü olmayan kurulumlar her iki kayıt defterini karşılaştırır. Değişen worker geçişleri ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim kontrolü canlı yürütme sahibi uyumluluğunu kanıtlamaz. Bu karar için `backend upgrade --check` komutunu kullanın.

Sıcak arka uç incelemesi, denetleyicide ve guardian'da `backendHandoffReviewProtocol: 1` protokolünü gerektirir. `backend upgrade <sealed-dist> --check --json`, incelenen denetleyiciyi, yapılandırma özetini (digest) ve tam yedekleme girişimlerini raporlar. Uygulama aşaması yalnızca bu sahiplenilmiş girişimleri günlük (journal) revizyonları üzerinden iptal edebilir. Aday, kullanımdan kaldırma öncesinde dondurulmuş kontrol noktasını doğrulamaya devam eder; inceleme bir kurtarma sertifikası yayınlamaz. Bilinmeyen sonuçlar ve yeni yedekleme girişimleri geçişi engeller. Tek başına çalıştırılan bir yükseltme o komut içinde yeni bir kabul alır; ayrı bir `--check` çağrısı kalıcı bir onay değil, yalnızca bir incelemedir. Filo (fleet) ve local-sync planları ise çağrılar boyunca incelenmiş yetkilerini korur.

Desteklenen bağımsız servisler için `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan> [--check]`, yürütme sahibini ve uygulama süreçlerini koruyarak bu planı doğrular veya uygular/sürdürür. Mevcut arka uç sürümü güncellenmiş guardian altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>`, ana (master) veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>`, bunu paylaşılan geçiş kilidi altında uygular veya sürdürür. Geri alma sonrasında `prepare <sealed-runtime> --from-plan <applied-plan>`, özgün çalışma zamanlarını ve tam veritabanı geçmişini kontrol ederek önceden uygulanmış aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>`, iki mühürlü sürümü arasındaki bir yükseltme veya geri alma için tam olarak o uygulanmış planı gerektirir. Eski (legacy) köprüler, değiştirilmiş tanımlar, yabancı veritabanları ve yerel düğüm şema geçişleri reddedilir.

**Omnitron 0.4.13 sürümünden itibaren:** `backend select <installed-sha256> --schema-plan <applied-plan>`, önceden uygulanmış bir ana genişletmenin ardından soğuk seçimi kabul eder. Yayınlanmış özel alındıyı, özgün mühürlü sürümleri, fiili veritabanını ve eksiksiz geçiş geçmişini kontrol eder. Sonraki bir aday, planın hedefiyle birebir aynı ana ve düğüm geçiş ağacına sahip olmalıdır. Komut yalnızca veritabanını inceler; ne geçişleri uygular ne de yeni bir genişletmeyi onaylar. Fiili seçim için yine durdurulmuş bir arka uç ve yürütme sahibi gerekir. `--check` ayrıca olağan altyapı incelemesini de gerçekleştirir ve başka bir işlem çözümlenmemiş kaldığı sürece işlemi reddedebilir.

`backend upgrade --check` için adayın CLI'ını kullanın. Bu komut boşaltma (drain) veya devretme öncesinde yürütme sahibinin bildirdiği yaşam döngüsü sözleşmelerini kontrol eder; uyumsuz bir yürütme sahibi planlı bir yürütme sahibi geçişi gerektirir. Arka uç bunları raporladığında `backend status --json` çıktısı `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesi sonrasında kurtarma {#recover-after-an-execution-owner-crash}

Yürütme sahibinin temiz olmayan bir şekilde sonlanması uygulama süreçlerini canlı bırakabilir. Yeni bir yürütme sahibi bunların yerel süreç tanıtıcılarını (handle) devralamaz ve olağan başlangıç aynı önyüklemeye (boot) ait temiz olmayan bir alındıyı reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özgü bir boşaltma ve geri alma hazırlayın.

launchd kullanan macOS veya systemd sistem servislerini kullanan Linux üzerinde `omnitron backend owner-reconcile prepare <worker-pids>` özel bir kurtarma planını mühürler. Node dışı süreçler dahil olmak üzere çökme öncesi kaydedilmiş tüm uygulama, worker ve alt (descendant) PID'leri virgülle ayrılmış bir liste olarak verin. Plan; süreç yaşam sürelerini, ana makine önyüklemesini, yapılandırılmış servisleri, denetleyici günlüğünü ve temiz olmayan yürütme sahibi alındısını bağlar. Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd etki alanını, yerel önyükleme oturumunu, gözlemlenen alt süreçleri ve bunların tutulan süreç gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtları yazar; SQLite veritabanını açmaz, servisleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya eski mühürsüz planlar yeniden hazırlık gerektirir.

Ayrı olarak onaylanan boşaltmanın ardından `omnitron backend owner-reconcile acknowledge <absolute-plan>`, eski yürütme sahibi kimliklerinin sonlanmış olmasını, her iki yapılandırılmış servisin durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilmiş tüm yaşam sürelerinin sona ermiş olmasını ve yürütme soketlerinin çekirdekte bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler ya da değişmiş yapılandırma, günlük, önyükleme oturumu veya plan kurtarmayı reddeder. Yalnızca bayat (stale) olduğu kanıtlanmış bir yürütme sahibi soketi kaldırılabilir. Özgün temiz olmayan alındı arşivlenir; temiz bir kapanışı iddia edecek şekilde asla değiştirilmez.

macOS'ta bu kanıt sağlanan kimlikleri, gözlemlenen alt süreçleri ve tutulan süreç gruplarını kapsar. Sıradan launchd kullanıcılarında cgroup eşdeğeri bir yalıtım yoktur: halihazırda ayrılmış ve üst süreci değişmiş (reparented), söz konusu kümede hiç kaydedilmemiş bir süreç güvenilir biçimde keşfedilemez. Bağımsız olarak kaydedilmiş alt süreçleri dahil edin ve boşaltmayı denetleyin; boş bir süreç adı aramasını kanıt olarak kabul etmeyin. Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümü başarılı olmalıdır.

macOS önyükleme çiti (boot fence), süreç yaşam süresi denetimiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Tarihsel `kern.boottime` metni aynı çekirdek çalışmaya devam ederken kayabilir; değişmiş bir zaman damgası hiçbir zaman yeniden başlatmayı kanıtlamaz. Kirli bir eski alındı, metni farklı olsa bile açık bir uzlaştırma gerektirir. Yeni bir plan, özgün alındının tamamını ve karma değerini (hash) korurken geçerli UUID'yi bağlar. Önyükleme zamanı metnine dayanan eski planlar yeniden hazırlanmalıdır. Gerçekten temiz olan eski alındılar normal başlangıç için uygun kalmaya devam eder. Eski veya hatalı biçimlendirilmiş günlük yazıcı kimlikleri, PID'leri canlı olduğu sürece doğrulanmamış kalır; tanılama çıktıları belirsizliği açıklar ve kurtarma yalnızca yerel süreç ölümü kesinleştirildikten sonra ilerler.

Uyumlu bir ikame yürütme sahibi, uygulamaları başlatmadan önce onayı bir çekirdek kilidi altında yalnızca bir kez tüketir. Linux `flock` kullanır; macOS ise kendi yerel `lockf` mekanizmasını kullanır. Node, yardımcı süreç sonlandıktan sonra kilitli dosya tanımlayıcısını elinde tutar; süreç ölümü, bir kilit dosyasını silmeden veya bayat bir PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, nihai onay yayını başarısız olduğunda işlemin yeniden yürütülmesini de engeller. Bu özel kayıtlar kazara oluşan yarış durumlarına ve kesintiye uğramış kurtarmalara karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı bir doğrulama belgesi değildir.

Başarısız bir başlangıç, yeni bir plan ve güncel yerel kanıtlar gerektirir. Bu kurtarma sözleşmesine sahip olmayan daha eski bir çalışma zamanı, yalnızca bir ikame çalışma zamanı gerçekten temiz bir kapanış tamamladıktan sonra geri yüklenebilir. Başka bir yürütme sahibi çökmesinden sonra koşulsuz bir eski ikili dosya (binary) geri alması vadetmeyin. Sahipsiz (orphan) süreçlerin otomatik olarak devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime` yerel yapıt doğrulamasını üstlenir. `omnitron runtime update`
yerel gözetimin, Console'un ve kayıtlı yığınların gözden geçirilmiş bir geçişini yönetir.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Adayı çalıştırmadan mühürlü dosyaları, bağlantıları, çalıştırılabilir bitleri ve ana makine uyumluluğunu doğrular |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurar ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydeder |
| `omnitron runtime update apply <digest>` | Tam olarak o SHA-256 planını yeniden denetler ve bir kez uygular |
| `omnitron runtime update status [digest]` | Kalıcı makbuzu çevrimdışı okur. Bir özet (digest) vermek kurulu adayı da denetler. |
| `omnitron runtime update reconcile <digest>` | Bir işlemi durdurmadan, başlatmadan veya yeniden oynatmadan, tam olarak gözlemlenmiş hizmet veren bir adayı kabul eder |
| `omnitron runtime update recover <digest>` | Kapanmadan önce kesintiye uğramış kabulü serbest bırakır veya bir süreç geçişinden sonra önceki kurulumu geri yükleyip inceler |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Bir çalışma zamanı güncellemesinden sonra ertelenmiş uygulamaları kayıtlı plan özetine karşı önizler veya devam ettirir |
| `omnitron runtime update reserve` | Çalışan hizmetleri durdurmadan aday Console konteynerini önceden ayırır |
| `omnitron runtime update discard` | Bu örnek tarafından kaydedilen kullanılmamış bir Console konteyner rezervasyonunu serbest bırakır |

`omnitron --json runtime update` sırasında stderr üzerinde satır sonuyla ayrılmış ilerleme
olayları yayınlamak için `OMNITRON_UPDATE_PROGRESS=1` ayarlayın. Temiz bir Omnitron çalışma
kopyasında değişmemiş bir geliştirme kapsamı için `pnpm exec xec update local-auto --status`
mevcut makbuzu inceler ve `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`,
`local-sync` üzerinden bir sonraki nitelikli commit'i önizler veya uygular.

Yerel bir güncelleme sırasında ilerlemeyi görmek için `omnitron runtime update status`
komutunu çalıştırın. Ajanlar, arka plan hizmeti (daemon) kapalıyken veya aday kullanılamıyorken
bile makbuzu okumak için `omnitron --json runtime update status --journal` kullanabilir.
`receipt.phaseEnteredAt`, güncelleyicinin her aşamaya ilk girdiği zamanı kaydeder.
Doğrulanmış bir çalıştırılabilir dosya yolu için `omnitron --json runtime update status <digest>`
isteğinde bulunun.

Güncellemeyi hazırlamak için Xec'i temiz bir Omnitron çalışma kopyasından çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma sınırlamalarını
gözden geçirin. `pnpm exec xec update local-sync --review <digest>` geçişi
gerçekleştirir ve listelenen uygulamaları yeniden başlatabilir. Kesintiye uğramış bir
yanıttan sonra `pnpm exec xec update local-sync --status` ile inceleme yapın; belirsiz bir
işlemi tekrarlamayın. Aday gözden geçirilen durumu zaten sunuyorsa
`pnpm exec xec update local-sync --review <digest> --reconcile` kullanın.
Geri yükleme için `pnpm exec xec update local-sync --review <digest> --rollback` kullanılır.
Önbellek dizini geçerli kullanıcıya özel olmalıdır. Xec, aynı commit ve yerel Node üreticisi
için doğrulanmış bir çalışma zamanını yeniden kullanır; değişmiş bir çalışma kopyası
yeni bir hazırlık gerektirir. Geliştirme çalışma kopyasında ayrıca tam olarak o commit,
platform, mimari ve Node sürümü için tamamlanmış yerel sürüm derlemesini de keşfeder.
Baytlar, başka bir derleme, arşiv kopyası veya CI isteği olmadan kullanımdan önce
yerel olarak doğrulanır. Geçersiz bir seçili yapıt, sessizce farklı bir derlemeye geri
dönmek yerine doğrulamada başarısız olur. Hazırlık, çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13'ten itibaren:** ana makine hazırlığı, doğrulanmış hedefinin
sürece yerel dosya sistemi kanıtını korur. Yeniden kullanım, aynı içeriği tekrar okumadan
her girdinin kimliğini, izinlerini, sahipliğini ve değişiklik zamanını denetler. Değişen bir
dosya, bağlantı veya bildirim (manifest) bu kanıtı geçersiz kılar; eski baytları geri
yüklemek onu yeniden canlandıramaz. Yeni bir süreç veya farklı bir kopya bağımsız olarak
doğrulama yapar. Serileştirilmiş bir yol ve SHA-256 hiçbir zaman doğrulamayı atlama yetkisi vermez.

Paketleme, en fazla dört bağımsız paketi birlikte kopyalar. Kurulum, en fazla 16 normal
dosyayı birlikte, ardından alt öğelerinden sonra dizinleri diske boşaltır (flush). Her
aşama bir hata döndürmeden önce kabul ettiği G/Ç'yi bekler ve kurulum yalnızca doğrulama ile
kalıcılık başarılı olduktan sonra yayımlanır. Bu sınırlar, yedekleme, canlı durum veya
geri alma kabulünü değiştirmeden seri işi azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlü çalışma zamanı
kurulur kurulmaz kurulum makbuzunu döndürür. `local-sync`, incelenmek üzere hazırlanmış
planı döndürür. Ayrı bir süreç geçici derleme dizinini geri kazanır. Temizliği incelerken
aynı `OMNITRON_DEV_CACHE` değerini koruyun.

Kayıtlı her çalışma alanını, son kaldırma denemesini ve varsa hataları görmek için
`pnpm exec xec update local-cleanup --status` komutunu ya da
`$OMNITRON_HOME/runtime/releases/` altındaki referanssız kurulu çalışma zamanlarını
inceleyip kullanımdan kaldırmak (en yeni 5 sürümü, yakın zamanda dokunulmuş ağaçları ve
aktif/geri alma/Docker referanslarını koruyarak) için
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>` komutunu
çalıştırın. Bir kesintiden sonra devam etmek için `pnpm exec xec update local-cleanup`
çalıştırın. Temiz yerel commit'ler, `.runtime-build.lock` altında doğrulanmış dondurulmuş
bir `node_modules` ağacını yeniden kullanır ve derleme alanı denetimleri macOS disk görüntüsü
destekli birimleri otomatik olarak algılar (1–8 GiB aralığına sabitlenmiş 1/64 kapasite
tabanını `OMNITRON_DEV_CACHE_RESERVE_MIB` ile yükseltin). Destekleyici Xec güncelleme
alt komutları arasında `xec update revalidate`, `xec update reattest`, `xec update deploy`
ve `xec update host-auto` da yer alır. Çalışan (worker), kaldırmadan önce dizinin kimliğini
ve derleme kilidini denetler. Kurulu çalışma zamanı ve güncelleme makbuzu temizlik boyunca
kullanılabilir kalır.

Hazırlık, çalışan işlere göre salt okunurdur. Planı, güncellemeyi uygulamanın iptal
edebileceği tam olarak yerel sahiplikteki yedekleme denemelerini adlandırır. Geri
yüklemeler, bilinmeyen sonuçlar ve doğrulanmış yerel sahipliği olmayan işlemler hâlâ
kabulü engeller; bunlar hiçbir zaman başarılı iptal olarak değerlendirilmez.

Hazırlanan uygulamanın sağlığı, son doğrulamaya kadar kabul tabanı olarak kalır.
`apply` sırasında, daha kötü sağlık durumu kabul veya süreç değişikliklerinden önce
reddedilir; gözden geçirilen plan daha zayıf bir temel çizgiyle değiştirilmez. Tek başına
iyileşme, özeti (digest) korur. Uygulama nesli, yapılandırma, roller ve altyapı dahil
diğer değişiklikler hâlâ mevcut denetimleri gerektirir. Soğuk başlatma altyapı önizlemeleri,
korunan proje çalışma kopyası ağ geçidi nesillerini doğrular ve retleri tipli `issue`
kodlarıyla (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`) etiketler; böylece sağlıksız veya doğrulanmamış
bir eş hizmet, ağ geçidinin kendisinden ayrı olarak raporlanır.
Bu durum, bir worker rotasyonunu daha önceki bir planla uyumlu hale getirmez. Bkz.
[uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü tam bütünlük özetini korur. Yeniden başlatma
niyetinin karşılaştırılması yalnızca proje `loadedAt` zaman damgalarını hariç tutar;
dolayısıyla özdeş tanımların yeniden yüklenmesi bir planı geçersiz kılmaz. Yapılandırma,
başlatma sırası, ortam, sürüm seçimleri ve sahip/envanter kimlikleri bağlı kalır.

Son kabul; rolleri, uygulamaları, sağlığı, kaynak izlemelerini, korunan başlatma
tanımlarını, Console'u ve yerel konteynerleri tek bir 15 dakikalık süre sınırı altında
gözlemler. Açıkça bekleyen bir başlatma veya hazırlık gözlemi bu bütçe içinde
sonuçlanabilir. Değişmiş niyet veya yabancı sahiplik derhal reddedilir. Kaybolan bir okuma
veya süresi dolan gözlem, muhtemelen sağlıklı bir adayı otomatik olarak kullanımdan
kaldırmadan `recovery-required` kaydeder. Makbuzu inceleyin ve eksiksiz hizmet durumunu
uzlaştırın (reconcile) ya da kurtarma isteyin; her iki işlem de belirsiz bir başlatmayı
tekrarlamaz.

`af43c7e3` ile derlenmiş bir CLI, süresi dolan bütçeyi `details.timeoutMs` içinde raporlar.
Bir alt sistem bekleyen bir gözlem sağladığında `details.lastObservation` bunun aşamasını,
nedenini ve bildirilen herhangi bir PID'yi belirtir. Güncellemeyi çevrimdışı incelediğinizde
aynı neden `receipt.error` içinde görünür. Bir `console` gözlemi bekleyen bir Console
yayımlamasını belirtebilir. Bir `applications` gözlemi yeni bir süreç nesli bekleyen
uygulamayı adlandırabilir.

Gözden geçirilen özetin uygulanması önce `draining` kaydeder. `d52ccdde` içeren
derlemelerde, `consolePublication` içeren bir plan, mevcut Console ve uygulamalar hizmet
verirken yeni nginx konteynerini ayırır. Yerel kimliği, portu, yapılandırması ve bağlı
derlemesi planla eşleşmelidir. Makbuz, ayırmanın ne zaman başladığını ve bittiğini
`consoleAllocation.target` içine kaydeder. Eski Console adresini serbest bıraktığında,
denetleyici aynı konteyneri başlatır ve derleme damgasını HTTP üzerinden okur. Kaybolan
bir Docker yanıtı, kayıtlı kimliğe göre uzlaştırılır.

`d52ccdde` çalıştıran bir macOS örneğinde, orijinal nginx konteyneri hâlâ Console adına ve
portuna sahipken launchd hizmeti durdurmayı tamamlayabilir. Bu durumda güncelleme
`The canonical Console belongs to another allocation` hatasını raporlar ve uygulama
başlatmayı bekletir. Aynı hata bu derlemede kurtarmayı da engelleyebilir. Operatör
destekli kurtarmayı zamanlamadan önce `plan.consolePublication.containerId` içindeki
orijinal kimliği, ayırma makbuzunu ve HTTP üzerinden sunulan derlemeyi inceleyin. Hizmet
kimliği belirlenene kadar mevcut konteyneri ve yapılandırmasını koruyun.

`d1068168` ile derlenmiş koordinatör, gözetimli kapatmadan sonra genel adı hangi
konteynerin tuttuğunu doğrular. Seçili denetleyiciyi başlatmadan önce gözden geçirilmiş
selefi tam Docker kimliğiyle serbest bırakır. Docker yanıtı kaybederse kurtarma aynı
kullanımdan kaldırma makbuzunu kullanarak bu kimliği gözlemler. Genel adda farklı bir
konteynerin bulunması işlemi engeller. Hazır bir ayırmayı yeniden denetlemek, ilk hazır
olduğu zamanı korur.

Kabul sırasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen
tamamlanmamış denemeleri iptal edebilir. Zaten tamamlanmış bir deneme, yeniden
oynatılmadan gözlemlenir. Denetleyici daha sonra herhangi bir süreci durdurmadan önce
güncel bir kurtarma sertifikası ve değişmemiş yeniden başlatma niyeti gerektirir. Yeni
bir yedekleme denemesi veya değişmiş etkin revizyon, yeni bir inceleme gerektirir. Hizmet
veren denetleyici bu kabul sözleşmesi için `runtimeRestartAdmissionProtocol: 1` bildirir.

Duraklatma, arka uç değişimi boyunca varlığını sürdürür: yeni denetleyici, zamanlamaları
geri yüklemeden ve yedekleme etkilerini kabul etmeden önce aynı yerel güncelleme makbuzunu
okur. CLI yanıtı kaybolmuş olsa bile `accepted`, `rolled-back` veya `aborted` kalıcı
olarak kaydedildikten sonra kayıtlı zamanlamalar devam eder. Bekletilirken tek bir
kapsamlı gözlemci bir saniye sonra makbuzu yeniden denetler. Bilinmeyen yedekleme
taleplerini asla temizlemez veya operatörün zamanlamalarını yeniden yazmaz.
`omnitron backup schedules` duraklatmayı raporlar; JSON `admission` alanı, kanıt eksik
veya geçersizse güncelleme özetini/aşamasını ya da bir `unconfirmed` nedenini içerir.

Kabul kapatmadan önce başarısız olursa güncelleme kendi duraklatmasını serbest bırakır ve
`aborted` kaydeder; uygulamalar geri alma yeniden başlatması olmadan devam eder. Kaybolan
bir serbest bırakma onayı makbuzda `draining` bırakır. Bu aşamayı kurtarmak yalnızca aynı
planın kabulünü serbest bırakır; uygulamaları durdurmaz veya geri yüklemez.
`omnitron backend status` tüm etkinliği ve kurtarma engelleyicilerini raporlamaya devam eder.

Her yığın halihazırda tam olarak aynı kayıtlı altyapı koruma incelemesine sahip olmadığı
sürece, geri alma arka ucu da gözden geçirilmiş yığın başlatmayı desteklemelidir. Yeni bir
adayın kurulması önceki çalışma zamanına bu yeteneği eklemez. Daha eski bir kurulum için
önce `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` ile yalnızca
arka uç geçişini denetleyin. Bu geçiş gözden geçirilip etkinleştirildikten sonra
`local-sync` işlemini yeniden hazırlayın. Yalnızca arka uç adımı sahibi ve uygulamaları
korur; sonraki yerel plan bunların yeniden başlatılmasını kapsar ve sahip geri alması
için yükseltilmiş arka ucu korur. Kapsam ve kurtarma sözleşmesi için bkz.
[arka uç devri](./backend-handoff.md).

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` içinden
`verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`,
`readRuntimeManifest`, `runtimeArtifactDigest` veya `runtimeDigestRecord` içe aktarır.
`inspectRuntimeArtifact`, doğrulanmış bir dosya sistemi anlık görüntüsü (`RuntimeArtifact`)
için bir `assertUnchanged()` denetimi döndürür. Değişmiş bir anlık görüntü kanıtı
geçersiz kılar; yürütmek veya etkinleştirmek için kalıcı bir yetkilendirme değildir.

## Bir dağıtımı izleme {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef yığını (stack) seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı doğrular. Pencereyi kapatmadan önce başlatma durumunu ve her neslin (generation) sağlığını kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>`, seçilen yayınlayıcı ile sabitlenmiş proje ve framework commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını gözden geçirin. |
| İnceleme | `omnitron pipeline show <id>`, ortam değerleri de dahil olmak üzere kayıtlı bir tanımı okur. Çıktıyı gizli tutun. Bir yürütme için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>`, kayıtlı düğümlerdeki (node) durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Geçiş provası yapma | `omnitron stack prepare-rehearsal <project> <stack> <release>` fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>`, gözden geçirilmiş uygulama kayıt defterini (app registry) bu özel kopya üzerinde çalıştırır. |
| Yazma işlemlerinden sonra dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>`, dönüş sürümüne, probe commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdi ile `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabul kontrolü yapma | `omnitron stack check-release <project> <stack> <release>`, hedefin bu sürümü kabul edip etmediğini raporlar. Herhangi bir şeyi durdurmadan önce engelleyicileri gözden geçirin. |

### Kayıp bir yanıtı kurtarma {#recover-a-lost-reply}

Önce orijinal çalıştırmayı `omnitron pipeline reconcile <runId>` ile inceleyin. Mutabakat (reconciliation) makbuzları okur. Tek başına eksik bir yanıt, alıcının halihazırda işlem yapıp yapmadığını söyleyemez.

- Seçilen bir sürüm için `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri doğrulayın**. Orijinal `--release`, `--manifest` özetini (digest) ve `--node-id` değerini sağlayın. Bu işlem, başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam bir durdurma için `omnitron stack confirm-stop <project> <stack>` ile **orijinal işlemi doğrulayın**. `--operation`, `--source-node` ve `--source-host` değerlerini gözden geçirilen durdurma işlemiyle eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>`, bir önkoşul başarısız olduktan sonra atlanan uygulamaları önizler. `--review` parametresini vermeden önce önerilen listeyi doğrulayın.

### Kesintiye uğramış bir kurulumu inceleme {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için, yetkili bir denetleyiciyle `omnitron fleet rollout inspect-stage-fence <node>` komutunu kullanın. Buna karşılık gelen Linux yönetici komutu `omnitron service inspect-stage-fence`'tir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı olan `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın, ana makine ve yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation`, yanıt vermeyen bir yükleyiciyi ve kirasını (lease) gözden geçirir. Kayıtlı örnekte yalnızca gözden geçirilmiş kirayı sonlandırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Makbuzunu çalıştırmayla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'ı arka planda başlatır. Geçerli çalışma dizininde veya herhangi bir
üst dizinde `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek                      | Etki                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | `omnitron.config.ts` için açık yol                    |
| `-p, --project <name>`       | Başlangıç proje adı (varsayılan: CWD'den otomatik algılanır) |
| `-f, --foreground`           | Daemon'ı terminale veya denetleyiciye (supervisor) bağlı olarak çalıştır |
| `--no-infra`                 | Docker altyapı sağlamayı (provisioning) atla          |
| `--no-watch`                 | Daemon genelinde dosya izlemeyi devre dışı bırak      |
| `--master`                   | İlk çalıştırma: kümede (cluster) master olarak yapılandır |
| `--slave [host:port]`        | İlk çalıştırma: slave olarak yapılandır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp`   | Otomatik konsol arayüzü başlatmayı aç/kapat           |

Ön planda başlatma, kontrolü CLI çıkış işleyicisine değil daemon yaşam döngüsüne devreder. Süreç, başlatma sonrasında RPC sunmaya devam eder; kapatma işlemini Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` çağrısı bu durumu bildirir ve ikinci bir denetleyici (controller) başlatmadan sonlanır.

### `omnitron down` {#omnitron-down}

Daemon'ı durdurur — bu tekil kuruluma ait yönetilen her projeyi, yığını ve
altyapı konteynerini düzgün bir şekilde durdurur. Genel `--json` seçeneğini
destekler ve kapatma başarısız olursa veya daemon'a ulaşılamazsa sıfırdan farklı
bir çıkış koduyla sonlanır.

### `omnitron release preflight` {#omnitron-release-preflight}

Derleme aracı kullanılabilirliğini, yapılandırılmış builder kapasitesini, etkin
ve kuyruktaki işleri ve paylaşımlı depo (shared-store) yayınlama desteğini inceler.
CI veya pipeline kapıları (gate) için `--json` seçeneğini destekler.

### `omnitron release builds [project]` {#omnitron-release-builds}

Denetleyici derleme işlerini listeler; isteğe bağlı olarak tek bir kayıtlı
`[project]` ile sınırlandırılabilir. Ajan veya CI istemcileri için `--json`
seçeneğini destekler.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Kapıları, ilerlemesi ve son hatası dahil olmak üzere tek bir derleme işini
kimliğe göre okur. İş tamamlanana kadar aşama geçişlerini gözlemlemek için
`--follow` parametresini geçin; `--json` seçeneğini destekler.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Diğer projelerin tuttuğu yuvaları (slot) bozmadan, kuyruktaki veya
yürütülmekte olan bir derleme işini kimliğe göre iptal eder. `--json` seçeneğini
destekler.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanarak yerel
veya uzak bir yığın için dağıtım kabul kararını okur. `--json` seçeneğini
destekler ve ret durumunda sıfırdan farklı bir çıkış koduyla sonlanır.

| Seçenek | Etki |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: aynı sahip (owner) ve korunan konteynerler üzerinde bir uygulama yeniden başlatmasını gözden geçirir |
| `--add-application <name>` | `--infrastructure preserve` ile birlikte, `stoppedStackReconciliation` destekleyen bir alıcıda tek bir bağımsız uygulamanın (başlatma bağımlılığı veya geçişi olmayan) eklenmesini gözden geçirir |
| `--return-expansion <digest>` | `--infrastructure preserve` ile birlikte, tek uygulamalı bir genişlemeden geri dönüşü gözden geçirir (elde edilen incelemeyi `stack start --deployment-review <digest>` komutuna geçirin) |
| `--prepared <digest>` | Hazırlanmış kesin bir değiştirme kaynağını yeniden kontrol eder |
| `--recovery-release <id>` | Geçiş yapılmış şema üzerinde yazma işlemleri için nitelendirilmiş bir dönüş sürümünü gözden geçirir |
| `--recovery-run <uuid>` | Kurtarma sürümü için yerel nitelendirme çalıştırma kimliği |
| `--recovery-probe <commit>` | Nitelendirilmiş uygulama kurtarma probe'unun tam Git commit'i |
| `--first-write` | Eklemeli (additive) bir geçiş için denetlenen uygulamaları ve ilk yazma kabulünü inceler |
| `--verify-run <uuid>` | İlk yazma incelemesi sırasında yerel olarak kapatılmış bir fiziksel kopyayı yeniden okur |

### `omnitron ping` {#omnitron-ping}

Daemon'ın soketi üzerinden yanıt verip vermediğini yoklar. Çıkış kodu `0`
ulaşılabilir olduğu anlamına gelir; sıfırdan farklı bir kod daemon'ın kapalı
veya ulaşılamaz olduğu anlamına gelir. `--json` seçeneğini destekler.

### `omnitron kill` {#omnitron-kill}

`omnitron down` yanıt vermediğinde yerel daemon sürecini zorla sonlandırır.
Uygulamaları düzgün bir şekilde boşaltma (draining) işlemi yapmaz; sonrasında
çalışan süreçleri ve sahip (owner) makbuzlarını inceleyin.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platformun süreçlerini işletim sistemine kaydeder. Yerleşik (resident) modda,
bağımsız guardian arka ucu (backend) denetlerken sahip (owner) uygulamaları
çalışır durumda tutar. Birleşik (coupled) modda daemon uygulama süreçlerinin de
sahibidir, bu nedenle başarısız olması uygulamaları kesintiye uğratabilir.
İşletim sistemi denetimi ve uygulama denetimi ayrı sorumluluklara sahiptir.

| Komut | Etki |
| ------- | ------ |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik mod, arka ucun ve sahibin durdurulmuş olmasını gerektirir |
| `omnitron service install --prepare` | Süreçleri durdurmadan bağımsız sahip/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Kurulu bir sahip sürümünü seçilen guardian/arka uçtan ayrı olarak hazırlar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Özel Linux servis hesabı, kontrol edilmiş denetim kaydını yayınlar ve bir öncekini korur. |
| `omnitron service system-pair <action>` | Ana makine yöneticisi özel systemd çiftini gözden geçirir, kurar veya başlatır. Kurulum ve başlatma tam incelemeyi (review) gerektirir. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Özel Linux servis kimliği altında her iki korunan çalışma zamanı önizlemesini de okur. |
| `omnitron service system-transition <operation>` | Gözden geçirilmiş bir systemd çifti geçişini denetler (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`); uyumsuz ve reddedilmiş bir doğrudan operatörü değiştirirken `--recovery-review`, önceki bir `prepared.json` dosyasının SHA-256 değerini de kabul eder. |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Bir Linux sistem dağıtım geçişi sırasında eski bir pasif hazırlama çitini (staging fence) inceler veya kurtarır |
| `omnitron service recover-installation` | Kesintiye uğramış bir işletim sistemi servis kurulumunu inceler veya kurtarır |
| `omnitron service uninstall` | Denetlenen daemon'ı durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetim yapıp yapmadığını ve ne raporladığını gösterir |

Hazırlık (preparation), her iki rolü de varsayılan olarak seçilen mühürlü çalışma zamanına (sealed runtime) atar. `--owner-runtime`, halihazırda kurulu ve doğrulanmış başka bir sahibi tam SHA-256 özetiyle seçer. Yerel yürütülebilir dosyası ve beyan edilen yetenekleri, seçilen arka ucu karşılamalıdır. Gözden geçirilen kapatma işleminden sonra aynı sahip karma değeri, seçilen arka uç karma değeri ve servis kapsamı ile kurulum yapın. Farklı kurulu rolleri gözden geçirmek için durdurulmuş durumdayken `service install --prepare` komutunu tekrarlayın. Kaydedilen plan hala aynı örneğe, yürütme dizinine, kapsama ve yerel servislere ait olmalıdır; geçerli kabukta bulunmayan gizli bilgiler (secrets) dahil olmak üzere doğrulanmış özel ortamı birebir korunur. Geçersiz kayıtlı veriler hazırlığı reddeder. Kurulum, çalışma zamanı işlem kilidi altında katı rol eşleşmesini korur ve durdurulmuş süreçler ile durağan (quiescent) yerel servisler gerektirir; tek başına eksik bir PID yeterli değildir. Servisleri durdurmaz, bir yedek (fallback) seçmez veya eski bir sahibin yeteneklerini otomatik olarak yükseltmez. Yalnızca arka uç güncellemeleri `backend upgrade` kullanır ve mevcut sahibi korur.

| Platform | Kapsam (`--scope user\|system`) | Yazılan dosya |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (master için varsayılan) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (ayrıca yerleşik modda `dev.omnitron.owner.plist`) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (ayrıca yerleşik modda `dev.omnitron.owner.plist`) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (ayrıca yerleşik modda `omnitron-owner.service`) |
| Linux | `system` (slave için varsayılan) | `/etc/systemd/system/omnitron-daemon.service` (ayrıca yerleşik modda `omnitron-owner.service`) |

**Yeniden başlatmalar yalnızca çökme durumunda gerçekleşir**, bu nedenle `up` ve `down`
komutları önceki anlamlarını korur. Düzgün bir `omnitron down` komutu 0 ile çıkar ve
kapalı kalır; bir çökme veya `SIGKILL` ise anormal şekilde sonlanır ve süreç yeniden
başlatılır (launchd üzerinde `KeepAlive={SuccessfulExit:false}`, systemd üzerinde
`Restart=on-failure`). Servisi kurmak `down` komutunu elinizden almaz.

Birleşik (coupled) modda denetleyici, `omnitron up` komutunun dallandırdığı (fork) aynı
`daemon-entry.js` dosyasını çalıştırır — iki başlatıcıya sahip tek bir daemon kod yolu —
ve bu giriş noktası tek örnekli bir PID koruması tutar; dolayısıyla ikisi asla aynı anda
bağlanamaz (bind).

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9 itibarıyla, bir kaynak uygulamanın başlatılması veya yeniden başlatılması, başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Uygulama kaynak dosyaları değişmemiş olsa bile onarılan bir paket kurulumu yeniden çözümlenir. CLI ve RPC yalnızca çevrimiçi olduğu doğrulanan uygulamalar için başarı bildirir; yeniden denemeden önce başarısız olan veya devam eden bir başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanının pnpm kancasını ve dağıtım kilit dosyasını hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve onu izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir; `--reuse-only <digest>` yeniden derleme yapmadan doğrulanmış bir derlemeyi yeniden kullanır |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, durdurulmuş bir yerel çalışma ağacını incelenmiş altyapı üzerinde başlatır ve izlemeye devam eder. Tek seferlik çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>] [--explain]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir yığın için SDK çıktılarını ve mevcut sahip nesillerini kaydedilmiş yenileme makbuzlarıyla karşılaştırır. `--explain`, sahiple iletişim kurmadan (`admission: "not-checked"`) yerel kayıt defteri meta verileri, checkout revizyonu/ağacı, kilit dosyası/girdiler, çözümlenen SDK sürümleri ve `previous.identity` (`device-changed-without-uuid`; yeni macOS makbuzları APFS birim UUID + inode bağlar) üzerinde çevrimdışı bir tanılama çalıştırır. Global `--json` seçeneğini destekler. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Diğer yığınlara dokunmadan, değişmemiş ve kabul edilmiş bir kayıt defteri SDK'sı üzerinde tek bir yeni `preserve` başlatmasını (veya yalnızca bildirilen `staticCheckoutFiles` ile sınırlı bir değişikliği) onaylar. Depo nesne biçimiyle eşleşen tam küçük harfli SHA-1 (40 onaltılık) veya SHA-256 (64 onaltılık) tüketici commit kimliklerini kabul eder. |
| `omnitron sdk prepare [checkout] --check` | Bir sonraki geliştirme seçiminin kurtarma anlık görüntüsüne ihtiyaç duyup duymadığını belirler. Tüketiciler hizmet verirken anlık görüntüyü korumak için `--check` seçeneğini çıkarın. |
| `omnitron sdk reconcile --stack <name> --check` | Kaydedilmiş bir SDK başlatmasını sahibe göre inceler. Onaylanmış bir başlatmayı doğrulamak için `--check` seçeneğini çıkarın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuşken mevcut dosyaları inceler. `--review <digest>` incelenen durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Açık geri alma yapıtlarıyla incelenmiş, dondurulmuş bir kayıt defteri SDK geçişini geri yükler veya hazırlar (tam SHA-1/SHA-256 tüketici nesne kimliklerini doğrular; önceden SDK makbuzu olmayan ilk geçişte, `plan.before.rollbackPatch` altında geri alma için commit edilmiş tam bir `@omnitron-dev/prism` yamasını koruyabilir; farklı bir pnpm sabitleyen eş bir yerel projeyi incelerken `OMNITRON_SDK_INSPECTION_PNPM` değerini mutlak bir pnpm ikili dosya yoluna ayarlayın) |
| `omnitron sdk vendored` | Commit edilmiş SDK arşivlerini geri yükler ve bunların kilit dosyası bütünlüğünü, kurulu dosyalarını ve geçişli paketlerini doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan korunan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` seçeneğini kabul eder. Geliştirici seçimi makineye yereldir. İzleyici `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka plan izleyicisi oluşturmaz. Bu komutu çalışır durumda tutun veya çıktıktan sonra yeniden başlatın.

`recover`, doğrulanmış dosya sahipliğine sahip korunan bir geçiş ve durdurulmuş kaynak uygulamalar gerektirir. `--stack` ile adlandırılmış yerel yığını da denetler. Kesintiye uğramış bir derleme veya kurulum öncesinde sahipliği kaydedilmemiş çıktıları veya ilgisiz düzenlemeleri üzerine yazmayı reddeder. Kurtarma işlemi baytları ve bağlamaları geri yükler; uygulamaları yeniden başlatmaz veya hazır olduklarını onaylamaz. Çalışmaya devam etmeden önce `sdk status` çıktısını ve incelenmiş yığın durumunu denetleyin.

Omnitron 0.4.9 itibarıyla `sdk status`, geçerli Turbo derleme girdilerini, yerel Node üreticisini ve çıktı özetlerini de doğrular. Yalnızca kaydedilmiş derleme denetim noktasıyla eşleştiklerinde güncel bir derleme bildirir. Değişen kaynaklar veya bağımlılıklar, tamamlanmamış bir derleme ya da daha eski bir denetim noktası yeniden derleme için `sdk dev` gerektirir; inceleme hiçbir zaman kurulum, derleme veya uygulama yeniden başlatması yapmaz.

Onaylanmış bir kayıt defteri SDK kurulumunu çalıştıran bir yığın için `sdk status --stack`, kabul edilmiş bir `local-sync` çalışma zamanı güncellemeleri zinciri tarafından üretilen yeni uygulama nesillerini de doğrular (bağlı bir `registeredPath` fiziksel `root` konumuna çözümlendiğinde ve hizmet veren nesiller, sahip kimliği, korunan durdurma kimliği ve envanter hazırlama, kabul etme, geri yükleme ve onaylama aşamaları boyunca eşleştiğinde `runtime update prepare` tarafından eklenen salt okunur `registrySdk` temel çizgisini kullanarak). `registrySdk` yalnızca `sdk status --stack` için temel çizgi kanıtıdır — hiçbir zaman kurulum makbuzlarını değiştirmez ya da SDK seçimi, kurtarma, uzlaştırma veya geçiş yetkisi vermez; iptal edilen bir plan, geri alma, düz durdurma/başlatma, `preservationRenewal` veya değişmiş bir checkout tarafından oluşturulamaz. SDK koruma işlemi sırasında ilerleme satırları tamamlanan normal dosyaları, sembolik bağlantıları ve mantıksal MiB miktarını en fazla 2 saniyede bir (ve `verify` aşamasında bir kez) bildirir.

SDK izleme, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9 itibarıyla izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini izler; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreteçler ve paylaşılan yapılandırmalar dahil olmak üzere derleme girdilerini Turbo'da bildirin. Desteklenmeyen veya sınırsız izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler sonrasında işlenir. Üretilen çıktılar ve kurulu bağımlılıklar yeniden derleme döngüsünü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

Bir *proje*, birden fazla adlandırılmış yığına sahip tek bir depodur. Depoyu bir kez kaydedin; alt dizin yapılandırmaları o sahibe yığınlar ekler. Bileşim ve güvenli birleştirme için bkz. [projeler ve yığınlar](./projects.md).

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu bir kez kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Tüm kaynak yığınları içe aktarır; isteğe bağlı `--registration` daha eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | Uygulamaları yeniden başlatmadan içe aktarılmış bir kaynağı tek başına bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıklar ve kapsam uyarıları; global `--json` seçeneğini destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Stack yönetimi {#stack-management}

*Stack*, bir proje içindeki adlandırılmış bir ortamdır (tipik
değerler: `dev`, `staging`, `prod`). Stack'ler, dağıtımları ve
altyapıyı projenin uygulamalarının bir alt kümesiyle sınırlar.

| Komut | Etki |
| ------- | ------ |
| `omnitron stack list [-p project]` (takma ad `stacks list`) | Tüm projelerdeki tüm stack'ler (`-p, --project` ile filtreleyin) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir stack oluşturun (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir stack'i kaldırın |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stack içindeki uygulama bazlı durum (ve isteğe bağlı uzak dağıtım onayı beklemesi) |
| `omnitron stack progress <project> [stack]` | İşlem kimliği ve varsa sürüm (release) kimliği dahil olmak üzere stack, düğüm ve uygulama başına en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesinde salt okunur ön koşul kontrolleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı (`--checkout-restart`, checkout ağ geçidi yeniden başlatma kurtarmasından önceki bir yerel arka ucu köprüler). Uygulamaları bulundukları gibi durdurulmuş veya çalışır halde bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Korunan konteynerlere sahip çalışan bir yerel working-tree stack üzerinde [yerel ağ geçidi Lua yeniden yüklemesinin](#reload-local-gateway) yönetici önizlemesi veya onayı (`--revalidate`, bir Docker yeniden başlatmasından sonra kontrol eder). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Uygulamaları başlatmadan soğuk başlangıçtan sonra yerel bir ağ geçidi değişikliğini inceleyin.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Eksik bir sürümü yapılandırılmış depodan alın, hedef kabulünü kontrol edin ve arşivleri yerel veya uzak bir stack üzerinde hazırlayın |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stack'i başlatın. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. `--infrastructure preserve` ile `--add-application` / `--return-expansion` tek uygulamalı bir genişletmeyi uygular veya geri alır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel stack'i kayıtlı kaynağından başlatın ve sürüm seçimini temizleyin. Yalnızca sürüm (release-only) stack'ler bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme (cluster) durdurmasındaki düğümlerde elde tutulan sürümü sürdürün. Kısmi ve onaylanmamış sonuçlar sıfırdan farklı çıkış koduyla sonlanır. `--json` çıktısında her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ile her hedefi inceleyin. Varsayılan davranış, birimleri (volumes) koruyarak uygulamaları ve konteynerleri durdurur. Konteynerleri ve sahipliği korurken uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti (digest) kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını (konteynerler, portlar) gösterin |

Yalnızca uygulamaları kapsayan bir bakım durdurması, otomatik uygulama sürdürmeyi
de devre dışı bırakır ve seçilen sürümü korur. Bir arka uç veya sahip yeniden başlatması
uygulamayı yeniden başlatmaz; bunun için açıkça `stack start` kullanın. Her iki durdurma modu da
aynı izinleri, incelemeyi, yürütme çitini (execution fence) ve düğüm başına makbuzları paylaşır.
Korumayı onaylayamayan eski bir uzak düğüm, yıkıcı bir geri dönüş (fallback) almak yerine
hazırlığı engeller. Bkz. [onaylanmış stack durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatmasından sonra {#revalidate-local}

Aynı konteynerler yeniden sağlıklıysa ancak gözlemlenen nesilleri (generation)
değiştiyse, bir yönetici çalışan arka uçtaki kanıtları inceleyebilir.
Bu işlem; altyapısının sahibi olan kayıtlı bir yerel stack, elde tutulan
bir tahsis ve mevcut bir koruma (preserve) başlangıç onayı gerektirir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, stack'i, konteyner kimliklerini ve değişiklikleri karşılaştırın.
Onaylayıp onaylamamaya karar vermeden önce `data.launch` alanını inceleyin.

| Ne değişti? | `data.launch` | Onayın etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kaydedilen başlatma onayı geçerliliğini korur. |
| Yalnızca yerel (native) gözlem farklı | `renew` | Omnitron, bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme (monitoring) yeni gözlemi alır. Kaydedilen başlatma değişmeden kalır. |

Başlatmanın kendi incelemesine ihtiyacı varsa bunu
`omnitron stack start sample dev --infrastructure preserve --dry-run` ile inceleyin.

Onaylamak için tam `data.digest` değerini
`omnitron stack revalidate sample dev --review <digest>` komutuna iletin. Bu işlem
konteynerleri yeniden inceler. Değiştirilmiş bir konteyner veya değişmiş sahip, yapılandırma
ya da ingress bağlaması onayı engeller. Hiçbir adım uygulamaları başlatmaz,
konteyner tedarik etmez, sürüm seçmez veya migrasyon çalıştırmaz.

### Yerel bir ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi (gateway) konteynerine sahip, çalışan ve bağımsız olarak sahiplenilen
bir yerel working-tree stack üzerinde bir yönetici, uygulamaları durdurmadan veya konteyneri
değiştirmeden iki farklı 40 karakterlik Git commit'i arasında değişen mevcut tek bir
`lua/*.lua` dosyasını (`0644` modu) inceleyip yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme her iki commit'i de yerel Git nesnelerinden okur; HEAD'in, Git
dizininin (index) ve canlı bağlanmış dosyaların `--to` ile eşleştiğini doğrular; dört salt okunur
ağ geçidi bağlamasını (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`) doğrular
ve 64 karakterlik bir SHA-256 `digest` ile birlikte `operation: "reload"` (veya önceden onaylanmış
bir yeniden yükleme yalnızca izleyici mutabakatı bekliyorsa `"adopt"`) döndürür.
`--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme OpenResty yapılandırmasını test eder, `~/.omnitron/gateway-reloads/<container-id>/checkout.json`
altına özel bir niyet makbuzu (intent receipt) kaydeder, tek bir `HUP` sinyali gönderir,
aynı ana süreç (master) altında yedek çalışanların (workers) hazır olmasını bekler ve kaydedilen
başlatma onayını yalnızca `launch` değeri `renew` olduğunda yeniler. Onay sırasında RPC onayı kaybolursa
CLI `outcome: "unknown"` ile sıfırdan farklı bir çıkış koduyla sonlanır ve otomatik olarak
yeniden denemez; başka bir işlem yapmadan önce stack'i inceleyin ve önizlemeyi tekrar çalıştırın.

Devre dışı bırakılmış bir yerel stack için, mevcut tamamlanmış `--keep-infrastructure` durdurmasıyla birlikte `--retained-stop <uuid>` kullanın (etkin bir altyapı izleyicisinin çalışmadığı soğuk bir ağ geçidi durdurması, `stack stop --keep-infrastructure --dry-run` içinde `coldGateway: true` ayarlar ve `retainedGatewaySha256` değerini kaydederek bağımsız envanter onayı ile açık bir `--review <digest>` gerektirir). `--revalidate` ve `--retained-stop` birbirini dışlar ve `--retained-stop` küçük harfli bir v4 UUID olmalıdır. Elde tutulan her konteyner kimliğini, başlangıç zamanını ve Lua özetini (hash) kontrol edin. `--review <digest>` eklerken aynı commit'leri ve durdurma UUID'sini koruyun. Önizleme ve onay `savedStart: null` ve `launch: "separate-review-required"` bildirir. Uygulamalar durdurulmuş halde kalır. Ağ geçidi makbuzu bir SDK, yedekleme veya veritabanı migrasyonu için yetki vermez.

### Korunan altyapı ile yeniden başlatma {#restart-with-preserved-infrastructure}

Elde tutulan bir sürüm için yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenen durdurmadan sonra, tam olarak o başlatma için döndürülen özeti (digest) kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması, sürüm kabulünü ve yerel (native) altyapı kanıtlarını yeniden kontrol eder.
Tedariki, kurulumu, migrasyonları, statik yüklemeleri ve ortam tedarikini atlar;
bir uyuşmazlık başlatmayı reddeder. Bir çalışma zamanı veya kurulu yol değişikliği
önceki özeti geçersiz kılabilir ve yeni bir inceleme gerektirebilir.

`stack stop --keep-infrastructure` kalıcı olarak koruma ilkesini seçer. Düz bir
başlatma veya otomatik başlatma, onu sessizce mutabakat (reconciliation) ile değiştiremez.
Açıkça belirtilen `--infrastructure reconcile`, ayrı olarak incelenen bir tedarik, kurulum ve
migrasyon işlemidir. Sorumluluk sınırı için bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console içinde **Stacks → Diagnose** altında görünür. JSON çıktısı
`checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred`
kapsamını içerir. Çıkış kodu `0`, muhtemelen planlanan oluşturma/indirmelerle birlikte ön koşul
kontrollerinin geçtiğini; `1`, engelleyicilerin bulunduğunu; `2` ise kanıtların eksik olduğunu
veya isteğin başarısız olduğunu gösterir. Başarılı bir ön koşul kontrolü, veritabanı
migrasyonlarını veya uygulama başlatılmasını garanti etmez. Herhangi bir tedarik veya migrasyon gerçekleştirilmez.

Yerel Docker kontrolleri; beyan edilen konteyner sahipliğini, belirtim değişikliklerini,
sağlığı, imaj ve adlandırılmış birim (named-volume) kullanılabilirliğini, bind mount'ları ve ana bilgisayar port çakışmalarını içerir.
Uzak hedef ana bilgisayar kontrolleri açıkça eksik kalır; `infra inspect` ve
`node check` tamamlayıcı kanıtlar sağlar. Proje yapılandırması, arka plan hizmetinin (daemon)
yüklenmiş yapılandırmasıdır; proje yapılandırma dosyalarını düzenledikten sonra onu yeniden yükleyin.

### Durdurulmuş bir stack'i incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Neyi belirler |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Nitelikli derleme makinesinde taşınabilir dağıtım bildirimlerini yakalar. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana bilgisayar yapılandırmasını ve birim özetlerini (digest) okur. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu bir özel yapılandırmayı tasdik eder ve Linux alıcısı üzerinde kısa ömürlü pasif bir kurulumu yetkilendirir. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini (ticket) kullanarak incelenen ana bilgisayar yapılandırmalarını kurar. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış (salted) parmak izlerini kullanarak verilen Monero mainnet alt adreslerini bir cüzdanla karşılaştırarak kontrol eder. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Durdurulmuş bir stack'in sürümünü ve alıcısını inceler. Döndürülen özeti `--review` seçeneğine iletmek bu yerleşimi kaydeder (başlatmaları `stack confirm-start --journal-run <ids...>` ile onaylayın). |

Bir yerleşim kararı hedefi belirler. Başlatmadan sonra çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch`, bir uygulama için kaynak gözlemini kontrol eder. Kaydını incelemek için `omnitron watch status <app>` komutunu (mevcut olduğunda `Source build <state> · attempt <N> · accepted <N|none>` çıktısını verir), süreç çalışırken onu bekletmek için `omnitron watch suspend <app>` komutunu ve gelecekteki değişiklikler için bu kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` komutunu kullanın.

Bu komutlar bir `[app]` argümanı alır. Uygulama belirtilmediğinde yönetilen **tüm** uygulamalar üzerinde çalışırlar.

`start`, `stop` ve `restart` yalnızca metin çıktısı üretir ve bir eylem başlatmadan önce `--json` ile `OMNITRON_OUTPUT=json` kullanımını reddeder. Ortaya çıkan uygulama durumunu yapılandırılmış olarak gözlemlemek için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Adı belirtilen bir uygulamayı çalışan arka plan hizmeti (daemon) üzerinden başlatır. Filo genelinde bir başlatma işlemi, durdurulmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçili uygulamaları durdurur. Zorla durdurma istemek için `--force` geçin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Adı belirtilen bir bootstrap uygulaması için denetlenen alt süreçleri sıralı olarak yeniden yükler; ilk alt süreç hatasında, kimlik değişikliğinde veya 30 saniyelik sağlık zaman aşımında durur. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam bir yeniden başlatma çağırır. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam uygulama adı kullanın. Mevcut bir uygulama, bir proje yeniden yüklemesinden sonra da dahil olmak üzere kayıtlı başlatma tanımını kullanır. İki yığın (stack) tarafından paylaşılan kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tutamaç (handle) eksik olduğunda, `start` ve `restart` eşleşen projesinden ve yığınından bir bildirimi kabul eder. Adı belirtilen bir başlatma daemon'a ulaşamazsa hatayla sonlanır. Daemon'ı `omnitron up` ile başlatmak, yapılandırılmış yığınlarını da başlatabilir. Yönetilen her uygulamayı hedeflemek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. Kullanılamayan daemon mesajı veya kopan bir bağlantı sonrasında körü körüne yeniden denemek yerine, gözlemlenen uygulama durumunu her zaman `omnitron list --json` ile doğrulayın. Açık bir daemon kapatma işlemi için `omnitron down` kullanın.

Adı belirtilen bir `stop` komutu mevcut süreç grubunu kontrol eder; etkin bir yığında uygulama dışlamasını kalıcı hale **getirmez**. Daha sonraki bir yığın başlatması veya önyükleme kurtarması bu uygulamayı yeniden başlatabilir. Başarılı bir durdurma alındısını, bir portun veya iş yükü kimliğinin yerine geçecek bir süreç için kullanılabilir kalacağının sözü olarak kullanmayın. `stack stop`, **tüm yığın** için kalıcı niyet kaydeder; kardeşleri etkin kalırken tek bir uygulamayı dışlamanın yerini tutmaz. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) daha alt düzeydeki çiti sağlar, ancak herkese açık uygulama bazlı yaşam döngüsü henüz bu garantiyi sunmaz.

## Bilgi {#information}

| Komut | Etki |
| ------- | ------ |
| `omnitron list` (`ls` takma adı) | Her uygulama için bir satır, ardından her topoloji süreci için bir satır |
| `omnitron status` | Daemon genelinde özet (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenmiş ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç yapılandırması yazar. Mevcut bir yapılandırmanın üzerine yazmak için onay veya açıkça `--force` gerekir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için çerçeve bildirimlerini ve yapılandırmayı önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` çıkış durumuyla sonlanır. Etkileşimsiz değiştirme için `--force` gerekir. Omnitron 0.4.15'ten itibaren `--automation`, `--database` ve `--service` yeni bir [proje başlangıcı](./projects.md#choose-a-project) için bağımsız yetenekler seçer. Mevcut çalışma alanları için [kayıt rehberini](./projects.md#bring-an-existing-project) izleyin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır, uygulamanın süreç topolojisindeki bir girdidir ve sütunlarından ikisi tek bir sayının ifade edemeyeceği bir bilgiyi aktarır.

Bir havuz girdisi — `instances > 1` bildiren bir girdi — birden fazla süreç çalıştırır ve satır bunlardan birinin PID'sini yazdırır; bu nedenle canlı çalışan (worker) sayısını da yazdırır: `transform (worker) ×2`. Bu sayı topolojinin bildirdiğinden saptığında sarı renkte `×1/2` olarak gösterilir; `doctor` aynı sapmayı bir bulgu olarak raporlar.

Bu satırın yeniden başlatmalarını sayan bir mekanizma olmadığında `RST`, `0` yerine `-` gösterir. Denetleyici (supervisor) her alt süreç için bir yeniden başlatma sayısı tutar ve bir havuz denetleyici alt süreci değildir; bu nedenle bir havuz satırı için doğru yanıt bunun izlenmediğidir. `0` göstermek "hiç yeniden başlatılmadı" ile "sayılmadı" durumlarının aynı görünmesine yol açardı.

`UPTIME`, uygulamanın değil, satırın PID'sini yazdırdığı sürecin çalışma süresidir. Bir haftadır ayakta olan bir uygulamanın altında bir saat önce yeniden başlatılan bir alt süreç bir saat olarak görünür.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Komut, Console **System** ile aynı sınırlı toplayıcıları kullanır. Adı belirtilen bir düğüm, kimliği doğrulanmış ağ örgüsü (mesh) üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, tamlığı ve eksiksiz anlık görüntüyü içerir. Toplayıcı bazındaki hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; kullanılamayan, bayat veya kısmi bir okumayı ya da çok ileride olan bir ana bilgisayar saatini gösterir. JSON yine de başarılı olan her ölçümü içerir.

Bir yığın başlatması da sonucunu JSON olarak sunar. `outcome: "confirmed"` durumu çalışan bir yığın, bildirilen her uygulamanın çevrimiçi olmasını ve eksik altyapı veya düğüm bulunmamasını gerektirir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. İletim zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Yerleşik (resident) kip, bağımsız sahip ve arka uç koruyucu (guardian) servisleri kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip arızası sınırları için [arka uç değiştirme](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri takip eder. Daemon'ın kendi günlüğünü okumak için `[app]` argümanını atlayın.

| Seçenek | Etki |
| ------ | ------ |
| `-f, --follow` | Yeni girdileri canlı akışla gösterir |
| `-n, --lines <N>` | Son N girdiyi gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için minimum önem düzeyi. Tam eşleşme için `unknown` veya uygulama tanımlı bir düzey kullanın. |
| `-g, --grep <pattern>` | Mesaj düzenli ifadesine (regex) göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışı olduğunda otomatik geri dönüş) |
| `--status` | Yerel yakalama, kalıcı kuyruk ve veritabanı işleme (commit) durumunu gösterir |
| `--node <name-or-id>` | Kayıtlı bir uzak düğümden çoğaltılmış kayıtları okur; hiçbir zaman yerel dosyalara geri dönmez |

Üretim tanılama işlemleri için tam uygulama tutamacını (handle) kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik önekini çözümler ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file` birbirini dışlar. Yerel makine için `--node` seçeneğini atlayın. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Süreç başına canlı durumu, CPU'yu, RSS belleğini ve yeniden başlatma sayılarını gösteren etkileşimli terminal panosu. Çıkmak için `q` tuşuna basın; `--json` seçeneğini reddeder.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden alınan bileşik daemon ve uygulama sağlık raporu. Tam daemon özeti için `[app]` argümanını atlayın; `--json` destekler ve genel durum bozulmuş (degraded) veya sağlıksız (unhealthy) olduğunda sıfırdan farklı bir çıkış koduyla sonlanır.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Mevcut CPU, bellek, gecikme, RPC sayaçları ve metrik depolama onayının (`storage.status`) anlık görüntüsü. `--json` destekler.

| Seçenek | Etki |
| --- | --- |
| `--local-postgres-waits` | Yerel kontrol düzlemi PostgreSQL profilini kullanarak toplu beklemeleri, tablo sayaçlarını, tüm veritabanı `databaseBytes` değerini, ilişki boyutlarını (`metrics_samples`, `logs`, `sync_ingested`) ve `metrics_samples` dizin boyutlarını/taramalarını inceler |

### `omnitron telemetry reset` {#telemetry-reset}

Yöneticiler metrikleri ve operasyonel günlükleri CLI veya Console üzerinden ayrı ayrı sıfırlayabilir.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Yöneticiler seçilen geçmişin boyutunu `--dry-run` (varsayılan) ile önizleyebilir. `--scope` parametresi `metrics`, `logs` veya `both` değerlerini kabul eder. `--review` ve `--receipt` küçük harfli bir v4 UUID gerektirir ve birbirleriyle ya da `--dry-run` ile birlikte kullanılamaz; yinelenen `--scope`, `--review` veya `--receipt` bayrakları ve fazladan konumsal argümanlar reddedilir. Sıfırlama işlemi, denetleyicinin PostgreSQL veritabanındaki (`public.metrics_samples` ve/veya `public.logs`) tüm uygulamalar için bu geçmişi senkronize edilmiş kopyalar da dahil olmak üzere kalıcı olarak siler. Denetim kayıtları, senkronizasyon alındıları, günlük dosyaları, yedekler ve uzak veritabanları bozulmadan kalır. Sıfırlamadan sonra kuyruğa alınmış veya yeni girdiler görünebilir.

İki dakika içinde aynı oturum ve kapsamda `--review <uuid>` ile bir kez onaylayın. Başlatma öncesi doğrulama hataları `outcome: "not-started"` bildirir. Onay yanıtı kaybolursa CLI `1` çıkış durumuyla sonlanır ve `{ scope, outcome: "unknown", receiptCommand }` döndürür; sıfırlamayı tekrarlamak yerine aynı kapsamla `--receipt <uuid>` seçeneğini inceleyin.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, beyan edilen hazırlık durumunu (readiness) ve HTTP/TCP erişilebilirliğini denetler. Canlı bir süreç veya HTTP 200 yanıtı, başarısız olmuş bir uygulama denetimini geçersiz kılamaz. Uygulama adı verilmediğinde her yerel uygulamayı ve beyan edilen yığın altyapısını kapsar.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` kullanın. Herhangi bir denetim bozulmuş veya sağlıksız olduğunda hem insan tarafından okunabilir kip hem de JSON kipi 1 çıkış durumuyla sonlanır; JSON çıktısı tekil denetimleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Kayıt defterinde henüz izlenmeyen Omnitron tarafından yönetilen süreçleri ve kapsayıcıları ortaya çıkarmak için `OmnitronDiscovery.scanAll` aracılığıyla yerel Docker kapsayıcılarını ve kayıtlı SSH ana bilgisayarlarını tarar. Mevcut bir filoyu sisteme dahil ederken kullanışlıdır.

## Ölçekleme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında beyan edilmiş bir süreç havuzunu yeniden boyutlandırır. Süreç adı zorunludur; klasik uygulamalar ve tekil (singleton) süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tam sayı (safe integer) olmalıdır. Sabit bir havuz, 1 ile yapılandırılmış `maxInstances` değeri (maksimum yapılandırılmadığında beyan edilen boyut) arasındaki değerleri kabul eder. Otomatik bir havuz, beyan edilen başlangıç boyutunu minimum olarak korur ve yapılandırılmış maksimum değerini ya da bu değer belirtilmediğinde başlangıç boyutunun dört katını kullanır.

Bu işlem yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını yeniden yazmaz; yeniden başlatma beyan edilen boyutu geri yükler ve otomatik ölçekleme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını bildirir. Aracılar (agents) için `omnitron --json scale <app> <count> --process <name>` isteği, gözlemi ve `lifetime: "until-restart"` alanını döndürür. Gönderilen bir istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa, yeniden denemeden önce o havuzu inceleyin.

Sahip (owner), `processPoolResize@1` yeteneğini duyurmalıdır. Daha eski bir sahip, uygulamayı değiştirmeden isteği reddeder. Yalnızca arka ucu güncellemek bu yeteneği çalışan bir sahibe eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulum üzerinde tek bir tarama yapar; sorunları, onları tanımlayan kanıtlarla ve düzelten komutla birlikte raporlar.

Daemon üzerinden değil doğrudan veritabanını okur; çünkü şeması kaybolmuş bir daemon bile RPC çağrılarına sorunsuz yanıt vermeye devam eder.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar; dolayısıyla bu tablo çıktıda kullanılan listeyle birebir aynıdır:

| Alan | Neleri inceler |
| ---- | ---------------- |
| `daemon` | Yanıt verip vermediği, yanıt hızı, yakın zamanda yeniden başlatılıp başlatılmadığı ve metrik toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ve alt süreçleri ile beyan ettikleri portlara karşılık yanıt verdikleri portlar |
| `disk` | Örnek dosya sistemindeki boş alan ve Linux RAID veya NVMe sağlığı. [Bir depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerleri, yerel yoklama güncelliği (`infra.health-probe`), depolama/MinIO kapasite marjları (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), yayımlanan portlar ve yığından ayrılmış konteynerler |
| `db` | Erişilebilirlik, daemon'ın ihtiyaç duyduğu tablolar, bekleyen migrasyonlar ile `public.logs` ve `public.metrics_samples` tablolarındaki boyut/şişme (en eski satır yaşı ve `omnitron telemetry reset --scope <metrics\|logs> --dry-run` önizleme yönlendirmesi dahil) |
| `build` | Derleme çıktısından daha yeni kaynak dosyalar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski bir daemon |
| `webapp` | Konsolun sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşamadığı |
| `logs` | Günün hatalarına tek bir mesajın hakim olması; tek bir mesaj öne çıkmazken tekrarların baskın olması; satırların iki kez saklanması; bir işlemin sınırsız biçimde yeniden denenmesi |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek ölçümünün ulaşıp ulaşmadığı |
| `project` | Daemon yerine doğrudan dosyadan okunan, kayıtlı her projenin yapılandırması |
| `auth` | Kimlik bilgisi olmadan yanıt veren RPC yöntemleri ve daemon'ın bu ana makine dışından erişilebilir olup olmadığı |
| `doctor` | Kendi hatası nedeniyle başarısız olan bir kontrol; böylece hiçbir boşluk sessiz kalmaz |

| Seçenek | Etki |
| ------ | ------ |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |
| `--volumes-only` | Bağlı birimleri isteğe bağlı olarak inceler (soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplanır, `capacityVaries` durumunu algılar) |
| `--compare-volumes <file>` | Mevcut bağlı birim gözlemlerini kaydedilmiş bir `--volumes-only` JSON anlık görüntüsüyle karşılaştırır |

Herhangi bir bulgunun önem derecesi `error` olduğunda çıkış kodu `1` olur; bu sayede bir CI kapısı olarak kullanılabilir.

**"Sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir kontrol, çalışıp hiçbir şey bulamayan bir kontrolden ayrı raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı kendisiyle birlikte beş kontrolü, yanıt vermeyen bir daemon ise yedi kontrolü devre dışı bırakır. O bölüm olmasaydı sessiz bir boşluk ile temiz bir sonuç birebir aynı şekilde yazdırılırdı; oysa bunlar operatörü birbirine zıt yönlere işaret eder.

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

`ok` "hiçbir şey bulunamadı"; `complete` ise "her şeye bakıldı" anlamına gelir. Yalnızca `ok` değerini okuyan bir kapı, sağlıklı bir kurulumu incelenmemiş bir kurulumdan ayırt edemez.

Bulgular kararlı bir `id` taşır — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` gibi. Bir `skipped` girdisi, kontrolün bildireceği kimliği veya birden fazla bulgu bildiren kontrollerde `prefix.*` biçimini adlandırır.

`project.config-unloadable` bulgusunu ihtiyaç duymadan önce bilmekte fayda vardır: daemon, yükleyemediği bir yapılandırmayla hiç uygulama olmadan başlamak yerine başlamayı reddeder; dolayısıyla bu bulgu, söz konusu projenin dizininde başarısız olan bir `omnitron up` komutunun size söyleyeceği şeyin aynısıdır. Kontrol, daemon'a sormak yerine doğrudan dosyaları okur; çünkü saatler önce yüklediği bir yapılandırmayı tutan daemon, dosyanın o zamandan beri düzenlenip düzenlenmediğini size söyleyemez.

### `omnitron storage roots` {#omnitron-storage-roots}

İsteğe bağlı denetleyici depolama toplu rezervasyonları için örneğe yerel dosya sistemi kimliklerini (`device` + `inode`) önizleyin veya kaydedin (`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden beslenebilir):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Doğrudan yerel ana makineyi hedeflemek için `--native` ekleyin. Sanal köklerin yapılandırıldığı yönetilen bir birincil daemon üzerinde bu kökler [denetleyici metrikleri rezerv korumasını](./observability.md#virtual-host-reserve-protection) da etkinleştirir. Bkz. [Depolama kökleri ve toplu rezervasyonlar](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derin tanılama — dışa açılan servisler, bellek dağılımı, bekleyen istekler.

| Seçenek | Etki |
| ------ | ------ |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafiğini oluşturur |
| `--format <mermaid|dot|json>` | Grafik biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafiği tek bir token ve kapanışıyla sınırlar |
| `--direction <ancestors|descendants|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulama üzerinde bir RPC yöntemi çağırın:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON gibi göründüklerinde JSON, aksi durumda dize olarak ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulama için çözümlenmiş ortam değişkenlerini (proje, yığın ve uygulama bazlı geçersiz kılmalar birleştirildikten sonra) gizli değerler varsayılan olarak sansürlenmiş biçimde gösterir. `--json` destekler.

| Seçenek | Etki |
| --- | --- |
| `--reveal` | Gizli değerleri açık metin olarak gösterir (yalnızca `admin`; `OmnitronDaemon.revealEnv` çağrısı yapar ve denetim izine bir kayıt ekler) |

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç kontrollerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Bir uzak düğüm kaydeder (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı kaldırır |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias\|uuid> [--health]` | Takma ad veya tam kayıtlı düğüm UUID'sine göre çalışan rolleri, sahip gözlemlerini ve uygulama süreçlerini inceler (sınırlı hata kodlarıyla güncel daemon/uygulama sağlığını dahil etmek için `--health` geçirin) |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde toplu işlem yapar.

| Komut | Etki |
| ------- | ------ |
| `omnitron fleet status` | Filo genelindeki durum |
| `omnitron fleet health` | Filo genelindeki sağlık durumu |
| `omnitron fleet metrics` | Filo genelinde toplulaştırılmış metrikler |
| `omnitron fleet list` | Filo üyelerini nabız güncelliği ve etkin yerleştirme kilidi revizyonlarıyla listeler |
| `omnitron fleet drain <member-id> [--apply]` | Tam uç nokta yerleştirme kilidini önizler (varsayılan) veya uygular; çalışan süreçler ayakta kalır |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Üyenin nabzı güncel (`<= 30s`) ve revizyonu eşleşiyorsa bir yerleştirme kilidini önizler veya temizler |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Çevrimdışı bir üye üzerindeki yerleştirme kilidini önizler veya temizler ve üyeyi çevrimdışı olarak işaretler (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Daha önce yayımlanmış yerel bir statik varlık havuzunu sabitlenmiş istek ve alındı baytlarına karşı doğrular |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | İş yüklerini durdurmadan doğrudan bir Linux sistem geçişini gözlemler |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Bir Linux sistem geçişini yönetir veya inceler (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Kayıtlı bir Linux sistemi için [dağıtım ve geçiş](./cluster.md#linux-system-delivery) adımlarını izleyin.
Uygulama varlıkları için [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway) bölümüne bakın.

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ------- | ------ |
| `omnitron cluster status` | Onaylanmış yetki, neden, kira güncelliği, epoch ve alıcıya göre sınırlandırılmış işlemler. `--json` destekler |
| `omnitron cluster step-down` | Yönetici olarak mevcut kirayı serbest bırakır |

Küme işlemleri için daemon yapılandırmasında `cluster.enabled: true` ayarının bulunması gerekir.

## Gizli veriler (durağan halde şifreli) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ------- | ------ |
| `omnitron secret set <key>` | Gizli terminal girişi veya stdin kullanarak bir gizli veri kaydeder |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girişi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli veriyi okur |
| `omnitron secret list` | Tüm anahtarları listeler (değerler gizlidir) |
| `omnitron secret delete <key>` | Bir gizli veriyi siler |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [Sınırlı JSON-RPC sağlık kontrolleri](./infrastructure.md#bounded-jsonrpc-probes) için tek bir kasa JSON gizli verisinden `{ "user", "password" }` `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` dosyasını (`0700` içinde `0600`) atomik olarak oluşturur veya döndürür |

`secret sync-probe-netrc`, seçili etkin yerel denetleyiciye bağlanır, tek bir kasa okuması gerçekleştirir, `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) ve yazdırılabilir ASCII kimlik bilgisi belirteçlerini doğrular (`"`, `#`, `\` ve `user` içinde `:` karakterlerini reddeder), eşzamanlı yazıcıları `0700` izinli bir `.{name}.pending` hazırlık dizini üzerinden sıraya koyar, dosyaya ve üst dizine `fsync` uygular ve `health.netrc` dosyasını atomik olarak yerine yeniden adlandırır. Sembolik bağlantıları, sabit bağlantıları, yönetilmeyen dosyaları, hatalı izin/UID değerlerini veya 4096 bayttan büyük boyutları reddeder; kesintiye uğrayan bir yazıcı, operatör çıkışı doğrulayıp hazırlık dizinini temizleyene kadar yeni eşitlemeleri engelleyen `.{name}.pending` bırakır. Dosyayı doğrudan bağlamak yerine üst dizini konteynere salt okunur olarak bağlayın.

Daemon, şifrelenmiş bir zarfı SQLite durum deposunda saklar; eski `~/.omnitron/secrets.enc` dosyası yalnızca geçmişe dönük bir geçiş kaynağıdır. Çalışan bir daemon kasa yazma işlemlerinin sahibidir. Reddedilen bir RPC yazma işlemi hiçbir zaman dosyaları değiştirmeye geri düşmez.

Değeri terminalde yankısız girmek için boş bırakın veya stdin üzerinden güvenli bir kaynaktan besleyin. Girdi 64 KiB ile sınırlıdır; sondaki tek bir LF veya CRLF kaldırılır. Boş girdi ve çakışan konumsal/`--stdin` kaynakları reddedilir. Konumsal değerler uyumlu olmaya devam eder, ancak kabuk geçmişi ve süreç argümanları bunları açığa çıkarabileceği için bir uyarı verir. `secret get` değeri kasıtlı olarak yazdırır; yalnızca bu çıktı amaçlandığında kullanın.

Proje yapılandırmasında referansları kullanın; örneğin `settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referanslar değeri hangi uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak dosyalara, önyüz paketlerine veya komut argümanlarına koymayın. Durağan halde şifreleme; kasa parolasını, durum yedeklerini ve ana makine hesabını koruma gereksinimini ortadan kaldırmaz.

Uzak dağıtım, kimlik bilgilerini komut argümanlarına gömmek yerine çözümlenmiş yapılandırmayı ve migrasyon ortamını Xec'in SSH stdin kanalı üzerinden gönderir. Mevcut dağıtım kirası bu işlemleri sınırlandırmaya devam eder. Uygulamaların denetleyiciden bağımsız olarak yeniden başlatılabilmesi için düğüm yapılandırması özel dosyalarda (0600) somutlaştırılır; o ana makinenin bir yöneticisi bu dosyayı okuyabilir. Migrasyon çıktısı ortak tanılama sansürleyicisini kullanır, ancak uygulamaların kendilerinin de gizli değerleri yazdırmaktan kaçınması gerekir. Başarısız veya kesintiye uğramış migrasyonlar otomatik olarak yeniden denenmez: tekrar çalıştırıp çalıştırmayacağınıza karar vermeden önce günlük defterini inceleyin.

## Dağıtım {#deployment}

### Proje dağıtımı — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]`, ya kayıtlı tek adımlı bir dağıtım
ardışık düzenini (`OMNITRON_DEPLOYMENT_TARGET` ile karşılaştırılarak denetlenir — bkz.
[Dağıtım makbuzunu doğrulama](./releases.md#deployment-target)) ya da yerel,
gözden geçirilmiş, değişmez bir sürüm değişimini yürütür:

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

Oluşturulmuş bir sürümü doğrudan
`omnitron stack start <project> <stack> --release <id>` komutuyla da dağıtabilir veya geri alabilirsiniz. Önceki bir sürüme dönüş, önceki kimlik ile aynı gözden geçirilmiş iş akışını kullanır. Yerel bir yığın (stack) için bkz. [Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack).

`omnitron deploy app` ve `omnitron rollback`, korunan ret komutlarıdır:
önceki uygulama bazlı yolları ne istenen bir sürümü kurabildiği ne de daha önceki bir yapıyı (artifact) geri yükleyebildiği için uygulamaları değiştirmeden sıfır olmayan bir çıkış koduyla sonlanırlar. İlgili RPC mutasyonları da veritabanı veya işlem değişikliklerinden önce talebi reddeder.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapısını (artifact) dağıtmadan veya başlatmadan derler. Kaynak commit'leri, bildirimleri (manifest) ve kapıları (gate) içeren bir sürüm derlemek için `omnitron release build` kullanın.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Bu makinedeki tüm Tor konteynerleri için Tor gizli servis onion adreslerini gösterir
veya kapsamı tek bir `[project]` ve `[stack]` ile daraltır. Genel `--json` seçeneğini destekler.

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
| `omnitron infra up` | Tüm altyapı servislerini sağlar ve başlatır |
| `omnitron infra down` | Mevcut tekil (standalone) yapılandırmanın sahip olduğu konteynerleri kaldırır ve birimlerini (volume) korur. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana bilgisayarı inceler veya kayıtlı bir yığını çözümleyerek yerel konteynerlerini ya da uzak düğüm başına gözlemlerini gösterir. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini (log) görüntüler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya SQL komutunu bir kez çalıştırır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçilen veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` ile kayıtlı yığın sahibi (`OmnitronProject`) üzerinden taşıma (migration) işlemlerini gözden geçirir (`--dry-run`), yürütür (`--keep-infrastructure` ile uygulamalar durdurulduktan sonra `--review` + `--request-id`) veya denetler (`--status`); program başına defterlerle hazırlanmış yerel sürüm taşımaları için `--release <id> --ledger <file>` ekleyin. Tekil (standalone) bir ekosistemde `--stack` olmadan, çalışma alanı `pnpm run migrate` betiklerini bağımlılık sırasına göre çalıştırır. Bkz. [Veritabanı taşımaları](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahip olunan konteynerleri mevcut birimlerini (volume) kullanarak yeniden oluşturur. |

Doğrudan altyapı mutasyonları tekil (standalone) bir kurulum gerektirir. Adlandırılmış yığınlar tanımlayan projelerde konteynerleri sağlamak veya kaldırmak için proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü üzerinden kabul gerektirir. Doğrudan konteyner işlemleri sahipliği doğrular ve kaldırmadan önce gözlemlenen Docker kimliğini kullanır.

## Ardışık Düzenler (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafiğini çevrimdışı doğrular |
| `omnitron pipeline list` | Tüm ardışık düzenleri (pipeline) listeler |
| `omnitron pipeline show <id>` | Tek bir tanımı ve mevcut revizyonunu inceler |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturur veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştirir |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Kararlı ve gözden geçirilmiş bir isteği yürütmeden kalıcı olarak kaydeder |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Hazırlanmış bir isteği bir kez sahiplenir ve başlatır |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tamamlanan işi yeniden oynatmadan gözden geçirilmiş bir denetim noktasından (checkpoint) devam eder |
| `omnitron pipeline reconcile <runId>` | Yeni iş dağıtmadan uzak başlatma makbuzlarını inceler |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Mevcut revizyonu okur ve yürütülmek üzere gönderir |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Adımları, denemeleri, durumu, korunan çıktıyı ve isteğe bağlı kabuk makbuzu doğrulamasını inceler |
| `omnitron pipeline cancel <runId>` | İptal talebinde bulunur ve sahip olunan yürütmenin sonlanmasını bekler |

Tüm ardışık düzen RPC yöntemleri `admin` yetkisi gerektirir. Parametreler kaynak ikamesi (substitution) değil, veridir. Başarısız, iptal edilmiş ve kesintiye uğramış çalıştırmalar sıfır olmayan bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışı için bkz. [Xec otomasyonu](./automation.md).

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Tek bir veritabanını veya argüman verilmezse yerel olarak sağlanmış her yığın veritabanını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Tek bir kovanın mevcut nesne içeriklerini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Bir yığının onion kimliğini yakalar |
| `omnitron backup full` | Bu ana bilgisayardaki yığın veritabanlarını, bildirilen MinIO kovalarını, Tor anahtarlarını ve daemon durumunu tarar |
| `omnitron backup list` | Yedeklemeleri kimlik, yığın, hedef ve kova bilgileriyle listeler |
| `omnitron backup restore <id>` | Kaydedilen kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Tek bir veritabanı, `all` veritabanları veya `full` geçiş için zamanlama oluşturur |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, son sonuçlarını ve bir sonraki çalışma zamanını gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Yinelenen bir `all` veya `full` geçişinden tek bir yerel veritabanını hariç tutmak için, zamanlamanın sahibi olan daemon üzerinde bir [zamanlanmış veritabanı hariç tutması](./configuration.md#scheduled-database-exclusions) yapılandırın. `omnitron backup schedules` yalnızca manuel yedekleme için kullanılabilen veritabanlarını belirtir. JSON çıktısı, yüklenen `scheduledDatabaseExclusions` yapılandırmasını ve her geçişin `excludedDatabases` listesini içerir. Manuel olarak çalıştırılan `omnitron backup create catalog/dev/cache` komutu seçilen veritabanını yakalamaya devam eder.

Kaynak yedeklemeleri için proje ve yığını açıkça belirtin. Uygulama yazıcıları durdurulmuşken korunan altyapı adreslenebilir kalır. Daemon, konteyner sahipliğini doğrular ve değişmez kimliğini kullanır. Arşiv dizini projeyi, yığını ve kovayı kaydeder; geri yükleme işlemi başka bir yığın seçmek yerine kullanılamayan bir kaynağı reddeder. Kaynak üst verisi olmayan eski arşivler tam olarak bir adet uygun yerel hedef gerektirir. Eski nesne arşivleri `storage` kovasına işaret eder.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme işlemleri yönetici yetkisi gerektirir. CLI ve Console istemcileri `OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`, `{ project, stack, kind: 'storage-objects', bucket }` veya `{ project, stack, kind: 'tor-keys' }` biçimini kabul eder.

`full` geçişi, bildirilmemiş kova envanterleri ve hatalar dahil olmak üzere her hedefi bağımsız olarak raporlar. İsteği alan daemon üzerinde sağlanmış kaynakları kapsar; uzak daemon'larla otomatik olarak iletişim kurmaz. MinIO kova envanteri, yığının bildirilen `buckets` tanımından gelir. Açık artifakt yakalama komutu, aynı sağlanmış servis üzerindeki başka bir kovayı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılık ile paylaşılan yedekleme boru hattı üzerinden aktarılır. Her işlemin kendine ait özel bir kimlik bilgisi dizini vardır; kimlik bilgileri ana bilgisayar komut argümanlarında görünmez. Bir anlık görüntü yalnızca aktarım ve arşiv doğrulamasından sonra yayınlanır. Kopyalama sırasındaki envanter değişiklikleri, desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde çakışan adlar açık bir hataya neden olur.

Bu nesne arşivleri yalnızca mevcut baytları korur; S3 sürüm geçmişini, ilkeleri, nesne üst verilerini veya etiketleri korumaz. Tam geçiş, servisler genelinde atomik bir anlık görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları durdurun. Geri yükleme işlemi arşivlenen anahtarların üzerine yazar, diğer anahtarları olduğu gibi bırakır ve mevcut bir kova gerektirir. Geri yükleme kesintiye uğrarsa, yazıcıları yeniden başlatmadan önce hedefi mutabık kılın.

Veritabanı dökümleri, yerel işlem, sıkıştırma, dosya yazma ve yayınlama için özel bir hazırlık dosyası ve tek bir son teslim süresi kullanır. Varsayılan veritabanı aktarım bütçesi, döküm veya geri yükleme başına 30 dakikadır. Bunu [veritabanı yedekleme ilkesi](./configuration.md#database-backup-policy) bölümünde açıklandığı gibi her daemon üzerinde yapılandırın. Hedef yalnızca yeni olarak oluşturulur; mevcut bir dosyanın üzerine asla yazılmaz. Başarılı bir yayınlama onaylanmadan önce dosya içerikleri ve bulunduğu dizin senkronize edilir. Yayınlama veya dizinleme doğrulanamazsa, tamamlanmış hedef korunur ve hata mesajı dosyayı ile belirsizliği belirtir. İşlemi tekrarlamadan önce o yolu ve yedekleme dizinini inceleyin.

Geçmiş `.meta.json` kayıtları yalnızca SQLite dizini aynı kimliği ve üst veriyi kalıcı olarak doğruladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt veya başarısız dosya kaldırma işlemi, daha sonra yeniden denemek üzere kaynağı korur. Bu, dizini korur; bir arşivin uygulamasının verilerini geri yükleyebileceğini doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş yakalama geçişi sıfır olmayan bir CLI çıkış kodu döndürür. Geri yükleme ve zamanlama değişiklikleri olumlu bir onay gerektirir. Okuma komutları, eksik tanılama verisini boş bir dizinden ayırt eder ve hiç yedekleme veya zamanlama olmadığında bile kapsanmamış yığınları göstermeye devam eder. Önceden başarısız olmuş zamanlanmış bir geçiş, aksi durumda başarılı olan bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında etkin veritabanı aktarım bütçesini ve `databaseFreshness` bilgisini (`source: 'postgres-index'`; envantere alınmış yerel PostgreSQL veritabanlarını `withinSchedule`, `overdue`, `missing`, `unscheduled`, `excluded`, `unconfirmed` olarak ayırır, ayrıca `omnitron backup list` içinde de yer alan `unreachableStacks` ve `inventoryIncomplete` alanlarını içerir) raporlar; `--json` aynı tanılama verilerini döndürür. Süresi dolan bir bütçe başarısız bir işlemdir, asla başarılı bir kısmi yedekleme değildir. PostgreSQL geri yüklemeleri kişisel `psql` başlangıç dosyalarını yoksayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de zaman aşımı hedefe zaten uygulanmış ifadeleri geri alır: geri yükleme tek bir işlem değildir. Yeniden geri yükleme yapmaya veya başka bir yolla kurtarmaya karar vermeden önce yazıcıları durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin sonlanması, konteyner içindeki komutun durduğunu kanıtlamaz. Boru hattı, sonlandırma iddiasında bulunmak yerine çözümlenmemiş temizliği raporlar. Veritabanı bütçesi bu daemon üzerindeki her PostgreSQL dökümü veya geri yüklemesi için geçerlidir; S3 aktarımları ve Tor arşivlerinin ayrı sınırları vardır. Veritabanı bazında geçersiz kılmalar ve doğrulanmış konteyner içi exec sonlandırması uygulanmamıştır.

### Tek bir işlemi inceleme ve mutabık kılma {#backup-operation-recovery}

**Omnitron 0.4.13'ten itibaren kullanılabilir.** Bu komutlar mevcut `OmnitronBackups` işlem sözleşmesini dışa açar. Denetleyici ile aynı makbuzları kullanırlar; ayrı bir CLI iş kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations`, tamamlanmamış yedekleme ve geri yükleme denemelerini listeler. Tam bir UUID verildiğinde, sonlanma geçmişi dahil olmak üzere o denemeyi okur. İnceleme salt okunurdur. İptal ve mutabakat işlemleri bir yönetici ve incelenen tam revizyon numarasını gerektirir. Eski bir revizyon, daha yeni bir revizyon alıp eylemi tekrarlamadan başarısız olur.

`reconcile`, aynı yürütmeyi gözlemler; hiçbir zaman bir dökümü veya geri yüklemeyi tekrarlamaz. `cancel`, yürütme sahibinden o denemeyi durdurmasını ister ve sınırlı süreli onayını bekler. Başarılı bir mutabakat **başarısız** bir yedekleme döndürebilir: bu, bir arşivin oluşturulduğu değil, durdurulmuş yürütmenin doğrulandığı anlamına gelir. Tamamlanmamış veya bilinmeyen bir sonuç sıfır olmayan bir çıkış kodu ve JSON hatası içinde tam makbuz ile birlikte `BACKUP_OUTCOME_UNCONFIRMED` döndürür. İncelenmemiş bir deneme kaynak sahipliğini korur. Her iki komut da tamamlanmamış bir arşivi onaylamaz veya oluşturulması onaylanmamış bir konteyner kimliği uydurmaz.

`982499fb` ile derlenmiş bir arka uçta, süresi dolan bir veritabanı aktarımı `BACKUP_DEADLINE_EXCEEDED` kodunu taşır. Harekete geçmeden önce `state` değerini okuyun. `failed` makbuzu yürütmenin sona erdiğini doğrular. `unknown` makbuzu, son teslim süresinin dolduğu ve yürütmenin hâlâ mutabakat gerektirdiği anlamına gelir. İşlem UUID'si, makbuzu aktarım aşaması ve arşiv bayt sayısı ile daemon tanılamasına bağlar. Daha eski derlemelerde, bir makbuz yalnızca `BACKUP_FAILED` bildirdiğinde eşleşen zamanlanmış geçişi veya daemon hatasını kontrol edin.

### Bilinmeyen bir yedeklemeyi inceleme {#backup-unknown-review}

**Omnitron 0.4.13'ten itibaren kullanılabilir.** Yürütücü mutabakatı bir veritabanı yedeklemesinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı olduğunu, başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeklemeye izin vermek için `omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut; kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve incelenen revizyonu orijinal makbuza kaydeder. Durumu `unknown` olarak kalır; tamamlanma kanıtı veya onaylanmış bir arşiv yoktur. Mevcut arşivler ve çözümlenmemiş hazırlık dosyaları bozulmadan kalır. Eski işlem kimliği yeniden çalıştırılamaz. **Yeni** bir yedekleme kimliği veritabanını sahiplenebilir; ancak yerel mutabakat eski yürütmenin durduğunu veya mevcut olmadığını doğrulayana kadar o kaynak üzerindeki geri yükleme ve diğer etkiler engellenmiş olarak kalır. Denetleyici, denemenin sahibi olmaya devam ederken veya bir çalışma zamanı devri hazırlarken incelemeyi reddeder. `backup operations` incelenmiş bilinmeyen denemeleri göstermeye devam eder.

Sıfır çıkış kodu yalnızca incelemenin kaydedildiğini doğrular. Kesintiye uğramış bir yanıttan sonra, kararı daha yeni bir revizyonla tekrarlamak yerine orijinal makbuzu inceleyin. İptal ve mutabakat kendi sonuç denetimlerini korur.

Bu RPC'den önceki bir denetleyici için `--offline`, aynı işlem günlüğünü kullanır. Tüm yönetilen servislerin normal yaşam döngüsü üzerinden durdurulmasını, kayıtlı sahibin temiz kapanış ve yerel süreç kanıtını ve yedekleme incelemesini destekleyen seçili bir çalışma zamanını gerektirir. Komut servisleri kendisi **durdurmaz**. Bu yoldan önce bakım penceresini ve geri alma planını hazırlayın; normal çevrimiçi komut, yetkin bir denetleyicide kapatma gerektirmez.

Bir inceleme kaydedildikten sonra çalışma zamanı seçimi, arka uç değişimi ve kurtarma işlemleri; geçmişini ve geri yükleme kısıtlamasını koruyamayan bir denetleyiciyi reddeder. Uygulama sürümleri veya yürütme sahibi önceki sürümlerine dönse bile, geri alma işlemi uyumlu bir arka ucu korumalıdır. Bu bir kabul kararıdır, eksik yürütme makbuzunun onarımı değildir.

Zamanlamalar daemon yeniden başlatmalarında kalıcıdır; daemon kapalıyken çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama işlemleri arka uç devrini engeller. Hazırlık aşaması zamanlama kabulünü duraklatır ve iptal edilen bir devir kalıcı zamanlamaları yeniden etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de sınırlar. Arşiv kaldırma eşzamansızdır; bu nedenle büyük dosya silme işlemleri RPC'yi veya yaşam sinyallerini durdurmaz. Tek bir arşivin geri yüklenmesi ve silinmesi sıralı olarak yürütülür; bağımsız arşivler bağımsız kalır. Bir silme işlemi yalnızca dosyaları ve dizin girdisi kaldırıldıktan sonra onaylanır. Hata durumunda, yeniden denemeden önce bildirilen kimliği inceleyin: dizin tamamlanmamış temizliği korurken dosyalar zaten silinmiş olabilir. Listeleme işlemi bu silmeyi hiçbir zaman örtük olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir dağıtımı ölçekler |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel / sanal makineleri kaydedin. `remote daemons` kavramından farklıdır — düğümler, bir daemon çalıştırabilen veya çalıştırmayabilen SSH hedefleridir.

| Komut | Etki |
| ----- | ---- |
| `omnitron node list` (kısayol `ls`) | Kayıtlı düğümler ve son gözlemlenen bağlantı durumu. `--json`, `data.nodes` içinde tam kimlikleri döndürür. |
| `omnitron node add ...` | Bir düğüm kaydeder (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü günceller |
| `omnitron node remove <id>` (kısayol `rm`) | Bir düğümü kaldırır |
| `omnitron node check [id]` | Bağlantı kontrolü (belirtilmezse tüm düğümler) |
| `omnitron node ssh-keys` | `~/.ssh/` altındaki kullanılabilir SSH anahtarlarını listeler |
| `omnitron node reconcile <node>` | Doğrulanmamış geçmiş metrikleri inceler; yalnızca yönetici |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir worker'dan [işaretlenmiş bir test olayı](./observability.md#alert-drill) kuyruğa alır ve doğrular. Yönetici yetkisi gerektirir. |

Filo otomasyonu için `omnitron --json node list` kullanın. Her düğüm tam kimliğini, uç noktalarını, çalışma zamanını (runtime), etiketlerini ve en son durumunu içerir. `null` durum, denetleyicinin (controller) henüz bir gözlemi olmadığı anlamına gelir. Aynı komut daha eski denetleyicilerle de çalışır.

Ham düğüm kontrolü (node-check) sonuçlarını yorumlayan tarayıcı ve CLI araçları `@omnitron-dev/omnitron/node-check` modülünden `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED` değerlerini ve `OmnitronCheck` / `OmnitronFinding` tiplerini içe aktarabilir. Her gözlemi `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` sınıflarından birine ayırır; böylece SSH zaman aşımları veya bozuk çıktılar hiçbir zaman yanlışlıkla `not-installed` ya da `not-running` olarak okunmaz.

SSH anahtarı kimlik doğrulaması için düğüm kaydı bir dosya referansı veya şifrelenmiş bir özel anahtar saklar. Bir düğümü okurken veya düzenlerken satır içi (inline) bir anahtar için **Keep stored key** seçeneği gösterilir. Bir düğümün ana bilgisayarını (host), portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlangıç sırasında kasaya (vault) taşınır. Kasa kullanılamıyorsa, kurtarma için özgün kimlik bilgisi korunur ve denetleyici bekleyen geçişi bildirir.

`--restore` verilmediği sürece `node reconcile` salt okunurdur. Saklanan kaynak örneklerini (samples) özgün zaman damgası, değer ve normalleştirilmiş etiketler üzerinden PostgreSQL ile karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler Titan'ın kalıcı depolama işlemi (transaction) aracılığıyla geri yüklenir. Kaynak, kanıtı yalnızca bu işlemin kalıcı olarak onaylanmasından (commit) sonra kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder; bir sayfa en fazla 256 girdi ve 2 MiB içerir. JSON çıktısı sayımları, çözümlenmemiş kaynak satırlarını ve bir `continuation` nesnesini içerir. Bunun `after`, `through` ve `epoch` değerlerini `--after`, `--through` ve `--epoch` kullanarak sürdürün. Başarısız bir onaydan (acknowledgement) sonra aynı imleci (cursor) yeniden deneyin. Tamamlanmış bir onarımı tekrarlamak yeni örnekler oluşturmaz.

Kaynağın mutabakat (reconciliation) protokolünü desteklemesi gerekir. Doğrulanmamış girdisi olmayan eski bir düğüm işlem yapılmamış (no-op) olarak yanıt verir. Boşlukları bulunan eski bir düğüm için uyumlu bir güncelleme veya gözden geçirilmiş bir bakım worker'ı hazırlayın; komut sessizce SSH kodu çalıştırmaz. Bkz. [geçmiş mutabakatı](./cluster.md#reconcile-historical-metric-receipts).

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

`--ssh-secret-stdin` ile etkileşimli bir terminal maskelenmiş bir istem gösterir: **Enter** parolayı veya anahtar parolasını (passphrase) gönderir, **Ctrl+C** ise düğümü değiştirmeden iptal eder. Bir pipe EOF'a kadar okunur; sondaki tek bir LF/CRLF kaldırılırken boşluklar korunur. Girdi 64 KiB ile sınırlandırılmıştır. Gizli bilgiler hiçbir zaman komut satırı argümanı olarak verilmez.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` komutunda, `--ssh-auth` açıkça değiştirmediği sürece gizli bilgi düğümün kayıtlı kimlik doğrulama yöntemine ait kabul edilir. Böylece anahtar tabanlı kimlik doğrulamalı mevcut bir düğüm, `--ssh-auth key` bayrağını tekrarlamaya gerek kalmadan bir anahtar parolası (passphrase) alabilir.

## Webapp (konsol arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ----- | ---- |
| `omnitron webapp build` | React + Vite paketini derler |
| `omnitron webapp start [-f]` | Console'u başlatır ve otomatik başlatmayı etkinleştirir; `-f, --force`, bu örneğe (instance) ait konteyneri açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'unu durdurur ve otomatik başlatmayı devre dışı bırakır |
| `omnitron webapp status` | Konteynerin durumunu ve yayımlanan adresini okur |
| `omnitron webapp open` | Otomatik başlatmayı değiştirmeden gerekirse geçici olarak başlatarak Console'u açar |

Omnitron 0.4.13, CLI ve daemon için tek bir Console yaşam döngüsü sunar. Başlatma işlemi, hizmet veren daemon'ın yerel yönetici soketini, yapılandırılmış portlarını ve yayımlama politikasını kullanır. Durum ve durdurma komutları Docker'ı bağımsız olarak inceler; dolayısıyla başarısız bir arka uç (backend) Console'unun durdurulmasını engellemez. Etkin ve gözden geçirilmiş bir çalışma zamanı güncellemesi, alındısı (receipt) son duruma ulaşana kadar Console değişikliklerini rezerve eder. Bu yerel yaşam döngüsü işlemleri yerel macOS/Linux kilitleme mekanizmasını kullanır.

Beş komutun tümü genel `--json` bayrağını destekler. Derleme çıktısı `distPath` ve `durationMs` alanlarını içerir; derleyicinin alt süreç çıktısı yakalanır. Başlatma gözlemlenen `running`, `healthy`, `port`, `url` ve `autoStart` değerlerini bildirir; durdurma ise `stopped` ve `autoStart` değerlerini bildirir. `null` bir `autoStart`, güncellenecek kayıtlı bir daemon yapılandırmasının bulunmadığı anlamına gelir. Açma komutu sistem tarayıcı başlatıcısını bekler ve `browserOpened` ile önce Console'u başlatıp başlatmadığını bildirir.

Yaşam döngüsü hataları `outcome: "not-started"` (örneğin daemon'ın mevcut olmaması), `"unknown"` (konteyner işleminin başarısız olması ve kısmi değişiklikler yapmış olabilmesi) ve `"applied"` (Console eyleminin tamamlanması ancak sistem tarayıcısını açma gibi sonraki bir adımın başarısız olması) sonuçlarını birbirinden ayırır. Uygulanan (`"applied"`) bir sonuç geri alma (rollback) değildir. Yeniden denemeden önce `omnitron --json webapp status` komutunu inceleyin.


## Bilgi tabanı (MCP) {#knowledge-base-mcp}

| Komut | Etki |
| ----- | ---- |
| `omnitron kb mcp` | Yapay zeka asistanları için MCP stdio sunucusunu başlatır |
| `omnitron kb index [--full] [--watch]` | Bilgi tabanını yeniden indeksler |
| `omnitron kb status` | Bilgi tabanı (KB) indeks sağlığı ve istatistikleri |
| `omnitron kb query <question>` | Bilgi tabanına (KB) karşı bir sorguyu test eder |

## Çıkış kodları {#exit-codes}

| Kod | Anlamı |
| --- | ------ |
| `0`  | Başarılı |
| `1`  | Genel hata (daemon erişilemez, yetkilendirme/RPC hatası, yapılandırma hatası, başarısız kapı (gate) veya engelleyici) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` sağlama toplamı (checksum) uyuşmazlığı, `cluster status` üzerinde kullanılamayan `OmnitronCluster` veya eksik `stack diagnose` / `release status` kanıtı |
| `130` | `Ctrl+C` (`SIGINT`) ile kesildi |

`--json` çıktısıyla birleştirildiğinde bu, herhangi bir CI veya ajan (agent) hattını (pipeline) yönlendirmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — betikleştirilebilir her türlü kontrol için jq'ya yönlendirin.
- **`omnitron logs my-app -f --grep error`** — sık görülen bir örüntüde daraltılmış canlı takip yapın.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için tırnak içine alınmış JSON dizesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda nelerin çalıştığını kontrol etmek yanlışlıkla çift başlatmayı önler.
- Ajan iş akışlarında **`omnitron --json`** — biçimlendirilmiş çıktıyı asla ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release`, proje ve çalışma zamanı commit'lerinden yapıtlar (artifacts) derler ve doğrular. Derleme, doğrulama beyanı (attestation), yapıt deposu (artifact-store) aktarımı ve saklama komutları için bkz. [Sürümler ve doğrulama](./releases.md).

Mevcut yığın (stack) durumlarını, düğüm erişilebilirliğini ve uygulama sayılarını son kaydedilen dağıtımların yanında görmek için `omnitron release status <project>` komutunu kullanın. `--json` aynı kanıtları taşır. Çıkış kodu `2`, bildirilmemiş bir mevcut sürüm kimliği de dahil olmak üzere eksik bir yanıtı işaret eder; "hiçbir şey dağıtılmamış" olarak yorumlanmamalıdır. `release list` ve `show`, denetleyici yapıtlarını ve denetim geçmişini açıklar; bu yapıtların şu anda çalışmakta olduğu iddiasını taşımaz.

`omnitron release status <project> --inspect-installed`, her yığının saklanan arşivlerini, önyüklemesini (bootstrap) ve bildirilen çerçeve (framework) derlemesini açıkça salt okunur olarak inceler. Uygulamaları yeniden başlatmaz veya başlatma kanıtlarını değiştirmez. Arşiv SHA-256 değeri ve bayt sayısı eşleşen her katalog sürümünü tanımlar; değişiklikler, belirsiz eşleşmeler ve kullanılamayan düğüm arka uçları görünür kalır. JSON bu sonuçları, doğrulanmış başlatma alındılarından ve denetim geçmişinden ayrı olarak `installed` altında tutar. Eşleşen bir önyükleme kısmi bir kontroldür; kurulu veya yüklü tüm kodun kanıtı değildir. İşlem görüntüleyiciler (viewers) tarafından kullanılabilir ve düğüm, arşiv ve süre sınırlarıyla kısıtlıdır.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uzak bir yığın üzerinde projenin hesap aracını çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını kasada (vault) saklar; `--show` ve `--census` bunu inceler. `--remove` hesap kimliğini gerektirir. Rol modelini ve araç uygulamasını proje sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi bakım kilidini okur. `on --minutes 15` süreli bir kilit ayarlar; `off` kilidi kaldırır. |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak arka plan servisinde (daemon) belirtilen uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Mühürlenmiş Linux derlemelerini denetleyici hesabı altında kabul eder. Özdeş içe aktarmalar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özet değerlerini listeler. `--json` destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir toplu işlemi (batch) kaydeder ve yeterlilik doğrulamasını (qualification) başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply`, her düğüm doğrulandıktan sonra planı gönderir. `--wait` doğrulamayı veya etkinleştirmeyi takip eder. Eşgüçlü (idempotent) gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | Gözden geçirilmiş yönetilen arka uç güncellemesini planlanan sırada başlatır. |
| `omnitron fleet rollout status [id]` | Kayıtlı planı ve her sunucunun sonucunu okur. Takip etmek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Belirsiz bir sonucu güncel düğüm kanıtlarıyla karşılaştırarak denetler (daha yeni bir mühürlenmiş commit ile uzlaştırırken `--superseded-by` kullanın). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|delivery-import\|delivery\|delivery-recipient\|inspect-stage-fence\|recover-stage-fence` | Kayıtlı Linux sistem teslimatı, alıcı kabulü ve pasif aşama-çiti (stage-fence) kurtarma komutları. Bkz. [Linux sistem teslimatı](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Uzak bir düğümde veya yerel olarak (`--local`) sürümler arasında değişmez statik varlık havuzlarını korur. Bkz. [Değişmez statik varlık havuzları](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Eski altyapı bağlamalarının iki taraflı Ed25519 + X25519 onayı için yerel Unix soketi emanetçi iş akışı. Bkz. [Korunan altyapı bağlamaları](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Yerel olarak kurulu Agent Studio sağlayıcı CLI'larını ve bağdaştırıcı hazırlığını inceler. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Yerel bir abonelik bağdaştırıcısını bir proje çalışma alanına veya planlama odasına bağlar. Bkz. [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` korunan sürümleri denetler. Kirli bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini yazdırmadan bir kasa (vault) sırrı üretir. `--bytes` 16–1024 arası değer kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex kabul eder. |
| `omnitron secret copy <from> <to>` | Bir değeri yazdırmadan kasa anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak konak servislerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Denetim düzlemi değişikliklerini en yeniden eskiye doğru listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfayı `--before-id <entry-id>` ile sürdürün; iki imleç seçeneğini bir arada kullanmayın. `--limit` 1–500 arası değer kabul eder, varsayılan 50'dir. |

Hesap temizleme modları projenin aracına aittir: `--leftovers` bir sayım (census)
gerçekleştirir, `--leftovers rehearse` geri alınan işlemlerde kaldırma işlemini
önizler ve `--leftovers apply` kalıcı kaldırma ister. Temizliği uygulamadan
önce sayımı ve proje politikasını inceleyin.

Filo planı makbuzları her hedefin `backupOperations` bilgisini gösterir. CLI ve
Console, planı uygulamadan önce bunların kimliklerini, revizyonlarını ve
kaynaklarını gösterir. Tamamlanan arşivler erişilebilir kalır. Bitmiş bir
deneme iptal gerektirmez; değişen veya yeni etkin denemeler yeni bir inceleme
gerektirir. Otomatik geri alma (rollback), planlamadan sonra başlatılan
yedeklemeleri iptal etme yetkisi taşımaz.

## Filo kurtarma ve konak ingress'i {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` komutu, seçilen düğümden bir paket
etkinleştirmesini makbuzundan kurtarmasını ister. İlgili işlem tarafından
üretilen makbuzu kullanın; kurtarma işlemi yeni bir sürüm yayınlama veya
rastgele dosyaları dağıtma komutu değildir.

`omnitron infra ingress` konak sahipliğindeki ingress'i uygulama yığınlarından
bağımsız olarak yönetir. Bildirim (manifest) odaklı işlemler karşılaştır-ve-değiştir
(compare-and-swap) denetimleri için `expectedGeneration` kullanır; böylece
bayatlamış bir plan daha yeni bir sahip durumunun üzerine yazamaz:

- `omnitron --json infra ingress configure <host.json>` — tek seferlik değişmez konak vekil sunucusu (proxy) kurulumu
- `omnitron --json infra ingress status` — yapılandırılmış ve gözlemlenen nesilleri, `ownerRevisions` ve `recoveryPending` değerlerini okuma
- `omnitron --json infra ingress check <manifest.json>` — salt okunur kabul denetimi (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — değişmez hazırlama alanı + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür)
- `omnitron --json infra ingress apply <manifest.json>` — atomik sembolik bağ yayınlama + geri döngü (loopback) onayı (`preparedOwnerRevision` ve ilk eski `takeover` destekler)
- `omnitron --json infra ingress remove <manifest.json>` — tek bir `(project, stack, app)` sahibini kaldırma
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`, `expectedGeneration` ve `expectedOwnerRevision` kullanarak tek bir sahibi geri alma
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — başka bir kiracı katılmadan önce ilk sıra-1 eski kaynak devrini geri alma
- `omnitron --json infra ingress recover` — kesintiye uğramış bir yayınlama veya devralma günlüğünü uzlaştırma

Bildirim şemaları ve devralma ön koşulları için bkz. [Konak sahipliğinde genel ingress](./infrastructure.md#host-owned-public-ingress).

Kontrollü bir bakım penceresi için, sahibinin alan adlarını, TLS ayarlarını ve
ayrılmış portlarını koruyun ve her rotanın konumları için
`[{ "path": "/", "deny": 503 }]` kullanın. Servislerini veya statik
bağlamalarını değiştirmeden önce doğrulayıp uygulayın. HTTPS; `503`,
`Retry-After: 60` ve `Cache-Control: no-store` döndürür; diğer sahipler
rotalarını korur. `infra ingress restore` için önceki nesli ve bakım sahibi
revizyonunu saklayın. Trafiği yalnızca özel hazırlık denetimleri geçtikten
sonra açın. Ingress'i geri yüklemek yönlendirmeyi değiştirir, uygulama
süreçlerini veya verileri değil. Bakım, açık bir yayınlama veya geri yükleme
yapılana kadar arka plan servisi (daemon) yeniden başlatmalarında kalıcı olur.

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

Parola girişi, hesap sayfalama ve atomik rol değişiklikleri için bkz. [Console erişimi](./access.md). Bağımsız olarak doğrulanan konak sabitlemeleri, oturum sahipliği ve `Ctrl+]` ile bağlantı kesme için bkz. [SSH çalışma alanı](./terminal.md).

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | İncelenen kaydı çevrimdışı devreye alma konağında imzalar. Herkese açık imzalı kaydı yazmak için `--key-file` ve `--output` sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan arka plan servisinden etkin RPC izinleri |
| `omnitron access users` | Devam imleçli güvenli hesap dizini |
| `omnitron access create` | Gizli bir istemden veya stdin'den okunan parola ile hesap oluşturma |
| `omnitron access role` | Karşılaştır-ve-değiştir rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal etme |
| `omnitron node ssh-key` | Bir konak parmak izini inceleme veya açıkça güvenme |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk |
| `omnitron terminal list` | Bu çağırana ait oturumları listeleme |
| `omnitron terminal close` | Sahip olunan bir terminali kapatma |

## Dosya çalışma alanı {#file-workspace}

`omnitron files`, denetlenen Console dosya servisini paylaşır. Komutlar arasında `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` bulunur. Tüm komutlar `--json` destekler; denetimli değişiklikler gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` açıkça bir arşiv dosyası veya geri yüklenen klasör seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için bkz. [Dosya çalışma alanı](./files.md).

Yığın durdurma/durum JSON çıktısı, düğüm başına onay içeren kalıcı bir
`stopOperation` barındırır. Kayıp bir yanıt onaylanmamış sayılır ve gereken
her düğüm durdurmayı onaylayana kadar CLI başarısız çıkış koduyla sonlanır.
Yeniden denemeler, mevcut tahsis bağlamaları ve yükseltme ön koşulları için bkz.
[onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Arka plan servisi (Daemon)](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servisler referansı](./services-reference.md) — her CLI komutunun hedeflediği RPC yüzeyi
- [Console](./console.md) — grafik arayüz (GUI) karşılığı
