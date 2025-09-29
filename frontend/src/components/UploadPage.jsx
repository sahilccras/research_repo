import React, { useState, useEffect } from "react";
import {
    uploadResearchPaper,
    getProjects,
    extractMetadata,
    uploadPaperFromUrl,
    extractMetadataFromUrl
} from "../api";

export default function UploadPage() {
    const [file, setFile] = useState(null);
    const [pdfUrl, setPdfUrl] = useState("");
    const [uploadMethod, setUploadMethod] = useState("file"); // 'file' or 'url'
    const [uploading, setUploading] = useState(false);
    const [isExtracting, setIsExtracting] = useState(false);
    const [projects, setProjects] = useState([]);
    const [metadata, setMetadata] = useState({
        title: "",
        authors: [""],
        abstract: "",
        journal: "",
        publication_date: "",
        keywords: [""],
        category: "research_fundamental",
        project_id: null
    });

    useEffect(() => {
        const loadProjects = async () => {
            try {
                const response = await getProjects();
                setProjects(response.data);
            } catch (error) {
                console.error("Failed to load projects:", error);
            }
        };
        loadProjects();
    }, []);

    const handleAutoFill = async () => {
        let response;
        setIsExtracting(true);

        try {
            if (uploadMethod === 'file' && file) {
                response = await extractMetadata(file);
            } else if (uploadMethod === 'url' && pdfUrl) {
                response = await extractMetadataFromUrl(pdfUrl);
            } else {
                alert("Please select a file or enter a URL first.");
                setIsExtracting(false);
                return;
            }

            const extractedData = response.data;
            let pubDate = "";
            if (extractedData.publication_date) {
                const date = new Date(extractedData.publication_date);
                if (!isNaN(date.getTime())) {
                    const year = date.getUTCFullYear();
                    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
                    const day = String(date.getUTCDate()).padStart(2, '0');
                    pubDate = `${year}-${month}-${day}`;
                }
            }

            setMetadata(prev => ({
                ...prev,
                title: extractedData.title || "",
                authors: extractedData.authors && extractedData.authors.length > 0 ? extractedData.authors : [""],
                abstract: extractedData.abstract || "",
                journal: extractedData.journal || "",
                publication_date: pubDate,
                keywords: extractedData.keywords && extractedData.keywords.length > 0 ? extractedData.keywords : [""],
                category: extractedData.category || prev.category
            }));
            alert("Metadata extracted successfully!");
        } catch (error) {
            console.error("Metadata extraction failed:", error);
            alert("Failed to extract metadata. You may need to fill the form manually.");
        }
        setIsExtracting(false);
    };

    const handleAuthorChange = (index, value) => {
        const updatedAuthors = [...metadata.authors];
        updatedAuthors[index] = value;
        setMetadata({ ...metadata, authors: updatedAuthors });
    };

    const addAuthor = () => setMetadata({ ...metadata, authors: [...metadata.authors, ""] });
    const removeAuthor = (index) => setMetadata({ ...metadata, authors: metadata.authors.filter((_, i) => i !== index) });
    const handleKeywordChange = (index, value) => {
        const updatedKeywords = [...metadata.keywords];
        updatedKeywords[index] = value;
        setMetadata({ ...metadata, keywords: updatedKeywords });
    };
    const addKeyword = () => setMetadata({ ...metadata, keywords: [...metadata.keywords, ""] });
    const removeKeyword = (index) => setMetadata({ ...metadata, keywords: metadata.keywords.filter((_, i) => i !== index) });

    const resetForm = () => {
        setFile(null);
        setPdfUrl("");
        setMetadata({
            title: "", authors: [""], abstract: "", journal: "",
            publication_date: "", keywords: [""], category: "research_fundamental",
            project_id: null
        });
        if (uploadMethod === 'file' && document.getElementById("file-input")) {
            document.getElementById("file-input").value = "";
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (uploadMethod === 'file' && !file) {
            alert("Please select a file.");
            return;
        }
        if (uploadMethod === 'url' && !pdfUrl) {
            alert("Please enter a URL.");
            return;
        }

        setUploading(true);
        try {
            let formattedDate = "";
            if (metadata.publication_date) {
                formattedDate = new Date(metadata.publication_date).toISOString();
            }

            if (uploadMethod === 'file') {
                const formData = new FormData();
                formData.append("file", file);
                formData.append("title", metadata.title);
                formData.append("authors", JSON.stringify(metadata.authors.filter(a => a.trim())));
                formData.append("abstract", metadata.abstract);
                formData.append("journal", metadata.journal);
                formData.append("publication_date", formattedDate);
                formData.append("keywords", JSON.stringify(metadata.keywords.filter(k => k.trim())));
                formData.append("category", metadata.category);

                const config = metadata.project_id ? { params: { project_id: metadata.project_id } } : {};
                await uploadResearchPaper(formData, config);
            } else { // URL upload
                const payload = {
                    ...metadata,
                    url: pdfUrl,
                    publication_date: formattedDate,
                    authors: metadata.authors.filter(a => a.trim()),
                    keywords: metadata.keywords.filter(k => k.trim()),
                    project_id: metadata.project_id || null
                };
                await uploadPaperFromUrl(payload);
            }

            alert("Research paper uploaded successfully!");
            resetForm();
        } catch (error) {
            console.error("Upload failed:", error);
            alert("Upload failed. Please try again.");
        }
        setUploading(false);
    };

    return (
        <div className="upload-page">
            <div className="upload-container">
                <form onSubmit={handleSubmit} className="upload-form">
                    <div className="form-section">
                        <h3>Project Information</h3>
                        <div className="form-row">
                            <div className="form-group">
                                <label>Select Project (Optional)</label>
                                <select
                                    value={metadata.project_id || ""}
                                    onChange={(e) => setMetadata({...metadata, project_id: e.target.value ? parseInt(e.target.value) : null})}
                                >
                                    <option value="">Choose a project...</option>
                                    {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </select>
                            </div>
                        </div>
                    </div>

                    <div className="form-section">
                        <h3>Document Source</h3>
                        <div className="upload-method-toggle">
                            <label>
                                <input type="radio" value="file" checked={uploadMethod === 'file'} onChange={() => setUploadMethod('file')} />
                                Upload File
                            </label>
                            <label>
                                <input type="radio" value="url" checked={uploadMethod === 'url'} onChange={() => setUploadMethod('url')} />
                                From URL
                            </label>
                        </div>

                        {uploadMethod === 'file' ? (
                            <div className="form-group">
                                <label htmlFor="file-input">1. Select PDF Document *</label>
                                <input id="file-input" type="file" accept=".pdf" onChange={(e) => setFile(e.target.files[0])} />
                            </div>
                        ) : (
                            <div className="form-group">
                                <label htmlFor="url-input">1. Enter PDF URL *</label>
                                <input id="url-input" type="url" value={pdfUrl} onChange={(e) => setPdfUrl(e.target.value)} placeholder="https://example.com/paper.pdf" />
                            </div>
                        )}

                        <div className="form-group">
                            <label>2. Auto-fill Metadata (Optional)</label>
                            <button
                                type="button"
                                onClick={handleAutoFill}
                                disabled={isExtracting || uploading || (uploadMethod === 'file' && !file) || (uploadMethod === 'url' && !pdfUrl)}
                                className="autofill-btn"
                            >
                                {isExtracting ? "Extracting..." : "Auto-fill from Source"}
                            </button>
                        </div>
                    </div>

                    <div className="form-section">
                        <h3>Document Metadata</h3>
                        <div className="form-grid">
                            <div className="form-group">
                                <label>Title *</label>
                                <input
                                    type="text"
                                    value={metadata.title}
                                    onChange={(e) => setMetadata({...metadata, title: e.target.value})}
                                    required
                                />
                            </div>
                            <div className="form-group">
                                <label>Category *</label>
                                <select
                                    value={metadata.category}
                                    onChange={(e) => setMetadata({...metadata, category: e.target.value})}
                                    required
                                >
                                    <option value="clinical">Clinical</option>
                                    <option value="research_fundamental">Research Fundamental</option>
                                    <option value="applied_research">Applied Research</option>
                                    <option value="case_study">Case Study</option>
                                    <option value="review">Review</option>
                                    <option value="methodology">Methodology</option>
                                </select>
                            </div>
                            <div className="form-group full-width">
                                <label>Authors</label>
                                {metadata.authors.map((author, index) => (
                                    <div key={index} className="array-input">
                                        <input
                                            type="text"
                                            value={author}
                                            onChange={(e) => handleAuthorChange(index, e.target.value)}
                                            placeholder={`Author ${index + 1}`}
                                        />
                                        {metadata.authors.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => removeAuthor(index)}
                                                className="remove-btn"
                                            >
                                                ×
                                            </button>
                                        )}
                                        {index === metadata.authors.length - 1 && (
                                            <button type="button" onClick={addAuthor} className="add-btn">+</button>
                                        )}
                                    </div>
                                ))}
                            </div>
                            <div className="form-group">
                                <label>Journal/Conference</label>
                                <input
                                    type="text"
                                    value={metadata.journal}
                                    onChange={(e) => setMetadata({...metadata, journal: e.target.value})}
                                />
                            </div>
                            <div className="form-group">
                                <label>Publication Date</label>
                                <input
                                    type="date"
                                    value={metadata.publication_date}
                                    onChange={(e) => setMetadata({...metadata, publication_date: e.target.value})}
                                />
                            </div>
                            <div className="form-group full-width">
                                <label>Keywords</label>
                                {metadata.keywords.map((keyword, index) => (
                                    <div key={index} className="array-input">
                                        <input
                                            type="text"
                                            value={keyword}
                                            onChange={(e) => handleKeywordChange(index, e.target.value)}
                                            placeholder={`Keyword ${index + 1}`}
                                        />
                                        {metadata.keywords.length > 1 && (
                                            <button
                                                type="button"
                                                onClick={() => removeKeyword(index)}
                                                className="remove-btn"
                                            >
                                                ×
                                            </button>
                                        )}
                                        {index === metadata.keywords.length - 1 && (
                                            <button type="button" onClick={addKeyword} className="add-btn">+</button>
                                        )}
                                    </div>
                                ))}
                            </div>
                            <div className="form-group full-width">
                                <label>Abstract</label>
                                <textarea
                                    value={metadata.abstract}
                                    onChange={(e) => setMetadata({...metadata, abstract: e.target.value})}
                                    rows="4"
                                    placeholder="Enter the abstract..."
                                />
                            </div>
                        </div>
                    </div>

                    <button type="submit" disabled={uploading || isExtracting} className="submit-btn">
                        {uploading ? "Uploading..." : "Upload Document"}
                    </button>
                </form>
            </div>
        </div>
    );
}