import { useState, useEffect, useCallback } from "react";
import { getToken, getStoredUser, clearAuth, fetchMe, type AuthUser } from "@/lib/auth";

export function useAuth() {
  const [user, setUser] = useState<AuthUser | null>(getStoredUser());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setLoading(false);
      return;
    }

    fetchMe()
      .then((u) => {
        setUser(u);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  }, []);

  const logout = useCallback(() => {
    clearAuth();
    setUser(null);
    window.location.href = "/";
  }, []);

  const setAuthUser = useCallback((u: AuthUser) => {
    setUser(u);
  }, []);

  return { user, loading, logout, setAuthUser };
}
