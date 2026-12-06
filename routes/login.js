import express from 'express';
import passport from 'passport';
import { Strategy as LocalStrategy } from 'passport-local';
import { createClient } from '@supabase/supabase-js';
import rateLimit from 'express-rate-limit';

const router = express.Router();
const PROFILE_SELECT = 'id, email, username, is_first_time_user';

const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  }
);

const sanitizeUser = (user = {}) => ({
  id: user.id,
  email: user.email ?? null,
  username: user.username ?? null,
  isFirstTimeUser: Boolean(user.isFirstTimeUser ?? user.is_first_time_user),
});

const normalizeAuthAccountType = (authUser = {}) => {
  const raw = authUser?.user_metadata?.account_type || authUser?.app_metadata?.account_type || '';
  const normalized = String(raw || '').trim().toLowerCase();
  return normalized || null;
};

const isEntityAuthAccount = (authUser = {}) => normalizeAuthAccountType(authUser) === 'entity';

const findEntityProfileForAuthUser = async (authUserId) => {
  if (!authUserId) return null;
  const { data, error } = await supabaseAdmin
    .schema('tourism_entities')
    .from('entity_profiles')
    .select('id')
    .eq('auth_user_id', authUserId)
    .maybeSingle();

  if (error) {
    console.warn('[auth] Entity profile lookup warning:', error.message);
    return null;
  }

  return data || null;
};

const buildUserFromProfile = (profile = {}, session = null, fallbackEmail = null) => ({
  id: profile.id,
  email: profile.email ?? fallbackEmail ?? null,
  username: profile.username ?? null,
  isFirstTimeUser: profile.is_first_time_user ?? false,
  accessToken: session?.access_token ?? null,
  refreshToken: session?.refresh_token ?? null,
});

const getBearerToken = (req) => {
  const header = req.headers.authorization || req.headers.Authorization;
  if (!header || typeof header !== 'string') return null;
  return header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : null;
};

const resolveUserFromAccessToken = async (accessToken) => {
  if (!accessToken) return null;

  const {
    data: { user: authUser },
    error: authError,
  } = await supabaseAdmin.auth.getUser(accessToken);

  if (authError || !authUser) return null;
  if (isEntityAuthAccount(authUser)) {
    return { __rejectedAccountType: 'entity' };
  }

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select(PROFILE_SELECT)
    .eq('id', authUser.id)
    .maybeSingle();

  if (profile) {
    return sanitizeUser(profile);
  }

  const linkedEntityProfile = await findEntityProfileForAuthUser(authUser.id);
  if (linkedEntityProfile?.id) {
    return { __rejectedAccountType: 'entity' };
  }

  return sanitizeUser({
    id: authUser.id,
    email: authUser.email ?? null,
    username: authUser.user_metadata?.username ?? authUser.email?.split('@')[0] ?? null,
    is_first_time_user: false,
  });
};

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Too many login attempts, please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({ error: 'Too many login attempts, please try again later.' });
  },
});

router.use(
  express.json({
    limit: '10kb',
    verify: (req, res, buf, encoding) => {
      if (!buf?.length) return;
      try {
        JSON.parse(buf.toString(encoding || 'utf8'));
      } catch {
        const error = new Error('Invalid JSON payload');
        error.status = 400;
        throw error;
      }
    },
  })
);

