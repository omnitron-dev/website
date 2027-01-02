---
id: "tr/omnitron/automation"
slug: "/tr/docs/omnitron/automation"
title: "Xec otomasyonu"
description: "Sınırlandırılmış Xec pipeline'larını Console ve CLI üzerinden oluşturun, gözden geçirin, çalıştırın ve inceleyin."
locale: "tr"
canonicalId: "omnitron/automation"
canonicalSha256: "680332c5fa682141"
---

# Xec otomasyonu {#xec-automation}

Bir otomasyon oluşturmak, kaynağını ve hedeflerini gözden geçirmek, parametrelerle çalıştırmak ve her adımı incelemek için Console'daki **Pipelines** bölümünü kullanın. Tanımlar daemon'a aittir. 0.4.13 sürümünden itibaren bir proje veya yığın (stack) seçildiğinde, sürüm (release) ya da dağıtım (deployment) adımları o projeyi veya yığını hedefleyen tanımlar gösterilir. Çalıştırmalar, kabul (admission) anında yakalanan hedefleri kullanır. Omnitron çalışma alanı, yalnızca kabuk (shell) tabanlı tanımları ve kayıtlı hedefi olmayan eski çalıştırmaları da içerir. Arka uç, her işlemde operatör yetkilendirmesini denetler. CLI da aynı `OmnitronPipelines` servisini çağırır. Omnitron yetkilendirmeyi, kalıcı çalıştırma durumunu ve sunumu yönetir; `@xec-sh/ops` yürütme grafını, yeniden denemeleri ve iptali yönetir; `@xec-sh/core` ise yerel ve SSH süreç yürütmesini üstlenir.

Bu yürütücü güvenilir yöneticiler içindir. Ayrı bir alt süreç (child process), bir betiğin daemon'ın JavaScript olay döngüsünü bloke etmesini engeller; ancak dosya sistemini, ağı veya işletim sistemi ayrıcalıklarını **izole etmez** (sandbox uygulamaz). Güvenilmeyen bir ajana yerel daemon soketini veya bu yürütücüyü vermeyin. Bkz. [ajan entegrasyon tasarımı](./agents.md).

Omnitron 0.4.15'te Console bağımlılık düzenleyicisi, pipeline adımlarını birbirine bağlamanıza ve önceki adımları klavyeyle gözden geçirmenize olanak tanır. CLI'ın okuduğu aynı `dependsOn` kenarlarını kaydeder ve sunucu, graf kaydedilmeden önce onu doğrular. Ek iş akışı işlemleri ve kalıcı beklemeler için kabul kriterleri [iş akışı çalışma zamanı sözleşmesi](./workflow-runtime.md) belgesinde yer alır.

