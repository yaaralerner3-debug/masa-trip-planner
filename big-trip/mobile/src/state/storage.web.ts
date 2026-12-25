/** The web build exists only for checking the screens. The phone uses storage.ts. */
export const storage = {
  get: (key: string) => (typeof localStorage === 'undefined' ? null : localStorage.getItem(key)),
  set: (key: string, value: string) => localStorage.setItem(key, value),
};
