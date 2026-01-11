import React, { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import { api } from "@/lib/api"
import { Eye, EyeOff, Loader2, CheckCircle, AlertCircle, Lock } from "lucide-react"

interface ChangePasswordModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export const ChangePasswordModal: React.FC<ChangePasswordModalProps> = ({ open, onOpenChange }) => {
  const [oldPassword, setOldPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showOldPassword, setShowOldPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)

  // Smart password matching validation
  const passwordsMatch = newPassword.length > 0 && confirmPassword.length > 0 && newPassword === confirmPassword
  const passwordsMismatch = newPassword.length > 0 && confirmPassword.length > 0 && newPassword !== confirmPassword
  const isNewPasswordValid = newPassword.length >= 8
  
  // Button should be enabled only if: old password entered AND new passwords match AND new password is valid (8+ chars)
  const isButtonEnabled = oldPassword.trim().length > 0 && passwordsMatch && isNewPasswordValid && !isLoading

  const validatePasswords = () => {
    if (!oldPassword.trim()) {
      setMessage({ type: "error", text: "Old password is required" })
      return false
    }
    if (!newPassword.trim()) {
      setMessage({ type: "error", text: "New password is required" })
      return false
    }
    if (!confirmPassword.trim()) {
      setMessage({ type: "error", text: "Please confirm your new password" })
      return false
    }
    if (newPassword.length < 8) {
      setMessage({ type: "error", text: "New password must be at least 8 characters long" })
      return false
    }
    if (oldPassword === newPassword) {
      setMessage({ type: "error", text: "New password must be different from old password" })
      return false
    }
    if (newPassword !== confirmPassword) {
      setMessage({ type: "error", text: "Passwords do not match" })
      return false
    }
    return true
  }

  const handleChangePassword = async () => {
    setMessage(null)

    if (!validatePasswords()) {
      return
    }

    try {
      setIsLoading(true)
      const response = await api.changePassword(oldPassword, newPassword)

      setMessage({ type: "success", text: response.message || "Password changed successfully!" })

      // Clear form and close after 2 seconds
      setTimeout(() => {
        setOldPassword("")
        setNewPassword("")
        setConfirmPassword("")
        setMessage(null)
        onOpenChange(false)
      }, 2000)
    } catch (error: any) {
      console.error("Password change error:", error)
      const errorMessage = error.message || "Failed to change password"

      if (errorMessage.includes("401")) {
        setMessage({ type: "error", text: "Old password is incorrect" })
      } else if (errorMessage.includes("422")) {
        setMessage({ type: "error", text: "Invalid password format" })
      } else {
        setMessage({ type: "error", text: errorMessage })
      }
    } finally {
      setIsLoading(false)
    }
  }

  const handleClose = () => {
    if (!isLoading) {
      setOldPassword("")
      setNewPassword("")
      setConfirmPassword("")
      setMessage(null)
      onOpenChange(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-950">
              <Lock className="h-5 w-5 text-amber-600 dark:text-amber-400" />
            </div>
            <DialogTitle>Change Password</DialogTitle>
          </div>
        </DialogHeader>

        <div className="space-y-2.5 py-2">
          {/* Old Password Section */}
          <div className="rounded-lg bg-slate-50 dark:bg-slate-900 p-2">
            <Label htmlFor="old-password" className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              Old Password
            </Label>
            <div className="relative mt-1.5">
              <Input
                id="old-password"
                type={showOldPassword ? "text" : "password"}
                placeholder="Enter your current password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                disabled={isLoading}
                className="pr-10 text-sm bg-background dark:bg-slate-800 border-slate-200 dark:border-slate-700"
              />
              <button
                type="button"
                onClick={() => setShowOldPassword(!showOldPassword)}
                disabled={isLoading}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
              >
                {showOldPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          {/* New Password Section */}
          <div className={`rounded-lg p-2 transition-colors ${
            isNewPasswordValid
              ? "bg-green-50 dark:bg-green-950"
              : "bg-background"
          }`}>
            <Label htmlFor="new-password" className={`text-xs font-semibold uppercase tracking-wide ${
              newPassword.length > 0 && isNewPasswordValid
                ? "text-green-700 dark:text-green-300"
                : "text-foreground"
            }`}>
              New Password
            </Label>
            <div className="relative mt-1.5">
              <Input
                id="new-password"
                type={showNewPassword ? "text" : "password"}
                placeholder="Enter your new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={isLoading}
                className={`pr-10 text-sm bg-background dark:bg-slate-800 transition-colors ${
                  newPassword.length > 0
                    ? isNewPasswordValid
                      ? "border-green-400 dark:border-green-600"
                      : "border-red-400 dark:border-red-600"
                    : "border-border"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowNewPassword(!showNewPassword)}
                disabled={isLoading}
                className={`absolute right-3 top-1/2 -translate-y-1/2 transition-colors ${
                  newPassword.length > 0
                    ? isNewPasswordValid
                      ? "text-green-500 hover:text-green-600 dark:hover:text-green-300"
                      : "text-red-500 hover:text-red-600 dark:hover:text-red-300"
                    : "text-gray-400 hover:text-gray-500"
                }`}
              >
                {showNewPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            {newPassword.length > 0 && !isNewPasswordValid && (
              <p className="text-xs text-red-600 dark:text-red-300 mt-1">Minimum 8 characters required</p>
            )}
            {newPassword.length > 0 && isNewPasswordValid && (
              <p className="text-xs text-green-600 dark:text-green-300 mt-1 flex items-center gap-1">
                <CheckCircle className="h-3 w-3" /> Password valid
              </p>
            )}
          </div>

          {/* Confirm Password Section */}
          <div className={`rounded-lg p-2 transition-colors ${
            passwordsMatch
              ? "bg-green-50 dark:bg-green-950"
              : "bg-background"
          }`}>
            <Label htmlFor="confirm-password" className={`text-xs font-semibold uppercase tracking-wide ${
              passwordsMatch
                ? "text-green-700 dark:text-green-300"
                : "text-foreground"
            }`}>
              Confirm Password
            </Label>
            <div className="relative mt-1.5">
              <Input
                id="confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                placeholder="Re-enter your new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={isLoading}
                className={`pr-10 text-sm bg-background dark:bg-slate-800 transition-colors ${
                  confirmPassword.length > 0
                    ? passwordsMatch
                      ? "border-green-400 dark:border-green-600"
                      : "border-red-400 dark:border-red-600"
                    : "border-border"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                disabled={isLoading}
                className={`absolute right-3 top-1/2 -translate-y-1/2 transition-colors ${
                  passwordsMatch
                    ? "text-green-500 hover:text-green-600 dark:hover:text-green-300"
                    : passwordsMismatch
                    ? "text-red-500 hover:text-red-600 dark:hover:text-red-300"
                    : "text-gray-400 hover:text-gray-500"
                }`}
              >
                {showConfirmPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
            {confirmPassword.length > 0 && passwordsMismatch && (
              <p className="text-xs text-red-600 dark:text-red-300 mt-1 flex items-center gap-1">
                <AlertCircle className="h-3 w-3" /> Passwords do not match
              </p>
            )}
            {confirmPassword.length > 0 && passwordsMatch && (
              <p className="text-xs text-green-600 dark:text-green-300 mt-1 flex items-center gap-1">
                <CheckCircle className="h-3 w-3" /> Passwords match
              </p>
            )}
          </div>

          {/* Message Display */}
          {message && (
            <div
              className={`flex items-center gap-2.5 rounded-lg p-2.5 text-xs font-medium transition-all ${
                message.type === "success"
                  ? "bg-green-100 dark:bg-green-950 text-green-800 dark:text-green-200"
                  : "bg-red-100 dark:bg-red-950 text-red-800 dark:text-red-200"
              }`}
            >
              {message.type === "success" ? (
                <CheckCircle className="h-4 w-4 flex-shrink-0 text-green-600 dark:text-green-400" />
              ) : (
                <AlertCircle className="h-4 w-4 flex-shrink-0 text-red-600 dark:text-red-400" />
              )}
              <span>{message.text}</span>
            </div>
          )}
        </div>

        <div className="flex gap-2 justify-end mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isLoading}
            className="text-xs"
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleChangePassword}
            disabled={!isButtonEnabled}
            className="bg-amber-600 hover:bg-amber-700 dark:bg-amber-700 dark:hover:bg-amber-800 disabled:bg-gray-400 disabled:hover:bg-gray-400 dark:disabled:bg-gray-600 dark:disabled:hover:bg-gray-600 text-xs gap-2 transition-colors"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Changing...
              </>
            ) : (
              "Change Password"
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
