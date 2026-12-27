---
id: "tr/omnitron/automation"
slug: "/tr/docs/omnitron/automation"
title: "Xec otomasyonu"
description: "Console ve CLI üzerinden sınırlı Xec işlem hatlarını oluşturun, gözden geçirin, çalıştırın ve inceleyin."
locale: "tr"
canonicalId: "omnitron/automation"
canonicalSha256: "441c5a8af56832b5"
---

# Xec otomasyonu {#xec-automation}

Bir otomasyon oluşturmak, kaynağını ve hedeflerini gözden geçirmek, parametrelerle çalıştırmak ve her adımı incelemek için Console'da **Pipelines** bölümünü kullanın. Tanımlar arka plan servisine (daemon) aittir. 0.4.13 sürümünden itibaren bir proje veya yığın (stack) seçildiğinde, sürüm (release) veya dağıtım (deployment) adımları o projeyi veya yığını hedefleyen tanımlar gösterilir. Çalıştırmalar, kabul sırasında yakalanan hedefleri kullanır. Omnitron çalışma alanı, yalnızca kabuk (shell) tabanlı tanımları ve kayıtlı hedefi olmayan eski çalıştırmaları içerir. Arka uç (backend) her işlemde operatör yetkilendirmesini denetler. CLI aynı `OmnitronPipelines` servisini çağırır. Yetki, kalıcı çalıştırma durumu ve sunum Omnitron'a; yürütme grafiği, yeniden denemeler ve iptal işlemleri `@xec-sh/ops` paketine; yerel ve SSH süreç yürütmesi ise `@xec-sh/core` paketine aittir.

Bu yürütücü güvenilir yöneticiler içindir. Ayrı bir alt süreç, bir betiğin daemon'ın JavaScript olay döngüsünü engellemesini önler; ancak dosya sistemini, ağ erişimini veya işletim sistemi ayrıcalıklarını **izole etmez (sandbox)**. Güvenilmeyen bir ajana yerel daemon soketini veya bu yürütücüyü vermeyin. Bkz. [ajan entegrasyon tasarımı](./agents.md).

Omnitron 0.4.15 ile Console bağımlılık düzenleyicisi, işlem hattı adımlarını birbirine bağlamanıza ve önceki adımlarını klavye ile incelemenize olanak tanır. CLI'ın okuduğu aynı `dependsOn` kenarlarını kaydeder ve sunucu, kaydedilmeden önce grafiği doğrular. Ek iş akışı işlemleri ve dayanıklı beklemeler için kabul kriterleri [iş akışı çalışma zamanı sözleşmesi](./workflow-runtime.md) belgesinde yer alır.

Disk alanı olayları, eşikler, yerel bildirimler ve bir görevi bir Studio üyesine devretmek için **Flows** bölümünü açın. Bir akış, inceleme talep edebilir veya halihazırda onaylanmış, yalnızca sürüm odaklı bir işlem hattını başlatabilir. [Olay akışları](./flows.md)

## İlk otomasyon {#first-automation}

Çalışma dizinini mevcut bir proje diziniyle değiştirerek bunu `inspect.json` olarak kaydedin:

```json
{
  "name": "inspect-runtime",
  "description": "Inspect a runtime before planning a change",
  "steps": [
    {
      "name": "runtime",
      "kind": "xec",
      "cwd": "/srv/projects/example",
      "timeout": 30000,
      "run": "const label: string = String(params.label ?? 'runtime'); console.log(label); await $target`node --version`;"
    }
  ]
}
```

```bash
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json
omnitron pipeline cancel <run-id>
```

`parameters.json` bir JSON nesnesi içerir, örneğin `{"label":"candidate"}`. Özel parametre dosyalarını sürüm kontrolünün dışında tutun. Parametre değerleri veri olarak taşınır ve çalıştırma geçmişinde `[provided]` şeklinde gösterilir. Bu durum, bir gizli bilginin kasıtlı olarak yazdırılmasını veya kopyalanmasını güvenli hale getirmez.

Her işlem hattı komutu genel `--json` bayrağını veya `OMNITRON_OUTPUT=json` ortam değişkenini destekler. Başarılı istekler stdout üzerinden tek bir `{ok: true, data: ...}` nesnesi döndürür; başarısız istekler stderr üzerinden `{ok: false, error: ...}` çıktısı verir. Başarısız olmuş, iptal edilmiş veya kesintiye uğramış bir çalıştırma için yapılan durum sorgusu, çıkış kodu 1 ile birlikte kaydını yine de döndürür.

