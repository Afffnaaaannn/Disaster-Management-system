'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { MapPin, Clock, AlertTriangle, Users, Package, Shield, TrendingUp, Phone, Mail, Info } from 'lucide-react';
import { toast } from 'sonner';

export default function Landing() {
  const router = useRouter();
  const [reportOpen, setReportOpen] = useState(false);
  const [reportForm, setReportForm] = useState({
    location: '',
    disasterType: '',
    severity: '',
    description: '',
  });

  const handleLogin = () => {
    router.push('/auth');
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    toast.success('Emergency report submitted! Help is on the way.');
    setReportOpen(false);
    setReportForm({ location: '', disasterType: '', severity: '', description: '' });
  };

  return (
    <div className="min-h-screen bg-black text-white">
      {/* Transparent Navbar */}
      <nav className="fixed top-0 left-0 right-0 z-50 bg-transparent backdrop-blur-sm border-b border-slate-800/30">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="text-2xl font-bold bg-gradient-to-r from-red-400 to-orange-500 bg-clip-text text-transparent">
            Disaster Alert System
          </div>
          <div className="flex items-center gap-6">
            <a href="#home" className="text-slate-300 hover:text-white transition-colors scroll-smooth">
              Home
            </a>
            <a href="#about" className="text-slate-300 hover:text-white transition-colors scroll-smooth">
              About Us
            </a>
            <a href="#contact" className="text-slate-300 hover:text-white transition-colors scroll-smooth">
              Contact
            </a>
            <Button
              className="bg-red-600 hover:bg-red-700"
              onClick={handleLogin}
            >
              Access Dashboard
            </Button>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section id="home" className="relative pt-32 pb-20 px-4 bg-black" style={{
        backgroundImage: 'url(/p4.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundAttachment: 'fixed'
      }}>
        <div className="absolute inset-0 bg-black/70 z-0"></div>
        <div className="max-w-6xl mx-auto text-center relative z-10">
          <h1 className="text-5xl md:text-7xl font-bold mb-6 text-white">
            Smart Disaster Response System
          </h1>
          <p className="text-xl md:text-2xl text-slate-300 mb-12 max-w-3xl mx-auto">
            Real-time emergency coordination and resource management for faster, more effective disaster response.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button
              size="lg"
              className="bg-white hover:bg-slate-200 text-black font-semibold px-8 py-4 text-lg"
              onClick={handleLogin}
            >
              Access Dashboard
            </Button>
            <Dialog open={reportOpen} onOpenChange={setReportOpen}>
              <DialogTrigger asChild>
                <Button
                  size="lg"
                  variant="outline"
                  className="border-white text-white hover:bg-white hover:text-black px-8 py-4 text-lg font-semibold"
                >
                  Report Emergency
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Report Emergency</DialogTitle>
                  <DialogDescription>
                    Submit a quick emergency report. Help will be dispatched immediately.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleReportSubmit} className="space-y-4">
                  <div>
                    <Label htmlFor="location">Location</Label>
                    <Input
                      id="location"
                      placeholder="Enter location"
                      value={reportForm.location}
                      onChange={(e) => setReportForm(prev => ({ ...prev, location: e.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="disasterType">Disaster Type</Label>
                    <Select value={reportForm.disasterType} onValueChange={(value) => setReportForm(prev => ({ ...prev, disasterType: value }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="earthquake">Earthquake</SelectItem>
                        <SelectItem value="flood">Flood</SelectItem>
                        <SelectItem value="fire">Fire</SelectItem>
                        <SelectItem value="storm">Storm</SelectItem>
                        <SelectItem value="accident">Accident</SelectItem>
                        <SelectItem value="other">Other</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="severity">Severity</Label>
                    <Select value={reportForm.severity} onValueChange={(value) => setReportForm(prev => ({ ...prev, severity: value }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select severity" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="critical">Critical</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="low">Low</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      placeholder="Brief description of the emergency"
                      value={reportForm.description}
                      onChange={(e) => setReportForm(prev => ({ ...prev, description: e.target.value }))}
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full bg-white hover:bg-slate-300 text-black font-semibold">
                    Submit Report
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 px-4 bg-black">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl font-bold text-center mb-12 text-white">Key Features</h2>
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <Card className="bg-black/40 border-slate-700 transition-all duration-300 hover:scale-105 hover:shadow-2xl cursor-pointer">
              <CardHeader>
                <MapPin className="h-8 w-8 text-white mb-2" />
                <CardTitle className="text-white">Real-time Incident Tracking</CardTitle>
                <CardDescription className="text-slate-300">
                  Monitor emergencies as they happen with live updates and location tracking.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card className="bg-black/40 border-slate-700 transition-all duration-300 hover:scale-105 hover:shadow-2xl cursor-pointer">
              <CardHeader>
                <Users className="h-8 w-8 text-white mb-2" />
                <CardTitle className="text-white">Rescue Team Coordination</CardTitle>
                <CardDescription className="text-slate-300">
                  Efficiently coordinate multiple rescue teams across different locations.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card className="bg-black/40 border-slate-700 transition-all duration-300 hover:scale-105 hover:shadow-2xl cursor-pointer">
              <CardHeader>
                <Package className="h-8 w-8 text-white mb-2" />
                <CardTitle className="text-white">Resource Management</CardTitle>
                <CardDescription className="text-slate-300">
                  Track and allocate food, water, medicine, and shelter supplies.
                </CardDescription>
              </CardHeader>
            </Card>
            <Card className="bg-black/40 border-slate-700 transition-all duration-300 hover:scale-105 hover:shadow-2xl cursor-pointer">
              <CardHeader>
                <Shield className="h-8 w-8 text-white mb-2" />
                <CardTitle className="text-white">Secure Financial Tracking</CardTitle>
                <CardDescription className="text-slate-300">
                  Monitor donations, expenses, and budget allocation securely.
                </CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* Gallery Section */}
      <section className="py-20 px-4 bg-black">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl font-bold text-center mb-12 text-white">Gallery</h2>
          <div className="grid md:grid-cols-3 gap-8 mb-8">
            <div className="rounded-lg overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105 cursor-pointer">
              <Image
                src="/p1.jpg"
                alt="Gallery Image 1"
                width={400}
                height={300}
                className="w-full h-64 object-cover"
              />
            </div>
            <div className="rounded-lg overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105 cursor-pointer">
              <Image
                src="/p2.jpg"
                alt="Gallery Image 2"
                width={400}
                height={300}
                className="w-full h-64 object-cover"
              />
            </div>
            <div className="rounded-lg overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105 cursor-pointer">
              <Image
                src="/p3.jpg"
                alt="Gallery Image 3"
                width={400}
                height={300}
                className="w-full h-64 object-cover"
              />
            </div>
          </div>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="rounded-lg overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105 cursor-pointer">
              <Image
                src="/p5.jpg"
                alt="Gallery Image 5"
                width={400}
                height={300}
                className="w-full h-64 object-cover"
              />
            </div>
            <div className="rounded-lg overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105 cursor-pointer">
              <Image
                src="/p6.jpg"
                alt="Gallery Image 6"
                width={400}
                height={300}
                className="w-full h-64 object-cover"
              />
            </div>
            <div className="rounded-lg overflow-hidden shadow-lg hover:shadow-2xl transition-all duration-300 hover:scale-105 cursor-pointer">
              <Image
                src="/p7.jpg"
                alt="Gallery Image 7"
                width={400}
                height={300}
                className="w-full h-64 object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 px-4 bg-black">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl font-bold text-center mb-12 text-white">How It Works</h2>
          <div className="grid md:grid-cols-4 gap-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-black">1</span>
              </div>
              <h3 className="text-xl font-semibold mb-2">Report Incident</h3>
              <p className="text-slate-300">Anyone can report an emergency with location and details.</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-black">2</span>
              </div>
              <h3 className="text-xl font-semibold mb-2">System Assigns Teams</h3>
              <p className="text-slate-300">AI-powered assignment of appropriate rescue teams.</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-black">3</span>
              </div>
              <h3 className="text-xl font-semibold mb-2">Resources Dispatched</h3>
              <p className="text-slate-300">Supplies and equipment are allocated and sent.</p>
            </div>
            <div className="text-center">
              <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4">
                <span className="text-2xl font-bold text-black">4</span>
              </div>
              <h3 className="text-xl font-semibold mb-2">Resolution & Monitoring</h3>
              <p className="text-slate-300">Track progress until the incident is fully resolved.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Statistics Section */}
      <section className="py-20 px-4 bg-black">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl font-bold text-center mb-12 text-white">Impact Statistics</h2>
          <div className="grid md:grid-cols-4 gap-6">
            <Card className="bg-black/40 border-slate-700 text-center transition-all duration-300 hover:scale-105 hover:shadow-2xl cursor-pointer">
              <CardHeader>
                <TrendingUp className="h-8 w-8 text-white mx-auto mb-2" />
                <CardTitle className="text-3xl font-bold text-white">2,847</CardTitle>
                <CardDescription className="text-slate-300">Incidents Handled</CardDescription>
              </CardHeader>
            </Card>
            <Card className="bg-black/40 border-slate-700 text-center transition-all duration-300 hover:scale-105 hover:shadow-2xl cursor-pointer">
              <CardHeader>
                <Clock className="h-8 w-8 text-white mx-auto mb-2" />
                <CardTitle className="text-3xl font-bold text-white">12 min</CardTitle>
                <CardDescription className="text-slate-300">Average Response Time</CardDescription>
              </CardHeader>
            </Card>
            <Card className="bg-black/40 border-slate-700 text-center transition-all duration-300 hover:scale-105 hover:shadow-2xl cursor-pointer">
              <CardHeader>
                <Users className="h-8 w-8 text-white mx-auto mb-2" />
                <CardTitle className="text-3xl font-bold text-white">156</CardTitle>
                <CardDescription className="text-slate-300">Active Rescue Teams</CardDescription>
              </CardHeader>
            </Card>
            <Card className="bg-black/40 border-slate-700 text-center transition-all duration-300 hover:scale-105 hover:shadow-2xl cursor-pointer">
              <CardHeader>
                <Package className="h-8 w-8 text-white mx-auto mb-2" />
                <CardTitle className="text-3xl font-bold text-white">98%</CardTitle>
                <CardDescription className="text-slate-300">Resource Efficiency</CardDescription>
              </CardHeader>
            </Card>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="contact" className="py-12 px-4 bg-black/40 border-t border-slate-700">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-3 gap-8">
            <div>
              <h3 className="text-xl font-semibold mb-4">Contact Information</h3>
              <div className="space-y-2">
                <div className="flex items-center">
                  <Phone className="h-4 w-4 mr-2 text-slate-400" />
                  <span className="text-slate-300">Emergency: 911</span>
                </div>
                <div className="flex items-center">
                  <Mail className="h-4 w-4 mr-2 text-slate-400" />
                  <span className="text-slate-300">support@disasterresponse.com</span>
                </div>
              </div>
            </div>
            <div id="about">
              <h3 className="text-xl font-semibold mb-4">About the System</h3>
              <p className="text-slate-300">
                The Smart Disaster Response System is designed to coordinate emergency responses,
                manage resources, and ensure efficient disaster management through real-time data and AI-powered decision making.
              </p>
            </div>
            <div>
              <h3 className="text-xl font-semibold mb-4">Quick Links</h3>
              <div className="space-y-2">
                <button onClick={handleLogin} className="block text-slate-300 hover:text-white transition-colors">
                  Login Portal
                </button>
                <a href="#" className="block text-slate-300 hover:text-white transition-colors">
                  Documentation
                </a>
                <a href="#" className="block text-slate-300 hover:text-white transition-colors">
                  Privacy Policy
                </a>
              </div>
            </div>
          </div>
          <div className="border-t border-slate-700 mt-8 pt-8 text-center text-slate-400">
            <p>&copy; 2024 Smart Disaster Response System. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
