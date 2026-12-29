---
id: "tr/omnitron/terminal"
slug: "/tr/docs/omnitron/terminal"
title: "SSH çalışma alanı"
description: "Sabitlenmiş ana bilgisayar anahtarları, canlı yetkilendirme ve CLI ile paylaşılan sınırlandırılmış oturumlarla Xec üzerinden çoklu SSH sekmeleri."
locale: "tr"
canonicalId: "omnitron/terminal"
canonicalSha256: "b8b51bb734dc0e6f"
---

# SSH çalışma alanı {#ssh-workspace}

Kenar çubuğundan **SSH çalışma alanı**'nı veya kayıtlı bir düğüm üzerinde **SSH**'yi açın. Her sekme, ilgili düğüm için yapılandırılmış SSH kimliğini kullanarak bağımsız bir etkileşimli kabuk başlatır. Çalışma alanı; bölünmüş görünüm, terminal içi arama, yazı tipi denetimleri, seçimi kopyalama, yerel salt okunur mod ve satır sonu ya da kontrol karakterleri yapıştırılmadan önce inceleme özelliklerini destekler.

Hizmet, PostgreSQL destekli kimlik doğrulama ve denetim ile bir master üzerinde çalışır. SSH bağlantısının sahibi daemon'dır. Kimlik bilgileri sunucuda kalır. Tarayıcı, terminali gecikmeli yüklenen xterm.js aracılığıyla işler; CLI ise aynı `OmnitronTerminal` RPC hizmetini kullanır. Xec; SSH kimlik doğrulamasını, protokol aktarımını ve kanal yaşam döngüsünü yönetir.

## Entegrasyon sınırı {#integration-boundary}

Yayımlanan Omnitron CLI, `@xec-sh/ssh` paketindeki Xec `SSHClient` istemcisini kullanır. [Omnitron 0.4.43](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/package.json), hem SSH hem de çekirdek Xec paketleri için `^0.13.10` sürümünü tanımlar. [Sürüm kontrol listesi](./release-readiness.md), bir çalışma zamanı güncellemesini denetleyici üzerinde etkinleştirmeden önce nasıl doğrulayacağınızı açıklar.

Terminal sürücüsü, paylaşılan istemcinin ana bilgisayar anahtarı yoklama, `connect` ve `requestShell` API'lerini kullanır. Bağlantı referansı yaşam döngüsü olaylarını dışa açar; ham aktarım yürütmesi gizli kalır. SSH kanalı ve SFTP sözleşmeleri `@xec-sh/ssh` paketine aittir. Omnitron; oturum yetkilendirmesi, hedef seçimi, PTY boyutu, girdi sıralaması ve çıktı saklamadan sorumludur. İkinci bir protokol istemcisi eklemez veya Xec'in kimlik doğrulama ve istek yaşam döngüsünü çoğaltmaz.

Otomatik komutlar ve yüklemeler Xec Core'un yürütme bağdaştırıcısını kullanır. Toplu yüklemeler ayrı bir motora sahiptir; böylece aktarımın sonlandırılması kontrol bağlantılarını kapatamaz. Mesh tünelleri, SSH paketinin havuzunda kiralama (lease) tutar: boşta kalma veya yaşam süresi sınırları etkin bir kiralamaya sahip bağlantıyı kapatamaz. Son tünel kapandığında normal geri kazanım devam eder. Başarısız olan bir tünel kapatma işlemi sahibine geri döndürülür; başarılı bir temizlik olarak raporlanmaz. Etkileşimli terminal oturumları, bir otomasyon havuzunun boşta kalma politikasını devralmak yerine aşağıda belirtilen kendi oturum sınırlarını korur.

## Sekmelerle çalışma {#working-with-tabs}

İçerik haritası (breadcrumb) yolu, yinelenen bir sayfa başlığı olmadan çalışma alanını tanımlar. Düğüm seçici ve **Yeni SSH sekmesi** görünür kalır; **Çalışma alanı eylemleri** ise ana bilgisayar anahtarı doğrulamasını, eşdeğer CLI komutunu ve denetim kaydını içerir.

