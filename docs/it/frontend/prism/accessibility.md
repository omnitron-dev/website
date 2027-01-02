---
id: "it/frontend/prism/accessibility"
slug: "/it/docs/frontend/prism/accessibility"
title: "Accessibilità"
description: "Simulazione della visione, interazione da tastiera e composizione accessibile con Prism."
locale: "it"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "360d51da6d1ec533"
---

# Accessibilità {#accessibility}

Il sottopercorso di accessibilità di Prism esporta gli strumenti di **simulazione della visione**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` e
`VISION_MODE_OPTIONS`. Gli helper generici per ARIA, skip-link, focus e tastiera
risiedono in `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` e
`useOverlayFocusReturn`). L'accessibilità dei componenti dipende inoltre dalle etichette,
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
`achromatopsia`. L'hook espone anche `toggle`, `reset` e `isFiltered`.
Il provider installa i filtri SVG e applica globalmente la modalità selezionata.
Usalo in una superficie di sviluppo o di anteprima con un controllo di ripristino visibile.

| Opzione del provider | Significato |
| --- | --- |
| `defaultMode` | Modalità iniziale quando nessuna preferenza salvata ha la precedenza |
| `storageKey` | Chiave di persistenza; il valore predefinito è `prism-vision-mode` |
| `disablePersistence` | Avvia senza leggere né scrivere la preferenza salvata |
| `attributeName` | Attributo utilizzato per il filtro; il valore predefinito è `data-vision` |

La simulazione aiuta a individuare le distinzioni basate sul colore. Non misura
il contrasto, non stabilisce la conformità e non sostituisce i test con tastiera
e tecnologie assistive.

## Comporre schermate accessibili {#compose-accessible-screens}

| Superficie | Responsabilità dell'applicazione |
| --- | --- |
| Azioni con sola icona | Fornire un nome accessibile chiaro come `aria-label`; usare [`iconFocusRingProps`](./theme.md#mixins) per anelli di focus circolari compatti attorno alle icone |
| Input | Associare etichette e descrizioni; collegare gli errori di validazione al campo |
| Dialoghi e drawer | Verificare il focus iniziale, il comportamento di Escape e il ripristino del focus |
| Tabelle e confronti | Preservare le intestazioni; esporre lo stato di ordinamento, localizzare le checkbox di `AdminDataTable` con `selectionLabels`, fornire chiavi di riga stabili (`rowKey` o `row.id`) affinché `AdminDataTable` possa parcheggiare e ripristinare il focus da tastiera durante gli aggiornamenti `refreshing` in background e usare [`ComparisonScale`](./components.md#table) per confronti numerici su intervalli condivisi |
| Target interattivi e controlli disabilitati | I link dei breadcrumb garantiscono target di `24 × 24` px; le azioni non disponibili della toolbar di `Editor` sono effettivamente disabilitate e saltate nell'ordine di Tab; impostare `interactive={false}` sulle etichette decorative [`MapMarker`](./maps.md#mapmarker) per applicare `inert` |
| Risultati asincroni | Fornire stati di caricamento, vuoto ed errore; annunciare le modifiche significative |
| Colori di stato | Includere testo o la forma di un'icona oltre al colore |
| Movimento | Rispettare le preferenze di movimento ridotto |

Parti dalla semantica del controllo sottostante. Evita di sostituire un
pulsante con un `div` cliccabile. Renderer personalizzati e slot possono rimuovere
la semantica fornita da un componente predefinito, quindi testa la composizione finale.

## Menu e popover {#menus-and-popovers}

Con `createPrismTheme` o `PrismProvider`, menu, menu a discesa `Select` e
popover rilasciano l'input del puntatore quando `open` diventa `false`. La loro animazione
di uscita può completarsi nel DOM, ma il clic successivo su un controllo adiacente
funziona immediatamente. Gli overlay aperti mantengono il comportamento click-away di MUI,
la navigazione da tastiera e il ripristino del focus. La chiusura di un menu all'interno di un dialogo
lascia modale il dialogo padre.

Mantieni montato il trigger e assegnagli un nome accessibile. Usa il comportamento
nativo di Escape e di ripristino del focus; disabilitarlo per compensare
un'animazione può bloccare gli utenti che navigano da tastiera. Anche `Select`, `TextField` (con
`select`), `Field.Select` e i menu di paginazione delle tabelle di Prism reimpostano il roving focus
del menu sull'opzione selezionata in caso di Escape rapido + riapertura senza rimontare il
campo. Dove un'interazione richiede la rimozione visiva immediata,
il `Menu` MUI esportato da `@omnitron-dev/prism/ui` accetta
`transitionDuration={{ exit: 0 }}` tramite la sua normale API pubblica.

Testa il primo clic dopo la selezione, la riapertura immediata, Escape seguito
da Tab e i menu all'interno dei dialoghi. Un test che riprova un clic bloccato finché
un'animazione non termina può nascondere la perdita del primo clic.

## Ciclo di verifica {#verification-loop}

Naviga una schermata rappresentativa usando solo Tab, Shift+Tab, Enter, Spazio
ed Escape. Controlla il focus visibile in entrambi i temi, quindi testa lo zoom e una viewport
stretta. Esegui la suite `pnpm -F @omnitron-dev/prism test:a11y` del repository
per la sua applicazione di test e aggiungi verifiche per le tue schermate.
Leggi [Test React](../../testing/react.md) per esempi a livello di componente.
