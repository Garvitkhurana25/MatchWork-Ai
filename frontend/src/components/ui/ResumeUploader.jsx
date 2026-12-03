import React, { useRef, useState } from 'react';
import { FileText, UploadCloud, RefreshCw, Loader2 } from 'lucide-react';
import api from '../../store/api';

const MAX_RESUME_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_EXTENSIONS = ['.pdf', '.docx'];

function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function fileName(path) {
  if (!path) return '';
  return decodeURIComponent(path.split('?')[0].split('/').pop());
}

function fileUrl(path) {
  if (!path) return '';
  return path.startsWith('http') ? path : `http://127.0.0.1:8000${path}`;
}

/**
 * Upload a PDF/DOCX resume, then show what the AI extracted from it.
 * Props:
 *   currentFile   URL/path of the resume already saved (optional)
 *   currentSize   size in bytes of the saved resume (optional)
 *   onUploaded    called with the updated freelancer profile after upload or re-analysis
 */
export default function ResumeUploader({ currentFile = '', currentSize = null, onUploaded }) {
  const inputRef = useRef(null);
  const [progress, setProgress] = useState(null);
  const [reanalysing, setReanalysing] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const upload = async (file) => {
    setMessage({ type: '', text: '' });
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    if (!ALLOWED_EXTENSIONS.some((extension) => lowerName.endsWith(extension))) {
      setMessage({ type: 'error', text: 'Only PDF or DOCX files are allowed.' });
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      setMessage({ type: 'error', text: `This file is ${formatBytes(file.size)}. The limit is 2 MB.` });
      return;
    }

    const formData = new FormData();
    formData.append('resume', file);
    setProgress(0);
    try {
      const response = await api.post('/auth/freelancers/me/resume/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (event) => {
          if (event.total) setProgress(Math.round((event.loaded / event.total) * 100));
        },
      });
      const hasWarning = Boolean(response.data.profile?.resume_analysis_error);
      setMessage({ type: hasWarning ? 'warning' : 'success', text: response.data.message });
      if (onUploaded) onUploaded(response.data.profile);
    } catch (error) {
      const text = error?.response
        ? error.response.data?.detail || 'This resume could not be uploaded.'
        : 'Cannot reach the server. Check that Django is running on port 8000.';
      setMessage({ type: 'error', text });
    } finally {
      setProgress(null);
    }
  };

  const reanalyse = async () => {
    setReanalysing(true);
    setMessage({ type: '', text: '' });
    try {
      const response = await api.put('/auth/freelancers/me/resume/');
      setMessage({ type: 'success', text: response.data.message });
      if (onUploaded) onUploaded(response.data.profile);
    } catch (error) {
      setMessage({ type: 'error', text: error?.response?.data?.detail || 'Could not analyse the resume.' });
    } finally {
      setReanalysing(false);
    }
  };

  const handlePicked = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    upload(file);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragActive(false);
    upload(event.dataTransfer.files?.[0]);
  };

  const uploading = progress !== null;
  const isDocx = currentFile.toLowerCase().endsWith('.docx');
  const messageStyles = {
    success: 'text-green-800 bg-green-50 border-green-200',
    warning: 'text-amber-800 bg-amber-50 border-amber-200',
    error: 'text-red-700 bg-red-50 border-red-200',
  };

  return (
    <div className="space-y-4">
      {currentFile && !uploading && (
        <div className="flex items-center gap-4 border border-gray-200 rounded-xl p-4">
          <span
            className={`w-11 h-11 rounded-lg flex items-center justify-center shrink-0 ${
              isDocx ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-600'
            }`}
          >
            <FileText className="w-6 h-6" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-gray-900 truncate">{fileName(currentFile)}</p>
            <p className="text-xs text-gray-500 mt-0.5">
              {[formatBytes(currentSize), isDocx ? 'DOCX' : 'PDF'].filter(Boolean).join(', ')}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={reanalyse}
              disabled={reanalysing}
              className="flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-gray-900 cursor-pointer"
              title="Read this resume again and update your skills"
            >
              {reanalysing ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">Re-analyse</span>
            </button>
            <a
              href={fileUrl(currentFile)}
              target="_blank"
              rel="noreferrer"
              className="text-sm font-semibold text-blue-600 hover:text-blue-800 hover:underline"
            >
              View
            </a>
          </div>
        </div>
      )}

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`border-2 border-dashed rounded-xl px-6 py-8 text-center transition ${
          dragActive ? 'border-blue-500 bg-blue-50' : 'border-gray-300 bg-gray-50'
        }`}
      >
        {uploading ? (
          <div className="max-w-xs mx-auto">
            <p className="text-sm font-medium text-gray-700">
              {progress < 100 ? `Uploading... ${progress}%` : 'Reading your resume and extracting skills...'}
            </p>
            <div className="w-full bg-gray-200 h-2 rounded-full overflow-hidden mt-3">
              <div className="bg-blue-600 h-full rounded-full transition-all" style={{ width: `${progress}%` }} />
            </div>
          </div>
        ) : (
          <>
            <UploadCloud className="w-8 h-8 text-gray-400 mx-auto" aria-hidden="true" />
            <p className="text-sm text-gray-700 mt-2">
              Drag your resume here, or{' '}
              <button
                onClick={() => inputRef.current?.click()}
                className="font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
              >
                {currentFile ? 'choose a new file' : 'choose a file'}
              </button>
            </p>
            <p className="text-xs text-gray-500 mt-1">
              PDF or DOCX, up to 2 MB.{currentFile ? ' A new upload replaces your current resume.' : ''}
            </p>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          onChange={handlePicked}
          className="hidden"
        />
      </div>

      {message.text && (
        <p className={`text-sm border rounded-lg px-4 py-3 ${messageStyles[message.type] || messageStyles.success}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}