Düzen denetimi varsayılan olarak **1 bölme** şeklindedir: yalnızca seçili sekme gösterilir. **2 bölme** seçeneğinin açıkça seçilmesi bölünmüş görünümü etkinleştirir ve seçili sekme ile eşleştirilmiş eş oturumu gösterir. İki görünür bölme arasında geçiş yapmak, üçüncü bir sekmeyi içeri çekmeden o çift içindeki etkin seçimi değiştirir; ikincil bölmeye odaklanmak onu temiz bir şekilde etkinleştirirken, yalnızca birincil veya tekli bölme bağlanma (mount) ya da düzen değişikliği sırasında otomatik klavye odağını alır. Her bölme kendi kararlı sekme adıyla etiketlenir. Çalışma alanı kullanılabilir alanı iki oturum arasında paylaştırır: içerik alanı en az 960 px genişliğinde olduğunda yan yana, aksi durumda alt alta yerleştirilir. Her iki bölme de pencere içinde kalır. Tek sekmeye düşene kadar kapatmak düzeni tek bölmeye sıfırlar. Geri kaydırma (scrollback) her terminalin kendi içinde kayar; pencere veya kenar çubuğu yeniden boyutlandırıldığında uzak PTY boyutları güncellenir. Sekmeler, içerik haritası dahil olmak üzere Console gezinmesi takip edilirken bağlı kalır.

Her bölmede girdi modu, arama ve bir **Terminal eylemleri** menüsü bulunur. **READ** yerel klavye ve yapıştırma girdisini devre dışı bırakır; uzak hesabın izinlerini değiştirmez. Arama büyüteç simgesiyle veya **Ctrl/⌘ + Shift + F** kısayoluyla açılır. Sonraki eşleşme için **Enter**, önceki eşleşme için **Shift + Enter** ve kabuğa dönmek için **Escape** tuşunu kullanın. Eylemler menüsü, seçimi kopyalama ile 10 ila 24 px arası metin boyutları ve 14 px sıfırlama seçeneği sunar. Her sekmenin kendi kapatma düğmesi vardır. Odaklanılmış bir sekmede **Delete** tuşu da aynı işlemi ister. Çalışan bir oturum, sekmesi etkin olmasa bile hedefinin adını belirten bir onay gerektirir. Kapatıldığı zaten bildirilmiş bir oturum, başka bir onay veya RPC çağrısı olmadan yerel olarak kaldırılır. Onay açıkken kabuk sonlanırsa bekleyen eylem yerel sekme temizliğine dönüşür. Etkin sekmeyi kapatmak komşu sekmeyi seçer; son sekmeyi kapatmak odağı **Yeni SSH sekmesi** düğmesine döndürür. Başka bir sekme kaldırıldığında sekme numaraları sabit kalır.

## Bağlantı ve kapanma geri bildirimi {#connection-and-closure-feedback}

**Yeni SSH sekmesi** hemen bekleyen bir sekme oluşturur. Düğümü ve SSH kimliğini adlandırır, geçen bekleme süresini gösterir ve daemon kabuğu açarken yanıt vermeye devam eder. Uydurulmuş bir yüzde değeri veya el sıkışma aşaması yoktur. Başka bir sekmeye geçtiğinizde, yeni bağlantı kurulduktan sonra da seçili sekme değişmez. Deneme sonuçlanana kadar yinelenen açma istekleri engellenir.

Reddedilen bir bağlantı, sekmesinde nedenini gösterir ve **Bağlantıyı yeniden dene** seçeneğini sunar. Aktarım zaman aşımı durumunda ise **unconfirmed** (doğrulanmadı) görünür: uzak işlem yine de gerçekleşmiş olabilir. Bağlanmamış kabuklar daemon'ın istemci bağlantı kesilmesi zaman aşımına tabidir; başarısız bir tarayıcı isteği kapanmanın kanıtı değildir. Başarısız düğüm/politika keşfinin ayrı bir yeniden deneme mekanizması vardır ve kalıcı bir yükleniyor durumunda bırakmaz.

Kapanan bölmeler, mevcut olduğunda geri kaydırma geçmişini, çıkış nedenini ve çıkış kodunu korur. Bir okuma/yazma hatasından sonra girdi hemen durur ve Console kapatma isteği gönderir. Kapatma onaylanana kadar oturum **Durum bilinmiyor** olarak gösterilir. Başarısız bir elle kapatma işlemi, görünür bir neden ve yeniden deneme seçeneğiyle birlikte sekmeyi ve onay iletişim kutusunu açık tutar. Başarılı kapatma sekmeyi kaldırır. Salt okunur girdi modu, kapalı bir oturumu veya kullanılamayan bir bağlantıyı geçersiz kılmaz.

## Bağlanmadan önce ana bilgisayarı doğrulama {#verify-the-host-before-connecting}

