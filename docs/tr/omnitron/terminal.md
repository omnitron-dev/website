---
id: "tr/omnitron/terminal"
slug: "/tr/docs/omnitron/terminal"
title: "SSH çalışma alanı"
description: "Sabitlenmiş ana bilgisayar anahtarları, canlı yetkilendirme ve CLI ile paylaşılan sınırlı oturumlarla Xec üzerinden çoklu SSH sekmeleri."
locale: "tr"
canonicalId: "omnitron/terminal"
canonicalSha256: "617715a42e65b091"
---

# SSH çalışma alanı {#ssh-workspace}

Kenar çubuğundan **SSH çalışma alanı** bölümünü veya kayıtlı bir düğüm üzerinde **SSH** seçeneğini açın. Her sekme, ilgili düğüm için yapılandırılmış SSH kimliğini kullanarak bağımsız bir etkileşimli kabuk oluşturur. Çalışma alanı bölünmüş görünümü, terminal içi aramayı, yazı tipi denetimlerini, seçimi kopyalamayı, yerel salt okunur modu ve satır sonları ya da denetim karakterleri yapıştırılmadan önce ön izleme onayını destekler.

Hizmet, PostgreSQL destekli kimlik doğrulama ve denetim altyapısıyla bir ana sunucu üzerinde çalışır. SSH bağlantısının sahibi daemon sürecidir. Kimlik bilgileri sunucuda tutulur. Tarayıcı, terminali tembel yüklenen xterm.js aracılığıyla işler; CLI ise aynı `OmnitronTerminal` RPC hizmetini kullanır. SSH kimlik doğrulaması, protokol aktarımı ve kanal yaşam döngüsü Xec tarafından yönetilir.

## Entegrasyon sınırı {#integration-boundary}

Yayımlanan Omnitron CLI, `@xec-sh/ssh` paketindeki Xec `SSHClient` istemcisini kullanır. [Omnitron 0.4.40](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/package.json), hem SSH hem de çekirdek Xec paketleri için `^0.13.10` sürümünü tanımlar. [Sürüm kontrol listesi](./release-readiness.md), bir çalışma zamanı güncellemesinin denetleyici üzerinde etkinleştirilmeden önce nasıl doğrulanacağını açıklar.

Terminal sürücüsü, paylaşılan istemcinin ana bilgisayar anahtarı yoklama, `connect` ve `requestShell` API'lerini kullanır. Bağlantı referansı yaşam döngüsü olaylarını dışa açar; ham aktarım yürütmesi ise gizli kalır. SSH kanalı ve SFTP sözleşmeleri `@xec-sh/ssh` paketine aittir. Omnitron oturum yetkilendirmesinden, hedef seçiminden, PTY boyutundan, girdi sıralamasından ve çıktı saklamadan sorumludur. İkinci bir protokol istemcisi eklemez ve Xec'in kimlik doğrulama ile istek yaşam döngüsünü çoğaltmaz.

Otomatik komutlar ve yüklemeler Xec Core'un yürütme bağdaştırıcısını kullanır. Toplu yüklemeler, aktarımın kapatılmasının denetim bağlantılarını sonlandırmaması için ayrı bir motora sahiptir. Örgü tünelleri, SSH paketinin havuzunda kira (lease) tutar: boşta kalma veya yaşam süresi sınırları, etkin bir kiraya sahip bağlantıyı kapatamaz. Son tünel kapandığında normal geri kazanım yeniden başlar. Başarısız bir tünel kapatma işlemi sahibine hata olarak döndürülür; başarılı bir temizleme olarak bildirilmez. Etkileşimli terminal oturumları, bir otomasyon havuzunun boşta kalma ilkesini devralmak yerine aşağıda belirtilen kendi oturum sınırlarını korur.

## Sekmelerle çalışma {#working-with-tabs}

Gezinme izi (breadcrumb), yinelenen bir sayfa başlığı olmaksızın çalışma alanını tanımlar. Düğüm seçici ve **Yeni SSH sekmesi** görünür kalır; **Çalışma alanı eylemleri** menüsü ana bilgisayar anahtarı doğrulamasını, eşdeğer CLI komutunu ve denetim izini içerir.

