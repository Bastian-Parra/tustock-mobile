import React, { useState } from 'react'
import { View, Text, StyleSheet, TouchableOpacity, Alert, TextInput } from 'react-native'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '../lib/theme'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import Toast from 'react-native-toast-message'

interface BarcodeScannerScreenProps {
  navigation: any
  route: any
}

export default function BarcodeScannerScreen({ navigation, route }: BarcodeScannerScreenProps) {
  const { tenant } = useAuthStore()
  const [permission, requestPermission] = useCameraPermissions()
  const [scanned, setScanned] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [showManual, setShowManual] = useState(false)
  const [searching, setSearching] = useState(false)

  const mode = route.params?.mode || 'search' // 'search' | 'assign'
  const productId = route.params?.productId // for 'assign' mode

  const handleBarCodeScanned = async ({ data }: { type: string; data: string }) => {
    if (scanned || searching) return
    setScanned(true)
    setSearching(true)

    try {
      if (mode === 'assign' && productId) {
        // Assign barcode to product
        const { error } = await supabase
          .from('products')
          .update({ barcode: data, updated_at: new Date().toISOString() })
          .eq('id', productId)

        if (error) throw error

        Toast.show({ type: 'success', text1: 'Código asignado', text2: `Código ${data} asignado al producto` })
        navigation.goBack()
        return
      }

      // Search mode: find product by barcode
      const { data: product, error } = await supabase
        .from('products')
        .select('id, name, sku, barcode, price, stock, is_active')
        .eq('tenant_id', tenant?.id)
        .eq('barcode', data)
        .eq('is_active', true)
        .maybeSingle()

      if (error) throw error

      if (product) {
        Toast.show({ type: 'success', text1: 'Producto encontrado', text2: product.name })
        // Navigate to product form for editing
        navigation.replace('ProductForm', { product })
      } else {
        Alert.alert(
          'Producto no encontrado',
          `No se encontró un producto con el código: ${data}`,
          [
            { text: 'Crear Producto', onPress: () => navigation.replace('ProductForm', { barcode: data }) },
            { text: 'Escanear otro', onPress: () => setScanned(false) },
            { text: 'Cancelar', onPress: () => navigation.goBack() },
          ]
        )
      }
    } catch (error) {
      console.error('Barcode scan error:', error)
      Toast.show({ type: 'error', text1: 'Error', text2: 'Error al buscar producto' })
      setScanned(false)
    } finally {
      setSearching(false)
    }
  }

  const handleManualSubmit = () => {
    if (manualCode.trim().length < 3) {
      Toast.show({ type: 'error', text1: 'Código muy corto', text2: 'Ingresa al menos 3 caracteres' })
      return
    }
    handleBarCodeScanned({ type: 'manual', data: manualCode.trim() })
  }

  if (!permission) {
    return (
      <View style={styles.centered}>
        <Text style={styles.messageText}>Solicitando permiso de cámara...</Text>
      </View>
    )
  }

  if (!permission.granted) {
    return (
      <View style={styles.centered}>
        <Ionicons name="camera-outline" size={64} color={colors.gray[400]} />
        <Text style={styles.messageText}>Permiso de cámara requerido</Text>
        <Text style={styles.subText}>Se necesita acceso a la cámara para escanear códigos de barras</Text>
        <TouchableOpacity style={styles.manualButton} onPress={requestPermission}>
          <Ionicons name="camera-outline" size={20} color={colors.white} />
          <Text style={styles.manualButtonText}>Permitir cámara</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.manualButton, { backgroundColor: colors.gray[600], marginTop: 12 }]} onPress={() => setShowManual(true)}>
          <Ionicons name="keypad-outline" size={20} color={colors.white} />
          <Text style={styles.manualButtonText}>Ingresar código manual</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <View style={styles.container}>
      {!showManual ? (
        <>
          <CameraView
            style={StyleSheet.absoluteFillObject}
            facing="back"
            barcodeScannerSettings={{
              barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'code93', 'itf14', 'codabar', 'qr'],
            }}
            onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
          />

          {/* Overlay */}
          <View style={styles.overlay}>
            {/* Top section */}
            <View style={styles.overlayTop}>
              <Text style={styles.title}>
                {mode === 'assign' ? 'Asignar Código de Barras' : 'Escanear Producto'}
              </Text>
              <Text style={styles.subtitle}>Apunta la cámara al código de barras</Text>
            </View>

            {/* Scan area */}
            <View style={styles.scanArea}>
              <View style={[styles.corner, styles.topLeft]} />
              <View style={[styles.corner, styles.topRight]} />
              <View style={[styles.corner, styles.bottomLeft]} />
              <View style={[styles.corner, styles.bottomRight]} />
            </View>

            {/* Bottom section */}
            <View style={styles.overlayBottom}>
              {scanned && searching && (
                <Text style={styles.searchingText}>Buscando producto...</Text>
              )}

              <View style={styles.actions}>
                {scanned && !searching && (
                  <TouchableOpacity
                    style={[styles.actionButton, { backgroundColor: colors.primary }]}
                    onPress={() => setScanned(false)}
                  >
                    <Ionicons name="scan-outline" size={20} color={colors.white} />
                    <Text style={styles.actionButtonText}>Escanear otro</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={[styles.actionButton, { backgroundColor: colors.gray[700] }]}
                  onPress={() => setShowManual(true)}
                >
                  <Ionicons name="keypad-outline" size={20} color={colors.white} />
                  <Text style={styles.actionButtonText}>Manual</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionButton, { backgroundColor: colors.gray[600] }]}
                  onPress={() => navigation.goBack()}
                >
                  <Ionicons name="close" size={20} color={colors.white} />
                  <Text style={styles.actionButtonText}>Cerrar</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </>
      ) : (
        <View style={styles.manualContainer}>
          <Text style={styles.manualTitle}>Ingresar Código Manual</Text>
          <TextInput
            style={styles.manualInput}
            placeholder="Código de barras / SKU"
            value={manualCode}
            onChangeText={setManualCode}
            autoFocus
            autoCapitalize="none"
            returnKeyType="search"
            onSubmitEditing={handleManualSubmit}
          />
          <View style={styles.manualActions}>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: colors.gray[500], flex: 1, marginRight: 8 }]}
              onPress={() => setShowManual(false)}
            >
              <Text style={styles.actionButtonText}>Cámara</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.actionButton, { backgroundColor: colors.primary, flex: 1 }]}
              onPress={handleManualSubmit}
              disabled={searching}
            >
              <Ionicons name="search" size={18} color={colors.white} />
              <Text style={styles.actionButtonText}>{searching ? 'Buscando...' : 'Buscar'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.white, padding: 20 },
  messageText: { fontSize: 18, fontWeight: '600', color: colors.gray[700], marginTop: 16, textAlign: 'center' },
  subText: { fontSize: 14, color: colors.gray[500], marginTop: 8, textAlign: 'center' },
  overlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'space-between' },
  overlayTop: { backgroundColor: 'rgba(0,0,0,0.6)', padding: 24, paddingTop: 60, alignItems: 'center' },
  overlayBottom: { backgroundColor: 'rgba(0,0,0,0.6)', padding: 24, paddingBottom: 40 },
  title: { color: '#fff', fontSize: 20, fontWeight: '700' },
  subtitle: { color: 'rgba(255,255,255,0.7)', fontSize: 14, marginTop: 4 },
  scanArea: {
    width: 260, height: 180, alignSelf: 'center',
    borderWidth: 0, position: 'relative',
  },
  corner: {
    position: 'absolute', width: 30, height: 30,
    borderColor: colors.primary, borderWidth: 3,
  },
  topLeft: { top: 0, left: 0, borderRightWidth: 0, borderBottomWidth: 0 },
  topRight: { top: 0, right: 0, borderLeftWidth: 0, borderBottomWidth: 0 },
  bottomLeft: { bottom: 0, left: 0, borderRightWidth: 0, borderTopWidth: 0 },
  bottomRight: { bottom: 0, right: 0, borderLeftWidth: 0, borderTopWidth: 0 },
  searchingText: { color: '#fff', textAlign: 'center', fontSize: 16, marginBottom: 16, fontWeight: '600' },
  actions: { flexDirection: 'row', justifyContent: 'center', gap: 12 },
  actionButton: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    paddingHorizontal: 16, paddingVertical: 12, borderRadius: 10,
  },
  actionButtonText: { color: '#fff', fontWeight: '600', fontSize: 14 },
  manualButton: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.primary, paddingHorizontal: 20, paddingVertical: 12,
    borderRadius: 10, marginTop: 24,
  },
  manualButtonText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  manualContainer: { flex: 1, backgroundColor: colors.white, padding: 24, paddingTop: 80 },
  manualTitle: { fontSize: 22, fontWeight: '700', color: colors.gray[900], marginBottom: 20, textAlign: 'center' },
  manualInput: {
    borderWidth: 1, borderColor: colors.gray[300], borderRadius: 10,
    paddingHorizontal: 16, paddingVertical: 14, fontSize: 18,
    backgroundColor: colors.gray[50], marginBottom: 16,
  },
  manualActions: { flexDirection: 'row' },
})
