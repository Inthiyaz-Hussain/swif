import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/error.js';
import { delhivery } from '../services/delhivery.js';

const router = Router();

router.use(authenticate);

const CreateOrderSchema = z.object({
  // Customer
  customerName: z.string(),
  customerPhone: z.string(),
  customerEmail: z.string().email().optional(),
  
  // Shipping
  shippingAddress: z.string(),
  shippingCity: z.string(),
  shippingState: z.string(),
  shippingPincode: z.string(),
  shippingLandmark: z.string().optional(),
  
  // Product
  productName: z.string(),
  productValue: z.number(),
  quantity: z.number().default(1),
  
  // Payment
  paymentMode: z.enum(['PREPAID', 'COD']),
  codAmount: z.number().optional(),
  
  // Dimensions
  weight: z.number(),
  length: z.number().optional(),
  breadth: z.number().optional(),
  height: z.number().optional(),
  
  // B2B
  isB2B: z.boolean().default(false),
  gstNumber: z.string().optional(),
  invoiceNumber: z.string().optional(),
  deliveryType: z.string().optional(),
  slotDate: z.string().optional(),
  slotTime: z.string().optional(),
  
  // Metadata
  warehouseId: z.string(),
  channel: z.string().optional(),
  notes: z.string().optional(),
});

// List orders
router.get('/', async (req: AuthRequest, res, next) => {
  try {
    const { status, search, page = '1', limit = '50' } = req.query;
    
    const where: any = {
      merchantId: req.user!.merchantId,
    };
    
    if (status && status !== 'ALL') {
      where.status = status;
    }
    
    if (search) {
      where.OR = [
        { orderNumber: { contains: search as string, mode: 'insensitive' } },
        { awbNumber: { contains: search as string, mode: 'insensitive' } },
        { customerName: { contains: search as string, mode: 'insensitive' } },
        { customerPhone: { contains: search as string } },
      ];
    }

    const skip = (parseInt(page as string) - 1) * parseInt(limit as string);
    const take = parseInt(limit as string);

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          warehouse: {
            select: { name: true, pincode: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      prisma.order.count({ where }),
    ]);

    res.json({
      orders,
      pagination: {
        total,
        page: parseInt(page as string),
        limit: parseInt(limit as string),
        totalPages: Math.ceil(total / parseInt(limit as string)),
      },
    });
  } catch (error) {
    next(error);
  }
});

// Get single order
router.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const order = await prisma.order.findFirst({
      where: {
        id: req.params.id,
        merchantId: req.user!.merchantId,
      },
      include: {
        warehouse: true,
        packages: true,
        trackingEvents: {
          orderBy: { timestamp: 'desc' },
        },
      },
    });

    if (!order) {
      throw new AppError(404, 'Order not found');
    }

    res.json(order);
  } catch (error) {
    next(error);
  }
});

