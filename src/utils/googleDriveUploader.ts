const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
const MULTIPART_MAX_BYTES = 3.5 * 1024 * 1024;
const MAX_TRANSIENT_RETRIES = 4;

export class DriveAuthExpiredError extends Error {
  public readonly reason: string;
  constructor(
    message = 'انتهت صلاحية جلسة Google Drive أو لم يتم منح الإذن المطلوب. يرجى إعادة تسجيل الدخول بحساب المالك والموافقة على صلاحية Google Drive.',
    reason = 'authError'
  ) {
    super(message);
    this.name = 'DriveAuthExpiredError';
    this.reason = reason;
  }
}

export interface DriveFolderRef {
  id: string;
  name: string;
  webViewLink: string;
  created: boolean;
}

export interface DriveFileSummary {
  id: string;
  name: string;
  mimeType: string;
  webViewLink?: string;
}

export interface DriveUploadResult {
  id: string;
  name: string;
  webViewLink?: string;
  updated: boolean;
}

interface ParsedDriveError {
  status: number;
  reason: string;
  message: string;
}

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function parseDriveErrorDetails(res: Response): Promise<ParsedDriveError> {
  let rawText = '';
  try {
    rawText = await res.text();
  } catch {
    rawText = '';
  }

  try {
    const json = JSON.parse(rawText) as {
      error?: {
        message?: string;
        status?: string;
        errors?: Array<{ reason?: string; message?: string }>;
      };
    };
    const reason =
      json?.error?.errors?.[0]?.reason || json?.error?.status || '';
    const message =
      json?.error?.errors?.[0]?.message ||
      json?.error?.message ||
      `Google Drive HTTP ${res.status}`;
    return { status: res.status, reason, message };
  } catch {
    return {
      status: res.status,
      reason: '',
      message: rawText.trim().slice(0, 180) || `Google Drive HTTP ${res.status}`,
    };
  }
}

function isTransientDriveError(status: number, reason: string): boolean {
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  if (
    status === 403 &&
    (reason === 'rateLimitExceeded' ||
      reason === 'userRateLimitExceeded' ||
      reason === 'sharingRateLimitExceeded' ||
      reason === 'backendError')
  ) {
    return true;
  }
  return false;
}

function buildAuthErrorFromDriveResponse(err: ParsedDriveError): DriveAuthExpiredError {
  if (err.reason === 'insufficientPermissions' || err.reason === 'insufficientScope') {
    return new DriveAuthExpiredError(
      'صلاحية Google Drive غير مفعّلة في هذا الدخول. أعد تسجيل الدخول وضع علامة صح ✓ أمام إذن Google Drive داخل نافذة جوجل.',
      err.reason
    );
  }
  if (err.reason === 'accessNotConfigured') {
    return new DriveAuthExpiredError(
      `واجهة Google Drive API غير مفعّلة في مشروع Google Cloud (${err.message}).`,
      err.reason
    );
  }
  return new DriveAuthExpiredError(
    `انتهت صلاحية جلسة Google Drive أو رُفض الإذن (HTTP ${err.status}${err.reason ? ` - ${err.reason}` : ''}). يرجى إعادة تسجيل الدخول بحساب المالك.`,
    err.reason || `http_${err.status}`
  );
}

function isAuthFailure(status: number, reason: string): boolean {
  if (status === 401) return true;
  if (status !== 403) return false;
  if (
    isTransientDriveError(status, reason) ||
    reason === 'storageQuotaExceeded' ||
    reason === 'appNotAuthorizedToFile' ||
    reason === 'insufficientFilePermissions' ||
    reason === 'cannotModifyInheritedPermissions'
  ) {
    return false;
  }
  return true;
}

async function fetchDriveWithRetry(
  url: string,
  init: RequestInit,
  contextLabel: string
): Promise<Response> {
  let lastNetworkErr: unknown = null;

  for (let attempt = 0; attempt <= MAX_TRANSIENT_RETRIES; attempt++) {
    try {
      const res = await fetch(url, init);
      if (res.ok) return res;

      const err = await parseDriveErrorDetails(res);

      if (isTransientDriveError(err.status, err.reason) && attempt < MAX_TRANSIENT_RETRIES) {
        const delay = 900 * Math.pow(2, attempt) + Math.floor(Math.random() * 350);
        await sleepMs(delay);
        continue;
      }

      if (isAuthFailure(err.status, err.reason)) {
        throw buildAuthErrorFromDriveResponse(err);
      }

      const wrapped = new Error(
        `${contextLabel}: ${err.message}${err.reason ? ` (${err.reason})` : ` (HTTP ${err.status})`}`
      ) as Error & { driveStatus?: number; driveReason?: string };
      wrapped.driveStatus = err.status;
      wrapped.driveReason = err.reason;
      throw wrapped;
    } catch (err) {
      if (err instanceof DriveAuthExpiredError) {
        throw err;
      }
      if (err instanceof Error && 'driveStatus' in err) {
        throw err;
      }
      lastNetworkErr = err;
      if (attempt < MAX_TRANSIENT_RETRIES) {
        const delay = 900 * Math.pow(2, attempt) + Math.floor(Math.random() * 350);
        await sleepMs(delay);
        continue;
      }
    }
  }

  const msg =
    lastNetworkErr instanceof Error
      ? lastNetworkErr.message
      : 'تعذر الاتصال بخوادم Google Drive';
  throw new Error(`${contextLabel}: ${msg}`);
}

