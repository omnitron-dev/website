---
id: "tr/omnitron/access"
slug: "/tr/docs/omnitron/access"
title: "Console erişimi"
description: "Console ve CLI tarafından paylaşılan insan rolleri, etkin RPC izinleri, hesap yönetimi ve oturum iptali."
locale: "tr"
canonicalId: "omnitron/access"
canonicalSha256: "16b40722e8bba52c"
---

# Console erişimi {#console-access}

**Access** sayfası (`/access`) mevcut hesabın izinlerini gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. `omnitron access` aynı `OmnitronAccess` servisini çağırır. Bu servis, PostgreSQL ve bir denetim servisi ile birlikte bir master üzerinde çalışır.

## Arayüzler genelinde tek politika {#one-policy-across-interfaces}

Daemon, metotları Titan `@Public({ auth: … })` meta verisiyle yayımlar. `OmnitronAccess.describe()`, bu meta veriyi Netron'a fiilen kayıtlı olan servislerden okur ve Titan'ın erişim doğrulayıcısı (access validator) ve yetkilendirme yöneticisi (authorization manager) ile değerlendirir. Tarayıcı bir `service.method` yetenek kataloğu alır; ikinci bir rol-eylem matrisi tutmaz.

| Rol | Kullanım amacı | Örnekler |
| --- | --- | --- |
| `viewer` | Altyapıyı gözlemlemek | Durum, günlükler, metrikler, sağlık ve dağıtım geçmişi |
| `operator` | Uygulamaları işletmek | `viewer` okuma yetkilerine ek olarak yaşam döngüsü, dağıtım ve izin verilen düğüm işlemleri |
| `admin` | Kontrol düzlemini yönetmek | `operator` eylemlerine ek olarak hesaplar, yapılandırma, gizli anahtarlar (secrets), SSH terminalleri ve keyfi kod otomasyonu |

İz okuma işlemleri (`getTrace`, `queryTraces`, `getServiceMap`) `viewer` rolüne izin verir.
İz alımı (`ingestSpan`, `ingestBatch`) izleme verisi yazar ve
`operator` veya `admin` gerektirir; `viewer` erişimi telemetri göndermeyi içermez.
Bu RPC metotları makine kimliklerine örtük olarak erişim izni vermez.

Bunlar `@omnitron-dev/access/roles` üzerinden tanımlanan mevcut daemon rolleridir. Kesin yetkiler bu özetten değil, her bir RPC metodundan gelir. `service_role` ayrı bir makine kimliğidir ve bir insan hesabına atanamaz.

Prism'in dar kapsamlı `@omnitron-dev/prism/auth` giriş noktası, kimlik doğrulama formlarını veya düzenlerini içe aktarmadan korumalar (guards) sağlar. Console; gezinmeyi, sayfa girişlerini, değişiklik kontrollerini ve iletişim kutularını kataloğu kullanarak denetler. Görünür durumdayken her 15 saniyede bir yenilenir; başarısız bir yenileme, doğrulama başarılı olana kadar etkin yetkileri temizler. Rol değişikliği bu yenileme aralığından bağımsız olarak sunucu tarafından uygulanır.

Bir katalog yetkisi metot düzeyinde bir kuralı tanımlar. Çağrı sırasında kaynak sahipliği, canlı oturumlar ve diğer kontroller yine de uygulanır. Çağrı argümanlarına ihtiyaç duyan dinamik politikalar **Conditional** olarak işaretlenir ve arayüz bunlara spekülatif olarak izin vermez. Gizli bir kontrol hiçbir zaman sunucu yetkilendirmesinin yerini almaz.

## Hesapları yönetme {#manage-accounts}

**Access → Console accounts** bölümünde, uygun olan en az yetkili rolle adlandırılmış bir hesap oluşturun. Oluşturma varsayılan olarak `viewer` rolüyle yapılır. Kullanıcı adları bir harf veya rakamla başlamak üzere 1–128 harf, rakam ve `. _ @ + -` karakterlerine izin verir. İlk parola ve sonraki parola değişiklikleri aynı doğrulamayı kullanır: en az 15 Unicode karakter ve en fazla 256 UTF-8 baytı. Gizli bilgiler hiçbir zaman hesap listelemelerine veya denetim ayrıntılarına dahil edilmez.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

Bir terminalde `--password-stdin` gizli bir istem açar. Bir pipe EOF'ye kadar okunur. Kabuk argümanlarına veya depoya eklenmiş betiklere parola koymayın. Tarayıcıda hesap oluşturma işlemi, yerel geliştirme için loopback istisnası dışında HTTPS gerektirir.

Hesap listeleri en fazla 100 girdi ve bir devam imleci (continuation cursor) içerir. Sonraki sayfa için `omnitron access users --after <id>` kullanın. Genel `--json` bayrağı desteklenir.

