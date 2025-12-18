# Installation Instructions

## Step 1: Install Prerequisites

### Install Node.js and npm

1. **Download and Install Node.js**  
   Visit [https://nodejs.org/](https://nodejs.org/) and download the LTS version for Windows.
   
   During installation, ensure the option "Automatically install the necessary tools" is checked.

2. **Verify Installation**  
   Open PowerShell and run:
   ```powershell
   node --version
   npm --version
   ```
   You should see version numbers (e.g., v20.x.x for Node, 10.x.x for npm).

### Install MongoDB

1. **Download MongoDB**  
   Visit [https://www.mongodb.com/try/download/community](https://www.mongodb.com/try/download/community)
   
   Select:
   - Version: Latest (6.0+)
   - Platform: Windows
   - Package: MSI

2. **Install MongoDB**  
   - Run the installer
   - Choose "Complete" installation
   - Select "Install MongoDB as a Service"
   - Optionally install MongoDB Compass (GUI tool)

3. **Verify MongoDB Installation**
   ```powershell
   mongod --version
   ```

4. **Start MongoDB Service**
   ```powershell
   net start MongoDB
   ```

## Step 2: Install Project Dependencies

Navigate to the project directory and install dependencies:

```powershell
cd C:\Users\CUABB03011\Downloads\aloong-ng
npm install
```

This will install all required packages including:
- Express (web framework)
- Socket.io (WebSocket)
- Mongoose (MongoDB ODM)
- TypeScript and tooling

## Step 3: Configure Environment

1. **Create Environment File**
   ```powershell
   copy .env.example .env
   ```

2. **Edit .env** (optional - defaults work for local development)
   
   The minimum configuration is already set, but you can customize:
   - `PORT`: Server port (default: 3000)
   - `MONGODB_URI`: MongoDB connection string
   - Graph parameters, speeds, etc.

## Step 4: Verify Setup

1. **Compile TypeScript**
   ```powershell
   npm run build
   ```
   This should complete without errors and create a `dist/` folder.

2. **Run Tests** (when test files are added)
   ```powershell
   npm test
   ```

3. **Start Development Server**
   ```powershell
   npm run dev
   ```
   The server will start on `http://localhost:3000`

## Troubleshooting

### "npm is not recognized"
- Node.js might not have been added to PATH during installation
- Solution: Restart PowerShell or your computer after installing Node.js
- Or reinstall Node.js ensuring "Add to PATH" is checked

### MongoDB Connection Error
- Ensure MongoDB service is running: `net start MongoDB`
- Check MongoDB is installed correctly: `mongod --version`
- Verify connection string in `.env` file

### TypeScript Errors
- Ensure all dependencies are installed: `npm install`
- Clear node_modules and reinstall: 
  ```powershell
  rm -r node_modules
  npm install
  ```

### Port Already in Use
- Change PORT in `.env` file to something else (e.g., 3001)
- Or stop the process using port 3000

## Next Steps

Once setup is complete:

1. **Explore the Code**  
   - `src/core/` - Core data models
   - `src/graph/` - Graph construction
   - `src/pathfinding/` - Route planning (coming soon)

2. **Run Examples** (when CLI is built)
   ```powershell
   npm run cli -- generate-edges --help
   ```

3. **Start Development**  
   The project is configured for TypeScript development with hot-reload via `ts-node-dev`.

---

**Need Help?** Refer to the main README.md or check the technical specification document.
