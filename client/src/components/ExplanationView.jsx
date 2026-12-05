import React from 'react';
import { Alert, Box, Chip, Divider, Stack, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';

const CLASSES = ['letter', 'digit', 'space', 'enter', 'backspace', 'symbol', 'shift'];
const SHARE_FEATURES = [
  'rollover', 'pause.short', 'pause.long', 'correction.ratio', 'shift.leftShare',
  'nav.arrowShare', 'nav.homeEndShare', 'tab.share', 'insert.share',
];
const COUNT_FEATURES = ['burst.median', 'correction.run'];
const SCALAR_FEATURES = [...SHARE_FEATURES, ...COUNT_FEATURES, 'speed', 'ctrl.per100'];

const verdictColor = { match: 'success', uncertain: 'warning', suspicious: 'error', insufficient: 'default' };

const keyLabel = (code) => code.replace(/^Key/, '').replace(/^Digit/, '');

export const describeFeature = (name, t) => {
  const cls = (c) => (CLASSES.includes(c) ? t(`explain.class.${c}`) : c);
  let m = /^dwell\.(.+)$/.exec(name);
  if (m) return { key: 'explain.feature.dwell', params: { cls: cls(m[1]) } };
  m = /^dwellIqr\.(.+)$/.exec(name);
  if (m) return { key: 'explain.feature.dwellIqr', params: { cls: cls(m[1]) } };
  m = /^flight\.pair\.(.+)>(.+)$/.exec(name);
  if (m) return { key: 'explain.feature.flightPair', params: { a: keyLabel(m[1]), b: keyLabel(m[2]) } };
  m = /^flight\.class\.(.+)>(.+)$/.exec(name);
  if (m) return { key: 'explain.feature.flightClass', params: { a: cls(m[1]), b: cls(m[2]) } };
  if (SCALAR_FEATURES.includes(name)) return { key: `explain.feature.${name}`, params: {} };
  return null;
};

const round1 = (v) => String(Math.round(v * 10) / 10);

const unitOf = (name) => {
  if (SHARE_FEATURES.includes(name)) return 'percent';
  if (name === 'speed') return 'perMinute';
  if (name === 'ctrl.per100') return 'per100';
  if (COUNT_FEATURES.includes(name)) return 'keys';
  if (/^(dwell|dwellIqr|flight)\./.test(name)) return 'ms';
  return 'plain';
};

const UNIT_SUFFIX = { percent: ' %', ms: ' ms', perMinute: ' /min', per100: ' /100', keys: '', plain: '' };

const formatNumber = (unit, v) => {
  if (!Number.isFinite(v)) return '-';
  if (unit === 'percent') return String(Math.round(v * 100));
  if (unit === 'ms' || unit === 'perMinute') return String(Math.round(v));
  return round1(v);
};

export const formatValue = (name, v) => {
  const unit = unitOf(name);
  return `${formatNumber(unit, v)}${UNIT_SUFFIX[unit]}`;
};

const formatPercent = (v) => `${formatNumber('percent', v)} %`;

export const clampRange = (name, low, high) => {
  const unit = unitOf(name);
  const clamp = (v) => {
    if (!Number.isFinite(v)) return v;
    if (unit === 'percent') return Math.min(1, Math.max(0, v));
    if (unit === 'ms') return Math.max(0, v);
    return v;
  };
  return { low: clamp(low), high: clamp(high) };
};

export const formatRange = (name, rawLow, rawHigh) => {
  const unit = unitOf(name);
  const { low, high } = clampRange(name, rawLow, rawHigh);
  const a = formatNumber(unit, low);
  const b = formatNumber(unit, high);
  return a === b ? `${a}${UNIT_SUFFIX[unit]}` : `${a}–${b}${UNIT_SUFFIX[unit]}`;
};

const RangeBar = ({ name, value, low, high, label }) => {
  const lo = Math.min(low, high, value);
  const hi = Math.max(low, high, value);
  const span = hi - lo || Math.abs(hi) || 1;
  const min = lo - span * 0.2;
  const width = span * 1.4;
  const pos = (v) => `${Math.min(100, Math.max(0, ((v - min) / width) * 100))}%`;
  const bandLeft = pos(Math.min(low, high));
  const bandRight = pos(Math.max(low, high));

  return (
    <Box
      role="img"
      aria-label={label}
      sx={{ position: 'relative', height: 14, mt: 0.75, mb: 0.5, borderRadius: 7, bgcolor: 'action.hover' }}
    >
      <Box
        sx={{
          position: 'absolute', top: 0, bottom: 0, left: bandLeft,
          width: `calc(${bandRight} - ${bandLeft})`, minWidth: 4,
          borderRadius: 7, bgcolor: 'success.main', opacity: 0.45,
        }}
      />
      <Box
        data-testid={`marker-${name}`}
        sx={{
          position: 'absolute', top: -3, bottom: -3, left: pos(value), width: 4, ml: '-2px',
          borderRadius: 2, bgcolor: 'error.main',
        }}
      />
    </Box>
  );
};

const Section = ({ title, children }) => (
  <Box sx={{ mt: 2.5 }}>
    <Typography variant="overline" component="h3" color="text.secondary" sx={{ display: 'block', lineHeight: 2 }}>
      {title}
    </Typography>
    {children}
  </Box>
);

const ExplanationView = ({ explanation, verdict, score, nested = false }) => {
  const { t } = useTranslation();
  if (!explanation) return null;

  const {
    threshold, confidence, differing = [], matching = [], hard = [], caveats = [], reasons = [], retest,
  } = explanation;
  const shownScore = score !== undefined && score !== null ? score : explanation.score;
  const featureLabel = (name) => {
    const d = describeFeature(name, t);
    return d ? t(d.key, d.params) : name;
  };

  return (
    <Box>
      <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
        {verdict && (
          <Chip
            label={t(`explain.verdict.${verdict}`)}
            color={verdictColor[verdict] || 'default'}
            size={nested ? 'small' : 'medium'}
          />
        )}
        <Typography variant="body1">
          {t('explain.scoreLine', {
            score: Number.isFinite(shownScore) ? shownScore.toFixed(2) : '-',
            threshold: Number.isFinite(threshold) ? threshold.toFixed(2) : '-',
          })}
        </Typography>
      </Stack>

      {confidence && (
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
          {t('explain.confidence', {
            profileSamples: confidence.profileSamples,
            calibrationSamples: confidence.calibrationSamples,
            keystrokes: confidence.keystrokes,
          })}
        </Typography>
      )}

      {reasons.length > 0 && (
        <Stack spacing={0.5} sx={{ mt: 1.5 }}>
          {reasons.map((key) => (
            <Typography key={key} variant="body2">{t(`explain.reason.${key}`)}</Typography>
          ))}
        </Stack>
      )}

      {hard.length > 0 && (
        <Section title={t('explain.hardTitle')}>
          <Stack spacing={0.5}>
            {hard.map((h) => (
              <Typography key={h.key} variant="body2">
                {t(`explain.hard.${h.key}`, { value: formatPercent(h.value), limit: formatPercent(h.limit) })}
              </Typography>
            ))}
          </Stack>
        </Section>
      )}

      {differing.length > 0 && (
        <Section title={t('explain.differingTitle')}>
          <Stack spacing={1.75} component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {differing.map((f) => {
              const range = formatRange(f.name, f.low, f.high);
              const { low, high } = clampRange(f.name, f.low, f.high);
              const sentence = `${featureLabel(f.name)}: ${t('explain.differs', {
                value: formatValue(f.name, f.value),
                low: formatValue(f.name, low),
                high: formatValue(f.name, high),
                range,
                samples: f.samples,
              })}`;
              return (
                <Box component="li" key={f.name}>
                  <Typography variant="body2">{sentence}</Typography>
                  <RangeBar name={f.name} value={f.value} low={low} high={high} label={sentence} />
                </Box>
              );
            })}
          </Stack>
        </Section>
      )}

      {matching.length > 0 && (
        <Section title={t('explain.matchingTitle')}>
          <Stack spacing={0.5} component="ul" sx={{ m: 0, p: 0, listStyle: 'none' }}>
            {matching.map((f) => (
              <Typography component="li" key={f.name} variant="body2" color="text.secondary">
                {`${featureLabel(f.name)}: ${t('explain.matches', {
                  value: formatValue(f.name, f.value),
                  range: formatRange(f.name, f.low, f.high),
                  samples: f.samples,
                })}`}
              </Typography>
            ))}
          </Stack>
        </Section>
      )}

      {caveats.length > 0 && (
        <Alert severity="info" sx={{ mt: 2.5 }}>
          <Typography variant="subtitle2">{t('explain.caveatsTitle')}</Typography>
          <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
            {caveats.map((c) => <li key={c}>{t(`explain.caveat.${c}`)}</li>)}
          </Box>
        </Alert>
      )}

      {retest && !nested && (
        <>
          <Divider sx={{ my: 3 }} />
          <Typography variant="h6" component="h3" sx={{ mb: 1 }}>{t('explain.retestTitle')}</Typography>
          <ExplanationView explanation={retest.explanation} verdict={retest.verdict} score={retest.score} nested />
        </>
      )}
    </Box>
  );
};

export default ExplanationView;