passport.use(
  'local',
  new LocalStrategy(
    {
      usernameField: 'email',
      passwordField: 'password',
      passReqToCallback: false,
    },
    async (email, password, done) => {
      try {
        const normalizedEmail = String(email ?? '').trim().toLowerCase();
        if (!normalizedEmail || typeof password !== 'string') {
          return done(null, false, { message: 'Email and password are required' });
        }

        console.log('[auth] Login attempt for:', `${normalizedEmail.slice(0, 3)}...`);

        const { data: authData, error: authError } = await supabaseAdmin.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });

        if (authError || !authData?.user) {
          console.log('[auth] Login failed:', authError?.message || 'No user returned');
          return done(null, false, { message: 'Invalid email or password' });
        }

        if (isEntityAuthAccount(authData.user)) {
          return done(null, false, {
            message: 'This account belongs to the entities portal. Please use the entity login.',
          });
        }

        const { data: profileData, error: profileError } = await supabaseAdmin
          .from('profiles')
          .select(PROFILE_SELECT)
          .eq('id', authData.user.id)
          .single();

        if (profileError || !profileData) {
          const linkedEntityProfile = await findEntityProfileForAuthUser(authData.user.id);
          if (linkedEntityProfile?.id) {
            return done(null, false, {
              message: 'This account belongs to the entities portal. Please use the entity login.',
            });
          }
          console.error('[auth] Profile lookup failed:', profileError?.message || 'Profile missing');
          return done(null, false, { message: 'Authentication failed' });
        }

        const user = buildUserFromProfile(profileData, authData.session, authData.user.email);
        return done(null, user);
      } catch (err) {
        console.error('[auth] Strategy error:', err);
        return done(err);
      }
    }
  )
);

passport.serializeUser((user, done) => {
  done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
  try {
    const { data: profile, error } = await supabaseAdmin
      .from('profiles')
      .select(PROFILE_SELECT)
      .eq('id', id)
      .single();

    if (error || !profile) {
      return done(new Error('User profile not found during session restore'));
    }

    return done(null, sanitizeUser(profile));
  } catch (err) {
    return done(err);
  }
});

router.post('/login', loginLimiter, (req, res, next) => {
  passport.authenticate('local', (err, user, info) => {
    if (err) {
      console.error('[auth] Passport authentication error:', err);
      return res.status(500).json({
        error: 'Internal server error',
        message: 'Authentication process failed',
      });
    }

    if (!user) {
      return res.status(401).json({
        error: 'Authentication failed',
        message: info?.message || 'Invalid email or password',
      });
    }

    const responsePayload = {
      success: true,
      user: sanitizeUser(user),
      session: {
        access_token: user.accessToken,
        refresh_token: user.refreshToken,
      },
      sessionCreated: true,
      message: 'Login successful',
    };

    req.login(user, (loginErr) => {
      if (loginErr) {
        console.error('[auth] Session creation error, using token fallback:', loginErr);
        return res.status(200).json({
          ...responsePayload,
          sessionCreated: false,
          message: 'Login successful. Falling back to bearer-token authentication.',
        });
      }

      return res.status(200).json(responsePayload);
    });
  })(req, res, next);
});

router.post('/logout', (req, res) => {
  req.logout((logoutErr) => {
    if (logoutErr) return res.status(500).json({ error: 'Logout failed' });

    if (!req.session) {
      res.clearCookie('sid');
      return res.json({ success: true, message: 'Logged out successfully' });
    }

    return req.session.destroy((sessionErr) => {
      if (sessionErr) return res.status(500).json({ error: 'Session cleanup failed' });
      res.clearCookie('sid');
      return res.json({ success: true, message: 'Logged out successfully' });
    });
  });
});

export const isAuthenticated = async (req, res, next) => {
  try {
    if (typeof req.isAuthenticated === 'function' && req.isAuthenticated()) {
      if (req.user?.id) {
        const { data: authUserData, error: authUserError } = await supabaseAdmin.auth.admin.getUserById(req.user.id);
        if (!authUserError && authUserData?.user && isEntityAuthAccount(authUserData.user)) {
          return res.status(403).json({
            error: 'Forbidden',
            message: 'Entity accounts cannot access the regular user app. Please use the entity portal.',
          });
        }
      }
      return next();
    }

    const accessToken = getBearerToken(req);
    if (!accessToken) {
      return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required' });
    }

    const tokenUser = await resolveUserFromAccessToken(accessToken);
    if (tokenUser?.__rejectedAccountType === 'entity') {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Entity accounts cannot access the regular user app. Please use the entity portal.',
      });
    }
    if (!tokenUser) {
      return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required' });
    }

    req.user = tokenUser;
    return next();
  } catch (err) {
    console.error('[auth] Bearer authentication error:', err);
    return res.status(500).json({
      error: 'Internal server error',
      message: 'Authentication lookup failed',
    });
  }
};

router.get('/me', isAuthenticated, (req, res) => {
  res.json({
    user: sanitizeUser(req.user),
  });
});

export default router;
