---
id: "tr/omnitron/automation"
slug: "/tr/docs/omnitron/automation"
title: "Xec otomasyonu"
description: "Console ve CLI aracılığıyla sınırlandırılmış Xec pipeline'larını oluşturun, gözden geçirin, çalıştırın ve inceleyin."
locale: "tr"
canonicalId: "omnitron/automation"
canonicalSha256: "78ded28e7c82ea8e"
---

# Xec otomasyonu {#xec-automation}

Bir otomasyon oluşturmak, kaynağını ve hedeflerini gözden geçirmek, parametrelerle çalıştırmak ve her adımı incelemek için Console'da **Pipelines** bölümünü kullanın. Tanımlar daemon'a aittir. 0.4.13 sürümünden itibaren bir proje veya stack seçildiğinde, sürüm (release) veya dağıtım (deployment) adımları o projeyi ya da stack'i hedefleyen tanımlar gösterilir. Çalıştırmalar, kabul anında yakalanan hedefleri kullanır. Omnitron çalışma alanı, yalnızca kabuk (shell) tabanlı tanımları ve kayıtlı hedefi olmayan eski çalıştırmaları içerir. Backend her işlemde operatör yetkilendirmesini denetler. CLI aynı `OmnitronPipelines` servisini çağırır. Omnitron yetkilendirme, kalıcı çalıştırma durumu ve sunum katmanından; `@xec-sh/ops` yürütme grafı, yeniden denemeler ve iptal işlemlerinden; `@xec-sh/core` ise yerel ve SSH süreç yürütmesinden sorumludur.

Bu yürütücü güvenilir yöneticiler içindir. Ayrı bir alt süreç (child process), bir betiğin daemon'ın JavaScript olay döngüsünü (event loop) bloke etmesini önler; ancak dosya sistemi, ağ veya işletim sistemi ayrıcalıklarını **izole etmez (sandbox)**. Güvenilmeyen bir ajana yerel daemon soketini veya bu yürütücüyü vermeyin. Bkz. [ajan entegrasyon tasarımı](./agents.md).

Omnitron 0.4.15'te Console bağımlılık düzenleyicisi, klavyeyi kullanarak pipeline adımlarını birbirine bağlamanıza ve öncül adımlarını gözden geçirmenize olanak tanır. CLI'ın okuduğu aynı `dependsOn` kenarlarını kaydeder ve sunucu, graf kaydedilmeden önce onu doğrular. Ek iş akışı işlemleri ve kalıcı beklemeler için kabul kriterleri [iş akışı çalışma zamanı sözleşmesinde](./workflow-runtime.md) yer alır.

Disk alanı olayları, eşik değerler, yerel bildirimler ve bir görevi Studio üyesine devretmek için **Flows** bölümünü açın. Bir akış, inceleme talep edebilir veya halihazırda onaylanmış, yalnızca sürüm (release-only) odaklı bir pipeline'ı başlatabilir. [Olay akışları](./flows.md)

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

Diğer özelleşmiş pipeline komutları arasında yedek doğrulama ve geçiş kurtarma yeterliliği (migration recovery qualification) için `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` ve `omnitron pipeline qualify-recovery <verifier> <input>` yer alır.

`parameters.json`, örneğin `{"label":"candidate"}` gibi bir JSON nesnesi içerir. Gizli parametre dosyalarını sürüm kontrolünün dışında tutun. Parametre değerleri veri olarak taşınır ve çalıştırma geçmişinde `[provided]` olarak gösterilir. Bu durum, bir gizli bilginin kasıtlı olarak yazdırılmasını veya kopyalanmasını güvenli hale getirmez.

Her pipeline komutu genel `--json` bayrağını veya `OMNITRON_OUTPUT=json` ortam değişkenini destekler. Başarılı istekler stdout'a tek bir `{ok: true, data: ...}` nesnesi yazar; başarısız istekler ise stderr'e `{ok: false, error: ...}` yazar. Başarısız, iptal edilmiş veya kesintiye uğramış bir çalıştırma için yapılan durum sorgusu yine de ilgili kaydı döndürür ve 1 çıkış koduyla sonlanır.

