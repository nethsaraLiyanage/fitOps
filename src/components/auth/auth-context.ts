import { createContext, useContext } from "react";

export type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

export type AuthContextValue = {
  user: AuthUser | null;
  /** Resolves to false when the credentials do not match a known account. */
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
};

export const AuthContext = createContext<AuthContextValue | null>(null);

/** Mirrors the server's requireRole("Administrator") routes, so Staff don't see controls the API will refuse. */
export function useIsAdmin() {
  return useAuth().user?.role === "Administrator";
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>");
  return context;
}
