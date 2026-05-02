// API client - replaces Supabase
// All requests go to http://localhost:4000/api

const BASE = 'http://localhost:4000/api';

async function request(method: string, path: string, body?: any) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include', // sends cookies
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

export const api = {
  // Auth
  auth: {
    signUp:  (body: any) => request('POST', '/auth/signup', body),
    signIn:  (body: any) => request('POST', '/auth/signin', body),
    signOut: ()          => request('POST', '/auth/signout'),
    me:      ()          => request('GET',  '/auth/me'),
  },

  // Incidents
  incidents: {
    list:   ()       => request('GET',    '/incidents'),
    create: (b: any) => request('POST',   '/incidents', b),
    update: (id: string, b: any) => request('PATCH', `/incidents/${id}`, b),
    delete: (id: string)         => request('DELETE', `/incidents/${id}`),
  },

  // Teams
  teams: {
    list:   ()       => request('GET',   '/teams'),
    create: (b: any) => request('POST',  '/teams', b),
    update: (id: string, b: any) => request('PATCH', `/teams/${id}`, b),
  },

  // Resources
  resources: {
    list:             ()       => request('GET',  '/resources'),
    create:           (b: any) => request('POST', '/resources', b),
    update:           (id: string, b: any) => request('PATCH', `/resources/${id}`, b),
    listRequests:     ()       => request('GET',  '/resources/requests'),
    createRequest:    (b: any) => request('POST', '/resources/requests', b),
    listAllocations:  ()       => request('GET',  '/resources/allocations'),
    createAllocation: (b: any) => request('POST', '/resources/allocations', b),
  },

  // Approvals
  approvals: {
    list:   ()       => request('GET',   '/approvals'),
    create: (b: any) => request('POST',  '/approvals', b),
    update: (id: string, b: any) => request('PATCH', `/approvals/${id}`, b),
  },

  // Deployments
  deployments: {
    list:   ()       => request('GET',   '/deployments'),
    create: (b: any) => request('POST',  '/deployments', b),
    update: (id: string, b: any) => request('PATCH', `/deployments/${id}`, b),
  },

  // Finance
  finance: {
    listTransactions:    ()       => request('GET',  '/finance/transactions'),
    createTransaction:   (b: any) => request('POST', '/finance/transactions', b),
    listDisasterEvents:  ()       => request('GET',  '/finance/disaster-events'),
    createDisasterEvent: (b: any) => request('POST', '/finance/disaster-events', b),
  },

  // Hospitals
  hospitals: {
    list:          ()       => request('GET',  '/hospitals'),
    create:        (b: any) => request('POST', '/hospitals', b),
    update:        (id: string, b: any) => request('PATCH', `/hospitals/${id}`, b),
    listPatients:  ()       => request('GET',  '/hospitals/patients'),
    admitPatient:  (b: any) => request('POST', '/hospitals/patients', b),
  },

  // Admin
  admin: {
    listUsers:    ()       => request('GET',   '/admin/users'),
    updateRole:   (id: string, role: string) => request('PATCH', `/admin/users/${id}/role`, { role }),
    listAuditLogs: ()      => request('GET',   '/admin/audit-logs'),
    listProfiles:  ()      => request('GET',   '/admin/profiles'),
  },
};
