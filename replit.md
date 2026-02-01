# x420.buzz - Psychedelic NFT Dispensary

## Overview
x420.buzz is a hackathon project - an online NFT store with a 1960s psychedelic, flower power, Grateful Dead aesthetic. The store sells NFTs representing "strains" and uses crypto payments via the x402 protocol.

## Tech Stack
- **Frontend**: React + TypeScript + Vite + TailwindCSS + shadcn/ui
- **Backend**: Express.js + TypeScript
- **Payments**: x402 protocol on Base mainnet (USDC) via 1ShotAPI x402 facilitator
- **NFTs**: Minted on ApeChain via 1ShotAPI

## Key Features
1. **Product Catalog**: 6 strains with funny names and psychedelic generated artwork
2. **1ShotPay Integration**: Embedded wallet iframe for x402 passkey payments
3. **x402 Facilitator**: Backend uses @1shotapi/x402-facilitator with paymentMiddleware
4. **NFT Minting**: Each purchase mints an NFT to the buyer's address on ApeChain

## 1ShotPay Client Integration
The frontend integrates the 1ShotPay client SDK for x402 payments:
- `client/src/lib/oneshotpay.ts` - OneShotPayClient wrapper using Postmate for iframe communication
- Initializes an iframe pointing to `https://1shotpay.com/{locale}/wallet`
- Includes passkey credential permissions (`publickey-credentials-get; publickey-credentials-create`)
- Supports `getERC3009Signature()` for EIP-3009 payment authorization
- Supports `x402Fetch()` for automatic x402 payment handling

## Purchase Flow
1. User clicks "Purchase" button on a product card
2. 1ShotPay wallet opens directly (no popup dialog)
3. `x402Fetch()` calls `/api/purchase/{productId}` which returns 402
4. User authenticates and signs payment in 1ShotPay wallet
5. Payment is verified by x402 middleware
6. NFT is minted to `payload.authorization.from` (buyer's address) on ApeChain
7. Success dialog shows with NFT details

## Product Catalog
| Strain | Price | Type |
|--------|-------|------|
| Purple Haze | $0.01 | Sativa |
| Maui Wowie | $0.02 | Sativa |
| Northern Lights | $0.03 | Indica |
| Pineapple Express | $0.04 | Hybrid |
| Blue Dream | $0.05 | Hybrid |
| OG Kush | $0.03 | Hybrid |

## API Endpoints

### GET /api/products
Returns list of all products

### GET /api/products/:id
Returns single product by ID

### GET /api/purchase/:productId
x402-protected endpoint. Returns 402 Payment Required without valid payment.
With valid payment (processed by x402 middleware), mints NFT to buyer.

Response on success:
```json
{
  "success": true,
  "message": "Far out! Your {name} NFT has been minted!",
  "product": {...},
  "payment": {
    "from": "0x...",
    "amount": "$0.01 USDC",
    "network": "base"
  },
  "nft": {
    "contract": "0xE52d20090701F2261C9a435142BBCAd8332052cE",
    "chain": "ApeChain",
    "recipient": "0x...",
    "tokenId": "..."
  }
}
```

## Backend x402 Configuration
```typescript
import { createFacilitatorConfig } from "@1shotapi/x402-facilitator";
import { paymentMiddleware } from "x402-express";

const facilitatorConfig = createFacilitatorConfig(
  process.env.ONESHOT_API_KEY!,
  process.env.ONESHOT_API_SECRET!
);

app.use(
  paymentMiddleware(
    RECIPIENT_ADDRESS,
    paymentRoutes,
    facilitatorConfig
  )
);
```

## 1ShotAPI Configuration
- **Wallet ID**: `015d0aa6-d6cf-4d84-8db7-164da6e3cd44`
- **NFT Contract Method ID**: `8c250648-6d2a-4748-801d-aa3b23fe622d`
- **NFT Contract**: `0xE52d20090701F2261C9a435142BBCAd8332052cE`
- **Recipient Address**: `0xdDA640F8896f035B1d02710C45D9b0eED3c55669`
- **Chain**: ApeChain (chainId: 33139)

## Environment Variables Required
- `ONESHOT_API_KEY` - 1ShotAPI API key
- `ONESHOT_API_SECRET` - 1ShotAPI API secret

## Theme
- 60s psychedelic, flower power, Grateful Dead aesthetic
- Dark purple/black background with vibrant pink, green, and yellow accents
- Fonts: Righteous (display), Fredoka (groovy body text)
- Peace signs, cosmic patterns, tie-dye vibes

## File Structure
```
client/
├── public/images/     # Product images and logo
├── src/
│   ├── lib/oneshotpay.ts  # 1ShotPay client SDK wrapper
│   ├── pages/home.tsx     # Main store page
│   ├── types/postmate.d.ts # TypeScript declarations
│   └── App.tsx            # Router
server/
├── routes.ts          # API endpoints with x402 middleware
└── storage.ts         # In-memory storage
shared/
└── schema.ts          # Product types and data
```

## Recent Changes
- Integrated x402 facilitator with @1shotapi/x402-facilitator and x402-express
- Changed button text from "Mint NFT" to "Purchase"
- Removed wallet address dialog - Purchase button opens 1ShotPay directly
- NFT recipient is the buyer's address from payment authorization (payload.authorization.from)
- Cleaned up API endpoints - using /api/purchase/:id for x402 payments

## Running the App
The app runs on port 5000 with `npm run dev`

## Testing
- E2E tests verify the purchase flow opens 1ShotPay wallet
- Real x402 payments require user authentication with 1ShotPay passkey wallet
- Real NFT minting uses 1ShotAPI with configured credentials
