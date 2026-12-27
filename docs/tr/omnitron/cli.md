---
sidebar_position: 3
id: "tr/omnitron/cli"
slug: "/tr/docs/omnitron/cli"
title: "CLI referansı"
description: "Komutları göreve göre arayın, bir incelemenin nelere yetki verdiğini denetleyin ve ilgili operatör kılavuzunu bulun."
locale: "tr"
canonicalId: "omnitron/cli"
canonicalSha256: "3c996c27c565c637"
---

# CLI referansı {#cli-reference}

`omnitron <command>` tek ikili (binary) dosyadır. Yönetim komutları `~/.omnitron/daemon.sock`
üzerinden Netron RPC kullanır. Yerel derleme, yapılandırma ve geçiş (migration)
komutları CLI sürecinde çalışır; uygulama geçişleri çalışan bir arka plan servisi (daemon)
olmadan da yürütülebilir.

Kurulumunuzdaki seçenekleri kontrol etmek için `omnitron <group> <command> --help` komutunu kullanın. Bu sayfa [API dizinindeki kaynak revizyonunu](../reference/api-index.mdx) takip eder. Bazı komutlar, yayımlanmış pakettekinden daha yeni bir denetleyici (controller) gerektirir.

## Çalışan bir düğümü denetleyin {#check-a-running-node}

Salt okunur denetimlerle başlayın. `edge` yerine listeden bir ad yazın.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| Neyi bilmek istiyorsunuz? | Nereye bakmalısınız? |
| --- | --- |
| İsteği hangi kod gönderdi? | Uzak bir istek için bile CLI sürümü, komutu çalıştıran makineye aittir. |
| Tüm düğüm güncellendi mi? | Her backend, sahip (owner) ve koruyucu (guardian) satırındaki paket ve Git commit bilgisini karşılaştırın. Bir backend devri, diğer rolleri daha eski bir derlemede bırakabilir. |
| Gözlem güncel mi? | Süreç durumunu yorumlamadan önce **Owner RPC**, gözlemin yaşını ve sahip dönemini (owner epoch) kontrol edin. |
| Çalışan bir uygulamanın neden PID'si yok? | Bir grupta birden fazla süreç olabilir. Terminalinizi genişletin ve adları, durumları ve PID'leri için girintili süreç satırlarını okuyun. Tire işareti, o satır için bir PID sağlanmadığı anlamına gelir. |
| Uygulama istekleri sunmaya hazır mı? | Sağlık ve sürüm onayı için `omnitron stack status <project> <stack>` komutunu kullanın. Çevrimiçi bir süreç hâlâ bir bağımlılığı bekliyor olabilir. |

Daha eski eşler (peer) bir sürümü veya alt süreçleri atlayabilir. `not reported` değerini eksik kanıt olarak değerlendirin. Otomasyon için `omnitron --json remote status edge` isteğinde bulunun ve döndürülen rolleri ve uygulama nesillerini (generation) inceleyin.

## Tek bir yığını inceleyin {#inspect-one-stack}

Bir soru seçin ve `omnitron stack list` çıktısındaki adları girin. Bu
oluşturucu yalnızca salt okunur komutları biçimlendirir. Adlar tarayıcınızda kalır.
Oluşturulan komutu hedeflediğiniz denetleyiciye karşı kendiniz çalıştırın.

<StackInspection hydrate="visible" locale="tr" />

Örneğin, bir anlık görüntüyle başlayın, ardından aynı süreçler için iki sağlıklı
gözlem bekleyin. `reports` ve `dev` değerlerini kendi projeniz ve yığınınızla değiştirin.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**Neden iki kez beklenir?** Gözlemler arasında bir yedek süreç çevrimiçi olabilir.
CLI; sürüm, başlatma ve altyapı kanıtlarının yanı sıra her sürecin neslini (generation),
PID'sini ve yeniden başlatma sayısını kontrol eder. Kimlik değişikliği
yeni bir gözlem çiftini başlatır. Zaman aşımı yığına dokunulmadan bırakır.

