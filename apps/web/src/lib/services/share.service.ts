import QRCode from "qrcode";
import { ApiError } from "@/lib/api/api-error";
import { prisma } from "@/lib/prisma";

export interface SharePayload {
  type: "food" | "recipe";
  id: string;
  name: string;
  /** Deep link opened by the Expo app. */
  deepLink: string;
  /** PNG data URL of the QR code encoding `deepLink`. */
  qrDataUrl: string;
}

/**
 * Builds a QR/deep-link payload for one of the caller's OWN foods or recipes.
 * Open Food Facts products have no persistent id, so they are shared by
 * barcode instead (see /api/v1/foods/barcode/:barcode).
 */
export async function buildSharePayload(
  userId: string,
  type: "food" | "recipe",
  id: string,
): Promise<SharePayload> {
  if (type === "food") {
    const food = await prisma.customFood.findFirst({ where: { id, userId } });
    if (!food) throw new ApiError(404, "NOT_FOUND");
    return toPayload(userId, "food", food.id, food.name);
  }

  const recipe = await prisma.recipe.findFirst({ where: { id, userId } });
  if (!recipe) throw new ApiError(404, "NOT_FOUND");
  return toPayload(userId, "recipe", recipe.id, recipe.name);
}

async function toPayload(
  _userId: string,
  type: "food" | "recipe",
  id: string,
  name: string,
): Promise<SharePayload> {
  const deepLink = `fuel://${type}/${id}`;
  const qrDataUrl = await QRCode.toDataURL(deepLink, { margin: 1, width: 320 });
  return { type, id, name, deepLink, qrDataUrl };
}
