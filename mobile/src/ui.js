import React from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export const colors = {
  ink: '#102E29', muted: '#4A615A', paper: '#F4F5EE', surface: '#FFFFFF',
  line: '#C6D1C7', brand: '#145344', accent: '#D3EF83', danger: '#963F33'
};

/** @param {import('react-native').PressableProps & { title: string, variant?: 'primary' | 'secondary' | 'quiet' | 'danger' }} props */
export function Button({ title, onPress, variant = 'primary', disabled = false, style, ...props }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} onPress={onPress}
    disabled={disabled} {...props} style={state => [
      styles.button, styles[variant] || styles.primary, typeof style === 'function' ? style(state) : style,
      state.pressed && styles.pressed, disabled && styles.disabled
    ]}>
    <Text style={[styles.buttonLabel, ['primary', 'danger'].includes(variant) && styles.lightText]}>{title}</Text>
  </Pressable>;
}

export function Tabs({ items, value, onChange }) {
  return <View style={styles.tabs} accessibilityRole="tablist">{items.map(item => {
    const active = item.key === value;
    return <Pressable key={item.key} accessibilityRole="tab" accessibilityState={{ selected: active }}
      style={[styles.tab, active && styles.activeTab]} onPress={() => onChange(item.key)}>
      <Text style={[styles.tabText, active && styles.lightText]}>{item.label}</Text>
    </Pressable>;
  })}</View>;
}

export function Field({ label, style, ...props }) {
  return <View style={styles.field}>
    <Text style={styles.label}>{label}</Text>
    <TextInput accessibilityLabel={label} placeholderTextColor="#73827D" selectionColor="#74A38C"
      {...props} style={[styles.input, props.multiline && styles.multiline, style]} />
  </View>;
}

export function Heading({ children, style }) {
  return <Text accessibilityRole="header" style={[styles.heading, style]}>{children}</Text>;
}
/** @param {React.PropsWithChildren<{ style?: import('react-native').StyleProp<import('react-native').TextStyle> }>} props */
export function Body({ children, style }) { return <Text style={[styles.body, style]}>{children}</Text>; }
export function Panel({ children, style }) { return <View style={[styles.panel, style]}>{children}</View>; }
export function Notice({ children, error = false }) {
  return <View style={[styles.notice, error && styles.error]}>
    <Text accessibilityLiveRegion="polite" style={[styles.body, error && styles.errorText]}>{children}</Text>
  </View>;
}

export function Mark({ compact = false }) {
  return <View accessibilityLabel="RoadRescue" accessible style={styles.brandRow}>
    <View style={styles.symbol}>
      <View style={styles.road} /><View style={styles.road} />
    </View>
    <Text style={[styles.wordmark, compact && { fontSize: 22 }]}>RoadRescue</Text>
  </View>;
}

export const displayFont = Platform.select({ web: 'BarlowCondensed', default: 'BarlowCondensed' });
const styles = StyleSheet.create({
  button: { minHeight: 48, borderRadius: 8, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12,
    justifyContent: 'center', alignItems: 'center' },
  primary: { backgroundColor: colors.brand, borderColor: colors.brand },
  secondary: { backgroundColor: colors.surface, borderColor: colors.line },
  quiet: { backgroundColor: 'transparent', borderColor: 'transparent' },
  danger: { backgroundColor: colors.danger, borderColor: colors.danger },
  buttonLabel: { fontSize: 15, fontWeight: '700', color: colors.brand, textAlign: 'center' },
  lightText: { color: '#FFF' }, disabled: { opacity: 0.5 }, pressed: { opacity: 0.78 },
  tabs: { flexDirection: 'row', alignItems: 'stretch', backgroundColor: '#E4EAE1', borderRadius: 9, padding: 3, gap: 2 },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 7, padding: 5 },
  tabText: { fontWeight: '700', fontSize: 14, color: colors.muted, textAlign: 'center' },
  activeTab: { backgroundColor: colors.brand }, field: { gap: 7 },
  label: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  input: { color: colors.ink, fontSize: 16, borderColor: colors.line, borderWidth: 1, backgroundColor: colors.surface,
    minHeight: 49, borderRadius: 8, paddingVertical: 10, paddingHorizontal: 13 },
  multiline: { minHeight: 86, textAlignVertical: 'top' },
  panel: { backgroundColor: colors.surface, borderRadius: 12, padding: 16, gap: 12, borderColor: colors.line, borderWidth: 1 },
  body: { fontSize: 15, lineHeight: 22, color: colors.muted },
  heading: { color: colors.ink, fontFamily: displayFont, fontSize: 30, lineHeight: 35 },
  notice: { backgroundColor: '#E5EFE3', borderStartWidth: 3, borderColor: colors.brand, padding: 12, borderRadius: 4 },
  error: { backgroundColor: '#FAEBE7', borderColor: colors.danger }, errorText: { color: '#733328' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  symbol: { width: 33, height: 33, backgroundColor: colors.accent, borderRadius: 8, flexDirection: 'row',
    gap: 3, justifyContent: 'center', alignItems: 'center' },
  road: { backgroundColor: colors.ink, width: 4, height: 19, transform: [{ skewX: '-22deg' }] },
  wordmark: { color: colors.ink, fontWeight: '800', letterSpacing: -1.1, fontSize: 24 }
});
