import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getPaper, updatePaper, getProjects } from "../api";

export default function EditPaperPage() {
    const { paperId } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [projects, setProjects] = useState([]);
    const [metadata, setMetadata] = useState({
        title: "",
        authors: [""],
        abstract: "",
        journal: "",
        publication_date: "",
        keywords: [""],
        category: "",
        project_id: null,
    });

    useEffect(() => {
        const fetchPaperData = async () => {
            try {
                const [paperResponse, projectsResponse] = await Promise.all([
                    getPaper(paperId),
                    getProjects()
                ]);

                const paper = paperResponse.data;
                let pubDate = "";
                if (paper.publication_date) {
                    const date = new Date(paper.publication_date);
                    if (!isNaN(date.getTime())) {
                        pubDate = date.toISOString().split('T')[0];
                    }
                }

                setMetadata({
                    title: paper.title || "",
                    authors: paper.authors && paper.authors.length > 0 ? paper.authors : [""],
                    abstract: paper.abstract || "",
                    journal: paper.journal || "",
                    publication_date: pubDate,
                    keywords: paper.keywords && paper.keywords.length > 0 ? paper.keywords : [""],
                    category: paper.category || "",
                    project_id: paper.project_id || "",
                });
                setProjects(projectsResponse.data);
                setLoading(false);
            } catch (error) {
                console.error("Failed to fetch paper data:", error);
                alert("Failed to load paper data. Please try again.");
                navigate("/");
            }
        };

        fetchPaperData();
    }, [paperId, navigate]);

    const handleAuthorChange = (index, value) => {
        const updatedAuthors = [...metadata.authors];
        updatedAuthors[index] = value;
        setMetadata({ ...metadata, authors: updatedAuthors });
    };

    const addAuthor = () => setMetadata({ ...metadata, authors: [...metadata.authors, ""] });

    const removeAuthor = (index) => {
        if (metadata.authors.length > 1) {
            setMetadata({ ...metadata, authors: metadata.authors.filter((_, i) => i !== index) });
        }
    };

    const handleKeywordChange = (index, value) => {
        const updatedKeywords = [...metadata.keywords];
        updatedKeywords[index] = value;
        setMetadata({ ...metadata, keywords: updatedKeywords });
    };

    const addKeyword = () => setMetadata({ ...metadata, keywords: [...metadata.keywords, ""] });

    const removeKeyword = (index) => {
        if (metadata.keywords.length > 1) {
            setMetadata({ ...metadata, keywords: metadata.keywords.filter((_, i) => i !== index) });
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            const dataToUpdate = {
                ...metadata,
                authors: metadata.authors.filter(a => a.trim()),
                keywords: metadata.keywords.filter(k => k.trim()),
                project_id: metadata.project_id || null
            };

            if (dataToUpdate.publication_date) {
                dataToUpdate.publication_date = new Date(dataToUpdate.publication_date).toISOString();
            }

            await updatePaper(paperId, dataToUpdate);
            alert("Paper updated successfully!");
            navigate("/");
        } catch (error) {
            console.error("Failed to update paper:", error);
            alert("Failed to update paper. Please try again.");
        }
        setSaving(false);
    };

    if (loading) {
        return <div className="loading">Loading paper details...</div>;
    }

    return (
        <div className="admin-upload-page">
            <div className="upload-container">
                <h2>Edit Research Paper</h2>
                <form onSubmit={handleSubmit} className="upload-form">
                    <div className="form-section">
                        <h3>Project Information</h3>
                        <div className="form-group">
                            <label>Select Project (Optional)</label>
                            <select
                                value={metadata.project_id || ""}
                                onChange={(e) => setMetadata({...metadata, project_id: e.target.value ? parseInt(e.target.value) : null})}
                            >
                                <option value="">No Project</option>
                                {projects.map(project => (
                                    <option key={project.id} value={project.id}>
                                        {project.name}
                                    </option>
                                ))}
                            </select>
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
                                            <button type="button" onClick={() => removeAuthor(index)} className="remove-btn">×</button>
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
                                            <button type="button" onClick={() => removeKeyword(index)} className="remove-btn">×</button>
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
                    <button type="submit" disabled={saving} className="submit-btn">
                        {saving ? "Saving..." : "Save Changes"}
                    </button>
                </form>
            </div>
        </div>
    );
}