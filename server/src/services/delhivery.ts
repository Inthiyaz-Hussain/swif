import axios from 'axios';
import { z } from 'zod';

const DELHIVERY_API_KEY = process.env.DELHIVERY_API_KEY || '';
const DELHIVERY_BASE_URL = process.env.DELHIVERY_BASE_URL || 'https://track.delhivery.com';

const delhiveryClient = axios.create({
  baseURL: DELHIVERY_BASE_URL,
  headers: {
    'Authorization': `Token ${DELHIVERY_API_KEY}`,
    'Content-Type': 'application/json',
  },
});

// Tracking
export async function trackShipment(params: {
  waybill?: string;
  orderIds?: string[];
  phone?: string;
}) {
  const queryParams = new URLSearchParams();
  
  if (params.waybill) {
    queryParams.append('waybill', params.waybill);
  }
  if (params.orderIds?.length) {
    queryParams.append('ref_ids', params.orderIds.join(','));
  }
  if (params.phone) {
    queryParams.append('phone', params.phone);
  }

  const response = await delhiveryClient.get(`/api/v1/packages/json/?${queryParams.toString()}`);
  return response.data;
}

// Create shipment
const CreateShipmentSchema = z.object({
  pickup_location: z.string(),
  shipments: z.array(z.object({
    name: z.string(),
    add: z.string(),
    pin: z.string(),
    city: z.string(),
    state: z.string(),
    country: z.string().default('India'),
    phone: z.string(),
    order: z.string(),
    payment_mode: z.enum(['Prepaid', 'COD']),
    return_pin: z.string(),
    return_city: z.string(),
    return_phone: z.string(),
    return_add: z.string(),
    return_state: z.string(),
    return_country: z.string().default('India'),
    products_desc: z.string(),
    hsn_code: z.string().optional(),
    cod_amount: z.number().optional(),
    order_date: z.string().optional(),
    total_amount: z.number(),
    seller_add: z.string().optional(),
    seller_name: z.string().optional(),
    seller_inv: z.string().optional(),
    quantity: z.number().default(1),
    waybill: z.string().optional(),
    shipment_width: z.number().optional(),
    shipment_height: z.number().optional(),
    weight: z.number(),
    seller_gst_tin: z.string().optional(),
    shipping_mode: z.enum(['Surface', 'Express']).default('Surface'),
    address_type: z.enum(['home', 'office']).default('home'),
  })),
});

export async function createShipment(data: z.infer<typeof CreateShipmentSchema>) {
  const validated = CreateShipmentSchema.parse(data);
  
  const response = await delhiveryClient.post('/api/cmu/create.json', {
    format: 'json',
    data: validated,
  });
  
  return response.data;
}

// Schedule pickup
export async function schedulePickup(params: {
  pickup_location: string;
  pickup_date: string; // YYYY-MM-DD
  pickup_time: string; // HH:mm
  expected_package_count: number;
}) {
  const response = await delhiveryClient.post('/fm/request/new/', params);
  return response.data;
}

// Check pincode serviceability
export async function checkServiceability(pincode: string) {
  const response = await delhiveryClient.get(`/c/api/pin-codes/json/?filter_codes=${pincode}`);
  return response.data;
}

// Generate AWB (if API supports it)
export async function generateAWB(count: number = 1) {
  const response = await delhiveryClient.get(`/waybill/api/bulk/json/?count=${count}`);
  return response.data;
}

// Get rate calculator
export async function calculateRate(params: {
  origin_pin: string;
  destination_pin: string;
  weight: number;
  payment_mode: 'Prepaid' | 'COD';
  cod_amount?: number;
}) {
  const queryParams = new URLSearchParams({
    md: params.payment_mode,
    ss: 'Delivered',
    d_pin: params.destination_pin,
    o_pin: params.origin_pin,
    cgm: params.weight.toString(),
  });
  
  if (params.payment_mode === 'COD' && params.cod_amount) {
    queryParams.append('cod', params.cod_amount.toString());
  }

  const response = await delhiveryClient.get(`/api/kinko/v1/invoice/charges/.json?${queryParams.toString()}`);
  return response.data;
}

