# Email Signature Generator (Google Apps Script)

A standalone, zero-database web app for building clean, responsive HTML email signatures. Hosted entirely on Google Apps Script and Google Drive, it lets users enter their own details, crop a profile photo, customize their accent color, and copy formatted HTML tailored for Gmail, Apple Mail (macOS & iOS), and Outlook.

## How It Works

* **Dynamic Field Compiler:** Users enter any combination of name, job title, organization, email, phone, website, and social links (Facebook, Instagram, LinkedIn, YouTube). Any blank field or empty section is omitted automatically so no empty lines, orphan icons, or extra divider borders appear.
* **Client-Specific HTML Output:** Generates inline-styled HTML tables compiled specifically for standard clients (Gmail, modern Outlook, macOS Mail), iOS Mail, and Outlook Classic (Microsoft Word/MSO rendering fixes).
* **Interactive Headshot Cropper:** Users select an image in the browser, pan and zoom inside a circular viewport, and upload a crisp `336x336` retina JPEG directly to a Google Drive folder for reliable email rendering.
* **Accent Color & Local Auto-Save:** Includes a live hex/swatch color picker for divider lines and website links, plus automatic `localStorage` persistence so entered details survive page refreshes until cleared.
* **Fast Drive Asset Caching:** Contact and social PNG icons are served from Google Drive and cached via Apps Script `CacheService` for fast page loads.

---

## Deployment Guide

### 1. Create Google Drive Folders & Apps Script File
1. In Google Drive (or a Shared Drive), create a project folder (e.g., `Signature Generator`).
2. Inside that folder, create two subfolders:
   * `Assets` (stores the contact and social PNG icons)
   * `Photos` (stores user-uploaded cropped headshots)
3. Create a new Google Apps Script project inside your project folder (**New** > **More** > **Google Apps Script**).

### 2. Upload Signature Icons
Upload your `15x15` / `25x25` (or higher-res square) PNG icon files into the **`Assets`** folder using these exact filenames (or update `CONFIG.ICON_FILES` in `Code.gs` to match your own filenames):
* `email_default_49515d.png`
* `phone_default_49515d.png`
* `website_default_49515d.png`
* `facebook_default_49515d.png`
* `instagram_default_49515d.png`
* `linkedin_default_49515d.png`
* `youtube_default_49515d.png`

### 3. Make Both Folders Publicly Viewable
Email clients load signature images over standard public HTTPS requests and cannot authenticate into private Drive folders.
1. Right-click the **`Assets`** folder > **Share** > **Share**.
2. Under **General access**, change restricted access to **Anyone with the link** (`Viewer`).
3. Repeat the exact same sharing setting for the **`Photos`** folder.
4. Open each folder in your browser and copy its **Folder ID** from the URL (`https://drive.google.com/drive/folders/<FOLDER_ID>`).

### 4. Enable `appsscript.json` & Drive API
1. In the Apps Script editor, click **Project Settings** (the gear icon on the left sidebar).
2. Check **Show "appsscript.json" manifest file in editor**.
3. Return to the **Editor** (`< >` icon):
   * Either click **Services (+)** > select **Drive API** > click **Add**, **or** paste the manifest below directly into `appsscript.json` (which enables the Drive Advanced Service and required scopes automatically):

```json
{
  "timeZone": "America/Los_Angeles",
  "dependencies": {
    "enabledAdvancedServices": [
      {
        "userSymbol": "Drive",
        "version": "v3",
        "serviceId": "drive"
      }
    ]
  },
  "exceptionLogging": "STACKDRIVER",
  "runtimeVersion": "V8",
  "webapp": {
    "executeAs": "USER_DEPLOYING",
    "access": "ANYONE"
  }
}
