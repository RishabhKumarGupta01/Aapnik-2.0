import React, { useState, useEffect, useRef } from 'react';
import {
  Store, User, Globe, Bell, CreditCard, Shield, Palette, HelpCircle,
  Save, Loader2, Upload, ImageIcon, X, Eye, EyeOff, Sun, Moon, Monitor,
  Mail, Phone, ExternalLink, MessageCircle, ChevronDown, ChevronUp, Lock, KeyRound,
  FileText, Building2, Megaphone
} from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { INDIAN_STATES } from '@/lib/indian-states';
import HsnCodeManager from '@/components/settings/HsnCodeManager';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import InvoiceCustomization from '@/components/settings/InvoiceCustomization';
import SubscriptionManager from '@/components/settings/SubscriptionManager';
import NoticeManager from '@/components/settings/NoticeManager';
import { useBusinessType, type CustomerType, type BusinessCategory } from '@/hooks/useBusinessType';

type SettingsSection = 'store' | 'business_type' | 'account' | 'language' | 'notifications' | 'payment' | 'security' | 'appearance' | 'invoice' | 'hsn' | 'subscription' | 'notices' | 'help' | null;

// Moved outside component to prevent re-creation on every render
const SectionHeaderButton = ({ id, icon: Icon, title, description, highlight, isActive, onToggle }: {
  id: SettingsSection; icon: React.ElementType; title: string; description: string; highlight?: boolean; isActive: boolean; onToggle: (id: SettingsSection) => void;
}) => (
  <button
    onClick={() => onToggle(id)}
    className={`w-full flex items-center justify-between p-5 rounded-xl border transition-all text-left ${
      isActive
        ? 'bg-card border-primary/30 shadow-sm'
        : 'bg-card border-border/50 hover:border-primary/20 hover:shadow-sm'
    }`}
  >
    <div className="flex items-center gap-4">
      <div className={`w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 ${highlight ? 'bg-primary/15' : 'bg-primary/10'}`}>
        <Icon className="w-5 h-5 text-primary" />
      </div>
      <div>
        <h3 className="font-semibold text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
    </div>
    {isActive ? <ChevronUp className="w-5 h-5 text-muted-foreground" /> : <ChevronDown className="w-5 h-5 text-muted-foreground" />}
  </button>
);

const SectionContentWrapper = ({ id, activeSection, children }: { id: SettingsSection; activeSection: SettingsSection; children: React.ReactNode }) => {
  if (activeSection !== id) return null;
  return <div className="bg-card rounded-xl border border-border/50 p-6 -mt-2 animate-fade-in">{children}</div>;
};

const BUSINESS_CATEGORIES: { value: BusinessCategory; label: string }[] = [
  { value: 'wholesale', label: 'Wholesale' },
  { value: 'retail', label: 'Retail' },
  { value: 'manufacturing', label: 'Manufacturing' },
  { value: 'distribution', label: 'Distribution' },
  { value: 'services', label: 'Services' },
  { value: 'ecommerce', label: 'E-Commerce' },
  { value: 'general', label: 'General' },
];

const CUSTOMER_TYPES: { value: CustomerType; label: string; description: string }[] = [
  { value: 'b2b', label: 'B2B', description: 'Sell to businesses — GSTIN, credit terms' },
  { value: 'b2c', label: 'B2C', description: 'Sell to consumers — loyalty, quick billing' },
  { value: 'both', label: 'Both', description: 'Full feature set for all customers' },
];

