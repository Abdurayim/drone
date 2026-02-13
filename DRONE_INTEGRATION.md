# Real Drone Integration Guide

## Overview
This guide explains how to connect the R911 platform to real drones with programmable flight controllers.

## Hardware Requirements

### Drone Components
1. **Flight Controller** (choose one):
   - Pixhawk 4 (~$200) - Most popular, open-source
   - Pixhawk 6C (~$300) - Latest version
   - DJI A3 (~$1000) - Commercial grade
   - Cube Orange (~$300) - Professional

2. **Companion Computer**:
   - Raspberry Pi 4 (4GB RAM minimum) - $75
   - Or Jetson Nano for AI capabilities - $150

3. **Communication**:
   - 4G/5G LTE Module (Hologram Nova) - $50
   - Or Radio Telemetry Kit (SiK Radio 915MHz) - $60

4. **GPS Module**:
   - u-blox M8N GPS - $40 (usually included with flight controller)

### Total Cost: ~$400-$1500 depending on components

## Software Stack

### 1. Flight Controller Firmware

**Option A: ArduPilot (Recommended for delivery)**
```bash
# ArduPilot is open-source and highly customizable
# Supports automatic missions, geofencing, failsafes
# Website: ardupilot.org
```

**Option B: PX4**
```bash
# PX4 is more modern but less mature for delivery
# Better for research and development
# Website: px4.io
```

### 2. Companion Computer Setup (Raspberry Pi)

**Install DroneKit (Python API):**
```bash
# SSH into Raspberry Pi
ssh pi@raspberrypi.local

# Install DroneKit
pip3 install dronekit dronekit-sitl pymavlink

# Install Node.js for communication with your server
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs
```

**Install MAVProxy:**
```bash
sudo pip3 install MAVProxy
```

## Communication Protocols

### MAVLink Protocol
MAVLink is the standard for drone communication. It's binary, lightweight, and reliable.

**Key MAVLink Commands:**
- `MAV_CMD_NAV_WAYPOINT` - Go to GPS coordinates
- `MAV_CMD_DO_SET_HOME` - Set home/return position
- `MAV_CMD_NAV_TAKEOFF` - Takeoff command
- `MAV_CMD_NAV_LAND` - Land at current position
- `MAV_CMD_DO_CHANGE_SPEED` - Change flight speed

## Integration with R911 Node.js App

### Step 1: Add Drone Service Module

Create `services/drone-service.js`:

```javascript
const mqtt = require('mqtt');
const axios = require('axios');

class DroneService {
  constructor() {
    this.drones = new Map(); // drone_id -> drone_info
    this.mqttClient = null;
    this.initMQTT();
  }

  // Initialize MQTT connection to drone fleet
  initMQTT() {
    // Connect to MQTT broker (drone companion computers publish here)
    this.mqttClient = mqtt.connect('mqtt://your-mqtt-broker.com:1883', {
      username: 'r911',
      password: process.env.MQTT_PASSWORD
    });

    this.mqttClient.on('connect', () => {
      console.log('✓ Connected to drone fleet MQTT broker');
      this.mqttClient.subscribe('drones/+/telemetry');
      this.mqttClient.subscribe('drones/+/status');
    });

    // Listen for drone telemetry updates
    this.mqttClient.on('message', (topic, message) => {
      const data = JSON.parse(message.toString());
      const droneId = topic.split('/')[1];

      this.updateDronePosition(droneId, data);
    });
  }

  // Send mission to specific drone
  async sendMission(droneId, destination) {
    const mission = {
      type: 'delivery',
      waypoints: [
        {
          lat: destination.latitude,
          lng: destination.longitude,
          alt: 50, // 50 meters altitude
          action: 'land' // Land at destination
        }
      ],
      return_home: true
    };

    // Send via MQTT to drone's companion computer
    this.mqttClient.publish(
      `drones/${droneId}/mission`,
      JSON.stringify(mission)
    );

    return { success: true, droneId };
  }

  // Update drone position in database and emit to tracking clients
  updateDronePosition(droneId, telemetry) {
    const { latitude, longitude, altitude, battery, speed } = telemetry;

    // Find order assigned to this drone
    const order = this.getOrderByDroneId(droneId);
    if (!order) return;

    // Update database
    const { run } = require('../config/database');
    run(
      'UPDATE orders SET drone_latitude = ?, drone_longitude = ? WHERE id = ?',
      [latitude, longitude, order.id]
    );

    // Emit to Socket.IO for real-time tracking
    const io = require('../app').io;
    io.to(`order-${order.id}`).emit('drone-location-update', {
      latitude,
      longitude,
      altitude,
      battery,
      speed,
      progress: this.calculateProgress(order, latitude, longitude),
      eta: this.calculateETA(order, latitude, longitude, speed)
    });
  }

  // Calculate delivery progress
  calculateProgress(order, currentLat, currentLng) {
    const totalDistance = this.getDistance(
      order.warehouse_lat,
      order.warehouse_lng,
      order.latitude,
      order.longitude
    );
    const remainingDistance = this.getDistance(
      currentLat,
      currentLng,
      order.latitude,
      order.longitude
    );
    return ((totalDistance - remainingDistance) / totalDistance) * 100;
  }

  // Calculate ETA based on current position and speed
  calculateETA(order, currentLat, currentLng, speed) {
    const distance = this.getDistance(
      currentLat,
      currentLng,
      order.latitude,
      order.longitude
    );
    // speed is in m/s, distance in meters
    const timeSeconds = distance / speed;
    return Math.ceil(timeSeconds / 60); // Return minutes
  }

  // Haversine formula for distance calculation
  getDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth radius in meters
    const φ1 = lat1 * Math.PI / 180;
    const φ2 = lat2 * Math.PI / 180;
    const Δφ = (lat2 - lat1) * Math.PI / 180;
    const Δλ = (lon2 - lon1) * Math.PI / 180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c; // Distance in meters
  }

  getOrderByDroneId(droneId) {
    const { get } = require('../config/database');
    return get('SELECT * FROM orders WHERE drone_id = ?', [droneId]);
  }
}

module.exports = new DroneService();
```

