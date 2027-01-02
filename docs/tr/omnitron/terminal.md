---
id: "tr/omnitron/terminal"
slug: "/tr/docs/omnitron/terminal"
title: "SSH çalışma alanı"
description: "Sabitlenmiş ana bilgisayar anahtarları, canlı yetkilendirme ve CLI ile paylaşılan sınırlı oturumlarla Xec üzerinden birden fazla SSH sekmesi."
locale: "tr"
canonicalId: "omnitron/terminal"
canonicalSha256: "bbe39725791c13e7"
---

# SSH çalışma alanı {#ssh-workspace}

Kenar çubuğundan **SSH çalışma alanı** bölümünü veya kayıtlı bir düğümdeki **SSH** seçeneğini açın. Her sekme, o düğüm için yapılandırılmış SSH kimliğini kullanarak bağımsız bir etkileşimli kabuk oluşturur. Çalışma alanı bölünmüş görünümü, terminal aramasını, yazı tipi kontrollerini, seçim kopyalamayı, yerel salt okunur modu ve satır sonlarını veya kontrol karakterlerini yapıştırmadan önce incelemeyi destekler.

Hizmet, PostgreSQL destekli kimlik doğrulama ve denetimle bir master üzerinde çalışır. SSH bağlantısının sahipliği daemon'dadır. Kimlik bilgileri sunucuda kalır. Tarayıcı, terminali tembel yüklenen (lazy-loaded) xterm.js aracılığıyla işler; CLI da aynı `OmnitronTerminal` RPC hizmetini kullanır. SSH kimlik doğrulaması, protokol aktarımı ve kanal yaşam döngüsü Xec tarafından yönetilir.

## Entegrasyon sınırı {#integration-boundary}

Yayımlanan Omnitron CLI, `@xec-sh/ssh` paketindeki Xec `SSHClient` bileşenini kullanır. [Omnitron 0.4.51](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/package.json), hem SSH hem de çekirdek Xec paketleri için `^0.13.11` sürümünü bildirir. [Sürüm kontrol listesi](./release-readiness.md), bir çalışma zamanı güncellemesini denetleyici üzerinde etkinleştirmeden önce nasıl doğrulayacağınızı açıklar.

Terminal sürücüsü, paylaşılan istemcinin ana bilgisayar anahtarı yoklama (host-key probe), `connect` ve `requestShell` API'lerini kullanır. Bağlantı referansı yaşam döngüsü olaylarını dışa açar; ham aktarım yürütmesi gizli kalır. SSH kanalı ve SFTP sözleşmeleri `@xec-sh/ssh` paketine aittir. Omnitron ise oturum yetkilendirmesi, hedef seçimi, PTY boyutu, girdi sıralaması ve çıktı saklama sorumluluğunu üstlenir. İkinci bir protokol istemcisi eklemez veya Xec'in kimlik doğrulama ve istek yaşam döngüsünü yinelemez.

Otomatikleştirilmiş komutlar ve yüklemeler Xec Core'un yürütme bağdaştırıcısını kullanır. Toplu yüklemeler ayrı bir motora sahiptir; böylece aktarım kapanışı kontrol bağlantılarını kapatamaz. Mesh tünelleri, SSH paketinin havuzunda kira (lease) tutar: boşta kalma veya yaşam süresi sınırları etkin bir kirası olan bağlantıyı kapatamaz. Son tünel kapandığında normal geri kazanım süreci devam eder. Başarısız bir tünel kapatma işlemi sahibine geri döndürülür; başarılı bir temizlik olarak raporlanmaz. Etkileşimli terminal oturumları, bir otomasyon havuzunun boşta kalma ilkesini devralmak yerine aşağıda belirtilen kendi oturum sınırlarını korur.

## Sekmelerle çalışma {#working-with-tabs}

İçerik haritası (breadcrumb) yolu, yinelenen bir sayfa başlığı olmadan çalışma alanını tanımlar. Düğüm seçici ve **Yeni SSH sekmesi** görünür kalır; **Çalışma alanı eylemleri** ise ana bilgisayar anahtarı doğrulamasını, eşdeğer CLI komutunu ve denetim izini içerir.

