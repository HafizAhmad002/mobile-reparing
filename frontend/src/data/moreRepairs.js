// Less common repairs, offered under "Extra services" on the booking page. They have no fixed
// price: the technician checks the phone and quotes. (backend/app/data.py has the same names.)
export const moreRepairs = [
  { id: 'power-button', label: 'Power or volume button', icon: 'Power' },
  { id: 'face-id', label: 'Face ID or fingerprint', icon: 'Fingerprint' },
  { id: 'no-power', label: 'Phone won’t turn on', icon: 'PowerOff' },
  { id: 'wifi', label: 'Wi-Fi or Bluetooth', icon: 'Wifi' },
  { id: 'signal', label: 'Signal or antenna', icon: 'Antenna' },
  { id: 'sim-reader', label: 'SIM reader', icon: 'CardSim' },
  { id: 'vibration', label: 'Vibration', icon: 'Vibrate' },
]