Disk alanı olayları, eşik değerleri, yerel bildirimler ve bir görevi Studio üyesine devretmek için **Flows** bölümünü açın. Bir akış, inceleme talep edebilir veya önceden onaylanmış yalnızca sürüm odaklı (release-only) bir pipeline'ı başlatabilir. [Olay akışları](./flows.md)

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
omnitron pipeline check inspect.json
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline show <pipeline-id>
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json [--shell-receipt [sha256]]
omnitron pipeline cancel <run-id>
```

Ek özelleştirilmiş pipeline komutları arasında yedek doğrulama ve geçiş kurtarma yeterliliği için `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` ve `omnitron pipeline qualify-recovery <verifier> <input>` yer alır.

`parameters.json` bir JSON nesnesi içerir; örneğin `{"label":"candidate"}`. Gizli parametre dosyalarını sürüm kontrolünün dışında tutun. Parametre değerleri veri olarak taşınır ve çalıştırma geçmişinde `[provided]` olarak gösterilir. Bu durum, bir gizli bilginin kasıtlı olarak ekrana yazdırılmasını veya kopyalanmasını güvenli hale getirmez.

Her pipeline komutu genel `--json` bayrağını veya `OMNITRON_OUTPUT=json` ortam değişkenini destekler. Başarılı istekler stdout'a tek bir `{ok: true, data: ...}` nesnesi yazar; başarısız istekler ise stderr'e `{ok: false, error: ...}` yazar. Başarısız olmuş, iptal edilmiş veya kesintiye uğramış bir çalıştırma için yapılan durum sorgusu yine de kaydını döndürür, ancak çıkış kodu 1 olur.

Mevcut bir otomasyonu kimliğini veya çalıştırma geçmişini değiştirmeden güncellemek için önce `omnitron --json pipeline list` çıktısındaki tanımını ve `revision` değerini gözden geçirin, ardından şunu çalıştırın:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Güncelleme işlemi, bu revizyonu bir veritabanı işlemi (transaction) içinde karşılaştırır. Başka bir düzenleyici tanımı değiştirdiyse, kaydetme işlemi onun çalışmasının üzerine yazmadan başarısız olur. Console, düzenleyici açıldığında yüklenen revizyonu gönderir ve çakışma durumunda taslağınızı korur. Tekrar kaydetmeden önce güncel tanımı yeniden açın ve her iki düzenlemeyi uzlaştırın. Adlar belirsiz olduğunda ID kullanmayı tercih edin.

## Kalıcı istekler {#durable-requests}

**Omnitron 0.4.13 itibarıyla kullanılabilir.**
Bu komutları kullanmadan önce denetleyiciyi (controller) ve istemcilerini birlikte güncelleyin.
Yeni istemciler `prepareRun` ve `startRun` uç noktalarını gerektirir; eski bir daemon'ın idempotent olmayan yürütme uç noktasına sessizce geri dönüş yapmazlar.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Kaydedilmiş bir isteği kabul etmek için `omnitron pipeline start` kullanın. Gönderimden önce UUID'yi üretip saklayın. Hazırlama adımı, tanım revizyonuna ve parametrelerine yönelik gizli anahtarlı bir taahhüde (commitment) bağlı olarak `awaiting-review` durumunda tek bir istek kaydeder. Hiçbir komut çalıştırmaz ve işçi (worker) işgal etmez. Bu kayıttan `review.digest` değerini okuyun, tanımı gözden geçirin, ardından aynı ID'yi bu özet (digest) ve aynı parametrelerle başlatın. Parametre değerleri tekrar sağlanır; kabul kaydına kopyalanmazlar. Başka bir yönetici bunu onaylayabilir; makbuz `triggeredBy` ile `startedBy` alanlarını birbirinden ayırır.

Console da aynı sırayı kullanır: **Çalıştır → İsteği hazırla → Otomasyonu çalıştır**. İletişim kutusunu kapatmak bekleyen isteği geçmişte saklar. İsteği **İsteği gözden geçir** ile yeniden açabilir veya işi başlatmadan iptal edebilirsiniz. MCP de aynı `pipeline.prepare`, `pipeline.start` ve `pipeline.status` işlemlerini sunar. Bunlar hâlâ yönetici araçlarıdır; güvenilmeyen ajanlar için bir yalıtım ortamı (sandbox) değildir.

Koşullu bir veritabanı güncellemesi bir isteği yalnızca bir kez sahiplenir. Yanıt kaybolursa ID'sini sorgulayın veya `start` komutunu aynı özet ve parametrelerle tekrarlayın. Tamamlanmış bir makbuz, daemon yeniden başlatıldıktan sonra da kurtarılabilir kalır. Bir isteğin başka bir pipeline, revizyon veya parametre kümesiyle tekrarlanması reddedilir. Düzenlenen bir tanım, henüz başlatılmamış bir incelemeyi geçersiz kılar; yeni tanım için yeni bir istek hazırlayın.

Kayıtlı sürüm projelerinin, daemon'ın sekiz çalıştırmalık sınırı içinde iki çalıştırmalık bir limiti vardır. Kapsam dışı (unscoped) kabuk ve TypeScript pipeline'ları ayrı bir iki çalıştırmalık kota paylaşır. Bekleyen bir inceleme slot tutmaz; böylece başka bir proje bağımsız olarak tamamlanabilir. Kapasite reddi, özgün isteği inceleme bekliyor durumunda bırakır; yedek bir komut oluşturmaz veya sınırsız bir görevi sessizce kuyruğa almaz.

## Kesintiye uğramış bir grafı sürdürme {#continue-an-interrupted-graph}

Omnitron kabul edilen tanımın birebir kopyasını gizli olarak saklar. Düzenlenebilir otomasyonu değiştirmek mevcut bir çalıştırmayı değiştirmez. Bir kesintiden sonra:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` alıcı kanıtlarını inceler; `omnitron pipeline resume` gözden geçirilmiş bir kontrol noktasını (checkpoint) sürdürür. `recovery` alanı `completed`, `pending` ve `blocked` adımlarını listeler. Sürdürmeden önce güncel `digest` değerini okuyun. Onaylanmış adımlar asla yeniden çalıştırılmaz. Kalıcı bir gönderim (dispatch) kaydı olmayan adımlar mevcut Xec grafında devam eder. Etkileri bilinmeyen başlatılmış kabuk, TypeScript ve derlenmiş girdi (compiled-entry) işlemleri devam etmeyi engeller; güvensiz bir “başarılı saymaya zorla” işlemi yoktur. Uzlaştırma alıcı tarafında salt okunurdur ve yalnızca yerel kanıtları günceller. Özgün parametreleri sağlayın; kaydedilmiş gizli taahhüt farklı değerleri reddeder. Aynı sürdürme işleminin tekrarlanması mevcut makbuzunu döndürür. Bayatlamış bir kontrol noktası reddedilir.

