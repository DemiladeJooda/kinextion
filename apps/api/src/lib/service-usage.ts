/**
 * What the paid services other than Claude cost: the hosted voice (speaking
 * and listening) and avatar images.
 *
 * These bill by characters, seconds of audio or images, not tokens, so each
 * call records how much it used and an estimated cost from the list prices
 * below. Like AI usage, it's charged to whoever the request was for, never
 * awaited, and a failed write is dropped. Nothing said, heard or drawn is
 * stored.
 */

import { prisma } from "@kinextion/database";
import { currentAIUser } from "./ai-usage.js";

export type ServiceTask = "speak" | "listen" | "avatar";
export type ServiceUnit = "chars" | "seconds" | "images";

/**
 * Estimated list prices, in millionths of a dollar per unit. Checked against
 * the providers' public pricing on 6 Dec 2026, at pay-as-you-go rates: your
 * plan may differ, so treat the dollar figures as planning numbers and check
 * the providers' own dashboards for the bill.
 *
 * - ElevenLabs Flash speech: about $0.05 per 1,000 characters on overage.
 * - OpenAI gpt-4o-mini-tts: about $0.015 a minute, roughly 900 characters.
 * - ElevenLabs Scribe: about $0.40 an hour of audio.
 * - OpenAI gpt-4o-mini-transcribe: about $0.003 a minute.
 * - OpenAI image edits: about $0.25 a high-quality portrait, $0.06 medium.
 */
export const SERVICE_PRICES: Record<string, Partial<Record<ServiceTask, number>>> = {
  elevenlabs: { speak: 50, listen: 111 },
  openai: { speak: 17, listen: 50 },
};

/** Avatar images are priced by quality, not per unit of a single rate. */
export const IMAGE_PRICE_MICROS: Record<string, number> = { high: 250_000, medium: 63_000, low: 16_000 };

export function serviceCostMicros(service: string, task: ServiceTask, units: number, quality?: string): number {
  if (task === "avatar") return units * (IMAGE_PRICE_MICROS[quality ?? "medium"] ?? IMAGE_PRICE_MICROS.medium);
  return Math.round(units * (SERVICE_PRICES[service]?.[task] ?? 0));
}

/**
 * Seconds of audio in an upload, estimated from its size. Phones record
 * speech as AAC at about 32 kbit/s (4 KB a second); a WAV is far bigger, at
 * about 32 KB a second for 16 kHz mono.
 */
export function audioSeconds(bytes: number, contentType: string): number {
  const perSecond = contentType.includes("wav") ? 32_000 : 4_000;
  return Math.max(1, Math.round(bytes / perSecond));
}

export function recordServiceUsage(entry: {
  service: string;
  task: ServiceTask;
  model: string;
  units: number;
  unit: ServiceUnit;
  quality?: string;
}): void {
  try {
    const costMicros = serviceCostMicros(entry.service, entry.task, entry.units, entry.quality);
    void prisma.serviceUsage
      .create({
        data: {
          userId: currentAIUser(),
          service: entry.service,
          task: entry.task,
          model: entry.model,
          units: entry.units,
          unit: entry.unit,
          costMicros,
        },
      })
      .catch((err: unknown) => {
        console.warn("[service-usage] not recorded:", err instanceof Error ? err.message : err);
      });
  } catch (err) {
    console.warn("[service-usage] not recorded:", err instanceof Error ? err.message : err);
  }
}
