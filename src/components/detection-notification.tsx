"use client"

import { useEffect, useState } from "react"
import { type Detection } from "@/lib/api"
import { AlertCircle, X } from "lucide-react"
import { format } from "date-fns"

interface DetectionNotificationProps {
  detection: Detection
  onDismiss: () => void
  autoHideDuration?: number
}

export function DetectionNotification({ 
  detection, 
  onDismiss, 
  autoHideDuration = 4000 
}: DetectionNotificationProps) {
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    // Trigger slide-in animation
    setTimeout(() => setIsVisible(true), 20)

    // Auto-dismiss after duration
    const timer = setTimeout(() => {
      setIsVisible(false)
      setTimeout(onDismiss, 3000) // Wait for slide-out animation
    }, autoHideDuration)

    return () => clearTimeout(timer)
  }, [autoHideDuration, onDismiss])

  const handleDismiss = () => {
    setIsVisible(false)
    setTimeout(onDismiss, 3000)
  }

  return (
    <div
      className={`fixed right-4 bg-white border-l-4 border-red-500 shadow-lg rounded-lg p-4 w-80 z-50 transition-all duration-300 ${
        isVisible ? "translate-x-0 opacity-100" : "translate-x-full opacity-0"
      }`}
      style={{ 
        top: `${4 + (Math.random() * 10)}rem` // Slight vertical offset for stacking
      }}
    >
      <div className="flex items-start gap-3">
        <div className="flex-shrink-0">
          <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
            <AlertCircle className="h-5 w-5 text-red-600" />
          </div>
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-1">
            <h4 className="text-sm font-semibold text-gray-900">
              New Detection Alert
            </h4>
            <button
              onClick={handleDismiss}
              className="text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          
          <div className="space-y-1 text-xs text-gray-600">
            <p>
              <span className="font-medium">Device:</span> {detection.device_id}
            </p>
            <p>
              <span className="font-medium">Time:</span> {format(new Date(detection.detected_at), "HH:mm:ss")}
            </p>
            <p>
              <span className="font-medium">Location:</span>{" "}
              {detection.detection_latitude.toFixed(4)}, {detection.detection_longitude.toFixed(4)}
            </p>
            <p>
              <span className="font-medium">Confidence:</span>{" "}
              {(detection.ml_confidence * 100).toFixed(1)}%
            </p>
          </div>
        </div>
      </div>
      
      {/* Progress bar for auto-dismiss */}
      <div className="absolute bottom-0 left-0 right-0 h-1 bg-gray-200 rounded-b-lg overflow-hidden">
        <div
          className="h-full bg-red-500 animate-shrink"
          style={{
            animation: `shrink ${autoHideDuration}ms linear forwards`
          }}
        />
      </div>
    </div>
  )
}