Console, çalıştırma ayrıntılarında **Uzak makbuzları incele** ve **Kalan adımlara devam et** seçeneklerini sunar. MCP, aynı inceleme ve yetki denetimleriyle `pipeline.reconcile` ve `pipeline.resume` işlemlerini kullanır. Bu, JavaScript yığınlarının veya keyfi betiklerin yarıda kaldığı yerden devam etmesi değil, adım sınırı kurtarmasıdır. Tanım geçmişi keyfi bir çalışma dizinini dondurmaz. Mühürlenmiş sürüm adımları kendi ayrı yük (payload) doğrulamalarını korur. Tekilleştirme (deduplication), sonlanmış geçmiş silindiğinde sona erer.

## Uzak bir dağıtımı uzlaştırma {#reconcile-a-remote-deployment}

Bir dağıtım adımı, sürüm denetimleri, kilitler ve düğüm aktarımı dahil olmak üzere normal ProjectService yığın yaşam döngüsünü çağırır. Bu adımı kaydetmeden önce normal yığın iş akışından sürüm bildirim özetini (release manifest digest) ve koruma incelemesini edinin:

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

Her iki özet yer tutucusunu da gözden geçirilmiş değerlerle değiştirin. Hedef, uzak bir yığın veya küme (cluster) yığını olmalıdır. Kabuk, ortam değişkeni, çalışma dizini ve yeniden deneme geçersiz kılmaları yasaktır: bu mekanikler yerel dağıtıma (native deployment) aittir. Gelişmiş JSON düzenleyicisini veya `pipeline save` komutunu kullanın; görsel düzenleyici hedefi korur.

Gönderimden önce çalıştırma, beklenen düğüm/uygulama/yapıt (artifact) kümesini kalıcı olarak kaydeder. Kaybolan bir yanıtın ardından uzlaştırma, beklenen her replikadan taze **verified-launch** makbuzlarını okur. Üretici ve tüketici sürümlerini, bildirimi (manifest), yapıtı, kurulu dizin ağacı kanıtlarını ve canlı uygulama durumunu denetler. Eksik replikalar, değişmiş yerleşimler, değiştirilmiş yükler ve erişilemeyen düğümler doğrulanmamış olarak kalır. Seçilen sürüm ve diskteki dosyalar tek başına çalışan bir dağıtımı doğrulayamaz.

