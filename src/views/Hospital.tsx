"use client";

import { useState } from "react";
import { Plus, MapPin, Phone, AlertCircle, Bed, User2, Loader2 } from "lucide-react";
import { api } from "@/lib/api-client";
import { useLiveTable } from "@/hooks/useLiveData";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { staggerContainer, staggerItem } from "@/lib/motion";

function AnimatedBedBar({ pct, status }: { pct: number; status: string }) {
  return (
    <div className="flex-1 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
      <motion.div
        className={cn("h-full rounded-full",
          status === "overwhelmed"  ? "bg-red-500" :
          status === "at_capacity"  ? "bg-amber-500" : "bg-emerald-500")}
        initial={{ width: 0 }}
        animate={{ width: `${pct}%` }}
        transition={{ duration: 0.9, ease: [0.34, 1.56, 0.64, 1], delay: 0.25 }}
      />
    </div>
  );
}

const STATUS_STYLES: Record<string, { badge: string; label: string }> = {
  operational: { badge: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 border", label: "Operational" },
  at_capacity: { badge: "bg-amber-500/15 text-amber-400 border-amber-500/30 border",       label: "At Capacity"  },
  overwhelmed:  { badge: "bg-red-500/15 text-red-400 border-red-500/30 border",             label: "Overwhelmed"  },
  offline:      { badge: "bg-white/10 text-slate-400 border-white/15 border",               label: "Offline"      },
};

const SEVERITY_BADGE: Record<string, string> = {
  critical: "bg-red-500/15 text-red-400 border-red-500/30 border",
  high:     "bg-orange-500/15 text-orange-400 border-orange-500/30 border",
  medium:   "bg-amber-500/15 text-amber-400 border-amber-500/30 border",
  low:      "bg-emerald-500/15 text-emerald-400 border-emerald-500/30 border",
};

export default function Hospital() {
  const { data: hospitals, refetch: refetchHospitals } = useLiveTable("hospitals", { orderBy: "name" });
  const { data: patients, refetch: refetchPatients }   = useLiveTable("patients",  { orderBy: "admitted_at" });

  const [showDialog, setShowDialog]             = useState(false);
  const [showPatientDialog, setShowPatientDialog] = useState(false);
  const [busy, setBusy]                         = useState(false);
  const [formData, setFormData]     = useState({ name: "", address: "", phone: "", contact_person: "", total_beds: 0 });
  const [patientForm, setPatientForm] = useState({ name: "", age: "", severity: "high", hospital_id: "", medical_notes: "" });

  const handleAddHospital = async () => {
    if (!formData.name || !formData.phone) return toast.error("Please fill in all required fields");
    setBusy(true);
    try {
      await api.hospitals.create({
        name: formData.name, address: formData.address, phone: formData.phone,
        contact_person: formData.contact_person, total_beds: formData.total_beds,
      });
      toast.success("Hospital added successfully");
      setFormData({ name: "", address: "", phone: "", contact_person: "", total_beds: 0 });
      setShowDialog(false);
      refetchHospitals();
    } catch (err: any) {
      toast.error("Failed to add hospital", { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleAssignPatient = async () => {
    if (!patientForm.name || !patientForm.hospital_id) return toast.error("Please fill in patient details");
    setBusy(true);
    try {
      await api.hospitals.admitPatient({
        name: patientForm.name, age: patientForm.age ? parseInt(patientForm.age) : null,
        hospital_id: patientForm.hospital_id, severity: patientForm.severity, medical_notes: patientForm.medical_notes,
      });
      toast.success("Patient admitted successfully");
      setPatientForm({ name: "", age: "", severity: "high", hospital_id: "", medical_notes: "" });
      setShowPatientDialog(false);
      refetchPatients(); refetchHospitals();
    } catch (err: any) {
      toast.error("Failed to admit patient", { description: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <PagePlaceholder title="Hospital Coordination" subtitle="Bed management & patient admissions" icon={Bed} accentColor="text-blue-400">
      <div className="space-y-6">

        {/* Hospitals Grid */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm font-semibold">Hospital Network</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
                {hospitals.length} facilities registered
              </p>
            </div>
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Button size="sm" className="bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/20" onClick={() => setShowDialog(true)}>
                <Plus className="h-3.5 w-3.5 mr-1.5" /> Add Hospital
              </Button>
            </motion.div>
          </div>

          <motion.div variants={staggerContainer} initial="initial" animate="animate" className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {hospitals.map((hosp: any) => {
              const s = STATUS_STYLES[hosp.status] ?? STATUS_STYLES.offline;
              const usedBeds = hosp.total_beds - hosp.available_beds;
              const availPct = hosp.total_beds > 0 ? Math.round((hosp.available_beds / hosp.total_beds) * 100) : 0;
              const lowBeds = hosp.available_beds < hosp.total_beds * 0.2;

              return (
                <motion.div
                  key={hosp.id}
                  variants={staggerItem}
                  whileHover={{ y: -2, transition: { duration: 0.18 } }}
                  className={cn(
                    "rounded-xl border bg-white/[0.03] backdrop-blur-sm p-4 space-y-3",
                    "hover:bg-white/[0.05] transition-colors",
                    hosp.status === "overwhelmed" && "border-red-500/25 ring-1 ring-red-500/10",
                    hosp.status === "at_capacity" && "border-amber-500/20 ring-1 ring-amber-500/10",
                    hosp.status === "operational"  && "border-white/10",
                    hosp.status === "offline"       && "border-white/[0.06] opacity-70",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-sm">{hosp.name}</h3>
                    <span className={cn("text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full shrink-0", s.badge)}>
                      {s.label}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-muted-foreground">
                    {hosp.address && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{hosp.address}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      <Phone className="h-3 w-3 shrink-0" />
                      <span>{hosp.phone}</span>
                    </div>
                    {hosp.contact_person && (
                      <div className="flex items-center gap-2">
                        <User2 className="h-3 w-3 shrink-0" />
                        <span>{hosp.contact_person}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-white/[0.06]">
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Bed className="h-3 w-3" />
                        <span>Beds available</span>
                      </div>
                      <span className="font-mono text-xs">
                        <span className="text-foreground font-semibold">{hosp.available_beds}</span>
                        <span className="text-muted-foreground"> / {hosp.total_beds}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <AnimatedBedBar pct={availPct} status={hosp.status} />
                      <span className="text-[10px] font-mono text-muted-foreground w-8 text-right shrink-0">
                        {availPct}%
                      </span>
                    </div>
                  </div>

                  {lowBeds && (
                    <div className="p-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-400 flex items-center gap-2">
                      <AlertCircle className="h-3 w-3 shrink-0 animate-pulse" />
                      Low bed availability — immediate attention required
                    </div>
                  )}
                </motion.div>
              );
            })}

            {hospitals.length === 0 && (
              <motion.div variants={staggerItem} className="col-span-2 rounded-xl border border-white/10 bg-white/[0.02] p-14 text-center">
                <Bed className="h-10 w-10 mx-auto text-muted-foreground/30 mb-3" />
                <p className="text-sm text-muted-foreground">No hospitals registered yet.</p>
                <p className="text-xs text-muted-foreground/60 mt-1">Click "Add Hospital" to register the first facility.</p>
              </motion.div>
            )}
          </motion.div>
        </div>

        {/* Patient Admissions */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-sm font-semibold">Patient Admissions</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
                {patients.length} active records
              </p>
            </div>
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Button size="sm" variant="outline" className="border-white/10 bg-white/[0.03] hover:bg-white/[0.06]" onClick={() => setShowPatientDialog(true)}>
                <Plus className="h-3.5 w-3.5 mr-1.5" /> Admit Patient
              </Button>
            </motion.div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden">
            <div className="grid grid-cols-5 gap-4 px-4 py-3 border-b border-white/10 text-[10px] uppercase tracking-widest text-muted-foreground font-mono">
              <div>Name</div><div>Age</div><div>Hospital</div><div>Severity</div><div>Status</div>
            </div>
            <motion.div variants={staggerContainer} initial="initial" animate="animate" className="divide-y divide-white/[0.05]">
              {patients.map((patient: any) => {
                const hospital = hospitals.find((h: any) => h.id === patient.hospital_id);
                return (
                  <motion.div key={patient.id} variants={staggerItem}
                    className="grid grid-cols-5 gap-4 px-4 py-3 items-center hover:bg-white/[0.03] transition-colors">
                    <div className="font-medium text-sm">{patient.name}</div>
                    <div className="text-sm text-muted-foreground">{patient.age || "—"}</div>
                    <div className="text-sm text-muted-foreground truncate">{hospital?.name || "Unassigned"}</div>
                    <span className={cn("text-[10px] uppercase font-semibold px-2 py-0.5 rounded-full w-fit", SEVERITY_BADGE[patient.severity] ?? SEVERITY_BADGE.low)}>
                      {patient.severity}
                    </span>
                    <span className="text-[10px] uppercase font-mono text-muted-foreground">{patient.status}</span>
                  </motion.div>
                );
              })}
              {patients.length === 0 && (
                <motion.div variants={staggerItem} className="px-4 py-8 text-center text-sm text-muted-foreground">
                  No patients admitted yet.
                </motion.div>
              )}
            </motion.div>
          </div>
        </div>
      </div>

      {/* Add Hospital Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="bg-background border-white/10">
          <DialogHeader><DialogTitle>Add Hospital</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-1">
            <Input placeholder="Hospital Name *" className="bg-white/[0.04] border-white/10 focus:border-blue-500/50 text-black placeholder:text-gray-500" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
            <Input placeholder="Address" className="bg-white/[0.04] border-white/10 text-black placeholder:text-gray-500" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} />
            <Input placeholder="Phone Number *" className="bg-white/[0.04] border-white/10 text-black placeholder:text-gray-500" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
            <Input placeholder="Contact Person" className="bg-white/[0.04] border-white/10 text-black placeholder:text-gray-500" value={formData.contact_person} onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })} />
            <Input type="number" placeholder="Total Beds" className="bg-white/[0.04] border-white/10 text-black placeholder:text-gray-500" value={formData.total_beds || ""} onChange={(e) => setFormData({ ...formData, total_beds: parseInt(e.target.value) || 0 })} />
            <div className="flex gap-2 pt-1">
              <Button onClick={handleAddHospital} disabled={busy} className="flex-1 bg-blue-600 hover:bg-blue-500">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Add Hospital"}
              </Button>
              <Button onClick={() => setShowDialog(false)} variant="outline" className="flex-1 border-white/10">Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Admit Patient Dialog */}
      <Dialog open={showPatientDialog} onOpenChange={setShowPatientDialog}>
        <DialogContent className="bg-background border-white/10">
          <DialogHeader><DialogTitle>Admit Patient</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-1">
            <Input placeholder="Patient Name *" className="bg-white/[0.04] border-white/10 text-black placeholder:text-gray-500" value={patientForm.name} onChange={(e) => setPatientForm({ ...patientForm, name: e.target.value })} />
            <Input type="number" placeholder="Age" className="bg-white/[0.04] border-white/10 text-black placeholder:text-gray-500" value={patientForm.age} onChange={(e) => setPatientForm({ ...patientForm, age: e.target.value })} />
            <Select value={patientForm.severity} onValueChange={(val) => setPatientForm({ ...patientForm, severity: val })}>
              <SelectTrigger className="bg-white/[0.04] border-white/10 text-white"><SelectValue /></SelectTrigger>
              <SelectContent className="text-white">
                <SelectItem value="critical" className="text-white">Critical</SelectItem>
                <SelectItem value="high" className="text-white">High</SelectItem>
                <SelectItem value="medium" className="text-white">Medium</SelectItem>
                <SelectItem value="low" className="text-white">Low</SelectItem>
              </SelectContent>
            </Select>
            <Select value={patientForm.hospital_id} onValueChange={(val) => setPatientForm({ ...patientForm, hospital_id: val })}>
              <SelectTrigger className="bg-white/[0.04] border-white/10 text-white"><SelectValue placeholder="Select Hospital" /></SelectTrigger>
              <SelectContent className="text-white">
                {hospitals.map((h: any) => (
                  <SelectItem key={h.id} value={h.id} className="text-white">{h.name} ({h.available_beds} beds)</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Textarea placeholder="Medical Notes" className="bg-white/[0.04] border-white/10 resize-none text-black placeholder:text-gray-500" value={patientForm.medical_notes} onChange={(e) => setPatientForm({ ...patientForm, medical_notes: e.target.value })} />
            <div className="flex gap-2 pt-1">
              <Button onClick={handleAssignPatient} disabled={busy} className="flex-1">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Admit Patient"}
              </Button>
              <Button onClick={() => setShowPatientDialog(false)} variant="outline" className="flex-1 border-white/10">Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </PagePlaceholder>
  );
}
