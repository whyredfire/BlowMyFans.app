/** A point on a fan curve: `speed` runs from 0 (minimum RPM) to 1 (maximum RPM). */
export interface CurvePoint {
  id: number;
  temperature: number;
  speed: number;
}

export const temperatureRange = { min: 30, max: 110 } as const;

const minimumPointGap = 2;

export const defaultPoints: CurvePoint[] = [
  { id: 0, temperature: 45, speed: 0 },
  { id: 1, temperature: 60, speed: 0.25 },
  { id: 2, temperature: 75, speed: 0.6 },
  { id: 3, temperature: 90, speed: 1 },
];

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const steffenSlope = (points: CurvePoint[], index: number) => {
  const previous = points[index - 1];
  const point = points[index];
  const next = points[index + 1];

  if (!previous || !point || !next) {
    return 0;
  }

  const h0 = point.temperature - previous.temperature;
  const h1 = next.temperature - point.temperature;
  const s0 = (point.speed - previous.speed) / h0;
  const s1 = (next.speed - point.speed) / h1;

  if (s0 <= 0 || s1 <= 0) {
    return 0;
  }

  const parabolic = (s0 * h1 + s1 * h0) / (h0 + h1);

  return 2 * Math.min(s0, s1, 0.5 * parabolic);
};

/**
 * The curve's speed at a temperature, as the app computes it: a monotone cubic Hermite curve
 * through every point that never overshoots, flat beyond the first and last points.
 */
export const speedAt = (points: CurvePoint[], celsius: number) => {
  const [first] = points;
  const last = points.at(-1);

  if (!first || !last) {
    return 1;
  }

  if (celsius <= first.temperature) {
    return first.speed;
  }

  if (celsius >= last.temperature) {
    return last.speed;
  }

  const index = points.findLastIndex((point) => point.temperature <= celsius);
  const a = points[index];
  const b = points[index + 1];

  if (!a || !b) {
    return last.speed;
  }

  const width = b.temperature - a.temperature;
  const t = (celsius - a.temperature) / width;
  const t2 = t * t;
  const t3 = t2 * t;

  const value =
    (2 * t3 - 3 * t2 + 1) * a.speed +
    (t3 - 2 * t2 + t) * width * steffenSlope(points, index) +
    (-2 * t3 + 3 * t2) * b.speed +
    (t3 - t2) * width * steffenSlope(points, index + 1);

  return clamp(value, 0, 1);
};

/**
 * Moves a point between its neighbours' temperatures. Raising it lifts later points to at least
 * its speed; lowering it brings earlier points down to at most its speed.
 */
export const movePoint = (
  points: CurvePoint[],
  id: number,
  temperature: number,
  speed: number
) => {
  const index = points.findIndex((point) => point.id === id);

  if (index === -1) {
    return points;
  }

  const previous = points[index - 1];
  const next = points[index + 1];

  const lower = previous
    ? previous.temperature + minimumPointGap
    : temperatureRange.min;

  const upper = next
    ? next.temperature - minimumPointGap
    : temperatureRange.max;

  const newSpeed = clamp(speed, 0, 1);

  return points.map((point, i) => {
    if (i === index) {
      return {
        ...point,
        temperature: Math.round(clamp(temperature, lower, upper)),
        speed: newSpeed,
      };
    }

    return i > index
      ? { ...point, speed: Math.max(point.speed, newSpeed) }
      : { ...point, speed: Math.min(point.speed, newSpeed) };
  });
};

/** Adds a point unless it's too close to another, keeping its speed between its neighbours'. */
export const addPoint = (
  points: CurvePoint[],
  temperature: number,
  speed: number
) => {
  const celsius = Math.round(temperature);

  if (celsius < temperatureRange.min || celsius > temperatureRange.max) {
    return points;
  }

  if (
    points.some(
      (point) => Math.abs(point.temperature - celsius) < minimumPointGap
    )
  ) {
    return points;
  }

  const after = points.findIndex((point) => point.temperature > celsius);
  const at = after === -1 ? points.length : after;
  const floor = points[at - 1]?.speed ?? 0;
  const ceiling = points[at]?.speed ?? 1;
  const id = Math.max(...points.map((point) => point.id)) + 1;

  return points.toSpliced(at, 0, {
    id,
    temperature: celsius,
    speed: clamp(speed, floor, ceiling),
  });
};

/** Removes a point, keeping at least two. */
export const removePoint = (points: CurvePoint[], id: number) =>
  points.length > 2 ? points.filter((point) => point.id !== id) : points;