Mevcut bir otomasyonu kimliğini veya çalıştırma geçmişini değiştirmeden güncellemek için önce `omnitron --json pipeline list` çıktısında tanımını ve `revision` değerini inceleyin, ardından şu komutu çalıştırın:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Güncelleme, bu revizyonu bir veritabanı işlemi (transaction) içinde karşılaştırır. Başka bir düzenleyici tanımı değiştirdiyse, kaydetme işlemi diğer çalışmanın üzerine yazmadan başarısız olur. Console, düzenleyici açıldığında yüklenen revizyonu gönderir ve bir çakışma durumunda taslağınızı korur. Tekrar kaydetmeden önce güncel tanımı yeniden açın ve her iki düzenlemeyi uzlaştırın. Adlar belirsiz olduğunda kimlikleri (ID) tercih edin.

## Dayanıklı istekler {#durable-requests}

**Omnitron 0.4.13 sürümünden itibaren kullanılabilir.**
Bu komutları kullanmadan önce denetleyiciyi (controller) ve istemcilerini birlikte güncelleyin.
Yeni istemciler `prepareRun` ve `startRun` yöntemlerini gerektirir; eski bir daemon'ın
idempotent olmayan yürütme uç noktasına sessizce geri dönmezler.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Kaydedilmiş bir isteği kabul etmek için `omnitron pipeline start` komutunu kullanın. Gönderimden önce
UUID oluşturun ve saklayın. Hazırlık aşaması, tanım revizyonuna ve parametrelerine yönelik
özel anahtarlı bir taahhüde (commitment) bağlı olarak `awaiting-review` durumunda bir istek kaydeder.
Hiçbir komut yürütmez ve hiçbir iş parçacığını (worker) meşgul etmez. Bu kayıttan
`review.digest` değerini okuyun, tanımı gözden geçirin, ardından aynı kimliği
bu özet (digest) ve aynı parametrelerle başlatın. Parametre değerleri yeniden sağlanır;
kabul kaydına kopyalanmazlar. Başka bir yönetici bunu onaylayabilir;
alındı belgesi (receipt), `triggeredBy` ile `startedBy` alanlarını birbirinden ayırır.

Console aynı sırayı izler: **Run → Prepare request → Run automation**.
İletişim kutusunu kapatmak, bekleyen isteği geçmişte saklar. İsteği
**Review request** ile yeniden açın veya işi başlatmadan iptal edin. MCP aynı
`pipeline.prepare`, `pipeline.start` ve `pipeline.status` işlemlerini sunar. Bunlar
güvenilmeyen ajanlar için bir yalıtım ortamı (sandbox) değil, yönetim araçlarıdır.

Koşullu bir veritabanı güncellemesi, bir isteği yalnızca bir kez sahiplenir. Bir yanıt kaybolursa,
kimliğini sorgulayın veya `start` komutunu aynı özet ve parametrelerle tekrarlayın. Tamamlanmış
bir alındı belgesi, daemon yeniden başlatıldıktan sonra da kurtarılabilir kalır. Bir isteğin başka bir
işlem hattı, revizyon veya parametre kümesiyle tekrarlanması reddedilir. Düzenlenen bir tanım,
başlatılmamış bir incelemeyi geçersiz kılar; yeni tanım için yeni bir istek hazırlayın.

Kayıtlı sürüm projelerinin, daemon'ın sekiz çalıştırmalık sınırı içinde iki çalıştırma sınırı vardır.
Kapsamsız kabuk (shell) ve TypeScript işlem hatları ayrı bir iki çalıştırmalık bütçeyi paylaşır.
Bekleyen bir inceleme yer (slot) tutmaz; bu nedenle başka bir proje bağımsız olarak tamamlanabilir.
Kapasite reddi, özgün isteği inceleme bekler durumda bırakır; yerine geçen bir komut
oluşturmaz veya sessizce sınırsız bir görevi kuyruğa almaz.

## Kesintiye uğramış bir grafiği sürdürme {#continue-an-interrupted-graph}

