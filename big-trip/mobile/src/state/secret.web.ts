/** The web build exists only for checking the screens. The phone uses secret.ts. */
export const secret = {
  get: async (key: string) => localStorage.getItem(key),
  set: async (key: string, value: string) => localStorage.setItem(key, value),
  drop: async (key: string) => localStorage.removeItem(key),
};
