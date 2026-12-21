export type Season = 'Spring' | 'Summer' | 'Autumn' | 'Winter';
export type Weather = 'Clear' | 'Rain' | 'Snow' | 'Cold snap';

export interface ColonyConditions {
  day: number;
  hour: number;
  season: Season;
  weather: Weather;
  temperature: number;
}

// A day lasts four real-time minutes at normal simulation speed.
export const SECONDS_PER_DAY = 240;

export function getColonyConditions(seconds: number): ColonyConditions {
  const time = Math.max(0, seconds);
  const day = Math.floor(time / SECONDS_PER_DAY);
  const hour = (time % SECONDS_PER_DAY) * 24 / SECONDS_PER_DAY;
  const seasonIndex = Math.floor(day / 12) % 4;
  const season = (['Spring', 'Summer', 'Autumn', 'Winter'] as const)[seasonIndex];
  const roll = ((Math.imul(day + 17, 1103515245) + 12345) >>> 0) / 4294967296;
  const weather: Weather = season === 'Winter' && roll < 0.28 ? 'Cold snap'
    : season === 'Winter' && roll < 0.75 ? 'Snow'
    : roll < 0.25 ? 'Rain' : 'Clear';
  const base = [14, 25, 12, -3][seasonIndex];
  const daily = 5 * Math.cos((hour - 14) * Math.PI / 12);
  const weatherOffset = weather === 'Cold snap' ? -12 : weather === 'Snow' ? -3 : weather === 'Rain' ? -2 : 0;
  return { day: day + 1, hour, season, weather, temperature: Math.round(base + daily + weatherOffset) };
}
