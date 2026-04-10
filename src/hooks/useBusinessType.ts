import { useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';

export type CustomerType = 'b2b' | 'b2c' | 'both';
export type BusinessCategory = 'wholesale' | 'retail' | 'manufacturing' | 'distribution' | 'services' | 'ecommerce' | 'general';

interface BusinessTypeInfo {
  category: BusinessCategory;
  customerType: CustomerType;
  /** Show GSTIN fields, credit terms, place of supply */
  showB2BFeatures: boolean;
  /** Show loyalty points, quick billing */
  showB2CFeatures: boolean;
  /** Show detailed GST invoice format (challan, PO, e-way) */
  showDetailedInvoice: boolean;
  /** Show simplified retail receipt */
  showRetailBilling: boolean;
}

/**
 * Parses the shop_type stored as "category_customerType" (e.g. "wholesale_b2b")
 * and returns feature flags for B2B/B2C conditional rendering.
 */
export function useBusinessType(): BusinessTypeInfo {
  const { userRoles, currentShopId } = useAuth();

  return useMemo(() => {
    const shop = userRoles.find(r => r.shop_id === currentShopId)?.shop;
    const shopType = shop?.shop_type || 'general';

    // Parse "category_customerType" format
    const parts = shopType.split('_');
    let category: BusinessCategory = 'general';
    let customerType: CustomerType = 'both';

    if (parts.length >= 2) {
      category = parts[0] as BusinessCategory;
      customerType = parts[parts.length - 1] as CustomerType;
    } else {
      // Legacy shop types (grocery, medical, etc.) default to "both"
      category = 'general';
      customerType = 'both';
    }

    // Validate customerType
    if (!['b2b', 'b2c', 'both'].includes(customerType)) {
      customerType = 'both';
    }

    const showB2BFeatures = customerType === 'b2b' || customerType === 'both';
    const showB2CFeatures = customerType === 'b2c' || customerType === 'both';

    return {
      category,
      customerType,
      showB2BFeatures,
      showB2CFeatures,
      showDetailedInvoice: showB2BFeatures,
      showRetailBilling: showB2CFeatures,
    };
  }, [userRoles, currentShopId]);
}
