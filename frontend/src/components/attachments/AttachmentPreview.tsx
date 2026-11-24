'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Download, File, X } from 'lucide-react';

export interface PreviewAttachment {
  filename: string;
  content: Blob;
  contentType?: string | null;
}

const previewTypes: Record<string, string> = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  bmp: 'image/bmp',
  txt: 'text/plain',
  csv: 'text/plain',
  md: 'text/plain',
  json: 'text/plain',
};
const supportedTypes = new Set(Object.values(previewTypes));

function getPreviewType(filename: string, contentType?: string | null): string | undefined {
  const extension = filename.includes('.') ? filename.split('.').pop()?.toLowerCase() : undefined;
  if (extension && Object.hasOwn(previewTypes, extension)) return previewTypes[extension];
  if (contentType && supportedTypes.has(contentType)) return contentType;
  return undefined;
}

export function AttachmentPreview({ attachment, onClose }: {
  attachment: PreviewAttachment;
  onClose: () => void;
}) {
  const { filename, content, contentType } = attachment;
  const previewType = getPreviewType(filename, contentType);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [url, setUrl] = useState('');
  const [text, setText] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previouslyFocused = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (previouslyFocused instanceof HTMLElement && previouslyFocused.isConnected) {
        previouslyFocused.focus();
      }
    };
  }, []);

  useEffect(() => {
    const objectUrl = URL.createObjectURL(content.slice(0, content.size, previewType ?? 'application/octet-stream'));
    let active = true;
    setUrl(objectUrl);

    if (previewType === 'text/plain') {
      content.text().then(
        (value) => { if (active) setText(value); },
        () => { if (active) setPreviewFailed(true); }
      );
    }

    return () => {
      active = false;
      URL.revokeObjectURL(objectUrl);
    };
  }, [content, previewType]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-3xl overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl backdrop:bg-zinc-900/40"
    >
      <div className="flex items-center gap-3 border-b border-zinc-100 px-4 py-3 sm:px-5">
        <h2 id={titleId} title={filename} className="min-w-0 flex-1 truncate text-sm font-semibold text-zinc-950">
          {filename}
        </h2>
        {url && (
          <a href={url} download={filename} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">
            <Download aria-hidden="true" className="h-3.5 w-3.5" />
            Download
          </a>
        )}
        <button type="button" aria-label="Close attachment preview" onClick={onClose} className="rounded-full p-1.5 text-zinc-600 hover:bg-zinc-100">
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      </div>
      <div className="max-h-[70vh] overflow-auto bg-zinc-50">
        {previewType === 'application/pdf' && url && (
          <iframe src={url} title={filename} className="block h-[65vh] w-full bg-white" />
        )}
        {previewType?.startsWith('image/') && url && !previewFailed && (
          <img src={url} alt={filename} onError={() => setPreviewFailed(true)} className="mx-auto block max-h-[65vh] max-w-full object-contain p-3" />
        )}
        {previewType === 'text/plain' && text !== null && (
          <pre className="whitespace-pre-wrap break-words p-5 font-mono text-sm text-zinc-800">{text}</pre>
        )}
        {(!previewType || previewFailed) && (
          <div className="flex flex-col items-center gap-2 px-4 py-12 text-center text-sm text-zinc-600">
            <File aria-hidden="true" className="h-7 w-7 text-zinc-400" />
            <p>Download this file to open it in another app.</p>
          </div>
        )}
      </div>
    </dialog>
  );
}
