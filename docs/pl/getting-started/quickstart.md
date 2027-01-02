---
sidebar_position: 2
id: "pl/getting-started/quickstart"
slug: "/pl/docs/getting-started/quickstart"
title: "Szybki start"
description: "Skompiluj usługę Titan, powiąż transport HTTP i wywołaj ją z typowanego klienta."
locale: "pl"
canonicalId: "getting-started/quickstart"
canonicalSha256: "0b42d063d8c813f4"
---

# Twoja pierwsza usługa {#your-first-service}

Uruchom na swoim laptopie dwa procesy Node. Jeden nasłuchuje na `127.0.0.1:3000`.
Drugi wywołuje `signals.read()` i powinien wypisać `{ status: 'online' }`.

Potrzebujesz **Node.js 22+**, npm oraz dwóch terminali. [Rejestr zezwala na publiczny odczyt](./package-registry.md#access).
Ten przykład działa bez bazy danych, Dockera ani supervisora.

## Przebieg wywołania {#inside-the-call}

Klient wysyła żądanie `POST` na `/netron/invoke`. Oba poniższe wywołania dotarły
do tego samego serwera. Przełącz wersje, aby porównać zarejestrowane odpowiedzi z SDK
0.4.49. Ta strona nie wysyła żadnych żądań na Twój komputer.

<RequestTrace hydrate="visible" locale="pl" />

Dla `signals@1.0.0` serwer zwraca HTTP 200, a klient rozwiązuje wywołanie do
`{ status: 'online' }`. Jeśli zamiast tego zażądasz `signals@2.0.0`, serwer
zwróci HTTP 404. Nazwa metody jest poprawna w obu wywołaniach. To wersja usługi
decyduje o tym, czy żądanie trafi do metody.

## 1. Utwórz projekt {#1-create-the-project}

```bash
mkdir signal-service
cd signal-service
npm init -y
npm pkg set type=module
npm config set registry=https://registry.omnitron.dev/ --location=project
npm install --save-exact @omnitron-dev/titan@0.4.49 @omnitron-dev/netron-browser@0.4.49
npm install -D --save-exact @typescript/typescript6@6.0.2 @types/node@26.6.6
mkdir src
```

Przechowuj `package-lock.json` razem z adresem URL rejestru projektu. W przypadku istniejącego
obszaru roboczego sprawdź [routing zakresów](./package-registry.md#project). Utwórz `tsconfig.json` w katalogu głównym projektu.

```json title="tsconfig.json"
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "rootDir": "src",
    "outDir": "dist",
    "strict": true,
    "skipLibCheck": true,
    "experimentalDecorators": true,
    "emitDecoratorMetadata": true,
    "useDefineForClassFields": false
  },
  "include": ["src/**/*.ts"]
}
```

Przypięty kompilator udostępnia `tsc6` i emituje metadane dekoratorów używane przez Titan.
Wbudowane w Node usuwanie typów TypeScript nie kompiluje tych dekoratorów.

## 2. Zadeklaruj usługę {#2-declare-the-service}

```typescript title="src/signals.service.ts"
import { Service, Public } from '@omnitron-dev/titan/decorators';

@Service('signals@1.0.0')
export class SignalsService {
  @Public()
  async read(): Promise<{ status: string }> {
    return { status: 'online' };
  }
}
```

`@Service` nadaje usłudze jej identyfikator sieciowy. `@Public()` wystawia
metodę dla wywołań RPC. Ten przykład nie ma uwierzytelniania i nie przyjmuje żadnych
argumentów; jest przeznaczony do uruchamiania lokalnie na Twoim komputerze.

## 3. Zarejestruj moduł i transport {#3-register-the-module-and-transport}

```typescript title="src/main.ts"
import { Application, Module } from '@omnitron-dev/titan';
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';
import { SignalsService } from './signals.service.js';

@Module({ providers: [SignalsService] })
class AppModule {}

const app = await Application.create(AppModule);
const netron = app.netron;
if (!netron) throw new Error('Netron is unavailable');

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api',
  options: { host: '127.0.0.1', port: 3000 },
});

await app.start();
console.log('Signals service ready at http://127.0.0.1:3000');
```

Zarejestruj transporty **przed** wywołaniem `app.start()`. Rejestracja zapisuje konfigurację
serwera; uruchomienie otwiera nasłuchiwanie i udostępnia instancje usług.
Aplikacja domyślnie instaluje procedury bezpiecznego zamykania (graceful shutdown).

Skompiluj i uruchom:

```bash
npm exec -- tsc6
node dist/main.js
```

Pozostaw ten terminal uruchomiony. Komunikat o gotowości pojawi się po zakończeniu
uruchamiania. Gdy skończysz, zatrzymaj proces kombinacją Ctrl+C.

## 4. Wykonaj typowane wywołanie {#4-make-a-typed-call}

```typescript title="src/client.ts"
import { createClient } from '@omnitron-dev/netron-browser';
import type { SignalsService } from './signals.service.js';

const client = createClient({ url: 'http://127.0.0.1:3000', transport: 'http' });
try {
  await client.connect();
  const signals = client.service<SignalsService>('signals@1.0.0');
  console.log(await signals.read());
} finally {
  await client.disconnect();
}
```

W drugim terminalu, z tego samego katalogu projektu:

```bash
npm exec -- tsc6
node dist/client.js
```

Oczekiwany wynik:

```text
{ status: 'online' }
```

Klient importuje wyłącznie **typ** usługi. Implementacja backendowa pozostaje na serwerze.

Aby odtworzyć błąd 404, zmień jedynie ciąg po stronie klienta na `signals@2.0.0`,
skompiluj ponownie i uruchom klienta. Serwer powinien pozostać uruchomiony. Przywróć
pierwotną wersję i uruchom klienta ponownie, aby zweryfikować przywrócenie działania. Zatrzymaj serwer
w pierwszym terminalu kombinacją Ctrl+C.

## W razie problemów {#if-it-fails}

| Objaw | Co sprawdzić |
| --- | --- |
| Odmowa dostępu do pakietu | Przed ponowieniem próby [sprawdź adres URL rejestru i reguły zakresów](./package-registry.md#troubleshooting). |
| `EADDRINUSE` | Inny proces zajmuje port 3000. Wybierz wolny port w obu plikach. |
| Odrzucono połączenie | Najpierw uruchom serwer i potwierdź komunikat o jego gotowości. |
| Nie znaleziono usługi | Dopasuj dokładnie `signals@1.0.0` i zarejestruj klasę jako dostawcę (provider). |
| Błąd kompilacji dekoratora | Użyj powyższej konfiguracji i skompiluj za pomocą `tsc6`. |
| `Netron is unavailable` | W tym przykładzie pozostaw włączone podstawowe moduły Titan. |

## Rozbuduj usługę {#extend-the-service}

Dodaj [walidację](../titan/validation/overview.md) przed akceptowaniem niezaufanych
danych wejściowych oraz [uwierzytelnianie](../titan/netron/authentication.md) przed udostępnieniem
chronionych metod. Same typy nie egzekwują żadnej z tych granic.

Kontynuuj od [cyklu życia aplikacji](../titan/application/index.md),
[dokumentacji transportów](../titan/netron/transports.md) lub
[wiązań dla Reacta](../frontend/netron/react.md).
