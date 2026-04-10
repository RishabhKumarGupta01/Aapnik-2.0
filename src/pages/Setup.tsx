import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import {
  Store, Factory, Truck, ShoppingCart, Briefcase, Package,
  Users, Building2, Warehouse, ArrowRight, ArrowLeft, Check
} from 'lucide-react';
import { z } from 'zod';

const shopNameSchema = z.string().min(2, 'Business name must be at least 2 characters').max(100);

const businessCategories = [
  { value: 'wholesale', label: 'Wholesale', description: 'Sell in bulk to retailers & businesses', icon: Warehouse },
  { value: 'retail', label: 'Retail', description: 'Sell directly to end consumers', icon: ShoppingCart },
  { value: 'manufacturing', label: 'Manufacturing', description: 'Produce & sell goods to businesses', icon: Factory },
  { value: 'distribution', label: 'Distribution', description: 'Supply chain & logistics business', icon: Truck },
  { value: 'services', label: 'Services', description: 'Professional or trade services', icon: Briefcase },
  { value: 'ecommerce', label: 'E-Commerce', description: 'Online sales to consumers or businesses', icon: Package },
];

const customerTypes = [
  {
    value: 'b2b',
    label: 'B2B',
    title: 'Business to Business',
    description: 'You sell primarily to other businesses. Includes GST invoicing, GSTIN tracking, and bulk pricing.',
    icon: Building2,
    features: ['GST Tax Invoices', 'Customer GSTIN', 'Bulk Pricing', 'Credit Terms'],
  },
  {
    value: 'b2c',
    label: 'B2C',
    title: 'Business to Consumer',
    description: 'You sell primarily to individual customers. Simplified billing with retail receipts.',
    icon: Users,
    features: ['Retail Receipts', 'Loyalty Points', 'Quick Billing', 'UPI/Cash Payments'],
  },
  {
    value: 'both',
    label: 'Both',
    title: 'B2B + B2C',
    description: 'You serve both businesses and consumers. Full feature set with flexible invoicing.',
    icon: Store,
    features: ['All B2B Features', 'All B2C Features', 'Flexible Invoicing', 'Multi-customer Types'],
  },
];

