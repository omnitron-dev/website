---
sidebar_position: 5
id: "tr/deployment/bare-metal"
slug: "/tr/docs/deployment/bare-metal"
title: "systemd ile Linux"
description: "Bir Linux ana makinesi veya sanal makine üzerinde servis kapsamını belirleyin, gözetimi hazırlayın ve bir sürümü doğrulayın."
locale: "tr"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# Omnitron'u systemd ile Linux üzerinde çalıştırma {#run-omnitron-on-linux-with-systemd}

Servis hesabı ve örnek dizini ile başlayın. Mevcut bir ana makinede unit
dosyalarını, çalışma zamanını veya uygulama seçimini değiştirmeden önce geçerli
kurulumu inceleyin. Kurtarma için mevcut rol derlemelerini ve uygulama sürüm
kimliklerini saklayın.

## Topoloji {#topology}

[Yerleşik modda](../omnitron/architecture.md#component-map) systemd, owner ve
guardian bileşenlerini gözetir. Guardian, backend'i gözetir. Owner ise uyumlu
bir backend devri sırasında çalışmaya devam edebilen uygulama süreçlerini
yürütür.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

Gerçek modu `omnitron status` ile kontrol edin. Tek başına çalışan bir daemon
tek bir servise sahip olabilir. Kurulumunuzun bildirdiği rol bilgilerini
kullanın.

## Ön koşullar {#prerequisites}

- CLI ve uygulamalar için [çalışma zamanı gereksinimlerini](../getting-started/installation.md#prerequisites)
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

## Derlemeyi dağıtma {#ship-the-build}

Uygulamayı uyumlu bir hedef üzerinde derleyin ve doğrulayın.
Denetleyicide [sürümü hazırlayın](../omnitron/releases.md#deploy-a-qualified-release)
ve alıcısını doğrulayın. Bir uygulama sürümü ile Omnitron çalışma zamanı ayrı
kimliklere ve güncelleme prosedürlerine sahiptir.

## Servis kapsamını seçme {#systemd-unit}

| Kapsam | Unit dizini | Operasyonel sınır |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | Servis hesabının kullanıcı yöneticisi tarafından yönetilir |
| `system` | `/etc/systemd/system/` | Yönetici incelemesi ile ana makine düzeyinde kurulum |

Seçili mühürlü bir çalışma zamanına sahip mevcut bir yerleşik kurulum için,
önerilen servis tanımlarını hedeflenen kapsam altında hazırlayın. Bu örnekte
kullanıcı yöneticisi kullanılır. Hazırlık aşaması bir plan yazar ve çalışan
süreçlere dokunmaz.

```bash
omnitron service install --scope user --prepare
```

Çalışma zamanı karmalarını (hash), kapsamı ve örnek kimliğini kontrol edin.
Bağımsız olarak seçilen bir owner, backend'in gereksinimlerini karşılamalıdır.
Özel Linux hesabı ve yönetici adımları için [servis hazırlığı ve sistem
çiftleri](../omnitron/cli.md#omnitron-service-installuninstallstatus) bölümüne
bakın.

## Etkinleştirme ve doğrulama {#enable--start}

Yukarıdaki kullanıcı kapsamı için kurulumda `omnitron service install --scope user`
komutu kullanılır. Kurulumu yalnızca planı inceledikten ve gerekli kapatma
işlemlerini tamamladıktan sonra gerçekleştirin. Hazırlık sırasında bir owner
karması sağladıysanız, kurulumda da aynı karmayı verin. Kabul onayına kadar
önceki planı ve çalışma zamanını erişilebilir tutun.

Sonucu aynı hesap altında okuyarak doğrulayın.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

Sistem kapsamı için sistem yöneticisini `--user` olmadan inceleyin. Owner,
guardian ve backend commit'lerini planla eşleştirin. Uygulamaları değiştirmeden
önce eksik veya güncel olmayan herhangi bir owner gözlemini araştırın.

## Veritabanı kurulumu {#database-setup}

Her servisin kullandığı veritabanını ve birimi (volume) belirleyin. Canlı
şemayı [migrasyon geçmişi](../omnitron/releases.md#inspect-migration-provenance)
ile karşılaştırın. Bir şema değişikliğini kabul etmeden önce kurtarmayı izole
edilmiş bir kopya üzerinde test edin.

## Ters proxy {#reverse-proxy-nginx}

Herkese açık ana bilgisayar adını hedeflenen uygulama ağ geçidine yönlendirin.
Yönetim dinleyicisini gizli tutun. Herkese açık rota üzerinden normal bir
kullanıcı isteğini ve her bağımlılık için ayrı bir hazır olma (readiness)
kontrolünü doğrulayın.

## TLS sertifikaları {#tls-via-lets-encrypt}

Ingress için yapılandırılmış sertifika sağlayıcısını kullanın. Bir proxy
değişikliğinin ardından ana makine dışından ana bilgisayar adını, sertifika
zincirini ve yenileme yolunu doğrulayın.

## Güncelleme {#updating}

| Değişiklik | Prosedür |
| --- | --- |
| Uygulama kodu | [Sürümü inceleyin ve başlatın](./index.md#preview-the-change) |
| Yalnızca backend | [Rol kimliği ve devir](../omnitron/architecture.md#component-map) bölümünü kontrol edin ve uygulama nesillerinin çalışmaya devam ettiğini doğrulayın |
| Owner veya guardian | Rolleri değiştirmeden önce servis tanımlarını, kesinti süresini, korunan verileri ve geri dönüş planını inceleyin |

Yönetim bağlantısı kesilirse, ikinci bir değişiklik göndermeden önce [mevcut
denemeyi inceleyin](../omnitron/releases.md#remote-start-evidence). Yeni bir
owner'ın seçili uygulama artefaktlarını doğrulaması veya yeniden kurması
gerekebilir. Dağıtımı alıcı üzerinde onaylayın.

## Yedeklemeler {#backups}

Her veritabanından sorumlu daemon üzerinde [zamanlamayı ve gerçek yedekleme
sonuçlarını](../omnitron/cli.md#backups) kontrol edin. Kurtarma planına harici
birimleri (volume) de dahil edin. Tek başına sürüm değişimi veritabanı
içeriğini geri yükleyemez.

## Çok sunuculu filo {#multi-server-fleet}

Her ana makine için [uzaktan durum kontrollerini](../omnitron/cli.md#check-a-running-node)
çalıştırın ve mevcut rolleri kaydedin. Kayıtlı düğümler arasındaki çalışma
zamanı değişiklikleri için [Filo iş akışını](../omnitron/cli.md#fleet-operations)
kullanın.

## İzleme {#monitoring}

Kayıtlı proje ve yığın için servis durumunu `omnitron stack status example test`
ile karşılaştırın. Uygulama günlüklerinde ve journal içinde aynı zaman aralığını
inceleyin. Kullanıcı servisleri için aşağıdaki komutu çalıştırın.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## Güvenlik duvarı {#firewall}

Bu ana makinedeki gerçek dinleyicilerin ve izin verilen istemcilerin envanterini
çıkarın. Yalnızca hedeflenen ingress noktasının herkese açık olarak
erişilebilir olduğunu ve yönetim rotasının denetleyiciden çalıştığını
doğrulayın.

## Güvenlik sıkılaştırma kontrol listesi {#hardening-checklist}

- Servis kimliğini ve durum ile kimlik bilgisi dosyaları üzerindeki izinlerini
  kontrol edin.
- Gizli bilgileri uygulama arşivlerinden ve günlüklerinden uzak tutun.
- Korunan çalışma zamanının ve önceki sürümün hâlâ erişilebilir olduğunu
  doğrulayın.
- Dağıtımdan sonra kullanıcıların yazacağı verilerle bir kurtarma testi yapın.

## Ne zaman bir Linux ana makinesi seçilmeli {#when-bare-metal-beats-dockerk8s}

Ekibiniz ana makineyi, depolamayı, ingress'i ve kurtarmayı kendisi yönetiyorsa
bu modeli seçin. Uygulama kopyalarını zaten bir zamanlayıcı (scheduler)
yönetiyorsa, bu iş yükleri için o zamanlayıcının yaşam döngüsü ve sağlık
kontrollerini kullanın.

## Ayrıca bakın {#see-also}

- [Dağıtım kontrol listesi](./index.md)
- [Proje ve yığın işlemleri](../omnitron/projects.md)
- [Yedeklemeler ve veri kurtarma](../omnitron/cli.md#backups)
