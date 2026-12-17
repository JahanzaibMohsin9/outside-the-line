// The single-file build supplies the same recorded JSON and vector maps as the local server.
declare global {
  interface Window {
    __demo?: Record<string, string>;
  }
}
export const standalone = !!window.__demo;
export const asset = (name: string) => window.__demo?.[name] ?? "/" + name;
export async function dataFile(name: string) {
  const response = await fetch(asset(name));
  if (!response.ok) throw Error("Could not load " + name);
  return response.json();
}
