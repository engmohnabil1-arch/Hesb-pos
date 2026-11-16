const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

export class DriveAuthExpiredError extends Error {
  constructor(message = 'انتهت صلاحية جلسة Google Drive أو لم يتم منح الإذن المطلوب. يرجى إعادة تسجيل الدخول بحساب المالك.') {
    super(message);
    this.name = 'DriveAuthExpiredError';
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

function escapeDriveQueryValue(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

async function parseDriveErrorMessage(res: Response): Promise<string> {
  try {
    const json = (await res.json()) as {
      error?: { message?: string; status?: string };
    };
    const msg = json?.error?.message;
    if (msg) return msg;
  } catch {
    // ignore JSON parse failure
  }
  return `Google Drive HTTP ${res.status}`;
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

  const searchRes = await fetch(searchUrl, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (searchRes.status === 401 || searchRes.status === 403) {
    throw new DriveAuthExpiredError();
  }
  if (!searchRes.ok) {
    throw new Error(`تعذر البحث عن المجلد (${cleanName}): ${await parseDriveErrorMessage(searchRes)}`);
  }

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

  const createRes = await fetch(
    `${DRIVE_FILES_API}?fields=${encodeURIComponent('id,name,webViewLink')}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(createPayload),
    }
  );

  if (createRes.status === 401 || createRes.status === 403) {
    throw new DriveAuthExpiredError();
  }
  if (!createRes.ok) {
    throw new Error(`تعذر إنشاء المجلد (${cleanName}): ${await parseDriveErrorMessage(createRes)}`);
  }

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

  const searchRes = await fetch(searchUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (searchRes.status === 401 || searchRes.status === 403) {
    throw new DriveAuthExpiredError();
  }
  if (!searchRes.ok) {
    return null;
  }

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
  const res = await fetch(`${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) return null;
  return await res.text();
}

export async function listDriveFilesInFolder(
  accessToken: string,
  folderId: string
): Promise<DriveFileSummary[]> {
  const q = `'${escapeDriveQueryValue(folderId)}' in parents and trashed = false`;
  const url = `${DRIVE_FILES_API}?q=${encodeURIComponent(
    q
  )}&fields=${encodeURIComponent('files(id,name,mimeType,webViewLink)')}&spaces=drive&pageSize=200`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    throw new Error(`تعذر قراءة محتويات المجلد: ${await parseDriveErrorMessage(res)}`);
  }

  const data = (await res.json()) as { files?: DriveFileSummary[] };
  return data.files || [];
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
  const boundary = `-------hesba_drive_boundary_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;

  const metadata: { name: string; mimeType: string; parents?: string[] } = existingFileId
    ? { name: fileName, mimeType }
    : { name: fileName, mimeType, parents: [folderId] };

  const metadataPart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${mimeType}\r\n\r\n`;

  const closeDelim = `\r\n--${boundary}--`;

  const payloadBlob: Blob =
    data instanceof Blob
      ? data
      : typeof data === 'string'
        ? new Blob([data], { type: mimeType })
        : new Blob([data as unknown as BlobPart], { type: mimeType });

  const multipartBody = new Blob([metadataPart, payloadBlob, closeDelim], {
    type: `multipart/related; boundary=${boundary}`,
  });

  const targetUrl = existingFileId
    ? `${DRIVE_UPLOAD_API}/${encodeURIComponent(existingFileId)}?uploadType=multipart&fields=${encodeURIComponent('id,name,webViewLink')}`
    : `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=${encodeURIComponent('id,name,webViewLink')}`;

  const res = await fetch(targetUrl, {
    method: existingFileId ? 'PATCH' : 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (res.status === 401 || res.status === 403) {
    throw new DriveAuthExpiredError();
  }
  if (!res.ok) {
    throw new Error(`فشل رفع الملف (${fileName}): ${await parseDriveErrorMessage(res)}`);
  }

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
