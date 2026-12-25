import * as SecureStore from 'expo-secure-store';

/** The iPhone keychain: only for the key that opens the shared trip on this phone. */
const only = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
export const secret = {
  get: (key: string) => SecureStore.getItemAsync(key, only),
  set: (key: string, value: string) => SecureStore.setItemAsync(key, value, only),
  drop: (key: string) => SecureStore.deleteItemAsync(key, only),
};
