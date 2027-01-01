---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Komutları göreve göre arayın, bir incelemenin nelere yetki verdiğini denetleyin ve ilgili operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "5b274b0a0ab6cc68"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili dosyadır (binary). Yönetim komutları `~/.omnitron/daemon.sock`
üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve migrasyon
komutları CLI sürecinde çalışır; uygulama migrasyonları çalışan bir
daemon olmadan da çalıştırılabilir.

Kurulumunuzdaki seçenekleri kontrol etmek için `omnitron <group> <command> --help` komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx) takip eder. Bazı komutlar yayımlanmış bir pakettekinden daha yeni bir denetleyici gerektirir.

## Çalışan bir düğümü denetleme {#check-a-running-node}

Salt okunur denetimlerle başlayın. `edge` yerine listeden bir ad yazın.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Öğrenmek istediğiniz bilgi | Bakmanız gereken yer |
| --- | --- |
| İsteği hangi kod gönderdi? | Uzak bir istek için bile CLI sürümü, komutu çalıştıran makineye aittir. |
| Düğümün tamamı güncellendi mi? | Her backend, owner ve guardian satırındaki paket ile Git commit bilgisini karşılaştırın. Bir backend devri diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC** değerini, gözlem yaşını ve owner dönemini (epoch) kontrol edin. |
| Çalışan bir uygulamanın neden PID'si yok? | Bir grupta birden fazla süreç bulunabilir. Terminalinizi genişletin ve adlarını, durumlarını ve PID'lerini görmek için girintili süreç satırlarını okuyun. Tire işareti o satır için PID sağlanmadığı anlamına gelir. |
| Uygulama isteklere yanıt vermeye hazır mı? | Sağlık ve sürüm doğrulaması için `omnitron stack status <project> <stack>` kullanın. Çevrimiçi bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Daha eski eşler (peer) bir sürümü veya alt süreçleri atlayabilir. `not reported` değerini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteğinde bulunun ve döndürülen rolleri ile uygulama nesillerini inceleyin.

## Tek bir yığını inceleme {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu
oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır.
Ortaya çıkan komutu hedeflediğiniz denetleyiciye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin bir anlık görüntü ile başlayın, ardından aynı süreçlerin iki sağlıklı
gözlemi için bekleyin. `reports` ve `dev` değerlerini kendi projeniz ve yığınınızla değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez bekleniyor?** Gözlemler arasında bir yenileme süreci çevrimiçi olabilir.
CLI, sürüm, başlatma ve altyapı kanıtlarıyla birlikte her sürecin nesil, PID ve yeniden
başlatma sayısını denetler. Kimlik değişikliği yeni bir gözlem çifti başlatır.
Zaman aşımı durumunda yığına dokunulmaz.