Eşleşen bir gözlemin temeli `observed-target` olur: istenen sürüm artık çalışmaktadır; ancak bu durum başlatmayı hangi isteğin tetiklediğini veya keyfi iş etkilerinin başarılı olduğunu kanıtlamaz. Uzlaştırma asla yeniden dağıtım yapmaz. Tüm makbuzlar eşleştiğinde yeni kurtarma özetini gözden geçirin ve bağımlı adımları sürdürün. İptal işlemi sonraki adımları durdurur ve halihazırda gönderilmiş yerel bir işlemin sonuçlanmasını bekler; dağıtımı geri almaz. Denetleyiciler arası giden kutusu (outbox) gönderimi, keyfi bağlayıcı uzlaştırması ve tam olarak bir kez (exactly-once) iş etkileri kapsam dışındadır.

## Adımlar ve hedefler {#steps-and-targets}

| Alan | Anlamı |
| --- | --- |
| `name` | Benzersiz graf anahtarı; 1–80 arası harf, rakam, `_`, `.` veya `-` |
| `kind` | Varsayılan olarak `shell`; TypeScript için `xec`; sabitlenmiş derlenmiş girdi için `release`; gözden geçirilmiş uzak bir yığın için `deploy`; sabitlenmiş bir derleme iş akışının 0. adımı olarak `build-issuer` (ardından yeniden denemesiz bağımlı yerel `xec` adımları gelir) |
| `run` | Kabuk kaynağı veya TypeScript betiği; release/deploy adımlarında bulunmaz |
| `target` | Release: proje, yığın, uygulama, yapıt ve girdi; deploy: proje, yığın, sürüm ID'si, bildirim ve koruma incelemesi |
| `args` | Yalnızca release adımı: sabit argüman dizgileri |
| `cwd` | Mevcut çalışma dizini; modül içe aktarımları buna göre çözümlenir |
| `nodeId` | Kayıtlı düğüm ID'si; belirtilmezse veya `local` verilirse yerel makine seçilir |
| `dependsOn` | Önce tamamlanması gereken adımların adları |
| `timeout` | Milisaniye cinsinden adım zaman aşımı; varsayılan beş dakika, en fazla 24 saat |
| `retries` | Ek deneme sayısı, 0–5; yalnızca tekrarlanabilir işlemlerle kullanın |
| `env` | Açıkça tanımlanmış ortam değişkeni girdileri |
| `condition` | `params.enabled` veya `params.stage == 'test'` gibi küçük bir parametre ifadesi |

Bir Xec betiği `params`, yerel komutlar için `$` ve seçilen hedef için `$target` nesnelerini alır. TypeScript yerel bir alt süreçte çalışır; uzak bir düğüm seçmek bu yorumlayıcıyı o düğüme taşımaz. Uzak komutlar için `$target` kullanın. Sunucu, SSH kimlik bilgilerini düğüm kayıt defterinden ve kasadan (vault) çözer ve güvenilir bir ana bilgisayar anahtarı (host key) gerektirir. Tarayıcı asla kimlik bilgilerini almaz.

Kabuk adımları parametreleri `OMNITRON_PARAMS` JSON'u olarak alır. `{{parameter}}` kaynak ikamesi reddedilir. Desteklenmeyen koşullar ve cron/webhook tetikleyicileri sessizce yok sayılmak yerine reddedilir; bu sürüm yalnızca manuel tetikleyicileri destekler. Xec, herhangi bir adım çalıştırılmadan önce tüm bağımlılık grafını doğrular.

