import { buildSnapshot, withRealForecast } from '../js/model.js';
import { DEFAULT_CONFIG, DEFAULT_DEMO } from '../js/defaults.js';

const TODAY = '2026-12-23';
const NOW = Date.parse('2026-12-23T12:00:00+01:00');
const own = () => ({ ...structuredClone(DEFAULT_CONFIG), farm: { ...DEFAULT_CONFIG.farm, areaHa: 40 } });
const addDays = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const smhiDays = (n, w) => Array.from({ length: n }, (_, i) => ({ date: addDays(TODAY, i), tMin: 1, tMax: 4, rain: 0, wind: 3, et0: 0.3, symbol: 3, ...w(i) }));

export const without_smhi_the_demo_weather_stays = () => {
  const s = buildSnapshot(own(), [], DEFAULT_DEMO, TODAY, NOW, null, null);
  if (s.weatherSource !== 'demo') throw new Error(s.weatherSource);
};

export const smhi_days_replace_the_forecast_by_date = () => {
  const days = smhiDays(10, (i) => ({ rain: i === 2 ? 12.34 : 0 }));
  const s = buildSnapshot(own(), [], DEFAULT_DEMO, TODAY, NOW, null, days);
  if (s.weatherSource !== 'smhi') throw new Error(s.weatherSource);
  const f = s.weather.forecast;
  if (f[0].date !== TODAY) throw new Error(`first day ${f[0].date}`);
  if (f[2].rain !== 12.3) throw new Error(`rain ${f[2].rain}`);
  if (f.some((d) => d.et0 !== 0.3)) throw new Error('et0 not from SMHI');
};

export const real_rain_in_the_forecast_cuts_the_irrigation = () => {
  const dry = buildSnapshot(own(), [], DEFAULT_DEMO, TODAY, NOW, null, smhiDays(10, () => ({ et0: 3 })));
  const wet = buildSnapshot(own(), [], DEFAULT_DEMO, TODAY, NOW, null, smhiDays(10, (i) => ({ et0: 3, rain: i === 1 ? 25 : 0 })));
  if (!(wet.plan.totalM3 < dry.plan.totalM3)) throw new Error(`wet ${wet.plan.totalM3} m3, dry ${dry.plan.totalM3} m3`);
};

export const smhi_that_misses_today_is_not_used = () => {
  const w = [{ date: '2026-12-22', rain: 1 }, { date: TODAY, rain: 2 }];
  const r = withRealForecast(w, 1, [{ date: '2026-12-24', tMin: 0, tMax: 1, rain: 9, wind: 1, et0: 0 }]);
  if (r.used !== 'demo' || r.weather !== w) throw new Error('used a forecast that does not start today');
};

export const the_past_stays_simulated = () => {
  const w = [{ date: TODAY, rain: 5 }, { date: addDays(TODAY, 1), rain: 0 }];
  const r = withRealForecast(w, 1, smhiDays(3, () => ({ rain: 7 })));
  if (r.weather[0].rain !== 5) throw new Error('changed a past day');
  if (r.weather[1].rain !== 7) throw new Error('did not use SMHI for today');
};
