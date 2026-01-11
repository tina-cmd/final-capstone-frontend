"use client"

import type React from "react"
import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
// --- MODIFICATION: Import Eye and EyeOff icons ---
import { Eye, EyeOff, Loader2 } from "lucide-react"
import { ErrorModal } from "@/components/error-modal"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [errorModalOpen, setErrorModalOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  // --- MODIFICATION: State to manage password visibility ---
  const [showPassword, setShowPassword] = useState(false)
  
  const { login } = useAuth()
  const navigate = useNavigate()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setIsLoading(true)

    try {
      await login(email, password)
      navigate("/dashboard")
    } catch (err: any) {
      console.error("Login error:", err)

      // Handle different error types
      let errorMessage = "Login failed. Please try again."
      if (err.message?.includes("401") || err.message?.includes("Unauthorized")) {
        errorMessage = "Invalid email or password. Please check your credentials and try again."
      } else if (err.message?.includes("422")) {
        errorMessage = "Please enter a valid email address and password."
      } else if (err.message?.includes("500")) {
        errorMessage = "Server error. Please try again later."
      } else if (err.message?.includes("Network")) {
        errorMessage = "Network error. Please check your connection and try again."
      } else {
        errorMessage = err.message || "Login failed. Please try again."
      }
      
      setError(errorMessage)
      setErrorModalOpen(true)
    } finally {
      setIsLoading(false)
    }
  }

  const togglePasswordVisibility = () => {
    setShowPassword((prev) => !prev)
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary">
            <img src="../../sonar.svg" alt="Chainsaw Detection Logo" className="h-8 w-8 text-primary" />
          </div>
          <div>
            <CardTitle className="text-2xl">Chainsaw Detection System</CardTitle>
            <CardDescription>Sign in to Chainsaw Detection System</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (error) setError("")
                }}
                required
              />
            </div>
            
            {/* --- MODIFICATION START: Password Input with Toggle --- */}
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  // Use the state to set the input type dynamically
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    if (error) setError("")
                  }}
                  required
                  className="pr-10" // Add padding to make space for the button
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                  onClick={togglePasswordVisibility}
                >
                  {/* Toggle between Eye and EyeOff icons */}
                  {showPassword ? (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
            </div>
            {/* --- MODIFICATION END: Password Input with Toggle --- */}
            
            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isLoading ? "Signing in..." : "Sign in"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Don't have an account?{" "}
              <Link to="/register" className="text-primary hover:underline">
                Sign up
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
      <ErrorModal
        open={errorModalOpen}
        onOpenChange={setErrorModalOpen}
        title="Login Error"
        message={error}
      />
    </div>
  )
}