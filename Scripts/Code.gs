/**
 * Email Signature Generator
 * Google Apps Script Backend (Code.gs)
 *
 * SETUP:
 * 1. Paste your Shared Drive "Assets" and "Photos" folder IDs into CONFIG below.
 * 2. Enable the Drive Advanced Service (Services > + > Drive API) for Shared Drive support.
 * 3. Ensure both folders are shared publicly ("Anyone with the link: Viewer")
 *    so email clients can render the icons and uploaded headshots.
 * 4. Run `verifySetup()` once to confirm Drive access and icon matches.
 * 5. Click Deploy > New deployment > Web app.
 */

const CONFIG = {
  // Paste the folder ID from the URL of Shared Drives > AI development > Signature Generator > Assets
  ASSETS_FOLDER_ID: 'ENTER YOUR FOLDER ID HERE',

  // Paste the folder ID from the URL of Shared Drives > AI development > Signature Generator > Photos
  PHOTOS_FOLDER_ID: 'ENTER YOUR FOLDER ID HERE',

  // Photo URL format for email clients:
  // - 'lh3-crop' : Crisp 3x retina square crop (recommended for 112x112 headshots)
  // - 'lh3'      : Crisp 3x retina, preserves aspect ratio without cropping
  // - 'drive-uc' : Legacy Drive export link
  PHOTO_URL_MODE: 'lh3-crop',

  // Exact icon filenames inside the Assets folder
  ICON_FILES: {
    email: 'email_default_49515d.png',
    phone: 'phone_default_49515d.png',
    website: 'website_default_49515d.png',
    facebook: 'facebook_default_49515d.png',
    instagram: 'instagram_default_49515d.png',
    linkedin: 'linkedin_default_49515d.png',
    youtube: 'youtube_default_49515d.png'
  },

  // How long to cache resolved icon URLs (seconds).
  CACHE_SECONDS: 1800,

  // Web app X-Frame-Options ('DEFAULT' or 'ALLOWALL' for iframe embedding).
  X_FRAME_MODE: 'DEFAULT'
};

const CACHE_KEY = 'sig_gen_assets_v3';

/**
 * Serves the Web App UI with resolved Drive icon URLs inlined into the HTML.
 */
