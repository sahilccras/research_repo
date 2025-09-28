# Research Repository - Advanced Research Document Management System

![License](https://img.shields.io/badge/license-MIT-green.svg) 
![Build](https://img.shields.io/badge/build-passing-brightgreen) 
![Python](https://img.shields.io/badge/python-3.8+-blue.svg) 
![React](https://img.shields.io/badge/react-18-blue.svg) 
![FastAPI](https://img.shields.io/badge/fastapi-0.95+-teal.svg) 
![PostgreSQL](https://img.shields.io/badge/postgresql-12+-blue.svg)

 **Overview**  
This project is a sophisticated, full-stack web application designed for the management, search, and organization of research papers and academic documents. It provides a centralized repository for researchers and administrators to store, find, and collaborate on scholarly articles. The system leverages modern AI to automate and streamline the process of document ingestion and classification.

##  Features

### Role-Based Access Control (RBAC)
The system implements a two-tiered user hierarchy to ensure data security and proper access control.
- **Super Admin**: The first user who registers is automatically designated as the Super Admin. This user has full permissions, including the ability to view, edit, and delete any paper in the system.
- **Regular Users**: All subsequent users are registered as regular users. They can upload their own papers and have full control (view, edit, delete) over their own documents. They cannot view or modify papers uploaded by other users.

### Document Ingestion
Users have two convenient methods for adding new research papers to the repository:
- **File Upload**: The traditional method of uploading a PDF file directly from a local computer.
- **Fetch from URL**: A streamlined option to ingest a paper by simply providing a direct URL to the PDF file. The system handles the download and processing automatically.

### AI-Powered Automation
To reduce manual data entry and improve data quality, the system uses a Large Language Model (LLM) for intelligent processing:
- **Automated Metadata Extraction**: When a new paper is provided (either via file or URL), the user can trigger an "Auto-fill" feature. The system analyzes the paper's content and automatically extracts key metadata, including title, authors, abstract, journal, publication date, and keywords.
- **Automated Categorization**: In addition to extracting metadata, the AI also classifies the paper into a predefined category (e.g., `Clinical`, `Research Fundamental`). This suggested category is automatically selected on the upload form but can be manually changed.

### Advanced Search & Discovery
The system provides a powerful search experience to help users find relevant papers quickly.
- **Hybrid Search**: Combines traditional keyword matching with modern semantic (vector) search, allowing users to search using natural language queries.
- **Scoped Search**: Search results are automatically filtered based on the user's role. Regular users will only see results from the papers they have uploaded, while the Super Admin's search spans the entire repository.
- **Ownership Display**: The search results table includes an "Uploaded By" column, making it clear who contributed each paper.

### Paper Management
- **Preview**: Quickly view a PDF in a new browser tab without needing to download the file.
- **Download**: Save a local copy of the PDF file.
- **Edit**: Modify a paper's metadata after it has been uploaded (Admin or Owner only).
- **Delete**: Permanently remove a paper from the repository (Admin or Owner only).
- **Project Association**: Papers can be associated with specific research projects for better organization.

## Technology Stack

**Frontend**
- React 18 - Modern UI framework  
- Axios - HTTP client for API communication  
- React Router - Client-side routing  
- CSS3 - Custom responsive design with modern styling  

**Backend**
- FastAPI - High-performance Python web framework  
- SQLAlchemy - Database ORM  
- PostgreSQL - Primary database  
- JWT - Secure authentication  

**Deployment & Infrastructure**
- PostgreSQL - Data persistence  
- File System Storage - Document storage management  

---

##  Installation & Setup

### Prerequisites
- Python 3.8+  
- Node.js 16+  
- PostgreSQL 12+  
- npm or yarn  

### Backend Setup
Clone the repository
```bash
git clone <repository-url>
cd research-repository
```
#### Set up Python environment
```bash
cd backend
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```
#### Install Python dependencies
```bash
pip install -r requirements.txt
```
#### Environment Configuration
Create a .env file in the backend directory:
```bash
DATABASE_URL=postgresql://user:pass@localhost:5432/researchrepo
OPENROUTER_API_KEY=sk-or-v1-...
JWT_SECRET_KEY=your-secret-key
STORAGE_PATH=./storage/pdfs
FAISS_INDEX_PATH=./embeddings/faiss_index.pkl
EMBEDDING_MODEL=text-embedding-3-large
```
#### Database Setup
```bash
# The application will create tables automatically on first run
# Ensure PostgreSQL is running and database exists
```
#### Start Backend Server
```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
### Frontend Setup
Navigate to frontend directory and install dependencies
```bash
cd frontend
npm install
```
#### Start development server
```bash
npm start
```

## Project Structure
```bash
research-repository/
├── backend/
│   ├── main.py              # FastAPI application entry point
│   ├── models.py            # SQLAlchemy database models
│   ├── schemas.py           # Pydantic schemas for data validation
│   ├── crud.py              # Database operations
│   ├── auth.py              # Authentication utilities
│   ├── utils.py             # AI search and PDF processing utilities
│   ├── config.py            # Configuration settings
│   ├── database.py          # Database connection setup
│   └── requirements.txt     # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── SearchPage.jsx
│   │   │   ├── SearchResults.jsx
│   │   │   ├── AdminUploadPage.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   └── ProjectManagement.jsx
│   │   ├── api.js           # API service functions
│   │   ├── App.js           # Main application component
│   │   └── App.css          # Application styles
│   └── package.json
└── storage/
    └── pdfs/                # Uploaded PDF storage
```

## API Endpoints
#### Authentication
```bash
POST /api/auth/register - User registration. First user becomes Super Admin.
POST /api/auth/login - User login.
GET /api/auth/me - Get current user info.
```

#### Projects
```bash
POST /api/projects - Create new project (Admin only).
GET /api/projects - Get all projects.
```
#### Research Papers
```bash
POST /api/upload - Upload a research paper from a file (Authenticated users).
POST /api/upload-from-url - Upload a research paper from a URL (Authenticated users).
GET /api/search - Search papers (Scoped to user's permissions).
GET /api/papers - Get all papers.
GET /api/papers/{id} - Get specific paper details.
PUT /api/papers/{id} - Update a paper's metadata (Admin or Owner only).
DELETE /api/papers/{id} - Delete a paper (Admin or Owner only).
GET /api/download/{id} - Download or preview a paper's PDF.
POST /api/extract-metadata - Auto-extract metadata from an uploaded PDF.
POST /api/extract-metadata-from-url - Auto-extract metadata from a PDF at a URL.
```
## Usage Guide
#### For Regular Users
- **Register & Login**: Create an account and log in.
- **Upload Papers**: Use the "Upload" page to add your research papers, either by file or URL.
- **Auto-fill Metadata**: Use the "Auto-fill from Source" button to automatically populate the paper's details.
- **Search Papers**: Your searches will return only the papers you have uploaded.
- **Manage Your Papers**: You can preview, download, edit, and delete any paper you have uploaded.

#### For the Super Admin
- **First Account**: The first user to register automatically becomes the Super Admin.
- **Global View**: The Super Admin can search and view all papers in the repository.
- **Global Management**: The Super Admin can edit or delete any paper, regardless of who uploaded it.
- **Project Management**: Create and manage research projects.