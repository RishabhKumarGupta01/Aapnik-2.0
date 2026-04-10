import React, { Suspense, useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  ShoppingCart, BarChart3, Package, Users, Receipt, Brain, 
  Check, ArrowRight, Star, Shield, Zap, Globe,
  IndianRupee, TrendingUp, FileText, Bell, Megaphone
} from 'lucide-react';

const HeroBackground3D = React.lazy(() => import('@/components/landing/HeroBackground3D'));

const features = [
  { icon: ShoppingCart, title: 'POS Billing', description: 'Lightning-fast point-of-sale with barcode scanning, UPI & card payments', free: true },
  { icon: Package, title: 'Inventory Management', description: 'Track stock levels, set alerts, manage categories & HSN codes', free: true },
  { icon: Users, title: 'Customer & Supplier CRM', description: 'Manage relationships, outstanding balances, and payment history', free: true },
  { icon: Receipt, title: 'GST-Compliant Invoicing', description: 'Generate professional invoices with automatic tax calculations', free: true },
  { icon: BarChart3, title: 'Advanced Analytics', description: 'Profit/loss reports, sales trends, state-wise heatmaps, and forecasts', free: false },
  { icon: Brain, title: 'AI Business Assistant', description: 'Get AI-powered insights, price optimization, and business recommendations', free: false },
  { icon: TrendingUp, title: 'Cash Flow Forecasting', description: 'Predict revenue, manage receivables & payables with precision', free: false },
  { icon: Globe, title: 'Multi-Shop Management', description: 'Run multiple stores from a single dashboard with unified reporting', free: false },
];

const plans = [
  {
    name: 'Free',
    price: '₹0',
    period: '/forever',
    description: 'Perfect for getting started',
    badge: null,
    features: [
      'Up to 50 products',
      'Basic POS billing',
      'Inventory tracking',
      'Customer management',
      'GST invoicing',
      'Email support',
    ],
    cta: 'Start Free',
    variant: 'outline' as const,
    highlighted: false,
  },
  {
    name: 'Pro',
    price: '₹299',
    period: '/month',
    description: 'For growing businesses',
    badge: 'Most Popular',
    features: [
      'Unlimited products',
      'Advanced analytics & reports',
      'AI business assistant',
      'Price optimization',
      'Cash flow forecasting',
      'Sales & purchase returns',
      'Multi-language support',
      'Priority support',
    ],
    cta: 'Start 14-Day Trial',
    variant: 'default' as const,
    highlighted: true,
  },
  {
    name: 'Business',
    price: '₹499',
    period: '/month',
    description: 'For multi-location enterprises',
    badge: null,
    features: [
      'Everything in Pro',
      'Multi-shop management',
      'State-wise sales heatmap',
      'Team roles & permissions',
      'GSTR-1 export',
      'Custom invoice branding',
      'Dedicated account manager',
      'Phone support',
    ],
    cta: 'Contact Sales',
    variant: 'outline' as const,
    highlighted: false,
  },
];

const testimonials = [
  { name: 'Rajesh Kumar', role: 'Electronics Store Owner, Delhi', quote: 'Aapnik transformed how I manage my shop. GST invoicing alone saves me hours every week.', stars: 5 },
  { name: 'Priya Sharma', role: 'Boutique Owner, Mumbai', quote: 'The AI assistant helped me optimize my pricing and increase margins by 15% in just 2 months.', stars: 5 },
  { name: 'Amit Patel', role: 'Wholesale Dealer, Ahmedabad', quote: 'Managing 3 shops from one dashboard is a game-changer. The analytics are incredibly insightful.', stars: 5 },
];

const noticeTypeStyles: Record<string, string> = {
  update: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
  feature: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  announcement: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
};

interface Notice {
  id: string;
  title: string;
  description: string;
  type: string;
  created_at: string;
}

const NOTICES_PER_PAGE = 5;

