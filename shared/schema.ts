import { z } from "zod";

export const products = [
  {
    id: "purple-haze",
    name: "Purple Haze",
    description: "Scuse me while I kiss the sky! This legendary psychedelic strain will take you on a trip through the cosmos.",
    price: 0.01,
    image: "/images/purple-haze.png",
    strain: "Sativa",
  },
  {
    id: "maui-wowie",
    name: "Maui Wowie",
    description: "Aloha, dude! Tropical vibes and island dreams in every puff. Surf's up!",
    price: 0.02,
    image: "/images/maui-wowie.png",
    strain: "Sativa",
  },
  {
    id: "northern-lights",
    name: "Northern Lights",
    description: "Watch the aurora dance while you float through space. Far out, man!",
    price: 0.03,
    image: "/images/northern-lights.png",
    strain: "Indica",
  },
  {
    id: "pineapple-express",
    name: "Pineapple Express",
    description: "Catch the next train to paradise! Sweet tropical bliss awaits.",
    price: 0.04,
    image: "/images/pineapple-express.png",
    strain: "Hybrid",
  },
  {
    id: "blue-dream",
    name: "Blue Dream",
    description: "Float on clouds of pure bliss. Peace, love, and happy thoughts.",
    price: 0.05,
    image: "/images/blue-dream.png",
    strain: "Hybrid",
  },
  {
    id: "og-kush",
    name: "OG Kush",
    description: "The original gangster of California cool. Groovy vibes guaranteed.",
    price: 0.03,
    image: "/images/og-kush.png",
    strain: "Hybrid",
  },
];

export const productSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  price: z.number(),
  image: z.string(),
  strain: z.enum(["Sativa", "Indica", "Hybrid"]),
});

export type Product = z.infer<typeof productSchema>;

export const purchaseSchema = z.object({
  productId: z.string(),
  buyerAddress: z.string(),
  transactionHash: z.string().optional(),
  nftTokenId: z.string().optional(),
});

export type Purchase = z.infer<typeof purchaseSchema>;

export const x402PaymentSchema = z.object({
  from: z.string(),
  to: z.string(),
  value: z.string(),
  validAfter: z.string(),
  validBefore: z.string(),
  nonce: z.string(),
  signature: z.string(),
});

export type X402Payment = z.infer<typeof x402PaymentSchema>;

// Legacy exports for compatibility
export const users = {} as any;
export const insertUserSchema = z.object({
  username: z.string(),
  password: z.string(),
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = { id: string; username: string; password: string };
