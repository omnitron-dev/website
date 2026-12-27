---
id: "tr/omnitron/terminal"
slug: "/tr/docs/omnitron/terminal"
title: "SSH çalışma alanı"
description: "Sabitlenmiş ana bilgisayar anahtarları, canlı yetkilendirme ve CLI ile paylaşılan sınırlı oturumlarla Xec üzerinden çoklu SSH sekmeleri."
locale: "tr"
canonicalId: "omnitron/terminal"
canonicalSha256: "5e15ac964274292d"
---

# SSH çalışma alanı {#ssh-workspace}

Kenar çubuğundan **SSH workspace** öğesini veya kayıtlı bir düğüm üzerinden **SSH** seçeneğini açın. Her sekme, ilgili düğüm için yapılandırılmış SSH kimliğini kullanarak bağımsız bir etkileşimli kabuk oluşturur. Çalışma alanı; bölünmüş görünümü, terminal içi aramayı, yazı tipi kontrollerini, seçimi kopyalamayı, yerel salt okunur modu ve satır sonu ya da kontrol karakterlerini yapıştırmadan önce inceleme adımını destekler.

Hizmet, PostgreSQL destekli kimlik doğrulama ve denetim ile bir master üzerinde çalışır. SSH bağlantısının sahibi daemon'dur. Kimlik bilgileri sunucuda kalır. Tarayıcı, terminali tembel yüklenen xterm.js aracılığıyla işler; CLI ise aynı `OmnitronTerminal` RPC hizmetini kullanır. SSH kimlik doğrulamasını, protokol aktarımını ve kanal yaşam döngüsünü Xec yönetir.

## Entegrasyon sınırı {#integration-boundary}

Yayımlanan Omnitron CLI, `@xec-sh/ssh` paketindeki Xec `SSHClient` bileşenini kullanır. [Omnitron 0.4.39](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/package.json), hem SSH hem de çekirdek Xec paketleri için `^0.13.10` sürümünü tanımlar. Bir çalışma zamanı güncellemesinin denetleyicide etkinleştirilmeden önce nasıl nitelendirileceği [sürüm kontrol listesinde](./release-readiness.md) açıklanmaktadır.

Terminal sürücüsü, paylaşılan istemcinin ana bilgisayar anahtarı yoklama, `connect` ve `requestShell` API'lerini kullanır. Bağlantı referansı yaşam döngüsü olaylarını dışa açar; ham aktarım yürütmesi gizli kalır. SSH kanalı ve SFTP sözleşmeleri `@xec-sh/ssh` paketine aittir. Omnitron; oturum yetkilendirmesi, hedef seçimi, PTY boyutu, girdi sıralaması ve çıktı saklamadan sorumludur. İkinci bir protokol istemcisi eklemez veya Xec'in kimlik doğrulama ve istek yaşam döngüsünü kopyalamaz.

Otomatik komutlar ve yüklemeler Xec Core'un yürütme bağdaştırıcısını kullanır. Toplu yüklemeler ayrı bir motora sahiptir; böylece aktarımın kapatılması kontrol bağlantılarını sonlandıramaz. Mesh tünelleri, SSH paketinin havuzunda kiralamalar tutar: boşta kalma veya yaşam süresi sınırları, etkin kiralamaya sahip bir bağlantıyı kapatamaz. Son tünel kapandığında normal geri kazanım devam eder. Başarısız bir tünel kapatma işlemi sahibine döndürülür; başarılı bir temizlik olarak raporlanmaz. Etkileşimli terminal oturumları, bir otomasyon havuzunun boşta kalma ilkesini devralmak yerine aşağıda belirtilen kendi oturum sınırlarını korur.

## Sekmelerle çalışma {#working-with-tabs}

İçerik haritası, yinelenen bir sayfa başlığı olmadan çalışma alanını tanımlar. Düğüm seçici ve **New SSH tab** görünür kalır; **Workspace actions** menüsü ise ana bilgisayar anahtarı doğrulamasını, eşdeğer CLI komutunu ve denetim izini içerir.