Mevcut bir otomasyonu kimliğini veya çalıştırma geçmişini değiştirmeden güncellemek için önce `omnitron --json pipeline list` çıktısındaki tanımını ve `revision` değerini inceleyin, ardından şunu çalıştırın:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

Güncelleme işlemi, bu revizyonu bir veritabanı işlemi (transaction) içinde karşılaştırır. Başka bir düzenleyici tanımı değiştirmişse, kaydetme işlemi diğer çalışmanın üzerine yazmadan başarısız olur. Console, düzenleyici açıldığında yüklenen revizyonu gönderir ve bir çakışma durumunda taslağınızı korur. Tekrar kaydetmeden önce güncel tanımı yeniden açın ve her iki düzenlemeyi uzlaştırın. İsimler belirsiz olduğunda ID kullanmayı tercih edin.

## Kalıcı istekler {#durable-requests}

**Omnitron 0.4.13 itibarıyla kullanılabilir.**
Bu komutları kullanmadan önce denetleyiciyi (controller) ve istemcilerini birlikte güncelleyin.
Yeni istemciler `prepareRun` ve `startRun` uç noktalarını gerektirir; eski bir daemon'ın idempotent olmayan yürütme uç noktasına sessizce geri dönüş yapmazlar.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

Kaydedilmiş bir isteği kabul etmek için `omnitron pipeline start` komutunu kullanın. Gönderimden önce UUID'yi oluşturun ve saklayın. Hazırlık aşaması, tanım revizyonuna ve parametrelerine yönelik gizli anahtarlı bir taahhüde (private keyed commitment) bağlı tek bir isteği `awaiting-review` durumunda kaydeder. Hiçbir komut çalıştırmaz ve hiçbir worker'ı meşgul etmez. Bu kayıttan `review.digest` değerini okuyun, tanımı gözden geçirin, ardından aynı ID'yi bu özet (digest) ve aynı parametrelerle başlatın. Parametre değerleri tekrar sağlanır; kabul kaydına kopyalanmazlar. Başka bir yönetici isteği onaylayabilir; makbuz (receipt), `triggeredBy` ile `startedBy` alanlarını birbirinden ayırır.

Console da aynı sırayı izler: **Run → Prepare request → Run automation**.
İletişim kutusunu kapatmak bekleyen isteği geçmişte saklar. **Review request** ile yeniden açabilir veya işi başlatmadan iptal edebilirsiniz. MCP aynı `pipeline.prepare`, `pipeline.start` ve `pipeline.status` işlemlerini sunar. Bunlar güvenilmeyen ajanlar için bir sandbox değil, yönetici araçları olmaya devam eder.

Koşullu bir veritabanı güncellemesi bir isteği yalnızca bir kez sahiplenir. Yanıt kaybolursa, ilgili ID'yi sorgulayın veya `start` komutunu aynı özet ve parametrelerle tekrarlayın. Tamamlanmış bir makbuz, daemon yeniden başlatıldıktan sonra da kurtarılabilir durumda kalır. Bir isteğin başka bir pipeline, revizyon veya parametre kümesiyle tekrarlanması reddedilir. Düzenlenmiş bir tanım, henüz başlatılmamış bir incelemeyi geçersiz kılar; yeni tanım için yeni bir istek hazırlayın.

Kayıtlı sürüm projeleri, daemon'ın sekiz çalıştırmalık sınırı içinde iki çalıştırmalık bir limite sahiptir. Kapsamsız (unscoped) kabuk ve TypeScript pipeline'ları ayrı bir iki çalıştırmalık bütçeyi paylaşır. Bekleyen bir inceleme slot tutmaz, bu nedenle başka bir proje bağımsız olarak tamamlanabilir. Kapasite reddi, özgün isteği inceleme bekliyor durumunda bırakır; yedek bir komut oluşturmaz veya sınırsız bir görevi sessizce kuyruğa almaz.

## Kesintiye uğramış bir grafı sürdürme {#continue-an-interrupted-graph}

