import React, { createContext, useContext, useState, ReactNode } from 'react';

type Language = 'en' | 'hi';

interface Translations {
  [key: string]: {
    en: string;
    hi: string;
  };
}

const translations: Translations = {
  dashboard: { en: 'Dashboard', hi: 'डैशबोर्ड' },
  aiAssistant: { en: 'AI Assistant', hi: 'AI सहायक' },
  billing: { en: 'Billing', hi: 'बिलिंग' },
  inventory: { en: 'Inventory', hi: 'इन्वेंटरी' },
  customers: { en: 'Customers', hi: 'ग्राहक' },
  suppliers: { en: 'Suppliers', hi: 'आपूर्तिकर्ता' },
  expenses: { en: 'Expenses', hi: 'खर्च' },
  reports: { en: 'Reports', hi: 'रिपोर्ट' },
  createInvoice: { en: 'Sale Invoice', hi: 'बिक्री चालान' },
  purchaseInvoice: { en: 'Purchase Invoice', hi: 'खरीद चालान' },
  purchaseHistory: { en: 'Purchase History', hi: 'खरीद इतिहास' },
  returns: { en: 'Returns', hi: 'वापसी' },
  salesHistory: { en: 'Sales History', hi: 'बिक्री इतिहास' },
  settings: { en: 'Settings', hi: 'सेटिंग्स' },
  todaySales: { en: "Today's Sales", hi: 'आज की बिक्री' },
  totalRevenue: { en: 'Total Revenue', hi: 'कुल राजस्व' },
  totalCustomers: { en: 'Total Customers', hi: 'कुल ग्राहक' },
  lowStock: { en: 'Low Stock Items', hi: 'कम स्टॉक आइटम' },
  pendingPayments: { en: 'Pending Payments', hi: 'लंबित भुगतान' },
  newSale: { en: 'New Sale', hi: 'नई बिक्री' },
  addProduct: { en: 'Add Product', hi: 'उत्पाद जोड़ें' },
  addCustomer: { en: 'Add Customer', hi: 'ग्राहक जोड़ें' },
  viewReports: { en: 'View Reports', hi: 'रिपोर्ट देखें' },
  search: { en: 'Search...', hi: 'खोजें...' },
  searchProducts: { en: 'Search products...', hi: 'उत्पाद खोजें...' },
  cart: { en: 'Cart', hi: 'कार्ट' },
  total: { en: 'Total', hi: 'कुल' },
  subtotal: { en: 'Subtotal', hi: 'उप-कुल' },
  tax: { en: 'Tax (GST)', hi: 'कर (जीएसटी)' },
  discount: { en: 'Discount', hi: 'छूट' },
  checkout: { en: 'Checkout', hi: 'चेकआउट' },
  cash: { en: 'Cash', hi: 'नकद' },
  upi: { en: 'UPI', hi: 'यूपीआई' },
  card: { en: 'Card', hi: 'कार्ड' },
  products: { en: 'Products', hi: 'उत्पाद' },
  category: { en: 'Category', hi: 'श्रेणी' },
  price: { en: 'Price', hi: 'मूल्य' },
  stock: { en: 'Stock', hi: 'स्टॉक' },
  actions: { en: 'Actions', hi: 'कार्रवाई' },
  name: { en: 'Name', hi: 'नाम' },
  phone: { en: 'Phone', hi: 'फ़ोन' },
  email: { en: 'Email', hi: 'ईमेल' },
  totalPurchases: { en: 'Total Purchases', hi: 'कुल खरीदारी' },
  lastVisit: { en: 'Last Visit', hi: 'अंतिम विज़िट' },
  welcome: { en: 'Welcome back!', hi: 'वापसी पर स्वागत है!' },
  quickActions: { en: 'Quick Actions', hi: 'त्वरित कार्रवाई' },
  recentSales: { en: 'Recent Sales', hi: 'हाल की बिक्री' },
  topProducts: { en: 'Top Products', hi: 'शीर्ष उत्पाद' },
  salesOverview: { en: 'Sales Overview', hi: 'बिक्री अवलोकन' },
  thisWeek: { en: 'This Week', hi: 'इस सप्ताह' },
  thisMonth: { en: 'This Month', hi: 'इस महीने' },
  inStock: { en: 'In Stock', hi: 'स्टॉक में' },
  outOfStock: { en: 'Out of Stock', hi: 'स्टॉक में नहीं' },
  lowStockAlert: { en: 'Low Stock', hi: 'कम स्टॉक' },
  all: { en: 'All', hi: 'सभी' },
  active: { en: 'Active', hi: 'सक्रिय' },
  loyaltyPoints: { en: 'Loyalty Points', hi: 'लॉयल्टी पॉइंट्स' },
};

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<Language>('en');

  const t = (key: string): string => {
    return translations[key]?.[language] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
