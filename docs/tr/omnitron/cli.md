---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Komutları göreve göre arayın, bir incelemenin neye yetki verdiğini denetleyin ve ilgili operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "0751851854fd2d77"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili dosyadır. Yönetim komutları `~/.omnitron/daemon.sock`
üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve geçiş komutları
CLI sürecinde çalışır; uygulama geçişleri çalışan bir arka plan servisi (daemon)
olmadan da çalışabilir.

Kurulumunuzdaki seçenekleri denetlemek için `omnitron <group> <command> --help` komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx) izler. Bazı komutlar yayımlanmış bir pakettekinden daha yeni bir denetleyici gerektirir.

## Çalışan bir düğümü denetleme {#check-a-running-node}

Salt okunur denetimlerle başlayın. `edge` yerine listeden bir ad yazın.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Öğrenmek istediğiniz | Bakılacak yer |
| --- | --- |
| İsteği hangi kod gönderdi? | CLI sürümü, uzak bir istek için bile komutu çalıştıran makineye aittir. |
| Tüm düğüm güncellendi mi? | Her arka uç, sahip ve koruyucu (guardian) satırındaki paket ve Git commit bilgisini karşılaştırın. Bir arka uç devri diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC** değerini, gözlemin yaşını ve sahip dönemini (owner epoch) denetleyin. |
| Çalışan bir uygulamanın neden PID'si yok? | Bir grupta birden fazla süreç olabilir. Terminalinizi genişletin ve adları, durumları ve PID'leri görmek için girintili süreç satırlarını okuyun. Tire işareti o satır için bir PID sağlanmadığı anlamına gelir. |
| Uygulama istekleri sunmaya hazır mı? | Sağlık ve sürüm onayı için `omnitron stack status <project> <stack>` komutunu kullanın. Çevrimiçi bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Eski eşler sürüm veya alt süreç bilgisini atlayabilir. `not reported` değerini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteği gönderin ve döndürülen rolleri ve uygulama nesillerini inceleyin.

## Tek bir yığını inceleme {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu
oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır.
Ortaya çıkan komutu hedeflediğiniz denetleyiciye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin anlık görüntüyle başlayın, ardından aynı süreçlerin iki sağlıklı
gözlemini bekleyin. `reports` ve `dev` değerlerini kendi projeniz ve yığınınızla değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında bir yedek süreç çevrimiçi olabilir.
CLI, sürüm, başlatma ve altyapı kanıtlarıyla birlikte her sürecin neslini,
PID'sini ve yeniden başlatma sayısını denetler. Kimlik değişikliği yeni bir
gözlem çifti başlatır. Zaman aşımı yığına dokunmadan bırakır.