Düzen denetimi varsayılan olarak **1 bölme** gösterir: yalnızca seçili sekme görüntülenir. **2 bölme** seçeneğinin seçilmesi bölünmüş görünümü açıkça etkinleştirerek seçili sekmeyi ve eşleştirilmiş eş oturumu gösterir. Görünür iki bölme arasında geçiş yapmak, üçüncü bir sekmeyi dahil etmeden bu çift içinde etkin seçimi değiştirir; ikincil bölmeye odaklanmak onu sorunsuz biçimde etkinleştirirken, bağlama veya düzen değişikliği sırasında otomatik klavye odağını yalnızca birincil ya da tek bölme alır. Her bölme, kararlı sekme adıyla etiketlenir. Çalışma alanı kullanılabilir alanı iki oturum arasında paylaştırır: içerik alanı en az 960 px genişliğinde olduğunda yan yana, aksi durumda alt alta yerleştirilir. Her iki bölme de pencere sınırları içinde kalır. Sekme sayısı bire düştüğünde düzen tek bölmeye sıfırlanır. Geri kaydırma her terminalin kendi içinde kaydırılır ve pencere veya kenar çubuğu yeniden boyutlandırıldığında uzak PTY boyutları güncellenir. Gezinme izi dahil Console içi gezinme sırasında sekmeler bağlı kalır.

Her bölme girdi modunu, aramayı ve **Terminal eylemleri** menüsünü sunar. **SALT OKUNUR** modu yerel klavye ve yapıştırma girdisini devre dışı bırakır; uzak hesabın izinlerini değiştirmez. Arama, büyüteç simgesiyle veya **Ctrl/⌘ + Shift + F** kısayoluyla açılır. Sonraki eşleşme için **Enter**, önceki eşleşme için **Shift + Enter** ve kabuğa dönmek için **Escape** tuşunu kullanın. Eylemler menüsü, seçimi kopyalama işlevini ve 14 px sıfırlama seçeneğiyle birlikte 10 ile 24 px arasında metin boyutlarını sunar. Her sekmenin kendi kapatma düğmesi vardır. Odaklanılmış bir sekmede **Delete** tuşuna basmak da aynı işlemi ister. Çalışan bir oturum, sekmesi etkin olmadığında bile hedefini belirten bir onay gerektirir. Zaten kapandığı bildirilmiş bir oturum, ek bir onay veya RPC çağrısı olmadan yerel olarak kaldırılır. Onay penceresi açıkken kabuk sonlanırsa bekleyen eylem yerel sekme temizliğine dönüşür. Etkin sekmeyi kapatmak komşu sekmeyi seçer; son sekmeyi kapatmak odağı **Yeni SSH sekmesi** düğmesine döndürür. Başka bir sekme kaldırıldığında sekme numaraları sabit kalır.

## Bağlantı ve kapanma geri bildirimi {#connection-and-closure-feedback}

**Yeni SSH sekmesi** hemen bekleyen bir sekme oluşturur. Düğümü ve SSH kimliğini belirtir, geçen bekleme süresini gösterir ve daemon kabuğu açarken yanıt vermeye devam eder. Yapay bir yüzde veya el sıkışma aşaması gösterilmez. Başka bir sekmeye geçerseniz, yeni bağlantı kurulduktan sonra da seçtiğiniz sekmede kalırsınız. Bağlantı denemesi sonuçlanana kadar tekrarlı açma istekleri engellenir.

Reddedilen bir bağlantı, nedenini kendi sekmesinde gösterir ve **Bağlantıyı yeniden dene** seçeneğini sunar. Bir aktarım zaman aşımı ise **onaylanmadı** olarak görünür: uzak işlem yine de gerçekleşmiş olabilir. Bağlanmamış kabuklar daemon'un istemci bağlantı kesilmesi zaman aşımına tabidir; başarısız bir tarayıcı isteği kapanmanın kanıtı değildir. Başarısız düğüm/ilke keşfi ayrı bir yeniden deneme mekanizmasına sahiptir ve kalıcı bir yükleme durumunda takılı kalmaz.

Kapanan bölmeler geri kaydırma geçmişini, çıkış nedenini ve varsa çıkış kodunu korur. Bir okuma/yazma hatasından sonra girdi anında durdurulur ve Console kapatma isteği gönderir. Kapatma onaylanana kadar oturum **Durum bilinmiyor** olarak gösterilir. Başarısız bir elle kapatma işlemi, görünür bir neden ve yeniden deneme seçeneğiyle birlikte sekmeyi ve onay iletişim kutusunu açık tutar. Başarılı kapatma sekmeyi kaldırır. Salt okunur girdi modu, kapalı bir oturumu veya kullanılamayan bir bağlantıyı geçersiz kılmaz.

## Bağlanmadan önce ana bilgisayarı doğrulama {#verify-the-host-before-connecting}