### Step 2: Modify Order Creation Route

Update `routes/orders.js`:

```javascript
const droneService = require('../services/drone-service');

router.post('/order', requireAuth, async (req, res) => {
  const { service_type, item_description, delivery_address, latitude, longitude } = req.body;

  // Create order in database
  const result = run(
    `INSERT INTO orders
    (user_id, service_type, item_description, delivery_address, latitude, longitude)
    VALUES (?, ?, ?, ?, ?, ?)`,
    [req.session.user_id, service_type, item_description, delivery_address, latitude, longitude]
  );

  const orderId = result.lastInsertRowid;

  // Find available drone (closest to warehouse)
  const availableDrone = await droneService.findAvailableDrone();

  if (availableDrone) {
    // Assign drone to order
    run('UPDATE orders SET drone_id = ?, status = ? WHERE id = ?',
        [availableDrone.id, 'dispatched', orderId]);

    // Send mission to real drone
    await droneService.sendMission(availableDrone.id, {
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude)
    });
  }

  res.redirect(`/tracking/${orderId}`);
});
```

### Step 3: Raspberry Pi Code (On the Drone)

Create `drone-client.py` on the Raspberry Pi:

```python
#!/usr/bin/env python3
from dronekit import connect, VehicleMode, LocationGlobalRelative
import paho.mqtt.client as mqtt
import json
import time

# Connect to flight controller via serial
vehicle = connect('/dev/ttyACM0', baud=57600, wait_ready=True)
DRONE_ID = "drone_001"  # Unique ID for this drone

# MQTT Setup
mqtt_client = mqtt.Client()
mqtt_client.connect("your-mqtt-broker.com", 1883, 60)

def on_message(client, userdata, msg):
    """Handle incoming mission commands"""
    if msg.topic == f"drones/{DRONE_ID}/mission":
        mission = json.loads(msg.payload)
        execute_mission(mission)

mqtt_client.on_message = on_message
mqtt_client.subscribe(f"drones/{DRONE_ID}/mission")
mqtt_client.loop_start()

def send_telemetry():
    """Send drone position to server every 1 second"""
    while True:
        telemetry = {
            "latitude": vehicle.location.global_frame.lat,
            "longitude": vehicle.location.global_frame.lon,
            "altitude": vehicle.location.global_frame.alt,
            "battery": vehicle.battery.level,
            "speed": vehicle.groundspeed,
            "heading": vehicle.heading,
            "armed": vehicle.armed,
            "mode": str(vehicle.mode.name)
        }

        mqtt_client.publish(
            f"drones/{DRONE_ID}/telemetry",
            json.dumps(telemetry)
        )
        time.sleep(1)  # Send updates every second

def execute_mission(mission):
    """Execute delivery mission"""
    print(f"New mission received: {mission}")

    # Switch to GUIDED mode
    vehicle.mode = VehicleMode("GUIDED")
    while not vehicle.mode.name == "GUIDED":
        time.sleep(0.5)

    # Arm the drone
    vehicle.armed = True
    while not vehicle.armed:
        time.sleep(0.5)

    # Takeoff to specified altitude
    vehicle.simple_takeoff(mission['waypoints'][0]['alt'])

    # Wait to reach target altitude
    while vehicle.location.global_relative_frame.alt < mission['waypoints'][0]['alt'] * 0.95:
        time.sleep(1)

    # Fly to delivery location
    destination = LocationGlobalRelative(
        mission['waypoints'][0]['lat'],
        mission['waypoints'][0]['lng'],
        mission['waypoints'][0]['alt']
    )
    vehicle.simple_goto(destination)

    # Wait until close to destination (within 2 meters)
    while get_distance_metres(vehicle.location.global_frame, destination) > 2:
        time.sleep(1)

    # Land at destination
    vehicle.mode = VehicleMode("LAND")

    # Wait for landing
    while vehicle.armed:
        time.sleep(1)

    print("Mission complete!")

    # Notify server
    mqtt_client.publish(
        f"drones/{DRONE_ID}/status",
        json.dumps({"status": "mission_complete"})
    )

def get_distance_metres(location1, location2):
    """Calculate distance between two GPS points"""
    from math import sin, cos, sqrt, atan2, radians

    R = 6371000  # Earth radius in meters

    lat1 = radians(location1.lat)
    lon1 = radians(location1.lon)
    lat2 = radians(location2.lat)
    lon2 = radians(location2.lon)

    dlat = lat2 - lat1
    dlon = lon2 - lon1

    a = sin(dlat/2)**2 + cos(lat1) * cos(lat2) * sin(dlon/2)**2
    c = 2 * atan2(sqrt(a), sqrt(1-a))

    return R * c

# Start telemetry loop
send_telemetry()
```

