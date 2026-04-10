// Common HSN/SAC codes for Indian GST, organized by product category keywords
// This is a curated subset of frequently used codes for retail/general trade

export interface HSNCode {
  code: string;
  description: string;
  gstRate?: number;
  keywords: string[]; // category/product keywords for matching
}

export const HSN_CODES: HSNCode[] = [
  // Foodgrains & Cereals
  { code: '1001', description: 'Wheat and meslin', gstRate: 0, keywords: ['grain', 'grocery', 'food', 'cereal', 'wheat'] },
  { code: '1006', description: 'Rice', gstRate: 0, keywords: ['grain', 'grocery', 'food', 'cereal', 'rice'] },
  { code: '1005', description: 'Maize (corn)', gstRate: 0, keywords: ['grain', 'grocery', 'food', 'cereal'] },
  { code: '0713', description: 'Dried leguminous vegetables (pulses)', gstRate: 0, keywords: ['grocery', 'food', 'pulses', 'dal'] },

  // Dairy
  { code: '0401', description: 'Milk and cream, not concentrated', gstRate: 0, keywords: ['dairy', 'milk', 'grocery', 'food'] },
  { code: '0402', description: 'Milk and cream, concentrated/sweetened', gstRate: 5, keywords: ['dairy', 'milk', 'grocery', 'food'] },
  { code: '0406', description: 'Cheese and curd (paneer)', gstRate: 5, keywords: ['dairy', 'cheese', 'paneer', 'grocery', 'food'] },

  // Fruits & Vegetables
  { code: '0701', description: 'Potatoes, fresh or chilled', gstRate: 0, keywords: ['vegetable', 'grocery', 'food', 'fresh'] },
  { code: '0702', description: 'Tomatoes, fresh or chilled', gstRate: 0, keywords: ['vegetable', 'grocery', 'food', 'fresh'] },
  { code: '0803', description: 'Bananas, fresh or dried', gstRate: 0, keywords: ['fruit', 'grocery', 'food', 'fresh'] },

  // Spices & Condiments
  { code: '0904', description: 'Pepper', gstRate: 5, keywords: ['spice', 'grocery', 'food', 'masala'] },
  { code: '0910', description: 'Ginger, saffron, turmeric', gstRate: 5, keywords: ['spice', 'grocery', 'food', 'masala'] },

  // Beverages
  { code: '2101', description: 'Tea, coffee extracts and concentrates', gstRate: 5, keywords: ['beverage', 'tea', 'coffee', 'food', 'grocery'] },
  { code: '2201', description: 'Waters (mineral, aerated)', gstRate: 18, keywords: ['beverage', 'water', 'drink'] },
  { code: '2202', description: 'Flavoured/sweetened waters, soft drinks', gstRate: 28, keywords: ['beverage', 'drink', 'soft drink', 'juice'] },

  // Packaged Foods
  { code: '1905', description: 'Bread, pastry, cakes, biscuits', gstRate: 18, keywords: ['bakery', 'food', 'bread', 'biscuit', 'grocery'] },
  { code: '1704', description: 'Sugar confectionery (sweets)', gstRate: 18, keywords: ['sweet', 'candy', 'confectionery', 'food'] },
  { code: '2106', description: 'Food preparations (namkeen, snacks)', gstRate: 12, keywords: ['snack', 'food', 'namkeen', 'grocery'] },

  // Oils & Fats
  { code: '1507', description: 'Soybean oil', gstRate: 5, keywords: ['oil', 'grocery', 'food', 'cooking'] },
  { code: '1508', description: 'Groundnut oil', gstRate: 5, keywords: ['oil', 'grocery', 'food', 'cooking'] },
  { code: '1510', description: 'Other olive oils', gstRate: 5, keywords: ['oil', 'grocery', 'food', 'cooking', 'olive'] },
  { code: '1515', description: 'Vegetable fats and oils (sunflower, mustard)', gstRate: 5, keywords: ['oil', 'grocery', 'food', 'cooking'] },

  // Textiles / Garments
  { code: '5208', description: 'Woven cotton fabrics', gstRate: 5, keywords: ['textile', 'fabric', 'cloth', 'clothing', 'garment', 'cotton'] },
  { code: '6101', description: 'Men\'s overcoats, jackets (knitted)', gstRate: 12, keywords: ['clothing', 'garment', 'apparel', 'men'] },
  { code: '6104', description: 'Women\'s suits, dresses, skirts (knitted)', gstRate: 12, keywords: ['clothing', 'garment', 'apparel', 'women'] },
  { code: '6109', description: 'T-shirts, singlets (knitted)', gstRate: 12, keywords: ['clothing', 'garment', 'apparel', 'tshirt'] },
  { code: '6203', description: 'Men\'s suits, trousers, shorts', gstRate: 12, keywords: ['clothing', 'garment', 'apparel', 'men', 'trouser'] },
  { code: '6204', description: 'Women\'s suits, dresses, skirts', gstRate: 12, keywords: ['clothing', 'garment', 'apparel', 'women'] },
  { code: '6205', description: 'Men\'s shirts', gstRate: 12, keywords: ['clothing', 'garment', 'apparel', 'men', 'shirt'] },
  { code: '6206', description: 'Women\'s blouses, shirts', gstRate: 12, keywords: ['clothing', 'garment', 'apparel', 'women', 'blouse'] },

  // Footwear
  { code: '6401', description: 'Waterproof footwear (rubber/plastic)', gstRate: 12, keywords: ['footwear', 'shoe', 'sandal'] },
  { code: '6402', description: 'Footwear with rubber/plastic soles', gstRate: 18, keywords: ['footwear', 'shoe', 'sandal'] },
  { code: '6403', description: 'Footwear with leather uppers', gstRate: 18, keywords: ['footwear', 'shoe', 'leather'] },
  { code: '6404', description: 'Footwear with textile uppers', gstRate: 12, keywords: ['footwear', 'shoe'] },

  // Electronics
  { code: '8471', description: 'Computers, laptops, tablets', gstRate: 18, keywords: ['electronics', 'computer', 'laptop', 'tablet', 'gadget'] },
  { code: '8517', description: 'Telephones, smartphones', gstRate: 18, keywords: ['electronics', 'phone', 'mobile', 'smartphone', 'gadget'] },
  { code: '8518', description: 'Speakers, headphones, microphones', gstRate: 18, keywords: ['electronics', 'audio', 'speaker', 'headphone', 'gadget'] },
  { code: '8528', description: 'Monitors, TVs, projectors', gstRate: 28, keywords: ['electronics', 'tv', 'monitor', 'display', 'gadget'] },
  { code: '8415', description: 'Air conditioning machines', gstRate: 28, keywords: ['electronics', 'appliance', 'ac', 'air conditioner'] },
  { code: '8418', description: 'Refrigerators, freezers', gstRate: 18, keywords: ['electronics', 'appliance', 'fridge', 'refrigerator'] },
  { code: '8450', description: 'Washing machines', gstRate: 18, keywords: ['electronics', 'appliance', 'washing'] },

  // Stationery / Books
  { code: '4901', description: 'Printed books, brochures', gstRate: 0, keywords: ['book', 'stationery', 'education'] },
  { code: '4820', description: 'Registers, notebooks, diaries', gstRate: 18, keywords: ['stationery', 'notebook', 'register'] },
  { code: '9608', description: 'Ball point pens, markers', gstRate: 18, keywords: ['stationery', 'pen', 'marker'] },

  // Cosmetics & Personal Care
  { code: '3303', description: 'Perfumes and toilet waters', gstRate: 28, keywords: ['cosmetic', 'beauty', 'perfume', 'personal care'] },
  { code: '3304', description: 'Beauty/makeup preparations, skincare', gstRate: 28, keywords: ['cosmetic', 'beauty', 'makeup', 'skincare', 'personal care'] },
  { code: '3305', description: 'Hair preparations (shampoo, etc.)', gstRate: 18, keywords: ['cosmetic', 'beauty', 'hair', 'shampoo', 'personal care'] },
  { code: '3306', description: 'Oral hygiene (toothpaste, etc.)', gstRate: 18, keywords: ['personal care', 'dental', 'toothpaste', 'hygiene'] },
  { code: '3401', description: 'Soap, detergent', gstRate: 18, keywords: ['personal care', 'soap', 'cleaning', 'detergent', 'household'] },

  // Hardware / Tools
  { code: '8205', description: 'Hand tools (hammers, pliers, etc.)', gstRate: 18, keywords: ['hardware', 'tool', 'hand tool'] },
  { code: '7318', description: 'Screws, bolts, nuts, washers', gstRate: 18, keywords: ['hardware', 'fastener', 'screw', 'bolt'] },
  { code: '8301', description: 'Padlocks, locks, keys', gstRate: 18, keywords: ['hardware', 'lock', 'key', 'security'] },

  // Furniture
  { code: '9401', description: 'Seats and chairs', gstRate: 18, keywords: ['furniture', 'chair', 'seat'] },
  { code: '9403', description: 'Other furniture (tables, cabinets)', gstRate: 18, keywords: ['furniture', 'table', 'cabinet', 'desk'] },
  { code: '9404', description: 'Mattresses, bed supports', gstRate: 18, keywords: ['furniture', 'mattress', 'bed'] },

  // Pharma & Medical
  { code: '3003', description: 'Medicaments (not packaged for retail)', gstRate: 12, keywords: ['pharma', 'medicine', 'medical', 'health'] },
  { code: '3004', description: 'Medicaments (packaged for retail)', gstRate: 12, keywords: ['pharma', 'medicine', 'medical', 'health', 'drug'] },
  { code: '3005', description: 'Bandages, dressings, surgical', gstRate: 18, keywords: ['pharma', 'medical', 'surgical', 'health'] },

  // Automobile Parts
  { code: '8708', description: 'Parts and accessories of motor vehicles', gstRate: 28, keywords: ['automobile', 'auto', 'vehicle', 'car', 'spare part'] },
  { code: '4011', description: 'New pneumatic rubber tyres', gstRate: 28, keywords: ['automobile', 'auto', 'tyre', 'tire', 'vehicle'] },
  { code: '8711', description: 'Motorcycles and cycles', gstRate: 28, keywords: ['automobile', 'auto', 'motorcycle', 'bike', 'vehicle'] },

  // Jewellery
  { code: '7113', description: 'Articles of jewellery (gold, silver)', gstRate: 3, keywords: ['jewellery', 'jewelry', 'gold', 'silver', 'ornament'] },
  { code: '7117', description: 'Imitation jewellery', gstRate: 3, keywords: ['jewellery', 'jewelry', 'imitation', 'fashion'] },

  // Building Materials
  { code: '2523', description: 'Cement (Portland, etc.)', gstRate: 28, keywords: ['building', 'construction', 'cement'] },
  { code: '7214', description: 'Iron/steel bars and rods', gstRate: 18, keywords: ['building', 'construction', 'steel', 'iron'] },
  { code: '6907', description: 'Ceramic tiles', gstRate: 18, keywords: ['building', 'construction', 'tile', 'ceramic'] },

  // Toys & Sports
  { code: '9503', description: 'Toys (tricycles, dolls, puzzles)', gstRate: 12, keywords: ['toy', 'game', 'kid', 'children'] },
  { code: '9506', description: 'Sports equipment', gstRate: 18, keywords: ['sport', 'fitness', 'game', 'equipment'] },

  // Services (SAC)
  { code: '9954', description: 'Construction services', gstRate: 18, keywords: ['service', 'construction', 'building'] },
  { code: '9971', description: 'Financial & related services', gstRate: 18, keywords: ['service', 'finance', 'banking', 'insurance'] },
  { code: '9972', description: 'Real estate services', gstRate: 18, keywords: ['service', 'real estate', 'property'] },
  { code: '9973', description: 'Leasing/rental services', gstRate: 18, keywords: ['service', 'rental', 'lease'] },
  { code: '9982', description: 'Legal & accounting services', gstRate: 18, keywords: ['service', 'legal', 'accounting'] },
  { code: '9983', description: 'IT and telecom services', gstRate: 18, keywords: ['service', 'it', 'software', 'telecom', 'technology'] },
  { code: '9985', description: 'Support services (security, cleaning)', gstRate: 18, keywords: ['service', 'support', 'security', 'cleaning'] },
  { code: '9986', description: 'Support services (travel, transport)', gstRate: 18, keywords: ['service', 'transport', 'travel', 'logistics'] },
  { code: '9988', description: 'Manufacturing services', gstRate: 18, keywords: ['service', 'manufacturing', 'production'] },
  { code: '9992', description: 'Education services', gstRate: 0, keywords: ['service', 'education', 'training', 'coaching'] },
  { code: '9993', description: 'Health care services', gstRate: 0, keywords: ['service', 'health', 'hospital', 'medical'] },
  { code: '9995', description: 'Recreational, cultural, sporting services', gstRate: 18, keywords: ['service', 'entertainment', 'recreation', 'event'] },
  { code: '9996', description: 'Hospitality services (hotel, restaurant)', gstRate: 18, keywords: ['service', 'hotel', 'restaurant', 'food', 'hospitality'] },
  { code: '9997', description: 'Transport services', gstRate: 18, keywords: ['service', 'transport', 'logistics', 'shipping'] },
];

/**
 * Search HSN codes by query string or category name.
 * Matches against code, description, and keyword tags.
 */
export function searchHSNCodes(query: string, categoryName?: string | null, limit = 15): HSNCode[] {
  const q = query.toLowerCase().trim();
  const cat = categoryName?.toLowerCase().trim() || '';

  if (!q && !cat) return HSN_CODES.slice(0, limit);

  const scored = HSN_CODES.map((hsn) => {
    let score = 0;
    const desc = hsn.description.toLowerCase();

    // Exact code match (highest priority)
    if (q && hsn.code.startsWith(q)) score += 100;

    // Description match
    if (q && desc.includes(q)) score += 40;

    // Keyword match against query
    if (q) {
      for (const kw of hsn.keywords) {
        if (kw.includes(q) || q.includes(kw)) score += 20;
      }
    }

    // Category keyword match
    if (cat) {
      for (const kw of hsn.keywords) {
        if (cat.includes(kw) || kw.includes(cat)) score += 30;
      }
    }

    return { hsn, score };
  });

  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.hsn);
}
