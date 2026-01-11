"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import "leaflet/dist/leaflet.css"
import { MapContainer, TileLayer, Marker, useMap, Popup } from "react-leaflet"
import L, { Icon, type LatLngExpression } from "leaflet"
import MarkerClusterGroup from "react-leaflet-markercluster"
import { type Device, type Detection } from "@/lib/api"
import { useData } from "@/lib/data-context"
import { DetectionModal } from "./detection-modal"
import { DetectionNotification } from "./detection-notification"
import { MapLegend } from "./map-legend"
import { DeviceModal } from "@/components/device-modal"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Crosshair, Wifi, WifiOff, MapPin, Satellite, Map as MapIcon } from "lucide-react"

// Fix Leaflet default marker icon issue
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
})

// Custom marker icons
// Edge device marker (Location pin)
const deviceIcon = new Icon({
  iconUrl:
    "data:image/svg+xml;base64," +
    btoa(`
    <svg xmlns="http://www.w3.org/2000/svg" width="40" height="48" viewBox="0 0 40 48">
      <!-- Blue location pin -->
      <path d="M 20 2 C 28 2 34 8 34 16 C 34 28 20 46 20 46 C 20 46 6 28 6 16 C 6 8 12 2 20 2 Z" fill="#3b82f6"/>
      <!-- Inner circle -->
      <circle cx="20" cy="14" r="6" fill="white"/>
    </svg>
  `),
  iconSize: [40, 48],
  iconAnchor: [20, 48],
  popupAnchor: [0, -48],
  className: "device-marker",
})

// Not addressed detection icon (red)
const detectionNotAddressedIcon = new Icon({
  iconUrl:
    "data:image/svg+xml;base64," +
    btoa(`
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="#ef4444" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
      <circle cx="12" cy="10" r="2" fill="#ffffff"/>
    </svg>
  `),
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -28],
  className: "detection-not-addressed-marker",
})

const detectionNotAddressedIconPulsing = new Icon({
  iconUrl:
    "data:image/svg+xml;base64," +
    btoa(`
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="#ef4444" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
      <circle cx="12" cy="10" r="2" fill="#ffffff"/>
    </svg>
  `),
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -28],
  className: "detection-not-addressed-marker pulse-marker",
})

// Pending detection icon (yellow)
const detectionPendingIcon = new Icon({
  iconUrl:
    "data:image/svg+xml;base64," +
    btoa(`
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="#eab308" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
      <circle cx="12" cy="10" r="2" fill="#ffffff"/>
    </svg>
  `),
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -28],
  className: "detection-pending-marker",
})

const detectionPendingIconPulsing = new Icon({
  iconUrl:
    "data:image/svg+xml;base64," +
    btoa(`
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="#eab308" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
      <circle cx="12" cy="10" r="2" fill="#ffffff"/>
    </svg>
  `),
  iconSize: [28, 28],
  iconAnchor: [14, 28],
  popupAnchor: [0, -28],
  className: "detection-pending-marker pulse-marker",
})

// Real-time event interface
interface RealtimeEvent {
  type: string
  action: string
  data: Detection | Device
  timestamp: string
}

