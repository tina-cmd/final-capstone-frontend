import { DashboardLayout } from "@/components/dashboard-layout"
import { LiveMap } from "@/components/live-map"

export default function DashboardPage() {
  return (
    <DashboardLayout>
      <div className="h-full">
        <LiveMap />
      </div>
    </DashboardLayout>
  )
}
