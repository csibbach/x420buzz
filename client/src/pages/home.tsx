import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Sparkles, Leaf, Zap, Wallet, CheckCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { OneShotPayClient, ELocale } from "@/lib/oneshotpay";
import type { Product } from "@shared/schema";

interface PurchaseResult {
  success: boolean;
  message: string;
  product: Product;
  nft: {
    contract: string;
    chain: string;
    recipient: string;
    imageUri: string;
    tokenId?: string;
    transactionHash?: string;
    simulated?: boolean;
  };
}

export default function Home() {
  const { toast } = useToast();
  const [purchasingProduct, setPurchasingProduct] = useState<Product | null>(null);
  const [walletAddress, setWalletAddress] = useState("");
  const [showWalletDialog, setShowWalletDialog] = useState(false);
  const [purchaseResult, setPurchaseResult] = useState<PurchaseResult | null>(null);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [oneShotPayClient, setOneShotPayClient] = useState<OneShotPayClient | null>(null);
  const [isOneShotPayReady, setIsOneShotPayReady] = useState(false);
  const [walletStatus, setWalletStatus] = useState<{ isAuthenticated: boolean; accountAddress?: string } | null>(null);

  useEffect(() => {
    const initOneShotPay = async () => {
      try {
        let container = document.getElementById("oneshotpay-wallet");
        if (!container) {
          container = document.createElement("div");
          container.id = "oneshotpay-wallet";
          container.className = "hidden";
          document.body.appendChild(container);
        }

        const client = new OneShotPayClient();
        await client.initialize("oneshotpay-wallet", ["oneshotpay-iframe"], ELocale.English);
        setOneShotPayClient(client);
        setIsOneShotPayReady(true);

        try {
          const status = await client.getStatus();
          setWalletStatus(status);
          if (status.accountAddress) {
            setWalletAddress(status.accountAddress);
          }
        } catch (e) {
          console.log("Wallet status check failed:", e);
        }
      } catch (error) {
        console.log("1ShotPay initialization failed, using fallback mode:", error);
        setIsOneShotPayReady(false);
      }
    };

    initOneShotPay();
  }, []);

  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ["/api/products"],
  });

  const purchaseMutation = useMutation({
    mutationFn: async ({ productId, buyerAddress }: { productId: string; buyerAddress: string }) => {
      if (oneShotPayClient && isOneShotPayReady && walletStatus?.isAuthenticated) {
        try {
          const response = await oneShotPayClient.x402Fetch(`/api/checkout/${productId}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ buyerAddress }),
          });

          if (!response.ok && response.status !== 402) {
            const error = await response.json();
            throw new Error(error.error || "Purchase failed");
          }

          return response.json();
        } catch (e: any) {
          if (e.message?.includes("User cancelled") || e.message?.includes("timeout")) {
            throw e;
          }
          console.log("1ShotPay purchase failed, falling back:", e);
        }
      }

      const paymentPayload = {
        payload: {
          authorization: {
            from: buyerAddress,
            to: "0x544c715434b50563630ad6b2cae6f7296f3edaba",
            value: Math.round((purchasingProduct?.price || 0.01) * 1000000).toString(),
            validAfter: "0",
            validBefore: (Math.floor(Date.now() / 1000) + 3600).toString(),
            nonce: Math.floor(Math.random() * 1000000000).toString(),
          },
          token: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
          chainId: 8453,
        },
        signature: "0x" + "00".repeat(65),
      };

      const paymentHeaderValue = btoa(JSON.stringify(paymentPayload));

      const response = await fetch(`/api/checkout/${productId}`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          "X-Payment": paymentHeaderValue,
        },
        body: JSON.stringify({ buyerAddress }),
      });
      
      if (!response.ok && response.status !== 402) {
        const error = await response.json();
        throw new Error(error.error || "Purchase failed");
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      if (data.success) {
        setPurchaseResult(data);
        setShowSuccessDialog(true);
        setShowWalletDialog(false);
        setPurchasingProduct(null);
        toast({
          title: "Far Out! NFT Minted!",
          description: `Your ${data.product.name} NFT is on its way!`,
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Bummer, man!",
        description: error.message || "Something went wrong with your purchase.",
        variant: "destructive",
      });
    },
  });

  const handlePurchaseClick = (product: Product) => {
    setPurchasingProduct(product);
    setShowWalletDialog(true);
  };

  const handleConnectWallet = async () => {
    if (oneShotPayClient && isOneShotPayReady) {
      try {
        oneShotPayClient.show();
        
        const checkStatus = async () => {
          try {
            const status = await oneShotPayClient.getStatus();
            if (status.isAuthenticated && status.accountAddress) {
              setWalletAddress(status.accountAddress);
              setWalletStatus(status);
              oneShotPayClient.hide();
              return true;
            }
          } catch (e) {
            console.log("Status check failed:", e);
          }
          return false;
        };
        
        const pollInterval = setInterval(async () => {
          const connected = await checkStatus();
          if (connected || !oneShotPayClient.getVisible()) {
            clearInterval(pollInterval);
          }
        }, 1000);
        
        setTimeout(() => clearInterval(pollInterval), 60000);
      } catch (e) {
        console.log("Wallet connection failed:", e);
      }
    }
  };

  const handleConfirmPurchase = () => {
    if (!purchasingProduct || !walletAddress) return;
    
    if (!walletAddress.startsWith("0x") || walletAddress.length !== 42) {
      toast({
        title: "Invalid Address",
        description: "Please enter a valid Ethereum address (0x...)",
        variant: "destructive",
      });
      return;
    }
    
    purchaseMutation.mutate({ 
      productId: purchasingProduct.id, 
      buyerAddress: walletAddress 
    });
  };

  const getStrainIcon = (strain: string) => {
    switch (strain) {
      case "Sativa":
        return <Zap className="w-3 h-3" />;
      case "Indica":
        return <Leaf className="w-3 h-3" />;
      default:
        return <Sparkles className="w-3 h-3" />;
    }
  };

  const getStrainColor = (strain: string) => {
    switch (strain) {
      case "Sativa":
        return "bg-yellow-500/20 text-yellow-300 border-yellow-500/30";
      case "Indica":
        return "bg-purple-500/20 text-purple-300 border-purple-500/30";
      default:
        return "bg-green-500/20 text-green-300 border-green-500/30";
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground font-groovy text-lg">Loading the good vibes...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="relative overflow-hidden py-8 px-4 border-b border-border">
        <div 
          className="absolute inset-0 opacity-30"
          style={{
            background: "radial-gradient(ellipse at 50% 50%, hsl(320 80% 55% / 0.3), transparent 70%), radial-gradient(ellipse at 20% 80%, hsl(160 70% 45% / 0.3), transparent 50%), radial-gradient(ellipse at 80% 20%, hsl(45 90% 55% / 0.3), transparent 50%)"
          }}
        />
        <div className="relative max-w-6xl mx-auto text-center">
          <img 
            src="/images/logo.png" 
            alt="x420.buzz" 
            className="w-48 h-48 mx-auto mb-4 drop-shadow-2xl"
            data-testid="img-logo"
          />
          <h1 className="font-display text-4xl md:text-6xl bg-gradient-to-r from-pink-400 via-yellow-300 to-green-400 bg-clip-text text-transparent mb-2">
            x420.buzz
          </h1>
          <p className="font-groovy text-xl text-muted-foreground">
            The Grooviest NFT Dispensary on the Blockchain
          </p>
          <div className="flex items-center justify-center gap-2 mt-4 flex-wrap">
            <Badge variant="outline" className="font-groovy">
              x402 Payments on Base
            </Badge>
            <Badge variant="outline" className="font-groovy">
              NFTs on ApeChain
            </Badge>
            {isOneShotPayReady && (
              <Badge className="bg-green-500/20 text-green-300 border-green-500/30 border font-groovy">
                1ShotPay Ready
              </Badge>
            )}
          </div>
          {walletStatus?.isAuthenticated && walletStatus.accountAddress && (
            <div className="mt-4">
              <Badge className="bg-primary/20 text-primary border-primary/30 border font-mono text-xs">
                Connected: {walletStatus.accountAddress.slice(0, 6)}...{walletStatus.accountAddress.slice(-4)}
              </Badge>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h2 className="font-display text-3xl text-primary mb-2">Today's Strains</h2>
          <p className="text-muted-foreground font-groovy">Each purchase mints a unique NFT on ApeChain</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products?.map((product) => (
            <Card 
              key={product.id} 
              className="overflow-hidden border-2 border-border hover:border-primary/50 transition-all duration-300 group"
              data-testid={`card-product-${product.id}`}
            >
              <div className="relative aspect-square overflow-hidden">
                <img
                  src={product.image}
                  alt={product.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  data-testid={`img-product-${product.id}`}
                />
                <div className="absolute top-3 right-3">
                  <Badge className={`${getStrainColor(product.strain)} border gap-1`}>
                    {getStrainIcon(product.strain)}
                    {product.strain}
                  </Badge>
                </div>
                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
                  <div className="flex items-end justify-between gap-2 flex-wrap">
                    <h3 className="font-display text-2xl text-white">{product.name}</h3>
                    <Badge className="bg-secondary text-secondary-foreground font-display text-lg">
                      ${product.price.toFixed(2)} USDC
                    </Badge>
                  </div>
                </div>
              </div>
              <CardContent className="p-4">
                <p className="text-muted-foreground font-groovy mb-4 min-h-[60px]">
                  {product.description}
                </p>
                <Button
                  className="w-full font-display text-lg"
                  size="lg"
                  onClick={() => handlePurchaseClick(product)}
                  disabled={purchaseMutation.isPending}
                  data-testid={`button-buy-${product.id}`}
                >
                  <Wallet className="w-5 h-5 mr-2" />
                  Mint NFT
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="mt-12 text-center py-8 border-t border-border">
          <div className="flex items-center justify-center gap-4 mb-4 flex-wrap">
            <Badge variant="outline" className="font-groovy">
              x402 Protocol
            </Badge>
            <Badge variant="outline" className="font-groovy">
              Base Mainnet (USDC)
            </Badge>
            <Badge variant="outline" className="font-groovy">
              ApeChain NFTs
            </Badge>
            <Badge variant="outline" className="font-groovy">
              1ShotPay
            </Badge>
          </div>
          <p className="text-muted-foreground/60 font-groovy text-xs">
            Powered by 1ShotAPI. All sales are final. Stay groovy!
          </p>
        </div>
      </main>

      <Dialog open={showWalletDialog} onOpenChange={setShowWalletDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-primary">
              Mint {purchasingProduct?.name}
            </DialogTitle>
            <DialogDescription className="font-groovy">
              {isOneShotPayReady 
                ? "Connect your 1ShotPay wallet or enter an address to receive your NFT on ApeChain."
                : "Enter your wallet address to receive your NFT on ApeChain."
              }
              <br />
              Payment: ${purchasingProduct?.price.toFixed(2)} USDC on Base.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="flex items-center gap-2">
              <img 
                src={purchasingProduct?.image} 
                alt={purchasingProduct?.name}
                className="w-16 h-16 rounded-lg object-cover"
              />
              <div>
                <p className="font-display text-lg">{purchasingProduct?.name}</p>
                <p className="text-muted-foreground font-groovy text-sm">
                  {purchasingProduct?.strain} • ${purchasingProduct?.price.toFixed(2)} USDC
                </p>
              </div>
            </div>
            
            {isOneShotPayReady && (
              <Button
                variant="outline"
                className="w-full font-groovy"
                onClick={handleConnectWallet}
                data-testid="button-connect-wallet"
              >
                <Wallet className="w-4 h-4 mr-2" />
                {walletStatus?.isAuthenticated ? "Change Wallet" : "Connect 1ShotPay Wallet"}
              </Button>
            )}
            
            <div>
              <label className="text-sm font-groovy text-muted-foreground mb-2 block">
                {isOneShotPayReady ? "Or enter wallet address manually:" : "Your Wallet Address (receives the NFT)"}
              </label>
              <Input
                placeholder="0x..."
                value={walletAddress}
                onChange={(e) => setWalletAddress(e.target.value)}
                className="font-mono"
                data-testid="input-wallet-address"
              />
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => setShowWalletDialog(false)}
              data-testid="button-cancel-purchase"
            >
              Cancel
            </Button>
            <Button 
              onClick={handleConfirmPurchase}
              disabled={purchaseMutation.isPending || !walletAddress}
              data-testid="button-confirm-purchase"
            >
              {purchaseMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Minting...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Confirm Purchase
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showSuccessDialog} onOpenChange={setShowSuccessDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl text-secondary flex items-center gap-2">
              <CheckCircle className="w-6 h-6" />
              Far Out, Man!
            </DialogTitle>
            <DialogDescription className="font-groovy">
              Your NFT has been minted on ApeChain!
            </DialogDescription>
          </DialogHeader>
          {purchaseResult && (
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-3">
                <img 
                  src={purchaseResult.product.image} 
                  alt={purchaseResult.product.name}
                  className="w-20 h-20 rounded-lg object-cover"
                />
                <div>
                  <p className="font-display text-xl">{purchaseResult.product.name}</p>
                  <p className="text-muted-foreground font-groovy text-sm">
                    Minted to: {purchaseResult.nft.recipient.slice(0, 6)}...{purchaseResult.nft.recipient.slice(-4)}
                  </p>
                </div>
              </div>
              <div className="bg-muted/50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground font-groovy">Chain</span>
                  <span className="font-mono">{purchaseResult.nft.chain}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground font-groovy">Contract</span>
                  <span className="font-mono text-xs">{purchaseResult.nft.contract.slice(0, 10)}...</span>
                </div>
                {purchaseResult.nft.tokenId && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground font-groovy">Token ID</span>
                    <span className="font-mono">{purchaseResult.nft.tokenId}</span>
                  </div>
                )}
                {purchaseResult.nft.simulated && (
                  <Badge variant="outline" className="w-full justify-center mt-2">
                    Demo Mode - Connect 1ShotAPI for real minting
                  </Badge>
                )}
              </div>
            </div>
          )}
          <DialogFooter>
            <Button 
              onClick={() => setShowSuccessDialog(false)}
              className="w-full font-display"
              data-testid="button-close-success"
            >
              <Sparkles className="w-4 h-4 mr-2" />
              Groovy!
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