const Settings: React.FC = () => {
  const { t, language, setLanguage } = useLanguage();
  const { currentShopId, user, userRoles } = useAuth();
  const { category: currentCategory, customerType: currentCustomerType } = useBusinessType();
  const [activeSection, setActiveSection] = useState<SettingsSection>('store');

  // Store Profile state
  const [upiId, setUpiId] = useState('');
  const [shopName, setShopName] = useState('');
  const [shopPhone, setShopPhone] = useState('');
  const [shopEmail, setShopEmail] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [shopState, setShopState] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Account state
  const [fullName, setFullName] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [savingAccount, setSavingAccount] = useState(false);

  // Security state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  // Business type state
  const [businessCategory, setBusinessCategory] = useState<BusinessCategory>(currentCategory);
  const [customerType, setCustomerType] = useState<CustomerType>(currentCustomerType);
  const [savingBusinessType, setSavingBusinessType] = useState(false);
  const [showBusinessTypeConfirm, setShowBusinessTypeConfirm] = useState(false);

  // Notifications state (persisted to localStorage)
  const [pushNotifications, setPushNotifications] = useState(() => {
    const saved = localStorage.getItem('settings_push_notifications');
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [lowStockAlerts, setLowStockAlerts] = useState(() => {
    const saved = localStorage.getItem('settings_low_stock_alerts');
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [dailyReports, setDailyReports] = useState(() => {
    const saved = localStorage.getItem('settings_daily_reports');
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [paymentAlerts, setPaymentAlerts] = useState(() => {
    const saved = localStorage.getItem('settings_payment_alerts');
    return saved !== null ? JSON.parse(saved) : true;
  });

  // Payment methods state
  const [acceptCash, setAcceptCash] = useState(() => {
    const saved = localStorage.getItem('settings_accept_cash');
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [acceptUpi, setAcceptUpi] = useState(() => {
    const saved = localStorage.getItem('settings_accept_upi');
    return saved !== null ? JSON.parse(saved) : true;
  });
  const [acceptCard, setAcceptCard] = useState(() => {
    const saved = localStorage.getItem('settings_accept_card');
    return saved !== null ? JSON.parse(saved) : true;
  });

  // Appearance state
  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('settings_theme') || 'light';
  });

  // Currency
  const [currency, setCurrency] = useState(() => {
    return localStorage.getItem('settings_currency') || 'INR';
  });
  const [timezone, setTimezone] = useState(() => {
    return localStorage.getItem('settings_timezone') || 'Asia/Kolkata';
  });

  // Fetch shop & profile data
  useEffect(() => {
    if (!currentShopId || !user) return;
    const fetchData = async () => {
      setLoading(true);
      const [shopRes, profileRes] = await Promise.all([
        supabase.from('shops').select('name, phone, address, state, gst_number, upi_id, logo_url, email, pan_number').eq('id', currentShopId).single(),
        supabase.from('profiles').select('full_name, email').eq('id', user.id).single(),
      ]);
      if (shopRes.data) {
        setShopName(shopRes.data.name || '');
        setShopPhone(shopRes.data.phone || '');
        setShopEmail((shopRes.data as any).email || '');
        setShopAddress(shopRes.data.address || '');
        setShopState((shopRes.data as any).state || '');
        setGstNumber(shopRes.data.gst_number || '');
        setPanNumber((shopRes.data as any).pan_number || '');
        setUpiId(shopRes.data.upi_id || '');
        setLogoUrl(shopRes.data.logo_url || null);
      }
      if (profileRes.data) {
        setFullName(profileRes.data.full_name || '');
        setAccountEmail(profileRes.data.email || user.email || '');
      } else {
        setAccountEmail(user.email || '');
      }
      setLoading(false);
    };
    fetchData();
  }, [currentShopId, user]);

  // Apply theme
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('settings_theme', theme);
  }, [theme]);

  // Persist notification settings
  useEffect(() => { localStorage.setItem('settings_push_notifications', JSON.stringify(pushNotifications)); }, [pushNotifications]);
  useEffect(() => { localStorage.setItem('settings_low_stock_alerts', JSON.stringify(lowStockAlerts)); }, [lowStockAlerts]);
  useEffect(() => { localStorage.setItem('settings_daily_reports', JSON.stringify(dailyReports)); }, [dailyReports]);
  useEffect(() => { localStorage.setItem('settings_payment_alerts', JSON.stringify(paymentAlerts)); }, [paymentAlerts]);
  useEffect(() => { localStorage.setItem('settings_accept_cash', JSON.stringify(acceptCash)); }, [acceptCash]);
  useEffect(() => { localStorage.setItem('settings_accept_upi', JSON.stringify(acceptUpi)); }, [acceptUpi]);
  useEffect(() => { localStorage.setItem('settings_accept_card', JSON.stringify(acceptCard)); }, [acceptCard]);
  useEffect(() => { localStorage.setItem('settings_currency', currency); }, [currency]);
  useEffect(() => { localStorage.setItem('settings_timezone', timezone); }, [timezone]);

  // Handlers
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentShopId) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    if (file.size > 2 * 1024 * 1024) { toast.error('Image must be less than 2MB'); return; }
    setUploading(true);
    const ext = file.name.split('.').pop();
    const filePath = `${currentShopId}/logo.${ext}`;
    const { error: uploadError } = await supabase.storage.from('shop-logos').upload(filePath, file, { upsert: true });
    if (uploadError) { toast.error('Upload failed: ' + uploadError.message); setUploading(false); return; }
    const { data: urlData } = supabase.storage.from('shop-logos').getPublicUrl(filePath);
    const newUrl = urlData.publicUrl + '?t=' + Date.now();
    const { error: updateError } = await supabase.from('shops').update({ logo_url: urlData.publicUrl }).eq('id', currentShopId);
    setUploading(false);
    if (updateError) { toast.error('Failed to save logo URL'); } else { setLogoUrl(newUrl); toast.success('Logo uploaded!'); }
  };

  const handleRemoveLogo = async () => {
    if (!currentShopId) return;
    await supabase.from('shops').update({ logo_url: null }).eq('id', currentShopId);
    setLogoUrl(null);
    toast.success('Logo removed');
  };

  const handleSaveProfile = async () => {
    if (!currentShopId) return;
    if (!shopName.trim()) { toast.error('Shop name is required'); return; }
    setSaving(true);
    const { error } = await supabase
      .from('shops')
      .update({ name: shopName.trim(), phone: shopPhone.trim(), email: shopEmail.trim() || null, address: shopAddress.trim(), state: shopState || null, gst_number: gstNumber.trim(), pan_number: panNumber.trim() || null, upi_id: upiId.trim() } as any)
      .eq('id', currentShopId);
    setSaving(false);
    if (error) { toast.error('Failed to save: ' + error.message); } else { toast.success('Store profile saved!'); }
  };

  const handleSaveAccount = async () => {
    if (!user) return;
    setSavingAccount(true);
    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim() })
      .eq('id', user.id);
    setSavingAccount(false);
    if (error) { toast.error('Failed to save: ' + error.message); } else { toast.success('Account updated!'); }
  };

  const handleChangePassword = async () => {
    if (newPassword.length < 6) { toast.error('Password must be at least 6 characters'); return; }
    if (newPassword !== confirmPassword) { toast.error('Passwords do not match'); return; }
    setChangingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setChangingPassword(false);
    if (error) { toast.error('Failed to change password: ' + error.message); } else {
      toast.success('Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    }
  };

  const toggleSection = (section: SettingsSection) => {
    setActiveSection(prev => prev === section ? null : section);
  };

  const handleBusinessTypeClick = () => {
    // Check if anything actually changed
    if (businessCategory === currentCategory && customerType === currentCustomerType) {
      toast.info('No changes to save.');
      return;
    }
    setShowBusinessTypeConfirm(true);
  };

  const handleSaveBusinessType = async () => {
    setShowBusinessTypeConfirm(false);
    if (!currentShopId) return;
    setSavingBusinessType(true);
    const shopType = `${businessCategory}_${customerType}`;
    const { error } = await supabase
      .from('shops')
      .update({ shop_type: shopType })
      .eq('id', currentShopId);
    setSavingBusinessType(false);
    if (error) {
      toast.error('Failed to save: ' + error.message);
    } else {
      toast.success('Business type updated! Some features may change based on your selection.');
      // Force page reload to refresh business type hook across the app
      window.location.reload();
    }
  };

  return (
    <div className="space-y-4 max-w-4xl">
      {/* Header */}
      <div className="mb-2">
        <h1 className="text-2xl md:text-3xl font-bold">{t('settings')}</h1>
        <p className="text-muted-foreground">Manage your store and account preferences</p>
      </div>

      {/* Store Profile */}
      <SectionHeaderButton id="store" icon={Store} title="Store Profile" description="Manage your store information and branding" isActive={activeSection === 'store'} onToggle={toggleSection} />
      <SectionContentWrapper id="store" activeSection={activeSection}>
        {loading ? (
          <div className="flex items-center justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Shop Logo</Label>
              <div className="flex items-center gap-4">
                <div className="relative w-20 h-20 rounded-xl border-2 border-dashed border-border flex items-center justify-center overflow-hidden bg-muted/50">
                  {logoUrl ? (
                    <>
                      <img src={logoUrl} alt="Shop logo" className="w-full h-full object-cover" />
                      <button onClick={handleRemoveLogo} className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center"><X className="w-3 h-3" /></button>
                    </>
                  ) : (
                    <ImageIcon className="w-8 h-8 text-muted-foreground" />
                  )}
                </div>
                <div>
                  <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                  <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={uploading} className="gap-2">
                    {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {uploading ? 'Uploading...' : 'Upload Logo'}
                  </Button>
                  <p className="text-xs text-muted-foreground mt-1">PNG, JPG up to 2MB</p>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2"><Label htmlFor="shopName">Shop Name</Label><Input id="shopName" value={shopName} onChange={(e) => setShopName(e.target.value)} placeholder="Your shop name" /></div>
              <div className="space-y-2"><Label htmlFor="shopPhone">Phone</Label><Input id="shopPhone" value={shopPhone} onChange={(e) => setShopPhone(e.target.value)} placeholder="+91 9876543210" /></div>
              <div className="space-y-2"><Label htmlFor="shopAddress">Address</Label><Input id="shopAddress" value={shopAddress} onChange={(e) => setShopAddress(e.target.value)} placeholder="Shop address" /></div>
              <div className="space-y-2">
                <Label>State</Label>
                <Select value={shopState} onValueChange={setShopState}>
                  <SelectTrigger><SelectValue placeholder="Select state" /></SelectTrigger>
                  <SelectContent>
                    {INDIAN_STATES.map((s) => (
                      <SelectItem key={s} value={s}>{s}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Required for IGST calculation in GST reports</p>
              </div>
              <div className="space-y-2"><Label htmlFor="gstNumber">GST Number</Label><Input id="gstNumber" value={gstNumber} onChange={(e) => setGstNumber(e.target.value)} placeholder="22AAAAA0000A1Z5" /></div>
              <div className="space-y-2"><Label htmlFor="panNumber">PAN Number</Label><Input id="panNumber" value={panNumber} onChange={(e) => setPanNumber(e.target.value)} placeholder="AAAAA1234A" /></div>
              <div className="space-y-2"><Label htmlFor="shopEmail">Business Email</Label><Input id="shopEmail" type="email" value={shopEmail} onChange={(e) => setShopEmail(e.target.value)} placeholder="shop@example.com" /></div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="upiId">UPI ID (for QR code payments)</Label>
              <Input id="upiId" value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="yourshop@upi" />
              <p className="text-xs text-muted-foreground">This UPI ID will be used to generate QR codes for customer payments.</p>
            </div>
            <Button onClick={handleSaveProfile} disabled={saving} className="gap-2">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {saving ? 'Saving...' : 'Save Profile'}
            </Button>
          </div>
        )}
      </SectionContentWrapper>

      {/* Business Type */}
      <SectionHeaderButton id="business_type" icon={Building2} title="Business Type" description="Change your business category and customer type (B2B/B2C)" isActive={activeSection === 'business_type'} onToggle={toggleSection} />
      <SectionContentWrapper id="business_type" activeSection={activeSection}>
        <div className="space-y-5">
          <div className="space-y-2">
            <Label>Business Category</Label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {BUSINESS_CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setBusinessCategory(cat.value)}
                  className={`p-3 rounded-lg border-2 text-sm font-medium transition-all ${
                    businessCategory === cat.value
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border hover:border-primary/40 text-foreground'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Customer Type</Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {CUSTOMER_TYPES.map((type) => (
                <button
                  key={type.value}
                  type="button"
                  onClick={() => setCustomerType(type.value)}
                  className={`p-4 rounded-xl border-2 text-left transition-all ${
                    customerType === type.value
                      ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                      : 'border-border hover:border-primary/30'
                  }`}
                >
                  <p className="font-bold text-foreground">{type.label}</p>
                  <p className="text-xs text-muted-foreground mt-1">{type.description}</p>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              This controls which features are visible — e.g. GSTIN fields for B2B, loyalty points for B2C.
            </p>
          </div>

          <Button onClick={handleBusinessTypeClick} disabled={savingBusinessType} className="gap-2">
            {savingBusinessType ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {savingBusinessType ? 'Saving...' : 'Save Business Type'}
          </Button>
        </div>
      </SectionContentWrapper>

      {/* Account */}
      <SectionHeaderButton id="account" icon={User} title="Account" description="Update your personal information" isActive={activeSection === 'account'} onToggle={toggleSection} />
      <SectionContentWrapper id="account" activeSection={activeSection}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name</Label>
              <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="accountEmail">Email</Label>
              <Input id="accountEmail" value={accountEmail} disabled className="bg-muted/50" />
              <p className="text-xs text-muted-foreground">Email cannot be changed</p>
            </div>
          </div>
          <Button onClick={handleSaveAccount} disabled={savingAccount} className="gap-2">
            {savingAccount ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {savingAccount ? 'Saving...' : 'Save Account'}
          </Button>
        </div>
      </SectionContentWrapper>

      {/* Language & Region */}
      <SectionHeaderButton id="language" icon={Globe} title="Language & Region" description="Set your preferred language and regional settings" isActive={activeSection === 'language'} onToggle={toggleSection} />
      <SectionContentWrapper id="language" activeSection={activeSection}>
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-foreground">Language</p>
              <p className="text-sm text-muted-foreground">Select your preferred language</p>
            </div>
            <div className="flex gap-2">
              <Button variant={language === 'en' ? 'default' : 'outline'} size="sm" onClick={() => setLanguage('en')}>English</Button>
              <Button variant={language === 'hi' ? 'default' : 'outline'} size="sm" onClick={() => setLanguage('hi')}>हिंदी</Button>
            </div>
          </div>
          <div className="border-t border-border pt-4 flex items-center justify-between">
            <div>
              <p className="font-medium text-foreground">Currency</p>
              <p className="text-sm text-muted-foreground">Display currency for prices</p>
            </div>
            <Select value={currency} onValueChange={setCurrency}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="INR">₹ INR</SelectItem>
                <SelectItem value="USD">$ USD</SelectItem>
                <SelectItem value="EUR">€ EUR</SelectItem>
                <SelectItem value="GBP">£ GBP</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="border-t border-border pt-4 flex items-center justify-between">
            <div>
              <p className="font-medium text-foreground">Timezone</p>
              <p className="text-sm text-muted-foreground">Used for reports and timestamps</p>
            </div>
            <Select value={timezone} onValueChange={setTimezone}>
              <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Asia/Kolkata">Asia/Kolkata (IST)</SelectItem>
                <SelectItem value="America/New_York">America/New_York (EST)</SelectItem>
                <SelectItem value="Europe/London">Europe/London (GMT)</SelectItem>
                <SelectItem value="Asia/Dubai">Asia/Dubai (GST)</SelectItem>
                <SelectItem value="Asia/Singapore">Asia/Singapore (SGT)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </SectionContentWrapper>

      {/* Notifications */}
      <SectionHeaderButton id="notifications" icon={Bell} title="Notifications" description="Configure alerts and notification preferences" isActive={activeSection === 'notifications'} onToggle={toggleSection} />
      <SectionContentWrapper id="notifications" activeSection={activeSection}>
        <div className="space-y-1">
          {[
            { label: 'Push Notifications', desc: 'Browser notifications for new orders', value: pushNotifications, onChange: setPushNotifications },
            { label: 'Low Stock Alerts', desc: 'Get notified when products are running low', value: lowStockAlerts, onChange: setLowStockAlerts },
            { label: 'Daily Sales Report', desc: 'Receive daily summary of sales', value: dailyReports, onChange: setDailyReports },
            { label: 'Payment Due Alerts', desc: 'Alerts for upcoming customer payment dues', value: paymentAlerts, onChange: setPaymentAlerts },
          ].map((item, i) => (
            <div key={i} className={`flex items-center justify-between py-3 ${i < 3 ? 'border-b border-border' : ''}`}>
              <div>
                <p className="font-medium text-foreground">{item.label}</p>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </div>
              <Switch checked={item.value} onCheckedChange={item.onChange} />
            </div>
          ))}
        </div>
      </SectionContentWrapper>

      {/* Payment Methods */}
      <SectionHeaderButton id="payment" icon={CreditCard} title="Payment Methods" description="Manage accepted payment methods" isActive={activeSection === 'payment'} onToggle={toggleSection} />
      <SectionContentWrapper id="payment" activeSection={activeSection}>
        <div className="space-y-1">
          {[
            { label: 'Cash', desc: 'Accept cash payments', value: acceptCash, onChange: setAcceptCash },
            { label: 'UPI', desc: 'Accept UPI payments (QR code generated from Store Profile UPI ID)', value: acceptUpi, onChange: setAcceptUpi },
            { label: 'Card', desc: 'Accept card payments via external terminal', value: acceptCard, onChange: setAcceptCard },
          ].map((item, i) => (
            <div key={i} className={`flex items-center justify-between py-3 ${i < 2 ? 'border-b border-border' : ''}`}>
              <div>
                <p className="font-medium text-foreground">{item.label}</p>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </div>
              <Switch checked={item.value} onCheckedChange={item.onChange} />
            </div>
          ))}
          {upiId && (
            <div className="mt-4 p-3 rounded-lg bg-muted/50 border border-border">
              <p className="text-sm text-muted-foreground">Configured UPI ID: <span className="font-mono font-medium text-foreground">{upiId}</span></p>
              <p className="text-xs text-muted-foreground mt-1">Change this in the Store Profile section above.</p>
            </div>
          )}
        </div>
      </SectionContentWrapper>

      {/* Security */}
      <SectionHeaderButton id="security" icon={Shield} title="Security" description="Password and security settings" isActive={activeSection === 'security'} onToggle={toggleSection} />
      <SectionContentWrapper id="security" activeSection={activeSection}>
        <div className="space-y-4">
          <h3 className="font-medium text-foreground flex items-center gap-2"><KeyRound className="w-4 h-4" /> Change Password</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="newPassword">New Password</Label>
              <div className="relative">
                <Input
                  id="newPassword"
                  type={showNewPw ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                />
                <button type="button" onClick={() => setShowNewPw(!showNewPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <Input
                id="confirmPassword"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repeat new password"
              />
            </div>
          </div>
          <Button onClick={handleChangePassword} disabled={changingPassword || !newPassword} className="gap-2">
            {changingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
            {changingPassword ? 'Changing...' : 'Change Password'}
          </Button>
          <div className="border-t border-border pt-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-foreground">Active Sessions</p>
                <p className="text-sm text-muted-foreground">You are currently signed in as <span className="font-medium">{user?.email}</span></p>
              </div>
            </div>
          </div>
        </div>
      </SectionContentWrapper>

      {/* Appearance */}
      <SectionHeaderButton id="appearance" icon={Palette} title="Appearance" description="Customize the look and feel of your dashboard" isActive={activeSection === 'appearance'} onToggle={toggleSection} />
      <SectionContentWrapper id="appearance" activeSection={activeSection}>
        <div className="space-y-2">
          <p className="font-medium text-foreground mb-3">Theme</p>
          <div className="grid grid-cols-3 gap-3">
            {[
              { value: 'light', label: 'Light', icon: Sun },
              { value: 'dark', label: 'Dark', icon: Moon },
              { value: 'system', label: 'System', icon: Monitor },
            ].map((item) => {
              const Icon = item.icon;
              const isActive = theme === item.value;
              return (
                <button
                  key={item.value}
                  onClick={() => {
                    if (item.value === 'system') {
                      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
                      setTheme(prefersDark ? 'dark' : 'light');
                    } else {
                      setTheme(item.value);
                    }
                    toast.success(`Theme set to ${item.label}`);
                  }}
                  className={`flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all ${
                    isActive ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/30'
                  }`}
                >
                  <Icon className={`w-6 h-6 ${isActive ? 'text-primary' : 'text-muted-foreground'}`} />
                  <span className={`text-sm font-medium ${isActive ? 'text-primary' : 'text-muted-foreground'}`}>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </SectionContentWrapper>

      {/* Invoice Customization */}
      <SectionHeaderButton id="invoice" icon={FileText} title="Invoice Customization" description="Customize your invoice format, defaults, and appearance" highlight isActive={activeSection === 'invoice'} onToggle={toggleSection} />
      <SectionContentWrapper id="invoice" activeSection={activeSection}>
        <InvoiceCustomization />
      </SectionContentWrapper>

      {/* HSN Code Management */}
      <SectionHeaderButton id="hsn" icon={FileText} title="HSN/SAC Codes" description="Manage your custom HSN and SAC codes for GST compliance" isActive={activeSection === 'hsn'} onToggle={toggleSection} />
      <SectionContentWrapper id="hsn" activeSection={activeSection}>
        <HsnCodeManager />
      </SectionContentWrapper>

      {/* Notice Board Management */}
      <SectionHeaderButton id="notices" icon={Megaphone} title="Notice Board" description="Manage notices shown on the landing page" isActive={activeSection === 'notices'} onToggle={toggleSection} />
      <SectionContentWrapper id="notices" activeSection={activeSection}>
        <NoticeManager />
      </SectionContentWrapper>

      {/* Help & Support */}
      <SectionHeaderButton id="help" icon={HelpCircle} title="Help & Support" description="Get help and contact support" isActive={activeSection === 'help'} onToggle={toggleSection} />
      <SectionContentWrapper id="help" activeSection={activeSection}>
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-2">
              <div className="flex items-center gap-2">
                <Mail className="w-5 h-5 text-primary" />
                <p className="font-medium text-foreground">Email Support</p>
              </div>
              <p className="text-sm text-muted-foreground">Get help from our support team via email</p>
              <a href="mailto:support@aapnik.com" className="text-sm text-primary hover:underline flex items-center gap-1">
                support@aapnik.com <ExternalLink className="w-3 h-3" />
              </a>
            </div>
            <div className="p-4 rounded-xl border border-border bg-muted/30 space-y-2">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-primary" />
                <p className="font-medium text-foreground">WhatsApp Support</p>
              </div>
              <p className="text-sm text-muted-foreground">Chat with us on WhatsApp for quick help</p>
              <a href="https://wa.me/919876543210" target="_blank" rel="noopener noreferrer" className="text-sm text-primary hover:underline flex items-center gap-1">
                +91 98765 43210 <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
          <div className="border-t border-border pt-4">
            <h3 className="font-medium text-foreground mb-3">Frequently Asked Questions</h3>
            <div className="space-y-3">
              {[
                { q: 'How do I add products?', a: 'Go to Inventory page and click "Add Product" to add items to your store.' },
                { q: 'How do I generate invoices?', a: 'After completing a sale on the Billing page, you can print or share the invoice via WhatsApp.' },
                { q: 'How do I track customer dues?', a: 'Visit the Customers page to see outstanding balances and collect payments.' },
                { q: 'How do I change my UPI ID?', a: 'Go to Settings → Store Profile and update your UPI ID field.' },
              ].map((faq, i) => (
                <details key={i} className="group">
                  <summary className="cursor-pointer font-medium text-sm text-foreground hover:text-primary transition-colors list-none flex items-center gap-2">
                    <ChevronDown className="w-4 h-4 text-muted-foreground group-open:rotate-180 transition-transform" />
                    {faq.q}
                  </summary>
                  <p className="text-sm text-muted-foreground mt-1 ml-6">{faq.a}</p>
                </details>
              ))}
            </div>
          </div>
          <div className="border-t border-border pt-4 text-center">
            <p className="text-xs text-muted-foreground">Aapnik v1.0 • Made with ❤️ for Indian shopkeepers</p>
          </div>
        </div>
      </SectionContentWrapper>

      <AlertDialog open={showBusinessTypeConfirm} onOpenChange={setShowBusinessTypeConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Change Business Type?</AlertDialogTitle>
            <AlertDialogDescription>
              Switching to <strong>{customerType === 'b2b' ? 'B2B' : customerType === 'b2c' ? 'B2C' : 'B2B + B2C'}</strong> will change which features are visible across the app:
              {customerType === 'b2c' && (
                <span className="block mt-2 text-destructive">• GSTIN, Place of Supply, E-Way Bill, HSN columns, and GST breakdowns will be hidden.</span>
              )}
              {customerType === 'b2b' && (
                <span className="block mt-2 text-destructive">• Loyalty points and simplified receipt view will be hidden.</span>
              )}
              {customerType === 'both' && (
                <span className="block mt-2">• All B2B and B2C features will be visible.</span>
              )}
              <span className="block mt-2">The page will reload to apply changes.</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleSaveBusinessType}>
              Confirm & Save
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
};

export default Settings;
