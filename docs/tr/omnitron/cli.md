---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Komutları göreve göre arayın, bir incelemenin nelere yetki verdiğini denetleyin ve ilgili operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "fcd251b3df3a9498"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili dosyadır (single binary). Yönetim komutları `~/.omnitron/daemon.sock` üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve geçiş komutları CLI sürecinde çalışır; uygulama geçişleri çalışan bir daemon olmadan da yürütülebilir.

Kurulumunuzdaki seçenekleri denetlemek için `omnitron <group> <command> --help` komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx) takip eder. Bazı komutlar yayımlanmış bir pakettekinden daha yeni bir kontrolcü gerektirir.

## Çalışan bir düğümü denetleyin {#check-a-running-node}

Salt okunur denetimlerle başlayın. `edge` yerine listeden bir ad yazın.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Neyi bilmek istiyorsunuz? | Nereye bakmalısınız? |
| --- | --- |
| İsteği hangi kod gönderdi? | CLI sürümü, uzak bir istek için bile komutu çalıştıran makineye aittir. |
| Tüm düğüm güncellendi mi? | Her backend, owner ve guardian satırındaki paket ve Git commit değerlerini karşılaştırın. Bir backend devri (handoff), diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC** değerini, gözlemin yaşını ve owner dönemini (epoch) denetleyin. |
| Çalışan bir uygulamanın neden PID'i yok? | Bir grupta birden fazla süreç olabilir. Terminalinizi genişletin ve adları, durumları ve PID'leri görmek için girintili süreç satırlarını okuyun. Tire işareti, o satır için bir PID sağlanmadığı anlamına gelir. |
| Uygulama istekleri sunmaya hazır mı? | Sağlık ve sürüm doğrulaması için `omnitron stack status <project> <stack>` kullanın. Çevrimiçi (online) bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Daha eski eşler (peers) bir sürümü veya alt süreçleri atlayabilir. `not reported` değerini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteğinde bulunun ve döndürülen rolleri ile uygulama nesillerini (generations) inceleyin.

## Tek bir yığını inceleyin {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır. Ortaya çıkan komutu hedeflediğiniz kontrolcüye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin, bir anlık görüntü (snapshot) ile başlayın, ardından aynı süreçlerin iki sağlıklı gözlemini bekleyin. `reports` ve `dev` değerlerini kendi projeniz ve yığınınızla değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında bir yedek süreç (replacement) çevrimiçi olabilir. CLI; sürüm, başlatma ve altyapı kanıtlarıyla birlikte her sürecin neslini (generation), PID'ini ve yeniden başlatma sayısını denetler. Kimlik değişikliği yeni bir gözlem çiftini başlatır. Zaman aşımı yığına dokunmadan işlemi sonlandırır.

Bir ön koşul eksikse, başlatma kararı vermeden önce [planlanan değişiklikleri inceleyin](#stack-management). Uzak bir aktarım için işlemi [dağıtım kaydıyla](#trace-a-deployment) karşılaştırın. Ayrıca [aynı kapsamı Console üzerinden de denetleyebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam değişkeni                 | Etki                                                             |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Makine tarafından okunabilir JSON; döndürücüleri ve stillendirmeyi gizler |
| `--version`                               | CLI sürümünü yazdırır                                            |
| `--help`                                  | Komut bazlı yardım                                               |

`--json` destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }` sonucu döndürür; hatalar stderr üzerinde `{ "ok": false, "error": ... }` kullanır. Makine çıktısı açık bir eylem sözleşmesidir. Desteklemeyen komutlar bu bayrağı **eylemlerini yüklemeden veya yürütmeden önce** çıkış kodu `2`, `JSON_OUTPUT_UNSUPPORTED` kodu ve `outcome: "not-started"` ile reddeder; işlemi gerçekleştirip ardından çıktısı hakkında şikayet etmezler. Bu durum `OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar (aliases) için de geçerlidir.

Bildirilen bir JSON komutu sonuç olmadan dönerse `JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi tamamlanmış olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar çıkış yapmadan önce çıktılarını doğrular ve stdout ile stderr'i boşaltır; böylece büyük günlük dışa aktarımları başka bir sürece yönlendirildiğinde (piped) eksiksiz kalır. Hem JSON sonucunu hem de çıkış durumunu denetleyin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ---- | -------- |
| **Daemon yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değişimi** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Yerel çalışma zamanı güncellemeleri** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **İşletim sistemi gözetimi** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Kontrolcü derlemeleri ve sürümler** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **Sürüm kabulü** | `stack check-release <project> <stack> <id>` |
| **Geliştirme SDK'sı** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proje** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **Topoloji** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Yığın** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **Uygulama yaşam döngüsü ve izleme** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **Bilgi ve sistem** | `list` (takma adı `ls`), `status`, `config`, `init`, `system`, `audit` |
| **İzleme** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **Ölçeklendirme** | `scale` |
| **Tanılama ve depolama** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **Veritabanı şeması** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Uzak bağlantı** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Filo** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux sistem teslimatı](./cluster.md#linux-system-delivery), [ağ geçidi hazırlığı](./releases.md#prepare-gateway) |
| **Küme** | `cluster status`, `cluster step-down` |
| **Gizli bilgiler** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Dağıtım** | `deploy [project]`, `deploy build` |
| **Altyapı ve ingress** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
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

`omnitron topology refresh <project> [stack]` uygulamaları başlatmadan özel SQLite içinde önyükleme (bootstrap) bağımlılık bildirimlerini açıkça yakalar. Yönetici (admin) yetkisi gerektirir, sınırlandırılmış ayrı okuyucu süreçleri kullanır ve son başarılı meta verileri korurken uygulama bazlı hataları döndürür. Grafik okumaları izleyiciler (viewers) için erişilebilir kalır. Uygulama veya bağımlılık yeniden derlemelerinden sonra yenileyin; kaynak/yakalama zamanlarını ve kapsam uyarılarını `project topology` veya `topology show` ile inceleyin.

Bağımsız olarak sahip olunan yerel bir yığın için hazırlanmış bir adayın bildirimlerini okumak amacıyla `omnitron topology refresh <project> <stack> --release <id>` kullanın. Yönetici, önceki sürüm çalışırken bunları yakalayabilir. Bkz. [yerel sürüm hazırlığı](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` yığının bildirilen `capacity` ilkesini yapılandırılmış, hazır ve planlanmış replikalarla karşılaştırır ve isteğe bağlı olarak uygun eklemeleri topoloji taslağına (draft) hazırlar.

`omnitron topology show <project> <stack>` yapılandırılmış, istenen ve gözlemlenen yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>` revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular; `apply <project> <stack> <plan-id>` bu hedefi kabul eder. Kabul işlemi yürütülebilir yapılandırmayı değiştirmez veya bir geçiş çalıştırmaz. Bkz. [topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı geçişleri {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts` dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça daemon veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir önek seçer ve `down --steps N` bir soneki geri alır. Bütünlük bilinmediğinde veya uyuşmadığında `verify` 2 koduyla çıkış yapar. Doğrudan `up` ve `down` komutları tek başına (standalone) bir kurulum gerektirir. Kümelenmiş bir kontrolcü şeması değişikliği için incelenmiş backend şema iş akışını kullanın. Bkz. [geçiş yapılandırması ve kurtarma](./migrations.md).

## Backend değişimi {#backend-replacement}

`backend status --json`, çalışan daemon'ın yerleşik yürütmeyi destekleyip desteklemediğini raporlar. `backend upgrade <sealed-dist> [--from-check <file>] --check`, bir adayı ve geri alma yapıtını doğrular. `--check` olmadan yalnızca yerleşik modlu bir backend'i değiştirir. `backend abort <checkpoint>`, emekliye ayırma öncesinde hazırlığı iptal eder; `backend recover <checkpoint>`, ilgisiz bir canlı backend'in önüne geçmeyi reddeder; başlangıç seçimi yayını kesintiye uğradığında doğrulanmış bir halefi uzlaştırabilir. Genel backend API'si kullanılamaz durumdayken kesintiye uğramış bir etkinleştirmenin salt okunur incelemesi için `--check` (`omnitron --json backend recover <checkpoint> --check`) geçin; `--check` hiçbir zaman kontrol vermez, alındı yazmaz veya bir backend başlatmaz. İncelenmiş bir kurtarmayı (`--review <sha256>`) yürütmek için açık bir mod gerekir: `--certified-source` (kontrol noktası yok; geri yüklenen hazırlanmış kaynağı bir hazır sertifikası yayınlayıp ardından `unconfirmed` bekletmesi altında sonlanan yönetilen bir macOS kullanıcı kurulumu için), `--current-state` (kontrol noktası yok) veya `--certified-candidate` (hem konumsal bir `<checkpoint>` hem de `--check` veya `--review <sha256>` değerlerinden birini gerektirir). `--certified-candidate` olmadan yalnızca konumsal `<checkpoint>` ile `--review` geçilmesi reddedilir; böylece bir inceleme yanlışlıkla kurtarma yürütmez.

`omnitron backend install <sealed-runtime>`, doğrulanmış bir sürümü etkinleştirme olmadan kalıcı depolamaya kopyalar (yönetimsel alıcı kurulumları için `receiverRetentionProtocol: 1` ve kopyalama öncesi rezerv kontrolleri kopyalamadan önce reddettiğinde `kind: 'runtime-copy-refused'` ile `RuntimeCopyRefused` JSON çıktısı üretir). `omnitron backend installation [--recovery] --json`, başlangıç seçimini, tamamlanmamış etkinleştirmeyi ve (`--recovery` ile) kurtarma kayıtlarını raporlar. `omnitron backend select <sha256>`, kurulu bir sürümü yalnızca backend ve yürütme sahibi durdurulmuşken seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut hazırlık durumundan sonra seçimi kalıcı hale getirir ve geri alma sürümünü korur. Kararlı başlatıcı `$OMNITRON_HOME/runtime/bin/omnitron` yolundadır.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini korurken seçilen CLI'yı takip eder. Önceki bir güncelleme başlatıcıyı daha eski bir sürümde bıraktıysa, güncel CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu komut seçilen kurulu çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir backend seçmez veya servisleri ya da uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları, tam backend yapıt kabulünü tekrarlamadan özel seçimi okur; backend başlatmaları ve geçişleri yine de eksiksiz mühürlü çalışma zamanını doğrular.

Bir sahip yeniden başlatması planlamadan önce adayı kurun, ardından CLI'sını örnek üzerinde çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Sonuç, mevcut ve önerilen sürümleri ve migrasyon kapsamını tanımlar; `--check-return <selected-sha256>` (`--schema-plan` ile uyumsuz) geçilmesi, tek bir salt okunur incelemede (`returnCheck`) hem dağıtım hem de dönüş çalışma zamanlarını, çift yönlü migrasyonları ve canlı soğuk başlangıç altyapısı önizlemelerini doğrular. JSON çıktısı ayrıca doğrudan soğuk A→C değişimi desteklendiğinde `directPairRestartProtocol: 1` değerini ve bir sahip değişiminden önce yeni bir teslimat veya alındı kontrolüne ihtiyaç duyan kullanıcı servisi denetleyicisi tarafından yönetilen uygulamalar için `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) alanını raporlar. Uygulamalar çevrimiçiyken bu kontrolü çalıştırabilirsiniz. Seçim, backend ve sahip durdurulduktan sonra kurulum kilidi altında kontrolleri tekrarlar. Küme koordinasyonu devre dışı bırakılmış bağımsız olarak denetlenen bir worker, her iki sürümdeki eksiksiz SQLite migrasyon kayıt defterini karşılaştırır. Denetleyiciler, kayıtlı worker'lar ve kanıtlanmış bir yönetilen rolü olmayan kurulumlar her iki kayıt defterini de karşılaştırır. Değişen worker migrasyonları ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim kontrolü canlı sahip uyumluluğunu kanıtlamaz. Bu karar için `backend upgrade --check` kullanın.

Sıcak backend incelemesi, denetleyici ve guardian üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `backend upgrade <sealed-dist> --check --json`, incelenen denetleyiciyi, yapılandırma özetini (digest) ve kesin yedekleme girişimlerini raporlar. Uygulama işlemi yalnızca sahip olunan bu girişimleri günlük revizyonları aracılığıyla iptal edebilir. Aday, emekliye ayırmadan önce dondurulmuş kontrol noktasını doğrulamaya devam eder; inceleme bir kurtarma sertifikası yayınlamaz. Bilinmeyen sonuçlar ve yeni yedekleme girişimleri geçişi engeller. Tek başına bir yükseltme o komut içinde yeni bir kabul alır; ayrı bir `--check` kalıcı bir onay değil, bir incelemedir. Fleet ve local-sync planları, çağrılar boyunca incelenmiş yetkilerini korur.

Desteklenen bağımsız servisler için `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]`, özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan> [--check]`, yürütme sahibini ve uygulama süreçlerini koruyarak bunu doğrular veya uygular/sürdürür. Mevcut backend sürümü, güncellenmiş guardian altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>`, ana veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>`, bunu paylaşılan migrasyon kilidi altında uygular veya sürdürür. Geri almadan sonra `prepare <sealed-runtime> --from-plan <applied-plan>`, orijinal çalışma zamanlarını ve kesin veritabanı geçmişini kontrol ederek halihazırda uygulanmış olan aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>`, iki mühürlü sürümü arasındaki bir yükseltme veya geri alma için tam olarak o uygulanmış planı gerektirir. Eski köprüler, değiştirilmiş tanımlar, yabancı veritabanları ve yerel düğüm şema geçişleri reddedilir.

**Omnitron 0.4.13 sürümünden itibaren:** `backend select <installed-sha256> --schema-plan <applied-plan>`, halihazırda uygulanmış bir ana genişletmeden sonra soğuk bir seçimi kabul eder. Yayınlanan özel alındıyı, orijinal mühürlü sürümleri, gerçek veritabanını ve eksiksiz migrasyon geçmişini kontrol eder. Daha sonraki bir aday, planın hedefiyle birebir aynı ana ve düğüm migrasyon ağacına sahip olmalıdır. Komut yalnızca veritabanını inceler; migrasyon uygulamaz veya yeni bir genişletmeyi onaylamaz. Gerçek seçim yine de durdurulmuş bir backend ve sahip gerektirir. `--check` ayrıca olağan altyapı incelemesini gerçekleştirir ve başka bir işlem çözülmeden kaldığı sürece reddedebilir.

`backend upgrade --check` için adayın CLI'sını kullanın. Boşaltma (drain) veya devretme öncesinde sahibin bildirdiği yaşam döngüsü sözleşmelerini kontrol eder; uyumsuz bir sahip, planlı bir sahip geçişi gerektirir. Backend bunları raporladığında `backend status --json` çıktısı `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesi sonrasında kurtarma {#recover-after-an-execution-owner-crash}

Temiz olmayan bir sahip çıkışı uygulama süreçlerini canlı bırakabilir. Yeni bir sahip bunların yerel süreç tanıtıcılarını devralamaz ve olağan başlangıç, aynı önyüklemeye ait temiz olmayan bir alındıyı reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özgü bir boşaltma ve geri alma hazırlayın.

launchd kullanan macOS veya systemd sistem servislerini kullanan Linux üzerinde `omnitron backend owner-reconcile prepare <worker-pids>`, özel bir kurtarma planını mühürler. Node dışı süreçler de dahil olmak üzere, çökme öncesi kaydedilen her uygulama, worker ve alt PID'yi virgülle ayrılmış bir liste olarak sağlayın. Plan; süreç yaşam sürelerini, ana bilgisayar önyüklemesini, yapılandırılmış servisleri, denetleyici günlüğünü ve temiz olmayan sahip alındısını birbirine bağlar. Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd etki alanını, yerel önyükleme oturumunu, gözlemlenen alt süreçleri ve korunan süreç gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtları yazar; SQLite açmaz, servisleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya eski mühürsüz planlar yeni bir hazırlık gerektirir.

Ayrı olarak onaylanan boşaltmadan sonra `omnitron backend owner-reconcile acknowledge <absolute-plan>`, eski sahip kimliklerinin sonlanmış olmasını, yapılandırılmış her iki servisin durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilen her yaşam süresinin sona ermiş olmasını ve yürütme soketlerinin çekirdekte bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler, değişen yapılandırma, günlük, önyükleme oturumu veya plan kurtarmayı reddeder. Yalnızca eski olduğu kanıtlanmış bir sahip soketi kaldırılabilir. Orijinal temiz olmayan alındı arşivlenir; temiz bir kapanmayı iddia edecek şekilde asla değiştirilmez.

