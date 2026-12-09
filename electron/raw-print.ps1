# Send raw ESC/POS bytes to any printer installed in Windows (USB or network share).
# This is what makes the cash drawer and the Arabic raster receipt work without a native
# Node addon: Windows' own spooler accepts the bytes when the data type is RAW.
param(
  [Parameter(Mandatory = $true)][string]$PrinterName,
  [Parameter(Mandatory = $true)][string]$PayloadPath
)

$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public class HesbaRawPrinter {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public class DOCINFOA {
    [MarshalAs(UnmanagedType.LPWStr)] public string pDocName;
    [MarshalAs(UnmanagedType.LPWStr)] public string pOutputFile;
    [MarshalAs(UnmanagedType.LPWStr)] public string pDataType;
  }

  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern bool OpenPrinter(string src, out IntPtr hPrinter, IntPtr pd);
  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool ClosePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", CharSet = CharSet.Unicode, SetLastError = true)]
  public static extern bool StartDocPrinter(IntPtr hPrinter, int level, DOCINFOA di);
  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool EndDocPrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool StartPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool EndPagePrinter(IntPtr hPrinter);
  [DllImport("winspool.drv", SetLastError = true)]
  public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

  public static bool Send(string printer, byte[] data) {
    IntPtr handle;
    if (!OpenPrinter(printer, out handle, IntPtr.Zero)) return false;
    try {
      var info = new DOCINFOA();
      info.pDocName = "Hesb POS";
      info.pDataType = "RAW";
      if (!StartDocPrinter(handle, 1, info)) return false;
      if (!StartPagePrinter(handle)) return false;
      IntPtr buffer = Marshal.AllocCoTaskMem(data.Length);
      try {
        Marshal.Copy(data, 0, buffer, data.Length);
        int written;
        return WritePrinter(handle, buffer, data.Length, out written) && written == data.Length;
      } finally {
        Marshal.FreeCoTaskMem(buffer);
        EndPagePrinter(handle);
        EndDocPrinter(handle);
      }
    } finally {
      ClosePrinter(handle);
    }
  }
}
'@

$bytes = [System.IO.File]::ReadAllBytes($PayloadPath)
if ($bytes.Length -eq 0) { Write-Error 'EMPTY_PAYLOAD'; exit 2 }

if ([HesbaRawPrinter]::Send($PrinterName, $bytes)) {
  Write-Output 'OK'
  exit 0
}

Write-Error 'RAW_PRINT_FAILED'
exit 1