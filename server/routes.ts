import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { products, type Product } from "@shared/schema";
import { createFacilitatorConfig } from "@1shotapi/x402-facilitator";
import { paymentMiddleware } from "x402-express";
import { OneShotClient } from "@uxly/1shot-client";

const NFT_CONTRACT_METHOD_ID = "8c250648-6d2a-4748-801d-aa3b23fe622d";
const WALLET_ID = "015d0aa6-d6cf-4d84-8db7-164da6e3cd44";
const APE_CHAIN_ID = 33139;
const NFT_CONTRACT = "0xE52d20090701F2261C9a435142BBCAd8332052cE";
const RECIPIENT_ADDRESS = "0xdDA640F8896f035B1d02710C45D9b0eED3c55669";

const facilitatorConfig = createFacilitatorConfig(
  process.env.ONESHOT_API_KEY!,
  process.env.ONESHOT_API_SECRET!
);

const paymentRoutes: Record<string, { price: string; network: "base"; config: { description: string; mimeType: string } }> = {};
products.forEach((product) => {
  paymentRoutes[`GET /api/purchase/${product.id}`] = {
    price: `$${product.price.toFixed(2)}`,
    network: "base" as const,
    config: {
      description: `Purchase ${product.name} NFT - ${product.strain}`,
      mimeType: "application/json",
    },
  };
});

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.use(
    paymentMiddleware(
      RECIPIENT_ADDRESS,
      paymentRoutes,
      facilitatorConfig
    )
  );

  app.get("/api/products", (_req: Request, res: Response) => {
    res.json(products);
  });

  app.get("/api/products/:id", (req: Request, res: Response) => {
    const product = products.find((p) => p.id === req.params.id);
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }
    res.json(product);
  });

  products.forEach((product) => {
    app.get(`/api/purchase/${product.id}`, async (req: Request, res: Response) => {
      // Try to get payment from middleware first, otherwise parse X-Payment header directly
      let paymentPayload = (req as any).paymentPayload || (req as any).payment || (req as any).x402;
      
      // If middleware didn't attach it, try parsing the header directly
      if (!paymentPayload) {
        const xPaymentHeader = req.headers['x-payment'] as string;
        if (xPaymentHeader) {
          try {
            const decoded = Buffer.from(xPaymentHeader, 'base64').toString('utf-8');
            paymentPayload = JSON.parse(decoded);
            console.log("[x420.buzz] Parsed X-Payment header directly:", JSON.stringify(paymentPayload, null, 2));
          } catch (e) {
            console.error("[x420.buzz] Failed to parse X-Payment header:", e);
          }
        }
      }
      
      if (!paymentPayload) {
        console.log("[x420.buzz] No payment payload found");
        return res.status(500).json({ error: "Payment not processed correctly" });
      }

      const buyerAddress = paymentPayload.payload?.authorization?.from;
      
      if (!buyerAddress || !buyerAddress.startsWith("0x")) {
        return res.status(400).json({ 
          error: "Invalid payment - missing buyer address"
        });
      }

      try {
        const imageUri = product.image.replace(/^\//, "");
        
        console.log(`[x420.buzz] Payment verified for ${product.name}`);
        console.log(`[x420.buzz] Buyer/NFT Recipient: ${buyerAddress}`);
        console.log(`[x420.buzz] Minting NFT...`);

        const mintResult = await mintNFT(buyerAddress, imageUri);

        return res.json({
          success: true,
          message: `Far out! Your ${product.name} NFT has been minted!`,
          product: product,
          payment: {
            from: buyerAddress,
            amount: `$${product.price.toFixed(2)} USDC`,
            network: "base",
          },
          nft: {
            contract: NFT_CONTRACT,
            chain: "ApeChain",
            chainId: APE_CHAIN_ID,
            recipient: buyerAddress,
            imageUri: `https://x420.buzz/${imageUri}`,
            ...mintResult,
          },
        });
      } catch (error: any) {
        console.error("[x420.buzz] Purchase error:", error);
        return res.status(500).json({ 
          error: "Bummer! Something went wrong with the purchase.",
          details: error.message,
        });
      }
    });
  });

  return httpServer;
}

// Initialize 1Shot client
let oneshotClient: OneShotClient | null = null;

function getOneShotClient(): OneShotClient {
  if (!oneshotClient) {
    const apiKey = process.env.ONESHOT_API_KEY;
    const apiSecret = process.env.ONESHOT_API_SECRET;
    
    if (!apiKey || !apiSecret) {
      throw new Error("1ShotAPI credentials not configured");
    }
    
    oneshotClient = new OneShotClient({
      apiKey,
      apiSecret,
    });
  }
  return oneshotClient;
}

async function mintNFT(toAddress: string, imageUri: string): Promise<any> {
  const apiKey = process.env.ONESHOT_API_KEY;
  const apiSecret = process.env.ONESHOT_API_SECRET;
  
  if (!apiKey || !apiSecret) {
    console.log("[x420.buzz] 1ShotAPI credentials not configured - simulating mint");
    return {
      simulated: true,
      message: "NFT mint simulated (configure ONESHOT_API_KEY and ONESHOT_API_SECRET for real minting)",
      toAddress,
      imageUri,
      tokenId: `simulated-${Date.now()}`,
    };
  }

  try {
    const client = getOneShotClient();
    
    console.log("[x420.buzz] Calling 1Shot contractMethods.execute with:", {
      contractMethodId: NFT_CONTRACT_METHOD_ID,
      params: { to: toAddress, uri: imageUri },
    });
    
    const result = await client.contractMethods.execute(
      NFT_CONTRACT_METHOD_ID,
      {
        to: toAddress,
        uri: imageUri,
      },
      {
        memo: `x420.buzz NFT mint to ${toAddress}`,
      }
    );
    
    console.log("[x420.buzz] NFT minted successfully:", result);
    return {
      success: true,
      transactionHash: result.transactionHash || result.txHash,
      status: result.status,
      ...result,
    };
  } catch (error: any) {
    console.error("[x420.buzz] 1ShotAPI error:", error);
    return {
      error: true,
      message: error.message,
      toAddress,
      imageUri,
    };
  }
}