const Setup: React.FC = () => {
  const [step, setStep] = useState(1);
  const [shopName, setShopName] = useState('');
  const [customerType, setCustomerType] = useState('');
  const [businessCategory, setBusinessCategory] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { createShopAndAssignOwner, user } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      shopNameSchema.parse(shopName);
    } catch (err) {
      if (err instanceof z.ZodError) {
        toast.error(err.errors[0].message);
        return;
      }
    }

    if (!businessCategory) {
      toast.error('Please select a business category');
      return;
    }

    if (!customerType) {
      toast.error('Please select your customer type');
      return;
    }

    setIsLoading(true);
    // Store as "category_customerType" e.g. "wholesale_b2b"
    const shopType = `${businessCategory}_${customerType}`;
    const { error } = await createShopAndAssignOwner(shopName.trim(), shopType);
    setIsLoading(false);

    if (error) {
      toast.error(error.message);
    } else {
      toast.success('Business created successfully! Welcome to Dukaan.');
      navigate('/');
    }
  };

  if (!user) {
    navigate('/auth');
    return null;
  }

  const canProceedStep1 = shopName.trim().length >= 2 && businessCategory;
  const canProceedStep2 = !!customerType;

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary/10 via-background to-accent/10 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary text-primary-foreground mb-4">
            <Store className="w-8 h-8" />
          </div>
          <h1 className="text-3xl font-bold text-foreground">Set Up Your Business</h1>
          <p className="text-muted-foreground mt-2">Tell us about your business so we can tailor your experience</p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center justify-center gap-3 mb-6">
          {[1, 2].map((s) => (
            <div key={s} className="flex items-center gap-2">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                step === s ? 'bg-primary text-primary-foreground' :
                step > s ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'
              }`}>
                {step > s ? <Check className="w-4 h-4" /> : s}
              </div>
              <span className={`text-sm font-medium hidden sm:inline ${
                step === s ? 'text-foreground' : 'text-muted-foreground'
              }`}>
                {s === 1 ? 'Business Info' : 'Customer Type'}
              </span>
              {s < 2 && <div className={`w-12 h-0.5 ${step > s ? 'bg-primary/40' : 'bg-border'}`} />}
            </div>
          ))}
        </div>

        <Card className="border-0 shadow-xl">
          <form onSubmit={handleSubmit}>
            {/* Step 1: Business Info */}
            {step === 1 && (
              <>
                <CardHeader>
                  <CardTitle>Business Details</CardTitle>
                  <CardDescription>What kind of business do you run?</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="shop-name">Business Name</Label>
                    <div className="relative">
                      <Store className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                      <Input
                        id="shop-name"
                        type="text"
                        placeholder="Enter your business name"
                        className="pl-10"
                        value={shopName}
                        onChange={(e) => setShopName(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label>Business Category</Label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {businessCategories.map((cat) => (
                        <button
                          key={cat.value}
                          type="button"
                          onClick={() => setBusinessCategory(cat.value)}
                          className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 text-center ${
                            businessCategory === cat.value
                              ? 'border-primary bg-primary/10 text-primary shadow-sm'
                              : 'border-border hover:border-primary/40'
                          }`}
                        >
                          <cat.icon className="w-6 h-6" />
                          <span className="text-sm font-semibold">{cat.label}</span>
                          <span className="text-[10px] text-muted-foreground leading-tight">{cat.description}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </CardContent>
                <CardFooter>
                  <Button
                    type="button"
                    className="w-full gap-2"
                    disabled={!canProceedStep1}
                    onClick={() => setStep(2)}
                  >
                    Continue <ArrowRight className="w-4 h-4" />
                  </Button>
                </CardFooter>
              </>
            )}

            {/* Step 2: Customer Type */}
            {step === 2 && (
              <>
                <CardHeader>
                  <CardTitle>Who are your customers?</CardTitle>
                  <CardDescription>This helps us configure invoicing, GST, and billing features</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {customerTypes.map((type) => (
                    <button
                      key={type.value}
                      type="button"
                      onClick={() => setCustomerType(type.value)}
                      className={`w-full p-5 rounded-xl border-2 transition-all text-left ${
                        customerType === type.value
                          ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20'
                          : 'border-border hover:border-primary/30'
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                          customerType === type.value ? 'bg-primary/15 text-primary' : 'bg-muted text-muted-foreground'
                        }`}>
                          <type.icon className="w-6 h-6" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <h4 className="font-bold text-foreground">{type.title}</h4>
                            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                              customerType === type.value
                                ? 'bg-primary/15 text-primary'
                                : 'bg-muted text-muted-foreground'
                            }`}>
                              {type.label}
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground mb-3">{type.description}</p>
                          <div className="flex flex-wrap gap-2">
                            {type.features.map((f) => (
                              <span key={f} className="text-[11px] px-2 py-1 rounded-md bg-muted text-muted-foreground font-medium">
                                {f}
                              </span>
                            ))}
                          </div>
                        </div>
                        {customerType === type.value && (
                          <div className="w-6 h-6 rounded-full bg-primary flex items-center justify-center flex-shrink-0">
                            <Check className="w-3.5 h-3.5 text-primary-foreground" />
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </CardContent>
                <CardFooter className="flex gap-3">
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-2"
                    onClick={() => setStep(1)}
                  >
                    <ArrowLeft className="w-4 h-4" /> Back
                  </Button>
                  <Button type="submit" className="flex-1" disabled={isLoading || !canProceedStep2}>
                    {isLoading ? 'Creating your business...' : 'Create Business & Continue'}
                  </Button>
                </CardFooter>
              </>
            )}
          </form>
        </Card>

        <p className="text-center text-sm text-muted-foreground mt-6">
          You can update these details later in Settings
        </p>
      </div>
    </div>
  );
};

export default Setup;
