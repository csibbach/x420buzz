import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Sparkles, Leaf, Zap, Wallet, CheckCircle, ShoppingCart } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { OneShotPayClient, ELocale } from "@/lib/oneshotpay";
import type { Product } from "@shared/schema";

interface PurchaseResult {
  success: boolean;
  message: string;
  product: Product;
  payment: {
    from: string;
    amount: string;
    network: string;
  };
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
  const [purchaseResult, setPurchaseResult] = useState<PurchaseResult | null>(null);
  const [showSuccessDialog, setShowSuccessDialog] = useState(false);
  const [oneShotPayClient, setOneShotPayClient] = useState<OneShotPayClient | null>(null);
  const [isOneShotPayReady, setIsOneShotPayReady] = useState(false);
  const [walletStatus, setWalletStatus] = useState<{ isAuthenticated: boolean; accountAddress?: string } | null>(null);
  const [isPurchasing, setIsPurchasing] = useState(false);

  useEffect(() => {
    const initOneShotPay = async () => {
      try {
        let container = document.getElementById("oneshotpay-wallet");
        if (!container) {
          container = document.createElement("div");
          container.id = "oneshotpay-wallet";
          container.style.cssText = "position: fixed; top: 0; left: 0; width: 100%; height: 100%; z-index: 9999; display: none;";
          document.body.appendChild(container);
        }

        const client = new OneShotPayClient();
        await client.initialize("oneshotpay-wallet", ["oneshotpay-iframe"], ELocale.English);
        setOneShotPayClient(client);
        setIsOneShotPayReady(true);

        try {
          const status = await client.getStatus();
          setWalletStatus(status);
        } catch (e) {
          console.log("Wallet status check failed:", e);
        }
      } catch (error) {
        console.log("1ShotPay initialization failed:", error);
        setIsOneShotPayReady(false);
      }
    };

    initOneShotPay();
  }, []);

  const { data: products, isLoading } = useQuery<Product[]>({
    queryKey: ["/api/products"],
  });

  const handlePurchase = async (product: Product) => {
    if (!oneShotPayClient || !isOneShotPayReady) {
      toast({
        title: "1ShotPay Not Ready",
        description: "Please wait for the payment system to initialize.",
        variant: "destructive",
      });
      return;
    }

    setPurchasingProduct(product);
    setIsPurchasing(true);

    try {
      const container = document.getElementById("oneshotpay-wallet");
      if (container) {
        container.style.display = "block";
      }
      oneShotPayClient.show();

      const response = await oneShotPayClient.x402Fetch(`/api/purchase/${product.id}`, {
        method: "GET",
      });

      oneShotPayClient.hide();
      if (container) {
        container.style.display = "none";
      }

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Purchase failed");
      }

      const data = await response.json() as PurchaseResult;
      
      if (data.success) {
        setPurchaseResult(data);
        setShowSuccessDialog(true);
        
        const status = await oneShotPayClient.getStatus();
        setWalletStatus(status);
        
        toast({
          title: "Far Out! NFT Minted!",
          description: `Your ${data.product.name} NFT is on its way!`,
        });
      }
    } catch (error: any) {
      console.error("Purchase error:", error);
      
      oneShotPayClient.hide();
      const container = document.getElementById("oneshotpay-wallet");
      if (container) {
        container.style.display = "none";
      }

      if (error.message?.includes("cancelled") || error.message?.includes("timeout")) {
        toast({
          title: "Purchase Cancelled",
          description: "No worries, come back when you're ready!",
        });
      } else {
        toast({
          title: "Bummer, man!",
          description: error.message || "Something went wrong with your purchase.",
          variant: "destructive",
        });
      }
    } finally {
      setIsPurchasing(false);
      setPurchasingProduct(null);
    }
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
                <Wallet className="w-3 h-3 mr-1" />
                {walletStatus.accountAddress.slice(0, 6)}...{walletStatus.accountAddress.slice(-4)}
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
                  onClick={() => handlePurchase(product)}
                  disabled={isPurchasing || !isOneShotPayReady}
                  data-testid={`button-buy-${product.id}`}
                >
                  {isPurchasing && purchasingProduct?.id === product.id ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <ShoppingCart className="w-5 h-5 mr-2" />
                      Purchase
                    </>
                  )}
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
                  <span className="text-muted-foreground font-groovy">Payment</span>
                  <span className="font-mono">{purchaseResult.payment.amount}</span>
                </div>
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
                {purchaseResult.nft.transactionHash && (
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground font-groovy">Tx Hash</span>
                    <span className="font-mono text-xs">{purchaseResult.nft.transactionHash.slice(0, 10)}...</span>
                  </div>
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
