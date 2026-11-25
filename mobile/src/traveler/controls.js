import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../ui';

export function Options({ options, value, onChange, multiple = false, disabled }) {
  return <View style={styles.wrap}>{Object.entries(options).map(([key, label]) => {
    const selected = multiple ? value.includes(key) : value === key;
    return <Pressable key={key} accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityState={multiple ? { checked: selected, disabled: !!disabled } : { selected, disabled: !!disabled }}
      disabled={disabled} onPress={() => onChange(key)}
      style={({ pressed }) => [styles.option, selected && styles.selected, pressed && styles.pressed]}>
      <Text style={[styles.optionText, selected && styles.selectedText]}>{selected ? '✓  ' : ''}{label}</Text>
    </Pressable>;
  })}</View>;
}

export function SectionLabel({ children }) {
  return <Text accessibilityRole="header" style={styles.section}>{children}</Text>;
}

export function useAction() {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(action) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (err) { setError(err.message || 'The request failed. Please try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  return { busy, error, run, setError };
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8,
    borderColor: colors.line, borderWidth: 1, borderRadius: 8, backgroundColor: colors.surface, maxWidth: '100%' },
  selected: { backgroundColor: colors.brand, borderColor: colors.brand },
  pressed: { opacity: 0.8 },
  optionText: { fontSize: 15, fontWeight: '500', color: colors.ink },
  selectedText: { color: '#fff' },
  section: { fontSize: 18, fontWeight: '700', color: colors.ink, marginTop: 4 },
});
