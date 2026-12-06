import express from 'express';
import { createClient } from '@supabase/supabase-js';
import rateLimit from 'express-rate-limit';
import csurf from 'csurf';
import multer from 'multer';
import { isAuthenticated } from './login.js';

const router = express.Router();

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

const upload = multer({
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
      return;
    }

    cb(new Error('Only JPG and PNG images are allowed'));
  },
});

function runAvatarUpload(req, res) {
  return new Promise((resolve) => {
    upload.single('file')(req, res, (err) => {
      if (!err) {
        resolve(null);
        return;
      }

      if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        resolve(res.status(400).json({ error: 'Image must be 5MB or smaller' }));
        return;
      }

      resolve(res.status(400).json({ error: err.message || 'Invalid avatar upload' }));
    });
  });
}

const profileLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  message: { error: 'Too many requests' },
});

const csrfProtection = csurf({
  cookie: { httpOnly: false, secure: false, sameSite: 'lax' },
});

router.get(
  '/profile',
  isAuthenticated,
  profileLimiter,
  csrfProtection,
  async (req, res) => {
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('id, email, username, avatar_url')
        .eq('id', req.user.id)
        .maybeSingle();

      if (error) {
        throw error;
      }

      const name =
        profile?.username ||
        req.user?.username ||
        req.user?.email?.split('@')?.[0] ||
        'User';
      const email = profile?.email || req.user?.email || '';
      const initials = name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part.charAt(0).toUpperCase())
        .join('') || 'U';

      res.json({
        id: profile?.id || req.user?.id,
        name,
        email,
        initials,
        avatarUrl: profile?.avatar_url || null,
      });
    } catch (err) {
      console.error('Profile fetch error:', err);
      res.status(500).json({ error: 'Server error' });
    }
  }
);

router.post(
  '/profile/avatar',
  isAuthenticated,
  profileLimiter,
  csrfProtection,
  async (req, res) => {
    try {
      const uploadResponse = await runAvatarUpload(req, res);
      if (uploadResponse) return;

      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const file = req.file;
      const ext =
        file.originalname.includes('.')
          ? file.originalname.split('.').pop().toLowerCase()
          : file.mimetype === 'image/png'
            ? 'png'
            : 'jpg';
      const fileName = `${req.user.id}_${Date.now()}.${ext}`;
      const filePath = `${req.user.id}/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
        });

      if (uploadError) {
        console.error('Supabase upload error:', uploadError);
        return res.status(500).json({ error: 'Failed to upload image' });
      }

      const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const avatarUrl = data.publicUrl;

      const { error: dbError } = await supabase
        .from('profiles')
        .update({ avatar_url: avatarUrl })
        .eq('id', req.user.id);

      if (dbError) {
        console.error('DB update error:', dbError);
        return res.status(500).json({ error: 'Failed to save avatar' });
      }

      res.json({ avatarUrl });
    } catch (err) {
      console.error('Avatar upload error:', err);
      res.status(500).json({ error: err.message || 'Upload failed' });
    }
  }
);

export default router;
