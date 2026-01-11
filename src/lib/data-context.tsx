import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react'
import { api, type Detection, type Device, type User } from './api'

interface DataContextType {
  detections: Detection[]
  devices: Device[]
  users: User[]
  isLoading: boolean
  refreshDetections: () => Promise<void>
  refreshDevices: () => Promise<void>
  refreshUsers: () => Promise<void>
  refreshAll: () => Promise<void>
  clearData: () => void
  addDetection: (detection: Detection) => void
  updateDetection: (detection: Detection) => void
  deleteDetection: (id: number) => void
  updateDevice: (device: Device) => void
  addUser: (user: User) => void
  updateUser: (user: User) => void
  deleteUser: (userId: string) => void
}

const DataContext = createContext<DataContextType | undefined>(undefined)

export function DataProvider({ children }: { children: ReactNode }) {
  const [detections, setDetections] = useState<Detection[]>([])
  const [devices, setDevices] = useState<Device[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [hasInitialLoad, setHasInitialLoad] = useState(false)

  // Load initial data once
  const loadInitialData = useCallback(async () => {
    // Check if user is authenticated (has token)
    const token = localStorage.getItem('token')
    if (!token) {
      setIsLoading(false)
      return
    }
    
    if (hasInitialLoad) {
      return
    }
    
    setIsLoading(true)
    try {
      // Check user role from localStorage
      const storedUser = localStorage.getItem('user')
      const userRole = storedUser ? JSON.parse(storedUser).role : null
      const isAdmin = userRole === 'admin'
      
      // Load detections and devices for all users
      const promises: Promise<any>[] = [
        api.getDetections({ limit: 1000 }),
        api.getDevices(),
      ]
      
      // Load users only for admin
      if (isAdmin) {
        promises.push(api.getAllUsers())
      }
      
      const results = await Promise.all(promises)
      const detectionsData = results[0]
      const devicesData = results[1]
      const usersData = isAdmin ? results[2] : []
      
      setDetections(detectionsData)
      setDevices(devicesData)
      setUsers(usersData)
      setHasInitialLoad(true)
    } catch (error) {
      console.error('Failed to load initial data:', error)
    } finally {
      setIsLoading(false)
    }
  }, [hasInitialLoad])

  // Clear all cached data (for logout)
  const clearData = useCallback(() => {
    setDetections([])
    setDevices([])
    setUsers([])
    setHasInitialLoad(false)
    setIsLoading(false)
  }, [])

  // Load data on mount and when authentication changes
  useEffect(() => {
    const token = localStorage.getItem('token')
    if (token) {
      loadInitialData()
    } else {
      setIsLoading(false)
    }
  }, [loadInitialData])

  // Watch for token changes (login/logout)
  useEffect(() => {
    const checkAuth = () => {
      const token = localStorage.getItem('token')
      if (token && !hasInitialLoad) {
        loadInitialData()
      } else if (!token && hasInitialLoad) {
        clearData()
      }
    }

    // Check immediately
    checkAuth()

    // Set up interval to check for token changes
    const interval = setInterval(checkAuth, 500)
    return () => clearInterval(interval)
  }, [hasInitialLoad, loadInitialData, clearData])

  // Refresh functions (can be called manually)
  const refreshDetections = useCallback(async () => {
    try {
      const data = await api.getDetections({ limit: 1000 })
      setDetections(data)
    } catch (error) {
      console.error('Failed to refresh detections:', error)
    }
  }, [])

  const refreshDevices = useCallback(async () => {
    try {
      const data = await api.getDevices()
      setDevices(data)
    } catch (error) {
      console.error('Failed to refresh devices:', error)
    }
  }, [])

  const refreshUsers = useCallback(async () => {
    try {
      // Check if user is admin
      const storedUser = localStorage.getItem('user')
      const userRole = storedUser ? JSON.parse(storedUser).role : null
      
      if (userRole === 'admin') {
        const data = await api.getAllUsers()
        setUsers(data)
      }
    } catch (error) {
      console.error('Failed to refresh users:', error)
    }
  }, [])

  // Refresh all data (detections, devices, and users for admin)
  const refreshAll = useCallback(async () => {
    setIsLoading(true)
    try {
      // Check user role
      const storedUser = localStorage.getItem('user')
      const userRole = storedUser ? JSON.parse(storedUser).role : null
      const isAdmin = userRole === 'admin'
      
      // Load detections and devices for all users
      const promises: Promise<any>[] = [
        api.getDetections({ limit: 1000 }),
        api.getDevices(),
      ]
      
      // Load users only for admin
      if (isAdmin) {
        promises.push(api.getAllUsers())
      }
      
      const results = await Promise.all(promises)
      const detectionsData = results[0]
      const devicesData = results[1]
      const usersData = isAdmin ? results[2] : []
      
      setDetections(detectionsData)
      setDevices(devicesData)
      setUsers(usersData)
      setHasInitialLoad(true)
    } catch (error) {
      console.error('Failed to refresh all data:', error)
    } finally {
      setIsLoading(false)
    }
  }, [])

  // Real-time update functions
  const addDetection = useCallback((detection: Detection) => {
    setDetections(prev => [detection, ...prev])
  }, [])

  const updateDetection = useCallback((detection: Detection) => {
    setDetections(prev => prev.map(d => d.id === detection.id ? detection : d))
  }, [])

  const deleteDetection = useCallback((id: number) => {
    setDetections(prev => prev.filter(d => d.id !== id))
  }, [])

  const updateDevice = useCallback((device: Device) => {
    setDevices(prev => {
      const exists = prev.some(d => d.device_id === device.device_id)
      if (exists) {
        return prev.map(d => d.device_id === device.device_id ? device : d)
      } else {
        return [device, ...prev]
      }
    })
  }, [])

  const addUser = useCallback((user: User) => {
    setUsers(prev => [user, ...prev])
  }, [])

  const updateUser = useCallback((user: User) => {
    setUsers(prev => prev.map(u => u.user_id === user.user_id ? user : u))
  }, [])

  const deleteUser = useCallback((userId: string) => {
    setUsers(prev => prev.filter(u => u.user_id !== userId))
  }, [])

  return (
    <DataContext.Provider
      value={{
        detections,
        devices,
        users,
        isLoading,
        refreshDetections,
        refreshDevices,
        refreshUsers,
        refreshAll,
        clearData,
        addDetection,
        updateDetection,
        deleteDetection,
        updateDevice,
        addUser,
        updateUser,
        deleteUser,
      }}
    >
      {children}
    </DataContext.Provider>
  )
}

export function useData() {
  const context = useContext(DataContext)
  if (context === undefined) {
    throw new Error('useData must be used within a DataProvider')
  }
  return context
}
