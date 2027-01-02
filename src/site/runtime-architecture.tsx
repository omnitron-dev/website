import { useState } from 'react';
import { useIsClient } from '@omnitron-dev/prism/core';
import { Tabs } from '@omnitron-dev/prism/components/tabs';
import { Box, Chip, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@omnitron-dev/prism/ui';
import { resolveLocale, type SiteLocale } from './i18n.ts';
import { ISLAND_STRINGS, type RuntimeStateKey } from './island-locales.ts';

const scenarioDefs: { id: string; states: RuntimeStateKey[] }[] = [
  { id: 'normal', states: ['Running', 'Running', 'Running', 'Running', 'Running'] },
  { id: 'backend', states: ['Running', 'Replaced', 'Running', 'Running', 'Retained'] },
  { id: 'owner', states: ['Replaced', 'Replaced', 'Replaced', 'Restarted', 'Retained'] },
  { id: 'disconnected', states: ['Not observed', 'Not observed', 'Not observed', 'Not observed', 'Not observed'] },
];

/** An illustrative model, never a control or a live status source. */
export function RuntimeArchitecture({ locale: rawLocale = 'en' }: { locale?: SiteLocale }) {
  const locale = resolveLocale(rawLocale);
  const t = ISLAND_STRINGS[locale].runtimeArch;
  const interactive = useIsClient();
  const [selected, setSelected] = useState('normal');
  const renderScenario = (def: (typeof scenarioDefs)[number], sIdx: number) => {
    const [label, description] = t.scenarios[sIdx]!;
    return <Box sx={{ px: { xs: 1, sm: 2 }, pb: 1 }}>
      <Typography variant="body2" sx={{ minHeight: { xs: 144, sm: 88 }, pb: 2, lineHeight: 1.7 }}>{description}</Typography>
      <TableContainer tabIndex={0} role="region" aria-label={t.tableAria(label)}>
        <Table size="small" sx={{ '& th, & td': { px: { xs: 1, sm: 1.5 } } }}>
          <TableHead><TableRow><TableCell>{t.colComponent}</TableCell><TableCell align="right">{t.colScenario}</TableCell></TableRow></TableHead>
          <TableBody>{t.roles.map(([role, responsibility], index) => {
            const state = def.states[index]!;
            return <TableRow key={index}>
              <TableCell component="th" scope="row"><Typography variant="body2" sx={{ fontWeight: 600, display: 'block' }}>{role}</Typography><Typography variant="caption" color="text.secondary">{responsibility}</Typography></TableCell>
              <TableCell align="right"><Chip size="small" variant="outlined" label={t.states[state]} color={state === 'Not observed' ? 'default' : state === 'Running' || state === 'Retained' ? 'success' : 'warning'} sx={{ height: 'auto', minHeight: '1.75rem', '& .MuiChip-label': { whiteSpace: 'normal', py: 0.25 } }} /></TableCell>
            </TableRow>;
          })}</TableBody>
        </Table>
      </TableContainer>
    </Box>;
  };
  return <Box component="section" aria-label={t.regionAria} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, minWidth: 0, overflow: 'hidden', my: 3 }}>
    <Box sx={{ px: 2, pt: 2 }}>
      <Typography variant="overline" color="text.secondary">{t.overline}</Typography>
    </Box>
    <Tabs value={selected} onChange={setSelected} variant="scrollable" scrollButtons="auto" aria-label={t.tabsAria} tabs={scenarioDefs.map((def, sIdx) => ({
      value: def.id,
      label: t.scenarios[sIdx]![0],
      disabled: !interactive,
      content: interactive ? renderScenario(def, sIdx) : undefined,
    }))} />
    {!interactive && <Box sx={{ pt: 2 }}>{renderScenario(scenarioDefs[0]!, 0)}</Box>}
  </Box>;
}
