import { addMinutes, subMinutes } from "date-fns";

export type Severity = "critical" | "high" | "medium" | "low";
export type IncidentStatus = "open" | "assigned" | "in_progress" | "resolved";
export type IncidentType = "fire" | "flood" | "medical" | "accident" | "earthquake" | "structural";

export interface Incident {
  id: string;
  title: string;
  type: IncidentType;
  severity: Severity;
  status: IncidentStatus;
  lat: number;
  lng: number;
  address: string;
  reportedAt: Date;
  assignedTeam?: string;
  description: string;
  resourcesNeeded: { name: string; qty: number }[];
}

export interface Team {
  id: string;
  name: string;
  status: "available" | "deployed" | "off_duty";
  members: number;
  lat: number;
  lng: number;
}

export interface Resource {
  id: string;
  name: string;
  category: "water" | "food" | "medical" | "shelter" | "equipment";
  quantity: number;
  threshold: number;
  unit: string;
}

const now = new Date();

// Centered around a metro area (San Francisco Bay) — generic enough for demo
export const incidents: Incident[] = [
  {
    id: "INC-1042",
    title: "Structure fire — apartment complex",
    type: "fire",
    severity: "critical",
    status: "in_progress",
    lat: 37.7849,
    lng: -122.4094,
    address: "1450 Market St",
    reportedAt: subMinutes(now, 6),
    assignedTeam: "Alpha-1",
    description: "3-alarm fire reported on the 4th floor. Evacuation in progress.",
    resourcesNeeded: [
      { name: "Water units", qty: 200 },
      { name: "Medic kits", qty: 12 },
    ],
  },
  {
    id: "INC-1041",
    title: "Multi-vehicle collision",
    type: "accident",
    severity: "high",
    status: "assigned",
    lat: 37.7649,
    lng: -122.4294,
    address: "US-101 N near Cesar Chavez",
    reportedAt: subMinutes(now, 14),
    assignedTeam: "Bravo-3",
    description: "5 vehicles, multiple injured. Lanes blocked.",
    resourcesNeeded: [{ name: "Medic kits", qty: 6 }],
  },
  {
    id: "INC-1040",
    title: "Flooding in basement levels",
    type: "flood",
    severity: "medium",
    status: "open",
    lat: 37.7549,
    lng: -122.4494,
    address: "990 Sunset Blvd",
    reportedAt: subMinutes(now, 38),
    description: "Storm drain backup affecting 4 buildings.",
    resourcesNeeded: [{ name: "Pumps", qty: 4 }],
  },
  {
    id: "INC-1039",
    title: "Medical emergency — cardiac",
    type: "medical",
    severity: "high",
    status: "in_progress",
    lat: 37.7949,
    lng: -122.3994,
    address: "Pier 39 Visitor Center",
    reportedAt: subMinutes(now, 22),
    assignedTeam: "Medic-2",
    description: "60yo male, cardiac arrest. CPR in progress.",
    resourcesNeeded: [{ name: "Defibrillator", qty: 1 }],
  },
  {
    id: "INC-1038",
    title: "Minor structural damage",
    type: "structural",
    severity: "low",
    status: "resolved",
    lat: 37.7449,
    lng: -122.4594,
    address: "212 Ocean Ave",
    reportedAt: subMinutes(now, 92),
    assignedTeam: "Charlie-2",
    description: "Wall cracking after small tremor. Inspected, safe.",
    resourcesNeeded: [],
  },
  {
    id: "INC-1037",
    title: "Gas leak reported",
    type: "structural",
    severity: "critical",
    status: "open",
    lat: 37.8049,
    lng: -122.4194,
    address: "88 Embarcadero",
    reportedAt: subMinutes(now, 2),
    description: "Strong odor reported by multiple callers. Area cordoned.",
    resourcesNeeded: [{ name: "Hazmat suits", qty: 8 }],
  },
];

