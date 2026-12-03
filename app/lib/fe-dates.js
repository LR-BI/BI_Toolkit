// Academic year, ILR period, funding age and QAR hybrid end year.
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// 2026 to 2027 timetable (DfE). [return, close date, reference date]
export const RETURNS_2026 = [
  ['R01', '2026-09-04', ''], ['R02', '2026-10-06', ''], ['R03', '2026-11-05', ''],
  ['R04', '2026-12-04', '2026-11-01'], ['R05', '2027-01-07', ''], ['R06', '2027-02-04', '2027-01-01'],
  ['R07', '2027-03-04', ''], ['R08', '2027-04-06', ''], ['R09', '2027-05-07', ''],
  ['R10', '2027-06-04', '2027-05-01'], ['R11', '2027-07-06', ''], ['R12', '2027-08-05', ''],
  ['R13', '2027-09-14', '2027-07-31'], ['R14', '2027-10-21', '2027-07-31'],
];

// Dates as plain {y,m,d} from yyyy-mm-dd, so no time zone drift
export function parse(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
}
export const fmt = (p) => p.d + ' ' + MONTHS[p.m - 1] + ' ' + p.y;
export const fmtIso = (s) => fmt(parse(s));
export const ayStart = (p) => (p.m >= 8 ? p.y : p.y - 1);
export const label = (y) => String(y).slice(2) + '/' + String(y + 1).slice(2);
export const calocc = (y) => String((y + 1) % 100).padStart(2, '0'); // 26/27 -> 27
export const period = (p) => ((p.m + 4) % 12) + 1;
const toUtc = (p) => Date.UTC(p.y, p.m - 1, p.d);
export function age(dob, on) {
  let a = on.y - dob.y;
  if (on.m < dob.m || (on.m === dob.m && on.d < dob.d)) a--;
  return a;
}
export function todayIso() {
  const t = new Date();
  return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
}

export function academicYear(iso) {
  const p = parse(iso);
  if (!p) return null;
  const y = ayStart(p), per = period(p);
  const days = Math.floor((toUtc(p) - Date.UTC(y, 7, 1)) / 86400000);
  const r = y === 2026 ? RETURNS_2026[per - 1] : null;
  return {
    label: label(y),
    calocc: calocc(y),
    range: '1 Aug ' + y + ' to 31 Jul ' + (y + 1),
    period: 'P' + String(per).padStart(2, '0') + ' (' + MONTHS[p.m - 1] + ')',
    week: String(Math.floor(days / 7) + 1),
    ret: r
      ? 'First collected in ' + r[0] + ', which closes ' + fmtIso(r[1]) + '. Last chance to change it for funding: R14, closes ' + fmtIso(RETURNS_2026[13][1]) + '.'
      : 'First collected in R' + String(per).padStart(2, '0') + ' of ' + label(y) + '. Exact close dates only loaded for 26/27.',
  };
}

export function fundingAge(dobIso, ayYear, atIso) {
  const dob = parse(dobIso);
  if (!dob) return { err: '' };
  const aug = { y: ayYear, m: 8, d: 31 };
  if (toUtc(dob) > toUtc(aug)) return { err: 'Date of birth is after 31 August ' + ayYear };
  const a = age(dob, aug), at = parse(atIso);
  return {
    err: '',
    aug: String(a),
    band: a < 16 ? 'Under 16' : a < 19 ? '16 to 18' : '19+',
    at: at ? (toUtc(at) < toUtc(dob) ? 'Before birth' : String(age(dob, at))) : '-',
  };
}

export function hybridEndYear(pedIso, aedIso, achIso, rep, fm36) {
  const ped = parse(pedIso), aed = parse(aedIso), ach = parse(achIso);
  if (!ped) return { err: 'Planned end date is needed' };
  const parts = [['planned end year', ayStart(ped)], ['reporting year', rep]];
  if (aed) parts.push(['actual end year', ayStart(aed)]);
  if (fm36 && ach) parts.push(['achievement year', ayStart(ach)]);
  const max = Math.max(...parts.map((x) => x[1]));
  const wins = parts.filter((x) => x[1] === max).map((x) => x[0]);
  let why = 'Counts in ' + label(max) + ' because the ' + wins.join(' and the ') + (wins.length > 1 ? ' are' : ' is') + ' the latest. ';
  why += parts.map((x) => x[0] + ': ' + label(x[1])).join(' · ');
  if (!aed && max === rep) why += ". No actual end date, so if the learner is still continuing they won't be in this year's QAR as a leaver.";
  return { err: '', year: label(max) + ' (CALOCC ' + calocc(max) + ')', why };
}

export function returnsTable(today = todayIso()) {
  let nextDone = false;
  return RETURNS_2026.map((r, i) => {
    const now = !nextDone && r[1] >= today;
    if (now) nextDone = true;
    return {
      name: r[0] + (now ? ' (next)' : ''),
      covers: i < 12 ? MONTHS[(i + 7) % 12] + ' ' + (i < 5 ? 2026 : 2027) : 'Year-end',
      closes: fmtIso(r[1]),
      ref: r[2] ? fmtIso(r[2]) : '',
      now,
    };
  });
}

export const SQL_AY = `-- Academic year from a date (Aug to Jul)
SELECT
    YEAR(DATEADD(MONTH, -7, d.DT))                    AS AY_Start_Year,   -- 2026
    RIGHT(CAST(YEAR(DATEADD(MONTH, -7, d.DT))     AS varchar(4)), 2) + '/' +
    RIGHT(CAST(YEAR(DATEADD(MONTH, -7, d.DT)) + 1 AS varchar(4)), 2) AS AY_Label, -- '26/27'
    (YEAR(DATEADD(MONTH, -7, d.DT)) + 1) % 100        AS CALOCC,          -- 27, the 2-digit year code EBS uses
    (MONTH(d.DT) + 4) % 12 + 1                        AS ILR_Period       -- Aug = 1, Jul = 12
FROM (SELECT CAST(GETDATE() AS date) AS DT) d;`;

export const SQL_AGE = `-- Age in whole years on a date. Safe for 29 Feb birthdays.
-- @AYStart = academic year start year, e.g. 2026
SELECT
    (CONVERT(int, CONVERT(char(8), DATEFROMPARTS(@AYStart, 8, 31), 112))
   - CONVERT(int, CONVERT(char(8), p.DATE_OF_BIRTH, 112))) / 10000 AS Age_31_Aug
FROM PEOPLE p;`;

export const SQL_HEY = `-- QAR hybrid end year (as AY start year). @ReportingYear e.g. 2026
-- Achievement year only for apprenticeship standards (FM36)
SELECT
    (SELECT MAX(v) FROM (VALUES
        (YEAR(DATEADD(MONTH, -7, a.PlannedEndDate))),
        (YEAR(DATEADD(MONTH, -7, a.ActualEndDate))),
        (CASE WHEN a.FundModel = 36 THEN YEAR(DATEADD(MONTH, -7, a.AchDate)) END),
        (@ReportingYear)
    ) x(v)) AS Hybrid_End_Year
FROM aims a;  -- swap in your table and column names`;
