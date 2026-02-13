// Real-time tracking with Socket.IO and Leaflet
let map;
let droneMarker;
let destinationMarker;
let pathLine;
let socket;

// Warehouse location (default starting point)
const warehouseLat = 37.7749;
const warehouseLng = -122.4194;

// Initialize tracking map
function initTrackingMap() {
  // Use order coordinates if available, otherwise use warehouse
  const destLat = orderData.latitude || 37.7849;
  const destLng = orderData.longitude || -122.4094;

  // Create map centered between warehouse and destination
  const centerLat = (warehouseLat + destLat) / 2;
  const centerLng = (warehouseLng + destLng) / 2;

  map = L.map('trackingMap').setView([centerLat, centerLng], 13);

  // Add OpenStreetMap tiles
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19
  }).addTo(map);

  // Add destination marker (red)
  destinationMarker = L.marker([destLat, destLng], {
    icon: L.divIcon({
      className: 'custom-marker',
      html: '<div style="background: #ef4444; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 18px; box-shadow: 0 0 20px rgba(239, 68, 68, 0.6);"><i class="fas fa-location-dot"></i></div>',
      iconSize: [30, 30]
    })
  }).addTo(map);

  // Add drone marker (blue) starting at warehouse
  droneMarker = L.marker([warehouseLat, warehouseLng], {
    icon: L.divIcon({
      className: 'custom-marker',
      html: '<div style="background: #0066FF; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 20px; box-shadow: 0 0 30px rgba(0, 102, 255, 0.8);"><i class="fas fa-helicopter"></i></div>',
      iconSize: [40, 40]
    })
  }).addTo(map);

  // Draw path line from warehouse to destination
  pathLine = L.polyline(
    [[warehouseLat, warehouseLng], [destLat, destLng]],
    {
      color: '#0066FF',
      weight: 2,
      opacity: 0.4,
      dashArray: '10, 10'
    }
  ).addTo(map);

  // Fit map to show both markers
  const bounds = L.latLngBounds([
    [warehouseLat, warehouseLng],
    [destLat, destLng]
  ]);
  map.fitBounds(bounds, { padding: [50, 50] });
}

// Initialize Socket.IO connection
function initSocket() {
  socket = io();

  // Join tracking room for this order
  socket.emit('join-tracking', orderId);

  // Listen for drone location updates
  socket.on('drone-location-update', (data) => {
    updateDronePosition(data.latitude, data.longitude);
    updateProgress(data.progress);
    updateETA(data.eta);
  });

  // Listen for order status changes
  socket.on('order-status-change', (data) => {
    updateStatus(data.status);
  });

  // Connection status
  socket.on('connect', () => {
    updateConnectionStatus(true);
  });

  socket.on('disconnect', () => {
    updateConnectionStatus(false);
  });
}

// Update drone position on map
function updateDronePosition(lat, lng) {
  if (droneMarker) {
    // Animate marker movement
    droneMarker.setLatLng([lat, lng]);

    // Update path line to show drone's current position
    const destPosition = destinationMarker.getLatLng();
    pathLine.setLatLngs([[lat, lng], [destPosition.lat, destPosition.lng]]);
  }
}

// Update progress bar
function updateProgress(progress) {
  const progressBar = document.getElementById('progress-bar');
  if (progressBar) {
    progressBar.style.width = progress + '%';
  }
}

// Update ETA display
function updateETA(minutes) {
  const etaDisplay = document.getElementById('eta-display');
  if (etaDisplay) {
    etaDisplay.textContent = Math.max(0, Math.ceil(minutes));
  }
}

// Update order status
function updateStatus(status) {
  const statusDisplay = document.getElementById('status-display');
  if (statusDisplay) {
    statusDisplay.textContent = status.charAt(0).toUpperCase() + status.slice(1).replace(/_/g, ' ');
  }

  // If delivered, show completion message
  if (status === 'delivered') {
    updateETA(0);
    updateProgress(100);
    setTimeout(() => {
      alert('Your order has been delivered! 🎉');
    }, 1000);
  }
}

// Update connection status indicator
function updateConnectionStatus(connected) {
  const statusEl = document.getElementById('connectionStatus');
  if (statusEl) {
    if (connected) {
      statusEl.innerHTML = `
        <div class="w-2 h-2 bg-green-400 rounded-full pulse-glow mr-2"></div>
        <span class="text-gray-400">Connected</span>
      `;
    } else {
      statusEl.innerHTML = `
        <div class="w-2 h-2 bg-red-400 rounded-full mr-2"></div>
        <span class="text-gray-400">Disconnected</span>
      `;
    }
  }
}

// Calculate distance between two points (Haversine formula)
function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // Distance in km
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
  initTrackingMap();
  initSocket();
});

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
  if (socket) {
    socket.disconnect();
  }
});
