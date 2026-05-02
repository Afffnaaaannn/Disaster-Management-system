"use client";

import { useState } from "react";
import { Plus, MapPin, Phone, AlertCircle, Bed } from "lucide-react";
import { api } from "@/lib/api-client";
import { useLiveTable } from "@/hooks/useLiveData";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { PagePlaceholder } from "@/components/layout/PagePlaceholder";

export default function Hospital() {
  const { data: hospitals, refetch: refetchHospitals } = useLiveTable("hospitals", { orderBy: "name" });
  const { data: patients, refetch: refetchPatients }   = useLiveTable("patients",  { orderBy: "admitted_at" });

  const [showDialog, setShowDialog]             = useState(false);
  const [showPatientDialog, setShowPatientDialog] = useState(false);
  const [formData, setFormData] = useState({ name: "", address: "", phone: "", contact_person: "", total_beds: 0 });
  const [patientForm, setPatientForm] = useState({ name: "", age: "", severity: "high", hospital_id: "", medical_notes: "" });

  const handleAddHospital = async () => {
    if (!formData.name || !formData.phone) {
      toast.error("Please fill in all required fields");
      return;
    }
    try {
      await api.hospitals.create({
        name: formData.name,
        address: formData.address,
        phone: formData.phone,
        contact_person: formData.contact_person,
        total_beds: formData.total_beds,
      });
      toast.success("Hospital added successfully");
      setFormData({ name: "", address: "", phone: "", contact_person: "", total_beds: 0 });
      setShowDialog(false);
      refetchHospitals();
    } catch (err: any) {
      toast.error("Failed to add hospital", { description: err.message });
    }
  };

  const handleAssignPatient = async () => {
    if (!patientForm.name || !patientForm.hospital_id) {
      toast.error("Please fill in patient details");
      return;
    }
    try {
      await api.hospitals.admitPatient({
        name: patientForm.name,
        age: patientForm.age ? parseInt(patientForm.age) : null,
        hospital_id: patientForm.hospital_id,
        severity: patientForm.severity,
        medical_notes: patientForm.medical_notes,
      });
      toast.success("Patient admitted successfully");
      setPatientForm({ name: "", age: "", severity: "high", hospital_id: "", medical_notes: "" });
      setShowPatientDialog(false);
      refetchPatients();
      refetchHospitals();
    } catch (err: any) {
      toast.error("Failed to admit patient", { description: err.message });
    }
  };

  const statusColors: Record<string, string> = {
    operational: "bg-green-100 text-green-800",
    at_capacity: "bg-yellow-100 text-yellow-800",
    overwhelmed:  "bg-red-100 text-red-800",
    offline:      "bg-gray-100 text-gray-800",
  };

  const severityColors: Record<string, string> = {
    critical: "bg-red-100 text-red-800",
    high:     "bg-orange-100 text-orange-800",
    medium:   "bg-yellow-100 text-yellow-800",
    low:      "bg-green-100 text-green-800",
  };

  return (
    <PagePlaceholder title="Hospital Coordination" subtitle="Manage beds, patients, and hospital capacity" icon={Bed}>
      <div className="space-y-6">
        {/* Hospitals */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Hospitals</h2>
            <Button size="sm" onClick={() => setShowDialog(true)}>
              <Plus className="h-4 w-4 mr-1" /> Add Hospital
            </Button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {hospitals.map((hosp: any) => (
              <Card key={hosp.id} className="p-4">
                <div className="flex justify-between items-start mb-3">
                  <h3 className="font-semibold">{hosp.name}</h3>
                  <Badge className={statusColors[hosp.status] || "bg-gray-100"}>{hosp.status}</Badge>
                </div>
                <div className="space-y-2 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2"><MapPin className="h-4 w-4" /><span>{hosp.address || "Not specified"}</span></div>
                  <div className="flex items-center gap-2"><Phone className="h-4 w-4" /><span>{hosp.phone}</span></div>
                  <div className="flex items-center gap-2 mt-3 pt-3 border-t">
                    <Bed className="h-4 w-4" />
                    <span><strong>{hosp.available_beds}</strong> / {hosp.total_beds} beds available</span>
                  </div>
                  {hosp.contact_person && <div className="text-xs mt-2"><strong>Contact:</strong> {hosp.contact_person}</div>}
                </div>
                {hosp.available_beds < hosp.total_beds * 0.2 && (
                  <div className="mt-3 p-2 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-center gap-2">
                    <AlertCircle className="h-3 w-3" /> Low bed availability
                  </div>
                )}
              </Card>
            ))}
            {hospitals.length === 0 && <p className="text-sm text-muted-foreground">No hospitals yet.</p>}
          </div>
        </div>

        {/* Patients */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Patient Admissions</h2>
            <Button size="sm" onClick={() => setShowPatientDialog(true)}>
              <Plus className="h-4 w-4 mr-1" /> Admit Patient
            </Button>
          </div>
          <div className="border rounded-lg">
            <div className="grid grid-cols-5 gap-4 px-4 py-3 border-b bg-muted font-semibold text-sm">
              <div>Name</div><div>Age</div><div>Hospital</div><div>Severity</div><div>Status</div>
            </div>
            {patients.length > 0 ? (
              patients.map((patient: any) => {
                const hospital = hospitals.find((h: any) => h.id === patient.hospital_id);
                return (
                  <div key={patient.id} className="grid grid-cols-5 gap-4 px-4 py-3 border-b items-center hover:bg-muted/50">
                    <div className="font-medium text-sm">{patient.name}</div>
                    <div className="text-sm">{patient.age || "—"}</div>
                    <div className="text-sm">{hospital?.name || "Unassigned"}</div>
                    <Badge className={severityColors[patient.severity] || "bg-gray-100"} variant="outline">{patient.severity}</Badge>
                    <Badge variant="outline">{patient.status}</Badge>
                  </div>
                );
              })
            ) : (
              <div className="px-4 py-6 text-center text-sm text-muted-foreground">No patients admitted yet.</div>
            )}
          </div>
        </div>
      </div>

      {/* Add Hospital Dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Add Hospital</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Input placeholder="Hospital Name *" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} />
            <Input placeholder="Address" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} />
            <Input placeholder="Phone Number *" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} />
            <Input placeholder="Contact Person" value={formData.contact_person} onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })} />
            <Input type="number" placeholder="Total Beds" value={formData.total_beds || ""} onChange={(e) => setFormData({ ...formData, total_beds: parseInt(e.target.value) || 0 })} />
            <div className="flex gap-2">
              <Button onClick={handleAddHospital} className="flex-1">Add Hospital</Button>
              <Button onClick={() => setShowDialog(false)} variant="outline" className="flex-1">Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Admit Patient Dialog */}
      <Dialog open={showPatientDialog} onOpenChange={setShowPatientDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Admit Patient</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <Input placeholder="Patient Name *" value={patientForm.name} onChange={(e) => setPatientForm({ ...patientForm, name: e.target.value })} />
            <Input type="number" placeholder="Age" value={patientForm.age} onChange={(e) => setPatientForm({ ...patientForm, age: e.target.value })} />
            <Select value={patientForm.severity} onValueChange={(val) => setPatientForm({ ...patientForm, severity: val })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="critical">Critical</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="low">Low</SelectItem>
              </SelectContent>
            </Select>
            <Select value={patientForm.hospital_id} onValueChange={(val) => setPatientForm({ ...patientForm, hospital_id: val })}>
              <SelectTrigger><SelectValue placeholder="Select Hospital" /></SelectTrigger>
              <SelectContent>
                {hospitals.map((h: any) => (
                  <SelectItem key={h.id} value={h.id}>{h.name} ({h.available_beds} beds)</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Textarea placeholder="Medical Notes" value={patientForm.medical_notes} onChange={(e) => setPatientForm({ ...patientForm, medical_notes: e.target.value })} />
            <div className="flex gap-2">
              <Button onClick={handleAssignPatient} className="flex-1">Admit Patient</Button>
              <Button onClick={() => setShowPatientDialog(false)} variant="outline" className="flex-1">Cancel</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </PagePlaceholder>
  );
}
