/** What the player keeps between visits. If the browser refuses to store anything, `refused` hears about it. */
export const store = {
  refused: (): void => {},
  get(key: string): string | null { try { return localStorage.getItem(key); } catch { this.refused(); return null; } },
  set(key: string, value: string): void { try { localStorage.setItem(key, value); } catch { this.refused(); } },
  remove(key: string): void { try { localStorage.removeItem(key); } catch { this.refused(); } },
};
