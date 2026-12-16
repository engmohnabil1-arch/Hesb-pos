package com.hesba.pos;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.bluetooth.BluetoothSocket;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.IOException;
import java.io.OutputStream;
import java.lang.reflect.Method;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Native Android Thermal Printer Bridge (Classic Bluetooth SPP + BLE GATT + Private LAN TCP/IP).
 * Accepts monochrome ESC/POS raster bytes rendered in JavaScript so Arabic RTL receipts print
 * cleanly across thermal printers without external helper apps.
 */
@CapacitorPlugin(
    name = "HesbaPrinter",
    permissions = {
        @Permission(
            alias = "bluetoothModern",
            strings = {
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_SCAN
            }
        ),
        @Permission(
            alias = "bluetoothLegacy",
            strings = {
                Manifest.permission.BLUETOOTH,
                Manifest.permission.BLUETOOTH_ADMIN,
                Manifest.permission.ACCESS_FINE_LOCATION
            }
        )
    }
)
public class HesbaPrinterPlugin extends Plugin {

    private static final UUID SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private static final Set<Integer> ALLOWED_PRINTER_PORTS =
        new HashSet<>(Arrays.asList(9100, 9101, 9102, 515, 631));
    private static final List<String> PREFERRED_BLE_SERVICE_UUIDS = Arrays.asList(
        "000018f0-0000-1000-8000-00805f9b34fb",
        "49535343-fe7d-4ae5-8fa9-9fafd205e455",
        "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
        "0000fee7-0000-1000-8000-00805f9b34fb",
        "0000ff00-0000-1000-8000-00805f9b34fb"
    );
    private static final Pattern IPV4_PATTERN =
        Pattern.compile("^(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})$");
    private static final Pattern SUBNET_PATTERN =
        Pattern.compile("^(\\d{1,3})\\.(\\d{1,3})\\.(\\d{1,3})$");
    private static final Pattern MAC_PATTERN =
        Pattern.compile("^[0-9A-Fa-f]{2}(:[0-9A-Fa-f]{2}){5}$");
    private static final int MAX_PRINT_BYTES = 524_288;

    private final ExecutorService ioExecutor = Executors.newCachedThreadPool();

