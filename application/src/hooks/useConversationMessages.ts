import { useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { conversationService } from "../services/conversation.service";
import { ChatMessage } from "../types/chat.types";
import { useAuthStore } from "../store/auth.store";
import { io } from "socket.io-client";
import { Platform } from "react-native";
import { BASE_URL, usesWebCookieSession } from "../services/localBaseUrl";
import { getUserErrorMessage } from "../utils/apiError";

const PAGE_SIZE = 30;

const mergeMessages = (existing: ChatMessage[], incoming: ChatMessage[]) => {
  const messagesById = new Map<string, ChatMessage>();
  for (const message of [...existing, ...incoming]) {
    messagesById.set(String(message.id), message);
  }
  return [...messagesById.values()].sort(
    (left, right) =>
      new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime(),
  );
};

export const useConversationMessages = (conversationId: string | null) => {
  const memberId = useAuthStore((state) => state.user?.id);
  const token = useAuthStore((state) => state.token);
  const cacheKey =
    memberId && conversationId
      ? `chatMessages:${memberId}:${conversationId}`
      : null;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sendError, setSendError] = useState<string | null>(null);
  const conversationVersion = useRef(0);
  const messagesRef = useRef<ChatMessage[]>([]);
  const pollingRef = useRef(false);

  const applyMessages = useCallback((next: ChatMessage[]) => {
    messagesRef.current = next;
    setMessages(next);
    if (cacheKey) {
      void AsyncStorage.setItem(cacheKey, JSON.stringify(next.slice(-500))).catch(
        () => undefined,
      );
    }
  }, [cacheKey]);

  const loadPage = useCallback(
    async (refresh = false) => {
      if (!conversationId) {
        setLoading(false);
        return;
      }
      const requestVersion = conversationVersion.current;
      if (refresh) setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const page = await conversationService.getMessages(conversationId, {
          limit: PAGE_SIZE,
        });
        if (requestVersion !== conversationVersion.current) return;
        applyMessages(mergeMessages(messagesRef.current, page.messages));
        setNextCursor(page.nextCursor);
        // Reading the thread marks incoming provider messages as read on the server.
        void conversationService.markRead(conversationId).catch(() => undefined);
      } catch (loadError) {
        if (requestVersion !== conversationVersion.current) return;
        setError(getUserErrorMessage(loadError, "Messages could not be loaded. Please try again."));
      } finally {
        if (requestVersion === conversationVersion.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [applyMessages, conversationId],
  );

  useEffect(() => {
    conversationVersion.current += 1;
    messagesRef.current = [];
    setMessages([]);
    setNextCursor(null);
    setRefreshing(false);
    setLoadingOlder(false);
    setSending(false);
    setError(null);
    setSendError(null);
    if (conversationId) {
      const requestVersion = conversationVersion.current;
      void (async () => {
        if (cacheKey) {
          try {
            const cached = await AsyncStorage.getItem(cacheKey);
            if (requestVersion !== conversationVersion.current || !cached) return;
            const parsed: unknown = JSON.parse(cached);
            if (Array.isArray(parsed)) {
              const cachedMessages = parsed as ChatMessage[];
              messagesRef.current = cachedMessages;
              setMessages(cachedMessages);
            }
          } catch {
            // Cached messages are best-effort; the server remains authoritative.
          }
        }
        if (requestVersion === conversationVersion.current) void loadPage();
      })();
    } else {
      setLoading(false);
    }
    return () => {
      conversationVersion.current += 1;
    };
  }, [cacheKey, conversationId, loadPage]);

  useEffect(() => {
    if (Platform.OS === "web" && usesWebCookieSession) {
      if (!conversationId) return;
      let active = true;
      const threadId = conversationId;
      const poll = async () => {
        if (!active || pollingRef.current) return;
        pollingRef.current = true;
        const requestVersion = conversationVersion.current;
        try {
          const page = await conversationService.getMessages(threadId, { limit: PAGE_SIZE });
          if (!active || requestVersion !== conversationVersion.current) return;
          applyMessages(mergeMessages(messagesRef.current, page.messages));
          setNextCursor(page.nextCursor);
          void conversationService.markRead(threadId).catch(() => undefined);
        } catch (pollError) {
          if (active && requestVersion === conversationVersion.current) {
            setError(getUserErrorMessage(pollError, "Messages could not be refreshed. Please try again."));
          }
        } finally {
          pollingRef.current = false;
        }
      };
      const interval = setInterval(() => void poll(), 5000);
      return () => {
        active = false;
        clearInterval(interval);
      };
    }
    if (!conversationId || !token) return;
    const threadId = Number(conversationId);
    if (!Number.isSafeInteger(threadId) || threadId <= 0) return;

    const socket = io(`${BASE_URL.replace(/\/api\/?$/, "")}/chat`, {
      auth: { token },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10_000,
    });
    socket.on("connect", () => {
      socket.emit("thread:join", { threadId });
      void conversationService.markRead(conversationId).catch(() => undefined);
      // Reconcile anything missed while the app was offline or reconnecting.
      void loadPage(true);
    });
    socket.on("message:new", (event: unknown) => {
      if (!event || typeof event !== "object") return;
      const payload = event as { threadId?: number | string; message?: unknown };
      if (String(payload.threadId) !== String(conversationId) || !payload.message) return;
      try {
        const incoming = conversationService.normalizeRealtimeMessage(payload.message, conversationId);
        applyMessages(mergeMessages(messagesRef.current, [incoming]));
        if (incoming.senderType.toUpperCase() !== "MEMBER") {
          void conversationService.markRead(conversationId).catch(() => undefined);
        }
      } catch {
        // Ignore malformed socket payloads; REST refresh remains authoritative.
      }
    });
    socket.on("message:updated", (event: unknown) => {
      if (!event || typeof event !== "object") return;
      const payload = event as { threadId?: number | string; message?: unknown };
      if (String(payload.threadId) !== String(conversationId) || !payload.message) return;
      try {
        const updated = conversationService.normalizeRealtimeMessage(payload.message, conversationId);
        applyMessages(mergeMessages(messagesRef.current, [updated]));
      } catch {
        // Ignore malformed socket payloads; REST refresh remains authoritative.
      }
    });
    socket.on("message:read", (event: unknown) => {
      if (!event || typeof event !== "object") return;
      const receipt = event as { threadId?: number | string; readAt?: string; readBy?: string };
      if (
        String(receipt.threadId) !== String(conversationId) ||
        receipt.readBy?.toUpperCase() === "MEMBER" ||
        !receipt.readAt
      ) return;
      applyMessages(messagesRef.current.map((message) =>
        message.senderType.toUpperCase() === "MEMBER" && !message.readAt
          ? { ...message, readAt: receipt.readAt }
          : message,
      ));
    });

    return () => {
      socket.disconnect();
    };
  }, [applyMessages, conversationId, loadPage, token]);

  const loadOlder = async () => {
    if (!conversationId || !nextCursor || loadingOlder) return;
    const requestVersion = conversationVersion.current;
    setLoadingOlder(true);
    setError(null);
    try {
      const page = await conversationService.getMessages(conversationId, {
        cursor: nextCursor,
        limit: PAGE_SIZE,
      });
      if (requestVersion !== conversationVersion.current) return;
      applyMessages(mergeMessages(messagesRef.current, page.messages));
      setNextCursor(page.nextCursor);
    } catch (loadError) {
      if (requestVersion !== conversationVersion.current) return;
      setError(getUserErrorMessage(loadError, "Older messages could not be loaded. Please try again."));
    } finally {
      if (requestVersion === conversationVersion.current) setLoadingOlder(false);
    }
  };

  const send = async (content: string) => {
    if (!conversationId || !content.trim() || sending) return false;
    const requestVersion = conversationVersion.current;
    setSending(true);
    setSendError(null);
    try {
      const message = await conversationService.sendMessage(
        conversationId,
        content,
      );
      if (requestVersion !== conversationVersion.current) return false;
      applyMessages(mergeMessages(messagesRef.current, [message]));
      return true;
    } catch (sendFailure) {
      if (requestVersion !== conversationVersion.current) return false;
      setSendError(getUserErrorMessage(sendFailure, "This message could not be sent. Please try again."));
      return false;
    } finally {
      if (requestVersion === conversationVersion.current) setSending(false);
    }
  };

  const sendVideo = async (videoUrl: string, note = '') => {
    if (!conversationId || sending) return false;
    const requestVersion = conversationVersion.current;
    setSending(true);
    setSendError(null);
    try {
      const message = await conversationService.sendVideoMessage(conversationId, videoUrl, note);
      if (requestVersion !== conversationVersion.current) return false;
      applyMessages(mergeMessages(messagesRef.current, [message]));
      return true;
    } catch (sendFailure) {
      if (requestVersion !== conversationVersion.current) return false;
      setSendError(getUserErrorMessage(sendFailure, 'This video could not be shared. Please try again.'));
      return false;
    } finally {
      if (requestVersion === conversationVersion.current) setSending(false);
    }
  };

  const edit = async (messageId: number | string, content: string) => {
    if (!conversationId || !content.trim() || sending) return false;
    setSending(true);
    setSendError(null);
    try {
      const updated = await conversationService.editMessage(conversationId, messageId, content);
      applyMessages(mergeMessages(messagesRef.current, [updated]));
      return true;
    } catch (failure) {
      setSendError(getUserErrorMessage(failure, "This message could not be edited. Please try again."));
      return false;
    } finally {
      setSending(false);
    }
  };

  const remove = async (messageId: number | string) => {
    if (!conversationId || sending) return false;
    setSending(true);
    setSendError(null);
    try {
      const updated = await conversationService.deleteMessage(conversationId, messageId);
      applyMessages(mergeMessages(messagesRef.current, [updated]));
      return true;
    } catch (failure) {
      setSendError(getUserErrorMessage(failure, "This message could not be deleted. Please try again."));
      return false;
    } finally {
      setSending(false);
    }
  };

  const refresh = useCallback(() => loadPage(true), [loadPage]);

  return {
    messages,
    loading,
    refreshing,
    loadingOlder,
    sending,
    error,
    sendError,
    hasOlderMessages: Boolean(nextCursor),
    refresh,
    loadOlder,
    send,
    sendVideo,
    edit,
    remove,
  };
};
