---
id: "it/frontend/prism/accessibility"
slug: "/it/docs/frontend/prism/accessibility"
title: "Accessibilità"
description: "Simulazione della visione, interazione da tastiera e composizione accessibile con Prism."
locale: "it"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# Accessibilità {#accessibility}

Il subpath per l'accessibilità di Prism esporta gli strumenti di **simulazione della visione**:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` e
`VISION_MODE_OPTIONS`. Gli helper generali per ARIA, skip-link, gestione del focus e tastiera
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

Le modalità disponibili sono `normal`, `protanopia`, `deuteranopia`, `tritanopia` e
`achromatopsia`. L'hook espone anche `toggle`, `reset` e `isFiltered`.
Il provider installa filtri SVG e applica globalmente la modalità selezionata.
Usalo in un ambiente di sviluppo o di anteprima con un controllo di ripristino visibile.

| Opzione del provider | Significato |
| --- | --- |
| `defaultMode` | Modalità iniziale quando nessuna preferenza salvata ha la precedenza |
| `storageKey` | Chiave di persistenza; il valore predefinito è `prism-vision-mode` |
| `disablePersistence` | Si avvia senza leggere né scrivere la preferenza memorizzata |
| `attributeName` | Attributo usato per il filtro; il valore predefinito è `data-vision` |

La simulazione aiuta a individuare le distinzioni basate esclusivamente sul colore. Non misura
il contrasto, non certifica la conformità e non sostituisce i test con tastiera
e tecnologie assistive.

## Comporre schermate accessibili {#compose-accessible-screens}

| Superficie | Responsabilità dell'applicazione |
| --- | --- |
| Azioni solo icona | Fornire un nome accessibile chiaro come `aria-label`; usare [`iconFocusRingProps`](./theme.md#mixins) per anelli di focus circolari compatti sulle icone |
| Campi di input | Associare etichette e descrizioni; collegare gli errori di validazione al campo |
| Finestre di dialogo e drawer | Verificare il focus iniziale, il comportamento del tasto Escape e il ripristino del focus; i `Drawer` temporanei collegano automaticamente `aria-labelledby` al `title` visibile, supportano `closeLabel` localizzato, impongono un pulsante di chiusura da `44 × 44` px e accettano un array ordinato `fallbackFocusRef` tramite `useOverlayFocusReturn` (verificando `visualViewport`, contenitori scrollabili con clipping e sovrapposizioni sticky) |
| Tabelle e confronti | Preservare le intestazioni; esporre lo stato di ordinamento, localizzare le caselle di controllo di `AdminDataTable` con `selectionLabels`, passare `viewportRef` quando un drawer di dettaglio riga necessita di un fallback persistente per il focus tra aggiornamenti e stati vuoti, fornire chiavi di riga stabili (`rowKey` o `row.id`) affinché `AdminDataTable` preservi il focus da tastiera e le modifiche alle celle non salvate durante gli aggiornamenti `refreshing` in background, l'espansione/ordinamento delle righe (righe `detail:` adiacenti sullo stesso livello), i controlli di intestazione disabilitati, le azioni di massa che scompaiono e le transizioni di paginazione (incluse le pagine che diventano vuote), affidarsi allo scorrimento orizzontale automatico dei controlli `:focus-visible` tagliati e a `scrollMarginBlock` per l'a capo delle azioni di massa con testo al 200%, e usare [`ComparisonScale`](./components.md#table) per confronti numerici su intervalli condivisi |
| Target interattivi e controlli disabilitati | I link dei breadcrumb impongono target da `24 × 24` px; i `Tabs` scorrevoli usano contorni di focus interni (`outlineOffset: -4`) e annullano il ripristino differito del focus alla chiusura se il focus si sposta altrove; `ConfirmDialog` sposta il focus su `[role="dialog"]` quando `busy` o `disabled` disabilita il pulsante d'azione con il focus attivo, così `Escape` rimane all'interno del dialogo; `FilterToolbar` espone `aria-pressed` sui chip booleani e i limiti `<fieldset>`/`<legend>` sugli intervalli numerici; `DurationPicker` manda a capo le etichette di unità tradotte lunghe a zoom elevati e segnala le bozze non valide tramite `onValidityChange` e `role="alert"`; `CountrySelect` annuncia ciascun paese una sola volta mantenendo le bandiere decorative fuori dall'albero di accessibilità, mentre `FlagIcon` autonomo mantiene `role="img"` + `aria-label` sui fallback in caso di errore dell'immagine; le azioni non disponibili della barra strumenti di `Editor` sono realmente disabilitate e saltate nell'ordine di Tab; impostare `interactive={false}` sulle etichette decorative [`MapMarker`](./maps.md#mapmarker) per applicare `inert` |
| Risultati asincroni | Fornire stati di caricamento, vuoto ed errore; annunciare i cambiamenti significativi |
| Colori di stato | Includere testo o un'icona con forma distinta oltre al colore |
| Movimento | Rispettare le preferenze di riduzione del movimento (`autoScroll` di `FormAlert` passa a `'instant'` e il `Drawer` temporaneo usa `transitionDuration={0}` con `prefers-reduced-motion: reduce`) |

Parti dalla semantica del controllo sottostante. Evita di sostituire un
pulsante con un `div` cliccabile. I renderer personalizzati e gli slot possono rimuovere
la semantica fornita da un componente predefinito, quindi testa sempre la composizione finale.

## Menu e popover {#menus-and-popovers}

Con `createPrismTheme` o `PrismProvider`, menu, menu a discesa Select e
popover rilasciano l'input del puntatore non appena `open` diventa `false`. La loro
animazione di uscita può completarsi nel DOM, ma il clic successivo su un controllo adiacente
funziona immediatamente. Gli overlay aperti mantengono il comportamento click-away di MUI, la navigazione
da tastiera e il ripristino del focus. La chiusura di un menu all'interno di un dialogo lascia
modale il dialogo padre.

Mantieni il trigger montato e assegnagli un nome accessibile. Usa il comportamento nativo
per il tasto Escape e il ripristino del focus; disabilitarlo per compensare
un'animazione può bloccare gli utenti che navigano da tastiera. Anche `Select`, `TextField` (con
`select`), `Field.Select`, il selettore delle unità di `DurationPicker` e i menu di paginazione delle tabelle di Prism
reimpostano il focus roving del menu sull'opzione selezionata in caso di Escape rapido seguito da
riapertura, senza rimontare il campo. In `AdminDataTable`, qualsiasi menu aperto tramite portal
per il numero di righe per pagina viene chiuso
immediatamente se una lettura lo interrompe. Quando un'interazione richiede la rimozione visiva
immediata, il componente `Menu` di MUI esportato da `@omnitron-dev/prism/ui` accetta
`transitionDuration={{ exit: 0 }}` tramite la sua normale API pubblica.

Testa il primo clic dopo la selezione, la riapertura immediata, Escape seguito
da Tab e i menu all'interno dei dialoghi. Un test che riprova un clic bloccato fino al
termine di un'animazione può mascherare la perdita del primo clic.

## Ciclo di verifica {#verification-loop}

Naviga in una schermata rappresentativa utilizzando solo Tab, Shift+Tab, Invio, Spazio
ed Escape. Verifica la visibilità del focus in entrambi i temi, poi testa lo zoom e una
viewport stretta. Esegui la suite `pnpm -F @omnitron-dev/prism test:a11y` del repository
per la relativa applicazione di test e aggiungi verifiche per le tue schermate.
Consulta [Test di React](../../testing/react.md) per esempi a livello di componente.
