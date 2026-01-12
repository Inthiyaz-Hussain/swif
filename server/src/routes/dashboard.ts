import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { authenticate, AuthRequest } from '../middleware/auth.js';

const router = Router();

router.use(authenticate);

// Dashboard overview
router.get('/overview', async (req: AuthRequest, res, next) => {
  try {
    const merchantId = req.user!.merchantId!;
    
    // Today's date range
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get stats
    const [
      totalOrders,
      todayOrders,
      activeOrders,
      deliveredOrders,
      pendingPickups,
      merchant,
    ] = await Promise.all([
      prisma.order.count({ where: { merchantId } }),
      prisma.order.count({
        where: {
          merchantId,
          createdAt: { gte: today, lt: tomorrow },
        },
      }),
      prisma.order.count({
        where: {
          merchantId,
          status: { in: ['IN_TRANSIT', 'OUT_FOR_DELIVERY'] },
        },
      }),
      prisma.order.count({
        where: {
          merchantId,
          status: 'DELIVERED',
        },
      }),
      prisma.pickup.count({
        where: {
          merchantId,
          status: 'SCHEDULED',
          scheduledDate: { gte: today },
        },
      }),
      prisma.merchant.findUnique({
        where: { id: merchantId },
        select: { walletBalance: true, creditLimit: true },
      }),
    ]);

    // Recent orders
    const recentOrders = await prisma.order.findMany({
      where: { merchantId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: {
        warehouse: {
          select: { name: true },
        },
      },
    });

    // Upcoming pickups
    const upcomingPickups = await prisma.pickup.findMany({
      where: {
        merchantId,
        status: 'SCHEDULED',
        scheduledDate: { gte: today },
      },
      orderBy: { scheduledDate: 'asc' },
      take: 5,
      include: {
        warehouse: {
          select: { name: true, address: true },
        },
      },
    });

    res.json({
      stats: {
        totalOrders,
        todayOrders,
        activeOrders,
        deliveredOrders,
        pendingPickups,
        walletBalance: merchant?.walletBalance || 0,
        creditLimit: merchant?.creditLimit || 0,
      },
      recentOrders,
      upcomingPickups,
    });
  } catch (error) {
    next(error);
  }
});

// Analytics data
router.get('/analytics', async (req: AuthRequest, res, next) => {
  try {
    const merchantId = req.user!.merchantId!;
    const { period = '7d' } = req.query;

    let startDate = new Date();
    switch (period) {
      case '7d':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(startDate.getDate() - 90);
        break;
      default:
        startDate.setDate(startDate.getDate() - 7);
    }

    // Orders by date
    const orders = await prisma.order.findMany({
      where: {
        merchantId,
        createdAt: { gte: startDate },
      },
      select: {
        createdAt: true,
        status: true,
        paymentMode: true,
        codAmount: true,
      },
    });

    // Group by date
    const ordersByDate: Record<string, number> = {};
    const deliveredByDate: Record<string, number> = {};
    const revenueByDate: Record<string, number> = {};

    orders.forEach(order => {
      const date = order.createdAt.toISOString().split('T')[0];
      ordersByDate[date] = (ordersByDate[date] || 0) + 1;
      
      if (order.status === 'DELIVERED') {
        deliveredByDate[date] = (deliveredByDate[date] || 0) + 1;
        revenueByDate[date] = (revenueByDate[date] || 0) + (Number(order.codAmount) || 0);
      }
    });

    // Status distribution
    const statusCounts: Record<string, number> = {};
    orders.forEach(order => {
      statusCounts[order.status] = (statusCounts[order.status] || 0) + 1;
    });

    res.json({
      ordersByDate,
      deliveredByDate,
      revenueByDate,
      statusCounts,
      total: orders.length,
    });
  } catch (error) {
    next(error);
  }
});

export const dashboardRouter = router;