Düzen denetimi varsayılan olarak **1 pane** değerini gösterir: yalnızca seçili sekme görüntülenir. **2 panes** seçildiğinde bölünmüş görünüm açıkça etkinleştirilir ve seçili sekme ile açık başka bir oturum birlikte gösterilir. Her bölme kendi kararlı sekme adıyla etiketlenir. Çalışma alanı kullanılabilir alanı iki oturum arasında paylaştırır: içerik alanı en az 960 px genişliğindeyse yan yana, aksi durumda alt alta yerleştirilir. Her iki bölme de pencere içinde kalır. Tek sekmeye düşecek şekilde kapatma yapıldığında düzen tek bölmeye sıfırlanır. Geri kaydırma her terminalin kendi içinde kaydırılır ve pencere ya da kenar çubuğu yeniden boyutlandırıldığında uzak PTY boyutları güncellenir. İçerik haritası dahil olmak üzere Console gezintisi sırasında sekmeler bağlı kalır.

Her bölme girdi modunu, aramayı ve bir **Terminal actions** menüsünü sunar. **READ** yerel klavye ve yapıştırma girdisini devre dışı bırakır; uzak hesabın izinlerini değiştirmez. Arama, büyüteç simgesiyle veya **Ctrl/⌘ + Shift + F** kısayoluyla açılır. Sonraki eşleşme için **Enter**, önceki eşleşme için **Shift + Enter** ve kabuğa dönmek için **Escape** tuşunu kullanın. Eylemler menüsü, seçimi kopyalama işlevini ve 14 px sıfırlama seçeneğiyle birlikte 10 ila 24 px arası metin boyutlarını sunar. Her sekmenin kendi kapatma düğmesi vardır. Odaklanılmış bir sekmede **Delete** tuşuna basmak da aynı işlemi ister. Çalışan bir oturum, sekmesi etkin olmadığında bile hedefini adlandıran bir onay gerektirir. Zaten kapalı olarak bildirilmiş bir oturum, başka bir onay veya RPC çağrısı olmadan yerel olarak kaldırılır. Onay penceresi açıkken kabuk sonlanırsa bekleyen eylem yerel sekme temizliğine dönüşür. Etkin sekmeyi kapatmak komşusunu seçer; son sekmeyi kapatmak odağı **New SSH tab** düğmesine geri döndürür. Başka bir sekme kaldırıldığında sekme numaraları sabit kalır.

## Bağlantı ve kapatma geri bildirimleri {#connection-and-closure-feedback}

**New SSH tab** hemen bekleyen bir sekme oluşturur. Düğümü ve SSH kimliğini adlandırır, geçen bekleme süresini gösterir ve daemon kabuğu açarken yanıt vermeye devam eder. Uydurulmuş bir yüzde veya el sıkışma aşaması gösterilmez. Başka bir sekmeye geçerseniz, yeni bağlantı kurulduktan sonra bile aktif sekme değişmez. Mevcut deneme sonuçlanana kadar yinelenen açma istekleri engellenir.

Reddedilen bir bağlantı, sekmesinde nedeni görüntüler ve **Retry connection** seçeneğini sunar. Bunun yerine bir aktarım zaman aşımı oluşursa **unconfirmed** yazar: uzak işlem yine de gerçekleşmiş olabilir. Bağlı olmayan kabuklar daemon'un istemci bağlantı kesme zaman aşımına tabidir; başarısız bir tarayıcı isteği kapatmanın kanıtı değildir. Başarısız düğüm/ilke keşfinin ayrı bir yeniden deneme mekanizması vardır ve kalıcı bir yükleme durumu bırakmaz.

Kapatılan bölmeler geri kaydırma geçmişlerini, çıkış nedenlerini ve mevcutsa çıkış kodlarını korur. Bir okuma/yazma hatasının ardından girdi hemen durur ve Console kapatma ister. Kapatma onaylanana kadar oturum **State unknown** olarak gösterilir. Başarısız bir manuel kapatma işlemi sekmeyi ve onay iletişim kutusunu görünür bir neden ve yeniden deneme seçeneğiyle birlikte korur. Başarılı kapatma sekmeyi kaldırır. Salt okunur girdi modu, kapalı bir oturumu veya kullanılamayan bir bağlantıyı geçersiz kılmaz.

## Bağlanmadan önce ana bilgisayarı doğrulama {#verify-the-host-before-connecting}

