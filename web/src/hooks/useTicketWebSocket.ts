import { useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { io, Socket } from "socket.io-client";
import type { Message } from "@/types/MessageType";

// ── Tipos ─────────────────────────────────────────────────────────────────────

interface TypingPayload {
  user_id:   string;
  is_typing: boolean;
}

interface ReadReceiptPayload {
  user_id:    string;
  message_id: string;
}

export interface UseTicketWebSocketOptions {
  ticketId:        number;
  token:           string;
  getToken?:       () => Promise<string>;
  enabled?:        boolean;
  onTyping?:       (payload: TypingPayload)      => void;
  onReadReceipt?:  (payload: ReadReceiptPayload) => void;
}

// ── Configuração ──────────────────────────────────────────────────────────────

const rawSocketBase = (import.meta.env.VITE_SOCKET_URL as string) ?? "";

const SOCKET_BASE = (() => {
  if (!rawSocketBase) {
    console.error("VITE_SOCKET_URL não está definido!");
    return "";
  }
  const normalized = rawSocketBase
    .replace(/^ws:\/\//i, "http://")
    .replace(/^wss:\/\//i, "https://");

  try {
    return new URL(normalized).origin;
  } catch {
    return normalized.replace(/\/+$/, "");
  }
})();
const SOCKET_PATH = "/socket.io";

const BACKOFF_MS = [1_000, 2_000, 4_000, 8_000, 16_000, 30_000];

// ── Hook ──────────────────────────────────────────────────────────────────────

export function useTicketWebSocket({
  ticketId,
  token,
  getToken,
  enabled = true,
  onTyping,
  onReadReceipt,
}: UseTicketWebSocketOptions) {
  const queryClient = useQueryClient();
  const sendRef = useRef<Socket | null>(null);

  const upsertIncomingMessage = (incoming: Message) => {
    queryClient.setQueryData<Message[]>(
      ["ticketMessages", ticketId],
      (old = []) => {
        const exists = old.some((m) => m._id === incoming._id);
        return exists ? old : [...old, incoming];
      }
    );
  };

  // Refs estáveis para callbacks — evita re-runs desnecessários do effect
  const onTypingRef      = useRef(onTyping);
  const onReadReceiptRef = useRef(onReadReceipt);
  const getTokenRef      = useRef(getToken);
  useEffect(() => { onTypingRef.current = onTyping; }, [onTyping]);
  useEffect(() => { onReadReceiptRef.current = onReadReceipt; }, [onReadReceipt]);
  useEffect(() => { getTokenRef.current = getToken; }, [getToken]);

  // Keeps the most recent token accessible inside async close handlers
  // without adding it as an effect dependency.
  const tokenRef = useRef(token);
  useEffect(() => { tokenRef.current = token; }, [token]);

  useEffect(() => {
    if (!enabled || !tokenRef.current) return;

    // Variável local por invocação do effect — imune ao problema do StrictMode:
    // cada cleanup fecha apenas a sua própria conexão, sem interferir com a
    // variável de outra invocação do effect.
    let dead    = false;
    let retries = 0;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let activeSocket: Socket | null = null;

    function connect() {
      if (dead) return;

      const socket = io(SOCKET_BASE, {
        path: SOCKET_PATH,
        autoConnect: false,
        reconnection: false,
        transports: ["websocket"],
        auth: {
          token: tokenRef.current,
          ticketId,
        },
      });

      activeSocket = socket;
      sendRef.current = socket;

      const scheduleReconnect = (delay: number) => {
        if (dead) return;
        if (timeoutId !== null) clearTimeout(timeoutId);
        timeoutId = setTimeout(() => {
          timeoutId = null;
          connect();
        }, delay);
      };

      socket.on("connect", () => {
        if (dead) {
          socket.disconnect();
          return;
        }
        retries = 0;
      });

      socket.on("new_message", (incoming: Message) => {
        upsertIncomingMessage(incoming);
      });

      socket.on("typing", (payload: TypingPayload) => {
        onTypingRef.current?.(payload);
      });

      socket.on("read_receipt", (payload: ReadReceiptPayload) => {
        onReadReceiptRef.current?.(payload);
      });

      socket.on("disconnect", (reason) => {
        if (dead) return;
        if (reason === "io client disconnect") return;

        const delay = BACKOFF_MS[Math.min(retries, BACKOFF_MS.length - 1)];
        retries++;
        scheduleReconnect(delay);
      });

      socket.on("connect_error", async (error: { message?: string }) => {
        if (dead) return;

        const message = (error?.message ?? "").toLowerCase();

        if (message.includes("token")) {
          const refresh = getTokenRef.current;
          if (!refresh) {
            console.warn("[Socket.IO] token inválido e sem getToken — utilizador precisa de refresh manual");
            return;
          }

          try {
            const freshToken = await refresh();
            if (!freshToken) {
              console.warn("[Socket.IO] getToken devolveu vazio — a parar reconexão");
              return;
            }
            tokenRef.current = freshToken;
            socket.auth = {
              token: freshToken,
              ticketId,
            };
            scheduleReconnect(500);
          } catch (err) {
            console.warn("[Socket.IO] falha ao renovar token:", err);
          }
          return;
        }

        if (message.includes("access denied")) {
          return;
        }

        const delay = BACKOFF_MS[Math.min(retries, BACKOFF_MS.length - 1)];
        retries++;
        scheduleReconnect(delay);
      });

      socket.connect();
    }

    connect();

    return () => {
      dead = true;
      if (timeoutId !== null) clearTimeout(timeoutId);
      if (activeSocket) {
        activeSocket.disconnect();
        activeSocket = null;
      }
      sendRef.current = null;
    };
  }, [ticketId, enabled, queryClient]);

  // ── API pública do hook ───────────────────────────────────────────────────

  const sendTyping = useCallback(
    (userId: string, isTyping: boolean) => {
      if (sendRef.current?.connected) {
        sendRef.current.emit("typing", {
          user_id: userId,
          is_typing: isTyping,
        });
      }
    },
    []
  );

  const sendReadReceipt = useCallback(
    (userId: string, messageId: string) => {
      if (sendRef.current?.connected) {
        sendRef.current.emit("read_receipt", {
          user_id: userId,
          message_id: messageId,
        });
      }
    },
    []
  );

  return { sendTyping, sendReadReceipt };
}