Düzen denetimi varsayılan olarak **1 bölme** gösterir: yalnızca seçili sekme görüntülenir. **2 bölme** seçildiğinde bölünmüş görünüm açıkça etkinleştirilir ve seçili sekme ile eşleştirilmiş eş oturum gösterilir. Görünür iki bölme arasında geçiş yapmak, üçüncü bir sekmeyi içeri çekmeden bu çift içindeki etkin seçimi değiştirir; ikincil bölmeye odaklanmak onu temiz bir şekilde etkinleştirirken, bileşen bağlandığında veya düzen değiştiğinde otomatik klavye odağını yalnızca birincil veya tekil bölme alır. Her bölme, kararlı sekme adıyla etiketlenir. Çalışma alanı kullanılabilir alanı iki oturum arasında paylaşır: içerik alanı en az 960 px genişliğinde olduğunda yan yana, aksi durumda alt alta yerleşir. Her iki bölme de pencere içinde kalır. Tek bir sekmeye düşene kadar sekmeleri kapatmak düzeni tek bölmeye sıfırlar. Geri kaydırma (scrollback) her terminalin kendi içinde kayar ve pencerenin veya kenar çubuğunun yeniden boyutlandırılması uzak PTY boyutlarını günceller. İçerik haritası bağlantıları da dahil olmak üzere Console gezinmesi sırasında sekmeler bağlı kalır.

Her bölme girdi modunu, aramayı ve bir **Terminal eylemleri** menüsünü sunar. **SALT OKUNUR** yerel klavye ve yapıştırma girdisini devre dışı bırakır; uzak hesabın izinlerini değiştirmez. Arama, büyüteç simgesiyle veya **Ctrl/⌘ + Shift + F** ile açılır. Sonraki eşleşme için **Enter**, önceki eşleşme için **Shift + Enter** ve kabuğa dönmek için **Escape** tuşunu kullanın. Eylemler menüsü seçim kopyalama ve 14 px sıfırlama seçeneğiyle birlikte 10 ile 24 px arasında metin boyutları sağlar. Her sekmenin kendi kapatma düğmesi vardır. Odaklanılan bir sekmede **Delete** tuşu da aynı işlemi ister. Çalışan bir oturum, sekmesi etkin olmadığında bile hedefini belirten bir onay gerektirir. Zaten kapalı olarak bildirilen bir oturum, başka bir onay veya RPC çağrısı olmadan yerel olarak kaldırılır. Onay iletişim kutusu açıkken kabuk sonlanırsa bekleyen işlem yerel sekme temizliğine dönüşür. Etkin sekmenin kapatılması komşu sekmeyi seçer; son sekmenin kapatılması ise odağı **Yeni SSH sekmesi** düğmesine geri döndürür. Başka bir sekme kaldırıldığında sekme numaraları sabit kalır.

## Bağlantı ve kapanış geri bildirimi {#connection-and-closure-feedback}

**Yeni SSH sekmesi** hemen bekleyen bir sekme oluşturur. Düğümü ve SSH kimliğini belirtir, geçen bekleme süresini gösterir ve daemon kabuğu açarken yanıt vermeye devam eder. Uydurulmuş bir yüzde veya el sıkışma aşaması yoktur. Başka bir sekmeye geçildiğinde, yeni bağlantı tamamlandığında bu seçim korunur. Yinelenen açma istekleri, deneme sonuçlanana kadar engellenir.

Reddedilen bir bağlantı, sekmesinde nedenini gösterir ve **Bağlantıyı yeniden dene** seçeneğini sunar. Bunun yerine bir aktarım zaman aşımı gerçekleştiğinde **onaylanmamış** durumu görünür: uzak işlem yine de gerçekleşmiş olabilir. Bağlanmamış kabuklar daemon'ın istemci bağlantısı kesilme zaman aşımına tabidir; başarısız bir tarayıcı isteği kapanış kanıtı değildir. Başarısız düğüm/ilke keşfi ayrı bir yeniden deneme mekanizmasına sahiptir ve kalıcı bir yükleme durumu bırakmaz.

Kapanan bölmeler geri kaydırma geçmişini, çıkış nedenini ve mevcut olduğunda çıkış kodunu korur. Bir okuma/yazma hatasının ardından girdi hemen durur ve Console kapanış ister. Bu kapanış onaylanana kadar oturum **Durum bilinmiyor** olarak gösterilir. Başarısız bir manuel kapatma işlemi, görünür bir neden ve yeniden deneme seçeneğiyle sekmeyi ve onay iletişim kutusunu açık tutar. Başarılı kapanış sekmeyi kaldırır. Salt okunur girdi modu, kapalı bir oturumu veya kullanılamayan bir bağlantıyı geçersiz kılmaz.

## Bağlanmadan önce ana bilgisayarı doğrulama {#verify-the-host-before-connecting}

