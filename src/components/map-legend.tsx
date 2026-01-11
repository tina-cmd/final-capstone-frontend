import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { MapPin, Radio, AlertCircle } from "lucide-react"

export function MapLegend() {
  return (
    <Card className="absolute bottom-4 left-4 z-[1000] w-56 shadow-lg">
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-xs flex items-center gap-1.5 font-semibold">
          <MapPin className="h-3.5 w-3.5" />
          Map Legend
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2 p-3 pt-0">
        {/* Devices Section */}
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-700 border-b pb-0.5">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-500"></div>
            <span>DEVICES</span>
          </div>
          <div className="flex items-center gap-1.5 pl-1">
            <div className="relative flex h-4 w-4 items-center justify-center">
              <MapPin className="h-4 w-4 text-blue-500 fill-blue-500" />
            </div>
            <span className="text-[10px] font-medium">Edge Device</span>
          </div>
        </div>

        {/* Detections Section */}
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-700 border-b pb-0.5">
            <AlertCircle className="h-3 w-3 text-red-500" />
            <span>DETECTIONS</span>
          </div>
          <div className="space-y-1 pl-1">
            <div className="flex items-center gap-1.5">
              <div className="relative flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="#ef4444" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
                  <circle cx="12" cy="10" r="2" fill="#ffffff"/>
                </svg>
                <div className="absolute w-5 h-5 rounded-full bg-red-500 opacity-20 animate-ping"></div>
              </div>
              <span className="text-[10px] font-medium text-red-600">Not Addressed</span>
            </div>
            <div className="flex items-center gap-1.5">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="#eab308" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
                <circle cx="12" cy="10" r="2" fill="#ffffff"/>
              </svg>
              <span className="text-[10px] font-medium text-yellow-600">Pending</span>
            </div>
          </div>
        </div>

        {/* Clusters Section */}
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold text-gray-700 border-b pb-0.5">
            <Radio className="h-3 w-3" />
            <span>CLUSTERS</span>
          </div>
          <div className="space-y-0.5 pl-1">
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-5 rounded-full bg-yellow-500 border border-white shadow-sm flex items-center justify-center">
                <span className="text-[9px] font-bold text-white">1-4</span>
              </div>
              <span className="text-[10px]">1-4 Detections</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-5 rounded-full bg-orange-500 border border-white shadow-sm flex items-center justify-center">
                <span className="text-[9px] font-bold text-white">5-9</span>
              </div>
              <span className="text-[10px]">5-9 Detections</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-5 h-5 rounded-full bg-red-600 border border-white shadow-sm flex items-center justify-center">
                <span className="text-[9px] font-bold text-white">10+</span>
              </div>
              <span className="text-[10px]">10+ Detections</span>
            </div>
          </div>
          <p className="text-[9px] text-muted-foreground italic pl-1 mt-1">
            Click cluster to view list
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
