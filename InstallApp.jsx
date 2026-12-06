import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Download, Globe, Monitor, ShieldCheck, Smartphone } from 'lucide-react';
import isleLogo from './brandAssets';
import { getInstallController, getInstallPlatform, isSamsungInternet } from './pwaInstall';
import './installApp.css';

const guides = {
  ios: { title: 'iPhone & iPad', steps: ['Open isleai.org/install in Safari.', 'Tap Share, then Add to Home Screen (you may need to scroll).', 'Keep Open as Web App enabled if shown, then tap Add.'] },
  android: { title: 'Android', steps: ['Open isleai.org/install in Chrome.', 'Tap Install ISLE above when available, or open the Chrome menu and choose Install app / Add to Home screen.', 'If Android shows a Play Protect warning, cancel the installation and continue in your browser. Do not bypass the warning.'] },
  desktop: { title: 'Windows, Mac & Chromebook', steps: ['Open isleai.org/install in Chrome or Edge.', 'Tap Install ISLE above when available, or use the install icon in the address bar / browser menu.', 'On Safari for Mac, use File → Add to Dock. If your browser does not offer installation, ISLE still works in a normal tab.'] },
};

export default function InstallApp() {
  const installController = getInstallController();
  const [status, setStatus] = useState(() => installController.getSnapshot());
  const [platform, setPlatform] = useState(() => getInstallPlatform());
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const instructionsRef = useRef(null);
  const samsungInternet = isSamsungInternet();
  useEffect(() => installController.subscribe(() => setStatus(installController.getSnapshot())), [installController]);
  const install = async () => {
    if (samsungInternet) { setPlatform('android'); instructionsRef.current?.focus(); return; }
    if (!status.ready) { instructionsRef.current?.focus(); return; }
    setBusy(true); setMessage('');
    try {
      const result = await installController.install();
      setMessage(result === 'accepted' ? 'Installation requested. Follow your browser’s confirmation to finish.' : 'You can install later from your browser menu.');
    } catch { setMessage('The install prompt could not open. Follow the browser instructions below.'); }
    finally { setBusy(false); }
  };
  return <main className="install-page">
    <header className="install-page__nav"><Link to="/chat" className="install-page__brand"><img src={isleLogo} alt="ISLE logo" /><span>ISLE AI</span></Link><Link to="/chat">Open in browser <ArrowRight size={16} aria-hidden="true" /></Link></header>
    <section className="install-page__card" aria-labelledby="install-heading">
      <div className="install-page__art"><img src={isleLogo} alt="" /></div>
      <p className="install-page__eyebrow">YOUR ISLE. ONE TAP AWAY.</p>
      <h1 id="install-heading">Take ISLE with you.</h1>
      <p className="install-page__intro">Add ISLE to your phone, tablet or computer. Open your AI assistant from your home screen, dock or app launcher.</p>
      {samsungInternet && !status.installed && <div className="install-page__warning" role="alert"><ShieldCheck size={20} aria-hidden="true" /><p><strong>Use Chrome to install on this device.</strong> Samsung Internet may trigger an Android Play Protect warning during web-app installation. Do not bypass that warning. Open <span>isleai.org/install</span> in Chrome, or continue using ISLE in your browser.</p></div>}
      <div className="install-page__actions">{status.installed
        ? <Link className="install-page__primary" to="/chat">Open ISLE <ArrowRight size={19} aria-hidden="true" /></Link>
        : <button type="button" className="install-page__primary" disabled={busy} onClick={install} aria-controls="install-instructions"><Download size={19} aria-hidden="true" />{samsungInternet ? 'Chrome install steps' : busy ? 'Opening install prompt…' : status.ready ? 'Install ISLE' : 'How to install'}</button>}
        <Link className="install-page__secondary" to="/chat"><Globe size={18} aria-hidden="true" />Continue in browser</Link>
      </div>
      <p className="install-page__note" role="status">{status.installed ? 'ISLE is already open as an installed app.' : message || 'No app-store download required. Installation options depend on your device and browser.'}</p>
      <section className="install-page__instructions" id="install-instructions" tabIndex={-1} ref={instructionsRef} aria-labelledby="instructions-heading">
        <h2 id="instructions-heading">Install on your device</h2>
        <div className="install-page__devices" role="group" aria-label="Installation device">{Object.entries(guides).map(([id, guide]) => <button key={id} type="button" aria-pressed={platform === id} onClick={() => setPlatform(id)}>{id === 'desktop' ? <Monitor size={17} aria-hidden="true" /> : <Smartphone size={17} aria-hidden="true" />}{id === 'desktop' ? 'Computer' : guide.title}</button>)}</div>
        <h3>{guides[platform].title}</h3><ol>{guides[platform].steps.map((step) => <li key={step}>{step}</li>)}</ol>
      </section>
      <div className="install-page__security"><ShieldCheck size={20} aria-hidden="true" /><p>Chat, bookings, rewards and approvals need an internet connection. Private account and wallet responses are not stored in the offline cache.</p></div>
    </section>
    <footer><Link to="/help#policies">Privacy & policies</Link><span>Made for the Caribbean.</span></footer>
  </main>;
}