### Eşzamanlı oturum açmalar {#concurrent-sign-ins}

Aynı hesap için başarısız parola kontrolleri, birden fazla istek aynı anda gelse bile PostgreSQL'de birikir. Kilitlendikten sonra hesap, kayıtlı bitiş süresine kadar yeni oturum açmaları reddeder. Başarılı bir oturum açma işlemi mevcut parola kaydını, kilitleme durumunu ve rolü yeniden kontrol eder, ardından tek bir işlem (transaction) içinde oturumu oluşturur ve sayacı sıfırlar. Bir veritabanı hatası her iki yazma işlemini de geri alır. Bir Console isteği servise HTTP veya WebSocket üzerinden ulaştığında da aynı politika uygulanır.

## Rolleri değiştirme ve oturumları iptal etme {#change-roles-and-revoke-sessions}

Önce mevcut rolü inceleyin, ardından beklenen önceki değer olarak gönderin:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Rol değişiklikleri PostgreSQL'de sıralanır (serialized) ve işlem içinde aktörü yeniden doğrular. Güncel olmayan bir beklenen rol değeri, başka bir yöneticinin değişikliğini ezmek yerine başarısız olur. Son yönetici daha düşük bir role indirilemez. Bir insan yönetici kendi rolünü değiştiremez; başka bir yönetici kullanın. Yalnızca sahibe özel yerel CLI, işletim sistemi tarafından yetkilendirilmiş kurtarma yolunu korur.

Bir rolü değiştirmek o hesabın oturumlarını siler ve aynı işlem içinde `account.role.change` kaydını oluşturur. Hesap oluşturma `account.create` kaydını; açık iptal işlemi ise `account.sessions.revoke` kaydını oluşturur. Denetim kaydı ekleme başarısız olursa işlem geri alınır. Olayları **Audit** bölümünden veya `omnitron audit --resource account` ile okuyabilirsiniz.

Denetim izi; bir insan veya yerel CLI çağırıcısını (`user`), bir kontrol düzlemi eşini (`service`) ve otonom daemon çalışmasını (`system`) birbirinden ayırır. Bir servis, kimliği doğrulanmış özne kimliğini (subject ID) korur; bir kimliğe sahip olması onu insana dönüştürmez. Console ve CLI, bu kimliğin yanında servis türünü gösterir. Mevcut denetim satırları özgün kanıtlarını korur ve geriye dönük olarak yeniden etiketlenmez.

İşlem onaylandıktan (commit) sonra daemon, önbelleğe alınmış belirteçleri (token) geçersiz kılar ve kabul edilmiş kalıcı eşlerin (persistent peers) yetkisini kaldırır. Halihazırda sürmekte olan bir doğrulama, iptal işleminden sonra önbelleğe alınmış bir yetkiyi geri yükleyemez. SSH her işlemde ve iki saniyelik yaşam döngüsü taraması sırasında canlı oturumu kontrol eder. Hesap yeni rolünü almak için yeniden oturum açar.

Kimliği doğrulanmış her HTTP, WebSocket ve TCP çağrısı da kabul edilmiş kimliğini kontrol eder. İnsan JWT'leri canlı bir master oturumu (`sid`) gerektirir; oturumu olmayan imzalanmış bir rol yetersizdir. Bir rol değişikliği, metot kapısından (method gate) sonra izinlerini değiştirmek yerine mevcut bir eşi reddeder. Süresi dolmuş bir JWT, soketi bağlı kalsa bile yenilenmelidir. Bir oturum deposu kesintisi, hatalı bir iptal yanıtı yerine `503 SESSION_STORE_UNAVAILABLE` döndürür.

Olay abonelikleri her teslimattan önce yetkiyi yeniden kontrol eder. Her eşin devam eden tek bir gönderimi, kuyrukta en fazla 256 olayı ve 1 MiB kuyruk yükü olabilir; tek bir olay 256 KiB ile sınırlıdır. Yetkilendirme hatası, teslimat zaman aşımı veya taşma akışı kapatır, böylece Console yoklamaya (polling) devam eder. Bu, yeniden oynatılabilir bir olay günlüğü değil, canlı bir bildirim akışıdır; yeniden bağlanmak yetkili durumu yeniler.

İptal işlemi oturumları sonlandırır; bir hesabı devre dışı bırakmaz veya parolasını değiştirmez. Hesap sahibi yeniden oturum açabilir. Kendi parolasını değiştirmek, çağıranın mevcut oturumunu korur ve diğerlerini iptal eder. Oturumu kapatmak da etkilenen oturum için önbelleğe alınmış yetkiyi geçersiz kılar.

## Kapsam ve genişletme noktaları {#scope-and-extension-points}

