---
sidebar_position: 1
id: "pl/utilities/index"
slug: "/pl/docs/utilities"
title: "Przegląd"
description: "Wybierz narzędzie do obsługi obietnic (promises), identyfikatorów, zdarzeń, danych binarnych lub przeszukiwalnej bazy wiedzy."
locale: "pl"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# Narzędzia pomocnicze {#utilities}

Pakiety te można instalować niezależnie; wszystkie współdzielą numer wersji wydania Omnitron. Wybierz pakiet dopasowany do Twojej aplikacji.

| Zadanie | Pakiet | Co zapewnia |
| --- | --- | --- |
| Koordynacja pracy asynchronicznej | [Common](./common.md) | Funkcje pomocnicze dla Promise, ograniczona współbieżność, predykaty typów oraz struktury danych |
| Generowanie identyfikatora bezpiecznego dla URL | [Cuid](./cuid.md) | Odporne na kolizje identyfikatory tekstowe |
| Dostarczanie zdarzeń wewnątrz procesu | [EventEmitter](./eventemitter.md) | Nasłuchiwacze (listeners) z trybami równoległym, sekwencyjnym oraz redukcji |
| Kodowanie wartości do zapisu lub przesyłu | [MessagePack](./msgpack.md) | Serializacja binarna z rejestrowanymi rozszerzeniami dla dodatkowych typów |
| Indeksowanie bazy kodu na potrzeby wyszukiwania | [KB](./kb.md) | Ekstrakcja źródeł, indeksowanie i wykonywanie zapytań |

## Gdzie są używane {#where-theyre-used}

Titan Events wykorzystuje EventEmitter jako swoją szynę zdarzeń. Serializator pakietów Netron używa MessagePack do binarnego RPC. Omnitron CLI udostępnia agentom wyszukiwanie i indeksowanie KB za pomocą polecenia `omnitron kb mcp`.

## Samodzielne użycie {#standalone-use}

Aby wykonać pełny cykl serializacji i deserializacji wartości w projekcie Node.js, zainstaluj kodek i zaimportuj jego dwie operacje.

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

Menedżer pakietów zainstaluje zależności uruchomieniowe kodeka, w tym pakiet Common. [Spis pakietów](../reference/packages.md) zawiera listę pozostałych pakietów platformy i ich ról.
