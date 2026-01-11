"use client"

import { useState, useEffect } from "react"
import { DashboardLayout } from "@/components/dashboard-layout"
import { DetectionModal } from "@/components/detection-modal"
import { api, type Detection } from "@/lib/api"
import { useData } from "@/lib/data-context"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AlertCircle, Clock, MapPin, RefreshCw, TrendingUp, ChevronRight, CheckSquare, Square, Loader2 } from "lucide-react"
import { format } from "date-fns"

type TimeFilter = "today" | "last-24h" | "this-week" | "custom"
type StatusFilter = "all" | "not_addressed" | "pending"

interface RealtimeEvent {
  type: string
  action: string
  data: Detection
  timestamp: string
}

export default function DetectionsPage() {
  const { detections: allDetections, isLoading, refreshDetections } = useData()
  
  const [selectedDetection, setSelectedDetection] = useState<Detection | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [timeFilter, setTimeFilter] = useState<TimeFilter>("last-24h")  // Changed from "today" to "last-24h"
  const [customDate, setCustomDate] = useState<string>("")  // For custom date filter
  const [customStartDate, setCustomStartDate] = useState<string>(format(new Date(new Date().getTime() - 7 * 24 * 60 * 60 * 1000), "yyyy-MM-dd"))
  const [customEndDate, setCustomEndDate] = useState<string>(format(new Date(), "yyyy-MM-dd"))
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [deviceFilter, setDeviceFilter] = useState<string>("all")
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set())
  const [isBulkProcessing, setIsBulkProcessing] = useState(false)
  const [bulkMessage, setBulkMessage] = useState<{ type: "success" | "error"; text: string } | null>(null)
  const [bulkNotes, setBulkNotes] = useState<string>("")
  const [showBulkNotesModal, setShowBulkNotesModal] = useState<"pending" | "addressed" | null>(null)

  // Filter to only active detections (not_addressed + pending)
  const detections = allDetections.filter(
    (d) => d.action_status === "not_addressed" || d.action_status === "pending"
  )

  // Extract unique device IDs
  const devices = Array.from(new Set(allDetections.map(d => d.device_id)))

  const loadDetections = async () => {
    setIsRefreshing(true)
    try {
      await refreshDetections()
    } catch (error) {
      console.error('Failed to refresh detections:', error)
    } finally {
      setIsRefreshing(false)
    }
  }

  // Filter detections based on time, status, and device
  const filteredDetections = detections.filter((detection) => {
    const detectionDate = new Date(detection.detected_at)
    const now = new Date()
    
    // Time filter
    let timeMatch = false
    if (timeFilter === "today") {
      timeMatch = detectionDate.toDateString() === now.toDateString()
    } else if (timeFilter === "last-24h") {
      const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)
      timeMatch = detectionDate >= twentyFourHoursAgo
    } else if (timeFilter === "this-week") {
      const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      timeMatch = detectionDate >= weekAgo
    } else if (timeFilter === "custom") {
      // Custom date range: match between start and end dates
      if (customStartDate && customEndDate) {
        const startDate = new Date(`${customStartDate}T00:00:00`)
        const endDate = new Date(`${customEndDate}T23:59:59`)
        timeMatch = detectionDate >= startDate && detectionDate <= endDate
      }
    }
    
    // Status filter
    const statusMatch = statusFilter === "all" || detection.action_status === statusFilter
    
    // Device filter
    const deviceMatch = deviceFilter === "all" || detection.device_id === deviceFilter
    
    return timeMatch && statusMatch && deviceMatch
  })

  // Sort by: urgent first (not_addressed), then by confidence, then by time
  const sortedDetections = [...filteredDetections].sort((a, b) => {
    // Urgent first
    if (a.action_status === "not_addressed" && b.action_status !== "not_addressed") return -1
    if (a.action_status !== "not_addressed" && b.action_status === "not_addressed") return 1
    
    // Then by confidence
    if (a.ml_confidence !== b.ml_confidence) {
      return b.ml_confidence - a.ml_confidence
    }
    
    // Then by time (newest first)
    return new Date(b.detected_at).getTime() - new Date(a.detected_at).getTime()
  })

  // Calculate stats
  const stats = {
    total: sortedDetections.length,
    urgent: sortedDetections.filter(d => d.action_status === "not_addressed").length,
    pending: sortedDetections.filter(d => d.action_status === "pending").length,
    highConfidence: sortedDetections.filter(d => d.ml_confidence >= 0.9).length
  }

  // Determine what bulk actions to show based on selected detections
  const getSelectedDetectionsStatus = () => {
    const selectedDetections = sortedDetections.filter(d => selectedIds.has(d.id))
    const statuses = selectedDetections.map(d => d.action_status)
    
    const hasNotAddressed = statuses.includes("not_addressed")
    const hasPending = statuses.includes("pending")
    const hasAddressed = statuses.includes("addressed")
    
    // All not_addressed -> show "Mark Pending"
    if (hasNotAddressed && !hasPending && !hasAddressed) {
      return { primary: "pending", showBoth: false }
    }
    // All pending -> show "Mark Addressed"
    if (hasPending && !hasNotAddressed && !hasAddressed) {
      return { primary: "addressed", showBoth: false }
    }
    // Mixed or all addressed -> show both options
    return { primary: "pending", showBoth: true }
  }

  const selectionStatus = selectedIds.size > 0 ? getSelectedDetectionsStatus() : null

  const handleDetectionUpdate = () => {
    loadDetections()
  }

  const toggleDetectionSelection = (id: number, event: React.MouseEvent) => {
    event.stopPropagation()
    const newSelected = new Set(selectedIds)
    if (newSelected.has(id)) {
      newSelected.delete(id)
    } else {
      newSelected.add(id)
    }
    setSelectedIds(newSelected)
  }

  const toggleSelectAll = () => {
    if (selectedIds.size === sortedDetections.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(sortedDetections.map(d => d.id)))
    }
  }

  const handleBulkStatusUpdate = async (newStatus: "pending" | "addressed", notes: string = "") => {
    if (selectedIds.size === 0) {
      setBulkMessage({ type: "error", text: "Please select at least one detection" })
      return
    }

    try {
      setIsBulkProcessing(true)
      let successCount = 0
      let errorCount = 0

      for (const detectionId of selectedIds) {
        try {
          await api.updateDetection(detectionId, {
            action_status: newStatus,
            action_notes: notes || `Bulk updated to ${newStatus}`
          })
          successCount++
        } catch (error) {
          console.error(`Failed to update detection ${detectionId}:`, error)
          errorCount++
        }
      }

      // Refresh detections
      await refreshDetections()
      setSelectedIds(new Set())
      setBulkNotes("")
      setShowBulkNotesModal(null)

      // Change filter to "all" to show updated detections
      // This prevents confusion when detections "disappear" after status change
      setStatusFilter("all")

      if (errorCount === 0) {
        setBulkMessage({ 
          type: "success", 
          text: `Successfully updated ${successCount} detection(s) to ${newStatus}. Filter changed to "All" to show updated records.` 
        })
      } else {
        setBulkMessage({ 
          type: "error", 
          text: `Updated ${successCount} detection(s), failed to update ${errorCount}` 
        })
      }

      setTimeout(() => setBulkMessage(null), 5000)
    } catch (error) {
      console.error("Bulk update error:", error)
      setBulkMessage({ type: "error", text: "Failed to update detections" })
    } finally {
      setIsBulkProcessing(false)
    }
  }

  const getTimeAgo = (dateString: string) => {
    const date = new Date(dateString)
    const now = new Date()
    const diffMs = now.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    
    if (diffMins < 1) return "Just now"
    if (diffMins < 60) return `${diffMins} min ago`
    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return `${diffHours}h ago`
    return format(date, "MMM d, HH:mm")
  }

  return (
    <DashboardLayout>
      <div className="p-4 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <AlertCircle className="h-6 w-6 text-destructive" />
              Active Detections
            </h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              Respond to urgent chainsaw detections requiring immediate action
            </p>
          </div>
          <Button 
            onClick={loadDetections} 
            disabled={isRefreshing}
            variant="outline"
            size="sm"
          >
            <RefreshCw className={`h-3.5 w-3.5 mr-1.5 ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="border-white/60">
            <CardContent className="p-3">
              <div className="text-xs text-muted-foreground mb-1">Total Active</div>
              <div className="text-2xl font-bold">
                {isLoading ? (
                  <div className="h-8 w-12 bg-gray-200 animate-pulse rounded" />
                ) : (
                  stats.total
                )}
              </div>
            </CardContent>
          </Card>
          <Card className="border-destructive bg-destructive/10">
            <CardContent className="p-3">
              <div className="text-xs text-red-400 font-medium mb-1">Urgent</div>
              <div className="text-2xl font-bold text-red-400">
                {isLoading ? (
                  <div className="h-8 w-12 bg-red-200 animate-pulse rounded" />
                ) : (
                  stats.urgent
                )}
              </div>
            </CardContent>
          </Card>
          <Card className="border-yellow-500/50 bg-yellow-500/10">
            <CardContent className="p-3">
              <div className="text-xs text-yellow-500 font-medium mb-1">Pending</div>
              <div className="text-2xl font-bold text-yellow-500">
                {isLoading ? (
                  <div className="h-8 w-12 bg-yellow-200 animate-pulse rounded" />
                ) : (
                  stats.pending
                )}
              </div>
            </CardContent>
          </Card>
          <Card className="border-green-600">
            <CardContent className="p-3">
              <div className="text-xs text-muted-foreground mb-1">High Confidence</div>
              <div className="text-2xl font-bold flex items-center gap-1">
                {isLoading ? (
                  <div className="h-8 w-12 bg-gray-200 animate-pulse rounded" />
                ) : (
                  <>
                    {stats.highConfidence}
                    <TrendingUp className="h-4 w-4 text-green-500" />
                  </>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Filters */}
        <Card className="border-white/50">
          <CardContent className="p-3">
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-[180px]">
                <Label htmlFor="time-filter" className="text-xs">
                  Time Range
                </Label>
                <Select value={timeFilter} onValueChange={(v) => setTimeFilter(v as TimeFilter)}>
                  <SelectTrigger id="time-filter" className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="today">Today</SelectItem>
                    <SelectItem value="last-24h">Last 24 Hours</SelectItem>
                    <SelectItem value="this-week">This Week</SelectItem>
                    <SelectItem value="custom">Custom</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {timeFilter === "custom" && (
                <>
                  <div className="w-[150px]">
                    <Label htmlFor="start-date" className="text-xs">
                      Start
                    </Label>
                    <Input
                      id="start-date"
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="h-9 text-sm"
                    />
                  </div>
                  <div className="w-[150px]">
                    <Label htmlFor="end-date" className="text-xs">
                      End
                    </Label>
                    <Input
                      id="end-date"
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="h-9 text-sm"
                    />
                  </div>
                </>
              )}

              <div className="w-[150px]">
                <Label htmlFor="status-filter" className="text-xs">
                  Status
                </Label>
                <Select value={statusFilter} onValueChange={(v) => setStatusFilter(v as StatusFilter)}>
                  <SelectTrigger id="status-filter" className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Active</SelectItem>
                    <SelectItem value="not_addressed">Not Addressed Only</SelectItem>
                    <SelectItem value="pending">Pending Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="w-[150px]">
                <Label htmlFor="device-filter" className="text-xs">
                  Device
                </Label>
                <Select value={deviceFilter} onValueChange={setDeviceFilter}>
                  <SelectTrigger id="device-filter" className="h-9 text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Devices</SelectItem>
                    {devices.map((device) => (
                      <SelectItem key={device} value={device}>
                        {device}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Bulk Action Controls */}
        {selectedIds.size > 0 && (
          <Card className="border-blue-600 bg-blue-50 dark:bg-blue-950">
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <CheckSquare className="h-5 w-5 text-blue-600" />
                  <span className="font-medium text-blue-900 dark:text-blue-200">
                    {selectedIds.size} detection{selectedIds.size > 1 ? "s" : ""} selected
                  </span>
                </div>
                <div className="flex gap-2">
                  {/* Show "Mark Pending" button */}
                  {selectionStatus && (selectionStatus.showBoth || selectionStatus.primary === "pending") && (
                    <Button
                      size="sm"
                      variant={selectionStatus.primary === "pending" ? "default" : "outline"}
                      onClick={() => {
                        setBulkNotes("")
                        setShowBulkNotesModal("pending")
                      }}
                      disabled={isBulkProcessing}
                      className="gap-2"
                    >
                      {isBulkProcessing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Clock className="h-4 w-4" />
                      )}
                      Mark Pending
                    </Button>
                  )}
                  
                  {/* Show "Mark Addressed" button */}
                  {selectionStatus && (selectionStatus.showBoth || selectionStatus.primary === "addressed") && (
                    <Button
                      size="sm"
                      variant={selectionStatus.primary === "addressed" ? "default" : "outline"}
                      onClick={() => {
                        setBulkNotes("")
                        setShowBulkNotesModal("addressed")
                      }}
                      disabled={isBulkProcessing}
                      className="gap-2"
                    >
                      {isBulkProcessing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <AlertCircle className="h-4 w-4" />
                      )}
                      Mark Addressed
                    </Button>
                  )}
                  
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setSelectedIds(new Set())}
                    disabled={isBulkProcessing}
                  >
                    Clear
                  </Button>
                </div>
              </div>
              {bulkMessage && (
                <div className={`mt-3 p-2 rounded text-sm ${
                  bulkMessage.type === "success"
                    ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200"
                    : "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200"
                }`}>
                  {bulkMessage.text}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Detection List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-muted-foreground">
              Priority Queue ({sortedDetections.length} detections)
            </h2>
            {sortedDetections.length > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={toggleSelectAll}
                className="gap-2 h-8"
              >
                {selectedIds.size === sortedDetections.length ? (
                  <>
                    <CheckSquare className="h-4 w-4" />
                    Deselect All
                  </>
                ) : (
                  <>
                    <Square className="h-4 w-4" />
                    Select All
                  </>
                )}
              </Button>
            )}
          </div>
          {sortedDetections.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                <AlertCircle className="h-10 w-10 mx-auto mb-3 opacity-50" />
                <p className="text-base font-medium">No active detections</p>
                <p className="text-xs mt-1">All alerts have been addressed or there are no new detections.</p>
              </CardContent>
            </Card>
          ) : (
            sortedDetections.map((detection) => (
              <Card 
                key={detection.id}
                className={`cursor-pointer hover:shadow-lg transition-all ${
                  detection.action_status === "not_addressed" 
                    ? "border-destructive/50 bg-destructive/5" 
                    : "border-yellow-600/50 bg-yellow-500/5"
                } ${selectedIds.has(detection.id) ? "ring-2 ring-blue-500 bg-blue-50/50 dark:bg-blue-950/30" : ""}`}
                onClick={() => {
                  setSelectedDetection(detection)
                  setModalOpen(true)
                }}
              >
                <CardContent className="p-2.5">
                  <div className="flex items-center justify-between gap-2.5">
                    {/* Checkbox */}
                    <button
                      onClick={(e) => toggleDetectionSelection(detection.id, e)}
                      className="flex-shrink-0 w-4 h-4 rounded border-2 border-gray-400 flex items-center justify-center hover:border-blue-500 transition-colors"
                    >
                      {selectedIds.has(detection.id) && (
                        <CheckSquare className="h-3 w-3 text-blue-600" />
                      )}
                    </button>
                    <div className="flex items-center gap-2.5 flex-1 min-w-0">
                      {/* Icon */}
                      <div className={`flex-shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${
                        detection.action_status === "not_addressed" 
                          ? "bg-destructive/20" 
                          : "bg-yellow-500/20"
                      }`}>
                        {detection.action_status === "not_addressed" ? (
                          <AlertCircle className="h-4 w-4 text-destructive" />
                        ) : (
                          <Clock className="h-4 w-4 text-yellow-500" />
                        )}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge 
                            variant={detection.action_status === "not_addressed" ? "destructive" : "default"}
                            className={`text-xs py-0 px-2 ${detection.action_status === "pending" ? "bg-yellow-500 hover:bg-yellow-600" : ""}`}
                          >
                            {detection.action_status === "not_addressed" ? "URGENT" : "PENDING"}
                          </Badge>
                          <span className="text-xs text-muted-foreground">#{detection.id}</span>
                          <span className="text-xs font-medium">• {detection.device_id}</span>
                        </div>
                        
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-1.5 text-xs">
                          <div>
                            <span className="text-muted-foreground">Confidence:</span>
                            <span className={`ml-1 font-semibold ${
                              detection.ml_confidence >= 0.9 ? "text-green-500" : 
                              detection.ml_confidence >= 0.7 ? "text-yellow-500" : 
                              "text-orange-500"
                            }`}>
                              {(detection.ml_confidence * 100).toFixed(1)}%
                            </span>
                          </div>
                          <div>
                            <span className="text-muted-foreground">Time:</span>
                            <span className="ml-1 font-medium">{getTimeAgo(detection.detected_at)}</span>
                          </div>
                          <div className="col-span-2 md:col-span-1">
                            <MapPin className="h-3 w-3 inline mr-0.5 text-muted-foreground" />
                            <span className="font-mono text-xs">
                              {detection.detection_latitude.toFixed(4)}, {detection.detection_longitude.toFixed(4)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Action Button */}
                    <Button 
                      size="sm"
                      className={`flex-shrink-0 h-8 px-3 text-sm ${
                        detection.action_status === "not_addressed"
                          ? "bg-destructive hover:bg-destructive/90 text-white"
                          : "bg-yellow-500 hover:bg-yellow-600 text-black"
                      }`}
                    >
                      {detection.action_status === "not_addressed" ? "Take Action" : "Mark Addressed"}
                      <ChevronRight className="h-4 w-4 ml-1" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))          )}        </div>      </div>

      <DetectionModal
        detection={selectedDetection}
        open={modalOpen}
        onOpenChange={setModalOpen}
        onUpdate={handleDetectionUpdate}
      />

      {/* Bulk Notes Modal */}
      <Dialog open={showBulkNotesModal !== null} onOpenChange={(open) => !open && setShowBulkNotesModal(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              Add Notes for {showBulkNotesModal === "pending" ? "Pending" : "Addressed"} Status
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Add a note to explain the action taken for {selectedIds.size} detection{selectedIds.size > 1 ? "s" : ""}.
              This is optional but recommended.
            </p>
            <Textarea
              placeholder="Enter your notes here... (optional)"
              value={bulkNotes}
              onChange={(e) => setBulkNotes(e.target.value)}
              className="min-h-[120px]"
              disabled={isBulkProcessing}
            />
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setShowBulkNotesModal(null)}
              disabled={isBulkProcessing}
            >
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (showBulkNotesModal) {
                  handleBulkStatusUpdate(showBulkNotesModal, bulkNotes)
                }
              }}
              disabled={isBulkProcessing}
              className="gap-2"
            >
              {isBulkProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                `Update ${selectedIds.size} Detection${selectedIds.size > 1 ? "s" : ""}`
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </DashboardLayout>
  )
}
