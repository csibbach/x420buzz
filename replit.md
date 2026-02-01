# x420.buzz - Psychedelic NFT Dispensary

## Overview
x420.buzz is a hackathon project - an online NFT store with a 1960s psychedelic, flower power, Grateful Dead aesthetic. The store sells NFTs representing "strains" and uses crypto payments via the x402 protocol.

## Tech Stack
- **Frontend**: React + TypeScript + Vite + TailwindCSS + shadcn/ui
- **Backend**: Express.js + TypeScript
- **Payments**: x402 protocol on Base mainnet (USDC) via 1ShotPay SDK
- **NFTs**: Minted on ApeChain via 1ShotAPI

## Key Features
1. **Product Catalog**: 6 strains with funny names and psychedelic generated artwork
2. **1ShotPay Integration**: Embedded wallet iframe for x402 passkey payments
3. **x402 Checkout**: Payment-required endpoints for agent-compatible purchases
4. **NFT Minting**: Each purchase mints an NFT on ApeChain via 1ShotAPI

## 1ShotPay Client Integration
The frontend integrates the 1ShotPay client SDK for x402 payments:
- `client/src/lib/oneshotpay.ts` - OneShotPayClient wrapper using Postmate for iframe communication
- Initializes an iframe pointing to `https://1shotpay.com/{locale}/wallet`
- Supports `getERC3009Signature()` for EIP-3009 payment authorization
- Supports `x402Fetch()` for automatic x402 payment handling

### Flow
1. User clicks "Mint NFT" on a product
2. Dialog opens with option to "Connect 1ShotPay Wallet" or enter address manually
3. If connected: Uses 1ShotPay `x402Fetch()` for real payment with ERC-3009 signature
4. If not connected: Falls back to demo mode with simulated payment
5. Backend validates payment and mints NFT via 1ShotAPI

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

### GET /api/checkout/:productId
Returns 402 Payment Required with x402 payment details:
```json
{
  "x402Version": 1,
  "accepts": [{
    "scheme": "exact",
    "network": "base",
    "maxAmountRequired": "10000",
    "payTo": "0x544c715434b50563630ad6b2cae6f7296f3edaba",
    "asset": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913"
  }]
}
```

### POST /api/checkout/:productId
Complete purchase with x402 payment header
- Header: `X-Payment` - Base64 encoded ERC-3009 transferWithAuthorization payload
- On success, mints NFT on ApeChain to the buyer address

### POST /api/simulate-purchase/:productId
Demo endpoint for testing without real payments
- Body: `{ "buyerAddress": "0x..." }`

## 1ShotAPI Configuration
- **Business ID**: `828ceac4-e873-4faf-8c38-46b71436aa8e`
- **Wallet ID**: `015d0aa6-d6cf-4d84-8db7-164da6e3cd44`
- **NFT Contract Method ID**: `8c250648-6d2a-4748-801d-aa3b23fe622d`
- **NFT Contract**: `0xE52d20090701F2261C9a435142BBCAd8332052cE`
- **Recipient Address**: `0x544c715434b50563630ad6b2cae6f7296f3edaba`
- **Chain**: ApeChain (chainId: 33139)

## Environment Variables Required
- `ONESHOT_API_KEY` - 1ShotAPI API key (for real NFT minting)
- `ONESHOT_API_SECRET` - 1ShotAPI API secret (for real NFT minting)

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
├── routes.ts          # API endpoints with x402
└── storage.ts         # In-memory storage
shared/
└── schema.ts          # Product types and data
```

## Recent Changes
- Added 1ShotPay client SDK integration for x402 passkey payments
- Implemented OneShotPayClient wrapper with Postmate for iframe communication
- Added "Connect 1ShotPay Wallet" button in purchase dialog
- Falls back to demo mode when not authenticated with 1ShotPay
- Product catalog with 6 strains and generated artwork
- x402 checkout endpoint for crypto payments
- NFT minting integration via 1ShotAPI

## Running the App
The app runs on port 5000 with `npm run dev`

## Testing
- E2E tests pass in demo mode (without 1ShotPay authentication)
- Real x402 payments require user authentication with 1ShotPay passkey wallet
- Real NFT minting requires ONESHOT_API_KEY and ONESHOT_API_SECRET
