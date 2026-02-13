# R911 Drone Delivery System - Node.js/Express

A complete rewrite of the R911 emergency drone delivery platform from Flask to Node.js, featuring real-time tracking, interactive map-based location selection, and WebSocket communication.

## 🚀 Features

### Core Functionality
- **User Authentication**: Secure registration and login with bcrypt password hashing
- **Session Management**: SQLite-backed session storage with express-session
- **Order Management**: Create and track emergency delivery orders
- **Admin Dashboard**: Comprehensive admin panel for order management
- **Role-Based Access**: User and admin role separation

### New Features (vs Flask Version)
✨ **Interactive Map Selection**
- Leaflet.js integration for visual location selection
- Click-to-place markers on map
- Draggable markers for precise positioning
- Reverse geocoding with Nominatim API
- "Use Current Location" button with browser geolocation
- Geographic coordinates (latitude/longitude) storage

✨ **Real-Time Tracking**
- Socket.IO WebSocket communication
- Live drone position updates on map
- Animated drone movement visualization
- Real-time ETA updates
- Order status change notifications
- Connection status indicator

✨ **Mock Drone Simulation**
- Automated drone movement from warehouse to destination
- 30-step simulation with 2-second intervals
- Automatic status progression (pending → dispatched → in_flight → delivered)
- Database updates with drone position
- Per-order simulation management

## 📋 Technology Stack

**Backend:**
- Express.js 4.x - Web framework
- better-sqlite3 11.x - SQLite database driver
- express-session - Session management
- connect-sqlite3 - SQLite session store
- Socket.IO 4.x - WebSocket communication
- bcrypt - Password hashing
- EJS - Template engine
- dotenv - Environment configuration

**Frontend:**
- Tailwind CSS - Styling framework
- Leaflet.js - Interactive maps
- OpenStreetMap - Map tiles (free)
- Socket.IO Client - Real-time connection
- Font Awesome - Icons

## 📦 Installation

### Prerequisites
- Node.js 18+ (tested with v25.6.0)
- npm or yarn
- Python 3.x with setuptools (for native module compilation)

### Setup Steps

1. **Clone or navigate to the project:**
   ```bash
   cd r911_nodejs
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment (optional):**
   Edit `.env` file to customize settings:
   ```env
   PORT=5001
   SESSION_SECRET=your-secret-key-here
   NODE_ENV=development
   ```

4. **Start the server:**
   ```bash
   npm start
   # or
   node app.js
   ```

5. **Access the application:**
   Open your browser to `http://localhost:5001`

## 🗄️ Database Schema

### Users Table
```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  is_admin INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
```

### Orders Table (Enhanced)
```sql
CREATE TABLE orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  service_type TEXT NOT NULL,
  item_description TEXT,
  delivery_address TEXT NOT NULL,
  latitude REAL,                    -- NEW: Delivery latitude
  longitude REAL,                   -- NEW: Delivery longitude
  drone_latitude REAL,              -- NEW: Current drone latitude
  drone_longitude REAL,             -- NEW: Current drone longitude
  status TEXT DEFAULT 'pending',
  estimated_time INTEGER DEFAULT 15,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users (id)
)
```

## 📁 Project Structure

```
r911_nodejs/
├── app.js                 # Main Express application & Socket.IO setup
├── package.json          # Dependencies and scripts
├── .env                  # Environment configuration
├── config/
│   └── database.js       # Database initialization & helpers
├── routes/
│   ├── auth.js          # Authentication routes (login/register/logout)
│   ├── orders.js        # Order management routes
│   └── admin.js         # Admin panel routes
├── middleware/
│   └── auth.js          # Authentication middleware
├── views/               # EJS templates
│   ├── landing.ejs      # Homepage
│   ├── login.ejs        # Login page
│   ├── register.ejs     # Registration page
│   ├── dashboard.ejs    # User dashboard
│   ├── order.ejs        # Order creation with map
│   ├── tracking.ejs     # Real-time tracking page
│   └── admin.ejs        # Admin control center
├── public/              # Static assets
│   ├── css/            # (empty - using Tailwind CDN)
│   └── js/
│       ├── map.js       # Leaflet map integration
│       └── tracking.js  # Socket.IO tracking client
└── instance/
    ├── r911.db          # SQLite database
    └── sessions.db      # Session storage
```

