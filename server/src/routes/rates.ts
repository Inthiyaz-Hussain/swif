import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { delhivery } from '../services/delhivery.js';

const router = Router();

const CalculateRateSchema = z.object({
  originPincode: z.string(),
  destinationPincode: z.string(),
  weight: z.number(),
  paymentMode: z.enum(['PREPAID', 'COD']),
  codAmount: z.number().optional(),
});

router.post('/calculate', authenticate, async (req, res, next) => {
  try {
    const data = CalculateRateSchema.parse(req.body);
    
    // Check cache
    const cacheKey = `${data.originPincode}-${data.destinationPincode}-${data.weight}-${data.paymentMode}`;
    const cached = await prisma.rateCache.findFirst({
      where: {
        originPincode: data.originPincode,
        destinationPincode: data.destinationPincode,
        weight: data.weight,
        paymentMode: data.paymentMode,
        expiresAt: { gt: new Date() },
      },
    });

    if (cached) {
      return res.json({
        rate: cached.rate,
        courierName: cached.courierName,
        cached: true,
      });
    }

    // Fetch from Delhivery
    const result = await delhivery.calculateRate({
      origin_pin: data.originPincode,
      destination_pin: data.destinationPincode,
      weight: data.weight,
      payment_mode: data.paymentMode === 'COD' ? 'COD' : 'Prepaid',
      cod_amount: data.codAmount,
    });

    const rate = result[0]?.total_amount || 0;

    // Cache for 24 hours
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 24);

    await prisma.rateCache.create({
      data: {
        originPincode: data.originPincode,
        destinationPincode: data.destinationPincode,
        weight: data.weight,
        paymentMode: data.paymentMode,
        rate,
        courierName: 'Delhivery',
        expiresAt,
      },
    });

    res.json({
      rate,
      courierName: 'Delhivery',
      breakdown: result[0],
      cached: false,
    });
  } catch (error) {
    next(error);
  }
});

export const ratesRouter = router;