1. [Düğüm komutlarını](./cli.md#nodes-infrastructure-machines) kullanarak bir düğümü SSH ana bilgisayar adı, bağlantı noktası, kullanıcı ve kimlik bilgisiyle kaydedin.
2. **Çalışma alanı eylemleri** menüsünü (düğüm seçicinin yanındaki üç nokta simgesi) açın, ardından **Ana bilgisayar anahtarını doğrula** seçeneğini seçin. Daemon, kimlik doğrulaması yapmayan bir el sıkışma sırasında sunucunun anahtarını gözlemler.
3. SHA256 parmak izini, ana bilgisayarın sağlama konsolu gibi bağımsız olarak güvenilen bir kaynakla karşılaştırın. Bir OpenSSH ana bilgisayarı için yönetici şu komutu çalıştırabilir:

   ```bash
   ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub -E sha256
   ```

4. Güven kaydını kaydetmek için doğrulanan parmak izini girin, ardından **Yeni SSH sekmesi** öğesini seçin.

Gözlemlenen bir parmak izi, ana bilgisayar kimliğinin kanıtı değildir. Doğrulama işlemi, aynı güvenilmeyen ağ bağlantısı üzerinden bir anahtarın kopyalanmasından ibaret olmamalıdır. Sabitleme (pin) değişikliği, önceki sabiti karşılaştır-ve-değiştir (compare-and-swap) koşulu olarak kullanır ve o düğüme ait oturumları kapatır. Bir sabit kayıtlı ana bilgisayar, bağlantı noktası ve kullanıcı adı için geçerlidir; bu hedefin değiştirilmesi yeniden doğrulama gerektirir.

Aynı kayıtlı parmak izi otomatik komutları, dosya yüklemelerini ve örgü tünellemeyi de korur. Sabitlenmemiş bir otomasyon hedefi için Xec, denetleyici üzerindeki mevcut güvenilen bir `known_hosts` girdisini kullanabilir. Etkileşimli oturumlar ise doğrulanmış bir kayıt sabiti gerektirir. Farklı bir SSH hesabı veya bağlantı noktası seçen bir yığın (stack) kendi kimlik bilgilerini sağlamalıdır.

Kayıtlı bir ana bilgisayarı, SSH bağlantı noktasını veya hesabı değiştirirken, aynı güncelleme içinde kimlik bilgilerini de sağlayın ya da açıkça temizleyin. Yeni kimlik bilgilerinin kaydedilmesi başarısız olursa, değiştirilen kayıt etkin kimlik bilgileri olmadan kalır. Kullanmadan önce bu kayıt üzerindeki güncellemeyi yeniden deneyin ve ana bilgisayar parmak izini doğrulayın. Önceden gönderilmiş bir uzak komut, güven değişikliğinden sonra da tamamlanmaya devam edebilir.

Sabitler daemon'un SQLite durum deposunda saklanır. Terminal açmak, kimlik doğrulamasından önce tam bir sabit eşleşmesi gerektirir. Ana bilgisayar anahtarı yoklama ve terminal açma işlemleri Xec'in sınırlı bağlantı ve kabuk isteği yaşam döngüsünü kullanır. SSH bağdaştırıcı havuzları farklı ana bilgisayar anahtarı ilkelerini ayrı tutar ve yeniden bağlanma sırasında bunları korur.

## Eşdeğer CLI iş akışı {#equivalent-cli-workflow}

```bash
omnitron node ssh-key edge-1
omnitron node ssh-key edge-1 --trust SHA256:<independently-verified-fingerprint>
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <session-id>
```

Düğüm seçici, kayıtlı bir ad veya kimlik kabul eder. `Ctrl+]` tuş birleşimi CLI terminalini kapatır ve yerel terminal ayarlarını geri yükler. Console'daki **CLI komutunu kopyala** eylemi aynı düğüm komutunu üretir.

Terminal listeleme ve kapatma işlemleri çağıranın sahip kimliğiyle sınırlıdır. Yerel CLI oturumları işletim sistemi tarafından yetkilendirilen yerel daemon kimliğine aittir; tarayıcı oturumları ise insan hesabına ve o hesabın kimliği doğrulanmış belirli oturumuna aittir. Aynı hesap için olsa bile başka bir tarayıcı oturumu mevcut bir terminali okuyamaz veya denetleyemez.

## Oturum yaşam süresi ve sınırlar {#session-lifetime-and-limits}

| Ayar | Varsayılan |
| --- | --- |
| Etkin | Ana sunucuda `true` |
| Daemon genelinde etkin oturumlar | 32 |
| Sahip başına etkin oturumlar | 8 |
| Girdi olmadan boşta kalma süresi | 15 dakika |
| Mutlak yaşam süresi | 8 saat |
| İstemciden çıktı okunmadan geçen süre | 90 saniye |
| Oturum başına saklanan sunucu çıktısı | 256 KiB |
| Azami çıktı okuma boyutu | 64 KiB |
| RPC başına azami girdi boyutu | 8 KiB |
| Kapanan oturumun saklanma süresi | 60 saniye |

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

Sayı değerleri pozitif tam sayılar olmalıdır; desteklenen üst sınırlar daemon genelinde 128 ve sahip başına 32'dir. `enabled: false` ayarı terminal oluşturmayı devre dışı bırakır. Yeni arka uç kodunu veya başlangıç yapılandırmasını uygulamak için daemon'u derleyip yeniden başlatın; yalnızca ön uç derlemesi yeni RPC hizmetlerini kaydetmez.

Çıktı, UTF-8 sınırlarını ve terminal protokollerini koruyarak mutlak bir bayt imleciyle birlikte base64 baytları olarak iletilir. Yavaş bir okuyucu açık bir bırakılan bayt sayısı alır. `hasMore`, kabuk kapandıktan sonra istemcinin saklanan çıktıyı boşaltmasına olanak tanır. Girdi sıralanır ve tekilleştirilir; belirsiz bir yazma hatası, bir komutu yeniden oynatmak yerine oturumu kapatır.

Saklanan sunucu durumu sona erdikten sonra bir oturumu kapatmak eşgüçlüdür (idempotent), böylece eski bir sekme yine de kaldırılabilir. Bu işlem yine de güncel yönetici yetkisi gerektirir. Başka bir oturum açma işlemine ait canlı bir oturuma erişilemez.

## Yetkilendirme ve denetim {#authorization-and-audit}

SSH, yönetici rolü ve güncel bir insan oturumu ya da güvenilen yerel Unix soketi kimliği gerektirir. Bir makine `service_role` kimliği etkileşimli bir terminal açamaz. Daemon her yöntemde yetkilendirmeyi ve sahipliği yeniden denetler; iki saniyelik taraması ayrıca yetkisi geri alınan oturumları, kaldırılan hedefleri ve süresi dolan kabukları da kapatır.

Ana bilgisayar güveni ve terminal açma işlemleri, devam etmeden önce bir denetim kaydı yazılmasını gerektirir. Denetim kaydı hedef kimliğini, sahipliği ve yaşam döngüsü olaylarını kaydeder. Komutları, terminal çıktısını, parolaları veya anahtar materyallerini kasıtlı olarak kaydetmez. **Denetim** ekranını veya `omnitron audit --resource terminal` komutunu kullanın. Oturum yaşam süresi denetimi bir kabuk dökümü değildir.

Loopback dışında HTTPS kullanın. xterm.js, otomatik URL açma veya OSC 52 pano yazma işlemleri olmadan çalışır. Çok satırlı veya denetim karakterli yapıştırma işlemleri ön izleme onayı gerektirir. **Salt okunur** modu o bölme için girdiyi devre dışı bırakır; ayrı bir sunucu izni değil, yerel bir kullanılabilirlik denetimidir. Uzak kabuk, kayıtlı SSH kullanıcısının tüm işletim sistemi haklarına sahip olmaya devam eder.

## Kalıcı olanlar {#what-persists}

Sekmeler ve çıktıları mevcut Console içindeki gezinmeler boyunca korunur. Tarayıcının yeniden yüklenmesi veya daemon'un yeniden başlatılması durumunda korunmazlar. Tarayıcıyı kapatmak, bağlantı kesilmesi zaman aşımının ardından oturumu sonlandırır. Hiçbir komut otomatik olarak yeniden oynatılmaz ve hiçbir kabuk otomatik olarak yeniden bağlanmaz. İş yükünün kendisinin bir bağlantıdan daha uzun süre yaşaması gerektiğinde uzak bir terminal çoklayıcı (multiplexer) kullanın.

Bu çalışma alanı etkileşimli PTY kabukları sağlar. Dosya aktarımı, atlama ana bilgisayarı (jump-host) yapılandırması, SSH aracı yönlendirmesi (agent forwarding), paylaşılan oturumlar ve kalıcı oturum kaydı burada sunulmaz. Bunlar eklenmeden önce ayrı izin ve yaşam döngüsü tasarımı gerektirir.

Bkz. [Console erişimi](./access.md), [Xterm güvenlik kılavuzu](https://xtermjs.org/docs/guides/security/) ve [OpenSSH parmak izi incelemesi](https://man.openbsd.org/ssh-keygen.1).