Omnitron, kabul edilen tanımın birebir aynı halini gizli olarak saklar. Düzenlenebilir otomasyonu değiştirmek mevcut bir çalıştırmayı etkilemez. Bir kesintinin ardından:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile` alıcı kanıtlarını inceler; `omnitron pipeline resume` ise gözden geçirilmiş bir kontrol noktasını (checkpoint) sürdürür.
`recovery` alanı `completed`, `pending` ve `blocked` adımlarını listeler. Sürdürmeden önce güncel `digest` değerini okuyun. Doğrulanmış adımlar hiçbir zaman tekrar çalıştırılmaz. Kalıcı bir gönderim (dispatch) kaydı olmayan adımlar mevcut Xec grafında devam eder. Etkileri bilinmeyen ve başlatılmış kabuk, TypeScript ve derlenmiş girdi (compiled-entry) işlemleri sürdürmeyi engeller; güvensiz bir "başarılı saymaya zorla" (force success) işlemi yoktur. Uzlaştırma (reconciliation), alıcı tarafında salt okunurdur ve yalnızca yerel kanıtları günceller. Özgün parametreleri sağlayın; kaydedilmiş gizli taahhüt farklı değerleri reddeder. Aynı sürdürme (resume) işlemini tekrarlamak mevcut makbuzunu döndürür. Güncelliğini yitirmiş bir kontrol noktası reddedilir.

Console, çalıştırma ayrıntılarında **Inspect remote receipts** ve **Continue remaining steps** seçeneklerini sunar. MCP, aynı inceleme ve yetki denetimleriyle `pipeline.reconcile` ve `pipeline.resume` işlemlerini kullanır. Bu, JavaScript yığınlarının veya rastgele betiklerin yarıda kaldığı yerden sürdürülmesi değil, adım sınırı (step-boundary) kurtarmasıdır. Tanım geçmişi keyfi bir çalışma dizinini dondurmaz. Mühürlenmiş (sealed) sürüm adımları ayrı yük (payload) doğrulamalarını korur. Tekilleştirme (deduplication), sonlanmış geçmiş silindiğinde sona erer.

## Uzak bir dağıtımı uzlaştırma {#reconcile-a-remote-deployment}

Bir dağıtım adımı; sürüm denetimleri, kilitler ve düğüm (node) aktarımı dahil olmak üzere standart ProjectService stack yaşam döngüsünü çağırır. Bu adımı kaydetmeden önce normal stack iş akışından sürüm bildirim özetini (release manifest digest) ve bir koruma incelemesini (preservation review) edinin:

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

Her iki özet yer tutucusunu da gözden geçirilmiş değerlerle değiştirin. Hedef, uzak (remote) veya küme (cluster) stack'i olmalıdır. Kabuk, ortam değişkeni, çalışma dizini ve yeniden deneme geçersiz kılmaları (overrides) yasaktır: bu mekaniklerin sahibi yerel dağıtımdır (native deployment). Gelişmiş JSON düzenleyicisini veya `pipeline save` komutunu kullanın; görsel düzenleyici hedefi korur.

Gönderimden önce çalıştırma, beklenen düğüm/uygulama/artifakt kümesini kalıcı olarak kaydeder. Yanıtın kaybolmasının ardından uzlaştırma, beklenen her replikadan güncel **verified-launch** makbuzlarını okur. Üretici ve tüketici sürümlerini, bildirimi (manifest), artifaktı, kurulu dizin ağacı kanıtını ve canlı uygulama durumunu denetler. Eksik replikalar, değişmiş yerleşimler, değiştirilmiş yükler (payloads) ve erişilemeyen düğümler doğrulanmamış olarak kalır. Yalnızca seçilen sürüm ve diskteki dosyalar, çalışan bir dağıtımı doğrulayamaz.

Eşleşen bir gözlem `observed-target` dayanağına sahiptir: istenen sürüm artık çalışmaktadır, ancak bu durum başlatmaya hangi isteğin neden olduğunu veya keyfi iş etkilerinin (business effects) başarıyla gerçekleştiğini kanıtlamaz. Uzlaştırma hiçbir zaman yeniden dağıtım yapmaz. Tüm makbuzlar eşleştiğinde yeni kurtarma özetini (recovery digest) gözden geçirin ve bağımlı adımları sürdürün. İptal işlemi sonraki adımları durdurur ve halihazırda gönderilmiş yerel işlemin sonuçlanmasını bekler; dağıtımı geri almaz. Denetleyiciler arası giden kutusu gönderimi (cross-controller outbox dispatch), keyfi bağlayıcı uzlaştırması ve tam olarak bir kez (exactly-once) iş etkileri kapsam dışındadır.

## Adımlar ve hedefler {#steps-and-targets}

| Alan | Anlam |
| --- | --- |
| `name` | Benzersiz graf anahtarı; 1–80 harf, rakam, `_`, `.` veya `-` |
| `kind` | Varsayılan olarak `shell`; TypeScript için `xec`; sabitlenmiş derlenmiş girdi (pinned compiled entry) için `release`; gözden geçirilmiş uzak stack için `deploy`; sabitlenmiş bir derleme iş akışının 0. adımı olarak `build-issuer` (yeniden denemesi olmayan bağımlı yerel `xec` adımlarıyla devam eder) |
| `run` | Kabuk kaynağı veya TypeScript betiği; `release`/`deploy` adımları için bulunmaz |
| `target` | `release` için: proje, stack, uygulama, artifakt ve girdi; `deploy` için: proje, stack, sürüm ID'si, bildirim (manifest) ve koruma incelemesi |
| `args` | Yalnızca `release` adımı: sabit (literal) argüman dizeleri |
| `cwd` | Mevcut çalışma dizini; modül içe aktarmaları buna göre çözümlenir |
| `nodeId` | Kayıtlı düğüm ID'si; belirtilmemesi veya `local` yerel makineyi seçer |
| `dependsOn` | Önce tamamlanması gereken adımların adları |
| `timeout` | Milisaniye cinsinden adım zaman aşımı; varsayılan beş dakika, en fazla 24 saat |
| `retries` | Ek deneme sayısı, 0–5; yalnızca tekrarlanabilir işlemlerle kullanın |
| `env` | Açıkça tanımlanmış ortam değişkeni girdileri |
| `condition` | `params.enabled` veya `params.stage == 'test'` gibi küçük bir parametre ifadesi |

Bir Xec betiği `params`, yerel komutlar için `$` ve seçilen hedef için `$target` nesnelerini alır. TypeScript yerel bir alt süreçte çalışır; uzak bir düğüm seçmek bu yorumlayıcıyı düğüme taşımaz. Uzak komutlar için `$target` kullanın. Sunucu, SSH kimlik bilgilerini düğüm kaydından (node registry) ve kasadan (vault) çözümler ve güvenilir bir ana bilgisayar anahtarı (host key) gerektirir. Tarayıcı hiçbir zaman kimlik bilgilerini almaz.

Kabuk adımları parametreleri `OMNITRON_PARAMS` JSON'ı olarak alır. `{{parameter}}` kaynak ikamesi reddedilir. Desteklenmeyen koşullar ve cron/webhook tetikleyicileri sessizce yok sayılmak yerine reddedilir; bu sürüm yalnızca manuel tetikleyicileri destekler. Xec, herhangi bir adım yürütülmeden önce tüm bağımlılık grafını doğrular.

Xec Ops 0.11.4 ile birlikte Omnitron 0.3.5'ten itibaren SSH kabuk adımları, tanımlanmış ortam değişkenlerini ve `OMNITRON_PARAMS` değerini alır. Yerel geri çağırmalar (callbacks) denetleyici ortamını okumaya devam edebilir. Kimlik bilgilerini ve yolları bunlara sahip olan düğümde yapılandırın.

## Sabitlenmiş bir sürümü çalıştırma {#execute-a-pinned-release}

Bir işlemin kurulu bir uygulama sürümünün derlenmiş bir üyesini çalıştırması gerektiğinde `kind: 'release'` kullanın. Tanım, bir üretici yapıtını (artifact) ve pakete göreli bir giriş noktasını sabitler. Omnitron seçili kurulumu doğrular ve mevcut Xec yürütücüsü üzerinden yerleşik yürütme sahibinin Node sürümünü kullanır. Tanım, fiziksel bir kurulum yolu veya yorumlayıcı yolu içermez.

Kayıtlı derlenmiş başlatma girişinde çalışan bir çağırıcı, herkese açık çalışma zamanı API'si aracılığıyla üretici kimliğini edinebilir:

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

`artifact`, `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` ve `frameworkCommit` değerlerini kaydeder. İçe aktarılan bir yapıt üreticisini korur; çalıştırma ise seçilen tüketici sürümünü ayrı olarak kaydeder. Giriş noktası, aynı doğrulanmış kapanımın (closure) fiziksel olarak derlenmiş bir JavaScript üyesi olmalıdır. Argümanlar değişmez dizi öğeleridir; parametreler `OMNITRON_PARAMS` içinde JSON olarak kalır.

Boru hattını (pipeline) kabul etmeden önce olağan yığın yaşam döngüsü üzerinden sürümü hazırlayın ve seçin. Kabul aşaması, her denemeden önce kurulumu, kaynak kimliğini, seçili sürümü, bildirimi, ortamı ve yerel sahip bağlamasını yeniden denetler. Eksik bir yapıtı kurmaz veya hazırlamaz, altyapı sağlamaz, sürüm seçimini değiştirmez ya da uygulamayı başlatmaz. Bu sözleşme bağımsız sahipliğe sahip yerel yığınları destekler; uzak sürüm hedefleri reddedilir. Çalıştırma boyunca kabul edilen sahibi korur. Büyük kapanımlar için tekrarlanan tam doğrulama maliyetli olabilir.

Olağan boru hattı kaydetme/çalıştırma komutlarını veya Console'un Gelişmiş JSON düzenleyicisini kullanın. Kaydetme işlemi hedefi ve argümanları korur. Sahibi değiştirmek mantıksal tanımı, kimliği veya geçmişi değiştirmeden doğrulanmış fiziksel kurulumu değiştirebilir; farklı bir üretici seçmek için gözden geçirilmiş açık bir güncelleme gerekir. Çalıştırma ayrıntıları deneme bazında yapıtı, kurulu dizin ağacını, yürütülebilir dosyayı, hedefi, yerel sahip yaşam süresini, süreç kimliğini ve ortam parmak izini gösterir. Ortam değerleri bu kanıta kopyalanmaz.

Sürüm adımı `PATH`, `NODE_OPTIONS` veya `NODE_PATH` ayarlayamaz. Doğrulanmış uygulama yalnızca kaynaklara yönelik Node seçeneklerini kendisi sağlar. Devralınan veya bildirilen `LD_*` ve `DYLD_*` yükleyici denetimleri reddedilir; Linux kütüphane yolları yalnızca doğrulanmış kapanımdan türetilir. `cwd` mutlak bir fiziksel dizin olmalıdır ve uygulama çıktıları değişmez kurulumun dışında tutulmalıdır.

## Gözden geçirme ve yetki {#review-and-authority}

Her herkese açık boru hattı yöntemi `admin` yetkisi gerektirir. Çağrı, geçerli hesap rolü dahil olmak üzere insan oturumunu yeniden doğrular. Hassas değişiklikler yürürlüğe girmeden önce bir denetim amacı (audit intent) yazmalıdır; başarısız bir denetim yazımı işlemi reddeder. Yalnızca sahibe açık Unix soketi, işletim sistemi tarafından yetkilendirilmiş bir yönetim arayüzü olarak kalır.

Çalıştırma incelemesi kaynağı, hedef adını ve kimliğini, çalışma dizinini, bağımlılıkları, yeniden denemeleri, koşulu ve ortamı gösterir. Kabul etmeden önce her adımı genişleterek inceleyin.

Tanım bir SHA-256 `revision` taşır. Console, inceleme için görüntülenen revizyonu gönderir; CLI, kabulden hemen önce seçili tanımı getirir. Doğrudan RPC ve MCP çağırıcıları hem yürütme hem de güncellemeler için `expectedRevision` sağlamalıdır. Kaynak, hedefler, ortam veya diğer saklanan tanım alanları değiştiyse, bir çalıştırma eklenmeden önce kabul başarısız olur. Bu iyimser eşzamanlılık denetimidir (optimistic concurrency control), ayrı bir çok kişili onay iş akışı değildir.

Adım bazlı geçmiş, kabul edilen tanımın özetini (digest), hedef kimliğini, aktörü, denemeleri, zamanlamayı, sonucu ve sınırlandırılmış stdout/stderr çıktılarını kaydeder. Yeni kabuller, adım sınırı kurtarması için serileştirilmiş tanımı gizli olarak saklar. Rastgele çalışma dizinlerini arşivlemez veya bilinmeyen dış etkileri çözümlemezler.

## Mevcut entegrasyonları yükseltme {#upgrading-existing-integrations}

Boru hattı sözleşmesini yükseltirken kayıtlı tanımları ve çağırıcılarını gözden geçirin:

- Adım adları 1–80 harf, rakam, alt çizgi, nokta veya kısa çizgiden oluşan kararlı tanımlayıcılardır. Bir adımı yeniden adlandırırken bağımlılık referanslarını güncelleyin.
- Doğrudan RPC çağırıcıları tanımı getirir ve `revision` değerini `expectedRevision` olarak gönderir. Güncellemeden önce, o yanıtta `conditionalUpdates: true` olmasını zorunlu kılın; eski arka plan servisleri (daemon) ek istek alanlarını yok sayar ve güncelleme ön koşulunu uygulayamaz. Yinelenen bir operatör, gözden geçirilmiş revizyonu sabitlemeli ve bir çakışma sonrasında operatör değişikliği inceleyene kadar görev göndermeyi durdurmalıdır; daha yeni bir tanımı otomatik olarak kabul etmemelidir.
- Kaynak içi değer yerleştirmeyi (interpolation) veri parametreleriyle değiştirin ve desteklenmeyen tetikleyici tanımlayıcılarını kaldırın. Mevcut harici zamanlayıcılar manuel çalıştırmalar göndermeye devam edebilir.
- Sürüme bağlı yeni entegrasyonlar `kind: 'release'` ve bir üretici yapıt kimliği kullanır. Fiziksel yürütülebilir dosyayı sahip çözer. Mutlak yolları veya oluşturulan `PATH` değerlerini karşılaştıran mevcut kabuk tanımları, ayrıca gözden geçirilmiş bir çağırıcı ve açık bir koşullu tanım güncellemesi gerektirir; bu çerçeve sözleşmesi bunları otomatik olarak yeniden yazmaz.

Yinelenen görev gönderimini etkinleştirmeden önce güncellenen tanımları doğrulayın. Bir tanımı yeniden kaydetmek, dağıtım veya yayınlama adımlarını yürütmekten ayrıdır.

Sabitlenmiş yinelenen bir uygulama, kabuk adımları tarafından başlatılan programları otomatik olarak sabitlemez. Tek seferlik giriş noktalarını uygulamayla birlikte paketleyin ve bu derlenmiş üyeler için bir sürüm hedefi kullanın. Değiştirilebilir veri dizinlerini ayrı tutun. Gönderici (dispatcher), gözden geçirilmiş hedefi, argümanları, ortamı ve revizyonu zorunlu kılmalıdır. Başka bir üreticiye geçmek için açık bir koşullu tanım güncellemesi gerekir; üretim çalıştırması sırasında değişmiş bir boru hattını sessizce kabul etmemeli veya bir geliştirme kopyasından yardımcı program derlememelidir.

## İlerleme ve başarısızlık {#progress-and-failure}

Console ayrı ayrı adım durumlarını, geçen süreyi, deneme sayılarını, çıkış kodlarını ve çıktıyı gösterir. Ayrıntılar için bir çalıştırmayı açın; geçmiş tablosu her çalıştırmanın çıktısını indirmeden özetleri getirir. Başarısız bir yenileme eski (stale) veri olarak gösterilir. Dar pencerelerde ayrıntılar tam görünüm alanını kullanır ve uzun kod/çıktılar kendi kaydırma alanı içinde kalır.

`omnitron pipeline cancel <run-id>` önce `cancelling` durumunu kaydeder, aktif işe sinyal gönderir ve son bir durum döndürmeden önce yürütücünün sonlanmasını bekler. İptalden sonra bağımlı adımlar başlatılmaz. Arka plan servisinin yeniden başlatılması tamamlanmamış çalıştırmaları `interrupted` olarak işaretler; işlemleri asla otomatik olarak yeniden oynatmaz. Kesintiye uğramış bir çalıştırmayı yeniden denemeden önce dış etkileri inceleyin.

Sürüm denemeleri `prepared`, `started`, `completed` veya `unconfirmed` yürütme kanıtlarını saklar. Yürütme başladıysa ancak bağlaması veya kalıcı tamamlanması doğrulanamıyorsa, deneme `unconfirmed` olur ve otomatik yeniden denemeler reddedilir. Kurtarma işlemi, tamamlanmış denemeleri korurken tamamlanmamış prepared/started denemelerini doğrulanmamış olarak işaretler. Başlatma onayının eksik olması hiçbir etki oluşmadığını kanıtlamaz. Açıkça yeniden çalıştırmadan önce etkileri inceleyin. Sahip kanıtı bir gözlemdir; işletim sistemi süreç kiralaması (process lease) veya tam olarak bir kez yürütme (exactly-once) garantisi değildir.

Yerel süreç grupları ve Xec SSH kanalları iptale katılır. Uzak bir süreci kasıtlı olarak ayıran (detach) bir komut, SSH kanalından daha uzun yaşayabilir; kanalın kapanması her uzak yan etkinin durduğunun kanıtı değildir. Uzun ömürlü servisler için yönetilen Omnitron işlerini veya açıkça geri alınabilir bir playbook kullanın.

## SSH sahipliği ve belirsiz etkiler {#ssh-ownership-and-uncertain-effects}

Omnitron yetkilendirme, güvenilir düğüm kimlikleri, kalıcı işlem durumu, denetim ve sunumdan sorumludur. Xec ise SSH kimlik doğrulaması, ana bilgisayar doğrulaması, bağlantı yeniden kullanımı, kanallar, SFTP, yönlendirme ve iptalden sorumludur. Uygulamalar, aktarım kütüphanesini doğrudan içe aktarmak veya paralel bir bağlantı havuzu eklemek yerine Xec API'sini ve herkese açık türlerini kullanmalıdır.

Xec 0.12, `outcome-unknown` durumunu bilinen bir komut hatasından ayırır: görev gönderildikten sonra yanıtın kaybolması bir işlemin çalışıp çalışmadığını kanıtlamaz. Yürütme sınırı otomatik yeniden oynatmayı reddeder ve `recoverable: false` döndürür. Açık bir yeniden denemeden önce uzak etkiyi inceleyin veya bir işlem makbuzunu uzlaştırın. SFTP kesintisi hedefte kısmi bir dosya bırakabilir; yükleme/indirme yardımcıları atomik dağıtım işlemleri değildir. Omnitron'un kalıcı işlem modeli bu ayrımı hem CLI hem de Console üzerinden korumalıdır.

[Sürüm kontrol listesi](./release-readiness.md), bu doğrulanmış kaynak adayını kurulu filo davranışından ayırır. Bağımlılık yayınlama ve koordineli etkinleştirme ayrı adımlar olarak kalır. Mevcut uygulamaların doğrudan bir SSH aktarım bağımlılığına ihtiyacı yoktur.

## Kaynak sınırları {#resource-bounds}

| Kaynak | Sınır |
| --- | --- |
| Tanım başına adım sayısı | 32 |
| Arka plan servisi (daemon) başına etkin çalıştırma | 8 |
| Çalıştırma başına eşzamanlı adım | 4 |
| Adım başına kaynak | 128 KiB |
| Parametreler | 64 skaler JSON değeri, toplam 16 KiB |
| Saklanan stdout/stderr | Akış ve adım başına 32 KiB |
| Geçmiş isteği | En fazla 200 özet |

Çıktı kalıcılığı hız sınırlamasına tabi tutulur ve beklenir; böylece sınırsız veritabanı yazmaları başlatmak yerine geri basınç (backpressure) uygulanır. Xec'in SSH akışı yazılabilir geri basıncına uyar ve ikinci bir sınırsız yakalamadan kaçınır. Geçmiş, kırpmayı (truncation) açıkça bildirir. Bilinen parametre/kimlik bilgisi değerleri ve özel anahtar blokları sansürlenir; sansürleme en iyi çaba esasına dayanır ve gizli veri izolasyonunun yerini tutmaz.

Arka plan servisi, mevcut Titan metrik yolu üzerinden sınırlı etiketli çalıştırma sayaçlarını ve süre histogramlarını dışa sunar. Kod, kullanıcı parametreleri ve çalıştırma kimlikleri metrik etiketi değildir. Sinyalleri sorgulamak için [Gözlemlenebilirlik](./observability.md) ve geçerli izinler için [Console erişimi](./access.md) belgelerine bakın.