// This component adds the "Recenter" button and connection status
function MapControls({
  devices,
  detections,
  initialCenter,
  isConnected,
  mapLayer,
  onMapLayerChange,
}: {
  devices: Device[]
  detections: Detection[]
  initialCenter: LatLngExpression
  isConnected: boolean
  mapLayer: 'satellite' | 'street'
  onMapLayerChange: (layer: 'satellite' | 'street') => void
}) {
  const map = useMap()

  const handleRecenter = () => {
    // Get all device and active detection locations
    const devicePoints: LatLngExpression[] = devices.map((d) => [d.latitude, d.longitude])
    const detectionPoints: LatLngExpression[] = detections
      .filter((d) => d.action_status === "pending" || d.action_status === "not_addressed")
      .map((d) => [d.detection_latitude, d.detection_longitude])

    const allPoints = [...devicePoints, ...detectionPoints]

    // If there are no points, just go to the initial center
    if (allPoints.length === 0) {
      map.setView(initialCenter, 13)
      return
    }

    // Otherwise, fit all points into view with padding
    const bounds = L.latLngBounds(allPoints)
    map.fitBounds(bounds, { padding: [50, 50] })
  }

  return (
    <>
      {/* Connection status indicator - top right */}
      <div className="absolute top-4 right-4 z-[1000] bg-white px-3 py-2 rounded-md shadow-md flex items-center gap-2">
        {isConnected ? (
          <>
            <Wifi className="h-4 w-4 text-green-600" />
            <span className="text-xs font-medium text-green-600">Live</span>
          </>
        ) : (
          <>
            <WifiOff className="h-4 w-4 text-red-600" />
            <span className="text-xs font-medium text-red-600">Offline</span>
          </>
        )}
      </div>

      {/* Recenter button */}
      <Button
        variant="outline"
        size="icon"
        className="absolute top-16 right-4 z-[1000] bg-white shadow-md hover:bg-gray-100"
        onClick={handleRecenter}
        title="Recenter Map"
      >
        <Crosshair className="h-5 w-5 text-blue-600" />
      </Button>
      
      {/* Layer toggle button */}
      <Button
        variant="outline"
        size="icon"
        className="absolute top-28 right-4 z-[1000] bg-white shadow-md hover:bg-gray-100"
        onClick={() => onMapLayerChange(mapLayer === 'satellite' ? 'street' : 'satellite')}
        title={mapLayer === 'satellite' ? 'Switch to Street View' : 'Switch to Satellite View'}
      >
        {mapLayer === 'satellite' ? (
          <MapIcon className="h-5 w-5 text-blue-600" />
        ) : (
          <Satellite className="h-5 w-5 text-blue-600" />
        )}
      </Button>
    </>
  )
}

// Component to save and restore map position
function MapPositionManager({ devices }: { devices: Device[] }) {
  const map = useMap()
  const hasRestoredRef = useRef(false)

  useEffect(() => {
    // Restore saved position on mount (only once)
    if (!hasRestoredRef.current) {
      const savedPosition = sessionStorage.getItem('mapPosition')
      if (savedPosition) {
        try {
          const { center, zoom } = JSON.parse(savedPosition)
          map.setView(center, zoom)
        } catch (e) {
          console.error('Failed to restore map position:', e)
        }
      } else if (devices.length > 0) {
        // Only auto-center if no saved position and devices exist
        const devicePoints: LatLngExpression[] = devices.map((d) => [d.latitude, d.longitude])
        const bounds = L.latLngBounds(devicePoints)
        map.fitBounds(bounds, { padding: [50, 50] })
      }
      hasRestoredRef.current = true
    }

    // Save position whenever map moves or zooms
    const savePosition = () => {
      const center = map.getCenter()
      const zoom = map.getZoom()
      sessionStorage.setItem('mapPosition', JSON.stringify({
        center: [center.lat, center.lng],
        zoom
      }))
    }

    map.on('moveend', savePosition)
    map.on('zoomend', savePosition)

    return () => {
      map.off('moveend', savePosition)
      map.off('zoomend', savePosition)
    }
  }, [map, devices])

  return null
}