## 🔐 Default Credentials

**Admin Account:**
- Email: `admin@r911.com`
- Password: `admin123`

**Test User:**
Create a new account via `/register` endpoint

## 🎯 Usage Guide

### For Users

1. **Register/Login**
   - Navigate to homepage
   - Click "Get Started" or "Login"
   - Create account or sign in

2. **Place an Order**
   - Click "New Emergency Order" from dashboard
   - Select service type (First Aid, Item Delivery, Pickup)
   - Click on map to select delivery location
   - OR click "Use Current Location" button
   - Verify address (auto-filled via reverse geocoding)
   - Add optional description
   - Confirm emergency checkbox
   - Click "Dispatch Drone Now"

3. **Track Your Order**
   - Redirected to tracking page after order creation
   - View real-time drone position on map
   - See live ETA updates
   - Monitor status changes
   - Watch progress bar fill up

### For Admins

1. **Login as Admin**
   - Use admin credentials
   - Automatically redirected to admin dashboard

2. **Manage Orders**
   - View all orders in table format
   - See real-time statistics
   - Update order status with buttons:
     - Pending → Dispatch
     - Dispatched → In Flight
     - In Flight → Delivered

3. **Monitor System**
   - Track total orders
   - View pending/in-flight/delivered counts
   - Access customer information

## 🗺️ Map Integration Details

### Order Page Map Features
- **Interactive Selection**: Click anywhere on the map to place delivery marker
- **Draggable Marker**: Fine-tune location by dragging the marker
- **Current Location**: Use browser geolocation API for automatic positioning
- **Reverse Geocoding**: Automatically fills address field using Nominatim API
- **Coordinate Capture**: Saves latitude/longitude to database

### Tracking Page Map Features
- **Dual Markers**: Red marker for destination, blue marker for drone
- **Live Updates**: Drone marker moves in real-time via WebSocket
- **Path Line**: Dashed line showing route from drone to destination
- **Auto-Fit Bounds**: Map automatically centers to show both markers
- **Custom Icons**: Styled markers with Font Awesome icons

## 🔌 Socket.IO Events

### Client → Server
- `join-tracking`: Join tracking room for specific order

### Server → Client
- `drone-location-update`: Sends { latitude, longitude, progress, eta }
- `order-status-change`: Sends { status }
- `connect/disconnect`: Connection status events

## 🎨 UI/UX Features

- **Glassmorphism Design**: Modern frosted glass effects
- **Gradient Accents**: Blue-to-cyan gradients throughout
- **Smooth Transitions**: CSS transitions for all interactive elements
- **Responsive Layout**: Works on desktop, tablet, and mobile
- **Pulse Animations**: Glowing effects on active elements
- **Status Indicators**: Color-coded status badges
- **Real-time Notifications**: Flash messages for user feedback

## 🧪 Testing Checklist

- [x] User registration works
- [x] Login/logout functionality
- [x] Session persistence
- [x] Admin access control
- [x] Map loads on order page
- [x] Click-to-place marker
- [x] Current location button
- [x] Reverse geocoding
- [x] Order creation with coordinates
- [x] Database stores lat/lng
- [x] Tracking page loads
- [x] Socket.IO connection
- [x] Drone simulation starts
- [x] Real-time position updates
- [x] Status progression
- [x] Admin can update orders
- [x] Multi-user isolation (separate rooms)

## 🐛 Known Issues & Limitations

