export interface User {
  id: string;
  email: string;
  fullName: string;
  role: 'admin' | 'supervisor' | 'crew' | 'viewer';
  department?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface Production {
  id: string;
  name: string;
  production_code: string | null;
  status: string;
  start_date: string | null;
  end_date: string | null;
  created_by_name: string;
  truck_count: string;
  scan_count: string;
  trucks?: Truck[];
  members?: ProductionMember[];
}

export interface ProductionMember {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  role: string;
  department: string;
}

export interface Truck {
  id: string;
  name: string;
  production_id: string;
  truck_number: string | null;
  department: string;
  licensePlate?: string | null;
  scan_count?: string;
  last_scanned?: string | null;
  production_name?: string;
}

export interface Scan {
  id: string;
  truck_id: string | null;
  production_id: string;
  scanned_by: string;
  scan_type: string;
  status: 'processing' | 'completed' | 'failed' | 'needs_review';
  scanned_at: string;
  completed_at: string | null;
  location: string | null;
  notes: string | null;
  scanned_by_name: string;
  truck_name: string | null;
  production_name: string;
  item_count?: string;
  items?: ScanItem[];
}

export interface ScanItem {
  id: string;
  scan_id: string;
  equipment_id: string | null;
  detected_name: string;
  detected_category: string;
  detected_brand: string | null;
  detected_model: string | null;
  quantity: number;
  confidence: number;
  condition: string;
  location_in_truck: string | null;
  verified: boolean;
  verified_by: string | null;
  notes: string | null;
  known_equipment_name?: string;
  replacement_value?: string;
}

export interface EquipmentCategory {
  id: string;
  name: string;
  description: string;
  icon: string;
  item_count: string;
}

export interface DashboardData {
  totalScans: { total: string; completed: string };
  recentScans: Scan[];
  categoryBreakdown: Array<{
    category: string;
    total_count: string;
    unique_items: string;
  }>;
  truckSummary: Array<{
    id: string;
    name: string;
    department: string;
    scan_count: string;
    last_scanned: string | null;
  }>;
  recentActivity: Array<{
    action: string;
    entity_type: string;
    details: any;
    created_at: string;
    full_name: string;
  }>;
}
