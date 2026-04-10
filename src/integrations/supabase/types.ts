export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      categories: {
        Row: {
          created_at: string
          description: string | null
          id: string
          name: string
          shop_id: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          name: string
          shop_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_conversations: {
        Row: {
          created_at: string
          id: string
          shop_id: string
          title: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          shop_id: string
          title?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          shop_id?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_conversations_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          role: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          role: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          role?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
        ]
      }
      custom_hsn_codes: {
        Row: {
          code: string
          created_at: string
          description: string
          gst_rate: number | null
          id: string
          shop_id: string
        }
        Insert: {
          code: string
          created_at?: string
          description: string
          gst_rate?: number | null
          id?: string
          shop_id: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string
          gst_rate?: number | null
          id?: string
          shop_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "custom_hsn_codes_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      customers: {
        Row: {
          address: string | null
          created_at: string
          email: string | null
          gst_number: string | null
          id: string
          loyalty_points: number | null
          name: string
          notes: string | null
          outstanding_balance: number | null
          phone: string | null
          shop_id: string
          state: string | null
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          email?: string | null
          gst_number?: string | null
          id?: string
          loyalty_points?: number | null
          name: string
          notes?: string | null
          outstanding_balance?: number | null
          phone?: string | null
          shop_id: string
          state?: string | null
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          email?: string | null
          gst_number?: string | null
          id?: string
          loyalty_points?: number | null
          name?: string
          notes?: string | null
          outstanding_balance?: number | null
          phone?: string | null
          shop_id?: string
          state?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      expenses: {
        Row: {
          amount: number
          category: string
          created_at: string
          description: string | null
          expense_date: string
          id: string
          shop_id: string
          user_id: string
        }
        Insert: {
          amount: number
          category: string
          created_at?: string
          description?: string | null
          expense_date?: string
          id?: string
          shop_id: string
          user_id: string
        }
        Update: {
          amount?: number
          category?: string
          created_at?: string
          description?: string | null
          expense_date?: string
          id?: string
          shop_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      notices: {
        Row: {
          created_at: string
          description: string
          id: string
          is_published: boolean
          shop_id: string
          title: string
          type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description: string
          id?: string
          is_published?: boolean
          shop_id: string
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          is_published?: boolean
          shop_id?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notices_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_history: {
        Row: {
          amount: number
          balance_after: number
          balance_before: number
          created_at: string
          customer_id: string
          id: string
          notes: string | null
          payment_method: string
          shop_id: string
          user_id: string
        }
        Insert: {
          amount: number
          balance_after: number
          balance_before: number
          created_at?: string
          customer_id: string
          id?: string
          notes?: string | null
          payment_method?: string
          shop_id: string
          user_id: string
        }
        Update: {
          amount?: number
          balance_after?: number
          balance_before?: number
          created_at?: string
          customer_id?: string
          id?: string
          notes?: string | null
          payment_method?: string
          shop_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_history_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_history_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      plan_features: {
        Row: {
          created_at: string
          enabled: boolean
          feature_key: string
          id: string
          limit_value: number | null
          plan: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          enabled?: boolean
          feature_key: string
          id?: string
          limit_value?: number | null
          plan: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          enabled?: boolean
          feature_key?: string
          id?: string
          limit_value?: number | null
          plan?: string
          updated_at?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          barcode: string | null
          category_id: string | null
          cost_price: number | null
          created_at: string
          description: string | null
          hsn_code: string | null
          id: string
          image_url: string | null
          is_active: boolean | null
          min_stock: number | null
          name: string
          price: number
          shop_id: string
          sku: string | null
          stock: number
          tax_rate: number | null
          unit: string | null
          updated_at: string
        }
        Insert: {
          barcode?: string | null
          category_id?: string | null
          cost_price?: number | null
          created_at?: string
          description?: string | null
          hsn_code?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          min_stock?: number | null
          name: string
          price?: number
          shop_id: string
          sku?: string | null
          stock?: number
          tax_rate?: number | null
          unit?: string | null
          updated_at?: string
        }
        Update: {
          barcode?: string | null
          category_id?: string | null
          cost_price?: number | null
          created_at?: string
          description?: string | null
          hsn_code?: string | null
          id?: string
          image_url?: string | null
          is_active?: boolean | null
          min_stock?: number | null
          name?: string
          price?: number
          shop_id?: string
          sku?: string | null
          stock?: number
          tax_rate?: number | null
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      purchase_items: {
        Row: {
          discount: number | null
          id: string
          product_id: string
          product_name: string
          purchase_id: string
          quantity: number
          tax_amount: number | null
          total: number
          unit_price: number
        }
        Insert: {
          discount?: number | null
          id?: string
          product_id: string
          product_name: string
          purchase_id: string
          quantity?: number
          tax_amount?: number | null
          total: number
          unit_price: number
        }
        Update: {
          discount?: number | null
          id?: string
          product_id?: string
          product_name?: string
          purchase_id?: string
          quantity?: number
          tax_amount?: number | null
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_items_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_return_items: {
        Row: {
          id: string
          product_id: string
          product_name: string
          purchase_item_id: string | null
          quantity: number
          return_id: string
          tax_amount: number | null
          total: number
          unit_price: number
        }
        Insert: {
          id?: string
          product_id: string
          product_name: string
          purchase_item_id?: string | null
          quantity?: number
          return_id: string
          tax_amount?: number | null
          total: number
          unit_price: number
        }
        Update: {
          id?: string
          product_id?: string
          product_name?: string
          purchase_item_id?: string | null
          quantity?: number
          return_id?: string
          tax_amount?: number | null
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_return_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_return_items_purchase_item_id_fkey"
            columns: ["purchase_item_id"]
            isOneToOne: false
            referencedRelation: "purchase_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_return_items_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "purchase_returns"
            referencedColumns: ["id"]
          },
        ]
      }
      purchase_returns: {
        Row: {
          created_at: string
          debit_note_number: string | null
          id: string
          notes: string | null
          purchase_id: string
          reason: string | null
          refund_method: string
          return_date: string
          shop_id: string
          subtotal: number
          supplier_id: string | null
          tax_amount: number | null
          total_amount: number
          user_id: string
        }
        Insert: {
          created_at?: string
          debit_note_number?: string | null
          id?: string
          notes?: string | null
          purchase_id: string
          reason?: string | null
          refund_method?: string
          return_date?: string
          shop_id: string
          subtotal?: number
          supplier_id?: string | null
          tax_amount?: number | null
          total_amount?: number
          user_id: string
        }
        Update: {
          created_at?: string
          debit_note_number?: string | null
          id?: string
          notes?: string | null
          purchase_id?: string
          reason?: string | null
          refund_method?: string
          return_date?: string
          shop_id?: string
          subtotal?: number
          supplier_id?: string | null
          tax_amount?: number | null
          total_amount?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchase_returns_purchase_id_fkey"
            columns: ["purchase_id"]
            isOneToOne: false
            referencedRelation: "purchases"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_returns_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_returns_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      purchases: {
        Row: {
          bank_name: string | null
          challan_date: string | null
          challan_no: string | null
          contact_person: string | null
          created_at: string
          delivery_mode: string | null
          discount_amount: number | null
          document_notes: string | null
          due_date: string | null
          eway_no: string | null
          id: string
          invoice_number: string | null
          invoice_postfix: string | null
          invoice_prefix: string | null
          invoice_type: string | null
          lr_no: string | null
          notes: string | null
          payment_method: string | null
          payment_status: string | null
          place_of_supply: string | null
          po_date: string | null
          po_no: string | null
          reverse_charge: boolean | null
          round_off: number | null
          ship_to_address: string | null
          shop_id: string
          subtotal: number | null
          supplier_id: string | null
          tax_amount: number | null
          tcs_amount: number | null
          terms_detail: string | null
          terms_title: string | null
          total_amount: number
          user_id: string
        }
        Insert: {
          bank_name?: string | null
          challan_date?: string | null
          challan_no?: string | null
          contact_person?: string | null
          created_at?: string
          delivery_mode?: string | null
          discount_amount?: number | null
          document_notes?: string | null
          due_date?: string | null
          eway_no?: string | null
          id?: string
          invoice_number?: string | null
          invoice_postfix?: string | null
          invoice_prefix?: string | null
          invoice_type?: string | null
          lr_no?: string | null
          notes?: string | null
          payment_method?: string | null
          payment_status?: string | null
          place_of_supply?: string | null
          po_date?: string | null
          po_no?: string | null
          reverse_charge?: boolean | null
          round_off?: number | null
          ship_to_address?: string | null
          shop_id: string
          subtotal?: number | null
          supplier_id?: string | null
          tax_amount?: number | null
          tcs_amount?: number | null
          terms_detail?: string | null
          terms_title?: string | null
          total_amount?: number
          user_id: string
        }
        Update: {
          bank_name?: string | null
          challan_date?: string | null
          challan_no?: string | null
          contact_person?: string | null
          created_at?: string
          delivery_mode?: string | null
          discount_amount?: number | null
          document_notes?: string | null
          due_date?: string | null
          eway_no?: string | null
          id?: string
          invoice_number?: string | null
          invoice_postfix?: string | null
          invoice_prefix?: string | null
          invoice_type?: string | null
          lr_no?: string | null
          notes?: string | null
          payment_method?: string | null
          payment_status?: string | null
          place_of_supply?: string | null
          po_date?: string | null
          po_no?: string | null
          reverse_charge?: boolean | null
          round_off?: number | null
          ship_to_address?: string | null
          shop_id?: string
          subtotal?: number | null
          supplier_id?: string | null
          tax_amount?: number | null
          tcs_amount?: number | null
          terms_detail?: string | null
          terms_title?: string | null
          total_amount?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "purchases_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchases_supplier_id_fkey"
            columns: ["supplier_id"]
            isOneToOne: false
            referencedRelation: "suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      sale_items: {
        Row: {
          discount: number | null
          id: string
          product_id: string
          product_name: string
          quantity: number
          sale_id: string
          tax_amount: number | null
          total: number
          unit_price: number
        }
        Insert: {
          discount?: number | null
          id?: string
          product_id: string
          product_name: string
          quantity?: number
          sale_id: string
          tax_amount?: number | null
          total: number
          unit_price: number
        }
        Update: {
          discount?: number | null
          id?: string
          product_id?: string
          product_name?: string
          quantity?: number
          sale_id?: string
          tax_amount?: number | null
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
        ]
      }
      sales: {
        Row: {
          bank_name: string | null
          challan_date: string | null
          challan_no: string | null
          contact_person: string | null
          created_at: string
          customer_id: string | null
          delivery_mode: string | null
          discount_amount: number | null
          document_notes: string | null
          due_date: string | null
          eway_no: string | null
          id: string
          invoice_number: string | null
          invoice_postfix: string | null
          invoice_prefix: string | null
          invoice_type: string | null
          lr_no: string | null
          notes: string | null
          payment_method: string | null
          payment_status: string | null
          place_of_supply: string | null
          po_date: string | null
          po_no: string | null
          reverse_charge: boolean | null
          round_off: number | null
          ship_to_address: string | null
          shop_id: string
          subtotal: number
          tax_amount: number | null
          tcs_amount: number | null
          terms_detail: string | null
          terms_title: string | null
          total_amount: number
          user_id: string
        }
        Insert: {
          bank_name?: string | null
          challan_date?: string | null
          challan_no?: string | null
          contact_person?: string | null
          created_at?: string
          customer_id?: string | null
          delivery_mode?: string | null
          discount_amount?: number | null
          document_notes?: string | null
          due_date?: string | null
          eway_no?: string | null
          id?: string
          invoice_number?: string | null
          invoice_postfix?: string | null
          invoice_prefix?: string | null
          invoice_type?: string | null
          lr_no?: string | null
          notes?: string | null
          payment_method?: string | null
          payment_status?: string | null
          place_of_supply?: string | null
          po_date?: string | null
          po_no?: string | null
          reverse_charge?: boolean | null
          round_off?: number | null
          ship_to_address?: string | null
          shop_id: string
          subtotal?: number
          tax_amount?: number | null
          tcs_amount?: number | null
          terms_detail?: string | null
          terms_title?: string | null
          total_amount?: number
          user_id: string
        }
        Update: {
          bank_name?: string | null
          challan_date?: string | null
          challan_no?: string | null
          contact_person?: string | null
          created_at?: string
          customer_id?: string | null
          delivery_mode?: string | null
          discount_amount?: number | null
          document_notes?: string | null
          due_date?: string | null
          eway_no?: string | null
          id?: string
          invoice_number?: string | null
          invoice_postfix?: string | null
          invoice_prefix?: string | null
          invoice_type?: string | null
          lr_no?: string | null
          notes?: string | null
          payment_method?: string | null
          payment_status?: string | null
          place_of_supply?: string | null
          po_date?: string | null
          po_no?: string | null
          reverse_charge?: boolean | null
          round_off?: number | null
          ship_to_address?: string | null
          shop_id?: string
          subtotal?: number
          tax_amount?: number | null
          tcs_amount?: number | null
          terms_detail?: string | null
          terms_title?: string | null
          total_amount?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_return_items: {
        Row: {
          id: string
          product_id: string
          product_name: string
          quantity: number
          return_id: string
          sale_item_id: string | null
          tax_amount: number | null
          total: number
          unit_price: number
        }
        Insert: {
          id?: string
          product_id: string
          product_name: string
          quantity?: number
          return_id: string
          sale_item_id?: string | null
          tax_amount?: number | null
          total: number
          unit_price: number
        }
        Update: {
          id?: string
          product_id?: string
          product_name?: string
          quantity?: number
          return_id?: string
          sale_item_id?: string | null
          tax_amount?: number | null
          total?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_return_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_return_items_return_id_fkey"
            columns: ["return_id"]
            isOneToOne: false
            referencedRelation: "sales_returns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_return_items_sale_item_id_fkey"
            columns: ["sale_item_id"]
            isOneToOne: false
            referencedRelation: "sale_items"
            referencedColumns: ["id"]
          },
        ]
      }
      sales_returns: {
        Row: {
          created_at: string
          credit_note_number: string | null
          customer_id: string | null
          id: string
          notes: string | null
          reason: string | null
          refund_method: string
          return_date: string
          sale_id: string
          shop_id: string
          subtotal: number
          tax_amount: number | null
          total_amount: number
          user_id: string
        }
        Insert: {
          created_at?: string
          credit_note_number?: string | null
          customer_id?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          refund_method?: string
          return_date?: string
          sale_id: string
          shop_id: string
          subtotal?: number
          tax_amount?: number | null
          total_amount?: number
          user_id: string
        }
        Update: {
          created_at?: string
          credit_note_number?: string | null
          customer_id?: string | null
          id?: string
          notes?: string | null
          reason?: string | null
          refund_method?: string
          return_date?: string
          sale_id?: string
          shop_id?: string
          subtotal?: number
          tax_amount?: number | null
          total_amount?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_returns_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_returns_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_returns_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      shops: {
        Row: {
          address: string | null
          banner_url: string | null
          business_hours: Json | null
          created_at: string
          created_by: string
          email: string | null
          gst_number: string | null
          id: string
          invoice_settings: Json
          language: string | null
          logo_url: string | null
          name: string
          pan_number: string | null
          phone: string | null
          shop_type: string
          state: string | null
          updated_at: string
          upi_id: string | null
        }
        Insert: {
          address?: string | null
          banner_url?: string | null
          business_hours?: Json | null
          created_at?: string
          created_by?: string
          email?: string | null
          gst_number?: string | null
          id?: string
          invoice_settings?: Json
          language?: string | null
          logo_url?: string | null
          name: string
          pan_number?: string | null
          phone?: string | null
          shop_type?: string
          state?: string | null
          updated_at?: string
          upi_id?: string | null
        }
        Update: {
          address?: string | null
          banner_url?: string | null
          business_hours?: Json | null
          created_at?: string
          created_by?: string
          email?: string | null
          gst_number?: string | null
          id?: string
          invoice_settings?: Json
          language?: string | null
          logo_url?: string | null
          name?: string
          pan_number?: string | null
          phone?: string | null
          shop_type?: string
          state?: string | null
          updated_at?: string
          upi_id?: string | null
        }
        Relationships: []
      }
      subscriptions: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          is_trial: boolean
          plan: string
          shop_id: string
          started_at: string
          status: string | null
          trial_started_at: string | null
        }
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_trial?: boolean
          plan?: string
          shop_id: string
          started_at?: string
          status?: string | null
          trial_started_at?: string | null
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          is_trial?: boolean
          plan?: string
          shop_id?: string
          started_at?: string
          status?: string | null
          trial_started_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subscriptions_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      suppliers: {
        Row: {
          address: string | null
          created_at: string
          email: string | null
          gst_number: string | null
          id: string
          name: string
          notes: string | null
          outstanding_balance: number | null
          phone: string | null
          shop_id: string
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          email?: string | null
          gst_number?: string | null
          id?: string
          name: string
          notes?: string | null
          outstanding_balance?: number | null
          phone?: string | null
          shop_id: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          email?: string | null
          gst_number?: string | null
          id?: string
          name?: string
          notes?: string | null
          outstanding_balance?: number | null
          phone?: string | null
          shop_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "suppliers_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          shop_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          shop_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          shop_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_shop_id_fkey"
            columns: ["shop_id"]
            isOneToOne: false
            referencedRelation: "shops"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      adjust_product_stock: {
        Args: { _delta: number; _product_id: string; _shop_id: string }
        Returns: number
      }
      check_subscription_limit: {
        Args: { _feature_key: string; _shop_id: string }
        Returns: Json
      }
      collect_customer_payment: {
        Args: {
          _amount: number
          _customer_id: string
          _notes?: string
          _payment_method?: string
          _shop_id: string
          _user_id: string
        }
        Returns: Json
      }
      collect_supplier_payment: {
        Args: {
          _amount: number
          _notes?: string
          _payment_method?: string
          _shop_id: string
          _supplier_id: string
          _user_id: string
        }
        Returns: Json
      }
      get_user_shop_ids: { Args: { _user_id: string }; Returns: string[] }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _shop_id: string
          _user_id: string
        }
        Returns: boolean
      }
      is_owner_or_manager: {
        Args: { _shop_id: string; _user_id: string }
        Returns: boolean
      }
      is_shop_member: {
        Args: { _shop_id: string; _user_id: string }
        Returns: boolean
      }
      is_shop_owner: {
        Args: { _shop_id: string; _user_id: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "owner" | "manager" | "staff"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["owner", "manager", "staff"],
    },
  },
} as const
