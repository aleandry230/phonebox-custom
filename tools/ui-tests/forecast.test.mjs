// node tools/ui-tests/forecast.test.mjs
import assert from 'node:assert/strict';
import { forecast } from '../../android/app/src/main/assets/www/forecast.js';
const H = 3600e3, now = 1e12, win = 5 * 3600;
// 3h elapsed, 60% used (61% in 3h -> 1.92h to 100%, 2h left -> runs out)
assert.equal(forecast(14, win, now + 1.85 * H, now).kind, 'safe');
const r = forecast(61, win, now + 2 * H, now);
assert.equal(r.kind, 'runout'); assert.ok(Math.abs(r.at - (now + (39 / 61) * 3 * H)) < 1);
assert.equal(forecast(100, win, now + H, now).kind, 'limit');
assert.equal(forecast(0, win, now + H, now).kind, 'safe');
assert.equal(forecast(10, 0, now + H, now), null);
console.log('forecast ok');