export const teams: Team[] = [
  { id: "T1", name: "Alpha-1", status: "deployed", members: 6, lat: 37.7849, lng: -122.4094 },
  { id: "T2", name: "Bravo-3", status: "deployed", members: 5, lat: 37.7649, lng: -122.4294 },
  { id: "T3", name: "Charlie-2", status: "available", members: 4, lat: 37.7449, lng: -122.4594 },
  { id: "T4", name: "Delta-4", status: "available", members: 5, lat: 37.7749, lng: -122.4194 },
  { id: "T5", name: "Medic-2", status: "deployed", members: 3, lat: 37.7949, lng: -122.3994 },
  { id: "T6", name: "Echo-1", status: "available", members: 6, lat: 37.7349, lng: -122.4094 },
  { id: "T7", name: "Foxtrot-2", status: "off_duty", members: 4, lat: 37.7249, lng: -122.4794 },
];

export const resources: Resource[] = [
  { id: "R1", name: "Water", category: "water", quantity: 1200, threshold: 1500, unit: "units" },
  { id: "R2", name: "Food rations", category: "food", quantity: 5000, threshold: 2000, unit: "units" },
  { id: "R3", name: "Medical kits", category: "medical", quantity: 300, threshold: 400, unit: "kits" },
  { id: "R4", name: "Blankets", category: "shelter", quantity: 850, threshold: 500, unit: "units" },
  { id: "R5", name: "Defibrillators", category: "medical", quantity: 18, threshold: 10, unit: "units" },
  { id: "R6", name: "Hazmat suits", category: "equipment", quantity: 24, threshold: 30, unit: "units" },
  { id: "R7", name: "Pumps", category: "equipment", quantity: 12, threshold: 8, unit: "units" },
  { id: "R8", name: "Tents", category: "shelter", quantity: 140, threshold: 100, unit: "units" },
];

export const stats = {
  activeIncidents: incidents.filter((i) => i.status !== "resolved").length,
  availableTeams: teams.filter((t) => t.status === "available").length,
  resourcesLow: resources.filter((r) => r.quantity < r.threshold).length,
  pendingApprovals: 7,
};

export const SEVERITY_COLOR: Record<Severity, string> = {
  critical: "hsl(0 0% 20%)",
  high: "hsl(0 0% 25%)",
  medium: "hsl(0 0% 40%)",
  low: "hsl(0 0% 50%)",
};

export const SEVERITY_LABEL: Record<Severity, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
};

export const STATUS_LABEL: Record<IncidentStatus, string> = {
  open: "Open",
  assigned: "Assigned",
  in_progress: "In Progress",
  resolved: "Resolved",
};

// Templates used by the live activity simulator (Karachi area)
export const incidentTemplates: Omit<Incident, "id" | "reportedAt">[] = [
  {
    title: "Smoke detected — SITE warehouse",
    type: "fire",
    severity: "high",
    status: "open",
    lat: 24.8420,
    lng: 66.9920,
    address: "SITE Industrial Area, Karachi",
    description: "Automated smoke detector triggered.",
    resourcesNeeded: [{ name: "Water units", qty: 50 }],
  },
  {
    title: "Pedestrian struck near Tariq Road",
    type: "accident",
    severity: "critical",
    status: "open",
    lat: 24.8730,
    lng: 67.0640,
    address: "Tariq Road & Bahadurabad, Karachi",
    description: "Caller reports pedestrian unconscious.",
    resourcesNeeded: [{ name: "Medic kits", qty: 2 }],
  },
  {
    title: "Power line down on M.A. Jinnah Road",
    type: "structural",
    severity: "medium",
    status: "open",
    lat: 24.8650,
    lng: 67.0220,
    address: "M.A. Jinnah Road, Karachi",
    description: "Live wire on roadway.",
    resourcesNeeded: [],
  },
  {
    title: "Aftershock reported in Malir",
    type: "earthquake",
    severity: "low",
    status: "open",
    lat: 24.8950,
    lng: 67.2050,
    address: "Malir, Karachi",
    description: "Mag 2.8 felt by residents.",
    resourcesNeeded: [],
  },
];
