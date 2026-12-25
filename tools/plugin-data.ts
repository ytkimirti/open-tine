// Writes plugin/src/Data.h, the numbers the C++ engine needs for both pianos: bun tools/plugin-data.ts
import { spec } from '../src/audio/engine.ts'; import { fxSpec } from '../src/audio/fx.ts';
if (process.argv.includes('--json')) { console.log(JSON.stringify({ ...spec(), fx: fxSpec })); process.exit(0); }
const n = (x: number | boolean) => typeof x === 'boolean' ? String(x) : Number.isInteger(x) ? `${x}` : `${x}`, list = (a: unknown): string => Array.isArray(a) ? `{${a.map(list).join(',')}}` : n(a as number);
const read = async (kind: string) => { const p = Bun.spawn(['bun', import.meta.path, '--json'], { env: { ...process.env, INSTRUMENT: kind }, stdout: 'pipe', stderr: 'inherit' }); return JSON.parse(await new Response(p.stdout).text()) as ReturnType<typeof spec> & { fx: typeof fxSpec }; };
let out = '// Made by tools/plugin-data.ts from the web version. Do not edit.\n#pragma once\n#include "Spec.h"\nnamespace tine {\n';
for (const kind of ['tine', 'reed']) {
  const s = await read(kind);
  out += `inline constexpr Key ${kind}Keys[] = {\n${s.key.map(k => '  {' + [k.f0, k.f, k.mass, k.hit, k.push, k.loss, k.zone, k.reach, k.touch, k.hears, k.hard, k.drag, k.offset, k.gap, k.least, k.drift, k.level, k.sway, k.trim, k.bend, k.way, k.plate].map(list).join(', ') + '}').join(',\n')}\n};\n`;
  out += `inline constexpr double ${kind}Weight[] = {${s.weight.join(',')}};\ninline constexpr double ${kind}Leave[] = {${s.leave.join(',')}};\ninline constexpr double ${kind}Land[] = {${s.land.join(',')}};\ninline constexpr Speaker ${kind}Speakers[] = {${s.fx.cab.map(c => list(c)).join(', ')}};\n`;
  out += `inline constexpr Spec ${kind}Spec = {${[s.reed, s.slant, s.low, s.keys].map(n).join(', ')}, ${kind}Keys, ${kind}Weight, ${kind}Leave, ${kind}Land, ${[s.stiff, s.power, s.hammer, s.soft, s.longest, s.corner, s.rails, s.shy, s.past, s.idle, s.felt, s.speed, s.microphony, s.grips, s.slips, s.pickup, s.coil, s.frame, s.damp, Object.values(s.action)].map(list).join(', ')}, {${kind}Speakers, ${s.fx.cab.length}, ${n(s.fx.lean)}, ${n(s.fx.blink)}, ${list(s.fx.flat)}}};\n`;
}
await Bun.write(new URL('../plugin/src/Data.h', import.meta.url).pathname, out + '}\n'); console.log('wrote plugin/src/Data.h');
