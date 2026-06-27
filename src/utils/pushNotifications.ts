import { supabase } from './supabaseClient';

/**
 * Converts a base64 VAPID public key into a Uint8Array.
 */
export function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

/**
 * Checks if push notifications are supported and registered on this device.
 */
export async function getPushSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return null;
  }
  const registration = await navigator.serviceWorker.ready;
  return await registration.pushManager.getSubscription();
}

/**
 * Subscribes the current device to push notifications and syncs with Supabase.
 */
export async function subscribeToPush(
  userId: string,
  vapidPublicKey: string,
  preferences: Record<string, boolean>
): Promise<PushSubscription> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new Error('Push notifications are not supported by this browser.');
  }

  const registration = await navigator.serviceWorker.ready;
  
  // Request user permission
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Permission not granted for notifications.');
  }

  const applicationServerKey = urlBase64ToUint8Array(vapidPublicKey);
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: applicationServerKey as any
  });

  // Extract keys and serialize
  const rawSub = JSON.parse(JSON.stringify(subscription));
  const { endpoint, keys } = rawSub;
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    throw new Error('Failed to serialize push subscription keys.');
  }

  // Save/Upsert the subscription in the Supabase database
  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      preferences
    },
    { onConflict: 'endpoint' }
  );

  if (error) {
    console.error('Error syncing push subscription to database:', error);
    throw error;
  }

  return subscription;
}

/**
 * Unsubscribes the current device from push notifications and removes it from Supabase.
 */
export async function unsubscribeFromPush(): Promise<boolean> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return false;
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    return false;
  }

  const endpoint = subscription.endpoint;
  
  // Unsubscribe locally
  const unsubscribed = await subscription.unsubscribe();
  if (!unsubscribed) {
    throw new Error('Failed to unsubscribe local Service Worker.');
  }

  // Remove from Supabase
  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('endpoint', endpoint);

  if (error) {
    console.error('Error deleting push subscription from database:', error);
    throw error;
  }

  return true;
}

/**
 * Updates notification preferences in the Supabase database for the active subscription.
 */
export async function updatePushPreferences(
  preferences: Record<string, boolean>
): Promise<void> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return;
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    return;
  }

  const { error } = await supabase
    .from('push_subscriptions')
    .update({ preferences })
    .eq('endpoint', subscription.endpoint);

  if (error) {
    console.error('Error updating push preferences in database:', error);
    throw error;
  }
}