    private BluetoothAdapter getBluetoothAdapter() {
        BluetoothManager mgr =
            (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return mgr != null ? mgr.getAdapter() : BluetoothAdapter.getDefaultAdapter();
    }

    private boolean hasBluetoothConnectPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return (
                ContextCompat.checkSelfPermission(
                    getContext(),
                    Manifest.permission.BLUETOOTH_CONNECT
                ) == PackageManager.PERMISSION_GRANTED
            );
        }
        return (
            ContextCompat.checkSelfPermission(
                getContext(),
                Manifest.permission.BLUETOOTH
            ) == PackageManager.PERMISSION_GRANTED
        );
    }

    private boolean hasBluetoothScanPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            return (
                ContextCompat.checkSelfPermission(
                    getContext(),
                    Manifest.permission.BLUETOOTH_SCAN
                ) == PackageManager.PERMISSION_GRANTED
            );
        }
        return (
            ContextCompat.checkSelfPermission(
                getContext(),
                Manifest.permission.ACCESS_FINE_LOCATION
            ) == PackageManager.PERMISSION_GRANTED
        );
    }

    @PluginMethod
    public void checkPermissions(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("bluetooth", hasBluetoothConnectPermission());
        ret.put("bluetoothScan", hasBluetoothScanPermission());
        call.resolve(ret);
    }

    @PluginMethod
    public void requestBluetoothPermissions(PluginCall call) {
        if (hasBluetoothConnectPermission() && hasBluetoothScanPermission()) {
            JSObject ret = new JSObject();
            ret.put("granted", true);
            ret.put("bluetooth", true);
            ret.put("bluetoothScan", true);
            call.resolve(ret);
            return;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            requestPermissionForAlias("bluetoothModern", call, "bluetoothPermsCallback");
        } else {
            requestPermissionForAlias("bluetoothLegacy", call, "bluetoothPermsCallback");
        }
    }

    @PermissionCallback
    private void bluetoothPermsCallback(PluginCall call) {
        boolean connectOk = hasBluetoothConnectPermission();
        boolean scanOk = hasBluetoothScanPermission();
        if (!connectOk) {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                connectOk = getPermissionState("bluetoothModern") == PermissionState.GRANTED;
            }
        }
        JSObject ret = new JSObject();
        ret.put("granted", connectOk);
        ret.put("bluetooth", connectOk);
        ret.put("bluetoothScan", scanOk);
        call.resolve(ret);
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void getBluetoothDevices(PluginCall call) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null) {
            JSObject res = new JSObject();
            res.put("ok", false);
            res.put("code", "BLUETOOTH_UNSUPPORTED");
            res.put("devices", new JSArray());
            call.resolve(res);
            return;
        }
        if (!hasBluetoothConnectPermission()) {
            JSObject res = new JSObject();
            res.put("ok", false);
            res.put("code", "PERMISSION_REQUIRED");
            res.put("devices", new JSArray());
            call.resolve(res);
            return;
        }
        if (!adapter.isEnabled()) {
            JSObject res = new JSObject();
            res.put("ok", false);
            res.put("code", "BLUETOOTH_OFF");
            res.put("devices", new JSArray());
            call.resolve(res);
            return;
        }

        final Map<String, JSObject> deviceMap = new LinkedHashMap<>();
        try {
            Set<BluetoothDevice> bonded = adapter.getBondedDevices();
            if (bonded != null) {
                for (BluetoothDevice dev : bonded) {
                    if (dev == null || dev.getAddress() == null) continue;
                    String addr = dev.getAddress().toUpperCase(Locale.US);
                    String name = dev.getName();
                    int devType = dev.getType();
                    String transport =
                        devType == BluetoothDevice.DEVICE_TYPE_LE ? "ble" : "spp";
                    JSObject item = new JSObject();
                    item.put("name", (name != null && !name.trim().isEmpty()) ? name.trim() : addr);
                    item.put("address", addr);
                    item.put("transport", transport);
                    item.put("bonded", true);
                    deviceMap.put(addr, item);
                }
            }
        } catch (SecurityException se) {
            JSObject res = new JSObject();
            res.put("ok", false);
            res.put("code", "PERMISSION_REQUIRED");
            res.put("devices", new JSArray());
            call.resolve(res);
            return;
        }

        boolean scanBle = Boolean.TRUE.equals(call.getBoolean("scanBle", false));
        BluetoothLeScanner scanner =
            (scanBle && hasBluetoothScanPermission()) ? adapter.getBluetoothLeScanner() : null;

        if (!scanBle || scanner == null) {
            JSArray list = new JSArray();
            for (JSObject d : deviceMap.values()) list.put(d);
            JSObject res = new JSObject();
            res.put("ok", true);
            res.put("code", "OK");
            res.put("devices", list);
            call.resolve(res);
            return;
        }

        final ScanCallback scanCallback = new ScanCallback() {
            @Override
            public void onScanResult(int callbackType, ScanResult result) {
                if (result == null || result.getDevice() == null) return;
                BluetoothDevice dev = result.getDevice();
                String addr = dev.getAddress();
                if (addr == null) return;
                String upperAddr = addr.toUpperCase(Locale.US);
                String name = dev.getName();
                if (name == null && result.getScanRecord() != null) {
                    name = result.getScanRecord().getDeviceName();
                }
                if (name == null || name.trim().isEmpty()) return;
                synchronized (deviceMap) {
                    if (!deviceMap.containsKey(upperAddr)) {
                        JSObject item = new JSObject();
                        item.put("name", name.trim());
                        item.put("address", upperAddr);
                        item.put(
                            "transport",
                            dev.getType() == BluetoothDevice.DEVICE_TYPE_CLASSIC ? "spp" : "ble"
                        );
                        item.put("bonded", false);
                        deviceMap.put(upperAddr, item);
                    }
                }
            }
        };

        try {
            scanner.startScan(scanCallback);
        } catch (Exception ignored) {
            JSArray list = new JSArray();
            for (JSObject d : deviceMap.values()) list.put(d);
            JSObject res = new JSObject();
            res.put("ok", true);
            res.put("code", "OK");
            res.put("devices", list);
            call.resolve(res);
            return;
        }

        new Handler(Looper.getMainLooper()).postDelayed(() -> {
            try {
                scanner.stopScan(scanCallback);
            } catch (Exception ignored) {}
            JSArray list = new JSArray();
            synchronized (deviceMap) {
                for (JSObject d : deviceMap.values()) list.put(d);
            }
            JSObject res = new JSObject();
            res.put("ok", true);
            res.put("code", "OK");
            res.put("devices", list);
            call.resolve(res);
        }, 2500);
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void printBluetooth(PluginCall call) {
        final String rawAddress = call.getString("address", "").trim().toUpperCase(Locale.US);
        final String rawData = call.getString("data", "").trim();
        final String preferredTransport =
            call.getString("transport", "auto").trim().toLowerCase(Locale.US);

        if (!MAC_PATTERN.matcher(rawAddress).matches()) {
            resolveError(call, "INVALID_PRINTER_ADDRESS", "Invalid Bluetooth MAC address");
            return;
        }
        final byte[] payload = decodePrintBytes(rawData, call);
        if (payload == null) return;

        final BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null) {
            resolveError(call, "BLUETOOTH_UNSUPPORTED", "Bluetooth hardware unavailable");
            return;
        }
        if (!hasBluetoothConnectPermission()) {
            resolveError(call, "PERMISSION_REQUIRED", "Bluetooth permission not granted");
            return;
        }
        if (!adapter.isEnabled()) {
            resolveError(call, "BLUETOOTH_OFF", "Bluetooth adapter is turned off");
            return;
        }

        ioExecutor.execute(() -> {
            try {
                if (adapter.isDiscovering()) {
                    adapter.cancelDiscovery();
                }
            } catch (Exception ignored) {}

            BluetoothDevice device;
            try {
                device = adapter.getRemoteDevice(rawAddress);
            } catch (Exception e) {
                resolveError(call, "INVALID_PRINTER_ADDRESS", e.getMessage());
                return;
            }

            if ("ble".equals(preferredTransport) ||
                ("auto".equals(preferredTransport) &&
                    device.getType() == BluetoothDevice.DEVICE_TYPE_LE)) {
                String bleErr = writeViaBleGatt(device, payload);
                if (bleErr == null) {
                    JSObject okRes = new JSObject();
                    okRes.put("ok", true);
                    okRes.put("code", "SENT");
                    okRes.put("transport", "ble");
                    okRes.put("bytesSent", payload.length);
                    call.resolve(okRes);
                    return;
                }
                if ("ble".equals(preferredTransport)) {
                    resolveError(call, "BLUETOOTH_PRINT_FAILED", bleErr);
                    return;
                }
            }

            String sppErr = writeViaClassicSpp(device, payload);
            if (sppErr == null) {
                JSObject okRes = new JSObject();
                okRes.put("ok", true);
                okRes.put("code", "SENT");
                okRes.put("transport", "spp");
                okRes.put("bytesSent", payload.length);
                call.resolve(okRes);
                return;
            }

            // Fallback to BLE GATT in auto mode if SPP failed and device supports BLE
            if ("auto".equals(preferredTransport) &&
                device.getType() != BluetoothDevice.DEVICE_TYPE_CLASSIC) {
                String bleErr = writeViaBleGatt(device, payload);
                if (bleErr == null) {
                    JSObject okRes = new JSObject();
                    okRes.put("ok", true);
                    okRes.put("code", "SENT");
                    okRes.put("transport", "ble");
                    okRes.put("bytesSent", payload.length);
                    call.resolve(okRes);
                    return;
                }
            }

            resolveError(call, "BLUETOOTH_PRINT_FAILED", sppErr);
        });
    }

    @SuppressLint("MissingPermission")
    private String writeViaClassicSpp(BluetoothDevice device, byte[] payload) {
        BluetoothSocket socket = null;
        try {
            try {
                socket = device.createRfcommSocketToServiceRecord(SPP_UUID);
                socket.connect();
            } catch (IOException primaryErr) {
                closeQuietly(socket);
                try {
                    Method m = device.getClass().getMethod("createRfcommSocket", int.class);
                    socket = (BluetoothSocket) m.invoke(device, 1);
                    socket.connect();
                } catch (Exception fallbackErr) {
                    return primaryErr.getMessage() != null
                        ? primaryErr.getMessage()
                        : "SPP socket connection failed";
                }
            }

            OutputStream os = socket.getOutputStream();
            int chunkSize = 1024;
            for (int offset = 0; offset < payload.length; offset += chunkSize) {
                int len = Math.min(chunkSize, payload.length - offset);
                os.write(payload, offset, len);
                os.flush();
                if (offset + len < payload.length) {
                    Thread.sleep(15);
                }
            }
            Thread.sleep(180);
            return null;
        } catch (Exception e) {
            return e.getMessage() != null ? e.getMessage() : "SPP write error";
        } finally {
            closeQuietly(socket);
        }
    }

    @SuppressLint("MissingPermission")
    private String writeViaBleGatt(BluetoothDevice device, byte[] payload) {
        final CountDownLatch connectLatch = new CountDownLatch(1);
        final AtomicReference<BluetoothGattCharacteristic> writeCharRef = new AtomicReference<>();
        final AtomicReference<String> errorRef = new AtomicReference<>();
        final AtomicInteger chunkSizeRef = new AtomicInteger(20);
        final AtomicBoolean readyRef = new AtomicBoolean(false);
        final AtomicReference<CountDownLatch> writeStepLatchRef = new AtomicReference<>();

        BluetoothGattCallback gattCallback = new BluetoothGattCallback() {
            @Override
            public void onConnectionStateChange(BluetoothGatt gatt, int status, int newState) {
                if (status != BluetoothGatt.GATT_SUCCESS) {
                    errorRef.set("GATT status " + status);
                    connectLatch.countDown();
                    return;
                }
                if (newState == BluetoothProfile.STATE_CONNECTED) {
                    try {
                        gatt.requestMtu(247);
                    } catch (Exception e) {
                        gatt.discoverServices();
                    }
                } else if (newState == BluetoothProfile.STATE_DISCONNECTED) {
                    connectLatch.countDown();
                    CountDownLatch step = writeStepLatchRef.get();
                    if (step != null) step.countDown();
                }
            }

            @Override
            public void onMtuChanged(BluetoothGatt gatt, int mtu, int status) {
                if (status == BluetoothGatt.GATT_SUCCESS && mtu > 23) {
                    chunkSizeRef.set(Math.min(180, mtu - 3));
                }
                gatt.discoverServices();
            }

            @Override
            public void onServicesDiscovered(BluetoothGatt gatt, int status) {
                if (status != BluetoothGatt.GATT_SUCCESS) {
                    errorRef.set("BLE service discovery failed");
                    connectLatch.countDown();
                    return;
                }
                BluetoothGattCharacteristic chosen = selectWritableCharacteristic(gatt);
                if (chosen == null) {
                    errorRef.set("No writable BLE thermal printer characteristic found");
                } else {
                    writeCharRef.set(chosen);
                    readyRef.set(true);
                }
                connectLatch.countDown();
            }

            @Override
            public void onCharacteristicWrite(
                BluetoothGatt gatt,
                BluetoothGattCharacteristic characteristic,
                int status
            ) {
                if (status != BluetoothGatt.GATT_SUCCESS) {
                    errorRef.compareAndSet(null, "BLE write failed (" + status + ")");
                }
                CountDownLatch step = writeStepLatchRef.get();
                if (step != null) step.countDown();
            }
        };

        BluetoothGatt gatt = null;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                gatt = device.connectGatt(getContext(), false, gattCallback, BluetoothDevice.TRANSPORT_LE);
            } else {
                gatt = device.connectGatt(getContext(), false, gattCallback);
            }
            if (gatt == null) {
                return "Unable to open BLE GATT connection";
            }
            if (!connectLatch.await(8, TimeUnit.SECONDS)) {
                return "BLE connection timed out";
            }
            if (!readyRef.get() || writeCharRef.get() == null) {
                return errorRef.get() != null ? errorRef.get() : "BLE printer not ready";
            }

            BluetoothGattCharacteristic ch = writeCharRef.get();
            boolean noResponse =
                (ch.getProperties() & BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) != 0;
            int writeType = noResponse
                ? BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE
                : BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT;

            int stepSize = Math.max(20, chunkSizeRef.get());
            for (int offset = 0; offset < payload.length; offset += stepSize) {
                if (errorRef.get() != null) return errorRef.get();
                int len = Math.min(stepSize, payload.length - offset);
                byte[] slice = Arrays.copyOfRange(payload, offset, offset + len);
                CountDownLatch stepLatch = new CountDownLatch(1);
                writeStepLatchRef.set(stepLatch);

                boolean initiated;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    int st = gatt.writeCharacteristic(ch, slice, writeType);
                    initiated = (st == android.bluetooth.BluetoothStatusCodes.SUCCESS);
                } else {
                    ch.setWriteType(writeType);
                    ch.setValue(slice);
                    initiated = gatt.writeCharacteristic(ch);
                }
                if (!initiated) {
                    return "BLE write initiation rejected";
                }
                stepLatch.await(2, TimeUnit.SECONDS);
                if (noResponse) {
                    Thread.sleep(10);
                }
            }
            Thread.sleep(150);
            return errorRef.get();
        } catch (Exception e) {
            return e.getMessage() != null ? e.getMessage() : "BLE print failed";
        } finally {
            if (gatt != null) {
                try {
                    gatt.disconnect();
                } catch (Exception ignored) {}
                try {
                    gatt.close();
                } catch (Exception ignored) {}
            }
        }
    }

    private BluetoothGattCharacteristic selectWritableCharacteristic(BluetoothGatt gatt) {
        List<BluetoothGattService> services = gatt.getServices();
        if (services == null) return null;

        for (String preferredUuid : PREFERRED_BLE_SERVICE_UUIDS) {
            for (BluetoothGattService svc : services) {
                if (svc.getUuid() != null &&
                    preferredUuid.equalsIgnoreCase(svc.getUuid().toString())) {
                    BluetoothGattCharacteristic c = findWritableInService(svc);
                    if (c != null) return c;
                }
            }
        }
        for (BluetoothGattService svc : services) {
            BluetoothGattCharacteristic c = findWritableInService(svc);
            if (c != null) return c;
        }
        return null;
    }

    private BluetoothGattCharacteristic findWritableInService(BluetoothGattService svc) {
        for (BluetoothGattCharacteristic ch : svc.getCharacteristics()) {
            int props = ch.getProperties();
            if ((props & (BluetoothGattCharacteristic.PROPERTY_WRITE |
                BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE)) != 0) {
                return ch;
            }
        }
        return null;
    }

    @PluginMethod
    public void probeTcp(PluginCall call) {
        final String ip = call.getString("ip", "").trim();
        final int port = parseAllowedPrinterPort(call.getInt("port", 9100));
        final int timeoutMs = Math.max(500, Math.min(4000, call.getInt("timeoutMs", 1800)));

        if (!isPrivateLanIpv4(ip) || port <= 0) {
            JSObject bad = new JSObject();
            bad.put("ok", false);
            bad.put("code", "INVALID_TARGET");
            call.resolve(bad);
            return;
        }

        ioExecutor.execute(() -> {
            try (Socket socket = new Socket()) {
                socket.connect(new InetSocketAddress(ip, port), timeoutMs);
                JSObject ok = new JSObject();
                ok.put("ok", true);
                ok.put("code", "REACHABLE");
                ok.put("ip", ip);
                ok.put("port", port);
                call.resolve(ok);
            } catch (Exception e) {
                JSObject fail = new JSObject();
                fail.put("ok", false);
                fail.put("code", "UNREACHABLE");
                fail.put("ip", ip);
                fail.put("port", port);
                fail.put("error", e.getMessage() != null ? e.getMessage() : "Unreachable");
                call.resolve(fail);
            }
        });
    }

    @PluginMethod
    public void printTcp(PluginCall call) {
        final String ip = call.getString("ip", "").trim();
        final int port = parseAllowedPrinterPort(call.getInt("port", 9100));
        final String rawData = call.getString("data", "").trim();

        if (!isPrivateLanIpv4(ip) || port <= 0) {
            resolveError(call, "INVALID_TARGET", "Private LAN IPv4 and printer port required");
            return;
        }
        final byte[] payload = decodePrintBytes(rawData, call);
        if (payload == null) return;

        ioExecutor.execute(() -> {
            try (Socket socket = new Socket()) {
                socket.setSoTimeout(4000);
                socket.connect(new InetSocketAddress(ip, port), 3200);
                OutputStream os = socket.getOutputStream();
                int chunk = 4096;
                for (int offset = 0; offset < payload.length; offset += chunk) {
                    int len = Math.min(chunk, payload.length - offset);
                    os.write(payload, offset, len);
                }
                os.flush();
                Thread.sleep(100);
                JSObject ok = new JSObject();
                ok.put("ok", true);
                ok.put("code", "SENT");
                ok.put("ip", ip);
                ok.put("port", port);
                ok.put("bytesSent", payload.length);
                call.resolve(ok);
            } catch (Exception e) {
                resolveError(
                    call,
                    "NETWORK_PRINT_FAILED",
                    e.getMessage() != null ? e.getMessage() : "TCP socket error"
                );
            }
        });
    }

    @PluginMethod
    public void scanTcpSubnet(PluginCall call) {
        final String subnet = call.getString("subnet", "").trim();
        final int port = parseAllowedPrinterPort(call.getInt("port", 9100));

        if (!isPrivateSubnetPrefix(subnet) || port <= 0) {
            JSObject bad = new JSObject();
            bad.put("ok", false);
            bad.put("code", "INVALID_TARGET");
            bad.put("hosts", new JSArray());
            call.resolve(bad);
            return;
        }

        ioExecutor.execute(() -> {
            ExecutorService scanPool = Executors.newFixedThreadPool(32);
            List<Future<String>> futures = new ArrayList<>(254);
            for (int host = 1; host <= 254; host++) {
                final String candidateIp = subnet + "." + host;
                futures.add(
                    scanPool.submit(() -> {
                        try (Socket s = new Socket()) {
                            s.connect(new InetSocketAddress(candidateIp, port), 280);
                            return candidateIp;
                        } catch (Exception ignored) {
                            return null;
                        }
                    })
                );
            }

            List<String> found = new ArrayList<>();
            for (Future<String> f : futures) {
                try {
                    String hit = f.get(1500, TimeUnit.MILLISECONDS);
                    if (hit != null) found.add(hit);
                } catch (Exception ignored) {}
            }
            scanPool.shutdownNow();
            Collections.sort(found, (a, b) -> {
                int oa = Integer.parseInt(a.substring(a.lastIndexOf('.') + 1));
                int ob = Integer.parseInt(b.substring(b.lastIndexOf('.') + 1));
                return Integer.compare(oa, ob);
            });

            JSArray arr = new JSArray();
            for (String h : found) arr.put(h);
            JSObject ok = new JSObject();
            ok.put("ok", true);
            ok.put("code", "OK");
            ok.put("hosts", arr);
            call.resolve(ok);
        });
    }

    private byte[] decodePrintBytes(String rawData, PluginCall call) {
        if (rawData == null || rawData.isEmpty()) {
            resolveError(call, "PAYLOAD_EMPTY", "Print payload is empty");
            return null;
        }
        if (rawData.length() > 750_000) {
            resolveError(call, "PAYLOAD_TOO_LARGE", "Print payload exceeds 512 KB limit");
            return null;
        }
        try {
            byte[] bytes = Base64.decode(rawData, Base64.DEFAULT);
            if (bytes.length == 0) {
                resolveError(call, "PAYLOAD_EMPTY", "Decoded print payload is empty");
                return null;
            }
            if (bytes.length > MAX_PRINT_BYTES) {
                resolveError(call, "PAYLOAD_TOO_LARGE", "Print buffer exceeds 512 KB limit");
                return null;
            }
            return bytes;
        } catch (IllegalArgumentException e) {
            resolveError(call, "PAYLOAD_EMPTY", "Invalid base64 print payload");
            return null;
        }
    }

    private int parseAllowedPrinterPort(int port) {
        return ALLOWED_PRINTER_PORTS.contains(port) ? port : -1;
    }

    private boolean isPrivateLanIpv4(String ip) {
        if (ip == null) return false;
        Matcher m = IPV4_PATTERN.matcher(ip);
        if (!m.matches()) return false;
        int a = Integer.parseInt(m.group(1));
        int b = Integer.parseInt(m.group(2));
        int c = Integer.parseInt(m.group(3));
        int d = Integer.parseInt(m.group(4));
        if (a > 255 || b > 255 || c > 255 || d > 255) return false;
        if (a == 10 || a == 127) return true;
        if (a == 192 && b == 168) return true;
        if (a == 172 && b >= 16 && b <= 31) return true;
        if (a == 169 && b == 254) return true;
        return false;
    }

    private boolean isPrivateSubnetPrefix(String subnet) {
        if (subnet == null) return false;
        Matcher m = SUBNET_PATTERN.matcher(subnet);
        if (!m.matches()) return false;
        int a = Integer.parseInt(m.group(1));
        int b = Integer.parseInt(m.group(2));
        int c = Integer.parseInt(m.group(3));
        if (a > 255 || b > 255 || c > 255) return false;
        if (a == 10) return true;
        if (a == 192 && b == 168) return true;
        if (a == 172 && b >= 16 && b <= 31) return true;
        if (a == 169 && b == 254) return true;
        return false;
    }

    private void resolveError(PluginCall call, String code, String error) {
        JSObject res = new JSObject();
        res.put("ok", false);
        res.put("code", code);
        res.put("error", error != null ? error : code);
        call.resolve(res);
    }

    private void closeQuietly(BluetoothSocket socket) {
        if (socket != null) {
            try {
                socket.close();
            } catch (Exception ignored) {}
        }
    }
}
