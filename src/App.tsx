import React, { Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { AuthProvider } from "@/contexts/AuthContext";
import AppLayout from "@/components/layout/AppLayout";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import { Loader2 } from "lucide-react";

const Index = React.lazy(() => import("./pages/Index"));
const Landing = React.lazy(() => import("./pages/Landing"));
const Auth = React.lazy(() => import("./pages/Auth"));
const ResetPassword = React.lazy(() => import("./pages/ResetPassword"));
const Setup = React.lazy(() => import("./pages/Setup"));
const Billing = React.lazy(() => import("./pages/Billing"));
const Inventory = React.lazy(() => import("./pages/Inventory"));
const Customers = React.lazy(() => import("./pages/Customers"));
const Suppliers = React.lazy(() => import("./pages/Suppliers"));
const Expenses = React.lazy(() => import("./pages/Expenses"));
const Reports = React.lazy(() => import("./pages/Reports"));
const Settings = React.lazy(() => import("./pages/Settings"));
const SalesHistory = React.lazy(() => import("./pages/SalesHistory"));
const AIAssistant = React.lazy(() => import("./pages/AIAssistant"));
const CreateSaleInvoice = React.lazy(() => import("./pages/CreateSaleInvoice"));
const CreatePurchaseInvoice = React.lazy(() => import("./pages/CreatePurchaseInvoice"));
const PurchaseHistory = React.lazy(() => import("./pages/PurchaseHistory"));
const ReturnsHistory = React.lazy(() => import("./pages/ReturnsHistory"));
const NotFound = React.lazy(() => import("./pages/NotFound"));

// Prefetch commonly used pages after initial load
const prefetchPages = () => {
  requestIdleCallback?.(() => {
    import("./pages/Billing");
    import("./pages/Inventory");
    import("./pages/Customers");
    import("./pages/SalesHistory");
    import("./pages/CreateSaleInvoice");
  }) ?? setTimeout(() => {
    import("./pages/Billing");
    import("./pages/Inventory");
    import("./pages/Customers");
    import("./pages/SalesHistory");
    import("./pages/CreateSaleInvoice");
  }, 2000);
};

const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <Loader2 className="w-8 h-8 animate-spin text-primary" />
  </div>
);

const queryClient = new QueryClient();

const usePrefetch = () => {
  useEffect(() => {
    prefetchPages();
  }, []);
};

const App = () => {
  usePrefetch();
  return (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <LanguageProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/landing" element={<Landing />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/setup" element={<Setup />} />
                <Route
                  path="/*"
                  element={
                    <ProtectedRoute>
                      <AppLayout>
                        <Suspense fallback={<PageLoader />}>
                          <Routes>
                            <Route path="/" element={<Index />} />
                            <Route path="/ai-assistant" element={<AIAssistant />} />
                            <Route path="/billing" element={<Billing />} />
                            <Route path="/create-invoice" element={<CreateSaleInvoice />} />
                            <Route path="/inventory" element={<Inventory />} />
                            <Route path="/customers" element={<Customers />} />
                            <Route path="/suppliers" element={<Suppliers />} />
                            <Route path="/create-purchase" element={<CreatePurchaseInvoice />} />
                            <Route path="/purchase-history" element={<PurchaseHistory />} />
                            <Route path="/returns" element={<ReturnsHistory />} />
                            <Route path="/expenses" element={<Expenses />} />
                            <Route path="/sales-history" element={<SalesHistory />} />
                            <Route path="/reports" element={<Reports />} />
                            <Route path="/settings" element={<Settings />} />
                            <Route path="*" element={<NotFound />} />
                          </Routes>
                        </Suspense>
                      </AppLayout>
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </TooltipProvider>
      </LanguageProvider>
    </AuthProvider>
  </QueryClientProvider>
  );
};

export default App;
