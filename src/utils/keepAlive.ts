import config from "../config";

const SEVEN_MINUTES_MS = 7 * 60 * 1000;

// Ping Render health endpoint every 7 minutes to prevent free-tier spin-down during development
export const startKeepAlive = (): void => {
  const url = config.keepAliveUrl;
  if (!url) return;

  const ping = async () => {
    try {
      const res = await fetch(url);
      console.log(`[KeepAlive] Pinged ${url} -> ${res.status}`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      console.warn(`[KeepAlive] Ping failed for ${url}: ${msg}`);
    }
  };

  const timer = setInterval(ping, SEVEN_MINUTES_MS);
  timer.unref();
  console.log(`[KeepAlive] Scheduled every 7 minutes -> ${url}`);
};
