const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1" 

interface ApiResponse<T = any> {
  success: boolean
  message: string
  data?: T
}

interface LoginResponse {
  access_token: string
  token_type: string
  expires_in: number
  user: {
    user_id: string
    name: string
    email: string | null
    role?: "admin" | "personnel"
  }
}

interface User {
  user_id: string
  name: string
  email: string | null
  role?: "admin" | "personnel"
  created_at?: string
  updated_at?: string
}

interface CreateUserData {
  email: string
  password: string
  name: string
  role: "admin" | "personnel"
}

interface UpdateUserData {
  name?: string
  role?: "admin" | "personnel"
}

interface RegisterData {
  email: string
  password: string
  name: string
}

interface Device {
  device_id: string
  latitude: number
  longitude: number
  battery_level: number
  status: "active" | "inactive" | "online"
  last_heartbeat: string
  registered_by: string
  registered_at: string
}

interface DeviceRegistration extends Device {
  registration_token: string
}

interface Detection {
  id: number
  device_id: string
  detected_at: string
  detection_latitude: number
  detection_longitude: number
  action_status: "pending" | "not_addressed" | "addressed"
  ml_confidence: number
  action_taken_by: string | null
  action_notes: string | null
  action_taken_at: string | null
}

class ApiClient {
  private token: string | null = null

  constructor() {
    this.token = localStorage.getItem("token")
  }

  setToken(token: string) {
    this.token = token
    localStorage.setItem("token", token)
  }

  clearToken() {
    this.token = null
    localStorage.removeItem("token")
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      "Accept": "application/json",
      ...(options.headers as Record<string, string>),
    }

    if (this.token) {
      headers["Authorization"] = `Bearer ${this.token}`
    }

    const url = `${API_URL}${endpoint}`

    const response = await fetch(url, {
      ...options,
      headers,
    })

    if (!response.ok) {
      if (response.status === 401 && !endpoint.includes("/auth/login")) {
        this.clearToken()
        window.location.href = "/login"
      }
      
      let error: any
      const contentType = response.headers.get("content-type")
      
      if (contentType && contentType.includes("application/json")) {
        try {
          error = await response.json()
        } catch {
          error = { detail: `Request failed with status ${response.status}` }
        }
      } else {
        error = { detail: `Request failed with status ${response.status}` }
      }
      
      // Log detailed error information for debugging
      if (response.status === 422) {
        console.error("422 Validation Error Details:", {
          url: response.url,
          status: response.status,
          error: error,
          headers: Object.fromEntries(response.headers.entries()),
          // Expand the error object completely
          errorDetail: JSON.stringify(error, null, 2)
        })
      }
      
      if (response.status === 500) {
        console.error("500 Internal Server Error Details:", {
          url: response.url,
          status: response.status,
          error: error,
          headers: Object.fromEntries(response.headers.entries()),
          errorDetail: JSON.stringify(error, null, 2)
        })
      }
      
      // Handle different error response formats
      let errorMessage = "Request failed"
      
      if (response.status === 401) {
        errorMessage = "Invalid email or password"
      } else if (response.status === 400) {
        errorMessage = error.detail || "Bad request"
      } else if (response.status === 422) {
        errorMessage = "Invalid input data"
      } else if (response.status === 500) {
        errorMessage = "Server error"
      } else if (error.detail) {
        errorMessage = Array.isArray(error.detail) ? error.detail[0]?.msg || error.detail[0] : error.detail
      } else if (error.message) {
        errorMessage = error.message
      } else if (error.error) {
        errorMessage = error.error
      } else if (typeof error === 'string') {
        errorMessage = error
      }
      
      throw new Error(errorMessage)
    }

    // Handle empty responses (like DELETE operations)
    if (response.status === 204 || response.headers.get("content-length") === "0") {
      return {} as T
    }

    const contentType = response.headers.get("content-type")
    if (!contentType || !contentType.includes("application/json")) {
      throw new Error("Expected JSON response but received different content type")
    }

