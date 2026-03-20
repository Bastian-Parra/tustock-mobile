import * as Notifications from 'expo-notifications'
import * as Device from 'expo-device'
import Constants from 'expo-constants'
import { Platform } from 'react-native'
import { supabase } from './supabase'

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
})

export async function registerForPushNotifications(userId: string, tenantId: string): Promise<string | null> {
  try {
    console.log('[Push] Device.isDevice:', Device.isDevice, '| brand:', Device.brand, '| model:', Device.modelName)

    if (!Device.isDevice) {
      console.warn('[Push] Not a physical device (emulator detected). Push notifications won\'t work on emulators — install the dev build APK on a real phone.')
      return null
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync()
    let finalStatus = existingStatus

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync()
      finalStatus = status
    }

    if (finalStatus !== 'granted') {
      console.log('[Push] Permission denied')
      return null
    }

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'Pedidos',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        sound: 'default',
      })
    }

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId

    if (!projectId) {
      console.warn('[Push] No projectId found — run "eas init" to configure. Push notifications disabled.')
      return null
    }

    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId })
    const token = tokenData.data
    console.log('[Push] Token obtained:', token)

    // Save token to database for server-side push
    const { error: upsertError } = await supabase.from('push_tokens').upsert({
      user_id: userId,
      tenant_id: tenantId,
      token,
      platform: Platform.OS,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'user_id' })

    if (upsertError) {
      console.error('[Push] Error saving token:', upsertError)
    } else {
      console.log('[Push] Token saved successfully')
    }

    return token
  } catch (error) {
    console.warn('[Push] Registration failed (expected in Expo Go):', (error as Error).message)
    return null
  }
}

export function scheduleLocalNotification(title: string, body: string) {
  Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      sound: 'default',
    },
    trigger: null, // immediate
  })
}
