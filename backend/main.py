from fastapi import FastAPI, UploadFile, File, Depends, HTTPException, status, Form
from sqlalchemy.orm import Session
from fastapi.responses import FileResponse
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
import shutil
import os
from fastapi import Query
import models
import schemas
import crud
import auth
import utils
from database import SessionLocal, engine
from config import STORAGE_PATH
from fastapi.middleware.cors import CORSMiddleware
import time
from typing import List, Optional
from datetime import datetime
import json

models.Base.metadata.create_all(bind=engine)
app = FastAPI(title="Research Repository")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    #allow_origins=["https://c84ece130d6d.ngrok-free.app"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    token = credentials.credentials
    payload = auth.verify_token(token)
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
            headers={"WWW-Authenticate": "Bearer"},
        )
    username: str = payload.get("sub")
    if username is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
        )
    user = crud.get_user_by_username(db, username=username)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
        )
    return user

# Authentication endpoints
@app.post("/api/auth/register")
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = crud.get_user_by_username(db, username=user.username)
    if db_user:
        raise HTTPException(status_code=400, detail="Username already registered")
    return crud.create_user(db=db, user=user)

@app.post("/api/auth/login")
def login(form_data: schemas.UserLogin, db: Session = Depends(get_db)):
    user = crud.get_user_by_username(db, username=form_data.username)
    if not user or not crud.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect username or password")
    
    access_token = auth.create_access_token(data={"sub": user.username})
    return {"access_token": access_token, "token_type": "bearer", "is_admin": user.is_admin}

@app.get("/api/auth/me")
def get_current_user_info(current_user: models.User = Depends(get_current_user)):
    return {
        "username": current_user.username,
        "email": current_user.email,
        "is_admin": current_user.is_admin,
        "is_active": current_user.is_active
    }

# Project endpoints
@app.post("/api/projects", response_model=schemas.Project)
def create_project(
    project: schemas.ProjectCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorized to create projects")
    
    db_project = crud.get_project_by_name(db, name=project.name)
    if db_project:
        raise HTTPException(status_code=400, detail="Project name already exists")
    
    return crud.create_project(db=db, project=project, user_id=current_user.id)

@app.get("/api/projects", response_model=List[schemas.Project])
def get_projects(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    projects = crud.get_projects(db, skip=skip, limit=limit)
    return projects

# Research paper endpoints (protected)
@app.post("/api/extract-metadata")
async def extract_metadata_from_pdf(
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_user)
):
    """Extracts metadata from a PDF file using AI."""
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    try:
        # Generate a secure, unique filename for the temporary file
        temp_dir = "temp_storage"
        os.makedirs(temp_dir, exist_ok=True)

        safe_filename = "".join([c for c in file.filename if c.isalpha() or c.isdigit() or c in ('.', '_', '-')]).rstrip()
        unique_filename = f"{int(time.time())}_{safe_filename}"
        temp_file_path = os.path.join(temp_dir, unique_filename)

        with open(temp_file_path, "wb") as f:
            shutil.copyfileobj(file.file, f)

        # Extract text content from the temporary file
        text_content = utils.pdf_to_text(temp_file_path)

        # Clean up the temporary file
        os.remove(temp_file_path)

        # Use the new AI-powered metadata extraction
        metadata = utils.extract_paper_metadata(text_content)

        return metadata

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Metadata extraction failed: {str(e)}")


@app.post("/api/extract-metadata-from-url")
async def extract_metadata_from_url(
    payload: schemas.UrlPayload,
    current_user: models.User = Depends(get_current_user)
):
    """Extracts metadata from a PDF at a given URL."""
    try:
        response = requests.get(payload.url, timeout=30)
        response.raise_for_status()

        if not utils.is_valid_pdf(response.content):
            raise HTTPException(status_code=400, detail="The downloaded file is not a valid PDF.")

        # Use a temporary file to process the PDF
        temp_dir = "temp_storage"
        os.makedirs(temp_dir, exist_ok=True)

        # Create a temporary file path
        temp_file_path = os.path.join(temp_dir, f"{int(time.time())}_temp.pdf")

        with open(temp_file_path, "wb") as f:
            f.write(response.content)

        text_content = utils.pdf_to_text(temp_file_path)
        os.remove(temp_file_path) # Clean up

        metadata = utils.extract_paper_metadata(text_content)
        return metadata

    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=400, detail=f"Failed to download file from URL: {e}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Metadata extraction from URL failed: {str(e)}")