export function LiveMap() {
  const { detections, devices, addDetection, updateDetection, deleteDetection, updateDevice, refreshDetections } = useData()
  const [selectedDetection, setSelectedDetection] = useState<Detection | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null)
  const [deviceModalOpen, setDeviceModalOpen] = useState(false)
  const [isRealtimeConnected, setIsRealtimeConnected] = useState(false)
  const [notifications, setNotifications] = useState<Detection[]>([])
  const [newDetectionIds, setNewDetectionIds] = useState<Set<number>>(new Set())
  const [clusterModalOpen, setClusterModalOpen] = useState(false)
  const [clusterDetections, setClusterDetections] = useState<Detection[]>([])
  const [mapLayer, setMapLayer] = useState<'satellite' | 'street'>('satellite')

  // Create a serialized version of devices to detect actual changes
  const devicesSerializedRef = useRef<string>('')
  const [deviceRenderKey, setDeviceRenderKey] = useState(0)
  
  useEffect(() => {
    const newSerialized = JSON.stringify(devices.map(d => ({
      id: d.device_id,
      lat: d.latitude,
      lng: d.longitude,
      heartbeat: d.last_heartbeat
    })))
    
    if (newSerialized !== devicesSerializedRef.current) {
      devicesSerializedRef.current = newSerialized
      setDeviceRenderKey(prev => prev + 1)
    }
  }, [devices])

  // Log when detections array changes
  useEffect(() => {
    // Detections array updated
  }, [detections])

  // Handle cluster click
  const handleClusterClick = (cluster: any) => {
    const childMarkers = cluster.layer.getAllChildMarkers()
    
    const detectionIds = childMarkers.map((marker: any) => {
      const key = marker.options.alt || ''
      const match = key.match(/detection-(\d+)/)
      return match ? parseInt(match[1]) : null
    }).filter((id: number | null) => id !== null)

    // Get the actual detection objects and sort: not_addressed first, then by time
    const clusterDets = detections
      .filter(d => detectionIds.includes(d.id))
      .sort((a, b) => {
        if (a.action_status === 'not_addressed' && b.action_status !== 'not_addressed') return -1
        if (a.action_status !== 'not_addressed' && b.action_status === 'not_addressed') return 1
        return new Date(b.detected_at).getTime() - new Date(a.detected_at).getTime()
      })

    if (clusterDets.length > 0) {
      setClusterDetections(clusterDets)
      setClusterModalOpen(true)
    }
  }

  // Real-time updates via Server-Sent Events (SSE)
  useEffect(() => {
    const token = localStorage.getItem("token")
    if (!token) {
      console.error("No auth token available for SSE connection")
      return
    }

    // EventSource doesn't support custom headers, so pass token as query param
    const eventSource = new EventSource(
      `http://localhost:8000/api/v1/realtime/stream?token=${token}`
    )

    eventSource.onopen = () => {
      setIsRealtimeConnected(true)
    }

    eventSource.onmessage = (event) => {
      // Frontend receives SSE event
      const t_frontend_receive = performance.now()
      
      try {
        const data: RealtimeEvent = JSON.parse(event.data)

        if (data.type === "detection") {
          const detection = data.data as Detection
          
          if (data.action === "insert") {
            addDetection(detection)
            
            // Map display complete
            const t_display_complete = performance.now()
            
            // Calculate latencies
            const frontend_render_ms = t_display_complete - t_frontend_receive
            
            // Calculate backend-to-display latency (network + frontend render)
            // Backend sent broadcast_timestamp, we compare with our receive time
            let backend_to_display_ms = 0
            if ((detection as any).backend_broadcast_timestamp) {
              const backend_time = (detection as any).backend_broadcast_timestamp
              const frontend_receive_time = (t_frontend_receive + performance.timeOrigin) / 1000
              backend_to_display_ms = (frontend_receive_time - backend_time) * 1000 + frontend_render_ms
            }
            
            // Log latency data for analyzer script
            console.log(`\n[LATENCY_DATA - FRONTEND]`)
            console.log(`FRONTEND_RENDER_MS=${frontend_render_ms.toFixed(2)}`)
            console.log(`BACKEND_TO_DISPLAY_MS=${backend_to_display_ms.toFixed(2)}`)
            
            // Add to notifications (prevent duplicates)
            setNotifications((prev) => {
              const exists = prev.some(d => d.id === detection.id)
              return exists ? prev : [...prev, detection]
            })
            
            // Mark as new for pulsing animation
            setNewDetectionIds((prev) => new Set(prev).add(detection.id))
            setTimeout(() => {
              setNewDetectionIds((prev) => {
                const newSet = new Set(prev)
                newSet.delete(detection.id)
                return newSet
              })
            }, 10000)
            
          } else if (data.action === "update") {
            updateDetection(detection)
          } else if (data.action === "delete") {
            deleteDetection(detection.id)
          }
        } else if (data.type === "device") {
          const device = data.data as Device
          if (data.action === "insert" || data.action === "update") {
            updateDevice(device)
          }
        }
      } catch (error) {
        console.error(`[SSE ERROR] Error parsing SSE event:`, error)
      }
    }

    eventSource.onerror = (error) => {
      console.error(`[SSE ERROR] Connection error:`, error)
      setIsRealtimeConnected(false)
      eventSource.close()
    }

    return () => {
      eventSource.close()
    }
  }, [])

  // Only show not_addressed and pending (addressed detections are hidden from live map)
  // Use useMemo to ensure proper recalculation when detections change
  const limitedDetections = useMemo(() => {
    const filtered = detections
      .filter((detection) => 
        detection.action_status === "not_addressed" || 
        detection.action_status === "pending"
      )
      .sort((a, b) => new Date(b.detected_at).getTime() - new Date(a.detected_at).getTime())
    
    // Deduplicate by ID to prevent duplicate markers
    const seen = new Set<number>()
    return filtered.filter(d => {
      if (seen.has(d.id)) return false
      seen.add(d.id)
      return true
    })
  }, [detections])
  
  // Update cluster detections when global detections change
  useEffect(() => {
    if (clusterModalOpen && clusterDetections.length > 0) {
      // Update detections with latest data from global state
      const updatedClusterDets = clusterDetections
        .map(det => {
          const updated = detections.find(d => d.id === det.id)
          return updated || det
        })
        // Filter out addressed detections (no longer active)
        .filter(d => d.action_status !== "addressed")
      
      setClusterDetections(updatedClusterDets)
      
      // If all detections in cluster have been addressed, close the modal
      if (updatedClusterDets.length === 0) {
        setClusterModalOpen(false)
      }
    }
  }, [detections])

  const handleDetectionClick = (detection: Detection) => {
    setSelectedDetection(detection)
    setModalOpen(true)
    // Keep cluster modal open - don't close it
  }

  const handleDeviceClick = (device: Device) => {
    setSelectedDevice(device)
    setDeviceModalOpen(true)
  }

  const handleDetectionUpdate = async () => {
    // Refresh detections to get the updated data from API
    await refreshDetections()
    
    // Update cluster detections if the cluster modal is open
    // This ensures the cluster list shows the updated detection status
    if (clusterModalOpen && clusterDetections.length > 0) {
      // Find the updated detection in the global detections array and filter addressed ones
      const updatedClusterDetections = clusterDetections
        .map(cd => {
          const updated = detections.find(d => d.id === cd.id)
          return updated || cd
        })
        .filter(d => d.action_status !== "addressed")
      
      setClusterDetections(updatedClusterDetections)
      
      // If all detections in cluster have been addressed, close the modal
      if (updatedClusterDetections.length === 0) {
        setClusterModalOpen(false)
      }
    }
  }

  // This is just the *initial* center for when the map first loads
  const initialCenter: LatLngExpression =
    devices.length > 0 ? [devices[0].latitude, devices[0].longitude] : [8.9512, 125.5288] // Default to Butuan

  // Create custom cluster icons based on detection status
  const createClusterCustomIcon = (cluster: any) => {
    const childMarkers = cluster.getAllChildMarkers()
    const count = childMarkers.length

    // Determine cluster color based on count
    // 1-4: yellow (pending), 5-9: orange (mixed), 10+: red (urgent)
    let bgColor = "rgba(234, 179, 8, 1)" // Default 1-4: yellow
    
    if (count >= 5 && count <= 9) {
      bgColor = "rgba(249, 115, 22, 1)" // 5-9: orange
    } else if (count >= 10) {
      bgColor = "rgba(239, 68, 68, 1)" // 10+: red
    }

    return new L.DivIcon({
      html: `<div style="background-color: ${bgColor}; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 12px;"><span>${count}</span></div>`,
      className: `marker-cluster`,
      iconSize: L.point(40, 40, true),
      iconAnchor: [20, 20],
    })
  }

  return (
    <>
      <style>{`
        /* Custom cluster styles - circular and status-based */
        .marker-cluster {
          border-radius: 50% !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          border: 2px solid rgba(255, 255, 255, 0.8) !important;
          box-shadow: 0 2px 4px rgba(0, 0, 0, 0.2) !important;
        }
        
        .marker-cluster div {
          border-radius: 50% !important;
          width: 30px !important;
          height: 30px !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          color: white !important;
          font-weight: bold !important;
          font-size: 12px !important;
        }

        .marker-cluster-not-addressed {
          background-color: rgba(239, 68, 68, 0.8) !important;
        }
        .marker-cluster-not-addressed div {
          background-color: rgba(239, 68, 68, 1) !important;
        }

        .marker-cluster-pending {
          background-color: rgba(234, 179, 8, 0.8) !important;
        }
        .marker-cluster-pending div {
          background-color: rgba(234, 179, 8, 1) !important;
        }

        .marker-cluster-mixed {
          background-color: rgba(249, 115, 22, 0.8) !important;
        }
        .marker-cluster-mixed div {
          background-color: rgba(249, 115, 22, 1) !important;
        }

        .device-marker {
          filter: drop-shadow(0 0 8px rgba(59, 130, 246, 0.8));
          z-index: 1200 !important;
        }

        .detection-pending-marker {
          filter: drop-shadow(0 0 8px rgba(234, 179, 8, 0.8));
        }
        
        .detection-not-addressed-marker {
          filter: drop-shadow(0 0 8px rgba(239, 68, 68, 0.8));
        }

        .leaflet-popup {
          z-index: 1200 !important;
        }

        .leaflet-popup-content-wrapper {
          z-index: 1200 !important;
          background-color: white !important;
          border-radius: 8px !important;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15) !important;
          border: 1px solid #e5e7eb !important;
        }

        .leaflet-popup-content {
          margin: 12px 16px !important;
          color: #374151 !important;
        }

        .leaflet-popup-tip {
          background-color: white !important;
          border: 1px solid #e5e7eb !important;
        }

        [data-radix-dialog-overlay] {
          z-index: 1500 !important;
        }
        [data-radix-dialog-content] {
          z-index: 1501 !important;
        }
      `}</style>
      <div className="relative h-full w-full">
        <MapContainer 
          center={initialCenter} 
          zoom={13} 
          className="h-full w-full"
        >
          {/* Satellite tile layer (Esri World Imagery) */}
          {mapLayer === 'satellite' && (
            <TileLayer
              attribution='Tiles &copy; Esri'
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            />
          )}
          
          {/* Street map tile layer (OpenStreetMap) */}
          {mapLayer === 'street' && (
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
          )}
          
          {/* Save and restore map position */}
          <MapPositionManager devices={devices} />
          
          {/* Map controls and connection status */}
          <MapControls 
            devices={devices}
            detections={detections}
            initialCenter={initialCenter}
            isConnected={isRealtimeConnected}
            mapLayer={mapLayer}
            onMapLayerChange={setMapLayer}
          />

          {/* Device markers - not clustered */}
          {devices.map((device) => (
            <Marker
              key={`device-${device.device_id}-${deviceRenderKey}`}
              position={[device.latitude, device.longitude]}
              icon={deviceIcon}
              zIndexOffset={100}
              eventHandlers={{
                click: () => handleDeviceClick(device),
              }}
            >
              <Popup>
                <div className="text-sm">
                  <h3 className="font-semibold">ID: {device.device_id}</h3>
                  <p className="text-sm text-gray-600">Status: {device.status}</p>
                  <p className="text-sm text-gray-600">Battery: {device.battery_level}%</p>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* Single detection - show as cluster-style marker with "1" */}
          {limitedDetections.length === 1 && limitedDetections.map((detection) => {
            // Create cluster-style icon with "1" - use status to determine color
            const clusterClassName = detection.action_status === "not_addressed" 
              ? "marker-cluster-not-addressed" 
              : "marker-cluster-pending"
            
            // Create icon with dynamic class that reflects status
            const singleDetectionIcon = new L.DivIcon({
              html: `<div><span>1</span></div>`,
              className: `marker-cluster ${clusterClassName}`,
              iconSize: L.point(40, 40, true),
            })
            
            return (
              <Marker
                key={`detection-single-${detection.id}-${detection.action_status}`}
                position={[detection.detection_latitude, detection.detection_longitude]}
                icon={singleDetectionIcon}
                zIndexOffset={detection.action_status === "not_addressed" ? 1500 : 1000}
                eventHandlers={{
                  click: () => handleDetectionClick(detection)
                }}
              >
                <Popup>
                  <div className="p-3">
                    <h3 className="font-semibold text-sm">Detection #{detection.id}</h3>
                    <p className="text-xs text-gray-600">
                      Status:{" "}
                      <span
                        className={`font-medium ${
                          detection.action_status === "addressed"
                            ? "text-green-600"
                            : detection.action_status === "not_addressed"
                            ? "text-orange-600"
                            : "text-yellow-600"
                        }`}
                      >
                        {detection.action_status.replace("_", " ")}
                      </span>
                    </p>
                    <p className="text-xs text-gray-600">
                      Confidence: {(detection.ml_confidence * 100).toFixed(1)}%
                    </p>
                    <p className="text-xs text-gray-600">
                      Time: {new Date(detection.detected_at).toLocaleString()}
                    </p>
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

          {/* Multiple detections - use clustering */}
          {limitedDetections.length > 1 && (
            <MarkerClusterGroup
              key={`cluster-${limitedDetections.map(d => `${d.id}:${d.action_status}`).join('|')}`}
              iconCreateFunction={createClusterCustomIcon}
              maxClusterRadius={60}
              spiderfyOnMaxZoom={false}
              showCoverageOnHover={false}
              zoomToBoundsOnClick={false}
              animate={true}
              animateAddingMarkers={true}
              removeOutsideVisibleBounds={false}
              eventHandlers={{
                clusterclick: handleClusterClick
              }}
            >
              {limitedDetections.map((detection) => {
                const isNewDetection = newDetectionIds.has(detection.id)
                
                // Select icon based on status and whether it's new
                let markerIcon: Icon
                if (detection.action_status === "not_addressed") {
                  markerIcon = isNewDetection ? detectionNotAddressedIconPulsing : detectionNotAddressedIcon
                } else {
                  markerIcon = isNewDetection ? detectionPendingIconPulsing : detectionPendingIcon
                }
              
              return (
                <Marker
                  key={`detection-${detection.id}-${detection.action_status}-${isNewDetection}`}
                  position={[detection.detection_latitude, detection.detection_longitude]}
                  icon={markerIcon}
                  alt={`detection-${detection.id}`}
                  eventHandlers={{
                    click: () => handleDetectionClick(detection),
                  }}
                  zIndexOffset={detection.action_status === "not_addressed" ? 1500 : 1000}
                >
                </Marker>
              )
            })}
            </MarkerClusterGroup>
          )}
        </MapContainer>

        <MapLegend />
        
        {/* Real-time notification popups */}
        <div className="fixed top-4 right-4 z-[2000] space-y-2">
          {notifications.map((detection) => (
            <DetectionNotification
              key={`notification-${detection.id}`}
              detection={detection}
              onDismiss={() => {
                setNotifications((prev) => prev.filter((d) => d.id !== detection.id))
              }}
              autoHideDuration={2000}
            />
          ))}
        </div>
      </div>

      <DetectionModal
        detection={selectedDetection}
        open={modalOpen}
        onOpenChange={setModalOpen}
        onUpdate={handleDetectionUpdate}
      />

      <DeviceModal
        device={selectedDevice}
        open={deviceModalOpen}
        onOpenChange={setDeviceModalOpen}
        showDelete={false}
      />

      {/* Cluster Modal - Shows list of detections */}
      <Dialog open={clusterModalOpen} onOpenChange={setClusterModalOpen}>
        <DialogContent className={`max-w-lg max-h-[80vh] overflow-hidden flex flex-col bg-slate-900 border-slate-700 ${modalOpen ? 'blur-sm opacity-50 pointer-events-none' : ''}`}>
          <DialogHeader className="pb-4 border-b border-slate-700">
            <DialogTitle className="flex items-center gap-3 text-white text-xl">
              <div className="p-2 bg-slate-800 rounded-lg">
                <MapPin className="h-5 w-5 text-red-400" />
              </div>
              <div>
                <div className="font-bold">Detection Cluster</div>
                <div className="text-sm text-slate-400 font-normal">{clusterDetections.length} detection{clusterDetections.length !== 1 ? 's' : ''} in this area</div>
              </div>
            </DialogTitle>
          </DialogHeader>
          
          <div className="overflow-y-auto flex-1 -mx-6 px-6 py-2">
            <div className="space-y-3">
              {clusterDetections
                .sort((a, b) => {
                  // Sort by status (not_addressed first), then by confidence
                  if (a.action_status === "not_addressed" && b.action_status !== "not_addressed") return -1
                  if (a.action_status !== "not_addressed" && b.action_status === "not_addressed") return 1
                  return b.ml_confidence - a.ml_confidence
                })
                .map((detection) => {
                  const detectionDate = new Date(detection.detected_at)
                  const isUrgent = detection.action_status === "not_addressed"
                  
                  return (
                    <div
                      key={detection.id}
                      className={`group relative p-4 border-2 rounded-lg cursor-pointer transition-all duration-200 ${
                        isUrgent
                          ? "border-red-500/30 bg-red-950/20 hover:bg-red-950/40 hover:border-red-500/50"
                          : "border-yellow-500/30 bg-yellow-950/20 hover:bg-yellow-950/40 hover:border-yellow-500/50"
                      }`}
                      onClick={() => {
                        handleDetectionClick(detection)
                        // Keep cluster modal open so user can continue managing other detections
                      }}
                    >
                      {/* Status indicator bar */}
                      <div className={`absolute left-0 top-0 bottom-0 w-1 rounded-l-lg ${
                        isUrgent ? "bg-red-500" : "bg-yellow-500"
                      }`} />
                      
                      <div className="flex items-start gap-4">
                        {/* Detection Icon */}
                        <div className={`flex-shrink-0 p-2 rounded-full ${
                          isUrgent ? "bg-red-500/20" : "bg-yellow-500/20"
                        }`}>
                          <MapPin className={`h-5 w-5 ${
                            isUrgent ? "text-red-400" : "text-yellow-400"
                          }`} />
                        </div>
                        
                        {/* Detection Details */}
                        <div className="flex-1 min-w-0">
                          {/* Header row */}
                          <div className="flex items-center gap-2 mb-2">
                            <span className="font-bold text-white text-base">Detection #{detection.id}</span>
                            <span className={`px-2.5 py-0.5 text-xs font-bold rounded-full ${
                              isUrgent
                                ? "bg-red-500 text-white"
                                : "bg-yellow-500 text-slate-900"
                            }`}>
                              {isUrgent ? "not_addressed" : "pending"}
                            </span>
                          </div>
                          
                          {/* Info grid */}
                          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
                            <div>
                              <span className="text-slate-400">Confidence:</span>
                              <span className="ml-2 font-semibold text-white">{(detection.ml_confidence * 100).toFixed(0)}%</span>
                            </div>
                            <div>
                              <span className="text-slate-400">Time:</span>
                              <span className="ml-2 text-slate-300">{detectionDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <div className="col-span-2">
                              <span className="text-slate-400">Device:</span>
                              <span className="ml-2 text-slate-300 font-mono text-xs">{detection.device_id}</span>
                            </div>
                          </div>
                          
                          {/* Click hint */}
                          <div className="mt-2 text-xs text-slate-500 group-hover:text-slate-400 transition-colors">
                            Click to view full details →
                          </div>
                        </div>
                      </div>
                    </div>
                  )
                })}
            </div>
          </div>
          
          {/* Footer with summary */}
          <div className="pt-3 mt-2 border-t border-slate-700">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-300 font-medium">
                <span className="text-red-400 font-bold">{clusterDetections.filter(d => d.action_status === "not_addressed").length}</span>
                {" "}urgent, {" "}
                <span className="text-yellow-400 font-bold">{clusterDetections.filter(d => d.action_status === "pending").length}</span>
                {" "}pending
              </span>
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                <span>Live updates</span>
              </div>
            </div>
            <div className="mt-2 text-xs text-slate-500">
              Click any detection to edit. Modal stays open to manage multiple detections.
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
