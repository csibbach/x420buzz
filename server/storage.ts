import { type Product, type Purchase, products } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  getProducts(): Promise<Product[]>;
  getProduct(id: string): Promise<Product | undefined>;
  createPurchase(purchase: Omit<Purchase, "id">): Promise<Purchase & { id: string }>;
  getPurchases(): Promise<(Purchase & { id: string })[]>;
}

export class MemStorage implements IStorage {
  private purchases: Map<string, Purchase & { id: string }>;

  constructor() {
    this.purchases = new Map();
  }

  async getProducts(): Promise<Product[]> {
    return products;
  }

  async getProduct(id: string): Promise<Product | undefined> {
    return products.find((p) => p.id === id);
  }

  async createPurchase(purchase: Omit<Purchase, "id">): Promise<Purchase & { id: string }> {
    const id = randomUUID();
    const newPurchase = { ...purchase, id };
    this.purchases.set(id, newPurchase);
    return newPurchase;
  }

  async getPurchases(): Promise<(Purchase & { id: string })[]> {
    return Array.from(this.purchases.values());
  }
}

export const storage = new MemStorage();
