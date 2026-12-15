import { z } from "zod";

export const languageSchema = z.enum(["pcm", "yo", "en", "ha", "ig"]);
export const toneSchema = z.enum(["soft", "normal", "firm"]);
export const idSchema = z.string().uuid();
export const pinSchema = z.string().regex(/^\d{4}$/, "PIN must contain exactly four digits.");
export const phoneSchema = z.string().trim().min(7).max(24);
export const amountKoboSchema = z.number().int().positive().max(1_000_000_000_000);
export const receiptTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{22}$/, "Receipt token is invalid.");
export const paystackReferenceSchema = z
  .string()
  .min(3)
  .max(100)
  .regex(/^[A-Za-z0-9_-]+$/);

function isRealIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export const isoDateSchema = z
  .string()
  .refine(isRealIsoDate, "Use a real date in YYYY-MM-DD format.");

export const registerSchema = z.object({
  shopName: z.string().trim().min(2).max(120),
  ownerName: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  pin: pinSchema,
  language: languageSchema,
  bankName: z.string().trim().max(120).optional(),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{10}$/, "Account number must contain 10 digits.")
    .optional(),
  accountName: z.string().trim().max(120).optional(),
});

export const loginSchema = z.object({
  phone: phoneSchema,
  pin: pinSchema,
});

export const createShopSchema = z.object({
  shopName: z.string().trim().min(2).max(120),
  language: languageSchema,
});

export const createAssociationSchema = z.object({
  name: z.string().trim().min(2).max(100),
});

export const joinAssociationSchema = z.object({
  inviteCode: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{8,16}$/),
});

export const entrySchema = z.object({
  customer: z.object({
    id: idSchema.optional(),
    displayName: z.string().trim().min(1).max(120),
    phone: z.string().trim().max(24).optional(),
    language: languageSchema.optional(),
  }),
  items: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(120),
        qty: z.number().positive().max(100_000),
        priceKobo: z.number().int().nonnegative().max(1_000_000_000_000).nullable(),
      }),
    )
    .max(100),
  amountKobo: amountKoboSchema,
  dueDate: isoDateSchema,
  source: z.enum(["voice", "scan", "manual"]),
  transcript: z.string().max(20_000).default(""),
  voiceUrl: z.string().url().max(2_048).nullable().optional(),
});

export const paymentSchema = z.object({
  customerId: idSchema,
  amountKobo: amountKoboSchema,
  // Paystack rows can only be written by the verified fulfilment service.
  method: z.enum(["cash", "transfer"]),
});

export const reminderSchema = z.object({
  customerId: idSchema,
  tone: toneSchema,
  language: languageSchema,
  message: z.string().trim().min(1).max(2_000),
});

export const disputeSchema = z.object({
  token: receiptTokenSchema,
  entryId: idSchema.optional(),
  reason: z.string().trim().min(3).max(2_000),
});

export const saySchema = z.object({
  text: z.string().trim().min(1).max(2_000),
  language: languageSchema,
});
