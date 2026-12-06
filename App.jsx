import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { TourProvider } from '@reactour/tour';
import { AuthProvider } from './AuthContext';
import Signup1 from './SignUp1.jsx';
import BajeTour from './BajeTour.jsx';
import Login from './Login.jsx';
import EntitiesLogin from './EntitiesLogin.jsx';
import ApproverLogin from './ApproverLogin.jsx';
import EntitiesSignUp from './EntitiesSignUp.jsx';
import Home from './Home.jsx';
import Dashboard from './Dashboard.jsx';
import HelpPage from './FAQ.jsx';
import Packages from './Packages.jsx';
import Profile from './Profile.jsx';
import ReportIssue from './ReportIssue.jsx';
import SavedChat from './SavedChat.jsx';
import Settings from './Settings.jsx';
import Workbench from './Workbench.jsx';
import Notifications from './Notifications.jsx';
import Onboarding from './Onboarding.jsx';
import Paywall from './PaymentWall.jsx';
import ForgotPassword from './ForgotPassword.jsx';
import ResetPassword from './ResetPassword.jsx';
import Loadscreen from './Loadscreen.jsx';
import ChatBarTourism from './ChatBarTourism.jsx';
import TouristDashboard from './TourismDashboard';
import EntitiesPortal from './EntitiesPortal.jsx';
import EntitiesSettings from './EntitiesSettings.jsx';
import WhatsappPopUp from './WhatsappPopup';
import ApproverPortal from './ApprovalPortal';
import GlobalI18nDomTranslator from './GlobalI18nDomTranslator';
import { useTheme } from './ThemeContext.jsx';
import BillsAgent from './BillsAgent.jsx';
import VoiceChat from './VoiceChat.jsx';
import OrbAvatar from './OrbAvatar.jsx';
import InstallApp from './InstallApp.jsx';
import { canonicalOrbPath } from './orbRoute.js';

const tourSteps = [
  {
    selector: '.chat-header',
    content: 'This is the chat header where you can see the app title and navigation options.',
  },
  {
    selector: '.hamburger-button',
    content: 'Click here to open the navigation menu.',
  },
  {
    selector: '.barbados-flag',
    content: 'Select a Caribbean country to explore!',
  },
  {
    selector: '.input-section',
    content: 'Type your questions here to interact with the guide.',
  },
];

function OrbRedirect({ to }) {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: to, search, hash }} replace />;
}

function App() {
  const { appearance } = useTheme();
  const orbPath = canonicalOrbPath(window.location.hostname);

  return (
    <AuthProvider>
      <TourProvider
        steps={tourSteps}
        afterOpen={() => console.log('Tour opened at', new Date().toISOString())}
        showSkipButton={false}
      >
        <GlobalI18nDomTranslator />
        <div className={`app-theme-shell theme-${appearance.theme} mode-${appearance.mode}`}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/signup" element={<Signup1 />} />
            <Route path="/login" element={<Login />} />
            <Route path="/entities-login" element={<EntitiesLogin />} />
            <Route path="/approver-login" element={<ApproverLogin />} />
            <Route path="/entities-signup" element={<EntitiesSignUp />} />
            <Route path="/chat" element={orbPath === '/chat' ? <OrbAvatar /> : <OrbRedirect to={orbPath} />} />
            <Route path="/install" element={<InstallApp />} />
            <Route path="/chat-tour" element={<BajeTour />} />
            <Route path="/baje" element={<Navigate to="/chat" replace />} />
            <Route path="/baje-tour" element={<Navigate to="/chat-tour" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/bills" element={<BillsAgent />} />
            <Route path="/help" element={<HelpPage />} />
            <Route path="/packages" element={<Packages />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/report" element={<ReportIssue />} />
            <Route path="/saved-chats" element={<SavedChat />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/workbench" element={<Workbench />} />
            <Route path="/payment-card" element={<Navigate to="/help#contact" replace />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/paywall" element={<Paywall />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/loadscreen" element={<Loadscreen />} />
            <Route path="/chat-bar-tourism" element={<ChatBarTourism />} />
            <Route path="/tourism-dashboard" element={<TouristDashboard />} />
            <Route path="/leisure-dashboard" element={<TouristDashboard />} />
            <Route path="/entities" element={<EntitiesPortal />} />
            <Route path="/entities-settings" element={<EntitiesSettings />} />
            <Route path="/whatsapp-popup" element={<WhatsappPopUp />} />
            <Route path="/approval-portal" element={<ApproverPortal />} />
            <Route path="/speech" element={<Navigate to="/speech.html" replace />} />
            <Route path="/voice-chat" element={<VoiceChat />} />
            <Route path="/voice-chat.html" element={<VoiceChat />} />
            <Route path="/orb-avatar" element={orbPath === '/orb-avatar' ? <OrbAvatar /> : <OrbRedirect to={orbPath} />} />
            <Route path="*" element={<div>Page Not Found</div>} />
          </Routes>
        </div>
      </TourProvider>
    </AuthProvider>
  );
}

export default App;