Bir ön koşul eksikse, başlatmaya karar vermeden önce [planlanan değişiklikleri inceleyin](#stack-management).
Uzak bir aktarım için işlemi [dağıtım kaydıyla](#trace-a-deployment) karşılaştırın.
Ayrıca [aynı kapsamı Console'da da kontrol edebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam Değişkeni                 | Etki                                                                            |
| ----------------------------------------- | ------------------------------------------------------------------------------- |
| `--json` / `OMNITRON_OUTPUT=json`         | Makine tarafından okunabilir JSON; dönen göstergeleri ve biçimlendirmeyi gizler |
| `--version`                               | CLI sürümünü yazdırır                                                           |
| `--help`                                  | Komut bazlı yardım gösterir                                                     |

`--json` seçeneğini destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }` sonucu
döndürür; hatalar ise stderr üzerinde `{ "ok": false, "error": ... }` kullanır. Makine çıktısı
açık bir eylem sözleşmesidir. Desteklenmeyen komutlar bayrağı **eylemlerini yüklemeden
veya çalıştırmadan önce** `2` çıkış kodu, `JSON_OUTPUT_UNSUPPORTED` kodu ve
`outcome: "not-started"` ile reddeder; işlemi gerçekleştirip ardından çıktısından
şikâyet etmezler. Bu durum `OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar (alias) için de geçerlidir.

Sonuç döndürmeden sonlanan bildirilmiş bir JSON komutu
`JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi tamamlanmış
olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar çıkış yapmadan önce
çıktılarını doğrular ve stdout ile stderr akışlarını boşaltır; böylece büyük günlük
dışa aktarımları başka bir sürece yönlendirildiğinde (pipe) eksiksiz kalır. Hem JSON sonucunu hem de çıkış durumunu kontrol edin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ----- | -------- |
| **Daemon yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değişimi** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Yerel çalışma zamanı güncellemeleri** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update reserve`, `runtime update discard` |
| **İşletim sistemi gözetimi** | `service install`, `service uninstall`, `service status`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition` |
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
| **Uzak** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **Filo** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, [Linux sistem dağıtımı](./cluster.md#linux-system-delivery), [ağ geçidi hazırlığı](./releases.md#prepare-gateway) |
| **Küme** | `cluster status`, `cluster step-down` |
| **Gizli anahtarlar** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **Dağıtım** | `deploy [project]`, `deploy build` |
| **Altyapı ve giriş (ingress)** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **İş hatları** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline prepare`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run`, `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **Yedekleme** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Düğümler** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Erişim ve dosyalar** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH ve Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **Web uygulaması** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Bilgi tabanı** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topoloji çalışma alanı {#topology-workspace}

`omnitron topology refresh <project> [stack]`, uygulamaları başlatmadan önyükleme (bootstrap)
bağımlılık bildirimlerini özel SQLite içinde açıkça yakalar. Yönetici (admin) yetkisi
gerektirir, sınırlı ayrı okuyucu süreçler kullanır ve son başarılı üst veriyi (metadata)
korurken uygulama bazlı hataları döndürür. Grafik okumaları izleyiciler (viewer) için
kullanılabilir kalır. Uygulama veya bağımlılık yeniden derlemelerinden sonra yenileyin;
kaynak/yakalama zamanlarını ve kapsam uyarılarını `project topology` veya `topology show` ile inceleyin.

Bağımsız olarak sahiplenilen yerel bir yığın için hazırlanmış bir adayın bildirimlerini
okumak üzere `omnitron topology refresh <project> <stack> --release <id>` komutunu kullanın.
Yönetici, önceki sürüm çalışırken bunları yakalayabilir. Bkz.
[yerel sürüm hazırlığı](./releases.md#pin-a-local-stack).

`omnitron topology capacity <project> <stack> [--draft]`, yığının bildirilen
`capacity` ilkesini yapılandırılmış, hazır ve planlanan kopyalarla (replica) karşılaştırır
ve isteğe bağlı olarak uygun eklemeleri topoloji taslağına hazırlar.

`omnitron topology show <project> <stack>`, yapılandırılmış, istenen ve gözlemlenen
yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>`
revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular; `apply <project> <stack> <plan-id>`
bu hedefi kabul eder. Kabul işlemi çalıştırılabilir yapılandırmayı değiştirmez veya bir
migrasyon çalıştırmaz. Bkz. [topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı migrasyonları {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts`
dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça daemon
veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir önek seçer ve
`down --steps N` bir soneki geri alır. Bütünlük bilinmediğinde veya uyuşmadığında `verify`
2 çıkış koduyla sonlanır. Doğrudan `up` ve `down` komutları tek başına (standalone) bir kurulum gerektirir. Kümelenmiş bir denetleyici şema değişikliği için incelenmiş backend şema iş akışını kullanın. Bkz. [migrasyon yapılandırması ve kurtarma](./migrations.md).

## Backend değiştirme {#backend-replacement}

`backend status --json`, çalışan arka plan servisinin (daemon) yerleşik yürütmeyi destekleyip desteklemediğini bildirir. `backend upgrade <sealed-dist> --check`, bir adayı ve geri alma yapıtını doğrular. `--check` olmadan yalnızca yerleşik moddaki bir backend'i değiştirir. `backend abort <checkpoint>`, kullanımdan kaldırma öncesinde hazırlığı iptal eder; `backend recover <checkpoint>`, ilgisiz bir canlı backend'in yerini almayı reddeder; başlangıç seçimi yayını kesintiye uğradığında doğrulanmış bir halefi uzlaştırabilir.
Genel backend API'si kullanılamaz durumdayken kesintiye uğramış bir etkinleştirmenin salt okunur incelemesi için `--check` (`omnitron --json backend recover <checkpoint> --check`) bayrağını geçin; `--check` hiçbir zaman kontrol vermez, alındı (receipt) yazmaz veya bir backend başlatmaz.
Geri yüklenen hazırlanmış kaynağı bir hazırlık sertifikası yayınladıktan sonra `unconfirmed` bekletmesi altında sonlanan yönetilen bir macOS kullanıcı kurulumunda, sertifikalı kaydı incelemek için `omnitron --json backend recover --certified-source --check` komutunu, aynı sürümle devam etmeyi bir denetim noktası argümanı veya diğer kurtarma bayraklarıyla birleştirmeden yetkilendirmek için ise `omnitron --json backend recover --certified-source --review <sha256>` komutunu çalıştırın. Bir incelemenin yanlışlıkla kurtarma işlemini yürütmesini önlemek için `--review` bayrağının konumsal bir denetim noktası ile birlikte verilmesi reddedilir.

`omnitron backend install <sealed-runtime>`, doğrulanmış bir sürümü etkinleştirme yapmadan kalıcı depolamaya kopyalar. `omnitron backend installation --json`, başlangıç seçimini ve tamamlanmamış etkinleştirmeyi bildirir. `omnitron backend select <sha256>`, yalnızca backend ve yürütme sahibi durdurulmuşken yüklü bir sürümü seçer. Çalışan kurulumlar `backend upgrade` kullanır; hazırlık durumuna ulaşıldıktan sonra seçimi onaylar ve geri alma sürümünü korur. Kararlı başlatıcı `$OMNITRON_HOME/runtime/bin/omnitron` yolundadır.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini korurken seçili CLI'yi izler. Önceki bir güncelleme başlatıcıyı daha eski bir sürümde bıraktıysa, geçerli CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu işlem seçili yüklü çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir backend seçmez, servisleri veya uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları, tam backend yapıtı kabulünü tekrarlamadan özel seçimi okur; backend başlatmaları ve geçişleri ise yine mühürlü çalışma zamanının tamamını doğrular.

Bir sahip yeniden başlatması planlamadan önce adayı yükleyin, ardından örneğe karşı aday CLI'sini çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check
```

Sonuç, geçerli ve önerilen sürümleri ve geçiş kapsamını tanımlar; ayrıca JSON çıktısı, doğrudan soğuk A→C değişimi desteklendiğinde `directPairRestartProtocol: 1` alanını ve bir sahip değişimi öncesinde yeni bir teslimat veya alındı kontrolü gerektiren kullanıcı servisi denetleyicisi tarafından yönetilen uygulamalar için `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) alanını bildirir. Bu denetimi uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim işlemi, backend ve sahip durdurulduktan sonra kurulum kilidi altında denetimleri yineler. Küme koordinasyonu devre dışı bırakılmış bağımsız olarak denetlenen bir worker, her iki sürümdeki tam SQLite geçiş kayıt defterini karşılaştırır. Denetleyiciler, kayıtlı worker'lar ve kanıtlanmış yönetilen rolü olmayan kurulumlar her iki kayıt defterini de karşılaştırır. Değişen worker geçişleri ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim denetimi, canlı sahip uyumluluğunu kanıtlamaz. Bu karar için `backend upgrade --check` kullanın.

Sıcak backend incelemesi, denetleyicide ve koruyucuda (guardian) `backendHandoffReviewProtocol: 1` gerektirir. `backend upgrade <sealed-dist> --check --json`, incelenen denetleyiciyi, yapılandırma özetini ve kesin yedekleme denemelerini bildirir. Uygulama aşaması yalnızca sahip olunan bu denemeleri günlük revizyonları aracılığıyla iptal edebilir. Aday, kullanımdan kaldırma öncesinde yine dondurulmuş denetim noktasını doğrular; inceleme bir kurtarma sertifikası yayınlamaz. Bilinmeyen sonuçlar ve yeni yedekleme denemeleri geçişi engeller. Tek başına bir yükseltme, o komutta yeni bir kabul alır; ayrı bir `--check` işlemi bir incelemedir, kalıcı bir onay değildir. Filo (fleet) ve local-sync planları, incelenmiş yetkilerini çağrılar arasında korur.

Desteklenen bağımsız servisler için `omnitron backend guardian prepare <sealed-runtime>` özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan>`, yürütme sahibini ve uygulama süreçlerini koruyarak bu planı uygular veya sürdürür. Mevcut backend sürümü güncellenmiş koruyucu altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>`, ana veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>`, planı paylaşılan geçiş kilidi altında uygular veya sürdürür. Geri alma sonrasında `prepare <sealed-runtime> --from-plan <applied-plan>`, orijinal çalışma zamanlarını ve kesin veritabanı geçmişini denetleyerek halihazırda uygulanmış aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>`, iki mühürlü sürümü arasındaki bir yükseltme veya geri alma işlemi için tam olarak o uygulanmış planı gerektirir. Eski köprüler, değiştirilmiş tanımlar, yabancı veritabanları ve yerel düğüm şema geçişleri reddedilir.

**Omnitron 0.4.13'ten itibaren:** `backend select <installed-sha256> --schema-plan <applied-plan>`, halihazırda uygulanmış bir ana genişletme sonrasında soğuk bir seçimi kabul eder. Yayınlanmış özel alındıyı, orijinal mühürlü sürümleri, gerçek veritabanını ve tam geçiş geçmişini denetler. Daha sonraki bir aday, planın hedefiyle birebir aynı ana ve düğüm geçiş ağacına sahip olmalıdır. Komut yalnızca veritabanını inceler; ne geçişleri uygular ne de yeni bir genişletmeyi onaylar. Fiili seçim yine durdurulmuş bir backend ve sahip gerektirir. `--check` ayrıca olağan altyapı incelemesini de gerçekleştirir ve başka bir işlem çözülmemiş durumdayken reddedebilir.

`backend upgrade --check` için adayın CLI'sini kullanın. Boşaltma veya devretme öncesinde sahibin beyan ettiği yaşam döngüsü sözleşmelerini denetler; uyumsuz bir sahip, planlı bir sahip geçişi gerektirir. Backend bildirdiğinde `backend status --json`, `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesi sonrası kurtarma {#recover-after-an-execution-owner-crash}

Temiz olmayan bir sahip çıkışı, uygulama süreçlerini canlı bırakabilir. Yeni bir sahip bunların yerel süreç tanıtıcılarını devralamaz ve olağan başlangıç, aynı önyüklemeye ait temiz olmayan bir alındıyı reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özel bir boşaltma ve geri alma hazırlayın.

launchd kullanan macOS veya systemd sistem servislerini kullanan Linux üzerinde `omnitron backend owner-reconcile prepare <worker-pids>` özel bir kurtarma planını mühürler. Node dışı süreçler de dahil olmak üzere çökme öncesinde kaydedilmiş her uygulama, worker ve alt (descendant) PID'yi virgülle ayrılmış bir liste olarak sağlayın. Plan; süreç yaşam sürelerini, ana makine önyüklemesini, yapılandırılmış servisleri, denetleyici günlüğünü ve temiz olmayan sahip alındısını birbirine bağlar. Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd etki alanını, yerel önyükleme oturumunu, gözlemlenen alt süreçleri ve bunların tutulan süreç gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtlarını yazar; SQLite'ı açmaz, servisleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya eski mühürsüz planlar yeni bir hazırlık gerektirir.

Ayrı olarak onaylanmış boşaltma işleminden sonra `omnitron backend owner-reconcile acknowledge <absolute-plan>`, eski sahip kimliklerinin sonlanmış olmasını, yapılandırılmış her iki servisin durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilen her yaşam süresinin sona ermiş olmasını ve yürütme soketlerinin çekirdekte bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler ya da değişmiş yapılandırma, günlük, önyükleme oturumu veya plan kurtarmayı reddeder. Yalnızca bayatlamış olduğu kanıtlanmış bir sahip soketi kaldırılabilir. Orijinal temiz olmayan alındı arşivlenir; hiçbir zaman temiz bir kapanışı iddia edecek şekilde değiştirilmez.

macOS üzerinde bu kanıt, sağlanan kimlikleri, gözlemlenen alt süreçleri ve tutulan süreç gruplarını kapsar. Sıradan launchd kullanıcılarında cgroup eşdeğeri bir yalıtım yoktur: halihazırda ayrılmış ve üst süreci değiştirilmiş, o grupta hiç kaydedilmemiş bir süreç güvenilir biçimde keşfedilemez. Bağımsız olarak kaydedilmiş alt süreçleri dahil edin ve boşaltmayı denetleyin; boş bir süreç adı aramasını kanıt olarak değerlendirmeyin. Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümü başarılı olmalıdır.

macOS önyükleme sınırı, süreç yaşam süresi incelemesiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Geçmişe dönük `kern.boottime` metni aynı çekirdek çalışmaya devam ederken kayabilir; değişen bir zaman damgası hiçbir zaman yeniden başlatmayı kanıtlamaz. Kirli bir eski alındı, metni farklı olsa bile açık bir uzlaştırma gerektirir. Yeni bir plan, orijinal alındının tamamını ve karmasını korurken geçerli UUID'yi bağlar. Önyükleme zamanı metnine dayalı eski planlar yeniden hazırlanmalıdır. Gerçekten temiz olan eski alındılar normal başlangıç için uygun kalır. Eski veya bozuk biçimli günlük yazıcı kimlikleri, PID'leri canlı olduğu sürece doğrulanmamış kalır; tanılamalar belirsizliği açıklar ve kurtarma yalnızca yerel süreç ölümü kesinleştirildikten sonra ilerler.

Uyumlu bir yedek sahip, uygulamaları başlatmadan önce onayı bir çekirdek kilidi altında bir kez tüketir. Linux `flock` kullanır; macOS ise yerel `lockf` mekanizmasını kullanır. Yardımcı süreç sonlandıktan sonra Node kilitli dosya tanımlayıcısını tutar; süreç ölümü bir kilit dosyasını silmeden veya bayatlamış bir PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, nihai onay yayını başarısız olduğunda tekrar oynatmayı da önler. Bu özel kayıtlar kazara oluşan yarış durumlarına ve kesintiye uğramış kurtarmaya karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı bir doğrulama kanıtı değildir.

Başarısız bir başlangıç, yeni bir plan ve yeni yerel kanıt gerektirir. Bu kurtarma sözleşmesine sahip olmayan daha eski bir çalışma zamanı, yalnızca bir yedek çalışma zamanı gerçekten temiz bir kapanışı tamamladıktan sonra geri yüklenebilir. Başka bir sahip çökmesinden sonra koşulsuz bir eski ikili dosya geri alımı vadetmeyin. Öksüz süreçlerin otomatik olarak devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime` yerel yapıt doğrulamasından sorumludur. `omnitron runtime update`
ise yerel denetimin, Console'un ve kayıtlı yığınların gözden geçirilmiş geçişinden sorumludur.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Adayı çalıştırmadan mühürlü dosyaları, bağlantıları, çalıştırılabilir bitleri ve ana makine uyumluluğunu doğrular |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurar ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydeder |
| `omnitron runtime update apply <digest>` | Tam olarak o SHA-256 planını yeniden kontrol eder ve bir kez uygular |
| `omnitron runtime update status [digest]` | Kalıcı makbuzu çevrimdışı okur. Bir digest belirtmek kurulu adayı da kontrol eder. |
| `omnitron runtime update reconcile <digest>` | Herhangi bir işlemi durdurmadan, başlatmadan veya yeniden oynatmadan tam olarak gözlemlenen hizmet veren bir adayı kabul eder |
| `omnitron runtime update recover <digest>` | Kapatma öncesinde kesintiye uğramış kabulü serbest bırakır ya da bir süreç geçişinden sonra önceki kurulumu geri yükleyip inceler |
| `omnitron runtime update reserve <directory>` | Derlemeden önce yerel temizleme kilidi altında geçici bir derleme çalışma alanı kaydeder |
| `omnitron runtime update discard <directory>` | Artık gerekmediğinde kayıtlı geçici derleme çalışma alanını serbest bırakır ve kaldırır |

`omnitron --json runtime update` sırasında stderr üzerinden satır sonu ile ayrılmış
ilerleme olayları üretmek için `OMNITRON_UPDATE_PROGRESS=1` değerini ayarlayın. Temiz
bir Omnitron checkout'unda değişmemiş bir geliştirme kapsamı için `pnpm exec xec update local-auto --status`
mevcut makbuzu inceler ve `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`
bir sonraki nitelikli commit'i `local-sync` üzerinden önizler veya uygular.

Yerel bir güncelleme sırasındaki ilerleme için `omnitron runtime update status` komutunu
çalıştırın. Ajanlar, daemon kapalıyken veya aday kullanılamıyorken bile makbuzu okumak için
`omnitron --json runtime update status --journal` komutunu kullanabilir.
`receipt.phaseEnteredAt`, güncelleyicinin her bir aşamaya ilk girdiği zamanı kaydeder.
Doğrulanmış bir çalıştırılabilir dosya yolu için `omnitron --json runtime update status <digest>` isteğinde bulunun.

Güncellemeyi hazırlamak için Xec'i temiz bir Omnitron checkout'undan çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma kısıtlamalarını
gözden geçirin. `pnpm exec xec update local-sync --review <digest>` geçişi gerçekleştirir
ve listelenen uygulamaları yeniden başlatabilir. Kesintiye uğramış bir yanıtın ardından
`pnpm exec xec update local-sync --status` komutunu inceleyin; belirsiz bir işlemi
tekrarlamayın. Aday zaten gözden geçirilen duruma hizmet veriyorsa
`pnpm exec xec update local-sync --review <digest> --reconcile` komutunu kullanın.
Geri yükleme için `pnpm exec xec update local-sync --review <digest> --rollback` kullanılır.
Önbellek dizini yalnızca geçerli kullanıcıya özel olmalıdır. Xec, aynı commit ve yerel Node
üreticisi için doğrulanmış bir çalışma zamanını yeniden kullanır; değişmiş bir checkout yeni
bir hazırlık gerektirir. Geliştirme checkout'unda, tam olarak o commit, platform, mimari ve
Node sürümü için tamamlanmış yerel sürüm derlemesini de keşfeder. Baytlar başka bir derleme,
arşiv kopyası veya CI isteği olmadan kullanımdan önce yerel olarak doğrulanır. Seçilen geçersiz
bir yapıt, sessizce farklı bir derlemeye geri dönmek yerine doğrulamada başarısız olur.
Hazırlık işlemi çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13 itibarıyla:** ana makine hazırlığı, doğrulanmış hedefinin sürece özgü
yerel dosya sistemi kanıtını korur. Yeniden kullanım, aynı içeriği tekrar okumadan her
girdinin kimliğini, izinlerini, sahipliğini ve değişiklik zamanını kontrol eder. Değişmiş
bir dosya, bağlantı veya manifest bu kanıtı geçersiz kılar; eski baytları geri yüklemek
kanıtı canlandıramaz. Yeni bir süreç veya ayrı bir kopya bağımsız olarak doğrulanır.
Serileştirilmiş bir yol ve SHA-256 hiçbir zaman doğrulamayı atlamak için yetki vermez.

Paketleme, en fazla dört bağımsız paketi birlikte kopyalar. Kurulum en fazla 16 normal
dosyayı birlikte diske yazar, ardından alt öğelerinden sonra dizinleri işler. Her aşama
bir hata döndürmeden önce kabul edilmiş G/Ç işlemlerini bekler ve kurulum yalnızca doğrulama
ile kalıcılık başarılı olduktan sonra yayınlanır. Bu sınırlar yedekleme, canlı durum veya
geri alma kabulünü değiştirmeden seri işi azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlü çalışma zamanı
kurulur kurulmaz kurulum makbuzunu döndürür. `local-sync`, gözden geçirme için hazırlanmış
planı döndürür. Ayrı bir süreç geçici derleme dizinini geri kazanır. Temizlemeyi incelerken
aynı `OMNITRON_DEV_CACHE` değerini koruyun.

Kayıtlı her çalışma alanını, son kaldırma girişimini ve varsa hatalarını görmek için
`pnpm exec xec update local-cleanup --status` komutunu çalıştırın ya da
`$OMNITRON_HOME/runtime/releases/` altındaki referanssız kurulu çalışma zamanlarını
inceleyip kullanımdan kaldırmak için
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`
komutunu kullanın (en yeni 5 sürümü, yakın zamanda dokunulan ağaçları ve
etkin/geri alma/Docker referanslarını korur). Bir kesintiden sonra devam etmek için
`pnpm exec xec update local-cleanup` komutunu çalıştırın. Temiz yerel commit'ler
`.runtime-build.lock` altında doğrulanmış dondurulmuş bir `node_modules` ağacını
yeniden kullanır ve derleme alanı kontrolleri macOS disk görüntüsü destekli birimleri
otomatik olarak algılar (`OMNITRON_DEV_CACHE_RESERVE_MIB` ile 1–8 GiB aralığına
sınırlanan 1/64 kapasite alt sınırını yükseltebilirsiniz).
Destekleyici Xec güncelleme alt komutları arasında `xec update revalidate`,
`xec update reattest`, `xec update deploy` ve `xec update host-auto` da yer alır.
Çalışan, kaldırma işleminden önce dizinin kimliğini ve derleme kilidini kontrol eder.
Kurulu çalışma zamanı ve güncelleme makbuzu temizleme boyunca erişilebilir kalır.

Hazırlık, çalışan işler açısından salt okunurdur. Planı, güncellemeyi uygulamanın iptal
edebileceği yerel sahipliğe sahip kesin yedekleme girişimlerini adlandırır. Geri yüklemeler,
bilinmeyen sonuçlar ve doğrulanmış yerel sahipliği olmayan işlemler kabulü engellemeye
devam eder; hiçbir zaman başarılı iptal olarak değerlendirilmezler.

Hazırlanan uygulamanın sağlık durumu, son doğrulamaya kadar kabul alt sınırı olarak kalır.
`apply` aşamasında, daha kötü bir sağlık durumu kabulden veya süreç değişikliklerinden
önce reddedilir; gözden geçirilen plan daha zayıf bir taban çizgisiyle değiştirilmez.
Tek başına iyileşme digest'i korur. Uygulama nesli, yapılandırma, roller ve altyapı dahil
diğer değişiklikler mevcut kontrolleri gerektirmeye devam eder.
Soğuk başlangıç altyapı önizlemeleri, elde tutulan proje checkout ağ geçidi nesillerini
doğrular ve retleri tipli `issue` kodlarıyla
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`peer-unverified`, `peer-unhealthy`) etiketler; böylece sağlıksız veya doğrulanmamış bir eş
hizmet, ağ geçidinin kendisinden ayrı olarak raporlanır.
Bu durum bir worker rotasyonunu daha önceki bir planla uyumlu hale getirmez. Bkz.
[uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü tam bütünlük digest'ini korur. Yeniden başlatma amacını
karşılaştırmak yalnızca proje `loadedAt` zaman damgalarını hariç tutar; böylece özdeş
tanımların yeniden yüklenmesi bir planı geçersiz kılmaz. Yapılandırma, başlatma sırası, ortam,
sürüm seçimleri ve sahip/envanter kimlikleri bağlı kalır.

Son kabul; rolleri, uygulamaları, sağlığı, kaynak izlemelerini, elde tutulan başlatma
tanımlarını, Console'u ve yerel konteynerleri tek bir 15 dakikalık süre sınırı altında
gözlemler. Açıkça bekleyen bir başlatma veya hazırlık gözlemi bu süre bütçesi içinde
tamamlanabilir. Değişen amaç veya yabancı sahiplik derhal reddedilir. Kayıp bir okuma veya
süresi dolmuş bir gözlem, muhtemelen sağlıklı bir adayı otomatik olarak kullanımdan
kaldırmadan `recovery-required` kaydeder. Makbuzu inceleyin ve tam hizmet durumunu
uzlaştırın ya da kurtarma isteyin; her iki işlem de belirsiz bir başlatmayı tekrarlamaz.

`af43c7e3` ile derlenmiş bir CLI, süresi dolmuş bütçeyi `details.timeoutMs` içinde
raporlar. Bir alt sistem bekleyen bir gözlem sağladığında, `details.lastObservation`
aşamasını, nedenini ve bildirilen herhangi bir PID'yi tanımlar. Güncellemeyi çevrimdışı
incelediğinizde aynı neden `receipt.error` içinde görünür. Bir `console` gözlemi bekleyen
bir Console yayınını tanımlayabilir. Bir `applications` gözlemi ise yeni bir süreç nesli
bekleyen uygulamayı adlandırabilir.

Gözden geçirilen digest'i uygulamak önce `draining` kaydını oluşturur. `d52ccdde` içeren
derlemelerde, `consolePublication` içeren bir plan, mevcut Console ve uygulamalar hizmet
verirken yeni nginx konteynerini tahsis eder. Yerel kimliği, portu, yapılandırması ve bağlı
derlemesi planla eşleşmelidir. Makbuz, tahsisin ne zaman başladığını ve bittiğini
`consoleAllocation.target` içinde kaydeder. Eski Console adresini serbest bıraktığında,
denetleyici aynı konteyneri başlatır ve derleme damgasını HTTP üzerinden okur. Kayıp bir
Docker yanıtı, kaydedilen kimliğe göre uzlaştırılır.

`d52ccdde` çalıştıran bir macOS örneğinde, orijinal nginx konteyneri hâlâ Console adına
ve portuna sahipken launchd hizmeti durdurmayı tamamlayabilir. Bu durumda güncelleme
`The canonical Console belongs to another allocation` hatasını raporlar ve uygulama
başlatmayı bekletir. Aynı hata bu derlemede kurtarmayı da engelleyebilir. Operatör destekli
kurtarma planlamadan önce `plan.consolePublication.containerId` içindeki orijinal kimliği,
tahsis makbuzunu ve HTTP üzerinden sunulan derlemeyi inceleyin. Hizmet veren kimlik
belirlenene kadar mevcut konteyneri ve yapılandırmasını koruyun.

`d1068168` ile derlenen koordinatör, denetimli kapatma sonrasında genel adı hangi
konteynerin tuttuğunu doğrular. Seçilen denetleyiciyi başlatmadan önce gözden geçirilen
önceki sürümü tam Docker kimliğiyle serbest bırakır. Docker yanıtı kaybederse, kurtarma aynı
kullanımdan kaldırma makbuzunu kullanarak o kimliği gözlemler. Genel addaki farklı bir
konteyner işlemi engeller. Hazır bir tahsisi yeniden kontrol etmek, ilk hazır olduğu zamanı korur.

Kabul sırasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen
tamamlanmamış girişimleri iptal edebilir. Zaten tamamlanmış bir girişim yeniden
oynatılmadan gözlemlenir. Denetleyici daha sonra herhangi bir süreci durdurmadan önce
yeni bir kurtarma sertifikası ve değişmemiş yeniden başlatma amacı gerektirir. Yeni bir
yedekleme girişimi veya değişen etkin revizyon yeni bir gözden geçirme gerektirir. Hizmet
veren denetleyici bu kabul sözleşmesi için `runtimeRestartAdmissionProtocol: 1` duyurur.

Duraklatma arka uç değişiminden sonra da korunur: yeni denetleyici zamanlamaları geri
yüklemeden ve yedekleme etkilerini kabul etmeden önce aynı yerel güncelleme makbuzunu okur.
Kayıtlı zamanlamalar, CLI yanıtı kaybolmuş olsa bile `accepted`, `rolled-back` veya
`aborted` kalıcı hale getirildikten sonra devam eder. Bekletilirken tek bir kapsamlı
gözlemci makbuzu bir saniye sonra yeniden kontrol eder. Bilinmeyen yedekleme taleplerini
asla temizlemez veya operatörün zamanlamalarını yeniden yazmaz. `omnitron backup schedules`
duraklatmayı raporlar; JSON `admission` alanı güncelleme digest/aşamasını ya da kanıt
eksik veya geçersizse bir `unconfirmed` nedenini içerir.

Kabul kapatma öncesinde başarısız olursa, güncelleme kendi duraklatmasını serbest bırakır
ve `aborted` kaydeder; uygulamalar geri alma yeniden başlatması olmadan devam eder. Kayıp
bir serbest bırakma onayı makbuzda `draining` bırakır. Bu aşamayı kurtarmak yalnızca aynı
planın kabulünü serbest bırakır; uygulamaları durdurmaz veya geri yüklemez.
`omnitron backend status` tüm etkinlikleri ve kurtarma engelleyicilerini raporlamaya devam eder.

Her yığın zaten tam olarak kaydedilmiş altyapı koruma incelemesine sahip olmadığı sürece,
geri alma arka ucu da gözden geçirilmiş yığın başlatmayı desteklemelidir. Yeni bir aday
kurmak bu yeteneği önceki çalışma zamanına eklemez. Daha eski bir kurulum için önce
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` ile yalnızca arka uç
geçişini kontrol edin. Bu geçiş gözden geçirilip etkinleştirildikten sonra `local-sync`
adımını yeniden hazırlayın. Yalnızca arka uç adımı sahibi ve uygulamaları korur; sonraki
yerel plan bunların yeniden başlatılmasını kapsar ve sahip geri alması için yükseltilmiş
arka ucu tutar. Kapsamı ve kurtarma sözleşmesi için bkz. [arka uç devri](./backend-handoff.md).

Programatik doğrulayıcılar `@omnitron-dev/omnitron/runtime-artifact` içinden
`verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`,
`readRuntimeManifest`, `runtimeArtifactDigest` veya `runtimeDigestRecord` öğelerini
içe aktarır. `inspectRuntimeArtifact`, doğrulanmış bir dosya sistemi anlık görüntüsü
(`RuntimeArtifact`) için bir `assertUnchanged()` kontrolü döndürür. Değişmiş bir anlık
görüntü kanıtı geçersiz kılar; bu, çalıştırma veya etkinleştirme için kalıcı bir yetki değildir.

## Bir dağıtımı izleme {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef stack'i seçin. Sürüm kimliğini ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı doğrular. Pencereyi kapatmadan önce başlatma durumunu ve her neslin sağlığını kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>`, seçilen yayıncı ile sabitlenmiş proje ve framework commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını inceleyin. |
| İnceleme | `omnitron pipeline show <id>`, ortam değerleri dahil olmak üzere kaydedilmiş bir tanımı okur. Çıktıyı gizli tutun. Bir çalıştırma için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>`, kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Geçiş provası yapma | `omnitron stack prepare-rehearsal <project> <stack> <release>` fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>`, gözden geçirilmiş uygulama kayıt defterini bu özel kopya üzerinde çalıştırır. |
| Yazma işlemleri sonrası dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>`, dönüş sürümüne, yoklama commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdiyle `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabul durumunu kontrol etme | `omnitron stack check-release <project> <stack> <release>`, hedefin bu sürümü kabul edip etmediğini raporlar. Herhangi bir şeyi durdurmadan önce engelleyicileri inceleyin. |

### Kayıp bir yanıtı kurtarma {#recover-a-lost-reply}

İlk olarak özgün çalıştırmayı `omnitron pipeline reconcile <runId>` ile inceleyin. Uzlaştırma alındıları okur. Tek başına eksik bir yanıt, alıcının halihazırda işlem yapıp yapmadığını size söyleyemez.

- Seçilen bir sürüm için, `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri doğrulayın**. Özgün `--release`, `--manifest` özetini ve `--node-id` değerini sağlayın. Bu işlem, başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam bir durdurma için, `omnitron stack confirm-stop <project> <stack>` ile **özgün işlemi doğrulayın**. `--operation`, `--source-node` ve `--source-host` değerlerini incelenen durdurma işlemiyle eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>`, bir önkoşul başarısız olduktan sonra atlanan uygulamaları önizler. `--review` değerini sağlamadan önce önerilen listeyi doğrulayın.

### Kesintiye uğramış bir kurulumu inceleme {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için, yetkili bir denetleyiciyle `omnitron fleet rollout inspect-stage-fence <node>` komutunu kullanın. Karşılık gelen Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı olan `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana makine ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation`, durmuş bir yükleyiciyi ve kirasını inceler. Kayıtlı örnek üzerinde yalnızca incelenen kirayı sonlandırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Alındısını çalıştırmayla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'ı arka planda başlatır. Geçerli çalışma dizininde veya herhangi bir
üst dizinde `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek                      | Etki                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `-c, --config <path>`        | `omnitron.config.ts` dosyasının açık yolu             |
| `-p, --project <name>`       | Başlangıç proje adı (varsayılan: CWD'den otomatik algılama) |
| `-f, --foreground`           | Daemon'ı terminale veya denetleyiciye bağlı olarak çalıştırır |
| `--no-infra`                 | Docker altyapısı sağlama adımını atlar                |
| `--no-watch`                 | Daemon genelinde dosya izlemeyi devre dışı bırakır    |
| `--master`                   | İlk çalıştırma: bir kümede master olarak yapılandırır |
| `--slave [host:port]`        | İlk çalıştırma: slave olarak yapılandırır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp`   | Otomatik konsol arayüzü başlatmayı açıp kapatır       |

Ön planda başlatma, kontrolü CLI çıkış işleyicisine değil daemon yaşam döngüsüne devreder. İşlem, başlatma tamamlandıktan sonra RPC sunmaya devam eder; kapatma işlemini Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` komutu bu durumu bildirir ve ikinci bir denetleyici başlatmadan sonlanır.

### `omnitron down` {#omnitron-down}

Daemon'ı durdurur — bu tekil kurulumun sahip olduğu tüm yönetilen projeleri,
stack'leri ve altyapı konteynerlerini düzgün bir şekilde durdurur. Genel
`--json` seçeneğini destekler ve kapatma başarısız olursa veya daemon'a
ulaşılamazsa sıfır olmayan bir çıkış koduyla sonlanır.

### `omnitron release preflight` {#omnitron-release-preflight}

Derleme aracı kullanılabilirliğini, yapılandırılmış derleyici kapasitesini,
etkin ve kuyruktaki işleri ve paylaşılan depo yayını desteğini inceler. CI
veya pipeline kapıları için `--json` seçeneğini destekler.

### `omnitron release builds [project]` {#omnitron-release-builds}

Denetleyici derleme işlerini listeler; isteğe bağlı olarak kayıtlı tek bir
`[project]` ile sınırlandırılabilir. Ajan veya CI istemcileri için `--json`
seçeneğini destekler.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

Kimliğe göre tek bir derleme işini, kapıları, ilerleme durumu ve son hatası
dahil olmak üzere okur. İş tamamlanana kadar aşama geçişlerini gözlemlemek
için `--follow` parametresini geçin; `--json` seçeneğini destekler.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

Diğer projelerin tuttuğu yuvaları bozmadan, kuyruktaki veya yürütülmekte olan
tek bir derleme işini kimliğine göre iptal eder. `--json` seçeneğini destekler.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanarak yerel
veya uzak bir stack için dağıtım kabul kararını okur. `--json` seçeneğini
destekler ve ret durumunda sıfır olmayan bir çıkış koduyla sonlanır.

| Seçenek | Etki |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: aynı sahip ve korunan konteynerler üzerinde bir uygulama yeniden başlatmasını inceler |
| `--add-application <name>` | `--infrastructure preserve` ile birlikte, `stoppedStackReconciliation` özelliğini destekleyen bir alıcıda bağımsız tek bir uygulama (başlatma bağımlılığı veya geçişi olmayan) eklemeyi inceler |
| `--return-expansion <digest>` | `--infrastructure preserve` ve `--deployment-review` ile birlikte, tek uygulamalı bir genişletmeden geri dönüşü inceler |
| `--prepared <digest>` | Hazırlanmış kesin bir değiştirme kaynağını yeniden kontrol eder |
| `--recovery-release <id>` | Geçişi yapılmış şema üzerinde yazma işlemleri için nitelendirilmiş bir dönüş sürümünü inceler |
| `--recovery-run <uuid>` | Kurtarma sürümü için yerel nitelendirme çalıştırma kimliği |
| `--recovery-probe <commit>` | Nitelendirilmiş uygulama kurtarma yoklamasının tam Git commit'i |
| `--first-write` | Eklemeli bir geçiş için denetlenen uygulamaları ve ilk yazma kabulünü inceler |
| `--verify-run <uuid>` | İlk yazma incelemesi sırasında yerel kapalı fiziksel bir kopyayı yeniden okur |

### `omnitron ping` {#omnitron-ping}

Daemon'ın soketi üzerinden yanıt verip vermediğini yoklar. Çıkış kodu `0`
ulaşılabilir olduğu anlamına gelir; sıfır olmayan bir kod daemon'ın kapalı veya
ulaşılamaz olduğu anlamına gelir. `--json` seçeneğini destekler.

### `omnitron kill` {#omnitron-kill}

`omnitron down` yanıt vermediğinde yerel daemon işlemini zorla sonlandırır.
Uygulamaların düzgün bir şekilde boşaltılmasını gerçekleştirmez; sonrasında
çalışan işlemleri ve sahip alındılarını inceleyin.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platform işlemlerini işletim sistemine kaydeder. Yerleşik modda, bağımsız
koruyucu arka ucu denetlerken sahip uygulamaları çalışır durumda tutar. Bağlı
modda, daemon uygulama işlemlerinin de sahibidir; dolayısıyla arızalanması
bu uygulamaları kesintiye uğratabilir. İşletim sistemi denetimi ve uygulama
denetimi ayrı sorumluluklara sahiptir.

| Komut | Etki |
| ------- | ------ |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik mod, durdurulmuş bir arka uç ve sahip gerektirir |
| `omnitron service install --prepare` | İşlemleri durdurmadan bağımsız sahip/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Seçilen koruyucu/arka uçtan ayrı olarak kurulu bir sahip sürümünü hazırlar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Özel Linux servis hesabı, kontrol edilmiş denetim kaydını yayımlar ve önceki kaydı saklar. |
| `omnitron service system-pair <action>` | Ana makine yöneticisi özel systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma kesin inceleme gerektirir. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | Özel Linux servis kimliği altında her iki korunan çalışma zamanı önizlemesini de okur. |
| `omnitron service system-transition <operation>` | İncelenmiş bir systemd çifti geçişini (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`) denetler; `--recovery-review`, uyumsuz ve reddedilmiş bir doğrudan operatörü değiştirirken önceki bir `prepared.json` dosyasının SHA-256 özetini de kabul eder. |
| `omnitron service uninstall` | Denetlenen daemon'ı durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetim yapıp yapmadığını ve ne raporladığını gösterir |

Hazırlık aşaması varsayılan olarak her iki rolü de seçilen mühürlü çalışma zamanına
atar. `--owner-runtime`, tam SHA-256 değeriyle halihazırda kurulu ve doğrulanmış
başka bir sahibi seçer. Yerel yürütülebilir dosyası ve beyan edilen yetenekleri,
seçilen arka ucu karşılamalıdır. İncelenmiş kapatma işleminden sonra aynı sahip
karması, seçilen arka uç karması ve servis kapsamıyla kurulum yapın. Farklı
kurulu rolleri incelemek için durdurulmuş durumdayken `service install --prepare`
komutunu tekrarlayın. Kaydedilen plan hâlâ aynı örneğe, yürütme dizinine, kapsama
ve yerel servislere ait olmalıdır; geçerli kabukta bulunmayan gizli bilgiler dahil
olmak üzere doğrulanmış özel ortamı birebir korunur. Geçersiz kayıtlı kayıtlar
hazırlığı reddeder. Kurulum, çalışma zamanı işlem kilidi altında katı rol eşleştirmesini
korur ve durdurulmuş işlemler ile hareketsiz yerel servisler gerektirir; yalnızca
eksik bir PID yeterli değildir. Servisleri durdurmaz, bir geri dönüş seçmez veya
eski bir sahibin yeteneklerini otomatik olarak yükseltmez. Yalnızca arka uca yönelik
güncellemeler `backend upgrade` kullanır ve mevcut sahibi korur.

| Platform | Kapsam (`--scope user\|system`) | Yazılan dosyalar |
| -------- | ------------------------------ | --------------- |
| macOS | `user` (master için varsayılan) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (yerleşik modda + `dev.omnitron.owner.plist`) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |
| Linux | `system` (slave için varsayılan) | `/etc/systemd/system/omnitron-daemon.service` (yerleşik modda + `omnitron-owner.service`) |

**Yeniden başlatmalar yalnızca çökme durumunda gerçekleşir**, bu nedenle `up`
ve `down` önceki anlamlarını korur. Düzgün bir `omnitron down` komutu 0 koduyla
çıkar ve kapalı kalır; bir çökme veya `SIGKILL` anormal şekilde çıkar ve yeniden
başlatılır (launchd üzerinde `KeepAlive={SuccessfulExit:false}`, systemd üzerinde
`Restart=on-failure`). Servisi kurmak `down` komutunu elinizden almaz.

Bağlı modda denetleyici, `omnitron up` komutunun dallandırdığı aynı `daemon-entry.js`
dosyasını çalıştırır — iki başlatıcısı olan tek bir daemon kod yolu — ve bu giriş
noktası tek örnek PID koruması taşır, dolayısıyla ikisi aynı anda asla bağlanamaz.

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9 itibarıyla, bir kaynak uygulamanın başlatılması veya yeniden başlatılması,
başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Onarılan bir paket kurulumu,
uygulama kaynak dosyaları değişmemiş olsa bile yeniden çözümlenir. CLI ve RPC
yalnızca çevrimiçi olduğu doğrulanan uygulamalar için başarı bildirir; yeniden denemeden
önce başarısız olan veya devam eden bir başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanı pnpm kancasını ve dağıtım kilit dosyasını hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir; `--reuse-only <digest>` doğrulanmış bir derlemeyi yeniden derlemeden tekrar kullanır |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, durdurulmuş bir yerel çalışma ağacını incelenen altyapı üzerinde başlatır ve izlemeye devam eder. Tek seferlik çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>] [--explain]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir yığın için SDK çıktılarını ve mevcut sahip nesillerini kayıtlı yenileme makbuzlarıyla karşılaştırır. `--explain`, sahiple iletişime geçmeden (`admission: "not-checked"`) yerel kayıt defteri meta verileri, checkout revizyonu/ağacı, kilit dosyası/girdiler, çözümlenen SDK sürümleri ve `previous.identity` (`device-changed-without-uuid`; yeni macOS makbuzları APFS birim UUID + inode bağlar) için çevrimdışı bir tanılama çalıştırır. Genel `--json` seçeneğini destekler. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | Değişmemiş kabul edilmiş bir kayıt defteri SDK'sı üzerinde diğer yığınlara dokunmadan tek bir yeni `preserve` başlatmasını (veya bildirilen `staticCheckoutFiles` ile sınırlı bir değişikliği) onaylar. |
| `omnitron sdk prepare [checkout] --check` | Sonraki geliştirme seçiminin bir kurtarma anlık görüntüsüne ihtiyaç duyup duymadığını öğrenir. Tüketiciler hizmet verirken bunu saklamak için `--check` seçeneğini kaldırın. |
| `omnitron sdk reconcile --stack <name> --check` | Kayıtlı bir SDK başlatmasını sahibe göre inceler. Onaylanmış bir başlatmayı doğrulamak için `--check` seçeneğini kaldırın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuş durumdayken mevcut dosyaları inceler. `--review <digest>` incelenen durumu kabul eder ve önceki belirsiz denemeyi geçmişte tutar. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | Açık geri alma yapıtlarıyla incelenmiş bir dondurulmuş kayıt defteri SDK geçişini geri yükler veya hazırlar (farklı bir pnpm sürümünü sabitleyen eş yerel bir projeyi incelerken `OMNITRON_SDK_INSPECTION_PNPM` değişkenini mutlak bir pnpm ikili dosyasına ayarlayın) |
| `omnitron sdk vendored` | İşlenmiş (committed) SDK arşivlerini geri yükler ve kilit dosyası bütünlüğünü, kurulu dosyaları ve geçişli paketleri doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan saklanan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` seçeneğini kabul eder. Geliştirici seçimi makineye yereldir.
İzleyici `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka planda bir
izleyici oluşturmaz. Bu komutu çalışır durumda tutun veya çıktıktan sonra yeniden başlatın.

`recover`, doğrulanmış dosya sahipliğine sahip saklanmış bir geçiş ve durdurulmuş
kaynak uygulamalar gerektirir. `--stack` ile adı verilen yerel yığını da denetler.
Kesintiye uğramış bir derleme veya kurulum öncesinde sahipliği kaydedilmemiş çıktıları
veya ilgisiz düzenlemeleri üzerine yazmayı reddeder. Kurtarma işlemi baytları ve
bağlamaları geri yükler; uygulamaları yeniden başlatmaz veya hazırlıklarını onaylamaz.
Çalışmaya devam etmeden önce `sdk status` çıktısını ve incelenen yığın durumunu kontrol edin.

Omnitron 0.4.9 itibarıyla `sdk status`, mevcut Turbo derleme girdilerini,
yerel Node üreticisini ve çıktı özetlerini (digest) de doğrular. Yalnızca kayıtlı
derleme kontrol noktasıyla eşleştiklerinde güncel bir derleme bildirir. Değişen
kaynaklar veya bağımlılıklar, tamamlanmamış bir derleme ya da daha eski bir kontrol
noktası yeniden derleme için `sdk dev` gerektirir; inceleme işlemi hiçbir zaman
kurulum, derleme veya uygulama yeniden başlatması yapmaz.

Doğrulanmış bir kayıt defteri SDK kurulumu çalıştıran bir yığın için `sdk status --stack`,
kabul edilmiş bir `local-sync` çalışma zamanı güncellemeleri zinciri tarafından üretilen
yeni uygulama nesillerini de doğrular (bağlı bir `registeredPath` fiziksel `root`
dizinine çözümlendiğinde ve hizmet veren nesiller, sahip kimliği, saklanan durdurma
kimliği ve envanter hazırlama, kabul etme, geri yükleme ve onaylama aşamaları boyunca
eşleştiğinde `runtime update prepare` tarafından eklenen salt okunur `registrySdk` temel
çizgisini kullanarak). `registrySdk` yalnızca `sdk status --stack` için temel kanıttır —
kurulum makbuzlarını hiçbir zaman değiştirmez veya SDK seçimi, kurtarma, mutabakat
ya da geçiş için yetki vermez; ayrıca iptal edilmiş bir plan, geri alma, düz
durdurma/başlatma, `preservationRenewal` veya değiştirilmiş bir checkout tarafından
düzenlenemez. SDK saklama sırasında ilerleme satırları, tamamlanan normal dosyaları,
sembolik bağlantıları ve mantıksal MiB değerini en fazla 2 saniyede bir (ve `verify`
aşamasında bir kez) bildirir.

SDK izleme, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9 itibarıyla izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini izler; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreteçler ve paylaşılan yapılandırma dahil olmak üzere derleme girdilerini Turbo içinde bildirin. Desteklenmeyen veya sınırlandırılmamış izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler sonrasında işlenir. Üretilen çıktılar ve kurulu bağımlılıklar yeniden derleme döngüsünü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

Bir *proje*, birçok adlandırılmış yığına sahip tek bir depodur. Depoyu bir kez
kaydedin; alt dizin yapılandırmaları bu sahibe yığınlar sağlar. Bileşim ve
güvenli birleştirme için bkz. [projeler ve yığınlar](./projects.md).

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu bir kez kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Her kaynak yığını içe aktarır; isteğe bağlı `--registration` daha eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | İçe aktarılan bir kaynağı uygulamaları yeniden başlatmadan tek başına bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıklar ve kapsam uyarıları; genel `--json` seçeneğini destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini (bootstrap) tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Yığın yönetimi {#stack-management}

*Yığın* (*stack*), bir proje içinde adlandırılmış bir ortamdır (tipik
değerler: `dev`, `staging`, `prod`). Yığınlar, dağıtımları ve
altyapıyı projedeki uygulamaların bir alt kümesiyle sınırlandırır.

| Komut | Etki |
| ------- | ------ |
| `omnitron stack list [-p project]` (`stacks list` takma adı) | Tüm projelerdeki tüm yığınlar (`-p, --project` ile filtreleyin) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir yığın oluşturun (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir yığını silin |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığın içindeki uygulama bazlı durum (ve isteğe bağlı uzak dağıtım onay beklemesi) |
| `omnitron stack progress <project> [stack]` | Yığın, düğüm ve uygulama başına işlem kimliği ve varsa sürüm kimliği dahil en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesi salt okunur ön koşul denetimleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı (`--checkout-restart`, checkout ağ geçidi yeniden başlatma kurtarmasından önceki bir yerel arka ucu köprüler). Uygulamaları bulundukları gibi durdurulmuş veya çalışır durumda bırakır. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | Korunan konteynerlere sahip çalışan bir yerel çalışma ağacı yığınında [yerel ağ geçidi Lua yeniden yüklemesinin](#reload-local-gateway) yönetici önizlemesi veya onayı (`--revalidate`, bir Docker yeniden başlatmasından sonra denetler). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [Uygulamaları başlatmadan soğuk bir başlatmanın ardından yerel ağ geçidi değişikliğini inceleyin.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | Yapılandırılmış depodan eksik bir sürümü getirin, hedef kabulünü denetleyin ve arşivleri yerel veya uzak bir yığında hazırlayın |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | Yığını başlatın. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. `--infrastructure preserve` ile `--add-application` / `--return-expansion` tek bir uygulama genişletmesini uygular veya geri alır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel yığını kayıtlı kaynağından başlatın ve sürüm seçimini temizleyin. Yalnızca sürüm yığınları bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme durdurmasında düğümlerdeki tutulan sürümü sürdürün. Kısmi ve onaylanmamış sonuçlar sıfır olmayan çıkış koduyla sonlanır. `--json` çıktısında her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run` ile her hedefi inceleyin. Varsayılan davranış uygulamaları ve konteynerleri durdurur, birimleri korur. Konteynerleri ve sahipliği koruyarak yalnızca uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını gösterin (konteynerler, portlar) |

Yalnızca uygulamaları kapsayan bir bakım durdurması, otomatik uygulama sürdürmeyi de
devre dışı bırakır ve seçili sürümü korur. Bir arka uç veya sahip yeniden başlatması
uygulamayı yeniden başlatmaz; açık bir `stack start` komutu kullanın. Her iki durdurma modu
da aynı izinleri, incelemeyi, yürütme çitini ve düğüm başına alındıları paylaşır. Korumayı
onaylayamayan eski bir uzak düğüm, yıkıcı bir geri dönüş almak yerine hazırlığı engeller.
Bkz. [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatmasından sonra {#revalidate-local}

Aynı konteynerler yeniden sağlıklı hale gelmiş ancak gözlemlenen nesil
değişmişse, bir yönetici çalışan arka uç üzerindeki kanıtları inceleyebilir.
Bunun için altyapısına sahip kayıtlı bir yerel yığın, korunan bir tahsis
ve mevcut bir koruma başlatma onayı gerekir.

```bash
omnitron --json stack revalidate sample dev
```

Önizlemedeki projeyi, yığını, konteyner kimliklerini ve değişiklikleri karşılaştırın.
Onaylayıp onaylamamaya karar vermeden önce `data.launch` alanını inceleyin.

| Ne değişti? | `data.launch` | Onayın etkisi |
| --- | --- | --- |
| Onay hâlâ eşleşiyor | `unchanged` | Kaydedilmiş başlatma onayı geçerliliğini korur. |
| Yalnızca yerel gözlem farklı | `renew` | Omnitron, bu gözlemi kullanarak onayı yeniler. |
| Önceki başlatma yeni kanıtlardan yeniden üretilemiyor | `separate-review-required` | İzleme yeni gözlemi alır. Kaydedilmiş başlatma değişmeden kalır. |

Başlatma işleminin kendi incelemesine ihtiyacı varsa
`omnitron stack start sample dev --infrastructure preserve --dry-run` ile inceleyin.

Onaylamak için tam `data.digest` değerini
`omnitron stack revalidate sample dev --review <digest>` komutuna geçirin. Bu komut
konteynerleri yeniden inceler. Değiştirilmiş bir konteyner veya değişmiş sahip, yapılandırma
ya da ingress bağlaması onayı engeller. Hiçbir adım uygulamaları başlatmaz,
konteyner sağlamaz, sürüm seçmez veya veritabanı geçişlerini çalıştırmaz.

### Yerel bir ağ geçidi Lua modülünü yeniden yükleme {#reload-local-gateway}

Korunan bir ağ geçidi konteynerine sahip, çalışan ve bağımsız olarak sahiplenilen
bir yerel çalışma ağacı yığınında yönetici; uygulamaları durdurmadan veya konteyneri
değiştirmeden, iki farklı 40 karakterlik Git commit'i arasında değişmiş mevcut tek bir
`lua/*.lua` dosyasını (`0644` modu) inceleyip yeniden yükleyebilir.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

Önizleme her iki commit'i de yerel Git nesnelerinden okur; HEAD, Git indeksi ve
canlı bağlanmış dosyaların `--to` ile eşleştiğini doğrular; dört salt okunur
ağ geçidi bağlamasını (`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)
geçerler ve 64 karakterlik bir SHA-256 `digest` ile birlikte `operation: "reload"`
(veya daha önce onaylanmış bir yeniden yükleme yalnızca izleyici mutabakatı bekliyorsa
`"adopt"`) döndürür. `--review <digest>` ile onaylayın:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

Yeniden yükleme, OpenResty yapılandırmasını test eder,
`~/.omnitron/gateway-reloads/<container-id>/checkout.json` altına özel bir niyet alındısı kaydeder,
bir `HUP` sinyali gönderir, aynı ana süreç altında yeni çalışanların yerini almasını bekler
ve kaydedilmiş başlatma onayını yalnızca `launch` değeri `renew` olduğunda yeniler.
Onay sırasında RPC alındısı kaybolursa CLI `outcome: "unknown"` ile sıfır olmayan
bir çıkış koduyla sonlanır ve otomatik olarak yeniden denemez; başka bir işlem yapmadan
önce yığını ve önizlemeyi yeniden inceleyin.

Devre dışı bırakılmış bir yerel yığın için, mevcut tamamlanmış `--keep-infrastructure` durdurmasıyla birlikte `--retained-stop <uuid>` kullanın (etkin bir altyapı izleyicisinin çalışmadığı soğuk bir ağ geçidi durdurması, `stack stop --keep-infrastructure --dry-run` içinde `coldGateway: true` değerini ayarlar ve bağımsız envanter onayının yanı sıra `retainedGatewaySha256` değerini kaydeden açık bir `--review <digest>` gerektirir). `--revalidate` ve `--retained-stop` birbirini dışlar ve `--retained-stop` küçük harfli bir v4 UUID olmalıdır. Korunan her konteyner kimliğini, başlangıç zamanını ve Lua karmasını denetleyin. `--review <digest>` eklerken aynı commit'leri ve durdurma UUID'sini koruyun. Önizleme ve onay `savedStart: null` ile `launch: "separate-review-required"` raporlar. Uygulamalar durdurulmuş olarak kalır. Ağ geçidi alındısı bir SDK, yedekleme veya veritabanı geçişi için yetki vermez.

### Korunan altyapıyla yeniden başlatma {#restart-with-preserved-infrastructure}

Tutulan bir sürüm için, yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

İncelenen durdurmadan sonra, söz konusu başlatma için döndürülen özeti kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması, sürüm kabulünü ve yerel altyapı kanıtlarını yeniden denetler.
Sağlama, kurulum, geçişler, statik yüklemeler ve ortam hazırlığını atlar;
bir uyuşmazlık başlatmayı reddeder. Bir çalışma zamanı veya kurulu yol değişikliği
önceki özeti geçersiz kılabilir ve yeni bir inceleme gerektirebilir.

`stack stop --keep-infrastructure` koruma ilkesini kalıcı olarak seçer. Düz bir
başlatma veya otomatik başlatma bunu sessizce mutabakatla değiştiremez. Açık
`--infrastructure reconcile`, ayrı olarak incelenen bir sağlama, kurulum ve
geçiş işlemidir. Sorumluluk sınırı için bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console içinde **Stacks → Diagnose** altında görünür. JSON çıktısı
`checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred`
kapsamını içerir. Çıkış kodu `0`, ön koşul denetimlerinin planlanan oluşturma/indirmelerle
birlikte geçmiş olabileceğini; `1`, engelleyicilerin bulunduğunu; `2`, kanıtların eksik olduğunu
veya isteğin başarısız olduğunu gösterir. Başarılı bir ön koşul denetimi veritabanı geçişlerini
veya uygulama başlatmasını belgelemez. Herhangi bir sağlama veya geçiş yapılmaz.

Yerel Docker denetimleri; bildirilen konteyner sahipliğini, belirtim değişikliklerini,
sağlığı, imaj ve adlandırılmış birim kullanılabilirliğini, bağlama noktalarını ve ana makine port çakışmalarını içerir.
Uzak hedef ana makine denetimleri açıkça eksik kalır; `infra inspect` ve
`node check` tamamlayıcı kanıtlar sağlar. Proje yapılandırması, arka plan programının
yüklü yapılandırmasıdır; proje yapılandırma dosyalarını düzenledikten sonra yeniden yükleyin.

### Durdurulmuş bir yığını incelenmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Neyi belirler |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Yetkili derleme makinesinde taşınabilir dağıtım bildirimlerini yakalar. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana makine yapılandırmasını ve birim özetlerini okur. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu özel bir yapılandırmayı doğrular ve Linux alıcısında kısa ömürlü pasif bir kuruluma yetki verir. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini kullanarak incelenmiş ana makine yapılandırmalarını kurar. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış parmak izlerini kullanarak verilen Monero ana ağ alt adreslerini bir cüzdana karşı denetler. |
| `omnitron stack select-placement <project> <stack> [--from-node <id>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | Durdurulmuş bir yığının sürümünü ve alıcısını inceler. Döndürülen özeti `--review` parametresine geçirmek bu yerleşimi kaydeder (onaylamak, `stack confirm-start --journal-run <ids...>` ile başlatır). |

Bir yerleşim kararı hedefi belirler. Başlatmadan sonra çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch` tek bir uygulama için kaynak gözlemini yönetir. Kaydını incelemek için `omnitron watch status <app>` (varsa `Source build <state> · attempt <N> · accepted <N|none>` çıktısını verir), süreç çalışırken gözlemi bekletmek için `omnitron watch suspend <app>` ve gelecekteki değişiklikler için bu kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` komutunu kullanın.

Bu komutlar bir `[app]` argümanı kabul eder. Uygulama belirtilmezse yönetilen **tüm** uygulamalar üzerinde çalışırlar.

`start`, `stop` ve `restart` yalnızca metin çıktısı üretir ve bir eylemi başlatmadan önce `--json` ile `OMNITRON_OUTPUT=json` seçeneklerini reddeder. Ortaya çıkan uygulama durumunu yapılandırılmış olarak gözlemlemek için `omnitron list --json` kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron start [app]` | Adı belirtilen bir uygulamayı çalışan arka plan servisi (daemon) üzerinden başlatır. Filo genelinde bir başlatma, durmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçilen uygulamaları durdurur. Zorla durdurma istemek için `--force` parametresini verin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Adı belirtilen bir bootstrap uygulaması için denetlenen alt süreçleri sıralı olarak yeniden yükler; ilk alt süreç hatasında, kimlik değişikliğinde veya 30 saniyelik sağlık zaman aşımında durur. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam yeniden başlatma çağırır. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam bir uygulama adı kullanın. Mevcut bir uygulama, proje yeniden yüklemesinden sonra da dahil olmak üzere kayıtlı başlatma tanımını kullanır. İki stack tarafından paylaşılan kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tanıtıcı (handle) eksik olduğunda, start ve restart eşleşen proje ve stack'ten gelen bir bildirimi kabul eder. Adı belirtilen bir başlatma daemon'a ulaşamazsa hata ile çıkar. Daemon'ı `omnitron up` ile başlatmak, yapılandırılmış stack'lerini de başlatabilir. Yönetilen her uygulamayı hedeflemek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. Kullanılamayan daemon mesajı veya kopan bir bağlantı sonrasında körü körüne yeniden denemek yerine, gözlemlenen uygulama durumunu her zaman `omnitron list --json` ile doğrulayın. Daemon'ı açıkça kapatmak için `omnitron down` kullanın.

Adı belirtilen bir `stop` mevcut süreç grubunu kontrol eder; etkin bir stack'te kalıcı bir uygulama hariç tutması **kaydetmez**. Sonraki bir stack başlatması veya açılış kurtarması bu uygulamayı yeniden başlatabilir. Başarılı bir durdurma alındısını, bir portun veya iş yükü kimliğinin yeni bir kurulum için kullanılabilir kalacağının garantisi olarak kullanmayın. `stack stop`, **tüm stack** için kalıcı niyet kaydeder; kardeş uygulamalar etkin kalırken tek bir uygulamayı hariç tutmanın yerini tutmaz. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) daha alt seviye bir yalıtım bariyeri sağlar, ancak herkese açık uygulama bazlı yaşam döngüsü henüz bu garantiyi sunmamaktadır.

## Bilgi {#information}

| Komut | Etki |
| ------- | ------ |
| `omnitron list` (`ls` takma adıyla) | Uygulama başına bir satır, ardından her topoloji süreci için bir satır |
| `omnitron status` | Daemon genelinde özet (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenmiş ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç yapılandırması yazar. Mevcut bir yapılandırmanın üzerine yazmak için onay veya açıkça `--force` gerekir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için çerçeve (framework) bildirimlerini ve yapılandırmayı önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve stack yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` durumuyla çıkar. Etkileşimsiz değiştirme için `--force` gerekir. Omnitron 0.4.15 sürümünden itibaren `--automation`, `--database` ve `--service` seçenekleri yeni bir [proje başlangıcı](./projects.md#choose-a-project) için bağımsız yetenekleri seçer. Mevcut çalışma alanları için [kayıt kılavuzunu](./projects.md#bring-an-existing-project) izleyin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır, uygulamanın süreç topolojisindeki bir girdiyi temsil eder ve sütunlarından ikisi tek bir sayının ifade edemeyeceği bilgileri aktarır.

Bir havuz girdisi — `instances > 1` bildiren bir girdi — birden fazla süreç çalıştırır ve satır bunlardan birinin PID değerini yazdırır; bu nedenle canlı çalışan (worker) sayısını da gösterir: `transform (worker) ×2`. Bu sayı topolojinin bildirdiği değerden saptığında sarı renkte `×1/2` olarak gösterilir; `doctor` aynı sapmayı bir bulgu olarak raporlar.

`RST`, o satırın yeniden başlatmalarını sayan bir mekanizma olmadığında `0` değil `-` gösterir. Denetleyici (supervisor) her alt süreç için bir yeniden başlatma sayısı tutar ve bir havuz denetleyici alt süreci değildir; bu nedenle bir havuz satırı için doğru yanıt, bunun izlenmediğidir. `0` değeri, "hiç yeniden başlatılmadı" ile "sayılmadı" durumlarının aynı görünmesine yol açardı.

`UPTIME`, uygulamanın değil, satırın PID değerini yazdırdığı sürecin çalışma süresidir. Bir haftadır ayakta olan bir uygulamanın altında bir saat önce yeniden başlatılmış bir alt süreç bir saat olarak görünür.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Bu komut, Console **System** ile aynı sınırlandırılmış toplayıcıları kullanır. Adı belirtilen bir düğüm, kimliği doğrulanmış ağ örgüsü (mesh) üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, tamlığı ve tam anlık görüntüyü içerir. Toplayıcı bazındaki hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; kullanılamayan, bayat veya kısmi bir okumayı ya da ana bilgisayar saatinin çok ileride olmasını gösterir. JSON yine de başarılı olan tüm ölçümleri içerir.

Bir stack başlatma işlemi de sonucunu JSON formatında sunar. `outcome: "confirmed"` değeri; çalışan bir stack, raporlanan her uygulamanın çevrimiçi olmasını ve eksik altyapı ya da düğüm olmamasını gerektirir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce stack'i ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Yerleşik mod (resident mode), bağımsız sahip (owner) ve arka uç koruyucu (guardian) servisleri kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip arızası sınırları için [arka uç değişimi](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri (log) takip edin. Daemon'ın kendi günlüğünü okumak için `[app]` parametresini atlayın.

| Seçenek | Etki |
| ------ | ------ |
| `-f, --follow` | Yeni kayıtları canlı olarak akıtır |
| `-n, --lines <N>` | Son N kaydı gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için asgari önem düzeyi. Tam eşleşme için `unknown` veya uygulama tarafından tanımlanmış bir düzey kullanın. |
| `-g, --grep <pattern>` | Mesaj düzenli ifadesine (regex) göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışı olduğunda otomatik geri dönüş) |
| `--node <name-or-id>` | Kayıtlı bir uzak düğümden çoğaltılmış kayıtları okur; asla yerel dosyalara geri dönmez |

Üretim ortamı tanılamaları için tam uygulama tanıtıcısını (handle) kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik (ID) ön ekini çözümler ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file` birbirini dışlar. Yerel makine için `--node` seçeneğini atlayın. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Süreç bazında canlı durumu, CPU'yu, RSS belleğini ve yeniden başlatma sayılarını gösteren etkileşimli terminal panosu. Çıkmak için `q` tuşuna basın; `--json` seçeneğini reddeder.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden elde edilen bileşik daemon ve uygulama sağlık raporu. Tam daemon özeti için `[app]` parametresini atlayın; `--json` destekler ve genel durum bozulmuş (degraded) veya sağlıksız (unhealthy) olduğunda sıfırdan farklı bir çıkış koduyla sonlanır.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Mevcut CPU, bellek, gecikme, RPC sayaçları ve metrik depolama doğrulamasının (`storage.status`) anlık görüntüsü. `--json` destekler.

| Seçenek | Etki |
| --- | --- |
| `--local-postgres-waits` | Yerel kontrol düzlemi PostgreSQL profilini kullanarak toplu beklemeleri, tablo sayaçlarını, tüm veritabanı için `databaseBytes` değerini, ilişki boyutlarını (`metrics_samples`, `logs`, `sync_ingested`) ve `metrics_samples` indeks boyutlarını/taramalarını inceler |

### `omnitron telemetry reset` {#telemetry-reset}

Yöneticiler metrikleri ve operasyonel günlükleri CLI veya Console üzerinden ayrı ayrı sıfırlayabilir.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

Yöneticiler seçilen geçmişin boyutunu `--dry-run` (varsayılan) ile önizleyebilir. `--scope` seçeneği `metrics`, `logs` veya `both` değerlerini kabul eder. `--review` ve `--receipt` küçük harfli bir v4 UUID gerektirir ve birbirleriyle ya da `--dry-run` ile birlikte kullanılamaz; yinelenen `--scope`, `--review` veya `--receipt` bayrakları ve fazladan konumsal argümanlar reddedilir. Sıfırlama işlemi, denetleyicinin PostgreSQL veritabanındaki (`public.metrics_samples` ve/veya `public.logs`) tüm uygulamalar için bu geçmişi, senkronize edilmiş kopyalar dahil olmak üzere kalıcı olarak siler. Denetim kayıtları, senkronizasyon alındıları, günlük dosyaları, yedekler ve uzak veritabanları bozulmadan kalır. Kuyruğa alınmış veya yeni kayıtlar sıfırlamadan sonra görünebilir.

İki dakika içinde aynı oturum ve kapsamda `--review <uuid>` ile bir kez onaylayın. Başlatma öncesi doğrulama hataları `outcome: "not-started"` raporlar. Onay yanıtı kaybolursa CLI `1` durumuyla çıkar ve `{ scope, outcome: "unknown", receiptCommand }` döndürür; sıfırlamayı tekrarlamak yerine aynı kapsamla `--receipt <uuid>` seçeneğini inceleyin.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulama tarafından bildirilen sağlığı, beyan edilen hazırlık durumunu (readiness) ve HTTP/TCP erişilebilirliğini denetler. Canlı bir süreç veya HTTP 200 yanıtı, başarısız olmuş bir uygulama denetimini geçersiz kılamaz. Uygulama adı verilmezse her yerel uygulamayı ve bildirilen stack altyapısını kapsar.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` komutunu kullanın. Herhangi bir denetim bozulmuş veya sağlıksız olduğunda hem insan okunabilir hem de JSON modları 1 çıkış koduyla sonlanır; JSON çıktısı tekil denetimleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Kayıt defterinde henüz izlenmeyen Omnitron yönetimli süreçleri ve konteynerleri ortaya çıkarmak için `OmnitronDiscovery.scanAll` üzerinden yerel Docker konteynerlerini ve kayıtlı SSH ana bilgisayarlarını tarar. Mevcut bir filoyu devralırken kullanışlıdır.

## Ölçeklendirme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında bildirilen bir süreç havuzunu yeniden boyutlandırır. Süreç adı zorunludur; klasik uygulamalar ve tekil (singleton) süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tam sayı (safe integer) olmalıdır. Sabit bir havuz 1'den yapılandırılmış `maxInstances` değerine kadar (bir maksimum yapılandırılmadığında bildirilen boyut) kabul eder. Otomatik bir havuz bildirilen başlangıç boyutunu minimum olarak korur ve yapılandırılmış maksimumu ya da belirtilmemişse başlangıç boyutunun dört katını kullanır.

Bu işlem yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını yeniden yazmaz; yeniden başlatma bildirilen boyutu geri yükler ve otomatik ölçeklendirme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını raporlar. Ajanlar için `omnitron --json scale <app> <count> --process <name>` isteği, gözlemi ve `lifetime: "until-restart"` değerini döndürür. İletilen bir istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa, yeniden denemeden önce bu havuzu inceleyin.

Sahip (owner), `processPoolResize@1` yeteneğini duyurmalıdır. Daha eski bir sahip, uygulamayı değiştirmeden isteği reddeder. Yalnızca arka ucu güncellemek bu yeteneği çalışan bir sahibe eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulum üzerinde tek bir tarama yaparak sorunları, bunları tanımlayan
kanıtlarla ve çözen komutla birlikte raporlar.

Veritabanını daemon üzerinden değil doğrudan okur; çünkü şeması kaybolmuş
bir daemon bile RPC çağrılarına sorunsuz yanıt vermeye devam eder.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar;
dolayısıyla bu tablo çıktının kullandığı listenin aynısıdır:

| Alan | Neye bakar |
| ---- | ---------- |
| `daemon` | Yanıt verip vermediği, ne kadar hızlı olduğu, yakın zamanda yeniden başlatılıp başlatılmadığı, metrikleri toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ve alt süreçleri ile talep ettikleri portlara karşılık yanıt verdikleri portlar |
| `disk` | Örnek dosya sistemindeki boş alan ve Linux RAID veya NVMe sağlığı. [Bir depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerleri, yerel yoklama güncelliği (`infra.health-probe`), depolama/MinIO kapasite marjları (`infra.minio-capacity`, `infra.storage-reserve`, `infra.volume-capacity`, `infra.volume-comparison`), yayınlanan portları ve yığından ayrılmış konteynerler |
| `db` | Erişilebilirlik, daemon'ın ihtiyaç duyduğu tablolar, bekleyen migrasyonlar ve `public.logs` ile `public.metrics_samples` üzerindeki tablo boyutu/şişmesi (en eski satırın yaşı ve `omnitron telemetry reset --scope <metrics\|logs> --dry-run` ile önizleme yapma yönergesi dahil) |
| `build` | Derleme çıktısından daha yeni kaynaklar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski bir daemon |
| `webapp` | Konsolun sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşmadığı |
| `logs` | Günün hatalarına tek bir mesajın baskın çıkması; tek bir mesaj baskın değilken tekrarların baskın olması; iki kez saklanan satırlar; sınırsız biçimde yeniden denenen bir işlem |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek olan etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek ölçümünün ulaşıp ulaşmadığı |
| `project` | Kayıtlı her projenin daemon yerine doğrudan dosyadan okunan yapılandırması |
| `auth` | Hangi RPC yöntemlerinin kimlik bilgisi olmadan yanıt verdiği ve daemon'a bu ana makine dışından erişilip erişilemediği |
| `doctor` | Kendi başına başarısız olan bir denetim; böylece hiçbir boşluk sessiz kalmaz |

| Seçenek | Etki |
| ------- | ---- |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |
| `--volumes-only` | Bağlı birimleri isteğe bağlı olarak inceler (soket parmak izi, aygıt ve dosya sistemi kimliğine göre gruplanır, `capacityVaries` durumunu algılar) |
| `--compare-volumes <file>` | Mevcut bağlı birim gözlemlerini kaydedilmiş bir `--volumes-only` JSON anlık görüntüsüyle karşılaştırır |

Herhangi bir bulgunun önem derecesi `error` olduğunda çıkış kodu `1` olur;
bu sayede bir CI kapısı olarak kullanılabilir.

**"Sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir denetim,
çalışıp hiçbir şey bulamayan bir denetimden ayrı olarak raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı beraberinde beş denetimi, yanıt vermeyen bir
daemon ise yedi denetimi devre dışı bırakır. Bu bölüm olmasaydı, sessiz
bir boşluk ile temiz bir sonuç aynı şekilde yazdırılır ve bir operatörü
zıt yönlere yönlendirirdi.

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

`ok` "hiçbir şey bulunamadı", `complete` ise "her şeye bakıldı" anlamına
gelir. Yalnızca `ok` değerini okuyan bir kapı, sağlıklı bir kurulumu
incelenmemiş bir kurulumdan ayırt edemez.

Bulgular kararlı bir `id` taşır — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` vb. Bir `skipped` girdisi, denetiminin
raporlayacağı kimliği veya birden fazla bulgu bildiren bir denetim söz
konusuysa `prefix.*` biçiminde ön eki belirtir.

`project.config-unloadable` bulgusunu ihtiyaç duymadan önce bilmekte
yarar vardır: daemon, yükleyemediği bir yapılandırmayla uygulamasız
şekilde başlamak yerine başlamayı reddeder; dolayısıyla bu bulgu, o
projenin dizininde başarısız olan bir `omnitron up` komutunun size
söyleyeceği şeyin aynısıdır. Denetim, daemon'a sormak yerine dosyaları
doğrudan okur; çünkü saatler önce yüklediği bir yapılandırmayı tutan bir
daemon, dosyanın o zamandan beri düzenlenip düzenlenmediğini bilemez.

### `omnitron storage roots` {#omnitron-storage-roots}

İsteğe bağlı denetleyici depolama toplu ayırmaları için örneğe yerel
dosya sistemi kimliklerini (`device` + `inode`) önizleyin veya kaydedin
(`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT` ve
`OMNITRON_STORAGE_SCRATCH_ROOT` üzerinden beslenebilir):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

Doğrudan yerel ana makineyi hedeflemek için `--native` ekleyin. Bkz.
[Depolama kökleri ve toplu ayırmalar](./infrastructure.md#storage-roots-and-batch-reservations).

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derinlemesine tanılama — sunulan servisler, bellek
dağılımı, bekleyen istekler.

| Seçenek | Etki |
| ------- | ---- |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafiğini oluşturur |
| `--format <mermaid|dot|json>` | Grafik biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafiği tek bir belirteç ve onun kapanışıyla sınırlar |
| `--direction <ancestors|descendants|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulama üzerinde bir RPC yöntemi çağırın:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON gibi göründüğünde JSON olarak, aksi halde dize olarak
ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulama için çözümlenmiş ortam değişkenlerini (proje, yığın ve
uygulama bazlı geçersiz kılmalar birleştirildikten sonra) varsayılan
olarak gizli değerler sansürlenmiş şekilde gösterir. `--json` seçeneğini
destekler.

| Seçenek | Etki |
| --- | --- |
| `--reveal` | Gizli değerleri açık metin olarak gösterir (yalnızca `admin`; `OmnitronDaemon.revealEnv` çağrısı yapar ve denetim izine bir kayıt ekler) |

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç denetimlerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ----- | ---- |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Bir uzak düğüm kaydeder (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı kaldırır |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias\|uuid> [--health]` | Çalışan rolleri, sahip gözlemlerini ve uygulama süreçlerini takma ad veya tam kayıtlı düğüm UUID'si ile inceler (sınırlı hata kodlarıyla birlikte güncel daemon/uygulama sağlığını dahil etmek için `--health` geçirin) |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde toplama yapar.

| Komut | Etki |
| ----- | ---- |
| `omnitron fleet status` | Filo genelindeki durum |
| `omnitron fleet health` | Filo genelindeki sağlık durumu |
| `omnitron fleet metrics` | Filo genelinde toplanmış metrikler |
| `omnitron fleet list` | Filo üyelerini nabız güncelliği ve etkin yerleştirme kilidi revizyonlarıyla listeler |
| `omnitron fleet drain <member-id> [--apply]` | Tam uç nokta yerleştirme kilidini önizler (varsayılan) veya uygular; çalışan süreçler açık kalır |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | Üyenin güncel bir nabzı (`<= 30s`) ve eşleşen bir revizyonu olduğunda yerleştirme kilidini önizler veya kaldırır |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | Çevrimdışı bir üye üzerindeki yerleştirme kilidini önizler veya kaldırır ve üyeyi çevrimdışı olarak işaretler (`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | Daha önce yayınlanmış yerel bir statik varlık havuzunu sabitlenmiş istek ve alındı baytlarına göre doğrular |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | İş yüklerini durdurmadan doğrudan bir Linux sistem geçişini gözlemler |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Bir Linux sistem geçişini yürütür veya inceler (`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `status`) |

Kayıtlı bir Linux sistemi için [dağıtım ve geçiş](./cluster.md#linux-system-delivery) bölümünü izleyin.
Uygulama varlıkları için bkz. [ağ geçidi hazırlama ve yayınlama](./releases.md#prepare-gateway).

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ----- | ---- |
| `omnitron cluster status` | Onaylanmış yetki, neden, kiralama güncelliği, epoch ve alıcı kısıtlı işlemler. `--json` seçeneğini destekler |
| `omnitron cluster step-down` | Yönetici olarak mevcut kiralamayı serbest bırakır |

Küme işlemleri için daemon yapılandırmasında `cluster.enabled: true`
ayarının etkin olması gerekir.

## Gizli Bilgiler (durağan halde şifreli) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ----- | ---- |
| `omnitron secret set <key>` | Gizli terminal girdisi veya stdin kullanarak bir gizli bilgi depolar |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girdisi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli bilgiyi okur |
| `omnitron secret list` | Tüm anahtarları listeler (değerler gizlidir) |
| `omnitron secret delete <key>` | Bir gizli bilgiyi siler |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [Sınırlı JSON-RPC sağlık denetimleri](./infrastructure.md#bounded-jsonrpc-probes) için tek bir kasa JSON gizli bilgisinden `{ "user", "password" }` `$OMNITRON_HOME/probe-netrc/<name>/health.netrc` dosyasını (`0700` içinde `0600`) atomik olarak oluşturur veya döndürür |

`secret sync-probe-netrc` seçili etkin yerel denetleyiciye bağlanır, tek
bir kasa okuması yapar, `<name>` (`^[a-z0-9][a-z0-9_-]{0,62}$`) değerini
ve yazdırılabilir ASCII kimlik bilgisi belirteçlerini doğrular (`user`
içinde `"`, `#`, `\` ve `:` karakterlerini reddeder), eşzamanlı
yazıcıları `0700` izinli bir `.{name}.pending` hazırlık dizini
aracılığıyla sıraya koyar, dosya ve üst dizin üzerinde `fsync` çalıştırır
ve `health.netrc` dosyasını atomik olarak yeniden adlandırarak yerine
koyar. Sembolik bağlantıları, sabit bağlantıları, yönetilmeyen
dosyaları, hatalı dosya modlarını/UID'leri veya 4096 bayttan büyük
boyutları reddeder; yarıda kesilen bir yazıcı, operatör çıkışı
doğrulayıp hazırlık dizinini temizleyene kadar yeni eşitlemeleri
engelleyen bir `.{name}.pending` bırakır. Dosyayı doğrudan bağlamak
yerine üst dizini konteynere salt okunur olarak bağlayın.

Daemon, SQLite durum deposunda şifreli bir zarf saklar; önceki
`~/.omnitron/secrets.enc` dosyası eski bir geçiş kaynağıdır. Çalışan bir
daemon kasaya yapılan yazma işlemlerinin sahibidir. Reddedilen bir RPC
yazma işlemi hiçbir zaman dosyalarını değiştirmeye geri dönmez.

Değeri terminalde ekrana yazdırılmadan girmek için boş bırakın veya
stdin üzerinden güvenli bir kaynaktan besleyin. Girdi 64 KiB ile
sınırlıdır; sondaki tek bir LF veya CRLF kaldırılır. Boş girdi ve çakışan
konumsal/`--stdin` kaynakları reddedilir. Konumsal değerler uyumluluğunu
korur, ancak kabuk geçmişi ve süreç argümanları bunları açığa
çıkarabileceği için bir uyarı verir. `secret get` değeri kasıtlı olarak
yazdırır; yalnızca bu çıktıyı gerçekten istediğinizde kullanın.

Başvuruları proje yapılandırmasında tutun; örneğin
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Başvurular
değeri hangi uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak
dosyalara, önyüz paketlerine veya komut argümanlarına koymayın. Durağan
halde şifreleme; kasa parolasını, durum yedeklerini ve ana makine hesabını
koruma gereksinimini ortadan kaldırmaz.

Uzak dağıtım, kimlik bilgilerini komut argümanlarına gömmek yerine
çözümlenmiş yapılandırmayı ve migrasyon ortamını Xec'in SSH stdin kanalı
üzerinden gönderir. Mevcut dağıtım kiralaması bu işlemleri kısıtlamaya
devam eder. Düğüm yapılandırması, uygulamaların denetleyiciden bağımsız
olarak yeniden başlayabilmesi için özel dosyalarda (0600)
somutlaştırılır; o ana makinenin bir yöneticisi bunu okuyabilir. Migrasyon
çıktısı ortak tanılama sansürleyicisini kullanır, ancak uygulamalar yine
de gizli değerleri kendileri yazdırmaktan kaçınmalıdır. Başarısız veya
yarıda kesilmiş migrasyonlar otomatik olarak yeniden denenmez: tekrar
çalıştırıp çalıştırmamaya karar vermeden önce kayıt defterini inceleyin.

## Dağıtım {#deployment}

### Proje dağıtımı — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]`, kayıtlı tek adımlı bir dağıtım işlem hattını (`OMNITRON_DEPLOYMENT_TARGET` ile karşılaştırılarak denetlenir — bkz. [Dağıtım makbuzunu doğrulama](./releases.md#deployment-target)) ya da gözden geçirilmiş yerel ve değişmez bir sürüm değiştirmesini yürütür:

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

Oluşturulmuş bir sürümü doğrudan `omnitron stack start <project> <stack> --release <id>` ile de dağıtabilir veya geri alabilirsiniz. Önceki bir sürüme dönmek için önceki kimlikle aynı gözden geçirilmiş iş akışı kullanılır. Yerel bir yığın için bkz. [Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack).

`omnitron deploy app` ve `omnitron rollback`, reddedilmek üzere korunmuş komutlardır: önceki uygulama bazlı yolları ne istenen bir sürümü yükleyebildiği ne de daha eski bir yapıyı geri yükleyebildiği için uygulamaları değiştirmeden sıfır olmayan bir çıkış koduyla sonlanırlar. İlgili RPC mutasyonları da veritabanı veya süreç değişikliklerinden önce isteği reddeder.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapısını dağıtmadan veya başlatmadan derler. Kaynak commit'leri, manifestleri ve kapıları içeren bir sürüm derlemek için `omnitron release build` komutunu kullanın.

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
| ------- | ------ |
| `omnitron infra up` | Tüm altyapı servislerini sağlar ve başlatır |
| `omnitron infra down` | Mevcut tekil yapılandırmanın sahip olduğu konteynerleri kaldırır ve birimlerini (volume) korur. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana bilgisayarı inceler veya kayıtlı bir yığını çözümleyerek yerel konteynerlerini ya da düğüm bazlı uzak gözlemlerini gösterir. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya tek seferlik SQL çalıştırır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçili veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack` ile kayıtlı yığın sahibi (`OmnitronProject`) üzerinden geçişleri inceler (`--dry-run`), uygulamaları `--keep-infrastructure` ile durdurduktan sonra yürütür (`--review` + `--request-id`) veya denetler (`--status`); program bazlı defterlerle hazırlanmış yerel sürüm geçişleri için `--release <id> --ledger <file>` ekleyin. Tekil bir ekosistemde `--stack` olmadan, çalışma alanı `pnpm run migrate` betiklerini bağımlılık sırasıyla çalıştırır. Bkz. [Veritabanı geçişleri](./migrations.md#preview-and-diagnosis). |
| `omnitron infra reset --yes` | Sahip olunan konteynerleri mevcut birimlerini kullanarak yeniden oluşturur. |

Doğrudan altyapı mutasyonları tekil bir kurulum gerektirir. Adlandırılmış yığınlar bildiren projelerde konteynerleri sağlamak veya kaldırmak için proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü aracılığıyla kabul gerektirir. Doğrudan konteyner işlemleri sahipliği doğrular ve kaldırma işleminden önce gözlemlenen Docker kimliğini kullanır.

## İşlem Hatları (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafiğini çevrimdışı doğrular |
| `omnitron pipeline list` | Tüm işlem hatlarını listeler |
| `omnitron pipeline show <id>` | Tek bir tanımı ve mevcut revizyonunu inceler |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturur veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştirir |
| `omnitron pipeline prepare <id> --run-id <uuid> [--params-file <file>]` | Kararlı ve gözden geçirilmiş bir isteği yürütmeden kalıcı olarak kaydeder |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | Hazırlanmış bir isteği bir kez sahiplenir ve başlatır |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | Tamamlanan işi yeniden yürütmeden gözden geçirilmiş bir kontrol noktasından devam eder |
| `omnitron pipeline reconcile <runId>` | Yeni iş dağıtmadan uzak başlatma makbuzlarını inceler |
| `omnitron pipeline run <id> [--params-file <file>]` | Mevcut revizyonu okur ve yürütme için gönderir |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | Adımları, denemeleri, durumu, saklanan çıktıyı ve isteğe bağlı kabuk makbuzu doğrulamasını inceler |
| `omnitron pipeline cancel <runId>` | İptal ister ve sahip olunan yürütmeyi bekler |

Tüm işlem hattı RPC yöntemleri `admin` gerektirir. Parametreler kaynak ikamesi değil, veridir. Başarısız olan, iptal edilen ve kesintiye uğrayan çalıştırmalar sıfır olmayan bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışları için bkz. [Xec otomasyonu](./automation.md).

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Tek bir veritabanını veya argüman verilmediğinde yerel olarak sağlanmış tüm yığın veritabanlarını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Tek bir bucket'ın mevcut nesne içeriklerini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Tek bir yığının onion kimliğini yakalar |
| `omnitron backup full` | Bu ana makinedeki yığın veritabanlarını, tanımlı MinIO bucket'larını, Tor anahtarlarını ve daemon durumunu tarar |
| `omnitron backup list` | Yedekleri kimlik (ID), yığın, hedef ve bucket bilgileriyle listeler |
| `omnitron backup restore <id>` | Kaydedilen özgün kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Tek bir veritabanını, `all` (tüm) veritabanları veya `full` (tam) geçişi zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, son sonuçlarını ve sonraki çalışma zamanlarını gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Tek bir yerel veritabanını yinelenen `all` veya `full` geçişinden hariç tutmak için, zamanlamasının sahibi olan daemon üzerinde bir [zamanlanmış veritabanı hariç tutma kuralı](./configuration.md#scheduled-database-exclusions) yapılandırın. `omnitron backup schedules`, yalnızca manuel yedeklemeye açık olan veritabanlarını belirtir. JSON çıktısı, yüklenen `scheduledDatabaseExclusions` değerini ve her geçişin `excludedDatabases` listesini içerir. Manuel olarak çalıştırılan `omnitron backup create catalog/dev/cache` komutu seçilen veritabanını yine de yakalar.

Kaynak yedeklemeleri için proje ve yığın bilgilerini açıkça belirtin. Uygulama yazıcıları durdurulmuşken korunan altyapı adreslenebilir kalır. Daemon, kapsayıcı sahipliğini doğrular ve değişmez kimliğini kullanır. Arşiv dizini projeyi, yığını ve bucket'ı kaydeder; bir geri yükleme işlemi, başka bir yığın seçmek yerine erişilemeyen bir özgün kaynağı reddeder. Kaynak meta verisi olmayan eski arşivler, tam olarak bir adet uygun yerel hedef gerektirir. Eski nesne arşivleri `storage` bucket'ını ifade eder.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme işlemleri yönetici yetkisi gerektirir. CLI ve Console istemcileri `OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`, `{ project, stack, kind: 'storage-objects', bucket }` veya `{ project, stack, kind: 'tor-keys' }` biçimindeki parametreleri kabul eder.

Bir `full` geçişi, bildirilmemiş bucket envanterleri ve hatalar dahil olmak üzere her hedefi bağımsız olarak raporlar. İsteği alan daemon üzerinde sağlanmış kaynakları kapsar; uzak daemon'larla otomatik olarak iletişime geçmez. MinIO bucket envanteri, yığının bildirdiği `buckets` tanımından gelir. Açık yapıt yakalama işlemi, aynı sağlanan servis üzerindeki başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme ardışık düzeni (pipeline) üzerinden akıtılır. Her işlem özel bir kimlik bilgisi dizinine sahiptir; kimlik bilgileri ana makine komut argümanlarında yer almaz. Bir anlık görüntü yalnızca aktarım ve arşiv doğrulaması tamamlandıktan sonra yayımlanır. Kopyalama sırasında envanterin değişmesi, desteklenmeyen nesne adları ve taşınabilir bir dosya sisteminde çakışan adlar açık bir hataya yol açar.

Bu nesne arşivleri S3 sürüm geçmişini, politikaları, nesne meta verilerini veya etiketleri değil, yalnızca mevcut baytları korur. Tam bir geçiş, servisler arasında atomik bir anlık görüntü değildir. Uygulama tutarlılığı gerektiğinde yazıcıları duraklatın (quiesce). Geri yükleme işlemi arşivlenmiş anahtarların üzerine yazar, diğer anahtarlara dokunmaz ve mevcut bir bucket gerektirir. Geri yükleme kesintiye uğrarsa, yazıcıları yeniden başlatmadan önce hedefi uzlaştırın.

Veritabanı dökümleri, yerel süreç, sıkıştırma, dosya yazma işlemleri ve yayımlama için özel bir hazırlık (staging) dosyası ve tek bir son süre (deadline) kullanır. Döküm veya geri yükleme başına varsayılan veritabanı aktarım bütçesi 30 dakikadır. Bunu [veritabanı yedekleme politikası](./configuration.md#database-backup-policy) bölümünde açıklandığı şekilde her daemon üzerinde yapılandırın. Hedef yalnızca yeni oluşturulur; mevcut bir dosyanın üzerine asla yazılmaz. Başarılı bir yayımlama onaylanmadan önce dosya içerikleri ve kapsayan dizin senkronize edilir. Yayımlama veya dizinleme doğrulanamazsa, tamamlanmış hedef korunur ve hata mesajı dosyayı ve belirsizliği belirtir. İşlemi tekrarlamadan önce bu yolu ve yedekleme dizinini inceleyin.

Tarihsel `.meta.json` kayıtları, yalnızca SQLite dizini aynı kimliği ve meta verileri kalıcı olarak doğruladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt veya başarısız dosya kaldırma işlemi, daha sonra yeniden denenebilmesi için kaynağı korur. Bu mekanizma dizini korur; bir arşivin kendi uygulamasının verilerini geri yükleyebileceğini doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfır olmayan bir CLI çıkış durumu döndürür. Geri yükleme ve zamanlama değişiklikleri pozitif onay gerektirir. Okuma komutları, eksik tanılama verilerini boş bir dizinden ayırt eder ve hiç yedek veya zamanlama bulunmadığında bile kapsanmayan yığınları göstermeye devam eder. Önceden başarısız olmuş bir zamanlanmış geçiş, aksi halde başarılı olan bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında etkin veritabanı aktarım bütçesini ve `databaseFreshness` bilgisini (`source: 'postgres-index'`; envanteri çıkarılmış yerel PostgreSQL veritabanlarını `withinSchedule`, `overdue`, `missing`, `unscheduled`, `excluded`, `unconfirmed` kategorilerine ayırır; ayrıca `omnitron backup list` çıktısında da yer alan `unreachableStacks` ve `inventoryIncomplete` alanlarını içerir) raporlar; `--json` aynı tanılama verilerini döndürür. Süresi dolan bir bütçe başarısız bir işlemdir, hiçbir zaman başarılı bir kısmi yedekleme sayılmaz. PostgreSQL geri yüklemeleri kişisel `psql` başlangıç dosyalarını yoksayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de bir zaman aşımı hedefe uygulanmış ifadeleri geri alır: geri yükleme tek bir işlem (transaction) değildir. Yeniden geri yükleme yapmaya veya başka bir kurtarma yöntemine karar vermeden önce yazıcıları durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin çıkış yapması, kapsayıcı içindeki komutunun durduğunu kanıtlamaz. Ardışık düzen, sonlandırma iddiasında bulunmak yerine çözümlenmemiş temizliği raporlar. Veritabanı bütçesi bu daemon üzerindeki her bir PostgreSQL dökümü veya geri yüklemesi için geçerlidir; S3 aktarımlarının ve Tor arşivlerinin ayrı limitleri vardır. Veritabanı bazında geçersiz kılmalar ve doğrulanmış kapsayıcı içi exec sonlandırması henüz uygulanmamıştır.

### Tek bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.** Bu komutlar mevcut `OmnitronBackups` işlem sözleşmesini dışa açar. Denetleyiciyle (controller) aynı alındıları (receipt) kullanırlar; ayrı bir CLI iş kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations`, tamamlanmamış yedekleme ve geri yükleme girişimlerini listeler. Tam bir UUID verildiğinde, sonlanma geçmişi dahil olmak üzere o girişimi okur. İnceleme salt okunurdur. İptal ve uzlaştırma işlemleri yönetici yetkisi ve incelenen tam revizyon numarasını gerektirir. Eskimiş bir revizyon, daha yenisini alıp eylemi tekrarlamadan başarısız olur.

`reconcile` aynı yürütmeyi gözlemler; hiçbir zaman bir dökümü veya geri yüklemeyi tekrarlamaz. `cancel`, yürütme sahibinden o girişimi durdurmasını ister ve sınırlı bir onay bekler. Başarılı bir uzlaştırma **başarısız** bir yedekleme döndürebilir: bu, bir arşiv oluşturulduğu anlamına değil, durdurulmuş yürütmenin doğrulandığı anlamına gelir. Tamamlanmamış veya bilinmeyen bir sonuç, sıfır olmayan bir çıkış kodu ve JSON hatası içinde tam alındı ile birlikte `BACKUP_OUTCOME_UNCONFIRMED` döndürür. Gözden geçirilmemiş bir girişim kaynak kilidini korur. Her iki komut da eksik bir arşivi geçerli saymaz veya oluşturulması onaylanmamış bir kapsayıcı kimliği uydurmaz.

`982499fb` ile derlenmiş bir arka uçta, süresi dolmuş bir veritabanı aktarımı `BACKUP_DEADLINE_EXCEEDED` kodunu taşır. Harekete geçmeden önce `state` alanını okuyun. `failed` durumundaki bir alındı, yürütmenin sona erdiğini doğrular. `unknown` durumundaki bir alındı ise son sürenin dolduğunu ve yürütmenin hâlâ uzlaştırma gerektirdiğini gösterir. İşlem UUID'si, alındıyı aktarım aşaması ve arşiv bayt sayısı ile birlikte daemon tanılamasına bağlar. Daha önceki derlemelerde, bir alındı yalnızca `BACKUP_FAILED` bildiriyorsa eşleşen zamanlanmış geçişe veya daemon hatasına bakın.

### Durumu bilinmeyen bir yedeği gözden geçirme {#backup-unknown-review}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.** Yürütücü uzlaştırması bir veritabanı yedeğinin sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı olduğunu, başarısız olduğunu veya durduğunu iddia etmeden yeni bir yedeklemeye izin vermek için `omnitron backup acknowledge` komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut; kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve gözden geçirilen revizyonu özgün alındıya kaydeder. Durumu `unknown` olarak kalır; tamamlanma kanıtı veya onaylı bir arşiv yoktur. Mevcut arşivler ve çözümlenmemiş hazırlık dosyaları bozulmadan kalır. Eski işlem kimliği yeniden çalıştırılamaz. Yerel uzlaştırma eski yürütmenin durduğunu veya mevcut olmadığını doğrulayana kadar geri yükleme ve o kaynak üzerindeki diğer etkiler engellenmiş olarak kalırken, **yeni** bir yedekleme kimliği veritabanını sahiplenebilir. Denetleyici, girişimin sahibi olduğu veya bir çalışma zamanı devri (handoff) hazırladığı sürece gözden geçirmeyi reddeder. `backup operations` komutu, gözden geçirilmiş durumu bilinmeyen girişimleri göstermeye devam eder.

Sıfır çıkış durumu yalnızca gözden geçirmenin işlendiğini doğrular. Kesintiye uğramış bir yanıttan sonra, kararı daha yeni bir revizyonla tekrarlamak yerine özgün alındıyı inceleyin. İptal ve uzlaştırma işlemleri kendi sonuç kontrollerini korur.

Bu RPC'den önceki bir denetleyici için `--offline` seçeneği aynı işlem günlüğünü (journal) kullanır. Yönetilen tüm servislerin normal yaşam döngüsü üzerinden durdurulmasını, kayıtlı yürütme sahibinin temiz bir şekilde kapatılmasını ve yerel süreç kanıtını ve yedekleme gözden geçirmesini destekleyen bir çalışma zamanının seçilmiş olmasını gerektirir. Komut servisleri kendisi **durdurmaz**. Bu yolu kullanmadan önce bakım penceresini ve geri alma planını hazırlayın; yetkin bir denetleyicide normal çevrimiçi komut herhangi bir kapatma gerektirmez.

Bir gözden geçirme kaydedildikten sonra çalışma zamanı seçimi, arka uç değişimi ve kurtarma işlemleri; bu geçmişi ve geri yükleme kısıtlamasını koruyamayan bir denetleyiciyi reddeder. Uygulama sürümleri veya yürütme sahibi önceki sürümlerine dönse bile, geri alma işlemi uyumlu bir arka ucu korumalıdır. Bu bir kabul kararıdır, eksik yürütme alındısının bir onarımı değildir.

Zamanlamalar daemon yeniden başlatmaları boyunca kalıcıdır; daemon kapalıyken çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama işlemleri arka uç devrini engeller. Hazırlık aşaması zamanlama kabulünü duraklatır ve iptal edilen bir devir, kalıcı zamanlamaları yeniden devreye alır.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de yalıtır (fence). Arşiv kaldırma işlemi eşzamansızdır; bu nedenle büyük dosyaların silinmesi RPC'leri veya nabız (heartbeat) sinyallerini durdurmaz. Tek bir arşivin geri yüklenmesi ve silinmesi sıralı hale getirilir; bağımsız arşivler bağımsız kalır. Bir silme işlemi yalnızca dosyaları ve dizin girdisi kaldırıldıktan sonra onaylanır. Hata durumunda, yeniden denemeden önce bildirilen kimliği inceleyin: dizin tamamlanmamış temizliği korurken dosyalar zaten silinmiş olabilir. Listeleme işlemi bu silme işlemini hiçbir zaman örtülü olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir deployment'ı ölçeklendirir |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel / sanal makineleri
kaydedin. `remote daemons` kavramından farklıdır — düğümler, bir daemon
çalıştırabilen veya çalıştırmayabilen SSH hedefleridir.

| Komut | Etki |
| ------- | ------ |
| `omnitron node list` (takma ad `ls`) | Kayıtlı düğümler ve son gözlemlenen bağlantı durumu. `--json`, tam kimlikleri `data.nodes` içinde döndürür. |
| `omnitron node add ...` | Bir düğüm kaydeder (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü günceller |
| `omnitron node remove <id>` (takma ad `rm`) | Bir düğümü kaldırır |
| `omnitron node check [id]` | Bağlantı kontrolü (belirtilmezse tüm düğümler) |
| `omnitron node ssh-keys` | `~/.ssh/` içindeki kullanılabilir SSH anahtarlarını listeler |
| `omnitron node reconcile <node>` | Geçmişteki doğrulanmamış metrikleri inceler; yalnızca yönetici |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir worker üzerinden [işaretli bir test olayını](./observability.md#alert-drill) kuyruğa alır ve doğrular. Yönetici yetkisi gerektirir. |

Filo otomasyonu için `omnitron --json node list` kullanın. Her düğüm tam kimliğini, uç noktalarını, çalışma zamanını, etiketlerini ve en güncel durumunu içerir. Null durum, denetleyicinin henüz bir gözleme sahip olmadığı anlamına gelir. Aynı komut eski denetleyicilerle de çalışır.

Ham düğüm kontrolü sonuçlarını yorumlayan tarayıcı ve CLI araçları,
`@omnitron-dev/omnitron/node-check` paketinden `omnitronFinding`, `NOT_RUNNING`,
`NOT_INSTALLED` öğelerini ve `OmnitronCheck` / `OmnitronFinding` tiplerini içe
aktarabilir. Her gözlemi `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`
olarak sınıflandırır; böylece SSH zaman aşımları veya hatalı biçimlendirilmiş
çıktılar asla `not-installed` veya `not-running` olarak yanlış yorumlanmaz.

SSH anahtarı kimlik doğrulaması için düğüm kaydı bir dosya referansı veya şifrelenmiş bir özel anahtar tutar. Bir düğümü okumak veya düzenlemek, satır içi bir anahtar için **Keep stored key** seçeneğini gösterir. Bir düğümün ana bilgisayarını, portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlangıç sırasında kasaya (vault) taşınır. Kasa kullanılamıyorsa, kurtarma amacıyla orijinal kimlik bilgisi korunur ve denetleyici bekleyen geçişi bildirir.

`node reconcile`, `--restore` verilmediği sürece salt okunurdur. Saklanan kaynak
örneklerini orijinal zaman damgası, değer ve normalleştirilmiş etiketleri kullanarak
PostgreSQL ile karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler
Titan'ın dayanıklı depolama işlemi (transaction) aracılığıyla geri yüklenir.
Kaynak, yalnızca bu işlem onaylandıktan (commit) sonra kanıtı kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerindedir ve `1..2000` aralığını kabul eder;
bir sayfa en fazla 256 girdi ve 2 MiB içerir. JSON çıktısı sayımları,
çözümlenmemiş kaynak satırlarını ve bir `continuation` nesnesini içerir. Bunun
`after`, `through` ve `epoch` değerlerini `--after`, `--through` ve `--epoch`
kullanarak sürdürün. Başarısız bir onaydan sonra aynı imleci (cursor) yeniden
deneyin. Tamamlanmış bir onarımı tekrarlamak yeni örnekler oluşturmaz.

Kaynak, mutabakat protokolünü desteklemelidir. Doğrulanmamış girdisi olmayan eski
bir düğüm işlem yapmadan (no-op) yanıt verir. Eksikleri bulunan eski bir düğüm
için uyumlu bir güncelleme veya incelenmiş bir bakım worker'ı hazırlayın; komut
sessizce SSH kodu çalıştırmaz. Bkz. [geçmiş mutabakatı](./cluster.md#reconcile-historical-metric-receipts).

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

`--ssh-secret-stdin` ile etkileşimli bir terminal maskeli bir istem gösterir:
**Enter** parolayı veya anahtar parolasını (passphrase) gönderir, **Ctrl+C** ise
düğümü değiştirmeden iptal eder. Bir pipe EOF'a kadar okunur; sondaki bir LF/CRLF
kaldırılırken boşluklar korunur. Girdi 64 KiB ile sınırlıdır. Gizli bilgiler asla
komut satırı argümanı olarak geçilmez.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` komutunda, `--ssh-auth` açıkça değiştirmediği sürece gizli bilgi
düğümün kayıtlı kimlik doğrulama yöntemine aittir. Böylece anahtar kimlik
doğrulamalı mevcut bir düğüm, `--ssh-auth key` bayrağını tekrarlamaya gerek
kalmadan bir anahtar parolası alır.

## Webapp (konsol arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | React + Vite paketini derler |
| `omnitron webapp start [-f]` | Console'u başlatır ve otomatik başlatmayı etkinleştirir; `-f, --force` bu örneğe ait konteyneri açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'unu durdurur ve otomatik başlatmayı devre dışı bırakır |
| `omnitron webapp status` | Konteynerin durumunu ve yayımlanan adresini okur |
| `omnitron webapp open` | Console'u açar; gerekirse otomatik başlatmayı değiştirmeden geçici olarak başlatır |

Omnitron 0.4.13, CLI ve daemon için tek bir Console yaşam döngüsü sağlar.
Başlatma işlemi, hizmet veren daemon'ın yerel yönetici soketini ve yapılandırılmış
portları ile yayımlama politikasını kullanır. Durum ve durdurma işlemleri Docker'ı
bağımsız olarak inceler; dolayısıyla arızalı bir arka uç Console'unun
durdurulmasını engellemez. İncelenmiş etkin bir çalışma zamanı güncellemesi,
alındısı sonlanana (terminal state) kadar Console değişikliklerini rezerve eder.
Bu yerel yaşam döngüsü işlemleri yerel macOS/Linux kilitlemesini kullanır.

Beş komutun tümü genel `--json` bayrağını destekler. Derleme çıktısı `distPath`
ve `durationMs` alanlarını içerir; derleyicinin alt süreç çıktısı yakalanır.
Başlatma komutu gözlemlenen `running`, `healthy`, `port`, `url` ve `autoStart`
değerlerini; durdurma komutu ise `stopped` ve `autoStart` değerlerini bildirir.
Null `autoStart`, güncellenecek kayıtlı bir daemon yapılandırması olmadığı anlamına
gelir. Açma komutu sistem tarayıcı başlatıcısını bekler ve `browserOpened` ile
Console'u önce başlatıp başlatmadığını bildirir.

Yaşam döngüsü hataları şu sonuçları ayırt eder: `outcome: "not-started"`
(örneğin daemon mevcut değil), `"unknown"` (konteyner işlemi başarısız oldu ve
kısmi değişiklikler yapmış olabilir) ve `"applied"` (Console eylemi tamamlandı
ancak sistem tarayıcısını açmak gibi sonraki bir adım başarısız oldu). Uygulanmış
bir sonuç geri alma (rollback) değildir. Yeniden denemeden önce
`omnitron --json webapp status` çıktısını inceleyin.


## Bilgi tabanı (MCP) {#knowledge-base-mcp}

| Komut | Etki |
| ------- | ------ |
| `omnitron kb mcp` | Yapay zeka asistanları için MCP stdio sunucusunu başlatır |
| `omnitron kb index [--full] [--watch]` | Bilgi tabanını yeniden indeksler |
| `omnitron kb status` | KB indeks sağlığı ve istatistikleri |
| `omnitron kb query <question>` | KB üzerinde bir sorguyu test eder |

## Çıkış kodları {#exit-codes}

| Kod | Anlam |
| ---- | ------- |
| `0`  | Başarılı |
| `1`  | Genel hata (RPC hatası, yapılandırma hatası, başarısız kapı veya engelleyici) |
| `2`  | Daemon'a ulaşılamıyor, `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` sağlama toplamı uyuşmazlığı veya eksik `stack diagnose` / `release status` kanıtı |
| `3`  | Yetkilendirme başarısız |
| `130` | `Ctrl+C` (`SIGINT`) ile kesildi |

`--json` çıktısıyla birleştirildiğinde, bu herhangi bir CI veya ajan hattını
(pipeline) yönlendirmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — betiklenebilir herhangi bir kontrol
  için jq'ya yönlendirin.
- **`omnitron logs my-app -f --grep error`** — sık karşılaşılan bir kalıp
  üzerinde canlı takibi daraltın.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için tırnak
  içine alınmış JSON dizesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda neyin çalıştığını
  kontrol etmek kazara çift başlatmayı önler.
- Ajan iş akışlarında **`omnitron --json`** — biçimlendirilmiş çıktıyı asla
  ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release`, proje ve çalışma zamanı commit'lerinden yapıtlar (artifact)
derler ve doğrular. Derleme, doğrulama kanıtı (attestation), yapıt deposu
aktarımı ve saklama komutları için [Sürümler ve doğrulama](./releases.md)
sayfasına bakın.

Son kaydedilen dağıtımlarının yanında güncel yığın durumlarını, düğüm
erişilebilirliğini ve uygulama sayılarını görmek için
`omnitron release status <project>` komutunu kullanın. `--json` aynı kanıtı
taşır. `2` çıkış kodu, bildirilmemiş bir güncel sürüm kimliği dahil olmak üzere
eksik bir yanıtı işaret eder; "hiçbir şey dağıtılmamış" olarak
yorumlanmamalıdır. `release list` ve `show`, bu yapıtların şu anda çalıştığını
iddia etmek yerine denetleyici yapıtlarını ve denetim geçmişini açıklar.

`omnitron release status <project> --inspect-installed`, her yığının saklanan
arşivlerini, önyüklemesini (bootstrap) ve bildirilen framework derlemesini açık
bir salt okunur incelemeye ekler. Uygulamaları yeniden başlatmaz veya başlatma
kanıtlarını değiştirmez. Arşiv SHA-256 değeri ve bayt sayısı eşleşen her
katalog sürümünü tanımlar; değişiklikler, belirsiz eşleşmeler ve kullanılamayan
düğüm arka uçları görünür kalır. JSON bu sonuçları, doğrulanmış başlatma
alındılarından ve denetim geçmişinden ayrı olarak `installed` içinde tutar.
Eşleşen bir önyükleme kısmi bir kontroldür; kurulu veya yüklenmiş tüm kodun
kanıtı değildir. Bu işlem izleyiciler (viewer) tarafından kullanılabilir ve
düğüm, arşiv ve zaman sınırlarına tabidir.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uzak bir stack üzerinde projenin hesap aracını çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını kasada (vault) saklar; `--show` ve `--census` hesabı inceler. `--remove` hesap kimliğini gerektirir. Proje kendi rol modelini ve araç uygulamasını sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi (gateway) bakım kilidini okur. `on --minutes 15` süreli bir kilit ayarlar; `off` kilidi kaldırır. |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak daemon üzerinde belirtilen uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Mühürlü Linux derlemelerini denetleyici (controller) hesabı altında kabul eder. Özdeş içe aktarmalar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özetleri (digest) listeler. `--json` seçeneğini destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir yığın (batch) kaydeder ve yeterlilik doğrulamasını (qualification) başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply` her düğüm yeterlilik kazandıktan sonra planı gönderir. `--wait` yeterlilik veya etkinleştirmeyi takip eder. Eşgüçlü (idempotent) gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | İncelenmiş yönetilen arka uç güncellemesini planlanan sırada başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilmiş planı ve her sunucunun sonucunu okur. Takip etmek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | Belirsiz bir sonucu mevcut düğüm kanıtlarıyla karşılaştırarak denetler (daha yeni bir mühürlü commit ile uzlaştırırken `--superseded-by` kullanın). |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | Uzak bir düğümde veya yerel olarak (`--local`) sürümler arasında değişmez statik varlık havuzlarını korur. Bkz. [Değişmez statik varlık havuzları](./releases.md#immutable-static-asset-pools). |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | Eski altyapı bağlamalarının (bindings) çift taraflı Ed25519 + X25519 onayı için yerel Unix-socket koruyucu (custodian) iş akışı. Bkz. [Korunan altyapı bağlamaları](./infrastructure.md#retained-infrastructure-bindings). |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | Yerel olarak kurulu Agent Studio sağlayıcı CLI'larını ve bağdaştırıcı (adapter) hazırlık durumunu inceler. |
| `omnitron studio connect [project] [--planning] [--account <id>] [--provider <name>] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | Yerel bir abonelik bağdaştırıcısını bir proje çalışma alanına veya planlama odasına bağlar. Bkz. [Agent Studio](./studio.md). |
| `omnitron fleet upgrade [nodes...]` | Kayıtlı düğümlerde Omnitron'u derler ve kurar. `--dry-run` ile başlayın; `--keep` saklanan sürümleri kontrol eder. Kirli bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini yazdırmadan bir kasa (vault) gizli anahtarı üretir. `--bytes` 16–1024 aralığını kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex kabul eder. |
| `omnitron secret copy <from> <to>` | Değeri yazdırmadan kasa anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana makine servislerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Kontrol düzlemi değişikliklerini en yeniden eskiye doğru listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfaya `--before-id <entry-id>` ile devam edin; iki imleç seçeneğini birlikte kullanmayın. `--limit` 1–500 aralığını kabul eder, varsayılan 50'dir. |

Hesap temizleme modları projenin aracına aittir: `--leftovers` bir sayım (census)
gerçekleştirir, `--leftovers rehearse` geri alınan (rolled-back) işlemlerde kaldırmayı
önizler ve `--leftovers apply` kalıcı olarak işlenen kaldırma talebinde bulunur.
Temizliği uygulamadan önce sayımı ve proje politikasını inceleyin.

Filo planı alındıları her hedefin `backupOperations` bilgisini sunar. CLI ve Console,
planı uygulamadan önce bunların kimliklerini, revizyonlarını ve kaynaklarını gösterir.
Tamamlanan arşivler erişilebilir kalır. Bitmiş bir girişimin iptal edilmesine gerek
yoktur; değişen veya yeni etkin girişimler yeni bir inceleme gerektirir. Otomatik geri
alma, planlamadan sonra başlatılan yedeklemeleri iptal etme yetkisi taşımaz.

## Filo kurtarma ve ana makine ingress yönetimi {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>`, seçilen düğümden bir paket etkinleştirmesini
alındısından kurtarmasını ister. İlgili işlem tarafından üretilen alındıyı kullanın;
kurtarma yeni bir sürüm yayınlama veya rastgele dosyaları dağıtma komutu değildir.

`omnitron infra ingress`, ana makineye ait ingress'i uygulama stack'lerinden bağımsız
olarak yönetir. Manifest tabanlı işlemler compare-and-swap denetimleri için
`expectedGeneration` kullanır; böylece bayatlamış bir plan daha yeni bir sahip
durumunun üzerine yazamaz:

- `omnitron --json infra ingress configure <host.json>` — tek seferlik değişmez ana makine proxy kurulumu
- `omnitron --json infra ingress status` — yapılandırılmış ve gözlemlenen nesilleri (generations), `ownerRevisions` ve `recoveryPending` değerlerini okur
- `omnitron --json infra ingress check <manifest.json>` — salt okunur kabul denetimi (`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — değişmez hazırlama (staging) + gerçek `nginx -t` (`nativeConfigValidated: true`, `ownerRevision` döndürür)
- `omnitron --json infra ingress apply <manifest.json>` — atomik sembolik bağ yayınlama + loopback onayı (`preparedOwnerRevision` ve başlangıçtaki eski `takeover` işlemlerini destekler)
- `omnitron --json infra ingress remove <manifest.json>` — tek bir `(project, stack, app)` sahibini kaldırır
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`, `expectedGeneration` ve `expectedOwnerRevision` kullanarak tek bir sahibi geri alır
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — başka bir kiracı (tenant) katılmadan önce başlangıçtaki 1. sıra eski kaynak devrini (origin handoff) geri alır
- `omnitron --json infra ingress recover` — kesintiye uğramış bir yayınlama veya devralma günlüğünü uzlaştırır

Manifest şemaları ve devralma önkoşulları için [Ana makineye ait genel ingress](./infrastructure.md#host-owned-public-ingress) bölümüne bakın.

Kontrollü bir bakım penceresi için sahibinin alan adlarını, TLS'yi ve ayrılmış
bağlantı noktalarını koruyun ve her yönlendirmenin (route) konumları için
`[{ "path": "/", "deny": 503 }]` kullanın. Servislerini veya statik bağlamalarını
değiştirmeden önce doğrulayın ve uygulayın. HTTPS `503`, `Retry-After: 60` ve
`Cache-Control: no-store` döndürür; diğer sahipler yönlendirmelerini korur.
`infra ingress restore` için önceki nesli (generation) ve bakım sahibi revizyonunu
saklayın. Trafiği yalnızca özel hazırlık (readiness) denetimleri geçtikten sonra
açın. Ingress'i geri yüklemek uygulama süreçlerini veya verilerini değil,
yönlendirmeyi değiştirir. Bakım durumu, açık bir yayınlama veya geri yükleme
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

Parola girişi, hesap sayfalama ve atomik rol değişiklikleri için [Console erişimi](./access.md) bölümüne bakın. Bağımsız olarak doğrulanan ana makine parmak izleri (host pins), oturum sahipliği ve `Ctrl+]` ile bağlantı kesme için [SSH çalışma alanı](./terminal.md) bölümüne bakın.

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | İncelenmiş kaydı çevrimdışı yetkilendirme ana makinesinde imzalar. Genel imzalı kaydı yazmak için `--key-file` ve `--output` sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan daemon'dan alınan etkin RPC izinleri |
| `omnitron access users` | Devam imleçli güvenli hesap dizini |
| `omnitron access create` | Gizli istemden veya stdin'den okunan bir parolayla hesap oluşturur |
| `omnitron access role` | Compare-and-swap rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal eder |
| `omnitron node ssh-key` | Bir ana makine parmak izini inceler veya açıkça güvenir |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk |
| `omnitron terminal list` | Bu çağırana ait oturumları listeler |
| `omnitron terminal close` | Sahip olunan bir terminali kapatır |

## Dosya çalışma alanı {#file-workspace}

`omnitron files`, denetlenen Console dosya servisini paylaşır. Komutlar `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` işlemlerini içerir. Tümü `--json` seçeneğini destekler; denetlenen değişiklikler gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>`, açıkça bir arşiv dosyası veya geri yüklenen klasör seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için [Dosya çalışma alanı](./files.md) bölümüne bakın.

Stack durdurma/durum JSON çıktısı, düğüm başına onay içeren kalıcı bir `stopOperation`
içerir. Kaybolan bir yanıt onaylanmamış sayılır ve gereken her düğüm durdurmayı
onaylayana kadar CLI başarısız olarak sonlanır. Yeniden denemeler, mevcut ayırma
bağlamaları ve yükseltme önkoşulları için [onaylanmış stack durdurmaları](./projects.md#confirmed-stack-stops)
bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Daemon](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servisler referansı](./services-reference.md) — her CLI komutunun hedeflediği RPC yüzeyi
- [Console](./console.md) — GUI karşılığı
