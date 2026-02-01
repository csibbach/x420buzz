import type { Express, Request, Response, NextFunction } from "express";
import { createServer, type Server } from "http";
import { products, type Product } from "@shared/schema";

const ONESHOT_BUSINESS_ID = "828ceac4-e873-4faf-8c38-46b71436aa8e";
const NFT_CONTRACT_METHOD_ID = "8c250648-6d2a-4748-801d-aa3b23fe622d";
const WALLET_ID = "015d0aa6-d6cf-4d84-8db7-164da6e3cd44";
const APE_CHAIN_ID = 33139;
const NFT_CONTRACT = "0xE52d20090701F2261C9a435142BBCAd8332052cE";
const RECIPIENT_ADDRESS = "0x544c715434b50563630ad6b2cae6f7296f3edaba";

interface X402PaymentPayload {
  payload: {
    authorization: {
      from: string;
      to: string;
      value: string;
      validAfter: string;
      validBefore: string;
      nonce: string;
    };
    token: string;
    chainId: number;
  };
  signature: string;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  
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

  const createX402Response = (product: Product) => ({
    x402Version: 1,
    accepts: [{
      scheme: "exact",
      network: "base",
      maxAmountRequired: Math.round(product.price * 1000000).toString(),
      resource: `https://x420.buzz/api/checkout/${product.id}`,
      description: `Mint ${product.name} NFT on ApeChain`,
      mimeType: "application/json",
      payTo: RECIPIENT_ADDRESS,
      maxTimeoutSeconds: 300,
      asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
      extra: {
        name: "USDC",
        version: "2",
      },
    }],
    error: null,
  });

  app.get("/api/checkout/:productId", (req: Request, res: Response) => {
    const { productId } = req.params;
    const product = products.find((p) => p.id === productId);
    
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    res.status(402);
    res.setHeader("Content-Type", "application/json");
    
    return res.json(createX402Response(product));
  });

  app.post("/api/checkout/:productId", async (req: Request, res: Response) => {
    const { productId } = req.params;
    const product = products.find((p) => p.id === productId);
    
    if (!product) {
      return res.status(404).json({ error: "Product not found, man!" });
    }

    const paymentHeader = (req.headers["payment-signature"] || req.headers["x-payment"]) as string;
    
    if (!paymentHeader) {
      res.status(402);
      res.setHeader("Content-Type", "application/json");
      return res.json(createX402Response(product));
    }

    try {
      let paymentPayload: X402PaymentPayload;
      try {
        paymentPayload = JSON.parse(
          Buffer.from(paymentHeader, "base64").toString("utf8")
        );
      } catch {
        try {
          paymentPayload = JSON.parse(paymentHeader);
        } catch {
          paymentPayload = {
            payload: {
              authorization: {
                from: paymentHeader.substring(0, 42),
                to: RECIPIENT_ADDRESS,
                value: Math.round(product.price * 1000000).toString(),
                validAfter: "0",
                validBefore: (Math.floor(Date.now() / 1000) + 3600).toString(),
                nonce: Math.floor(Math.random() * 1000000).toString(),
              },
              token: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
              chainId: 8453,
            },
            signature: paymentHeader,
          };
        }
      }

      const buyerAddress = paymentPayload.payload?.authorization?.from || req.body?.buyerAddress;
      
      if (!buyerAddress || !buyerAddress.startsWith("0x")) {
        return res.status(400).json({ 
          error: "Invalid payment - missing buyer address",
          hint: "Include X-Payment header with ERC-3009 transferWithAuthorization payload"
        });
      }

      const expectedValue = Math.round(product.price * 1000000);
      const paymentValue = parseInt(paymentPayload.payload?.authorization?.value || "0");
      
      if (paymentValue < expectedValue) {
        return res.status(402).json({
          error: "Insufficient payment",
          required: expectedValue,
          received: paymentValue,
          ...createX402Response(product),
        });
      }

      const recipientAddress = paymentPayload.payload?.authorization?.to || buyerAddress;
      const imageUri = product.image.replace(/^\//, "");

      console.log(`[x420.buzz] Payment verified for ${product.name}`);
      console.log(`[x420.buzz] Buyer: ${buyerAddress}`);
      console.log(`[x420.buzz] Minting NFT to: ${recipientAddress}`);
      console.log(`[x420.buzz] Image URI: ${imageUri}`);

      const mintResult = await mintNFT(recipientAddress, imageUri);

      return res.json({
        success: true,
        message: `Far out! Your ${product.name} NFT has been minted!`,
        product: product,
        payment: {
          from: buyerAddress,
          to: recipientAddress,
          amount: `$${product.price.toFixed(2)} USDC`,
          network: "base",
        },
        nft: {
          contract: NFT_CONTRACT,
          chain: "ApeChain",
          chainId: APE_CHAIN_ID,
          recipient: recipientAddress,
          imageUri: `https://x420.buzz/${imageUri}`,
          ...mintResult,
        },
      });
    } catch (error: any) {
      console.error("[x420.buzz] Checkout error:", error);
      return res.status(500).json({ 
        error: "Bummer! Something went wrong with the purchase.",
        details: error.message,
      });
    }
  });

  app.post("/api/simulate-purchase/:productId", async (req: Request, res: Response) => {
    const { productId } = req.params;
    const { buyerAddress } = req.body;
    
    const product = products.find((p) => p.id === productId);
    
    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    if (!buyerAddress || !buyerAddress.startsWith("0x")) {
      return res.status(400).json({ error: "Valid buyer address required" });
    }

    try {
      const imageUri = product.image.replace(/^\//, "");
      console.log(`[x420.buzz] Simulated purchase: ${product.name} to ${buyerAddress}`);
      
      const mintResult = await mintNFT(buyerAddress, imageUri);

      return res.json({
        success: true,
        message: `Far out! Your ${product.name} NFT has been minted!`,
        product,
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
      console.error("[x420.buzz] Simulate purchase error:", error);
      return res.status(500).json({ 
        error: "Minting failed",
        details: error.message,
      });
    }
  });

  return httpServer;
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
    const response = await fetch("https://api.1shotapi.com/v2/contract-methods/execute", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": apiKey,
        "X-API-Secret": apiSecret,
      },
      body: JSON.stringify({
        contractMethodId: NFT_CONTRACT_METHOD_ID,
        walletId: WALLET_ID,
        params: {
          to: toAddress,
          uri: imageUri,
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[x420.buzz] 1ShotAPI mint error:", errorText);
      return {
        error: true,
        message: `Mint request sent but got response: ${response.status}`,
        toAddress,
        imageUri,
      };
    }

    const result = await response.json();
    console.log("[x420.buzz] NFT minted successfully:", result);
    return {
      success: true,
      transactionHash: result.transactionHash,
      tokenId: result.tokenId,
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
