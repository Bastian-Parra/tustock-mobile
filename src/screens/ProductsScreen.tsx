import React, { useState, useEffect, useCallback } from 'react'
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  RefreshControl, ActivityIndicator, Image, TextInput,
} from 'react-native'
import { useNavigation } from '@react-navigation/native'
import { useFocusEffect } from '@react-navigation/native'
import { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { colors, spacing, fontSize, borderRadius } from '../lib/theme'
import { formatCurrency } from '../lib/utils'
import { Product } from '../types'

type Nav = NativeStackNavigationProp<any>

export default function ProductsScreen() {
  const navigation = useNavigation<Nav>()
  const { tenant } = useAuthStore()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')

  const fetchProducts = useCallback(async () => {
    if (!tenant?.id) return

    const { data } = await supabase
      .from('products')
      .select('*')
      .eq('tenant_id', tenant.id)
      .order('name')

    if (data) setProducts(data as unknown as Product[])
    setLoading(false)
  }, [tenant?.id])

  useFocusEffect(useCallback(() => { fetchProducts() }, [fetchProducts]))

  // Realtime subscription
  useEffect(() => {
    if (!tenant?.id) return

    const channel = supabase
      .channel('admin-products')
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'products',
        filter: `tenant_id=eq.${tenant.id}`,
      }, () => { fetchProducts() })
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [tenant?.id])

  const onRefresh = async () => {
    setRefreshing(true)
    await fetchProducts()
    setRefreshing(false)
  }

  const toggleActive = async (product: Product) => {
    const { error } = await supabase
      .from('products')
      .update({ is_active: !product.is_active })
      .eq('id', product.id)

    if (!error) {
      setProducts(prev => prev.map(p =>
        p.id === product.id ? { ...p, is_active: !p.is_active } : p
      ))
    }
  }

  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.sku.toLowerCase().includes(search.toLowerCase()) ||
    (p.barcode && p.barcode.toLowerCase().includes(search.toLowerCase()))
  )

  const activeCount = products.filter(p => p.is_active).length
  const lowStockCount = products.filter(p => p.is_active && p.stock < p.min_stock).length

  const renderProduct = ({ item }: { item: Product }) => {
    const isLowStock = item.stock < item.min_stock

    return (
      <TouchableOpacity
        style={[styles.productCard, !item.is_active && styles.productInactive]}
        onPress={() => navigation.navigate('ProductForm', { product: item })}
        activeOpacity={0.7}
      >
        <View style={styles.productLeft}>
          {item.image_url ? (
            <Image source={{ uri: item.image_url }} style={styles.productImage} />
          ) : (
            <View style={styles.productImagePlaceholder}>
              <Ionicons name="cube-outline" size={22} color={colors.gray[300]} />
            </View>
          )}
        </View>
        <View style={styles.productInfo}>
          <Text style={styles.productName} numberOfLines={1}>{item.name}</Text>
          <Text style={styles.productSku}>{item.sku}</Text>
          <View style={styles.productMeta}>
            <Text style={styles.productPrice}>{formatCurrency(item.price)}</Text>
            <View style={[styles.stockBadge, isLowStock ? styles.stockLow : styles.stockOk]}>
              <Text style={[styles.stockText, { color: isLowStock ? colors.danger : colors.success }]}>
                Stock: {item.stock}
              </Text>
            </View>
          </View>
        </View>
        <TouchableOpacity
          style={styles.toggleBtn}
          onPress={() => toggleActive(item)}
        >
          <Ionicons
            name={item.is_active ? 'eye' : 'eye-off'}
            size={20}
            color={item.is_active ? colors.success : colors.gray[400]}
          />
        </TouchableOpacity>
      </TouchableOpacity>
    )
  }

  if (loading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.title}>Productos</Text>
            <Text style={styles.subtitle}>
              {activeCount} activos · {lowStockCount} stock bajo
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TouchableOpacity
              style={[styles.addBtn, { backgroundColor: colors.gray[700] }]}
              onPress={() => (navigation as any).navigate('BarcodeScanner', { mode: 'search' })}
            >
              <Ionicons name="barcode-outline" size={22} color={colors.white} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.addBtn}
              onPress={() => navigation.navigate('ProductForm', {})}
            >
              <Ionicons name="add" size={22} color={colors.white} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {/* Search */}
      <View style={styles.searchBar}>
        <Ionicons name="search" size={18} color={colors.gray[400]} />
        <TextInput
          style={styles.searchInput}
          placeholder="Buscar por nombre o SKU..."
          placeholderTextColor={colors.gray[400]}
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')}>
            <Ionicons name="close-circle" size={18} color={colors.gray[400]} />
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={item => item.id}
        renderItem={renderProduct}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="cube-outline" size={48} color={colors.gray[300]} />
            <Text style={styles.emptyText}>Sin productos</Text>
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
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.gray[900] },
  subtitle: { fontSize: fontSize.sm, color: colors.gray[500], marginTop: 2 },
  addBtn: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white,
    marginHorizontal: spacing.lg, marginTop: spacing.md,
    paddingHorizontal: spacing.md, borderRadius: borderRadius.md,
    height: 42, borderWidth: 1, borderColor: colors.gray[200],
  },
  searchInput: { flex: 1, marginLeft: spacing.sm, fontSize: fontSize.md, color: colors.gray[900] },
  list: { padding: spacing.lg },
  productCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white,
    borderRadius: borderRadius.lg, padding: spacing.md, marginBottom: spacing.sm,
    borderWidth: 1, borderColor: colors.gray[100],
  },
  productInactive: { opacity: 0.5 },
  productLeft: { marginRight: spacing.md },
  productImage: { width: 52, height: 52, borderRadius: borderRadius.md },
  productImagePlaceholder: {
    width: 52, height: 52, borderRadius: borderRadius.md,
    backgroundColor: colors.gray[100], alignItems: 'center', justifyContent: 'center',
  },
  productInfo: { flex: 1 },
  productName: { fontSize: fontSize.md, fontWeight: '600', color: colors.gray[900] },
  productSku: { fontSize: fontSize.xs, color: colors.gray[400], marginTop: 1 },
  productMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  productPrice: { fontSize: fontSize.md, fontWeight: '700', color: colors.primary },
  stockBadge: { paddingHorizontal: spacing.sm, paddingVertical: 1, borderRadius: borderRadius.sm },
  stockOk: { backgroundColor: colors.successLight },
  stockLow: { backgroundColor: colors.dangerLight },
  stockText: { fontSize: fontSize.xs, fontWeight: '600' },
  toggleBtn: { padding: spacing.sm },
  empty: { alignItems: 'center', marginTop: 60 },
  emptyText: { fontSize: fontSize.md, color: colors.gray[400], marginTop: spacing.md },
})