Geliştirme `main` dalı, kabul edilen kesin tanımı özel olarak saklar. Düzenlenebilir
otomasyonu değiştirmek, mevcut bir çalıştırmayı değiştirmez. Bir kesintinin ardından:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` alıcı kanıtlarını inceler; `omnitron pipeline resume` ise gözden geçirilmiş bir kontrol noktasını sürdürür.
`recovery`, `completed`, `pending` ve `blocked` adımları listeler. Sürdürmeden önce geçerli
`digest` değerini okuyun. Doğrulanmış adımlar asla tekrar çalıştırılmaz. Kalıcı bir gönderim kaydı
olmayan adımlar mevcut Xec grafiği içinde devam eder. Etkileri bilinmeyen ve başlamış kabuk,
TypeScript ve derlenmiş girdi (compiled-entry) işlemleri devam etmeyi engeller;
güvensiz bir “başarılı saymaya zorla” işlemi yoktur. Uzlaştırma işlemi alıcı tarafında salt okunurdur
ve yalnızca yerel kanıtları günceller. Özgün parametreleri sağlayın;
kaydedilen özel taahhüt farklı değerleri reddeder. Aynı sürdürme işleminin tekrarlanması
mevcut alındı belgesini döndürür. Eski (stale) bir kontrol noktası reddedilir.

Console, çalıştırma ayrıntılarında **Inspect remote receipts** ve **Continue remaining steps**
seçeneklerini sunar. MCP, aynı inceleme ve yetki denetimleriyle `pipeline.reconcile` ve `pipeline.resume`
işlemlerini kullanır. Bu işlem, JavaScript yığınlarının veya keyfi betiklerin yarıda kaldığı yerden
devam ettirilmesi değil, adım sınırında kurtarma (step-boundary recovery) mekanizmasıdır. Tanım geçmişi,
keyfi bir çalışma dizinini dondurmaz. Mühürlenmiş sürüm adımları kendi ayrı yük doğrulamalarını korur.
Tekilleştirme (deduplication), sonlanmış geçmiş silindiğinde sona erer.

## Uzak dağıtımı uzlaştırma {#reconcile-a-remote-deployment}

Bir dağıtım adımı; sürüm denetimleri, kilitler ve düğüm (node) aktarımı dahil olmak üzere
olağan ProjectService yığın yaşam döngüsünü çağırır. Bu adımı kaydetmeden önce normal yığın
iş akışından sürüm bildirim özetini (release manifest digest) ve bir koruma incelemesini (preservation review) edinin:

```json
{
  "name": "deploy-test",
  "kind": "deploy",
  "target": {
    "project": "sample",
    "stack": "test",
    "releaseId": "candidate",
    "manifestSha256": "<64-character-manifest-sha256>",
    "review": "<64-character-stack-preservation-review>"
  }
}
```

Her iki özet yer tutucusunu gözden geçirilmiş değerlerle değiştirin. Hedef, uzak veya
küme (cluster) yığını olmalıdır. Kabuk, ortam değişkeni, çalışma dizini ve yeniden deneme geçersiz kılmaları
yasaktır: bu mekanikler yerel (native) dağıtıma aittir. Advanced JSON düzenleyicisini veya
`pipeline save` komutunu kullanın; görsel düzenleyici hedefi korur.

Gönderimden önce çalıştırma, beklenen düğüm/uygulama/yapıt (artifact) kümesini kalıcı olarak kaydeder.
Kaybolan bir yanıtın ardından uzlaştırma işlemi, beklenen her kopyadan (replica) güncel **verified-launch**
alındı belgelerini okur. Üretici ve tüketici sürümlerini, bildirimi (manifest), yapıtı, kurulu dizin ağacı
kanıtlarını ve canlı uygulama durumunu denetler. Eksik kopyalar, değişen yerleşimler, değiştirilmiş yükler
ve erişilemeyen düğümler doğrulanmamış olarak kalır. Yalnızca seçilen sürüm ve diskteki dosyalar
çalışan bir dağıtımı doğrulayamaz.

Eşleşen bir gözlemin dayanağı `observed-target` olur: istenen sürüm artık çalışmaktadır;
ancak bu durum, başlatılmasına hangi isteğin yol açtığını veya keyfi iş etkilerinin başarılı olduğunu
kanıtlamaz. Uzlaştırma asla yeniden dağıtım yapmaz. Tüm alındı belgeleri eşleştiğinde, yeni
kurtarma özetini gözden geçirin ve bağımlı adımları sürdürün. İptal işlemi sonraki adımları durdurur
ve halihazırda gönderilmiş yerel (native) bir işlemin tamamlanmasını bekler; dağıtımı geri almaz.
Denetleyiciler arası giden kutusu (outbox) gönderimi, keyfi bağlayıcı uzlaştırması ve tam olarak bir kez
(exactly-once) iş etkileri kapsam dışındadır.

## Adımlar ve hedefler {#steps-and-targets}

| Alan | Anlamı |
| --- | --- |
| `name` | Benzersiz grafik anahtarı; 1–80 karakter (harf, rakam, `_`, `.` veya `-`) |
| `kind` | Varsayılan olarak `shell`; TypeScript için `xec`; sabitlenmiş derlenmiş girdi için `release`; gözden geçirilmiş uzak yığın için `deploy` |
| `run` | Kabuk kaynağı veya TypeScript betiği; release/deploy adımlarında yer almaz |
| `target` | Release: proje, yığın, uygulama, yapıt ve girdi; deploy: proje, yığın, sürüm kimliği, bildirim ve koruma incelemesi |
| `args` | Yalnızca release adımı: sabit argüman dizeleri |
| `cwd` | Mevcut çalışma dizini; modül içe aktarmaları buna göre çözümlenir |
| `nodeId` | Kayıtlı düğüm kimliği; belirtilmemesi veya `local` değeri yerel makineyi seçer |
| `dependsOn` | Önce tamamlanması gereken adımların adları |
| `timeout` | Milisaniye cinsinden adım zaman aşımı; varsayılan beş dakika, en fazla 24 saat |
| `retries` | Ek deneme sayısı, 0–5; yalnızca tekrarlanabilir işlemlerle kullanın |
| `env` | Açık ortam değişkeni girdileri |
| `condition` | `params.enabled` veya `params.stage == 'test'` gibi küçük bir parametre ifadesi |

Bir Xec betiği, `params`, yerel komutlar için `$` ve seçili hedef için `$target` nesnelerini alır. TypeScript yerel bir alt süreçte çalışır; uzak bir düğüm seçmek yorumlayıcıyı o düğüme taşımaz. Uzak komutlar için `$target` kullanın. Sunucu, SSH kimlik bilgilerini düğüm kayıt defterinden ve kasadan (vault) çözer ve güvenilir bir ana bilgisayar anahtarı (host key) gerektirir. Tarayıcı hiçbir zaman kimlik bilgilerini almaz.

Kabuk adımları parametreleri `OMNITRON_PARAMS` JSON verisi olarak alır. `{{parameter}}` kaynak ikamesi reddedilir. Desteklenmeyen koşullar ve cron/webhook tetikleyicileri sessizce yok sayılmak yerine reddedilir; bu sürüm yalnızca manuel tetikleyicileri destekler. Xec, herhangi bir adım çalıştırılmadan önce tüm bağımlılık grafiğini doğrular.

Xec Ops 0.11.4 ile birlikte Omnitron 0.3.5 sürümünden itibaren SSH kabuk adımları, tanımlanan ortam değişkenlerini ve `OMNITRON_PARAMS` değerini alır. Yerel geri çağırmalar (callback) denetleyici ortamını okumaya devam edebilir. Kimlik bilgilerini ve yolları, bunların sahibi olan düğüm üzerinde yapılandırın.

## Sabitlenmiş bir sürümü çalıştırma {#execute-a-pinned-release}

Bir işlemin kurulu bir uygulama sürümünün derlenmiş bir üyesini çalıştırması gerektiğinde `kind: 'release'` kullanın. Tanım, bir üretici artefaktını ve pakete göreli bir giriş noktasını sabitler. Omnitron seçili kurulumu doğrular ve mevcut Xec yürütücüsü aracılığıyla yerleşik yürütme sahibinin Node çalışma zamanını kullanır. Tanım herhangi bir fiziksel kurulum yolu veya yorumlayıcı yolu içermez.

Kayıtlı derlenmiş başlatma giriş noktasında çalışan bir çağıran, üretici kimliğini genel çalışma zamanı API'si üzerinden alabilir:

```ts
import { verifyInstalledRuntime } from '@omnitron-dev/omnitron/runtime';
import type { PipelineDef } from '@omnitron-dev/omnitron/dto/services';

