import { createContext, useContext, useEffect, useState } from "react";
import { api, tokenStore } from "./api.js";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!tokenStore.get());

  useEffect(() => {
    if (tokenStore.get()) {
      api("/auth/me/").then(setUser).catch(() => tokenStore.clear()).finally(() => setReady(true));
    }
  }, []);

  async function login(username, password, doctorOnly = false) {
    const endpoint = doctorOnly ? "/auth/doctor-login/" : "/auth/login/";
    const t = await api(endpoint, { method: "POST", body: { username, password } });
    tokenStore.set(t.access);
    const me = await api("/auth/me/");
    setUser(me);
    return me;
  }
  async function register(data) {
    await api("/auth/register/", { method: "POST", body: data });
    return login(data.username, data.password);
  }
  const logout = () => { tokenStore.clear(); setUser(null); };

  return <Ctx.Provider value={{ user, setUser, ready, login, register, logout }}>{children}</Ctx.Provider>;
}
