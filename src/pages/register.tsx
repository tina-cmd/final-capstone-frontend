"use client"

import type React from "react"

import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useAuth } from "@/lib/auth-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Loader2, Eye, EyeOff, CheckCircle, AlertCircle } from "lucide-react"
import { ErrorModal } from "@/components/error-modal"

export default function RegisterPage() {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState("")
  const [errorModalOpen, setErrorModalOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")
  const { register } = useAuth()
  const navigate = useNavigate()

  // Smart password validation
  const passwordsMatch = password.length > 0 && confirmPassword.length > 0 && password === confirmPassword
  const passwordsMismatch = password.length > 0 && confirmPassword.length > 0 && password !== confirmPassword
  const isPasswordValid = password.length >= 8

  // Button enabled only if all fields filled and passwords match and length is valid
  const isButtonEnabled = name.trim().length > 0 && email.trim().length > 0 && passwordsMatch && isPasswordValid && !isLoading

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSuccessMessage("")

    if (password !== confirmPassword) {
      setError("Passwords do not match")
      setErrorModalOpen(true)
      return
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters")
      setErrorModalOpen(true)
      return
    }

    setIsLoading(true)

    try {
      await register(name, email, password)
      setSuccessMessage("Account created successfully! Redirecting...")
      setTimeout(() => navigate("/dashboard"), 1500)
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Registration failed"
      setError(errorMessage)
      setErrorModalOpen(true)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary">
            <img src="../../sonar.svg" alt="Chainsaw Detection Logo" className="h-8 w-8 text-primary" />
          </div>
          <div>
            <CardTitle className="text-2xl">Create Account</CardTitle>
            <CardDescription>Sign up to start monitoring devices</CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input
                id="name"
                type="text"
                placeholder="Enter your full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className={`rounded-lg p-2 transition-colors ${
                password.length > 0 && isPasswordValid
                  ? "bg-green-50 dark:bg-green-950"
                  : "bg-background"
              }`}>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Create a password (min 8 characters)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className={`pr-10 text-sm bg-background dark:bg-slate-800 transition-colors ${
                      password.length > 0
                        ? isPasswordValid
                          ? "border-green-400 dark:border-green-600"
                          : "border-red-400 dark:border-red-600"
                        : ""
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 transition-colors ${
                      password.length > 0 && isPasswordValid
                        ? "text-green-500 hover:text-green-600 dark:hover:text-green-300"
                        : password.length > 0 && !isPasswordValid
                        ? "text-red-500 hover:text-red-600 dark:hover:text-red-300"
                        : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    }`}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {password.length > 0 && !isPasswordValid && (
                  <p className="text-xs text-red-600 dark:text-red-300 mt-1.5 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" /> Minimum 8 characters required
                  </p>
                )}
                {password.length > 0 && isPasswordValid && (
                  <p className="text-xs text-green-600 dark:text-green-300 mt-1.5 flex items-center gap-1">
                    <CheckCircle className="h-3 w-3" /> Password valid
                  </p>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm Password</Label>
              <div className={`rounded-lg p-2 transition-colors ${
                confirmPassword.length > 0 && passwordsMatch
                  ? "bg-green-50 dark:bg-green-950"
                  : confirmPassword.length > 0 && passwordsMismatch
                  ? "bg-red-50 dark:bg-red-950"
                  : "bg-background"
              }`}>
                <div className="relative">
                  <Input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    placeholder="Confirm your password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className={`pr-10 text-sm bg-background dark:bg-slate-800 transition-colors ${
                      confirmPassword.length > 0
                        ? passwordsMatch
                          ? "border-green-400 dark:border-green-600"
                          : passwordsMismatch
                          ? "border-red-400 dark:border-red-600"
                          : ""
                        : ""
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 transition-colors ${
                      confirmPassword.length > 0 && passwordsMatch
                        ? "text-green-500 hover:text-green-600 dark:hover:text-green-300"
                        : confirmPassword.length > 0 && passwordsMismatch
                        ? "text-red-500 hover:text-red-600 dark:hover:text-red-300"
                        : "text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    }`}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {confirmPassword.length > 0 && passwordsMismatch && (
                  <p className="text-xs text-red-600 dark:text-red-300 mt-1.5 flex items-center gap-1">
                    <AlertCircle className="h-3 w-3" /> Passwords do not match
                  </p>
                )}
                {confirmPassword.length > 0 && passwordsMatch && (
                  <p className="text-xs text-green-600 dark:text-green-300 mt-1.5 flex items-center gap-1">
                    <CheckCircle className="h-3 w-3" /> Passwords match
                  </p>
                )}
              </div>
            </div>
            {successMessage && (
              <p className="text-sm text-green-600 font-medium">{successMessage}</p>
            )}
            <Button 
              type="submit" 
              className="w-full bg-primary hover:bg-primary/90 disabled:bg-gray-400 disabled:hover:bg-gray-400 dark:disabled:bg-gray-600 dark:disabled:hover:bg-gray-600 transition-colors"
              disabled={!isButtonEnabled}
            >
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {isLoading ? "Creating account..." : "Create account"}
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Already have an account?{" "}
              <Link to="/login" className="text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
      <ErrorModal
        open={errorModalOpen}
        onOpenChange={setErrorModalOpen}
        title="Registration Error"
        message={error}
      />
    </div>
  )
}
