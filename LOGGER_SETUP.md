# SOL9X Logger Setup Note (Task Management)

1. Open **https://logger.sol9x.in** -> **API Credentials** -> **+ Generate New Key**
2. Create **1 Project & 1 API Key**:
   - **Project Name:** `Task Management`
   - **Credential / Service Name:** `Task Management Backend`
   - **Environment:** `production` (or `development` for local)
3. Paste the generated key in `backend/.env` and `admin-panel/.env.local`:
   ```env
   SOL9X_LOGGING_API_KEY="sol9x_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxx"
   SOL9X_LOGGING_BATCH_URL="https://api.logger.sol9x.in/api/v1/logs/batch"
   ```
4. **Services & Sources** (automatically tagged in code, filter by these on dashboard):
   - Backend API: `service: "task-api"`, `source: "backend"`
   - Background Worker: `service: "task-worker"`, `source: "worker"`
   - Admin Panel: `service: "admin-panel"`, `source: "frontend"`
