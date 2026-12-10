/**
 * The Apple Health reader: daily steps, workout minutes and sleep minutes.
 *
 * Read only. Importing this file never asks for anything; the permission
 * sheet appears only from `requestAccess`, when someone connects Apple
 * Health or links a habit to it. Raw samples stay on the phone: only one
 * figure a day leaves it.
 *
 * Apple never tells an app whether reading was allowed, only whether the
 * person has been asked. Someone who says no looks like someone with no data.
 */

import { addDays, sleepMinutesByDay, workoutMinutesByDay, type DateKey } from "@kinextion/shared";
import { registerHealthSource, type HealthDay } from "./health";

type HealthKit = typeof import("@kingstinct/react-native-healthkit");

/** Null in Expo Go and older builds, where the native side isn't there. */
function load(): HealthKit | null {
  try {
    const hk = require("@kingstinct/react-native-healthkit") as HealthKit;
    return hk.isHealthDataAvailable() ? hk : null;
  } catch {
    return null;
  }
}

const READ = {
  toRead: ["HKQuantityTypeIdentifierStepCount", "HKWorkoutTypeIdentifier", "HKCategoryTypeIdentifierSleepAnalysis"],
} as const;

/** Local midnight at the start of a day. */
function dayStart(key: DateKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

const hk = load();

if (hk) {
  const asleep = new Set<number>([
    hk.CategoryValueSleepAnalysis.asleepUnspecified,
    hk.CategoryValueSleepAnalysis.asleepCore,
    hk.CategoryValueSleepAnalysis.asleepDeep,
    hk.CategoryValueSleepAnalysis.asleepREM,
  ]);

  const hasAsked = async () =>
    (await hk.getRequestStatusForAuthorization(READ)) === hk.AuthorizationRequestStatus.unnecessary;

  registerHealthSource({
    provider: "apple_health",
    hasAsked,
    requestAccess: () => hk.requestAuthorization(READ),

    async readDays(from, to) {
      // A new phone, or a reinstall: reading before asking fails, and this must never ask.
      if (!(await hasAsked())) return [];

      const start = dayStart(from);
      const end = dayStart(addDays(to, 1));
      const keys: DateKey[] = [];
      for (let k = from; k <= to; k = addDays(k, 1)) keys.push(k);

      const [steps, workouts, sleep] = await Promise.all([
        // Apple's own statistics, so a phone and a watch aren't counted twice.
        Promise.all(
          keys.map((k) =>
            hk.queryStatisticsForQuantity("HKQuantityTypeIdentifierStepCount", ["cumulativeSum"], {
              unit: "count",
              filter: { date: { startDate: dayStart(k), endDate: dayStart(addDays(k, 1)), strictStartDate: true } },
            })
          )
        ),
        hk.queryWorkoutSamples({ limit: 0, filter: { date: { startDate: start, endDate: end, strictStartDate: true } } }),
        // From noon the day before, so the first night is whole.
        hk.queryCategorySamples("HKCategoryTypeIdentifierSleepAnalysis", {
          limit: 0,
          filter: { date: { startDate: new Date(start.getTime() - 12 * 3_600_000), endDate: end } },
        }),
      ]);

      const workoutMinutes = workoutMinutesByDay(
        workouts.map((w) => ({ start: w.startDate, end: w.endDate, minutes: w.duration.quantity / 60 }))
      );
      const sleepMinutes = sleepMinutesByDay(
        sleep.filter((s) => asleep.has(s.value)).map((s) => ({ start: s.startDate, end: s.endDate }))
      );

      return keys.flatMap((date, i): HealthDay[] => {
        const day: HealthDay = { date };
        const count = Math.round(steps[i].sumQuantity?.quantity ?? 0);
        const workout = workoutMinutes.get(date);
        const slept = sleepMinutes.get(date);
        if (count > 0) day.steps = count;
        if (workout) day.workoutMinutes = Math.min(1440, Math.round(workout));
        if (slept) day.sleepMinutes = Math.min(1440, Math.round(slept));
        return Object.keys(day).length > 1 ? [day] : [];
      });
    },
  });
}