1. **Reverse Geocoding Rate Limits**: Nominatim API has usage limits. For production, consider paid geocoding service.
2. **Mock Simulation Only**: Drone movement is simulated. Real drone integration requires hardware API.
3. **Single Warehouse**: Currently uses hardcoded warehouse location (San Francisco).
4. **No Payment Integration**: Payment system not implemented in this version.
5. **Basic Error Handling**: Production deployment needs enhanced error handling.

## 🚀 Production Deployment

### Environment Variables
```env
PORT=5001
SESSION_SECRET=<strong-random-secret>
NODE_ENV=production
```

### Security Considerations
- [ ] Change SESSION_SECRET to strong random value
- [ ] Enable HTTPS (set cookie.secure = true)
- [ ] Implement rate limiting
- [ ] Add CSRF protection
- [ ] Sanitize user inputs
- [ ] Add helmet.js for security headers
- [ ] Use prepared statements (already done)
- [ ] Implement proper logging
- [ ] Set up monitoring

### Database Backup
```bash
# Backup SQLite database
cp instance/r911.db instance/r911.db.backup

# Or use sqlite3 backup command
sqlite3 instance/r911.db ".backup instance/r911.db.backup"
```

## 📊 Performance Metrics

- Database: SQLite (good for <100k records, consider PostgreSQL for scale)
- Session Store: SQLite (switch to Redis for production)
- WebSocket: Socket.IO (supports horizontal scaling with Redis adapter)
- Concurrent Users: ~1000 (single Node.js process)

## 🔄 Migration from Flask

### Data Migration
If you have existing data in the Flask app:

```bash
# Export from Flask SQLite
sqlite3 ../instance/r911.db ".mode insert orders" "SELECT * FROM orders" > orders.sql

# Import to Node.js SQLite (manual adjustment for new columns)
# Add NULL for new latitude/longitude columns
```

### Route Mapping
| Flask Route | Node.js Route | Status |
|------------|---------------|--------|
| `/` | `/` | ✅ Ported |
| `/register` | `/register` | ✅ Ported |
| `/login` | `/login` | ✅ Ported |
| `/logout` | `/logout` | ✅ Ported |
| `/dashboard` | `/dashboard` | ✅ Enhanced |
| `/order` | `/order` | ✅ Enhanced (map) |
| `/tracking/<id>` | `/tracking/:id` | ✅ Enhanced (realtime) |
| `/api/order-status/<id>` | `/api/order-status/:id` | ✅ Ported |
| `/admin` | `/admin` | ✅ Ported |
| `/admin/update-order/<id>` | `/admin/update-order/:id` | ✅ Ported |

## 🛠️ Development

### Run in Development Mode
```bash
npm run dev
```

### Debug Mode
```bash
NODE_ENV=development DEBUG=* node app.js
```

### Database Inspection
```bash
sqlite3 instance/r911.db
.tables
.schema orders
SELECT * FROM orders;
.quit
```

## 📝 Future Enhancements

- [ ] User profile with saved addresses
- [ ] Multi-stop deliveries
- [ ] Route optimization algorithm
- [ ] Actual drone API integration
- [ ] Mobile app (React Native)
- [ ] Payment processing (Stripe)
- [ ] Email/SMS notifications
- [ ] Flight path replay
- [ ] Multi-drone fleet management
- [ ] Weather integration
- [ ] No-fly zone detection

## 📄 License

MIT License - See LICENSE file for details

## 👥 Credits

- Original Flask version: r911_mvp
- Node.js rewrite: Includes map integration and real-time tracking
- Maps: OpenStreetMap contributors
- Icons: Font Awesome
- UI Framework: Tailwind CSS

## 📞 Support

For issues or questions:
- Check server logs: `tail -f server.log`
- Database issues: Verify `instance/r911.db` exists
- Port conflicts: Change PORT in `.env`
- Map not loading: Check browser console for errors

---

**Built with ❤️ for emergency response innovation**