function doGet() {
  let initialData = null;
  try {
    initialData = getAppData(false);
  } catch (e) {
    Logger.log('Initial config load failed: %s', e.message);
  }

  const template = HtmlService.createTemplateFromFile('Index');
  template.initialDataJson = initialData ? safeJsonForScriptTag_(initialData) : 'null';

  const output = template
    .evaluate()
    .setTitle('Email Signature Generator')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=5');

  if (CONFIG.X_FRAME_MODE === 'ALLOWALL') {
    output.setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  return output;
}

function safeJsonForScriptTag_(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function buildIconUrl_(fileId) {
  return fileId ? 'https://lh3.googleusercontent.com/d/' + fileId + '=w100' : '';
}

function buildPhotoUrl_(fileId) {
  if (!fileId) return '';
  if (CONFIG.PHOTO_URL_MODE === 'lh3-crop') {
    return 'https://lh3.googleusercontent.com/d/' + fileId + '=s336-c';
  }
  if (CONFIG.PHOTO_URL_MODE === 'lh3') {
    return 'https://lh3.googleusercontent.com/d/' + fileId + '=s336';
  }
  return 'https://drive.google.com/uc?export=view&id=' + fileId;
}

/**
 * Loads and caches icon URLs directly from CONFIG.ASSETS_FOLDER_ID.
 */
function getAppData(forceRefresh) {
  const cache = CacheService.getScriptCache();

  if (!forceRefresh) {
    try {
      const cached = cache.get(CACHE_KEY);
      if (cached) return JSON.parse(cached);
    } catch (e) {
      // Fetch fresh if cache read fails
    }
  }

  const warnings = [];
  const resolvedIcons = {};
  let assetsMap = {};
  const assetsFolderId = (CONFIG.ASSETS_FOLDER_ID || '').trim();

  if (!assetsFolderId || assetsFolderId === 'PASTE_ASSETS_FOLDER_ID_HERE') {
    warnings.push('Set CONFIG.ASSETS_FOLDER_ID in Code.gs to load your icons.');
  } else {
    try {
      assetsMap = listFolderImagesMap_(assetsFolderId);
    } catch (err) {
      warnings.push('Could not load Assets folder from Google Drive: ' + err.message);
    }
  }

  Object.keys(CONFIG.ICON_FILES).forEach(function (key) {
    const fileName = CONFIG.ICON_FILES[key];
    const match = findFileInMap_(fileName, assetsMap);
    resolvedIcons[key] = match ? buildIconUrl_(match.id) : '';
    if (!match && Object.keys(assetsMap).length > 0) {
      warnings.push('Missing icon in Assets folder: ' + fileName);
    }
  });

  const payload = {
    ok: true,
    icons: resolvedIcons,
    warnings: warnings
  };

  try {
    if (CONFIG.CACHE_SECONDS > 0 && warnings.length === 0) {
      cache.put(CACHE_KEY, JSON.stringify(payload), CONFIG.CACHE_SECONDS);
    }
  } catch (e) {
    // Ignore cache write errors
  }

  return payload;
}

/**
 * Uploads a cropped profile photo (.jpg) directly to CONFIG.PHOTOS_FOLDER_ID.
 */
function uploadProfilePhoto(croppedJpgDataUrl, nameHint) {
  if (!croppedJpgDataUrl || String(croppedJpgDataUrl).indexOf('data:image/jpeg;base64,') !== 0) {
    throw new Error('Invalid image format. Expected a JPG image.');
  }

  const base64Data = String(croppedJpgDataUrl).split(',')[1] || '';
  if (!base64Data || base64Data.length > 5500000) {
    throw new Error('Image is too large. Please try a smaller photo.');
  }

  const folderId = (CONFIG.PHOTOS_FOLDER_ID || '').trim();
  if (!folderId || folderId === 'PASTE_PHOTOS_FOLDER_ID_HERE') {
    throw new Error('Set CONFIG.PHOTOS_FOLDER_ID in Code.gs to enable photo uploads.');
  }

  const slug =
    String(nameHint || '')
      .trim()
      .replace(/[^A-Za-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'signature_photo';

  const fileName = slug + '_' + Date.now() + '.jpg';
  const fileId = uploadBlobToFolder_(folderId, fileName, 'image/jpeg', base64Data);
  if (!fileId) {
    throw new Error('Upload failed — Google Drive did not return a file ID.');
  }

  return {
    ok: true,
    fileName: fileName,
    photoUrl: buildPhotoUrl_(fileId)
  };
}

/* ==========================================================================
 * DRIVE HELPERS (Supports Shared Drives via Drive API v2 / v3)
 * ========================================================================== */

function hasDriveApi_() {
  return typeof Drive !== 'undefined' && Drive && Drive.Files;
}

function isDriveV3_() {
  return !!(
    hasDriveApi_() &&
    Drive.Permissions &&
    typeof Drive.Permissions.create === 'function'
  );
}

function listFolderImagesMap_(folderId) {
  const files = hasDriveApi_()
    ? listImagesApi_(folderId)
    : listImagesDriveApp_(folderId);

  const map = {};
  files.forEach(function (file) {
    const lowerName = file.name.trim().toLowerCase();
    map[lowerName] = file;
    const base = stripExtension_(lowerName);
    if (base && !map['base:' + base]) {
      map['base:' + base] = file;
    }
  });
  return map;
}

function listImagesApi_(folderId) {
  const v3 = isDriveV3_();
  const files = [];
  let pageToken = null;
  const q = "'" + folderId + "' in parents and trashed = false and mimeType contains 'image/'";

  do {
    const params = v3
      ? {
          q: q,
          corpora: 'allDrives',
          includeItemsFromAllDrives: true,
          supportsAllDrives: true,
          pageSize: 200,
          pageToken: pageToken || undefined,
          fields: 'nextPageToken, files(id, name, mimeType)'
        }
      : {
          q: q,
          corpora: 'allDrives',
          includeItemsFromAllDrives: true,
          supportsAllDrives: true,
          maxResults: 200,
          pageToken: pageToken || undefined
        };

    const resp = Drive.Files.list(params);
    const batch = resp.files || resp.items || [];

    batch.forEach(function (f) {
      files.push({
        id: f.id,
        name: f.name || f.title || '',
        mimeType: f.mimeType || ''
      });
    });

    pageToken = resp.nextPageToken;
  } while (pageToken);

  return files;
}

function listImagesDriveApp_(folderId) {
  const folder = DriveApp.getFolderById(folderId);
  const iter = folder.getFiles();
  const files = [];
  while (iter.hasNext()) {
    const file = iter.next();
    const mime = file.getMimeType() || '';
    if (mime.indexOf('image/') === 0) {
      files.push({ id: file.getId(), name: file.getName(), mimeType: mime });
    }
  }
  return files;
}

function findFileInMap_(fileName, map) {
  if (!fileName || !map) return null;
  const key = fileName.trim().toLowerCase();
  if (map[key]) return map[key];
  const base = stripExtension_(key);
  return base && map['base:' + base] ? map['base:' + base] : null;
}

function stripExtension_(filename) {
  const dot = filename.lastIndexOf('.');
  return dot > 0 ? filename.substring(0, dot) : filename;
}

function uploadBlobToFolder_(folderId, fileName, mimeType, base64Data) {
  const bytes = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(bytes, mimeType, fileName);

  if (hasDriveApi_() && typeof Drive.Files.insert === 'function') {
    const created = Drive.Files.insert(
      { title: fileName, mimeType: mimeType, parents: [{ id: folderId }] },
      blob,
      { supportsAllDrives: true }
    );
    return created.id;
  }
  if (hasDriveApi_() && typeof Drive.Files.create === 'function') {
    const created = Drive.Files.create(
      { name: fileName, mimeType: mimeType, parents: [folderId] },
      blob,
      { supportsAllDrives: true, fields: 'id' }
    );
    return created.id;
  }
  return DriveApp.getFolderById(folderId).createFile(blob).getId();
}

/* ==========================================================================
 * ADMIN DIAGNOSTICS
 * ========================================================================== */

function verifySetup() {
  Logger.log('=== Email Signature Generator — Drive Check ===');

  const assetsId = (CONFIG.ASSETS_FOLDER_ID || '').trim();
  if (!assetsId || assetsId === 'PASTE_ASSETS_FOLDER_ID_HERE') {
    Logger.log('ASSETS ERROR: CONFIG.ASSETS_FOLDER_ID is not set.');
  } else {
    const assetsMap = listFolderImagesMap_(assetsId);
    Object.keys(CONFIG.ICON_FILES).forEach(function (key) {
      const wanted = CONFIG.ICON_FILES[key];
      const match = findFileInMap_(wanted, assetsMap);
      Logger.log('[%s] %s -> %s', match ? 'OK' : 'MISSING', key, wanted);
    });
  }

  const photosId = (CONFIG.PHOTOS_FOLDER_ID || '').trim();
  if (!photosId || photosId === 'PASTE_PHOTOS_FOLDER_ID_HERE') {
    Logger.log('PHOTOS ERROR: CONFIG.PHOTOS_FOLDER_ID is not set.');
  } else {
    const photosMap = listFolderImagesMap_(photosId);
    Logger.log('[OK] Photos folder accessible (%s existing images).', Object.keys(photosMap).length / 2);
  }
}

function clearCache() {
  CacheService.getScriptCache().remove(CACHE_KEY);
  Logger.log('Cache cleared.');
}
