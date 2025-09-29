import React from "react";
import { Link } from "react-router-dom";
import { downloadPaper, deletePaper } from "../api";

export default function SearchResults({ results, query, loading, currentUser, onDeleteSuccess }) {
    if (loading) {
        return <div className="loading">Searching through repository...</div>;
    }

    if (!query) {
        return (
            <div className="search-placeholder">
                <p>Enter a search query to discover relevant research papers</p>
                <p>Try searching by topic, author, methodology, or research questions</p>
            </div>
        );
    }

    if (results.length === 0 && query) {
        return (
            <div className="no-results">
                <h3>No results found for "{query}"</h3>
                <p>Suggestions:</p>
                <ul>
                    <li>Try using different keywords or phrases</li>
                    <li>Use more specific research terms</li>
                    <li>Check your spelling</li>
                    <li>Try broader search terms</li>
                    <li>Adjust your filters</li>
                </ul>
            </div>
        );
    }

    const handlePreview = async (paperId) => {
        try {
            const response = await downloadPaper(paperId, true);
            const file = new Blob([response.data], { type: 'application/pdf' });
            const fileURL = URL.createObjectURL(file);
            window.open(fileURL, '_blank', 'noopener,noreferrer');
        } catch (error) {
            console.error("Failed to preview paper:", error);
            alert("Could not open preview.");
        }
    };

    const handleDownload = async (paperId, filename) => {
        try {
            const response = await downloadPaper(paperId, false);
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            link.parentNode.removeChild(link);
        } catch (error) {
            console.error("Failed to download paper:", error);
            alert("Download failed.");
        }
    };

    const handleDelete = async (paperId) => {
        if (window.confirm("Are you sure you want to delete this paper? This action cannot be undone.")) {
            try {
                await deletePaper(paperId);
                onDeleteSuccess(paperId); // Update the UI immediately
                alert("Paper deleted successfully.");
            } catch (error) {
                console.error("Failed to delete paper:", error);
                alert("Failed to delete paper. You may not have permission to perform this action.");
            }
        }
    };

    return (
        <div className="search-results">
            <div className="results-table-container">
                <table className="results-table">
                    <thead>
                        <tr>
                            <th>Year</th>
                            <th>Title & Details</th>
                            <th>Authors</th>
                            <th>Journal/Conference</th>
                            <th>Category</th>
                            <th>Uploaded By</th>
                            <th>Project Name</th>
                            <th>Project Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {results.map((result) => {
                            const canModify = currentUser && (currentUser.is_admin || currentUser.username === result.uploaded_by_username);
                            return (
                                <tr key={result.id} className="result-row">
                                    <td className="year-column">
                                        {result.publication_date
                                            ? new Date(result.publication_date).getFullYear()
                                            : "N/A"}
                                    </td>
                                    <td className="title-column">
                                        <div className="title-wrapper">
                                            <strong>{result.title}</strong>
                                            {result.abstract && (
                                                <div className="abstract-preview">
                                                    {result.abstract.length > 150
                                                        ? result.abstract.substring(0, 150) + "..."
                                                        : result.abstract}
                                                </div>
                                            )}
                                            <div className="paper-meta">
                                                {result.category && (
                                                    <span className="meta-tag category">{result.category}</span>
                                                )}
                                                {result.publication_date && (
                                                    <span className="meta-tag">
                                                        📅 {new Date(result.publication_date).toLocaleDateString()}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </td>
                                    <td className="authors-column">
                                        {result.authors && result.authors.length > 0
                                            ? result.authors.slice(0, 3).join(", ") +
                                              (result.authors.length > 3 ? " et al." : "")
                                            : "Authors not specified"}
                                    </td>
                                    <td className="journal-column">{result.journal || "N/A"}</td>
                                    <td className="category-column">
                                        {result.category ? <span className="category-badge">{result.category}</span> : "N/A"}
                                    </td>
                                    <td className="uploaded-by-column">{result.uploaded_by_username || "N/A"}</td>
                                    <td className="project-name-column">{result.project_name || "N/A"}</td>
                                    <td className="project-status-column">
                                        {result.project_status ? (
                                            <span className={`project-status ${result.project_status}`}>
                                                {result.project_status}
                                            </span>
                                        ) : (
                                            "N/A"
                                        )}
                                    </td>
                                    <td className="actions-column">
                                        <div className="action-buttons">
                                            <button
                                                className="action-btn"
                                                onClick={() => handlePreview(result.id)}
                                                title="Preview PDF"
                                            >
                                                Preview
                                            </button>
                                            <button
                                                className="action-btn"
                                                onClick={() => handleDownload(result.id, result.filename)}
                                                title="Download PDF"
                                            >
                                                Download
                                            </button>
                                            {canModify && (
                                                <>
                                                    <Link to={`/edit/${result.id}`} className="action-btn">
                                                        Edit
                                                    </Link>
                                                    <button
                                                        className="action-btn delete-btn"
                                                        onClick={() => handleDelete(result.id)}
                                                        title="Delete Paper"
                                                    >
                                                        Delete
                                                    </button>
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
