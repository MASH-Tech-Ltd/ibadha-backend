import assert from "node:assert/strict";
import test from "node:test";
import { calculatePrayerTimes, gregorianToHijri } from "../modules/prayer/prayerCalculator";
import { calculateQiblaDirection } from "../modules/qibla/qibla.service";
import { buildAgoraRtcToken, deriveAgoraUid } from "../modules/voice-room/agoraToken";

test("Prayer & Qibla calculations", async (t) => {
  await t.test("computes Dhaka Qibla bearing (~277-293 deg W/NW) and distance (~4800-5200 km)", () => {
    const res = calculateQiblaDirection(23.8103, 90.4125);
    assert.ok(res.bearing > 260 && res.bearing < 300, `Unexpected bearing ${res.bearing}`);
    assert.ok(res.distanceKm > 4800 && res.distanceKm < 5300, `Unexpected distance ${res.distanceKm}`);
    assert.ok(["W", "NW"].includes(res.directionShort));
  });

  await t.test("computes valid 5 daily prayer times for Dhaka in chronological order", () => {
    const result = calculatePrayerTimes({
      lat: 23.8103,
      lng: 90.4125,
      date: new Date("2026-05-16T00:00:00.000Z"),
      tzOffsetMinutes: 360,
      method: "karachi",
      madhab: "hanafi",
    });

    assert.match(result.times24.fajr, /^\d{2}:\d{2}$/);
    assert.match(result.times24.dhuhr, /^\d{2}:\d{2}$/);
    assert.match(result.times24.asr, /^\d{2}:\d{2}$/);
    assert.match(result.times24.maghrib, /^\d{2}:\d{2}$/);
    assert.match(result.times24.isha, /^\d{2}:\d{2}$/);
    assert.ok(result.times24.fajr < result.times24.sunrise);
    assert.ok(result.times24.sunrise < result.times24.dhuhr);
    assert.ok(result.times24.dhuhr < result.times24.asr);
    assert.ok(result.times24.asr < result.times24.maghrib);
    assert.ok(result.times24.maghrib < result.times24.isha);
  });

  await t.test("converts Gregorian date to Hijri date", () => {
    const hijri = gregorianToHijri(new Date("2026-05-16T00:00:00.000Z"));
    assert.equal(hijri.year, 1447);
    assert.ok(hijri.formatted.includes("1447"));
  });
});

test("Voice Room Agora token builder", async (t) => {
  await t.test("derives a deterministic positive 31-bit Agora UID", () => {
    const uid1 = deriveAgoraUid("65f1a2b3c4d5e6f7a8b9c0d1");
    const uid2 = deriveAgoraUid("65f1a2b3c4d5e6f7a8b9c0d1");
    assert.equal(uid1, uid2);
    assert.ok(uid1 >= 1 && uid1 <= 2_147_483_647);
  });

  await t.test("builds a v006 Agora RTC token", () => {
    const token = buildAgoraRtcToken({
      appId: "970ca35de60c44645bbae8a215061b33",
      appCertificate: "5cfd2fd1755d40ecb72977518be15d3b",
      channelName: "ibadah_room_test",
      uid: 123456,
      role: "publisher",
      privilegeExpiredTs: Math.floor(Date.now() / 1000) + 3600,
    });
    assert.ok(token.startsWith("006970ca35de60c44645bbae8a215061b33"));
    assert.ok(token.length > 60);
  });
});
