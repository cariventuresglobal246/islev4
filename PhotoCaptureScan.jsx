import { useEffect, useRef, useState } from 'react';
import { extractCardNumber } from './photoScanModel';
import './photoScan.css';
import { Camera, ImagePlus, ScanLine, X } from 'lucide-react';

export default function PhotoCaptureScan({ mode = 'qr', onResult, onCancel, disabled = false, compact = false, resultErrorsHandled = false }) {
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);
  const video = useRef(null);
  const stream = useRef(null);
  const alive = useRef(true);
  const lock = useRef(false);
  const worker = useRef(null);
  const url = useRef('');
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false; worker.current?.terminate().catch(() => {});
      stream.current?.getTracks().forEach((track) => track.stop());
      if (url.current) URL.revokeObjectURL(url.current);
    };
  }, []);
  useEffect(() => { if (cameraOpen && video.current) video.current.srcObject = stream.current; }, [cameraOpen]);
  const closeCamera = () => {
    stream.current?.getTracks().forEach((track) => track.stop()); stream.current = null; setCameraOpen(false);
  };
  const openCamera = async () => {
    setError('');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera is unavailable. Choose a photo instead.');
      const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (!alive.current) { next.getTracks().forEach((track) => track.stop()); return; }
      stream.current?.getTracks().forEach((track) => track.stop()); stream.current = next; setCameraOpen(true);
    } catch (nextError) { setError(nextError.message || 'Allow camera permission, or choose a photo instead.'); }
  };
  const capture = async () => {
    const source = video.current;
    if (!source?.videoWidth || lock.current) { setError('Wait for the camera image to appear.'); return; }
    const canvas = document.createElement('canvas'); canvas.width = source.videoWidth; canvas.height = source.videoHeight;
    canvas.getContext('2d').drawImage(source, 0, 0);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.95));
    if (!blob || !alive.current) return;
    closeCamera(); await processPhoto(blob);
  };
  const processPhoto = async (file) => {
    if (!file || lock.current || disabled) return;
    closeCamera();
    if (!file.type.startsWith('image/') || file.size > 15 * 1024 * 1024) { setError('Choose an image smaller than 15 MB.'); return; }
    lock.current = true; setBusy(true); setError(''); setStatus('Processing photo…');
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = URL.createObjectURL(file); setPreview(url.current);
    let image;
    try {
      // Keep only a scaled image in memory; photographs are never uploaded or saved.
      const source = await createImageBitmap(file);
      const scale = Math.min(1, 2200 / Math.max(source.width, source.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(source.width * scale); canvas.height = Math.round(source.height * scale);
      canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height); source.close();
      let value;
      if (mode === 'qr') {
        const { BarcodeDetector, setZXingModuleOverrides } = await import('barcode-detector/ponyfill');
        setZXingModuleOverrides({ locateFile: (path) => path.endsWith('.wasm') ? '/ocr/zxing_reader.wasm' : path });
        image = await createImageBitmap(canvas);
        const results = await new BarcodeDetector({ formats: ['qr_code'] }).detect(image);
        if (results.length !== 1 || !results[0].rawValue) throw new Error('No single clear QR code found. Retake the photo closer to the code.');
        value = results[0].rawValue;
      } else {
        const { createWorker } = await import('tesseract.js');
        const ocr = await createWorker('eng', 1, {
          workerPath: '/ocr/worker.min.js', workerBlobURL: false, corePath: '/ocr/core', langPath: '/ocr/lang',
          logger: (event) => { if (alive.current) setStatus(`${event.status} ${Math.round((event.progress || 0) * 100)}%`); },
        });
        if (!alive.current) { await ocr.terminate(); return; }
        worker.current = ocr;
        const result = await ocr.recognize(canvas);
        value = extractCardNumber(result.data.text);
      }
      if (!alive.current) return;
      setStatus('Verifying…');
      try { await onResult(value); }
      catch (verificationError) {
        if (!resultErrorsHandled) throw verificationError;
        if (alive.current) setStatus('Photo read. Verification needs attention below.');
        return;
      }
      if (alive.current) setStatus('Photo processed.');
    } catch (nextError) { if (alive.current) setError(nextError?.message || 'Photo processing failed. Retake the photo or use the backup option.'); }
    finally {
      image?.close(); const current = worker.current; worker.current = null; await current?.terminate().catch(() => {});
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  };
  return <section className="photo-scan" aria-label={mode === 'qr' ? 'Challenge QR photo scan' : 'Reward card photo scan'} aria-busy={busy}>
    {!compact && <p>{mode === 'qr' ? 'Photograph the QR code to complete the first pass.' : 'Photograph the ISLE member number on the reward card.'}</p>}
    <div className="photo-scan__frame">
      {cameraOpen ? <video ref={video} autoPlay playsInline muted aria-label="Camera preview" /> : preview ? <img src={preview} alt="Captured photo preview" /> : <span>{compact && <ScanLine size={52} className="approver-scan-target" aria-hidden="true" />}{compact ? 'Position the card number in view' : <>Keep the full {mode === 'qr' ? 'QR code' : 'card number'} clear and in focus.</>}</span>}
      {busy && <div className="photo-scan__line" aria-hidden="true" />}
    </div>
    <div className={compact ? 'photo-scan__actions' : undefined}>
    {cameraOpen ? <><button type="button" disabled={busy || disabled} onClick={capture}>{compact && <Camera size={18} aria-hidden="true" />}{compact ? 'Capture' : 'Capture photo & scan'}</button>
      <button type="button" onClick={closeCamera}>{compact && <X size={18} aria-hidden="true" />}Close camera</button></>
      : <button type="button" disabled={busy || disabled} onClick={openCamera}>{compact && <Camera size={18} aria-hidden="true" />}Open camera</button>}
    <label className="photo-scan__capture">{compact && <ImagePlus size={18} aria-hidden="true" />}{busy ? 'Processing…' : compact ? 'Upload photo' : 'Take photo / choose image'}
      <input className={compact ? 'photo-scan__file-hidden' : undefined} aria-label="Take photo or choose image" type="file" accept="image/*" capture="environment" disabled={busy || disabled} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; processPhoto(file); }} />
    </label>
    </div>
    <p role="status">{status}</p>{error && <p role="alert">{error}</p>}
    {!compact && <small>Photo decoding runs in this browser. Photos are not saved or sent to the server.</small>}
    {onCancel && <button type="button" onClick={onCancel}>Cancel scan</button>}
  </section>;
}
