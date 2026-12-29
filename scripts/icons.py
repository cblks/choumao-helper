"""可选工具。运行前安装 Pillow，常规网页构建直接使用已有图标。"""

from pathlib import Path

from PIL import Image, ImageDraw

output = Path(__file__).resolve().parents[1] / "public"
image = Image.new("RGB", (1024, 1024), "#11674f")
draw = ImageDraw.Draw(image)
for index, height in enumerate([180, 366, 550, 290, 420, 182]):
    x = 222 + index * 116
    draw.rounded_rectangle(
        (x - 37, 512 - height // 2, x + 37, 512 + height // 2),
        radius=37,
        fill="#ffd38b" if index == 4 else "#fffbea",
    )
for size in (180, 192, 512):
    icon = image.resize((size, size), Image.Resampling.LANCZOS)
    icon.save(output / f"icon-{size}.png", optimize=True)