Xec Ops 0.11.4 ile birlikte Omnitron 0.3.5 sürümünden itibaren SSH kabuk adımları tanımlanmış ortam değişkenlerini ve `OMNITRON_PARAMS` değerini alır. Yerel geri çağrılar (callbacks) denetleyici ortamını okumaya devam edebilir. Kimlik bilgilerini ve yolları, bunların sahibi olan düğüm üzerinde yapılandırın.

## Sabitlenmiş bir sürümü çalıştırma {#execute-a-pinned-release}

Bir işlemin, kurulu bir uygulama sürümünün derlenmiş bir üyesini çalıştırması gerektiğinde `kind: 'release'` kullanın. Tanım, bir üretici artefaktını ve pakete göreli bir giriş noktasını sabitler. Omnitron seçili kurulumu doğrular ve mevcut Xec yürütücüsü aracılığıyla yerleşik yürütme sahibinin Node çalışma zamanını kullanır. Tanımda fiziksel kurulum yolu veya yorumlayıcı yolu yer almaz.

Kayıtlı derlenmiş başlatma giriş noktasında çalışan bir çağıran, herkese açık çalışma zamanı API'si üzerinden üretici kimliğini edinebilir:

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

`artifact` alanı `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` ve `frameworkCommit` bilgilerini kaydeder. İçe aktarılan bir artefakt kendi üreticisini korur; çalıştırma ise seçilen tüketici sürümünü ayrı olarak kaydeder. Giriş noktası, aynı doğrulanmış kapanımın fiziksel olarak derlenmiş bir JavaScript üyesi olmalıdır. Argümanlar düz dizi öğeleridir; parametreler ise `OMNITRON_PARAMS` içinde JSON olarak kalır.

İş hattını kabul etmeden önce sürümü olağan yığın yaşam döngüsü üzerinden hazırlayın ve seçin. Kabul aşaması, her denemeden önce kurulumu, kaynak kimliğini, seçili sürümü, bildirimi, ortamı ve yerel sahip bağlamasını yeniden denetler. Eksik bir artefaktı kurmaz veya hazırlamaz, altyapı sağlamaz, sürüm seçimini değiştirmez ya da uygulamayı başlatmaz. Bu sözleşme bağımsız sahipliğe sahip yerel yığınları destekler; uzak sürüm hedefleri reddedilir. Çalıştırma boyunca kabul edilen sahibi korur. Büyük kapanımlar için tekrarlanan tam doğrulama maliyetli olabilir.

Olağan iş hattı kaydetme/çalıştırma komutlarını veya Console'un Gelişmiş JSON düzenleyicisini kullanın. Kaydetme işlemi hedefi ve argümanları korur. Sahibi değiştirmek, mantıksal tanımı, kimliği veya geçmişi değiştirmeden doğrulanmış fiziksel kurulumu değiştirebilir; farklı bir üretici seçmek ise açıkça gözden geçirilmiş bir güncelleme gerektirir. Çalıştırma ayrıntıları deneme başına artefakt, kurulu ağaç, yürütülebilir dosya, hedef, yerel sahip ömrü, işlem kimliği ve ortam parmak izini gösterir. Ortam değerleri bu kanıta kopyalanmaz.

Sürüm adımı `PATH`, `NODE_OPTIONS` veya `NODE_PATH` ayarlayamaz. Doğrulanmış uygulama yalnızca kaynaklara yönelik kendi Node seçeneklerini sağlar. Devralınan veya bildirilen `LD_*` ve `DYLD_*` yükleyici denetimleri reddedilir; Linux kütüphane yolları yalnızca doğrulanmış kapanımdan türetilir. `cwd` mutlak bir fiziksel dizin olmalıdır ve uygulama çıktıları değişmez kurulumun dışına ait olmalıdır.

## Gözden geçirme ve yetki {#review-and-authority}

