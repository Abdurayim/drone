# R911 Deployment Guide for Shared Hosting

## Prerequisites

### 1. Choose a Node.js-Compatible Shared Hosting

**Recommended Providers:**
- ✅ **A2 Hosting** - Good Node.js support, affordable (~$10/month)
- ✅ **Namecheap** - Stellar plan supports Node.js (~$5/month)
- ✅ **HostGator** - Cloud hosting with Node.js (~$15/month)
- ✅ **DreamHost** - VPS with Node.js support (~$10/month)

**NOT Recommended for Node.js:**
- ❌ Traditional cPanel-only hosting (GoDaddy basic, Bluehost basic)
- ❌ WordPress-focused hosting

### 2. Hosting Requirements
- ✅ Node.js 18+ support
- ✅ SSH access (terminal access)
- ✅ PM2 or Forever support (process manager)
- ✅ SSL certificate (for HTTPS)
- ✅ Domain name

---

## Deployment Options

### Option A: Shared Hosting with cPanel & Node.js Support

#### Step 1: Prepare Your Project

**Create a startup script:**

```javascript
// Create startup.js in your project root
require('dotenv').config();
const { server } = require('./app');

const PORT = process.env.PORT || 3000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`R911 running on port ${PORT}`);
});
```

**Update package.json:**

```json
{
  "name": "r911-drone-delivery",
  "version": "1.0.0",
  "main": "startup.js",
  "scripts": {
    "start": "node startup.js",
    "prod": "NODE_ENV=production node startup.js"
  },
  "engines": {
    "node": ">=18.0.0"
  }
}
```

**Create .htaccess for Apache (if using cPanel):**

```apache
# Create public/.htaccess
RewriteEngine On
RewriteRule ^$ http://127.0.0.1:3000/ [P,L]
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^(.*)$ http://127.0.0.1:3000/$1 [P,L]
```

**Update .env for production:**

```env
PORT=3000
SESSION_SECRET=<generate-strong-random-secret>
NODE_ENV=production
```

#### Step 2: Upload Files via FTP/SFTP

**Using FileZilla or similar:**

```
Connect to: ftp.yourdomain.com
Username: your-cpanel-username
Password: your-cpanel-password

Upload these files to public_html/r911/ :
├── app.js
├── startup.js
├── package.json
├── package-lock.json
├── .env
├── config/
├── routes/
├── middleware/
├── views/
├── public/
└── (DO NOT upload node_modules/ or instance/)
```

#### Step 3: SSH into Your Server

```bash
# Connect via SSH
ssh username@yourdomain.com

# Navigate to your app directory
cd public_html/r911

# Or if using subdomain:
cd domains/r911.yourdomain.com/public_html
```

#### Step 4: Install Dependencies

```bash
# Install Node.js dependencies
npm install --production

# Verify installation
npm list
```

#### Step 5: Set Up Process Manager (PM2)

```bash
# Install PM2 globally (if not already installed)
npm install -g pm2

# Start your app with PM2
pm2 start startup.js --name r911

# Save PM2 configuration
pm2 save

# Setup PM2 to start on server reboot
pm2 startup

# Check status
pm2 status
```

**PM2 Commands You'll Need:**

```bash
# View running apps
pm2 list

# View logs
pm2 logs r911

# Restart app
pm2 restart r911

# Stop app
pm2 stop r911

# Delete app from PM2
pm2 delete r911

# Monitor in real-time
pm2 monit
```

#### Step 6: Configure Domain/Subdomain

**In cPanel:**

1. Go to **Domains** or **Subdomains**
2. Add subdomain: `r911.yourdomain.com`
3. Point document root to: `/home/username/public_html/r911/public`

**Or use Apache proxy (if cPanel supports it):**

Create `.htaccess` in document root:

```apache
<IfModule mod_rewrite.c>
    RewriteEngine On
    RewriteRule ^$ http://127.0.0.1:3000/ [P,L]
    RewriteCond %{REQUEST_FILENAME} !-f
    RewriteCond %{REQUEST_FILENAME} !-d
    RewriteRule ^(.*)$ http://127.0.0.1:3000/$1 [P,L]
</IfModule>
```

#### Step 7: Enable SSL (HTTPS)

**Using Let's Encrypt (Free):**

```bash
# In cPanel, go to SSL/TLS Status
# Click "Run AutoSSL"

# Or via command line:
certbot --apache -d r911.yourdomain.com
```

**Update .env:**

```env
NODE_ENV=production
FORCE_HTTPS=true
```