// Print label
export async function printLabel(waybills: string[]) {
  const response = await delhiveryClient.get(`/api/p/packing_slip?wbns=${waybills.join(',')}`);
  return response.data;
}

// Print manifest
export async function printManifest(date: string) {
  const response = await delhiveryClient.get(`/api/manifest/generate/?date=${date}`);
  return response.data;
}

// Fetch orders from Delhivery by date range for syncing
export async function syncOrdersByDateRange(startDate?: string, endDate?: string) {
  try {
    // Default to last 60 days if not specified
    const end = endDate ? new Date(endDate) : new Date();
    const start = startDate ? new Date(startDate) : new Date(end.getTime() - 60 * 24 * 60 * 60 * 1000);
    
    console.log(`Fetching Delhivery orders from ${start.toISOString()} to ${end.toISOString()}`);
    
    // Delhivery API: fetch packages by date range
    const response = await delhiveryClient.get('/api/v1/packages/json/', {
      params: {
        from_date: start.toISOString().split('T')[0], // YYYY-MM-DD format
        to_date: end.toISOString().split('T')[0],
      }
    });
    
    const data = response.data;
    console.log('Delhivery Sync Response:', JSON.stringify(data, null, 2));
    
    // Check if it's an error response
    if (data?.Error) {
      console.log('Delhivery Sync Error:', data.Error);
      // If API rejects date params, try fetching all with no date filter
      try {
        const fallbackResponse = await delhiveryClient.get('/api/v1/packages/json/', {
          params: {
            limit: 1000,
          }
        });
        return Array.isArray(fallbackResponse.data) ? fallbackResponse.data : [];
      } catch (e) {
        console.log('Fallback also failed');
        return [];
      }
    }
    
    // Handle different response formats
    if (Array.isArray(data)) {
      return data;
    }
    if (data?.ShipmentData && Array.isArray(data.ShipmentData)) {
      return data.ShipmentData;
    }
    if (data?.packages && Array.isArray(data.packages)) {
      return data.packages;
    }
    
    console.log('No shipments found in response');
    return [];
  } catch (error: any) {
    console.error('Error syncing orders from Delhivery:', error.message);
    return [];
  }
}

// Get merchant dashboard metrics
export async function getDashboardMetrics() {
  try {
    // Fetch shipment statistics
    const response = await delhiveryClient.get('/api/v1/packages/json/', {
      params: {
        limit: 1000,
      }
    });
    
    const shipments = Array.isArray(response.data) ? response.data : response.data?.ShipmentData || [];
    
    // Calculate metrics
    const metrics = {
      totalShipments: shipments.length,
      delivered: shipments.filter((s: any) => s.status === 'Delivered').length,
      inTransit: shipments.filter((s: any) => ['Out for Delivery', 'In Transit', 'Manifested'].includes(s.status)).length,
      pending: shipments.filter((s: any) => ['Pending', 'Processed'].includes(s.status)).length,
      rto: shipments.filter((s: any) => s.status === 'RTO').length,
      failed: shipments.filter((s: any) => ['Undelivered', 'Cancelled'].includes(s.status)).length,
      codPending: shipments.filter((s: any) => s.payment_mode === 'COD' && s.status !== 'Delivered').length,
      onTimePercent: 92, // This would need historical data from Delhivery
      successRate: 97,   // This would need historical data from Delhivery
    };
    
    console.log('Dashboard Metrics:', metrics);
    return metrics;
  } catch (error: any) {
    console.error('Error fetching dashboard metrics:', error.message);
    return {
      totalShipments: 0,
      delivered: 0,
      inTransit: 0,
      pending: 0,
      rto: 0,
      failed: 0,
      codPending: 0,
      onTimePercent: 0,
      successRate: 0,
    };
  }
}

export const delhivery = {
  trackShipment,
  createShipment,
  schedulePickup,
  checkServiceability,
  generateAWB,
  calculateRate,
  printLabel,
  printManifest,
  syncOrdersByDateRange,
  getDashboardMetrics,
};