export async function findOrCreateDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<DriveFolderRef> {
  const cleanName = folderName.trim();
  if (!cleanName) {
    throw new Error('اسم المجلد في Google Drive لا يمكن أن يكون فارغاً.');
  }

  const qParts = [
    `name = '${escapeDriveQueryValue(cleanName)}'`,
    `mimeType = 'application/vnd.google-apps.folder'`,
    `trashed = false`,
  ];
  if (parentId) {
    qParts.push(`'${escapeDriveQueryValue(parentId)}' in parents`);
  }

  const searchUrl = `${DRIVE_FILES_API}?q=${encodeURIComponent(
    qParts.join(' and ')
  )}&fields=${encodeURIComponent('files(id,name,webViewLink)')}&spaces=drive&pageSize=10`;

  const searchRes = await fetchDriveWithRetry(
    searchUrl,
    { headers: { Authorization: `Bearer ${accessToken}` } },
    `تعذر البحث عن المجلد (${cleanName})`
  );

  const searchData = (await searchRes.json()) as {
    files?: Array<{ id: string; name: string; webViewLink?: string }>;
  };

  if (searchData.files && searchData.files.length > 0) {
    const existing = searchData.files[0];
    return {
      id: existing.id,
      name: existing.name,
      webViewLink:
        existing.webViewLink || `https://drive.google.com/drive/folders/${existing.id}`,
      created: false,
    };
  }

  const createPayload: { name: string; mimeType: string; parents?: string[] } = {
    name: cleanName,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) {
    createPayload.parents = [parentId];
  }

  const createRes = await fetchDriveWithRetry(
    `${DRIVE_FILES_API}?fields=${encodeURIComponent('id,name,webViewLink')}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(createPayload),
    },
    `تعذر إنشاء المجلد (${cleanName})`
  );

  const created = (await createRes.json()) as {
    id: string;
    name: string;
    webViewLink?: string;
  };

  return {
    id: created.id,
    name: created.name,
    webViewLink:
      created.webViewLink || `https://drive.google.com/drive/folders/${created.id}`,
    created: true,
  };
}

export async function findDriveFolderIfExists(
  accessToken: string,
  folderName: string,
  parentId?: string
): Promise<DriveFolderRef | null> {
  const cleanName = folderName.trim();
  if (!cleanName) return null;

  const qParts = [
    `name = '${escapeDriveQueryValue(cleanName)}'`,
    `mimeType = 'application/vnd.google-apps.folder'`,
    `trashed = false`,
  ];
  if (parentId) {
    qParts.push(`'${escapeDriveQueryValue(parentId)}' in parents`);
  }

  const searchUrl = `${DRIVE_FILES_API}?q=${encodeURIComponent(
    qParts.join(' and ')
  )}&fields=${encodeURIComponent('files(id,name,webViewLink)')}&spaces=drive&pageSize=10`;

  const searchRes = await fetchDriveWithRetry(
    searchUrl,
    { headers: { Authorization: `Bearer ${accessToken}` } },
    `تعذر فحص المجلد (${cleanName})`
  );

  const searchData = (await searchRes.json()) as {
    files?: Array<{ id: string; name: string; webViewLink?: string }>;
  };

  const existing = searchData.files?.[0];
  if (!existing) return null;

  return {
    id: existing.id,
    name: existing.name,
    webViewLink:
      existing.webViewLink || `https://drive.google.com/drive/folders/${existing.id}`,
    created: false,
  };
}

