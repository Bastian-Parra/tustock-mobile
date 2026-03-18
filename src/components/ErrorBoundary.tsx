import React, { Component, ErrorInfo, ReactNode } from 'react'
import { View, Text, ScrollView, StyleSheet, TouchableOpacity } from 'react-native'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

export default class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props)
    this.state = { hasError: false, error: null, errorInfo: null }
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('=== ERROR BOUNDARY ===')
    console.error('Error:', error.message)
    console.error('Stack:', error.stack)
    console.error('Component Stack:', errorInfo.componentStack)
    this.setState({ errorInfo })
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Error Capturado</Text>
          <Text style={styles.message}>{this.state.error?.message}</Text>
          <ScrollView style={styles.scrollBox}>
            <Text style={styles.stack}>{this.state.error?.stack}</Text>
            <Text style={styles.stack}>{this.state.errorInfo?.componentStack}</Text>
          </ScrollView>
          <TouchableOpacity
            style={styles.button}
            onPress={() => this.setState({ hasError: false, error: null, errorInfo: null })}
          >
            <Text style={styles.buttonText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      )
    }

    return this.props.children
  }
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1a1a2e', padding: 20, paddingTop: 60 },
  title: { fontSize: 22, fontWeight: '800', color: '#e94560', marginBottom: 8 },
  message: { fontSize: 16, color: '#fff', marginBottom: 16 },
  scrollBox: { flex: 1, backgroundColor: '#16213e', borderRadius: 8, padding: 12, marginBottom: 16 },
  stack: { fontSize: 11, color: '#a0a0a0', fontFamily: 'monospace', lineHeight: 16 },
  button: { backgroundColor: '#e94560', padding: 14, borderRadius: 10, alignItems: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
})
