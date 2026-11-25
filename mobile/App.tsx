import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, KeyboardAvoidingView, Platform, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { useFonts } from 'expo-font';
import { io, type Socket } from 'socket.io-client';
import { createApi, GatewayError } from './src/api';
import { clearToken, readToken, saveToken } from './src/tokenStore';
import { mobileRole, eventFilter } from './src/sessionRules';
import { Body, Button, colors, Mark, Notice } from './src/ui';
import Auth from './src/Auth';
import Traveler from './src/traveler/Traveler';
import Provider from './src/provider/Provider';

const origin = (process.env.EXPO_PUBLIC_GATEWAY_URL ||
  (Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000')).replace(/\/+$/, '');
const guestApi = createApi(origin);
type User = { id?: string; _id?: string; email: string; role: string };
type Session = { token: string; user: User };
type AuthResponse = { token?: string; accessToken?: string; user: User };

function Client() {
  const [session, setSession] = useState<Session | null>(null);
  const [boot, setBoot] = useState<'loading' | 'ready' | 'retry'>('loading');
  const [message, setMessage] = useState('');
  const [healthy, setHealthy] = useState(true);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const identity = useRef('');
  const refresh = useCallback(() => setRefreshKey(n => n + 1), []);

  const signOut = useCallback(async (reason = '') => {
    identity.current = '';
    setSession(null);
    setMessage(reason);
    try { await clearToken(); }
    catch { setMessage('Could not remove the saved session. Retry signing out.'); setBoot('retry'); return; }
    setBoot('ready');
  }, []);
  const restore = useCallback(async () => {
    setBoot('loading');
    try {
      const token = await readToken();
      if (token) {
        const { user } = await createApi(origin, token)('/auth/me');
        if (!mobileRole(user)) return void await signOut('Use a traveler or provider account on mobile.');
        identity.current = token;
        setSession({ token, user });
      }
      setBoot('ready');
    } catch (err) {
      if (err instanceof GatewayError && [401, 403].includes(err.status)) {
        await signOut('Your session ended. Sign in again.');
      } else {
        setMessage('Reconnect to verify your saved session.');
        setBoot('retry');
      }
    }
  }, [signOut]);
  async function establishSession(data: AuthResponse) {
    const token = data.accessToken || data.token;
    if (!token || !mobileRole(data.user)) throw new Error('Use a traveler or provider account on mobile.');
    await saveToken(token);
    identity.current = token;
    setMessage('');
    setSession({ token, user: data.user });
  }
  useEffect(() => { void restore(); }, [restore]);
  const checkHealth = useCallback(() => {
    guestApi('/health').then(data => setHealthy(data?.status === 'healthy')).catch(() => setHealthy(false));
  }, []);
  useEffect(checkHealth, [checkHealth]);
  const api = useMemo(() => createApi(origin, session?.token, () => {
    if (session && identity.current === session.token) void signOut('Your session expired. Sign in again.');
  }), [session, signOut]);

  useEffect(() => {
    if (!session) return;
    const accepted = eventFilter();
    const s = io(origin, { auth: { token: session.token }, autoConnect: false });
    const invalidate = (event: any) => { if (accepted(event)) refresh(); };
    s.on('connect', refresh).on('request.updated', invalidate).on('request.offer', invalidate)
      .on('location.stopped', invalidate);
    setSocket(s);
    if (AppState.currentState !== 'background') s.connect();
    const foreground = AppState.addEventListener('change', state => {
      if (state === 'active') { refresh(); s.connect(); }
      else s.disconnect();
    });
    const timer = setInterval(() => { if (AppState.currentState === 'active') refresh(); }, 20000);
    return () => {
      clearInterval(timer);
      foreground.remove();
      s.removeAllListeners();
      s.disconnect();
      setSocket(null);
    };
  }, [session, refresh]);

  const props = session && { user: session.user, socket, refreshKey, api };
  return <SafeAreaView style={styles.page}>
    <StatusBar barStyle="dark-content" />
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}><View style={styles.bar}>
        <Mark compact={!!session} />
        {session && <Button variant="quiet" title="Sign out" onPress={() => void signOut()} />}
      </View></View>
      <ScrollView key={session?.user._id || session?.user.id || 'public'} keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}>
        <View style={styles.content}>
          {boot === 'loading' ? <Body>Opening RoadRescue…</Body> : boot === 'retry' ?
            <><Notice error>{message}</Notice><Button title="Retry" onPress={restore} />
              <Button title="Sign out" variant="secondary" onPress={() => void signOut()} /></> :
            props && session ? <>
              <View style={styles.roleBar}><Text style={styles.role}>{session.user.role.toUpperCase()}</Text>
                <Button title="Refresh" variant="quiet" onPress={refresh} /></View>
              {session.user.role === 'traveler' ? <Traveler {...props} /> : <Provider {...props} />}
            </> : <>
              {!healthy && <><Notice error>Gateway unavailable. Check your connection.</Notice>
                <Button title="Retry connection" variant="secondary" onPress={checkHealth} /></>}
              <Auth api={guestApi} onSession={establishSession} initialMessage={message} />
            </>}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>;
}

export default function App() {
  const [loaded, error] = useFonts({ BarlowCondensed: BarlowCondensed_700Bold });
  return <SafeAreaProvider>{loaded || error ? <Client /> : <View style={styles.page} />}</SafeAreaProvider>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper }, header: { borderBottomWidth: 1, borderColor: colors.line },
  bar: { width: '100%', maxWidth: 624, alignSelf: 'center', minHeight: 64, paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  scroll: { flexGrow: 1, alignItems: 'center' },
  content: { width: '100%', maxWidth: 624, padding: 20, paddingBottom: 44, gap: 12 },
  roleBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: -5 },
  role: { color: colors.brand, fontWeight: '800', letterSpacing: 1.6, fontSize: 12 }
});
