"use client"

import { useState, useEffect } from "react"
import { api, type Detection } from "@/lib/api"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { AlertCircle, MapPin, Clock, Zap, CheckCircle, AlertTriangle } from "lucide-react"

interface DetectionModalProps {
  detection: Detection | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdate: () => void
}

export function DetectionModal({ detection, open, onOpenChange, onUpdate }: DetectionModalProps) {
  const [notes, setNotes] = useState("")
  const [isLoading, setIsLoading] = useState(false)

  // Update form state when detection changes or modal opens
  useEffect(() => {
    if (detection && open) {
      setNotes(detection.action_notes || "")
    }
  }, [detection, open])

  const handleSubmit = async () => {
    if (!detection) return

    setIsLoading(true)
    try {
      // Determine next status
      let nextStatus: "pending" | "addressed" | "not_addressed"
      if (detection.action_status === "not_addressed") {
        nextStatus = "pending"
      } else if (detection.action_status === "pending") {
        nextStatus = "addressed"
      } else {
        nextStatus = detection.action_status // Keep same if already addressed
      }
      
      await api.updateDetection(detection.id, {
        action_status: nextStatus,
        action_notes: notes,
      })
      
      onUpdate()
      onOpenChange(false)
    } catch (error: any) {
      console.error("Failed to update detection:", error)
      alert("Error updating detection. Check console for details.")
    } finally {
      setIsLoading(false)
    }
  }

  if (!detection) return null

  const detectionDate = new Date(detection.detected_at)
  const timeStr = detectionDate.toLocaleString('en-US', { 
    month: 'short', 
    day: 'numeric', 
    hour: 'numeric', 
    minute: '2-digit', 
    second: '2-digit',
    hour12: true 
  })
  
  const confidencePercent = (detection.ml_confidence * 100).toFixed(1)
  const confidenceStatus = Number(confidencePercent) > 80 ? "high" : Number(confidencePercent) > 50 ? "medium" : "low"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="pb-2">
          <div className="flex items-center justify-between gap-2">
            <DialogTitle className="text-lg">Detection Alert</DialogTitle>
            <div className={`flex items-center gap-1.5 px-2 py-1 rounded-full border text-xs ${
              detection.action_status === "addressed" 
                ? "bg-green-500/10 border-green-500/30" 
                : detection.action_status === "pending"
                  ? "bg-yellow-500/10 border-yellow-500/30"
                  : "bg-red-500/10 border-red-500/30"
            }`}>
              {detection.action_status === "addressed" ? (
                <CheckCircle className="h-3 w-3 text-green-600" />
              ) : detection.action_status === "pending" ? (
                <AlertTriangle className="h-3 w-3 text-yellow-600" />
              ) : (
                <AlertCircle className="h-3 w-3 text-red-600" />
              )}
              <span className={`font-medium ${
                detection.action_status === "addressed" 
                  ? "text-green-600" 
                  : detection.action_status === "pending"
                    ? "text-yellow-600"
                    : "text-red-600"
              }`}>
                {detection.action_status === "addressed" 
                  ? "Addressed" 
                  : detection.action_status === "pending"
                    ? "pending"
                    : "not_addressed"
                }
              </span>
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-2.5">
          {/* Detection ID & Confidence Section */}
          <div className="grid grid-cols-2 gap-2">
            <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">ID</p>
              <p className="font-mono text-xs font-medium mt-0.5 text-slate-900 dark:text-slate-100">#{detection.id}</p>
            </div>
            
            <div className={`rounded-lg p-2 border ${
              confidenceStatus === "high" 
                ? "bg-red-50 dark:bg-slate-900 border-red-200/50 dark:border-slate-700" 
                : confidenceStatus === "medium"
                  ? "bg-orange-50 dark:bg-slate-900 border-orange-200/50 dark:border-slate-700"
                  : "bg-yellow-50 dark:bg-slate-900 border-yellow-200/50 dark:border-slate-700"
            }`}>
              <div className="flex items-center gap-1">
                <Zap className={`h-3 w-3 ${
                  confidenceStatus === "high" 
                    ? "text-red-600" 
                    : confidenceStatus === "medium"
                      ? "text-orange-600"
                      : "text-yellow-600"
                }`} />
                <span className="text-xs font-semibold uppercase tracking-wider">Conf</span>
              </div>
              <p className={`text-base font-bold mt-0.5 ${
                confidenceStatus === "high" 
                  ? "text-red-600" 
                  : confidenceStatus === "medium"
                    ? "text-orange-600"
                    : "text-yellow-600"
              }`}>{confidencePercent}%</p>
            </div>
          </div>

          {/* Time Section */}
          <div className="bg-purple-50 dark:bg-slate-800 rounded-lg p-2 border border-purple-200/50 dark:border-slate-700">
            <div className="flex items-center gap-1.5">
              <Clock className="h-3 w-3 text-purple-600 dark:text-purple-400" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Detected</span>
            </div>
            <p className="text-xs font-medium mt-1 text-slate-900 dark:text-slate-100">{timeStr}</p>
          </div>

          {/* Location Section */}
          <div className="bg-blue-50 dark:bg-slate-800 rounded-lg p-2 border border-blue-200/50 dark:border-slate-700">
            <div className="flex items-center gap-1.5 mb-1">
              <MapPin className="h-3 w-3 text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Location</span>
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600 dark:text-slate-400">Lat</span>
                <span className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100">{detection.detection_latitude.toFixed(5)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600 dark:text-slate-400">Lon</span>
                <span className="font-mono text-xs font-medium text-slate-900 dark:text-slate-100">{detection.detection_longitude.toFixed(5)}</span>
              </div>
            </div>
          </div>

          {/* Device Section */}
          <div className="bg-slate-50 dark:bg-slate-800 rounded-lg p-2 border border-slate-200/50 dark:border-slate-700">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Device</p>
            <p className="font-mono text-xs font-medium mt-0.5 text-slate-900 dark:text-slate-100">{detection.device_id}</p>
          </div>

          {/* Notes Section */}
          <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-700">
            <Label htmlFor="notes" className="text-xs font-semibold text-slate-700 dark:text-slate-200">Notes (Optional)</Label>
            <Textarea
              id="notes"
              placeholder="Add notes..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              className="resize-none text-xs bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={isLoading}>
            {isLoading 
              ? "Saving..." 
              : detection?.action_status === "not_addressed" 
                ? "Take Action" 
                : detection?.action_status === "pending"
                  ? "Mark Addressed"
                  : "Save Changes"
            }
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
