export interface ExpressiveShapeSpec {
  id: string;
  label: string;
  path: string;
}

function buildCookiePath(
  lobes: number,
  minR: number,
  amp: number,
  power = 0.75,
  phase = -Math.PI / 2
): string {
  const steps = 72;
  const parts: string[] = [];
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2 + phase;
    const wave = Math.pow(Math.abs(Math.sin((lobes / 2) * theta)), power);
    const r = minR + amp * wave;
    const x = 20 + r * Math.cos(theta);
    const y = 20 + r * Math.sin(theta);
    parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return `${parts.join(' ')} Z`;
}

function buildWavePath(
  lobes: number,
  baseR: number,
  amp: number,
  phase = -Math.PI / 2
): string {
  const steps = 72;
  const parts: string[] = [];
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2 + phase;
    const r = baseR + amp * Math.cos(lobes * theta);
    const x = 20 + r * Math.cos(theta);
    const y = 20 + r * Math.sin(theta);
    parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return `${parts.join(' ')} Z`;
}

function buildStarBurstPath(
  points: number,
  outerR: number,
  innerR: number,
  phase = -Math.PI / 2
): string {
  const total = points * 2;
  const parts: string[] = [];
  for (let i = 0; i < total; i++) {
    const theta = (i / total) * Math.PI * 2 + phase;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = 20 + r * Math.cos(theta);
    const y = 20 + r * Math.sin(theta);
    parts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(2)},${y.toFixed(2)}`);
  }
  return `${parts.join(' ')} Z`;
}

export const EXPRESSIVE_SHAPES: ExpressiveShapeSpec[] = [
  {
    id: 'seven-cookie',
    label: '7-sided cookie',
    path: buildWavePath(7, 16.4, 2.55),
  },
  {
    id: 'four-cookie',
    label: '4-sided cookie',
    path: buildCookiePath(4, 13.6, 5.1, 0.85, Math.PI / 4),
  },
  {
    id: 'six-cookie',
    label: '6-sided cookie',
    path: buildCookiePath(6, 15.0, 3.8, 0.72),
  },
  {
    id: 'diamond-burst',
    label: 'Diamond',
    path: buildWavePath(8, 15.8, 3.0),
  },
  {
    id: 'clamshell',
    label: 'Clamshell',
    path: buildWavePath(4, 15.4, 3.1, Math.PI / 4),
  },
  {
    id: 'gem-pentagon',
    label: 'Gem',
    path: buildWavePath(6, 16.2, 2.4),
  },
  {
    id: 'nine-cookie',
    label: '9-sided cookie',
    path: buildCookiePath(9, 15.6, 3.1, 0.75),
  },
  {
    id: 'sunny',
    label: 'Sunny',
    path: buildWavePath(12, 16.5, 2.2),
  },
  {
    id: 'sharp-burst',
    label: 'Starburst',
    path: buildStarBurstPath(12, 19.0, 13.2),
  },
  {
    id: 'very-sunny',
    label: 'Very sunny',
    path: buildWavePath(10, 16.2, 2.55),
  },
];

export function getDailyExpressiveShape(date = new Date()): ExpressiveShapeSpec {
  const localDayNumber = Math.floor(
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() / 86400000
  );
  const idx =
    ((localDayNumber % EXPRESSIVE_SHAPES.length) + EXPRESSIVE_SHAPES.length) %
    EXPRESSIVE_SHAPES.length;
  return EXPRESSIVE_SHAPES[idx];
}