// Create order
router.post('/', async (req: AuthRequest, res, next) => {
  try {
    console.log('=== CREATE ORDER REQUEST ===');
    console.log('Body:', JSON.stringify(req.body, null, 2));
    
    // Validate input
    const data = CreateOrderSchema.parse(req.body);
    console.log('Validated data:', data);
    
    if (!req.user!.merchantId) {
      return res.status(400).json({ error: 'Merchant account required' });
    }

    // Generate order number
    const count = await prisma.order.count({
      where: { merchantId: req.user!.merchantId },
    });
    const orderNumber = `ORD${Date.now()}${count + 1}`;
    console.log('Generated order number:', orderNumber);

    // Calculate volumetric and chargeable weight
    let volumetricWeight = 0;
    if (data.length && data.breadth && data.height) {
      volumetricWeight = (data.length * data.breadth * data.height) / 5000;
    }
    const chargeableWeight = Math.max(data.weight, volumetricWeight);

    // Get or create warehouse
    let warehouse = await prisma.warehouse.findFirst({
      where: {
        id: data.warehouseId,
        merchantId: req.user!.merchantId,
      },
    });

    if (!warehouse) {
      console.log('Warehouse not found, creating default');
      warehouse = await prisma.warehouse.create({
        data: {
          merchantId: req.user!.merchantId,
          name: 'Default Warehouse',
          address: '123 Default Address',
          city: 'Mumbai',
          state: 'Maharashtra',
          pincode: '400001',
          phone: '+91-9876543210',
          email: 'warehouse@swiftora.com',
          isDefault: true,
        },
      });
    }
    console.log('Using warehouse:', warehouse.id);

    // Create order in DB
    const order = await prisma.order.create({
      data: {
        orderNumber,
        merchantId: req.user!.merchantId,
        userId: req.user!.id,
        warehouseId: warehouse.id,
        
        customerName: data.customerName,
        customerPhone: data.customerPhone,
        customerEmail: data.customerEmail,
        
        shippingAddress: data.shippingAddress,
        shippingCity: data.shippingCity,
        shippingState: data.shippingState,
        shippingPincode: data.shippingPincode,
        shippingLandmark: data.shippingLandmark,
        
        productName: data.productName,
        productValue: data.productValue,
        quantity: data.quantity,
        
        paymentMode: data.paymentMode,
        codAmount: data.codAmount || 0,
        
        weight: data.weight,
        length: data.length,
        breadth: data.breadth,
        height: data.height,
        volumetricWeight,
        chargeableWeight,
        
        isB2B: data.isB2B,
        gstNumber: data.gstNumber,
        invoiceNumber: data.invoiceNumber,
        deliveryType: data.deliveryType,
        
        channel: data.channel,
        notes: data.notes,
        
        status: 'PENDING',
      },
    });
    console.log('Order created:', order.id);

    // Try to create shipment in Delhivery (non-blocking)
    setImmediate(() => {
      (async () => {
        try {
          console.log('Creating Delhivery shipment for order:', orderNumber);
          const shipmentData = {
            pickup_location: warehouse.name,
            shipments: [{
              name: data.customerName,
              add: data.shippingAddress,
              pin: data.shippingPincode,
              city: data.shippingCity,
              state: data.shippingState,
              country: 'India',
              phone: data.customerPhone,
              order: orderNumber,
              payment_mode: data.paymentMode === 'COD' ? ('COD' as const) : ('Prepaid' as const),
              return_pin: warehouse.pincode,
              return_city: warehouse.city,
              return_phone: warehouse.phone,
              return_add: warehouse.address,
              return_state: warehouse.state,
              return_country: 'India',
              products_desc: data.productName,
              cod_amount: data.codAmount || 0,
              total_amount: data.productValue,
              seller_name: warehouse.name,
              quantity: data.quantity,
              weight: chargeableWeight,
              shipment_width: data.breadth,
              shipment_height: data.height,
              shipping_mode: ('Surface' as const),
              address_type: ('home' as const),
            }],
          };

          const shipmentResponse = await delhivery.createShipment(shipmentData);
          console.log('Delhivery response:', JSON.stringify(shipmentResponse, null, 2));
          
          if (shipmentResponse?.packages?.[0]) {
            const pkg = shipmentResponse.packages[0];
            await prisma.order.update({
              where: { id: order.id },
              data: {
                awbNumber: pkg.waybill,
                courierName: pkg.courier_name || 'Delhivery',
                status: 'READY_TO_SHIP',
              },
            });
            console.log('Order updated with AWB:', pkg.waybill);
          }
        } catch (err: any) {
          console.error('Background Delhivery error:', err.message);
          // Just log - don't fail the response
        }
      })();
    });

    // Return order immediately (shipment creation happens in background)
    return res.status(201).json({ order });
  } catch (error: any) {
    console.error('=== CREATE ORDER ERROR ===', error);
    
    // Handle Zod validation errors
    if (error.name === 'ZodError') {
      return res.status(400).json({
        error: 'Validation failed',
        details: error.errors,
      });
    }
    
    // Handle other errors
    return res.status(500).json({
      error: error.message || 'Failed to create order',
      ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
    });
  }
});