## Communication Flow

```
1. User places order on R911 web app
   ↓
2. Node.js server receives order with GPS coordinates
   ↓
3. Server finds available drone via MQTT
   ↓
4. Server sends mission via MQTT: "drones/drone_001/mission"
   ↓
5. Raspberry Pi on drone receives mission
   ↓
6. Python script sends MAVLink commands to Pixhawk
   ↓
7. Pixhawk executes flight (takeoff, navigate, land)
   ↓
8. Drone sends telemetry every 1 second via MQTT
   ↓
9. Server receives telemetry and updates database
   ↓
10. Server broadcasts position to user via Socket.IO
    ↓
11. User sees real-time drone movement on map
```

## MQTT Broker Setup

You need an MQTT broker to handle communication. Options:

**Option 1: Cloud MQTT (Easiest)**
```bash
# Use HiveMQ Cloud (free tier available)
# Or AWS IoT Core
# Or Google Cloud IoT
```

**Option 2: Self-Hosted**
```bash
# Install Mosquitto MQTT broker
sudo apt install mosquitto mosquitto-clients
sudo systemctl enable mosquitto
sudo systemctl start mosquitto
```

## Database Schema Updates

Add drone tracking fields:

```sql
-- Add to orders table
ALTER TABLE orders ADD COLUMN drone_id TEXT;
ALTER TABLE orders ADD COLUMN drone_battery INTEGER;
ALTER TABLE orders ADD COLUMN drone_altitude REAL;

-- Create drones table
CREATE TABLE drones (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  model TEXT,
  status TEXT DEFAULT 'idle', -- idle, in_flight, charging, maintenance
  battery_level INTEGER,
  current_latitude REAL,
  current_longitude REAL,
  home_latitude REAL,
  home_longitude REAL,
  max_range_km REAL DEFAULT 10,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_seen TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

## Security Considerations

1. **Encrypted Communication**
   - Use TLS for MQTT (mqtts://)
   - Use HTTPS for API calls
   - Certificate-based authentication

2. **Geofencing**
   - Define allowed flight zones in flight controller
   - Reject missions outside permitted areas
   - Automatic return-to-home if boundaries violated

3. **Failsafes**
   - Low battery → auto return home
   - Lost communication → auto return home
   - GPS lost → hover and land

4. **Authorization**
   - Only authenticated servers can send missions
   - Validate all coordinates before flight
   - Log all commands

## Testing Without Real Drone

**SITL (Software In The Loop) Simulator:**

```bash
# Install ArduPilot SITL
git clone https://github.com/ArduPilot/ardupilot.git
cd ardupilot
./waf configure --board sitl
./waf copter

# Run simulator
sim_vehicle.py -v ArduCopter --map --console

# Now you can test MAVLink commands without real hardware!
```

## Commercial Drone APIs

If you don't want to build from scratch, use commercial APIs:

**1. DJI Cloud API**
- For DJI enterprise drones
- REST API for fleet management
- Real-time telemetry

**2. Skyward/Verifly**
- Drone fleet management platform
- Built-in compliance and airspace management

**3. AirMap**
- Drone traffic management
- Automated flight authorizations

## Cost Breakdown

**DIY Approach:**
- Drone frame + motors: $200
- Pixhawk flight controller: $200
- Raspberry Pi + 4G module: $150
- Battery + charger: $100
- GPS + other sensors: $100
- Total per drone: ~$750

**Commercial Approach:**
- DJI Matrice 300: $6,500
- Wingcopter 198: $100,000+
- Amazon Scout: Not available for purchase

## Next Steps

1. **Start with SITL simulation** to test integration
2. **Build a simple test drone** with Pixhawk + Raspberry Pi
3. **Test in open area** with manual control first
4. **Gradually add autonomous features**
5. **Scale to multiple drones**

## Legal Requirements

- FAA Part 107 license (USA)
- Register drones with FAA
- Get LAANC authorization for flights
- Insurance for commercial operations
- Follow local regulations

## Resources

- ArduPilot Docs: https://ardupilot.org/
- DroneKit Documentation: https://dronekit-python.readthedocs.io/
- MAVLink Protocol: https://mavlink.io/
- PX4 User Guide: https://docs.px4.io/
- r/diydrones subreddit

---

**Note:** This is a simplified integration guide. Real-world drone delivery requires extensive testing, safety systems, regulatory compliance, and redundancy. Always start with simulation and progress gradually to real hardware.
