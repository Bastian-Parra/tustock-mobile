import 'react-native-gesture-handler'
import React from 'react'
import { StatusBar } from 'expo-status-bar'
import Toast from 'react-native-toast-message'
import AppNavigator from './src/navigation/AppNavigator'
import ErrorBoundary from './src/components/ErrorBoundary'

export default function App() {
  return (
    <ErrorBoundary>
      <StatusBar style="dark" />
      <AppNavigator />
      <Toast />
    </ErrorBoundary>
  )
}
