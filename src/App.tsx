"use client"

import type React from "react"

import { Routes, Route, Navigate, useLocation } from "react-router-dom"
import { useAuth } from "./lib/auth-context"
import { DataProvider } from "./lib/data-context"
import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import LandingPage from "./pages/landing"
import LoginPage from "./pages/login"
import RegisterPage from "./pages/register"
import DashboardPage from "./pages/dashboard"
import DevicesPage from "./pages/devices"
import DetectionsPage from "./pages/detections"
import AnalyticsPage from "./pages/analytics"
import AdminPage from "./pages/admin"

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth()

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

function App() {
  const { user } = useAuth()
  const location = useLocation()
  const [isTransitioning, setIsTransitioning] = useState(false)

  // Show loading indicator on route changes
  useEffect(() => {
    setIsTransitioning(true)
    const timer = setTimeout(() => setIsTransitioning(false), 300)
    return () => clearTimeout(timer)
  }, [location.pathname])

  return (
    <DataProvider>
      {/* Page transition loader */}
      {isTransitioning && (
        <div className="fixed top-0 left-0 right-0 z-[10001] h-1 bg-primary/20">
          <div className="h-full bg-primary animate-[loading_0.3s_ease-in-out]" style={{
            animation: 'loading 0.3s ease-in-out forwards',
          }} />
        </div>
      )}
      <style>{`
        @keyframes loading {
          0% { width: 0%; }
          100% { width: 100%; }
        }
      `}</style>
      <Routes>
      <Route path="/" element={user ? <Navigate to="/dashboard" replace /> : <LandingPage />} />
      <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <LoginPage />} />
      <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <RegisterPage />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/detections"
        element={
          <ProtectedRoute>
            <DetectionsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/devices"
        element={
          <ProtectedRoute>
            <DevicesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/analytics"
        element={
          <ProtectedRoute>
            <AnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminPage />
          </ProtectedRoute>
        }
      />
    </Routes>
    </DataProvider>
  )
}

export default App