macOS üzerinde bu kanıt, sağlanan kimlikleri, gözlemlenen alt süreçleri ve korunan süreç gruplarını kapsar. Sıradan launchd kullanıcıları cgroup eşdeğeri bir kapsama sahip değildir: halihazırda ayrılmış ve üst süreci değiştirilmiş, bu grupta hiç kaydedilmemiş bir süreç güvenilir şekilde keşfedilemez. Bağımsız olarak kaydedilmiş alt süreçleri dahil edin ve boşaltmayı denetleyin; boş bir süreç adı aramasını kanıt olarak değerlendirmeyin. Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümü başarılı olmalıdır.

macOS önyükleme sınırı, süreç yaşam süresi incelemesiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Geçmişe dönük `kern.boottime` metni aynı çekirdek çalışmaya devam ederken kayabilir; değişen bir zaman damgası asla yeniden başlatmayı kanıtlamaz. Kirli bir eski alındı, metni farklı olsa bile açık bir uzlaştırma gerektirir. Yeni bir plan, eksiksiz orijinal alındıyı ve hash değerini korurken geçerli UUID'yi bağlar. Önyükleme zamanı metnine dayanan eski planlar yeniden hazırlanmalıdır. Gerçekten temiz olan eski alındılar normal başlangıç için uygun kalır. Eski veya hatalı biçimlendirilmiş günlük yazıcı kimlikleri, PID'leri canlı olduğu sürece doğrulanmamış kalır; tanılamalar belirsizliği açıklar ve kurtarma yalnızca yerel sonlanma doğrulandıktan sonra devam eder.

Uyumlu bir yedek sahip, uygulamaları başlatmadan önce bir çekirdek kilidi altında onayı bir kez tüketir. Linux `flock`, macOS ise yerel `lockf` kullanır. Yardımcı çıktıktan sonra Node kilitli dosya tanımlayıcısını elinde tutar; sürecin sonlanması, kilit dosyasını silmeden veya eski bir PID'ye güvenmeden kilidi serbest bırakır. Dayanıklı bir tüketim kaydı, son onay yayını başarısız olduğunda yeniden oynatmayı da önler. Bu özel kayıtlar kazara oluşan yarış durumlarına ve kesintiye uğramış kurtarmaya karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı doğrulama belgesi değildirler.

Başarısız bir başlangıç, yeni bir plan ve yeni yerel kanıt gerektirir. Bu kurtarma sözleşmesine sahip olmayan daha eski bir çalışma zamanı, yalnızca bir yedek gerçekten temiz bir kapanmayı tamamladıktan sonra geri yüklenebilir. Başka bir sahip çökmesinden sonra koşulsuz bir eski ikili dosya geri alması vadetmeyin. Sahipsiz (orphan) süreçlerin otomatik olarak devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime` yerel artefakt doğrulamasının sahibidir. `omnitron runtime update`
ise yerel denetimin, Console'un ve kayıtlı yığınların gözden geçirilmiş geçişini yönetir.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Adayı çalıştırmadan mühürlü dosyaları, bağlantıları, çalıştırılabilir bitleri ve ana makine uyumluluğunu doğrular |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurar ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydeder |
| `omnitron runtime update apply <digest>` | Bu tam SHA-256 planını yeniden kontrol eder ve bir kez uygular |
| `omnitron runtime update status [digest]` | Kalıcı makbuzu çevrimdışı olarak okur. Bir özet (digest) sağlanması kurulu adayı da kontrol eder. |
| `omnitron runtime update reconcile <digest>` | Tam olarak gözlemlenen ve hizmet veren bir adayı, bir işlemi durdurmadan, başlatmadan veya yeniden oynatmadan kabul eder |
| `omnitron runtime update recover <digest>` | Kapanmadan önce kesintiye uğramış kabulü serbest bırakır veya bir süreç geçişinden sonra önceki kurulumu geri yükleyip inceler |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Bir çalışma zamanı güncellemesinden sonra ertelenen uygulamaları, kayıtlı plan özetine göre önizler veya sürdürür |
| `omnitron runtime update reserve` | Çalışan hizmetleri durdurmadan aday Console konteynerini önceden ayırır |
| `omnitron runtime update discard` | Bu örnek tarafından kaydedilen kullanılmamış Console konteyner rezervasyonunu serbest bırakır |

`omnitron --json runtime update` sırasında stderr üzerinde satır sonlarıyla ayrılmış
ilerleme olayları yayınlamak için `OMNITRON_UPDATE_PROGRESS=1` değerini ayarlayın.
Temiz bir Omnitron checkout'unda değişmemiş bir geliştirme kapsamı için
`pnpm exec xec update local-auto --status` mevcut makbuzu inceler ve
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]`, `local-sync` üzerinden
bir sonraki nitelikli commit'i önizler veya uygular (hiçbir şey değişmediğinde önceki
bir `--dry-run` çalıştırmasından gelen doğrulanmış kurulu çalışma zamanını ve eşleşen
hazırlanmış planı yeniden kullanır). Yeniden kullanılabilir yerel derlemelerde ek derleyici
ortam değişkenlerine izin vermek için `OMNITRON_DEV_BUILD_ENV` ayarlayın.

Yerel bir güncelleme sırasındaki ilerleme durumu için `omnitron runtime update status`
komutunu çalıştırın. Aracılar (agents), daemon kapalıyken veya aday kullanılamıyorken
bile makbuzu okumak için `omnitron --json runtime update status --journal` komutunu
kullanabilir. `receipt.phaseEnteredAt`, güncelleyicinin her aşamaya ilk girdiği zamanı
kaydeder. Doğrulanmış bir çalıştırılabilir dosya yolu için
`omnitron --json runtime update status <digest>` isteğinde bulunun.

Güncellemeyi hazırlamak için Xec'i temiz bir Omnitron checkout'undan çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma sınırlamalarını
gözden geçirin. `pnpm exec xec update local-sync --review <digest>` geçişi
gerçekleştirir ve listelenen uygulamaları yeniden başlatabilir. Kesintiye uğramış bir
yanıttan sonra `pnpm exec xec update local-sync --status` çıktısını inceleyin; belirsiz
bir işlemi tekrarlamayın. Aday zaten gözden geçirilmiş duruma hizmet veriyorsa
`pnpm exec xec update local-sync --review <digest> --reconcile` kullanın. Geri
yükleme için `pnpm exec xec update local-sync --review <digest> --rollback` kullanılır.
Önbellek dizini geçerli kullanıcıya özel olmalıdır. Xec, aynı commit ve yerel Node
üreticisi için doğrulanmış bir çalışma zamanını yeniden kullanır; değişmiş bir checkout
yeni bir hazırlık gerektirir. Geliştirme checkout'unda ayrıca o tam commit, platform,
mimari ve Node sürümü için tamamlanmış yerel sürüm derlemesini (release build) keşfeder.
Baytlar, başka bir derleme, arşiv kopyası veya CI isteği olmadan kullanılmadan önce
yerel olarak doğrulanır. Geçersiz seçilmiş bir artefakt, sessizce farklı bir derlemeye
geri dönmek yerine doğrulamada başarısız olur. Hazırlık, çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13'ten itibaren:** ana makine hazırlığı, doğrulanmış hedefinin sürece özgü
dosya sistemi kanıtını korur. Yeniden kullanım, aynı içeriği yeniden okumadan her girdinin
kimliğini, izinlerini, sahipliğini ve değişiklik zamanını kontrol eder. Değişmiş bir
dosya, bağlantı veya bildirim (manifest) bu kanıtı geçersiz kılar; eski baytları geri
yüklemek onu yeniden canlandıramaz. Yeni bir süreç veya ayrı bir kopya bağımsız olarak
doğrulama yapar. Serileştirilmiş bir yol ve SHA-256, doğrulamanın atlanmasına hiçbir
zaman yetki vermez.

Paketleme, en fazla dört bağımsız paketi birlikte kopyalar. Kurulum, en fazla 16 normal
dosyayı birlikte diske yazar, ardından alt öğelerinden sonra dizinleri yazar. Her aşama,
bir hata döndürmeden önce kabul edilmiş G/Ç işlemlerinin tamamlanmasını bekler ve kurulum
yalnızca doğrulama ile kalıcılık başarılı olduktan sonra yayımlanır. Bu sınırlar,
yedekleme, canlı durum veya geri alma kabulünü değiştirmeden seri çalışmayı azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde, `local-stage` mühürlü çalışma zamanı
kurulur kurulmaz kurulum makbuzunu döndürür. `local-sync` ise gözden geçirme için
hazırlanmış planı döndürür. Ayrı bir süreç geçici derleme dizinini geri kazanır.
Temizliği incelerken aynı `OMNITRON_DEV_CACHE` değerini koruyun.