const runtime = await verifyInstalledRuntime(new URL(import.meta.url));
if (runtime.state !== 'verified') throw Error(runtime.reason);
const definition: PipelineDef = {
  name: 'publish-results',
  steps: [{
    name: 'publish',
    kind: 'release',
    target: {
      project: 'sample', stack: 'tools', app: 'publisher',
      artifact: runtime.producer,
      entry: 'dist/publish.js',
    },
    cwd: '/srv/sample-output',
    args: ['--checked'],
    timeout: 180000,
    retries: 0,
  }],
};
```

`artifact`; `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` ve `frameworkCommit` alanlarını kaydeder. İçe aktarılan bir artefakt üreticisini korur; çalıştırma ise seçilen tüketici sürümünü ayrı olarak kaydeder. Giriş noktası, aynı doğrulanmış kapanışın (closure) fiziksel olarak derlenmiş bir JavaScript üyesi olmalıdır. Argümanlar birebir dizi elemanlarıdır; parametreler `OMNITRON_PARAMS` içinde JSON olarak kalır.

Ardışık düzeni kabul etmeden önce sürümü olağan yığın yaşam döngüsü üzerinden hazırlayın ve seçin. Kabul işlemi; kurulumu, kaynak kimliğini, seçilen sürümü, bildirimi, ortamı ve yerel sahip bağlamasını her denemeden önce yeniden denetler. Eksik bir artefaktı kurmaz veya hazırlamaz, altyapı sağlamaz, sürüm seçimini değiştirmez ya da uygulamayı başlatmaz. Bu sözleşme bağımsız sahipliğe sahip yerel yığınları destekler; uzak sürüm hedefleri reddedilir. Çalıştırma sırasında kabul edilen sahibi korur. Büyük kapanışlar için yinelenen tam doğrulama maliyetli olabilir.

Olağan ardışık düzen kaydetme/çalıştırma komutlarını veya Console'un Gelişmiş JSON düzenleyicisini kullanın. Kaydetme işlemi hedefi ve argümanları korur. Sahibi değiştirmek; mantıksal tanımı, kimliği veya geçmişi değiştirmeden doğrulanan fiziksel kurulumu değiştirebilir; farklı bir üretici seçmek ise açıkça gözden geçirilmiş bir güncelleme gerektirir. Çalıştırma ayrıntıları deneme başına artefakt, kurulu ağaç, çalıştırılabilir dosya, hedef, yerel sahip yaşam süresi, işlem kimliği ve ortam parmak izini gösterir. Ortam değerleri bu kanıta kopyalanmaz.

Sürüm adımı `PATH`, `NODE_OPTIONS` veya `NODE_PATH` değişkenlerini ayarlayamaz. Doğrulanan uygulama yalnızca kaynağa yönelik Node seçeneklerini sağlar. Devralınan veya bildirilen `LD_*` ve `DYLD_*` yükleyici denetimleri reddedilir; Linux kütüphane yolları yalnızca doğrulanan kapanıştan türetilir. `cwd` mutlak bir fiziksel dizin olmalıdır ve uygulama çıktısı değişmez kurulumun dışına aittir.

## İnceleme ve yetki {#review-and-authority}

Her genel ardışık düzen yöntemi `admin` yetkisi gerektirir. Çağrı, geçerli hesap rolü de dahil olmak üzere insan oturumunu yeniden doğrular. Hassas değişiklikler yürürlüğe girmeden önce bir denetim niyeti (audit intent) yazmalıdır; başarısız bir denetim yazımı işlemi reddeder. Yalnızca sahibin erişebildiği Unix soketi, işletim sistemi tarafından yetkilendirilmiş bir yönetim arayüzü olmayı sürdürür.

Çalıştırma incelemesi kaynağı, hedef adını ve kimliğini, çalışma dizinini, bağımlılıkları, yeniden denemeleri, koşulu ve ortamı gösterir. Kabul etmeden önce her adımı genişletin.

Tanım bir SHA-256 `revision` taşır. Console, inceleme için görüntülenen revizyonu gönderir; CLI ise kabulden hemen önce seçili tanımı getirir. Doğrudan RPC ve MCP çağıranları hem yürütme hem de güncellemeler için `expectedRevision` sağlamalıdır. Kaynak, hedefler, ortam veya diğer saklanan tanım alanları değiştiyse kabul işlemi bir çalıştırma eklenmeden önce başarısız olur. Bu, ayrı bir çok kişili onay iş akışı değil, iyimser eşzamanlılık denetimidir.

Adım bazlı geçmiş; kabul edilen tanımın özetini, hedef kimliğini, aktörü, denemeleri, zamanlamayı, sonucu ve sınırlandırılmış stdout/stderr çıktılarını kaydeder. Yeni kabuller, adım sınırı kurtarması için serileştirilmiş tanımı özel olarak saklar. Rastgele çalışma dizinlerini arşivlemez veya bilinmeyen dış etkileri çözümlemez.

## Mevcut entegrasyonları yükseltme {#upgrading-existing-integrations}

Ardışık düzen sözleşmesini yükseltirken kayıtlı tanımları ve çağıranlarını gözden geçirin:

- Adım adları; 1–80 harf, rakam, alt çizgi, nokta veya kısa çizgiden oluşan kararlı tanımlayıcılardır. Bir adımı yeniden adlandırırken bağımlılık başvurularını güncelleyin.
- Doğrudan RPC çağıranları tanımı getirir ve `revision` değerini `expectedRevision` olarak gönderir. Güncellemeden önce bu yanıtta `conditionalUpdates: true` olmasını zorunlu kılın; eski daemon'lar fazladan istek alanlarını yoksayar ve bir güncelleme önkoşulunu zorlayamaz. Yinelenen bir operatör, gözden geçirilen revizyonu sabitlemeli ve bir çakışmadan sonra operatör değişikliği gözden geçirene kadar gönderimi durdurmalıdır; daha yeni bir tanımı otomatik olarak kabul etmemelidir.
- Kaynak enterpolasyonunu veri parametreleriyle değiştirin ve desteklenmeyen tetikleyici tanımlayıcılarını kaldırın. Mevcut harici zamanlayıcılar manuel çalıştırmaları göndermeye devam edebilir.
- Sürüme bağlı yeni entegrasyonlar `kind: 'release'` ve bir üretici artefaktı kimliği kullanır. Fiziksel çalıştırılabilir dosyayı sahip çözer. Mutlak yolları veya oluşturulan `PATH` değerlerini karşılaştıran mevcut kabuk tanımları, ayrı olarak gözden geçirilmiş bir çağıran ve açık bir koşullu tanım güncellemesi gerektirir; bu çerçeve sözleşmesi bunları otomatik olarak yeniden yazmaz.

Yinelenen gönderimi etkinleştirmeden önce güncellenmiş tanımları doğrulayın. Bir tanımı yeniden kaydetmek, dağıtım veya yayınlama adımlarını yürütmekten ayrıdır.

Sabitlenmiş bir yinelenen uygulama, kabuk adımları tarafından başlatılan programları otomatik olarak sabitlemez. Tek seferlik giriş noktalarını uygulamayla birlikte paketleyin ve bu derlenmiş üyeler için bir sürüm hedefi kullanın. Değiştirilebilir veri dizinlerini ayrı tutun. Gönderici gözden geçirilmiş hedefi, argümanları, ortamı ve revizyonu zorunlu kılmalıdır. Başka bir üreticiye geçmek açık bir koşullu tanım güncellemesi gerektirir; değişmiş bir ardışık düzeni sessizce kabul etmemeli veya üretim çalıştırması sırasında bir geliştirme çalışma kopyasından yardımcı derlememelidir.

## İlerleme ve başarısızlık {#progress-and-failure}

Console; tekil adım durumlarını, geçen süreyi, deneme sayılarını, çıkış kodlarını ve çıktıyı gösterir. Ayrıntılar için bir çalıştırmayı açın; geçmiş tablosu her çalıştırmanın çıktısını indirmeden özetleri getirir. Başarısız bir yenileme eski veri olarak görüntülenir. Dar pencerelerde ayrıntılar tüm görünüm alanını kullanır ve uzun kod/çıktılar kendi kaydırma alanında kalır.

`omnitron pipeline cancel <run-id>` önce `cancelling` durumunu kaydeder, etkin işe sinyal gönderir ve sonlanıcı bir durum döndürmeden önce yürütücü sonlanmasını bekler. İptalden sonra bağımlı adımlar başlamaz. Bir daemon yeniden başlatması tamamlanmamış çalıştırmaları `interrupted` olarak işaretler; işlemleri asla otomatik olarak yeniden oynatmaz. Kesintiye uğramış bir çalıştırmayı yeniden denemeden önce dış etkileri inceleyin.

Sürüm denemeleri `prepared`, `started`, `completed` veya `unconfirmed` yürütme kanıtı tutar. Yürütme başladıysa ancak bağlaması veya kalıcı tamamlanması doğrulanamıyorsa deneme `unconfirmed` olur ve otomatik yeniden denemeler reddedilir. Kurtarma, tamamlanmış denemeleri korurken tamamlanmamış prepared/started denemeleri doğrulamasız (unconfirmed) olarak işaretler. Başlatma onayının eksik olması hiçbir etkinin gerçekleşmediğini kanıtlamaz. Yeniden açıkça çalıştırmadan önce etkileri inceleyin. Sahip kanıtı bir gözlemdir; bir işletim sistemi işlem kiralaması veya tam olarak bir kez yürütme garantisi değildir.

Yerel işlem grupları ve Xec SSH kanalları iptale katılır. Uzak bir işlemi kasıtlı olarak ayıran bir komut, SSH kanalından daha uzun yaşayabilir; kanalın kapanması her uzak yan etkinin durduğunun kanıtı değildir. Uzun ömürlü hizmetler için yönetilen Omnitron işlerini veya açıkça geri alınabilir bir playbook kullanın.

## SSH sahipliği ve belirsiz etkiler {#ssh-ownership-and-uncertain-effects}

Omnitron; yetkilendirme, güvenilir düğüm kimlikleri, kalıcı işlem durumu, denetim ve sunuma sahiptir. Xec ise SSH kimlik doğrulaması, ana bilgisayar doğrulaması, bağlantı yeniden kullanımı, kanallar, SFTP, yönlendirme ve iptale sahiptir. Uygulamalar, aktarım kütüphanesini içe aktarmak veya paralel bir bağlantı havuzu eklemek yerine Xec API'sini ve genel türlerini kullanmalıdır.

Xec 0.12, `outcome-unknown` durumunu bilinen bir komut başarısızlığından ayırır: gönderimden sonra bir yanıtın kaybolması bir işlemin çalışıp çalışmadığını kanıtlamaz. Yürütme sınırı otomatik yeniden oynatmayı reddeder ve `recoverable: false` bilgisini sunar. Açık bir yeniden denemeden önce uzak etkiyi inceleyin veya bir işlem makbuzunu uzlaştırın. SFTP kesintisi kısmi bir hedef bırakabilir; yükleme/indirme yardımcıları atomik dağıtım işlemleri değildir. Omnitron'un kalıcı işlem modeli bu ayrımı hem CLI hem de Console üzerinden korumalıdır.

[Sürüm kontrol listesi](./release-readiness.md), bu doğrulanmış kaynak adayını kurulu filo davranışından ayırır. Bağımlılık yayınlama ve eşgüdümlü etkinleştirme ayrı adımlar olarak kalır. Mevcut uygulamaların doğrudan bir SSH aktarım bağımlılığına ihtiyacı yoktur.

## Kaynak sınırları {#resource-bounds}

| Kaynak | Sınır |
| --- | --- |
| Tanım başına adım | 32 |
| Daemon başına etkin çalıştırma | 8 |
| Çalıştırma başına eşzamanlı adım | 4 |
| Adım başına kaynak | 128 KiB |
| Parametreler | 64 skaler JSON değeri, toplam 16 KiB |
| Saklanan stdout/stderr | Akış ve adım başına 32 KiB |
| Geçmiş isteği | En fazla 200 özet |

Çıktı kalıcılığı hız sınırlamasına tabi tutulur ve beklenir; sınırsız veritabanı yazımları başlatmak yerine geri basınç (backpressure) uygular. Xec'in SSH akışı yazılabilir geri basınca uyar ve ikinci bir sınırsız yakalamadan kaçınır. Geçmiş, kırpılmayı açıkça bildirir. Bilinen parametre/kimlik bilgisi değerleri ve özel anahtar blokları sansürlenir; sansürleme en iyi çaba esasına dayanır ve gizli dizi yalıtımının yerini tutmaz.

Daemon, mevcut Titan metrik yolu aracılığıyla sınırlandırılmış etiketli çalıştırma sayaçlarını ve süre histogramlarını sunar. Kod, kullanıcı parametreleri ve çalıştırma kimlikleri metrik etiketi değildir. Sinyalleri sorgulamak için [Gözlemlenebilirlik](./observability.md) belgesine ve etkin izinler için [Console erişimi](./access.md) belgesine bakın.
