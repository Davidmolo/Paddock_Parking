"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { PENDING_MODAL_SESSION_KEY } from "@/lib/admin-session";
import { endpoints, type AuthUser, type Property } from "@/lib/api";
import { isBookablePropertyId, LIVE_PROPERTY_ORDER } from "@/lib/yards";

type AppContextValue = {
  user: AuthUser | null;
  token: string | null;
  properties: Property[];
  propertyId: string | "all";
  setPropertyId: (id: string | "all") => void;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  refreshProperties: () => Promise<void>;
  setUser: (user: AuthUser) => void;
  ready: boolean;
};

const AppContext = createContext<AppContextValue | null>(null);

function listedProperties(props: Property[]) {
  return props
    .filter((p) => isBookablePropertyId(p.id))
    .sort((a, b) => {
      const ai = LIVE_PROPERTY_ORDER.indexOf(a.id as (typeof LIVE_PROPERTY_ORDER)[number]);
      const bi = LIVE_PROPERTY_ORDER.indexOf(b.id as (typeof LIVE_PROPERTY_ORDER)[number]);
      return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
    });
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [properties, setProperties] = useState<Property[]>([]);
  const [propertyId, setPropertyIdState] = useState<string | "all">("all");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const savedToken = localStorage.getItem("pp_token");
    const savedProperty = localStorage.getItem("pp_property") as
      | string
      | null;
    if (savedProperty)
      setPropertyIdState(savedProperty === "all" ? "all" : savedProperty);

    async function boot() {
      if (!savedToken) {
        setReady(true);
        return;
      }
      setToken(savedToken);
      try {
        const [me, props] = await Promise.all([
          endpoints.me(),
          endpoints.properties(),
        ]);
        setUserState(me);
        setProperties(listedProperties(props));
        if (
          savedProperty &&
          savedProperty !== "all" &&
          !isBookablePropertyId(savedProperty)
        ) {
          setPropertyIdState("all");
          localStorage.setItem("pp_property", "all");
        }
      } catch {
        localStorage.removeItem("pp_token");
        sessionStorage.removeItem(PENDING_MODAL_SESSION_KEY);
        setToken(null);
        setUserState(null);
      } finally {
        setReady(true);
      }
    }
    void boot();
  }, []);

  const setPropertyId = useCallback((id: string | "all") => {
    setPropertyIdState(id);
    localStorage.setItem("pp_property", id);
  }, []);

  const setUser = useCallback((next: AuthUser) => {
    setUserState(next);
  }, []);

  const refreshUser = useCallback(async () => {
    const me = await endpoints.me();
    setUserState(me);
  }, []);

  const refreshProperties = useCallback(async () => {
    const props = await endpoints.properties();
    setProperties(listedProperties(props));
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const res = await endpoints.login({ username, password });
    sessionStorage.removeItem(PENDING_MODAL_SESSION_KEY);
    localStorage.setItem("pp_token", res.token);
    setToken(res.token);
    setUserState(res.user);
    const props = await endpoints.properties();
    setProperties(listedProperties(props));
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(PENDING_MODAL_SESSION_KEY);
    localStorage.removeItem("pp_token");
    setToken(null);
    setUserState(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      properties,
      propertyId,
      setPropertyId,
      login,
      logout,
      refreshUser,
      refreshProperties,
      setUser,
      ready,
    }),
    [
      user,
      token,
      properties,
      propertyId,
      setPropertyId,
      login,
      logout,
      refreshUser,
      refreshProperties,
      setUser,
      ready,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
