import React, { useState, useRef } from 'react';
import { Plus, Trash2, Edit, Save, X, Loader2, FileText, Download, Upload } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { exportToCSV, parseCSV, readFileAsText } from '@/lib/csv-utils';

interface CustomHSN {
  id: string;
  code: string;
  description: string;
  gst_rate: number | null;
  created_at: string;
}

const HsnCodeManager: React.FC = () => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form state
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [gstRate, setGstRate] = useState('');

  // Edit form state
  const [editCode, setEditCode] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editGst, setEditGst] = useState('');

  const { data: codes = [], isLoading } = useQuery({
    queryKey: ['custom-hsn-codes', currentShopId],
    queryFn: async () => {
      if (!currentShopId) return [];
      const { data, error } = await supabase
        .from('custom_hsn_codes')
        .select('*')
        .eq('shop_id', currentShopId)
        .order('code');
      if (error) throw error;
      return data as CustomHSN[];
    },
    enabled: !!currentShopId,
  });

  const { mutate: addCode, isPending: isAdding } = useMutation({
    mutationFn: async (params: { code: string; description: string; gst_rate?: number }) => {
      if (!currentShopId) throw new Error('No shop selected');
      const { error } = await supabase
        .from('custom_hsn_codes')
        .insert({ shop_id: currentShopId, ...params });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custom-hsn-codes', currentShopId] });
      toast.success('HSN code added');
      resetAddForm();
    },
    onError: (err: any) => {
      if (err.message?.includes('duplicate')) toast.error('This HSN code already exists');
      else toast.error(err.message);
    },
  });

  const { mutate: updateCode, isPending: isUpdating } = useMutation({
    mutationFn: async (params: { id: string; code: string; description: string; gst_rate?: number | null }) => {
      const { id, ...updateData } = params;
      const { error } = await supabase
        .from('custom_hsn_codes')
        .update(updateData)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custom-hsn-codes', currentShopId] });
      toast.success('HSN code updated');
      setEditingId(null);
    },
    onError: (err: any) => {
      if (err.message?.includes('duplicate')) toast.error('This HSN code already exists');
      else toast.error(err.message);
    },
  });

  const { mutate: deleteCode } = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('custom_hsn_codes').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custom-hsn-codes', currentShopId] });
      toast.success('HSN code deleted');
    },
  });

  const resetAddForm = () => {
    setCode('');
    setDescription('');
    setGstRate('');
    setShowAddForm(false);
  };

  const handleAdd = () => {
    if (!code.trim() || !description.trim()) {
      toast.error('Code and description are required');
      return;
    }
    addCode({
      code: code.trim(),
      description: description.trim(),
      gst_rate: gstRate ? Number(gstRate) : undefined,
    });
  };

  const startEdit = (hsn: CustomHSN) => {
    setEditingId(hsn.id);
    setEditCode(hsn.code);
    setEditDesc(hsn.description);
    setEditGst(hsn.gst_rate != null ? String(hsn.gst_rate) : '');
  };

  const handleUpdate = () => {
    if (!editingId || !editCode.trim() || !editDesc.trim()) {
      toast.error('Code and description are required');
      return;
    }
    updateCode({
      id: editingId,
      code: editCode.trim(),
      description: editDesc.trim(),
      gst_rate: editGst ? Number(editGst) : null,
    });
  };

  const handleBulkDelete = () => {
    if (!confirm(`Delete all ${codes.length} custom HSN codes? This cannot be undone.`)) return;
    codes.forEach((c) => deleteCode(c.id));
  };

  const handleExport = () => {
    if (codes.length === 0) { toast.error('No codes to export'); return; }
    exportToCSV(codes, 'custom_hsn_codes', [
      { key: 'code', header: 'Code' },
      { key: 'description', header: 'Description' },
      { key: 'gst_rate', header: 'GST Rate (%)' },
    ]);
    toast.success('HSN codes exported');
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentShopId) return;
    setImporting(true);
    try {
      const text = await readFileAsText(file);
      const rows = parseCSV(text);
      if (rows.length === 0) { toast.error('No data found in CSV'); setImporting(false); return; }

      let success = 0;
      const errors: string[] = [];

      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const rowCode = (row.code || row.hsn_code || row.hsn || '').trim();
        const rowDesc = (row.description || row.desc || row.name || '').trim();
        const rowGst = row['gst_rate_(%)'] || row.gst_rate || row.gst || '';

        if (!rowCode || !rowDesc) {
          errors.push(`Row ${i + 1}: Missing code or description`);
          continue;
        }

        const { error } = await supabase
          .from('custom_hsn_codes')
          .insert({
            shop_id: currentShopId,
            code: rowCode,
            description: rowDesc,
            gst_rate: rowGst ? Number(rowGst) : null,
          });

        if (error) {
          if (error.message?.includes('duplicate')) errors.push(`Row ${i + 1}: "${rowCode}" already exists`);
          else errors.push(`Row ${i + 1}: ${error.message}`);
        } else {
          success++;
        }
      }

      queryClient.invalidateQueries({ queryKey: ['custom-hsn-codes', currentShopId] });
      if (success > 0) toast.success(`Imported ${success} HSN code${success !== 1 ? 's' : ''}`);
      if (errors.length > 0) toast.error(`${errors.length} error${errors.length !== 1 ? 's' : ''}: ${errors[0]}${errors.length > 1 ? ` (+${errors.length - 1} more)` : ''}`);
    } catch (err: any) {
      toast.error('Failed to read file: ' + err.message);
    }
    setImporting(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" accept=".csv" className="hidden" onChange={handleImport} />

      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {codes.length} custom code{codes.length !== 1 ? 's' : ''} saved
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={importing}>
            {importing ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 mr-1.5" />}
            Import CSV
          </Button>
          {codes.length > 0 && (
            <>
              <Button variant="outline" size="sm" onClick={handleExport}>
                <Download className="w-3.5 h-3.5 mr-1.5" />
                Export CSV
              </Button>
              <Button variant="outline" size="sm" onClick={handleBulkDelete} className="text-destructive hover:text-destructive">
                <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                Delete All
              </Button>
            </>
          )}
          <Button size="sm" onClick={() => setShowAddForm(true)} disabled={showAddForm}>
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            Add Code
          </Button>
        </div>
      </div>

      {/* Add form */}
      {showAddForm && (
        <div className="border border-primary/30 rounded-lg p-4 bg-primary/5 space-y-3">
          <p className="text-sm font-medium text-foreground">Add Custom HSN/SAC Code</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-xs">Code *</Label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. 8523"
                maxLength={8}
                className="h-9"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description *</Label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Optical media"
                className="h-9"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">GST Rate (%)</Label>
              <Input
                value={gstRate}
                onChange={(e) => setGstRate(e.target.value)}
                placeholder="e.g. 18"
                type="number"
                min={0}
                max={100}
                className="h-9"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <Button size="sm" onClick={handleAdd} disabled={isAdding}>
              {isAdding ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
              Save
            </Button>
            <Button size="sm" variant="outline" onClick={resetAddForm}>
              <X className="w-3.5 h-3.5 mr-1.5" />
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Codes table */}
      {codes.length === 0 && !showAddForm ? (
        <div className="text-center py-8 border border-dashed border-border rounded-lg">
          <FileText className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
          <p className="text-sm text-muted-foreground mb-1">No custom HSN codes yet</p>
          <p className="text-xs text-muted-foreground">Add your own HSN/SAC codes that aren't in the built-in list</p>
        </div>
      ) : codes.length > 0 && (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-muted/50">
              <tr>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground">Code</th>
                <th className="text-left p-3 text-xs font-medium text-muted-foreground">Description</th>
                <th className="text-center p-3 text-xs font-medium text-muted-foreground">GST %</th>
                <th className="text-right p-3 text-xs font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {codes.map((hsn) => (
                <tr key={hsn.id} className="border-t border-border/50 hover:bg-muted/30">
                  {editingId === hsn.id ? (
                    <>
                      <td className="p-2">
                        <Input value={editCode} onChange={(e) => setEditCode(e.target.value)} maxLength={8} className="h-8 font-mono text-sm" />
                      </td>
                      <td className="p-2">
                        <Input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="h-8 text-sm" />
                      </td>
                      <td className="p-2">
                        <Input value={editGst} onChange={(e) => setEditGst(e.target.value)} type="number" min={0} max={100} className="h-8 text-sm w-20 mx-auto" />
                      </td>
                      <td className="p-2">
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={handleUpdate} disabled={isUpdating}>
                            {isUpdating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5 text-primary" />}
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => setEditingId(null)}>
                            <X className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="p-3 font-mono text-sm font-semibold text-primary">{hsn.code}</td>
                      <td className="p-3 text-sm">{hsn.description}</td>
                      <td className="p-3 text-center">
                        {hsn.gst_rate != null ? (
                          <span className="px-2 py-0.5 rounded bg-muted text-xs font-medium">{hsn.gst_rate}%</span>
                        ) : (
                          <span className="text-muted-foreground text-xs">—</span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex justify-end gap-1">
                          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => startEdit(hsn)}>
                            <Edit className="w-3.5 h-3.5" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteCode(hsn.id)}>
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default HsnCodeManager;
