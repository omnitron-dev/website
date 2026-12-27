---
id: "tr/deployment/production-readiness"
slug: "/tr/docs/deployment/production-readiness"
title: "Üretime hazırlık"
description: "Dağıtım, gözlemlenebilirlik, erişim denetimi ve kurtarma için pratik bir kabul kontrol listesi."
locale: "tr"
canonicalId: "deployment/production-readiness"
canonicalSha256: "982df57bb916b89a"
---

# Üretime hazırlık {#production-readiness}

Bir sürecin başlaması yalnızca ilk kontroldür. Üretim trafiğini kabul etmeden önce uygulama sözleşmesini, bağımlılıklarını, dağıtım artefaktını ve kurtarma yolunu doğrulayın.

## Neyin hazır olduğunu tanımlayın {#define-what-is-ready}

| Aşama | Toplanacak kanıt | Referans |
| --- | --- | --- |
| Derleme | Bilinen bir commit ve lockfile'dan üretilen tekrarlanabilir bir artefakt | [Dağıtım](./index.md) |
| Yapılandırma | Gerekli değerler doğrulandı; gizli bilgiler çalışma zamanında sağlandı | [Yapılandırma](../omnitron/configuration.md) |
| Veri | Migrasyonlar tamamlandı ve uygulama kimlik bilgileri test edildi | [Veritabanı](../titan/modules/database.mdx) |
| Uygulama | Hedeflenen kimlikle gerçek bir RPC çağrısı başarıyla tamamlandı | [Netron](../titan/netron.md) |
| Hazır olma durumu | Gerekli bağımlılıklara erişilebilir durumda; hatalar hazır olma durumunu kaldırıyor | [Sağlık](../titan/modules/health.mdx) |
| Gözlemlenebilirlik | Hatalar, doygunluk ve bağımlılık arızaları görünür durumda | [Gözlemlenebilirlik](../omnitron/observability.md) |
| Kurtarma | Önceki bir artefakt ve test edilmiş bir veri geri yükleme prosedürü mevcut | [CLI referansı](../omnitron/cli.md) |

Bunları kendi iş yükünüz için kabul kriterleri olarak ele alın. Yalnızca modülün mevcut olması hiçbir aşamayı kanıtlamaz.

## Erişim sınırını belirleyin {#set-the-access-boundary}

Yerel kontrol uç noktalarını loopback arayüzüne veya kısıtlı bir ağa bağlayın. Uygun olan yerlerde TLS'i güvenilir bir proxy üzerinde sonlandırın. RPC uç noktalarını yayınlamadan önce kimlik doğrulama ve metot düzeyinde yetkilendirmeyi yapılandırın.

İzin verilen ve reddedilen işlemleri ayrı kimliklerle test edin. Günlüklerin ve istemciye görünür hataların kimlik bilgilerini veya altyapı ayrıntılarını açığa çıkarmadığını kontrol edin. Tarayıcı kaynak politikasını kimlik doğrulamadan ayrı tutun: CORS tarayıcı davranışını denetler, sunucudan sunucuya erişimi değil.

[modül güvenliği](../titan/modules/security-checklist.mdx) ve [operatör kimlik doğrulaması](../omnitron/auth-rbac.md) belgelerine bakın.

## Doğru sinyalleri gözlemleyin {#observe-the-right-signals}

İstek hatalarını, gecikmeyi, süreç yeniden başlatmalarını, kaynak doygunluğunu ve her uygulamanın ihtiyaç duyduğu bağımlılıkları izleyin. Her uyarıya bir sorumlu ve somut bir eylem atayın.

Daemon metrik dinleyicisi `/metrics` ve `/healthz` uç noktalarını sunar. Titan'ın sağlık modülü uygulama sağlığını RPC üzerinden dışa açar; bu modülü içe aktarmak uygulamanıza HTTP sağlık rotaları eklemez. Ingress veya platform yoklamanızı gerçekten uyguladığınız bir uç noktaya göre yapılandırın.

Canlılık (liveness) kontrolü sürecin yeniden başlatılıp başlatılmayacağını yanıtlar. Hazır olma (readiness) kontrolü ise trafik alıp almayacağını yanıtlar. Bir bağımlılık kesintisi otomatik olarak sonsuz bir yeniden başlatma döngüsü oluşturmamalıdır.

## Sürüm çıkışını prova edin {#rehearse-a-release}

1. Temiz bir checkout üzerinden derleme alın ve kaynak revizyonu ile artefaktı saklayın.
2. Veritabanı migrasyonlarını hedeflenen kimlik bilgileri ve kilitleme politikasıyla çalıştırın.
3. Temsili yapılandırmayla bir hazırlık (staging) ortamına dağıtın.
4. Kimliği doğrulanmış bir RPC çağrısı ve önemli son kullanıcı akışlarını çalıştırın.
5. Bir bağımlılığı kesin ve zaman aşımlarını, uyarıları ve kurtarmayı doğrulayın.
6. Yük altında SIGTERM gönderin ve sınırlı süre içinde kapanmayı doğrulayın.
7. Önceki artefaktı geri yükleyin ve şemayla uyumluluğunu doğrulayın.

