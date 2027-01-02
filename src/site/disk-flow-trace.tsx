import { useState } from 'react';
import { useIsClient } from '@omnitron-dev/prism/core';
import { Box, Chip, Slider, Stack, Typography } from '@omnitron-dev/prism/ui';
import samples from '../data/flow-disk-trace.json';
import { resolveLocale, type SiteLocale } from './i18n.ts';
import { ISLAND_STRINGS } from './island-locales.ts';
import { localizeDiskEffect } from './island-ui-labels.ts';

export function DiskFlowTrace({ locale: rawLocale = 'en' }: { locale?: SiteLocale }) {
  const locale = resolveLocale(rawLocale);
  const t = ISLAND_STRINGS[locale].diskFlow;
  const interactive = useIsClient();
  const [index, setIndex] = useState(0);
  const sample = samples[index]!;
  return <Box component="section" aria-label={t.regionAria} sx={{ my: 3, minWidth: 0 }}>
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
      <Typography variant="subtitle1" component="h3">{t.title}</Typography>
      <Chip variant="outlined" size="small" color={sample.low ? 'warning' : 'default'} label={sample.low ? t.lowSpace : t.healthy} />
    </Stack>
    <Box sx={{ px: 1, pt: 2 }}>
      <Slider disabled={!interactive} aria-label={t.sliderAria} value={index} min={0} max={samples.length - 1} step={1} marks
        getAriaValueText={value => t.observationValue(value + 1, samples[value]!.gib)}
        onChange={(_, value) => setIndex(Number(value))} />
    </Box>
    <Typography variant="body2" aria-live="polite">{t.gibFree(sample.gib)} · {localizeDiskEffect(locale, sample.effect, t.noNotification)}</Typography>
    <Typography variant="caption" color="text.secondary">{t.observationOf(index + 1, samples.length)} · {sample.path.join(' → ')}</Typography>
  </Box>;
}