Kayıtlı her çalışma alanını, son kaldırma girişimini, varsa hatasını ve
`$OMNITRON_HOME/runtime/accepted-cleanup.json` içindeki `automatic` kabul sonrası
temizleme çalışanı durumunu (`queued | started | deferred | complete`; ayrıca
`xec update local-sync --status` ve `xec update local-auto --status` içinde
`cleanup` olarak da gösterilir; otomatik emekliye ayırma, `runtime/local-updates/`
içindeki eski rol referanslarını yalnızca kesintisiz bir kabul edilmiş sahip devir
zinciri boyunca serbest bırakır) görmek için `pnpm exec xec update local-cleanup --status`
komutunu çalıştırın; ya da `$OMNITRON_HOME/runtime/releases/` altındaki referanssız kurulu
çalışma zamanlarını inceleyip emekliye ayırmak için
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
komutlarını çalıştırın (en yeni 5 sürümü, yakın zamanda dokunulmuş ağaçları ve
etkin/geri alma/Docker referanslarını korur). Bir kesintiden sonra devam etmek için
`pnpm exec xec update local-cleanup` komutunu çalıştırın. Temiz yerel commit'ler,
`.runtime-build.lock` altında doğrulanmış dondurulmuş bir `node_modules` ağacını
yeniden kullanır (bağımsız `pnpm exec` checkout'ları arasında çalışır, katı iç içe
`verifyDepsBeforeRun=error` altında tek bir ek alt yol dışa aktarımı için mühürlü
çalışma alanı bağlantılarını yeniden kullanır, eksik bağlantılarda veya harici sabit
bağlantılarda yük okumalarından önce hızlıca başarısız olur ve macOS'ta APFS klonlarını
depo yazma sırasıyla okur) ve derleme alanı kontrolleri macOS disk görüntüsü destekleyici
birimlerini otomatik olarak algılar (`OMNITRON_DEV_CACHE_RESERVE_MIB` ile 1–8 GiB
aralığına sıkıştırılmış 1/64 kapasite tabanını yükseltir).
Destekleyici Xec güncelleme alt komutları arasında ayrıca şunlar yer alır:
`xec update revalidate`, `xec update reattest`, `xec update deploy` (hem Linux
systemd hem de kullanıcı yöneticisi `kind: 'user'` ilkelerini destekler),
`xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(onaylanmamış bir doğrudan hazırlığı bağımsız, doğrulanmış bir operatör aracılığıyla mühürler),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(kabul edilmiş bir doğrudan kurulum veya doğrulanmış geçmiş yer değiştirme sonrasında
eski bir `pending: 'prepare'` günlük girdisini emekliye ayırır; belirsiz bir apply
işlemini asla emekliye almaz),
`xec update fetch <commit> ... --baseline-catalog <file>`
(arşiv indirmelerini okuyucu kilitlerinden ayırır),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime]`
(ayrılmış Linux disk kullanımını ölçen salt okunur bir Pipeline oluşturur),
`xec host-operator <commit> ... --user-pair`
(`$OMNITRON_HOME/user-pair-operators/<review>` altında doğrulanmış bir kullanıcı yöneticisi arşivi kaydeder)
ve `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(kesintiye uğramış bir GitHub sürüm hazırlığını sınırlı aralık indirmeleriyle sürdürür).
Çalışan, kaldırma işleminden önce dizinin kimliğini ve derleme kilidini kontrol eder.
Kurulu çalışma zamanı ve güncelleme makbuzu temizlik boyunca kullanılabilir durumda kalır.

Hazırlık, çalışan işler açısından salt okunurdur. Planı, güncellemeyi uygulamanın iptal
edebileceği tam olarak yerel olarak sahip olunan yedekleme girişimlerini adlandırır.
Geri yüklemeler, bilinmeyen sonuçlar ve onaylanmış yerel sahipliği olmayan işlemler
kabulü engellemeye devam eder; hiçbir zaman başarılı iptal olarak değerlendirilmezler.

Hazırlanan uygulamanın sağlığı, son doğrulamaya kadar kabul tabanı olarak kalır.
`apply` sırasında daha kötü bir sağlık durumu, kabul veya süreç değişikliklerinden önce
reddedilir; gözden geçirilmiş plan daha zayıf bir temel çizgiyle değiştirilmez. İyileşme
tek başına özeti (digest) korur. Uygulama nesli, yapılandırma, roller ve altyapı dahil
diğer değişiklikler yine de mevcut kontrolleri gerektirir. Soğuk başlatma (cold-start)
altyapı önizlemeleri, korunan proje-checkout ağ geçidi (gateway) nesillerini doğrular ve
reddetmeleri tipli `issue` kodlarıyla
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`)
etiketler; böylece sağlıksız veya doğrulanmamış bir eş hizmet, ağ geçidinin kendisinden
ayrı olarak raporlanır (ve değişmemiş bir canlı tahsis üzerindeki `probe-pending`,
başlatma sonrası gözlem süresi içinde çözülebilir).
Bu durum, bir çalışan rotasyonunu daha önceki bir planla uyumlu hale getirmez. Bkz.
[uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü tam bütünlük özetini korur. Yeniden başlatma
niyetini karşılaştırmak yalnızca proje `loadedAt` zaman damgalarını hariç tutar;
dolayısıyla aynı tanımları yeniden yüklemek bir planı geçersiz kılmaz. Yapılandırma,
başlatma sırası, ortam, sürüm seçimleri ve sahip/envanter kimlikleri bağlı kalmaya
devam eder.

Son kabul; rolleri, uygulamaları, sağlığı, kaynak izlemelerini, korunan başlatma
tanımlarını, Console'u ve yerel konteynerleri tek bir 15 dakikalık son tarih altında
gözlemler. Açıkça bekleyen bir başlatma veya hazırlık gözlemi bu bütçe içinde
sonuçlanabilir. Değişen niyet veya yabancı sahiplik hemen reddedilir. Kayıp bir okuma
veya süresi dolmuş bir gözlem, sağlıklı olabilecek bir adayı otomatik olarak emekliye
ayırmadan `recovery-required` kaydeder. Makbuzu inceleyin ve eksiksiz hizmet durumunu
uzlaştırın ya da kurtarma isteyin; her iki işlem de belirsiz bir başlatmayı tekrarlamaz.

`af43c7e3` ile derlenen bir CLI, süresi dolan bütçeyi `details.timeoutMs` alanında raporlar.
Bir alt sistem bekleyen bir gözlem sağladığında `details.lastObservation` bunun
aşamasını, nedenini ve raporlanan herhangi bir PID'yi belirtir. Güncellemeyi çevrimdışı
incelediğinizde aynı neden `receipt.error` içinde görünür. Bir `console` gözlemi
bekleyen bir Console yayınını tanımlayabilir. Bir `applications` gözlemi ise
yeni bir işlem nesli bekleyen uygulamayı adlandırabilir.

İncelenmiş özeti uygulamak ilk olarak `draining` durumunu kaydeder. `d52ccdde` içeren
derlemelerde, `consolePublication` barındıran bir plan, mevcut Console ve uygulamalar
hizmet verirken yeni nginx kapsayıcısını tahsis eder. Yerel kimliği, portu,
yapılandırması ve bağlanan derlemesi planla eşleşmelidir. Makbuz, tahsisin ne zaman
başladığını ve bittiğini `consoleAllocation.target` içinde kaydeder. Eski Console
adresini serbest bıraktığında denetleyici aynı kapsayıcıyı başlatır ve derleme
damgasını HTTP üzerinden okur. Kaybolan bir Docker yanıtı, kaydedilen kimliğe göre mutabık kılınır.

`d52ccdde` çalıştıran bir macOS örneğinde launchd, orijinal nginx kapsayıcısı
hâlâ Console adına ve portuna sahipken hizmeti durdurmayı tamamlayabilir. Bu
durumda güncelleme `The canonical Console belongs to another
allocation` hatasını raporlar ve uygulama başlatmayı bekletir. Aynı hata bu derlemede
kurtarmayı da engelleyebilir. Operatör destekli kurtarma planlamadan önce
`plan.consolePublication.containerId` içindeki orijinal kimliği, tahsis makbuzunu
ve HTTP üzerinden sunulan derlemeyi inceleyin. Hizmet veren kimlik doğrulanana kadar
mevcut kapsayıcıyı ve yapılandırmasını koruyun.

`d1068168` ile derlenen koordinatör, gözetimli kapatma sonrasında genel adı hangi
kapsayıcının tuttuğunu doğrular. Seçilen denetleyiciyi başlatmadan önce incelenmiş
önceki kapsayıcıyı tam Docker kimliğiyle serbest bırakır. Docker yanıtı kaybederse
kurtarma işlemi aynı emekliye ayırma makbuzunu kullanarak bu kimliği gözlemler. Genel
adda farklı bir kapsayıcının bulunması işlemi engeller. Hazır bir tahsisin yeniden
kontrol edilmesi, ilk hazır olduğu zamanı korur.

Kabul sırasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen
tamamlanmamış denemeleri iptal edebilir. Halihazırda tamamlanmış bir deneme
yeniden oynatılmadan gözlemlenir. Denetleyici ardından herhangi bir işlemi
durdurmadan önce güncel bir kurtarma sertifikası ve değişmemiş yeniden başlatma
niyeti gerektirir. Yeni bir yedekleme denemesi veya değişmiş etkin revizyon yeni
bir inceleme gerektirir. Hizmet veren denetleyici bu kabul sözleşmesi için
`runtimeRestartAdmissionProtocol: 1` duyurusunu yapar.

Duraklatma, arka uç değişimi boyunca varlığını korur: yeni denetleyici zamanlamaları
geri yüklemeden ve yedekleme etkilerini kabul etmeden önce aynı yerel güncelleme
makbuzunu okur. CLI yanıtı kaybolmuş olsa bile `accepted`, `rolled-back` veya
`aborted` kalıcı olarak kaydedildikten sonra kayıtlı zamanlamalar devam eder. Bekletme
sırasında tek bir kapsamlı gözlemci bir saniye sonra makbuzu yeniden kontrol eder.
Bilinmeyen yedekleme taleplerini asla temizlemez veya operatörün zamanlamalarını
yeniden yazmaz. `omnitron backup schedules` duraklatmayı raporlar; JSON çıktısındaki
`admission` alanı güncelleme özetini/aşamasını veya kanıt eksik ya da geçersizse
bir `unconfirmed` nedenini içerir.

Kabul kapatma öncesinde başarısız olursa güncelleme kendi duraklatmasını serbest
bırakır ve `aborted` kaydeder; uygulamalar geri alma yeniden başlatması olmadan
devam eder. Kaybolan bir serbest bırakma onayı makbuzda `draining` durumunu
bırakır. Bu aşamayı kurtarmak, uygulamaları durdurmadan veya geri yüklemeden
yalnızca aynı planın kabulünü serbest bırakır. `omnitron backend status` tüm
etkinlikleri ve kurtarma engelleyicilerini raporlamaya devam eder.

Her yığın zaten tam olarak kaydedilmiş altyapı koruma incelemesine sahip olmadığı
sürece, geri alma arka ucu da incelenmiş yığın başlatmayı desteklemelidir. Yeni bir
aday kurmak bu yeteneği önceki çalışma zamanına eklemez. Daha eski bir kurulum
için önce `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` ile
yalnızca arka uç geçişini kontrol edin. Bu geçiş incelenip etkinleştirildikten sonra
`local-sync` adımını yeniden hazırlayın. Yalnızca arka uç adımı sahibi ve uygulamaları
korur; sonraki yerel plan bunların yeniden başlatılmasını kapsar ve sahip geri alması
için yükseltilmiş arka ucu saklar. Kapsamı ve kurtarma sözleşmesi için
[arka uç devri](./backend-handoff.md) belgesine bakın.

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` modülünden
`verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`,
`readRuntimeManifest`, `runtimeArtifactDigest` veya `runtimeDigestRecord`
işlevlerini içe aktarır. `inspectRuntimeArtifact`, doğrulanmış bir dosya sistemi
anlık görüntüsü (`RuntimeArtifact`) için bir `assertUnchanged()` denetimi döndürür
ve özet doğrulaması ile son tek geçişli güncellik denetimi arasında yürütülen isteğe
bağlı bir `readDetails` geri çağrısı kabul eder. Değişmiş bir anlık görüntü kanıtı
geçersiz kılar; bu, yürütme veya etkinleştirme için kalıcı bir yetkilendirme değildir.

## Dağıtımı izleme {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef yığını seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı onaylar. Pencereyi kapatmadan önce her neslin başlatılmasını ve sağlığını kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>` seçilen yayınlayıcı ile sabitlenmiş proje ve çerçeve commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını inceleyin. |
| İnceleme | `omnitron pipeline show <id>` ortam değerleri dahil kayıtlı bir tanımı okur. Çıktıyı gizli tutun. Bir yürütme için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Geçiş provası yapma | `omnitron stack prepare-rehearsal <project> <stack> <release>` fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>` incelenmiş uygulama kayıt defterini bu özel kopya üzerinde çalıştırır. |
| Yazma sonrası dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>` dönüş sürümüne, yoklama commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdi ile `omnitron pipeline qualify-recovery` çalıştırır. |
| Kabulü kontrol etme | `omnitron stack check-release <project> <stack> <release>` hedefin bu sürümü kabul edip etmediğini raporlar. Herhangi bir şeyi durdurmadan önce engelleyicilerini inceleyin. |

### Kayıp yanıtı kurtarma {#recover-a-lost-reply}

Önce orijinal çalıştırmayı `omnitron pipeline reconcile <runId>` ile inceleyin. Mutabakat makbuzları okur. Tek başına eksik bir yanıt, alıcının halihazırda işlem yapıp yapmadığını size söyleyemez.

- Seçilen bir sürüm için `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri doğrulayın**. Orijinal `--release`, `--manifest` özetini ve `--node-id` değerini sağlayın. Bu işlem, başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam durdurma için `omnitron stack confirm-stop <project> <stack>` ile **orijinal işlemi doğrulayın**. `--operation`, `--source-node` ve `--source-host` seçeneklerini incelenmiş durdurma işlemiyle eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>`, bir ön koşul başarısız olduktan sonra atlanan uygulamaların önizlemesini gösterir. `--review` sağlamadan önce önerilen listeyi doğrulayın.

### Kesintiye uğramış kurulumu inceleme {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için yetkin bir denetçiyle `omnitron fleet rollout inspect-stage-fence <node>` kullanın. Karşılık gelen Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana bilgisayar ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation` sonlanmış bir yükleyiciyi ve kirasını inceler. Kayıtlı örnek üzerinde yalnızca incelenmiş kirayı emekliye ayırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Makbuzunu çalıştırmayla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'ı arka planda başlatır. Geçerli çalışma dizininde veya herhangi bir üst
dizinde `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek                      | Etki                                                         |
| ---------------------------- | ------------------------------------------------------------ |
| `-c, --config <path>`        | `omnitron.config.ts` için açık yol                           |
| `-p, --project <name>`       | İlk proje adı (varsayılan: CWD'den otomatik algılama)        |
| `-f, --foreground`           | Daemon'ı terminale veya denetleyiciye bağlı çalıştırır       |
| `--no-infra`                 | Docker altyapısı sağlamayı atlar                             |
| `--no-watch`                 | Daemon genelinde dosya izlemeyi devre dışı bırakır           |
| `--master`                   | İlk çalıştırma: bir kümede master olarak yapılandırır        |
| `--slave [host:port]`        | İlk çalıştırma: slave olarak yapılandırır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp`   | Otomatik konsol arayüzü başlatmayı açar/kapatır              |

Ön planda başlatma, kontrolü CLI çıkış işleyicisine değil daemon yaşam döngüsüne devreder. İşlem başlatma sonrasında RPC sunmaya devam eder; kapatma işlemini Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` çağrısı bu durumu bildirir ve ikinci bir denetleyici başlatmadan döner.

### `omnitron down` {#omnitron-down}

Daemon'ı durdurur — bu bağımsız kuruluma ait yönetilen tüm projeleri, stack'leri
ve altyapı kapsayıcılarını zarif bir şekilde durdurur. Genel `--json` seçeneğini
destekler; kapatma başarısız olursa veya daemon'a ulaşılamazsa sıfır olmayan bir
çıkış koduyla sonlanır.

### `omnitron release preflight` {#omnitron-release-preflight}

Derleme aracı kullanılabilirliğini, yapılandırılmış derleyici kapasitesini, etkin
ve kuyruktaki işleri ve paylaşımlı depo yayımlama desteğini inceler. CI veya
ardışık düzen kapıları için `--json` seçeneğini destekler.

### `omnitron release builds [project]` {#omnitron-release-builds}

Denetleyici derleme işlerini listeler; isteğe bağlı olarak kayıtlı tek bir
`[project]` ile sınırlandırılabilir. Ajan veya CI istemcileri için `--json`
seçeneğini destekler.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Kimliğine göre tek bir derleme işini; kapıları, ilerleme durumu ve son hatasıyla
birlikte okur. İş sonlanana kadar aşama geçişlerini izlemek için `--follow`
parametresini geçin; `--json` seçeneğini destekler.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Kuyruktaki veya çalışmakta olan tek bir derleme işini kimliğine göre, diğer
projelerin tuttuğu yuvaları bozmadan iptal eder. `--json` seçeneğini destekler.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanarak yerel
veya uzak bir stack için dağıtım kabul kararını okur. `--json` seçeneğini
destekler ve ret durumunda sıfır olmayan çıkış koduyla sonlanır.

| Seçenek | Etki |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: aynı sahip ve korunan kapsayıcılar üzerinde bir uygulama yeniden başlatmasını inceler |
| `--add-application <name>` | `--infrastructure preserve` ile birlikte, `stoppedStackReconciliation` destekleyen bir alıcı üzerinde tek bir bağımsız uygulama (başlangıç bağımlılıkları veya geçişleri olmayan) eklemeyi inceler |
| `--return-expansion <digest>` | `--infrastructure preserve` ile birlikte, tek uygulamalı bir genişlemeden geri dönüşü inceler (elde edilen incelemeyi `stack start --deployment-review <digest>` komutuna iletin) |
| `--prepared <digest>` | Tam olarak hazırlanmış bir değiştirme kaynağını yeniden denetler |
| `--recovery-release <id>` | Geçirilen şema üzerinde yazma işlemleri için nitelendirilmiş bir dönüş sürümünü inceler |
| `--recovery-run <uuid>` | Kurtarma sürümü için yerel nitelendirme çalıştırma kimliği |
| `--recovery-probe <commit>` | Nitelendirilmiş uygulama kurtarma sondasının tam Git commit'i |
| `--first-write` | Eklemeli bir geçiş için denetlenen uygulamaları ve ilk yazma kabulünü inceler |
| `--verify-run <uuid>` | İlk yazma incelemesi sırasında yerel kapalı bir fiziksel kopyayı yeniden okur |

### `omnitron ping` {#omnitron-ping}

Daemon'ın soketi üzerinden yanıt verip vermediğini yoklar. Çıkış kodu `0`
ulaşılabilir olduğunu; sıfır olmayan bir değer ise daemon'ın kapalı veya
ulaşılamaz olduğunu gösterir. `--json` seçeneğini destekler.

### `omnitron kill` {#omnitron-kill}

`omnitron down` yanıt vermediğinde yerel daemon işlemini zorla sonlandırır.
Uygulamaların zarif bir şekilde boşaltılmasını gerçekleştirmez; sonrasında çalışan
işlemleri ve sahip makbuzlarını inceleyin.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platformun işlemlerini işletim sistemine kaydeder. Yerleşik modda sahip,
bağımsız koruyucu (guardian) arka ucu denetlerken uygulamaları çalışır durumda
tutar. Bağlı modda daemon uygulama işlemlerinin de sahibidir; bu nedenle
arızalanması bu işlemleri kesintiye uğratabilir. İşletim sistemi denetimi ve
uygulama denetimi ayrı sorumluluklara sahiptir.

| Komut | Etki |
| ------- | ------ |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik mod, arka ucun ve sahibin durdurulmuş olmasını gerektirir |
| `omnitron service install --prepare` | İşlemleri durdurmadan bağımsız sahip/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Kurulu bir sahip sürümünü seçilen koruyucu/arka uçtan ayrı olarak hazırlar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Özel Linux servis hesabı, denetlenmiş denetim kaydını yayımlar ve bir öncekini korur. |
| `omnitron service system-pair <action>` | Ana makine yöneticisi özel systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma, birebir eşleşen inceleme gerektirir. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Özel Linux servis kimliği altında korunan her iki çalışma zamanı önizlemesini okur. |
| `omnitron service system-transition <operation>` | İncelenmiş bir systemd çifti geçişini (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`) denetler; `--recovery-review`, uyumsuz ve reddedilmiş doğrudan bir operatörü değiştirirken önceki bir `prepared.json` dosyasının SHA-256 özetini de kabul eder (gizli `omnitron service system-seal`, onaylanmamış bir doğrudan hazırlığı mühürler). |
| `omnitron service receiver-completion --request <base64url>` | Çözümlenmemiş pasif bir alıcı kurulumunu, yüklemeyi yeniden oynatmadan bağımsız bir denetçi aracılığıyla korunan doğrulanmış kaynağından tamamlar. |
| `omnitron service receiver-retention --request <base64url>` | Olağan bir ardıl kurulumdan sonra önceki bir pasif alıcı aşamasından yalnızca doğrulanmış yinelenen `source/` ve `runtime.tgz` dosyalarını kullanımdan kaldırır. |
| `omnitron service user-enrollment --request <input>` | Salt okunur Linux kullanıcı yöneticisi kayıt incelemesi (`--json` gereklidir; kira sınaması veya değişiklik üretmez). |
| `omnitron service user-operator <operation> --review <digest>` | Etkin Fleet kiralaması altında nitelendirilmiş, etkin olmayan bir Linux kullanıcı yöneticisi operatörünü (`inbox`, `place`, `inspect`) alır veya inceler. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Herhangi bir değişiklik üretmeden etkin Fleet kiralaması altında bir Linux kullanıcı yöneticisi önerisi hazırlar. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Kayıtlı ana makinede doğrulanmış bir operatörü ve Fleet kullanıcı planını bağlar (veya korunan onayı inceler). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Etkin Fleet kiralaması altında onaylanmış kesin kullanıcı yöneticisi komutunu bir kez yürütür (`execute`) veya gözlemler (`observe`) (gizli `omnitron service user-pair-maintenance --selector <hex>` çalışanı, incelenen ağ geçidi bekletmelerini yönetir). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Bir Linux sistem teslim geçişi sırasında eski bir pasif hazırlama çitini inceler veya kurtarır |
| `omnitron service recover-installation` | Kesintiye uğramış bir işletim sistemi servis kurulumunu inceler veya kurtarır |
| `omnitron service uninstall` | Denetlenen daemon'ı durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetim yapıp yapmadığını ve ne bildirdiğini gösterir |

Hazırlık, her iki rolü de varsayılan olarak seçilen mühürlü çalışma zamanına atar.
`--owner-runtime`, halihazırda kurulu ve doğrulanmış başka bir sahibi tam SHA-256
özetiyle seçer. Yerel yürütülebilir dosyası ve beyan edilen yetenekleri, seçilen
arka ucu karşılamalıdır. İncelenen kapatma işleminden sonra aynı sahip özeti,
seçilen arka uç özeti ve servis kapsamı ile kurulum yapın. Farklı kurulu rolleri
incelemek için durdurulmuş durumdayken `service install --prepare` komutunu
tekrarlayın. Kaydedilen plan hâlâ aynı örneğe, yürütme dizinine, kapsama ve
yerel servislere ait olmalıdır; doğrulanmış özel ortamı, geçerli kabukta
bulunmayan gizli bilgiler dahil olmak üzere eksiksiz korunur. Geçersiz kayıtlı
kayıtlar hazırlığı reddeder. Kurulum, çalışma zamanı işlem kilidi altında katı
rol eşleşmesini korur ve durdurulmuş işlemler ile dingin (quiescent) yerel
servisler gerektirir; tek başına eksik bir PID yeterli değildir. Servisleri
durdurmaz, bir yedek seçmez veya eski bir sahibin yeteneklerini otomatik olarak
yükseltmez. Yalnızca arka uç güncellemeleri `backend upgrade` kullanır ve mevcut
sahibi korur.

