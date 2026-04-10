import React, { useEffect, useState, useRef } from 'react';
import { Save, Loader2, RotateCcw, Upload, X, ImageIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import {
  type InvoiceSettings,
  DEFAULT_INVOICE_SETTINGS,
  getInvoiceSettings,
  saveInvoiceSettings,
} from '@/lib/invoice-settings';

const INVOICE_TYPES = ['Tax Invoice', 'Bill of Supply', 'Export Invoice', 'Credit Note', 'Debit Note'];
const ACCENT_COLORS = [
  { label: 'Blue', value: '#3b82f6' },
  { label: 'Emerald', value: '#10b981' },
  { label: 'Violet', value: '#8b5cf6' },
  { label: 'Rose', value: '#f43f5e' },
  { label: 'Amber', value: '#f59e0b' },
  { label: 'Slate', value: '#475569' },
];

const InvoiceCustomization: React.FC = () => {
  const { currentShopId } = useAuth();
  const [settings, setSettings] = useState<InvoiceSettings>(getInvoiceSettings);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingSignature, setUploadingSignature] = useState(false);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let mounted = true;

    const loadSettings = async () => {
      if (!currentShopId) {
        if (mounted) {
          setSettings(getInvoiceSettings());
          setLoadingSettings(false);
        }
        return;
      }

      setLoadingSettings(true);
      const cachedSettings = getInvoiceSettings(currentShopId);

      const { data, error } = await supabase
        .from('shops')
        .select('invoice_settings')
        .eq('id', currentShopId)
        .single();

      if (!mounted) return;

      if (error) {
        setSettings(cachedSettings);
        setLoadingSettings(false);
        return;
      }

      const remoteRaw = (data as any)?.invoice_settings;
      const hasRemote = remoteRaw && typeof remoteRaw === 'object' && Object.keys(remoteRaw).length > 0;
      const resolvedSettings: InvoiceSettings = hasRemote
        ? { ...DEFAULT_INVOICE_SETTINGS, ...remoteRaw }
        : cachedSettings;

      setSettings(resolvedSettings);
      saveInvoiceSettings(resolvedSettings, currentShopId);
      setLoadingSettings(false);
    };

    loadSettings();

    return () => {
      mounted = false;
    };
  }, [currentShopId]);

  const update = (key: keyof InvoiceSettings, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  const persistSettings = async (nextSettings: InvoiceSettings, successMessage?: string) => {
    saveInvoiceSettings(nextSettings, currentShopId);

    if (!currentShopId) {
      if (successMessage) toast.success(successMessage);
      return true;
    }

    const { error } = await supabase
      .from('shops')
      .update({ invoice_settings: nextSettings as any })
      .eq('id', currentShopId);

    if (error) {
      toast.error('Failed to save invoice settings');
      return false;
    }

    if (successMessage) toast.success(successMessage);
    return true;
  };

  const handleSave = async () => {
    setSaving(true);
    await persistSettings(settings, 'Invoice settings saved!');
    setSaving(false);
  };

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentShopId) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    if (file.size > 1 * 1024 * 1024) { toast.error('Signature image must be less than 1MB'); return; }
    setUploadingSignature(true);
    const ext = file.name.split('.').pop();
    const filePath = `${currentShopId}/signature.${ext}`;
    const { error: uploadError } = await supabase.storage.from('invoice-signatures').upload(filePath, file, { upsert: true });
    if (uploadError) { toast.error('Upload failed: ' + uploadError.message); setUploadingSignature(false); return; }
    const { data: urlData } = supabase.storage.from('invoice-signatures').getPublicUrl(filePath);
    const nextSettings = { ...settings, signatureImageUrl: urlData.publicUrl };
    setSettings(nextSettings);
    const ok = await persistSettings(nextSettings, 'Signature uploaded!');
    if (!ok) setSettings(settings);
    setUploadingSignature(false);
  };

  const handleRemoveSignature = async () => {
    const nextSettings = { ...settings, signatureImageUrl: '' };
    setSettings(nextSettings);
    const ok = await persistSettings(nextSettings, 'Signature removed');
    if (!ok) setSettings(settings);
  };

  const handleReset = async () => {
    const nextSettings = { ...DEFAULT_INVOICE_SETTINGS };
    setSettings(nextSettings);
    const ok = await persistSettings(nextSettings, 'Settings reset to defaults');
    if (!ok) setSettings(settings);
  };

  if (loadingSettings) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground py-6">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>Loading invoice settings...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Invoice Number Format */}
      <div>
        <h3 className="font-medium text-foreground mb-3">Invoice Number Format</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-2">
            <Label>Prefix</Label>
            <Input
              value={settings.invoicePrefix}
              onChange={e => update('invoicePrefix', e.target.value)}
              placeholder="INV"
            />
          </div>
          <div className="space-y-2">
            <Label>Preview</Label>
            <div className="h-10 flex items-center px-3 rounded-md border border-border bg-muted/50 font-mono text-sm">
              {settings.invoicePrefix}001{settings.invoicePostfix}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Postfix</Label>
            <Input
              value={settings.invoicePostfix}
              onChange={e => update('invoicePostfix', e.target.value)}
              placeholder="e.g. /24-25"
            />
          </div>
        </div>
      </div>

      {/* Default Invoice Type */}
      <div className="border-t border-border pt-5">
        <h3 className="font-medium text-foreground mb-3">Defaults</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Default Invoice Type</Label>
            <Select value={settings.defaultInvoiceType} onValueChange={v => update('defaultInvoiceType', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {INVOICE_TYPES.map(t => (
                  <SelectItem key={t} value={t}>{t}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Default Due Days</Label>
            <Input
              type="number"
              min={0}
              value={settings.defaultDueDays}
              onChange={e => update('defaultDueDays', parseInt(e.target.value) || 0)}
              placeholder="0 = no due date"
            />
            <p className="text-xs text-muted-foreground">Auto-set due date X days from invoice date</p>
          </div>
          <div className="space-y-2">
            <Label>Account Holder Name</Label>
            <Input
              value={settings.defaultBankHolderName}
              onChange={e => update('defaultBankHolderName', e.target.value)}
              placeholder="e.g. Rajesh Kumar"
            />
          </div>
          <div className="space-y-2">
            <Label>Default Bank Name</Label>
            <Input
              value={settings.defaultBankName}
              onChange={e => update('defaultBankName', e.target.value)}
              placeholder="e.g. State Bank of India"
            />
          </div>
          <div className="space-y-2">
            <Label>Bank IFSC Code</Label>
            <Input
              value={settings.defaultBankIfsc}
              onChange={e => update('defaultBankIfsc', e.target.value)}
              placeholder="e.g. SBIN0001234"
            />
          </div>
          <div className="space-y-2">
            <Label>Bank Account Number</Label>
            <Input
              value={settings.defaultBankAccount}
              onChange={e => update('defaultBankAccount', e.target.value)}
              placeholder="e.g. 1234567890"
            />
          </div>
          <div className="space-y-2">
            <Label>UPI ID</Label>
            <Input
              value={settings.defaultUpiId}
              onChange={e => update('defaultUpiId', e.target.value)}
              placeholder="e.g. shopname@upi"
            />
            <p className="text-xs text-muted-foreground">Appears in PAYMENT QR CODE section on invoice</p>
          </div>
          <div className="space-y-2">
            <Label>Default Payment Terms</Label>
            <Input
              value={settings.defaultPaymentTerms}
              onChange={e => update('defaultPaymentTerms', e.target.value)}
              placeholder="e.g. Net 30"
            />
          </div>
        </div>
      </div>

      {/* Terms & Conditions */}
      <div className="border-t border-border pt-5">
        <h3 className="font-medium text-foreground mb-3">Terms & Conditions</h3>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Terms Title</Label>
            <Input
              value={settings.defaultTermsTitle}
              onChange={e => update('defaultTermsTitle', e.target.value)}
              placeholder="Terms and Conditions"
            />
          </div>
          <div className="space-y-2">
            <Label>Terms Detail</Label>
            <Textarea
              value={settings.defaultTermsDetail}
              onChange={e => update('defaultTermsDetail', e.target.value)}
              placeholder="Enter your default terms and conditions..."
              rows={3}
            />
            <p className="text-xs text-muted-foreground">These will appear on every invoice by default</p>
          </div>
        </div>
      </div>

      {/* Display Options */}
      <div className="border-t border-border pt-5">
        <h3 className="font-medium text-foreground mb-3">Display Options</h3>
        <div className="space-y-1">
          {[
            { key: 'showLogo' as const, label: 'Show Shop Logo', desc: 'Display your shop logo on invoices' },
            { key: 'showGstin' as const, label: 'Show GSTIN', desc: 'Display GSTIN numbers on invoices' },
            { key: 'showHsnCode' as const, label: 'Show HSN/SAC Codes', desc: 'Display HSN/SAC codes in item table' },
            { key: 'showAmountInWords' as const, label: 'Amount in Words', desc: 'Show total amount in words (Indian format)' },
            { key: 'showSignatureLine' as const, label: 'Signature Line', desc: 'Show authorized signatory line at bottom' },
            { key: 'showShipTo' as const, label: 'Ship-To Address', desc: 'Show separate shipping address when provided' },
          ].map((item, i, arr) => (
            <div key={item.key} className={`flex items-center justify-between py-3 ${i < arr.length - 1 ? 'border-b border-border' : ''}`}>
              <div>
                <p className="font-medium text-foreground">{item.label}</p>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </div>
              <Switch
                checked={settings[item.key] as boolean}
                onCheckedChange={v => update(item.key, v)}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Signature & Footer */}
      <div className="border-t border-border pt-5">
        <h3 className="font-medium text-foreground mb-3">Signature & Footer</h3>
        
        {/* Signature Image Upload */}
        <div className="mb-4 space-y-2">
          <Label>Signature Image</Label>
          <div className="flex items-center gap-4">
            <div className="relative w-32 h-16 rounded-lg border-2 border-dashed border-border flex items-center justify-center overflow-hidden bg-muted/50">
              {settings.signatureImageUrl ? (
                <>
                  <img src={settings.signatureImageUrl + '?t=' + Date.now()} alt="Signature" className="w-full h-full object-contain p-1" />
                  <button onClick={handleRemoveSignature} className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center">
                    <X className="w-3 h-3" />
                  </button>
                </>
              ) : (
                <ImageIcon className="w-6 h-6 text-muted-foreground" />
              )}
            </div>
            <div>
              <input ref={signatureInputRef} type="file" accept="image/*" className="hidden" onChange={handleSignatureUpload} />
              <Button variant="outline" size="sm" onClick={() => signatureInputRef.current?.click()} disabled={uploadingSignature} className="gap-2">
                {uploadingSignature ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {uploadingSignature ? 'Uploading...' : 'Upload Signature'}
              </Button>
              <p className="text-xs text-muted-foreground mt-1">PNG with transparent background recommended, max 1MB</p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Signature Label</Label>
            <Input
              value={settings.signatureLabel}
              onChange={e => update('signatureLabel', e.target.value)}
              placeholder="Authorized Signatory"
            />
          </div>
          <div className="space-y-2">
            <Label>Footer Note</Label>
            <Input
              value={settings.footerNote}
              onChange={e => update('footerNote', e.target.value)}
              placeholder="This is a computer generated invoice."
            />
          </div>
        </div>
      </div>

      {/* Accent Color */}
      <div className="border-t border-border pt-5">
        <h3 className="font-medium text-foreground mb-3">Invoice Accent Color</h3>
        <p className="text-sm text-muted-foreground mb-3">Choose the header and accent color for your PDF invoices</p>
        <div className="flex flex-wrap gap-3">
          {ACCENT_COLORS.map(color => (
            <button
              key={color.value}
              onClick={() => update('accentColor', color.value)}
              className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border-2 transition-all ${
                settings.accentColor === color.value
                  ? 'border-primary bg-primary/5'
                  : 'border-border hover:border-primary/30'
              }`}
            >
              <div
                className="w-8 h-8 rounded-lg"
                style={{ backgroundColor: color.value }}
              />
              <span className="text-xs font-medium text-muted-foreground">{color.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-3 pt-2">
        <Button onClick={handleSave} disabled={saving} className="gap-2">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving...' : 'Save Invoice Settings'}
        </Button>
        <Button variant="outline" onClick={handleReset} className="gap-2">
          <RotateCcw className="w-4 h-4" />
          Reset to Defaults
        </Button>
      </div>
    </div>
  );
};

export default InvoiceCustomization;