Her herkese açık iş hattı yöntemi `admin` yetkisi gerektirir. Çağrı sırasında geçerli hesap rolü dahil olmak üzere insan oturumu yeniden doğrulanır. Hassas değişiklikler yürürlüğe girmeden önce bir denetim niyeti (audit intent) yazmalıdır; başarısız bir denetim yazma işlemi operasyonu reddeder. Yalnızca sahibe açık Unix soketi, işletim sistemi tarafından yetkilendirilmiş bir yönetim arayüzü olmayı sürdürür.

Çalıştırma incelemesi kaynağı, hedef adını ve kimliğini, çalışma dizinini, bağımlılıkları, yeniden denemeleri, koşulu ve ortamı gösterir. Kabul etmeden önce her adımı genişletip inceleyin.

Tanım bir SHA-256 `revision` değeri taşır. Console, inceleme için görüntülenen revizyonu gönderir; CLI ise kabul işleminden hemen önce seçili tanımı getirir. Doğrudan RPC ve MCP çağıranları hem yürütme hem de güncellemeler için `expectedRevision` sağlamalıdır. Kaynak, hedefler, ortam veya diğer saklanan tanım alanları değişmişse kabul işlemi bir çalıştırma eklenmeden önce başarısız olur. Bu mekanizma ayrı bir çok kişili onay iş akışı değil, iyimser eşzamanlılık denetimidir.

Adım bazlı geçmiş, kabul edilen tanımın özetini, hedef kimliğini, aktörü, denemeleri, zamanlamayı, sonucu ve sınırlandırılmış stdout/stderr çıktılarını kaydeder. Yeni kabuller, adım sınırı kurtarma işlemleri için serileştirilmiş tanımı gizli olarak saklar. Rastgele çalışma dizinlerini arşivlemez veya bilinmeyen dış etkileri çözümlemez.

## Mevcut entegrasyonları yükseltme {#upgrading-existing-integrations}

İş hattı sözleşmesini yükseltirken kayıtlı tanımları ve çağıranlarını gözden geçirin:

- Adım adları 1–80 harf, rakam, alt çizgi, nokta veya tire içeren kararlı tanımlayıcılardır. Bir adımı yeniden adlandırırken bağımlılık referanslarını da güncelleyin.
- Doğrudan RPC çağıranları tanımı getirir ve `revision` değerini `expectedRevision` olarak gönderir. Güncellemeden önce bu yanıtta `conditionalUpdates: true` olmasını şart koşun; eski arka plan servisleri fazladan istek alanlarını yok sayar ve güncelleme ön koşulunu zorunlu kılamaz. Yinelenen bir operatör, gözden geçirilmiş revizyonu sabitlemeli ve bir çakışma sonrasında operatör değişikliği inceleyene kadar dağıtımı durdurmalıdır; daha yeni bir tanımı otomatik olarak kabul etmemelidir.
- Kaynak içi değer yerleştirmesini veri parametreleriyle değiştirin ve desteklenmeyen tetikleyici tanımlayıcılarını kaldırın. Mevcut harici zamanlayıcılar elle çalıştırmaları dağıtmaya devam edebilir.
- Sürüme bağlı yeni entegrasyonlar `kind: 'release'` ve bir üretici artefakt kimliği kullanır. Fiziksel yürütülebilir dosyayı sahip çözümler. Mutlak yolları veya oluşturulan `PATH` değerlerini karşılaştıran mevcut kabuk tanımları, ayrıca gözden geçirilmiş bir çağıran ve açık bir koşullu tanım güncellemesi gerektirir; bu çerçeve sözleşmesi bunları otomatik olarak yeniden yazmaz.

Yinelenen dağıtımı etkinleştirmeden önce güncellenmiş tanımları doğrulayın. Bir tanımı yeniden kaydetmek, dağıtım veya yayınlama adımlarını yürütmekten ayrı bir işlemdir.

