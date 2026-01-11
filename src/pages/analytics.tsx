import { useState, useRef, useEffect } from "react"
import { DashboardLayout } from "@/components/dashboard-layout"
import { useData } from "@/lib/data-context"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Badge } from "@/components/ui/badge"
import { Download, TrendingUp, TrendingDown, BarChart3, Activity, MapPin, Clock, Satellite, Map as MapIcon } from "lucide-react"
import { format, subDays, startOfDay, endOfDay, eachDayOfInterval, startOfDay as startOfDayFn, endOfDay as endOfDayFn, differenceInDays } from "date-fns"
import { MapContainer, TileLayer, Popup, Marker } from "react-leaflet"
import L, { Icon } from "leaflet"
import MarkerClusterGroup from "react-leaflet-markercluster"
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area } from "recharts"
import html2canvas from "html2canvas"

type FilterPeriod = "today" | "yesterday" | "last-week" | "last-month" | "year" | "custom"
type DetectionFilter = "all" | "pending" | "addressed"

export default function AnalyticsPage() {
  const [filterPeriod, setFilterPeriod] = useState<FilterPeriod>("last-month")
  const [customStartDate, setCustomStartDate] = useState(format(subDays(new Date(), 30), "yyyy-MM-dd"))
  const [customEndDate, setCustomEndDate] = useState(format(new Date(), "yyyy-MM-dd"))
  const [detectionFilter, setDetectionFilter] = useState<DetectionFilter>("all")
  const [activeTab, setActiveTab] = useState<"overview" | "trends" | "map" | "reports">("overview")
  const [mapLayer, setMapLayer] = useState<'satellite' | 'street'>('street')
  const mapContainerRef = useRef<HTMLDivElement>(null)

  const [isClient, setIsClient] = useState(false)
  useEffect(() => {
    setIsClient(true)
  }, [])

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
        startDate = new Date(`${customStartDate}T00:00:00`)
        endDate = new Date(`${customEndDate}T23:59:59`)
        break
      default:
        startDate = startOfDay(now)
        endDate = endOfDay(now)
    }

    return { startDate, endDate }
  }

  const { startDate, endDate } = getDateRange()

  // Use global detections and filter by date range
  const { detections: globalDetections, isLoading: globalIsLoading } = useData()
  
  const allDetections = globalDetections.filter((d) => {
    const detectionDate = new Date(d.detected_at)
    return detectionDate >= startDate && detectionDate <= endDate
  })

  const isLoading = globalIsLoading

  // Real-time updates are handled by global data context
  // Data automatically updates when detections change

  // Filter detections based on status
  const filteredDetections = detectionFilter === "all"
    ? allDetections
    : detectionFilter === "pending"
    ? allDetections.filter((d) => d.action_status === "pending")
    : allDetections.filter((d) => d.action_status === "addressed")

  // Process data for graphs
  const processGraphData = () => {
    const { startDate, endDate } = getDateRange()
    const days = eachDayOfInterval({ start: startDate, end: endDate })

    return days.map((day) => {
      const dayStart = startOfDayFn(day)
      const dayEnd = endOfDayFn(day)

      const dayDetections = allDetections.filter((d) => {
        const detectionDate = new Date(d.detected_at)
        return detectionDate >= dayStart && detectionDate <= dayEnd
      })

      return {
        date: format(day, "MMM dd"),
        fullDate: format(day, "yyyy-MM-dd"),
        all: dayDetections.length,
        pending: dayDetections.filter((d) => d.action_status === "pending").length,
        addressed: dayDetections.filter((d) => d.action_status === "addressed").length,
        not_addressed: dayDetections.filter((d) => d.action_status === "not_addressed").length,
      }
    })
  }

  const graphData = processGraphData()

  // Calculate comprehensive statistics
  const calculateStats = () => {
    const total = allDetections.length
    const notAddressed = allDetections.filter(d => d.action_status === "not_addressed").length
    const pending = allDetections.filter(d => d.action_status === "pending").length
    const addressed = allDetections.filter(d => d.action_status === "addressed").length
    
    // Calculate response rate
    const responseRate = total > 0 ? ((addressed / total) * 100).toFixed(1) : "0.0"
    
    // Calculate average confidence
    const avgConfidence = total > 0 
      ? (allDetections.reduce((sum, d) => sum + d.ml_confidence, 0) / total * 100).toFixed(1)
      : "0.0"
    
    // Calculate daily average
    const daysDiff = differenceInDays(endDate, startDate) || 1
    const dailyAvg = (total / daysDiff).toFixed(1)
    
    // Find hotspot (most frequent location)
    const locationCounts = new Map<string, number>()
    allDetections.forEach(d => {
      const key = `${d.detection_latitude.toFixed(3)},${d.detection_longitude.toFixed(3)}`
      locationCounts.set(key, (locationCounts.get(key) || 0) + 1)
    })
    let hotspot = { location: "N/A", count: 0 }
    locationCounts.forEach((count, location) => {
      if (count > hotspot.count) {
        hotspot = { location, count }
      }
    })
    
    // Calculate trend (comparing first half vs second half of period)
    const midPoint = new Date((startDate.getTime() + endDate.getTime()) / 2)
    const firstHalf = allDetections.filter(d => new Date(d.detected_at) < midPoint).length
    const secondHalf = allDetections.filter(d => new Date(d.detected_at) >= midPoint).length
    const trend = firstHalf > 0 ? (((secondHalf - firstHalf) / firstHalf) * 100).toFixed(1) : "0.0"
    
    return {
      total,
      notAddressed,
      pending,
      addressed,
      responseRate,
      avgConfidence,
      dailyAvg,
      hotspot,
      trend: parseFloat(trend),
      trendLabel: trend
    }
  }

  const stats = calculateStats()

  // Prepare data for pie chart
  const pieData = [
    { name: "Addressed", value: stats.addressed, color: "#22c55e" },
    { name: "Pending", value: stats.pending, color: "#eab308" },
    { name: "Not Addressed", value: stats.notAddressed, color: "#ef4444" },
  ].filter(item => item.value > 0)

  // Create custom cluster icons based on cluster size
  const createAnalyticsClusterIcon = (cluster: any) => {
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
      className: 'analytics-cluster',
      iconSize: L.point(40, 40, true),
    })
  }

  // Download CSV function
  const downloadCSV = () => {
    const headers = [
      "Detection ID",
      "Device ID",
      "Latitude",
      "Longitude",
      "Confidence (%)",
      "Detected At",
      "Status",
      "Notes",
    ]

    const rows = filteredDetections.map((d) => [
      d.id,
      d.device_id,
      d.detection_latitude.toFixed(4),
      d.detection_longitude.toFixed(4),
      (d.ml_confidence * 100).toFixed(1),
      format(new Date(d.detected_at), "yyyy-MM-dd HH:mm:ss"),
      d.action_status,
      d.action_notes || "",
    ])

    const csv = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n")

    const blob = new Blob([csv], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `detections-${detectionFilter}-${format(new Date(), "yyyy-MM-dd-HHmmss")}.csv`
    document.body.appendChild(a)
    a.click()
    window.URL.revokeObjectURL(url)
    document.body.removeChild(a)
  }

  // Download map screenshot with heatmap overlay and legend
  const downloadMapScreenshot = async () => {
    if (mapContainerRef.current) {
      try {
        const canvas = await html2canvas(mapContainerRef.current, {
          useCORS: true,
          allowTaint: true,
          backgroundColor: "#ffffff",
          scale: 2, // Higher quality
        })

        const link = document.createElement("a")
        link.download = `detection-map-${detectionFilter}-${format(new Date(), "yyyy-MM-dd-HHmmss")}.png`
        link.href = canvas.toDataURL("image/png")
        link.click()
      } catch (error) {
        console.error("Error capturing map:", error)
        alert("Failed to capture map. Please try using browser print (Ctrl+P) instead.")
      }
    }
  }

  return (
    <DashboardLayout>
      <div className="p-4 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <BarChart3 className="h-6 w-6 text-primary" />
              Insights & Reports
            </h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              Strategic analysis and comprehensive reporting for management
            </p>
          </div>
        </div>

        <style>{`
          /* Analytics cluster styles */
          .analytics-cluster {
            border-radius: 50% !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            border: 2px solid rgba(255, 255, 255, 0.8) !important;
            box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2) !important;
            background-color: #fbbf24 !important; /* Default yellow */
          }

          .analytics-cluster div {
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

        {/* Compact Statistics Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Card className="border-primary/50 bg-primary/5">
            <CardContent className="p-3">
              <div className="flex items-center justify-between mb-1">
                <div className="text-xs text-muted-foreground font-medium">Total Detections</div>
                <Activity className="h-4 w-4 text-primary" />
              </div>
              <div className="text-2xl font-bold">
                {isLoading ? (
                  <div className="h-8 w-16 bg-gray-200 animate-pulse rounded" />
                ) : (
                  stats.total
                )}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {isLoading ? (
                  <div className="h-3 w-20 bg-gray-200 animate-pulse rounded" />
                ) : (
                  `${stats.dailyAvg} per day avg`
                )}
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-green-500/50 bg-green-500/10">
            <CardContent className="p-3">
              <div className="flex items-center justify-between mb-1">
                <div className="text-xs text-green-500 font-medium">Response Rate</div>
                <TrendingUp className="h-4 w-4 text-green-500" />
              </div>
              <div className="text-2xl font-bold text-green-500">
                {isLoading ? (
                  <div className="h-8 w-16 bg-green-200 animate-pulse rounded" />
                ) : (
                  `${stats.responseRate}%`
                )}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {isLoading ? (
                  <div className="h-3 w-20 bg-gray-200 animate-pulse rounded" />
                ) : (
                  `${stats.addressed} addressed`
                )}
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-blue-500/50 bg-blue-500/10">
            <CardContent className="p-3">
              <div className="flex items-center justify-between mb-1">
                <div className="text-xs text-blue-500 font-medium">Avg Confidence</div>
                <BarChart3 className="h-4 w-4 text-blue-500" />
              </div>
              <div className="text-2xl font-bold text-blue-500">
                {isLoading ? (
                  <div className="h-8 w-16 bg-blue-200 animate-pulse rounded" />
                ) : (
                  `${stats.avgConfidence}%`
                )}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {isLoading ? (
                  <div className="h-3 w-20 bg-gray-200 animate-pulse rounded" />
                ) : (
                  "ML accuracy"
                )}
              </div>
            </CardContent>
          </Card>
          
          <Card className={`${stats.trend >= 0 ? 'border-destructive bg-destructive/10' : 'border-green-500/50 bg-green-500/10'}`}>
            <CardContent className="p-3">
              <div className="flex items-center justify-between mb-1">
                <div className={`text-xs font-medium ${stats.trend >= 0 ? 'text-red-400' : 'text-green-500'}`}>
                  Detection Trend
                </div>
                {isLoading ? null : (
                  stats.trend >= 0 ? (
                    <TrendingUp className="h-4 w-4 text-red-400" />
                  ) : (
                    <TrendingDown className="h-4 w-4 text-green-500" />
                  )
                )}
              </div>
              <div className={`text-2xl font-bold ${stats.trend >= 0 ? 'text-red-400' : 'text-green-500'}`}>
                {isLoading ? (
                  <div className="h-8 w-16 bg-gray-200 animate-pulse rounded" />
                ) : (
                  `${stats.trend >= 0 ? '+' : ''}${stats.trendLabel}%`
                )}
              </div>
              <div className="text-xs text-muted-foreground mt-1">
                {isLoading ? (
                  <div className="h-3 w-24 bg-gray-200 animate-pulse rounded" />
                ) : (
                  "vs previous period"
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Compact Horizontal Filters */}
        <Card className="p-3 border-white/50">
          <div className="flex flex-wrap items-end gap-3">
            <div className="w-[180px]">
              <Label htmlFor="period" className="text-xs">
                Period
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
                  <SelectItem value="year">Year</SelectItem>
                  <SelectItem value="custom">Custom</SelectItem>
                </SelectContent>
              </Select>
            </div>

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

            <div className="w-[150px]">
              <Label htmlFor="status" className="text-xs">
                Status
              </Label>
              <Select value={detectionFilter} onValueChange={(value) => setDetectionFilter(value as DetectionFilter)}>
                <SelectTrigger id="status" className="h-9 text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="addressed">Addressed</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="text-xs text-muted-foreground px-2 py-1 bg-muted rounded">
              {format(startDate, "MMM d")} - {format(endDate, "MMM d, yyyy")}
            </div>
          </div>
        </Card>

        {/* Tabs component */}
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "overview" | "trends" | "map" | "reports")}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="trends">Trends</TabsTrigger>
            <TabsTrigger value="map">Heatmap</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>

          {/* Overview Tab - Strategic Summary */}
          <TabsContent value="overview" className="mt-4 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Status Distribution Pie Chart */}
              <Card>
                <CardContent className="p-4">
                  <h3 className="text-sm font-semibold mb-3">Status Distribution</h3>
                  <div className="h-[250px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          labelLine={false}
                          label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="value"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex justify-center gap-4 mt-2 text-xs">
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full bg-green-500" />
                      <span>Addressed: {stats.addressed}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full bg-yellow-500" />
                      <span>Pending: {stats.pending}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full bg-red-500" />
                      <span>Urgent: {stats.notAddressed}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Key Insights */}
              <Card>
                <CardContent className="p-4">
                  <h3 className="text-sm font-semibold mb-3">Key Insights</h3>
                  <div className="space-y-3">
                    <div className="flex items-start gap-2 p-2 rounded bg-muted/50">
                      <MapPin className="h-4 w-4 mt-0.5 text-destructive flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium">Hotspot Area</div>
                        <div className="text-xs text-muted-foreground truncate">
                          {stats.hotspot.location !== "N/A" ? stats.hotspot.location : "No hotspot identified"}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {stats.hotspot.count} detections
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 p-2 rounded bg-muted/50">
                      <Clock className="h-4 w-4 mt-0.5 text-blue-500 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="text-xs font-medium">Response Performance</div>
                        <div className="text-xs text-muted-foreground">
                          {stats.responseRate}% of detections addressed
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {stats.pending} pending review
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 p-2 rounded bg-muted/50">
                      <Activity className="h-4 w-4 mt-0.5 text-green-500 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="text-xs font-medium">Detection Quality</div>
                        <div className="text-xs text-muted-foreground">
                          {stats.avgConfidence}% average ML confidence
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {allDetections.filter(d => d.ml_confidence >= 0.9).length} high-confidence alerts
                        </div>
                      </div>
                    </div>

                    <div className="flex items-start gap-2 p-2 rounded bg-muted/50">
                      {stats.trend >= 0 ? (
                        <TrendingUp className="h-4 w-4 mt-0.5 text-destructive flex-shrink-0" />
                      ) : (
                        <TrendingDown className="h-4 w-4 mt-0.5 text-green-500 flex-shrink-0" />
                      )}
                      <div className="flex-1">
                        <div className="text-xs font-medium">Activity Trend</div>
                        <div className="text-xs text-muted-foreground">
                          {stats.trend >= 0 ? 'Increase' : 'Decrease'} of {Math.abs(stats.trend)}% detected
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {stats.dailyAvg} detections per day
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Recent Activity Area Chart */}
            <Card>
              <CardContent className="p-4">
                <h3 className="text-sm font-semibold mb-3">Activity Overview</h3>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={graphData}>
                      <defs>
                        <linearGradient id="colorAll" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis 
                        dataKey="date" 
                        fontSize={11}
                        stroke="hsl(var(--muted-foreground))"
                      />
                      <YAxis 
                        fontSize={11}
                        stroke="hsl(var(--muted-foreground))"
                      />
                      <Tooltip 
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '6px',
                          fontSize: '12px'
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="all"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#colorAll)"
                        name="Total Detections"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Trends Tab - Detailed Charts */}
          <TabsContent value="trends" className="mt-4 space-y-3">
            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold">Detection Trends Over Time</h3>
                  <Badge variant="outline" className="text-xs">
                    {graphData.length} days
                  </Badge>
                </div>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={graphData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis 
                        dataKey="date" 
                        fontSize={11}
                        stroke="hsl(var(--muted-foreground))"
                      />
                      <YAxis 
                        fontSize={11}
                        stroke="hsl(var(--muted-foreground))"
                      />
                      <Tooltip 
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '6px',
                          fontSize: '12px'
                        }}
                      />
                      <Legend fontSize={11} />
                      <Line
                        type="monotone"
                        dataKey="all"
                        stroke="#3b82f6"
                        strokeWidth={2}
                        name="Total"
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="pending"
                        stroke="#eab308"
                        strokeWidth={2}
                        name="Pending"
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="addressed"
                        stroke="#22c55e"
                        strokeWidth={2}
                        name="Addressed"
                        dot={{ r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="not_addressed"
                        stroke="#ef4444"
                        strokeWidth={2}
                        name="Not Addressed"
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold">Daily Status Distribution</h3>
                  <Badge variant="outline" className="text-xs">
                    Stacked View
                  </Badge>
                </div>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={graphData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis 
                        dataKey="date" 
                        fontSize={11}
                        stroke="hsl(var(--muted-foreground))"
                      />
                      <YAxis 
                        fontSize={11}
                        stroke="hsl(var(--muted-foreground))"
                      />
                      <Tooltip 
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '6px',
                          fontSize: '12px'
                        }}
                      />
                      <Legend fontSize={11} />
                      <Bar dataKey="addressed" stackId="a" fill="#22c55e" name="Addressed" />
                      <Bar dataKey="pending" stackId="a" fill="#eab308" name="Pending" />
                      <Bar dataKey="not_addressed" stackId="a" fill="#ef4444" name="Not Addressed" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Heatmap Tab - Geographic Analysis */}
          <TabsContent value="map" className="mt-4">
            <Card className="p-3">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-sm font-semibold">Detection Map</h3>
                  <p className="text-xs text-muted-foreground">
                    Geographic visualization of {filteredDetections.length} {
                      detectionFilter === "all" ? "total" :
                      detectionFilter === "pending" ? "pending" :
                      "addressed"
                    } detections
                  </p>
                </div>
                <Button onClick={downloadMapScreenshot} variant="outline" size="sm" className="gap-2 h-8">
                  <Download className="h-3 w-3" />
                  Save Map
                </Button>
              </div>
              <div ref={mapContainerRef}>
                <div className="h-[500px] rounded-lg overflow-hidden border relative">
                  {/* Layer toggle button */}
                  <Button
                    variant="outline"
                    size="icon"
                    className="absolute top-4 right-4 z-[1000] bg-white shadow-md hover:bg-gray-100"
                    onClick={() => setMapLayer(mapLayer === 'satellite' ? 'street' : 'satellite')}
                    title={mapLayer === 'satellite' ? 'Switch to Street View' : 'Switch to Satellite View'}
                  >
                    {mapLayer === 'satellite' ? (
                      <MapIcon className="h-5 w-5 text-blue-600" />
                    ) : (
                      <Satellite className="h-5 w-5 text-blue-600" />
                    )}
                  </Button>
                  
                  {!isClient || filteredDetections.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-muted-foreground bg-muted/50">
                      <div className="text-center">
                        <div className="text-sm font-medium">
                          {isClient ? "No detections" : "Loading map..."}
                        </div>
                        <div className="text-xs">{isClient ? "Adjust filters" : ""}</div>
                      </div>
                    </div>
                  ) : (
                    <MapContainer
                      center={
                        filteredDetections.length > 0
                          ? [filteredDetections[0].detection_latitude, filteredDetections[0].detection_longitude]
                          : [8.9512, 125.5288] // Default center (Butuan)
                      }
                      zoom={13}
                      style={{ height: "100%", width: "100%" }}
                      key={`map-${detectionFilter}-${filteredDetections.length}-${mapLayer}`}
                    >
                      {/* Satellite tile layer (Esri World Imagery) */}
                      {mapLayer === 'satellite' && (
                        <TileLayer
                          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
                          attribution="Tiles &copy; Esri"
                        />
                      )}
                      
                      {/* Street map tile layer (OpenStreetMap) */}
                      {mapLayer === 'street' && (
                        <TileLayer
                          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                          attribution="&copy; OpenStreetMap"
                        />
                      )}
                      <MarkerClusterGroup
                        chunkedLoading
                        iconCreateFunction={createAnalyticsClusterIcon}
                        maxClusterRadius={50}
                        spiderfyOnMaxZoom={true}
                        showCoverageOnHover={false}
                        zoomToBoundsOnClick={true}
                      >
                        {filteredDetections.map((detection) => {
                          // Create a custom circular icon for the marker
                          const detectionIcon = new Icon({
                            iconUrl: `data:image/svg+xml;base64,${btoa(`
                              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">
                                <circle cx="8" cy="8" r="7" fill="${
                                  detectionFilter === "all" ? "#ef4444" :
                                  detectionFilter === "pending" ? "#eab308" :
                                  "#22c55e"
                                }" fill-opacity="0.7" stroke="${
                                  detectionFilter === "all" ? "#dc2626" :
                                  detectionFilter === "pending" ? "#ca8a04" :
                                  "#16a34a"
                                }" stroke-width="2" opacity="0.8"/>
                              </svg>
                            `)}`,
                            iconSize: [16, 16],
                            iconAnchor: [8, 8],
                            popupAnchor: [0, -8],
                          })

                          return (
                            <Marker
                              key={`detection-${detection.id}-${detectionFilter}`}
                              position={[detection.detection_latitude, detection.detection_longitude]}
                              icon={detectionIcon}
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
                                </div>
                              </Popup>
                            </Marker>
                          )
                        })}
                      </MarkerClusterGroup>
                    </MapContainer>
                  )}
                </div>
                {/* Compact Legend */}
                <div className="mt-2 p-2 bg-muted rounded text-xs space-y-1">
                  <div className="font-semibold">Legend:</div>
                  <div className="flex gap-3 flex-wrap">
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "#fed7aa", border: "1px solid #9a3412" }} />
                      <span>1-4 detections</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "#fbbf24", border: "1px solid #92400e" }} />
                      <span>5-10 detections</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: "#dc2626", border: "1px solid #ffffff" }} />
                      <span>10+ detections</span>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          </TabsContent>

          {/* Reports Tab - Data Export and Tables */}
          <TabsContent value="reports" className="mt-4">
            <Card className="p-3">
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-sm font-semibold">Detection Records</h3>
                  <p className="text-xs text-muted-foreground">
                    {filteredDetections.length} {detectionFilter === "all" ? "total" : detectionFilter} detections
                  </p>
                </div>
                <Button onClick={downloadCSV} variant="outline" size="sm" className="gap-2 h-8">
                  <Download className="h-3 w-3" />
                  Export CSV
                </Button>
              </div>
              <div className="h-[500px] overflow-auto border rounded-lg">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="text-xs">ID</TableHead>
                      <TableHead className="text-xs">Device</TableHead>
                      <TableHead className="text-xs">Status</TableHead>
                      <TableHead className="text-xs">Confidence</TableHead>
                      <TableHead className="text-xs">Location (Lat, Lng)</TableHead>
                      <TableHead className="text-xs">Detected At</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredDetections.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground text-sm">
                          No detections
                        </TableCell>
                      </TableRow>
                    ) : (
                      filteredDetections.map((detection) => (
                        <TableRow key={detection.id} className="text-xs">
                          <TableCell className="font-medium">#{detection.id}</TableCell>
                          <TableCell>#{detection.device_id}</TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                detection.action_status === "addressed" ? "default" :
                                detection.action_status === "pending" ? "secondary" :
                                "destructive"
                              }
                              className="text-xs"
                            >
                              {detection.action_status.replace("_", " ")}
                            </Badge>
                          </TableCell>
                          <TableCell>{(detection.ml_confidence * 100).toFixed(0)}%</TableCell>
                          <TableCell className="font-mono">
                            {detection.detection_latitude.toFixed(4)}, {detection.detection_longitude.toFixed(4)}
                          </TableCell>
                          <TableCell>
                            {format(new Date(detection.detected_at), "MMM d, HH:mm")}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardLayout>
  )
}