| Platform | Kapsam (`--scope user\|system`) | Yazılan dosya |
| -------- | ------------------------------ | ------------- |
| macOS | `user` (master için varsayılan) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |
| Linux | `system` (slave için varsayılan) | `/etc/systemd/system/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |

**Yeniden başlatmalar yalnızca çökme durumundadır**, bu nedenle `up` ve `down`
önceki anlamlarını korur. Zarif bir `omnitron down` komutu 0 ile çıkar ve kapalı
kalır; bir çökme veya `SIGKILL` olağan dışı bir şekilde sonlanır ve yeniden
başlatılır (launchd'de `KeepAlive={SuccessfulExit:false}`, systemd'de
`Restart=on-failure`). Servisin kurulması `down` komutunu elinizden almaz.

Bağlı modda denetleyici, `omnitron up` komutunun çatalladığı aynı
`daemon-entry.js` dosyasını çalıştırır — iki başlatıcıya sahip tek bir daemon
kod yolu — ve bu giriş noktası tek örnekli bir pid koruması tuttuğu için ikisi
asla aynı anda bağlanamaz.

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9 sürümünden itibaren, bir kaynak uygulamayı başlatmak veya
yeniden başlatmak, başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Uygulama
kaynak dosyaları değişmemiş olsa bile onarılmış bir paket kurulumu yeniden çözümlenir.
CLI ve RPC yalnızca çevrimiçi olduğu doğrulanan uygulamalar için başarı bildirir;
yeniden denemeden önce başarısız olmuş veya devam eden bir başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanı pnpm hook'unu ve dağıtım kilit dosyasını (lockfile) hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir; `--reuse-only <digest>` doğrulanmış bir derlemeyi yeniden derlemeden tekrar kullanır |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, durdurulmuş bir yerel çalışma ağacını incelenen altyapı üzerinde başlatır ve izlemeye devam eder. Tek seferlik çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>] [--explain]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir stack için, SDK çıktılarını ve mevcut sahip nesillerini (owner generations) kayıtlı yenileme makbuzlarıyla (refresh receipts) karşılaştırır. `--explain`, sahiple iletişim kurmadan (`admission: "not-checked"`) yerel kayıt defteri meta verileri, checkout revizyonu/ağacı, kilit dosyası/girdiler, çözümlenmiş SDK sürümleri ve `previous.identity` (`device-changed-without-uuid`; yeni macOS makbuzları APFS birim UUID + inode bağlar) üzerinde çevrimdışı bir tanılama çalıştırır. Global `--json` bayrağını destekler. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Diğer stack'lere dokunmadan, değişmemiş ve kabul edilmiş bir registry SDK üzerinde yeni bir `preserve` başlatmasını (veya bildirilen `staticCheckoutFiles` ile sınırlı bir değişikliği) onaylar. Depo nesne biçimiyle eşleşen tam küçük harfli SHA-1 (40 hex) veya SHA-256 (64 hex) tüketici commit kimliklerini kabul eder. |
| `omnitron sdk prepare [checkout] --check` | Bir sonraki geliştirme seçiminin kurtarma anlık görüntüsü (recovery snapshot) gerektirip gerektirmediğini öğrenin. Tüketiciler hizmet verirken bunu korumak için `--check` bayrağını çıkarın. |
| `omnitron sdk reconcile --stack <name> --check` | Kayıtlı bir SDK başlatmasını sahiple karşılaştırarak inceler. Onaylanmış (acknowledged) bir başlatmayı doğrulamak için `--check` bayrağını çıkarın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuş durumdayken mevcut dosyaları inceler. `--review <digest>` incelenen durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Açık geri alma yapıtlarıyla (rollback artifacts) incelenmiş dondurulmuş bir registry SDK geçişini geri yükler veya hazırlar (tam SHA-1/SHA-256 tüketici nesne kimliklerini doğrular; önceki SDK makbuzu olmayan ilk geçişte, `plan.before.rollbackPatch` altında geri alma için tam olarak commit edilmiş bir `@omnitron-dev/prism` yamasını saklayabilir; farklı bir pnpm sürümünü sabitleyen eş yerel bir projeyi incelerken `OMNITRON_SDK_INSPECTION_PNPM` değişkenini mutlak bir pnpm ikili dosya yoluna ayarlayın) |
| `omnitron sdk vendored` | Commit edilmiş SDK arşivlerini geri yükler ve kilit dosyası bütünlüğünü, kurulu dosyaları ve geçişli (transitive) paketleri doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan korunan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` parametresini kabul eder. Geliştirici seçimi
makineye özeldir (machine-local). İzleyici (watcher) `sdk dev` komutunun ön planında
çalışır; seçimi kaydetmek arka planda bir izleyici oluşturmaz. Bu komutu çalışır
durumda tutun veya çıktıktan sonra yeniden başlatın.

`recover`, doğrulanmış dosya sahipliğine ve durdurulmuş kaynak uygulamalara sahip
korunmuş bir geçiş gerektirir. `--stack` ile adlandırılmış yerel stack'i de denetler.
Kesintiye uğramış bir derleme veya kurulum öncesinde sahipliği kaydedilmemiş ilgisiz
düzenlemelerin veya çıktıların üzerine yazmayı reddeder. Kurtarma işlemi baytları
ve bağlamaları geri yükler; uygulamaları yeniden başlatmaz veya hazır olduklarını
onaylamaz. Çalışmaya devam etmeden önce `sdk status` çıktısını ve incelenen stack
durumunu denetleyin.

Omnitron 0.4.9 sürümünden itibaren `sdk status`, mevcut Turbo derleme girdilerini,
yerel (native) Node üreticisini ve çıktı özetlerini (digest) de doğrular. Yalnızca
kaydedilmiş derleme kontrol noktasıyla (checkpoint) eşleştiklerinde güncel bir
derleme bildirir. Değişen kaynaklar veya bağımlılıklar, tamamlanmamış bir derleme
ya da daha eski bir kontrol noktası yeniden derleme için `sdk dev` gerektirir;
inceleme komutu hiçbir zaman kurulum, derleme veya uygulama yeniden başlatması yapmaz.

Doğrulanmış bir registry SDK kurulumu çalıştıran bir stack için `sdk status --stack`,
kabul edilmiş bir `local-sync` çalışma zamanı güncellemeleri zinciri tarafından
üretilen yeni uygulama nesillerini de doğrular (bağlı bir `registeredPath` fiziksel
`root` konumuna çözümlendiğinde ve hizmet veren nesiller, sahip kimliği, korunan
durdurma kimliği ve envanter; hazırlama, kabul etme, geri yükleme ve onaylama
aşamalarında eşleştiğinde `runtime update prepare` tarafından eklenen salt okunur
`registrySdk` temel referansını kullanır). `registrySdk` yalnızca `sdk status --stack`
için bir temel referans kanıtıdır — kurulum makbuzlarını asla değiştirmez veya
SDK seçimi, kurtarma, uzlaştırma (reconciliation) ya da geçiş (migration) yetkisi
vermez; ayrıca iptal edilmiş bir plan, geri alma, düz durdurma/başlatma,
`preservationRenewal` veya değişmiş bir checkout tarafından oluşturulamaz. SDK
koruma işlemi sırasında ilerleme satırları; tamamlanan normal dosyaları, sembolik
bağlantıları ve mantıksal MiB miktarını en fazla her 2 saniyede bir (ve `verify`
aşamasında bir kez) bildirir.

SDK izlemesi, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9
sürümünden itibaren izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini
takip eder; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri
karar verir. Üreteçler (generators) ve paylaşılan yapılandırma dahil olmak üzere
derleme girdilerini Turbo'da bildirin. Desteklenmeyen veya sınırlandırılmamış
izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler
birleştirilir (coalesce) ve bir derleme sırasında yapılan düzenlemeler sonrasında
işlenir. Üretilen çıktılar ve kurulu bağımlılıklar bir yeniden derleme döngüsünü
tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