---

### Option B: VPS/Cloud Hosting (More Control)

If shared hosting doesn't support Node.js well, use VPS:

**Recommended VPS Providers:**
- **DigitalOcean** - Droplets starting at $6/month
- **Linode** - Starting at $5/month
- **Vultr** - Starting at $6/month
- **AWS Lightsail** - Starting at $5/month

#### VPS Setup (Ubuntu 22.04)

```bash
# 1. Connect to VPS
ssh root@your-server-ip

# 2. Update system
apt update && apt upgrade -y

# 3. Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
apt install -y nodejs

# 4. Install PM2
npm install -g pm2

# 5. Install Nginx (web server)
apt install -y nginx

# 6. Install SQLite
apt install -y sqlite3

# 7. Create app directory
mkdir -p /var/www/r911
cd /var/www/r911

# 8. Clone your code (or upload via FTP)
# Option 1: Git
git clone https://github.com/yourusername/r911.git .

# Option 2: Upload via SCP from your computer
# On your computer:
scp -r /Users/abdurayim/Desktop/r911_mvp/* root@your-server-ip:/var/www/r911/

# 9. Install dependencies
npm install --production

# 10. Create .env file
nano .env
# Add production environment variables

# 11. Start with PM2
pm2 start startup.js --name r911
pm2 save
pm2 startup systemd

# 12. Configure Nginx as reverse proxy
nano /etc/nginx/sites-available/r911
```

**Nginx Configuration:**

```nginx
server {
    listen 80;
    server_name r911.yourdomain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name r911.yourdomain.com;

    # SSL certificates (after running certbot)
    ssl_certificate /etc/letsencrypt/live/r911.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/r911.yourdomain.com/privkey.pem;

    # Static files
    location /css {
        alias /var/www/r911/public/css;
    }

    location /js {
        alias /var/www/r911/public/js;
    }

    # Socket.IO WebSocket
    location /socket.io/ {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
    }

    # All other requests
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

```bash
# Enable site
ln -s /etc/nginx/sites-available/r911 /etc/nginx/sites-enabled/

# Test Nginx configuration
nginx -t

# Restart Nginx
systemctl restart nginx

# Install SSL with Certbot
apt install -y certbot python3-certbot-nginx
certbot --nginx -d r911.yourdomain.com

# Enable firewall
ufw allow 'Nginx Full'
ufw allow OpenSSH
ufw enable
```

---

## What Keeps the App Running?

### PM2 Process Manager

**PM2 is like a supervisor that:**
- Starts your Node.js app automatically
- Restarts it if it crashes
- Keeps it running 24/7
- Restarts on server reboot
- Provides monitoring and logs

**How it works:**

```
Server Boots
    ↓
PM2 Starts (systemd service)
    ↓
PM2 Reads Saved Configuration
    ↓
PM2 Runs: node startup.js
    ↓
Your App Starts Listening on Port 3000
    ↓
Nginx Receives Requests on Port 80/443
    ↓
Nginx Forwards to localhost:3000
    ↓
Your App Handles Request
    ↓
Response Sent Back Through Nginx
    ↓
User Sees Website
```

### Process Flow

**On Your Computer:**
```
You type: node app.js
    ↓
Terminal shows: "Server running..."
    ↓
You close terminal → Server stops ❌
```

**On Production Server:**
```
PM2 runs: node startup.js
    ↓
App runs in background
    ↓
You logout → Server keeps running ✅
    ↓
Server reboots → PM2 auto-starts app ✅
    ↓
App crashes → PM2 auto-restarts ✅
```

---

## Production Checklist

### Before Deployment

- [ ] Change `SESSION_SECRET` to strong random value
- [ ] Set `NODE_ENV=production` in .env
- [ ] Remove `console.log()` or use proper logger
- [ ] Test app locally in production mode
- [ ] Create database backup strategy
- [ ] Set up error monitoring (optional: Sentry)

### Files to Upload

```
✅ Upload:
- app.js
- startup.js
- package.json
- package-lock.json
- .env (production values)
- config/
- routes/
- middleware/
- views/
- public/
- README.md

