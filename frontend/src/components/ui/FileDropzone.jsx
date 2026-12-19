import React, { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Trash2 } from 'lucide-react';
import { Input } from './FormControls';

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Accessible FileDropzone (UI-02, FR-UPL-01..03, FR-UPL-08, Section 11.3).
 * Supports click/drag, MIME + 5MB client check, previews, alt text, reorder & remove.
 */
export function FileDropzone({
  items = [],
  onChange,
  maxFiles = 5,
  label = 'Photos (optional)',
  warning,
}) {
  const inputRef = useRef(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState('');

  const addFiles = (fileList) => {
    setError('');
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;

    const remaining = maxFiles - items.length;
    if (remaining <= 0) {
      setError(`Maximum ${maxFiles} photos allowed.`);
      return;
    }

    const accepted = [];
    for (const file of incoming.slice(0, remaining)) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setError(`"${file.name}" is not JPEG, PNG, or WebP.`);
        continue;
      }
      if (file.size > MAX_BYTES) {
        setError(`"${file.name}" exceeds the 5 MB per-file limit.`);
        continue;
      }
      accepted.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        alt: '',
      });
    }
    if (incoming.length > remaining) {
      setError(`Only ${maxFiles} photos total are allowed.`);
    }
    if (accepted.length) {
      onChange([...items, ...accepted]);
    }
  };

  const removeAt = (idx) => {
    const next = [...items];
    const [removed] = next.splice(idx, 1);
    if (removed?.previewUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(removed.previewUrl);
    }
    onChange(next);
  };

  const move = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    onChange(next);
  };

  const updateAlt = (idx, alt) => {
    const next = items.map((it, i) => (i === idx ? { ...it, alt: alt.slice(0, 140) } : it));
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-neutral-700">{label}</span>
        <span className="text-xs text-neutral-500">
          {items.length} / {maxFiles} photos (JPEG, PNG, WebP · max 5 MB each)
        </span>
      </div>

      {warning && (
        <div className="rounded-lg border border-warning-200 bg-warning-50 p-3 text-xs text-warning-700">
          {warning}
        </div>
      )}

      {items.length < maxFiles && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            addFiles(e.dataTransfer.files);
          }}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition ${
            dragActive
              ? 'border-primary-500 bg-primary-50'
              : 'border-neutral-300 bg-neutral-50 hover:border-primary-400 hover:bg-neutral-100/70'
          }`}
        >
          <ImagePlus className="mb-2 h-7 w-7 text-primary-600" aria-hidden="true" />
          <p className="text-sm font-medium text-neutral-800">
            Drag & drop photos here, or click to browse
          </p>
          <p className="mt-1 text-xs text-neutral-500">
            EXIF GPS location metadata is automatically stripped on upload.
          </p>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple={maxFiles > 1}
            className="hidden"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-danger-600">
          {error}
        </p>
      )}

      {items.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {items.map((item, idx) => (
            <div
              key={item.id || item.storageKey || idx}
              className="flex flex-col gap-2 rounded-xl border border-neutral-200 bg-white p-3"
            >
              <div className="relative h-36 w-full overflow-hidden rounded-lg bg-neutral-100">
                <img
                  src={item.previewUrl || item.thumbUrl || item.url}
                  alt={item.alt || `Upload preview ${idx + 1}`}
                  className="h-full w-full object-cover"
                />
                <div className="absolute top-2 right-2 flex items-center gap-1">
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => move(idx, -1)}
                      aria-label="Move photo earlier"
                      className="rounded-md bg-white/90 p-1 text-neutral-700 shadow hover:bg-white"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {idx < items.length - 1 && (
                    <button
                      type="button"
                      onClick={() => move(idx, 1)}
                      aria-label="Move photo later"
                      className="rounded-md bg-white/90 p-1 text-neutral-700 shadow hover:bg-white"
                    >
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => removeAt(idx)}
                    aria-label="Remove photo"
                    className="rounded-md bg-white/90 p-1 text-danger-600 shadow hover:bg-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
              <Input
                aria-label={`Alt text for photo ${idx + 1}`}
                placeholder="Optional description for screen readers (max 140 chars)"
                value={item.alt || ''}
                maxLength={140}
                onChange={(e) => updateAlt(idx, e.target.value)}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
