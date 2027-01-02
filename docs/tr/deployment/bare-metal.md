---
sidebar_position: 5
id: "tr/deployment/bare-metal"
slug: "/tr/docs/deployment/bare-metal"
title: "systemd ile Linux"
description: "Bir Linux ana makinesi veya sanal makinede servis kapsamını belirleyin, gözetimi hazırlayın ve sürümü doğrulayın."
locale: "tr"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# Omnitron'u systemd ile Linux üzerinde çalıştırın {#run-omnitron-on-linux-with-systemd}

Servis hesabı ve örnek dizini ile başlayın. Mevcut bir ana makinede birimleri,
çalışma zamanını veya uygulama seçimini değiştirmeden önce mevcut kurulumu
inceleyin. Kurtarma için mevcut rol derlemelerini ve uygulama sürüm
kimliklerini saklayın.

## Topoloji {#topology}

[Yerleşik modda](../omnitron/architecture.md#component-map) systemd, owner ve
guardian bileşenlerini gözetler. Guardian, backend bileşenini gözetler. Owner
ise uyumlu bir backend devri sırasında çalışmaya devam edebilen uygulama
süreçlerini yürütür.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Fiili modu `omnitron status` ile kontrol edin. Bağımsız bir daemon tek bir
servise sahip olabilir. Kurulumunuzun bildirdiği rol bilgilerini kullanın.

## Ön koşullar {#prerequisites}

- CLI ve uygulamalar için
  [çalışma zamanı gereksinimlerini](../getting-started/installation.md#prerequisites)
  kontrol edin.
- Bir hesap ve kalıcı bir örnek dizini seçin. Bu örneği incelerken aynı
  `OMNITRON_HOME` değerini kullanın.
- Yeni çalışma zamanı, korunan sürüm ve kurtarma verileri için disk alanını
  kontrol edin. Servis hesabının uygulama yapılandırmasını okuyabildiğini
  doğrulayın.

```bash
node --version
omnitron --version
omnitron service status
```

## Derlemeyi dağıtın {#ship-the-build}

Uygulamayı uyumlu bir hedef üzerinde derleyin ve kalifiye edin. Denetleyicide
[sürümü hazırlayın](../omnitron/releases.md#deploy-a-qualified-release) ve
alıcısını doğrulayın. Uygulama sürümü ile Omnitron çalışma zamanı ayrı
kimliklere ve güncelleme prosedürlerine sahiptir.

## Servis kapsamı seçin {#systemd-unit}

| Kapsam | Birim dizini | Operasyonel sınır |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Servis hesabının kullanıcı yöneticisi tarafından yönetilir |
| `system` | `/etc/systemd/system/` | Yönetici incelemesi gerektiren ana makine düzeyinde kurulum |

Seçili bir mühürlü çalışma zamanına sahip mevcut bir yerleşik kurulum için
önerilen servis tanımlarını hedeflenen kapsam altında hazırlayın. Bu örnek
kullanıcı yöneticisini kullanır. Hazırlık aşaması bir plan yazar ve çalışan
süreçlere dokunmaz.

```bash
omnitron service install --scope user --prepare
```

Çalışma zamanı özetlerini (hash), kapsamı ve örnek kimliğini kontrol edin.
Bağımsız olarak seçilen bir owner, backend gereksinimlerini karşılamalıdır.
Adanmış hesaplı bir yerleşik sistem slave düğümü olarak devreye alınan boş bir
Linux ana makinesi için yalnızca yerleşik slave ilkesini başlatın
(`omnitron service initialize-system-slave --check` ardından `<review>`),
`omnitron service install --scope system --prepare` komutunu çalıştırın, ilk
özel gözetim kaydını yayımlayın (`omnitron service publish-initial-system-plan
--check` ardından `<review>`) ve root yöneticinin temiz bir ortamda
`omnitron service system-pair-initial review|install|observe --publication <base64url>`
komutuyla durdurulmuş `/etc/systemd/system` birim çiftini inceleyip kurmasını
sağlayın. Adanmış Linux hesabı ve yönetici adımları için
[servis hazırlığı ve sistem çiftleri](../omnitron/cli.md#omnitron-service-installuninstallstatus)
ile [Linux sistem teslimatı](../omnitron/cluster.md#linux-system-delivery)
bölümlerine bakın.

## Etkinleştirin ve doğrulayın {#enable--start}

Yukarıdaki user kapsamı için kurulumda `omnitron service install --scope user`
kullanılır. Kurulumu yalnızca planı inceledikten ve gerekli tüm kapatma
işlemlerini tamamladıktan sonra yapın. Hazırlık sırasında bir owner özeti
(hash) sağladıysanız, kurulum sırasında da aynı özeti verin. Kabul onayına
kadar önceki planı ve çalışma zamanını erişilebilir tutun.

Sonucu aynı hesap altında geri okuyup doğrulayın.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Sistem kapsamı için sistem yöneticisini `--user` olmadan inceleyin. Owner,
guardian ve backend commit değerlerini planla eşleştirin. Uygulamaları
değiştirmeden önce eksik veya bayat (stale) owner gözlemlerini araştırın.

## Veritabanı kurulumu {#database-setup}

Her servis tarafından kullanılan veritabanını ve birimi (volume) belirleyin.
Canlı şemayı [migrasyon geçmişi](../omnitron/releases.md#inspect-migration-provenance)
ile karşılaştırın. Bir şema değişikliğini kabul etmeden önce kurtarmayı izole
bir kopya üzerinde test edin.

## Ters proxy {#reverse-proxy-nginx}

Herkese açık ana makine adını hedeflenen uygulama ağ geçidine yönlendirin.
Yönetim dinleyicisini özel tutun. Herkese açık rota üzerinden normal bir
kullanıcı isteğini ve her bağımlılık için ayrı bir hazır olma (readiness)
kontrolünü doğrulayın.

## TLS sertifikaları {#tls-via-lets-encrypt}

Giriş (ingress) noktanız için yapılandırılmış sertifika sağlayıcısını kullanın.
Bir proxy değişikliğinden sonra ana makine dışından ana makine adını, sertifika
zincirini ve yenileme yolunu doğrulayın.

## Güncelleme {#updating}

| Değişiklik | Prosedür |
| --- | --- |
| Uygulama kodu | [Sürümü inceleyin ve başlatın](./index.md#preview-the-change) |
| Yalnızca backend | [Rol kimliği ve devri](../omnitron/architecture.md#component-map) bölümünü kontrol edin ve uygulama nesillerinin çalışmaya devam ettiğini doğrulayın |
| Owner veya guardian | Rolleri değiştirmeden önce servis tanımlarını, kesinti süresini, korunan verileri ve geri dönüş planını inceleyin |

Yönetim bağlantısı kesilirse, ikinci bir değişiklik göndermeden önce
[mevcut girişimi inceleyin](../omnitron/releases.md#remote-start-evidence).
Yeni bir owner, seçili uygulama yapıtlarını doğrulamaya veya yeniden kurmaya
ihtiyaç duyabilir. Dağıtımı alıcı üzerinde onaylayın.

## Yedeklemeler {#backups}

Her veritabanından sorumlu daemon üzerinde
[zamanlamayı ve gerçek yedekleme sonuçlarını](../omnitron/cli.md#backups) kontrol
edin. Harici birimleri kurtarma planına dahil edin. Tek başına bir sürüm geçişi
veritabanı içeriğini geri yükleyemez.

## Çoklu sunucu filosu {#multi-server-fleet}

Her ana makine için [uzak durum kontrollerini](../omnitron/cli.md#check-a-running-node)
çalıştırın ve mevcut rolleri kaydedin. Kayıtlı düğümlerdeki çalışma zamanı
değişiklikleri için [Filo iş akışını](../omnitron/cli.md#fleet-operations)
kullanın.

## İzleme {#monitoring}

Kayıtlı proje ve yığın için servis durumunu `omnitron stack status example test`
ile karşılaştırın. Uygulama günlüklerinde ve journal kayıtlarında aynı zaman
aralığını inceleyin. Kullanıcı servisleri için aşağıdaki komutu çalıştırın.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Güvenlik duvarı {#firewall}

Bu ana makinedeki fiili dinleyicilerin ve izin verilen istemcilerin envanterini
çıkarın. Yalnızca hedeflenen giriş noktasının herkese açık olarak
erişilebilir olduğunu ve yönetim rotasının denetleyiciden çalıştığını
doğrulayın.

## Sıkılaştırma kontrol listesi {#hardening-checklist}

- Servis kimliğini ve durum ile kimlik bilgisi dosyaları üzerindeki izinleri kontrol edin.
- Gizli anahtarları (secrets) uygulama arşivlerinden ve günlüklerden uzak tutun.
- Korunan çalışma zamanının ve önceki sürümün hâlâ erişilebilir olduğunu doğrulayın.
- Dağıtımdan sonra kullanıcıların yazmış olacağı verilerle bir kurtarma testi yapın.

## Linux ana makinesi ne zaman tercih edilmeli {#when-bare-metal-beats-dockerk8s}

Ekibiniz ana makineyi, depolamayı, giriş trafiğini (ingress) ve kurtarma
süreçlerini yönetiyorsa bu modeli seçin. Uygulama kopyalarını zaten bir
zamanlayıcı (scheduler) yönetiyorsa, söz konusu iş yükleri için o zamanlayıcının
yaşam döngüsü ve sağlık kontrollerini kullanın.

## Ayrıca bakınız {#see-also}

- [Dağıtım kontrol listesi](./index.md)
- [Proje ve yığın işlemleri](../omnitron/projects.md)
- [Yedeklemeler ve veri kurtarma](../omnitron/cli.md#backups)
