# 🔗 Delhivery Account Integration

## Overview

Connect your Delhivery logistics account to Swiftora for seamless shipment management.

**IMPORTANT:** Delhivery is a **logistics/shipping API**, not an order management system. 

### What Delhivery Does:
- ✅ Create and manage shipments
- ✅ Generate AWB (tracking) numbers
- ✅ Track shipments in real-time
- ✅ Calculate shipping rates
- ✅ Schedule pickups
- ✅ Print shipping labels

### What Delhivery Does NOT Do:
- ❌ Store or sync orders (orders must be created in YOUR system)
- ❌ Manage product catalogs
- ❌ Handle customer data

### Correct Workflow:
1. **Create Order** → Store in Swiftora database
2. **Create Shipment** → Call Delhivery API with order details
3. **Get AWB** → Delhivery assigns tracking number
4. **Track Shipment** → Poll Delhivery or receive webhooks
5. **Update Status** → Update order status in Swiftora database

## Implementation Plan

### 1. Store Delhivery Credentials

Add to `Merchant` model in Prisma:

```prisma
model Merchant {
  // ... existing fields
  
  // Delhivery Integration
  delhiveryApiKey       String?
  delhiveryClientId     String?
  delhiveryEnabled      Boolean  @default(false)
}
```

### 2. API Endpoints

**Connect Delhivery Account**
```
POST /api/integrations/delhivery/connect
Body: { apiKey: "merchant-delhivery-key" }
```

**Create Shipment in Delhivery**
```
POST /api/orders/:orderId/create-shipment
- Takes existing order from database
- Creates shipment in Delhivery
- Returns AWB number
```

**Track Shipment**
```
GET /api/tracking/:awb
- Fetches current status from Delhivery
- Returns tracking history
```

### 3. Dashboard View

User sees:
- **All orders** from Swiftora database
- Shipment status from Delhivery (via AWB tracking)
- Unified view with real-time updates

### 4. Implementation Files

**Backend:**
```typescript
// server/src/routes/integrations.ts
import { Router } from 'express';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { prisma } from '../lib/prisma.js';
import { delhivery } from '../services/delhivery.js';

const router = Router();
router.use(authenticate);

// Connect Delhivery account
router.post('/delhivery/connect', async (req: AuthRequest, res, next) => {
  try {
    const { apiKey, clientId } = req.body;
    
    // Test credentials by making a test API call
    // ... validation logic
    
    await prisma.merchant.update({
      where: { id: req.user!.merchantId! },
      data: {
        delhiveryApiKey: apiKey,
        delhiveryClientId: clientId,
        delhiveryEnabled: true,
      },
    });
    
    res.json({ success: true, message: 'Delhivery account connected' });
  } catch (error) {
    next(error);
  }
});

// Sync orders from Delhivery
router.post('/delhivery/sync', async (req: AuthRequest, res, next) => {
  try {
    const merchant = await prisma.merchant.findUnique({
      where: { id: req.user!.merchantId! },
    });
    
    if (!merchant?.delhiveryApiKey) {
      return res.status(400).json({ error: 'Delhivery not connected' });
    }
    
    // Fetch orders from their Delhivery account
    // Use their API key to fetch their orders
    const delhiveryOrders = await fetchDelhiveryOrders(merchant.delhiveryApiKey);
    
    // Import into our database
    const imported = await importOrders(delhiveryOrders, merchant.id);
    
    await prisma.merchant.update({
      where: { id: merchant.id },
      data: { delhiveryLastSync: new Date() },
    });
    
    res.json({ 
      success: true, 
      synced: imported.length,
      message: `Synced ${imported.length} orders` 
    });
  } catch (error) {
    next(error);
  }
});

export const integrationsRouter = router;
```

**Frontend:**
```typescript
// src/pages/dashboard/Settings.tsx
// Add "Connect Delhivery Account" section

<Card>
  <CardHeader>
    <CardTitle>Delhivery Integration</CardTitle>
    <CardDescription>
      Connect your Delhivery account to sync existing shipments
    </CardDescription>
  </CardHeader>
  <CardContent>
    <Input 
      placeholder="Delhivery API Key" 
      value={delhiveryKey}
      onChange={(e) => setDelhiveryKey(e.target.value)}
    />
    <Button onClick={connectDelhivery}>
      Connect Account
    </Button>
    
    {connected && (
      <Button onClick={syncOrders}>
        Sync Orders
      </Button>
    )}
  </CardContent>
</Card>
```

### 5. Tracking Implementation

**Current tracking page already works:**
- User enters AWB/Order ID
- System fetches from Delhivery API
- Shows tracking info

**Enhanced version:**
```typescript
// If user is logged in, also check our database
const trackShipment = async (trackingId: string) => {
  // 1. Check our database first
  const order = await api.get(`/orders?search=${trackingId}`);
  
  // 2. If found, show from DB (faster)
  if (order.data.length > 0) {
    return order.data[0];
  }
  
  // 3. Otherwise, fetch from Delhivery API
  const tracking = await api.get(`/tracking/track?awb=${trackingId}`);
  return tracking.data;
};
```

## Usage Flow

### For New Users:
1. Register on Swiftora
2. (Optional) Connect Delhivery account in Settings
3. Click "Sync Orders" → imports all existing shipments
4. Create new orders via Swiftora
5. See all orders in unified dashboard

### For Tracking:
1. User enters tracking ID on public page
2. System checks:
   - Our database (if user logged in)
   - Delhivery API (always)
3. Returns tracking info

### Dashboard View:
```
Orders Page:
├── All Orders (default)
├── Created via Swiftora
├── Synced from Delhivery
└── Search/Filter by AWB, Order ID, Customer
```

## Benefits

✅ **Single Sign-On**: Login once to Swiftora
✅ **Unified View**: All orders in one place
✅ **Auto-Sync**: Optional background sync
✅ **Track Anywhere**: Public tracking page + dashboard
✅ **Secure**: Each merchant uses their own Delhivery credentials

## Security

- Store Delhivery API keys encrypted
- Use per-merchant credentials
- Rate limiting on sync endpoints
- Webhook validation for auto-updates

## Next Steps

1. Update Prisma schema with Delhivery fields
2. Create integrations API routes
3. Add "Connect Delhivery" UI in Settings
4. Implement background sync job (optional)
5. Test with real Delhivery account
