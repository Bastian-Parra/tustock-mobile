import React, { useState, useEffect, useCallback } from 'react'
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { colors, spacing, fontSize, borderRadius } from '../lib/theme'
import { formatCurrency, formatDateTime } from '../lib/utils'
import { Order } from '../types'
import Toast from 'react-native-toast-message'
import { scheduleLocalNotification } from '../lib/notifications'

type Nav = NativeStackNavigationProp<any>

export default function OrdersScreen() {
  const navigation = useNavigation<Nav>()
  const { tenant } = useAuthStore()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [filter, setFilter] = useState<string>('all')

  const fetchOrders = useCallback(async () => {
    if (!tenant?.id) return

    const { data } = await supabase
      .from('orders')
      .select('*, order_items(id, product_name, quantity, price, subtotal)')
      .eq('tenant_id', tenant.id)
      .in('source', ['ecommerce', 'whatsapp'])
      .order('created_at', { ascending: false })
      .limit(100)

    if (data) setOrders(data as unknown as Order[])
    setLoading(false)
  }, [tenant?.id])

  useEffect(() => { fetchOrders() }, [fetchOrders])

  // Realtime subscription
  useEffect(() => {
    if (!tenant?.id) return

    const channel = supabase
      .channel('admin-orders')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'orders',
        filter: `tenant_id=eq.${tenant.id}`,
      }, (payload) => {
        if (payload.eventType === 'INSERT') {
          fetchOrders()
          const orderNum = (payload.new as any).order_number
          Toast.show({ type: 'success', text1: 'Nuevo pedido recibido', text2: orderNum })
          scheduleLocalNotification('Nuevo Pedido', `Pedido ${orderNum} recibido`)
        } else if (payload.eventType === 'UPDATE') {
          setOrders(prev => prev.map(o =>
            o.id === (payload.new as any).id ? { ...o, ...(payload.new as any) } : o
          ))
        }
      })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [tenant?.id])

  const onRefresh = async () => {
    setRefreshing(true)
    await fetchOrders()
    setRefreshing(false)
  }

  const updateStatus = async (orderId: string, status: string) => {
    const { error } = await supabase
      .from('orders')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', orderId)

    if (error) {
      Toast.show({ type: 'error', text1: 'Error al actualizar' })
      return
    }

    setOrders(prev => prev.map(o => o.id === orderId ? { ...o, status: status as Order['status'] } : o))
    Toast.show({ type: 'success', text1: 'Estado actualizado' })
  }

  const filtered = filter === 'all' ? orders : orders.filter(o => {
    if (filter === 'active') return ['pending', 'confirmed', 'processing'].includes(o.status)
    return o.status === filter
  })

  const statusConfig: Record<string, { color: string; bg: string; label: string }> = {
    pending: { color: colors.warning, bg: colors.warningLight, label: 'Pendiente' },
    confirmed: { color: colors.primary, bg: colors.primaryLight, label: 'Confirmado' },
    processing: { color: '#7c3aed', bg: '#ede9fe', label: 'Procesando' },
    completed: { color: colors.success, bg: colors.successLight, label: 'Completado' },
    cancelled: { color: colors.danger, bg: colors.dangerLight, label: 'Cancelado' },
  }

  const renderOrder = ({ item }: { item: Order }) => {
    const status = statusConfig[item.status] || statusConfig.pending
    const isWA = item.source === 'whatsapp'

    return (
      <TouchableOpacity
        style={styles.orderCard}
        onPress={() => navigation.navigate('OrderDetail', { order: item })}
        activeOpacity={0.7}
      >
        <View style={styles.orderHeader}>
          <View style={styles.orderLeft}>
            <Ionicons
              name={isWA ? 'logo-whatsapp' : 'globe-outline'}
              size={16}
              color={isWA ? colors.whatsapp : colors.primary}
            />
            <Text style={styles.orderNumber}>{item.order_number}</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: status.bg }]}>
            <Text style={[styles.badgeText, { color: status.color }]}>{status.label}</Text>
          </View>
        </View>

        {item.order_items && item.order_items.length > 0 && (
          <Text style={styles.itemsPreview} numberOfLines={1}>
            {item.order_items.map(oi => `${oi.quantity}x ${oi.product_name}`).join(', ')}
          </Text>
        )}

        <View style={styles.orderFooter}>
          <Text style={styles.orderDate}>{formatDateTime(item.created_at)}</Text>
          <Text style={styles.orderTotal}>{formatCurrency(item.total)}</Text>
        </View>

        {/* Quick Actions */}
        {item.status === 'pending' && (
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primaryLight }]}
              onPress={() => updateStatus(item.id, 'confirmed')}
            >
              <Ionicons name="checkmark" size={16} color={colors.primary} />
              <Text style={[styles.actionText, { color: colors.primary }]}>Confirmar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.dangerLight }]}
              onPress={() => updateStatus(item.id, 'cancelled')}
            >
              <Ionicons name="close" size={16} color={colors.danger} />
            </TouchableOpacity>
          </View>
        )}
        {item.status === 'confirmed' && (
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: '#ede9fe', alignSelf: 'flex-start', marginTop: spacing.sm }]}
            onPress={() => updateStatus(item.id, 'processing')}
          >
            <Ionicons name="sync-outline" size={16} color="#7c3aed" />
            <Text style={[styles.actionText, { color: '#7c3aed' }]}>Procesar</Text>
          </TouchableOpacity>
        )}
        {item.status === 'processing' && (
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.successLight, alignSelf: 'flex-start', marginTop: spacing.sm }]}
            onPress={() => updateStatus(item.id, 'completed')}
          >
            <Ionicons name="checkmark-circle-outline" size={16} color={colors.success} />
            <Text style={[styles.actionText, { color: colors.success }]}>Completar</Text>
          </TouchableOpacity>
        )}
      </TouchableOpacity>
    )
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
  }

  const filters = [
    { key: 'all', label: `Todos (${orders.length})` },
    { key: 'active', label: `Activos (${orders.filter(o => ['pending', 'confirmed', 'processing'].includes(o.status)).length})` },
    { key: 'completed', label: `Completados (${orders.filter(o => o.status === 'completed').length})` },
  ]

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Pedidos Online</Text>
        <Text style={styles.subtitle}>Web + WhatsApp</Text>
      </View>

      {/* Filters */}
      <View style={styles.filtersRow}>
        {filters.map(f => (
          <TouchableOpacity
            key={f.key}
            style={[styles.filterChip, filter === f.key && styles.filterChipActive]}
            onPress={() => setFilter(f.key)}
          >
            <Text style={[styles.filterText, filter === f.key && styles.filterTextActive]}>{f.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        renderItem={renderOrder}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="receipt-outline" size={48} color={colors.gray[300]} />
            <Text style={styles.emptyText}>Sin pedidos</Text>
          </View>
        }
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.gray[50] },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    paddingTop: 56, paddingHorizontal: spacing.xl, paddingBottom: spacing.md,
    backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.gray[100],
  },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.gray[900] },
  subtitle: { fontSize: fontSize.sm, color: colors.gray[500], marginTop: 2 },
  filtersRow: {
    flexDirection: 'row', paddingHorizontal: spacing.lg, paddingVertical: spacing.md,
    backgroundColor: colors.white, gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderRadius: borderRadius.full, backgroundColor: colors.gray[100],
  },
  filterChipActive: { backgroundColor: colors.primary },
  filterText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.gray[600] },
  filterTextActive: { color: colors.white },
  list: { padding: spacing.lg },
  orderCard: {
    backgroundColor: colors.white, borderRadius: borderRadius.lg, padding: spacing.lg,
    marginBottom: spacing.md, borderWidth: 1, borderColor: colors.gray[100],
  },
  orderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  orderLeft: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  orderNumber: { fontSize: fontSize.md, fontWeight: '700', color: colors.gray[900] },
  badge: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: borderRadius.full },
  badgeText: { fontSize: fontSize.xs, fontWeight: '700' },
  itemsPreview: { fontSize: fontSize.sm, color: colors.gray[500], marginTop: spacing.sm },
  orderFooter: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.md,
  },
  orderDate: { fontSize: fontSize.xs, color: colors.gray[400] },
  orderTotal: { fontSize: fontSize.lg, fontWeight: '800', color: colors.primary },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: borderRadius.md,
  },
  actionText: { fontSize: fontSize.sm, fontWeight: '600' },
  empty: { alignItems: 'center', marginTop: 60 },
  emptyText: { fontSize: fontSize.md, color: colors.gray[400], marginTop: spacing.md },
})