    try {
      return await response.json()
    } catch (error) {
      throw new Error("Failed to parse JSON response")
    }
  }

  async login(email: string, password: string): Promise<LoginResponse> {
    // Backend expects exactly: { email, password }
    const response = await this.request<ApiResponse<LoginResponse>>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ 
        email: email.trim().toLowerCase(), 
        password: password 
      }),
    })
    
    // Backend wraps response in ApiResponse format
    if (!response.data) {
      console.error("No data in response:", response)
      throw new Error(response.message || "Login failed - no data received")
    }
    
    return response.data
  }

  async register(data: RegisterData): Promise<LoginResponse> {
    try {
      // Backend expects: { email, password, name, role }
      const registrationData = {
        email: data.email.trim().toLowerCase(),
        password: data.password,
        name: data.name.trim(),
        role: "personnel" // Default role for registration
      }

      const response = await this.request<ApiResponse<LoginResponse>>("/auth/register", {
        method: "POST",
        body: JSON.stringify(registrationData),
      })
      
      return response.data!
      
    } catch (error: any) {
      console.error("Registration error:", error.message)
      
      // Auto-detect: If system not initialized, try initialize-admin instead
      if (error.message.includes("System not initialized") || 
          error.message.includes("Please initialize admin user first")) {
        try {
          return await this.initializeAdmin(data)
        } catch (initError: any) {
          console.error("Initialize admin error:", initError.message)
          throw new Error(`Failed to initialize system: ${initError.message}`)
        }
      }
      
      // Handle other specific errors
      if (error.message.includes("Email already registered")) {
        throw new Error("This email is already registered. Please login instead.")
      }
      if (error.message.includes("Cannot register as admin")) {
        throw new Error("Admin users must be created by existing admins.")
      }
      if (error.message.includes("Password must be at least 8 characters")) {
        throw new Error("Password must be at least 8 characters long")
      }
      if (error.message.includes("Invalid email format")) {
        throw new Error("Please enter a valid email address")
      }
      if (error.message.includes("500")) {
        throw new Error("Server error. Please check if the backend is running.")
      }
      if (error.message.includes("422") || error.message.includes("validation")) {
        throw new Error("Invalid registration data. Please check all fields.")
      }
      
      throw error
    }
  }

  // Initialize first admin user (first-time setup)
  async initializeAdmin(data: RegisterData): Promise<LoginResponse> {
    const adminData = {
      email: data.email.trim().toLowerCase(),
      password: data.password,
      name: data.name.trim(),
    }

    const response = await this.request<ApiResponse<LoginResponse>>("/auth/initialize-admin", {
      method: "POST",
      body: JSON.stringify(adminData),
    })
    
    return response.data!
  }

  // Logout method
  async logout(): Promise<void> {
    try {
      await this.request<{ success: boolean; message: string }>("/auth/logout", {
        method: "DELETE",
      })
    } catch (error) {
      // Continue with local logout even if server logout fails
      console.warn("Server logout failed:", error)
    } finally {
      this.clearToken()
    }
  }

  // Refresh token method
  async refreshToken(): Promise<LoginResponse> {
    return this.request<LoginResponse>("/auth/refresh", {
      method: "POST",
    })
  }

  // Change password method
  async changePassword(oldPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({
        old_password: oldPassword,
        new_password: newPassword,
      }),
    })
  }

  // Get current user profile
  async getCurrentUser(): Promise<LoginResponse["user"]> {
    const response = await this.request<ApiResponse<LoginResponse["user"]>>("/auth/me")
    return response.data!
  }

  // Update user profile
  async updateCurrentUser(data: { name: string }): Promise<LoginResponse["user"]> {
    const response = await this.request<ApiResponse<LoginResponse["user"]>>("/auth/me", {
      method: "PUT",
      body: JSON.stringify(data),
    })
    return response.data!
  }

  // User Management (Admin only)
  async getAllUsers(): Promise<User[]> {
    const response = await this.request<ApiResponse<User[]> | User[]>("/auth/users")
    if (Array.isArray(response)) {
      return response
    }
    return response.data || []
  }

  async createUser(data: CreateUserData): Promise<User> {
    const response = await this.request<ApiResponse<User> | User>("/auth/users", {
      method: "POST",
      body: JSON.stringify(data),
    })
    if ('user_id' in response) {
      return response
    }
    return response.data as User
  }

  async updateUser(userId: string, data: UpdateUserData): Promise<User> {
    const response = await this.request<ApiResponse<User> | User>(`/auth/users/${userId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    })
    if ('user_id' in response) {
      return response
    }
    return response.data as User
  }

  async deleteUser(userId: string): Promise<void> {
    await this.request<ApiResponse<void>>(`/auth/users/${userId}`, {
      method: "DELETE",
    })
  }

  // Device Management
  async getDevices(): Promise<Device[]> {
    try {
      const response = await this.request<ApiResponse<Device[]>>("/devices/")

      // Handle both wrapped and direct response formats
      if (response && response.data) {
        return response.data
      } else if (Array.isArray(response)) {
        // If backend returns devices array directly
        return response
      } else {
        return []
      }
    } catch (error) {
      console.error("Error fetching devices:", error)
      return []
    }
  }

  async getDevice(deviceId: string): Promise<Device> {
    const response = await this.request<ApiResponse<Device>>(`/devices/${deviceId}`)
    if (!response.data) throw new Error("Device not found")
    return response.data
  }

  async registerDevice(data: {
    id: string
    latitude: number
    longitude: number
    battery_level: number
    status?: "active" | "inactive" | "online"
  }): Promise<DeviceRegistration> {
    try {
      const response = await this.request<ApiResponse<DeviceRegistration>>("/devices/register", {
        method: "POST",
        body: JSON.stringify({
          device_id: data.id,  // Backend expects 'device_id', not 'id'
          latitude: data.latitude,
          longitude: data.longitude,
          battery_level: data.battery_level,
          status: data.status || "online"
        }),
      })
      
      // Backend wraps response in ApiResponse format
      return response.data!
    } catch (error: any) {
      console.error("Registration error:", error)
      
      // Handle specific backend errors
      if (error.message.includes("409")) {
        throw new Error("Device ID already exists. Please choose a different device ID.")
      }
      if (error.message.includes("422")) {
        throw new Error("Invalid device data. Please check all fields are filled correctly.")
      }
      if (error.message.includes("401")) {
        throw new Error("Authentication failed. Please log in again.")
      }
      throw new Error(error.message || "Failed to register device")
    }
  }

  async updateDevice(deviceId: string, data: {
    latitude?: number
    longitude?: number
    battery_level?: number
    status?: "active" | "inactive"
  }): Promise<Device> {
    const response = await this.request<ApiResponse<Device>>(`/devices/${deviceId}`, {
      method: "PUT",
      body: JSON.stringify(data),
    })
    if (!response.data) throw new Error("Failed to update device")
    return response.data
  }

  async deleteDevice(deviceId: string): Promise<void> {
    await this.request<ApiResponse<void>>(`/devices/${deviceId}`, {
      method: "DELETE",
    })
  }

  // Detection Management
  async getDetections(params?: {
    device_id?: string
    action_status?: "pending" | "not_addressed" | "addressed"
    limit?: number
    offset?: number
  }): Promise<Detection[]> {
    try {
      const queryParams = new URLSearchParams()
      if (params?.device_id) queryParams.append("device_id", params.device_id)
      if (params?.action_status) queryParams.append("action_status", params.action_status)
      if (params?.limit) queryParams.append("limit", params.limit.toString())
      if (params?.offset) queryParams.append("offset", params.offset.toString())

      const query = queryParams.toString()
      const endpoint = `/detections/${query ? `?${query}` : ""}`
      
      const response = await this.request<ApiResponse<Detection[]>>(endpoint)

      // Handle both wrapped and direct response formats
      if (response && response.data) {
        return response.data
      } else if (Array.isArray(response)) {
        // If backend returns detections array directly
        return response
      } else {
        return []
      }
    } catch (error) {
      console.error("Error fetching detections:", error)
      return []
    }
  }

  async getDetection(detectionId: number): Promise<Detection> {
    try {
      const response = await this.request<ApiResponse<Detection>>(`/detections/${detectionId}`)

      // Handle both wrapped and direct response formats
      if (response && response.data) {
        return response.data
      } else if (response && typeof response === 'object' && 'id' in response) {
        // If backend returns detection object directly
        return response as unknown as Detection
      } else {
        throw new Error("Detection not found")
      }
    } catch (error) {
      console.error("Error fetching detection:", error)
      throw error
    }
  }

  async createDetection(data: {
    device_id: string
    detection_latitude: number
    detection_longitude: number
    ml_confidence: number
    action_notes?: string
  }): Promise<Detection> {
    try {
      const response = await this.request<ApiResponse<Detection>>("/detections/", {
        method: "POST",
        body: JSON.stringify(data),
      })

      // Handle both wrapped and direct response formats
      if (response && response.data) {
        return response.data
      } else if (response && typeof response === 'object' && 'id' in response) {
        // If backend returns detection object directly
        return response as unknown as Detection
      } else {
        throw new Error("Failed to create detection")
      }
    } catch (error) {
      console.error("Error creating detection:", error)
      throw error
    }
  }

  async updateDetection(detectionId: number, data: {
    action_status: "pending" | "not_addressed" | "addressed"
    action_notes?: string
  }): Promise<Detection> {
    try {
      const response = await this.request<ApiResponse<Detection>>(`/detections/${detectionId}`, {
        method: "PUT",
        body: JSON.stringify(data),
      })
      
      // Backend wraps response in ApiResponse format
      return response.data!
    } catch (error) {
      console.error("Error updating detection:", error)
      throw error
    }
  }

  async deleteDetection(detectionId: number): Promise<void> {
    await this.request<ApiResponse<void>>(`/detections/${detectionId}`, {
      method: "DELETE",
    })
  }

  // Utility methods for common JSON operations
  async get<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: "GET" })
  }

  async post<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: "POST",
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async put<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: "PUT",
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async patch<T>(endpoint: string, data?: any): Promise<T> {
    return this.request<T>(endpoint, {
      method: "PATCH",
      body: data ? JSON.stringify(data) : undefined,
    })
  }

  async delete<T>(endpoint: string): Promise<T> {
    return this.request<T>(endpoint, { method: "DELETE" })
  }

  // Test backend connectivity
  async testConnection(): Promise<boolean> {
    try {
      const response = await fetch(`${API_URL}/health`, { method: "GET" })
      return response.ok
    } catch (error) {
      console.error("Backend connection test failed:", error)
      return false
    }
  }
}

export const api = new ApiClient()
export type { Device, DeviceRegistration, Detection, LoginResponse, RegisterData, ApiResponse, User, CreateUserData, UpdateUserData }

// Export additional auth types for better type safety
export interface LoginCredentials {
  username: string
  password: string
}

export interface AuthError {
  detail?: string | any[]
  message?: string
  error?: string
}

