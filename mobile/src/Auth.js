import React, { useRef, useState } from 'react';
import { ImageBackground, StyleSheet, Text, View } from 'react-native';
import { Body, Button, colors, displayFont, Field, Notice, Tabs } from './ui';

const modes = [{ key: 'login', label: 'Sign in' }, { key: 'register', label: 'Create account' }];
const roles = [{ key: 'traveler', label: 'Traveler' }, { key: 'provider', label: 'Provider' }];

export default function Auth({ api, onSession, initialMessage }) {
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('traveler');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(initialMessage || '');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const register = mode === 'register';

  async function submit() {
    if (lock.current) return;
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim()) || !password) {
      setError('Enter your email address and password.');
      return;
    }
    if (register && password.length < 12) {
      setError('Use at least 12 characters for your password.');
      return;
    }
    lock.current = true;
    setBusy(true);
    try {
      const body = { email: email.trim(), password, ...(register ? { role } : {}) };
      await onSession(await api('/auth/' + mode, { method: 'POST', body }));
    } catch (e) { setError(e.message); }
    finally { lock.current = false; setBusy(false); }
  }
  function switchMode(key) {
    if (lock.current) return;
    setMode(key);
    setError('');
    setPassword('');
  }
  return <View style={styles.stack}>
    <ImageBackground source={require('../assets/road.png')} resizeMode="cover" style={styles.cover}
      imageStyle={{ borderRadius: 12 }} accessibilityRole="header">
      <Text style={styles.coverText}>Roadside{'\n'}assistance.</Text>
    </ImageBackground>
    <Tabs items={modes} value={mode} onChange={switchMode} />
    <View style={styles.stack}>
      {register && <View style={styles.role}>
        <Text style={styles.label}>Account type</Text>
        <Tabs items={roles} value={role} onChange={key => !lock.current && setRole(key)} />
        {role === 'provider' && <Body>Your provider profile needs approval before you can receive offers.</Body>}
      </View>}
      <Field label="Email address" value={email} onChangeText={setEmail} autoCapitalize="none"
        autoCorrect={false} keyboardType="email-address" autoComplete="email" placeholder="name@example.com" />
      <Field label="Password" value={password} onChangeText={setPassword} autoCapitalize="none"
        autoCorrect={false} autoComplete={register ? 'new-password' : 'current-password'} secureTextEntry
        placeholder={register ? 'At least 12 characters' : 'Enter your password'} onSubmitEditing={submit} />
      {Boolean(error) && <Notice error>{error}</Notice>}
      <Button title={busy ? 'Connecting…' : register ? 'Create account' : 'Sign in'} onPress={submit} disabled={busy} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 18 }, role: { gap: 8 }, label: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  cover: { minHeight: 150, paddingHorizontal: 20, paddingVertical: 18, justifyContent: 'flex-end', backgroundColor: colors.ink, borderRadius: 12 },
  coverText: { fontFamily: displayFont, fontSize: 48, lineHeight: 47, color: '#F3F6EB' }
});
