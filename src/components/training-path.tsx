import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import type { TrainingPath } from '@/engine/path';

import { usePalette } from './theme';

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const HEIGHT = 150;
const PAD = 10;

type Pt = [number, number];

function smooth(points: Pt[]) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M${points[0][0]} ${points[0][1]}`;
  let d = `M${points[0][0]} ${points[0][1]}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

export function TrainingPathChart({ path }: { path: TrainingPath }) {
  const c = usePalette();
  const [width, setWidth] = useState(0);
  const values = path.ready ? [...path.high, ...path.current, ...path.projection] : path.current;
  const top = Math.max(1, ...values) * 1.12;
  const x = (d: number) => PAD + (d / 6) * (width - PAD * 2);
  const y = (v: number) => HEIGHT - PAD - (v / top) * (HEIGHT - PAD * 2);
  const today = path.today;
  const now: Pt = [x(today), y(path.current[today] ?? 0)];

  let band = '';
  let edgeHigh = '';
  let edgeLow = '';
  let projection = '';
  if (path.ready && width > 0) {
    const highPts = path.high.map((v, d): Pt => [x(d), y(v)]);
    const lowPts = path.low.map((v, d): Pt => [x(d), y(v)]);
    edgeHigh = smooth(highPts);
    edgeLow = smooth(lowPts);
    const back = smooth([...lowPts].reverse()).replace(/^M/, 'L');
    band = `${edgeHigh} ${back} Z`;
    projection = smooth(path.projection.map((v, i): Pt => [x(today + i), y(v)]));
  }
  const line = width > 0 ? smooth(path.current.map((v, d): Pt => [x(d), y(v)])) : '';

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={HEIGHT}>
          {[0.25, 0.5, 0.75].map((f) => (
            <Line key={f} x1={PAD} x2={width - PAD} y1={PAD + f * (HEIGHT - PAD * 2)} y2={PAD + f * (HEIGHT - PAD * 2)} stroke={c.border} strokeWidth={1} strokeDasharray="2 6" />
          ))}
          {band !== '' && <Path d={band} fill={c.accent} fillOpacity={0.16} />}
          {edgeHigh !== '' && <Path d={edgeHigh} stroke={c.accent} strokeOpacity={0.35} strokeWidth={1} fill="none" />}
          {edgeLow !== '' && <Path d={edgeLow} stroke={c.accent} strokeOpacity={0.35} strokeWidth={1} fill="none" />}
          {projection !== '' && today < 6 && <Path d={projection} stroke={c.accent} strokeWidth={2.5} strokeDasharray="5 6" strokeLinecap="round" fill="none" />}
          <Path d={line} stroke={c.accent} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <Circle cx={now[0]} cy={now[1]} r={10} fill={c.accent} fillOpacity={0.28} />
          <Circle cx={now[0]} cy={now[1]} r={6} fill="#FFFFFF" stroke={c.accent} strokeWidth={2} />
        </Svg>
      )}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: PAD - 5, marginTop: 4 }}>
        {DAYS.map((d, i) => (
          <Text key={i} style={{ width: 10, textAlign: 'center', fontSize: 12, fontWeight: i === today ? '700' : '500', color: i === today ? c.text : c.muted }}>
            {d}
          </Text>
        ))}
      </View>
    </View>
  );
}
