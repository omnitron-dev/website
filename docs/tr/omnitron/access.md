---
id: "tr/omnitron/access"
slug: "/tr/docs/omnitron/access"
title: "Console erişimi"
description: "Console ve CLI tarafından paylaşılan insan rolleri, geçerli RPC izinleri, hesap yönetimi ve oturum iptali."
locale: "tr"
canonicalId: "omnitron/access"
canonicalSha256: "aecd45a07803fa46"
---

# Console erişimi {#console-access}

**Erişim** sayfası (`/access`), mevcut hesabın izinlerini gösterir. Yöneticiler hesap oluşturabilir, rolleri değiştirebilir ve oturumları iptal edebilir. `omnitron access`, aynı `OmnitronAccess` servisini çağırır. Bu servis, PostgreSQL ve bir denetim servisine sahip bir master üzerinde çalışır.

## Arayüzler genelinde tek ilke {#one-policy-across-interfaces}

Daemon, yöntemleri Titan `@Public({ auth: … })` üstverisiyle yayımlar. `OmnitronAccess.describe()`, bu üstveriyi Netron'da gerçekten kayıtlı olan servislerden okur ve Titan'ın erişim doğrulayıcısı ile yetkilendirme yöneticisi üzerinden değerlendirir. Tarayıcı, `service.method` yeteneklerinden oluşan bir katalog alır; ikinci bir rolden eyleme (role-to-action) matrisi tutmaz.

| Rol | Kullanım amacı | Örnekler |
| --- | --- | --- |
| `viewer` | Altyapıyı gözlemlemek | Durum, günlükler, metrikler, sağlık durumu ve dağıtım geçmişi |
| `operator` | Uygulamaları işletmek | Viewer okumalarına ek olarak yaşam döngüsü, dağıtım ve izin verilen düğüm işlemleri |
| `admin` | Kontrol düzlemini yönetmek | Operator eylemlerine ek olarak hesaplar, yapılandırma, gizli veriler, SSH terminalleri ve keyfi kod otomasyonu |

İz (trace) okumaları (`getTrace`, `queryTraces`, `getServiceMap`) viewer rolüne izin verir.
İz alımı (`ingestSpan`, `ingestBatch`) izleme verisi yazar ve
`operator` veya `admin` rolü gerektirir; viewer erişimi telemetri göndermeyi kapsamaz.
Bu RPC yöntemleri makine kimliklerine örtük olarak erişim izni vermez.

Bunlar, `@omnitron-dev/access/roles` üzerinden tanımlanan mevcut daemon rolleridir. Kesin yetkiler bu özetten değil, her bir RPC yönteminden gelir. `service_role` ayrı bir makine kimliğidir ve bir insan hesabına atanamaz.

Prism'in dar kapsamlı `@omnitron-dev/prism/auth` giriş noktası, kimlik doğrulama formlarını veya yerleşimlerini içe aktarmadan koruma mekanizmaları (guards) sağlar. Console; gezinmeyi, sayfa girişini, değişiklik kontrollerini ve iletişim kutularını bu kataloğu kullanarak sınırlar. Görünür durumdayken her 15 saniyede bir yenilenir; başarısız bir yenileme, doğrulama başarılı olana kadar geçerli yetkileri temizler. Rol değişikliği, bu yenileme aralığından bağımsız olarak sunucu tarafından uygulanır.

Bir katalog yetkisi, yöntem düzeyinde bir kuralı tanımlar. Kaynak sahipliği, canlı oturumlar ve diğer denetimler çağrı sırasında yine uygulanır. Çağrı argümanlarına ihtiyaç duyan dinamik ilkeler **Koşullu** olarak işaretlenir ve kullanıcı arayüzü bunları spekülatif olarak vermez. Gizlenmiş bir kontrol hiçbir zaman sunucu yetkilendirmesinin yerini almaz.

## Hesapları yönetme {#manage-accounts}

**Erişim → Console hesapları** bölümünde, uygun en düşük yetkili rolle adlandırılmış bir hesap oluşturun. Oluşturma varsayılan olarak viewer rolünü kullanır. Kullanıcı adları bir harf veya rakamla başlamak koşuluyla 1–128 arası harf, rakam ve `. _ @ + -` karakterlerine izin verir. İlk parola ve sonraki parola değişiklikleri aynı doğrulamayı kullanır: en az 15 Unicode karakteri ve en fazla 256 UTF-8 baytı. Gizli veriler hesap listelerine veya denetim ayrıntılarına hiçbir zaman dahil edilmez.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

Bir terminalde `--password-stdin` gizli bir istem açar. Bir pipe, EOF'a kadar okunur. Kabuk argümanlarına veya depoya eklenmiş betiklere parola koymayın. Tarayıcıda hesap oluşturmak, yerel geliştirme için loopback istisnası dışında HTTPS gerektirir.

