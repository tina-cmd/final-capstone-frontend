"use client"

import { createContext, useContext, useState, useEffect, type ReactNode } from "react"
import { api, type LoginResponse } from "./api"

interface User {
  user_id: string
  name: string
  email?: string | null
  role?: "admin" | "personnel"
  created_at?: string
}

interface AuthContextType {
  user: User | null
  isLoading: boolean
  isAdmin: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem("token")
    const storedUser = localStorage.getItem("user")

    if (token && storedUser) {
      try {
        api.setToken(token) // Set token in API client
        const parsedUser = JSON.parse(storedUser)
        setUser(parsedUser)
      } catch (error) {
        console.error("Failed to parse stored user:", error)
        localStorage.removeItem("token")
        localStorage.removeItem("user")
      }
    }

    setIsLoading(false)
  }, [])

  const login = async (email: string, password: string) => {
    const response: LoginResponse = await api.login(email, password)
    api.setToken(response.access_token)
    setUser(response.user)
    localStorage.setItem("user", JSON.stringify(response.user))
    // Data will be loaded automatically by DataProvider
  }

  const register = async (name: string, email: string, password: string) => {
    const response: LoginResponse = await api.register({ name, email, password })
    api.setToken(response.access_token)
    setUser(response.user)
    localStorage.setItem("user", JSON.stringify(response.user))
    // Data will be loaded automatically by DataProvider
  }

  const logout = async () => {
    try {
      // Call server logout endpoint
      await api.logout()
    } catch (error) {
      console.error("Logout error:", error)
    } finally {
      // Always clear local state
      api.clearToken()
      setUser(null)
      localStorage.removeItem("user")
      
      // Show success notification
      const notification = document.createElement('div')
      notification.innerHTML = `
        <div style="
          position: fixed;
          top: 20px;
          right: 20px;
          background: linear-gradient(to right, #10b981, #059669);
          color: white;
          padding: 16px 24px;
          border-radius: 8px;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
          font-weight: 500;
          font-size: 14px;
          z-index: 9999;
          animation: slideIn 0.3s ease-out;
        " id="logout-notification">
          ✅ Logged out successfully!
        </div>
        <style>
          @keyframes slideIn {
            from {
              transform: translateX(400px);
              opacity: 0;
            }
            to {
              transform: translateX(0);
              opacity: 1;
            }
          }
          @keyframes slideOut {
            from {
              transform: translateX(0);
              opacity: 1;
            }
            to {
              transform: translateX(400px);
              opacity: 0;
            }
          }
        </style>
      `
      document.body.appendChild(notification)
      
      // Auto-dismiss and redirect after 2 seconds
      setTimeout(() => {
        const notif = document.getElementById('logout-notification')
        if (notif) {
          notif.style.animation = 'slideOut 0.3s ease-out'
          setTimeout(() => {
            notif.remove()
            window.location.href = "/login"
          }, 300)
        }
      }, 2000)
    }
  }

  const isAdmin = user?.role === "admin"

  return <AuthContext.Provider value={{ user, isLoading, isAdmin, login, register, logout }}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}
