const API_BASE = '/api';

class ApiClient {
  private token: string | null = null;

  constructor() {
    this.token = localStorage.getItem('grip_token');
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('grip_token', token);
    } else {
      localStorage.removeItem('grip_token');
    }
  }

  getToken() {
    return this.token;
  }

  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const headers: Record<string, string> = {};

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    if (!(options.body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: { ...headers, ...options.headers },
    });

    if (res.status === 401) {
      this.setToken(null);
      window.location.href = '/login';
      throw new Error('Session expired');
    }

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: 'Request failed' }));
      throw new Error(body.error || `HTTP ${res.status}`);
    }

    return res.json();
  }

  async login(email: string, password: string) {
    const data = await this.request<{ token: string; user: any }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(data.token);
    return data;
  }

  async register(email: string, password: string, fullName: string, department?: string) {
    const data = await this.request<{ token: string; user: any }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, fullName, department }),
    });
    this.setToken(data.token);
    return data;
  }

  async getMe() {
    return this.request<any>('/auth/me');
  }

  async getProductions() {
    return this.request<any[]>('/productions');
  }

  async getProduction(id: string) {
    return this.request<any>(`/productions/${id}`);
  }

  async createProduction(data: any) {
    return this.request<any>('/productions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getTrucks(productionId?: string) {
    const qs = productionId ? `?productionId=${productionId}` : '';
    return this.request<any[]>(`/trucks${qs}`);
  }

  async createTruck(data: any) {
    return this.request<any>('/trucks', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async createScan(formData: FormData) {
    const headers: Record<string, string> = {};
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    const res = await fetch(`${API_BASE}/scans`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: 'Scan failed' }));
      throw new Error(body.error || `HTTP ${res.status}`);
    }

    return res.json();
  }

  async getScans(params?: { productionId?: string; truckId?: string; status?: string }) {
    const qs = new URLSearchParams();
    if (params?.productionId) qs.set('productionId', params.productionId);
    if (params?.truckId) qs.set('truckId', params.truckId);
    if (params?.status) qs.set('status', params.status);
    const qstr = qs.toString();
    return this.request<any[]>(`/scans${qstr ? '?' + qstr : ''}`);
  }

  async getScan(id: string) {
    return this.request<any>(`/scans/${id}`);
  }

  async compareScans(baselineId: string, currentId: string) {
    return this.request<any>(`/scans/${baselineId}/compare/${currentId}`);
  }

  async createEquipment(data: any) {
    return this.request<any>('/equipment', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async updateEquipment(id: string, data: any) {
    return this.request<any>(`/equipment/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async deleteEquipment(id: string) {
    return this.request<any>(`/equipment/${id}`, { method: 'DELETE' });
  }

  async barcodeLookup(code: string) {
    return this.request<any>(`/equipment/barcode/${encodeURIComponent(code)}`);
  }

  async addItemToLibrary(itemId: string) {
    return this.request<any>(`/scans/items/${itemId}/add-to-library`, { method: 'POST' });
  }

  async verifyItem(itemId: string, verified: boolean, notes?: string) {
    return this.request<any>(`/scans/items/${itemId}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ verified, notes }),
    });
  }

  async getEquipment(params?: { categoryId?: string; search?: string }) {
    const qs = new URLSearchParams();
    if (params?.categoryId) qs.set('categoryId', params.categoryId);
    if (params?.search) qs.set('search', params.search);
    const qstr = qs.toString();
    return this.request<any[]>(`/equipment${qstr ? '?' + qstr : ''}`);
  }

  async getCategories() {
    return this.request<any[]>('/equipment/categories');
  }

  async getDashboard(productionId: string) {
    return this.request<any>(`/reports/dashboard/${productionId}`);
  }

  async getInventoryReport(productionId: string) {
    return this.request<any[]>(`/reports/inventory/${productionId}`);
  }

  logout() {
    this.setToken(null);
  }
}

export const api = new ApiClient();
