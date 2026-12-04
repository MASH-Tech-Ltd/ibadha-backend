import { Types } from "mongoose";
import { userModel } from "../user/user.models";

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const EARTH_RADIUS_KM = 6371;

const CARDINALS = [
  { short: "N", full: "North" },
  { short: "NE", full: "North east" },
  { short: "E", full: "East" },
  { short: "SE", full: "South east" },
  { short: "S", full: "South" },
  { short: "SW", full: "South west" },
  { short: "W", full: "West" },
  { short: "NW", full: "North west" },
];

export const calculateQiblaDirection = (lat: number, lng: number) => {
  const phi1 = lat * DEG2RAD;
  const phi2 = KAABA_LAT * DEG2RAD;
  const deltaLambda = (KAABA_LNG - lng) * DEG2RAD;

  const y = Math.sin(deltaLambda) * Math.cos(phi2);
  const x =
    Math.cos(phi1) * Math.sin(phi2) -
    Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);

  const bearingRad = Math.atan2(y, x);
  const bearing = (bearingRad * RAD2DEG + 360) % 360;
  const roundedBearing = Math.round(bearing * 100) / 100;

  const deltaPhi = (KAABA_LAT - lat) * DEG2RAD;
  const a =
    Math.sin(deltaPhi / 2) ** 2 +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distanceKm = Math.round(EARTH_RADIUS_KM * c);

  const index = Math.round(bearing / 45) % 8;
  const cardinal = CARDINALS[index] ?? CARDINALS[0]!;

  return {
    bearing: roundedBearing,
    bearingRounded: Math.round(bearing),
    directionShort: cardinal.short,
    directionFull: cardinal.full,
    distanceKm,
    kaaba: { lat: KAABA_LAT, lng: KAABA_LNG },
    origin: { lat, lng },
  };
};

export const getMyQiblaService = async (userId: Types.ObjectId) => {
  const user = await userModel.findById(userId).select("location").lean();
  const lat = user?.location?.lat ?? 23.8103;
  const lng = user?.location?.lng ?? 90.4125;

  return {
    location: {
      lat,
      lng,
      city: user?.location?.city ?? "Dhaka",
      country: user?.location?.country ?? "Bangladesh",
    },
    ...calculateQiblaDirection(lat, lng),
  };
};
