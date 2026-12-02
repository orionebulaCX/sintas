import { useEffect, useState } from 'react';
import { kvGet, kvSet } from '../lib/db';
import { Back, Section } from '../components';
import { L, t } from '../i18n';

// Approximate energy per kg as stored (edible portion). Planning figures, not lab values.
const FOODS: { id: string; name: { en: string; id: string }; kcalKg: number }[] = [
  { id: 'rice', name: { en: 'Rice (dry)', id: 'Beras' }, kcalKg: 3600 },
  { id: 'noodles', name: { en: 'Instant noodles', id: 'Mi instan' }, kcalKg: 4500 },
  { id: 'gaplek', name: { en: 'Dried cassava / gaplek', id: 'Gaplek / tiwul kering' }, kcalKg: 3400 },
  { id: 'cassava', name: { en: 'Fresh cassava', id: 'Singkong segar' }, kcalKg: 1600 },
  { id: 'sweetpotato', name: { en: 'Fresh sweet potato', id: 'Ubi jalar segar' }, kcalKg: 860 },
  { id: 'sago', name: { en: 'Sago starch', id: 'Tepung sagu' }, kcalKg: 3550 },
  { id: 'corn', name: { en: 'Dry corn kernels', id: 'Jagung pipil kering' }, kcalKg: 3650 },
  { id: 'flour', name: { en: 'Wheat flour', id: 'Tepung terigu' }, kcalKg: 3640 },
  { id: 'biscuit', name: { en: 'Biscuits', id: 'Biskuit' }, kcalKg: 4500 },
  { id: 'peanut', name: { en: 'Peanuts', id: 'Kacang tanah' }, kcalKg: 5670 },
  { id: 'beans', name: { en: 'Dry beans (mung/soy)', id: 'Kacang hijau/kedelai kering' }, kcalKg: 3500 },
  { id: 'cannedfish', name: { en: 'Canned fish', id: 'Ikan kaleng' }, kcalKg: 1800 },
  { id: 'driedfish', name: { en: 'Salted dried fish', id: 'Ikan asin' }, kcalKg: 2900 },
  { id: 'sugar', name: { en: 'Sugar', id: 'Gula' }, kcalKg: 3870 },
  { id: 'oil', name: { en: 'Cooking oil', id: 'Minyak goreng' }, kcalKg: 8840 },
  { id: 'milkpowder', name: { en: 'Milk powder', id: 'Susu bubuk' }, kcalKg: 4960 },
];

interface Row { food: string; kg: number }
interface RState { people: number; kcal: number; rows: Row[]; water: number }
const initial: RState = { people: 4, kcal: 2100, rows: [{ food: 'rice', kg: 10 }, { food: 'noodles', kg: 1 }, { food: 'oil', kg: 1 }], water: 40 };

export default function Ration() {
  const [s, setS] = useState<RState>(initial);
  useEffect(() => { kvGet<RState>('ration').then((r) => r && setS(r)); }, []);
  const save = (n: RState) => { setS(n); kvSet('ration', n); };
  const total = s.rows.reduce((a, r) => a + (FOODS.find((f) => f.id === r.food)?.kcalKg || 0) * (r.kg || 0), 0);
  const daily = Math.max(1, s.people) * Math.max(800, s.kcal);
  const days = total / daily;
  const waterDaily = Math.max(1, s.people) * 3;
  return (
    <>
      <Back />
      <h1>{t('ration')}</h1>
      <label className="f">{t('people')}<input type="number" min={1} value={s.people} onChange={(e) => save({ ...s, people: Math.max(1, +e.target.value || 1) })} /></label>
      <label className="f">{t('kcalPerson')}<input type="number" min={800} step={100} value={s.kcal} onChange={(e) => save({ ...s, kcal: +e.target.value || 2100 })} /></label>

      <Section title={t('stock')}>
        <table className="table">
          <tbody>
            {s.rows.map((r, i) => (
              <tr key={i}>
                <td>
                  <select aria-label={t('stock')} value={r.food} onChange={(e) => { const rows = [...s.rows]; rows[i] = { ...r, food: e.target.value }; save({ ...s, rows }); }}>
                    {FOODS.map((f) => <option key={f.id} value={f.id}>{L(f.name)}</option>)}
                  </select>
                </td>
                <td style={{ width: 110 }}><input aria-label={t('kg')} type="number" min={0} step={0.5} value={r.kg} onChange={(e) => { const rows = [...s.rows]; rows[i] = { ...r, kg: +e.target.value }; save({ ...s, rows }); }} /></td>
                <td style={{ width: 34 }}>{t('kg')}</td>
                <td style={{ width: 44 }}><button className="iconbtn" aria-label="✕" onClick={() => save({ ...s, rows: s.rows.filter((_, j) => j !== i) })}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="btns"><button className="btn ghost" onClick={() => save({ ...s, rows: [...s.rows, { food: 'rice', kg: 1 }] })}>{t('addItem')}</button></div>
        <p className="muted" style={{ marginTop: 18 }}>{t('lasts')}</p>
        <div className="big-answer">{days >= 1 ? days.toFixed(days < 10 ? 1 : 0) : days.toFixed(2)} {t('days')}</div>
        <p className="small muted">{Math.round(total).toLocaleString()} kcal ÷ {daily.toLocaleString()} kcal/{t('days').replace(/s$/, '')}</p>
      </Section>

      <Section title={t('waterNeed')}>
        <div className="big-answer">{waterDaily} L</div>
        <label className="f">{t('waterStock')}<input type="number" min={0} value={s.water} onChange={(e) => save({ ...s, water: +e.target.value || 0 })} /></label>
        <p>{t('waterLasts')} <b>{(s.water / waterDaily).toFixed(1)} {t('days')}</b></p>
        <p className="small muted"><a href="#/g/water-rationing">Sphere: 15 L/person/day for drinking, cooking and hygiene.</a></p>
      </Section>
    </>
  );
}
