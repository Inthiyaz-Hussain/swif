import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';
import { AppError } from '../middleware/error.js';

const router = Router();

router.use(authenticate);

const CreateWarehouseSchema = z.object({
  name: z.string(),
  contactPerson: z.string().optional(),
  phone: z.string(),
  email: z.string().email().optional(),
  address: z.string(),
  city: z.string(),
  state: z.string(),
  pincode: z.string(),
  isDefault: z.boolean().optional(),
});

// List warehouses
router.get('/', async (req: AuthRequest, res, next) => {
  try {
    const warehouses = await prisma.warehouse.findMany({
      where: {
        merchantId: req.user!.merchantId!,
        isActive: true,
      },
      orderBy: [
        { isDefault: 'desc' },
        { name: 'asc' },
      ],
    });

    res.json(warehouses);
  } catch (error) {
    next(error);
  }
});

// Get single warehouse
router.get('/:id', async (req: AuthRequest, res, next) => {
  try {
    const warehouse = await prisma.warehouse.findFirst({
      where: {
        id: req.params.id,
        merchantId: req.user!.merchantId!,
      },
    });

    if (!warehouse) {
      throw new AppError(404, 'Warehouse not found');
    }

    res.json(warehouse);
  } catch (error) {
    next(error);
  }
});

// Create warehouse
router.post('/', async (req: AuthRequest, res, next) => {
  try {
    const data = CreateWarehouseSchema.parse(req.body);

    if (!req.user!.merchantId) {
      throw new AppError(400, 'Merchant account required');
    }

    // If this is set as default, unset other defaults
    if (data.isDefault) {
      await prisma.warehouse.updateMany({
        where: {
          merchantId: req.user!.merchantId,
          isDefault: true,
        },
        data: { isDefault: false },
      });
    }

    const warehouse = await prisma.warehouse.create({
      data: {
        ...data,
        merchantId: req.user!.merchantId,
      },
    });

    res.status(201).json(warehouse);
  } catch (error) {
    next(error);
  }
});

// Update warehouse
router.put('/:id', async (req: AuthRequest, res, next) => {
  try {
    const data = CreateWarehouseSchema.partial().parse(req.body);

    const warehouse = await prisma.warehouse.findFirst({
      where: {
        id: req.params.id,
        merchantId: req.user!.merchantId!,
      },
    });

    if (!warehouse) {
      throw new AppError(404, 'Warehouse not found');
    }

    // If setting as default, unset other defaults
    if (data.isDefault) {
      await prisma.warehouse.updateMany({
        where: {
          merchantId: req.user!.merchantId!,
          isDefault: true,
          id: { not: warehouse.id },
        },
        data: { isDefault: false },
      });
    }

    const updated = await prisma.warehouse.update({
      where: { id: warehouse.id },
      data,
    });

    res.json(updated);
  } catch (error) {
    next(error);
  }
});

// Delete warehouse
router.delete('/:id', async (req: AuthRequest, res, next) => {
  try {
    const warehouse = await prisma.warehouse.findFirst({
      where: {
        id: req.params.id,
        merchantId: req.user!.merchantId!,
      },
    });

    if (!warehouse) {
      throw new AppError(404, 'Warehouse not found');
    }

    // Soft delete
    await prisma.warehouse.update({
      where: { id: warehouse.id },
      data: { isActive: false },
    });

    res.json({ message: 'Warehouse deleted successfully' });
  } catch (error) {
    next(error);
  }
});

export const warehousesRouter = router;