@app.post("/api/upload-from-url")
async def upload_paper_from_url(
    payload: schemas.PaperUploadURL,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    try:
        # Download the PDF from the URL
        response = requests.get(payload.url, timeout=30)
        response.raise_for_status()

        if not utils.is_valid_pdf(response.content):
            raise HTTPException(status_code=400, detail="The downloaded file is not a valid PDF.")

        # Generate a safe filename from the URL
        filename = payload.url.split('/')[-1]
        if not filename.lower().endswith('.pdf'):
            filename += ".pdf"

        # Clean filename to prevent security issues
        filename = "".join([c for c in filename if c.isalpha() or c.isdigit() or c in ('.', '_', '-')]).rstrip()

        # Save the file
        os.makedirs(STORAGE_PATH, exist_ok=True)
        file_location = os.path.join(STORAGE_PATH, f"{int(time.time())}_{filename}")

        with open(file_location, "wb") as f:
            f.write(response.content)

        # Process the paper (same logic as file upload)
        text_content = utils.pdf_to_text(file_location)

        paper_data = schemas.ResearchPaperCreate(
            filename=os.path.basename(file_location),
            title=payload.title,
            authors=payload.authors,
            abstract=payload.abstract,
            journal=payload.journal,
            publication_date=payload.publication_date,
            keywords=payload.keywords,
            category=payload.category,
            content=text_content,
            project_id=payload.project_id
        )

        db_paper = crud.create_research_paper(db, paper_data, current_user.id)

        chunks, embeddings = utils.add_paper_to_index(text_content, db_paper.id)
        db_paper.chunks = chunks
        db_paper.embeddings = embeddings
        db.commit()

        return {
            "message": "Research paper uploaded successfully from URL",
            "paper_id": db_paper.id,
            "filename": db_paper.filename
        }
    except requests.exceptions.RequestException as e:
        raise HTTPException(status_code=400, detail=f"Failed to download file from URL: {e}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload from URL failed: {str(e)}")


@app.post("/api/upload")
async def upload_research_paper(
    file: UploadFile = File(...),
    title: str = Form(...),
    authors: str = Form(...),
    abstract: str = Form(""),
    journal: str = Form(""),
    publication_date: str = Form(""),
    keywords: str = Form(""),
    category: str = Form(...),
    project_id: Optional[int] = None,  # <-- keep as query param
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    if not file.filename.lower().endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")

    try:
        # Generate a secure filename to prevent path traversal and overwrites
        safe_filename = "".join([c for c in file.filename if c.isalpha() or c.isdigit() or c in ('.', '_', '-')]).rstrip()
        unique_filename = f"{int(time.time())}_{safe_filename}"
        file_location = os.path.join(STORAGE_PATH, unique_filename)

        # Save file
        os.makedirs(STORAGE_PATH, exist_ok=True)
        with open(file_location, "wb") as f:
            shutil.copyfileobj(file.file, f)

        # Extract text for search indexing
        text_content = utils.pdf_to_text(file_location)

        # Parse JSON arrays from form data
        try:
            authors_list = json.loads(authors) if authors else []
        except:
            authors_list = [authors] if authors else []

        try:
            keywords_list = json.loads(keywords) if keywords else []
        except:
            keywords_list = [keywords] if keywords else []

        # Parse publication date
        pub_date = None
        if publication_date:
            try:
                pub_date = datetime.fromisoformat(publication_date.replace('Z', '+00:00'))
            except:
                try:
                    pub_date = datetime.strptime(publication_date, "%Y-%m-%d")
                except:
                    pub_date = None

        # Create paper record
        paper_data = schemas.ResearchPaperCreate(
            filename=unique_filename,
            title=title,
            authors=authors_list,
            abstract=abstract,
            journal=journal,
            publication_date=pub_date,
            keywords=keywords_list,
            category=category,
            content=text_content,
            project_id=project_id  # <-- query param used here
        )

        db_paper = crud.create_research_paper(db, paper_data, current_user.id)

        # Add to search index
        chunks, embeddings = utils.add_paper_to_index(text_content, db_paper.id)
        db_paper.chunks = chunks
        db_paper.embeddings = embeddings
        db.commit()

        return {
            "message": "Research paper uploaded successfully",
            "paper_id": db_paper.id,
            "title": db_paper.title,
            "chunks_processed": len(chunks)
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Upload failed: {str(e)}")


# Search endpoints
@app.get("/api/search")
def search_papers(
    query: str,
    top_k: int = 10,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Search papers using hybrid search, scoped to the current user."""
    start_time = time.time()
    
    if not query.strip():
        return schemas.SearchResponse(query=query, results=[], total_count=0, search_time=0.0)
    
    try:
        # Get papers based on user role
        if current_user.is_admin:
            papers_to_search = crud.get_all_research_papers(db)
        else:
            papers_to_search = crud.get_research_papers_by_user(db, user_id=current_user.id)
        
        if not papers_to_search:
            return schemas.SearchResponse(query=query, results=[], total_count=0, search_time=0.0)
        
        # Perform hybrid search
        search_results = utils.hybrid_search(query, papers_to_search, top_k)
        
        # Format results
        formatted_results = []
        for result in search_results:
            paper = result['paper']
            chunk_index = result['chunk_index']
            
            snippet = utils.get_relevant_snippet(
                paper.chunks[chunk_index] if paper.chunks and chunk_index < len(paper.chunks) else paper.content,
                query
            )
            
            project_name = paper.project.name if paper.project else None
            project_status = paper.project.status if paper.project else None
            uploader_username = paper.uploader.username if paper.uploader else "N/A"
            
            formatted_results.append(schemas.SearchResult(
                id=paper.id,
                title=paper.title or paper.filename,
                authors=paper.authors or [],
                abstract=paper.abstract or "",
                journal=paper.journal,
                publication_date=paper.publication_date,
                category=paper.category,
                snippet=snippet,
                similarity_score=result['score'],
                filename=paper.filename,
                project_name=project_name,
                project_status=project_status,
                uploaded_by=paper.uploaded_by,
                uploaded_by_username=uploader_username
            ))
        
        search_time = time.time() - start_time
        
        return schemas.SearchResponse(
            query=query,
            results=formatted_results,
            total_count=len(formatted_results),
            search_time=search_time
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Search failed: {str(e)}")

@app.get("/api/papers", response_model=List[schemas.ResearchPaper])
def get_all_papers(db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    """Get all research papers (Admin Only)."""
    if not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorized to access all papers")
    papers = crud.get_all_research_papers(db)
    return papers

@app.get("/api/papers/{paper_id}")
def get_paper(paper_id: int, db: Session = Depends(get_db)):
    """Get specific paper details"""
    paper = crud.get_research_paper(db, paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
    return paper

@app.put("/api/papers/{paper_id}", response_model=schemas.ResearchPaper)
def update_paper(
    paper_id: int,
    paper_data: schemas.ResearchPaperBase,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Update a research paper's metadata and re-index it."""
    db_paper = crud.get_research_paper(db, paper_id)
    if not db_paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    if not current_user.is_admin and db_paper.uploaded_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to update this paper")

    # Remove old vectors from FAISS index
    num_chunks = len(db_paper.chunks) if db_paper.chunks else 0
    if num_chunks > 0:
        utils.remove_paper_from_index(paper_id, num_chunks)

    # Update metadata in the database
    updated_paper = crud.update_research_paper(db, paper_id, paper_data)

    # Re-index the paper with updated metadata
    text_content = db_paper.content
    chunks, embeddings = utils.add_paper_to_index(text_content, updated_paper.id)
    updated_paper.chunks = chunks
    updated_paper.embeddings = embeddings
    db.commit()
    db.refresh(updated_paper)

    return updated_paper

@app.delete("/api/papers/{paper_id}")
def delete_paper(
    paper_id: int, 
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    """Delete research paper, its file, and its search index entries."""
    db_paper = crud.get_research_paper(db, paper_id)
    if not db_paper:
        raise HTTPException(status_code=404, detail="Paper not found")

    if not current_user.is_admin and db_paper.uploaded_by != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this paper")

    # 1. Remove from FAISS index
    num_chunks = len(db_paper.chunks) if db_paper.chunks else 0
    if num_chunks > 0:
        utils.remove_paper_from_index(paper_id, num_chunks)

    # 2. Delete the file from storage
    file_path = os.path.join(STORAGE_PATH, db_paper.filename)
    if os.path.exists(file_path):
        try:
            os.remove(file_path)
        except OSError as e:
            # Log this error but don't block the process
            print(f"Error deleting file {file_path}: {e}")

    # 3. Delete from database
    crud.delete_research_paper(db, paper=db_paper)

    return {"message": "Paper deleted successfully"}

@app.get("/api/download/{paper_id}")
async def download_paper(
    paper_id: int,
    db: Session = Depends(get_db),
    view: bool = Query(False)
):
    """Download or view research paper PDF."""
    paper = crud.get_research_paper(db, paper_id)
    if not paper:
        raise HTTPException(status_code=404, detail="Paper not found")
    
    file_path = os.path.join(STORAGE_PATH, paper.filename)
    
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found")
    
    # Correctly set Content-Disposition based on the 'view' parameter
    disposition = "inline" if view else "attachment"
    
    return FileResponse(
        path=file_path,
        filename=paper.filename,
        media_type="application/pdf",
        headers={"Content-Disposition": f"{disposition}; filename=\"{paper.filename}\""}
    )


@app.get("/")
def read_root():
    return {"message": "Research Repository API is running"}

@app.get("/api/documents/search")
def search_documents(query: str, top_k: int = 10, db: Session = Depends(get_db)):
    """Alternative search endpoint for compatibility"""
    return search_papers(query, top_k, db)