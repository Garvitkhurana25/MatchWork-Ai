# MatchWork AI - Terminal Setup Commands

Run these commands in order to set up the complete project structure.

## Prerequisites
- Python 3.10+
- Node.js 18+
- PostgreSQL 14+ (running locally or via Docker)
- Redis (running locally or via Docker)

---

## 1. Project Root Setup

```bash
# Navigate to Desktop and create project folder
cd C:\Users\GARVIT\Desktop
mkdir matchwork-ai
cd matchwork-ai
```

---

## 2. Backend Setup (Django + DRF)

### 2.1 Create Virtual Environment & Install Dependencies

```bash
# Create and activate virtual environment
python -m venv venv
venv\Scripts\activate  # Windows
# source venv/bin/activate  # macOS/Linux

# Upgrade pip
python -m pip install --upgrade pip

# Install core dependencies
pip install django==4.2.* djangorestframework==3.14.* django-cors-headers==4.3.* psycopg2-binary==2.9.* python-dotenv==1.0.*

# Install Celery & Redis
pip install celery==5.3.* redis==5.0.* django-celery-beat==2.5.*

# Install NLP dependencies
pip install spacy==3.7.* scikit-learn==1.3.* nltk==3.8.*
python -m spacy download en_core_web_sm

# Install development tools
pip install black==23.* flake8==6.* pytest==7.* pytest-django==4.5.*

# Save requirements
pip freeze > requirements.txt
```

### 2.2 Create Django Project & Apps

```bash
# Create Django project
django-admin startproject core backend
cd backend

# Create apps
python manage.py startapp accounts
python manage.py startapp projects
python manage.py startapp matching
python manage.py startapp ratings
python manage.py startapp payouts

# Verify structure
tree /F  # Windows
# tree  # macOS/Linux
```

### 2.3 Configure Django Settings

Update `backend/core/settings.py` with the following key configurations:

```python
# Add to INSTALLED_APPS
INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    
    # Third party
    'rest_framework',
    'rest_framework.authtoken',
    'corsheaders',
    'django_celery_beat',
    
    # Local apps
    'accounts',
    'projects',
    'matching',
    'ratings',
    'payouts',
]

# Add to MIDDLEWARE (CORS must be at top)
MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

# REST Framework config
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework.authentication.TokenAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
}

# CORS settings (adjust for production)
CORS_ALLOWED_ORIGINS = [
    "http://localhost:5173",  # Vite default port
    "http://127.0.0.1:5173",
]
CORS_ALLOW_CREDENTIALS = True

# Database (update with your PostgreSQL credentials)
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': 'matchwork_ai',
        'USER': 'postgres',
        'PASSWORD': 'your_password',
        'HOST': 'localhost',
        'PORT': '5432',
    }
}

# Celery Configuration
CELERY_BROKER_URL = 'redis://localhost:6379/0'
CELERY_RESULT_BACKEND = 'redis://localhost:6379/0'
CELERY_ACCEPT_CONTENT = ['json']
CELERY_TASK_SERIALIZER = 'json'
CELERY_RESULT_SERIALIZER = 'json'
CELERY_TIMEZONE = 'UTC'
CELERY_BEAT_SCHEDULER = 'django_celery_beat.schedulers:DatabaseScheduler'

# Custom User Model
AUTH_USER_MODEL = 'accounts.User'

# Media files (for resume uploads)
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'
```

### 2.4 Create `.env` File

```bash
# In backend/ folder
cat > .env << 'EOF'
DEBUG=True
SECRET_KEY=your-super-secret-key-change-in-production
POSTGRES_DB=matchwork_ai
POSTGRES_USER=postgres
POSTGRES_PASSWORD=your_password
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
REDIS_URL=redis://localhost:6379/0
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
EOF
```

### 2.5 Run Migrations & Create Superuser

```bash
# Create database first (in psql)
# CREATE DATABASE matchwork_ai;

# Run migrations
python manage.py makemigrations
python manage.py migrate

# Create superuser
python manage.py createsuperuser

# Collect static files
python manage.py collectstatic --noinput
```

### 2.6 Start Development Servers

```bash
# Terminal 1: Django runserver
python manage.py runserver 8000

# Terminal 2: Celery worker
celery -A core worker -l info

# Terminal 3: Celery beat (for periodic tasks)
celery -A core beat -l info --scheduler django_celery_beat.schedulers:DatabaseScheduler
```

---

## 3. Frontend Setup (React + Vite + Tailwind)

### 3.1 Create React App with Vite