Console rolleri altyapı yönetimini düzenler. Uygulama kullanıcıları, organizasyon üyelikleri ve kiracıya özgü politikalar uygulamanın erişim katmanına aittir; bkz. [Kimlik doğrulama ve yetkilendirme](../auth/index.md). Console'da bir proje seçmek çalışma alanını filtreler ve bir kiracı güvenlik sınırı **değildir**.

Bu sürüm üç sabit daemon rolünü yönetir. Özel rol düzenleme, proje bazlı yetkiler, davetler, hesap askıya alma, SSO, genel Console kullanıcı oturum açma geçiş anahtarları (passkey) veya MFA kaydı eklemez (kurulum sahibi kurtarma işlemi `/auth/owner-recovery/enroll` altında ayrı bir yetkilendirilmiş geçiş anahtarı seremonisi kullanır; bkz. [Kurulum sahibi kurtarma](./auth-rbac.md#installation-owner-recovery)). Veritabanının ikinci faktör alanları tek başına bu akışları etkinleştirmez. Bu tür özellikleri Console'da kontrollerini sunmadan önce paylaşılan erişim politikası ve sunucu yetkilendirmesi üzerinden ekleyin.

## Etkinleştirme {#activation}

Master arka ucunu ve Console'u tek bir sürüm olarak güncelleyin. Sunulan ön yüzü
değiştirmeden önce, yeniden başlatılan master üzerinde `omnitron access show` komutunu doğrulayın.
`OmnitronAccess` içermeyen daha eski bir daemon izin kataloğunu sağlayamaz;
bu durumda yeni arayüz yetki uydurmak yerine erişimi reddeder. Çalışan bir ön yüzü
değiştirmeden doğrulama varlıklarını hazırlamak için
[Console derleme iş akışı](./console.md#production-build) bölümüne bakın.

## Uygulama ve doğrulama {#implementation-and-validation}

Uygulama `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` ve `webapp/src/auth/access.tsx` dosyalarında yer alır. Yeni genel metotlar katalogda otomatik olarak görünür; yeni arayüz eylemleri tipli (typed) RPC izinlerini kullanmalıdır.

Entegrasyon testleri gerçek PostgreSQL işlemlerini ve HTTP yetkilendirmesini sınar: rol sınırları, güncel olmayan düzenlemeler, son yönetici koruması, denetim hatası geri alması ve önbelleğe alınmış belirteç iptali. Ayrı bir HTTP regresyon testi, `viewer` rolünün izleri okuyabildiğini ancak
span veya toplu veri (batch) alamadığını ve reddedilen çağrıların toplayıcıya (collector) hiç ulaşmadığını doğrular.
Tarayıcı testleri bekleyen yetkileri, başarısız yenilemeyi, hesap değişikliklerini ve `viewer` yalıtımını kapsar. Terminale özgü sahiplik ve sınırlar için [SSH çalışma alanı](./terminal.md) bölümüne bakın.

## Otomasyon ve gelecekteki ajanlar {#automation-and-future-agents}

Xec ardışık düzen (pipeline) metotları, tanım ve çalıştırma geçmişi okumaları dahil olmak üzere `admin` gerektirir. Bir çalıştırma insan oturumunu yeniden doğrular ve kalıcı bir denetim niyeti (audit intent) ile incelenmiş tanım revizyonunu gerektirir. Bir operatörün uygulama yaşam döngüsü hakları keyfi kabuk yürütme izni vermez. Bkz. [Xec otomasyonu](./automation.md).

Sürüm derlemeleri de aynı sınırı izler: operatörler kayıtlı proje kodunu
bildirilmiş ayarlarını kullanarak derler. Açık bir SDK kaynağı veya boş olmayan bir ortam
değişkeni geçersiz kılması, yürütmeden önce yeniden doğrulanmış bir yönetici ve kalıcı bir
denetim niyeti gerektirir. Her ikisi de araçların hangi kodu çalıştıracağını değiştirebilir.
Denetim kayıtları ortam değişkenlerinin değerlerini değil yalnızca adlarını içerir;
denetim yazımı sırasındaki bir iptal derlemenin başlamasını engeller.

Yerel MCP sunucusu, daemon sahibinin yönetimsel Unix soketini kullanır. Bir ajan istemcisindeki araç seçimi bu temel yetkiyi azaltmaz. Bu, devredilmiş (delegated) bir kimlik değildir. Gömülü ajanlar bir aracı (broker), yalıtılmış çalışanlar (workers) ve aynı erişim katmanı tarafından değerlendirilen kaynak kapsamlı yetkiler gerektirir; [ajan tasarımı](./agents.md) bu sınırı ve kabul testlerini açıklar. Bu devredilmiş yol henüz etkin değildir.
