import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { searchHSNCodes, type HSNCode } from '@/lib/hsn-codes';
import { cn } from '@/lib/utils';
import { Search, Plus, Star, Trash2, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

interface HsnCodeInputProps {
  value: string;
  onChange: (value: string) => void;
  onGstRateHint?: (rate: number) => void;
  categoryName?: string | null;
  className?: string;
}

const HsnCodeInput: React.FC<HsnCodeInputProps> = ({
  value,
  onChange,
  onGstRateHint,
  categoryName,
  className,
}) => {
  const { currentShopId } = useAuth();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState(value || '');
  const [suggestions, setSuggestions] = useState<(HSNCode & { isCustom?: boolean; customId?: string })[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIdx, setHighlightIdx] = useState(-1);
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveDesc, setSaveDesc] = useState('');
  const [saveGstRate, setSaveGstRate] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  // Fetch custom HSN codes
  const { data: customCodes = [] } = useQuery({
    queryKey: ['custom-hsn-codes', currentShopId],
    queryFn: async () => {
      if (!currentShopId) return [];
      const { data, error } = await supabase
        .from('custom_hsn_codes')
        .select('*')
        .eq('shop_id', currentShopId)
        .order('code');
      if (error) throw error;
      return data;
    },
    enabled: !!currentShopId,
  });

  const { mutate: saveCustomCode, isPending: isSaving } = useMutation({
    mutationFn: async (params: { code: string; description: string; gst_rate?: number }) => {
      if (!currentShopId) throw new Error('No shop selected');
      const { error } = await supabase
        .from('custom_hsn_codes')
        .insert({ shop_id: currentShopId, ...params });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custom-hsn-codes', currentShopId] });
      toast.success('Custom HSN code saved');
      setShowSaveForm(false);
      setSaveDesc('');
      setSaveGstRate('');
    },
    onError: (err: any) => {
      if (err.message?.includes('duplicate')) {
        toast.error('This HSN code already exists in your custom list');
      } else {
        toast.error(err.message);
      }
    },
  });

  const { mutate: deleteCustomCode } = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('custom_hsn_codes').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['custom-hsn-codes', currentShopId] });
      toast.success('Custom HSN code removed');
    },
  });

  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  const updateSuggestions = useCallback(
    (q: string) => {
      const builtIn = searchHSNCodes(q, categoryName, 10);

      // Search custom codes
      const qLower = q.toLowerCase().trim();
      const customMatches = customCodes
        .filter((c) => {
          if (!qLower) return true;
          return (
            c.code.toLowerCase().includes(qLower) ||
            c.description.toLowerCase().includes(qLower)
          );
        })
        .map((c) => ({
          code: c.code,
          description: c.description,
          gstRate: c.gst_rate != null ? Number(c.gst_rate) : undefined,
          keywords: [],
          isCustom: true,
          customId: c.id,
        }));

      // Merge: custom first, then built-in (deduplicate by code)
      const seenCodes = new Set(customMatches.map((c) => c.code));
      const merged = [
        ...customMatches,
        ...builtIn.filter((b) => !seenCodes.has(b.code)).map((b) => ({ ...b, isCustom: false, customId: undefined })),
      ];

      setSuggestions(merged.slice(0, 15));
      setHighlightIdx(-1);
    },
    [categoryName, customCodes]
  );

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    setQuery(v);
    onChange(v);
    updateSuggestions(v);
    setIsOpen(true);
    setShowSaveForm(false);
  };

  const handleSelect = (hsn: HSNCode) => {
    setQuery(hsn.code);
    onChange(hsn.code);
    if (onGstRateHint && hsn.gstRate !== undefined) {
      onGstRateHint(hsn.gstRate);
    }
    setIsOpen(false);
    setShowSaveForm(false);
  };

  const handleFocus = () => {
    updateSuggestions(query);
    setIsOpen(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIdx((prev) => Math.min(prev + 1, suggestions.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIdx((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && highlightIdx >= 0) {
      e.preventDefault();
      handleSelect(suggestions[highlightIdx]);
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      setShowSaveForm(false);
    }
  };

  useEffect(() => {
    if (highlightIdx >= 0 && listRef.current) {
      const el = listRef.current.children[highlightIdx] as HTMLElement;
      el?.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightIdx]);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setShowSaveForm(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const codeExistsInList = query.trim().length > 0 && suggestions.some((s) => s.code === query.trim());

  const handleSaveCustom = () => {
    const code = query.trim();
    if (!code || !saveDesc.trim()) return;
    saveCustomCode({
      code,
      description: saveDesc.trim(),
      gst_rate: saveGstRate ? Number(saveGstRate) : undefined,
    });
  };

  return (
    <div ref={wrapperRef} className={cn('relative', className)}>
      <div className="relative">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground pointer-events-none" />
        <Input
          value={query}
          onChange={handleInputChange}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder="Search HSN/SAC code..."
          maxLength={8}
          className="pl-8"
        />
      </div>

      {isOpen && (
        <div className="absolute z-50 mt-1 w-full rounded-md border border-border bg-popover shadow-md">
          {suggestions.length > 0 && (
            <ul ref={listRef} className="max-h-48 overflow-y-auto">
              {suggestions.map((hsn, idx) => (
                <li
                  key={hsn.code + idx}
                  onMouseDown={(e) => {
                    // Don't select if clicking delete button
                    if ((e.target as HTMLElement).closest('[data-delete]')) return;
                  }}
                  onClick={() => handleSelect(hsn)}
                  onMouseEnter={() => setHighlightIdx(idx)}
                  className={cn(
                    'flex items-center justify-between gap-2 px-3 py-2 text-sm cursor-pointer',
                    idx === highlightIdx
                      ? 'bg-accent text-accent-foreground'
                      : 'hover:bg-accent/50'
                  )}
                >
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    {hsn.isCustom && <Star className="w-3 h-3 text-primary shrink-0" />}
                    <span className="font-mono font-semibold text-primary">{hsn.code}</span>
                    <span className="text-muted-foreground">–</span>
                    <span className="text-foreground truncate">{hsn.description}</span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {hsn.gstRate !== undefined && (
                      <span className="text-xs font-medium px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                        {hsn.gstRate}%
                      </span>
                    )}
                    {hsn.isCustom && hsn.customId && (
                      <button
                        data-delete
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          deleteCustomCode(hsn.customId!);
                        }}
                        className="p-0.5 rounded hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Save custom code action */}
          {query.trim().length >= 2 && !codeExistsInList && !showSaveForm && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setShowSaveForm(true);
              }}
              className="flex items-center gap-2 w-full px-3 py-2.5 text-sm border-t border-border text-primary hover:bg-accent/50"
            >
              <Plus className="w-4 h-4" />
              Save "{query.trim()}" as custom HSN code
            </button>
          )}

          {showSaveForm && (
            <div className="border-t border-border p-3 space-y-2">
              <p className="text-xs font-medium text-muted-foreground">
                Save <span className="font-mono text-primary">{query.trim()}</span> as custom code
              </p>
              <Input
                value={saveDesc}
                onChange={(e) => setSaveDesc(e.target.value)}
                placeholder="Description (e.g. Custom widgets)"
                className="h-8 text-sm"
                onMouseDown={(e) => e.stopPropagation()}
              />
              <div className="flex gap-2">
                <Input
                  value={saveGstRate}
                  onChange={(e) => setSaveGstRate(e.target.value)}
                  placeholder="GST % (optional)"
                  type="number"
                  min={0}
                  max={100}
                  className="h-8 text-sm w-28"
                  onMouseDown={(e) => e.stopPropagation()}
                />
                <Button
                  type="button"
                  size="sm"
                  className="h-8"
                  disabled={!saveDesc.trim() || isSaving}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    handleSaveCustom();
                  }}
                >
                  {isSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Save'}
                </Button>
              </div>
            </div>
          )}

          {suggestions.length === 0 && !showSaveForm && query.trim().length < 2 && (
            <p className="px-3 py-2 text-sm text-muted-foreground">Type to search HSN/SAC codes...</p>
          )}
        </div>
      )}
    </div>
  );
};

export default HsnCodeInput;
