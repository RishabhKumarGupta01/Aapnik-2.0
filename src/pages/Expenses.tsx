import React, { useMemo, useState } from 'react';
import { Download, Upload, Plus, Receipt, MoreVertical, Edit, Trash2 } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useExpenses, useBulkImportExpenses, useDeleteExpense } from '@/hooks/useShopData';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import AddExpenseModal from '@/components/modals/AddExpenseModal';
import EditExpenseModal from '@/components/modals/EditExpenseModal';
import DeleteConfirmDialog from '@/components/modals/DeleteConfirmDialog';
import ImportModal from '@/components/modals/ImportModal';
import { exportToCSV } from '@/lib/csv-utils';
import { toast } from 'sonner';

const COLORS = ['hsl(221, 83%, 53%)', 'hsl(142, 76%, 36%)', 'hsl(45, 93%, 47%)', 'hsl(0, 84%, 60%)', 'hsl(262, 83%, 58%)'];

type Expense = {
  id: string;
  amount: number;
  category: string;
  description?: string | null;
  expense_date: string;
};

const Expenses: React.FC = () => {
  const { t } = useLanguage();
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);
  
  const { data: expenses = [], isLoading } = useExpenses();
  const { mutateAsync: bulkImport } = useBulkImportExpenses();
  const { mutate: deleteExpense, isPending: isDeleting } = useDeleteExpense();

  // Calculate stats from real data
  const stats = useMemo(() => {
    const now = new Date();
    const thisMonth = expenses.filter(e => {
      const expenseDate = new Date(e.expense_date);
      return expenseDate.getMonth() === now.getMonth() && expenseDate.getFullYear() === now.getFullYear();
    });

    const totalThisMonth = thisMonth.reduce((sum, e) => sum + Number(e.amount), 0);
    const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const avgDaily = totalThisMonth / daysInMonth;

    // Group by category
    const byCategory = expenses.reduce((acc, e) => {
      acc[e.category] = (acc[e.category] || 0) + Number(e.amount);
      return acc;
    }, {} as Record<string, number>);

    const categoryData = Object.entries(byCategory).map(([name, value]) => ({
      name,
      value,
    }));

    // Group by month for chart
    const byMonth = expenses.reduce((acc, e) => {
      const date = new Date(e.expense_date);
      const monthKey = date.toLocaleString('default', { month: 'short' });
      acc[monthKey] = (acc[monthKey] || 0) + Number(e.amount);
      return acc;
    }, {} as Record<string, number>);

    const monthlyData = Object.entries(byMonth).map(([month, expenses]) => ({
      month,
      expenses,
    }));

    return {
      totalThisMonth,
      avgDaily,
      categoryData,
      monthlyData,
    };
  }, [expenses]);

  const handleEdit = (expense: Expense) => {
    setSelectedExpense(expense);
    setShowEditModal(true);
  };

  const handleDeleteClick = (expense: Expense) => {
    setSelectedExpense(expense);
    setShowDeleteDialog(true);
  };

  const handleDeleteConfirm = () => {
    if (selectedExpense) {
      deleteExpense(selectedExpense.id, {
        onSuccess: () => {
          setShowDeleteDialog(false);
          setSelectedExpense(null);
        },
      });
    }
  };

  const handleExport = () => {
    if (expenses.length === 0) {
      toast.error('No expenses to export');
      return;
    }

    exportToCSV(expenses, 'expenses', [
      { key: 'category', header: 'Category' },
      { key: 'amount', header: 'Amount' },
      { key: 'description', header: 'Description' },
      { key: 'expense_date', header: 'Date' },
    ]);
    toast.success('Expenses exported successfully');
  };

  const handleImport = async (data: Record<string, string>[]): Promise<{ success: number; errors: string[] }> => {
    const errors: string[] = [];
    const validExpenses: Array<{
      amount: number;
      category: string;
      description?: string;
      expense_date?: string;
    }> = [];

    data.forEach((row, index) => {
      const amount = parseFloat(row.amount);
      const category = row.category?.trim();

      if (!category) {
        errors.push(`Row ${index + 1}: Category is required`);
        return;
      }

      if (isNaN(amount) || amount <= 0) {
        errors.push(`Row ${index + 1}: Valid amount is required`);
        return;
      }

      validExpenses.push({
        amount,
        category,
        description: row.description?.trim() || undefined,
        expense_date: row.date?.trim() || row.expense_date?.trim() || undefined,
      });
    });

    if (validExpenses.length > 0) {
      try {
        await bulkImport(validExpenses);
      } catch (error: any) {
        errors.push(error.message || 'Failed to import expenses');
      }
    }

    return { success: validExpenses.length, errors };
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <Skeleton className="h-10 w-48" />
          <div className="flex gap-2">
            <Skeleton className="h-10 w-24" />
            <Skeleton className="h-10 w-32" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[...Array(3)].map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-[300px] rounded-xl" />
          <Skeleton className="h-[300px] rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">{t('expenses')}</h1>
          <p className="text-muted-foreground">Track and manage your business expenses</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowImportModal(true)}>
            <Upload className="w-4 h-4 mr-2" />
            Import
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="w-4 h-4 mr-2" />
            Export
          </Button>
          <Button onClick={() => setShowAddModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Expense
          </Button>
        </div>
      </div>

      {/* Modals */}
      <AddExpenseModal open={showAddModal} onOpenChange={setShowAddModal} />
      <EditExpenseModal
        open={showEditModal}
        onOpenChange={setShowEditModal}
        expense={selectedExpense}
      />
      <DeleteConfirmDialog
        open={showDeleteDialog}
        onOpenChange={setShowDeleteDialog}
        title="Delete Expense"
        description={`Are you sure you want to delete this ${selectedExpense?.category} expense of ₹${Number(selectedExpense?.amount).toLocaleString()}? This action cannot be undone.`}
        onConfirm={handleDeleteConfirm}
        isPending={isDeleting}
      />
      <ImportModal
        open={showImportModal}
        onOpenChange={setShowImportModal}
        title="Import Expenses"
        description="Upload a CSV file to import expenses in bulk."
        expectedColumns={['Category', 'Amount', 'Description', 'Date']}
        onImport={handleImport}
      />

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl p-6 border border-border/50">
          <p className="text-sm text-muted-foreground mb-1">This Month</p>
          <p className="text-3xl font-bold">₹{stats.totalThisMonth.toLocaleString()}</p>
        </div>
        <div className="bg-card rounded-xl p-6 border border-border/50">
          <p className="text-sm text-muted-foreground mb-1">Average Daily</p>
          <p className="text-3xl font-bold">₹{stats.avgDaily.toFixed(0)}</p>
        </div>
        <div className="bg-card rounded-xl p-6 border border-border/50">
          <p className="text-sm text-muted-foreground mb-1">Total Expenses</p>
          <p className="text-3xl font-bold">{expenses.length}</p>
        </div>
      </div>

      {/* Empty State */}
      {expenses.length === 0 && (
        <div className="text-center py-12 bg-card rounded-xl border border-border/50">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-muted flex items-center justify-center">
            <Receipt className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2">No expenses yet</h3>
          <p className="text-muted-foreground mb-4">Add your first expense to start tracking</p>
          <Button onClick={() => setShowAddModal(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Expense
          </Button>
        </div>
      )}

      {/* Charts */}
      {expenses.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Category Breakdown */}
          <div className="bg-card rounded-xl p-6 border border-border/50">
            <h3 className="text-lg font-semibold mb-4">Expense Categories</h3>
            {stats.categoryData.length > 0 ? (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={stats.categoryData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={5}
                      dataKey="value"
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    >
                      {stats.categoryData.map((_, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => [`₹${value.toLocaleString()}`, 'Amount']} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                No category data available
              </div>
            )}
          </div>

          {/* Monthly Trend */}
          <div className="bg-card rounded-xl p-6 border border-border/50">
            <h3 className="text-lg font-semibold mb-4">Monthly Trend</h3>
            {stats.monthlyData.length > 0 ? (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={stats.monthlyData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(214, 32%, 91%)" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis tickFormatter={(v) => `₹${v / 1000}k`} tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(value: number) => [`₹${value.toLocaleString()}`, 'Expenses']} />
                    <Bar dataKey="expenses" fill="hsl(0, 84%, 60%)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-muted-foreground">
                No monthly data available
              </div>
            )}
          </div>
        </div>
      )}

      {/* Recent Expenses Table */}
      {expenses.length > 0 && (
        <div className="bg-card rounded-xl border border-border/50 overflow-hidden">
          <div className="p-4 border-b border-border/50">
            <h3 className="font-semibold">Recent Expenses</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted/50">
                <tr>
                  <th className="text-left p-4 font-medium text-muted-foreground">Description</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">Category</th>
                  <th className="text-left p-4 font-medium text-muted-foreground">Date</th>
                  <th className="text-right p-4 font-medium text-muted-foreground">Amount</th>
                  <th className="text-right p-4 font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {expenses.slice(0, 10).map((expense) => (
                  <tr key={expense.id} className="border-t border-border/50 hover:bg-muted/30">
                    <td className="p-4">{expense.description || '-'}</td>
                    <td className="p-4">
                      <span className="px-2 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary">
                        {expense.category}
                      </span>
                    </td>
                    <td className="p-4 text-muted-foreground">
                      {new Date(expense.expense_date).toLocaleDateString('en-IN')}
                    </td>
                    <td className="p-4 text-right font-medium text-destructive">
                      -₹{Number(expense.amount).toLocaleString()}
                    </td>
                    <td className="p-4">
                      <div className="flex justify-end">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-8 w-8">
                              <MoreVertical className="w-4 h-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => handleEdit(expense)}>
                              <Edit className="w-4 h-4 mr-2" />
                              Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem 
                              className="text-destructive"
                              onClick={() => handleDeleteClick(expense)}
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

export default Expenses;