1. [Düğüm komutlarını](./cli.md#nodes-infrastructure-machines) kullanarak bir düğümü SSH ana bilgisayar adı, bağlantı noktası, kullanıcı ve kimlik bilgileriyle kaydedin.
2. **Çalışma alanı eylemleri**'ni (düğüm seçicinin yanındaki üç nokta simgesi) açın, ardından **Ana bilgisayar anahtarını doğrula**'yı seçin. Daemon, kimlik doğrulaması yapmayan bir el sıkışmada sunucunun anahtarını gözlemler.
3. SHA256 parmak izini, ana bilgisayarın sağlama (provisioning) konsolu gibi bağımsız olarak güvenilen bir kaynakla karşılaştırın. Bir OpenSSH ana bilgisayarı için yönetici şu komutu çalıştırabilir:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Güveni kaydetmek için doğrulanan parmak izini girin, ardından **Yeni SSH sekmesi**'ni seçin.

Gözlemlenen bir parmak izi, ana bilgisayar kimliğinin kanıtı değildir. Doğrulama işlemi, aynı güvenilmeyen ağ bağlantısından bir anahtarın kopyalanmasından ibaret olmamalıdır. Sabitleme (pin) değiştirme işlemi, önceki sabitlemeyi karşılaştır-ve-değiştir (compare-and-swap) koşulu olarak kullanır ve o düğüme ait oturumları kapatır. Bir sabitleme yalnızca kayıtlı ana bilgisayar, bağlantı noktası ve kullanıcı adı için geçerlidir; bu hedefin değiştirilmesi yeniden doğrulama gerektirir.

Aynı kayıtlı parmak izi; otomatik komutları, dosya yüklemelerini ve mesh tünellemeyi de korur. Sabitlenmemiş bir otomasyon hedefi için Xec, denetleyici üzerindeki mevcut ve güvenilen bir `known_hosts` girdisini kullanabilir. Etkileşimli oturumlar ise doğrulanmış bir kayıt sabitlemesi gerektirir. Farklı bir SSH hesabı veya bağlantı noktası seçen bir yığın kendi kimlik bilgilerini sağlamalıdır.

Kayıtlı bir ana bilgisayarı, SSH bağlantı noktasını veya hesabı değiştirirken aynı güncelleme içinde kimlik bilgilerini de sağlayın ya da açıkça temizleyin. Yeni kimlik bilgilerinin kaydedilmesi başarısız olursa yeni kayıt etkin kimlik bilgileri olmadan kalır. Kullanmadan önce bu kayıt üzerindeki güncellemeyi yeniden deneyin ve ana bilgisayar parmak izini doğrulayın. Önceden gönderilmiş bir uzak komut, güven değişikliğinden sonra da tamamlanabilir.

Sabitlemeler daemon'ın SQLite durum deposunda saklanır. Terminal açılması, kimlik doğrulamadan önce birebir sabitleme eşleşmesi gerektirir. Ana bilgisayar anahtarı yoklama ve terminal açma işlemleri Xec'in sınırlandırılmış bağlantı ve kabuk isteği yaşam döngüsünü kullanır. SSH bağdaştırıcı havuzları farklı ana bilgisayar anahtarı politikalarını ayrı tutar ve yeniden bağlanma sırasında bunları korur.

## Eşdeğer CLI iş akışı {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Düğüm seçici kayıtlı bir ad veya kimlik kabul eder. `Ctrl+]` tuş bileşimi CLI terminalini kapatır ve yerel terminal ayarlarını geri yükler. Console'daki **CLI komutunu kopyala** seçeneği aynı düğüm komutunu üretir.

Terminal listeleme ve kapatma işlemleri çağıranın sahip kimliğiyle sınırlıdır. Yerel CLI oturumları işletim sistemi tarafından yetkilendirilmiş yerel daemon kimliğine aittir; tarayıcı oturumları ise insan hesabına ve o hesabın kimliği doğrulanmış belirli oturumuna aittir. Aynı hesap için olsa bile başka bir tarayıcı oturum açması mevcut bir terminali okuyamaz veya kontrol edemez.

## Oturum yaşam süresi ve sınırları {#session-lifetime-and-limits}

| Ayar | Varsayılan |
| --- | --- |
| Etkin | master üzerinde `true` |
| Daemon genelinde etkin oturumlar | 32 |
| Sahip başına etkin oturumlar | 8 |
| Girdi olmadan boşta kalma | 15 dakika |
| Mutlak yaşam süresi | 8 saat |
| İstemciden çıktı okuması olmaması | 90 saniye |
| Oturum başına saklanan sunucu çıktısı | 256 KiB |
| En fazla çıktı okuma | 64 KiB |
| RPC başına en fazla girdi | 8 KiB |
| Kapatılan oturum saklama süresi | 60 saniye |

`TerminalPolicy` yapılandırmasını `IDaemonConfig.terminal` üzerinden programatik olarak özelleştirin (örneğin `DaemonStartOptions` içinde; `terminal`, `omnitron.config.ts` veya `~/.omnitron/config.json` dosyalarından okunmaz):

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

Sayılar pozitif tam sayı olmalıdır; desteklenen üst sınırlar daemon genelinde 128 ve sahip başına 32'dir. `enabled: false` ayarı terminal oluşturmayı devre dışı bırakır. Yeni arka uç kodunu veya başlangıç yapılandırmasını uygulamak için daemon'ı derleyip yeniden başlatın; yalnızca ön yüzün yeniden derlenmesi yeni RPC hizmetlerini kaydetmez.

Çıktı, UTF-8 sınırlarını ve terminal protokollerini koruyarak mutlak bir bayt imleciyle base64 baytları olarak iletilir. Yavaş bir okuyucu, atlanan bayt sayısını açıkça alır. `hasMore`, kabuk kapandıktan sonra istemcinin saklanan çıktıyı boşaltmasına olanak tanır. Girdi sıralanır ve tekilleştirilir; belirsiz bir yazma hatası, komutu yeniden yürütmek yerine oturumu kapatır.

Sunucuda saklanan durumu sona erdikten sonra da oturum kapatma işlemi eşgüçlü (idempotent) kalır; böylece eski bir sekme yine de kaldırılabilir. Bu işlem için yine geçerli yönetici yetkisi gerekir. Başka bir oturum açmaya ait canlı oturuma erişilemez.

## Yetkilendirme ve denetim {#authorization-and-audit}

SSH için yönetici rolü ve geçerli bir insan oturumu ya da güvenilen yerel Unix soket kimliği gerekir. Bir makine `service_role` rolü etkileşimli terminal açamaz. Daemon her yöntem çağrısında yetkilendirmeyi ve sahipliği yeniden denetler; iki saniyelik tarama döngüsü de yetkisi iptal edilen oturumları, kaldırılan hedefleri ve süresi dolan kabukları kapatır.

Ana bilgisayar güveni ve terminal açma işlemleri ilerlemeden önce bir denetim kaydı yazılmasını gerektirir. Denetim kaydı hedef kimliğini, sahipliği ve yaşam döngüsü olaylarını kaydeder. Komutları, terminal çıktısını, parolaları veya anahtar materyalini bilinçli olarak kaydetmez. **Denetim** bölümünü veya `omnitron audit --resource terminal` komutunu kullanın. Oturum yaşam süresi denetimi bir kabuk dökümü değildir.

Loopback dışında HTTPS kullanın. xterm.js otomatik URL açma veya OSC 52 pano yazma özellikleri olmadan çalışır. Çok satırlı veya kontrol karakterli yapıştırma işlemleri inceleme gerektirir. **Salt okunur** modu o bölme için girdiyi devre dışı bırakır; bu yerel bir kullanılabilirlik denetimidir, ayrı bir sunucu izni değildir. Uzak kabuk, kayıtlı SSH kullanıcısının tüm işletim sistemi haklarına sahip olmaya devam eder.

## Neler kalıcıdır {#what-persists}

Sekmeler ve çıktıları mevcut Console içindeki gezinmeler boyunca korunur. Tarayıcı yenilemesi veya daemon yeniden başlatması sonrasında kalmazlar. Tarayıcıyı kapatmak, bağlantı kesilme zaman aşımının ardından oturumu sonlandırır. Hiçbir komut otomatik olarak yeniden yürütülmez ve hiçbir kabuk otomatik olarak yeniden bağlanmaz. İş yükünün kendisinin bir bağlantıdan daha uzun yaşaması gerektiğinde uzak bir terminal çoklayıcı (multiplexer) kullanın.

Bu çalışma alanı etkileşimli PTY kabukları sağlar. Dosya aktarımı, atlama ana bilgisayarı (jump-host) yapılandırması, SSH aracı yönlendirmesi, paylaşılan oturumlar ve kalıcı oturum kaydı burada sunulmaz. Bunlar eklenmeden önce ayrı izin ve yaşam döngüsü tasarımı gerektirir.

Bkz. [Console erişimi](./access.md), [Xterm güvenlik yönergeleri](https://xtermjs.org/docs/guides/security/) ve [OpenSSH parmak izi incelemesi](https://man.openbsd.org/ssh-keygen.1).