Sabitlenmiş bir yinelenen uygulama, kabuk adımları tarafından başlatılan programları otomatik olarak sabitlemez. Tek seferlik giriş noktalarını uygulamayla birlikte paketleyin ve bu derlenmiş üyeler için bir sürüm hedefi kullanın. Değişebilir veri dizinlerini ayrı tutun. Dağıtıcı; gözden geçirilmiş hedefi, argümanları, ortamı ve revizyonu zorunlu kılmalıdır. Başka bir üreticiye geçmek açık bir koşullu tanım güncellemesi gerektirir; üretim çalıştırması sırasında değişmiş bir iş hattını sessizce kabul etmemeli veya bir geliştirme çalışma kopyasından yardımcı program derlememelidir.

## İlerleme ve başarısızlık {#progress-and-failure}

Console tekil adım durumlarını, geçen süreyi, deneme sayılarını, çıkış kodlarını ve çıktıyı gösterir. Ayrıntılar için bir çalıştırmayı açın; geçmiş tablosu her çalıştırmanın çıktısını indirmeden özetleri getirir. Başarısız bir yenileme eski veri olarak gösterilir. Dar pencerelerde ayrıntılar tüm görünüm alanını kullanır ve uzun kod/çıktılar kendi kaydırma alanı içinde kalır.

`omnitron pipeline cancel <run-id>` önce `cancelling` durumunu kaydeder, etkin işe sinyal gönderir ve `{ success, status?, unconfirmed? }` döndürmeden önce yürütücünün sonlanmasını bekler. İptal işlemi uzak yazmaları geri almaz veya ayrılmış bir uzak işlemin durduğunu kanıtlamaz; iptal sonrasında bağımlı adımlar başlatılmaz. İptal RPC yanıtı kaybolursa veya başarısız olursa, CLI ve Console otomatik olarak yeniden denemeden `getRunStatus` aracılığıyla özgün çalıştırmayı okuyarak uzlaşma sağlar (`pipeline cancel` çıktısı `{ runId, outcome: 'unconfirmed', observedStatus }` üretir ve `1` koduyla çıkar). `pipeline status` ile Console çalıştırma geçmişi/ayrıntıları, `cancelling`, `cancelled` ve `interrupted` durumundaki çalıştırmalarda operatörleri uzak işi doğrulamaları konusunda uyarır. Arka plan servisinin yeniden başlatılması tamamlanmamış çalıştırmaları `interrupted` olarak işaretler; işlemleri asla otomatik olarak yeniden oynatmaz. Kesintiye uğramış bir çalıştırmayı yeniden denemeden önce dış etkileri inceleyin.

Her uzak adım, dağıtımdan önce kalıcı olarak `remoteOutcome: 'unconfirmed'` kaydeder, belirsizlik veya başarısızlık durumunda yeniden denemeleri iptal eder ve yalnızca doğrulanmış bir çıkışta (`exitCode >= 0`, `xec` için `exitCode === 0`, iptal edilmemiş ve sinyal almamış) `remoteOutcome: 'completed'` durumuna geçer. `pipeline status` adım başına `· remote command <unconfirmed|completed>` yazdırır. Herhangi bir `remoteOutcome === 'unconfirmed'` adımı içeren çalıştırmalar, yayımlayıcı derlemelerinde `interrupted` durumunu zorunlu kılar, adım devam ettirme ve kurtarmayı (`completedStep`/`recoverableStep`) engeller ve CLI, Console (dağıtım etkinliğinde `Unconfirmed`), `preparationFromRun` ve `deploymentConfirmed` genelinde `releaseBuild` ile dağıtım onay makbuzlarını bekletir.

Sürüm denemeleri `prepared`, `started`, `completed` veya `unconfirmed` yürütme kanıtlarını saklar. Yürütme başladıysa ancak bağlaması veya kalıcı tamamlanması doğrulanamıyorsa deneme `unconfirmed` olur ve otomatik yeniden denemeler reddedilir. Kurtarma işlemi, tamamlanmış denemeleri korurken tamamlanmamış prepared/started denemelerini doğrulanmamış olarak işaretler. Başlatma onayının eksik olması hiçbir etkinin oluşmadığını kanıtlamaz. Açıkça yeniden çalıştırmadan önce etkileri inceleyin. Sahip kanıtı bir gözlemdir; işletim sistemi düzeyinde bir işlem kirası veya tam olarak bir kez yürütme garantisi değildir.

