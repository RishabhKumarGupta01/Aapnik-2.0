import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

type AppRole = Database['public']['Enums']['app_role'];

interface UserRole {
  id: string;
  shop_id: string;
  role: AppRole;
  shop?: {
    id: string;
    name: string;
    shop_type: string;
    address?: string | null;
    phone?: string | null;
    gst_number?: string | null;
    state?: string | null;
    logo_url?: string | null;
    email?: string | null;
    pan_number?: string | null;
    upi_id?: string | null;
  };
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  userRoles: UserRole[];
  currentShopId: string | null;
  currentRole: AppRole | null;
  setCurrentShopId: (shopId: string) => void;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  createShopAndAssignOwner: (shopName: string, shopType: string) => Promise<{ error: Error | null; shopId?: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRoles, setUserRoles] = useState<UserRole[]>([]);
  const [currentShopId, setCurrentShopId] = useState<string | null>(null);

  const fetchUserRoles = async (userId: string) => {
    const { data, error } = await supabase
      .from('user_roles')
      .select(`
        id,
        shop_id,
        role,
        shops:shop_id (
          id,
          name,
          shop_type,
          address,
          phone,
          gst_number,
          state,
          logo_url,
          email,
          pan_number,
          upi_id
        )
      `)
      .eq('user_id', userId);

    if (error) {
      console.error('Error fetching user roles:', error);
      return [];
    }

    const roles = (data || []).map((role: any) => ({
      id: role.id,
      shop_id: role.shop_id,
      role: role.role as AppRole,
      shop: role.shops ? {
        id: role.shops.id,
        name: role.shops.name,
        shop_type: role.shops.shop_type,
        address: role.shops.address,
        phone: role.shops.phone,
        gst_number: role.shops.gst_number,
        state: role.shops.state,
        logo_url: role.shops.logo_url,
        email: role.shops.email,
        pan_number: role.shops.pan_number,
        upi_id: role.shops.upi_id,
      } : undefined,
    }));

    return roles;
  };

  useEffect(() => {
    let isMounted = true;

    const initializeAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (!isMounted) return;
        
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          const roles = await fetchUserRoles(session.user.id);
          if (!isMounted) return;
          
          setUserRoles(roles);
          if (roles.length > 0) {
            setCurrentShopId(roles[0].shop_id);
          }
        }
        
        setLoading(false);
      } catch (error) {
        console.error('Auth initialization error:', error);
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    initializeAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!isMounted) return;
        
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          const roles = await fetchUserRoles(session.user.id);
          if (!isMounted) return;
          
          setUserRoles(roles);
          
          if (roles.length > 0 && !currentShopId) {
            setCurrentShopId(roles[0].shop_id);
          }
        } else {
          setUserRoles([]);
          setCurrentShopId(null);
        }
        
        setLoading(false);
      }
    );

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const currentRole = userRoles.find(r => r.shop_id === currentShopId)?.role ?? null;

  const signUp = async (email: string, password: string, fullName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: {
          full_name: fullName,
        },
      },
    });
    return { error };
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setUserRoles([]);
    setCurrentShopId(null);
  };

  const createShopAndAssignOwner = async (shopName: string, shopType: string) => {
    if (!user) {
      return { error: new Error('User not authenticated') };
    }

    // Create the shop
    const { data: shopData, error: shopError } = await supabase
      .from('shops')
      .insert({ name: shopName, shop_type: shopType })
      .select()
      .single();

    if (shopError) {
      return { error: shopError };
    }

    // Owner role is automatically assigned by database trigger on shop creation

    // Create default subscription
    await supabase
      .from('subscriptions')
      .insert({
        shop_id: shopData.id,
        plan: 'free',
        status: 'active',
      });

    // Refresh user roles
    const roles = await fetchUserRoles(user.id);
    setUserRoles(roles);
    setCurrentShopId(shopData.id);

    return { error: null, shopId: shopData.id };
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        userRoles,
        currentShopId,
        currentRole,
        setCurrentShopId,
        signUp,
        signIn,
        signOut,
        createShopAndAssignOwner,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
