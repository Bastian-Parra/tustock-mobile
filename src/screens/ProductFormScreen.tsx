import React, { useState, useEffect } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet,
  ScrollView, ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform,
} from 'react-native'
import { RouteProp, useRoute, useNavigation } from '@react-navigation/native'
import { Ionicons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { colors, spacing, fontSize, borderRadius } from '../lib/theme'
import { Product, Category } from '../types'
import Toast from 'react-native-toast-message'

type RouteType = RouteProp<{ ProductForm: { product?: Product; barcode?: string } }, 'ProductForm'>

export default function ProductFormScreen() {
  const navigation = useNavigation()
  const route = useRoute<RouteType>()
  const { tenant } = useAuthStore()
  const editProduct = route.params?.product
  const initialBarcode = route.params?.barcode

  const [name, setName] = useState(editProduct?.name || '')
  const [description, setDescription] = useState(editProduct?.description || '')
  const [sku, setSku] = useState(editProduct?.sku || '')
  const [barcode, setBarcode] = useState(initialBarcode || editProduct?.barcode || '')
  const [price, setPrice] = useState(editProduct?.price?.toString() || '')
  const [cost, setCost] = useState(editProduct?.cost?.toString() || '')
  const [stock, setStock] = useState(editProduct?.stock?.toString() || '0')
  const [minStock, setMinStock] = useState(editProduct?.min_stock?.toString() || '5')
  const [categoryId, setCategoryId] = useState(editProduct?.category_id || '')
  const [imageUrl, setImageUrl] = useState(editProduct?.image_url || '')
  const [isActive, setIsActive] = useState(editProduct?.is_active ?? true)
  const [categories, setCategories] = useState<Category[]>([])
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const fetchCategories = async () => {
      if (!tenant?.id) return
      const { data } = await supabase
        .from('categories')
        .select('id, name, is_active')
        .eq('tenant_id', tenant.id)
        .eq('is_active', true)
        .order('name')
      if (data) setCategories(data as unknown as Category[])
    }
    fetchCategories()
  }, [tenant?.id])

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    })

    if (!result.canceled && result.assets[0]) {
      const uri = result.assets[0].uri
      const ext = uri.split('.').pop() || 'jpg'
      const fileName = `${tenant?.id}/${Date.now()}.${ext}`

      const response = await fetch(uri)
      const blob = await response.blob()

      const { error } = await supabase.storage
        .from('product-images')
        .upload(fileName, blob, { contentType: `image/${ext}` })

      if (!error) {
        const { data: urlData } = supabase.storage
          .from('product-images')
          .getPublicUrl(fileName)
        setImageUrl(urlData.publicUrl)
      } else {
        Toast.show({ type: 'error', text1: 'Error al subir imagen' })
      }
    }
  }

  const handleSave = async () => {
    if (!tenant?.id) return
    if (!name.trim() || !sku.trim() || !price.trim()) {
      Toast.show({ type: 'error', text1: 'Nombre, SKU y precio son requeridos' })
      return
    }

    setSaving(true)

    const productData = {
      tenant_id: tenant.id,
      name: name.trim(),
      description: description.trim() || null,
      sku: sku.trim(),
      barcode: barcode.trim() || null,
      price: parseFloat(price),
      cost: cost ? parseFloat(cost) : null,
      stock: parseInt(stock) || 0,
      min_stock: parseInt(minStock) || 5,
      category_id: categoryId || null,
      image_url: imageUrl || null,
      is_active: isActive,
    }

    let error
    if (editProduct) {
      const res = await supabase
        .from('products')
        .update(productData)
        .eq('id', editProduct.id)
      error = res.error
    } else {
      const res = await supabase
        .from('products')
        .insert(productData)
      error = res.error
    }

    setSaving(false)

    if (error) {
      Toast.show({ type: 'error', text1: 'Error al guardar', text2: error.message })
      return
    }

    Toast.show({ type: 'success', text1: editProduct ? 'Producto actualizado' : 'Producto creado' })
    navigation.goBack()
  }

  const handleDelete = () => {
    Alert.alert(
      'Eliminar Producto',
      `¿Estás seguro de eliminar "${name}"? Esta acción no se puede deshacer.`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            if (!editProduct) return
            setDeleting(true)
            const { error } = await supabase
              .from('products')
              .delete()
              .eq('id', editProduct.id)
            setDeleting(false)

            if (error) {
              Toast.show({ type: 'error', text1: 'Error al eliminar', text2: error.message })
              return
            }
            Toast.show({ type: 'success', text1: 'Producto eliminado' })
            navigation.goBack()
          },
        },
      ]
    )
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        {/* Image */}
        <TouchableOpacity style={styles.imagePicker} onPress={pickImage}>
          {imageUrl ? (
            <Image source={{ uri: imageUrl }} style={styles.image} />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Ionicons name="camera-outline" size={32} color={colors.gray[400]} />
              <Text style={styles.imageText}>Agregar Imagen</Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Form Fields */}
        <View style={styles.field}>
          <Text style={styles.label}>Nombre *</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Nombre del producto" placeholderTextColor={colors.gray[400]} />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Descripción</Text>
          <TextInput style={[styles.input, styles.textArea]} value={description} onChangeText={setDescription} placeholder="Descripción" placeholderTextColor={colors.gray[400]} multiline numberOfLines={3} textAlignVertical="top" />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>SKU *</Text>
          <TextInput style={styles.input} value={sku} onChangeText={setSku} placeholder="SKU-001" placeholderTextColor={colors.gray[400]} autoCapitalize="characters" />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Código de Barras</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={barcode}
              onChangeText={setBarcode}
              placeholder="Escanear o ingresar código"
              placeholderTextColor={colors.gray[400]}
            />
            <TouchableOpacity
              style={{
                backgroundColor: colors.gray[700], borderRadius: borderRadius.md,
                width: 48, alignItems: 'center', justifyContent: 'center',
              }}
              onPress={() => (navigation as any).navigate('BarcodeScanner', {
                mode: 'assign',
                productId: editProduct?.id,
              })}
            >
              <Ionicons name="barcode-outline" size={24} color={colors.white} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>Precio *</Text>
            <TextInput style={styles.input} value={price} onChangeText={setPrice} placeholder="0" placeholderTextColor={colors.gray[400]} keyboardType="numeric" />
          </View>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>Costo</Text>
            <TextInput style={styles.input} value={cost} onChangeText={setCost} placeholder="0" placeholderTextColor={colors.gray[400]} keyboardType="numeric" />
          </View>
        </View>

        <View style={styles.row}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>Stock</Text>
            <TextInput style={styles.input} value={stock} onChangeText={setStock} placeholder="0" placeholderTextColor={colors.gray[400]} keyboardType="numeric" />
          </View>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>Stock Mínimo</Text>
            <TextInput style={styles.input} value={minStock} onChangeText={setMinStock} placeholder="5" placeholderTextColor={colors.gray[400]} keyboardType="numeric" />
          </View>
        </View>

        {/* Category Selector */}
        <View style={styles.field}>
          <Text style={styles.label}>Categoría</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
            <TouchableOpacity
              style={[styles.categoryChip, !categoryId && styles.categoryChipActive]}
              onPress={() => setCategoryId('')}
            >
              <Text style={[styles.categoryChipText, !categoryId && styles.categoryChipTextActive]}>Sin categoría</Text>
            </TouchableOpacity>
            {categories.map(cat => (
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryChip, categoryId === cat.id && styles.categoryChipActive]}
                onPress={() => setCategoryId(cat.id)}
              >
                <Text style={[styles.categoryChipText, categoryId === cat.id && styles.categoryChipTextActive]}>{cat.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Active Toggle */}
        <TouchableOpacity style={styles.toggleRow} onPress={() => setIsActive(!isActive)}>
          <Text style={styles.toggleLabel}>Producto activo</Text>
          <Ionicons
            name={isActive ? 'toggle' : 'toggle-outline'}
            size={36}
            color={isActive ? colors.success : colors.gray[400]}
          />
        </TouchableOpacity>

        {/* Save Button */}
        <TouchableOpacity
          style={[styles.saveBtn, saving && { opacity: 0.6 }]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <>
              <Ionicons name="checkmark" size={20} color={colors.white} />
              <Text style={styles.saveBtnText}>{editProduct ? 'Actualizar' : 'Crear Producto'}</Text>
            </>
          )}
        </TouchableOpacity>

        {/* Delete Button */}
        {editProduct && (
          <TouchableOpacity
            style={[styles.deleteBtn, deleting && { opacity: 0.6 }]}
            onPress={handleDelete}
            disabled={deleting}
          >
            {deleting ? (
              <ActivityIndicator color={colors.danger} />
            ) : (
              <>
                <Ionicons name="trash-outline" size={20} color={colors.danger} />
                <Text style={styles.deleteBtnText}>Eliminar Producto</Text>
              </>
            )}
          </TouchableOpacity>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.gray[50] },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl * 2 },
  imagePicker: { alignItems: 'center', marginBottom: spacing.xl },
  image: { width: 120, height: 120, borderRadius: borderRadius.lg },
  imagePlaceholder: {
    width: 120, height: 120, borderRadius: borderRadius.lg,
    backgroundColor: colors.gray[100], borderWidth: 2, borderColor: colors.gray[200],
    borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center',
  },
  imageText: { fontSize: fontSize.xs, color: colors.gray[400], marginTop: 4 },
  field: { marginBottom: spacing.lg },
  label: { fontSize: fontSize.sm, fontWeight: '600', color: colors.gray[700], marginBottom: spacing.xs },
  input: {
    backgroundColor: colors.white, borderWidth: 1, borderColor: colors.gray[200],
    borderRadius: borderRadius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md,
    fontSize: fontSize.lg, color: colors.gray[900],
  },
  textArea: { height: 80 },
  row: { flexDirection: 'row', gap: spacing.md },
  categoryScroll: { marginTop: spacing.xs },
  categoryChip: {
    paddingHorizontal: spacing.md, paddingVertical: spacing.sm,
    borderRadius: borderRadius.full, backgroundColor: colors.gray[100],
    marginRight: spacing.sm,
  },
  categoryChipActive: { backgroundColor: colors.primary },
  categoryChipText: { fontSize: fontSize.sm, fontWeight: '600', color: colors.gray[600] },
  categoryChipTextActive: { color: colors.white },
  toggleRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: colors.white, borderRadius: borderRadius.md, padding: spacing.lg,
    borderWidth: 1, borderColor: colors.gray[200], marginBottom: spacing.xl,
  },
  toggleLabel: { fontSize: fontSize.lg, color: colors.gray[700], fontWeight: '500' },
  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    backgroundColor: colors.primary, paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg, marginBottom: spacing.md,
  },
  saveBtnText: { fontSize: fontSize.lg, fontWeight: '700', color: colors.white },
  deleteBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    backgroundColor: colors.white, paddingVertical: spacing.lg,
    borderRadius: borderRadius.lg, borderWidth: 1, borderColor: colors.dangerLight,
  },
  deleteBtnText: { fontSize: fontSize.lg, fontWeight: '600', color: colors.danger },
})