```bash
# From project root (matchwork-ai/)
cd C:\Users\GARVIT\Desktop\matchwork-ai

# Create frontend
npm create vite@latest frontend -- --template react
cd frontend

# Install dependencies
npm install

# Install Tailwind CSS
npm install -D tailwindcss@3.4.* postcss@8.4.* autoprefixer@10.4.*
npx tailwindcss init -p

# Install app dependencies
npm install @reduxjs/toolkit@2.0.* react-redux@9.1.* react-router-dom@6.21.* axios@1.6.* 
npm install react-hook-form@7.49.* @hookform/resolvers@3.3.* zod@3.22.*
npm install lucide-react@0.303.* clsx@2.1.* tailwind-merge@2.2.*
npm install date-fns@3.2.* react-hot-toast@2.4.*
```

### 3.2 Configure Tailwind CSS

**`tailwind.config.js`**:
```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#f0f9ff',
          100: '#e0f2fe',
          200: '#bae6fd',
          300: '#7dd3fc',
          400: '#38bdf8',
          500: '#0ea5e9',
          600: '#0284c7',
          700: '#0369a1',
          800: '#075985',
          900: '#0c4a6e',
        },
      },
    },
  },
  plugins: [],
}
```

**`src/index.css`**:
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@layer base {
  html {
    @apply antialiased;
  }
  body {
    @apply bg-gray-50 text-gray-900;
  }
}

@layer components {
  .btn {
    @apply inline-flex items-center justify-center px-4 py-2 rounded-lg font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed;
  }
  .btn-primary {
    @apply btn bg-primary-600 text-white hover:bg-primary-700 focus:ring-primary-500;
  }
  .btn-secondary {
    @apply btn bg-white text-gray-700 border border-gray-300 hover:bg-gray-50 focus:ring-primary-500;
  }
  .btn-outline {
    @apply btn border-2 border-primary-600 text-primary-600 hover:bg-primary-50 focus:ring-primary-500;
  }
  .input {
    @apply w-full px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-shadow;
  }
  .label {
    @apply block text-sm font-medium text-gray-700 mb-1;
  }
  .card {
    @apply bg-white rounded-xl shadow-sm border border-gray-100 p-6;
  }
}
```

### 3.3 Configure Vite Proxy

**`vite.config.js`**:
```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      '/media': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
    },
  },
})
```

### 3.4 Start Frontend Dev Server

```bash
# From frontend/ folder
npm run dev
```

---

## 4. Docker Compose (Optional - for PostgreSQL & Redis)

**`docker-compose.yml`** (in project root):
```yaml
version: '3.8'

services:
  postgres:
    image: postgres:15-alpine
    environment:
      POSTGRES_DB: matchwork_ai
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
    ports:
      - "5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      timeout: 5s
      retries: 5

volumes:
  postgres_data:
  redis_data:
```

```bash
# Start services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

---

## 5. Git Initialization

```bash
# From project root
cd C:\Users\GARVIT\Desktop\matchwork-ai

git init
cat > .gitignore << 'EOF'
# Backend
backend/venv/
backend/__pycache__/
backend/**/__pycache__/
backend/*.pyc
backend/.env
backend/media/
backend/staticfiles/
backend/db.sqlite3
backend/celerybeat-schedule

# Frontend
frontend/node_modules/
frontend/dist/
frontend/.env
frontend/.env.local

# OS
.DS_Store
Thumbs.db

# IDE
.vscode/
.idea/
*.swp
EOF

git add .
git commit -m "Initial commit: MatchWork AI project structure"
```

---

## 6. Verification Checklist

After setup, verify everything works:

- [ ] Backend: `http://localhost:8000/api/` returns DRF browsable API
- [ ] Backend Admin: `http://localhost:8000/admin/` loads
- [ ] Frontend: `http://localhost:5173/` loads React app
- [ ] Database: Tables created via `python manage.py migrate`
- [ ] Celery: Worker shows "ready" in terminal
- [ ] Redis: `redis-cli ping` returns PONG

---

## 7. Next Steps

After successful setup, proceed to implement:

1. **Django Models** - See `backend/accounts/models.py`, `backend/projects/models.py`, etc.
2. **API Serializers & Views** - DRF ViewSets for each model
3. **URLs & Routing** - API endpoints configuration
4. **Celery Tasks** - NLP matching in `backend/matching/tasks.py`
5. **React Components** - Auth pages, dashboards, forms
6. **Redux Store** - Auth slice, API service layer
7. **Integration Testing** - End-to-end flow verification