Hesap listeleri en fazla 100 kayıt ve bir devam imleci (cursor) içerir. Sonraki sayfa için `omnitron access users --after <id>` komutunu kullanın. Genel `--json` bayrağı desteklenir.

### Eşzamanlı oturum açma işlemleri {#concurrent-sign-ins}

Aynı hesap için başarısız parola denetimleri, birden fazla istek aynı anda gelse bile PostgreSQL'de birikir. Kilitlendikten sonra hesap, kaydedilen süre dolana kadar yeni oturum açma isteklerini reddeder. Başarılı bir oturum açma işlemi; mevcut parola kaydını, kilitleme durumunu ve rolü yeniden denetler, ardından tek bir işlem (transaction) içinde oturumu oluşturur ve sayacı sıfırlar. Bir veritabanı hatası her iki yazma işlemini de geri alır. Bir Console isteği servise HTTP veya WebSocket üzerinden ulaştığında da aynı ilke uygulanır.

## Rolleri değiştirme ve oturumları iptal etme {#change-roles-and-revoke-sessions}

Önce mevcut rolü inceleyin, ardından bunu beklenen önceki değer olarak gönderin:

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

Rol değişiklikleri PostgreSQL'de sıraya konur (serialize edilir) ve işlem içinde aktörü yeniden doğrular. Eski (stale) bir beklenen rol, başka bir yöneticinin değişikliğini ezmek yerine başarısız olur. Son yöneticinin yetkisi düşürülemez. Bir insan yönetici kendi rolünü değiştiremez; bunun için başka bir yönetici kullanın. Yalnızca sahibe özel yerel CLI, işletim sistemi yetkili kurtarma yolunu korur.

Bir rolü değiştirmek, o hesabın oturumlarını siler ve aynı işlem içinde `account.role.change` kaydını oluşturur. Hesap oluşturmak `account.create` kaydını; açık oturum iptali ise `account.sessions.revoke` kaydını oluşturur. Denetim eklemesi başarısız olursa işlem geri alınır. Olayları **Denetim** bölümünde veya `omnitron audit --resource account` ile okuyun.

Denetim izi; bir insan veya yerel CLI çağırıcısını (`user`), bir kontrol düzlemi eşini (`service`) ve otonom daemon işini (`system`) birbirinden ayırır. Bir servis kimliği doğrulanmış konu (subject) kimliğini korur; bir kimliğe sahip olması onu insana dönüştürmez. Console ve CLI, bu kimliğin yanında servis türünü gösterir. Mevcut denetim satırları özgün kanıtlarını korur ve geriye dönük olarak yeniden etiketlenmez.

İşlem onaylandıktan (commit) sonra daemon, önbelleğe alınmış belirteçleri (token) geçersiz kılar ve kabul edilmiş kalıcı eşlerin yetkisini kaldırır. Halihazırda sürmekte olan bir doğrulama, iptal sonrasında önbelleğe alınmış bir yetkiyi geri yükleyemez. SSH, canlı oturumu her işlemde ve iki saniyelik yaşam döngüsü taraması sırasında denetler. Hesap, yeni rolünü almak için yeniden oturum açar.

Kimliği doğrulanmış her HTTP, WebSocket ve TCP çağrısı da kabul edilmiş kimliğini denetler. İnsan JWT'leri canlı bir master oturumu (`sid`) gerektirir; oturum olmadan imzalanmış bir rol yeterli değildir. Bir rol değişikliği, yöntem kapısından sonra izinlerini değiştirmek yerine mevcut bir eşi reddeder. Süresi dolmuş bir JWT, soketi bağlı kalsa bile yenilenmelidir. Bir oturum deposu kesintisi sahte bir iptal değil, `503 SESSION_STORE_UNAVAILABLE` döndürür.

Olay abonelikleri, her teslimattan önce yetkiyi yeniden denetler. Her eşin devam eden tek bir gönderimi, kuyrukta en fazla 256 olayı ve kuyrukta 1 MiB yükü olabilir; tek bir olay 256 KiB ile sınırlıdır. Bir yetkilendirme hatası, teslimat zaman aşımı veya taşma durumu akışı kapatır, böylece Console yoklamaya (polling) devam eder. Bu, yeniden oynatılabilir bir olay günlüğü değil canlı bir bildirim akışıdır; yeniden bağlanmak yetkili durumu yeniler.

İptal işlemi oturumları sonlandırır; bir hesabı devre dışı bırakmaz veya parolasını değiştirmez. Hesap sahibi yeniden oturum açabilir. Kendi parolasını değiştirmek çağırıcının oturumunu korur ve diğer oturumları iptal eder. Oturumu kapatmak da etkilenen oturum için önbelleğe alınmış yetkiyi geçersiz kılar.

