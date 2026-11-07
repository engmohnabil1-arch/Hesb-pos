import subprocess
import os

scenes = [
    {
        "img": "src/assets/images/pos_hero_banner_1791029875685.jpg",
        "audio": "/tmp/vo_audio/scene1.mp3",
        "dur": 10.5,
        "text": "حِسبة — كل شغلك محسوب • تشغيل محلي 100%"
    },
    {
        "img": "src/assets/images/pos_touch_terminal_1791308616413.jpg",
        "audio": "/tmp/vo_audio/scene2.mp3",
        "dur": 8.0,
        "text": "واجهة كاشير لمس سريعة • إتمام الفاتورة في ثوانٍ"
    },
    {
        "img": "src/assets/images/restaurant_showcase_1791029900156.jpg",
        "audio": "/tmp/vo_audio/scene3.mp3",
        "dur": 8.8,
        "text": "قطاع المطاعم والكافيهات • شاشات المطبخ والطاولات"
    },
    {
        "img": "src/assets/images/supermarket_showcase_1791029910405.jpg",
        "audio": "/tmp/vo_audio/scene4.mp3",
        "dur": 8.2,
        "text": "السوبر ماركت والتجزئة • دعم الباركود والموازين الإلكترونية"
    },
    {
        "img": "src/assets/images/fashion_pos_showcase_1791124353411.jpg",
        "audio": "/tmp/vo_audio/scene5.mp3",
        "dur": 8.3,
        "text": "محلات الأزياء والملابس • مصفوفة المقاسات والألوان"
    },
    {
        "img": "src/assets/images/thermal_receipt_printer_1791308629790.jpg",
        "audio": "/tmp/vo_audio/scene6.mp3",
        "dur": 11.0,
        "text": "طباعة حرارية فورية • ترخيص دائم مدى الحياة"
    }
]

# Generate per-segment videos
seg_files = []
for i, sc in enumerate(scenes):
    seg_mp4 = f"/tmp/seg_{i}.mp4"
    dur = sc["dur"]
    img = sc["img"]
    audio = sc["audio"]
    txt = sc["text"]
    
    # We create a 1280x720 video with smooth fade in/out
    cmd = [
        "ffmpeg", "-y",
        "-loop", "1", "-t", str(dur), "-i", img,
        "-i", audio,
        "-filter_complex",
        f"[0:v]scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1,drawtext=text='{txt}':fontcolor=white:fontsize=36:box=1:boxcolor=black@0.65:boxborderw=12:x=(w-text_w)/2:y=h-80[v]",
        "-map", "[v]",
        "-map", "1:a",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-preset", "veryfast",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-shortest",
        seg_mp4
    ]
    print(f"Building segment {i}...")
    subprocess.run(cmd, check=True)
    seg_files.append(seg_mp4)

# Create concat list
concat_list_path = "/tmp/concat_list.txt"
with open(concat_list_path, "w") as f:
    for sf in seg_files:
        f.write(f"file '{sf}'\n")

# Concat all segments into final public/hesba-promo.mp4
final_out = "public/hesba-promo.mp4"
print("Concatenating into final MP4...")
concat_cmd = [
    "ffmpeg", "-y",
    "-f", "concat", "-safe", "0", "-i", concat_list_path,
    "-c", "copy",
    "-movflags", "+faststart",
    final_out
]
subprocess.run(concat_cmd, check=True)
print(f"Final video successfully generated at {final_out}!")
