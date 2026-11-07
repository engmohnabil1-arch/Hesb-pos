import subprocess
import os

images = [
    ("src/assets/images/pos_hero_banner_1791029875685.jpg", "HESBA POS - Offline 100%", 5),
    ("src/assets/images/pos_touch_terminal_1791308616413.jpg", "Fast Touch POS Screen", 5),
    ("src/assets/images/restaurant_showcase_1791029900156.jpg", "Restaurants & Cafes - KDS Tables", 5),
    ("src/assets/images/supermarket_showcase_1791029910405.jpg", "Supermarket - Barcode & Scales", 5),
    ("src/assets/images/fashion_pos_showcase_1791124353411.jpg", "Retail Fashion - Size & Color Matrix", 5),
    ("src/assets/images/thermal_receipt_printer_1791308629790.jpg", "Instant Thermal Printing & Cash Pulse", 5),
]

filter_complex = ""
inputs = []
for i, (img, txt, dur) in enumerate(images):
    inputs.extend(["-loop", "1", "-t", str(dur), "-i", img])
    filter_complex += f"[{i}:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,drawtext=text='{txt}':fontcolor=white:fontsize=42:box=1:boxcolor=black@0.6:boxborderw=10:x=(w-text_w)/2:y=h-100[v{i}];"

concat_inputs = "".join(f"[v{i}]" for i in range(len(images)))
filter_complex += f"{concat_inputs}concat=n={len(images)}:v=1:a=0[vout]"

cmd = [
    "ffmpeg", "-y",
    *inputs,
    "-f", "lavfi", "-i", "sine=frequency=440:beep_factor=4:duration=30",
    "-filter_complex", filter_complex,
    "-map", "[vout]",
    "-map", f"{len(images)}:a",
    "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "fast",
    "-c:a", "aac", "-b:a", "128k",
    "-movflags", "+faststart",
    "public/hesba-promo.mp4"
]

print("Running ffmpeg...")
subprocess.run(cmd, check=True)
print("Done! Video created at public/hesba-promo.mp4")