Bir *proje*, birden fazla adlandırılmış stack içeren tek bir depodur. Depoyu bir
kez kaydedin; alt dizin yapılandırmaları bu sahibe stack katkısı sağlar. Birleştirme
ve güvenli konsolidasyon için bkz. [projeler ve stack'ler](./projects.md).

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu bir kez kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Her kaynak stack'i içe aktarır; isteğe bağlı `--registration` daha eski bir ad alanını (namespace) korur |
| `omnitron project configuration detach <project> <name>` | İçe aktarılmış bir kaynağı uygulamaları yeniden başlatmadan bağımsız bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıklar ve kapsam uyarıları; global `--json` bayrağını destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini (bootstraps) tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Stack yönetimi {#stack-management}

*Stack*, bir proje içinde adlandırılmış bir ortamdır (tipik değerler: `dev`, `staging`, `prod`). Stack'ler, dağıtımları ve altyapıyı projenin uygulamalarının bir alt kümesiyle sınırlar.

| Komut | Etki |
| ------- | ------ |
| `omnitron stack list [-p project]` (takma ad `stacks list`) | Tüm projelerdeki tüm stack'ler (`-p, --project` ile filtreleyin) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir stack oluşturur (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir stack'i siler |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stack içindeki uygulama bazında durum (ve isteğe bağlı uzak dağıtım onay beklemesi) |
| `omnitron stack progress <project> [stack]` | İşlem kimliği ve varsa sürüm kimliği dahil olmak üzere stack, düğüm ve uygulama başına en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesinde salt okunur ön koşul kontrolleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı (`--checkout-restart`, checkout ağ geçidi yeniden başlatma kurtarmasından önceki bir yerel arka uca köprü kurar). Uygulamaları bulduğu şekilde durdurulmuş veya çalışır halde bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Korunan konteynerlere sahip, çalışan bir yerel working-tree stack'inde [yerel ağ geçidi Lua yeniden yüklemesinin](#reload-local-gateway) yönetici önizlemesi veya onayı (`--revalidate`, bir Docker yeniden başlatmasından sonra kontrol eder). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Uygulamaları başlatmadan, soğuk başlatma sonrasında bir yerel ağ geçidi değişikliğini inceleyin.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Yapılandırılmış depodan eksik bir sürümü alır, hedef kabulünü denetler ve arşivleri yerel veya uzak bir stack üzerinde hazırlar |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Stack'i başlatır. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. `--infrastructure preserve` ile `--add-application` / `--return-expansion`, tek uygulamalı bir genişletmeyi uygular veya geri alır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel stack'i kayıtlı kaynağından başlatır ve sürüm seçimini temizler. Yalnızca sürüm (release-only) stack'leri bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme durdurmasındaki düğümlerde tutulan sürümü devam ettirir. Kısmi ve onaylanmamış sonuçlar sıfır olmayan çıkış koduyla sonlanır. `--json` çıktısındaki her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ile her hedefi inceleyin. Varsayılan davranış birimleri (volume) koruyarak uygulamaları ve konteynerleri durdurur. Konteynerleri ve sahipliği koruyarak yalnızca uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti (digest) kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını (konteynerler, portlar) gösterir |

Yalnızca uygulamalara yönelik bir bakım durdurması, otomatik uygulama devam ettirmeyi de devre dışı bırakır ve seçili sürümü korur. Bir arka uç veya sahip yeniden başlatması uygulamayı tekrar başlatmaz; açık bir `stack start` komutu kullanın. Her iki durdurma modu da aynı izinleri, incelemeyi, yürütme bariyerini (execution fence) ve düğüm başına makbuzları paylaşır. Korumayı onaylayamayan eski bir uzak düğüm, yıkıcı bir geri dönüş (fallback) almak yerine hazırlığı engeller. Bkz. [onaylanmış stack durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatmasından sonra {#revalidate-local}

Aynı konteynerler yeniden sağlıklıysa ancak gözlemlenen nesilleri (generation) değişmişse, bir yönetici çalışan arka uç üzerindeki kanıtları inceleyebilir. Bu işlem; kendi altyapısına sahip kayıtlı bir yerel stack, korunmuş bir tahsis (allocation) ve mevcut bir koruma başlatma onayı (preserve startup approval) gerektirir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, stack'i, konteyner kimliklerini ve değişiklikleri karşılaştırın. Onaylayıp onaylamamaya karar vermeden önce `data.launch` alanını inceleyin.

| Ne değişti? | `data.launch` | Onayın etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kayıtlı başlatma onayı güncel kalır. |
| Yalnızca yerel (native) gözlem farklı | `renew` | Omnitron, bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme yeni gözlemi alır. Kayıtlı başlatma değişmeden kalır. |

Başlatmanın kendi incelemesine ihtiyacı varsa, bunu `omnitron stack start sample dev --infrastructure preserve --dry-run` ile inceleyin.

Onaylamak için tam `data.digest` değerini `omnitron stack revalidate sample dev --review <digest>` komutuna iletin. Bu işlem konteynerleri yeniden denetler. Değiştirilmiş bir konteyner veya değişen bir sahip, yapılandırma ya da ingress bağlaması onayı engeller. Bu adımların hiçbiri uygulamaları başlatmaz, konteyner sağlamaz (provision), sürüm seçmez veya migrasyon çalıştırmaz.

### Yerel bir ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi konteynerine sahip, bağımsız sahipli çalışan bir yerel working-tree stack'inde bir yönetici; uygulamaları durdurmadan veya konteyneri değiştirmeden, iki farklı 40 karakterlik Git commit'i arasında değiştirilmiş mevcut tek bir `lua/*.lua` dosyasını (`0644` modu) inceleyip yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme, her iki commit'i yerel Git nesnelerinden okur; HEAD, Git dizini (index) ve canlı bağlanmış (mounted) dosyaların `--to` ile eşleştiğini doğrular; dört salt okunur ağ geçidi bağlamasını (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`) doğrular ve 64 karakterlik bir SHA-256 `digest` ile birlikte `operation: "reload"` (veya daha önce onaylanmış bir yeniden yükleme yalnızca izleyici mutabakatı bekliyorsa `"adopt"`) döndürür. `--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme, OpenResty yapılandırmasını test eder, `~/.omnitron/gateway-reloads/<container-id>/checkout.json` altına özel bir niyet makbuzu (intent receipt) kaydeder, bir `HUP` sinyali gönderir, aynı ana süreç (master) altında yeni işçi süreçlerin (worker) devreye girmesini bekler ve kayıtlı başlatma onayını yalnızca `launch` değeri `renew` olduğunda yeniler. Onay sırasında RPC onay bildirimi (acknowledgement) kaybolursa, CLI `outcome: "unknown"` ile sıfır olmayan bir çıkış koduyla sonlanır ve otomatik olarak yeniden denemez; başka bir işlem yapmadan önce stack'i inceleyin ve önizlemeyi tekrar çalıştırın.

Devre dışı bırakılmış bir yerel stack için, geçerli tamamlanmış `--keep-infrastructure` durdurmasıyla birlikte `--retained-stop <uuid>` kullanın (etkin bir altyapı izleyicisinin çalışmadığı soğuk bir ağ geçidi durdurması `stack stop --keep-infrastructure --dry-run` içinde `coldGateway: true` ayarlar ve `retainedGatewaySha256` değerini kaydederek bağımsız envanter onayının yanı sıra açık bir `--review <digest>` gerektirir). `--revalidate` ve `--retained-stop` birbirini dışlar ve `--retained-stop` küçük harfli bir v4 UUID olmalıdır. Korunan her konteyner kimliğini, başlangıç zamanını ve Lua karmasını (hash) kontrol edin. `--review <digest>` eklerken aynı commit'leri ve durdurma UUID'sini koruyun. Önizleme ve onay `savedStart: null` ve `launch: "separate-review-required"` raporlar. Uygulamalar durdurulmuş halde kalır. Ağ geçidi makbuzu bir SDK, yedekleme veya veritabanı migrasyonu için yetki vermez.

### Korunan altyapı ile yeniden başlatma {#restart-with-preserved-infrastructure}

Korunan bir sürüm için, yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenen durdurmadan sonra, tam olarak o başlatma için döndürülen özeti kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması, sürüm kabulünü ve yerel altyapı kanıtlarını yeniden kontrol eder. Sağlama (provisioning), kurulum, migrasyonlar, statik yüklemeler ve ortam sağlama adımlarını atlar; bir uyuşmazlık durumunda başlatmayı reddeder. Bir çalışma zamanı veya kurulu yol değişikliği önceki özeti geçersiz kılabilir ve yeni bir inceleme gerektirebilir.

`stack stop --keep-infrastructure` kalıcı olarak koruma politikasını seçer. Düz bir başlatma veya otomatik başlatma, bunu sessizce mutabakat (reconciliation) ile değiştiremez. Açık `--infrastructure reconcile` seçeneği, ayrıca incelenen bir sağlama, kurulum ve migrasyon işlemidir. Sorumluluk sınırı için bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console içinde **Stacks → Diagnose** altında görünür. JSON çıktısı `checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred` kapsamını içerir. Çıkış kodu `0`, ön koşul kontrollerinin (muhtemelen planlanmış oluşturma/indirmelerle birlikte) geçtiği; `1`, engelleyicilerin bulunduğu; `2`, kanıtların eksik olduğu veya isteğin başarısız olduğu anlamına gelir. Başarılı bir ön koşul kontrolü veritabanı migrasyonlarını veya uygulama başlatmayı onaylamaz. Herhangi bir sağlama veya migrasyon gerçekleştirilmez.

Yerel Docker kontrolleri; bildirilen konteyner sahipliğini, spesifikasyon değişikliklerini, sağlığı, imaj ve adlandırılmış birim (named-volume) kullanılabilirliğini, bind mount'ları ve ana makine port çakışmalarını içerir. Uzak hedef ana makine kontrolleri açıkça eksik kalır; `infra inspect` ve `node check` tamamlayıcı kanıt sağlar. Proje yapılandırması, arka plan hizmetinin (daemon) yüklediği yapılandırmadır; proje yapılandırma dosyalarını düzenledikten sonra onu yeniden yükleyin.

### Durdurulmuş bir stack'i incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Neyi tesis eder |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Yetkin derleme makinesinde taşınabilir dağıtım bildirimlerini yakalar. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana makine yapılandırmasını ve birim özetlerini (digest) okur. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu bir özel yapılandırmayı doğrular (attest) ve Linux alıcısında kısa ömürlü pasif bir kuruluma yetki verir. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini (ticket) kullanarak incelenmiş ana makine yapılandırmalarını kurar. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış (salted) parmak izlerini kullanarak, verilmiş Monero mainnet alt adreslerini bir cüzdana karşı kontrol eder. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Durdurulmuş bir stack'in sürümünü ve alıcısını inceler. Döndürülen özeti `--review` seçeneğine iletmek bu yerleşimi kaydeder (başlatmaları `stack confirm-start --journal-run <ids...>` ile onaylayın). |

Bir yerleşim kararı hedefi belirler. Başlatma sonrasında çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch` tek bir uygulama için kaynak izlemeyi kontrol eder. Kaydını incelemek için `omnitron watch status <app>` (mevcut olduğunda `Source build <state> · attempt <N> · accepted <N|none>` çıktısını verir), süreç çalışırken izlemeyi bekletmek için `omnitron watch suspend <app>` ve gelecekteki değişiklikler için bu kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` komutunu kullanın.

Bu komutlar bir `[app]` argümanı kabul eder. Uygulama belirtilmediğinde yönetilen **tüm** uygulamalar üzerinde işlem yaparlar.

`start`, `stop` ve `restart` yalnızca metin çıktısı üretir ve bir eylemi başlatmadan önce `--json` ile `OMNITRON_OUTPUT=json` seçeneklerini reddeder. İşlem sonucunda oluşan uygulama durumunu yapılandırılmış biçimde gözlemlemek için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Adlandırılmış bir uygulamayı çalışan daemon üzerinden başlatır. Filo genelinde bir başlatma işlemi durdurulmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçilen uygulamaları durdurur. Zorla durdurma istemek için `--force` geçirin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Adlandırılmış bir bootstrap uygulaması için gözetim altındaki alt süreçleri sırayla yeniden yükler; ilk alt süreç hatasında, kimlik değişikliğinde veya 30 saniyelik sağlık zaman aşımında durur. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam bir yeniden başlatma tetikler. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam bir uygulama adı kullanın. Mevcut bir uygulama, proje yeniden yüklendikten sonra dahil olmak üzere kayıtlı başlatma tanımını kullanır. İki yığın tarafından paylaşılan kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tanıtıcı eksik olduğunda start ve restart eşleşen proje ve yığından bir bildirim kabul eder. Adlandırılmış bir başlatma daemon'a ulaşamazsa hata ile çıkar. Daemon'ı `omnitron up` ile başlatmak yapılandırılmış yığınlarını da başlatabilir. Yönetilen her uygulamayı hedeflemek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. Daemon'ın kullanılamadığına dair bir mesajdan veya kopan bir bağlantıdan sonra körü körüne yeniden denemek yerine, gözlemlenen uygulama durumunu her zaman `omnitron list --json` ile doğrulayın. Açıkça daemon'ı kapatmak için `omnitron down` kullanın.

Adlandırılmış bir `stop`, geçerli süreç grubunu kontrol eder; etkin bir yığında uygulama dışlamasını kalıcı hale **getirmez**. Daha sonraki bir yığın başlatması veya önyükleme kurtarması bu uygulamayı yeniden başlatabilir. Başarılı bir durdurma alındısını, bir portun veya iş yükü kimliğinin yerine geçecek bir süreç için kullanılabilir kalacağının garantisi olarak kullanmayın. `stack stop` **tüm yığın** için kalıcı niyet kaydeder; kardeş uygulamalar etkin kalırken tek bir uygulamayı dışlamanın yerini tutmaz. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) alt düzey sınırı sağlar, ancak herkese açık uygulama bazlı yaşam döngüsü henüz bu garantiyi sunmaz.

## Bilgi {#information}

| Komut | Etki |
| ------- | ------ |
| `omnitron list` (takma ad `ls`) | Uygulama başına bir satır, ardından topoloji süreci başına bir satır |
| `omnitron status` | Daemon genelinde özet (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenen ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç şablonu yazar. Mevcut bir yapılandırmanın üzerine yazmak onay veya açıkça `--force` gerektirir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için çerçeve bildirimlerini ve yapılandırmayı önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` çıkış koduyla sonlanır. Etkileşimsiz değiştirme `--force` gerektirir. Omnitron 0.4.15'ten itibaren `--automation`, `--database` ve `--service`, yeni bir [proje başlangıcı](./projects.md#choose-a-project) için bağımsız yetenekler seçer. Mevcut çalışma alanları için [kayıt rehberini](./projects.md#bring-an-existing-project) izleyin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır, uygulamanın süreç topolojisindeki bir girdidir ve sütunlarından ikisi tek bir sayının ifade edemeyeceği bir bilgiyi aktarır.

Bir havuz girdisi — `instances > 1` bildiren bir girdi — birden fazla süreç çalıştırır ve satır bunlardan birinin PID'sini yazdırır; bu nedenle canlı çalışan sayısını da gösterir: `transform (worker) ×2`. Bu sayı topolojinin bildirdiğinden saptığında sarı renkte `×1/2` olarak gösterilir; `doctor` aynı sapmayı bir bulgu olarak raporlar.

`RST`, o satırın yeniden başlatmalarını sayan bir mekanizma olmadığında `0` değil `-` gösterir. Gözetmen her alt süreç için bir yeniden başlatma sayısı tutar ve bir havuz bir gözetmen alt süreci değildir; dolayısıyla bir havuz satırı için dürüst yanıt bunun izlenmediğidir. `0`, "hiç yeniden başlatılmadı" ile "sayılmıyor" durumlarının aynı görünmesine yol açardı.

`UPTIME`, uygulamanın değil, satırın PID'sini yazdırdığı sürecin çalışma süresidir. Bir haftadır ayakta olan bir uygulamanın altında bir saat önce yeniden başlatılan bir alt süreç bir saat olarak görünür.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Komut, Console **System** ile aynı sınırlı toplayıcıları kullanır. Adlandırılmış bir düğüm, kimliği doğrulanmış ağ (mesh) üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, tamlığı ve tam anlık görüntüyü içerir. Toplayıcı bazındaki hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; kullanılamayan, bayat veya kısmi bir okumayı ya da çok ileride olan bir ana bilgisayar saatini gösterir. JSON yine de başarılı olan tüm ölçümleri içerir.

Bir yığın başlatma işlemi de sonucunu JSON olarak sunar. `outcome: "confirmed"` durumu; çalışan bir yığın, raporlanan her uygulamanın çevrimiçi olmasını ve eksik altyapı veya düğüm bulunmamasını gerektirir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Yerleşik (resident) mod, bağımsız sahip ve arka uç koruyucu (guardian) servislerini kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip hatası sınırları için [arka uç değiştirme](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri canlı takip eder. Daemon'ın kendi günlüğünü okumak için `[app]` argümanını atlayın.

| Seçenek | Etki |
| ------ | ------ |
| `-f, --follow` | Yeni girdileri akış olarak izler |
| `-n, --lines <N>` | Son N girdiyi gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için minimum önem düzeyi. Tam eşleşme için `unknown` veya uygulama tarafından tanımlanan bir düzey kullanın. |
| `-g, --grep <pattern>` | İleti düzenli ifadesine göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışıyken otomatik yedek) |
| `--status` | Yerel yakalama, kalıcı kuyruk ve veritabanı işleme durumunu gösterir |
| `--node <name-or-id>` | Kayıtlı bir uzak düğümden çoğaltılmış kayıtları okur; asla yerel dosyalara geri düşmez |

Üretim ortamı tanılaması için tam uygulama tanıtıcısını kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik ön ekini çözümler ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file` birlikte kullanılamaz. Yerel makine için `--node` seçeneğini atlayın. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Süreç bazında canlı durumu, CPU'yu, RSS belleğini ve yeniden başlatma sayılarını gösteren etkileşimli terminal panosu. Çıkmak için `q` tuşuna basın; `--json` seçeneğini reddeder.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden elde edilen bileşik daemon ve uygulama sağlık raporu. Tam daemon özeti için `[app]` argümanını atlayın; `--json` seçeneğini destekler ve genel durum bozulmuş veya sağlıksız olduğunda sıfır olmayan bir çıkış koduyla sonlanır.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Güncel CPU, bellek, gecikme, RPC sayaçları ve metrik depolama onayının (`storage.status`) anlık görüntüsü. `--json` seçeneğini destekler.

| Seçenek | Etki |
| --- | --- |
| `--local-postgres-waits` | Yerel kontrol düzlemi PostgreSQL profilini kullanarak toplam beklemeleri, tablo sayaçlarını, tüm veritabanı `databaseBytes` değerini, ilişki boyutlarını (`metrics_samples`, `logs`, `sync_ingested`) ve `metrics_samples` indeks boyutlarını/taramalarını inceler |

### `omnitron telemetry reset` {#telemetry-reset}

Yöneticiler metrikleri ve operasyonel günlükleri CLI veya Console üzerinden ayrı ayrı sıfırlayabilir.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Yöneticiler seçilen geçmişin boyutunu `--dry-run` (varsayılan) ile önizleyebilir. `--scope`, `metrics`, `logs` veya `both` değerlerini kabul eder. `--review` ve `--receipt` küçük harfli bir v4 UUID gerektirir ve birbirleriyle ya da `--dry-run` ile birlikte kullanılamaz; yinelenen `--scope`, `--review` veya `--receipt` bayrakları ve fazla konumsal argümanlar reddedilir. Sıfırlama işlemi, denetleyicinin PostgreSQL veritabanındaki (`public.metrics_samples` ve/veya `public.logs`) tüm uygulamalar için bu geçmişi, senkronize kopyalar da dahil olmak üzere kalıcı olarak siler. Denetim kayıtları, senkronizasyon alındıları, günlük dosyaları, yedekler ve uzak veritabanları bozulmadan kalır. Sıfırlamadan sonra kuyruktaki veya yeni girdiler görünebilir.

İki dakika içinde aynı oturum ve kapsamda `--review <uuid>` ile bir kez onaylayın. Başlatma öncesi doğrulama hataları `outcome: "not-started"` bildirir. Onay yanıtı kaybolursa CLI `1` çıkış koduyla sonlanır ve `{ scope, outcome: "unknown", receiptCommand }` döndürür; sıfırlamayı tekrarlamak yerine aynı kapsamla `--receipt <uuid>` seçeneğini inceleyin.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, beyan edilen hazırlık durumunu (readiness) ve HTTP/TCP erişilebilirliğini denetler. Canlı bir süreç veya HTTP 200 yanıtı, başarısız olmuş bir uygulama denetimini geçersiz kılamaz. Uygulama adı verilmediğinde her yerel uygulamayı ve beyan edilen yığın altyapısını kapsar.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` kullanın. Herhangi bir denetim bozulmuş veya sağlıksız olduğunda hem insan okunabilir hem de JSON modları 1 çıkış koduyla sonlanır; JSON çıktısı tekil denetimleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Kayıt defterinde henüz izlenmeyen Omnitron tarafından yönetilen süreçleri ve kapsayıcıları ortaya çıkarmak için `OmnitronDiscovery.scanAll` üzerinden yerel Docker kapsayıcılarını ve kayıtlı SSH ana bilgisayarlarını tarar. Mevcut bir filoyu devralırken kullanışlıdır.

## Ölçeklendirme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında beyan edilmiş bir süreç havuzunu yeniden boyutlandırır. Süreç adı zorunludur; klasik uygulamalar ve tekil (singleton) süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tam sayı olmalıdır. Sabit bir havuz, 1'den yapılandırılmış `maxInstances` değerine kadar (bir üst sınır yapılandırılmadığında beyan edilen boyuta kadar) değer kabul eder. Otomatik bir havuz, beyan edilen başlangıç boyutunu alt sınır olarak korur ve yapılandırılmış üst sınırını ya da belirtilmediğinde başlangıç boyutunun dört katını kullanır.

Bu işlem, yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını yeniden yazmaz; yeniden başlatma beyan edilen boyutu geri yükler ve otomatik ölçeklendirme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını raporlar. Ajanlar için `omnitron --json scale <app> <count> --process <name>` komutu isteği, gözlemi ve `lifetime: "until-restart"` alanını döndürür. Gönderilen bir istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa, yeniden denemeden önce bu havuzu inceleyin.

Sahip `processPoolResize@1` yeteneğini duyurmalıdır. Daha eski bir sahip, uygulamada değişiklik yapmadan isteği reddeder. Yalnızca arka ucu güncellemek çalışan bir sahibe bu yeteneği eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulum üzerinden tek bir tarama yaparak sorunları, onları tanımlayan kanıtlarla ve düzelten komutla birlikte raporlar.

Daemon üzerinden geçmek yerine veritabanını doğrudan okur; çünkü şeması kaybolmuş bir daemon bile RPC isteklerine sorunsuz yanıt vermeye devam eder.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar; dolayısıyla bu tablo, çıktının kullandığı listeyle birebir aynıdır:

| Alan | Neye baktığı |
| ---- | ------------ |
| `daemon` | Yanıt verip vermediği, ne kadar hızlı olduğu, yakın zamanda yeniden başlayıp başlamadığı ve metrikleri toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ve alt süreçleri ile talep ettikleri portların yanıt verdikleri portlarla uyumu |
| `disk` | Örnek dosya sistemindeki boş alan ile Linux RAID veya NVMe sağlığı. [Bir depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerleri, yerleşik yoklama güncelliği (`infra.health-probe`), depolama/MinIO kapasite payları ve iş ilkesi kapsamı (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), yayımlanan portları ve yığından ayrılmış konteynerler |
| `db` | Erişilebilirlik, daemon'ın ihtiyaç duyduğu tablolar, bekleyen migrasyonlar ve `public.logs` ile `public.metrics_samples` tablolarındaki tablo boyutu/şişmesi (en eski satır yaşı ve `omnitron telemetry reset --scope <metrics\|logs> --dry-run` önizlemesi için yönlendirme dahil) |
| `build` | Derleme çıktısından daha yeni olan kaynaklar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski bir daemon |
| `webapp` | Konsolun sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşmadığı |
| `logs` | Günün hatalarına tek bir mesajın hakim olması; tek bir mesaj öne çıkmazken tekrarların baskın olması; satırların iki kez kaydedilmesi; bir işlemin sınırsız biçimde yeniden denenmesi |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek ölçümünün ulaşıp ulaşmadığı |
| `project` | Kayıtlı her projenin yapılandırması (daemon'dan almak yerine dosyadan okunur) |
| `auth` | Hangi RPC yöntemlerinin kimlik bilgisi olmadan yanıt verdiği ve daemon'a bu ana makine dışından erişilip erişilemediği |
| `doctor` | Kendi yürütmesi sırasında başarısız olan bir kontrol; böylece hiçbir boşluk sessiz kalmaz |

| Seçenek | Etkisi |
| ------- | ------ |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |
| `--volumes-only` | Bağlı birimleri isteğe bağlı olarak inceler (soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplanır; `capacityVaries` durumunu algılar) |
| `--compare-volumes <file>` | Mevcut bağlı birim gözlemlerini kaydedilmiş bir `--volumes-only` JSON anlık görüntüsüyle karşılaştırır |
| `--storage-job <file>` | Yerel bir `StorageJobPolicy` JSON dosyasını (`<= 128 KiB`, çağıranın sahipliğinde, bağlantı/grup/genel yazma izni yok; `--compare-volumes` ile birlikte kullanılamaz) alan ayırmadan veya yazmayı doğrulamadan `OmnitronInfra.observeStorage()` çıktısına karşı denetler (`data.jobCoverage`, `writeVerified: false`, eksik kapsamda `infra.storage-job` bulgusu) |

Herhangi bir bulgunun önem derecesi `error` olduğunda çıkış kodu `1` olur; bu sayede bir CI kapısı olarak kullanılabilir.

**"Sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir kontrol, çalıştırılıp hiçbir şey bulamayan bir kontrolden ayrı olarak raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı kendisiyle birlikte beş kontrolü, yanıt vermeyen bir daemon ise yedi kontrolü devre dışı bırakır. Bu bölüm olmasaydı, sessiz bir boşluk ile temiz bir sonuç aynı şekilde yazdırılırdı ve operatörü birbirine zıt yönlere yönlendirirdi.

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

`ok` "hiçbir şey bulunamadı" anlamına gelir; `complete` ise "her şeye bakıldı" demektir. Yalnızca `ok` alanını okuyan bir kapı, sağlıklı bir kurulumu incelenmemiş bir kurulumdan ayırt edemez.

Bulgular kararlı bir `id` taşır — `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` vb. Bir `skipped` girdisi, kontrolünün raporlayacağı kimliği veya bir kontrolün birden fazla bulgu bildirdiği durumlarda `prefix.*` biçimini adlandırır.

`project.config-unloadable` bulgusunu ihtiyacınız olmadan önce bilmenizde yarar vardır: daemon, yükleyemediği bir yapılandırmayla hiç uygulama olmadan başlamak yerine başlamayı reddeder; dolayısıyla bu bulgu, o projenin dizininde başarısız olan bir `omnitron up` komutunun size söyleyeceği şeyin aynısıdır. Kontrol, daemon'a sormak yerine dosyaları okur; çünkü saatler önce yüklediği bir yapılandırmayı tutan daemon, dosyanın o zamandan beri düzenlenip düzenlenmediğini bilemez.

### `omnitron storage roots` {#omnitron-storage-roots}

İsteğe bağlı denetleyici depolama toplu ayırmaları için örneğe özgü yerel dosya sistemi kimliklerini (`device` + `inode`) önizler veya kaydeder (`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve `OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden beslenebilir):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Yerel ana makineyi doğrudan hedeflemek için `--native` ekleyin. Sanal köklerin yapılandırıldığı yönetilen bir ana daemon üzerinde bu kökler [denetleyici metrikleri rezerv korumasını](./observability.md#virtual-host-reserve-protection) da etkinleştirir. Bkz. [Depolama kökleri ve toplu ayırmalar](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derinlemesine tanılama — sunulan servisler, bellek dağılımı, bekleyen istekler.

| Seçenek | Etkisi |
| ------- | ------ |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafiğini işler |
| `--format <mermaid|dot|json>` | Grafik biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafiği tek bir belirteç + kapanışı ile sınırlar |
| `--direction <ancestors|descendants|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulama üzerinde bir RPC yöntemi çağırır:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON'a benziyorsa JSON olarak, aksi takdirde dize olarak ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulama için çözümlenmiş ortam değişkenlerini (proje, yığın ve uygulama bazlı geçersiz kılmalar birleştirildikten sonra) gizli değerler varsayılan olarak sansürlenmiş biçimde gösterir. `--json` seçeneğini destekler.

| Seçenek | Etkisi |
| ------- | ------ |
| `--reveal` | Gizli değerleri açık metin olarak gösterir (yalnızca `admin`; `OmnitronDaemon.revealEnv` çağrısı yapar ve denetim izine bir kayıt ekler) |

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç kontrollerini](#check-a-running-node) kullanın.

| Komut | Etkisi |
| ----- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Bir uzak düğüm kaydeder (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı siler |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias\|uuid> [--health]` | Takma ad veya tam kayıtlı düğüm UUID'sine göre çalışan rolleri, sahip gözlemlerini ve uygulama süreçlerini inceler (sınırlı hata kodlarıyla birlikte güncel daemon/uygulama sağlığını dahil etmek için `--health` geçin) |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde birleştirir.

| Komut | Etkisi |
| ----- | ------ |
| `omnitron fleet status` | Filo genelindeki durum |
| `omnitron fleet health` | Filo genelindeki sağlık durumu |
| `omnitron fleet metrics` | Filo genelinde birleştirilmiş metrikler |
| `omnitron fleet list` | Filo üyelerini kalp atışı güncelliği ve etkin yerleştirme kilidi revizyonlarıyla birlikte listeler |
| `omnitron fleet drain <member-id> [--apply]` | Tam uç nokta yerleştirme kilidini önizler (varsayılan) veya uygular; çalışan süreçler ayakta kalır |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Üyenin güncel bir kalp atışı (`<= 30s`) ve eşleşen revizyonu olduğunda yerleştirme kilidini önizler veya kaldırır |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Çevrimdışı bir üye üzerindeki yerleştirme kilidini önizler veya kaldırır ve üyeyi çevrimdışı olarak işaretler (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Önceden yayımlanmış yerel bir statik varlık havuzunu sabitlenmiş istek ve alındı baytlarına karşı doğrular |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | İş yüklerini durdurmadan doğrudan bir Linux sistem geçişini ve kaydedilmiş geri alma önyükleme önizlemesini gözlemler |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Bir Linux sistem geçişini yürütür veya inceler (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external`, denenmemiş bir şema-5 planında bağımsız olarak tamamlanmış doğrudan bir kurulumu uzlaştırmak için ana makinenin kabul edilmiş `runtime update status --journal` alındı özetinden alınan `--review <sha256>` değerini gerektirir |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Doğrulanmamış bir doğrudan Linux hazırlığını, bir değişim başlatmadan bağımsız ve doğrulanmış bir operatör aracılığıyla mühürler |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Çözümlenmemiş bir pasif alıcı kurulumunu bağımsız ve kurulu bir denetleyici kullanarak tamamlar veya inceler |
| `omnitron fleet rollout user-enrollment <file>` | Bir `userDeploymentPolicy` oluşturmadan önce kayıtlı bir Linux kullanıcı yöneticisini salt okunur olarak inceler |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | Gözden geçirilmiş bir Linux kullanıcı yöneticisi operatör arşivini etkinleştirmeden yerleştirir veya inceler |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Kayıtlı bir Linux kullanıcı yöneticisini gözlemler ve ayrı bir onay için plan döndürür |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | Gözden geçirilmiş bir kullanıcı yöneticisi planını uygulamadan kayıtlı alıcısına teslim eder |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Tam olarak onaylanmış kullanıcı yöneticisi komutunu bir kez yürütür (`execute`) veya gözlemler (`observe`) |

Kayıtlı bir Linux sistemi için [teslimat ve geçiş](./cluster.md#linux-system-delivery) bölümünü izleyin.
Uygulama varlıkları için bkz. [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway).

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etkisi |
| ----- | ------ |
| `omnitron cluster status` | Onaylanmış yetki, neden, kira güncelliği, dönem ve alıcıyla sınırlandırılmış işlemler. `--json` seçeneğini destekler |
| `omnitron cluster step-down` | Yönetici olarak mevcut kirayı serbest bırakır |

Küme işlemleri, daemon yapılandırmasında `cluster.enabled: true` olmasını gerektirir.

## Gizli Değerler (durağan halde şifreli) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ------- | ------ |
| `omnitron secret set <key>` | Gizli terminal girdisi veya stdin kullanarak bir gizli değer saklayın |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girdisi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli değeri okuyun |
| `omnitron secret list` | Tüm anahtarları listeleyin (değerler gizlenir) |
| `omnitron secret delete <key>` | Bir gizli değeri silin |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [Sınırlı JSON-RPC sağlık kontrolleri](./infrastructure.md#bounded-jsonrpc-probes) için tek bir kasa JSON gizli değerinden (`{ "user", "password" }`) `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` dosyasını (`0700` içinde `0600`) atomik olarak oluşturun veya döndürün |

`secret sync-probe-netrc` seçili etkin yerel denetleyiciye bağlanır, bir kasa okuması
gerçekleştirir, `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) ve yazdırılabilir ASCII
kimlik bilgisi belirteçlerini (`user` içinde `"`, `#`, `\` ve `:` karakterlerini
reddederek) doğrular, eşzamanlı yazıcıları `0700` izinli bir `.{name}.pending`
hazırlık dizini aracılığıyla sıralar, dosyayı ve üst dizini `fsync` ile diske
yazar ve `health.netrc` dosyasını atomik olarak yerine taşır. Sembolik
bağlantıları, sabit bağlantıları, yönetilmeyen dosyaları, hatalı modları/UID'leri
veya > 4096 bayt boyutları reddeder; kesintiye uğrayan bir yazıcı, operatör
çıkışı doğrulayıp hazırlık dizinini temizleyene kadar yeni senkronizasyonları
engelleyen bir `.{name}.pending` dizini bırakır. Dosyayı doğrudan bağlamak
yerine üst dizini kapsayıcıya salt okunur olarak bağlayın.

Arka plan hizmeti (daemon), SQLite durum deposunda şifreli bir zarf saklar;
eski `~/.omnitron/secrets.enc` dosyası eski bir geçiş kaynağıdır. Çalışan bir
arka plan hizmeti kasa üzerindeki yazma işlemlerinin sahibidir. Reddedilen bir
RPC yazma işlemi asla dosyalarını değiştirmeye geri dönmez.

Değeri terminalde yankısız girmek için boş bırakın veya stdin üzerinden güvenli
bir kaynaktan besleyin. Girdi 64 KiB ile sınırlıdır; sondaki tek bir LF veya
CRLF kaldırılır. Boş girdi ve çakışan konumsal/`--stdin` kaynakları reddedilir.
Konumsal değerler uyumluluğunu korur, ancak kabuk geçmişi ve süreç argümanları
bunları açığa çıkarabileceğinden bir uyarı verir. `secret get` değeri kasıtlı
olarak yazdırır; yalnızca bu çıktının amaçlandığı durumlarda kullanın.

Referansları proje yapılandırmasında tutun; örneğin
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referanslar değeri
hangi uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak dosyalarına,
önyüz paketlerine veya komut argümanlarına koymayın. Durağan halde şifreleme;
kasa parolasını, durum yedeklerini ve ana makine hesabını koruma ihtiyacını
ortadan kaldırmaz.

Uzak dağıtım, kimlik bilgilerini komut argümanlarına gömmek yerine çözümlenmiş
yapılandırmayı ve geçiş ortamını Xec'in SSH stdin kanalı üzerinden gönderir.
Mevcut dağıtım kiralaması (lease) bu işlemleri sınırlandırmaya devam eder.
Düğüm yapılandırması, uygulamaların denetleyiciden bağımsız olarak yeniden
başlatılabilmesi için özel dosyalarda (0600) somutlaştırılır; o ana makinenin
bir yöneticisi bu dosyaları okuyabilir. Geçiş çıktısı ortak tanılama
sansürleyicisini kullanır, ancak uygulamaların yine de gizli değerlerin
kendisini yazdırmaktan kaçınması gerekir. Başarısız olan veya kesintiye uğrayan
geçişler otomatik olarak yeniden denenmez: yeniden çalıştırmaya karar vermeden
önce kayıt defterlerini inceleyin.

## Dağıtım {#deployment}

### Proje dağıtımı — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]`, kayıtlı tek adımlı bir dağıtım ardışık düzenini
(`OMNITRON_DEPLOYMENT_TARGET` ile kontrol edilir — bkz.
[Dağıtım makbuzunu doğrulama](./releases.md#deployment-target)) veya yerel
olarak gözden geçirilmiş değişmez bir sürüm değiştirmesini yürütür:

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

Ayrıca doğrudan `omnitron stack start <project> <stack> --release <id>`
komutuyla derlenmiş bir sürümü dağıtabilir veya geri alabilirsiniz. Önceki bir
sürüme dönmek, önceki kimlikle aynı gözden geçirilmiş iş akışını kullanır.
Yerel bir yığın için bkz. [Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack).

`omnitron deploy app` ve `omnitron rollback` komutları korunmuş retler olarak
bırakılmıştır: eski uygulama bazlı yolları ne istenen bir sürümü kurabildiği ne de
daha önceki bir yapıtı geri yükleyebildiği için uygulamalarda değişiklik yapmadan
sıfır olmayan çıkış koduyla sonlanırlar. Karşılık gelen RPC mutasyonları da
veritabanı veya süreç değişikliklerinden önce reddeder.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapıtını göndermeden veya başlatmadan derleyin. Kaynak commit'leri,
bildirimler ve kapılarla birlikte bir sürüm derlemek için `omnitron release build`
kullanın.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Bu makinedeki her Tor kapsayıcısı için Tor gizli servis (hidden-service) onion
adreslerini gösterin veya tek bir `[project]` ve `[stack]` ile daraltın. Genel
`--json` seçeneğini destekler.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## Altyapı {#infrastructure}

Her uygulamanın `omnitronConfig.infrastructure` yapılandırmasına göre sağlanan
altyapı kapsayıcılarını (Postgres / Redis / MinIO / özel) yönetin.

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapı servislerini sağlayın ve başlatın |
| `omnitron infra down` | Geçerli tek başına yapılandırmaya ait kapsayıcıları kaldırın ve birimlerini koruyun. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana makineyi inceleyin veya kayıtlı bir yığını çözümleyip yerel kapsayıcılarını ya da uzak düğüm bazlı gözlemlerini gösterin. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüleyin |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açın veya tek seferlik SQL çalıştırın. Komut, istemcinin çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açın veya seçilen veritabanında bir Redis komutu yürütün. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` ile kayıtlı yığın sahibi (`OmnitronProject`) üzerinden geçişleri gözden geçirin (`--dry-run`), yürütün (`--keep-infrastructure` ile uygulamaları durdurduktan sonra `--review` + `--request-id`) veya inceleyin (`--status`); program bazlı kayıt defterleriyle hazırlanmış yerel sürüm geçişleri için `--release <id> --ledger <file>` ekleyin. Tek başına bir ekosistemde `--stack` olmadan, çalışma alanı `pnpm run migrate` betiklerini bağımlılık sırasına göre çalıştırın. Bkz. [Veritabanı geçişleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Mevcut birimlerini kullanarak sahip olunan kapsayıcıları yeniden oluşturun. |

Doğrudan altyapı mutasyonları tek başına bir kurulum gerektirir. Adlandırılmış yığınlar bildiren projeler için kapsayıcıları sağlamak veya kaldırmak amacıyla proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü aracılığıyla kabul gerektirir. Doğrudan kapsayıcı işlemleri sahipliği doğrular ve kaldırmadan önce gözlemlenen Docker kimliğini kullanır.

## Ardışık Düzenler (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafiğini çevrimdışı olarak doğrulayın |
| `omnitron pipeline list` | Tüm ardışık düzenleri listeleyin |
| `omnitron pipeline show <id>` | Tek bir tanımı ve geçerli revizyonunu inceleyin |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturun veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştirin |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Kararlı, gözden geçirilmiş bir isteği yürütmeden kalıcı olarak kaydedin |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Hazırlanmış bir isteği tek seferlik sahiplenin ve başlatın |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tamamlanmış işleri yeniden oynatmadan gözden geçirilmiş bir kontrol noktasından devam edin |
| `omnitron pipeline reconcile <runId>` | Yeni iş dağıtmadan uzak başlatma makbuzlarını inceleyin |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Geçerli revizyonu okuyun ve yürütme için gönderin |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Adımları, denemeleri, durumu, saklanan çıktıyı ve isteğe bağlı kabuk makbuzu doğrulamasını inceleyin |
| `omnitron pipeline cancel <runId>` | İptal isteğinde bulunun ve sahip olunan yürütmeyi bekleyin |

Tüm ardışık düzen RPC yöntemleri `admin` yetkisi gerektirir. Parametreler kaynak ikameleri değil, veridir. Başarısız olan, iptal edilen ve kesintiye uğrayan çalıştırmalar sıfır olmayan bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışı için bkz. [Xec otomasyonu](./automation.md).

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Tek bir veritabanını veya argüman verilmediğinde yerel olarak sağlanmış tüm stack veritabanlarını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Tek bir bucket'ın mevcut nesne içeriğini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Tek bir stack'in onion kimliğini yakalar |
| `omnitron backup full` | Bu ana makinedeki stack veritabanlarını, bildirilmiş MinIO bucket'larını, Tor anahtarlarını ve daemon durumunu ziyaret eder |
| `omnitron backup list` | Yedekleri ID, stack, hedef ve bucket bilgileriyle listeler |
| `omnitron backup restore <id>` | Kaydedilen kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Tek bir veritabanını, `all` veritabanlarını veya `full` bir geçişi zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, son sonuçlarını ve bir sonraki çalıştırmayı gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Tekrarlanan bir `all` veya `full` geçişinden tek bir yerel veritabanını hariç tutmak için, zamanlamanın sahibi olan daemon üzerinde bir [zamanlanmış veritabanı hariç tutma](./configuration.md#scheduled-database-exclusions) yapılandırın. `omnitron backup schedules`, yalnızca manuel yedekleme için uygun olan veritabanlarını belirtir. JSON çıktısı, yüklenen `scheduledDatabaseExclusions` ayarını ve her geçişin `excludedDatabases` listesini içerir. Manuel bir `omnitron backup create catalog/dev/cache` komutu seçilen veritabanını yakalamaya devam eder.

Kaynak yedeklemeleri için proje ve stack'i açıkça belirtin. Uygulama yazıcıları durdurulmuşken korunan altyapı adreslenebilir kalır. Daemon, container sahipliğini doğrular ve onun değişmez ID'sini kullanır. Arşiv indeksi projeyi, stack'i ve bucket'ı kaydeder; bir geri yükleme işlemi, başka bir stack seçmek yerine kullanılamayan bir kaynağı reddeder. Kaynak meta verisi olmayan eski arşivler tam olarak bir uygun yerel hedef gerektirir. Eski nesne arşivleri `storage` bucket'ına işaret eder.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme işlemleri yönetici yetkisi gerektirir. CLI ve Console istemcileri `OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`, `{ project, stack, kind: 'storage-objects', bucket }` veya `{ project, stack, kind: 'tor-keys' }` kabul eder.

Bir `full` geçiş, bildirilmemiş bucket envanterleri ve hatalar dahil olmak üzere her hedefi bağımsız olarak raporlar. İsteği alan daemon üzerinde sağlanmış kaynakları kapsar; uzak daemon'larla otomatik olarak iletişime geçmez. MinIO bucket envanteri, stack'in bildirilmiş `buckets` tanımından gelir. Açık yapıt yakalama komutu, aynı sağlanmış servis üzerindeki başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme ardışık düzeni (pipeline) üzerinden aktarılır. Her işlem kendine ait özel bir kimlik bilgisi dizinine sahiptir; kimlik bilgileri ana makine komut argümanlarında görünmez. Bir anlık görüntü yalnızca aktarım ve arşiv doğrulamasından sonra yayınlanır. Kopyalama sırasındaki envanter değişiklikleri, desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde çakışan adlar açık bir hataya yol açar.

Bu nesne arşivleri S3 sürüm geçmişini, politikaları, nesne meta verilerini veya etiketleri değil, yalnızca mevcut baytları korur. Tam geçiş, servisler genelinde atomik bir anlık görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları duraklatın. Geri yükleme, arşivlenmiş anahtarların üzerine yazar, diğer anahtarlara dokunmaz ve mevcut bir bucket gerektirir. Geri yükleme kesintiye uğrarsa, yazıcıları devam ettirmeden önce hedefi uzlaştırın.

Veritabanı dökümleri, yerel işlem, sıkıştırma, dosya yazımları ve yayınlama için özel bir hazırlık (staging) dosyası ve tek bir son tarih kullanır. Varsayılan veritabanı aktarım bütçesi, döküm veya geri yükleme başına 30 dakikadır. Bunu [veritabanı yedekleme politikası](./configuration.md#database-backup-policy) bölümünde açıklandığı şekilde her daemon üzerinde yapılandırın. Hedef özel olarak oluşturulur; mevcut bir dosyanın üzerine asla yazılmaz. Başarılı bir yayınlama onaylanmadan önce dosya içerikleri ve bulunduğu dizin senkronize edilir. Yayınlama veya indeksleme doğrulanamazsa, tamamlanmış hedef korunur ve hata mesajı dosyayı ve belirsizliği belirtir. İşlemi tekrarlamadan önce bu yolu ve yedekleme indeksini inceleyin.

Geçmiş `.meta.json` kayıtları, yalnızca SQLite indeksi aynı kimliği ve meta veriyi kalıcı olarak onayladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt veya başarısız dosya kaldırma işlemi, daha sonra yeniden denenmek üzere kaynağı korur. Bu, indeksi korur; bir arşivin uygulamanın verilerini geri yükleyebileceğini doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfır olmayan bir CLI çıkış durumu döndürür. Geri yükleme ve zamanlama değişiklikleri pozitif bir onay gerektirir. Okuma komutları, eksik tanılama verilerini boş bir indeksten ayırt eder ve hiçbir yedek veya zamanlama bulunmadığında bile kapsanmayan stack'leri göstermeye devam eder. Önceden başarısız olmuş zamanlanmış bir geçiş, diğer açılardan başarılı olan bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında etkin veritabanı aktarım bütçesini ve `databaseFreshness` bilgisini (`source: 'postgres-index'`; envantere alınmış yerel PostgreSQL veritabanlarını `withinSchedule`, `overdue`, `missing`, `unscheduled`, `excluded`, `unconfirmed` olarak böler, ayrıca `omnitron backup list` içinde de yer alan `unreachableStacks` ve `inventoryIncomplete` alanlarını içerir) raporlar; `--json` aynı tanılama verilerini döndürür. Süresi dolmuş bir bütçe başarısız bir işlemdir, hiçbir zaman başarılı bir kısmi yedekleme değildir. PostgreSQL geri yüklemeleri kişisel `psql` başlangıç dosyalarını yoksayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de bir zaman aşımı hedefe zaten uygulanmış ifadeleri geri alır: geri yükleme tek bir işlem değildir. Tekrar geri yükleme yapmaya veya başka bir yolla kurtarmaya karar vermeden önce yazıcıları durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin sonlanması, container içindeki komutunun durduğunu kanıtlamaz. Ardışık düzen, sonlandırma iddiasında bulunmak yerine çözümlenmemiş temizliği raporlar. Veritabanı bütçesi bu daemon üzerindeki her PostgreSQL dökümü veya geri yüklemesi için geçerlidir; S3 aktarımları ve Tor arşivleri ayrı limitlere sahiptir. Veritabanı bazında geçersiz kılmalar ve doğrulanmış container içi exec sonlandırması uygulanmamıştır.

### Tek bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13 itibarıyla kullanılabilir.** Bu komutlar mevcut `OmnitronBackups` işlem sözleşmesini dışa açar. Denetleyiciyle aynı makbuzları kullanırlar; ayrı bir CLI iş kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` tamamlanmamış yedekleme ve geri yükleme girişimlerini listeler. Tam bir UUID verildiğinde, sonlanma geçmişi dahil olmak üzere o girişimi okur. İnceleme salt okunurdur. İptal ve uzlaştırma işlemleri yönetici yetkisi ve incelenen kesin revizyonu gerektirir. Eski bir revizyon, daha yeni bir revizyon çekip eylemi tekrarlamadan başarısız olur.

`reconcile` aynı yürütmeyi gözlemler; hiçbir zaman bir döküm veya geri yüklemeyi tekrarlamaz. `cancel` sahibinden o girişimi durdurmasını ister ve sınırlı süreli onayını bekler. Başarılı bir uzlaştırma **başarısız** bir yedekleme döndürebilir: bu, bir arşivin oluşturulduğu anlamına değil, durdurulmuş yürütmenin doğrulandığı anlamına gelir. Tamamlanmamış veya bilinmeyen bir sonuç, sıfır olmayan bir çıkış kodu ve JSON hatası içinde tam makbuzla birlikte `BACKUP_OUTCOME_UNCONFIRMED` döndürür. Gözden geçirilmemiş bir girişim kaynak sahipliğini korur. İki komut da tamamlanmamış bir arşivi yükseltmez veya oluşturulması onaylanmamış bir container ID'si uydurmaz.

`982499fb` ile derlenmiş bir arka uçta, süresi dolmuş bir veritabanı aktarımı `BACKUP_DEADLINE_EXCEEDED` kodunu taşır. Harekete geçmeden önce `state` alanını okuyun. `failed` makbuzu yürütmenin sona erdiğini doğrular. `unknown` makbuzu ise son tarihin geçtiğini ve yürütmenin hâlâ uzlaştırmaya ihtiyaç duyduğunu ifade eder. İşlem UUID'si, makbuzu aktarım aşaması ve arşiv bayt sayısıyla birlikte daemon tanılamasına bağlar. Daha önceki derlemelerde, bir makbuz yalnızca `BACKUP_FAILED` bildirdiğinde eşleşen zamanlanmış geçişe veya daemon hatasına bakın.

### Bilinmeyen bir yedeği gözden geçirme {#backup-unknown-review}

**Omnitron 0.4.13 itibarıyla kullanılabilir.** Yürütücü uzlaştırması bir veritabanı yedeğinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı olduğunu, başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeklemeye izin vermek için `omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut; kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve gözden geçirilen revizyonu orijinal makbuza kaydeder. Durumu `unknown` olarak kalır; tamamlanma kanıtı veya onaylanmış bir arşiv yoktur. Mevcut arşivler ve çözümlenmemiş hazırlık dosyaları olduğu gibi kalır. Eski işlem ID'si tekrar çalıştırılamaz. **Yeni** bir yedekleme ID'si veritabanını sahiplenebilir; ancak yerel uzlaştırma eski yürütmenin durduğunu veya mevcut olmadığını doğrulayana kadar bu kaynak üzerindeki geri yükleme ve diğer etkiler engellenmiş olarak kalır. Denetleyici, girişime hâlâ sahipken veya bir çalışma zamanı devri hazırlarken gözden geçirmeyi reddeder. `backup operations`, gözden geçirilmiş bilinmeyen girişimleri göstermeye devam eder.

Sıfır çıkış durumu yalnızca gözden geçirmenin işlendiğini doğrular. Kesintiye uğramış bir yanıttan sonra, kararı daha yeni bir revizyonla tekrarlamak yerine orijinal makbuzu inceleyin. İptal ve uzlaştırma kendi sonuç kontrollerini korur.

Bu RPC'den önceki bir denetleyici için `--offline` aynı işlem günlüğünü kullanır. Yönetilen tüm servislerin normal yaşam döngüsü üzerinden durdurulmasını, kayıtlı sahibin temiz kapanışını ve yerel süreç kanıtını ve yedekleme gözden geçirmeyi destekleyen bir çalışma zamanının seçilmiş olmasını gerektirir. Komut servisleri kendisi **durdurmaz**. Bu yoldan önce bakım penceresini ve geri alma planını hazırlayın; normal çevrimiçi komut, yetenekli bir denetleyicide kapatma gerektirmez.

Bir gözden geçirme kaydedildikten sonra çalışma zamanı seçimi, arka uç değişimi ve kurtarma işlemleri, geçmişini ve geri yükleme kısıtlamasını koruyamayan bir denetleyiciyi reddeder. Uygulama sürümleri veya yürütme sahibi önceki sürümlerine dönse bile, geri alma uyumlu bir arka ucu korumalıdır. Bu bir kabul kararıdır, eksik yürütme makbuzunun onarımı değildir.

Zamanlamalar daemon yeniden başlatmaları arasında kalıcıdır; daemon kapalıyken çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama arka uç devrini engeller. Hazırlık aşaması zamanlama kabulünü duraklatır ve iptal edilen bir devir kalıcı zamanlamaları yeniden etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de sınırlandırır. Arşiv kaldırma eşzamansızdır, bu nedenle büyük dosya silme işlemi RPC'yi veya heartbeat'leri durdurmaz. Tek bir arşivin geri yüklenmesi ve silinmesi sıralı hale getirilir; bağımsız arşivler bağımsız kalır. Bir silme işlemi yalnızca dosyaları ve indeks girişi kaldırıldıktan sonra onaylanır. Hata durumunda yeniden denemeden önce bildirilen ID'yi inceleyin: indeks tamamlanmamış temizliği korurken dosyalar zaten silinmiş olabilir. Listeleme bu silme işlemini asla örtük olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir deployment'ı ölçeklendirir |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel veya sanal makineleri
kaydedin. `remote daemons` kavramından farklıdır — düğümler (nodes),
üzerinde bir daemon çalıştırıyor olabilen veya olmayabilen SSH hedefleridir.

| Komut | Etki |
| ------- | ------ |
| `omnitron node list` (takma ad `ls`) | Kayıtlı düğümler ve gözlemlenen son bağlantı durumu. `--json`, tam kimlikleri `data.nodes` içinde döndürür. |
| `omnitron node add ...` | Bir düğüm kaydeder (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü günceller |
| `omnitron node remove <id>` (takma ad `rm`) | Bir düğümü kaldırır |
| `omnitron node check [id]` | Bağlantı denetimi (belirtilmezse tüm düğümler için) |
| `omnitron node ssh-keys` | `~/.ssh/` dizinindeki kullanılabilir SSH anahtarlarını listeler |
| `omnitron node reconcile <node>` | Geçmişteki doğrulanmamış metrikleri inceler; yalnızca yönetici içindir |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir worker üzerinden [işaretli bir test olayı](./observability.md#alert-drill) kuyruğa alır ve doğrular. Yönetici yetkisi gerektirir. |

Filo otomasyonu için `omnitron --json node list` komutunu kullanın. Her düğüm; tam kimliğini (ID), uç noktalarını, çalışma zamanını (runtime), etiketlerini ve en son durumunu içerir. `null` durum, denetleyicinin (controller) henüz bir gözlemi olmadığı anlamına gelir. Aynı komut eski denetleyicilere karşı da çalışır.

Ham düğüm denetimi sonuçlarını yorumlayan tarayıcı ve CLI araçları,
`@omnitron-dev/omnitron/node-check` paketinden `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`
ve `OmnitronCheck` / `OmnitronFinding` türlerini içe aktarabilir. Her gözlemi
`'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'` şeklinde
sınıflandırır; böylece SSH zaman aşımları veya hatalı biçimlendirilmiş çıktılar asla
yanlışlıkla `not-installed` veya `not-running` olarak yorumlanmaz.

SSH anahtarı kimlik doğrulaması için düğüm kayıt defteri bir dosya referansı veya şifrelenmiş bir özel anahtar saklar. Bir düğümü okumak veya düzenlemek, satır içi (inline) bir anahtar için **Keep stored key** seçeneğini gösterir. Bir düğümün ana bilgisayarını (host), portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlangıç sırasında kasaya (vault) taşınır. Kasa kullanılamıyorsa, kurtarma amacıyla özgün kimlik bilgisi korunur ve denetleyici bekleyen geçişi bildirir.

`node reconcile`, `--restore` verilmediği sürece salt okunurdur. Saklanan kaynak
örneklerini özgün zaman damgası, değer ve normalleştirilmiş etiketleri kullanarak
PostgreSQL ile karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler
Titan'ın kalıcı depolama işlemi (durable storage transaction) aracılığıyla geri yüklenir.
Kaynak, yalnızca bu commit tamamlandıktan sonra kanıtı kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder; bir sayfa en fazla 256 girdi
ve 2 MiB içerir. JSON çıktısı; sayıları, çözümlenmemiş kaynak satırlarını ve bir `continuation`
nesnesini içerir. Bunun `after`, `through` ve `epoch` alanlarını `--after`, `--through` ve
`--epoch` kullanarak sürdürün. Başarısız bir onaydan sonra aynı imleci (cursor) yeniden deneyin.
Tamamlanmış bir onarımı tekrarlamak yeni örnekler oluşturmaz.

Kaynak, mutabakat (reconciliation) protokolünü desteklemelidir. Doğrulanmamış girdisi olmayan
eski bir düğüm boş işlem (no-op) olarak yanıt verir. Boşlukları olan eski bir düğüm için
uyumlu bir güncelleme veya gözden geçirilmiş bir bakım worker'ı hazırlayın; komut sessizce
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
| `--ssh-secret-stdin` | — | Gizli terminal istemi veya bir pipe üzerinden okuma |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

`--ssh-secret-stdin` ile etkileşimli bir terminal maskelenmiş bir istem görüntüler: **Enter**
parolayı veya anahtar parolasını (passphrase) gönderir, **Ctrl+C** ise düğümü değiştirmeden iptal eder.
Bir pipe EOF'a kadar okunur; sondaki bir LF/CRLF kaldırılır, boşluklar ise korunur.
Girdi 64 KiB ile sınırlıdır. Gizli bilgiler asla komut satırı argümanı olarak verilmez.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` komutunda, `--ssh-auth` ile açıkça değiştirilmediği sürece gizli bilgi
düğümün kayıtlı kimlik doğrulama yöntemine aittir. Böylece anahtarla kimlik doğrulaması
yapılan mevcut bir düğüm, `--ssh-auth key` bayrağını yinelemeye gerek kalmadan bir
anahtar parolası alabilir.

## Webapp (konsol arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | React + Vite paketini derler |
| `omnitron webapp start [-f]` | Console'u başlatır ve otomatik başlatmayı (autostart) etkinleştirir; `-f, --force` bu örneğe ait kapsayıcıyı (container) açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'unu durdurur ve otomatik başlatmayı devre dışı bırakır |
| `omnitron webapp status` | Kapsayıcının durumunu ve yayınlanan adresini okur |
| `omnitron webapp open` | Console'u açar; gerekirse otomatik başlatmayı değiştirmeden geçici olarak başlatır |

Omnitron 0.4.13, CLI ve daemon için tek bir Console yaşam döngüsü sağlar. Başlatma işlemi,
hizmet veren daemon'ın yerel yönetici soketini ve yapılandırılmış portları ile
yayınlama politikasını kullanır. Durum ve durdurma işlemleri Docker'ı bağımsız olarak inceler;
bu sayede arızalı bir arka uç, Console'unun durdurulmasını engellemez. Etkin ve gözden geçirilmiş
bir çalışma zamanı güncellemesi, makbuzu (receipt) bir son duruma ulaşana kadar Console
değişikliklerini rezerve eder. Bu yerel yaşam döngüsü işlemleri yerel macOS/Linux kilitlemesini kullanır.

Beş komutun tümü genel `--json` seçeneğini destekler. Derleme çıktısı `distPath` ve
`durationMs` alanlarını içerir; derleyicinin alt süreç çıktısı yakalanır. Başlatma komutu
gözlemlenen `running`, `healthy`, `port`, `url` ve `autoStart` alanlarını; durdurma komutu
ise `stopped` ve `autoStart` alanlarını raporlar. `null` bir `autoStart` değeri, güncellenecek
kayıtlı bir daemon yapılandırması bulunmadığı anlamına gelir. Açma komutu sistem tarayıcı
başlatıcısını bekler ve `browserOpened` ile öncesinde Console'u başlatıp başlatmadığını raporlar.

Yaşam döngüsü hataları `outcome: "not-started"` (örneğin daemon mevcut değildir),
`"unknown"` (kapsayıcı işlemi başarısız olmuştur ve kısmi değişiklikler yapmış olabilir) ve
`"applied"` (Console eylemi tamamlanmıştır ancak sistem tarayıcısını açmak gibi sonraki bir
adım başarısız olmuştur) durumlarını birbirinden ayırır. Uygulanan (`applied`) bir sonuç
geri alma (rollback) değildir. Yeniden denemeden önce `omnitron --json webapp status` çıktısını inceleyin.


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
| `1`  | Genel hata (daemon'a ulaşılamıyor, yetkilendirme/RPC hatası, yapılandırma hatası, başarısız kapı veya engelleyici) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` sağlama toplamı (checksum) uyuşmazlığı, `cluster status` üzerinde kullanılamayan `OmnitronCluster` veya eksik `stack diagnose` / `release status` kanıtı |
| `130` | `Ctrl+C` (`SIGINT`) ile kesildi |

`--json` çıktısıyla birleştirildiğinde, bu herhangi bir CI veya
ajan (agent) ardışık düzenini yönetmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — herhangi bir betiklenebilir
  denetim için jq'ya yönlendirin.
- **`omnitron logs my-app -f --grep error`** — sık karşılaşılan bir
  örüntüde takibi daraltın.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için
  tırnak içine alınmış JSON dizesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda nelerin çalıştığını
  denetlemek kazara çift başlatmayı önler.
- Ajan iş akışlarında **`omnitron --json`** — biçimlendirilmiş çıktıyı
  asla ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release`, proje ve çalışma zamanı commit'lerinden yapılar (artifacts) derler ve doğrular.
Derleme, onaylama (attestation), yapı deposu aktarımı ve saklama komutları için
[Sürümler ve doğrulama](./releases.md) sayfasına bakın.

Güncel yığın (stack) durumlarını, düğüm erişilebilirliğini ve uygulama sayılarını
kaydedilen son dağıtımlarının yanında görmek için `omnitron release status <project>`
komutunu kullanın. `--json` aynı kanıtı taşır. Çıkış kodu `2`, bildirilmemiş güncel sürüm
kimliği de dahil olmak üzere eksik bir yanıtı işaret eder; "hiçbir şey dağıtılmamış" olarak
yorumlanmamalıdır. `release list` ve `show`, denetleyici yapılarını ve denetim geçmişini
açıklar; bu yapıların o anda çalışmakta olduğu iddiasını taşımaz.

`omnitron release status <project> --inspect-installed`, her yığının saklanan arşivlerinin,
bootstrap bileşeninin ve bildirilen çerçeve (framework) derlemesinin açık ve salt okunur bir
incelemesini ekler. Uygulamaları yeniden başlatmaz veya başlatma kanıtlarını değiştirmez.
Arşiv SHA-256 değeri ve bayt sayısı eşleşen her katalog sürümünü tanımlar; değişiklikler,
belirsiz eşleşmeler ve kullanılamayan düğüm arka uçları görünür kalır. JSON, bu sonuçları
doğrulanmış başlatma makbuzlarından ve denetim geçmişinden ayrı olarak `installed` alanında
tutar. Eşleşen bir bootstrap kısmi bir denetimdir; kurulu veya yüklenmiş tüm kodların kanıtı
değildir. Bu işlem izleyicilere (viewers) açıktır ve düğüm, arşiv ve zaman sınırlarıyla kısıtlıdır.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uzak bir yığın üzerinde projenin hesap aracını çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını kasada saklar; `--show` ve `--census` bunu inceler. `--remove` için hesap kimliği gerekir. Rol modelini ve araç uygulamasını proje sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi bakım kilidini doğrudan sorgular (konteyner ortam değişkenlerini okumadan aktarım, veri kanalı, komut ve JSON hatalarını ayırt eder). `on --minutes 15` süreli bir kilit ayarlar ve `off` kilidi kaldırır (durmuş ağ geçitlerini başarısız konteyner incelemelerinden ayırır). İncelenmiş kullanıcı çifti bakım eylemleri `review`, `hold`, `verify` ve `release` için `--user-hold <hex>` seçeneğini `--json` ile birlikte geçirin (`--minutes` yasaktır; kesinlikle yığının seçili uzak sürümüne ve kayıtlı alıcıya sabitlenir). |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak daemon üzerinde adı belirtilen uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Mühürlü Linux derlemelerini denetleyici hesabı altında kabul eder. Özdeş içe aktarmalar değişmez katalog kaydını yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özetleri (digest) listeler. `--json` destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir toplu işlemi kaydeder ve yeterlilik doğrulamasını başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply` her düğüm yeterlilik kazandıktan sonra planı gönderir. `--wait` yeterlilik doğrulamasını veya etkinleştirmeyi takip eder. İdempotent gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | İncelenmiş yönetilen arka uç güncellemesini planlanan sırada başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilen planı (`Selection revision at preflight <N>` / `preflightSelectionRevision` dahil) ve her sunucunun sonucunu okur. Takip etmek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Belirsiz bir sonucu güncel düğüm kanıtlarıyla karşılaştırarak kontrol eder (daha yeni bir mühürlü commit'e göre mutabakat yaparken `--superseded-by` kullanın). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|inspect-stage-fence\|recover-stage-fence` | Kayıtlı Linux sistem teslimatı, alıcı kabul/tamamlama, hazırlık mühürleme ve pasif aşama çiti kurtarma komutları. Bkz. [Linux sistem teslimatı](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux kullanıcı yöneticisi salt okunur kayıt, çift teslimatı, plan bağlama ve tek kullanımlık yerleşik devir komutları. Bkz. [Linux sistem teslimatı](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Uzak bir düğümde veya yerel olarak (`--local`) sürümler arasında değişmez statik varlık havuzlarını korur. Bkz. [Değişmez statik varlık havuzları](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Eski altyapı bağlamalarının iki taraflı Ed25519 + X25519 onayı için yerel Unix-soket koruyucu iş akışı. Bkz. [Korunan altyapı bağlamaları](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Yerel olarak kurulu Agent Studio sağlayıcı CLI'larını ve bağdaştırıcı hazırlık durumunu inceler. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Yerel bir abonelik bağdaştırıcısını bir proje çalışma alanına veya planlama odasına bağlar. Bkz. [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` korunan sürüm sayısını kontrol eder. Kirli (değişiklik içeren) bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini ekrana yazdırmadan bir kasa sırrı üretir. `--bytes` 16–1024 arası değer kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex kabul eder. |
| `omnitron secret copy <from> <to>` | Değerini yazdırmadan bir değeri kasa anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana makine servislerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Kontrol düzlemi değişikliklerini en yeniden eskiye doğru listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Sonraki sayfaya `--before-id <entry-id>` ile devam edin; iki imleç seçeneğini birlikte kullanmayın. `--limit` 1–500 arası kabul eder, varsayılan 50'dir. |

Hesap temizleme modları projenin aracına aittir: `--leftovers` bir sayım (census)
yapar, `--leftovers rehearse` geri alınan işlemlerde kaldırma işleminin önizlemesini
sunar ve `--leftovers apply` kalıcı kaldırma talebinde bulunur. Temizliği
uygulamadan önce sayımı ve proje politikasını inceleyin.

Filo planı makbuzları her hedefin `backupOperations` bilgisini sunar. CLI ve Console,
planı uygulamadan önce bunların kimliklerini, revizyonlarını ve kaynaklarını gösterir.
Tamamlanan arşivler erişilebilir kalır. Bitmiş bir denemenin iptal edilmesi gerekmez;
değişen veya yeni etkin denemeler yeni bir inceleme gerektirir. Otomatik geri alma,
planlamadan sonra başlatılan yedeklemeleri iptal etme iznine sahip değildir.

## Filo kurtarma ve ana makine giriş trafiği (ingress) {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` seçilen düğümden, makbuzunu kullanarak
bir paket etkinleştirmesini kurtarmasını ister. İlgili işlem tarafından üretilen
makbuzu kullanın; kurtarma yeni bir sürüm dağıtımı ya da rastgele dosyaları dağıtma
komutu değildir.

`omnitron infra ingress`, ana makine sahipliğindeki giriş trafiğini (ingress)
uygulama yığınlarından bağımsız olarak yönetir. Bildirim (manifest) tabanlı işlemler,
karşılaştır-ve-değiştir (compare-and-swap) kontrolleri için `expectedGeneration`
kullanır; böylece eski bir plan daha yeni bir sahip durumunun üzerine yazamaz:

- `omnitron --json infra ingress configure <host.json>` — tek seferlik değişmez ana makine vekil sunucu (proxy) kurulumu
- `omnitron --json infra ingress status` — yapılandırılmış ve gözlemlenen nesilleri, `ownerRevisions` ve `recoveryPending` alanlarını okur
- `omnitron --json infra ingress check <manifest.json>` — salt okunur kabul denetimi (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — değişmez hazırlama + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür)
- `omnitron --json infra ingress apply <manifest.json>` — atomik sembolik bağ yayını + loopback onayı (`preparedOwnerRevision` ve başlangıç eski `takeover` desteğine sahiptir)
- `omnitron --json infra ingress remove <manifest.json>` — tek bir `(project, stack, app)` sahibini kaldırır
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`, `expectedGeneration` ve `expectedOwnerRevision` kullanarak tek bir sahibi geri alır
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — başka bir kiracı katılmadan önce başlangıçtaki sıra-1 eski kaynak (origin) devrini geri alır
- `omnitron --json infra ingress recover` — kesintiye uğramış bir yayın veya devralma günlüğünü mutabık kılar

Bildirim şemaları ve devralma ön koşulları için [Ana makine sahipliğindeki genel giriş trafiği](./infrastructure.md#host-owned-public-ingress) bölümüne bakın.

Kontrollü bir bakım penceresi için sahibinin alan adlarını, TLS ayarlarını ve
ayrılmış bağlantı noktalarını koruyun ve her rotanın konumları için
`[{ "path": "/", "deny": 503 }]` kullanın. Servislerini veya statik bağlamalarını
değiştirmeden önce doğrulayın ve uygulayın. HTTPS `503`, `Retry-After: 60` ve
`Cache-Control: no-store` döndürür; diğer sahipler kendi rotalarını korur.
`infra ingress restore` için önceki nesli ve bakım sahibi revizyonunu saklayın.
Trafiği yalnızca özel hazırlık denetimleri geçtikten sonra açın. Giriş trafiğini
geri yüklemek uygulama süreçlerini veya verileri değil, yalnızca yönlendirmeyi
değiştirir. Bakım durumu, açık bir yayın veya geri yükleme yapılana kadar daemon
yeniden başlatmaları boyunca kalıcı olur.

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

Parola girişi, hesap sayfalandırma ve atomik rol değişiklikleri için [Console erişimi](./access.md) bölümüne bakın. Bağımsız olarak doğrulanan ana makine sabitlemeleri, oturum sahipliği ve `Ctrl+]` ile bağlantıyı kesme hakkında bilgi için [SSH çalışma alanı](./terminal.md) bölümüne bakın.

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | İncelenmiş kaydı çevrimdışı devreye alma ana makinesinde imzalar. Genel imzalı kaydı yazmak için `--key-file` ve `--output` sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan daemon'dan alınan etkin RPC izinleri |
| `omnitron access users` | Devam imleciyle güvenli hesap dizini |
| `omnitron access create` | Gizli bir istemden veya stdin'den okunan parolayla bir hesap oluşturur |
| `omnitron access role` | Karşılaştır-ve-değiştir rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal eder |
| `omnitron node ssh-key` | Bir ana makine parmak izini inceler veya açıkça güvenir |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk |
| `omnitron terminal list` | Bu çağırana ait oturumları listeler |
| `omnitron terminal close` | Sahip olunan bir terminali kapatır |

## Dosya çalışma alanı {#file-workspace}

`omnitron files`, denetlenen Console dosya servisini paylaşır. Komutlar `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` alt komutlarını içerir. Tümü `--json` destekler; denetlenen mutasyonlar gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` bir arşiv dosyasını veya geri yüklenen klasörü açıkça seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için [Dosya çalışma alanı](./files.md) bölümüne bakın.

Yığın durdurma/durum JSON çıktısı, düğüm başına onay içeren kalıcı bir
`stopOperation` barındırır. Kayıp bir yanıt onaylanmamış sayılır ve gerekli her
düğüm durdurmayı onaylayana kadar CLI başarısız çıkış koduyla sonlanır. Yeniden
denemeler, mevcut tahsis bağlamaları ve yükseltme ön koşulları için
[onaylı yığın durdurmaları](./projects.md#confirmed-stack-stops) bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Daemon](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servisler referansı](./services-reference.md) — her CLI komutunun hedeflediği RPC yüzeyi
- [Console](./console.md) — GUI karşılığı