1. [Düğüm komutlarını](./cli.md#nodes-infrastructure-machines) kullanarak bir düğümü SSH ana bilgisayar adı, bağlantı noktası, kullanıcı ve kimlik bilgisiyle kaydedin.
2. **Çalışma alanı eylemleri** menüsünü (düğüm seçicinin yanındaki üç nokta) açın, ardından **Ana bilgisayar anahtarını doğrula** seçeneğini seçin. Daemon, kimlik doğrulaması yapmayan bir el sıkışmada sunucunun anahtarını gözlemler.
3. SHA256 parmak izini, ana bilgisayarın sağlama konsolu gibi bağımsız olarak güvenilen bir kaynakla karşılaştırın. Bir OpenSSH ana bilgisayarı için bir yönetici şu komutu çalıştırabilir:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Güveni kaydetmek için doğrulanan parmak izini girin, ardından **Yeni SSH sekmesi** seçeneğini seçin.

Gözlemlenen bir parmak izi, ana bilgisayar kimliğinin kanıtı değildir. Doğrulama, aynı güvenilmeyen ağ bağlantısından bir anahtarı kopyalamaktan ibaret olmamalıdır. Sabitleme (pin) değiştirme işlemi, önceki sabitlemeyi bir karşılaştır-ve-değiştir (compare-and-swap) koşulu olarak kullanır ve o düğüm için oturumları kapatır. Bir sabitleme kayıtlı ana bilgisayar, bağlantı noktası ve kullanıcı adı için geçerlidir; bu hedefin değiştirilmesi yeniden doğrulama gerektirir.

Aynı kayıtlı parmak izi otomatikleştirilmiş komutları, dosya yüklemelerini ve mesh tünellemeyi de korur. Sabitlenmemiş bir otomasyon hedefi için Xec, denetleyicideki mevcut güvenilir bir `known_hosts` girdisini kullanabilir. Etkileşimli oturumlar ise doğrulanmış bir kayıt sabitlemesi gerektirir. Farklı bir SSH hesabı veya bağlantı noktası seçen bir yığın kendi kimlik bilgilerini sağlamalıdır.

Kayıtlı bir ana bilgisayarı, SSH bağlantı noktasını veya hesabı değiştirirken aynı güncelleme içinde kimlik bilgilerini sağlayın veya açıkça temizleyin. Yeni kimlik bilgilerinin kaydedilmesi başarısız olursa değiştirilen kayıt etkin kimlik bilgileri olmadan kalır. Kullanmadan önce bu kayıt üzerindeki güncellemeyi yeniden deneyin ve ana bilgisayar parmak izini doğrulayın. Halihazırda gönderilmiş bir uzak komut, bir güven değişikliğinden sonra da tamamlanabilir.

Sabitlemeler daemon'ın SQLite durum deposunda saklanır. Terminal açmak için kimlik doğrulamadan önce tam bir sabitleme eşleşmesi gerekir. Ana bilgisayar anahtarı yoklama ve terminal açma işlemleri Xec'in sınırlı bağlantı ve kabuk isteği yaşam döngüsünü kullanır. SSH bağdaştırıcı havuzları farklı ana bilgisayar anahtarı ilkelerini ayrı tutar ve yeniden bağlanma sırasında bunları korur.

## Eşdeğer CLI iş akışı {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --expect SHA256:<trusted-fingerprint>
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Etkileşimli olmayan kontrollerde tam kayıtlı düğüm kimliğinin yanı sıra eşleşen gözlemlenen ve güvenilen SHA256 parmak izlerini zorunlu kılmak için `--expect <fingerprint>` kullanın. Düğüm seçici kayıtlı bir ad veya kimlik kabul eder. `Ctrl+]` CLI terminalini kapatır ve yerel terminal ayarlarını geri yükler. Console'daki **CLI komutunu kopyala** seçeneği de aynı düğüm komutunu üretir.

Terminal listeleme ve kapatma işlemleri çağıranın sahip kimliğiyle sınırlıdır. Yerel CLI oturumları işletim sistemi tarafından yetkilendirilmiş yerel daemon kimliğine; tarayıcı oturumları ise insan hesabına ve onun kimliği doğrulanmış belirli oturumuna aittir. Aynı hesap için olsa bile başka bir tarayıcı oturum açması mevcut bir terminali okuyamaz veya denetleyemez.

## Oturum yaşam süresi ve sınırları {#session-lifetime-and-limits}

| Ayar | Varsayılan |
| --- | --- |
| Etkin | Master üzerinde `true` |
| Daemon genelinde etkin oturumlar | 32 |
| Sahip başına etkin oturumlar | 8 |
| Girdi olmadan boşta kalma | 15 dakika |
| Mutlak yaşam süresi | 8 saat |
| İstemciden çıktı okuması olmadan | 90 saniye |
| Oturum başına saklanan sunucu çıktısı | 256 KiB |
| Maksimum çıktı okuması | 64 KiB |
| RPC başına maksimum girdi | 8 KiB |
| Kapalı oturum saklama süresi | 60 saniye |

`TerminalPolicy` ayarını `IDaemonConfig.terminal` üzerinden programatik olarak özelleştirin (örneğin `DaemonStartOptions` içinde; `terminal`, `omnitron.config.ts` veya `~/.omnitron/config.json` dosyalarından okunmaz):

```typescript
const terminalPolicy = {
  enabled: true,
  maxSessions: 32,
  maxSessionsPerOwner: 8,
  idleTimeoutMs: 15 * 60_000,
  absoluteTimeoutMs: 8 * 60 * 60_000,
  disconnectTimeoutMs: 90_000,
};
```

Sayılar pozitif tam sayılar olmalıdır; desteklenen üst sınırlar daemon genelinde 128 ve sahip başına 32'dir. `enabled: false` terminal oluşturmayı devre dışı bırakır. Yeni arka uç kodunu veya başlangıç yapılandırmasını uygulamak için daemon'ı derleyip yeniden başlatın; yalnızca ön uç yeniden derlemesi yeni RPC hizmetlerini kaydetmez.

Çıktı, UTF-8 sınırlarını ve terminal protokollerini koruyarak mutlak bir bayt imleciyle birlikte base64 baytları olarak taşınır. Yavaş bir okuyucu açık bir atılan bayt sayısı alır. `hasMore`, kabuk kapandıktan sonra istemcinin saklanan çıktıyı boşaltmasına olanak tanır. Girdi sıralanır ve yinelenenler ayıklanır; belirsiz bir yazma hatası komutu yeniden oynatmak yerine oturumu kapatır.

Saklanan sunucu durumu sona erdikten sonra bir oturumu kapatmak eşgüçlüdür (idempotent), böylece eski bir sekme yine de kaldırılabilir. Bu işlem yine de geçerli yönetici yetkisi gerektirir. Başka bir oturum açmaya ait canlı bir oturuma erişilemez.

## Yetkilendirme ve denetim {#authorization-and-audit}

SSH, yönetici rolünü ve geçerli bir insan oturumunu ya da güvenilir yerel Unix soketi kimliğini gerektirir. Bir makine `service_role` rolü etkileşimli bir terminal açamaz. Daemon her yöntemde yetkilendirmeyi ve sahipliği yeniden denetler; iki saniyelik taraması da iptal edilen oturumları, kaldırılan hedefleri ve süresi dolan kabukları kapatır.

Ana bilgisayar güveni ve terminal açma işlemleri devam etmeden önce bir denetim kaydı yazılmasını gerektirir. Denetim; hedef kimliğini, sahipliği ve yaşam döngüsü olaylarını kaydeder. Komutları, terminal çıktısını, parolaları veya anahtar materyalini kasıtlı olarak kaydetmez. **Denetim** bölümünü veya `omnitron audit --resource terminal` komutunu kullanın. Oturum yaşam süresi denetimi bir kabuk dökümü değildir.

Geri döngü (loopback) dışında HTTPS kullanın. xterm.js, otomatik URL açma veya OSC 52 pano yazma işlemleri olmadan çalışır. Çok satırlı veya kontrol karakteri içeren yapıştırmalar inceleme gerektirir. **Salt okunur** modu o bölme için girdiyi devre dışı bırakır; bu ayrı bir sunucu izni değil, yerel bir kullanılabilirlik denetimidir. Uzak kabuk, kayıtlı SSH kullanıcısının tüm işletim sistemi haklarına sahip olmaya devam eder.

## Neler kalıcıdır {#what-persists}

Sekmeler ve çıktıları geçerli Console içindeki gezinmeler boyunca korunur. Tarayıcının yeniden yüklenmesinde veya daemon yeniden başlatıldığında korunmazlar. Tarayıcıyı kapatmak, bağlantı kesilme zaman aşımının ardından oturumu sonlandırır. Hiçbir komut otomatik olarak yeniden oynatılmaz ve hiçbir kabuk otomatik olarak yeniden bağlanmaz. İş yükünün kendisi bir bağlantıdan daha uzun süre yaşamalıysa uzak bir terminal çoklayıcı (multiplexer) kullanın.

Bu çalışma alanı etkileşimli PTY kabukları sağlar. Dosya aktarımı, atlama ana bilgisayarı (jump-host) yapılandırması, SSH aracı yönlendirmesi (agent forwarding), paylaşılan oturumlar ve kalıcı oturum kaydı burada sunulmaz. Bunlar eklenmeden önce ayrı izin ve yaşam döngüsü tasarımı gerektirir.

Bkz. [Console erişimi](./access.md), [Xterm güvenlik kılavuzu](https://xtermjs.org/docs/guides/security/) ve [OpenSSH parmak izi incelemesi](https://man.openbsd.org/ssh-keygen.1).