Supervisor kullanırken [orkestratör](../omnitron/orchestrator.md) ve [operasyonel pratikler](../omnitron/best-practices.md) belgelerini izleyin. Titan'ı doğrudan çalıştırırken yeniden başlatma ve dağıtım politikası süreç yöneticinize aittir.

## Bağımsız olarak denetlenen süreçleri koordine edin {#coordinate-independently-supervised-processes}

Backend, guardian ve execution-owner artefaktlarını uygulama envanteri, etkinleştirilmiş yığınlar (stack), izleme durumu ve yerel servis tanımlarıyla birlikte ayrı ayrı kaydedin. Bir denetleyici devri (controller handoff) sahip kimliğini ve uygulama süreçlerini korumalıdır; sonrasında RPC yeniden bağlantısını ve dayanıklı log/outbox teslimatını doğrulayın. Denetleyici PID'inin değişmesi beklenen bir durumdur; buna karşın bir uygulama yeniden başlatması açıklama gerektirir.

Sahip sürecin değiştirilmesi gerekiyorsa, durdurmadan önce sınırlı bir bakım penceresi ve önceki artefaktları hazırlayın. Temiz bir sahip kapanış onayını (shutdown receipt) şart koşun ve yenisini başlatmadan önce alt süreçlerinin sonlandığını doğrulayın. Belirsiz bir kapanışı atlamak için sahiplik kontrol noktasını (checkpoint) silmeyin. Etkinleştirilmiş yığınları ve izlemeyi beyan edilen niyetten geri yükleyin ve bir sonraki ana makineye (host) geçmeden önce süreç varlığının yanı sıra alan hazır olma durumunu da kontrol edin.

Özel yedek ve yapılandırma içeriklerini mümkün olduğunca kendi sahip oldukları ana makinede tutun; bir inceleme planı yolları, sağlama toplamlarını ve doğrulama sonuçlarını içerebilir. Çevrimiçi SQLite yedeklerini SQLite'ın yedekleme API'si ve bütünlük kontrolleri aracılığıyla doğrulayın. Bir veritabanı dökümünün başarıyla okunması arşiv okunabilirliğini kanıtlar, başarılı bir veritabanı geri yüklemesini değil; gerçekte hangi doğrulamanın çalıştırıldığını kaydedin.

## Geri alma ve geri yüklemeyi ayrı tutun {#keep-rollback-and-restore-separate}

Kodu geri almak (rollback) şema veya veri değişikliğini geri almaz. Eski ve yeni sürümlerin bir arada bulunması gerektiğinde eklemeli (additive) migrasyonları tercih edin. Veri deponuza uygun yedekler alın ve izole bir ortamda geri yüklemeyi (restore) doğrulayın.

Tolere edebileceğiniz kurtarma noktasını ve geri yüklemenin gerçekte aldığı süreyi kaydedin. Yedekleme kimlik bilgilerini uygulama kimlik bilgilerinden ayrı saklayın. Bir olay sırasında yedeğin arızalanan aynı ana makineye bağımlı olduğunu fark etmekten kaçının.

## Bir arızayı teşhis edin {#diagnose-a-failure}

| Belirti | İlk kontroller |
| --- | --- |
| Dinleyici bağlantıları reddediyor | Süreç durumu, bağlanılan adres, port ve proxy hedefi |
| RPC servisi eksik | Tam servis kimliği, sağlayıcı kaydı ve dışa açma günlükleri |
| Kimlik doğrulama başarılı ancak çağrılar başarısız | Metot rol listesi, token hedef kitlesi (audience) ve çağıran kimliği |
| Durdurulan bir konteyner yeniden beliriyor | [Altyapı uzlaştırma](../omnitron/infrastructure.md); beyan edilen niyeti supervisor üzerinden değiştirin |
| Sürüm başlıyor ancak trafik başarısız oluyor | Migrasyonlar, çalışma zamanı yapılandırması, bağımlılık bağlantısı ve hazır olma durumu |
| Kapanma bütçesini aşıyor | Bekleyen istekler, açık kaynaklar ve yaşam döngüsü kanca (hook) son süreleri |

Olay notlarını uygulama revizyonu, yapılandırma değişiklikleri, zaman çizelgesi ve gözlemlenen kanıtlarla birlikte saklayın. Pakete özgü belirtiler için [Sorun Giderme](../troubleshooting.md) ile devam edin.
