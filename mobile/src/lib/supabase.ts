import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import { createClient } from "@supabase/supabase-js";

// No Expo, variáveis expostas ao app precisam do prefixo EXPO_PUBLIC_.
// Configure em mobile/.env (veja mobile/.env.example) e reinicie o `expo start`.
const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "https://placeholder.supabase.co";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "placeholder-anon-key";

if (supabaseUrl.includes("placeholder")) {
  console.warn(
    "EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY não configurados. Veja mobile/.env.example"
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: Platform.OS === "web" ? AsyncStorage : {
      async getItem(key) {
        const atual = await SecureStore.getItemAsync(key);
        if (atual !== null) return atual;
        const anterior = await AsyncStorage.getItem(key);
        if (anterior !== null) {
          await SecureStore.setItemAsync(key, anterior);
          await AsyncStorage.removeItem(key);
        }
        return anterior;
      },
      async setItem(key, value) {
        await SecureStore.setItemAsync(key, value);
        await AsyncStorage.removeItem(key);
      },
      async removeItem(key) {
        await AsyncStorage.removeItem(key);
        await SecureStore.deleteItemAsync(key);
      },
    },
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
