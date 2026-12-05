import { render, screen } from '@testing-library/react';
import i18n from '../i18n';
import ExplanationView from './ExplanationView';

beforeAll(() => i18n.changeLanguage('en'));

const base = {
  threshold: 1.5, score: 3.2,
  confidence: { profileSamples: 8, calibrationSamples: 3, keystrokes: 640 },
  differing: [], matching: [], hard: [], caveats: ['device'], reasons: ['scoreAboveThreshold'],
};

test('ExplanationView renders differing feature sentence', () => {
  render(
    <ExplanationView
      verdict="suspicious"
      explanation={{
        ...base,
        differing: [{ name: 'shift.leftShare', value: 0.95, low: 0.1, high: 0.3, z: 6, samples: 6 }],
      }}
    />
  );
  expect(screen.getByText(/Left Shift/)).toBeInTheDocument();
  expect(screen.getByText(/95 %/)).toBeInTheDocument();
  expect(screen.getByText(/10–30 %/)).toBeInTheDocument();
});

test('ExplanationView formats key pairs in ms and collapses an equal range', () => {
  render(
    <ExplanationView
      explanation={{
        ...base,
        differing: [{ name: 'flight.pair.KeyD>Digit5', value: 210.4, low: 120, high: 120, z: 4, samples: 5 }],
      }}
    />
  );
  expect(screen.getByText(/D → 5/)).toBeInTheDocument();
  expect(screen.getByText(/210 ms/)).toBeInTheDocument();
  expect(screen.queryByText(/120–120/)).not.toBeInTheDocument();
});

test('ExplanationView falls back to the raw name and shows hard signals and the retest', () => {
  render(
    <ExplanationView
      verdict="uncertain"
      explanation={{
        ...base,
        hard: [{ key: 'paste', value: 0.8, limit: 0.5 }],
        differing: [{ name: 'mystery.feature', value: 2, low: 1, high: 1.5, z: 3, samples: 5 }],
        retest: { verdict: 'match', score: 0.4, explanation: { ...base, score: 0.4, reasons: ['scoreWithinThreshold'], caveats: [] } },
      }}
    />
  );
  expect(screen.getByText(/mystery\.feature/)).toBeInTheDocument();
  expect(screen.getByText(/80 %/)).toBeInTheDocument();
  expect(screen.getByText(/retest/i)).toBeInTheDocument();
});

test('ExplanationView clamps ranges: ms never below 0, shares within 0–100 %', () => {
  render(
    <ExplanationView
      explanation={{
        ...base,
        differing: [
          { name: 'dwell.letter', value: 150, low: -30, high: 100, z: 4, samples: 5 },
          { name: 'shift.leftShare', value: 0.5, low: -0.2, high: 1.3, z: 3, samples: 5 },
        ],
      }}
    />
  );
  expect(screen.getByText(/0–100 ms/)).toBeInTheDocument();
  expect(screen.getByText(/0–100 %/)).toBeInTheDocument();
  expect(screen.queryByText(/-30/)).not.toBeInTheDocument();
  expect(screen.queryByText(/130/)).not.toBeInTheDocument();
});

test('ExplanationView labels the insert share feature', () => {
  render(
    <ExplanationView
      explanation={{
        ...base,
        matching: [{ name: 'insert.share', value: 0.12, low: 0.05, high: 0.2, samples: 4 }],
      }}
    />
  );
  expect(screen.queryByText(/insert\.share/)).not.toBeInTheDocument();
  expect(screen.getByText(/12 %/)).toBeInTheDocument();
});
