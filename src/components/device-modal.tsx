import React, { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "./ui/dialog";
import { Device, api } from "@/lib/api";
import { Button } from "./ui/button";
import { Trash2, AlertTriangle, Wifi, WifiOff, Battery, MapPin, Clock } from "lucide-react";

interface DeviceModalProps {
  device: Device | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDelete?: () => void;
  showDelete?: boolean; // New prop to control delete button visibility
}

export const DeviceModal: React.FC<DeviceModalProps> = ({ device, open, onOpenChange, onDelete, showDelete = false }) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  if (!device) return null;

  const handleDelete = async () => {
    try {
      setIsDeleting(true);
      await api.deleteDevice(device.device_id);
      onOpenChange(false);
      setShowConfirm(false);
      if (onDelete) {
        onDelete();
      }
    } catch (error) {
      console.error("Failed to delete device:", error);
      alert("Failed to delete device. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  };

  const isOnline = device.status === "online" || device.status === "active";
  const batteryStatus = device.battery_level > 50 ? "good" : device.battery_level > 20 ? "warning" : "critical";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader className="space-y-1">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-xl">Device Details</DialogTitle>
            <div className="flex items-center gap-2">
              {isOnline ? (
                <div className="flex items-center gap-1 px-2.5 py-1 bg-green-500/10 rounded-full border border-green-500/30">
                  <Wifi className="h-3.5 w-3.5 text-green-500" />
                  <span className="text-xs font-medium text-green-600">Online</span>
                </div>
              ) : (
                <div className="flex items-center gap-1 px-2.5 py-1 bg-gray-500/10 rounded-full border border-gray-500/30">
                  <WifiOff className="h-3.5 w-3.5 text-gray-500" />
                  <span className="text-xs font-medium text-gray-600">Offline</span>
                </div>
              )}
            </div>
          </div>
        </DialogHeader>

        <div className="space-y-4">
          {/* Device ID Section */}
          <div className="bg-slate-50 dark:bg-slate-900 rounded-lg p-4">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Device ID</p>
            <p className="font-mono text-sm font-medium mt-1 text-slate-900 dark:text-slate-100 break-all">{device.device_id}</p>
          </div>

          {/* Battery & Power Section */}
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-slate-800 dark:to-slate-900 rounded-lg p-4 border border-amber-200/50 dark:border-slate-700">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-lg ${
                  batteryStatus === "good" ? "bg-green-500/10" : 
                  batteryStatus === "warning" ? "bg-yellow-500/10" : 
                  "bg-red-500/10"
                }`}>
                  <Battery className={`h-4 w-4 ${
                    batteryStatus === "good" ? "text-green-600" : 
                    batteryStatus === "warning" ? "text-yellow-600" : 
                    "text-red-600"
                  }`} />
                </div>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Battery Level</span>
              </div>
              <span className={`text-lg font-bold ${
                batteryStatus === "good" ? "text-green-600" : 
                batteryStatus === "warning" ? "text-yellow-600" : 
                "text-red-600"
              }`}>{device.battery_level}%</span>
            </div>
            <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  batteryStatus === "good" ? "bg-green-500" : 
                  batteryStatus === "warning" ? "bg-yellow-500" : 
                  "bg-red-500"
                }`}
                style={{ width: `${device.battery_level}%` }}
              />
            </div>
          </div>

          {/* Location Section */}
          <div className="bg-blue-50 dark:bg-slate-800 rounded-lg p-4 border border-blue-200/50 dark:border-slate-700">
            <div className="flex items-center gap-2 mb-3">
              <div className="p-2 bg-blue-500/10 rounded-lg">
                <MapPin className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              </div>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Location</span>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600 dark:text-slate-400">Latitude</span>
                <span className="font-mono text-sm font-medium text-slate-900 dark:text-slate-100">{device.latitude.toFixed(6)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-600 dark:text-slate-400">Longitude</span>
                <span className="font-mono text-sm font-medium text-slate-900 dark:text-slate-100">{device.longitude.toFixed(6)}</span>
              </div>
            </div>
          </div>

          {/* Time Section */}
          <div className="bg-purple-50 dark:bg-slate-800 rounded-lg p-4 border border-purple-200/50 dark:border-slate-700">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 bg-purple-500/10 rounded-lg">
                <Clock className="h-4 w-4 text-purple-600 dark:text-purple-400" />
              </div>
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Last Activity</span>
            </div>
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{new Date(device.last_heartbeat).toLocaleString()}</p>
          </div>

          {showConfirm && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <div className="flex items-center gap-2 text-red-800 mb-2">
                <AlertTriangle className="h-5 w-5" />
                <p className="font-semibold">Are you sure?</p>
              </div>
              <p className="text-sm text-red-700 mb-3">
                This will permanently delete the device and all associated data. This action cannot be undone.
              </p>
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? "Deleting..." : "Yes, Delete"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setShowConfirm(false)}
                  disabled={isDeleting}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>
        {showDelete && (
          <DialogFooter>
            {!showConfirm && (
              <Button
                variant="destructive"
                onClick={() => setShowConfirm(true)}
                className="gap-2"
              >
                <Trash2 className="h-4 w-4" />
                Delete Device
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
};
