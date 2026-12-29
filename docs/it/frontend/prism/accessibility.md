---
id: "it/frontend/prism/accessibility"
slug: "/it/docs/frontend/prism/accessibility"
title: "Accessibilità"
description: "Simulazione della visione, interazione da tastiera e composizione accessibile con Prism."
locale: "it"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "aebb3284f0d9240b"
---

# Accessibilità {#accessibility}

Il subpath di accessibilità di Prism esporta strumenti di **simulazione della visione**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` e
`VISION_MODE_OPTIONS`. Gli helper generali per ARIA, skip-link, focus e tastiera
risiedono in `@omnitron-dev/prism/core` (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` e
`useOverlayFocusReturn`). L'accessibilità dei componenti dipende inoltre dalle
etichette, dalla semantica e dal comportamento del focus forniti dall'applicazione.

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
Il provider installa filtri SVG e applica globalmente la modalità selezionata.
Utilizzalo in un'area di sviluppo o di anteprima con un controllo di ripristino visibile.

| Opzione del provider | Significato |
| --- | --- |
| `defaultMode` | Modalità iniziale quando non prevale alcuna preferenza salvata |
| `storageKey` | Chiave di persistenza; il valore predefinito è `prism-vision-mode` |
| `disablePersistence` | Si avvia senza leggere né scrivere la preferenza salvata |
| `attributeName` | Attributo utilizzato per il filtro; il valore predefinito è `data-vision` |

La simulazione aiuta a individuare le distinzioni basate esclusivamente sul colore. Non misura
il contrasto, non stabilisce la conformità né sostituisce i test da tastiera e con le tecnologie
assistive.

## Comporre schermate accessibili {#compose-accessible-screens}

| Superficie | Responsabilità dell'applicazione |
| --- | --- |
| Azioni solo icona | Fornire un nome accessibile chiaro, ad esempio `aria-label`; utilizzare [`iconFocusRingProps`](./theme.md#mixins) per anelli di focus circolari compatti intorno alle icone |
| Input | Associare etichette e descrizioni; collegare gli errori di validazione al campo |
| Finestre di dialogo e drawer | Verificare il focus iniziale, il comportamento di Escape e il ripristino del focus |
| Tabelle e confronti | Preservare le intestazioni; esporre lo stato di ordinamento, localizzare le caselle di controllo di `AdminDataTable` con `selectionLabels` e utilizzare [`ComparisonScale`](./components.md#table) per confronti numerici su intervalli condivisi |
| Target interattivi e controlli disabilitati | I link dei breadcrumb impongono target di `24 × 24` px; le azioni non disponibili della barra degli strumenti di `Editor` sono realmente disabilitate e saltate nell'ordine di Tab; impostare `interactive={false}` sulle etichette decorative di [`MapMarker`](./maps.md#mapmarker) per applicare `inert` |
| Risultati asincroni | Prevedere stati di caricamento, assenza di dati ed errore; annunciare i cambiamenti significativi |
| Colori di stato | Includere un testo o un'icona oltre al colore |
| Movimento | Rispettare le preferenze di riduzione del movimento |

Parti dalla semantica del controllo sottostante. Evita di sostituire un
pulsante con un `div` cliccabile. I renderer personalizzati e gli slot possono rimuovere
la semantica fornita da un componente predefinito, quindi testa sempre la composizione finale.

## Menu e popover {#menus-and-popovers}

Con `createPrismTheme` o `PrismProvider`, i menu, i menu a discesa Select e i
popover rilasciano l'input del puntatore quando `open` diventa `false`. La loro animazione di uscita
può completarsi nel DOM, ma il clic successivo su un controllo adiacente
funziona immediatamente. Gli overlay aperti mantengono il comportamento click-away, la navigazione
da tastiera e il ripristino del focus di MUI. La chiusura di un menu all'interno di una finestra di dialogo mantiene
modale la finestra di dialogo padre.

Mantieni il trigger montato e assegnagli un nome accessibile. Utilizza il comportamento nativo
di Escape e di ripristino del focus; disabilitarlo per compensare
un'animazione può bloccare gli utenti che navigano da tastiera. Quando un'interazione richiede la rimozione
visiva immediata, il componente MUI `Menu` esportato da `@omnitron-dev/prism/ui` accetta
`transitionDuration={{ exit: 0 }}` tramite la sua normale API pubblica.

Testa il primo clic dopo la selezione, la riapertura immediata, Escape seguito
da Tab e i menu all'interno delle finestre di dialogo. Un test che ripete un clic bloccato fino al termine
di un'animazione può nascondere la perdita del primo clic.

## Ciclo di verifica {#verification-loop}

Naviga una schermata rappresentativa utilizzando solo Tab, Shift+Tab, Invio, Spazio
ed Escape. Verifica la visibilità del focus in entrambi i temi, quindi testa lo zoom e una viewport
stretta. Esegui la suite `pnpm -F @omnitron-dev/prism test:a11y` del repository
per la relativa applicazione di test e aggiungi verifiche per le tue schermate.
Consulta [Testing React](../../testing/react.md) per esempi a livello di componente.
