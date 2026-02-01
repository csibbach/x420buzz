# x420.buzz - Psychedelic NFT Dispensary

## Overview
x420.buzz is a hackathon project - an online NFT store with a 1960s psychedelic, flower power, Grateful Dead aesthetic. The store sells NFTs representing "strains" and uses crypto payments via the x402 protocol.

## Tech Stack
- **Frontend**: React + TypeScript + Vite + TailwindCSS + shadcn/ui
- **Backend**: Express.js + TypeScript
- **Payments**: x402 protocol on Base mainnet (USDC)
- **NFTs**: Minted on ApeChain via 1ShotAPI

## Key Features
1. **Product Catalog**: 6 strains with funny names and psychedelic generated artwork
2. **x402 Checkout**: Payment-required endpoints for agent-compatible purchases
3. **NFT Minting**: Each purchase mints an NFT on ApeChain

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
Returns 402 Payment Required with x402 payment details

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
│   ├── pages/home.tsx # Main store page
│   └── App.tsx        # Router
server/
├── routes.ts          # API endpoints with x402
└── storage.ts         # In-memory storage
shared/
└── schema.ts          # Product types and data
```

## Recent Changes
- Initial implementation with psychedelic theme
- Product catalog with 6 strains and generated artwork
- x402 checkout endpoint for crypto payments
- NFT minting integration via 1ShotAPI

## Running the App
The app runs on port 5000 with `npm run dev`
