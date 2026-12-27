---
id: "it/frontend/prism/accessibility"
slug: "/it/docs/frontend/prism/accessibility"
title: "Accessibilità"
description: "Simulazione della visione, interazione da tastiera e composizione accessibile con Prism."
locale: "it"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "7ea2510cdfa788ee"
---

# Accessibilità {#accessibility}

Il subpath di accessibilità di Prism esporta strumenti di **simulazione della visione**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` e
`VISION_MODE_OPTIONS`. Non esporta una libreria generica di utilità ARIA.
L'accessibilità dei componenti dipende inoltre dalle etichette, dalla semantica e
dal comportamento del focus forniti dall'applicazione.

## Simulare la percezione dei colori {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

Le modalità disponibili sono `normal`, `protanopia`, `deuteranopia`, `tritanopia` e
`achromatopsia`. L'hook espone inoltre `toggle`, `reset` e `isFiltered`.
Il provider installa filtri SVG e applica la modalità selezionata a livello globale.
Utilizzalo in un ambiente di sviluppo o di anteprima con un controllo di ripristino visibile.

| Opzione del provider | Significato |
| --- | --- |
| `defaultMode` | Modalità iniziale quando nessuna preferenza salvata ha la precedenza |
| `storageKey` | Chiave di persistenza; il valore predefinito è `prism-vision-mode` |
| `disablePersistence` | Avvia senza leggere né scrivere la preferenza memorizzata |
| `attributeName` | Attributo usato per il filtro; il valore predefinito è `data-vision` |

La simulazione aiuta a individuare le distinzioni basate sul colore. Non misura il
contrasto, non stabilisce la conformità e non sostituisce i test con tastiera e
tecnologie assistive.

## Comporre schermate accessibili {#compose-accessible-screens}

| Superficie | Responsabilità dell'applicazione |
| --- | --- |
| Azioni con sola icona | Fornire un nome accessibile chiaro, ad esempio `aria-label` |
| Input | Associare etichette e descrizioni; collegare gli errori di validazione al campo |
| Finestre di dialogo e drawer | Verificare il focus iniziale, il comportamento di Escape e il ripristino del focus |
| Tabelle | Preservare le intestazioni; esporre lo stato di ordinamento ed etichettare le azioni di riga |
| Risultati asincroni | Fornire stati di caricamento, vuoto ed errore; annunciare le modifiche significative |
| Colori di stato | Includere testo o la forma di un'icona oltre al colore |
| Animazioni e movimento | Rispettare le preferenze di riduzione del movimento |

Parti dalla semantica del controllo sottostante. Evita di sostituire un
pulsante con un `div` cliccabile. Renderer e slot personalizzati possono rimuovere
la semantica fornita da un componente predefinito, quindi testa la composizione finale.

## Menu e popover {#menus-and-popovers}

Con `createPrismTheme` o `PrismProvider`, i menu, i menu a discesa Select e
i popover rilasciano l'input del puntatore quando `open` diventa `false`. La loro
animazione di uscita può completarsi nel DOM, ma il clic successivo su un controllo
adiacente funziona immediatamente. Gli overlay aperti mantengono il comportamento
click-away, la navigazione da tastiera e il ripristino del focus di MUI. La chiusura di
un menu all'interno di una finestra di dialogo lascia modale la finestra padre.

Mantieni il trigger montato e assegnagli un nome accessibile. Usa il comportamento
nativo di Escape e del ripristino del focus; disabilitarlo per compensare
un'animazione può bloccare gli utenti che navigano da tastiera. Quando un'interazione
richiede la rimozione visiva immediata, il componente `Menu` di MUI esportato da
`@omnitron-dev/prism/ui` accetta `transitionDuration={{ exit: 0 }}` tramite la sua
normale API pubblica.

Testa il primo clic dopo la selezione, la riapertura immediata, Escape seguito
da Tab e i menu all'interno delle finestre di dialogo. Un test che riprova un clic
bloccato finché un'animazione non termina può mascherare la perdita del primo clic.

## Ciclo di verifica {#verification-loop}

Naviga una schermata rappresentativa utilizzando solo Tab, Shift+Tab, Invio, Spazio
ed Escape. Verifica la visibilità del focus in entrambi i temi, quindi testa lo zoom e
una viewport stretta. Esegui la suite `pnpm -F @omnitron-dev/prism test:a11y` del
repository per la sua applicazione di test e aggiungi controlli per le tue schermate.
Consulta [Test React](../../testing/react.md) per esempi a livello di componente.
