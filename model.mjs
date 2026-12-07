export const DEFAULTS = {sex:'female', race:'all', jewish:true, jewishPercent:9.5, heightOn:true, height:66, encounters:20, customCircle:false, circlePercent:5};
export const ALL_STUDENTS = {...DEFAULTS, sex:'all', jewish:false, heightOn:false};
export function clamp(value, min, max, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}
export function normalize(input, campus) {
  return {
    sex: ['all','male','female'].includes(input.sex) ? input.sex : DEFAULTS.sex,
    race: input.race === 'all' || campus.groups.some(g => g.id === input.race) ? input.race : 'all',
    jewish: input.jewish === true, jewishPercent: clamp(input.jewishPercent,0,100,9.5),
    heightOn: input.heightOn === true, height: Math.round(clamp(input.height,54,78,66)),
    encounters: Math.round(clamp(input.encounters,0,200,20)),
    customCircle: input.customCircle === true, circlePercent:clamp(input.circlePercent,0,100,5)
  };
}
export function encounterProbability(p, m) {
  if (m <= 0 || p <= 0) return 0;
  if (p >= 1) return 1;
  return -Math.expm1(m * Math.log1p(-p));
}
export function calculate(input, campus, heights) {
  const s = normalize(input, campus);
  const sexes = s.sex === 'all' ? ['male','female'] : [s.sex];
  const groups = campus.groups.filter(g => s.race === 'all' || g.id === s.race);
  const sexCount = sexes.reduce((n,k) => n + campus[k+'Total'], 0);
  const joint = Object.fromEntries(sexes.map(k => [k, groups.reduce((n,g) => n+g[k],0)]));
  const raceCount = Object.values(joint).reduce((a,b) => a+b,0);
  const religionShare = s.jewish ? s.jewishPercent / 100 : 1;
  const religionCount = raceCount * religionShare;
  // Apply each sex-specific height proxy to the observed campus joint count.
  // This preserves the nesting of every demographic restriction.
  const count = sexes.reduce((n,k) => n + joint[k] * religionShare * (s.heightOn ? heights.groups[k].shares[String(s.height)] : 1),0);
  const share = count/campus.total;
  const encounterShare = s.customCircle ? s.circlePercent/100 : share;
  return {state:s, sexCount, raceCount, religionCount, count, share, modeled:s.jewish||s.heightOn,
    heightShare: religionCount > 0 ? count/religionCount : null,
    encounterShare, encounterChance: encounterProbability(encounterShare,s.encounters)};
}
export function comparisons(s, campus, heights) {
  const current = calculate(s,campus,heights).count;
  const possibilities = [
    ['sex','Include all reported sexes',{sex:'all'},s.sex!=='all'],
    ['race','Remove the race/ethnicity filter',{race:'all'},s.race!=='all'],
    ['jewish','Remove the Jewish-partner preference',{jewish:false},s.jewish],
    ['height','Remove the minimum height',{heightOn:false},s.heightOn]
  ];
  return possibilities.filter(x=>x[3]).map(([key,label,patch])=>({key,label,patch,count:calculate({...s,...patch},campus,heights).count,gain:calculate({...s,...patch},campus,heights).count-current})).sort((a,b)=>b.gain-a.gain);
}