Bir ön koşul eksikse, başlatma kararı vermeden önce [planlanan değişiklikleri inceleyin](#stack-management).
Uzak aktarım için işlemi [dağıtım kaydıyla](#trace-a-deployment) karşılaştırın. Ayrıca
[Console içinde aynı kapsamı kontrol edebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam Değişkeni                 | Etki                                                           |
| ----------------------------------------- | -------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Makine tarafından okunabilir JSON; döndürücüleri ve stilleri gizler |
| `--version`                               | CLI sürümünü yazdırır                                          |
| `--help`                                  | Komut bazlı yardım                                             |

`--json` destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }`
sonucu döndürür; hatalar stderr üzerinde `{ "ok": false, "error": ... }` kullanır.
Makine çıktısı açık bir eylem sözleşmesidir. Desteklenmeyen komutlar bayrağı,
**eylemlerini yüklemeden veya yürütmeden önce**, çıkış kodu `2`,
`JSON_OUTPUT_UNSUPPORTED` kodu ve `outcome: "not-started"` ile reddeder; işlemi
gerçekleştirip ardından çıktısından şikayet etmezler. Bu durum
`OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar (aliases) için de geçerlidir.

Sonuç döndürmeden tamamlanan bildirilen bir JSON komutu
`JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi
tamamlanmış olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar
çıktılarını doğrular ve çıkmadan önce stdout ile stderr'i boşaltır; böylece başka
bir sürece yönlendirilen (pipe) büyük günlük dışa aktarımları eksiksiz kalır.
Hem JSON sonucunu hem de çıkış durumunu denetleyin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ----- | -------- |
| **Arka plan servisi (daemon) yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Arka uç kurulumu ve değişimi** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Yerel çalışma zamanı güncellemeleri** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **İşletim sistemi denetimi** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **Denetleyici derlemeleri ve sürümleri** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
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
| **Uzak düğüm** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Filo** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux sistem dağıtımı](./cluster.md#linux-system-delivery), [ağ geçidi hazırlığı](./releases.md#prepare-gateway) |
| **Küme** | `cluster status`, `cluster step-down` |
| **Gizli bilgiler** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Dağıtım** | `deploy [project]`, `deploy build` |
| **Altyapı ve giriş (ingress)** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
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

`omnitron topology refresh <project> [stack]` uygulamaları başlatmadan önyükleme
bağımlılık bildirimlerini özel SQLite içinde açıkça yakalar. Yönetici yetkisi
gerektirir, sınırlandırılmış ayrı okuyucu süreçler kullanır ve son başarılı
üstveriyi korurken uygulama bazlı hataları döndürür. Grafik okumaları izleyiciler
için kullanılabilir kalır. Uygulama veya bağımlılık yeniden derlemelerinden sonra
yenileyin; kaynak/yakalama zamanlarını ve kapsam uyarılarını `project topology`
veya `topology show` ile inceleyin.

Bağımsız olarak sahiplenilen bir yerel yığın için hazırlanmış bir adayın
bildirimlerini okumak üzere `omnitron topology refresh <project> <stack> --release <id>`
komutunu kullanın. Yönetici, önceki sürüm çalışırken bunları yakalayabilir. Bkz.
[yerel sürüm hazırlığı](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]` yığının bildirilen
`capacity` ilkesini yapılandırılmış, hazır ve planlanan replikalarla karşılaştırır
ve isteğe bağlı olarak uygun eklemeleri topoloji taslağına hazırlar.

`omnitron topology show <project> <stack>` yapılandırılmış, istenen ve gözlemlenen
yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>`
revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular;
`apply <project> <stack> <plan-id>` bu hedefi kabul eder. Kabul işlemi
çalıştırılabilir yapılandırmayı değiştirmez veya bir geçiş çalıştırmaz. Bkz.
[topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı geçişleri {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts`
dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça daemon
veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir ön ek seçer ve
`down --steps N` bir son eki geri alır. Bütünlük bilinmediğinde veya uyuşmadığında
`verify` 2 koduyla çıkar. Doğrudan `up` ve `down` komutları tek başına bir kurulum
gerektirir. Kümelenmiş bir denetleyici şema değişikliği için incelenen arka uç şema
iş akışını kullanın. Bkz. [geçiş yapılandırması ve kurtarma](./migrations.md).

## Arka uç değiştirme {#backend-replacement}

`backend status --json` çalışan arka plan programının yerleşik (resident) yürütmeyi destekleyip desteklemediğini raporlar. `backend upgrade <sealed-dist> [--from-check <file>] --check` bir adayı ve geri alma yapıtını doğrular. `--check` olmadan yalnızca yerleşik moddaki bir arka ucu değiştirir. `backend abort <checkpoint>` kullanımdan kaldırma öncesinde hazırlığı iptal eder; `backend recover <checkpoint>` ilgisiz bir canlı arka ucu devralmayı reddeder; başlangıç seçimi yayını kesintiye uğradığında doğrulanmış bir halefi uzlaştırabilir. Genel arka uç API'si kullanılamıyorken kesintiye uğramış bir etkinleştirmenin salt okunur denetimi için `--check` (`omnitron --json backend recover <checkpoint> --check`) geçin; `--check` asla kontrol vermez, alındı yazmaz veya bir arka uç başlatmaz. İncelenmiş bir kurtarmayı (`--review <sha256>`) yürütmek açık bir mod gerektirir: `--certified-source` (kontrol noktası yok; geri yüklenen hazırlanmış kaynağı bir hazır sertifikası yayınlayıp ardından `unconfirmed` bekletmesi altında çıkış yapmış yönetilen bir macOS kullanıcı kurulumu için), `--current-state` (kontrol noktası yok) veya `--certified-candidate` (hem konumsal bir `<checkpoint>` hem de `--check` veya `--review <sha256>` gerektirir). `--certified-candidate` olmadan yalın bir konumsal `<checkpoint>` ile `--review` geçmek, bir denetimin yanlışlıkla kurtarma yürütmesini önlemek için reddedilir.

`omnitron backend install <sealed-runtime>` doğrulanmış bir sürümü etkinleştirme olmadan kalıcı depolamaya kopyalar (yönetici alıcı kurulumları için `receiverRetentionProtocol: 1` ve kopyalama öncesi rezerv kontrolleri kopyalamadan önce reddettiğinde `kind: 'runtime-copy-refused'` içeren `RuntimeCopyRefused` JSON çıktısı üretir). `omnitron backend installation [--recovery] --json` başlangıç seçimini, tamamlanmamış etkinleştirmeyi ve (`--recovery` ile) kurtarma kayıtlarını raporlar. `omnitron backend select <sha256>` yüklü bir sürümü yalnızca arka uç ve yürütme sahibi durdurulmuşken seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut hazır olma durumundan sonra seçimi işler ve geri alma sürümünü korur. Kararlı başlatıcı `$OMNITRON_HOME/runtime/bin/omnitron` konumundadır.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini korurken seçilen CLI'yi takip eder. Önceki bir güncelleme başlatıcıyı daha eski bir sürümde bıraktıysa geçerli CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu işlem seçilen yüklü çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir arka uç seçmez ya da hizmetleri veya uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları tam arka uç yapıtı kabulünü tekrarlamadan özel seçimi okur; arka uç başlatmaları ve geçişleri yine de eksiksiz mühürlü çalışma zamanını doğrular.

Bir sahip yeniden başlatması planlamadan önce adayı yükleyin, ardından onun CLI'sını örneğe karşı çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

Sonuç, geçerli ve önerilen sürümleri ve geçiş kapsamını tanımlar; `--check-return <selected-sha256>` (`--schema-plan` ile uyumsuzdur) geçmek hem dağıtım hem de dönüş çalışma zamanlarını, çift yönlü geçişleri ve canlı soğuk başlatma altyapı önizlemelerini tek bir salt okunur denetimde (`returnCheck`) doğrular. JSON çıktısı ayrıca doğrudan soğuk A→C değişiminin desteklendiği durumlarda `directPairRestartProtocol: 1` ve bir sahip geçişinden önce yeni bir teslimat veya alındı kontrolü gerektiren kullanıcı hizmeti denetleyicisi tarafından yönetilen uygulamalar için `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) alanlarını da raporlar. Bu kontrolü uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim, arka uç ve sahip durduktan sonra kurulum kilidi altında kontrolleri yineler. Küme koordinasyonu devre dışı bırakılmış bağımsız olarak denetlenen bir çalışan, her iki sürümdeki eksiksiz SQLite geçiş kayıt defterini karşılaştırır. Denetleyiciler, kayıtlı çalışanlar ve kanıtlanmış yönetilen rolü olmayan kurulumlar her iki kayıt defterini de karşılaştırır. Değişen çalışan geçişleri ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim kontrolü canlı sahip uyumluluğunu kanıtlamaz. Bu karar için `backend upgrade --check` kullanın.

Sıcak arka uç incelemesi, denetleyicide ve koruyucuda `backendHandoffReviewProtocol: 1` gerektirir. `backend upgrade <sealed-dist> --check --json` incelenen denetleyiciyi, yapılandırma özetini ve tam yedekleme denemelerini raporlar. Uygulama işlemi yalnızca sahip olunan bu denemeleri günlük revizyonları aracılığıyla iptal edebilir. Aday, kullanımdan kaldırma öncesinde dondurulmuş kontrol noktasını doğrulamaya devam eder; inceleme bir kurtarma sertifikası yayınlamaz. Bilinmeyen sonuçlar ve yeni yedekleme denemeleri geçişi engeller. Bağımsız bir yükseltme o komutta yeni bir kabul alır; ayrı bir `--check` kalıcı bir onay değil, bir denetimdir. Filo ve local-sync planları incelenen yetkilerini çağrılar arasında korur.

Desteklenen bağımsız hizmetler için `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]` özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan> [--check]` yürütme sahibini ve uygulama süreçlerini koruyarak bu planı doğrular veya uygular/sürdürür. Mevcut arka uç sürümü güncellenen koruyucu altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>` ana veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>` bunu paylaşılan geçiş kilidi altında uygular veya sürdürür. Geri almadan sonra `prepare <sealed-runtime> --from-plan <applied-plan>`, özgün çalışma zamanlarını ve tam veritabanı geçmişini denetleyerek aynı halihazırda uygulanmış genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>`, iki mühürlü sürümü arasında yükseltme veya geri alma için tam olarak o uygulanmış planı gerektirir. Eski köprüler, değişen tanımlar, yabancı veritabanları ve yerel düğüm şema geçişleri reddedilir.

**Omnitron 0.4.13 itibarıyla:** `backend select <installed-sha256> --schema-plan <applied-plan>` halihazırda uygulanmış bir ana genişletmeden sonra soğuk seçimi kabul eder. Özel yayınlanmış alındıyı, özgün mühürlü sürümleri, gerçek veritabanını ve eksiksiz geçiş geçmişini denetler. Daha sonraki bir adayın, planın hedefiyle birebir aynı ana ve düğüm geçiş ağacına sahip olması gerekir. Komut yalnızca veritabanını denetler; ne geçişleri uygular ne de yeni bir genişletmeyi onaylar. Gerçek seçim yine de durdurulmuş bir arka uç ve sahip gerektirir. `--check` ayrıca olağan altyapı incelemesini de gerçekleştirir ve başka bir işlem çözümlenmeden kaldığı sürece reddedebilir.

`backend upgrade --check` için adayın CLI'sını kullanın. Boşaltma veya devretme öncesinde sahibin bildirilen yaşam döngüsü sözleşmelerini denetler; uyumsuz bir sahip planlı bir sahip geçişi gerektirir. Arka uç bunları raporladığında `backend status --json` `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesi sonrası kurtarma {#recover-after-an-execution-owner-crash}

Temiz olmayan bir sahip çıkışı uygulama süreçlerini canlı bırakabilir. Yeni bir sahip bunların yerel süreç tanıtıcılarını devralamaz ve olağan başlatma aynı önyüklemeye ait temiz olmayan bir alındıyı reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özgü bir boşaltma ve geri alma hazırlayın.

launchd kullanan macOS'ta veya systemd sistem hizmetleri kullanan Linux'ta `omnitron backend owner-reconcile prepare <worker-pids>` özel bir kurtarma planını mühürler. Node dışı süreçler dahil olmak üzere kaydedilen tüm çökme öncesi uygulama, çalışan ve alt öğe PID'lerini virgülle ayrılmış bir liste olarak sağlayın. Plan; süreç yaşam sürelerini, ana bilgisayar önyüklemesini, yapılandırılmış hizmetleri, denetleyici günlüğünü ve temiz olmayan sahip alındısını bağlar. Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd alanını, yerel önyükleme oturumunu, gözlemlenen alt öğeleri ve bunların korunan süreç gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtları yazar; SQLite'ı açmaz, hizmetleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya eski mühürsüz planlar yeni bir hazırlık gerektirir.

Ayrı olarak onaylanan boşaltmadan sonra `omnitron backend owner-reconcile acknowledge <absolute-plan>` eski sahip kimliklerinin ölü olmasını, yapılandırılmış her iki hizmetin de durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilen her yaşam süresinin sona ermiş olmasını ve yürütme soketlerinin çekirdekte bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler, değişen yapılandırma, günlük, önyükleme oturumu veya plan kurtarmayı reddeder. Yalnızca kanıtlanmış eski bir sahip soketi kaldırılabilir. Özgün temiz olmayan alındı arşivlenir; temiz bir kapanmayı iddia edecek şekilde asla değiştirilmez.

macOS'ta bu kanıt sağlanan kimlikleri, gözlemlenen alt öğeleri ve korunan süreç gruplarını kapsar. Olağan launchd kullanıcılarında cgroup eşdeğeri bir kapsama yoktur: o grupta hiç kaydedilmemiş, halihazırda ayrılmış ve ebeveyni değiştirilmiş bir süreç güvenilir biçimde keşfedilemez. Bağımsız olarak kaydedilmiş alt öğeleri dahil edin ve boşaltmayı denetleyin; boş bir süreç adı aramasını kanıt olarak görmeyin. Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümü başarılı olmalıdır.

macOS önyükleme çiti, süreç yaşam süresi denetimiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Geçmişsel `kern.boottime` metni aynı çekirdek çalışmaya devam ederken kayabilir; değişen bir zaman damgası asla yeniden başlatmayı kanıtlamaz. Kirli bir eski alındı, metni farklı olsa bile açık uzlaştırma gerektirir. Yeni bir plan, özgün alındının tamamını ve özetini korurken geçerli UUID'yi bağlar. Önyükleme zamanı metnine dayalı eski planlar yeniden hazırlanmalıdır. Gerçekten temiz eski alındılar normal başlatma için uygun kalır. Eski veya hatalı biçimlendirilmiş günlük yazıcı kimlikleri, PID'leri canlı olduğu sürece doğrulanmamış kalır; tanılama belirsizliği açıklar ve kurtarma yalnızca yerel ölüm kesinleştikten sonra ilerler.

Uyumlu bir yedek sahip, uygulamaları başlatmadan önce bir çekirdek kilidi altında onayı bir kez tüketir. Linux `flock` kullanır; macOS ise yerel `lockf` kullanır. Yardımcı çıkış yaptıktan sonra Node kilitli dosya tanımlayıcısını elinde tutar; süreç ölümü bir kilit dosyasını silmeden veya eski bir PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, son onay yayını başarısız olduğunda yeniden oynatmayı da önler. Bu özel kayıtlar kazara yarış durumlarına ve kesintiye uğramış kurtarmaya karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı kanıt niteliği taşımaz.

Başarısız bir başlatma yeni bir plan ve yeni yerel kanıt gerektirir. Bu kurtarma sözleşmesine sahip olmayan daha eski bir çalışma zamanı, yalnızca bir yedek çalışma zamanı gerçekten temiz bir kapanmayı tamamladıktan sonra geri yüklenebilir. Başka bir sahip çökmesinden sonra koşulsuz bir eski ikili dosya geri alması vadetmeyin. Yetim süreçlerin otomatik devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime` yerel yapıt doğrulamasını yönetir. `omnitron runtime update`
ise yerel denetimin, Console'un ve kayıtlı yığınların gözden geçirilmiş bir geçişini yönetir.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Adayı çalıştırmadan mühürlü dosyaları, bağlantıları, çalıştırılabilirlik bitlerini ve konak uyumluluğunu doğrular |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurar ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydeder |
| `omnitron runtime update apply <digest>` | Tam olarak o SHA-256 planını yeniden kontrol edip bir kez uygular |
| `omnitron runtime update status [digest]` | Kalıcı makbuzu çevrimdışı okur. Bir özet (digest) sağlanması kurulu adayı da kontrol eder. |
| `omnitron runtime update reconcile <digest>` | Bir işlemi durdurmadan, başlatmadan veya yeniden oynatmadan, tam olarak gözlemlenmiş hizmet veren bir adayı kabul eder |
| `omnitron runtime update recover <digest>` | Kapatma öncesinde kesintiye uğramış kabulü serbest bırakır veya bir süreç geçişinden sonra önceki kurulumu geri yükleyip inceler |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | Bir çalışma zamanı güncellemesinden sonra ertelenen uygulamaları kayıtlı plan özetine göre önizler veya sürdürür |
| `omnitron runtime update reserve <directory>` | Çalışan hizmetleri durdurmadan aday Console konteynerini önceden tahsis eder |
| `omnitron runtime update discard <directory>` | Bu örnek tarafından kaydedilmiş kullanılmayan bir Console konteyner rezervasyonunu serbest bırakır |

`omnitron --json runtime update` sırasında stderr üzerinde satır sonuyla ayrılmış
ilerleme olayları üretmek için `OMNITRON_UPDATE_PROGRESS=1` değerini ayarlayın.
Temiz bir Omnitron çalışma kopyasında değişmemiş bir geliştirme kapsamı için,
`pnpm exec xec update local-auto --status` mevcut makbuzu inceler ve
`pnpm exec xec update local-auto --commit <SHA> [--dry-run]` bir sonraki
nitelikli commit'i `local-sync` üzerinden önizler veya uygular (sabitlenmiş bir
yerel başlatma hazırlamadan önce kirli kayıtlı tüketici çalışma ağaçlarının
temizlenmesini bekler ve hiçbir şey değişmediğinde önceki bir `--dry-run`
çalıştırmasından doğrulanan kurulu çalışma zamanı ile eşleşen hazırlanmış planı
yeniden kullanır). Yeniden kullanılabilir yerel derlemelerde ek derleyici ortam
değişkenlerine izin vermek için `OMNITRON_DEV_BUILD_ENV` değerini ayarlayın.

Yerel bir güncelleme sırasında ilerlemeyi görmek için `omnitron runtime update status`
komutunu çalıştırın. Aracılar, daemon kapalıyken veya aday kullanılamıyorken bile
makbuzu okumak için `omnitron --json runtime update status --journal` kullanabilir.
`receipt.phaseEnteredAt` güncelleyicinin her aşamaya ilk girdiği zamanı kaydeder.
Doğrulanmış bir çalıştırılabilir dosya yolu için `omnitron --json runtime update status <digest>`
isteğinde bulunun.

Güncellemeyi hazırlamak için temiz bir Omnitron çalışma kopyasından Xec'i çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma
sınırlamalarını gözden geçirin. `pnpm exec xec update local-sync --review <digest>`
geçişi gerçekleştirir ve listelenen uygulamaları yeniden başlatabilir. Kesintiye
uğramış bir yanıttan sonra `pnpm exec xec update local-sync --status` ile durumu
inceleyin; belirsiz bir işlemi tekrarlamayın. Aday zaten gözden geçirilen durumu
sunuyorsa `pnpm exec xec update local-sync --review <digest> --reconcile` kullanın.
Geri yükleme için `pnpm exec xec update local-sync --review <digest> --rollback`
kullanılır. Önbellek dizini mevcut kullanıcıya özel olmalıdır. Xec aynı commit ve
yerel Node üreticisi için doğrulanmış bir çalışma zamanını yeniden kullanır;
değişmiş bir çalışma kopyası yeni bir hazırlık gerektirir. Geliştirme çalışma
kopyasında, tam olarak o commit, platform, mimari ve Node sürümü için tamamlanmış
yerel sürüm derlemesini de keşfeder. Baytlar başka bir derleme, arşiv kopyası
veya CI isteği olmadan kullanılmadan önce yerel olarak doğrulanır. Seçilen geçersiz
bir yapıt, sessizce farklı bir derlemeye geri dönmek yerine doğrulamada başarısız
olur. Hazırlık çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13'ten itibaren:** konak hazırlığı, doğrulanan hedefinin sürece
özgü yerel dosya sistemi kanıtını korur. Yeniden kullanım, aynı içeriği yeniden
okumadan her girdinin kimliğini, izinlerini, sahipliğini ve değişiklik zamanını
kontrol eder. Değişmiş bir dosya, bağlantı veya bildirim bu kanıtı geçersiz kılar;
eski baytları geri yüklemek onu yeniden canlandıramaz. Yeni bir süreç veya ayrı
bir kopya bağımsız olarak doğrulama yapar. Serileştirilmiş bir yol ve SHA-256
hiçbir zaman doğrulamayı atlamaya yetki vermez.

Paketleme, en fazla dört bağımsız paketi birlikte kopyalar. Kurulum, en fazla
16 normal dosyayı birlikte diske yazar, ardından alt öğelerinden sonra dizinleri
diske yazar. Her aşama, hata döndürmeden önce kabul ettiği G/Ç işlemlerini bekler
ve kurulum yalnızca doğrulama ve kalıcılık başarılı olduktan sonra yayımlar. Bu
sınırlar yedekleme, canlı durum veya geri alma kabulünü değiştirmeden seri işi
azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlü çalışma
zamanı kurulur kurulmaz kurulum makbuzunu döndürür. `local-sync` ise gözden
geçirme için hazırlanmış planı döndürür. Ayrı bir süreç geçici derleme dizinini
geri kazanır. Temizliği incelerken aynı `OMNITRON_DEV_CACHE` değerini koruyun.

Kayıtlı her çalışma alanını, son kaldırma girişimini, varsa hatasını ve
`$OMNITRON_HOME/runtime/accepted-cleanup.json` dosyasındaki `automatic` kabul
sonrası temizlik işçisi durumunu (`queued | started | deferred | complete`,
ayrıca `xec update local-sync --status` ve `xec update local-auto --status`
çıktılarında `cleanup` olarak görünür; otomatik kullanımdan kaldırma
`runtime/local-updates/` altındaki eski rol başvurularını yalnızca kesintisiz
bir kabul edilmiş sahip devir zinciri boyunca serbest bırakır) görmek için
`pnpm exec xec update local-cleanup --status` komutunu çalıştırın veya
`$OMNITRON_HOME/runtime/releases/` altındaki başvurulmayan kurulu çalışma
zamanlarını inceleyip kullanımdan kaldırmak (en yeni 5 sürümü, yakın zamanda
dokunulmuş ağaçları ve etkin/geri alma/Docker başvurularını koruyarak,
yapılandırılmış saklama nedenlerini `policy` / `reasons` altında raporlayarak ve
doğrulamadan sonra eski Console başvurularını kullanımdan kaldırarak) için
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
çalıştırın. Bir kesintiden sonra devam etmek için `pnpm exec xec update local-cleanup`
komutunu çalıştırın. Temiz yerel commit'ler `.runtime-build.lock` altında
doğrulanmış dondurulmuş bir `node_modules` ağacını yeniden kullanır (bağımsız
`pnpm exec` çalışma kopyaları arasında çalışır, tam bir yeniden kurulum olmadan
doğrulanmış çalışma alanı bağımlılıklarındaki yama sürümlerini yeniler, kurulum
geçen süresini ve değişen önbellek girdi gruplarını doğrulamadan ayrı olarak
raporlar, katı iç içe `verifyDepsBeforeRun=error` altında tek bir eklemeli alt
yol dışa aktarımı için mühürlü çalışma alanı bağlantılarını yeniden kullanır,
eksik bağlantılarda veya harici sabit bağlantılarda yük okumalarından önce hızlıca
başarısız olur ve macOS'ta APFS klonlarını depo yazma sırasına göre okur) ve
derleme alanı kontrolleri macOS disk görüntüsü destekli birimleri otomatik olarak
algılar (`OMNITRON_DEV_CACHE_RESERVE_MIB` ile 1–8 GiB aralığına kırpılmış 1/64
kapasite tabanını yükseltin). Destekleyici Xec güncelleme alt komutları arasında
`xec update revalidate`, `xec update reattest`, `xec update deploy`
(hem Linux systemd hem de kullanıcı yöneticisi `kind: 'user'` politikalarını destekler),
`xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(onaylanmamış bir doğrudan hazırlığı bağımsız doğrulanmış bir operatör aracılığıyla mühürler),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(mühürlü korunmuş-yığın başlatma seçimini bağımsız bir yenileme operatörü aracılığıyla bir kez yeniler),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(kabul edilmiş bir doğrudan kurulum veya doğrulanmış geçmiş yer değiştirme sonrasında
bayatlamış bir `pending: 'prepare'` günlük girdisini geçersiz kılar; belirsiz bir apply işlemini asla geçersiz kılmaz),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(arşiv indirmelerini okuyucu kilitlerinden ayırır ve başarısız bir aktarımdan sonra
özel doğrulanmış bir GitHub Actions ZIP arşivini yeniden kullanır),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(tahsis edilmiş Linux disk kullanımını ölçen salt okunur bir Pipeline oluşturur; `capacity`
dosya ağaçlarını taramadan `/` ve `/home` için salt okunur bir `df` kapasite ve inode raporu üretir),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(isteğe bağlı yerel ZIP yeniden kullanımıyla `$OMNITRON_HOME/user-pair-operators/<review>`
altında doğrulanmış bir kullanıcı yöneticisi arşivi kaydeder)
ve `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(sınırlı aralık indirmeleriyle kesintiye uğramış bir GitHub sürüm hazırlığını sürdürür) bulunur.
İşçi kaldırmadan önce dizinin kimliğini ve derleme kilidini kontrol eder. Kurulu
çalışma zamanı ve güncelleme makbuzu temizlik boyunca kullanılabilir durumda kalır.

Hazırlık, çalışan işlere göre salt okunurdur. Planı, güncellemeyi uygulamanın
iptal edebileceği tam olarak yerel olarak sahip olunan yedekleme girişimlerini
adlandırır. Geri yüklemeler, bilinmeyen sonuçlar ve doğrulanmış yerel sahipliği
olmayan işlemler hala kabulü engeller; bunlar hiçbir zaman başarılı iptal olarak
değerlendirilmez.

Hazırlanan uygulamanın sağlığı, son doğrulamaya kadar kabul tabanı olarak kalır.
`apply` sırasında daha kötü sağlık durumu, kabul veya süreç değişikliklerinden
önce reddedilir; gözden geçirilen plan daha zayıf bir temel çizgiyle değiştirilmez.
Tek başına iyileşme özeti (digest) korur. Uygulama nesli, yapılandırma, roller ve
altyapı dahil diğer değişiklikler hala mevcut kontrolleri gerektirir. Soğuk başlatma
altyapı önizlemeleri, korunan proje çalışma kopyası ağ geçidi nesillerini doğrular
ve retleri tiplenmiş `issue` kodlarıyla
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`) etiketler;
böylece sağlıksız veya doğrulanmamış bir eş hizmet ağ geçidinin kendisinden ayrı
olarak raporlanır (ve değişmemiş bir canlı tahsis üzerindeki `probe-pending`
başlatma sonrası gözlem süresi içinde kararlı duruma gelebilir).
Bu, bir işçi döndürmesini daha önceki bir planla uyumlu hale getirmez. Bkz.
[uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü tam bütünlük özetini korur. Yeniden başlatma niyetinin karşılaştırılması yalnızca proje `loadedAt` zaman damgalarını hariç tutar; dolayısıyla aynı tanımların yeniden yüklenmesi bir planı geçersiz kılmaz. Yapılandırma, başlatma sırası, ortam, sürüm seçimleri ve sahip/envanter kimlikleri bağlı kalmaya devam eder.

Nihai kabul; rolleri, uygulamaları, sağlık durumunu, kaynak izlemelerini, saklanan başlatma tanımlarını, Console'u ve yerel konteynerleri tek bir 15 dakikalık süre sınırı altında gözlemler. Açıkça bekleyen bir başlatma veya hazırlık gözlemi bu süre bütçesi içinde sonuçlanabilir. Değişen niyet veya yabancı sahiplik derhal reddedilir. Kaybolan bir okuma veya süresi dolan bir gözlem, muhtemelen sağlıklı bir adayı otomatik olarak emekliye ayırmadan `recovery-required` durumunu kaydeder. Makbuzu inceleyin ve tüm hizmet durumunu uzlaştırın veya kurtarma talep edin; her iki işlem de belirsiz bir başlatmayı tekrarlamaz.

`af43c7e3` ile derlenen bir CLI, süresi dolan bütçeyi `details.timeoutMs` alanında bildirir. Bir alt sistem bekleyen bir gözlem sağladığında `details.lastObservation`; aşamasını, nedenini ve bildirilen herhangi bir PID değerini tanımlar. Güncellemeyi çevrimdışı incelediğinizde aynı neden `receipt.error` alanında görünür. Bir `console` gözlemi bekleyen bir Console yayınını tanımlayabilir. Bir `applications` gözlemi ise yeni bir işlem nesli bekleyen uygulamanın adını belirtebilir.

İncelenen özetin uygulanması ilk olarak `draining` durumunu kaydeder. `d52ccdde` içeren derlemelerde, `consolePublication` içeren bir plan, mevcut Console ve uygulamalar hizmet verirken yeni nginx konteynerini tahsis eder. Konteynerin yerel kimliği, portu, yapılandırması ve bağlı derlemesi planla eşleşmelidir. Makbuz, tahsisin ne zaman başlayıp bittiğini `consoleAllocation.target` içinde kaydeder. Eski Console adresini serbest bıraktığında denetleyici aynı konteyneri başlatır ve derleme damgasını HTTP üzerinden okur. Kaybolan bir Docker yanıtı, kaydedilen kimliğe göre uzlaştırılır.

`d52ccdde` çalıştıran bir macOS örneğinde, orijinal nginx konteyneri hâlâ Console adına ve portuna sahipken launchd hizmeti durdurmayı tamamlayabilir. Bu durumda güncelleme `The canonical Console belongs to another allocation` hatasını bildirir ve uygulama başlatmayı bekletir. Aynı hata bu derlemede kurtarmayı da engelleyebilir. Operatör destekli kurtarma zamanlamadan önce `plan.consolePublication.containerId` içindeki orijinal kimliği, tahsis makbuzunu ve HTTP üzerinden sunulan derlemeyi inceleyin. Hizmet veren kimlik doğrulanana kadar mevcut konteyneri ve yapılandırmasını koruyun.

`d1068168` ile derlenen koordinatör, denetimli kapatma sonrasında genel adı hangi konteynerin tuttuğunu doğrular. Seçilen denetleyiciyi başlatmadan önce incelenen önceki konteyneri tam Docker kimliğiyle serbest bırakır. Docker yanıtı kaybederse kurtarma işlemi aynı emekliye ayırma makbuzunu kullanarak bu kimliği gözlemler. Genel adda farklı bir konteynerin bulunması işlemi engeller. Hazır bir tahsisin yeniden kontrol edilmesi, ilk kez hazır olduğu zamanı korur.

Kabul aşamasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen tamamlanmamış denemeleri iptal edebilir. Halihazırda tamamlanmış bir deneme, yeniden oynatılmadan gözlemlenir. Denetleyici daha sonra herhangi bir işlemi durdurmadan önce güncel bir kurtarma sertifikası ve değişmemiş yeniden başlatma niyeti gerektirir. Yeni bir yedekleme denemesi veya değişmiş aktif revizyon yeni bir inceleme gerektirir. Hizmet veren denetleyici, bu kabul sözleşmesi için `runtimeRestartAdmissionProtocol: 1` değerini duyurur.

Duraklatma, arka uç değişimi sırasında da korunur: yeni denetleyici, zamanlamaları geri yüklemeden ve yedekleme etkilerini kabul etmeden önce aynı yerel güncelleme makbuzunu okur. CLI yanıtı kaybolmuş olsa bile `accepted`, `rolled-back` veya `aborted` kalıcı olarak kaydedildikten sonra kayıtlı zamanlamalar devam eder. Bekletme süresince tek bir kapsamlı gözlemci bir saniye sonra makbuzu yeniden kontrol eder. Bilinmeyen yedekleme taleplerini hiçbir zaman temizlemez veya operatörün zamanlamalarını yeniden yazmaz. `omnitron backup schedules` komutu duraklatmayı bildirir; JSON çıktısındaki `admission` alanı, güncelleme özetini/aşamasını veya kanıt eksik ya da geçersizse bir `unconfirmed` nedenini içerir.

Kabul kapatma öncesinde başarısız olursa güncelleme kendi duraklatmasını serbest bırakır ve `aborted` kaydeder; uygulamalar geri alma yeniden başlatması olmadan devam eder. Kaybolan bir serbest bırakma onayı makbuzda `draining` durumunu bırakır. Bu aşamanın kurtarılması, uygulamaları durdurmadan veya geri yüklemeden yalnızca aynı planın kabulünü serbest bırakır. `omnitron backend status`, tüm etkinlikleri ve kurtarma engelleyicilerini bildirmeye devam eder.

Her yığın halihazırda birebir aynı kayıtlı altyapı koruma incelemesine sahip olmadığı sürece, geri alma arka ucu da incelenmiş yığın başlatmayı desteklemelidir. Yeni bir adayın kurulması önceki çalışma zamanına bu yeteneği eklemez. Daha eski bir kurulum için önce `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` ile yalnızca arka uç geçişini kontrol edin. Bu geçiş incelenip etkinleştirildikten sonra `local-sync` işlemini yeniden hazırlayın. Yalnızca arka uç adımı sahibi ve uygulamaları korur; sonraki yerel plan bunların yeniden başlatılmasını kapsar ve sahip geri alması için yükseltilmiş arka ucu saklar. Kapsamı ve kurtarma sözleşmesi için [arka uç devri](./backend-handoff.md) sayfasına bakın.

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` modülünden `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` veya `runtimeDigestRecord` işlevlerini içe aktarır. `inspectRuntimeArtifact`, doğrulanmış bir dosya sistemi anlık görüntüsü (`RuntimeArtifact`) için bir `assertUnchanged()` denetimi döndürür ve özet doğrulaması ile son tek geçişli güncellik denetimi arasında çalıştırılan isteğe bağlı bir `readDetails` geri çağrısı kabul eder. Değişen bir anlık görüntü kanıtı geçersiz kılar; bu, çalıştırma veya etkinleştirme için kalıcı bir yetki değildir.

## Bir dağıtımı izleme {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef yığını seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı onaylar. Pencereyi kapatmadan önce başlatmayı ve her neslin sağlık durumunu kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>`, seçilen yayıncı ve sabitlenmiş proje ile çerçeve commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını inceleyin. |
| İnceleme | `omnitron pipeline show <id>`, ortam değerleri dahil kayıtlı bir tanımı okur. Çıktıyı gizli tutun. Bir çalıştırma için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>`, kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Geçiş provası yapma | `omnitron stack prepare-rehearsal <project> <stack> <release>`, fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>`, incelenen uygulama kayıt defterini bu özel kopya üzerinde çalıştırır. |
| Yazma sonrası dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>`, dönüş sürümüne, yoklama commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdi ile `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabulü kontrol etme | `omnitron stack check-release <project> <stack> <release>`, hedefin bu sürümü kabul edip etmediğini bildirir. Herhangi bir şeyi durdurmadan önce engelleyicileri inceleyin. |

### Kaybolan bir yanıtı kurtarma {#recover-a-lost-reply}

Önce `omnitron pipeline reconcile <runId>` ile orijinal çalıştırmayı inceleyin. Uzlaştırma makbuzları okur. Eksik bir yanıt tek başına alıcının halihazırda işlem yapıp yapmadığını söyleyemez.

- Seçilen bir sürüm için `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri onaylayın**. Orijinal `--release`, `--manifest` özetini ve `--node-id` değerini sağlayın. Bu işlem başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam bir durdurma için `omnitron stack confirm-stop <project> <stack>` ile **orijinal işlemi onaylayın**. `--operation`, `--source-node` ve `--source-host` parametrelerini incelenen durdurma işlemiyle eşleştirin.
- Kesintiye uğrayan bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>`, bir ön koşul başarısız olduktan sonra atlanan uygulamaların önizlemesini gösterir. `--review` bayrağını vermeden önce önerilen listeyi doğrulayın.

### Kesintiye uğrayan bir kurulumu inceleme {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için nitelikli bir denetleyici ile `omnitron fleet rollout inspect-stage-fence <node>` komutunu kullanın. Karşılık gelen Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana bilgisayar ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation`, yanıt vermeyen bir yükleyiciyi ve kirasını inceler. Kayıtlı örnekte yalnızca incelenen kirayı emekliye ayırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Makbuzunu çalıştırmayla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'ı arka planda başlatır. Geçerli çalışma dizininde veya herhangi bir
üst dizinde `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek                      | Etki                                                               |
| ---------------------------- | ------------------------------------------------------------------ |
| `-c, --config <path>`        | `omnitron.config.ts` için açık yol                                 |
| `-p, --project <name>`       | Başlangıç proje adı (varsayılan: CWD'den otomatik algılama)        |
| `-f, --foreground`           | Daemon'ı terminale veya denetleyiciye bağlı çalıştır               |
| `--no-infra`                 | Docker altyapı sağlamayı atla                                      |
| `--no-watch`                 | Daemon genelinde dosya izlemeyi devre dışı bırak                   |
| `--master`                   | İlk çalıştırma: bir kümede master olarak yapılandır                |
| `--slave [host:port]`        | İlk çalıştırma: slave olarak yapılandır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp`   | Otomatik konsol arayüzü başlatmayı aç/kapat                        |

Ön plan başlatması kontrolü CLI çıkış işleyicisine değil, daemon yaşam döngüsüne devreder. İşlem başlatma sonrasında RPC sunmaya devam eder; kapatma işlemini Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` komutu bu durumu bildirir ve ikinci bir denetleyici başlatmadan döner.

### `omnitron down` {#omnitron-down}

Daemon'ı durdurur — bu bağımsız kuruluma ait tüm yönetilen projeleri, yığınları (stack) ve
altyapı kapsayıcılarını zarif bir şekilde durdurur. Yalnızca metin çıktısı üretir
(başlamadan önce `--json` ve `OMNITRON_OUTPUT=json` seçeneklerini `2` çıkış koduyla
reddeder) ve kapatma başarısız olursa ya da daemon'a ulaşılamazsa sıfır olmayan bir
çıkış koduyla sonlanır.

### `omnitron release preflight` {#omnitron-release-preflight}

Derleme aracı kullanılabilirliğini, yapılandırılmış derleyici kapasitesini, etkin ve kuyruğa alınmış
işleri ve paylaşılan depo yayını (shared-store publication) desteğini inceler. CI veya
ardışık düzen kapıları için `--json` destekler.

### `omnitron release builds [project]` {#omnitron-release-builds}

Denetleyici derleme işlerini listeler; isteğe bağlı olarak kayıtlı tek bir `[project]` ile sınırlandırılabilir.
Aracı veya CI istemcileri için `--json` destekler.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Kimliğine göre tek bir derleme işini, kapıları, ilerleme durumu ve son hatasıyla birlikte okur.
İş tamamlanana kadar aşama geçişlerini gözlemlemek için `--follow` geçirin;
`--json` destekler.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Diğer projelerin tuttuğu yuvaları bozmadan kuyruğa alınmış veya çalışmakta olan tek bir derleme işini kimliğine göre iptal eder.
`--json` destekler.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanarak yerel veya uzak bir yığın için
dağıtım kabul kararını okur. `--json` destekler ve
reddedilme durumunda sıfır olmayan bir çıkış koduyla sonlanır.

| Seçenek | Etki |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: aynı sahip ve korunan kapsayıcılar üzerinde bir uygulama yeniden başlatmasını inceler |
| `--add-application <name>` | `--infrastructure preserve` ile birlikte, `stoppedStackReconciliation` özelliğini destekleyen bir alıcıda tek bir bağımsız uygulama (başlatma bağımlılığı veya geçiş içermeyen) eklemeyi inceler |
| `--return-expansion <digest>` | `--infrastructure preserve` ile birlikte, tek uygulamalı bir genişletmeden dönüşü inceler (elde edilen incelemeyi `stack start --deployment-review <digest>` komutuna geçirin) |
| `--prepared <digest>` | Hazırlanmış kesin bir değiştirme kaynağını yeniden denetler |
| `--recovery-release <id>` | Geçirilen şema üzerinde yazma işlemleri için kalifiye edilmiş bir geri dönüş sürümünü inceler |
| `--recovery-run <uuid>` | Kurtarma sürümü için yerel kalifikasyon çalıştırma kimliği |
| `--recovery-probe <commit>` | Kalifiye uygulama kurtarma yoklamasının tam Git commit'i |
| `--first-write` | Eklemeli bir geçiş için denetlenen uygulamaları ve ilk yazma kabulünü inceler |
| `--verify-run <uuid>` | İlk yazma incelemesi sırasında yerel olarak kapatılmış bir fiziksel kopyayı yeniden okur |

### `omnitron ping` {#omnitron-ping}

Daemon'ın soketi üzerinden yanıt verip vermediğini yoklar. `0` çıkış kodu erişilebilir olduğu anlamına gelir;
sıfır olmayan çıkış kodu daemon'ın kapalı veya erişilemez olduğu anlamına gelir. Yalnızca metin çıktısı üretir
(`--json` ve `OMNITRON_OUTPUT=json` seçeneklerini `2` çıkış koduyla reddeder; yapılandırılmış canlılık
denetimleri için `omnitron --json status` veya `omnitron --json health`
kullanın).

### `omnitron kill` {#omnitron-kill}

`omnitron down` yanıt vermediğinde yerel daemon işlemini zorla sonlandırır. Zarif uygulama
boşaltma gerçekleştirmez; sonrasında çalışan işlemleri ve sahip
makbuzlarını inceleyin.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platformun işlemlerini işletim sistemine kaydeder. Yerleşik kipte,
bağımsız koruyucu (guardian) arka ucu denetlerken sahip (owner) uygulamaları çalışır durumda tutar.
Bağlı kipte daemon uygulama işlemlerine de sahip olduğundan arızalanması bunları kesintiye uğratabilir.
İşletim sistemi denetimi ve uygulama denetimi ayrı sorumluluklara sahiptir.

| Komut | Etki |
| ------- | ------ |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik kip durdurulmuş bir arka uç ve sahip gerektirir |
| `omnitron service install --prepare` | İşlemleri durdurmadan bağımsız sahip/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Kurulu bir sahip sürümünü seçilen koruyucu/arka uçtan ayrı olarak hazırlar |
| `omnitron service initialize-system-slave [review] [--check]` | Hem sistem hem de kullanıcı systemd yöneticileri her iki rolün de bulunmadığını bildirdiğinde boş bir Linux kurulumunda yalnızca yerleşik slave ilkesini (`executionHost.enabled: true` içeren `config.json`) denetler (`--check`) veya başlatır |
| `omnitron service publish-initial-system-plan [review] [--check]` | `service install --scope system --prepare` sonrasında boş bir Linux kurulumunda ilk özel yerleşik denetim kaydını (`supervision.json` ve `execution/`) denetler (`--check`) veya yayımlar |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | Durdurulmuş ilk `/etc/systemd/system` birim çiftini incelemek, kurmak veya gözlemlemek için kök operatör komutu (`OMNITRON_HOME`, `NODE_OPTIONS` veya `NODE_PATH` olmadan temiz bir ortamda); `partial` durumunda `1` ile çıkar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Özel Linux servis hesabı, denetlenmiş denetim kaydını yayımlar ve bir öncekini korur. |
| `omnitron service system-pair <action>` | Ana makine yöneticisi özel systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma tam incelemeyi gerektirir. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Özel Linux servis kimliği altında korunan her iki çalışma zamanı önizlemesini okur. |
| `omnitron service system-transition <operation>` | İncelenmiş bir systemd çifti geçişini (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`) denetler; uyumsuz ve reddedilmiş doğrudan bir operatörü değiştirirken `--recovery-review` önceki `prepared.json` dosyasının SHA-256 değerini kabul eder ve `--retention <hex>`, onaylanmış soğuk bir güncellemeden sonra yerini aldığı çalışma zamanını kaldırmak için `retire` işlemini sürer (gizli `omnitron service system-seal` onaylanmamış bir doğrudan hazırlığı mühürler; gizli `omnitron service system-revalidate` mühürlenmiş, korunmuş yığınlı bir başlatma seçimini bir kez yeniler veya gözlemler). |
| `omnitron service receiver-completion --request <base64url>` | Çözümlenmemiş bir pasif alıcı kurulumunu, yüklemeyi yeniden oynatmadan bağımsız bir denetçi aracılığıyla korunan doğrulanmış kaynağından tamamlar. |
| `omnitron service receiver-retention --request <base64url>` | Sıradan bir ardıl kurulumun ardından önceki bir pasif alıcı aşamasından yalnızca doğrulanmış yinelenen `source/` ve `runtime.tgz` dosyalarını emekliye ayırır. |
| `omnitron service user-enrollment --request <input>` | Salt okunur Linux kullanıcı yöneticisi kayıt incelemesi (`--json` zorunludur; kiralama sınaması veya değişiklik oluşturmaz). |
| `omnitron service user-operator <operation> --review <digest>` | Etkin Fleet kiralaması altında kalifiye, etkin olmayan bir Linux kullanıcı yöneticisi operatörünü (`inbox`, `place`, `inspect`) alır veya inceler. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | Herhangi bir değişiklik oluşturmadan etkin Fleet kiralaması altında bir Linux kullanıcı yöneticisi önerisi hazırlar. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | Kayıtlı ana makinede doğrulanmış bir operatörü ve Fleet kullanıcı planını bağlar (veya korunan onayı inceler). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | Etkin Fleet kiralaması altında onaylanmış kesin kullanıcı yöneticisi komutunu bir kez yürütür (`execute`) veya gözlemler (`observe`) (gizli `omnitron service user-pair-maintenance --selector <hex>` incelenmiş ağ geçidi bekletmelerini işler; gizli `omnitron service user-pair-retention --request <hex>` onaylanmış soğuk bir güncellemeden sonra yerini aldığı Linux kullanıcı kapsamı çalışma zamanını emekliye ayırır). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Bir Linux sistem teslim geçişi sırasında eski bir pasif hazırlama çitini inceler veya kurtarır |
| `omnitron service recover-installation` | Kesintiye uğramış bir işletim sistemi servis kurulumunu inceler veya kurtarır |
| `omnitron service uninstall` | Denetlenen daemon'ı durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetim yapıp yapmadığını ve ne bildirdiğini gösterir |

Hazırlama işlemi her iki rolü de varsayılan olarak seçilen mühürlü çalışma zamanına ayarlar. `--owner-runtime`,
zaten kurulu ve doğrulanmış başka bir sahibi tam SHA-256 değeriyle seçer. Yerel
yürütülebilir dosyası ve bildirilen yetenekleri seçilen arka ucu karşılamalıdır. İncelenmiş kapatma sonrasında
aynı sahip özeti, seçilen arka uç özeti ve servis kapsamı ile kurulum yapın.
Farklı kurulu rolleri incelemek için durdurulmuş durumdayken `service install --prepare` komutunu tekrarlayın.
Kaydedilen plan hâlâ aynı örneğe, yürütme dizinine, kapsama ve yerel servislere ait olmalıdır;
geçerli kabukta bulunmayan gizli bilgiler dahil olmak üzere doğrulanmış özel ortamı birebir korunur.
Geçersiz kayıtlı kayıtlar hazırlamayı reddeder. Kurulum, çalışma zamanı işlem kilidi altında
katı rol eşleştirmesini korur ve durdurulmuş işlemler ile hareketsiz yerel servisler gerektirir;
yalnızca eksik bir PID tek başına yeterli değildir. Servisleri durdurmaz, bir geri dönüş seçmez veya
eski bir sahibin yeteneklerini otomatik olarak yükseltmez. Yalnızca arka uca yönelik güncellemeler `backend upgrade` kullanır ve
mevcut sahibi korur.

| Platform | Kapsam (`--scope user\|system`) | Yazılan dosya |
| -------- | ------------------------------- | ------------- |
| macOS | `user` (master için varsayılan) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (yerleşik kipte + `dev.omnitron.owner.plist`) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (yerleşik kipte + `dev.omnitron.owner.plist`) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (yerleşik kipte + `omnitron-owner.service`) |
| Linux | `system` (slave için varsayılan) | `/etc/systemd/system/omnitron-daemon.service` (yerleşik kipte + `omnitron-owner.service`) |

**Yeniden başlatmalar yalnızca çökme durumundadır**, bu nedenle `up` ve `down` önceki anlamlarını
korur. Zarif bir `omnitron down` 0 koduyla çıkar ve kapalı kalır; bir
çökme veya `SIGKILL` anormal şekilde sonlanır ve yeniden başlatılır
(launchd üzerinde `KeepAlive={SuccessfulExit:false}`, systemd üzerinde
`Restart=on-failure`). Servisi kurmak `down` komutunu elinizden
almaz.

Bağlı kipte denetleyici, `omnitron up` komutunun çatalladığı aynı `daemon-entry.js` dosyasını
çalıştırır — iki başlatıcılı tek bir daemon kod yolu — ve bu giriş noktası
tek örnek PID koruması tutar; böylece ikisi hiçbir zaman aynı anda
bağlanamaz.

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9 sürümünden itibaren, bir kaynak uygulamayı başlatmak veya yeniden
başlatmak, başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Onarılan bir
paket kurulumu, uygulama kaynak dosyaları değişmemiş olsa bile yeniden
çözümlenir. CLI ve RPC yalnızca çevrimiçi olduğu doğrulanan uygulamalar için
başarı bildirir; yeniden denemeden önce başarısız olmuş veya devam eden bir
başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanı pnpm kancasını ve dağıtım kilit dosyasını hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir; `--reuse-only <digest>` yeniden derlemeden doğrulanmış bir derlemeyi yeniden kullanır |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, durdurulmuş bir yerel çalışma ağacını incelenmiş altyapı üzerinde başlatır ve izlemeye devam eder. Tek seferlik bir çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>] [--explain]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir yığın için, SDK çıktılarını ve mevcut sahip nesillerini kaydedilmiş yenileme makbuzlarıyla karşılaştırır. `--explain`, sahiple iletişim kurmadan (`admission: "not-checked"`) yerel kayıt defteri meta verileri, checkout revizyonu/ağacı, kilit dosyası/girdiler, çözümlenmiş SDK sürümleri ve `previous.identity` (`device-changed-without-uuid`; yeni macOS makbuzları APFS birim UUID'si + inode bağlar) üzerinde çevrimdışı bir tanılama çalıştırır. Genel `--json` seçeneğini destekler. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Diğer yığınlara dokunmadan, değişmemiş ve kabul edilmiş bir kayıt defteri SDK'sı üzerinde tek bir yeni `preserve` başlatmasını (veya bildirilen `staticCheckoutFiles` ile sınırlı bir değişikliği) onaylar. Depo nesne biçimiyle eşleşen tam küçük harfli SHA-1 (40 hex) veya SHA-256 (64 hex) tüketici commit kimliklerini kabul eder. |
| `omnitron sdk prepare [checkout] --check` | Sonraki geliştirme seçiminin bir kurtarma anlık görüntüsüne ihtiyaç duyup duymadığını öğrenir. Tüketiciler hizmet verirken anlık görüntüyü saklamak için `--check` seçeneğini çıkarın. |
| `omnitron sdk reconcile --stack <name> --check` | Kaydedilmiş bir SDK başlatmasını sahiple karşılaştırarak inceler. Onaylanmış bir başlatmayı doğrulamak için `--check` seçeneğini çıkarın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuşken mevcut dosyaları inceler. `--review <digest>` incelenen durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Açık geri alma yapıtlarıyla incelenmiş, dondurulmuş bir kayıt defteri SDK geçişini geri yükler veya hazırlar (tam SHA-1/SHA-256 tüketici nesne kimliklerini doğrular; önceden SDK makbuzu olmayan ilk geçişte, `plan.before.rollbackPatch` altında geri alma için tam olarak bir adet commit edilmiş `@omnitron-dev/prism` yamasını saklayabilir; farklı bir pnpm sürümünü sabitleyen eş bir yerel projeyi incelerken `OMNITRON_SDK_INSPECTION_PNPM` değişkenini mutlak bir pnpm ikili dosyası yoluna ayarlayın) |
| `omnitron sdk vendored` | Commit edilmiş SDK arşivlerini geri yükler; kilit dosyası bütünlüğünü, kurulu dosyaları ve geçişli paketleri doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan saklanan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` seçeneğini kabul eder. Geliştirici seçimi makineye yereldir.
İzleyici, `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka planda
bir izleyici oluşturmaz. Bu komutu çalışır durumda tutun veya çıktıktan sonra yeniden başlatın.

`recover`, doğrulanmış dosya sahipliğine sahip saklanmış bir geçiş ve durdurulmuş
kaynak uygulamalar gerektirir. `--stack` ile adlandırılmış yerel yığını da
denetler. Kesintiye uğramış bir derleme veya kurulum öncesinde sahipliği
kaydedilmemiş ilgisiz düzenlemelerin veya çıktıların üzerine yazmayı reddeder.
Kurtarma işlemi baytları ve bağlamaları geri yükler; uygulamaları yeniden
başlatmaz veya hazır olduklarını onaylamaz. Çalışmaya devam etmeden önce
`sdk status` çıktısını ve incelenen yığın durumunu kontrol edin.

Omnitron 0.4.9 sürümünden itibaren `sdk status`, mevcut Turbo derleme
girdilerini, yerel Node üreticisini ve çıktı özetlerini de doğrular. Yalnızca
kaydedilmiş derleme kontrol noktasıyla eşleştiklerinde güncel bir derleme
bildirir. Değişen kaynaklar veya bağımlılıklar, tamamlanmamış bir derleme ya da
daha eski bir kontrol noktası, yeniden derlemek için `sdk dev` gerektirir;
inceleme hiçbir zaman kurulum, derleme veya uygulama yeniden başlatması yapmaz.

Onaylanmış bir kayıt defteri SDK kurulumu çalıştıran bir yığın için
`sdk status --stack`, kabul edilmiş bir `local-sync` çalışma zamanı
güncellemeleri zinciri tarafından üretilen yeni uygulama nesillerini de
doğrular (bağlı bir `registeredPath` fiziksel `root` konumuna çözümlendiğinde ve
hizmet veren nesiller, sahip kimliği, saklanan durdurma kimliği ile envanter;
prepare, admit, restore ve accept aşamaları boyunca eşleştiğinde
`runtime update prepare` tarafından eklenen salt okunur `registrySdk` temel
çizgisini kullanarak). `registrySdk` yalnızca `sdk status --stack` için bir
temel çizgi kanıtıdır — kurulum makbuzlarını hiçbir zaman değiştirmez veya SDK
seçimi, kurtarma, uzlaştırma ya da geçiş için yetki vermez ve iptal edilen bir
plan, geri alma, düz durdurma/başlatma, `preservationRenewal` veya değişmiş bir
checkout tarafından oluşturulamaz. SDK saklama sırasında ilerleme satırları,
tamamlanan normal dosyaları, sembolik bağlantıları ve mantıksal MiB miktarını
en fazla her 2 saniyede bir (ve `verify` aşamasında bir kez) bildirir.

SDK izleme, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9 sürümünden itibaren izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini izler; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreteçler ve paylaşılan yapılandırma dahil olmak üzere derleme girdilerini Turbo'da tanımlayın. Desteklenmeyen veya sınırlandırılmamış izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler daha sonra işlenir. Üretilen çıktılar ve kurulu bağımlılıklar bir yeniden derleme döngüsünü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

*Proje*, birden çok adlandırılmış yığına sahip tek bir depodur. Depoyu bir kez
kaydedin; alt dizin yapılandırmaları bu sahibe yığınlar sağlar. Bileşim ve
güvenli birleştirme için bkz. [projeler ve yığınlar](./projects.md).

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Depoyu bir kez kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Her kaynak yığını içe aktarır; isteğe bağlı `--registration` daha eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | İçe aktarılan bir kaynağı uygulamaları yeniden başlatmadan bağımsız bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıklar ve kapsam uyarıları; genel `--json` seçeneğini destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Yığın yönetimi {#stack-management}

Bir *yığın*, bir proje içindeki adlandırılmış bir ortamdır (tipik
değerler: `dev`, `staging`, `prod`). Yığınlar, dağıtımları ve
altyapıyı projenin uygulamalarının bir alt kümesine sınırlandırır.

| Komut | Etki |
| ------- | ------ |
| `omnitron stack list [-p project]` (takma ad `stacks list`) | Tüm projelerdeki tüm yığınlar (`-p, --project` ile filtreleyin) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir yığın oluşturun (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir yığını silin |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığın içindeki uygulama bazlı durum (ve isteğe bağlı uzak dağıtım onay beklemesi) |
| `omnitron stack progress <project> [stack]` | İşlem kimliği ve varsa sürüm kimliği dahil olmak üzere yığın, düğüm ve uygulama başına en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesinde salt okunur ön koşul kontrolleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı (`--checkout-restart`, checkout ağ geçidi yeniden başlatma kurtarmasından önceki bir yerel arka ucu köprüler). Uygulamaları bulundukları gibi durdurulmuş veya çalışır durumda bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Korunan konteynerlere sahip çalışan bir yerel çalışma ağacı yığınında [yerel ağ geçidi Lua yeniden yüklemesinin](#reload-local-gateway) yönetici önizlemesi veya onayı (`--revalidate`, bir Docker yeniden başlatmasının ardından kontrol eder). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Uygulamaları başlatmadan soğuk başlangıç sonrası yerel bir ağ geçidi değişikliğini inceleyin.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Yapılandırılmış depodan eksik bir sürümü alın, hedef kabulünü kontrol edin ve arşivleri yerel veya uzak bir yığında hazırlayın |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığını başlatın. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. `--infrastructure preserve` ile `--add-application` / `--return-expansion`, tek bir uygulama genişletmesini uygular veya geri alır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel yığını kayıtlı kaynağından başlatın ve sürüm seçimini temizleyin. Yalnızca sürüm kullanan yığınlar bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme durdurmasında düğümlerdeki korunan sürümü devam ettirin. Kısmi ve onaylanmamış sonuçlar sıfır olmayan bir çıkış koduyla çıkar. `--json` çıktısındaki her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ile her hedefi inceleyin. Varsayılan davranış, birimleri koruyarak uygulamaları ve konteynerleri durdurur. Konteynerleri ve sahipliği korurken uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını gösterin (konteynerler, portlar) |

Yalnızca uygulamalara yönelik bir bakım durdurması, otomatik uygulama devam ettirmeyi de
devre dışı bırakır ve seçili sürümü korur. Bir arka uç veya sahip yeniden başlatması
uygulamayı yeniden başlatmaz; açıkça `stack start` kullanın. Her iki durdurma modu da aynı izinleri,
incelemeyi, yürütme çitini ve düğüm başına makbuzları paylaşır. Korumayı onaylayamayan
eski bir uzak düğüm, yıkıcı bir geri dönüş almak yerine hazırlığı engeller.
Bkz. [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatmasının ardından {#revalidate-local}

Aynı konteynerler yeniden sağlıklıysa ancak gözlemlenen nesilleri
değiştiyse, bir yönetici çalışan arka uçtaki kanıtları inceleyebilir.
Bu işlem; altyapısının sahibi olan kayıtlı bir yerel yığın, korunan
bir tahsis ve mevcut bir koruma başlatma onayı gerektirir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, yığını, konteyner kimliklerini ve değişiklikleri karşılaştırın.
Onaylayıp onaylamamaya karar vermeden önce `data.launch` değerini inceleyin.

| Ne değişti? | `data.launch` | Onaylamanın etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kayıtlı başlatma onayı güncel kalır. |
| Yalnızca yerel gözlem farklılık gösteriyor | `renew` | Omnitron, bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme sistemi yeni gözlemi alır. Kayıtlı başlatma değişmeden kalır. |

Başlatma kendi incelemesini gerektiriyorsa, bunu
`omnitron stack start sample dev --infrastructure preserve --dry-run` ile inceleyin.

Onaylamak için tam `data.digest` değerini
`omnitron stack revalidate sample dev --review <digest>` komutuna geçirin. Bu komut
konteynerleri yeniden inceler. Değiştirilmiş bir konteyner veya değişmiş bir sahip, yapılandırma
ya da giriş (ingress) bağlaması onayı engeller. Her iki adım da uygulamaları başlatmaz,
konteyner sağlamaz, sürüm seçmez veya geçiş (migration) çalıştırmaz.

### Yerel bir ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi konteynerine sahip, çalışan ve bağımsız olarak sahiplenilen
bir yerel çalışma ağacı yığınında yönetici, uygulamaları durdurmadan veya konteyneri
değiştirmeden, iki farklı 40 karakterlik Git commit'i arasında değişen mevcut tek bir
`lua/*.lua` dosyasını (`0644` modu) inceleyip yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme her iki commit'i yerel Git nesnelerinden okur; HEAD'in, Git indeksinin
ve canlı bağlanmış dosyaların `--to` ile eşleştiğini doğrular; dört salt okunur
ağ geçidi bağlamasını (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
doğrular ve 64 karakterlik bir SHA-256 `digest` ile birlikte `operation: "reload"`
(veya önceden onaylanmış bir yeniden yükleme yalnızca izleyici uzlaştırmasını bekliyorsa
`"adopt"`) döndürür. `--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme, OpenResty yapılandırmasını test eder,
`~/.omnitron/gateway-reloads/<container-id>/checkout.json` altında özel bir niyet makbuzu kaydeder,
tek bir `HUP` sinyali gönderir, aynı ana süreç altındaki yedek çalışanların gelmesini bekler
ve yalnızca `launch` değeri `renew` olduğunda kayıtlı başlatma onayını yeniler. Onay sırasında
RPC alındısı kaybolursa CLI `outcome: "unknown"` ile sıfır olmayan bir çıkış koduyla sonlanır
ve otomatik olarak yeniden denemez; başka bir işlem yapmadan önce yığını inceleyin ve önizlemeyi yeniden çalıştırın.

Devre dışı bırakılmış bir yerel yığın için, mevcut tamamlanmış `--keep-infrastructure` durdurmasıyla birlikte `--retained-stop <uuid>` kullanın (etkin bir altyapı izleyicisinin çalışmadığı soğuk bir ağ geçidi durdurması, `stack stop --keep-infrastructure --dry-run` çıktısında `coldGateway: true` ayarlar ve bağımsız envanter onayının yanı sıra açık bir `--review <digest>` gerektirerek `retainedGatewaySha256` değerini kaydeder). `--revalidate` ve `--retained-stop` birbirini dışlar ve `--retained-stop` küçük harfli bir v4 UUID olmalıdır. Korunan her konteyner kimliğini, başlangıç zamanını ve Lua özetini kontrol edin. `--review <digest>` eklerken aynı commit'leri ve durdurma UUID'sini koruyun. Önizleme ve onay `savedStart: null` ve `launch: "separate-review-required"` bildirir. Uygulamalar durdurulmuş halde kalır. Ağ geçidi makbuzu bir SDK, yedekleme veya veritabanı geçişine yetki vermez.

### Korunan altyapı ile yeniden başlatma {#restart-with-preserved-infrastructure}

Korunan bir sürüm için yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenmiş durdurmanın ardından, tam olarak o başlatma için döndürülen özeti kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması, sürüm kabulünü ve yerel altyapı kanıtlarını yeniden kontrol eder.
Sağlama, kurulum, geçişler, statik yüklemeler ve ortam sağlamayı atlar;
bir uyuşmazlık başlatmayı reddeder. Çalışma zamanı veya kurulu yol değişikliği
önceki özeti geçersiz kılabilir ve yeni bir inceleme gerektirebilir.

`stack stop --keep-infrastructure` koruma ilkesini kalıcı olarak seçer. Düz bir
başlatma veya otomatik başlatma, bunu sessizce uzlaştırma ile değiştiremez. Açık
`--infrastructure reconcile`, ayrı olarak incelenen bir sağlama, kurulum ve
geçiş işlemidir. Sorumluluk sınırı için bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console'da **Stacks → Diagnose** altında görünür. JSON çıktısı
`checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred`
kapsamını içerir. Çıkış kodu `0`, ön koşul kontrollerinin geçtiğini (muhtemelen planlanan
oluşturma/indirmelerle) ifade eder; `1` engelleyicilerin bulunduğunu; `2` ise kanıtların eksik olduğunu
veya isteğin başarısız olduğunu ifade eder. Başarılı bir ön koşul kontrolü, veritabanı
geçişlerini veya uygulama başlatmayı onaylamaz. Hiçbir sağlama veya geçiş gerçekleştirilmez.

Yerel Docker kontrolleri bildirilen konteyner sahipliğini, belirtim değişikliklerini,
sağlığı, imaj ve adlandırılmış birim kullanılabilirliğini, bind mount'ları ve ana makine port çakışmalarını içerir.
Uzak hedef ana makine kontrolleri açıkça eksik kalır; `infra inspect` ve
`node check` tamamlayıcı kanıtlar sağlar. Proje yapılandırması, daemon'ın
yüklü yapılandırmasıdır; proje yapılandırma dosyalarını düzenledikten sonra onu yeniden yükleyin.

### Durdurulmuş bir yığını incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Neyi tesis eder |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Nitelikli derleme makinesinde taşınabilir dağıtım bildirimlerini yakalar. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana makine yapılandırmasını ve birim özetlerini okur. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu bir özel yapılandırmayı tasdikler ve Linux alıcısında kısa ömürlü pasif bir kuruluma yetki verir. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini kullanarak incelenen ana makine yapılandırmalarını kurar. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış parmak izlerini kullanarak verilen Monero mainnet alt adreslerini bir cüzdana karşı kontrol eder. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Durdurulmuş bir yığının sürümünü ve alıcısını inceler. Döndürülen özeti `--review` parametresine geçirmek bu yerleşimi kaydeder (başlatmaları `stack confirm-start --journal-run <ids...>` ile onaylayın). |

Bir yerleşim kararı hedefi belirler. Başlatma sonrasında çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch` bir uygulama için kaynak gözlemini kontrol eder. Kaydını incelemek için `omnitron watch status <app>` (mevcut olduğunda `Source build <state> · attempt <N> · accepted <N|none>` çıktısını verir), süreç çalışırken gözlemi bekletmek için `omnitron watch suspend <app>` ve gelecekteki değişiklikler için bu kaydı geri yüklemek amacıyla `omnitron watch resume <app> <receipt>` komutlarını kullanın.

Bu komutlar bir `[app]` argümanı kabul eder. Uygulama belirtilmediğinde,
yönetilen **tüm** uygulamalar üzerinde çalışırlar.

`start`, `stop` ve `restart` yalnızca metin çıktısı üretir ve bir eylemi başlatmadan önce `--json` ile
`OMNITRON_OUTPUT=json` seçeneklerini reddeder. Ortaya çıkan uygulama durumunun
yapılandırılmış bir gözlemi için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Çalışan daemon üzerinden adlandırılmış bir uygulamayı başlatır. Filo genelinde bir başlatma işlemi, durdurulmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçilen uygulamaları durdurur. Zorla durdurma istemek için `--force` geçirin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Adlandırılmış bir bootstrap uygulaması için denetlenen alt süreçleri sırayla yeniden yükler; ilk alt süreç hatasında, kimlik değişikliğinde veya 30 saniyelik sağlık zaman aşımında durur. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam bir yeniden başlatma çağırır. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam bir uygulama adı kullanın. Mevcut bir uygulama, bir proje yeniden yüklemesinden sonra da dahil olmak üzere kayıtlı başlatma tanımını kullanır. İki yığın tarafından paylaşılan kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tutamaç eksik olduğunda, start ve restart eşleşen projesinden ve yığınından gelen bir bildirimi kabul eder. Adlandırılmış bir başlatma işlemi daemon'a ulaşamazsa hata ile çıkar. Daemon'ı `omnitron up` ile başlatmak yapılandırılmış yığınlarını da başlatabilir. Yönetilen her uygulamayı hedeflemek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. Kullanılamayan daemon mesajı veya kesilen bir bağlantı sonrasında körü körüne yeniden denemek yerine gözlemlenen uygulama durumunu her zaman `omnitron list --json` ile doğrulayın. Açık bir daemon kapatma işlemi için `omnitron down` kullanın.

Adlandırılmış bir `stop` mevcut süreç grubunu kontrol eder; etkin bir yığında uygulama dışlamasını kalıcı hale **getirmez**. Sonraki bir yığın başlatması veya önyükleme kurtarması bu uygulamayı yeniden başlatabilir. Başarılı bir durdurma makbuzunu, bir portun veya iş yükü kimliğinin yerine geçecek bir süreç için kullanılabilir kalacağının garantisi olarak kullanmayın. `stack stop`, **tüm yığın** için kalıcı niyeti kaydeder; kardeş uygulamalar etkin kalırken tek bir uygulamayı hariç tutmanın yerine geçmez. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) alt düzey sınırı sağlar, ancak herkese açık uygulama bazlı yaşam döngüsü henüz bu garantiyi dışa açmaz.

## Bilgi {#information}

| Komut | Etki |
| ------- | ------ |
| `omnitron list` (`ls` takma adı) | Uygulama başına bir satır, ardından her topoloji süreci için bir satır |
| `omnitron status` | Daemon genelinde genel bakış (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenen ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç yapılandırması yazar. Mevcut bir yapılandırmanın üzerine yazmak için onay veya açık `--force` gerekir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için çerçeve bildirimlerini ve yapılandırmayı önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` durumuyla çıkar. Etkileşimsiz değiştirme için `--force` gerekir. Omnitron 0.4.15 sürümünden itibaren `--automation`, `--database` ve `--service`, yeni bir [proje başlangıcı](./projects.md#choose-a-project) için bağımsız yetenekler seçer. Mevcut çalışma alanları için [kayıt kılavuzunu](./projects.md#bring-an-existing-project) takip edin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır,
uygulamanın süreç topolojisinin bir girdisidir ve sütunlarından ikisi
tek bir sayının ifade edemeyeceği bir bilgi verir.

Bir havuz girdisi — `instances > 1` bildiren bir girdi — birden fazla
süreç çalıştırır ve satır bunların PID'lerinden birini yazdırır; bu nedenle
canlı çalışan sayısını da yazdırır: `transform (worker) ×2`. Bu sayı
topolojinin bildirdiğinden saptığında sarı renkte `×1/2` olarak
gösterilir; `doctor` aynı sapmayı bir bulgu olarak raporlar.

Bu satırın yeniden başlatmalarını sayan bir mekanizma olmadığında `RST`, `0` değil `-` gösterir.
Denetleyici (supervisor) alt süreç başına bir yeniden başlatma sayısı tutar ve bir havuz
denetleyici alt süreci değildir; bu nedenle bir havuz satırı için doğru yanıt izlenmediğidir.
`0`, "hiç yeniden başlatılmadı" ile "sayılmadı" durumlarının aynı görünmesine yol açardı.

`UPTIME`, satırın PID'sini yazdırdığı sürecin çalışma süresidir —
uygulamanın değil. Bir haftadır açık olan bir uygulamanın altında bir saat önce yeniden başlatılan
bir alt süreç bir saat olarak görünür.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Komut, Console **System** ile aynı sınırlı toplayıcıları kullanır. Adlandırılmış bir düğüm, kimliği doğrulanmış ağ (mesh) üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, eksiksizliği ve tam anlık görüntüyü içerir. Toplayıcı bazlı hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; kullanılamayan, bayat veya kısmi bir okumayı ya da çok ileride olan bir ana bilgisayar saatini gösterir. JSON yine de tüm başarılı ölçümleri içerir.

Bir yığın başlatma işlemi de sonucunu JSON olarak dışa açar. `outcome: "confirmed"` için çalışan bir yığın, bildirilen her uygulamanın çevrimiçi olması ve eksik altyapı veya düğüm bulunmaması gerekir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Yerleşik (resident) mod, bağımsız sahip (owner) ve arka uç koruyucu (guardian) servisleri kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip hatası sınırları için [arka uç değiştirme](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri takip eder. Daemon'ın kendi günlüğünü okumak için `[app]` argümanını atlayın.

| Seçenek | Etki |
| ------ | ------ |
| `-f, --follow` | Yeni girdileri canlı akışla gösterir |
| `-n, --lines <N>` | Son N girdiyi gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için minimum önem düzeyi. Tam eşleşme için `unknown` veya uygulama tanımlı bir düzey kullanın. |
| `-g, --grep <pattern>` | İleti düzenli ifadesine (regex) göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışıyken otomatik yedek) |
| `--status` | Yerel yakalama, kalıcı kuyruk ve veritabanı işleme durumunu gösterir |
| `--node <name-or-id>` | Kayıtlı bir uzak düğümden çoğaltılmış kayıtları okur; asla yerel dosyalara geri dönmez |

Üretim ortamı tanılamaları için tam uygulama tutamacını kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik önekini çözümler ve
Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file`
birbirini dışlar. Yerel makine için `--node` seçeneğini atlayın. JSON çıktısı
kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Süreç bazlı canlı durumu, CPU'yu, RSS belleğini ve yeniden başlatma sayılarını gösteren
etkileşimli terminal panosu. Çıkmak için `q` tuşuna basın; `--json` seçeneğini reddeder.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden alınan bileşik daemon ve uygulama sağlık raporu.
Tam daemon özeti için `[app]` argümanını atlayın; `--json` destekler ve genel durum
bozulmuş veya sağlıksız olduğunda sıfırdan farklı bir kodla çıkar.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Mevcut CPU, bellek, gecikme, RPC sayaçları ve metrik depolama onayının
(`storage.status`) anlık görüntüsü. `--json` destekler.

| Seçenek | Etki |
| --- | --- |
| `--local-postgres-waits` | Yerel kontrol düzlemi PostgreSQL profilini kullanarak toplu beklemeleri, tablo sayaçlarını, tüm veritabanı `databaseBytes` değerini, ilişki boyutlarını (`metrics_samples`, `logs`, `sync_ingested`) ve `metrics_samples` dizin boyutlarını/taramalarını inceler |

### `omnitron telemetry reset` {#telemetry-reset}

Yöneticiler metrikleri ve operasyonel günlükleri CLI veya Console üzerinden ayrı ayrı sıfırlayabilir.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Yöneticiler seçilen geçmişin boyutunu `--dry-run` (varsayılan) ile önizleyebilir. `--scope`, `metrics`, `logs` veya `both` değerlerini kabul eder. `--review` ve `--receipt` küçük harfli bir v4 UUID gerektirir ve birbirleriyle ya da `--dry-run` ile birleştirilemez; yinelenen `--scope`, `--review` veya `--receipt` bayrakları ile fazla konumsal argümanlar reddedilir. Sıfırlama işlemi, denetleyicinin PostgreSQL veritabanındaki (`public.metrics_samples` ve/veya `public.logs`) tüm uygulamalara ait bu geçmişi, senkronize kopyalar dahil olmak üzere kalıcı olarak siler. Denetim kayıtları, senkronizasyon makbuzları, günlük dosyaları, yedeklemeler ve uzak veritabanları bozulmadan kalır. Sıfırlamadan sonra kuyruktaki veya yeni girdiler görünebilir.

İki dakika içinde aynı oturumda ve kapsamda `--review <uuid>` ile bir kez onaylayın. Başlatma öncesi doğrulama hataları `outcome: "not-started"` bildirir. Onay yanıtı kaybolursa CLI `1` durumuyla çıkar ve `{ scope, outcome: "unknown", receiptCommand }` döndürür; sıfırlamayı tekrarlamak yerine aynı kapsamla `--receipt <uuid>` seçeneğini inceleyin.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, beyan edilen hazır olma durumunu ve HTTP/TCP erişilebilirliğini denetler.
Çalışan bir süreç veya HTTP 200 yanıtı, başarısız bir uygulama denetimini geçersiz kılamaz. Uygulama adı
olmadan her yerel uygulamayı ve beyan edilen yığın altyapısını içerir.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` kullanın. Herhangi bir denetim
bozulmuş veya sağlıksız olduğunda hem okunabilir hem de JSON modları 1 durumuyla çıkar;
JSON çıktısı tekil denetimleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Henüz kayıt defterinde izlenmeyen Omnitron yönetimli süreçleri ve kapsayıcıları ortaya çıkarmak için
`OmnitronDiscovery.scanAll` aracılığıyla yerel Docker kapsayıcılarını ve kayıtlı SSH ana bilgisayarlarını
tarar. Mevcut bir filoyu devralırken kullanışlıdır.

## Ölçeklendirme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında beyan edilen bir süreç havuzunu yeniden boyutlandırır. Süreç
adı zorunludur; klasik uygulamalar ve tekil (singleton) süreçler yeniden boyutlandırılamaz.
Sayı, pozitif bir güvenli tamsayı olmalıdır. Sabit bir havuz, 1 ile yapılandırılmış
`maxInstances` değeri (bir üst sınır yapılandırılmamışsa beyan edilen boyut) arasını kabul eder.
Otomatik bir havuz, beyan edilen başlangıç boyutunu alt sınır olarak korur ve yapılandırılmış
üst sınırını ya da belirtilmemişse başlangıç boyutunun dört katını kullanır.

Bu işlem yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını
yeniden yazmaz; yeniden başlatma beyan edilen boyutu geri yükler ve otomatik ölçeklendirme etkin
kalır. Sonuç, seçilen havuzun gözlemlenen sayısını bildirir. Aracılar (agents) için
`omnitron --json scale <app> <count> --process <name>` isteği, gözlemi ve
`lifetime: "until-restart"` alanını döndürür. Gönderilen bir istek zaman aşımına uğrarsa veya
sonucu bilinmiyorsa, yeniden denemeden önce bu havuzu inceleyin.

Sahip (owner), `processPoolResize@1` yeteneğini duyurmalıdır. Daha eski bir sahip, uygulamayı
değiştirmeden isteği reddeder. Yalnızca arka ucu güncellemek bu yeteneği çalışan bir sahibe eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulum üzerinde tek bir tarama yapar; sorunları, onları tanımlayan
kanıtlar ve düzelten komutlarla birlikte raporlar.

Veritabanını daemon üzerinden değil doğrudan okur; çünkü şeması kaybolmuş
bir daemon bile RPC'lere sorunsuz şekilde yanıt vermeye devam eder.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar;
dolayısıyla bu tablo, çıktının kullandığı listeyle birebir aynıdır:

| Alan | Neye bakar |
| ---- | ---------- |
| `daemon` | Yanıt verip vermediği, ne kadar hızlı yanıt verdiği, yakın zamanda yeniden başlatılıp başlatılmadığı ve metrikleri toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ve alt süreçleri ile talep ettikleri portların yanıt verdikleri portlarla tutarlılığı |
| `disk` | Örnek dosya sistemindeki boş alan ve Linux RAID veya NVMe sağlığı. [Bir depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerleri, yerel yoklama güncelliği (`infra.health-probe`), depolama/MinIO kapasite payları ve iş politikası kapsamı (`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), yayımlanan portları ve yığından ayrılmış konteynerler |
| `db` | Erişilebilirlik, daemon'ın ihtiyaç duyduğu tablolar, bekleyen migrasyonlar ve `public.logs` ile `public.metrics_samples` tablolarındaki boyut/şişme durumu (en eski satırın yaşı ve `omnitron telemetry reset --scope <metrics\|logs> --dry-run` önizlemesi için yönlendirme dahil) |
| `build` | Derleme çıktısından daha yeni olan kaynaklar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski olan bir daemon |
| `webapp` | Konsolun sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşmadığı |
| `logs` | Günün hatalarına tek bir mesajın baskın çıkması; tek bir mesaj baskın değilken tekrarlamanın baskın olması; satırların iki kez kaydedilmesi; bir işlemin sınırsızca yeniden denenmesi |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek olan etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek ölçümünün gelip gelmediği |
| `project` | Kayıtlı her projenin daemon'dan değil doğrudan dosyadan okunan yapılandırması |
| `auth` | Hangi RPC yöntemlerinin kimlik bilgisi olmadan yanıt verdiği ve daemon'a bu ana makine dışından erişilip erişilemediği |
| `doctor` | Kendi başına başarısız olan bir denetim; böylece hiçbir boşluk sessiz kalmaz |

| Seçenek | Etki |
| ------- | ---- |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |
| `--volumes-only` | Bağlı birimleri isteğe bağlı olarak inceler (soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplanır; `capacityVaries` durumunu algılar) |
| `--compare-volumes <file>` | Güncel bağlı birim gözlemlerini kaydedilmiş bir `--volumes-only` JSON anlık görüntüsüyle karşılaştırır |
| `--storage-job <file>` | Yerel bir `StorageJobPolicy` JSON dosyasını (`<= 128 KiB`, çağıran kullanıcıya ait, bağlantı/grup/genel yazma izni olmayan; `--compare-volumes` ile birlikte kullanılamaz) alan ayırmadan veya yazmayı doğrulamadan `OmnitronInfra.observeStorage()` çıktısına karşı denetler (`data.jobCoverage`, `writeVerified: false`, eksik kapsamda `infra.storage-job` bulgusu) |

Herhangi bir bulgunun önem derecesi `error` olduğunda çıkış kodu `1` olur;
bu nedenle CI kapısı olarak kullanılabilir.

**"Sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir denetim,
çalıştırılıp hiçbir şey bulamayan bir denetimden ayrı olarak raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı beş denetimi, yanıt vermeyen bir daemon ise
yedi denetimi beraberinde devre dışı bırakır. Bu bölüm olmasaydı, sessiz
bir boşluk ile temiz bir sonuç aynı şekilde yazdırılır ve operatörü zıt
yönlere yönlendirirdi.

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

`ok` "hiçbir şey bulunmadı" anlamına gelir; `complete` ise "her şeye
bakıldı" demektir. Yalnızca `ok` değerini okuyan bir kapı, sağlıklı bir
kurulumu incelenmemiş bir kurulumdan ayırt edemez.

Bulgular kararlı bir `id` taşır — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` vb. Bir `skipped` girdisi, denetimin
raporlayacağı kimliği veya birden fazla bulgu bildiren bir denetimde
`prefix.*` biçimini adlandırır.

`project.config-unloadable` bulgusunu ihtiyaç duymadan önce bilmek
faydalıdır: daemon, yükleyemediği bir yapılandırma karşısında uygulama
olmadan başlamak yerine hiç başlamaz; dolayısıyla bu bulgu, o projenin
dizininde başarısız olan bir `omnitron up` komutunun size söyleyeceği
şeyin aynısıdır. Denetim, daemon'a sormak yerine dosyaları doğrudan okur;
çünkü saatler önce yüklediği yapılandırmayı tutan bir daemon, dosyanın o
zamandan beri düzenlenip düzenlenmediğini bilemez.

### `omnitron storage roots` {#omnitron-storage-roots}

İsteğe bağlı denetleyici depolama toplu ayırmaları için örneğe yerel
dosya sistemi kimliklerini (`device` + `inode`) önizler veya kaydeder
(`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve
`OMNITRON_STORAGE_SCRATCH_ROOT` ile başlangıç değeri verilebilir):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Doğrudan yerel ana makineyi hedeflemek için `--native` ekleyin. Sanal
köklerin yapılandırıldığı yönetilen bir ana daemon üzerinde bu kökler
ayrıca [denetleyici metrikleri ayırma korumasını](./observability.md#virtual-host-reserve-protection)
etkinleştirir. Bkz. [Depolama kökleri ve toplu ayırmalar](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derinlemesine tanılama — dışa sunulan servisler,
bellek dağılımı, bekleyen istekler.

| Seçenek | Etki |
| ------- | ---- |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafiğini çizer |
| `--format <mermaid|dot|json>` | Grafik biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafiği tek bir belirteç ve onun kapanışıyla sınırlar |
| `--direction <ancestors|descendants|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulama üzerinde bir RPC yöntemi çağırır:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON gibi göründüklerinde JSON olarak, aksi halde dize
olarak ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulama için çözümlenmiş ortam değişkenlerini (proje, yığın ve
uygulama bazlı geçersiz kılmalar birleştirildikten sonra) gizli değerler
varsayılan olarak sansürlenmiş biçimde gösterir. `--json` seçeneğini
destekler.

| Seçenek | Etki |
| ------- | ---- |
| `--reveal` | Gizli değerleri açık metin olarak gösterir (yalnızca `admin`; `OmnitronDaemon.revealEnv` çağrısı yapar ve denetim izine bir kayıt düşer) |

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç denetimlerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ----- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Bir uzak düğüm kaydeder (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı kaldırır |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias\|uuid> [--health]` | Takma ad veya tam kayıtlı düğüm UUID'sine göre çalışan rolleri, sahip gözlemlerini ve uygulama süreçlerini inceler (sınırlı hata kodlarıyla güncel daemon/uygulama sağlığını dahil etmek için `--health` geçirin) |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde toplu işlem yapar.

| Komut | Etki |
| ----- | ---- |
| `omnitron fleet status` | Filo genelindeki durum |
| `omnitron fleet health` | Filo genelindeki sağlık |
| `omnitron fleet metrics` | Filo genelindeki toplanmış metrikler |
| `omnitron fleet list` | Filo üyelerini nabız güncelliği ve etkin yerleştirme kilidi revizyonlarıyla listeler |
| `omnitron fleet drain <member-id> [--apply]` | Tam uç nokta yerleştirme kilidini önizler (varsayılan) veya uygular; çalışan süreçler açık kalır |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Üye taze bir nabza (`<= 30s`) ve eşleşen revizyona sahip olduğunda yerleştirme kilidini önizler veya temizler |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Çevrimdışı bir üye üzerindeki yerleştirme kilidini önizler veya temizler ve üyeyi çevrimdışı olarak işaretler (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Önceden yayımlanmış yerel bir statik varlık havuzunu sabitlenmiş istek ve alındı baytlarına karşı doğrular |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | İş yüklerini durdurmadan doğrudan bir Linux sistem geçişini ve kaydedilmiş geri alma önyükleme önizlemesini gözlemler |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Bir Linux sistem geçişini yürütür veya inceler (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external`, denenmemiş bir schema-5 planında bağımsız olarak tamamlanmış doğrudan kurulumu uzlaştırmak için ana makinenin kabul edilen `runtime update status --journal` alındı özetinden `--review <sha256>` gerektirir |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | Onaylanmamış bir doğrudan Linux hazırlığını, yeni bir başlatma gerçekleştirmeden bağımsız ve doğrulanmış bir operatör aracılığıyla mühürler |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | Mühürlenmiş, korunmuş yığın başlatma seçiminin tek kullanımlık yenilenmesini bağımsız bir yenileme operatörü aracılığıyla inceler, bir kez uygular veya gözlemler |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | Çözümlenmemiş bir pasif alıcı kurulumunu bağımsız bir kurulu denetçi kullanarak tamamlar veya inceler |
| `omnitron fleet rollout user-enrollment <file>` | Bir `userDeploymentPolicy` oluşturmadan önce kayıtlı bir Linux kullanıcı yöneticisini salt okunur olarak inceler |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | İncelenmiş bir Linux kullanıcı yöneticisi operatör arşivini etkinleştirmeden yerleştirir veya inceler |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | Kayıtlı bir Linux kullanıcı yöneticisini gözlemler ve ayrı onay için bir plan döndürür |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | İncelenmiş bir kullanıcı yöneticisi planını uygulamadan kayıtlı alıcısına teslim eder |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | Tam olarak onaylanmış kullanıcı yöneticisi komutunu bir kez çalıştırır (`execute`) veya gözlemler (`observe`) |

Kayıtlı bir Linux sistemi için [teslimat ve geçiş](./cluster.md#linux-system-delivery)
adımlarını izleyin. Uygulama varlıkları için [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway)
bölümüne bakın.

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ----- | ---- |
| `omnitron cluster status` | Onaylanan yetki, neden, kiralama güncelliği, dönem ve alıcı-çitli işlemler. `--json` destekler |
| `omnitron cluster step-down` | Yönetici olarak mevcut kiralamayı serbest bırakır |

Küme işlemleri, daemon yapılandırmasında `cluster.enabled: true` ayarını
gerektirir.

## Gizli Veriler (bekleme halinde şifreli) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ------- | ------ |
| `omnitron secret set <key>` | Gizli terminal girdisi veya stdin kullanarak bir gizli veri depolar |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girdisi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli veriyi okur |
| `omnitron secret list` | Tüm anahtarları listeler (değerler gizlidir) |
| `omnitron secret delete <key>` | Bir gizli veriyi siler |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [Sınırlı JSON-RPC sağlık kontrolleri](./infrastructure.md#bounded-jsonrpc-probes) için tek bir kasa JSON gizli verisinden (`{ "user", "password" }`) `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` dosyasını (`0700` içinde `0600`) atomik olarak oluşturur veya döndürür |

`secret sync-probe-netrc` seçili etkin yerel denetleyiciye bağlanır,
tek bir kasa okuması gerçekleştirir, `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) değerini ve
yazdırılabilir ASCII kimlik bilgisi belirteçlerini doğrular (`user` içinde `"`, `#`, `\` ve `:` karakterlerini reddeder),
eşzamanlı yazıcıları `0700` izinli bir `.{name}.pending` hazırlama dizini üzerinden sıralar,
dosyaya ve üst dizine `fsync` uygular ve `health.netrc` dosyasını atomik olarak yeniden adlandırarak
yerine koyar. Sembolik bağlantıları, sabit bağlantıları, yönetilmeyen dosyaları, hatalı kipleri/UID'leri veya
4096 bayttan büyük boyutları reddeder; yarıda kesilen bir yazıcı, operatör çıkışı doğrulayıp hazırlama dizinini temizleyene kadar
yeni eşitlemeleri engelleyen bir `.{name}.pending` bırakır. Dosyayı doğrudan bağlamak yerine
üst dizini konteynere salt okunur olarak bağlayın.

Arka plan programı SQLite durum deposunda şifreli bir zarf saklar; eski
`~/.omnitron/secrets.enc` dosyası geçmiş bir geçiş kaynağıdır. Kasaya yapılan yazma işlemlerinin sahibi
çalışan arka plan programıdır. Reddedilen bir RPC yazma işlemi hiçbir zaman dosyalarını değiştirmeye geri dönmez.

Değeri terminalde yankısız girmek için boş bırakın veya stdin üzerinden güvenli bir kaynaktan
besleyin. Girdi 64 KiB ile sınırlıdır; sondaki tek bir LF veya CRLF kaldırılır.
Boş girdi ve çakışan konumsal/`--stdin` kaynakları reddedilir. Konumsal
değerler uyumluluğunu korur, ancak kabuk geçmişi ve süreç argümanları bunları açığa çıkarabileceği için
uyarı üretir. `secret get` kasıtlı olarak değeri yazdırır; yalnızca bu çıktı amaçlandığında kullanın.

Başvuruları proje yapılandırmasında tutun; örneğin
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Başvurular, değeri hangi
uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak dosyalara,
ön yüz paketlerine veya komut argümanlarına koymayın. Bekleme halinde şifreleme,
kasa parolasını, durum yedeklerini ve ana bilgisayar hesabını koruma ihtiyacını ortadan kaldırmaz.

Uzak dağıtım, çözümlenmiş yapılandırmayı ve geçiş ortamını kimlik bilgilerini komut argümanlarına gömmek yerine
Xec'in SSH stdin kanalı üzerinden gönderir.
Mevcut dağıtım kiralaması bu işlemleri hâlâ sınırlar. Düğüm yapılandırması
özel dosyalarda (0600) somutlaştırılır; böylece uygulamalar denetleyiciden bağımsız olarak
yeniden başlatılabilir; o ana bilgisayarın yöneticisi bunu okuyabilir. Geçiş çıktısı
ortak tanılama sansürleyicisini kullanır, ancak uygulamaların yine de gizli değerlerin kendilerini yazdırmaktan kaçınması gerekir.
Başarısız veya yarıda kesilen geçişler otomatik olarak yeniden denenmez:
tekrar çalıştırmaya karar vermeden önce kayıt defterini inceleyin.

## Dağıtım {#deployment}

### Proje dağıtımı — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]`, kayıtlı bir tek adımlı dağıtım iş hattını
(`OMNITRON_DEPLOYMENT_TARGET` değişkenine göre denetlenir — bkz.
[Dağıtım makbuzunu doğrulama](./releases.md#deployment-target)) veya yerel olarak
gözden geçirilmiş değişmez bir sürüm değiştirmesini yürütür:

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

Ayrıca derlenmiş bir sürümü doğrudan
`omnitron stack start <project> <stack> --release <id>` ile dağıtabilir veya geri alabilirsiniz. Önceki bir
sürüme dönmek, önceki kimlikle aynı gözden geçirilmiş iş akışını kullanır. Yerel bir yığın için
bkz. [Yerel yığını sabitleme](./releases.md#pin-a-local-stack).

`omnitron deploy app` ve `omnitron rollback` korunan ret komutlarıdır: önceki uygulama başına yolları
ne istenen bir sürümü yükleyebildiği ne de daha önceki bir yapıyı geri yükleyebildiği için
uygulamaları değiştirmeden sıfırdan farklı bir çıkış koduyla sonlanırlar.
Karşılık gelen RPC mutasyonları da veritabanı veya süreç değişikliklerinden önce reddeder.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapısını göndermeden veya başlatmadan derleyin. Kaynak işleme kimlikleri,
bildirimler ve kapılarla bir sürüm derlemek için `omnitron release build` kullanın.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

Bu makinedeki her Tor konteyneri için Tor gizli servis onion adreslerini gösterir
veya tek bir `[project]` ve `[stack]` ile daraltır. Genel `--json` seçeneğini destekler.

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
| `omnitron infra down` | Geçerli tek başına yapılandırmaya ait konteynerleri kaldırır ve birimlerini korur. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana bilgisayarı inceler veya kayıtlı bir yığını çözümleyerek yerel konteynerlerini ya da düğüm başına uzak gözlemlerini gösterir. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya SQL'i tek seferlik çalıştırır. Komut istemcinin çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçili veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` ile kayıtlı yığın sahibi (`OmnitronProject`) üzerinden geçişleri gözden geçirir (`--dry-run`), uygulamaları `--keep-infrastructure` ile durdurduktan sonra yürütür (`--review` + `--request-id`) veya inceler (`--status`); program başına kayıt defterleriyle hazırlanmış yerel sürüm geçişleri için `--release <id> --ledger <file>` ekleyin. Tek başına bir ekosistemde `--stack` olmadan, çalışma alanı `pnpm run migrate` betiklerini bağımlılık sırasıyla çalıştırır. Bkz. [Veritabanı geçişleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahip olunan konteynerleri mevcut birimlerini kullanarak yeniden oluşturur. |

Doğrudan altyapı mutasyonları tek başına bir kurulum gerektirir. Adlandırılmış yığınlar bildiren projeler için konteynerleri sağlamak veya kaldırmak amacıyla proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü üzerinden kabul gerektirir. Doğrudan konteyner işlemleri sahipliği doğrular ve kaldırmadan önce gözlemlenen Docker kimliğini kullanır.

## İş Hatları (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafiğini çevrimdışı doğrular |
| `omnitron pipeline list` | Tüm iş hatlarını listeler |
| `omnitron pipeline show <id>` | Bir tanımı ve geçerli revizyonunu inceler |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturur veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştirir |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Kararlı, gözden geçirilmiş bir isteği yürütmeden kalıcı olarak kaydeder |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Hazırlanmış bir isteği bir kez sahiplenir ve başlatır |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tamamlanan işi yeniden oynatmadan gözden geçirilmiş bir kontrol noktasını sürdürür |
| `omnitron pipeline reconcile <runId>` | Yeni iş göndermeden uzak başlatma makbuzlarını inceler |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | Geçerli revizyonu okur ve yürütme için gönderir |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Adımları, denemeleri, durumu, adım başına `· remote command <unconfirmed\|completed>` sonucunu, `cancelling`/`cancelled`/`interrupted` çalıştırmalarındaki uzak iş uyarılarını, saklanan çıktıyı ve isteğe bağlı kabuk makbuzu doğrulamasını inceler |
| `omnitron pipeline cancel <runId>` | İptal ister ve sahip olunan yürütmeyi bekler (yeniden denemeden önce uzak işi doğrulama uyarısı verir; `status` yazdırır ve `unconfirmed` adımlar hakkında uyarır; kaybolan veya başarısız olan bir RPC yanıtında `getRunStatus` okur ve `1` çıkış koduyla `{ runId, outcome: 'unconfirmed', observedStatus }` yayar) |

Tüm iş hattı RPC yöntemleri `admin` gerektirir. Parametreler kaynak ikameleri değil, veridir. Başarısız, iptal edilen ve yarıda kesilen çalıştırmalar sıfırdan farklı bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışı için bkz. [Xec otomasyonu](./automation.md).

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Tek bir veritabanını veya argüman verilmezse yerel olarak sağlanmış her yığın veritabanını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Bir bucket'ın güncel nesne içeriğini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Bir yığının onion kimliğini yakalar |
| `omnitron backup full` | Bu ana makinedeki yığın veritabanlarını, bildirilen MinIO bucket'larını, Tor anahtarlarını ve daemon durumunu dolaşır |
| `omnitron backup list` | Yedeklemeleri kimlik, yığın, hedef ve bucket bilgileriyle listeler |
| `omnitron backup restore <id>` | Kayıtlı kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Tek bir veritabanını, `all` (tüm) veritabanlarını veya `full` (tam) bir geçişi zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, en son sonuçlarını ve sonraki çalıştırmayı gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Bir yerel veritabanını yinelenen `all` veya `full` geçişinden hariç tutmak için, zamanlamasının sahibi olan daemon üzerinde bir [zamanlanmış veritabanı hariç tutma](./configuration.md#scheduled-database-exclusions) yapılandırın. `omnitron backup schedules`, yalnızca manuel yedekleme için kullanılabilir olan veritabanlarını tanımlar. JSON çıktısı, yüklenen `scheduledDatabaseExclusions` değerini ve her geçişin `excludedDatabases` listesini içerir. Manuel olarak çalıştırılan `omnitron backup create catalog/dev/cache` komutu seçilen veritabanını yine de yakalar.

Kaynak yedeklemeleri için açık proje ve yığın adını kullanın. Uygulama yazıcıları durdurulmuşken korunan altyapı adreslenebilir kalır. Daemon kapsayıcı sahipliğini doğrular ve değişmez kimliğini kullanır. Arşiv dizini proje, yığın ve bucket bilgisini kaydeder; geri yükleme işlemi başka bir yığını seçmek yerine kullanılamayan bir kaynağı reddeder. Kaynak meta verisi olmayan eski arşivler tam olarak bir uygun yerel hedef gerektirir. Eski nesne arşivleri `storage` bucket'ına işaret eder.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme işlemleri yönetici yetkisi gerektirir. CLI ve Console istemcileri `OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`, `{ project, stack, kind: 'storage-objects', bucket }` veya `{ project, stack, kind: 'tor-keys' }` kabul eder.

Bir `full` geçişi, bildirilmemiş bucket envanterleri ve hatalar dahil olmak üzere her hedefi bağımsız olarak raporlar. İsteği alan daemon üzerinde sağlanmış kaynakları kapsar; uzak daemon'larla otomatik olarak iletişime geçmez. MinIO bucket envanteri, yığının bildirilen `buckets` tanımından gelir. Açık yapıt yakalama işlemi, aynı sağlanmış servis üzerindeki başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme ardışık düzeni üzerinden aktarılır. Her işlem özel bir kimlik bilgisi dizinine sahiptir; kimlik bilgileri ana makine komut argümanlarında yer almaz. Anlık görüntü yalnızca aktarım ve arşiv doğrulamasından sonra yayımlanır. Kopyalama sırasındaki envanter değişiklikleri, desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde çakışan adlar açık bir hataya yol açar.

Bu nesne arşivleri S3 sürüm geçmişini, politikaları, nesne meta verilerini veya etiketleri değil, yalnızca güncel baytları korur. Tam geçiş, servisler genelinde atomik bir anlık görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları duraklatın. Geri yükleme işlemi arşivlenmiş anahtarların üzerine yazar, diğer anahtarlara dokunmaz ve mevcut bir bucket gerektirir. Geri yükleme kesintiye uğrarsa, yazıcıları yeniden başlatmadan önce hedefi uzlaştırın.

Veritabanı dökümleri yerel işlem, sıkıştırma, dosya yazma ve yayımlama için özel bir hazırlık dosyası ve tek bir son tarih kullanır. Varsayılan veritabanı aktarım bütçesi, döküm veya geri yükleme başına 30 dakikadır. Bunu [veritabanı yedekleme politikası](./configuration.md#database-backup-policy) bölümünde açıklandığı şekilde her daemon üzerinde yapılandırın. Hedef münhasıran oluşturulur; mevcut bir dosyanın üzerine asla yazılmaz. Başarılı bir yayımlama onaylanmadan önce dosya içerikleri ve kapsayan dizin senkronize edilir. Yayımlama veya dizinleme doğrulanamazsa, tamamlanmış bir hedef korunur ve hata mesajı dosyayı ve belirsizliği belirtir. İşlemi tekrarlamadan önce bu yolu ve yedekleme dizinini inceleyin.

Geçmiş `.meta.json` kayıtları, yalnızca SQLite dizini aynı kimliği ve meta verileri kalıcı olarak doğruladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt veya başarısız dosya kaldırma işlemi, daha sonra yeniden denemek üzere kaynağı korur. Bu, dizini korur; bir arşivin uygulamasının verilerini geri yükleyebileceğini doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfır olmayan bir CLI çıkış durumu döndürür. Geri yükleme ve zamanlama değişiklikleri pozitif onay gerektirir. Okuma komutları, eksik tanılama verilerini boş bir dizinden ayırt eder ve hiçbir yedekleme veya zamanlama olmadığında bile kapsanmayan yığınları göstermeye devam eder. Önceden başarısız olmuş zamanlanmış bir geçiş, diğer açılardan başarılı bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında etkin veritabanı aktarım bütçesini ve `databaseFreshness` bilgisini (`source: 'postgres-index'`, envanteri çıkarılmış yerel PostgreSQL veritabanlarını `withinSchedule`, `overdue`, `missing`, `unscheduled`, `excluded`, `unconfirmed` olarak bölümler; ayrıca `omnitron backup list` içinde de yer alan `unreachableStacks` ve `inventoryIncomplete` alanlarını içerir) raporlar; `--json` aynı tanılama verilerini döndürür. Süresi dolmuş bir bütçe başarısız bir işlemdir, hiçbir zaman başarılı bir kısmi yedekleme değildir. PostgreSQL geri yüklemeleri kişisel `psql` başlangıç dosyalarını yoksayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de bir zaman aşımı hedefe zaten uygulanmış deyimleri geri almaz: geri yükleme tek bir işlem (transaction) değildir. Tekrar geri yükleme yapmaya veya başka bir yolla kurtarmaya karar vermeden önce yazıcıları durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin çıkış yapması, kapsayıcı içi komutunun durduğunu kanıtlamaz. Ardışık düzen, sonlandırma iddiasında bulunmak yerine çözümlenmemiş temizliği raporlar. Veritabanı bütçesi, bu daemon üzerindeki her PostgreSQL dökümü veya geri yüklemesi için geçerlidir; S3 aktarımları ve Tor arşivlerinin ayrı sınırları vardır. Veritabanı bazında geçersiz kılmalar ve doğrulanmış kapsayıcı içi exec sonlandırması uygulanmamıştır.

### Tek bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13'ten itibaren kullanılabilir.** Bu komutlar mevcut `OmnitronBackups` işlem sözleşmesini dışa açar. Denetleyiciyle aynı makbuzları kullanırlar; ayrı bir CLI iş kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` tamamlanmamış yedekleme ve geri yükleme denemelerini listeler. Tam bir UUID verildiğinde, terminal geçmişi dahil olmak üzere o denemeyi okur. İnceleme salt okunurdur. İptal ve uzlaştırma işlemleri bir yönetici ve incelenen tam revizyonu gerektirir. Eski bir revizyon, daha yenisini alıp eylemi tekrarlamadan başarısız olur.

`reconcile` aynı yürütmeyi gözlemler; asla bir döküm veya geri yüklemeyi tekrarlamaz. `cancel` sahibinden bu denemeyi durdurmasını ister ve sınırlı onayını bekler. Başarılı bir uzlaştırma **başarısız** bir yedekleme döndürebilir: bu, bir arşiv oluşturulduğu anlamına değil, durdurulmuş yürütmenin doğrulandığı anlamına gelir. Tamamlanmamış veya bilinmeyen bir sonuç, sıfır olmayan bir çıkış kodu ve JSON hatasında tam makbuz ile birlikte `BACKUP_OUTCOME_UNCONFIRMED` döndürür. İncelenmemiş bir deneme kaynak talebini korur. Her iki komut da tamamlanmamış bir arşivi yükseltmez veya oluşturulması onaylanmamış bir kapsayıcı kimliği uydurmaz.

`982499fb` ile derlenmiş bir arka uçta, süresi dolmuş bir veritabanı aktarımı `BACKUP_DEADLINE_EXCEEDED` kodunu taşır. Harekete geçmeden önce `state` alanını okuyun. `failed` makbuzu yürütmenin sona erdiğini doğrular. `unknown` makbuzu son tarihin geçtiğini ve yürütmenin hâlâ uzlaştırmaya ihtiyaç duyduğunu ifade eder. İşlem UUID'si, makbuzu aktarım aşaması ve arşiv bayt sayısıyla birlikte daemon tanılamasına bağlar. Daha önceki derlemelerde, bir makbuz yalnızca `BACKUP_FAILED` bildirdiğinde eşleşen zamanlanmış geçişe veya daemon hatasına bakın.

### Bilinmeyen bir yedeklemeyi inceleme {#backup-unknown-review}

**Omnitron 0.4.13'ten itibaren kullanılabilir.** Yürütücü uzlaştırması bir veritabanı yedeklemesinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı olduğunu, başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeklemeye izin vermek için `omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve incelenen revizyonu orijinal makbuza kaydeder. Durumu `unknown` olarak kalır; tamamlanma kanıtı veya onaylı arşiv yoktur. Mevcut arşivler ve çözümlenmemiş hazırlık dosyaları olduğu gibi kalır. Eski işlem kimliği yeniden çalıştırılamaz. Yerel uzlaştırma eski yürütmenin durduğunu veya mevcut olmadığını doğrulayana kadar o kaynak üzerindeki geri yükleme ve diğer etkiler engellenmiş olarak kalırken, **yeni** bir yedekleme kimliği veritabanını talep edebilir. Denetleyici, denemeye hâlâ sahip olduğu veya bir çalışma zamanı devri hazırladığı sırada incelemeyi reddeder. `backup operations` incelenmiş bilinmeyen denemeleri göstermeye devam eder.

Sıfır çıkış durumu yalnızca incelemenin işlendiğini doğrular. Kesintiye uğramış bir yanıttan sonra, kararı daha yeni bir revizyonla tekrarlamak yerine orijinal makbuzu inceleyin. İptal ve uzlaştırma kendi sonuç kontrollerini korur.

Bu RPC'den önceki bir denetleyici için `--offline` aynı işlem günlüğünü kullanır. Tüm yönetilen servislerin normal yaşam döngüsü üzerinden durdurulmasını, kayıtlı sahibinin temiz kapanışını ve yerel süreç kanıtını ve yedekleme incelemesini destekleyen seçilmiş bir çalışma zamanı gerektirir. Komut servisleri kendisi **durdurmaz**. Bu yoldan önce bakım penceresini ve geri almayı hazırlayın; normal çevrimiçi komut, yetenekli bir denetleyicide kapanış gerektirmez.

Bir inceleme kaydedildikten sonra çalışma zamanı seçimi, arka uç değiştirme ve kurtarma işlemleri, bunun geçmişini ve geri yükleme kısıtlamasını koruyamayan bir denetleyiciyi reddeder. Uygulama sürümleri veya yürütme sahibi önceki sürümlerine dönse bile geri alma uyumlu bir arka ucu korumalıdır. Bu, eksik yürütme makbuzunun bir onarımı değil, bir kabul kararıdır.

Zamanlamalar daemon yeniden başlatmaları boyunca kalıcıdır; daemon kapalıyken çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama arka uç devrini engeller. Hazırlık zamanlama kabulünü duraklatır ve iptal edilen bir devir kalıcı zamanlamaları yeniden etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de sınırlandırır (fence). Arşiv kaldırma eşzamansızdır, bu nedenle büyük dosya silme işlemi RPC'yi veya kalp atışlarını durdurmaz. Tek bir arşivin geri yüklenmesi ve silinmesi sıralı olarak yürütülür; bağımsız arşivler bağımsız kalır. Bir silme işlemi yalnızca dosyaları ve dizin girişi kaldırıldıktan sonra onaylanır. Başarısızlık durumunda, yeniden denemeden önce bildirilen kimliği inceleyin: dizin tamamlanmamış temizliği korurken dosyalar zaten silinmiş olabilir. Listeleme bu silme işlemini örtülü olarak hiçbir zaman tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir dağıtımı (deployment) ölçeklendirir |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel / sanal makineleri
kaydedin. `remote daemons` kavramından farklıdır — düğümler bir daemon
çalıştırabilen veya çalıştırmayan SSH hedefleridir.

| Komut | Etki |
| ------- | ------ |
| `omnitron node list` (takma ad `ls`) | Kayıtlı düğümler ve son gözlemlenen bağlantı durumu. `--json`, `data.nodes` içinde tam kimlikleri döndürür. |
| `omnitron node add ...` | Bir düğüm kaydeder (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü günceller |
| `omnitron node remove <id>` (takma ad `rm`) | Bir düğümü kaldırır |
| `omnitron node check [id]` | Bağlantı denetimi (belirtilmezse tüm düğümler) |
| `omnitron node ssh-keys` | `~/.ssh/` içindeki kullanılabilir SSH anahtarlarını listeler |
| `omnitron node reconcile <node>` | Doğrulanmamış geçmiş metrikleri inceler; yalnızca yönetici içindir |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir worker'dan bir [işaretli test olayı](./observability.md#alert-drill) kuyruğa alır ve doğrular. Yönetici yetkisi gerektirir. |

Filo otomasyonu için `omnitron --json node list` komutunu kullanın. Her düğüm tam kimliğini, uç noktalarını, çalışma zamanını, etiketlerini ve en son durumunu içerir. Null bir durum, denetleyicinin henüz bir gözlemi olmadığı anlamına gelir. Aynı komut eski denetleyicilere karşı da çalışır.

Ham node-check sonuçlarını yorumlayan tarayıcı ve CLI araçları,
`@omnitron-dev/omnitron/node-check` modülünden `omnitronFinding`, `NOT_RUNNING`,
`NOT_INSTALLED` ile `OmnitronCheck` / `OmnitronFinding` türlerini içe
aktarabilir. Her gözlemi `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
olarak sınıflandırır; böylece SSH zaman aşımları veya hatalı biçimlendirilmiş
çıktılar asla `not-installed` veya `not-running` olarak yanlış yorumlanmaz.

SSH anahtar kimlik doğrulaması için düğüm kayıt defteri bir dosya referansı veya şifrelenmiş bir özel anahtar saklar. Bir düğümü okumak veya düzenlemek, satır içi bir anahtar için **Keep stored key** (Kayıtlı anahtarı koru) seçeneğini gösterir. Bir düğümün ana bilgisayarını, portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlangıç sırasında kasaya (vault) taşınır. Kasa kullanılamıyorsa orijinal kimlik bilgisi kurtarma için korunur ve denetleyici bekleyen geçişi bildirir.

`node reconcile`, `--restore` verilmediği sürece salt okunurdur. Tutulan kaynak
örneklerini orijinal zaman damgası, değer ve normalleştirilmiş etiketleri
kullanarak PostgreSQL ile karşılaştırır. Eşleşen örnekler yeniden kullanılır;
eksik örnekler Titan'ın dayanıklı depolama işlemi üzerinden geri yüklenir.
Kaynak, kanıtı yalnızca bu işlemin (commit) ardından kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder; bir sayfa en fazla 256 girdi
ve 2 MiB içerir. JSON çıktısı sayıları, çözülmemiş kaynak satırlarını ve bir `continuation`
nesnesini içerir. `after`, `through` ve `epoch` değerlerini `--after`, `--through` ve
`--epoch` kullanarak sürdürün. Başarısız bir onaydan sonra aynı imleci yeniden deneyin. Tamamlanmış bir
onarımı tekrarlamak yeni örnek oluşturmaz.

Kaynak, mutabakat protokolünü desteklemelidir. Doğrulanmamış girdisi olmayan
eski bir düğüm işlem yapılmadı (no-op) olarak yanıt verir. Boşlukları olan eski
bir düğüm için uyumlu bir güncelleme veya incelenmiş bir bakım worker'ı hazırlayın;
komut sessizce SSH kodu çalıştırmaz. Bkz. [tarihsel mutabakat](./cluster.md#reconcile-historical-metric-receipts).

### `omnitron node add` bayrakları {#omnitron-node-add-flags}

| Bayrak | Zorunlu | Varsayılan |
| ---- | -------- | ------- |
| `--name <name>` | evet | — |
| `--host <host>` | evet | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (veya `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | Gizli terminal istemi veya pipe'dan okuma |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

`--ssh-secret-stdin` ile etkileşimli bir terminal maskelenmiş bir istem görüntüler: **Enter**
parolayı veya anahtar parolasını gönderir ve **Ctrl+C** düğümü değiştirmeden iptal eder.
Bir pipe EOF'a kadar okunur; sondaki bir LF/CRLF kaldırılırken boşluklar korunur.
Girdi 64 KiB ile sınırlıdır. Gizli bilgiler hiçbir zaman komut satırı argümanı olarak geçilmez.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` işleminde, `--ssh-auth` bunu açıkça değiştirmediği sürece gizli bilgi
düğümün kayıtlı kimlik doğrulama yöntemine aittir. Böylece anahtar kimlik doğrulamalı
mevcut bir düğüm, `--ssh-auth key` bayrağını tekrarlamaya gerek kalmadan bir anahtar parolası alır.

## Webapp (konsol arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | React + Vite paketini derler |
| `omnitron webapp start [-f]` | Konsolu başlatır ve otomatik başlatmayı etkinleştirir; `-f, --force` bu örneğe ait kapsayıcıyı açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Konsolunu durdurur ve otomatik başlatmayı devre dışı bırakır |
| `omnitron webapp status` | Kapsayıcının durumunu ve yayınlanan adresini okur |
| `omnitron webapp open` | Otomatik başlatmayı değiştirmeden gerekirse geçici olarak başlatarak Konsolu açar |

Omnitron 0.4.13, CLI ve daemon için tek bir Konsol yaşam döngüsü sağlar. Başlatma,
hizmet veren daemon'ın yerel yönetici soketini ve yapılandırılmış portları ile
yayınlama ilkesini kullanır. Durum ve durdurma Docker'ı bağımsız olarak denetler;
bu nedenle başarısız bir arka uç, Konsolunun durdurulmasını engellemez. İncelenmiş
etkin bir çalışma zamanı güncellemesi, makbuzu son duruma ulaşana kadar Konsol
değişikliklerini rezerve eder. Bu yerel yaşam döngüsü işlemleri yerel macOS/Linux kilitlemesi kullanır.

Beş komutun tümü genel `--json` bayrağını destekler. Derleme çıktısı `distPath` ve
`durationMs` içerir; derleyicinin alt süreç çıktısı yakalanır. Başlatma gözlemlenen
`running`, `healthy`, `port`, `url` ve `autoStart` alanlarını raporlar; durdurma
`stopped` ve `autoStart` alanlarını raporlar. Null `autoStart`, güncellenecek
kayıtlı bir daemon yapılandırması olmadığı anlamına gelir. Açma işlemi sistem
tarayıcı başlatıcısını bekler ve `browserOpened` ile önce Konsolu başlatıp
başlatmadığını raporlar.

Yaşam döngüsü hataları `outcome: "not-started"` (örneğin daemon mevcut değilse),
`"unknown"` (kapsayıcı işlemi başarısız olmuş ve kısmi değişiklikler yapmış olabilir)
ve `"applied"` (Konsol eylemi tamamlanmış ancak sistem tarayıcısını açmak gibi
sonraki bir adım başarısız olmuştur) durumlarını ayırt eder. Bir applied
sonucu bir geri alma (rollback) değildir. Yeniden denemeden önce `omnitron --json webapp status` çıktısını inceleyin.


## Bilgi tabanı (MCP) {#knowledge-base-mcp}

| Komut | Etki |
| ------- | ------ |
| `omnitron kb mcp` | Yapay zeka asistanları için MCP stdio sunucusunu başlatır |
| `omnitron kb index [--full]` | Bilgi tabanını yeniden indeksler (`--watch` `v0.4.49` sürümünde ayrıştırıcı tarafından kabul edilir ancak tek seferlik yeniden indeksleme yapıp çıkar) |
| `omnitron kb status` | Bilgi tabanı indeks sağlığı ve istatistikleri |
| `omnitron kb query <question>` | Bilgi tabanına karşı bir sorguyu test eder |

## Çıkış kodları {#exit-codes}

| Kod | Anlam |
| ---- | ------- |
| `0`  | Başarılı |
| `1`  | Genel hata (daemon'a ulaşılamıyor, yetkilendirme/RPC hatası, yapılandırma hatası, başarısız kapı veya engelleyici) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` sağlama toplamı uyuşmazlığı, `cluster status` üzerinde kullanılamayan `OmnitronCluster` veya eksik `stack diagnose` / `release status` kanıtı |
| `130` | `Ctrl+C` (`SIGINT`) ile kesildi |

`--json` çıktısıyla birleştirildiğinde bu, herhangi bir CI veya
ajan ardışık düzenini yönetmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — herhangi bir betiklenebilir
  denetim için jq aracına yönlendirin.
- **`omnitron logs my-app -f --grep error`** — sık kullanılan bir
  desen üzerinde canlı takibi daraltın.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman
  için tırnak içine alınmış JSON dizesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda neyin
  çalıştığını kontrol etmek yanlışlıkla çift başlatmayı önler.
- **`omnitron --json`** ajan iş akışlarında — biçimlendirilmiş
  çıktıyı asla ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release`, proje ve çalışma zamanı commit'lerinden yapıtlar (artifact)
derler ve doğrular. `omnitron release build <project> --issuer <node> --run-id <id>`
çağrılırken `--run-id`, test temelleri çözümlenmeden önce doğrulanır (geçersiz veya
boş kimlikler `outcome: 'not-started'` ve çıkış kodu `1` ile hemen başarısız olur).
Derleme, tasdik, yapıt deposu aktarımı ve saklama komutları için bkz.
[Sürümler ve doğrulama](./releases.md).

Son kaydedilen dağıtımlarının yanında mevcut yığın durumlarını, düğüm
erişilebilirliğini ve uygulama sayılarını görmek için `omnitron release status <project>`
komutunu kullanın. `--json` aynı kanıtları taşır. Çıkış kodu `2`, bildirilmemiş bir
geçerli sürüm kimliği dahil olmak üzere eksik bir yanıtı işaret eder;
"hiçbir şey dağıtılmamış" şeklinde yorumlanmamalıdır. `release list` ve `show`
denetleyici yapıtlarını ve denetim geçmişini açıklar; bu yapıtların şu anda
çalışmakta olduğu iddiasını taşımaz.

`omnitron release status <project> --inspect-installed`, her yığının tutulan
arşivlerinin, önyüklemesinin ve bildirilen çerçeve derlemesinin açık ve salt
okunur bir incelemesini ekler. Uygulamaları yeniden başlatmaz veya başlatma
kanıtlarını değiştirmez. Arşiv SHA-256 değeri ve bayt sayısı eşleşen her
katalog sürümünü tanımlar; değişiklikler, belirsiz eşleşmeler ve kullanılamayan
düğüm arka uçları görünür kalır. JSON bu sonuçları, doğrulanmış başlatma
makbuzlarından ve denetim geçmişinden ayrı olarak `installed` içinde tutar.
Eşleşen bir önyükleme kısmi bir denetimdir; kurulu veya yüklenmiş tüm kodların
kanıtı değildir. Bu işlem izleyiciler için kullanılabilir ve düğüm, arşiv ve
zaman sınırlarıyla kısıtlıdır.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uzak bir yığın üzerinde projenin hesap aracını çalıştırır. `--username` bir hesap oluşturur ve oluşturulan parolasını kasada saklar; `--show` ve `--census` bunu inceler. `--remove` hesap kimliğini gerektirir. Proje, kendi rol modelini ve araç uygulamasını sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi bakım kilidini doğrudan sorgular (konteyner ortamını okumadan aktarım, veri kanalı, komut ve JSON hatalarını ayırt eder). `on --minutes 15` sınırlı bir kilit ayarlar ve `off` kilidi serbest bırakır (durdurulmuş ağ geçitlerini başarısız konteyner incelemelerinden ayırır). İncelenen kullanıcı çifti bakım eylemleri `review`, `hold`, `verify` ve `release` için `--json` ile birlikte `--user-hold <hex>` geçirin (`--minutes` yasaktır, kesin olarak yığının seçili uzak sürümüne ve kayıtlı alıcıya sabitlenir). |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak arka plan programında adlandırılmış uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Denetleyici hesabı altında mühürlenmiş Linux derlemelerini kabul eder. Özdeş içe aktarmalar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özetleri listeler. `--json` destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir toplu işi kaydeder ve yeterlilik doğrulamasını başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply` her düğüm yeterlilik doğrulamasından geçtikten sonra planı gönderir. `--wait` yeterlilik doğrulamasını veya etkinleştirmeyi takip eder. İdempotent gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | İncelenen yönetilen arka uç güncellemesini planlanan sırayla başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilmiş planı (`Selection revision at preflight <N>` / `preflightSelectionRevision` dahil) ve her sunucunun sonucunu okur. Takip etmek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Belirsiz bir sonucu mevcut düğüm kanıtlarına göre denetler (daha yeni bir mühürlenmiş commit ile uzlaştırma yaparken `--superseded-by` kullanın). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | Kayıtlı Linux sistem teslimatı, alıcı kabulü/tamamlama, hazırlık mühürleme, tek kullanımlık başlatma seçimi yeniden doğrulaması ve pasif aşama çiti kurtarma komutları. Bkz. [Linux sistem teslimatı](./cluster.md#linux-system-delivery). |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux kullanıcı yöneticisi salt okunur kaydı, çift teslimatı, plan bağlama ve tek kullanımlık yerleşik devir teslim komutları. Bkz. [Linux sistem teslimatı](./cluster.md#linux-system-delivery). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Uzak bir düğümde veya yerel olarak (`--local`) sürümler arasında değişmez statik varlık havuzlarını korur. Bkz. [Değişmez statik varlık havuzları](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Eski altyapı bağlamalarının iki taraflı Ed25519 + X25519 onayı için yerel Unix soketi emanetçi iş akışı. Bkz. [Korunan altyapı bağlamaları](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Yerel olarak kurulu Agent Studio sağlayıcı CLI'larını ve bağdaştırıcı hazırlığını inceleyin. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Yerel bir abonelik bağdaştırıcısını bir proje çalışma alanına veya planlama odasına bağlayın. Bkz. [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` tutulan sürümleri kontrol eder. Kirli bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini yazdırmadan bir kasa gizli anahtarı oluşturur. `--bytes` 16–1024 aralığını kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex kabul eder. |
| `omnitron secret copy <from> <to>` | Değeri yazdırmadan kasa anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri oluşturur. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana bilgisayar hizmetlerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Kontrol düzlemi değişikliklerini en yeniden eskiye doğru listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfaya `--before-id <entry-id>` ile devam edin; iki imleç seçeneğini birleştirmeyin. `--limit` 1–500 aralığını kabul eder, varsayılan 50'dir. |

Hesap temizleme modları projenin aracına aittir: `--leftovers` bir sayım
gerçekleştirir, `--leftovers rehearse` geri alınmış işlemlerde kaldırmayı önizler
ve `--leftovers apply` kesinleştirilmiş kaldırma ister. Temizliği uygulamadan
önce sayımı ve proje ilkesini inceleyin.

Filo planı makbuzları her hedefin `backupOperations` alanını gösterir. CLI ve Console,
planı uygulamadan önce bunların kimliklerini, revizyonlarını ve kaynaklarını gösterir.
Tamamlanan arşivler kullanılabilir kalır. Tamamlanmış bir denemenin iptal edilmesine
gerek yoktur; değiştirilmiş veya yeni etkin denemeler yeni bir inceleme gerektirir.
Otomatik geri alma, planlamadan sonra başlatılan yedeklemeleri iptal etme iznine
sahip değildir.

## Filo kurtarma ve ana bilgisayar girişi {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` seçilen düğümden, makbuzundan bir paket
etkinleştirmesini kurtarmasını ister. İlgili işlem tarafından üretilen makbuzu
kullanın; kurtarma yeni bir sürüm veya rastgele dosyalar dağıtmaya yönelik bir
komut değildir.

`omnitron infra ingress` uygulama yığınlarından bağımsız olarak ana bilgisayar
sahipliğindeki girişi yönetir. Bildirim odaklı işlemler karşılaştır-ve-değiştir
denetimleri için `expectedGeneration` kullanır; böylece eski bir plan daha yeni
bir sahip durumunun üzerine yazamaz:

- `omnitron --json infra ingress configure <host.json>` — tek seferlik değişmez ana bilgisayar proxy kurulumu
- `omnitron --json infra ingress status` — yapılandırılmış ve gözlemlenen nesilleri, `ownerRevisions` ve `recoveryPending` değerlerini oku
- `omnitron --json infra ingress check <manifest.json>` — salt okunur kabul denetimi (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — değişmez hazırlama + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür)
- `omnitron --json infra ingress apply <manifest.json>` — atomik sembolik bağ yayını + geri döngü onayı (`preparedOwnerRevision` ve ilk eski `takeover` destekler)
- `omnitron --json infra ingress remove <manifest.json>` — bir `(project, stack, app)` sahibini kaldır
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`, `expectedGeneration` ve `expectedOwnerRevision` kullanarak bir sahibi geri al
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — başka bir kiracı katılmadan önce ilk sıra-1 eski kaynak devralmasını geri al
- `omnitron --json infra ingress recover` — kesintiye uğramış bir yayın veya devralma günlüğünü uzlaştır

Bildirim şemaları ve devralma ön koşulları için [Ana bilgisayar sahipliğindeki genel giriş](./infrastructure.md#host-owned-public-ingress) bölümüne bakın.

Kontrollü bir bakım penceresi için sahibinin alan adlarını, TLS'yi ve ayrılmış
bağlantı noktalarını koruyun ve her rotanın konumları için `[{ "path": "/", "deny": 503 }]`
kullanın. Hizmetlerini veya statik bağlamalarını değiştirmeden önce doğrulayın ve
uygulayın. HTTPS `503`, `Retry-After: 60` ve `Cache-Control: no-store` döndürür;
diğer sahipler kendi rotalarını korur. `infra ingress restore` için önceki nesli ve
bakım sahibi revizyonunu saklayın. Trafiği yalnızca özel hazırlık denetimleri
geçtikten sonra açın. Girişi geri yüklemek yönlendirmeyi değiştirir, uygulama
işlemlerini veya verileri değil. Bakım, açık bir yayın veya geri yükleme yapılana
kadar arka plan programı yeniden başlatmaları boyunca kalıcıdır.

## Console erişimi ve etkileşimli SSH {#console-access-and-interactive-ssh}

`omnitron access` ve `omnitron terminal` Console ile aynı hizmetleri ve ilkeyi kullanır.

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

Parola girişi, hesap sayfalandırması ve atomik rol değişiklikleri için [Console erişimi](./access.md) bölümüne bakın. Bağımsız olarak doğrulanan ana bilgisayar sabitlemeleri, oturum sahipliği ve `Ctrl+]` bağlantıyı kesme için [SSH çalışma alanı](./terminal.md) bölümüne bakın.

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | Çevrimdışı devreye alma ana bilgisayarında incelenen kaydı imzalayın. Genel imzalı kaydı yazmak için `--key-file` ve `--output` sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan arka plan programından etkin RPC izinleri |
| `omnitron access users` | Devam imleciyle güvenli hesap dizini |
| `omnitron access create` | Gizli bir istemden veya stdin'den okunan bir parolayla hesap oluşturun |
| `omnitron access role` | Karşılaştır-ve-değiştir rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal edin |
| `omnitron node ssh-key` | Bir ana bilgisayar parmak izini inceleyin veya açıkça güvenin |
| `omnitron node ssh` | Xec aracılığıyla etkileşimli kabuk |
| `omnitron terminal list` | Bu çağırana ait oturumları listeleyin |
| `omnitron terminal close` | Sahip olunan bir terminali kapatın |

## Dosya çalışma alanı {#file-workspace}

`omnitron files` denetlenen Console dosya hizmetini paylaşır. Komutlar arasında `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` bulunur. Tümü `--json` destekler; denetlenen mutasyonlar gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` bir arşiv dosyasını veya geri yüklenen klasörü açıkça seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için [Dosya çalışma alanı](./files.md) bölümüne bakın.

Yığın durdurma/durum JSON'ı düğüm başına onay içeren kalıcı bir `stopOperation`
içerir. Kaybolan bir yanıt onaylanmamıştır ve gerekli her düğüm durdurmayı
onaylayana kadar CLI başarısızlıkla çıkar. Yeniden denemeler, mevcut tahsis
bağlamaları ve yükseltme ön koşulları için [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops)
bölümüne bakın.

## Ayrıca bkz. {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Arka plan programı](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Hizmetler referansı](./services-reference.md) — her CLI komutunun hedeflediği RPC yüzeyi
- [Console](./console.md) — GUI eşdeğeri