// Cancel order
router.post('/:id/cancel', async (req: AuthRequest, res, next) => {
  try {
    const order = await prisma.order.findFirst({
      where: {
        id: req.params.id,
        merchantId: req.user!.merchantId,
      },
    });

    if (!order) {
      throw new AppError(404, 'Order not found');
    }

    if (!['PENDING', 'READY_TO_SHIP'].includes(order.status)) {
      throw new AppError(400, 'Cannot cancel order in current status');
    }

    const updated = await prisma.order.update({
      where: { id: order.id },
      data: { status: 'CANCELLED' },
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// Bulk import orders
router.post('/bulk/import', async (req: AuthRequest, res, next) => {
  try {
    const { orders } = req.body;
    
    if (!Array.isArray(orders) || orders.length === 0) {
      throw new AppError(400, 'Invalid orders data');
    }

    // TODO: Implement bulk import with job queue
    // For now, return placeholder
    res.json({
      message: 'Bulk import started',
      jobId: `job_${Date.now()}`,
      total: orders.length,
    });
  } catch (error) {
    next(error);
  }
});

// Sync and fetch all orders from Delhivery account
router.get('/delhivery/sync', async (req: AuthRequest, res, next) => {
  try {
    // Get user's merchant ID
    const user = await prisma.user.findUnique({
      where: { id: req.user?.id },
    });

    if (!user?.merchantId) {
      return res.json({
        message: 'No merchant found',
        orders: [],
        synced: 0,
      });
    }

    // Fetch orders from OUR database, not Delhivery
    const orders = await prisma.order.findMany({
      where: {
        merchantId: user.merchantId,
      },
      orderBy: {
        createdAt: 'desc'
      },
      take: 100,
    });

    console.log(`Found ${orders.length} orders in database for merchant ${user.merchantId}`);

    res.json({
      message: 'Orders from Swiftora database',
      orders: orders,
      synced: orders.length,
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    next(error);
  }
});

// Sync orders from Delhivery and save to database
router.post('/delhivery/sync-now', async (req: AuthRequest, res, next) => {
  try {
    // Get user's merchant
    const user = await prisma.user.findUnique({
      where: { id: req.user?.id },
      include: { merchant: true },
    });

    if (!user?.merchant) {
      return res.status(400).json({ error: 'No merchant account found' });
    }

    console.log(`Syncing Delhivery orders for merchant: ${user.merchant.companyName}`);

    // Fetch orders from Delhivery for last 60 days
    const delhiveryOrders = await delhivery.syncOrdersByDateRange();

    if (!delhiveryOrders || delhiveryOrders.length === 0) {
      // Update last sync time even if no orders
      await prisma.merchant.update({
        where: { id: user.merchantId! },
        data: { delhiveryLastSync: new Date() },
      });

      return res.json({
        message: 'Sync completed - no new orders found',
        synced: 0,
        orders: [],
      });
    }

    console.log(`Syncing ${delhiveryOrders.length} orders from Delhivery`);

    // Map and save to database
    const savedOrders = [];
    for (const d of delhiveryOrders) {
      try {
        const order = await prisma.order.upsert({
          where: { awbNumber: d.waybill || 'temp-' + Math.random() },
          update: {
            status: d.status || 'PENDING',
            updatedAt: new Date(),
          },
          create: {
            orderNumber: d.order || d.waybill || `ORD-${Date.now()}`,
            awbNumber: d.waybill,
            merchantId: user.merchantId!,
            
            // Customer info
            customerName: d.name || 'N/A',
            customerEmail: d.email || undefined,
            customerPhone: d.phone || d.mobile || undefined,
            
            // Shipping info
            shippingAddress: d.add || 'N/A',
            shippingCity: d.city || undefined,
            shippingState: d.state || undefined,
            shippingPincode: d.pin || undefined,
            shippingLandmark: d.landmark || undefined,
            
            // Order details
            productName: 'Order from Delhivery',
            productValue: d.cod_amount ? parseFloat(d.cod_amount) : 0,
            status: d.status || 'PENDING',
            paymentMode: d.payment_mode === 'COD' ? 'COD' : 'PREPAID',
            codAmount: d.cod_amount ? parseFloat(d.cod_amount) : 0,
            weight: d.weight ? parseFloat(d.weight) : 1,
            
            // Delhivery tracking
            expectedDelivery: d.expected_delivery_date ? new Date(d.expected_delivery_date) : undefined,
            trackingStatus: d.status,
          },
        });
        savedOrders.push(order);
      } catch (error: any) {
        console.error(`Failed to save order ${d.waybill}:`, error.message);
      }
    }

    // Update merchant's last sync time
    await prisma.merchant.update({
      where: { id: user.merchantId! },
      data: { delhiveryLastSync: new Date() },
    });

    console.log(`Successfully synced ${savedOrders.length} orders to database`);

    res.json({
      message: `Synced ${savedOrders.length} orders from Delhivery`,
      synced: savedOrders.length,
      orders: savedOrders,
    });
  } catch (error) {
    console.error('Sync error:', error);
    next(error);
  }
});

export const ordersRouter = router;
