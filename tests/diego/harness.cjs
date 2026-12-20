const { randomUUID } = require('node:crypto');
const { readFileSync, statSync } = require('node:fs');
const Module = require('node:module');
const { fileURLToPath } = require('node:url');

// Node ejecuta la lógica real de los adaptadores con equivalentes de los módulos nativos.
const load = Module._load;
Module._load = function loadTestModule(name, ...args) {
  if (name === 'expo-crypto') return { randomUUID };
  if (name === 'expo-file-system') return {
    File: class {
      constructor(uri) { this.path = fileURLToPath(uri); }
      get size() { return statSync(this.path).size; }
      async arrayBuffer() {
        const bytes = readFileSync(this.path);
        return Uint8Array.from(bytes).buffer;
      }
    },
  };
  return load.call(this, name, ...args);
};

const { createClient } = require('@supabase/supabase-js');
const { createSupabaseAuth } = require('../../.expo/diego-tests/build/services/supabase/auth');
const { createSupabaseEvents } = require('../../.expo/diego-tests/build/services/supabase/events');
const { createSupabaseStorage } = require('../../.expo/diego-tests/build/services/supabase/photos');

function createTestClient(url, key, { fetch, values = new Map() } = {}) {
  const sdk = createClient(url, key, {
    auth: {
      storage: {
        getItem: (name) => values.get(name) ?? null,
        setItem: (name, value) => { values.set(name, value); },
        removeItem: (name) => { values.delete(name); },
      },
      autoRefreshToken: false,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: 'pkce',
    },
    global: { fetch },
  });
  return {
    sdk,
    auth: createSupabaseAuth(sdk),
    events: createSupabaseEvents(sdk),
    photos: createSupabaseStorage(sdk),
    values,
  };
}

module.exports = { createTestClient };
