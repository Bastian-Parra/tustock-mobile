import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { registerForPushNotifications } from '../lib/notifications'
import { Tenant, Profile } from '../types'

interface AuthState {
  user: Profile | null
  tenant: Tenant | null
  isLoading: boolean
  isAuthenticated: boolean
  login: (email: string, password: string) => Promise<{ error?: string }>
  logout: () => Promise<void>
  checkSession: () => Promise<void>
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  tenant: null,
  isLoading: true,
  isAuthenticated: false,

  login: async (email: string, password: string) => {
    const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (authError) return { error: authError.message }

    const userId = authData.user.id

    // Fetch profile
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    if (profileError || !profile) return { error: 'Perfil no encontrado' }

    // Fetch tenant
    const { data: tenant, error: tenantError } = await supabase
      .from('tenants')
      .select('*')
      .eq('id', profile.tenant_id)
      .single()

    if (tenantError || !tenant) return { error: 'Tenant no encontrado' }

    set({
      user: profile as unknown as Profile,
      tenant: tenant as unknown as Tenant,
      isAuthenticated: true,
      isLoading: false,
    })

    // Register push notifications
    registerForPushNotifications(userId, profile.tenant_id).catch((err) => {
      console.error('[Auth] Push registration failed:', err)
    })

    return {}
  },

  logout: async () => {
    await supabase.auth.signOut()
    set({ user: null, tenant: null, isAuthenticated: false })
  },

  checkSession: async () => {
    set({ isLoading: true })

    const { data: { session } } = await supabase.auth.getSession()

    if (!session?.user) {
      set({ isLoading: false, isAuthenticated: false })
      return
    }

    const userId = session.user.id

    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single()

    if (!profile) {
      set({ isLoading: false, isAuthenticated: false })
      return
    }

    const { data: tenant } = await supabase
      .from('tenants')
      .select('*')
      .eq('id', profile.tenant_id)
      .single()

    set({
      user: profile as unknown as Profile,
      tenant: tenant as unknown as Tenant,
      isAuthenticated: true,
      isLoading: false,
    })

    // Register push notifications
    registerForPushNotifications(userId, profile.tenant_id).catch((err) => {
      console.error('[Auth] Push registration failed on checkSession:', err)
    })
  },
}))