1. [Düğüm komutlarını](./cli.md#nodes-infrastructure-machines) kullanarak bir düğümü SSH ana bilgisayar adı, bağlantı noktası, kullanıcı ve kimlik bilgisiyle kaydedin.
2. **Workspace actions** menüsünü (düğüm seçicinin yanındaki üç nokta) açın ve **Verify host key** seçeneğini belirleyin. Daemon, kimlik doğrulaması yapmayan bir el sıkışma sırasında sunucunun anahtarını gözlemler.
3. SHA256 parmak izini, ana bilgisayarın sağlama konsolu gibi bağımsız olarak güvenilen bir kaynakla karşılaştırın. Bir OpenSSH ana bilgisayarı için yönetici şu komutu çalıştırabilir:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Güveni kaydetmek için doğrulanan parmak izini girin, ardından **New SSH tab** seçeneğini belirleyin.

Gözlemlenen bir parmak izi, ana bilgisayar kimliğinin kanıtı değildir. Doğrulama, aynı güvenilmeyen ağ bağlantısından bir anahtar kopyalamaktan ibaret olmamalıdır. Sabitleme değişikliği, önceki sabitlemeyi bir karşılaştır-ve-değiştir koşulu olarak kullanır ve o düğüm için oturumları kapatır. Bir sabitleme yalnızca kayıtlı ana bilgisayar, bağlantı noktası ve kullanıcı adı için geçerlidir; bu hedefi değiştirmek yeniden doğrulama gerektirir.

Aynı kayıtlı parmak izi otomatik komutları, dosya yüklemelerini ve mesh tünellemeyi de korur. Sabitlenmemiş bir otomasyon hedefi için Xec, denetleyici üzerinde mevcut ve güvenilen bir `known_hosts` girdisini kullanabilir. Etkileşimli oturumlar doğrulanmış bir kayıt sabitlemesi gerektirir. Farklı bir SSH hesabı veya bağlantı noktası seçen bir yığın kendi kimlik bilgilerini sağlamalıdır.

Kayıtlı bir ana bilgisayarı, SSH bağlantı noktasını veya hesabını değiştirirken kimlik bilgilerini aynı güncelleme içinde sağlayın veya açıkça temizleyin. Yeni kimlik bilgilerinin kaydedilmesi başarısız olursa yeni kayıt etkin kimlik bilgileri olmadan kalır. Kullanmadan önce bu kayıt üzerinde güncellemeyi yeniden deneyin ve ana bilgisayar parmak izini doğrulayın. Halihazırda gönderilmiş bir uzak komut, güven değişikliğinden sonra da tamamlanabilir.

Sabitlemeler daemon'un SQLite durum deposunda saklanır. Terminal açmak, kimlik doğrulamasından önce tam bir sabitleme eşleşmesi gerektirir. Ana bilgisayar anahtarı yoklama ve terminal açma işlemleri Xec'in sınırlı bağlantı ve kabuk isteği yaşam döngüsünü kullanır. SSH bağdaştırıcı havuzları farklı ana bilgisayar anahtarı ilkelerini ayrı tutar ve yeniden bağlanma sırasında bunları korur.

## Eşdeğer CLI iş akışı {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Düğüm seçici kayıtlı bir ad veya kimlik kabul eder. `Ctrl+]` CLI terminalini kapatır ve yerel terminal ayarlarını geri yükler. Console'daki **Copy CLI command** seçeneği aynı düğüm komutunu üretir.

Terminal listeleme ve kapatma işlemleri çağıranın sahip kimliğiyle sınırlıdır. Yerel CLI oturumları işletim sistemi tarafından yetkilendirilen yerel daemon kimliğine aittir; tarayıcı oturumları ise insan hesabına ve onun belirli kimliği doğrulanmış oturumuna aittir. Aynı hesap için bile olsa başka bir tarayıcı oturum açma işlemi mevcut bir terminali okuyamaz veya denetleyemez.

## Oturum süresi ve sınırları {#session-lifetime-and-limits}

| Ayar | Varsayılan |
| --- | --- |
| Etkin | Bir master üzerinde `true` |
| Daemon genelinde etkin oturumlar | 32 |
| Sahip başına etkin oturumlar | 8 |
| Girdisiz boşta kalma | 15 dakika |
| Mutlak yaşam süresi | 8 saat |
| İstemciden çıktı okuması olmaması | 90 saniye |
| Oturum başına sunucuda saklanan çıktı | 256 KiB |
| En fazla çıktı okuması | 64 KiB |
| RPC başına en fazla girdi | 8 KiB |
| Kapalı oturum saklama süresi | 60 saniye |

İlkeyi daemon yapılandırmasında ayarlayın:

```typescript
export default {
  daemon: {
    terminal: {
      enabled: true,
      maxSessions: 32,
      maxSessionsPerOwner: 8,
      idleTimeoutMs: 15 * 60_000,
      absoluteTimeoutMs: 8 * 60 * 60_000,
      disconnectTimeoutMs: 90_000,
    },
  },
};
```

Sayılar pozitif tam sayı olmalıdır; desteklenen üst sınırlar daemon genelinde 128 ve sahip başına 32'dir. `enabled: false` terminal oluşturmayı devre dışı bırakır. Yeni arka uç kodunu veya başlangıç yapılandırmasını uygulamak için daemon'u derleyip yeniden başlatın; yalnızca ön yüzün yeniden derlenmesi yeni RPC hizmetlerini kaydetmez.

Çıktı, UTF-8 sınırlarını ve terminal protokollerini koruyarak mutlak bir bayt imleciyle base64 baytları olarak iletilir. Yavaş bir okuyucu açık bir bırakılan bayt sayısı alır. `hasMore`, bir kabuk kapandıktan sonra istemcinin saklanan çıktıyı boşaltmasına olanak tanır. Girdi sıralanır ve tekilleştirilir; belirsiz bir yazma hatası, bir komutu yeniden yürütmek yerine oturumu kapatır.

Sunucuda saklanan durumu sona erdikten sonra bir oturumu kapatmak idempotenttir, bu nedenle eski bir sekme yine de kaldırılabilir. Bu işlem yine de güncel yönetici yetkisi gerektirir. Başka bir oturum açma işlemine ait canlı bir oturum erişilemez kalır.

## Yetkilendirme ve denetim {#authorization-and-audit}

SSH, yönetici rolünü ve güncel bir insan oturumunu ya da güvenilen yerel Unix soketi kimliğini gerektirir. Bir makine `service_role` kimliği etkileşimli terminal açamaz. Daemon her yöntemde yetkilendirmeyi ve sahipliği yeniden denetler; iki saniyelik tarama döngüsü ayrıca iptal edilen oturumları, kaldırılan hedefleri ve süresi dolan kabukları kapatır.

Ana bilgisayar güveni ve terminal açma işlemleri ilerlemeden önce bir denetim yazımı gerektirir. Denetim; hedef kimliğini, sahipliği ve yaşam döngüsü olaylarını kaydeder. Komutları, terminal çıktısını, parolaları veya anahtar materyalini kasıtlı olarak kaydetmez. **Audit** bölümünü veya `omnitron audit --resource terminal` komutunu kullanın. Oturum yaşam süresi denetimi bir kabuk dökümü değildir.

Loopback dışında HTTPS kullanın. xterm.js otomatik URL açma veya OSC 52 pano yazma işlemleri olmadan çalışır. Çok satırlı/kontrol karakteri içeren yapıştırma işlemleri inceleme gerektirir. **Read only** o bölme için girdiyi devre dışı bırakır; ayrı bir sunucu izni değil, yerel bir kullanılabilirlik denetimidir. Uzak kabuk, kayıtlı SSH kullanıcısının tüm işletim sistemi haklarına sahip olmaya devam eder.

## Kalıcı olanlar {#what-persists}

Sekmeler ve çıktıları mevcut Console içindeki gezinme sırasında korunur. Tarayıcı yeniden yüklemesi veya daemon yeniden başlatması sonrasında korunmazlar. Tarayıcıyı kapatmak, bağlantı kesme zaman aşımının ardından oturumu sonlandırır. Hiçbir komut otomatik olarak yeniden yürütülmez ve hiçbir kabuk otomatik olarak yeniden bağlanmaz. İş yükünün bir bağlantının ötesinde yaşaması gerektiğinde uzak bir terminal çoklayıcı kullanın.

Bu çalışma alanı etkileşimli PTY kabukları sağlar. Dosya aktarımı, atlama ana bilgisayarı yapılandırması, SSH aracı yönlendirmesi, paylaşılan oturumlar ve kalıcı oturum kaydı burada sunulmaz. Eklenmeden önce ayrı izin ve yaşam döngüsü tasarımı gerektirirler.

Bkz. [Console erişimi](./access.md), [Xterm güvenlik kılavuzu](https://xtermjs.org/docs/guides/security/) ve [OpenSSH parmak izi incelemesi](https://man.openbsd.org/ssh-keygen.1).
