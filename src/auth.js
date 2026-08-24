import { supabase } from './supabaseClient.js';

let currentProfile = null;
const listeners = [];

export function onAuthChange(fn) {
  listeners.push(fn);
  fn(currentProfile);
}

function notify() {
  listeners.forEach((fn) => fn(currentProfile));
}

async function loadProfile(userId) {
  if (!userId) {
    currentProfile = null;
    notify();
    return;
  }
  const { data } = await supabase.from('profiles').select('*').eq('id', userId).single();
  currentProfile = data || null;
  notify();
}

export async function initAuth() {
  const { data: { session } } = await supabase.auth.getSession();
  await loadProfile(session?.user?.id);

  supabase.auth.onAuthStateChange((_event, session) => {
    loadProfile(session?.user?.id);
  });
}

export function getProfile() {
  return currentProfile;
}

export function isAdmin() {
  return !!currentProfile?.is_admin;
}

export async function loginGoogle() {
  await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.href },
  });
}

export async function logout() {
  await supabase.auth.signOut();
}
