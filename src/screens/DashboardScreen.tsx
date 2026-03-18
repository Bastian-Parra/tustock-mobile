import React, { useState, useEffect, useCallback } from 'react'
import {
  View, Text, ScrollView, StyleSheet, RefreshControl, TouchableOpacity,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { colors, spacing, fontSize, borderRadius } from '../lib/theme'
import { formatCurrency } from '../lib/utils'

interface Stats {
  pendingOrders: number
  todayOrders: number
  todayRevenue: number
  totalProducts: number
  lowStock: number
  whatsappPending: number
}

export default function DashboardScreen() {
  const { tenant, user } = useAuthStore()
  const [stats, setStats] = useState<Stats>({
    pendingOrders: 0, todayOrders: 0, todayRevenue: 0,
    totalProducts: 0, lowStock: 0, whatsappPending: 0,
  })
  const [refreshing, setRefreshing] = useState(false)

  const fetchStats = useCallback(async () => {
    if (!tenant?.id) return

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const todayISO = today.toISOString()

    const [ordersRes, todayOrdersRes, productsRes, lowStockRes, waRes] = await Promise.all([
      supabase.from('orders').select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenant.id).eq('status', 'pending'),
      supabase.from('orders').select('total')
        .eq('tenant_id', tenant.id).gte('created_at', todayISO),
      supabase.from('products').select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenant.id).eq('is_active', true),
      supabase.from('products').select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenant.id).eq('is_active', true).lt('stock', 5),
      supabase.from('whatsapp_orders').select('id', { count: 'exact', head: true })
        .eq('tenant_id', tenant.id).eq('status', 'new'),
    ])

    const todayData = todayOrdersRes.data || []
    const todayRevenue = todayData.reduce((sum: number, o: any) => sum + (o.total || 0), 0)

    setStats({
      pendingOrders: ordersRes.count || 0,
      todayOrders: todayData.length,
      todayRevenue,
      totalProducts: productsRes.count || 0,
      lowStock: lowStockRes.count || 0,
      whatsappPending: waRes.count || 0,
    })
  }, [tenant?.id])

  useEffect(() => { fetchStats() }, [fetchStats])

  // Realtime: refresh stats when orders change
  useEffect(() => {
    if (!tenant?.id) return

    const channel = supabase
      .channel('dashboard-stats')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `tenant_id=eq.${tenant.id}`,
      }, () => { fetchStats() })
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'whatsapp_orders',
        filter: `tenant_id=eq.${tenant.id}`,
      }, () => { fetchStats() })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [tenant?.id])

  const onRefresh = async () => {
    setRefreshing(true)
    await fetchStats()
    setRefreshing(false)
  }

  const statCards = [
    { icon: 'time-outline', label: 'Pendientes', value: stats.pendingOrders.toString(), color: colors.warning, bg: colors.warningLight },
    { icon: 'receipt-outline', label: 'Hoy', value: stats.todayOrders.toString(), color: colors.primary, bg: colors.primaryLight },
    { icon: 'cash-outline', label: 'Ingresos Hoy', value: formatCurrency(stats.todayRevenue), color: colors.success, bg: colors.successLight },
    { icon: 'cube-outline', label: 'Productos', value: stats.totalProducts.toString(), color: '#7c3aed', bg: '#ede9fe' },
    { icon: 'warning-outline', label: 'Stock Bajo', value: stats.lowStock.toString(), color: colors.danger, bg: colors.dangerLight },
    { icon: 'logo-whatsapp', label: 'WA Nuevos', value: stats.whatsappPending.toString(), color: colors.whatsapp, bg: '#dcfce7' },
  ]

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hola, {user?.full_name?.split(' ')[0] || 'Admin'}</Text>
          <Text style={styles.tenantName}>{tenant?.name}</Text>
        </View>
        <View style={styles.avatar}>
          <Ionicons name="person" size={22} color={colors.primary} />
        </View>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          {statCards.map((card, i) => (
            <View key={i} style={styles.statCard}>
              <View style={[styles.statIcon, { backgroundColor: card.bg }]}>
                <Ionicons name={card.icon as any} size={22} color={card.color} />
              </View>
              <Text style={styles.statValue}>{card.value}</Text>
              <Text style={styles.statLabel}>{card.label}</Text>
            </View>
          ))}
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Acciones Rápidas</Text>
        <View style={styles.actionsRow}>
          {[
            { icon: 'add-circle-outline', label: 'Nuevo Producto', color: colors.primary },
            { icon: 'receipt-outline', label: 'Ver Pedidos', color: colors.success },
            { icon: 'logo-whatsapp', label: 'WhatsApp', color: colors.whatsapp },
            { icon: 'bar-chart-outline', label: 'Reportes', color: '#7c3aed' },
          ].map((action, i) => (
            <TouchableOpacity key={i} style={styles.actionCard}>
              <View style={[styles.actionIcon, { backgroundColor: action.color + '15' }]}>
                <Ionicons name={action.icon as any} size={24} color={action.color} />
              </View>
              <Text style={styles.actionLabel}>{action.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.gray[50] },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 56,
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.lg,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray[100],
  },
  greeting: { fontSize: fontSize.md, color: colors.gray[500] },
  tenantName: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.gray[900], marginTop: 2 },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { padding: spacing.lg },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
  },
  statCard: {
    width: '48%',
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.gray[100],
  },
  statIcon: {
    width: 40,
    height: 40,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  statValue: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.gray[900] },
  statLabel: { fontSize: fontSize.sm, color: colors.gray[500], marginTop: 2 },
  sectionTitle: {
    fontSize: fontSize.xl,
    fontWeight: '700',
    color: colors.gray[900],
    marginTop: spacing.xxl,
    marginBottom: spacing.md,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  actionCard: {
    flex: 1,
    backgroundColor: colors.white,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.gray[100],
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  actionLabel: { fontSize: fontSize.xs, fontWeight: '600', color: colors.gray[600], textAlign: 'center' },
})
