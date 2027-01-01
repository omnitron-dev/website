---
sidebar_position: 1
id: "pl/tutorial/index"
slug: "/pl/docs/tutorial"
title: "Przegląd"
description: "6-etapowy samouczek — od pustego katalogu do wdrożonej aplikacji."
locale: "pl"
canonicalId: "tutorial/index"
canonicalSha256: "b5ce82eed75c60aa"
---

# Samouczek — od zera do wdrożenia {#tutorial-from-zero-to-deployed}

Rozwiń projekt rozpoczęty od [pierwszego wywołania HTTP](../getting-started/quickstart.md#inside-the-call). Każdy krok dodaje jedną warstwę i zawiera weryfikację przed przejściem dalej. Używaj tej samej wersji Omnitron SDK w całej przestrzeni roboczej. Poniższe przykłady są przygotowane dla wersji 0.4.45.

Na koniec będziesz mieć:
- Backend Titan z uwierzytelnianiem i bazą danych.
- Frontend oparty na React + Prism + netron-react.
- Testy jednostkowe, integracyjne i E2E.
- Wdrożenie Docker Compose na pojedynczym hoście.

## Kroki {#the-steps}

| Krok | Co zbudujesz | Czas |
| --- | --- | --- |
| [1. Szkielet](./01-scaffold.md) | Puste monorepo → pierwsza aplikacja Titan zwracająca powitanie | 10 min |
| [2. Usługa](./02-service.md) | Typowana usługa RPC oparta na prawdziwej bazie danych | 20 min |
| [3. Uwierzytelnianie](./03-auth.md) | Logowanie JWT, sesje, metody chronione rolami | 25 min |
| [4. Aplikacja kliencka](./04-frontend.md) | Interfejs React + Prism + netron-react wywołujący Twoją usługę | 30 min |
| [5. Testy](./05-tests.md) | Pokrycie testami jednostkowymi, modułowymi, integracyjnymi i E2E | 25 min |
| [6. Wdrożenie](./06-deploy.md) | Stos Docker Compose wdrożony na serwer | 30 min |

Łącznie: ok. 2,5 godziny od zera.

## Konwencje {#conventions}

- Każdy krok rozpoczynaj w katalogu głównym przestrzeni roboczej. Utwórz katalogi nadrzędne dla prezentowanych plików i zastąp wszystkie symbole zastępcze oznaczone jako `<tak jak ten>`.
- Każdy krok zaczyna się w miejscu, w którym zakończył się poprzedni.
- Finalny kod znajduje się w katalogach `apps/api/` oraz `apps/web/` w Twoim monorepo.

## Wymagania wstępne {#prerequisites}

- [Node.js dla usługi i nadzorcy (supervisor)](../getting-started/installation.md#prerequisites)
- pnpm 12 z [konfiguracją routingu rejestru projektu](../getting-started/package-registry.md#pnpm)
- Docker dla lokalnej instancji PostgreSQL oraz kroku wdrożenia
- Klient `psql` do wykonywania plików SQL w krokach 2 i 3
- Edytor kodu (dla TypeScriptu zalecany jest VS Code)

## Zakładana wiedza {#what-this-tutorial-assumes-you-know}

- TypeScript na poziomie „wdrożyłem już działającą aplikację”.
- React na poziomie „useState + useEffect”.
- Podstawy SQL.
- Podstawy systemu Git.

Czego **nie** potrzebujesz:

- Doświadczenia z wstrzykiwaniem zależności (DI) — wprowadzimy je w razie potrzeby.
- Znajomości frameworków RPC (Netron wszystko wyjaśni).
- Znajomości dekoratorów (wystarczy znajomość TypeScriptu, resztę poznasz na przykładach).

## Po ukończeniu samouczka {#when-youre-done}

Będziesz wiedzieć, jak:
- Zdefiniować usługę Titan i udostępnić ją przez Netron.
- Efektywnie korzystać z kontenera DI.
- Połączyć uwierzytelnianie z mechanizmem RLS.
- Zbudować interfejs React z typowaniem end-to-end.
- Testować na każdej warstwie.
- Wdrożyć aplikację na produkcję.

Następnie pogłębij wiedzę w [dokumentacji referencyjnej](../intro.md) — znajdziesz tam każdy moduł, każde API i każdy wzorzec.
