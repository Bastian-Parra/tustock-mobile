import React from 'react'
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
} from 'react-native'
import { RouteProp, useRoute } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import { colors, spacing, fontSize, borderRadius } from '../lib/theme'
import { formatCurrency, formatDateTime } from '../lib/utils'
import { Order } from '../types'

type RouteType = RouteProp<{ OrderDetail: { order: Order } }, 'OrderDetail'>

export default function OrderDetailScreen() {
  const route = useRoute<RouteType>()
  const { order } = route.params

  const isWA = order.source === 'whatsapp'

  const statusConfig: Record<string, { color: string; bg: string; label: string }> = {
    pending: { color: colors.warning, bg: colors.warningLight, label: 'Pendiente' },
    confirmed: { color: colors.primary, bg: colors.primaryLight, label: 'Confirmado' },
    processing: { color: '#7c3aed', bg: '#ede9fe', label: 'Procesando' },
    completed: { color: colors.success, bg: colors.successLight, label: 'Completado' },
    cancelled: { color: colors.danger, bg: colors.dangerLight, label: 'Cancelado' },
  }

  const paymentConfig: Record<string, { color: string; bg: string; label: string }> = {
    pending: { color: colors.warning, bg: colors.warningLight, label: 'Pago Pendiente' },
    paid: { color: colors.success, bg: colors.successLight, label: 'Pagado' },
    refunded: { color: colors.danger, bg: colors.dangerLight, label: 'Reembolsado' },
  }

  const status = statusConfig[order.status] || statusConfig.pending
  const payment = paymentConfig[order.payment_status] || paymentConfig.pending

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header Card */}
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.sourceRow}>
            <Ionicons
              name={isWA ? 'logo-whatsapp' : 'globe-outline'}
              size={18}
              color={isWA ? colors.whatsapp : colors.primary}
            />
            <Text style={styles.orderNumber}>{order.order_number}</Text>
          </View>
          <View style={[styles.badge, { backgroundColor: status.bg }]}>
            <Text style={[styles.badgeText, { color: status.color }]}>{status.label}</Text>
          </View>
        </View>
        <View style={[styles.row, { marginTop: spacing.sm }]}>
          <Text style={styles.dateText}>{formatDateTime(order.created_at)}</Text>
          <View style={[styles.badge, { backgroundColor: payment.bg }]}>
            <Text style={[styles.badgeText, { color: payment.color }]}>{payment.label}</Text>
          </View>
        </View>
      </View>

      {/* Customer Info */}
      {order.notes && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Cliente</Text>
          {order.notes.split('|').map((part, i) => (
            <Text key={i} style={styles.infoText}>{part.trim()}</Text>
          ))}
        </View>
      )}

      {/* WhatsApp Data */}
      {order.whatsapp_data && (
        <View style={[styles.card, { borderColor: colors.whatsapp + '30' }]}>
          <View style={styles.sourceRow}>
            <Ionicons name="logo-whatsapp" size={16} color={colors.whatsapp} />
            <Text style={[styles.cardTitle, { marginBottom: 0 }]}>Datos WhatsApp</Text>
          </View>
          <Text style={styles.infoText}>
            {(order.whatsapp_data as any).sender_name} — {(order.whatsapp_data as any).phone}
          </Text>
        </View>
      )}

      {/* Items */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Productos</Text>
        {order.order_items?.map((item, i) => (
          <View key={i} style={styles.itemRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.itemName}>{item.product_name}</Text>
              <Text style={styles.itemQty}>{item.quantity} x {formatCurrency(item.price)}</Text>
            </View>
            <Text style={styles.itemTotal}>{formatCurrency(item.subtotal)}</Text>
          </View>
        ))}
      </View>

      {/* Totals */}
      <View style={styles.card}>
        <View style={styles.totalRow}>
          <Text style={styles.totalRowLabel}>Subtotal</Text>
          <Text style={styles.totalRowValue}>{formatCurrency(order.subtotal)}</Text>
        </View>
        {order.tax > 0 && (
          <View style={styles.totalRow}>
            <Text style={styles.totalRowLabel}>IVA</Text>
            <Text style={styles.totalRowValue}>{formatCurrency(order.tax)}</Text>
          </View>
        )}
        {order.discount > 0 && (
          <View style={styles.totalRow}>
            <Text style={styles.totalRowLabel}>Descuento</Text>
            <Text style={[styles.totalRowValue, { color: colors.danger }]}>-{formatCurrency(order.discount)}</Text>
          </View>
        )}
        <View style={[styles.totalRow, styles.grandTotal]}>
          <Text style={styles.grandTotalLabel}>Total</Text>
          <Text style={styles.grandTotalValue}>{formatCurrency(order.total)}</Text>
        </View>
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.gray[50] },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: {
    backgroundColor: colors.white, borderRadius: borderRadius.lg, padding: spacing.lg,
    marginBottom: spacing.md, borderWidth: 1, borderColor: colors.gray[100],
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  orderNumber: { fontSize: fontSize.xl, fontWeight: '800', color: colors.gray[900] },
  badge: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: borderRadius.full },
  badgeText: { fontSize: fontSize.xs, fontWeight: '700' },
  dateText: { fontSize: fontSize.sm, color: colors.gray[400] },
  cardTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.gray[900], marginBottom: spacing.md },
  infoText: { fontSize: fontSize.md, color: colors.gray[600], lineHeight: 22 },
  itemRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.gray[100],
  },
  itemName: { fontSize: fontSize.md, fontWeight: '600', color: colors.gray[900] },
  itemQty: { fontSize: fontSize.sm, color: colors.gray[500], marginTop: 2 },
  itemTotal: { fontSize: fontSize.md, fontWeight: '700', color: colors.gray[700] },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.xs },
  totalRowLabel: { fontSize: fontSize.md, color: colors.gray[500] },
  totalRowValue: { fontSize: fontSize.md, fontWeight: '600', color: colors.gray[700] },
  grandTotal: { borderTopWidth: 1, borderTopColor: colors.gray[200], paddingTop: spacing.md, marginTop: spacing.sm },
  grandTotalLabel: { fontSize: fontSize.xl, fontWeight: '700', color: colors.gray[900] },
  grandTotalValue: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.primary },
})
