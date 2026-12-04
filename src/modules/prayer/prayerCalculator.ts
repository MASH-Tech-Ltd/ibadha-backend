import { CalculationMethod, Madhab } from "./prayer.interface";

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

const METHOD_PARAMS: Record<
  CalculationMethod,
  { fajrAngle: number; ishaAngle?: number; ishaMinutes?: number }
> = {
  karachi: { fajrAngle: 18, ishaAngle: 18 },
  mwl: { fajrAngle: 18, ishaAngle: 17 },
  isna: { fajrAngle: 15, ishaAngle: 15 },
  egypt: { fajrAngle: 19.5, ishaAngle: 17.5 },
  makkah: { fajrAngle: 18.5, ishaMinutes: 90 },
  tehran: { fajrAngle: 17.7, ishaAngle: 14 },
  jafari: { fajrAngle: 16, ishaAngle: 14 },
};

const HIJRI_MONTHS = [
  "Muharram",
  "Safar",
  "Rabi al-Awwal",
  "Rabi al-Thani",
  "Jumada al-Awwal",
  "Jumada al-Thani",
  "Rajab",
  "Shaban",
  "Ramadan",
  "Shawwal",
  "Dhul Qadah",
  "Dhul Hijjah",
];

const fixAngle = (a: number): number => {
  const mod = a % 360;
  return mod < 0 ? mod + 360 : mod;
};

const fixHour = (h: number): number => {
  const mod = h % 24;
  return mod < 0 ? mod + 24 : mod;
};

const julianDate = (year: number, month: number, day: number): number => {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return (
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    b -
    1524.5
  );
};

const sunPosition = (jd: number): { decl: number; eqt: number } => {
  const d = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * d);
  const q = fixAngle(280.459 + 0.98564736 * d);
  const l = fixAngle(q + 1.915 * Math.sin(g * DEG2RAD) + 0.02 * Math.sin(2 * g * DEG2RAD));
  const e = 23.439 - 0.00000036 * d;
  const ra =
    Math.atan2(Math.cos(e * DEG2RAD) * Math.sin(l * DEG2RAD), Math.cos(l * DEG2RAD)) *
    RAD2DEG /
    15;
  const decl = Math.asin(Math.sin(e * DEG2RAD) * Math.sin(l * DEG2RAD)) * RAD2DEG;
  const eqt = q / 15 - fixHour(ra);
  return { decl, eqt };
};

const sunAngleTime = (
  jd: number,
  lat: number,
  angle: number,
  time: number,
  direction: "ccw" | "cw",
): number => {
  const { decl } = sunPosition(jd + time);
  const noon = fixHour(12 - sunPosition(jd + time).eqt);
  const num =
    -Math.sin(angle * DEG2RAD) - Math.sin(decl * DEG2RAD) * Math.sin(lat * DEG2RAD);
  const den = Math.cos(decl * DEG2RAD) * Math.cos(lat * DEG2RAD);
  const ratio = Math.max(-1, Math.min(1, num / den));
  const t = (Math.acos(ratio) * RAD2DEG) / 15;
  return noon + (direction === "ccw" ? -t : t);
};

const asrTime = (jd: number, lat: number, factor: number, time: number): number => {
  const { decl } = sunPosition(jd + time);
  const angle = -Math.atan(1 / (factor + Math.tan(Math.abs(lat - decl) * DEG2RAD))) * RAD2DEG;
  return sunAngleTime(jd, lat, angle, time, "cw");
};

const formatTime24 = (hoursFloat: number): string => {
  const totalMinutes = Math.round(fixHour(hoursFloat) * 60);
  const hh = Math.floor(totalMinutes / 60) % 24;
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
};