❌ Do NOT Upload:
- node_modules/ (install on server)
- instance/*.db (create fresh or migrate)
- .vscode/
- .claude/
- server.log
```

### Security Hardening

```bash
# 1. Set proper file permissions
chmod 600 .env
chmod 755 public/
chmod 644 public/js/*.js
chmod 644 views/*.ejs

# 2. Disable directory listing
# Add to .htaccess:
Options -Indexes

# 3. Hide sensitive files
# Add to .htaccess:
<Files ".env">
    Order allow,deny
    Deny from all
</Files>
```

### Database Migration

**If you have existing data:**

```bash
# On your computer - export data
sqlite3 instance/r911.db ".dump" > r911_backup.sql

# Upload to server
scp r911_backup.sql user@server:/var/www/r911/

# On server - import data
cd /var/www/r911
sqlite3 instance/r911.db < r911_backup.sql
```

### Monitoring & Logs

```bash
# View PM2 logs
pm2 logs r911

# View last 100 lines
pm2 logs r911 --lines 100

# Monitor CPU/Memory
pm2 monit

# View process info
pm2 info r911

# Generate PM2 status webpage
pm2 web
```

---

## Deployment Commands Summary

### Initial Deployment

```bash
# 1. SSH into server
ssh user@yourdomain.com

# 2. Navigate to app directory
cd /path/to/your/app

# 3. Upload files (via FTP/SCP/Git)
# Already done before SSH

# 4. Install dependencies
npm install --production

# 5. Set environment variables
nano .env
# Add production settings

# 6. Start with PM2
pm2 start startup.js --name r911
pm2 save
pm2 startup

# 7. Check status
pm2 status
pm2 logs r911
```

### Updating the App

```bash
# 1. SSH into server
ssh user@yourdomain.com
cd /path/to/app

# 2. Stop the app
pm2 stop r911

# 3. Pull new code (if using Git)
git pull origin main

# Or upload new files via FTP/SCP

# 4. Install any new dependencies
npm install --production

# 5. Restart the app
pm2 restart r911

# 6. Check logs
pm2 logs r911
```

### Troubleshooting Commands

```bash
# App not starting?
pm2 logs r911 --err

# Check if port is in use
netstat -tulpn | grep :3000

# Restart PM2 entirely
pm2 kill
pm2 resurrect

# Check Node.js version
node --version

# Check disk space
df -h

# Check memory
free -h

# Check processes
pm2 list
```

---

## DNS Configuration

### Point Domain to Your Server

**In your domain registrar (e.g., GoDaddy, Namecheap):**

**For Subdomain (r911.yourdomain.com):**
```
Type: A Record
Host: r911
Points to: YOUR_SERVER_IP
TTL: Automatic or 3600
```

**For Root Domain (yourdomain.com):**
```
Type: A Record
Host: @
Points to: YOUR_SERVER_IP
TTL: Automatic or 3600
```

**Wait 15 minutes - 24 hours for DNS propagation**

---

## Cost Breakdown

### Shared Hosting
- Domain: $12/year
- Hosting: $5-15/month
- SSL: Free (Let's Encrypt)
- **Total: ~$60-180/year**

### VPS Hosting
- Domain: $12/year
- VPS: $5-10/month
- SSL: Free (Let's Encrypt)
- **Total: ~$60-120/year**

---

## Accessing Your Live Site

Once deployed:

1. **Your domain:** `https://r911.yourdomain.com`
2. **Admin login:** `admin@r911.com` / `admin123`
3. **Users can register** at `/register`

**The website stays running because:**
- PM2 keeps Node.js process alive
- Nginx/Apache forwards requests to it
- systemd restarts PM2 on reboot

---

## Alternative: Platform as a Service (PaaS)

If shared hosting is too complex, use PaaS:

### Heroku (Easiest, but paid)
```bash
# Install Heroku CLI
npm install -g heroku

# Login
heroku login

# Create app
heroku create r911-delivery

# Deploy
git push heroku main

# Open
heroku open
```

### Railway.app (Modern, easy)
```bash
# Connect GitHub repo
# Railway auto-deploys on git push
# Free tier: $5/month credit
```

### Render.com (Free tier available)
```bash
# Connect GitHub repo
# Auto-deploys on push
# Free tier with limitations
```

---

## Support & Maintenance

### Regular Tasks
- Check PM2 status weekly: `pm2 status`
- View logs for errors: `pm2 logs r911 --lines 50`
- Backup database monthly: `sqlite3 instance/r911.db ".backup backup.db"`
- Update dependencies: `npm update` (test first!)
- Monitor disk space: `df -h`

### Getting Help
- PM2 Docs: https://pm2.keymetrics.io/
- Node.js Deployment: https://nodejs.org/en/docs/guides/
- Nginx Docs: https://nginx.org/en/docs/

---

**Your R911 app will now run 24/7 on the internet!** 🌐🚁
