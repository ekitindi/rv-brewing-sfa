import {
  createContext,
  ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { API_URL, apiFetch, getToken } from "../lib/api";
import type { LiveSyncStatus } from "../types/sfa";
import { useAuth } from "./AuthContext";

interface SyncContextValue {
  status: LiveSyncStatus | null;
  dataVersion: number;
  connected: boolean;
}

const SyncContext = createContext<SyncContextValue>({
  status: null,
  dataVersion: 0,
  connected: false,
});

function parseSseFrames(
  chunk: string,
  bufferRef: { current: string },
  onEvent: (dataJson: string) => void
): void {
  bufferRef.current += chunk.replace(/\r\n/g, "\n");
  let sepIdx = bufferRef.current.indexOf("\n\n");
  while (sepIdx !== -1) {
    const rawEvent = bufferRef.current.slice(0, sepIdx);
    bufferRef.current = bufferRef.current.slice(sepIdx + 2);

    const dataLines: string[] = [];
    for (const line of rawEvent.split("\n")) {
      if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trimStart());
      }
    }
    if (dataLines.length > 0) {
      onEvent(dataLines.join("\n"));
    }

    sepIdx = bufferRef.current.indexOf("\n\n");
  }
}

export function SyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [status, setStatus] = useState<LiveSyncStatus | null>(null);
  const [dataVersion, setDataVersion] = useState<number>(0);
  const [connected, setConnected] = useState<boolean>(false);
  const lastVersionRef = useRef<number>(0);

  useEffect(() => {
    if (!user) {
      setStatus(null);
      setConnected(false);
      lastVersionRef.current = 0;
      setDataVersion(0);
      return;
    }

    let cancelled = false;
    let activeController: AbortController | null = null;
    let reconnectTimer: number | null = null;

    const applyStatus = (incoming: LiveSyncStatus) => {
      if (cancelled) return;
      setStatus(incoming);
      if (incoming.version > lastVersionRef.current) {
        lastVersionRef.current = incoming.version;
        setDataVersion(incoming.version);
      }
    };

    const fetchLiveStatus = async () => {
      try {
        const res = await apiFetch<LiveSyncStatus>("/import/live-status");
        applyStatus(res);
        return true;
      } catch {
        return false;
      }
    };

    const connectStream = async () => {
      if (cancelled) return;
      activeController?.abort();
      const controller = new AbortController();
      activeController = controller;

      const scheduleReconnect = (delayMs = 3000) => {
        if (cancelled) return;
        setConnected(false);
        if (reconnectTimer !== null) {
          window.clearTimeout(reconnectTimer);
        }
        reconnectTimer = window.setTimeout(() => {
          reconnectTimer = null;
          void connectStream();
        }, delayMs);
      };

      try {
        let token = getToken();
        if (!token) {
          scheduleReconnect(3000);
          return;
        }

        let response = await fetch(`${API_URL}/import/events`, {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal,
        });

        if (response.status === 401) {
          // Trigger standard token refresh via apiFetch, then retry SSE once.
          await fetchLiveStatus();
          token = getToken();
          if (!token || cancelled) {
            scheduleReconnect(3000);
            return;
          }
          response = await fetch(`${API_URL}/import/events`, {
            headers: { Authorization: `Bearer ${token}` },
            signal: controller.signal,
          });
        }

        if (!response.ok || !response.body) {
          scheduleReconnect(3000);
          return;
        }

        setConnected(true);
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        const bufferRef = { current: "" };

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          parseSseFrames(text, bufferRef, (dataJson) => {
            try {
              const parsed = JSON.parse(dataJson) as LiveSyncStatus;
              applyStatus(parsed);
            } catch {
              // Ignore malformed SSE payload
            }
          });
        }

        if (!cancelled) {
          scheduleReconnect(3000);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!cancelled) {
          scheduleReconnect(3000);
        }
      }
    };

    void fetchLiveStatus();
    void connectStream();

    const handleFocus = () => {
      void fetchLiveStatus();
    };
    window.addEventListener("focus", handleFocus);

    return () => {
      cancelled = true;
      setConnected(false);
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      activeController?.abort();
      window.removeEventListener("focus", handleFocus);
    };
  }, [user]);

  return (
    <SyncContext.Provider value={{ status, dataVersion, connected }}>
      {children}
    </SyncContext.Provider>
  );
}

export function useSync(): SyncContextValue {
  return useContext(SyncContext);
}
