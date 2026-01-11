"use client"

import { useState, useEffect } from "react"
import { DashboardLayout } from "@/components/dashboard-layout"
import { api, type Device, type DeviceRegistration } from "@/lib/api"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DeviceModal } from "@/components/device-modal"
import { Plus, Battery, MapPin, Clock, AlertCircle, CheckCircle, Copy, Cpu } from "lucide-react"
import { format } from "date-fns"
import useSWR from "swr"
import { useAuth } from "@/lib/auth-context"

// Helper function to format timestamp as HH:MM:SS:mmm
const formatTimestamp = (date: Date): string => {
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  const seconds = date.getSeconds().toString().padStart(2, '0')
  const milliseconds = date.getMilliseconds().toString().padStart(3, '0')
  return `${hours}:${minutes}:${seconds}:${milliseconds}`
}

export default function DevicesPage() {
  const { isAdmin } = useAuth()
  const [registerOpen, setRegisterOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState("")
  const [errorMessage, setErrorMessage] = useState("")
  const [registeredDevice, setRegisteredDevice] = useState<DeviceRegistration | null>(null)

  const { data: devices = [], mutate } = useSWR<Device[]>("/devices", () => api.getDevices())

  // Real-time updates via Server-Sent Events (SSE)
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) return
    
    const eventSource = new EventSource(
      `http://localhost:8000/api/v1/realtime/stream?token=${token}`
    )

    eventSource.onopen = () => {
      // Real-time connection established
    }

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        
        if (data.type === 'device' || data.type === 'detection') {
          // Refresh devices list when device or detection changes occur
          mutate()
        }
      } catch (error) {
        console.error(`[SSE DEVICES ERROR] Error parsing SSE event:`, error)
      }
    }

    eventSource.onerror = (error) => {
      console.error(`[SSE DEVICES ERROR] SSE connection error:`, error)
      eventSource.close()
    }

    return () => {
      eventSource.close()
    }
  }, [mutate])

  const [formData, setFormData] = useState({
    id: "",
    latitude: "",
    longitude: "",
    battery_level: "100",
  })

  const handleRegister = async () => {
    setIsLoading(true)
    setErrorMessage("")
    setSuccessMessage("")
    
    try {
      const device = await api.registerDevice({
        id: formData.id,
        latitude: Number.parseFloat(formData.latitude),
        longitude: Number.parseFloat(formData.longitude),
        battery_level: Number.parseFloat(formData.battery_level),
        status: "online" // Set default status to online
      })
      
      // Store the registered device info to show to user
      setRegisteredDevice(device)
      setSuccessMessage(`Device "${device.device_id}" registered successfully!`)
      
      // Refresh the devices list
      mutate()
      
      // Reset form
      setFormData({
        id: "",
        latitude: "",
        longitude: "",
        battery_level: "100",
      })
    } catch (error: any) {
      console.error("Failed to register device:", error)
      setErrorMessage(error.message || "Failed to register device. Please try again.")
    } finally {
      setIsLoading(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "active":
      case "online":
        return "bg-green-500"
      case "inactive":
        return "bg-gray-500"
      default:
        return "bg-gray-500"
    }
  }

  return (
    <DashboardLayout>
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Cpu className="h-6 w-6 text-primary" />
              Device Management
            </h1>
            <p className="text-muted-foreground text-sm mt-0.5">
              Monitor and manage your edge AI devices
            </p>
          </div>
          {isAdmin && (
            <Button onClick={() => setRegisterOpen(true)}>
              <Plus className="h-4 w-4" />
              <span className="ml-2">Register Device</span>
            </Button>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-white/50">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Total Devices</CardTitle>
              <MapPin className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{devices.length}</div>
            </CardContent>
          </Card>
          <Card className="border-white/50">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Active Devices</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{devices.filter((d) => d.status === "active" || d.status === "online").length}</div>
            </CardContent>
          </Card>
          <Card className="border-white/50">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Avg Battery</CardTitle>
              <Battery className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">
                {devices.length > 0
                  ? Math.round(devices.reduce((acc, d) => acc + d.battery_level, 0) / devices.length)
                  : 0}
                %
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Devices Table */}
        <Card className="border-white/50">
          <CardHeader>
            <CardTitle>Registered Devices</CardTitle>
            <CardDescription>View and manage all registered edge AI devices</CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Device ID</TableHead>
                  {isAdmin && <TableHead>Token Status</TableHead>}
                  <TableHead>Coordinates</TableHead>
                  <TableHead>Battery</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Activity</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {devices.map((device) => (
                  <TableRow key={device.device_id}>
                    <TableCell className="font-mono text-xs">{device.device_id}</TableCell>
                    {isAdmin && (
                      <TableCell className="text-xs text-muted-foreground">
                        <Badge variant="secondary">Configured</Badge>
                      </TableCell>
                    )}
                    <TableCell className="text-sm text-muted-foreground">
                      {device.latitude.toFixed(4)}, {device.longitude.toFixed(4)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-16 rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full ${device.battery_level > 20 ? "bg-green-500" : "bg-red-500"}`}
                            style={{ width: `${device.battery_level}%` }}
                          />
                        </div>
                        <span className="text-xs">{device.battery_level}%</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className={getStatusColor(device.status)}>
                        {device.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {device.last_heartbeat 
                        ? format(new Date(device.last_heartbeat), "MMM d, HH:mm")
                        : "Never"
                      }
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setSelectedDevice(device)
                          setDetailsOpen(true)
                        }}
                      >
                        View
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Register Device Dialog */}
        <Dialog 
          open={registerOpen} 
          onOpenChange={(open) => {
            setRegisterOpen(open)
            if (!open) {
              setSuccessMessage("")
              setErrorMessage("")
              setRegisteredDevice(null)
            }
          }}
        >
          <DialogContent className="max-w-md">
            <DialogHeader className="space-y-1">
              <DialogTitle className="text-xl">Register New Device</DialogTitle>
            </DialogHeader>
            
            {/* Success Message */}
            {successMessage && registeredDevice && (
              <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-600" />
                  <span className="font-semibold text-green-700 dark:text-green-400">{successMessage}</span>
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">
                    Registration Token
                  </p>
                  <div className="bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded p-3 flex items-center justify-between gap-2">
                    <span className="font-mono text-xs break-all text-slate-900 dark:text-slate-100">{registeredDevice.registration_token}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigator.clipboard.writeText(registeredDevice.registration_token)}
                      className="flex-shrink-0 h-7 w-7"
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    Save this token for device authentication.
                  </p>
                </div>
              </div>
            )}

            {/* Error Message */}
            {errorMessage && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
                <div className="flex items-center gap-2">
                  <AlertCircle className="h-5 w-5 text-red-600" />
                  <span className="font-semibold text-red-700 dark:text-red-400">Registration Failed</span>
                </div>
                <p className="text-sm text-red-600 dark:text-red-400 mt-2">{errorMessage}</p>
              </div>
            )}

            {/* Form Fields */}
            {!successMessage && (
              <div className="space-y-4">
                {/* Device ID Section */}
                <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-4">
                  <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-2">Device ID</p>
                  <Input
                    id="device_id"
                    placeholder="device_001"
                    value={formData.id}
                    onChange={(e) => setFormData({ ...formData, id: e.target.value })}
                    className="bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-600 text-sm"
                  />
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">
                    Unique identifier (e.g., device_001, sensor_gate_01)
                  </p>
                </div>

                {/* Location Section */}
                <div className="bg-blue-50 dark:bg-slate-800 rounded-lg p-4 border border-blue-200/50 dark:border-slate-700">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="p-2 bg-blue-500/10 rounded-lg">
                      <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Location</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">Latitude</p>
                      <Input
                        id="latitude"
                        type="number"
                        step="0.000001"
                        placeholder="14.5995"
                        value={formData.latitude}
                        onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                        className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-600 text-sm"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-xs text-slate-600 dark:text-slate-400 font-medium">Longitude</p>
                      <Input
                        id="longitude"
                        type="number"
                        step="0.000001"
                        placeholder="120.9842"
                        value={formData.longitude}
                        onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                        className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-600 text-sm"
                      />
                    </div>
                  </div>
                </div>

                {/* Battery Section */}
                <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-slate-800 dark:to-slate-900 rounded-lg p-4 border border-amber-200/50 dark:border-slate-700">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="p-2 bg-amber-500/10 rounded-lg">
                      <Battery className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Battery Level</span>
                  </div>
                  <Input
                    id="battery"
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    placeholder="100"
                    value={formData.battery_level}
                    onChange={(e) => setFormData({ ...formData, battery_level: e.target.value })}
                    className="bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-600 text-sm"
                  />
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1.5">Enter battery percentage (0-100%)</p>
                </div>
              </div>
            )}

            <DialogFooter className="gap-2 pt-2">
              <Button 
                variant="outline" 
                onClick={() => {
                  setRegisterOpen(false)
                  setSuccessMessage("")
                  setErrorMessage("")
                  setRegisteredDevice(null)
                }}
              >
                {successMessage ? "Close" : "Cancel"}
              </Button>
              {!successMessage && (
                <Button onClick={handleRegister} disabled={isLoading}>
                  {isLoading ? "Registering..." : "Register Device"}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Device Details Modal with Delete Functionality */}
        <DeviceModal
          device={selectedDevice}
          open={detailsOpen}
          onOpenChange={setDetailsOpen}
          onDelete={mutate}
          showDelete={true}
        />
      </div>
    </DashboardLayout>
  )
}
