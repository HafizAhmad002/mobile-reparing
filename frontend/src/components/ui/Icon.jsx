import {
  Antenna, BatteryCharging, Camera, CardSim, ClipboardList, Cpu, Droplets, Fingerprint, HardDrive, Headphones,
  Layers, Mic, PlugZap, Power, PowerOff, ShieldCheck, Smartphone, Sparkles, Tablet, Truck, Unlock, Vibrate,
  Wallet, Wifi, Wrench, Zap,
} from 'lucide-react'

// Maps the icon names stored in data files (services.js, accessories.js, content.js) to lucide components.
const ICONS = {
  Antenna, BatteryCharging, Camera, CardSim, ClipboardList, Cpu, Droplets, Fingerprint, HardDrive, Headphones,
  Layers, Mic, PlugZap, Power, PowerOff, ShieldCheck, Smartphone, Sparkles, Tablet, Truck, Unlock, Vibrate,
  Wallet, Wifi, Wrench, Zap,
}

export default function Icon({ name, size = 22, className = '' }) {
  const C = ICONS[name] || Smartphone
  return <C size={size} strokeWidth={2} className={className} aria-hidden="true" />
}
