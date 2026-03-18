import React, { useState, useEffect } from 'react'
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  TextInput, ActivityIndicator, Alert,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../stores/authStore'
import { colors, spacing, fontSize, borderRadius } from '../lib/theme'
import { WhatsAppConfig } from '../types'
import Toast from 'react-native-toast-message'

export default function SettingsScreen() {
  const { tenant, user, logout } = useAuthStore()

  const [waConfig, setWaConfig] = useState<WhatsAppConfig | null>(null)
  const [waPhone, setWaPhone] = useState('')
  const [waActive, setWaActive] = useState(true)
  const [loadingWa, setLoadingWa] = useState(true)
  const [savingWa, setSavingWa] = useState(false)

  useEffect(() => {
    const fetchWaConfig = async () => {
      if (!tenant?.id) return

      const { data } = await supabase
        .from('whatsapp_config')
        .select('*')
        .eq('tenant_id', tenant.id)
        .maybeSingle()

      if (data) {
        setWaConfig(data as unknown as WhatsAppConfig)
        setWaPhone(data.phone_number || '')
        setWaActive(data.is_active ?? true)
      }
      setLoadingWa(false)
    }
    fetchWaConfig()
  }, [tenant?.id])

  const handleSaveWhatsApp = async () => {
    if (!tenant?.id) return
    if (!waPhone.trim()) {
      Toast.show({ type: 'error', text1: 'Número de WhatsApp requerido' })
      return
    }

    setSavingWa(true)
    try {
      if (waConfig) {
        const { error } = await supabase
          .from('whatsapp_config')
          .update({
            phone_number: waPhone,
            is_active: waActive,
            updated_at: new Date().toISOString(),
          })
          .eq('id', waConfig.id)

        if (error) throw error
      } else {
        const { data, error } = await supabase
          .from('whatsapp_config')
          .insert({
            tenant_id: tenant.id,
            phone_number: waPhone,
            is_active: waActive,
          })
          .select()
          .single()

        if (error) throw error
        if (data) setWaConfig(data as unknown as WhatsAppConfig)
      }

      Toast.show({ type: 'success', text1: 'WhatsApp configurado' })
    } catch (error) {
      Toast.show({ type: 'error', text1: 'Error al guardar' })
    } finally {
      setSavingWa(false)
    }
  }

  const handleLogout = () => {
    Alert.alert('Cerrar Sesión', '¿Estás seguro?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Salir', style: 'destructive', onPress: logout },
    ])
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Configuración</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Profile Card */}
        <View style={styles.card}>
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.profileName}>{user?.full_name || 'Admin'}</Text>
              <Text style={styles.profileEmail}>{user?.email}</Text>
              <Text style={styles.profileRole}>{user?.role}</Text>
            </View>
          </View>
        </View>

        {/* Tenant Info */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Tienda</Text>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Nombre</Text>
            <Text style={styles.infoValue}>{tenant?.name}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Slug</Text>
            <Text style={styles.infoValue}>{tenant?.slug}</Text>
          </View>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Plan</Text>
            <Text style={[styles.infoValue, { textTransform: 'capitalize' }]}>{tenant?.plan}</Text>
          </View>
        </View>

        {/* WhatsApp Config */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="logo-whatsapp" size={20} color={colors.whatsapp} />
            <Text style={styles.cardTitle}>WhatsApp</Text>
          </View>

          {loadingWa ? (
            <ActivityIndicator color={colors.whatsapp} />
          ) : (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Número de WhatsApp</Text>
                <TextInput
                  style={styles.input}
                  value={waPhone}
                  onChangeText={setWaPhone}
                  placeholder="+56 9 1234 5678"
                  placeholderTextColor={colors.gray[400]}
                  keyboardType="phone-pad"
                />
              </View>

              <TouchableOpacity
                style={styles.toggleRow}
                onPress={() => setWaActive(!waActive)}
              >
                <Text style={styles.toggleLabel}>Recibir pedidos por WhatsApp</Text>
                <Ionicons
                  name={waActive ? 'toggle' : 'toggle-outline'}
                  size={36}
                  color={waActive ? colors.whatsapp : colors.gray[400]}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.saveBtn, savingWa && { opacity: 0.6 }]}
                onPress={handleSaveWhatsApp}
                disabled={savingWa}
              >
                {savingWa ? (
                  <ActivityIndicator color={colors.white} size="small" />
                ) : (
                  <Text style={styles.saveBtnText}>Guardar WhatsApp</Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color={colors.danger} />
          <Text style={styles.logoutText}>Cerrar Sesión</Text>
        </TouchableOpacity>

        <Text style={styles.version}>Ventas Admin v1.0.0</Text>
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.gray[50] },
  header: {
    paddingTop: 56, paddingHorizontal: spacing.xl, paddingBottom: spacing.md,
    backgroundColor: colors.white, borderBottomWidth: 1, borderBottomColor: colors.gray[100],
  },
  title: { fontSize: fontSize.xxl, fontWeight: '800', color: colors.gray[900] },
  content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
  card: {
    backgroundColor: colors.white, borderRadius: borderRadius.lg, padding: spacing.lg,
    marginBottom: spacing.md, borderWidth: 1, borderColor: colors.gray[100],
  },
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  avatar: {
    width: 52, height: 52, borderRadius: 26,
    backgroundColor: colors.primaryLight, alignItems: 'center', justifyContent: 'center',
  },
  profileName: { fontSize: fontSize.lg, fontWeight: '700', color: colors.gray[900] },
  profileEmail: { fontSize: fontSize.sm, color: colors.gray[500], marginTop: 1 },
  profileRole: { fontSize: fontSize.xs, color: colors.primary, fontWeight: '600', marginTop: 2, textTransform: 'capitalize' },
  cardTitle: { fontSize: fontSize.lg, fontWeight: '700', color: colors.gray[900], marginBottom: spacing.md },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  infoRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.gray[100],
  },
  infoLabel: { fontSize: fontSize.md, color: colors.gray[500] },
  infoValue: { fontSize: fontSize.md, fontWeight: '600', color: colors.gray[900] },
  inputGroup: { marginBottom: spacing.md },
  inputLabel: { fontSize: fontSize.sm, fontWeight: '600', color: colors.gray[700], marginBottom: spacing.xs },
  input: {
    backgroundColor: colors.gray[50], borderWidth: 1, borderColor: colors.gray[200],
    borderRadius: borderRadius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md,
    fontSize: fontSize.md, color: colors.gray[900],
  },
  toggleRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  toggleLabel: { fontSize: fontSize.md, color: colors.gray[700], flex: 1 },
  saveBtn: {
    backgroundColor: colors.whatsapp, paddingVertical: spacing.md,
    borderRadius: borderRadius.md, alignItems: 'center', marginTop: spacing.md,
  },
  saveBtnText: { fontSize: fontSize.md, fontWeight: '700', color: colors.white },
  logoutBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm,
    backgroundColor: colors.white, borderRadius: borderRadius.lg, padding: spacing.lg,
    marginTop: spacing.md, borderWidth: 1, borderColor: colors.dangerLight,
  },
  logoutText: { fontSize: fontSize.lg, fontWeight: '600', color: colors.danger },
  version: { textAlign: 'center', fontSize: fontSize.sm, color: colors.gray[400], marginTop: spacing.xxl },
})
