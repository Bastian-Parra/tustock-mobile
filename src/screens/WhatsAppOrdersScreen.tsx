import React, { useState, useEffect, useCallback } from 'react'
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { colors, spacing, fontSize, borderRadius } from '../lib/theme'
import { formatCurrency, formatDateTime } from '../lib/utils'
import { WhatsAppOrder } from '../types'
import Toast from 'react-native-toast-message'

export default function WhatsAppOrdersScreen() {
  const { tenant } = useAuthStore()
  const [orders, setOrders] = useState<WhatsAppOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [filter, setFilter] = useState<string>('all')

  const fetchOrders = useCallback(async () => {
    if (!tenant?.id) return

    const { data } = await supabase
      .from('whatsapp_orders')
      .select('*')
      .eq('tenant_id', tenant.id)
      .order('created_at', { ascending: false })

    if (data) setOrders(data as unknown as WhatsAppOrder[])
    setLoading(false)
  }, [tenant?.id])

  useEffect(() => { fetchOrders() }, [fetchOrders])

  // Realtime subscription
  useEffect(() => {
    if (!tenant?.id) return

    const channel = supabase
      .channel('admin-wa-orders')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'whatsapp_orders',
        filter: `tenant_id=eq.${tenant.id}`,
      }, (payload) => {
        if (payload.eventType === 'INSERT') {
          fetchOrders()
          Toast.show({ type: 'success', text1: 'Nuevo pedido WhatsApp', text2: (payload.new as any).customer_name || '' })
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
      .from('whatsapp_orders')
      .update({ status })
      .eq('id', orderId)

    if (error) {
      Toast.show({ type: 'error', text1: 'Error al actualizar' })
      return
    }

    setOrders(prev => prev.map(o =>
      o.id === orderId ? { ...o, status: status as WhatsAppOrder['status'] } : o
    ))
    Toast.show({ type: 'success', text1: 'Estado actualizado' })
  }

  const filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter)

  const statusConfig: Record<string, { color: string; bg: string; label: string }> = {
    new: { color: colors.warning, bg: colors.warningLight, label: 'Nuevo' },
    confirmed: { color: colors.primary, bg: colors.primaryLight, label: 'Confirmado' },
    processing: { color: '#7c3aed', bg: '#ede9fe', label: 'Procesando' },
    completed: { color: colors.success, bg: colors.successLight, label: 'Completado' },
    cancelled: { color: colors.danger, bg: colors.dangerLight, label: 'Cancelado' },
  }

  const renderOrder = ({ item }: { item: WhatsAppOrder }) => {
    const status = statusConfig[item.status] || statusConfig.new

    return (
      <View style={styles.orderCard}>
        <View style={styles.orderHeader}>
          <View style={styles.customerRow}>
            <View style={styles.waIcon}>
              <Ionicons name="logo-whatsapp" size={18} color={colors.whatsapp} />
            </View>
            <View>
              <Text style={styles.customerName}>{item.customer_name || 'Sin nombre'}</Text>
              <Text style={styles.customerPhone}>{item.customer_phone}</Text>
            </View>
          </View>
          <View style={[styles.badge, { backgroundColor: status.bg }]}>
            <Text style={[styles.badgeText, { color: status.color }]}>{status.label}</Text>
          </View>
        </View>

        {/* Message */}
        {item.message && (
          <View style={styles.messageBox}>
            <Text style={styles.messageText} numberOfLines={3}>"{item.message}"</Text>
          </View>
        )}

        {/* Items */}
        {item.items && item.items.length > 0 && (
          <View style={styles.itemsList}>
            {item.items.slice(0, 4).map((it, i) => (
              <Text key={i} style={styles.itemText}>
                • {it.product_name} x{it.quantity}
              </Text>
            ))}
            {item.items.length > 4 && (
              <Text style={styles.moreText}>+{item.items.length - 4} más</Text>
            )}
          </View>
        )}

        <View style={styles.orderFooter}>
          <Text style={styles.dateText}>{formatDateTime(item.created_at)}</Text>
          {item.total && <Text style={styles.totalText}>{formatCurrency(item.total)}</Text>}
        </View>

        {/* Actions */}
        {item.status === 'new' && (
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.actionBtn, { backgroundColor: colors.primaryLight, flex: 1 }]}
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
            style={[styles.actionBtn, { backgroundColor: '#ede9fe', marginTop: spacing.sm }]}
            onPress={() => updateStatus(item.id, 'processing')}
          >
            <Ionicons name="sync-outline" size={16} color="#7c3aed" />
            <Text style={[styles.actionText, { color: '#7c3aed' }]}>Procesar</Text>
          </TouchableOpacity>
        )}
        {item.status === 'processing' && (
          <TouchableOpacity
            style={[styles.actionBtn, { backgroundColor: colors.successLight, marginTop: spacing.sm }]}
            onPress={() => updateStatus(item.id, 'completed')}
          >
            <Ionicons name="checkmark-circle-outline" size={16} color={colors.success} />
            <Text style={[styles.actionText, { color: colors.success }]}>Completar</Text>
          </TouchableOpacity>
        )}
      </View>
    )
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={colors.whatsapp} /></View>
  }

  const newCount = orders.filter(o => o.status === 'new').length

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>WhatsApp</Text>
          <Text style={styles.subtitle}>{orders.length} pedidos · {newCount} nuevos</Text>
        </View>
      </View>

      {/* Filters */}
      <View style={styles.filtersRow}>
        {[
          { key: 'all', label: 'Todos' },
          { key: 'new', label: 'Nuevos' },
          { key: 'confirmed', label: 'Confirmados' },
          { key: 'processing', label: 'Procesando' },
        ].map(f => (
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.whatsapp} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="logo-whatsapp" size={48} color={colors.gray[300]} />
            <Text style={styles.emptyText}>Sin pedidos WhatsApp</Text>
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
  filterChipActive: { backgroundColor: colors.whatsapp },
  filterText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.gray[600] },
  filterTextActive: { color: colors.white },
  list: { padding: spacing.lg },
  orderCard: {
    backgroundColor: colors.white, borderRadius: borderRadius.lg, padding: spacing.lg,
    marginBottom: spacing.md, borderWidth: 1, borderColor: colors.gray[100],
  },
  orderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  customerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  waIcon: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: '#dcfce7', alignItems: 'center', justifyContent: 'center',
  },
  customerName: { fontSize: fontSize.md, fontWeight: '700', color: colors.gray[900] },
  customerPhone: { fontSize: fontSize.sm, color: colors.gray[500] },
  badge: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: borderRadius.full },
  badgeText: { fontSize: fontSize.xs, fontWeight: '700' },
  messageBox: {
    backgroundColor: colors.gray[50], borderRadius: borderRadius.sm,
    padding: spacing.md, marginTop: spacing.md,
  },
  messageText: { fontSize: fontSize.sm, color: colors.gray[600], fontStyle: 'italic' },
  itemsList: { marginTop: spacing.md },
  itemText: { fontSize: fontSize.sm, color: colors.gray[600], lineHeight: 20 },
  moreText: { fontSize: fontSize.xs, color: colors.gray[400], marginTop: 2 },
  orderFooter: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.md,
  },
  dateText: { fontSize: fontSize.xs, color: colors.gray[400] },
  totalText: { fontSize: fontSize.lg, fontWeight: '800', color: colors.primary },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4,
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: borderRadius.md,
  },
  actionText: { fontSize: fontSize.sm, fontWeight: '600' },
  empty: { alignItems: 'center', marginTop: 60 },
  emptyText: { fontSize: fontSize.md, color: colors.gray[400], marginTop: spacing.md },
})
