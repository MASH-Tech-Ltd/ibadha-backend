import { Types } from "mongoose";
import { userModel } from "../user/user.models";
import { CalculationMethod, Madhab, PrayerName } from "./prayer.interface";
import { PrayerLogModel } from "./prayer.models";
import { calculatePrayerTimes } from "./prayerCalculator";

export const getPrayerTimesService = (query: {
  lat: number;
  lng: number;
  date?: string;
  tzOffset: number;
  method: CalculationMethod;
  madhab: Madhab;
}) => {
  const dateObj = query.date ? new Date(`${query.date}T00:00:00.000Z`) : new Date();
  return calculatePrayerTimes({
    lat: query.lat,
    lng: query.lng,
    date: dateObj,
    tzOffsetMinutes: query.tzOffset,
    method: query.method,
    madhab: query.madhab,
  });
};

export const getMonthlyPrayerTimesService = (query: {
  lat: number;
  lng: number;
  year: number;
  month: number;
  tzOffset: number;
  method: CalculationMethod;
  madhab: Madhab;
}) => {
  const daysInMonth = new Date(Date.UTC(query.year, query.month, 0)).getUTCDate();
  const days = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateObj = new Date(Date.UTC(query.year, query.month - 1, d));
    days.push(
      calculatePrayerTimes({
        lat: query.lat,
        lng: query.lng,
        date: dateObj,
        tzOffsetMinutes: query.tzOffset,
        method: query.method,
        madhab: query.madhab,
      }),
    );
  }

  return days;
};

export const getMyPrayerTimesService = async (
  userId: Types.ObjectId,
  tzOffset = 360,
) => {
  const user = await userModel
    .findById(userId)
    .select("location settings.madhab settings.calculationMethod")
    .lean();

  // Default to Dhaka, Bangladesh if user hasn't set location yet
  const lat = user?.location?.lat ?? 23.8103;
  const lng = user?.location?.lng ?? 90.4125;
  const method = (user?.settings?.calculationMethod ?? "karachi") as CalculationMethod;
  const madhab = (user?.settings?.madhab ?? "hanafi") as Madhab;

  const schedule = calculatePrayerTimes({
    lat,
    lng,
    date: new Date(),
    tzOffsetMinutes: tzOffset,
    method,
    madhab,
  });

  return {
    location: {
      lat,
      lng,
      city: user?.location?.city ?? "Dhaka",
      country: user?.location?.country ?? "Bangladesh",
    },
    ...schedule,
  };
};

export const getPrayerLogsService = async (userId: Types.ObjectId, days = 7) => {
  const logs = await PrayerLogModel.find({ user: userId })
    .sort({ date: -1 })
    .limit(Math.min(days, 90))
    .lean();

  let streakDays = 0;
  for (const log of logs) {
    if (log.completedCount > 0) {
      streakDays += 1;
    } else {
      break;
    }
  }

  return {
    streakDays,
    logs,
  };
};

export const updatePrayerLogService = async (
  userId: Types.ObjectId,
  payload: { date?: string; prayer: PrayerName; completed: boolean },
) => {
  const dateStr = payload.date ?? new Date().toISOString().slice(0, 10);

  const existing = await PrayerLogModel.findOne({ user: userId, date: dateStr });
  const state = {
    fajr: existing?.fajr ?? false,
    dhuhr: existing?.dhuhr ?? false,
    asr: existing?.asr ?? false,
    maghrib: existing?.maghrib ?? false,
    isha: existing?.isha ?? false,
  };
  state[payload.prayer] = payload.completed;

  const completedCount = [state.fajr, state.dhuhr, state.asr, state.maghrib, state.isha].filter(
    Boolean,
  ).length;

  return PrayerLogModel.findOneAndUpdate(
    { user: userId, date: dateStr },
    {
      $set: {
        ...state,
        completedCount,
      },
    },
    { upsert: true, new: true },
  ).lean();
};
