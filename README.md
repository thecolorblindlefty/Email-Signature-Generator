# Easy Email Signature Generator (Runs on your Google Account, no terminal required)

A standalone, zero-database web app for building clean, responsive HTML email signatures. Hosted entirely on Google Apps Script and Google Drive, it lets users enter their own details, crop a profile photo, customize their accent color, and copy formatted HTML tailored for Gmail, Apple Mail (macOS & iOS), and Outlook.

## How It Works

* **Dynamic Field Compiler:** Users enter any combination of name, job title, organization, email, phone, website, and social links (Facebook, Instagram, LinkedIn, YouTube). Blank fields and empty sections are omitted automatically so no empty lines, orphan icons, or extra divider borders appear.
* **Client-Specific HTML Output:** Generates inline-styled HTML tables compiled specifically for standard clients (Gmail, modern Outlook, macOS Mail), iOS Mail, and Outlook Classic (Microsoft Word/MSO spacing fixes).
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

### 2. Copy In the Icon Assets
Download the 7 PNG icon files included in this repository (From the `Assets` folder) and upload them directly into your Google Drive **`Assets`** folder, keeping their original filenames intact:
* `email_default_49515d.png`
* `phone_default_49515d.png`
* `website_default_49515d.png`
* `facebook_default_49515d.png`
* `instagram_default_49515d.png`
* `linkedin_default_49515d.png`
* `youtube_default_49515d.png`

### 3. Make Both Folders Public & Copy Their Folder IDs
Email clients load signature images over public HTTPS requests and cannot authenticate into private Drive folders.
1. Right-click your **`Assets`** folder in Google Drive > **Share** > **Share**.
2. Under **General access**, change access to **Anyone with the link** (`Viewer`).
3. Repeat the same sharing setting for your **`Photos`** folder.
4. Open each folder in your browser and copy its **Folder ID** from the end of the URL (`https://drive.google.com/drive/folders/<YOUR_FOLDER_ID>`).

### 4. Enable & Paste `appsscript.json`
1. In the Apps Script editor, click **Project Settings** (the gear icon on the left sidebar).
2. Check **Show "appsscript.json" manifest file in editor**.
3. Return to the **Editor** (`< >` icon), open **`appsscript.json`**, and replace its contents by pasting in the `appsscript.json` file provided in this repository.

### 5. Copy In the Code & Add Folder IDs
1. Open **`Code.gs`**, replace its contents with the `Code.gs` file from this repository, and paste your two Drive folder IDs into `CONFIG`:
   * `ASSETS_FOLDER_ID`: your `Assets` folder ID
   * `PHOTOS_FOLDER_ID`: your `Photos` folder ID
2. Click the **`+`** button next to **Files** > select **HTML** > name it **`Index`** (Apps Script appends `.html` automatically), and paste in the `Index.html` file from this repository.
3. Click **Save** (`Ctrl + S` / `Cmd + S`).
4. *(Optional verification)* Select `verifySetup` from the toolbar function dropdown, click **Run**, approve the Google Drive permissions prompt, and check the **Execution log** to confirm `[OK]` appears for all 7 icons and the `Photos` folder.

### 6. Create the Web App Deployment
1. Click **Deploy** > **New deployment** in the top-right corner.
2. Click the gear icon next to **Select type** and choose **Web app**.
3. Configure the deployment settings:
   * **Description:** `Initial release` (or version notes)
   * **Execute as:** **Me** *(allows the app to read icons and upload cropped headshots to your Drive folders without requiring end users to have edit access to those folders)*
   * **Who has access:** **Anyone with Google Account** *(Recommended — requires users to be signed into a Google account, which helps prevent anonymous bot uploads to your `Photos` folder while still allowing users outside a single Workspace domain to access the generator. For strictly internal teams, you can choose **Anyone within [Your Organization]** instead).*
4. Click **Deploy**, complete the authorization prompt if asked, and copy the **Web app URL** (`/exec`) to share.

> **Updating Later:** Whenever you edit `Code.gs`, `Index.html`, or `appsscript.json`, save your changes and go to **Deploy** > **Manage deployments** > **Edit (pencil icon)** > **Version: New version** > **Deploy** so your live `/exec` URL serves the latest version.
>
> **Tip for Customizing:** If you want to change the style or layout, just paste all the code into any AI agent and tell it what you want changed.