export async function readDriveTextFile(
  accessToken: string,
  fileId: string
): Promise<string | null> {
  try {
    const res = await fetchDriveWithRetry(
      `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      'تعذر قراءة ملف من Google Drive'
    );
    return await res.text();
  } catch (err) {
    if (err instanceof DriveAuthExpiredError) {
      throw err;
    }
    return null;
  }
}

export async function listDriveFilesInFolder(
  accessToken: string,
  folderId: string
): Promise<DriveFileSummary[]> {
  const q = `'${escapeDriveQueryValue(folderId)}' in parents and trashed = false`;
  const allFiles: DriveFileSummary[] = [];
  let pageToken: string | undefined;

  do {
    const url =
      `${DRIVE_FILES_API}?q=${encodeURIComponent(q)}` +
      `&fields=${encodeURIComponent('nextPageToken,files(id,name,mimeType,webViewLink)')}` +
      `&spaces=drive&pageSize=1000` +
      (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '');

    const res = await fetchDriveWithRetry(
      url,
      { headers: { Authorization: `Bearer ${accessToken}` } },
      'تعذر قراءة محتويات المجلد في Google Drive'
    );

    const data = (await res.json()) as {
      nextPageToken?: string;
      files?: DriveFileSummary[];
    };
    if (Array.isArray(data.files)) {
      allFiles.push(...data.files);
    }
    pageToken = data.nextPageToken;
  } while (pageToken);

  return allFiles;
}

const LEGACY_BINARY_ARTIFACT_RE = /\.(exe|apk|bat|msi|cmd|vbs)$/i;
const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';

export async function trashDriveFile(
  accessToken: string,
  fileId: string,
  fileName = ''
): Promise<boolean> {
  try {
    await fetchDriveWithRetry(
      `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?fields=id,trashed`,
      {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ trashed: true }),
      },
      `تعذر نقل الملف القديم (${fileName || fileId}) إلى سلة مهملات Google Drive`
    );
    return true;
  } catch (err) {
    if (err instanceof DriveAuthExpiredError) {
      throw err;
    }
    const status = (err as { driveStatus?: number })?.driveStatus;
    if (status === 404) {
      return false;
    }
    throw err;
  }
}

export interface LegacyDriveCleanupReport {
  scannedFolders: number;
  trashedFiles: Array<{
    id: string;
    name: string;
    folderName: string;
  }>;
}

/**
 * Recursively scans a Google Drive folder and moves legacy installer/executable
 * artifacts (.exe, .apk, .bat, .msi, .cmd, .vbs) and explicitly deprecated filenames
 * to Google Drive Trash.
 */
export async function cleanupLegacyDriveArtifactsInFolder(
  accessToken: string,
  rootFolderId: string,
  rootFolderLabel = 'Root',
  extraDeprecatedNames: string[] = []
): Promise<LegacyDriveCleanupReport> {
  const deprecatedSet = new Set(
    extraDeprecatedNames.map((n) => n.trim().toLowerCase()).filter(Boolean)
  );
  const visitedFolderIds = new Set<string>();
  const queue: Array<{ id: string; label: string }> = [
    { id: rootFolderId, label: rootFolderLabel },
  ];
  const trashedFiles: LegacyDriveCleanupReport['trashedFiles'] = [];
  let scannedFolders = 0;

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visitedFolderIds.has(current.id)) continue;
    visitedFolderIds.add(current.id);
    scannedFolders += 1;

    const children = await listDriveFilesInFolder(accessToken, current.id);
    for (const item of children) {
      if (item.mimeType === DRIVE_FOLDER_MIME) {
        queue.push({ id: item.id, label: item.name });
        continue;
      }
      const lowerName = item.name.trim().toLowerCase();
      const isLegacyBinary = LEGACY_BINARY_ARTIFACT_RE.test(lowerName);
      const isExplicitlyDeprecated = deprecatedSet.has(lowerName);
      if (!isLegacyBinary && !isExplicitlyDeprecated) continue;

      const trashed = await trashDriveFile(accessToken, item.id, item.name);
      if (trashed) {
        trashedFiles.push({
          id: item.id,
          name: item.name,
          folderName: current.label,
        });
      }
    }
  }

  return {
    scannedFolders,
    trashedFiles,
  };
}

async function performMultipartUpload(params: {
  accessToken: string;
  folderId: string;
  fileName: string;
  fullMimeType: string;
  cleanMimeType: string;
  payloadBlob: Blob;
  existingFileId?: string;
}): Promise<DriveUploadResult> {
  const {
    accessToken,
    folderId,
    fileName,
    fullMimeType,
    cleanMimeType,
    payloadBlob,
    existingFileId,
  } = params;

  const boundary = `-------hesba_drive_boundary_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  const metadata: { name: string; mimeType: string; parents?: string[] } = existingFileId
    ? { name: fileName, mimeType: cleanMimeType }
    : { name: fileName, mimeType: cleanMimeType, parents: [folderId] };

  const metadataPart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${fullMimeType}\r\n\r\n`;

  const closeDelim = `\r\n--${boundary}--`;

  const multipartBody = new Blob([metadataPart, payloadBlob, closeDelim], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const targetUrl = existingFileId
    ? `${DRIVE_UPLOAD_API}/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=${encodeURIComponent('id,name,webViewLink')}`
    : `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=${encodeURIComponent('id,name,webViewLink')}`;

  const res = await fetchDriveWithRetry(
    targetUrl,
    {
      method: existingFileId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    },
    `فشل رفع الملف (${fileName})`
  );

  const uploaded = (await res.json()) as {
    id: string;
    name: string;
    webViewLink?: string;
  };

  return {
    id: uploaded.id,
    name: uploaded.name,
    webViewLink: uploaded.webViewLink,
    updated: Boolean(existingFileId),
  };
}

async function performResumableUpload(params: {
  accessToken: string;
  folderId: string;
  fileName: string;
  cleanMimeType: string;
  payloadBlob: Blob;
  existingFileId?: string;
}): Promise<DriveUploadResult> {
  const {
    accessToken,
    folderId,
    fileName,
    cleanMimeType,
    payloadBlob,
    existingFileId,
  } = params;

  const metadata: { name: string; mimeType: string; parents?: string[] } = existingFileId
    ? { name: fileName, mimeType: cleanMimeType }
    : { name: fileName, mimeType: cleanMimeType, parents: [folderId] };

  const initUrl = existingFileId
    ? `${DRIVE_UPLOAD_API}/${encodeURIComponent(existingFileId)}?uploadType=resumable&fields=${encodeURIComponent('id,name,webViewLink')}`
    : `${DRIVE_UPLOAD_API}?uploadType=resumable&fields=${encodeURIComponent('id,name,webViewLink')}`;

  const initRes = await fetchDriveWithRetry(
    initUrl,
    {
      method: existingFileId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': cleanMimeType,
        'X-Upload-Content-Length': String(payloadBlob.size),
      },
      body: JSON.stringify(metadata),
    },
    `فشل تهيئة جلسة رفع الملف (${fileName})`
  );

  const uploadLocation = initRes.headers.get('Location');
  if (!uploadLocation) {
    throw new Error(`لم يُرجع Google Drive رابط جلسة الرفع للملف (${fileName}).`);
  }

  const putRes = await fetchDriveWithRetry(
    uploadLocation,
    {
      method: 'PUT',
      headers: {
        'Content-Type': cleanMimeType,
      },
      body: payloadBlob,
    },
    `فشل إرسال بيانات الملف (${fileName})`
  );

  const uploaded = (await putRes.json()) as {
    id: string;
    name: string;
    webViewLink?: string;
  };

  return {
    id: uploaded.id,
    name: uploaded.name,
    webViewLink: uploaded.webViewLink,
    updated: Boolean(existingFileId),
  };
}

export async function uploadDriveFile(params: {
  accessToken: string;
  folderId: string;
  fileName: string;
  mimeType: string;
  data: Blob | Uint8Array | string;
  existingFileId?: string;
}): Promise<DriveUploadResult> {
  const { accessToken, folderId, fileName, mimeType, data, existingFileId } = params;
  const cleanMimeType = mimeType.split(';')[0].trim() || 'application/octet-stream';

  const payloadBlob: Blob =
    data instanceof Blob
      ? data
      : typeof data === 'string'
        ? new Blob([data], { type: mimeType })
        : new Blob([data as unknown as BlobPart], { type: mimeType });

  const uploadWithStrategy = async (
    targetExistingId?: string,
    forceResumable = false
  ): Promise<DriveUploadResult> => {
    const useResumable = forceResumable || payloadBlob.size > MULTIPART_MAX_BYTES;
    if (useResumable) {
      return performResumableUpload({
        accessToken,
        folderId,
        fileName,
        cleanMimeType,
        payloadBlob,
        existingFileId: targetExistingId,
      });
    }
    try {
      return await performMultipartUpload({
        accessToken,
        folderId,
        fileName,
        fullMimeType: mimeType,
        cleanMimeType,
        payloadBlob,
        existingFileId: targetExistingId,
      });
    } catch (err) {
      const status = (err as { driveStatus?: number })?.driveStatus;
      if (status === 413 || status === 400) {
        return performResumableUpload({
          accessToken,
          folderId,
          fileName,
          cleanMimeType,
          payloadBlob,
          existingFileId: targetExistingId,
        });
      }
      throw err;
    }
  };

  try {
    return await uploadWithStrategy(existingFileId);
  } catch (err) {
    if (err instanceof DriveAuthExpiredError) {
      throw err;
    }
    // If updating an existing file failed because it was deleted/unshared (404/403 file perms), create a clean new copy in folderId
    const status = (err as { driveStatus?: number })?.driveStatus;
    const reason = (err as { driveReason?: string })?.driveReason || '';
    if (
      existingFileId &&
      (status === 404 ||
        reason === 'notFound' ||
        reason === 'appNotAuthorizedToFile' ||
        reason === 'insufficientFilePermissions' ||
        reason === 'cannotModifyInheritedPermissions')
    ) {
      return await uploadWithStrategy(undefined);
    }
    throw err;
  }
}
