import React, { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { Plus, Pencil, Trash2, Loader2, Zap, Package, Bell } from 'lucide-react';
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

interface Notice {
  id: string;
  title: string;
  description: string;
  type: string;
  is_published: boolean;
  created_at: string;
}

const NoticeManager: React.FC = () => {
  const { currentShopId } = useAuth();
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [form, setForm] = useState({ title: '', description: '', type: 'update', is_published: true });

  const fetchNotices = async () => {
    if (!currentShopId) return;
    setLoading(true);
    const { data, error } = await supabase
      .from('notices')
      .select('*')
      .eq('shop_id', currentShopId)
      .order('created_at', { ascending: false });
    if (error) {
      toast.error('Failed to load notices');
    } else {
      setNotices(data || []);
    }
    setLoading(false);
  };

  useEffect(() => { fetchNotices(); }, [currentShopId]);

  const resetForm = () => {
    setForm({ title: '', description: '', type: 'update', is_published: true });
    setEditingNotice(null);
    setShowForm(false);
  };

  const handleEdit = (notice: Notice) => {
    setForm({ title: notice.title, description: notice.description, type: notice.type, is_published: notice.is_published });
    setEditingNotice(notice);
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.description.trim() || !currentShopId) {
      toast.error('Title and description are required');
      return;
    }
    setSaving(true);
    if (editingNotice) {
      const { error } = await supabase
        .from('notices')
        .update({ title: form.title, description: form.description, type: form.type, is_published: form.is_published, updated_at: new Date().toISOString() })
        .eq('id', editingNotice.id);
      if (error) toast.error('Failed to update notice');
      else { toast.success('Notice updated'); resetForm(); fetchNotices(); }
    } else {
      const { error } = await supabase
        .from('notices')
        .insert({ shop_id: currentShopId, title: form.title, description: form.description, type: form.type, is_published: form.is_published });
      if (error) toast.error('Failed to create notice');
      else { toast.success('Notice created'); resetForm(); fetchNotices(); }
    }
    setSaving(false);
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    const { error } = await supabase.from('notices').delete().eq('id', deleteId);
    if (error) toast.error('Failed to delete notice');
    else { toast.success('Notice deleted'); fetchNotices(); }
    setDeleteId(null);
  };

  const typeIcon = (type: string) => {
    if (type === 'update') return <Zap className="h-4 w-4" />;
    if (type === 'feature') return <Package className="h-4 w-4" />;
    return <Bell className="h-4 w-4" />;
  };

  const typeStyles: Record<string, string> = {
    update: 'bg-blue-500/10 text-blue-600 dark:text-blue-400',
    feature: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
    announcement: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
  };

  if (loading) return <div className="flex items-center justify-center py-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">Manage notices shown on the landing page.</p>
        <Button size="sm" onClick={() => { resetForm(); setShowForm(true); }} className="gap-1.5">
          <Plus className="h-4 w-4" /> Add Notice
        </Button>
      </div>

      {showForm && (
        <Card className="border-primary/30">
          <CardContent className="pt-5 space-y-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Notice title" />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Notice description" rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Type</Label>
                <Select value={form.type} onValueChange={v => setForm(f => ({ ...f, type: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="update">Update</SelectItem>
                    <SelectItem value="feature">Feature</SelectItem>
                    <SelectItem value="announcement">Announcement</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Published</Label>
                <div className="flex items-center gap-2 pt-2">
                  <Switch checked={form.is_published} onCheckedChange={v => setForm(f => ({ ...f, is_published: v }))} />
                  <span className="text-sm text-muted-foreground">{form.is_published ? 'Visible' : 'Hidden'}</span>
                </div>
              </div>
            </div>
            <div className="flex gap-2 pt-2">
              <Button onClick={handleSave} disabled={saving} size="sm">
                {saving && <Loader2 className="h-4 w-4 animate-spin mr-1.5" />}
                {editingNotice ? 'Update' : 'Create'}
              </Button>
              <Button variant="outline" size="sm" onClick={resetForm}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {notices.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-8">No notices yet. Create your first notice to show on the landing page.</p>
      ) : (
        <div className="space-y-3">
          {notices.map(notice => (
            <Card key={notice.id} className={`border-border/50 ${!notice.is_published ? 'opacity-60' : ''}`}>
              <CardContent className="flex items-start gap-3 py-4">
                <div className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${typeStyles[notice.type] || typeStyles.update}`}>
                  {typeIcon(notice.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <h4 className="font-medium text-foreground text-sm">{notice.title}</h4>
                    <Badge variant="secondary" className="text-[10px] px-1.5 py-0 capitalize">{notice.type}</Badge>
                    {!notice.is_published && <Badge variant="outline" className="text-[10px] px-1.5 py-0">Draft</Badge>}
                  </div>
                  <p className="text-xs text-muted-foreground line-clamp-2">{notice.description}</p>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(notice)}><Pencil className="h-3.5 w-3.5" /></Button>
                  <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => setDeleteId(notice.id)}><Trash2 className="h-3.5 w-3.5" /></Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Notice</AlertDialogTitle>
            <AlertDialogDescription>This will permanently remove this notice from the landing page.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default NoticeManager;