Yerel işlem grupları ve Xec SSH kanalları iptal sürecine katılır. Uzak bir işlemi kasıtlı olarak ayıran bir komut, SSH kanalından daha uzun süre yaşayabilir; kanalın kapanması tüm uzak yan etkilerin durduğunun kanıtı değildir. Uzun ömürlü servisler için yönetilen Omnitron işlerini veya açıkça geri alınabilir bir oyun kitabını kullanın.

## SSH sahipliği ve belirsiz etkiler {#ssh-ownership-and-uncertain-effects}

Yetkilendirme, güvenilir düğüm kimlikleri, kalıcı işlem durumu, denetim ve sunum Omnitron'a aittir. SSH kimlik doğrulaması, ana bilgisayar doğrulaması, bağlantı yeniden kullanımı, kanallar, SFTP, yönlendirme ve iptal işlemleri ise Xec'e aittir. Uygulamalar, aktarım kütüphanesini doğrudan içe aktarmak veya paralel bir bağlantı havuzu eklemek yerine Xec API'sini ve herkese açık türleri kullanmalıdır.

Xec 0.12, `outcome-unknown` durumunu bilinen bir komut başarısızlığından ayırır: dağıtım sonrasında yanıtın kaybolması bir işlemin çalışıp çalışmadığını kanıtlamaz. Yürütme sınırı otomatik yeniden oynatmayı reddeder ve `recoverable: false` değerini sunar. Açıkça yeniden denemeden önce uzak etkiyi inceleyin veya bir işlem makbuzunu uzlaştırın. SFTP kesintisi hedefte kısmi bir dosya bırakabilir; yükleme/indirme yardımcıları atomik dağıtım işlemleri değildir. Omnitron'un kalıcı işlem modeli bu ayrımı hem CLI hem de Console üzerinden korumalıdır.

[Sürüm kontrol listesi](./release-readiness.md), bu doğrulanmış kaynak adayını kurulu filo davranışından ayırır. Bağımlılık yayınlama ve koordineli etkinleştirme ayrı adımlar olarak kalır. Mevcut uygulamaların doğrudan bir SSH aktarım bağımlılığına ihtiyacı yoktur.

## Kaynak sınırları {#resource-bounds}

| Kaynak | Sınır |
| --- | --- |
| Tanım başına adım sayısı | 32 |
| Arka plan servisi başına etkin çalıştırma | 8 |
| Çalıştırma başına eşzamanlı adım | 4 |
| Adım başına kaynak boyutu | 128 KiB |
| Parametreler | 64 skaler JSON değeri, toplam 16 KiB |
| Saklanan stdout/stderr | Akış ve adım başına 32 KiB |
| Geçmiş isteği | En fazla 200 özet |

Çıktı kalıcılığı kısıtlanır ve beklenir; böylece sınırsız veritabanı yazımları başlatmak yerine geri basınç uygulanır. Xec'in SSH akışı yazılabilir geri basınca uyar ve ikinci bir sınırsız yakalamadan kaçınır. Geçmiş, kesintiyi açıkça bildirir. Bilinen parametre/kimlik bilgisi değerleri ve özel anahtar blokları sansürlenir; sansürleme en iyi çaba esasına dayanır ve gizli bilgi yalıtımının yerini almaz.

Arka plan servisi, mevcut Titan metrik yolu üzerinden sınırlı etiketli çalıştırma sayaçları ve süre histogramları sunar. Kod, kullanıcı parametreleri ve çalıştırma kimlikleri metrik etiketi değildir. Sinyalleri sorgulamak için [Gözlemlenebilirlik](./observability.md) ve etkin izinler için [Console erişimi](./access.md) belgelerine bakın.
