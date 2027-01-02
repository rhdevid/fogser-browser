import { useEffect, useRef, useState } from 'react';

export type NetworkErrorCode =
  | 'ERR_INTERNET_DISCONNECTED'
  | 'ERR_NETWORK_CHANGED'
  | 'ERR_CONNECTION_FAILED'
  | 'ERR_NAME_NOT_RESOLVED';

interface NetworkInformationLike extends EventTarget {
  type?: string;
  effectiveType?: string;
}

interface NavigatorWithConnection extends Navigator {
  connection?: NetworkInformationLike;
  mozConnection?: NetworkInformationLike;
  webkitConnection?: NetworkInformationLike;
}

export interface OnlineStatusState {
  isOnline: boolean;
  networkChanged: boolean;
  connectionType: string;
  errorCode: NetworkErrorCode;
  lastChangedAt: number | null;
  clearNetworkChanged: () => void;
}

function getConnection(): NetworkInformationLike | undefined {
  if (typeof navigator === 'undefined') return undefined;
  const nav = navigator as NavigatorWithConnection;
  return nav.connection || nav.mozConnection || nav.webkitConnection;
}

function readConnectionLabel(): string {
  if (typeof navigator === 'undefined') return 'unknown';
  if (!navigator.onLine) return 'offline';
  const conn = getConnection();
  return conn?.type || conn?.effectiveType || 'online';
}

export function useOnlineStatus(): OnlineStatusState {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [networkChanged, setNetworkChanged] = useState(false);
  const [connectionType, setConnectionType] = useState<string>(readConnectionLabel);
  const [lastChangedAt, setLastChangedAt] = useState<number | null>(null);
  const prevTypeRef = useRef<string>(readConnectionLabel());
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const handleOnline = () => {
      const nextType = readConnectionLabel();
      const changed = prevTypeRef.current !== nextType;
      prevTypeRef.current = nextType;
      setIsOnline(true);
      setConnectionType(nextType);
      setLastChangedAt(Date.now());
      if (changed) {
        setNetworkChanged(false);
      }
      clearTimer();
    };

    const handleOffline = () => {
      prevTypeRef.current = 'offline';
      setIsOnline(false);
      setNetworkChanged(false);
      setConnectionType('offline');
      setLastChangedAt(Date.now());
      clearTimer();
    };

    const handleConnectionChange = () => {
      const nextType = readConnectionLabel();
      const prevType = prevTypeRef.current;
      prevTypeRef.current = nextType;
      setConnectionType(nextType);
      setLastChangedAt(Date.now());

      if (!navigator.onLine) {
        setIsOnline(false);
        setNetworkChanged(false);
        clearTimer();
        return;
      }

      if (prevType !== nextType && prevType !== 'unknown') {
        setNetworkChanged(true);
        clearTimer();
        timerRef.current = window.setTimeout(() => {
          setNetworkChanged(false);
        }, 4500);
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const conn = getConnection();
    if (conn && typeof conn.addEventListener === 'function') {
      conn.addEventListener('change', handleConnectionChange);
    }

    return () => {
      clearTimer();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (conn && typeof conn.removeEventListener === 'function') {
        conn.removeEventListener('change', handleConnectionChange);
      }
    };
  }, []);

  const clearNetworkChanged = () => setNetworkChanged(false);

  const errorCode: NetworkErrorCode = !isOnline
    ? 'ERR_INTERNET_DISCONNECTED'
    : networkChanged
    ? 'ERR_NETWORK_CHANGED'
    : 'ERR_CONNECTION_FAILED';

  return {
    isOnline,
    networkChanged,
    connectionType,
    errorCode,
    lastChangedAt,
    clearNetworkChanged,
  };
}