## Kapsam ve genişletme noktaları {#scope-and-extension-points}

Console rolleri altyapı yönetimini düzenler. Uygulama kullanıcıları, organizasyon üyelikleri ve kiracıya özgü ilkeler uygulamanın erişim katmanına aittir; bkz. [Kimlik doğrulama ve yetkilendirme](../auth/index.md). Console'da bir proje seçmek çalışma alanını filtreler ve bir kiracı güvenlik sınırı **değildir**.

Bu sürüm, üç sabit daemon rolünü yönetir. Özel rol düzenleme, proje başına yetkiler, davetiyeler, hesap askıya alma, SSO, geçiş anahtarları (passkeys) veya MFA kaydı eklemez. Veritabanının ikinci faktör alanları tek başına bu akışları etkinleştirmez. Bu tür özellikleri, Console'da kontrolleri göstermeden önce paylaşılan erişim ilkesi ve sunucu yetkilendirmesi aracılığıyla ekleyin.

## Etkinleştirme {#activation}

Master arka ucunu ve Console'u tek bir sürüm olarak güncelleyin. Sunulan ön yüzü değiştirmeden önce,
yeniden başlatılan master üzerinde `omnitron access show` komutunu doğrulayın.
`OmnitronAccess` içermeyen daha eski bir daemon izin kataloğunu sağlayamaz;
bu durumda yeni kullanıcı arayüzü yetki uydurmak yerine erişimi reddeder. Çalışan bir ön yüzü
değiştirmeden doğrulama varlıklarını hazırlama (staging) adımları için
[Console derleme iş akışına](./console.md#production-build) bakın.

## Uygulama ve doğrulama {#implementation-and-validation}

Uygulama `apps/omnitron/src/services/access.rpc-service.ts`, `shared/roles.ts`, `shared/dto/access.ts` ve `webapp/src/auth/access.tsx` dosyalarındadır. Yeni genel (public) yöntemler katalogda otomatik olarak görünür; yeni kullanıcı arayüzü eylemleri tiplenmiş RPC izinlerini kullanmalıdır.

Entegrasyon testleri gerçek PostgreSQL işlemlerini ve HTTP yetkilendirmesini sınar: rol sınırları, eski düzenlemeler, son yönetici koruması, denetim hatasında geri alma ve önbelleğe alınmış belirteç iptali. Ayrı bir HTTP regresyon testi; viewer rolünün izleri okuyabildiğini ancak
span veya batch alamadığını (ingest) ve reddedilen çağrıların hiçbir zaman toplayıcıya ulaşmadığını doğrular.
Tarayıcı testleri bekleyen yetkileri, başarısız yenilemeyi, hesap değişikliklerini ve viewer yalıtımını kapsar. Terminale özgü sahiplik ve sınırlar için [SSH çalışma alanı](./terminal.md) sayfasına bakın.

## Otomasyon ve gelecekteki ajanlar {#automation-and-future-agents}

Tanım ve çalıştırma geçmişi okumaları dahil olmak üzere Xec pipeline yöntemleri `admin` gerektirir. Bir çalıştırma, insan oturumunu yeniden doğrular ve kalıcı bir denetim amacı (audit intent) ile incelenmiş tanım revizyonunu gerektirir. Bir operator'ın uygulama yaşam döngüsü hakları keyfi kabuk yürütme yetkisi vermez. Bkz. [Xec otomasyonu](./automation.md).

Sürüm derlemeleri (release builds) de aynı sınırı izler: operator'lar, kayıtlı proje kodunu
beyan edilmiş ayarlarını kullanarak derler. Açık bir SDK kaynağı veya boş olmayan bir
ortam değişkeni geçersiz kılması, yürütmeden önce yeniden doğrulanmış bir yönetici ve
kalıcı bir denetim amacı gerektirir. Her ikisi de araçların hangi kodu çalıştıracağını değiştirebilir.
Denetim kayıtları yalnızca ortam değişkeni adlarını içerir, değerlerini içermez; denetim yazımı
sırasında gerçekleşen bir iptal, derlemenin başlamasını engeller.

Yerel MCP sunucusu, daemon sahibinin yönetici Unix soketini kullanır. Bir ajan istemcisinde araç seçimi bu temel yetkiyi azaltmaz. Bu, devredilmiş (delegated) bir kimlik değildir. Gömülü ajanlar, aynı erişim katmanı tarafından değerlendirilen bir aracı (broker), yalıtılmış çalışanlar (workers) ve kaynak kapsamlı yetkiler gerektirir; [ajan tasarımı](./agents.md) bu sınırı ve kabul testlerini açıklar. Bu devredilmiş yol henüz etkin değildir.
