import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { api, authEvents, post } from "../lib/api"

const AuthContext = createContext()

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [plan, setPlan] = useState("free")
  const [workspace, setWorkspace] = useState(null)
  const [limits, setLimits] = useState(null)
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()

  const refresh = useCallback(async () => {
    try {
      const me = await api("/me")
      setUser(me.user)
      setPlan(me.plan)
      setWorkspace(me.workspace)
      setLimits(me.limits)
    } catch (err) {
      if (err.status === 401) setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // Left over from the earlier browser-only demo login.
    for (const key of ["user", "subscription", "cyberrest_admin_users", "cyberrest_admin_policies", "cyberrest_admin_logs"]) localStorage.removeItem(key)
    refresh()
    const signedOut = () => setUser(null)
    authEvents.addEventListener("signed-out", signedOut)
    authEvents.addEventListener("must-enroll", refresh)
    return () => {
      authEvents.removeEventListener("signed-out", signedOut)
      authEvents.removeEventListener("must-enroll", refresh)
    }
  }, [refresh])

  const value = useMemo(() => {
    const signIn = async (path, body) => {
      const { user: next } = await post(path, body)
      setUser(next)
      refresh()
      return next
    }
    return {
      user,
      plan,
      workspace,
      limits,
      loading,
      refresh,
      setUser,
      isAdmin: user?.role === "admin",
      login: (email, password, code) => signIn("/auth/login", { email, password, code }),
      register: (details) => signIn("/auth/register", details),
      logout: async () => {
        await post("/auth/logout").catch(() => {})
        setUser(null)
        navigate("/login")
      },
    }
  }, [user, plan, workspace, limits, loading, refresh, navigate])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
