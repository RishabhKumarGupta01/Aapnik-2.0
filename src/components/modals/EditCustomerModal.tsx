import React, { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useUpdateCustomer } from '@/hooks/useShopData';
import { useBusinessType } from '@/hooks/useBusinessType';
import { INDIAN_STATES } from '@/lib/indian-states';
import { Loader2 } from 'lucide-react';

const customerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9]{10}$/, 'Phone must be 10 digits')
    .optional()
    .or(z.literal('')),
  email: z.string().trim().email('Invalid email').max(255).optional().or(z.literal('')),
  address: z.string().trim().max(500).optional(),
  state: z.string().optional().or(z.literal('')),
  gst_number: z.string().trim().regex(/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/, 'Invalid GSTIN format').optional().or(z.literal('')),
  loyalty_points: z.coerce.number().int().min(0, 'Points must be 0 or more').optional(),
});

type CustomerFormData = z.infer<typeof customerSchema>;

interface Customer {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  state?: string | null;
  gst_number?: string | null;
  loyalty_points?: number | null;
}

interface EditCustomerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer: Customer | null;
}

const EditCustomerModal: React.FC<EditCustomerModalProps> = ({ open, onOpenChange, customer }) => {
  const { mutate: updateCustomer, isPending } = useUpdateCustomer();
  const { showB2BFeatures, showB2CFeatures } = useBusinessType();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
  });

  const currentState = watch('state');

  useEffect(() => {
    if (customer && open) {
      reset({
        name: customer.name,
        phone: customer.phone || '',
        email: customer.email || '',
        address: customer.address || '',
        state: (customer as any).state || '',
        gst_number: (customer as any).gst_number || '',
        loyalty_points: customer.loyalty_points || 0,
      });
    }
  }, [customer, open, reset]);

  const onSubmit = (data: CustomerFormData) => {
    if (!customer) return;
    
    updateCustomer(
      {
        id: customer.id,
        name: data.name,
        phone: data.phone || undefined,
        email: data.email || undefined,
        address: data.address || undefined,
        state: data.state || undefined,
        gst_number: data.gst_number || undefined,
        loyalty_points: data.loyalty_points ?? 0,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      }
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Customer</DialogTitle>
          <DialogDescription>
            Update the customer details below.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Customer Name *</Label>
            <Input
              id="name"
              placeholder="Enter customer name"
              {...register('name')}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone Number</Label>
            <Input
              id="phone"
              placeholder="10-digit mobile number"
              maxLength={10}
              {...register('phone')}
            />
            {errors.phone && (
              <p className="text-sm text-destructive">{errors.phone.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="customer@example.com"
              {...register('email')}
            />
            {errors.email && (
              <p className="text-sm text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>State</Label>
            <Select
              value={currentState || ''}
              onValueChange={(value) => setValue('state', value)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select state" />
              </SelectTrigger>
              <SelectContent>
                {INDIAN_STATES.map((state) => (
                  <SelectItem key={state} value={state}>{state}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {showB2BFeatures && (
            <div className="space-y-2">
              <Label htmlFor="gst_number">GSTIN</Label>
              <Input
                id="gst_number"
                placeholder="e.g. 27AABCU9603R1ZM"
                maxLength={15}
                {...register('gst_number')}
                onChange={(e) => setValue('gst_number', e.target.value.toUpperCase())}
              />
              {errors.gst_number && (
                <p className="text-sm text-destructive">{errors.gst_number.message}</p>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <Textarea
              id="address"
              placeholder="Customer address..."
              {...register('address')}
            />
          </div>

          {showB2CFeatures && (
            <div className="space-y-2">
              <Label htmlFor="loyalty_points">Loyalty Points</Label>
              <Input
                id="loyalty_points"
                type="number"
                min={0}
                placeholder="0"
                {...register('loyalty_points')}
              />
              {errors.loyalty_points && (
                <p className="text-sm text-destructive">{errors.loyalty_points.message}</p>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default EditCustomerModal;
