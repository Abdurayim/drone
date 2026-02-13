// Initialize Leaflet map for order location selection
let map;
let marker;
let selectedLat = null;
let selectedLng = null;

// Default coordinates (San Francisco)
const defaultLat = 37.7749;
const defaultLng = -122.4194;

// Initialize map
function initMap() {
  // Create map centered on default location
  map = L.map('map').setView([defaultLat, defaultLng], 13);

  // Add OpenStreetMap tiles
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19
  }).addTo(map);

  // Add click handler to place marker
  map.on('click', onMapClick);

  // Try to get user's current location
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      position => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        map.setView([lat, lng], 15);
        document.getElementById('locationInfo').textContent = 'Click on the map to select delivery location';
      },
      () => {
        document.getElementById('locationInfo').textContent = 'Click on the map to select delivery location';
      }
    );
  } else {
    document.getElementById('locationInfo').textContent = 'Click on the map to select delivery location';
  }
}

// Handle map click to place marker
function onMapClick(e) {
  const lat = e.latlng.lat;
  const lng = e.latlng.lng;

  // Remove existing marker if any
  if (marker) {
    map.removeLayer(marker);
  }

  // Add new marker (draggable)
  marker = L.marker([lat, lng], { draggable: true }).addTo(map);

  // Update coordinates
  updateCoordinates(lat, lng);

  // Add drag event listener
  marker.on('dragend', function(e) {
    const position = e.target.getLatLng();
    updateCoordinates(position.lat, position.lng);
  });
}

// Update coordinates and perform reverse geocoding
function updateCoordinates(lat, lng) {
  selectedLat = lat;
  selectedLng = lng;

  // Update hidden form fields
  document.getElementById('latitude').value = lat.toFixed(6);
  document.getElementById('longitude').value = lng.toFixed(6);

  // Show loading message
  document.getElementById('locationInfo').textContent = 'Getting address...';

  // Reverse geocoding using Nominatim API
  fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`)
    .then(response => response.json())
    .then(data => {
      if (data.display_name) {
        const address = data.display_name;
        document.getElementById('delivery_address').value = address;
        document.getElementById('locationInfo').innerHTML = `
          <i class="fas fa-map-marker-alt mr-2 text-green-400"></i>
          <span class="text-green-400">Location selected: ${lat.toFixed(4)}, ${lng.toFixed(4)}</span>
        `;
      } else {
        document.getElementById('locationInfo').innerHTML = `
          <i class="fas fa-map-marker-alt mr-2 text-yellow-400"></i>
          <span class="text-yellow-400">Location selected. Please enter address manually.</span>
        `;
      }
    })
    .catch(error => {
      console.error('Reverse geocoding failed:', error);
      document.getElementById('locationInfo').innerHTML = `
        <i class="fas fa-map-marker-alt mr-2 text-yellow-400"></i>
        <span class="text-yellow-400">Location selected: ${lat.toFixed(4)}, ${lng.toFixed(4)}. Please enter address manually.</span>
      `;
    });
}

// Get current location button handler
document.getElementById('getCurrentLocation').addEventListener('click', function() {
  if (!navigator.geolocation) {
    alert('Geolocation is not supported by your browser');
    return;
  }

  this.innerHTML = '<i class="fas fa-spinner fa-spin mr-2"></i>Getting location...';
  this.disabled = true;

  navigator.geolocation.getCurrentPosition(
    position => {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;

      // Center map on user location
      map.setView([lat, lng], 16);

      // Remove existing marker
      if (marker) {
        map.removeLayer(marker);
      }

      // Add marker at user location
      marker = L.marker([lat, lng], { draggable: true }).addTo(map);
      updateCoordinates(lat, lng);

      // Add drag event listener
      marker.on('dragend', function(e) {
        const position = e.target.getLatLng();
        updateCoordinates(position.lat, position.lng);
      });

      this.innerHTML = '<i class="fas fa-check mr-2"></i>Location Set';
      setTimeout(() => {
        this.innerHTML = '<i class="fas fa-location-arrow mr-2"></i>Use Current Location';
        this.disabled = false;
      }, 2000);
    },
    error => {
      console.error('Geolocation error:', error);
      alert('Unable to get your location. Please select manually on the map.');
      this.innerHTML = '<i class="fas fa-location-arrow mr-2"></i>Use Current Location';
      this.disabled = false;
    },
    {
      enableHighAccuracy: true,
      timeout: 5000,
      maximumAge: 0
    }
  );
});

// Form validation
document.getElementById('orderForm').addEventListener('submit', function(e) {
  if (!selectedLat || !selectedLng) {
    e.preventDefault();
    alert('Please select a delivery location on the map');
    return false;
  }
});

// Initialize map when page loads
document.addEventListener('DOMContentLoaded', initMap);
