---
id: "it/frontend/prism/accessibility"
slug: "/it/docs/frontend/prism/accessibility"
title: "Accessibilità"
description: "Simulazione della visione, interazione da tastiera e composizione accessibile con Prism."
locale: "it"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# Accessibilità {#accessibility}

Il subpath di accessibilità di Prism esporta gli strumenti di **simulazione della visione**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` e
`VISION_MODE_OPTIONS`. Gli helper generali per ARIA, skip-link, focus e tastiera
risiedono in `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` e
`useOverlayFocusReturn`). L'accessibilità dei componenti dipende anche dalle etichette,
dalla semantica e dal comportamento del focus forniti dall'applicazione.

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

Le modalità sono `normal`, `protanopia`, `deuteranopia`, `tritanopia` e
`achromatopsia`. L'hook espone inoltre `toggle`, `reset` e `isFiltered`.
Il provider installa i filtri SVG e applica globalmente la modalità selezionata.
Utilizzalo in un ambiente di sviluppo o di anteprima con un controllo di ripristino visibile.

| Opzione del provider | Significato |
| --- | --- |
| `defaultMode` | Modalità iniziale quando nessuna preferenza persistita ha la precedenza |
| `storageKey` | Chiave di persistenza; valore predefinito `prism-vision-mode` |
| `disablePersistence` | Avvia senza leggere né scrivere la preferenza memorizzata |
| `attributeName` | Attributo utilizzato per il filtro; valore predefinito `data-vision` |

La simulazione aiuta a individuare le distinzioni dipendenti dal colore. Non misura
il contrasto, non stabilisce la conformità né sostituisce i test con tastiera
e tecnologie assistive.

## Comporre schermate accessibili {#compose-accessible-screens}

| Superficie | Responsabilità dell'applicazione |
| --- | --- |
| Azioni solo icona | Fornire un nome accessibile chiaro come `aria-label`; usare [`iconFocusRingProps`](./theme.md#mixins) per anelli di focus circolari compatti sulle icone |
| Input | Associare etichette e descrizioni; collegare gli errori di validazione al campo |
| Dialoghi e drawer | Verificare il focus iniziale, il comportamento di Escape e il ripristino del focus |
| Tabelle e confronti | Preservare le intestazioni; esporre lo stato di ordinamento, localizzare le caselle di controllo di `AdminDataTable` con `selectionLabels`, fornire chiavi di riga stabili (`rowKey` o `row.id`) affinché `AdminDataTable` possa parcheggiare e ripristinare il focus da tastiera durante gli aggiornamenti in background (`refreshing`, incluso all'interno di righe di dettaglio espanse con chiave) e tra le transizioni di paginazione da tastiera (incluse le pagine che diventano vuote), e usare [`ComparisonScale`](./components.md#table) per confronti numerici su intervalli condivisi |
| Target interattivi e controlli disabilitati | I link dei breadcrumb applicano target di `24 × 24` px; i `Tabs` scorrevoli utilizzano contorni di focus interni (`outlineOffset: -4`) affinché gli anelli di focus restino visibili senza ritagli su entrambi i bordi dello scroller; `ConfirmDialog` sposta il focus su `[role="dialog"]` quando lo stato busy disabilita un pulsante di azione in modo che `Escape` rimanga all'interno del dialogo; le azioni della barra degli strumenti di `Editor` non disponibili sono effettivamente disabilitate e saltate nell'ordine di tabulazione; impostare `interactive={false}` sulle etichette decorative di [`MapMarker`](./maps.md#mapmarker) per applicare `inert` |
| Risultati asincroni | Fornire stati di caricamento, vuoto ed errore; annunciare i cambiamenti significativi |
| Colori di stato | Includere testo o la forma di un'icona oltre al colore |
| Movimento | Rispettare le preferenze di riduzione del movimento |

Parti dalla semantica del controllo sottostante. Evita di sostituire un
pulsante con un `div` cliccabile. Renderer personalizzati e slot possono rimuovere
la semantica fornita da un componente predefinito, quindi testa la composizione finale.

## Menu e popover {#menus-and-popovers}

Con `createPrismTheme` o `PrismProvider`, i menu, i menu a discesa Select e
i popover rilasciano l'input del puntatore quando `open` diventa `false`. La loro
animazione di uscita può completarsi nel DOM, ma il clic successivo su un controllo
adiacente funziona immediatamente. Gli overlay aperti mantengono il comportamento
click-away di MUI, la navigazione da tastiera e il ripristino del focus. La chiusura di
un menu all'interno di un dialogo mantiene modale il dialogo padre.

Mantieni montato il trigger e assegnagli un nome accessibile. Usa il comportamento
nativo di Escape e di ripristino del focus; disabilitarlo per compensare
un'animazione può lasciare bloccati gli utenti che usano la tastiera. `Select`, `TextField` (con
`select`), `Field.Select` e i menu di paginazione delle tabelle di Prism reimpostano inoltre il focus
roving del menu sull'opzione selezionata in caso di Escape rapido seguito da riapertura senza rimontare
il campo. In `AdminDataTable`, qualsiasi menu delle righe per pagina aperto in un portale viene chiuso
immediatamente se un'operazione di lettura lo interrompe. Laddove un'interazione richieda una rimozione
visiva immediata, il `Menu` di MUI esportato da `@omnitron-dev/prism/ui` accetta
`transitionDuration={{ exit: 0 }}` tramite la sua normale API pubblica.

Testa il primo clic dopo la selezione, la riapertura immediata, Escape seguito
da Tab e i menu all'interno dei dialoghi. Un test che ritenta un clic bloccato finché
un'animazione non termina può nascondere un primo clic perso.

## Ciclo di verifica {#verification-loop}

Naviga una schermata rappresentativa usando solo Tab, Shift+Tab, Enter, Space
ed Escape. Controlla il focus visibile in entrambi i temi, quindi testa lo zoom e una
viewport stretta. Esegui la suite del repository `pnpm -F @omnitron-dev/prism test:a11y`
per la sua applicazione di test e aggiungi verifiche per le tue schermate.
Leggi [Test in React](../../testing/react.md) per esempi a livello di componente.
