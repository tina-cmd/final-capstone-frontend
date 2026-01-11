# Chainsaw Detection System - Frontend Specification

## 📋 Table of Contents
- [System Overview](#system-overview)
- [Technology Stack](#technology-stack)
- [Current Features](#current-features)
- [Planned Improvements](#planned-improvements)
- [User Interface Requirements](#user-interface-requirements)
- [Feature Specifications](#feature-specifications)

---

## 🎯 System Overview

**Purpose**: Real-time monitoring and management system for chainsaw detection in forest areas using edge AI devices.

**Target Users**:
- Forest Rangers (View detections, manage alerts)
- System Administrators (Full system management, user management)

**Core Value**: Provide instant awareness of illegal logging activities through real-time detection alerts and comprehensive analytics.

---

## 🛠 Technology Stack

### Frontend Framework
- **React 18.3** with TypeScript
- **Vite** for build tooling
- **React Router** for navigation

### UI & Styling
- **Tailwind CSS** - Utility-first styling
- **shadcn/ui** - Component library (light theme, eye-friendly)
- **Lucide Icons** - Modern icon set

### Data & State Management
- **SWR** - Data fetching and caching
- **React Context** - Authentication state
- **Server-Sent Events (SSE)** - Real-time updates

### Maps & Visualization
- **Leaflet** - Interactive maps
- **React Leaflet** - React integration
- **Marker Clustering** - Handle dense detection areas
- **Recharts** - Analytics charts

---

## ✅ Current Features

### 1. Authentication System
- User login/registration
- JWT token-based authentication
- Role-based access control (Admin/User)
- Protected routes

### 2. Dashboard (Live Map)
- Real-time detection display
- Interactive map with device locations
- SSE connection for instant updates
- Auto-center on devices

### 3. Detections Page (Action Center)
**Purpose**: Operational response center for rangers to take immediate action on detections
**Focus**: Active/urgent detections only
- Default view: Today's detections
- Show ONLY active detections (not_addressed + pending status)
- Quick filters: Status, Device, Time range (last 24h, today, this week)
- **Primary View**: Action-oriented list with prominent buttons
- **Secondary View**: Map showing current active detections
- Sorting: Newest first, Highest confidence
- Quick status updates without modal
- Real-time updates via SSE
- Mobile-optimized for field use

### 4. Analytics Page (Insights & Reports)
**Purpose**: Strategic analysis and reporting for managers/admins
**Focus**: Historical data and patterns
- Default view: Last 30 days
- Show ALL detections including historical and addressed
- Deep analysis: Trends, patterns, geographic hotspots
- **Primary View**: Charts and graphs (trends over time)
- **Secondary Views**: Heatmap, data table, device comparison
- Advanced filters: Date ranges, status, devices, confidence threshold
- Export options: CSV, PDF reports, map screenshots
- Statistical insights: Average response time, peak hours, device performance
- Real-time updates via SSE

### 5. Devices Page
- View all registered devices
- Device registration (admin only)
- Device details and statistics
- Battery level monitoring
- Last heartbeat tracking

### 4. Analytics Page
- Time-series graphs
- Detection statistics
- Map visualization
- Filter by date range
- Export to CSV

### 5. Admin Panel
- User management
- Create/edit/delete users
- Role assignment

#### API Integration Details (User Management)

- Create User (Admin)
  - Endpoint: POST `/api/v1/auth/users`
  - Headers:
    - `Authorization: Bearer {token}` (admin token required)
    - `Content-Type: application/json`
  - Request body (JSON):
    ```json
    {
      "email": "newuser@example.com",
      "password": "SecurePass123",
      "name": "New User",
      "role": "personnel"  // or "admin" (only allowed when created by an admin)
    }
    ```
  - Response codes:
    - 200 OK: user created
    - 409 Conflict: email already registered
    - 422 Unprocessable Entity: validation error (invalid email/password/name)
    - 403 Forbidden: not authorized (or trying to create admin without permission)

- Register (Public)
  - Endpoint: POST `/api/v1/auth/register`
  - Request body (JSON):
    ```json
    {
      "email": "user@example.com",
      "password": "SecurePass123",
      "name": "John Doe"
    }
    ```
  - Behavior:
    - Default role is `personnel`.
    - If this is the very first user and system is uninitialized, registration may initialize the admin (special flow via `/auth/initialize`).
  - Response codes:
    - 200 OK: registration successful (returns access token and user info)
    - 409 Conflict: email already registered
    - 422 Unprocessable Entity: validation error

Notes for Frontend Developers:
- Ensure `Authorization` header is included for admin-only actions.
- The frontend `CreateUserData` type must match the backend `UserCreate` Pydantic model (email: string, password: string >=8 chars, name: string, role: "admin"|"personnel").
- Handle and display specific error messages returned by the API (409, 422, 403) so users see actionable feedback.


---

## 🚀 Planned Improvements

### HIGH PRIORITY

#### 1. Detection Status Workflow
**Current Issue**: Status transitions unclear
**Solution**:
```
NEW DETECTION → not_addressed (default)
  ↓ [Take Action button]
PENDING → pending
  ↓ [Mark as Addressed button]
ADDRESSED → addressed
```

**Button Logic**:
- `not_addressed`: Show "Take Action" button → changes to `pending`
- `pending`: Show "Mark as Addressed" button → changes to `addressed`
- `addressed`: Read-only, show completion timestamp

#### 2. Real-time Notification Popup
**Requirement**: Side notification when new detection arrives (live-map only)
**Specs**:
- Slide in from right side
- Display for 2 seconds
- Auto-dismiss
- Show: Detection time, location, device ID
- Sound alert (optional toggle)
- Pulsing/animated indicator

#### 3. Map Detection Clustering
**Problem**: 100+ detections from single device creates visual clutter
**Solutions**:
- Use MarkerClusterGroup for dense areas
- Color-coded clusters by count:
  - 1-10 detections: Green
  - 11-50 detections: Yellow/Orange
  - 51-100 detections: Orange/Red
  - 100+ detections: Deep Red
- Click cluster to zoom and expand
- Show count badge on cluster

#### 4. Animated Detection Markers
**Requirement**: New detections show "danger ping" animation
**Implementation**:
- Pulsing circle animation (ripple effect)
- Red/orange color for "not_addressed"
- Animation duration: 5-10 seconds for new detections
- Fade to static marker after period

#### 5. CSV Export Functionality
**Pages**: Analytics, Detections
**Export Content**:
```csv
Detection ID, Device ID, Date & Time, Latitude, Longitude, Status, Confidence, Actions Taken
DET001, DEV001, 2025-11-18 14:30:00, 14.5995, 120.9842, addressed, 0.95, "Ranger dispatched"
```

**Features**:
- Respect current filters
- Filename: `detections_export_YYYY-MM-DD.csv`
- Include metadata header (date range, total records)

#### 6. Device Status Alerts
**Low Battery Alert**: 
- Badge on device card when battery < 20%
- Visual indicator on map marker
- Count on dashboard stats

**Offline Alert**:
- Mark device offline if no heartbeat > 5 minutes
- Gray out on map
- Alert badge on devices page

#### 7. Error Handling with Modals
**Implementation**:
- Toast notifications for success messages (bottom-right)
- Modal dialogs for errors requiring attention
- Error categories:
  - Network errors
  - Authentication failures
  - Validation errors
  - Server errors (500)

#### 8. Map Re-centering Fix
**Issue**: Map briefly shows wrong location when navigating back
**Solution**:
- Use `key` prop to force remount on navigation
- Store last map position in sessionStorage
- Restore position if within same session

#### 9. Loading States
**Add to**:
- Initial page loads (skeleton loaders)
- Data fetching (spinner on cards)
- Form submissions (button loading state)
- Map tiles loading

### MEDIUM PRIORITY

#### 10. Enhanced Analytics
**Research**: Analyze similar detection systems
**Metrics to Add**:
- Detection frequency heatmap by hour/day
- Response time analysis (detection → addressed)
- Device performance comparison
- False positive rate tracking
- Geographic hotspot analysis
- Trend analysis (increasing/decreasing)

**Chart Types**:
- Line charts: Detections over time
- Bar charts: Detections by device
- Pie charts: Status distribution
- Heatmap: Time-of-day patterns
- Geographic heatmap: Hotspot areas

#### 11. Advanced Filtering
**Additional Filters**:
- Device ID dropdown
- Confidence threshold slider
- Location radius search
- Multiple status selection
- Sort by: date, confidence, status

#### 12. Mobile Responsiveness
**Requirements**:
- Stack layouts on mobile (< 768px)
- Touch-friendly buttons (min 44px)
- Collapsible sidebar navigation
- Optimized map controls for touch
- Swipe gestures for modals

#### 13. Admin Profile Management
**Features**:
- Edit user details (name, email)
- Change password (with confirmation)
- Disable/enable users
- View user activity log

### LOW PRIORITY

#### 14. Search Functionality
- Global search bar
- Search detections by ID, location, device
- Search devices by ID
- Search users by name/email

#### 15. Bulk Actions
- Select multiple detections
- Bulk status update
- Bulk export
- Bulk delete (admin only)

#### 16. Settings Page
- Notification preferences
- Map default view settings
- Data refresh intervals
- Language selection (future)

#### 17. Help & Documentation
- In-app tooltips
- User guide modal
- FAQ section
- System status page

---

## 🎨 User Interface Requirements

### Design Philosophy
- **Light Theme**: Easy on the eyes, professional
- **Clean & Minimal**: Reduce visual clutter
- **Responsive**: Works on desktop, tablet, mobile
- **Accessible**: WCAG 2.1 AA compliance

### Color Palette
```
Primary: Blue (#3B82F6) - Actions, links
Success: Green (#10B981) - Addressed detections, online devices
Warning: Orange (#F59E0B) - Pending, low battery
Danger: Red (#EF4444) - Not addressed, offline, alerts
Neutral: Slate (#64748B) - Text, borders
Background: White (#FFFFFF) / Light Gray (#F8FAFC)
```

### Typography
- **Headings**: Bold, clear hierarchy
- **Body Text**: 16px base, good contrast
- **Data Tables**: Monospace for IDs/coordinates

### Spacing & Layout
- Consistent padding (4px grid)
- Card-based layouts
- Adequate white space
- Clear visual grouping

---

## 📱 Page Architecture: Action-Focused vs Analysis-Focused

### 🚨 Detections Page = "Action Center"
**User Persona**: Forest rangers, field personnel
**Use Case**: "New alert just came in, what do I do?"

**Key Characteristics**:
- **Urgency-driven**: Red/orange color scheme for alerts
- **Action-first**: Large, prominent action buttons
- **Filtered by default**: Only shows active threats
- **Time-sensitive**: Focus on today/recent
- **Mobile-friendly**: Large touch targets, simple layout
- **Quick access**: Minimal clicks to take action

**Layout Structure**:
```
┌─────────────────────────────────────────────┐
│  🚨 Active Detections (15 Urgent, 8 Pending) │
├─────────────────────────────────────────────┤
│  [Today ▼] [All Status ▼] [All Devices ▼]  │
│  [🔄 Refresh] [📍 Show on Map]              │
├─────────────────────────────────────────────┤
│  Priority Queue (Newest & High Confidence)  │
│  ┌───────────────────────────────────────┐  │
│  │ ⚠️  Detection #247 - DEV001            │  │
│  │    95.3% confidence • Just now        │  │
│  │    14.5995°N, 120.9842°E              │  │
│  │    [Take Action →]                    │  │
│  └───────────────────────────────────────┘  │
│  ┌───────────────────────────────────────┐  │
│  │ ⚠️  Detection #246 - DEV002            │  │
│  │    88.7% confidence • 5 min ago       │  │
│  │    [Take Action →]                    │  │
│  └───────────────────────────────────────┘  │
└─────────────────────────────────────────────┘
```

**Workflow**:
1. Ranger opens page → sees urgent detections
2. Clicks "Take Action" → quick status popup
3. Marks as "Pending" with optional notes
4. After field verification → marks "Addressed"
5. Detection removed from action queue

---

### 📊 Analytics Page = "Insights & Reports"  
**User Persona**: Managers, administrators, researchers
**Use Case**: "What patterns are emerging? Generate monthly report"

**Key Characteristics**:
- **Insight-driven**: Blue/neutral color scheme for analysis
- **Data-first**: Charts, graphs, trends
- **Comprehensive**: All detections, all time periods
- **Strategic**: Look for patterns, not individual alerts
- **Export-friendly**: CSV, PDF, screenshots
- **Comparison tools**: Week-over-week, device performance

**Layout Structure**:
```
┌─────────────────────────────────────────────┐
│  📊 Detection Analytics & Reports            │
├─────────────────────────────────────────────┤
│  [Last 30 Days ▼] [Custom Range: From | To] │
│  [Export CSV 📥] [Export PDF 📄]            │
├─────────────────────────────────────────────┤
│  Summary Insights                           │
│  ┌────────┬────────┬────────┬─────────┐     │
│  │  247   │  8.2   │ 14:00  │  DEV001 │     │
│  │  Total │ Avg/Day│  Peak  │   Top   │     │
│  └────────┴────────┴────────┴─────────┘     │
├─────────────────────────────────────────────┤
│  [Trends] [Heatmap] [Devices] [Table]       │
│  ┌───────────────────────────────────────┐  │
│  │  📈 Detections Over Time               │  │
│  │  [Line chart showing daily trend]     │  │
│  │                                        │  │
│  │  📊 Detections by Hour                 │  │
│  │  [Bar chart showing time patterns]    │  │
│  │                                        │  │
│  │  🗺️  Geographic Heatmap                │  │
│  │  [Map with color intensity overlay]   │  │
│  └───────────────────────────────────────┘  │
└─────────────────────────────────────────────┘
```

**Workflow**:
1. Manager opens page → sees 30-day overview
2. Reviews trends → notices peak at 2pm daily
3. Switches to heatmap → identifies hotspot area
4. Exports CSV → includes in monthly report
5. Compares device performance → optimizes placement

---

## 📱 Feature Specifications

### Detection Status Management

#### Status Flow
```mermaid
graph LR
    A[New Detection] --> B[not_addressed]
    B --> |Take Action| C[pending]
    C --> |Mark Addressed| D[addressed]
```

#### UI Components
- **Status Badge**: Color-coded (Red → Orange → Green)
- **Action Button**: Context-sensitive label
- **Timestamp**: Show status change time
- **Notes Field**: Optional action notes

### Real-time Notification System

#### Component: `DetectionNotification.tsx`
**Props**:
```typescript
interface DetectionNotificationProps {
  detection: Detection
  onDismiss: () => void
  autoHideDuration?: number // default: 2000ms
}
```

**Behavior**:
- Slide animation from right
- Stack multiple notifications
- Click to view full details
- Dismiss on timeout or click

### Map Clustering Strategy

#### Cluster Thresholds
| Detection Count | Color | Icon Size |
|----------------|-------|-----------|
| 1 | Red Marker | Small |
| 2-10 | Light Orange | Medium |
| 11-50 | Orange | Medium |
| 51-100 | Dark Orange | Large |
| 100+ | Red | Large |

#### Cluster Interaction
1. **Hover**: Show count tooltip
2. **Click**: Zoom to cluster bounds
3. **Spider**: On max zoom, spider-out individual markers

### CSV Export Format

#### Analytics Export
```csv
# Chainsaw Detection System - Analytics Report
# Date Range: 2025-11-01 to 2025-11-18
# Total Detections: 247
# Exported: 2025-11-18 15:30:00

Detection ID,Device ID,Detected At,Latitude,Longitude,Confidence,Status,Action Notes
DET001,DEV001,2025-11-18 14:30:00,14.5995,120.9842,0.95,addressed,"Ranger dispatched"
DET002,DEV001,2025-11-18 15:45:00,14.6001,120.9855,0.89,pending,"Under investigation"
```

#### Detections Export
Same format, respects current page filters

---

## 🔄 User Flows

### Detection Response Flow
1. User viewing live map
2. New detection arrives → Notification slides in
3. User clicks notification → Detection modal opens
4. User reviews details
5. User clicks "Take Action" → Status changes to pending
6. User adds action notes
7. After verification, clicks "Mark as Addressed"
8. Detection archived, timestamp recorded

### Device Registration Flow (Admin)
1. Admin navigates to Devices page
2. Clicks "Register Device" button
3. Fills form: Device ID, Location, Battery
4. Submits form
5. Backend generates device token
6. Token displayed in modal (copy to clipboard)
7. Admin configures edge device with token
8. Device appears on map when first heartbeat received

### Analytics Export Flow
1. User selects date range and filters
2. Reviews data in charts/tables
3. Clicks "Export CSV" button
4. Browser downloads file
5. Success toast notification

---

## 🐛 Known Issues & Fixes

### Issue 1: Map Re-centering on Navigation
**Problem**: Map shows wrong location briefly when returning to live-map
**Root Cause**: Map state not preserved during unmount
**Fix**: 
- Add `key={Date.now()}` to force clean mount
- Or use sessionStorage to persist map center/zoom
- Implement proper cleanup in useEffect

### Issue 2: Marker Overlap (100+ detections)
**Problem**: Single device with many detections clutters map
**Root Cause**: No clustering mechanism
**Fix**: Implement MarkerClusterGroup with custom cluster icons

### Issue 3: No Visual Feedback for New Detections
**Problem**: User doesn't notice new detections arrive
**Fix**: Add animated pulse effect + side notification

---

## 📊 Performance Considerations

### Optimization Strategies
1. **Code Splitting**: Lazy load routes
2. **Memoization**: Use React.memo for expensive components
3. **Virtual Scrolling**: For large detection lists
4. **Debounced Search**: Prevent excessive API calls
5. **Image Optimization**: Compress map tiles, icons
6. **Cache Management**: Leverage SWR cache effectively

### Bundle Size Goals
- Initial Load: < 500KB gzipped
- Route Chunks: < 200KB each
- Total Assets: < 2MB

---

## 🧪 Testing Requirements

### Manual Testing Checklist
- [ ] Authentication flow (login/logout/register)
- [ ] Role-based access (admin vs user)
- [ ] Real-time updates (SSE connection)
- [ ] Map interactions (zoom, pan, click)
- [ ] CRUD operations (devices, detections)
- [ ] Filtering and search
- [ ] CSV export
- [ ] Mobile responsiveness
- [ ] Error handling
- [ ] Loading states

### Browser Compatibility
- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

---

## 📚 Future Enhancements

### Phase 2 Features
- Multi-language support
- Email notifications
- SMS alerts integration
- Advanced user permissions
- Custom alert rules
- Integration with GIS systems
- Weather data overlay
- Historical playback mode
- Predictive analytics (ML-based)

### Phase 3 Features
- Mobile native app (React Native)
- Offline mode support
- Voice commands
- AR visualization
- Drone integration
- Automated response workflows

---

## 🔐 Security Considerations

- HTTPS only in production
- JWT token expiration handling
- XSS prevention (sanitize inputs)
- CSRF protection
- Rate limiting on API calls
- Secure credential storage
- Audit logging for admin actions

---

## 📖 Documentation Links

- **API Documentation**: See `backend/API_DOCUMENTATION.md`
- **Device Setup**: See `edge/DEVICE_SETUP.md`
- **Deployment Guide**: See `DEPLOYMENT.md`
- **User Manual**: See `USER_MANUAL.md`

---

## 🤝 Contributing Guidelines

### Code Style
- Use TypeScript strict mode
- Follow ESLint rules
- Use Prettier for formatting
- Meaningful component/variable names
- Add comments for complex logic

### Git Workflow
- Feature branches: `feature/description`
- Bug fixes: `fix/description`
- Commit messages: Conventional Commits format

---

**Last Updated**: November 18, 2025  
**Version**: 1.0  
**Maintainer**: Thesis Project Team
