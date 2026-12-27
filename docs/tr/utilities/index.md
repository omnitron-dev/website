---
sidebar_position: 1
id: "tr/utilities/index"
slug: "/tr/docs/utilities"
title: "Genel Bakış"
description: "Promise'ler, kimlikler, olaylar, ikili veriler veya aranabilir bir bilgi tabanı için bir yardımcı araç seçin."
locale: "tr"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# Yardımcı Araçlar {#utilities}

Bu paketler ayrı ayrı kurulabilir ve Omnitron sürüm numarasını paylaşır. Uygulamanıza uygun olanı seçin.

| Görev | Paket | Sundukları |
| --- | --- | --- |
| Eşzamansız işleri koordine etme | [Common](./common.md) | Promise yardımcıları, sınırlı eşzamanlılık, tip belirteçleri (type predicates) ve veri yapıları |
| URL güvenli tanımlayıcı üretme | [Cuid](./cuid.md) | Çakışmaya dayanıklı dize (string) kimlikler |
| Süreç içinde olay iletme | [EventEmitter](./eventemitter.md) | Paralel, seri ve indirgeme (reduction) modlarına sahip dinleyiciler |
| Depolama veya aktarım için değer kodlama | [MessagePack](./msgpack.md) | Ek tipler için kayıtlı uzantılara sahip ikili serileştirme |
| Arama için kod tabanını dizinleme | [KB](./kb.md) | Kaynak çıkarımı, dizinleme ve sorgular |

## Nerelerde kullanılırlar {#where-theyre-used}

Titan Events, olay veri yolu (event bus) için EventEmitter kullanır. Netron'un paket serileştiricisi, ikili RPC için MessagePack kullanır. Omnitron CLI, `omnitron kb mcp` aracılığıyla ajanlara KB arama ve dizinleme işlevlerini sunar.

## Bağımsız kullanım {#standalone-use}

Bir Node.js projesinde bir değeri gidiş-dönüş (serileştirme/çözme) işleminden geçirmek için kodlayıcıyı (codec) kurun ve iki işlemini içe aktarın.

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

Paket yöneticisi, Common dahil olmak üzere kodlayıcının çalışma zamanı bağımlılıklarını kurar. [Paket dizini](../reference/packages.md), diğer platform paketlerini ve rollerini listeler.