Bir ön koşul eksikse, başlatma kararı vermeden önce [planlanan değişiklikleri inceleyin](#stack-management).
Uzak bir aktarım için işlemi [dağıtım kaydıyla](#trace-a-deployment) karşılaştırın.
Ayrıca [aynı kapsamı Console içinde de kontrol edebilirsiniz](./console.md#workspace-and-stack-scope).

## Genel seçenekler {#global-options}

| Seçenek / Ortam Değişkeni | Etki |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | Makine tarafından okunabilir JSON; döndürücüleri (spinner) ve biçimlendirmeyi gizler |
| `--version`                               | CLI sürümünü yazdır |
| `--help`                                  | Komut başına yardım |

`--json` destekleyen komutlar stdout üzerinde tek bir `{ "ok": true, "data": ... }` sonucu
döndürür; hatalar stderr üzerinde `{ "ok": false, "error": ... }` kullanır. Makine çıktısı
açık bir eylem sözleşmesidir. Desteklenmeyen komutlar bayrağı **eylemlerini yüklemeden
veya yürütmeden önce**, `2` çıkış kodu, `JSON_OUTPUT_UNSUPPORTED` kodu ve
`outcome: "not-started"` ile reddeder; işlemi gerçekleştirip ardından çıktısından
şikâyet etmezler. Bu durum `OMNITRON_OUTPUT=json`, iç içe komutlar ve takma adlar (alias) için de geçerlidir.

Sonuç döndürmeden tamamlanan beyan edilmiş bir JSON komutu
`JSON_OUTPUT_CONTRACT_VIOLATION` ve `outcome: "unknown"` bildirir. İşlemi tamamlanmış
olabilir: yeniden denemeden önce durumu inceleyin. Sonlu komutlar çıktılarını doğrular
ve çıkmadan önce stdout ile stderr'i boşaltır; böylece başka bir sürece yönlendirildiğinde (pipe)
büyük günlük dışa aktarımları eksiksiz kalır. Hem JSON sonucunu hem de çıkış durumunu kontrol edin.

## Komut dizini {#command-index}

| Grup | Komutlar |
| ----- | -------- |
| **Arka plan servisi (daemon) yaşam döngüsü** | `up`, `down`, `ping`, `kill` |
| **Backend kurulumu ve değişimi** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **Denetleyici derlemeleri** | `release build --publish --detach`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>` |
| **Sürüm kabulü** | `stack check-release <project> <stack> <id>` |
| **Geliştirme SDK'sı** | `sdk init`, `sdk dev`, `sdk status`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **Proje** | `project add`, `project list`, `project remove`, `project scan`, `project topology` |
| **Topoloji** | `topology refresh`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **Yığın (Stack)** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime` |
| **Uygulama yaşam döngüsü** | `start`, `stop`, `restart`, `reload` |
| **Bilgi** | `list` (takma ad `ls`), `status`, `config`, `init` |
| **İzleme** | `logs`, `monit`, `health`, `metrics`, `health-check`, `discover` |
| **Ölçeklendirme** | `scale` |
| **Tanılama** | `doctor`, `inspect`, `exec`, `env` |
| **Veritabanı şeması** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **Uzak (Remote)** | `remote add`, `remote remove`, `remote list`, `remote status` |
| **Filo (Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, [Linux sistem teslimatı](./cluster.md#linux-system-delivery), [ağ geçidi hazırlama](./releases.md#prepare-gateway) |
| **Küme (Cluster)** | `cluster status`, `cluster step-down` |
| **Gizli veriler (Secrets)** | `secret set`, `secret get`, `secret list`, `secret delete` |
| **Dağıtım** | `deploy app`, `deploy build`, `rollback` |
| **Altyapı** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset` |
| **Boru hatları (Pipelines)** | `pipeline list`, `pipeline save`, `pipeline run`, `pipeline status`, `pipeline cancel` |
| **Yedekleme** | `backup create`, `backup list`, `backup restore` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **Düğümler** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **Erişim** | `access show`, `access users`, `access create`, `access role`, `access revoke` |
| **SSH** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close` |
| **Web uygulaması** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **Bilgi tabanı** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## Topoloji çalışma alanı {#topology-workspace}

`omnitron topology refresh <project> [stack]`, uygulamaları başlatmadan
özel SQLite içinde önyükleme (bootstrap) bağımlılık bildirimlerini açıkça yakalar. Yönetici yetkisi gerektirir,
sınırlı ayrı okuyucu süreçler kullanır ve son başarılı üst veriyi korurken
uygulama bazlı hataları döndürür. Grafik okumaları izleyiciler (viewer) için erişilebilir kalır.
Uygulama veya bağımlılık yeniden derlemelerinden sonra yenileyin; kaynak/yakalama zamanlarını ve
kapsam uyarılarını `project topology` veya `topology show` ile inceleyin.

Bağımsız sahipliğe sahip yerel bir yığın için hazırlanmış bir adayın bildirimlerini
okumak üzere `omnitron topology refresh <project> <stack> --release <id>` kullanın.
Yönetici, önceki sürüm çalışırken bunları yakalayabilir. Bkz.
[yerel sürüm hazırlama](./releases.md#pin-a-local-stack).

`omnitron topology show <project> <stack>` yapılandırılmış, istenen ve gözlemlenen
yerleşimi okur. `export` taşınabilir JSON yazar; `draft <project> <stack> <file>`
revizyon korumalı bir taslak kaydeder; `plan` bunu doğrular; `apply <project> <stack> <plan-id>`
bu hedefi kabul eder. Kabul işlemi yürütülebilir yapılandırmayı değiştirmez veya bir
geçiş (migration) çalıştırmaz. Bkz. [topoloji incelemesi, izinler ve sınırlar](./topology.md).

## Veritabanı geçişleri {#database-migrations}

`omnitron migrate [status|verify|up|down]` varsayılan olarak `omnitron.migrations.ts`
dosyasını kullanır. `--config` bir yapılandırma seçer; `--daemon` açıkça arka plan
servisi veritabanını seçer. `up --dry-run` önizleme yapar, `up --to NAME` bir önek seçer ve
`down --steps N` bir soneki geri alır. `verify`, bütünlük bilinmediğinde veya uyuşmadığında 2 ile çıkar.
Doğrudan `up` ve `down` komutları tek başına (standalone) bir kurulum gerektirir. Kümelenmiş bir denetleyici şema değişikliği için incelenmiş backend şema iş akışını kullanın. Bkz. [geçiş yapılandırması ve kurtarma](./migrations.md).

## Backend değiştirme {#backend-replacement}

`backend status --json`, çalışan daemon'ın yerleşik (resident) yürütmeyi destekleyip desteklemediğini raporlar. `backend upgrade <sealed-dist> --check` bir adayı ve geri alma (rollback) yapıtını doğrular. `--check` olmadan yalnızca resident moddaki bir backend'i değiştirir. `backend abort <checkpoint>` emekliye ayırma (retirement) öncesinde hazırlığı iptal eder; `backend recover <checkpoint>` ilgisiz bir canlı backend'in önüne geçmeyi reddeder; başlangıç seçimi yayımı kesintiye uğradığında doğrulanmış bir halefi uzlaştırabilir.

`omnitron backend install <sealed-runtime>` doğrulanmış bir sürümü etkinleştirme yapmadan kalıcı depolamaya kopyalar. `omnitron backend installation --json` başlangıç seçimini ve tamamlanmamış etkinleştirmeyi raporlar. `omnitron backend select <sha256>` yalnızca backend ve yürütme sahibi (execution owner) durdurulmuşken kurulu bir sürümü seçer. Çalışan kurulumlar `backend upgrade` kullanır; bu komut hazırlık tamamlandıktan sonra seçimi onaylar (commit) ve geri alma sürümünü korur. Kararlı başlatıcı (launcher) `$OMNITRON_HOME/runtime/bin/omnitron` konumundadır.

Başlatıcı, kurtarma için ayrı yönetim önyüklemesini (management bootstrap) korurken seçilen CLI'ı takip eder. Önceki bir güncelleme başlatıcıyı eski bir sürümde bıraktıysa, mevcut CLI ile `omnitron backend launcher --json` komutunu çalıştırın. Bu komut seçili kurulu çalışma zamanını doğrular ve kurulum kilidi altında başlatıcıyı atomik olarak yeniler. Farklı bir backend seçmez, servisleri veya uygulamaları yeniden başlatmaz ve tamamlanmamış bir etkinleştirmeyi reddeder. Rutin yardım ve sürüm çağrıları, tam backend yapıt kabulünü (admission) tekrarlamadan özel seçimi okur; backend başlatmaları ve geçişleri yine de mühürlü çalışma zamanının (sealed runtime) tamamını doğrular.

Bir sahip (owner) yeniden başlatması planlamadan önce adayı kurun, ardından CLI'ını örnek üzerinde çalıştırın.

```sh
omnitron --json backend select <installed-sha256> --check
```

Sonuç, mevcut ve önerilen sürümleri ve geçiş (migration) kapsamını tanımlar. Bu denetimi uygulamalar çevrimiçiyken çalıştırabilirsiniz. Seçim işlemi, backend ve sahip durdurulduktan sonra kurulum kilidi altında denetimleri tekrarlar. Küme koordinasyonu devre dışı bırakılmış bağımsız olarak denetlenen bir worker, her iki sürümdeki tam SQLite geçiş kayıt defterini karşılaştırır. Controller'lar, kayıtlı (enrolled) worker'lar ve kanıtlanmış bir yönetilen rolü olmayan kurulumlar her iki kayıt defterini karşılaştırır. Değişen worker geçişleri ayrı bir veri geçişi gerektirir. Başarılı bir soğuk seçim (cold-selection) denetimi, canlı sahip uyumluluğunu kanıtlamaz. Bu karar için `backend upgrade --check` komutunu kullanın.

Sıcak (warm) backend incelemesi, controller ve guardian üzerinde `backendHandoffReviewProtocol: 1` gerektirir. `backend upgrade <sealed-dist> --check --json` incelenen controller'ı, yapılandırma özetini (digest) ve kesin yedekleme denemelerini raporlar. Uygulama işlemi yalnızca sahip olunan bu denemeleri günlük (journal) revizyonları üzerinden iptal edebilir. Aday, emekliye ayırma öncesinde dondurulmuş denetim noktasını yine de doğrular; inceleme bir kurtarma sertifikası yayımlamaz. Bilinmeyen sonuçlar ve yeni yedekleme denemeleri geçişi engeller. Bağımsız bir yükseltme o komut içinde yeni bir kabul (admission) alır; ayrı bir `--check` çağrısı kalıcı bir onay değil, incelemedir. Fleet ve local-sync planları çağrılar arasında incelenmiş yetkilerini korur.

Desteklenen bağımsız servisler için `omnitron backend guardian prepare <sealed-runtime>` özel bir geçiş planı kaydeder. `omnitron backend guardian apply <plan>` yürütme sahibini ve uygulama süreçlerini koruyarak bu planı uygular veya sürdürür. Mevcut backend sürümü güncellenmiş guardian altında geri yüklenir.

`omnitron backend schema prepare <sealed-runtime>` ana (master) veritabanını okur ve açıkça incelenmiş uyumlu eklemeler için bir plan kaydeder. `omnitron backend schema apply <plan>` bunu paylaşılan geçiş kilidi altında uygular veya sürdürür. Geri almadan sonra `prepare <sealed-runtime> --from-plan <applied-plan>`, özgün çalışma zamanlarını ve kesin veritabanı geçmişini denetleyerek halihazırda uygulanmış aynı genişletmeyi düzeltilmiş bir adaya bağlar. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>`, iki mühürlü sürümü arasındaki bir yükseltme veya geri alma için tam olarak o uygulanmış planı gerektirir. Eski köprüler (legacy bridges), değiştirilmiş tanımlar, yabancı veritabanları ve yerel düğüm (node) şema geçişleri reddedilir.

**Omnitron 0.4.13'ten itibaren:** `backend select <installed-sha256> --schema-plan <applied-plan>`, halihazırda uygulanmış bir ana (master) genişletmeden sonra soğuk seçimi kabul eder. Özel yayımlanmış makbuzu (receipt), özgün mühürlü sürümleri, gerçek veritabanını ve tam geçiş geçmişini denetler. Daha sonraki bir aday, planın hedefiyle birebir aynı ana ve düğüm geçiş ağacına sahip olmalıdır. Komut yalnızca veritabanını inceler; ne geçiş uygular ne de yeni bir genişletmeyi onaylar. Gerçek seçim yine de durdurulmuş bir backend ve sahip gerektirir. `--check` olağan altyapı incelemesini de gerçekleştirir ve başka bir işlem çözümlenmeden kaldığı sürece reddedebilir.

`backend upgrade --check` için adayın CLI'ını kullanın. Boşaltma (drain) veya devretme öncesinde sahibin beyan ettiği yaşam döngüsü sözleşmelerini denetler; uyumsuz bir sahip, planlı bir sahip geçişi gerektirir. Backend bildirdiğinde `backend status --json` çıktısı `execution.ownerCapabilities` alanını içerir.

### Yürütme sahibi çökmesinden sonra kurtarma {#recover-after-an-execution-owner-crash}

Temiz olmayan bir sahip çıkışı uygulama süreçlerini canlı bırakabilir. Yeni bir sahip bunların yerel süreç tanıtıcılarını (handle) devralamaz ve olağan başlangıç aynı önyüklemeye (boot) ait temiz olmayan bir makbuzu reddeder. Hayatta kalan uygulamaları durdurmadan önce çökme kanıtlarını koruyun ve düğüme özgü bir boşaltma ve geri alma hazırlayın.

launchd kullanan macOS veya systemd sistem servisleri kullanan Linux üzerinde `omnitron backend owner-reconcile prepare <worker-pids>` özel bir kurtarma planını mühürler. Node dışı süreçler de dahil olmak üzere, çökme öncesi kaydedilmiş her uygulama, worker ve alt (descendant) PID'yi virgülle ayrılmış bir liste olarak sağlayın. Plan; süreç ömürlerini, ana bilgisayar önyüklemesini, yapılandırılmış servisleri, controller günlüğünü ve temiz olmayan sahip makbuzunu bağlar. Linux ayrıca yapılandırılmış cgroup'ları kaydeder; macOS ise launchd etki alanını (domain), yerel önyükleme oturumunu, gözlemlenen alt süreçleri ve bunların tutulan süreç gruplarını kaydeder. Komut yalnızca özel plan/mühür kayıtlarını yazar; SQLite açmaz, servisleri durdurmaz veya uygulamalara sinyal göndermez. Değiştirilmiş veya eski mühürsüz planlar yeniden hazırlık gerektirir.

Ayrı olarak onaylanan boşaltmadan sonra `omnitron backend owner-reconcile acknowledge <absolute-plan>`, eski sahip kimliklerinin sonlanmış olmasını, yapılandırılmış her iki servisin de durdurulmuş olmasını, gözlemlenen sahiplik gruplarının boş olmasını, kaydedilmiş her ömrün sona ermiş olmasını ve yürütme soketlerinin çekirdekte bulunmamasını gerektirir. Bilinmeyen veya eksik gözlemler ya da değişmiş yapılandırma, günlük, önyükleme oturumu veya plan kurtarmayı reddeder. Yalnızca bayat (stale) olduğu kanıtlanmış bir sahip soketi kaldırılabilir. Özgün temiz olmayan makbuz arşivlenir; temiz bir kapanışı iddia edecek şekilde asla değiştirilmez.

macOS'ta bu kanıt, sağlanan kimlikleri, gözlemlenen alt süreçleri ve tutulan süreç gruplarını kapsar. Sıradan launchd kullanıcıları cgroup eşdeğeri bir kapsama (containment) sahip değildir: o grupta hiçbir zaman kaydedilmemiş, halihazırda ayrılmış (detached) ve üst süreci değişmiş (reparented) bir süreç güvenilir bir şekilde keşfedilemez. Bağımsız olarak kaydedilmiş alt süreçleri dahil edin ve boşaltmayı denetleyin; boş dönen bir süreç adı aramasını kanıt olarak değerlendirmeyin. Yerel `ps`, `launchctl`, `sysctl` ve `lsof` gözlemlerinin tümü başarılı olmalıdır.

macOS önyükleme sınırı (boot fence), süreç ömrü incelemesiyle paylaşılan `kern.bootsessionuuid` değerini kullanır. Geçmiş `kern.boottime` metni aynı çekirdek çalışmaya devam ederken kayabilir; değişmiş bir zaman damgası asla yeniden başlatmayı kanıtlamaz. Kirli bir eski makbuz, metni farklı olsa bile açık uzlaştırma gerektirir. Yeni bir plan, özgün makbuzun tamamını ve karma (hash) değerini korurken geçerli UUID'yi bağlar. Önyükleme zamanı metnine dayalı eski planlar yeniden hazırlanmalıdır. Gerçekten temiz olan eski makbuzlar normal başlangıç için uygun kalır. Eski veya hatalı biçimlendirilmiş günlük yazıcı (log-writer) kimlikleri PID'leri canlı olduğu sürece doğrulanmamış kalır; tanılama çıktıları belirsizliği açıklar ve kurtarma yalnızca yerel düzeyde süreç sonlanması kesinleştikten sonra ilerler.

Uyumlu bir yedek sahip, uygulamaları başlatmadan önce onayı (acknowledgment) bir çekirdek kilidi altında bir kez tüketir. Linux `flock` kullanır; macOS ise yerel `lockf` kullanır. Helper çıktıktan sonra Node kilitli dosya tanımlayıcısını tutar; süreç ölümü, bir kilit dosyasını silmeden veya bayat bir PID'ye güvenmeden kilidi serbest bırakır. Kalıcı bir tüketim kaydı, son onay yayımı başarısız olduğunda yeniden oynatmayı (replay) da önler. Bu özel kayıtlar kazara oluşan yarış durumlarına ve kesintiye uğramış kurtarmalara karşı koruma sağlar; aynı dosya sistemi UID'sine sahip başka bir sürece karşı doğrulama kanıtı (attestation) değildir.

Başarısız bir başlangıç yeni bir plan ve yeni yerel kanıtlar gerektirir. Bu kurtarma sözleşmesine sahip olmayan eski bir çalışma zamanı, yalnızca bir yedek çalışma zamanı gerçekten temiz bir kapanış tamamladıktan sonra geri yüklenebilir. Başka bir sahip çökmesinden sonra koşulsuz bir eski ikili dosyaya (binary) geri alma sözü vermeyin. Öksüz süreçlerin otomatik olarak devralınması uygulanmamıştır.

Bkz. [gereksinimler, ilk geçiş ve kurtarma](./backend-handoff.md).

## Yerel çalışma zamanı güncellemeleri {#local-runtime-updates}

`omnitron runtime` doğal yapıt doğrulamasının sahibidir. `omnitron runtime update`
ise yerel denetimin, Console'un ve kayıtlı yığınların gözden geçirilmiş geçişini
üstlenir.

| Komut | Sonuç |
| --- | --- |
| `omnitron runtime verify <directory>` | Adayı çalıştırmadan mühürlü dosyaları, bağlantıları, çalıştırılabilir bitleri ve ana makine uyumluluğunu doğrular |
| `omnitron runtime update prepare <runtime>` | Doğrulanmış adayı kurar ve mevcut kurulumu, yığın seçimlerini, altyapıyı ve kurtarma planını kaydeder |
| `omnitron runtime update apply <digest>` | Tam olarak o SHA-256 planını yeniden denetler ve bir kez uygular |
| `omnitron runtime update status [digest]` | Kalıcı makbuzu çevrimdışı okur. Bir özet (digest) verilmesi kurulu adayı da denetler. |
| `omnitron runtime update reconcile <digest>` | Herhangi bir işlemi durdurmadan, başlatmadan veya yeniden oynatmadan, hizmet verdiği tam olarak gözlemlenmiş adayı kabul eder |
| `omnitron runtime update recover <digest>` | Kapanmadan önce kesintiye uğramış kabulü serbest bırakır ya da bir süreç geçişinin ardından önceki kurulumu geri yükler ve inceler |

Yerel bir güncelleme sırasında ilerlemeyi izlemek için `omnitron runtime update status`
komutunu çalıştırın. Aracılar (agents), daemon kapalıyken veya aday kullanılamıyorken
bile makbuzu okumak için `omnitron --json runtime update status --journal` komutunu
kullanabilir. `receipt.phaseEnteredAt`, güncelleyicinin her aşamaya ilk girdiği
zamanı kaydeder. Doğrulanmış bir çalıştırılabilir dosya yolu için
`omnitron --json runtime update status <digest>` isteğinde bulunun.

Güncellemeyi hazırlamak için Xec'i temiz bir Omnitron deposu (checkout) üzerinden
çalıştırın.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

Uygulamadan önce döndürülen kapsamı, hazırlık koşullarını ve kurtarma sınırlamalarını
gözden geçirin. `pnpm exec xec update local-sync --review <digest>` geçişi
gerçekleştirir ve listelenen uygulamaları yeniden başlatabilir. Kesintiye uğramış
bir yanıtın ardından `pnpm exec xec update local-sync --status` komutunu inceleyin;
sonucu belirsiz bir işlemi tekrarlamayın. Aday gözden geçirilmiş durumu zaten
sunuyorsa `pnpm exec xec update local-sync --review <digest> --reconcile` komutunu
kullanın. Geri yükleme için `pnpm exec xec update local-sync --review <digest> --rollback`
kullanılır. Önbellek dizini yalnızca geçerli kullanıcıya özel olmalıdır. Xec, aynı
commit ve doğal Node üreticisi için doğrulanmış bir çalışma zamanını yeniden kullanır;
değiştirilmiş bir çalışma kopyası yeni bir hazırlık gerektirir. Geliştirme çalışma
kopyasında, tam olarak o commit, platform, mimari ve Node sürümü için tamamlanmış
yerel sürüm derlemesini de keşfeder. Baytlar, başka bir derleme, arşiv kopyası
veya CI isteği olmadan kullanımdan önce yerel olarak doğrulanır. Seçilen geçersiz
bir yapıt, sessizce farklı bir derlemeye geri dönmek yerine doğrulamada başarısız
olur. Hazırlama işlemi çalışma zamanını etkinleştirmez.

**Omnitron 0.4.13 sürümünden itibaren:** ana makine hazırlığı, doğrulanmış hedefinin
süreç-yerel dosya sistemi kanıtını korur. Yeniden kullanım, aynı içerikleri tekrar
okumadan her girdinin kimliğini, izinlerini, sahipliğini ve değişiklik zamanını
denetler. Değiştirilen bir dosya, bağlantı veya bildirim (manifest) bu kanıtı
geçersiz kılar; eski baytları geri yüklemek kanıtı yeniden canlandıramaz. Yeni bir
süreç veya ayrı bir kopya bağımsız olarak doğrulama yapar. Serileştirilmiş bir yol
ve SHA-256 değeri, doğrulamanın atlanması için hiçbir zaman yetki vermez.

Paketleme işlemi en fazla dört bağımsız paketi birlikte kopyalar. Kurulum ise en
fazla 16 normal dosyayı birlikte diske yazar (flush), ardından alt öğelerinden
sonra dizinleri yazar. Her aşama, hata döndürmeden önce kabul edilmiş G/Ç
işlemlerinin tamamlanmasını bekler ve kurulum yalnızca doğrulama ile kalıcılık
başarılı olduktan sonra yayınlanır. Bu sınırlar, yedekleme, canlı durum veya geri
alma kabulünü değiştirmeden seri işi azaltır.

`1ffcb13c` içeren Omnitron depo derlemelerinde `local-stage`, mühürlü çalışma
zamanı kurulur kurulmaz kurulum makbuzunu döndürür. `local-sync` ise gözden
geçirilmek üzere hazırlanmış planı döndürür. Geçici derleme dizinini ayrı bir süreç
geri kazanır. Temizliği incelerken aynı `OMNITRON_DEV_CACHE` değerini koruyun.

Kayıtlı her çalışma alanını, son kaldırma denemesini ve varsa hataları görmek için
`pnpm exec xec update local-cleanup --status` komutunu çalıştırın. Bir kesintinin
ardından devam etmek için `pnpm exec xec update local-cleanup` çalıştırın. İşçi
(worker), kaldırmadan önce dizinin kimliğini ve derleme kilidini denetler. Kurulu
çalışma zamanı ve güncelleme makbuzu temizlik boyunca kullanılabilir kalır.

Hazırlama, çalışan işler açısından salt okunurdur. Planı, güncellemeyi uygulamanın
iptal edebileceği yerel sahiplikteki yedekleme girişimlerini tam adlarıyla belirtir.
Geri yüklemeler, bilinmeyen sonuçlar ve yerel sahipliği doğrulanmamış işlemler
kabulü engellemeye devam eder; bunlar hiçbir zaman başarılı bir iptal olarak
değerlendirilmez.

Hazırlanan uygulamanın sağlığı, son doğrulamaya kadar kabul alt sınırı olarak
kalır. `apply` sırasında daha kötü bir sağlık durumu, kabul veya süreç
değişikliklerinden önce reddedilir; gözden geçirilmiş plan daha zayıf bir temel
çizgiyle değiştirilmez. Tek başına iyileşme, özeti (digest) korur. Uygulama
nesli, yapılandırma, roller ve altyapı dahil diğer değişiklikler yine mevcut
denetimleri gerektirir. Bu durum bir işçi rotasyonunu daha önceki bir planla
uyumlu hale getirmez. Bkz. [uygulama ve etkinleştirme sınırları](./backend-handoff.md#choose-the-update-mechanism).

Özel yeniden başlatma anlık görüntüsü tam bütünlük özetini korur. Yeniden başlatma
niyetini karşılaştırırken yalnızca proje `loadedAt` zaman damgaları hariç tutulur;
böylece özdeş tanımların yeniden yüklenmesi bir planı geçersiz kılmaz. Yapılandırma,
başlatma sırası, ortam, sürüm seçimleri ve sahip/envanter kimlikleri bağlı kalır.

Son kabul; rolleri, uygulamaları, sağlığı, kaynak izlemelerini, korunan başlatma
tanımlarını, Console'u ve doğal kapsayıcıları tek bir 15 dakikalık süre sınırı
altında gözlemler. Açıkça bekleyen bir başlatma veya hazırlık gözlemi bu süre
bütçesi içinde sonuçlanabilir. Değişen niyet veya yabancı sahiplik derhal
reddedilir. Kaybolan bir okuma veya süresi dolan bir gözlem, muhtemelen sağlıklı
olan bir adayı otomatik olarak emekliye ayırmadan `recovery-required` kaydeder.
Makbuzu inceleyin ve eksiksiz hizmet durumunu uzlaştırın ya da kurtarma isteyin;
her iki işlem de belirsiz bir başlatmayı tekrarlamaz.

`af43c7e3` ile derlenmiş bir CLI, süresi dolan bütçeyi `details.timeoutMs`
alanında bildirir. Bir alt sistem bekleyen bir gözlem sağladığında,
`details.lastObservation` bunun aşamasını, nedenini ve bildirilen tüm PID'leri
tanımlar. Güncellemeyi çevrimdışı incelediğinizde aynı neden `receipt.error`
alanında görünür. Bir `console` gözlemi bekleyen bir Console yayınını
tanımlayabilir. Bir `applications` gözlemi ise yeni bir süreç nesli bekleyen
uygulamayı adlandırabilir.

Gözden geçirilmiş özetin uygulanması ilk olarak `draining` durumunu kaydeder.
`d52ccdde` içeren derlemelerde, `consolePublication` barındıran bir plan, mevcut
Console ve uygulamalar hizmet verirken yeni nginx kapsayıcısını tahsis eder.
Kapsayıcının doğal kimliği, bağlantı noktası, yapılandırması ve bağlanan
derlemesi planla eşleşmelidir. Makbuz, tahsisin ne zaman başlayıp bittiğini
`consoleAllocation.target` içinde kaydeder. Eski Console adresini serbest
bıraktığında, denetleyici aynı kapsayıcıyı başlatır ve derleme damgasını HTTP
üzerinden okur. Kaybolan bir Docker yanıtı, kaydedilen kimliğe göre uzlaştırılır.

`d52ccdde` çalıştıran bir macOS örneğinde, orijinal nginx kapsayıcısı Console
adına ve bağlantı noktasına hâlâ sahipken launchd hizmeti durdurmayı
tamamlayabilir. Bu durumda güncelleme `The canonical Console belongs to another allocation`
hatasını bildirir ve uygulama başlatmayı bekletir. Aynı hata bu derlemede
kurtarmayı da engelleyebilir. Operatör destekli kurtarma planlamadan önce
`plan.consolePublication.containerId` içindeki orijinal kimliği, tahsis
makbuzunu ve HTTP üzerinden sunulan derlemeyi inceleyin. Hizmet veren kimlik
belirlenene kadar mevcut kapsayıcıyı ve yapılandırmasını koruyun.

`d1068168` ile derlenen koordinatör, denetimli kapanmanın ardından genel adı hangi
kapsayıcının tuttuğunu doğrular. Seçilen denetleyiciyi başlatmadan önce gözden
geçirilmiş önceki kapsayıcıyı tam Docker kimliğiyle serbest bırakır. Docker yanıtı
kaybederse, kurtarma aynı emekliye ayırma makbuzunu kullanarak bu kimliği gözlemler.
Genel adda farklı bir kapsayıcının bulunması işlemi engeller. Hazır bir tahsisin
yeniden denetlenmesi, ilk hazır olduğu zamanı korur.

Kabul sırasında denetleyici yeni yedeklemeleri duraklatır ve planda listelenen
tamamlanmamış girişimleri iptal edebilir. Halihazırda tamamlanmış bir girişim
yeniden oynatılmadan gözlemlenir. Denetleyici daha sonra herhangi bir süreci
durdurmadan önce taze bir kurtarma sertifikası ve değişmemiş yeniden başlatma
niyeti gerektirir. Yeni bir yedekleme girişimi veya değişen etkin revizyon yeni bir
gözden geçirme gerektirir. Hizmet veren denetleyici bu kabul sözleşmesi için
`runtimeRestartAdmissionProtocol: 1` bildirir.

Duraklatma, arka uç değişiminden etkilenmeden sürer: yeni denetleyici, zamanlamaları
geri yüklemeden ve yedekleme etkilerini kabul etmeden önce aynı doğal güncelleme
makbuzunu okur. CLI yanıtı kaybolmuş olsa bile, `accepted`, `rolled-back` veya
`aborted` kalıcı olarak yazıldıktan sonra kayıtlı zamanlamalar devam eder. Bekletme
sırasında tek bir kapsamlı gözlemci, bir saniye sonra makbuzu yeniden denetler.
Bilinmeyen yedekleme taleplerini asla temizlemez veya operatörün zamanlamalarını
yeniden yazmaz. `omnitron backup schedules` duraklatmayı bildirir; JSON `admission`
alanı, güncelleme özetini/aşamasını veya kanıt eksik ya da geçersizse bir
`unconfirmed` nedenini içerir.

Kabul kapanmadan önce başarısız olursa, güncelleme kendi duraklatmasını serbest
bırakır ve `aborted` kaydeder; uygulamalar geri alma amaçlı yeniden başlatma
olmadan çalışmaya devam eder. Kaybolan bir serbest bırakma onayı makbuzda
`draining` durumunu bırakır. Bu aşamanın kurtarılması, uygulamaları durdurmadan
veya geri yüklemeden yalnızca aynı planın kabulünü serbest bırakır.
`omnitron backend status` tüm etkinliği ve kurtarma engelleyicilerini bildirmeye
devam eder.

Her yığın zaten tam olarak kaydedilmiş altyapı koruma gözden geçirmesine sahip
olmadığı sürece, geri alma arka ucu da gözden geçirilmiş yığın başlatmayı
desteklemelidir. Yeni bir aday kurmak bu yeteneği önceki çalışma zamanına eklemez.
Daha eski bir kurulum için önce
`pnpm exec xec update local-check <sealed-runtime>/packages/0/dist` komutuyla
yalnızca arka uca yönelik bir geçişi denetleyin. Bu geçiş gözden geçirilip
etkinleştirildikten sonra `local-sync` komutunu yeniden hazırlayın. Yalnızca arka
uca yönelik adım, sahibi ve uygulamaları korur; sonraki yerel plan bunların
yeniden başlatılmasını kapsar ve sahip geri alması için yükseltilmiş arka ucu
muhafaza eder. Kapsamı ve kurtarma sözleşmesi için bkz. [arka uç devri](./backend-handoff.md).

Programatik doğrulayıcılar, `@omnitron-dev/omnitron/runtime-artifact` modülünden
`verifyRuntimeArtifact` veya `inspectRuntimeArtifact` işlevlerini içe aktarır.
İkincisi, doğrulanmış bir dosya sistemi anlık görüntüsü için bir `assertUnchanged()`
denetimi döndürür. Değiştirilmiş bir anlık görüntü kanıtı geçersiz kılar; bu,
çalıştırmak veya etkinleştirmek için kalıcı bir yetki değildir.

## Dağıtımı izleme {#trace-a-deployment}

**Projects → Deployments** bölümünü açın ve hedef yığını (stack) seçin. Sürüm kimliğini (release ID) ve alıcıyı takip ettiğiniz işlemle eşleştirin. Tamamlanan bir aktarım yalnızca teslimatı doğrular. Pencereyi kapatmadan önce her neslin (generation) başlatılmasını ve sağlığını kontrol edin.

| Aşama | Komut ve kanıt |
| --- | --- |
| Derleme | `omnitron release plan-build <project> <stack>` seçilen yayınlayıcı (issuer) ile sabitlenmiş proje ve çerçeve (framework) commit'leri için bir Pipeline tanımı yazar. Kaydetmeden önce çıktı dosyasını gözden geçirin. |
| İnceleme | `omnitron pipeline show <id>` ortam değerleri dahil kaydedilmiş bir tanımı okur. Çıktıyı gizli tutun. Bir çalıştırma için `omnitron pipeline status <runId>` kullanın. |
| Kurtarma kopyasını doğrulama | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` kayıtlı düğümlerdeki durdurulmuş PostgreSQL ve MinIO kopyasını doğrular. |
| Geçiş (migration) provası yapma | `omnitron stack prepare-rehearsal <project> <stack> <release>` fiziksel doğrulama çalıştırmasını kullanır. Ardından `omnitron stack rehearse-migrations <project> <stack> <release>` gözden geçirilmiş uygulama kayıt defterini bu özel kopya üzerinde çalıştırır. |
| Yazma işlemlerinden sonra dönüşü test etme | `omnitron stack plan-recovery <project> <stack> <release>` dönüş sürümüne, yoklama (probe) commit'ine ve QA düğümüne bağlı bir tanım üretir. QA adımı, sabitlenmiş doğrulayıcı ve girdi ile `omnitron pipeline qualify-recovery` komutunu çalıştırır. |
| Kabul kontrolü | `omnitron stack check-release <project> <stack> <release>` hedefin bu sürümü kabul edip etmediğini bildirir. Herhangi bir şeyi durdurmadan önce engelleyicileri gözden geçirin. |

### Kayıp yanıtı kurtarma {#recover-a-lost-reply}

Öncelikle `omnitron pipeline reconcile <runId>` ile özgün çalıştırmayı inceleyin. Mutabakat (reconciliation) makbuzları okur. Eksik bir yanıt tek başına alıcının halihazırda işlem yapıp yapmadığını söyleyemez.

- Seçilen bir sürüm için `omnitron stack confirm-start <project> <stack>` ile **çalışan nesilleri doğrulayın**. Özgün `--release`, `--manifest` özetini (digest) ve `--node-id` değerini sağlayın. Bu işlem başka bir kopya başlatmadan çalışan uygulamaları kontrol eder.
- Tam bir durdurma için `omnitron stack confirm-stop <project> <stack>` ile **özgün işlemi doğrulayın**. `--operation`, `--source-node` ve `--source-host` değerlerini gözden geçirilen durdurma işlemiyle eşleştirin.
- Kesintiye uğramış bir yerel güncelleme için `omnitron runtime update resume-apps <digest> <project> <stack>` bir ön koşul başarısız olduktan sonra atlanan uygulamaları önizler. `--review` sağlamadan önce önerilen listeyi doğrulayın.

### Kesintiye uğramış kurulumu inceleme {#inspect-an-interrupted-installation}

Kesintiye uğramış bir pasif aşama için nitelikli bir denetçiyle `omnitron fleet rollout inspect-stage-fence <node>` kullanın. Karşılık gelen Linux yönetici komutu `omnitron service inspect-stage-fence` şeklindedir. `omnitron fleet rollout recover-stage-fence` veya yerel karşılığı `omnitron service recover-stage-fence` komutunu kullanmadan önce gözlemi saklayın ve ana bilgisayar (host) ile yeniden başlatma kanıtlarını doğrulayın.

`omnitron service recover-installation` yanıt vermeyen bir kurucuyu ve kira (lease) kaydını inceler. Kayıtlı örnek üzerinde yalnızca incelenen kira kaydını sonlandırın. Dahili `omnitron fleet retain-bundles` adımı yönetilen iş akışına aittir. Makbuzunu çalıştırmayla birlikte saklayın.

## Daemon yaşam döngüsü {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

Daemon'u arka planda başlatır. Geçerli çalışma dizininde veya herhangi bir üst dizinde `omnitron.config.ts` dosyasını otomatik olarak algılar.

| Seçenek | Etki |
| --- | --- |
| `-c, --config <path>` | `omnitron.config.ts` için açık yol |
| `-p, --project <name>` | Başlangıç proje adı (varsayılan: CWD'den otomatik algılama) |
| `-f, --foreground` | Daemon'u terminale veya süpervizöre bağlı olarak çalıştır |
| `--no-infra` | Docker altyapı sağlamasını (provisioning) atla |
| `--no-watch` | Daemon genelinde dosya izlemeyi devre dışı bırak |
| `--master` | İlk çalıştırma: bir kümede master olarak yapılandır |
| `--slave [host:port]` | İlk çalıştırma: slave olarak yapılandır; isteğe bağlı master adresi |
| `--webapp` / `--no-webapp` | Otomatik konsol arayüzü (console UI) başlatmayı aç/kapat |

Ön planda başlatma, kontrolü CLI çıkış işleyicisine değil daemon yaşam döngüsüne devreder. Süreç, başlatma sonrasında RPC sunmaya devam eder; kapatma işlemini Titan yönetir. Daemon zaten çalışıyorsa, başka bir `up --foreground` çağrısı bu durumu bildirir ve ikinci bir denetleyici başlatmadan döner.

### `omnitron down` {#omnitron-down}

Daemon'u durdurur — tüm projeleri, yığınları ve altyapı kapsayıcılarını (container) düzgün bir şekilde durdurur.

### `omnitron release preflight` {#omnitron-release-preflight}

Araç kullanılabilirliğini, yapılandırılmış derleyici (builder) kapasitesini, etkin ve kuyruktaki işleri ve paylaşımlı depo (shared-store) yayınlama desteğini inceler. Bir pipeline içinde `--json` kullanın.

### `omnitron release builds` {#omnitron-release-builds}

Denetleyici işlerini listeler; isteğe bağlı olarak tek bir projeyle sınırlandırılabilir. Bir ajan veya CI istemcisinde `--json` kullanın.

### `omnitron release job` {#omnitron-release-job}

Kimliğe (ID) göre tek bir işi okur. İş tamamlanana kadar aşamaları gözlemlemek için `--follow` kullanın.

### `omnitron release stop-build` {#omnitron-release-stop-build}

Kuyruktaki veya çalışmakta olan belirtilen işi iptal eder. Diğer projeler kendi yuvalarını (slot) korur.

### `omnitron stack check-release` {#omnitron-stack-check-release}

Belirtilen bir proje, yığın ve sürüm kimliği için kabul durumunu kontrol eder. Bu işlem, Console dağıtım iletişim kutusuyla aynı salt okunur yöntemi kullanır. Reddedilme durumunda çıkış kodu sıfırdan farklıdır.

### `omnitron ping` {#omnitron-ping}

Daemon'un hayatta olup olmadığını yoklar. Çıkış kodu `0` = çalışıyor, sıfır dışı = durmuş.

### `omnitron kill` {#omnitron-kill}

Daemon sürecini zorla sonlandırır. Yalnızca `down` yanıt vermediğinde kullanın.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

Platform süreçlerini işletim sistemine kaydeder. Yerleşik (resident) modda, sahip (owner) uygulamaları çalışır durumda tutarken bağımsız koruyucu (guardian) arka ucu (backend) denetler. Bağlı (coupled) modda, daemon uygulama süreçlerinin de sahibidir; bu nedenle arızalanması uygulamaları kesintiye uğratabilir. İşletim sistemi denetimi ve uygulama denetimi ayrı sorumluluklara sahiptir.

| Komut | Etki |
| --- | --- |
| `omnitron service install` | İşletim sistemi denetimini kaydeder; yerleşik mod, durdurulmuş bir arka uç ve sahip gerektirir |
| `omnitron service install --prepare` | Süreçleri durdurmadan bağımsız sahip/arka uç servis tanımlarını hazırlar |
| `omnitron service install --prepare --owner-runtime <sha256>` | Kurulu bir sahip sürümünü seçilen koruyucu/arka uçtan ayrı olarak hazırlar |
| `omnitron service publish-system-plan <previous-record> <target-record>` | Ayrılmış Linux servis hesabı, denetlenmiş gözetim kaydını yayınlar ve öncekini saklar. |
| `omnitron service system-pair <action>` | Ana bilgisayar yöneticisi ayrılmış systemd çiftini inceler, kurar veya başlatır. Kurulum ve başlatma tam inceleme gerektirir. |
| `omnitron service uninstall` | Denetlenen daemon'u durdurur ve servisi kaldırır |
| `omnitron service status` | İşletim sisteminin denetim yapıp yapmadığını ve ne bildirdiğini gösterir |

Hazırlama işlemi varsayılan olarak her iki rolü de seçilen mühürlü çalışma zamanına (sealed runtime) atar. `--owner-runtime`, halihazırda kurulu ve doğrulanmış başka bir sahibi tam SHA-256 değeriyle seçer. Yerel yürütülebilir dosyası ve beyan edilen yetenekleri, seçilen arka ucu karşılamalıdır. Gözden geçirilmiş kapatma işleminden sonra aynı sahip özeti (hash), seçilen arka uç özeti ve servis kapsamıyla kurulum yapın. Farklı kurulu rolleri incelemek için durdurulmuş durumdayken `service install --prepare` komutunu tekrarlayın. Kaydedilen plan hâlâ aynı örneğe, çalıştırma dizinine, kapsama ve yerel servislere ait olmalıdır; geçerli kabukta bulunmayan gizli bilgiler (secrets) dahil olmak üzere doğrulanmış özel ortamı birebir korunur. Geçersiz kayıtlı veriler hazırlamayı reddeder. Kurulum, çalışma zamanı işlem kilidi altında katı rol eşleştirmesini korur ve durdurulmuş süreçler ile sakin (quiescent) yerel servisler gerektirir; yalnızca eksik bir PID yeterli değildir. Servisleri durdurmaz, bir yedek (fallback) seçmez veya eski bir sahibin yeteneklerini otomatik olarak yükseltmez. Yalnızca arka ucu ilgilendiren güncellemeler `backend upgrade` kullanır ve mevcut sahibi korur.

| Platform | Yazılan dosya |
| --- | --- |
| macOS | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` konumundaki LaunchAgent |
| Linux | `~/.config/systemd/user/omnitron-daemon.service` konumundaki systemd kullanıcı birimi |

**Yeniden başlatmalar yalnızca çökme durumundadır**; dolayısıyla `up` ve `down` eski anlamlarını korur. Düzgün bir `omnitron down` komutu 0 koduyla çıkar ve kapalı kalır; bir çökme veya `SIGKILL` ise olağandışı şekilde çıkar ve yeniden başlatılır (launchd üzerinde `KeepAlive={SuccessfulExit:false}`, systemd üzerinde `Restart=on-failure`). Servisi kurmak `down` komutunu elinizden almaz.

Bağlı modda süpervizör, `omnitron up` komutunun dallandırdığı (fork) aynı `daemon-entry.js` dosyasını çalıştırır — iki başlatıcılı tek bir daemon kod yolu — ve bu giriş noktası tek örnekli bir PID koruması (pid guard) tutar; böylece ikisi hiçbir zaman aynı anda bağlanamaz.

## Geliştirme SDK'sı {#development-sdk}

Omnitron 0.4.9 itibarıyla, bir kaynak uygulamasını başlatmak veya yeniden başlatmak,
başlatma öncesinde mevcut esbuild bağlamlarını yeniler. Uygulama kaynak dosyaları
değişmemiş olsa bile onarılan bir paket kurulumu yeniden çözümlenir. CLI ve RPC
yalnızca çevrimiçi olduğu doğrulanan uygulamalar için başarı bildirir; yeniden denemeden
önce başarısız olan veya devam eden bir başlatmayı inceleyin.

| Komut | Sonuç |
| --- | --- |
| `omnitron sdk init` | Tüketici çalışma alanı pnpm kancasını ve dağıtım kilit dosyasını hazırlar |
| `omnitron sdk dev [checkout]` | Yerel bir SDK seçer ve izler; `--stack <name>` izlenen yerel uygulamaların yenilenmesini etkinleştirir |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK'yı derler, gözden geçirilmiş altyapı üzerinde durdurulmuş bir yerel çalışma ağacını başlatır ve izlemeye devam eder. Tek seferlik çalıştırma için `--no-watch` ekleyin. |
| `omnitron sdk status [--stack <name>]` | İçe aktarmaları doğrular ve etkin kaynağı gösterir. Bir yığın için, SDK çıktılarını ve mevcut sahip nesillerini kayıtlı yenileme alındılarıyla karşılaştırır. Genel `--json` bayrağını destekler. |
| `omnitron sdk prepare [checkout] --check` | Sonraki geliştirme seçiminin bir kurtarma anlık görüntüsüne ihtiyaç duyup duymadığını kontrol eder. Tüketiciler hizmet verirken bunu korumak için `--check` bayrağını atlayın. |
| `omnitron sdk reconcile --stack <name> --check` | Kayıtlı bir SDK başlatmasını sahibe karşı inceler. Onaylanmış bir başlatmayı kesinleştirmek için `--check` bayrağını atlayın. |
| `omnitron sdk adopt --stack <name> --check` | Tüketiciler durdurulmuş durumdayken mevcut dosyaları gözden geçirir. `--review <digest>` gözden geçirilen durumu kabul eder ve önceki belirsiz denemeyi geçmişte saklar. |
| `omnitron sdk registry` | Dondurulmuş kayıt defteri kurulumunu geri yükler |
| `omnitron sdk vendored` | Kaydedilmiş SDK arşivlerini geri yükler ve kilit dosyası bütünlüğünü, kurulu dosyaları ve geçişli paketleri doğrular |
| `omnitron sdk recover [--stack <name>]` | Yeniden derleme veya kurulum yapmadan saklanan SDK baytlarını ve bağımlılık bağlamalarını geri yükler |

Her komut `--project-dir <path>` parametresini kabul eder. Geliştirici seçimi makineye yereldir.
İzleyici `sdk dev` komutunun ön planında çalışır; seçimi kaydetmek arka planda bir izleyici
oluşturmaz. Bu komutu çalışır durumda tutun veya çıktıktan sonra yeniden başlatın.

`recover`, doğrulanmış dosya sahipliğine ve durdurulmuş kaynak uygulamalara sahip, saklanan
bir geçiş gerektirir. `--stack` ile adlandırılmış yerel yığını da denetler. Kesintiye uğramış
bir derleme veya kurulum öncesinde sahipliği kaydedilmemiş çıktıları ya da ilgisiz düzenlemeleri
üzerine yazmayı reddeder. Kurtarma yalnızca baytları ve bağlamaları geri yükler; uygulamaları
yeniden başlatmaz veya çalışmaya hazır olduklarını onaylamaz. Çalışmaya devam etmeden önce
`sdk status` çıktısını ve gözden geçirilen yığın durumunu inceleyin.

Omnitron 0.4.9 itibarıyla `sdk status` ayrıca mevcut Turbo derleme girdilerini,
yerel Node üreticisini ve çıktı özetlerini (digest) doğrular. Yalnızca kaydedilen derleme
kontrol noktasıyla eşleştiklerinde güncel bir derleme bildirir. Değişen kaynaklar veya
bağımlılıklar, tamamlanmamış bir derleme ya da daha eski bir kontrol noktası, yeniden derleme
için `sdk dev` çalıştırılmasını gerektirir; inceleme hiçbir zaman kurulum, derleme veya
uygulama yeniden başlatması yapmaz.

SDK izleme, dosya sistemi gözlemi için Xec Loader kullanır. Omnitron 0.4.9 itibarıyla izlenen dizinler ve paylaşılan dosyalar Turbo görev grafiğini takip eder; bir değişikliğin derleme gerektirip gerektirmediğine Turbo girdileri karar verir. Üreticiler ve paylaşılan yapılandırma dahil olmak üzere derleme girdilerini Turbo'da tanımlayın. Desteklenmeyen veya sınırlandırılmamış izleme kökleri açık bir hata üretir. Atomik kaydetmeler algılanır, değişiklikler birleştirilir ve derleme sırasında yapılan düzenlemeler daha sonra işlenir. Üretilen çıktılar ve kurulu bağımlılıklar bir yeniden derleme döngüsünü tetiklemez. İptal işlemi izleyicileri kapatır ve etkin derlemenin tamamlanmasını bekler.
Bkz. [yerel SDK geliştirme ve kayıt defteri dağıtımları](./releases.md#local-sdk-development-and-registry-deployments).

## Proje yönetimi {#project-management}

*Proje*, birden çok adlandırılmış yığına sahip tek bir depodur. Depoyu bir kez kaydedin;
alt dizin yapılandırmaları bu sahibe yığınlar ekler. Bileşim ve güvenli birleştirme için
bkz. [projeler ve yığınlar](./projects.md).

| Komut | Etki |
| ------- | ------ |
| `omnitron project add <name> <path>` | Bir depoyu bir kez kaydeder |
| `omnitron project configuration list <project>` | Sahip olunan yapılandırma kaynaklarını listeler |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | Tüm kaynak yığınlarını içe aktarır; isteğe bağlı `--registration` daha eski bir ad alanını korur |
| `omnitron project configuration detach <project> <name>` | İçe aktarılan bir kaynağı uygulamaları yeniden başlatmadan bağımsız bir kayıt olarak geri yükler |
| `omnitron project topology` (isteğe bağlı proje, `--stack <name>`) | Yapılandırılmış bağımlılıkları ve kapsam uyarılarını gösterir; genel `--json` bayrağını destekler |
| `omnitron project list` (takma ad `proj list`) | Kayıtlı projeleri listeler |
| `omnitron project remove <name>` | Kaydı kaldırır (dosyaları silmez) |
| `omnitron project scan` | Uygulama önyüklemelerini tarar ve altyapı gereksinimlerini raporlar |

Takma adlar: `omnitron proj`, `omnitron project` ile aynı şekilde çalışır.

## Yığın yönetimi {#stack-management}

*Yığın*, bir proje içindeki adlandırılmış bir ortamdır (tipik
değerler: `dev`, `staging`, `prod`). Yığınlar, dağıtımları ve
altyapıyı projenin uygulamalarının bir alt kümesiyle sınırlandırır.

| Komut | Etki |
| ------- | ------ |
| `omnitron stack list [-p project]` (takma ad `stacks list`) | Tüm projelerdeki tüm yığınlar (`-p, --project` ile filtreleyin) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | Yeni bir yığın oluşturur (`-t, --type local\|remote\|cluster`, varsayılan `local`; `-a, --apps` virgülle ayrılmış adlar veya `all`, varsayılan `all`) |
| `omnitron stack delete <project> <stack>` | Bir yığını siler |
| `omnitron stack status <project> <stack>` | Yığın içindeki uygulama bazlı durum |
| `omnitron stack progress <project> [stack]` | İşlem kimliği ve varsa sürüm kimliği dahil olmak üzere yığın, düğüm ve uygulama başına en son uzak aktarım gözlemi |
| `omnitron stack diagnose <project> <stack>` | Başlatma öncesinde salt okunur ön koşul denetimleri ve planlanan değişiklikler |
| `omnitron stack revalidate <project> <stack> [--review <digest>]` | [Korunan konteyner gözlemlerinin](#revalidate-local) yönetici önizlemesi veya onayı. Uygulamaları bulundukları gibi durdurulmuş veya çalışır durumda bırakır. |
| `omnitron stack prepare-release <project> <stack> <release>` | Yapılandırılmış depodan eksik bir sürümü getirir, hedef kabulünü denetler ve arşivleri yerel bir yığında hazırlar |
| `omnitron stack start <project> <stack> [--release <id>]` | Yığını başlatır. Açıkça belirtilen bir sürüm kalıcı yerel seçim haline gelir. Sonraki başlatmalar bunu yeniden kullanır. |
| `omnitron stack start <project> <stack> --working-tree` | Durdurulmuş bir yerel yığını kayıtlı kaynağından başlatır ve sürüm seçimini temizler. Yalnızca sürüm tabanlı yığınlar bu seçeneği reddeder. |
| `omnitron stack resume <project> <stack>` | Onaylanmış bir küme durdurmasındaki düğümlerde saklanan sürümü sürdürür. Kısmi ve onaylanmamış sonuçlar sıfırdan farklı çıkış koduyla sonlanır. `--json` çıktısında her düğümü inceleyin. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--dry-run] [--review <digest>]` | `--dry-run` ile her hedefi inceler. Varsayılan davranış birimleri koruyarak uygulamaları ve konteynerleri durdurur. Konteynerleri ve sahipliği korurken uygulamaları durdurmak için `--keep-infrastructure` ekleyin. Yürütme için aynı modu ve özeti (digest) kullanın. |
| `omnitron stack runtime <project> <stack>` | Çalışma zamanı ayrıntılarını (konteynerler, portlar) gösterir |

Yalnızca uygulamalara yönelik bir bakım durdurması aynı zamanda otomatik uygulama
sürdürmeyi devre dışı bırakır ve seçili sürümü korur. Arka uç veya sahip yeniden
başlatması uygulamayı tekrar başlatmaz; açıkça `stack start` kullanın. Her iki durdurma
modu da aynı izinleri, gözden geçirmeyi, yürütme çitini (execution fence) ve düğüm
bazlı alındıları paylaşır. Korumayı onaylayamayan eski bir uzak düğüm, yıkıcı bir geri
dönüş almak yerine hazırlık aşamasını engeller.
Bkz. [onaylanmış yığın durdurmaları](./projects.md#confirmed-stack-stops).

### Yerel bir Docker yeniden başlatmasından sonra {#revalidate-local}

Aynı konteynerler tekrar sağlıklı ancak gözlemlenen nesilleri değişmişse,
bir yönetici çalışan arka uç üzerindeki kanıtları gözden geçirebilir.
Bu işlem; kendi altyapısına sahip kayıtlı bir yerel yığın, korunan bir
tahsis ve mevcut bir koruma (preserve) başlangıç onayı gerektirir.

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

Başlatmanın kendi gözden geçirmesi gerekiyorsa, şununla inceleyin:
`omnitron stack start sample dev --infrastructure preserve --dry-run`.

Onaylamak için tam `data.digest` değerini `omnitron stack revalidate sample dev --review <digest>`
komutuna verin. Bu işlem konteynerleri yeniden inceler. Değiştirilmiş bir konteyner veya
değişmiş sahip, yapılandırma ya da giriş (ingress) bağlaması onayı engeller. Hiçbir adım
uygulamaları başlatmaz, konteyner tedarik etmez, sürüm seçmez veya migrasyon çalıştırmaz.

### Korunan altyapı ile yeniden başlatma {#restart-with-preserved-infrastructure}

Saklanan bir sürüm için, yürütmeden önce koruma başlatmasını inceleyin:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

Gözden geçirilen durdurmadan sonra, tam olarak o başlatma için döndürülen özeti (digest) kullanın:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

Koruma başlatması, sürüm kabulünü ve yerel altyapı kanıtlarını yeniden denetler.
Tedarik, kurulum, migrasyonlar, statik yüklemeler ve ortam tedarikini atlar;
bir uyumsuzluk başlatmayı reddeder. Çalışma zamanı veya kurulu yol değişikliği
önceki özeti geçersiz kılabilir ve yeni bir gözden geçirme gerektirebilir.

`stack stop --keep-infrastructure` koruma ilkesini kalıcı olarak seçer. Düz bir
başlatma veya otomatik başlatma bunu sessizce uzlaştırma ile değiştiremez. Açık
`--infrastructure reconcile`, ayrı olarak gözden geçirilen bir tedarik, kurulum ve
migrasyon işlemidir. Sorumluluk sınırı için
bkz. [altyapı sahipliği](./infrastructure.md#infrastructure-ownership).

İlk başlatmadan önce veya bir ortamı değiştirdikten sonra:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

Aynı rapor Console içinde **Stacks → Diagnose** altında görünür. JSON çıktısı
`checkedAt`, `durationMs`, `status`, yapılandırılmış `checks` ve açık `deferred`
kapsamını içerir. Çıkış kodu `0`, ön koşul denetimlerinin (muhtemelen planlanan
oluşturma/indirmelerle birlikte) geçtiği anlamına gelir; `1` engelleyicilerin bulunduğunu;
`2` ise kanıtların eksik olduğunu veya isteğin başarısız olduğunu gösterir. Başarılı bir
ön koşul denetimi veritabanı migrasyonlarını veya uygulama başlatmayı doğrulamaz.
Herhangi bir tedarik veya migrasyon yapılmaz.

Yerel Docker denetimleri bildirilen konteyner sahipliğini, belirtim değişikliklerini,
sağlık durumunu, imaj ve adlandırılmış birim (named-volume) kullanılabilirliğini, bağlama
noktalarını (bind mounts) ve ana bilgisayar port çakışmalarını içerir. Uzak hedef ana
bilgisayar denetimleri açıkça eksik kalır; `infra inspect` ve `node check` tamamlayıcı
kanıt sağlar. Proje yapılandırması, arka plan hizmetinin yüklenmiş yapılandırmasıdır;
proje yapılandırma dosyalarını düzenledikten sonra yeniden yükleyin.

### Durdurulmuş bir yığını gözden geçirilmiş bir düğüme taşıma {#move-a-stopped-stack}

| Komut | Neyi belirler |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | Nitelikli derleme makinesinde taşınabilir dağıtım bildirimlerini yakalar. |
| `omnitron stack review-host-bindings <project> <stack>` | Sürüm ve alıcı için genel ana bilgisayar yapılandırmasını ve birim özetlerini okur. |
| `omnitron host-config attest <profile>` ve `omnitron host-config receive <ticket>` | Kurulu bir özel yapılandırmayı onaylar ve Linux alıcısında kısa ömürlü pasif bir kurulumu yetkilendirir. |
| `omnitron stack install-host-configs <project> <stack>` | Alıcının biletini kullanarak gözden geçirilmiş ana bilgisayar yapılandırmalarını kurar. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | Standart girdiden okunan tuzlanmış parmak izlerini kullanarak düzenlenmiş Monero mainnet alt adreslerini bir cüzdana karşı denetler. |
| `omnitron stack select-placement <project> <stack>` | Durdurulmuş bir yığının sürümünü ve alıcısını gözden geçirir. Döndürülen özeti `--review` parametresine geçirmek bu yerleşimi kaydeder. |

Bir yerleşim kararı hedefi belirler. Başlatma sonrasında çalışma zamanı sağlığını ve uygulama verilerini doğrulayın. [Sürüm yaşam döngüsü](./releases.md)

## Uygulama yaşam döngüsü {#app-lifecycle}

`omnitron watch`, tek bir uygulama için kaynak izlemeyi kontrol eder. Kaydını incelemek için `omnitron watch status <app>`, süreç çalışırken izlemeyi beklemeye almak için `omnitron watch suspend <app>` ve gelecekteki değişiklikler için bu kaydı geri yüklemek üzere `omnitron watch resume <app> <receipt>` komutunu kullanın.

Bu komutlar bir `[app]` argümanı kabul eder. Uygulama belirtilmediğinde yönetilen **tüm** uygulamalar üzerinde çalışırlar.

0.4.9 sürümünde `start`, `stop` ve `restart` metin çıktısı kullanır. Bir işlem başlatmadan önce `--json` ve `OMNITRON_OUTPUT=json` seçeneklerini reddederler. Ortaya çıkan uygulama durumunu yapılandırılmış biçimde gözlemlemek için `omnitron list --json` kullanın.

| Komut | Etki |
| ----- | ---- |
| `omnitron start [app]` | Çalışan daemon üzerinden belirtilen uygulamayı başlatır. Filo genelindeki bir başlatma, durdurulmuş bir daemon'ı da başlatabilir. |
| `omnitron stop [app] [-f]` | Seçilen uygulamaları durdurur. Zorla durdurma isteğinde bulunmak için `--force` geçirin. |
| `omnitron restart [app]` | Durdur + başlat |
| `omnitron reload [app]` | Belirtilen bir denetimli uygulamayı her seferinde tek bir alt süreç olacak şekilde yeniden yükler. Klasik uygulamalar yeniden başlatılır. Mevcut toplu komut tam bir yeniden başlatma tetikler. |

İsteği tek bir süreç grubuyla sınırlamak için `omnitron start project/test/api` veya `omnitron stop project/test/api` gibi tam bir uygulama adı kullanın. Mevcut bir uygulama, proje yeniden yüklendikten sonra dahil olmak üzere kayıtlı başlatma tanımını kullanır. İki yığın tarafından paylaşılan kısa bir ad, operatörün tam adı seçmesini gerektirir. Kayıtlı bir tanıtıcı eksik olduğunda, `start` ve `restart` eşleşen proje ve yığından bir bildirim kabul eder. Adlandırılmış bir başlatma işlemi daemon'a ulaşamazsa hata ile sonlanır. Daemon'ı `omnitron up` ile başlatmak yapılandırılmış yığınlarını da başlatabilir. Yönetilen her uygulamayı hedeflemek için `omnitron stop all` kullanın. Bu işlemler yanıt veren bir daemon gerektirir. `start` ve `stop`, bağlantı hatasını sıfırdan farklı bir çıkış koduyla bildirir. 0.4.9 sürümünde `restart`, ulaşılamayan bir daemon'ı bildirdikten sonra 0 çıkış kodu döndürebilir; yalnızca bu çıkış koduna güvenmek yerine gözlemlenen uygulama durumunu doğrulayın. İsteği gönderdikten sonra bağlantı kesilirse yeniden denemeden önce `omnitron list` çıktısını inceleyin. Daemon'ı açıkça kapatmak için `omnitron down` kullanın.

Adlandırılmış bir `stop`, geçerli süreç grubunu kontrol eder; etkin bir yığında uygulama dışlamasını kalıcı hale **getirmez**. Daha sonraki bir yığın başlatması veya önyükleme kurtarması bu uygulamayı yeniden başlatabilir. Başarılı bir durdurma alındısını, bir portun veya iş yükü kimliğinin yerine geçecek başka bir süreç için müsait kalacağının garantisi olarak kullanmayın. `stack stop`, **tüm yığın** için kalıcı niyet kaydeder; kardeş uygulamalar etkin kalırken tek bir uygulamayı dışlamanın yerini tutmaz. [Kapsamlı sahip sözleşmesi](./backend-handoff.md#owner-compatibility) daha alt düzeyde bir yalıtım sınırı sağlar, ancak herkese açık uygulama bazlı yaşam döngüsü henüz bu garantiyi sunmamaktadır.

## Bilgi {#information}

| Komut | Etki |
| ----- | ---- |
| `omnitron list` (takma ad `ls`) | Uygulama başına bir satır, ardından topoloji süreci başına bir satır |
| `omnitron status` | Daemon genelinde genel bakış (uygulamalar, çalışma süresi, lider, altyapı) |
| `omnitron config [--json]` | Çözümlenmiş ekosistem yapılandırmasını yazdırır |
| `omnitron init [--force]` | Geçerli dizine bir başlangıç yapılandırması yazar. Mevcut bir yapılandırmanın üzerine yazmak için onay veya açıkça `--force` gerekir. |
| `omnitron init --existing --check` | Mevcut bir paket veya çalışma alanı için çerçeve bildirimlerini ve yapılandırmayı önizler. |
| `omnitron init --existing` | Kayıt için boş bir uygulama ve yığın yapılandırması yazar. |

Üzerine yazma istemini Ctrl+C ile iptal etmek mevcut yapılandırmayı korur ve `130` çıkış durumuyla sonlanır. Etkileşimsiz değiştirme için `--force` gerekir. Omnitron 0.4.15 sürümünden itibaren `--automation`, `--database` ve `--service`, yeni bir [proje başlangıcı](./projects.md#choose-a-project) için bağımsız yetenekler seçer. Mevcut çalışma alanları için [kayıt rehberini](./projects.md#bring-an-existing-project) takip edin.

**`omnitron list` alt satırlarını okuma.** Girintili her satır, uygulamanın süreç topolojisinin bir girdisidir ve sütunlarından ikisi tek bir sayının ifade edemeyeceği bilgiler verir.

`instances > 1` bildiren bir havuz girdisi birden fazla süreç çalıştırır ve satır bunlardan birinin pid'ini yazdırır; bu nedenle canlı çalışan sayısını da gösterir: `transform (worker) ×2`. Bu sayı topolojinin bildirdiği değerden saptığında sarı renkte `×1/2` olarak gösterilir; `doctor` da aynı sapmayı bir bulgu olarak raporlar.

O satırın yeniden başlatmalarını sayan bir mekanizma olmadığında `RST` sütunu `0` değil `-` gösterir. Denetleyici alt süreç başına yeniden başlatma sayısı tutar ve bir havuz denetleyici alt süreci değildir; dolayısıyla bir havuz satırı için doğru yanıt bunun izlenmediğidir. `0` değeri, "hiç yeniden başlatılmadı" ile "sayılmıyor" durumlarının aynı görünmesine yol açardı.

`UPTIME`, uygulamanın değil, satırda pid'i yazdırılan sürecin çalışma süresidir. Bir haftadır ayakta olan bir uygulamanın altında bir saat önce yeniden başlatılan bir alt süreç bir saat olarak görünür.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

Komut, Console **System** ile aynı sınırlandırılmış toplayıcıları kullanır. Adlandırılmış bir düğüm, kimliği doğrulanmış ağ üzerinden sorgulanır. JSON çıktısı hedefi, toplama zamanlamasını, eksiksizliği ve tam anlık görüntüyü içerir. Toplayıcı bazlı hatalar için `snapshot.unanswered` alanını inceleyin. Çıkış kodu 1; erişilemeyen, bayat veya kısmi bir okumayı ya da ana bilgisayar saatinin çok ileride olduğunu gösterir. JSON yine de başarılı olan her ölçümü içerir.

Bir yığın başlatma işlemi de sonucunu JSON olarak sunar. `outcome: "confirmed"`, çalışan bir yığın, bildirilen tüm uygulamaların çevrimiçi olması ve eksik altyapı veya düğüm bulunmamasını gerektirir. Kısmi bir yanıt etkilenen kaynakları içerir ve çıkış kodunu 1 olarak ayarlar. Aktarım zaman aşımı sonucu doğrulanmamış bırakır. İsteği tekrarlamadan önce yığını ve dağıtım geçmişini inceleyin.

## İzleme {#monitoring}

Yerleşik mod, bağımsız sahip ve arka uç koruyucu servisleri kullanır. Hazırlık, çökme kurtarma, sistem kapsamı ve sahip arızası sınırları için [arka uç değiştirme](./backend-handoff.md#independent-os-supervision) bölümüne bakın.

### `omnitron logs [app]` {#omnitron-logs-app}

Günlükleri canlı izler. Daemon'ın kendi günlüğünü okumak için `[app]` argümanını belirtmeyin.

| Seçenek | Etki |
| ------- | ---- |
| `-f, --follow` | Yeni kayıtları akış halinde izler |
| `-n, --lines <N>` | Son N kaydı gösterir (varsayılan `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` veya `fatal` için minimum önem düzeyi. Tam eşleşme için `unknown` veya uygulama tanımlı bir düzey kullanın. |
| `-g, --grep <pattern>` | İleti regex'ine göre filtreler |
| `--file` | Günlük dosyalarından okur (daemon çevrimdışıyken otomatik yedekleme) |
| `--node <name-or-id>` | Kayıtlı bir uzak düğümden çoğaltılmış kayıtları okur; asla yerel dosyalara geri dönmez |

Üretim ortamı tanılaması için tam uygulama tanıtıcısını kullanın:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`, kayıt defteri üzerinden bir düğüm adını veya benzersiz kimlik ön ekini çözümler ve Console ile aynı `OmnitronLogs.streamLogs` sözleşmesini kullanır. `--node` ve `--file` birbirini dışlar. Yerel makine için `--node` seçeneğini kullanmayın. JSON çıktısı kaynağı ve düğümü kaydeder; boş bir sonuç hiçbir isteğin gerçekleşmediğini kanıtlamaz.

### `omnitron monit` {#omnitron-monit}

Canlı TUI panosu — süreç başına CPU / RSS / yeniden başlatma sayılarını gerçek zamanlı gösteren terminal uygulaması. `q` ile çıkılır.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` göstergelerinden oluşturulan bileşik sağlık raporu.

### `omnitron metrics [app]` {#omnitron-metrics-app}

Mevcut CPU / bellek / gecikme / RPC sayaçlarının anlık görüntüsü.

### `omnitron health-check [app]` {#omnitron-health-check-app}

Uygulamanın bildirdiği sağlığı, beyan edilen hazırlık durumunu ve HTTP/TCP erişilebilirliğini denetler. Canlı bir süreç veya HTTP 200 yanıtı, başarısız olmuş bir uygulama denetimini geçersiz kılamaz. Uygulama adı verilmediğinde her yerel uygulamayı ve beyan edilen yığın altyapısını kapsar.

Aynı yapılandırılmış rapor için `omnitron --json health-check [app]` kullanın. Herhangi bir denetim bozulmuş veya sağlıksız olduğunda hem insan okunabilir hem de JSON modları 1 çıkış durumuyla sonlanır; JSON çıktısı tekil denetimleri ve nedenlerini korur.

### `omnitron discover` {#omnitron-discover}

Henüz kayıt defterinde bulunmayan, Omnitron tarafından yönetilen süreçler için bilinen ana bilgisayarlarda Docker + SSH taraması yapar. Mevcut bir filoyu taşırken kullanışlıdır.

## Ölçeklendirme {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

Çalışan bir bootstrap uygulamasında beyan edilmiş bir süreç havuzunu yeniden boyutlandırır. Süreç adı zorunludur; klasik uygulamalar ve tekil süreçler yeniden boyutlandırılamaz. Sayı pozitif bir güvenli tam sayı olmalıdır. Sabit bir havuz, 1 ile yapılandırılmış `maxInstances` (maksimum yapılandırılmadığında beyan edilen boyut) arasındaki değerleri kabul eder. Otomatik bir havuz, beyan edilen başlangıç boyutunu minimum olarak korur ve yapılandırılmış maksimum değeri veya belirtilmediğinde başlangıç boyutunun dört katını kullanır.

Bu işlem, yeniden başlatmaya kadar çalışma zamanı üyeliğini değiştirir. Uygulama yapılandırmasını yeniden yazmaz; yeniden başlatma beyan edilen boyutu geri yükler ve otomatik ölçeklendirme etkin kalır. Sonuç, seçilen havuzun gözlemlenen sayısını bildirir. Ajanlar için `omnitron --json scale <app> <count> --process <name>` komutu isteği, gözlemi ve `lifetime: "until-restart"` değerini döndürür. Gönderilen bir istek zaman aşımına uğrarsa veya sonucu bilinmiyorsa yeniden denemeden önce bu havuzu inceleyin.

Sahibin `processPoolResize@1` yeteneğini duyurması gerekir. Daha eski bir sahip, uygulamayı değiştirmeden isteği reddeder. Yalnızca arka ucu güncellemek bu yeteneği çalışan bir sahibe eklemez.

## Tanılama {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

Tüm kurulum üzerinde tek bir tarama yaparak sorunları, bunları tanımlayan
kanıtlarla ve çözen komutla birlikte raporlar.

Veritabanını daemon üzerinden değil doğrudan okur; çünkü şeması kaybolmuş
bir daemon bile RPC çağrılarına sorunsuz şekilde yanıt vermeye devam eder.

**Neleri inceler.** Her bulgunun `id` değeri geldiği alanla başlar;
dolayısıyla bu tablo, çıktıda kullanılan listenin aynısıdır:

| Alan | İncelenenler |
| ---- | ---------------- |
| `daemon` | Yanıt verip vermediği, ne kadar hızlı olduğu, yakın zamanda yeniden başlatılıp başlatılmadığı, metrikleri toplayıp toplamadığı |
| `app` | Yönetilen uygulamalar ve alt süreçleri ile talep ettikleri portlara karşılık yanıt verdikleri portlar |
| `disk` | Örnek dosya sistemindeki boş alan ve Linux RAID veya NVMe sağlığı. [Depolama uyarısını inceleyin](./diagnostics.md#host-storage-health). |
| `infra` | Altyapı konteynerleri, sağlık durumları, yayımlanan portları ve yığından kopmuş konteynerler |
| `db` | Erişilebilirlik, daemon'ın ihtiyaç duyduğu tablolar, bekleyen migrasyonlar ve yalnızca büyük olmak yerine şişmiş bir tablo |
| `build` | Derleme çıktısından daha yeni olan kaynak dosyalar, hiç derlenmemiş kaynaklar ve çalıştırdığı derlemeden daha eski bir daemon |
| `webapp` | Konsolun sunulup sunulmadığı ve proxy'sinin daemon'a ulaşıp ulaşmadığı |
| `logs` | Günün hatalarına hakim olan tek bir mesaj; tek bir mesaj öne çıkmazken tekrarlamanın baskın olması; iki kez kaydedilen satırlar; sınırsız biçimde yeniden denenen bir işlem |
| `alerts` | İfadesi hiçbir zaman tetiklenemeyecek etkin uyarı kuralları |
| `metrics` | Herhangi bir CPU veya bellek ölçümünün gelip gelmediği |
| `project` | Kayıtlı her projenin yapılandırması (daemon yerine doğrudan dosyadan okunur) |
| `auth` | Hangi RPC yöntemlerinin kimlik bilgisi olmadan yanıt verdiği ve daemon'a bu ana makine dışından erişilip erişilemediği |
| `doctor` | Kendi adına başarısız olan bir kontrol; böylece hiçbir boşluk sessiz kalmaz |

| Seçenek | Etki |
| ------ | ------ |
| `--json` | Makine tarafından okunabilir çıktı (aşağıya bakın) |

Herhangi bir bulgunun önem derecesi `error` olduğunda çıkış kodu `1` olur;
bu nedenle CI kapısı olarak kullanılabilir.

**"Hiçbir sorun bulunamadı" ne anlama gelir.** Çalıştırılamayan bir kontrol,
çalıştırılıp hiçbir şey bulamayan bir kontrolden ayrı olarak raporlanır:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

Erişilemeyen bir veritabanı beş kontrolü, yanıt vermeyen bir daemon ise
yedi kontrolü devre dışı bırakır. Bu bölüm olmasaydı, sessiz bir boşluk
ile temiz bir sonuç birebir aynı çıktıyı verirdi ve bir operatörü zıt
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

`ok`, "hiçbir şey bulunamadı"; `complete` ise "her şey incelendi" anlamına
gelir. Yalnızca `ok` alanını okuyan bir kapı, sağlıklı bir kurulumu
incelenmemiş bir kurulumdan ayırt edemez.

Bulgular kararlı bir `id` taşır — `db.unreachable`,
`app.port-unreachable`, `infra.detached`, `build.stale-sources`,
`auth.anonymous-surface`, `logs.retry-loop`,
`project.config-unloadable` vb. Bir `skipped` girdisi, ilgili kontrolün
raporlayacağı kimliği veya kontrolün birden fazla bulgu bildirdiği
durumlarda `prefix.*` biçiminde bir öneki belirtir.

`project.config-unloadable` bulgusunu ihtiyaç duymadan önce bilmekte
fayda vardır: daemon, yükleyemediği bir yapılandırmaya karşı hiç uygulama
olmadan başlamak yerine başlamayı reddeder; dolayısıyla bu bulgu, o
projenin dizininde başarısız olan bir `omnitron up` komutunun size
söyleyeceği şeyin aynısıdır. Kontrol, bilgileri daemon'a sormak yerine
dosyaları doğrudan okur; çünkü saatler önce yüklediği bir yapılandırmayı
tutan bir daemon, dosyanın o zamandan beri düzenlenip düzenlenmediğini
bilemez.

### `omnitron inspect <app>` {#omnitron-inspect-app}

Bir uygulama için derinlemesine tanılama — dışa aktarılan servisler,
bellek dağılımı, bekleyen istekler.

| Seçenek | Etki |
| ------ | ------ |
| `--graph` | Bellek/servisler yerine canlı DI bağımlılık grafını oluşturur |
| `--format <mermaid|dot|json>` | Graf biçimi (varsayılan `mermaid`) |
| `--focus <token>` | Grafı tek bir belirteç ve onun kapanışı (closure) ile sınırlar |
| `--direction <ancestors|descendants|both>` | Kapanış yönü (varsayılan `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

Yönetilen bir uygulamada bir RPC yöntemini çağırır:

```bash
omnitron exec api users findById u_42
```

Argümanlar JSON gibi göründüğünde JSON olarak, aksi durumda string olarak
ayrıştırılır.

### `omnitron env <app>` {#omnitron-env-app}

Bir uygulama için çözümlenmiş ortam değişkenlerini gösterir (proje / yığın
/ uygulama bazlı geçersiz kılmalar birleştirildikten sonra).

## Uzak daemon'lar {#remote-daemons}

Yerel ve uzak düğümler için aynı [rol ve süreç kontrollerini](#check-a-running-node) kullanın.

| Komut | Etki |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | Uzak bir düğüm kaydeder (varsayılan port `9700`) |
| `omnitron remote remove <alias>` | Kaydı kaldırır |
| `omnitron remote list` | Kayıtlı uzak düğümleri listeler |
| `omnitron remote status <alias>` | Çalışan rolleri, sahip gözlemlerini ve uygulama süreçlerini inceler |

## Filo işlemleri {#fleet-operations}

Tüm uzak düğümler (ve yerel daemon) genelinde verileri toplar.

| Komut | Etki |
| ------- | ------ |
| `omnitron fleet status` | Filo genelindeki durum |
| `omnitron fleet health` | Filo genelindeki sağlık durumu |
| `omnitron fleet metrics` | Filo genelinde toplanmış metrikler |

Kayıtlı bir Linux sistemi için [dağıtım ve geçiş](./cluster.md#linux-system-delivery) bölümünü izleyin.
Uygulama varlıkları için [ağ geçidi hazırlama ve yayımlama](./releases.md#prepare-gateway) bölümüne bakın.

## Küme (lider seçimi) {#cluster-leader-election}

| Komut | Etki |
| ------- | ------ |
| `omnitron cluster status` | Onaylanan yetki, neden, kiralama (lease) tazeliği, dönem (epoch) ve alıcı çitlemeli (recipient-fenced) işlemler. `--json` seçeneğini destekler |
| `omnitron cluster step-down` | Yönetici olarak mevcut kiralamayı (lease) serbest bırakır |

Küme işlemleri, daemon yapılandırmasında `cluster.enabled: true` olmasını
gerektirir.

## Gizli bilgiler (beklemede şifreli) {#secrets-encrypted-at-rest}

| Komut | Etki |
| ------- | ------ |
| `omnitron secret set <key>` | Gizli terminal girdisi veya stdin kullanarak bir gizli bilgi depolar |
| `omnitron secret set <key> --stdin` | Otomasyon için açık stdin girdisi |
| `omnitron secret get <key>` | Şifresi çözülmüş bir gizli bilgiyi okur |
| `omnitron secret list` | Tüm anahtarları listeler (değerler gizlidir) |
| `omnitron secret delete <key>` | Bir gizli bilgiyi siler |

Daemon, şifreli bir zarfı SQLite durum deposunda saklar; eski
`~/.omnitron/secrets.enc` dosyası yalnızca eski sürümlerden geçiş kaynağıdır.
Çalışan bir daemon, kasaya yapılan yazma işlemlerinin sahibidir. Reddedilen bir
RPC yazma işlemi hiçbir zaman dosyalarını doğrudan değiştirmeye geri dönmez.

Değeri terminalde yankısız (echo olmadan) girmek için boş bırakın veya stdin
üzerinden güvenli bir kaynaktan besleyin. Girdi 64 KiB ile sınırlıdır; sondaki
tek bir LF veya CRLF kaldırılır. Boş girdi ve çakışan konumsal/`--stdin`
kaynakları reddedilir. Konumsal değerler uyumluluğunu korur, ancak kabuk
geçmişi ve süreç argümanları bunları açığa çıkarabileceği için bir uyarı verir.
`secret get` değeri kasıtlı olarak yazdırır; yalnızca bu çıktının amaçlandığı
durumlarda kullanın.

Referansları proje yapılandırmasında tutun; örneğin
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`. Referanslar,
değeri hangi uygulamanın alacağını sınırlar. Kimlik bilgilerini kaynak
dosyalara, önyüz paketlerine veya komut argümanlarına koymayın. Beklemede
şifreleme (encryption at rest), kasa parolasını, durum yedeklerini ve ana
makine hesabını koruma gereksinimini ortadan kaldırmaz.

Uzak dağıtım, çözümlenmiş yapılandırmayı ve migrasyon ortamını kimlik
bilgilerini komut argümanlarına gömmek yerine Xec'in SSH stdin kanalı üzerinden
gönderir. Mevcut dağıtım kiralaması (lease) bu işlemleri çitlemeye devam eder.
Uygulamaların denetleyiciden bağımsız olarak yeniden başlatılabilmesi için
düğüm yapılandırması özel dosyalarda (0600) somutlaştırılır; bu ana makinenin
bir yöneticisi bu dosyaları okuyabilir. Migrasyon çıktısı ortak tanılama
gizleyicisini (redactor) kullanır, ancak uygulamalar yine de gizli değerleri
kendileri yazdırmaktan kaçınmalıdır. Başarısız veya kesintiye uğramış
migrasyonlar otomatik olarak yeniden denenmez: yeniden çalıştırmaya karar
vermeden önce kayıt defterini (ledger) inceleyin.

## Dağıtım {#deployment}

### Yığın dağıtımı ve geri alma {#stack-deployment-and-rollback}

Derlenmiş bir sürümü `omnitron stack start <project> <stack> --release <id>` ile dağıtın.
Önceki bir sürüme dönmek için gözden geçirilmiş önceki kimlikle aynı iş akışı
kullanılır. Kabul, geçerli aktarım kontrolleri ve hazırlık durumu (readiness)
yine uygulanır. Yerel bir yığın için hazırlık, kontrollü geçiş ve geri alma
adımları amacıyla [Yerel bir yığını sabitleme](./releases.md#pin-a-local-stack) bölümüne bakın.

`omnitron deploy app` ve `omnitron rollback` korunan ret komutlarıdır:
uygulamalarda değişiklik yapmadan sıfır olmayan bir çıkış koduyla sonlanırlar.
Eski uygulama bazlı yolları mevcut kodu yeniden başlatabiliyordu ancak istenen
bir sürümü kuramıyor veya daha önceki bir yapıtı geri yükleyemiyordu. İlgili
RPC mutasyonları da veritabanı veya süreç değişikliklerinden önce reddedilir.
Geçmiş bir kayıtta bir strateji etiketinin kabul edilmesi, kademeli (rolling),
mavi-yeşil (blue-green) veya kanarya (canary) dağıtım yapıldığı anlamına gelmez.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

Bir uygulama yapıtını göndermeden veya başlatmadan derler. Kaynak commit'ler,
manifestler ve kapılarla birlikte bir sürüm derlemek için `omnitron release build` kullanın.

## Tor {#tor}

### `omnitron tor` {#omnitron-tor}

Çalışan yığın için Tor gizli servis onion adreslerini gösterir.
Üst düzey komuttur; bayrak almaz.

## Altyapı {#infrastructure}

Her uygulamanın `omnitronConfig.infrastructure` ayarına göre sağlanan
altyapı konteynerlerini (Postgres / Redis / MinIO / özel) yönetin.

| Komut | Etki |
| ------- | ------ |
| `omnitron infra up` | Tüm altyapı servislerini sağlar ve başlatır |
| `omnitron infra down` | Mevcut tek başına (standalone) yapılandırmanın sahip olduğu konteynerleri kaldırır ve birimlerini (volume) korur. Eski `--volumes` seçeneği reddedilir. |
| `omnitron infra status [--stack <project>/<stack>]` (takma ad `infra ps`) | Bu ana makineyi inceler ya da kayıtlı bir yığını çözümleyerek yerel konteynerlerini veya uzak düğüm bazlı gözlemlerini gösterir. [Envanteri okuma](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | Bir veya tüm altyapı servislerinin günlüklerini görüntüler |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | Yerel yığının PostgreSQL kabuğunu açar veya tek seferlik SQL çalıştırır. Komut, istemci çıkış durumunu döndürür. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | Yerel yığının Redis kabuğunu açar veya seçilen veritabanında bir Redis komutu yürütür. |
| `omnitron infra migrate [app] [--dry-run]` | Tek başına (standalone) bir ekosistemde seçilen uygulamaları paket migrasyon betiklerine çözümler ve her paketi bağımlılık sırasına göre bir kez çalıştırır. `--dry-run` ile paketleri önizleyin. Başarısız olan bir betik sırayı durdurur ve ilgili uygulamayı belirtir. |
| `omnitron infra reset --yes` | Sahip olunan konteynerleri mevcut birimlerini (volume) kullanarak yeniden oluşturur. |

Doğrudan altyapı mutasyonları tek başına (standalone) bir kurulum gerektirir. Adlandırılmış yığınlar bildiren projelerde konteyner sağlamak veya kaldırmak için proje ve yığın yaşam döngüsünü kullanın. Kayıtlı bir düğüm, küme yaşam döngüsü protokolü aracılığıyla kabul gerektirir. Doğrudan konteyner işlemleri sahipliği doğrular ve kaldırma işleminden önce gözlemlenen Docker kimliğini kullanır.

## İş hatları (Xec otomasyonu) {#pipelines-xec-automation}

| Komut | Etki |
| ------- | ------ |
| `omnitron pipeline check <file>` | Bir JSON tanımını ve bağımlılık grafını çevrimdışı olarak doğrular. |
| `omnitron pipeline list` | Tüm iş hatlarını listeler |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | Bir JSON tanımı oluşturur veya eşzamanlı düzenlemelerin üzerine yazmadan gözden geçirilmiş revizyonunu değiştirir |
| `omnitron pipeline run <id> [--params-file <file>]` | Mevcut revizyonu okur ve yürütülmek üzere gönderir |
| `omnitron pipeline status <runId> [--json] [--output]` | Adımları, denemeleri, durumu ve isteğe bağlı olarak saklanan çıktıyı inceler |
| `omnitron pipeline cancel <runId>` | İptal ister ve sahip olunan yürütmeyi bekler |

Tüm iş hattı RPC yöntemleri `admin` gerektirir. Parametreler kaynak yerine geçecek şablonlar değil, veridir. Başarısız, iptal edilmiş ve kesintiye uğramış çalıştırmalar sıfır olmayan bir durum komutu çıkış kodu üretir. Tanımlar, sınırlar ve kurtarma davranışları için [Xec otomasyonu](./automation.md) bölümüne bakın.

## Yedeklemeler {#backups}

| Komut | Etki |
| ------- | ------ |
| `omnitron backup create [database]` | Tek bir veritabanını veya argüman verilmediğinde yerel olarak sağlanmış her yığın veritabanını yedekler |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | Tek bir bucket'ın mevcut nesne içeriğini yakalar |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | Tek bir yığının onion kimliğini yakalar |
| `omnitron backup full` | Bu ana makinedeki yığın veritabanlarını, bildirilen MinIO bucket'larını, Tor anahtarlarını ve arka plan hizmeti durumunu tarar |
| `omnitron backup list` | Yedekleri kimlikleri, yığınları, hedefleri ve bucket'ları ile listeler |
| `omnitron backup restore <id>` | Kaydedilen kaynağa geri yükler |
| `omnitron backup schedule <target> <cron>` | Tek bir veritabanını, `all` veritabanlarını veya bir `full` geçişini zamanlar |
| `omnitron backup schedules` | Yapılandırılmış zamanlamaları, en son sonuçlarını ve bir sonraki çalışma zamanını gösterir |
| `omnitron backup unschedule <target>` | Bir zamanlamayı kaldırır |

Yerel bir veritabanını yinelenen bir `all` veya `full` geçişinden hariç tutmak için, zamanlamasının sahibi olan arka plan hizmetinde bir
[zamanlanmış veritabanı hariç tutması](./configuration.md#scheduled-database-exclusions)
yapılandırın. `omnitron backup schedules`, yalnızca manuel yedekleme için kullanılabilir olan
veritabanlarını belirtir. JSON çıktısı, yüklenen
`scheduledDatabaseExclusions` değerini ve her geçişin `excludedDatabases` listesini içerir. Manuel bir
`omnitron backup create catalog/dev/cache` komutu seçilen veritabanını yine de yakalar.

Kaynak yedeklemeleri için açıkça proje ve yığın belirtin. Uygulama yazıcıları
durdurulmuşken korunan altyapı adreslenebilir kalır. Arka plan hizmeti kapsayıcı
sahipliğini doğrular ve değişmez kimliğini kullanır. Arşiv dizini projeyi,
yığını ve bucket'ı kaydeder; geri yükleme işlemi başka bir yığın seçmek yerine
kullanılamayan bir kaynağı reddeder. Kaynak üst verisi olmayan eski arşivler
tam olarak bir adet uygun yerel hedef gerektirir. Eski nesne arşivleri `storage` bucket'ına atıfta bulunur.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

Oluşturma ve geri yükleme işlemleri yönetici yetkisi gerektirir. CLI ve Console istemcileri
`OmnitronBackups` Netron sözleşmesini paylaşır; `createArtifactBackup`,
`{ project, stack, kind: 'storage-objects', bucket }` veya
`{ project, stack, kind: 'tor-keys' }` kabul eder.

Bir `full` geçişi, bildirilmemiş bucket envanterleri ve hatalar dahil olmak üzere her hedefi
bağımsız olarak raporlar. İsteği alan arka plan hizmetindeki sağlanmış kaynakları kapsar;
uzak arka plan hizmetleriyle otomatik olarak iletişime geçmez. MinIO bucket envanteri,
yığının bildirilen `buckets` tanımından gelir. Açık yapıt yakalama, aynı sağlanmış
hizmet üzerindeki başka bir bucket'ı adlandırabilir.

Nesne içerikleri, sınırlı eşzamanlılıkla paylaşılan yedekleme işlem hattı üzerinden akışla aktarılır.
Her işlem özel bir kimlik bilgisi dizinine sahiptir; kimlik bilgileri ana makine komut
argümanlarında görünmez. Bir anlık görüntü yalnızca aktarım ve arşiv doğrulaması
tamamlandıktan sonra yayımlanır. Kopyalama sırasında oluşan envanter değişiklikleri, desteklenmeyen
nesne adları ve taşınabilir bir dosya sisteminde çakışan adlar açık bir hataya yol açar.

Bu nesne arşivleri S3 sürüm geçmişini, politikaları, nesne üst verilerini veya etiketleri değil,
mevcut baytları korur. Tam geçiş, hizmetler genelinde atomik bir anlık görüntü değildir.
Uygulama tutarlılığı gerektiğinde yazıcıları duraklatın. Geri yükleme, arşivlenmiş anahtarların
üzerine yazar, diğer anahtarlara dokunmaz ve mevcut bir bucket gerektirir. Geri yükleme
kesintiye uğrarsa, yazıcıları yeniden başlatmadan önce hedefi uzlaştırın.

Veritabanı dökümleri özel bir hazırlık dosyası ve yerel işlem, sıkıştırma, dosya yazma işlemleri
ve yayımlama için tek bir son tarih kullanır. Varsayılan veritabanı aktarım bütçesi döküm veya
geri yükleme başına 30 dakikadır. Bunu [veritabanı yedekleme politikası](./configuration.md#database-backup-policy)
bölümünde açıklandığı gibi her arka plan hizmetinde yapılandırın. Hedef münhasıran
oluşturulur; mevcut bir dosyanın üzerine asla yazılmaz. Başarılı bir yayımlama onaylanmadan
önce dosya içerikleri ve kapsayan dizin diske senkronize edilir. Yayımlama veya dizinleme
doğrulanamazsa, tamamlanmış hedef korunur ve hata mesajı dosyayı ve belirsizliği belirtir.
İşlemi tekrarlamadan önce bu yolu ve yedekleme dizinini inceleyin.

Geçmiş `.meta.json` kayıtları yalnızca SQLite dizini aynı kimliği ve üst veriyi kalıcı
olarak doğruladıktan sonra kaldırılır. Bir veritabanı hatası, çakışan kayıt veya başarısız
dosya kaldırma işlemi, daha sonra yeniden denenmek üzere kaynağı korur. Bu işlem dizini korur;
bir arşivin uygulamasının verilerini geri yükleyebileceğini doğrulamaz.

Başarısız istekler, kısmi yakalama ve boş bir yakalama geçişi sıfır olmayan bir CLI çıkış
durumu döndürür. Geri yükleme ve zamanlama değişiklikleri pozitif bir onay gerektirir.
Okuma komutları eksik tanılama verisini boş bir dizinden ayırt eder ve hiç yedek veya zamanlama
olmadığında bile kapsanmamış yığınları göstermeye devam eder. Önceden başarısız olmuş bir
zamanlanmış geçiş, aksi halde başarılı olan bir durum sorgusunda uyarı olarak kalır.

`omnitron backup schedules`, zamanlamaların ve son sonuçlarının yanında geçerli veritabanı
aktarım bütçesini raporlar; `--json` aynı tanılama verisini döndürür. Süresi dolmuş bir bütçe
başarısız bir işlemdir, asla başarılı bir kısmi yedekleme değildir. PostgreSQL geri yüklemeleri
kişisel `psql` başlangıç dosyalarını yoksayar ve ilk SQL hatasında durur. Ne bir SQL hatası ne de
bir zaman aşımı hedefe zaten uygulanmış deyimleri geri alır: geri yükleme tek bir işlem değildir.
Tekrar geri yükleme yapmaya veya başka bir yolla kurtarmaya karar vermeden önce yazıcıları
durdurulmuş halde tutun ve hedefi inceleyin.

Yerel bir Docker istemcisinin çıkış yapması, kapsayıcı içi komutunun durduğunu kanıtlamaz.
İşlem hattı, sonlandırma iddiasında bulunmak yerine çözümlenmemiş temizliği raporlar.
Veritabanı bütçesi bu arka plan hizmetindeki her PostgreSQL dökümü veya geri yüklemesi için
geçerlidir; S3 aktarımları ve Tor arşivleri ayrı sınırlara sahiptir. Veritabanı bazında
geçersiz kılmalar ve doğrulanmış kapsayıcı içi exec sonlandırması uygulanmamıştır.

### Bir işlemi inceleme ve uzlaştırma {#backup-operation-recovery}

**Omnitron 0.4.13 itibarıyla kullanılabilir.** Bu komutlar mevcut `OmnitronBackups` işlem
sözleşmesini açığa çıkarır. Denetleyici ile aynı makbuzları kullanırlar; ayrı bir CLI iş
kayıt defteri yoktur.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations` tamamlanmamış yedekleme ve geri yükleme girişimlerini listeler.
Tam bir UUID verildiğinde, sonlandırılmış geçmişi de dahil olmak üzere o girişimi okur. İnceleme
salt okunurdur. İptal ve uzlaştırma işlemleri bir yönetici yetkisi ve incelenen tam revizyonu
gerektirir. Eski bir revizyon, daha yenisini alıp eylemi tekrarlamadan başarısız olur.

`reconcile` aynı yürütmeyi gözlemler; asla bir döküm veya geri yüklemeyi tekrarlamaz.
`cancel` ise yürütme sahibinden o girişimi durdurmasını ister ve sınırlı onayını bekler.
Başarılı bir uzlaştırma **başarısız** (`failed`) bir yedekleme döndürebilir: bu, durdurulmuş
yürütmenin doğrulandığı anlamına gelir, bir arşiv oluşturulduğu anlamına gelmez. Tamamlanmamış
veya bilinmeyen bir sonuç sıfır olmayan bir çıkış kodu ve JSON hatasında tam makbuzla birlikte
`BACKUP_OUTCOME_UNCONFIRMED` döndürür. Gözden geçirilmemiş bir girişim kaynak talebini korur.
Her iki komut da tamamlanmamış bir arşivi yükseltmez veya oluşturulması onaylanmadığında bir
kapsayıcı kimliği uydurmaz.

`982499fb` ile derlenmiş bir arka uçta, süresi dolmuş bir veritabanı aktarımı
`BACKUP_DEADLINE_EXCEEDED` kodunu taşır. Harekete geçmeden önce `state` alanını okuyun.
`failed` makbuzu yürütmenin sona erdiğini doğrular. `unknown` makbuzu ise son tarihin
geçtiğini ve yürütmenin hâlâ uzlaştırmaya ihtiyaç duyduğunu gösterir. İşlem UUID'si makbuzu,
aktarım aşamasını ve arşiv bayt sayısını içeren arka plan hizmeti tanılamasına bağlar. Daha eski
derlemelerde, bir makbuz yalnızca `BACKUP_FAILED` bildirdiğinde eşleşen zamanlanmış geçişe veya
arka plan hizmeti hatasına bakın.

### Bilinmeyen bir yedeği gözden geçirme {#backup-unknown-review}

**Omnitron 0.4.13 itibarıyla kullanılabilir.** Yürütücü uzlaştırması bir veritabanı yedeğinin
sonucunu belirleyemediğinde, bir yönetici eskisinin başarılı olduğunu, başarısız olduğunu veya
durduğunu iddia etmeden yeni bir yedeklemeye izin vermek için `omnitron backup acknowledge`
komutunu kullanabilir:

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

Komut, kimliği doğrulanmış aktörü, nedeni, zaman damgasını ve gözden geçirilen revizyonu
orijinal makbuza kaydeder. Durumu `unknown` olarak kalır; tamamlanma kanıtı veya onaylı arşiv
yoktur. Mevcut arşivler ve çözümlenmemiş hazırlık dosyaları bozulmadan kalır. Eski işlem kimliği
yeniden çalıştırılamaz. **Yeni** bir yedekleme kimliği veritabanını talep edebilir; ancak yerel
uzlaştırma eski yürütmenin durduğunu veya mevcut olmadığını doğrulayana kadar o kaynak üzerindeki
geri yükleme ve diğer etkiler engellenmiş olarak kalır. Denetleyici, girişimin sahibi olduğu veya
bir çalışma zamanı devri hazırladığı sürece gözden geçirmeyi reddeder. `backup operations`,
gözden geçirilmiş bilinmeyen girişimleri göstermeye devam eder.

Sıfır çıkış durumu yalnızca gözden geçirmenin işlendiğini doğrular. Kesintiye uğramış bir
yanıttan sonra, kararı daha yeni bir revizyonla tekrarlamak yerine orijinal makbuzu inceleyin.
İptal ve uzlaştırma kendi sonuç kontrollerini korur.

Bu RPC'den önceki bir denetleyici için `--offline`, aynı işlem günlüğünü kullanır.
Yönetilen tüm hizmetlerin normal yaşam döngüsü üzerinden durdurulmasını, kayıtlı sahibin temiz
kapatılmasını ve yerel süreç kanıtını ve yedekleme gözden geçirmesini destekleyen seçili bir
çalışma zamanını gerektirir. Komut hizmetleri kendisi **durdurmaz**. Bu yoldan önce bakım
penceresini ve geri almayı hazırlayın; normal çevrimiçi komut, yetenekli bir denetleyicide
kapatma gerektirmez.

Bir gözden geçirme kaydedildikten sonra çalışma zamanı seçimi, arka uç değiştirme ve kurtarma
işlemleri, geçmişini ve geri yükleme kısıtlamasını koruyamayan bir denetleyiciyi reddeder.
Uygulama sürümleri veya yürütme sahibi önceki sürümlerine dönse bile geri alma uyumlu bir arka
ucu korumalıdır. Bu bir kabul kararıdır, eksik yürütme makbuzunun bir onarımı değildir.

Zamanlamalar arka plan hizmeti yeniden başlatmaları boyunca kalıcıdır; arka plan hizmeti
kapalıyken çalışmazlar. Etkin yakalama, geri yükleme ve zamanlanmış saklama işlemleri arka uç
devrini engeller. Hazırlık aşaması zamanlama kabulünü duraklatır ve iptal edilen bir devir,
kalıcı zamanlamaları yeniden etkinleştirir.

Omnitron 0.4.9 ayrıca açık `OmnitronBackups.deleteBackup` işlemlerini de yalıtır.
Arşiv kaldırma eşzamansızdır, bu nedenle büyük dosya silme işlemi RPC'yi veya kalp atışlarını
durdurmaz. Tek bir arşivin geri yüklenmesi ve silinmesi sıralı hale getirilir; bağımsız
arşivler bağımsız kalır. Bir silme işlemi yalnızca dosyaları ve dizin girdisi kaldırıldıktan
sonra onaylanır. Hata durumunda yeniden denemeden önce bildirilen kimliği inceleyin: dizin
tamamlanmamış temizliği korurken dosyalar zaten silinmiş olabilir. Listeleme bu silme işlemini
asla örtük olarak tamamlamaz.

## Kubernetes {#kubernetes}

| Komut | Etki |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes pod'larını listeler |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | Bir deployment'ı ölçekler |

## Düğümler (altyapı makineleri) {#nodes-infrastructure-machines}

Filo operasyonları ve uzak dağıtımlar için fiziksel / sanal makineleri kaydedin. `remote daemons` kavramından farklıdır — düğümler, üzerinde bir daemon çalışıp çalışmayabilen SSH hedefleridir.

| Komut | Etki |
| ------- | ------ |
| `omnitron node list` (takma ad `ls`) | Kayıtlı düğümler ve son gözlemlenen bağlantı durumu. `--json`, tam kimlikleri `data.nodes` içinde döndürür. |
| `omnitron node add ...` | Bir düğüm kaydeder (aşağıdaki bayraklara bakın) |
| `omnitron node update <id> ...` | Bir düğümü günceller |
| `omnitron node remove <id>` (takma ad `rm`) | Bir düğümü kaldırır |
| `omnitron node check [id]` | Bağlantı denetimi (belirtilmezse tüm düğümler) |
| `omnitron node ssh-keys` | `~/.ssh/` altındaki kullanılabilir SSH anahtarlarını listeler |
| `omnitron node reconcile <node>` | Geçmişteki doğrulanmamış metrikleri inceler; yalnızca yönetici içindir |
| `omnitron node alert-drill <node> [--reconnect]` | Kayıtlı bir worker'dan [işaretli bir test olayı](./observability.md#alert-drill) kuyruğa alır ve doğrular. Yönetici yetkisi gerektirir. |

Filo otomasyonu için `omnitron --json node list` kullanın. Her düğüm tam kimliğini, uç noktalarını, çalışma zamanını, etiketlerini ve en son durumunu içerir. Durumun null olması, denetleyicinin henüz bir gözlemi olmadığı anlamına gelir. Aynı komut daha eski denetleyicilere karşı da çalışır.

SSH anahtarı kimlik doğrulaması için düğüm kayıt defteri bir dosya referansı veya şifrelenmiş bir özel anahtar tutar. Bir düğümü okurken veya düzenlerken satır içi bir anahtar için **Keep stored key** görüntülenir. Bir düğümün ana bilgisayarını, portunu veya SSH hesabını değiştirmek açık bir kimlik bilgisi seçimi gerektirir. Mevcut satır içi anahtarlar başlangıç sırasında kasaya (vault) taşınır. Kasa kullanılamıyorsa, kurtarma için özgün kimlik bilgisi korunur ve denetleyici bekleyen geçişi bildirir.

`--restore` belirtilmediği sürece `node reconcile` salt okunurdur. Tutulan kaynak örnekleri özgün zaman damgası, değer ve normalleştirilmiş etiketleri kullanarak PostgreSQL ile karşılaştırır. Eşleşen örnekler yeniden kullanılır; eksik örnekler Titan'ın kalıcı depolama işlemi (transaction) aracılığıyla geri yüklenir. Kaynak, kanıtı yalnızca bu işlemin onaylanmasından (commit) sonra kabul eder.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages` varsayılan olarak `1` değerini alır ve `1..2000` aralığını kabul eder; bir sayfa en fazla 256 girdi ve 2 MiB içerir. JSON çıktısı sayımları, çözümlenmemiş kaynak satırlarını ve bir `continuation` nesnesini içerir. Bunun `after`, `through` ve `epoch` değerlerini `--after`, `--through` ve `--epoch` kullanarak devam ettirin. Başarısız bir onay (acknowledgement) sonrasında aynı imleci yeniden deneyin. Tamamlanmış bir onarımı tekrarlamak yeni örnek oluşturmaz.

Kaynak, mutabakat protokolünü desteklemelidir. Doğrulanmamış girdisi olmayan daha eski bir düğüm no-op olarak yanıt verir. Boşlukları olan daha eski bir düğüm için uyumlu bir güncelleme veya gözden geçirilmiş bir bakım worker'ı hazırlayın; komut sessizce SSH kodu çalıştırmaz. Bkz. [geçmiş metrik mutabakatı](./cluster.md#reconcile-historical-metric-receipts).

### `omnitron node add` bayrakları {#omnitron-node-add-flags}

| Bayrak | Zorunlu | Varsayılan |
| ---- | -------- | ------- |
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

`--ssh-secret-stdin` ile etkileşimli bir terminal maskeli bir istem gösterir: **Enter** parolayı veya anahtar parolasını gönderir ve **Ctrl+C** düğümü değiştirmeden iptal eder. Bir pipe EOF'a kadar okunur; sondaki bir LF/CRLF kaldırılırken boşluklar korunur. Girdi 64 KiB ile sınırlıdır. Gizli bilgiler hiçbir zaman komut satırı argümanı olarak geçirilmez.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update` komutunda `--ssh-auth` açıkça değiştirmediği sürece gizli bilgi düğümün kayıtlı kimlik doğrulama yöntemine aittir. Böylece anahtar kimlik doğrulaması kullanan mevcut bir düğüm, `--ssh-auth key` ifadesini tekrarlamaya gerek kalmadan bir anahtar parolası alabilir.

## Webapp (konsol arayüzü) {#webapp-console-ui}

| Komut | Etki |
| ------- | ------ |
| `omnitron webapp build` | React + Vite paketini derler |
| `omnitron webapp start [-f]` | Console'u başlatır ve otomatik başlatmayı etkinleştirir; `-f, --force` bu örneğe ait konteyneri açıkça değiştirir |
| `omnitron webapp stop` | Bu örneğin Console'unu durdurur ve otomatik başlatmayı devre dışı bırakır |
| `omnitron webapp status` | Konteynerin durumunu ve yayımlanan adresini okur |
| `omnitron webapp open` | Otomatik başlatmayı değiştirmeden gerekirse geçici olarak başlatarak Console'u açar |

Omnitron 0.4.13, CLI ve daemon için tek bir Console yaşam döngüsü sunar. Başlatma işlemi, hizmet veren daemon'ın yerel yönetici soketini, yapılandırılmış portlarını ve yayın politikasını kullanır. Durum ve durdurma işlemleri Docker'ı bağımsız olarak inceler; bu nedenle arızalı bir arka uç Console'un durdurulmasını engellemez. Etkin ve gözden geçirilmiş bir çalışma zamanı güncellemesi, alındısı son duruma ulaşana kadar Console değişikliklerini rezerve eder. Bu yerel yaşam döngüsü işlemleri yerel macOS/Linux kilitlemesini kullanır.

Beş komutun tamamı genel `--json` bayrağını destekler. Derleme çıktısı `distPath` ve `durationMs` alanlarını içerir; derleyicinin alt süreç çıktısı yakalanır. Start komutu gözlemlenen `running`, `healthy`, `port`, `url` ve `autoStart` değerlerini; stop komutu `stopped` ve `autoStart` değerlerini bildirir. Null bir `autoStart` değeri, güncellenecek kayıtlı bir daemon yapılandırmasının bulunmadığı anlamına gelir. Open komutu sistem tarayıcı başlatıcısını bekler; `browserOpened` değerini ve öncesinde Console'u başlatıp başlatmadığını bildirir.

Yaşam döngüsü hataları `outcome: "not-started"` (örneğin daemon mevcut değil), `"unknown"` (konteyner işlemi başarısız oldu ve kısmi değişiklikler yapmış olabilir) ve `"applied"` (Console eylemi tamamlandı ancak sistem tarayıcısını açmak gibi sonraki bir adım başarısız oldu) durumlarını birbirinden ayırır. Uygulanan bir sonuç geri alma (rollback) değildir. Yeniden denemeden önce `omnitron --json webapp status` çıktısını inceleyin.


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
| `1`  | Genel hata (RPC hatası, yapılandırma hatası vb.) |
| `2`  | Daemon'a ulaşılamıyor |
| `3`  | Yetkilendirme başarısız |

`--json` çıktısıyla birleştirildiğinde, bu herhangi bir CI veya ajan hattını yönetmek için yeterlidir.

## İpuçları {#tips}

- **`omnitron --json status | jq ...`** — betikleştirilebilir her türlü denetim için çıktıyı jq'ya yönlendirin.
- **`omnitron logs my-app -f --grep error`** — yoğun bir örüntüyü daraltarak canlı takip edin.
- **`omnitron exec my-app users findById '"u_42"'`** — argüman için tırnak içine alınmış JSON dizesine dikkat edin.
- **`up` öncesinde `omnitron status`** — halihazırda neyin çalıştığını denetlemek kazara çift başlatmayı önler.
- Ajan iş akışlarında **`omnitron --json`** — biçimlendirilmiş çıktıyı asla ayrıştırmayın; kararlı değildir.

## Sürümler {#releases}

`omnitron release` proje ve çalışma zamanı commit'lerinden yapıtları (artifacts) derler ve doğrular. Derleme, doğrulama kanıtı (attestation), yapıt deposu aktarımı ve saklama komutları için [Sürümler ve doğrulama](./releases.md) sayfasına bakın.

Mevcut yığın durumlarını, düğüm erişilebilirliğini ve uygulama sayılarını kaydedilmiş son dağıtımlarının yanında görmek için `omnitron release status <project>` kullanın. `--json` aynı kanıtı taşır. Çıkış kodu `2`, bildirilmemiş bir mevcut sürüm kimliği dahil olmak üzere eksik bir yanıtı işaret eder; "hiçbir şey dağıtılmamış" olarak yorumlanmamalıdır. `release list` ve `show`, denetleyici yapıtlarını ve denetim geçmişini açıklar; bu yapıtların şu anda çalıştığını iddia etmez.

`omnitron release status <project> --inspect-installed`, her yığının tutulan arşivlerinin, önyükleme (bootstrap) yapısının ve bildirilen çerçeve derlemesinin açık ve salt okunur bir incelemesini ekler. Uygulamaları yeniden başlatmaz veya başlatma kanıtlarını değiştirmez. Arşiv SHA-256 özeti ve bayt sayısı eşleşen her katalog sürümünü tanımlar; değişiklikler, belirsiz eşleşmeler ve erişilemeyen düğüm arka uçları görünür kalır. JSON bu sonuçları doğrulanmış başlatma alındılarından ve denetim geçmişinden ayrı olarak `installed` alanında tutar. Eşleşen bir bootstrap kısmi bir denetimdir; kurulu veya yüklenmiş tüm kodun kanıtı değildir. İşlem görüntüleyici (viewer) rolüne açıktır ve düğüm, arşiv ve süre sınırlarıyla kısıtlıdır.

## Ek operasyonel komutlar {#additional-operational-commands}

| Komut | Davranış ve önemli seçenekler |
| --- | --- |
| `omnitron stack account <project> <stack>` | Uzak bir yığında projenin hesap aracını çalıştırır. `--username` bir hesap oluşturur ve üretilen parolasını kasada (vault) saklar; `--show` ve `--census` bunu inceler. `--remove` hesap kimliğini gerektirir. Rol modelini ve araç uygulamasını proje sağlar. |
| `omnitron stack maintenance <project> <stack> [action]` | Varsayılan olarak ağ geçidi bakım kilidini okur. `on --minutes 15` süreli bir kilit ayarlar; `off` kilidi kaldırır. |
| `omnitron remote restart <alias> <app>` | Kayıtlı bir uzak daemon üzerinde adı belirtilen uygulamayı yeniden başlatır. |
| `omnitron fleet rollout import <runtimes...>` | Mühürlü Linux derlemelerini denetleyici hesabı altında içeri alır. Özdeş içe aktarmalar değişmez katalog girdisini yeniden kullanır. |
| `omnitron fleet rollout builds` | Katalog commit'lerini, mimarileri, Node sürümlerini ve özetleri (digest) listeler. `--json` destekler. |
| `omnitron fleet rollout plan <commit> [nodes...]` | Bir yığını (batch) kaydeder ve yeterlilik denetimini başlatır. `--stage` eşleşen katalog derlemelerini dağıtır. `--apply` her düğüm yeterlilik kazandıktan sonra planı gönderir. `--wait` yeterlilik veya etkinleştirmeyi takip eder. İdempotent gönderim için `--request-id <uuid>` kullanın. |
| `omnitron fleet rollout apply <id>` | Gözden geçirilmiş yönetilen arka uç güncellemesini planlanan sırada başlatır. |
| `omnitron fleet rollout status [id]` | Kaydedilmiş planı ve her sunucunun sonucunu okur. Takip etmek için `--wait` kullanın. |
| `omnitron fleet rollout reconcile <id>` | Belirsiz bir sonucu mevcut düğüm kanıtlarına göre denetler. |
| `omnitron fleet upgrade [nodes...]` | Omnitron'u derler ve kayıtlı düğümlere kurar. `--dry-run` ile başlayın; `--keep` saklanan sürümleri kontrol eder. Kirli bir çalışma ağacı `--allow-dirty` gerektirir. |
| `omnitron secret generate <key>` | Değerini yazdırmadan bir kasa gizli bilgisi üretir. `--bytes` 16–1024 aralığını kabul eder, varsayılan 32'dir; `--encoding` base64, base64url veya hex kabul eder. |
| `omnitron secret copy <from> <to>` | Bir değeri yazdırmadan kasa anahtarları arasında kopyalar. |
| `omnitron secret rotate-rpcauth <passwordKey>` | Eşleştirilmiş bir RPC parolası ve bitcoind kimlik doğrulama değeri üretir. `--user-key` ve `--auth-key` gerektirir. |
| `omnitron infra inspect <project/stack>` | Uzak ana bilgisayar servislerini değiştirmeden inceler. İsteğe bağlı tekrarlanabilir seçiciler: `--unit`, `--path`, `--snap`, `--config`. Kimlik bilgisi yapılandırma anahtarları reddedilir. |
| `omnitron audit` | Kontrol düzlemi değişikliklerini en yenisinden başlayarak listeler. `--action`, `--resource`, `--actor` ve `--before` ile filtreleyin. Bir sayfaya `--before-id <entry-id>` ile devam edin; iki imleç seçeneğini birleştirmeyin. `--limit` 1–500 aralığını kabul eder, varsayılan 50'dir. |

Hesap temizleme modları projenin aracına aittir: `--leftovers` bir sayım (census) gerçekleştirir, `--leftovers rehearse` geri alınan işlemlerde kaldırmayı önizler ve `--leftovers apply` onaylanmış (committed) kaldırma talep eder. Temizliği uygulamadan önce sayımı ve proje politikasını inceleyin.

Filo planı alındıları her hedefin `backupOperations` bilgisini sunar. CLI ve Console, planı uygulamadan önce bunların kimliklerini, revizyonlarını ve kaynaklarını gösterir. Tamamlanmış arşivler kullanılabilir kalır. Bitmiş bir denemenin iptal edilmesine gerek yoktur; değişmiş veya yeni etkin denemeler yeni bir inceleme gerektirir. Otomatik geri alma (rollback), planlamadan sonra başlatılan yedeklemeleri iptal etme yetkisine sahip değildir.

## Filo kurtarma ve ana makine ingress'i {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>` seçilen düğümden, alındısından bir paket aktivasyonunu kurtarmasını ister. İlgili işlem tarafından üretilen alındıyı kullanın; kurtarma işlemi yeni bir sürüm yayınlama veya rastgele dosyalar dağıtma komutu değildir.

`omnitron infra ingress` uygulama yığınlarından bağımsız olarak ana makineye ait ingress'i yönetir. `status` yapılandırılmış ve gözlemlenen nesli (generation) okur; `recover` kesintiye uğramış bir yayını kurtarır. Bildirim (manifest) tabanlı işlemler, karşılaştır-ve-değiştir (compare-and-swap) kontrolleri için beklenen nesli kullanır; böylece güncel olmayan bir plan daha yeni bir sahip durumunun üzerine yazamaz. Kullanılabilir işlemler için `omnitron infra ingress --help` komutuna başvurun ve hedeflenen ana makine ile sahibe ait JSON bildirimini sağlayın.

Kontrollü bir bakım penceresi için sahibin alan adlarını, TLS ayarlarını ve ayrılmış portlarını koruyun ve her rotanın konumları için `[{ "path": "/", "deny": 503 }]` kullanın. Servislerini veya statik bağlama noktalarını (mount) değiştirmeden önce doğrulayın ve uygulayın. HTTPS `503`, `Retry-After: 60` ve `Cache-Control: no-store` döndürür; diğer sahipler kendi rotalarını korur. `infra ingress restore` için önceki nesli ve bakım sahibi revizyonunu saklayın. Trafiği yalnızca özel hazırlık (readiness) kontrolleri geçtikten sonra açın. Ingress'i geri yüklemek uygulama süreçlerini veya verilerini değil, yönlendirmeyi değiştirir. Bakım durumu, açık bir yayınlama veya geri yükleme yapılana kadar arka plan servisi (daemon) yeniden başlatmalarında da kalıcı olur.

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

Parola girişi, hesap sayfalandırma ve atomik rol değişiklikleri için [Console erişimi](./access.md) sayfasına bakın. Bağımsız olarak doğrulanan ana makine sabitlemeleri (host pin), oturum sahipliği ve `Ctrl+]` ile bağlantı kesme için [SSH çalışma alanı](./terminal.md) sayfasına bakın.

| Komut | Sonuç |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | İncelenen kaydı çevrimdışı devreye alma ana makinesinde imzalayın. Herkese açık imzalı kaydı yazmak için `--key-file` ve `--output` parametrelerini sağlayın. [Sahip kurtarma](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | Çalışan arka plan servisinden etkin RPC izinleri |
| `omnitron access users` | Devam imleci (continuation cursor) ile güvenli hesap dizini |
| `omnitron access create` | Gizli bir istemden veya stdin'den okunan bir parolayla hesap oluşturun |
| `omnitron access role` | Karşılaştır-ve-değiştir rol değişikliği ve oturum iptali |
| `omnitron access revoke` | Bir hesabın oturumlarını iptal edin |
| `omnitron node ssh-key` | Bir ana makine parmak izini inceleyin veya açıkça güvenin |
| `omnitron node ssh` | Xec üzerinden etkileşimli kabuk |
| `omnitron terminal list` | Bu çağıranın sahip olduğu oturumları listeleyin |
| `omnitron terminal close` | Sahip olunan bir terminali kapatın |

## Dosya çalışma alanı {#file-workspace}

`omnitron files` denetlenen Console dosya servisini paylaşır. Komutlar arasında `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` ve `upload-abort` yer alır. Tümü `--json` bayrağını destekler; denetimli değişiklikler gözlemlenen bir `--version` kullanır. Tek bir dizin için `copy --archive-format <format> --archive-output archive|directory --archive-name <name>` açıkça bir arşiv dosyası veya geri yüklenen klasör seçer; `archive-formats --node <source> --to-node <destination>` düğüm çiftini yoklar. Bayraklar, örnekler, sahiplik, sınırlar ve kurtarma için [Dosya çalışma alanı](./files.md) sayfasına bakın.

Yığın durdurma/durum JSON çıktısı, düğüm başına onay içeren kalıcı bir `stopOperation` içerir.
Kaybolan bir yanıt onaylanmamış sayılır ve gerekli her düğüm durdurmayı onaylayana kadar CLI
başarısız olarak sonlanır. Yeniden denemeler, mevcut tahsis bağlamaları ve yükseltme ön koşulları
için [onaylı yığın durdurmaları](./projects.md#confirmed-stack-stops) bölümüne bakın.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md) — her bileşenin ne yaptığı
- [Arka plan servisi](./daemon.md) — `up` / `down` komutlarının gerçekte ne yaptığı
- [Servisler referansı](./services-reference.md) — her CLI komutunun hedeflediği
  RPC yüzeyi
- [Console](./console.md) — grafik arayüz (GUI) karşılığı