const Landing: React.FC = () => {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [noticesLoading, setNoticesLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const totalPages = Math.ceil(totalCount / NOTICES_PER_PAGE);

  useEffect(() => {
    const fetchNotices = async () => {
      setNoticesLoading(true);
      const from = (currentPage - 1) * NOTICES_PER_PAGE;
      const to = from + NOTICES_PER_PAGE - 1;

      const { count } = await supabase
        .from('notices')
        .select('id', { count: 'exact', head: true })
        .eq('is_published', true);

      setTotalCount(count || 0);

      const { data } = await supabase
        .from('notices')
        .select('id, title, description, type, created_at')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .range(from, to);

      setNotices(data || []);
      setNoticesLoading(false);
    };
    fetchNotices();
  }, [currentPage]);

  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <nav className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <div className="flex h-12 w-18 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold text-lg">
              <img src="logo.png" alt="Aapnik Logo" className="h-14 w-18 object-contain" />
            </div>
            <span className="text-xl font-bold text-foreground tracking-tight">Aapnik</span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Features</a>
            <a href="#pricing" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Pricing</a>
            <a href="#testimonials" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Testimonials</a>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/auth">
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Link to="/auth">
              <Button size="sm" className="gap-1">
                Get Started <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative overflow-hidden px-4 pt-20 pb-28 sm:px-6 lg:px-8">
        <Suspense fallback={<div className="absolute inset-0 -z-10" />}>
          <HeroBackground3D />
        </Suspense>
        
        <div className="mx-auto max-w-4xl text-center relative z-10">
          <Badge variant="secondary" className="mb-6 px-4 py-1.5 text-sm font-medium">
            <Zap className="mr-1.5 h-3.5 w-3.5" /> Trusted by 10,000+ Indian Businesses
          </Badge>
          <h1 className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl leading-[1.1]">
            Run Your Business Smarter with{' '}
            <span className="text-primary">AI-Powered</span> Management
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto leading-relaxed">
            Complete GST-compliant billing, inventory tracking, customer CRM, and AI-driven analytics — 
            all in one platform built for Indian businesses.
          </p>
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/auth">
              <Button size="lg" className="h-12 px-8 text-base font-semibold gap-2 shadow-lg shadow-primary/25">
                Start Free — No Card Required <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <a href="#features">
              <Button variant="outline" size="lg" className="h-12 px-8 text-base">
                See All Features
              </Button>
            </a>
          </div>
          <div className="mt-8 flex items-center justify-center gap-6 text-sm text-muted-foreground">
            <span className="flex items-center gap-1.5"><Shield className="h-4 w-4 text-success" /> Bank-grade Security</span>
            <span className="flex items-center gap-1.5"><IndianRupee className="h-4 w-4 text-success" /> GST Compliant</span>
            <span className="flex items-center gap-1.5"><FileText className="h-4 w-4 text-success" /> GSTR-1 Ready</span>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="px-4 py-24 sm:px-6 lg:px-8 bg-muted/30">
        <div className="mx-auto max-w-7xl">
          <div className="text-center mb-16">
            <Badge variant="outline" className="mb-4">Features</Badge>
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Everything Your Business Needs
            </h2>
            <p className="mt-4 text-muted-foreground max-w-2xl mx-auto">
              From billing to AI insights, manage every aspect of your business from one platform.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((feature) => (
              <Card key={feature.title} className="group relative border-border/50 bg-card hover:shadow-lg transition-all duration-300 hover:-translate-y-1">
                {!feature.free && (
                  <Badge className="absolute top-3 right-3 bg-primary/10 text-primary text-xs">Pro</Badge>
                )}
                <CardContent className="pt-6">
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-primary/10 text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    <feature.icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-foreground mb-2">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground leading-relaxed">{feature.description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="text-center mb-16">
            <Badge variant="outline" className="mb-4">Pricing</Badge>
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Simple, Transparent Pricing
            </h2>
            <p className="mt-4 text-muted-foreground">Start free, upgrade when you're ready. No hidden fees.</p>
          </div>
          <div className="grid gap-8 md:grid-cols-3 max-w-5xl mx-auto">
            {plans.map((plan) => (
              <Card 
                key={plan.name} 
                className={`relative flex flex-col ${
                  plan.highlighted 
                    ? 'border-primary shadow-xl shadow-primary/10 scale-105' 
                    : 'border-border/50'
                }`}
              >
                {plan.badge && (
                  <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground px-4">
                    {plan.badge}
                  </Badge>
                )}
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-semibold text-foreground">{plan.name}</CardTitle>
                  <p className="text-sm text-muted-foreground">{plan.description}</p>
                  <div className="mt-4">
                    <span className="text-4xl font-extrabold text-foreground">{plan.price}</span>
                    <span className="text-muted-foreground">{plan.period}</span>
                  </div>
                </CardHeader>
                <CardContent className="flex-1 flex flex-col">
                  <ul className="space-y-3 mb-8 flex-1">
                    {plan.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm">
                        <Check className="h-4 w-4 text-success mt-0.5 shrink-0" />
                        <span className="text-foreground">{f}</span>
                      </li>
                    ))}
                  </ul>
                  <Link to="/auth" className="w-full">
                    <Button variant={plan.variant} className="w-full" size="lg">
                      {plan.cta}
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section id="testimonials" className="px-4 py-24 sm:px-6 lg:px-8 bg-muted/30">
        <div className="mx-auto max-w-7xl">
          <div className="text-center mb-16">
            <Badge variant="outline" className="mb-4">Testimonials</Badge>
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Loved by Business Owners
            </h2>
          </div>
          <div className="grid gap-8 md:grid-cols-3">
            {testimonials.map((t) => (
              <Card key={t.name} className="border-border/50">
                <CardContent className="pt-6">
                  <div className="flex gap-0.5 mb-4">
                    {Array.from({ length: t.stars }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-warning text-warning" />
                    ))}
                  </div>
                  <p className="text-foreground mb-4 italic leading-relaxed">"{t.quote}"</p>
                  <div>
                    <p className="font-semibold text-foreground text-sm">{t.name}</p>
                    <p className="text-xs text-muted-foreground">{t.role}</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Notice Board */}
      <section id="updates" className="px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-4xl">
          <div className="text-center mb-12">
            <Badge variant="outline" className="mb-4">
              <Megaphone className="mr-1.5 h-3.5 w-3.5" /> What's New
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Latest Updates & Notices
            </h2>
            <p className="mt-4 text-muted-foreground">
              Stay informed about new features, improvements, and important announcements.
            </p>
          </div>
          {noticesLoading ? (
            <div className="text-center py-8 text-muted-foreground text-sm">Loading notices...</div>
          ) : notices.length === 0 ? (
            <p className="text-center py-8 text-muted-foreground text-sm">No notices at the moment. Check back later!</p>
          ) : (
          <>
          <div className="space-y-4">
            {notices.map((notice) => (
              <Card key={notice.id} className="border-border/50 hover:shadow-md transition-shadow duration-200">
                <CardContent className="flex items-start gap-4 py-5">
                  <div className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${noticeTypeStyles[notice.type]}`}>
                    {notice.type === 'update' ? <Zap className="h-4 w-4" /> : notice.type === 'feature' ? <Package className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-semibold text-foreground text-sm">{notice.title}</h3>
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0 capitalize">{notice.type}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground leading-relaxed">{notice.description}</p>
                  </div>
                  <span className="text-xs text-muted-foreground shrink-0 mt-1">
                    {new Date(notice.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </span>
                </CardContent>
              </Card>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-8">
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(p => p - 1)}
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(p => p + 1)}
              >
                Next
              </Button>
            </div>
          )}
          </>
          )}
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 py-24 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Ready to Grow Your Business?
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Join thousands of Indian businesses already using Aapnik to streamline operations and boost profits.
          </p>
          <Link to="/auth">
            <Button size="lg" className="mt-8 h-12 px-10 text-base font-semibold gap-2 shadow-lg shadow-primary/25">
              Get Started for Free <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/50 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="flex h-114 w-18 items-center justify-center rounded-lg bg-primary text-primary-foreground font-bold">
              <img src="logo.png" alt="Aapnik Logo" className="h-14 w-18 object-contain" />
            </div>
            <span className="font-semibold text-foreground">Aapnik</span>
          </div>
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} Aapnik. All rights reserved. Made in India 🇮🇳
          </p>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
