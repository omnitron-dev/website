import { useState } from 'react';
import { CodeBlock } from '@omnitron-dev/lumen-ui/blocks';
import { useIsClient } from '@omnitron-dev/prism/core';
import { Box, Button, FormControlLabel, Radio, RadioGroup, Switch, TextField, Typography } from '@omnitron-dev/prism/ui';
import { resolveLocale, type SiteLocale } from './i18n.ts';
import { ISLAND_STRINGS } from './island-locales.ts';
import { COMPONENT_EXAMPLE_LABELS } from './island-ui-labels.ts';

const inspectionMeta = [
  { verb: 'status' },
  { verb: 'status', option: '--wait-healthy 60' },
  { verb: 'diagnose' },
  { verb: 'progress' },
] as const;

// Keep the generated example to a single unquoted shell argument per name.
function simpleName(value: string) {
  return /^[A-Za-z0-9][A-Za-z0-9_-]*$/.test(value);
}

export function StackInspection({ locale: rawLocale = 'en' }: { locale?: SiteLocale }) {
  const locale = resolveLocale(rawLocale);
  const t = ISLAND_STRINGS[locale].stackInspection;
  const enabled = useIsClient();
  const [project, setProject] = useState('reports');
  const [stack, setStack] = useState('dev');
  const [selected, setSelected] = useState(0);
  const [json, setJson] = useState(false);
  const meta = inspectionMeta[selected]!;
  const detail = t.inspections[selected]![1];
  const command = simpleName(project) && simpleName(stack)
    ? ['omnitron', json && '--json', 'stack', meta.verb, project, stack, 'option' in meta ? meta.option : undefined].filter(Boolean).join(' ')
    : null;

  return <Box component="section" aria-label={t.regionAria}
    sx={{ my: 3, p: { xs: 1.75, sm: 2.5 }, border: 1, borderRadius: 1, borderColor: 'divider', bgcolor: 'background.paper' }}>
    <Typography variant="subtitle1" component="p" sx={{ mb: 1 }}>{t.question}</Typography>
    <RadioGroup aria-label={t.inspectionAria} value={selected} onChange={(_, value) => setSelected(Number(value))}
      sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 16rem), 1fr))', gap: .25 }}>
      {t.inspections.map(([label], index) =>
        <FormControlLabel key={index} value={index} disabled={!enabled} control={<Radio size="small" />}
          label={label} sx={{ '& .MuiFormControlLabel-label': { fontSize: '.925rem' } }} />)}
    </RadioGroup>
    <Box sx={{ mt: 2, display: 'grid', gap: 2, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 11rem), 1fr))' }}>
      {([[t.projectLabel, project, setProject], [t.stackLabel, stack, setStack]] as const).map(([label, name, update], idx) => {
        const valid = simpleName(name);
        return <TextField label={label} key={idx} value={name} autoComplete="off" size="small" disabled={!enabled}
          onChange={event => update(event.target.value)} error={!valid}
          helperText={valid ? undefined : t.invalidNameHelper}
          slotProps={{ htmlInput: { spellCheck: false } }} />;
      })}
    </Box>
    <Box sx={{ my: 1.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <FormControlLabel label={t.jsonOutput} disabled={!enabled}
        control={<Switch checked={json} onChange={event => setJson(event.target.checked)} />} />
      <Button disabled={!enabled} onClick={() => {
        setSelected(0); setProject('reports'); setStack('dev'); setJson(false);
      }}>{t.reset}</Button>
    </Box>
    {command ? <CodeBlock className="stack-command" code={command} language="bash" locale={locale} labels={{ copy: t.copyCommand, copied: COMPONENT_EXAMPLE_LABELS[locale].copied, copyFailed: COMPONENT_EXAMPLE_LABELS[locale].copyFailed }} />
      : <Typography role="alert" color="error">{t.checkBothNames}</Typography>}
    <Typography component="p" role="status" variant="body2" sx={{ mt: 2, lineHeight: 1.65 }}>{detail}</Typography>
  </Box>;
}
