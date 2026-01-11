"use client"

import { useState, useEffect } from "react"
import { DashboardLayout } from "@/components/dashboard-layout"
import { DetectionModal } from "@/components/detection-modal"
import { api, type Detection } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AlertCircle, Clock, Map, List } from "lucide-react"
import { format, subDays, startOfDay, endOfDay } from "date-fns"
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet"
import MarkerClusterGroup from "react-leaflet-markercluster"
import L, { Icon } from "leaflet"
import "leaflet/dist/leaflet.css"

type FilterPeriod = "today" | "yesterday" | "last-week" | "last-month" | "year" | "custom"
type StatusFilter = "all" | "pending" | "not_addressed" | "addressed"

interface RealtimeEvent {
  type: string
  action: string
  data: Detection
  timestamp: string
}

export default function DetectionsPage() {
  const [selectedDetection, setSelectedDetection] = useState<Detection | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [filterPeriod, setFilterPeriod] = useState<FilterPeriod>("today")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all")
  const [viewMode, setViewMode] = useState<"list" | "map">("list")
  const [customStartDate, setCustomStartDate] = useState(format(subDays(new Date(), 30), "yyyy-MM-dd"))
  const [customEndDate, setCustomEndDate] = useState(format(new Date(), "yyyy-MM-dd"))
  const [allActiveDetections, setAllActiveDetections] = useState<Detection[]>([])
  const [isClient, setIsClient] = useState(false)

  // Client-side check for Leaflet
  useEffect(() => {
    setIsClient(true)
  }, [])

  // Load initial detections data
  useEffect(() => {
    const loadDetections = async () => {
      try {
        const detectionsData = await api.getDetections({ limit: 1000 })
        setAllActiveDetections(detectionsData)
      } catch (error) {
        console.error('Failed to load detections:', error)
      }
    }

    loadDetections()
  }, [])

  // Real-time updates via Server-Sent Events (SSE)
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) {
      console.error('No auth token available for SSE connection')
      return
    }

    console.log('Connecting to SSE endpoint for real-time detection updates...')
    
    const eventSource = new EventSource(
      `http://localhost:8000/api/v1/realtime/stream?token=${token}`
    )

    eventSource.onopen = () => {
      console.log('✓ Real-time connection established')
    }

    eventSource.onmessage = (event) => {
      try {
        const data: RealtimeEvent = JSON.parse(event.data)
        
        if (data.type === 'detection') {
          const detection = data.data as Detection
          
          if (data.action === 'insert') {
            setAllActiveDetections((prev) => [detection, ...prev])
          } else if (data.action === 'update') {
            setAllActiveDetections((prev) =>
              prev.map((d) => (d.id === detection.id ? detection : d))
            )
          } else if (data.action === 'delete') {
            setAllActiveDetections((prev) => prev.filter((d) => d.id !== detection.id))
          }
        }
      } catch (error) {
        console.error('Error parsing SSE event:', error)
      }
    }

    eventSource.onerror = (error) => {
      console.error('❌ SSE connection error:', error)
      eventSource.close()
    }

    return () => {
      eventSource.close()
    }
  }, [])

  // Calculate date range based on filter
  const getDateRange = () => {
    const now = new Date()
    let startDate: Date
    let endDate: Date

    switch (filterPeriod) {
      case "today":
        startDate = startOfDay(now)
        endDate = endOfDay(now)
        break
      case "yesterday":
        startDate = startOfDay(subDays(now, 1))
        endDate = endOfDay(subDays(now, 1))
        break
      case "last-week":
        startDate = startOfDay(subDays(now, 7))
        endDate = endOfDay(now)
        break
      case "last-month":
        startDate = startOfDay(subDays(now, 30))
        endDate = endOfDay(now)
        break
      case "year":
        startDate = startOfDay(subDays(now, 365))
        endDate = endOfDay(now)
        break
      case "custom":
        const customStart = new Date(`${customStartDate}T00:00:00`)
        const customEnd = new Date(`${customEndDate}T23:59:59`)
        startDate = isNaN(customStart.getTime()) ? startOfDay(now) : customStart
        endDate = isNaN(customEnd.getTime()) ? endOfDay(now) : customEnd
        break
      default:
        startDate = startOfDay(now)
        endDate = endOfDay(now)
    }

    return { startDate, endDate }
  }

  const { startDate, endDate } = getDateRange()

  // 1. Detections filtered ONLY by date range
  const dateFilteredDetectionsOnly = allActiveDetections.filter((d) => {
    const detectionDate = new Date(d.detected_at)
    return detectionDate >= startDate && detectionDate <= endDate
  })

  // 2. Further filter by statusFilter on top of the date filter
  const fullyFilteredDetections = dateFilteredDetectionsOnly.filter((d) => {
    if (statusFilter === "pending") return d.action_status === "pending"
    if (statusFilter === "not_addressed") return d.action_status === "not_addressed"
    if (statusFilter === "addressed") return d.action_status === "addressed"
    return true // "all" - include all
  })

  // Sort the final list by most recent first
  const sorted = fullyFilteredDetections.sort((a, b) => new Date(b.detected_at).getTime() - new Date(a.detected_at).getTime())
  const finalDetections = sorted

  // Stats based on Detections *within the selected date range* (dateFilteredDetectionsOnly)
  const stats = {
    totalActive: dateFilteredDetectionsOnly.length, // Total active in the date range
    pending: dateFilteredDetectionsOnly.filter((d) => d.action_status === "pending").length,
    not_addressed: dateFilteredDetectionsOnly.filter((d) => d.action_status === "not_addressed").length,
    addressed: dateFilteredDetectionsOnly.filter((d) => d.action_status === "addressed").length,
    // Count for the currently displayed list/map (This count IS affected by statusFilter)
    currentCount: finalDetections.length,
  }

  const handleDetectionClick = (detection: Detection) => {
    setSelectedDetection(detection)
    setModalOpen(true)
  }

  const handleDetectionUpdate = async () => {
    try {
      const detectionsData = await api.getDetections({ limit: 1000 })
      setAllActiveDetections(detectionsData)
    } catch (error) {
      console.error('Failed to reload detections:', error)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending":
        return "bg-yellow-500"
      case "not_addressed":
        return "bg-orange-500"
      case "addressed":
        return "bg-green-500"
      default:
        return "bg-gray-500"
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "pending":
        return <Clock className="h-4 w-4 text-yellow-500" />
      case "not_addressed":
        return <AlertCircle className="h-4 w-4 text-orange-500" />
      case "addressed":
        return <AlertCircle className="h-4 w-4 text-green-500" />
      default:
        return null
    }
  }

  // Create custom cluster icons based on detection status
  const createDetectionClusterIcon = (cluster: any) => {
    const count = cluster.getAllChildMarkers().length

    // Determine cluster color based on size
    let backgroundColor = '#fbbf24' // Default yellow (5-10)
    let textColor = '#92400e' // Darker text

    if (count < 5) {
      backgroundColor = '#fed7aa' // Light orange (1-4)
      textColor = '#9a3412'
    } else if (count > 10) {
      backgroundColor = '#dc2626' // Dark red (10+)
      textColor = '#ffffff'
    }

    return new L.DivIcon({
      html: `<div style="background-color: ${backgroundColor}; color: ${textColor};"><span>${count}</span></div>`,
      className: 'detection-cluster',
      iconSize: L.point(40, 40, true),
    })
  }

  return (
    <DashboardLayout>
      <div className="p-4 space-y-3">
        <div>
          <h1 className="text-2xl font-bold">Active Detections</h1>
          <p className="text-sm text-muted-foreground">
            Manage pending and not addressed detections from {format(startDate, "MMM d")} to {format(endDate, "MMM d, yyyy")}.
          </p>
        </div>

        <style>{`
          /* Detection cluster styles */
          .detection-cluster {
            border-radius: 50% !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            border: 2px solid rgba(255, 255, 255, 0.8) !important;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2) !important;
            background-color: #fbbf24 !important; /* Default yellow */
          }

          .detection-cluster div {
            border-radius: 50% !important;
            width: 30px !important;
            height: 30px !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            color: #92400e !important;
            font-weight: bold !important;
            font-size: 12px !important;
          }
        `}</style>

        {/* --- REFACTOR: COMPACT STATS CARDS --- */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          <Card className="p-3">
            <div className="text-xs text-muted-foreground">Total Active</div>
            <div className="text-xl font-bold">{stats.totalActive}</div>
          </Card>
          <Card className="p-3">
            <div className="text-xs text-muted-foreground">Pending</div>
            <div className="text-xl font-bold text-yellow-500">{stats.pending}</div>
          </Card>
          <Card className="p-3">
            <div className="text-xs text-muted-foreground">Not Addressed</div>
            <div className="text-xl font-bold text-orange-500">{stats.not_addressed}</div>
          </Card>
          <Card className="p-3">
            <div className="text-xs text-muted-foreground">Addressed</div>
            <div className="text-xl font-bold text-green-500">{stats.addressed}</div>
          </Card>
          <Card className="p-3">
            <div className="text-xs text-muted-foreground">Displayed</div>
            <div className="text-xl font-bold">{stats.currentCount}</div>
          </Card>
        </div>
        {/* --- END REFACTOR --- */}

        {/* --- REFACTOR: COMPACT FILTERS CARD --- */}
        <Card className="p-3">
          <div className="flex flex-wrap items-end gap-3">
            {/* Time Period Filter */}
            <div className="w-[180px]">
              <Label htmlFor="period" className="text-xs">
                Time Period
              </Label>
              <Select value={filterPeriod} onValueChange={(value) => setFilterPeriod(value as FilterPeriod)}>
                <SelectTrigger id="period" className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="today">Today</SelectItem>
                  <SelectItem value="yesterday">Yesterday</SelectItem>
                  <SelectItem value="last-week">Last Week</SelectItem>
                  <SelectItem value="last-month">Last Month</SelectItem>
                  <SelectItem value="year">Last Year</SelectItem>
                  <SelectItem value="custom">Custom Range</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Custom Date Inputs */}
            {filterPeriod === "custom" && (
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

            {/* Status Filter Dropdown */}
            <div className="w-[170px]">
              <Label htmlFor="status" className="text-xs">
                Detection Status
              </Label>
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as StatusFilter)}>
                <SelectTrigger id="status" className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Active ({stats.totalActive})</SelectItem>
                  <SelectItem value="pending">Pending ({stats.pending})</SelectItem>
                  <SelectItem value="not_addressed">Not Addressed ({stats.not_addressed})</SelectItem>
                  <SelectItem value="addressed">Addressed ({stats.addressed})</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Date Range Display */}
            <div className="text-xs text-muted-foreground px-2 py-1 bg-muted rounded">
              {format(startDate, "MMM d")} - {format(endDate, "MMM d, yyyy")}
            </div>
          </div>
        </Card>
        {/* --- END REFACTOR --- */}

        {/* Detections List/Map View */}
        <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as "list" | "map")}>
          <div className="flex items-center gap-2">
            <TabsList>
              <TabsTrigger value="list">
                <List className="h-4 w-4 mr-2" />
                List View ({stats.currentCount})
              </TabsTrigger>
              <TabsTrigger value="map">
                <Map className="h-4 w-4 mr-2" />
                Map View ({stats.currentCount})
              </TabsTrigger>
            </TabsList>
          </div>

          {/* List View */}
          <TabsContent value="list" className="mt-4">
            <Card>
              <CardHeader className="p-4">
                <CardTitle className="text-lg">Detections List</CardTitle>
                <CardDescription className="text-sm">Click on a row to view details and update status</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Detection ID</TableHead>
                        <TableHead>Device</TableHead>
                        <TableHead>Confidence</TableHead>
                        <TableHead>Location</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Detected At</TableHead>
                        <TableHead>Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {finalDetections.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                            No detections found for the selected filters.
                          </TableCell>
                        </TableRow>
                      ) : (
                        finalDetections.map((detection) => (
                          <TableRow
                            key={detection.id}
                            className="cursor-pointer hover:bg-muted/50"
                            onClick={() => handleDetectionClick(detection)}
                          >
                            <TableCell className="font-medium">#{detection.id}</TableCell>
                            <TableCell>Device {detection.device_id}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <div className="h-2 w-16 rounded-full bg-muted overflow-hidden">
                                  <div
                                    className="h-full bg-primary"
                                    style={{ width: `${detection.ml_confidence * 100}%` }}
                                  />
                                </div>
                                <span className="text-xs">{(detection.ml_confidence * 100).toFixed(0)}%</span>
                              </div>
                            </TableCell>
                            <TableCell className="font-mono text-xs">
                              {detection.detection_latitude.toFixed(4)}, {detection.detection_longitude.toFixed(4)}
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className={`${getStatusColor(detection.action_status)} text-white`}>
                                <span className="flex items-center gap-1">
                                  {getStatusIcon(detection.action_status)}
                                  {detection.action_status.replace("_", " ")}
                                </span>
                              </Badge>
                            </TableCell>
                            <TableCell>{format(new Date(detection.detected_at), "MMM d, HH:mm")}</TableCell>
                            <TableCell>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleDetectionClick(detection)
                                }}
                              >
                                Edit
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Map View */}
          <TabsContent value="map" className="mt-4">
            {/* --- REFACTOR: Compacted Map Card --- */}
            <Card className="p-3">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-sm font-semibold">Detection Map</h3>
                  <p className="text-xs text-muted-foreground">Geographic visualization of ({stats.currentCount}) detections</p>
                </div>
              </div>
              <div className="h-[500px] rounded-lg overflow-hidden border">
                {!isClient || finalDetections.length === 0 ? (
                  <div className="h-full flex items-center justify-center text-muted-foreground bg-muted/50">
                    <div className="text-center">
                      <div className="text-sm font-medium">
                        {isClient ? "No detections to display" : "Loading map..."}
                      </div>
                      <div className="text-xs">{isClient ? "Adjust filters" : ""}</div>
                    </div>
                  </div>
                ) : (
                  <MapContainer
                    center={
                      finalDetections.length > 0
                        ? [finalDetections[0].detection_latitude, finalDetections[0].detection_longitude]
                        : [8.9512, 125.5288] // Default center (e.g., Butuan)
                    }
                    zoom={13}
                    style={{ height: "100%", width: "100%" }}
                    key={filterPeriod + statusFilter} // Force remount on filter change
                  >
                    <TileLayer
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      attribution="&copy; OpenStreetMap contributors"
                    />
                    <MarkerClusterGroup
                      chunkedLoading
                      iconCreateFunction={createDetectionClusterIcon}
                      maxClusterRadius={50}
                      spiderfyOnMaxZoom={true}
                      showCoverageOnHover={false}
                      zoomToBoundsOnClick={true}
                    >
                      {finalDetections.map((detection) => {
                        // Create a custom circular icon for the marker
                        const detectionIcon = new Icon({
                          iconUrl: `data:image/svg+xml;base64,${btoa(`
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
                              <circle cx="8" cy="8" r="7" fill="${
                                detection.action_status === "addressed" ? "#22c55e" : detection.action_status === "not_addressed" ? "#f97316" : "#eab308"
                              }" fill-opacity="0.7" stroke="${
                                detection.action_status === "addressed" ? "#16a34a" : detection.action_status === "not_addressed" ? "#ea580c" : "#ca8a04"
                              }" stroke-width="2" opacity="0.8"/>
                            </svg>
                          `)}`,
                          iconSize: [16, 16],
                          iconAnchor: [8, 8],
                          popupAnchor: [0, -8],
                        })

                        return (
                          <Marker
                            key={detection.id}
                            position={[detection.detection_latitude, detection.detection_longitude]}
                            icon={detectionIcon}
                            eventHandlers={{
                              click: () => handleDetectionClick(detection),
                            }}
                          >
                            <Popup closeButton={true}>
                              <div className="p-2 text-sm">
                                <div className="font-semibold">Detection #{detection.id}</div>
                                <div className="text-xs text-gray-600">
                                  Status: {detection.action_status.replace("_", " ")}
                                </div>
                                <div className="text-xs text-gray-600">
                                  Confidence: {(detection.ml_confidence * 100).toFixed(1)}%
                                </div>
                                <div className="text-xs text-gray-600">
                                  {detection.detection_latitude.toFixed(4)}, {detection.detection_longitude.toFixed(4)}
                                </div>
                                <div className="text-xs text-gray-600">
                                  {format(new Date(detection.detected_at), "MMM d, HH:mm")}
                                </div>
                                <button
                                  className="mt-2 px-3 py-1 bg-blue-500 text-white text-xs rounded hover:bg-blue-600 transition-colors"
                                  onClick={() => handleDetectionClick(detection)}
                                >
                                  View Details
                                </button>
                              </div>
                            </Popup>
                          </Marker>
                        )
                      })}
                    </MarkerClusterGroup>
                  </MapContainer>
                )}
              </div>
              {/* --- REFACTOR: Compact Legend/Stats Box --- */}
              <div className="mt-2 p-2 bg-muted rounded text-xs grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-2">
                {/* Legend Column */}
                <div className="space-y-1">
                  <div className="font-semibold">Legend</div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "#fed7aa", border: "1px solid #9a3412" }} />
                    <span>1-4 detections</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "#fbbf24", border: "1px solid #92400e" }} />
                    <span>5-10 detections</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "#dc2626", border: "1px solid #ffffff" }} />
                    <span>10+ detections</span>
                  </div>
                </div>
                {/* Stats Column */}
                <div className="space-y-1">
                  <div className="font-semibold">Displayed Stats</div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Pending:</span>
                    <span className="font-medium text-yellow-500">
                      {finalDetections.filter((d) => d.action_status === "pending").length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Not Addressed:</span>
                    <span className="font-medium text-orange-500">
                      {finalDetections.filter((d) => d.action_status === "not_addressed").length}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Addressed:</span>
                    <span className="font-medium text-green-500">
                      {finalDetections.filter((d) => d.action_status === "addressed").length}
                    </span>
                  </div>
                </div>
              </div>
              {/* --- END REFACTOR --- */}
            </Card>
            {/* --- END REFACTOR --- */}
          </TabsContent>
        </Tabs>
      </div>

      <DetectionModal
        detection={selectedDetection}
        open={modalOpen}
        onOpenChange={setModalOpen}
        onUpdate={handleDetectionUpdate}
      />
    </DashboardLayout>
  )
}