const formatTime12 = (time24: string): string => {
  const [hhStr, mmStr] = time24.split(":");
  const hh = Number(hhStr);
  const period = hh >= 12 ? "PM" : "AM";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${mmStr} ${period}`;
};

export const gregorianToHijri = (date: Date) => {
  const jd = Math.floor(
    julianDate(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()) + 0.5,
  );
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  const monthName = HIJRI_MONTHS[month - 1] ?? "Muharram";

  return {
    day,
    month,
    monthName,
    year,
    formatted: `${day} ${monthName} ${year}`,
  };
};

export const calculatePrayerTimes = (params: {
  lat: number;
  lng: number;
  date: Date;
  tzOffsetMinutes: number;
  method: CalculationMethod;
  madhab: Madhab;
}) => {
  const { lat, lng, date, tzOffsetMinutes, method, madhab } = params;
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();

  const jd = julianDate(year, month, day) - lng / (15 * 24);
  const methodCfg = METHOD_PARAMS[method] ?? METHOD_PARAMS.karachi;
  const asrFactor = madhab === "hanafi" ? 2 : 1;

  const { eqt } = sunPosition(jd + 0.5);
  const dhuhrUtc = fixHour(12 - eqt);
  const fajrUtc = sunAngleTime(jd, lat, methodCfg.fajrAngle, 5 / 24, "ccw");
  const sunriseUtc = sunAngleTime(jd, lat, 0.833, 6 / 24, "ccw");
  const asrUtc = asrTime(jd, lat, asrFactor, 13 / 24);
  const maghribUtc = sunAngleTime(jd, lat, 0.833, 18 / 24, "cw");
  const ishaUtc = methodCfg.ishaMinutes
    ? maghribUtc + methodCfg.ishaMinutes / 60
    : sunAngleTime(jd, lat, methodCfg.ishaAngle ?? 18, 19 / 24, "cw");

  const tzHours = tzOffsetMinutes / 60 - lng / 15;
  const toLocal = (h: number) => fixHour(h + tzHours);

  const times24 = {
    fajr: formatTime24(toLocal(fajrUtc)),
    sunrise: formatTime24(toLocal(sunriseUtc)),
    dhuhr: formatTime24(toLocal(dhuhrUtc)),
    asr: formatTime24(toLocal(asrUtc)),
    maghrib: formatTime24(toLocal(maghribUtc)),
    isha: formatTime24(toLocal(ishaUtc)),
  };

  const times12 = {
    fajr: formatTime12(times24.fajr),
    sunrise: formatTime12(times24.sunrise),
    dhuhr: formatTime12(times24.dhuhr),
    asr: formatTime12(times24.asr),
    maghrib: formatTime12(times24.maghrib),
    isha: formatTime12(times24.isha),
  };

  // Determine next prayer relative to current local time
  const nowUtc = new Date();
  const localNowMs = nowUtc.getTime() + tzOffsetMinutes * 60_000;
  const localNow = new Date(localNowMs);
  const nowSeconds =
    localNow.getUTCHours() * 3600 +
    localNow.getUTCMinutes() * 60 +
    localNow.getUTCSeconds();

  const ordered: Array<{ name: "fajr" | "dhuhr" | "asr" | "maghrib" | "isha"; time24: string }> =
    [
      { name: "fajr", time24: times24.fajr },
      { name: "dhuhr", time24: times24.dhuhr },
      { name: "asr", time24: times24.asr },
      { name: "maghrib", time24: times24.maghrib },
      { name: "isha", time24: times24.isha },
    ];

  const toSeconds = (t: string) => {
    const parts = t.split(":").map(Number);
    return (parts[0] ?? 0) * 3600 + (parts[1] ?? 0) * 60;
  };

  let next = ordered.find((p) => toSeconds(p.time24) > nowSeconds) ?? ordered[0]!;
  let remainingSeconds: number;
  if (toSeconds(next.time24) > nowSeconds) {
    remainingSeconds = toSeconds(next.time24) - nowSeconds;
  } else {
    next = ordered[0]!;
    remainingSeconds = 24 * 3600 - nowSeconds + toSeconds(next.time24);
  }

  const remH = Math.floor(remainingSeconds / 3600);
  const remM = Math.floor((remainingSeconds % 3600) / 60);
  const remS = remainingSeconds % 60;

  return {
    date: date.toISOString().slice(0, 10),
    hijri: gregorianToHijri(date),
    method,
    madhab,
    times24,
    times12,
    nextPrayer: {
      name: next.name,
      time24: next.time24,
      time12: formatTime12(next.time24),
      remainingSeconds,
      remainingFormatted: `${String(remH).padStart(2, "0")}:${String(remM).padStart(2, "0")}:${String(remS).padStart(2, "0")}`,
    },
  };
};
